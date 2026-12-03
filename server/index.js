import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer } from 'ws';
import { MAPS, mapById, genCubes, spawnPoint, respawnPoint, GROUND, groundCell, groundKey } from './maps.js';
import { generateItem } from './ai.js';
import { createCubeMind } from './cubemind/index.js';
import { maskChat, checkPrompt, SAFETY_MESSAGES } from './safety.js';
import { calcDamage, armorOf, playerElement, elementOf } from './combat.js';
import { DIRECTOR, waveAt, createDirector, supplySpots, breatheReady, breathEffect, waveAnnouncement } from './director.js';
import {
  seedRng, createLiquids, stepLiquids, liquidAtPoint, LIQUID,
  placePortal, portalAt, portalTarget, PORTAL
} from './worldsim.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 3000);
const ACCOUNTS_FILE = path.join(ROOT, 'data', 'accounts.json');
function loadAccounts() {
  try { return JSON.parse(fs.readFileSync(ACCOUNTS_FILE, 'utf8')); } catch { return {}; }
}
function saveAccounts(a) {
  try { fs.mkdirSync(path.dirname(ACCOUNTS_FILE), { recursive: true }); fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(a, null, 2)); } catch {}
}
function hashPassword(password) {
  return crypto.createHash('sha256').update(String(password)).digest('hex');
}

const TICK_MS = 50;
const MAX_CUBES = 300;
const ROUND_SECONDS = 300;
const CUBE_RESPAWN_MS = 7000;

// Game modes with different rules
const GAME_MODES = {
  classic: {
    name: 'Klasik',
    roundSeconds: 300,
    maxPlayers: 8,
    minPlayers: 1,
    cubeLimitPerPlayer: 150,  // max cubes per player
    respawn: true,
    teams: false,
    scoreLimit: 0,
    description: 'Standart kurallar, 5 dakika tur, 8 oyuncu'
  },
  survival: {
    name: 'Survival',
    roundSeconds: 600,
    maxPlayers: 6,
    minPlayers: 2,
    cubeLimitPerPlayer: 200,
    respawn: false,
    teams: false,
    scoreLimit: 0,
    description: 'Ölünce bekleme yok: son ayakta kalan kazanır'
  },
  team: {
    name: 'Takım',
    roundSeconds: 360,
    maxPlayers: 8,
    minPlayers: 2,
    cubeLimitPerPlayer: 100,
    respawn: true,
    teams: true,
    scoreLimit: 25,
    description: '2 takım, dost ateşi kapalı, 25 öldürmeye ilk ulaşan kazanır'
  },
  battleroyale: {
    name: 'Battle Royale',
    roundSeconds: 180,
    maxPlayers: 10,
    minPlayers: 2,
    cubeLimitPerPlayer: 50,
    respawn: false,
    teams: false,
    zone: true,
    scoreLimit: 0,
    description: 'Alan daralır, ölünce dönüş yok: son kalan kazanır'
  }
};

const app = express();
app.disable('x-powered-by');
// Mobil tarayıcıları desteklemek için ekstra ayarlar
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  // Cleartext uyarılarını toleranse - mobil tarayıcılar için
  if (req.headers['cf-visitor']?.includes('http') || req.header('x-forwarded-proto') === 'http') {
    res.header('Cross-Origin-Opener-Policy', 'same-origin');
    res.header('Cross-Origin-Embedder-Policy', 'unsafe-none');
  }
  next();
});
app.use(express.static(path.join(ROOT, 'public'), { extensions: ['html'] }));
app.use('/vendor/three', express.static(path.join(ROOT, 'node_modules/three/build')));

app.get('/favicon.ico', (_req, res) => res.status(204).end());

app.get('/healthz', (_req, res) => {
  res.json({ ok: true, rooms: rooms.size, uptime: Math.round(process.uptime()) });
});

// Basit hesap sistemi (Render'da dosyada saklanır)
app.post('/api/register', express.json(), (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 24);
  const password = String(req.body?.password || '');
  const color = String(req.body?.color || '#35d0ff');
  if (!name || password.length < 3) return res.status(400).json({ ok: false, reason: 'invalid' });
  const accounts = loadAccounts();
  if (accounts[name]) return res.status(409).json({ ok: false, reason: 'exists' });
  accounts[name] = { name, passwordHash: hashPassword(password), color, createdAt: Date.now(), bestScore: 0 };
  saveAccounts(accounts);
  res.json({ ok: true, account: { name, color, createdAt: accounts[name].createdAt, bestScore: 0 } });
});
app.post('/api/login', express.json(), (req, res) => {
  const name = String(req.body?.name || '').trim();
  const password = String(req.body?.password || '');
  const accounts = loadAccounts();
  const acc = accounts[name];
  const stored = acc?.passwordHash || (acc?.password ? hashPassword(acc.password) : null);
  if (!acc || stored !== hashPassword(password)) return res.status(401).json({ ok: false, reason: 'bad' });
  res.json({ ok: true, account: { name: acc.name, color: acc.color, createdAt: acc.createdAt, bestScore: acc.bestScore || 0 } });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

// ---------------------------------------------------------------- yardımcılar
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function newCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  do {
    code = '';
    for (let i = 0; i < 5; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  } while (rooms.has(code));
  return code;
}

let nextPlayerId = 1;
let nextEntityId = 1;

const rooms = new Map();

function createRoom(selectedMode = 'classic') {
  const mode = GAME_MODES[selectedMode] || GAME_MODES.classic;
  const code = newCode();
  const room = {
    code,
    players: new Map(),
    hostId: null,
    phase: 'lobby',
    mapId: MAPS[0].id,
    cubes: [],
    ground: new Map(), // "i,j" -> kalan katman sayısı (yoksa 3)
    projectiles: [],
    timeLeft: mode.roundSeconds,
    endsAt: 0,
    endedAt: 0,
    results: null,
    mode: selectedMode,
    maxPlayers: mode.maxPlayers,
    teamScore: { A: 0, B: 0 },
    zone: null,
    director: createDirector(),
    // V2.2 canlı dünya (7 ve 11)
    liquids: null,
    portals: [],
    simDirty: false,
    // Özellik anahtarları: her yeni sistem ayardan kapatılabilir.
    features: {
      // Yönetmen (baskı/dalga duyuruları) varsayılan kapalı; host ayardan açabilir.
      director: false, damageNumbers: true, liquids: false, portals: true
    }
  };
  rooms.set(code, room);
  return room;
}

function maxPlayersOf(room) {
  return (GAME_MODES[room.mode] || GAME_MODES.classic).maxPlayers;
}

// Açık oda listesi: maç sürenler de görünür ama yalnız boş yer varsa katılınır.
function roomSummary(room) {
  const mode = GAME_MODES[room.mode] || GAME_MODES.classic;
  const map = mapById(room.mapId);
  const host = room.players.get(room.hostId);
  return {
    code: room.code,
    mode: room.mode,
    modeName: mode.name,
    map: map.name,
    players: room.players.size,
    maxPlayers: mode.maxPlayers,
    phase: room.phase,
    timeLeft: room.phase === 'playing' ? Math.max(0, Math.round((room.endsAt - Date.now()) / 1000)) : mode.roundSeconds,
    host: host ? host.name : ''
  };
}

function joinableRooms() {
  return [...rooms.values()]
    .filter((r) => r.players.size < maxPlayersOf(r))
    .map(roomSummary)
    .sort((a, b) => b.players - a.players || a.code.localeCompare(b.code));
}

function roomInfo(room) {
  const map = mapById(room.mapId);
  const mode = GAME_MODES[room.mode] || GAME_MODES.classic;
  return {
    t: 'room',
    code: room.code,
    hostId: room.hostId,
    phase: room.phase,
    mapId: room.mapId,
    players: [...room.players.values()].map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      team: p.team || null,
      isHost: p.id === room.hostId
    })),
    maps: MAPS.map((m) => ({
      id: m.id,
      name: m.name,
      tag: m.tag,
      radius: m.radius,
      theme: m.theme,
      gravity: m.gravity
    })),
    timeLeft: Math.max(0, Math.round(room.phase === 'playing' ? (room.endsAt - Date.now()) / 1000 : mode.roundSeconds)),
    results: room.results,
    teamScore: room.teamScore,
    mode: {
      id: room.mode,
      name: mode.name,
      minPlayers: mode.minPlayers,
      maxPlayers: mode.maxPlayers,
      respawn: mode.respawn !== false,
      teams: !!mode.teams,
      scoreLimit: mode.scoreLimit || 0,
      description: mode.description
    },
    features: room.features
  };
}

function send(ws, msg) {
  if (ws.readyState === 1) ws.send(JSON.stringify(msg));
}

function broadcast(room, msg, exceptId = null) {
  const data = JSON.stringify(msg);
  for (const p of room.players.values()) {
    if (p.id === exceptId) continue;
    if (p.ws.readyState === 1) p.ws.send(data);
  }
}

function emit(room, evt) {
  broadcast(room, { t: 'event', ...evt });
}

function syncRoom(room) {
  broadcast(room, roomInfo(room));
}

// V2.2 canlı dünya: sıvı/yangın listeleri yalnız değişince, hayvan/portal her
// pakette. 4 Hz yeterli; çizim istemcide interpolasyonla yumuşatılır.
function broadcastWorld(room) {
  if (!room || room.phase !== 'playing') return;
  const msg = {
    t: 'worldsim',
    portals: room.features?.portals === false ? [] : (room.portals || []).map((p) => ({
      id: p.id, x: round2(p.x), z: round2(p.z), owner: p.owner, linked: !!p.link
    }))
  };
  if (room.features?.liquids === false) msg.liquids = [];
  else if (room.simDirty) {
    room.simDirty = false;
    msg.liquids = [...(room.liquids?.cells?.values() || [])].map((c) => ({
      i: c.i, j: c.j, kind: c.kind, level: c.level
    }));
  }
  broadcast(room, msg);
}

// ---------------------------------------------------------------- oyuncular
function makePlayer(id, ws, name, color) {
  return {
    id,
    ws,
    name,
    color,
    pos: { x: 0, y: 0, z: 0 },
    yaw: 0,
    speed: 0,
    hp: 100,
    cubes: 0,
    alive: true,
    respawnAt: 0,
    items: [],
    active: 0,
    cool: {},
    building: null,
    pets: [],
    team: null,
    kills: 0,
    deaths: 0,
    streak: 0,
    invulnUntil: 0,
    lastDamage: 0,
    lastCraft: 0,
    lastAd: 0,
    element: 'fiziksel',
    tension: 0,
    stats: { mined: 0, crafted: 0, shots: 0, hits: 0, damage: 0 },
    // --- özellik 21: nefes alma ---
    lastBreath: 0,
    // --- tüccar iksirleri ---
    speedUntil: 0,
    magnetUntil: 0
  };
}


// ---------------------------------------------------------------- botlar
// Tek başına oynayan oyuncuya rakip: sunucu tarafında hareket eden, ateş eden botlar.
let nextBotId = 100000;
const BOT_NAMES = ['Küpçü', 'Gölge', 'Demir', 'Kıvılcım'];
const BOT_COLORS = ['#ff6b6b', '#ffcf5c', '#6ee7a8', '#b06bff'];
const STARTER_GUN = (() => {
  const gun = generateItem('tabanca');
  gun.cost = 0;
  gun.label = 'Tabanca';
  gun.stats = { ...gun.stats, damage: 9, cooldown: 0.95 };
  return gun;
})();

