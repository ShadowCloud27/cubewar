import * as THREE from 'three';
import { createCharacter } from './character.js';
import { buildVoxelModel, disposeModel } from './models.js';
import { buildProceduralModel } from './procmodel.js';
import { themeTextures, setAnisotropy } from './textures.js';
import { buildStructures } from './structures.js';
import { facingYaw, strafeLean, lerpAngle, angleDelta, stepInterval } from './motion.js';

const COMPANION_MODELS = new Set(['trex', 'luffy', 'zoro', 'naruto', 'goku', 'dragon', 'lion', 'wolf', 'robot', 'tank', 'genie', 'hero']);
// Yerde yürüyen yoldaşlar (ejderha/cin havada kalır)
const GROUNDED_COMPANIONS = new Set(['trex', 'luffy', 'zoro', 'naruto', 'goku', 'lion', 'wolf', 'robot', 'tank', 'hero']);
// Devasa varliklar oyuncudan kucuk gorunmesin: olcek buyutuldu (trex artik minyatur degil).
const COMPANION_SCALE = { trex: 1.18, luffy: 0.78, zoro: 0.78, naruto: 0.78, goku: 0.8, dragon: 1.28, lion: 1.0, wolf: 0.95, robot: 1.05, tank: 1.0, genie: 0.95, hero: 0.8 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    setAnisotropy(this.renderer.capabilities.getMaxAnisotropy());
    this.renderer.shadowMap.enabled = true;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    if (THREE.ColorManagement) THREE.ColorManagement.enabled = true;
    // Subtle bloom simulation via ACES exposure + slight glow
    this.renderer.setClearColor(0x05080f, 1);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 320);
    this.camera.position.set(0, 6, 12);

    this.clock = new THREE.Clock();
    this.time = 0;

    this.mapGroup = null;
    this.obstacles = [];
    this.cubeMeshes = new Map();
    this.zoneRing = null;
    this.dashTimer = 0;
    this.prevDash = false;
    this.jumpBuffer = 0;
    this.crouchView = 0;
    this.camDip = 0;
    this.bobTime = 0;
    this.fireTimer = 0;
    this.cubes = [];
    this.radius = 26;
    this.gravity = -28; // Daha duyarlı fizik için artırıldı

    this.remotes = new Map();
    this.companions = new Map();
    this.projectiles = new Map();
    // V2.2 canlı dünya
    this.liquidMeshes = new Map();
    this.portalMeshes = new Map();
    this.mapTheme = null;
    this.lookScale = 1;
    this.invertY = false;
    this.baseFov = 62;
    this.fx = [];
    this.shake = 0;
    this.cameraKick = 0;
    this.camRoll = 0;
    this.skyMesh = null;

    this.me = null;
    this.myId = null;
    this.camYaw = 0;
    this.camPitch = 0.26;
    this.viewMode = 'third'; // 'third' | 'first' (FPV)
    this.aim = 0;        // 0 = normal, 1 = tam nisan
    this.aimTarget = 0;

    this.local = {
      pos: new THREE.Vector3(0, 0, 8),
      vel: new THREE.Vector3(),
      yaw: 0,
      grounded: true,
      speed: 0,
      alive: true,
      building: false,
      hp: 100,
      digging: false,
      // --- hareket durumu (v1.7) ---
      dashCd: 0,
      dashTimer: 0,
      landDip: 0,
      coyote: 0.12,
      slide: 0,
      slideDirX: 0,
      slideDirZ: 0,
      yawRate: 0,
      strafe: 0,
      crouch: 0,
      jetpackFuel: 1,
      stance: 0
    };

    this.tmp = new THREE.Vector3();
    this.menuPointer = { x: 0, y: 0 };
    this.menuPointerSmooth = { x: 0, y: 0 };
    window.addEventListener('pointermove', (e) => {
      this.menuPointer.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      this.menuPointer.y = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    }, { passive: true });
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  // Grafik kalitesi: piksel orani + golgeler
  setQuality(level = 'medium') {
    this.quality = level;
    const dpr = window.devicePixelRatio || 1;
    const cap = level === 'low' ? 1 : level === 'high' ? 2 : 1.5;
    this.renderer.setPixelRatio(Math.min(dpr, cap));
    const shadows = level !== 'low';
    if (this.renderer.shadowMap.enabled !== shadows) {
      this.renderer.shadowMap.enabled = shadows;
      this.scene.traverse((o) => {
        if (o.isLight) o.castShadow = shadows;
        if (o.isMesh && o.material) o.material.needsUpdate = true;
      });
    }
    this.resize();
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ------------------------------------------------------------ harita
  clearMap() {
    this.clearSky();
    if (!this.mapGroup) return;
    this.scene.remove(this.mapGroup);
    this.mapGroup.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          // Prosedürel dokular tema önbelleğinde paylaşılır; harita
          // değişiminde onları imha etmek diğer haritayı bozar.
          if (m.map && !m.map.userData?.shared) m.map.dispose();
          m.dispose?.();
        }
      }
    });
    this.mapGroup = null;
    this.hideZone();
    this.cubeMeshes.clear();
    this.cubes = [];
    this.obstacles = [];
    for (const [, c] of this.companions) {
      c.mesh.parent?.remove(c.mesh);
      disposeModel(c.mesh);
    }
    this.companions.clear();
    for (const [, p] of this.projectiles) {
      p.mesh.parent?.remove(p.mesh);
    }
    this.projectiles.clear();
    for (const f of this.fx) f.mesh?.parent?.remove(f.mesh);
    this.fx.length = 0;
    for (const d of this.debris || []) {
      d.mesh.parent?.remove(d.mesh);
      d.mesh.geometry.dispose();
      d.mesh.material.dispose();
    }
    this.debris = [];
    this.groundTiles?.clear();
    this.groundRemoved?.clear();
    this.groundMeshes = [];
    this.groundHighlight = null;
    for (const m of this.liquidMeshes.values()) { m.parent?.remove(m); m.geometry?.dispose?.(); }
    this.liquidMeshes.clear();
    for (const p of this.portalMeshes.values()) { p.group.parent?.remove(p.group); p.group.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); }
    this.portalMeshes.clear();
  }

  // ------------------------------------------------------------ zemin kazma
  groundKey(i, j) {
    return i + ',' + j;
  }

  groundCell(i, j) {
    return this.groundTiles?.get(this.groundKey(i, j)) || null;
  }

  groundRemaining(i, j) {
    return (this.layerCount || 3) - (this.groundRemoved.get(this.groundKey(i, j)) || 0);
  }

  // Oyuncunun bastığı karonun üst yüksekliği (tamamen kazılmışsa çukura iner)
  groundHeightAt(x, z) {
    if (!this.groundTiles || !this.groundTiles.size) return 0;
    const tile = this.tileSize || 5;
    const i = Math.round(x / tile), j = Math.round(z / tile);
    const cell = this.groundTiles.get(this.groundKey(i, j));
    if (!cell) return 0;
    return -((this.layerCount || 3) - this.groundRemaining(i, j)) * 0.55;
  }

  groundTarget(pos, yaw) {
    if (!this.groundTiles || !this.groundTiles.size) return null;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const tile = this.tileSize || 5;
    // Ayağının altındaki karoyu kazma: oyuncu kendi çukuruna düşmesin.
    const selfI = Math.round(pos.x / tile), selfJ = Math.round(pos.z / tile);
    let best = null;
    for (const dist of [2.4, 3.2, 4.0, 4.8, 5.6]) {
      const i = Math.round((pos.x + fx * dist) / tile);
      const j = Math.round((pos.z + fz * dist) / tile);
      if (i === selfI && j === selfJ) continue;
      const cell = this.groundTiles.get(this.groundKey(i, j));
      // Sunucu 7.5 m'den uzaktaki kazmayı reddeder; karo merkezini de kontrol et.
      if (cell && this.groundRemaining(i, j) > 0 && Math.hypot(cell.x - pos.x, cell.z - pos.z) <= 7.2) {
        best = { i, j, x: cell.x, z: cell.z, remaining: this.groundRemaining(i, j) };
        break;
      }
    }
    if (!best) {
      let bestD = 7.2;
      for (const [key, cell] of this.groundTiles) {
        if (this.groundRemaining(cell.i, cell.j) <= 0) continue;
        if (cell.i === selfI && cell.j === selfJ) continue;
        const d = Math.hypot(cell.x - pos.x, cell.z - pos.z);
        if (d < bestD) {
          bestD = d;
          const [i, j] = key.split(',').map(Number);
          best = { i, j, x: cell.x, z: cell.z, remaining: this.groundRemaining(i, j) };
        }
      }
    }
    return best;
  }

  // Vurgu artık tüm karoyu değil, sıradaki tek küpü gösterir.
  highlightGround(target) {
    const h = this.groundHighlight;
    if (!h) return;
    if (!target) { h.visible = false; return; }
    const layers = this.layerCount || 3;
    const depth = Math.max(0, Math.min(layers - 1, layers - this.groundRemaining(target.i, target.j)));
    const cell = this.groundTiles?.get(this.groundKey(target.i, target.j));
    const sub = this.subCount || 6;
    const size = this.subSize || 5 / sub;
    let px = target.x, pz = target.z;
    const idx = cell?.order?.[depth]?.[cell?.gone?.[depth] || 0];
    if (Number.isInteger(idx)) {
      const sx = idx % sub, sz = Math.floor(idx / sub);
      px = cell.x + (sx + 0.5 - sub / 2) * size;
      pz = cell.z + (sz + 0.5 - sub / 2) * size;
    }
    h.visible = true;
    h.position.set(px, -depth * (this.layerThick || 0.55) + 0.035, pz);
  }

  hideGroundTile(i, j, layer) {
    const cell = this.groundTiles?.get(this.groundKey(i, j));
    const layers = this.layerCount || 3;
    if (!cell || !Number.isInteger(layer) || layer < 0 || layer >= layers || cell.hidden.has(layer)) return false;
    const inst = this.groundMeshes[layer];
    const slots = cell.slots[layer];
    if (!inst || !slots || !slots.length) return false;
    cell.hidden.add(layer);
    if (cell.gone) cell.gone[layer] = slots.length;
    const m = new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001);
    for (const idx of slots) inst.setMatrixAt(idx, m);
    inst.instanceMatrix.needsUpdate = true;
    this.groundRemoved.set(this.groundKey(i, j), (this.groundRemoved.get(this.groundKey(i, j)) || 0) + 1);
    return true;
  }

  // Katmandan tek tek alt küp eksiltir (karo 6×6 görünümünü korur).
  hideGroundPieces(i, j, layer, hiddenCount) {
    const cell = this.groundTiles?.get(this.groundKey(i, j));
    const layers = this.layerCount || 3;
    if (!cell || !Number.isInteger(layer) || layer < 0 || layer >= layers) return false;
    const inst = this.groundMeshes[layer];
    const slots = cell.slots?.[layer];
    const order = cell.order?.[layer] || slots;
    if (!inst || !slots || !slots.length) return false;
    const subs = slots.length;
    const target = Math.max(0, Math.min(subs, Math.round(hiddenCount)));
    const done = cell.gone?.[layer] || 0;
    if (target <= done) return false;
    const m = new THREE.Matrix4().makeScale(0.0001, 0.0001, 0.0001);
    for (let n = done; n < target; n++) {
      const slot = slots[order[n]];
      if (Number.isInteger(slot)) inst.setMatrixAt(slot, m);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (cell.gone) cell.gone[layer] = target;
    if (target >= subs && !cell.hidden.has(layer)) {
      cell.hidden.add(layer);
      this.groundRemoved.set(this.groundKey(i, j), (this.groundRemoved.get(this.groundKey(i, j)) || 0) + 1);
    }
    return true;
  }

  groundMined(i, j, layer, gain = 5, incoming = false, left, total) {
    const known = Number.isFinite(left) && Number.isFinite(total) && total > 0;
    let removed;
    if (known) {
      // Sunucu o katmanda kaç alt küp kaldığını gönderir; istemci kendi
      // ızgarasına (6×6 ya da düşük kalitede 3×3) oranlar.
      const subs = (this.subCount || 6) ** 2;
      const done = Math.ceil(((total - left) / total) * subs);
      removed = this.hideGroundPieces(i, j, layer, left <= 0 ? subs : done);
    } else {
      removed = this.hideGroundTile(i, j, layer);
    }
    const cell = this.groundTiles?.get(this.groundKey(i, j));
    if (!removed || !cell) return;
    // Kazılan katmanın küpleri oyuncuya doğru uçar; böylece "yerden eksildi,
    // bana geçti" hissi net olur. Kendi kazmamızda ödül küpleri bize uçar,
    // uzak oyuncuların kazması moloz olarak dağılır.
    if (incoming) this.spawnGroundChunks([cell], 4, 0.6);
    else this.spawnTransferCubes(cell, gain);
  }

  spawnTransferCubes(cell, gain) {
    // Her kazma 1-10 küp verir; bu küpler yavaşça ve tek tek bize uçar.
    const count = Math.max(1, Math.min(10, Math.round(gain)));
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0xffcf5c,
      emissive: 0xffa41f,
      emissiveIntensity: 0.55,
      roughness: 0.45,
      metalness: 0.15,
      transparent: true
    });
    // Her küp ayrı bir debris girdisi olarak sırayla kalkar (tek tek hissi).
    for (let n = 0; n < count; n++) {
      const geo = new THREE.BoxGeometry(0.15, 0.15, 0.15);
      const mesh = new THREE.InstancedMesh(geo, baseMat.clone(), 1);
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.scene.add(mesh);
      const a = (n / Math.max(1, count)) * Math.PI * 2;
      const chunk = {
        x: cell.x + (Math.random() - 0.5) * 2.4,
        y: 0.2 + Math.random() * 0.2,
        z: cell.z + (Math.random() - 0.5) * 2.4,
        sx: 1, sy: 1, sz: 1,
        vx: Math.cos(a) * (1.0 + Math.random() * 0.6),
        vy: 2.0 + Math.random() * 1.0,
        vz: Math.sin(a) * (1.0 + Math.random() * 0.6),
        rx: Math.random() * 3, ry: Math.random() * 3, rz: Math.random() * 3,
        rvx: (Math.random() - 0.5) * 8, rvy: (Math.random() - 0.5) * 8
      };
      // Sıralı kalkış: her küp bir öncekinden ~45 ms sonra hareket eder.
      const delay = n * 0.045;
      this.debris.push({ mesh, chunks: [chunk], life: 1.4 + delay, maxLife: 1.4, homing: true, delay, elapsed: 0 });
    }
  }

  // Küp yerleştirme (özellik: zemin örme). Kazılmış en üst katmanı geri açar.
  restoreGroundLayer(i, j) {
    const cell = this.groundTiles?.get(this.groundKey(i, j));
    if (!cell) return false;
    const layers = this.layerCount || 3;
    let layer = -1;
    for (let l = layers - 1; l >= 0; l--) {
      if (cell.hidden.has(l)) { layer = l; break; }
    }
    if (layer < 0) return false;
    const inst = this.groundMeshes[layer];
    const slots = cell.slots[layer];
    if (!inst || !slots || !slots.length) return false;
    cell.hidden.delete(layer);
    if (cell.gone) cell.gone[layer] = 0;
    const sub = this.subCount || 3;
    const subSize = this.subSize || (this.tileSize || 5) / sub;
    const thick = this.layerThick || 0.55;
    const m = new THREE.Matrix4();
    for (let n = 0; n < slots.length; n++) {
      const sz = Math.floor(n / sub), sx = n % sub;
      const px = cell.x + (sx + 0.5 - sub / 2) * subSize;
      const pz = cell.z + (sz + 0.5 - sub / 2) * subSize;
      m.makeTranslation(px, -layer * thick - thick / 2, pz);
      inst.setMatrixAt(slots[n], m);
    }
    inst.instanceMatrix.needsUpdate = true;
    const key = this.groundKey(i, j);
    this.groundRemoved.set(key, Math.max(0, (this.groundRemoved.get(key) || 0) - 1));
    this.burst(cell.x, 0.35, cell.z, 0x6ee7a8, 6, 2);
    return true;
  }

  // En yakın kazılmış (küp yerleştirilebilir) karo.
  nearestPlaceable(pos, maxDist = 7) {
    if (!this.groundTiles) return null;
    let best = null, bd = maxDist;
    for (const [, cell] of this.groundTiles) {
      if (!cell.hidden || !cell.hidden.size) continue;
      const d = Math.hypot(cell.x - pos.x, cell.z - pos.z);
      if (d < bd) { bd = d; best = cell; }
    }
    return best;
  }

  // Patlamada zemin karolarını parçalayıp savur
  groundBlast(x, z, tiles = []) {
    const cells = [];
    const seen = new Set();
    for (const t of tiles) {
      this.hideGroundTile(t.i, t.j, t.layer);
      const key = this.groundKey(t.i, t.j);
      if (seen.has(key)) continue;
      const cell = this.groundTiles?.get(key);
      if (cell) { seen.add(key); cells.push(cell); }
    }
    this.spawnGroundChunks(cells, 4, 2.2, x, z);
    this.boom(x, 0.4, z, 4.5, 0xffb347);
  }

  spawnGroundChunks(cells, perCell = 3, size = 1.0, blastX, blastZ) {
    if (!cells.length) return;
    const maxChunks = 640;
    const count = Math.min(maxChunks, cells.length * perCell);
    const geo = new THREE.BoxGeometry(size, 0.5, size);
    const mat = new THREE.MeshStandardMaterial({
      color: this.map?.theme?.ground ?? 0x556677,
      roughness: 0.85,
      metalness: 0.05,
      transparent: true
    });
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(mesh);
    const chunks = [];
    for (let n = 0; n < count; n++) {
      const cell = cells[Math.floor(n / perCell) % cells.length];
      const px = cell.x + (Math.random() - 0.5) * 3.6;
      const pz = cell.z + (Math.random() - 0.5) * 3.6;
      const dirX = blastX === undefined ? (Math.random() - 0.5) : px - blastX;
      const dirZ = blastZ === undefined ? (Math.random() - 0.5) : pz - blastZ;
      const len = Math.hypot(dirX, dirZ) || 1;
      const power = blastX === undefined ? 2 + Math.random() * 2 : 7 + Math.random() * 9;
      chunks.push({
        x: px, y: 0.1 + Math.random() * 0.3, z: pz,
        sx: size * (0.7 + Math.random() * 0.5), sy: 0.5, sz: size * (0.7 + Math.random() * 0.5),
        vx: (dirX / len) * power + (Math.random() - 0.5) * 2,
        vy: (blastX === undefined ? 3 : 8) + Math.random() * (blastX === undefined ? 2 : 7),
        vz: (dirZ / len) * power + (Math.random() - 0.5) * 2,
        rx: Math.random() * 3, ry: Math.random() * 3, rz: Math.random() * 3,
        rvx: (Math.random() - 0.5) * 8, rvy: (Math.random() - 0.5) * 8
      });
    }
    this.debris.push({ mesh, chunks, life: 2.6, maxLife: 2.6 });
  }

  updateDebris(dt) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    for (let n = this.debris.length - 1; n >= 0; n--) {
      const d = this.debris[n];
      d.elapsed = (d.elapsed || 0) + dt;
      const delay = d.delay || 0;
      if (d.elapsed < delay) {
        // Henüz kalkmadı: bekle, yaşam süresini azaltma.
        continue;
      }
      d.life -= dt;
      if (d.life <= 0) {
        this.scene.remove(d.mesh);
        d.mesh.geometry.dispose();
        d.mesh.material.dispose();
        this.debris.splice(n, 1);
        continue;
      }
      d.mesh.material.opacity = Math.min(1, Math.max(0, d.life / d.maxLife));
      const target = d.homing ? this.local?.pos : null;
      d.chunks.forEach((c, idx) => {
        if (target) {
          // Oyuncuya çekilir: yerden alınan küpler envantere "akar".
          const dx = target.x - c.x, dy = target.y + 1.15 - c.y, dz = target.z - c.z;
          const len = Math.hypot(dx, dy, dz) || 1;
          // Tek tek ama hızlı: güçlü çekim, yumuşak sönüm.
          const pull = 22;
          c.vx += (dx / len) * pull * dt;
          c.vy += (dy / len) * pull * dt;
          c.vz += (dz / len) * pull * dt;
          c.vx *= 0.86; c.vy *= 0.86; c.vz *= 0.86;
          const shrink = Math.max(0.12, d.life / d.maxLife);
          c.sx = shrink; c.sy = shrink; c.sz = shrink;
        } else {
          c.vy -= 22 * dt;
          if (c.y < 0.25) { c.y = 0.25; c.vy *= -0.28; c.vx *= 0.72; c.vz *= 0.72; }
        }
        c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
        c.rx += c.rvx * dt; c.ry += c.rvy * dt;
        e.set(c.rx, c.ry, c.rz);
        q.setFromEuler(e);
        p.set(c.x, c.y, c.z);
        s.set(c.sx, c.sy, c.sz);
        m.compose(p, q, s);
        d.mesh.setMatrixAt(idx, m);
      });
      d.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  showMenuBackdrop() {
    if (this.menuGroup) return;
    const g = new THREE.Group();
    this.menuGroup = g;
    this.scene.background = new THREE.Color(0x05080f);
    // Atmospheric exponential fog
    this.scene.fog = new THREE.FogExp2(0x0a0e1a, 0.018);
    // Rich ambient light
    const amb = new THREE.AmbientLight(0x1a1f2e, 0.9);
    this.scene.add(amb);
    // Main directional key (key/cosmic sun)
    const dirKey = new THREE.DirectionalLight(0x8898ff, 1.3);
    dirKey.position.set(12, 20, 10);
    dirKey.castShadow = true;
    dirKey.shadow.mapSize.width = 2048;
    dirKey.shadow.mapSize.height = 2048;
    dirKey.shadow.bias = -0.0001;
    dirKey.shadow.radius = 4;
    this.scene.add(dirKey);
    // Soft blue fill from above-left
    const fill = new THREE.PointLight(0x3a9ff9, 0.35, 22);
    fill.position.set(-6, 8, -4);
    this.scene.add(fill);
    // Magenta accent punch from below-right
    const accent = new THREE.PointLight(0xff52a7, 0.25, 15);
    accent.position.set(6, -3, 5);
    this.scene.add(accent);
    // Cyan side glow for rim effect
    const rim = new THREE.PointLight(0x06dcaa, 0.18, 12);
    rim.position.set(-12, -6, 8);
    this.scene.add(rim);

    const shapes = [
      { size: 1.5, x: -2.6, y: 1.6, z: -1.2, c: 0x35d0ff },
      { size: 1, x: 2.4, y: 0.9, z: -0.6, c: 0xff4d8d },
      { size: 0.7, x: 0.6, y: 2.6, z: -2.4, c: 0xffcf5c },
      { size: 0.5, x: -1.2, y: 2.9, z: 0.6, c: 0x6ee7a8 },
      { size: 0.9, x: 3.3, y: 2.4, z: -3.2, c: 0x7b5cff }
    ];
    for (const s of shapes) {
      // Rarity-enhanced cube material with gradient glow
      const rarityColors = {
        common: 0xffcf5c,
        rare: 0x35d0ff,
        epic: 0xff4d8d,
        legendary: 0x6ee7a8
      }
      // Match shape color to rarity by value
      // Use MeshBasicMaterial for menu - shows color without needing lighting
      const c = rarityColors[s.c] !== undefined ? rarityColors[s.c] : 0xffcf5c
      const material = new THREE.MeshBasicMaterial({
        color: c,
        side: THREE.DoubleSide
      })
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(s.size, s.size, s.size),
        material
      );
      m.position.set(s.x, s.y, s.z);
      m.userData.menuFloat = Math.random() * 6;
      g.add(m);
    }
    // --- kahraman küp: yavaş dönen, kenarları parlayan merkez parça ---
    const heroCore = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 2.1, 2.1),
      new THREE.MeshStandardMaterial({
        color: 0x0c1a30,
        emissive: 0x1b6ea8,
        emissiveIntensity: 0.55,
        roughness: 0.35,
        metalness: 0.7,
        transparent: true,
        opacity: 0.92
      })
    );
    heroCore.position.set(0, 2.0, -3.6);
    heroCore.userData.menuHero = true;
    g.add(heroCore);
    const heroEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(heroCore.geometry),
      new THREE.LineBasicMaterial({ color: 0x6fe2ff, transparent: true, opacity: 0.85 })
    );
    heroEdges.position.copy(heroCore.position);
    heroEdges.userData.menuHeroEdges = true;
    g.add(heroEdges);
    const heroGlow = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 2.5, 2.5),
      new THREE.MeshBasicMaterial({ color: 0x35d0ff, transparent: true, opacity: 0.07, depthWrite: false })
    );
    heroGlow.position.copy(heroCore.position);
    heroGlow.userData.menuHeroGlow = true;
    g.add(heroGlow);

    // --- yörünge halkaları ---
    const rings = [];
    for (const [radius, thick, color, tilt, speed] of [
      [3.4, 0.045, 0x35d0ff, 0.42, 0.22],
      [4.6, 0.035, 0xff4d8d, -0.55, -0.16]
    ]) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius, thick, 8, 96),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, fog: false })
      );
      ring.position.set(0, 2.0, -3.6);
      ring.rotation.x = Math.PI / 2 + tilt;
      ring.userData.menuRing = speed;
      g.add(ring);
      rings.push(ring);
    }

    // --- yörüngede dönen küçük küpler ---
    for (let i = 0; i < 12; i++) {
      const size = 0.18 + (i % 4) * 0.09;
      const color = [0x35d0ff, 0xff4d8d, 0xffcf5c, 0x6ee7a8][i % 4];
      const cube = new THREE.Mesh(
        new THREE.BoxGeometry(size, size, size),
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.9,
          roughness: 0.3,
          metalness: 0.4
        })
      );
      const speed = (i % 2 ? 1 : -1) * (0.16 + (i % 5) * 0.045);
      cube.userData.menuOrbit = {
        radius: 2.6 + (i % 6) * 0.42,
        y: 3.4 + Math.sin(i * 1.7) * 1.5,
        phase: (i / 12) * Math.PI * 2,
        speed,
        bobAmp: 0.18 + (i % 3) * 0.08
      };
      g.add(cube);
    }

    // --- toz parçacıkları ---
    const dustCount = 140;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const r = 2 + Math.random() * 6;
      const a = Math.random() * Math.PI * 2;
      dustPos[i * 3] = Math.cos(a) * r;
      dustPos[i * 3 + 1] = Math.random() * 6 - 0.5;
      dustPos[i * 3 + 2] = Math.sin(a) * r - 2;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dust = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({ color: 0x9fe8ff, size: 0.06, transparent: true, opacity: 0.55, depthWrite: false })
    );
    dust.userData.menuDust = true;
    g.add(dust);

    this.scene.add(g);
    this.menuTime = 0;
  }

  updateMenu(dt) {
    if (!this.menuGroup) return;
    this.menuTime = (this.menuTime || 0) + dt;
    const t = this.menuTime;
    const pointer = this.menuPointer || { x: 0, y: 0 };
    this.menuPointerSmooth.x += (pointer.x - this.menuPointerSmooth.x) * (1 - Math.exp(-dt * 3));
    this.menuPointerSmooth.y += (pointer.y - this.menuPointerSmooth.y) * (1 - Math.exp(-dt * 3));
    const px = this.menuPointerSmooth.x;
    const py = this.menuPointerSmooth.y;

    let hero = null;
    let heroEdges = null;
    let heroGlow = null;
    for (const m of this.menuGroup.children) {
      if (m.userData.menuFloat !== undefined) {
        m.rotation.x += dt * 0.35;
        m.rotation.y += dt * 0.5;
        m.position.y += Math.sin(t * 1.3 + m.userData.menuFloat) * dt * 0.35;
      }
      if (m.userData.menuHero) hero = m;
      if (m.userData.menuHeroEdges) heroEdges = m;
      if (m.userData.menuHeroGlow) heroGlow = m;
      if (m.userData.menuRing) {
        m.rotation.z += m.userData.menuRing * dt;
        m.rotation.y += m.userData.menuRing * dt * 0.35;
      }
      if (m.userData.menuOrbit) {
        const o = m.userData.menuOrbit;
        const a = o.phase + t * o.speed;
        m.position.set(Math.cos(a) * o.radius, o.y + Math.sin(t * 0.9 + o.phase) * o.bobAmp, -3.6 + Math.sin(a) * o.radius);
        m.rotation.x += dt * 0.7;
        m.rotation.y += dt * 0.9;
      }
      if (m.userData.menuDust) {
        m.rotation.y += dt * 0.03;
        m.position.y = Math.sin(t * 0.25) * 0.25;
      }
    }

    if (hero) {
      hero.rotation.y += dt * 0.22;
      hero.rotation.x = 0.35 + Math.sin(t * 0.3) * 0.12;
      const pulse = 0.5 + Math.sin(t * 1.6) * 0.22;
      hero.material.emissiveIntensity = pulse;
      hero.position.y = 2.0 + Math.sin(t * 0.8) * 0.12;
      if (heroEdges) {
        heroEdges.rotation.copy(hero.rotation);
        heroEdges.position.copy(hero.position);
        heroEdges.material.opacity = 0.6 + Math.sin(t * 1.6) * 0.3;
      }
      if (heroGlow) {
        heroGlow.rotation.copy(hero.rotation);
        heroGlow.position.copy(hero.position);
        const s = 1 + Math.sin(t * 1.6) * 0.05;
        heroGlow.scale.setScalar(s);
      }
    }

    // kamera: yavaş yörünge + fare paralaksı + nefes
    const orbit = Math.sin(t * 0.11) * 2.0;
    const targetX = orbit + px * 1.1;
    const targetY = 3.1 + Math.sin(t * 0.42) * 0.1 - py * 0.35;
    const targetZ = 7.4 + Math.cos(t * 0.11) * 0.5;
    if (!this.menuCam) this.menuCam = { x: targetX, y: targetY, z: targetZ };
    this.menuCam.x += (targetX - this.menuCam.x) * (1 - Math.exp(-dt * 2.4));
    this.menuCam.y += (targetY - this.menuCam.y) * (1 - Math.exp(-dt * 2.4));
    this.menuCam.z += (targetZ - this.menuCam.z) * (1 - Math.exp(-dt * 2.4));
    this.camera.position.set(this.menuCam.x, this.menuCam.y, this.menuCam.z);
    this.camera.lookAt(0, 1.7, -0.4);
    this.renderer.render(this.scene, this.camera);
  }

  hideMenuBackdrop() {
    if (!this.menuGroup) return;
    this.scene.remove(this.menuGroup);
    this.menuGroup.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose?.();
    });
    this.menuGroup = null;
  }

  // --- gökyüzü: dikey gradyan + güneş diski + ufuk parlaması ---
  buildSky(t) {
    this.clearSky();
    const accent = new THREE.Color(t.accent || 0x35d0ff);
    const top = new THREE.Color(t.sky || 0x0a1020).lerp(accent, 0.14);
    const horizon = new THREE.Color(t.fog || t.sky || 0x4a6d88).lerp(new THREE.Color(0xffffff), 0.06);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        topColor: { value: top.clone().multiplyScalar(2.1) },
        midColor: { value: horizon.clone().multiplyScalar(1.7) },
        lowColor: { value: horizon.clone().multiplyScalar(0.7) },
        accent: { value: accent }
      },
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 lowColor;
        uniform vec3 accent;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 c = mix(lowColor, midColor, smoothstep(0.38, 0.52, h));
          c = mix(c, topColor, smoothstep(0.52, 0.95, h));
          // ufuk çizgisinde ince renk parlaması
          float band = pow(max(0.0, 1.0 - abs(vDir.y - 0.02) * 7.0), 2.0);
          c += accent * band * 0.42;
          gl_FragColor = vec4(c, 1.0);
        }
      `
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(240, 32, 20), mat);
    dome.frustumCulled = false;
    dome.renderOrder = -10;
    dome.userData.sky = true;
    this.scene.add(dome);
    this.skyMesh = dome;

    // güneş: ışığın geldiği yönde parlak disk + hale
    const sunDir = new THREE.Vector3(9, 20, 7).normalize().multiplyScalar(200);
    const sun = new THREE.Mesh(
      new THREE.CircleGeometry(9, 32),
      new THREE.MeshBasicMaterial({ color: 0xfff0c2, transparent: true, opacity: 0.95, depthWrite: false, fog: false })
    );
    sun.position.copy(sunDir);
    sun.lookAt(0, 0, 0);
    this.scene.add(sun);

    const halo = new THREE.Mesh(
      new THREE.CircleGeometry(26, 32),
      new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.12, depthWrite: false, fog: false })
    );
    halo.position.copy(sunDir).multiplyScalar(0.98);
    halo.lookAt(0, 0, 0);
    this.scene.add(halo);

    this.skyExtras = [sun, halo];
  }

  clearSky() {
    if (this.skyMesh) {
      this.scene.remove(this.skyMesh);
      this.skyMesh.geometry?.dispose();
      this.skyMesh.material?.dispose?.();
      this.skyMesh = null;
    }
    if (this.skyExtras) {
      for (const m of this.skyExtras) {
        this.scene.remove(m);
        m.geometry?.dispose();
        m.material?.dispose?.();
      }
      this.skyExtras = null;
    }
  }

  buildMap(map, cubes) {
    this.hideMenuBackdrop();
    this.clearMap();
    this.map = map;
    this.mapTheme = map.theme;
    this.mapId = map.id;
    this.radius = map.radius;
    this.gravity = map.gravity ?? -24;
    const t = map.theme;

    // Tema gokyuzu rengi
    this.scene.background = new THREE.Color(t.sky);
    // Expansive fog with gentle falloff
    // Görüş mesafesi oynanabilirlik için biraz açık: 40 m'deki siper seçilebilsin.
    this.scene.fog = new THREE.FogExp2(t.fog || 0x4a6d88, 0.0088);
    this.buildSky(t);
    // Add distant starfield for non-urban themes (except dune)
    if (t.name !== 'dune') {
      const starCount = 320;
      const starGeo = new THREE.BufferGeometry();
      const starPos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const r = 60 + Math.random() * 50;
        starPos[i * 3] = Math.cos(theta) * Math.sin(phi) * r;
        starPos[i * 3 + 1] = Math.sin(theta) * Math.sin(phi) * r;
        starPos[i * 3 + 2] = Math.cos(phi) * r;
      }
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      const starMat = new THREE.PointsMaterial({
        color: 0xbfe4ff,
        size: 0.5,
        transparent: true,
        opacity: 0.65,
        sizeAttenuation: true
      });
      const stars = new THREE.Points(starGeo, starMat);
      stars.userData.slowSpin = 0.001;
      this.scene.add(stars);
    }

    const g = new THREE.Group();
    this.mapGroup = g;
    this.scene.add(g);

    this.scene.children
      .filter((c) => c.isLight && c.userData.mapLight)
      .forEach((l) => this.scene.remove(l));

    const hemi = new THREE.HemisphereLight(t.light, t.ground, 1.65);
    hemi.userData.mapLight = true;
    const dir = new THREE.DirectionalLight(0xffffff, 2.3);
    dir.position.set(9, 20, 7);
    dir.userData.mapLight = true;
    const rim = new THREE.PointLight(t.accent, 90, map.radius * 3);
    rim.position.set(0, 13, 0);
    rim.userData.mapLight = true;
    const warm = new THREE.PointLight(t.accent2, 55, map.radius * 2.4);
    warm.position.set(map.radius * 0.5, 6, -map.radius * 0.4);
    warm.userData.mapLight = true;
    this.scene.add(hemi, dir, rim, warm);

    // zemin - 3 katmanlı küp ızgarası (sunucuyla aynı 5 m karo ölçüsü).
    // Her karo SUB×SUB küçük küpten oluşur; zemin dev bloklar gibi değil,
    // tek tek dizilmiş küpler gibi görünür.
    const textures = themeTextures(t);
    // Küp boyutu: yüksek/orta kalitede her karonun kenarına 2 küp sığacak
    // şekilde 6×6 alt küp (SUB=6, ≈0.83 m); düşük kalitede 3×3 kalır.
    const TILE = 5, LAYERS = 3, THICK = 0.55, SUB = (this.quality || 'medium') === 'low' ? 3 : 6;
    const SUB_SIZE = TILE / SUB;
    this.layerCount = LAYERS;
    this.tileSize = TILE;
    this.groundTiles = new Map();
    this.groundRemoved = new Map();
    this.groundMeshes = [];
    this.debris = [];
    const cells = [];
    const lim = map.radius - TILE * 0.65;
    const iMax = Math.ceil(lim / TILE);
    for (let i = -iMax; i <= iMax; i++) {
      for (let j = -iMax; j <= iMax; j++) {
        const x = i * TILE, z = j * TILE;
        if (Math.hypot(x, z) > lim) continue;
        let blocked = false;
        for (const o of map.obstacles || []) {
          if ((o.y || 0) > 0.5) continue; // havadaki platform zeminin altını kesmez
          if (Math.abs(x - o.x) < o.w / 2 + TILE * 0.45 && Math.abs(z - o.z) < o.d / 2 + TILE * 0.45) { blocked = true; break; }
        }
        if (!blocked) cells.push({ i, j, x, z, slots: [[], [], []], order: [[], [], []], gone: [0, 0, 0], hidden: new Set() });
      }
    }

    this.subCount = SUB;
    this.subSize = SUB_SIZE;
    this.layerThick = THICK;
    const tileGeo = new THREE.BoxGeometry(SUB_SIZE - 0.07, THICK, SUB_SIZE - 0.07);
    const tmpMat = new THREE.Matrix4();
    const subs = SUB * SUB;
    // Zemin artık prosedürel doku kullanıyor: her karo kendi panel/kum/buz
    // detayını taşır, instance rengi sadece açık-koyu dama etkisi verir.
    for (let layer = 0; layer < LAYERS; layer++) {
      const layerShade = 1 - layer * 0.16;
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.ground,
        roughness: 0.84,
        metalness: 0.1
      });
      const inst = new THREE.InstancedMesh(tileGeo, mat, cells.length * subs);
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      cells.forEach((cell, ci) => {
        for (let sz = 0; sz < SUB; sz++) {
          for (let sx = 0; sx < SUB; sx++) {
            const idx = ci * subs + sz * SUB + sx;
            cell.slots[layer].push(idx);
            const px = cell.x + (sx + 0.5 - SUB / 2) * SUB_SIZE;
            const pz = cell.z + (sz + 0.5 - SUB / 2) * SUB_SIZE;
            tmpMat.makeTranslation(px, -layer * THICK - THICK / 2, pz);
            inst.setMatrixAt(idx, tmpMat);
            const checker = (cell.i + cell.j) & 1 ? 1.06 : 0.97;
            const shade = 1 + (((cell.i * 7 + cell.j * 13 + sx * 3 + sz * 5) % 5) - 2) * 0.02;
            inst.setColorAt(idx, new THREE.Color().setScalar(checker * shade * layerShade));
          }
        }
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      g.add(inst);
      this.groundMeshes.push(inst);
    }
    for (const cell of cells) this.groundTiles.set(cell.i + ',' + cell.j, cell);
    // Küpler tek tek kazılır: hangi alt küpün önce gideceğini hücreye özgü
    // tohumlu karıştırma belirler (her istemcide aynı sıra, dağınık görünüm).
    for (const cell of cells) {
      for (let layer = 0; layer < LAYERS; layer++) {
        // Sıra yerel küp indekslerini tutar (0..subs-1); instance indeksi
        // cell.slots[layer][yerel] ile bulunur.
        const order = cell.slots[layer].map((_, n) => n);
        let seed = (cell.i * 73856093) ^ (cell.j * 19349663) ^ (layer * 83492791) ^ 0x9e3779b9;
        for (let n = order.length - 1; n > 0; n--) {
          seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
          const r = ((seed >>> 8) & 0xffff) / 0x10000;
          const k = Math.floor(r * (n + 1));
          const t = order[n];
          order[n] = order[k];
          order[k] = t;
        }
        cell.order[layer] = order;
      }
    }

    // Karo aralarını belli eden ince ışıklı ızgara.
    const grid = new THREE.GridHelper(map.radius * 2, Math.floor((map.radius * 2) / TILE), t.accent, t.accent);
    grid.position.y = 0.016;
    grid.material.transparent = true;
    grid.material.opacity = 0.3;
    grid.material.depthWrite = false;
    g.add(grid);

    // Çukurun altındaki koyu taban (üç katman da kazılırsa boşluk değil, derin çukur görünsün)
    const baseSlab = new THREE.Mesh(
      new THREE.CylinderGeometry(map.radius, map.radius, 0.25, 64),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(t.groundEdge).multiplyScalar(0.45), roughness: 0.95 })
    );
    baseSlab.position.y = -LAYERS * THICK - 0.2;
    baseSlab.receiveShadow = true;
    g.add(baseSlab);

    // Kazma hedefi vurgusu
    this.groundHighlight = new THREE.Mesh(
      new THREE.BoxGeometry(SUB_SIZE - 0.1, 0.06, SUB_SIZE - 0.1),
      new THREE.MeshBasicMaterial({ color: t.accent, transparent: true, opacity: 0.45, depthWrite: false })
    );
    this.groundHighlight.visible = false;
    this.groundHighlight.renderOrder = 2;
    g.add(this.groundHighlight);

    // halkalar
    for (let i = 1; i <= 4; i++) {
      const r = (map.radius / 4.4) * i + 1.5;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.055, r + 0.055, 96),
        new THREE.MeshBasicMaterial({
          color: t.accent,
          transparent: true,
          opacity: 0.22 - i * 0.03,
          side: THREE.DoubleSide
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.012;
      g.add(ring);
    }

    // kenar duvarı
    const rimWall = new THREE.Mesh(
      new THREE.CylinderGeometry(map.radius, map.radius, 1.6, 96, 1, true),
      new THREE.MeshBasicMaterial({
        color: t.accent,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide
      })
    );
    rimWall.position.y = 0.8;
    g.add(rimWall);

    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(map.radius, 0.16, 8, 96),
      new THREE.MeshStandardMaterial({
        color: t.accent,
        emissive: t.accent,
        emissiveIntensity: 1.6,
        roughness: 0.4
      })
    );
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.position.y = 0.4;
    g.add(glowRing);

    // Doğma padleri: oyuncu nereden başladığını ve merkeze yönü görsün.
    // Sunucu aynı noktaları kullanır (map.spawns), yani görsel ile fizik aynı.
    for (const s of map.spawns || []) {
      const pad = new THREE.Group();
      pad.position.set(s.x, 0.028, s.z);
      pad.rotation.y = s.yaw || Math.atan2(-s.x, -s.z);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.15, 1.42, 32),
        new THREE.MeshBasicMaterial({ color: t.accent, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      pad.add(ring);
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(1.1, 32),
        new THREE.MeshBasicMaterial({ color: t.accent, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false })
      );
      disc.rotation.x = -Math.PI / 2;
      pad.add(disc);
      const arrow = new THREE.Mesh(
        new THREE.ConeGeometry(0.2, 0.55, 4),
        new THREE.MeshBasicMaterial({ color: t.accent, transparent: true, opacity: 0.65, depthWrite: false })
      );
      arrow.rotation.x = Math.PI / 2;
      arrow.position.set(0, 0.06, 1.0);
      pad.add(arrow);
      g.add(pad);
    }

    // engeller
    const obstacleColors = {
      neon: 0x1d2b4d,
      dune: 0x8a6440,
      ice: 0x2f6f8f,
      urban: 0x2f4057,
      space: 0x1f1f30,
      lav: 0x241717,
      forest: 0x3d5a3d,
      candy: 0xe0ae8c
    };
    const boxMat = new THREE.MeshStandardMaterial({
      color: obstacleColors[t.deco] ?? new THREE.Color(t.groundEdge).offsetHSL(0, 0.05, 0.1),
      map: textures.wall,
      emissive: new THREE.Color(t.accent).multiplyScalar(0.1),
      roughness: 0.72,
      metalness: 0.3
    });
    const crateMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.crate,
      roughness: 0.8,
      metalness: 0.08
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(t.groundEdge).lerp(new THREE.Color(0xffffff), 0.12),
      map: textures.wall,
      roughness: 0.42,
      metalness: 0.62
    });
    const edgeMat = new THREE.LineBasicMaterial({ color: t.accent, transparent: true, opacity: 0.72 });
    const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 1 });
    const treeLeafMat = new THREE.MeshStandardMaterial({ color: 0x3f7a45, roughness: 0.95, flatShading: true });
    for (const o of map.obstacles) {
      if (o.kind) continue; // özel yapılar aşağıda buildStructures ile kurulur
      if (t.deco === 'forest' && o.h >= 4) {
        // Ormanda yüksek engeller beton blok gibi değil, kalın gövdeli ağaç
        // olarak görünsün; çarpışma kutusu aynı kalıyor.
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(Math.min(o.w, o.d) * 0.38, Math.min(o.w, o.d) * 0.52, o.h, 8),
          treeTrunkMat
        );
        trunk.position.set(o.x, o.h / 2, o.z);
        g.add(trunk);
        for (let k = 0; k < 3; k++) {
          const cone = new THREE.Mesh(
            new THREE.ConeGeometry(Math.max(o.w, o.d) * (1.7 - k * 0.36), 1.9 - k * 0.22, 7),
            treeLeafMat
          );
          cone.position.set(o.x, o.h + 0.3 + k * 0.92, o.z);
          cone.rotation.y = k * 1.7 + o.x * 0.1;
          g.add(cone);
        }
      } else {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, o.d), boxMat);
        mesh.position.set(o.x, o.h / 2, o.z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        g.add(mesh);
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), edgeMat);
        edges.position.copy(mesh.position);
        g.add(edges);
        // Neon kuşak: büyük bloklar düz kutu gibi değil, "arena duvarı" gibi okunsun
        if (o.h >= 1.6) {
          const bandH = 0.09;
          const band = new THREE.Mesh(
            new THREE.BoxGeometry(o.w + 0.06, bandH, o.d + 0.06),
            new THREE.MeshBasicMaterial({ color: t.accent, transparent: true, opacity: 0.42 })
          );
          band.position.set(o.x, o.h * 0.62, o.z);
          g.add(band);
          const cap = new THREE.Mesh(
            new THREE.BoxGeometry(o.w + 0.02, 0.06, o.d + 0.02),
            new THREE.MeshBasicMaterial({ color: t.groundEdge || t.accent, transparent: true, opacity: 0.5 })
          );
          cap.position.set(o.x, o.h - 0.03, o.z);
          g.add(cap);
        }
      }
      this.obstacles.push({ x: o.x, y: o.y || 0, z: o.z, w: o.w, h: o.h, d: o.d });
    }

    // Katmanlı arena yapıları: basamak, platform, köprü, sandık siperi, sütun.
    buildStructures({
      group: g,
      obstacles: map.obstacles.filter((o) => o.kind),
      materials: { wall: boxMat, crate: crateMat, metal: metalMat, trim: edgeMat, accent: t.accent, topMap: textures.ground },
      theme: { ...t, seed: map.seed || 1337 },
      radius: map.radius
    });
    for (const o of map.obstacles) {
      if (!o.kind) continue;
      this.obstacles.push({ x: o.x, y: o.y || 0, z: o.z, w: o.w, h: o.h, d: o.d, kind: o.kind });
    }

    this.addDecor(map, g);
    this.addStars(map, g);

    // Cube type system - cube mindi geliştirme
const CUBE_TYPES = [
  { id: 'common', color: 0xffcf5c, value: 125, rarity: 1, chance: 0.6 },
  { id: 'rare', color: 0x35d0ff, value: 250, rarity: 2, chance: 0.25 },
  { id: 'epic', color: 0xff4d8d, value: 500, rarity: 3, chance: 0.1 },
  { id: 'legendary', color: 0x6ee7a8, value: 1000, rarity: 4, chance: 0.05 }
];

// Assign random cube type based on weighted chances
function assignCubeType(rnd) {
  const r = rnd();
  let cumulative = 0;
  for (const type of CUBE_TYPES) {
    cumulative += type.chance;
    if (r <= cumulative) return type.id;
  }
  return 'common';
}

// küpler
    const cubeGeo = new THREE.BoxGeometry(0.15, 0.15, 0.15);
    for (const c of cubes) {
      c.type = assignCubeType(mulberry32(c.id));
      const typeData = CUBE_TYPES.find(t => t.id === c.type);
      
      const mesh = new THREE.Mesh(cubeGeo, new THREE.MeshStandardMaterial());
      mesh.position.set(c.x, 0.62, c.z);
      mesh.rotation.set(0.2, c.id * 0.7, 0.1);
      mesh.userData.baseY = 0.62;
      mesh.userData.id = c.id;
      mesh.userData.phase = c.id * 1.7;
      mesh.userData.floatPhase = Math.random() * Math.PI * 2;
      mesh.userData.type = c.type; // Store type for visual distinction
      
      // Enhanced material based on cube type
      mesh.material = new THREE.MeshStandardMaterial({
        color: new THREE.Color().setHSL(c.id * 0.1 % 1, 0.8, 0.5 + (c.id % 2) * 0.1),
        emissive: new THREE.Color(typeData.color).multiplyScalar(0.4),
        emissiveIntensity: 0.75,
        roughness: 0.35 + (c.id % 3) * 0.05,
        metalness: 0.35 - (c.id % 3) * 0.05,
        transparent: typeData.id !== 'common',
        opacity: typeData.id !== 'common' ? 0.9 : 1
      });
      
      // Add glow effect for non-common cubes
      if (typeData.id !== 'common') {
        const glowMat = new THREE.MeshBasicMaterial({
          color: typeData.color,
          emissiveIntensity: 0.6,
          transparent: true,
          opacity: 0.4
        });
        // Parlama küpün çocuğu olmalı: aksi halde küp toplandığında
        // arkada hayalet bir kutu kalıyordu.
        const glow = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), glowMat);
        glow.scale.setScalar(2.3);
        mesh.add(glow);
      }
      
      g.add(mesh);
      this.cubeMeshes.set(c.id, mesh);
    }
    this.cubes = cubes;


    // yerel karakteri haritaya taşı
    if (this.local) {
      this.local.pos.set(0, 0, 8);
      this.local.vel.set(0, 0, 0);
      this.local.grounded = true;
    }
  }

  addDecor(map, g) {
    const t = map.theme;
    const deco = t.deco;
    const rnd = mulberry32(map.seed || map.id.split('').reduce((a, c) => a + c.charCodeAt(0), 3));

    // Harita süsleri için küçük yardımcılar. Hepsi mapGroup'a eklenir ve
    // clearMap sırasında otomatik olarak temizlenir.
    const std = (color, emissive = 0x000000, intensity = 0, opts = {}) =>
      new THREE.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity: intensity,
        roughness: 0.78,
        metalness: 0.12,
        ...opts
      });
    const glow = (color, opacity = 0.8, opts = {}) =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        ...opts
      });
    const addBox = (x, y, z, w, h, d, material, rotY = 0) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z);
      mesh.rotation.y = rotY;
      g.add(mesh);
      return mesh;
    };
    const addCyl = (x, y, z, rt, rb, h, material, seg = 8) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
      mesh.position.set(x, y, z);
      g.add(mesh);
      return mesh;
    };
    const addCollider = (x, z, w, d, h = 3) => this.obstacles.push({ x, y: 0, z, w, h, d });
    const spawnClear = (x, z, pad = 4.5) => Math.hypot(x, z - 8) > pad;
    const float = (mesh, amp = 0.18, speed = 1) => {
      mesh.userData.baseY = mesh.position.y;
      mesh.userData.bob = amp;
      mesh.userData.bobSpeed = speed;
      mesh.userData.bobPhase = rnd() * Math.PI * 2;
      return mesh;
    };

    if (deco === 'neon') {
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(9 + i * 4.5, 0.07, 6, 64),
          new THREE.MeshStandardMaterial({
            color: i === 1 ? t.accent2 : t.accent,
            emissive: i === 1 ? t.accent2 : t.accent,
            emissiveIntensity: 1.4,
            transparent: true,
            opacity: 0.7
          })
        );
        ring.rotation.x = Math.PI / 2.2;
        ring.position.y = 9 + i * 2.2;
        ring.userData.spin = 0.05 + i * 0.03;
        g.add(ring);
      }
      for (let i = 0; i < 26; i++) {
        const h = 2 + rnd() * 8;
        const pillar = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, h, 0.18),
          new THREE.MeshStandardMaterial({
            color: t.accent,
            emissive: t.accent,
            emissiveIntensity: 0.8,
            transparent: true,
            opacity: 0.28
          })
        );
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.82 + rnd() * 0.16);
        pillar.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r);
        g.add(pillar);
      }
    }

    if (deco === 'dune') {
      for (let i = 0; i < 22; i++) {
        const h = 1.2 + rnd() * 4;
        const rock = new THREE.Mesh(
          new THREE.ConeGeometry(0.8 + rnd() * 2.4, h, 6),
          new THREE.MeshStandardMaterial({
            color: i % 3 === 0 ? t.groundEdge : t.ground,
            roughness: 1,
            flatShading: true
          })
        );
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.88 + rnd() * 0.16);
        rock.position.set(Math.cos(a) * r, h / 2 - 0.2, Math.sin(a) * r);
        rock.rotation.y = rnd() * 6;
        g.add(rock);
      }
      const sun = new THREE.Mesh(
        new THREE.CircleGeometry(7, 32),
        new THREE.MeshBasicMaterial({ color: 0xffd08a, transparent: true, opacity: 0.85 })
      );
      sun.position.set(-24, 20, -40);
      sun.lookAt(0, 2, 0);
      sun.userData.spin = 0;
      g.add(sun);
    }

    if (deco === 'ice') {
      for (let i = 0; i < 18; i++) {
        const h = 2 + rnd() * 6;
        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.5 + rnd() * 0.9, 0),
          new THREE.MeshStandardMaterial({
            color: t.accent,
            emissive: t.accent,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0.55,
            roughness: 0.15,
            metalness: 0.4
          })
        );
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.6 + rnd() * 0.4);
        crystal.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r);
        crystal.scale.y = 1.7;
        crystal.rotation.y = rnd() * 6;
        g.add(crystal);
        this.obstacles.push({ x: crystal.position.x, y: 0, z: crystal.position.z, w: 0.9, h: h * 0.6, d: 0.9 });
      }
      const snowGeo = new THREE.BufferGeometry();
      const count = 500;
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        pos[i * 3] = (rnd() - 0.5) * map.radius * 2;
        pos[i * 3 + 1] = rnd() * 22;
        pos[i * 3 + 2] = (rnd() - 0.5) * map.radius * 2;
      }
      snowGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const snow = new THREE.Points(
        snowGeo,
        new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, transparent: true, opacity: 0.7, sizeAttenuation: true })
      );
      snow.userData.snow = true;
      g.add(snow);
    }

    // Neon haritalar: arenanın içine holografik kuleler, zemin şeritleri ve
    // havada süzülen küpler koy. Uzaklardaki sütunlar tek başına boşluğu
    // doldurmuyordu; bu yüzden oyuncunun gördüğü alanı da zenginleştiriyoruz.
    if (deco === 'neon') {
      const shell = std(new THREE.Color(t.groundEdge).offsetHSL(0, 0.04, 0.07), t.accent, 0.06, { metalness: 0.35, roughness: 0.5 });
      const beam = std(t.accent, t.accent, 1.3, { transparent: true, opacity: 0.5, metalness: 0.3 });
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const x = sx * map.radius * 0.63;
          const z = sz * map.radius * 0.63;
          addBox(x, 0.65, z, 3.4, 1.3, 3.4, shell);
          addCyl(x, 3.5, z, 0.65, 0.95, 6, beam, 8);
          addCollider(x, z, 3.4, 3.4, 3.4);
          const halo = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.07, 6, 28), glow(t.accent2, 0.7));
          halo.position.set(x, 4.55, z);
          halo.rotation.x = Math.PI / 2;
          halo.userData.spinY = 0.6;
          g.add(halo);
        }
      }
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const r = map.radius * 0.45;
        addBox(Math.cos(a) * r, 0.04, Math.sin(a) * r, 0.12, 0.05, 7, glow(t.accent, 0.38), a);
      }
      for (let i = 0; i < 16; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.3 + rnd() * 0.55);
        const size = 0.28 + rnd() * 0.42;
        const cube = addBox(Math.cos(a) * r, 1.4 + rnd() * 4.5, Math.sin(a) * r, size, size, size,
          std(t.accent2, t.accent2, 1.1, { transparent: true, opacity: 0.7 }));
        cube.userData.spinY = 0.5 + rnd() * 0.8;
        float(cube, 0.16 + rnd() * 0.2, 0.7 + rnd());
      }
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + i * Math.PI / 2;
        const x = Math.cos(a) * map.radius * 0.8;
        const z = Math.sin(a) * map.radius * 0.8;
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.4), glow(t.accent, 0.24, { side: THREE.DoubleSide }));
        panel.position.set(x, 5.6, z);
        panel.lookAt(0, 5.6, 0);
        g.add(panel);
      }
    }

    // Valorant/şehir haritaları: konteynerler, kasa yığınları, saha lambaları
    // ve tehlike şeritleriyle "bomb site" hissi.
    if (deco === 'urban') {
      const metal = std(t.groundEdge, 0x000000, 0, { roughness: 0.58, metalness: 0.42 });
      const colors = [t.accent, t.accent2, 0x35445f, 0x27354d];
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + i * Math.PI / 2;
        const x = Math.cos(a) * map.radius * 0.84;
        const z = Math.sin(a) * map.radius * 0.84;
        addBox(x, 1.35, z, 7.4, 2.7, 2.9, std(colors[i % colors.length], 0, 0, { roughness: 0.58, metalness: 0.4 }), a + Math.PI / 2);
        addBox(x, 2.74, z, 7.0, 0.08, 2.5, metal, a + Math.PI / 2);
        addCollider(x, z, 4.2, 4.2, 2.7);
      }
      for (let i = 0; i < 12; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.28 + rnd() * 0.38);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (!spawnClear(x, z, 4)) continue;
        const size = 1.0 + rnd() * 0.9;
        const crate = addBox(x, size / 2, z, size, size, size,
          std(0x4b5b70, 0x000000, 0, { roughness: 0.82, metalness: 0.2 }), rnd() * 0.35);
        addBox(x, size + 0.06, z, size * 0.9, 0.1, size * 0.9, metal, crate.rotation.y);
        if (size > 1.45) addCollider(x, z, size, size, size);
      }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r = map.radius * 0.55;
        addBox(Math.cos(a) * r, 0.035, Math.sin(a) * r, 3.8, 0.03, 0.3, glow(0xffb000, 0.48), a);
      }
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const x = sx * map.radius * 0.7;
          const z = sz * map.radius * 0.7;
          addCyl(x, 3, z, 0.12, 0.17, 6, metal, 6);
          addBox(x, 6.1, z, 1.2, 0.35, 0.5, std(0xfff1bd, 0xffd06a, 0.85));
          addCollider(x, z, 0.5, 0.5, 2.5);
        }
      }
      for (let i = 0; i < 2; i++) {
        const site = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.45, 32), glow(i ? t.accent2 : t.accent, 0.4, { side: THREE.DoubleSide }));
        site.rotation.x = -Math.PI / 2;
        site.position.set(i ? -14 : 14, 0.045, i ? -12 : 12);
        g.add(site);
      }
      const centerLight = new THREE.PointLight(t.accent, 24, map.radius * 0.75);
      centerLight.position.set(0, 7, 0);
      g.add(centerLight);
      const siteLight = new THREE.PointLight(t.accent2, 16, map.radius * 0.5);
      siteLight.position.set(14, 5, 12);
      g.add(siteLight);
      // Merkezde ve spawn çevresinde görünür kasa/bariyer kümeleri.
      for (const [x, z, s] of [[10, 10, 1.6], [-10, 10, 1.4], [10, -10, 1.3], [-10, -10, 1.5]]) {
        addBox(x, s / 2, z, s, s, s, std(0x53657d, 0x000000, 0, { roughness: 0.8, metalness: 0.22 }), rnd() * 0.4);
        addBox(x, s + 0.06, z, s * 0.9, 0.1, s * 0.9, metal, rnd() * 0.4);
        addCollider(x, z, s, s, s);
      }
      for (const [x, z, rot] of [[0, 14, 0], [0, -14, 0], [14, 0, Math.PI / 2], [-14, 0, Math.PI / 2]]) {
        addBox(x, 0.48, z, 3.4, 0.96, 0.7, std(0x8a5a2b, 0x000000, 0, { roughness: 0.9 }), rot);
        addCollider(x, z, rot ? 0.7 : 3.4, rot ? 3.4 : 0.7, 0.96);
      }
    }

    // Kum haritası: iç alanda kaya, kaktüs, kemik ve kalıntı kemerleri.
    if (deco === 'dune') {
      const stone = std(0x8a6440, 0x000000, 0, { roughness: 1, flatShading: true });
      const darkStone = std(0x5c412c, 0x000000, 0, { roughness: 1, flatShading: true });
      for (let i = 0; i < 12; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.3 + rnd() * 0.42);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (!spawnClear(x, z, 4)) continue;
        const h = 0.8 + rnd() * 2.8;
        const rock = new THREE.Mesh(new THREE.ConeGeometry(0.6 + rnd() * 1.6, h, 6), i % 3 ? stone : darkStone);
        rock.position.set(x, h / 2 - 0.2, z);
        rock.rotation.y = rnd() * 6;
        g.add(rock);
        if (h > 1.8) addCollider(x, z, 1.4, 1.4, h);
      }
      // Yıkık kemer
      addBox(12, 2.5, 6, 1.0, 5, 1.0, darkStone);
      addBox(12, 2.5, 12, 1.0, 5, 1.0, darkStone);
      addBox(12, 5.2, 9, 1.2, 0.8, 7.0, stone);
      addCollider(12, 6, 1.0, 1.0, 5);
      addCollider(12, 12, 1.0, 1.0, 5);
      // Kaktüsler
      const cactusMat = std(0x3f6b3a, 0x000000, 0, { roughness: 0.95 });
      for (let i = 0; i < 10; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.35 + rnd() * 0.45);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (!spawnClear(x, z, 3.5)) continue;
        const s = 0.7 + rnd() * 0.6;
        addCyl(x, 1.3 * s, z, 0.18 * s, 0.25 * s, 2.6 * s, cactusMat, 7);
        const arm = addCyl(x + 0.5 * s, 1.6 * s, z, 0.11 * s, 0.13 * s, 1.1 * s, cactusMat, 6);
        arm.rotation.z = 0.65;
      }
      // Kemikler ve çöl molozu
      for (let i = 0; i < 7; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.4 + rnd() * 0.35);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        addBox(x, 0.08, z, 0.7 + rnd() * 0.8, 0.12, 0.16, std(0xd9c9a3, 0x000000, 0, { roughness: 1 }), rnd() * Math.PI);
      }
      const dustGeo = new THREE.BufferGeometry();
      const dustPos = new Float32Array(160 * 3);
      for (let i = 0; i < 160; i++) {
        dustPos[i * 3] = (rnd() - 0.5) * map.radius * 1.8;
        dustPos[i * 3 + 1] = 0.5 + rnd() * 7;
        dustPos[i * 3 + 2] = (rnd() - 0.5) * map.radius * 1.8;
      }
      dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
      const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffd7a3, size: 0.07, transparent: true, opacity: 0.35, depthWrite: false }));
      g.add(dust);
    }

    // Buz haritası: buz duvarları, donmuş göller ve havada süzülen kristaller.
    if (deco === 'ice') {
      const iceWall = std(t.accent, 0x1c6c8a, 0.22, { transparent: true, opacity: 0.5, roughness: 0.12, metalness: 0.25 });
      for (let i = 0; i < 8; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.42 + rnd() * 0.3);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (!spawnClear(x, z, 5)) continue;
        addBox(x, 1.25, z, 4.2, 2.5, 0.7, iceWall, a);
        addCollider(x, z, 3.0, 1.2, 2.5);
      }
      for (let i = 0; i < 7; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.32 + rnd() * 0.38);
        const pond = new THREE.Mesh(new THREE.CircleGeometry(1.6 + rnd() * 1.8, 28), glow(0x8ef0ff, 0.22, { side: THREE.DoubleSide }));
        pond.rotation.x = -Math.PI / 2;
        pond.position.set(Math.cos(a) * r, 0.035, Math.sin(a) * r);
        g.add(pond);
      }
      for (let i = 0; i < 18; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.35 + rnd() * 0.5);
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.22 + rnd() * 0.45, 0), iceWall);
        shard.position.set(Math.cos(a) * r, 3 + rnd() * 6, Math.sin(a) * r);
        shard.scale.y = 1.8;
        shard.userData.spinY = 0.7 + rnd();
        float(shard, 0.25, 0.6 + rnd());
        g.add(shard);
      }
      for (let i = 0; i < 3; i++) {
        const aurora = new THREE.Mesh(new THREE.TorusGeometry(map.radius * (0.55 + i * 0.12), 0.16, 8, 56, Math.PI), glow(i === 1 ? t.accent2 : t.accent, 0.20, { side: THREE.DoubleSide }));
        aurora.position.y = 15 + i * 2.4;
        aurora.rotation.x = 0.35 + i * 0.15;
        aurora.rotation.z = i * 0.6;
        aurora.userData.spinY = 0.04 + i * 0.02;
        g.add(aurora);
      }
    }

    // Uzay haritası: gezegen, asteroitler ve yörünge halkaları.
    if (deco === 'space') {
      const planetMat = std(0x4b3478, 0x7b5cff, 0.25, { roughness: 0.95, fog: false });
      const planet = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 18), planetMat);
      planet.position.set(-map.radius * 1.25, 26, -map.radius * 1.5);
      g.add(planet);
      const planetRing = new THREE.Mesh(new THREE.TorusGeometry(15, 0.35, 8, 64), glow(t.accent, 0.4, { fog: false }));
      planetRing.position.copy(planet.position);
      planetRing.rotation.x = 1.15;
      planetRing.rotation.z = 0.3;
      g.add(planetRing);
      for (let i = 0; i < 28; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.3 + rnd() * 0.62);
        const size = 0.3 + rnd() * 1.25;
        const asteroid = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 0), std(0x6b6270, 0x000000, 0, { roughness: 1, flatShading: true }));
        asteroid.position.set(Math.cos(a) * r, 2 + rnd() * 10, Math.sin(a) * r);
        asteroid.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
        asteroid.userData.spinY = 0.25 + rnd() * 0.5;
        float(asteroid, 0.25 + rnd() * 0.35, 0.4 + rnd() * 0.6);
        g.add(asteroid);
        if (size > 1.1 && asteroid.position.y < 4) addCollider(asteroid.position.x, asteroid.position.z, size * 1.5, size * 1.5, size * 2);
      }
      // Yere yakın asteroitler: uzay arenasında da siper ve doluluk olsun.
      for (let i = 0; i < 14; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.32 + rnd() * 0.45);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (!spawnClear(x, z, 4.5)) continue;
        const size = 0.85 + rnd() * 1.35;
        const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 0), std(0x413a52, 0x000000, 0, { roughness: 1, flatShading: true }));
        rock.position.set(x, size * 0.55, z);
        rock.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
        g.add(rock);
        addCollider(x, z, size * 1.5, size * 1.5, size * 1.5);
        if (i % 3 === 0) {
          const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), glow(t.accent, 0.8));
          crystal.position.set(x, size * 1.35, z);
          crystal.scale.y = 1.8;
          crystal.userData.spinY = 0.8;
          float(crystal, 0.12, 1.2);
          g.add(crystal);
        }
      }
      for (let i = 0; i < 3; i++) {
        const orbit = new THREE.Mesh(new THREE.TorusGeometry(map.radius * (0.32 + i * 0.16), 0.06, 6, 64), glow(i === 1 ? t.accent2 : t.accent, 0.35));
        orbit.position.y = 9 + i * 2.2;
        orbit.rotation.x = Math.PI / 2;
        orbit.userData.spinY = 0.08 + i * 0.04;
        g.add(orbit);
      }
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), glow(t.accent2, 0.9));
      core.position.set(0, 4.4, 0);
      core.userData.spinY = 0.9;
      float(core, 0.22, 1.1);
      g.add(core);
    }

    // Lav haritası: çatlaklar, lav gölleri, obsidyen kuleler ve yükselen közler.
    if (deco === 'lav') {
      const obsidian = std(0x211a1a, 0x000000, 0, { roughness: 0.95, metalness: 0.15, flatShading: true });
      for (let i = 0; i < 10; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.28 + rnd() * 0.5);
        addBox(Math.cos(a) * r, 0.035, Math.sin(a) * r, 2.5 + rnd() * 4, 0.03, 0.14 + rnd() * 0.12, glow(0xff5a1f, 0.7), a + rnd());
      }
      for (let i = 0; i < 7; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.32 + rnd() * 0.38);
        const pool = new THREE.Mesh(new THREE.CircleGeometry(1.3 + rnd() * 1.8, 24), glow(i % 2 ? 0xff3b00 : 0xffa21f, 0.55, { side: THREE.DoubleSide }));
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(Math.cos(a) * r, 0.04, Math.sin(a) * r);
        g.add(pool);
      }
      for (let i = 0; i < 12; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.42 + rnd() * 0.45);
        const h = 3 + rnd() * 7;
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.5 + rnd() * 1.2, h, 5 + (i % 2)), obsidian);
        spire.position.set(Math.cos(a) * r, h / 2 - 0.3, Math.sin(a) * r);
        spire.rotation.y = rnd() * 6;
        g.add(spire);
        addCollider(spire.position.x, spire.position.z, 1.4, 1.4, h);
      }
      const emberGeo = new THREE.BufferGeometry();
      const emberPos = new Float32Array(180 * 3);
      for (let i = 0; i < 180; i++) {
        emberPos[i * 3] = (rnd() - 0.5) * map.radius * 1.7;
        emberPos[i * 3 + 1] = 0.2 + rnd() * 8;
        emberPos[i * 3 + 2] = (rnd() - 0.5) * map.radius * 1.7;
      }
      emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
      const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({ color: 0xff8a2a, size: 0.12, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
      embers.userData.ember = true;
      g.add(embers);
      for (const s of [-1, 1]) {
        const lamp = new THREE.PointLight(0xff5a1f, 18, map.radius * 0.9);
        lamp.position.set(s * map.radius * 0.35, 2.5, s * map.radius * 0.2);
        g.add(lamp);
      }
      // Merkez platformun çevresinde geniş bir lav halkası ve iki lav nehri.
      const moat = new THREE.Mesh(new THREE.TorusGeometry(7.6, 0.42, 8, 72), glow(0xff4a12, 0.7));
      moat.rotation.x = -Math.PI / 2;
      moat.position.y = 0.06;
      g.add(moat);
      for (const z of [16, -16]) {
        addBox(0, 0.04, z, 28, 0.03, 1.8, glow(0xff6a1f, 0.58));
      }
    }

    // Orman haritası: ağaçlar, çalılar, mantarlar, kütükler ve ateş böcekleri.
    if (deco === 'forest') {
      const trunkMat = std(0x5b3a22, 0x000000, 0, { roughness: 1 });
      const leafMat = std(0x2f6b3a, 0x000000, 0, { roughness: 0.95, flatShading: true });
      const leafMat2 = std(0x3f8a46, 0x000000, 0, { roughness: 0.95, flatShading: true });
      const tree = (x, z, s = 1, physical = false) => {
        addCyl(x, 1.3 * s, z, 0.16 * s, 0.28 * s, 2.6 * s, trunkMat, 6);
        for (let k = 0; k < 3; k++) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry((1.55 - k * 0.34) * s, (1.7 - k * 0.18) * s, 7), k === 1 ? leafMat2 : leafMat);
          cone.position.set(x, (2.4 + k * 0.82) * s, z);
          cone.rotation.y = rnd() * 6;
          g.add(cone);
        }
        if (physical) addCollider(x, z, 1.15 * s, 1.15 * s, 3 * s);
      };
      for (let i = 0; i < 30; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.82 + rnd() * 0.16);
        tree(Math.cos(a) * r, Math.sin(a) * r, 0.85 + rnd() * 0.7, false);
      }
      for (let i = 0; i < 14; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.3 + rnd() * 0.4);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (!spawnClear(x, z, 6)) continue;
        tree(x, z, 0.8 + rnd() * 0.55, true);
      }
      for (let i = 0; i < 26; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.3 + rnd() * 0.6);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (!spawnClear(x, z, 4)) continue;
        const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45 + rnd() * 0.65, 0), leafMat);
        bush.position.set(x, 0.35, z);
        bush.scale.y = 0.75;
        g.add(bush);
      }
      for (let i = 0; i < 18; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.3 + rnd() * 0.55);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        addCyl(x, 0.22, z, 0.06, 0.09, 0.44, std(0xf2e6c9, 0x000000, 0, { roughness: 1 }), 6);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), std(i % 3 ? 0xd85b5b : 0xffb04d, 0x000000, 0, { roughness: 0.9 }));
        cap.position.set(x, 0.46, z);
        g.add(cap);
      }
      for (let i = 0; i < 8; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.35 + rnd() * 0.45);
        const log = addCyl(Math.cos(a) * r, 0.24, Math.sin(a) * r, 0.25, 0.32, 2.8, trunkMat, 7);
        log.rotation.z = Math.PI / 2;
        log.rotation.y = rnd() * Math.PI;
      }
      const flyGeo = new THREE.BufferGeometry();
      const flyPos = new Float32Array(90 * 3);
      for (let i = 0; i < 90; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.3 + rnd() * 0.55);
        flyPos[i * 3] = Math.cos(a) * r;
        flyPos[i * 3 + 1] = 1 + rnd() * 5;
        flyPos[i * 3 + 2] = Math.sin(a) * r;
      }
      flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3));
      const fireflies = new THREE.Points(flyGeo, new THREE.PointsMaterial({ color: 0xd8ff9a, size: 0.12, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
      fireflies.userData.bob = 0.18;
      fireflies.userData.bobSpeed = 0.7;
      fireflies.userData.bobPhase = 0;
      fireflies.userData.baseY = 0;
      g.add(fireflies);
    }

    // Şeker haritası: lolipoplar, gumdrops, şeker kamışları ve serpme konfeti.
    if (deco === 'candy') {
      const candyColors = [0xff6b6b, 0xffd166, 0x9b5de5, 0x00bbf9, 0x06d6a0];
      for (let i = 0; i < 18; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.38 + rnd() * 0.5);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (!spawnClear(x, z, 4.5)) continue;
        const s = 0.7 + rnd() * 0.65;
        const color = candyColors[i % candyColors.length];
        addCyl(x, 1.15 * s, z, 0.07 * s, 0.1 * s, 2.3 * s, std(0xfff4df, 0x000000, 0, { roughness: 0.8 }), 6);
        const disc = addCyl(x, 2.55 * s, z, 0.7 * s, 0.7 * s, 0.2 * s, std(color, color, 0.25, { roughness: 0.35 }), 18);
        disc.rotation.z = Math.PI / 2;
        disc.userData.spinY = 0.35 + rnd() * 0.4;
        if (s > 1.0) addCollider(x, z, 0.8, 0.8, 2.6 * s);
      }
      for (let i = 0; i < 14; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.3 + rnd() * 0.45);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (!spawnClear(x, z, 4)) continue;
        const color = candyColors[(i + 2) % candyColors.length];
        const gummy = new THREE.Mesh(new THREE.ConeGeometry(0.55 + rnd() * 0.4, 0.9 + rnd() * 0.5, 8), std(color, color, 0.12, { roughness: 0.45 }));
        gummy.position.set(x, gummy.geometry.parameters.height / 2, z);
        g.add(gummy);
      }
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 6 + i * Math.PI / 3;
        const r = map.radius * (0.6 + rnd() * 0.18);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        const color = candyColors[i % candyColors.length];
        addCyl(x, 1.4, z, 0.16, 0.2, 2.8, std(color, color, 0.18), 8);
        const hook = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.18, 7, 18, Math.PI), std(color, color, 0.18));
        hook.position.set(x + 0.8, 2.8, z);
        hook.rotation.z = Math.PI;
        g.add(hook);
      }
      for (let i = 0; i < 10; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.32 + rnd() * 0.4);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        const color = candyColors[(i + 4) % candyColors.length];
        addCyl(x, 0.65, z, 0.38, 0.38, 0.9, std(0xfff3e2, 0x000000, 0, { roughness: 0.7 }), 10);
        addBox(x, 0.65, z - 0.48, 0.5, 0.35, 0.18, std(color, 0x000000, 0, { roughness: 0.6 }));
        addBox(x, 0.65, z + 0.48, 0.5, 0.35, 0.18, std(color, 0x000000, 0, { roughness: 0.6 }));
      }
      const sprinkleGeo = new THREE.BufferGeometry();
      const sprinklePos = new Float32Array(120 * 3);
      for (let i = 0; i < 120; i++) {
        const a = rnd() * Math.PI * 2;
        const r = map.radius * (0.25 + rnd() * 0.68);
        sprinklePos[i * 3] = Math.cos(a) * r;
        sprinklePos[i * 3 + 1] = 0.07;
        sprinklePos[i * 3 + 2] = Math.sin(a) * r;
      }
      sprinkleGeo.setAttribute('position', new THREE.BufferAttribute(sprinklePos, 3));
      const sprinkles = new THREE.Points(sprinkleGeo, new THREE.PointsMaterial({ color: 0xffe6f2, size: 0.1, transparent: true, opacity: 0.9, depthWrite: false }));
      g.add(sprinkles);
      // Merkezde büyük bir pasta platformu ve kirazlar.
      addCyl(0, 1.12, 0, 3.1, 3.2, 0.24, std(0xffd166, 0xffd166, 0.12, { roughness: 0.5 }), 24);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), std(0xff4d6d, 0xff4d6d, 0.35, { roughness: 0.3 }));
        cherry.position.set(Math.cos(a) * 2.5, 1.38, Math.sin(a) * 2.5);
        g.add(cherry);
      }
    }
  }

  addStars(map, g) {
    const rnd = mulberry32(99);
    const geo = new THREE.BufferGeometry();
    const count = 320;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 60 + rnd() * 80;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 10 + rnd() * 70;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: 0xbfe4ff,
        size: 0.5,
        transparent: true,
        opacity: 0.6,
        sizeAttenuation: true,
        fog: false
      })
    );
    g.add(stars);
  }

  // ------------------------------------------------------------ oyuncular
  setLocalPlayer(id, name, color) {
    this.myId = id;
    if (!this.me) {
      this.me = createCharacter({ color, name });
      this.scene.add(this.me.group);
    } else {
      this.me.setColor(color);
      this.me.setName(name);
    }
    this.me.group.visible = true;
    // Kendi isim etiketimiz kamerayi kapamasin
    this.me.group.traverse((o) => {
      if (o.isSprite) o.visible = false;
    });
    this.local.hp = 100;
    this.local.alive = true;
  }

  setMyColor(color) {
    this.me?.setColor(color);
  }

  // Kamera bir sütunun/engelin içine girmesin: hedefle kamera arasını örnekle.
  cameraSafe(target, desired) {
    const dir = desired.clone().sub(target);
    let best = 1;
    for (let t = 0.18; t <= 1.0001; t += 0.04) {
      const x = target.x + dir.x * t;
      const y = target.y + dir.y * t;
      const z = target.z + dir.z * t;
      if (this.pointBlocked(x, y, z)) {
        best = Math.max(0.22, t - 0.07);
        break;
      }
    }
    const pos = target.clone().addScaledVector(dir, best);
    pos.y = Math.max(pos.y, 1.1);
    return pos;
  }

  pointBlocked(x, y, z) {
    for (const o of this.obstacles) {
      if (Math.abs(x - o.x) < o.w / 2 + 0.35 && Math.abs(z - o.z) < o.d / 2 + 0.35) {
        if (y > o.y + 0.1 && y < o.y + o.h + 0.4) return true;
      }
    }
    return false;
  }

  setSpawn(pos) {
    if (!Array.isArray(pos)) return;
    this.local.pos.set(pos[0], Math.max(0, pos[1] || 0), pos[2]);
    this.local.vel.set(0, 0, 0);
    this.local.grounded = true;
    this.serverPos = [pos[0], pos[1] || 0, pos[2]];
    this.camYaw = Math.atan2(pos[0], pos[2]);
    this.camera.position.set(
      this.local.pos.x + Math.sin(this.camYaw) * 6.2,
      this.local.pos.y + 3.1,
      this.local.pos.z + Math.cos(this.camYaw) * 6.2
    );
  }

  // ------------------------------------------------------------ girdi
  setLook(dx, dy) {
    // Nisan alirken hassasiyet dusuyor (sag tik scope)
    const sens = 0.0055 * (1 - 0.5 * this.aim) * (this.lookScale || 1);
    this.camYaw -= dx * sens;
    const inv = this.invertY ? -1 : 1;
    this.camPitch = clamp(this.camPitch + dy * sens * 0.727 * inv, -0.22, 0.92);
  }

  setAiming(on) {
    this.aimTarget = on ? 1 : 0;
  }

  // Birinci / üçüncü şahıs arasında geçiş.
  setViewMode(mode) {
    this.viewMode = mode === 'first' ? 'first' : 'third';
    if (this.me) this.me.group.visible = this.local.alive && this.viewMode !== 'first';
    return this.viewMode;
  }

  toggleView() {
    return this.setViewMode(this.viewMode === 'first' ? 'third' : 'first');
  }

  getAimDir() {
    const cp = Math.cos(this.camPitch);
    return new THREE.Vector3(
      -Math.sin(this.camYaw) * cp,
      -Math.sin(this.camPitch),
      -Math.cos(this.camYaw) * cp
    ).normalize();
  }

  getMotion() {
    return {
      pos: [this.local.pos.x, this.local.pos.y, this.local.pos.z],
      yaw: this.local.yaw,
      speed: this.local.speed
    };
  }

  // ------------------------------------------------------------ fizik
  updateLocal(dt, input) {
    const L = this.local;
    if (!L.alive) {
      L.vel.set(0, 0, 0);
      L.slide = 0;
      L.jetpack = false;
      return;
    }

    // --- giriş normalizasyonu ---
    let wx = Number(input.wx) || 0;
    let wz = Number(input.wz) || 0;
    let mag = Math.hypot(wx, wz);
    if (mag > 1) {
      wx /= mag;
      wz /= mag;
      mag = 1;
    }
    const jumpHeld = !!input.jump;
    const dashHeld = !!input.dash;
    const dashPressed = !!input.dashPressed || (dashHeld && !this.prevDash);
    this.prevDash = dashHeld;
    const wantCrouch = !!input.crouch;

    L.dashCd = Math.max(0, L.dashCd - dt);
    if (L.grounded) L.coyote = 0.12;
    else L.coyote = Math.max(0, L.coyote - dt);
    if (jumpHeld) this.jumpBuffer = 0.13;
    else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);

    // --- çömelme / kayma ---
    const planar = Math.hypot(L.vel.x, L.vel.z);
    if (wantCrouch && L.grounded && L.slide <= 0 && planar > 7.0 && !L.slidingLock) {
      L.slide = 0.55;
      L.slideDirX = L.vel.x / (planar || 1);
      L.slideDirZ = L.vel.z / (planar || 1);
      L.vel.y = Math.max(L.vel.y, 1.4);
      this.burst(L.pos.x, L.pos.y + 0.1, L.pos.z, 0xcfd8e3, 6, 3);
    }
    L.slidingLock = wantCrouch;
    const sliding = L.slide > 0;
    if (sliding) L.slide = Math.max(0, L.slide - dt);
    L.crouch = sliding || (wantCrouch && L.grounded) ? 1 : 0;
    L.stance += ((L.crouch ? 0.42 : 0) - L.stance) * (1 - Math.exp(-dt * 11));

    const sprinting = !!input.sprint && !L.crouch;
    let maxSpeed = 6.1;
    if (L.crouch) maxSpeed = 3.0;
    else if (sprinting) maxSpeed = 8.9;
    else maxSpeed = 6.1;

    // --- MOMENTUM BOOST: ileri tuşu basılı tutulunca hız artışı ---
    const momentumBoost = input.momentum * 2.5; // 0.0 - 2.0 arası boost
    let newMaxSpeed = L.crouch ? 3.0 : L.sliding ? 6.5 : !L.grounded ? 6.1 : 6.1 + momentumBoost;
    // 7 · sıvı içinde yavaşlama (su %45, lav %65 yavaşlatır).
    const liq = this.liquidAt(L.pos.x, L.pos.z);
    if (liq && liq.kind !== 'stone') newMaxSpeed *= liq.kind === 'lava' ? 0.35 : 0.55;
    if (newMaxSpeed !== maxSpeed) {
      maxSpeed = newMaxSpeed;
    }

    // --- yatay hareket: ivme + sürtünme ---
    const accel = L.grounded ? (L.crouch ? 10 : 15) : 7.2;
    if (sliding) {
      const slideSpeed = 6.5 + 6.5 * (L.slide / 0.55);
      L.vel.x = L.slideDirX * slideSpeed;
      L.vel.z = L.slideDirZ * slideSpeed;
    } else {
      const rate = 1 - Math.exp(-dt * accel);
      L.vel.x += (wx * maxSpeed - L.vel.x) * rate;
      L.vel.z += (wz * maxSpeed - L.vel.z) * rate;
      if (mag < 0.02) {
        const fric = Math.exp(-dt * (L.grounded ? 9 : 1.4));
        L.vel.x *= fric;
        L.vel.z *= fric;
      }
    }

    // --- dash: basılı tutmakla değil, basışla tetiklenir + bekleme süresi ---
    if (dashPressed && L.dashCd <= 0 && !sliding && L.alive) {
      L.dashTimer = 0.2;
      L.dashCd = 0.95;
    }
    const dashing = L.dashTimer > 0;
    if (dashing) L.dashTimer = Math.max(0, L.dashTimer - dt);
    L.dashing = dashing;
    if (dashing) {
      let dx = wx;
      let dz = wz;
      if (Math.hypot(dx, dz) < 0.05) {
        dx = -Math.sin(this.camYaw);
        dz = -Math.cos(this.camYaw);
      }
      const dMag = Math.hypot(dx, dz) || 1;
      const dashSpeed = maxSpeed + 9.5;
      L.vel.x = (dx / dMag) * dashSpeed;
      L.vel.z = (dz / dMag) * dashSpeed;
      if (L.grounded && Math.random() < 0.5) {
        this.burst(L.pos.x, L.pos.y + 0.15, L.pos.z, 0x8fd8ff, 2, 2.4);
      }
    }

    // --- jetpack: sınırlı yakıt, yerde dolar ---
    const wantJet = !!input.jetpack && !L.grounded && !dashing;
    L.jetpack = wantJet && L.jetpackFuel > 0.015;
    if (L.jetpack) {
      L.jetpackFuel = Math.max(0, L.jetpackFuel - dt / 2.4);
      L.vel.y = Math.min(L.vel.y + Math.abs(this.gravity) * 2.5 * dt, 10.5);
      L.grounded = false;
      if (Math.random() < 0.35) {
        this.burst(
          L.pos.x - Math.sin(L.yaw) * 0.15,
          L.pos.y + 0.55,
          L.pos.z - Math.cos(L.yaw) * 0.15,
          0xffb35c, 1, 1.8
        );
      }
    } else if (L.grounded) {
      L.jetpackFuel = Math.min(1, L.jetpackFuel + dt * 2.4);
    }

    // --- zıplama: coyote time + tampon + değişken yükseklik ---
    if (this.jumpBuffer > 0 && L.coyote > 0 && !sliding) {
      L.vel.y = 9.6;
      L.grounded = false;
      L.coyote = 0;
      this.jumpBuffer = 0;
      L.landDip = Math.min(L.landDip, 0.04);
      const spark = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true, opacity: 0.85, depthWrite: false })
      );
      spark.position.copy(L.pos);
      this.scene.add(spark);
      this.fx.push({
        mesh: spark,
        ownGeo: true,
        life: 0.28,
        maxLife: 0.28,
        vel: new THREE.Vector3(0, 1.5, 0),
        grow: (t) => 1.4 + t * 2
      });
      this.burst(L.pos.x, L.pos.y + 0.06, L.pos.z, 0xdfe8f2, 4, 2.4);
    }

    // --- yerçekimi: yükselirken yumuşak, düşerken çevik ---
    let gMul = 1;
    if (L.vel.y > 0) gMul = jumpHeld ? 1 : 2.3;
    else gMul = 1.28;
    L.vel.y += this.gravity * gMul * dt;
    L.vel.y = Math.max(-58, L.vel.y);

    const wasGrounded = L.grounded;
    const vyBeforeLand = L.vel.y;

    L.pos.x += L.vel.x * dt;
    L.pos.z += L.vel.z * dt;
    this.collideHorizontal();

    const prevY = L.pos.y;
    L.pos.y += L.vel.y * dt;
    this.collideVertical(prevY);

    // --- iniş tepkisi ---
    if (!wasGrounded && L.grounded) {
      const impact = clamp(-vyBeforeLand / 26, 0, 1);
      if (impact > 0.12) {
        L.landDip = Math.min(0.55, (L.landDip || 0) + impact * 0.55);
        if (impact > 0.45) {
          this.shake = Math.max(this.shake, impact * 0.16);
          this.burst(L.pos.x, L.pos.y + 0.08, L.pos.z, 0xc9d4e0, Math.round(3 + impact * 6), 2.6);
        }
      }
    }
    L.landDip = Math.max(0, (L.landDip || 0) - dt * 1.9);

    L.speed = Math.hypot(L.vel.x, L.vel.z);

    // --- yön: dururken kameraya, koşarken harekete; nişanda gövde hedefe döner ---
    const moving = L.speed > 0.6;
    const aimYaw = this.camYaw + Math.PI;
    // Son gidilen yönü hatırla: durunca karakter ileriye değil oraya bakar.
    if (moving) L.lastMoveYaw = Math.atan2(L.vel.x, L.vel.z);
    const moveYaw = L.lastMoveYaw == null ? aimYaw : L.lastMoveYaw;
    const targetYaw = facingYaw({
      moveYaw,
      aimYaw,
      aim: this.aim,
      firing: this.fireTimer > 0,
      moving,
      lastYaw: moveYaw
    });
    const prevYaw = L.yaw;
    L.yaw = lerpAngle(L.yaw, targetYaw, 1 - Math.exp(-dt * (moving ? 14 : 9)));
    L.yawRate = angleDelta(prevYaw, L.yaw) / Math.max(dt, 1e-4);
    L.strafe = moving ? strafeLean(L.vel.x, L.vel.z, L.yaw) : 0;

    // istemci sunucudan cok uzaksa duzelt
    const s = this.serverPos;
    if (s) {
      const d = Math.hypot(s[0] - L.pos.x, s[2] - L.pos.z);
      if (d > 4) {
        L.pos.set(s[0], s[1], s[2]);
        L.vel.set(0, 0, 0);
      }
    }
  }

  // Horizontal collision - slide along walls + küçük basamakları tırman
  collideHorizontal() {
    const L = this.local;
    L.hitWall = false;
    const r = 0.42;
    const headY = L.pos.y + 1.75;
    for (const o of this.obstacles) {
      const top = o.y + o.h;
      if (headY < o.y || L.pos.y > top - 0.25) continue;
      const dx = L.pos.x - o.x;
      const dz = L.pos.z - o.z;
      const ox = o.w / 2 + r - Math.abs(dx);
      const oz = o.d / 2 + r - Math.abs(dz);
      if (ox <= 0 || oz <= 0) continue;

      // Basamak tırmanma: alçak bir engelin üstüne çıkılabiliyorsa itmek
      // yerine ayağı yukarı taşı (0.56 m'ye kadar).
      const stepUp = top - L.pos.y;
      if (L.grounded && L.vel.y <= 0.4 && stepUp > 0.02 && stepUp <= 0.56) {
        L.pos.y = top + 0.015;
        L.vel.y = Math.max(0, L.vel.y);
        continue;
      }

      if (ox < oz) L.pos.x += Math.sign(dx || 1) * ox;
      else L.pos.z += Math.sign(dz || 1) * oz;
      L.hitWall = true;
    }
    const dist = Math.hypot(L.pos.x, L.pos.z);
    const lim = this.radius - 1.1;
    if (dist > lim) {
      L.pos.x = (L.pos.x / dist) * lim;
      L.pos.z = (L.pos.z / dist) * lim;
    }
  }

// Vertical collision - ground & ceiling detection with more tolerance
  collideVertical(prevY) {
    const L = this.local;
    const r = 0.36;
    const head = 1.65;
    let groundY = this.groundHeightAt(L.pos.x, L.pos.z);

    for (const o of this.obstacles) {
      if (Math.abs(L.pos.x - o.x) > o.w / 2 + r) continue;
      if (Math.abs(L.pos.z - o.z) > o.d / 2 + r) continue;
      const top = o.y + o.h;

      // Ustune inme
      if (L.vel.y <= 0 && prevY >= top - 0.08 && L.pos.y <= top + 0.02) {
        groundY = Math.max(groundY, top);
      }

      // Kafayi tavana vurma
      if (L.vel.y > 0 && prevY + head <= o.y + 0.02 && L.pos.y + head >= o.y) {
        L.pos.y = o.y - head;
        L.vel.y = 0;
      }
    }

    if (L.pos.y <= groundY) {
      L.pos.y = groundY;
      L.vel.y = 0;
      L.grounded = true;
    } else {
      L.grounded = false;
    }
  }

  // ------------------------------------------------------------ çizim
  update(dt, { state, input } = {}) {
    this.time += dt;

    if (input) {
      this.local.building = !!state?.players?.find((p) => p.id === this.myId)?.building;
    }

    this.updateLocal(dt, input || { wx: 0, wz: 0, jump: false });

    this.updateDebris(dt);

    for (const p of this.portalMeshes.values()) {
      p.ring.rotation.z += dt * 0.9;
      p.inner.rotation.z -= dt * 0.5;
    }
    // yerel karakter
    if (this.me) {
      const L = this.local;
      this.me.group.position.copy(L.pos);
      this.me.group.rotation.y = L.yaw;
      this.me.group.visible = L.alive && this.viewMode !== 'first';
      const moving = L.speed > 0.7;
      if (this.fireTimer > 0) this.fireTimer = Math.max(0, this.fireTimer - dt);
      this.me.update(dt, {
        speed: L.speed,
        grounded: L.grounded,
        vy: L.vel.y,
        moving,
        aimYaw: L.yaw,
        building: L.building,
        dashing: !!L.dashing,
        jetpack: !!L.jetpack,
        digging: !!this.local.digging,
        firing: this.fireTimer > 0,
        hp: L.hp,
        alive: L.alive,
        crouch: L.crouch,
        sliding: L.slide > 0,
        aiming: this.aim,
        aimPitch: this.camPitch,
        aimOffset: angleDelta(L.yaw, this.camYaw + Math.PI),
        strafe: L.strafe,
        turnRate: L.yawRate,
        camera: this.camera
      });
    }

    this.applyState(dt, state);

    // kamera
    const L = this.local;
    // yürüyüş salınımı: sadece yerde ve hareketliyken
    const stride = L.grounded ? Math.min(1, L.speed / 7) : 0;
    this.bobTime += dt * (2.4 + L.speed * 0.85) * (stride > 0.05 ? 1 : 0.15);
    const bobY = Math.sin(this.bobTime * 2) * 0.035 * stride;
    const bobX = Math.cos(this.bobTime) * 0.028 * stride;
    this.aim += (this.aimTarget - this.aim) * (1 - Math.exp(-dt * 12));
    this.cameraKick *= Math.exp(-dt * 11);
    const speedFov = clamp((L.speed - 6.1) * 1.4, 0, 5.5) + (L.dashing ? 3.5 : 0);
    let fov;

    if (this.viewMode === 'first') {
      // FPV: göz hizasından doğrudan nişan yönüne bak.
      const eye = this.tmp.set(
        L.pos.x,
        L.pos.y + 1.62 - (L.stance || 0) * 0.55 + bobY * 0.6 - (L.landDip || 0) * 0.25 + this.cameraKick * 0.04,
        L.pos.z
      );
      this.camera.position.lerp(eye, 1 - Math.exp(-dt * 30));
      if (!Number.isFinite(this.camera.position.x)) this.camera.position.copy(eye);
      if (this.shake > 0.001) {
        this.shake *= Math.pow(0.02, dt);
        this.camera.position.x += (Math.random() - 0.5) * this.shake * 0.6;
        this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.6;
      }
      const dir = this.getAimDir();
      this.camera.lookAt(
        this.camera.position.x + dir.x * 10,
        this.camera.position.y + dir.y * 10,
        this.camera.position.z + dir.z * 10
      );
      fov = (this.baseFov || 62) + 12 - (this.aim > 0.001 ? 18 * this.aim : 0) + speedFov * 0.5 * (1 - this.aim);
    } else {
      const target = this.tmp.set(L.pos.x, L.pos.y + 1.5 - L.stance + bobY - (L.landDip || 0) * 0.6, L.pos.z);
      target.y += this.cameraKick * 0.045;
      // Nisanda kamera omuza kayar, karakter nisangahi kapatmaz
      const aimRightX = Math.cos(this.camYaw);
      const aimRightZ = -Math.sin(this.camYaw);
      target.x += aimRightX * (0.75 * this.aim + bobX);
      target.z += aimRightZ * (0.75 * this.aim + bobX);
      target.y += 0.12 * this.aim;
      const dist = 7.4 - 1.4 * this.aim;
      const cp = Math.cos(this.camPitch);
      const desired = new THREE.Vector3(
        target.x + Math.sin(this.camYaw) * cp * dist,
        target.y + Math.sin(this.camPitch) * dist + 0.55 + this.cameraKick * 0.08,
        target.z + Math.cos(this.camYaw) * cp * dist
      );
      const safe = this.cameraSafe(target, desired);
      const k = 1 - Math.exp(-dt * 12);
      this.camera.position.lerp(safe, k);
      if (!Number.isFinite(this.camera.position.x)) this.camera.position.copy(safe);

      if (this.shake > 0.001) {
        this.shake *= Math.pow(0.02, dt);
        this.camera.position.x += (Math.random() - 0.5) * this.shake;
        this.camera.position.y += (Math.random() - 0.5) * this.shake;
        this.camera.position.z += (Math.random() - 0.5) * this.shake;
      }

      this.camera.lookAt(target.x, target.y + 0.1 * (1 - this.aim), target.z);
      fov = (this.baseFov || 62) - (this.aim > 0.001 ? 26 * this.aim : 0) + speedFov * (1 - this.aim);
    }

    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }

    // hafif kamera eğimi: yana koşarken yatma, inişte öne çökme
    const rollTarget = clamp(-L.strafe * 0.055 - (L.landDip || 0) * 0.1, -0.1, 0.1);
    this.camRoll += (rollTarget - this.camRoll) * (1 - Math.exp(-dt * 9));
    this.camera.rotateZ(this.camRoll);

    // sahne dekoru animasyonu
    if (this.mapGroup) {
      this.mapGroup.traverse((o) => {
        if (o.userData.spin) o.rotation.z += o.userData.spin * dt;
        if (o.userData.spinY) o.rotation.y += o.userData.spinY * dt;
        if (o.userData.bob) {
          o.position.y = o.userData.baseY + Math.sin(this.time * o.userData.bobSpeed + o.userData.bobPhase) * o.userData.bob;
        }
        if (o.userData.ember) {
          const pos = o.geometry.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            let y = pos.getY(i) + dt * (0.8 + ((i * 37) % 100) / 70);
            if (y > 10) y = 0.2;
            pos.setY(i, y);
          }
          pos.needsUpdate = true;
        }
        if (o.userData.snow) {
          o.rotation.y += dt * 0.02;
          const pos = o.geometry.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            let y = pos.getY(i) - dt * 0.9;
            if (y < 0) y = 22;
            pos.setY(i, y);
          }
          pos.needsUpdate = true;
        }
      });
    }

    // küpler
    for (const [, mesh] of this.cubeMeshes) {
      if (!mesh.visible) continue;
      // Polished rotation on all axes with individual timing
      mesh.rotation.y += dt * (1.1 + Math.sin(this.time * 0.5 + mesh.userData.id * 0.3) * 0.3);
      mesh.rotation.x = 0.2 + Math.sin(this.time * 0.7 + mesh.userData.phase) * 0.15;
      mesh.rotation.z = Math.cos(this.time * 0.4 + mesh.userData.id * 0.3) * 0.05;
      // Eased float with reduced oscillation
      const floatPhase = this.time * 0.8 + mesh.userData.floatPhase;
      mesh.position.y = mesh.userData.baseY + Math.sin(floatPhase) * 0.015 * (0.5 + Math.cos(this.time * 0.2) * 0.1);
      // Subtle pulse scale
      const scalePulse = 0.95 + Math.sin(this.time * 1.6 + mesh.userData.id) * 0.02;
      mesh.scale.setScalar(scalePulse);
      // Anime-category glow pulse
      if (mesh.userData.category === 'anime') {
        mesh.material.emissiveIntensity = 0.3 + Math.sin(this.time * 2 + mesh.userData.id) * 0.1;
      }
    }

    // Movement dust particles when running on ground
    if (L.grounded && L.speed > 3.6 && dt > 0.014 && (L.slide > 0 || L.speed > 4.6)) {
      const dustCount = Math.min(4, Math.floor((L.speed - 3) / 2));
      for (let d = 0; d < dustCount; d++) {
        const dustGeo = new THREE.BoxGeometry(0.1, 0.02, 0.1);
        const dustMat = new THREE.MeshBasicMaterial({
          color: 0x999999,
          transparent: true,
          opacity: 0.6 + Math.random() * 0.3,
          depthWrite: false
        });
        const dust = new THREE.Mesh(dustGeo, dustMat);
        dust.position.copy(L.pos);
        dust.position.y = Math.max(0.1, L.pos.y - 0.2);
        // Ayakların arkasına, hareket yönünün tersine düşsün.
        const dir = Math.atan2(L.vel.x, L.vel.z);
        const back = 0.22 + Math.random() * 0.22;
        dust.position.x -= Math.sin(dir) * back + (Math.random() - 0.5) * 0.18;
        dust.position.z -= Math.cos(dir) * back + (Math.random() - 0.5) * 0.18;
        dust.rotation.z = dir + (Math.random() - 0.5) * 0.3;
        dust.scale.setScalar(0.5 + Math.random() * 0.3);
        this.scene.add(dust);
        this.fx.push({
          mesh: dust,
          ownGeo: true,
          life: 0.4 + Math.random() * 0.2,
          maxLife: 0.6,
          vel: new THREE.Vector3((Math.random() - 0.5) * 0.5, Math.random() * 0.2, (Math.random() - 0.5) * 0.5),
          spin: (Math.random() - 0.5) * 3
        });
      }
    }

    // fx
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.life -= dt;
      if (f.life <= 0) {
        f.mesh.parent?.remove(f.mesh);
        if (f.mesh.geometry && f.ownGeo) f.mesh.geometry.dispose();
        f.mesh.material?.dispose?.();
        this.fx.splice(i, 1);
        continue;
      }
      const t = 1 - f.life / f.maxLife;
      f.mesh.position.addScaledVector(f.vel, dt);
      f.vel.y += (f.gravity || 0) * dt;
      if (f.grow) f.mesh.scale.setScalar(f.grow(t));
      if (f.mesh.material) f.mesh.material.opacity = Math.max(0, 1 - t) * (f.opacity ?? 1);
      if (f.spin) f.mesh.rotation.z += f.spin * dt;
    }


    // mermi ışıması
    for (const [, pr] of this.projectiles) {
      // Yönü state'ten gelir; yalnızca ışıma nabzı uygula.
      pr.mesh.children.forEach((child, i) => {
        if (child.isLight) child.intensity = 3 + Math.sin(this.clock.elapsedTime * 22 + i) * 1.4;
      });
    }

    // yoldaşlar
    for (const [, c] of this.companions) {
      if (!c.mesh.visible) continue;
      c.mesh.rotation.y += dt * 0.28;
      if (c.ring) c.ring.rotation.z += dt * 1.4;
    }

    this.renderer.render(this.scene, this.camera);
  }

  applyState(dt, state) {
    if (!state) return;
    const players = state.players || [];

    // uzak oyuncular
    const seen = new Set();
    const seenPets = new Set();
    for (const p of players) {
      if (p.id === this.myId) {
        this.local.hp = p.hp;
        this.local.alive = p.alive;
        this.serverPos = p.pos;
        if (this.me) {
          const active = p.items[p.active];
          const held = active && active.behavior !== 'companion' ? active : null;
          if (this.lastItemId !== (held?.id || null)) {
            this.lastItemId = held?.id || null;
            this.me.setItem(held);
          }
        }
        this.syncPets(p, dt, seenPets);
        continue;
      }
      seen.add(p.id);
      let r = this.remotes.get(p.id);
      if (!r) {
        const ch = createCharacter({ color: p.color, name: p.name });
        this.scene.add(ch.group);
        ch.group.position.set(p.pos[0], p.pos[1], p.pos[2]);
        r = { char: ch, target: new THREE.Vector3(), itemId: undefined, speed: 0, yaw: p.yaw || 0, hp: p.hp, alive: p.alive };
        this.remotes.set(p.id, r);
      }
      r.target.set(p.pos[0], p.pos[1], p.pos[2]);
      const k = 1 - Math.exp(-dt * 13);
      r.char.group.position.lerp(r.target, k);
      r.speed += (p.speed - r.speed) * Math.min(1, dt * 8);
      r.yaw = lerpAngle(r.yaw, p.yaw || 0, 1 - Math.exp(-dt * 10));
      r.char.group.rotation.y = r.yaw;
      const active = p.items[p.active];
      const held = active && active.behavior !== 'companion' ? active : null;
      const itemId = held?.id || null;
      if (r.itemId !== itemId) {
        r.itemId = itemId;
        r.char.setItem(held);
      }
      r.char.group.visible = p.alive;
      r.char.update(dt, {
        speed: r.speed,
        grounded: p.pos[1] < 0.15,
        vy: 0,
        moving: r.speed > 0.7,
        aimYaw: r.yaw,
        hp: p.hp,
        alive: p.alive,
        building: !!p.building,
        camera: this.camera
      });

      // yoldaşlar
      this.syncPets(p, dt, seenPets);
    }

    // Artık gelmeyen hayvanları sahneden kaldır
    for (const key of [...this.companions.keys()]) {
      if (!seenPets.has(key)) {
        const old = this.companions.get(key);
        if (old) {
          this.scene.remove(old.mesh);
          disposeModel(old.mesh);
          this.companions.delete(key);
        }
      }
    }

    for (const [id, r] of this.remotes) {
      if (!seen.has(id)) {
        this.scene.remove(r.char.group);
        r.char.dispose();
        this.remotes.delete(id);
        if (this.companions.has(id)) {
          this.scene.remove(this.companions.get(id).mesh);
          this.companions.delete(id);
        }
      }
    }

    // mermiler
    const projSeen = new Set();
    for (const pr of state.projectiles || []) {
      projSeen.add(pr.id);
      let entry = this.projectiles.get(pr.id);
      if (!entry) {
        const mesh = makeProjectile(pr.kind, pr.color, pr.ammo, pr.size, pr.shape);
        mesh.position.set(pr.pos[0], pr.pos[1], pr.pos[2]);
        this.scene.add(mesh);
        entry = { mesh };
        this.projectiles.set(pr.id, entry);
      }
      entry.mesh.position.lerp(this.tmp.set(pr.pos[0], pr.pos[1], pr.pos[2]), 0.55);
      // Mermiyi gidiş yönüne çevir (uçuş yönünde uzun görünsün).
      if (Array.isArray(pr.vel)) {
        const [vx, vy, vz] = pr.vel;
        if (Math.abs(vx) + Math.abs(vy) + Math.abs(vz) > 0.01) {
          entry.mesh.lookAt(pr.pos[0] + vx, pr.pos[1] + vy, pr.pos[2] + vz);
        }
      }
    }
    for (const [id, entry] of this.projectiles) {
      if (!projSeen.has(id)) {
        this.scene.remove(entry.mesh);
        if (entry.mesh.isGroup) disposeModel(entry.mesh);
        else {
          entry.mesh.geometry?.dispose?.();
          entry.mesh.material?.dispose?.();
        }
        this.projectiles.delete(id);
      }
    }
  }

  // V2.2 · sunucudan gelen canlı dünya (sıvı, yangın, hayvan, portal).
  setSim(msg) {
    if (!msg) return;
    if (Array.isArray(msg.liquids)) {
      const seen = new Set();
      for (const c of msg.liquids) {
        const k = c.i + ',' + c.j;
        seen.add(k);
        let m = this.liquidMeshes.get(k);
        if (!m) {
          const geo = new THREE.PlaneGeometry(4.9, 4.9);
          m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
            color: 0x2f9bff, transparent: true, opacity: 0.7, roughness: 0.15,
            metalness: 0.1, depthWrite: false
          }));
          m.rotation.x = -Math.PI / 2;
          m.position.set(c.i * 5, 0.06, c.j * 5);
          this.scene.add(m);
          this.liquidMeshes.set(k, m);
        }
        const stone = c.kind === 'stone';
        m.material.color.setHex(stone ? 0x6b7280 : c.kind === 'lava' ? 0xff5a1f : 0x2f9bff);
        m.material.emissive?.setHex(stone ? 0x000000 : c.kind === 'lava' ? 0x8a1c00 : 0x062a50);
        m.material.opacity = stone ? 0.95 : 0.55 + Math.min(4, c.level) * 0.055;
        m.position.y = stone ? 0.04 : 0.06;
        m.userData.liquid = { kind: c.kind, level: c.level };
      }
      for (const [k, m] of this.liquidMeshes) {
        if (seen.has(k)) continue;
        m.parent?.remove(m);
        m.geometry.dispose();
        m.material.dispose();
        this.liquidMeshes.delete(k);
      }
    }
    if (Array.isArray(msg.portals)) {
      const seen = new Set();
      for (const p of msg.portals) {
        seen.add(p.id);
        let e = this.portalMeshes.get(p.id);
        if (!e) {
          const group = new THREE.Group();
          const color = p.linked ? 0xb06bff : 0x8b95a8;
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(1.15, 0.12, 8, 28),
            new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 })
          );
          ring.position.y = 1.5;
          const inner = new THREE.Mesh(
            new THREE.CircleGeometry(1.02, 24),
            new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
          );
          inner.position.y = 1.5;
          group.add(ring, inner);
          group.position.set(p.x, 0, p.z);
          this.scene.add(group);
          e = { group, ring, inner, linked: false };
          this.portalMeshes.set(p.id, e);
        }
        if (e.linked !== p.linked) {
          e.linked = p.linked;
          const color = p.linked ? 0xb06bff : 0x8b95a8;
          e.ring.material.color.setHex(color);
          e.inner.material.color.setHex(color);
        }
      }
      for (const [id, e] of this.portalMeshes) {
        if (seen.has(id)) continue;
        e.group.parent?.remove(e.group);
        e.group.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
        this.portalMeshes.delete(id);
      }
    }
  }

  liquidAt(x, z) {
    const i = Math.round(x / 5);
    const j = Math.round(z / 5);
    return this.liquidMeshes.get(i + ',' + j)?.userData?.liquid || null;
  }

  // Birden çok evcil hayvan: her pet ayrı anahtarla çizilir (en fazla 4).
  syncPets(p, dt, seen) {
    const pets = p.pets || (p.companion ? [p.companion] : []);
    pets.forEach((pet, i) => {
      const key = p.id + ':pet' + i;
      seen.add(key);
      this.syncCompanion(key, pet, dt);
    });
  }

  // Yoldas/cin gorunumu (yerel oyuncu dahil)
  syncCompanion(id, data, dt) {
    if (!data) {
      const old = this.companions.get(id);
      if (old) {
        this.scene.remove(old.mesh);
        this.companions.delete(id);
      }
      return;
    }
    let c = this.companions.get(id);
    // Bilinen model yoksa etiketten prosedürel model kurulur (her metin gerçek olur).
    const modelName = data.model && COMPANION_MODELS.has(data.model) ? data.model : (data.label || '');
    if (c && c.modelName !== modelName) {
      this.scene.remove(c.mesh);
      disposeModel(c.mesh);
      this.companions.delete(id);
      c = null;
    }
    if (!c) {
      c = makeCompanion(data.color, data.glow, modelName, data.label, data.input, data.combo, data.parts);
      c.modelName = modelName;
      this.scene.add(c.mesh);
      this.companions.set(id, c);
    }
    // Sürü LOD'u (özellik 4): 90 m ötesi çizilmez, 24 m ötesi 8 Hz güncellenir.
    const dist = Math.hypot(data.x - this.local.pos.x, data.z - this.local.pos.z);
    if (dist > 90) { c.mesh.visible = false; return; }
    c.mesh.visible = true;
    if (dist > 24) {
      c.lodAcc = (c.lodAcc || 0) + dt;
      if (c.lodAcc < 0.12) return;
      c.lodAcc = 0;
    }
    // Yerdeki yoldaşlar oyuncunun ayağının hizasında durur; havadakiler süzülür.
    const bob = c.grounded ? Math.sin(performance.now() * 0.004 + c.phase) * 0.045 : 0;
    const y = c.grounded ? Math.max(0.02, data.y - 1.88) + bob : data.y;
    c.mesh.position.lerp(this.tmp.set(data.x, y, data.z), Math.min(1, dt * 14));
  }

  // ------------------------------------------------------------ efektler
  boom(x, y, z, radius = 3, color = 0xffb347) {
    const geo = new THREE.SphereGeometry(1, 16, 12);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(radius * 0.25);
    this.scene.add(mesh);
    this.fx.push({
      mesh,
      ownGeo: true,
      life: 0.45,
      maxLife: 0.45,
      vel: new THREE.Vector3(0, 1.2, 0),
      grow: (t) => radius * (0.25 + t * 1.05),
      opacity: 0.9
    });

    for (let i = 0; i < 14; i++) {
      const g2 = new THREE.BoxGeometry(0.14, 0.14, 0.14);
      const m2 = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
      const part = new THREE.Mesh(g2, m2);
      part.position.set(x, y, z);
      this.scene.add(part);
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5).normalize();
      this.fx.push({
        mesh: part,
        ownGeo: true,
        life: 0.6 + Math.random() * 0.4,
        maxLife: 1,
        vel: dir.multiplyScalar(radius * 2.2),
        gravity: -12,
        spin: 4
      });
    }

    const d = Math.hypot(this.local.pos.x - x, this.local.pos.z - z);
    this.shake = Math.max(this.shake, clamp(1 - d / (radius * 4), 0, 1) * 0.55);
  }

  // Ates aninda karakterin kolu/tepmesi icin kisa darbe
  firePulse() {
    this.fireTimer = 0.22;
    this.cameraKick = 1;
    this.shake = Math.max(this.shake, 0.035);
    this.me?.flash?.();
  }

  burst(x, y, z, color = 0xffcf5c, count = 8, power = 4) {
    for (let i = 0; i < count; i++) {
      const geo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, depthWrite: false });
      const part = new THREE.Mesh(geo, mat);
      part.position.set(x, y, z);
      this.scene.add(part);
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.2, Math.random() - 0.5).normalize();
      this.fx.push({
        mesh: part,
        ownGeo: true,
        life: 0.45 + Math.random() * 0.3,
        maxLife: 0.7,
        vel: dir.multiplyScalar(power * (0.6 + Math.random())),
        gravity: -14,
        spin: 6
      });
    }
  }

  ring(x, y, z, color = 0x6ee7a8, radius = 1.6) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 0.32, 32),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.fx.push({
      mesh,
      ownGeo: true,
      life: 0.6,
      maxLife: 0.6,
      vel: new THREE.Vector3(0, 0.4, 0),
      grow: (t) => 1 + t * radius * 1.6,
      opacity: 0.9
    });
  }

  muzzleFlash(x, y, z, color = 0xffcf5c) {
    this.burst(x, y, z, color, 3, 2.2);
  }

  meleeSwing(x, y, z, color = 0x35d0ff) {
    const geo = new THREE.TorusGeometry(1.1, 0.06, 6, 20, Math.PI * 0.9);
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    mesh.position.set(x, y, z);
    mesh.rotation.set(0, Math.random() * Math.PI, 0.6);
    this.scene.add(mesh);
    this.fx.push({
      mesh,
      ownGeo: true,
      life: 0.22,
      maxLife: 0.22,
      vel: new THREE.Vector3(0, 0, 0),
      grow: (t) => 1 + t * 0.4,
      opacity: 0.85
    });
  }

  hideCube(id, byMe = false) {
    const mesh = this.cubeMeshes.get(id);
    if (!mesh || !mesh.visible) return;
    mesh.visible = false;
    if (byMe) this.burst(mesh.position.x, mesh.position.y, mesh.position.z, 0xffcf5c, 10, 5);
  }

  showCube(id) {
    const mesh = this.cubeMeshes.get(id);
    if (mesh) mesh.visible = true;
  }

  // Ölen oyuncunun çantasından yere dökülen küpler
  addCubes(list) {
    if (!Array.isArray(list) || !this.mapGroup) return;
    const geo = new THREE.BoxGeometry(0.15, 0.15, 0.15);
    for (const c of list) {
      if (!c || this.cubeMeshes.has(c.id)) continue;
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({
          color: 0xffcf5c,
          emissive: 0xffa000,
          emissiveIntensity: 0.9,
          roughness: 0.3,
          metalness: 0.5
        })
      );
      mesh.position.set(c.x, 0.62, c.z);
      mesh.userData.baseY = 0.62;
      mesh.userData.id = c.id;
      mesh.userData.floatPhase = Math.random() * Math.PI * 2;
      this.mapGroup.add(mesh);
      this.cubeMeshes.set(c.id, mesh);
      this.cubes.push({ id: c.id, x: c.x, z: c.z, amount: c.amount });
      this.burst(c.x, 0.8, c.z, 0xffcf5c, 8, 3);
    }
  }

  // Battle Royale güvenli alan halkası
  setZone(x, z, r) {
    if (!this.zoneRing) {
      const geo = new THREE.RingGeometry(0.985, 1, 128);
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff4d6d,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      this.zoneRing = new THREE.Mesh(geo, mat);
      this.zoneRing.rotation.x = -Math.PI / 2;
      this.scene.add(this.zoneRing);
    }
    this.zoneRing.visible = true;
    this.zoneRing.position.set(x, 0.08, z);
    this.zoneRing.scale.setScalar(Math.max(2, r));
    this.zoneRing.material.opacity = 0.38 + Math.sin(this.time * 2) * 0.14;
  }

  hideZone() {
    if (this.zoneRing) this.zoneRing.visible = false;
  }

  // Eski tek-nokta kazma sistemi kaldırıldı: zemin artık 3 katmanlı küp ızgarası.

  nearestCube(pos) {
    let best = null;
    let bestD = 4;
    for (const c of this.cubes) {
      const mesh = this.cubeMeshes.get(c.id);
      if (!mesh || !mesh.visible) continue;
      const d = Math.hypot(c.x - pos.x, c.z - pos.z);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }
}

function makeCompanion(color = 0xffb347, glow = 0xff6a00, modelName = '', label = '', input = '', combo = [], parts = null) {
  const mesh = new THREE.Group();
  if (modelName) {
    const known = COMPANION_MODELS.has(modelName);
    const baseScale = COMPANION_SCALE[modelName] || 0.55;
    const text = String(input || label || '').toLowerCase();
    let modScale = 1;
    if (/\b(dev|devasa|giant|mega|buyuk|huge|colossal)\b/.test(text)) modScale *= 1.5;
    if (/\b(mini|kucuk|small|tiny)\b/.test(text)) modScale *= 0.6;
    if (Array.isArray(combo) && combo.includes('giant')) modScale *= 1.5;
    if (Array.isArray(combo) && combo.includes('mini')) modScale *= 0.6;
    // Dev yoldaş bile ekranı kaplamasın: nihai ölçek üst sınırı.
    const scale = Math.min(baseScale * modScale, 1.5);
    const body = Array.isArray(parts) && parts.length
      ? buildVoxelModel(parts, { glow, scale: 1, center: true })
      : (known
        ? buildVoxelModel(modelName, { glow, scale, center: true })
        : buildProceduralModel(label || modelName, { glow, scale: 0.5 * modScale, center: true, palette: [color, glow] }));
    // Sunucudan gelen parçalar metre cinsinden olabilir; yoldaşın dünya
    // boyutunu hedef yüksekliğe normalize et (dev trex ekranı kaplamasın).
    const TARGET_HEIGHT = { trex: 3.2, dragon: 3.8, lion: 1.5, wolf: 1.2, robot: 2.2, tank: 2.2, genie: 2.2, hero: 1.8, luffy: 1.8, zoro: 1.8, naruto: 1.8, goku: 1.9 };
    const desired = (TARGET_HEIGHT[modelName] || 1.6) * (modScale > 1 ? 1.35 : modScale < 1 ? 0.65 : 1);
    body.updateMatrixWorld(true);
    const rawBox = new THREE.Box3().setFromObject(body);
    const rawHeight = Math.max(0.01, rawBox.max.y - rawBox.min.y);
    body.scale.multiplyScalar(desired / rawHeight);
    // buz/ateş gibi sıfatlar renk tonu olarak uygulanır.
    const ice = /\b(buz|buzlu|ice|icy|frost|donmus)\b/.test(text) || (Array.isArray(combo) && combo.some((m) => m === 'frostbite' || m === 'ice'));
    if (ice) {
      body.traverse((o) => {
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            if (m.color) m.color.lerp(new THREE.Color(0x7fd8ff), 0.55);
            if (m.emissive) m.emissive.lerp(new THREE.Color(0x35d0ff), 0.25);
          }
        }
      });
    }
    body.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(body);
    const height = Math.max(0.1, box.max.y - box.min.y);
    const grounded = GROUNDED_COMPANIONS.has(modelName);
    // Merkezlenmiş modelin en alt noktasını tam y=0'a oturt. height/2 yerine
    // gerçek bbox kullanmak, voxel bölünmesinden kaynaklanan kaymalarda bile
    // modelin yere gömülmesini/ havada kalmasını engeller.
    if (grounded) body.position.y += -box.min.y + 0.02;
    mesh.add(body);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(Math.max(0.42, height * 0.3), 0.035, 6, 28),
      new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.65 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = grounded ? 0.02 : -0.75;
    mesh.add(ring);
    return { mesh, phase: Math.random() * 6, ring, grounded };
  }
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.3 });
  const glowMat = new THREE.MeshStandardMaterial({ color: glow, emissive: glow, emissiveIntensity: 1.4, roughness: 0.3 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.5, 0.62), bodyMat);
  mesh.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.46), bodyMat);
  head.position.set(0, 0.36, 0.1);
  mesh.add(head);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.04), glowMat);
    eye.position.set(s * 0.13, 0.4, 0.34);
    mesh.add(eye);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.34), glowMat);
    wing.position.set(s * 0.52, 0.14, -0.05);
    wing.rotation.z = s * 0.35;
    mesh.add(wing);
  }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.5), glowMat);
  tail.position.set(0, -0.1, -0.45);
  mesh.add(tail);
  mesh.scale.setScalar(0.9);
  return { mesh, phase: Math.random() * 6 };
}

function makeProjectile(kind, color, ammo = null, size = 1, shape = null) {
  const s = clamp(Number(size) || 1, 0.45, 2.4);
  const form = shape || kind || 'bullet';
  // Aslan atan silah: mermi gercekten aslan (voxel model, kucuk olcek)
  if (ammo) {
    const AMMO_MODEL = { lion: 'lion', tiger: 'lion', cat: 'lion', wolf: 'wolf', dog: 'wolf', dragon: 'dragon', trex: 'trex', fish: 'trex', tank: 'tank' };
    const name = AMMO_MODEL[ammo] || 'lion';
    const group = new THREE.Group();
    group.add(buildVoxelModel(name, { glow: color, scale: 0.3 * s, center: true }));
    group.add(new THREE.PointLight(color, 5, 6));
    return group;
  }
  const group = new THREE.Group();
  const glowMat = (opacity = 0.5) => new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending
  });
  if (form === 'rocket') {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09 * s, 0.13 * s, 0.75 * s, 10),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.8, roughness: 0.3 })
    );
    body.rotation.x = Math.PI / 2;
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.13 * s, 0.26 * s, 10),
      new THREE.MeshStandardMaterial({ color: 0xfff2c4, emissive: color, emissiveIntensity: 2.4 })
    );
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 0.5 * s;
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.28 * s, 12, 10), glowMat(0.35));
    halo.position.z = -0.3 * s;
    group.add(body, tip, halo);
  } else if (form === 'bolt') {
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.2 * s, 12, 10),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 3, roughness: 0.2 })
    );
    core.scale.z = 2.1;
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.36 * s, 12, 10), glowMat(0.32));
    halo.scale.z = 2.1;
    group.add(core, halo);
  } else if (form === 'orb') {
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.24 * s, 14, 10),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.4, roughness: 0.2 })
    );
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.42 * s, 12, 10), glowMat(0.3));
    group.add(core, halo);
  } else if (form === 'warp') {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.3 * s, 0.07 * s, 8, 18),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.8, roughness: 0.2 })
    );
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.38 * s, 0.14 * s, 8, 18), glowMat(0.28));
    group.add(ring, halo);
  } else if (form === 'companion') {
    group.add(new THREE.Mesh(new THREE.SphereGeometry(0.2 * s, 10, 8), glowMat(0.9)));
  } else if (form === 'pellet') {
    const pellet = new THREE.Mesh(
      new THREE.BoxGeometry(0.09 * s, 0.09 * s, 0.34 * s),
      new THREE.MeshBasicMaterial({ color })
    );
    group.add(pellet);
  } else {
    // kurşun / uzun menzilli tüfek: parlak, uzun iz bırakan mermi
    const len = (form === 'long' ? 1.8 : 1.15) * s;
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.15 * s, 0.15 * s, len),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.2, roughness: 0.25 })
    );
    const halo = new THREE.Mesh(
      new THREE.BoxGeometry(0.32 * s, 0.32 * s, len * 1.15),
      glowMat(0.28)
    );
    group.add(core, halo);
  }
  group.add(new THREE.PointLight(color, ammo ? 5 : 4, 5 * s));
  return group;
}

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
