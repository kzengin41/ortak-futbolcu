import TabletCercevesi from "./components/TabletCercevesi";
import { _t } from "./lib/dil";
import React, { useState, useEffect, useRef } from "react";
import { StatusBar, BackHandler, Platform, Alert, View, Text, Pressable } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { NavigationContainer, CommonActions, useNavigation, useNavigationContainerRef } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
// Çökme raporlama (Sentry) — ekranlardan ÖNCE yüklensin ki açılıştaki hatalar da yakalansın.
import { Sentry, hataRaporla } from "./lib/hataRaporu";

// --- Hafif ekranlar: doğrudan (statik) import edilir, açılışta hemen gerekir. ---
import OynaScreen from "./screens/OynaScreen";
import AltSekmeCubugu from "./components/AltSekmeCubugu";
import AnaSayfaScreen from "./screens/AnaSayfaScreen";
import ProfilimScreen from "./screens/ProfilimScreen";
import HelpScreen from "./screens/HelpScreen";
import OnboardingScreen from "./screens/OnboardingScreen";
import SettingsScreen from "./screens/SettingsScreen";
import StatsScreen from "./screens/StatsScreen";
import AccountScreen from "./screens/AccountScreen";
import OnlineLobbyScreen from "./screens/OnlineLobbyScreen";
import OnlineDuelScreen from "./screens/OnlineDuelScreen";
import OnlineWhoAmIScreen from "./screens/OnlineWhoAmIScreen";
import OnlineDraftScreen from "./screens/OnlineDraftScreen";

// --- Ağır ekranlar: BİLEREK statik import edilmiyor. ---
// Bu ekranlar (ve zincirleme olarak lib/gameEngine.js, lib/clubWeights.js) toplamda
// ~19MB'lık futbolcu/kulüp JSON verisini (players.json 9.6MB, playerBirthPosition.json
// 2.7MB, playerPhotos.json 2.9MB, clubs.js 1.8MB, playerPopularity.json ~1MB, vb.)
// modül yüklenirken belleğe okuyup parse ediyor. Bunlar App.js'in en üstünde normal
// `import` ile bağlanırsa, JS motoru bu ~19MB'ı kullanıcı daha ana menüyü GÖRMEDEN,
// her uygulama açılışında parse eder — açılış (splash) süresini gereksiz uzatır.
// Aşağıdaki Stack.Screen tanımlarında `getComponent={() => require(...)}` kullanılarak
// bu modüller sadece kullanıcı o oyun moduna GERÇEKTEN girdiğinde yüklenir
// (React Navigation'ın resmi "lazy screen" deseni). Ana menü, ayarlar, yardım ve
// online lobi bundan etkilenmez, hep hızlı açılır. Bu yüzden BURADA static import
// YOK — hepsi aşağıda getXRoute() fonksiyonları içinde require() ile çağrılıyor.
// İSTİSNA: Ansiklopedi (PlayerProfileScreen) — bu da aynı ~19MB'lık veriye bağlı ama
// artık kendi sekmesi olduğu için (30 Ağustos 2026 alt menü geçişi) getComponent
// deseniyle bir Tab.Screen içinde tanımlanıyor, aşağıda bkz. getAnsiklopediRoute.
import { useWhistleSound, useBackgroundAmbience, useTapKickSound } from "./lib/useGameSounds";
import { SettingsProvider } from "./lib/SettingsContext";
import ModeGuide, { ModeGuideButton, KurulumButonu, useModeGuide } from "./components/ModeGuide";
import UnlockToast from "./components/UnlockToast";
import { COLORS } from "./lib/theme";
import GameBackground from "./components/GameBackground";

const ONBOARDING_KEY = "ortak-futbolcu-onboarding-done";

// Bu ekranlarda hardware-back basınca onay istemeden direkt ana menüye dönülür.
// Not: 4 sekme (oyna/online/ansiklopedi/profilim) hepsi "ana menü seviyesi" —
// hiçbirinde kaybedilecek bir oyun ilerlemesi yok, o yüzden hepsi burada.
const NO_CONFIRM_ROUTES = new Set(["oyna", "tumModlar", "online", "ansiklopedi", "profilim", "onboarding", "settings", "help", "stats", "account", "sources", "kadro"]);
// Bu isimlerde hardware-back'e basınca (uygulamanın en üst seviyesindeyken)
// varsayılan davranış uygulanır (Android'de genelde uygulamadan çıkış).
const APP_EXIT_ROUTES = new Set(["oyna", "tumModlar", "online", "ansiklopedi", "profilim", "onboarding"]);

const Stack = createNativeStackNavigator();
import { createKaydirmaliSekmeler } from "./components/KaydirmaliSekmeler";
import CanliSesBalonu from "./components/CanliSesBalonu";
import GuncellemeBandi from "./components/GuncellemeBandi";
import { aktifModEkle } from "./lib/gununModu";
// Paket 36 — alt menü artık kaydırmalı şerit (components/KaydirmaliSekmeler.js):
// parmakla kaydırırken komşu sekme yanından görünür (eskiden beyaz boşluk).
const Tab = createKaydirmaliSekmeler();

function goHome(navigation) {
  navigation.dispatch(CommonActions.reset({ index: 0, routes: [{ name: "mainTabs" }] }));
}

