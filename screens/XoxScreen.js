import { useEkran } from "../lib/ekran";
import { _t } from "../lib/dil";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ModKurulum, { KurulumBolum, SecimCipleri, ZorlukSecici, SureSecici } from "../components/ModKurulum";
import {
  View, Text, TextInput, StyleSheet, ScrollView,
  ActivityIndicator, useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import GameBackground from "../components/GameBackground";
import MacSonuKarti from "../components/MacSonuKarti";
import { useOyuncuAdlari, OyuncuAdlariBolumu, IsimliSkorTablosu } from "../components/OyuncuAdlari";
import { OyunUstCubugu, SkorSeridi, RakipTepkisi, rakipEtiketi } from "../components/MacCercevesi";
import { karakterSec, tepki, kisaAd, bulunma } from "../lib/cpuKarakterleri";
import { taninirlik } from "../lib/taninirlik";
import { KlavyeAlani, KlavyeScroll } from "../components/Klavye";
import SoundPressable from "../components/SoundPressable";
import BilemedimDugmesi from "../components/BilemedimDugmesi";
import { yazmaOldu } from "../lib/yazmaKilidi";
import BackButton from "../components/BackButton";
import TeamBadge from "../components/TeamBadge";
import AnswerFeedback from "../components/AnswerFeedback";
import PoolEmpty from "../components/PoolEmpty";
import { EslesmeProfiliBolumu } from "../components/EslesmeProfiliPenceresi";
import { useEslesmeProfili } from "../lib/useEslesmeProfili";
import TimerBar from "../components/TimerBar";
import { recognitionScore } from "../lib/clubWeights";
import { COLORS, RADIUS, SPACING, TYPE, SHADOW, MODE_COLORS } from "../lib/theme";
import { PLAYERS } from "../lib/players";
import { buildSuggestIndex, suggestPlayers, sesIpuclari } from "../lib/gameEngine";
import { useVoiceInput } from "../lib/useVoiceInput";
import VoiceConfirm from "../components/VoiceConfirm";
import { useAppSettings } from "../lib/SettingsContext";
import { useModVarsayilanlari, useKurulumKapisi, oyunBilgisiniYaz, ayarSatirlari, MOD_TANIMLARI, YONTEM_SECENEKLERI } from "../lib/modAyarlari";
import { useCorrectSound, useWrongSound, useCpuCorrectSound } from "../lib/useGameSounds";
import { unlockPlayer } from "../lib/pokedex";
import { recordRound } from "../lib/stats";
import { addXP, XP_MAC_GALIBIYETI, XP_MAC_MAGLUBIYETI } from "../lib/profile";
import {
  izgaraUret, zorlukAyari10, baslangicDurumu, TEKRAR_SECENEKLERI, IZGARA_TURLERI, basariVerisiVarMi, calinabilirMi, CALMA_HAKKI, CALMA_KURALLARI, calmaKuraliCoz, ARDISIK_BASARISIZ_SINIR,
  kosulTuru, kosulEtiketi, kosulBayragi, kosulIkonu, aksiyonuIsle, hucreCevaplari, kareTukendiMi,
  cpuHucreSec, cpuCevapSec, sonucMetni, ZORLUKLAR, VARSAYILAN_ZORLUK, X, O,
} from "../lib/gridGame";

// ============================================================================
// FUTBOLCU XOX — 12 Eylül 2026 (Kerem: "xox oyunu da eklemek istiyorum.
// hem vs cpu hem aynı ekranda arkadaşla oynama şekli.")
//
// Kurallar lib/gridGame.js'te, saf ve Node testleriyle doğrulanmış. Bu dosya
// yalnızca çizim, CPU'nun gecikmeleri ve girdi.
//
// İki mod TEK ekranda: "cpu" ve "iki" (aynı telefon). Aradaki fark sadece
// O sırasının kimin tarafından oynandığı — kural kodu ikisinde de aynı.
// ============================================================================

// 26 Eylül 2026 — ana menüdeki XOX kartı artık kendi rengini (xox) kullanıyor;
// ekranın içi de aynı renkte olsun ki kart ile ekran tutarlı görünsün.
const VURGU = MODE_COLORS.xox;

// 26 Eylül 2026 (Kerem: "cevap başına süre sınırı koyalım. oyun başında
// seçilsin: 20-30-45-60 sn ve özel giriş, minimum 15 sn") — süre HAMLE
// başına: sıra sana geçtiği an başlıyor (kare seçme + cevap yazma dahil),
// dolunca sıra rakibe geçiyor. CPU'nun kendi düşünme süresi var, sayaç
// sadece insan oyuncuları bağlar.
// ad -> oyuncu nesnesi (maç sonu listesini tanınırlığa göre sıralamak için), ilk ihtiyaçta bir kez.
let _adHaritasi = null;
function adIleOyuncu(ad) {
  if (!_adHaritasi) {
    _adHaritasi = new Map();
    for (const p of PLAYERS) if (!_adHaritasi.has(p.name)) _adHaritasi.set(p.name, p);
  }
  return _adHaritasi.get(ad) || null;
}

const SURE_SECENEKLERI = [20, 30, 45, 60];
const VARSAYILAN_SURE = 30;
const ASGARI_SURE = 15;
const AZAMI_SURE = 300;

// Izgara başlığı: kulüpse logo, ülkeyse bayrak, başarıysa ikon + Türkçe ad.
// 5 Ekim 2026: Online XOX da kullanıyor (screens/OnlineXoxScreen.js).
export function BaslikRozeti({ baslik, boyut }) {
  const tur = kosulTuru(baslik);
  return (
    <>
      {tur === "kulup" ? (
        <TeamBadge name={baslik} size={boyut} />
      ) : (
        <View style={[styles.kosulDaire, { width: boyut, height: boyut, borderRadius: boyut / 2 }]}>
          {tur === "ulke" ? (
            <Text style={{ fontSize: boyut * 0.55 }} allowFontScaling={false}>{kosulBayragi(baslik)}</Text>
          ) : (
            <Ionicons name={kosulIkonu(baslik)} size={boyut * 0.5} color={COLORS.cta} />
          )}
        </View>
      )}
      <Text style={[styles.baslikText, tur !== "kulup" && { color: COLORS.text, fontWeight: "800" }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75}>
        {kosulEtiketi(baslik)}
      </Text>
    </>
  );
}

export default function XoxScreen({ onExit, onExitSilent, rakip }) {
  const playCorrect = useCorrectSound();
  const playWrong = useWrongSound();
  const playCpuCorrect = useCpuCorrectSound();

  // 4 Ekim 2026 (.28743) — Tüm Modlar'daki rakip seçimi (CPU / Yanımdaki) rota parametresiyle gelir.
  const [rakipTipi, setRakipTipi] = useState(rakip === "iki" ? "iki" : "cpu");   // "cpu" | "iki"
  const { adlar } = useOyuncuAdlari(2);
  // 27 Eylül 2026: zorluk 1-10 (bkz. lib/modAyarlari.js, gridGame zorlukAyari10)
  const [zorluk, setZorluk] = useState(4);
  // 4 Ekim 2026 — CPU gerçek rakip (lib/cpuKarakterleri.js)
  const karakter = useMemo(() => karakterSec(zorluk), [zorluk]);
  // 27 Eylül 2026 — ızgara türü: sadece kulüp / kulüp+ülke / kulüp+başarı / karma
  const [izgaraTuru, setIzgaraTuru] = useState("kulup");
  // 4 Ekim 2026 — çalma kuralı (oyuncu başı 3 hak). Paket 24 (Kerem: "xox çalma
  // kuralı default kapalı olsun. ayarlardan ayarlansın.") — varsayılan KAPALI;
  // Ayarlar > Mod Varsayılanları > Futbolcu XOX ya da Maç Ayarları'ndan açılır.
  // Paket 42 — çalma kuralı üç seçenekli: kapalı | hak (3 çalma) | katlama (anında düello)
  const [calma, setCalma] = useState("kapali");
  // Paket 42 — tahta çizgisiz dolarsa berabere; açıksa bir kez yeni ızgarayla uzatma.
  const [uzatma, setUzatma] = useState(false);
  // Paket 49 — bir futbolcu maçta bir kez (varsayılan kapalı).
  const [tekKullanim, setTekKullanim] = useState(false);
  const xoxAyar = useMemo(() => zorlukAyari10(zorluk), [zorluk]);
  const [inputMode, setInputMode] = useState("keyboard");
  const [basladi, setBasladi] = useState(false);
  const [hazirlaniyor, setHazirlaniyor] = useState(false);
  const [durum, setDurum] = useState(null);
  // Paket 31 — rakibin "düşünüyorum" sözü (hamle başına bir kez seçilir)
  const dusunceSozu = useMemo(() => tepki(karakter, "dusunuyor"), [karakter, durum && durum.hamleNo]);
  const [girdi, setGirdi] = useState("");
  const [geriBildirim, setGeriBildirim] = useState(null);
  const [cpuDusunuyor, setCpuDusunuyor] = useState(false);
  const [uretilemedi, setUretilemedi] = useState(false);
  const [cevapSuresi, setCevapSuresi] = useState(VARSAYILAN_SURE);
  const [kalanSure, setKalanSure] = useState(null);
  const [cevaplarAcik, setCevaplarAcik] = useState(true);
  const { width: ekranGenislik } = useEkran();

  // Sesli cevap durumu — süre sayacı bunlara baktığı için yukarıda tanımlı.
  const seciliRef = useRef(null);
  seciliRef.current = durum?.secili ? durum : null;
  const { isRecording, isProcessing, startRecording, stopRecording } = useVoiceInput(() => {
    const d = seciliRef.current;
    if (!d || !d.secili) return [];
    return sesIpuclari(PLAYERS, [d.izgara.satirlar[d.secili.satir], d.izgara.sutunlar[d.secili.sutun]].filter((h) => kosulTuru(h) === "kulup"));
  });
  const [sesHatasi, setSesHatasi] = useState(null);
  const [sesOnayIstegi, setSesOnayIstegi] = useState(null);
  const { settings: appSettings } = useAppSettings();
  // Çalma kuralı tercihi de "son seçimler" arasında hatırlanır. Paket 24: anahtar
  // `calmaKurali` (eski `calma` anahtarı herkeste "açık" kayıtlıydı; yeni
  // varsayılan kapalı olsun diye eski kayıt okunmuyor).
  const calmaYuklendi = useRef(false);
  useEffect(() => {
    if (calmaYuklendi.current || !appSettings) return;
    const k = appSettings.modVarsayilanlari && appSettings.modVarsayilanlari.xox;
    if (!k) return;
    calmaYuklendi.current = true;
    if (k.calmaKurali != null) setCalma(calmaKuraliCoz(k.calmaKurali));
    if (typeof k.uzatma === "boolean") setUzatma(k.uzatma);
    if (typeof k.tekKullanim === "boolean") setTekKullanim(k.tekKullanim);
  }, [appSettings]);
  const sesOnayiAcik = appSettings?.voiceConfirm !== false;


  // 26 Eylül 2026 (Kerem: "logolar ideal boyutta değil") — logo eskiden sabit
  // 26 px'ti; 4 sütunluk ızgarada kare ~80 px olduğu için çok küçük kalıyordu.
  // Artık başlık karesinin genişliğinden hesaplanıyor (~%55), altına ad sığıyor.
  const baslikKare = (ekranGenislik - SPACING.lg * 2 - 4 * 3) / 4;
  const logoBoyut = Math.round(Math.max(28, Math.min(58, baslikKare * 0.55)));

  const baglam = useMemo(() => ({ veriSeti: PLAYERS }), []);
  const suggestIndex = useMemo(() => buildSuggestIndex(PLAYERS), []);
  const oneriler = useMemo(
    () => (girdi.trim().length < 3 ? [] : suggestPlayers(suggestIndex, girdi)),
    [suggestIndex, girdi]
  );

  const cpuyaKarsi = rakipTipi === "cpu";
  // CPU her zaman O; insan (ya da 1. oyuncu) X. Böylece "sıra bende mi"
  // sorusunun cevabı tek bir yerde duruyor.
  const benimSiram = !cpuyaKarsi || durum?.sira === X;

  const zamanlayiciRef = useRef(null);
  useEffect(() => () => { if (zamanlayiciRef.current) clearTimeout(zamanlayiciRef.current); }, []);

  // 28 Eylül 2026 — Eşleşme Profili (Ayarlar'daki genel profil; kurulumda bu maç için değişir)
  const eslesme = useEslesmeProfili();
  const yeniOyun = useCallback(() => {
    setHazirlaniyor(true);
    setUretilemedi(false);
    // Izgara üretimi ilk çağrıda ikili tablosunu kuruyor (~0,1 sn). Bir kare
    // bekletip göstergeyi çizdiriyoruz ki ekran donuk açılmasın.
    setTimeout(() => {
      // 13 Eylül 2026 (Kerem: "gelen takımlar zorluk derecesine göre daha kolay
      // olmalı") — ızgara ARTIK zorluğa göre kuruluyor; eskiden zorluk sadece
      // CPU'yu etkiliyordu, soru her seviyede aynı zorluktaydı.
      const izgara = izgaraUret(PLAYERS, xoxAyar, Math.random, izgaraTuru, eslesme.derlenmis, { gecmis: true });
      if (!izgara) { setUretilemedi(true); setHazirlaniyor(false); return; }
      // veriSeti veriliyor: dokuz karenin cevapları bir kez hesaplanıp durumda
      // saklanıyor (bkz. lib/gridGame.js baslangicDurumu).
      setDurum(baslangicDurumu(izgara, X, PLAYERS, { calma: calma === "hak", katlama: calma === "katlama", uzatma, tekKullanim }));
      setGirdi("");
      setGeriBildirim(null);
      setHazirlaniyor(false);
      setBasladi(true);
    }, 40);
  }, [xoxAyar, izgaraTuru, eslesme.derlenmis, calma, uzatma, tekKullanim]);

  // --- Paket 42: uzatma — tahta çizgisiz doldu, yeni ızgara (eski takımlar hariç) --
  useEffect(() => {
    if (!durum || !durum.uzatmaBekliyor) return;
    setGeriBildirim({ anahtar: Date.now() + Math.random(), correct: true, message: _t("Çizgi yok — UZATMA! Yeni ızgara geliyor") });
    const t = setTimeout(() => {
      const eski = new Set([...durum.izgara.satirlar, ...durum.izgara.sutunlar]);
      let enIyi = null, enAz = Infinity;
      for (let i = 0; i < 8; i++) {
        const iz = izgaraUret(PLAYERS, xoxAyar, Math.random, izgaraTuru, eslesme.derlenmis, { gecmis: true });
        if (!iz) continue;
        const ortak = [...iz.satirlar, ...iz.sutunlar].filter((k) => eski.has(k)).length;
        if (ortak < enAz) { enIyi = iz; enAz = ortak; }
        if (ortak === 0) break;
      }
      setDurum((d) => {
        if (!d || !d.uzatmaBekliyor) return d;
        if (!enIyi) return { ...d, uzatmaBekliyor: false, bitti: true, kazanan: "berabere", bitisSebebi: "dolu" };
        return aksiyonuIsle(d, { tip: "uzatma", izgara: enIyi }, baglam) || d;
      });
    }, 1800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [durum && durum.uzatmaBekliyor]);

  // --- CPU sırası ----------------------------------------------------------
  useEffect(() => {
    if (!durum || durum.bitti || !cpuyaKarsi || durum.uzatmaBekliyor) return;
    if (durum.sira !== O || (durum.secili && !durum.duello)) return;

    setCpuDusunuyor(true);
    zamanlayiciRef.current = setTimeout(() => {
      setCpuDusunuyor(false);
      setDurum((d) => {
        if (!d || d.bitti || d.sira !== O) return d;
        // Paket 42 — katlama düellosu: kare belli, CPU geri almayı dener.
        if (d.duello && d.secili) {
          const ad = cpuCevapSec(d, d.secili.satir, d.secili.sutun, baglam, xoxAyar);
          return (ad ? aksiyonuIsle(d, { tip: "cevap", metin: ad }, baglam) : aksiyonuIsle(d, { tip: "pas" }, baglam)) || d;
        }
        const indis = cpuHucreSec(d, xoxAyar, Math.random, PLAYERS);
        if (indis === null) return d;
        const satir = Math.floor(indis / 3);
        const sutun = indis % 3;
        const secili = aksiyonuIsle(d, { tip: "hucreSec", satir, sutun }, baglam) || d;
        const ad = cpuCevapSec(secili, satir, sutun, baglam, xoxAyar);
        const sonraki = ad
          ? aksiyonuIsle(secili, { tip: "cevap", metin: ad }, baglam)
          : aksiyonuIsle(secili, { tip: "pas" }, baglam);
        return sonraki || secili;
      });
    }, 900 + Math.random() * 900);

    return () => { if (zamanlayiciRef.current) clearTimeout(zamanlayiciRef.current); };
  }, [durum, cpuyaKarsi, xoxAyar, baglam]);

  // --- Hamle süresi ----------------------------------------------------------
  const insanSirasi = !!durum && !durum.bitti && !durum.uzatmaBekliyor && (!cpuyaKarsi || durum.sira === X);
  // Her yeni hamlede (hamleNo değişince) ya da yeni oyunda sayaç baştan başlar.
  useEffect(() => {
    if (!basladi || !insanSirasi) { setKalanSure(null); return; }
    setKalanSure(cevapSuresi);
  }, [basladi, insanSirasi, durum?.hamleNo, durum?.izgara, cevapSuresi]);

  useEffect(() => {
    if (kalanSure === null) return;
    if (isProcessing || sesOnayIstegi) return; // ses işlenirken / onay açıkken durur
    if (kalanSure <= 0) {
      setKalanSure(null);
      setGirdi("");
      setDurum((d) => (d && !d.bitti ? aksiyonuIsle(d, { tip: "sureDoldu" }, baglam) || d : d));
      return;
    }
    const t = setTimeout(() => setKalanSure((s) => (s === null ? null : s - 1)), 1000);
    return () => clearTimeout(t);
  }, [kalanSure, baglam, isProcessing, sesOnayIstegi]);

  // --- Maç sonu: her karenin doğru cevapları ----------------------------------
  // 26 Eylül 2026 (Kerem: "maç sonunda doğru cevapları görebileceğimiz bir alan")
  const macSonuCevaplari = useMemo(() => {
    if (!durum?.bitti) return null;
    const liste = [];
    for (let i = 0; i < 9; i++) {
      const r = Math.floor(i / 3), c = i % 3;
      // Karelerin cevap adları oyun başında zaten hesaplandı (durum.hucreAdlari);
      // 46 bin oyuncuyu yeniden taramamak için onları kullanıyoruz.
      const adlar = durum.hucreAdlari ? durum.hucreAdlari[i] : hucreCevaplari(PLAYERS, durum.izgara, r, c).map((p) => p.name);
      const oyuncular = adlar
        .map((ad) => adIleOyuncu(ad))
        .filter(Boolean)
        .sort((a, b) => recognitionScore(b) - recognitionScore(a));
      liste.push({
        anahtar: `${r}-${c}`,
        satir: kosulEtiketi(durum.izgara.satirlar[r]),
        sutun: kosulEtiketi(durum.izgara.sutunlar[c]),
        sahip: durum.tahta[i],
        verilen: durum.hucreSahipleri[`${r}-${c}`]?.ad || null,
        adlar: oyuncular.map((p) => p.name),
      });
    }
    return liste;
  }, [durum?.bitti, durum?.izgara, durum?.tahta, durum?.hucreSahipleri]);

  // --- Hamle sonrası ses + geri bildirim -----------------------------------
  const islenenHamleRef = useRef(null);
  useEffect(() => {
    const h = durum?.sonHamle;
    if (!h || h === islenenHamleRef.current) return;
    islenenHamleRef.current = h;

    const cpuHamlesi = cpuyaKarsi && h.kimden === O;
    if (h.tip === "dogru") {
      if (cpuHamlesi) playCpuCorrect(); else playCorrect();
      // 26 Eylül 2026 (Kerem: "cpu'nun söyledikleri hiçbir modda ansiklopediyi açmasın. kendi söylediklerimiz açsın.")
      // CPU'nun (O) doğru cevabı koleksiyona eklenmiyor. İki kişilik modda
      // iki oyuncu da bu telefondaki gerçek insanlar, ikisi de sayılır.
      if (!cpuHamlesi) unlockPlayer(h.ad);
      const onEk = h.calma ? (durum && durum.katlama ? (h.duello ? _t("GERİ ALDI! ") : _t("KAPTI! ")) : _t("ÇALDI! ")) : "";
      setGeriBildirim({ anahtar: Date.now() + Math.random(), correct: true, seri: !cpuHamlesi, message: onEk + (cpuHamlesi ? `${kisaAd(karakter)}: ${h.ad}` : h.ad) });
    } else if (h.tip === "yanlis") {
      playWrong();
      setGeriBildirim({ anahtar: Date.now() + Math.random(),
        correct: false,
        seri: !cpuHamlesi && !h.ayniIsim,
        message: h.kullanildi ? _t("Bu futbolcu bu maçta zaten kullanıldı")
          : h.ayniIsim
          ? (durum && durum.katlama ? _t("Bu karede o isim zaten söylendi") : _t("Çalmak için FARKLI bir futbolcu gerekir"))
          : cpuHamlesi ? _t("{0} bilemedi: {1}", [kisaAd(karakter), h.metin]) : _t("Bu futbolcu bu ikilide oynamadı"),
      });
    } else if (h.tip === "pas") {
      setGeriBildirim({ anahtar: Date.now() + Math.random(), correct: !!h.duelloBitti && (cpuyaKarsi ? cpuHamlesi : false), message: h.duelloBitti
        ? (cpuHamlesi ? _t("{0} geri alamadı — kare senin", [kisaAd(karakter)]) : _t("Geri alamadın — kare rakipte kaldı"))
        : cpuHamlesi ? _t("{0} pas geçti", [kisaAd(karakter)]) : _t("Pas geçtin") });
    } else if (h.tip === "sure") {
      playWrong();
      setGeriBildirim({ anahtar: Date.now() + Math.random(),
        correct: false,
        message: cpuyaKarsi ? _t("Süre doldu, sıra {0}", [bulunma(kisaAd(karakter))]) : _t("Süre doldu, sıra {0} oyuncusunda", [h.kimden === X ? adlar[1] : adlar[0]]),
      });
    }
  }, [durum?.sonHamle, cpuyaKarsi, playCorrect, playWrong, playCpuCorrect, karakter]);

  // --- Maç sonu: istatistik + XP (bir kez) ---------------------------------
  const macIslendiRef = useRef(false);
  useEffect(() => {
    if (!durum?.bitti) { macIslendiRef.current = false; return; }
    if (macIslendiRef.current) return;
    macIslendiRef.current = true;

    const modId = cpuyaKarsi ? "xoxCpu" : "xox";
    if (cpuyaKarsi) {
      const kazandim = durum.kazanan === X;
      recordRound(modId, kazandim);
      addXP(kazandim ? XP_MAC_GALIBIYETI : XP_MAC_MAGLUBIYETI);
    } else {
      // İki kişilik modda "kazanan" bu cihazın sahibi olmayabilir; istatistiğe
      // galibiyet/mağlubiyet yazmak yanıltıcı olurdu. Sadece oynandı bilgisi
      // için 1. oyuncunun sonucunu yazıyoruz (yerel modda da böyle).
      recordRound(modId, durum.kazanan === X);
    }
  }, [durum?.bitti, durum?.kazanan, cpuyaKarsi]);

  function hucreyeDokun(satir, sutun) {
    if (!durum || durum.bitti || !benimSiram || cpuDusunuyor) return;
    // Bu karede kullanılmamış geçerli cevap kalmadıysa dokunmak boşuna —
    // oyuncu bilmediği için değil, cevap KALMADIĞI için kaybediyor olurdu.
    if (kareTukendiMi(durum, satir, sutun, PLAYERS)) {
      setGeriBildirim({ anahtar: Date.now() + Math.random(), correct: false, message: _t("Bu karenin cevapları tükendi") });
      return;
    }
    const yeni = aksiyonuIsle(durum, { tip: "hucreSec", satir, sutun }, baglam);
    if (yeni) { setDurum(yeni); setGirdi(""); }
  }

  // --- Sesli cevap (27 Eylül 2026, Kerem: "xox'te sesli cevap yok") ----------
  // Whisper ipucu: seçili karenin iki kulübünün tanınmış oyuncuları (doğru
  // cevaplar da içinde ama bir o kadar yanlış aday var — kopya vermiyor).

  async function mikrofonaBas() {
    setSesHatasi(null);
    if (isRecording) {
      try {
        const metin = await stopRecording();
        if (!metin) { setSesHatasi(_t("Sesi anlayamadım, tekrar dener misin?")); return; }
        const gonder = (a) => cevapGonder(a);
        const yaz = (a) => { setGirdi(a); setInputMode("keyboard"); };
        if (sesOnayiAcik) setSesOnayIstegi({ duyulan: metin, ad: metin, gonder, yaz });
        else gonder(metin);
      } catch (err) {
        setSesHatasi(err.message || _t("Ses tanıma başarısız oldu"));
      }
    } else {
      try { await startRecording(); } catch (err) { setSesHatasi(err.message || _t("Mikrofona erişilemedi")); }
    }
  }
  function sesOnayla(a) { const i = sesOnayIstegi; setSesOnayIstegi(null); if (i && i.gonder) i.gonder(a); }
  function sesYaz(a) { const i = sesOnayIstegi; setSesOnayIstegi(null); if (i && i.yaz) i.yaz(a); }
  async function sesTekrar() {
    setSesOnayIstegi(null);
    try { await startRecording(); } catch (err) { setSesHatasi(err.message || _t("Mikrofona erişilemedi")); }
  }
  // Sıra değişince açık kalan kayıt/onay temizlensin.
  useEffect(() => {
    if (!durum?.secili) {
      setSesOnayIstegi(null);
      if (isRecording) stopRecording([]).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [durum?.secili]);

  const modVarsayilanKaydet = useModVarsayilanlari("xox", { zorluk: setZorluk, sure: setCevapSuresi, yontem: setInputMode });

  // 4 Ekim 2026 — kurulumsuz başlangıç (.27319): mod son ayarlarla hemen başlar;

  // kurulum sol alttaki ⚙ ya da mod rehberindeki "Ayarları değiştir" ile açılır.

  useKurulumKapisi("xox", {
    kurulumda: !basladi,
    baslat: () => yeniOyun(),
    kurulumaDon: () => setBasladi(false),
  });
  useEffect(() => {
    oyunBilgisiniYaz("xox", { satirlar: ayarSatirlari({ zorluk, sure: cevapSuresi, yontem: inputMode, ekstra: [[_t("Rakip"), cpuyaKarsi ? `${karakter.avatar} ${kisaAd(karakter)}` : _t("2 kişi")], [_t("Izgara"), (IZGARA_TURLERI.find((t) => t.deger === izgaraTuru) || {}).etiket || _t("Kulüpler")], [_t("Çalma kuralı"), (CALMA_KURALLARI.find((k) => k.deger === calma) || CALMA_KURALLARI[0]).etiket], [_t("Uzatma"), uzatma ? _t("Açık") : _t("Kapalı")], [_t("Futbolcu tekrarı"), tekKullanim ? _t("Maçta 1 kez") : _t("Serbest")]] }) });
  }, [zorluk, cevapSuresi, inputMode, cpuyaKarsi, izgaraTuru, calma, uzatma, tekKullanim]);

  function cevapGonder(ad) {
    const metin = String(ad ?? girdi).trim();
    if (!metin || !durum?.secili) return;
    setGirdi("");
    const yeni = aksiyonuIsle(durum, { tip: "cevap", metin }, baglam);
    if (yeni) setDurum(yeni);
  }

  // ---------------------------------------------------------------- kurulum
  if (uretilemedi) {
    return <PoolEmpty onReset={yeniOyun} onExit={onExit} />;
  }

  if (!basladi) {
    // 27 Eylül 2026 — ortak kurulum ekranı (bkz. components/ModKurulum.js).
    return (
      <ModKurulum
        modId="xox"
        baslik={_t("Futbolcu XOX")}
        aciklama={_t(
          "Izgaranın satır ve sütunlarında kulüpler var. Bir kareyi almak için o karenin iki kulübünde de oynamış bir futbolcu söyle. Üçlü sırayı yapan kazanır."
        )}
        vurgu={VURGU}
        onGeri={onExitSilent || onExit}
        onVarsayilanKaydet={() => modVarsayilanKaydet({ zorluk, sure: cevapSuresi, yontem: inputMode, calmaKurali: calma, uzatma, tekKullanim })}
        onBasla={yeniOyun}
        baslaYukleniyor={hazirlaniyor}
      >
        <KurulumBolum baslik={_t("RAKİP")}>
          <SecimCipleri
            secenekler={[
              { deger: "cpu", etiket: _t("CPU'ya karşı"), ikon: "hardware-chip" },
              { deger: "iki", etiket: _t("2 Kişi (aynı telefon)"), ikon: "people" },
            ]}
            secili={rakipTipi}
            onSec={setRakipTipi}
          />
        </KurulumBolum>
        {!cpuyaKarsi ? <OyuncuAdlariBolumu adet={2} /> : null}
        <KurulumBolum
          baslik={_t("ZORLUK")}
          not={cpuyaKarsi
            ? _t(
            "Zorluk hem ızgaradaki kulüpleri hem CPU'nun ne kadar iyi oynadığını belirler."
          )
            : _t(
            "Zorluk ızgaradaki kulüpleri ve karelerin ne kadar kolay doldurulacağını belirler."
          )}
        >
          <ZorlukSecici
            deger={zorluk}
            onDegis={setZorluk}
            aciklama={(z) => (z <= 2 ? _t("Bol ortak isimli dev kulüpler.") : z <= 4 ? _t("Tanıdık kulüpler, rahat kareler.") : z <= 6 ? _t("Dengeli.") : z <= 8 ? _t("Az ortak isimli kareler.") : _t("İğne deliği kareler."))}
          />
        </KurulumBolum>
        <KurulumBolum
          baslik={_t("IZGARA TÜRÜ")}
          not={izgaraTuru === "kulup"
            ? _t("Satır ve sütunlarda sadece kulüpler.")
            : izgaraTuru === "ulke"
            ? _t("Bazı sütunlarda ülke olur: \"Brezilyalı + Real Madrid'de oynamış\".")
            : izgaraTuru === "basari"
            ? _t(
            "Bazı sütunlarda başarı olur: \"Ballon d'Or sahibi + Real Madrid'de oynamış\"."
          )
            : _t("Ülke ve başarı sütunları karışık gelir.")}
        >
          <SecimCipleri
            secenekler={IZGARA_TURLERI.filter((t) => (t.deger !== "basari" && t.deger !== "karma") || basariVerisiVarMi() || t.deger === "karma")}
            secili={izgaraTuru}
            onSec={setIzgaraTuru}
          />
        </KurulumBolum>
        <KurulumBolum baslik={_t("ÇALMA KURALI")} not={calma === "katlama"
          ? _t("Katlamalı: rakibin karesine FARKLI bir futbolcu söyleyip alırsan, rakip hemen geri almayı dener. Biri bilemeyene kadar sürer; o karede söylenen isim tekrar edilemez.")
          : calma === "hak"
          ? _t("Rakibin aldığı kareye dokunup o kare için FARKLI bir futbolcu söylersen kare senin olur. Herkesin {0} çalma hakkı var.", [CALMA_HAKKI])
          : _t("Alınan kare bir daha el değiştirmez.")}>
          <SecimCipleri secenekler={CALMA_KURALLARI} secili={calma} onSec={setCalma} />
        </KurulumBolum>
        <KurulumBolum baslik={_t("UZATMA")} not={uzatma
          ? _t("Tahta çizgisiz dolarsa yeni takımlarla bir ızgara daha oynanır; ilk çizgiyi yapan kazanır.")
          : _t("Kazanmak için üçlü çizgi şart. Tahta çizgisiz dolarsa maç berabere biter.")}>
          <SecimCipleri secenekler={[{ deger: false, etiket: _t("Kapalı") }, { deger: true, etiket: _t("Açık") }]} secili={uzatma} onSec={setUzatma} />
        </KurulumBolum>
        <KurulumBolum baslik={_t("FUTBOLCU TEKRARI")} not={tekKullanim
          ? _t("Bir futbolcu maçta yalnız bir kez söylenebilir (uzatma dahil).")
          : _t("Aynı futbolcu farklı karelerde tekrar söylenebilir.")}>
          <SecimCipleri secenekler={TEKRAR_SECENEKLERI} secili={tekKullanim} onSec={setTekKullanim} />
        </KurulumBolum>
        <EslesmeProfiliBolumu eslesme={eslesme} not={_t("Izgaradaki kulüpler profilin bölge ve kulüp ayarlarına göre seçilir.")} />
        <KurulumBolum baslik={MOD_TANIMLARI.xox.sure.etiket}>
          <SureSecici
            secenekler={MOD_TANIMLARI.xox.sure.secenekler}
            deger={cevapSuresi}
            onDegis={setCevapSuresi}
            asgari={MOD_TANIMLARI.xox.sure.asgari}
            azami={MOD_TANIMLARI.xox.sure.azami}
            aciklama={MOD_TANIMLARI.xox.sure.aciklama}
          />
        </KurulumBolum>
        <KurulumBolum baslik={_t("CEVAP YÖNTEMİ")} not={_t(
          "İki yöntem de oyun sırasında her zaman kullanılabilir; bu seçim hangisinin öne çıkacağını belirler."
        )}>
          <SecimCipleri secenekler={YONTEM_SECENEKLERI} secili={inputMode} onSec={setInputMode} />
        </KurulumBolum>
      </ModKurulum>
    );
  }

  // ---------------------------------------------------------------- oyun
  const secili = durum.secili;
  const seciliCevapSayisi = secili
    ? hucreCevaplari(PLAYERS, durum.izgara, secili.satir, secili.sutun).length
    : 0;

  const siraEtiketi = durum.bitti
    ? sonucMetni(durum, cpuyaKarsi)
    : cpuyaKarsi
    ? (durum.sira === X ? _t("Sıra sende") : cpuDusunuyor ? _t("{0} düşünüyor…", [kisaAd(karakter)]) : _t("{0} oynuyor", [kisaAd(karakter)]))
    : (durum.sira === X ? `${adlar[0]} (X)` : `${adlar[1]} (O)`);

  return (
    <GameBackground style={styles.kap}>
      <KlavyeAlani style={{ flex: 1 }}>
        {/* Paket 31 — standart üst çubuk */}
        <OyunUstCubugu
          baslik={_t("Futbolcu XOX")}
          alt={cpuyaKarsi ? _t("{0} ile", [kisaAd(karakter)]) : _t("2 kişi, aynı telefon")}
          onCikis={onExitSilent || onExit}
          style={{ paddingHorizontal: SPACING.xl, marginTop: 6 }}
        />

        <KlavyeScroll
          contentContainerStyle={{ paddingBottom: SPACING.xl }}
          keyboardShouldPersistTaps="handled"
        >
          {!secili && !durum.bitti && !durum.uzatmaBekliyor && benimSiram && (
            <View style={styles.ipucuSatir}>
              <Text style={[styles.ipucu, { marginBottom: 0, flexShrink: 1 }]}>
                {durum.katlama
                  ? _t("Boş bir kareye dokun — ya da rakibin karesini kap")
                  : durum.calmaHakki && durum.calmaHakki[durum.sira] > 0
                  ? _t("Boş bir kareye dokun — ya da rakibin karesini çal")
                  : _t("Almak istediğin kareye dokun")}
              </Text>
              <SoundPressable
                style={styles.bilemedimBtn}
                onPress={() => setDurum(aksiyonuIsle(durum, { tip: "pas" }, baglam) || durum)}
                accessibilityLabel={_t("Bilemedim, sırayı geç")}
              >
                <Text style={styles.bilemedimYazi}>{_t("Bilemedim")}</Text>
              </SoundPressable>
            </View>
          )}
          {!durum.bitti && durum.basarisizSeri >= 2 ? (
            <Text style={styles.calmaSatir}>{_t("Art arda {0} başarısız hamle · {1} olunca berabere", [durum.basarisizSeri, ARDISIK_BASARISIZ_SINIR])}</Text>
          ) : null}
          {durum.uzatmaNo ? <Text style={[styles.calmaSatir, { color: VURGU.main }]}>{_t("UZATMA · ilk çizgiyi yapan kazanır")}</Text> : null}
          {durum.calmaHakki ? (
            <Text style={styles.calmaSatir}>{_t("Çalma hakkı · X:")}{" "}{durum.calmaHakki[X]}· O: {durum.calmaHakki[O]}
            </Text>
          ) : null}

          {/* Paket 31 — standart skor şeridi: X sen, O rakip; sıradaki taraf vurgulu */}
          <SkorSeridi
            style={{ marginHorizontal: SPACING.xl, width: "auto" }}
            sol={{ etiket: cpuyaKarsi ? _t("X · SEN") : _t("X · {0}", [String(adlar[0]).toLocaleUpperCase("tr")]), aktif: !durum.bitti && durum.sira === X }}
            sag={{ etiket: cpuyaKarsi ? _t("O · {0}", [rakipEtiketi(karakter)]) : _t("O · {0}", [String(adlar[1]).toLocaleUpperCase("tr")]), karakter: cpuyaKarsi ? karakter : null, aktif: !durum.bitti && durum.sira === O }}
            orta={siraEtiketi}
          />
          {cpuyaKarsi && cpuDusunuyor ? <RakipTepkisi karakter={karakter} metin={dusunceSozu} style={{ marginTop: -4, marginBottom: 8 }} /> : null}

          {kalanSure !== null && (
            <View style={styles.sureKutu}>
              <TimerBar current={kalanSure} total={cevapSuresi} />
              <Text style={[styles.sureYazi, kalanSure <= 5 && { color: COLORS.danger }]}>
                {kalanSure}{" "}{_t("sn")}</Text>
            </View>
          )}

          {/* --- CEVAP ALANI ---
              13 Eylül 2026 (Kerem: "cevap verme kısmı aşırı aşağıda kalıyor.
              klavye kapatıyor.") — panel eskiden ekranın EN ALTINDA sabitti;
              klavye açılınca tam onun üstüne biniyordu. Artık ızgaranın
              ÜSTÜNDE, sıra şeridinin hemen altında duruyor: klavye ekranın alt
              yarısını kaplasa bile girdi kutusu görünür kalıyor. Hangi kareyi
              doldurduğun zaten başlıkta ("Arsenal + Chelsea") yazdığı için
              ızgaranın görünmesi şart değil. */}
          {secili && !durum.bitti && benimSiram && (
            <View style={styles.cevapPaneli}>
              <Text style={styles.hedefText}>
                {kosulEtiketi(durum.izgara.satirlar[secili.satir])} + {kosulEtiketi(durum.izgara.sutunlar[secili.sutun])}
              </Text>
              <Text style={styles.hedefAlt}>
                {secili.duello
                  ? _t("GERİ AL! Bu karede söylenenler: {0} — başka bir futbolcu söyle", [((durum.kareIsimleri || {})[secili.satir * 3 + secili.sutun] || []).join(", ")])
                  : secili.calma && durum.katlama
                  ? _t("KAP · bu karede söylenmemiş bir futbolcu söyle ({0} söylendi). Alırsan rakip hemen geri almayı dener.", [((durum.kareIsimleri || {})[secili.satir * 3 + secili.sutun] || []).join(", ")])
                  : secili.calma
                  ? _t(
                  "ÇALMA · \"{0}\" dışında bir futbolcu söyle (1 çalma hakkı gider)",
                  [durum.hucreSahipleri[`${secili.satir}-${secili.sutun}`]?.ad || ""]
                )
                  : _t("{0} olası cevap", [seciliCevapSayisi])}
              </Text>
              {/* Paket 43 — Bilemedim / Başka kare seç cevap kutusunun ÜSTÜNDE (klavyeden uzak). */}
              <View style={styles.ustBtnSatir}>
                {!secili.duello ? (
                  <SoundPressable
                    onPress={() => setDurum(aksiyonuIsle(durum, { tip: "secimiIptal" }, baglam) || durum)}
                  >
                    <Text style={styles.kucukLink}>{_t("Başka kare seç")}</Text>
                  </SoundPressable>
                ) : <View />}
                <BilemedimDugmesi
                  onPress={() => setDurum(aksiyonuIsle(durum, { tip: "pas" }, baglam) || durum)}
                  etiket={secili.duello ? _t("Bilemedim — kare rakipte kalsın") : _t("Bilemedim")}
                />
              </View>

              <View style={styles.girdiSatir}>
                <TextInput
                  style={styles.girdi}
                  placeholder={inputMode === "voice" ? _t("Konuş ya da yaz...") : _t("Futbolcu adı yaz...")}
                  placeholderTextColor={COLORS.textFaint}
                  value={girdi}
                  onChangeText={(m) => { yazmaOldu(); setGirdi(m); }}
                  onSubmitEditing={() => cevapGonder()}
                  returnKeyType="send"
                  autoCorrect={false}
                  autoCapitalize="words"
                  spellCheck={false}
                  autoFocus={inputMode !== "voice"}
                />
                <SoundPressable
                  style={[styles.mikrofonBtn, isRecording && styles.mikrofonBtnAktif]}
                  onPress={mikrofonaBas}
                  disabled={isProcessing}
                  accessibilityLabel={isRecording ? _t("Kaydı durdur") : _t("Sesle cevap ver")}
                >
                  {isProcessing ? (
                    <ActivityIndicator color={COLORS.text} />
                  ) : (
                    <Ionicons name={isRecording ? "stop" : "mic"} size={20} color={isRecording ? "#fff" : COLORS.text} />
                  )}
                </SoundPressable>
                <SoundPressable style={styles.gonderBtn} onPress={() => cevapGonder()} accessibilityLabel={_t("Gönder")}>
                  <Ionicons name="send" size={18} color={COLORS.accentDark} />
                </SoundPressable>
              </View>
              {isRecording ? <Text style={styles.sesIpucu}>{_t("Dinliyorum — bitince kırmızı düğmeye dokun")}</Text> : null}
              {isProcessing ? <Text style={styles.sesIpucu}>{_t("Yazıya çevriliyor...")}</Text> : null}
              {sesHatasi ? <Text style={[styles.sesIpucu, { color: COLORS.danger }]}>{sesHatasi}</Text> : null}
              <VoiceConfirm
                istek={sesOnayIstegi}
                onOnayla={sesOnayla}
                onTekrar={sesTekrar}
                onYaz={sesYaz}
                onIptal={() => setSesOnayIstegi(null)}
              />

              {oneriler.length > 0 && (
                <ScrollView
                  horizontal
                  keyboardShouldPersistTaps="handled"
                  showsHorizontalScrollIndicator={false}
                  style={styles.oneriSerit}
                >
                  {oneriler.map((ad) => (
                    <SoundPressable key={ad} style={styles.oneriCip} onPress={() => cevapGonder(ad)}>
                      <Text style={styles.oneriCipText}>{ad}</Text>
                    </SoundPressable>
                  ))}
                </ScrollView>
              )}

            </View>
          )}

          {/* --- IZGARA --- */}
          <View style={styles.izgara}>
            {/* Üst başlık satırı: köşe boş + sütun kulüpleri */}
            <View style={styles.izgaraSatir}>
              <View style={styles.kose} />
              {durum.izgara.sutunlar.map((k) => (
                <View key={k} style={styles.baslikHucre}>
                  <BaslikRozeti baslik={k} boyut={logoBoyut} />
                </View>
              ))}
            </View>

            {durum.izgara.satirlar.map((satirKulup, r) => (
              <View key={satirKulup} style={styles.izgaraSatir}>
                <View style={styles.baslikHucre}>
                  <BaslikRozeti baslik={satirKulup} boyut={logoBoyut} />
                </View>
                {durum.izgara.sutunlar.map((_, c) => {
                  const indis = r * 3 + c;
                  const sahip = durum.tahta[indis];
                  const sahipBilgi = durum.hucreSahipleri[`${r}-${c}`];
                  const seciliMi = secili?.satir === r && secili?.sutun === c;
                  const kazananDa = durum.kazananCizgi?.includes(indis);
                  const tukendi = !sahip && kareTukendiMi(durum, r, c, PLAYERS);
                  const calinabilir = !durum.bitti && benimSiram && calinabilirMi(durum, indis);
                  return (
                    <SoundPressable
                      key={c}
                      style={[
                        styles.hucre,
                        seciliMi && styles.hucreSecili,
                        sahip === X && styles.hucreX,
                        sahip === O && styles.hucreO,
                        kazananDa && styles.hucreKazanan,
                        tukendi && styles.hucreTukendi,
                        calinabilir && styles.hucreCalinabilir,
                      ]}
                      onPress={() => hucreyeDokun(r, c)}
                    >
                      {sahip ? (
                        <>
                          <Text style={[styles.hucreIsaret, sahip === O && { color: COLORS.cta }]}>
                            {sahip === X ? _t("X") : _t("O")}
                          </Text>
                          <Text style={styles.hucreAd} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{sahipBilgi?.ad}</Text>
                        </>
                      ) : (
                        <Ionicons
                          name={tukendi ? "close" : seciliMi ? "create" : "add"}
                          size={18}
                          color={seciliMi ? VURGU.main : COLORS.textFaint}
                        />
                      )}
                    </SoundPressable>
                  );
                })}
              </View>
            ))}
          </View>

          {/* --- MAÇ SONU --- */}
          {durum.bitti && cpuyaKarsi && (
            <MacSonuKarti
              modAdi={_t("Futbolcu XOX")}
              modeId="xoxCpu"
              kazanan={durum.kazanan === "berabere" ? "berabere" : durum.kazanan === X ? "sen" : "rakip"}
              skorSen={durum.tahta.filter((t) => t === X).length}
              skorRakip={durum.tahta.filter((t) => t === O).length}
              skorEtiketi={_t("kare")}
              rakip={{ ad: kisaAd(karakter), avatar: karakter.avatar, renk: karakter.renk }}
              turlar={durum.tahta.map((t) => (t === X ? "sen" : t === O ? "rakip" : "yok"))}
              kareSatir={3}
              enIyi={(() => {
                const benim = Object.values(durum.hucreSahipleri || {}).filter((h) => h.oyuncu === X && h.ad).map((h) => h.ad);
                if (!benim.length) return null;
                const en = [...benim].sort((a, b) => taninirlik(a) - taninirlik(b))[0];
                return { ad: en, alt: _t("Izgarada verdiğin en nadir isim") };
              })()}
              kazanilanXp={0}
              rovansEtiketi={_t("YENİ IZGARA")}
              onRovans={yeniOyun}
              onMenu={onExitSilent || onExit}
            />
          )}
          {durum.bitti && !cpuyaKarsi && (
            <View>
              <IsimliSkorTablosu
                modAdi={_t("Futbolcu XOX")}
                oyuncular={[
                  { ad: adlar[0], puan: durum.tahta.filter((t) => t === X).length },
                  { ad: adlar[1], puan: durum.tahta.filter((t) => t === O).length },
                ]}
                // Üçlü sıra yapan, kare sayısı az olsa da kazanır.
                kazanan={durum.kazanan === "berabere" ? "berabere" : durum.kazanan === X ? 0 : 1}
                skorEtiketi={_t("kare")}
                altYazi={_t("{0} doğru cevap", [durum.kullanilanlar.length])}
                rovansEtiketi={_t("RÖVANŞ — YENİ IZGARA")}
                onRovans={yeniOyun}
                onMenu={onExitSilent || onExit}
              />
              <SoundPressable style={{ alignSelf: "center", marginTop: 4 }} onPress={() => setBasladi(false)}>
                <Text style={styles.ikincilBtnText}>{_t("Ayarlar")}</Text>
              </SoundPressable>
            </View>
          )}

          {macSonuCevaplari && (
            <View style={styles.cevaplarKutu}>
              <SoundPressable style={styles.cevaplarBaslikSatir} onPress={() => setCevaplarAcik((a) => !a)}>
                <Text style={styles.cevaplarBaslik}>{_t("DOĞRU CEVAPLAR")}</Text>
                <Ionicons name={cevaplarAcik ? "chevron-up" : "chevron-down"} size={16} color={COLORS.textMuted} />
              </SoundPressable>
              {cevaplarAcik && macSonuCevaplari.map((k) => (
                <View key={k.anahtar} style={styles.cevapKart}>
                  <View style={styles.cevapKartUst}>
                    <Text style={styles.cevapKartBaslik} numberOfLines={2}>{k.satir} × {k.sutun}</Text>
                    {k.sahip ? (
                      <Text style={[styles.cevapKartSahip, k.sahip === O && { color: COLORS.cta }]}>
                        {k.sahip === X ? _t("X") : _t("O")}
                      </Text>
                    ) : null}
                  </View>
                  {k.verilen ? <Text style={styles.cevapVerilen}>{_t("Verilen:")}{" "}{k.verilen}</Text> : null}
                  <Text style={styles.cevapListe}>
                    {k.adlar.slice(0, 8).join(" · ")}
                    {k.adlar.length > 8 ? _t("  (+{0} daha)", [k.adlar.length - 8]) : ""}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Kullanılan futbolcular — aynı isim iki kez kullanılamadığı için
              oyuncunun bunu görmesi gerekiyor. */}
          {durum.kullanilanlar.length > 0 && !durum.bitti && (
            <View style={styles.kullanilanKutu}>
              <Text style={styles.kullanilanBaslik}>{_t("KULLANILANLAR")}</Text>
              <Text style={styles.kullanilanText}>{durum.kullanilanlar.join(" · ")}</Text>
            </View>
          )}
        </KlavyeScroll>

        {geriBildirim && (
          <View style={styles.geriBildirimSarmal} pointerEvents="none">
            <AnswerFeedback
              key={geriBildirim.anahtar}
              correct={geriBildirim.correct}
              seri={geriBildirim.seri || undefined}
              message={geriBildirim.message}
              onDone={() => setGeriBildirim(null)}
            />
          </View>
        )}
      </KlavyeAlani>
    </GameBackground>
  );
}

const styles = StyleSheet.create({
  kap: { flex: 1, padding: SPACING.lg, paddingTop: SPACING.xxl },

  ustBaslik: { ...TYPE.h1, textAlign: "center", marginTop: SPACING.md },
  aciklama: { ...TYPE.bodyMuted, textAlign: "center", marginTop: SPACING.sm, marginBottom: SPACING.xl },
  blokBaslik: { ...TYPE.eyebrow, color: VURGU.main, fontSize: 12, marginBottom: SPACING.sm },

  secimSatir: { flexDirection: "row", gap: SPACING.sm, marginBottom: SPACING.lg },
  secimKart: {
    flex: 1, alignItems: "center", gap: SPACING.xs,
    backgroundColor: COLORS.card, borderColor: COLORS.cardBorder, borderWidth: 2,
    borderRadius: RADIUS.md, padding: SPACING.md,
  },
  zorlukListe: { gap: SPACING.sm, marginBottom: SPACING.md },
  zorlukSatir: {
    flexDirection: "row", alignItems: "center", gap: SPACING.md,
    backgroundColor: COLORS.card, borderColor: COLORS.cardBorder, borderWidth: 2,
    borderRadius: RADIUS.md, paddingVertical: SPACING.md, paddingHorizontal: SPACING.md,
  },
  zorlukSatirAktif: { borderColor: COLORS.accent, backgroundColor: COLORS.accent },
  zorlukNokta: { flexDirection: "row", gap: 3 },
  nokta: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.cardBorder },
  zorlukEtiket: { ...TYPE.h3, fontSize: 14 },
  zorlukAciklama: { ...TYPE.caption, fontSize: 12, marginTop: 1 },
  secimKartAktif: { borderColor: COLORS.accent, backgroundColor: COLORS.accent },
  secimText: { ...TYPE.caption, color: COLORS.text, fontWeight: "800", textAlign: "center" },
  secimTextAktif: { color: COLORS.accentDark },
  zorlukNot: { ...TYPE.caption, marginBottom: SPACING.lg },

  siraSerit: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: SPACING.md, marginBottom: SPACING.md,
  },
  isaretRozet: {
    width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center",
    borderColor: COLORS.cardBorder, borderWidth: 1,
  },
  isaretRozetText: { ...TYPE.h3, color: COLORS.textMuted },
  siraText: { ...TYPE.h3, fontSize: 15, flex: 1, textAlign: "center" },

  izgara: { gap: 4 },
  izgaraSatir: { flexDirection: "row", gap: 4 },
  kose: { flex: 1 },
  baslikHucre: {
    flex: 1, aspectRatio: 1, alignItems: "center", justifyContent: "center",
    gap: 2, paddingHorizontal: 2,
  },
  kosulDaire: {
    alignItems: "center", justifyContent: "center",
    backgroundColor: COLORS.card, borderColor: COLORS.cta, borderWidth: 2,
  },
  baslikText: { ...TYPE.caption, fontSize: 12, lineHeight: 16, textAlign: "center", color: COLORS.textMuted },
  hucre: {
    flex: 1, aspectRatio: 1, alignItems: "center", justifyContent: "center",
    backgroundColor: COLORS.card, borderColor: COLORS.cardBorder, borderWidth: 2,
    borderRadius: RADIUS.sm, padding: 2,
  },
  hucreSecili: { borderColor: VURGU.main },
  hucreCalinabilir: { borderStyle: "dashed", borderColor: COLORS.cta },
  calmaSatir: { textAlign: "center", fontSize: 12, fontWeight: "700", color: COLORS.textMuted, marginTop: 4 },
  ipucuSatir: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: SPACING.sm, marginHorizontal: SPACING.xl, marginBottom: SPACING.sm, flexWrap: "wrap" },
  bilemedimBtn: { borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: RADIUS.pill || 999, paddingVertical: 6, paddingHorizontal: 12, backgroundColor: COLORS.card },
  bilemedimYazi: { color: COLORS.textMuted, fontSize: 12, fontWeight: "800" },
  hucreX: { backgroundColor: "#173A22", borderColor: COLORS.accent },
  hucreO: { backgroundColor: "#3D2600", borderColor: COLORS.cta },
  hucreKazanan: { borderWidth: 3, borderColor: VURGU.main },
  hucreTukendi: { opacity: 0.4 },
  hucreIsaret: { ...TYPE.h2, color: COLORS.accent },
  hucreAd: { ...TYPE.caption, fontSize: 12, textAlign: "center", color: COLORS.textMuted },

  sonucKart: {
    backgroundColor: COLORS.card, borderColor: VURGU.main, borderWidth: 2,
    borderRadius: RADIUS.lg, padding: SPACING.lg, marginTop: SPACING.lg, alignItems: "center",
  },
  sonucBaslik: { ...TYPE.h2, textAlign: "center" },
  sonucAlt: { ...TYPE.caption, marginTop: SPACING.xs },
  sonucBtnSatir: { flexDirection: "row", alignItems: "center", gap: SPACING.lg, marginTop: SPACING.md },

  sureSatir: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm, marginBottom: SPACING.sm },
  sureCip: {
    flexGrow: 1, minWidth: 56, alignItems: "center",
    backgroundColor: COLORS.card, borderColor: COLORS.cardBorder, borderWidth: 2,
    borderRadius: RADIUS.md, paddingVertical: SPACING.sm, paddingHorizontal: SPACING.sm,
  },
  sureCipText: { ...TYPE.caption, color: COLORS.text, fontWeight: "800" },
  ozelSureSatir: { flexDirection: "row", alignItems: "center", gap: SPACING.sm, marginBottom: SPACING.sm },
  ozelSureGirdi: {
    width: 90, backgroundColor: COLORS.card, borderColor: COLORS.accent, borderWidth: 2,
    borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm,
    color: COLORS.text, fontSize: 16, fontWeight: "800", textAlign: "center",
  },
  ozelSureBirim: { ...TYPE.bodyMuted },
  sureKutu: { marginTop: -SPACING.sm, marginBottom: SPACING.sm },
  sureYazi: { ...TYPE.caption, textAlign: "center", marginTop: -6, fontWeight: "800", color: COLORS.text },

  cevaplarKutu: {
    backgroundColor: COLORS.card, borderColor: COLORS.cardBorder, borderWidth: 1,
    borderRadius: RADIUS.md, padding: SPACING.md, marginTop: SPACING.lg,
  },
  cevaplarBaslikSatir: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingBottom: SPACING.xs },
  cevaplarBaslik: { ...TYPE.eyebrow, color: VURGU.main, fontSize: 12 },
  cevapKart: {
    borderTopColor: COLORS.cardBorder, borderTopWidth: 1, paddingVertical: SPACING.sm,
  },
  cevapKartUst: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  cevapKartBaslik: { ...TYPE.h3, fontSize: 13, flex: 1 },
  cevapKartSahip: { ...TYPE.h3, fontSize: 14, color: COLORS.accent },
  cevapVerilen: { ...TYPE.caption, color: COLORS.accent, marginTop: 2, fontWeight: "800" },
  cevapListe: { ...TYPE.caption, color: COLORS.text, marginTop: 2, lineHeight: 17 },

  kullanilanKutu: {
    backgroundColor: COLORS.card, borderColor: COLORS.cardBorder, borderWidth: 1,
    borderRadius: RADIUS.md, padding: SPACING.md, marginTop: SPACING.lg,
  },
  kullanilanBaslik: { ...TYPE.caption, fontSize: 12, letterSpacing: 1 },
  kullanilanText: { ...TYPE.caption, color: COLORS.text, marginTop: 2 },

  cevapPaneli: {
    backgroundColor: COLORS.card, borderColor: VURGU.main, borderWidth: 2,
    borderRadius: RADIUS.md, padding: SPACING.md, marginBottom: SPACING.md,
  },
  hedefText: { ...TYPE.h3, fontSize: 14, textAlign: "center" },
  hedefAlt: { ...TYPE.caption, textAlign: "center", marginBottom: SPACING.sm },
  oneriSerit: { marginTop: SPACING.sm },
  oneriCip: {
    backgroundColor: COLORS.card, borderColor: COLORS.cardBorder, borderWidth: 1,
    borderRadius: RADIUS.pill, paddingHorizontal: SPACING.md, paddingVertical: 6, marginRight: SPACING.sm,
  },
  oneriCipText: { ...TYPE.caption, color: COLORS.text, fontWeight: "700" },
  girdiSatir: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  girdi: {
    flex: 1, backgroundColor: COLORS.card, borderColor: COLORS.cardBorder, borderWidth: 1,
    borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, paddingVertical: SPACING.md,
    color: COLORS.text, fontSize: 15,
  },
  mikrofonBtn: {
    width: 48, height: 48, borderRadius: RADIUS.md, alignItems: "center", justifyContent: "center",
    backgroundColor: COLORS.card, borderColor: COLORS.cardBorder, borderWidth: 2,
  },
  mikrofonBtnAktif: { backgroundColor: COLORS.danger, borderColor: COLORS.danger },
  sesIpucu: { ...TYPE.caption, textAlign: "center", marginTop: SPACING.sm },
  gonderBtn: {
    backgroundColor: COLORS.accent, borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md, ...SHADOW.card,
  },
  ustBtnSatir: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: SPACING.sm },
  altBtnSatir: { flexDirection: "row", justifyContent: "space-between", paddingTop: SPACING.sm },
  kucukLink: { ...TYPE.caption, textDecorationLine: "underline" },
  ipucu: { ...TYPE.caption, textAlign: "center", paddingBottom: SPACING.sm },

  // Tam ekran: karartma sadece ortadaki bir kutuyu değil bütün ekranı kaplasın.
  geriBildirimSarmal: { ...StyleSheet.absoluteFillObject },

  anaBtn: {
    backgroundColor: COLORS.accent, borderRadius: RADIUS.md, paddingVertical: SPACING.md,
    alignItems: "center", marginTop: SPACING.lg, ...SHADOW.card,
  },
  anaBtnKucuk: {
    backgroundColor: COLORS.accent, borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.xl, paddingVertical: SPACING.md, ...SHADOW.card,
  },
  anaBtnText: { ...TYPE.button, color: COLORS.accentDark },
  ikincilBtn: { paddingVertical: SPACING.sm, paddingHorizontal: SPACING.md },
  ikincilBtnText: { ...TYPE.caption, textDecorationLine: "underline" },
});
