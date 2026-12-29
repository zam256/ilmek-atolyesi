# İlmek Atölyesi

**Alpha** ve **Normal** arkadaş bilekliği şablonları için çevrimdışı çalışan, **Sıcak Kehribar + Petrol Mavisi** temalı tasarım, önizleme ve dışa aktarım stüdyosu.

## Özellikler

- **Alpha Modu:** Hızlı kare çizim editörü ve **BraceletBook** tarzı düğüm & ip yolu şablonu (üstte dikey baz ip ilmekleri, kenardan giren `A/B/C...` motif şeritleri, yuvarlak düğümler içinde vektör `→`/`←` okları ve 60 FPS hover ip takibi).
- **Normal Modu:** Kenar kenara oturan **45° çapraz baklava karo editörü**, boyalı renklerden otomatik `FK`/`BK`/`FBK`/`BFK` düğüm ve başlangıç ip dizilimi çözücüsü (`normalSolver`), üstte sürükle-bırak başlangıç ip sırası ve 60 FPS ip takibi.
- **Stüdyo İçi Canlı Önizleme:** Sekme değiştirmeden hem **Düğüm Şablonu** hem **Gerçekçi Prosedürel İp Dokulu Bileklik** önizlemesi (`Gerçekçi | Şablon | İkisi`).
- **Tek Merkezli Arayüz:** İnce üst bar (`Stüdyo | Tam Şablon`), açılır `Kütüphane` (IndexedDB / Dexie, 4 hazır şablon, JSON içe/dışa aktarım) ve `Dışa Aktar` çekmeceleri.
- **Dışa Aktarım:** Yüksek çözünürlüklü PNG (`1x–4x`), vektörel SVG, Web Worker tabanlı animasyonlu **GIF** (`modern-gif`) ve **WebM** video (`Satır Satır`, `Düğüm Düğüm`, `Vitrin`).
- **Çevrimdışı Masaüstü (Electron):** Portsuz `app://ilmek-atolyesi` protokolü, gömülü `@fontsource` fontları, pencere durumu hafızası ve yerel **Kaydet** iletişim kutusu.

## Geliştirme ve Masaüstü Komutları

```bash
npm install
npm run dev           # Web geliştirme sunucusu (http://localhost:5173)
npm run typecheck     # TypeScript kontrolü
npm run build         # Web üretim derlemesi
npm run start         # Electron masaüstü uygulamasını başlat
./baslat.sh           # Linux başlatıcı betiği
npm run test:electron # Otomatik Electron smoke testi
```

## Paketleme (Linux ve Windows)

```bash
npm run build:linux   # AppImage ve deb -> release/
npm run build:win     # NSIS kurulum ve portable exe -> release/
```

`v*` etiketleri gönderildiğinde GitHub Actions (`.github/workflows/release.yml`) **Linux** (`ubuntu-latest`) ve **Windows** (`windows-latest`) kurulum paketlerini otomatik olarak derleyip GitHub Release'e yükler. (macOS hedefi içermez.)

## Çevrimdışı sesli örme

Tam Şablon → Canlı Örme ekranında **Anlatım** talimatları okur. Mikrofon simgesine tıklayıp **Dinliyor** durumunu bekleyin. “Devam”, “geri”, “tekrar”, “hangi sıra”, “ne kadar kaldı” veya “sırayı bitir” diyebilirsiniz. Ayarlarda diğer komutları görebilir, “Asistan” ön ekini etkinleştirebilirsiniz. “Dur” dinlemeyi yalnızca “başla” komutuyla sınırlar. Mikrofonu tamamen kapatmak için simgesine tekrar basın veya ekrandan çıkın.

Ses tanıma cihazda çalışır. Mikrofon kaydı saklanmaz. Sesli talimatlar hazır Türkçe parçalardan oluşturulur. Renk adları yaklaşık eşleşmelerdir. Dağıtım dosyaları ve lisanslar [public/voice](public/voice/NOTICE.txt) içindedir. Vite bunları paketleme sırasında dist/voice dizinine kopyalar. Kurulumdan sonra model indirme veya API anahtarı gerekmez.
