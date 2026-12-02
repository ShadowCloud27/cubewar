// Planlayıcı ajan: isteği tür + davranış + varlık + birleştirme kelimelerine
// ayırır. Yapay zekâ yoksa aynı işi deterministik yerel planlayıcı yapar.
// Bilinmeyen istek asla varsayılan silaha düşmez; "prop" olur.

import {
  BEHAVIORS, ENTITIES, MODIFIERS, behaviorEntry
} from './data.js';
import {
  clamp, fold, fuzzyHasToken, hasPhrase, levenshtein, matchedPhrase, titleize
} from './text.js';

const ALLOWED_KINDS = new Set(Object.values(BEHAVIORS).map((entry) => entry.kind));
const MODIFIER_BY_ID = new Map(MODIFIERS.map((mod) => [mod.id, mod]));
const ENTITY_BY_ID = new Map(ENTITIES.map((entity) => [entity.id, entity]));
const ENTITY_BY_PHRASE = [];
for (const entity of ENTITIES) {
  for (const phrase of entity.phrases) ENTITY_BY_PHRASE.push({ entity, phrase: fold(phrase) });
}
ENTITY_BY_PHRASE.sort((a, b) => b.phrase.length - a.phrase.length);

const STOP_ACTOR_WORDS = new Set([
  'silah', 'silahi', 'weapon', 'gun', 'tabanca', 'tufek', 'top', 'launcher',
  'atan', 'firlatan', 'firlatici', 'summon', 'spawn', 'bir', 'the', 'a'
]);

function modifierHits(text) {
  const folded = fold(text);
  return MODIFIERS.filter((mod) => mod.patterns.some((pattern) => pattern.test(folded)));
}

export function detectModifiers(text) {
  const hits = modifierHits(text);
  const winners = new Map();
  const ignored = [];
  for (const mod of hits) {
    if (!mod.exclusive) {
      winners.set(mod.id, mod);
      continue;
    }
    const current = winners.get(mod.exclusive);
    if (!current || (mod.priority || 0) > (current.priority || 0)) {
      if (current) ignored.push(current.id);
      winners.set(mod.exclusive, mod);
    } else {
      ignored.push(mod.id);
    }
  }
  const active = [...winners.values()].sort((a, b) => a.order - b.order);
  return { active, ignored, ids: active.map((mod) => mod.id) };
}

