// Mevcut CUBEWAR sunucusu ve eski CubeMind şeması için adaptörler.
// Yeni alanlar (rig, partMeta, effects) korunur; eski alanlar bozulmaz.

const LEGACY_TYPES = new Set([
  'gun', 'rocket', 'bomb', 'melee', 'jetpack', 'pet', 'prop', 'power',
  'turret', 'trap', 'shield', 'pearl', 'launcher'
]);

const MODEL_KEYS = {
  zoro: 'zoro', luffy: 'luffy', naruto: 'naruto', goku: 'goku', hero: 'hero',
  humanoid: 'hero', monster: 'hero', golem: 'robot', robot: 'robot', genie: 'genie',
  lion: 'lion', wolf: 'wolf', trex: 'trex', dragon: 'dragon', quadruped: 'wolf',
  godzilla: 'trex', tank: 'tank', car: 'tank', wall: 'tank', tower: 'tank', turret: 'tank',
  pistol: 'pistol', rifle: 'rifle', sniper: 'rifle', minigun: 'minigun', shotgun: 'shotgun',
  laser: 'portalgun', bow: 'bow', arrow: 'bow', boomerang: 'sword',
  bazooka: 'bazooka', launcher: 'bazooka', bomb: 'bomb', mine: 'bomb',
  sword: 'sword', axe: 'axe', spear: 'spear', shield: 'shield', jetpack: 'jetpack',
  staff: 'staff', orb: 'staff', pearl: 'portalgun', drone: 'robot', prop: 'gun', pickaxe: 'pickaxe'
};

const BEHAVIOR_MAP = {
  ranged: 'ranged', melee: 'melee', companion: 'companion', defense: 'defense',
  support: 'support', explosive: 'ranged', throwable: 'ranged', vehicle: 'companion',
  trap: 'ranged', turret: 'companion', building: 'defense'
};

function color(value, fallback = 0x4a5263) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function duration(result) {
  return Math.max(1.2, Math.min(6, Math.round((result.cost / 40) * 10) / 10));
}

function legacyBehavior(result) {
  return BEHAVIOR_MAP[result.behavior] || (result.kind === 'pet' ? 'companion' : 'ranged');
}

function modelKey(result) {
  return MODEL_KEYS[result.template] || MODEL_KEYS[result.entityId] || MODEL_KEYS[result.kind] || 'gun';
}

function statsFor(result) {
  const s = result.stats || {};
  const element = result.modifiers?.find((id) => ['ice', 'fire', 'poison', 'electric', 'sticky', 'explosive', 'vampire', 'teleporting'].includes(id));
  return {
    damage: Number(s.damage ?? 0),
    cooldown: Number(s.cooldown ?? 0.6),
    splash: Number(s.splash ?? 0),
    speed: Number(s.speed ?? 60),
    range: Number(s.range ?? 3.4),
    selfHeal: Number(s.selfHeal ?? (result.behaviorId === 'healAura' ? 30 : 0)),
    gravity: Number(s.gravity ?? (result.category === 'explosive' ? -9 : -1.2)),
    teleport: Number(s.teleport ?? 0),
    chain: Number(s.chain ?? 0),
    shield: Number(s.shield ?? 0),
    hp: Number(s.hp ?? 0),
    spd: Number(s.spd ?? 0),
    shoot: Number(s.shoot ?? 0),
    ranged: Number(s.ranged ?? 0),
    slow: Number(s.slow ?? 0),
    heal: Number(s.heal ?? 0),
    duration: Number(s.duration ?? 0),
    spread: Number(s.spread ?? result.projectile?.spread ?? 0),
    pellets: Number(s.pellets ?? result.projectile?.count ?? 1),
    spawn: String(result.spawn || s.spawn || '').slice(0, 30),
    element: element || null
  };
}

function summaryFor(result) {
  const s = result.stats || {};
  const bits = [];
  if (s.damage) bits.push(`hasar ${Math.round(s.damage)}`);
  if (s.hp) bits.push(`can ${Math.round(s.hp)}`);
  if (s.splash) bits.push(`alan ${Math.round(s.splash)}`);
  if (result.effects?.length) bits.push(result.effects.map((effect) => effect.type).join('/'));
  return `${result.name}: ${bits.join(' · ') || 'güvenli eşya'}`;
}

