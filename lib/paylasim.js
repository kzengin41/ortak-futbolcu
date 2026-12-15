// ============================================================================
// PAYLAŞIM BAĞLANTISI — Paket 49 (15 Aralık 2026)
// Kerem: "herhangi bir şeyi (örneğin oyun oda linkini) paylaş dediğimizde
// uygulamayı indirtecek bir link ile gönderilmeli."
//
// Tek "akıllı" adres: docs/indir/index.html (GitHub Pages). Telefon iPhone ise
// App Store'a, Android ise Google Play'e yönlendirir; masaüstünde iki düğme
// gösterir. ?oda=KOD / ?meydan=KOD / ?hk=KOD ile gelinirse kodu büyük yazar ve
// "uygulamada nereye yazılacağını" söyler (uygulamada henüz derin bağlantı
// yok — o, yeni bir native build ister).
// Web sitesi kurulunca da aynı adres çalışmaya devam etmeli.
// ============================================================================
import { _t } from "./dil";

export const INDIR_URL = "https://kzengin41.github.io/ortak-futbolcu/indir/";
export const APP_STORE_URL = "https://apps.apple.com/tr/app/id6824947179";
export const PLAY_URL = "https://play.google.com/store/apps/details?id=com.kerem.ortakfutbolcu";

// tur: "oda" | "meydan" | "hk" (Hayatta Kal meydan okuması)
export function indirLinki(tur = null, kod = null) {
  if (!tur || !kod) return INDIR_URL;
  return `${INDIR_URL}?${tur}=${encodeURIComponent(String(kod).trim().toUpperCase())}`;
}

// Mesajın sonuna indirme satırı (zaten bir indir bağlantısı varsa eklemez).
export function paylasimaEkle(metin, { tur = null, kod = null } = {}) {
  const m = String(metin || "").trimEnd();
  if (m.includes(INDIR_URL)) return m;
  return `${m}\n\n📲 ${_t("Uygulamayı indir:")} ${indirLinki(tur, kod)}`;
}

// Online oda daveti.
export function davetMetni({ mod, kod }) {
  return paylasimaEkle(
    _t("⚽ 3-2-1: Bitir İşi — benimle online {0} oyna!\nUygulamada Online → Kodla Katıl: {1}", [mod || "", kod]),
    { tur: "oda", kod }
  );
}
