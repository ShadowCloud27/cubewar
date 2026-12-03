// Görsel ajan: küp parçaları + eklem etiketleri + iskelet + yürüme verisi.
// Yerel üretici her zaman 40-80 parça ve fiziksel olarak bağlı bir model üretir.
// Yapay zekâ modeli gelirse `sanitizeModel` ile aynı şemaya sokulur.

import { COLORS, MATERIALS } from './data.js';
import { clamp, stableHash } from './text.js';

export const TEMPLATE_HEIGHT = {
  humanoid: 2.4, hero: 2.1, monster: 2.3, genie: 2.9, robot: 2.7, golem: 4.2,
  zoro: 2.45, luffy: 2.3, naruto: 2.3, goku: 2.35,
  quadruped: 1.5, lion: 1.7, wolf: 1.35, trex: 4.2, dragon: 5.2, godzilla: 22,
  drone: 1.2, tank: 2.4, car: 1.6, wall: 3, tower: 5, turret: 2.2,
  shield: 1.2, jetpack: 0.8, mine: 0.45, prop: 1.2,
  pistol: 0.75, rifle: 1.65, sniper: 1.8, minigun: 1.3, shotgun: 1.4,
  laser: 1.5, bow: 1.5, arrow: 0.8, sword: 1.8, axe: 1.4, spear: 2.4,
  boomerang: 0.8, bazooka: 1.7, bomb: 0.7, launcher: 1.8, pearl: 0.5,
  staff: 2.2, orb: 0.8, pickaxe: 1.2
};

const ACCENT_MATERIALS = ['metal', 'glow', 'glass', 'stone', 'wood'];

export function blendColor(a, b, t) {
  const f = (shift) => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t);
  return (f(16) << 16) | (f(8) << 8) | f(0);
}

export function colorToHex(color) {
  return `#${(Number(color) || 0).toString(16).padStart(6, '0')}`;
}

const COLOR_NAMES = {
  kirmizi: 0xd62828, red: 0xd62828, mavi: 0x2b59c3, blue: 0x2b59c3,
  yesil: 0x4f8f3a, green: 0x4f8f3a, sari: 0xffc94d, yellow: 0xffc94d,
  siyah: 0x14161c, black: 0x14161c, beyaz: 0xf4f6fb, white: 0xf4f6fb,
  gri: 0x6d7788, grey: 0x6d7788, gray: 0x6d7788, turuncu: 0xff8c2b,
  orange: 0xff8c2b, mor: 0x9b59b6, purple: 0x9b59b6, pembe: 0xff4d8d,
  pink: 0xff4d8d, kahverengi: 0x6b4b2a, brown: 0x6b4b2a,
  altin: 0xffc94d, gold: 0xffc94d, gumus: 0x9aa7b8, silver: 0x9aa7b8,
  camgobegi: 0x35d0ff, turkuaz: 0x35d0ff, teal: 0x35d0ff
};

export function parseColor(value) {
  if (Number.isFinite(Number(value))) return Number(value) & 0xffffff;
  const raw = String(value || '').trim().toLowerCase();
  if (COLOR_NAMES[raw]) return COLOR_NAMES[raw];
  const rgb = raw.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (rgb) {
    const [r, g, b] = rgb.slice(1, 4).map((n) => Math.max(0, Math.min(255, Number(n))));
    return (r << 16) | (g << 8) | b;
  }
  let text = raw.replace('#', '');
  if (text.length === 3) text = text.split('').map((ch) => ch + ch).join('');
  if (!/^[0-9a-f]{6}$/.test(text)) return 0x888888;
  const parsed = Number.parseInt(text, 16);
  return Number.isFinite(parsed) ? parsed & 0xffffff : 0x888888;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeContext(plan, applied) {
  const palette = {
    primary: applied.palette?.primary ?? COLORS.steelDark,
    secondary: applied.palette?.secondary ?? COLORS.dark,
    accent: applied.palette?.accent ?? COLORS.teal,
    skin: plan.palette?.skin ?? COLORS.skin,
    glow: applied.palette?.accent ?? COLORS.teal
  };
  return {
    plan,
    applied,
    palette,
    parts: [],
    meta: [],
    rng: mulberry32(stableHash(`${plan.normalized}:${plan.template}:${plan.behaviorId}`)),
    symmetric: !['staff', 'orb', 'pearl', 'prop', 'genie'].includes(plan.template)
  };
}

function addPart(ctx, part, meta = {}) {
  const index = ctx.parts.length;
  const width = Math.max(0.04, Math.abs(Number(part[0]) || 0.1));
  const height = Math.max(0.04, Math.abs(Number(part[1]) || 0.1));
  const depth = Math.max(0.04, Math.abs(Number(part[2]) || 0.1));
  // Voxel pozisyon snap: parçalar 0.01 m hassasiyetine yuvarlanır.
  const snap = (v) => Math.round((Number(v) || 0) * 100) / 100;
  ctx.parts.push([
    width, height, depth,
    snap(part[3]), snap(part[4]), snap(part[5]),
    parseColor(part[6])
  ]);
  ctx.meta.push({
    joint: meta.joint || 'root',
    material: meta.material || 'metal',
    role: meta.role || 'body'
  });
  return index;
}

function addJoint(rig, id, parent, parts = [], pivot = [0, 0, 0]) {
  // Rig pivot snap: eklemler 0.01 m hassasiyetine yuvarlanır.
  const snap = (v) => Math.round((Number(v) || 0) * 100) / 100;
  const p = Array.isArray(pivot) ? pivot.map(snap) : [0, 0, 0];
  rig.joints.push({ id, parent, parts: parts.filter((index) => index >= 0), pivot: p });
}

function mirrorJoint(id) {
  if (typeof id !== 'string') return id;
  if (id.endsWith('L')) return `${id.slice(0, -1)}R`;
  if (id.endsWith('R')) return `${id.slice(0, -1)}L`;
  return id;
}

function attachToJoint(rig, jointId, index) {
  const joint = rig.joints.find((item) => item.id === jointId);
  if (joint) joint.parts.push(index);
  else {
    const root = rig.joints.find((item) => item.id === 'root');
    if (root) root.parts.push(index);
  }
}

function addDetail(ctx, rig, target) {
  const rng = ctx.rng;
  let guard = 0;
  while (ctx.parts.length < target && guard++ < 300) {
    const candidates = ctx.parts
      .map((part, index) => ({ part, index }))
      .filter(({ part }) => Math.max(part[0], part[1], part[2]) > 0.12);
    if (!candidates.length) break;
    const { part, index } = candidates[Math.floor(rng() * candidates.length)];
    const [pw, ph, pd, px, py, pz, pc] = part;
    const axis = Math.floor(rng() * 3);
    const sign = rng() < 0.5 ? -1 : 1;
    const base = clamp(Math.max(pw, ph, pd) * 0.16, 0.045, 0.16);
    const dims = [base * (0.7 + rng() * 0.6), base * (0.7 + rng() * 0.6), base * (0.7 + rng() * 0.6)];
    const half = [pw / 2, ph / 2, pd / 2];
    const dHalf = [dims[0] / 2, dims[1] / 2, dims[2] / 2];
    const pos = [px, py, pz];
    // Voxel yuvarlamasından sonra da bağlı kalsın: en az 8 cm gömme.
    pos[axis] = [px, py, pz][axis] + sign * (half[axis] + dHalf[axis] - 0.08);
    for (let i = 0; i < 3; i++) {
      if (i === axis) continue;
      pos[i] += (rng() * 2 - 1) * Math.max(0, half[i] - dHalf[i]) * 0.7;
    }
    if ((ctx.plan.grounded !== false) && pos[1] - dHalf[1] < 0) pos[1] = dHalf[1];
    const color = rng() < 0.55 ? ctx.palette.accent : rng() < 0.65 ? pc : ctx.palette.primary;
    const material = rng() < 0.28 ? 'glow' : (ctx.meta[index]?.material || 'metal');
    const joint = ctx.meta[index]?.joint || 'root';
    const detailIndex = addPart(ctx, [
      dims[0], dims[1], dims[2], pos[0], pos[1], pos[2], color
    ], { joint, material, role: 'detail' });
    attachToJoint(rig, joint, detailIndex);

    const remaining = target - ctx.parts.length;
    // Ayna parçası ancak aynı gövde parçasının x aralığına düşüyorsa bağlı kalır.
    const mirrorInside = -pos[0] >= px - pw / 2 - dHalf[0] && -pos[0] <= px + pw / 2 + dHalf[0];
    const canMirror = ctx.symmetric && Math.abs(pos[0]) > 0.02 && remaining >= 2 && mirrorInside;
    if (canMirror) {
      const mirroredJoint = mirrorJoint(joint);
      const mirrorIndex = addPart(ctx, [
        dims[0], dims[1], dims[2], -pos[0], pos[1], pos[2], color
      ], { joint: mirroredJoint, material, role: 'detail' });
      attachToJoint(rig, mirroredJoint, mirrorIndex);
    } else if (ctx.symmetric && remaining === 1 && Math.abs(pos[0]) <= 0.02) {
      // Tam simetri için son detay merkezde kalır.
      break;
    }
  }
}

// Kopuk parça gruplarını en büyük gövdeye taşıyarak tek parça haline getirir.
function weldParts(parts) {
  const n = parts.length;
  if (n < 2) return;
  const boxOf = (p) => ({
    x0: p[3] - p[0] / 2, x1: p[3] + p[0] / 2,
    y0: p[4] - p[1] / 2, y1: p[4] + p[1] / 2,
    z0: p[5] - p[2] / 2, z1: p[5] + p[2] / 2
  });
  const touch = (a, b) => {
    const A = boxOf(a); const B = boxOf(b);
    return A.x0 <= B.x1 + 0.015 && A.x1 + 0.015 >= B.x0
      && A.y0 <= B.y1 + 0.015 && A.y1 + 0.015 >= B.y0
      && A.z0 <= B.z1 + 0.015 && A.z1 + 0.015 >= B.z0;
  };
  const seen = new Set();
  const groups = [];
  for (let i = 0; i < n; i++) {
    if (seen.has(i)) continue;
    const stack = [i]; const group = [];
    seen.add(i);
    while (stack.length) {
      const current = stack.pop();
      group.push(current);
      for (let j = 0; j < n; j++) {
        if (!seen.has(j) && touch(parts[current], parts[j])) {
          seen.add(j); stack.push(j);
        }
      }
    }
    groups.push(group);
  }
  if (groups.length <= 1) return;
  groups.sort((a, b) => b.length - a.length);
  const main = groups[0];
  for (const group of groups.slice(1)) {
    let best = null;
    for (const i of group) for (const j of main) {
      const d = (parts[i][3] - parts[j][3]) ** 2 + (parts[i][4] - parts[j][4]) ** 2 + (parts[i][5] - parts[j][5]) ** 2;
      if (!best || d < best.d) best = { d, i, j };
    }
    if (!best) continue;
    const dx = parts[best.j][3] - parts[best.i][3];
    const dy = parts[best.j][4] - parts[best.i][4];
    const dz = parts[best.j][5] - parts[best.i][5];
    for (const i of group) {
      parts[i][3] = Math.round((parts[i][3] + dx) * 100) / 100;
      parts[i][4] = Math.round((parts[i][4] + dy) * 100) / 100;
      parts[i][5] = Math.round((parts[i][5] + dz) * 100) / 100;
    }
  }
}

function finishModel(ctx, rig) {
  const { plan, applied } = ctx;
  const target = clamp(
    Math.round(40 + (stableHash(plan.normalized) % 25) + (plan.height > 8 ? 14 : 0)),
    40, 80
  );
  addDetail(ctx, rig, Math.max(target, ctx.parts.length));

  const tint = applied.tint;
  if (tint != null) {
    // Element modunda daha belirgin tonlama (MODIFIERS blend 0.55 ile tutarlı).
    for (const part of ctx.parts) part[6] = blendColor(part[6], tint, 0.55);
  }

  // Ölçü: taban şablon yüksekliği + dev/mini çarpanı; 30 m üst sınırı.
  let minY = Infinity;
  let maxY = -Infinity;
  for (const part of ctx.parts) {
    minY = Math.min(minY, part[4] - part[1] / 2);
    maxY = Math.max(maxY, part[4] + part[1] / 2);
  }
  const baseHeight = Math.max(0.05, maxY - minY);
  const targetHeight = clamp((plan.height || TEMPLATE_HEIGHT[plan.template] || 1.4) * (applied.scale || 1), 0.3, 30);
  const scale = targetHeight / baseHeight;

  for (const part of ctx.parts) {
    part[0] *= scale; part[1] *= scale; part[2] *= scale;
    part[3] *= scale; part[4] *= scale; part[5] *= scale;
  }
  // Parçalar yerden toplanan küplerin (5/6 m) boyutunda voxel küplerden oluşsun:
  // büyük parçalar VOXEL'in katlarına yuvarlanır, küçük detaylar olduğu gibi kalır.
  const VOXEL = 5 / 6;
  for (const part of ctx.parts) {
    for (let i = 0; i < 3; i++) {
      if (part[i] >= VOXEL * 0.5) {
        part[i] = Math.max(VOXEL, Math.round(part[i] / VOXEL) * VOXEL);
      }
    }
  }
  for (const joint of rig.joints) {
    joint.pivot = joint.pivot.map((value) => value * scale);
  }

  // Voxel yuvarlamasından sonra kopan küçük grupları en yakın gövdeye kaynat.
  weldParts(ctx.parts);

  // Yere basan modellerde en alt parça tam y=0'a oturur.
  const grounded = applied.grounded !== false && !plan.held;
  if (grounded) {
    let low = Infinity;
    for (const part of ctx.parts) low = Math.min(low, part[4] - part[1] / 2);
    if (Number.isFinite(low) && Math.abs(low) > 0.0001) {
      for (const part of ctx.parts) part[4] -= low;
      for (const joint of rig.joints) joint.pivot[1] -= low;
    }
  }

  rig.type = plan.held ? 'held' : rig.type;
  rig.animation = rig.animation || {};
  if (!rig.animation.idle) rig.animation.idle = { style: rig.type, bob: 0.02 };
  if (!rig.animation.walk && ['biped', 'quadruped'].includes(rig.type)) {
    const big = (applied.scale || 1) > 1.5;
    rig.animation.walk = {
      style: rig.type, stride: (rig.type === 'biped' ? 0.55 : 0.7) * (big ? 1.2 : 1),
      cadence: (rig.type === 'biped' ? 1.8 : 2.2) * (big ? 0.85 : 1),
      armSwing: rig.type === 'biped' ? 0.45 : 0,
      bob: rig.type === 'biped' ? 0.05 : 0.03
    };
  }
  if (applied.hover) rig.animation.hover = { height: 0.18, speed: 1.4 };
  if (applied.twin) rig.twin = true;

  const bounds = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  for (const part of ctx.parts) {
    for (let i = 0; i < 3; i++) {
      bounds.min[i] = Math.min(bounds.min[i], part[i + 3] - part[i] / 2);
      bounds.max[i] = Math.max(bounds.max[i], part[i + 3] + part[i] / 2);
    }
  }
  const usedMaterials = [...new Set(ctx.meta.map((meta) => meta.material))];
  const materials = Object.fromEntries(usedMaterials.map((name) => [name, MATERIALS[name] || MATERIALS.metal]));

  return {
    parts: ctx.parts,
    partMeta: ctx.meta,
    rig,
    palette: {
      primary: ctx.palette.primary,
      secondary: ctx.palette.secondary,
      accent: ctx.palette.accent,
      skin: ctx.palette.skin
    },
    materials,
    bounds,
    forward: '+z',
    up: '+y',
    scale,
    grounded,
    twin: !!applied.twin,
    template: plan.template,
    partCount: ctx.parts.length
  };
}

// ---------------------------------------------------------------------------
// Ortak insansı iskelet
// ---------------------------------------------------------------------------
function humanoidRig(ctx, indices, variant) {
  const rig = { type: 'biped', root: 'root', joints: [], limbs: [], animation: {} };
  addJoint(rig, 'root', null, [indices.pelvis], [0, 0, 0]);
  addJoint(rig, 'pelvis', 'root', [indices.pelvis, indices.belt], [0, 1.0, 0]);
  addJoint(rig, 'spine', 'pelvis', [indices.torso, indices.chest], [0, 1.2, 0]);
  addJoint(rig, 'neck', 'spine', [indices.neck, indices.head, indices.hair, indices.eyeL, indices.eyeR], [0, 2.15, 0]);
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? -1 : 1;
    addJoint(rig, `shoulder${side}`, 'spine', [indices[`arm${side}`], indices[`shoulderPad${side}`]], [s * 0.52, 1.86, 0]);
    addJoint(rig, `elbow${side}`, `shoulder${side}`, [indices[`forearm${side}`]], [s * 0.62, 1.5, 0]);
    addJoint(rig, `wrist${side}`, `elbow${side}`, [indices[`hand${side}`]], [s * 0.68, 1.16, 0]);
    addJoint(rig, `hip${side}`, 'pelvis', [indices[`thigh${side}`]], [s * 0.23, 0.94, 0]);
    addJoint(rig, `knee${side}`, `hip${side}`, [indices[`shin${side}`]], [s * 0.23, 0.52, 0]);
    addJoint(rig, `ankle${side}`, `knee${side}`, [indices[`foot${side}`]], [s * 0.23, 0.12, 0]);
  }
  if (indices.tail) addJoint(rig, 'tail', 'pelvis', [indices.tail], [0, 0.95, 0.2]);
  for (const side of ['L', 'R']) {
    rig.limbs.push({
      id: `leg${side}`, chain: [`hip${side}`, `knee${side}`, `ankle${side}`],
      side: side === 'L' ? -1 : 1, phase: side === 'L' ? 0 : Math.PI, foot: `ankle${side}`
    });
    rig.limbs.push({
      id: `arm${side}`, chain: [`shoulder${side}`, `elbow${side}`, `wrist${side}`],
      side: side === 'L' ? -1 : 1, phase: side === 'L' ? Math.PI : 0, hand: `wrist${side}`
    });
  }
  rig.animation.walk = { style: 'biped', stride: 0.55, cadence: 1.8, armSwing: 0.45, bob: 0.05 };
  if (variant === 'genie') rig.type = 'hover';
  return rig;
}