export function toGameSpec(result) {
  if (!result || !result.model) throw new Error('toGameSpec: CubeMind sonucu gerekli');
  const s = statsFor(result);
  const behavior = legacyBehavior(result);
  const palette = [
    color(result.palette?.primary, 0x4a5263),
    color(result.palette?.accent, 0x35d0ff)
  ];
  const spec = {
    id: result.id,
    input: result.input,
    inputLength: String(result.input || '').length,
    label: result.label,
    labelEn: result.labelEn || result.label,
    model: modelKey(result),
    cost: result.cost,
    category: result.category,
    behavior,
    behaviorId: result.behaviorId,
    duration: duration(result),
    power: Math.max(1, Math.round(result.cost / 10)),
    stats: s,
    damage: s.damage,
    cooldown: s.cooldown,
    splash: s.splash,
    speed: s.speed,
    range: s.range,
    selfHeal: s.selfHeal,
    element: s.element,
    combo: result.modifiers || [],
    comboLabel: (result.modifiers || []).join(' + ') || null,
    color: palette[0],
    glow: palette[1],
    palette,
    summary: summaryFor(result),
    breakdown: [
      { label: 'gövde', value: Math.max(1, Math.round(result.cost * 0.55)) },
      { label: 'davranış', value: Math.max(1, Math.round(result.cost * 0.3)) },
      { label: 'görsel', value: Math.max(1, Math.round(result.cost * 0.15)) }
    ],
    // Yeni şema; mevcut istemci bunları yok sayabilir.
    parts: result.model.parts,
    partMeta: result.model.partMeta,
    rig: result.model.rig,
    effects: result.effects,
    projectile: result.projectile,
    template: result.template,
    spawn: result.spawn || null,
    modifiers: result.modifiers,
    aiUsed: result.aiUsed,
    warnings: result.warnings
  };
  return spec;
}

function legacyType(result) {
  if (LEGACY_TYPES.has(result.kind)) return result.kind;
  if (result.kind === 'vehicle') return 'pet';
  if (result.kind === 'building') return 'prop';
  if (result.kind === 'melee') return 'melee';
  return 'prop';
}

function legacyEffect(result) {
  const effect = result.effects?.find((item) => ['rain', 'wave', 'bolt', 'quake'].includes(item.type));
  if (!effect) return null;
  return {
    type: effect.type,
    count: Number(effect.count || 10),
    spread: Number(effect.spread || 14),
    radius: Number(effect.radius || 5),
    blast: Number(effect.blast || 70),
    speed: Number(effect.speed || 14),
    width: Number(effect.width || 10),
    length: Number(effect.length || 30),
    color: effect.color || '#ff6a1a'
  };
}

export function toLegacyBlueprint(result) {
  if (!result || !result.model) throw new Error('toLegacyBlueprint: CubeMind sonucu gerekli');
  const s = result.stats || {};
  const type = legacyType(result);
  const bp = {
    name: String(result.label || 'Eşya').slice(0, 24),
    type,
    kind: type,
    cost: result.cost,
    parts: result.model.parts,
    partMeta: result.model.partMeta,
    rig: result.model.rig,
    dmg: Number(s.damage || 20),
    radius: Number(s.splash || s.radius || (type === 'bomb' ? 10 : 4)),
    blast: Number(s.splash || (type === 'bomb' ? 120 : 45)),
    speed: Number(s.speed || (type === 'bomb' ? 16 : 60)),
    cool: Number(s.cooldown || 0.6),
    thrust: Number(s.thrust || 45),
    hp: Number(s.hp || 100),
    spd: Number(s.spd || 4),
    count: Number(s.count || 10),
    spread: Number(s.spread || result.projectile?.spread || 14),
    ranged: !!s.ranged,
    gspread: Number(s.gspread || result.projectile?.spread || 0),
    pellets: Number(s.pellets || result.projectile?.count || 1),
    spawn: String(result.spawn || '').slice(0, 30),
    shoot: Number(s.shoot || 22),
    range: Number(s.range || 2.6),
    elements: result.modifiers || []
  };
  const eff = legacyEffect(result);
  if (eff) bp.eff = eff;
  if (type === 'turret') {
    bp.type = 'turret';
    bp.spd = 0;
    bp.ranged = true;
    bp.shoot = Math.max(bp.shoot, 26);
  }
  return bp;
}

export function listModelKeys() {
  return { ...MODEL_KEYS };
}
