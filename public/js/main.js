import { World } from './world.js';
import { Net } from './net.js';
import { AIM_PROFILES, aimAssistDir, profileFor } from './aim.js';
import {
  UNLOCKS,
  dayKey,
  normalize as normalizeDaily,
  addProgress as dailyAddProgress,
  allDone as dailyAllDone,
  doneCount as dailyDoneCount,
  completeDaily,
  unlockedFor,
  streakInfo,
  rewardTiers,
  recentTierColors,
  tierFor,
  tierName,
  prestigeFor
} from './daily.js';
import { RECIPE_GROUPS } from './recipes.js';
import { ADS_ENABLED, initAds, maybeShowInterstitial, showRewarded, isNativeApp } from './ads.js';

// ---------------------------------------------------------------- temel yardımcılar
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const COLOR_CHOICES = [
  '#35d0ff', '#ff4d8d', '#ffcf5c', '#6ee7a8', '#b06bff', '#ff8a3d',
  '#f5f7ff', '#1b2438', '#ff3b3b', '#00e5a0', '#ff9ff3', '#8b5a2b',
  '#ffd700', '#00bcd4', '#e91e63', '#8bc34a', '#673ab7', '#ff5722'
];

function loadAccount() {
  try { return JSON.parse(localStorage.getItem('cw.account') || 'null'); } catch { return null; }
}
function saveAccount(acc) {
  try { localStorage.setItem('cw.account', JSON.stringify(acc)); } catch {}
}

const MODE_NAMES = {
  classic: 'KLASİK',
  survival: 'SURVIVAL',
  team: 'TAKIM',
  battleroyale: 'BATTLE ROYALE'
};

// Sürü komutu etiketleri (TR) — dil dosyası yerine tek yerde tutulur.
const PET_LABELS = {
  follow: 'Takip et',
  stay: 'Bekle',
  attack: 'Saldır',
  guard: 'Burayı koru',
  retreat: 'Geri çekil'
};

const DEFAULT_SETTINGS = {
  quality: 'medium',
  mineProfile: 'medium',
  sensitivity: 1.0,
  fov: 62,
  invertY: false,
  vibration: true,
  colorblind: false,
  motion: false,
  haptics: true,
  btnSize: 100,
  btnAlpha: 100,
  hand: 'right',
  // savaş / dünya anahtarları
  dmgNumbers: true,
  director: false,
  minimap: true,
  minimapZoom: 1,
  showFps: true,
  mix: 80,
  notify: false,
  liquids: false,
  portals: false,
  aimAssist: true,
  aimProfile: 'starter',
  // güvenlik / ebeveyn
  playtime: true,
  parentMode: false
};

function loadSettings() {
  try {
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(localStorage.getItem('cw.settings') || '{}') || {}) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

const app = {
  name: localStorage.getItem('cw.name') || '',
  color: localStorage.getItem('cw.color') || COLOR_CHOICES[0],
  daily: null,
  account: loadAccount(),
  buildCardHidden: false,
  buildCardKey: '',
  code: (new URLSearchParams(location.search).get('room') || '').toUpperCase(),
  myId: null,
  hostId: null,
  phase: 'menu',
  room: null,
  state: null,
  cubes: 0,
  hp: 100,
  digging: false,
  firing: false,
  aiming: false,
  jumpHeld: false,
  dashPressed: false,
  crouchHeld: false,
  lastShiftTap: 0,
  activeIndex: 0,
  invSig: '',
  nextMine: 0,
  nextFire: 0,
  settings: loadSettings(),
  settingsReturn: 'menu',
  fps: 60,
  ping: 0,
  lastPingAt: 0,
  hudSig: '',
  craftTimer: 0,
  parts: {},
  sockets: [],
  playtimeStart: Date.now(),
  playtimeWarned: false,
  speedUntil: 0,
  magnetUntil: 0,
  minimapAt: 0,
  platform: null
};

// ---------------------------------------------------------------- cihaz türü seçimi (PC ya da Mobil)
// Oyunun ilk başında zorunlu seçim; localStorage'dan kaydedilir.
// Seçim hem ilk açılışta hem Ayarlar ekranından değiştirilebilir.
function setPlatform(platform) {
  app.platform = platform === 'mobile' ? 'mobile' : 'pc';
  localStorage.setItem('cw.platform', app.platform);
  applyPlatformSettings();
}

function initPlatformSelection() {
  // Önceki seçimi kontrol et — kaydedilmişse tekrar sorma, doğrudan menüye geç.
  const savedPlatform = localStorage.getItem('cw.platform');
  if (savedPlatform === 'pc' || savedPlatform === 'mobile') {
    app.platform = savedPlatform;
    applyPlatformSettings();
    showScreen('menu');
    maybeDailyLoginReward();
    return;
  }

  // Zorunlu seçim ekranı
  showScreen('platformSelect');

  $('#platformSelect')?.querySelectorAll('[data-platform]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setPlatform(btn.dataset.platform);
      showScreen('menu');
      maybeDailyLoginReward();
    });
  });
}

// ---------------------------------------------------------------- açılış: yükleniyor ekranı
// Fotoğraf + logo + "oyun yükleniyor" + yanıp sönen "ekrana bas" ipucu.
// Yükleme bitince (ya da erken dokunulduysa bitmesi beklenerek) tek dokunuş menüye geçer.
function bootSplash() {
  const splash = $('#splash');
  if (!splash) {
    initPlatformSelection();
    return;
  }

  const bar = splash.querySelector('.splash-bar i');
  let pct = 0;
  let finished = false;
  let tapped = false;

  const setPct = (v) => {
    pct = Math.max(pct, Math.min(100, v));
    if (bar) bar.style.width = pct.toFixed(1) + '%';
  };

  const leaveSplash = () => {
    if (!splash.isConnected || splash.classList.contains('leaving')) return;
    splash.classList.add('leaving');
    sfx.ui();
    setTimeout(() => {
      splash.classList.add('hidden');
      splash.classList.remove('leaving', 'ready');
      initPlatformSelection();
    }, 470);
  };

  const markReady = () => {
    if (finished) return;
    finished = true;
    setPct(100);
    splash.classList.add('ready');
    if (tapped) setTimeout(leaveSplash, 140);
  };

  // bar: hızlı başlayıp yavaşlayan 1.5 sn'lik dolum
  const t0 = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - t0) / 1500);
    setPct(94 * (1 - Math.pow(1 - t, 2.2)));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);

  // fotoğraf hazır olunca bitir; ağ yavaşsa en geç 3 sn'de devam et
  const img = new Image();
  const photoReady = new Promise((resolve) => {
    img.onload = img.onerror = () => resolve();
    img.src = '/img/splash.jpg';
  });
  photoReady.then(() => setTimeout(markReady, 1500));
  setTimeout(markReady, 3000);

  const onTap = (e) => {
    if (e) {
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
    }
    if (splash.classList.contains('hidden') || splash.classList.contains('leaving')) return;
    if (!finished) {
      // erken basıldı: yükleme bitince hemen geç
      tapped = true;
      setPct(100);
      return;
    }
    leaveSplash();
  };

  splash.tabIndex = 0;
  splash.addEventListener('pointerdown', onTap);
  splash.addEventListener('keydown', onTap);
}

function applyPlatformSettings() {
  // Telefon seçiliyse: dokunmatik kontroller görünür, PC'de gizlenir.
  const isMobile = app.platform === 'mobile';

  const stickZone = $('#stick');
  const knob = $('#knob');
  const controls = $('.controls');
  // `.desk-hint` bir class; önceden '#desk-hint' (id) aranıyordu ve hiç bulunmuyordu.
  const deskHint = $('.desk-hint');

  if (stickZone) stickZone.classList.toggle('hidden', !isMobile);
  if (knob) knob.classList.toggle('hidden', !isMobile);
  if (controls) controls.classList.toggle('hidden', !isMobile);
  if (deskHint) deskHint.classList.toggle('hidden', isMobile);

  // Seçim CSS'te cihaz algılamayı ezsin diye köke yazılır.
  document.documentElement.dataset.platform = app.platform || 'pc';

  // Ayarlar ekranındaki cihaz segmentini işaretle.
  for (const b of $$('#deviceSeg button')) {
    b.classList.toggle('active', b.dataset.device === app.platform);
  }
}

const net = new Net();
let world = null;
const stick = { x: 0, y: 0, active: false, id: null };
const look = { id: null, x: 0, y: 0 };
const keys = Object.create(null);
let last = performance.now();
let fpsAcc = 0;
let fpsFrames = 0;
let motionAcc = 0;
let started = false;

// ---------------------------------------------------------------- ses (dosya gerektirmez)
const sfx = {
  ctx: null,
  volume: 0.8,
  masterGain: null,
  ensure() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 1;
        this.masterGain.connect(this.ctx.destination);
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      try { this.ctx.resume(); } catch {}
    }
    return !!this.ctx;
  },
  out() { return this.masterGain || this.ctx?.destination; },
  tone(freq, dur = 0.08, type = 'square', vol = 0.05, endFreq = null, pan = 0) {
    if (!this.ensure()) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + dur);
    gain.gain.setValueAtTime(Math.max(0.0001, vol * this.volume), t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = gain;
    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      gain.connect(p);
      node = p;
    }
    osc.connect(gain);
    node.connect(this.out());
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  },
  noise(dur = 0.15, vol = 0.05, freq = 1200, q = 0.8, type = 'lowpass', pan = 0) {
    if (!this.ensure()) return;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.value = Math.max(0.0001, vol * this.volume);
    src.connect(filter).connect(gain);
    let node = gain;
    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      gain.connect(p);
      node = p;
    }
    node.connect(this.out());
    src.start();
    src.stop(this.ctx.currentTime + dur + 0.02);
  },
  chord(freqs, dur = 0.12, type = 'sine', vol = 0.04) {
    for (const f of freqs) this.tone(f, dur, type, vol / Math.max(1, freqs.length));
  },
  sweep(from, to, dur = 0.15, type = 'sine', vol = 0.05) {
    this.tone(from, dur, type, vol, to);
  },
  // --- UI ---
  ui() { this.tone(300, 0.04, 'sine', 0.04); },
  click() { this.tone(420, 0.03, 'square', 0.03, 600); },
  hover() { this.tone(260, 0.025, 'sine', 0.02); },
  open() { this.sweep(240, 480, 0.09, 'sine', 0.04); },
  close() { this.sweep(480, 240, 0.09, 'sine', 0.04); },
  success() { this.chord([523, 659, 784], 0.14, 'sine', 0.05); },
  error() { this.chord([220, 196], 0.18, 'sawtooth', 0.05); },
  warning() { this.tone(440, 0.12, 'square', 0.04, 330); },
  notify() { this.sweep(520, 780, 0.1, 'triangle', 0.04); },
  // --- hareket ---
  jump() { this.sweep(220, 520, 0.09, 'triangle', 0.05); },
  land() { this.noise(0.08, 0.04, 600, 1.2, 'lowpass'); this.tone(90, 0.06, 'sine', 0.03, 50); },
  dash() { this.sweep(300, 900, 0.12, 'sawtooth', 0.06); this.noise(0.07, 0.03, 1800, 0.6, 'highpass'); },
  step() { this.noise(0.05, 0.018, 900, 1.4, 'lowpass'); },
  crouch() { this.sweep(260, 160, 0.08, 'sine', 0.03); },
  jetpack() { this.tone(180, 0.06, 'sawtooth', 0.025, 260); },
  // --- kazma / toplama ---
  mine() {
    const p = app?.settings?.mineProfile || 'medium';
    if (p === 'light') this.tone(220, 0.04, 'square', 0.02, 160);
    else if (p === 'heavy') { this.tone(140, 0.07, 'sawtooth', 0.05, 90); this.noise(0.05, 0.02, 500, 1, 'lowpass'); }
    else { this.tone(180, 0.05, 'square', 0.03, 120); this.noise(0.03, 0.012, 700, 1.2, 'lowpass'); }
  },
  pickup() { this.sweep(400, 620, 0.08, 'sine', 0.04); },
  collect() { this.sweep(620, 920, 0.09, 'triangle', 0.05); },
  collectCube() { this.chord([784, 988], 0.08, 'sine', 0.04); },
  drop() { this.sweep(420, 180, 0.12, 'sine', 0.04); },
  cube() { this.tone(660, 0.05, 'sine', 0.03, 880); },
  // --- üretim ---
  craft() { this.tone(520, 0.08, 'sine', 0.05, 780); },
  craftStart() { this.sweep(330, 660, 0.12, 'triangle', 0.05); },
  craftComplete() { this.chord([523, 659, 784, 988], 0.18, 'sine', 0.06); },
  craftFail() { this.chord([220, 185], 0.2, 'sawtooth', 0.05); },
  build() { this.tone(300, 0.1, 'square', 0.04, 420); },
  // --- savaş ---
  shoot(pitch = 1) { this.tone(420 * pitch, 0.06, 'square', 0.05, 90 * pitch); this.noise(0.04, 0.02, 2000, 0.5, 'highpass'); },
  hit() { this.tone(880, 0.05, 'triangle', 0.06, 1320); },
  crit() { this.chord([880, 1175], 0.07, 'square', 0.06); },
  headshot() { this.chord([988, 1318], 0.09, 'sawtooth', 0.07); },
  kill() { this.tone(660, 0.1, 'sawtooth', 0.06, 990); this.noise(0.06, 0.025, 1400, 0.7, 'bandpass'); },
  death() { this.sweep(440, 110, 0.35, 'sawtooth', 0.07); this.noise(0.2, 0.04, 400, 1, 'lowpass'); },
  respawn() { this.sweep(220, 660, 0.22, 'triangle', 0.06); },
  boom() { this.tone(120, 0.24, 'sawtooth', 0.08, 40); this.noise(0.25, 0.07, 300, 1, 'lowpass'); },
  explosion() { this.boom(); this.noise(0.3, 0.06, 900, 0.5, 'bandpass'); },
  reload() { this.tone(500, 0.05, 'square', 0.04, 700); this.tone(300, 0.05, 'square', 0.03, 420); },
  block() { this.tone(300, 0.06, 'square', 0.05, 180); },
  parry() { this.chord([660, 990], 0.08, 'triangle', 0.06); },
  // --- dünya / etkileşim ---
  portal() { this.sweep(300, 1200, 0.18, 'sine', 0.06); this.noise(0.12, 0.02, 2000, 0.4, 'highpass'); },
  treasure() { this.chord([659, 831, 988], 0.16, 'sine', 0.06); },
  liquid() { this.noise(0.12, 0.03, 700, 1.2, 'lowpass'); this.tone(240, 0.08, 'sine', 0.02, 180); },
  fire() { this.noise(0.15, 0.04, 1600, 0.6, 'bandpass'); this.tone(220, 0.1, 'sawtooth', 0.03, 140); },
  ignite() { this.sweep(200, 600, 0.1, 'sawtooth', 0.05); this.noise(0.08, 0.03, 1800, 0.5, 'highpass'); },
  supply() { this.chord([440, 554, 659], 0.15, 'triangle', 0.05); },
  wave() { this.sweep(330, 660, 0.14, 'sine', 0.05); this.tone(880, 0.08, 'triangle', 0.03, 1100); },
  breath() { this.sweep(280, 520, 0.2, 'sine', 0.05); this.noise(0.1, 0.02, 1200, 0.4, 'lowpass'); },
  heal() { this.chord([523, 659], 0.14, 'sine', 0.05); },
  drop() { this.sweep(420, 180, 0.12, 'sine', 0.04); },
  // --- NPC / görev ---
  npcTalk() { this.tone(480, 0.06, 'sine', 0.04, 620); },
  trade() { this.chord([523, 784], 0.1, 'sine', 0.05); },
  quest() { this.sweep(440, 880, 0.12, 'triangle', 0.05); },
  questDone() { this.chord([659, 831, 988], 0.18, 'sine', 0.06); },
  // --- sistem / sosyal ---
  join() { this.sweep(330, 660, 0.12, 'sine', 0.05); },
  leave() { this.sweep(660, 330, 0.12, 'sine', 0.05); },
  roundStart() { this.chord([392, 523, 659], 0.2, 'triangle', 0.06); },
  roundEnd() { this.chord([523, 659, 784], 0.25, 'sine', 0.06); },
  victory() { this.chord([523, 659, 784, 1046], 0.3, 'sine', 0.07); },
  defeat() { this.sweep(392, 196, 0.35, 'sawtooth', 0.07); },
  chat() { this.tone(360, 0.04, 'sine', 0.03); },
  emote() { this.tone(520, 0.06, 'triangle', 0.04, 700); },
  reward() { this.chord([659, 784, 988], 0.16, 'sine', 0.06); },
  disconnect() { this.sweep(440, 220, 0.2, 'sawtooth', 0.06); },
  melee() { this.sweep(260, 520, 0.09, 'sawtooth', 0.04); this.noise(0.05, 0.015, 1200, 0.6, 'highpass'); },
  reconnect() { this.sweep(220, 440, 0.15, 'sine', 0.05); }
};
try { window.sfx = sfx; } catch {}