const BOT_GUN = (() => {
  const gun = generateItem('tabanca');
  gun.id = 99001;
  gun.cost = 0;
  gun.palette = [0xff6b6b, 0xffcf5c];
  gun.stats = { ...gun.stats, damage: 5, cooldown: 1.6, speed: 42, splash: 0 };
  return gun;
})();

function spawnBots(room, count = 3) {
  const humans = [...room.players.values()].filter((p) => !p.isBot);
  // Yalnızca tek başına oynayan host'a bot ekle; gerçek rakip varsa karışma.
  if (humans.length !== 1) return;
  for (let i = 0; i < count; i++) {
    if (room.players.size >= (GAME_MODES[room.mode]?.maxPlayers || 8)) break;
    // Botlar ayrı id aralığı kullanır: oyuncu id'leriyle çakışıp insanı ezmesin.
    let id = nextBotId++;
    while (room.players.has(id)) id = nextBotId++;
    const bot = makePlayer(id, { readyState: 0, send() {} }, BOT_NAMES[i % BOT_NAMES.length], BOT_COLORS[i % BOT_COLORS.length]);
    bot.isBot = true;
    bot.botNextShot = 0;
    bot.skill = 0.5 + Math.random() * 0.35;
    bot.hp = 60;
    bot.items = [{ ...BOT_GUN, id: BOT_GUN.id + i }];
    bot.active = 0;
    room.players.set(id, bot);
  }
}

function clearBots(room) {
  for (const [id, p] of room.players) {
    if (p.isBot) room.players.delete(id);
  }
}

function updateBots(room, dt, now) {
  const map = mapById(room.mapId);
  const all = [...room.players.values()];
  const humans = all.filter((p) => !p.isBot && p.alive);
  if (!humans.length) return;
  // Doğma koruması: korunan oyuncuya botlar saldırmaz. Böylece doğar doğmaz
  // ateş yemez, küp toplamaya ve kaçmaya zaman kalır.
  const huntable = humans.filter((h) => now >= (h.spawnGuardUntil || 0));
  if (!huntable.length) return;
  let botCount = 0;
  for (const bot of all) {
    if (!bot.isBot || !bot.alive) continue;
    botCount++;
    let target = null;
    let best = Infinity;
    for (const h of huntable) {
      const d = Math.hypot(h.pos.x - bot.pos.x, h.pos.z - bot.pos.z);
      if (d < best) { best = d; target = h; }
    }
    if (!target) continue;
    const dx = target.pos.x - bot.pos.x;
    const dz = target.pos.z - bot.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    bot.yaw = Math.atan2(dx, dz);
    const speed = 3.4;
    let mx = 0;
    let mz = 0;
    if (dist > 14) { mx = dx / dist; mz = dz / dist; }
    else if (dist < 7) { mx = -dx / dist; mz = -dz / dist; }
    else { mx = -dz / dist; mz = dx / dist; }
    let nx = bot.pos.x + mx * speed * dt;
    let nz = bot.pos.z + mz * speed * dt;
    const lim = map.radius - 3;
    const rad = Math.hypot(nx, nz);
    if (rad > lim) { nx *= lim / rad; nz *= lim / rad; }
    for (const o of map.obstacles || []) {
      if ((o.y || 0) > 0.5) continue;
      const hw = o.w / 2 + 0.9;
      const hd = o.d / 2 + 0.9;
      if (Math.abs(nx - o.x) < hw && Math.abs(nz - o.z) < hd) {
        const ox = hw - Math.abs(nx - o.x);
        const oz = hd - Math.abs(nz - o.z);
        if (ox < oz) nx = o.x + (nx >= o.x ? hw : -hw);
        else nz = o.z + (nz >= o.z ? hd : -hd);
      }
    }
    bot.pos.x = nx;
    bot.pos.z = nz;
    bot.pos.y = 0;
    bot.speed = speed;
    if (dist < 34 && now >= (bot.botNextShot || 0)) {
      bot.botNextShot = now + 1300 + Math.random() * 900;
      const origin = { x: bot.pos.x, y: 1.25, z: bot.pos.z };
      const aim = { x: dx, y: 0.08 + (Math.random() - 0.5) * 0.12, z: dz };
      const spread = (1 - bot.skill) * 0.12 * dist;
      aim.x += (Math.random() - 0.5) * spread;
      aim.z += (Math.random() - 0.5) * spread;
      spawnProjectile(room, bot, origin, aim, BOT_GUN);
      bot.stats.shots = (bot.stats.shots || 0) + 1;
    }
  }
  // Botlar ölünce yeniden doğar (mod respawn destekliyorsa).
  if (!botCount) return;
  const mode = GAME_MODES[room.mode] || GAME_MODES.classic;
  if (mode.respawn === false) return;
  for (const bot of all) {
    if (!bot.isBot || bot.alive) continue;
    if (bot.respawnAt && now >= bot.respawnAt) {
      const sp = respawnPoint(map, [...room.players.values()].filter((p) => p.alive && p.id !== bot.id), bot.id);
      bot.pos = { x: sp.x, y: 0, z: sp.z };
      bot.hp = 60;
      bot.alive = true;
      bot.respawnAt = 0;
      bot.invulnUntil = now + 1500;
    }
  }
}

// Sumo güreşçisi AI: en yakın oyuncuya koşar, tutar, fırlatır ve üzerine atar
function spawnSumoWrestler(room, caller) {
  // En yakın canlı oyuncuyu bul
  let target = null;
  let minDist = Infinity;
  for (const p of room.players.values()) {
    if (!p.alive || p.id === caller.id) continue;
    const d = Math.hypot(p.pos.x - caller.pos.x, p.pos.z - caller.pos.z);
    if (d < minDist) {
      minDist = d;
      target = p;
    }
  }
  if (!target) {
    emit(room, { kind: 'announce', text: 'Yakında canlı oyuncu yok, sumo güreşçisi kayboldu.' });
    caller.sumoActive = false;
    return;
  }

  // Sumo wrestler entity (tick döngüsü room.sumoEntities üzerinden işler)
  const sumo = {
    id: nextEntityId++,
    type: 'sumo',
    alive: true,
    pos: { x: caller.pos.x, y: 0, z: caller.pos.z },
    targetId: target.id,
    grabTimer: 0,
    throwTimer: 0,
    sittingOn: null
  };
  if (!room.sumoEntities) room.sumoEntities = [];
  room.sumoEntities.push(sumo);

  emit(room, { kind: 'spawnSumo', id: sumo.id, x: sumo.pos.x, z: sumo.pos.z, target: target.name });
}

function placePlayers(room) {
  const list = [...room.players.values()];
  const map = mapById(room.mapId);
  const mode = GAME_MODES[room.mode] || GAME_MODES.classic;
  // Takım modunda oyuncular sırayla A/B takımlarına dağıtılır (dengeli).
  list.forEach((p, i) => {
    p.team = mode.teams ? (i % 2 === 0 ? 'A' : 'B') : null;
  });
  // Doğma sırası: önce botlar sabit pad'lere, sonra insanlar. İnsan her zaman
  // botlardan ve diğer insanlardan en uzak pad'i alır; yan yana doğma olmaz.
  const placed = [];
  const order = [...list].sort((a, b) => Number(!!b.isBot) - Number(!!a.isBot));
  order.forEach((p, i) => {
    const sp = p.isBot || !placed.length
      ? spawnPoint(map, i, order.length)
      : respawnPoint(map, placed, p.id);
    p.pos = { x: sp.x, y: 0, z: sp.z };
    placed.push({ id: p.id, alive: true, pos: { x: sp.x, z: sp.z } });
    p.hp = 100;
    p.alive = true;
    p.spawnGuardUntil = Date.now() + 8000;
    p.cubes = Math.min(MAX_CUBES, p.adBonus || 0);
    p.adBonus = 0;
    // Her insan oyuncu maça eli boş başlamasın: temel tabanca ile başlar.
    p.items = p.isBot ? [] : [{ ...STARTER_GUN, id: nextEntityId++ }];
    p.active = 0;
    p.cool = {};
    p.building = null;
    p.pets = [];
    p.kills = 0;
    p.deaths = 0;
    p.lastDamage = 0;
    p.respawnAt = 0;
    p.invulnUntil = 0;
    p.zoneTick = 0;
    p.tension = 0;
    p.stats = { mined: 0, crafted: 0, shots: 0, hits: 0, damage: 0 };
    p.lastBreath = 0;
    p.speedUntil = 0;
    p.magnetUntil = 0;
    p.portalCd = 0;
    // Önceki turdan kalan gizli komut durumları yeni tura taşınmasın.
    p.atmaActive = false;
    p.sumoActive = false;
  });
}

// Maç sürerken odaya giren oyuncu: tur durumunu sıfırdan kurar, ölü doğmaz.
function enterLiveRound(room, player) {
  const map = mapById(room.mapId);
  const mode = GAME_MODES[room.mode] || GAME_MODES.classic;
  const others = [...room.players.values()].filter((p) => p.id !== player.id);
  if (mode.teams) {
    const a = others.filter((p) => p.team === 'A').length;
    const b = others.filter((p) => p.team === 'B').length;
    player.team = a <= b ? 'A' : 'B';
  } else {
    player.team = null;
  }
  const sp = respawnPoint(map, others, player.id) || spawnPoint(map, others.length, 8);
  player.pos = { x: sp.x || 0, y: 0, z: sp.z || 0 };
  Object.assign(player, {
    hp: 100, alive: true, cubes: 0, items: [], active: 0, cool: {}, building: null,
    pets: [], kills: 0, deaths: 0, lastDamage: 0,
    respawnAt: 0, invulnUntil: Date.now() + 2000, spawnGuardUntil: Date.now() + 4000, zoneTick: 0,
    tension: 0,
    stats: { mined: 0, crafted: 0, shots: 0, hits: 0, damage: 0 },
    lastBreath: 0, speedUntil: 0, magnetUntil: 0, portalCd: 0
  });
  return player.pos;
}

function startRound(room) {
  const map = mapById(room.mapId);
  const mode = GAME_MODES[room.mode] || GAME_MODES.classic;
  room.phase = 'playing';
  room.timeLeft = mode.roundSeconds;
  room.endsAt = Date.now() + mode.roundSeconds * 1000;
  room.projectiles = [];
  room.results = null;
  room.teamScore = { A: 0, B: 0 };
  room.zone = mode.zone
    ? { x: 0, z: 0, r: map.radius * 0.92, minR: Math.max(18, map.radius * 0.3), shrinkAt: Date.now() + 45000, dps: 9 }
    : null;
  // Zemin artık toplanacak küp kaynağı: havada uçuşan küp yok.
  room.cubes = [];
  room.ground = new Map();
  room.groundPieces = new Map();
  room.director = createDirector();
  const rng = seedRng((map.seed || 1) * 7919 + (Date.now() % 100003));
  room.liquids = room.features?.liquids === false ? null : createLiquids(map, rng, 3);
  room.portals = [];
  room.simDirty = true;
  room.sumoEntities = [];
  spawnBots(room, 2);
  placePlayers(room);
  broadcast(room, { t: 'map', map: publicMap(map), cubes: [] });
  for (const p of room.players.values()) {
    send(p.ws, { t: 'spawn', pos: [p.pos.x, p.pos.y, p.pos.z], guard: 8 });
  }
  broadcastWorld(room);
  emit(room, { kind: 'announce', text: 'SAVAŞ BAŞLADI · zemini kaz, küp çıkar, icat et!' });
  syncRoom(room);
}

