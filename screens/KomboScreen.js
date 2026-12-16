import { _t } from "../lib/dil";
import { odaKurallari } from "../lib/onlineKurallar";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, Text, TextInput, StyleSheet, ScrollView, ActivityIndicator, useWindowDimensions } from "react-native";
import Svg, { Line } from "react-native-svg";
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
import { komboTahtaUret, kisaKulup } from "../lib/uzunCizgi";
import {
  baslangicDurumu, aksiyonuIsle, kalanSn, sonuc, enUzun, komboBoyModdan, komboPuani, duzParcaMi, KOMBO_BOY, YANLIS_CEZA_SN,
} from "../lib/kombo";

// ============================================================================
// COMBO — Paket 50 (16 Aralık 2026). Kurallar lib/kombo.js başında.
// Kerem: "yan yana takımlardan aynısında oynamış adamı tek seferde combo
// yapacaksın. mesela gs bjk fb ts var Burak yılmazı yapıştıracak."
// Paket 51: önce kareleri seçersin (düz çizgide yan yana, en az 2), sonra
// futbolcuyu yazarsın; yalnız seçilen kareler sayılır. Kareler açık kalır,
// aynı futbolcu maçta bir kez.
//   • OnlineKombo  — oda (lib/onlineRoom.js), rakip canlı.
//   • KomboScreen  — antrenman (tek kişi, rekor).
// ============================================================================
const VURGU = MODE_COLORS.xox;
const pk = (n) => `p${n}`;
const REKOR = (n) => `kombo-rekor-${n}`;

let _kulupUlke = null;
function kulupUlke() {
  if (!_kulupUlke) { try { _kulupUlke = require("../lib/clubCountries.json"); } catch (e) { _kulupUlke = {}; } }
  return _kulupUlke;
}

function useBaglam() {
  return useMemo(() => ({
    tahtaUret: (n) => { const t = komboTahtaUret(PLAYERS, n, Math.random, { kulupUlke: kulupUlke() }); return t ? t.kulupler : null; },
    oyuncuBul: (metin) => findMatchedPlayer(metin, PLAYERS),
    simdi: () => Date.now(),
  }), []);
}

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
export default function KomboScreen({ boy = KOMBO_BOY, onExit, onExitSilent }) {
  const n = [5, 6].includes(Number(boy)) ? Number(boy) : KOMBO_BOY;
  const baglam = useBaglam();
  const isle = useCallback((d, a, k) => aksiyonuIsle(d, a, k, baglam), [baglam]);
  const ilk = useMemo(() => baslangicDurumu(n, { tek: true }), [n]);
  const oda = useYerelOda(ilk, isle);
  const [rekor, setRekor] = useState(0);
  useEffect(() => { AsyncStorage.getItem(REKOR(n)).then((v) => setRekor(Number(v) || 0)).catch(() => {}); }, [n]);
  return <KomboOyun {...oda} isle={isle} benKimim={1} tek n={n} rekor={rekor} setRekor={setRekor} onExit={onExit} onExitSilent={onExitSilent} />;
}

// ---------------------------------------------------------------- online
export function OnlineKombo({ room, onExit }) {
  const n = komboBoyModdan(room && room.gameMode);
  const baglam = useBaglam();
  const isle = useMemo(() => rovansli((d, a, k) => aksiyonuIsle(d, a, k, baglam)), [baglam]);
  const ilk = useMemo(() => baslangicDurumu(n), [n]);
  const oda = useOnlineRoom({ kanalAdi: `kombo-${room.id}`, benKimim: room.playerNumber, baslangicDurumu: ilk, aksiyonIsle: isle, bot: room.bot || null, kurallar: odaKurallari(room) });
  return <KomboOyun {...oda} isle={isle} benKimim={room.playerNumber} room={room} n={n} onExit={onExit} />;
}

