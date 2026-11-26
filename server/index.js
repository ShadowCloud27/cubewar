import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer } from 'ws';
import { MAPS, mapById, genCubes, spawnPoint, GROUND, groundCell, groundKey } from './maps.js';
import { generateItem } from './ai.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 3000);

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
    teamScore: { A: 0, B: 0 },
    zone: null
  };
  rooms.set(code, room);
  return room;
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
    }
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
    companionSpec: null,
    companion: null,
    team: null,
    kills: 0,
    deaths: 0,
    streak: 0,
    invulnUntil: 0,
    lastDamage: 0,
    lastCraft: 0
  };
}

function placePlayers(room) {
  const list = [...room.players.values()];
  const map = mapById(room.mapId);
  const mode = GAME_MODES[room.mode] || GAME_MODES.classic;
  // Takım modunda oyuncular sırayla A/B takımlarına dağıtılır (dengeli).
  list.forEach((p, i) => {
    p.team = mode.teams ? (i % 2 === 0 ? 'A' : 'B') : null;
  });
  list.forEach((p, i) => {
    const sp = spawnPoint(map, i, list.length);
    p.pos = { x: sp.x, y: 0, z: sp.z };
    p.hp = 100;
    p.alive = true;
    p.cubes = 0;
    p.items = [];
    p.active = 0;
    p.cool = {};
    p.building = null;
    p.companion = null;
    p.companionSpec = null;
    p.kills = 0;
    p.deaths = 0;
    p.lastDamage = 0;
    p.respawnAt = 0;
    p.invulnUntil = 0;
    p.zoneTick = 0;
  });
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
  placePlayers(room);
  broadcast(room, { t: 'map', map: publicMap(map), cubes: [] });
  for (const p of room.players.values()) {
    send(p.ws, { t: 'spawn', pos: [p.pos.x, p.pos.y, p.pos.z] });
  }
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
    ground: GROUND
  };
}

function endRound(room) {
  room.phase = 'ended';
  room.endedAt = Date.now();
  const mode = GAME_MODES[room.mode] || GAME_MODES.classic;
  const results = [...room.players.values()]
    .map((p) => ({ id: p.id, name: p.name, color: p.color, team: p.team || null, kills: p.kills, deaths: p.deaths, cubes: p.cubes }))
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
  room.projectiles = [];
  room.cubes = [];
  room.results = null;
  for (const p of room.players.values()) {
    p.hp = 100;
    p.alive = true;
    p.cubes = 0;
    p.items = [];
    p.building = null;
    p.companion = null;
    p.companionSpec = null;
  }
  room.ground = new Map();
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
    splash: spec.stats.splash || 0,
    gravity: Number.isFinite(spec.stats.gravity) ? spec.stats.gravity : (spec.category === 'explosive' || spec.category === 'super' ? -9 : -1.2),
    teleport: spec.stats.teleport || 0,
    chain: spec.stats.chain || 0,
    ttl: opts.ttl || (spec.stats.teleport ? 5 : 3.2),
    kind: spec.stats.teleport && spec.behavior !== 'throwable' ? 'warp'
      : spec.behavior === 'companion' ? 'companion'
      : spec.behavior === 'throwable' ? 'orb'
      : spec.category === 'explosive' || spec.category === 'super' ? 'rocket'
      : spec.category === 'energy' ? 'bolt' : 'bullet',
    color: spec.palette[1],
    ammo: spec.stats.ammoModel || null,
    fromCompanion: !!opts.fromCompanion
  };
  room.projectiles.push(p);
  if (room.projectiles.length > 120) room.projectiles.shift();
  emit(room, { kind: 'shoot', x: origin.x, y: origin.y, z: origin.z, color: p.color, by: owner.id, fromCompanion: !!opts.fromCompanion }); // Weapon tracers for visual effect
  return p;
}

