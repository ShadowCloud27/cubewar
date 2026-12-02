// CubeWar savaş çekirdeği (v2 / Faz 1).
// Buradaki her şey saf veri + yan etkisiz fonksiyon: sunucu otoritesi kullanır,
// Unity'ye taşınabilir. AI çıktısı burada çalıştırılmaz, sadece JSON alanları okunur.

// ---------------------------------------------------------------- elementler
export const ELEMENTS = ['fiziksel', 'ates', 'buz', 'zehir', 'elektrik'];

const ELEMENT_KEYS = [
  ['buz', 'buz'], ['kar', 'buz'], ['don', 'buz'], ['kristal', 'buz'],
  ['ates', 'ates'], ['lav', 'ates'], ['alev', 'ates'], ['cehennem', 'ates'], ['volkan', 'ates'],
  ['zehir', 'zehir'], ['asit', 'zehir'], ['toks', 'zehir'], ['virus', 'zehir'],
  ['elektrik', 'elektrik'], ['yildirim', 'elektrik'], ['simsek', 'elektrik'], ['lazer', 'elektrik']
];

// Türkçe karakterleri sadeleştir (sunucu tarafı normalizasyon).
export function norm(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i')
    .replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
    .replace(/â/g, 'a').replace(/î/g, 'i');
}

export function elementOf(spec) {
  if (!spec) return 'fiziksel';
  const hay = norm(`${spec.label || ''} ${spec.model || ''} ${spec.element || ''} ${(spec.tags || []).join(' ')}`);
  for (const [key, el] of ELEMENT_KEYS) {
    if (hay.includes(key)) return el;
  }
  return 'fiziksel';
}

// Hedef elementine göre gelen hasar çarpanı. 1 = normal, >1 = zayıflık, <1 = direnç.
// Kaynak: hedefin element türü (zırh/yaratık), gelen element.
export const RESIST_TABLE = {
  ates: { ates: 0.4, buz: 1.6, zehir: 0.9, elektrik: 1.0, fiziksel: 1.0 },
  buz: { buz: 0.4, ates: 1.6, zehir: 1.0, elektrik: 1.1, fiziksel: 1.0 },
  zehir: { zehir: 0.3, ates: 1.3, buz: 0.9, elektrik: 1.2, fiziksel: 1.0 },
  elektrik: { elektrik: 0.3, zehir: 1.2, buz: 1.0, ates: 1.0, fiziksel: 1.0 },
  fiziksel: { fiziksel: 1.0, ates: 1.0, buz: 1.0, zehir: 1.0, elektrik: 1.0 }
};

export function resistMultiplier(victim, element) {
  const row = RESIST_TABLE[victim?.element || 'fiziksel'] || RESIST_TABLE.fiziksel;
  return row[element] ?? 1;
}

// ---------------------------------------------------------------- hasar
// Tek yerde hesaplanır: zırh, element direnci, kritik, kafa vuruşu.
export function calcDamage({ base, element = 'fiziksel', victim = null, headshot = false, critChance = 0.15, rng = Math.random }) {
  const crit = rng() < critChance;
  let dmg = Math.max(1, Number(base) || 1);
  if (crit) dmg *= 2;
  if (headshot) dmg *= 1.5;
  const armor = Math.max(0, Math.min(0.6, victim?.armor || 0));
  dmg *= 1 - armor;
  const resist = resistMultiplier(victim, element);
  dmg *= resist;
  return {
    dmg: Math.max(1, Math.round(dmg)),
    crit,
    headshot,
    element,
    resist
  };
}

// Oyuncunun zırh değeri: envanterindeki savunma eşyaları.
export function armorOf(player) {
  if (!player || !Array.isArray(player.items)) return 0;
  let armor = 0;
  for (const it of player.items) {
    if (it.behavior !== 'defense') continue;
    armor += Number(it.stats?.armor ?? 0.12);
  }
  return Math.min(0.6, armor);
}

// Savunma eşyasının elementi oyuncunun direncini belirler.
export function playerElement(player) {
  if (!player || !Array.isArray(player.items)) return 'fiziksel';
  for (const it of player.items) {
    if (it.behavior !== 'defense') continue;
    const el = elementOf(it);
    if (el !== 'fiziksel') return el;
  }
  return 'fiziksel';
}

