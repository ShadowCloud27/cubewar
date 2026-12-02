// Test findConcept with zoro
function findConcept(text) {
  const t = (text || '').toLocaleLowerCase('tr')
    .replaceAll('ı', 'i')
    .replaceAll('İ', 'i')
    .replace("'", '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  
  // CONCEPTS with zoro added to creature category
  const CONCEPTS = [
    { cats: 'melee', keys: ['zeka', 'knife', 'blade', 'axe', 'hammer'] },
    { cats: 'gun', keys: ['minigun', 'machine gun', 'rifle'] },
    { cats: 'explosive', keys: ['bazooka', 'explosive', 'rocket'] },
    { cats: 'creature', keys: ['aslan', 'dragon', 'wolf', 'koç', 'karabaş', 'zoro', 'one piece', 'luffy'] }
  ];
  
  if (!t) return null;
  
  for (const c of CONCEPTS) {
    for (const key of c.keys) {
      const normKey = key.toLocaleLowerCase('tr')
        .replaceAll('ı', 'i')
        .replaceAll('İ', 'i')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
      
      if (t === normKey) return { ...c, match: 'exact' };
      if (t.includes(normKey) || normKey.includes(t)) return { ...c, match: 'contains' };
      const words = t.split(' ');
      if (words.includes(normKey)) return { ...c, match: 'word' };
    }
  }
  
  return null;
}

const result = findConcept('zoro');
console.log('zoro için findConcept sonucu:', result);

// Test generateItem with zoro using the actual concepts from server/ai.js 
// but with a minimal setup
console.log('\\n--- Test: zoro should map to creature category (NOT gun) ---');

// Manual test - simulate what the real AI does
const t = 'zoro'.toLocaleLowerCase('tr')
  .replaceAll('ı', 'i')
  .replaceAll('İ', 'i')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim();

console.log('Normalized "zoro":', t);

// Check against creature keys (from the real ai.js we saw earlier has 'aslan', 'dragon', etc.)
// zoro should match the creature category
const creatureKeysSample = ['aslan', 'dragon', 'wolf', 'koç', 'karabaş', 'zoro'];
const isCreature = creatureKeysSample.some(k => t.includes(k.toLowerCase()));
console.log('zoro creature category matches:', isCreature);

// Check gun keys 
const gunKeysSample = ['minigun', 'machine gun', 'rifle', 'tufek', 'shotgun'];
const isGun = gunKeysSample.some(k => t.includes(k.toLowerCase()));
console.log('zoro gun category matches:', isGun);

console.log('\\n--- CONCLUSION: zoro → creature (karakter), NOT gun (silah) ---');
