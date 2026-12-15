import { _t } from "../lib/dil";
import { odaKurallari } from "../lib/onlineKurallar";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View, Text, TextInput, StyleSheet, ScrollView,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import GameBackground from "../components/GameBackground";
import { KlavyeAlani } from "../components/Klavye";
import SoundPressable from "../components/SoundPressable";
import BilemedimDugmesi from "../components/BilemedimDugmesi";
import { yazmaOldu } from "../lib/yazmaKilidi";
import MikrofonDugmesi from "../components/MikrofonDugmesi";
import AnswerFeedback from "../components/AnswerFeedback";
import PlayerPhoto from "../components/PlayerPhoto";
import { COLORS, RADIUS, SPACING, TYPE, SHADOW, MODE_COLORS } from "../lib/theme";
import { rakipMetniYaz } from "../lib/guvenlik";
import { PLAYERS } from "../lib/players";
import { buildSuggestIndex, suggestPlayers } from "../lib/gameEngine";
import { calculatePlayerPopularity } from "../lib/clubWeights";
import { useCorrectSound, useWrongSound } from "../lib/useGameSounds";
import { unlockPlayer } from "../lib/pokedex";
import { recordRound } from "../lib/stats";
import { addXP, XP_MAC_GALIBIYETI, XP_MAC_MAGLUBIYETI } from "../lib/profile";
import { useOnlineRoom, rovansli, macSirasi } from "../lib/onlineRoom";
import OnlineMacSonu from "../components/OnlineMacSonu";
import RakipAyrildi from "../components/RakipAyrildi";
import {
  baslangicDurumu, aksiyonuIsle, kurHarfHaritasi, ALFABE,
  HEDEF_PUAN, TUR_ARASI_MS, HARF_GOSTERIM_MS, YARIS_SURESI_MS, yarisSuresiMs, hedefPuan,
} from "../lib/onlineLetter";
import TimerBar from "../components/TimerBar";

// ============================================================================
// ONLINE — İLK HARFTEN BUL (12 Eylül 2026'da yeniden yazıldı)
//
// Eski hali çalışıyordu ama üç ciddi kusuru vardı (ayrıntı lib/onlineLetter.js
// başlığında): tek harfle sömürülebilen cevap kontrolü, bayat closure yüzünden
// bazen hiç başlamayan oyun ve "aynı futbolcu iki kez kabul edilmez" sözünün
// hiç uygulanmaması. Ayrıca renkleri elle yazılmıştı, projenin tema
// katmanına (lib/theme) hiç bağlı değildi.
//
// İki çeşidi aynı ekran karşılıyor:
//   gameMode "letter"  -> harfleri host rastgele belirler
//   gameMode "letter2" -> oyuncular sırayla birer harf seçer
// ============================================================================

const VURGU = MODE_COLORS.letters;
// 7 harflik eşik BİLEREK yüksek — bkz. LetterCpuScreen'deki uzun not
// (Kerem: "bilerek harf sınırını 7 yapmıştık"). Düşük eşikte öneri listesi
// cevabı ele veriyor; bu modda amaç harfe uyan ismi BULMAK.
const ONERI_ESIGI = 7;

