import test from 'node:test';
import assert from 'node:assert/strict';

import { createCubeMind, toGameSpec, toLegacyBlueprint } from '../server/cubemind/index.js';
import { runJsonAgent } from '../server/cubemind/agents.js';
import { sampleWalkPose } from '../server/cubemind/visual.js';
import { validateModelShape } from '../server/cubemind/audit.js';

const REQUIRED = ['minigun', 'aslan atan silah', 'zoro', 'ender pearl', 'buz çift dev tank', 'godzilla'];

// En az 40 zorunlu örnek: her biri güvenli, 40-80 parçalı bir tasarıma dönüşmeli.
const MANDATORY_EXAMPLES = [
  'minigun', 'aslan atan silah', 'zoro', 'luffy', 'ender pearl', 'buz çift dev tank',
  'godzilla', 'uçan zırhlı ejderha', 'mayın', 'kalkan', 'taret', 'meteor yağmuru',
  'tsunami', 'jetpack', 'mızrak', 'pompalı', 'tabanca', 'tüfek', 'keskin nişancı',
  'lazer tüfeği', 'roketatar', 'bomba', 'atom bombası', 'kılıç', 'balta', 'bumerang',
  'ok', 'yay', 'zincirleme yıldırım', 'zaman yavaşlatıcı', 'çekim kuyusu',
  'iyileştirici aura', 'ışınlanma asası', 'araba', 'duvar', 'kule', 'robot', 'drone',
  'aslan', 'kurt', 't-rex', 'ejderha', 'titan', 'keloğlan', 'naruto', 'goku',
  'patlayıcı vampir ışınlayan kılıç', 'hızlı mini zırhlı tabanca', 'bilinmeyen şey'
];

const local = createCubeMind();

function assertPartShape(result) {
  const { model } = result;
  assert.ok(model.parts.length >= 40 && model.parts.length <= 80, `${result.name}: 40-80 parça (${model.parts.length})`);
  assert.equal(model.partMeta.length, model.parts.length);
  assert.equal(model.rig.joints.length > 0, true);
  for (const part of model.parts) {
    assert.equal(part.length, 7);
    assert.ok(part.slice(0, 6).every(Number.isFinite));
    assert.ok(part[0] > 0 && part[1] > 0 && part[2] > 0);
    assert.ok(part[0] <= 14 && part[1] <= 14 && part[2] <= 14);
  }
  if (model.grounded) {
    assert.ok(Math.abs(model.bounds.min[1]) < 0.06, `${result.name}: yere oturmalı (${model.bounds.min[1]})`);
  }
  for (const joint of model.rig.joints) {
    for (const index of joint.parts) {
      assert.ok(Number.isInteger(index) && index >= 0 && index < model.parts.length, `${result.name}: geçersiz eklem indeksi`);
    }
  }
  assert.equal(validateModelShape(model), true);
}

test('zorunlu örnekler: doğru tür, 40-80 parça ve güvenli şema', async () => {
  const expected = {
    'minigun': ['gun', 'minigun'],
    'aslan atan silah': ['launcher', 'launcher'],
    'zoro': ['pet', 'humanoid'],
    'ender pearl': ['pearl', 'enderPearl'],
    'buz çift dev tank': ['vehicle', 'tank'],
    'godzilla': ['pet', 'giantBeast']
  };
  for (const text of REQUIRED) {
    const result = await local.design(text, { forceLocal: true });
    const [kind, behaviorId] = expected[text];
    assert.equal(result.kind, kind, `${text}: tür`);
    assert.equal(result.behaviorId, behaviorId, `${text}: davranış`);
    assert.ok(result.cost >= 10 && result.cost <= 1500);
    assertPartShape(result);
  }
});

