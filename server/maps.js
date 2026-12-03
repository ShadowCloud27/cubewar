// Arena tanımları: sunucu bu veriyi istemciye gönderir, istemci de sahnede kurar.

export const GROUND = {
  tile: 5,          // karo kenarı (dünya birimi)
  layers: 3,        // üst / orta / alt katman
  thickness: 0.35,  // her katmanın kalınlığı
  subs: 36,         // katman başına alt küp (6×6): her kazış bir alt küpü alır
  yields: [20, 14, 9] // eski katman verimi (geriye dönük uyumluluk)
};

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const MAPS = [
  {
    id: 'neon',
    name: 'Neon Arena',
    tag: 'Neon koridorlar · merkez platform',
    radius: 58,
    gravity: -24,
    seed: 90210,
    cubeCount: 150,
    theme: {
      deco: 'neon',
      sky: 0x070a17,
      fog: 0x0a0f22,
      ground: 0x121a30,
      groundEdge: 0x1d2b4d,
      accent: 0x35d0ff,
      accent2: 0xff4d8d,
      light: 0x9fd8ff
    },
    obstacles: [
      { x: 0, z: 0, w: 8, d: 8, h: 1.6 },
      { x: 15, z: 12, w: 3, d: 3, h: 4.0 },
      { x: -15, z: -12, w: 3, d: 3, h: 4.0 },
      { x: 18, z: 0, w: 3, d: 6, h: 2.0 },
      { x: -18, z: 0, w: 3, d: 6, h: 2.0 },
      { x: 0, z: 22, w: 5, d: 2, h: 1.2 },
      { x: 0, z: -22, w: 5, d: 2, h: 1.2 },
      { x: 30, z: 18, w: 6, d: 2.5, h: 1.4 },
      { x: -30, z: -18, w: 6, d: 2.5, h: 1.4 },
      { x: 30, z: -18, w: 2.5, d: 6, h: 1.4 },
      { x: -30, z: 18, w: 2.5, d: 6, h: 1.4 },
      { x: 0, z: 34, w: 8, d: 1.5, h: 2.4 },
      { x: 0, z: -34, w: 8, d: 1.5, h: 2.4 },
      { x: 22, z: 26, w: 4, d: 4, h: 2.4 },
      { x: -22, z: -26, w: 4, d: 4, h: 2.4 },
      // NEON: Holographic projectors and energy beams
      { x: 10, z: 10, w: 2, d: 2, h: 3.0, type: 'projector', color: 0x35d0ff },
      { x: -10, z: -10, w: 2, d: 2, h: 3.0, type: 'projector', color: 0xff4d8d },
      { x: 25, z: 25, w: 1, d: 1, h: 4.5, type: 'energyBeam' },
      { x: -25, z: -25, w: 1, d: 1, h: 4.5, type: 'energyBeam' }
    ],
    decorative: [
      // Neon rings hanging from ceiling
      { x: 0, z: 30, w: 12, d: 0.2, h: 0.2, color: 0x35d0ff, rotation: 0 },
      { x: 0, z: -30, w: 12, d: 0.2, h: 0.2, color: 0xff4d8d, rotation: Math.PI },
      { x: 30, z: 0, w: 0.2, d: 12, h: 0.2, color: 0x35d0ff, rotation: Math.PI / 2 },
      { x: -30, z: 0, w: 0.2, d: 12, h: 0.2, color: 0xff4d8d, rotation: -Math.PI / 2 }
    ]
  },
  {
    id: 'dune',
    name: 'Kum Fırtınası',
    tag: 'Kum tepeleri · açık orta alan',
    radius: 64,
    gravity: -20,
    seed: 424242,
    cubeCount: 120,
    theme: {
      deco: 'dune',
      sky: 0x2a1a12,
      fog: 0x3a2418,
      ground: 0x6b4a2f,
      groundEdge: 0x8a6440,
      accent: 0xffb347,
      accent2: 0xff6a3d,
      light: 0xffd7a3
    },
    obstacles: [
      { x: 0, z: 0, w: 9, d: 9, h: 2.2 },
      { x: 22, z: 14, w: 4, d: 4, h: 1.6 },
      { x: -22, z: -14, w: 4, d: 4, h: 1.6 },
      { x: 31, z: 0, w: 3, d: 8, h: 1.2 },
      { x: -31, z: 0, w: 3, d: 8, h: 1.2 },
      { x: 16, z: -22, w: 3, d: 3, h: 5.0 },
      { x: -16, z: 22, w: 3, d: 3, h: 5.0 },
      { x: 0, z: 28, w: 7, d: 7, h: 1.0 },
      { x: 0, z: -28, w: 7, d: 7, h: 1.0 },
      { x: 36, z: 20, w: 5, d: 5, h: 2.2 },
      { x: -36, z: -20, w: 5, d: 5, h: 2.2 },
      { x: 24, z: -30, w: 4, d: 4, h: 1.8 },
      { x: -24, z: 30, w: 4, d: 4, h: 1.8 },
      // DUNE: Sand dunes and rock formations
      { x: 15, z: 25, w: 5, d: 5, h: 3.0, type: 'dune', texture: 'sandDune' },
      { x: -15, z: -25, w: 5, d: 5, h: 3.0, type: 'dune', texture: 'sandDune' },
      { x: 35, z: -10, w: 8, d: 2, h: 2.5, type: 'rockFormation' },
      { x: -35, z: 10, w: 8, d: 2, h: 2.5, type: 'rockFormation' },
      { x: 20, z: 30, w: 3, d: 3, h: 4.0, type: 'rockSpire' },
      { x: -20, z: -30, w: 3, d: 3, h: 4.0, type: 'rockSpire' },
      // Sand water pockets
      { x: 5, z: 5, w: 4, d: 4, h: 0.5, type: 'sandPit' },
      { x: -5, z: -5, w: 4, d: 4, h: 0.5, type: 'sandPit' }
    ],
    decorative: [
      // Pyramid structures
      { x: 20, z: 20, w: 4, d: 4, h: 6, color: 0xffb347, type: 'miniPyramid' },
      { x: -20, z: -20, w: 4, d: 4, h: 6, color: 0xff6a3d, type: 'miniPyramid' },
      // Date palm oases
      { x: 30, z: 10, w: 1, d: 1, h: 8, type: 'palmTree' },
      { x: -30, z: -10, w: 1, d: 1, h: 8, type: 'palmTree' },
      // Wind-sculpted sand patterns
      { x: 10, z: -30, w: 15, d: 0.5, h: 0.3, color: 0x8a6440, type: 'sandRipple' },
      { x: -10, z: 30, w: 15, d: 0.5, h: 0.3, color: 0x8a6440, type: 'sandRipple' }
    ]
  },
  {
    id: 'ice',
    name: 'Buz Kubbesi',
    tag: 'Buz sütunları · kristal koridorlar',
    radius: 56,
    gravity: -16,
    seed: 777001,
    cubeCount: 100,
    theme: {
      deco: 'ice',
      sky: 0x0a1c2c,
      fog: 0x0e2b40,
      ground: 0x2b5f7a,
      groundEdge: 0x3f86a8,
      accent: 0x8ef0ff,
      accent2: 0x7b5cff,
      light: 0xd8f6ff
    },
    obstacles: [
      { x: 0, z: 0, w: 6, d: 6, h: 4.0 },
      { x: 13, z: 9, w: 2, d: 2, h: 5.0 },
      { x: -13, z: -9, w: 2, d: 2, h: 5.0 },
      { x: 0, z: 16, w: 4, d: 3, h: 2.2 },
      { x: 0, z: -16, w: 4, d: 3, h: 2.2 },
      { x: 22, z: 0, w: 2, d: 5, h: 1.8 },
      { x: -22, z: 0, w: 2, d: 5, h: 1.8 },
      { x: 28, z: 18, w: 5, d: 5, h: 3.0 },
      { x: -28, z: -18, w: 5, d: 5, h: 3.0 },
      { x: 30, z: -20, w: 4, d: 4, h: 2.6 },
      { x: -30, z: 20, w: 4, d: 4, h: 2.6 },
      { x: 0, z: 34, w: 8, d: 2, h: 3.2 },
      { x: 0, z: -34, w: 8, d: 2, h: 3.2 },
      // ICE: Melting ice formations and glacial features
      { x: 10, z: 10, w: 3, d: 3, h: 5.5, type: 'glacialBlock', texture: 'iceCracked' },
      { x: -10, z: -10, w: 3, d: 3, h: 5.5, type: 'glacialBlock', texture: 'iceCracked' },
      { x: 25, z: -15, w: 4, d: 4, h: 4.5, type: 'iceSpire' },
      { x: -25, z: 15, w: 4, d: 4, h: 4.5, type: 'iceSpire' },
      { x: 0, z: 30, w: 6, d: 6, h: 3.5, type: 'icePlatform' },
      { x: 0, z: -30, w: 6, d: 6, h: 3.5, type: 'icePlatform' },
      // Thin ice sheets that break
      { x: 18, z: 18, w: 8, d: 0.5, h: 0.5, type: 'thinIce' },
      { x: -18, z: -18, w: 8, d: 0.5, h: 0.5, type: 'thinIce' },
      { x: 18, z: -18, w: 8, d: 0.5, h: 0.5, type: 'thinIce' },
      { x: -18, z: 18, w: 8, d: 0.5, h: 0.5, type: 'thinIce' }
    ],
    decorative: [
      // Crystalline formations
      { x: 15, z: 20, w: 1, d: 1, h: 8, color: 0x8ef0ff, type: 'crystalSpire' },
      { x: -15, z: -20, w: 1, d: 1, h: 8, color: 0x7b5cff, type: 'crystalSpire' },
      // Ice skating rink areas
      { x: 0, z: 0, w: 20, d: 20, h: 0.1, color: 0x3f86a8, type: 'iceRink' },
      // Frozen waterfalls
      { x: 20, z: -20, w: 3, d: 1, h: 6, color: 0x8ef0ff, type: 'frozenWaterfall' },
      { x: -20, z: 20, w: 3, d: 1, h: 6, color: 0x7b5cff, type: 'frozenWaterfall' },
      // Snow accumulation drifts
      { x: 30, z: 0, w: 6, d: 6, h: 2, color: 0x3f86a8, type: 'snowDrift' },
      { x: -30, z: 0, w: 6, d: 6, h: 2, color: 0x3f86a8, type: 'snowDrift' }
    ]
  },
  {
    id: 'valorant1',
    name: 'Bind A Site',
    tag: 'A bölgesi · yakın çatışma',
    radius: 52,
    gravity: -24,
    seed: 2020,
    cubeCount: 110,
    theme: {
      deco: 'urban',
      sky: 0x0d0f1c,
      fog: 0x141a2e,
      ground: 0x1a2535,
      groundEdge: 0x25354a,
      accent: 0xff0000,
      accent2: 0xff8c00,
      light: 0xffd700
    },
    obstacles: [
      { x: 0, z: 0, w: 5, d: 5, h: 2.4 },
      { x: 14, z: 12, w: 9, d: 9, h: 1.0 },
      { x: -14, z: -12, w: 9, d: 9, h: 1.0 },
      { x: 14, z: 19, w: 1.5, d: 8, h: 3.2 },
      { x: -14, z: -19, w: 1.5, d: 8, h: 3.2 },
      { x: 0, z: 20, w: 10, d: 2, h: 2.4 },
      { x: 0, z: -20, w: 10, d: 2, h: 2.4 },
      { x: 8, z: 0, w: 3, d: 3, h: 2.0 },
      { x: -8, z: 0, w: 3, d: 3, h: 2.0 },
      { x: 22, z: -8, w: 3, d: 3, h: 2.4 },
      { x: -22, z: 8, w: 3, d: 3, h: 2.4 },
      { x: 26, z: 22, w: 6, d: 6, h: 2.8 },
      { x: -26, z: -22, w: 6, d: 6, h: 2.8 },
      { x: 30, z: -22, w: 4, d: 4, h: 1.8 },
      { x: -30, z: 22, w: 4, d: 4, h: 1.8 },
      // VALORANT: A-site specific obstacles
      { x: 10, z: 15, w: 8, d: 8, h: 3.0, type: 'defenderBox', team: 'attacker' },
      { x: -10, z: -15, w: 8, d: 8, h: 3.0, type: 'defenderBox', team: 'defender' },
      { x: 25, z: 5, w: 5, d: 5, h: 2.5, type: 'smokeBarrier' },
      { x: -25, z: -5, w: 5, d: 5, h: 2.5, type: 'smokeBarrier' },
      { x: 5, z: 25, w: 3, d: 3, h: 2.0, type: 'killLine' },
      { x: -5, z: -25, w: 3, d: 3, h: 2.0, type: 'killLine' }
    ],
    decorative: [
      // Container stacks
      { x: 12, z: 12, w: 3, d: 3, h: 4, color: 0x25354a, type: 'containerStack' },
      { x: -12, z: -12, w: 3, d: 3, h: 4, color: 0x25354a, type: 'containerStack' },
      // Graffiti walls
      { x: 15, z: 0, w: 1, d: 8, h: 3, color: 0xff0000, type: 'graffitiWall' },
      { x: -15, z: 0, w: 1, d: 8, h: 3, color: 0xff8c00, type: 'graffitiWall' },
      // Defender positions
      { x: 0, z: 18, w: 2, d: 2, h: 1.5, type: 'defenderPillar', team: 'defender' },
      { x: 0, z: -18, w: 2, d: 2, h: 1.5, type: 'defenderPillar', team: 'defender' },
      // A-site spike
      { x: 0, z: 22, w: 1, d: 1, h: 0.5, color: 0xff0000, type: 'spikeSiteA' }
    ]
  },
  {
    id: 'valorant2',
    name: 'Bind B Site',
    tag: 'B bölgesi · orta kontrol',
    radius: 54,
    gravity: -24,
    seed: 2021,
    cubeCount: 112,
    theme: {
      deco: 'urban',
      sky: 0x0d0f1c,
      fog: 0x141a2e,
      ground: 0x1a2535,
      groundEdge: 0x25354a,
      accent: 0x00ff00,
      accent2: 0x32cd32,
      light: 0x98fb98
    },
    obstacles: [
      { x: 0, z: 0, w: 4, d: 4, h: 1.5 },
      { x: 8, z: 6, w: 1.5, d: 10, h: 3.0 },
      { x: -8, z: 6, w: 1.5, d: 10, h: 3.0 },
      { x: 16, z: -10, w: 8, d: 8, h: 0.9 },
      { x: -16, z: 10, w: 8, d: 8, h: 0.9 },
      { x: 16, z: -16, w: 8, d: 1.5, h: 3.0 },
      { x: -16, z: 16, w: 8, d: 1.5, h: 3.0 },
      { x: 0, z: 18, w: 12, d: 2, h: 2.4 },
      { x: 0, z: -18, w: 12, d: 2, h: 2.4 },
      { x: 24, z: 0, w: 3, d: 8, h: 2.0 },
      { x: -24, z: 0, w: 3, d: 8, h: 2.0 },
      { x: 30, z: 24, w: 6, d: 6, h: 2.6 },
      { x: -30, z: -24, w: 6, d: 6, h: 2.6 },
      // VALORANT: B-site specific obstacles
      { x: 10, z: 10, w: 6, d: 6, h: 2.5, type: 'defenderBox', team: 'defender' },
      { x: -10, z: -10, w: 6, d: 6, h: 2.5, type: 'defenderBox', team: 'attacker' },
      { x: 20, z: -20, w: 4, d: 4, h: 3.0, type: 'smokeBarrier' },
      { x: -20, z: 20, w: 4, d: 4, h: 3.0, type: 'smokeBarrier' },
      { x: 5, z: 25, w: 3, d: 3, h: 2.0, type: 'killLine' },
      { x: -5, z: -25, w: 3, d: 3, h: 2.0, type: 'killLine' }
    ],
    decorative: [
      // Mid control boxes
      { x: 0, z: 0, w: 5, d: 5, h: 3, color: 0x32cd32, type: 'controlBox' },
      // Site barrels
      { x: 15, z: -15, w: 2, d: 2, h: 1.5, color: 0xffb6c1, type: 'barrel' },
      { x: -15, z: 15, w: 2, d: 2, h: 1.5, color: 0xffb6c1, type: 'barrel' },
      // Sniper positions
      { x: 28, z: 0, w: 1, d: 10, h: 4, color: 0x98fb98, type: 'sniperNest' },
      { x: -28, z: 0, w: 1, d: 10, h: 4, color: 0x98fb98, type: 'sniperNest' },
      // B-site spike
      { x: 0, z: -22, w: 1, d: 1, h: 0.5, color: 0x00ff00, type: 'spikeSiteB' }
    ]
  },
  {
    id: 'valorant3',
    name: 'Mid Tunnel',
    tag: 'Tünel · hızlı geçiş',
    radius: 48,
    gravity: -24,
    seed: 2022,
    cubeCount: 106,
    theme: {
      deco: 'urban',
      sky: 0x0d0f1c,
      fog: 0x141a2e,
      ground: 0x1a2535,
      groundEdge: 0x25354a,
      accent: 0x00bfff,
      accent2: 0x1e90ff,
      light: 0x6495ed
    },
    obstacles: [
      { x: 0, z: -8, w: 4, d: 12, h: 3.0 },
      { x: 6, z: -8, w: 1.5, d: 14, h: 2.6 },
      { x: -6, z: -8, w: 1.5, d: 14, h: 2.6 },
      { x: 10, z: 6, w: 3, d: 3, h: 4.5 },
      { x: -10, z: -16, w: 3, d: 3, h: 4.5 },
      { x: 20, z: 0, w: 2, d: 10, h: 3.0 },
      { x: -20, z: 0, w: 2, d: 10, h: 3.0 },
      { x: 0, z: 22, w: 10, d: 2, h: 2.5 },
      { x: 0, z: -26, w: 10, d: 2, h: 2.5 },
      { x: 28, z: 20, w: 5, d: 5, h: 2.4 },
      { x: -28, z: -20, w: 5, d: 5, h: 2.4 },
      { x: 28, z: -20, w: 4, d: 4, h: 1.6 },
      { x: -28, z: 20, w: 4, d: 4, h: 1.6 },
      // VALORANT: Mid tunnel obstacles
      { x: 0, z: -10, w: 3, d: 3, h: 3.5, type: 'tunnelSegment', direction: 'horizontal' },
      { x: 0, z: 10, w: 3, d: 3, h: 3.5, type: 'tunnelSegment', direction: 'horizontal' },
      { x: 15, z: -15, w: 5, d: 5, h: 3.0, type: 'tunnelConnector' },
      { x: -15, z: 15, w: 5, d: 5, h: 3.0, type: 'tunnelConnector' },
      { x: 25, z: -5, w: 4, d: 4, h: 2.8, type: 'ventShaft' },
      { x: -25, z: 5, w: 4, d: 4, h: 2.8, type: 'ventShaft' }
    ],
    decorative: [
      // Tunnel lighting tubes
      { x: 0, z: -6, w: 0.2, d: 12, h: 4, color: 0x00bfff, type: 'tunnelLight' },
      { x: 0, z: 6, w: 0.2, d: 12, h: 4, color: 0x1e90ff, type: 'tunnelLight' },
      // Pipe runs along walls
      { x: 12, z: -8, w: 1, d: 14, h: 3, color: 0x5d6d7f, type: 'pipeRun' },
      { x: -12, z: 8, w: 1, d: 14, h: 3, color: 0x5d6d7f, type: 'pipeRun' },
      // Mid control point
      { x: 0, z: 0, w: 3, d: 3, h: 3, color: 0x1e90ff, type: 'controlPoint' },
      // Quick transition markers
      { x: 20, z: -10, w: 2, d: 2, h: 1, color: 0x6495ed, type: 'transitionMarker' },
      { x: -20, z: 10, w: 2, d: 2, h: 1, color: 0x6495ed, type: 'transitionMarker' }
    ]
  },
  {
    id: 'sky',
    name: 'Sky Arena',
    tag: 'Düşük yerçekimi · asteroit alanı',
    radius: 62,
    gravity: -18,
    seed: 888111,
    cubeCount: 110,
    theme: {
      deco: 'space',
      sky: 0x050515,
      fog: 0x0a0a1a,
      ground: 0x0f0f1f,
      groundEdge: 0x1a1a2a,
      accent: 0xbf55ec,
      accent2: 0xff0080,
      light: 0xbf40ec
    },
    obstacles: [
      { x: 0, z: 0, w: 6, d: 6, h: 2.0 },
      { x: 20, z: 5, w: 3, d: 3, h: 3.5 },
      { x: -20, z: -5, w: 3, d: 3, h: 3.5 },
      { x: 28, z: 0, w: 2, d: 6, h: 2.0 },
      { x: -28, z: 0, w: 2, d: 6, h: 2.0 },
      { x: 10, z: 22, w: 2, d: 2, h: 4.0 },
      { x: -10, z: -22, w: 2, d: 2, h: 4.0 },
      { x: 32, z: 24, w: 7, d: 7, h: 1.0 },
      { x: -32, z: -24, w: 7, d: 7, h: 1.0 },
      { x: 0, z: 32, w: 8, d: 8, h: 0.8 },
      { x: 0, z: -32, w: 8, d: 8, h: 0.8 },
      { x: 36, z: -24, w: 6, d: 6, h: 2.2 },
      { x: -36, z: 24, w: 6, d: 6, h: 2.2 },
      // SPACE: Asteroid bases and zero-G features
      { x: 15, z: 15, w: 5, d: 5, h: 3.5, type: 'asteroidBase', gravity: 0 },
      { x: -15, z: -15, w: 5, d: 5, h: 3.5, type: 'asteroidBase', gravity: 0 },
      { x: 30, z: -10, w: 6, d: 6, h: 4.0, type: 'debrisField' },
      { x: -30, z: 10, w: 6, d: 6, h: 4.0, type: 'debrisField' },
      { x: 20, z: 25, w: 4, d: 4, h: 3.0, type: 'solarPanel' },
      { x: -20, z: -25, w: 4, d: 4, h: 3.0, type: 'solarPanel' },
      { x: 10, z: -30, w: 3, d: 3, h: 3.5, type: 'moonFragment' },
      { x: -10, z: 30, w: 3, d: 3, h: 3.5, type: 'moonFragment' }
    ],
    decorative: [
      // Floating platforms
      { x: 20, z: 10, w: 5, d: 5, h: 1, color: 0x1a1a2a, type: 'floatingPlatform' },
      { x: -20, z: -10, w: 5, d: 5, h: 1, color: 0x1a1a2a, type: 'floatingPlatform' },
      // Planet-like spheres
      { x: 30, z: 30, w: 4, d: 4, h: 4, color: 0x4b3478, type: 'miniPlanet' },
      { x: -30, z: -30, w: 4, d: 4, h: 4, color: 0x4b3478, type: 'miniPlanet' },
      // Star distribution (larger stars)
      { x: 40, z: 0, w: 1, d: 1, h: 2, color: 0xbfe4ff, type: 'star' },
      { x: -40, z: 0, w: 1, d: 1, h: 2, color: 0xbfe4ff, type: 'star' },
      { x: 0, z: 40, w: 1, d: 1, h: 2, color: 0xbfe4ff, type: 'star' },
      { x: 0, z: -40, w: 1, d: 1, h: 2, color: 0xbfe4ff, type: 'star' }
    ]
  },
  {
    id: 'lav',
    name: 'Lav Nehri',
    tag: 'Lav nehri · obsidyen kuleler',
    radius: 58,
    gravity: -20,
    seed: 1337,
    cubeCount: 140,
    theme: {
      deco: 'lav',
      sky: 0x3a0f0f,
      fog: 0x5a2d1a,
      ground: 0x2a1a1a,
      groundEdge: 0x5a3a2a,
      accent: 0xff5555,
      accent2: 0xff0000,
      light: 0xffd700
    },
    obstacles: [
      { x: 0, z: 0, w: 10, d: 10, h: 2.0 },
      { x: 18, z: 16, w: 3, d: 3, h: 5.0 },
      { x: -18, z: -16, w: 3, d: 3, h: 5.0 },
      { x: 22, z: -22, w: 2, d: 6, h: 3.0 },
      { x: -22, z: 22, w: 2, d: 6, h: 3.0 },
      { x: 10, z: 10, w: 4, d: 4, h: 2.0 },
      { x: -10, z: -10, w: 4, d: 4, h: 2.0 },
      { x: 0, z: 24, w: 6, d: 6, h: 1.5 },
      { x: 0, z: -24, w: 6, d: 6, h: 1.5 },
      { x: 32, z: 0, w: 2, d: 8, h: 3.0 },
      { x: -32, z: 0, w: 2, d: 8, h: 3.0 },
      { x: 30, z: 28, w: 7, d: 7, h: 1.2 },
      { x: -30, z: -28, w: 7, d: 7, h: 1.2 },
      // LAVA: Magma flows and obsidian structures
      { x: 15, z: 15, w: 6, d: 6, h: 4.5, type: 'magmaFlow', temperature: 'hot' },
      { x: -15, z: -15, w: 6, d: 6, h: 4.5, type: 'magmaFlow', temperature: 'hot' },
      { x: 25, z: -20, w: 4, d: 4, h: 5.0, type: 'obsidianPillar' },
      { x: -25, z: 20, w: 4, d: 4, h: 5.0, type: 'obsidianPillar' },
      { x: 35, z: 0, w: 3, d: 3, h: 6.0, type: 'lavalTower' },
      { x: -35, z: 0, w: 3, d: 3, h: 6.0, type: 'lavalTower' },
      { x: 10, z: -30, w: 5, d: 5, h: 3.5, type: 'lavaFall' },
      { x: -10, z: 30, w: 5, d: 5, h: 3.5, type: 'lavaFall' }
    ],
    decorative: [
      // Obsidian pillars
      { x: 20, z: 20, w: 2, d: 2, h: 8, color: 0xff5555, type: 'obsidianPillar' },
      { x: -20, z: -20, w: 2, d: 2, h: 8, color: 0xff5555, type: 'obsidianPillar' },
      // Lava pools
      { x: 0, z: 0, w: 8, d: 8, h: 0.5, color: 0xff5555, type: 'lavaPool' },
      { x: 16, z: -16, w: 6, d: 6, h: 0.5, color: 0xff5555, type: 'lavaPool' },
      // Heat shimmer effects (visual only)
      { x: 30, z: 10, w: 1, d: 1, h: 1, color: 0xffd700, type: 'heatHaze' },
      { x: -30, z: -10, w: 1, d: 1, h: 1, color: 0xffd700, type: 'heatHaze' },
      // Central platform
      { x: 0, z: 0, w: 12, d: 12, h: 1, color: 0x5a3a2a, type: 'centralPlatform' }
    ]
  },
  {
    id: 'forest',
    name: 'Orman Ağaçları',
    tag: 'Sık ağaçlar · doğal siper',
    radius: 60,
    gravity: -24,
    seed: 2718,
    cubeCount: 130,
    theme: {
      deco: 'forest',
      sky: 0x1a3a0a,
      fog: 0x2b4a1f,
      ground: 0x2d4a2d,
      groundEdge: 0x4a6a4a,
      accent: 0x7cbc7c,
      accent2: 0x3a8c3a,
      light: 0xaafaaa
    },
    obstacles: [
      { x: 0, z: 0, w: 8, d: 8, h: 1.5 },
      { x: 18, z: 0, w: 2, d: 2, h: 6.0 },
      { x: -18, z: 0, w: 2, d: 2, h: 6.0 },
      { x: 0, z: 18, w: 2, d: 2, h: 5.0 },
      { x: 0, z: -18, w: 2, d: 2, h: 5.0 },
      { x: 15, z: 15, w: 3, d: 3, h: 4.0 },
      { x: -15, z: -15, w: 3, d: 3, h: 4.0 },
      { x: 12, z: 12, w: 2, d: 2, h: 3.0 },
      { x: -12, z: -12, w: 2, d: 2, h: 3.0 },
      { x: 30, z: 18, w: 2.5, d: 2.5, h: 4.5 },
      { x: -30, z: -18, w: 2.5, d: 2.5, h: 4.5 },
      { x: 32, z: -12, w: 2.5, d: 2.5, h: 5.0 },
      { x: -32, z: 12, w: 2.5, d: 2.5, h: 5.0 },
      { x: 0, z: 32, w: 7, d: 2, h: 1.4 },
      { x: 0, z: -32, w: 7, d: 2, h: 1.4 },
      // FOREST: Dense forest obstacles
      { x: 10, z: 20, w: 4, d: 4, h: 7.0, type: 'largeTree', species: 'oak' },
      { x: -10, z: -20, w: 4, d: 4, h: 7.0, type: 'largeTree', species: 'oak' },
      { x: 25, z: -10, w: 3, d: 3, h: 5.5, type: 'largeTree', species: 'pine' },
      { x: -25, z: 10, w: 3, d: 3, h: 5.5, type: 'largeTree', species: 'pine' },
      { x: 35, z: 15, w: 4, d: 4, h: 6.5, type: 'massiveTree', species: 'redwood' },
      { x: -35, z: -15, w: 4, d: 4, h: 6.5, type: 'massiveTree', species: 'redwood' },
      // Fallen logs
      { x: 5, z: -25, w: 1, d: 1, h: 0.8, type: 'fallenLog', decayState: 'fresh' },
      { x: -5, z: 25, w: 1, d: 1, h: 0.8, type: 'fallenLog', decayState: 'fresh' },
      { x: 15, z: -15, w: 2, d: 2, h: 1.0, type: 'fallenLog', decayState: 'rotted' },
      { x: -15, z: 15, w: 2, d: 2, h: 1.0, type: 'fallenLog', decayState: 'rotted' }
    ],
    decorative: [
      // Additional tree varieties
      { x: 20, z: 20, w: 3, d: 3, h: 5, type: 'mediumTree', species: 'maple' },
      { x: -20, z: -20, w: 3, d: 3, h: 5, type: 'mediumTree', species: 'maple' },
      { x: 30, z: -10, w: 2, d: 2, h: 4, type: 'smallTree', species: 'birch' },
      { x: -30, z: 10, w: 2, d: 2, h: 4, type: 'smallTree', species: 'birch' },
      // Forest floor features
      { x: 10, z: -10, w: 5, d: 5, h: 0.3, color: 0x4a6a4a, type: 'mossyRock' },
      { x: -10, z: 10, w: 5, d: 5, h: 0.3, color: 0x4a6a4a, type: 'mossyRock' },
      { x: 25, z: 5, w: 3, d: 3, h: 0.5, color: 0x2d4a2d, type: 'fungusPatch' },
      { x: -25, z: -5, w: 3, d: 3, h: 0.5, color: 0x2d4a2d, type: 'fungusPatch' },
      // Sunlight filtering through canopy
      { x: 0, z: 30, w: 20, d: 0.5, h: 0.1, color: 0xaafaaa, type: 'canopyLight' },
      { x: 0, z: -30, w: 20, d: 0.5, h: 0.1, color: 0xaafaaa, type: 'canopyLight' }
    ]
  },
  {
    id: 'candy',
    name: 'Seker Diyarı',
    tag: 'Şeker diyarı · renkli platformlar',
    radius: 56,
    gravity: -18,
    seed: 420,
    cubeCount: 110,
    theme: {
      deco: 'candy',
      sky: 0x1a1a5f,
      fog: 0x3f3f8a,
      ground: 0xf5c8a9,
      groundEdge: 0xdda080,
      accent: 0xff6b6b,
      accent2: 0xfebbbf,
      light: 0xffd700
    },
    obstacles: [
      { x: 0, z: 0, w: 6, d: 6, h: 1.0 },
      { x: 15, z: 0, w: 3, d: 3, h: 3.0 },
      { x: -15, z: 0, w: 3, d: 3, h: 3.0 },
      { x: 0, z: 15, w: 3, d: 3, h: 2.0 },
      { x: 0, z: -15, w: 3, d: 3, h: 2.0 },
      { x: 12, z: 12, w: 2, d: 2, h: 2.5 },
      { x: -12, z: -12, w: 2, d: 2, h: 2.5 },
      { x: 18, z: 18, w: 2, d: 3, h: 3.5 },
      { x: -18, z: -18, w: 2, d: 3, h: 3.5 },
      { x: 28, z: 14, w: 6, d: 6, h: 1.2 },
      { x: -28, z: -14, w: 6, d: 6, h: 1.2 },
      { x: 30, z: -16, w: 5, d: 5, h: 2.4 },
      { x: -30, z: 16, w: 5, d: 5, h: 2.4 },
      { x: 0, z: 32, w: 9, d: 9, h: 0.8 },
      { x: 0, z: -32, w: 9, d: 9, h: 0.8 },
      // CANDY: Confectionery-themed obstacles
      { x: 10, z: 10, w: 5, d: 5, h: 3.5, type: 'candyCane', stripes: ['pink', 'white'] },
      { x: -10, z: -10, w: 5, d: 5, h: 3.5, type: 'candyCane', stripes: ['blue', 'white'] },
      { x: 25, z: -15, w: 4, d: 4, h: 4.0, type: 'gingerbreadHouse' },
      { x: -25, z: 15, w: 4, d: 4, h: 4.0, type: 'gingerbreadHouse' },
      { x: 15, z: -25, w: 3, d: 3, h: 3.0, type: 'lollipopTree' },
      { x: -15, z: 25, w: 3, d: 3, h: 3.0, type: 'lollipopTree' }
    ],
    decorative: [
      // Cotton candy clouds
      { x: 20, z: 15, w: 6, d: 6, h: 1, color: 0xff6b6b, type: 'cottonCandy' },
      { x: -20, z: -15, w: 6, d: 6, h: 1, color: 0xff6b6b, type: 'cottonCandy' },
      { x: 20, z: -15, w: 6, d: 6, h: 1, color: 0xfebbbf, type: 'cottonCandy' },
      { x: -20, z: 15, w: 6, d: 6, h: 1, color: 0xfebbbf, type: 'cottonCandy' },
      // Lollipop mushrooms
      { x: 25, z: 20, w: 2, d: 2, h: 3, color: 0xffd700, type: 'lollipopMushroom' },
      { x: -25, z: -20, w: 2, d: 2, h: 3, color: 0xffd700, type: 'lollipopMushroom' },
      // Gumdrop platforms
      { x: 10, z: -20, w: 3, d: 3, h: 0.5, color: 0xfab1a0, type: 'gumdropPlatform' },
      { x: -10, z: 20, w: 3, d: 3, h: 0.5, color: 0xfab1a0, type: 'gumdropPlatform' },
      // Candy cane fences
      { x: 30, z: 0, w: 1, d: 20, h: 2, colors: ['red', 'white'], type: 'candyCaneFence' },
      { x: -30, z: 0, w: 1, d: 20, h: 2, colors: ['blue', 'white'], type: 'candyCaneFence' }
    ]
  }
];

