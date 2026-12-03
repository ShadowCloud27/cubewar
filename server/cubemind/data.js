// CubeMind veri tabanı: davranışlar, varlıklar ve birleştirme kelimeleri.
// Davranış seçimi ve istatistikler burada veri olarak durur; motor kodunda
// tür başına if/else yığını yoktur.

export const COLORS = {
  skin: 0xe8b48a, skinDark: 0xc98d63, black: 0x14161c, white: 0xf4f6fb,
  green: 0x4f8f3a, greenDark: 0x2f5f26, greenLight: 0x78c05a,
  red: 0xd62828, redDark: 0x8f1717, blue: 0x2b59c3, blueLight: 0x4f8cff,
  gold: 0xffc94d, goldDark: 0xb8862b, orange: 0xff8c2b, brown: 0x6b4b2a,
  steel: 0x9aa7b8, steelDark: 0x4a5263, grey: 0x6d7788, dark: 0x22262f,
  teal: 0x35d0ff, magenta: 0xff4d8d, purple: 0x9b59b6, sand: 0xd9a441,
  bone: 0xe8dcc0, olive: 0x4b5d3a, ice: 0x7fd8ff, fire: 0xff6a1a,
  poison: 0x7ddc3a, electric: 0xfff27a, void: 0x7c3aed, wood: 0x7a5230,
  stone: 0x8d8d8d, glass: 0x9be7ff, lava: 0xff3b3b
};

export const MATERIALS = {
  metal: { roughness: 0.34, metalness: 0.85, emissive: 0.02 },
  wood: { roughness: 0.82, metalness: 0.02, emissive: 0.0 },
  stone: { roughness: 0.94, metalness: 0.03, emissive: 0.0 },
  organic: { roughness: 0.72, metalness: 0.0, emissive: 0.015 },
  cloth: { roughness: 0.9, metalness: 0.0, emissive: 0.0 },
  glass: { roughness: 0.12, metalness: 0.35, emissive: 0.08 },
  glow: { roughness: 0.2, metalness: 0.12, emissive: 0.65 }
};

const BASE_STATS = {
  damage: 10, cooldown: 0.6, speed: 60, range: 45, splash: 0, selfHeal: 0,
  gravity: -1.2, teleport: 0, chain: 0, shield: 0, hp: 0, spd: 0,
  shoot: 0, ranged: false, spread: 0, pellets: 1, count: 0, radius: 0,
  blast: 0, slow: 0, gravityPull: 0, heal: 0, duration: 0, thrust: 0,
  vampire: 0, pierce: 0
};

const S = (overrides = {}) => ({ ...BASE_STATS, ...overrides });

