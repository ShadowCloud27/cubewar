// Ajan çağrıları. Sağlayıcı/API anahtarı burada YOKTUR.
// Tek sözleşme: async function aiJson(prompt) -> Promise<object>.
// Dönen JSON asla çalıştırılmaz; yalnızca doğrulanıp güvenli şemaya çevrilir.

import { behaviorList, getAllowedKinds } from './data.js';
import { fold } from './text.js';

const KIND_LIST = getAllowedKinds().join('|');
const BEHAVIOR_IDS = behaviorList().map((entry) => entry.id).join(', ');

export function PLANNER_PROMPT({ text, error } = {}) {
  return `[CUBEMIND:PLANNER]
Sen CUBEWAR'ın planlayıcı ajanısın. Kullanıcının isteğini anla ve SADECE JSON döndür.
Türler: ${KIND_LIST}. Bilinmeyen isteği "prop" yap; asla varsayılan "gun" verme.
İsim/kişi/anime karakterleri (zoro, luffy, godzilla, titan) insansı/yaratık olur.
{"kind":"launcher|gun|melee|pet|vehicle|building|power|...","behaviorId":"launcher|minigun|sword|tank|...","entityId":"lion|zoro|godzilla|null","modifiers":["ice","double","giant"],"confidence":0.0}
Örnek: "aslan atan silah" -> {"kind":"launcher","behaviorId":"launcher","entityId":"lion","modifiers":[],"confidence":0.92}
Örnek: "zoro" -> {"kind":"pet","behaviorId":"humanoid","entityId":"zoro","modifiers":[],"confidence":0.95}
Örnek: "zımbırtı makinesi" -> {"kind":"prop","behaviorId":"prop","entityId":null,"modifiers":[],"confidence":0.35}
${error ? `Önceki hata: ${String(error).slice(0, 160)}. Düzelt ve yalnızca JSON ver.\n` : ''}İstek: ${String(text || '').slice(0, 500)}`;
}

export function BEHAVIOR_PROMPT({ plan, error } = {}) {
  return `[CUBEMIND:BEHAVIOR]
Sen CUBEWAR'ın kod/davranış ajanısın. Planlayıcının türünü değiştirme; SADECE JSON döndür.
Geçerli behaviorId: ${BEHAVIOR_IDS}.
{"behaviorId":"planlayıcının verdiği kimlik","name":"kısa ad","stats":{"damage":0,"cooldown":0.5,"speed":60,"range":45,"splash":0,"hp":0,"spd":0,"shoot":0,"ranged":0,"chain":0,"teleport":0,"shield":0},"effects":[],"projectile":null}
Kurallar: minigun hızlı/zayıf, sniper yavaş/güçlü, launcher canlı fırlatır, tank zırhlı/sürülür, duvar yere inşa edilir. Değerleri tabloya uygun ve dengeli tut.
Örnek: {"behaviorId":"minigun","stats":{"damage":7,"cooldown":0.065,"speed":75,"range":55,"spread":0.12},"effects":[],"projectile":{"kind":"bullet","speed":75,"gravity":-1,"count":1}}
Plan: ${JSON.stringify(plan || {}).slice(0, 1800)}
${error ? `Önceki hata: ${String(error).slice(0, 160)}. Yalnızca geçerli JSON ver.\n` : ''}`;
}

export function VISUAL_PROMPT({ plan, error } = {}) {
  return `[CUBEMIND:VISUAL]
Sen CUBEWAR'ın görsel ajanısın. İsteği küp modeline çevir; SADECE JSON döndür.
{"name":"ad","parts":[[w,h,d,x,y,z,"#rrggbb"]],"partMeta":[{"joint":"root","material":"metal"}],"rig":{"type":"biped|quadruped|vehicle|held|static","joints":[{"id":"hipL","parent":"root","parts":[0]}],"animation":{"walk":{"style":"biped","stride":0.5}}}}
Kurallar: 40-80 parça, ön +z, yukarı +y, taban y=0 (yere basan modellerde). Bacak/ayak/kol aynı zincirde; her parça bir eklem etiketi taşısın. Hayvanlarda kafa/kuyruk/bacak otomatik iskelete bağlanır. Malzeme: metal, wood, stone, organic, cloth, glass, glow. Havada parça bırakma.
Örnek (şema için kısaltıldı; sen 40-80 parça üret): {"name":"Kısa Kılıç","parts":[[0.08,0.04,1.2,0,0,0.6,"#dfe7ef"],[0.36,0.06,0.08,0,0,0,"#ffcc00"],[0.1,0.1,0.3,0,0,-0.22,"#6b4b2a"]],"partMeta":[{"joint":"blade","material":"metal"},{"joint":"guard","material":"metal"},{"joint":"grip","material":"wood"}],"rig":{"type":"held","root":"root","joints":[{"id":"root","parent":null,"parts":[0,1,2],"pivot":[0,0,0]}],"limbs":[],"animation":{}}}
Plan: ${JSON.stringify(plan || {}).slice(0, 1800)}
Şablon: ${plan?.template || 'prop'}, tür: ${plan?.kind || 'prop'}, ölçü: ${plan?.height || 'normal'}.
${error ? `Önceki hata: ${String(error).slice(0, 160)}. Düzelt ve yalnızca JSON ver.\n` : ''}`;
}

