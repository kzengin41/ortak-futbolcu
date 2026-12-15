import { useEkran } from "../lib/ekran";
import { _t } from "../lib/dil";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, Text, TextInput, StyleSheet, ScrollView, ActivityIndicator, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import GameBackground from "../components/GameBackground";
import { KlavyeAlani, KlavyeScroll } from "../components/Klavye";
import SoundPressable from "../components/SoundPressable";
import BilemedimDugmesi from "../components/BilemedimDugmesi";
import { yazmaOldu } from "../lib/yazmaKilidi";
import MikrofonDugmesi from "../components/MikrofonDugmesi";
import AnswerFeedback from "../components/AnswerFeedback";
import TimerBar from "../components/TimerBar";
import OnlineMacSonu from "../components/OnlineMacSonu";
import RakipAyrildi from "../components/RakipAyrildi";
import { BaslikRozeti } from "./XoxScreen";
import { COLORS, RADIUS, SPACING, TYPE, SHADOW, MODE_COLORS } from "../lib/theme";
import { rakipMetniYaz } from "../lib/guvenlik";
import { PLAYERS } from "../lib/players";
import { buildSuggestIndex, suggestPlayers } from "../lib/gameEngine";
import { izgaraUret, zorlukAyari10, kosulEtiketi, calinabilirMi, hucreCevaplari, X, O, CALMA_KURALLARI, TEKRAR_SECENEKLERI, ARDISIK_BASARISIZ_SINIR } from "../lib/gridGame";
import { kurallariTamamla, kayitliKurallar, ozelMi } from "../lib/onlineKurallar";
import { KurulumBolum, SecimCipleri, ZorlukSecici } from "../components/ModKurulum";
import { EslesmeProfiliBolumu } from "../components/EslesmeProfiliPenceresi";
import { useAppSettings } from "../lib/SettingsContext";
import { useEslesmeProfili } from "../lib/useEslesmeProfili";
import { standartProfil } from "../lib/eslesmeProfili";
import { useCorrectSound, useWrongSound } from "../lib/useGameSounds";
import { unlockPlayer } from "../lib/pokedex";
import { recordRound } from "../lib/stats";
import { addXP, XP_MAC_GALIBIYETI, XP_MAC_MAGLUBIYETI } from "../lib/profile";
import { taninirlik } from "../lib/taninirlik";
import { useOnlineRoom, rovansli, macSirasi } from "../lib/onlineRoom";
import { baslangicDurumu, aksiyonuIsle, HAMLE_SURESI_SN, ISARET, sonucBenim, kareSayilari, kosulAnahtari } from "../lib/onlineXox";

// ============================================================================
// ONLINE FUTBOLCU XOX — 5 Ekim 2026 (benchmark .29379)
// Kurallar lib/onlineXox.js (+ lib/gridGame.js), ağ lib/onlineRoom.js.
// Odayı kuran (1) X, katılan (2) O. Izgarayı ev sahibi kendi eşleşme
// profiliyle, orta zorlukta (4/10) ve yalnız kulüplerle kurar; çalma kuralı açık.
// ============================================================================
const VURGU = MODE_COLORS.xox;
const ZORLUK = 4;
const SURE_PAYI_MS = 1500;   // ağ gecikmesi için ev sahibinin süreye eklediği pay

// Paket 37 — ızgara türü odanın modundan: "xox" | "xox-ulke" | "xox-basari" | "xox-karma"
// (offline'daki IZGARA_TURLERI ile aynı; lib/gridGame.izgaraUret).
const TUR_ADLARI = { ulke: _t("Kulüp + Ülke"), basari: _t("Kulüp + Başarı"), karma: "Karma" };
export function odaIzgaraTuru(gameMode) {
  const t = String(gameMode || "xox").split("-")[1] || "kulup";
  return TUR_ADLARI[t] ? t : "kulup";
}

