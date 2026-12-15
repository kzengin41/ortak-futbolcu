import { _t } from "../lib/dil";
import { odaKurallari } from "../lib/onlineKurallar";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, Text, TextInput, StyleSheet, ScrollView, ActivityIndicator, useWindowDimensions } from "react-native";
import Svg, { Line, Circle } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import GameBackground from "../components/GameBackground";
import { KlavyeAlani, KlavyeScroll } from "../components/Klavye";
import SoundPressable from "../components/SoundPressable";
import MikrofonDugmesi from "../components/MikrofonDugmesi";
import TimerBar from "../components/TimerBar";
import TeamBadge from "../components/TeamBadge";
import OnlineMacSonu from "../components/OnlineMacSonu";
import MacSonuKarti from "../components/MacSonuKarti";
import RakipAyrildi from "../components/RakipAyrildi";
import { OyunUstCubugu } from "../components/MacCercevesi";
import { COLORS, RADIUS, SPACING, TYPE, MODE_COLORS, saydam } from "../lib/theme";
import { PLAYERS } from "../lib/players";
import { buildSuggestIndex, suggestPlayers, findMatchedPlayer, hizliEslesmeHazirla } from "../lib/gameEngine";
import { useCorrectSound, useWrongSound } from "../lib/useGameSounds";
import { unlockPlayer } from "../lib/pokedex";
import { recordRound } from "../lib/stats";
import { addXP, XP_MAC_GALIBIYETI, XP_MAC_MAGLUBIYETI } from "../lib/profile";
import { yazmaOldu } from "../lib/yazmaKilidi";
import { useOnlineRoom, rovansli, macSirasi } from "../lib/onlineRoom";
import {
  baslangicDurumu, aksiyonuIsle, tahtaUret, komsular, kalanSn, gecis, sonuc, cikmazMi, boyModdan,
  kisaKulup, ONLINE_BOY, YANLIS_CEZA_SN,
} from "../lib/uzunCizgi";

// ============================================================================
// UZUN ÇİZGİ — Paket 47 (14 Aralık 2026). Kurallar lib/uzunCizgi.js başında.
// Kerem: "ekranda 4x4, 5x5, 6x6 gibi kareler olacak. karelerin içinde takımlar.
// takımdan takıma atlayarak en uzun çizgiyi yapmaca." → online (aynı tahta,
// aynı anda), çaprazlar dahil, toplam süre, istediğin kareden başla.
// Aynı ekranın iki kabuğu var:
//   • OnlineUzunCizgi  — oda (lib/onlineRoom.js), rakip canlı görünür.
//   • UzunCizgiScreen  — antrenman (tek kişi, 4×4 / 5×5 / 6×6, rekor).
// ============================================================================
const VURGU = MODE_COLORS.xox;
const pk = (n) => `p${n}`;
const REKOR = (n) => `uzun-cizgi-rekor-${n}`;

let _kulupUlke = null;
function kulupUlke() {
  if (!_kulupUlke) { try { _kulupUlke = require("../lib/clubCountries.json"); } catch (e) { _kulupUlke = {}; } }
  return _kulupUlke;
}

function useBaglam() {
  return useMemo(() => ({
    tahtaUret: (n) => { const t = tahtaUret(PLAYERS, n, Math.random, { kulupUlke: kulupUlke() }); return t ? t.kulupler : null; },
    oyuncuBul: (metin) => findMatchedPlayer(metin, PLAYERS),
    simdi: () => Date.now(),
  }), []);
}

// Tek kişilik: aynı kurallar, ağsız (host = biz).
function useYerelOda(ilk, aksiyonIsle) {
  const [durum, setDurum] = useState(ilk);
  const ref = useRef(durum);
  ref.current = durum;
  const guncelle = useCallback((f) => {
    const y = typeof f === "function" ? f(ref.current) : f;
    if (y && y !== ref.current) { ref.current = y; setDurum(y); }
  }, []);
  const gonder = useCallback((a) => guncelle((d) => aksiyonIsle(d, a, 1)), [guncelle, aksiyonIsle]);
  return { durum, hostMuyum: true, rakipVar: true, senkronBekliyor: false, gonder, guncelle };
}

