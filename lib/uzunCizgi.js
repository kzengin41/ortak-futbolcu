// ============================================================================
// UZUN ÇİZGİ — Paket 47 (14 Aralık 2026)
// Kerem: "oyuna yeni bir mod eklemek istiyorum: ekranda 4x4, 5x5, 6x6 gibi
// kareler olacak. karelerin içinde takımlar. takımdan takıma atlayarak en uzun
// çizgiyi yapmaca." Kararları: çaprazlar dahil, online, toplam süre, oyuncu
// istediği kareden başlar.
//
// KURALLAR
//   • N×N tahta, her karede bir kulüp. İki oyuncu AYNI tahtada, AYNI ANDA,
//     birbirinden bağımsız kendi çizgisini çeker (online; antrenmanda tek kişi).
//   • İstediğin kareden başlarsın. Komşu (çaprazlar dahil 8 yön) bir kareye
//     geçmek için İKİ kulüpte de oynamış bir futbolcu yazarsın. Bir çizgide
//     aynı kare ve aynı futbolcu bir kez.
//   • Yanlış isim (veri setinde var ama bu iki kulübü bağlamıyor) 5 saniye yer;
//     bilinmeyen isim ceza almaz.
//   • Çıkmaza girersen "Yeni çizgi" ile başka kareden baştan başlarsın; en
//     uzun çizgin sayılır.
//   • Toplam süre (5×5: 3 dk). Süre bitince ya da ikiniz de "Bitir" deyince
//     en uzun çizgisi (geçiş sayısı) uzun olan kazanır; eşitse toplam doğru
//     geçiş, o da eşitse berabere.
// Ağ: lib/onlineRoom.js (host durumu tutar, süreyi host'un saati belirler).
// SAF dosya — veri işleri `baglam` ile gelir (Node'da test: t66).
// ============================================================================
import { canonicalClub, canonicalClubSet } from "./clubAliases";
import { taninirlik } from "./taninirlik";

export const BOYLAR = [4, 5, 6];
export const ONLINE_BOY = 5;
import { CIZGI_SURE_CARPANI } from "./onlineKurallar";
export const SURE_SN = { 4: 150, 5: 180, 6: 210 };
export const YANLIS_CEZA_SN = 5;
export const SURE_PAYI_MS = 1500;      // ağ gecikmesi payı (host, hamle kabulünde)
const UNLU_ESIK = 95;                  // "tanınmış" futbolcu (lib/taninirlik.js TANINMIS_ESIK)
const HAVUZ_BOYU = 64;                 // tahtaya girebilecek en tanınmış kulüpler

const pk = (n) => `p${n}`;

// game_mode → tahta boyu: "cizgi" 5×5, "cizgi-4" 4×4, "cizgi-6" 6×6
export function boyModdan(mod) {
  const m = /^cizgi-(\d)$/.exec(String(mod || ""));
  const n = m ? Number(m[1]) : ONLINE_BOY;
  return BOYLAR.includes(n) ? n : ONLINE_BOY;
}
export const cizgiMi = (mod) => typeof mod === "string" && (mod === "cizgi" || mod.startsWith("cizgi-"));

// ---------------------------------------------------------------- komşuluk
export function komsular(n, i) {
  const r = Math.floor(i / n), c = i % n, s = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && rr < n && cc >= 0 && cc < n) s.push(rr * n + cc);
  }
  return s;
}
export function komsuMu(n, a, b) {
  if (a === b) return false;
  return Math.abs(Math.floor(a / n) - Math.floor(b / n)) <= 1 && Math.abs((a % n) - (b % n)) <= 1;
}

// ---------------------------------------------------------------- veri dizini
// kanonik kulüp → oyuncu sıraları; tanınmış oyuncu bayrağı. Veri seti başına bir kez.
let _dizin = null;
function dizin(veri) {
  if (_dizin && _dizin.veri === veri) return _dizin;
  const kulup = new Map();
  const unlu = new Uint8Array(veri.length);
  veri.forEach((p, i) => {
    if (taninirlik(p) >= UNLU_ESIK) unlu[i] = 1;
    for (const c of canonicalClubSet(p.clubs || [])) {
      let l = kulup.get(c);
      if (!l) kulup.set(c, (l = []));
      l.push(i);
    }
  });
  _dizin = { veri, kulup, unlu, havuz: null, ortak: new Map() };
  return _dizin;
}