function publicMap(map) {
  return {
    id: map.id,
    name: map.name,
    tag: map.tag,
    radius: map.radius,
    gravity: map.gravity,
    theme: map.theme,
    obstacles: map.obstacles,
    spawns: map.spawns || [],
    ground: GROUND
  };
}

function endRound(room) {
  room.phase = 'ended';
  room.endedAt = Date.now();
  const mode = GAME_MODES[room.mode] || GAME_MODES.classic;
  const results = [...room.players.values()]
    .map((p) => ({
      id: p.id, name: p.name, color: p.color, team: p.team || null,
      kills: p.kills, deaths: p.deaths, cubes: p.cubes,
      stats: { ...(p.stats || {}) },
      accuracy: p.stats?.shots ? Math.round((p.stats.hits / p.stats.shots) * 100) : 0
    }))
    .sort((a, b) => b.kills - a.kills || b.cubes - a.cubes);
  room.results = results;
  room.building = null;
  let winner = null;
  if (mode.teams) {
    winner = room.teamScore.A === room.teamScore.B ? null : room.teamScore.A > room.teamScore.B ? 'A' : 'B';
  } else if (!mode.respawn) {
    const alive = results.filter((r) => r.deaths === 0 || room.players.get(r.id)?.alive);
    winner = alive.length === 1 ? alive[0].name : null;
  }
  broadcast(room, { t: 'roundEnd', results, mode: { id: room.mode, name: mode.name, teams: !!mode.teams }, teamScore: room.teamScore, winner });
  syncRoom(room);
}

function backToLobby(room) {
  room.phase = 'lobby';
  // Tur bitti: kopmuş oyuncuların geri dönüş hakkı da biter.
  clearReconnectSlots(room);
  clearBots(room);
  room.projectiles = [];
  room.cubes = [];
  room.results = null;
  room.sumoEntities = [];
  for (const p of room.players.values()) {
    p.hp = 100;
    p.alive = true;
    p.cubes = 0;
    p.items = [];
    p.building = null;
    p.pets = [];
  }
  room.ground = new Map();
  room.groundPieces = new Map();
  syncRoom(room);
}

// ---------------------------------------------------------------- savaş
function spawnProjectile(room, owner, origin, dir, spec, opts = {}) {
  const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
  const speed = spec.stats.speed;
  const p = {
    id: nextEntityId++,
    owner: owner.id,
    x: origin.x,
    y: origin.y,
    z: origin.z,
    vx: (dir.x / len) * speed,
    vy: (dir.y / len) * speed,
    vz: (dir.z / len) * speed,
    dmg: spec.stats.damage,
    element: elementOf(spec),
    splash: spec.stats.splash || 0,
    gravity: Number.isFinite(spec.stats.gravity) ? spec.stats.gravity : (spec.category === 'explosive' || spec.category === 'super' ? -9 : -1.2),
    teleport: spec.stats.teleport || 0,
    chain: spec.stats.chain || 0,
    ttl: opts.ttl || (spec.stats.teleport ? 5 : 3.2),
    kind: spec.stats.teleport && spec.behavior !== 'throwable' ? 'warp'
      : spec.behavior === 'companion' ? 'companion'
      : spec.behavior === 'throwable' ? 'orb'
      : spec.category === 'explosive' || spec.category === 'super' ? 'rocket'
      : spec.category === 'energy' ? 'bolt'
      : spec.category === 'shotgun' ? 'pellet' : 'bullet',
    // Her silahın kendine has mermi boyutu/şekli.
    shape: spec.category === 'shotgun' ? 'pellet'
      : spec.stats.teleport ? 'warp'
      : spec.behavior === 'throwable' ? 'orb'
      : spec.category === 'explosive' || spec.category === 'super' ? 'rocket'
      : spec.category === 'energy' ? 'bolt'
      : spec.category === 'sniper' || spec.category === 'rifle' ? 'long'
      : 'bullet',
    size: clamp(spec.category === 'shotgun' ? 0.55 : 0.7 + (spec.stats.damage || 10) / 90, 0.55, 1.8),
    color: spec.palette[1],
    ammo: spec.stats.ammoModel || null,
    fromCompanion: !!opts.fromCompanion
  };
  room.projectiles.push(p);
  if (room.projectiles.length > 120) room.projectiles.shift();
  emit(room, { kind: 'shoot', x: origin.x, y: origin.y, z: origin.z, color: p.color, by: owner.id, fromCompanion: !!opts.fromCompanion }); // Weapon tracers for visual effect
  return p;
}

function damage(room, victim, amount, attacker, opts = {}) {
  if (!victim.alive) return null;
  // Botlar birbirini vurmasın (hedef karışıklığında adil kalsın).
  if (attacker?.isBot && victim.isBot) return null;
  const mode = GAME_MODES[room.mode] || GAME_MODES.classic;
  // Takım modunda dost ateşi kapalı
  if (mode.teams && attacker && attacker.id !== victim.id && attacker.team && attacker.team === victim.team) return null;
  const now = Date.now();
  // Doğma koruması: yeni doğan oyuncu 1.5 sn hasar almaz (spawn kill engeli)
  if (victim.invulnUntil && victim.invulnUntil > now) return null;

  // --- element direnci, zırh, kritik ve kafa vuruşu tek yerde ---
  victim.element = playerElement(victim);
  victim.armor = armorOf(victim);
  const element = opts.element
    || (attacker?.items?.[attacker.active] ? elementOf(attacker.items[attacker.active]) : 'fiziksel');
  const calc = calcDamage({
    base: amount,
    element,
    victim,
    headshot: !!opts.headshot,
    critChance: opts.critChance ?? 0.15
  });
  let dealt = calc.dmg;
  // Kalkan: hasari %55 azaltir (6 sn)
  if (victim.shieldUntil && victim.shieldUntil > now) dealt *= 0.45;
  // Yapay zeka yönetmen (21): bunalan oyuncuya nefes aldır.
  if ((victim.tension || 0) > 0.6) dealt *= 0.85;
  victim.hp -= dealt;
  victim.lastDamage = now;
  victim.respawnTime = now + 3000;
  if (attacker && attacker !== victim) {
    attacker.stats.hits = (attacker.stats.hits || 0) + 1;
    attacker.stats.damage = (attacker.stats.damage || 0) + Math.round(dealt);
  }
  emit(room, {
    kind: 'hit', id: victim.id, x: victim.pos.x, y: victim.pos.y + 1.2, z: victim.pos.z,
    dmg: Math.round(dealt), by: attacker?.id ?? null,
    element: calc.element, crit: calc.crit, headshot: calc.headshot, blocked: false
  });
  if (victim.hp <= 0) {
    victim.hp = 0;
    victim.alive = false;
    victim.deaths += 1;
    // Respawn kapalı modlarda (survival / battle royale) oyuncu tur boyunca ölü kalır.
    victim.respawnAt = mode.respawn === false ? Infinity : Date.now() + 3000;
    victim.building = null;
    victim.streak = 0;
    emit(room, { kind: 'death', id: victim.id, x: victim.pos.x, y: victim.pos.y + 1.2, z: victim.pos.z, dmg: Math.round(dealt), by: attacker?.id ?? null, respawnIn: mode.respawn === false ? 0 : 3 });
    if (attacker && attacker !== victim) {
      attacker.kills += 1;
      attacker.streak = (attacker.streak || 0) + 1;
      if (mode.teams && attacker.team && room.teamScore[attacker.team] !== undefined) {
        room.teamScore[attacker.team] += 1;
      }
      attacker.cubes = Math.min(MAX_CUBES, attacker.cubes + 15);
      // Seri ödülleri (killstreak): 3/5/7/10
      const STREAKS = { 3: 'SERİ x3', 5: 'DURDURULAMAZ x5', 7: 'EFSANE x7', 10: 'TANRISAL x10' };
      if (STREAKS[attacker.streak]) {
        emit(room, { kind: 'streak', id: attacker.id, name: attacker.name, streak: attacker.streak, text: STREAKS[attacker.streak] });
        attacker.cubes = Math.min(MAX_CUBES, attacker.cubes + 20);
      }
    }
    emit(room, {
      kind: 'kill',
      killer: attacker ? attacker.name : 'Arena',
      killerId: attacker ? attacker.id : null,
      victim: victim.name,
      victimId: victim.id
    });
    // Çantadaki küpler yere dökülür: ganimet olarak toplanabilir.
    const drop = Math.min(victim.cubes, 60);
    if (drop > 0) {
      victim.cubes -= drop;
      spawnGroundCubes(room, victim.pos, drop);
      send(victim.ws, { t: 'cubes', cubes: victim.cubes, amount: -drop });
    }
  }
  return { dmg: Math.round(dealt), ...calc, blocked: false };
}

// Yere küp bırakma: ölen oyuncunun ganimetini haritaya saçar.
function spawnGroundCubes(room, pos, total) {
  if (!total || total <= 0) return [];
  if (room.cubes.length > 120) return [];
  const count = Math.min(6, Math.max(1, Math.ceil(total / 12)));
  const per = Math.floor(total / count);
  const rest = total - per * count;
  const created = [];
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const dist = 1 + Math.random() * 2.5;
    const amount = per + (i === 0 ? rest : 0);
    if (amount <= 0) continue;
    const cube = {
      id: nextEntityId++,
      x: pos.x + Math.cos(a) * dist,
      z: pos.z + Math.sin(a) * dist,
      amount,
      active: true,
      backAt: 0,
      drop: true
    };
    room.cubes.push(cube);
    created.push({ id: cube.id, x: round2(cube.x), z: round2(cube.z), amount });
  }
  if (created.length) broadcast(room, { t: 'cubeDrop', cubes: created });
  return created;
}

// Zincirleme hasar (yildirim kombinasyonlari)
function chainDamage(room, pr, firstHit, attacker) {
  const targets = [...room.players.values()]
    .filter((p) => p.alive && p.id !== pr.owner && p.id !== firstHit.id)
    .map((p) => ({ p, d: Math.hypot(p.pos.x - pr.x, p.pos.z - pr.z) }))
    .filter((o) => o.d <= 7)
    .sort((a, b) => a.d - b.d);
  let done = 0;
  for (const { p } of targets) {
    damage(room, p, Math.round(pr.dmg * 0.5), attacker);
    emit(room, { kind: 'bolt', x: p.pos.x, y: p.pos.y + 1.1, z: p.pos.z, color: 0xffd93d });
    if (++done >= pr.chain) break;
  }
}

// Isinlanma esyasi (ender incisi, teleport tabancasi) sahibini carpma noktasina tasir
function teleportOwner(room, player, x, y, z, color = 0x9b59b6) {
  if (!player || !player.alive) return;
  const map = mapById(room.mapId);
  const limit = (map.radius || 150) - 2;
  player.pos.x = Math.max(-limit, Math.min(limit, x));
  player.pos.z = Math.max(-limit, Math.min(limit, z));
  player.pos.y = Math.max(0, Math.min(30, y));
  emit(room, { kind: 'teleport', id: player.id, x: player.pos.x, y: player.pos.y + 1, z: player.pos.z, color });
}

