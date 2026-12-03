// Denetçi ajan: JSON'u, modeli ve dengeyi doğrular; onarır.
// Onarılamayan bir şey varsa `severe: true` döner ve çağıran yerel yedeğe düşer.

import { MATERIALS, behaviorEntry } from './data.js';
import { clamp } from './text.js';

const RIG_TYPES = ['biped', 'quadruped', 'vehicle', 'held', 'static', 'hover'];
const EFFECT_TYPES = [
  'rain', 'wave', 'bolt', 'quake', 'slow', 'burn', 'poison', 'chain',
  'explode', 'teleport', 'lifesteal', 'healAura', 'gravity', 'timeSlow', 'use',
  'beam', 'shield', 'spawnProjectile'
];
const EFFECT_NUMBERS = [
  'count', 'spread', 'radius', 'blast', 'speed', 'width', 'length', 'factor',
  'duration', 'dps', 'range', 'falloff', 'ratio', 'force', 'heal', 'radiusBonus'
];
const LIVING = ['pet', 'vehicle', 'building', 'turret', 'trap'];
const STAT_LIMITS = {
  damage: [1, 300], hp: [0, 5000], speed: [0, 120], cooldown: [0.04, 8],
  range: [0, 140], splash: [0, 600], spd: [0, 20], shoot: [0, 80],
  chain: [0, 10], teleport: [0, 1], shield: [0, 2000], count: [1, 24],
  spread: [0, 40], thrust: [0, 90]
};

