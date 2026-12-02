import * as THREE from 'three';

// CubeMind serbest metin üreteci: hiçbir anahtar kelime tanınmasa bile
// yazılan metinden gerçek bir voxel model kurar. Aynı metin her zaman aynı
// modeli verir (metin hash'i tohum olur).

const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'i')
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u')
    .replace(/â/g, 'a')
    .replace(/î/g, 'i');

function hashText(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rngFrom(seed) {
  let a = seed || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GROUPS = {
  quadruped: ['kopek', 'kedi', 'at', 'aslan', 'kurt', 'kaplan', 'ayi', 'inek', 'koyun', 'keci', 'fare', 'tavsan', 'tilki', 'geyik', 'zurafa', 'fil', 'domuz', 'panda', 'maymun', 'dinozor', 'dino', 'trex', 'kertenkele', 'kurbaga', 'karinca'],
  biped: ['insan', 'adam', 'kadin', 'cocuk', 'asker', 'kahraman', 'robot', 'android', 'cyborg', 'mecha', 'mech', 'canavar', 'monster', 'uzayli', 'alien', 'dev', 'golem', 'iskelet', 'skeleton', 'zombi', 'zombie', 'vampir', 'ninja', 'samuray', 'sovalye', 'buyucu', 'wizard', 'kral', 'kralice', 'prenses', 'hayalet', 'ghost'],
  bird: ['kus', 'kartal', 'sahin', 'baykus', 'penguen', 'tavuk', 'horoz', 'papagan', 'guvercin', 'anka', 'phoenix', 'yarasa', 'marti'],
  fish: ['balik', 'kopekbaligi', 'yunus', 'balina', 'ahtapot', 'kalamar', 'kaplumbaga', 'yengec', 'karides', 'denizati', 'denizanasi'],
  vehicle: ['araba', 'car', 'arac', 'kamyonet', 'kamyon', 'tir', 'tank', 'ucak', 'plane', 'jet', 'roket', 'rocket', 'gemi', 'tekne', 'boat', 'bisiklet', 'motosiklet', 'helikopter', 'uzaygemisi', 'tren', 'traktor', 'otobus'],
  blade: ['kilic', 'sword', 'katana', 'blade', 'saber', 'hancer', 'dagger', 'orak', 'scythe', 'mizrak', 'spear', 'kargi', 'balta', 'axe', 'cekic', 'hammer', 'sopa', 'club', 'asa', 'staff', 'wand', 'mendil', 'hançer'],
  gun: ['tabanca', 'pistol', 'tufek', 'rifle', 'silah', 'gun', 'makineli', 'minigun', 'lazer', 'laser', 'blaster', 'bazooka', 'roketatar', 'top', 'cannon', 'yay', 'bow'],
  shield: ['kalkan', 'shield', 'kubbe', 'dome', 'siper'],
  bomb: ['bomba', 'bomb', 'grenade', 'mayin', 'mine', 'tnt', 'dinamit', 'havai'],
  building: ['ev', 'house', 'kule', 'tower', 'kale', 'castle', 'kopru', 'bridge', 'duvar', 'wall', 'heykel', 'statue', 'anit', 'piramit', 'pyramid', 'tapinak', 'temple', 'sehir', 'city', 'bina', 'building', 'sandalye', 'chair', 'masa', 'table', 'kapi', 'door', 'merdiven', 'stairs', 'saksi'],
  tree: ['agac', 'tree', 'orman', 'forest', 'cicek', 'flower', 'mantar', 'mushroom', 'kaktus', 'cactus', 'palmiye', 'palm', 'yaprak', 'leaf', 'bitki'],
  food: ['pizza', 'hamburger', 'burger', 'kek', 'cake', 'donut', 'elma', 'apple', 'muz', 'banana', 'dondurma', 'icecream', 'kahve', 'coffee', 'bardak', 'cup', 'tabak', 'ekmek', 'peynir', 'cikolata', 'chocolate'],
  crown: ['tac', 'crown', 'kiraz', 'tiara'],
  ball: ['top', 'ball', 'kure', 'sphere', 'gezegen', 'planet', 'ay', 'moon', 'gunes', 'sun', 'yildiz', 'star', 'elmas', 'diamond', 'kristal', 'crystal', 'inci', 'gem'],
};

const COLORS = [
  [/kirmizi|red|kan/, 0xd83a3a],
  [/mavi|blue|gok/, 0x3a7bd8],
  [/yesil|green/, 0x46b96a],
  [/sari|yellow/, 0xe8c93a],
  [/mor|purple|violet/, 0x8a5cd8],
  [/pembe|pink/, 0xe86aa8],
  [/turuncu|orange/, 0xe8883a],
  [/siyah|black|kara/, 0x2b2f38],
  [/beyaz|white/, 0xe6ecf5],
  [/altin|gold|saray/, 0xffc94d],
  [/gumus|silver|metal/, 0xb9c4d2],
  [/camgobegi|cyan|turkuaz|turquoise/, 0x35d0ff],
  [/kahverengi|brown|tahta|wood/, 0x8a5a34],
];

const TRAITS = {
  horn: /boynuz|horn|tac|taç/,
  wing: /kanat|wing|ucan|flying/,
  spikes: /diken|spike|kirpi|thorn/,
  armor: /zirh|armor|plate|celik/,
  fire: /ates|fire|alev|flame|lav|magma/,
  ice: /buz|ice|kar|frost/,
  shadow: /golge|shadow|karanlik|dark/,
};

function pickGroup(t) {
  let best = null;
  let bestLen = 0;
  for (const [key, words] of Object.entries(GROUPS)) {
    for (const w of words) {
      if (t.includes(w) && w.length > bestLen) {
        best = key;
        bestLen = w.length;
      }
    }
  }
  return best;
}

function colorFrom(t, fallback) {
  for (const [re, hex] of COLORS) if (re.test(t)) return hex;
  return fallback;
}

function scaleFrom(t) {
  if (/dev gibi|devasa|giant|huge|kocaman|colossal/.test(t)) return 1.7;
  if (/\bdev\b|\bbuyuk\b|large|big/.test(t)) return 1.35;
  if (/mini|kucuk|small|tiny|ufak/.test(t)) return 0.62;
  return 1;
}

// --------------------------------------------------------------- yardımcılar
function makeBuilder(group) {
  const mats = new Map();
  const mat = (hex) => {
    const key = '#' + (hex >>> 0).toString(16).padStart(6, '0');
    if (!mats.has(key)) {
      const c = new THREE.Color(key);
      mats.set(
        key,
        new THREE.MeshStandardMaterial({
          color: c,
          roughness: 0.6,
          metalness: 0.22,
          flatShading: true,
          emissive: c.clone().multiplyScalar(0.08),
        })
      );
    }
    return mats.get(key);
  };
  const box = (w, h, d, x, y, z, hex, rot) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(hex));
    m.position.set(x, y, z);
    if (rot) m.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  return { box, mat };
}

function limb(b, x, y, z, len, thick, color, knee) {
  b.box(thick, len, thick, x, y - len / 2, z, color);
  if (knee) b.box(thick * 1.05, 0.12, thick * 1.05, x, y - len * 0.55, z, knee);
  b.box(thick * 1.35, 0.1, thick * 1.5, x, y - len, z + 0.03, knee || color);
}

// --------------------------------------------------------------- arketipler
function buildQuadruped(b, c, acc, r, traits) {
  const bodyLen = 1.15 + r() * 0.35;
  const hipY = 0.72 + r() * 0.18;
  b.box(0.72, 0.52, bodyLen, 0, hipY + 0.1, 0, c);
  b.box(0.78, 0.3, 0.42, 0, hipY + 0.3, bodyLen * 0.32, c);
  b.box(0.6, 0.42, 0.45, 0, hipY + 0.12, -bodyLen * 0.5, c);
  // boyun + kafa
  const headY = hipY + 0.55;
  b.box(0.42, 0.38, 0.5, 0, headY, bodyLen * 0.52, c);
  b.box(0.3, 0.16, 0.26, 0, headY - 0.1, bodyLen * 0.52 + 0.36, c);
  b.box(0.12, 0.08, 0.05, -0.1, headY + 0.06, bodyLen * 0.52 + 0.26, acc);
  b.box(0.12, 0.08, 0.05, 0.1, headY + 0.06, bodyLen * 0.52 + 0.26, acc);
  // kulak/boynuz
  if (traits.horn) {
    b.box(0.1, 0.34, 0.1, -0.14, headY + 0.32, bodyLen * 0.5, 0xf2e6c8);
    b.box(0.1, 0.34, 0.1, 0.14, headY + 0.32, bodyLen * 0.5, 0xf2e6c8);
  } else {
    b.box(0.12, 0.2, 0.1, -0.16, headY + 0.2, bodyLen * 0.44, c);
    b.box(0.12, 0.2, 0.1, 0.16, headY + 0.2, bodyLen * 0.44, c);
  }
  // kuyruk
  let tz = -bodyLen * 0.62;
  for (let i = 0; i < 3; i++) {
    const s = 0.24 - i * 0.05;
    b.box(s, s, 0.22, 0, hipY + 0.3 - i * 0.12, tz, i === 2 ? acc : c);
    tz -= 0.2;
  }
  // bacaklar
  const legT = 0.17 + r() * 0.04;
  for (const sx of [-1, 1]) {
    for (const sz of [1, -1]) {
      limb(b, sx * 0.28, hipY - 0.1, sz * bodyLen * 0.33, 0.66, legT, c, 0x1a1f2a);
    }
  }
  if (traits.spikes) {
    for (let i = 0; i < 4; i++) {
      b.box(0.1, 0.26, 0.1, 0, hipY + 0.48, 0.4 - i * 0.26, acc);
    }
  }
  if (traits.wing) {
    b.box(0.7, 0.06, 0.5, -0.6, hipY + 0.34, 0, acc, [0, 0, 0.35]);
    b.box(0.7, 0.06, 0.5, 0.6, hipY + 0.34, 0, acc, [0, 0, -0.35]);
  }
  return hipY + 0.8;
}

function buildBiped(b, c, acc, r, traits) {
  const legH = 0.78 + r() * 0.12;
  const hipY = legH;
  b.box(0.62, 0.66, 0.34, 0, hipY + 0.4, 0, c);
  b.box(0.72, 0.2, 0.4, 0, hipY + 0.62, 0, c);
  b.box(0.3, 0.22, 0.06, 0, hipY + 0.44, 0.2, acc);
  b.box(0.46, 0.4, 0.4, 0, hipY + 0.98, 0, c);
  b.box(0.34, 0.12, 0.04, 0, hipY + 1.0, 0.21, acc);
  for (const sx of [-1, 1]) {
    b.box(0.16, 0.18, 0.16, sx * 0.26, hipY + 0.88, 0, 0x1a1f2a);
    b.box(0.16, 0.56, 0.18, sx * 0.42, hipY + 0.6, 0, c);
    b.box(0.15, 0.2, 0.15, sx * 0.42, hipY + 0.24, 0, 0x1a1f2a);
    limb(b, sx * 0.17, hipY, 0, legH, 0.18, c, 0x1a1f2a);
  }
  if (traits.armor) {
    b.box(0.68, 0.24, 0.38, 0, hipY + 0.5, 0, 0xb9c4d2);
    b.box(0.66, 0.08, 0.4, 0, hipY + 0.72, 0, 0xb9c4d2);
  }
  if (traits.horn) {
    b.box(0.08, 0.24, 0.08, -0.12, hipY + 1.28, 0, 0xf2e6c8);
    b.box(0.08, 0.24, 0.08, 0.12, hipY + 1.28, 0, 0xf2e6c8);
  }
  if (/kral|kralice|king|queen/.test(traits.text || '')) {
    b.box(0.42, 0.12, 0.24, 0, hipY + 1.3, 0, 0xffc94d);
    for (let i = -1; i <= 1; i++) b.box(0.07, 0.16, 0.07, i * 0.14, hipY + 1.42, 0, 0xffc94d);
  }
  if (/pelerin|cape/.test(traits.text || '')) {
    b.box(0.5, 0.9, 0.06, 0, hipY + 0.45, -0.24, acc, [0.12, 0, 0]);
  }
  return hipY + 1.35;
}

function buildBird(b, c, acc, r, traits) {
  const y = 0.9 + r() * 0.15;
  b.box(0.5, 0.44, 0.7, 0, y, 0, c);
  b.box(0.36, 0.34, 0.32, 0, y + 0.34, 0.28, c);
  b.box(0.12, 0.1, 0.22, 0, y + 0.3, 0.52, 0xe8a93a);
  b.box(0.08, 0.08, 0.04, -0.11, y + 0.4, 0.4, acc);
  b.box(0.08, 0.08, 0.04, 0.11, y + 0.4, 0.4, acc);
  for (const sx of [-1, 1]) {
    b.box(0.72, 0.07, 0.36, sx * 0.5, y + 0.12, -0.02, acc, [0, sx * 0.1, sx * -0.22]);
    b.box(0.34, 0.06, 0.24, sx * 0.86, y + 0.02, -0.04, acc, [0, sx * 0.15, sx * -0.35]);
    b.box(0.08, 0.3, 0.08, sx * 0.12, y - 0.3, 0.02, 0xe8a93a);
    b.box(0.16, 0.06, 0.2, sx * 0.12, y - 0.46, 0.08, 0xe8a93a);
  }
  for (let i = 0; i < 3; i++) {
    b.box(0.12, 0.06, 0.4 + i * 0.06, (i - 1) * 0.14, y + 0.06 - i * 0.02, -0.5, i === 1 ? acc : c);
  }
  return y + 0.6;
}

function buildFish(b, c, acc, r, traits) {
  const y = 0.7;
  b.box(0.5, 0.42, 0.9, 0, y, 0, c);
  b.box(0.36, 0.34, 0.24, 0, y + 0.02, 0.56, c);
  b.box(0.1, 0.1, 0.04, -0.1, y + 0.1, 0.7, 0x0b1220);
  b.box(0.1, 0.1, 0.04, 0.1, y + 0.1, 0.7, 0x0b1220);
  b.box(0.06, 0.28, 0.24, 0, y + 0.28, -0.06, acc);
  b.box(0.36, 0.06, 0.24, -0.3, y - 0.02, 0.06, acc, [0, 0, 0.3]);
  b.box(0.36, 0.06, 0.24, 0.3, y - 0.02, 0.06, acc, [0, 0, -0.3]);
  b.box(0.08, 0.34, 0.3, 0, y, -0.58, acc);
  b.box(0.26, 0.08, 0.3, 0, y + 0.06, -0.7, c);
  return y + 0.5;
}

function buildVehicle(b, c, acc, r, traits, big = false) {
  const k = big ? 1.35 : 1;
  b.box(1.1 * k, 0.32 * k, 1.9 * k, 0, 0.62, 0, c);
  b.box(0.86 * k, 0.36 * k, 0.8 * k, 0, 0.92, 0.18 * k, c);
  b.box(0.72 * k, 0.2 * k, 0.05, 0, 1.0 * k, 0.58 * k, 0x9fe8ff);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.box(0.16 * k, 0.44 * k, 0.44 * k, sx * 0.58 * k, 0.37, sz * 0.62 * k, 0x14181f);
    }
    b.box(0.14 * k, 0.14 * k, 0.1, sx * 0.34 * k, 0.68, 0.96 * k, 0xfff0c2);
  }
  if (traits.wing || /ucak|plane|jet|helikopter/.test(traits.text || '')) {
    b.box(2.2 * k, 0.08, 0.5 * k, 0, 0.78, -0.1, acc);
  }
  if (/roket|rocket/.test(traits.text || '')) {
    b.box(0.4 * k, 0.4 * k, 0.4 * k, 0, 0.86, 0.9 * k, acc, [0.78, 0, 0]);
  }
  return 1.2 * k;
}