// Patlama zemin karolarını söker; istemci bu karoları uçan moloz olarak gösterir.
function blastGround(room, x, z, radius) {
  const map = mapById(room.mapId);
  const T = GROUND.tile;
  const tiles = [];
  const i0 = Math.floor((x - radius - T) / T);
  const i1 = Math.ceil((x + radius + T) / T);
  const j0 = Math.floor((z - radius - T) / T);
  const j1 = Math.ceil((z + radius + T) / T);
  for (let i = i0; i <= i1 && tiles.length < 260; i++) {
    for (let j = j0; j <= j1 && tiles.length < 260; j++) {
      const cell = groundCell(map, i, j);
      if (!cell) continue;
      const d = Math.hypot(cell.x - x, cell.z - z);
      if (d > radius) continue;
      const key = groundKey(i, j);
      const depth = room.ground.get(key) ?? GROUND.layers;
      if (depth <= 0) continue;
      const remove = d < radius * 0.5 ? depth : 1;
      for (let k = 0; k < remove; k++) {
        tiles.push({ i, j, layer: GROUND.layers - depth + k });
        if (tiles.length >= 260) break;
      }
      const next = depth - remove;
      if (next <= 0) room.ground.set(key, 0);
      else room.ground.set(key, next);
    }
  }
  if (tiles.length) emit(room, { kind: 'groundBlast', x, z, radius, tiles });
}

function explodeAt(room, x, y, z, radius, attacker, damageValue) {
  emit(room, { kind: 'boom', x, y, z, radius, color: 0xffb347 });
  blastGround(room, x, z, Math.min(radius + 1.2, 42));
  // Scatter nearby cubes
  for (const cube of room.cubes) {
    if (!cube.active) continue;
    const d = Math.hypot(cube.x - x, cube.z - z);
    if (d <= radius && d > 0.5) {
      // Push cube away from explosion center
      const pushForce = (radius - d) / radius; // 0 to 1
      const nx = (cube.x - x) / d;
      const nz = (cube.z - z) / d;
      cube.vx = nx * pushForce * 5;
      cube.vz = nz * pushForce * 5;
      cube.fallAt = Date.now() + 500; // Reset after 0.5 seconds
      cube.active = false; // Will respawn
    }
  }
  for (const p of room.players.values()) {
    if (!p.alive) continue;
    const d = Math.hypot(p.pos.x - x, p.pos.z - z, p.pos.y + 1 - y);
    if (d <= radius) {
      const falloff = 1 - Math.min(1, d / radius) * 0.55;
      damage(room, p, damageValue * falloff, attacker);
    }
  }
}

function tickProjectiles(room, dt) {
  const keep = [];
  const map = mapById(room.mapId);
  const radius2 = (map.radius || 150) * 2;
  const radius2x4 = radius2 * 4;
  for (const pr of room.projectiles) {
    pr.vy += pr.gravity * dt;
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.z += pr.vz * dt;
    pr.ttl -= dt;

    let dead = false;
    let hit = null;

    for (const p of room.players.values()) {
      if (!p.alive || p.id === pr.owner) continue;
      const dx = p.pos.x - pr.x;
      const dy = p.pos.y + 1 - pr.y;
      const dz = p.pos.z - pr.z;
      if (dx * dx + dy * dy + dz * dz < 1.25) {
        hit = p;
        break;
      }
    }

    if (hit) {
      const attacker = room.players.get(pr.owner) || null;
      if (pr.splash > 0) explodeAt(room, pr.x, pr.y, pr.z, pr.splash, attacker, pr.dmg);
      else {
        // Kafa vuruşu: mermi hedefin baş hizasının üstünden geçtiyse 1.5x hasar.
        const headshot = pr.y > hit.pos.y + 1.55;
        damage(room, hit, pr.dmg, attacker, { headshot, element: pr.element });
      }
      if (pr.chain > 0) chainDamage(room, pr, hit, attacker);
      if (pr.teleport && attacker) teleportOwner(room, attacker, pr.x, pr.y, pr.z, pr.color);
      dead = true;
    } else if (pr.y <= 0.12) {
      const attacker = room.players.get(pr.owner) || null;
      if (pr.splash > 0) explodeAt(room, pr.x, 0.2, pr.z, pr.splash, attacker, pr.dmg);
      if (pr.teleport && attacker) teleportOwner(room, attacker, pr.x, 0.2, pr.z, pr.color);
      dead = true;
    } else if (pr.ttl <= 0 || Math.abs(pr.x) > radius2 || Math.abs(pr.z) > radius2) {
      dead = true;
    }

    if (!dead) keep.push(pr);
  }
  room.projectiles = keep;
}

// Evcil hayvan/yoldaş: sahibinin etrafında dönmez. Düşman (bot ya da rakip
// oyuncu) yakınsa doğrudan üstüne yürür; menzile girince ısırır ya da ateş eder.
// Düşman yokken sahibinin yanındaki sabit yuvasında bekler.
const PET_ENGAGE = 26; // m: bu mesafedeki düşmana dalar
const PET_MAX = 4; // oyuncu başına en fazla evcil hayvan

function tickCompanions(room, dt, now) {
  for (const p of room.players.values()) {
    if (!p.alive || !p.pets || !p.pets.length) continue;
    // Her hayvan kendi hedefini seçer; aynı anda 4 taneye kadar dalabilirler.
    for (const c of p.pets) {
    const spec = c.spec;
    const stats = spec.stats || {};
    const melee = !stats.ranged;
    const reach = melee ? 2.0 : Math.min(20, stats.range || 18);

    // En yakın düşman. Takım arkadaşına ve kendine saldırmaz.
    let target = null;
    let targetD = Infinity;
    for (const other of room.players.values()) {
      if (!other.alive || other.id === p.id) continue;
      if (p.team && other.team === p.team) continue;
      const d = Math.hypot(other.pos.x - c.x, other.pos.z - c.z);
      if (d < targetD) {
        targetD = d;
        target = other;
      }
    }

    const engaged = !!target && targetD <= PET_ENGAGE;
    let tx;
    let tz;
    let ty;
    let speed;
    if (engaged) {
      // Düşmanın üstüne yürü; menzil kadar yaklaşıp dur.
      const d = Math.max(0.001, targetD);
      const ux = (target.pos.x - c.x) / d;
      const uz = (target.pos.z - c.z) / d;
      const stop = reach * 0.72;
      tx = target.pos.x - ux * stop;
      tz = target.pos.z - uz * stop;
      ty = target.pos.y + 1.1;
      speed = Math.max(6.5, (stats.spd || 4) * 1.9);
    } else {
      // Düşman yok: sahibinin yanında sabit yuvada bekler (dönmez).
      tx = p.pos.x + Math.cos(c.side) * 2.1;
      tz = p.pos.z + Math.sin(c.side) * 2.1;
      ty = p.pos.y + 1.3;
      speed = Math.max(7, (stats.spd || 4) * 2.1);
    }

    const dx = tx - c.x;
    const dz = tz - c.z;
    const dd = Math.hypot(dx, dz);
    if (dd > 0.02) {
      const step = Math.min(dd, speed * dt);
      c.x += (dx / dd) * step;
      c.z += (dz / dd) * step;
    }
    c.y += (ty - c.y) * Math.min(1, dt * 7);

    if (!engaged) continue;
    const cooldown = Math.max(220, (stats.cooldown || 0.9) * 1000);
    if (now - (c.lastFire || 0) < cooldown) continue;
    if (melee) {
      if (targetD > reach + 0.9) continue;
      c.lastFire = now;
      const dmg = stats.damage || stats.melee || 20;
      damage(room, target, dmg, p, { element: elementOf(spec) });
      emit(room, { kind: 'petHit', id: p.id, x: c.x, y: c.y, z: c.z, target: target.id, dmg: Math.round(dmg) });
    } else if (targetD <= reach) {
      c.lastFire = now;
      spawnProjectile(room, p, { x: c.x, y: c.y, z: c.z },
        { x: target.pos.x - c.x, y: target.pos.y + 1 - c.y, z: target.pos.z - c.z },
        spec, { fromCompanion: true, ttl: 2.6 });
      emit(room, { kind: 'petFire', id: p.id, x: c.x, y: c.y, z: c.z });
    }
    }
  }
}

