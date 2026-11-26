import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Prosedürel doku üreticisi.
// Oyun hiçbir harici görsel dosyası indirmez; tüm yüzey detayları canvas ile
// çizilip CanvasTexture olarak önbelleğe alınır. Tema başına 4 doku üretilir:
// zemin, duvar, sandık ve metal. Renkler harita temasından gelir, böylece aynı
// üreteç 10 farklı arenada da tutarlı görünür.
// ---------------------------------------------------------------------------

const cache = new Map();
let maxAniso = 4;

export function setAnisotropy(value) {
  maxAniso = Math.max(1, Math.min(16, value || 4));
}

function createCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function hex(color) {
  return '#' + new THREE.Color(color).getHexString();
}

function shade(color, amount) {
  const c = new THREE.Color(color);
  if (amount >= 0) c.lerp(new THREE.Color(0xffffff), amount);
  else c.lerp(new THREE.Color(0x000000), -amount);
  return '#' + c.getHexString();
}

// Deterministik rastgele: aynı tema her zaman aynı dokuyu üretir.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function speckle(ctx, size, rand, count, colors, maxSize = 2) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[(rand() * colors.length) | 0];
    const s = 1 + rand() * maxSize;
    ctx.fillRect(rand() * size, rand() * size, s, s);
  }
}