function maybeDailyLoginReward() {
  try {
    const today = new Date().toISOString().slice(0, 10);
    if (localStorage.getItem('cw.lastLogin') === today) return;
    localStorage.setItem('cw.lastLogin', today);
    setTimeout(() => showOverlay(`<h2>🎁 GÜNLÜK GİRİŞ</h2><p class="ov-sub">Bugün giriş yaptın — +5 küp bonus!</p><button class="btn primary" id="dailyLoginClose" type="button">TAMAM</button>`), 400);
    setTimeout(() => { const b = $('#dailyLoginClose'); if (b) b.addEventListener('click', hideOverlay); }, 450);
  } catch {}
}

// ---------------------------------------------------------------- ekran / yükleyici
function showScreen(name) {
  for (const id of ['splash', 'menu', 'settings', 'lobby', 'platformSelect', 'roomBrowser']) {
    const el = $('#' + id);
    if (el) el.classList.toggle('hidden', id !== name);
  }
  const hud = $('#hud');
  if (hud) hud.classList.toggle('hidden', name !== 'hud');
  app.phase = name === 'hud' ? 'playing' : name;
  if (name === 'menu') {
    world?.showMenuBackdrop();
  }
}

function showLoader(text = 'Bağlanıyor…') {
  const el = $('#loader');
  const txt = $('#loaderText');
  if (txt) txt.textContent = text;
  if (el) el.classList.remove('hidden');
}

function hideLoader() {
  $('#loader')?.classList.add('hidden');
}

function toast(text, kind = 'info') {
  const host = $('#toasts');
  if (!host) return;
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.innerHTML = escapeHtml(text);
  host.appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 350);
  }, 2600);
}

function haptic(ms = 12) {
  if (!app.settings.haptics || !app.settings.vibration) return;
  try { navigator.vibrate?.(ms); } catch {}
}

// ---------------------------------------------------------------- renk seçimi
function buildSwatches() {
  const host = $('#swatches');
  if (!host) return;
  const open = unlockedFor(app.daily?.streak || 0);
  const base = COLOR_CHOICES.map(
    (c) => `<button type="button" class="swatch${c === app.color ? ' active' : ''}" data-color="${c}" style="--sw:${c}" aria-label="Renk ${c}"></button>`
  ).join('');
  // Günlük seriyle açılan renkler: kilitliyken tıklama uyarı verir.
  const premium = UNLOCKS.map((u) => {
    const unlocked = open.includes(u.color);
    const cls = `swatch${unlocked ? '' : ' locked'}${u.color === app.color ? ' active' : ''}`;
    const title = unlocked ? u.name : `${u.streak} günlük seri ile açılır`;
    return `<button type="button" class="${cls}" data-color="${unlocked ? u.color : ''}"${unlocked ? '' : ` data-locked="${u.streak}"`} style="--sw:${u.color}" title="${title}" aria-label="${u.name}"></button>`;
  }).join('');
  // Kademe renkleri: her 7 günde bir yeni renk, liste sınırsız büyümesin diye
  // yalnız son üç kademe gösterilir; seçili renk her zaman listede kalır.
  const tierColors = recentTierColors(app.daily?.streak || 0);
  const active = app.color;
  if (active && !COLOR_CHOICES.includes(active) && !UNLOCKS.some((u) => u.color === active) && !tierColors.includes(active)) {
    tierColors.push(active);
  }
  const tiers = tierColors.map(
    (c) => `<button type="button" class="swatch tier${c === active ? ' active' : ''}" data-color="${c}" style="--sw:${c}" title="Seri ödülü" aria-label="Seri rengi ${c}"></button>`
  ).join('');
  host.innerHTML = base + premium + tiers;
}

function persistColorSelection() {
  localStorage.setItem('cw.color', app.color);
  const avatar = $('#avatarPreview');
  if (avatar) {
    avatar.style.setProperty('--char', app.color);
    avatar.style.setProperty('--avatar', app.color);
  }
}

// ---------------------------------------------------------------- günlük görevler
// Görev tanımları ve seri hesabı public/js/daily.js içinde (saf fonksiyonlar).
// Burada yalnız depolama ve arayüz var; sunucu değişmiyor.
function saveDaily() {
  try {
    localStorage.setItem('cw.daily', JSON.stringify(app.daily));
  } catch {
    /* depolama kapalıysa oyun devam eder */
  }
}

function initDaily() {
  if (app.account) {
    app.name = app.account.name || app.name;
    app.color = app.account.color || app.color;
  }
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem('cw.daily') || 'null');
  } catch {
    saved = null;
  }
  app.daily = normalizeDaily(saved, dayKey());
  // Seri düşmüşse kilitli renk seçili kalmasın.
  if (UNLOCKS.some((u) => u.color === app.color) && !unlockedFor(app.daily.streak).includes(app.color)) {
    app.color = COLOR_CHOICES[0];
    persistColorSelection();
  }
  saveDaily();
  renderDailyButton();
  renderStreakCard();
  $('#dailyBtn')?.addEventListener('click', openDailyPanel);
  $('#accountBtn')?.addEventListener('click', openAccountPanel);
  $('#achievementsBtn')?.addEventListener('click', openAchievementsPanel);
  $('#dailyChip')?.addEventListener('click', openDailyPanel);
  $('#rewardsBtn')?.addEventListener('click', openRewardsPanel);
  $('#streakCard')?.addEventListener('click', (e) => {
    if (e.target.closest('#rewardsBtn')) return;
    openDailyPanel();
  });
}

// Ana menüdeki seri kartı: gün, kademe ve sonraki ödüle kalan.
function renderStreakCard() {
  const card = $('#streakCard');
  if (!card || !app.daily) return;
  const d = app.daily;
  const info = streakInfo(d.streak);
  const done = dailyDoneCount(d);
  const days = $('#streakDays');
  if (days) days.textContent = `${info.streak} gün seri`;
  const tierEl = $('#streakTier');
  if (tierEl) {
    const prestige = prestigeFor(d.streak);
    const prestigeTag = prestige.prestige ? ` · ${prestige.label}` : '';
    tierEl.textContent = info.streak === 0
      ? 'Bugün 3 görevi bitir, seriyi başlat'
      : `${info.name}${prestigeTag} · ${info.toNext} gün sonra ${info.nextName}`;
  }
  const badge = $('#streakBadge');
  if (badge) {
    badge.textContent = String(info.tier);
    badge.style.setProperty('--tier', info.color || '#35d0ff');
  }
  const fill = $('#streakBarFill');
  if (fill) {
    const ratio = info.streak === 0 ? done / Math.max(1, d.quests.length) : info.progress + done / Math.max(1, d.quests.length) / 7;
    fill.style.width = `${Math.round(Math.min(1, ratio) * 100)}%`;
  }
  const sub = $('#streakSub');
  if (sub) sub.textContent = `${done}/${d.quests.length} görev · en iyi ${d.best} gün`;
}

// Ödül paneli: kazanılan kademeler + önümüzdeki kademeler.
function openRewardsPanel() {
  const d = app.daily;
  if (!d) return;
  const info = streakInfo(d.streak);
  const rows = rewardTiers(d.streak, 7)
    .map(
      (r) => `<div class="reward-row${r.unlocked ? ' open' : ''}">
        <span class="daily-color${r.unlocked ? ' open' : ''}" style="--sw:${r.color}"></span>
        <span class="reward-name">${escapeHtml(r.name)}</span>
        <em>${r.days} gün</em>
        <b>${r.unlocked ? 'AÇIK' : '🔒'}</b>
      </div>`
    )
    .join('');
  showOverlay(`<h2>🎁 SERİ ÖDÜLLERİ</h2>
    <p class="ov-sub">Şu an <b>${info.streak} gün</b> · ${escapeHtml(info.name)}</p>
    <p class="ov-sub small">Her 7 günde yeni bir kademe: rütbe + renk. Seri sınırsız — 100. gün de, 500. gün de ödül verir.</p>
    <div class="reward-list">${rows}</div>
    <button class="btn primary" id="rewardClose" type="button">KAPAT</button>`);
  $('#rewardClose')?.addEventListener('click', hideOverlay);
}

function renderDailyButton() {
  const btn = $('#dailyBtn');
  const d = app.daily;
  if (!d) return;
  const done = dailyDoneCount(d);
  if (btn) btn.textContent = `📅 Günlük ${done}/${d.quests.length} · 🔥 ${d.streak}`;
  // Maç içi çip: aynı ilerlemeyi HUD'da küçük tutar.
  const chip = $('#dailyChip');
  if (chip) {
    chip.textContent = `🎯 ${done}/${d.quests.length}`;
    chip.classList.toggle('complete', done >= d.quests.length && d.quests.length > 0);
    chip.title = d.quests.map((q) => `${q.done ? '✔' : '○'} ${q.label} (${Math.min(q.progress, q.target)}/${q.target})`).join('\n');
  }
}

// Çipte küçük bir zıplama: görev az önce tamamlandı.
function pulseDailyChip() {
  const chip = $('#dailyChip');
  if (!chip) return;
  chip.classList.remove('pop');
  void chip.offsetWidth;
  chip.classList.add('pop');
  setTimeout(() => chip.classList.remove('pop'), 750);
}

// Üç görev de bitince ekranın ortasında kısa bir kutlama kartı.
function celebrateDaily() {
  const d = app.daily;
  if (!d) return;
  const info = streakInfo(d.streak);
  const el = document.createElement('div');
  el.className = 'daily-celebrate';
  el.innerHTML = `<b>🔥 GÜNLÜK TAMAM</b><span>${d.streak} gün seri · ${escapeHtml(info.name)}</span><small>Yeni kademeye ${info.toNext} gün</small>`;
  document.body.appendChild(el);
  // Konfeti patlaması
  for (let i = 0; i < 36; i++) {
    const c = document.createElement('span');
    c.className = 'confetti';
    c.style.left = `${50 + (Math.random() - 0.5) * 60}%`;
    c.style.background = `hsl(${Math.random() * 360},90%,60%)`;
    c.style.animationDelay = `${Math.random() * 0.3}s`;
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 2200);
  }
  setTimeout(() => el.classList.add('out'), 1900);
  setTimeout(() => el.remove(), 2500);
}

const ACHIEVEMENTS = [
  { id: 'kills10', stat: 'kills', need: 10, name: 'İlk Kan', desc: '10 rakip devir' },
  { id: 'kills50', stat: 'kills', need: 50, name: 'Avcı', desc: '50 rakip devir' },
  { id: 'kills200', stat: 'kills', need: 200, name: 'Efsane', desc: '200 rakip devir' },
  { id: 'wins5', stat: 'wins', need: 5, name: 'Galip', desc: '5 maç kazan' },
  { id: 'wins25', stat: 'wins', need: 25, name: 'Şampiyon', desc: '25 maç kazan' },
  { id: 'mined500', stat: 'mined', need: 500, name: 'Madenci', desc: '500 küp kaz' },
  { id: 'crafted20', stat: 'crafted', need: 20, name: 'Mucit', desc: '20 eşya üret' }
];

function loadStats() {
  try { return { kills: 0, deaths: 0, wins: 0, mined: 0, crafted: 0, matches: 0, ...JSON.parse(localStorage.getItem('cw.stats') || '{}') }; }
  catch { return { kills: 0, deaths: 0, wins: 0, mined: 0, crafted: 0, matches: 0 }; }
}
function saveStats(s) {
  try { localStorage.setItem('cw.stats', JSON.stringify(s)); } catch {}
}
function bumpStat(kind, amount = 1) {
  if (!(amount > 0)) return;
  const s = loadStats();
  s[kind] = (s[kind] || 0) + amount;
  saveStats(s);
}

function openAchievementsPanel() {
  const s = loadStats();
  const rows = ACHIEVEMENTS.map((a) => {
    const have = s[a.stat] || 0;
    const done = have >= a.need;
    const pct = Math.min(100, Math.round((have / a.need) * 100));
    return `<div class="daily-row${done ? ' done' : ''}">
      <span>${done ? '🏆' : '🔒'} ${escapeHtml(a.name)} <small>${escapeHtml(a.desc)}</small></span>
      <em>${Math.min(have, a.need)}/${a.need}</em>
      <i style="width:${pct}%"></i>
    </div>`;
  }).join('');
  const doneCount = ACHIEVEMENTS.filter((a) => (s[a.stat] || 0) >= a.need).length;
  showOverlay(`<h2>🏆 BAŞARIMLAR</h2>
    <p class="ov-sub">${doneCount}/${ACHIEVEMENTS.length} açıldı · ${s.matches || 0} maç · ${s.kills || 0} devirme · ${s.wins || 0} zafer</p>
    <div class="daily-list">${rows}</div>
    <button class="btn primary" id="achClose" type="button">KAPAT</button>`);
  $('#achClose')?.addEventListener('click', hideOverlay);
}

function openAccountPanel() {
  const acc = app.account || { name: app.name, color: app.color, createdAt: Date.now() };
  showOverlay(`<h2>👤 HESAP</h2>
    <p class="ov-sub">Adın ve rengin bu cihazda saklanır.</p>
    <div class="daily-list">
      <label class="ov-sub">Ad <input id="accName" type="text" value="${escapeHtml(acc.name || '')}" maxlength="16" style="width:100%"></label>
      <div class="swatches" id="accSwatches" style="margin-top:8px"></div>
    </div>
    <div style="display:flex;gap:8px;margin-top:10px">
      <button class="btn primary" id="accSave" type="button">KAYDET</button>
      <button class="btn ghost" id="accLogout" type="button">ÇIKIŞ</button>
      <button class="btn ghost" id="accClose" type="button">KAPAT</button>
    </div>`);
  const sw = $('#accSwatches');
  if (sw) {
    sw.innerHTML = COLOR_CHOICES.map((c) => `<button class="swatch${c === (acc.color || app.color) ? ' active' : ''}" data-color="${c}" style="background:${c}"></button>`).join('');
    sw.addEventListener('click', (e) => {
      const b = e.target.closest('.swatch');
      if (!b) return;
      for (const s of $$('.swatch', sw)) s.classList.toggle('active', s === b);
      app.color = b.dataset.color;
    });
  }
  $('#accSave')?.addEventListener('click', async () => {
    const name = ($('#accName')?.value || '').trim() || 'Oyuncu';
    const password = prompt('Şifre (en az 3 karakter):') || '';
    app.name = name;
    let serverAcc = null;
    try {
      let r = await fetch('/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, password, color: app.color }) });
      let j = await r.json();
      if (!j.ok && j.reason === 'exists') {
        r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, password }) });
        j = await r.json();
      }
      if (j.ok) serverAcc = j.account;
    } catch {}
    app.account = serverAcc || { name, color: app.color, createdAt: acc.createdAt || Date.now() };
    saveAccount(app.account);
    localStorage.setItem('cw.name', name);
    localStorage.setItem('cw.color', app.color);
    persistColorSelection();
    toast('Hesap kaydedildi', 'good');
    hideOverlay();
  });
  $('#accLogout')?.addEventListener('click', () => {
    app.account = null;
    localStorage.removeItem('cw.account');
    toast('Çıkış yapıldı', 'warn');
    hideOverlay();
  });
  $('#accClose')?.addEventListener('click', hideOverlay);
}