// Tek, merkezi çıkış onayı. Ekranın içindeki "✕ Bitir", "Menüye Dön" ya da
// BackButton'dan hangisi çağırırsa çağırsın — hepsi bu fonksiyona bağlanır,
// böylece "bazı butonlar soruyor bazıları sormuyor" tutarsızlığı ortadan kalkar.
function confirmedExit(navigation, mesaj) {
  Alert.alert(
    _t("Çıkış"),
    mesaj || _t("Ana menüye dönmek istediğinize emin misiniz? İlerlemeniz kaybolacak."),
    [
      { text: _t("Hayır"), style: "cancel" },
      { text: _t("Evet"), style: "destructive", onPress: () => goHome(navigation) },
    ]
  );
}

// --- Route sarmalayıcıları: mevcut ekranlar onSelect/onBack/onExit prop'u bekliyor,
// bunları navigation eylemlerine bağlıyoruz. Ekran dosyalarının kendisine dokunmadık.

// 30 Ağustos 2026: Ana menü artık tek bir "home" ekranı değil, 4 sekmeli bir alt
// menü (bottom tab) — Kerem'in isteği: "her şeyi ana sayfaya doldurmak yerine"
// Online ve Ansiklopedi kendi sekmelerine, Profilim (XP/seviye/seri + Ayarlar +
// Nasıl Oynanır) yeni bir sekmeye taşındı. "Oyna" sekmesinde sadece 6 offline
// oyun modu kalıyor.
// 3 Ekim 2026 — "Oyna" sekmesi artık YENİ ANA SAYFA (screens/AnaSayfaScreen.js,
// tasarım kartı 1A). OYNA: Ortak Kulüp, kurulum ekranı atlanır, ilk tur
// vitrindeki gizli kulüp çifti. Eski mod ızgarası "Tüm Modlar" sayfası oldu.
function OynaRoute({ navigation }) {
  return (
    <AnaSayfaScreen
      onPlay={(cift) => navigation.navigate("cpu", { hemenBasla: true, ilkCift: cift || null })}
      onCustomize={() => navigation.navigate("cpu")}
      onAllModes={() => navigation.navigate("tumModlar")}
      onDailyPuzzle={() => navigation.navigate("dailyPuzzle")}
      onGunlukKadro={() => navigation.navigate("gunlukKadro")}
      onGunlukOyun={(id) => navigation.navigate(id)}
    />
  );
}

// 3 Ekim 2026 (Kerem: "tüm modlar altta ayrı bir sayfa olarak da erişilebilsin")
// — artık alt menüde kendi sekmesi; ana sayfadaki buton da bu sekmeye götürür.
function TumModlarRoute({ navigation }) {
  return (
    <OynaScreen
      onSelect={(mode, params) => navigation.navigate(mode, params)}
      onDailyPuzzle={() => navigation.navigate("dailyPuzzle")}
      onGunlukOyun={(id) => navigation.navigate(id)}
      onSekme={(id, params) => navigation.navigate(id, params)}
    />
  );
}

// Günün Bulmacası — 12 Eylül 2026. Ağır veri işini (uygun kulüp ikilisi
// listesi) ilk açılışta yapıyor, bu yüzden diğer oyun ekranları gibi
// getComponent ile TEMBEL yükleniyor: ana ekranın açılışına yük binmiyor.
function getDailyPuzzleRoute() {
  const Screen = require("./screens/DailyPuzzleScreen").default;
  return function DailyPuzzleRoute({ navigation }) {
    return <Screen onExit={() => navigation.goBack()} />;
  };
}

function ProfilimRoute({ navigation }) {
  return (
    <ProfilimScreen
      onSettings={() => navigation.navigate("settings")}
      onHelp={() => navigation.navigate("help")}
      onStats={() => navigation.navigate("stats")}
      onAccount={() => navigation.navigate("account")}
    />
  );
}

// Ansiklopedi de ağır bir ekran (bkz. yukarıdaki not) — sekme içinde bile olsa
// getComponent deseniyle tembel yükleniyor, tab bar'ın kendisi hemen açılır.
function getAnsiklopediRoute() {
  const Screen = require("./screens/PlayerProfileScreen").default;
  return Screen;
}

function OnboardingRoute({ navigation, route }) {
  return (
    <OnboardingScreen
      onDone={() => {
        AsyncStorage.setItem(ONBOARDING_KEY, "1").catch(() => {});
        // Paket 37: Yardım'dan "tekrar izle" ile açıldıysa geldiği yere dön.
        if (route?.params?.tekrar && navigation.canGoBack()) navigation.goBack();
        else goHome(navigation);
      }}
    />
  );
}

function SettingsRoute({ navigation }) {
  return <SettingsScreen onBack={() => navigation.goBack()} />;
}

function HelpRoute({ navigation }) {
  return (
    <HelpScreen
      onBack={() => navigation.goBack()}
      onSources={() => navigation.navigate("sources")}
      onKarsilama={() => navigation.navigate("onboarding", { tekrar: true })}
    />
  );
}

// 12 Eylül 2026 — içerik kaynakları / kaldırma talebi ekranı. Yardım
// ekranının altından açılıyor; gizlilik politikası da buraya işaret ediyor.
function SourcesRoute({ navigation }) {
  const Screen = require("./screens/SourcesScreen").default;
  return <Screen onBack={() => navigation.goBack()} />;
}

function StatsRoute({ navigation }) {
  return <StatsScreen onBack={() => navigation.goBack()} />;
}

function AccountRoute({ navigation }) {
  return <AccountScreen onBack={() => navigation.goBack()} />;
}

