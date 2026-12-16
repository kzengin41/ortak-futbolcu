// ============================================================================
// BOT RAKİP — Paket 47 (14 Aralık 2026)
// Kerem: "online modda rakip yokken cpu ile eşleşsin. yalancı bir isim versin,
// insan gibi davransın, elo'yu çok etkilemesin."
//
// Rastgele (dereceli) aramada ~15–25 sn içinde gerçek rakip çıkmazsa lobi bir
// bot odası açar (lib/onlineLobi.js botOdasi). Oda ağa hiç çıkmaz: lib/onlineRoom.js
// `bot` verilince durumu yerelde tutar, oyuncu host (1), bot misafir (2) olur ve
// botun hamlelerini bu dosyadaki stratejiler üretir — aynı indirgeyiciden geçer,
// yani kurallar insan rakiple birebir aynı.
//
// İnsan gibi: takma ad listesinden bir ad, oyuncunun puanına yakın bir puan,
// düşünme süresi (cevap sayısına ve kendi "gücüne" göre), bazen yanlış isim,
// bazen bilememe. Güç maçtan maça biraz değişir; ortalama kazanma ~%50.
// Puan: dereceli bot maçı ±5'i geçmez, günde 15 bot maçı sayılır (SQL
// derece_bot_bildir, supabase/paket47_veri.sql).
//
// Desteklenen modlar (saf indirgeyicili, istemci motorlu olanlar):
//   classic (bot maçında Kulüp × Kulüp, onlineUlke motoruyla), country, five,
//   xox (+ türleri), cizgi (+ türleri). Diğerlerinde bot yok — arama sürer.
// Saf dosya — Node'da test edilir (t67).
// ============================================================================
import { taninirlik } from "./taninirlik";
import { canonicalClubSet, canonicalClub } from "./clubAliases";
import { cpuHucreSec, cpuCevapSec, X, O } from "./gridGame";
import { komsular, baglayanlar, kalanSn, duzCizgiler } from "./uzunCizgi";
import { kalanSn as komboKalanSn } from "./kombo";

export const BOT_MODLARI = new Set(["classic", "country", "five", "xox", "xox-ulke", "xox-basari", "xox-karma", "cizgi", "cizgi-4", "cizgi-6", "kombo", "kombo-6"]);
export const BOT_BEKLEME_SN = [15, 25];   // gerçek rakip bu aralıkta (rastgele) çıkmazsa bot

// ---------------------------------------------------------------- takma ad
const ADLAR = ["mert", "emre", "burak", "kaan", "efe", "yusuf", "can", "deniz", "arda", "berk", "onur", "serkan", "oguz", "umut", "furkan",
  "enes", "selim", "ozan", "baran", "tuna", "alp", "eren", "batu", "cem", "ege", "mehmet", "ahmet", "volkan", "tolga", "sinan", "anil",
  "yigit", "hasan", "mustafa", "berkay", "doruk", "kerem", "goktug", "taha", "ali", "omer", "halil", "ibrahim", "recep", "sefa", "ilker", "musa"];
const EKLER = ["1907", "1903", "1905", "1967", "61", "34", "06", "35", "16", "41", "07", "10", "9", "23", "_fb", "_gs", "_bjk", "_ts", "fan", "x", "tr", "07", "99", "00", "88"];
const KALIPLAR = [
  (a, e) => `${a}${e}`,
  (a, e) => `${a[0].toUpperCase()}${a.slice(1)}${e}`,
  (a, e) => `${a}.${e.replace(/^_/, "")}`,
  (a) => `${a}_${["futbol", "golcu", "kaleci", "taraftar", "kaptan", "10numara", "forvet"][a.length % 7]}`,
  (a, e) => `${a.toUpperCase()}${e.replace(/^_/, "")}`,
  (a) => `${a}${["can", "han", "er", "baba", "abi", "kral"][a.charCodeAt(0) % 6]}`,
];

export function botAdi(rastgele = Math.random) {
  const a = ADLAR[Math.floor(rastgele() * ADLAR.length)];
  const e = EKLER[Math.floor(rastgele() * EKLER.length)];
  const k = KALIPLAR[Math.floor(rastgele() * KALIPLAR.length)];
  return k(a, e).slice(0, 18);
}

// Bot: { ad, guc 0..1, puan } — puan oyuncununkine yakın (±60).
export function botOlustur(oyuncuPuani = 1000, rastgele = Math.random) {
  const p = Number.isFinite(oyuncuPuani) ? oyuncuPuani : 1000;
  return {
    ad: botAdi(rastgele),
    guc: Math.min(0.85, Math.max(0.3, 0.55 + (rastgele() - 0.5) * 0.3)),
    puan: Math.round(p + (rastgele() - 0.5) * 120),
  };
}