function buildHumanoid(ctx) {
  const c = ctx.palette;
  const variant = ctx.plan.template;
  const ind = {};
  const add = (part, meta) => addPart(ctx, part, meta);
  ind.pelvis = add([0.72, 0.32, 0.42, 0, 1.02, 0, c.secondary], { joint: 'pelvis', material: 'cloth', role: 'pelvis' });
  ind.belt = add([0.78, 0.13, 0.47, 0, 0.88, 0, c.accent], { joint: 'pelvis', material: 'metal', role: 'belt' });
  ind.torso = add([0.92, 0.75, 0.46, 0, 1.5, 0, c.primary], { joint: 'spine', material: variant === 'robot' ? 'metal' : 'cloth', role: 'torso' });
  ind.chest = add([0.98, 0.28, 0.5, 0, 1.84, 0, c.secondary], { joint: 'spine', material: 'metal', role: 'chest' });
  ind.neck = add([0.24, 0.22, 0.24, 0, 2.08, 0, c.skin], { joint: 'neck', material: 'organic', role: 'neck' });
  ind.head = add([0.58, 0.58, 0.54, 0, 2.4, 0, c.skin], { joint: 'neck', material: 'organic', role: 'head' });
  ind.hair = add([0.63, 0.18, 0.58, 0, 2.72, -0.01, c.secondary], { joint: 'neck', material: 'organic', role: 'hair' });
  ind.eyeL = add([0.1, 0.11, 0.05, -0.14, 2.44, 0.29, COLORS.black], { joint: 'neck', material: 'glow', role: 'eye' });
  ind.eyeR = add([0.1, 0.11, 0.05, 0.14, 2.44, 0.29, COLORS.black], { joint: 'neck', material: 'glow', role: 'eye' });
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? -1 : 1;
    ind[`shoulderPad${side}`] = add([0.25, 0.18, 0.3, s * 0.57, 1.92, 0, c.accent], { joint: `shoulder${side}`, material: 'metal', role: 'shoulder' });
    ind[`arm${side}`] = add([0.22, 0.6, 0.24, s * 0.62, 1.62, 0, c.primary], { joint: `shoulder${side}`, material: 'cloth', role: 'upperArm' });
    ind[`forearm${side}`] = add([0.2, 0.52, 0.22, s * 0.68, 1.24, 0, c.skin], { joint: `elbow${side}`, material: 'organic', role: 'forearm' });
    ind[`hand${side}`] = add([0.24, 0.18, 0.24, s * 0.7, 0.94, 0, c.skin], { joint: `wrist${side}`, material: 'organic', role: 'hand' });
    ind[`thigh${side}`] = add([0.3, 0.65, 0.34, s * 0.23, 0.6, 0, c.secondary], { joint: `hip${side}`, material: 'cloth', role: 'thigh' });
    ind[`shin${side}`] = add([0.26, 0.5, 0.3, s * 0.23, 0.24, 0, c.primary], { joint: `knee${side}`, material: 'cloth', role: 'shin' });
    ind[`foot${side}`] = add([0.32, 0.16, 0.46, s * 0.23, 0.08, 0.07, COLORS.black], { joint: `ankle${side}`, material: 'organic', role: 'foot' });
  }

  if (variant === 'zoro') {
    add([0.68, 0.22, 0.3, 0, 2.78, 0, COLORS.green], { joint: 'neck', material: 'organic', role: 'hair' });
    for (const [x, z] of [[-0.28, 0.26], [0.02, 0.3], [0.3, 0.26]]) {
      add([0.07, 0.9, 0.07, x, 1.08, z, COLORS.white], { joint: 'pelvis', material: 'metal', role: 'sword' });
      add([0.16, 0.06, 0.06, x, 0.64, z, COLORS.gold], { joint: 'pelvis', material: 'metal', role: 'swordGuard' });
    }
    add([0.04, 0.12, 0.04, -0.3, 2.25, 0.27, COLORS.gold], { joint: 'neck', material: 'metal', role: 'earring' });
  } else if (variant === 'luffy') {
    add([1.0, 0.1, 0.95, 0, 2.9, 0, COLORS.gold], { joint: 'neck', material: 'wood', role: 'hat' });
    add([0.62, 0.26, 0.62, 0, 3.05, 0, COLORS.gold], { joint: 'neck', material: 'wood', role: 'hat' });
    add([0.65, 0.1, 0.65, 0, 2.96, 0, COLORS.red], { joint: 'neck', material: 'cloth', role: 'hatBand' });
    add([0.66, 0.12, 0.05, 0, 1.54, 0.25, COLORS.skin], { joint: 'spine', material: 'organic', role: 'scar' });
  } else if (variant === 'naruto') {
    add([0.7, 0.16, 0.6, 0, 2.78, 0, COLORS.blue], { joint: 'neck', material: 'cloth', role: 'headband' });
    add([0.28, 0.14, 0.06, 0, 2.63, 0.3, COLORS.steel], { joint: 'neck', material: 'metal', role: 'plate' });
    add([0.06, 0.04, 0.03, -0.24, 2.34, 0.3, COLORS.black], { joint: 'neck', material: 'organic', role: 'whisker' });
    add([0.06, 0.04, 0.03, 0.24, 2.34, 0.3, COLORS.black], { joint: 'neck', material: 'organic', role: 'whisker' });
  } else if (variant === 'goku') {
    add([0.72, 0.3, 0.62, 0, 2.88, 0, COLORS.black], { joint: 'neck', material: 'organic', role: 'hair' });
    add([0.2, 0.3, 0.16, -0.3, 2.95, 0, COLORS.black], { joint: 'neck', material: 'organic', role: 'hair' });
    add([0.2, 0.3, 0.16, 0.3, 2.95, 0, COLORS.black], { joint: 'neck', material: 'organic', role: 'hair' });
    add([0.72, 0.16, 0.46, 0, 1.3, 0.02, COLORS.blue], { joint: 'spine', material: 'cloth', role: 'gi' });
  } else if (variant === 'robot') {
    ctx.parts[ind.head][6] = COLORS.steel;
    ctx.parts[ind.hair][6] = COLORS.steelDark;
    add([0.16, 0.16, 0.06, 0, 2.42, 0.3, COLORS.magenta], { joint: 'neck', material: 'glow', role: 'visor' });
    add([0.2, 0.22, 0.18, 0, 2.08, 0.05, COLORS.teal], { joint: 'spine', material: 'glow', role: 'reactor' });
    add([0.06, 0.32, 0.06, 0, 2.82, 0, COLORS.steelDark], { joint: 'neck', material: 'metal', role: 'antenna' });
  } else if (variant === 'monster') {
    add([0.16, 0.34, 0.16, -0.25, 2.83, 0, COLORS.bone], { joint: 'neck', material: 'organic', role: 'horn' });
    add([0.16, 0.34, 0.16, 0.25, 2.83, 0, COLORS.bone], { joint: 'neck', material: 'organic', role: 'horn' });
    add([0.12, 0.18, 0.1, -0.38, 0.9, 0.2, COLORS.bone], { joint: 'wristL', material: 'organic', role: 'claw' });
    add([0.12, 0.18, 0.1, 0.38, 0.9, 0.2, COLORS.bone], { joint: 'wristR', material: 'organic', role: 'claw' });
  } else if (variant === 'genie') {
    add([0.9, 0.1, 0.9, 0, 3.12, 0, COLORS.gold], { joint: 'neck', material: 'metal', role: 'turban' });
    add([0.5, 0.32, 0.5, 0, 3.3, 0, COLORS.magenta], { joint: 'neck', material: 'cloth', role: 'turban' });
    add([0.08, 0.08, 0.08, 0, 3.5, 0, COLORS.gold], { joint: 'neck', material: 'metal', role: 'jewel' });
    add([0.45, 0.7, 0.35, 0, 0.48, 0, COLORS.teal], { joint: 'pelvis', material: 'glow', role: 'tail' });
  } else if (variant === 'hero') {
    add([0.5, 0.12, 0.5, 0, 2.8, 0, COLORS.red], { joint: 'neck', material: 'cloth', role: 'bandana' });
  }

  return finishModel(ctx, humanoidRig(ctx, ind, variant));
}

