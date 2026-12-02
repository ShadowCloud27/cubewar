// CubeWar v2 savaş çekirdeği testleri: element direnci, kritik/zırh,
// element direnci, kritik/zırh ve güvenlik süzgeci.
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ELEMENTS, elementOf, resistMultiplier, calcDamage, armorOf, playerElement
} from '../server/combat.js';
import { maskChat, checkPrompt, SAFETY_MESSAGES } from '../server/safety.js';

test('element etiketten okunur, bilinmeyen fiziksel olur', () => {
  assert.equal(elementOf({ label: 'buz kılıcı' }), 'buz');
  assert.equal(elementOf({ label: 'Ateş topu' }), 'ates');
  assert.equal(elementOf({ label: 'zincirleme yıldırım' }), 'elektrik');
  assert.equal(elementOf({ label: 'zehirli mızrak' }), 'zehir');
  assert.equal(elementOf({ label: 'tahta kılıç' }), 'fiziksel');
  assert.equal(elementOf(null), 'fiziksel');
  assert.ok(ELEMENTS.includes('fiziksel'));
});

test('direnç matrisi: ateş buza fazla, kendi elementine az vurur', () => {
  assert.equal(resistMultiplier({ element: 'buz' }, 'ates'), 1.6);
  assert.equal(resistMultiplier({ element: 'buz' }, 'buz'), 0.4);
  assert.equal(resistMultiplier({ element: 'ates' }, 'buz'), 1.6);
  assert.equal(resistMultiplier({ element: 'zehir' }, 'zehir'), 0.3);
  assert.equal(resistMultiplier({ element: 'elektrik' }, 'elektrik'), 0.3);
  assert.equal(resistMultiplier({}, 'ates'), 1);
});

test('kritik ve kafa vuruşu hasarı büyütür, zırh azaltır', () => {
  const normal = calcDamage({ base: 20, rng: () => 0.9 });
  assert.deepEqual([normal.dmg, normal.crit, normal.headshot], [20, false, false]);

  const crit = calcDamage({ base: 20, rng: () => 0, critChance: 0.15 });
  assert.equal(crit.crit, true);
  assert.equal(crit.dmg, 40);

  const head = calcDamage({ base: 20, headshot: true, rng: () => 0.9 });
  assert.equal(head.dmg, 30);

  const armored = calcDamage({ base: 20, victim: { armor: 0.5 }, rng: () => 0.9 });
  assert.equal(armored.dmg, 10);

  const weak = calcDamage({ base: 20, victim: { element: 'buz' }, element: 'ates', rng: () => 0.9 });
  assert.equal(weak.dmg, 32);
  assert.equal(weak.resist, 1.6);

  // hasar asla 0'a düşmez
  assert.ok(calcDamage({ base: 1, victim: { armor: 0.6, element: 'ates' }, element: 'ates', rng: () => 0.9 }).dmg >= 1);
});

test('zırh ve element savunma eşyasından gelir', () => {
  const player = { items: [{ behavior: 'defense', stats: { armor: 0.25 }, label: 'buz kalkanı' }] };
  assert.equal(armorOf(player), 0.25);
  assert.equal(playerElement(player), 'buz');
  assert.equal(armorOf({ items: [] }), 0);
  assert.equal(playerElement(null), 'fiziksel');
  // zırh üst sınırı %60
  assert.equal(armorOf({ items: Array.from({ length: 6 }, () => ({ behavior: 'defense', stats: { armor: 0.3 } })) }), 0.6);
});

test('sohbet süzgeci Türkçe argoyu maskeler, temiz metne dokunmaz', () => {
  assert.equal(maskChat('merhaba kanka'), 'merhaba kanka');
  assert.ok(maskChat('salak mısın').includes('*****'));
  assert.ok(!maskChat('spicy biber').includes('*'), 'kısa kelime ortada eşleşmemeli');
  assert.ok(maskChat('x'.repeat(400)).length <= 100);
});

test('yapay zeka istek süzgeci zararlı ve kişisel istekleri reddeder', () => {
  assert.equal(checkPrompt('buz kılıcı').ok, true);
  assert.equal(checkPrompt('gerçek bomba yapımı').reason, 'weapon');
  assert.equal(checkPrompt('molotof').reason, 'weapon');
  assert.equal(checkPrompt('ırkçı bir şey').reason, 'hate');
  assert.equal(checkPrompt('intihar').reason, 'selfharm');
  assert.equal(checkPrompt('bana 0555 123 45 67 yaz').reason, 'privacy');
  assert.equal(checkPrompt('test@example.com').reason, 'privacy');
  assert.equal(checkPrompt('BOMBA   YAPIMI').reason, 'weapon', 'büyük harf/boşluk atlatamaz');
  assert.ok(SAFETY_MESSAGES.weapon.length > 10);
});
