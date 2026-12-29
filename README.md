# İlmek Atölyesi

**Alpha** ve **Normal** arkadaş bilekliği şablonları için çevrimdışı çalışan, **Sıcak Kehribar + Petrol Mavisi** temalı tasarım, önizleme ve dışa aktarım stüdyosu.

![İlmek Atölyesi — Normal Modu Stüdyosu ve Canlı Önizleme](docs/screenshots/01-studyo-normal.png)

## Arayüzden Görüntüler

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/02-giris-desen-secimi.png" alt="Başlangıç ve Hazır Desenler" />
      <br />
      <sub><strong>Başlangıç &amp; Hazır Desenler</strong> — Anadolu yıldızı, Deniz dalgası ve Minik kalplerle tek tıkla başla; kayıtlı projelerine ve üretim araçlarına hızla ulaş</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/03-studyo-alpha-acik-tema.png" alt="Alpha Piksel Stüdyosu (Açık Tema)" />
      <br />
      <sub><strong>Alpha Piksel Stüdyosu (Açık Tema)</strong> — İsim ve motif desenlerini kare ızgarada boya, sağdaki panelde düğüm şablonu ile gerçekçi ip dokusunu anlık izle</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/04-canli-orme.png" alt="Canlı Örme Takibi" />
      <br />
      <sub><strong>Canlı Örme Takibi</strong> — Sıra sırasını kaybetmeden sarı halkadaki düğümü tamamla, hangi iki ipi kullanacağını gör ve ilerlemeni otomatik sakla</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/05-tam-sablon-yan-yana.png" alt="Teknik Şablon ve Gerçekçi Simülatör" />
      <br />
      <sub><strong>Teknik Şablon &amp; Gerçekçi Simülatör</strong> — Düğüm diyagramını ip izleme ve kesintisiz döngü kontrolüyle bitmiş bilekliğin yanında incele</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/06-3b-gorunum.png" alt="3B Bileklik Önizleme" />
      <br />
      <sub><strong>3B Bileklik Önizleme</strong> — Tasarımını düz, halka ya da bilekte döndürerek ip türünü ve bilek çevresi uyumunu örmeden önce dene</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/07-3b-dugum-rehberi.png" alt="3B Düğüm Rehberi" />
      <br />
      <sub><strong>3B Düğüm Rehberi</strong> — FK, BK, FBK ve BFK düğümlerinin nasıl atıldığını farklı kamera açıları ve hızlarda adım adım öğren</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/08-desen-uretici.png" alt="Otomatik Desen Üretici" />
      <br />
      <sub><strong>Otomatik Desen Üretici</strong> — Tarif yazarak veya simetri, zorluk ve renk uyumu ayarlayarak tek tıkla 12 özgün bileklik deseni üret</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/09-disa-aktar-pdf.png" alt="Dışa Aktarma Stüdyosu — A4 PDF" />
      <br />
      <sub><strong>Dışa Aktarma Stüdyosu (A4 PDF)</strong> — Vektörel düğüm şablonunu, renk anahtarını ve ip kesim listesini tek desen ya da kitapçık olarak kaydet</sub>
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

## Lisans ve Üçüncü Taraf Bileşenler

Uygulamada kullanılan açık kaynak kütüphanelerin, gömülü yazı tiplerinin ve Three.js sürümünün lisans bilgileri [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md) dosyasında yer almaktadır.

Uygulama içindeki **DMC®** renk numaraları yalnızca ip rengi uyumluluğu ve referans amaçlıdır; İlmek Atölyesi’nin DMC ile resmi bir bağlantısı yoktur.