function number(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function box(part) {
  return {
    minX: part[3] - part[0] / 2, maxX: part[3] + part[0] / 2,
    minY: part[4] - part[1] / 2, maxY: part[4] + part[1] / 2,
    minZ: part[5] - part[2] / 2, maxZ: part[5] + part[2] / 2
  };
}

function intersects(a, b, tolerance = 0.025) {
  const A = box(a); const B = box(b);
  return A.minX <= B.maxX + tolerance && A.maxX + tolerance >= B.minX
    && A.minY <= B.maxY + tolerance && A.maxY + tolerance >= B.minY
    && A.minZ <= B.maxZ + tolerance && A.maxZ + tolerance >= B.minZ;
}

function components(parts) {
  const seen = new Set();
  const groups = [];
  for (let i = 0; i < parts.length; i++) {
    if (seen.has(i)) continue;
    const stack = [i];
    const group = [];
    seen.add(i);
    while (stack.length) {
      const current = stack.pop();
      group.push(current);
      for (let j = 0; j < parts.length; j++) {
        if (!seen.has(j) && intersects(parts[current], parts[j])) {
          seen.add(j);
          stack.push(j);
        }
      }
    }
    groups.push(group);
  }
  return groups;
}

function volume(part) {
  return Math.max(0.0001, part[0] * part[1] * part[2]);
}

function largestGroup(groups, parts) {
  return groups.slice().sort((a, b) => {
    const va = a.reduce((sum, index) => sum + volume(parts[index]), 0);
    const vb = b.reduce((sum, index) => sum + volume(parts[index]), 0);
    return vb - va;
  })[0] || [];
}

function alignModel(model) {
  const issues = [];
  let parts = Array.isArray(model.parts) ? model.parts : [];
  if (parts.length > 80) {
    parts = parts.slice(0, 80);
    issues.push('parça sayısı 80 ile sınırlandı');
  }
  const meta = Array.isArray(model.partMeta) ? model.partMeta.slice(0, parts.length) : [];
  while (meta.length < parts.length) meta.push({ joint: 'root', material: 'metal', role: 'body' });

  // Parçaları temizle ve ölçüleri sınırla.
  const cleaned = [];
  const cleanedMeta = [];
  for (let i = 0; i < parts.length; i++) {
    const raw = parts[i];
    if (!Array.isArray(raw) || raw.length < 6) {
      issues.push(`parça ${i} atıldı`);
      continue;
    }
    const values = raw.slice(0, 6).map((value) => number(value, NaN));
    if (values.some((value) => !Number.isFinite(value))) {
      issues.push(`parça ${i} sayısal değil`);
      continue;
    }
    const part = [
      clamp(Math.abs(values[0]), 0.04, 14), clamp(Math.abs(values[1]), 0.04, 14),
      clamp(Math.abs(values[2]), 0.04, 14), clamp(values[3], -30, 30),
      clamp(values[4], -30, 30), clamp(values[5], -30, 30),
      Number.parseInt(String(raw[6] ?? '888888').replace('#', ''), 16) || 0x888888
    ];
    const sourceMeta = meta[i];
    cleanedMeta.push({
      joint: typeof sourceMeta?.joint === 'string' ? sourceMeta.joint : 'root',
      material: MATERIALS[sourceMeta?.material] ? sourceMeta.material : 'metal',
      role: typeof sourceMeta?.role === 'string' ? sourceMeta.role : 'body'
    });
    cleaned.push(part);
  }
  parts = cleaned;
  meta.length = 0;
  meta.push(...cleanedMeta);
  return { parts, meta, issues };
}

function padModel(model, minimum = 40) {
  const { parts, partMeta } = model;
  let guard = 0;
  while (parts.length < minimum && parts.length && guard++ < 100) {
    const parentIndex = Math.floor(parts.length / 2) % parts.length;
    const parent = parts[parentIndex];
    const base = clamp(Math.max(parent[0], parent[1], parent[2]) * 0.14, 0.045, 0.15);
    const axis = parts.length % 3;
    const sign = parts.length % 2 ? -1 : 1;
    const dims = [base, base * 0.9, base * 0.9];
    const pos = [Math.round(parent[3]*100)/100, Math.round(parent[4]*100)/100, Math.round(parent[5]*100)/100];
    pos[axis] += sign * ((parent[axis] / 2) + (dims[axis] / 2) - 0.006);
    if (model.grounded && pos[1] - dims[1] / 2 < 0) pos[1] = dims[1] / 2;
    parts.push([dims[0], dims[1], dims[2], pos[0], pos[1], pos[2], parent[6]]);
    partMeta.push({ ...(partMeta[parentIndex] || { joint: 'root', material: 'metal' }), role: 'detail' });
  }
}

function groundModel(model) {
  if (!model.parts.length) return;
  let low = Infinity;
  for (const part of model.parts) low = Math.min(low, part[4] - part[1] / 2);
  if (model.grounded && Number.isFinite(low)) {
    for (const part of model.parts) part[4] -= low;
    if (model.rig?.joints) {
      for (const joint of model.rig.joints) {
        if (!Array.isArray(joint.pivot)) joint.pivot = [0, 0, 0];
        joint.pivot[1] -= low;
      }
    }
  }
}

function reconnect(model) {
  if (model.parts.length < 2) return { repaired: 0 };
  let groups = components(model.parts);
  if (groups.length <= 1) return { repaired: 0 };
  let repaired = 0;
  for (let pass = 0; pass < 3 && groups.length > 1; pass++) {
    const main = new Set(largestGroup(groups, model.parts));
    for (const group of groups) {
      if (group === largestGroup(groups, model.parts)) continue;
      if (!group.length) continue;
      // Kopuk parçayı ana gövdeye en yakın parçaya yapıştır.
      let best = null;
      for (const index of group) {
        for (const anchor of main) {
          const a = model.parts[index]; const b = model.parts[anchor];
          const dx = a[3] - b[3]; const dz = a[5] - b[5];
          const dist = Math.abs(dx) + Math.abs(dz) + Math.abs(a[4] - b[4]);
          if (!best || dist < best.dist) best = { dist, index, anchor, dx, dy: a[4] - b[4], dz };
        }
      }
      if (!best) continue;
      const target = model.parts[best.anchor];
      const part = model.parts[best.index];
      const axis = Math.abs(best.dx) >= Math.abs(best.dz) ? 3 : 5;
      const other = axis === 3 ? 5 : 3;
      const halfTarget = axis === 3 ? target[0] / 2 : target[2] / 2;
      const halfPart = axis === 3 ? part[0] / 2 : part[2] / 2;
      const shift = (target[axis] + (best.dx >= 0 ? 1 : -1) * (halfTarget + halfPart - 0.01)) - part[axis];
      const shiftOther = (target[other] + (best.dz >= 0 ? 1 : -1) * (target[axis === 3 ? 2 : 0] / 2 + part[axis === 3 ? 2 : 0] / 2 - 0.01)) - part[other];
      // Kopuk grubun tamamını aynı vektörle taşı; parçalar birbirinden kopmasın.
      const dy = target[4] - part[4];
      for (const index of group) {
        model.parts[index][axis] += shift;
        model.parts[index][other] += shiftOther * 0.5;
        model.parts[index][4] += dy;
      }
      repaired += group.length;
      groups = components(model.parts);
      if (groups.length <= 1) break;
    }
  }
  return { repaired, connected: components(model.parts).length === 1 };
}

function repairRig(model, plan) {
  const issues = [];
  {
    if (!model.rig || typeof model.rig !== 'object') {
      model.rig = { type: 'static', root: 'root', joints: [], limbs: [], animation: {} };
      issues.push('rig oluşturuldu');
    }
    const rig = model.rig;
    if (!RIG_TYPES.includes(rig.type)) {
      rig.type = plan.held ? 'held' : 'static';
      issues.push('rig türü düzeltildi');
    }
    if (!Array.isArray(rig.joints)) rig.joints = [];
    if (!Array.isArray(rig.limbs)) rig.limbs = [];
    if (!rig.joints.some((joint) => joint.id === 'root')) {
      rig.joints.unshift({ id: 'root', parent: null, parts: model.parts.map((_, index) => index).slice(0, 1), pivot: [0, 0, 0] });
      issues.push('root eklemi eklendi');
    }
    for (const joint of rig.joints) {
      if (!Array.isArray(joint.parts)) joint.parts = [];
      joint.parts = joint.parts.filter((index) => Number.isInteger(index) && index >= 0 && index < model.parts.length);
      if (!Array.isArray(joint.pivot)) joint.pivot = [0, 0, 0];
      joint.pivot = joint.pivot.slice(0, 3).map((value) => clamp(number(value, 0), -30, 30));
      if (joint.parent && !rig.joints.some((item) => item.id === joint.parent)) joint.parent = 'root';
    }
    for (const meta of model.partMeta) {
      if (!rig.joints.some((joint) => joint.id === meta.joint)) meta.joint = 'root';
    }
    for (const limb of rig.limbs) {
      if (!Array.isArray(limb.chain)) limb.chain = [];
      limb.chain = limb.chain.filter((id) => rig.joints.some((joint) => joint.id === id));
    }
    rig.limbs = rig.limbs.filter((limb) => limb.chain.length >= 1);

    if (['pet', 'vehicle', 'turret'].includes(plan.kind)) {
      if (rig.type !== 'hover' && rig.joints.length < 2) {
        issues.push('hareketli modelde eklem eksik');
        return { issues, severe: true };
      }
      if (['biped', 'quadruped'].includes(rig.type) && rig.limbs.length < 2) {
        issues.push('insansı/yaratık modelde bacak-kol zinciri eksik');
        return { issues, severe: true };
      }
    }
  }
  return { issues, severe: false };
}

function repairStats(plan, applied) {
  const entry = behaviorEntry(plan.behaviorId) || behaviorEntry('prop');
  const stats = { ...entry.stats, ...(applied.stats || {}) };
  for (const [key, [min, max]] of Object.entries(STAT_LIMITS)) {
    stats[key] = clamp(number(stats[key], entry.stats[key] || 0), min, max);
  }
  if (LIVING.includes(plan.kind) && stats.hp < 10) stats.hp = 60;
  if (plan.kind !== 'pet' && plan.kind !== 'vehicle' && plan.kind !== 'building'
    && plan.kind !== 'turret' && plan.kind !== 'trap') {
    stats.hp = clamp(stats.hp, 0, 1000);
  }
  stats.ranged = stats.ranged ? 1 : 0;
  stats.cooldown = Math.max(0.04, stats.cooldown);
  stats.damage = Math.max(0, Math.round(stats.damage * 10) / 10);
  stats.hp = Math.round(stats.hp);
  stats.speed = Math.round(stats.speed * 10) / 10;
  stats.shoot = Math.round(stats.shoot * 10) / 10;
  stats.spd = Math.round(stats.spd * 10) / 10;

  const effects = [];
  for (const effect of applied.effects || []) {
    if (!effect || !EFFECT_TYPES.includes(effect.type)) continue;
    const clean = {
      type: effect.type,
      color: String(effect.color || '#ff6a1a').slice(0, 9)
    };
    for (const key of EFFECT_NUMBERS) {
      if (Number.isFinite(Number(effect[key]))) clean[key] = Number(effect[key]);
    }
    if (typeof effect.mode === 'string') clean.mode = effect.mode.slice(0, 20);
    if (effect.type === 'rain' || effect.type === 'bolt') clean.count = clamp(Math.round(number(clean.count, 10)), 3, 24);
    if (effect.type === 'quake' || effect.type === 'explode') clean.blast = clamp(number(clean.blast, 70), 5, 600);
    effects.push(clean);
  }
  const projectile = applied.projectile && typeof applied.projectile === 'object'
    ? {
      type: String(applied.projectile.type || 'bolt').slice(0, 20),
      color: String(applied.projectile.color || '#ffd23f').slice(0, 9),
      speed: clamp(number(applied.projectile.speed, 70), 5, 160),
      radius: clamp(number(applied.projectile.radius, 0.18), 0.05, 4)
    }
    : null;

  const attackCost = stats.damage * 1.1 + stats.splash * 0.24 + (stats.ranged ? stats.shoot * 0.65 : 0)
    + stats.chain * 10 + stats.teleport * 28 + stats.shield * 0.09;
  const minCost = Math.max(10, 18 + stats.hp * 0.1 + attackCost);
  const maxCost = Math.max(minCost + 8, minCost * 2.7 + 60);
  let cost = clamp(number(applied.cost, entry.baseCost), 10, 1500);
  if (cost < minCost) cost = Math.min(1500, Math.round(minCost / 5) * 5);
  if (cost > maxCost) cost = Math.round(maxCost / 5) * 5;
  cost = clamp(Math.round(cost / 5) * 5, 10, 1500);

  return {
    applied: { ...applied, stats, cost, effects, projectile },
    issues: stats.hp === 0 && LIVING.includes(plan.kind) ? ['can sıfırlandı'] : []
  };
}

function groundAndBounds(model, issues) {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const part of model.parts) {
    minY = Math.min(minY, part[4] - part[1] / 2);
    maxY = Math.max(maxY, part[4] + part[1] / 2);
  }
  if (model.grounded && minY < -0.06) {
    issues.push('yere gömülü parçalar yukarı alındı');
  }
  groundModel(model);
  if (model.grounded) {
    minY = Infinity;
    for (const part of model.parts) minY = Math.min(minY, part[4] - part[1] / 2);
    if (Math.abs(minY) > 0.02) issues.push('model yere oturtuldu');
  }
  const height = Math.max(0.001, maxY - minY);
  for (const part of model.parts) {
    if (part[1] > height * 1.25 && height > 0.5) {
      part[1] = height * 0.75;
      issues.push('aşırı büyük parça küçültüldü');
    }
  }
  const bounds = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  for (const part of model.parts) {
    for (let i = 0; i < 3; i++) {
      bounds.min[i] = Math.min(bounds.min[i], part[i + 3] - part[i] / 2);
      bounds.max[i] = Math.max(bounds.max[i], part[i + 3] + part[i] / 2);
    }
  }
  model.bounds = bounds;
}