function damage(room, victim, amount, attacker) {
  if (!victim.alive) return;
  const mode = GAME_MODES[room.mode] || GAME_MODES.classic;
  // Takım modunda dost ateşi kapalı
  if (mode.teams && attacker && attacker.id !== victim.id && attacker.team && attacker.team === victim.team) return;
  // Doğma koruması: yeni doğan oyuncu 1.5 sn hasar almaz (spawn kill engeli)
  if (victim.invulnUntil && victim.invulnUntil > Date.now()) return;
  // Kalkan: hasari %55 azaltir (6 sn)
  if (victim.shieldUntil && victim.shieldUntil > Date.now()) amount = amount * 0.45;
  victim.hp -= amount;
  victim.lastDamage = Date.now();
  victim.respawnTime = Date.now() + 3000;
  emit(room, { kind: 'hit', id: victim.id, x: victim.pos.x, y: victim.pos.y + 1.2, z: victim.pos.z, dmg: Math.round(amount), by: attacker?.id ?? null });
  if (victim.hp <= 0) {
    victim.hp = 0;
    victim.alive = false;
    victim.deaths += 1;
    // Respawn kapalı modlarda (survival / battle royale) oyuncu tur boyunca ölü kalır.
    victim.respawnAt = mode.respawn === false ? Infinity : Date.now() + 3000;
    victim.building = null;
    victim.companion = null;
    victim.streak = 0;
    emit(room, { kind: 'death', id: victim.id, x: victim.pos.x, y: victim.pos.y + 1.2, z: victim.pos.z, dmg: Math.round(amount), by: attacker?.id ?? null, respawnIn: mode.respawn === false ? 0 : 3 });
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
      else damage(room, hit, pr.dmg, attacker);
      if (pr.chain > 0) chainDamage(room, pr, hit, attacker);
      if (pr.teleport && attacker) teleportOwner(room, attacker, pr.x, pr.y, pr.z, pr.color);
      dead = true;
    } else if (pr.y <= 0.12) {
      const attacker = room.players.get(pr.owner) || null;
      if (pr.splash > 0) explodeAt(room, pr.x, 0.2, pr.z, pr.splash, attacker, pr.dmg);
      if (pr.teleport && attacker) teleportOwner(room, attacker, pr.x, 0.2, pr.z, pr.color);
      dead = true;
    } else if (pr.ttl <= 0 || Math.abs(pr.x) > (mapById(room.mapId).radius || 150) * 2 || Math.abs(pr.z) > (mapById(room.mapId).radius || 150) * 2) {
      dead = true;
    }

    if (!dead) keep.push(pr);
  }
  room.projectiles = keep;
}

function tickCompanions(room, dt, now) {
  for (const p of room.players.values()) {
    if (!p.alive || !p.companionSpec) {
      p.companion = null;
      continue;
    }
    if (!p.companion) p.companion = { angle: Math.random() * Math.PI * 2, x: p.pos.x, y: p.pos.y + 1.7, z: p.pos.z, lastFire: 0 };

    const spec = p.companionSpec;
    const c = p.companion;
    c.angle += dt * 1.1;
    const targetX = p.pos.x + Math.cos(c.angle) * 2.3;
    const targetZ = p.pos.z + Math.sin(c.angle) * 2.3;
    const targetY = p.pos.y + 1.9 + Math.sin(now / 500) * 0.18;
    const k = Math.min(1, dt * 4.5);
    c.x += (targetX - c.x) * k;
    c.y += (targetY - c.y) * k;
    c.z += (targetZ - c.z) * k;

    const cooldown = spec.stats.cooldown * 1000;
    if (now - c.lastFire < cooldown) continue;

    let best = null;
    let bestD = Infinity;
    for (const other of room.players.values()) {
      if (!other.alive || other.id === p.id) continue;
      const d = Math.hypot(other.pos.x - c.x, other.pos.z - c.z);
      if (d < spec.stats.range && d < bestD) {
        best = other;
        bestD = d;
      }
    }
    if (best) {
      c.lastFire = now;
      const dir = { x: best.pos.x - c.x, y: best.pos.y + 1 - c.y, z: best.pos.z - c.z };
      spawnProjectile(room, p, { x: c.x, y: c.y, z: c.z }, dir, spec, { fromCompanion: true, ttl: 2.4 });
    }
  }
}

function tick(room, dt) {
  const now = Date.now();
  const mode = GAME_MODES[room.mode] || GAME_MODES.classic;

  if (room.phase === 'playing') {
    for (const p of room.players.values()) {
      if (!p.alive && now >= p.respawnAt) {
        const map = mapById(room.mapId);
        const sp = spawnPoint(map, Math.floor(Math.random() * 8), 8);
        p.pos = { x: sp.x, y: 0, z: sp.z };
        p.hp = 100;
        p.alive = true;
        p.lastDamage = now;
        p.invulnUntil = now + 1500; // doğma koruması
        emit(room, { kind: 'respawn', id: p.id, x: sp.x, z: sp.z });
        send(p.ws, { t: 'spawn', pos: [sp.x, 0, sp.z] });
      }
      if (p.alive && now - p.lastDamage > 7000 && p.hp < 100) {
        p.hp = Math.min(100, p.hp + 5 * dt);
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
          // Slot sirasi korunur: 1. slot hep ilk silah kalir, dolunca yeni uretim reddedilir
          p.items.push(item);
          p.active = p.items.length - 1;
          if (item.behavior === 'companion') {
            p.companionSpec = item;
            p.companion = { angle: Math.random() * 6.28, x: p.pos.x, y: p.pos.y + 1.9, z: p.pos.z, lastFire: 0 };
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
  } else if (room.phase === 'ended' && now - room.endedAt > 8000) {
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
        companion: p.companion
          ? { x: round2(p.companion.x), y: round2(p.companion.y), z: round2(p.companion.z), color: p.companionSpec.palette[0], glow: p.companionSpec.palette[1], label: p.companionSpec.label, model: p.companionSpec.model || null }
          : null,
        kills: p.kills,
        deaths: p.deaths
      })),
      projectiles: room.projectiles.map((pr) => ({
        id: pr.id,
        pos: [round2(pr.x), round2(pr.y), round2(pr.z)],
        kind: pr.kind,
        color: pr.color,
        ammo: pr.ammo || null
      }))
    });
  }
}

