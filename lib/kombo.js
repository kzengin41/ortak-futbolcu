// ============================================================================
// COMBO — Paket 50 (16 Aralık 2026) · Uzun Çizgi'nin alternatif modu
// Kerem: "uzun çizgi modunda bir alternatif mod da şu olacak: yan yana
// takımlardan aynısında oynamış adamı tek seferde combo yapacaksın. mesela
// gs bjk fb ts var Burak yılmazı yapıştıracak."
// Kararları: düz çizgi (satır/sütun/çapraz, boşluksuz yan yana); puan
// uzunluğa göre artan; kareler açık kalır (yalnız aynı futbolcu iki kez
// söylenemez); giriş "ikisi de": ismi yaz → oyun en uzun combosunu bulur,
// ya da önce kareleri seç → o kareler denenir.
// Paket 51 (Kerem: "sadece seçilen takımları kabul edecek şekilde
// güncelleyelim. örneğin kral burak yılmaz'ın oynadığı 5 takım yan yana, kişi
// 4'ünü seçtiyse sadece 4ünün puanını kazansın. online'da da olacak") —
// SEÇİM ZORUNLU: önce kareler seçilir, yalnız seçilen kareler sayılır. Oyun
// artık en uzun combo'yu kendisi aramıyor.
//
// KURALLAR
//   • N×N kulüp tahtası (5×5 ya da 6×6). İki oyuncu aynı tahtada, aynı anda,
//     birbirinden bağımsız oynar (online; antrenmanda tek kişi).
//   • Önce düz bir çizgide yan yana en az 2 kare seçersin, sonra bir futbolcu
//     yazarsın: seçtiğin kulüplerin HEPSİNDE oynamışsa o kareler combo olur.
//     Futbolcu seçmediğin komşu karelerde de oynamış olsa yalnız seçtiklerin sayılır.
//   • Puan: 2 kare 1, 3 kare 3, 4 kare 6, 5 kare 10, 6 kare 15 (L·(L−1)/2).
//   • Aynı futbolcu maçta bir kez. Kareler tekrar kullanılabilir.
//   • Combo çıkmayan (veri setinde olan) isim 5 sn yer; bilinmeyen isim cezasız.
//   • Toplam süre Uzun Çizgi ile aynı (5×5: 3 dk, 6×6: 3,5 dk; online süre
//     kuralı kısa/normal/uzun). Süre bitince ya da ikiniz de "Bitir" deyince
//     puanı çok olan kazanır; eşitse en uzun combo, o da eşitse combo sayısı.
// Ağ: lib/onlineRoom.js. SAF dosya — veri işleri `baglam` ile gelir (t69).
// ============================================================================
import { canonicalClub, canonicalClubSet } from "./clubAliases";
import { SURE_SN, YANLIS_CEZA_SN, SURE_PAYI_MS, duzCizgiler } from "./uzunCizgi";
import { CIZGI_SURE_CARPANI } from "./onlineKurallar";

export const KOMBO_BOYLAR = [5, 6];
export const KOMBO_BOY = 5;
export { YANLIS_CEZA_SN };
const pk = (n) => `p${n}`;

export const komboMu = (mod) => typeof mod === "string" && (mod === "kombo" || mod.startsWith("kombo-"));
export function komboBoyModdan(mod) {
  const m = /^kombo-(\d)$/.exec(String(mod || ""));
  const n = m ? Number(m[1]) : KOMBO_BOY;
  return KOMBO_BOYLAR.includes(n) ? n : KOMBO_BOY;
}
export const komboPuani = (L) => (L >= 2 ? (L * (L - 1)) / 2 : 0);

// ---------------------------------------------------------------- combo bulma
// Kareler bir düz çizgide boşluksuz yan yana mı? Öyleyse çizgi sırasıyla döner.
export function duzParcaMi(n, kareler) {
  const k = [...new Set(kareler || [])];
  if (k.length < 2) return null;
  for (const hat of duzCizgiler(n)) {
    const yer = k.map((i) => hat.indexOf(i));
    if (yer.some((y) => y < 0)) continue;
    const sirali = [...yer].sort((a, b) => a - b);
    if (sirali[sirali.length - 1] - sirali[0] === sirali.length - 1) return sirali.map((y) => hat[y]);
  }
  return null;
}