// İki kulübün ortak oyuncu sayıları: { toplam, unlu }
function ortak(d, a, b) {
  const k = a < b ? `${a}|${b}` : `${b}|${a}`;
  let s = d.ortak.get(k);
  if (s) return s;
  const A = d.kulup.get(a) || [], B = new Set(d.kulup.get(b) || []);
  let toplam = 0, unlu = 0;
  for (const i of A) if (B.has(i)) { toplam++; if (d.unlu[i]) unlu++; }
  s = { toplam, unlu };
  d.ortak.set(k, s);
  return s;
}
// Tahtada iki komşu kare "bağlı" sayılır mı (oyuncunun bulabileceği bir ortak var mı)?
function bagliMi(s) {
  return s.unlu >= 2 || (s.unlu >= 1 && s.toplam >= 3);
}

const REZERV = /\b(B|II|III|U\d\d|Reserves?|Youth|Primavera|Castilla|Jong|Next Gen|Atlètic)\b/i;

// En tanınmış kulüpler (tanınmış oyuncu sayısına göre). opts.kulupUlke: kulüp → ülke
function havuz(d, opts) {
  if (d.havuz) return d.havuz;
  const liste = [];
  for (const [c, l] of d.kulup) {
    if (REZERV.test(c)) continue;
    let u = 0;
    for (const i of l) u += d.unlu[i];
    if (u >= 8) liste.push({ c, u });
  }
  liste.sort((x, y) => y.u - x.u);
  const ulke = (opts && opts.kulupUlke) || {};
  d.havuz = liste.slice(0, HAVUZ_BOYU).map((x) => ({ ...x, tr: ulke[x.c] === "Turkey" }));
  return d.havuz;
}

// ---------------------------------------------------------------- tahta üretimi
// Kulüpleri seç (tanınmışa ağırlıklı, en az birkaç Türk kulübü), sonra yer
// değiştirme araması ile komşuların bağlı olmasını en çoka çıkar. Her kare en
// az 2 bağlı komşuya sahip olmalı; olmazsa baştan dene.
export function tahtaUret(veri, n, rastgele = Math.random, opts = {}) {
  const d = dizin(veri);
  const h = havuz(d, opts);
  const adet = n * n;
  if (h.length < adet) return null;
  const trAsgari = Math.min(n - 1, 4);
  for (let deneme = 0; deneme < 40; deneme++) {
    // 1) kulüp seçimi
    const secilen = [];
    const kalan = h.slice();
    const tr = kalan.filter((x) => x.tr);
    for (let k = 0; k < trAsgari && tr.length; k++) {
      const j = Math.floor(rastgele() * Math.min(tr.length, 6));
      const x = tr.splice(j, 1)[0];
      secilen.push(x);
      kalan.splice(kalan.indexOf(x), 1);
    }
    while (secilen.length < adet && kalan.length) {
      const top = kalan.reduce((t, x) => t + x.u, 0);
      let r = rastgele() * top, j = 0;
      while (j < kalan.length - 1 && (r -= kalan[j].u) > 0) j++;
      secilen.push(kalan.splice(j, 1)[0]);
    }
    const tahta = secilen.map((x) => x.c);
    // karıştır
    for (let i = tahta.length - 1; i > 0; i--) { const j = Math.floor(rastgele() * (i + 1)); [tahta[i], tahta[j]] = [tahta[j], tahta[i]]; }
    // 2) yer değiştirme araması: bağlı komşu sayısını artır
    const puan = (i, c) => {
      let p = 0;
      for (const k of komsular(n, i)) { const s = ortak(d, c, tahta[k]); p += bagliMi(s) ? 2 + Math.min(s.unlu, 4) * 0.25 : 0; }
      return p;
    };
    for (let tur = 0; tur < adet * 30; tur++) {
      const a = Math.floor(rastgele() * adet), b = Math.floor(rastgele() * adet);
      if (a === b) continue;
      const ca = tahta[a], cb = tahta[b];
      const once = puan(a, ca) + puan(b, cb);
      tahta[a] = cb; tahta[b] = ca;
      const sonra = puan(a, cb) + puan(b, ca);
      if (sonra < once || (sonra === once && rastgele() < 0.5)) { tahta[a] = ca; tahta[b] = cb; }
    }
    // 3) denetim: her karenin en az 2 bağlı komşusu
    let iyi = true;
    for (let i = 0; i < adet && iyi; i++) {
      let b = 0;
      for (const k of komsular(n, i)) if (bagliMi(ortak(d, tahta[i], tahta[k]))) b++;
      if (b < 2) iyi = false;
    }
    if (iyi) return { kulupler: tahta };
  }
  return null;
}

