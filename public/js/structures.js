import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Arena yapıları: harita verisindeki `kind` alanına göre görsel üretir.
// Çarpışma kutuları world.js tarafından eklenir; burada sadece mesh kurulur.
// Amaç: düz kutulardan oluşan arenayı katmanlı, tırmanılabilir bir sahneye
// çevirmek (basamaklar, platformlar, köprüler, sandık siperleri, sütunlar).
// ---------------------------------------------------------------------------

export function buildStructures({ THREE: T = THREE, group, obstacles, materials, theme, radius }) {
  const { wall, crate, metal, trim, accent } = materials;
  const rand = seeded(theme?.seed ?? 1337);

  for (const o of obstacles) {
    const kind = o.kind || 'block';
    const y = o.y || 0;

    if (kind === 'crate') {
      // Sandık yığını: 2-3 kutu, hafif dönük
      const layers = Math.max(1, Math.min(3, Math.round(o.h / 0.9)));
      const size = Math.min(o.w, o.d);
      for (let l = 0; l < layers; l++) {
        const m = new T.Mesh(new T.BoxGeometry(size * 0.92, 0.86, size * 0.92), crate);
        m.position.set(o.x + (rand() - 0.5) * 0.14, y + 0.43 + l * 0.88, o.z + (rand() - 0.5) * 0.14);
        m.rotation.y = (rand() - 0.5) * 0.22;
        m.castShadow = true;
        m.receiveShadow = true;
        group.add(m);
      }
      trimEdge(group, new T.BoxGeometry(size, layers * 0.88, size), o.x, y + (layers * 0.88) / 2, o.z, trim);
      continue;
    }

    if (kind === 'pillar') {
      const h = o.h;
      const r = Math.min(o.w, o.d) / 2;
      const base = new T.Mesh(new T.CylinderGeometry(r * 0.72, r, h, 10), wall);
      base.position.set(o.x, y + h / 2, o.z);
      base.castShadow = true;
      group.add(base);
      const cap = new T.Mesh(new T.CylinderGeometry(r * 0.9, r * 0.72, 0.22, 10), metal);
      cap.position.set(o.x, y + h - 0.1, o.z);
      group.add(cap);
      const ring = new T.Mesh(
        new T.TorusGeometry(r * 0.82, 0.05, 6, 20),
        new T.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.7 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(o.x, y + h * 0.55, o.z);
      group.add(ring);
      continue;
    }

    if (kind === 'barrier') {
      const m = new T.Mesh(new T.BoxGeometry(o.w, o.h, o.d), wall);
      m.position.set(o.x, y + o.h / 2, o.z);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      // tehlike şeridi
      const stripe = new T.Mesh(
        new T.BoxGeometry(o.w + 0.04, 0.16, o.d + 0.04),
        new T.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.7, roughness: 0.5 })
      );
      stripe.position.set(o.x, y + o.h - 0.1, o.z);
      group.add(stripe);
      continue;
    }

    // step / platform / catwalk / block: kutu + kenar ışığı
    const isPlatform = kind === 'platform' || kind === 'catwalk';
    const mat = isPlatform ? metal : wall;
    const m = new T.Mesh(new T.BoxGeometry(o.w, o.h, o.d), mat);
    m.position.set(o.x, y + o.h / 2, o.z);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);

    // Üst yüzey: hafif aydınlatılmış kaplama (nereye basılacağı okunsun)
    const top = new T.Mesh(
      new T.PlaneGeometry(o.w * 0.96, o.d * 0.96),
      new T.MeshStandardMaterial({
        color: 0xffffff,
        map: materials.topMap,
        transparent: true,
        opacity: 0.16,
        roughness: 0.9
      })
    );
    top.rotation.x = -Math.PI / 2;
    top.position.set(o.x, y + o.h + 0.006, o.z);
    group.add(top);

    if (isPlatform) {
      // Destek ayakları: platform havada duruyormuş gibi görünmesin
      const legs = [
        [-1, -1], [1, -1], [-1, 1], [1, 1]
      ];
      for (const [sx, sz] of legs) {
        const legH = Math.max(0.2, y);
        if (legH < 0.6) continue;
        const leg = new T.Mesh(new T.BoxGeometry(0.22, legH, 0.22), metal);
        leg.position.set(o.x + sx * (o.w / 2 - 0.4), legH / 2, o.z + sz * (o.d / 2 - 0.4));
        group.add(leg);
      }
      // korkuluk
      const railH = 0.42;
      for (const [w, d, ox, oz] of [
        [o.w, 0.08, 0, o.d / 2],
        [o.w, 0.08, 0, -o.d / 2]
      ]) {
        const rail = new T.Mesh(
          new T.BoxGeometry(w * 0.94, 0.06, d),
          new T.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.75, roughness: 0.4 })
        );
        rail.position.set(o.x + ox, y + o.h + railH, o.z + oz);
        group.add(rail);
      }
    }

    if (kind === 'step') {
      // basamak kenarına ince ışık
      const edge = new T.Mesh(
        new T.BoxGeometry(o.w * 0.92, 0.04, 0.08),
        new T.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.6 })
      );
      edge.position.set(o.x, y + o.h + 0.03, o.z + o.d / 2 - 0.06);
      group.add(edge);
    }

    // zemin seviyesindeki bloklar için alt gölge şeridi
    if (y < 0.1 && !isPlatform) {
      trimEdge(group, new T.BoxGeometry(o.w, o.h, o.d), o.x, o.h / 2, o.z, trim);
    }
  }
}

function trimEdge(group, geometry, x, y, z, material) {
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), material);
  edges.position.set(x, y, z);
  group.add(edges);
}

function seeded(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
