import React, { useEffect, useState } from "react";
import { Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import SoundPressable from "./SoundPressable";
import { COLORS } from "../lib/theme";
import { useOdulluHazir, odulluIzle, teklifGoruldu } from "../lib/reklam";

// Ödüllü reklam teklifi — 26 Aralık 2026. Yalnız reklam yüklüyken görünür (basınca
// "reklam yok" demez). Ödül `etiket`te açıkça yazar; reklam sonuna kadar
// izlenmezse onOdul çağrılmaz, düğme yerinde kalır.
export default function OdulluDugme({ yer, etiket, onOdul, style }) {
  const hazir = useOdulluHazir();
  const [izleniyor, setIzleniyor] = useState(false);
  const gorunur = hazir && !izleniyor;
  useEffect(() => { if (hazir) teklifGoruldu(yer); }, [hazir, yer]);
  if (!gorunur) return null;
  async function izle() {
    setIzleniyor(true);
    try {
      if (await odulluIzle(yer)) onOdul();
    } finally {
      setIzleniyor(false);
    }
  }
  return (
    <SoundPressable style={[s.dugme, style]} onPress={izle} accessibilityLabel={etiket}>
      <Ionicons name="play-circle" size={20} color={COLORS.cta} />
      <Text style={s.yazi} numberOfLines={2}>{etiket}</Text>
    </SoundPressable>
  );
}

const s = StyleSheet.create({
  dugme: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 50, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, borderWidth: 2, borderColor: COLORS.cta, backgroundColor: COLORS.card, alignSelf: "stretch" },
  yazi: { flexShrink: 1, fontSize: 14, fontWeight: "900", color: COLORS.cta, textAlign: "center" },
});