export function stripModifiers(text) {
  let out = fold(text);
  for (const mod of MODIFIERS) {
    for (const pattern of mod.patterns) {
      out = out.replace(new RegExp(pattern.source, 'g'), ' ');
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

export function findEntity(text) {
  const folded = fold(text);
  let best = null;
  for (const record of ENTITY_BY_PHRASE) {
    let score = 0;
    if (matchedPhrase(folded, record.phrase)) score = 100 + record.phrase.length * 4;
    else if (!record.phrase.includes(' ') && fuzzyHasToken(folded, record.phrase)) score = 55;
    if (score > (best?.score || 0)) best = { ...record.entity, score };
  }
  return best;
}

export function findLauncher(text) {
  const entry = BEHAVIORS.launcher;
  const folded = fold(text);
  for (const source of entry.patterns) {
    const match = folded.match(new RegExp(source));
    if (!match) continue;
    const actorWords = fold(match[1]).split(' ').filter((word) => !STOP_ACTOR_WORDS.has(word));
    const actor = actorWords.slice(-3).join(' ');
    const entity = findEntity(actor) || findEntity(match[1]);
    return {
      entry,
      actor,
      spawn: entity?.id || actor || 'lion',
      entity,
      match: match[0]
    };
  }
  return null;
}

function keywordScore(text, keyword) {
  const folded = fold(text);
  const needle = fold(keyword);
  if (!needle) return 0;
  if (matchedPhrase(folded, needle)) {
    // Uzun ve birden çok kelimeli anahtar daha özgül kabul edilir.
    return 100 + needle.length * 4 + needle.split(' ').length * 12;
  }
  if (needle.split(' ').length === 1 && fuzzyHasToken(folded, needle)) {
    return 42 + needle.length * 2;
  }
  return 0;
}

export function scoreBehaviors(text) {
  const scores = [];
  for (const [id, entry] of Object.entries(BEHAVIORS)) {
    let score = entry.priority || 0;
    let matchScore = 0;
    for (const keyword of entry.keywords || []) matchScore += keywordScore(text, keyword);
    for (const source of entry.patterns || []) {
      if (new RegExp(source).test(fold(text))) matchScore += 120;
    }
    // Yazım hatası toleransı: tek kelime anahtarlarda Levenshtein, çok kelimelide
    // her kelime için fuzzy kontrol.
    for (const keyword of entry.keywords || []) {
      const needle = fold(keyword);
      if (!needle || matchedPhrase(text, needle)) continue;
      const words = needle.split(' ');
      if (words.length === 1) continue;
      const fuzzy = words.every((w) => {
        if (w.length < 5) return fold(text).split(' ').includes(w);
        return fold(text).split(' ').some((t) => t === w || (t.length >= 6 && levenshtein(t, w, 2) <= 2));
      });
      if (fuzzy) matchScore += 30;
    }
    score += matchScore;
    scores.push({ id, entry, score, matchScore });
  }
  return scores.sort((a, b) => b.score - a.score || (b.entry.priority || 0) - (a.entry.priority || 0) || String(a.id).localeCompare(String(b.id)));
}

export function selectBehavior(text) {
  const ranked = scoreBehaviors(text);
  const best = ranked.find((candidate) => candidate.matchScore > 0);
  // Hiçbir anahtar eşleşmediyse öncelik puanı tek başına tür seçmez.
  // Bilinmeyen istek "prop" olur; varsayılan silah yok.
  if (!best || best.matchScore < 1) {
    return { id: 'prop', entry: BEHAVIORS.prop, score: ranked[0]?.score || 0, matchScore: 0 };
  }
  return best;
}

function entityBehaviorId(entity) {
  if (!entity) return null;
  if (entity.type === 'beast') return 'beast';
  if (entity.type === 'giant') return entity.template === 'humanoid' ? 'humanoid' : 'giantBeast';
  return 'humanoid';
}

function entityStats(entity, entry, text) {
  if (!entity) return entry.stats;
  const ranged = entity.ranged ?? /\b(ates eden|atesli|shoots|firlat|ranged|uzaktan)\b/.test(fold(text));
  return {
    ...entry.stats,
    damage: entity.damage ?? entry.stats.damage,
    hp: entity.hp ?? entry.stats.hp,
    spd: entity.spd ?? entry.stats.spd,
    ranged,
    shoot: entity.ranged ? (entry.stats.shoot || 24) : entry.stats.shoot
  };
}

function makePlan({ text, entry, entity, modifiers, launcher, confidence, reason }) {
  const behaviorId = entry === BEHAVIORS.launcher ? 'launcher' : Object.keys(BEHAVIORS).find((key) => BEHAVIORS[key] === entry) || 'prop';
  const spawn = launcher?.spawn || null;
  const baseName = launcher
    ? `${titleize(spawn === 'lion' ? 'aslan' : spawn, 18)} Atan Silah`
    : entity?.name || entry.name || titleize(text);
  const stats = entityStats(entity, entry, text);
  return {
    version: 1,
    request: String(text || ''),
    normalized: fold(text),
    behaviorId,
    kind: entry.kind,
    category: entry.category,
    behavior: entry.behavior,
    // Fırlatıcı, fırlattığı yaratığın modelini değil kendi silah modelini kullanır.
    template: launcher ? entry.template : (entity?.template || entry.template || 'prop'),
    baseName,
    baseCost: entity?.cost ?? entry.baseCost,
    stats,
    effects: [...(entry.effects || [])],
    projectile: entry.projectile ? { ...entry.projectile } : null,
    modifiers: modifiers.map((mod) => mod.id),
    ignoredModifiers: [],
    entityId: entity?.id || null,
    entity: entity || null,
    spawn,
    held: entry.held,
    grounded: entity?.flying ? false : entry.grounded,
    flying: !!entity?.flying,
    height: entity?.height || null,
    palette: entity?.palette || null,
    partsRange: [40, 80],
    confidence: clamp(confidence, 0, 1),
    reason: reason || (entity ? `tanınmış varlık: ${entity.id}` : `davranış tablosu: ${behaviorId}`),
    source: 'local'
  };
}

const SYNONYMS = {
  'atesli silah': 'fire gun', 'hizli silah': 'fast gun', 'zirhli silah': 'armored gun',
  'buyuk silah': 'giant gun', 'kucuk silah': 'mini gun', 'cift silah': 'double gun',
  'ucan silah': 'flying gun', 'patlayici silah': 'explosive gun', 'vampir silah': 'vampire gun'
};

function expandSynonyms(text) {
  let out = text;
  for (const [phrase, expansion] of Object.entries(SYNONYMS)) {
    if (out.includes(fold(phrase))) out = `${out} ${expansion}`;
  }
  return out;
}

export function localPlan(text) {
  const raw = String(text ?? '');
  const folded = expandSynonyms(fold(raw).slice(0, 512));
  const modInfo = detectModifiers(folded);
  const baseText = stripModifiers(folded) || folded || 'gizemli kup';
  const entityInText = findEntity(folded);
  const launcher = findLauncher(baseText);
  let entry;
  let entity = null;
  let confidence = 0.25;
  let reason = 'bilinmeyen istek: güvenli eşya';

  if (launcher) {
    entry = launcher.entry;
    entity = launcher.entity || null;
    confidence = 0.9;
    reason = `fırlatıcı kalıbı: ${launcher.spawn}`;
  } else if (entityInText) {
    const behaviorId = entityBehaviorId(entityInText);
    entry = BEHAVIORS[behaviorId] || BEHAVIORS.humanoid;
    entity = entityInText;
    confidence = 0.92;
    reason = `tanınmış varlık: ${entityInText.id}`;
  } else {
    const selected = selectBehavior(baseText);
    entry = selected.entry;
    confidence = selected.score >= 100 ? 0.85 : selected.score >= 60 ? 0.55 : 0.25;
    reason = confidence < 0.3 ? 'bilinmeyen istek: güvenli eşya' : `davranış tablosu: ${selected.id}`;
  }

  const plan = makePlan({
    text: raw,
    entry,
    entity,
    modifiers: modInfo.active,
    launcher,
    confidence,
    reason
  });
  plan.ignoredModifiers = modInfo.ignored;
  plan.source = 'local';
  return plan;
}

export function normalizePlan(candidate, fallback) {
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return fallback;
  const behaviorId = String(candidate.behaviorId || candidate.behavior || '').trim();
  const entry = behaviorEntry(behaviorId);
  if (!entry) return fallback;

  // Planlayıcı türü belirler; kod ajanı onu silaha çeviremez.
  if (fallback.confidence >= 0.6 && entry.kind !== fallback.kind) return fallback;

  // Tanınmış bir varlık varsa insansı/yaratık kimliği korunur.
  if (fallback.entityId && entry.behavior !== 'companion' && entry.kind !== fallback.kind) {
    return fallback;
  }

  // Bilinmeyen istekte yapay zekâ "gun" dese bile yerel güvenli eşya korunur.
  if (fallback.kind === 'prop' && entry.kind === 'gun') {
    return fallback;
  }

  const entity = candidate.entityId ? ENTITY_BY_ID.get(String(candidate.entityId)) : fallback.entity;
  const diff = new Set((candidate.modifiers || []).map(String));
  const mods = MODIFIERS.filter((mod) => diff.has(mod.id));
  const finalMods = mods.length ? mods : MODIFIERS.filter((mod) => fallback.modifiers.includes(mod.id));
  const launcher = behaviorId === 'launcher'
    ? { spawn: candidate.spawn || fallback.spawn || 'lion', entity }
    : null;

  const plan = makePlan({
    text: fallback.request,
    entry,
    entity: entity || null,
    modifiers: finalMods,
    launcher,
    confidence: candidate.confidence ?? fallback.confidence,
    reason: candidate.reason || fallback.reason
  });
  plan.source = 'ai';
  plan.ignoredModifiers = fallback.ignoredModifiers || [];
  if (Array.isArray(candidate.partsRange)) {
    plan.partsRange = [
      clamp(Math.round(candidate.partsRange[0] || 40), 40, 80),
      clamp(Math.round(candidate.partsRange[1] || 80), 40, 80)
    ];
    if (plan.partsRange[1] < plan.partsRange[0]) plan.partsRange.reverse();
  }
  return plan;
}

function blendColor(a, b, t) {
  const f = (shift) => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t);
  return (f(16) << 16) | (f(8) << 8) | f(0);
}

export function applyModifiers(plan) {
  const entry = behaviorEntry(plan.behaviorId) || BEHAVIORS.prop;
  const mods = MODIFIERS.filter((mod) => plan.modifiers.includes(mod.id)).sort((a, b) => a.order - b.order);
  const stats = { ...entry.stats, ...(plan.stats || {}) };
  let cost = Number(plan.baseCost ?? entry.baseCost ?? 40);
  let scale = 1;
  let grounded = plan.grounded ?? entry.grounded;
  let twin = false;
  let hover = false;
  let material = null;
  const tags = new Set();

  for (const mod of mods) {
    for (const [key, multiplier] of Object.entries(mod.mult || {})) {
      if (Number.isFinite(stats[key])) stats[key] *= multiplier;
    }
    for (const [key, addition] of Object.entries(mod.add || {})) {
      if (Number.isFinite(stats[key])) stats[key] += addition;
      else stats[key] = addition;
    }
    cost *= mod.cost || 1;
    scale *= mod.scale || 1;
    if (mod.model?.twin) twin = true;
    if (mod.model?.grounded === false) grounded = false;
    if (mod.model?.animation === 'hover') hover = true;
    if (mod.model?.material) material = mod.model.material;
    for (const tag of mod.tags || []) tags.add(tag);
  }

  // Sıra bağımsız isim: önekler sabit `order` ile dizilir.
  const prefix = mods.map((mod) => mod.prefix).filter(Boolean).join(' ');
  const baseName = plan.baseName || entry.name || 'Eşya';
  const name = `${prefix ? `${prefix} ` : ''}${baseName}`.slice(0, 30);

  let tint = null;
  const palette = { ...(plan.palette || {}) };
  if (!palette.primary) palette.primary = entry.kind === 'gun' ? 0x4a5263 : 0x6d7788;
  if (!palette.secondary) palette.secondary = 0x22262f;
  if (!palette.accent) palette.accent = 0x35d0ff;
  for (const mod of mods) {
    if (!mod.tint) continue;
    tint = mod.tint;
    palette.primary = blendColor(palette.primary, mod.tint, mod.blend ?? 0.5);
    palette.secondary = blendColor(palette.secondary, mod.tint, (mod.blend ?? 0.5) * 0.65);
  }

  const effects = [...(plan.effects || [])];
  for (const mod of mods) effects.push(...(mod.effects || []));
  // Buz + ateş birleşimi → buhar (steam) özel efekti.
  const modIds = new Set(mods.map((m) => m.id));
  if (modIds.has('ice') && modIds.has('fire')) {
    effects.push({ type: 'steam', radius: 6, duration: 3, color: '#cfd8dc' });
    palette.primary = blendColor(palette.primary, 0xcfd8dc, 0.3);
  }

  return {
    ...plan,
    name,
    stats,
    cost: Math.max(10, Math.min(1500, Math.round(cost / 5) * 5)),
    scale,
    grounded,
    twin,
    hover,
    material,
    tint,
    palette,
    effects,
    tags: [...tags]
  };
}

export function planRequest({ text, aiJson, signal, onProgress, maxRetries = 2 } = {}) {
  const fallback = localPlan(text);
  // Yapay zekâ yoksa ağ çağrısı yok; doğrudan yerel plan.
  if (!aiJson) return { plan: fallback, attempts: 0, fallbackUsed: true };
  return import('./agents.js').then(({ runJsonAgent, PLANNER_PROMPT }) =>
    runJsonAgent({
      name: 'planner',
      aiJson,
      signal,
      onProgress,
      maxRetries,
      prompt: PLANNER_PROMPT({ text: fallback.request }),
      repairPrompt: (error) => PLANNER_PROMPT({ text: fallback.request, error }),
      validate: (raw) => {
        const plan = normalizePlan(raw, fallback);
        if (plan.source !== 'ai') return { ok: false, error: 'Geçersiz plan; yerel plan kullanılacak.' };
        return { ok: true, value: plan };
      }
    }).then((result) => ({
      plan: result.value || fallback,
      attempts: result.attempts,
      fallbackUsed: !result.value,
      error: result.error || null
    }))
  );
}

export { ALLOWED_KINDS, MODIFIER_BY_ID, ENTITY_BY_ID };