function buildBlade(b, c, acc, r, traits) {
  b.box(0.09, 0.34, 0.09, 0, 0.26, 0, 0x6b4b2a);
  b.box(0.3, 0.07, 0.1, 0, 0.44, 0, 0xffc94d);
  const long = /kilic|sword|katana|saber|blade/.test(traits.text || '');
  const heavy = /balta|axe|cekic|hammer/.test(traits.text || '');
  if (heavy) {
    b.box(0.5, 0.4, 0.08, 0, 0.7, 0, 0xb9c4d2);
    b.box(0.16, 0.36, 0.06, 0, 0.7, 0.02, acc);
  } else {
    const len = long ? 0.7 : 0.42;
    b.box(0.1, len, 0.16, 0, 0.48 + len / 2, 0, 0xdfe7ef);
    b.box(0.06, len * 0.8, 0.05, 0, 0.48 + len / 2, 0.08, acc);
    if (/orak|scythe/.test(traits.text || '')) b.box(0.6, 0.1, 0.1, 0.24, 1.1, 0, 0xdfe7ef, [0, 0, -0.5]);
  }
  return 1.3;
}

function buildGun(b, c, acc, r, traits) {
  const big = /bazooka|roketatar|rpg|top|cannon|minigun/.test(traits.text || '');
  b.box(0.12, 0.26, 0.12, 0, 0.16, 0.05, 0x2a3140);
  b.box(0.18, 0.2, 0.5, 0, 0.3, 0.2, 0x3b4454);
  b.box(0.12, 0.2, 0.18, 0, 0.2, 0.0, 0x2a3140);
  if (big) {
    b.box(0.28, 0.28, 0.9, 0, 0.34, 0.5, 0x3b4454);
    b.box(0.34, 0.34, 0.16, 0, 0.34, 1.0, acc);
    b.box(0.16, 0.16, 0.24, 0, 0.42, 0.02, acc);
  } else {
    b.box(0.1, 0.1, 0.5, 0, 0.34, 0.62, 0x4a5464);
    b.box(0.12, 0.06, 0.06, 0, 0.44, 0.3, acc);
    b.box(0.09, 0.2, 0.14, 0, 0.16, 0.16, 0x2a3140, [0.35, 0, 0]);
    b.box(0.06, 0.06, 0.06, 0, 0.34, 0.86, acc);
  }
  return 0.8;
}