// ---------------------------------------------------------------------------
// DAVRANIŞ TABLOSU
// Her kayıt: tür, oyun davranışı, maliyet, anahtar kelimeler, istatistikler,
// yan etkiler ve görsel şablon. Yeni tür eklemek için kod değil bu tablo değişir.
// ---------------------------------------------------------------------------
export const BEHAVIORS = {
  pistol: {
    name: 'Tabanca', kind: 'gun', category: 'weapon', behavior: 'ranged',
    baseCost: 60, priority: 20, template: 'pistol', held: true, grounded: false,
    keywords: ['tabanca', 'pistol', 'revolver', 'handgun', 'altipatlar'],
    stats: S({ damage: 16, cooldown: 0.42, speed: 60, range: 45, spread: 0.03 }),
    projectile: { kind: 'bullet', speed: 60, gravity: -1.2, spread: 0.03, count: 1 }
  },
  rifle: {
    name: 'Tüfek', kind: 'gun', category: 'weapon', behavior: 'ranged',
    baseCost: 105, priority: 22, template: 'rifle', held: true, grounded: false,
    keywords: ['tufek', 'rifle', 'makineli tufek', 'ak47', 'm4', 'otomatik tufek', 'av tufegi'],
    stats: S({ damage: 32, cooldown: 0.7, speed: 82, range: 70, spread: 0.035 }),
    projectile: { kind: 'bullet', speed: 82, gravity: -1.2, spread: 0.035, count: 1 }
  },
  sniper: {
    name: 'Keskin Nişancı', kind: 'gun', category: 'weapon', behavior: 'ranged',
    baseCost: 180, priority: 26, template: 'sniper', held: true, grounded: false,
    keywords: ['sniper', 'keskin nisanci', 'durbunlu tufek', 'nitro tufek'],
    stats: S({ damage: 95, cooldown: 1.6, speed: 165, range: 110, spread: 0, pierce: 1 }),
    projectile: { kind: 'bullet', speed: 165, gravity: -0.2, spread: 0, count: 1, pierce: 1 }
  },
  minigun: {
    name: 'Minigun', kind: 'gun', category: 'weapon', behavior: 'ranged',
    baseCost: 155, priority: 28, template: 'minigun', held: true, grounded: false,
    keywords: ['minigun', 'gatling', 'cok namlulu', 'rotary', 'minigun silahi'],
    stats: S({ damage: 7, cooldown: 0.065, speed: 75, range: 55, spread: 0.12 }),
    projectile: { kind: 'bullet', speed: 75, gravity: -1, spread: 0.12, count: 1 }
  },
  shotgun: {
    name: 'Pompalı', kind: 'gun', category: 'weapon', behavior: 'ranged',
    baseCost: 95, priority: 24, template: 'shotgun', held: true, grounded: false,
    keywords: ['pompali', 'shotgun', 'sacma', 'pompa tufegi'],
    stats: S({ damage: 11, cooldown: 1, speed: 60, range: 30, spread: 0.28, pellets: 9 }),
    projectile: { kind: 'pellet', speed: 60, gravity: -1, spread: 0.28, count: 9 }
  },
  laser: {
    name: 'Lazer Tüfeği', kind: 'gun', category: 'energy', behavior: 'ranged',
    baseCost: 140, priority: 23, template: 'laser', held: true, grounded: false,
    keywords: ['lazer', 'laser', 'isin tufegi', 'beam', 'plazma', 'plasma'],
    stats: S({ damage: 26, cooldown: 0.28, speed: 130, range: 80, spread: 0.01, pierce: 1 }),
    effects: [{ type: 'beam', color: '#35d0ff', width: 0.12 }],
    projectile: { kind: 'laser', speed: 130, gravity: 0, spread: 0.01, count: 1, pierce: 1 }
  },
  bow: {
    name: 'Yay', kind: 'gun', category: 'weapon', behavior: 'ranged',
    baseCost: 85, priority: 21, template: 'bow', held: true, grounded: false,
    keywords: ['yay', 'bow', 'okcu', 'arbalet', 'crossbow', 'longbow'],
    stats: S({ damage: 30, cooldown: 0.55, speed: 92, range: 65, spread: 0.015 }),
    projectile: { kind: 'arrow', speed: 92, gravity: -2.2, spread: 0.015, count: 1 }
  },
  arrow: {
    name: 'Ok', kind: 'gun', category: 'weapon', behavior: 'ranged',
    baseCost: 55, priority: 12, template: 'arrow', held: true, grounded: false,
    keywords: ['ok', 'arrow', 'ok atan', 'mizrak ok'],
    stats: S({ damage: 24, cooldown: 0.5, speed: 95, range: 58, spread: 0.02 }),
    projectile: { kind: 'arrow', speed: 95, gravity: -2, spread: 0.02, count: 1 }
  },
  sword: {
    name: 'Kılıç', kind: 'melee', category: 'melee', behavior: 'melee',
    baseCost: 55, priority: 25, template: 'sword', held: true, grounded: false,
    keywords: ['kilic', 'sword', 'blade', 'katana', 'saber', 'bicak', 'dagger', 'hancer'],
    stats: S({ damage: 35, cooldown: 0.55, speed: 0, range: 3.3, gravity: 0 })
  },
  axe: {
    name: 'Balta', kind: 'melee', category: 'melee', behavior: 'melee',
    baseCost: 70, priority: 20, template: 'axe', held: true, grounded: false,
    keywords: ['balta', 'axe', 'tomahawk', 'keser'],
    stats: S({ damage: 46, cooldown: 0.82, speed: 0, range: 3.1, gravity: 0 })
  },
  spear: {
    name: 'Mızrak', kind: 'melee', category: 'melee', behavior: 'melee',
    baseCost: 65, priority: 21, template: 'spear', held: true, grounded: false,
    keywords: ['mizrak', 'spear', 'kargi', 'lance', 'mizrak'],
    stats: S({ damage: 42, cooldown: 0.65, speed: 0, range: 4.3, gravity: 0 })
  },
  boomerang: {
    name: 'Bumerang', kind: 'gun', category: 'weapon', behavior: 'ranged',
    baseCost: 90, priority: 22, template: 'boomerang', held: true, grounded: false,
    keywords: ['bumerang', 'boomerang', 'geri donen', 'donen bicak'],
    stats: S({ damage: 22, cooldown: 0.9, speed: 55, range: 42, gravity: -0.4 }),
    effects: [{ type: 'return', distance: 30 }],
    projectile: { kind: 'boomerang', speed: 55, gravity: -0.4, spread: 0, count: 1, return: true }
  },
  bazooka: {
    name: 'Bazooka', kind: 'rocket', category: 'explosive', behavior: 'ranged',
    baseCost: 150, priority: 24, template: 'bazooka', held: true, grounded: false,
    keywords: ['bazooka', 'bazuka', 'roket', 'roketatar', 'roket atar', 'rocket', 'rpg', 'fuze', 'lançer'],
    stats: S({ damage: 55, cooldown: 1.6, speed: 26, range: 70, splash: 4.5, gravity: -9 }),
    effects: [{ type: 'explode', radius: 4.5, damage: 55 }],
    projectile: { kind: 'rocket', speed: 26, gravity: -9, spread: 0.02, count: 1, splash: 4.5 }
  },
  bomb: {
    name: 'Bomba', kind: 'bomb', category: 'explosive', behavior: 'explosive',
    baseCost: 90, priority: 20, template: 'bomb', held: true, grounded: false,
    keywords: ['bomba', 'bomb', 'granat', 'grenade', 'dinamit', 'c4', 'tnt', 'patlayici'],
    stats: S({ damage: 60, cooldown: 1.2, speed: 16, range: 18, splash: 9, gravity: -18 }),
    effects: [{ type: 'explode', radius: 9, damage: 60 }],
    projectile: { kind: 'bomb', speed: 16, gravity: -18, spread: 0, count: 1, splash: 9 }
  },
  nuke: {
    name: 'Atom Bombası', kind: 'bomb', category: 'explosive', behavior: 'explosive',
    baseCost: 450, priority: 62, template: 'bomb', held: true, grounded: false,
    keywords: ['atom bombasi', 'atom bomb', 'atomik bomba', 'nukleer bomba', 'nuclear bomb', 'nuke', 'hidrojen bombasi'],
    stats: S({ damage: 220, cooldown: 3, speed: 14, range: 24, splash: 30, radius: 30, blast: 600, gravity: -10 }),
    effects: [{ type: 'explode', radius: 30, damage: 220 }],
    projectile: { kind: 'bomb', speed: 14, gravity: -10, spread: 0, count: 1, splash: 30 }
  },
  mine: {
    name: 'Mayın', kind: 'trap', category: 'explosive', behavior: 'trap',
    baseCost: 70, priority: 20, template: 'mine', held: false, grounded: true,
    keywords: ['mayin', 'mine', 'tuzak', 'trap', 'gizli bomba'],
    stats: S({ damage: 70, cooldown: 2, speed: 0, range: 2, splash: 6, radius: 6, blast: 140, gravity: 0 }),
    effects: [{ type: 'explode', radius: 6, damage: 70 }]
  },
  launcher: {
    name: 'Yaratık Atan Silah', kind: 'launcher', category: 'weapon', behavior: 'ranged',
    baseCost: 145, priority: 60, template: 'launcher', held: true, grounded: false,
    patterns: [String.raw`([a-z0-9]+(?: [a-z0-9]+){0,2}) (atan|firlatan|firlatici|launcher|summon|spawn)`],
    keywords: ['yaratik atan', 'canavar atan', 'aslan atan', 'firlatici', 'launcher', 'summon'],
    stats: S({ damage: 30, cooldown: 1.2, speed: 30, range: 48, splash: 2.5, gravity: -8 }),
    effects: [{ type: 'spawnProjectile', creature: 'lion', count: 1 }],
    projectile: { kind: 'creature', speed: 30, gravity: -8, spread: 0.03, count: 1, spawn: 'lion', splash: 2.5 }
  },
  enderPearl: {
    name: 'Ender İncisi', kind: 'pearl', category: 'throwable', behavior: 'throwable',
    baseCost: 60, priority: 70, template: 'pearl', held: true, grounded: false,
    keywords: ['ender incisi', 'ender pearl', 'ender', 'inci', 'pearl', 'isinlanma topu'],
    stats: S({ damage: 8, cooldown: 1.15, speed: 22, range: 40, gravity: -24, teleport: 1 }),
    effects: [{ type: 'teleport', mode: 'onImpact' }],
    projectile: { kind: 'pearl', speed: 22, gravity: -24, spread: 0.01, count: 1, teleport: 1 }
  },
  teleportWand: {
    name: 'Işınlanma Asası', kind: 'pearl', category: 'magic', behavior: 'support',
    baseCost: 115, priority: 30, template: 'staff', held: true, grounded: false,
    keywords: ['isinlanma', 'isinlan', 'teleport', 'warp', 'portal', 'boyut gecidi'],
    stats: S({ damage: 5, cooldown: 2.2, speed: 0, range: 26, gravity: 0, teleport: 1 }),
    effects: [{ type: 'teleport', mode: 'target' }]
  },
  slowTime: {
    name: 'Zaman Yavaşlatıcı', kind: 'power', category: 'magic', behavior: 'support',
    baseCost: 160, priority: 32, template: 'staff', held: true, grounded: false,
    keywords: ['zaman yavaslat', 'zaman yavaslatici', 'zamani yavaslat', 'zamani yavaslatici', 'yavaslatici', 'slow time', 'time slow', 'zaman durdur', 'kronos'],
    stats: S({ damage: 2, cooldown: 8, speed: 0, range: 18, gravity: 0, slow: 0.45, duration: 4 }),
    effects: [{ type: 'timeSlow', factor: 0.45, radius: 16, duration: 4, color: '#9b59b6' }]
  },
  meteorRain: {
    name: 'Meteor Yağmuru', kind: 'power', category: 'magic', behavior: 'support',
    baseCost: 320, priority: 38, template: 'staff', held: true, grounded: false,
    keywords: ['meteor yagmuru', 'meteor yagmur', 'meteor', 'goktasi', 'gok tasi', 'meteor shower', 'yagmur'],
    stats: S({ damage: 42, cooldown: 7.5, speed: 0, range: 30, radius: 5, blast: 70, count: 12, spread: 16, gravity: 0 }),
    effects: [{ type: 'rain', count: 12, spread: 16, radius: 5, blast: 70, speed: 14, color: '#ff6a1a' }]
  },
  tsunami: {
    name: 'Tsunami', kind: 'power', category: 'magic', behavior: 'support',
    baseCost: 340, priority: 39, template: 'staff', held: true, grounded: false,
    keywords: ['tsunami', 'dev dalga', 'dalga', 'wave', 'su baskini', 'sel'],
    stats: S({ damage: 48, cooldown: 9, speed: 15, range: 40, width: 16, length: 50, blast: 90, gravity: 0 }),
    effects: [{ type: 'wave', width: 16, length: 50, speed: 15, blast: 90, color: '#2f9bff' }]
  },
  quake: {
    name: 'Deprem Asası', kind: 'power', category: 'magic', behavior: 'support',
    baseCost: 150, priority: 36, template: 'staff', held: true, grounded: false,
    keywords: ['deprem', 'quake', 'earthquake', 'sarsinti', 'yer sarsintisi', 'zeminsarsintisi'],
    stats: S({ damage: 40, cooldown: 6, speed: 0, range: 24, radius: 18, blast: 140, gravity: 0 }),
    effects: [{ type: 'quake', radius: 18, blast: 140, color: '#a0724a' }]
  },
  lightning: {
    name: 'Yıldırım Asası', kind: 'power', category: 'energy', behavior: 'support',
    baseCost: 150, priority: 35, template: 'staff', held: true, grounded: false,
    keywords: ['yildirim asasi', 'yildirim', 'simsek', 'lightning', 'gok gurultusu', 'thunder'],
    stats: S({ damage: 35, cooldown: 5, speed: 0, range: 30, count: 7, radius: 4, blast: 90, gravity: 0 }),
    effects: [{ type: 'bolt', count: 7, radius: 4, blast: 90, color: '#fff27a' }]
  },
  gravityWell: {
    name: 'Çekim Kuyusu', kind: 'power', category: 'magic', behavior: 'support',
    baseCost: 180, priority: 34, template: 'orb', held: true, grounded: false,
    keywords: ['kara delik', 'black hole', 'cekim', 'yercekimi', 'gravity', 'vortex', 'girdap'],
    stats: S({ damage: 8, cooldown: 9, speed: 0, range: 20, gravity: 0, gravityPull: 18, radius: 8, duration: 3 }),
    effects: [{ type: 'gravity', force: 18, radius: 8, duration: 3, color: '#7c3aed' }]
  },
  healAura: {
    name: 'İyileştirici Aura', kind: 'power', category: 'support', behavior: 'support',
    baseCost: 150, priority: 33, template: 'orb', held: true, grounded: false,
    keywords: ['iyilestirici', 'iyilestir', 'sifa', 'heal', 'healing', 'aura', 'can veren', 'regenerasyon'],
    stats: S({ damage: 1, cooldown: 10, speed: 0, range: 12, gravity: 0, selfHeal: 20, heal: 8, radius: 6, duration: 5 }),
    effects: [{ type: 'healAura', heal: 8, radius: 6, duration: 5, color: '#35ff9a' }]
  },
  chainLightning: {
    name: 'Zincirleme Yıldırım', kind: 'power', category: 'energy', behavior: 'ranged',
    baseCost: 170, priority: 29, template: 'staff', held: true, grounded: false,
    keywords: ['zincirleme yildirim', 'chain lightning', 'yildirim', 'simsek', 'lightning', 'zincir'],
    stats: S({ damage: 30, cooldown: 1.4, speed: 110, range: 60, chain: 3, gravity: 0 }),
    effects: [{ type: 'chain', count: 3, range: 8, falloff: 0.7, color: '#fff27a' }],
    projectile: { kind: 'lightning', speed: 110, gravity: 0, spread: 0, count: 1, chain: 3 }
  },
  tank: {
    name: 'Tank', kind: 'vehicle', category: 'vehicle', behavior: 'vehicle',
    baseCost: 220, priority: 35, template: 'tank', held: false, grounded: true,
    keywords: ['tank', 'panzer', 'zirhli arac', 'armored vehicle'],
    stats: S({ damage: 55, cooldown: 1.15, speed: 45, range: 65, splash: 3.2, gravity: -7, hp: 450, spd: 3.5, shoot: 30, ranged: true }),
    effects: [{ type: 'drive', maxSpeed: 3.5, armor: 450 }],
    projectile: { kind: 'shell', speed: 45, gravity: -7, spread: 0.02, count: 1, splash: 3.2 }
  },
  car: {
    name: 'Araba', kind: 'vehicle', category: 'vehicle', behavior: 'vehicle',
    baseCost: 150, priority: 25, template: 'car', held: false, grounded: true,
    keywords: ['araba', 'car', 'otomobil', 'jeep', 'arac', 'vehicle', 'arazi araci'],
    stats: S({ damage: 18, cooldown: 0.8, speed: 0, range: 3, hp: 280, spd: 6.5 }),
    effects: [{ type: 'drive', maxSpeed: 6.5, armor: 280, ram: 18 }]
  },
  wall: {
    name: 'Duvar', kind: 'building', category: 'building', behavior: 'building',
    baseCost: 80, priority: 25, template: 'wall', held: false, grounded: true,
    keywords: ['duvar', 'wall', 'bina', 'building', 'barikat', 'barricade', 'siper'],
    stats: S({ damage: 0, cooldown: 0, speed: 0, range: 0, hp: 500, gravity: 0 }),
    effects: [{ type: 'build', shape: 'wall', hp: 500, width: 4, height: 3 }]
  },
  tower: {
    name: 'Kule', kind: 'building', category: 'building', behavior: 'building',
    baseCost: 160, priority: 28, template: 'tower', held: false, grounded: true,
    keywords: ['kule', 'tower', 'gozetleme kulesi', 'savunma kulesi'],
    stats: S({ damage: 24, cooldown: 1, speed: 70, range: 42, hp: 420, shoot: 28, ranged: true, gravity: 0 }),
    effects: [{ type: 'build', shape: 'tower', hp: 420, autoFire: true }],
    projectile: { kind: 'bullet', speed: 70, gravity: -1, spread: 0.03, count: 1 }
  },
  turret: {
    name: 'Taret', kind: 'turret', category: 'defense', behavior: 'turret',
    baseCost: 170, priority: 30, template: 'turret', held: false, grounded: true,
    keywords: ['taret', 'turret', 'sentry', 'otomatik top', 'top kulesi'],
    stats: S({ damage: 30, cooldown: 0.8, speed: 72, range: 34, hp: 260, shoot: 30, ranged: true, gravity: -1 }),
    effects: [{ type: 'turret', autoFire: true, range: 34 }],
    projectile: { kind: 'bullet', speed: 72, gravity: -1, spread: 0.02, count: 1 }
  },
  shield: {
    name: 'Kalkan', kind: 'shield', category: 'defense', behavior: 'defense',
    baseCost: 90, priority: 20, template: 'shield', held: true, grounded: false,
    keywords: ['kalkan', 'shield', 'kubbe', 'dome', 'bariyer', 'koruma'],
    stats: S({ damage: 1, cooldown: 1.5, speed: 0, range: 4, shield: 1, hp: 180, gravity: 0 }),
    effects: [{ type: 'shield', hp: 180, duration: 6 }]
  },
  jetpack: {
    name: 'Jetpack', kind: 'jetpack', category: 'vehicle', behavior: 'jetpack',
    baseCost: 120, priority: 20, template: 'jetpack', held: false, grounded: false,
    keywords: ['jetpack', 'jet paketi', 'sirt jeti', 'ucan sirt', 'roket sirt'],
    stats: S({ damage: 0, cooldown: 0, speed: 0, range: 0, thrust: 50, gravity: 0 }),
    effects: [{ type: 'jetpack', thrust: 50, fuel: 6 }]
  },
  humanoid: {
    name: 'Kahraman', kind: 'pet', category: 'anime', behavior: 'companion',
    baseCost: 200, priority: 18, template: 'humanoid', held: false, grounded: true,
    keywords: ['insan', 'karakter', 'savasci', 'kahraman', 'dovuscu', 'ninja', 'samuray', 'korsan', 'person'],
    stats: S({ damage: 45, cooldown: 0.85, speed: 34, range: 24, hp: 320, spd: 5, shoot: 22, ranged: true, gravity: -1.2 }),
    effects: [{ type: 'walk', style: 'biped' }]
  },
  beast: {
    name: 'Yaratık', kind: 'pet', category: 'pet', behavior: 'companion',
    baseCost: 130, priority: 19, template: 'quadruped', held: false, grounded: true,
    keywords: ['hayvan', 'yaratik', 'canavar', 'animal', 'creature', 'monster', 'vahsi'],
    stats: S({ damage: 30, cooldown: 0.9, speed: 34, range: 22, hp: 220, spd: 6, gravity: -1.2 }),
    effects: [{ type: 'walk', style: 'quadruped' }]
  },
  giantBeast: {
    name: 'Dev Yaratık', kind: 'pet', category: 'monster', behavior: 'companion',
    baseCost: 900, priority: 40, template: 'quadruped', held: false, grounded: true,
    keywords: ['dev canavar', 'giant monster', 'kaiju', 'godzilla', 'titan'],
    stats: S({ damage: 85, cooldown: 1.3, speed: 30, range: 28, hp: 1200, spd: 2.6, gravity: -1.2 }),
    effects: [{ type: 'walk', style: 'quadruped' }]
  },
  drone: {
    name: 'Drone', kind: 'pet', category: 'pet', behavior: 'companion',
    baseCost: 180, priority: 25, template: 'drone', held: false, grounded: false,
    keywords: ['drone', 'dron', 'iha', 'ucan robot', 'insansiz hava'],
    stats: S({ damage: 22, cooldown: 0.7, speed: 55, range: 38, hp: 160, spd: 7, shoot: 26, ranged: true, gravity: 0 }),
    effects: [{ type: 'hover', height: 2.2 }]
  },
  prop: {
    name: 'Eşya', kind: 'prop', category: 'tool', behavior: 'prop',
    baseCost: 40, priority: 0, template: 'prop', held: false, grounded: true,
    keywords: [],
    stats: S({ damage: 6, cooldown: 0.7, speed: 0, range: 2, hp: 80, gravity: 0 }),
    effects: [{ type: 'use', mode: 'generic' }]
  },
  pickaxe: {
    name: 'Kazma', kind: 'prop', category: 'tool', behavior: 'melee',
    baseCost: 45, priority: 18, template: 'pickaxe', held: true, grounded: false,
    keywords: ['kazma', 'pickaxe', 'madenci', 'keser'],
    stats: S({ damage: 22, cooldown: 0.35, speed: 0, range: 2.6, gravity: 0, hp: 1000 })
  },
  iceSpike: {
    name: 'Buz Mızrağı', kind: 'power', category: 'magic', behavior: 'support',
    baseCost: 130, priority: 31, template: 'staff', held: true, grounded: false,
    keywords: ['buz mizrak', 'ice spike', 'buz duvar', 'buz kalkan', 'frost spike'],
    stats: S({ damage: 28, cooldown: 4, speed: 0, range: 14, radius: 6, blast: 60, gravity: 0, slow: 0.3 }),
    effects: [{ type: 'spike', count: 6, radius: 6, damage: 28, color: '#7fd8ff' }]
  },
  fireball: {
    name: 'Ateş Topu', kind: 'gun', category: 'energy', behavior: 'ranged',
    baseCost: 120, priority: 24, template: 'orb', held: true, grounded: false,
    keywords: ['ates topu', 'fireball', 'alev topu', 'meteor top', 'fire orb'],
    stats: S({ damage: 45, cooldown: 1.1, speed: 38, range: 55, splash: 3.5, gravity: -6 }),
    effects: [{ type: 'explode', radius: 3.5, damage: 45 }],
    projectile: { kind: 'fireball', speed: 38, gravity: -6, spread: 0.02, count: 1, splash: 3.5 }
  },
  poisonCloud: {
    name: 'Zehir Bulutu', kind: 'power', category: 'magic', behavior: 'support',
    baseCost: 140, priority: 32, template: 'orb', held: true, grounded: false,
    keywords: ['zehir bulutu', 'poison cloud', 'gaz', 'duman', 'toxic cloud'],
    stats: S({ damage: 6, cooldown: 6, speed: 0, range: 16, radius: 7, duration: 5, gravity: 0 }),
    effects: [{ type: 'cloud', radius: 7, dps: 6, duration: 5, color: '#7ddc3a' }]
  },
  healBeam: {
    name: 'İyileştirme Işını', kind: 'power', category: 'support', behavior: 'support',
    baseCost: 135, priority: 33, template: 'staff', held: true, grounded: false,
    keywords: ['iyilestirme isini', 'heal beam', 'sifa isini', 'can isini'],
    stats: S({ damage: 1, cooldown: 3, speed: 0, range: 22, heal: 16, duration: 2, gravity: 0 }),
    effects: [{ type: 'healBeam', heal: 16, range: 22, duration: 2, color: '#35ff9a' }]
  },
  blackHole: {
    name: 'Kara Delik', kind: 'power', category: 'magic', behavior: 'support',
    baseCost: 260, priority: 42, template: 'orb', held: true, grounded: false,
    keywords: ['kara delik', 'black hole', 'vortex', 'girdap', 'cekim kuyusu'],
    stats: S({ damage: 12, cooldown: 12, speed: 0, range: 24, gravityPull: 32, radius: 10, duration: 4, gravity: 0 }),
    effects: [{ type: 'gravity', force: 32, radius: 10, duration: 4, color: '#7c3aed' }]
  },
  timeStop: {
    name: 'Zaman Durdurucu', kind: 'power', category: 'magic', behavior: 'support',
    baseCost: 300, priority: 44, template: 'staff', held: true, grounded: false,
    keywords: ['zaman durdur', 'time stop', 'zaman durdurucu', 'kronos', 'dur zaman'],
    stats: S({ damage: 1, cooldown: 14, speed: 0, range: 20, slow: 0, duration: 3, gravity: 0 }),
    effects: [{ type: 'timeStop', radius: 20, duration: 3, color: '#9b59b6' }]
  },
  earthWall: {
    name: 'Toprak Duvar', kind: 'power', category: 'magic', behavior: 'support',
    baseCost: 90, priority: 26, template: 'staff', held: true, grounded: false,
    keywords: ['toprak duvar', 'earth wall', 'zemin yukselt', 'toprak', 'earth spike'],
    stats: S({ damage: 18, cooldown: 5, speed: 0, range: 12, radius: 4, blast: 40, gravity: 0 }),
    effects: [{ type: 'wall', width: 4, height: 2, color: '#6b4b2a' }]
  },
  wolfPack: {
    name: 'Kurt Sürüsü', kind: 'pet', category: 'pet', behavior: 'companion',
    baseCost: 260, priority: 22, template: 'quadruped', held: false, grounded: true,
    keywords: ['kurt surusu', 'wolf pack', 'suru', 'pack'],
    stats: S({ damage: 24, cooldown: 0.7, speed: 36, range: 22, hp: 180, spd: 7, gravity: -1.2 }),
    effects: [{ type: 'walk', style: 'quadruped' }, { type: 'summon', count: 3 }]
  },
  skeletonArcher: {
    name: 'İskelet Okçu', kind: 'pet', category: 'pet', behavior: 'companion',
    baseCost: 180, priority: 21, template: 'humanoid', held: false, grounded: true,
    keywords: ['iskelet okcu', 'skeleton archer', 'iskelet', 'skeleton'],
    stats: S({ damage: 26, cooldown: 1.0, speed: 55, range: 40, hp: 160, spd: 4, shoot: 26, ranged: true, gravity: -1.2 }),
    effects: [{ type: 'walk', style: 'biped' }]
  },
  golemGuard: {
    name: 'Golem Muhafız', kind: 'pet', category: 'pet', behavior: 'companion',
    baseCost: 420, priority: 24, template: 'golem', held: false, grounded: true,
    keywords: ['golem muhafiz', 'golem guard', 'tas muhafiz', 'stone guard'],
    stats: S({ damage: 40, cooldown: 1.2, speed: 30, range: 18, hp: 600, spd: 2.4, gravity: -1.2 }),
    effects: [{ type: 'walk', style: 'biped' }, { type: 'taunt', radius: 8 }]
  },
  bearTrap: {
    name: 'Ayı Tuzağı', kind: 'trap', category: 'explosive', behavior: 'trap',
    baseCost: 85, priority: 21, template: 'mine', held: false, grounded: true,
    keywords: ['ayi tuzagi', 'bear trap', 'tuzak', 'trap', 'kapan'],
    stats: S({ damage: 55, cooldown: 2.5, speed: 0, range: 2.5, splash: 2, radius: 2.5, blast: 60, gravity: 0, slow: 0.6 }),
    effects: [{ type: 'trap', slow: 0.6, duration: 3, color: '#8d8d8d' }]
  },
  laserTripwire: {
    name: 'Lazer Tuzak', kind: 'trap', category: 'energy', behavior: 'trap',
    baseCost: 110, priority: 22, template: 'mine', held: false, grounded: true,
    keywords: ['lazer tuzak', 'laser tripwire', 'tripwire', 'lazer kapan'],
    stats: S({ damage: 40, cooldown: 3, speed: 0, range: 6, splash: 1, radius: 6, blast: 50, gravity: 0 }),
    effects: [{ type: 'tripwire', length: 6, damage: 40, color: '#35d0ff' }]
  },
  poisonMine: {
    name: 'Zehir Mayını', kind: 'trap', category: 'explosive', behavior: 'trap',
    baseCost: 95, priority: 21, template: 'mine', held: false, grounded: true,
    keywords: ['zehir mayini', 'poison mine', 'zehir tuzak', 'toxic mine'],
    stats: S({ damage: 35, cooldown: 2, speed: 0, range: 4, splash: 5, radius: 5, blast: 70, gravity: 0 }),
    effects: [{ type: 'explode', radius: 5, damage: 35 }, { type: 'poison', dps: 5, duration: 4, color: '#7ddc3a' }]
  },
  coverWall: {
    name: 'Siper Duvarı', kind: 'building', category: 'building', behavior: 'building',
    baseCost: 60, priority: 24, template: 'wall', held: false, grounded: true,
    keywords: ['siper duvari', 'cover wall', 'siper', 'barricade', 'barikat'],
    stats: S({ damage: 0, cooldown: 0, speed: 0, range: 0, hp: 320, gravity: 0 }),
    effects: [{ type: 'build', shape: 'wall', hp: 320, width: 3, height: 1.5 }]
  },
  bridge: {
    name: 'Köprü', kind: 'building', category: 'building', behavior: 'building',
    baseCost: 70, priority: 23, template: 'wall', held: false, grounded: true,
    keywords: ['kopru', 'bridge', 'gecit'],
    stats: S({ damage: 0, cooldown: 0, speed: 0, range: 0, hp: 260, gravity: 0 }),
    effects: [{ type: 'build', shape: 'bridge', hp: 260, width: 6, height: 0.4 }]
  },
  ramp: {
    name: 'Rampa', kind: 'building', category: 'building', behavior: 'building',
    baseCost: 55, priority: 22, template: 'wall', held: false, grounded: true,
    keywords: ['rampa', 'ramp', 'egim', 'slope'],
    stats: S({ damage: 0, cooldown: 0, speed: 0, range: 0, hp: 220, gravity: 0 }),
    effects: [{ type: 'build', shape: 'ramp', hp: 220, width: 4, height: 2 }]
  },
  hoverBike: {
    name: 'Hover Bike', kind: 'vehicle', category: 'vehicle', behavior: 'vehicle',
    baseCost: 170, priority: 26, template: 'car', held: false, grounded: false,
    keywords: ['hover bike', 'hoverbike', 'ucan motor', 'hover motor'],
    stats: S({ damage: 16, cooldown: 0.6, speed: 0, range: 3, hp: 220, spd: 9, gravity: 0 }),
    effects: [{ type: 'drive', maxSpeed: 9, armor: 220, hover: true }]
  },
  motorcycle: {
    name: 'Motosiklet', kind: 'vehicle', category: 'vehicle', behavior: 'vehicle',
    baseCost: 130, priority: 24, template: 'car', held: false, grounded: true,
    keywords: ['motosiklet', 'motorcycle', 'motor', 'bike'],
    stats: S({ damage: 14, cooldown: 0.5, speed: 0, range: 3, hp: 180, spd: 8, gravity: -1.2 }),
    effects: [{ type: 'drive', maxSpeed: 8, armor: 180 }]
  },
  mechSuit: {
    name: 'Mekanik Zırh', kind: 'vehicle', category: 'vehicle', behavior: 'vehicle',
    baseCost: 340, priority: 32, template: 'robot', held: false, grounded: true,
    keywords: ['mekanik zirh', 'mech suit', 'mecha suit', 'zirhli mecha'],
    stats: S({ damage: 38, cooldown: 0.9, speed: 40, range: 30, hp: 520, spd: 3, shoot: 32, ranged: true, gravity: -1.2 }),
    effects: [{ type: 'drive', maxSpeed: 3, armor: 520, ram: 38 }],
    projectile: { kind: 'bullet', speed: 40, gravity: -1, spread: 0.03, count: 1 }
  },
  flamethrower: {
    name: 'Alev Makinesi', kind: 'gun', category: 'fire', behavior: 'ranged',
    baseCost: 150, priority: 25, template: 'laser', held: true, grounded: false,
    keywords: ['alev makinesi', 'flamethrower', 'flame thrower', 'ates puskurtucu'],
    stats: S({ damage: 9, cooldown: 0.08, speed: 38, range: 16, spread: 0.22 }),
    effects: [{ type: 'burn', element: 'ateş', dps: 6, duration: 1.6 }],
    projectile: { kind: 'flame', speed: 38, gravity: 0, spread: 0.22, count: 1 }
  },
  freezeRay: {
    name: 'Dondurucu Işın', kind: 'gun', category: 'energy', behavior: 'ranged',
    baseCost: 165, priority: 25, template: 'laser', held: true, grounded: false,
    keywords: ['dondurucu isin', 'freeze ray', 'buz isini', 'dondurma isini'],
    stats: S({ damage: 14, cooldown: 0.55, speed: 90, range: 55, slow: 0.35 }),
    effects: [{ type: 'slow', amount: 0.35, duration: 2.2, element: 'buz' }],
    projectile: { kind: 'beam', speed: 90, gravity: 0, spread: 0.01, count: 1 }
  },
  grenadeLauncher: {
    name: 'Bomba Atar', kind: 'gun', category: 'explosive', behavior: 'ranged',
    baseCost: 190, priority: 27, template: 'bazooka', held: true, grounded: false,
    keywords: ['bomba atar', 'grenade launcher', 'el bombasi atan', 'bombardiman'],
    stats: S({ damage: 42, cooldown: 1.15, speed: 44, range: 50, splash: 54, blast: 3.2 }),
    effects: [{ type: 'explosion', radius: 3.2, damage: 42 }],
    projectile: { kind: 'grenade', speed: 44, gravity: -8, spread: 0.04, count: 1, splash: 3.2 }
  },
  crossbow: {
    name: 'Arbalet', kind: 'gun', category: 'weapon', behavior: 'ranged',
    baseCost: 120, priority: 24, template: 'bow', held: true, grounded: false,
    keywords: ['arbalet', 'crossbow', 'tatar yayi'],
    stats: S({ damage: 55, cooldown: 1.3, speed: 120, range: 80, pierce: 1 }),
    effects: [{ type: 'pierce', count: 1 }],
    projectile: { kind: 'arrow', speed: 120, gravity: -2.2, spread: 0.01, count: 1, pierce: 1 }
  },
  chainsaw: {
    name: 'Motorlu Testere', kind: 'melee', category: 'weapon', behavior: 'melee',
    baseCost: 135, priority: 25, template: 'axe', held: true, grounded: false,
    keywords: ['motorlu testere', 'chainsaw', 'zincirli testere'],
    stats: S({ damage: 26, cooldown: 0.22, speed: 0, range: 2.8, splash: 12 }),
    effects: [{ type: 'bleed', dps: 5, duration: 1.4 }]
  },
  warhammer: {
    name: 'Savaş Çekici', kind: 'melee', category: 'weapon', behavior: 'melee',
    baseCost: 145, priority: 25, template: 'axe', held: true, grounded: false,
    keywords: ['savas cekici', 'warhammer', 'war hammer', 'balyoz'],
    stats: S({ damage: 72, cooldown: 1.1, speed: 0, range: 3.2, splash: 26, blast: 2.2 }),
    effects: [{ type: 'shockwave', radius: 2.2, damage: 26 }]
  },
  katana: {
    name: 'Katana', kind: 'melee', category: 'weapon', behavior: 'melee',
    baseCost: 95, priority: 24, template: 'sword', held: true, grounded: false,
    keywords: ['katana', 'samuray kilici', 'japon kilici'],
    stats: S({ damage: 44, cooldown: 0.42, speed: 0, range: 3, pierce: 1 }),
    effects: [{ type: 'slash', arc: 1.4, element: 'fiziksel' }]
  },
  scythe: {
    name: 'Tırpan', kind: 'melee', category: 'weapon', behavior: 'melee',
    baseCost: 125, priority: 24, template: 'axe', held: true, grounded: false,
    keywords: ['tirpan', 'scythe', 'olum oragi', 'reaper'],
    stats: S({ damage: 58, cooldown: 0.75, speed: 0, range: 3.6, vampire: 0.35 }),
    effects: [{ type: 'lifesteal', amount: 0.35 }]
  },
  plasmaCannon: {
    name: 'Plazma Topu', kind: 'gun', category: 'energy', behavior: 'ranged',
    baseCost: 260, priority: 30, template: 'laser', held: true, grounded: false,
    keywords: ['plazma topu', 'plasma cannon', 'plazma silahi', 'enerji topu'],
    stats: S({ damage: 78, cooldown: 1.4, speed: 110, range: 75, splash: 40, blast: 2.8, pierce: 1 }),
    effects: [{ type: 'explosion', radius: 2.8, damage: 40, element: 'elektrik' }],
    projectile: { kind: 'plasma', speed: 110, gravity: 0, spread: 0.01, count: 1, splash: 2.8 }
  },
  teslaCoil: {
    name: 'Tesla Bobini', kind: 'turret', category: 'energy', behavior: 'turret',
    baseCost: 230, priority: 29, template: 'tower', held: false, grounded: true,
    keywords: ['tesla bobini', 'tesla coil', 'yildirim kulesi', 'elektrik kulesi'],
    stats: S({ damage: 24, cooldown: 0.85, speed: 0, range: 18, chain: 3, hp: 260 }),
    effects: [{ type: 'chainLightning', jumps: 3, range: 6, element: 'elektrik' }]
  }
};