// Tanınabilirlik denetimi: silüet/oran/ayırt edici özellik kontrolü.
// Onaramadığı durumu uyarı olarak döndürür; model yine oynanabilir kalır.
function recognizability(model, plan) {
  const issues = [];
  const parts = model.parts || [];
  const meta = model.partMeta || [];
  if (!parts.length) return issues;
  const extent = (indices, axis) => {
    if (!indices.length) return 0;
    let min = Infinity;
    let max = -Infinity;
    for (const index of indices) {
      const part = parts[index];
      if (!part) continue;
      min = Math.min(min, part[axis + 3] - part[axis] / 2);
      max = Math.max(max, part[axis + 3] + part[axis] / 2);
    }
    return Number.isFinite(min) ? Math.max(0, max - min) : 0;
  };
  const byRole = (roles) => parts.map((_, index) => index).filter((index) => roles.includes(meta[index]?.role));
  const total = extent(parts.map((_, index) => index), 2);
  if (!(total > 0)) return issues;

  if (plan.template === 'trex') {
    const headLen = extent(byRole(['head', 'snout', 'jaw']), 2);
    const tailLen = extent(byRole(['tail']), 2);
    const armLen = extent(byRole(['arm', 'forearm', 'hand']), 1);
    const legLen = extent(byRole(['thigh', 'shin', 'paw']), 1);
    if (headLen / total < 0.1 || headLen / total > 0.2) issues.push('T-Rex kafa oranı %15 dışında');
    if (tailLen / total < 0.36) issues.push('T-Rex kuyruğu kısa');
    if (armLen / total > 0.12) issues.push('T-Rex ön kolları uzun');
    if (legLen / total < 0.18) issues.push('T-Rex arka bacakları kısa');
  } else if (plan.template === 'lion') {
    if (!byRole(['mane']).length) issues.push('Aslan yelesi eksik');
    if (byRole(['paw']).length < 4) issues.push('Aslan dört ayaklı değil');
  } else if (plan.template === 'dragon') {
    if (!byRole(['wing']).length) issues.push('Ejderha kanadı eksik');
    if (!byRole(['horn']).length) issues.push('Ejderha boynuzu eksik');
  } else if (plan.template === 'tank') {
    if (!byRole(['track']).length) issues.push('Tank paleti eksik');
    if (!byRole(['barrel', 'muzzle']).length) issues.push('Tank namlusu eksik');
  } else if (['humanoid', 'hero', 'robot', 'monster', 'zoro', 'luffy', 'naruto', 'goku'].includes(plan.template)) {
    if (byRole(['arm', 'forearm', 'hand']).length < 2) issues.push('İnsansı kolları eksik');
    if (byRole(['thigh', 'shin', 'foot']).length < 2) issues.push('İnsansı bacakları eksik');
  }
  return issues;
}

