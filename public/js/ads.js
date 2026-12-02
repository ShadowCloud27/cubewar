// Reklam katmanı — yalnızca native kabukta (Android APK) çalışır.
// Web/PWA'da hiçbir şey yapmaz, hiçbir ağ isteği atmaz.
//
// Bu proje derleme (bundle) adımı kullanmadığı için eklenti, Capacitor'ün
// çalışma zamanı köprüsü üzerinden çağrılır: window.Capacitor.Plugins.AdMob.
//
// AdMob panelinden üretim kimliklerini alınca PROD.interstitial'i doldur;
// boşken Google'ın test reklamları gösterilir (Play'e yüklemeden önce doldur).
// Ana anahtar: ödeme/vergi bilgileri tamamlanıp AdMob yayına alınana kadar
// reklamlar KAPALI. Kapatınca hiçbir reklam isteği atılmaz, reklam düğmeleri
// gizlenir; oyunun kalanı aynen çalışır. Açmak için true yap.
export const ADS_ENABLED = false;

const PROD = {
  interstitial: 'ca-app-pub-5439721523018782/3046489135', // CubeWar Geçiş (maç sonu)
  rewarded: 'ca-app-pub-5439721523018782/1930129843' // CubeWar Ödüllü (+20 küp)
};

// Google'ın resmi test birimleri (developers.google.com/admob/android/test-ads)
const TEST_INTERSTITIAL = 'ca-app-pub-3940256099942544/1033173712';
const TEST_REWARDED = 'ca-app-pub-3940256099942544/5224354917';

const THROTTLE_MS = 3 * 60 * 1000; // en fazla 3 dakikada bir geçiş reklamı
const FIRST_DELAY_MS = 90 * 1000; // ilk 90 saniye reklam yok

let admob = null;
let ready = false;
let lastShown = 0;
let bootedAt = Date.now();

export function isNativeApp() {
  const cap = typeof window !== 'undefined' ? window.Capacitor : null;
  if (!cap) return false;
  return typeof cap.isNativePlatform === 'function' ? cap.isNativePlatform() : !!cap.isNative;
}

function plugin() {
  if (admob) return admob;
  const cap = typeof window !== 'undefined' ? window.Capacitor : null;
  const p = cap && cap.Plugins ? cap.Plugins.AdMob : null;
  // Bazı sürümlerde plugin proxy'si ilk erişimde oluşur; varsa tut.
  if (p && typeof p.initialize === 'function') admob = p;
  return admob;
}

function adUnit() {
  return PROD.interstitial || TEST_INTERSTITIAL;
}

export async function initAds() {
  if (!ADS_ENABLED) return false;
  if (!isNativeApp()) return false;
  const AdMob = plugin();
  if (!AdMob) {
    console.warn('AdMob eklentisi köprüde bulunamadı (npx cap sync android çalıştırıldı mı?)');
    return false;
  }
  try {
    await AdMob.initialize({ initializeForTesting: PROD.interstitial === '' });
    ready = true;
    bootedAt = Date.now();
    // AB/EEA onay formu (UMP). Yoksa sessizce geçilir.
    try {
      const info = await AdMob.requestConsentInfo();
      if (info && info.isConsentFormAvailable && info.status === 'REQUIRED') {
        await AdMob.showConsentForm();
      }
    } catch {
      /* onay katmanı yoksa oyunu engelleme */
    }
    return true;
  } catch (err) {
    console.warn('AdMob başlatılamadı:', err?.message || err);
    return false;
  }
}

// "Reklam izle" düğmesi: ödüllü video.
// Yalnız kullanıcı reklamı sonuna kadar izleyip ödülü kazandıysa true döner.
// Erken kapatılırsa false döner: ödül verilmez, düğmeye tekrar basınca yeni reklam açılır.
export async function showRewarded() {
  if (!ADS_ENABLED) return false;
  if (!ready) return false;
  const AdMob = plugin();
  if (!AdMob || typeof AdMob.addListener !== 'function') return false;
  const adId = PROD.rewarded || TEST_REWARDED;
  const handles = [];
  try {
    const result = await new Promise((resolve) => {
      let earned = false;
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      handles.push(
        AdMob.addListener('onRewardedVideoAdReward', () => {
          earned = true;
        })
      );
      handles.push(
        AdMob.addListener('onRewardedVideoAdDismissed', () => finish(earned))
      );
      handles.push(
        AdMob.addListener('onRewardedVideoAdFailedToShow', () => finish(false))
      );
      handles.push(
        AdMob.addListener('onRewardedVideoAdFailedToLoad', () => finish(false))
      );
      AdMob.prepareRewardVideoAd({ adId, isTesting: !PROD.rewarded })
        .then(() => AdMob.showRewardVideoAd())
        .catch((err) => {
          console.warn('Ödüllü reklam gösterilemedi:', err?.message || err);
          finish(false);
        });
    });
    return result === true;
  } catch (err) {
    console.warn('Ödüllü reklam hatası:', err?.message || err);
    return false;
  } finally {
    for (const h of handles) {
      try {
        h?.remove?.();
      } catch {
        /* yoksay */
      }
    }
  }
}

// Tur sonunda çağrılır: hazırsa geçiş reklamı gösterir, değilse hiçbir şey yapmaz.
export async function maybeShowInterstitial() {
  if (!ADS_ENABLED) return false;
  if (!ready) return false;
  if (Date.now() - bootedAt < FIRST_DELAY_MS) return false;
  if (Date.now() - lastShown < THROTTLE_MS) return false;
  const AdMob = plugin();
  if (!AdMob) return false;
  try {
    await AdMob.prepareInterstitial({ adId: adUnit(), isTesting: PROD.interstitial === '' });
    await AdMob.showInterstitial();
    lastShown = Date.now();
    return true;
  } catch (err) {
    console.warn('Geçiş reklamı gösterilemedi:', err?.message || err);
    return false;
  }
}