// ---------------------------------------------------------------- Combo (Paket 50)
// N×N tahtadaki bütün düz çizgiler (satır, sütun, iki çapraz yön), en az 2 kare.
const _cizgiler = new Map();
export function duzCizgiler(n) {
  if (_cizgiler.has(n)) return _cizgiler.get(n);
  const l = [];
  const yonler = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (const [dr, dc] of yonler) {
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      // yalnız çizginin BAŞINDAN başla (geri adım tahta dışında)
      const pr = r - dr, pc = c - dc;
      if (pr >= 0 && pr < n && pc >= 0 && pc < n) continue;
      const hat = [];
      for (let rr = r, cc = c; rr >= 0 && rr < n && cc >= 0 && cc < n; rr += dr, cc += dc) hat.push(rr * n + cc);
      if (hat.length >= 2) l.push(hat);
    }
  }
  _cizgiler.set(n, l);
  return l;
}

// Combo tahtası: Uzun Çizgi tahtasından birkaç tane üretip düz çizgide 3'lü
// zinciri (üç kulübün ortak tanınmış oyuncusu) en çok olanı seçer.
export function komboTahtaUret(veri, n, rastgele = Math.random, opts = {}) {
  const d = dizin(veri);
  let enIyi = null, enPuan = -1;
  for (let k = 0; k < 6; k++) {
    const t = tahtaUret(veri, n, rastgele, opts);
    if (!t) continue;
    const ad = t.kulupler;
    let p = 0;
    for (const hat of duzCizgiler(n)) {
      for (let i = 0; i + 2 < hat.length; i++) {
        const A = d.kulup.get(ad[hat[i]]) || [];
        const B = new Set(d.kulup.get(ad[hat[i + 1]]) || []);
        const C = new Set(d.kulup.get(ad[hat[i + 2]]) || []);
        let u = 0;
        for (const j of A) if (d.unlu[j] && B.has(j) && C.has(j)) { u++; if (u >= 3) break; }
        p += u >= 2 ? 2 : u;
      }
    }
    if (p > enPuan) { enPuan = p; enIyi = { kulupler: ad, puan: p }; }
  }
  return enIyi;
}

// İki kulübü bağlayan futbolcular (en tanınmıştan) — sonuç ekranı, test.
export function baglayanlar(veri, a, b) {
  const d = dizin(veri);
  const A = canonicalClub(a), B = new Set(d.kulup.get(canonicalClub(b)) || []);
  return (d.kulup.get(A) || []).filter((i) => B.has(i)).map((i) => veri[i]).sort((x, y) => taninirlik(y) - taninirlik(x));
}
export function oyuncuBaglarMi(oyuncu, a, b) {
  if (!oyuncu) return false;
  const s = canonicalClubSet(oyuncu.clubs || []);
  return s.has(canonicalClub(a)) && s.has(canonicalClub(b));
}