function openDailyPanel() {
  const d = app.daily;
  if (!d) return;
  const rows = d.quests.map((q) => {
    const pct = Math.round((Math.min(q.progress, q.target) / q.target) * 100);
    return `<div class="daily-row${q.done ? ' done' : ''}">
      <span>${q.done ? '✔' : '○'} ${escapeHtml(q.label)}</span>
      <em>${Math.min(q.progress, q.target)}/${q.target}</em>
      <i style="width:${pct}%"></i>
    </div>`;
  }).join('');
  const done = dailyDoneCount(d);
  const locked = UNLOCKS.map((u) => {
    const open = unlockedFor(d.streak).includes(u.color);
    return `<span class="daily-color${open ? ' open' : ''}" style="--sw:${u.color}" title="${open ? 'Açık' : `${u.streak} gün seri`}"></span>`;
  }).join('');
  showOverlay(`<h2>📅 GÜNLÜK GÖREVLER</h2>
    <p class="ov-sub">Seri: 🔥 ${d.streak} gün · En iyi: ${d.best} gün</p>
    <div class="daily-list">${rows}</div>
    <p class="ov-sub small">${done}/${d.quests.length} tamamlandı. Üçü de bitince seri artar.</p>
    <div class="daily-colors">${locked}</div>
    <button class="btn primary" id="dailyClose" type="button">KAPAT</button>`);
  $('#dailyClose')?.addEventListener('click', hideOverlay);
}

// Oyun olaylarından günlük ilerleme işler.
function dailyTick(kind, amount = 1) {
  if (!app.daily || !(amount > 0)) return;
  const before = new Set(app.daily.quests.filter((q) => q.done).map((q) => q.id));
  const res = dailyAddProgress(app.daily, kind, amount);
  if (!res.changed) return;
  app.daily = res.state;
  // Yeni tamamlanan her görev için maç içinde kısa bir kutlama.
  for (const q of app.daily.quests) {
    if (!q.done || before.has(q.id)) continue;
    toast(`✔ Görev tamam: ${q.label} · ${dailyDoneCount(app.daily)}/${app.daily.quests.length}`, 'good');
  }
  pulseDailyChip();
  if (dailyAllDone(app.daily)) {
    const fin = completeDaily(app.daily);
    app.daily = fin.state;
    if (fin.completed) {
      const info = streakInfo(app.daily.streak);
      toast(`Günlük tamam! 🔥 ${app.daily.streak} gün · ${info.name}`, 'good');
      if (tierFor(app.daily.streak) > tierFor(app.daily.streak - 1)) {
        toast(`Yeni kademe: ${tierName(tierFor(app.daily.streak))} · yeni renk açıldı 🎨`, 'good');
      }
      sfx.craft();
      celebrateDaily();
      buildSwatches();
    }
  }
  saveDaily();
  renderDailyButton();
  renderStreakCard();
  if ($('#dailyClose')) openDailyPanel();
}

// ---------------------------------------------------------------- ayarlar
function applySettings({ persist = true } = {}) {
  const s = app.settings;
  if (persist) localStorage.setItem('cw.settings', JSON.stringify(s));

  document.documentElement.dataset.motion = s.motion ? 'off' : 'on';
  document.documentElement.dataset.colorblind = s.colorblind ? 'on' : 'off';
  document.documentElement.style.setProperty('--btn-scale', String(s.btnSize / 100));
  document.documentElement.style.setProperty('--btn-alpha', String(s.btnAlpha / 100));
  document.documentElement.dataset.hand = s.hand === 'left' ? 'left' : 'right';

  world?.setQuality(s.quality);

  for (const btn of $$('#qualitySeg button')) btn.classList.toggle('active', btn.dataset.q === s.quality);
  for (const btn of $$('#handSeg button')) btn.classList.toggle('active', btn.dataset.hand === s.hand);
  const setToggle = (sel, on) => {
    const el = $(sel);
    if (!el) return;
    el.classList.toggle('on', !!on);
    el.setAttribute('aria-checked', String(!!on));
  };
  setToggle('#colorblindToggle', s.colorblind);
  setToggle('#motionToggle', s.motion);
  setToggle('#hapticsToggle', s.haptics);
  // v2 anahtarları: düşük grafikte ağır olanlar otomatik kapanır.
  if (s.quality === 'low') {
    s.dmgNumbers = false;
    s.motion = true;
    s.aimAssist = false;
  }
  setToggle('#featDmgToggle', s.dmgNumbers);
  setToggle('#featDirectorToggle', s.director);
  setToggle('#aimToggle', s.aimAssist);
  const prof = $('#aimProfileSel');
  if (prof) prof.value = AIM_PROFILES[s.aimProfile] ? s.aimProfile : 'starter';
  if (world) {
    world.lookScale = profileFor(s.aimProfile).sens * (Number(s.sensitivity) || 1);
    world.invertY = !!s.invertY;
    world.baseFov = Number(s.fov) || 62;
  }
  setToggle('#minimapToggle', s.minimap);
  setToggle('#notifyToggle', s.notify);
  setToggle('#playtimeToggle', s.playtime);
  setToggle('#parentToggle', s.parentMode);
  // Ses mikseri: tüm efektlerin ana ses seviyesi.
  sfx.volume = Math.max(0, Math.min(1, (Number(s.mix) || 0) / 100));
  const mix = $('#mixRange');
  if (mix) mix.value = String(s.mix ?? 80);
  const mixVal = $('#mixVal');
  if (mixVal) mixVal.textContent = (s.mix ?? 80) + '%';
  const size = $('#btnSizeRange');
  const alpha = $('#btnAlphaRange');
  if (size) size.value = String(s.btnSize);
  if (alpha) alpha.value = String(s.btnAlpha);
  const sv = $('#btnSizeVal');
  const av = $('#btnAlphaVal');
  if (sv) sv.textContent = s.btnSize + '%';
  if (av) av.textContent = s.btnAlpha + '%';

  // buton haritası güncelle (reassign)
  updateButtonMap();
}

// Host, sunucudaki özellik anahtarını değiştirir (her özellik ayardan kapatılabilir).
function syncRoomFeature(key, on) {
  if (!net.isOpen || app.hostId !== app.myId) return;
  net.send('setFeature', { key, on });
}

function openSettings(from = app.phase) {
  // Oyun içinden açıldıysa 'playing' değil 'hud' olarak hatırla; aksi halde
  // kapatınca showScreen('playing') hiçbir ekranı göstermez ve HUD kaybolur.
  app.settingsReturn = from === 'playing' ? 'hud' : from;
  app.settingsOpen = true;
  showScreen('settings');
  sfx.ui();
}

function closeSettings() {
  app.settingsOpen = false;
  showScreen(app.settingsReturn === 'hud' ? 'hud' : app.settingsReturn || 'menu');
  sfx.ui();
}

// ---------------------------------------------------------------- lobi
function renderLobby(room) {
  app.room = room;
  app.hostId = room.hostId;
  const codeEl = $('#roomCode');
  if (codeEl) codeEl.textContent = room.code || '-----';
  const chip = $('#roomChip');
  if (chip) chip.textContent = 'ODA · ' + (room.code || '-----');

  const count = $('#playerCount');
  if (count) count.textContent = `${room.players.length}/${room.mode?.maxPlayers || 8}`;

  const chips = $('#playerChips');
  if (chips) {
    chips.innerHTML = room.players
      .map(
        (p) => `<div class="player-chip${p.id === app.myId ? ' me' : ''}">
          <i style="background:${escapeHtml(p.color)}"></i>
          <span>${escapeHtml(p.name)}</span>
          ${p.isHost ? '<b>HOST</b>' : ''}
        </div>`
      )
      .join('');
  }

  const mapList = $('#mapList');
  if (mapList && Array.isArray(room.maps)) {
    mapList.innerHTML = room.maps
      .map((m) => {
        // Kart arka planı: arenanın kendi görüntüsü (public/maps/<id>.jpg).
        const accent = '#' + ((Number(m.theme?.accent) || 0x35d0ff) >>> 0).toString(16).padStart(6, '0');
        const img = `/maps/${encodeURIComponent(m.id)}.jpg`;
        return `<button class="map-card${m.id === room.mapId ? ' active' : ''}" data-map="${escapeHtml(m.id)}" style="--c1:${accent};--map-img:url('${img}')">
          <b>${escapeHtml(m.name)}</b>
          <small>${escapeHtml(m.tag || m.theme || '')} · ${m.radius}m</small>
        </button>`;
      })
      .join('');
  }

  const isHost = room.hostId === app.myId;
  const startBtn = $('#startBtn');
  if (startBtn) {
    startBtn.disabled = !isHost;
    startBtn.textContent = isHost ? (room.players.length > 1 ? 'SAVAŞI BAŞLAT' : 'BOTLARA KARŞI BAŞLAT (tek başına)') : 'HOST BEKLENİYOR';
  }
  const modeId = room.mode?.id || 'classic';
  const modeLabel = MODE_NAMES[modeId] || 'KLASİK';
  const note = $('#lobbyNote');
  if (note) {
    note.textContent = isHost
      ? `${modeLabel} · ${room.mode?.description || 'Hazırsan başlat. Küp kaz, yaz, dönüştür.'}`
      : `Host haritayı ve modu seçecek · şu an ${modeLabel}`;
  }
  for (const b of $$('#lobbyModeSelector .mode-btn')) {
    b.classList.toggle('active', b.dataset.mode === modeId);
    b.disabled = !isHost;
  }
}

// ---------------------------------------------------------------- HUD
function ensureHudExtras() {
  if (!$('#scoreboard')) {
    const sb = document.createElement('div');
    sb.id = 'scoreboard';
    sb.className = 'hidden';
    sb.innerHTML = '<h3>SKOR TABLOSU</h3><div class="sb-body"></div>';
    $('#hud')?.appendChild(sb);
  }
  if (!$('#hitmarker')) {
    const hm = document.createElement('div');
    hm.id = 'hitmarker';
    hm.innerHTML = '<i></i><i></i><i></i><i></i>';
    $('#hud')?.appendChild(hm);
  }
  if (!$('#vignette')) {
    const v = document.createElement('div');
    v.id = 'vignette';
    $('#hud')?.appendChild(v);
  }
  if (!$('#fpsChip')) {
    const chip = document.createElement('div');
    chip.id = 'fpsChip';
    chip.className = 'chip fps-chip';
    chip.textContent = '60 FPS · 0 ms';
    $('.topbar')?.appendChild(chip);
  }
  if (!$('#streakBanner')) {
    const b = document.createElement('div');
    b.id = 'streakBanner';
    b.className = 'streak-banner';
    $('#hud')?.appendChild(b);
  }
  if (!$('#minimap')) {
    const box = document.createElement('div');
    box.id = 'minimap';
    box.className = 'minimap';
    box.innerHTML = '<canvas width="168" height="168"></canvas><b>ARENA</b>';
    $('#hud')?.appendChild(box);
    box.addEventListener('wheel', (e) => {
      e.preventDefault();
      const cur = Number(app.settings.minimapZoom) || 1;
      app.settings.minimapZoom = Math.max(0.5, Math.min(2.5, cur + (e.deltaY < 0 ? 0.2 : -0.2)));
      applySettings();
    }, { passive: false });
  }
  if (!$('#directorChip')) {
    const chip = document.createElement('span');
    chip.id = 'directorChip';
    chip.className = 'hud-tag director hidden';
    chip.textContent = 'YÖNETMEN';
    $('.hud-tags')?.appendChild(chip);
  }
  if (!$('#petChip')) {
    const chip = document.createElement('span');
    chip.id = 'petChip';
    chip.className = 'hud-tag pet hidden';
    chip.textContent = '🐾';
    $('.hud-tags')?.appendChild(chip);
  }
  if (!$('#buffChips')) {
    const box = document.createElement('div');
    box.id = 'buffChips';
    box.className = 'buff-chips';
    $('#hud')?.appendChild(box);
  }
}

function updateHud() {
  const st = app.state;
  const me = st?.players?.find((p) => p.id === app.myId);
  if (me) {
    app.cubes = me.cubes;
    app.hp = me.hp;
  }
  const cubes = $('#cubeCount');
  if (cubes) cubes.textContent = String(app.cubes);
  const timer = $('#timer');
  if (timer && st) {
    const t = Math.max(0, st.timeLeft | 0);
    timer.textContent = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  }
  const hp = $('#hpFill');
  if (hp) {
    const pct = Math.max(0, Math.min(100, app.hp));
    hp.style.width = pct + '%';
    hp.classList.toggle('low', pct <= 30);
  }
  const vig = $('#vignette');
  if (vig) vig.style.opacity = String(Math.max(0, Math.min(1, (45 - app.hp) / 45)));
  const score = $('#scoreLine');
  if (score && me) score.textContent = `K ${me.kills || 0} · Ö ${me.deaths || 0}`;

  // mod / takım / güvenli alan etiketleri
  const modeChip = $('#modeChip');
  if (modeChip) modeChip.textContent = MODE_NAMES[st?.modeId] || 'KLASİK';
  const teamChip = $('#teamChip');
  if (teamChip) {
    const team = me?.team || null;
    teamChip.classList.toggle('hidden', !team);
    if (team) {
      teamChip.textContent = 'TAKIM ' + team;
      teamChip.classList.toggle('b', team === 'B');
    }
  }
  const zoneWarn = $('#zoneWarn');
  if (zoneWarn) {
    let outside = false;
    if (st?.zone && me) {
      const d = Math.hypot(me.pos[0] - st.zone.x, me.pos[2] - st.zone.z);
      outside = !!me.alive && d > st.zone.r;
    }
    zoneWarn.classList.toggle('hidden', !outside);
  }

  // envanter
  const inv = $('#inv');
  if (inv && me) {
    const sig = (me.items || []).map((i) => i.id + i.label + (i.percent || '')).join('|') + '#' + me.active;
    if (sig !== app.invSig) {
      app.invSig = sig;
      inv.innerHTML = (me.items || [])
        .map(
          (it, idx) => `<button class="slot${idx === me.active ? ' active' : ''}" data-index="${idx}">
            <i style="background:${escapeHtml(it.color || '#35d0ff')}"></i>
            <span>${escapeHtml(it.label || 'Eşya')}</span>
            <b>${idx + 1}</b>
          </button>`
        )
        .join('') || '<div class="slot empty"><span>Envanter boş — küp kaz ve ÜRET</span></div>';
    }
  }

  // kısmi üretim ilerlemesi
  if (me?.building) renderBuildProgress(me.building);

  if (app.scoreOpen && st) renderScoreboard(st);
}

function renderScoreboard(st) {
  const body = $('#scoreboard .sb-body');
  if (!body) return;
  const teamLine = st.teamScore && (st.modeId === 'team')
    ? `<div class="sb-teams">A ${st.teamScore.A || 0} — ${st.teamScore.B || 0} B</div>`
    : '';
  const rows = [...st.players]
    .sort((a, b) => (b.kills || 0) - (a.kills || 0) || (b.cubes || 0) - (a.cubes || 0))
    .map(
      (p, i) => `<div class="sb-row${p.id === app.myId ? ' me' : ''}">
        <b>${i + 1}</b>
        <i style="background:${escapeHtml(p.color)}"></i>
        <span>${escapeHtml(p.name)}${p.team ? ` <em class="sb-team">${escapeHtml(p.team)}</em>` : ''}</span>
        <em>${p.kills || 0}K</em>
        <em>${p.deaths || 0}Ö</em>
        <em>${p.cubes || 0}◆</em>
      </div>`
    );
  body.innerHTML = teamLine + rows.join('');
}