// confirm=true (varsayılan): ekran bir oyun turu/ilerleme içerir, çıkışta sorar.
// confirm=false: sadece göz atma/kurulum ekranı, kaybedecek bir şey yok.
// NOT: Screen burada zaten ÇÖZÜLMÜŞ (require edilmiş) bir component olarak gelir —
// gecikmeli yükleme sorumluluğu withExit'te değil, bunu çağıran getComponent'te.
function withExit(Screen, { confirm = true, mod = null, ekstraProps = null, aktif = null } = {}) {
  return function Wrapped({ navigation, route }) {
    const handleExit = () => (confirm ? confirmedExit(navigation) : goHome(navigation));
    // 11 Eylül 2026 — mod rehberi (bkz. components/ModeGuide.js). Merkezî
    // olarak burada: 12 oyun ekranını tek tek değiştirmek yerine tek yer.
    const rehber = useModeGuide(mod);
    // Paket 34 — günün modu 2× XP: hangi moddayız (lib/gununModu.js aktif mod)
    React.useEffect(() => aktifModEkle(aktif || mod), []);
    // 31 Ağustos 2026 (Kerem: "oyun bitti ekranında geri butonuna basınca
    // uyarı çıkıyor. çıkmasına gerek yok ki.") — oyun zaten bittiyse
    // (galibiyet sınırına ulaşıldı, "Tekrar Oyna"/"Menüye Dön" ekranı)
    // kaybedecek ilerleme yok, bu yüzden onaysız çıkış için ayrı bir prop.
    // Normal onExit (confirm'lü) hâlâ oyun İÇİNDEYKEN kullanılmaya devam
    // ediyor.
    return (
      <View style={{ flex: 1 }}>
        {/* 3 Ekim 2026: rota parametreleri de ekrana geçiyor (ana sayfadaki OYNA →
            Ortak Kulüp'e hemenBasla + ilkCift). */}
        <Screen
          onExit={handleExit}
          onExitSilent={() => goHome(navigation)}
          onModaGit={(id, params) => navigation.replace(id, params)}
          {...(ekstraProps || {})}
          {...(route?.params || {})}
        />
        {rehber.varMi && <ModeGuideButton onPress={rehber.ac} />}
        {mod ? <KurulumButonu mod={mod} /> : null}
        {rehber.varMi && (
          <ModeGuide mod={mod} gorunur={rehber.gorunur} onClose={rehber.kapat} />
        )}
      </View>
    );
  };
}

// Paket 26 (12 Ekim 2026, Kerem: "Sunucu modunda oynayanların isimlerini
// yazarken her harfte bir yazım alanından dışarı atıyor") — KÖK NEDEN: React
// Navigation getComponent'i navigator HER çizildiğinde yeniden çağırıyor ve
// withExit(...) her çağrıda YENİ bir bileşen türü üretiyordu. Navigator yeniden
// çizilince (klavye açılınca, bir ayar yazılınca…) ekran baştan kuruluyordu
// (unmount + mount): odak kayboluyor, klavye kapanıyor, ekranın iç durumu
// sıfırlanabiliyordu. tekSefer: bileşen bir kez üretilir, sonra hep aynısı döner.
function tekSefer(uret) {
  let bilesen = null;
  return () => bilesen || (bilesen = uret());
}

// Ağır ekranlar: getComponent içindeki require() ilk navigasyona kadar ÇALIŞMAZ.
// (React Navigation resmi lazy-screen deseni: component yerine getComponent.)
const getLocalRoute = tekSefer(() => withExit(require("./screens/LocalGameScreen").default, { mod: "local" }));
// 4 Ekim 2026 — Ortak Kulüp birleşti: üç rota da aynı ekrana, farklı türle açılıyor
// (Kulüp × Kulüp / Kulüp × Ülke / Takımı sen seç). Eski CpuGame, CountryTeamCpu ve
// DraftGameCpu ekranları artık kullanılmıyor.
const getCpuRoute = tekSefer(() => withExit(require("./screens/OrtakKulupScreen").default, { mod: "cpu", ekstraProps: { tur: "kulup" } }));
const getQuickCpuRoute = tekSefer(() => withExit(require("./screens/QuickGameCpuScreen").default, { mod: "quickCpu" }));
const getDraftCpuRoute = tekSefer(() => withExit(require("./screens/OrtakKulupScreen").default, { mod: "cpu", ekstraProps: { tur: "secim" } }));
const getCountryTeamCpuRoute = tekSefer(() => withExit(require("./screens/OrtakKulupScreen").default, { mod: "cpu", ekstraProps: { tur: "ulke" } }));
const getWhoAmICpuRoute = tekSefer(() => withExit(require("./screens/WhoAmICpuScreen").default, { mod: "whoAmICpu" }));
const getLetterCpuRoute = tekSefer(() => withExit(require("./screens/LetterCpuScreen").default, { mod: "letterCpu" }));
const getFiveClubsRoute = tekSefer(() => withExit(require("./screens/FiveClubsScreen").default, { mod: "fiveClubs" }));
// 12 Eylül 2026 — 5 Kulüp'ün CPU'ya karşı hâli. Aynı ekran, tek fark vsCpu.
const getFiveClubsCpuRoute = tekSefer(() => withExit(require("./screens/FiveClubsScreen").default, { mod: "fiveClubsCpu", ekstraProps: { vsCpu: true } }));
// 12 Eylül 2026 — Futbolcu XOX. Rakip tipi (CPU / 2 kişi) ve zorluk ekranın
// kendi kurulum adımında seçildiği için tek rota yetiyor.
const getXoxRoute = tekSefer(() => withExit(require("./screens/XoxScreen").default, { mod: "xox" }));
// 4 Ekim 2026 — günlük oyunlar (herkese aynı soru, ilerleme kaydediliyor → onaysız çıkış)
// ve İlk Harf'in tek kişilik zinciri (kurulum yok, rehber yok: kurallar ekranda).
const getGunluk5Route = tekSefer(() => withExit(require("./screens/GunlukBesKulupScreen").default, { confirm: false }));
const getGunlukIzgaraRoute = tekSefer(() => withExit(require("./screens/GunlukIzgaraScreen").default, { confirm: false }));
const getHarfZinciriRoute = tekSefer(() => withExit(require("./screens/HarfZinciriScreen").default, { aktif: "letterZincir" }));
// Paket 46 — Hayatta Kal: tek kişilik sonsuz Ortak Kulüp (3 can) + meydan okuma kodu.
// Kurallar giriş ekranında (rehber yok); arkadaş kodu route param `kod` ile de gelebilir.
const getHayattaKalRoute = tekSefer(() => withExit(require("./screens/HayattaKalScreen").default, { aktif: "hayattaKal" }));
// Paket 47 — Uzun Çizgi antrenmanı (tek kişi; route param `boy`: 4 | 5 | 6)
const getUzunCizgiRoute = tekSefer(() => withExit(require("./screens/UzunCizgiScreen").default, { mod: "uzunCizgi" }));
// Paket 50 — Combo antrenmanı (Uzun Çizgi'nin alternatifi; route param `boy`: 5 | 6)
const getKomboRoute = tekSefer(() => withExit(require("./screens/KomboScreen").default, { mod: "kombo" }));
// 4 Ekim 2026 (.28709) — Sunucu modu: 2–6 kişi, tek telefon, sunucu okur.
// 4 Ekim 2026 (.29452/.29833) — Günün Kadrosu (günlük, ilerleme kaydedilir) ve
// Ansiklopedi → Takımlar'dan açılan kadro sayfası.
const getGunlukKadroRoute = tekSefer(() => withExit(require("./screens/GunlukKadroScreen").default, { confirm: false }));
const getKadroRoute = tekSefer(() => require("./screens/KadroScreen").default);
const getSunucuRoute = tekSefer(() => withExit(require("./screens/SunucuScreen").default, { mod: "sunucu" }));
// Paket 13 — Günlük Kim Bu ve Kadro Avı (kart masası; components/KimBuMasa.js)
const getGunlukKimBuRoute = tekSefer(() => withExit(require("./screens/GunlukKimBuScreen").default, { confirm: false, mod: "gunlukKimBu" }));
const getKadroAviRoute = tekSefer(() => withExit(require("./screens/KadroAviScreen").default, { mod: "kadroAvi" }));

