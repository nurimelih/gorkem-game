# Galata // Gece Turu

Görkem için Three.js ile yapılmış bağımsız bir 3B gece sürüşü oyunu. Mahalle,
Galata Kulesi çevresindeki sokaklardan esinlenerek tasarlandı; gerçek sokak
planının birebir kopyası değil.

## Oynama ve kontroller

[Galata-Gece-Turu.html](../Galata-Gece-Turu.html) dosyasını WebGL 2 destekleyen
güncel bir tarayıcıda aç. Sunucu, hesap, internet veya npm gerekmez.

- **Bilgisayar:** **WASD** veya **ok tuşları** ile sür veya yürü. **Boşluk** el
  frenidir. Durduğunda **E** ile in; yakındaki bir araca yine **E** ile bin.
  Yürürken **R**, seni son sürdüğün araca döndürür.
- **Telefon:** Alttaki **Sol/Sağ** ve **Gaz/Fren/Geri** düğmelerine basılı tut.
  Üstteki **İn/Bin** düğmesine dokunarak araçtan inebilir veya araca binebilirsin.
  Yürürken **Gaz** yerine **İleri** görünür.
- Yaya modunda sarı harita işaretleri binebileceğin araçları gösterir.
  Araç değiştirince fotoğraf rotasındaki ilerleme korunur.

## Şehir nasıl hareket ediyor?

- [world.js](./world.js) binaları, kuleyi, arabaları ve yayaları 3B şekillerden
  oluşturur. Sedan, station wagon ve taksilerin farları, jantları ve plakaları
  vardır. Yansımaları ikinci bir kamera çizer.
- [game.js](./game.js) her karede kontrolleri okur, şehri ve aracı günceller,
  sonra sahneyi çizer. Trafik belirli rotaları izler ve önünde araç varsa
  yavaşlar. Yayalar iki hedef arasında yürür. Bu rotaları görmek için **I**
  tuşuna bas veya **◎** düğmesine dokun.
- Web Audio motor, yağmur ve fotoğraf seslerini üretir. [engine-audio.js](./engine-audio.js)
  egzoz darbelerini filtrelenmiş hava emiş sesiyle birleştirir. Hız, gaz ve sanal
  vites geçişleri ses üzerinde etkilidir; sürüş davranışını değiştirmez.
  Harici ses veya görsel dosyası gerekmez.

## Düzenleme ve derleme

Telefondan [tek HTML dosyasını](../Galata-Gece-Turu.html) doğrudan düzenle.
Oyunun okunabilir JavaScript kodu `game-code` bölümündedir. `three-library`
bölümünü değiştirme. Ayrıntılar [devir notunda](../HANDOFF.md).

Bilgisayarda örneğin [game.js](./game.js) içindeki `makeGarage()` fonksiyonunda
`color: 0x9b344b` değerini değiştirerek başlangıç arabasının rengini
değiştirebilirsin. Node.js ve npm yüklüyse bu dizinde:

```sh
npm ci
node --test engine-audio.test.js
npm run build
```

Derleme, bir üst dizindeki [Galata-Gece-Turu.html](../Galata-Gece-Turu.html)
dosyasının üzerine yazar. Doğrudan HTML’de yaptığın değişiklikleri önceden
kaynak dosyalarına aktar.