// ---------------------------------------------------------------------------
// Arena yapıları.
// Her haritaya deterministik olarak tırmanılabilir katmanlar ekler:
//   - 2 kule: basamaklarla çıkılan 2.1 m platform + merkeze uzanan köprü
//   - 4 sandık siperi, 2 sütun, 4 bariyer
// Yapılar `obstacles` listesine girer; böylece hem istemci çarpışması hem
// sunucudaki kazma/küp yerleşimi aynı veriyi kullanır.
// y > 0.5 olan kutular havada durur (altından geçilebilir, üstüne çıkılır).
// ---------------------------------------------------------------------------

function overlaps(a, b, pad = 0) {
  return Math.abs(a.x - b.x) < a.w / 2 + b.w / 2 + pad &&
    Math.abs(a.z - b.z) < a.d / 2 + b.d / 2 + pad;
}

// Bir yapı parçası haritanın mevcut engelleriyle çakışıyor mu?
// (Kule parçaları bilerek birbirine değdiği için listeyi kontrol etmez.)
function towerFits(map, box, keepOut = 0.6) {
  if (Math.hypot(box.x, box.z) > map.radius - Math.max(box.w, box.d) * 0.7) return false;
  if (Math.hypot(box.x, box.z - 8) < 4.2 + Math.max(box.w, box.d) * 0.5) return false;
  for (const o of map.obstacles || []) {
    if ((o.y || 0) > 0.5) continue;
    if (overlaps(box, o, keepOut)) return false;
  }
  return true;
}

