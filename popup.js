// popup.js — semua timer state dari background.js

let settings = null;
let pollInterval = null;

async function loadAll() {
  const [sr, tr] = await Promise.all([
    chrome.runtime.sendMessage({ type: 'GET_SETTINGS' }),
    chrome.runtime.sendMessage({ type: 'GET_TIMER' }),
  ]);
  settings = sr.settings;
  document.getElementById('blocked-count').textContent = settings.blockedSites.length;
  renderTimer(tr.timerState);
  checkCurrentTab();
}

async function checkCurrentTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url) return;
  let host = '';
  try { host = new URL(tab.url).hostname.toLowerCase().replace(/^www\./, ''); } catch { return; }

  const isBlocked = settings.blockedSites.some(s =>
    host.includes(s.replace(/^www\./, ''))
  );
  const badge = document.getElementById('popup-status-badge');
  const text  = document.getElementById('popup-status-text');
  const emj   = document.getElementById('popup-chicken-emoji');
  if (isBlocked) {
    badge.className = 'status-badge unproductive';
    text.textContent = 'Tidak Produktif!';
    emj.textContent = '🐔';
  } else {
    badge.className = 'status-badge productive';
    text.textContent = 'Produktif!';
    emj.textContent = '🐥';
  }
}

function renderTimer(t) {
  if (!t) return;
  const m = Math.floor(t.timeLeft / 60), s = t.timeLeft % 60;
  document.getElementById('popup-timer').textContent =
    `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;

  const modes = { work:'Waktu Fokus', shortBreak:'Istirahat Pendek', longBreak:'Istirahat Panjang' };
  document.getElementById('popup-mode').textContent = modes[t.mode] || 'Waktu Fokus';

  const pct = t.totalTime > 0 ? (t.timeLeft / t.totalTime) * 100 : 100;
  document.getElementById('popup-progress').style.width = pct + '%';

  const dots = document.querySelectorAll('.session-dot');
  dots.forEach((d, i) => d.classList.toggle('done', i < (t.sessionsCompleted % 4)));

  document.getElementById('popup-btn-start').textContent =
    t.isRunning ? 'Pause' : (t.timeLeft < t.totalTime ? 'Lanjut' : 'Mulai');
}

// Poll background every second while popup is open
function startPolling() {
  pollInterval = setInterval(async () => {
    const tr = await chrome.runtime.sendMessage({ type: 'GET_TIMER' });
    renderTimer(tr.timerState);
  }, 1000);
}

document.getElementById('popup-btn-start').addEventListener('click', async () => {
  const tr = await chrome.runtime.sendMessage({ type: 'GET_TIMER' });
  if (tr.timerState.isRunning) {
    await chrome.runtime.sendMessage({ type: 'TIMER_PAUSE' });
  } else {
    await chrome.runtime.sendMessage({ type: 'TIMER_START' });
  }
});

document.getElementById('popup-btn-reset').addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'TIMER_RESET' });
});

document.getElementById('btn-settings').addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

// Cleanup on popup close
window.addEventListener('unload', () => {
  if (pollInterval) clearInterval(pollInterval);
});

loadAll();
startPolling();