export default function OnlineLetterScreen({ room, onExit }) {
  const benKimim = room.playerNumber;
  const cesit = room.gameMode === "letter" ? "letter" : "letter2";
  const playCorrect = useCorrectSound();
  const playWrong = useWrongSound();

  // Harf haritası popülerliğe göre sıralı bir alt kümeden kuruluyor: hem
  // "kim bu" dedirtmeyen isimler geliyor, hem de harita küçük kalıyor.
  const harita = useMemo(() => {
    const veri = [...PLAYERS]
      .sort((a, b) => calculatePlayerPopularity(b) - calculatePlayerPopularity(a))
      .slice(0, 8000);
    return kurHarfHaritasi(veri);
  }, []);
  // Paket 42: cevap kontrolü TAM veri setinden (popüler 8.000'de olmayan doğru
  // isim reddediliyordu). Popüler harita yalnız harf çiftinin uygunluğu için.
  const tamHarita = useMemo(() => kurHarfHaritasi(PLAYERS), []);
  const baglamRef = useRef({ harita, tamHarita });
  useEffect(() => { baglamRef.current = { harita, tamHarita }; }, [harita, tamHarita]);

  const aksiyonIsle = useCallback(
    // 5 Ekim 2026 — rövanş iki taraftan tek dokunuş (lib/onlineRoom.js rovansli)
    rovansli((durum, aksiyon, kimden) => aksiyonuIsle(durum, aksiyon, kimden, baglamRef.current)),
    []
  );

  const ilkDurum = useMemo(() => baslangicDurumu(cesit, 1), [cesit]);
  const { durum, hostMuyum, rakipVar, senkronBekliyor, gonder, guncelle } = useOnlineRoom({
    kanalAdi: `letter-${room.id}`,
    benKimim,
    baslangicDurumu: ilkDurum,
    aksiyonIsle,
    kurallar: odaKurallari(room),
  });

  const [girdi, setGirdi] = useState("");
  const [geriBildirim, setGeriBildirim] = useState(null);
  // Paket 42: öneri (tahmin) şeridi yok — cevabı ele veriyordu.
  const [simdi, setSimdi] = useState(Date.now());

  const faz = durum?.faz;
  // Paket 23 — dereceli maçta rakip düşerse geri sayım; dönmezse galibiyet.
  const ayrildi = <RakipAyrildi oda={room} benKimim={benKimim} rakipVar={rakipVar} aktif={!!faz && !["hazirlik", "macSonu", "hata"].includes(faz)} macNo={macSirasi(durum)} onExit={onExit} />;
  const benSecenim = durum?.secen === benKimim;

  // --- Host: "letter" çeşidinde rakip gelince harfleri at ------------------
  useEffect(() => {
    if (!hostMuyum || faz !== "hazirlik" || !rakipVar) return;
    gonder({ tip: "rastgeleHarfler" });
  }, [hostMuyum, faz, rakipVar, gonder]);

  // --- Host: harfleri kısa süre göster, sonra yarışı başlat ---------------
  useEffect(() => {
    if (!hostMuyum || faz !== "harfler") return;
    const t = setTimeout(
      () => guncelle((d) => aksiyonuIsle(d, { tip: "yarisBasla" }, 1, baglamRef.current)),
      HARF_GOSTERIM_MS
    );
    return () => clearTimeout(t);
  }, [hostMuyum, faz, durum?.turNo, guncelle]);

  // --- Yarış sayacı (her cihaz yarışın başladığı ana göre) + host süre ------
  const yarisAnRef = useRef({ anahtar: null, t: 0 });
  const yarisAnahtari = faz === "yaris" ? `${durum.turNo}` : null;
  if (yarisAnahtari && yarisAnRef.current.anahtar !== yarisAnahtari) yarisAnRef.current = { anahtar: yarisAnahtari, t: Date.now() };
  useEffect(() => {
    if (faz !== "yaris") return;
    const t = setInterval(() => setSimdi(Date.now()), 250);
    return () => clearInterval(t);
  }, [faz]);
  useEffect(() => {
    if (!hostMuyum || faz !== "yaris") return;
    const kalan = Math.max(0, (durum.cevapBitis || Date.now() + yarisSuresiMs(durum)) - Date.now()) + 50;
    const t = setTimeout(() => guncelle((d) => aksiyonuIsle(d, { tip: "sureDoldu" }, 1, baglamRef.current)), kalan);
    return () => clearTimeout(t);
  }, [hostMuyum, faz, durum?.turNo, durum?.cevapBitis, guncelle]);

  // --- Host: tur sonu -> sıradaki tur --------------------------------------
  useEffect(() => {
    if (!hostMuyum || faz !== "turSonu") return;
    const t = setTimeout(
      () => guncelle((d) => aksiyonuIsle(d, { tip: "sonrakiTur" }, 1, baglamRef.current)),
      TUR_ARASI_MS
    );
    return () => clearTimeout(t);
  }, [hostMuyum, faz, durum?.turNo, guncelle]);

  // --- Ses + istatistik ----------------------------------------------------
  const islenenTurRef = useRef(-1);
  useEffect(() => {
    if (faz !== "turSonu" && faz !== "macSonu") return;
    if (islenenTurRef.current === durum.turNo) return;
    islenenTurRef.current = durum.turNo;
    if (!durum.turKazanani) return;
    const kazandimMi = durum.turKazanani === benKimim;
    if (kazandimMi) playCorrect(); else playWrong();
    // 26 Eylül 2026 (Kerem: "cpu'nun söyledikleri hiçbir modda ansiklopediyi açmasın. kendi söylediklerimiz açsın.")
    // sonCevap.kimden cevabı kimin verdiğini tutuyor — sadece benimse aç.
    if (durum.sonCevap?.ad && durum.sonCevap.kimden === benKimim) unlockPlayer(durum.sonCevap.ad);
    recordRound("onlineLetter", kazandimMi);
  }, [faz, durum?.turNo, durum?.turKazanani, benKimim, playCorrect, playWrong, durum?.sonCevap]);

  const macIslendiRef = useRef(false);
  useEffect(() => {
    if (faz !== "macSonu") { if (durum?.turNo === 1) macIslendiRef.current = false; return; }
    if (macIslendiRef.current) return;
    macIslendiRef.current = true;
    const benim = benKimim === 1 ? durum.skorlar.p1 : durum.skorlar.p2;
    const rkp = benKimim === 1 ? durum.skorlar.p2 : durum.skorlar.p1;
    addXP(benim > rkp ? XP_MAC_GALIBIYETI : XP_MAC_MAGLUBIYETI);
  }, [faz, benKimim, durum?.skorlar, durum?.turNo]);

  useEffect(() => { setGirdi(""); setGeriBildirim(null); }, [durum?.turNo]);

  // Yanlış / tekrar eden cevap uyarısı
  useEffect(() => {
    const c = durum?.sonCevap;
    if (!c || c.dogru) return;
    if (c.pes) {
      if (c.kimden !== benKimim) setGeriBildirim({ correct: false, message: _t("Rakip bilemedim dedi — kalan süre senin") });
      return;
    }
    const benMi = c.kimden === benKimim;
    setGeriBildirim({
      correct: false,
      message: c.tekrar
        ? _t("{0} bu maçta zaten söylendi", [c.ad])
        : benMi
        ? _t("Bu isim harflere uymuyor")
        : _t("Rakip bilemedi: {0}", [rakipMetniYaz(c.metin)]),
    });
  }, [durum?.sonCevap, benKimim]);

  // Seçim reddedildi (aynı ikili ya da yeterli cevabı olmayan ikili)
  const reddedildi = durum?.secimReddedildi || 0;
  useEffect(() => {
    if (!reddedildi || !benSecenim) return;
    setGeriBildirim({ correct: false, message: _t("Bu harf ikilisi olmaz, başka bir harf seç") });
  }, [reddedildi, benSecenim]);

  const pesEttim = !!durum?.pesler?.includes(benKimim);
  function cevapGonder(ad) {
    const temiz = String(ad ?? girdi).trim();
    if (!temiz || faz !== "yaris" || pesEttim) return;
    setGirdi("");
    gonder({ tip: "cevap", metin: temiz });
  }

  // ---------------------------------------------------------------- ekranlar
  if (!durum) {
    return (
      <GameBackground style={styles.merkez}>
        {senkronBekliyor && <ActivityIndicator color={VURGU.main} />}
        <Text style={styles.bekleme}>
          {senkronBekliyor
            ? _t("Odaya bağlanılıyor...")
            : _t("Ev sahibine ulaşılamadı. Bağlantını kontrol edip tekrar dene.")}
        </Text>
        <SoundPressable onPress={onExit} style={styles.ikincilBtn}>
          <Text style={styles.ikincilBtnText}>{_t("Lobiye dön")}</Text>
        </SoundPressable>
      </GameBackground>
    );
  }

  if (faz === "hazirlik") {
    return (
      <GameBackground style={styles.merkez}>
        <ActivityIndicator color={VURGU.main} />
        <Text style={styles.bekleme}>{rakipVar ? _t("Harfler atanıyor...") : _t("Rakip bekleniyor...")}</Text>
        {room.code ? <Text style={styles.odaKodu}>{room.code}</Text> : null}
        <SoundPressable onPress={onExit} style={styles.ikincilBtn}>
          <Text style={styles.ikincilBtnText}>{_t("Lobiye dön")}</Text>
        </SoundPressable>
      </GameBackground>
    );
  }

  const benimSkor = benKimim === 1 ? durum.skorlar.p1 : durum.skorlar.p2;
  const rakipSkor = benKimim === 1 ? durum.skorlar.p2 : durum.skorlar.p1;
  const kacinciHarf = durum.harfP1 ? 2 : 1;

  return (
    <GameBackground style={styles.kap}>
      {ayrildi}
      <KlavyeAlani style={{ flex: 1 }}>
        <View style={styles.ustSerit}>
          <View style={styles.skorKutu}>
            <Text style={styles.skorEtiket}>{_t("SEN")}</Text>
            <Text style={styles.skorDeger}>{benimSkor}</Text>
          </View>
          <View style={styles.turKutu}>
            <Text style={styles.turEtiket}>{_t("TUR")}{" "}{durum.turNo}</Text>
            <Text style={styles.hedefEtiket}>{hedefPuan(durum)}{" "}{_t("puana ilk ulaşan kazanır")}</Text>
            {!rakipVar && <Text style={styles.kopukEtiket}>{_t("rakip bağlı değil")}</Text>}
          </View>
          <View style={styles.skorKutu}>
            <Text style={styles.skorEtiket}>{_t("RAKİP")}</Text>
            <Text style={styles.skorDeger}>{rakipSkor}</Text>
          </View>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: SPACING.xl }}
          keyboardShouldPersistTaps="handled"
        >
          {/* --- HARF SEÇİMİ (sadece letter2) --- */}
          {faz === "secim" && (
            <View style={{ alignItems: "center" }}>
              {benSecenim ? (
                <>
                  <Text style={styles.buyukBaslik}>
                    {_t("{0}. harfi sen seç", [kacinciHarf])}</Text>
                  <Text style={styles.aciklama}>
                    {durum.harfP1
                      ? _t("İlk harf {0}. İkinciyi sen belirliyorsun.", [durum.harfP1])
                      : _t("İki harf de belirlenince yarış başlayacak.")}
                  </Text>
                  <View style={styles.klavye}>
                    {ALFABE.map((h) => (
                      <SoundPressable
                        key={h}
                        style={styles.harfTus}
                        onPress={() => gonder({ tip: "harfSec", harf: h })}
                      >
                        <Text style={styles.harfTusText}>{h}</Text>
                      </SoundPressable>
                    ))}
                  </View>
                </>
              ) : (
                <>
                  <ActivityIndicator color={VURGU.main} />
                  <Text style={styles.buyukBaslik}>{_t("Rakip harf seçiyor")}</Text>
                  {durum.harfP1 ? (
                    <Text style={styles.aciklama}>{_t("İlk harf:")}{" "}{durum.harfP1}</Text>
                  ) : null}
                </>
              )}
            </View>
          )}

          {/* --- HARFLER / YARIŞ --- */}
          {(faz === "harfler" || faz === "yaris" || faz === "turSonu" || faz === "macSonu") && (
            <View style={styles.harfKart}>
              <View style={styles.harfKutu}>
                <Text style={styles.harfEtiket}>{_t("AD")}</Text>
                <Text style={styles.harfDeger}>{durum.harfP1}</Text>
              </View>
              <Text style={styles.arti}>+</Text>
              <View style={styles.harfKutu}>
                <Text style={styles.harfEtiket}>{_t("SOYAD")}</Text>
                <Text style={styles.harfDeger}>{durum.harfP2}</Text>
              </View>
            </View>
          )}

          {faz === "harfler" && <Text style={styles.aciklama}>{_t("Hazır ol...")}</Text>}
          {faz === "yaris" && (
            <>
              <Text style={styles.aciklama}>{_t("Adı")}{" "}{durum.harfP1}{_t(", soyadı")}{" "}{durum.harfP2}{" "}{_t("ile başlayan bir futbolcu (ya da tersi) — ilk yazan puanı alır")}</Text>
              {(() => {
                const toplam = Math.round(yarisSuresiMs(durum) / 1000);
                const kalan = Math.max(0, toplam - Math.floor((simdi - yarisAnRef.current.t) / 1000));
                return (
                  <>
                    <TimerBar current={kalan} total={toplam} />
                    <Text style={[styles.aciklama, kalan <= 5 && { color: COLORS.danger }]}>{kalan}{" "}{_t("sn")}</Text>
                  </>
                );
              })()}
              {pesEttim ? <Text style={styles.aciklama}>{_t("Bu turdan çekildin — rakip deniyor")}</Text> : null}
            </>
          )}

          {/* --- TUR / MAÇ SONU --- */}
          {(faz === "turSonu" || faz === "macSonu") && (
            <View style={styles.sonucKart}>
              <Text style={styles.sonucBaslik}>
                {durum.turKazanani === benKimim ? _t("Puan senin!") : durum.turKazanani ? _t("Puan rakibin") : _t("Kimse bilemedi")}
              </Text>
              {!durum.turKazanani ? (
                <Text style={styles.aciklama}>{_t("Örnek cevaplar: {0}", [((baglamRef.current.harita.get([durum.harfP1, durum.harfP2].sort().join("-")) || []).slice(0, 3).map((p) => p.name).join(", ")) || "—"])}</Text>
              ) : null}
              {durum.sonCevap?.ad ? (
                <>
                  <View style={{ marginVertical: SPACING.md }}>
                    <PlayerPhoto name={durum.sonCevap.ad} size={88} />
                  </View>
                  <Text style={styles.sonucAd}>{durum.sonCevap.ad}</Text>
                </>
              ) : null}
              {faz === "macSonu" ? null : (
                <Text style={styles.bekleme}>{_t("Sıradaki tur birazdan...")}</Text>
              )}
            </View>
          )}
          {faz === "macSonu" && (
            <OnlineMacSonu
              oda={room}
              modAdi={_t("Online — İlk Harften Bul")}
              durum={durum}
              benKimim={benKimim}
              rakipVar={rakipVar}
              gonder={gonder}
              onExit={onExit}
              skorSen={benimSkor}
              skorRakip={rakipSkor}
              skorEtiketi={_t("puan")}
              kazanan={benimSkor > rakipSkor ? "sen" : benimSkor < rakipSkor ? "rakip" : "berabere"}
            />
          )}
        </ScrollView>

        {faz === "yaris" && !pesEttim && (
          <View style={styles.altAlan}>
            {/* Paket 43 — Bilemedim cevap kutusunun ÜSTÜNDE (klavyeden uzak). */}
            <View style={styles.bilemedimSatir}>
              <BilemedimDugmesi onPress={() => gonder({ tip: "pes" })} />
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
                autoFocus
              />
              <MikrofonDugmesi onMetin={(m) => setGirdi(m)} onGonder={(m) => cevapGonder(m)} />
              <SoundPressable style={styles.gonderBtn} onPress={() => cevapGonder()} accessibilityLabel={_t("Gönder")}>
                <Ionicons name="send" size={18} color={COLORS.accentDark} />
              </SoundPressable>
            </View>
          </View>
        )}

        {geriBildirim && (
          <View style={styles.geriBildirimSarmal} pointerEvents="none">
            <AnswerFeedback
              correct={geriBildirim.correct}
              message={geriBildirim.message}
              onDone={() => setGeriBildirim(null)}
            />
          </View>
        )}

        {faz !== "macSonu" && (
          <SoundPressable onPress={onExit} style={styles.cikisBtn}>
            <Text style={styles.cikisText}>{_t("Odadan çık")}</Text>
          </SoundPressable>
        )}
      </KlavyeAlani>
    </GameBackground>
  );
}