// ---------------------------------------------------------------- antrenman
export default function UzunCizgiScreen({ boy = 5, onExit, onExitSilent }) {
  const n = [4, 5, 6].includes(Number(boy)) ? Number(boy) : 5;
  const baglam = useBaglam();
  const isle = useCallback((d, a, k) => aksiyonuIsle(d, a, k, baglam), [baglam]);
  const ilk = useMemo(() => baslangicDurumu(n, { tek: true }), [n]);
  const oda = useYerelOda(ilk, isle);
  const [rekor, setRekor] = useState(0);
  useEffect(() => { AsyncStorage.getItem(REKOR(n)).then((v) => setRekor(Number(v) || 0)).catch(() => {}); }, [n]);
  return <UzunCizgiOyun {...oda} isle={isle} benKimim={1} tek n={n} rekor={rekor} setRekor={setRekor} onExit={onExit} onExitSilent={onExitSilent} />;
}

// ---------------------------------------------------------------- online
export function OnlineUzunCizgi({ room, onExit }) {
  const n = boyModdan(room && room.gameMode);
  const baglam = useBaglam();
  const isle = useMemo(() => rovansli((d, a, k) => aksiyonuIsle(d, a, k, baglam)), [baglam]);
  const ilk = useMemo(() => baslangicDurumu(n), [n]);
  const oda = useOnlineRoom({ kanalAdi: `cizgi-${room.id}`, benKimim: room.playerNumber, baslangicDurumu: ilk, aksiyonIsle: isle, bot: room.bot || null, kurallar: odaKurallari(room) });
  return <UzunCizgiOyun {...oda} isle={isle} benKimim={room.playerNumber} room={room} n={n} onExit={onExit} />;
}