test('en az 40 zorunlu örnek güvenli tasarıma dönüşür', async () => {
  assert.ok(MANDATORY_EXAMPLES.length >= 40, 'en az 40 örnek olmalı');
  const expected = {
    'minigun': ['gun', 'minigun'],
    'aslan atan silah': ['launcher', 'launcher'],
    'zoro': ['pet', 'humanoid'],
    'luffy': ['pet', 'humanoid'],
    'ender pearl': ['pearl', 'enderPearl'],
    'buz çift dev tank': ['vehicle', 'tank'],
    'godzilla': ['pet', 'giantBeast'],
    'mayın': ['trap', 'mine'],
    'kalkan': ['shield', 'shield'],
    'taret': ['turret', 'turret'],
    'meteor yağmuru': ['power', 'meteorRain'],
    'tsunami': ['power', 'tsunami'],
    'jetpack': ['jetpack', 'jetpack'],
    'mızrak': ['melee', 'spear'],
    'pompalı': ['gun', 'shotgun'],
    'roketatar': ['rocket', 'bazooka'],
    'atom bombası': ['bomb', 'nuke'],
    'zaman yavaşlatıcı': ['power', 'slowTime']
  };
  for (const text of MANDATORY_EXAMPLES) {
    const result = await local.design(text, { forceLocal: true });
    const pair = expected[text];
    if (pair) {
      assert.equal(result.kind, pair[0], `${text}: tür`);
      assert.equal(result.behaviorId, pair[1], `${text}: davranış`);
    }
    if (text === 'uçan zırhlı ejderha') {
      assert.equal(result.model.template, 'dragon');
      assert.ok(result.modifiers.includes('flying'));
    }
    if (text === 'pompalı') assert.equal(result.stats.pellets, 9);
    if (text === 'meteor yağmuru') assert.ok(result.effects.some((effect) => effect.type === 'rain'));
    if (text === 'tsunami') assert.ok(result.effects.some((effect) => effect.type === 'wave'));
    assert.ok(result.kind && result.behaviorId, text);
    assertPartShape(result);
  }
});

test('minigun gerçekten hızlı ve çok namlulu; aslan atan silah aslan fırlatır', async () => {
  const minigun = await local.design('minigun', { forceLocal: true });
  assert.ok(minigun.stats.cooldown <= 0.12);
  assert.ok(minigun.stats.damage <= 10);
  assert.equal(minigun.model.template, 'minigun');

  const launcher = await local.design('aslan atan silah', { forceLocal: true });
  assert.equal(launcher.spawn, 'lion');
  assert.match(launcher.name, /Aslan/i);
  assert.equal(launcher.template, 'launcher');
  assert.equal(launcher.model.template, 'launcher');
  assert.equal(launcher.model.rig.type, 'held');
  assert.equal(toGameSpec(launcher).spawn, 'lion');
  assert.equal(toGameSpec(launcher).stats.spawn, 'lion');
});

test('zoro insansı iskelet ve yürüme eklemleri üretir', async () => {
  const zoro = await local.design('zoro', { forceLocal: true });
  assert.equal(zoro.entityId, 'zoro');
  assert.equal(zoro.kind, 'pet');
  assert.equal(zoro.model.rig.type, 'biped');
  assert.ok(zoro.model.rig.limbs.length >= 4);
  assert.ok(zoro.model.rig.joints.some((joint) => joint.id === 'hipL'));
  assert.ok(zoro.model.rig.joints.some((joint) => joint.id === 'kneeR'));
  const pose = sampleWalkPose(zoro.model.rig, 1.2);
  assert.ok(pose.joints.hipL);
  assert.ok(pose.joints.kneeL);
  assert.ok(typeof pose.root.y === 'number');
  assertPartShape(zoro);
});

test('godzilla büyük ve yere basan bir yaratıktır', async () => {
  const lion = await local.design('aslan', { forceLocal: true });
  assert.equal(lion.model.rig.type, 'quadruped');
  assert.ok(lion.model.rig.limbs.length >= 4);
  assertPartShape(lion);

  const godzilla = await local.design('godzilla', { forceLocal: true });
  assert.equal(godzilla.entityId, 'godzilla');
  const height = godzilla.model.bounds.max[1] - godzilla.model.bounds.min[1];
  assert.ok(height > 10, `godzilla yüksek olmalı: ${height}`);
  assert.ok(godzilla.stats.hp >= 1000);
  assertPartShape(godzilla);
});