function buildShield(b, c, acc, r, traits) {
  b.box(0.8, 0.95, 0.1, 0, 0.6, 0, c);
  b.box(0.66, 0.78, 0.06, 0, 0.6, 0.07, acc);
  b.box(0.22, 0.22, 0.12, 0, 0.66, 0.1, 0xffc94d);
  b.box(0.85, 0.1, 0.05, 0, 0.2, 0.06, 0xb9c4d2);
  return 1.15;
}

function buildBomb(b, c, acc, r, traits) {
  b.box(0.4, 0.4, 0.4, 0, 0.3, 0, 0x232b36);
  b.box(0.44, 0.12, 0.44, 0, 0.34, 0, c);
  b.box(0.06, 0.2, 0.06, 0, 0.56, 0, 0x6b4b2a);
  b.box(0.1, 0.1, 0.1, 0, 0.68, 0, 0xffb35c);
  b.box(0.12, 0.12, 0.06, 0.14, 0.4, 0.2, acc);
  return 0.8;
}

function buildBuilding(b, c, acc, r, traits) {
  const tower = /kule|tower|castle|kale/.test(traits.text || '');
  const levels = tower ? 3 + Math.floor(r() * 2) : 1 + Math.floor(r() * 2);
  let y = 0;
  for (let i = 0; i < levels; i++) {
    const w = 1.5 - i * (tower ? 0.22 : 0.1);
    const h = tower ? 0.7 : 0.9;
    b.box(w, h, w * 0.9, 0, y + h / 2, 0, i % 2 ? c : 0xb9c4d2);
    b.box(w * 0.8, 0.06, w * 0.9 * 0.95, 0, y + 0.06, 0, acc);
    if (i === 0) {
      b.box(0.28, 0.5, 0.08, 0, 0.28, w * 0.45, 0x2a3140);
      for (const sx of [-1, 1]) {
        b.box(0.26, 0.26, 0.06, sx * w * 0.28, 0.5, w * 0.45, /gece|night/.test(traits.text || '') ? 0xffcf5c : 0x9fe8ff);
      }
    }
    y += h;
  }
  b.box(1.7, 0.14, 1.5, 0, y + 0.07, 0, acc);
  if (tower) {
    b.box(0.5, 0.5, 0.5, 0, y + 0.5, 0, acc);
    b.box(0.08, 0.6, 0.08, 0, y + 1.0, 0, 0xb9c4d2);
  }
  return y + 1.1;
}

