// V2.2 — canlı dünya simülasyonu (7, 8, 9, 10, 11, 12)
// Oyun mantığının saf/yan etkisi dar kısmı: kurallar burada, ağ ve çizim
// server/index.js + public/js içinde. Hiçbir fonksiyon ağ çağrısı yapmaz.
import { groundCell, GROUND } from './maps.js';

const TILE = GROUND.tile;
const R = (v) => Math.round(v * 100) / 100;
const key = (i, j) => `${i},${j}`;

export function seedRng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function validCells(map, margin = 6) {
  const out = [];
  const lim = Math.max(2, Math.floor((map.radius - margin) / TILE));
  for (let i = -lim; i <= lim; i++) {
    for (let j = -lim; j <= lim; j++) {
      const cell = groundCell(map, i, j);
      if (cell) out.push(cell);
    }
  }
  return out;
}

// ---------------------------------------------------------------- 7 · sıvı
export const LIQUID = {
  water: { name: 'Su', color: 0x2f9bff, slow: 0.55, dps: 0, flow: 1, max: 8 },
  lava: { name: 'Lav', color: 0xff5a1f, slow: 0.75, dps: 7, flow: 0.6, max: 8 },
  stone: { name: 'Taş', color: 0x6b7280, slow: 0, dps: 0, flow: 0, max: 0 }
};

export function createLiquids(map, rng, count = 3) {
  const cells = validCells(map, 10);
  const sources = [];
  const used = new Set();
  let guard = 0;
  while (sources.length < count && cells.length && guard++ < 80) {
    const c = cells[Math.floor(rng() * cells.length)];
    const k = key(c.i, c.j);
    if (used.has(k)) continue;
    used.add(k);
    sources.push({ i: c.i, j: c.j, x: c.x, z: c.z, kind: sources.length === count - 1 && count >= 3 ? 'lava' : 'water' });
  }
  return { sources, cells: new Map(), budget: 18, tick: 0 };
}

export function liquidKey(i, j) { return key(i, j); }

export function liquidAt(state, i, j) {
  return state.cells.get(key(i, j)) || null;
}

// Kazılan hücreye komşu kaynak varsa sıvı sızar; kaynak hücresi kazılınca dolar.
export function liquidTouch(state, i, j) {
  let touches = false;
  for (const s of state.sources) {
    if (Math.abs(s.i - i) + Math.abs(s.j - j) <= 1) touches = true;
  }
  return touches;
}