// Online sekmesi: doğrudan lobi ekranını gösterir (artık ayrı bir "onlineLobby"
// stack rotası değil, sekmenin kendisi). Bir oda hazır olduğunda ROOT stack'teki
// ilgili maç ekranına navigate ediliyor — nested navigator'dan üst stack'e
// navigate etmek React Navigation'da otomatik olarak yukarı doğru aranır.
function OnlineRoute({ navigation, route }) {
  return (
    <OnlineLobbyScreen
      modIstegi={route?.params}
      onRoomReady={(room) => {
        const target =
          room.gameMode === "whoami" ? "onlineWhoAmI" :
          room.gameMode === "draft" ? "onlineDraft" :
          // Paket 32 — Online Kulüp × Ülke
          room.gameMode === "country" ? "onlineUlke" :
          // Paket 48 — bot maçında Ortak Kulüp (classic) istemci motoruyla oynanır
          (room.bot && room.gameMode === "classic") ? "onlineUlke" :
          // 5 Ekim 2026 (.29379) — Online XOX
          // Paket 37: XOX türleri ("xox-ulke", "xox-basari", "xox-karma") aynı ekran
          (room.gameMode === "xox" || String(room.gameMode || "").startsWith("xox-")) ? "onlineXox" :
          // Paket 16 — Online 5 Kulüp
          room.gameMode === "five" ? "onlineFive" :
          // Paket 47 — Online Uzun Çizgi ("cizgi" 5×5, "cizgi-4", "cizgi-6")
          String(room.gameMode || "").startsWith("cizgi") ? "onlineCizgi" :
          // Paket 50 — Online Combo ("kombo" 5×5, "kombo-6")
          String(room.gameMode || "").startsWith("kombo") ? "onlineKombo" :
          // 12 Eylül 2026: "letter2" burada hiç yoktu — o modu seçen oyuncu
          // varsayılana düşüp TAMAMEN FARKLI bir oyuna (Düello) gidiyordu.
          (room.gameMode === "letter" || room.gameMode === "letter2") ? "onlineLetter" : "onlineDuel";
        navigation.navigate(target, { room });
      }}
      // 5 Ekim 2026 (.29682) — rastgele aramada 30 sn sonra "bu arada CPU'ya karşı oyna"
      onCpu={(mod) => {
        if (mod === "xox" || String(mod || "").startsWith("xox-")) navigation.navigate("xox", { rakip: "cpu" });
        else if (mod === "five") navigation.navigate("fiveClubsCpu");
        else navigation.navigate(mod === "whoami" ? "whoAmICpu" : mod === "draft" ? "draftCpu" : mod === "country" ? "countryTeamCpu" : (mod === "letter" || mod === "letter2") ? "letterCpu" : "cpu");
      }}
      // 5 Ekim 2026 (.29648) — asenkron meydan okuma
      onMeydanOkuma={(kod) => navigation.navigate("meydanOkuma", kod ? { kod } : {})}
    />
  );
}