function tick(room, dt) {
  const now = Date.now();
  const mode = GAME_MODES[room.mode] || GAME_MODES.classic;
  const players = [...room.players.values()];
  const map = mapById(room.mapId);
  const bombRadius = 12;

  if (room.phase === 'playing') {
    updateBots(room, dt, now);
    // --- Yönetmen (21): dalga tablosu, destek paketi ve nefes alma ---
    if (room.features?.director !== false && room.director) {
      const d = room.director;
      const total = Math.max(1000, mode.roundSeconds * 1000);
      const ratio = 1 - Math.max(0, room.endsAt - now) / total;
      const wave = waveAt(ratio);
      if (wave.id !== d.wave) {
        d.wave = wave.id;
        emit(room, waveAnnouncement(wave));
        broadcast(room, { t: 'director', wave: { id: wave.id, name: wave.name, note: wave.note, yieldMul: wave.yieldMul } });
      }
      if (!d.nextSupplyAt) d.nextSupplyAt = now + wave.supplyEvery * 1000;
      if (now >= d.nextSupplyAt) {
        d.nextSupplyAt = now + wave.supplyEvery * 1000;
        const [spot] = supplySpots(mapById(room.mapId), 1);
        const crate = {
          id: nextEntityId++, x: spot.x, z: spot.z, amount: DIRECTOR.supply.cubes,
          active: true, backAt: 0, drop: true
        };
        room.cubes.push(crate);
        broadcast(room, {
          t: 'supplyDrop',
          cubes: [{ id: crate.id, x: round2(crate.x), z: round2(crate.z), amount: crate.amount }],
          wave: wave.name
        });
        emit(room, { kind: 'announce', text: `YÖNETMEN · destek paketi düştü (${crate.amount} küp, ${wave.name})` });
      }
      for (const p of players) {
        if (!breatheReady(p, now)) continue;
        const eff = breathEffect(p, wave);
        p.hp = Math.min(100, p.hp + eff.heal);
        p.cubes = Math.min(MAX_CUBES, p.cubes + eff.cubes);
        p.lastBreath = now;
        send(p.ws, { t: 'cubes', cubes: p.cubes, amount: eff.cubes });
        send(p.ws, { t: 'breath', heal: eff.heal, cubes: eff.cubes });
        emit(room, { kind: 'heal', id: p.id, x: p.pos.x, y: p.pos.y + 1, z: p.pos.z });
        emit(room, { kind: 'announce', text: 'YÖNETMEN · nefes paketi: can ve küp' });
      }
    }

    // --- V2.2 canlı dünya (7, 8, 10, 11, 12) ---
    const depthAt = (i, j) => room.ground.get(groundKey(i, j)) ?? GROUND.layers;
    if (room.features?.liquids !== false && room.liquids && now >= (room.liquidAt || 0)) {
      room.liquidAt = now + 650;
      const step = stepLiquids(room.liquids, depthAt);
      if (step.changed.length || step.removed.length) room.simDirty = true;
      for (const p of players) {
        if (!p.alive) continue;
        const hit = liquidAtPoint(room.liquids, p.pos.x, p.pos.z);
        if (hit?.kind === 'lava') {
          const res = damage(room, p, LIQUID.lava.dps * 0.65, null, { element: 'ateş' });
          if (res?.dmg) emit(room, { kind: 'liquidBurn', id: p.id, x: p.pos.x, y: p.pos.y + 1, z: p.pos.z });
        }
      }
    }

    // 11 · portallar: bağlı çiftin içinde duran oyuncuyu karşı tarafa at.
    if (room.features?.portals !== false && room.portals?.length) {
      for (const p of players) {
        if (!p.alive || now < (p.portalCd || 0)) continue;
        const here = portalAt(room.portals, p.pos.x, p.pos.z, p.id);
        if (!here) continue;
        const dest = portalTarget(room.portals, here);
        if (!dest) continue;
        p.pos = { x: dest.x, y: 0, z: dest.z + 2.2 };
        p.portalCd = now + PORTAL.cooldown;
        send(p.ws, { t: 'spawn', pos: [p.pos.x, p.pos.y, p.pos.z] });
        emit(room, { kind: 'portalFx', x: here.x, z: here.z, color: 0xb06bff });
        emit(room, { kind: 'portalFx', x: dest.x, z: dest.z, color: 0x35d0ff });
      }
    }

    if (now >= (room.worldAt || 0)) {
      room.worldAt = now + 250;
      broadcastWorld(room);
    }

    // Atma bomb timer: 20 seconds after 'atma' command
    const bombExpired = players.some((p) => p.atmaActive && now - p.atmaStart >= 20000);
    if (bombExpired) {
      // Process all atma bombs in one pass
      for (const p of players) {
        if (!p.atmaActive) continue;
        if (now - p.atmaStart < 20000) continue;
        // Nuclear bomb drops at player position
        emit(room, { kind: 'boom', x: p.pos.x, y: p.pos.y, z: p.pos.z, radius: bombRadius, color: 0xff0000 });
        // Reset atma state
        p.atmaActive = false;
        // All players take damage from bomb, but those in shelter survive
        for (const q of players) {
          const dist = Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z);
          if (dist <= bombRadius) {
            // Check if player is in shelter (low y position, under ground)
            const isInShelter = q.pos.y < 1 && q.hp > 0;
            if (isInShelter) {
              // Shelter survivor - no damage
              q.hp = Math.max(0, q.hp - 0);
            } else {
              // Killed by bomb
              q.hp = 0;
              q.alive = false;
            }
          }
        }
        emit(room, { kind: 'playerState', id: p.id, alive: p.alive, hp: p.hp });
        for (const q of players) {
          emit(room, { kind: 'playerState', id: q.id, alive: q.alive, hp: q.hp });
        }
      }
      // Patlama sonrası tick devam eder: durum yayını aksamasın.
    }

    // Sumo wrestler AI logic - optimized with early exit
    if (room.sumoEntities && room.sumoEntities.length > 0) {
      for (const sumo of room.sumoEntities) {
        if (!sumo.alive) continue;

        const target = room.players.get(sumo.targetId);
        if (!target || !target.alive) {
          room.sumoEntities = room.sumoEntities.filter(s => s.id !== sumo.id);
          emit(room, { kind: 'announce', text: 'Sumo güreşçisi hedefini bulamıyor.' });
          continue;
        }

        const dist = Math.hypot(sumo.pos.x - target.pos.x, sumo.pos.z - target.pos.z);

        // Phase 1: Walk toward target
        if (dist > 4) {
          const dirX = target.pos.x - sumo.pos.x;
          const dirZ = target.pos.z - sumo.pos.z;
          const len = Math.hypot(dirX, dirZ) || 1;
          sumo.pos.x += (dirX / len) * 3 * dt;
          sumo.pos.z += (dirZ / len) * 3 * dt;
          sumo.grabTimer = 0;
          sumo.throwTimer = 0;
          emit(room, { kind: 'spawnSumo', id: sumo.id, x: sumo.pos.x, z: sumo.pos.z, target: target.name });
        }
        // Phase 2: Grab when close
        else if (dist > 1.5 && sumo.grabTimer < 2000) {
          sumo.grabTimer += dt;
          emit(room, { kind: 'announce', text: `${target.name} sumo tarafından tutuluyor!` });
        }
        // Phase 3: Throw when grab timer done
        else if (dist > 1.5 && sumo.grabTimer >= 2000) {
          const throwDirX = sumo.pos.x - target.pos.x;
          const throwDirZ = sumo.pos.z - target.pos.z;
          target.vx = (throwDirX / dist) * 8;
          target.vz = (throwDirZ / dist) * 8;
          target.vy = 5;
          sumo.throwTimer = 0;
          emit(room, { kind: 'announce', text: `${target.name} sumo tarafından fırlatıldı!` });
        }
        // Phase 4: Sit on player when very close
        else if (dist <= 1.5 && sumo.throwTimer < 3000) {
          sumo.throwTimer += dt;
          target.vx = (target.vx || 0) * 0.98;
          target.vz = (target.vz || 0) * 0.98;
          if (target.hp > 10) target.hp -= 0.1 * dt;
          emit(room, { kind: 'announce', text: 'Sumo güreşçisi üzerinedey!' });
        }
        // Phase 5: After sitting, target gets up
        else if (sumo.throwTimer >= 3000) {
          sumo.alive = false;
          room.sumoEntities = room.sumoEntities.filter(s => s.id !== sumo.id);
          emit(room, { kind: 'announce', text: 'Sumo güreşçisi vazgeçti ve kayboldu.' });
        }
      }
    }

    for (const p of players) {
      if (!p.alive && now >= p.respawnAt) {
        const map = mapById(room.mapId);
        const sp = respawnPoint(map, [...players], p.id);
        p.pos = { x: sp.x, y: 0, z: sp.z };
        p.hp = p.isBot ? 60 : 100;
        p.alive = true;
        p.lastDamage = now;
        p.invulnUntil = now + 1500; // kısa dokunulmazlık
        p.spawnGuardUntil = now + 5000; // botlar 5 sn hedef almaz
        // Hayvanlar ölümde kaybolmaz; sahibiyle birlikte yeni noktada belirir.
        for (const pet of p.pets || []) {
          const a = Math.random() * Math.PI * 2;
          const orbit = pet.orbit || 5;
          pet.side = a;
          pet.x = p.pos.x + Math.cos(a) * orbit;
          pet.z = p.pos.z + Math.sin(a) * orbit;
          pet.y = 1.3;
        }
        emit(room, { kind: 'respawn', id: p.id, x: sp.x, z: sp.z });
        send(p.ws, { t: 'spawn', pos: [sp.x, 0, sp.z], guard: 5 });
      }
      if (p.alive && now - p.lastDamage > 7000 && p.hp < 100) {
        p.hp = Math.min(100, p.hp + 5 * dt);
      }
      // Yoldaşlar sahibinin etrafında yavaşça döner; önünü kapatmaz, uzakta kalır.
      if (p.alive && p.pets?.length) {
        for (const pet of p.pets) {
          pet.side = (pet.side || 0) + dt * 0.22;
          const radius = pet.orbit || 5;
          const tx = p.pos.x + Math.cos(pet.side) * radius;
          const tz = p.pos.z + Math.sin(pet.side) * radius;
          const k = Math.min(1, dt * 2.4);
          pet.x += (tx - pet.x) * k;
          pet.z += (tz - pet.z) * k;
          pet.y = p.pos.y + 1.3;
        }
      }

      // --- Faz 4: yapay zeka yönetmen (gerilim ölçüsü, 21) ---
      if (p.alive && room.features?.director !== false) {
        const struggling = p.hp < 45 || (p.deaths >= 3 && p.kills < 2);
        const target = struggling ? 1 : 0;
        p.tension = Math.max(0, Math.min(1, (p.tension || 0) + (target - (p.tension || 0)) * dt * 0.25));
        // Bunalan oyuncuya nefes: yavaş iyileşme + hasar yumuşatma (damage içinde).
        if (p.tension > 0.6) p.hp = Math.min(100, p.hp + 1.4 * dt);
      }
      if (p.building) {
        const b = p.building;
        // Eksik küp varsa ve oyuncunun çantasında küp biriktiyse otomatik tamamla
        if (b.need > 0 && p.cubes > 0) {
          const take = Math.min(b.need, p.cubes);
          p.cubes -= take;
          b.paid += take;
          b.need -= take;
          b.target = b.paid / b.cost;
          send(p.ws, { t: 'cubes', cubes: p.cubes });
          if (b.need === 0) {
            emit(room, { kind: 'buildResume', id: p.id, name: p.name, label: b.spec.label });
          }
        }
        // İlerleme sadece ödenmiş kısım kadar ilerler: yarım küple yarısı yapılır
        b.progress = Math.min(b.target, b.progress + dt / b.duration);
        if (b.progress >= 1) {
          const item = b.spec;
          p.building = null;
          if (item.behavior === 'companion') {
            // Hayvan/yoldaş silah slotuna girmez: ayrı evcil hayvan yuvası (en fazla 4).
            p.pets = p.pets || [];
            const side = Math.random() * Math.PI * 2;
            // Büyük yoldaşlar (trex, ejderha, dev) oyuncunun önünü kapatmasın:
            // görüş alanının dışında, boyuta göre 4.5–6 m uzakta dönerler.
            const bulk = Math.min(2.5, ((item.stats?.hp || 0) / 400));
            const orbit = 4.2 + bulk + Math.random() * 0.8;
            p.pets.push({ spec: item, x: p.pos.x + Math.cos(side) * orbit, y: p.pos.y + 1.2, z: p.pos.z + Math.sin(side) * orbit, side, orbit, lastFire: 0 });
            emit(room, { kind: 'petJoin', id: p.id, name: p.name, label: item.label });
          } else {
            // Slot sirasi korunur: 1. slot hep ilk silah kalir, dolunca yeni uretim reddedilir
            p.items.push(item);
            p.active = p.items.length - 1;
          }
          emit(room, { kind: 'craft', id: p.id, name: p.name, item: { label: item.label, palette: item.palette, behavior: item.behavior, model: item.model || null } });
        }
      }
    }

    for (const cube of room.cubes) {
      // Handle explosion-scattered cube velocity
      if (cube.vx !== undefined && cube.vz !== undefined) {
        const velocityDampening = 0.98; // Natural slowdown
        cube.x += cube.vx * dt;
        cube.z += cube.vz * dt;
        cube.vx *= velocityDampening;
        cube.vz *= velocityDampening;
        // Stop when velocity is very small
        if (Math.hypot(cube.vx, cube.vz) < 0.01) {
          cube.vx = undefined;
          cube.vz = undefined;
        }
      }
      if (!cube.active && now >= cube.backAt) {
        cube.active = true;
        emit(room, { kind: 'cubeBack', id: cube.id });
      }
    }

    // Battle Royale: güvenli alan daralır, dışındaki oyuncular saniyede 9 hasar alır
    if (room.zone && now >= room.zone.shrinkAt) {
      const remain = Math.max(1, (room.endsAt - now) / 1000);
      const step = (room.zone.r - room.zone.minR) / remain;
      room.zone.r = Math.max(room.zone.minR, room.zone.r - step * dt);
    }
    if (room.zone) {
      for (const p of room.players.values()) {
        if (!p.alive) continue;
        const d = Math.hypot(p.pos.x - room.zone.x, p.pos.z - room.zone.z);
        if (d > room.zone.r && now >= (p.zoneTick || 0)) {
          p.zoneTick = now + 1000;
          damage(room, p, room.zone.dps, null);
        }
      }
    }

    tickProjectiles(room, dt);
    tickCompanions(room, dt, now);

    if (now >= room.endsAt) {
      endRound(room);
    } else if (mode.scoreLimit && (room.teamScore.A >= mode.scoreLimit || room.teamScore.B >= mode.scoreLimit)) {
      endRound(room);
    } else if (mode.respawn === false && room.players.size >= 2) {
      const aliveCount = [...room.players.values()].filter((p) => p.alive).length;
      if (aliveCount <= 1) endRound(room);
    }
  }

  if (room.phase === 'ended' && now - room.endedAt > 8000) {
    backToLobby(room);
  }

  if (room.phase === 'playing' || room.phase === 'ended') {
    const now2 = Date.now();
    broadcast(room, {
      t: 'state',
      phase: room.phase,
      timeLeft: Math.max(0, Math.round((room.endsAt - now2) / 1000)),
      modeId: room.mode,
      respawn: mode.respawn !== false,
      teamScore: room.teamScore,
      director: room.features?.director !== false && room.director
        ? {
            wave: room.director.wave,
            name: waveAt(1 - Math.max(0, room.endsAt - now2) / Math.max(1000, mode.roundSeconds * 1000)).name,
            nextSupplyIn: Math.max(0, Math.round((room.director.nextSupplyAt - now2) / 1000))
          }
        : null,
      zone: room.zone
        ? { x: round2(room.zone.x), z: round2(room.zone.z), r: round2(room.zone.r), shrinking: now2 >= room.zone.shrinkAt }
        : null,
      players: [...room.players.values()].map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        team: p.team || null,
        pos: [round2(p.pos.x), round2(p.pos.y), round2(p.pos.z)],
        yaw: round2(p.yaw),
        speed: round2(p.speed),
        hp: Math.round(p.hp),
        cubes: p.cubes,
        alive: p.alive,
        building: p.building ? {
          label: p.building.spec.label,
          progress: round2(p.building.progress),
          paid: p.building.paid,
          cost: p.building.cost,
          need: p.building.need,
          percent: Math.round((p.building.paid / p.building.cost) * 100),
          waiting: p.building.need > 0 && p.building.progress >= p.building.target
        } : null,
        invuln: p.invulnUntil > Date.now(),
        streak: p.streak || 0,
        items: p.items.map((i) => ({
          id: i.id,
          label: i.label,
          color: i.palette[0],
          glow: i.palette[1],
          behavior: i.behavior,
          category: i.category,
          model: i.model || null
        })),
        active: p.active,
        pets: !p.alive ? [] : (p.pets || []).map((pet) => ({
          x: round2(pet.x), y: round2(pet.y), z: round2(pet.z),
          color: pet.spec.palette[0], glow: pet.spec.palette[1],
          label: pet.spec.label, model: pet.spec.model || null, parts: Array.isArray(pet.spec.parts) ? pet.spec.parts : null
        })),
        kills: p.kills,
        deaths: p.deaths,
        element: p.element || 'fiziksel',
        tension: round2(p.tension || 0)
      })),
      projectiles: room.projectiles.map((pr) => ({
        id: pr.id,
        pos: [round2(pr.x), round2(pr.y), round2(pr.z)],
        kind: pr.kind,
        shape: pr.shape || pr.kind,
        size: pr.size || 1,
        vel: [round2(pr.vx), round2(pr.vy), round2(pr.vz)],
        color: pr.color,
        ammo: pr.ammo || null
      }))
    });
  }
}