function structureFits(map, list, x, z, w, d, keepOut = 1.1) {
  if (Math.hypot(x, z) > map.radius - Math.max(w, d) * 0.8) return false;
  // doğma noktası çevresi açık kalsın
  if (Math.hypot(x - 0, z - 8) < 4.5 + Math.max(w, d) * 0.5) return false;
  for (const o of [...(map.obstacles || []), ...list]) {
    if ((o.y || 0) > 0.5) continue;
    if (Math.abs(x - o.x) < o.w / 2 + w / 2 + keepOut && Math.abs(z - o.z) < o.d / 2 + d / 2 + keepOut) {
      return false;
    }
  }
  return true;
}

function tryTower(map, list, cx, cz) {
  const R = map.radius;
  const PW = 4.6;
  const PY = 1.65;
  const xAxis = Math.abs(cz) < 0.001;
  const sign = Math.abs(xAxis ? cx : cz) > 0.001 ? Math.sign(xAxis ? cx : cz) : 1;
  const platform = { x: round2(cx), z: round2(cz), w: PW, d: PW, h: 0.45, y: PY, kind: 'platform' };
  if (!towerFits(map, platform, 0.9)) return false;

  // Basamaklar platformun dışa bakan yüzünden uzağa doğru iner:
  // en yakın basamak 1.65 m, en uzak 0.55 m. Böylece dışarıdan yürüyerek
  // üç adımda 2.1 m'lik platform üstüne çıkılır. Üçü de sığmazsa kule kurulmaz.
  const steps = [];
  for (let i = 1; i <= 3; i++) {
    const off = PW / 2 + (i - 0.5) * 1.3;
    const step = xAxis
      ? { x: round2(cx + sign * off), z: round2(cz), w: 1.3, d: 2.6, h: round2(0.55 * (4 - i)), kind: 'step' }
      : { x: round2(cx), z: round2(cz + sign * off), w: 2.6, d: 1.3, h: round2(0.55 * (4 - i)), kind: 'step' };
    if (!towerFits(map, step, 0.3)) return false;
    steps.push(step);
  }

  list.push(platform, ...steps);

  // Platformdan dışa/merkeze uzanan köprü (üstünden yürünür, altından geçilir).
  // Sığmayan yön atlanır; merkez yolu kapalıysa yana doğru deniyor.
  const dirs = [];
  if (Math.abs(cx) >= Math.abs(cz)) {
    if (Math.abs(cx) > 0.01) dirs.push([-Math.sign(cx), 0]);
    dirs.push([0, 1], [0, -1]);
  } else {
    if (Math.abs(cz) > 0.01) dirs.push([0, -Math.sign(cz)]);
    dirs.push([1, 0], [-1, 0]);
  }
  let bridged = false;
  for (const len of [Math.min(9, R * 0.2), 6]) {
    for (const [dx, dz] of dirs) {
      const bridge = dx
        ? { x: round2(cx + dx * (PW / 2 + len / 2)), z: round2(cz), w: round2(len), d: 2.2, h: 0.35, y: round2(PY + 0.45), kind: 'catwalk' }
        : { x: round2(cx), z: round2(cz + dz * (PW / 2 + len / 2)), w: 2.2, d: round2(len), h: 0.35, y: round2(PY + 0.45), kind: 'catwalk' };
      // Köprü platforma bitişik olacağı için kendi kule parçalarıyla
      // "çakışma" testi yapılmaz; yalnızca haritanın asıl engelleri kontrol edilir.
      if (towerFits(map, bridge, 0.5)) {
        list.push(bridge);
        bridged = true;
        break;
      }
    }
    if (bridged) break;
  }
  return true;
}