// 11 Eylül 2026 — online maç ekranları withExit'ten geçmiyor (oda parametresi
// alıyorlar ve çıkış her zaman onaylı), bu yüzden mod rehberi onlara ayrı bir
// sarmalayıcıyla ekleniyor. Rehberin kendisi ve "görüldü" kaydı aynı yerden
// geliyor, davranış offline modlarla birebir aynı.
//
// Paket 36 (Kerem: "onlineda maç başlarken bilgilendirmeyi okurken maç arkada
// başlıyor. bilgilendirmenin kapatılması beklemeli.") — maç ekranı rehber
// KAPANANA kadar bağlanmıyor. Ekran bağlanmadan oyuncu odanın kanalında
// "görünmüyor"; ev sahibi de maçı ancak iki taraf da ekrandayken başlatıyor
// (her mod rakibin varlığını bekliyor; Düello ilk turu rakip gelince üretiyor).
// Maç sırasında "?" ile açılan rehber ekranı kapatmaz (yalnız ilk açılış bekletir).
function RehberliOyun({ mod, children }) {
  const rehber = useModeGuide(mod);
  React.useEffect(() => aktifModEkle(mod), []);   // Paket 34: 2× XP
  const [basladi, setBasladi] = React.useState(false);
  React.useEffect(() => {
    if (!basladi && rehber.hazir && !rehber.gorunur) setBasladi(true);
  }, [basladi, rehber.hazir, rehber.gorunur]);
  return (
    <View style={{ flex: 1 }}>
      {basladi ? children : (
        <GameBackground style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
          {rehber.hazir ? <Text style={{ color: COLORS.textMuted, fontSize: 14, fontWeight: "700", textAlign: "center" }}>{_t("Rehberi kapatınca maç başlar — rakibin de seni bekliyor.")}</Text> : null}
        </GameBackground>
      )}
      {rehber.varMi && <ModeGuideButton onPress={rehber.ac} />}
      {rehber.varMi && <ModeGuide mod={mod} gorunur={rehber.gorunur} onClose={rehber.kapat} />}
    </View>
  );
}

// Online maç ekranları: aktif maçtan çıkmak rakibi de yarıda bırakır, mutlaka sor.
// Paket 23: dereceli maçta yarıda çıkan oyuncu yenilmiş sayılır — uyarıda yazsın.
function onlineCikis(navigation, room) {
  confirmedExit(navigation, room && room.isRanked
    ? _t(
    "Dereceli maç sürüyorsa çıkarsan yenilmiş sayılırsın. Maç bittiyse puanın işlendi. Çıkmak istiyor musun?"
  )
    : undefined);
}
function OnlineDuelRoute({ navigation, route }) {
  return (
    <RehberliOyun mod="onlineDuel">
      {/* 5 Ekim 2026 (.29750) — rövanş yeni odada: aynı rotayı yeni odayla değiştir. */}
      <OnlineDuelScreen
        room={route.params?.room}
        onExit={() => onlineCikis(navigation, route.params?.room)}
        onRovansOda={(room) => navigation.replace("onlineDuel", { room })}
      />
    </RehberliOyun>
  );
}
function OnlineWhoAmIRoute({ navigation, route }) {
  return (
    <RehberliOyun mod="onlineWhoAmI">
      <OnlineWhoAmIScreen room={route.params?.room} onExit={() => onlineCikis(navigation, route.params?.room)} />
    </RehberliOyun>
  );
}
function OnlineDraftRoute({ navigation, route }) {
  return (
    <RehberliOyun mod="onlineDraft">
      <OnlineDraftScreen room={route.params?.room} onExit={() => onlineCikis(navigation, route.params?.room)} />
    </RehberliOyun>
  );
}
// Paket 32 — Online Kulüp × Ülke (tembel yükleme)
function getOnlineUlkeRoute() {
  const Screen = require("./screens/OnlineUlkeScreen").default;
  return function OnlineUlkeRoute({ navigation, route }) {
    return (
      <RehberliOyun mod="onlineUlke">
        <Screen room={route.params?.room} onExit={() => onlineCikis(navigation, route.params?.room)} />
      </RehberliOyun>
    );
  };
}
// Paket 32 — bu rotalar her çizimde YENİ bileşen türü dönüyordu (React Navigation
// getComponent'i her render'da çağırır) → navigator yeniden çizilince ekran sıfırdan
// kuruluyordu. withExit rotalarındaki gibi tekSefer ile tek bileşen.
const getDailyPuzzleRouteBir = tekSefer(getDailyPuzzleRoute);
const getAnsiklopediRouteBir = tekSefer(getAnsiklopediRoute);
const getOnlineLetterRouteBir = tekSefer(getOnlineLetterRoute);
const getOnlineXoxRouteBir = tekSefer(getOnlineXoxRoute);
const getOnlineFiveRouteBir = tekSefer(getOnlineFiveRoute);
const getOnlineUlkeRouteBir = tekSefer(getOnlineUlkeRoute);
function getOnlineLetterRoute() {
  const Screen = require("./screens/OnlineLetterScreen").default;
  return function OnlineLetterRoute({ navigation, route }) {
    return (
      <RehberliOyun mod="onlineLetter">
        <Screen room={route.params?.room} onExit={() => onlineCikis(navigation, route.params?.room)} />
      </RehberliOyun>
    );
  };
}

