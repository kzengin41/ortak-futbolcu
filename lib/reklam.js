// ============================================================================
// REKLAM — 26 Aralık 2026 (ekranların kullandığı yüz)
//   reklamBaslat()          açılışta bir kez (App.js; karşılama bitmiş oyuncuda)
//   useOdulluHazir()        ödüllü reklam yüklü mü → teklif düğmesi ancak o zaman görünür
//   odulluIzle(yer)         → true: ödül hak edildi
//   macSayildi()            biten çevrimdışı maç (MacSonuKarti)
//   gecisReklami()          maç arası: kurallar uygunsa gösterir, kapanınca döner
// Kurallar lib/reklamKurallari.js, SDK lib/reklamSurucu.native.js (web: reklam yok).
// ============================================================================
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as surucu from "./reklamSurucu";
import { olay } from "./olcum";
import { durumDuzelt, macBitti, gecisUygun, gecisGosterildi, odulluGosterildi } from "./reklamKurallari";

const ANAHTAR = "reklam-durumu";
const dinleyiciler = new Set();
const ekranDinleyicileri = new Set();
let durum = null;
// lib/dailyPuzzle.gunAnahtari ile aynı iş; oradan alınmaz: o dosya ~19 MB futbolcu verisini
// açılışta yüklerdi (App.js'teki tembel ekran notu).
const bugun = () => new Date().toDateString();
let gosteriliyor = false;

function bildir() { dinleyiciler.forEach((f) => f()); }

async function durumOku() {
  if (!durum) {
    let kayit = null;
    try { kayit = JSON.parse(await AsyncStorage.getItem(ANAHTAR)); } catch (e) {}
    durum = durum || durumDuzelt(kayit);
  }
  return durum;
}
function durumYaz(d) {
  durum = d;
  AsyncStorage.setItem(ANAHTAR, JSON.stringify(d)).catch(() => {});
}

// Reklam ekrandayken uygulamanın sesi sussun (lib/useGameSounds.js tribün sesi).
export function reklamEkraniDinle(f) {
  ekranDinleyicileri.add(f);
  return () => ekranDinleyicileri.delete(f);
}

async function goster(tur) {
  if (gosteriliyor) return { gosterildi: false, kazandi: false };
  gosteriliyor = true;
  ekranDinleyicileri.forEach((f) => f(true));
  try {
    return await surucu.goster(tur);
  } finally {
    gosteriliyor = false;
    ekranDinleyicileri.forEach((f) => f(false));
  }
}

export function reklamBaslat() {
  durumOku();
  surucu.kur(bildir).then(bildir).catch(() => {});
}

export function useOdulluHazir() {
  const [hazir, setHazir] = useState(() => surucu.hazirMi("odullu"));
  useEffect(() => {
    const f = () => setHazir(surucu.hazirMi("odullu"));
    dinleyiciler.add(f);
    f();
    return () => { dinleyiciler.delete(f); };
  }, []);
  return hazir;
}

// Ölçüm: teklif görüldü → izlendi → ödül. `yer`: "hayattaKal" | "gunlukOdul"
export function teklifGoruldu(yer) { olay("reklam_teklif", { mod: yer }); }

export async function odulluIzle(yer) {
  const s = await goster("odullu");
  if (s.gosterildi) {
    durumYaz(odulluGosterildi(await durumOku(), Date.now()));
    olay("reklam_izlendi", { mod: yer, veri: { k: s.kazandi ? 1 : 0 } });
  }
  return s.kazandi;
}

export async function macSayildi() {
  durumYaz(macBitti(await durumOku()));
  surucu.kur(bildir).catch(() => {});   // açılışta internet yoksa şimdi yeniden dene (kuruluysa iş yapmaz)
}

export async function gecisReklami() {
  try {
    const d = await durumOku();
    const gun = bugun();
    if (!gecisUygun(d, Date.now(), gun) || !surucu.hazirMi("gecis")) return;
    const s = await goster("gecis");
    if (!s.gosterildi) return;
    durumYaz(gecisGosterildi(await durumOku(), Date.now(), gun));
    olay("reklam_gecis");
  } catch (e) {}   // reklam oyunu asla durdurmaz
}

export { izinTercihiGerekli, izinTercihiAc } from "./reklamSurucu";