export function audit({ plan, applied = {}, model }) {
  const issues = [];
  if (!model || !Array.isArray(model.parts)) {
    return { plan, applied, model, issues: ['model yok'], severe: true };
  }
  const working = clone(model);
  working.parts = Array.isArray(working.parts) ? working.parts : [];
  working.partMeta = Array.isArray(working.partMeta) ? working.partMeta : [];
  working.grounded = plan.held ? false : (working.grounded !== false && applied.grounded !== false);

  const initialGroups = working.parts.length ? components(working.parts) : [];
  if (initialGroups.length > 1) issues.push('kopuk parçalar birleştirildi');
  const { parts, meta, issues: alignIssues } = alignModel(working);
  working.parts = parts;
  working.partMeta = meta;
  issues.push(...alignIssues);
  if (!working.parts.length) return { plan, applied, model: working, issues: [...issues, 'geçerli parça yok'], severe: true };

  if (working.parts.length < 40) {
    padModel(working, 40);
    issues.push('model 40 parçaya tamamlandı');
  }
  if (working.parts.length > 80) working.parts = working.parts.slice(0, 80);
  working.partMeta.length = working.parts.length;

  const reconnectResult = reconnect(working);
  if (reconnectResult.repaired) issues.push(`${reconnectResult.repaired} kopuk parça bağlandı`);
  groundAndBounds(working, issues);
  issues.push(...recognizability(working, plan));
  // Renk çeşitliliği: en az 3 farklı renk yoksa detayları paletle renklendir.
  const uniqueColors = new Set(working.parts.map((part) => part[6]));
  if (uniqueColors.size < 3) {
    const palette = [applied.palette?.primary, applied.palette?.secondary, applied.palette?.accent]
      .map((value) => Number(value))
      .filter((value) => Number.isFinite(value));
    if (palette.length) {
      working.partMeta.forEach((metaItem, index) => {
        const role = metaItem?.role;
        if (['eye', 'tooth', 'visor', 'reactor', 'muzzle', 'belt', 'chest', 'spike'].includes(role)) {
          working.parts[index][6] = palette[index % palette.length];
        }
      });
      issues.push('renk çeşitliliği artırıldı');
    }
  }

  const rigResult = repairRig(working, plan);
  issues.push(...rigResult.issues);
  if (rigResult.severe) {
    return { plan, applied, model: working, issues, severe: true };
  }
  working.partMeta.forEach((metaItem, index) => {
    if (!metaItem || typeof metaItem !== 'object') working.partMeta[index] = { joint: 'root', material: 'metal', role: 'body' };
  });
  working.partCount = working.parts.length;
  working.template = plan.template;

  const statResult = repairStats(plan, applied);
  issues.push(...statResult.issues);
  const auditedPlan = { ...plan, cost: statResult.applied.cost };
  return {
    plan: auditedPlan,
    applied: statResult.applied,
    model: working,
    issues,
    severe: false
  };
}

export function validateModelShape(model) {
  if (!model || !Array.isArray(model.parts) || model.parts.length < 1) return false;
  if (model.parts.length > 80) return false;
  return model.parts.every((part) => Array.isArray(part) && part.length === 7
    && part.slice(0, 6).every(Number.isFinite) && Number.isFinite(part[6]));
}