// ---------------------------------------------------------------------------
// TANINMIŞ VARLIKLAR
// İsimler ve anime karakterleri burada tanınır; bilinmeyen isim silaha düşmez.
// ---------------------------------------------------------------------------
export const ENTITIES = [
  { id: 'zoro', name: 'Zoro', phrases: ['zoro', 'roronoa zoro'], type: 'humanoid', template: 'zoro', height: 2.45, cost: 220, hp: 340, damage: 48, spd: 5, palette: { primary: COLORS.greenDark, secondary: COLORS.black, accent: COLORS.white, skin: COLORS.skin } },
  { id: 'luffy', name: 'Luffy', phrases: ['luffy', 'monkey d luffy'], type: 'humanoid', template: 'luffy', height: 2.3, cost: 210, hp: 330, damage: 46, spd: 5.2, palette: { primary: COLORS.red, secondary: COLORS.blue, accent: COLORS.gold, skin: COLORS.skin } },
  { id: 'naruto', name: 'Naruto', phrases: ['naruto', 'uzumaki naruto'], type: 'humanoid', template: 'naruto', height: 2.3, cost: 205, hp: 320, damage: 45, spd: 5.4, palette: { primary: COLORS.orange, secondary: COLORS.blue, accent: COLORS.gold, skin: COLORS.skin } },
  { id: 'goku', name: 'Goku', phrases: ['goku', 'son goku', 'saiyan', 'sayayin'], type: 'humanoid', template: 'goku', height: 2.35, cost: 230, hp: 360, damage: 52, spd: 5.6, palette: { primary: COLORS.orange, secondary: COLORS.blue, accent: COLORS.black, skin: COLORS.skin } },
  { id: 'kelo', name: 'Keloğlan', phrases: ['kologlan', 'keloglan', 'kelo'], type: 'humanoid', template: 'hero', height: 2.1, cost: 190, hp: 280, damage: 38, spd: 5, palette: { primary: COLORS.orange, secondary: COLORS.brown, accent: COLORS.skin, skin: COLORS.skin } },
  { id: 'saitama', name: 'Saitama', phrases: ['saitama', 'one punch'], type: 'humanoid', template: 'hero', height: 2.3, cost: 260, hp: 500, damage: 80, spd: 6, palette: { primary: COLORS.gold, secondary: COLORS.red, accent: COLORS.white, skin: COLORS.skin } },
  { id: 'godzilla', name: 'Godzilla', phrases: ['godzilla', 'gojira'], type: 'giant', template: 'godzilla', height: 22, cost: 1100, hp: 1400, damage: 90, spd: 2.4, palette: { primary: COLORS.greenDark, secondary: COLORS.green, accent: COLORS.electric, skin: COLORS.greenDark } },
  { id: 'titan', name: 'Titan', phrases: ['titan', 'dev titan'], type: 'giant', template: 'humanoid', height: 14, cost: 900, hp: 1100, damage: 80, spd: 2.8, palette: { primary: COLORS.skinDark, secondary: COLORS.brown, accent: COLORS.red, skin: COLORS.skinDark } },
  { id: 'dragon', name: 'Ejderha', phrases: ['ejderha', 'ejder', 'dragon', 'wyvern', 'drake'], type: 'beast', template: 'dragon', height: 5.2, cost: 500, hp: 700, damage: 65, spd: 5, flying: true, ranged: true, palette: { primary: COLORS.green, secondary: COLORS.greenDark, accent: COLORS.gold, skin: COLORS.greenLight } },
  { id: 'lion', name: 'Aslan', phrases: ['aslan', 'lion'], type: 'beast', template: 'lion', height: 1.7, cost: 130, hp: 220, damage: 30, spd: 6, palette: { primary: COLORS.sand, secondary: COLORS.brown, accent: COLORS.gold, skin: COLORS.sand } },
  { id: 'wolf', name: 'Kurt', phrases: ['kurt', 'wolf'], type: 'beast', template: 'wolf', height: 1.35, cost: 110, hp: 160, damage: 26, spd: 7, palette: { primary: COLORS.grey, secondary: COLORS.steelDark, accent: COLORS.gold, skin: COLORS.grey } },
  { id: 'trex', name: 'T-Rex', phrases: ['trex', 't rex', 'tyranno', 'dinozor', 'dino', 'raptor'], type: 'beast', template: 'trex', height: 4.2, cost: 240, hp: 500, damage: 55, spd: 5, palette: { primary: COLORS.green, secondary: COLORS.greenDark, accent: COLORS.gold, skin: COLORS.greenLight } },
  { id: 'robot', name: 'Robot', phrases: ['robot', 'android', 'mecha', 'mech', 'cyborg'], type: 'mech', template: 'robot', height: 2.7, cost: 260, hp: 420, damage: 38, spd: 4, ranged: true, palette: { primary: COLORS.steel, secondary: COLORS.steelDark, accent: COLORS.teal, skin: COLORS.steel } },
  { id: 'golem', name: 'Golem', phrases: ['golem', 'tas dev', 'stone giant'], type: 'mech', template: 'golem', height: 4.2, cost: 380, hp: 800, damage: 60, spd: 2.8, palette: { primary: COLORS.stone, secondary: COLORS.steelDark, accent: COLORS.gold, skin: COLORS.stone } },
  { id: 'goblin', name: 'Goblin', phrases: ['goblin', 'ork', 'orc'], type: 'humanoid', template: 'monster', height: 1.6, cost: 140, hp: 180, damage: 28, spd: 6, palette: { primary: COLORS.greenDark, secondary: COLORS.brown, accent: COLORS.red, skin: COLORS.greenLight } },
  { id: 'zombie', name: 'Zombi', phrases: ['zombi', 'zombie'], type: 'humanoid', template: 'monster', height: 2.1, cost: 120, hp: 240, damage: 24, spd: 2.5, palette: { primary: COLORS.greenDark, secondary: COLORS.steelDark, accent: COLORS.red, skin: COLORS.greenLight } },
  { id: 'demon', name: 'Demon', phrases: ['demon', 'seytan', 'iblis'], type: 'humanoid', template: 'monster', height: 2.8, cost: 360, hp: 520, damage: 58, spd: 5, palette: { primary: COLORS.redDark, secondary: COLORS.black, accent: COLORS.fire, skin: COLORS.red } },
  { id: 'genie', name: 'Cin', phrases: ['cin', 'genie', 'lamba ruhu', 'aladdin', 'alaaddin', 'lamba', 'sihirli lamba'], type: 'humanoid', template: 'genie', height: 2.9, cost: 300, hp: 300, damage: 40, spd: 5, flying: true, ranged: true, palette: { primary: COLORS.gold, secondary: COLORS.teal, accent: COLORS.magenta, skin: COLORS.gold } },
  { id: 'pikachu', name: 'Pikachu', phrases: ['pikachu', 'pika'], type: 'beast', template: 'wolf', height: 1.1, cost: 160, hp: 190, damage: 34, spd: 7.2, ranged: true, palette: { primary: COLORS.gold, secondary: COLORS.orange, accent: COLORS.red, skin: COLORS.gold } },
  { id: 'batman', name: 'Batman', phrases: ['batman', 'bruce wayne'], type: 'humanoid', template: 'hero', height: 2.3, cost: 240, hp: 340, damage: 44, spd: 5.6, palette: { primary: COLORS.black, secondary: COLORS.steelDark, accent: COLORS.gold, skin: COLORS.skin } },
  { id: 'spiderman', name: 'Örümcek Adam', phrases: ['spiderman', 'spider man', 'orumcek adam', 'peter parker'], type: 'humanoid', template: 'hero', height: 2.2, cost: 230, hp: 310, damage: 42, spd: 7, palette: { primary: COLORS.red, secondary: COLORS.blue, accent: COLORS.white, skin: COLORS.red } },
  { id: 'ironman', name: 'Iron Man', phrases: ['ironman', 'iron man', 'demir adam', 'tony stark'], type: 'mech', template: 'robot', height: 2.4, cost: 300, hp: 420, damage: 50, spd: 5.4, ranged: true, palette: { primary: COLORS.red, secondary: COLORS.gold, accent: COLORS.teal, skin: COLORS.red } },
  { id: 'hulk', name: 'Hulk', phrases: ['hulk', 'dokunulmaz'], type: 'giant', template: 'humanoid', height: 4.2, cost: 380, hp: 900, damage: 78, spd: 4.2, palette: { primary: COLORS.green, secondary: COLORS.greenDark, accent: COLORS.purple, skin: COLORS.green } },
  { id: 'thanos', name: 'Thanos', phrases: ['thanos', 'mor dev'], type: 'giant', template: 'humanoid', height: 4.6, cost: 520, hp: 1000, damage: 88, spd: 4, palette: { primary: COLORS.purple, secondary: COLORS.gold, accent: COLORS.electric, skin: COLORS.purple } },
  { id: 'mario', name: 'Mario', phrases: ['mario', 'super mario'], type: 'humanoid', template: 'hero', height: 1.6, cost: 150, hp: 220, damage: 32, spd: 6.4, palette: { primary: COLORS.red, secondary: COLORS.blue, accent: COLORS.gold, skin: COLORS.skin } },
  { id: 'sonic', name: 'Sonic', phrases: ['sonic', 'kirpi sonic'], type: 'beast', template: 'wolf', height: 1.4, cost: 170, hp: 180, damage: 30, spd: 9.5, palette: { primary: COLORS.blue, secondary: COLORS.blueLight, accent: COLORS.white, skin: COLORS.blue } },
  { id: 'shrek', name: 'Shrek', phrases: ['shrek', 'yesil dev'], type: 'humanoid', template: 'monster', height: 2.6, cost: 200, hp: 420, damage: 42, spd: 4.4, palette: { primary: COLORS.greenDark, secondary: COLORS.brown, accent: COLORS.skin, skin: COLORS.greenLight } },
  { id: 'creeper', name: 'Creeper', phrases: ['creeper', 'minecraft creeper'], type: 'mech', template: 'monster', height: 1.8, cost: 130, hp: 160, damage: 55, spd: 3.8, palette: { primary: COLORS.green, secondary: COLORS.greenDark, accent: COLORS.black, skin: COLORS.green } },
  { id: 'amongus', name: 'Among Us', phrases: ['among us', 'amongus', 'impostor', 'hain'], type: 'humanoid', template: 'hero', height: 1.5, cost: 140, hp: 200, damage: 34, spd: 6, palette: { primary: COLORS.red, secondary: COLORS.steel, accent: COLORS.glass, skin: COLORS.red } },
  { id: 'messi', name: 'Messi', phrases: ['messi', 'lionel messi'], type: 'humanoid', template: 'hero', height: 1.75, cost: 180, hp: 240, damage: 36, spd: 7.4, palette: { primary: COLORS.blueLight, secondary: COLORS.red, accent: COLORS.white, skin: COLORS.skin } },
  { id: 'ronaldo', name: 'Ronaldo', phrases: ['ronaldo', 'cristiano ronaldo', 'cr7'], type: 'humanoid', template: 'hero', height: 1.85, cost: 180, hp: 245, damage: 37, spd: 7.2, palette: { primary: COLORS.red, secondary: COLORS.green, accent: COLORS.gold, skin: COLORS.skin } },
  { id: 'sans', name: 'Sans', phrases: ['sans', 'undertale sans'], type: 'humanoid', template: 'monster', height: 1.6, cost: 210, hp: 260, damage: 46, spd: 5.8, ranged: true, palette: { primary: COLORS.white, secondary: COLORS.blueLight, accent: COLORS.electric, skin: COLORS.bone } },
  { id: 'vader', name: 'Darth Vader', phrases: ['darth vader', 'vader', 'dart vader'], type: 'humanoid', template: 'hero', height: 2.4, cost: 280, hp: 380, damage: 52, spd: 4.8, palette: { primary: COLORS.black, secondary: COLORS.steelDark, accent: COLORS.red, skin: COLORS.black } },
  { id: 'superman', name: 'Superman', phrases: ['superman', 'super men', 'kriptonlu'], type: 'humanoid', template: 'hero', height: 2.4, cost: 320, hp: 520, damage: 62, spd: 8.5, flying: true, palette: { primary: COLORS.blue, secondary: COLORS.red, accent: COLORS.gold, skin: COLORS.skin } },
  { id: 'deadpool', name: 'Deadpool', phrases: ['deadpool', 'dead pool'], type: 'humanoid', template: 'hero', height: 2.2, cost: 250, hp: 360, damage: 48, spd: 6.6, palette: { primary: COLORS.red, secondary: COLORS.black, accent: COLORS.steel, skin: COLORS.red } },
  { id: 'wolverine', name: 'Wolverine', phrases: ['wolverine', 'logan', 'kurt adam'], type: 'humanoid', template: 'hero', height: 2.1, cost: 245, hp: 380, damage: 52, spd: 6.2, palette: { primary: COLORS.gold, secondary: COLORS.blue, accent: COLORS.steel, skin: COLORS.skin } },
  { id: 'sasuke', name: 'Sasuke', phrases: ['sasuke', 'uchiha sasuke'], type: 'humanoid', template: 'hero', height: 2.3, cost: 215, hp: 320, damage: 47, spd: 6.8, palette: { primary: COLORS.black, secondary: COLORS.blue, accent: COLORS.red, skin: COLORS.skin } },
  { id: 'itachi', name: 'Itachi', phrases: ['itachi', 'uchiha itachi'], type: 'humanoid', template: 'hero', height: 2.3, cost: 225, hp: 330, damage: 49, spd: 6.4, palette: { primary: COLORS.black, secondary: COLORS.red, accent: COLORS.white, skin: COLORS.skin } },
  { id: 'kratos', name: 'Kratos', phrases: ['kratos', 'god of war'], type: 'humanoid', template: 'hero', height: 2.5, cost: 300, hp: 520, damage: 72, spd: 5.6, palette: { primary: COLORS.red, secondary: COLORS.steelDark, accent: COLORS.skin, skin: COLORS.skin } },
  { id: 'steve', name: 'Steve', phrases: ['steve', 'minecraft steve'], type: 'humanoid', template: 'hero', height: 1.9, cost: 130, hp: 200, damage: 30, spd: 5.4, palette: { primary: COLORS.teal, secondary: COLORS.blue, accent: COLORS.brown, skin: COLORS.skin } },
  { id: 'freddy', name: 'Freddy', phrases: ['freddy', 'freddy krueger'], type: 'humanoid', template: 'monster', height: 2.2, cost: 210, hp: 280, damage: 46, spd: 5, palette: { primary: COLORS.brown, secondary: COLORS.redDark, accent: COLORS.steel, skin: COLORS.orange } },
  { id: 'horse', name: 'At', phrases: ['at', 'horse', 'kisrak', 'aygir'], type: 'beast', template: 'quadruped', height: 2.4, cost: 160, hp: 300, damage: 30, spd: 8.5, palette: { primary: COLORS.brown, secondary: COLORS.black, accent: COLORS.sand, skin: COLORS.brown } },
  { id: 'elephant', name: 'Fil', phrases: ['fil', 'elephant'], type: 'beast', template: 'quadruped', height: 3.4, cost: 320, hp: 700, damage: 52, spd: 3.6, palette: { primary: COLORS.grey, secondary: COLORS.steelDark, accent: COLORS.bone, skin: COLORS.grey } },
  { id: 'bear', name: 'Ayı', phrases: ['ayi', 'bear', 'boz ayi'], type: 'beast', template: 'quadruped', height: 2.6, cost: 240, hp: 520, damage: 55, spd: 4.8, palette: { primary: COLORS.brown, secondary: COLORS.black, accent: COLORS.sand, skin: COLORS.brown } },
  { id: 'tiger', name: 'Kaplan', phrases: ['kaplan', 'tiger'], type: 'beast', template: 'lion', height: 1.9, cost: 230, hp: 360, damage: 52, spd: 6.8, palette: { primary: COLORS.orange, secondary: COLORS.black, accent: COLORS.white, skin: COLORS.orange } },
  { id: 'panther', name: 'Panter', phrases: ['panter', 'panther', 'leopar', 'leopard'], type: 'beast', template: 'lion', height: 1.8, cost: 220, hp: 340, damage: 50, spd: 7.2, palette: { primary: COLORS.black, secondary: COLORS.gold, accent: COLORS.steelDark, skin: COLORS.black } },
  { id: 'gorilla', name: 'Goril', phrases: ['goril', 'gorilla'], type: 'beast', template: 'monster', height: 2.4, cost: 260, hp: 560, damage: 62, spd: 4.4, palette: { primary: COLORS.black, secondary: COLORS.steelDark, accent: COLORS.skin, skin: COLORS.black } }
];

