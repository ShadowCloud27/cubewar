// CubeMind v2 giriş noktası.
//
// Kullanım:
//   import { createCubeMind } from './server/cubemind/index.js';
//   const cubemind = createCubeMind({ aiJson: async (prompt) => ({...}) });
//   const result = await cubemind.design('buz çift dev tank');
//
// Tek AI sözleşmesi: aiJson(prompt) -> Promise<JSON nesnesi>.
// AI yoksa veya tüm denemeler başarısızsa güvenli yerel üretici çalışır.

import { behaviorEntry } from './data.js';
import { fold, stableHash, jsonClone, clamp } from './text.js';
import { applyModifiers, localPlan, normalizePlan } from './planner.js';
import { PLANNER_PROMPT, BEHAVIOR_PROMPT, VISUAL_PROMPT, runJsonAgent, throwIfAborted } from './agents.js';
import { buildLocalModel, sanitizeModel } from './visual.js';
import { audit } from './audit.js';
import { toGameSpec, toLegacyBlueprint } from './adapters.js';

export const CUBEMIND_VERSION = '2.0.0';

function safeProgress(onProgress, event) {
  if (typeof onProgress !== 'function') return;
  try {
    onProgress(event);
  } catch {
    // İlerleme geri çağrısı oyunu durdurmamalı.
  }
}

function behaviorChoice(raw, plan) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'davranış nesnesi değil' };
  }
  if (raw.behaviorId && !behaviorEntry(String(raw.behaviorId))) {
    return { ok: false, error: 'bilinmeyen behaviorId' };
  }
  if (raw.behaviorId && String(raw.behaviorId) !== plan.behaviorId) {
    return { ok: false, error: 'planlayıcının türü değiştirilemez' };
  }
  const stats = {};
  for (const [key, value] of Object.entries(raw.stats || {})) {
    if (Number.isFinite(Number(value))) stats[key] = Number(value);
  }
  const effects = Array.isArray(raw.effects)
    ? raw.effects.filter((effect) => effect && typeof effect === 'object' && effect.type)
    : plan.effects;
  return {
    ok: true,
    value: {
      stats,
      effects,
      projectile: raw.projectile && typeof raw.projectile === 'object' ? raw.projectile : null,
      name: typeof raw.name === 'string' ? raw.name.slice(0, 30) : null
    }
  };
}

function durationFor(plan) {
  if (plan.kind === 'power') return 1;
  if (plan.kind === 'pet' || plan.kind === 'vehicle') return 30;
  if (plan.kind === 'building' || plan.kind === 'turret' || plan.kind === 'trap') return 25;
  if (plan.kind === 'shield') return 12;
  return 8;
}

function categoryFor(plan) {
  if (plan.kind === 'pet') return 'companion';
  if (plan.kind === 'vehicle') return 'vehicle';
  if (plan.kind === 'building' || plan.kind === 'turret' || plan.kind === 'trap') return 'structure';
  if (plan.kind === 'shield') return 'defense';
  if (plan.kind === 'power') return 'power';
  return 'weapon';
}

function resultFrom({ plan, applied, model, aiUsed, warnings, attempts, cacheHit = false }) {
  const id = `cm_${stableHash(`${plan.normalized}:${plan.behaviorId}:${plan.modifiers.join(',')}`).toString(36)}`;
  const audited = { ...applied, stats: applied.stats, cost: applied.cost };
  const result = {
    id,
    version: CUBEMIND_VERSION,
    input: plan.request,
    normalized: plan.normalized,
    name: applied.name || plan.name,
    label: applied.name || plan.name,
    labelEn: applied.name || plan.name,
    kind: plan.kind,
    category: categoryFor(plan),
    behaviorId: plan.behaviorId,
    behavior: plan.behavior,
    template: plan.template,
    cost: audited.cost,
    duration: durationFor(plan),
    power: Math.round(audited.stats.damage * 10) / 10,
    stats: audited.stats,
    effects: audited.effects,
    projectile: audited.projectile,
    palette: audited.palette,
    modifiers: plan.modifiers,
    entityId: plan.entityId,
    spawn: plan.spawn,
    held: !!plan.held,
    grounded: !!audited.grounded,
    model: {
      parts: model.parts,
      partMeta: model.partMeta,
      rig: model.rig,
      palette: model.palette,
      materials: model.materials,
      bounds: model.bounds,
      forward: model.forward,
      up: model.up,
      scale: model.scale,
      grounded: model.grounded,
      twin: model.twin,
      template: model.template,
      partCount: model.parts.length
    },
    partCount: model.parts.length,
    rig: model.rig,
    aiUsed: !!aiUsed,
    source: aiUsed ? 'ai+local' : 'local',
    attempts: attempts || 0,
    warnings: warnings || [],
    cacheHit
  };
  result.game = toGameSpec(result);
  return result;
}