function addStructures(map) {
  const list = [];
  const R = map.radius;

  // Kuleler için sırayla aday konum dene; ilk iki uygun yer kullanılır.
  // Yarıçap birkaç değerde denenir çünkü bazı haritalarda tam 0.46R'de
  // mevcut bir engel var, biraz içeride/dışarıda yer açılıyor.
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.72, 0.72], [-0.72, 0.72], [0.72, -0.72], [-0.72, -0.72]];
  let towers = 0;
  for (const scale of [0.46, 0.48, 0.42, 0.4, 0.52, 0.36]) {
    for (const [ux, uz] of dirs) {
      if (towers >= 2) break;
      // yön vektörü birim değilse (çaprazlar) normalize et
      const len = Math.hypot(ux, uz) || 1;
      if (tryTower(map, list, round2(R * scale * ux / len), round2(R * scale * uz / len))) towers++;
    }
    if (towers >= 2) break;
  }

  // sandık siperleri (çapraz köşeler)
  for (const [sx, sz] of [[0.3, 0.34], [-0.3, -0.34], [0.34, -0.3], [-0.34, 0.3]]) {
    const x = round2(R * sx);
    const z = round2(R * sz);
    if (structureFits(map, list, x, z, 2.2, 2.2, 1.2)) {
      list.push({ x, z, w: 2.2, d: 2.2, h: 1.7, kind: 'crate' });
    }
  }

  // sütunlar: orta hatta yüksek görüş kırıcılar
  for (const [sx, sz] of [[0.16, 0.5], [-0.16, -0.5]]) {
    const x = round2(R * sx);
    const z = round2(R * sz);
    if (structureFits(map, list, x, z, 1.5, 1.5, 1.2)) {
      list.push({ x, z, w: 1.5, d: 1.5, h: 5.2, kind: 'pillar' });
    }
  }

  // alçak bariyerler
  for (const [sx, sz, rot] of [[0.62, 0.18, 1], [-0.62, -0.18, 1], [0.18, -0.62, 0], [-0.18, 0.62, 0]]) {
    const x = round2(R * sx);
    const z = round2(R * sz);
    const w = rot ? 3.4 : 0.7;
    const d = rot ? 0.7 : 3.4;
    if (structureFits(map, list, x, z, w, d, 1.1)) {
      list.push({ x, z, w, d, h: 1.15, kind: 'barrier' });
    }
  }

  return list;
}