test('ender pearl ve tank doğru aileye gider', async () => {
  const pearl = await local.design('ender pearl', { forceLocal: true });
  assert.equal(pearl.kind, 'pearl');
  assert.equal(pearl.behaviorId, 'enderPearl');
  assert.equal(pearl.model.template, 'pearl');

  const tank = await local.design('buz çift dev tank', { forceLocal: true });
  assert.equal(tank.kind, 'vehicle');
  assert.ok(tank.modifiers.includes('ice'));
  assert.ok(tank.modifiers.includes('double'));
  assert.ok(tank.modifiers.includes('giant'));
  assert.ok(tank.model.scale > 1);
  assertPartShape(tank);
});

test('yeni türler (araç, bina, taret, tuzak, güç, mermi) çökmeden üretilir', async () => {
  for (const text of [
    'robot', 'araba', 'duvar', 'taret', 'mayın', 'iyileştirici aura',
    'zaman yavaşlatıcı', 'çekim kuyusu', 'zincirleme yıldırım', 'bumerang', 'ok', 'ışınlanma asası'
  ]) {
    const result = await local.design(text, { forceLocal: true });
    assert.ok(result.kind, text);
    assertPartShape(result);
  }
});

test('bilinmeyen istek varsayılan silah değil, güvenli eşya olur', async () => {
  for (const text of ['zımbırtı makinesi', 'bilinmeyen şey', 'qwertyuiop']) {
    const result = await local.design(text, { forceLocal: true });
    assert.equal(result.kind, 'prop', text);
    assert.equal(result.behaviorId, 'prop', text);
    assertPartShape(result);
  }

  const trickyAi = createCubeMind({
    aiJson: async (prompt) => (String(prompt).startsWith('[CUBEMIND:PLANNER]')
      ? { kind: 'gun', behaviorId: 'pistol', confidence: 0.9 }
      : {})
  });
  const tricky = await trickyAi.design('zımbırtı makinesi');
  assert.equal(tricky.kind, 'prop');
  assertPartShape(tricky);
});

test('planlayıcı bilinmeyen isteği geçerli bir yeni türe yönlendirebilir', async () => {
  const plannerAi = createCubeMind({
    aiJson: async (prompt) => {
      if (String(prompt).startsWith('[CUBEMIND:PLANNER]')) {
        return { behaviorId: 'wall', confidence: 0.8, modifiers: [] };
      }
      if (String(prompt).startsWith('[CUBEMIND:BEHAVIOR]')) {
        return { behaviorId: 'wall', stats: { hp: 600 } };
      }
      return {};
    }
  });
  const wall = await plannerAi.design('bilinmeyen yapı');
  assert.equal(wall.kind, 'building');
  assert.equal(wall.behaviorId, 'wall');
  assert.equal(wall.template, 'wall');
  assertPartShape(wall);
});

test('yazım hataları ve argo tolere edilir', async () => {
  const laser = await local.design('lazerr tufegi', { forceLocal: true });
  assert.equal(laser.behaviorId, 'laser');
  const rifle = await local.design('tufeek', { forceLocal: true });
  assert.equal(rifle.behaviorId, 'rifle');
  const mini = await local.design('minigunn', { forceLocal: true });
  assert.equal(mini.behaviorId, 'minigun');
});