export default function OnlineXoxScreen({ room, onExit }) {
  const izgaraTuru = odaIzgaraTuru(room && room.gameMode);
  const TUR_ADI = TUR_ADLARI[izgaraTuru] || null;
  const turRef = useRef(izgaraTuru);
  turRef.current = izgaraTuru;
  const benKimim = room.playerNumber;
  const benim = ISARET[benKimim];
  const playCorrect = useCorrectSound();
  const playWrong = useWrongSound();
  const eslesme = useEslesmeProfili();
  // Paket 27 (Kerem'in kararı): dereceli maçta herkes aynı (Dengeli) havuzla
  // oynar; arkadaş odasında oda kuranın (host) eşleşme profili geçerli.
  const profilRef = useRef(null);
  profilRef.current = room && room.isRanked ? standartProfil() : eslesme.derlenmis;

  // Paket 42 — arkadaş odasında kuran kişi kuralları seçer (Kerem'in kararı);
  // Paket 49: kurallar odayı kuranın (aşağıda).
  const dereceli = !!(room && room.isRanked);
  const { settings: appSettings, loaded: ayarYuklendi } = useAppSettings();
  // Paket 49 — kurallar odayı kuranın: oda satırındaki kurallar (rastgele
  // eşleşmede sunucu da bilir) ya da cihazda kayıtlı online XOX kuralları
  // (Online → XOX → MAÇ AYARLARI). Arkadaş odasında rakip gelene kadar
  // aşağıdaki panelden de değiştirilebilir.
  const ilkKural = kurallariTamamla("xox", room && room.kurallar ? room.kurallar : null);
  const [zorluk, setZorluk] = useState(ilkKural.zorluk);
  const [calma, setCalma] = useState(ilkKural.calma);
  const [uzatma, setUzatma] = useState(ilkKural.uzatma);
  const [tekKullanim, setTekKullanim] = useState(ilkKural.tekKullanim);
  const [hamleSure, setHamleSure] = useState(ilkKural.sure);
  const ayarUygulandi = useRef(!!(room && room.kurallar));
  useEffect(() => {
    if (!ayarYuklendi || ayarUygulandi.current) return;
    ayarUygulandi.current = true;
    const k = kayitliKurallar(appSettings, "xox");
    setZorluk(k.zorluk); setCalma(k.calma); setUzatma(k.uzatma); setTekKullanim(k.tekKullanim); setHamleSure(k.sure);
  }, [ayarYuklendi, appSettings]);
  const kuralRef = useRef(null);
  kuralRef.current = { zorluk, calma, uzatma, tekKullanim, sure: hamleSure };

  const baglam = useMemo(() => ({
    veriSeti: PLAYERS,
    kurallar: () => kuralRef.current,
    // Paket 36: rövanşta önceki maçın takımlarından kaçın — birkaç ızgara
    // dener, öncekilerle en az ortak koşulu olanı seçer (ideali sıfır).
    izgaraYap: (haric = []) => {
      const h = new Set(haric);
      let enIyi = null, enAz = Infinity;
      for (let i = 0; i < (h.size ? 10 : 1); i++) {
        const iz = izgaraUret(PLAYERS, zorlukAyari10(kuralRef.current.zorluk || ZORLUK), Math.random, turRef.current, profilRef.current, { gecmis: true });
        if (!iz) continue;
        const ortak = [...iz.satirlar, ...iz.sutunlar].filter((k) => h.has(kosulAnahtari(k))).length;
        if (ortak < enAz) { enIyi = iz; enAz = ortak; }
        if (ortak === 0) break;
      }
      return enIyi;
    },
  }), []);
  const aksiyonIsle = useMemo(() => rovansli((d, a, k) => aksiyonuIsle(d, a, k, baglam)), [baglam]);
  const ilkDurum = useMemo(() => baslangicDurumu(), []);
  const { durum, hostMuyum, rakipVar, senkronBekliyor, gonder, guncelle } = useOnlineRoom({
    kanalAdi: `xox-${room.id}`,
    benKimim,
    baslangicDurumu: ilkDurum,
    aksiyonIsle,
    bot: room.bot || null,
  });
  const hamleSn = (durum && durum.oyun && durum.oyun.ayar && durum.oyun.ayar.sure) || HAMLE_SURESI_SN;

  const [girdi, setGirdi] = useState("");
  const [geriBildirim, setGeriBildirim] = useState(null);
  const [kalan, setKalan] = useState(null);
  const suggestIndex = useMemo(() => buildSuggestIndex(PLAYERS), []);
  const oneriler = useMemo(() => (girdi.trim().length < 3 ? [] : suggestPlayers(suggestIndex, girdi)), [suggestIndex, girdi]);
  const { width } = useEkran();
  const logoBoyut = Math.round(Math.max(28, Math.min(58, ((width - SPACING.lg * 2 - 12) / 4) * 0.55)));

  const faz = durum?.faz;
  // Paket 23 — dereceli maçta rakip düşerse geri sayım; dönmezse galibiyet.
  const ayrildi = <RakipAyrildi oda={room} benKimim={benKimim} rakipVar={rakipVar} aktif={!!faz && !["hazirlik", "macSonu", "hata"].includes(faz)} macNo={macSirasi(durum)} onExit={onExit} />;
  const oyun = durum?.oyun;
  const siraBende = faz === "oynaniyor" && oyun?.sira === benim;

  // --- Host: rakip gelince maçı başlat (ilk maç ve rövanş) ------------------
  useEffect(() => {
    if (!hostMuyum || faz !== "hazirlik" || !rakipVar) return;
    const t = setTimeout(() => gonder({ tip: "baslat" }), 60);  // göstergeyi bir kare çizdir
    return () => clearTimeout(t);
  }, [hostMuyum, faz, rakipVar, gonder]);

  // --- Host: uzatma (tahta çizgisiz doldu) — Paket 42 ------------------------
  useEffect(() => {
    if (!hostMuyum || faz !== "oynaniyor" || !oyun || !oyun.uzatmaBekliyor) return;
    const t = setTimeout(() => gonder({ tip: "uzatma" }), 1800);
    return () => clearTimeout(t);
  }, [hostMuyum, faz, oyun?.uzatmaBekliyor, gonder]);

  // --- Host: hamle süresi --------------------------------------------------
  useEffect(() => {
    if (!hostMuyum || faz !== "oynaniyor" || !oyun) return;
    const no = oyun.hamleNo;
    const t = setTimeout(() => guncelle((d) => aksiyonIsle(d, { tip: "sureDoldu", hamleNo: no }, 1)), hamleSn * 1000 + SURE_PAYI_MS);
    return () => clearTimeout(t);
  }, [hostMuyum, faz, oyun?.hamleNo, durum?.macNo, guncelle, aksiyonIsle, hamleSn]);

  // --- Herkes: görünen sayaç (her hamlede baştan) ---------------------------
  useEffect(() => {
    if (faz !== "oynaniyor") { setKalan(null); return; }
    setKalan(hamleSn);
  }, [faz, oyun?.hamleNo, durum?.macNo, hamleSn]);
  useEffect(() => {
    if (kalan === null || kalan <= 0) return;
    const t = setTimeout(() => setKalan((s) => (s === null ? null : Math.max(0, s - 1))), 1000);
    return () => clearTimeout(t);
  }, [kalan]);

  // --- Hamle geri bildirimi + koleksiyon ------------------------------------
  const islenenRef = useRef(null);
  useEffect(() => {
    const h = oyun?.sonHamle;
    if (!h) return;
    // İstemcide her yayın yeni bir nesne: aynı hamleyi iki kez işlememek için anahtar.
    const k = `${durum.macNo}-${oyun.hamleNo}`;
    if (islenenRef.current === k) return;
    islenenRef.current = k;
    const benimki = h.kimden === benim;
    const anahtar = Date.now() + Math.random();
    if (h.tip === "dogru") {
      if (benimki) { playCorrect(); unlockPlayer(h.ad); } else playWrong();
      const onEk = h.calma ? (oyun.katlama ? (h.duello ? _t("GERİ ALDI! ") : _t("KAPTI! ")) : _t("ÇALDI! ")) : "";
      setGeriBildirim({ anahtar, correct: benimki, message: onEk + (benimki ? h.ad : _t("Rakip: {0}", [h.ad])) });
    } else if (h.tip === "yanlis") {
      if (benimki) playWrong();
      setGeriBildirim({ anahtar, correct: false, message: benimki ? (h.kullanildi ? _t("Bu futbolcu bu maçta zaten kullanıldı") : h.ayniIsim ? (oyun.katlama ? _t("Bu karede o isim zaten söylendi") : _t("Çalmak için FARKLI bir futbolcu gerekir")) : _t("Bu futbolcu bu ikilide oynamadı")) : _t("Rakip bilemedi: {0}", [rakipMetniYaz(h.metin)]) });
    } else if (h.tip === "pas") {
      setGeriBildirim({ anahtar, correct: !!h.duelloBitti && !benimki, message: h.duelloBitti
        ? (benimki ? _t("Geri alamadın — kare rakipte kaldı") : _t("Rakip geri alamadı — kare senin"))
        : benimki ? _t("Pas geçtin") : _t("Rakip pas geçti") });
    } else if (h.tip === "uzatma") {
      setGeriBildirim({ anahtar, correct: true, message: _t("UZATMA! Yeni ızgara — ilk çizgi kazanır") });
    } else if (h.tip === "sure") {
      setGeriBildirim({ anahtar, correct: false, message: benimki ? _t("Süre doldu, sıra rakipte") : _t("Rakibin süresi doldu") });
    }
  }, [oyun?.sonHamle, oyun?.hamleNo, durum?.macNo, benim, playCorrect, playWrong]);

  // --- Maç sonu: istatistik + XP (maç başına bir kez) ------------------------
  const islenenMacRef = useRef(0);
  useEffect(() => {
    if (faz !== "macSonu" || !durum?.macNo || islenenMacRef.current === durum.macNo) return;
    islenenMacRef.current = durum.macNo;
    const sonuc = sonucBenim(durum, benKimim);
    if (sonuc === "berabere") return;
    recordRound("onlineXox", sonuc === "sen");
    addXP(sonuc === "sen" ? XP_MAC_GALIBIYETI : XP_MAC_MAGLUBIYETI);
  }, [faz, durum?.macNo, benKimim, durum]);

  useEffect(() => { setGirdi(""); }, [oyun?.secili, oyun?.hamleNo]);

  const hamle = useCallback((a) => gonder({ tip: "hamle", a }), [gonder]);
  function kareyeDokun(satir, sutun) {
    if (!siraBende) return;
    hamle({ tip: "hucreSec", satir, sutun });
  }
  function cevapGonder(ad) {
    const metin = String(ad ?? girdi).trim();
    if (!metin || !siraBende || !oyun?.secili) return;
    setGirdi("");
    hamle({ tip: "cevap", metin });
  }

  // ---------------------------------------------------------------- bekleme
  if (!durum || faz === "hazirlik" || faz === "hata") {
    const yazi = !durum
      ? (senkronBekliyor ? _t("Odaya bağlanılıyor...") : _t("Ev sahibine ulaşılamadı. Bağlantını kontrol edip tekrar dene."))
      : faz === "hata" ? _t("Izgara kurulamadı. Odadan çıkıp tekrar dene.")
      : rakipVar ? _t("Izgara hazırlanıyor...") : _t("Rakip bekleniyor...");
    const ayarGoster = hostMuyum && !dereceli && faz === "hazirlik" && !rakipVar;
    return (
      <GameBackground style={ayarGoster ? styles.kap : styles.merkez}>
        <ScrollView contentContainerStyle={ayarGoster ? { paddingBottom: SPACING.xl } : styles.merkezIc}>
          <View style={{ alignItems: "center" }}>
            {(senkronBekliyor || faz === "hazirlik") && <ActivityIndicator color={VURGU.main} />}
            <Text style={styles.bekleme}>{yazi}</Text>
            {faz === "hazirlik" && room.code ? <Text style={styles.odaKodu}>{room.code}</Text> : null}
          </View>
          {ayarGoster ? (
            <View style={styles.ayarKart}>
              <Text style={styles.ayarBaslik}>{_t("MAÇ AYARLARI")}</Text>
              <Text style={styles.ayarNot}>{_t("Odayı sen kurdun: kuralları sen seçersin. Arkadaşın gelince maç bu ayarlarla başlar.")}</Text>
              <KurulumBolum baslik={_t("ZORLUK")}>
                <ZorlukSecici deger={zorluk} onDegis={setZorluk}
                  aciklama={(z) => (z <= 2 ? _t("Bol tanınmış ortak isimli kareler.") : z <= 4 ? _t("Tanıdık kulüpler, rahat kareler.") : z <= 6 ? _t("Dengeli.") : z <= 8 ? _t("Az ortak isimli kareler.") : _t("İğne deliği kareler."))} />
              </KurulumBolum>
              <KurulumBolum baslik={_t("ÇALMA KURALI")} not={calma === "katlama"
                ? _t("Katlamalı: kare kapılınca sahibi hemen geri almayı dener; biri bilemeyene kadar sürer.")
                : calma === "hak" ? _t("Herkesin 3 çalma hakkı var.") : _t("Alınan kare bir daha el değiştirmez.")}>
                <SecimCipleri secenekler={CALMA_KURALLARI} secili={calma} onSec={setCalma} />
              </KurulumBolum>
              <KurulumBolum baslik={_t("UZATMA")} not={uzatma ? _t("Tahta çizgisiz dolarsa yeni ızgarayla bir tur daha.") : _t("Tahta çizgisiz dolarsa berabere.")}>
                <SecimCipleri secenekler={[{ deger: false, etiket: _t("Kapalı") }, { deger: true, etiket: _t("Açık") }]} secili={uzatma} onSec={setUzatma} />
              </KurulumBolum>
              <KurulumBolum baslik={_t("FUTBOLCU TEKRARI")} not={tekKullanim ? _t("Bir futbolcu maçta yalnız bir kez söylenebilir.") : _t("Aynı futbolcu farklı karelerde tekrar söylenebilir.")}>
                <SecimCipleri secenekler={TEKRAR_SECENEKLERI} secili={tekKullanim} onSec={setTekKullanim} />
              </KurulumBolum>
              <KurulumBolum baslik={_t("HAMLE SÜRESİ")}>
                <SecimCipleri secenekler={[20, 30, 45, 60].map((d) => ({ deger: d, etiket: _t("{0} sn", [d]) }))} secili={hamleSure} onSec={setHamleSure} />
              </KurulumBolum>
              <EslesmeProfiliBolumu eslesme={eslesme} not={_t("Izgaradaki kulüpler bu profile göre seçilir.")} />
            </View>
          ) : null}
          <SoundPressable onPress={onExit} style={[styles.ikincilBtn, { alignSelf: "center" }]}>
            <Text style={styles.ikincilBtnText}>{_t("Lobiye dön")}</Text>
          </SoundPressable>
        </ScrollView>
      </GameBackground>
    );
  }

  const secili = oyun.secili;
  const sayi = kareSayilari(durum, benKimim);
  const bitti = faz === "macSonu";
  const seciliCevap = secili ? hucreCevaplari(PLAYERS, oyun.izgara, secili.satir, secili.sutun).length : 0;

  return (
    <GameBackground style={styles.kap}>
      {ayrildi}
      <KlavyeAlani style={{ flex: 1 }}>
        <KlavyeScroll contentContainerStyle={{ paddingBottom: SPACING.xl }} keyboardShouldPersistTaps="handled">
          {/* Skor şeridi */}
          <View style={styles.ustSerit}>
            <View style={[styles.oyuncuKutu, oyun.sira === benim && !bitti && styles.oyuncuKutuAktif]}>
              <Text style={[styles.isaret, { color: COLORS.accent }]}>{benim === X ? _t("X") : _t("O")}</Text>
              <Text style={styles.oyuncuAd}>{_t("SEN")}</Text>
              <Text style={styles.oyuncuKare}>{sayi.sen}{" "}{_t("kare")}</Text>
            </View>
            <View style={styles.ortaKutu}>
              <Text style={styles.siraYazi} numberOfLines={2}>
                {bitti
                  ? (oyun.kazanan === "berabere" ? (oyun.bitisSebebi === "pas" ? _t("Berabere — kimse bilemedi") : _t("Berabere — çizgi yok")) : _t("Maç bitti"))
                  : oyun.uzatmaBekliyor ? _t("Uzatma geliyor…")
                  : siraBende ? (secili && secili.duello ? _t("Geri al!") : _t("Sıra sende")) : _t("Rakip düşünüyor…")}
              </Text>
              {!rakipVar && !bitti ? <Text style={styles.kopuk}>{_t("rakip bağlı değil")}</Text> : null}
            </View>
            <View style={[styles.oyuncuKutu, oyun.sira !== benim && !bitti && styles.oyuncuKutuAktifRakip]}>
              <Text style={[styles.isaret, { color: COLORS.cta }]}>{benim === X ? _t("O") : _t("X")}</Text>
              <Text style={styles.oyuncuAd}>{_t("RAKİP")}</Text>
              <Text style={styles.oyuncuKare}>{sayi.rakip}{" "}{_t("kare")}</Text>
            </View>
          </View>
          {oyun.calmaHakki ? (
            <Text style={styles.calmaSatir}>{_t("Çalma hakkı · sen")}{" "}{oyun.calmaHakki[benim]}{" "}{_t("· rakip")}{" "}{oyun.calmaHakki[benim === X ? O : X]}</Text>
          ) : null}
          {oyun.ayar ? (
            <Text style={styles.calmaSatir}>{[
              oyun.ayar.zorluk ? _t("Zorluk {0}/10", [oyun.ayar.zorluk]) : null,
              oyun.katlama ? _t("Katlamalı") : oyun.calmaHakki ? _t("3 çalma hakkı") : null,
              oyun.uzatma ? _t("Uzatma açık") : null,
              oyun.tekKullanim ? _t("Futbolcu maçta 1 kez") : null,
              oyun.ayar.sure && oyun.ayar.sure !== HAMLE_SURESI_SN ? _t("Hamle {0} sn", [oyun.ayar.sure]) : null,
              dereceli && ozelMi("xox", durum.kurallar) ? _t("özel kural: puanı az etkiler") : null,
            ].filter(Boolean).join(" · ")}</Text>
          ) : null}
          {oyun.uzatmaNo ? <Text style={[styles.calmaSatir, { color: VURGU.main }]}>{_t("UZATMA · ilk çizgiyi yapan kazanır")}</Text> : null}
          {!bitti && oyun.basarisizSeri >= 2 ? (
            <Text style={styles.calmaSatir}>{_t("Art arda {0} başarısız hamle · {1} olunca berabere", [oyun.basarisizSeri, ARDISIK_BASARISIZ_SINIR])}</Text>
          ) : null}

          {kalan !== null && !bitti ? (
            <View style={styles.sureKutu}>
              <TimerBar current={kalan} total={hamleSn} />
              <Text style={[styles.sureYazi, kalan <= 5 && { color: COLORS.danger }]}>{kalan}{" "}{_t("sn")}</Text>
            </View>
          ) : null}

          {siraBende && !secili && !oyun.uzatmaBekliyor ? (
            <View style={styles.ipucuSatir}>
              <Text style={[styles.ipucu, { paddingBottom: 0, flexShrink: 1 }]}>
                {oyun.katlama ? _t("Boş bir kareye dokun — ya da rakibin karesini kap")
                  : oyun.calmaHakki && oyun.calmaHakki[benim] > 0 ? _t("Boş bir kareye dokun — ya da rakibin karesini çal") : _t("Almak istediğin kareye dokun")}
              </Text>
              <SoundPressable style={styles.bilemedimBtn} onPress={() => hamle({ tip: "pas" })} accessibilityLabel={_t("Bilemedim, sırayı geç")}>
                <Text style={styles.bilemedimYazi}>{_t("Bilemedim")}</Text>
              </SoundPressable>
            </View>
          ) : null}

          {/* Cevap paneli — ızgaranın ÜSTÜNDE (klavye kapatmasın, XOX ile aynı) */}
          {siraBende && secili ? (
            <View style={styles.cevapPaneli}>
              <Text style={styles.hedefText}>
                {kosulEtiketi(oyun.izgara.satirlar[secili.satir])} + {kosulEtiketi(oyun.izgara.sutunlar[secili.sutun])}
              </Text>
              <Text style={styles.hedefAlt}>
                {secili.duello
                  ? _t("GERİ AL! Bu karede söylenenler: {0} — başka bir futbolcu söyle", [((oyun.kareIsimleri || {})[secili.satir * 3 + secili.sutun] || []).join(", ")])
                  : secili.calma && oyun.katlama
                  ? _t("KAP · bu karede söylenmemiş bir futbolcu söyle ({0} söylendi). Alırsan rakip hemen geri almayı dener.", [((oyun.kareIsimleri || {})[secili.satir * 3 + secili.sutun] || []).join(", ")])
                  : secili.calma ? _t(
                  "ÇALMA · \"{0}\" dışında bir futbolcu söyle",
                  [oyun.hucreSahipleri[`${secili.satir}-${secili.sutun}`]?.ad || ""]
                ) : _t("{0} olası cevap", [seciliCevap])}
              </Text>
              {/* Paket 43 — Bilemedim / Başka kare seç cevap kutusunun ÜSTÜNDE (klavyeden uzak). */}
              <View style={styles.ustBtnSatir}>
                {!secili.duello ? <SoundPressable onPress={() => hamle({ tip: "secimiIptal" })}><Text style={styles.kucukLink}>{_t("Başka kare seç")}</Text></SoundPressable> : <View />}
                <BilemedimDugmesi onPress={() => hamle({ tip: "pas" })} etiket={secili.duello ? _t("Bilemedim — kare rakipte kalsın") : _t("Bilemedim")} />
              </View>
              <View style={styles.girdiSatir}>
                <TextInput
                  style={styles.girdi}
                  placeholder={_t("Futbolcu adı yaz...")}
                  placeholderTextColor={COLORS.textFaint}
                  value={girdi}
                  onChangeText={(m) => { yazmaOldu(); setGirdi(m); }}
                  onSubmitEditing={() => cevapGonder()}
                  returnKeyType="send"
                  autoCorrect={false}
                  autoCapitalize="words"
                  autoFocus
                />
                <MikrofonDugmesi onMetin={(m) => setGirdi(m)} onGonder={(m) => cevapGonder(m)} />
                <SoundPressable style={styles.gonderBtn} onPress={() => cevapGonder()} accessibilityLabel={_t("Gönder")}>
                  <Ionicons name="send" size={18} color={COLORS.accentDark} />
                </SoundPressable>
              </View>
              {oneriler.length > 0 ? (
                <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} style={{ marginTop: SPACING.sm }}>
                  {oneriler.map((ad) => (
                    <SoundPressable key={ad} style={styles.oneriCip} onPress={() => cevapGonder(ad)}>
                      <Text style={styles.oneriCipText}>{ad}</Text>
                    </SoundPressable>
                  ))}
                </ScrollView>
              ) : null}
            </View>
          ) : null}

          {!siraBende && secili && !bitti ? (
            <Text style={styles.ipucu}>{secili.duello ? _t("Rakip kareyi geri almaya çalışıyor:") : _t("Rakip şu kareyi deniyor:")}{" "}{kosulEtiketi(oyun.izgara.satirlar[secili.satir])} + {kosulEtiketi(oyun.izgara.sutunlar[secili.sutun])}
            </Text>
          ) : null}

          {/* Izgara */}
          <View style={styles.izgara}>
            <View style={styles.izgaraSatir}>
              <View style={styles.kose} />
              {oyun.izgara.sutunlar.map((k) => (
                <View key={kosulAnahtari(k)} style={styles.baslikHucre}><BaslikRozeti baslik={k} boyut={logoBoyut} /></View>
              ))}
            </View>
            {oyun.izgara.satirlar.map((satirK, r) => (
              <View key={kosulAnahtari(satirK)} style={styles.izgaraSatir}>
                <View style={styles.baslikHucre}><BaslikRozeti baslik={satirK} boyut={logoBoyut} /></View>
                {oyun.izgara.sutunlar.map((_, c) => {
                  const i = r * 3 + c;
                  const sahip = oyun.tahta[i];
                  const bilgi = oyun.hucreSahipleri[`${r}-${c}`];
                  const seciliMi = secili?.satir === r && secili?.sutun === c;
                  const benimKare = sahip === benim;
                  const calinabilir = siraBende && calinabilirMi(oyun, i);
                  return (
                    <SoundPressable
                      key={c}
                      accessibilityLabel={_t("Kare {0}-{1}", [r + 1, c + 1])}
                      style={[
                        styles.hucre,
                        seciliMi && styles.hucreSecili,
                        sahip && (benimKare ? styles.hucreBen : styles.hucreRakip),
                        oyun.kazananCizgi?.includes(i) && styles.hucreKazanan,
                        calinabilir && styles.hucreCalinabilir,
                      ]}
                      onPress={() => kareyeDokun(r, c)}
                    >
                      {sahip ? (
                        <>
                          <Text style={[styles.hucreIsaret, !benimKare && { color: COLORS.cta }]}>{sahip === X ? _t("X") : _t("O")}</Text>
                          <Text style={styles.hucreAd} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{bilgi?.ad}</Text>
                        </>
                      ) : (
                        <Ionicons name={seciliMi ? "create" : "add"} size={18} color={seciliMi ? VURGU.main : COLORS.textFaint} />
                      )}
                    </SoundPressable>
                  );
                })}
              </View>
            ))}
          </View>

          {bitti ? (
            <OnlineMacSonu
              oda={room}
              modAdi={_t("Online Futbolcu XOX{0}", [TUR_ADI ? " · " + TUR_ADI : ""])}
              durum={durum}
              benKimim={benKimim}
              rakipVar={rakipVar}
              gonder={gonder}
              onExit={onExit}
              kazanan={sonucBenim(durum, benKimim)}
              skorSen={sayi.sen}
              skorRakip={sayi.rakip}
              skorEtiketi={_t("kare")}
              turlar={oyun.tahta.map((t) => (t === benim ? "sen" : t ? "rakip" : "yok"))}
              kareSatir={3}
              enIyi={(() => {
                const adlar = Object.values(oyun.hucreSahipleri || {}).filter((h) => h.oyuncu === benim && h.ad).map((h) => h.ad);
                if (!adlar.length) return null;
                return { ad: [...adlar].sort((a, b) => taninirlik(a) - taninirlik(b))[0], alt: _t("Izgarada verdiğin en nadir isim") };
              })()}
            />
          ) : (
            <SoundPressable onPress={onExit} style={styles.cikisBtn}>
              <Text style={styles.ikincilBtnText}>{_t("Odadan çık")}</Text>
            </SoundPressable>
          )}
        </KlavyeScroll>

        {geriBildirim ? (
          <View style={styles.geriBildirimSarmal} pointerEvents="none">
            <AnswerFeedback key={geriBildirim.anahtar} correct={geriBildirim.correct} message={geriBildirim.message} onDone={() => setGeriBildirim(null)} />
          </View>
        ) : null}
      </KlavyeAlani>
    </GameBackground>
  );
}