// depthAt(i,j) kalan zemin katmanı (0 = tamamen kazılmış).
// Dönen: {changed:[{i,j,kind,level}], removed:[[i,j]], stone:[[i,j]]}
export function stepLiquids(state, depthAt, dt = 0.7) {
  state.tick += 1;
  const changed = [];
  const removed = [];
  const stone = [];
  let budget = state.budget;

  const setCell = (i, j, kind, level) => {
    const k = key(i, j);
    const cur = state.cells.get(k);
    const next = { i, j, kind, level };
    if (!cur || cur.kind !== kind || cur.level !== level) {
      state.cells.set(k, next);
      changed.push({ i, j, kind, level });
    }
  };

  // 1) Kaynaklar kendi kazılmış hücresini doldurur.
  for (const s of state.sources) {
    if (budget <= 0) break;
    if (depthAt(s.i, s.j) >= GROUND.layers) continue;
    const cur = state.cells.get(key(s.i, s.j));
    if (!cur) {
      setCell(s.i, s.j, s.kind, 8);
      budget--;
    }
  }

  // 2) Yayılma: yüksek seviyeli hücreler komşu boş çukurlara akar.
  const list = [...state.cells.values()].sort((a, b) => b.level - a.level);
  for (const c of list) {
    if (budget <= 0) break;
    if (c.kind === 'stone') continue;
    const def = LIQUID[c.kind];
    if (c.level <= 0) continue;
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    let spread = 0;
    let petrified = false;
    for (const [di, dj] of nb) {
      if (spread >= 1) break;
      const ni = c.i + di, nj = c.j + dj;
      if (depthAt(ni, nj) >= GROUND.layers) continue;
      const n = state.cells.get(key(ni, nj));
      if (n && n.kind === 'stone') continue;
      if (n && n.level >= c.level - 1) continue;
      // Su lavla temas ederse taşlaşır.
      if (n && n.kind !== c.kind) {
        state.cells.delete(key(ni, nj));
        state.cells.delete(key(c.i, c.j));
        setCell(c.i, c.j, 'stone', 1);
        setCell(ni, nj, 'stone', 1);
        stone.push([c.i, c.j], [ni, nj]);
        spread++;
        budget--;
        petrified = true;
        break;
      }
      setCell(ni, nj, c.kind, Math.max((n?.level || 0) + 1, Math.min(8, c.level - 1)));
      spread++;
      budget--;
    }
    if (petrified) continue;
    const cur = state.cells.get(key(c.i, c.j));
    if (!cur || cur.kind === 'stone') continue;
    const isSource = state.sources.some((s) => s.i === c.i && s.j === c.j);
    if (spread && !isSource) setCell(c.i, c.j, c.kind, Math.max(1, c.level - 1));
  }

  // 3) Geri örülen/taşlaşan hücreleri temizle.
  for (const [k, c] of [...state.cells]) {
    if (depthAt(c.i, c.j) >= GROUND.layers && c.kind !== 'stone') {
      state.cells.delete(k);
      removed.push([c.i, c.j]);
    }
  }
  return { changed, removed, stone, used: state.budget - budget };
}

export function liquidAtPoint(state, x, z) {
  const i = Math.round(x / TILE);
  const j = Math.round(z / TILE);
  const c = state.cells.get(key(i, j));
  if (!c || c.kind === 'stone') return null;
  const dx = x - i * TILE, dz = z - j * TILE;
  if (Math.hypot(dx, dz) > TILE * 0.62) return null;
  return { ...c, def: LIQUID[c.kind] };
}

// ---------------------------------------------------------------- 11 · portallar
export const PORTAL = { cost: 25, max: 2, cooldown: 2600, range: 2.1 };

export function placePortal(list, player, map, now = Date.now()) {
  if (!player.alive) return { ok: false, reason: 'dead' };
  if ((player.cubes || 0) < PORTAL.cost) return { ok: false, reason: 'cubes' };
  if (list.filter((p) => p.owner === player.id).length >= PORTAL.max) return { ok: false, reason: 'max' };
  let cell = groundCell(map, Math.round(player.pos.x / TILE), Math.round(player.pos.z / TILE));
  if (!cell) {
    // Doğma pad'i veya engel kenarında duran oyuncu için en yakın geçerli karo.
    const baseI = Math.round(player.pos.x / TILE);
    const baseJ = Math.round(player.pos.z / TILE);
    for (let r = 1; r <= 3 && !cell; r++) {
      for (let dj = -r; dj <= r && !cell; dj++) {
        for (let di = -r; di <= r && !cell; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
          cell = groundCell(map, baseI + di, baseJ + dj);
        }
      }
    }
  }
  if (!cell) return { ok: false, reason: 'ground' };
  const portal = {
    id: `p${player.id}-${list.length + 1}`,
    owner: player.id, x: cell.x, z: cell.z, link: null
  };
  const prev = list.find((p) => p.owner === player.id && !p.link);
  if (prev) {
    prev.link = portal.id;
    portal.link = prev.id;
  }
  list.push(portal);
  player.cubes -= PORTAL.cost;
  return { ok: true, portal, linked: !!portal.link };
}

export function portalAt(list, x, z, playerId) {
  return list.find((p) => p.link && p.owner === playerId && Math.hypot(p.x - x, p.z - z) <= PORTAL.range) || null;
}

export function portalTarget(list, portal) {
  return list.find((p) => p.id === portal.link) || null;
}