// ---------------------------------------------------------------------------
// Dört bacaklılar / canavarlar
// ---------------------------------------------------------------------------
function quadrupedRig(ctx, indices, variant) {
  const rig = { type: 'quadruped', root: 'root', joints: [], limbs: [], animation: {} };
  addJoint(rig, 'root', null, [indices.body], [0, 0, 0]);
  addJoint(rig, 'spine', 'root', [indices.body, indices.chest], [0, 1, 0]);
  addJoint(rig, 'neck', 'spine', [indices.neck], [0, 1.3, -0.9]);
  addJoint(rig, 'head', 'neck', [indices.head, indices.snout, indices.jaw, indices.eyeL, indices.eyeR], [0, 1.55, -1.4]);
  addJoint(rig, 'tail', 'spine', [indices.tail1], [0, 1.05, 1]);
  addJoint(rig, 'tail2', 'tail', [indices.tail2], [0, 1.05, 1.5]);
  addJoint(rig, 'tail3', 'tail2', [indices.tail3], [0, 1.0, 1.9]);
  const corners = [['FL', -1, -1], ['FR', 1, -1], ['BL', -1, 1], ['BR', 1, 1]];
  for (const [side, sx, sz] of corners) {
    addJoint(rig, `hip${side}`, 'spine', [indices[`thigh${side}`]], [sx * 0.44, 0.9, sz * 0.58]);
    addJoint(rig, `knee${side}`, `hip${side}`, [indices[`shin${side}`]], [sx * 0.44, 0.45, sz * 0.58]);
    addJoint(rig, `ankle${side}`, `knee${side}`, [indices[`paw${side}`]], [sx * 0.44, 0.1, sz * 0.58]);
    rig.limbs.push({
      id: `leg${side}`, chain: [`hip${side}`, `knee${side}`, `ankle${side}`],
      side: sx, phase: (side === 'FL' || side === 'BR') ? 0 : Math.PI, foot: `ankle${side}`
    });
  }
  if (indices.wingL) addJoint(rig, 'wingL', 'spine', [indices.wingL], [0, 1.5, 0]);
  if (indices.wingR) addJoint(rig, 'wingR', 'spine', [indices.wingR], [0, 1.5, 0]);
  rig.animation.walk = { style: 'quadruped', stride: 0.7, cadence: 2.2, armSwing: 0, bob: 0.03 };
  if (variant === 'dragon') rig.animation.fly = { style: 'quadruped', flap: 0.6, speed: 1.8 };
  return rig;
}

// Parametrik T-Rex: gerçek oranlar (L = burundan kuyruk ucuna).
// Yatay omurga, büyük/kısa kafa, kalın kuyruk, güçlü arka bacaklar, minik ön kollar.
function buildTrex(ctx) {
  const c = ctx.palette;
  const ind = {};
  const add = (part, meta) => addPart(ctx, part, meta);
  // Gövde yatay ve fıçı gibi; kalça hizası yüksekliği ~0.3L.
  ind.body = add([1.08, 0.95, 2.15, 0, 1.35, 0.15, c.primary], { joint: 'spine', material: 'organic', role: 'body' });
  ind.chest = add([1.0, 1.0, 1.05, 0, 1.38, -0.95, c.primary], { joint: 'spine', material: 'organic', role: 'chest' });
  ind.neck = add([0.72, 0.72, 0.62, 0, 1.5, -1.48, c.secondary], { joint: 'neck', material: 'organic', role: 'neck' });
  // Kafa büyük ve derin; burun kısa-geniş (kafa uzunluğunun <%40).
  ind.head = add([0.8, 0.7, 0.98, 0, 1.62, -1.98, c.primary], { joint: 'head', material: 'organic', role: 'head' });
  ind.snout = add([0.68, 0.42, 0.38, 0, 1.54, -2.5, c.secondary], { joint: 'head', material: 'organic', role: 'snout' });
  ind.jaw = add([0.62, 0.22, 0.52, 0, 1.3, -2.36, c.skin], { joint: 'head', material: 'organic', role: 'jaw' });
  ind.eyeL = add([0.1, 0.12, 0.07, -0.34, 1.78, -2.18, COLORS.black], { joint: 'head', material: 'glow', role: 'eye' });
  ind.eyeR = add([0.1, 0.12, 0.07, 0.34, 1.78, -2.18, COLORS.black], { joint: 'head', material: 'glow', role: 'eye' });
  // Sıra sıra dişler.
  for (let i = 0; i < 10; i++) {
    const side = i < 5 ? -1 : 1;
    add([0.07, 0.15, 0.07, side * (0.15 + (i % 5) * 0.04), 1.4, -2.44 + (i % 5) * 0.09, COLORS.white], { joint: 'head', material: 'organic', role: 'tooth' });
  }
  // Kuyruk: kalçada kalın, uca doğru incelir; toplam ~0.48L.
  ind.tail1 = add([0.62, 0.62, 1.15, 0, 1.28, 1.38, c.secondary], { joint: 'tail', material: 'organic', role: 'tail' });
  ind.tail2 = add([0.46, 0.46, 1.05, 0, 1.22, 2.32, c.primary], { joint: 'tail2', material: 'organic', role: 'tail' });
  ind.tail3 = add([0.3, 0.3, 1.0, 0, 1.16, 3.22, c.secondary], { joint: 'tail3', material: 'organic', role: 'tail' });
  // Güçlü arka bacaklar.
  for (const [side, sx] of [['BL', -1], ['BR', 1]]) {
    ind[`thigh${side}`] = add([0.44, 1.0, 0.62, sx * 0.5, 0.88, 0.5, c.secondary], { joint: `hip${side}`, material: 'organic', role: 'thigh' });
    ind[`shin${side}`] = add([0.34, 0.78, 0.46, sx * 0.5, 0.32, 0.56, c.primary], { joint: `knee${side}`, material: 'organic', role: 'shin' });
    ind[`paw${side}`] = add([0.42, 0.22, 0.82, sx * 0.5, 0.11, 0.78, c.secondary], { joint: `ankle${side}`, material: 'organic', role: 'paw' });
  }
  // Minik ön kollar (toplam uzunluk ~0.05L).
  for (const [side, sx] of [['FL', -1], ['FR', 1]]) {
    ind[`thigh${side}`] = add([0.2, 0.38, 0.22, sx * 0.44, 1.14, -1.16, c.secondary], { joint: `hip${side}`, material: 'organic', role: 'arm' });
    ind[`shin${side}`] = add([0.18, 0.28, 0.2, sx * 0.44, 0.95, -1.2, c.primary], { joint: `knee${side}`, material: 'organic', role: 'forearm' });
    ind[`paw${side}`] = add([0.2, 0.14, 0.24, sx * 0.44, 0.8, -1.24, c.secondary], { joint: `ankle${side}`, material: 'organic', role: 'hand' });
  }
  // Sırt dikenleri ve desen.
  for (let i = 0; i < 5; i++) {
    add([0.14, 0.2 + i * 0.03, 0.2, 0, 1.87 - i * 0.02, -0.9 + i * 0.5, c.accent], { joint: 'spine', material: 'organic', role: 'spike' });
  }
  return finishModel(ctx, quadrupedRig(ctx, ind, 'trex'));
}

