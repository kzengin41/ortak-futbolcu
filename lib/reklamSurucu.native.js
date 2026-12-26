// ============================================================================
// REKLAM SÜRÜCÜSÜ (telefon) — 26 Aralık 2026
// react-native-google-mobile-ads'e dokunan TEK dosya. Yerel modül yoksa (Expo Go)
// ya da reklam birimi boşsa sessizce "reklam yok" der; oyun hiçbir zaman reklama
// takılmaz: goster() her durumda sonuçlanır.
//
// Yalnız KİŞİSELLEŞTİRİLMEMİŞ reklam istenir: iOS'ta izleme izni sorulmaz, oyuncunun
// ilgi alanı kullanılmaz. İçerik sınırı PG (13+ kitle).
// ============================================================================
import { Platform } from "react-native";
import { REKLAM_BIRIMLERI } from "./reklamKimlikleri";

const ISTEK = { requestNonPersonalizedAdsOnly: true };
const TEKRAR_MS = [30000, 60000, 120000, 300000];   // yüklenemezse artan beklemeyle yeniden
const ACILMA_SINIRI_MS = 5000;                      // gösterme çağrısından sonra bu sürede açılmazsa vazgeç
const OMUR_MS = 55 * 60000;                         // Google: yüklenen reklam 1 saat geçerli

let M = null;               // kütüphane
let kurulum = null;
let degisti = () => {};
const yuva = {};            // tur → { reklam, hazir, zaman, deneme, bekleyen }

function birim(tur) {
  if (__DEV__ || process.env.EXPO_PUBLIC_REKLAM_TEST === "1") return tur === "odullu" ? M.TestIds.REWARDED : M.TestIds.INTERSTITIAL;
  return (REKLAM_BIRIMLERI[Platform.OS] || {})[tur] || "";
}

function yukle(tur) {
  const y = yuva[tur] || (yuva[tur] = { deneme: 0 });
  const kimlik = birim(tur);
  if (!kimlik) return;
  if (y.bekleyen) { clearTimeout(y.bekleyen); y.bekleyen = null; }
  try { if (y.reklam) y.reklam.destroy(); } catch (e) {}
  const Sinif = tur === "odullu" ? M.RewardedAd : M.InterstitialAd;
  const reklam = Sinif.createForAdRequest(kimlik, ISTEK);
  Object.assign(y, { reklam, hazir: false, olay: null });
  reklam.addAdEventsListener(({ type }) => {
    if (y.reklam !== reklam) return;
    if (type === M.AdEventType.LOADED || type === M.RewardedAdEventType.LOADED) {
      Object.assign(y, { hazir: true, zaman: Date.now(), deneme: 0 });
      degisti();
    } else if (y.olay) {
      y.olay(type);                                  // gösterim sırasında: goster() dinliyor
    } else if (type === M.AdEventType.ERROR) {
      y.hazir = false;
      degisti();
      const ms = TEKRAR_MS[Math.min(y.deneme++, TEKRAR_MS.length - 1)];
      y.bekleyen = setTimeout(() => yukle(tur), ms);
    }
  });
  reklam.load();
}

// İzin (Avrupa Ekonomik Alanı) → SDK → iki reklamı önceden yükle. Dönüş: reklam istenebilir mi.
export function kur(degisince) {
  degisti = degisince || degisti;
  if (!kurulum) {
    kurulum = (async () => {
      M = require("react-native-google-mobile-ads");
      if (!birim("odullu") && !birim("gecis")) return false;
      // İzin sorulamazsa (internet yok) önceki oturumun izni geçerli olabilir: karar canRequestAds'in.
      try { await M.AdsConsent.gatherConsent(); } catch (e) {}
      const { canRequestAds } = await M.AdsConsent.getConsentInfo();
      if (!canRequestAds) return false;
      const sdk = M.default();
      await sdk.setRequestConfiguration({ maxAdContentRating: M.MaxAdContentRating.PG });
      await sdk.initialize();
      yukle("odullu");
      yukle("gecis");
      return true;
    })().catch(() => false).then((oldu) => {
      if (!oldu) kurulum = null;                     // sonraki çağrıda yeniden denenir
      return oldu;
    });
  }
  return kurulum;
}

export function hazirMi(tur) {
  const y = yuva[tur];
  if (!y || !y.hazir) return false;
  if (Date.now() - y.zaman > OMUR_MS) { yukle(tur); return false; }
  return true;
}

export function goster(tur) {
  if (!hazirMi(tur)) return Promise.resolve({ gosterildi: false, kazandi: false });
  const y = yuva[tur];
  y.hazir = false;
  degisti();
  return new Promise((coz) => {
    let acildi = false, kazandi = false, bitti = false;
    const bitir = () => {
      if (bitti) return;
      bitti = true;
      clearTimeout(sinir);
      yukle(tur);                                    // sıradaki reklam şimdiden
      coz({ gosterildi: acildi, kazandi });
    };
    const sinir = setTimeout(() => { if (!acildi) bitir(); }, ACILMA_SINIRI_MS);
    y.olay = (type) => {
      if (type === M.AdEventType.OPENED) acildi = true;
      else if (type === M.RewardedAdEventType.EARNED_REWARD) kazandi = true;
      else if (type === M.AdEventType.ERROR) bitir();
      // Ödül olayı kapanışın hemen ardından gelebilir: kısa pay bırak.
      else if (type === M.AdEventType.CLOSED) setTimeout(bitir, tur === "odullu" && !kazandi ? 400 : 0);
    };
    Promise.resolve().then(() => y.reklam.show()).catch(bitir);
  });
}

// Avrupa Ekonomik Alanı'nda oyuncu verdiği izni sonradan değiştirebilmeli (Ayarlar › Gizlilik).
export async function izinTercihiGerekli() {
  try {
    M = M || require("react-native-google-mobile-ads");
    return (await M.AdsConsent.getConsentInfo()).privacyOptionsRequirementStatus === "REQUIRED";
  } catch (e) {
    return false;
  }
}

export async function izinTercihiAc() {
  try { await M.AdsConsent.showPrivacyOptionsForm(); } catch (e) {}
}
