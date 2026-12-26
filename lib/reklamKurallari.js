// ============================================================================
// REKLAM KURALLARI — 26 Aralık 2026
// Kerem (25 Ara): "Bundan para kazanacağız"; 26 Ara seçimi: "Ödüllü + maç arası
// reklam". Bu dosya SAF: maç arası (geçiş) reklamının ne zaman çıkabileceğine
// karar verir; sayılar tek yerde.
//
// İlke: oyuncu kaçırma. Yeni oyuncunun ilk maçları reklamsız, iki reklam arasında
// hem maç hem dakika sınırı, günlük tavan; ödüllü reklam izleyene hemen ardından
// maç arası reklam yok. Online maçlarda hiç yok (rakip bekletilmez).
// ============================================================================
export const GECIS = {
  ilkMaclar: 5,        // uygulamadaki ilk 5 maç sonunda hiç reklam yok
  macAraligi: 3,       // iki maç arası reklam arasında en az 3 biten maç
  dakikaAraligi: 5,    // … ve en az 5 dakika
  odulluSonrasi: 5,    // ödüllü reklamdan sonra en az 5 dakika
  gunlukTavan: 6,      // günde en çok 6
};

export const BOS_DURUM = { toplamMac: 0, sonGecistenBeri: 0, sonGecis: 0, sonOdullu: 0, gun: "", gunluk: 0 };

export function durumDuzelt(d) {
  const o = { ...BOS_DURUM };
  if (d && typeof d === "object") {
    for (const k of ["toplamMac", "sonGecistenBeri", "sonGecis", "sonOdullu", "gunluk"]) if (Number.isFinite(d[k]) && d[k] >= 0) o[k] = d[k];
    if (typeof d.gun === "string") o.gun = d.gun;
  }
  return o;
}

const DK = 60000;
// Saat geri alınmışsa (son > simdi) süre dolmuş sayılır; reklam sonsuza dek kilitlenmesin.
const gecti = (son, dk, simdi) => !son || son > simdi || simdi - son >= dk * DK;

export function macBitti(d) {
  return { ...d, toplamMac: d.toplamMac + 1, sonGecistenBeri: d.sonGecistenBeri + 1 };
}

export function gecisUygun(d, simdi, gun) {
  if (d.toplamMac <= GECIS.ilkMaclar) return false;
  if (d.sonGecistenBeri < GECIS.macAraligi) return false;
  if (!gecti(d.sonGecis, GECIS.dakikaAraligi, simdi)) return false;
  if (!gecti(d.sonOdullu, GECIS.odulluSonrasi, simdi)) return false;
  return (d.gun === gun ? d.gunluk : 0) < GECIS.gunlukTavan;
}

export function gecisGosterildi(d, simdi, gun) {
  return { ...d, sonGecistenBeri: 0, sonGecis: simdi, gun, gunluk: (d.gun === gun ? d.gunluk : 0) + 1 };
}

export function odulluGosterildi(d, simdi) {
  return { ...d, sonOdullu: simdi };
}