// Parametrik aslan: yatay gövde, geniş göğüs, büyük yele, kısa burun, dört güçlü bacak.
function buildLion(ctx) {
  const c = ctx.palette;
  const ind = {};
  const add = (part, meta) => addPart(ctx, part, meta);
  ind.body = add([1.02, 0.9, 1.75, 0, 1.02, 0.15, c.primary], { joint: 'spine', material: 'organic', role: 'body' });
  ind.chest = add([1.0, 0.98, 0.95, 0, 1.05, -0.75, c.primary], { joint: 'spine', material: 'organic', role: 'chest' });
  ind.neck = add([0.66, 0.66, 0.5, 0, 1.28, -1.25, c.secondary], { joint: 'neck', material: 'organic', role: 'neck' });
  ind.head = add([0.66, 0.62, 0.62, 0, 1.58, -1.6, c.primary], { joint: 'head', material: 'organic', role: 'head' });
  ind.snout = add([0.42, 0.28, 0.3, 0, 1.48, -1.95, COLORS.sand], { joint: 'head', material: 'organic', role: 'snout' });
  ind.jaw = add([0.36, 0.16, 0.28, 0, 1.36, -1.93, c.secondary], { joint: 'head', material: 'organic', role: 'jaw' });
  ind.eyeL = add([0.09, 0.1, 0.06, -0.19, 1.7, -1.86, COLORS.gold], { joint: 'head', material: 'glow', role: 'eye' });
  ind.eyeR = add([0.09, 0.1, 0.06, 0.19, 1.7, -1.86, COLORS.gold], { joint: 'head', material: 'glow', role: 'eye' });
  // Yele: kafayı çevreleyen üç katman (aslanın en ayırt edici özelliği).
  add([1.15, 1.1, 0.34, 0, 1.55, -1.42, COLORS.brown], { joint: 'head', material: 'organic', role: 'mane' });
  add([0.96, 0.92, 0.3, 0, 1.55, -1.5, COLORS.goldDark], { joint: 'head', material: 'organic', role: 'mane' });
  add([0.7, 0.7, 0.26, 0, 1.55, -1.6, COLORS.brown], { joint: 'head', material: 'organic', role: 'mane' });
  add([0.2, 0.2, 0.14, -0.3, 1.9, -1.55, COLORS.sand], { joint: 'head', material: 'organic', role: 'ear' });
  add([0.2, 0.2, 0.14, 0.3, 1.9, -1.55, COLORS.sand], { joint: 'head', material: 'organic', role: 'ear' });
  ind.tail1 = add([0.22, 0.22, 0.75, 0, 1.1, 0.95, c.secondary], { joint: 'tail', material: 'organic', role: 'tail' });
  ind.tail2 = add([0.17, 0.17, 0.7, 0, 1.02, 1.55, c.primary], { joint: 'tail2', material: 'organic', role: 'tail' });
  ind.tail3 = add([0.14, 0.14, 0.6, 0, 0.95, 2.05, c.secondary], { joint: 'tail3', material: 'organic', role: 'tail' });
  add([0.26, 0.26, 0.26, 0, 1.02, 2.4, COLORS.goldDark], { joint: 'tail3', material: 'organic', role: 'tailTuft' });
  for (const [side, sx, sz] of [['FL', -1, -1], ['FR', 1, -1], ['BL', -1, 1], ['BR', 1, 1]]) {
    ind[`thigh${side}`] = add([0.3, 0.6, 0.38, sx * 0.45, 0.66, sz * 0.62, c.secondary], { joint: `hip${side}`, material: 'organic', role: 'thigh' });
    ind[`shin${side}`] = add([0.24, 0.45, 0.3, sx * 0.45, 0.24, sz * 0.64, c.primary], { joint: `knee${side}`, material: 'organic', role: 'shin' });
    ind[`paw${side}`] = add([0.32, 0.16, 0.44, sx * 0.45, 0.08, sz * 0.7, COLORS.sand], { joint: `ankle${side}`, material: 'organic', role: 'paw' });
  }
  return finishModel(ctx, quadrupedRig(ctx, ind, 'lion'));
}

// Parametrik ejderha: uzun boyun/kuyruk, boynuz, geniş kanatlar, dört bacak.
function buildDragon(ctx) {
  const c = ctx.palette;
  const ind = {};
  const add = (part, meta) => addPart(ctx, part, meta);
  ind.body = add([1.05, 0.95, 1.9, 0, 1.25, 0.2, c.primary], { joint: 'spine', material: 'organic', role: 'body' });
  ind.chest = add([1.0, 1.0, 0.95, 0, 1.28, -0.8, c.primary], { joint: 'spine', material: 'organic', role: 'chest' });
  ind.neck = add([0.6, 0.62, 0.85, 0, 1.48, -1.4, c.secondary], { joint: 'neck', material: 'organic', role: 'neck' });
  ind.head = add([0.66, 0.6, 0.86, 0, 1.6, -1.95, c.primary], { joint: 'head', material: 'organic', role: 'head' });
  ind.snout = add([0.48, 0.3, 0.38, 0, 1.5, -2.45, c.secondary], { joint: 'head', material: 'organic', role: 'snout' });
  ind.jaw = add([0.42, 0.16, 0.34, 0, 1.36, -2.42, c.secondary], { joint: 'head', material: 'organic', role: 'jaw' });
  ind.eyeL = add([0.09, 0.1, 0.06, -0.2, 1.73, -2.25, COLORS.electric], { joint: 'head', material: 'glow', role: 'eye' });
  ind.eyeR = add([0.09, 0.1, 0.06, 0.2, 1.73, -2.25, COLORS.electric], { joint: 'head', material: 'glow', role: 'eye' });
  // Boynuzlar.
  add([0.12, 0.4, 0.14, -0.24, 2.02, -1.92, COLORS.bone], { joint: 'head', material: 'organic', role: 'horn' });
  add([0.12, 0.4, 0.14, 0.24, 2.02, -1.92, COLORS.bone], { joint: 'head', material: 'organic', role: 'horn' });
  // Kanatlar: iki büyük kanat + kemik çıtaları.
  ind.wingL = add([2.2, 0.1, 1.1, -1.35, 1.9, 0.15, c.secondary], { joint: 'wingL', material: 'organic', role: 'wing' });
  ind.wingR = add([2.2, 0.1, 1.1, 1.35, 1.9, 0.15, c.secondary], { joint: 'wingR', material: 'organic', role: 'wing' });
  add([0.16, 0.16, 1.2, -2.1, 1.9, 0.2, COLORS.bone], { joint: 'wingL', material: 'organic', role: 'wingBone' });
  add([0.16, 0.16, 1.2, 2.1, 1.9, 0.2, COLORS.bone], { joint: 'wingR', material: 'organic', role: 'wingBone' });
  ind.tail1 = add([0.5, 0.5, 1.0, 0, 1.15, 1.5, c.secondary], { joint: 'tail', material: 'organic', role: 'tail' });
  ind.tail2 = add([0.36, 0.36, 1.0, 0, 1.05, 2.4, c.primary], { joint: 'tail2', material: 'organic', role: 'tail' });
  ind.tail3 = add([0.22, 0.22, 1.0, 0, 0.96, 3.3, c.secondary], { joint: 'tail3', material: 'organic', role: 'tail' });
  add([0.34, 0.1, 0.5, 0, 0.96, 3.9, c.accent], { joint: 'tail3', material: 'organic', role: 'tailSpade' });
  for (const [side, sx, sz] of [['FL', -1, -1], ['FR', 1, -1], ['BL', -1, 1], ['BR', 1, 1]]) {
    ind[`thigh${side}`] = add([0.3, 0.55, 0.36, sx * 0.48, 0.6, sz * 0.62, c.secondary], { joint: `hip${side}`, material: 'organic', role: 'thigh' });
    ind[`shin${side}`] = add([0.24, 0.4, 0.3, sx * 0.48, 0.22, sz * 0.64, c.primary], { joint: `knee${side}`, material: 'organic', role: 'shin' });
    ind[`paw${side}`] = add([0.32, 0.14, 0.42, sx * 0.48, 0.07, sz * 0.7, COLORS.bone], { joint: `ankle${side}`, material: 'organic', role: 'paw' });
  }
  for (let i = 0; i < 5; i++) {
    add([0.16, 0.24 + i * 0.02, 0.2, 0, 1.8 - i * 0.02, -0.7 + i * 0.45, c.accent], { joint: 'spine', material: 'glow', role: 'spike' });
  }
  return finishModel(ctx, quadrupedRig(ctx, ind, 'dragon'));
}

function buildQuadruped(ctx) {
  const c = ctx.palette;
  const variant = ctx.plan.template;
  const ind = {};
  const add = (part, meta) => addPart(ctx, part, meta);
  const big = variant === 'trex' ? 1.35 : 1;
  ind.body = add([1.0 * big, 0.82 * big, 1.75 * big, 0, 1.02, 0, c.primary], { joint: 'spine', material: 'organic', role: 'body' });
  ind.chest = add([0.92 * big, 0.78 * big, 0.8 * big, 0, 1.1, -0.75 * big, c.primary], { joint: 'spine', material: 'organic', role: 'chest' });
  ind.neck = add([0.55 * big, 0.6 * big, 0.6 * big, 0, 1.38, -1.05 * big, c.secondary], { joint: 'neck', material: 'organic', role: 'neck' });
  ind.head = add([0.66 * big, 0.62 * big, 0.62 * big, 0, 1.62, -1.5 * big, c.primary], { joint: 'head', material: 'organic', role: 'head' });
  ind.snout = add([0.44 * big, 0.26 * big, 0.3 * big, 0, 1.52, -1.88 * big, c.secondary], { joint: 'head', material: 'organic', role: 'snout' });
  ind.jaw = add([0.4 * big, 0.16 * big, 0.32 * big, 0, 1.38, -1.9 * big, c.skin], { joint: 'head', material: 'organic', role: 'jaw' });
  ind.eyeL = add([0.1, 0.11, 0.06, -0.2, 1.73, -1.78 * big, COLORS.black], { joint: 'head', material: 'glow', role: 'eye' });
  ind.eyeR = add([0.1, 0.11, 0.06, 0.2, 1.73, -1.78 * big, COLORS.black], { joint: 'head', material: 'glow', role: 'eye' });
  ind.tail1 = add([0.25, 0.25, 0.7, 0, 1.05, 1.05 * big, c.secondary], { joint: 'tail', material: 'organic', role: 'tail' });
  ind.tail2 = add([0.18, 0.18, 0.65, 0, 1.0, 1.65 * big, c.primary], { joint: 'tail2', material: 'organic', role: 'tail' });
  ind.tail3 = add([0.13, 0.13, 0.55, 0, 0.95, 2.15 * big, c.secondary], { joint: 'tail3', material: 'organic', role: 'tail' });
  for (const [side, sx, sz] of [['FL', -1, -1], ['FR', 1, -1], ['BL', -1, 1], ['BR', 1, 1]]) {
    ind[`thigh${side}`] = add([0.3 * big, 0.55 * big, 0.34 * big, sx * 0.46, 0.62, sz * 0.58, c.secondary], { joint: `hip${side}`, material: 'organic', role: 'thigh' });
    ind[`shin${side}`] = add([0.24 * big, 0.42 * big, 0.28 * big, sx * 0.46, 0.22, sz * 0.62, c.primary], { joint: `knee${side}`, material: 'organic', role: 'shin' });
    ind[`paw${side}`] = add([0.3 * big, 0.14 * big, 0.42 * big, sx * 0.46, 0.07, sz * 0.68, c.secondary], { joint: `ankle${side}`, material: 'organic', role: 'paw' });
  }

  if (variant === 'lion') {
    add([1.3, 1.15, 0.35, 0, 1.6, -1.25, COLORS.brown], { joint: 'head', material: 'organic', role: 'mane' });
    add([1.0, 0.85, 0.25, 0, 1.55, -1.05, COLORS.goldDark], { joint: 'head', material: 'organic', role: 'mane' });
    add([0.2, 0.2, 0.14, -0.32, 1.5, -1.55, COLORS.sand], { joint: 'head', material: 'organic', role: 'ear' });
    add([0.2, 0.2, 0.14, 0.32, 1.5, -1.55, COLORS.sand], { joint: 'head', material: 'organic', role: 'ear' });
    add([0.16, 0.16, 0.14, 0, 1.42, -1.52, COLORS.goldDark], { joint: 'head', material: 'organic', role: 'nose' });
    add([0.22, 0.22, 0.22, 0, 1.0, 2.38, COLORS.goldDark], { joint: 'tail3', material: 'organic', role: 'tailTuft' });
  } else if (variant === 'wolf') {
    add([0.22, 0.34, 0.16, -0.27, 1.82, -1.35, c.secondary], { joint: 'head', material: 'organic', role: 'ear' });
    add([0.22, 0.34, 0.16, 0.27, 1.82, -1.35, c.secondary], { joint: 'head', material: 'organic', role: 'ear' });
    add([0.16, 0.14, 0.2, 0, 1.48, -1.98, COLORS.black], { joint: 'head', material: 'organic', role: 'nose' });
    add([0.3, 0.3, 0.45, 0, 1.0, 2.3, c.secondary], { joint: 'tail3', material: 'organic', role: 'tailTuft' });
  } else if (variant === 'dragon') {
    ind.wingL = add([1.7, 0.1, 0.95, -1.15, 1.72, 0.1, c.secondary], { joint: 'wingL', material: 'organic', role: 'wing' });
    ind.wingR = add([1.7, 0.1, 0.95, 1.15, 1.72, 0.1, c.secondary], { joint: 'wingR', material: 'organic', role: 'wing' });
    add([0.16, 0.42, 0.16, -0.28, 2.0, -1.35, COLORS.bone], { joint: 'head', material: 'organic', role: 'horn' });
    add([0.16, 0.42, 0.16, 0.28, 2.0, -1.35, COLORS.bone], { joint: 'head', material: 'organic', role: 'horn' });
    add([0.12, 0.12, 3.0, 0, 1.1, 2.35, c.primary], { joint: 'tail3', material: 'organic', role: 'tail' });
  } else if (variant === 'trex') {
    // T-Rex: büyük kafa, küçük kollar, kalın arka bacaklar.
    add([0.16, 0.46, 0.16, -0.34, 1.35, -1.15, c.secondary], { joint: 'spine', material: 'organic', role: 'arm' });
    add([0.16, 0.46, 0.16, 0.34, 1.35, -1.15, c.secondary], { joint: 'spine', material: 'organic', role: 'arm' });
    add([0.12, 0.18, 0.22, 0, 1.35, -2.08, COLORS.white], { joint: 'head', material: 'organic', role: 'tooth' });
    add([0.12, 0.18, 0.22, 0.17, 1.35, -2.08, COLORS.white], { joint: 'head', material: 'organic', role: 'tooth' });
  }

  return finishModel(ctx, quadrupedRig(ctx, ind, variant));
}

