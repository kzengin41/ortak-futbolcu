// ============================================================================
// WEB UYUMU — Paket 52 (22 Aralık 2026)
// Kerem: "web versiyonunu canlıya nasıl alabiliriz" → "olur".
// Aynı uygulama `npx expo export -p web` ile tarayıcıya da derleniyor. Telefona
// özel birkaç davranışın web karşılığı burada (index.js en başta yükler):
//   • Paylaş: masaüstü tarayıcıların çoğunda navigator.share yok; react-native-web
//     Share.share o zaman hata veriyordu → metin panoya kopyalanır, kısa bir
//     uyarı çıkar.
// Telefonda (iOS/Android) bu dosya hiçbir şey yapmaz.
// ============================================================================
import { Platform, Share } from "react-native";

export const WEB = Platform.OS === "web";

if (WEB && typeof window !== "undefined") {
  const orijinal = Share.share ? Share.share.bind(Share) : null;
  Share.share = async (icerik = {}, secenek) => {
    const metin = [icerik.message, icerik.url].filter(Boolean).join("\n");
    if (typeof navigator !== "undefined" && navigator.share && orijinal) {
      try { return await orijinal(icerik, secenek); } catch (e) {
        if (e && e.name === "AbortError") return { action: "dismissedAction" };
      }
    }
    try {
      await navigator.clipboard.writeText(metin);
      window.alert("Panoya kopyalandı — istediğin yere yapıştırabilirsin.");
      return { action: "sharedAction" };
    } catch (e) {
      window.prompt("Kopyala:", metin);
      return { action: "sharedAction" };
    }
  };
}