const round2 = (v) => Math.round(v * 100) / 100;

// ---------------------------------------------------------------- doğma noktaları
// Doğma noktaları deterministik ve engelsiz olmalı. Eski sürüm her çağrıda
// rastgele açı seçtiği için iki oyuncu üst üste veya bir kutunun içinde
// başlayabiliyordu. Burada 8 yönlü bir halka taranır; en yakın uygun nokta
// seçilir; testler noktalar arasında en az 10 m doğrular.
const SPAWN_COUNT = 8;

function spawnBlocked(map, x, z, pad = 0.75) {
  if (Math.hypot(x, z) > map.radius - 2.2) return true;
  for (const o of map.obstacles || []) {
    if ((o.y || 0) > 0.5) continue;
    if (Math.abs(x - o.x) < o.w / 2 + pad && Math.abs(z - o.z) < o.d / 2 + pad) return true;
  }
  return false;
}

function buildSpawns(map) {
  const out = [];
  const base = ((map.seed || 0) % 360) * (Math.PI / 180);
  const angleOffsets = [0, 0.055, -0.055, 0.11, -0.11, 0.17, -0.17, 0.24, -0.24, 0.33, -0.33];
  const radiusFactors = [0.74, 0.7, 0.78, 0.66, 0.82, 0.62];
  for (let i = 0; i < SPAWN_COUNT; i++) {
    const wanted = base + (i / SPAWN_COUNT) * Math.PI * 2;
    let best = null;
    let bestScore = -Infinity;
    for (const rf of radiusFactors) {
      for (const off of angleOffsets) {
        const a = wanted + off;
        const r = map.radius * rf;
        const x = round2(Math.cos(a) * r);
        const z = round2(Math.sin(a) * r);
        if (spawnBlocked(map, x, z)) continue;
        // Doğma noktası geçerli bir zemin karosuna denk gelmeli; aksi halde oyuncu
        // burada kazamaz, portal kuramaz.
        if (!groundCell(map, Math.round(x / 5), Math.round(z / 5))) continue;
        let gap = Infinity;
        for (const p of out) gap = Math.min(gap, Math.hypot(x - p.x, z - p.z));
        const score = Math.min(gap, 30) - Math.abs(off) * 8 - Math.abs(rf - 0.74) * 20;
        if (score > bestScore) {
          bestScore = score;
          best = { x, z, y: 0 };
        }
      }
    }
    if (!best) {
      // Aşırı kalabalık haritada dar bir pad ile son çare: merkezden uzak, boş bir nokta.
      for (const rf of [0.78, 0.7, 0.82, 0.62]) {
        for (const off of angleOffsets) {
          const a = wanted + off;
          const x = round2(Math.cos(a) * map.radius * rf);
          const z = round2(Math.sin(a) * map.radius * rf);
          if (spawnBlocked(map, x, z, 0.25)) continue;
          if (!groundCell(map, Math.round(x / 5), Math.round(z / 5))) continue;
          best = { x, z, y: 0 };
          break;
        }
        if (best) break;
      }
    }
    if (!best) best = { x: round2(Math.cos(wanted) * map.radius * 0.5), z: round2(Math.sin(wanted) * map.radius * 0.5), y: 0 };
    out.push({ ...best, yaw: Math.atan2(-best.x, -best.z) });
  }
  return out;
}