function buildGodzilla(ctx) {
  const c = ctx.palette;
  const ind = {};
  const add = (part, meta) => addPart(ctx, part, meta);
  ind.pelvis = add([1.1, 0.45, 0.8, 0, 1.1, 0, c.primary], { joint: 'pelvis', material: 'organic', role: 'pelvis' });
  ind.belt = add([1.0, 0.2, 0.7, 0, 0.9, 0, c.secondary], { joint: 'pelvis', material: 'organic', role: 'belt' });
  ind.torso = add([1.25, 1.4, 0.85, 0, 2.0, -0.1, c.primary], { joint: 'spine', material: 'organic', role: 'torso' });
  ind.chest = add([1.1, 0.45, 0.8, 0, 2.55, -0.21, c.secondary], { joint: 'spine', material: 'organic', role: 'chest' });
  ind.neck = add([0.7, 0.5, 0.7, 0, 2.95, -0.15, c.primary], { joint: 'neck', material: 'organic', role: 'neck' });
  ind.head = add([0.78, 0.62, 0.75, 0, 3.25, -0.35, c.primary], { joint: 'neck', material: 'organic', role: 'head' });
  ind.hair = add([0.6, 0.2, 0.5, 0, 3.58, -0.2, c.secondary], { joint: 'neck', material: 'organic', role: 'brow' });
  ind.eyeL = add([0.12, 0.1, 0.07, -0.22, 3.32, -0.7, COLORS.electric], { joint: 'neck', material: 'glow', role: 'eye' });
  ind.eyeR = add([0.12, 0.1, 0.07, 0.22, 3.32, -0.7, COLORS.electric], { joint: 'neck', material: 'glow', role: 'eye' });
  ind.tail = add([0.38, 0.4, 2.5, 0, 0.8, 1.6, c.primary], { joint: 'root', material: 'organic', role: 'tail' });
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? -1 : 1;
    ind[`shoulderPad${side}`] = add([0.35, 0.3, 0.4, s * 0.72, 2.45, 0, c.secondary], { joint: `shoulder${side}`, material: 'organic', role: 'shoulder' });
    ind[`arm${side}`] = add([0.3, 0.85, 0.32, s * 0.85, 2.0, -0.1, c.primary], { joint: `shoulder${side}`, material: 'organic', role: 'arm' });
    ind[`forearm${side}`] = add([0.26, 0.7, 0.28, s * 0.92, 1.45, -0.1, c.secondary], { joint: `elbow${side}`, material: 'organic', role: 'forearm' });
    ind[`hand${side}`] = add([0.34, 0.2, 0.4, s * 0.95, 1.08, -0.1, c.primary], { joint: `wrist${side}`, material: 'organic', role: 'hand' });
    ind[`thigh${side}`] = add([0.38, 0.75, 0.45, s * 0.3, 0.62, 0, c.primary], { joint: `hip${side}`, material: 'organic', role: 'thigh' });
    ind[`shin${side}`] = add([0.32, 0.55, 0.4, s * 0.3, 0.24, 0.05, c.secondary], { joint: `knee${side}`, material: 'organic', role: 'shin' });
    ind[`foot${side}`] = add([0.42, 0.18, 0.62, s * 0.3, 0.08, 0.1, c.primary], { joint: `ankle${side}`, material: 'organic', role: 'foot' });
  }
  for (let i = 0; i < 4; i++) {
    add([0.16, 0.5 + i * 0.12, 0.22, 0, 2.75 - i * 0.45, 0.42, c.accent], { joint: 'spine', material: 'glow', role: 'dorsalPlate' });
  }
  return finishModel(ctx, humanoidRig(ctx, ind, 'godzilla'));
}

// ---------------------------------------------------------------------------
// Araçlar ve inşaatlar
// ---------------------------------------------------------------------------
function vehicleRig(ctx, ind, type) {
  const rig = { type: 'vehicle', root: 'root', joints: [], limbs: [], animation: {} };
  addJoint(rig, 'root', null, [ind.hull || ind.chassis], [0, 0, 0]);
  addJoint(rig, 'body', 'root', [ind.hull, ind.cabin].filter((v) => v >= 0), [0, 0.6, 0]);
  for (const side of ['L', 'R']) {
    addJoint(rig, `track${side}`, 'body', ind[`track${side}`] ? [ind[`track${side}`]] : [], [side === 'L' ? -1 : 1, 0.4, 0]);
    for (let i = 0; i < 4; i++) {
      const wheel = ind[`wheel${side}${i}`];
      if (wheel >= 0) addJoint(rig, `wheel${side}${i}`, `track${side}`, [wheel], [side === 'L' ? -1 : 1, 0.35, -1.2 + i * 0.8]);
    }
  }
  if (ind.turret) addJoint(rig, 'turret', 'body', [ind.turret], [0, 1.2, 0]);
  if (ind.barrel) addJoint(rig, 'barrel', ind.turret ? 'turret' : 'body', [ind.barrel], [0, 1.3, -1]);
  rig.animation.roll = { style: type, wheelSpin: 1 };
  return rig;
}

function buildTank(ctx) {
  const c = ctx.palette;
  const ind = {};
  const add = (part, meta) => addPart(ctx, part, meta);
  ind.hull = add([2.1, 0.62, 3.5, 0, 0.68, 0, c.primary], { joint: 'body', material: 'metal', role: 'hull' });
  ind.chassis = add([1.8, 0.26, 3.2, 0, 0.34, 0, c.secondary], { joint: 'body', material: 'metal', role: 'chassis' });
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? -1 : 1;
    ind[`track${side}`] = add([0.42, 0.55, 3.7, s * 1.05, 0.36, 0, COLORS.dark], { joint: `track${side}`, material: 'metal', role: 'track' });
    for (let i = 0; i < 4; i++) {
      ind[`wheel${side}${i}`] = add([0.3, 0.3, 0.3, s * 1.08, 0.32, -1.2 + i * 0.8, COLORS.steelDark], { joint: `wheel${side}${i}`, material: 'metal', role: 'wheel' });
    }
    add([0.2, 0.2, 1.2, s * 1.25, 0.62, 0.6, c.secondary], { joint: `track${side}`, material: 'metal', role: 'skirt' });
  }
  ind.cabin = add([1.2, 0.25, 1.2, 0, 1.05, 0.25, c.secondary], { joint: 'body', material: 'metal', role: 'deck' });
  ind.turret = add([1.0, 0.58, 1.25, 0, 1.3, 0.05, c.primary], { joint: 'turret', material: 'metal', role: 'turret' });
  ind.barrel = add([0.22, 0.22, 2.05, 0, 1.36, -1.55, c.secondary], { joint: 'barrel', material: 'metal', role: 'barrel' });
  add([0.32, 0.32, 0.18, 0, 1.36, -2.6, COLORS.steelDark], { joint: 'barrel', material: 'metal', role: 'muzzle' });
  add([0.32, 0.14, 0.32, 0.25, 1.66, 0.2, c.accent], { joint: 'turret', material: 'metal', role: 'hatch' });
  add([0.05, 0.7, 0.05, 0.55, 1.55, 0.45, COLORS.steel], { joint: 'turret', material: 'metal', role: 'antenna' });
  add([0.18, 0.12, 0.08, -0.6, 0.9, -1.72, COLORS.gold], { joint: 'body', material: 'glow', role: 'light' });
  add([0.18, 0.12, 0.08, 0.6, 0.9, -1.72, COLORS.gold], { joint: 'body', material: 'glow', role: 'light' });
  return finishModel(ctx, vehicleRig(ctx, ind, 'tank'));
}

