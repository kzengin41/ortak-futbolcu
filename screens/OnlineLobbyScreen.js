import { _t } from "../lib/dil";
import React, { useState, useEffect, useRef } from "react";
import { View, Text, TextInput, StyleSheet, ActivityIndicator, Share } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import GameBackground from "../components/GameBackground";
import { KlavyeScroll } from "../components/Klavye";
import TabHeader from "../components/TabHeader";
import SoundPressable from "../components/SoundPressable";
import EslesmeProfiliPenceresi from "../components/EslesmeProfiliPenceresi";
import { ModKarti, ModBolumu, ModSecimPenceresi, modStilleri } from "../components/ModKarti";
import OyunBaslatPenceresi from "../components/OyunBaslat";
import { ModKaro, ModIzgarasi, BolumBasligi } from "../components/ModKaro";
import { gununModu } from "../lib/gununModu";
// Online mod kimliği → günün modu grubu (2× XP rozeti için)
const ONLINE_GRUP = { classic: "ortak", five: "five", xox: "xox", whoami: "kimbu", letter: "harf", letter2: "harf", cizgi: "ortak", kombo: "ortak" };
import { useEslesmeProfili } from "../lib/useEslesmeProfili";
import { standartProfil } from "../lib/eslesmeProfili";
import {
  odaKur, odaAktifOlunca, odayiKapat, koduylaKatil, rastgeleOdaBul, kulupKimlikleri, odaNesnesi,
  odayiKapatDogrula, botOdasi,
} from "../lib/onlineLobi";
import { BOT_MODLARI, BOT_BEKLEME_SN } from "../lib/botRakip";
import { useAppSettings } from "../lib/SettingsContext";
import { kuralAilesi, kayitliKurallar } from "../lib/onlineKurallar";
import { davetMetni } from "../lib/paylasim";
import { gecmis as meydanGecmisi } from "../lib/meydanOkuma";
import LiderlikPenceresi, { DereceRozeti } from "../components/LiderlikPenceresi";
import AdSecPenceresi from "../components/AdSecPenceresi";
import { useDerece } from "../lib/derece";
import { getProfile } from "../lib/profile";
import { COLORS, RADIUS, SPACING, TYPE, SHADOW, saydam } from "../lib/theme";

