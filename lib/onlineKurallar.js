// ============================================================================
// ONLINE MAÇ KURALLARI — Paket 49 (15 Aralık 2026)
//
// Kerem: "xox'te online katlamalı yapamadım. xox de dahil olmak üzere online
// eşleştirmede tüm ayarlar daha göz önünde bir butonla vs yapılabilmeli. yine
// xox için bir oyuncu sadece 1 kere mi girilebilsin diye bu ayarlarda
// bakabiliyor olmalıyız." — Dereceli için: "arkadaş odasında odayı kuran
// seçsin. tamamen rastgele modda da yine seçilebilsin ama çok az etki etsin."
//
// ESKİ: kurallar yalnız XOX arkadaş odasında, rakip GELMEDEN bekleme
// ekranında seçilebiliyordu (arkadaş hızlı katılınca ayar paneli kayboluyordu
// — "katlamalı yapamadım"ın sebebi). Diğer modların kuralları sabitti.
// YENİ: her online mod ailesinin kuralları burada. Başlat penceresindeki
// "MAÇ AYARLARI" düğmesi bunları düzenler ve cihazda saklar (settings.onlineKurallar).
// Odayı KURAN (oyuncu 1 = host) kendi kurallarını odaya yazar (rooms.kurallar);
// maç o kurallarla oynanır, katılan taraf maç başında görür.
// Dereceli (rastgele) maçta kurallar STANDART değilse sunucu puan değişimini
// dörde böler ve ±5 ile sınırlar (supabase/paket49_kurallar.sql).
// Ortak Kulüp · Kulüp × Kulüp online maçı sunucuda oynanıyor (tur üretimi ve
// cevap kontrolü sunucu fonksiyonlarında) — o modda şimdilik kural ayarı yok.
// ============================================================================
import { _t } from "./dil";
import { CALMA_KURALLARI, TEKRAR_SECENEKLERI } from "./gridGame";

const sn = (n) => _t("{0} sn", [n]);
const evetHayir = [{ deger: false, etiket: _t("Kapalı") }, { deger: true, etiket: _t("Açık") }];

// Her alan: { alan, etiket, secenekler: [{deger, etiket}], standart, not?(deger) }
export const KURAL_AILELERI = {
  xox: {
    ad: _t("Futbolcu XOX"),
    alanlar: [
      { alan: "zorluk", etiket: _t("ZORLUK"), standart: 4,
        secenekler: [2, 4, 6, 8].map((z) => ({ deger: z, etiket: z <= 2 ? _t("Kolay") : z <= 4 ? _t("Normal") : z <= 6 ? _t("Zor") : _t("Çok zor") })) },
      { alan: "calma", etiket: _t("ÇALMA KURALI"), standart: "kapali", secenekler: CALMA_KURALLARI,
        not: (d) => (d === "katlama" ? _t("Kare kapılınca sahibi hemen geri almayı dener; biri bilemeyene kadar sürer.")
          : d === "hak" ? _t("Herkesin 3 çalma hakkı var.") : _t("Alınan kare bir daha el değiştirmez.")) },
      { alan: "uzatma", etiket: _t("UZATMA"), standart: false, secenekler: evetHayir,
        not: (d) => (d ? _t("Tahta çizgisiz dolarsa yeni ızgarayla bir tur daha.") : _t("Tahta çizgisiz dolarsa berabere.")) },
      { alan: "tekKullanim", etiket: _t("FUTBOLCU TEKRARI"), standart: false, secenekler: TEKRAR_SECENEKLERI,
        not: (d) => (d ? _t("Bir futbolcu maçta yalnız bir kez söylenebilir.") : _t("Aynı futbolcu farklı karelerde tekrar söylenebilir.")) },
      { alan: "sure", etiket: _t("HAMLE SÜRESİ"), standart: 30, secenekler: [20, 30, 45, 60].map((d) => ({ deger: d, etiket: sn(d) })) },
    ],
  },
  ulke: {
    ad: _t("Kulüp × Ülke"),
    alanlar: [
      { alan: "hedef", etiket: _t("KAÇ PUANDA BİTER"), standart: 5, secenekler: [3, 5, 7].map((d) => ({ deger: d, etiket: String(d) })) },
      { alan: "sure", etiket: _t("TUR SÜRESİ"), standart: 25, secenekler: [15, 25, 40].map((d) => ({ deger: d, etiket: sn(d) })) },
    ],
  },
  draft: {
    ad: _t("Takımı Sen Seç"),
    alanlar: [
      { alan: "hedef", etiket: _t("KAÇ PUANDA BİTER"), standart: 5, secenekler: [3, 5, 7].map((d) => ({ deger: d, etiket: String(d) })) },
      { alan: "sure", etiket: _t("YARIŞ SÜRESİ"), standart: 30, secenekler: [20, 30, 45].map((d) => ({ deger: d, etiket: sn(d) })) },
    ],
  },
  five: {
    ad: _t("5 Kulüp"),
    alanlar: [
      { alan: "tur", etiket: _t("TUR SAYISI"), standart: 3, secenekler: [3, 5].map((d) => ({ deger: d, etiket: String(d) })) },
      { alan: "sure", etiket: _t("CEVAP SÜRESİ"), standart: 40, secenekler: [30, 40, 60].map((d) => ({ deger: d, etiket: sn(d) })) },
    ],
  },
  letter: {
    ad: _t("İlk Harften Bul"),
    alanlar: [
      { alan: "hedef", etiket: _t("KAÇ PUANDA BİTER"), standart: 3, secenekler: [3, 5].map((d) => ({ deger: d, etiket: String(d) })) },
      { alan: "sure", etiket: _t("TUR SÜRESİ"), standart: 30, secenekler: [20, 30, 45].map((d) => ({ deger: d, etiket: sn(d) })) },
    ],
  },
  whoami: {
    ad: _t("Kim Bu Futbolcu?"),
    alanlar: [
      { alan: "tur", etiket: _t("TUR SAYISI"), standart: 5, secenekler: [3, 5, 7].map((d) => ({ deger: d, etiket: String(d) })) },
      { alan: "sure", etiket: _t("HAMLE SÜRESİ"), standart: 25, secenekler: [15, 25, 40].map((d) => ({ deger: d, etiket: sn(d) })) },
    ],
  },
  cizgi: {
    ad: _t("Uzun Çizgi"),
    alanlar: [
      { alan: "sure", etiket: _t("SÜRE"), standart: "normal",
        secenekler: [{ deger: "kisa", etiket: _t("Kısa") }, { deger: "normal", etiket: _t("Normal") }, { deger: "uzun", etiket: _t("Uzun") }],
        not: (d) => (d === "kisa" ? _t("Sürenin dörtte üçü (5×5: 2 dk 15 sn).") : d === "uzun" ? _t("Üçte bir fazla süre (5×5: 4 dk).") : _t("5×5: 3 dk · 4×4: 2,5 dk · 6×6: 3,5 dk.")) },
    ],
  },
};