function toggleScoreboard(on = !app.scoreOpen) {
  app.scoreOpen = on;
  $('#scoreboard')?.classList.toggle('hidden', !on);
  if (on && app.state) renderScoreboard(app.state);
}

function renderBuildProgress(b) {
  const card = $('#aiCard');
  if (!card) return;
  // Aynı inşa için kart kapatıldıysa bir daha kendiliğinden açılmasın.
  const key = `${b.label || ''}|${b.cost || 0}`;
  if (key !== app.buildCardKey) {
    app.buildCardKey = key;
    app.buildCardHidden = false;
  }
  if (app.buildCardHidden) {
    card.classList.add('hidden');
    return;
  }
  card.classList.remove('hidden');
  const pct = Math.max(0, Math.min(100, Math.round((b.paid / Math.max(1, b.cost)) * 100)));
  const shown = Math.round((b.progress || 0) * 100);
  const missing = Math.max(0, b.need || 0);
  card.innerHTML = `
    <button class="ai-close btn round small" aria-label="Kapat">✕</button>
    <h4>İNŞA · ${escapeHtml(b.label)}</h4>
    <div class="build-bar"><i style="width:${shown}%"></i></div>
    <p class="build-note">%${shown} yapıldı${missing > 0 ? ` · <b>${missing} küp daha lazım</b> · elindekiyle %${pct} kadarı ödendi` : ' · tamamlanıyor…'}</p>
    ${missing > 0 ? '<p class="build-hint">KAZ ile zemin kaz — küp geldikçe inşa kendiliğinden tamamlanır.</p>' : ''}
  `;
}

// Üretim öncesi izometrik 3D önizleme: parçaları küp yüzeyleriyle çizer.
function drawModelPreview(canvas, parts) {
  if (!canvas || !Array.isArray(parts) || !parts.length) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  // Sınırlar
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of parts) {
    minX = Math.min(minX, p[3] - p[0] / 2); maxX = Math.max(maxX, p[3] + p[0] / 2);
    minY = Math.min(minY, p[4] - p[1] / 2); maxY = Math.max(maxY, p[4] + p[1] / 2);
    minZ = Math.min(minZ, p[5] - p[2] / 2); maxZ = Math.max(maxZ, p[5] + p[2] / 2);
  }
  const size = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 0.3);
  const scale = Math.min(W, H) / (size * 2.1);
  const cx = W / 2;
  const cy = H / 2 + (maxY - minY) * scale * 0.18;
  const ox = (minX + maxX) / 2;
  const oz = (minZ + maxZ) / 2;
  const oy = (minY + maxY) / 2;
  const iso = (x, y, z) => [cx + (x - ox - (z - oz)) * scale, cy - (y - oy) * scale + (x - ox + z - oz) * scale * 0.45];
  const sorted = parts.map((p, i) => ({ p, i })).sort((a, b) => (a.p[3] + a.p[4] + a.p[5]) - (b.p[3] + b.p[4] + b.p[5]));
  const shade = (hex, f) => {
    const n = Number(hex) || 0x888888;
    const r = Math.max(0, Math.min(255, ((n >> 16) & 255) * f));
    const g = Math.max(0, Math.min(255, ((n >> 8) & 255) * f));
    const b = Math.max(0, Math.min(255, (n & 255) * f));
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  };
  for (const { p } of sorted) {
    const hx = p[0] / 2, hy = p[1] / 2, hz = p[2] / 2;
    const x0 = p[3] - hx, x1 = p[3] + hx;
    const y0 = p[4] - hy, y1 = p[4] + hy;
    const z0 = p[5] - hz, z1 = p[5] + hz;
    const P = (x, y, z) => iso(x, y, z);
    const top = [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)];
    const left = [P(x0, y0, z1), P(x0, y1, z1), P(x1, y1, z1), P(x1, y0, z1)];
    const right = [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)];
    const faces = [[top, 1.15], [left, 0.82], [right, 0.62]];
    for (const [face, f] of faces) {
      ctx.beginPath();
      ctx.moveTo(face[0][0], face[0][1]);
      for (let k = 1; k < 4; k++) ctx.lineTo(face[k][0], face[k][1]);
      ctx.closePath();
      ctx.fillStyle = shade(p[6], f);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
  }
}

// Basit model kalite puanı: parça sayısı, renk çeşitliliği ve simetri.
function modelQuality(parts) {
  if (!Array.isArray(parts) || !parts.length) return 0;
  const colors = new Set(parts.map((p) => p[6])).size;
  let symmetric = 0;
  for (const p of parts) {
    if (p[3] > 0.05 && parts.some((q) => Math.abs(q[3] + p[3]) < 0.05 && Math.abs(q[4] - p[4]) < 0.05 && Math.abs(q[5] - p[5]) < 0.05)) symmetric++;
  }
  const countScore = Math.min(1, parts.length / 55);
  const colorScore = Math.min(1, colors / 5);
  const symmetryScore = Math.min(1, (symmetric / parts.length) * 2.2);
  return Math.round(Math.min(100, countScore * 40 + colorScore * 30 + symmetryScore * 30));
}

function renderCraftResult(res) {
  const card = $('#aiCard');
  if (!card) return;
  // Kullanıcı yeni bir üretim denedi: kart yeniden görünür.
  app.buildCardHidden = false;
  app.buildCardKey = '';
  card.classList.remove('hidden');
  const close = '<button class="ai-close btn round small" aria-label="Kapat">✕</button>';

  if (!res.ok) {
    const spec = res.spec || {};
    let why = 'Üretim başlamadı.';
    if (res.reason === 'cubes') why = `Hiç küpün yok. Önce zemin kaz (KAZ / E) — <b>${res.cost ?? spec.cost ?? '?'} küp</b> gerekiyor.`;
    if (res.reason === 'dead') why = 'Ölüyken üretemezsin. Doğmanı bekle.';
    if (res.reason === 'full') why = 'Envanter dolu (4/4). Bir slotu kullan ya da maçı bekle.';
    if (res.reason === 'busy') why = 'Zaten bir şey inşa ediyorsun. Bitmesini bekle.';
    if (res.reason === 'pets') why = 'En fazla 4 hayvan çağırabilirsin. Yeni turda ya da biri öldükten sonra dene.';
    if (res.reason === 'unsafe') why = escapeHtml(res.message || 'Bu istek güvenlik süzgecine takıldı. Başka bir şey yazabilirsin.');
    card.innerHTML = `${close}<h4>ÜRETİM</h4><p class="build-note">${why}</p>`;
  } else {
    const spec = res.spec || {};
    const pct = res.percent ?? 100;
    const need = res.need ?? 0;
    card.innerHTML = `
      ${close}
      <h4>${escapeHtml(spec.label || 'Eşya')}</h4>
      <canvas class="model-preview" width="300" height="150" aria-label="3B model önizleme"></canvas>
      <div class="ai-meta">
        <span>${escapeHtml(spec.category || '')}</span>
        <span>${escapeHtml(spec.behavior || '')}</span>
        <span title="Bu üretim için gereken küp">${spec.cost ?? res.cost ?? '?'} küp</span>
        ${Array.isArray(spec.palette) ? `<span class="palette">${spec.palette.map((c) => `<i style="background:${escapeHtml(c)}"></i>`).join('')}</span>` : ''}
        ${spec.procedural ? '<span>✨ CubeMind özgün model</span>' : ''}
        ${Array.isArray(spec.parts) ? `<span title="Parça, renk ve simetri puanı">Kalite %${modelQuality(spec.parts)}</span>` : ''}
      </div>
      <div class="build-bar"><i style="width:${pct}%"></i></div>
      <p class="build-note">${
        need > 0
          ? `<b>%${pct} kadarı yapıldı</b> · ${need} küp daha lazım. Kazıp küp buldukça kendiliğinden tamamlanır.`
          : 'Tam küple başladı — birkaç saniye içinde elinde.'
      }</p>
    `;
    sfx.craft();
    drawModelPreview(card.querySelector('.model-preview'), spec.parts);
    // Üretim başladı: kutu temizlenir, sıradaki icat hemen yazılabilsin.
    const input = $('#craftInput');
    if (input) input.value = '';
  }
  clearTimeout(app.craftTimer);
  if (res.ok && !(res.need > 0)) {
    app.craftTimer = setTimeout(() => card.classList.add('hidden'), 6000);
  }
}

// ---------------------------------------------------------------- giriş / çıkış
// Cihaza bağlı jeton: kopma sonrası sunucudaki 30 sn'lik hayaletle eşleşir.
function reconnectToken() {
  let token = '';
  try {
    token = localStorage.getItem('cw.token') || '';
  } catch {
    token = '';
  }
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(token)) {
    const raw = (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2) + Date.now().toString(36);
    token = raw.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
    try {
      localStorage.setItem('cw.token', token);
    } catch {
      /* yoksay */
    }
  }
  return token;
}

let reconnectTimer = null;
let reconnectAttempts = 0;
let reconnectPending = false;

function stopReconnect() {
  clearTimeout(reconnectTimer);
  reconnectTimer = null;
  reconnectAttempts = 0;
  reconnectPending = false;
}

// Bağlantı koptu: 6 denemeye kadar aynı odaya, aynı jetonla geri dön.
function startReconnect() {
  if (reconnectTimer) return;
  const MAX = 6;
  showOverlay('<h2>BAĞLANTI KOPTU</h2><p class="ov-sub" id="reconnectNote">Yeniden bağlanılıyor…</p>');
  const attempt = async () => {
    reconnectTimer = null;
    if (reconnectAttempts >= MAX) {
      showOverlay('<h2>BAĞLANTI KOPTU</h2><p class="ov-sub">Sunucuya ulaşılamıyor. İnternetini kontrol edip tekrar dene.</p><button class="btn primary" onclick="location.reload()">Yeniden bağlan</button>');
      return;
    }
    reconnectAttempts += 1;
    const note = document.getElementById('reconnectNote');
    if (note) note.textContent = `Yeniden bağlanılıyor… ${reconnectAttempts}/${MAX}`;
    try {
      if (!net.isOpen) await net.connect();
      reconnectPending = true;
      net.send('join', { name: app.name, color: app.color, code: app.code, token: reconnectToken() });
    } catch {
      reconnectPending = false;
    }
    reconnectTimer = setTimeout(attempt, reconnectPending ? 5000 : Math.min(8000, 1000 * reconnectAttempts));
  };
  attempt();
}

async function joinGame(code, opts = {}) {
  const nameEl = $('#nameInput');
  const name = ((nameEl && nameEl.value) || app.name || '').trim().slice(0, 14) || 'Oyuncu';
  app.name = name;
  localStorage.setItem('cw.name', name);
  localStorage.setItem('cw.color', app.color);

  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    showLoader(attempt === 1 ? 'Arena bağlanıyor…' : `Sunucu uyanıyor… ${attempt}/3`);
    try {
      // Render ücretsiz plan: uykudaki servis 30–60 sn'de açılır, bu yüzden
      // ilk deneme uzun bekler ve toplam üç kez denenir.
      if (!net.isOpen) await net.connect(attempt === 1 ? 20000 : 40000);
      net.send('join', { name, color: app.color, code: code || '', quick: !!opts.quick, token: reconnectToken() });
      if (code) localStorage.setItem('cw.lastRoom', code.toUpperCase());
      hideLoader();
      return;
    } catch (err) {
      lastErr = err;
      try {
        net.ws?.close();
      } catch {
        /* yoksay */
      }
      if (attempt < 3) await new Promise((r) => setTimeout(r, 1500));
    }
  }
  hideLoader();
  toast('Sunucuya bağlanılamadı. Sunucu uyanıyor olabilir.', 'bad');
  showOverlay(`<h2>SUNUCUYA ULAŞILAMADI</h2>
    <p class="ov-sub">Sunucu uykuya geçmiş olabilir; ilk açılış 30–60 saniye sürebilir.</p>
    <button class="btn primary" id="retryJoin" type="button">TEKRAR DENE</button>`);
  $('#retryJoin')?.addEventListener('click', () => {
    hideOverlay();
    joinGame(code, opts);
  });
  console.error('join error', lastErr);
}

// Sayfa açılırken sunucuyu dürt: oyuncu oyna dediğinde servis uyanık olsun.
function wakeServer() {
  if (!/^https?:/.test(location.protocol)) return;
  fetch('/healthz', { cache: 'no-store' }).catch(() => {});
  // Menüdeyken soketi arka planda kur: oyna'ya basınca bekleme olmasın.
  setTimeout(() => {
    if (!net.isOpen) net.connect(40000).catch(() => {});
  }, 900);
}

// ---------------------------------------------------------------- üretim
function submitCraft() {
  const input = $('#craftInput');
  const text = (input?.value || '').trim();
  if (!text) {
    toast('Ne inşa edelim? Kutuya bir şey yaz.', 'warn');
    input?.focus();
    return;
  }
  if (app.phase !== 'playing') {
    toast('Maç başlayınca üretebilirsin.', 'warn');
    return;
  }
  net.send('craft', { text });
  sfx.ui();
}

// ---------------------------------------------------------------- kazma
function beginMining() {
  app.digging = true;
  app.nextMine = 0;
  const hint = $('#pickupHint');
  if (hint) hint.classList.add('hidden');
}

function endMining() {
  app.digging = false;
  if (world) {
    world.local.digging = false;
    world.highlightGround(null);
  }
}

function updateMining() {
  if (!world) return;
  if (!app.digging || app.phase !== 'playing') {
    world.local.digging = false;
    return;
  }
  const target = world.groundTarget(world.local.pos, world.camYaw + Math.PI);
  world.highlightGround(target);
  world.local.digging = !!target;
  if (target && performance.now() >= app.nextMine) {
    app.nextMine = performance.now() + 120;
    net.send('mine', { i: target.i, j: target.j });
    sfx.mine();
    const hp = app.settings?.mineProfile === 'light' ? 3 : app.settings?.mineProfile === 'heavy' ? 10 : 6;
    haptic(hp);
  }
}

// ---------------------------------------------------------------- ateş
function sendFire() {
  if (app.phase !== 'playing' || !world) return;
  let d = world.getAimDir();
  // 5 · yumuşak nişan yardımı: düşük grafikte kapalı, ayardan kapatılabilir.
  if (app.settings.aimAssist && app.settings.quality !== 'low') {
    const profile = profileFor(app.settings.aimProfile);
    const cam = world.camera.position;
    const targets = (app.state?.players || [])
      .filter((p) => p.id !== app.myId && p.alive !== false)
      .map((p) => ({ x: p.pos[0], y: p.pos[1] + 1.1, z: p.pos[2], ox: cam.x, oy: cam.y, oz: cam.z }));
    d = aimAssistDir(d, targets, { strength: profile.assist, angleDeg: profile.angle });
  }
  net.send('fire', { dir: { x: d.x, y: d.y, z: d.z } });
  world.firePulse();
}

// ---------------------------------------------------------------- girdi
// Momentum tracking: how long forward has been held (seconds)
let forwardHoldTime = 0;
const MAX_MOMENTUM = 2.0; // maximum speed boost factor