function buildTree(b, c, acc, r, traits) {
  const trunkH = 0.9 + r() * 0.5;
  b.box(0.2, trunkH, 0.2, 0, trunkH / 2, 0, 0x6b4b2a);
  const leaves = 3 + Math.floor(r() * 3);
  for (let i = 0; i < leaves; i++) {
    const s = 0.55 - i * 0.07;
    b.box(s, 0.34, s, (r() - 0.5) * 0.3, trunkH + 0.1 + i * 0.26, (r() - 0.5) * 0.3, i % 2 ? acc : c);
  }
  if (/palmiye|palm/.test(traits.text || '')) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      b.box(0.7, 0.06, 0.24, Math.cos(a) * 0.35, trunkH + 0.1, Math.sin(a) * 0.35, acc, [0, a, -0.3]);
    }
  }
  return trunkH + 0.9;
}

function buildFood(b, c, acc, r, traits) {
  b.box(0.6, 0.12, 0.6, 0, 0.1, 0, c);
  b.box(0.54, 0.16, 0.54, 0, 0.24, 0, acc);
  for (let i = 0; i < 4; i++) {
    const x = (r() - 0.5) * 0.3;
    const z = (r() - 0.5) * 0.3;
    b.box(0.12, 0.08, 0.12, x, 0.33, z, [0xd83a3a, 0xffcf5c, 0x46b96a, 0xe86aa8][i]);
  }
  b.box(0.62, 0.08, 0.62, 0, 0.04, 0, 0x8a5a34);
  return 0.5;
}