// Oyuncunun tahtadaki combosu. secili verilirse yalnız o parça denenir.
// Dönüş: { kareler } (en az 2) ya da null.
export function komboBul(oyuncu, tahta, n, secili = null) {
  if (!oyuncu) return null;
  const s = canonicalClubSet(oyuncu.clubs || []);
  const var_ = (i) => s.has(canonicalClub(tahta[i]));
  if (secili && secili.length >= 2) {
    const parca = duzParcaMi(n, secili);
    return parca && parca.every(var_) ? { kareler: parca } : null;
  }
  let enIyi = null;
  for (const hat of duzCizgiler(n)) {
    let bas = -1;
    for (let j = 0; j <= hat.length; j++) {
      const icinde = j < hat.length && var_(hat[j]);
      if (icinde && bas < 0) bas = j;
      if (!icinde && bas >= 0) {
        const uz = j - bas;
        if (uz >= 2 && (!enIyi || uz > enIyi.kareler.length)) enIyi = { kareler: hat.slice(bas, j) };
        bas = -1;
      }
    }
  }
  return enIyi;
}

// ---------------------------------------------------------------- durum
function bosOyuncu() {
  return { puan: 0, kombolar: [], kullanilan: [], dogru: 0, yanlis: 0, ceza: 0, bitti: false };
}

export function baslangicDurumu(n = KOMBO_BOY, { macNo = 0, tek = false } = {}) {
  return {
    tur: "kombo",
    faz: "hazirlik",          // hazirlik | oyun | macSonu | hata
    n,
    tek,
    macNo,
    tahta: [],
    sureSn: SURE_SN[n] || SURE_SN[KOMBO_BOY],
    baslangic: 0,
    oyuncular: { p1: bosOyuncu(), p2: bosOyuncu() },
    sonOlay: null,
    rovansIstek: [],
  };
}

export const enUzun = (o) => ((o && o.kombolar) || []).reduce((m, k) => Math.max(m, k.kareler.length), 0);

export function kalanSn(durum, kim, simdi) {
  if (!durum || durum.faz !== "oyun") return 0;
  const o = durum.oyuncular[pk(kim)];
  const gecen = Math.max(0, (simdi - durum.baslangic) / 1000);
  return Math.max(0, Math.min(durum.sureSn, durum.sureSn - gecen - (o ? o.ceza : 0)));
}

function oyuncuBittiMi(durum, kim, simdi, pay = 0) {
  const o = durum.oyuncular[pk(kim)];
  return o.bitti || kalanSn(durum, kim, simdi - pay) <= 0;
}

function bitisKontrol(durum, simdi) {
  if (durum.faz !== "oyun") return durum;
  const kimler = durum.tek ? [1] : [1, 2];
  if (kimler.every((k) => oyuncuBittiMi(durum, k, simdi, SURE_PAYI_MS))) return { ...durum, faz: "macSonu" };
  return durum;
}

function oyuncuGuncelle(durum, kim, o, sonOlay) {
  const n = ((durum.sonOlay && durum.sonOlay.n) || 0) + 1;
  return { ...durum, oyuncular: { ...durum.oyuncular, [pk(kim)]: o }, sonOlay: { ...sonOlay, kimden: kim, n } };
}

// baglam: { tahtaUret(n) -> string[] | null, oyuncuBul(metin) -> oyuncu | null, simdi() -> ms }
export function aksiyonuIsle(durum, aksiyon, kimden, baglam = {}) {
  const r = isle(durum, aksiyon, kimden, baglam);
  if (!r || r === durum) return r;
  return { ...r, hostSaat: baglam.simdi ? baglam.simdi() : Date.now() };
}