const styles = StyleSheet.create({
  pasBtn: { alignItems: "center", paddingVertical: SPACING.sm },
  pasBtnText: { ...TYPE.caption, textDecorationLine: "underline" },
  kap: { flex: 1, padding: SPACING.lg, paddingTop: SPACING.xxl },
  merkez: { flex: 1, alignItems: "center", justifyContent: "center", padding: SPACING.xl },

  ustSerit: { flexDirection: "row", alignItems: "center", gap: SPACING.sm, marginBottom: SPACING.lg },
  skorKutu: {
    flex: 1, alignItems: "center", backgroundColor: COLORS.card,
    borderColor: COLORS.cardBorder, borderWidth: 1, borderRadius: RADIUS.md, paddingVertical: SPACING.sm,
  },
  skorEtiket: { ...TYPE.caption, fontSize: 12, letterSpacing: 1 },
  skorDeger: { ...TYPE.h1, color: VURGU.main },
  turKutu: { flex: 1.2, alignItems: "center" },
  turEtiket: { ...TYPE.h3, fontSize: 14 },
  hedefEtiket: { ...TYPE.caption, fontSize: 12, textAlign: "center" },
  kopukEtiket: { ...TYPE.caption, fontSize: 12, color: COLORS.danger, marginTop: 2 },

  buyukBaslik: { ...TYPE.h2, marginTop: SPACING.md, textAlign: "center" },
  aciklama: { ...TYPE.caption, textAlign: "center", marginTop: SPACING.xs, marginBottom: SPACING.md },

  klavye: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: SPACING.sm },
  harfTus: {
    backgroundColor: COLORS.card, borderColor: COLORS.cardBorder, borderWidth: 2,
    borderRadius: RADIUS.sm, width: "16%", aspectRatio: 1,
    alignItems: "center", justifyContent: "center",
  },
  harfTusText: { ...TYPE.h3, color: VURGU.main, fontSize: 18 },

  harfKart: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    backgroundColor: COLORS.card, borderColor: COLORS.cardBorder, borderWidth: 1,
    borderRadius: RADIUS.lg, padding: SPACING.lg, marginBottom: SPACING.md,
  },
  harfKutu: { alignItems: "center" },
  harfEtiket: { ...TYPE.caption, fontSize: 12, letterSpacing: 1 },
  harfDeger: { fontSize: 48, fontWeight: "900", color: COLORS.text },
  arti: { ...TYPE.h2, color: VURGU.main, marginHorizontal: SPACING.xl },

  sonucKart: {
    backgroundColor: COLORS.card, borderColor: VURGU.main, borderWidth: 2,
    borderRadius: RADIUS.lg, padding: SPACING.lg, marginTop: SPACING.md, alignItems: "center",
  },
  sonucBaslik: { ...TYPE.h2, textAlign: "center" },
  sonucAd: { ...TYPE.h3, color: VURGU.main, textAlign: "center" },
  macSonuText: { ...TYPE.h1, color: COLORS.cta, marginTop: SPACING.md, textAlign: "center" },

  bilemedimSatir: { flexDirection: "row", justifyContent: "flex-end", marginBottom: 8 },
  altAlan: { paddingTop: SPACING.sm },
  oneriSerit: { marginBottom: SPACING.sm },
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
  gonderBtn: {
    backgroundColor: COLORS.accent, borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md, ...SHADOW.card,
  },

  geriBildirimSarmal: { position: "absolute", left: 0, right: 0, top: "38%", alignItems: "center" },

  anaBtn: {
    backgroundColor: COLORS.accent, borderRadius: RADIUS.md, paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md, marginTop: SPACING.md, ...SHADOW.card,
  },
  anaBtnText: { ...TYPE.button, color: COLORS.accentDark },
  ikincilBtn: { marginTop: SPACING.lg, paddingVertical: SPACING.sm, paddingHorizontal: SPACING.lg },
  ikincilBtnText: { ...TYPE.caption, textDecorationLine: "underline" },
  cikisBtn: { alignItems: "center", paddingVertical: SPACING.sm },
  cikisText: { ...TYPE.caption },
  bekleme: { ...TYPE.caption, marginTop: SPACING.md, textAlign: "center" },
  odaKodu: { ...TYPE.h1, color: VURGU.main, marginTop: SPACING.sm, letterSpacing: 4 },
});
