# Galata · Gündüz Turu

Oyun Godot 4.5.1 ve GDScript ile çalışır. macOS için hazırlanan
[Galata.app](../build/Galata.app) internet bağlantısı veya Godot editörü gerektirmez.
[Tarayıcı sürümü](../Galata-Gece-Turu.html) ayrı bir oyun dosyası olarak kalır.

## İlk sürüş

Enter ile başla. WASD veya oklarla sür. İlk ışık halkası ilk kavşağın
ilerisinde. Sahile gitmek için ilk kavşakta sağa dön, doğuya devam et.
Üç fotoğraf noktasından geçince oyun kartpostalı gösterir.

| Tuş | İşlev |
| --- | --- |
| Boşluk | El freni |
| E | Durduğunda araçtan in veya yakındaki araca bin |
| R | Araçtayken son fotoğraf noktasına, yayayken aracına dön |
| H | Korna |
| I | Trafik ve yaya yollarını göster, kare hızını izle |
| M | Sesi aç veya kapat |
| Esc | Duraklat veya devam et |

Sokak, sahil, meydan ve park kayıtları konuma göre karışır. Oyuncu aracının
motor sesi yoktur. Konuşmalarda işletim sisteminin Türkçe sesi kullanılır.
Türkçe ses yoksa konuşma balonlarına kısa hece sesleri eşlik eder.

## Kaynak ve derleme

Editörde [project.godot](project.godot) dosyasını aç ve F5 ile çalıştır.
Modeller ve sesler proje içinde. Normal geliştirmede Node.js gerekmez.

- [game.gd](scripts/game.gd) kontrolleri, kamerayı, garajı ve fotoğraf rotasını yönetir.
- [city.gd](scripts/city.gd) merkezdeki özgün yapı adalarını ve çevrede konuma
  göre seçilen blokları yükler. [warp.gdshaderinc](scripts/warp.gdshaderinc)
  içindeki yol eğrisini değiştirirken City.world dönüşümünü de güncelle.
- [actors.gd](scripts/actors.gd) araçların yol vermesini, yayaları, hayvanları ve konuşmaları yönetir.
- [hud.gd](scripts/hud.gd) iki boyutlu katmanı ve mini haritayı çizer.
- [sound.gd](scripts/sound.gd) bölgesel ses ve efektleri çalar.
- [credits.txt](credits.txt) görsel ve ses kaynaklarını içerir.

Godot 4.5.1 için standart macOS dışa aktarma şablonunu kurduktan sonra,
ana depo dizininden şu komutları çalıştırabilirsin.

```sh
export GODOT=/Applications/Godot.app/Contents/MacOS/Godot
godot-tools/macos.sh
build/Galata.app/Contents/MacOS/Galata --headless -- --smoke
```

Test oyun akışını otomatik çalıştırır ve başarı durumunda GALATA_SMOKE_OK
yazar. Paketleme komutu yerel kullanım için ad hoc imza atar. Bu paket
Apple Developer ID ile imzalanmadı ve Apple noter onayından geçmedi.
İnternetten dağıtılan kopyalarda Gatekeeper uyarısı çıkabilir.

## Model aktarımı ve platformlar

GLB dosyalarında ağlar, renkler, UV koordinatları ve hareketli eklemler bulunur.
Fotoğraf dokuları ayrı dosyalardır. Malzeme adları textures dizinindeki dosya
adlarına karşılık gelir. Godot malzemeleri açılışta bunları bağlar.
CAD veya başka bir motorda da bu malzemeleri bağlamak gerekir.

Kaynak Three.js modelleri değişirse dönüştürücüyü ana dizinden çalıştır.
Bu işlem Godot'un üretilmiş modellerini, dokularını ve city.json dosyasını
yeniler. Godot kaynaklarında elle yaptığın model düzenlemelerini önce sakla.

```sh
npm ci --prefix galata-night
npm ci --prefix godot-tools
npm run bake --prefix godot-tools
python3 godot-tools/tones.py
```

Dönüştürücü HTML veya JavaScript dosyalarının üzerine yazmaz.
Merkez modelleri kaynak oyundan alınır. Çevredeki mahalleler on farklı
konut adası, park, meydan ve dokuz kıyı parçasından yeniden birleştirilir.
Bu nedenle merkez dışındaki binalar tarayıcıdakiyle aynı sırada olmayabilir.

Şu anki dışa aktarma profili macOS içindir. Windows, Linux, Android, iOS
ve web için [Godot dışa aktarma rehberini](https://docs.godotengine.org/en/stable/tutorials/export/index.html)
izleyerek ilgili şablonu kur ve ayrı profil ekle. Her profilde assets/city.json
ve credits.txt dosyalarını dahil et. Dokunmatik kontroller ve ekran yerleşimi
gerçek telefonlarda henüz denenmedi.

## Stilize modeller ve akıcılık

[detail.mjs](../godot-tools/detail.mjs) Godot'a özgü araç kaportalarını, karakterleri,
ağaçları ve cephe ayrıntılarını oluşturur. Bunlar oyun açılırken yeniden üretilmez.
Tekerlek ve uzuvlar ayrı eklemler olarak GLB'ye yazılır. Dalların çevresindeki ince
yapraklar ortak bir saydamlık maskesi kullanır. Araç camı, boya ve stop lambaları
[vehicle.gdshader](scripts/vehicle.gdshader) ile çizilir. Şehir geometrisinin
yol eğrisini ve hareketli nesnelerin dönüşümünü [city.gd](scripts/city.gd) yönetir.

Godot içe aktarımında uzak ayrıntı seviyelerini ve dokuların mipmap ayarlarını
koru. Üç rotada sürüş denemesi yapmak için proje dizininde şu komutu çalıştır.

```sh
GALATA_PREVIEWS="$PWD/../build" "$GODOT" --script ../godot-tools/drive_test.gd
```

Test her rota için ısınmanın ardından 110 kare ölçer. Ortalama FPS ve kare
sürelerinin 95. yüzdelik değerini yazar. Pencerenin odağını değiştirmek
ve arka planda ağır işler çalıştırmak sonuçları etkileyebilir.