function isle(durum, aksiyon, kimden, baglam) {
  if (!durum || !aksiyon) return null;
  const simdi = baglam.simdi ? baglam.simdi() : Date.now();
  const kim = kimden === 2 ? 2 : 1;
  switch (aksiyon.tip) {
    case "baslat": {
      if (durum.faz !== "hazirlik" || kimden !== 1) return null;
      const t = baglam.tahtaUret ? baglam.tahtaUret(durum.n) : null;
      if (!t || t.length !== durum.n * durum.n) return { ...durum, faz: "hata" };
      const carpan = CIZGI_SURE_CARPANI[(durum.kurallar && durum.kurallar.sure) || "normal"] || 1;
      return {
        ...durum, faz: "oyun", tahta: t, baslangic: simdi, macNo: (durum.macNo || 0) + 1,
        sureSn: Math.round((SURE_SN[durum.n] || SURE_SN[KOMBO_BOY]) * carpan),
        oyuncular: { p1: bosOyuncu(), p2: bosOyuncu() }, sonOlay: null,
      };
    }

    // { metin, kareler? } — kareler: oyuncunun seçtiği düz parça (isteğe bağlı)
    case "kombo": {
      if (durum.faz !== "oyun") return null;
      if (oyuncuBittiMi(durum, kim, simdi, SURE_PAYI_MS)) return bitisKontrol(durum, simdi);
      const o = durum.oyuncular[pk(kim)];
      const metin = String(aksiyon.metin || "").trim();
      if (!metin) return null;
      const secili = Array.isArray(aksiyon.kareler) ? aksiyon.kareler.filter((i) => Number.isInteger(i) && i >= 0 && i < durum.tahta.length) : null;
      // Paket 51: seçim zorunlu (en az 2 kare); seçimsiz isim cezasız geri çevrilir.
      if (!secili || secili.length < 2) return oyuncuGuncelle(durum, kim, o, { tip: "secimYok", metin });
      if (!duzParcaMi(durum.n, secili)) return oyuncuGuncelle(durum, kim, o, { tip: "duzDegil", metin });
      const oyuncu = baglam.oyuncuBul ? baglam.oyuncuBul(metin) : null;
      if (!oyuncu) return oyuncuGuncelle(durum, kim, o, { tip: "bilinmeyen", metin });
      if (o.kullanilan.includes(oyuncu.name)) return oyuncuGuncelle(durum, kim, o, { tip: "tekrar", ad: oyuncu.name });
      const k = komboBul(oyuncu, durum.tahta, durum.n, secili);
      if (!k) {
        const ceza = { ...o, ceza: o.ceza + YANLIS_CEZA_SN, yanlis: o.yanlis + 1 };
        return bitisKontrol(oyuncuGuncelle(durum, kim, ceza, { tip: "yanlis", ad: oyuncu.name, secili: true }), simdi);
      }
      const puan = komboPuani(k.kareler.length);
      const kombo = { ad: oyuncu.name, kareler: k.kareler, puan };
      const yeni = { ...o, puan: o.puan + puan, kombolar: [...o.kombolar, kombo], kullanilan: [...o.kullanilan, oyuncu.name], dogru: o.dogru + 1 };
      return oyuncuGuncelle(durum, kim, yeni, { tip: "dogru", ad: oyuncu.name, kareler: k.kareler, puan });
    }

    case "bitir": {
      if (durum.faz !== "oyun") return null;
      const o = durum.oyuncular[pk(kim)];
      if (o.bitti) return null;
      return bitisKontrol(oyuncuGuncelle(durum, kim, { ...o, bitti: true }, { tip: "bitir" }), simdi);
    }

    case "saat":
      if (kimden !== 1 || durum.faz !== "oyun") return null;
      { const y = bitisKontrol(durum, simdi); return y === durum ? null : y; }

    case "rovans":
      if (durum.faz !== "macSonu") return null;
      return baslangicDurumu(durum.n, { macNo: durum.macNo || 0, tek: durum.tek });

    default:
      return null;
  }
}

export function sonuc(durum, benKimim) {
  const ben = durum.oyuncular[pk(benKimim)], rk = durum.oyuncular[pk(benKimim === 1 ? 2 : 1)];
  if (ben.puan !== rk.puan) return ben.puan > rk.puan ? "sen" : "rakip";
  const a = enUzun(ben), b = enUzun(rk);
  if (a !== b) return a > b ? "sen" : "rakip";
  if (ben.kombolar.length !== rk.kombolar.length) return ben.kombolar.length > rk.kombolar.length ? "sen" : "rakip";
  return "berabere";
}
