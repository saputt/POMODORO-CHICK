// Chicken Pomodoro — Content Script
// Uses Shadow DOM for style isolation (fixes "ayam tidak muncul")

(function () {
  if (document.getElementById('cp-host')) return;

  // ── Shadow DOM host ──────────────────────────────────────────────────────
  const host = document.createElement('div');
  host.id = 'cp-host';
  host.style.cssText = 'all:initial;position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none;';
  document.documentElement.appendChild(host);   // append to <html>, not <body>
  const shadow = host.attachShadow({ mode: 'open' });

  // ── Inject CSS into shadow ───────────────────────────────────────────────
  const style = document.createElement('style');
  style.textContent = `
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    /* ── CHICKEN ── */
    #cp-chicken {
      pointer-events: all;
      position: fixed;
      bottom: 24px;
      left: 24px;
      width: 68px;
      height: 68px;
      border-radius: 50%;
      cursor: grab;
      z-index: 2147483647;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 34px;
      user-select: none;
      transition: background 0.5s, box-shadow 0.4s, transform 0.2s;
      background: radial-gradient(circle at 38% 38%, #6ee7a0, #22c55e);
      box-shadow: 0 4px 18px rgba(0,0,0,0.28);
      border: 3px solid #16a34a;
    }
    #cp-chicken:active { cursor: grabbing; }
    #cp-chicken.dragging { cursor: grabbing; transform: scale(1.1); }
    #cp-chicken.bad  {
      background: radial-gradient(circle at 38% 38%, #fca5a5, #ef4444) !important;
      border-color: #dc2626 !important;
      box-shadow: 0 4px 18px rgba(239,68,68,0.45) !important;
      animation: wiggle 0.45s ease infinite alternate;
    }
    #cp-chicken.brk  {
      background: radial-gradient(circle at 38% 38%, #93c5fd, #3b82f6) !important;
      border-color: #2563eb !important;
    }
    @keyframes wiggle {
      from { transform: rotate(-9deg) scale(1.06); }
      to   { transform: rotate( 9deg) scale(1.06); }
    }

    /* tooltip */
    #cp-tip {
      pointer-events: none;
      position: absolute;
      bottom: calc(100% + 8px);
      left: 50%;
      transform: translateX(-50%);
      background: rgba(0,0,0,.72);
      color: #fff;
      font: 600 11px/1.4 system-ui, sans-serif;
      padding: 4px 10px;
      border-radius: 20px;
      white-space: nowrap;
      opacity: 0;
      transition: opacity .2s;
    }
    #cp-chicken:hover #cp-tip { opacity: 1; }

    /* ── TIMER WIDGET ── */
    #cp-timer {
      pointer-events: all;
      position: fixed;
      right: 18px;
      top: 50%;
      transform: translateY(-50%);
      width: 192px;
      border-radius: 20px;
      overflow: hidden;
      font-family: system-ui, sans-serif;
      background: linear-gradient(160deg, #1a1a2e, #16213e);
      border: 1px solid rgba(255,255,255,.1);
      box-shadow: 0 8px 28px rgba(0,0,0,.35);
      transition: background .5s, box-shadow .5s;
    }
    #cp-timer.bad {
      background: linear-gradient(160deg, #2d0000, #450a0a) !important;
      border-color: rgba(239,68,68,.35) !important;
      animation: pulse-red 2s ease infinite;
    }
    #cp-timer.brk {
      background: linear-gradient(160deg, #001a3d, #0a1628) !important;
      border-color: rgba(59,130,246,.35) !important;
    }
    @keyframes pulse-red {
      0%,100% { box-shadow: 0 8px 28px rgba(239,68,68,.25); }
      50%      { box-shadow: 0 8px 36px rgba(239,68,68,.55); }
    }

    .t-head {
      display: flex; align-items: center; justify-content: space-between;
      padding: 12px 14px 6px;
    }
    .t-label  { font-size:10px; font-weight:700; letter-spacing:.12em; text-transform:uppercase; color:rgba(255,255,255,.45); }
    .t-badge  { font-size:10px; background:rgba(255,255,255,.1); color:rgba(255,255,255,.55); padding:2px 8px; border-radius:20px; }

    .t-body   { text-align:center; padding: 2px 0 10px; }
    .t-time   { font-size:44px; font-weight:200; color:#fff; letter-spacing:.04em; font-variant-numeric:tabular-nums; line-height:1; }
    .t-mode   { font-size:11px; color:rgba(255,255,255,.38); margin-top:4px; text-transform:uppercase; letter-spacing:.08em; }

    .t-bar    { height:3px; background:rgba(255,255,255,.08); margin: 0 14px 12px; border-radius:2px; overflow:hidden; }
    .t-fill   { height:100%; border-radius:2px; transition: width 1s linear, background .5s;
                background: linear-gradient(90deg, #22c55e, #86efac); }
    #cp-timer.bad .t-fill  { background: linear-gradient(90deg,#ef4444,#fca5a5) !important; }
    #cp-timer.brk .t-fill  { background: linear-gradient(90deg,#3b82f6,#93c5fd) !important; }

    .t-btns   { display:flex; gap:8px; padding:0 14px 14px; }
    .btn {
      flex:1; border:none; border-radius:10px; padding:8px 10px;
      font:600 11px/1 system-ui,sans-serif; cursor:pointer; transition:all .15s;
    }
    .btn:hover { transform:translateY(-1px); }
    .btn:active{ transform:none; }
    .btn-p { background:#22c55e; color:#fff; }
    .btn-p:hover { background:#16a34a; }
    #cp-timer.bad .btn-p { background:#ef4444 !important; }
    #cp-timer.bad .btn-p:hover { background:#dc2626 !important; }
    #cp-timer.brk .btn-p { background:#3b82f6 !important; }
    .btn-s { background:rgba(255,255,255,.1); color:rgba(255,255,255,.7); }
    .btn-s:hover { background:rgba(255,255,255,.18); color:#fff; }

    /* ── BANNER ── */
    #cp-banner {
      pointer-events: all;
      position: fixed;
      top: 0; left: 0; right: 0;
      background: linear-gradient(135deg,#ef4444,#dc2626);
      color: #fff;
      font: 600 13px/1.4 system-ui,sans-serif;
      padding: 10px 18px;
      display: flex; align-items: center; justify-content: space-between;
      transform: translateY(-100%);
      transition: transform .3s ease;
      box-shadow: 0 4px 18px rgba(239,68,68,.5);
      z-index: 2147483647;
    }
    #cp-banner.show { transform: translateY(0); }
    #cp-banner button {
      background:rgba(255,255,255,.2); border:none; color:#fff;
      padding:4px 10px; border-radius:6px; font:inherit; cursor:pointer;
    }
    #cp-banner button:hover { background:rgba(255,255,255,.3); }
  `;
  shadow.appendChild(style);

  // ── HTML ─────────────────────────────────────────────────────────────────
  const tpl = document.createElement('div');
  tpl.innerHTML = `
    <div id="cp-chicken">
      <span id="cp-emoji">🐥</span>
      <div id="cp-tip">Produktif! 🎯</div>
    </div>

    <div id="cp-timer">
      <div class="t-head">
        <span class="t-label" id="t-label">🍅 Pomodoro</span>
        <span class="t-badge" id="t-badge">0 sesi</span>
      </div>
      <div class="t-body">
        <div class="t-time" id="t-time">25:00</div>
        <div class="t-mode" id="t-mode">Waktu Fokus</div>
      </div>
      <div class="t-bar"><div class="t-fill" id="t-fill" style="width:100%"></div></div>
      <div class="t-btns">
        <button class="btn btn-p" id="btn-ss">Mulai</button>
        <button class="btn btn-s" id="btn-rs">Reset</button>
      </div>
    </div>

    <div id="cp-banner">
      <span>⚠️ Website tidak produktif! Fokus dulu yuk 🐔</span>
      <button id="btn-close-banner">Tutup</button>
    </div>
  `;
  while (tpl.firstChild) shadow.appendChild(tpl.firstChild);

  // ── Refs ─────────────────────────────────────────────────────────────────
  const $ = (id) => shadow.getElementById(id);
  const chicken  = $('cp-chicken');
  const timerEl  = $('cp-timer');
  const banner   = $('cp-banner');
  const emoji    = $('cp-emoji');
  const tip      = $('cp-tip');
  const tTime    = $('t-time');
  const tMode    = $('t-mode');
  const tLabel   = $('t-label');
  const tBadge   = $('t-badge');
  const tFill    = $('t-fill');
  const btnSS    = $('btn-ss');
  const btnRS    = $('btn-rs');

  // ── State ─────────────────────────────────────────────────────────────────
  let settings   = null;
  let ts         = null;   // timerState from background
  let isBad      = false;

  const MODE_LABELS = { work:'Waktu Fokus', shortBreak:'Istirahat Pendek', longBreak:'Istirahat Panjang' };
  const MODE_EMOJI  = { work:'🍅 Pomodoro', shortBreak:'☕ Break', longBreak:'🛋️ Long Break' };

  // ── Draggable ─────────────────────────────────────────────────────────────
  function makeDraggable(el) {
    let drag=false, sx,sy,sl,sb;
    el.addEventListener('mousedown', e => {
      if (e.button !== 0) return;
      drag=true; el.classList.add('dragging');
      sx=e.clientX; sy=e.clientY;
      const r=el.getBoundingClientRect();
      sl=r.left; sb=window.innerHeight-r.bottom;
      e.preventDefault();
    });
    document.addEventListener('mousemove', e => {
      if (!drag) return;
      let nl = sl+(e.clientX-sx);
      let nb = sb-(e.clientY-sy);
      nl = Math.max(8, Math.min(window.innerWidth-el.offsetWidth-8, nl));
      nb = Math.max(8, Math.min(window.innerHeight-el.offsetHeight-8, nb));
      el.style.left=nl+'px'; el.style.bottom=nb+'px';
      el.style.right='auto'; el.style.top='auto';
    });
    document.addEventListener('mouseup', () => {
      drag=false; el.classList.remove('dragging');
    });
  }
  makeDraggable(chicken);

  // ── Check unproductive ───────────────────────────────────────────────────
  function checkSite() {
    if (!settings) return;
    const host = window.location.hostname.toLowerCase().replace(/^www\./,'');
    const was = isBad;
    isBad = settings.blockedSites.some(s => host.includes(s.replace(/^www\./,'')));
    if (isBad !== was) applyBadState();
  }

  function applyBadState() {
    const isBreak = ts && ts.mode !== 'work';
    if (isBad) {
      chicken.className  = 'bad';
      timerEl.className  = 'bad';
      emoji.textContent  = '🐔';
      tip.textContent    = '⚠️ Tidak produktif nih!';
      banner.classList.add('show');
    } else {
      chicken.className  = isBreak ? 'brk' : '';
      timerEl.className  = isBreak ? 'brk' : '';
      emoji.textContent  = isBreak ? '😴' : '🐥';
      tip.textContent    = isBreak ? '😴 Waktu istirahat!' : 'Produktif! 🎯';
      banner.classList.remove('show');
    }
  }

  // ── Render timer ─────────────────────────────────────────────────────────
  function renderTimer(t) {
    const m = Math.floor(t.timeLeft/60), s = t.timeLeft%60;
    tTime.textContent  = `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
    tMode.textContent  = MODE_LABELS[t.mode] || 'Waktu Fokus';
    tLabel.textContent = MODE_EMOJI[t.mode]  || '🍅 Pomodoro';
    tBadge.textContent = `${t.sessionsCompleted} sesi`;
    tFill.style.width  = (t.totalTime>0 ? t.timeLeft/t.totalTime*100 : 100)+'%';
    btnSS.textContent  = t.isRunning ? 'Pause' : (t.timeLeft < t.totalTime ? 'Lanjut' : 'Mulai');

    if (!isBad) {
      const isBreak = t.mode !== 'work';
      chicken.className  = isBreak ? 'brk' : '';
      timerEl.className  = isBreak ? 'brk' : '';
      emoji.textContent  = isBreak ? '😴' : '🐥';
    }
  }

  // ── Buttons ───────────────────────────────────────────────────────────────
  btnSS.addEventListener('click', () => {
    if (ts && ts.isRunning) {
      chrome.runtime.sendMessage({ type:'TIMER_PAUSE' });
    } else {
      chrome.runtime.sendMessage({ type:'TIMER_START' });
    }
  });

  btnRS.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type:'TIMER_RESET' });
  });

  $('btn-close-banner').addEventListener('click', () => {
    banner.classList.remove('show');
  });

  // ── Messages from background ──────────────────────────────────────────────
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'TIMER_TICK') {
      ts = msg.timerState;
      renderTimer(ts);
    }
    if (msg.type === 'SETTINGS_UPDATED') {
      settings = msg.settings;
      checkSite();
    }
  });

  // ── Init ──────────────────────────────────────────────────────────────────
  async function init() {
    const [sr, tr] = await Promise.all([
      chrome.runtime.sendMessage({ type:'GET_SETTINGS' }),
      chrome.runtime.sendMessage({ type:'GET_TIMER' }),
    ]);
    settings = sr.settings;
    ts = tr.timerState;
    renderTimer(ts);
    checkSite();
  }

  init();
})();