// Karede yazan kısa ad (küçük karelere sığsın).
const KISA = {
  "Manchester United": "Man United", "Manchester City": "Man City", "Paris Saint-Germain": "PSG",
  "Borussia Dortmund": "Dortmund", "Bayern Munich": "Bayern", "Newcastle United": "Newcastle",
  "Birmingham City": "Birmingham", "West Ham United": "West Ham", "Brighton & Hove Albion": "Brighton",
  "Tottenham Hotspur": "Tottenham", "Crystal Palace": "C. Palace", "Atlético Madrid": "Atlético",
  "Bayer Leverkusen": "Leverkusen", "Nottingham Forest": "N. Forest", "Wolverhampton Wanderers": "Wolves",
  "West Bromwich Albion": "West Brom", "Blackburn Rovers": "Blackburn", "Queens Park Rangers": "QPR",
  "Leicester City": "Leicester", "Middlesbrough": "Boro", "AFC Bournemouth": "Bournemouth",
  "Borussia Mönchengladbach": "M'gladbach", "Real Sociedad": "R. Sociedad", "Sporting CP": "Sporting",
  "VfB Stuttgart": "Stuttgart", "VfL Wolfsburg": "Wolfsburg", "Hamburger SV": "Hamburg",
  "Werder Bremen": "Bremen", "Eintracht Frankfurt": "Frankfurt", "Athletic Bilbao": "Bilbao",
  "Olympique Lyonnais": "Lyon", "Olympique de Marseille": "Marseille", "Inter Milan": "Inter",
  "Leeds United": "Leeds", "Norwich City": "Norwich", "Stoke City": "Stoke", "Sheffield Wednesday": "Sheff. Wed.",
  "Sheffield United": "Sheff. Utd", "Başakşehir": "Başakşehir", "Gençlerbirliği": "Gençlerbirliği",
};
export function kisaKulup(ad) {
  return KISA[ad] || ad;
}

// ---------------------------------------------------------------- durum
function bosOyuncu() {
  return { cizgi: [], adlar: [], enIyi: { cizgi: [], adlar: [] }, dogru: 0, yanlis: 0, ceza: 0, bitti: false };
}

export function baslangicDurumu(n = ONLINE_BOY, { macNo = 0, tek = false } = {}) {
  return {
    faz: "hazirlik",          // hazirlik | oyun | macSonu | hata
    n,
    tek,                      // antrenman (tek kişi)
    macNo,
    tahta: [],
    sureSn: SURE_SN[n] || SURE_SN[ONLINE_BOY],
    baslangic: 0,             // host saatiyle ms
    oyuncular: { p1: bosOyuncu(), p2: bosOyuncu() },
    sonOlay: null,
    rovansIstek: [],
  };
}

export const gecis = (o) => Math.max(0, ((o && o.enIyi && o.enIyi.cizgi) || []).length - 1);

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

function olay(durum, ek) {
  return { ...ek, n: ((durum.sonOlay && durum.sonOlay.n) || 0) + 1 };
}

function oyuncuGuncelle(durum, kim, o, sonOlay) {
  return { ...durum, oyuncular: { ...durum.oyuncular, [pk(kim)]: o }, sonOlay: olay(durum, { ...sonOlay, kimden: kim }) };
}