const round2 = (v) => Math.round(v * 100) / 100;

// ---------------------------------------------------------------- mesajlar
function handleMessage(room, player, msg) {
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

    case 'mine': {
      if (room.phase !== 'playing' || !player.alive) return;
      const map = mapById(room.mapId);
      const cell = groundCell(map, Math.round(num(msg.i, 9999)), Math.round(num(msg.j, 9999)));
      if (!cell) return;
      if (Math.hypot(cell.x - player.pos.x, cell.z - player.pos.z) > 7.5) return;
      const now = Date.now();
      if (now - (player.lastMine || 0) < 170) return;
      const key = groundKey(cell.i, cell.j);
      const depth = room.ground.get(key) ?? GROUND.layers;
      if (depth <= 0) return;
      player.lastMine = now;
      const layer = GROUND.layers - depth;
      const gain = GROUND.yields[layer] || 1;
      const next = depth - 1;
      room.ground.set(key, next);
      player.cubes = Math.min(MAX_CUBES, player.cubes + gain);
      emit(room, {
        kind: 'groundMined',
        i: cell.i, j: cell.j, layer, depth: next, gain,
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
      if (dist2(player.pos, cube) > 4) return;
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
      const spec = generateItem(text);
      if (player.items.length + (player.building ? 1 : 0) >= 4) {
        send(player.ws, { t: 'craftResult', ok: false, reason: 'full', spec });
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
          damage(room, other, spec.stats.damage, player);
        }
        return;
      }

      if (spec.behavior === 'companion') {
        const c = player.companion;
        if (!c) return;
        const target = { x: player.pos.x + d.x * 10, y: player.pos.y + 1.2, z: player.pos.z + d.z * 10 };
        spawnProjectile(room, player, { x: c.x, y: c.y, z: c.z },
          { x: target.x - c.x, y: target.y - c.y, z: target.z - c.z }, spec, { fromCompanion: true });
        return;
      }

      if (!Math.hypot(d.x, d.z)) return;
      spawnProjectile(room, player, origin, d, spec);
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
      if (player.id !== room.hostId || room.phase !== 'lobby') return;
      startRound(room);
      return;
    }

    case 'say': {
      if (!player.alive) return;
      const text = String(msg.text || '').slice(0, 100).trim();
      if (!text) return;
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

    case 'backToLobby': {
      if (player.id !== room.hostId || room.phase !== 'ended') return;
      backToLobby(room);
      return;
    }

    default:
      return;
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

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!msg || typeof msg.t !== 'string') return;

    if (msg.t === 'join') {
      if (player) return;
      const name = String(msg.name || 'Oyuncu').replace(/[<>&"]/g, '').slice(0, 14).trim() || 'Oyuncu';
      const color = /^#[0-9a-f]{6}$/i.test(String(msg.color || '')) ? msg.color : '#35d0ff';
      const wanted = String(msg.code || '').toUpperCase().trim();

      if (wanted) {
        const found = rooms.get(wanted);
        if (!found) {
          send(ws, { t: 'errorMsg', text: 'Böyle bir oda yok. Kodu kontrol et.' });
          return;
        }
        if (found.phase !== 'lobby') {
          send(ws, { t: 'errorMsg', text: 'Bu odada maç sürüyor. Biraz sonra tekrar dene.' });
          return;
        }
        if (found.players.size >= 8) {
          send(ws, { t: 'errorMsg', text: 'Oda dolu (8/8).' });
          return;
        }
        room = found;
      } else {
        room = createRoom();
      }

      player = makePlayer(nextPlayerId++, ws, name, color);
      const map = mapById(room.mapId);
      const sp = spawnPoint(map, room.players.size, 8);
      player.pos = { x: sp.x, y: 0, z: sp.z };
      room.players.set(player.id, player);
      if (!room.hostId) room.hostId = player.id;

      send(ws, { t: 'welcome', id: player.id, code: room.code, hostId: room.hostId, name: player.name, color: player.color });
      syncRoom(room);
      return;
    }

    if (!player || !room) return;
    if (msg.t === 'leave') {
      cleanup();
      ws.close();
      return;
    }
    try {
      handleMessage(room, player, msg);
    } catch (err) {
      console.error('mesaj hatası', err);
    }
  });

  function cleanup() {
    if (!room || !player) return;
    room.players.delete(player.id);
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

  ws.on('close', cleanup);
  ws.on('error', cleanup);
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
