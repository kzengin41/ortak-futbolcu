import { _t } from "../lib/dil";
import React, { useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import SoundPressable from "./SoundPressable";
import { ZorlukSecici, SureSecici, SecimCipleri, KurulumBolum } from "./ModKurulum";
import { useAppSettings } from "../lib/SettingsContext";
import {
  MOD_TANIMLARI, modVarsayilani, zorlukEtiketi, GALIBIYET_SECENEKLERI, YONTEM_SECENEKLERI,
} from "../lib/modAyarlari";
import { COLORS, RADIUS, SPACING, TYPE, MODE_COLORS } from "../lib/theme";

// ============================================================================
// AYARLAR > MOD VARSAYILANLARI — 27 Eylül 2026
// Kerem: "zorluk seviyesi her bir mod için ayarlardan ayarlansın ... default
// ayarlarda belirlensin ama modu oynayacakken de sorsun. süre kısıtı da aynı."
// Burada seçilen değerler modun kurulum ekranına HAZIR gelir; kurulumda
// değiştirilebilir (ve oradan da "varsayılan yap" denebilir).
// Seçenekler ve sınırlar lib/modAyarlari.js'teki tek tablodan okunuyor.
// ============================================================================
export default function ModVarsayilanlariPaneli() {
  const { settings, setSetting } = useAppSettings();
  const [acik, setAcik] = useState(null);

  function yaz(modId, alan, deger) {
    const hepsi = { ...(settings.modVarsayilanlari || {}) };
    hepsi[modId] = { ...(hepsi[modId] || {}), [alan]: deger };
    setSetting("modVarsayilanlari", hepsi);
  }

  return (
    <View style={styles.liste}>
      {Object.entries(MOD_TANIMLARI).map(([modId, tanim]) => {
        const v = modVarsayilani(settings, modId);
        const acikMi = acik === modId;
        const renk = (MODE_COLORS[tanim.renk] || {}).main || COLORS.accent;
        const ozet = modAyarOzeti(settings, modId);
        return (
          <View key={modId} style={[styles.kart, acikMi && { borderColor: renk }]}>
            <SoundPressable style={styles.baslikSatir} onPress={() => setAcik(acikMi ? null : modId)}>
              <View style={[styles.renkNokta, { backgroundColor: renk }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.ad}>{tanim.ad}</Text>
                <Text style={styles.ozet} numberOfLines={1}>{ozet}</Text>
              </View>
              <Ionicons name={acikMi ? "chevron-up" : "chevron-down"} size={18} color={COLORS.textMuted} />
            </SoundPressable>
            {acikMi ? (
              <View style={styles.icerik}>
                <ModVarsayilanFormu modId={modId} />
                <Text style={styles.not}>
                  {zorlukEtiketi(v.zorluk)}{" "}{_t(
                    "seviyede başlar. Oynamadan önce kurulum ekranında yine değiştirebilirsin."
                  )}</Text>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

// Paket 49 — başlat penceresindeki "MAÇ AYARLARI" da aynı formu kullanıyor
// (Kerem: "bu ayar işi offline'da da böyle kolay olmalı").
export function modAyarOzeti(settings, modId) {
  const tanim = MOD_TANIMLARI[modId];
  if (!tanim) return "";
  const v = modVarsayilani(settings, modId);
  return [
    _t("Zorluk {0}/10", [v.zorluk]),
    tanim.sure ? (v.sure == null ? _t("Süresiz") : _t("{0} sn", [v.sure])) : null,
    tanim.galibiyet != null ? (v.galibiyet === 0 ? _t("Sınırsız") : _t("{0} galibiyet", [v.galibiyet])) : null,
    tanim.yontem ? (v.yontem === "voice" ? _t("Mikrofon") : _t("Klavye")) : null,
    ...(tanim.ekler || []).map((e) => (e.ozet ? e.ozet(ekDegeri(settings, modId, e)) : null)),
  ].filter(Boolean).join(" · ");
}

export function ModVarsayilanFormu({ modId }) {
  const { settings, setSetting } = useAppSettings();
  const tanim = MOD_TANIMLARI[modId];
  if (!tanim) return null;
  const v = modVarsayilani(settings, modId);
  function yaz(alan, deger) {
    const hepsi = { ...(settings.modVarsayilanlari || {}) };
    hepsi[modId] = { ...(hepsi[modId] || {}), [alan]: deger };
    setSetting("modVarsayilanlari", hepsi);
  }
  return (
    <>
                <KurulumBolum baslik={_t("ZORLUK")}>
                  <ZorlukSecici
                    deger={v.zorluk}
                    onDegis={(z) => yaz("zorluk", z)}
                    aciklama={() => tanim.zorlukNe}
                  />
                </KurulumBolum>
                {tanim.sure ? (
                  <KurulumBolum baslik={tanim.sure.etiket}>
                    <SureSecici
                      key={modId + "-sure"}
                      secenekler={tanim.sure.secenekler}
                      deger={v.sure}
                      onDegis={(d) => yaz("sure", d)}
                      asgari={tanim.sure.asgari}
                      azami={tanim.sure.azami}
                      suresizVar={!!tanim.sure.suresizVar}
                      aciklama={tanim.sure.aciklama}
                    />
                  </KurulumBolum>
                ) : null}
                {tanim.galibiyet != null ? (
                  <KurulumBolum baslik={_t("GALİBİYET SINIRI")}>
                    <SecimCipleri
                      secenekler={GALIBIYET_SECENEKLERI}
                      secili={v.galibiyet}
                      onSec={(g) => yaz("galibiyet", g)}
                    />
                  </KurulumBolum>
                ) : null}
                {tanim.yontem ? (
                  <KurulumBolum baslik={_t("CEVAP YÖNTEMİ")}>
                    <SecimCipleri
                      secenekler={YONTEM_SECENEKLERI}
                      secili={v.yontem}
                      onSec={(y) => yaz("yontem", y)}
                    />
                  </KurulumBolum>
                ) : null}
                {(tanim.ekler || []).map((e) => (
                  <KurulumBolum key={e.alan} baslik={e.etiket} not={e.aciklama}>
                    <SecimCipleri
                      secenekler={e.secenekler}
                      secili={ekDegeri(settings, modId, e)}
                      onSec={(d) => yaz(e.alan, d)}
                    />
                  </KurulumBolum>
                ))}
    </>
  );
}

// Paket 24 — moda özel ek ayarın kayıtlı değeri (yoksa tablodaki varsayılan).
function ekDegeri(settings, modId, ek) {
  const k = (settings && settings.modVarsayilanlari && settings.modVarsayilanlari[modId]) || {};
  const v = k[ek.alan] !== undefined ? k[ek.alan] : ek.varsayilan;
  return ek.coz ? ek.coz(v) : v;   // Paket 42: eski kayıt biçimleri (ör. çalma true/false)
}

const styles = StyleSheet.create({
  liste: { gap: SPACING.sm, marginBottom: 26 },
  kart: {
    backgroundColor: COLORS.card, borderColor: COLORS.cardBorder, borderWidth: 1,
    borderRadius: RADIUS.md, overflow: "hidden",
  },
  baslikSatir: { flexDirection: "row", alignItems: "center", gap: SPACING.md, padding: SPACING.md, minHeight: 56 },
  renkNokta: { width: 10, height: 10, borderRadius: 5 },
  ad: { ...TYPE.body, fontWeight: "800" },
  ozet: { ...TYPE.caption, marginTop: 2 },
  icerik: { paddingHorizontal: SPACING.md, paddingBottom: SPACING.md },
  not: { ...TYPE.caption, color: COLORS.textMuted, marginTop: SPACING.md },
});
