# Gizlilik Politikası — 3-2-1: Bitir İşi

**Son güncelleme:** 26 Aralık 2026

Bu politika, **3-2-1: Bitir İşi** mobil uygulamasının hangi verileri topladığını,
neden topladığını ve kimlerle paylaştığını anlatır. Uygulamayı kullanarak burada
anlatılanları kabul etmiş olursun.

Veri sorumlusu: Kerem Zengin — iletişim: **KontStudioApps@gmail.com**

---

## Kısaca

Uygulama hesap açmadan da tamamen oynanabilir. Hesap açmak isteğe bağlıdır ve
yalnızca ilerlemeni cihazlar arasında taşımak içindir. Uygulama ücretsizdir ve
**Google AdMob** reklamları gösterir; reklamlar kişiselleştirilmez, verilerini
kimseye satmıyoruz.

Ama tam olarak dürüst olmak gerekirse: **çevrimdışı modlarda bile** uygulama
sunucumuza küçük bir kayıt gönderiyor ve **sesli cevap özelliğini kullanırsan
ses kaydın yazıya çevrilmek üzere yurt dışındaki bir servise gidiyor.**
Ayrıntılar aşağıda.

---

## Topladığımız veriler

### 1. Anonim kullanıcı kimliği ve kullanım verisi (hesapsız da toplanır)

Uygulama, hesap açmasan da sunucumuzda sana **anonim** bir kullanıcı kimliği
oluşturur (Supabase "anonim oturum"). Bu kimlik adın, e-postan, telefon numaran
veya reklam kimliğinle ilgisi olmayan rastgele bir numaradır. Ayrıca cihazında
yalnızca bu uygulamaya özel rastgele bir cihaz kimliği tutulur.

Ne için kullanılıyor: online odalarda iki oyuncuyu güvenli şekilde birbirinden
ayırmak (kimse başkası adına skor yazamasın), online puanını (aşağıda) tutmak,
ve hangi oyun modlarının ne sıklıkta oynandığını görmek (oyunu geliştirebilmek
için).

Kullanım verisi: uygulama açılışı, girilen ekranlar, oynanan mod ve sonucu
(kazandı/kaybetti), online eşleşmenin kaç saniye sürdüğü ve uygulama sürümü bu
anonim kimlikle sunucumuza yazılır. Bu kayda konum, rehber, reklam kimliği gibi
hiçbir kişisel bilgi eklenmez. **Ayarlar → Gelişmiş → "Kullanım verisi gönder"**
kapatılırsa kullanım verisi hiç gönderilmez.

### 1b. Online puan ve takma ad (herkese açık)

Rastgele rakiple oynadığın **dereceli** online maçların sonucu ve buna göre
hesaplanan **online puanın**, seçtiğin **takma adla** birlikte saklanır. Takma
adın ve puanın, maç yaptığın rakibe ve uygulama içindeki **liderlik tablosunda
diğer oyunculara görünür**. Bu yüzden takma ad olarak gerçek adını kullanmak
zorunda değilsin; uygunsuz takma adlara izin verilmez. Arkadaş odasında (kodla)
oynanan dostluk maçları puana sayılmaz. Rastgele eşleşmede uzun süre rakip
bulunamazsa bilgisayar rakiple eşleşebilirsin; bu maçlar puanını çok az etkiler
(maç başına en fazla ±5) ve liderlik tablosundaki maç sayına eklenmez.

### 2. Sesli cevaplar

Sesli cevap özelliğini kullandığında kaydettiğin kısa ses dosyası:

1. sunucumuza (Supabase, Avrupa Birliği) yüklenir,
2. oradan yazıya çevrilmek üzere **OpenAI Whisper** servisine (Amerika Birleşik
   Devletleri) iletilir,
3. dönen metin cevabını değerlendirmek için kullanılır.

Ses kaydı bu işlem dışında saklanmaz ve başka hiçbir amaçla kullanılmaz. Mikrofon
izni yalnızca sen mikrofon butonuna bastığında kullanılır; uygulama arka planda
dinleme yapmaz.

**Sesli cevabı hiç kullanmazsan hiçbir ses kaydı alınmaz veya gönderilmez.**
Klavyeyle cevap vermek her modda mümkündür.

### 3. Hesap bilgileri (yalnızca hesap açarsan)

Hesap açarsan şunları saklarız: e-posta adresin, seçtiğin görünen ad, seçtiğin
avatar rengi veya yüklediğin profil fotoğrafı, ve oyun ilerlemen (deneyim puanı,
seviye, açtığın futbolcular, istatistikler).

Şifren bize hiç ulaşmaz; kimlik doğrulamayı Supabase Auth yapar ve şifreler
orada şifrelenmiş olarak tutulur.

Profil fotoğrafı yüklersen bu fotoğraf, adresini bilenlerin erişebileceği bir
depolama alanına konur. Buraya özel veya hassas bir fotoğraf yüklememeni öneririz.

### 4. Hata bildirimleri

Oyun içindeki "Bildir" düğmesiyle bir hata bildirirsen yazdığın metin ve cihaz
kimliğin bize ulaşır.

### 5. Çökme raporları