function buildCar(ctx) {
  const c = ctx.palette;
  const ind = {};
  const add = (part, meta) => addPart(ctx, part, meta);
  ind.hull = add([1.9, 0.5, 3.5, 0, 0.62, 0, c.primary], { joint: 'body', material: 'metal', role: 'chassis' });
  ind.chassis = add([1.7, 0.2, 3.2, 0, 0.32, 0, c.secondary], { joint: 'body', material: 'metal', role: 'underbody' });
  ind.cabin = add([1.55, 0.5, 1.55, 0, 1.1, 0.15, c.primary], { joint: 'body', material: 'metal', role: 'cabin' });
  add([1.3, 0.36, 0.06, 0, 1.13, -0.64, COLORS.glass], { joint: 'body', material: 'glass', role: 'windshield' });
  add([1.3, 0.34, 0.06, 0, 1.13, 0.94, COLORS.glass], { joint: 'body', material: 'glass', role: 'rearGlass' });
  add([1.65, 0.14, 0.16, 0, 0.92, -1.78, c.secondary], { joint: 'body', material: 'metal', role: 'bumper' });
  add([1.65, 0.14, 0.16, 0, 0.92, 1.78, c.secondary], { joint: 'body', material: 'metal', role: 'bumper' });
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? -1 : 1;
    ind[`track${side}`] = add([0.22, 0.36, 2.9, s * 0.56, 0.38, 0, c.secondary], { joint: `track${side}`, material: 'metal', role: 'side' });
    for (let i = 0; i < 4; i++) {
      ind[`wheel${side}${i}`] = add([0.42, 0.42, 0.28, s * 0.98, 0.36, -1.2 + i * 0.8, COLORS.black], { joint: `wheel${side}${i}`, material: 'metal', role: 'wheel' });
    }
    add([0.22, 0.12, 0.08, s * 0.55, 0.78, -1.76, COLORS.gold], { joint: 'body', material: 'glow', role: 'headlight' });
    add([0.22, 0.12, 0.08, s * 0.55, 0.78, 1.76, COLORS.red], { joint: 'body', material: 'glow', role: 'taillight' });
  }
  add([1.45, 0.08, 0.3, 0, 1.42, 1.2, c.secondary], { joint: 'body', material: 'metal', role: 'spoiler' });
  add([0.08, 0.24, 0.12, -0.62, 1.3, 1.2, c.accent], { joint: 'body', material: 'metal', role: 'spoilerMount' });
  add([0.08, 0.24, 0.12, 0.62, 1.3, 1.2, c.accent], { joint: 'body', material: 'metal', role: 'spoilerMount' });
  return finishModel(ctx, vehicleRig(ctx, ind, 'car'));
}

function buildWall(ctx) {
  const c = ctx.palette;
  const rig = { type: 'static', root: 'root', joints: [], limbs: [], animation: {} };
  const indices = [];
  for (let row = 0; row < 4; row++) {
    const offset = row % 2 ? 0.24 : -0.24;
    for (let col = 0; col < 4; col++) {
      const idx = addPart(ctx, [
        0.7, 0.42, 0.5, offset + (col - 1.5) * 0.76, 0.24 + row * 0.43, 0,
        row % 2 ? c.primary : c.secondary
      ], { joint: 'root', material: 'stone', role: 'brick' });
      indices.push(idx);
    }
  }
  for (let i = 0; i < 4; i++) {
    addPart(ctx, [0.55, 0.36, 0.6, -1.14 + i * 0.76, 2.04, 0, c.accent], { joint: 'root', material: 'stone', role: 'crenellation' });
  }
  addPart(ctx, [3.5, 0.28, 0.8, 0, 0.14, 0, c.secondary], { joint: 'root', material: 'stone', role: 'foundation' });
  for (const x of [-1.55, 1.55]) addPart(ctx, [0.18, 2.0, 0.2, x, 1.0, 0.25, c.accent], { joint: 'root', material: 'metal', role: 'buttress' });
  addJoint(rig, 'root', null, indices, [0, 0, 0]);
  rig.animation.idle = { style: 'static' };
  return finishModel(ctx, rig);
}

function buildTower(ctx) {
  const c = ctx.palette;
  const rig = { type: 'static', root: 'root', joints: [], limbs: [], animation: {} };
  addPart(ctx, [3.2, 0.35, 3.2, 0, 0.18, 0, c.secondary], { joint: 'root', material: 'stone', role: 'base' });
  for (let i = 0; i < 4; i++) {
    addPart(ctx, [2.6 - i * 0.15, 1.0, 2.6 - i * 0.15, 0, 0.85 + i * 1.0, 0, i % 2 ? c.primary : c.secondary], { joint: 'root', material: 'stone', role: 'body' });
  }
  addPart(ctx, [2.9, 0.3, 2.9, 0, 4.4, 0, c.accent], { joint: 'root', material: 'stone', role: 'top' });
  for (const [x, z] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) {
    addPart(ctx, [0.35, 0.3, 0.35, x, 4.7, z, c.secondary], { joint: 'root', material: 'stone', role: 'crenellation' });
  }
  for (let i = 0; i < 3; i++) {
    addPart(ctx, [0.3, 0.5, 0.08, 0, 1.2 + i * 1.0, -1.32, COLORS.glass], { joint: 'root', material: 'glow', role: 'window' });
    addPart(ctx, [0.08, 0.5, 0.3, 1.32, 1.2 + i * 1.0, 0, COLORS.glass], { joint: 'root', material: 'glow', role: 'window' });
  }
  addPart(ctx, [0.08, 1.4, 0.08, 0, 5.4, 0, COLORS.steel], { joint: 'root', material: 'metal', role: 'flagPole' });
  addPart(ctx, [0.8, 0.45, 0.04, 0.4, 5.9, 0, COLORS.red], { joint: 'root', material: 'cloth', role: 'flag' });
  addJoint(rig, 'root', null, [], [0, 0, 0]);
  return finishModel(ctx, rig);
}

function buildTurret(ctx) {
  const c = ctx.palette;
  const ind = {};
  const add = (part, meta) => addPart(ctx, part, meta);
  ind.hull = add([1.5, 0.32, 1.5, 0, 0.18, 0, c.secondary], { joint: 'root', material: 'metal', role: 'base' });
  ind.chassis = add([1.0, 0.55, 1.0, 0, 0.6, 0, c.primary], { joint: 'root', material: 'metal', role: 'pedestal' });
  ind.turret = add([0.9, 0.55, 1.0, 0, 1.12, 0, c.primary], { joint: 'turret', material: 'metal', role: 'housing' });
  ind.barrel = add([0.2, 0.2, 1.5, 0, 1.16, -1.0, c.secondary], { joint: 'barrel', material: 'metal', role: 'barrel' });
  ind.cabin = add([0.65, 0.2, 0.7, 0, 1.45, 0.15, c.secondary], { joint: 'turret', material: 'metal', role: 'hatch' });
  add([0.18, 0.18, 0.12, 0, 1.18, -1.78, COLORS.gold], { joint: 'barrel', material: 'glow', role: 'muzzle' });
  for (const [x, z] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) {
    add([0.2, 0.4, 0.2, x, 0.3, z, c.accent], { joint: 'root', material: 'metal', role: 'leg' });
  }
  const rig = { type: 'static', root: 'root', joints: [], limbs: [], animation: {} };
  addJoint(rig, 'root', null, [ind.hull, ind.chassis], [0, 0, 0]);
  addJoint(rig, 'turret', 'root', [ind.turret, ind.cabin], [0, 1.1, 0]);
  addJoint(rig, 'barrel', 'turret', [ind.barrel], [0, 1.15, -1]);
  return finishModel(ctx, rig);
}

// ---------------------------------------------------------------------------
// Elde tutulan silahlar / enerji eşyaları
// ---------------------------------------------------------------------------
function heldRig() {
  const rig = { type: 'held', root: 'root', joints: [], limbs: [], animation: {} };
  addJoint(rig, 'root', null, [], [0, 0, 0]);
  return rig;
}

function buildGun(ctx) {
  const c = ctx.palette;
  const template = ctx.plan.template;
  const rig = heldRig();
  const parts = [];
  const add = (part, meta) => {
    const index = addPart(ctx, part, { joint: 'root', material: 'metal', ...meta });
    parts.push(index);
    return index;
  };
  if (template === 'minigun') {
    add([0.48, 0.48, 0.75, 0, 0, 0.15, c.primary], { role: 'receiver' });
    add([0.66, 0.66, 0.12, 0, 0, 0.55, c.secondary], { role: 'barrelRing' });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add([0.12, 0.12, 1.55, Math.cos(a) * 0.22, Math.sin(a) * 0.22, 1.18, COLORS.steel], { role: 'barrel' });
    }
    add([0.42, 0.42, 0.2, 0, 0, 1.48, c.secondary], { role: 'muzzle' });
    add([0.4, 0.36, 0.6, -0.34, -0.28, 0.32, c.secondary], { role: 'ammoBox' });
    add([0.12, 0.32, 0.12, 0.15, -0.42, 0.05, c.accent], { role: 'grip' });
    add([0.14, 0.34, 0.14, -0.34, -0.5, 0.4, c.accent], { role: 'handle' });
    add([0.1, 0.12, 0.4, 0.24, 0.28, 0.2, c.accent], { role: 'sight' });
  } else if (template === 'shotgun') {
    add([0.2, 0.24, 1.4, 0, 0, 0.35, c.primary], { role: 'receiver' });
    add([0.1, 0.1, 1.5, -0.07, 0.05, 1.15, COLORS.steel], { role: 'barrel' });
    add([0.1, 0.1, 1.5, 0.07, 0.05, 1.15, COLORS.steel], { role: 'barrel' });
    add([0.12, 0.1, 0.9, 0, -0.11, 0.95, c.secondary], { role: 'pump' });
    add([0.14, 0.36, 0.16, 0, -0.28, 0.2, c.accent], { role: 'grip' });
    add([0.16, 0.28, 0.6, 0, 0, -0.35, c.secondary], { role: 'stock' });
    add([0.04, 0.04, 0.04, -0.07, 0.13, 1.9, COLORS.white], { role: 'sight' });
    add([0.04, 0.04, 0.04, 0.07, 0.13, 1.9, COLORS.white], { role: 'sight' });
  } else if (template === 'sniper') {
    add([0.18, 0.2, 1.8, 0, 0, 0.5, c.primary], { role: 'body' });
    add([0.08, 0.08, 1.7, 0, 0.03, 1.6, COLORS.steel], { role: 'barrel' });
    add([0.3, 0.22, 0.9, 0, 0.24, 0.55, c.secondary], { role: 'scope' });
    add([0.12, 0.12, 0.08, 0, 0.24, 1.02, COLORS.teal], { role: 'lens' });
    add([0.14, 0.34, 0.16, 0, -0.28, 0.35, c.accent], { role: 'grip' });
    add([0.16, 0.3, 0.75, 0, 0, -0.55, c.secondary], { role: 'stock' });
    add([0.05, 0.5, 0.05, -0.2, -0.3, 0.2, c.accent], { role: 'bipod' });
    add([0.05, 0.5, 0.05, 0.2, -0.3, 0.2, c.accent], { role: 'bipod' });
  } else if (template === 'laser') {
    add([0.3, 0.3, 1.2, 0, 0, 0.2, c.primary], { role: 'receiver' });
    add([0.18, 0.18, 1.5, 0, 0, 1.0, c.secondary], { role: 'barrel' });
    add([0.36, 0.36, 0.1, 0, 0, 0.55, COLORS.teal], { role: 'coil', material: 'glow' });
    add([0.36, 0.36, 0.1, 0, 0, 0.8, COLORS.teal], { role: 'coil', material: 'glow' });
    add([0.42, 0.42, 0.12, 0, 0, 1.78, COLORS.ice], { role: 'lens', material: 'glow' });
    add([0.18, 0.32, 0.18, 0, -0.32, 0.3, c.accent], { role: 'grip' });
    add([0.14, 0.12, 0.5, 0, 0.25, 0.2, c.active || c.accent], { role: 'cell', material: 'glow' });
  } else if (template === 'bow') {
    add([0.09, 1.6, 0.12, 0, 0, 0, c.primary], { role: 'limb', material: 'wood' });
    add([0.09, 0.72, 0.12, -0.18, 0.52, 0, c.primary], { role: 'limb', material: 'wood' });
    add([0.09, 0.72, 0.12, -0.18, -0.52, 0, c.primary], { role: 'limb', material: 'wood' });
    add([0.02, 1.5, 0.02, -0.1, 0, 0, COLORS.white], { role: 'string', material: 'cloth' });
    add([0.05, 0.05, 1.1, 0, 0, 0.55, COLORS.steel], { role: 'arrow' });
    add([0.14, 0.14, 0.14, 0, 0, 0, c.accent], { role: 'grip' });
  } else if (template === 'arrow') {
    add([0.05, 0.05, 1.8, 0, 0, 0.5, COLORS.wood], { role: 'shaft', material: 'wood' });
    add([0.14, 0.14, 0.28, 0, 0, 1.42, COLORS.steel], { role: 'head' });
    add([0.24, 0.02, 0.35, 0, 0, -0.3, COLORS.white], { role: 'fletching' });
    add([0.24, 0.02, 0.35, 0, 0, -0.03, COLORS.white], { role: 'fletching' });
  } else if (template === 'bazooka') {
    add([0.42, 0.42, 2.05, 0, 0, 0.35, c.primary], { role: 'tube' });
    add([0.55, 0.55, 0.28, 0, 0, 1.45, c.secondary], { role: 'muzzle' });
    add([0.2, 0.34, 0.2, 0, -0.36, 0.4, c.secondary], { role: 'grip' });
    add([0.18, 0.4, 0.16, 0, 0.3, 0.25, c.accent], { role: 'sight' });
    add([0.1, 0.1, 0.1, 0.25, 0.15, 1.58, COLORS.gold], { role: 'rocketTip', material: 'glow' });
  } else if (template === 'launcher') {
    add([0.52, 0.52, 2.0, 0, 0, 0.35, c.primary], { role: 'tube' });
    add([0.72, 0.72, 0.38, 0, 0, 1.45, c.secondary], { role: 'muzzle' });
    add([0.38, 0.38, 0.5, 0, 0, 1.72, COLORS.gold], { role: 'creatureEmblem', material: 'glow' });
    add([0.18, 0.38, 0.18, 0, -0.38, 0.35, c.secondary], { role: 'grip' });
    add([0.18, 0.3, 0.8, 0, 0, -0.7, c.secondary], { role: 'stock' });
    add([0.14, 0.14, 0.35, 0.25, 0.3, 0.15, c.accent], { role: 'scope' });
  } else {
    // pistol / rifle varsayılan gövdesi
    const rifle = template === 'rifle';
    add([rifle ? 0.18 : 0.16, rifle ? 0.2 : 0.18, rifle ? 1.6 : 0.8, 0, 0, 0.3, c.primary], { role: 'receiver' });
    add([0.08, 0.08, rifle ? 1.4 : 0.6, 0, 0.02, rifle ? 1.6 : 0.9, COLORS.steel], { role: 'barrel' });
    add([rifle ? 0.16 : 0.12, rifle ? 0.28 : 0.3, 0.16, 0, -0.25, 0.2, c.accent], { role: 'grip' });
    add([rifle ? 0.18 : 0.12, 0.22, rifle ? 0.65 : 0.18, 0, -0.08, rifle ? -0.55 : 0.0, c.secondary], { role: 'stock' });
    add([0.07, 0.14, 0.45, 0, 0.1, 0.55, c.secondary], { role: 'magazine' });
    add([0.06, 0.12, 0.3, 0, 0.16, 0.4, c.accent], { role: 'sight' });
  }
  // Namlu ucundaki küçük ışık, tüm silahlarda ortak.
  add([0.08, 0.08, 0.08, 0, 0, 2.15, c.accent], { role: 'muzzleGlow', material: 'glow' });
  attachToJoint(rig, 'root', parts[0]);
  return finishModel(ctx, rig);
}

