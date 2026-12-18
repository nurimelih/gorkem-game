# Galata: Gündüz Turu — Devir Notu

Bu oyun, Görkem için Three.js ve Web Audio ile hazırlanmış bağımsız bir tarayıcı
oyunudur. Çalışmaya bu dizinde devam et; ayrı bir proje olan Anser deposuna
dokunma. Yarım kalan iş yok.

## Nasıl oynanır?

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
korunur. Motor sesi gaza ve sanal vites geçişlerine tepki verir.

## HTML’yi doğrudan düzenleme — npm gerekmez

Telefondan çalışırken ana dosya [Galata-Gece-Turu.html](./Galata-Gece-Turu.html).
Dosyayı ajana ver; HTML yapısını, gömülü CSS’i veya okunabilir
`<script id="game-code">` bölümünü doğrudan düzenlesin.
`<script id="three-library">` bölümüne dokunmasın. Düzenlemeden önce bir
yedek al. Dosyayı kaydettikten sonra yerel HTML’de JavaScript çalıştırabilen
bir tarayıcıda yeniden aç. Telefonun dosya uygulaması yalnızca önizleme
gösteriyorsa tarayıcıyı veya HTML editörünün web önizlemesini kullan.

## İsteğe bağlı: Bilgisayarda kaynak kod ve derleme

Ayrı kaynak dosyaları, oyunun derlenebilir bir kopyasıdır. Bilgisayarda yeniden
derlemek **HTML’nin üzerine yazar**. Doğrudan HTML’de yapılan değişiklikleri
derlemeden önce ilgili kaynak dosyalarına aktar.

- [game.js](./galata-night/game.js): Oyun döngüsü, kontroller, araç değiştirme,
  yayalar, trafik ve fotoğraf rotası.
- [streets.js](./galata-night/streets.js) yol merkezlerini ve yakın yapı adalarını hesaplar.
- [world.js](./galata-night/world.js): 3B sahne, modeller, ışıklar ve peyzaj.
- [engine-audio.js](./galata-night/engine-audio.js): Motor sesinin üretimi ve vites davranışı.
- [index.html](./galata-night/index.html) ve [style.css](./galata-night/style.css): Arayüz.

Bu dosyanın bulunduğu dizinden:

```sh
cd galata-night
npm ci
node --test
npm run build
```

Derleme, [Galata-Gece-Turu.html](./Galata-Gece-Turu.html) dosyasını bir üst dizine
yazar. Motor, yol ağı ve canlıların tepkilerine yönelik 13 test geçti. Chrome’da fotoğraf ilerlemesini
koruyarak araç değiştirme, motorun gaza tepkisi, yaya modunda motorun susması ve
sesi kapatma doğrulandı. Chrome telefon emülasyonunda iki parmakla gaz ve
dönüş, fren ve araçtan inip binme de denendi.