Uygulama çöker ya da beklenmedik bir hata oluşursa, hatayı bulup düzeltebilmemiz
için otomatik bir çökme raporu **Sentry** servisine (sunucuları Avrupa Birliği'nde)
gönderilir. Raporda yalnızca teknik bilgiler bulunur: hata mesajı, hatanın kodda
nerede oluştuğu, hatadan hemen önce hangi ekranlarda olduğun, cihaz modeli,
işletim sistemi ve uygulama sürümü.

Raporlara adın, e-postan, hesap bilgilerin, IP adresin, ekran görüntüsü veya ses
kaydı **eklenmez**. Bu raporlar reklam ya da kullanıcı takibi için kullanılmaz ve
en geç 90 gün içinde silinir.

### 6. Reklamlar

Uygulamada **Google AdMob** reklamları gösterilir: isteyerek izlediğin ödüllü
reklamlar ve bazı çevrimdışı maçların arasında çıkan geçiş reklamları. Online
maçlarda reklam yoktur.

Reklamı gösterebilmek, kaç kez gösterildiğini saymak ve sahte tıklamaları önlemek
için Google şu verileri toplar: IP adresin (buradan yaklaşık konum tahmin
edilebilir), cihazının reklam kimliği ve benzeri cihaz kimlikleri, gördüğün
reklamlar ve onlarla etkileşimin, uygulama açılışları, çökme ve performans bilgisi.
Google'dan yalnızca **kişiselleştirilmemiş** reklam isteriz: reklamlar ilgi
alanlarına ya da başka uygulamalardaki geçmişine göre seçilmez. Adını, e-postanı,
oyun ilerlemeni ve ses kaydını Google'a reklam için **göndermeyiz**.

Avrupa Ekonomik Alanı, Birleşik Krallık ve İsviçre'de reklamdan önce iznin sorulur;
tercihini **Ayarlar → Gizlilik → "Reklam izin tercihleri"** satırından
değiştirebilirsin. Google'ın verileri nasıl kullandığı:
https://policies.google.com/technologies/partner-sites

Hangi reklam teklifinin görüldüğü ve izlendiği, yukarıdaki kullanım verisinin bir
parçası olarak sunucumuza da yazılır; "Kullanım verisi gönder" kapalıysa yazılmaz.

---

## Toplamadığımız veriler

Kesin (GPS) konum, rehber, çağrı kayıtları, SMS ve diğer uygulamaların listesi gibi
verilere erişmiyoruz. Yukarıda anlatılan Google AdMob dışında üçüncü taraf reklam
ya da analiz izleyicisi kullanmıyoruz (çökme raporları yalnızca hata ayıklama içindir).

---

## Verilerin paylaşıldığı taraflar

| Kime | Ne | Neden |
|---|---|---|
| Supabase (AB) | Anonim kimlik, kullanım verisi, online puan ve takma ad, hesap bilgileri, oyun ilerlemesi, ses kaydı (geçici) | Sunucu ve veritabanı altyapısı |
| OpenAI (ABD) | Ses kaydı | Sesi yazıya çevirmek |
| Sentry (AB) | Çökme raporları (teknik bilgi) | Hataları bulup düzeltmek |
| Google AdMob (ABD ve diğer ülkeler) | IP adresi, reklam kimliği ve cihaz kimlikleri, reklam etkileşimi, uygulama açılışı, çökme ve performans bilgisi | Reklam göstermek, ölçmek ve sahte tıklamayı önlemek |

Bunun dışında hiç kimseyle veri paylaşmıyoruz, satmıyoruz, kiralamıyoruz.

---

## Saklama süresi ve verilerini silme

Hesap açmadıysan: anonim kimliğe bağlı kayıtlar (kullanım verisi, online puan)
oyun istatistiği olarak saklanır ve seni tanımlamaz. Online puanını ve takma
adını sildirmek istersen aşağıdaki e-postaya yazabilirsin.

Hesap açtıysan: **Profilim → Hesabım → "Hesabımı kalıcı olarak sil"** ile
hesabını, profilini, profil fotoğrafını ve bulut yedeğini kalıcı olarak
silebilirsin; online puan kartın da birlikte silinir. İşlem geri alınamaz ve
anında uygulanır.

Uygulamayı silmeden hesabını silmek istersen ya da uygulamaya erişimin yoksa,
yukarıdaki e-posta adresine yazman yeterli — talebini 30 gün içinde
sonuçlandırırız.

---

## Çocukların gizliliği

Uygulama 13 yaş altı çocuklara yönelik değildir ve bilerek 13 yaşından küçük
kişilerden veri toplamayız. Çocuğunuzun bize veri gönderdiğini düşünüyorsanız
yukarıdaki adresten bize ulaşın, kaydı silelim.

---

## Üçüncü taraf içerik

Uygulamadaki futbolcu fotoğrafları ve kariyer bilgileri açık kaynaklardan
derlenmiştir; kaynak listesi uygulama içinde **Profilim → Nasıl Oynanır →
Kaynaklar** bölümünde yer alır. Uygulama hiçbir kulüp, lig, federasyon veya
oyuncuyla resmi bağlantılı değildir.

---

## Değişiklikler

Bu politika değişirse bu sayfadaki "Son güncelleme" tarihi güncellenir. Önemli
bir değişiklik olursa uygulama içinde ayrıca bilgilendiririz.

## İletişim

Soruların için: **KontStudioApps@gmail.com**
