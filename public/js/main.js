import { World } from './world.js';
import { Net } from './net.js';

// ---------------------------------------------------------------- temel yardımcılar
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const COLOR_CHOICES = [
  '#35d0ff', '#ff4d8d', '#ffcf5c', '#6ee7a8', '#b06bff', '#ff8a3d',
  '#f5f7ff', '#1b2438', '#ff3b3b', '#00e5a0', '#ff9ff3', '#8b5a2b'
];

const MODE_NAMES = {
  classic: 'KLASİK',
  survival: 'SURVIVAL',
  team: 'TAKIM',
  battleroyale: 'BATTLE ROYALE'
};

const DEFAULT_SETTINGS = {
  quality: 'medium',
  colorblind: false,
  motion: false,
  haptics: true,
  btnSize: 100,
  btnAlpha: 100,
  hand: 'right'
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
  craftTimer: 0
};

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
  ensure() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      try { this.ctx.resume(); } catch {}
    }
    return !!this.ctx;
  },
  tone(freq, dur = 0.08, type = 'square', vol = 0.05, endFreq = null) {
    if (!this.ensure()) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  },
  shoot() { this.tone(420, 0.06, 'square', 0.05, 90); },
  hit() { this.tone(880, 0.05, 'triangle', 0.06, 1320); },
  kill() { this.tone(660, 0.1, 'sawtooth', 0.06, 990); },
  boom() { this.tone(120, 0.24, 'sawtooth', 0.08, 40); },
  mine() { this.tone(180, 0.05, 'square', 0.03, 120); },
  craft() { this.tone(520, 0.08, 'sine', 0.05, 780); },
  ui() { this.tone(300, 0.04, 'sine', 0.04); }
};

// ---------------------------------------------------------------- ekran / yükleyici
function showScreen(name) {
  for (const id of ['menu', 'settings', 'lobby']) {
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
  if (!app.settings.haptics) return;
  try { navigator.vibrate?.(ms); } catch {}
}

// ---------------------------------------------------------------- renk seçimi
function buildSwatches() {
  const host = $('#swatches');
  if (!host) return;
  host.innerHTML = COLOR_CHOICES.map(
    (c) => `<button type="button" class="swatch${c === app.color ? ' active' : ''}" data-color="${c}" style="--sw:${c}" aria-label="Renk ${c}"></button>`
  ).join('');
}

function persistColorSelection() {
  localStorage.setItem('cw.color', app.color);
  const avatar = $('#avatarPreview');
  if (avatar) avatar.style.setProperty('--avatar', app.color);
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
  const size = $('#btnSizeRange');
  const alpha = $('#btnAlphaRange');
  if (size) size.value = String(s.btnSize);
  if (alpha) alpha.value = String(s.btnAlpha);
  const sv = $('#btnSizeVal');
  const av = $('#btnAlphaVal');
  if (sv) sv.textContent = s.btnSize + '%';
  if (av) av.textContent = s.btnAlpha + '%';
}

function openSettings(from = app.phase) {
  app.settingsReturn = from;
  showScreen('settings');
  sfx.ui();
}

function closeSettings() {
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
  if (count) count.textContent = `${room.players.length}/8`;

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
      .map(
        (m) => `<button class="map-card${m.id === room.mapId ? ' active' : ''}" data-map="${escapeHtml(m.id)}">
          <b>${escapeHtml(m.name)}</b>
          <small>${escapeHtml(m.tag || m.theme || '')} · ${m.radius}m</small>
        </button>`
      )
      .join('');
  }

  const isHost = room.hostId === app.myId;
  const startBtn = $('#startBtn');
  if (startBtn) {
    startBtn.disabled = !isHost;
    startBtn.textContent = isHost ? (room.players.length > 1 ? 'SAVAŞI BAŞLAT' : 'BOTSUZ BAŞLAT (tek başına)') : 'HOST BEKLENİYOR';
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
  card.querySelector('.ai-close')?.addEventListener('click', () => card.classList.add('hidden'));
}

function renderCraftResult(res) {
  const card = $('#aiCard');
  if (!card) return;
  card.classList.remove('hidden');
  const close = '<button class="ai-close btn round small" aria-label="Kapat">✕</button>';

  if (!res.ok) {
    const spec = res.spec || {};
    let why = 'Üretim başlamadı.';
    if (res.reason === 'cubes') why = `Hiç küpün yok. Önce zemin kaz (KAZ / E) — <b>${res.cost ?? spec.cost ?? '?'} küp</b> gerekiyor.`;
    if (res.reason === 'dead') why = 'Ölüyken üretemezsin. Doğmanı bekle.';
    if (res.reason === 'full') why = 'Envanter dolu (4/4). Bir slotu kullan ya da maçı bekle.';
    if (res.reason === 'busy') why = 'Zaten bir şey inşa ediyorsun. Bitmesini bekle.';
    card.innerHTML = `${close}<h4>ÜRETİM</h4><p class="build-note">${why}</p>`;
  } else {
    const spec = res.spec || {};
    const pct = res.percent ?? 100;
    const need = res.need ?? 0;
    card.innerHTML = `
      ${close}
      <h4>${escapeHtml(spec.label || 'Eşya')}</h4>
      <div class="ai-meta">
        <span>${escapeHtml(spec.category || '')}</span>
        <span>${escapeHtml(spec.behavior || '')}</span>
        <span>${spec.cost ?? res.cost ?? '?'} küp</span>
      </div>
      <div class="build-bar"><i style="width:${pct}%"></i></div>
      <p class="build-note">${
        need > 0
          ? `<b>%${pct} kadarı yapıldı</b> · ${need} küp daha lazım. Kazıp küp buldukça kendiliğinden tamamlanır.`
          : 'Tam küple başladı — birkaç saniye içinde elinde.'
      }</p>
    `;
    sfx.craft();
  }
  card.querySelector('.ai-close')?.addEventListener('click', () => card.classList.add('hidden'));
  clearTimeout(app.craftTimer);
  if (res.ok && !(res.need > 0)) {
    app.craftTimer = setTimeout(() => card.classList.add('hidden'), 6000);
  }
}

// ---------------------------------------------------------------- giriş / çıkış
async function joinGame(code) {
  const nameEl = $('#nameInput');
  const name = ((nameEl && nameEl.value) || app.name || '').trim().slice(0, 14) || 'Oyuncu';
  app.name = name;
  localStorage.setItem('cw.name', name);
  localStorage.setItem('cw.color', app.color);

  showLoader('Arena bağlanıyor…');
  try {
    if (!net.isOpen) await net.connect();
    net.send('join', { name, color: app.color, code: code || '' });
    localStorage.setItem('cw.lastRoom', (code || '').toUpperCase());
    hideLoader();
  } catch (err) {
    hideLoader();
    toast('Sunucuya bağlanılamadı. İnternetini kontrol et.', 'bad');
    console.error('join error', err);
  }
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
    app.nextMine = performance.now() + 190;
    net.send('mine', { i: target.i, j: target.j });
    sfx.mine();
    haptic(6);
  }
}