function buildMelee(ctx) {
  const c = ctx.palette;
  const template = ctx.plan.template;
  const rig = heldRig();
  const add = (part, meta = {}) => addPart(ctx, part, { joint: 'root', material: 'metal', ...meta });
  if (template === 'axe') {
    add([0.1, 0.12, 1.7, 0, 0, 0.55, COLORS.wood], { material: 'wood', role: 'handle' });
    add([0.07, 0.06, 0.8, 0, 0, 1.4, COLORS.steel], { role: 'haft' });
    add([0.65, 0.62, 0.1, 0.3, 0.12, 1.5, COLORS.steel], { role: 'head' });
    add([0.22, 0.4, 0.12, 0.58, 0.12, 1.5, COLORS.white], { role: 'edge' });
    add([0.18, 0.12, 0.12, 0, 0, 1.66, c.secondary], { role: 'collar' });
  } else if (template === 'spear') {
    add([0.08, 0.08, 2.4, 0, 0, 0.6, COLORS.wood], { material: 'wood', role: 'shaft' });
    add([0.18, 0.18, 0.55, 0, 0, 2.0, COLORS.steel], { role: 'head' });
    add([0.06, 0.32, 0.32, 0, 0, 2.32, c.accent], { material: 'glow', role: 'tip' });
    add([0.16, 0.16, 0.14, 0, 0, -0.55, c.accent], { role: 'pommel' });
  } else if (template === 'boomerang') {
    add([0.16, 0.16, 0.9, -0.3, 0, 0.1, COLORS.wood], { material: 'wood', role: 'arm' });
    add([0.9, 0.16, 0.16, -0.3, 0, 0.5, COLORS.wood], { material: 'wood', role: 'arm' });
    add([0.12, 0.12, 0.12, -0.3, 0, 0.5, c.accent], { role: 'joint' });
    add([0.2, 0.2, 0.2, -0.72, 0, 0.5, c.accent], { material: 'glow', role: 'gem' });
  } else {
    add([0.1, 0.04, 1.55, 0, 0, 0.7, COLORS.steel], { role: 'blade' });
    add([0.05, 0.16, 1.35, 0, 0, 0.75, COLORS.white], { role: 'edge' });
    add([0.44, 0.09, 0.12, 0, 0, 0.04, COLORS.gold], { role: 'guard' });
    add([0.12, 0.12, 0.42, 0, 0, -0.24, COLORS.wood], { material: 'wood', role: 'grip' });
    add([0.18, 0.18, 0.1, 0, 0, -0.48, COLORS.gold], { role: 'pommel' });
    add([0.06, 0.3, 0.3, 0, 0, 0.2, c.accent], { material: 'glow', role: 'gem' });
  }
  return finishModel(ctx, rig);
}

function buildPower(ctx) {
  const c = ctx.palette;
  const template = ctx.plan.template;
  const rig = heldRig();
  const add = (part, meta = {}) => addPart(ctx, part, { joint: 'root', material: 'metal', ...meta });
  if (template === 'pearl') {
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      if (Math.abs(x) + Math.abs(y) + Math.abs(z) > 2) continue;
      add([0.16, 0.16, 0.16, x * 0.14, y * 0.14, z * 0.14, (x + y + z) % 2 ? COLORS.void : c.accent], { material: 'glow', role: 'core' });
    }
    add([0.4, 0.4, 0.08, 0, 0, 0.18, COLORS.teal], { material: 'glow', role: 'swirl' });
    add([0.08, 0.4, 0.4, 0.18, 0, 0, COLORS.teal], { material: 'glow', role: 'swirl' });
    add([0.4, 0.08, 0.4, 0, 0.18, 0, COLORS.teal], { material: 'glow', role: 'swirl' });
  } else {
    add([0.08, 0.08, 2.2, 0, 0, 0, COLORS.wood], { material: 'wood', role: 'shaft' });
    add([0.34, 0.34, 0.34, 0, 0, 1.2, c.accent], { material: 'glow', role: 'orb' });
    add([0.12, 0.55, 0.12, 0, 0, 1.2, COLORS.gold], { role: 'ring' });
    add([0.55, 0.12, 0.12, 0, 0, 1.2, COLORS.gold], { role: 'ring' });
    add([0.12, 0.12, 0.55, 0, 0, 1.2, COLORS.gold], { role: 'ring' });
    add([0.18, 0.18, 0.18, 0, 0, 1.58, COLORS.white], { material: 'glow', role: 'crystal' });
  }
  return finishModel(ctx, rig);
}

function buildShield(ctx) {
  const c = ctx.palette;
  const rig = heldRig();
  const add = (part, meta = {}) => addPart(ctx, part, { joint: 'root', material: 'metal', ...meta });
  add([0.85, 1.0, 0.1, 0, 0.1, 0.15, c.primary], { role: 'plate' });
  add([0.65, 0.8, 0.08, 0, 0.1, 0.22, c.accent], { material: 'glow', role: 'plate' });
  add([0.3, 0.42, 0.12, 0, 0.12, 0.3, COLORS.gold], { role: 'boss' });
  add([0.12, 0.12, 0.08, 0, 0.12, 0.38, COLORS.white], { material: 'glow', role: 'gem' });
  for (const [x, y] of [[-0.36, 0.48], [0.36, 0.48], [-0.36, -0.3], [0.36, -0.3]]) {
    add([0.14, 0.14, 0.1, x, y, 0.28, c.secondary], { role: 'rivet' });
  }
  return finishModel(ctx, rig);
}

// ---------------------------------------------------------------------------
// Diğer şablonlar
// ---------------------------------------------------------------------------
function buildBomb(ctx) {
  const c = ctx.palette;
  const rig = heldRig();
  const add = (part, meta = {}) => addPart(ctx, part, { joint: 'root', material: 'metal', ...meta });
  add([0.5, 0.5, 0.5, 0, 0, 0, c.secondary], { role: 'body' });
  add([0.34, 0.34, 0.34, 0, 0.22, 0, c.primary], { role: 'cap' });
  add([0.06, 0.34, 0.06, 0, 0.45, 0, COLORS.gold], { role: 'fuse' });
  add([0.12, 0.12, 0.12, 0, 0.65, 0, COLORS.orange], { material: 'glow', role: 'spark' });
  add([0.55, 0.08, 0.12, 0, 0, 0.2, COLORS.red], { role: 'band' });
  return finishModel(ctx, rig);
}

function buildMine(ctx) {
  const c = ctx.palette;
  const rig = { type: 'static', root: 'root', joints: [], limbs: [], animation: {} };
  const add = (part, meta = {}) => addPart(ctx, part, { joint: 'root', material: 'metal', ...meta });
  add([0.9, 0.14, 0.9, 0, 0.08, 0, c.secondary], { role: 'base' });
  add([0.55, 0.12, 0.55, 0, 0.18, 0, c.primary], { role: 'plate' });
  for (const [x, z] of [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]]) {
    add([0.12, 0.1, 0.12, x, 0.24, z, COLORS.red], { material: 'glow', role: 'sensor' });
  }
  add([0.1, 0.18, 0.1, 0, 0.28, 0, c.accent], { material: 'glow', role: 'light' });
  return finishModel(ctx, rig);
}

function buildJetpack(ctx) {
  const c = ctx.palette;
  const rig = heldRig();
  const add = (part, meta = {}) => addPart(ctx, part, { joint: 'root', material: 'metal', ...meta });
  for (const side of [-1, 1]) {
    add([0.25, 0.65, 0.26, side * 0.2, 0, 0, c.primary], { role: 'tank' });
    add([0.12, 0.2, 0.12, side * 0.2, -0.42, 0, COLORS.orange], { material: 'glow', role: 'nozzle' });
    add([0.08, 0.2, 0.4, side * 0.38, 0.05, 0, c.secondary], { role: 'strap' });
  }
  add([0.7, 0.12, 0.16, 0, 0.2, 0, c.secondary], { role: 'crossbar' });
  add([0.18, 0.18, 0.18, 0, 0.32, 0.02, c.accent], { material: 'glow', role: 'control' });
  return finishModel(ctx, rig);
}

