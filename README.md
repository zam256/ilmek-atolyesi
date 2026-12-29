# İlmek Atölyesi

**Alpha** ve **Normal** arkadaş bilekliği şablonları için çevrimdışı çalışan, **Sıcak Kehribar + Petrol Mavisi** temalı tasarım, önizleme ve dışa aktarım stüdyosu.

![İlmek Atölyesi — Normal Modu Stüdyosu ve Canlı Önizleme](docs/screenshots/01-studyo-normal.png)

## Arayüzden Görüntüler

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/02-giris-desen-secimi.png" alt="Başlangıç ve Hazır Desenler" />
      <br />
      <sub><strong>Başlangıç &amp; Hazır Desenler</strong> — Hazır motiflerle hızlı başlangıç ve proje kısayolları</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/03-studyo-alpha-acik-tema.png" alt="Alpha Piksel Stüdyosu (Açık Tema)" />
      <br />
      <sub><strong>Alpha Piksel Stüdyosu (Açık Tema)</strong> — Izgara editörü ve canlı önizleme</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/04-canli-orme.png" alt="Canlı Örme Takibi" />
      <br />
      <sub><strong>Canlı Örme Takibi</strong> — Adım adım düğüm ilerlemesi ve otomatik kayıt</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/05-tam-sablon-yan-yana.png" alt="Teknik Şablon ve Gerçekçi Simülatör" />
      <br />
      <sub><strong>Teknik Şablon &amp; Gerçekçi Simülatör</strong> — Düğüm diyagramı ve ip dokusu yan yana</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/06-3b-gorunum.png" alt="3B Bileklik Önizleme" />
      <br />
      <sub><strong>3B Bileklik Önizleme</strong> — Düz, halka ve bilekte etkileşimli 3B görünüm</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/07-3b-dugum-rehberi.png" alt="3B Düğüm Rehberi" />
      <br />
      <sub><strong>3B Düğüm Rehberi</strong> — FK / BK / FBK / BFK için adım adım 3B animasyon</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/08-desen-uretici.png" alt="Otomatik Desen Üretici" />
      <br />
      <sub><strong>Otomatik Desen Üretici</strong> — Tarif, simetri ve renk uyumuyla galeri üretimi</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/09-disa-aktar-pdf.png" alt="Dışa Aktarma Stüdyosu — A4 PDF" />
      <br />
      <sub><strong>Dışa Aktarma Stüdyosu (A4 PDF)</strong> — Vektörel düğüm şablonu, tema ve kitapçık çıktısı</sub>
    </td>
  </tr>
</table>

## Özellikler

- **Alpha Modu:** Hızlı kare çizim editörü ve **BraceletBook** tarzı düğüm & ip yolu şablonu (üstte dikey baz ip ilmekleri, kenardan giren `A/B/C...` motif şeritleri, yuvarlak düğümler içinde vektör `→`/`←` okları ve 60 FPS hover ip takibi).
- **Normal Modu:** Kenar kenara oturan **45° çapraz baklava karo editörü**, boyalı renklerden otomatik `FK`/`BK`/`FBK`/`BFK` düğüm ve başlangıç ip dizilimi çözücüsü (`normalSolver`), üstte sürükle-bırak başlangıç ip sırası ve 60 FPS ip takibi.
- **Stüdyo İçi Canlı Önizleme:** Sekme değiştirmeden **Düğüm Şablonu**, **Gerçekçi Prosedürel İp Dokulu Bileklik**, ikisi yan yana ve etkileşimli **3B** görünümü (`Gerçekçi | Şablon | İkisi | 3B`).
- **Canlı Örme Takibi:** Düğüm düğüm ilerleme, aktif sarı halka vurgusu, ip yönü kartı ve kayıtlı projelerde ilerlemenin otomatik saklanması.
- **3B Görünüm & 3B Düğüm Rehberi:** Düz, halka ve bilekte 3B bileklik önizlemesinin yanında `FK` / `BK` / `FBK` / `BFK` düğümlerini adım adım gösteren etkileşimli 3B animasyon rehberi.
- **Otomatik Desen Üretici & Fotoğraftan Desen:** Desen ailesi, simetri, zorluk, renk uyumu veya metin tarifiyle toplu desen galerisi üretimi ve görsellerden desen dönüştürme.
- **Bilek Ölçüsü & İp Kesim Hesaplayıcı:** Seçilen bilek çevresine ve düğüm sıklığına göre tam boy şablon hesabı ve her ip için ayrı kesim uzunluğu listesi.
- **Açık / Koyu Tema ve Tek Merkezli Arayüz:** Sıcak Kehribar + Petrol Mavisi paletiyle açık ve koyu tema desteği, ince üst adım çubuğu, açılır `Projeler` (IndexedDB / Dexie, JSON içe aktarım) ve `Dışa Aktar` çekmeceleri.
- **Dışa Aktarım:** Yüksek çözünürlüklü PNG (`1x–4x` ve 3B görsel), vektörel SVG ve A4 PDF (açık/koyu/siyah-beyaz tema, tek desen veya kitapçık).
- **Çevrimdışı Masaüstü (Electron):** Portsuz `app://ilmek-atolyesi` protokolü, gömülü `@fontsource` fontları, pencere durumu hafızası ve yerel **Kaydet** iletişim kutusu.

## Desen araçları

Stüdyo’da Özellikler panelinin üst kısmında üç araç bulunur.

- **Yazıdan bileklik** Türkçe büyük harfler, sayılar ve küçük sembollerle 120 sıraya kadar yeni bir Alpha projesi oluşturur.
- **Akıllı renk değiştirme** paletten başka bir renk seçer, iki rengi takas eder veya özel bir ton uygular. Normal şablonda düğüm yönleri korunur.
- **Örme hata kontrolü** şablon yapısını, ip renklerini ve tekrar uyumunu inceler.

Dosya kaydetmek için **Dışa Aktar** (5) kullanılır. 3B görseller PNG bölümündedir. PDF → Desen kitapçığı ile projeleri seçip sıralayabilir, içindekiler ve örme çizelgeleriyle birlikte kaydedebilirsiniz.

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