// ---------------------------------------------------------------- ortak oyun
function KomboOyun({ durum, hostMuyum, rakipVar, senkronBekliyor, gonder, guncelle, isle, benKimim, tek = false, room = null, n, rekor = 0, setRekor, onExit, onExitSilent }) {
  const rakipNo = benKimim === 1 ? 2 : 1;
  const { width } = useWindowDimensions();
  const playCorrect = useCorrectSound();
  const playWrong = useWrongSound();
  const [girdi, setGirdi] = useState("");
  const [secili, setSecili] = useState([]);          // isteğe bağlı: seçilen kareler
  const [vurgu, setVurgu] = useState(null);          // son combo kareleri (çizgi)
  const [uyari, setUyari] = useState(null);
  const [bitirOnay, setBitirOnay] = useState(false);
  const [yeniRekor, setYeniRekor] = useState(false);
  const [simdi, setSimdi] = useState(Date.now());
  const farkRef = useRef(0);
  const suggestIndex = useMemo(() => buildSuggestIndex(PLAYERS), []);
  const oneriler = useMemo(() => (girdi.trim().length < 2 ? [] : suggestPlayers(suggestIndex, girdi, 4)), [suggestIndex, girdi]);
  useEffect(() => { const t = setTimeout(() => hizliEslesmeHazirla(PLAYERS), 500); return () => clearTimeout(t); }, []);

  const faz = durum && durum.faz;
  const macNo = durum && durum.macNo;
  const ben = durum && durum.oyuncular[pk(benKimim)];
  const rakip = durum && durum.oyuncular[pk(rakipNo)];

  useEffect(() => {
    if (!durum || !durum.hostSaat) return;
    farkRef.current = hostMuyum ? 0 : Date.now() - durum.hostSaat;
  }, [durum && durum.hostSaat, hostMuyum]);

  useEffect(() => {
    if (faz !== "oyun") return;
    const t = setInterval(() => setSimdi(Date.now()), 250);
    return () => clearInterval(t);
  }, [faz]);
  const benKalan = faz === "oyun" ? kalanSn(durum, benKimim, simdi - farkRef.current) : 0;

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

  useEffect(() => { setGirdi(""); setSecili([]); setVurgu(null); setUyari(null); setBitirOnay(false); setYeniRekor(false); }, [macNo]);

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
      Haptics.impactAsync(o.kareler.length >= 4 ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      setVurgu(o.kareler);
      setSecili([]);
      setUyari({ tur: "iyi", metin: _t("✓ {0} · {1}'lü combo +{2}", [o.ad, o.kareler.length, o.puan]) + "\n" + o.kareler.map((i) => kisaKulup(t[i])).join(" · ") });
    } else if (o.tip === "yanlis") {
      playWrong();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setUyari({ tur: "kotu", metin: o.secili
        ? _t("{0} seçtiğin karelerin hepsinde oynamamış · −{1} sn", [o.ad, YANLIS_CEZA_SN])
        : _t("{0} düz bir çizgide yan yana iki kulüpte oynamamış · −{1} sn", [o.ad, YANLIS_CEZA_SN]) });
    } else if (o.tip === "bilinmeyen") {
      setUyari({ tur: "bilgi", metin: _t("\"{0}\" diye bir futbolcu bulamadım", [o.metin]) });
    } else if (o.tip === "tekrar") {
      setUyari({ tur: "bilgi", metin: _t("{0} bu maçta zaten kullanıldı", [o.ad]) });
    } else if (o.tip === "secimYok") {
      setUyari({ tur: "bilgi", metin: _t("Önce combo yapacağın kareleri seç (en az 2, yan yana)") });
    } else if (o.tip === "duzDegil") {
      setUyari({ tur: "bilgi", metin: _t("Seçtiğin kareler düz bir çizgide yan yana değil") });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [durum && durum.sonOlay]);

  // Maç sonu (maç başına bir kez)
  const islenenRef = useRef(0);
  useEffect(() => {
    if (faz !== "macSonu" || !macNo || islenenRef.current === macNo) return;
    islenenRef.current = macNo;
    if (tek) {
      recordRound("kombo", ben.puan > 0);
      addXP(Math.min(150, 2 * ben.puan + ben.dogru));
      if (ben.puan > rekor) { setYeniRekor(true); setRekor && setRekor(ben.puan); AsyncStorage.setItem(REKOR(n), String(ben.puan)).catch(() => {}); }
    } else {
      const s2 = sonuc(durum, benKimim);
      if (s2 !== "berabere") { recordRound("onlineKombo", s2 === "sen"); addXP(s2 === "sen" ? XP_MAC_GALIBIYETI : XP_MAC_MAGLUBIYETI); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [faz, macNo]);

  const oynuyor = faz === "oyun" && ben && !ben.bitti && benKalan > 0;
  const kullanim = useMemo(() => {
    const m = new Map();
    for (const k of (ben && ben.kombolar) || []) for (const i of k.kareler) m.set(i, (m.get(i) || 0) + 1);
    return m;
  }, [ben && ben.kombolar]);

  function kareDokun(i) {
    if (!oynuyor) return;
    setSecili((sc) => (sc.includes(i) ? sc.filter((x) => x !== i) : [...sc, i]));
    setUyari((u) => (u && u.tur === "bilgi" ? null : u));
  }

  function cevapGonder(ad) {
    const metin = String(ad ?? girdi).trim();
    if (!metin || !oynuyor) return;
    if (secili.length < 2) { setUyari({ tur: "bilgi", metin: _t("Önce combo yapacağın kareleri seç (en az 2, yan yana)") }); return; }
    if (!duzParcaMi(n, secili)) { setUyari({ tur: "bilgi", metin: _t("Seçtiğin kareler düz bir çizgide yan yana değil") }); return; }
    setGirdi("");
    gonder({ tip: "kombo", metin, kareler: secili });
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
  const seciliDuz = secili.length >= 2 ? duzParcaMi(n, secili) : null;
  const ayrildi = room ? <RakipAyrildi oda={room} benKimim={benKimim} rakipVar={rakipVar} aktif={faz === "oyun"} macNo={macSirasi(durum)} onExit={onExit} /> : null;
  const cizilecek = bitti ? enIyiKombo(ben) : vurgu;

  return (
    <GameBackground style={s.kap}>
      {ayrildi}
      <KlavyeAlani style={{ flex: 1 }}>
        <KlavyeScroll contentContainerStyle={{ paddingBottom: SPACING.xl }} keyboardShouldPersistTaps="handled">
          <OyunUstCubugu
            baslik={_t("Combo")}
            alt={tek ? _t("Antrenman · {0}×{0}", [n]) : _t("Online · {0}×{0}", [n])}
            onCikis={bitti ? (onExitSilent || onExit) : onExit}
            sag={null}
          />

          <View style={s.serit}>
            <View style={[s.kutu, { borderColor: COLORS.accent }]}>
              <Text style={s.kutuEtiket}>{_t("SEN")}</Text>
              <Text style={[s.kutuSayi, { color: COLORS.accent }]}>{ben.puan}</Text>
              <Text style={s.kutuAlt}>{_t("puan · en uzun {0}", [enUzun(ben)])}</Text>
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
                <Text style={[s.kutuSayi, { color: COLORS.cta }]}>{Math.max(rekor, bitti ? ben.puan : 0)}</Text>
                <Text style={s.kutuAlt}>{_t("puan")}</Text>
              </View>
            ) : (
              <View style={[s.kutu, { borderColor: COLORS.cta }]}>
                <Text style={s.kutuEtiket}>{_t("RAKİP")}</Text>
                <Text style={[s.kutuSayi, { color: COLORS.cta }]}>{rakip.puan}</Text>
                <Text style={s.kutuAlt}>{rakip.bitti ? _t("bitirdi ✓") : !rakipVar ? _t("bağlı değil") : _t("puan")}</Text>
              </View>
            )}
          </View>
          {!bitti ? <TimerBar current={Math.ceil(benKalan)} total={durum.sureSn} gerilim={false} /> : null}

          {/* Tahta */}
          <View style={[s.tahta, { width: W, height: W }]}>
            {durum.tahta.map((c, i) => {
              const sec = secili.includes(i);
              const son = cizilecek && cizilecek.includes(i);
              const adet = kullanim.get(i) || 0;
              return (
                <SoundPressable
                  key={i}
                  onPress={() => kareDokun(i)}
                  disabled={!oynuyor}
                  accessibilityLabel={c}
                  style={[s.hucre, { width: hucre, height: hucre, left: (i % n) * hucre, top: Math.floor(i / n) * hucre }]}
                >
                  <View style={[s.hucreIc, adet > 0 && s.hucreKullanildi, son && s.hucreSon, sec && s.hucreSecili]}>
                    <TeamBadge name={c} size={Math.round(hucre * (n >= 6 ? 0.42 : 0.46))} />
                    <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[s.kulupAd, { fontSize: n >= 6 ? 8.5 : 9.5 }]}>{kisaKulup(c)}</Text>
                    {adet > 0 ? <View style={s.sira}><Text style={s.siraYazi}>{adet}</Text></View> : null}
                  </View>
                </SoundPressable>
              );
            })}
            <Svg width={W} height={W} style={StyleSheet.absoluteFill} pointerEvents="none">
              {cizilecek && cizilecek.length >= 2 ? (() => {
                const a = merkez(cizilecek[0]), b = merkez(cizilecek[cizilecek.length - 1]);
                return <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={COLORS.accent} strokeWidth={Math.max(5, hucre * 0.12)} strokeLinecap="round" opacity={0.55} />;
              })() : null}
            </Svg>
          </View>

          {!bitti ? (
            <View style={s.panel}>
              <Text style={s.yonerge}>
                {!oynuyor ? (ben.bitti ? _t("Bitirdin — rakip bekleniyor…") : _t("Süren doldu — rakip bekleniyor…"))
                  : secili.length === 0 ? _t("Düz bir çizgide yan yana kareleri seç (en az 2), sonra hepsinde oynamış futbolcuyu yaz")
                  : secili.length === 1 ? _t("Yanındaki bir kareyi daha seç")
                  : secili.length >= 2 ? (seciliDuz
                    ? _t("Seçtiğin {0} karenin hepsinde oynamış futbolcu · {1} puan", [secili.length, komboPuani(secili.length)])
                    : _t("Seçtiğin kareler düz bir çizgide yan yana olmalı"))
                  : ""}
              </Text>
              {oynuyor ? (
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
              {uyari ? <Text style={[s.uyari, uyari.tur === "iyi" && { color: COLORS.accent }, uyari.tur === "kotu" && { color: "#FF8A8A" }]} numberOfLines={3}>{uyari.metin}</Text> : null}
              {oynuyor ? (
                <View style={s.dugmeler}>
                  {secili.length ? (
                    <SoundPressable style={s.kucukDugme} onPress={() => setSecili([])}>
                      <Ionicons name="close" size={15} color={COLORS.text} />
                      <Text style={s.kucukYazi}>{_t("Seçimi kaldır")}</Text>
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
              {ben.kombolar.length ? <KomboListesi kombolar={ben.kombolar} tahta={durum.tahta} kisa /> : null}
            </View>
          ) : (
            <>
              <KomboOzeti baslik={tek ? _t("COMBOLARIN") : _t("SENİN COMBOLARIN")} renk={COLORS.accent} tahta={durum.tahta} o={ben} />
              {!tek ? <KomboOzeti baslik={_t("RAKİBİN COMBOLARI")} renk={COLORS.cta} tahta={durum.tahta} o={rakip} /> : null}
              {tek ? (
                <MacSonuKarti
                  modAdi={_t("Combo {0}×{0}", [n])}
                  modeId="kombo"
                  solo={{
                    puan: ben.puan,
                    rekor,
                    yeniRekor,
                    baslik: yeniRekor ? _t("YENİ REKOR!") : _t("SÜRE BİTTİ"),
                    etiket: _t("PUAN · rekor"),
                    satirlar: [[_t("Combo"), String(ben.kombolar.length)], [_t("En uzun"), String(enUzun(ben))], [_t("Yanlış"), String(ben.yanlis)]],
                  }}
                  kazanilanXp={Math.min(150, 2 * ben.puan + ben.dogru)}
                  rovansEtiketi={_t("TEKRAR")}
                  onRovans={() => { guncelle(() => baslangicDurumu(n, { macNo: durum.macNo, tek: true })); }}
                  onMenu={onExitSilent || onExit}
                />
              ) : (
                <OnlineMacSonu
                  oda={room}
                  modAdi={_t("Online Combo")}
                  durum={durum}
                  benKimim={benKimim}
                  rakipVar={rakipVar}
                  gonder={gonder}
                  onExit={onExit}
                  kazanan={sonuc(durum, benKimim)}
                  skorSen={ben.puan}
                  skorRakip={rakip.puan}
                  skorEtiketi={_t("puan")}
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

function enIyiKombo(o) {
  let e = null;
  for (const k of (o && o.kombolar) || []) if (!e || k.kareler.length > e.length) e = k.kareler;
  return e;
}

function KomboListesi({ kombolar, tahta, kisa = false }) {
  const liste = kisa ? kombolar.slice(-4).reverse() : [...kombolar].sort((a, b) => b.puan - a.puan);
  return (
    <View style={s.liste}>
      {liste.map((k, i) => (
        <View key={`${k.ad}-${i}`} style={s.listeSatir}>
          <Text style={s.listePuan}>+{k.puan}</Text>
          <View style={{ flex: 1 }}>
            <Text style={s.listeAd} numberOfLines={1}>{k.ad}</Text>
            <Text style={s.listeKulup} numberOfLines={1}>{k.kareler.map((h) => kisaKulup(tahta[h])).join(" · ")}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function KomboOzeti({ baslik, renk, tahta, o }) {
  return (
    <View style={[s.ozet, { borderColor: renk }]}>
      <Text style={[s.ozetBaslik, { color: renk }]}>{baslik} · {o.puan} {_t("puan")}</Text>
      {!o.kombolar.length ? <Text style={s.ozetBos}>{_t("Hiç combo yok")}</Text> : <KomboListesi kombolar={o.kombolar} tahta={tahta} />}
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
  hucreKullanildi: { backgroundColor: saydam(COLORS.accent, 0.08) },
  hucreSon: { backgroundColor: saydam(COLORS.accent, 0.2), borderColor: COLORS.accent, borderWidth: 1.5 },
  hucreSecili: { borderColor: COLORS.cta, borderWidth: 2.5, backgroundColor: saydam(COLORS.cta, 0.18) },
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
  kucukYazi: { fontSize: 13, fontWeight: "800", color: COLORS.text },

  liste: { marginTop: SPACING.sm, gap: 6 },
  listeSatir: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  listePuan: { minWidth: 34, fontSize: 15, fontWeight: "900", color: COLORS.accent, textAlign: "right" },
  listeAd: { fontSize: 14, fontWeight: "800", color: COLORS.text },
  listeKulup: { fontSize: 12, fontWeight: "600", color: COLORS.textMuted },

  ozet: { marginTop: SPACING.md, padding: SPACING.md, borderRadius: RADIUS.md, backgroundColor: COLORS.card, borderWidth: 1.5 },
  ozetBaslik: { fontSize: 12, fontWeight: "900", letterSpacing: 1, marginBottom: 6 },
  ozetBos: { ...TYPE.caption },
});