// 5 Ekim 2026 (.29379) — Online XOX (aynı oda/protokol katmanı, lib/onlineXox.js)
function getOnlineXoxRoute() {
  const Screen = require("./screens/OnlineXoxScreen").default;
  return function OnlineXoxRoute({ navigation, route }) {
    return (
      <RehberliOyun mod="onlineXox">
        <Screen room={route.params?.room} onExit={() => onlineCikis(navigation, route.params?.room)} />
      </RehberliOyun>
    );
  };
}
// Paket 16 (5 Ekim 2026) — Online 5 Kulüp (lib/onlineFive.js, aynı oda katmanı)
function getOnlineFiveRoute() {
  const Screen = require("./screens/OnlineFiveScreen").default;
  return function OnlineFiveRoute({ navigation, route }) {
    return (
      <RehberliOyun mod="onlineFive">
        <Screen room={route.params?.room} onExit={() => onlineCikis(navigation, route.params?.room)} />
      </RehberliOyun>
    );
  };
}
// Paket 47 (14 Aralık 2026) — Online Uzun Çizgi (lib/uzunCizgi.js, aynı oda katmanı)
function getOnlineCizgiRoute() {
  const Screen = require("./screens/UzunCizgiScreen").OnlineUzunCizgi;
  return function OnlineCizgiRoute({ navigation, route }) {
    return (
      <RehberliOyun mod="onlineCizgi">
        <Screen room={route.params?.room} onExit={() => onlineCikis(navigation, route.params?.room)} />
      </RehberliOyun>
    );
  };
}
const getOnlineCizgiRouteBir = tekSefer(getOnlineCizgiRoute);
// Paket 50 — Online Combo (lib/kombo.js)
function getOnlineKomboRoute() {
  const Screen = require("./screens/KomboScreen").OnlineKombo;
  return function OnlineKomboRoute({ navigation, route }) {
    return (
      <RehberliOyun mod="onlineKombo">
        <Screen room={route.params?.room} onExit={() => onlineCikis(navigation, route.params?.room)} />
      </RehberliOyun>
    );
  };
}
const getOnlineKomboRouteBir = tekSefer(getOnlineKomboRoute);
// 5 Ekim 2026 (.29648) — asenkron meydan okuma (sunucusuz, kodla)
const getMeydanOkumaRoute = tekSefer(() => withExit(require("./screens/MeydanOkumaScreen").default, { mod: "meydanOkuma" }));

const TAB_ICONS = {
  oyna: "home",
  tumModlar: "grid",
  online: "flame",
  ansiklopedi: "book",
  profilim: "person-circle",
};

// Ana alt menü (bottom tab) — 30 Ağustos 2026'da HomeScreen'in tek ekranda
// büyümesi üzerine eklendi. 4 sekme: Oyna (offline modlar), Online, Ansiklopedi
// (Kariyer İncele), Profilim (XP/seviye/seri + Ayarlar + Nasıl Oynanır).
function MainTabsRoute() {
  return (
    <Tab.Navigator
      // Paket 18/36 — sekmeler arası sağa-sola kaydırma: navigator'ın kendisi
      // (components/KaydirmaliSekmeler.js), komşu sekme önizlemeli.
      // Paket 31 — kendi sekme çubuğumuz (components/AltSekmeCubugu.js): seçili sekmede hap + dolu ikon.
      tabBar={(p) => <AltSekmeCubugu {...p} />}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.accent,
        tabBarInactiveTintColor: COLORS.textMuted,
        // Paket 30 — sekme çubuğu zeminle kart arasında kendi tonunda (COLORS.tabBar);
        // seçili sekme temanın eylem rengi (GS sarı, FB sarı, BJK beyaz…).
        tabBarStyle: { backgroundColor: COLORS.tabBar || COLORS.card, borderTopColor: COLORS.cardBorder, borderTopWidth: 1 },
        tabBarIcon: ({ color, size }) => <Ionicons name={TAB_ICONS[route.name]} size={size} color={color} />,
      })}
    >
      <Tab.Screen name="oyna" component={OynaRoute} options={{ title: _t("Ana Sayfa") }} />
      <Tab.Screen name="tumModlar" component={TumModlarRoute} options={{ title: _t("Tüm Modlar") }} />
      <Tab.Screen name="online" component={OnlineRoute} options={{ title: _t("Online") }} />
      <Tab.Screen name="ansiklopedi" getComponent={getAnsiklopediRouteBir} options={{ title: _t("Ansiklopedi") }} />
      <Tab.Screen name="profilim" component={ProfilimRoute} options={{ title: _t("Profilim") }} />
    </Tab.Navigator>
  );
}

// Hardware back tuşu: oyun ekranlarında "Ana menüye dönmek istediğine emin misin?"
// diye sorar; sekme/ayarlar/yardım/onboarding'de direkt varsayılan davranış
// (uygulamadan çık) uygulanır (sürtünme yaratmaz).
function useHardwareBackConfirm(navRef) {
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      const current = navRef.current?.getCurrentRoute();
      const currentName = current?.name;
      // Paket 37: Yardım'dan tekrar açılan karşılamada geri tuşu uygulamadan çıkarmasın.
      if (currentName === "onboarding" && current?.params?.tekrar && navRef.current?.canGoBack()) {
        navRef.current.goBack();
        return true;
      }
      if (!currentName || APP_EXIT_ROUTES.has(currentName)) {
        return false; // varsayılan davranış (uygulamadan çık)
      }
      if (NO_CONFIRM_ROUTES.has(currentName)) {
        // 12 Eylül 2026 — DONANIM GERİ TUŞU İLE EKRANDAKİ BUTON AYRI YERLERE
        // GİDİYORDU. Burada koşulsuz goHome() çağrılıyordu; goHome mainTabs'ı
        // SIFIRLADIĞI için kullanıcı ilk sekmede (Oyna) buluyordu kendini.
        // Oysa aynı ekrandaki geri butonu navigation.goBack() ile Profilim'e
        // dönüyordu. Aynı ekran, aynı niyet, iki farklı sonuç.
        // Artık geri gidilebilecek bir ekran varsa normal geri davranışı
        // uygulanıyor; yoksa (yığının dibindeysek) ana sekmelere dönülüyor.
        if (navRef.current?.canGoBack?.()) {
          navRef.current.goBack();
        } else {
          goHome(navRef.current);
        }
        return true;
      }
      confirmedExit(navRef.current);
      return true;
    });
    return () => sub.remove();
  }, [navRef]);
}

