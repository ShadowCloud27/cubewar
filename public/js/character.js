import * as THREE from 'three';
import { buildVoxelModel } from './models.js';
import { buildProceduralModel } from './procmodel.js';
import { stepInterval, turnLean } from './motion.js';

// Voxel kütüphanesindeki elde taşınabilir modeller.
// Refakatçi olarak kullanılır, ele alınmaz.
const HELD_MODELS = new Set([
  'sword', 'axe', 'spear', 'staff', 'bow', 'pistol', 'shotgun',
  'minigun', 'bazooka', 'bomb', 'portalgun', 'pickaxe', 'shield', 'jetpack', 'gun'
]);

// Ses efektleri için ses yöneticisi
class SoundManager {
  constructor() {
    this.context = null;
    this.masterVolume = 0.5;
    this.sounds = new Map();
    this.init();
  }

  init() {
    // Web Audio API başlat - tarayıcı otomatiğiyle
    try {
      this.context = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      console.warn('Web Audio API desteklenmiyor');
    }
  }

  load(url, name) {
    if (!this.context) return;
    fetch(url)
      .then(response => response.arrayBuffer())
      .then(buffer => this.context.decodeAudioData(buffer))
      .then(audioBuffer => {
        this.sounds.set(name, audioBuffer);
      })
      .catch(() => {
        // Ses dosyası yoksa/bozuksa oyun sessiz devam eder (konsol kirletilmez)
      });
  }

  play(name, options = {}) {
    if (!this.context || !this.sounds.has(name)) return;
    
    const buffer = this.sounds.get(name);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    
    const gainNode = this.context.createGain();
    gainNode.gain.value = options.volume !== undefined ? options.volume * this.masterVolume : this.masterVolume;
    
    source.connect(gainNode);
    gainNode.connect(this.context.destination);
    source.start(0);
  }

  setVolume(volume) {
    this.masterVolume = Math.max(0, Math.min(1, volume));
  }
}

// Yay-sönümleme tabanlı prosedürel animasyon: uzuvlar hedef açıya fizikle oturur.
class Spring {
  constructor(value = 0, stiffness = 150, damping = 16, mass = 1) {
    this.value = value;
    this.target = value;
    this.vel = 0;
    this.k = stiffness / mass;
    this.d = damping / Math.sqrt(Math.max(mass, 1));
    this.restitution = 0.1;
  }

  update(dt) {
    const steps = Math.min(4, Math.ceil(dt / 0.016));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const a = (this.target - this.value) * this.k - this.vel * this.d;
      this.vel += a * h;
      // Bouncy restitution for natural motion
      this.vel *= (1 - this.restitution);
      this.value += this.vel * h;
    }
    return this.value;
  }
}

// Hafif titreme efekti için tremor sınıfı
class Tremor {
  constructor() {
    this.intensity = 0;
    this.decay = 0;
    this.timer = 0;
  }

  start(intensity = 1, duration = 0.3) {
    this.intensity = intensity;
    this.decay = intensity / duration;
    this.timer = duration;
  }

  update(dt) {
    if (this.timer > 0) {
      this.timer -= dt;
      this.intensity -= this.decay * dt;
      this.intensity = Math.max(0, this.intensity);
      return this.intensity;
    }
    return 0;
  }
}

// Ses efekti tanımları
const SOUNDS = {
  footstep: {
    url: 'footstep.wav',
    volume: 0.3
  },
  shoot: {
    url: 'shoot.wav',
    volume: 0.7
  },
  reload: {
    url: 'reload.wav',
    volume: 0.8
  },
  hurt: {
    url: 'hurt.wav',
    volume: 0.6
  }
};