const ara = (rastgele, a, b) => a + rastgele() * (b - a);
const pk = (n) => `p${n}`;

// Tanınırlığa göre ağırlıklı seçim (güçlü bot daha "derin" isim de bilir).
function bilinenSec(adaylar, guc, rastgele) {
  const esik = 99 - guc * 6;   // guc 0.3 → 97,2 · 0.85 → 93,9
  const bilinen = [];
  let toplam = 0;
  for (const a of adaylar) {
    const t = taninirlik(a);
    if (t < esik) continue;
    const w = (t - esik + 1) ** 2;
    bilinen.push([a, w]);
    toplam += w;
  }
  if (!bilinen.length) return null;
  let r = rastgele() * toplam;
  for (const [a, w] of bilinen) { r -= w; if (r <= 0) return a; }
  return bilinen[bilinen.length - 1][0];
}

// Kulübünde oynamış ama doğru olmayan tanınmış bir isim (insan gibi yanılma).
function yanlisIsim(veri, kulup, dogrular, rastgele) {
  if (!veri || !kulup) return null;
  const k = canonicalClub(kulup);
  const yasak = new Set(dogrular);
  const aday = [];
  for (const p of veri) {
    if (yasak.has(p.name) || taninirlik(p) < 96) continue;
    if (canonicalClubSet(p.clubs || []).has(k)) aday.push(p.name);
    if (aday.length > 40) break;
  }
  return aday.length ? aday[Math.floor(rastgele() * aday.length)] : null;
}

// ---------------------------------------------------------------- stratejiler
// Her strateji: (durum, bot, yardim) → null | { anahtar, gecikmeMs, aksiyon }
// `anahtar` aynı karar anını tanımlar (sürücü bir anahtar için bir kez planlar).
// yardim: { veri (PLAYERS), simdi() }

// Ortak Kulüp (Kulüp × Kulüp / Kulüp × Ülke): onlineUlke indirgeyicisi.
function yarisStratejisi(durum, bot, y) {
  if (!durum || durum.faz !== "cevap") return null;
  const yanlis = (durum.yanlis && durum.yanlis.p2) || 0;
  if (yanlis >= 3) return null;
  const r = y.rastgele;
  const hafiza = bot.hafiza || (bot.hafiza = {});
  const tur = `${durum.turNo}-${durum.bitis}`;
  let karar = hafiza[tur];
  if (!karar) {
    const n = (durum.gecerliCevaplar || []).length;
    const adaylar = (durum.gecerliCevaplar || []).map((p) => p.name);
    const ad = bilinenSec(adaylar, bot.guc, r);
    const bilir = !!ad && r() < Math.min(0.92, bot.guc * 0.75 + 0.1 + Math.min(0.2, n / 60));
    const kalan = Math.max(3000, durum.bitis - y.simdi());
    karar = hafiza[tur] = {
      ad: bilir ? ad : null,
      sure: Math.min(kalan - 1200, ara(r, 4500, 9000) + (1 - bot.guc) * 6000 + (n < 4 ? 3000 : 0)),
      yanilma: r() < 0.3,     // önce bir yanlış isim
      pes: !bilir && r() < 0.5,
    };
  }
  const sonYanlis = karar.yanilma && yanlis === 0;
  if (sonYanlis) {
    const kulup = durum.kulup || (durum.sag && durum.sag.ad);
    const y1 = yanlisIsim(y.veri, kulup, (durum.gecerliCevaplar || []).map((p) => p.name), r);
    if (y1) return { anahtar: `${tur}-y`, gecikmeMs: Math.max(1500, karar.sure * 0.55), aksiyon: { tip: "cevap", metin: y1 } };
  }
  if (karar.ad) return { anahtar: `${tur}-d-${yanlis}`, gecikmeMs: sonYanlis ? karar.sure : Math.max(1500, karar.sure - (yanlis ? karar.sure * 0.55 : 0)), aksiyon: { tip: "cevap", metin: karar.ad } };
  if (karar.pes) return { anahtar: `${tur}-p`, gecikmeMs: karar.sure + 4000, aksiyon: { tip: "pes" } };
  return null;
}

