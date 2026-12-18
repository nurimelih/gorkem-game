# Galata // Gündüz Turu

Görkem için Three.js ile yapılmış bağımsız bir 3B gündüz sürüşü oyunu. Mahalle,
Galata Kulesi çevresindeki sokaklardan esinlenerek tasarlandı; gerçek sokak
planının birebir kopyası değil.

## Oynama ve kontroller

[Galata-Gece-Turu.html](../Galata-Gece-Turu.html) dosyasını WebGL 2 destekleyen
güncel bir tarayıcıda aç. Sunucu, hesap, internet veya npm gerekmez.

- **Bilgisayar:** **WASD** veya **ok tuşları** ile sür veya yürü. **Boşluk** el
  frenidir. **H** ile korna çal. Durduğunda **E** ile in; yakındaki bir araca yine **E** ile bin.
  Yürürken **R**, seni son sürdüğün araca döndürür.
- **Telefon:** Alttaki **Sol/Sağ** ve **Gaz/Fren/Geri** düğmelerine basılı tut.
  Üstteki **İn/Bin** düğmesine dokunarak araçtan inebilir veya araca binebilirsin.
  Yürürken **Gaz** yerine **İleri** görünür.
- Yaya modunda sarı harita işaretleri binebileceğin araçları gösterir.
  Araç değiştirince fotoğraf rotasındaki ilerleme korunur.

## Serbest keşif

Galata Kulesi ve üç fotoğraf noktası merkezde kalır. Rotadan çıkıp
istediğin yönde ilerleyebilirsin. Sarı nokta hedefin yönünü gösterir.
Araçtayken **R** son fotoğraf noktasına veya başlangıca döndürür.

[streets.js](./streets.js) merkez dışındaki sokak aralıklarını ve yapı
adalarını konuma göre belirler. Yakındaki binalar, ağaçlar ve yollar yeniden
oluşturulur. Uzaktaki yapı adaları sahneden çıkarılır. Araç ve yaya modelleri
yeni rotalarda tekrar kullanılır.

Mini haritada yeşil alanlar parkları, turuncu alanlar çeşmeli meydanları,
mavi alanlar denizi gösterir. İlk kavşakta sağa dönüp doğuya devam edersen
sahile ulaşırsın. Yokuşlar hızlanmayı etkiler. Virajlarda direksiyonu kullan.

## Şehir nasıl hareket ediyor?

- [landscape.js](./landscape.js) yol ağını ve gölgeleri aynı eğriye taşır.
  [streets.js](./streets.js) içindeki koordinat dönüşümüyle birlikte güncelle.
- [reactions.js](./reactions.js) yayalar, kediler ve köpekler için araçların
  yönü ve hızına göre kaçış alanı arar. Kaçamayanlar araç geçene kadar yerde kalır.
- [ambience.js](./ambience.js) ortam kayıtlarını ve ses efektlerini çalar.
  [talk.js](./talk.js) yakın yayaların konuşmalarını balonlarda gösterir.
  Tarayıcı yerel bir Türkçe ses sunuyorsa diyalogları seslendirir.
  Aksi hâlde karakterlerin hece benzeri sesleri duyulur.


- [world.js](./world.js) binaları, kuleyi, arabaları ve yayaları 3B şekillerden
  oluşturur. Sedan, station wagon ve taksilerin farları, jantları ve plakaları
  vardır. Ağaçlar ve binalar güneşin yönüne göre gölge düşürür.
- [game.js](./game.js) her karede kontrolleri okur, şehri ve aracı günceller,
  sonra sahneyi çizer. Trafik belirli rotaları izler ve önünde araç varsa
  yavaşlar. Yayalar iki hedef arasında yürür. Bu rotaları görmek için **I**
  tuşuna bas veya **◎** düğmesine dokun.
- [soundscape.js](./soundscape.js) park, meydan ve kıyıya olan uzaklığa göre
  kayıtların seviyesini ayarlar. Oyuncu aracının motor sesi kapalıdır.

## Ortam kayıtları

Freesound kayıtlarından kısa bölümler alındı, filtrelendi, ses seviyeleri
dengelendi ve kesintisiz döngüler için tek kanallı MP3 olarak HTML içine gömüldü.

- [İstanbul sokağı](https://freesound.org/people/fielastro/sounds/250507/) — fielastro, CC0
- [Boğaziçi Üniversitesi kafeteryası](https://freesound.org/people/sonically_sound/sounds/625112/) — sonically_sound, CC0
- [Parkta kuş sesleri](https://freesound.org/people/WhisperingEarth/sounds/799143/) — WhisperingEarth, CC0
- [Small Harbor Ambiance](https://freesound.org/people/micmussfilm/sounds/848489/) — Micmuss Film Entertainment, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

## Düzenleme ve derleme

Telefondan [tek HTML dosyasını](../Galata-Gece-Turu.html) doğrudan düzenle.
Oyunun okunabilir JavaScript kodu `game-code` bölümündedir. `three-library`
bölümünü değiştirme. Ayrıntılar [devir notunda](../HANDOFF.md).

Bilgisayarda örneğin [game.js](./game.js) içindeki `available` listesinde
`color: 0x9b344b` değerini değiştirerek başlangıç arabasının rengini
değiştirebilirsin. Node.js ve npm yüklüyse bu dizinde:

```sh
npm ci
node --test
npm run build
```

Derleme, bir üst dizindeki [Galata-Gece-Turu.html](../Galata-Gece-Turu.html)
dosyasının üzerine yazar. Doğrudan HTML’de yaptığın değişiklikleri önceden
kaynak dosyalarına aktar.

## Cephe ve zemin dokuları

Poly Haven'ın CC0 dokuları [Beige Wall](https://polyhaven.com/a/beige_wall_001),
[Red Brick](https://polyhaven.com/a/red_brick_03) ve
[Wall Bricks Plaster](https://polyhaven.com/a/wall_bricks_plaster)
derlemede HTML dosyasına gömülür.

Yol ve kaldırım için [Asphalt 02](https://polyhaven.com/a/asphalt_02) ve
[Concrete Pavers](https://polyhaven.com/a/concrete_pavers) kullanılır (Poly Haven, CC0).