for (const map of MAPS) {
  map.obstacles = [...map.obstacles, ...addStructures(map)];
  map.spawns = buildSpawns(map);
}

function mapById(id) {
  for (const m of MAPS) {
    if (m.id === id) return m;
  }
  return MAPS[0]; // fallback to neon
}

function spawnPoint(map, index = 0, count = SPAWN_COUNT) {
  const spawns = map.spawns || [];
  if (!spawns.length) return { x: 0, y: 0, z: Math.min(8, map.radius * 0.5), yaw: 0 };
  const n = Math.max(1, Math.min(count || SPAWN_COUNT, spawns.length));
  return spawns[((index % n) + n) % n];
}

// Yeniden doğmada canlı rakiplerden en uzak, güvenli doğma noktasını seç.
function respawnPoint(map, players = [], selfId = null) {
  const spawns = map.spawns || [];
  if (!spawns.length) return spawnPoint(map, 0, 1);
  let best = spawns[0];
  let bestScore = -Infinity;
  for (const s of spawns) {
    let gap = Infinity;
    for (const p of players) {
      if (p.id === selfId || p.alive === false) continue;
      const pos = p.pos;
      if (!pos) continue;
      gap = Math.min(gap, Math.hypot(s.x - pos.x, s.z - pos.z));
    }
    if (gap > bestScore) {
      bestScore = gap;
      best = s;
    }
  }
  return best;
}