function grime(ctx, size, rand, intensity = 0.12) {
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, `rgba(0,0,0,${intensity})`);
  grad.addColorStop(0.45, 'rgba(0,0,0,0)');
  grad.addColorStop(1, `rgba(255,255,255,${intensity * 0.6})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
}

function finish(canvas, { repeat = 1, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = maxAniso;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { shared: true };
  tex.needsUpdate = true;
  return tex;
}

// --- zemin: karo çizgileri + benek + çatlak ---------------------------------
function drawGround(theme, style, rand) {
  const size = 128;
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');
  const base = theme.groundEdge ?? theme.ground ?? 0x223044;
  const accent = theme.accent ?? 0x35d0ff;

  ctx.fillStyle = hex(base);
  ctx.fillRect(0, 0, size, size);

  // iri benek dokusu
  speckle(ctx, size, rand, 520, [shade(base, 0.09), shade(base, -0.12), hex(base)], 2.4);

  // karo içi hafif vinyet
  const radial = ctx.createRadialGradient(size / 2, size / 2, size * 0.1, size / 2, size / 2, size * 0.75);
  radial.addColorStop(0, 'rgba(255,255,255,0.07)');
  radial.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, size, size);

  if (style === 'neon' || style === 'urban' || style === 'space') {
    // panel derzleri
    ctx.strokeStyle = shade(base, -0.32);
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.strokeRect(4.5, 4.5, size - 9, size - 9);
    // köşe cıvataları
    ctx.fillStyle = shade(base, 0.22);
    for (const [x, y] of [[10, 10], [size - 10, 10], [10, size - 10], [size - 10, size - 10]]) {
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // ince neon çizgi
    ctx.strokeStyle = hex(accent);
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(size * 0.16, size * 0.84);
    ctx.lineTo(size * 0.84, size * 0.84);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (style === 'dune') {
    // kum dalgaları
    ctx.strokeStyle = shade(base, 0.16);
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      const y = 10 + i * 18 + rand() * 6;
      for (let x = 0; x <= size; x += 8) {
        ctx.lineTo(x, y + Math.sin((x + i * 13) * 0.14) * 3);
      }
      ctx.stroke();
    }
    speckle(ctx, size, rand, 260, [shade(base, -0.2), shade(base, 0.2)], 1.6);
  } else if (style === 'ice') {
    ctx.strokeStyle = 'rgba(220,250,255,0.35)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      const x = rand() * size;
      const y = rand() * size;
      ctx.moveTo(x, y);
      for (let k = 0; k < 3; k++) ctx.lineTo(x + (rand() - 0.5) * 60, y + (rand() - 0.5) * 60);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(0, 0, size, 6);
  } else if (style === 'lav') {
    // lav çatlakları
    ctx.strokeStyle = '#ff7a3d';
    ctx.lineWidth = 2.4;
    ctx.shadowColor = '#ff5a1d';
    ctx.shadowBlur = 10;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      let x = rand() * size;
      let y = rand() * size;
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (rand() - 0.5) * 46;
        y += (rand() - 0.5) * 46;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  } else if (style === 'forest') {
    // toprak + çim tutamları
    speckle(ctx, size, rand, 140, ['#3f7a45', '#2f5c36', '#6a9c4a'], 3.4);
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.moveTo(rand() * size, rand() * size);
      ctx.lineTo(rand() * size, rand() * size);
      ctx.stroke();
    }
  } else if (style === 'candy') {
    // şeker şeritleri
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#ff9ff3';
    ctx.lineWidth = 7;
    for (let i = -size; i < size; i += 34) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    speckle(ctx, size, rand, 90, ['#ffffff', '#ffd6f5'], 2.2);
  }

  grime(ctx, size, rand, 0.1);
  return canvas;
}

// --- duvar / blok: panel + perçin --------------------------------------------
function drawWall(theme, style, rand) {
  const size = 128;
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');
  const base = theme.ground ?? 0x1b2438;

  ctx.fillStyle = hex(base);
  ctx.fillRect(0, 0, size, size);
  speckle(ctx, size, rand, 420, [shade(base, 0.1), shade(base, -0.14)], 2.2);

  if (style === 'forest') {
    // ahşap tahta
    ctx.strokeStyle = shade(base, -0.35);
    ctx.lineWidth = 3;
    for (let y = 0; y <= size; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 24; i++) {
      ctx.beginPath();
      const y = rand() * size;
      ctx.moveTo(rand() * size, y);
      ctx.lineTo(rand() * size, y + (rand() - 0.5) * 4);
      ctx.stroke();
    }
  } else if (style === 'candy') {
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 8;
    for (let i = -size; i < size; i += 40) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (style === 'ice') {
    ctx.strokeStyle = 'rgba(200,245,255,0.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(3, 3, size - 6, size - 6);
    ctx.strokeStyle = 'rgba(140,220,255,0.25)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(rand() * size, 0);
      ctx.lineTo(rand() * size, size);
      ctx.stroke();
    }
  } else {
    // metal panel + perçin
    ctx.strokeStyle = shade(base, -0.4);
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
    ctx.strokeStyle = shade(base, 0.22);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.52);
    ctx.lineTo(size, size * 0.52);
    ctx.stroke();
    ctx.fillStyle = shade(base, 0.3);
    for (let x = 12; x < size; x += 26) {
      ctx.beginPath();
      ctx.arc(x, 12, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, size - 12, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // tehlike şeridi
    ctx.fillStyle = hex(theme.accent ?? 0xffcf5c);
    ctx.globalAlpha = 0.16;
    ctx.fillRect(0, size * 0.52 - 4, size, 8);
    ctx.globalAlpha = 1;
  }

  grime(ctx, size, rand, 0.16);
  return canvas;
}

// --- sandık: çapraz kuşak + kenar çerçevesi ---------------------------------
function drawCrate(theme, style, rand) {
  const size = 128;
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');
  const base = style === 'forest' ? 0x7a5230 : style === 'candy' ? 0xe8a0c8 : theme.groundEdge ?? 0x445577;

  ctx.fillStyle = hex(base);
  ctx.fillRect(0, 0, size, size);
  speckle(ctx, size, rand, 300, [shade(base, 0.12), shade(base, -0.16)], 2.6);

  ctx.strokeStyle = shade(base, -0.4);
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, size - 8, size - 8);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(8, 8);
  ctx.lineTo(size - 8, size - 8);
  ctx.moveTo(size - 8, 8);
  ctx.lineTo(8, size - 8);
  ctx.stroke();

  ctx.fillStyle = hex(theme.accent ?? 0xffcf5c);
  ctx.globalAlpha = 0.5;
  for (const [x, y] of [[16, 16], [size - 16, 16], [16, size - 16], [size - 16, size - 16]]) {
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  grime(ctx, size, rand, 0.12);
  return canvas;
}

function build(theme) {
  const style = theme.deco || 'neon';
  const seed = (style.charCodeAt(0) * 7919 + style.length * 104729) >>> 0;
  const ground = finish(drawGround(theme, style, rng(seed)));
  const wall = finish(drawWall(theme, style, rng(seed ^ 0x9e3779b9)));
  const crate = finish(drawCrate(theme, style, rng(seed ^ 0x85ebca6b)));
  return { ground, wall, crate, style };
}

export function themeTextures(theme) {
  const key = `${theme.deco || 'neon'}:${theme.ground}:${theme.groundEdge}:${theme.accent}`;
  if (!cache.has(key)) cache.set(key, build(theme));
  return cache.get(key);
}

// Tek küp / parçacık için ortak yumuşak parlama dokusu.
export function glowTexture() {
  if (cache.has('__glow')) return cache.get('__glow');
  const size = 64;
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = finish(canvas, { srgb: false });
  cache.set('__glow', tex);
  return tex;
}