function currentInput(dt = 1 / 60) {
  const yaw = world ? world.camYaw : 0;
  const fwdX = -Math.sin(yaw);
  const fwdZ = -Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);

  const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  const r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);

  let wx = fwdX * f + rightX * r;
  let wz = fwdZ * f + rightZ * r;

  if (stick.active) {
    wx += fwdX * stick.y + rightX * stick.x;
    wz += fwdZ * stick.y + rightZ * stick.x;
  }

  const s = app.settings;
  const map = s.btnMap || {
    jump: 'Space',
    crouch: 'ControlLeft',
    dash: 'ShiftLeft',
    fire: 'Mouse0',
    pickup: 'KeyE'
  };

  const shift = !!(keys.ShiftLeft || keys.ShiftRight);
  const grounded = !world || world.local.grounded;

  // ===== MOMENTUM TRACKING =====
  // W/ArrowUp veya joystick ileri basılıyken sayacı artır. Süre gerçek dt ile
  // ilerler; sabit 1/60 kullanmak 30 FPS'te yavaş, 144 FPS'te hızlı hız veriyordu.
  if (f > 0 || (stick.active && stick.y > 0.5)) {
    forwardHoldTime = Math.min(MAX_MOMENTUM, forwardHoldTime + dt);
  } else {
    // Bırakınca saniyede 0.5 hızla geri sön.
    forwardHoldTime = Math.max(0, forwardHoldTime - dt * 0.5);
  }
  // ===========================

  // Zıplama: Space tuşu veya yapılandırmaya göre alternative
  const jumpKey = map.jump;
  const jumpHeld = jumpKey ? keys[jumpKey] || app.jumpHeld : !!(keys.Space || app.jumpHeld);

  // Çömelme: Control veya yapılandırmaya göre alternative
  const crouchKey = map.crouch;
  const crouch = crouchKey ? keys[crouchKey] || app.crouchHeld : !!(keys.ControlLeft || keys.ControlRight || keys.KeyC || app.crouchHeld);

  // Dash: Shift veya yapılandırmaya göre alternative
  const dashKey = map.dash;
  const dashPressed = dashKey ? (performance.now() - (app.lastShiftTap || 0) < 300 && keys[dashKey]) : app.dashPressed;

  // Ateş: Mouse0 veya yapılandırmaya göre alternative
  const fireKey = map.fire;
  const firing = fireKey ? keys[fireKey] && world && world.local.grounded : app.firing;

  // Kumpikleme: E tuşu veya yapılandırmaya göre alternative
  const pickupKey = map.pickup;
  const beginMiningTrigger = pickupKey ? keys[pickupKey] : false;

  return {
    wx,
    wz,
    jump: jumpHeld,
    sprint: shift,
    // Dash artık basılı tutmayla değil tek kullanımlık tetiklemeyle çalışır.
    dashPressed,
    crouch,
    // Shift (veya mobilde zıpla tuşunu havada basılı tutmak) jetpack açar.
    jetpack: !grounded && (shift || jumpHeld),
    beginMiningTrigger,
    // Momentum: 0.0 - 2.0 arası hız boost faktörü
    momentum: forwardHoldTime
  };
}

function bindStick() {
  const zone = $('#stick');
  const knob = $('#knob');
  if (!zone || !knob) return;
  const radius = 46;

  const move = (e) => {
    const rect = zone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > radius) {
      dx = (dx / d) * radius;
      dy = (dy / d) * radius;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    stick.x = dx / radius;
    stick.y = -dy / radius;
    stick.active = true;
  };

  zone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    stick.id = e.pointerId;
    zone.setPointerCapture?.(e.pointerId);
    move(e);
  });
  zone.addEventListener('pointermove', (e) => {
    if (stick.id !== e.pointerId) return;
    move(e);
  });
  const end = (e) => {
    if (stick.id !== e.pointerId) return;
    stick.id = null;
    stick.active = false;
    stick.x = 0;
    stick.y = 0;
    knob.style.transform = 'translate(0, 0)';
  };
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', end);
}

function bindLookAndFire() {
  const canvas = $('#scene');
  if (!canvas) return;

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    sfx.ensure();
    if (e.pointerType === 'touch') {
      look.id = e.pointerId;
      look.x = e.clientX;
      look.y = e.clientY;
      return;
    }
    if (document.pointerLockElement !== canvas) {
      canvas.requestPointerLock?.();
      return;
    }
    if (e.button === 0) {
      app.firing = true;
      sendFire();
    }
    if (e.button === 2) {
      app.aiming = true;
      world?.setAiming(true);
      $('#scope')?.classList.add('on');
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' && look.id === e.pointerId) {
      world?.setLook((e.clientX - look.x) * 1.6, (e.clientY - look.y) * 1.6);
      look.x = e.clientX;
      look.y = e.clientY;
    }
  });

  const endTouch = (e) => {
    if (look.id === e.pointerId) look.id = null;
  };
  canvas.addEventListener('pointerup', (e) => {
    endTouch(e);
    if (e.button === 0) app.firing = false;
    if (e.button === 2) {
      app.aiming = false;
      world?.setAiming(false);
      $('#scope')?.classList.remove('on');
    }
  });
  canvas.addEventListener('pointercancel', endTouch);

  document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === canvas) world?.setLook(e.movementX, e.movementY);
  });

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    const chip = $('#lookChip');
    if (chip) chip.classList.toggle('hidden', locked || app.phase !== 'playing');
    if (!locked) {
      app.firing = false;
      app.aiming = false;
      world?.setAiming(false);
      $('#scope')?.classList.remove('on');
    }
  });

  document.addEventListener('mouseup', (e) => {
    if (e.button === 0) app.firing = false;
  });

  $('#lookChip')?.addEventListener('click', () => canvas.requestPointerLock?.());
}

function toggleViewMode() {
  if (!world) return;
  const mode = world.toggleView();
  const btn = $('#viewBtn');
  if (btn) {
    btn.textContent = mode === 'first' ? '🧍' : '👁';
    btn.title = mode === 'first' ? 'Üçüncü şahıs (V)' : 'Birinci şahıs (V)';
  }
  toast(mode === 'first' ? 'Birinci şahıs bakış · nişangah merkezde' : 'Üçüncü şahıs bakış', 'info');
}

function bindKeys() {
  window.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '');
    keys[e.code] = true;

    if (typing) {
      if (e.code === 'Escape') document.activeElement.blur();
      return;
    }

    if (e.code === 'Enter' || e.code === 'KeyT') {
      e.preventDefault();
      openChat();
      return;
    }
    if (e.code === 'KeyE') {
      e.preventDefault();
      beginMining();
      return;
    }
    if (e.code === 'KeyV' && !e.repeat) {
      e.preventDefault();
      toggleViewMode();
      return;
    }
    if (e.code === 'KeyM' && !e.repeat) {
      app.settings.minimap = !app.settings.minimap;
      applySettings();
      toast(app.settings.minimap ? 'Mini harita açık' : 'Mini harita kapalı', 'info');
      return;
    }
    if (e.code === 'KeyP' && !e.repeat) {
      e.preventDefault();
      try {
        const canvas = world?.renderer?.domElement || document.querySelector('canvas');
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = `cubewar_${Date.now()}.png`;
        a.click();
        toast('Ekran görüntüsü kaydedildi', 'good');
      } catch (err) {
        toast('Ekran görüntüsü alınamadı', 'bad');
      }
      return;
    }
    if (e.code === 'Tab') {
      e.preventDefault();
      toggleScoreboard(true);
      return;
    }
    if (e.code === 'KeyO' || e.code === 'Escape') {
      if (app.settingsOpen) closeSettings();
      else if (app.phase === 'playing' || app.phase === 'lobby' || app.phase === 'menu') {
        app.settingsOpen = true;
        openSettings(app.phase);
      }
      return;
    }
    if (e.code === 'KeyV') {
      e.preventDefault();
      if (!app.listening) startVoice();
      return;
    }
    if (/^Digit[1-4]$/.test(e.code)) {
      const idx = Number(e.code.slice(5)) - 1;
      net.send('switch', { index: idx });
      app.activeIndex = idx;
      return;
    }
    if (e.code === 'Space' && !e.repeat) {
      app.jumpHeld = true;
      sfx.jump();
      e.preventDefault();
    }
    const s = app.settings;
    const map = s.btnMap || {
      jump: 'Space',
      crouch: 'ControlLeft',
      dash: 'ShiftLeft',
      fire: 'Mouse0',
      pickup: 'KeyE'
    };
    if ((map.dash === 'ShiftLeft' || map.dash === 'ShiftRight') && !e.repeat) {
      const shiftKey = map.dash === 'ShiftLeft' ? 'ShiftLeft' : 'ShiftRight';
      const now = performance.now();
      if (now - (app.lastShiftTap || 0) < 300) { app.dashPressed = true; sfx.dash(); }
      app.lastShiftTap = now;
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (e.code === 'KeyE') endMining();
    if (e.code === 'Tab') toggleScoreboard(false);
    if (e.code === 'Space') app.jumpHeld = false;
    if (e.code === 'KeyV') stopVoice();
  });

    window.addEventListener('blur', () => {
    for (const k of Object.keys(keys)) keys[k] = false;
    app.firing = false;
    app.jumpHeld = false;
    endMining();
  });
}

// ---------------------------------------------------------------- buton haritası (reassign)
/***currentInput fonksiyonunda kullanılan öntanımlı anahtar haritası.
 * Her tuş, { act: 'jump|crouch|dash|fire|pickup', code: 'KOD' } şeklinde olabilir.
 * app.settings.btnMap üzerine kullanıcı ayarları yazılır; burada o map uygulanır.
 */
function updateButtonMap() {
  const s = app.settings;
  // öntanımlı harita (varsayılan oyun kontrolü)
  const defaultMap = {
    jump: 'Space',
    crouch: 'ControlLeft',
    dash: 'ShiftLeft',
    fire: 'Mouse0',
    pickup: 'KeyE'
  };
  // kullanıcı haritası = ayarlıysa onu, aksi halde öntanımlı.
  const map = s.btnMap || defaultMap;
  // currentInput içinde kullanılacak yardımcı fonksiyon
  window.__cwBtnMap = {
    jump: map.jump === 'Space',
    crouch: map.crouch === 'ControlLeft',
    dash: map.dash === 'ShiftLeft',
    fire: map.fire === 'Mouse0',
    pickup: map.pickup === 'KeyE'
  };
  // needed for currentInput to read from
  // (currentInput zaten app.settings'e bakar, bu fonksiyon onu senkronize eder)
}

// ---------------------------------------------------------------- sesli komut (Türkçe)
app.listening = false;
let recognition = null;

function startVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    toast('Tarayıcın sesli komutu desteklemiyor. Yazarak üret.', 'warn');
    return;
  }
  try {
    recognition = new SR();
    recognition.lang = 'tr-TR';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (e) => {
      let text = '';
      for (const res of e.results) text += res[0].transcript;
      const input = $('#craftInput');
      if (input) {
        input.value = text.trim();
        input.focus();
      }
      if (e.results[e.results.length - 1].isFinal) {
        app.listening = false;
        $('#micBtn')?.classList.remove('rec');
        submitCraft();
      }
    };
    recognition.onerror = () => {
      app.listening = false;
      $('#micBtn')?.classList.remove('rec');
      toast('Ses algılanamadı. Tekrar dene.', 'warn');
    };
    recognition.onend = () => {
      app.listening = false;
      $('#micBtn')?.classList.remove('rec');
    };
    recognition.start();
    app.listening = true;
    $('#micBtn')?.classList.add('rec');
    haptic(18);
  } catch {
    app.listening = false;
  }
}

function stopVoice() {
  try { recognition?.stop(); } catch {}
  app.listening = false;
  $('#micBtn')?.classList.remove('rec');
}

// ---------------------------------------------------------------- olaylar
function addFeed(html) {
  const host = $('#killfeed');
  if (!host) return;
  const el = document.createElement('div');
  el.className = 'feed-item';
  el.innerHTML = html;
  host.appendChild(el);
  setTimeout(() => el.remove(), 5200);
  while (host.children.length > 5) host.firstChild.remove();
}

function hitMarker(dmg, kill, info = {}) {
  if (app.settings.dmgNumbers === false && !kill) return;
  const hm = $('#hitmarker');
  if (!hm) return;
  hm.classList.remove('hit', 'kill');
  void hm.offsetWidth;
  hm.classList.add('hit');
  if (kill) hm.classList.add('kill');
  if (info.headshot) sfx.tone(1200, 0.06, 'triangle', 0.07, 1800);
  else if (info.crit) sfx.tone(900, 0.05, 'square', 0.05, 1200);
  const num = document.createElement('div');
  const el = info.element && info.element !== 'fiziksel' ? ' el-' + info.element : '';
  num.className = 'dmg-num' + (kill ? ' kill' : '') + el + (info.crit ? ' crit' : '') + (info.headshot ? ' headshot' : '') + (info.blocked ? ' blocked' : '');
  num.textContent = (kill ? '☠ ' : '') + (info.headshot ? '◎ ' : '') + dmg + (info.crit ? '!' : '');
  num.style.setProperty('--dx', `${(Math.random() - 0.5) * 90}px`);
  $('#hud')?.appendChild(num);
  setTimeout(() => num.remove(), 900);
}

function streakBanner(text) {
  const el = $('#streakBanner');
  if (!el) return;
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(app.streakTimer);
  app.streakTimer = setTimeout(() => el.classList.remove('on'), 2400);
}

function showOverlay(html) {
  const card = $('#overlayCard');
  if (card) card.innerHTML = html;
  $('#overlay')?.classList.remove('hidden');
}

function hideOverlay() {
  $('#overlay')?.classList.add('hidden');
}

// Ölüm ekranı: "DEVRİLDİN" yazısı görünür kalır, altında 3-2-1 geri sayar.
function startRespawnCountdown(seconds = 3) {
  stopRespawnCountdown();
  let left = Math.max(1, Math.round(Number(seconds) || 3));
  showOverlay(`<h2>DEVRİLDİN</h2><p class="ov-sub">Yeniden doğuyorsun</p><div class="ov-count" id="respawnCount">${left}</div>`);
  app.respawnTimer = setInterval(() => {
    left -= 1;
    if (left <= 0) {
      stopRespawnCountdown();
      return;
    }
    const el = $('#respawnCount');
    if (el) el.textContent = String(left);
  }, 1000);
}

function stopRespawnCountdown() {
  clearInterval(app.respawnTimer);
  app.respawnTimer = null;
}