function buildDrone(ctx) {
  const c = ctx.palette;
  const rig = { type: 'hover', root: 'root', joints: [], limbs: [], animation: { hover: { height: 0.2, speed: 1.5 } } };
  const body = addPart(ctx, [0.7, 0.3, 0.7, 0, 0.6, 0, c.primary], { joint: 'root', material: 'metal', role: 'body' });
  for (const [x, z] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) {
    addPart(ctx, [0.55, 0.06, 0.55, x, 0.62, z, c.secondary], { joint: 'root', material: 'metal', role: 'rotor' });
    addPart(ctx, [0.12, 0.08, 0.12, x, 0.58, z, c.accent], { joint: 'root', material: 'glow', role: 'rotorHub' });
  }
  addPart(ctx, [0.18, 0.18, 0.18, 0, 0.42, -0.25, COLORS.glass], { joint: 'root', material: 'glow', role: 'camera' });
  addJoint(rig, 'root', null, [body], [0, 0, 0]);
  return finishModel(ctx, rig);
}

function buildProp(ctx) {
  const c = ctx.palette;
  const rig = { type: 'static', root: 'root', joints: [], limbs: [], animation: {} };
  const base = addPart(ctx, [1.2, 0.9, 1.0, 0, 0.65, 0, c.primary], { joint: 'root', material: 'metal', role: 'body' });
  addPart(ctx, [0.9, 0.5, 0.06, 0, 0.75, -0.53, c.secondary], { joint: 'root', material: 'metal', role: 'panel' });
  addPart(ctx, [0.05, 0.45, 0.05, -0.4, 1.2, -0.4, COLORS.steel], { joint: 'root', material: 'metal', role: 'antenna' });
  addPart(ctx, [0.16, 0.16, 0.16, -0.4, 1.47, -0.4, COLORS.red], { joint: 'root', material: 'glow', role: 'light' });
  for (const [x, y] of [[-0.25, 0.8], [0, 0.8], [0.25, 0.8]]) {
    addPart(ctx, [0.14, 0.14, 0.08, x, y, -0.57, COLORS.gold], { joint: 'root', material: 'metal', role: 'dial' });
  }
  addPart(ctx, [0.3, 0.3, 0.3, 0, 0.22, 0, c.secondary], { joint: 'root', material: 'metal', role: 'base' });
  addJoint(rig, 'root', null, [base], [0, 0, 0]);
  return finishModel(ctx, rig);
}

function buildGenie(ctx) {
  const c = ctx.palette;
  const rig = { type: 'hover', root: 'root', joints: [], limbs: [], animation: { hover: { height: 0.18, speed: 1.3 } } };
  const body = addPart(ctx, [0.8, 1.0, 0.5, 0, 1.5, 0, c.primary], { joint: 'root', material: 'cloth', role: 'torso' });
  addPart(ctx, [0.55, 0.55, 0.5, 0, 2.3, 0, COLORS.gold], { joint: 'root', material: 'organic', role: 'head' });
  addPart(ctx, [0.9, 0.12, 0.9, 0, 2.62, 0, COLORS.gold], { joint: 'root', material: 'metal', role: 'hat' });
  addPart(ctx, [0.25, 0.6, 0.25, -0.55, 1.6, 0, c.primary], { joint: 'root', material: 'cloth', role: 'arm' });
  addPart(ctx, [0.25, 0.6, 0.25, 0.55, 1.6, 0, c.primary], { joint: 'root', material: 'cloth', role: 'arm' });
  addPart(ctx, [0.6, 0.6, 0.4, 0, 0.65, 0, c.secondary], { joint: 'root', material: 'glow', role: 'tail' });
  addJoint(rig, 'root', null, [body], [0, 0, 0]);
  return finishModel(ctx, rig);
}

const TEMPLATE_BUILDERS = {
  humanoid: buildHumanoid, hero: buildHumanoid, zoro: buildHumanoid, luffy: buildHumanoid,
  naruto: buildHumanoid, goku: buildHumanoid, robot: buildHumanoid, monster: buildHumanoid,
  genie: buildGenie,
  quadruped: buildQuadruped, lion: buildQuadruped, wolf: buildQuadruped, trex: buildQuadruped,
  dragon: buildQuadruped, godzilla: buildGodzilla,
  tank: buildTank, car: buildCar, wall: buildWall, tower: buildTower, turret: buildTurret,
  pistol: buildGun, rifle: buildGun, sniper: buildGun, minigun: buildGun, shotgun: buildGun,
  laser: buildGun, bow: buildGun, arrow: buildGun, bazooka: buildGun, launcher: buildGun,
  sword: buildMelee, axe: buildMelee, spear: buildMelee, boomerang: buildMelee,
  staff: buildPower, orb: buildPower, pearl: buildPower, shield: buildShield,
  bomb: buildBomb, mine: buildMine, jetpack: buildJetpack, drone: buildDrone,
  prop: buildProp, pickaxe: buildMelee
};

export function buildLocalModel(plan, applied = {}) {
  const ctx = makeContext(plan, applied);
  // Parametrik aile şablonları: serbest parça listesi yerine oran tablosu.
  if (plan.template === 'trex') return buildTrex(ctx);
  if (plan.template === 'lion') return buildLion(ctx);
  if (plan.template === 'dragon') return buildDragon(ctx);
  const builder = TEMPLATE_BUILDERS[plan.template] || TEMPLATE_BUILDERS[plan.kind] || buildProp;
  return builder(ctx);
}

// ---------------------------------------------------------------------------
// Yapay zekâ modelini güvenli şemaya çevir
// ---------------------------------------------------------------------------
export function sanitizeModel(raw, plan, fallback) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.parts)) {
    return { ok: false, error: 'parts dizisi yok' };
  }
  if (raw.parts.length < 12) return { ok: false, error: 'çok az parça' };
  // Çok biçimli parça kabulü: dizi, {b,k,renk}, {size,pos,color}, {w,h,d,x,y,z}.
  const numOf = (value, fallback = 0) => {
    if (typeof value === 'string') value = value.replace(',', '.').replace(/[^0-9.+-]/g, '');
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  const readPart = (item) => {
    if (Array.isArray(item) && item.length >= 6) {
      const nums = item.slice(0, 6).map((value) => numOf(value));
      if (nums.some((value) => !Number.isFinite(value))) return null;
      return { size: nums.slice(0, 3), pos: nums.slice(3, 6), color: item[6] };
    }
    if (item && typeof item === 'object') {
      const size = item.b || item.size || [item.w, item.h, item.d];
      const pos = item.k || item.pos || [item.x, item.y, item.z];
      if (!Array.isArray(size) || !Array.isArray(pos)) return null;
      return { size, pos, color: item.renk ?? item.color ?? item.c };
    }
    return null;
  };
  const parsed = [];
  for (const item of raw.parts.slice(0, 80)) {
    const part = readPart(item);
    if (!part) continue;
    parsed.push({
      size: part.size.map((value) => Math.max(0.04, Math.abs(numOf(value, 0.1)))),
      pos: part.pos.map((value) => numOf(value)),
      color: part.color
    });
  }
  if (!parsed.length) return { ok: false, error: 'geçersiz parça' };
  // Kırpma yerine orantılı ölçek: en büyük boyut 14 m'yi aşarsa tüm model küçülür.
  const maxSize = Math.max(...parsed.flatMap((part) => part.size));
  const fit = maxSize > 14 ? 14 / maxSize : 1;
  const parts = [];
  const partMeta = [];
  for (const item of parsed) {
    parts.push([
      clamp(item.size[0] * fit, 0.04, 14), clamp(item.size[1] * fit, 0.04, 14),
      clamp(item.size[2] * fit, 0.04, 14), clamp(item.pos[0] * fit, -30, 30),
      clamp(item.pos[1] * fit, -30, 30), clamp(item.pos[2] * fit, -30, 30), parseColor(item.color)
    ]);
    const meta = Array.isArray(raw.partMeta) ? raw.partMeta[parts.length - 1] : null;
    partMeta.push({
      joint: typeof meta?.joint === 'string' ? meta.joint.slice(0, 24) : 'root',
      material: MATERIALS[meta?.material] ? meta.material : 'metal',
      role: 'ai'
    });
  }
  const rig = raw.rig && typeof raw.rig === 'object'
    ? {
      type: ['biped', 'quadruped', 'vehicle', 'held', 'static', 'hover'].includes(raw.rig.type) ? raw.rig.type : 'static',
      root: typeof raw.rig.root === 'string' ? raw.rig.root : 'root',
      joints: Array.isArray(raw.rig.joints) ? raw.rig.joints.slice(0, 40).map((joint) => ({
        id: String(joint?.id || 'root').slice(0, 24),
        parent: joint?.parent == null ? null : String(joint.parent).slice(0, 24),
        parts: Array.isArray(joint?.parts) ? joint.parts.map(Number).filter((index) => index >= 0 && index < parts.length) : [],
        pivot: Array.isArray(joint?.pivot) ? joint.pivot.slice(0, 3).map((value) => clamp(Number(value) || 0, -30, 30)) : [0, 0, 0]
      })) : [],
      limbs: Array.isArray(raw.rig.limbs) ? raw.rig.limbs.slice(0, 12) : [],
      animation: raw.rig.animation && typeof raw.rig.animation === 'object' ? raw.rig.animation : {}
    }
    : null;

  if (!rig && ['pet', 'vehicle', 'building', 'turret', 'trap'].includes(plan.kind)) {
    return { ok: false, error: 'bu tür için rig gerekli' };
  }

  const model = {
    parts,
    partMeta,
    rig: rig || fallback?.rig || { type: 'held', root: 'root', joints: [], limbs: [], animation: {} },
    palette: fallback?.palette || { primary: COLORS.steelDark, secondary: COLORS.dark, accent: COLORS.teal },
    materials: fallback?.materials || { metal: MATERIALS.metal },
    bounds: fallback?.bounds || null,
    forward: '+z',
    up: '+y',
    scale: fallback?.scale || 1,
    grounded: plan.held ? false : (fallback?.grounded ?? true),
    twin: !!fallback?.twin,
    template: plan.template,
    partCount: parts.length,
    ai: true
  };
  return { ok: true, value: model };
}

// ---------------------------------------------------------------------------
// Yürüme örnekleyici: Unity'de aynı eklem adlarına uygulanabilir.
// ---------------------------------------------------------------------------
export function sampleWalkPose(rig, phase = 0) {
  const result = { phase, joints: {}, root: { y: 0, rotation: 0 } };
  if (!rig) return result;
  const walk = rig.animation?.walk;
  if (!walk || !Array.isArray(rig.limbs)) return result;
  const style = walk.style || rig.type;
  const stride = walk.stride || 0.5;
  const cadence = walk.cadence || 1.8;
  const armSwing = walk.armSwing ?? 0.4;
  const bob = walk.bob || 0.03;
  const time = phase * cadence;
  for (const limb of rig.limbs) {
    const offset = limb.phase || 0;
    const swing = Math.sin(time + offset);
    const chain = limb.chain || [];
    if (chain[0]) result.joints[chain[0]] = [swing * stride, 0, 0];
    if (chain[1]) result.joints[chain[1]] = [Math.max(0, -swing) * stride * 1.3, 0, 0];
    if (chain[2]) result.joints[chain[2]] = [swing * stride * 0.35, 0, 0];
    if (limb.id?.startsWith('arm') && chain[0]) result.joints[chain[0]][0] = -swing * stride * armSwing;
  }
  result.root.y = Math.abs(Math.cos(time)) * bob;
  result.root.rotation = Math.sin(time) * (style === 'quadruped' ? 0.02 : 0.01);
  return result;
}
