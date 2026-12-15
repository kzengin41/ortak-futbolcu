// ============================================================================
// ESAS UYRUK — Paket 47 (14 Aralık 2026)
// Kerem: "hakimi ispanyol sayılıyor ya mesela sayılmasın, esas vatandaşlığı
// sayılsın. 1 sadece."
//
// Her futbolcunun TEK bir ülkesi var. Ülke geçen her yer (Kulüp × Ülke,
// XOX'un ülke satırları, Kim Bu "ÜLKE" kartı, kadro ipucu "Uyruk") bunu kullanır.
//   1. A milli takımda oynadıysa: oynadığı SON milli takım
//      (Hakimi → Fas, Brahim Díaz → Fas, Diego Costa → İspanya).
//   2. Yoksa tek vatandaşlığı varsa: o.
//   3. Milli takımsız, çok vatandaşlıklı oyuncular için önceden hesaplanmış
//      seçim (kariyerinin çoğu hangi ülkede geçtiyse) + elle düzeltmeler:
//      lib/esasUyruk.json (scripts/esas_uyruk.py).
// ============================================================================
import { PLAYER_NATIONALITY } from "./playerNationality";
import { PLAYER_NATIONAL_TEAMS } from "./playerNationalTeams";

let _ek = null;
function ek() {
  if (!_ek) { try { _ek = require("./esasUyruk.json") || {}; } catch (e) { _ek = {}; } }
  return _ek;
}

const _onbellek = new Map();

export function esasUyruk(oyuncu) {
  const ad = typeof oyuncu === "string" ? oyuncu : oyuncu && oyuncu.name;
  if (!ad) return null;
  if (_onbellek.has(ad)) return _onbellek.get(ad);
  let u = ek()[ad] || null;
  if (!u) {
    const m = PLAYER_NATIONAL_TEAMS[ad];
    if (m && m.length) u = m[m.length - 1];
  }
  if (!u) {
    const n = PLAYER_NATIONALITY[ad];
    if (n && n.length) u = n[0];
  }
  _onbellek.set(ad, u || null);
  return u || null;
}

// Eski "ülke listesi" bekleyen yerler için: [esas] ya da [].
export function esasUyrukListesi(oyuncu) {
  const u = esasUyruk(oyuncu);
  return u ? [u] : [];
}