const round2 = (v) => Math.round(v * 100) / 100;

// ---------------------------------------------------------------- mesajlar
async function handleMessage(room, player, msg) {
  switch (msg.t) {
    case 'motion': {
      const p = msg.pos;
      if (!Array.isArray(p) || p.length < 3) return;
      const lim = (mapById(room.mapId).radius || 150) - 1.5;
      player.pos.x = clamp(num(p[0]), -lim, lim);
      // Zemin kazılınca oyuncu çukura inebilsin: alt sınır -2.2
      player.pos.y = clamp(num(p[1]), -2.2, 40);
      player.pos.z = clamp(num(p[2]), -lim, lim);
      player.yaw = num(msg.yaw);
      player.speed = clamp(num(msg.speed), 0, 20);
      return;
    }

    // Küp yerleştirme: kazılmış bir karo katmanını 1 küp karşılığında geri örer.
    // Eski sürümde hücre 2 m varsayımıyla yanlış hesaplanıyordu; artık karo
    // ölçüsü GROUND.tile (5 m) ve istemci de `place` gönderiyor. `placeCube`
    // eski istemciler için takma ad olarak kabul edilir.
    case 'place':
    case 'placeCube': {
      if (room.phase !== 'playing' || !player.alive) return;
      const pos = msg.pos;
      if (!pos || pos.length < 3) return;
      const map = mapById(room.mapId);
      const lim = (map.radius || 150) - 1;
      const x = clamp(num(pos[0]), -lim, lim);
      const z = clamp(num(pos[2]), -lim, lim);
      const cellI = Math.round(x / GROUND.tile);
      const cellJ = Math.round(z / GROUND.tile);
      const cell = groundCell(map, cellI, cellJ);
      if (!cell) {
        send(player.ws, { t: 'notice', text: 'Burada zemin yok — arenanın içine nişan al.' });
        return;
      }
      if (Math.hypot(cell.x - player.pos.x, cell.z - player.pos.z) > 7) {
        send(player.ws, { t: 'notice', text: 'Çok uzak — karo 7 m içinde olmalı.' });
        return;
      }
      const key = groundKey(cellI, cellJ);
      const depth = room.ground.get(key) ?? GROUND.layers;
      if (depth >= GROUND.layers) {
        send(player.ws, { t: 'notice', text: 'Bu karo zaten dolu. Önce kaz, sonra ör.' });
        return;
      }
      if (player.cubes < 1) {
        send(player.ws, { t: 'notice', text: 'Küpün yok — önce zemini kaz.' });
        return;
      }
      player.cubes -= 1;
      const next = depth + 1;
      room.ground.set(key, next);
      // Geri örülen katman tamdır: alt küp sayacı da sıfırlanır.
      (room.groundPieces || (room.groundPieces = new Map())).set(key, GROUND.subs);
      send(player.ws, { t: 'cubes', cubes: player.cubes, amount: -1 });
      emit(room, { kind: 'groundPlaced', i: cellI, j: cellJ, remaining: next, by: player.id, x: cell.x, z: cell.z });
      return;
    }

    case 'mine': {
      if (room.phase !== 'playing' || !player.alive) return;
      const map = mapById(room.mapId);
      const cell = groundCell(map, Math.round(num(msg.i, 9999)), Math.round(num(msg.j, 9999)));
      if (!cell) return;
      if (Math.hypot(cell.x - player.pos.x, cell.z - player.pos.z) > 7.5) return;
      const now = Date.now();
      if (now - (player.lastMine || 0) < 100) return;
      const key = groundKey(cell.i, cell.j);
      const depth = room.ground.get(key) ?? GROUND.layers;
      if (depth <= 0) return;
      player.lastMine = now;
      const layer = GROUND.layers - depth;
      // Her kazma 1-10 küp verir; kazılan her "küp" ayrı ayrı uçarak gelir.
      let gain = 1 + Math.floor(Math.random() * 10);
      // Yönetmen (21): zorlanan oyuncuya ek küp şansı.
      if ((player.tension || 0) > 0.6) gain = Math.round(gain * 1.25);
      // Dalga tablosu küp verimini belirler (ısınma cömert, final cimri).
      if (room.features?.director !== false && room.director) {
        const total = (GAME_MODES[room.mode] || GAME_MODES.classic).roundSeconds * 1000;
        const ratio = 1 - Math.max(0, room.endsAt - now) / total;
        gain = Math.max(1, Math.round(gain * waveAt(ratio).yieldMul));
      }
      gain = Math.max(1, Math.min(10, gain));
      // Karo görsel olarak 6×6 kalır ama tek tek küpler kazılır: her vuruş
      // karonun bir alt küpünü alır, 36 alt küp bitince katman çöker.
      const pieces = room.groundPieces || (room.groundPieces = new Map());
      const total = GROUND.subs || 36;
      const left = Math.max(0, (pieces.get(key) ?? total) - 1);
      let next = depth;
      if (left === 0) {
        next = depth - 1;
        room.ground.set(key, next);
        if (next > 0) pieces.set(key, total);
        else pieces.delete(key);
      } else {
        pieces.set(key, left);
      }
      player.cubes = Math.min(MAX_CUBES, player.cubes + gain);
      player.stats.mined = (player.stats.mined || 0) + gain;
      emit(room, {
        kind: 'groundMined',
        i: cell.i, j: cell.j, layer, depth: next, left, total, gain,
        by: player.id, x: cell.x, z: cell.z
      });
      send(player.ws, { t: 'cubes', cubes: player.cubes, amount: gain });
      return;
    }

    case 'collect': {
      if (room.phase !== 'playing' || !player.alive) return;
      const cube = room.cubes.find((c) => c.id === Number(msg.id));
      if (!cube || !cube.active) return;
      // Auto-collect if very close (within 2 units, no press needed)
      const veryClose = dist2(player.pos, cube) < 1;
      if (veryClose) {
        // Auto-collect: take all available immediately
        const room_ = MAX_CUBES - player.cubes;
        const amount = Math.min(cube.amount, room_);
        player.cubes += amount;
        cube.active = false;
        cube.backAt = cube.drop ? Infinity : Date.now() + CUBE_RESPAWN_MS + Math.random() * 4000;
        emit(room, { kind: 'cubeTaken', id: cube.id, by: player.id, amount });
        send(player.ws, { t: 'cubes', cubes: player.cubes, amount });
        return;
      }
      // Mıknatıs iksiri toplama menzilini genişletir (tüccar Nova).
      const reach = (player.magnetUntil || 0) > Date.now() ? 9 : 4;
      if (dist2(player.pos, cube) > reach) return;
      const room_ = MAX_CUBES - player.cubes;
      if (room_ <= 0) {
        send(player.ws, { t: 'notice', text: 'Küp çantan dolu (300). Önce bir şey inşa et.' });
        return;
      }
      // Hold to extend: if holding, collect progressively
      // Default single press: take min amount, holding speeds up
      const isHolding = msg.isHolding === true;
      // When holding: take smaller amounts over time (300 in 10 seconds = 30/sec)
      // When pressing: take full amount once
      let amount;
      const doubleCubes = player.powers && player.powers.doubleCubes ? 2 : 1;
      // When holding: take 30 cubes per second doubled if power-up active, capped by what's available
      if (isHolding) {
        const holdRate = 30 * doubleCubes; // cubes per second
        const dt = (Date.now() - (player.lastCollectHold || 0)) / 1000;
        amount = Math.min(cube.amount, room_, Math.ceil(holdRate * dt));
        player.lastCollectHold = Date.now();
      } else {
        // Single press: take the full amount of this cube batch
        amount = Math.min(cube.amount, room_);
        player.lastCollectHold = 0; // Reset hold timer
      }
      player.cubes += amount;
      cube.active = false;
      cube.backAt = cube.drop ? Infinity : Date.now() + CUBE_RESPAWN_MS + Math.random() * 4000;
      emit(room, { kind: 'cubeTaken', id: cube.id, by: player.id, amount });
      send(player.ws, { t: 'cubes', cubes: player.cubes, amount });
      return;
    }

    case 'craft': {
      if (room.phase !== 'playing') return;
      if (!player.alive) {
        send(player.ws, { t: 'craftResult', ok: false, reason: 'dead' });
        return;
      }
      // Raw text tam olarak geçir - herhangi trim/sil/censorship yok
      let text = String(msg.text || '');
      // Sadece boş satırı kontrol, trim yapma
      if (!text || text.replace(/\s/g, '').length === 0) return;
      // CubeMind güvenlik süzgeci (30): zararlı istek üretilmez.
      if (room.features?.safety !== false) {
        const verdict = checkPrompt(text);
        if (!verdict.ok) {
          send(player.ws, {
            t: 'craftResult', ok: false, reason: 'unsafe',
            message: SAFETY_MESSAGES[verdict.reason] || SAFETY_MESSAGES.hate
          });
          return;
        }
      }
      const now = Date.now();
      if (now - player.lastCraft < 350) return;
      if (player.building) {
        const b = player.building;
        // Yarım kalan inşa varsa ÜRET'e tekrar basmak küp ekler (inşa beklemeden ilerler)
        if (b.need > 0 && player.cubes > 0) {
          const take = Math.min(b.need, player.cubes);
          player.cubes -= take;
          b.paid += take;
          b.need -= take;
          b.target = b.paid / b.cost;
          send(player.ws, {
            t: 'craftResult', ok: true, partial: b.need > 0, spec: b.spec, cubes: player.cubes,
            cost: b.cost, paid: b.paid, need: b.need, percent: Math.round((b.paid / b.cost) * 100)
          });
          if (b.need === 0) emit(room, { kind: 'buildResume', id: player.id, name: player.name, label: b.spec.label });
        } else {
          send(player.ws, { t: 'craftResult', ok: false, reason: 'busy', spec: b.spec });
        }
        return;
      }
      // CubeMind v2 (AI'sız yerel): canlı üretim hattı.
      const cm = createCubeMind({ aiJson: null });
      const cmResult = await cm.design(text);
      const spec = cmResult.game;
      // Hayvan/yoldaş silah slotu doldurmaz; 4 silah dolu olsa da üretilebilir.
      if (spec.behavior !== 'companion' && player.items.length + (player.building ? 1 : 0) >= 4) {
        send(player.ws, { t: 'craftResult', ok: false, reason: 'full', spec });
        return;
      }
      // En fazla 4 evcil hayvan: yuvada yer yoksa üretim reddedilir.
      if (spec.behavior === 'companion' && (player.pets?.length || 0) >= PET_MAX) {
        send(player.ws, { t: 'craftResult', ok: false, reason: 'pets', spec });
        return;
      }
      // KISMI ÜRETİM: elindeki küp yetmezse "olmuyor" denmez.
      // Elindeki tüm küple inşaya başlanır, ilerleme yüzdesi gösterilir,
      // kazıp küp buldukça inşa kaldığı yerden tamamlanır.
      const paid = Math.min(player.cubes, spec.cost);
      if (paid <= 0) {
        send(player.ws, {
          t: 'craftResult', ok: false, reason: 'cubes', spec,
          missing: spec.cost, cost: spec.cost, paid: 0, percent: 0
        });
        return;
      }
      player.cubes -= paid;
      player.stats.crafted = (player.stats.crafted || 0) + 1;
      const need = spec.cost - paid;
      player.building = {
        spec,
        duration: spec.duration,
        progress: 0,
        target: paid / spec.cost,
        paid,
        cost: spec.cost,
        need
      };
      player.lastCraft = Date.now();
      send(player.ws, {
        t: 'craftResult',
        ok: true,
        partial: need > 0,
        spec,
        cubes: player.cubes,
        cost: spec.cost,
        paid,
        need,
        percent: Math.round((paid / spec.cost) * 100)
      });
      emit(room, {
        kind: 'buildStart', id: player.id, name: player.name, label: spec.label,
        cost: spec.cost, paid, need, color: spec.palette[1]
      });
      return;
    }

    case 'fire': {
      if (room.phase !== 'playing' || !player.alive) return;
      const spec = player.items[player.active];
      if (!spec) return;
      const now = Date.now();
      const cd = (spec.stats.cooldown || 0.5) * 1000;
      if (now - (player.cool[spec.id] || 0) < cd) return;
      player.cool[spec.id] = now;
      player.stats.shots = (player.stats.shots || 0) + 1;

      const dir = msg.dir || {};
      const d = { x: num(dir.x), y: clamp(num(dir.y), -1, 1), z: num(dir.z) };
      const origin = {
        x: player.pos.x,
        y: player.pos.y + 1.15,
        z: player.pos.z
      };

      if (spec.behavior === 'support') {
        player.hp = Math.min(100, player.hp + (spec.stats.selfHeal || 40));
        emit(room, { kind: 'heal', id: player.id, x: player.pos.x, y: player.pos.y + 1, z: player.pos.z });
        return;
      }

      if (spec.behavior === 'defense') {
        player.shieldUntil = Date.now() + 6000;
        emit(room, { kind: 'shield', id: player.id, x: player.pos.x, y: player.pos.y + 1, z: player.pos.z, color: spec.palette[1] });
        return;
      }

      if (spec.behavior === 'melee') {
        const len = Math.hypot(d.x, d.z) || 1;
        const nx = d.x / len;
        const nz = d.z / len;
        emit(room, { kind: 'melee', x: player.pos.x, y: player.pos.y + 1, z: player.pos.z, color: spec.palette[1],
          dx: nx, dz: nz, by: player.id });
        for (const other of room.players.values()) {
          if (!other.alive || other.id === player.id) continue;
          const dx = other.pos.x - player.pos.x;
          const dz = other.pos.z - player.pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 3.4) continue;
          const dot = (dx / (dist || 1)) * nx + (dz / (dist || 1)) * nz;
          if (dot < 0.25) continue;
          const base = spec.stats.melee || spec.stats.damage;
          damage(room, other, base, player, { element: elementOf(spec) });
        }
        return;
      }

      // Pompalı: tek basışta 5 saçma (yayılmış) atar.
      if (spec.category === 'shotgun') {
        const a0 = Math.atan2(d.x, d.z);
        for (let i = -2; i <= 2; i++) {
          const a = a0 + i * 0.055;
          spawnProjectile(room, player, origin, { x: Math.sin(a), y: d.y * 0.6, z: Math.cos(a) }, spec, { ttl: 1.6 });
        }
        return;
      }

      // Tek kullanımlık: mermi 3'lü seri atış yapar, iksir iyileştirir; sonra tükenir.
      if (spec.behavior === 'consumable') {
        if (spec.effect === 'burst') {
          const a0 = Math.atan2(d.x, d.z);
          for (let i = -1; i <= 1; i++) {
            const a = a0 + i * 0.1;
            spawnProjectile(room, player, origin, { x: Math.sin(a), y: d.y, z: Math.cos(a) }, spec, { ttl: 2.2 });
          }
        } else {
          player.hp = Math.min(100, player.hp + (spec.stats.selfHeal || 45));
          emit(room, { kind: 'heal', id: player.id, x: player.pos.x, y: player.pos.y + 1, z: player.pos.z });
        }
        const idx = player.items.indexOf(spec);
        if (idx >= 0) player.items.splice(idx, 1);
        player.active = Math.max(0, Math.min(player.items.length - 1, idx > 0 ? idx - 1 : 0));
        return;
      }

      if (!Math.hypot(d.x, d.z)) return;
      spawnProjectile(room, player, origin, d, spec);
      return;
    }

    // ------------------------------------------------ özellik anahtarları (host)
    case 'setFeature': {
      if (player.id !== room.hostId) return;
      const key = String(msg.key || '');
      if (!Object.prototype.hasOwnProperty.call(room.features, key)) return;
      room.features[key] = !!msg.on;
      syncRoom(room);
      return;
    }

    // 11 · portal kur (25 küp); ikincisi birincisine bağlanır.
    case 'placePortal': {
      if (room.phase !== 'playing' || !player.alive) return;
      if (room.features?.portals === false) return;
      const res = placePortal(room.portals, player, mapById(room.mapId));
      if (!res.ok) {
        const text = res.reason === 'cubes' ? `Portal için ${PORTAL.cost} küp gerekli.`
          : res.reason === 'max' ? 'En fazla 2 portal kurabilirsin.' : 'Portal için düz zemin gerekli.';
        send(player.ws, { t: 'notice', text });
        return;
      }
      player.portalCd = Date.now() + 1500;
      send(player.ws, { t: 'cubes', cubes: player.cubes, amount: -PORTAL.cost });
      emit(room, { kind: 'portalPlaced', x: res.portal.x, z: res.portal.z, linked: res.linked, by: player.id });
      broadcastWorld(room);
      return;
    }

    case 'switch': {
      const idx = Math.floor(num(msg.index, 0));
      if (idx >= 0 && idx < player.items.length) {
        player.active = idx;
        send(player.ws, { t: 'active', index: idx });
      }
      return;
    }

    case 'selectMode': {
      if (player.id !== room.hostId || room.phase !== 'lobby') return;
      const modeId = String(msg.mode || 'classic');
      if (!GAME_MODES[modeId]) return;
      room.mode = modeId;
      room.timeLeft = GAME_MODES[modeId].roundSeconds;
      room.teamScore = { A: 0, B: 0 };
      syncRoom(room);
      emit(room, { kind: 'announce', text: 'Mod: ' + GAME_MODES[modeId].name });
      return;
    }

    case 'ping': {
      send(player.ws, { t: 'ping', t0: msg.t0 || 0 });
      return;
    }

    case 'selectMap': {
      if (player.id !== room.hostId || room.phase !== 'lobby') return;
      const map = MAPS.find((m) => m.id === msg.mapId);
      if (!map) return;
      room.mapId = map.id;
      syncRoom(room);
      return;
    }

    case 'start': {
      if (player.id !== room.hostId) return;
      // İstemci 'map' mesajını kaçırdıysa (sekme yenileme/gecikme) tekrar gönder:
      // oyuncu lobide takılı kalmasın.
      if (room.phase === 'playing') {
        send(player.ws, { t: 'map', map: publicMap(mapById(room.mapId)), cubes: [] });
        send(player.ws, { t: 'spawn', pos: [player.pos.x, player.pos.y, player.pos.z] });
        syncRoom(room);
        return;
      }
      if (room.phase !== 'lobby') return;
      try {
        startRound(room);
      } catch (err) {
        console.error('startRound hatası:', err);
        room.phase = 'lobby';
        send(player.ws, { t: 'notice', text: 'Maç başlatılamadı, tekrar dene.' });
        syncRoom(room);
      }
      return;
    }

    case 'say': {
      if (!player.alive) return;
      const text = maskChat(String(msg.text || '').trim());
      if (!text) return;
      // 'atma' command: start auto-shoot with nuclear bomb after 20 seconds
      if (text.toLowerCase() === 'atma') {
        player.atmaActive = true;
        player.atmaStart = Date.now();
        emit(room, { kind: 'announce', text: `${player.name} atma komutunu kullandı! 20 saniye sonra bomba inecek!` });
        return;
      }

      // 'ismail' command: summon sumo wrestler that grapples nearest player
      if (text.toLowerCase() === 'ismail') {
        // Mark player as sumo caller
        player.sumoActive = true;
        player.sumoStart = Date.now();
        // Spawn sumo wrestler AI
        spawnSumoWrestler(room, player);
        emit(room, { kind: 'announce', text: `${player.name} sumo güreşcisi çağırdı! En yakın oyuncuya koşuyor...` });
        return;
      }
      emit(room, { kind: 'announce', text: `${player.name} · ${text}` });
      return;
    }

    // Sesli sohbet sinyalleşmesi: SDP ve ICE mesajları hedef oyuncuya iletilir.
    // Sesin kendisi P2P gider; sunucu sadece el sıkışmayı taşır.
    case 'voice-sdp':
    case 'voice-ice': {
      const target = room.players.get(msg.to) || [...room.players.values()].find((p) => p.id !== player.id);
      if (!target || target.id === player.id) return;
      send(target.ws, {
        t: msg.t,
        from: player.id,
        fromName: player.name,
        to: target.id,
        sdp: msg.sdp,
        candidate: msg.candidate,
        kind: msg.kind
      });
      return;
    }

    case 'emote': {
      if (!player.alive) return;
      const text = String(msg.text || '').slice(0, 30).trim();
      if (!text) return;
      emit(room, { kind: 'emote', text: `${player.name} · ${text}` });
      return;
    }

    case 'respawn': {
      if (room.phase !== 'playing' || !player.alive) return;
      player.alive = false;
      player.respawnAt = Date.now() + 5000;
      emit(room, { kind: 'playerState', id: player.id, alive: player.alive, hp: player.hp });
      send(player.ws, { t: 'respawnMessage', text: '5 saniye sonra tekrar doğarsın.' });
      return;
    }

    // Native kabukta ödüllü reklam izleyene küp (5 dakikada bir, sunucu doğrular).
    case 'adReward': {
      const now = Date.now();
      const COOLDOWN = 5 * 60 * 1000;
      const wait = Math.ceil((COOLDOWN - (now - (player.lastAd || 0))) / 1000);
      if (wait > 0) {
        send(player.ws, { t: 'adRewardResult', ok: false, reason: 'cooldown', wait });
        return;
      }
      if (room.phase !== 'playing' || !player.alive) {
        // Menüde izlenen reklam: bir sonraki maçın başına +20 küp olarak eklenir.
        player.lastAd = now;
        player.adBonus = Math.min(60, (player.adBonus || 0) + 20);
        send(player.ws, { t: 'adRewardResult', ok: true, gain: 20, menuBonus: true });
        return;
      }
      player.lastAd = now;
      const gain = Math.max(0, Math.min(20, MAX_CUBES - player.cubes));
      player.cubes += gain;
      player.stats.mined = (player.stats.mined || 0) + gain;
      send(player.ws, { t: 'adRewardResult', ok: true, gain, cubes: player.cubes });
      send(player.ws, { t: 'cubes', cubes: player.cubes, amount: gain });
      return;
    }

    case 'backToLobby': {
      if (player.id !== room.hostId || room.phase !== 'ended') return;
      backToLobby(room);
      return;
    }

    default:
      return;
  }
}