// 5 Kulüp: gizli tek cevap.
function besKulupStratejisi(durum, bot, y) {
  if (!durum || durum.faz !== "tur" || (durum.cevaplar && durum.cevaplar.p2)) return null;
  const r = y.rastgele;
  const kulupler = (durum.kulupler || []).map(canonicalClub);
  const adaylar = [];
  for (const p of y.veri) {
    const s = canonicalClubSet(p.clubs || []);
    let c = 0;
    for (const k of kulupler) if (s.has(k)) c++;
    if (c >= 2) adaylar.push({ p, c });
  }
  // Güçlüyse en çok kulübü tutanlara bakar, değilse 2'lilerden tanıdığını söyler.
  adaylar.sort((a, b) => b.c - a.c || taninirlik(b.p) - taninirlik(a.p));
  const hedefC = r() < bot.guc ? (adaylar[0] ? adaylar[0].c : 2) : 2;
  const havuz = adaylar.filter((a) => a.c >= Math.max(2, hedefC - (r() < 0.5 ? 1 : 0))).map((a) => a.p);
  const secim = bilinenSec(havuz, bot.guc, r) || bilinenSec(adaylar.map((a) => a.p), bot.guc, r);
  if (!secim) return null;
  return { anahtar: `${durum.macNo}-${durum.turNo}`, gecikmeMs: ara(r, 9000, 24000) + (1 - bot.guc) * 6000, aksiyon: { tip: "cevap", metin: secim.name } };
}

// XOX: bot O (oyuncu 2). Önce kare seçer, sonra isim yazar ya da pas geçer.
function xoxStratejisi(durum, bot, y) {
  const oyun = durum && durum.oyun;
  if (!durum || durum.faz !== "oynaniyor" || !oyun || oyun.bitti || oyun.uzatmaBekliyor || oyun.sira !== O) return null;
  const r = y.rastgele;
  const seviye = bot.guc > 0.65 ? 4 : bot.guc > 0.45 ? 3 : 2;
  if (!oyun.secili) {
    const indis = cpuHucreSec(oyun, seviye, r, y.veri);
    if (indis === null) return { anahtar: `${durum.macNo}-${oyun.hamleNo}-pas`, gecikmeMs: ara(r, 2000, 4000), aksiyon: { tip: "hamle", a: { tip: "pas" } } };
    return { anahtar: `${durum.macNo}-${oyun.hamleNo}-sec`, gecikmeMs: ara(r, 1800, 4500), aksiyon: { tip: "hamle", a: { tip: "hucreSec", satir: Math.floor(indis / 3), sutun: indis % 3 } } };
  }
  const { satir, sutun } = oyun.secili;
  const ad = cpuCevapSec(oyun, satir, sutun, { veriSeti: y.veri }, seviye, r);
  return {
    anahtar: `${durum.macNo}-${oyun.hamleNo}-cvp`,
    gecikmeMs: ara(r, 3500, 10000) + (1 - bot.guc) * 4000,
    aksiyon: ad ? { tip: "hamle", a: { tip: "cevap", metin: ad } } : { tip: "hamle", a: { tip: "pas" } },
  };
}

// Uzun Çizgi: kendi çizgisini çeker (oyuncu 2).
function cizgiStratejisi(durum, bot, y) {
  if (!durum || durum.faz !== "oyun") return null;
  const o = durum.oyuncular.p2;
  if (!o || o.bitti || kalanSn(durum, 2, y.simdi()) <= 1) return null;
  const r = y.rastgele;
  const n = durum.n, t = durum.tahta;
  const anahtar = `${durum.macNo}-${o.cizgi.length}-${o.yanlis}-${o.enIyi.cizgi.length}`;
  const bagSayisi = (i) => komsular(n, i).reduce((s, k) => s + (baglayanlar(y.veri, t[i], t[k]).length ? 1 : 0), 0);
  if (!o.cizgi.length) {
    const sirali = t.map((_, i) => i).sort((a, b) => bagSayisi(b) - bagSayisi(a));
    const h = sirali[Math.floor(r() * Math.min(5, sirali.length))];
    return { anahtar, gecikmeMs: ara(r, 2500, 5500), aksiyon: { tip: "sec", hucre: h } };
  }
  const son = o.cizgi[o.cizgi.length - 1];
  const z = new Set(o.cizgi);
  const kullan = new Set(o.adlar);
  const secenek = [];
  for (const k of komsular(n, son)) {
    if (z.has(k)) continue;
    const ad = bilinenSec(baglayanlar(y.veri, t[son], t[k]).map((p) => p.name).filter((a) => !kullan.has(a)), bot.guc, r);
    if (ad) secenek.push({ k, ad });
  }
  // İnsan hızı: 3 dakikada ~8–12 geçiş (ölçüm: t67).
  const gecikme = ara(r, 9000, 16000) + (1 - bot.guc) * 8000;
  if (!secenek.length) {
    // çıkmaz: başka bir kareden yeni çizgi
    const bos = t.map((_, i) => i).filter((i) => i !== son).sort((a, b) => bagSayisi(b) - bagSayisi(a));
    return { anahtar: `${anahtar}-yeni`, gecikmeMs: gecikme, aksiyon: { tip: "sec", hucre: bos[Math.floor(r() * Math.min(6, bos.length))] } };
  }
  if (r() < 0.12 * (1.2 - bot.guc)) {
    // insan gibi: bağlamayan tanınmış bir isim (−5 sn)
    const yanlis = yanlisIsim(y.veri, t[son], secenek.map((s) => s.ad), r);
    if (yanlis) return { anahtar: `${anahtar}-y`, gecikmeMs: gecikme, aksiyon: { tip: "hamle", metin: yanlis, hedef: secenek[0].k } };
  }
  const s = secenek[Math.floor(r() * secenek.length)];
  return { anahtar, gecikmeMs: gecikme, aksiyon: { tip: "hamle", metin: s.ad, hedef: s.k } };
}