export const CIZGI_SURE_CARPANI = { kisa: 0.75, normal: 1, uzun: 4 / 3 };

// game_mode → aile ("classic" sunucuda: null)
export function kuralAilesi(mod) {
  if (typeof mod !== "string") return null;
  if (mod === "xox" || mod.startsWith("xox-")) return "xox";
  if (mod === "cizgi" || mod.startsWith("cizgi-") || mod === "kombo" || mod.startsWith("kombo-")) return "cizgi";
  if (mod === "country") return "ulke";
  if (mod === "letter" || mod === "letter2") return "letter";
  if (mod === "draft" || mod === "five" || mod === "whoami") return mod;
  return null;
}

export function standartKurallar(aile) {
  const t = KURAL_AILELERI[aile];
  if (!t) return {};
  const k = {};
  for (const a of t.alanlar) k[a.alan] = a.standart;
  return k;
}

// Kayıtlı/gelen kuralları geçerli değerlerle tamamlar (bilinmeyen değer → standart).
export function kurallariTamamla(aile, kurallar) {
  const t = KURAL_AILELERI[aile];
  if (!t) return null;
  const k = {};
  for (const a of t.alanlar) {
    const d = kurallar ? kurallar[a.alan] : undefined;
    k[a.alan] = a.secenekler.some((s) => s.deger === d) ? d : a.standart;
  }
  return k;
}

export function ozelMi(aile, kurallar) {
  const t = KURAL_AILELERI[aile];
  if (!t || !kurallar) return false;
  return t.alanlar.some((a) => kurallar[a.alan] !== undefined && kurallar[a.alan] !== a.standart);
}

// "Katlamalı · Uzatma açık" — yalnız standarttan farklı alanlar.
export function kuralOzeti(aile, kurallar, { hepsi = false } = {}) {
  const t = KURAL_AILELERI[aile];
  if (!t || !kurallar) return "";
  const parca = [];
  for (const a of t.alanlar) {
    const d = kurallar[a.alan];
    if (d === undefined || (!hepsi && d === a.standart)) continue;
    const s = a.secenekler.find((x) => x.deger === d);
    if (!s) continue;
    const ad = a.etiket.charAt(0) + a.etiket.slice(1).toLocaleLowerCase("tr");
    parca.push(typeof d === "boolean" || a.alan === "calma" ? (a.alan === "calma" ? s.etiket : `${ad}: ${s.etiket}`) : `${ad}: ${s.etiket}`);
  }
  return parca.join(" · ");
}

// Reducer'lar için: durumdaki kural ya da standart.
export function kural(durum, aile, alan) {
  const k = durum && durum.kurallar;
  if (k && k[alan] !== undefined) return k[alan];
  const t = KURAL_AILELERI[aile];
  const a = t && t.alanlar.find((x) => x.alan === alan);
  return a ? a.standart : undefined;
}

// Cihazda saklanan seçimler (settings.onlineKurallar[aile]).
export function kayitliKurallar(settings, aile) {
  const hepsi = (settings && settings.onlineKurallar) || {};
  return kurallariTamamla(aile, hepsi[aile] || {});
}
export function kuralKaydet(settings, setSetting, aile, alan, deger) {
  const hepsi = { ...((settings && settings.onlineKurallar) || {}) };
  hepsi[aile] = { ...(hepsi[aile] || {}), [alan]: deger };
  return setSetting("onlineKurallar", hepsi);
}

// Ekranlar: odanın kuralları (yalnız host kullanır; misafir durumla alır).
export function odaKurallari(room) {
  if (!room) return null;
  const aile = kuralAilesi(room.gameMode);
  if (!aile || !room.kurallar) return null;
  return kurallariTamamla(aile, room.kurallar);
}