export function REPAIR_PROMPT(original, error) {
  return `${original}\nJSON hatası: ${String(error).slice(0, 200)}. Aynı şemayı koru, sadece geçerli JSON döndür.`;
}

export function abortError() {
  const error = new Error('CubeMind isteği iptal edildi');
  error.name = 'AbortError';
  return error;
}

export function throwIfAborted(signal) {
  if (signal?.aborted) throw abortError();
}

export function raceAbort(promise, signal) {
  if (!signal) return Promise.resolve(promise);
  if (signal.aborted) return Promise.reject(abortError());
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      cleanup();
      reject(abortError());
    };
    const cleanup = () => signal.removeEventListener('abort', onAbort);
    signal.addEventListener('abort', onAbort, { once: true });
    Promise.resolve(promise).then(
      (value) => { cleanup(); resolve(value); },
      (error) => { cleanup(); reject(error); }
    );
  });
}

// Savunmalı JSON onarımı: kod çiti, açıklama, yorum, sonda virgül, tek tırnak
// ve kapanmamış parantezleri temizler. Kod çalıştırmaz (eval yok).
function repairJsonText(input) {
  let text = String(input || '').trim();
  text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  const first = text.indexOf('{');
  const last = text.lastIndexOf('}');
  if (first >= 0 && last > first) text = text.slice(first, last + 1);
  else if (first >= 0) text = text.slice(first);
  text = text.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  // Tek tırnaklı anahtar/değerleri çift tırnağa çevir (kaçışları koru).
  text = text.replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, '"$1"');
  text = text.replace(/,\s*([}\]])/g, '$1');
  // Kapanmamış parantezleri tamamla.
  const opens = [/\{/g, /\[/g];
  const closes = [/\}/g, /\]/g];
  const stack = [];
  let inString = false;
  let escaped = false;
  for (const ch of text) {
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{' || ch === '[') stack.push(ch);
    else if (ch === '}' || ch === ']') stack.pop();
  }
  if (inString) text += '"';
  while (stack.length) text += stack.pop() === '{' ? '}' : ']';
  return text;
}

export function coerceJson(raw) {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(repairJsonText(raw));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('nesne değil');
      }
      return parsed;
    } catch {
      throw new Error('Ajan JSON nesnesi döndürmedi');
    }
  }
  throw new Error('Ajan JSON nesnesi döndürmedi');
}

// İlk çağrı + en fazla 2 onarım denemesi. Hepsi başarısızsa null döner;
// çağıran taraf güvenli yerel yedeği kullanır.
export async function runJsonAgent({
  name, aiJson, prompt, repairPrompt, validate,
  signal, onProgress, maxRetries = 2
} = {}) {
  let lastError = null;
  const attempts = Math.max(0, Math.min(2, Number(maxRetries) || 0)) + 1;
  for (let attempt = 0; attempt < attempts; attempt++) {
    throwIfAborted(signal);
    onProgress?.({
      phase: name,
      pct: name === 'planner' ? 12 + attempt * 4 : 45 + attempt * 4,
      attempt: attempt + 1,
      message: attempt ? `${name}: onarım denemesi ${attempt}` : `${name}: çalışıyor`
    });
    try {
      const request = attempt === 0 ? prompt : repairPrompt(lastError);
      const raw = await raceAbort(aiJson(request), signal);
      throwIfAborted(signal);
      const parsed = coerceJson(raw);
      const result = validate(parsed);
      if (result?.ok) return { value: result.value, attempts: attempt + 1, error: null };
      lastError = result?.error || new Error('Ajan çıktısı doğrulanamadı');
    } catch (error) {
      if (error?.name === 'AbortError') throw error;
      lastError = error;
    }
  }
  return { value: null, attempts, error: lastError };
}

export function isProbablyTurkish(text) {
  return /[çğıöşü]/i.test(String(text || '')) || /\b(bir|ve|ile|atan|silah|buz|ates)\b/.test(fold(text));
}
