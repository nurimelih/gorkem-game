# Galata Gündüz Turu — Devir notu

## 18 Aralık 2026 itibarıyla durum

Kullanıcı kendi Mac’inde yapay zekâ ve Godot’un yeteneklerini deniyor.
Yayın planı yok. Aktif proje [Godot 4.5.1](galata-godot/project.godot).
Bağımsız HTML sürümünü koru. Görsel hedef stilize gerçekçilik. Poligon
sınırı yok. Öncelik akıcı sürüş, hedef 60 FPS.

- Godot editöründe projeyi açıp F5 ile çalıştır. Enter ile başla.
  I tuşu rotaları ve performansı gösterir. E ile araç değiştir.
- Sabit merkezden uzaklaştıkça yeni mahalleler yüklenir. Virajlar, yokuşlar,
  parklar, meydan ve sahil var. Araçlar, yayalar, kedi ve köpekler hareket eder.
  Motor sesi kapalı kalmalı. Şehir kayıtları ve konuşmalar konuma göre değişir.
- [Godot rehberi](galata-godot/README.md) kontrolleri, model üretimini ve
  dışa aktarımı anlatıyor. GLB ve dokular depoda. Normal çalıştırmada yeniden
  üretme. [detail.mjs](godot-tools/detail.mjs) araç, ağaç, cephe ve karakter
  ayrıntılarını oluşturuyor. Yeniden üretim elle düzenlenen modelleri ezebilir.
- Yol dönüşümünü değiştirirken [city.gd](galata-godot/scripts/city.gd)
  içindeki City.world ile [warp.gdshaderinc](galata-godot/scripts/warp.gdshaderinc)
  içindeki bend_street fonksiyonunu eşleştir. Aksi halde aktörler ve yol ayrışır.

## Doğrulama ve paketleme

Intel i9 ve Radeon Pro 5500M üzerinde son kısa sürüş testinde her bölgede
ısınmadan sonra 110 kare ölçüldü. Tek koşudan çıkan değerler uzun süreli
performans garantisi vermez.

| Bölge | Ortalama FPS | Kare süresi p95 |
| --- | ---: | ---: |
| Galata | 58,0 | 25,0 ms |
| Sahil | 60,4 | 18,9 ms |
| Park | 55,2 | 30,2 ms |

Parkta ara sıra takılma sürüyor. Yeni modelleri aynı pencere boyutunda test et.
Araç değiştirme ve üç fotoğraf görevini tamamlama testi geçti. ZIP’ten çıkarılan
uygulamanın yerel imzası ve açılış testi doğrulandı. Apple noter onayı yok.

Depo kökünden çalıştır. GODOT değişkenini yerel Godot çalıştırılabilir dosyasına
ayarla. Paketleme için aynı sürümün macOS dışa aktarma şablonu gerekir.

```sh
export GODOT=/Applications/Godot.app/Contents/MacOS/Godot
mkdir -p build
"$GODOT" --headless --path galata-godot --import
(cd galata-godot && GALATA_PREVIEWS="$PWD/../build" "$GODOT" --script ../godot-tools/drive_test.gd)
godot-tools/macos.sh
build/Galata.app/Contents/MacOS/Galata --headless -- --smoke
```

Beklenen sonuçlar DRIVE_TEST_OK ve GALATA_SMOKE_OK. Yerel çıktılar
build/Galata.app ve build/Galata-macOS.zip. build/ Git dışında tutuluyor.

## Sonraki deney — Gerçek sokak

Kullanıcının hedeflediği yerde OpenStreetMap adres ve sokak ayrıntıları yetersiz.
Google Maps tercih ediliyor. Henüz konum bağlantısı, API bağlantısı veya
gerçek sokak modeli yok. İlk adım kullanıcıdan Google Maps pinini almak.
Adrese gerek yok. Hedef kesimi ve 3B kapsamını kontrol et.

