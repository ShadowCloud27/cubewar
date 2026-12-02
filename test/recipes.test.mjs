import test from 'node:test';
import assert from 'node:assert/strict';
import { RECIPE_GROUPS, allRecipes } from '../public/js/recipes.js';
import { generateItem } from '../server/ai.js';

test('her grupta tarif var ve kimlikler benzersiz', () => {
  assert.ok(RECIPE_GROUPS.length >= 5);
  const ids = RECIPE_GROUPS.map((g) => g.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const g of RECIPE_GROUPS) {
    assert.ok(g.name && g.icon, `grup ${g.id} ad/ikon eksik`);
    assert.ok(g.items.length > 0, `grup ${g.id} boş`);
  }
});

test('tarif metni ve etiketi benzersiz, maliyet pozitif tam sayı', () => {
  const list = allRecipes();
  assert.ok(list.length >= 25);
  assert.equal(new Set(list.map((r) => r.text)).size, list.length);
  assert.equal(new Set(list.map((r) => r.label)).size, list.length);
  for (const r of list) {
    assert.ok(Number.isInteger(r.cost) && r.cost > 0, `${r.text} maliyeti geçersiz`);
    assert.ok(r.kind && r.label && r.text, `${r.text} alanları eksik`);
  }
});

test('yazılan metin sunucuda aynı ada ve maliyete çözülür', () => {
  for (const r of allRecipes()) {
    const spec = generateItem(r.text);
    assert.equal(spec.cost, r.cost, `${r.text}: defter ${r.cost}, sunucu ${spec.cost}`);
    assert.ok(spec.label && spec.label.length > 0);
  }
});