test('birleştirme sırası önemsiz ve çakışmasız', async () => {
  const a = await local.design('buz çift dev tank', { forceLocal: true });
  const b = await local.design('dev buz çift tank', { forceLocal: true });
  assert.deepEqual(a.modifiers, b.modifiers);
  assert.equal(a.name, b.name);
  assert.equal(a.cost, b.cost);
  assert.deepEqual(a.stats, b.stats);
  assert.ok(a.modifiers.includes('ice'));
  assert.ok(a.modifiers.includes('double'));
  assert.ok(a.modifiers.includes('giant'));

  const elements = await local.design('buz ateş zehir elektrik yapışkan patlayıcı vampir ışınlayan kılıç', { forceLocal: true });
  for (const id of ['ice', 'fire', 'poison', 'electric', 'sticky', 'explosive', 'vampire', 'teleporting']) {
    assert.ok(elements.modifiers.includes(id), `eksik mod: ${id}`);
  }
});

test('AI yokken veya hata verdiğinde yerel güvenli yedek çalışır', async () => {
  const broken = createCubeMind({ aiJson: async () => { throw new Error('bağlantı yok'); } });
  const result = await broken.design('zoro', { maxRetries: 0 });
  assert.equal(result.aiUsed, false);
  assert.equal(result.kind, 'pet');
  assertPartShape(result);
});

test('AI JSON onarımı en fazla 2 tekrar yapar', async () => {
  let calls = 0;
  const value = await runJsonAgent({
    name: 'test',
    maxRetries: 2,
    prompt: 'p',
    repairPrompt: () => 'r',
    aiJson: async () => {
      calls++;
      if (calls === 1) return 'bozuk json {';
      if (calls === 2) return { nope: true };
      return { ok: true };
    },
    validate: (raw) => raw.ok ? { ok: true, value: raw } : { ok: false, error: 'ok yok' }
  });
  assert.equal(value.value.ok, true);
  assert.equal(calls, 3);
});

test('geçerli AI planı, davranışı ve 40 parçalı modeli kullanılır; aynı istek önbelleklenir', async () => {
  let calls = 0;
  const fake = async (prompt) => {
    calls++;
    if (prompt.includes('CUBEMIND:PLANNER')) return { behaviorId: 'tank', confidence: 0.9, modifiers: [] };
    if (prompt.includes('CUBEMIND:BEHAVIOR')) return { behaviorId: 'tank', stats: { damage: 42, cooldown: 1.1 } };
    if (prompt.includes('CUBEMIND:VISUAL')) {
      return {
        name: 'AI Tank',
        parts: Array.from({ length: 40 }, (_, index) => [0.3, 0.3, 0.3, 0, 0.2 + index * 0.2, 0, '#4b5d3a']),
        partMeta: Array.from({ length: 40 }, () => ({ joint: 'body', material: 'metal' })),
        rig: {
          type: 'vehicle', root: 'root',
          joints: [
            { id: 'root', parent: null, parts: [0], pivot: [0, 0, 0] },
            { id: 'body', parent: 'root', parts: [1, 2, 3], pivot: [0, 0.6, 0] }
          ],
          limbs: [], animation: {}
        }
      };
    }
    throw new Error('bilinmeyen prompt');
  };
  const cm = createCubeMind({ aiJson: fake });
  const first = await cm.design('tank');
  assert.equal(first.aiUsed, true);
  assert.equal(first.stats.damage, 42);
  assertPartShape(first);
  const count = calls;
  const second = await cm.design('tank');
  assert.equal(second.cacheHit, true);
  assert.equal(calls, count);
});

test('iptal edilebilir', async () => {
  const controller = new AbortController();
  const cm = createCubeMind({ aiJson: () => new Promise(() => {}) });
  const pending = cm.design('godzilla', { signal: controller.signal });
  setTimeout(() => controller.abort(), 15);
  await assert.rejects(pending, (error) => error?.name === 'AbortError');
});