// ---------------------------------------------------------------------------
// BİRLEŞTİRME KELİMELERİ
// Sıra önemsizdir: motor aktifleri kimliğe göre sıralar, etkileri çarpar/toplar.
// ---------------------------------------------------------------------------
export const MODIFIERS = [
  {
    id: 'giant', prefix: 'Dev', order: 10, exclusive: 'size', priority: 90,
    patterns: [/\b(dev|devasa|giant|mega|buyuk|huge|colossal)\b/],
    cost: 1.7, scale: 1.8,
    mult: { damage: 1.5, hp: 2.2, splash: 1.35, radius: 1.3 },
    add: {},
    tags: ['giant']
  },
  {
    id: 'mini', prefix: 'Mini', order: 20, exclusive: 'size', priority: 40,
    patterns: [/\b(mini|minik|kucuk|small|tiny|pocket)\b/],
    cost: 0.7, scale: 0.6,
    mult: { damage: 0.8, hp: 0.6 },
    add: {},
    tags: ['mini']
  },
  {
    id: 'double', prefix: 'Çift', order: 30, exclusive: 'count', priority: 60,
    patterns: [/\b(cift|double|ikiz|twin|ikili|dual)\w*/],
    cost: 1.8, scale: 1.05,
    mult: { cooldown: 0.6, damage: 1.1 },
    add: { count: 1 },
    tags: ['double'], model: { twin: true }
  },
  {
    id: 'fast', prefix: 'Hızlı', order: 40,
    patterns: [/\b(hizli|fast|hiz|speed|rapid)\w*/],
    cost: 1.3, scale: 1,
    mult: { cooldown: 0.65, speed: 1.35 },
    add: {},
    tags: ['fast']
  },
  {
    id: 'armored', prefix: 'Zırhlı', order: 50,
    patterns: [/\b(zirhli|armored|armoured|armor|plated)\w*/],
    cost: 1.4, scale: 1.05,
    mult: { hp: 1.9 },
    add: {},
    tags: ['armored'], model: { material: 'metal' }
  },
  {
    id: 'flying', prefix: 'Uçan', order: 60,
    patterns: [/\b(ucan|flying|fly|hover|winged)\w*/],
    cost: 1.5, scale: 1,
    mult: { spd: 1.25 },
    add: {},
    tags: ['flying'], model: { grounded: false, animation: 'hover' }
  },
  {
    id: 'ice', prefix: 'Buzlu', order: 70, element: 'ice', tint: COLORS.ice, blend: 0.55,
    patterns: [/\b(buz|buzlu|ice|icy|frost|donmus|dondur|freeze)\w*/],
    cost: 1.3, scale: 1,
    mult: { damage: 1.04 },
    add: { slow: 0.12 },
    effects: [{ type: 'slow', factor: 0.55, duration: 1.6, color: '#7fd8ff' }],
    tags: ['ice']
  },
  {
    id: 'fire', prefix: 'Ateşli', order: 80, element: 'fire', tint: COLORS.fire, blend: 0.55,
    patterns: [/\b(ates|atesli|alev|alevli|fire|flame|burning)\w*/],
    cost: 1.3, scale: 1,
    mult: { damage: 1.08 },
    add: { splash: 0.8 },
    effects: [{ type: 'burn', dps: 5, duration: 2.2, color: '#ff6a1a' }],
    tags: ['fire']
  },
  {
    id: 'poison', prefix: 'Zehirli', order: 90, element: 'poison', tint: COLORS.poison, blend: 0.55,
    patterns: [/\b(zehir|zehirli|poison|asit|acid|toksik|venom)\w*/],
    cost: 1.25, scale: 1,
    mult: { damage: 1.02 },
    add: { splash: 0.3 },
    effects: [{ type: 'poison', dps: 4, duration: 4, color: '#7ddc3a' }],
    tags: ['poison']
  },
  {
    id: 'electric', prefix: 'Elektrikli', order: 100, element: 'electric', tint: COLORS.electric, blend: 0.55,
    patterns: [/\b(elektrik|elektrikli|electric|sok|shock|static)\w*/],
    cost: 1.35, scale: 1,
    mult: { speed: 1.1 },
    add: { chain: 1 },
    effects: [{ type: 'chain', count: 1, range: 7, falloff: 0.7, color: '#fff27a' }],
    tags: ['electric']
  },
  {
    id: 'sticky', prefix: 'Yapışkan', order: 110,
    patterns: [/\b(yapiskan|sticky|glue|zamk|yapis)\w*/],
    cost: 1.2, scale: 1,
    mult: {},
    add: { slow: 0.25 },
    effects: [{ type: 'slow', factor: 0.35, duration: 2.5, color: '#b8f36b' }],
    tags: ['sticky']
  },
  {
    id: 'explosive', prefix: 'Patlayıcı', order: 120,
    patterns: [/\b(patlayici|explosive|blast|bombastic)\w*/],
    cost: 1.45, scale: 1,
    mult: { splash: 1.6, damage: 1.1 },
    add: {},
    effects: [{ type: 'explode', radiusBonus: 2.5, color: '#ff5555' }],
    tags: ['explosive']
  },
  {
    id: 'vampire', prefix: 'Vampir', order: 130,
    patterns: [/\b(vampir|vampire|kan emen|lifesteal|drain)\w*/],
    cost: 1.4, scale: 1,
    mult: {},
    add: { vampire: 0.18 },
    effects: [{ type: 'lifesteal', ratio: 0.18, color: '#d62828' }],
    tags: ['vampire']
  },
  {
    id: 'teleporting', prefix: 'Işınlayan', order: 140,
    patterns: [/\b(isinlayan|isinlayici|teleporting|teleporter|warp|blink)\w*/],
    cost: 1.5, scale: 1,
    mult: {},
    add: { teleport: 1 },
    effects: [{ type: 'teleport', mode: 'onHit' }],
    tags: ['teleporting']
  },
  {
    id: 'radioactive', prefix: 'Radyoaktif', order: 125, element: 'poison', tint: COLORS.poison, blend: 0.55,
    patterns: [/\b(radyoaktif|radioactive|radyasyon|radiation)\w*/],
    cost: 1.5, scale: 1,
    mult: { damage: 1.12, splash: 1.4 },
    add: { splash: 1.2 },
    effects: [{ type: 'poison', dps: 6, duration: 5, color: '#7ddc3a' }, { type: 'areaDamage', radius: 4, dps: 3, color: '#aaff00' }],
    tags: ['radioactive']
  },
  {
    id: 'holy', prefix: 'Kutsal', order: 135, element: 'gold', tint: COLORS.gold, blend: 0.45,
    patterns: [/\b(kutsal|holy|sacred|divine|kutsanmis)\w*/],
    cost: 1.4, scale: 1,
    mult: { damage: 1.15 },
    add: { selfHeal: 4 },
    effects: [{ type: 'heal', amount: 4, color: '#ffc94d' }, { type: 'bonusVsUndead', factor: 1.5 }],
    tags: ['holy']
  },
  {
    id: 'shadow', prefix: 'Gölge', order: 145, element: 'void', tint: COLORS.void, blend: 0.5,
    patterns: [/\b(golge|shadow|dark|karanlik|stealth|gizli)\w*/],
    cost: 1.35, scale: 1,
    mult: { speed: 1.2 },
    add: {},
    effects: [{ type: 'stealth', duration: 3, color: '#7c3aed' }, { type: 'crit', chance: 0.2, multiplier: 2 }],
    tags: ['shadow']
  },
  {
    id: 'colossal', prefix: 'Kolosal', order: 8, exclusive: 'size', priority: 95,
    patterns: [/\b(kolosal|colossal|devasa|ultra dev|mega dev)\w*/],
    cost: 2.4, scale: 2.6,
    mult: { damage: 1.9, hp: 3.0, splash: 1.6, radius: 1.5 },
    add: {},
    tags: ['colossal', 'giant']
  }
];

export const PREFIX_ORDER = MODIFIERS.map((mod) => mod.id);

export function getAllowedKinds() {
  return [...new Set(Object.values(BEHAVIORS).map((entry) => entry.kind))];
}

export function behaviorList() {
  return Object.entries(BEHAVIORS).map(([id, entry]) => ({ id, ...entry }));
}

export function behaviorEntry(id) {
  return BEHAVIORS[id] || null;
}

export function entityById(id) {
  return ENTITIES.find((entity) => entity.id === id) || null;
}