// ---------------------------------------------------------------- yeniden bağlanma
// Telefonda sekme arka plana gidince / wifi bir an düşünce maç kaybolmasın:
// kopan oyuncu 30 sn odada "hayalet" olarak tutulur, aynı jetonla dönerse
// küpleri, silahları ve canıyla aynı yere geri konur.
const RECONNECT_GRACE_MS = 30000;
const reconnectSlots = new Map();

function dropReconnectSlot(token) {
  const slot = reconnectSlots.get(token);
  if (!slot) return;
  reconnectSlots.delete(token);
  const { room } = slot;
  if (rooms.get(room.code) !== room) return;
  const humansLeft = [...room.players.values()].filter((p) => !p.isBot).length;
  if (humansLeft === 0) {
    room.hostId = null;
    if (room.phase !== 'lobby') backToLobby(room);
  }
  if (room.players.size === 0) {
    const dying = room;
    setTimeout(() => {
      if (rooms.get(dying.code) === dying && dying.players.size === 0) rooms.delete(dying.code);
    }, 60000);
  } else {
    syncRoom(room);
  }
}

function clearReconnectSlots(room) {
  for (const [token, slot] of reconnectSlots) {
    if (slot.room !== room) continue;
    clearTimeout(slot.timer);
    reconnectSlots.delete(token);
  }
}

