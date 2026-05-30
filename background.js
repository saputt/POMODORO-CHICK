// Background Service Worker - Chicken Pomodoro
// Timer lives HERE so it survives popup close & tab changes

const DEFAULT_SETTINGS = {
  blockedSites: [
    "youtube.com", "tiktok.com", "instagram.com", "twitter.com",
    "x.com", "facebook.com", "reddit.com", "netflix.com", "twitch.tv", "9gag.com"
  ],
  pomodoroMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
};

// Timer state lives in memory (persisted to storage.local for recovery)
let timerState = {
  isRunning: false,
  mode: "work",        // work | shortBreak | longBreak
  timeLeft: 25 * 60,
  totalTime: 25 * 60,
  sessionsCompleted: 0,
};

let timerInterval = null;

// ─── Persist + restore timer state across SW restarts ───────────────────────
async function saveTimerState() {
  await chrome.storage.local.set({ timerState });
}

async function restoreTimerState() {
  const data = await chrome.storage.local.get("timerState");
  if (data.timerState) {
    timerState = data.timerState;
    if (timerState.isRunning) {
      timerState.isRunning = false; // will restart below
      startTick();
    }
  }
}

// ─── Settings helpers ────────────────────────────────────────────────────────
async function getSettings() {
  const data = await chrome.storage.sync.get("settings");
  return data.settings || DEFAULT_SETTINGS;
}

// ─── Timer tick ─────────────────────────────────────────────────────────────
function startTick() {
  if (timerInterval) return;
  timerState.isRunning = true;
  timerInterval = setInterval(tick, 1000);
  broadcastTimer();
  saveTimerState();
}

function pauseTick() {
  if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
  timerState.isRunning = false;
  broadcastTimer();
  saveTimerState();
}

async function resetTick() {
  if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
  const settings = await getSettings();
  timerState.isRunning = false;
  timerState.mode = "work";
  timerState.timeLeft = settings.pomodoroMinutes * 60;
  timerState.totalTime = timerState.timeLeft;
  broadcastTimer();
  saveTimerState();
}

async function tick() {
  if (timerState.timeLeft > 0) {
    timerState.timeLeft--;
    broadcastTimer();
    // Save every 5s to reduce writes
    if (timerState.timeLeft % 5 === 0) saveTimerState();
  } else {
    // Session complete — switch mode
    clearInterval(timerInterval);
    timerInterval = null;
    timerState.isRunning = false;

    const settings = await getSettings();

    if (timerState.mode === "work") {
      timerState.sessionsCompleted++;
      const isLong = timerState.sessionsCompleted % 4 === 0;
      timerState.mode = isLong ? "longBreak" : "shortBreak";
      timerState.timeLeft = isLong
        ? settings.longBreakMinutes * 60
        : settings.shortBreakMinutes * 60;
    } else {
      timerState.mode = "work";
      timerState.timeLeft = settings.pomodoroMinutes * 60;
    }

    timerState.totalTime = timerState.timeLeft;
    broadcastTimer();
    saveTimerState();

    // Auto-start next
    setTimeout(() => startTick(), 1500);
  }
}

// ─── Broadcast timer to all content scripts ─────────────────────────────────
function broadcastTimer() {
  chrome.tabs.query({}, (tabs) => {
    for (const tab of tabs) {
      chrome.tabs.sendMessage(tab.id, {
        type: "TIMER_TICK",
        timerState: { ...timerState },
      }).catch(() => {});
    }
  });
}

// ─── Message handler ────────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {

  if (msg.type === "GET_SETTINGS") {
    getSettings().then(s => sendResponse({ settings: s }));
    return true;
  }

  if (msg.type === "GET_TIMER") {
    sendResponse({ timerState: { ...timerState } });
    return true;
  }

  if (msg.type === "TIMER_START") {
    startTick();
    sendResponse({ ok: true });
    return true;
  }

  if (msg.type === "TIMER_PAUSE") {
    pauseTick();
    sendResponse({ ok: true });
    return true;
  }

  if (msg.type === "TIMER_RESET") {
    resetTick().then(() => sendResponse({ ok: true }));
    return true;
  }

  if (msg.type === "SAVE_SETTINGS") {
    chrome.storage.sync.set({ settings: msg.settings }).then(async () => {
      // If not running, update totalTime/timeLeft to match new pomodoro duration
      if (!timerState.isRunning && timerState.mode === "work") {
        timerState.timeLeft = msg.settings.pomodoroMinutes * 60;
        timerState.totalTime = timerState.timeLeft;
        saveTimerState();
      }
      // Notify all tabs
      chrome.tabs.query({}, (tabs) => {
        for (const tab of tabs) {
          chrome.tabs.sendMessage(tab.id, {
            type: "SETTINGS_UPDATED",
            settings: msg.settings,
          }).catch(() => {});
        }
      });
      sendResponse({ success: true });
    });
    return true;
  }
});

// ─── Init ────────────────────────────────────────────────────────────────────
chrome.runtime.onInstalled.addListener(async () => {
  const data = await chrome.storage.sync.get("settings");
  if (!data.settings) {
    await chrome.storage.sync.set({ settings: DEFAULT_SETTINGS });
  }
});

// Restore timer on SW wake-up
restoreTimerState();