// ---------------------------------------------------------------- ateş
function sendFire() {
  if (app.phase !== 'playing' || !world) return;
  const d = world.getAimDir();
  net.send('fire', { dir: { x: d.x, y: d.y, z: d.z } });
  world.fireTimer = 0.12;
}

// ---------------------------------------------------------------- girdi
function currentInput() {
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

  const shift = !!(keys.ShiftLeft || keys.ShiftRight);
  const grounded = !world || world.local.grounded;
  const jumpHeld = !!(keys.Space || app.jumpHeld);
  const dashPressed = app.dashPressed;
  app.dashPressed = false;

  return {
    wx,
    wz,
    jump: jumpHeld,
    sprint: shift,
    // Dash artık basılı tutmayla değil tek kullanımlık tetiklemeyle çalışır.
    dashPressed,
    crouch: !!(keys.ControlLeft || keys.ControlRight || keys.KeyC || app.crouchHeld),
    // Shift (veya mobilde zıpla tuşunu havada basılı tutmak) jetpack açar.
    jetpack: !grounded && (shift || jumpHeld)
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
    if (e.code === 'Space') {
      app.jumpHeld = true;
      e.preventDefault();
    }
    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) {
      // Çift Shift = dash; tek basış sprint/jetpack olarak kalır.
      const now = performance.now();
      if (now - (app.lastShiftTap || 0) < 300) app.dashPressed = true;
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

function hitMarker(dmg, kill) {
  const hm = $('#hitmarker');
  if (!hm) return;
  hm.classList.remove('hit', 'kill');
  void hm.offsetWidth;
  hm.classList.add('hit');
  if (kill) hm.classList.add('kill');
  const num = document.createElement('div');
  num.className = 'dmg-num' + (kill ? ' kill' : '');
  num.textContent = (kill ? '☠ ' : '') + dmg;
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

function onEvent(ev) {
  if (!world) return;
  switch (ev.kind) {
    case 'announce':
      addFeed(`<span class="mk">•</span> ${escapeHtml(ev.text)}`);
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
      if (ev.by === app.myId) hitMarker(ev.dmg || 0, false);
      break;
    case 'death':
      if (ev.id === app.myId) {
        if (app.state?.respawn === false) {
          showOverlay(`<h2>ELENDİN</h2><p class="ov-sub">Bu modda yeniden doğma yok — tur bitene kadar izliyorsun.</p>`);
        } else {
          showOverlay(`<h2>DEVRİLDİN</h2><p class="ov-sub">3 saniye içinde yeniden doğarsın</p>`);
          setTimeout(hideOverlay, 2600);
        }
      }
      break;
    case 'respawn':
      if (ev.id === app.myId) {
        hideOverlay();
        if (world) {
          world.local.pos.set(ev.x, 0, ev.z);
          world.local.vel.set(0, 0, 0);
        }
      }
      break;
    case 'spawn':
      world.setSpawn(ev.pos);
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
      break;
    case 'heal':
      world.ring(ev.x, ev.y, ev.z, 0x6ee7a8, 1.6);
      break;
    case 'shield':
      world.ring(ev.x, ev.y, ev.z, ev.color || 0x3498db, 2.1);
      break;
    case 'teleport':
      world.burst(ev.x, ev.y, ev.z, ev.color || 0x9b59b6, 14, 5);
      break;
    case 'groundMined':
      world.groundMined(ev.i, ev.j, ev.layer, ev.gain, ev.by !== app.myId);
      if (ev.by === app.myId) hitMarker('+' + ev.gain, false);
      break;
    case 'groundBlast':
      world.groundBlast(ev.x, ev.z, ev.tiles);
      break;
    case 'cubeTaken':
      world.hideCube(ev.id, ev.by === app.myId);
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

function bindNet() {
  net.on('welcome', (msg) => {
    app.myId = msg.id;
    app.hostId = msg.hostId;
    app.code = msg.code;
    world?.setLocalPlayer(msg.id, msg.name, msg.color);
    showScreen('lobby');
  });

  net.on('room', (room) => {
    renderLobby(room);
    if (room.phase === 'lobby') showScreen('lobby');
  });

  net.on('map', (msg) => {
    world?.hideMenuBackdrop();
    world?.buildMap(msg.map, msg.cubes || []);
    showScreen('hud');
    ensureHudExtras();
    applySettings({ persist: false });
    app.state = null;
    app.invSig = '';
    toast('Kaz · Yaz · Dönüştür', 'good');
  });

  net.on('spawn', (msg) => {
    world?.setSpawn(msg.pos);
    hideOverlay();
  });

  net.on('state', (msg) => {
    app.state = msg;
    if (msg.zone) world?.setZone(msg.zone.x, msg.zone.z, msg.zone.r);
    else world?.hideZone();
    updateHud();
  });

  net.on('cubeDrop', (msg) => {
    const list = msg.cubes || [];
    world?.addCubes(list);
    const total = list.reduce((sum, c) => sum + (c.amount || 0), 0);
    if (total > 0) addFeed(`<span class="mk">◆</span> ${total} küp yere döküldü — üzerinden geç`);
  });

  net.on('event', onEvent);

  net.on('cubes', (msg) => {
    app.cubes = msg.cubes;
    const el = $('#cubeCount');
    if (el) el.textContent = String(msg.cubes);
  });

  net.on('craftResult', renderCraftResult);
  net.on('active', (msg) => {
    app.activeIndex = msg.index;
    app.invSig = '';
    updateHud();
  });

  net.on('notice', (msg) => toast(msg.text || '', 'warn'));
  net.on('errorMsg', (msg) => {
    hideLoader();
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
    const teamLine = msg.teamScore && msg.mode?.teams
      ? `<p class="ov-sub">TAKIM A ${msg.teamScore.A || 0} — ${msg.teamScore.B || 0} TAKIM B</p>`
      : '';
    showOverlay(`<h2>${won ? 'KAZANDIN!' : 'MAÇ BİTTİ'}</h2>${teamLine}<div class="ov-table">${rows}</div><p class="ov-sub">8 saniye içinde lobiye dönülüyor…</p>`);
    toggleScoreboard(false);
    setTimeout(hideOverlay, 7600);
  });

  net.on('closed', () => {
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
    '<p><b>Zemini kaz.</b> KAZ butonu / <kbd>E</kbd> ile önündeki karoyu kaz. Her karo küp verir: üst kat 9, orta 4, alt 1.</p><p class="hintline">Kazdıkça çukur açılır — kaçarken saklan.</p>',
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
    applySettings();
  });
  $('#closeSettingsBtn')?.addEventListener('click', closeSettings);
  $('#closeSettingsBtn2')?.addEventListener('click', closeSettings);
  $('#applySettingsBtn')?.addEventListener('click', () => {
    applySettings();
    closeSettings();
    toast('Ayarlar kaydedildi', 'good');
  });
  $('#hudSettingsBtn')?.addEventListener('click', () => openSettings('hud'));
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

function sendChat() {
  const input = $('#chatInput');
  const text = (input?.value || '').trim();
  if (text) net.send('say', { text });
  if (input) input.value = '';
  closeChat();
}

function sendEmote(text) {
  if (!text) return;
  net.send('emote', { text });
  haptic(12);
}

function bindHud() {
  $('#craftBtn')?.addEventListener('click', submitCraft);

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
    if (chip) chip.textContent = `${app.fps} FPS · ${app.ping} ms · ${app.settings.quality}`;
  }

  if (app.phase === 'menu' || app.phase === 'lobby' || app.phase === 'settings') {
    world.updateMenu(dt);
    return;
  }

  const input = currentInput();
  world.update(dt, { state: app.state, input });

  updateMining();

  if (app.firing) {
    app.nextFire -= dt;
    if (app.nextFire <= 0) {
      app.nextFire = 0.11;
      sendFire();
      sfx.shoot();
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
  bindLobby();
  bindHud();
  bindStick();
  bindLookAndFire();
  bindKeys();
  bindMapScroll();
  bindNet();

  window.__cw = { world, app, net };
  requestAnimationFrame(loop);

  if (app.code) {
    showLoader('Odaya bağlanılıyor…');
    joinGame(app.code);
  }
}

boot();