export function createCubeMind({ aiJson = null, cacheSize = 96, fallbackEnabled = true } = {}) {
  const cache = new Map();
  const inFlight = new Map();
  const stats = { hits: 0, misses: 0, calls: 0, fallbacks: 0, errors: 0 };

  function cacheGet(key) {
    const value = cache.get(key);
    if (!value) return null;
    // LRU: son kullanılan sona gelsin.
    cache.delete(key);
    cache.set(key, value);
    return jsonClone(value);
  }

  function cacheSet(key, value) {
    cache.set(key, jsonClone(value));
    while (cache.size > Math.max(8, cacheSize)) {
      const oldest = cache.keys().next().value;
      cache.delete(oldest);
    }
  }

  function localFallback(text, error = null) {
    const plan = localPlan(text);
    const applied = applyModifiers(plan);
    const local = buildLocalModel(plan, applied);
    const checked = audit({ plan, applied, model: local });
    const warnings = [...(checked.issues || [])];
    if (error) warnings.push(`AI kullanılamadı: ${String(error.message || error).slice(0, 160)}`);
    if (checked.severe) warnings.push('Yerel model denetimden geçemedi; ham model döndürüldü.');
    stats.fallbacks++;
    return resultFrom({
      plan: checked.plan,
      applied: checked.applied,
      model: checked.severe ? local : checked.model,
      aiUsed: false,
      warnings,
      attempts: 1
    });
  }

  async function generate(text, options = {}) {
    const signal = options.signal;
    throwIfAborted(signal);
    // Girdi sağlamlaştırma: kontrol karakterleri sil, 200 karakter sınırı.
    const rawText = String(text ?? '')
      .replace(/[\u0000-\u001f\u007f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 200);
    const key = fold(rawText);
    const bypass = !!options.bypassCache || options.forceLocal || !aiJson;
    if (!bypass) {
      const hit = cacheGet(key);
      if (hit) {
        stats.hits++;
        return { ...hit, cacheHit: true };
      }
    }
    if (!bypass && inFlight.has(key)) return inFlight.get(key);

    stats.misses++;
    const task = (async () => {
      try {
        safeProgress(options.onProgress, { phase: 'plan', pct: 5, message: 'Planlayıcı isteği çözümlüyor' });
        const local = localPlan(rawText);
        let plan = local;
        let attempts = 1;
        let planner = null;
        let behaviorResult = null;
        let visualResult = null;

        if (aiJson && !options.forceLocal) {
          stats.calls++;
          planner = await runJsonAgent({
            name: 'planner', aiJson, signal, maxRetries: options.maxRetries ?? 2,
            onProgress: options.onProgress,
            prompt: PLANNER_PROMPT({ text: rawText }),
            repairPrompt: (error) => PLANNER_PROMPT({ text: rawText, error: error?.message || error }),
            validate: (raw) => {
              const normalized = normalizePlan(raw, local);
              if (normalized.source !== 'ai') {
                return { ok: false, error: 'geçersiz plan; güvenli yerel plan korunacak' };
              }
              return { ok: true, value: normalized };
            }
          });
          attempts = planner.attempts;
          if (planner.value) plan = planner.value;
          else safeProgress(options.onProgress, { phase: 'planner-fallback', pct: 35, message: 'Plan yerel olarak tamamlandı' });
        }

        throwIfAborted(signal);
        let applied = applyModifiers(plan);
        safeProgress(options.onProgress, { phase: 'local-model', pct: 38, message: 'Yerel iskelet hazırlanıyor' });
        const localModel = buildLocalModel(plan, applied);

        let aiModel = null;
        let behavior = null;
        if (aiJson && !options.forceLocal) {
          [behaviorResult, visualResult] = await Promise.all([
            runJsonAgent({
              name: 'behavior', aiJson, signal, maxRetries: options.maxRetries ?? 2,
              onProgress: options.onProgress,
              prompt: BEHAVIOR_PROMPT({ plan }),
              repairPrompt: (error) => BEHAVIOR_PROMPT({ plan, error: error?.message || error }),
              validate: (raw) => behaviorChoice(raw, plan)
            }),
            runJsonAgent({
              name: 'visual', aiJson, signal, maxRetries: options.maxRetries ?? 2,
              onProgress: options.onProgress,
              prompt: VISUAL_PROMPT({ plan }),
              repairPrompt: (error) => VISUAL_PROMPT({ plan, error: error?.message || error }),
              validate: (raw) => sanitizeModel(raw, plan, localModel)
            })
          ]);
          behavior = behaviorResult.value;
          if (behavior) {
            applied = applyModifiers({
              ...plan,
              stats: { ...plan.stats, ...behavior.stats },
              effects: behavior.effects,
              projectile: behavior.projectile
            });
          }
          aiModel = visualResult.value;
        }

        throwIfAborted(signal);
        safeProgress(options.onProgress, { phase: 'audit', pct: 78, message: 'Denetçi modeli ve dengeyi kontrol ediyor' });
        let checked = audit({ plan, applied, model: aiModel || localModel });
        let aiUsed = !!(behavior || aiModel);
        if (checked.severe && aiModel) {
          // Yapay zekâ modeli onarılamadıysa güvenli yerel model.
          stats.fallbacks++;
          checked = audit({ plan, applied, model: localModel });
          aiUsed = !!behavior;
        }
        if (checked.severe) {
          if (!fallbackEnabled) throw new Error('CubeMind modeli doğrulanamadı');
          stats.fallbacks++;
          const safe = localFallback(rawText, new Error('denetim'));
          return { ...safe, cacheHit: false };
        }

        applied = checked.applied;
        plan = checked.plan;
        const warnings = [...(checked.issues || [])];
                if (behaviorResult?.error) warnings.push(`Davranış ajanı: ${behaviorResult.error.message || behaviorResult.error}`);
        if (visualResult?.error) warnings.push(`Görsel ajan: ${visualResult.error.message || visualResult.error}`);
        if (planResultError(planner)) warnings.push(`Planlayıcı: ${planResultError(planner)}`);

        const result = resultFrom({
          plan,
          applied,
          model: checked.model,
          aiUsed,
          warnings,
          attempts
        });
        safeProgress(options.onProgress, { phase: 'done', pct: 100, message: `${result.name} hazır` });
        if (!options.forceLocal) cacheSet(key, result);
        return result;
      } catch (error) {
        if (error?.name === 'AbortError') throw error;
        stats.errors++;
        if (!fallbackEnabled) throw error;
        return localFallback(rawText, error);
      } finally {
        inFlight.delete(key);
      }
    })();

    if (!bypass) inFlight.set(key, task);
    return task;
  }

  function planResultError(planner) {
    return planner?.error ? String(planner.error.message || planner.error) : '';
  }

  return {
    version: CUBEMIND_VERSION,
    design: generate,
    generate,
    plan: (text) => localPlan(text),
    clearCache: () => cache.clear(),
    cacheSize: () => cache.size,
    stats: () => ({ ...stats }),
    invalidate: (text) => cache.delete(fold(String(text ?? '')))
  };
}

export function planText(text) {
  return localPlan(text);
}

export { toGameSpec, toLegacyBlueprint };