function onEvent(ev) {
  if (!world) return;
  switch (ev.kind) {
    case 'announce':
      addFeed(`<span class="mk">•</span> ${escapeHtml(ev.text)}`);
      break;
    case 'petJoin':
      addFeed(`<span class="mk">🐾</span> ${escapeHtml(ev.label || 'Yoldaş')} artık yanında savaşıyor`);
      sfx.collect();
      break;
    case 'kill': {
      addFeed(`<b style="color:#ff6b8f">${escapeHtml(ev.killer)}</b> ▸ ${escapeHtml(ev.victim)}`);
      if (ev.killerId === app.myId) {
        sfx.kill();
        const me = app.state?.players?.find((p) => p.id === app.myId);
        if (me) me.kills = (me.kills || 0) + 1;
        updateHud();
      }
      break;
    }
    case 'hit':
      if (ev.by === app.myId) hitMarker(ev.dmg || 0, false, ev);
      if (ev.id === app.myId && ev.blocked) haptic(14);
      break;
    case 'death':
      if (ev.x != null) world.burst?.(ev.x, ev.y, ev.z, 0xff6b8f, 20, 6);
      if (ev.id === app.myId) sfx.death();
      if (ev.id === app.myId) {
        bumpStat('deaths', 1);
        if (app.state?.respawn === false) {
          showOverlay(`<h2>ELENDİN</h2><p class="ov-sub">Bu modda yeniden doğma yok — tur bitene kadar izliyorsun.</p>`);
        } else {
          startRespawnCountdown(ev.respawnIn ?? 3);
        }
      }
      break;
    case 'respawn':
      if (ev.x != null) world.ring?.(ev.x, ev.y, ev.z, 0x6ee7a8, 2.0);
      if (ev.id === app.myId) sfx.respawn();
      if (ev.id === app.myId) {
        stopRespawnCountdown();
        hideOverlay();
        if (world) {
          world.local.pos.set(ev.x, 0, ev.z);
          world.local.vel.set(0, 0, 0);
        }
      }
      break;
    case 'spawn':
      world.setSpawn(ev.pos);
      stopRespawnCountdown();
      hideOverlay();
      break;
    case 'shoot':
      if (ev.by !== app.myId) sfx.shoot();
      world.muzzleFlash?.(ev.x, ev.y, ev.z, ev.color);
      break;
    case 'boom':
      world.boom(ev.x, ev.y, ev.z, ev.radius || 3, ev.color);
      sfx.boom();
      if (ev.by === app.myId) haptic(30);
      break;
    case 'melee':
      world.meleeSwing(ev.x, ev.y, ev.z, ev.color);
      sfx.melee();
      break;
    case 'liquidBurn':
      world.burst(ev.x, ev.y, ev.z, 0xff5a1f, 6, 2.4);
      sfx.fire();
      if (ev.id === app.myId) haptic(12);
      break;
    case 'heal':
      world.ring(ev.x, ev.y, ev.z, 0x6ee7a8, 1.6);
      sfx.heal();
      break;
    case 'shield':
      world.ring(ev.x, ev.y, ev.z, ev.color || 0x3498db, 2.1);
      break;
    case 'teleport':
      world.burst(ev.x, ev.y, ev.z, ev.color || 0x9b59b6, 14, 5);
      sfx.portal();
      break;
    case 'portalFx':
      world.burst(ev.x, 2, ev.z, ev.color || 0xb06bff, 16, 4);
      sfx.portal();
      break;
    case 'portalPlaced':
      world.ring(ev.x, 1, ev.z, ev.linked ? 0xb06bff : 0x8b95a8, 2.4);
      sfx.portal();
      addFeed(`🌀 ${escapeHtml(ev.by || 'Oyuncu')} portal kurdu${ev.linked ? ' · bağlandı' : ''}`);
      break;
    case 'groundMined':
      world.groundMined(ev.i, ev.j, ev.layer, ev.gain, ev.by !== app.myId, ev.left, ev.total);
      if (ev.by === app.myId) { hitMarker('+' + ev.gain, false); sfx.collectCube(); }
      else sfx.mine();
      break;
    case 'groundBlast':
      world.groundBlast(ev.x, ev.z, ev.tiles);
      sfx.boom();
      break;
    case 'groundPlaced':
      world.restoreGroundLayer(ev.i, ev.j);
      if (ev.by === app.myId) sfx.craft?.();
      break;
    case 'cubeTaken':
      world.hideCube(ev.id, ev.by === app.myId);
      if (ev.by === app.myId) sfx.collectCube();
      break;
    case 'cubeBack':
      world.showCube(ev.id);
      break;
    case 'bastion':
    case 'playerState':
      break;
    case 'craft':
      if (ev.id === app.myId) {
        sfx.craft();
        toast('Üretildi: ' + (ev.item?.label || 'eşya'), 'good');
        // İnşa kartı %99'da takılı kalmasın: tamamlanınca kapat.
        const buildCard = $('#aiCard');
        if (buildCard) {
          clearTimeout(app.craftTimer);
          buildCard.classList.add('hidden');
        }
      } else {
        addFeed(`${escapeHtml(ev.name)} üretti: ${escapeHtml(ev.item?.label || '')}`);
      }
      break;
    case 'buildStart':
      if (ev.id !== app.myId) addFeed(`${escapeHtml(ev.name)} inşa ediyor: ${escapeHtml(ev.label)}`);
      break;
    case 'buildResume':
      if (ev.id === app.myId) toast('Küp tamamlandı — inşa devam ediyor', 'good');
      break;
    case 'streak':
      if (ev.id === app.myId) streakBanner('SERİ x' + ev.streak + ' · ' + ev.text);
      addFeed(`<b style="color:#ffcf5c">${escapeHtml(ev.text)}</b> ${escapeHtml(ev.name)}`);
      break;
    case 'emote':
      addFeed(`<i>${escapeHtml(ev.text)}</i>`);
      break;
    default:
      break;
  }
}

// ---------------------------------------------------------------- mini harita / NPC / görev (v2.1)
function drawMinimap() {
  const box = $('#minimap');
  if (!box) return;
  const show = !!app.settings.minimap && app.phase === 'playing';
  box.classList.toggle('hidden', !show);
  if (!show) return;
  const cv = box.querySelector('canvas');
  const g = cv?.getContext('2d');
  if (!cv || !g) return;
  const size = cv.width, R = size / 2 - 7;
  const zoom = Math.max(0.5, Math.min(2.5, Number(app.settings.minimapZoom) || 1));
  const worldR = Math.max(10, (app.mapInfo?.radius || 30) / zoom);
  const toPx = (x, z) => [size / 2 + (x / worldR) * R, size / 2 + (z / worldR) * R];
  g.clearRect(0, 0, size, size);
  g.save();
  g.beginPath();
  g.arc(size / 2, size / 2, R + 5, 0, Math.PI * 2);
  g.fillStyle = 'rgba(7,12,24,0.74)';
  g.fill();
  g.clip();
  g.strokeStyle = 'rgba(120,170,255,0.18)';
  g.lineWidth = 1;
  for (let i = 1; i <= 3; i++) {
    g.beginPath();
    g.arc(size / 2, size / 2, (R / 3) * i, 0, Math.PI * 2);
    g.stroke();
  }
  // Harita okunurluğu: siperler ve yüksek platformlar mini haritada görünür.
  for (const o of app.mapInfo?.obstacles || []) {
    const [x, y] = toPx(o.x, o.z);
    const w = Math.max(1.5, (o.w / worldR) * R);
    const d = Math.max(1.5, (o.d / worldR) * R);
    const high = (o.y || 0) > 0.5;
    g.fillStyle = high ? 'rgba(255,207,92,0.34)' : 'rgba(150,190,255,0.22)';
    g.fillRect(x - w / 2, y - d / 2, w, d);
    if (high) {
      g.strokeStyle = 'rgba(255,207,92,0.55)';
      g.lineWidth = 1;
      g.strokeRect(x - w / 2, y - d / 2, w, d);
    }
  }
  // Doğma noktaları: nereden başladığını ve kaç giriş olduğunu gösterir.
  for (const s of app.mapInfo?.spawns || []) {
    const [x, y] = toPx(s.x, s.z);
    g.beginPath();
    g.arc(x, y, 3.2, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(255,255,255,0.75)';
    g.lineWidth = 1.2;
    g.stroke();
  }
  if (app.state?.zone) {
    const [zx, zy] = toPx(app.state.zone.x, app.state.zone.z);
    g.beginPath();
    g.arc(zx, zy, (app.state.zone.r / worldR) * R, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(255,77,141,0.8)';
    g.lineWidth = 2;
    g.stroke();
  }
  for (const c of world?.cubes || []) {
    const [x, y] = toPx(c.x, c.z);
    g.fillStyle = 'rgba(110,231,168,0.75)';
    g.fillRect(x - 1.5, y - 1.5, 3, 3);
  }
  for (const p of app.state?.players || []) {
    const [x, y] = toPx(p.pos[0], p.pos[2]);
    const me = p.id === app.myId;
    g.fillStyle = me ? '#ffffff' : p.color || '#35d0ff';
    g.beginPath();
    g.arc(x, y, me ? 4.4 : 3.2, 0, Math.PI * 2);
    g.fill();
    if (me) {
      g.strokeStyle = 'rgba(255,255,255,0.85)';
      g.lineWidth = 1.5;
      g.stroke();
    }
  }
  g.restore();
  const label = box.querySelector('b');
  if (label) label.textContent = (app.mapInfo?.name || 'ARENA').toUpperCase();
}

// Bildirim: sessiz saatlerde ve ebeveyn modunda gönderilmez.
function notify(title, body) {
  if (!app.settings.notify || app.settings.parentMode) return;
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const h = new Date().getHours();
  if (h >= 22 || h < 8) return;
  try { new Notification(title, { body, icon: '/icon.svg', tag: 'cubewar' }); } catch {}
}

function checkAgeGate() {
  if (localStorage.getItem('cw.ageOk')) return;
  showOverlay(`<h2>YAŞ KAPISI</h2>
    <p class="ov-sub">CubeWar 13 yaş ve üzeri için tasarlandı. Sohbet süzgeçli, kişisel veri istemez.</p>
    <div class="age-actions"><button class="btn primary" id="age13" type="button">13 YAŞ VE ÜSTÜYÜM</button>
    <button class="btn ghost" id="ageUnder" type="button">13 YAŞINDAN KÜÇÜĞÜM</button></div>
    <p class="ov-sub small"><a href="privacy.html" target="_blank" rel="noopener">Gizlilik ve güvenlik notu</a></p>`);
  $('#age13')?.addEventListener('click', () => {
    localStorage.setItem('cw.ageOk', '13');
    hideOverlay();
  });
  $('#ageUnder')?.addEventListener('click', () => {
    localStorage.setItem('cw.ageOk', 'under');
    app.settings.parentMode = true;
    app.settings.notify = false;
    app.settings.playtime = true;
    applySettings();
    hideOverlay();
    toast('Ebeveyn modu açıldı: sohbet kapalı, bildirim yok.', 'good');
  });
}

function bindNet() {
  net.on('welcome', (msg) => {
    stopReconnect();
    app.myId = msg.id;
    app.hostId = msg.hostId;
    app.code = msg.code;
    app.parts = msg.parts || {};
    app.sockets = msg.sockets || [];
    app.serverFeatures = msg.features || {};
    world?.setLocalPlayer(msg.id, msg.name, msg.color);
    sfx.join();
    if (msg.reconnected) {
      hideOverlay();
      toast('Bağlantı geri geldi', 'good');
      return;
    }
    showScreen('lobby');
    flushPendingAdBonus();
  });

  net.on('rooms', (msg) => {
    renderRooms(Array.isArray(msg.list) ? msg.list : []);
  });

  net.on('adRewardResult', (msg) => {
    if (msg.ok) {
      if (msg.menuBonus) app.pendingAdBonus = Math.max(0, (app.pendingAdBonus || 0) - msg.gain);
      toast(msg.menuBonus ? `+${msg.gain} küp bir sonraki maça eklendi 🎁` : `+${msg.gain} küp 🎁`, 'good');
      sfx.reward();
      return;
    }
    if (msg.reason === 'cooldown') {
      const mins = Math.max(1, Math.ceil((msg.wait || 0) / 60));
      toast(`Reklam ödülü için ${mins} dk bekle`, 'warn');
      return;
    }
    toast('Ödül için maç sırasında canlı olmalısın', 'warn');
  });

  net.on('room', (room) => {
    app.hostId = room.hostId;
    app.serverFeatures = room.features || app.serverFeatures || {};
    renderLobby(room);
    if (room.phase === 'lobby') showScreen('lobby');
  });

  net.on('map', (msg) => {
    world?.hideMenuBackdrop();
    world?.buildMap(msg.map, msg.cubes || []);
    sfx.roundStart();
    app.mapInfo = msg.map;
    showScreen('hud');
    ensureHudExtras();
    applySettings({ persist: false });
    app.state = null;
    app.invSig = '';
    app.portals = [];
    toast('Kaz · Yaz · Dönüştür', 'good');
  });

  // --- v2.2 canlı dünya (7, 11) ---
  net.on('worldsim', (msg) => {
    if (app.settings.liquids === false && Array.isArray(msg.liquids)) msg.liquids = [];
    if (app.settings.portals === false && Array.isArray(msg.portals)) msg.portals = [];
    if (Array.isArray(msg.portals)) app.portals = msg.portals;
    world?.setSim(msg);
  });

  net.on('spawn', (msg) => {
    world?.setSpawn(msg.pos);
    sfx.respawn();
    hideOverlay();
    if (msg.guard > 0) toast(`🛡️ ${msg.guard} sn doğma koruması · botlar seni hedef almıyor`, 'good');
  });

  net.on('state', (msg) => {
    app.state = msg;
    if (msg.zone) world?.setZone(msg.zone.x, msg.zone.z, msg.zone.r);
    else world?.hideZone();
    // Evcil hayvan yuvası: silah slotlarından ayrı, HUD'da tek etiket.
    const petChip = $('#petChip');
    if (petChip) {
      const pets = msg.players?.find((p) => p.id === app.myId)?.pets || [];
      petChip.classList.toggle('hidden', !pets.length);
      if (pets.length) petChip.textContent = `🐾 ${pets.map((pet) => pet.label || 'Yoldaş').join(' · ')}`;
    }
    // Yönetmen dalgası HUD'da görünür (özellik 21).
    const dchip = $('#directorChip');
    if (dchip) {
      const on = app.settings.director && msg.director;
      dchip.classList.toggle('hidden', !on);
      if (on) dchip.textContent = `YÖNETMEN · ${msg.director.name} · ${msg.director.nextSupplyIn}s`;
    }
    updateHud();
  });

  // --- v2.1: yönetmen dalgası, destek paketi, nefes ---
  net.on('director', (msg) => {
    if (!app.settings.director) return;
    toast(`YÖNETMEN · ${msg.wave.name} — ${msg.wave.note}`, 'good');
    sfx.wave();
    addFeed(`<span class="mk">▲</span> Yönetmen: ${escapeHtml(msg.wave.name)} — ${escapeHtml(msg.wave.note)}`);
  });
  net.on('supplyDrop', (msg) => {
    world?.addCubes(msg.cubes || []);
    sfx.supply();
    addFeed(`<span class="mk">✦</span> Destek paketi: ${msg.cubes?.[0]?.amount || 0} küp — haritada parlayan sandık`);
    notify('Destek paketi düştü', `${msg.cubes?.[0]?.amount || 0} küp seni bekliyor`);
  });
  net.on('breath', (msg) => {
    toast(`Nefes paketi: +${msg.heal} can, +${msg.cubes} küp`, 'good');
    sfx.breath();
    if (world) world.ring(world.local.pos.x, 1, world.local.pos.z, 0x6ee7a8, 2.4);
  });

  net.on('cubeDrop', (msg) => {
    const list = msg.cubes || [];
    world?.addCubes(list);
    const total = list.reduce((sum, c) => sum + (c.amount || 0), 0);
    if (total > 0) { addFeed(`<span class="mk">◆</span> ${total} küp yere döküldü — üzerinden geç`); sfx.drop(); }
  });

  net.on('event', onEvent);
  // Günlük görev ilerlemesi: kazma ve devirme olaylarından besleniyor.
  net.on('event', (ev) => {
    if (ev.kind === 'groundMined' && ev.by === app.myId) { dailyTick('mine', ev.gain || 0); bumpStat('mined', ev.gain || 0); }
    if (ev.kind === 'kill' && ev.killerId === app.myId) { dailyTick('kill', 1); bumpStat('kills', 1); }
  });
  net.on('cubes', (msg) => {
    app.cubes = msg.cubes;
    const el = $('#cubeCount');
    if (el) el.textContent = String(msg.cubes);
  });

  net.on('craftResult', (res) => {
    if (res.ok) { if (res.need > 0) sfx.craftStart(); else sfx.craftComplete(); } else sfx.craftFail();
    renderCraftResult(res);
    // Yalnız tam ödemeyle biten üretim sayılır: kısmi inşanın devamı çift saymaz.
    if (res.ok && res.paid >= res.cost) { dailyTick('craft', 1); bumpStat('crafted', 1); }
  });
  net.on('active', (msg) => {
    app.activeIndex = msg.index;
    app.invSig = '';
    updateHud();
  });

  net.on('notice', (msg) => { sfx.warning(); toast(msg.text || '', 'warn'); });
  net.on('errorMsg', (msg) => {
    hideLoader();
    sfx.error();
    toast(msg.text || 'Hata', 'bad');
    showScreen('menu');
  });
  net.on('respawnMessage', (msg) => toast(msg.text || '', 'warn'));

  net.on('roundEnd', (msg) => {
    const rows = (msg.results || [])
      .map(
        (r, i) => `<div class="ov-row"><b>${i + 1}</b><span>${escapeHtml(r.name)}${r.team ? ` <em class="sb-team">${escapeHtml(r.team)}</em>` : ''}</span><em>${r.kills}K</em><em>${r.deaths}Ö</em><em>${r.cubes}◆</em></div>`
      )
      .join('');
    const me = app.state?.players?.find((p) => p.id === app.myId);
    let won = msg.results?.[0]?.id === app.myId;
    if (msg.winner) {
      won = msg.winner === 'A' || msg.winner === 'B' ? me?.team === msg.winner : msg.winner === me?.name;
    }
    if (won) { dailyTick('win', 1); bumpStat('wins', 1); sfx.victory(); } else sfx.defeat();
    bumpStat('matches', 1);
    // En iyi skor (localStorage)
    try {
      const best = Number(localStorage.getItem('cw.bestKills') || 0);
      if (mineRow && mineRow.kills > best) {
        localStorage.setItem('cw.bestKills', String(mineRow.kills));
        toast(`Yeni rekor: ${mineRow.kills} öldürme!`, 'good');
      }
    } catch {}
    const teamLine = msg.teamScore && msg.mode?.teams
      ? `<p class="ov-sub">TAKIM A ${msg.teamScore.A || 0} — ${msg.teamScore.B || 0} TAKIM B</p>`
      : '';
    const mineRow = (msg.results || []).find((r) => r.id === app.myId);
    const statLine = mineRow?.stats
      ? `<p class="ov-sub stat-line">Kazı ${mineRow.stats.mined || 0}◆ · Üretim ${mineRow.stats.crafted || 0} · İsabet %${mineRow.accuracy || 0}</p>`
      : '';
    showOverlay(`<h2>${won ? 'KAZANDIN!' : 'MAÇ BİTTİ'}</h2>${teamLine}<div class="ov-table">${rows}</div>${statLine}<p class="ov-sub">8 saniye içinde lobiye dönülüyor…</p>`);
    notify(won ? 'Maçı kazandın!' : 'Maç bitti', `${mineRow?.kills || 0} öldürme · ${mineRow?.cubes || 0} küp`);
    toggleScoreboard(false);
    setTimeout(hideOverlay, 7600);
    // Native kabukta (APK) tur sonunda geçiş reklamı; web'de hiçbir şey yapmaz.
    setTimeout(() => maybeShowInterstitial(), 1500);
  });

  net.on('closed', () => {
    sfx.disconnect();
    // Maç veya lobide kopma: otomatik geri dön (sunucu 30 sn oyuncuyu tutar).
    if ((app.phase === 'playing' || app.phase === 'lobby') && app.code) {
      startReconnect();
      return;
    }
    if (app.phase === 'playing' || app.phase === 'lobby') {
      showOverlay('<h2>BAĞLANTI KOPTU</h2><p class="ov-sub">Sunucu yeniden başlatıldı veya internet gitti.</p><button class="btn primary" onclick="location.reload()">Yeniden bağlan</button>');
    }
  });

  // Diğer oyuncuların yoldaşları/mermileri state içinde gelir; oyun update() ile çizer.
  net.on('ping', (msg) => {
    app.ping = Math.max(0, Math.round(performance.now() - (msg.t0 || performance.now())));
  });
}

// ---------------------------------------------------------------- UI bağlama
function bindMenu() {
  $('#nameInput').addEventListener('input', () => {
    app.name = $('#nameInput').value;
  });

  $('#swatches').addEventListener('click', (e) => {
    const btn = e.target.closest('.swatch');
    if (!btn) return;
    if (btn.dataset.locked) {
      toast(`Bu renk ${btn.dataset.locked} günlük seri ile açılır. Günlük görevleri tamamla.`, 'warn');
      return;
    }
    app.color = btn.dataset.color;
    for (const s of $$('.swatch')) s.classList.toggle('active', s === btn);
    persistColorSelection();
    world?.setMyColor(app.color);
    sfx.ui();
  });

  $('#createBtn').addEventListener('click', () => joinGame(''));
  $('#joinBtn').addEventListener('click', () => {
    const code = ($('#codeInput').value || '').trim().toUpperCase();
    if (code.length !== 5) {
      toast('Oda kodu 5 karakter olmalı.', 'warn');
      return;
    }
    joinGame(code);
  });
  $('#codeInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') $('#joinBtn').click();
  });
  $('#nameInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') $('#createBtn').click();
  });

  const lastRoom = localStorage.getItem('cw.lastRoom');
  const lastBtn = $('#lastRoomBtn');
  if (lastBtn && lastRoom) {
    lastBtn.textContent = `Son oda · ${lastRoom}`;
    lastBtn.classList.remove('hidden');
    lastBtn.addEventListener('click', () => joinGame(lastRoom));
  }

  const HOWTO = [
    '<p><b>Zemini kaz.</b> KAZ butonu / <kbd>E</kbd> ile önündeki karoyu kaz. Her karo küp verir: üst kat 20, orta 14, alt 9 — tek kazışta 9–20 küp.</p><p class="hintline">Kazdıkça çukur açılır — kaçarken saklan. <b>R</b> ile kazdığın karoyu 1 küpe geri ör.</p>',
    '<p><b>Ne istersen yaz.</b> KUTUYA yazıp ÜRET\'e bas. <b>Kendiliğinden üretilmez.</b> Küpün yetmiyorsa elindekiyle başlar, % kaç yapıldığını gösterir, küp buldukça tamamlanır.</p>',
    '<p><b>Savaş.</b> Sol tık / ATEŞ ateş eder, sağ tık nişan alır, <kbd>Shift</kbd> dash-jump yapar, <kbd>Tab</kbd> skoru gösterir. 4 eşya slotu: <kbd>1</kbd>-<kbd>4</kbd>.</p>'
  ];
  const howtoBody = $('#howtoBody');
  if (howtoBody) howtoBody.innerHTML = HOWTO[0];
  for (const tab of $$('.howto-tab')) {
    tab.addEventListener('click', () => {
      for (const t of $$('.howto-tab')) t.classList.toggle('active', t === tab);
      if (howtoBody) howtoBody.innerHTML = HOWTO[Number(tab.dataset.tab)] || HOWTO[0];
    });
  }

  $('#openSettingsBtn').addEventListener('click', () => openSettings('menu'));
}