- [Google Street View yönergesi](https://about.google/brand-resource-center/products-and-services/geo-guidelines/)
  görüntü indirmeyi, ekran görüntüsü almayı, üzerinden çizerek veri üretmeyi
  ve yazılımla bilgi çıkarmayı kısıtlıyor. Kişisel deneme için genel bir
  muafiyet belirtilmiyor.
- Kapsam varsa [Photorealistic 3D Tiles](https://developers.google.com/maps/documentation/tile/3d-tiles)
  ile çevrimiçi görüntüleme denenebilir. Önce uyumlu görüntüleyici, atıflar,
  ücretler ve [API koşullarını](https://cloud.google.com/maps-platform/terms)
  kontrol et. Bu seçenek bağımsız çevrimdışı model çıkarma izni vermiyor.
- Sürüş için kullanıcının kendi çekimleri, ölçüleri veya kendi kroki ve
  tariflerinden kısa bir kesiti ayrı sahnede oluştur. Yol, eğim, kaldırım
  ve çarpışmaları doğruladıktan sonra cephe ayrıntılarına geç.

## Korunan tarayıcı sürümü

Aşağıdaki notlar Three.js ve Web Audio sürümü içindir.

[Galata-Gece-Turu.html](./Galata-Gece-Turu.html) dosyasını Chrome’da veya WebGL 2
destekleyen güncel bir tarayıcıda aç. Oynamak için kurulum, sunucu veya internet
bağlantısı gerekmez.

- **WASD** veya **ok tuşları:** Sür veya yürü. **Boşluk:** El freni.
- **H:** Korna. **E:** Duran araçtan in veya yakındaki kullanılabilir araca bin. Yaya modunda
  sarı harita işaretleri kullanılabilir araçları gösterir. **R**, seni en son
  sürdüğün araca geri götürür.
- **I:** Trafik ve yaya rotalarını göster. **Esc:** Duraklat veya devam et.
- **Telefon:** Ekranın altındaki **Sol/Sağ** ve **Gaz/Fren/Geri** düğmelerine
  basılı tut. Gaz ve yön tuşları aynı anda kullanılabilir. Yürürken **Gaz**
  yerine **İleri** görünür, **Fren** gizlenir. Araç değiştirmek için üstteki
  **İn/Bin** düğmesine dokun.

Merkezde 58 yaya, 14 trafik aracı ve oyuncunun sürebileceği dört araç var:
başlangıç arabası, taksi, station wagon ve sedan. Üç fotoğraf noktası
tamamlandığında bir kartpostal oluşur. Araç değiştirince rotadaki ilerleme
korunur. Motor sesi kaldırıldı. Şehir kayıtları konuma göre değişir.

### HTML’yi doğrudan düzenleme — npm gerekmez

Telefondan çalışırken ana dosya [Galata-Gece-Turu.html](./Galata-Gece-Turu.html).
Dosyayı ajana ver; HTML yapısını, gömülü CSS’i veya okunabilir
`<script id="game-code">` bölümünü doğrudan düzenlesin.
`<script id="three-library">` bölümüne dokunmasın. Düzenlemeden önce bir
yedek al. Dosyayı kaydettikten sonra yerel HTML’de JavaScript çalıştırabilen
bir tarayıcıda yeniden aç. Telefonun dosya uygulaması yalnızca önizleme
gösteriyorsa tarayıcıyı veya HTML editörünün web önizlemesini kullan.

### İsteğe bağlı: Bilgisayarda kaynak kod ve derleme

Ayrı kaynak dosyaları, oyunun derlenebilir bir kopyasıdır. Bilgisayarda yeniden
derlemek **HTML’nin üzerine yazar**. Doğrudan HTML’de yapılan değişiklikleri
derlemeden önce ilgili kaynak dosyalarına aktar.

- [game.js](./galata-night/game.js): Oyun döngüsü, kontroller, araç değiştirme,
  yayalar, trafik ve fotoğraf rotası.
- [streets.js](./galata-night/streets.js) yol merkezlerini ve yakın yapı adalarını hesaplar.
- [world.js](./galata-night/world.js): 3B sahne, modeller, ışıklar ve peyzaj.
- [ambience.js](./galata-night/ambience.js) ve [soundscape.js](./galata-night/soundscape.js) gömülü ortam kayıtlarını konuma göre karıştırır.
- [index.html](./galata-night/index.html) ve [style.css](./galata-night/style.css): Arayüz.

Bu dosyanın bulunduğu dizinden:

```sh
cd galata-night
npm ci
node --test
npm run build
```

Derleme, [Galata-Gece-Turu.html](./Galata-Gece-Turu.html) dosyasını bir üst dizine
yazar. Kayıtların kaynakları ve lisansları [oyun notlarında](./galata-night/README.md) yer alır.