// baglam: { tahtaUret(n) -> string[] | null, oyuncuBul(metin) -> oyuncu | null, simdi() -> ms }
// Her yeni duruma host'un saati (hostSaat) yazılır: istemci kendi saatiyle
// farkı bundan hesaplar, sayaç iki telefonda aynı akar.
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
      // Paket 49 — süre kuralı (kısa/normal/uzun) odayı kuranın; antrenmanda yok.
      const carpan = CIZGI_SURE_CARPANI[(durum.kurallar && durum.kurallar.sure) || "normal"] || 1;
      return {
        ...durum, faz: "oyun", tahta: t, baslangic: simdi, macNo: (durum.macNo || 0) + 1,
        sureSn: Math.round((SURE_SN[durum.n] || SURE_SN[ONLINE_BOY]) * carpan),
        oyuncular: { p1: bosOyuncu(), p2: bosOyuncu() }, sonOlay: null,
      };
    }

    // Çizgiyi bir kareden (yeniden) başlat. En iyi çizgi saklanır.
    case "sec": {
      if (durum.faz !== "oyun" || oyuncuBittiMi(durum, kim, simdi)) return null;
      const h = aksiyon.hucre;
      if (!Number.isInteger(h) || h < 0 || h >= durum.tahta.length) return null;
      const o = durum.oyuncular[pk(kim)];
      const yeni = { ...o, cizgi: [h], adlar: [] };
      if (!yeni.enIyi.cizgi.length) yeni.enIyi = { cizgi: [h], adlar: [] };
      return oyuncuGuncelle(durum, kim, yeni, { tip: "sec", hucre: h });
    }

    case "hamle": {
      if (durum.faz !== "oyun") return null;
      if (oyuncuBittiMi(durum, kim, simdi, SURE_PAYI_MS)) return bitisKontrol(durum, simdi);
      const o = durum.oyuncular[pk(kim)];
      if (!o.cizgi.length) return null;
      const metin = String(aksiyon.metin || "").trim();
      if (!metin) return null;
      const oyuncu = baglam.oyuncuBul ? baglam.oyuncuBul(metin) : null;
      if (!oyuncu) return oyuncuGuncelle(durum, kim, o, { tip: "bilinmeyen", metin });
      if (o.adlar.includes(oyuncu.name)) return oyuncuGuncelle(durum, kim, o, { tip: "tekrar", ad: oyuncu.name });
      const son = o.cizgi[o.cizgi.length - 1];
      const ziyaret = new Set(o.cizgi);
      let adaylar = komsular(durum.n, son).filter((k) => !ziyaret.has(k));
      if (Number.isInteger(aksiyon.hedef)) adaylar = adaylar.includes(aksiyon.hedef) ? [aksiyon.hedef] : [];
      const gecerli = adaylar.filter((k) => oyuncuBaglarMi(oyuncu, durum.tahta[son], durum.tahta[k]));
      if (!gecerli.length) {
        const ceza = { ...o, ceza: o.ceza + YANLIS_CEZA_SN, yanlis: o.yanlis + 1 };
        return bitisKontrol(oyuncuGuncelle(durum, kim, ceza, { tip: "yanlis", ad: oyuncu.name, hedef: Number.isInteger(aksiyon.hedef) ? aksiyon.hedef : null }), simdi);
      }
      if (gecerli.length > 1) return oyuncuGuncelle(durum, kim, o, { tip: "secim", ad: oyuncu.name, metin, secenekler: gecerli });
      const h = gecerli[0];
      const cizgi = [...o.cizgi, h];
      const adlar = [...o.adlar, oyuncu.name];
      const enIyi = cizgi.length > o.enIyi.cizgi.length ? { cizgi, adlar } : o.enIyi;
      return oyuncuGuncelle(durum, kim, { ...o, cizgi, adlar, enIyi, dogru: o.dogru + 1 }, { tip: "dogru", ad: oyuncu.name, hucre: h });
    }

    case "bitir": {
      if (durum.faz !== "oyun") return null;
      const o = durum.oyuncular[pk(kim)];
      if (o.bitti) return null;
      return bitisKontrol(oyuncuGuncelle(durum, kim, { ...o, bitti: true }, { tip: "bitir" }), simdi);
    }

    // Host her saniye yollar: süresi biten oyuncuları kapat, ikisi de bittiyse maç biter.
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
  const a = gecis(ben), b = gecis(rk);
  if (a !== b) return a > b ? "sen" : "rakip";
  if (ben.dogru !== rk.dogru) return ben.dogru > rk.dogru ? "sen" : "rakip";
  return "berabere";
}

// Çizginin karelerinden "çıkış" var mı (komşu, ziyaret edilmemiş kare)?
export function cikmazMi(durum, kim) {
  const o = durum && durum.oyuncular[pk(kim)];
  if (!o || !o.cizgi.length) return false;
  const z = new Set(o.cizgi);
  return komsular(durum.n, o.cizgi[o.cizgi.length - 1]).every((k) => z.has(k));
}
