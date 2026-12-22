import { _t } from "../lib/dil";
import React, { useState } from "react";
import { View, Text, StyleSheet, Linking, Platform } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import SoundPressable from "./SoundPressable";
import { INDIR_URL } from "../lib/paylasim";
import { COLORS, RADIUS, SPACING, saydam } from "../lib/theme";

// Paket 52 — yalnız WEB sürümünde ana sayfanın üstünde: uygulamayı indir
// çağrısı (bildirim, sesli cevap ve daha akıcı oyun telefonda). Kapatılabilir
// (bu oturum için). Telefonda hiç çizilmez.
export default function WebIndirSeridi() {
  const [kapali, setKapali] = useState(false);
  if (Platform.OS !== "web" || kapali) return null;
  return (
    <View style={s.kap}>
      <Ionicons name="phone-portrait-outline" size={20} color={COLORS.accent} />
      <Text style={s.yazi} numberOfLines={2}>{_t("Telefonda daha akıcı: uygulamayı ücretsiz indir")}</Text>
      <SoundPressable style={s.dugme} onPress={() => Linking.openURL(INDIR_URL).catch(() => {})} accessibilityLabel={_t("Uygulamayı indir")}>
        <Text style={s.dugmeYazi}>{_t("İNDİR")}</Text>
      </SoundPressable>
      <SoundPressable onPress={() => setKapali(true)} hitSlop={10} accessibilityLabel={_t("Kapat")}>
        <Ionicons name="close" size={18} color={COLORS.textMuted} />
      </SoundPressable>
    </View>
  );
}

const s = StyleSheet.create({
  kap: {
    flexDirection: "row", alignItems: "center", gap: SPACING.sm, padding: SPACING.sm, paddingLeft: SPACING.md,
    borderRadius: RADIUS.md, borderWidth: 1, borderColor: saydam(COLORS.accent, 0.5), backgroundColor: saydam(COLORS.accent, 0.08),
    marginBottom: SPACING.md,
  },
  yazi: { flex: 1, color: COLORS.text, fontSize: 13, fontWeight: "700" },
  dugme: { backgroundColor: COLORS.accent, borderRadius: 999, paddingVertical: 7, paddingHorizontal: 14 },
  dugmeYazi: { color: COLORS.accentDark, fontWeight: "900", fontSize: 13, letterSpacing: 0.5 },
});
