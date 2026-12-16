import { _t } from "./dil";
// ============================================================================
// MOD REHBERLERİ — her mod İLK KEZ oynandığında açılan tek sayfalık kart.
//
// 11 Eylül 2026 (Kerem: "her bir modun ilk defa oynandığında rehber gibi
// nereye tıklanacak, nasıl cevap verilecek gösteren bir şey açılmalı. atla
// butonu olmalı. 1 kez oynandıktan sonra kaybolmalı ama eğer (i) butonu gibi
// bir info butonuna tıklanırsa tekrar bakılabilmeli.")
//
// Anahtarlar App.js'teki ROTA ADLARIYLA birebir aynı — rehber merkezî olarak
// withExit() içinde gösteriliyor, böylece yeni bir mod eklendiğinde tek yapman
// gereken buraya bir kayıt eklemek. Buraya kaydı olmayan bir rota için rehber
// hiç açılmaz (sessizce atlanır), bu yüzden eksik kayıt hiçbir şeyi kırmaz.
//
// Metinler HelpScreen'deki açıklamalarla aynı çizgide ama daha KISA ve
// EYLEME DÖNÜK: oyuncu oynamak istiyor, sunum izlemek değil.
// ============================================================================

export const MODE_GUIDES = {
  cpu: {
    title: _t("Ortak Kulüp"),
    icon: "shield-checkmark",
    points: [
      _t(
        "Kurulumda türü seç: Kulüp × Kulüp, Kulüp × Ülke, Takımı sen seç ya da Çoktan seçmeli."
      ),
      _t(
        "3-2-1 bitince iki taraf belirir; ikisinde de oynamış bir futbolcuyu yaz. Zil yok — cevap kutusu baştan açık."
      ),
      _t(
        "Rakibin (zorluğa göre bir karakter) aynı anda düşünüyor; önce doğru yazan turu alır. Rakip sadece tanıdığı oyuncuları bilir."
      ),
      _t(
        "3 yanlış hakkın var. Hakkın biterse ya da \"Bilemedim\" dersen rakibin cevabı hemen açılır."
      ),
      _t(
        "Tur başında \"bu ikilide N ortak futbolcu var\" yazar; zorluk arttıkça N küçülür."
      ),
      _t("Kulüp × Ülke'de futbolcunun esas ülkesi geçer: oynadığı milli takım (yoksa vatandaşlığı)."),
    ],
  },
  draftCpu: {
    title: _t("Takımı Sen Seç"),
    icon: "shield-checkmark",
    points: [
      _t(
        "Takımlardan birini sen yazarsın, diğerini CPU seçer. Sonra ikisinde de oynamış futbolcuyu bulursun."
      ),
      _t("Takım yazarken alttaki önerilere dokunmak en hızlısı."),
      _t("Zor bir takım seçmek CPU'nun işini de zorlaştırır — ama seninkini de."),
    ],
  },
  countryTeamCpu: {
    title: _t("Kulüp & Ülke"),
    icon: "earth",
    points: [
      _t(
        "Bir ülke ve bir kulüp belirir. O ülkeden olup o kulüpte oynamış bir futbolcu bulman gerek."
      ),
      _t("Milli takımda oynamış olması şart değil — uyruğu yetiyor."),
      _t(
        "\"Sen Seç\" modunda taraflar dönüşümlü: bir tur ülkeyi sen yazarsın, sonraki tur kulübü."
      ),
      _t("Ülke adlarını Türkçe yazabilirsin (Hollanda, Fildişi Sahili...)."),
    ],
  },
  letterCpu: {
    title: _t("İlk Harften Bul"),
    icon: "text",
    points: [
      _t(
        "Ad ve soyadın baş harfleri verilir; o harflerle başlayan bir futbolcu yazarsın."
      ),
      _t("Harfleri kendin seçebilir ya da CPU'ya bıraktırabilirsin."),
      _t(
        "Zincir modunda bir önceki cevabın son harfinden devam edilir. Tek başına rekor denemek için Tüm Modlar'daki Harf Zinciri'ni aç."
      ),
    ],
  },
  whoAmICpu: {
    title: _t("Kim Bu Futbolcu?"),
    icon: "help-circle",
    points: [
      _t(
        "Gizli futbolcunun bilgileri kapalı kartlarda: kimlik, kariyer (yıllar açık) ve vitrin. Bir kart açık başlar."
      ),
      _t(
        "İstediğin kartı çevir; her kart \"şimdi bilirsen\" puanından düşer. Kart çevirmeden bilirsen ×2, 1–2 kartla ×1,5."
      ),
      _t(
        "Yanlış tahmin bir can götürür ama karşılaştırma bırakır (bayrak, mevki, yaş, lig, kulüp); ortak kulüp varsa o kart bedava açılır."
      ),
      _t(
        "Doğru tahmin bir can geri verir (en fazla 3). Jokerler: Pas ve 4 Şık (puan yarıya iner)."
      ),
    ],
  },
  quickCpu: {
    title: _t("Çoktan Seçmeli"),
    icon: "flash",
    points: [
      _t("Süre 60 sn (kurulumdan değişir). Her doğru cevap +2 sn kazandırır."),
      _t("Art arda 3 doğru puanı ×2, 6 doğru ×3 yapar; yanlışta seri sıfırlanır."),
      _t(
        "Dört soru türü: ortak futbolcu, ülke + kulüp, \"hangi kulüpte oynadı?\" ve \"hangisi burada HİÇ oynamadı?\"."
      ),
      _t(
        "Zorluk kendiliğinden ayarlanır: bildikçe sorular zorlaşır, takılınca kolaylaşır."
      ),
    ],
  },

  sunucu: {
    title: _t("Sunucu Modu"),
    icon: "mic",
    points: [
      _t(
        "2–6 kişi, tek telefon. Telefonu tutan sunucu olur, adları bir kez girersiniz."
      ),
      _t(
        "Sunucu iki kulübü yüksek sesle okur; ilk bağıran oyuncunun adına dokunur."
      ),
      _t(
        "Ekranda o çiftin doğru cevapları çıkar: sunucu ✓ ya da ✗ der. Yanlış bilen o turda bir daha cevaplayamaz."
      ),
      _t("Hedef puana ilk ulaşan kazanır; maç sonunda isimli tablo ve RÖVANŞ."),
    ],
  },
  local: {
    title: _t("Ortak Kulüp — Yanımdaki"),
    icon: "phone-portrait",
    points: [
      _t(
        "Telefon ortadan ikiye bölünür, karşılıklı oturursunuz. Üstteki taraf ters döner."
      ),
      _t("Cevabı ilk bilen kendi tarafındaki BİLİYORUM! düğmesine basar."),
      _t("Basan yanlış bilirse o tur için kilitlenir, sıra rakibe geçer."),
    ],
  },
  fiveClubs: {
    title: _t("5 Kulüp"),
    icon: "grid",
    points: [
      _t(
        "Ekranda 5 kulüp belirir. Bu kulüplerden en az ikisinde oynamış TEK bir futbolcu söylersin."
      ),
      _t(
        "Kaç kulübü tutturursan o kadar puan — 5'inde de oynamış birini bulmak en yüksek puan."
      ),
      _t("Sıra sende değilken de süre işliyor, düşünmeyi turdan önce bitir."),
      _t("Bir kulübü hangi oyuncunun bulduğunu 1 ve 2 rozetlerinden görebilirsin."),
      _t(
        "3 ya da 5 tur oynanır (kurulumdan). İstersen son tur ALTIN TUR olur: puanlar ×2."
      ),
    ],
  },
  fiveClubsCpu: {
    title: _t("5 Kulüp — CPU'ya Karşı"),
    icon: "grid",
    points: [
      _t(
        "Ekranda 5 kulüp belirir. Bu kulüplerden en az ikisinde oynamış TEK bir futbolcu söylersin."
      ),
      _t(
        "Kaç kulübü tutturursan o kadar puan — 5'inde de oynamış birini bulmak en yüksek puan."
      ),
      _t(
        "CPU da her turda bir futbolcu söylüyor. Zorluk arttıkça daha iyi isimler buluyor ve daha nadir pas geçiyor."
      ),
      _t(
        "3 ya da 5 tur sonunda en çok puanı toplayan kazanır. Altın tur açıksa son turda puanlar ×2."
      ),
    ],
  },
  onlineDuel: {
    title: _t("Online — Ortak Kulüp"),
    icon: "wifi",
    points: [
      _t(
        "Rakibinle aynı takımları aynı anda görürsünüz. Düğmeye basmak yok: doğrudan yaz, ilk doğru cevap puanı alır."
      ),
      _t("Her turda 3 yanlış hakkın var; bitince ya da \"Bilemedim\" deyince o turda elenirsin."),
      _t(
        "Bağlantı koparsa tur devam eder, geri geldiğinde skora kaldığın yerden bakarsın."
      ),
    ],
  },
  // 5 Ekim 2026 (.29379 / .29648)
  onlineXox: {
    title: _t("Online — Futbolcu XOX"),
    icon: "wifi",
    points: [
      _t(
        "Odayı kuran X, katılan O. Sıran gelince bir kareye dokun ve o karenin iki kulübünde de oynamış bir futbolcu yaz."
      ),
      _t(
        "Her hamle 30 saniye; süre dolarsa ya da yanlış yazarsan sıra rakibe geçer."
      ),
      _t(
        "Kuralları başlatırken MAÇ AYARLARI'ndan seçersin: zorluk, çalma kuralı (kapalı / 3 hak / katlamalı), uzatma, futbolcu tekrarı ve hamle süresi. Maç, odayı kuranın kurallarıyla oynanır; dereceli maçta standart dışı kurallar puanı az etkiler."
      ),
      _t(
        "Kazanmak için üçlü çizgi şart; tahta çizgisiz dolarsa berabere. Bilmiyorsan \"Bilemedim\" de; art arda 6 başarısız hamle beraberlik getirir. Maç sonunda ikiniz de RÖVANŞ'a dokunursanız yeni ızgara gelir."
      ),
    ],
  },
  // Paket 16 — Online 5 Kulüp
  // Paket 47 — Uzun Çizgi
  uzunCizgi: {
    title: _t("Uzun Çizgi"),
    icon: "git-network",
    points: [
      _t("Tahtadaki her karede bir kulüp var. İstediğin kareye dokunarak başla."),
      _t("Komşu bir kareye (çaprazlar dahil) geçmek için İKİ kulüpte de oynamış bir futbolcu yaz. İstersen önce hedef kareye dokun."),
      _t("Yanlış isim 5 saniye yer. Çıkmaza girersen \"Yeni çizgi\" ile başka kareden başla — en uzun çizgin sayılır."),
    ],
  },
  onlineCizgi: {
    title: _t("Online — Uzun Çizgi"),
    icon: "wifi",
    points: [
      _t("İkiniz de aynı kulüp tahtasını görürsünüz ve aynı anda, birbirinizden bağımsız oynarsınız."),
      _t("Komşu kareye (çaprazlar dahil) geçmek için iki kulüpte de oynamış bir futbolcu yaz. Yanlış isim 5 saniye yer."),
      _t("Süre bitince en uzun çizgiyi çeken kazanır; eşitse daha çok doğru geçiş yapan."),
    ],
  },
  // Paket 50 — Combo (Uzun Çizgi'nin alternatifi)
  kombo: {
    title: _t("Combo"),
    icon: "git-network",
    points: [
      _t("Önce düz bir çizgide (satır, sütun ya da çapraz) yan yana kareleri seç — en az 2."),
      _t("Sonra seçtiğin kulüplerin HEPSİNDE oynamış bir futbolcu yaz. Yalnız seçtiğin kareler sayılır: futbolcu yanındaki kulüpte de oynamış olsa, seçmediysen puanı yok."),
      _t("Puan: 2 kare 1, 3 kare 3, 4 kare 6, 5 kare 10. Kareler tekrar kullanılabilir, aynı futbolcu maçta bir kez. Yanlış isim 5 saniye yer."),
    ],
  },
  onlineKombo: {
    title: _t("Online — Combo"),
    icon: "wifi",
    points: [
      _t("İkiniz de aynı kulüp tahtasını görürsünüz ve aynı anda, birbirinizden bağımsız oynarsınız."),
      _t("Düz bir çizgide yan yana kareleri seç, sonra hepsinde oynamış bir futbolcu yaz; uzun combo çok puan getirir (4'lü combo 6 puan)."),
      _t("Süre bitince puanı çok olan kazanır; eşitse en uzun combo."),
    ],
  },
  onlineFive: {
    title: _t("Online — 5 Kulüp"),
    icon: "wifi",
    points: [
      _t(
        "İkiniz de aynı 5 kulübü görürsünüz. En az 2'sinde oynamış TEK bir futbolcu yaz — kaç kulübü tutturursan o kadar puan."
      ),
      _t(
        "Aynı anda ve gizli oynanır: cevabın kilitlenir, rakibinki ikiniz de bitirince (ya da 40 sn dolunca) açılır."
      ),
      _t(
        "Veri setinde olmayan bir isim yazarsan cevap sayılmaz, tekrar yazabilirsin."
      ),
      _t(
        "3 tur sonunda çok puanı olan kazanır. Maç sonunda ikiniz de RÖVANŞ'a dokunursanız yeni kulüplerle baştan."
      ),
    ],
  },
  meydanOkuma: {
    title: _t("Meydan Okuma"),
    icon: "paper-plane",
    points: [
      _t(
        "10 soru, her biri 20 saniye: iki kulübün ikisinde de oynamış bir futbolcu yaz."
      ),
      _t(
        "Bitince 6 harfli bir kod alırsın. Kodu arkadaşına gönder; o, Online → Meydan Okuma → Kodu Gir ile aynı 10 soruyu çözer."
      ),
      _t(
        "Daha çok bilen kazanır, eşitlikte daha hızlı olan. Arkadaşının çevrimiçi olması gerekmez."
      ),
    ],
  },
  onlineWhoAmI: {
    title: _t("Online — Kim Bu Futbolcu?"),
    icon: "wifi",
    points: [
      _t(
        "Masa ortak: çevrilen kart ikinize de açılır. Ama potlar ayrı — ikiniz de 10.000 ile başlarsınız."
      ),
      _t(
        "Sırayla oynarsınız: sıran gelince ya bir kart çevirirsin (bedeli SENİN potundan düşer) ya da tahmin yaparsın."
      ),
      _t(
        "Doğru tahmin turu ve potunu alır (hiç kart almadıysan ×1,5, 1–2 kartla ×1,25). Yanlış tahmin potundan 1.000 düşürür."
      ),
      _t(
        "Maç 5 tur sürer; sonunda TOPLAM PUANI yüksek olan kazanır. Az kartla erken bilmek çok puan getirir."
      ),
      _t(
        "Bilemeyeceğini düşünürsen turdan çekilebilirsin; ikiniz de çekilirseniz tur kimseye yazılmaz."
      ),
    ],
  },
  // Paket 13 — Günlük Kim Bu ve Kadro Avı
  gunlukKimBu: {
    title: _t("Günlük Kim Bu"),
    icon: "calendar",
    points: [
      _t("Bugün herkes aynı gizli futbolcuyu arıyor. 5 tahmin hakkın var."),
      _t(
        "Kartlar tek kişilik Kim Bu ile aynı: istediğini çevir, her kart puanından düşer. Bilinmeyen isim hak götürmez."
      ),
      _t(
        "Bitince sonucu paylaş: hangi kartları çevirdiğin kareler halinde görünür, ismi ele vermez."
      ),
    ],
  },
  kadroAvi: {
    title: _t("Kadro Avı"),
    icon: "search-circle",
    points: [
      _t(
        "Bir kadronun (kulüp sezonu ya da efsane final) henüz bulmadığın bir oyuncusu kart masasına gizlenir."
      ),
      _t(
        "Kadronun kulübünün kariyer kartı bedava açık gelir. Kartları çevir, tahmin et: 3 can, doğru +1, yanlış −1."
      ),
      _t(
        "Bildiğin her oyuncu kadroya ve ansiklopediye eklenir. Kadro dolunca rozet!"
      ),
    ],
  },
  onlineUlke: {
    title: _t("Online — Kulüp × Ülke"),
    icon: "wifi",
    points: [
      _t(
        "Bir ülke ve bir kulüp çıkar: o ülkeden, o kulüpte oynamış bir futbolcuyu rakibinden önce yaz."
      ),
      _t(
        "Futbolcunun esas ülkesi geçer (oynadığı milli takım). İkiniz aynı anda yazarsınız, her turda 3 yanlış hakkın var."
      ),
      _t("5 puana ilk ulaşan kazanır."),
    ],
  },
  onlineDraft: {
    title: _t("Online — Takımı Sen Seç"),
    icon: "wifi",
    points: [
      _t("İkiniz de AYNI ANDA, gizlice birer takım seçersiniz; rakibin seçimini göremezsin."),
      _t("3-2-1'den sonra iki takım açılır: ikisinde de oynamış futbolcuyu önce yazan puanı alır. Turda 3 yanlış hakkın var."),
      _t("Aynı takımı seçerseniz ya da iki takımın yeterli ortak futbolcusu yoksa tur yeniden seçilir. 5 puana ilk ulaşan kazanır."),
    ],
  },
  xox: {
    title: _t("Futbolcu XOX"),
    icon: "grid",
    points: [
      _t(
        "Izgaranın satır ve sütunlarında kulüpler var; bir kareyi almak için o iki kulüpte de oynamış futbolcuyu söyle."
      ),
      _t(
        "Bilemezsen sıra rakibe geçer. Aynı futbolcuyu birden fazla karede kullanabilirsin."
      ),
      _t(
        "ÇALMA: rakibin aldığı kareye dokunup o kare için FARKLI bir futbolcu söylersen kare senin olur. \"3 çalma hakkı\" ya da \"Katlamalı\" seçilebilir; varsayılan KAPALI (Maç Ayarları ya da Ayarlar > Mod Varsayılanları)."
      ),
      _t(
        "KATLAMALI: kareyi kapınca sahibi hemen başka bir isimle geri almayı dener; biri bilemeyene kadar sürer. O karede söylenen isim tekrar edilemez."
      ),
      _t("Kazanmak için üçlü çizgi şart. Tahta çizgisiz dolarsa berabere — Uzatma açıksa yeni ızgarayla bir tur daha oynanır."),
      _t("Hiçbir kareyi bilmiyorsan \"Bilemedim\" ile sırayı geç. Art arda 6 başarısız hamle olursa maç berabere biter."),
    ],
  },
  onlineLetter: {
    title: _t("Online — İlk Harften Bul"),
    icon: "wifi",
    points: [
      _t("Baş harfler ikinize de aynı anda gelir, ilk doğru yazan puanı alır."),
      _t("Aynı futbolcu iki kez kabul edilmez."),
    ],
  },
};