// Ana karakter sınıfı
export function createCharacter({ 
  color = '#35d0ff', 
  accent = '#ff4d8d', 
  name = 'Oyuncu', 
  team = null 
} = {}) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const skin = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.55,
    metalness: 0.12,
    emissive: new THREE.Color(color).multiplyScalar(0.16)
  });
  const joint = new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.8, metalness: 0.1 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 1.1,
    roughness: 0.4,
    metalness: 0.2,
    transparent: true,
    opacity: 0.95
  });

  // --- gövde: göğüs / bel / kalça ayrı bloklar, konik siluet ---
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.48, 0.33), skin);
  torso.position.y = 1.36;
  body.add(torso);

  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 0.37), skin);
  chestPlate.position.y = 1.6;
  body.add(chestPlate);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.04), glowMat);
  chest.position.set(0, 1.52, 0.2);
  body.add(chest);

  // omuz askıları / koşum
  for (const side of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.06), joint);
    strap.position.set(side * 0.17, 1.45, 0.18);
    strap.rotation.z = side * 0.16;
    body.add(strap);
  }

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 0.36), joint);
  belt.position.y = 1.11;
  body.add(belt);

  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.32), joint);
  hips.position.y = 1.0;
  body.add(hips);

  // boyun + sırt çantası (jetpack iticileri)
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.18), joint);
  neck.position.y = 1.74;
  body.add(neck);

  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.16), joint);
  backpack.position.set(0, 1.42, -0.23);
  body.add(backpack);
  const packLights = [];
  for (const side of [-1, 1]) {
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), glowMat);
    light.position.set(side * 0.12, 1.55, -0.32);
    body.add(light);
    packLights.push(light);
  }

  // jetpack alevleri (yalnızca itki sırasında görünür)
  const flames = [];
  for (const side of [-1, 1]) {
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.1, 0.42, 8),
      new THREE.MeshBasicMaterial({ color: 0xffb35c, transparent: true, opacity: 0.85, depthWrite: false })
    );
    flame.rotation.x = Math.PI;
    flame.position.set(side * 0.13, 1.02, -0.26);
    flame.visible = false;
    body.add(flame);
    flames.push(flame);
  }

  // --- kafa: kask + vizör + kulaklık ---
  const head = new THREE.Group();
  head.position.y = 1.9;
  body.add(head);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.46, 0.46), skin);
  head.add(skull);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.03), glowMat);
  visor.position.set(0, 0.02, 0.235);
  head.add(visor);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.48), skin);
  cap.position.y = 0.27;
  head.add(cap);
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.06), joint);
  brow.position.set(0, 0.15, 0.23);
  head.add(brow);
  const antenna = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.035), joint);
  antenna.position.set(0.14, 0.3, -0.16);
  head.add(antenna);
  const antennaTip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), glowMat);
  antennaTip.position.set(0.14, 0.37, -0.16);
  head.add(antennaTip);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.14), joint);
    ear.position.set(side * 0.27, 0.02, 0);
    head.add(ear);
  }

  // --- kollar: omuz → dirsek → eldiven ---
  const arms = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.41, 1.61, 0);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.3), joint);
    pad.position.y = 0.02;
    pivot.add(pad);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.32, 0.23), skin);
    upper.position.y = -0.18;
    pivot.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.32;
    const fore = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.28, 0.2), skin);
    fore.position.y = -0.13;
    elbow.add(fore);
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.17, 0.24), joint);
    glove.position.y = -0.3;
    elbow.add(glove);
    pivot.add(elbow);
    body.add(pivot);
    arms.push({
      pivot,
      elbow,
      side,
      spring: new Spring(0, 190, 22),
      elbowSpring: new Spring(0, 210, 24)
    });
  }
  const rightArm = arms[1];

  // eller (silah tutamağı sağ dirseğe bağlı)
  const hand = new THREE.Group();
  hand.position.y = -0.34;
  rightArm.elbow.add(hand);

  // --- bacaklar: kalça → diz → ayak ---
  const legs = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.16, 1.0, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.27), skin);
    thigh.position.y = -0.2;
    pivot.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -0.4;
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.1, 0.14), joint);
    pad.position.set(0, 0, 0.07);
    knee.add(pad);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.38, 0.25), skin);
    shin.position.y = -0.2;
    knee.add(shin);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.16, 0.38), joint);
    foot.position.set(0, -0.45, 0.06);
    knee.add(foot);
    pivot.add(knee);
    body.add(pivot);
    legs.push({
      pivot,
      knee,
      side,
      spring: new Spring(0, 220, 24),
      kneeSpring: new Spring(0, 240, 26)
    });
  }

  // temas gölgesi (yumuşak kenarlı)
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.58, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  // isim etiketi
  const label = makeLabel(name);
  group.add(label);

  // can barı
  const hpGroup = new THREE.Group();
  hpGroup.position.y = 2.34;
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 0.1),
    new THREE.MeshBasicMaterial({ color: 0x0a1020, transparent: true, opacity: 0.8, depthTest: false })
  );
  const hpFillGeo = new THREE.PlaneGeometry(1, 0.1);
  hpFillGeo.translate(0.5, 0, 0);
  const hpFill = new THREE.Mesh(
    hpFillGeo,
    new THREE.MeshBasicMaterial({ color: 0x6ee7a8, transparent: true, opacity: 0.95, depthTest: false })
  );
  hpFill.position.set(-0.5, 0, 0.001);
  hpGroup.add(hpBg, hpFill);
  hpGroup.visible = false;
  group.add(hpGroup);

  let heldItem = null;
  let heldBehavior = null;
  let pendingBuildMesh = null;
  const soundManager = new SoundManager();

  // Ses yükle (demo modda - gerçek dosyalar deploy'da yüklenir)
  soundManager.load('/footstep.wav', 'footstep');
  soundManager.load('/shoot.wav', 'shoot');
  soundManager.load('/hurt.wav', 'hurt');

  function disposeObject(obj) {
    obj.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (o.material.map) o.material.map.dispose();
        o.material.dispose?.();
      }
    });
  }

  function setItem(spec) {
    if (heldItem) {
      hand.remove(heldItem);
      disposeObject(heldItem);
      heldItem = null;
    }
    heldBehavior = spec ? spec.behavior || null : null;
    if (!spec) return;
    heldItem = buildWeapon(spec);
    hand.add(heldItem);
  }

  function buildWeapon(spec) {
    const g = new THREE.Group();
    const c1 = new THREE.Color(spec.color || spec.palette?.[0] || '#9aa7b8');
    const c2 = new THREE.Color(spec.glow || spec.palette?.[1] || '#35d0ff');
    const m1 = new THREE.MeshStandardMaterial({ color: c1, roughness: 0.45, metalness: 0.55 });
    const m2 = new THREE.MeshStandardMaterial({
      color: c2,
      emissive: c2,
      emissiveIntensity: 1.3,
      roughness: 0.3,
      metalness: 0.3
    });
    const behavior = spec.behavior || 'projectile';
    const cat = spec.category;
    // CubeMind serbest metin: tanınmayan isteklerde metinden gerçek model üret.
    let voxel = null;
    if (spec.procedural) {
      voxel = buildProceduralModel(spec.procedural, {
        glow: c2.getHex(),
        scale: 0.5,
        palette: [c1.getHex(), c2.getHex()]
      });
    } else if (spec.model && HELD_MODELS.has(spec.model)) {
      voxel = buildVoxelModel(spec.model, { glow: c2.getHex(), scale: 0.64 });
    } else if (spec.model || spec.label) {
      voxel = buildProceduralModel(spec.label || spec.input || spec.model, {
        glow: c2.getHex(),
        scale: 0.5,
        palette: [c1.getHex(), c2.getHex()]
      });
    }

    if (voxel) {
      g.add(voxel);
      if (behavior === 'melee') g.rotation.x = -0.12;
      if (behavior === 'defense') g.rotation.x = 0.3;
    } else if (behavior === 'throwable') {
      // inci / firlatma topu
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), m2);
      orb.position.z = 0.12;
      g.add(orb);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 6, 18), m1);
      ring.position.z = 0.12;
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
    } else if (behavior === 'defense') {
      // kalkan
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.07, 18), m1);
      disc.rotation.x = Math.PI / 2;
      disc.position.z = 0.2;
      g.add(disc);
      const boss = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), m2);
      boss.position.z = 0.26;
      g.add(boss);
    } else if (behavior === 'melee') {
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.07), m1);
      grip.position.y = -0.05;
      g.add(grip);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.12), m2);
      blade.position.y = 0.4;
      blade.rotation.z = 0.06;
      g.add(blade);
      g.rotation.x = -0.15;
    } else if (behavior === 'support') {
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), m2);
      g.add(cube);
      const cross1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.02), m1);
      cross1.position.z = 0.13;
      const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.02), m1);
      cross2.position.z = 0.13;
      g.add(cross1, cross2);
    } else if (cat === 'energy') {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.62, 10), m1);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.z = 0.16;
      g.add(barrel);
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 6, 14), m2);
        ring.position.z = 0.02 + i * 0.16;
        g.add(ring);
      }
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.09), m1);
      grip.position.set(0, -0.14, -0.02);
      g.add(grip);
    } else if (cat === 'explosive' || cat === 'super') {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.8, 12), m1);
      tube.rotation.x = Math.PI / 2;
      tube.position.z = 0.18;
      g.add(tube);
      const muzzle = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.03, 6, 14), m2);
      muzzle.position.z = 0.58;
      g.add(muzzle);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.1), m1);
      grip.position.set(0, -0.16, 0);
      g.add(grip);
      const sight = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.12), m2);
      sight.position.set(0, 0.14, 0.05);
      g.add(sight);
    } else if (cat === 'genie') {
      // Aladdin'in sihirli lambasi
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), m1);
      body.scale.set(1.25, 0.72, 0.9);
      body.position.z = 0.16;
      g.add(body);
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.07, 0.34, 8), m1);
      spout.rotation.z = Math.PI / 2 - 0.5;
      spout.position.set(0.3, 0.12, 0.16);
      g.add(spout);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.024, 6, 14), m1);
      handle.rotation.y = Math.PI / 2;
      handle.position.set(-0.22, 0.02, 0.16);
      g.add(handle);
      const lid = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.12, 8), m2);
      lid.position.set(0, 0.24, 0.16);
      g.add(lid);
    } else if (cat === 'vehicle') {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.95, 12), m1);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.z = 0.25;
      g.add(barrel);
      const brake = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 6, 14), m2);
      brake.position.z = 0.72;
      g.add(brake);
    } else {
      // tüfek - standart füze modeli
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.62), m1);
      receiver.position.z = 0.16;
      g.add(receiver);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.6, 8), m1);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.z = 0.72;
      g.add(barrel);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.12), m2);
      mag.position.set(0, -0.16, 0.18);
      g.add(mag);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.22), m1);
      stock.position.set(0, -0.02, -0.2);
      g.add(stock);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.3), m2);
      rail.position.set(0, 0.09, 0.3);
      g.add(rail);
    }

    // inşa parıltısı
    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 8, 8),
      new THREE.MeshBasicMaterial({ color: c2, transparent: true, opacity: 0 })
    );
    glint.position.z = 0.7;
    glint.name = 'muzzle';
    g.add(glint);

    g.scale.setScalar(0.95);
    g.position.set(0, -0.02, 0.1);
    return g;
  }

  let flashTime = 0;

  function flash() {
    flashTime = 0.09;
    state.recoil.vel += 2.4;
    // Shoot sound
    soundManager.play('shoot', { volume: 0.7 });
  }

  const state = {
    phase: 0,
    clock: 0,
    squash: new Spring(0, 260, 18),
    lean: new Spring(0, 120, 14),
    leanSide: new Spring(0, 170, 16),
    bob: 0,
    wasGrounded: true,
    lastVy: 0,
    hurt: 0,
    lastHp: 100,
    recoil: new Spring(0, 300, 16),
    breath: 0,
    aimBlend: 0,
    death: 0,
    stepTimer: 0,
    swing: 0,
    lastFiring: false
  };

  function update(dt, opts) {
    const {
      speed = 0,
      grounded = true,
      vy = 0,
      moving = false,
      building = false,
      dashing = false,
      jetpack = false,
      digging = false,
      firing = false,
      hp = 100,
      camera = null,
      alive = true,
      crouch = false,
      sliding = false,
      aiming = 0,
      aimPitch = 0,
      aimOffset = 0,
      strafe = 0,
      turnRate = 0
    } = opts || {};

    state.clock += dt * 0.9; // slight frame rate compensation
    const run = Math.min(1.2, speed / 7.0);
    const air = !grounded;
    // Optimized phase: reduced computation when not moving
    const phaseFactor = moving ? (air ? 11.0 : 10.6) : (air ? 0.3 : 0.2);
    state.phase += dt * phaseFactor;
    // Breath only when moving
    if (moving) state.breath += dt * 2.6; else state.breath += dt * 1.4;

    // Tepme yayı: ateş ve hasar aynı kanalı besler
    state.recoil.target = 0;
    const recoil = state.recoil.update(dt);

    if (hp < state.lastHp - 0.5) {
      state.recoil.vel += 3.0;
      state.hurt = Math.min(1, state.hurt + 0.6);
    }
    state.lastHp = hp;
    state.hurt = Math.max(0, state.hurt - dt * 2.4);

    // --- iniş: hız tabanlı squash, yükselişte toparlan ---
    if (grounded && !state.wasGrounded) {
      const impact = clamp(-state.lastVy / 22, 0, 1.3);
      if (impact > 0.08) state.squash.vel = Math.max(state.squash.vel, impact * 5.2);
    }
    state.wasGrounded = grounded;
    state.lastVy = vy;
    state.squash.target = 0;
    const squash = state.squash.update(dt);

    // --- nişan alma karışımı: silah hazır / tam nişan / koşu ---
    // El boşken kol aşağıda; silah eldeyken omuz ~90° kalkar ve namlu karşıya bakar.
    const hasGun = !!heldItem;
    const isMelee = heldBehavior === 'melee';
    const aimWant = digging ? 0.75 : firing || aiming > 0.3 ? 1 : isMelee ? 0.22 : hasGun ? 0.5 : moving && speed > 3 ? 0.08 : 0.16;
    state.aimBlend += (aimWant - state.aimBlend) * (1 - Math.exp(-dt * 8));
    const aim = state.aimBlend;
    const pitch = clamp(aimPitch, -0.9, 0.9);

    // Kılıç savurma zamanlayıcısı: vuruşta 0 → 1 ilerler (0.3 sn), bitince hazır poza döner.
    if (firing && !state.lastFiring && isMelee) state.swing = 1;
    state.lastFiring = firing;
    if (state.swing > 0) state.swing = Math.max(0, state.swing - dt / 0.3);
    const swingP = 1 - state.swing;

    // --- bacaklar: adım döngüsü + diz kırılması ---
    for (const leg of legs) {
      const ph = state.phase + (leg.side > 0 ? 0 : Math.PI);
      let hip;
      let kneeBend;
      if (sliding) {
        hip = leg.side > 0 ? -0.85 : 0.35;
        kneeBend = leg.side > 0 ? 1.15 : 0.5;
      } else if (jetpack) {
        hip = 0.28 + Math.sin(state.phase * 18 + leg.side) * 0.04;
        kneeBend = 0.85;
      } else if (air) {
        hip = vy > 0 ? -0.5 + leg.side * 0.06 : 0.22 + leg.side * 0.05;
        kneeBend = vy > 0 ? 1.0 : 0.4;
      } else if (crouch) {
        hip = 0.85;
        kneeBend = 1.5;
      } else if (moving) {
        hip = Math.sin(ph) * (0.5 + run * 0.36);
        // diz sadece bacağı ileri taşırken kırılır (yerden kaldırma)
        kneeBend = Math.max(0, Math.sin(ph - 1.1)) * (0.65 + run * 0.6);
      } else {
        hip = Math.sin(state.breath * 1.1 + leg.side) * 0.015;
        kneeBend = 0.05;
      }
      leg.spring.target = hip;
      leg.kneeSpring.target = kneeBend;
      leg.pivot.rotation.x = leg.spring.update(dt);
      leg.knee.rotation.x = leg.kneeSpring.update(dt);
      leg.pivot.rotation.z = leg.side * (0.055 + (crouch ? 0.09 : 0) + run * 0.03);
    }

    // --- kollar: karşı salınım, nişanda ileri, kazmada savurma ---
    for (const arm of arms) {
      const ph = state.phase + (arm.side > 0 ? Math.PI : 0);
      let shoulder;
      let elbow;
      if (digging) {
        shoulder = -0.75 + Math.sin(state.phase * 8 + (arm.side > 0 ? 0 : Math.PI)) * 0.8;
        elbow = 0.45 + Math.max(0, Math.sin(state.phase * 8)) * 0.35;
      } else if (jetpack) {
        shoulder = -1.45 + Math.sin(state.phase * 20 + arm.side) * 0.05;
        elbow = 0.55;
      } else if (dashing) {
        shoulder = 0.7;
        elbow = 0.35;
      } else if (arm.side > 0) {
        // Sağ kol. Silah: omuz ~90° kalkar, dirsek hafif bükülür; namlu yönü
        // aşağıda heldItem tarafından telafi edilir, böylece her zaman karşıya bakar.
        // Kılıç: hazır pozda uç yukarıda, vuruşta yukarıdan aşağı savrulur.
        const raise = Math.max(aim, firing ? 0.8 : 0);
        const idleSwing = hasGun ? (isMelee ? 0.12 : 0.25) : 1;
        if (isMelee) {
          const ease = swingP < 0.34
            ? Math.pow(swingP / 0.34, 0.55)
            : 1 - Math.pow((swingP - 0.34) / 0.66, 1.5);
          shoulder = lerp(-0.55, 1.95, ease) + Math.sin(ph) * 0.18 * run * (1 - ease) * idleSwing;
          elbow = lerp(0.75, 0.12, ease);
        } else if (hasGun) {
          // 90° kalkık omuz: tabanca/tüfek göğüs hizasında ileri uzanır.
          const aimed = -1.3 + pitch * 0.9;
          shoulder = lerp(-0.92, aimed, raise) + recoil * 0.22 + Math.sin(ph) * 0.1 * run * idleSwing;
          elbow = lerp(0.42, 0.18, raise) + recoil * 0.08;
        } else {
          shoulder = -0.12 + Math.sin(ph) * 0.3 * run * (1 - raise) + recoil * 0.3;
          elbow = 0.38 + Math.max(0, Math.sin(ph)) * 0.16 * (1 - raise);
        }
      } else if (hasGun || aim > 0.4) {
        // sol kol: silahta namlunun altını destekler, kılıçta gövdeye yakın durur
        if (isMelee) {
          shoulder = -0.5 + Math.sin(ph) * 0.35 * run;
          elbow = 0.6;
        } else {
          const support = Math.max(aim, 0.7);
          shoulder = lerp(-0.85, -1.2, support) + pitch * 0.5 * support;
          elbow = lerp(1.05, 0.95, support);
        }
      } else {
        shoulder = Math.sin(ph) * 0.55 * run - 0.06;
        elbow = 0.22 + Math.abs(Math.sin(ph)) * 0.22 * run;
      }
      if (building && !digging) {
        shoulder = -1.2 + Math.sin(state.phase * 1.6 + arm.side) * 0.06;
        elbow = 0.5;
      }
      if (crouch && !digging) {
        shoulder += 0.35;
        elbow += 0.3;
      }
      arm.spring.target = shoulder;
      arm.elbowSpring.target = elbow;
      arm.pivot.rotation.x = arm.spring.update(dt);
      arm.elbow.rotation.x = arm.elbowSpring.update(dt);
      arm.pivot.rotation.z = arm.side * (0.085 + (crouch ? 0.05 : 0) + Math.sin(state.phase * 2.2) * 0.02 * run);
      // Y ekseninde doğal kol salınımı: koşarken kollar gövdeyle çapraz açılır.
      const armSwing = Math.sin(ph) * run * (1 - aim) * (air ? 0.4 : 1) * (hasGun ? 0.35 : 1);
      arm.pivot.rotation.y = armSwing * (arm.side > 0 ? 0.16 : 0.34);
    }

    // Namlu yönü: kolun toplam dönüşünü silahta telafi et. Böylece silah hangi
    // pozda olursa olsun ucu karşıya bakar; tepme hafifçe yukarı kırar.
    if (heldItem) {
      if (heldBehavior === 'melee' || heldBehavior === 'defense') {
        heldItem.rotation.x = 0;
      } else {
        const ra = arms[1];
        heldItem.rotation.x = pitch * 0.9 + recoil * 0.45 - (ra.pivot.rotation.x + ra.elbow.rotation.x);
      }
    }

    // --- gövde: eğilme, squash, nefes, ölüm devrilmesi ---
    if (dashing) state.lean.target = 0.4;
    else if (digging) state.lean.target = 0.26;
    else if (jetpack) state.lean.target = -0.06;
    else if (sliding) state.lean.target = 0.5;
    else state.lean.target = grounded ? Math.min(0.2, speed * 0.02) : 0.08;
    const lean = state.lean.update(dt);

    state.bob += dt * (4 + run * 8) * (moving ? 1 : 0.4);
    const bobY = grounded ? Math.abs(Math.sin(state.bob)) * 0.05 * run : 0;
    const sway = moving || !grounded ? 0 : Math.sin(state.breath * 0.9) * 0.02;

    state.death += ((alive ? 0 : 1) - state.death) * (1 - Math.exp(-dt * (alive ? 8 : 4)));
    const squashFactor = squash * 0.3;
    const breathe = moving || !grounded ? 0 : Math.sin(state.breath * 1.7) * 0.01;
    // havadayken hafif esneme (yukarı çıkarken ince-uzun, düşerken toparlak)
    const stretch = air ? clamp(Math.abs(vy) / 55, 0, 0.14) : 0;
    body.scale.set(
      1 + squashFactor + breathe - stretch * 0.45,
      1 - squashFactor * 1.5 + breathe * 0.6 + stretch * 0.7,
      1 + squashFactor + breathe - stretch * 0.45
    );
    body.position.y = bobY - Math.max(0, squash) * 0.12 - crouch * 0.1 + state.death * 0.15;
    // Yan koşarken ve dönerken gövde o yöne yatar; ağırlık hissi verir.
    state.leanSide.target = clamp(strafe * 0.12 + turnLean(turnRate), -0.2, 0.2);
    const sideLean = state.leanSide.update(dt);
    body.rotation.z = sway + sideLean + state.death * 1.35;
    body.rotation.x = lean - recoil * 0.14 + state.death * 0.2;
    // koşarken gövde kalça salınımına ters bükülür; dururken ağırlık kayar
    body.rotation.y = Math.sin(state.phase) * 0.075 * run + (isMelee ? Math.sin(Math.min(1, swingP) * Math.PI) * 0.3 : 0);
    body.position.x = Math.sin(state.breath * 0.7) * (moving ? 0.005 : 0.018);

    // --- kafa: nişan yüksekliğini takip eder, gövde dönerken hedefe bakar ---
    head.rotation.x = -pitch * 0.45 * aim + recoil * 0.08 + (jetpack ? -0.12 : 0) + (crouch ? 0.16 : 0);
    const headLook = moving ? 0 : Math.sin(state.breath * 0.7) * 0.18;
    head.rotation.y = headLook + clamp(aimOffset, -0.9, 0.9) * 0.55 * aim - Math.sin(state.phase) * 0.055 * run;
    head.rotation.z += -body.rotation.z * 0.25;
    head.rotation.z = Math.sin(state.clock * 9) * state.hurt * 0.14;
    torso.rotation.x = -recoil * 0.05;

    // --- jetpack alevleri ---
    for (const flame of flames) {
      flame.visible = jetpack && alive;
      if (flame.visible) {
        const flick = 0.75 + Math.random() * 0.6;
        flame.scale.set(0.85 + Math.random() * 0.3, flick, 0.85 + Math.random() * 0.3);
        flame.material.opacity = 0.6 + Math.random() * 0.35;
      }
    }
    for (const light of packLights) light.material.emissiveIntensity = jetpack ? 1.8 : 0.9;

    // vizör nabzı
    glowMat.emissiveIntensity = 0.95 + Math.sin(state.clock * 3.1) * 0.22 + (firing ? 0.6 : 0);

    // --- can barı / etiket ---
    const showHp = hp < 99.5 && alive;
    hpGroup.visible = showHp;
    if (showHp) {
      hpFill.scale.x = Math.max(0.001, hp / 100);
      hpFill.material.color.setHex(hp > 55 ? 0x6ee7a8 : hp > 25 ? 0xffcf5c : 0xff4d6d);
      if (camera) hpGroup.quaternion.copy(camera.quaternion);
      hpGroup.position.y = 2.32;
    }

    // --- adım sesi ---
    state.stepTimer -= dt;
    if (grounded && moving && speed > 2.4 && state.stepTimer <= 0) {
      soundManager.play('footstep', { volume: 0.28 });
      state.stepTimer = stepInterval(speed);
    }

    // --- namlu ışığı ---
    if (heldItem) {
      const muzzle = heldItem.getObjectByName('muzzle');
      if (muzzle) {
        if (flashTime > 0) {
          flashTime -= dt;
          muzzle.material.opacity = 0.95;
          muzzle.scale.setScalar(2.6);
        } else {
          muzzle.material.opacity = 0;
          muzzle.scale.setScalar(1);
        }
      }
      heldItem.position.z = 0.1 + recoil * 0.12;
    }

    // --- gölge: yükseldikçe küçülür ve solar ---
    const altitude = Math.max(0, group.position.y);
    shadow.position.y = -altitude + 0.03;
    shadow.scale.setScalar(clamp(1 - altitude * 0.06, 0.45, 1));
    shadow.material.opacity = (grounded ? 0.3 : 0.16) * clamp(1 - altitude * 0.25, 0, 1);

    label.position.y = 2.42;
  }

  function setColor(hex) {
    skin.color.set(hex);
    skin.emissive.set(hex);
    skin.emissive.multiplyScalar(0.16);
  }

  function setAccent(hex) {
    glowMat.color.set(hex);
    glowMat.emissive.set(hex);
  }

  function setName(text) {
    label.material.map.dispose();
    const fresh = makeLabel(text);
    label.material.map = fresh.material.map;
    label.material.needsUpdate = true;
    fresh.material.dispose();
  }

  function dispose() {
    disposeObject(group);
  }

  // Team indicator (small circle above player)
  let teamIndicator = null;
  if (team) {
    const teamGeometry = new THREE.CircleGeometry(0.15, 16);
    const teamMat = team === 'red'
      ? new THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true, opacity: 0.8 })
      : new THREE.MeshBasicMaterial({ color: 0x0000ff, transparent: true, opacity: 0.8 });
    teamIndicator = new THREE.Mesh(teamGeometry, teamMat);
    teamIndicator.position.set(0, 0.8, 0); // Above head
    teamIndicator.rotation.x = -Math.PI / 2; // Flat on ground
    group.add(teamIndicator);
  }

  return { group, body, update, setItem, setColor, setAccent, setName, flash, dispose, hand, arms, legs, soundManager };
}

// Linear interpolation for smooth damping
function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y + h, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function makeLabel(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 34px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const textWidth = Math.min(300, ctx.measureText(text).width + 34);
  ctx.fillStyle = 'rgba(6,10,20,0.55)';
  roundedRect(ctx, 160 - textWidth / 2, 16, textWidth, 48, 16);
  ctx.fill();
  ctx.fillStyle = '#dff1ff';
  ctx.fillText(text, 160, 41);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false })
  );
  sprite.scale.set(2.6, 0.65, 1);
  sprite.position.y = 2.4;
  sprite.renderOrder = 5;
  return sprite;
}