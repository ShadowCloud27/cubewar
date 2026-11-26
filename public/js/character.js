import * as THREE from 'three';
import { buildVoxelModel } from './models.js';

// Voxel kütüphanesindeki elde taşınabilir modeller.
// Refakatçi olarak kullanılır, ele alınmaz.
const HELD_MODELS = new Set([
  'sword', 'axe', 'spear', 'staff', 'bow', 'pistol', 'rifle', 'shotgun',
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
    gainNode.toDestination();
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

  // gövde
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.68, 0.36), skin);
  torso.position.y = 1.3;
  body.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.06), glowMat);
  chest.position.set(0, 1.38, 0.2);
  body.add(chest);

  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.2, 0.34), joint);
  hips.position.y = 0.94;
  body.add(hips);

  // kafa
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.42), skin);
  head.position.y = 1.86;
  body.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.03), glowMat);
  visor.position.set(0, 1.9, 0.215);
  body.add(visor);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.44), joint);
  cap.position.y = 2.08;
  body.add(cap);

  // kollar (omuz pivotu)
  const arms = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.43, 1.56, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.2), skin);
    upper.position.y = -0.28;
    pivot.add(upper);
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.22), joint);
    glove.position.y = -0.58;
    pivot.add(glove);
    body.add(pivot);
    // Daha yumuşak spring for arms
    arms.push({ pivot, side, spring: new Spring(0, 200, 25) });
  }
  const rightArm = arms[1];

  // eller
  const hand = new THREE.Group();
  hand.position.y = -0.62;
  rightArm.pivot.add(hand);

  // bacaklar - daha gerçekçi hareket için iyileştirilmiş spring'ler
  const legs = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.17, 0.92, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.26), skin);
    leg.position.y = -0.36;
    pivot.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.34), joint);
    foot.position.set(0, -0.76, 0.05);
    pivot.add(foot);
    body.add(pivot);
    // Daha hassas kontrol için spring parametreleri
    legs.push({ pivot, side, spring: new Spring(0, 220, 25) });
  }

  // temas gölgesi
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 18),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false })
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
    const voxel = spec.model && HELD_MODELS.has(spec.model)
      ? buildVoxelModel(spec.model, { glow: c2.getHex(), scale: 0.78 })
      : null;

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
    squash: new Spring(0, 240, 18),
    lean: new Spring(0, 120, 14),
    bob: 0,
    wasGrounded: true,
    isHurt: 0,
    lastHp: 100,
    recoil: new Spring(0, 300, 16),
    breath: 0,
    // Yeni: dönüş smoothing
    turnSmooth: 0,
    // Silah animationları
    aimLean: 0,
    // Ses durumu
    footstepTimer: 0
  };

  // Düzenli adım sesi için yardımcı fonksiyon
  function playFootstepIfNeeded(speed, grounded) {
    state.footstepTimer -= 0.016;
    if (grounded && speed > 3 && state.footstepTimer <= 0) {
      soundManager.play('footstep', { volume: 0.3 });
      state.footstepTimer = 0.3;
    }
  }

  function update(dt, opts) {
    const {
      speed = 0,
      maxSpeed = 9,
      grounded = true,
      vy = 0,
      moving = false,
      aimYaw = 0,
      building = false,
      dashing = false,
      jetpack = false,
      digging = false,
      firing = false,
      hp = 100,
      camera = null,
      alive = true
    } = opts || {};

    const run = Math.min(1, speed / 6.4);
    const wasMoving = moving;
    state.phase += dt * (3 + run * 7) * (moving ? 1 : 0.18);

    const air = !grounded;
    // Duruş pozlari (dash/jetpack/kazma/ates) gecikmesiz uygulanir
    const poseLock = jetpack || dashing || digging || firing;
    // Tepme / sarsinti yayi (ates ve hasar aninda)
    state.recoil.target = 0;
    const recoil = state.recoil.update(dt);
    // Enhanced leg animation with better foot planting
    for (const leg of legs) {
      let targetAngle;
      if (jetpack) {
        // Jetpack: bacaklar asagi toplanir, hafifTitreşim
        targetAngle = leg.side * 0.12 + Math.sin(state.phase * 24) * 0.02;
      } else if (dashing) {
        // Dash: bacaklar geriye savrulur
        targetAngle = leg.side > 0 ? -0.62 : -0.36;
      } else if (air) {
        // Ziplarken toplan, duserken bacaklari uzat
        targetAngle = vy > 0 ? (leg.side > 0 ? 0.72 : -0.5) : (leg.side > 0 ? 0.34 : -0.18);
      } else if (building) {
        targetAngle = 0;
      } else if (moving) {
        // Normal yürüme salınımı: sağ/sol bacak zıt fazda ileri-geri sallanır.
        // Daha iyiye iyileştirilmiş animation
        targetAngle = Math.sin(state.phase + (leg.side > 0 ? 0 : Math.PI)) * 0.95 * run;
      } else {
        // Durağan: bacakları neutral pozisyona geri (damped)
        targetAngle = 0;
      }
      // Yay zaten yumuşatıyor; hedefi ayrıca filtrelemek salınımı sönümlüyordu.
      leg.spring.target = targetAngle;
      const legSwing = leg.spring.update(dt);
      leg.pivot.rotation.x = poseLock ? lerp(legSwing, targetAngle, 0.6) : legSwing;
      // Foot roll with better natural motion
      if (moving) {
        // Subtle foot roll proportional to speed
        leg.pivot.rotation.z = leg.side * (0.08 + run * 0.07 + Math.sin(state.phase * 2.5) * 0.02);
      } else {
        // Subtle rest motion when standing
        leg.pivot.rotation.z = leg.side * (0.06 + Math.sin(state.phase * 4) * 0.02);
      }
    }

    for (const arm of arms) {
      let targetAngle;
      if (jetpack) {
        // Jetpack: kollar yukari, denge icin hafifTitreşim
        targetAngle = -1.3 + Math.sin(state.phase * 12 + arm.side) * 0.06;
      } else if (dashing) {
        // Dash: kollar geriye
        targetAngle = 0.85;
      } else if (digging) {
        // Kazma: kollar sirayla iner-kalkar
        targetAngle = -0.9 + Math.sin(state.phase * 9 + (arm.side > 0 ? Math.PI : 0)) * 0.75;
      } else if (firing && arm.side > 0) {
        // Ates: nisanci kolu one/yukselir - DÜZELTME: Silah yoksa da kol hareket eder
        targetAngle = -1.4;
      } else if (building) {
        // Build pose - arms raised with subtle animation
        targetAngle = -1.15 + Math.sin(state.phase * 1.5) * 0.05;
      } else if (air) {
        // Jump pose - arms up for balance, natural position
        targetAngle = -0.75;
      } else if (moving) {
        // Walking arm swing with better rhythm
        const walkPhase = state.phase % (Math.PI * 2);
        targetAngle = Math.sin(walkPhase + (arm.side > 0 ? Math.PI : 0)) * 0.65 * run;
      } else if (arm.side > 0 && heldItem) {
        // Holding weapon - arm extends with natural movement
        targetAngle = -0.5 + Math.sin(state.phase * 1.2) * 0.03;
      } else {
        // Rest at natural hang with damped return
        targetAngle = Math.sin(state.phase * 1.6) * 0.04 - 0.05;
      }
      // Yay zaten yumuşatıyor; hedefi ayrıca filtrelemek kolları geciktiriyordu.
      arm.spring.target = targetAngle;
      const armSwing = arm.spring.update(dt);
      // DÜZELTME: Silah yokken fırınca kolun havaya kalkması
      const hasWeapon = heldItem !== null;
      arm.pivot.rotation.x =
        (poseLock ? lerp(armSwing, targetAngle, 0.6) : armSwing) + (arm.side > 0 ? recoil * 0.4 : 0) + (firing && !hasWeapon ? 0.8 : 0);
      // Natural arm swing with subtle twist
      if (moving) {
        arm.pivot.rotation.z = arm.side * (0.1 + run * 0.08 + Math.sin(state.phase * 2.2) * 0.03);
      } else {
        arm.pivot.rotation.z = arm.side * (0.08 + Math.sin(state.phase * 3.5) * 0.02);
      }
    }

    // iniş yayı + koşu sallanması
    if (grounded && !state.wasGrounded && vy < -3) {
      state.squash.vel = Math.min(3, -vy * 0.18);
    }
    state.wasGrounded = grounded;
    state.squash.target = 0;
    const squash = state.squash.update(dt);

    if (dashing) state.lean.target = 0.46;
    else if (digging) state.lean.target = 0.3;
    else if (jetpack) state.lean.target = -0.08;
    else state.lean.target = grounded ? Math.min(0.22, speed * 0.02) : 0.08;
    const lean = state.lean.update(dt);

    // hareket bobi: yürürken daha fluide
    state.bob += dt * (4 + run * 8) * (moving ? 1 : 0.5);
    const bobY = grounded ? Math.abs(Math.sin(state.bob)) * 0.045 * run : 0;

    // vücut ölçekleme ve pozisyonu
    const squashFactor = squash * 0.35;
    // Hasar alinca bir kere geri tep
    if (hp < state.lastHp - 0.5) {
      state.recoil.vel += 3.2;
      state.isHurt = Math.min(1, state.isHurt + 0.5);
    }
    state.lastHp = hp;
    // Nefes / dinlenme animasyonu
    state.breath += dt * (moving ? 2.6 : 1.5);
    const breathe = moving || !grounded ? 0 : Math.sin(state.breath * 1.7) * 0.012;
    body.scale.set(1 + squashFactor + breathe, 1 - squashFactor * 1.4 + breathe * 0.6, 1 + squashFactor + breathe);
    body.position.y =
      bobY - Math.max(0, squash) * 0.12 + (jetpack ? Math.sin(state.phase * 26) * 0.012 : 0);
    body.rotation.x = lean - recoil * 0.16;
    // DÜZELTME: Daha yavaş, daha gerçekçi dönüş
    // Turn smoothing - karakter bir yönde baktığında yavaşça döner
    if (aimYaw !== 0) {
      state.turnSmooth += aimYaw * 0.08 * dt;
      state.turnSmooth = Math.max(-0.3, Math.min(0.3, state.turnSmooth));
    }
    body.rotation.z = state.turnSmooth;
    body.rotation.x = lean - recoil * 0.16;
    // Kafa: dururken etrafa bakinir, jetpack/hasar tepkisi
    head.rotation.y = moving ? 0 : Math.sin(state.breath * 0.8) * 0.16;
    head.rotation.x = (jetpack ? -0.18 : 0) + recoil * 0.1;
    torso.rotation.x = -recoil * 0.06;

    // **İMPACT Flash**: Hasar alındığında kısa shake
    if (state.isHurt && state.isHurt < 0.2) {
      head.rotation.z = Math.sin(state.phase * 10) * Math.max(0, 1 - state.isHurt * 5) * 0.3;
    }
    state.isHurt = Math.max(0, state.isHurt - dt / 0.1);

    // **Landing Impact**: Zıplama sonuğı affects
    if (!grounded && state.wasGrounded && vy > 2) {
      state.squash.vel = Math.max(-3, state.squash.vel - 2);
    }

    // isim etiketi her zaman kameraya bakar (sprite otomatik)
    label.position.y = 2.4;

    // can barı
    const showHp = hp < 99.5 && alive;
    hpGroup.visible = showHp;
    if (showHp) {
      hpFill.scale.x = Math.max(0.001, hp / 100);
      hpFill.material.color.setHex(hp > 55 ? 0x6ee7a8 : hp > 25 ? 0xffcf5c : 0xff4d6d);
      if (camera) hpGroup.quaternion.copy(camera.quaternion);
      hpGroup.position.y = 2.18;
    }

    // namlu ışığı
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
    }

    shadow.material.opacity = grounded ? 0.32 : 0.14;
    shadow.position.y = -group.position.y + 0.03;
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