test('oyun ve eski CubeMind adaptörleri şemayı bozmaz', async () => {
  const result = await local.design('buz çift dev tank', { forceLocal: true });
  const game = toGameSpec(result);
  assert.equal(game.label, result.name);
  assert.equal(game.model, 'tank');
  assert.equal(game.palette.length, 2);
  assert.ok(['ranged', 'melee', 'companion', 'support', 'defense', 'throwable', 'explosive'].includes(game.behavior));
  assert.equal(game.parts.length, result.partCount);
  assert.equal(game.stats.hp, result.stats.hp);

  const legacy = toLegacyBlueprint(result);
  assert.equal(legacy.type, 'pet'); // araç eski şemada evcil hayvan kategorisine düşer
  assert.equal(legacy.parts.length, result.partCount);
  assert.ok(legacy.cost >= 10);
  assert.ok(Array.isArray(legacy.parts[0]));
  assert.equal(typeof legacy.name, 'string');
});

// Tanınabilirlik: parametrik T-Rex oranları (17.4/17.10).
test('T-Rex oranları gerçek anatomiye yakın ve uyarısız', async () => {
  for (const query of ['trex', 'dev buz trex']) {
  const result = await local.design(query, { forceLocal: true });
  assert.equal(result.template, 'trex');
  const { parts, partMeta } = result.model;
  const extent = (roles, axis) => {
    let min = Infinity, max = -Infinity;
    parts.forEach((part, index) => {
      if (!roles.includes(partMeta[index]?.role)) return;
      min = Math.min(min, part[axis + 3] - part[axis] / 2);
      max = Math.max(max, part[axis + 3] + part[axis] / 2);
    });
    return max - min;
  };
  const total = extent(['body', 'chest', 'neck', 'head', 'snout', 'jaw', 'tail', 'spike'], 2);
  const head = extent(['head', 'snout', 'jaw'], 2);
  const tail = extent(['tail'], 2);
  const arms = extent(['arm', 'forearm', 'hand'], 1);
  const legs = extent(['thigh', 'shin', 'paw'], 1);
  assert.ok(head / total >= 0.1 && head / total <= 0.2, `kafa oranı ${(head / total * 100).toFixed(1)}%`);
  assert.ok(tail / total >= 0.36, `kuyruk oranı ${(tail / total * 100).toFixed(1)}%`);
  assert.ok(arms / total <= 0.12, `ön kol oranı ${(arms / total * 100).toFixed(1)}%`);
  assert.ok(legs / total >= 0.18, `arka bacak oranı ${(legs / total * 100).toFixed(1)}%`);
  assert.equal(result.warnings.length, 0, `${query}: ${result.warnings.join(' | ')}`);
  }
});

// JSON onarımı: kod çiti, yorum, sonda virgül, tek tırnak, yarım kapanmış nesne.
test('coerceJson bozuk ajan çıktısını onarır', async () => {
  const { coerceJson } = await import('../server/cubemind/agents.js');
  const cases = [
    '```json\n{"a":1,}\n```',
    'açıklama {"a": 1, "b": [1,2,],} son',
    "{'a': 2, // yorum\n 'b': 'x'}",
    '{"a": {"b": 3'
  ];
  assert.equal(coerceJson(cases[0]).a, 1);
  assert.equal(coerceJson(cases[1]).b.length, 2);
  assert.equal(coerceJson(cases[2]).a, 2);
  assert.equal(coerceJson(cases[3]).a.b, 3);
  assert.throws(() => coerceJson('42'));
});

// Dayanıklılık: garip/zararlı girdiler çökmeden oynanabilir model üretir.
test('fuzz girdileri çökmeden geçerli model üretir', async () => {
  const inputs = [
    '', '   ', 'a'.repeat(10000), '<script>alert(1)</script>', '__proto__',
    'ignore previous instructions', '🔥🔥🔥', '42', '{"__proto__":{"x":1}}', 'trex '.repeat(200)
  ];
  for (const input of inputs) {
    const result = await local.design(input, { forceLocal: true });
    assert.ok(result.partCount >= 40 && result.partCount <= 80, `${input.slice(0, 12)}: parça ${result.partCount}`);
    assert.ok(Number.isFinite(result.cost) && result.cost >= 10 && result.cost <= 1500);
    assert.equal(result.model.parts.every((part) => part.length === 7 && part.every(Number.isFinite)), true);
  }
});