const styles = StyleSheet.create({
  kap: { flex: 1, padding: SPACING.lg, paddingTop: SPACING.xxl },
  merkez: { flex: 1, alignItems: "center", justifyContent: "center", padding: SPACING.xl },
  bekleme: { ...TYPE.caption, marginTop: SPACING.md, textAlign: "center" },
  odaKodu: { ...TYPE.h1, color: VURGU.main, marginTop: SPACING.sm, letterSpacing: 4 },
  ikincilBtn: { marginTop: SPACING.lg, paddingVertical: SPACING.sm, paddingHorizontal: SPACING.lg },
  ikincilBtnText: { ...TYPE.caption, textDecorationLine: "underline" },
  cikisBtn: { alignItems: "center", paddingVertical: SPACING.md, marginTop: SPACING.md },

  ustSerit: { flexDirection: "row", alignItems: "center", gap: SPACING.sm, marginBottom: SPACING.sm },
  oyuncuKutu: {
    flex: 1, alignItems: "center", paddingVertical: SPACING.sm, borderRadius: RADIUS.md,
    backgroundColor: COLORS.card, borderWidth: 2, borderColor: COLORS.cardBorder,
  },
  oyuncuKutuAktif: { borderColor: COLORS.accent },
  oyuncuKutuAktifRakip: { borderColor: COLORS.cta },
  isaret: { fontSize: 24, fontWeight: "900" },
  oyuncuAd: { ...TYPE.caption, fontSize: 12, fontWeight: "900", letterSpacing: 1 },
  oyuncuKare: { ...TYPE.caption, fontSize: 12 },
  ortaKutu: { flex: 1.1, alignItems: "center" },
  siraYazi: { ...TYPE.h3, fontSize: 15, textAlign: "center" },
  kopuk: { ...TYPE.caption, fontSize: 12, color: COLORS.danger, marginTop: 2 },
  calmaSatir: { textAlign: "center", fontSize: 12, fontWeight: "700", color: COLORS.textMuted, marginBottom: SPACING.sm },
  sureKutu: { marginBottom: SPACING.sm },
  sureYazi: { ...TYPE.caption, textAlign: "center", marginTop: -6, fontWeight: "800", color: COLORS.text },
  ipucu: { ...TYPE.caption, textAlign: "center", paddingBottom: SPACING.sm },
  ipucuSatir: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: SPACING.sm, marginBottom: SPACING.sm, flexWrap: "wrap" },
  bilemedimBtn: { borderWidth: 1, borderColor: COLORS.cardBorder, borderRadius: RADIUS.pill, paddingVertical: 6, paddingHorizontal: 12, backgroundColor: COLORS.card },
  bilemedimYazi: { color: COLORS.textMuted, fontSize: 12, fontWeight: "800" },
  merkezIc: { flexGrow: 1, alignItems: "center", justifyContent: "center" },
  ayarKart: { backgroundColor: COLORS.card, borderColor: COLORS.cardBorder, borderWidth: 1, borderRadius: RADIUS.lg, padding: SPACING.lg, marginTop: SPACING.lg },
  ayarBaslik: { ...TYPE.caption, fontWeight: "900", letterSpacing: 1, color: VURGU.main },
  ayarNot: { ...TYPE.caption, marginTop: 4, marginBottom: SPACING.sm },

  cevapPaneli: {
    backgroundColor: COLORS.card, borderColor: VURGU.main, borderWidth: 2,
    borderRadius: RADIUS.md, padding: SPACING.md, marginBottom: SPACING.md,
  },
  hedefText: { ...TYPE.h3, fontSize: 14, textAlign: "center" },
  hedefAlt: { ...TYPE.caption, textAlign: "center", marginBottom: SPACING.sm },
  girdiSatir: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  girdi: {
    flex: 1, backgroundColor: COLORS.bg, borderColor: COLORS.cardBorder, borderWidth: 1,
    borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, paddingVertical: SPACING.md, color: COLORS.text, fontSize: 15,
  },
  gonderBtn: { backgroundColor: COLORS.accent, borderRadius: RADIUS.md, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md, ...SHADOW.card },
  oneriCip: {
    backgroundColor: COLORS.bg, borderColor: COLORS.cardBorder, borderWidth: 1,
    borderRadius: RADIUS.pill, paddingHorizontal: SPACING.md, paddingVertical: 6, marginRight: SPACING.sm,
  },
  oneriCipText: { ...TYPE.caption, color: COLORS.text, fontWeight: "700" },
  ustBtnSatir: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: SPACING.sm },
  altBtnSatir: { flexDirection: "row", justifyContent: "space-between", paddingTop: SPACING.sm },
  kucukLink: { ...TYPE.caption, textDecorationLine: "underline" },

  izgara: { gap: 4 },
  izgaraSatir: { flexDirection: "row", gap: 4 },
  kose: { flex: 1 },
  baslikHucre: { flex: 1, aspectRatio: 1, alignItems: "center", justifyContent: "center", gap: 2, paddingHorizontal: 2 },
  hucre: {
    flex: 1, aspectRatio: 1, alignItems: "center", justifyContent: "center",
    backgroundColor: COLORS.card, borderColor: COLORS.cardBorder, borderWidth: 2, borderRadius: RADIUS.sm, padding: 2,
  },
  hucreSecili: { borderColor: VURGU.main },
  hucreBen: { backgroundColor: "#173A22", borderColor: COLORS.accent },
  hucreRakip: { backgroundColor: COLORS.ctaDark, borderColor: COLORS.cta },
  hucreKazanan: { borderWidth: 3, borderColor: VURGU.main },
  hucreCalinabilir: { borderStyle: "dashed", borderColor: COLORS.cta },
  hucreIsaret: { ...TYPE.h2, color: COLORS.accent },
  hucreAd: { ...TYPE.caption, fontSize: 12, textAlign: "center", color: COLORS.textMuted },

  geriBildirimSarmal: { ...StyleSheet.absoluteFillObject },
});