// ---------------------------------------------------------------- bağlantılar
wss.on('connection', (ws) => {
  let room = null;
  let player = null;

  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', async (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!msg || typeof msg.t !== 'string') return;

    // Oda listesi giriş yapmadan da alınabilir (menüdeki "Odalar" ekranı).
    if (msg.t === 'rooms') {
      send(ws, { t: 'rooms', list: joinableRooms() });
      return;
    }

    if (msg.t === 'join') {
      if (player) {
        send(ws, { t: 'errorMsg', text: 'Zaten bir odadasın. Önce çık.' });
        return;
      }
      const name = String(msg.name || 'Oyuncu').replace(/[<>&"]/g, '').slice(0, 14).trim() || 'Oyuncu';
      const color = /^#[0-9a-f]{6}$/i.test(String(msg.color || '')) ? msg.color : '#35d0ff';
      const wanted = String(msg.code || '').toUpperCase().trim();
      const token = /^[A-Za-z0-9_-]{8,64}$/.test(String(msg.token || '')) ? String(msg.token) : null;

      // Aynı jetonla dönen oyuncu: maçına kaldığı yerden devam eder.
      if (token) {
        const slot = reconnectSlots.get(token);
        if (slot && rooms.get(slot.room.code) === slot.room && !slot.room.players.has(slot.player.id)) {
          clearTimeout(slot.timer);
          reconnectSlots.delete(token);
          room = slot.room;
          player = slot.player;
          player.ws = ws;
          player.disconnectedAt = 0;
          room.players.set(player.id, player);
          if (!room.hostId) room.hostId = player.id;
          send(ws, {
            t: 'welcome', id: player.id, code: room.code, hostId: room.hostId, name: player.name,
            color: player.color, features: room.features, midRound: room.phase === 'playing', reconnected: true
          });
          syncRoom(room);
          if (room.phase === 'playing') {
            send(ws, { t: 'map', map: publicMap(mapById(room.mapId)), cubes: [] });
            send(ws, { t: 'spawn', pos: [player.pos.x, player.pos.y, player.pos.z] });
            emit(room, { kind: 'announce', text: `${player.name} yeniden bağlandı` });
          }
          return;
        }
      }

      if (wanted) {
        const found = rooms.get(wanted);
        if (!found) {
          send(ws, { t: 'errorMsg', text: 'Böyle bir oda yok. Kodu kontrol et.' });
          return;
        }
        if (found.players.size >= maxPlayersOf(found)) {
          send(ws, { t: 'errorMsg', text: `Oda dolu (${found.players.size}/${maxPlayersOf(found)}).` });
          return;
        }
        // Boşalmış bir oda maç ortasında kalmışsa lobiye döndür: yeni gelen
        // oyuncu kimsenin başlatamayacağı bir tura düşmesin.
        if (found.players.size === 0 && found.phase !== 'lobby') backToLobby(found);
        room = found;
      } else if (msg.quick) {
        // Hızlı oyna: lobide en kalabalık açık odaya gir, yoksa yeni oda aç.
        const open = [...rooms.values()]
          .filter((r) => {
            if (r.phase !== 'lobby' || r.players.size >= maxPlayersOf(r)) return false;
            // Host'un soketi kapanmışsa oda "HOST BEKLENİYOR"da kilitlenmesin.
            const host = r.hostId ? r.players.get(r.hostId) : null;
            return !host || host.ws.readyState === 1;
          })
          .sort((a, b) => b.players.size - a.players.size);
        room = open[0] || createRoom();
      } else {
        room = createRoom();
      }

      player = makePlayer(nextPlayerId++, ws, name, color);
      player.reconnectToken = token;
      const map = mapById(room.mapId);
      const midRound = room.phase === 'playing';
      if (midRound) {
        room.players.set(player.id, player);
        enterLiveRound(room, player);
      } else {
        const sp = spawnPoint(map, room.players.size, 8);
        player.pos = { x: sp.x, y: 0, z: sp.z };
        room.players.set(player.id, player);
      }
      if (!room.hostId) room.hostId = player.id;

      send(ws, {
        t: 'welcome', id: player.id, code: room.code, hostId: room.hostId, name: player.name, color: player.color,
        features: room.features,
        midRound
      });
      syncRoom(room);
      if (midRound) {
        // Maç sürerken katıldı: haritayı ve doğma noktasını hemen gönder.
        send(ws, { t: 'map', map: publicMap(map), cubes: [] });
        send(ws, { t: 'spawn', pos: [player.pos.x, player.pos.y, player.pos.z] });
        emit(room, { kind: 'announce', text: `${player.name} savaşa katıldı` });
        syncRoom(room);
      }
      return;
    }

    if (!player || !room) return;
    if (msg.t === 'leave') {
      cleanup(true);
      ws.close();
      return;
    }
    try {
      await handleMessage(room, player, msg);
    } catch (err) {
      console.error('mesaj hatası', err);
    }
  });

  function cleanup(hard = false) {
    if (!room || !player) return;
    const token = player.reconnectToken;
    // Kopma ise oyuncuyu 30 sn odada tut; açık çıkışta (leave) hemen sil.
    const keep = !hard && token && !player.isBot && room.phase === 'playing'
      && room.players.has(player.id) && rooms.get(room.code) === room;
    if (keep) {
      room.players.delete(player.id);
      player.disconnectedAt = Date.now();
      if (room.hostId === player.id) {
        const nextHost = [...room.players.values()].find((p) => !p.isBot);
        room.hostId = nextHost ? nextHost.id : null;
      }
      const slot = { room, player, at: Date.now() };
      slot.timer = setTimeout(() => dropReconnectSlot(token), RECONNECT_GRACE_MS);
      slot.timer.unref?.();
      reconnectSlots.set(token, slot);
      syncRoom(room);
      room = null;
      player = null;
      return;
    }
    room.players.delete(player.id);
    // Botlar oyuncu sayılmaz: insan kalmadıysa maç arka planda dönmeye devam etmesin.
    const humansLeft = [...room.players.values()].filter((p) => !p.isBot).length;
    if (humansLeft === 0) {
      room.hostId = null;
      if (room.phase !== 'lobby') backToLobby(room);
    }
    room.cubes; // no-op
    if (room.hostId === player.id) {
      room.hostId = room.players.size ? room.players.keys().next().value : null;
    }
    if (room.players.size === 0) {
      const dying = room;
      setTimeout(() => {
        if (rooms.get(dying.code) === dying && dying.players.size === 0) rooms.delete(dying.code);
      }, 60000);
    } else {
      if (room.phase === 'playing' && room.players.size === 1) {
        // tek kişi kaldıysa maç devam eder, süre bitince biter
      }
      syncRoom(room);
    }
    room = null;
    player = null;
  }

  ws.on('close', () => cleanup());
  ws.on('error', () => cleanup());
});

const aliveInterval = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    try {
      ws.ping();
    } catch {
      /* yoksay */
    }
  }
}, 30000);
aliveInterval.unref?.();

const gameLoop = setInterval(() => {
  const dt = TICK_MS / 1000;
  for (const room of rooms.values()) {
    try {
      // Host ayrıldıysa ama close olayı geciktiyse lobi kilitlenmesin.
      if (room.hostId) {
        const host = room.players.get(room.hostId);
        if (!host || host.ws.readyState !== 1) {
          const next = [...room.players.values()].find((p) => !p.isBot && p.ws.readyState === 1);
          room.hostId = next ? next.id : null;
          if (next) syncRoom(room);
        }
      }
      tick(room, dt);
    } catch (err) {
      console.error('tick hatası', room.code, err);
    }
  }
}, TICK_MS);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`CubeWar ${PORT} portunda çalışıyor → http://localhost:${PORT}`);
});

process.on('SIGINT', () => {
  clearInterval(gameLoop);
  server.close(() => process.exit(0));
});