function buildCrown(b, c, acc, r, traits) {
  const gold = /gumus|silver/.test(traits.text || '') ? 0xc9d4e2 : 0xffc94d;
  b.box(0.66, 0.16, 0.66, 0, 0.10, 0, gold);
  b.box(0.58, 0.12, 0.58, 0, 0.22, 0, gold);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.box(0.1, 0.3, 0.1, Math.cos(a) * 0.28, 0.36, Math.sin(a) * 0.28, gold);
    b.box(0.07, 0.07, 0.07, Math.cos(a) * 0.28, 0.54, Math.sin(a) * 0.28, acc);
  }
  b.box(0.14, 0.14, 0.14, 0, 0.26, 0.3, acc);
  b.box(0.1, 0.1, 0.1, -0.3, 0.26, 0, acc);
  b.box(0.1, 0.1, 0.1, 0.3, 0.26, 0, acc);
  return 0.7;
}

function buildBall(b, c, acc, r, traits, glowHex) {
  const size = 0.8;
  const layers = 4;
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const w = Math.sqrt(Math.max(0.02, 1 - (t * 2 - 1) ** 2)) * size;
    b.box(w, size / layers + 0.01, w, 0, size * t + 0.1, 0, i % 2 ? acc : c);
  }
  b.box(0.4, 0.06, 0.4, 0, 0.1, 0, glowHex);
  return 1.0;
}