// ---------------------------------------------------------------- ortak oyun
function UzunCizgiOyun({ durum, hostMuyum, rakipVar, senkronBekliyor, gonder, guncelle, isle, benKimim, tek = false, room = null, n, rekor = 0, setRekor, onExit, onExitSilent }) {
  const rakipNo = benKimim === 1 ? 2 : 1;
  const { width } = useWindowDimensions();
  const playCorrect = useCorrectSound();
  const playWrong = useWrongSound();
  const [girdi, setGirdi] = useState("");
  const [hedef, setHedef] = useState(null);         // seçili komşu kare
  const [secenekler, setSecenekler] = useState(null); // { metin, hucreler } — isim birden çok kareye gidiyor
  const [yeniSec, setYeniSec] = useState(false);     // "Yeni çizgi": dokunulan kareden baştan
  const [uyari, setUyari] = useState(null);          // { metin, tur: "iyi" | "kotu" | "bilgi" }
  const [bitirOnay, setBitirOnay] = useState(false);
  const [yeniRekor, setYeniRekor] = useState(false);
  const [simdi, setSimdi] = useState(Date.now());
  const farkRef = useRef(0);                         // yerel saat − host saati
  const suggestIndex = useMemo(() => buildSuggestIndex(PLAYERS), []);
  const oneriler = useMemo(() => (girdi.trim().length < 2 ? [] : suggestPlayers(suggestIndex, girdi, 4)), [suggestIndex, girdi]);
  useEffect(() => { const t = setTimeout(() => hizliEslesmeHazirla(PLAYERS), 500); return () => clearTimeout(t); }, []);

  const faz = durum && durum.faz;
  const macNo = durum && durum.macNo;
  const ben = durum && durum.oyuncular[pk(benKimim)];
  const rakip = durum && durum.oyuncular[pk(rakipNo)];

  // İstemci: host saatine göre fark (her yeni durumda tazelenir).
  useEffect(() => {
    if (!durum || !durum.hostSaat) return;
    farkRef.current = hostMuyum ? 0 : Date.now() - durum.hostSaat;
  }, [durum && durum.hostSaat, hostMuyum]);

  // Sayaç (görünüm)
  useEffect(() => {
    if (faz !== "oyun") return;
    const t = setInterval(() => setSimdi(Date.now()), 250);
    return () => clearInterval(t);
  }, [faz]);
  const benKalan = faz === "oyun" ? kalanSn(durum, benKimim, simdi - farkRef.current) : 0;

  // Host: rakip gelince başlat; saniyede bir süre denetimi.
  useEffect(() => {
    if (!hostMuyum || faz !== "hazirlik" || !rakipVar) return;
    const t = setTimeout(() => gonder({ tip: "baslat" }), tek ? 0 : 60);
    return () => clearTimeout(t);
  }, [hostMuyum, faz, rakipVar, gonder, tek]);
  useEffect(() => {
    if (!hostMuyum || faz !== "oyun") return;
    const t = setInterval(() => guncelle((d) => isle(d, { tip: "saat" }, 1)), 1000);
    return () => clearInterval(t);
  }, [hostMuyum, faz, macNo, guncelle, isle]);

  // Yeni maç: yerel durumları sıfırla
  useEffect(() => { setGirdi(""); setHedef(null); setSecenekler(null); setYeniSec(false); setUyari(null); setBitirOnay(false); setYeniRekor(false); }, [macNo]);

  // Kendi olaylarım → ses, uyarı, koleksiyon
  const olayRef = useRef(null);
  useEffect(() => {
    const o = durum && durum.sonOlay;
    if (!o || o.kimden !== benKimim) return;
    const k = `${macNo}-${o.n}`;
    if (olayRef.current === k) return;
    olayRef.current = k;
    const t = durum.tahta;
    if (o.tip === "dogru") {
      playCorrect();
      unlockPlayer(o.ad);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      const c = ben.cizgi;
      setUyari({ tur: "iyi", metin: `✓ ${o.ad} · ${t[c[c.length - 2]]} → ${t[o.hucre]}` });
      setHedef(null); setSecenekler(null);
    } else if (o.tip === "yanlis") {
      playWrong();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setUyari({ tur: "kotu", metin: _t("{0} bu kareye bağlamıyor · −{1} sn", [o.ad, YANLIS_CEZA_SN]) });
    } else if (o.tip === "bilinmeyen") {
      setUyari({ tur: "bilgi", metin: _t("\"{0}\" diye bir futbolcu bulamadım", [o.metin]) });
    } else if (o.tip === "tekrar") {
      setUyari({ tur: "bilgi", metin: _t("{0} bu çizgide zaten var", [o.ad]) });
    } else if (o.tip === "secim") {
      setSecenekler({ metin: o.metin, hucreler: o.secenekler });
      setUyari({ tur: "bilgi", metin: _t("{0} birden çok kareye götürüyor — birine dokun", [o.ad]) });
    } else if (o.tip === "sec") {
      setHedef(null); setSecenekler(null); setUyari(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [durum && durum.sonOlay]);

  // Maç sonu: istatistik, XP, rekor (maç başına bir kez)
  const islenenRef = useRef(0);
  useEffect(() => {
    if (faz !== "macSonu" || !macNo || islenenRef.current === macNo) return;
    islenenRef.current = macNo;
    const g = gecis(ben);
    if (tek) {
      recordRound("uzunCizgi", g > 0);
      addXP(Math.min(150, 5 * g + ben.dogru));
      if (g > rekor) { setYeniRekor(true); setRekor && setRekor(g); AsyncStorage.setItem(REKOR(n), String(g)).catch(() => {}); }
    } else {
      const s = sonuc(durum, benKimim);
      if (s !== "berabere") { recordRound("onlineCizgi", s === "sen"); addXP(s === "sen" ? XP_MAC_GALIBIYETI : XP_MAC_MAGLUBIYETI); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [faz, macNo]);

  // ---------------------------------------------------------------- eylemler
  const ziyaret = useMemo(() => new Set(ben ? ben.cizgi : []), [ben && ben.cizgi]);
  const bas = ben && ben.cizgi.length ? ben.cizgi[ben.cizgi.length - 1] : null;
  const gidilebilir = useMemo(() => (bas == null || !durum ? new Set() : new Set(komsular(n, bas).filter((k) => !ziyaret.has(k)))), [bas, ziyaret, n, durum]);
  const oynuyor = faz === "oyun" && ben && !ben.bitti && benKalan > 0;

  function kareDokun(i) {
    if (!oynuyor) return;
    if (secenekler && secenekler.hucreler.includes(i)) {
      gonder({ tip: "hamle", metin: secenekler.metin, hedef: i });
      setSecenekler(null);
      return;
    }
    if (yeniSec || !ben.cizgi.length) {
      setYeniSec(false);
      gonder({ tip: "sec", hucre: i });
      return;
    }
    if (gidilebilir.has(i)) setHedef((h) => (h === i ? null : i));
  }

  function cevapGonder(ad) {
    const metin = String(ad ?? girdi).trim();
    if (!metin || !oynuyor || !ben.cizgi.length) return;
    setGirdi("");
    setSecenekler(null);
    gonder({ tip: "hamle", metin, ...(Number.isInteger(hedef) ? { hedef } : {}) });
  }

  // ---------------------------------------------------------------- bekleme
  if (!durum || faz === "hazirlik" || faz === "hata") {
    const yazi = !durum
      ? (senkronBekliyor ? _t("Odaya bağlanılıyor...") : _t("Ev sahibine ulaşılamadı. Bağlantını kontrol edip tekrar dene."))
      : faz === "hata" ? _t("Tahta hazırlanamadı. Çıkıp tekrar dene.")
      : rakipVar ? _t("Tahta hazırlanıyor...") : _t("Rakip bekleniyor...");
    return (
      <GameBackground style={s.merkez}>
        {faz !== "hata" ? <ActivityIndicator color={VURGU.main} /> : null}
        <Text style={s.bekleme}>{yazi}</Text>
        {room && faz === "hazirlik" && room.code ? <Text style={s.odaKodu}>{room.code}</Text> : null}
        <SoundPressable onPress={onExitSilent || onExit} style={s.ikincil}><Text style={s.ikincilYazi}>{room ? _t("Lobiye dön") : _t("Çık")}</Text></SoundPressable>
      </GameBackground>
    );
  }

  const bitti = faz === "macSonu";
  const W = Math.min(width - SPACING.lg * 2, 520);
  const hucre = W / n;
  const merkez = (i) => ({ x: (i % n) * hucre + hucre / 2, y: Math.floor(i / n) * hucre + hucre / 2 });
  const cizgi = bitti ? ben.enIyi.cizgi : ben.cizgi;
  const cikmaz = !bitti && cikmazMi(durum, benKimim);

  const ayrildi = room ? <RakipAyrildi oda={room} benKimim={benKimim} rakipVar={rakipVar} aktif={faz === "oyun"} macNo={macSirasi(durum)} onExit={onExit} /> : null;

  return (
    <GameBackground style={s.kap}>
      {ayrildi}
      <KlavyeAlani style={{ flex: 1 }}>
        <KlavyeScroll contentContainerStyle={{ paddingBottom: SPACING.xl }} keyboardShouldPersistTaps="handled">
          <OyunUstCubugu
            baslik={_t("Uzun Çizgi")}
            alt={tek ? _t("Antrenman · {0}×{0}", [n]) : _t("Online · {0}×{0}", [n])}
            onCikis={bitti ? (onExitSilent || onExit) : onExit}
            sag={null}
          />

          {/* Skor şeridi */}
          <View style={s.serit}>
            <View style={[s.kutu, { borderColor: COLORS.accent }]}>
              <Text style={s.kutuEtiket}>{_t("SEN")}</Text>
              <Text style={[s.kutuSayi, { color: COLORS.accent }]}>{gecis(ben)}</Text>
              <Text style={s.kutuAlt}>{bitti ? _t("en uzun çizgi") : _t("şimdiki {0}", [Math.max(0, ben.cizgi.length - 1)])}</Text>
            </View>
            <View style={s.ortaKutu}>
              {!bitti ? (
                <>
                  <Text style={[s.sure, benKalan <= 10 && { color: COLORS.danger }]}>{Math.floor(Math.ceil(benKalan) / 60)}:{String(Math.ceil(benKalan) % 60).padStart(2, "0")}</Text>
                  {ben.ceza ? <Text style={s.ceza}>{_t("−{0} sn ceza", [ben.ceza])}</Text> : null}
                </>
              ) : <Text style={s.sure}>{_t("Bitti")}</Text>}
            </View>
            {tek ? (
              <View style={[s.kutu, { borderColor: COLORS.cta }]}>
                <Text style={s.kutuEtiket}>{_t("REKOR")}</Text>
                <Text style={[s.kutuSayi, { color: COLORS.cta }]}>{Math.max(rekor, bitti ? gecis(ben) : 0)}</Text>
                <Text style={s.kutuAlt}>{_t("geçiş")}</Text>
              </View>
            ) : (
              <View style={[s.kutu, { borderColor: COLORS.cta }]}>
                <Text style={s.kutuEtiket}>{_t("RAKİP")}</Text>
                <Text style={[s.kutuSayi, { color: COLORS.cta }]}>{gecis(rakip)}</Text>
                <Text style={s.kutuAlt}>{rakip.bitti ? _t("bitirdi ✓") : !rakipVar ? _t("bağlı değil") : _t("en uzun")}</Text>
              </View>
            )}
          </View>
          {!bitti ? <TimerBar current={Math.ceil(benKalan)} total={durum.sureSn} gerilim={false} /> : null}

          {/* Tahta */}
          <View style={[s.tahta, { width: W, height: W }]}>
            <Svg width={W} height={W} style={StyleSheet.absoluteFill} pointerEvents="none">
              {cizgi.slice(1).map((h, i) => {
                const a = merkez(cizgi[i]), b = merkez(h);
                return <Line key={`${cizgi[i]}-${h}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={COLORS.accent} strokeWidth={Math.max(4, hucre * 0.09)} strokeLinecap="round" opacity={0.85} />;
              })}
              {cizgi.length ? <Circle cx={merkez(cizgi[cizgi.length - 1]).x} cy={merkez(cizgi[cizgi.length - 1]).y} r={hucre * 0.42} stroke={COLORS.cta} strokeWidth={3} fill="none" /> : null}
            </Svg>
            {durum.tahta.map((c, i) => {
              const sira = cizgi.indexOf(i);
              const secili = hedef === i;
              const secenek = secenekler && secenekler.hucreler.includes(i);
              const gidilir = !bitti && !yeniSec && gidilebilir.has(i);
              return (
                <SoundPressable
                  key={i}
                  onPress={() => kareDokun(i)}
                  disabled={!oynuyor}
                  accessibilityLabel={c}
                  style={[
                    s.hucre,
                    { width: hucre, height: hucre, left: (i % n) * hucre, top: Math.floor(i / n) * hucre },
                  ]}
                >
                  <View style={[
                    s.hucreIc,
                    sira >= 0 && s.hucreCizgi,
                    gidilir && s.hucreGidilir,
                    (secili || secenek) && s.hucreSecili,
                    yeniSec && s.hucreYeni,
                  ]}>
                    <TeamBadge name={c} size={Math.round(hucre * (n >= 6 ? 0.42 : 0.46))} />
                    <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[s.kulupAd, { fontSize: n >= 6 ? 8.5 : n === 5 ? 9.5 : 11 }]}>{kisaKulup(c)}</Text>
                    {sira >= 0 ? <View style={s.sira}><Text style={s.siraYazi}>{sira + 1}</Text></View> : null}
                  </View>
                </SoundPressable>
              );
            })}
          </View>

          {/* Yönlendirme + cevap */}
          {!bitti ? (
            <View style={s.panel}>
              <Text style={s.yonerge}>
                {!oynuyor ? (ben.bitti ? _t("Bitirdin — rakip bekleniyor…") : _t("Süren doldu — rakip bekleniyor…"))
                  : yeniSec ? _t("Yeni çizgi: başlamak istediğin kareye dokun")
                  : !ben.cizgi.length ? _t("Başlamak için bir kareye dokun")
                  : cikmaz ? _t("Çıkmaz! Komşu kare kalmadı — Yeni çizgi başlat")
                  : Number.isInteger(hedef) ? _t("{0} → {1}: ikisinde de oynamış bir futbolcu", [durum.tahta[bas], durum.tahta[hedef]])
                  : _t("{0} ile komşu bir kulübü bağlayan futbolcuyu yaz (kare seçmek isteğe bağlı)", [durum.tahta[bas]])}
              </Text>
              {oynuyor && ben.cizgi.length && !yeniSec ? (
                <>
                  <View style={s.girdiSatir}>
                    <TextInput
                      style={s.girdi}
                      placeholder={_t("Futbolcu adı…")}
                      placeholderTextColor={COLORS.textFaint}
                      value={girdi}
                      onChangeText={(t) => { yazmaOldu(); setGirdi(t); }}
                      onSubmitEditing={() => cevapGonder()}
                      returnKeyType="send"
                      autoCorrect={false}
                      autoCapitalize="words"
                      blurOnSubmit={false}
                    />
                    <MikrofonDugmesi onMetin={(m) => setGirdi(m)} onGonder={(m) => cevapGonder(m)} />
                    <SoundPressable style={s.gonder} onPress={() => cevapGonder()} accessibilityLabel={_t("Gönder")}>
                      <Ionicons name="arrow-forward" size={20} color={COLORS.accentDark} />
                    </SoundPressable>
                  </View>
                  {oneriler.length ? (
                    <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} style={{ marginTop: SPACING.sm }}>
                      {oneriler.map((ad) => (
                        <SoundPressable key={ad} style={s.cip} onPress={() => cevapGonder(ad)}>
                          <Text style={s.cipYazi}>{ad}</Text>
                        </SoundPressable>
                      ))}
                    </ScrollView>
                  ) : null}
                </>
              ) : null}
              {uyari ? <Text style={[s.uyari, uyari.tur === "iyi" && { color: COLORS.accent }, uyari.tur === "kotu" && { color: "#FF8A8A" }]} numberOfLines={2}>{uyari.metin}</Text> : null}
              {oynuyor ? (
                <View style={s.dugmeler}>
                  {ben.cizgi.length ? (
                    <SoundPressable style={[s.kucukDugme, yeniSec && s.kucukDugmeAktif]} onPress={() => { setYeniSec((v) => !v); setHedef(null); setSecenekler(null); }}>
                      <Ionicons name="refresh" size={15} color={COLORS.text} />
                      <Text style={s.kucukYazi}>{yeniSec ? _t("Vazgeç") : _t("Yeni çizgi")}</Text>
                    </SoundPressable>
                  ) : null}
                  <SoundPressable
                    style={[s.kucukDugme, bitirOnay && { borderColor: COLORS.danger }]}
                    onPress={() => { if (bitirOnay) { setBitirOnay(false); gonder({ tip: "bitir" }); } else { setBitirOnay(true); setTimeout(() => setBitirOnay(false), 3000); } }}
                  >
                    <Ionicons name="flag" size={15} color={bitirOnay ? COLORS.danger : COLORS.text} />
                    <Text style={[s.kucukYazi, bitirOnay && { color: COLORS.danger }]}>{bitirOnay ? _t("Emin misin? Bitir") : _t("Bitir")}</Text>
                  </SoundPressable>
                </View>
              ) : null}
            </View>
          ) : (
            <>
              <CizgiOzeti baslik={tek ? _t("EN UZUN ÇİZGİN") : _t("SENİN ÇİZGİN")} renk={COLORS.accent} tahta={durum.tahta} o={ben} />
              {!tek ? <CizgiOzeti baslik={_t("RAKİBİN ÇİZGİSİ")} renk={COLORS.cta} tahta={durum.tahta} o={rakip} /> : null}
              {tek ? (
                <MacSonuKarti
                  modAdi={_t("Uzun Çizgi {0}×{0}", [n])}
                  modeId="uzunCizgi"
                  solo={{
                    puan: gecis(ben),
                    rekor,
                    yeniRekor,
                    baslik: yeniRekor ? _t("YENİ REKOR!") : _t("ÇİZGİ BİTTİ"),
                    etiket: _t("GEÇİŞ · rekor"),
                    satirlar: [[_t("Doğru geçiş"), String(ben.dogru)], [_t("Yanlış"), String(ben.yanlis)]],
                  }}
                  kazanilanXp={Math.min(150, 5 * gecis(ben) + ben.dogru)}
                  rovansEtiketi={_t("TEKRAR")}
                  onRovans={() => { guncelle(() => baslangicDurumu(n, { macNo: durum.macNo, tek: true })); }}
                  onMenu={onExitSilent || onExit}
                />
              ) : (
                <OnlineMacSonu
                  oda={room}
                  modAdi={_t("Online Uzun Çizgi")}
                  durum={durum}
                  benKimim={benKimim}
                  rakipVar={rakipVar}
                  gonder={gonder}
                  onExit={onExit}
                  kazanan={sonuc(durum, benKimim)}
                  skorSen={gecis(ben)}
                  skorRakip={gecis(rakip)}
                  skorEtiketi={_t("geçiş")}
                  turlar={[]}
                />
              )}
            </>
          )}
        </KlavyeScroll>
      </KlavyeAlani>
    </GameBackground>
  );
}

// Çizginin özeti: Kulüp → (futbolcu) → Kulüp …
function CizgiOzeti({ baslik, renk, tahta, o }) {
  const c = (o && o.enIyi && o.enIyi.cizgi) || [];
  const a = (o && o.enIyi && o.enIyi.adlar) || [];
  return (
    <View style={[s.ozet, { borderColor: renk }]}>
      <Text style={[s.ozetBaslik, { color: renk }]}>{baslik} · {Math.max(0, c.length - 1)} {_t("geçiş")}</Text>
      {c.length < 2 ? <Text style={s.ozetBos}>{_t("Hiç geçiş yok")}</Text> : (
        <View style={s.ozetListe}>
          {c.map((h, i) => (
            <React.Fragment key={`${h}-${i}`}>
              <View style={s.ozetKulup}><TeamBadge name={tahta[h]} size={20} /><Text style={s.ozetKulupYazi} numberOfLines={1}>{tahta[h]}</Text></View>
              {i < a.length ? <Text style={s.ozetOyuncu}>↓ {a[i]}</Text> : null}
            </React.Fragment>
          ))}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  kap: { flex: 1, padding: SPACING.lg, paddingTop: SPACING.xl },
  merkez: { flex: 1, alignItems: "center", justifyContent: "center", padding: SPACING.xl },
  bekleme: { ...TYPE.caption, marginTop: SPACING.md, textAlign: "center" },
  odaKodu: { ...TYPE.h1, color: VURGU.main, marginTop: SPACING.sm, letterSpacing: 4 },
  ikincil: { marginTop: SPACING.lg, padding: SPACING.sm },
  ikincilYazi: { ...TYPE.caption, textDecorationLine: "underline" },

  serit: { flexDirection: "row", alignItems: "center", gap: SPACING.sm, marginBottom: 2 },
  kutu: { flex: 1, alignItems: "center", paddingVertical: 6, borderRadius: RADIUS.md, backgroundColor: COLORS.card, borderWidth: 1.5 },
  kutuEtiket: { fontSize: 11, fontWeight: "900", letterSpacing: 1, color: COLORS.textMuted },
  kutuSayi: { fontSize: 24, fontWeight: "900", lineHeight: 28 },
  kutuAlt: { fontSize: 11, fontWeight: "700", color: COLORS.textMuted },
  ortaKutu: { flex: 1, alignItems: "center" },
  sure: { fontSize: 26, fontWeight: "900", color: COLORS.text },
  ceza: { fontSize: 11, fontWeight: "800", color: "#FF8A8A" },

  tahta: { alignSelf: "center", marginTop: SPACING.sm, position: "relative" },
  hucre: { position: "absolute", padding: 2 },
  hucreIc: { flex: 1, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.cardBorder, paddingHorizontal: 2, gap: 2 },
  hucreCizgi: { backgroundColor: saydam(COLORS.accent, 0.16), borderColor: COLORS.accent, borderWidth: 1.5 },
  hucreGidilir: { borderColor: saydam(COLORS.cta, 0.8), borderStyle: "dashed", borderWidth: 1.5 },
  hucreSecili: { borderColor: COLORS.cta, borderStyle: "solid", borderWidth: 2.5, backgroundColor: saydam(COLORS.cta, 0.18) },
  hucreYeni: { borderColor: saydam(COLORS.text, 0.4), borderStyle: "dashed" },
  kulupAd: { color: COLORS.text, fontWeight: "800", textAlign: "center" },
  sira: { position: "absolute", top: 2, left: 3, minWidth: 14, height: 14, borderRadius: 7, backgroundColor: COLORS.accent, alignItems: "center", justifyContent: "center", paddingHorizontal: 2 },
  siraYazi: { fontSize: 9, fontWeight: "900", color: COLORS.accentDark },

  panel: { marginTop: SPACING.md, padding: SPACING.md, borderRadius: RADIUS.md, backgroundColor: COLORS.card, borderWidth: 1.5, borderColor: VURGU.main },
  yonerge: { ...TYPE.h3, fontSize: 14, textAlign: "center" },
  girdiSatir: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: SPACING.sm, backgroundColor: COLORS.bg, borderRadius: 12, borderWidth: 1.5, borderColor: COLORS.accent, paddingHorizontal: 6, height: 50 },
  girdi: { flex: 1, minWidth: 0, color: COLORS.text, fontSize: 16, fontWeight: "600", paddingHorizontal: 6, paddingVertical: 0 },
  gonder: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.accent },
  cip: { backgroundColor: COLORS.bg, borderColor: COLORS.cardBorder, borderWidth: 1, borderRadius: RADIUS.pill || 999, paddingHorizontal: SPACING.md, paddingVertical: 6, marginRight: SPACING.sm },
  cipYazi: { ...TYPE.caption, color: COLORS.text, fontWeight: "700" },
  uyari: { fontSize: 13, fontWeight: "700", color: COLORS.textMuted, textAlign: "center", marginTop: SPACING.sm },
  dugmeler: { flexDirection: "row", justifyContent: "center", gap: SPACING.sm, marginTop: SPACING.sm },
  kucukDugme: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1.5, borderColor: COLORS.cardBorder, backgroundColor: COLORS.bg },
  kucukDugmeAktif: { borderColor: COLORS.cta },
  kucukYazi: { fontSize: 13, fontWeight: "800", color: COLORS.text },

  ozet: { marginTop: SPACING.md, padding: SPACING.md, borderRadius: RADIUS.md, backgroundColor: COLORS.card, borderWidth: 1.5 },
  ozetBaslik: { fontSize: 12, fontWeight: "900", letterSpacing: 1, marginBottom: 6 },
  ozetBos: { ...TYPE.caption },
  ozetListe: { gap: 2 },
  ozetKulup: { flexDirection: "row", alignItems: "center", gap: 8 },
  ozetKulupYazi: { fontSize: 14, fontWeight: "800", color: COLORS.text, flexShrink: 1 },
  ozetOyuncu: { fontSize: 13, fontWeight: "700", color: COLORS.textMuted, marginLeft: 6 },
});
