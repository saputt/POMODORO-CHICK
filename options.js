// options.js

let settings = null;
let currentSites = [];

const SITE_EMOJIS = {
  'youtube.com': '▶️',
  'tiktok.com': '🎵',
  'instagram.com': '📸',
  'twitter.com': '🐦',
  'x.com': '✖️',
  'facebook.com': '👥',
  'reddit.com': '🤖',
  'netflix.com': '🎬',
  'twitch.tv': '🎮',
  '9gag.com': '😂',
  'discord.com': '💬',
  'shopee.co.id': '🛍️',
  'tokopedia.com': '🛒',
};

function getSiteEmoji(site) {
  return SITE_EMOJIS[site] || '🌐';
}

async function loadSettings() {
  const response = await chrome.runtime.sendMessage({ type: 'GET_SETTINGS' });
  settings = response.settings;
  currentSites = [...settings.blockedSites];

  document.getElementById('input-pomodoro').value = settings.pomodoroMinutes;
  document.getElementById('input-short').value = settings.shortBreakMinutes;
  document.getElementById('input-long').value = settings.longBreakMinutes;

  renderSites();
}

function renderSites() {
  const list = document.getElementById('sites-list');
  list.innerHTML = '';

  if (currentSites.length === 0) {
    list.innerHTML = '<p style="color:rgba(255,255,255,0.25); font-size:13px; text-align:center; padding: 16px 0;">Belum ada website. Tambahkan di bawah!</p>';
    return;
  }

  currentSites.forEach((site, index) => {
    const item = document.createElement('div');
    item.className = 'site-item';
    item.innerHTML = `
      <span class="site-favicon">${getSiteEmoji(site)}</span>
      <span class="site-name">${site}</span>
      <button class="site-delete" data-index="${index}">✕</button>
    `;
    list.appendChild(item);
  });

  // Bind delete buttons
  list.querySelectorAll('.site-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.index);
      currentSites.splice(idx, 1);
      renderSites();
    });
  });
}

function addSite(raw) {
  let site = raw.trim().toLowerCase()
    .replace(/^https?:\/\//,'')
    .replace(/^www\./,'')
    .split('/')[0];

  if (!site) return;
  if (currentSites.includes(site)) return; // no duplicate

  currentSites.push(site);
  renderSites();
  document.getElementById('input-new-site').value = '';
}

async function saveSettings() {
  settings.blockedSites = currentSites;
  settings.pomodoroMinutes = parseInt(document.getElementById('input-pomodoro').value) || 25;
  settings.shortBreakMinutes = parseInt(document.getElementById('input-short').value) || 5;
  settings.longBreakMinutes = parseInt(document.getElementById('input-long').value) || 15;

  await chrome.runtime.sendMessage({ type: 'SAVE_SETTINGS', settings });

  const toast = document.getElementById('save-toast');
  toast.classList.add('visible');
  setTimeout(() => toast.classList.remove('visible'), 2500);
}

// Events
document.getElementById('btn-add-site').addEventListener('click', () => {
  addSite(document.getElementById('input-new-site').value);
});

document.getElementById('input-new-site').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') addSite(document.getElementById('input-new-site').value);
});

document.getElementById('btn-save').addEventListener('click', saveSettings);

// Quick chips
document.getElementById('quick-chips').addEventListener('click', (e) => {
  const chip = e.target.closest('.chip');
  if (chip) addSite(chip.dataset.site);
});

loadSettings();