export function classify(text) {
  const t = norm(text);
  return pickGroup(t) || 'creature';
}

/**
 * Metinden deterministik voxel model üretir.
 * Aynı metin → aynı model. Bilinmeyen metinlerde bile gerçek bir mesh döner.
 */
export function buildProceduralModel(text, { glow = 0x35d0ff, scale = 1, center = false, palette = [] } = {}) {
  const raw = String(text || 'obje');
  const t = norm(raw);
  const seed = hashText(t || 'cube');
  const r = rngFrom(seed);
  const group = new THREE.Group();
  const b = makeBuilder(group);
  const base = colorFrom(t, palette[0] || 0x97a3b5);
  const accent = palette[1] || glow || 0x35d0ff;
  const traits = { text: t };
  for (const [k, re] of Object.entries(TRAITS)) traits[k] = re.test(t);

  const groupName = pickGroup(t) || 'creature';
  let height = 1;
  switch (groupName) {
    case 'quadruped': height = buildQuadruped(b, base, accent, r, traits); break;
    case 'biped': height = buildBiped(b, base, accent, r, traits); break;
    case 'bird': height = buildBird(b, base, accent, r, traits); break;
    case 'fish': height = buildFish(b, base, accent, r, traits); break;
    case 'vehicle': height = buildVehicle(b, base, accent, r, traits); break;
    case 'blade': height = buildBlade(b, base, accent, r, traits); break;
    case 'gun': height = buildGun(b, base, accent, r, traits); break;
    case 'shield': height = buildShield(b, base, accent, r, traits); break;
    case 'bomb': height = buildBomb(b, base, accent, r, traits); break;
    case 'building': height = buildBuilding(b, base, accent, r, traits); break;
    case 'tree': height = buildTree(b, base, accent, r, traits); break;
    case 'food': height = buildFood(b, base, accent, r, traits); break;
    case 'crown': height = buildCrown(b, base, accent, r, traits); break;
    case 'ball': height = buildBall(b, base, accent, r, traits, accent); break;
    default: {
      // tanınmayan metin: tohumdan türeyen özgün bir yaratık
      const kind = seed % 3;
      height = kind === 0 ? buildQuadruped(b, base, accent, r, traits)
        : kind === 1 ? buildBiped(b, base, accent, r, traits)
        : buildBird(b, base, accent, r, traits);
      b.box(0.16, 0.16, 0.16, 0, height - 0.1, 0, accent);
      break;
    }
  }

  const finalScale = scale * scaleFrom(t);
  group.scale.setScalar(finalScale);

  if (center) {
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group);
    const c = box.getCenter(new THREE.Vector3());
    group.position.set(-c.x, -c.y, -c.z);
  }

  const light = new THREE.PointLight(glow, 1.6, 3.5);
  light.position.set(0, height * finalScale * 0.5, 0.2);
  group.add(light);

  group.userData.procedural = { group: groupName, text: raw.slice(0, 60), height };
  return group;
}