// Paket 50 — Combo: düz çizgide yan yana 2–4 kulübün hepsinde oynamış tanınmış
// biri. Güçlü bot daha uzun combo arar. Hızı Uzun Çizgi'ye yakın.
function komboStratejisi(durum, bot, y) {
  if (!durum || durum.faz !== "oyun") return null;
  const o = durum.oyuncular.p2;
  if (!o || o.bitti || komboKalanSn(durum, 2, y.simdi()) <= 1) return null;
  const r = y.rastgele;
  const n = durum.n, t = durum.tahta;
  const anahtar = `${durum.macNo}-${o.kombolar.length}-${o.yanlis}`;
  const kullan = new Set(o.kullanilan);
  const gecikme = ara(r, 9000, 16000) + (1 - bot.guc) * 8000;
  const hatlar = duzCizgiler(n);
  const hedefUz = r() < bot.guc * 0.5 ? 4 : r() < 0.6 ? 3 : 2;
  for (let uz = hedefUz; uz >= 2; uz--) {
    for (let deneme = 0; deneme < 12; deneme++) {
      const hat = hatlar[Math.floor(r() * hatlar.length)];
      if (hat.length < uz) continue;
      const bas = Math.floor(r() * (hat.length - uz + 1));
      const parca = hat.slice(bas, bas + uz).map((i) => canonicalClub(t[i]));
      const adaylar = baglayanlar(y.veri, t[hat[bas]], t[hat[bas + 1]])
        .filter((p) => !kullan.has(p.name))
        .filter((p) => { const s = canonicalClubSet(p.clubs || []); return parca.every((c) => s.has(c)); })
        .map((p) => p.name);
      const ad = bilinenSec(adaylar, bot.guc, r);
      if (!ad) continue;
      if (r() < 0.1 * (1.2 - bot.guc)) {
        const yanlis = yanlisIsim(y.veri, t[hat[bas]], adaylar, r);
        if (yanlis) return { anahtar: `${anahtar}-y`, gecikmeMs: gecikme, aksiyon: { tip: "kombo", metin: yanlis, kareler: hat.slice(bas, bas + uz) } };
      }
      // Paket 51: seçim zorunlu — bot da seçtiği kareleri gönderir.
      return { anahtar, gecikmeMs: gecikme, aksiyon: { tip: "kombo", metin: ad, kareler: hat.slice(bas, bas + uz) } };
    }
  }
  return null;
}

export function botStratejisi(mod) {
  const m = String(mod || "");
  if (m === "classic" || m === "country") return yarisStratejisi;
  if (m === "five") return besKulupStratejisi;
  if (m === "xox" || m.startsWith("xox-")) return xoxStratejisi;
  if (m === "cizgi" || m.startsWith("cizgi-")) return cizgiStratejisi;
  if (m === "kombo" || m.startsWith("kombo-")) return komboStratejisi;
  return null;
}

// Bot maçında rövanş: bot da ister (biraz bekleyip). Maç sonu fazları her modda farklı.
export function botRovansIster(durum) {
  if (!durum) return false;
  const bitti = durum.faz === "macSonu";
  return bitti && Array.isArray(durum.rovansIstek) && durum.rovansIstek.includes(1) && !durum.rovansIstek.includes(2);
}