// ============================================================================
// ONLINE LOBİ — 5 Ekim 2026 yeniden tasarım (benchmark .29772 / .29682 / .29648)
//
// Eski lobi: mod listesi + "Oda Kur" + "Kodla Katıl". "Rastgele rakip"
// fonksiyonu yazılmıştı ama hiçbir düğmeye bağlı değildi; olsa da bekleyen
// HER odaya (arkadaşına kod göndermiş birininkine bile) girerdi.
//
// Yeni lobi üç yol sunuyor:
//   1) RASTGELE RAKİP — bekleyen rastgele odaya gir, yoksa kur ve bekle.
//      30 sn sonra kimse gelmediyse öneri: "kodu arkadaşına gönder" ya da
//      "bu arada CPU'ya karşı oyna" (benchmark .29682: boş lobi riski).
//   2) ARKADAŞINLA — 5 haneli kodla oda kur / katıl (eski akış).
//   3) MEYDAN OKUMA — arkadaşın çevrimiçi olmasa da: 10 soruluk asenkron
//      düello, sonuç 6 harfli bir kodla paylaşılır (lib/meydanOkuma.js).
// Oda işlemleri lib/onlineLobi.js'te (maç sonu rövanşı da aynısını kullanıyor).
//
// Paket 16 (5 Ekim 2026, Kerem: "Online alanındaki tasarımı da tıpkı Tüm Modlar
// alanındaki gibi yapalım") — ana ekran artık Tüm Modlar'ın birebir aynısı:
// başlıklı bölümler + renkli mod kartları (components/ModKarti.js). Karta
// dokununca aynı pencere açılıyor: "Rastgele Rakip Bul / Oda Kur / Kodla Katıl".
// Kodla Katıl ve Meydan Okuma "Arkadaşınla" bölümünde kendi kartlarında.
// Yeni mod: Online 5 Kulüp (gameMode "five", screens/OnlineFiveScreen.js).
// Paket 18: kartlar yatay, ikonlar components/ModIkon.js (Tüm Modlar ile aynı).
// Paket 22 (Kerem: "online sekmesine hızlı eşleştirme butonu koymamız lazım",
// "takımı sen seç açıklaması yanlış... ortak kulüp içine gönderebiliriz"):
//   - En üstte HIZLI EŞLEŞ: modu fark etmeksizin bekleyen ilk rastgele odaya
//     girer; kimse yoksa Ortak Kulüp odası kurup bekler (beklerken de her moda
//     bakmaya devam eder).
//   - "Takımı Sen Seç" ayrı kart değil: Tüm Modlar'daki gibi Ortak Kulüp'ün
//     içinde bir TÜR. Açıklaması kurala göre düzeldi (lib/onlineDraft.js:
//     sırayla takım seçilir, seçtiğin takım rakibin sorusu olur; bilemezse
//     puan seçene).
// Paket 23 (11 Ekim 2026, Kerem onayı): Casual/Ranked düğmesi KALKTI.
//   • Rastgele rakip + Hızlı Eşleş = DERECELİ (online puan değişir),
//   • Arkadaş odası (kod) = DOSTLUK.
//   Üstteki rozet online puanı ve ligi gösterir, dokununca liderlik tablosu.
//   İlk dereceli aramadan önce takma ad yoksa seçtirilir. Eşleşme puana göre:
//   ±150 ile başlar, beklerken her 10 sn'de +100 genişler, 30 sn sonra herkes.
// ============================================================================
export const GAME_MODES = [
  { id: "classic", kisa: _t("Kulüp × Kulüp, Kulüp × Ülke ya da sen seç"), ikon: "ortakKulup", grup: "ortak", label: _t("Ortak Kulüp"), desc: _t(
    "İki takımda da oynamış futbolcuyu rakibinden önce bul. İstersen takımları sırayla siz seçin"
  ), icon: "shield-checkmark", colorKey: "teamTeam" },
  // Kartı yok (Ortak Kulüp'ün içinde bir tür); bekleme ekranı ve modIstegi için listede duruyor.
  { id: "draft", ikon: "takimiSenSec", grup: "ortak", gizli: true, label: _t("Ortak Kulüp · Takımı Sen Seç"), desc: _t(
    "İkiniz de gizlice birer takım seçersiniz; 3-2-1'den sonra iki takım açılır, ikisinde de oynamış futbolcuyu önce yazan puanı alır"
  ), icon: "create", colorKey: "teamCountry" },
  // Paket 32 — Online Kulüp × Ülke (screens/OnlineUlkeScreen.js); kartı yok, Ortak Kulüp'ün türü.
  { id: "country", ikon: "ulkeKulup", grup: "ortak", gizli: true, label: _t("Ortak Kulüp · Kulüp × Ülke"), desc: _t("O ülkeden, o kulüpte oynamış futbolcuyu rakibinden önce yaz"), icon: "earth", colorKey: "teamCountry" },
  { id: "five", kisa: _t("Aynı anda gizli cevap, 3 tur"), ikon: "besKulup", grup: "ortak", label: _t("5 Kulüp"), desc: _t("Aynı anda gizli cevap, en çok kulübü tutturan alır"), icon: "podium", colorKey: "fiveClubs" },
  { id: "xox", kisa: _t("3×3 ızgara, sırayla kare kap"), ikon: "xox", grup: "ortak", label: _t("Futbolcu XOX"), desc: _t("3×3 ızgara, sırayla kare kap"), icon: "grid", colorKey: "xox" },
  // Paket 37 (Kerem: "online xox'te de başarı x takım ülke x takım gibi modlar var mı?
  // offlinedakilerin onlineda da olması lazım") — XOX ızgara türleri; kartı yok,
  // XOX penceresinin türleri (game_mode "xox-ulke" …, ekran lib/onlineXox.js).
  { id: "xox-ulke", ikon: "xox", grup: "ortak", gizli: true, label: _t("Futbolcu XOX · Kulüp + Ülke"), desc: _t("Satır ve sütunlarda kulüpler ve ülkeler"), icon: "grid", colorKey: "xox" },
  { id: "xox-basari", ikon: "xox", grup: "ortak", gizli: true, label: _t("Futbolcu XOX · Kulüp + Başarı"), desc: _t("Satır ve sütunlarda kulüpler ve kupalar"), icon: "grid", colorKey: "xox" },
  { id: "xox-karma", ikon: "xox", grup: "ortak", gizli: true, label: _t("Futbolcu XOX · Karma"), desc: _t("Kulüp, ülke ve başarı karışık"), icon: "grid", colorKey: "xox" },
  // Paket 47 (Kerem: "4x4, 5x5, 6x6 kareler … takımdan takıma atlayarak en uzun
  // çizgi") — game_mode "cizgi" (5×5), türleri "cizgi-4" ve "cizgi-6"; ekran
  // screens/UzunCizgiScreen.js (OnlineUzunCizgi), kurallar lib/uzunCizgi.js.
  { id: "cizgi", kisa: _t("Kulüpten kulübe en uzun çizgiyi çek"), ikon: "uzunCizgi", grup: "ortak", label: _t("Uzun Çizgi"), desc: _t("Aynı kulüp tahtası, aynı anda: ortak futbolcuyla kulüpten kulübe atla, en uzun çizgiyi çeken kazanır"), icon: "git-network", colorKey: "xox", rozet: _t("YENİ") },
  { id: "cizgi-4", grup: "ortak", gizli: true, label: _t("Uzun Çizgi · 4×4"), desc: _t("Küçük tahta, 2,5 dakika"), icon: "git-network", colorKey: "xox" },
  { id: "cizgi-6", grup: "ortak", gizli: true, label: _t("Uzun Çizgi · 6×6"), desc: _t("Büyük tahta, 3,5 dakika"), icon: "git-network", colorKey: "xox" },
  { id: "kombo", grup: "ortak", gizli: true, label: _t("Uzun Çizgi · Combo"), desc: _t("Yan yana kulüplerin hepsinde oynamış tek futbolcu"), icon: "git-network", colorKey: "xox" },
  { id: "kombo-6", grup: "ortak", gizli: true, label: _t("Uzun Çizgi · Combo 6×6"), desc: _t("Büyük tahtada combo"), icon: "git-network", colorKey: "xox" },
  { id: "whoami", kisa: _t("Aynı masada ipucu düellosu"), ikon: "kimBu", grup: "bilgi", label: _t("Kim Bu Futbolcu?"), desc: _t("İpuçlarından gizli futbolcuyu bil"), icon: "help-circle", colorKey: "whoAmI" },
  { id: "letter", kisa: _t("Harfle başlayan futbolcuyu ilk sen bul"), ikon: "ilkHarf", grup: "bilgi", label: _t("İlk Harften Bul"), desc: _t("Harfle başlayan futbolcuyu bul"), icon: "text", colorKey: "letters" },
  { id: "letter2", kisa: _t("Harfleri siz seçin, yarış başlasın"), ikon: "harfiSenSec", grup: "bilgi", label: _t("Harfi Sen Seç"), desc: _t("Harfleri siz belirleyin, yarış başlasın"), icon: "create-outline", colorKey: "letters" },
].map((m) => ({ ...m, title: m.label }));
const GRUPLAR = [
  { id: "ortak", baslik: _t("Ortak Futbolcu Oyunları"), ikon: "shield-checkmark" },
  { id: "bilgi", baslik: _t("Bilgi & Hız"), ikon: "bulb" },
];
// Kulüp kimliği (allowedClubIds) gerektirmeyen modlar: kendi üreticileri var.
const KULUPSUZ = new Set(["xox", "xox-ulke", "xox-basari", "xox-karma", "five", "cizgi", "cizgi-4", "cizgi-6", "kombo", "kombo-6"]);
// Hızlı Eşleş'te aranacak modlar: bu sürümün oynayabildiği bütün online modlar.
const HIZLI_MODLAR = GAME_MODES.map((m) => m.id);
// Lobideki bir mod kartının başlat sayfası için mod nesnesi (OyunBaslat biçimi).
const ORTAK_TURLER = [
  { mod: "classic", label: _t("Kulüp × Kulüp"), alt: _t("İki kulüp çıkar, ortak futbolcuyu ilk yazan alır") },
  { mod: "country", label: _t("Kulüp × Ülke"), alt: _t("O ülkeden, o kulüpte oynamış futbolcuyu ilk yazan alır") },
  { mod: "draft", label: _t("Takımı sen seç"), alt: _t("İkiniz de gizlice birer takım seçersiniz; 3-2-1'den sonra açılır, önce doğru yazan alır") },
];
// Paket 37 — XOX penceresinde NASIL? (offline'daki ızgara türleri)
const XOX_TURLER = [
  { mod: "xox", label: _t("Sadece kulüpler"), alt: _t("Satır ve sütunlar kulüp; ortak futbolcuyu söyle, kareyi kap") },
  { mod: "xox-ulke", label: _t("Kulüp + Ülke"), alt: _t("Bazı satır/sütunlar ülke: o ülkeden, o kulüpte oynamış biri") },
  { mod: "xox-basari", label: _t("Kulüp + Başarı"), alt: _t("Bazı satır/sütunlar kupa: o kulüpte oynamış, o kupayı kazanmış biri") },
  { mod: "xox-karma", label: _t("Karma"), alt: _t("Kulüp, ülke ve başarı karışık") },
];
// Paket 47 — Uzun Çizgi tahta boyları
const CIZGI_TURLER = [
  { mod: "cizgi-4", label: "4×4", alt: _t("Küçük tahta, 2,5 dakika") },
  { mod: "cizgi", label: "5×5", alt: _t("Standart tahta, 3 dakika (dereceli maçlar bununla)") },
  { mod: "cizgi-6", label: "6×6", alt: _t("Büyük tahta, 3,5 dakika") },
  // Paket 50 — Combo (düz çizgide yan yana kulüplerin hepsinde oynamış tek futbolcu)
  { mod: "kombo", label: _t("Combo"), alt: _t("Yan yana kulüplerin hepsinde oynamış tek futbolcu: uzun combo, çok puan (5×5)") },
  { mod: "kombo-6", label: _t("Combo 6×6"), alt: _t("Büyük tahtada combo, 3,5 dakika") },
];
const cizgiMi = (id) => typeof id === "string" && (id === "cizgi" || id.startsWith("cizgi-") || id === "kombo" || id.startsWith("kombo-"));
const _baslatOnbellek = new Map();   // aynı kart → aynı nesne (pencere her çizimde sıfırlanmasın)
export function onlineBaslatModu(m) {
  if (!m) return null;
  if (!_baslatOnbellek.has(m.id)) _baslatOnbellek.set(m.id, baslatModuKur(m));
  return _baslatOnbellek.get(m.id);
}
function baslatModuKur(m) {
  const ortak = m.id === "classic" || m.id === "country" || m.id === "draft";
  const xox = xoxMu(m.id);
  const cizgi = cizgiMi(m.id);
  const turler = ortak ? ORTAK_TURLER : xox ? XOX_TURLER : cizgi ? CIZGI_TURLER : null;
  const options = turler
    ? turler.map((t) => ({ id: t.mod, rakip: "online", label: t.label, alt: t.alt, sekme: true, params: { mod: t.mod } }))
    : [{ id: m.id, rakip: "online", label: m.label, alt: m.desc, sekme: true, params: { mod: m.id } }];
  return {
    key: `online-${ortak ? "ortak" : xox ? "xox" : cizgi ? "cizgi" : m.id}`,
    title: ortak ? _t("Ortak Kulüp") : xox ? _t("Futbolcu XOX") : cizgi ? _t("Uzun Çizgi") : m.label,
    ikon: ortak ? "ortakKulup" : m.ikon,
    icon: m.icon,
    options,
    secili: turler ? Math.max(0, turler.findIndex((t) => t.mod === m.id)) : 0,
  };
}
export const xoxMu = (id) => typeof id === "string" && (id === "xox" || id.startsWith("xox-"));
const KODLA_KATIL = { ikon: "kodlaKatil", title: _t("Kodla Katıl"), desc: _t("Arkadaşın oda kurduysa 5 haneli kodunu yaz"), icon: "key", colorKey: "online" };
const MEYDAN = { ikon: "meydanOkuma", title: _t("Meydan Okuma"), desc: _t("10 soruyu çöz, kodunu gönder. Arkadaşın müsait olunca çözsün"), icon: "paper-plane", colorKey: "dailyPuzzle" };
export const ONERI_SN = 30;          // rastgele aramada öneri kartının çıkış süresi
// Puana göre eşleşme penceresi (sn cinsinden bekleme -> izin verilen puan farkı; null = herkes)
export function eslesmePenceresi(gecenSn) {
  if (gecenSn >= 30) return null;
  return 150 + 100 * Math.floor(gecenSn / 10);
}
const YOKLAMA_MS = 6000;             // beklerken daha eski bir rastgele oda var mı?