// ---------------------------------------------------------------- zemin küp ızgarası
// Haritanın zemini 3 katmanlı, aynı boyutta küp karolardan oluşur. Oyuncu bu
// karoları kazarak küp çıkarır; patlamalar karoları söküp etrafa dağıttar.
function groundCenter(i, j) {
  return { x: i * GROUND.tile, z: j * GROUND.tile };
}

// Bir ızgara hücresi haritanın içinde ve engellere çarpmayacak mi?
function groundCell(map, i, j) {
  if (!Number.isInteger(i) || !Number.isInteger(j)) return null;
  const { x, z } = groundCenter(i, j);
  if (Math.hypot(x, z) > map.radius - GROUND.tile * 0.65) return null;
  for (const o of map.obstacles || []) {
    // Havada duran platform/köprülerin altı kazılabilir kalsın.
    if ((o.y || 0) > 0.5) continue;
    if (Math.abs(x - o.x) < o.w / 2 + GROUND.tile * 0.45 &&
        Math.abs(z - o.z) < o.d / 2 + GROUND.tile * 0.45) return null;
  }
  return { i, j, x, z };
}

function groundKey(i, j) {
  return i + ',' + j;
}
export { groundCenter, groundCell, groundKey };

function genCubes(map) {
  const cubes = [];
  const cubeSize = 0.2; // Tekil küp boyutu (daha küçük, 9 cube fit eder)
  const cubesPerLarge = 125; // Bir "küp bloğun" içindeki küçük küp sayısı (5x5x5)
  const largeCubeEdge = cubeSize * 5; // 5 küçük küp yan yana = 1 büyük kubenın kenarı
  const mapRadius = map.radius;
  const gravity = map.gravity ?? -24;
  
  // Çok az cube sayısı için minimum garantisi
  const targetCount = Math.max(20, map.cubeCount * 2);
  
  // Rastgele konumda cube dağıl (engellere çarpmayacak şekilde)
  let attempts = 0;
  const maxAttempts = targetCount * 5;
  
  while (cubes.length < targetCount && attempts < maxAttempts) {
    // Rastgele konum
    const angle = Math.random() * Math.PI * 2;
    const radius = mapRadius * (0.6 + Math.random() * 0.3); // Merkezden biraz içine
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    
    // Y konumu: zeminden biraz yukarı, engellere çarpmaması için
    const y = 2 + Math.random() * 3; // 2-5 aralığında spawn
    
    // Engellere çarpma kontrolü (basit kontrol)
    let tooClose = false;
    for (const obs of map.obstacles) {
      if ((obs.y || 0) > 0.5) continue;
      const dx = Math.abs(x - obs.x);
      const dz = Math.abs(z - obs.z);
      if (dx < obs.w / 2 + 2 && dz < obs.d / 2 + 2) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) {
      attempts++;
      continue;
    }
    
    // Küp objesi
    const cube = {
      id: cubes.length,
      x: parseFloat(x.toFixed(2)),
      z: parseFloat(z.toFixed(2)),
      y: parseFloat(y.toFixed(2)),
      amount: cubesPerLarge, // 125 küçük küp temsil et
      gravity: gravity,
      active: true,
      backAt: 0
    };
    cubes.push(cube);
  }
  
  return cubes;
}

export { mapById, spawnPoint, respawnPoint, genCubes, SPAWN_COUNT }