function RootNavigator({ initialRouteName }) {
  return (
    <Stack.Navigator initialRouteName={initialRouteName} screenOptions={{ headerShown: false, animation: "slide_from_right" }}>
      <Stack.Screen name="onboarding" component={OnboardingRoute} options={{ animation: "fade" }} />
      <Stack.Screen name="mainTabs" component={MainTabsRoute} />
      <Stack.Screen name="settings" component={SettingsRoute} />
      <Stack.Screen name="help" component={HelpRoute} />
      <Stack.Screen name="sources" component={SourcesRoute} />
      <Stack.Screen name="stats" component={StatsRoute} />
      <Stack.Screen name="account" component={AccountRoute} />
      <Stack.Screen name="local" getComponent={getLocalRoute} />
      <Stack.Screen name="cpu" getComponent={getCpuRoute} />
      <Stack.Screen name="quickCpu" getComponent={getQuickCpuRoute} />
      <Stack.Screen name="draftCpu" getComponent={getDraftCpuRoute} />
      <Stack.Screen name="countryTeamCpu" getComponent={getCountryTeamCpuRoute} />
      <Stack.Screen name="whoAmICpu" getComponent={getWhoAmICpuRoute} />
      <Stack.Screen name="letterCpu" getComponent={getLetterCpuRoute} />
      <Stack.Screen name="fiveClubs" getComponent={getFiveClubsRoute} />
      <Stack.Screen name="fiveClubsCpu" getComponent={getFiveClubsCpuRoute} />
      <Stack.Screen name="onlineDuel" component={OnlineDuelRoute} />
      <Stack.Screen name="onlineWhoAmI" component={OnlineWhoAmIRoute} />
      <Stack.Screen name="onlineDraft" component={OnlineDraftRoute} />
      <Stack.Screen name="onlineUlke" getComponent={getOnlineUlkeRouteBir} />
      <Stack.Screen name="onlineLetter" getComponent={getOnlineLetterRouteBir} />
      <Stack.Screen name="onlineXox" getComponent={getOnlineXoxRouteBir} />
      <Stack.Screen name="onlineFive" getComponent={getOnlineFiveRouteBir} />
      <Stack.Screen name="onlineCizgi" getComponent={getOnlineCizgiRouteBir} />
      <Stack.Screen name="onlineKombo" getComponent={getOnlineKomboRouteBir} />
      <Stack.Screen name="meydanOkuma" getComponent={getMeydanOkumaRoute} />
      <Stack.Screen name="dailyPuzzle" getComponent={getDailyPuzzleRouteBir} />
      <Stack.Screen name="xox" getComponent={getXoxRoute} />
      <Stack.Screen name="gunluk5" getComponent={getGunluk5Route} />
      <Stack.Screen name="gunlukIzgara" getComponent={getGunlukIzgaraRoute} />
      <Stack.Screen name="letterZincir" getComponent={getHarfZinciriRoute} />
      <Stack.Screen name="hayattaKal" getComponent={getHayattaKalRoute} />
      <Stack.Screen name="uzunCizgi" getComponent={getUzunCizgiRoute} />
      <Stack.Screen name="kombo" getComponent={getKomboRoute} />
      <Stack.Screen name="sunucu" getComponent={getSunucuRoute} />
      <Stack.Screen name="gunlukKadro" getComponent={getGunlukKadroRoute} />
      <Stack.Screen name="kadro" getComponent={getKadroRoute} />
      <Stack.Screen name="gunlukKimBu" getComponent={getGunlukKimBuRoute} />
      <Stack.Screen name="kadroAvi" getComponent={getKadroAviRoute} />
    </Stack.Navigator>
  );
}