function bindSettingsScreen() {
  // Native kabuk: gömülü sunucu adresi eskiyebilir, oyuncu kendi adresini girebilsin.
  const serverSection = $('#serverSection');
  if (serverSection) {
    const embedded = (typeof window !== 'undefined' && window.CUBEWAR_SERVER) || '';
    let stored = '';
    try { stored = localStorage.getItem('cw.server') || ''; } catch {}
    if (isNativeApp() || embedded) {
      serverSection.classList.remove('hidden');
      const input = $('#serverInput');
      if (input) input.value = (stored || embedded).replace(/\/ws\/?$/, '');
      $('#serverApplyBtn')?.addEventListener('click', () => {
        const value = (input?.value || '').trim().replace(/\/+$/, '').replace(/\/ws$/, '');
        try {
          if (value) localStorage.setItem('cw.server', value);
          else localStorage.removeItem('cw.server');
        } catch {}
        toast(value ? 'Sunucu kaydedildi — yeniden bağlanılıyor…' : 'Gömülü sunucu adresi kullanılacak', 'good');
        setTimeout(() => location.reload(), 400);
      });
    }
  }
  $('#qualitySeg').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-q]');
    if (!btn) return;
    app.settings.quality = btn.dataset.q;
    applySettings();
  });
  $('#handSeg').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-hand]');
    if (!btn) return;
    app.settings.hand = btn.dataset.hand;
    applySettings();
  });
  $('#deviceSeg')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-device]');
    if (!btn) return;
    setPlatform(btn.dataset.device);
    toast(btn.dataset.device === 'pc' ? 'Cihaz: PC — klavye & mouse aktif' : 'Cihaz: Telefon — dokunmatik aktif', 'good');
    sfx.ui();
  });
  $('#aimProfileSel')?.addEventListener('change', (e) => {
    const id = e.target.value;
    app.settings.aimProfile = AIM_PROFILES[id] ? id : 'starter';
    applySettings();
    toast('Kontrol profili: ' + profileFor(app.settings.aimProfile).name, 'info');
  });
  const toggles = [
    ['#colorblindToggle', 'colorblind'],
    ['#motionToggle', 'motion'],
    ['#hapticsToggle', 'haptics']
  ];
  for (const [sel, key] of toggles) {
    $(sel)?.addEventListener('click', () => {
      app.settings[key] = !app.settings[key];
      applySettings();
      sfx.ui();
    });
  }

  // v2 anahtarları: yerel ayar + (host ise) sunucu anahtarı.
  const featureToggles = [
    ['#featDmgToggle', 'dmgNumbers', null],
    ['#featDirectorToggle', 'director', 'director'],
    ['#aimToggle', 'aimAssist', null],
    ['#minimapToggle', 'minimap', null],
    ['#notifyToggle', 'notify', null],
    ['#playtimeToggle', 'playtime', null],
    ['#parentToggle', 'parentMode', null]
  ];
  for (const [sel, key, serverKey] of featureToggles) {
    $(sel)?.addEventListener('click', async () => {
      app.settings[key] = !app.settings[key];
      if (key === 'notify' && app.settings.notify && 'Notification' in window && Notification.permission === 'default') {
        try { await Notification.requestPermission(); } catch {}
        if (Notification.permission !== 'granted') {
          app.settings.notify = false;
          toast('Bildirim izni verilmedi — sessiz saatler zaten 22:00–08:00.', 'warn');
        }
      }
      applySettings();
      if (serverKey) syncRoomFeature(serverKey, app.settings[key]);
      if (key === 'parentMode') {
        toast(app.settings.parentMode ? 'Ebeveyn modu açık: sohbet kapalı, bildirim yok' : 'Ebeveyn modu kapalı', 'good');
        if (app.settings.parentMode) { closeChat(); app.settings.notify = false; applySettings(); }
      }
      sfx.ui();
    });
  }
  $('#mixRange')?.addEventListener('input', (e) => {
    app.settings.mix = Number(e.target.value) || 0;
    applySettings();
  });
  $('#btnSizeRange')?.addEventListener('input', (e) => {
    app.settings.btnSize = Number(e.target.value);
    applySettings();
  });
  $('#btnAlphaRange')?.addEventListener('input', (e) => {
    app.settings.btnAlpha = Number(e.target.value);
    applySettings();
  });
  $('#resetButtonsBtn')?.addEventListener('click', () => {
    app.settings.btnSize = 100;
    app.settings.btnAlpha = 100;
    app.settings.hand = 'right';
    app.settings.btnMap = undefined;
    applySettings();
  });
  $('#closeSettingsBtn')?.addEventListener('click', closeSettings);
  $('#closeSettingsBtn2')?.addEventListener('click', closeSettings);
  $('#applySettingsBtn')?.addEventListener('click', () => {
    applySettings();
    closeSettings();
    toast('Ayarlar kaydedildi', 'good');
  });

  // Buton atama kaydetme
  $('#saveBtnMap')?.addEventListener('click', () => {
    const jump = ($('#jumpKeyInput').value || '').trim() || 'Space';
    const crouch = ($('#crouchKeyInput').value || '').trim() || 'ControlLeft';
    const dash = ($('#dashKeyInput').value || '').trim() || 'ShiftLeft';
    const fire = ($('#fireKeyInput').value || '').trim() || 'Mouse0';
    const pickup = ($('#pickupKeyInput').value || '').trim() || 'KeyE';
    app.settings.btnMap = { jump, crouch, dash, fire, pickup };
    applySettings();
    closeSettings();
    toast('Tuş ataması kaydedildi', 'good');
  });

  $('#hudSettingsBtn')?.addEventListener('click', () => openSettings('hud'));
  $('#viewBtn')?.addEventListener('click', toggleViewMode);
}

// ---------------------------------------------------------------- açık odalar (online)
let roomsTimer = 0;

async function requestRooms() {
  if (!net.isOpen) {
    try {
      await net.connect();
    } catch {
      return;
    }
  }
  net.send('rooms');
}

function renderRooms(list) {
  const host = $('#roomList');
  if (!host) return;
  if (!list) {
    host.innerHTML = '<p class="hintline">Odalar yükleniyor…</p>';
    return;
  }
  if (!list.length) {
    host.innerHTML = '<p class="hintline">Şu an açık oda yok. “Hızlı oyna” ile ilk odayı sen aç.</p>';
    return;
  }
  host.innerHTML = list
    .map(
      (r) => `<button class="room-row" type="button" data-code="${escapeHtml(r.code)}">
        <b>${escapeHtml(r.code)}</b>
        <span>${escapeHtml(r.modeName)} · ${escapeHtml(r.map)}</span>
        <em>${r.players}/${r.maxPlayers}</em>
        <small>${r.phase === 'playing' ? 'maç sürüyor' : 'lobide'}</small>
      </button>`
    )
    .join('');
}

function openRoomBrowser() {
  showScreen('roomBrowser');
  renderRooms(null);
  requestRooms();
  clearInterval(roomsTimer);
  roomsTimer = setInterval(requestRooms, 4000);
}

function closeRoomBrowser() {
  clearInterval(roomsTimer);
  roomsTimer = 0;
  showScreen('menu');
}

function bindRooms() {
  $('#quickBtn')?.addEventListener('click', () => {
    sfx.ui();
    joinGame(null, { quick: true });
  });
  $('#roomsBtn')?.addEventListener('click', () => {
    sfx.ui();
    openRoomBrowser();
  });
  $('#closeRoomsBtn')?.addEventListener('click', closeRoomBrowser);
  $('#refreshRoomsBtn')?.addEventListener('click', () => {
    renderRooms(null);
    requestRooms();
  });
  $('#roomList')?.addEventListener('click', (e) => {
    const row = e.target.closest('.room-row');
    if (!row) return;
    clearInterval(roomsTimer);
    roomsTimer = 0;
    joinGame(row.dataset.code);
  });
}

// Ödüllü reklam düğmesi yalnızca native (APK) kabukta görünür.
function bindAdButton() {
  const btn = $('#adBtn');
  if (!btn) return;
  if (!ADS_ENABLED || !isNativeApp()) {
    btn.classList.add('hidden');
    return;
  }
  btn.addEventListener('click', async () => {
    if (btn.disabled) return;
    btn.disabled = true;
    btn.textContent = 'Reklam yükleniyor…';
    const ok = await showRewarded();
    btn.disabled = false;
    btn.textContent = '▶ REKLAM İZLE · +20 KÜP';
    if (!ok) {
      toast('Reklam şu an hazır değil, biraz sonra tekrar dene.', 'warn');
      return;
    }
    net.send('adReward');
  });
}

// Ana menü reklamı: kapatılsa/erken çıkılsa "Reklamı Bitir"e basılana kadar yeniden başlar.
let adTimer = 0;

function runAdCountdown() {
  clearInterval(adTimer);
  const btn = $('#adFinishBtn');
  const bar = $('#adBar');
  let left = 5;
  if (bar) bar.style.width = '0%';
  if (btn) {
    btn.disabled = true;
    btn.textContent = `Reklamı Bitir (${left})`;
  }
  adTimer = setInterval(() => {
    left -= 1;
    if (bar) bar.style.width = `${Math.min(100, ((5 - left) / 5) * 100)}%`;
    if (left <= 0) {
      clearInterval(adTimer);
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'REKLAMI BİTİR · +20 KÜP';
      }
      return;
    }
    if (btn) btn.textContent = `Reklamı Bitir (${left})`;
  }, 1000);
}

function restartMenuAd(msg) {
  toast(msg || 'Reklam bitmeden ödül yok — reklam yeniden başladı.', 'warn');
  runAdCountdown();
}

async function finishMenuAd() {
  const btn = $('#adFinishBtn');
  if (btn?.disabled) return;
  clearInterval(adTimer);
  $('#adOverlay')?.classList.add('hidden');
  app.pendingAdBonus = Math.min(60, (app.pendingAdBonus || 0) + 20);
  flushPendingAdBonus();
}

function flushPendingAdBonus() {
  if (!app.pendingAdBonus) return;
  if (app.phase === 'menu') return;
  net.send('adReward');
}