export default function OnlineLobbyScreen({ onRoomReady, onCpu, onMeydanOkuma, modIstegi }) {
  // Paket 49 — maç kuralları (başlat penceresindeki MAÇ AYARLARI) cihazda saklı.
  const { settings: appSettings } = useAppSettings();
  const kurallarFor = (mod) => { const a = kuralAilesi(mod); return a ? kayitliKurallar(appSettings, a) : null; };
  const gunun = gununModu();   // Paket 34: 2× XP rozeti
  const baslangicModu = modIstegi && modIstegi.mod;
  const eslesme = useEslesmeProfili();
  const [leagueModalOpen, setLeagueModalOpen] = useState(false);
  const [gameMode, setGameMode] = useState(baslangicModu && GAME_MODES.some((m) => m.id === baslangicModu) ? baslangicModu : "classic");
  const [hizli, setHizli] = useState(false);       // Hızlı Eşleş araması mı (her mod)
  const { kart: derece } = useDerece();
  const [liderlikAcik, setLiderlikAcik] = useState(false);
  const [adIstegi, setAdIstegi] = useState(null);   // ad seçilince çalışacak arama
  const [adOnerisi, setAdOnerisi] = useState("");
  const gecenRef = useRef(0);
  // ekran: ana | arama (rastgele) | oda (arkadaş odası bekliyor)
  const [ekran, setEkran] = useState("ana");
  // açık pencere: { tip: "mod", mod } | { tip: "katil" } | { tip: "meydan", kodGir }
  const [pencere, setPencere] = useState(null);
  const [oda, setOda] = useState(null);           // bekleyen odanın satırı
  const [joinCode, setJoinCode] = useState("");
  const [meydanKod, setMeydanKod] = useState("");
  const [calisiyor, setCalisiyor] = useState(false);
  const [hata, setHata] = useState("");
  const [gecen, setGecen] = useState(0);
  const [sonMeydan, setSonMeydan] = useState(null);
  const birakRef = useRef(null);
  const odaRef = useRef(null);
  const botSnRef = useRef(20);
  const botaGeciyorRef = useRef(false);
  const canliRef = useRef(true);

  // Tüm Modlar → "XOX Online" gibi girişler o modun penceresini açık getirir.
  // (modIstegi her girişte yeni bir nesne: aynı mod ikinci kez istense de uygulanır.)
  // Paket 32: 3-2-1 penceresinden "eylem" de gelir (rastgele | oda | katil) —
  // o zaman pencere açılmadan doğrudan o adım başlar. Dereceli aramada takma ad
  // kontrolü derece kartına bakıyor; kart gelene kadar (en çok 1,5 sn) beklenir.
  const islenenIstekRef = useRef(null);
  useEffect(() => {
    if (!modIstegi || islenenIstekRef.current === modIstegi) return;
    const m = baslangicModu && GAME_MODES.find((x) => x.id === baslangicModu);
    if (!m) return;
    const eylem = modIstegi.eylem;
    const yap = () => {
      if (islenenIstekRef.current === modIstegi) return;
      islenenIstekRef.current = modIstegi;
      setGameMode(m.id);
      if (eylem === "rastgele") rastgeleAra(m.id);
      else if (eylem === "oda") arkadasOdasiKur(m.id);
      else if (eylem === "katil") { setHata(""); setPencere({ tip: "katil" }); }
      else setPencere({ tip: "mod", mod: m });
    };
    if (eylem !== "rastgele" || derece) { yap(); return; }
    const t = setTimeout(yap, 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modIstegi, derece]);

  useEffect(() => {
    meydanGecmisi().then((g) => canliRef.current && setSonMeydan(g[0] || null)).catch(() => {});
    return () => {
      canliRef.current = false;
      birakRef.current?.();
      if (odaRef.current) odayiKapat(odaRef.current.id);
    };
  }, []);

  function hazir(room) {
    try { require("../lib/olcum").olay("online_eslesme", { mod: room && room.gameMode, veri: { sn: gecenRef.current, d: room && room.isRanked ? 1 : 0, h: hizli ? 1 : 0 } }); } catch (e) {}
    birakRef.current?.();
    birakRef.current = null;
    odaRef.current = null;
    setOda(null);
    setEkran("ana");
    setPencere(null);
    setCalisiyor(false);
    onRoomReady(room);
  }

  function hataGoster(e) {
    setHata(e?.message || String(e || _t("Bir şeyler ters gitti")));
    setCalisiyor(false);
  }

  async function odaKurVeBekle(rastgele, mod) {
    // Paket 27: dereceli (rastgele) odada herkes aynı Dengeli havuz; arkadaş odasında kuranın profili.
    const profil = rastgele ? standartProfil() : eslesme.derlenmis;
    const allowedClubIds = KULUPSUZ.has(mod) ? null : await kulupKimlikleri(profil.onlineKapsam());
    const puan = derece && Number.isFinite(derece.puan) ? derece.puan : null;
    const satir = await odaKur({ gameMode: mod, isRanked: rastgele, allowedClubIds, rastgele, puan: rastgele ? puan : null, kurallar: kurallarFor(mod) });
    if (!canliRef.current) { odayiKapat(satir.id); return null; }
    odaRef.current = satir;
    setOda(satir);
    birakRef.current = odaAktifOlunca(satir.id, (yeni) => hazir(odaNesnesi({ ...satir, ...yeni }, 1)));
    return satir;
  }

  // --- 1) Rastgele rakip ------------------------------------------------------
  // herMod: Hızlı Eşleş — bekleyen her moddaki odaya bakar, yoksa `mod` odası kurar.
  // Dereceli aramadan önce takma ad (yoksa) seçtirilir.
  function rastgeleAra(mod, herMod = false) {
    if (derece && derece.durum === "tamam" && !derece.takma_ad) {
      setPencere(null);
      getProfile().then((p) => setAdOnerisi((p && p.name) || "")).catch(() => {});
      setAdIstegi(() => () => aramayaBasla(mod, herMod));
      return;
    }
    aramayaBasla(mod, herMod);
  }

  async function aramayaBasla(mod, herMod = false) {
    setGameMode(mod);
    setHizli(herMod);
    setPencere(null);
    setHata("");
    setCalisiyor(true);
    setEkran("arama");
    setGecen(0);
    gecenRef.current = 0;
    // Paket 47 — bu sürede gerçek rakip çıkmazsa bot (desteklenen modlarda)
    botSnRef.current = Math.round(BOT_BEKLEME_SN[0] + Math.random() * (BOT_BEKLEME_SN[1] - BOT_BEKLEME_SN[0]));
    try {
      const puan = derece && Number.isFinite(derece.puan) ? derece.puan : null;
      const bulunan = await rastgeleOdaBul({ gameMode: mod, modlar: herMod ? HIZLI_MODLAR : null, isRanked: true, puan, pencere: eslesmePenceresi(0) });
      if (bulunan) { hazir(bulunan); return; }
      await odaKurVeBekle(true, mod);
      setCalisiyor(false);
    } catch (e) {
      setEkran("ana");
      hataGoster(e);
    }
  }

  // Paket 47 (Kerem: "online modda rakip yokken cpu ile eşleşsin. yalancı bir
  // isim versin, insan gibi davransın, elo'yu çok etkilemesin") — süre dolunca
  // kendi odamızı kapatır (biri tam o an girdiyse gerçek maç sürer) ve bot
  // odasıyla maçı başlatır. Hızlı Eşleş'te bot Ortak Kulüp oynar.
  useEffect(() => {
    if (ekran !== "arama" || !oda || gecen < botSnRef.current || botaGeciyorRef.current) return;
    const mod = hizli ? "classic" : gameMode;
    if (!BOT_MODLARI.has(mod)) return;
    botaGeciyorRef.current = true;
    (async () => {
      const kapandi = await odayiKapatDogrula(oda.id);
      if (!kapandi || !canliRef.current) { botaGeciyorRef.current = false; return; }
      odaRef.current = null;
      const puan = derece && Number.isFinite(derece.puan) ? derece.puan : 1000;
      hazir(botOdasi(mod, puan, kurallarFor(mod)));
      botaGeciyorRef.current = false;
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ekran, oda, gecen, hizli, gameMode]);

  // Arama sürerken: sayaç + daha önce kurulmuş bir rastgele oda çıktı mı?
  useEffect(() => {
    if (ekran !== "arama" || !oda) return;
    const t = setInterval(() => setGecen((g) => { gecenRef.current = g + 1; return g + 1; }), 1000);
    const y = setInterval(async () => {
      try {
        const puan = derece && Number.isFinite(derece.puan) ? derece.puan : null;
        const eski = await rastgeleOdaBul({ gameMode, modlar: hizli ? HIZLI_MODLAR : null, isRanked: true, oncesi: oda.created_at, puan, pencere: eslesmePenceresi(gecenRef.current) });
        if (!eski || !canliRef.current) return;
        birakRef.current?.();
        await odayiKapat(oda.id);
        hazir(eski);
      } catch (e) {}
    }, YOKLAMA_MS);
    return () => { clearInterval(t); clearInterval(y); };
  }, [ekran, oda, gameMode, hizli, derece && derece.puan]);

  // --- 2) Arkadaşınla ---------------------------------------------------------
  async function arkadasOdasiKur(mod) {
    setGameMode(mod);
    setPencere(null);
    setHata("");
    setCalisiyor(true);
    setEkran("oda");
    try { await odaKurVeBekle(false, mod); setCalisiyor(false); } catch (e) { setEkran("ana"); hataGoster(e); }
  }

  async function koduylaGir() {
    if (!joinCode.trim()) return;
    setHata("");
    setCalisiyor(true);
    try { hazir(await koduylaKatil(joinCode)); } catch (e) { hataGoster(e); }
  }

  function bekleyiIptal() {
    try { require("../lib/olcum").olay("online_iptal", { mod: gameMode, veri: { sn: gecenRef.current } }); } catch (e) {}
    birakRef.current?.();
    birakRef.current = null;
    if (odaRef.current) odayiKapat(odaRef.current.id);
    odaRef.current = null;
    setOda(null);
    setEkran("ana");
    setCalisiyor(false);
  }

  function koduPaylas() {
    if (!oda) return;
    const mod = GAME_MODES.find((m) => m.id === gameMode);
    // Paket 49 — mesajda uygulamayı indirtecek bağlantı (oda kodu sayfada da görünür).
    Share.share({ message: davetMetni({ mod: mod ? mod.label : "", kod: oda.code }) }).catch(() => {});
  }

  function cpuyaGec() {
    const m = gameMode;
    bekleyiIptal();
    onCpu && onCpu(m);
  }

  const seciliMod = GAME_MODES.find((m) => m.id === gameMode) || GAME_MODES[0];

  // ---------------------------------------------------------------- bekleme ekranları
  if (ekran === "arama" || ekran === "oda") {
    const rastgele = ekran === "arama";
    const oneri = rastgele && gecen >= ONERI_SN;
    return (
      <GameBackground style={styles.container}>
        <KlavyeScroll contentContainerStyle={[styles.scrollContent, styles.beklemePay]} showsVerticalScrollIndicator={false}>
          <TabHeader compact />
          <View style={styles.waitCard}>
            <View style={styles.modRozet}>
              <Ionicons name={seciliMod.icon} size={14} color={COLORS.accent} />
              <Text style={styles.modRozetYazi}>{rastgele && hizli ? _t("Hızlı Eşleş · her mod") : seciliMod.label} · {rastgele ? _t("Dereceli") : _t("Dostluk")}</Text>
            </View>
            {rastgele ? (
              <>
                <ActivityIndicator color={COLORS.accent} size="large" style={{ marginTop: SPACING.lg }} />
                <Text style={styles.waitTitle}>{oda ? _t("Rakip aranıyor…") : _t("Bağlanılıyor…")}</Text>
                {oda ? <Text style={styles.sayac}>{`${Math.floor(gecen / 60)}:${String(gecen % 60).padStart(2, "0")}`}</Text> : null}
              </>
            ) : (
              <>
                <Text style={styles.label}>{_t("Bu kodu arkadaşına gönder")}</Text>
                <Text style={styles.codeText} selectable>{oda ? oda.code : "·····"}</Text>
                <SoundPressable style={[styles.primaryBtn, { alignSelf: "stretch", marginTop: SPACING.md }]} onPress={koduPaylas} disabled={!oda}>
                  <Ionicons name="share-social" size={20} color={COLORS.accentDark} />
                  <Text style={styles.primaryBtnText}>{_t("Kodu Paylaş")}</Text>
                </SoundPressable>
                <ActivityIndicator color={COLORS.accent} style={{ marginTop: SPACING.lg }} />
                <Text style={styles.waitingText}>{_t("Arkadaşın bekleniyor...")}</Text>
              </>
            )}
          </View>

          {oneri ? (
            <View style={styles.oneriKart}>
              <Ionicons name="people" size={22} color={COLORS.cta} />
              <Text style={styles.oneriBaslik}>{_t("Şu an çevrimiçi rakip az")}</Text>
              <Text style={styles.oneriYazi}>{_t(
                "Arkadaşını çağır: aşağıdaki kodu gönder, o da Kodla Katıl'a yazsın. Ya da bu arada CPU'ya karşı oyna."
              )}</Text>
              <Text style={styles.oneriKod} selectable>{oda?.code}</Text>
              <SoundPressable style={[styles.primaryBtn, { alignSelf: "stretch" }]} onPress={koduPaylas}>
                <Ionicons name="share-social" size={20} color={COLORS.accentDark} />
                <Text style={styles.primaryBtnText}>{_t("Arkadaşına Gönder")}</Text>
              </SoundPressable>
              <SoundPressable style={[styles.secondaryBtn, { alignSelf: "stretch" }]} onPress={cpuyaGec}>
                <Ionicons name="hardware-chip" size={18} color={COLORS.text} />
                <Text style={styles.secondaryBtnText}>{_t("Bu arada CPU'ya karşı oyna")}</Text>
              </SoundPressable>
            </View>
          ) : null}

          <SoundPressable onPress={bekleyiIptal} style={styles.cancelPill}>
            <Text style={styles.cancelPillText}>{rastgele ? _t("Aramayı İptal Et") : _t("İptal Et")}</Text>
          </SoundPressable>
        </KlavyeScroll>
      </GameBackground>
    );
  }

  // ---------------------------------------------------------------- ana ekran
  const meydanBasla = (kod) => { setPencere(null); onMeydanOkuma && onMeydanOkuma(kod); };
  const pencereMod = pencere?.tip === "katil" ? KODLA_KATIL : pencere?.tip === "meydan" ? MEYDAN : null;
  let pencereIcerik = null;
  let secenekler = [];
  // Paket 32 — mod penceresi artık 3-2-1'deki başlat sayfası (components/OyunBaslat.js):
  // Ortak Kulüp'te NASIL? (Kulüp × Kulüp / Kulüp × Ülke / Takımı sen seç), altında
  // RASTGELE RAKİP + ARKADAŞINLA OYNA + "kodla katıl". Eskiden 5 satırlık liste.
  const baslatMod = pencere?.tip === "mod" ? onlineBaslatModu(pencere.mod) : null;
  if (pencere?.tip === "meydan" && !pencere.kodGir) {
    secenekler = [
      { anahtar: "yeni", grup: _t("ÇEVRİMDIŞI DA OLUR"), ikon: "paper-plane", label: _t("Meydan Oku"), alt: _t("10 soru çöz, kodunu gönder"), onPress: () => meydanBasla() },
      { anahtar: "kod", grup: _t("ÇEVRİMDIŞI DA OLUR"), ikon: "mail-open", label: _t("Kodu Gir"), alt: _t("Sana gelen meydan okumayı kabul et"), onPress: () => { setMeydanKod(""); setPencere({ tip: "meydan", kodGir: true }); } },
    ];
  } else if (pencere?.tip === "katil" || pencere?.tip === "meydan") {
    const katil = pencere.tip === "katil";
    const deger = katil ? joinCode : meydanKod;
    const gonder = () => { if (!deger.trim()) return; if (katil) koduylaGir(); else meydanBasla(deger.trim()); };
    pencereIcerik = (
      <View style={modStilleri.modalOptions}>
        <Text style={modStilleri.kiminle}>{katil ? _t("Oda kodu") : _t("Meydan okuma kodu")}</Text>
        <TextInput
          value={deger}
          onChangeText={(t) => { (katil ? setJoinCode : setMeydanKod)(t); setHata(""); }}
          placeholder={katil ? _t("ODA KODU") : _t("MEYDAN OKUMA KODU")}
          placeholderTextColor={COLORS.textFaint}
          autoCapitalize="characters"
          autoCorrect={false}
          autoFocus
          style={styles.input}
          onSubmitEditing={gonder}
        />
        {hata ? <Text style={styles.pencereHata}>{hata}</Text> : null}
        <SoundPressable style={modStilleri.modalOptionBtn} onPress={gonder} disabled={calisiyor}>
          <Ionicons name={katil ? "enter" : "checkmark-circle"} size={20} color={COLORS.accentDark} />
          <Text style={modStilleri.modalOptionText}>{katil ? (calisiyor ? _t("Katılıyor...") : _t("Katıl")) : _t("Kabul Et")}</Text>
        </SoundPressable>
      </View>
    );
  }

  return (
    <GameBackground style={styles.container} klavye="pay">
      <KlavyeScroll contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.ustKisim}>
          {/* Paket 34 — sekme başlığı standardı; derece rozeti sağ üstte */}
          <TabHeader baslik={_t("Online")} sag={<DereceRozeti kart={derece} onPress={() => setLiderlikAcik(true)} />} />
          <View style={styles.ayarSatir}>
            <SoundPressable onPress={() => setLeagueModalOpen(true)} style={styles.presetRow}>
              <Ionicons name="options-outline" size={16} color={COLORS.textMuted} />
              <Text style={styles.presetRowText} numberOfLines={1}>{_t("Arkadaş odası:")}{" "}{eslesme.derlenmis.etiket}</Text>
            </SoundPressable>
          </View>
          {/* Paket 22 — Hızlı Eşleş: her moddaki bekleyen ilk rakip */}
          <SoundPressable
            onPress={() => rastgeleAra("classic", true)}
            disabled={calisiyor}
            style={styles.hizliBtn}
            accessibilityRole="button"
            accessibilityLabel={_t("Hızlı Eşleş")}
          >
            <View style={styles.hizliIkon}>
              <Ionicons name="flash" size={24} color={COLORS.markaDugmeYazi} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.hizliBaslik}>{_t("Hızlı Eşleş")}</Text>
              <Text style={styles.hizliAlt} numberOfLines={2}>{_t("Mod fark etmez — bekleyen ilk rakiple hemen başla")}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={saydam(COLORS.markaUst, 0.8)} />
          </SoundPressable>
          {hata && !pencere ? (
            <View style={styles.errorCard}>
              <Ionicons name="alert-circle" size={20} color={COLORS.danger} />
              <Text style={styles.errorText}>{hata}</Text>
            </View>
          ) : null}
        </View>
        <EslesmeProfiliPenceresi
          visible={leagueModalOpen}
          profil={eslesme.profil}
          online
          onUygula={(p) => { eslesme.setMacProfili(p); setLeagueModalOpen(false); }}
          onVarsayilanYap={(p) => { eslesme.genelKaydet(p); setLeagueModalOpen(false); }}
          onClose={() => setLeagueModalOpen(false)}
        />

        {/* Paket 34 — Tüm Modlar ile aynı OYUN KAROLARI (components/ModKaro.js) */}
        <BolumBasligi>{_t("Modlar")}</BolumBasligi>
        <ModIzgarasi>
          {GAME_MODES.filter((m) => !m.gizli).map((m) => (
            <ModKaro
              key={m.id}
              ikon={m.ikon}
              icon={m.icon}
              baslik={m.kisaAd || m.label}
              alt={m.kisa || m.desc}
              rozet={m.rozet}
              gunun={ONLINE_GRUP[m.id] === gunun.grup}
              accessibilityLabel={m.label}
              onPress={() => { setHata(""); setGameMode(m.id); setPencere({ tip: "mod", mod: m }); }}
            />
          ))}
        </ModIzgarasi>

        <BolumBasligi>{_t("Arkadaşınla")}</BolumBasligi>
        <ModIzgarasi>
          <ModKaro ikon={KODLA_KATIL.ikon} baslik={KODLA_KATIL.title} alt={_t("Arkadaşının 5 haneli kodu")} accessibilityLabel={KODLA_KATIL.title} onPress={() => { setHata(""); setPencere({ tip: "katil" }); }} />
          <ModKaro ikon={MEYDAN.ikon} baslik={MEYDAN.title} alt={_t("10 soru, sonra kodunu gönder")} rozet={_t("ÇEVRİMDIŞI")} accessibilityLabel={MEYDAN.title} onPress={() => setPencere({ tip: "meydan" })} />
        </ModIzgarasi>
      </KlavyeScroll>

      <ModSecimPenceresi
        mod={pencereMod}
        soru={pencere?.tip === "meydan" ? _t("Ne yapmak istiyorsun?") : null}
        secenekler={secenekler}
        altYazi={pencere?.tip === "meydan" && sonMeydan ? _t("Son: {0}", [
          sonMeydan.rakip ? `${sonMeydan.ben.dogru}-${sonMeydan.rakip.dogru}` : _t("{0}/10 gönderildi", [sonMeydan.ben.dogru])
        ]) : null}
        onClose={() => { setPencere(null); setHata(""); }}
      >
        {pencereIcerik}
      </ModSecimPenceresi>
      <OyunBaslatPenceresi
        mod={baslatMod}
        mesgul={calisiyor}
        hata={pencere?.tip === "mod" ? hata : null}
        onClose={() => { setPencere(null); setHata(""); }}
        onBasla={(opt, eylem) => {
          const mod = (opt.params && opt.params.mod) || opt.id;
          if (eylem === "rastgele") rastgeleAra(mod);
          else if (eylem === "oda") arkadasOdasiKur(mod);
          else { setHata(""); setPencere({ tip: "katil" }); }
        }}
      />
      <LiderlikPenceresi visible={liderlikAcik} onKapat={() => setLiderlikAcik(false)} />
      <AdSecPenceresi
        visible={!!adIstegi}
        oneri={adOnerisi}
        aciklama={_t(
          "Dereceli maçlarda rakibin ve liderlik tablosu seni bu adla görür. Sonra Online Puan ekranından değiştirebilirsin."
        )}
        onKaydet={() => { const f = adIstegi; setAdIstegi(null); f && f(); }}
        onKapat={() => setAdIstegi(null)}
      />
    </GameBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg, paddingTop: SPACING.xxl },
  // Bekleme ekranlarında yatay pay burada; ana ekranda bölümler (ModBolumu) kendi payını veriyor.
  scrollContent: { paddingBottom: 60 },
  ustKisim: { paddingHorizontal: SPACING.xl },
  beklemePay: { paddingHorizontal: SPACING.lg },
  title: { ...TYPE.h1, marginBottom: SPACING.md },
  pencereHata: { color: COLORS.danger, fontSize: 13, textAlign: "center" },



  ayarSatir: { flexDirection: "row", gap: SPACING.sm, marginBottom: SPACING.lg },
  presetRow: {
    flex: 1, flexDirection: "row", alignItems: "center", gap: SPACING.sm, backgroundColor: saydam(COLORS.text, 0.06),
    borderRadius: RADIUS.pill, paddingVertical: 10, paddingHorizontal: SPACING.md,
  },
  presetRowText: { ...TYPE.caption, color: COLORS.text, fontWeight: "800", flex: 1 },
  // Paket 32 (Kerem: liste kartlarının renkleri) — Hızlı Eşleş artık sarı şerit değil:
  // 3-2-1 vitrini gibi kulüp renginde (KİMLİK katmanı), eylem rengi yalnız yuvarlak ikonda.
  hizliBtn: {
    flexDirection: "row", alignItems: "center", gap: SPACING.md, backgroundColor: COLORS.marka, borderRadius: 20,
    paddingVertical: 16, paddingHorizontal: SPACING.lg, marginBottom: SPACING.lg, overflow: "hidden",
  },
  hizliIkon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.markaDugme },
  hizliBaslik: { color: COLORS.markaUst, fontSize: 18, fontWeight: "900" },
  hizliAlt: { color: saydam(COLORS.markaUst, 0.75), fontSize: 12.5, fontWeight: "600", marginTop: 2 },



  primaryBtn: {
    flexDirection: "row", gap: SPACING.sm, backgroundColor: COLORS.accent, borderRadius: RADIUS.lg,
    paddingVertical: 14, alignItems: "center", justifyContent: "center", ...SHADOW.card,
  },
  primaryBtnText: { color: COLORS.accentDark, fontWeight: "900", textTransform: "uppercase", fontSize: 13 },
  secondaryBtn: {
    flexDirection: "row", gap: SPACING.sm, borderColor: COLORS.cardBorder, borderWidth: 1.5, borderRadius: RADIUS.lg,
    paddingVertical: 14, alignItems: "center", justifyContent: "center", marginTop: SPACING.sm,
  },
  secondaryBtnText: { ...TYPE.body, fontWeight: "800", fontSize: 13 },
  input: {
    backgroundColor: COLORS.bg, borderColor: COLORS.cardBorder, borderWidth: 1, borderRadius: RADIUS.lg,
    padding: SPACING.md, color: COLORS.text, fontSize: 20, fontWeight: "800", textAlign: "center", letterSpacing: 4,
  },

  waitCard: {
    alignItems: "center", backgroundColor: COLORS.card, borderColor: COLORS.cardBorder, borderWidth: 1,
    borderRadius: RADIUS.xl, padding: SPACING.xl, marginTop: SPACING.lg, gap: 4, ...SHADOW.card,
  },
  modRozet: {
    flexDirection: "row", alignItems: "center", gap: 6, borderRadius: RADIUS.pill, paddingHorizontal: 10, paddingVertical: 4,
    backgroundColor: COLORS.bg, borderWidth: 1, borderColor: COLORS.cardBorder,
  },
  modRozetYazi: { ...TYPE.caption, fontSize: 12, fontWeight: "800", color: COLORS.text },
  waitTitle: { ...TYPE.h2, marginTop: SPACING.md, textAlign: "center" },
  sayac: { fontSize: 28, fontWeight: "900", color: COLORS.accent, marginTop: 4 },
  label: { ...TYPE.caption, textTransform: "uppercase", letterSpacing: 1, marginTop: SPACING.md },
  codeText: { color: COLORS.accent, fontSize: 44, fontWeight: "900", letterSpacing: 8, marginTop: SPACING.sm },
  waitingText: { ...TYPE.caption, marginTop: SPACING.sm },
  oneriKart: {
    alignItems: "center", gap: SPACING.sm, marginTop: SPACING.md, padding: SPACING.lg, borderRadius: RADIUS.xl,
    backgroundColor: COLORS.card, borderWidth: 2, borderColor: COLORS.cta,
  },
  oneriBaslik: { ...TYPE.h3, color: COLORS.cta },
  oneriYazi: { ...TYPE.caption, textAlign: "center" },
  oneriKod: { fontSize: 30, fontWeight: "900", letterSpacing: 6, color: COLORS.text },
  cancelPill: {
    alignSelf: "center", marginTop: SPACING.xl, borderColor: COLORS.danger, borderWidth: 1.5, borderRadius: RADIUS.pill,
    paddingVertical: 10, paddingHorizontal: SPACING.xl,
  },
  cancelPillText: { color: COLORS.danger, fontSize: 13, fontWeight: "800" },

  errorCard: {
    flexDirection: "row", alignItems: "center", gap: SPACING.sm, backgroundColor: COLORS.card, borderColor: COLORS.danger,
    borderWidth: 1, borderRadius: RADIUS.lg, padding: SPACING.md, marginTop: SPACING.sm,
  },
  errorText: { color: COLORS.danger, fontSize: 13, flex: 1 },
});