function AppContent() {
  const [initialRouteName, setInitialRouteName] = useState(null);
  const navRef = useNavigationContainerRef();
  // Paket 23 — hafif ölçüm (lib/olcum.js): açılış + girilen ekranlar (art arda aynısı bir kez).
  const sonEkranRef = useRef(null);
  useEffect(() => { try { require("./lib/olcum").olay("acilis"); } catch (e) {} }, []);
  const ekranOlcumu = () => {
    try {
      const ad = navRef.getCurrentRoute && navRef.getCurrentRoute()?.name;
      if (ad && ad !== sonEkranRef.current) {
        sonEkranRef.current = ad;
        require("./lib/olcum").olay("ekran", { mod: ad });
      }
    } catch (e) {}
  };
  // 26 Aralık 2026 — reklam: karşılamayı bitirmiş oyuncuda, açılıştan sonra (izin ekranı → yükleme).
  useEffect(() => { if (initialRouteName === "mainTabs") require("./lib/reklam").reklamBaslat(); }, [initialRouteName]);
  const playWhistle = useWhistleSound();
  useBackgroundAmbience(); // arka planda durmadan çalan tribün sesi — ayar açıkken otomatik başlar

  useHardwareBackConfirm(navRef);

  useEffect(() => {
    // 12 Eylül 2026: .catch() yoktu. AsyncStorage hata verirse initialRouteName
    // sonsuza kadar null kalıyor ve uygulama aşağıdaki boş ekranda KALICI
    // OLARAK donuyordu. Artık hata durumunda onboarding ile açılıyor.
    AsyncStorage.getItem(ONBOARDING_KEY)
      .then((val) => setInitialRouteName(val ? "mainTabs" : "onboarding"))
      .catch(() => setInitialRouteName("onboarding"));
    playWhistle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!initialRouteName) {
    // Onboarding durumu AsyncStorage'dan okunana kadar boş bir yeşil ekran —
    // yanlış ekranla açılıp hemen zıplamaktan (flicker) iyidir.
    return <View style={{ flex: 1, backgroundColor: COLORS.bg }} />;
  }

  return (
    <NavigationContainer ref={navRef} onStateChange={ekranOlcumu}>
      <RootNavigator initialRouteName={initialRouteName} />
    </NavigationContainer>
  );
}

// 11 Eylül 2026 — EKRANIN HER YERİNDE TOPA VURUŞ SESİ.
//
// `onStartShouldSetResponderCapture` her dokunuşta, DAHA dokunuş herhangi bir
// çocuğa ulaşmadan çağrılıyor; `false` döndürdüğümüz için dokunuşu ELE
// GEÇİRMİYORUZ — butonlar, kaydırma, metin alanları hepsi normal çalışmaya
// devam ediyor, biz sadece "dokunuldu" bilgisini duyuyoruz. Bu sayede boş bir
// alana üst üste dokununca da ses çıkıyor (Kerem'in istediği: "canı isterse
// boş bir yere sürekli tıklayarak topa vurma sesi çıkartsın").
function DokunmaSesiKatmani({ children }) {
  const vur = useTapKickSound();
  return (
    <View
      style={{ flex: 1 }}
      onStartShouldSetResponderCapture={() => {
        vur();
        return false;
      }}
    >
      {children}
    </View>
  );
}

// 12 Eylül 2026 — GLOBAL HATA SINIRI.
// Projede hiçbir ErrorBoundary yoktu: herhangi bir ekrandaki tek bir render
// hatası kullanıcıya BEYAZ EKRAN olarak yansıyor, uygulamayı kapatıp açmaktan
// başka çare bırakmıyordu. React'te hata sınırı yalnızca sınıf bileşeniyle
// kurulabiliyor, o yüzden burası class.
class HataSiniri extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hata: null };
  }
  static getDerivedStateFromError(hata) {
    return { hata };
  }
  componentDidCatch(hata, bilgi) {
    console.log("Beklenmeyen hata:", hata, bilgi?.componentStack);
    hataRaporla(hata, bilgi);
  }
  render() {
    if (!this.state.hata) return this.props.children;
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bg, alignItems: "center", justifyContent: "center", padding: 28 }}>
        <Ionicons name="alert-circle-outline" size={48} color={COLORS.danger} />
        <Text style={{ color: COLORS.text, fontSize: 20, fontWeight: "900", marginTop: 16, textAlign: "center" }}>{_t("Bir şeyler ters gitti")}</Text>
        <Text style={{ color: COLORS.textMuted, fontSize: 14, marginTop: 8, textAlign: "center", lineHeight: 20 }}>{_t("Beklenmedik bir hata oluştu. Ana menüye dönüp tekrar deneyebilirsin.")}</Text>
        <Pressable
          onPress={() => this.setState({ hata: null })}
          style={{ backgroundColor: COLORS.accent, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 28, marginTop: 24 }}
        >
          <Text style={{ color: COLORS.accentDark, fontWeight: "900", fontSize: 15, letterSpacing: 0.5 }}>{_t("TEKRAR DENE")}</Text>
        </Pressable>
      </View>
    );
  }
}

function App() {
  return (
    <SafeAreaProvider>
      <SettingsProvider>
        {/* 4 Eylül 2026 (Kerem: "neden arkaplan, kapat butonu vs en sağa kadar
            gitmiyor?") — KÖK NEDEN: bazı Android/MIUI cihazlarında
            react-native-safe-area-context, gerçekte 0 olması gereken SOL/SAĞ
            safe-area inset'i için YANLIŞLIKLA sıfırdan büyük bir değer
            bildiriyor (bilinen bir kütüphane/cihaz tuhaflığı) — bu da TÜM
            uygulamada (Ayarlar ekranındaki eski "sağ kenar şeridi" şikayeti
            dahil) sağ (ve bazen sol) kenarda ince bir boşluk/şerit olarak
            görünüyordu. Dikey (üst) safe-area GERÇEKTEN gerekli (çentik/saat
            dilimi çubuğu için) ama YATAY (sol/sağ) inset portre modda hiçbir
            telefonda anlamlı bir değer taşımıyor — bu yüzden edges'ten
            kaldırıldı, olası hatalı değer artık HİÇ uygulanmıyor. */}
        <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }} edges={["top"]}>
          <StatusBar barStyle={COLORS.acik ? "dark-content" : "light-content"} backgroundColor={COLORS.bg} />
          <HataSiniri>
            <DokunmaSesiKatmani>
              <TabletCercevesi>
              <AppContent />
              {/* 12 Eylül 2026 — yeni futbolcu açılışı bildirimi. Tek yerde
                  monte; oyun ekranlarının haberi olmasına gerek yok. */}
              <UnlockToast />
              {/* Paket 18 — konuşurken telefonun duyduğu yazı (lib/sesCanli.js) */}
              <CanliSesBalonu />
              {/* 5 Ekim 2026 — yeni sürüm indirildiğinde "Yenile" bandı (lib/guncelleme.js) */}
              <GuncellemeBandi />
              </TabletCercevesi>
            </DokunmaSesiKatmani>
          </HataSiniri>
        </SafeAreaView>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}

// Sentry.wrap: kök bileşeni sarar (dokunma kırıntıları, yakalanmamış render hataları).
export default Sentry.wrap(App);