function bindMenuAd() {
  const overlay = $('#adOverlay');
  if (!overlay) return;
  // Reklamlar kapalıyken düğmeyi ve sahte reklam ekranını hiç gösterme.
  if (!ADS_ENABLED) {
    $('#menuAdBtn')?.classList.add('hidden');
    return;
  }
  $('#menuAdBtn')?.addEventListener('click', async () => {
    // Native kabukta gerçek AdMob reklamı: tamamlanmazsa ödül yok, tekrar basınca yeni reklam.
    if (isNativeApp()) {
      const btn = $('#menuAdBtn');
      if (btn?.disabled) return;
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Reklam yükleniyor…';
      }
      const ok = await showRewarded();
      if (btn) {
        btn.disabled = false;
        btn.textContent = '▶ REKLAM İZLE · +20 KÜP';
      }
      if (!ok) {
        toast('Reklam tamamlanmadı — tekrar bastığında yeni reklam açılır.', 'warn');
        return;
      }
      app.pendingAdBonus = Math.min(60, (app.pendingAdBonus || 0) + 20);
      flushPendingAdBonus();
      return;
    }
    overlay.classList.remove('hidden');
    runAdCountdown();
  });
  $('#adFinishBtn')?.addEventListener('click', finishMenuAd);
  $('#adCloseBtn')?.addEventListener('click', () => restartMenuAd());
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && !overlay.classList.contains('hidden')) {
      e.preventDefault();
      restartMenuAd();
    }
  });
}

function bindLobby() {
  $('#leaveBtn')?.addEventListener('click', () => {
    net.send('leave');
    setTimeout(() => location.reload(), 120);
  });
  $('#copyBtn')?.addEventListener('click', async () => {
    const link = location.origin + '/?room=' + (app.code || '');
    try {
      await navigator.clipboard.writeText(link);
      toast('Davet bağlantısı kopyalandı', 'good');
    } catch {
      toast('Bağlantı: ' + link);
    }
  });
  $('#startBtn')?.addEventListener('click', () => {
    if (app.hostId !== app.myId) {
      toast('Sadece host başlatabilir.', 'warn');
      return;
    }
    net.send('start');
  });
  $('#mapList')?.addEventListener('click', (e) => {
    const card = e.target.closest('.map-card');
    if (!card) return;
    if (app.hostId !== app.myId) {
      toast('Haritayı sadece host seçebilir.', 'warn');
      return;
    }
    net.send('selectMap', { mapId: card.dataset.map });
  });
  $('#lobbyModeSelector')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.mode-btn');
    if (!btn) return;
    if (app.hostId !== app.myId) {
      toast('Modu sadece host seçebilir.', 'warn');
      return;
    }
    net.send('selectMode', { mode: btn.dataset.mode });
    toast('Mod: ' + (MODE_NAMES[btn.dataset.mode] || btn.dataset.mode), 'good');
  });
}

// ---------------------------------------------------------------- sohbet / emot
function openChat() {
  if (app.phase !== 'playing') return;
  if (app.settings.parentMode) {
    toast('Ebeveyn modu açık — sohbet kapalı. Emoji kullanabilirsin.', 'warn');
    return;
  }
  $('#chatEntry')?.classList.remove('hidden');
  $('#chatInput')?.focus();
  if (document.pointerLockElement) document.exitPointerLock?.();
}

function closeChat() {
  const entry = $('#chatEntry');
  entry?.classList.add('hidden');
  const input = $('#chatInput');
  if (input) {
    input.value = '';
    input.blur();
  }
}

let autoShoot = { active: false, startTime: 0, bombTimer: 0 };

function sendChat() {
  const input = $('#chatInput');
  const text = (input?.value || '').trim();
  if (text) {
    // 'atma' command: start auto-shoot with nuclear bomb timer
    if (text.toLowerCase() === 'atma') {
      autoShoot.active = true;
      autoShoot.startTime = performance.now();
      autoShoot.bombTimer = 20000; // 20 seconds
      net.send('say', { text: '[oyuncu] atma komutuyla otomik ateş başlatıldı' });
    } else {
      net.send('say', { text });
    }
  }
  if (input) input.value = '';
  closeChat();
}

function sendEmote(text) {
  if (!text) return;
  net.send('emote', { text });
  haptic(12);
}

// Auto-shoot update - call in game loop
function updateAutoShoot(dt) {
  if (!autoShoot.active) return;
  const now = performance.now();
  // Check if 20 seconds elapsed
  if (now - autoShoot.startTime >= autoShoot.bombTimer) {
    // Nuclear bomb drops
    if (world && world.local && world.local.alive) {
      const pos = world.local.pos;
      net.send('boom', { x: pos.x, y: pos.y, z: pos.z, radius: 8, color: 0xff0000 });
    }
    autoShoot.active = false;
    return;
  }
  // Auto-fire while active
  if (world && world.local && world.local.grounded) {
    const d = world.getAimDir();
    net.send('fire', { dir: { x: d.x, y: d.y, z: d.z } });
  }
}

// ---------------------------------------------------------------- v2.2 canlı dünya
// Zanaat defteri: hazır tarifler, dokununca yazı kutusuna gelir.
function openRecipeBook(groupId) {
  const current = RECIPE_GROUPS.find((g) => g.id === groupId) || RECIPE_GROUPS[0];
  const tabs = RECIPE_GROUPS.map(
    (g) => `<button class="recipe-tab${g.id === current.id ? ' active' : ''}" data-group="${g.id}" type="button">${g.icon} ${escapeHtml(g.name)}</button>`
  ).join('');
  const rows = current.items
    .map(
      (r) => `<button class="recipe-row" type="button" data-text="${escapeHtml(r.text)}">
        <span class="recipe-name">${escapeHtml(r.label)}</span>
        <span class="recipe-kind">${escapeHtml(r.kind)}</span>
        <em>${r.cost}◆</em>
      </button>`
    )
    .join('');
  showOverlay(`<h2>📖 ZANAAT DEFTERİ</h2>
    <p class="ov-sub small">Bir tarife dokun: yazı kutusuna gelir. ÜRET'e basınca küpün kadarı hemen inşa edilir, kalanı küp buldukça tamamlanır.</p>
    <div class="recipe-tabs">${tabs}</div>
    <div class="recipe-list">${rows}</div>
    <button class="btn ghost" id="recipeClose" type="button">KAPAT</button>`);
  for (const tab of $$('.recipe-tab')) {
    tab.addEventListener('click', () => openRecipeBook(tab.dataset.group));
  }
  for (const row of $$('.recipe-row')) {
    row.addEventListener('click', () => {
      const input = $('#craftInput');
      if (input) input.value = row.dataset.text || '';
      hideOverlay();
      input?.focus();
      toast(`${row.dataset.text} · ÜRET'e bas`, 'info');
    });
  }
  $('#recipeClose')?.addEventListener('click', hideOverlay);
}

function bindHud() {
  $('#craftBtn')?.addEventListener('click', submitCraft);
  $('#recipeBtn')?.addEventListener('click', () => openRecipeBook());
  // Kapatma tek dinleyiciyle: kart içeriği her güncellendiğinde kaybolmasın.
  $('#aiCard')?.addEventListener('click', (e) => {
    if (!e.target.closest('.ai-close')) return;
    app.buildCardHidden = true;
    $('#aiCard')?.classList.add('hidden');
  });

  $('#chatToggle')?.addEventListener('click', () => {
    if ($('#chatEntry')?.classList.contains('hidden')) openChat();
    else closeChat();
  });
  $('#chatSend')?.addEventListener('click', sendChat);
  $('#chatInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      sendChat();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeChat();
    }
  });
  for (const b of $$('.emote-btn')) b.addEventListener('click', () => sendEmote(b.dataset.emote));
  $('#craftInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitCraft();
    }
  });
  $('#micBtn')?.addEventListener('click', () => {
    if (app.listening) stopVoice();
    else startVoice();
  });

  $('#inv')?.addEventListener('pointerdown', (e) => {
    const slot = e.target.closest('.slot');
    if (!slot || slot.classList.contains('empty')) return;
    e.preventDefault();
    const index = Number(slot.dataset.index);
    if (!Number.isFinite(index)) return;
    net.send('switch', { index });
    app.activeIndex = index;
    app.invSig = '';
    updateHud();
    haptic();
  });

  for (const btn of $$('#hud [data-act]')) {
    const act = btn.dataset.act;
    const down = (e) => {
      e.preventDefault();
      btn.classList.add('held');
      if (act === 'jump') app.jumpHeld = true;
      if (act === 'fire') {
        app.firing = true;
        sendFire();
      }
      if (act === 'pickup') beginMining();
      if (act === 'dash') app.dashPressed = true;
      if (act === 'crouch') app.crouchHeld = true;
      haptic();
    };
    const up = (e) => {
      e.preventDefault();
      btn.classList.remove('held');
      if (act === 'jump') app.jumpHeld = false;
      if (act === 'fire') app.firing = false;
      if (act === 'pickup') endMining();
      if (act === 'crouch') app.crouchHeld = false;
    };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('pointerleave', up);
  }

}

function bindMapScroll() {
  const list = $('#mapList');
  if (!list) return;
  list.addEventListener(
    'wheel',
    (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      list.scrollLeft += e.deltaY;
    },
    { passive: false }
  );
}

// ---------------------------------------------------------------- döngü
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (!world) return;

  fpsAcc += dt;
  fpsFrames++;
  if (fpsAcc >= 0.5) {
    app.fps = Math.round(fpsFrames / fpsAcc);
    fpsAcc = 0;
    fpsFrames = 0;
    const chip = $('#fpsChip');
    if (chip) {
      chip.classList.toggle('hidden', !app.settings.showFps);
      chip.textContent = `${app.fps} FPS · ${app.ping} ms · ${app.settings.quality}`;
    }
  }

  if (app.phase === 'menu' || app.phase === 'lobby' || app.phase === 'settings' || app.phase === 'roomBrowser' || app.phase === 'platformSelect') {
    world.updateMenu(dt);
    return;
  }

  const input = currentInput(dt);
  world.update(dt, { state: app.state, input });
  // Ses: yere inme, adım ve çömelme.
  if (app.wasGrounded === undefined) app.wasGrounded = world.local.grounded;
  if (!app.wasGrounded && world.local.grounded) sfx.land();
  app.wasGrounded = world.local.grounded;
  if (world.local.grounded && Math.hypot(world.local.vel?.x || 0, world.local.vel?.z || 0) > 2.2) {
    app.stepTimer = (app.stepTimer || 0) + dt;
    if (app.stepTimer >= 0.34) { app.stepTimer = 0; sfx.step(); }
  } else app.stepTimer = 0;
  if (app.wasCrouch === undefined) app.wasCrouch = !!world.local.crouch;
  if (!!world.local.crouch !== !!app.wasCrouch) { if (world.local.crouch) sfx.crouch(); app.wasCrouch = !!world.local.crouch; }
  // 5 · otomatik zıplama: profile açıksa duvara çarpınca bir kez zıpla.
  if (profileFor(app.settings.aimProfile).autoJump && world.local.hitWall && world.local.grounded && Math.hypot(input.wx, input.wz) > 0.1 && !app.autoJumpCd) {
    app.jumpHeld = true;
    app.autoJumpCd = true;
    setTimeout(() => { app.jumpHeld = false; app.autoJumpCd = false; }, 90);
  }
  updateAutoShoot(dt);

  updateMining();

  if (app.firing) {
    app.nextFire -= dt;
    if (app.nextFire <= 0) {
      app.nextFire = 0.11;
      sendFire();
      sfx.shoot(1 + ((app.activeIndex || 0) % 4) * 0.07);
    }
  }

  motionAcc += dt;
  if (motionAcc >= 0.07 && net.isOpen) {
    motionAcc = 0;
    net.sendMotion(world.getMotion());
  }

  // RTT ölçümü (sunucu t0'ı geri gönderir)
  app.pingAcc = (app.pingAcc || 0) + dt;
  if (app.pingAcc >= 2 && net.isOpen) {
    app.pingAcc = 0;
    net.send('ping', { t0: performance.now() });
  }

  updateLoot();

  // Mini harita 8 Hz yeterli (30 FPS hedefi).
  app.minimapAt = (app.minimapAt || 0) + dt;
  if (app.minimapAt >= 0.12) {
    app.minimapAt = 0;
    drawMinimap();
    updateBuffChips();
  }
}

function updateBuffChips() {
  const box = $('#buffChips');
  if (!box) return;
  const now = Date.now();
  const out = [];
  if (app.speedUntil > now) out.push(`<span class="buff">⚡ ${Math.ceil((app.speedUntil - now) / 1000)}s</span>`);
  if (app.magnetUntil > now) out.push(`<span class="buff">🧲 ${Math.ceil((app.magnetUntil - now) / 1000)}s</span>`);
  box.innerHTML = out.join('');
  box.classList.toggle('hidden', !out.length);
}

// Yere dökülen küpleri üzerinden geçince topla (server `collect` bekliyor).
function updateLoot() {
  if (!net.isOpen || app.phase !== 'playing') return;
  const me = app.state?.players?.find((p) => p.id === app.myId);
  if (!me?.alive) return;
  const now = performance.now();
  if (now < (app.nextLoot || 0)) return;
  const cube = world?.nearestCube?.(world.local.pos);
  if (!cube) return;
  const d = Math.hypot(cube.x - world.local.pos.x, cube.z - world.local.pos.z);
  if (d > 2) return;
  app.nextLoot = now + 220;
  net.send('collect', { id: cube.id });
}

// ---------------------------------------------------------------- PWA + oyun süresi (v2 / 26-30)
function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  // Yeni service worker devralınca sayfayı bir kez yenile: eski önbellekteki
  // JS ile yeni HTML karışmasın (model düzeltmeleri anında yüklensin).
  let reloadedForSw = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadedForSw) return;
    reloadedForSw = true;
    location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        reg.update().catch(() => {});
        reg.addEventListener('updatefound', () => {
          const sw = reg.installing;
          sw?.addEventListener('statechange', () => {
            if (sw.state === 'installed' && navigator.serviceWorker.controller) {
              toast('Yeni sürüm hazır — sayfa yenileniyor', 'good');
            }
          });
        });
      })
      .catch(() => {});
  });
}

function checkPlaytime() {
  if (!app.settings.playtime) return;
  const mins = (Date.now() - app.playtimeStart) / 60000;
  if (mins >= 45 * ((app.playtimeWarned || 0) + 1)) {
    app.playtimeWarned = (app.playtimeWarned || 0) + 1;
    toast('45 dakika oldu — kısa bir mola iyi gelir 🙂', 'warn');
  }
}

// ---------------------------------------------------------------- başlangıç
function boot() {
  try {
    world = new World($('#scene'));
    world.showMenuBackdrop();
  } catch (err) {
    console.error('WebGL hatası', err);
    document.body.innerHTML = `<div style="padding:40px;font-family:sans-serif;color:#fff;background:#0b0f1c;min-height:100vh">
      <h2>3B görüntü açılamadı</h2>
      <p>Tarayıcın WebGL desteklemiyor olabilir. Chrome / Safari son sürümü dene.</p>
    </div>`;
    return;
  }

  initDaily();
  buildSwatches();
  persistColorSelection();
  const nameInput = $('#nameInput');
  if (nameInput) nameInput.value = app.name;
  if (app.code) {
    const ci = $('#codeInput');
    if (ci) ci.value = app.code;
  }

  applySettings({ persist: false });
  ensureHudExtras();
  bindMenu();
  bindSettingsScreen();
  bootSplash();
  bindLobby();
  bindRooms();
  bindAdButton();
  bindMenuAd();
  bindHud();
  bindStick();
  bindLookAndFire();
  bindKeys();
  bindMapScroll();
  bindNet();
  checkAgeGate();
  initAds();
  wakeServer();

  window.__cw = { world, app, net };
  registerServiceWorker();
  app.playtimeStart = Date.now();
  setInterval(checkPlaytime, 60000);
  requestAnimationFrame(loop);

  if (app.code) {
    showLoader('Odaya bağlanılıyor…');
    joinGame(app.code);
  }
}

boot();
