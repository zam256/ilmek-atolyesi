import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ImagePlus, RotateCcw, RotateCw, Upload } from 'lucide-react';
import { renderRealisticBracelet } from '../../core/canvasRenderer';
import { convertPhoto, KNOT_HEIGHT, modes, removeBackdrop } from '../../core/photoPattern';
import { CURATED_PALETTES } from '../../data/palettes';
import { useProjectStore } from '../../store/useProjectStore';
import { ThemedSelect } from '../ui/ThemedSelect';
import { ColorSwatchButton } from '../studio/ColorPalettePicker';
import './photo.css';

const dmcColors = [...new Map(CURATED_PALETTES.flatMap(p => p.swatches)
  .filter(color => color.code).map(color => [color.code, color])).values()];

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas.getContext('2d', { willReadFrequently: true })!;
}

const initialFrame = { zoom: 100, x: 0, y: 0 };
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

interface RangeProps {
  label: string;
  min: number;
  max: number;
  value: number;
  change: (value: number) => void;
}

function Range({ label, min, max, value, change }: RangeProps) {
  return (
    <label className="photo-range">
      <span>{label}</span><b>{value}</b>
      <input type="range" min={min} max={max} value={value}
        onChange={event => change(event.target.valueAsNumber)} />
    </label>
  );
}

function Preview({ title, canvas, pixelated = false }: {
  title: string; canvas: HTMLCanvasElement; pixelated?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.replaceChildren(canvas);
  }, [canvas]);
  return (
    <figure>
      <figcaption>{title}</figcaption>
      <div ref={ref} className={pixelated ? 'photo-pixels' : ''} />
    </figure>
  );
}

export function PhotoTab() {
  const project = useProjectStore(s => s.project);
  const theme = useProjectStore(s => s.theme);
  const createProject = useProjectStore(s => s.createNewProject);
  const fileInput = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const [title, setTitle] = useState('');
  const [rotation, setRotation] = useState(0);
  const [frame, setFrame] = useState(initialFrame);
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [remove, setRemove] = useState(false);
  const [tolerance, setTolerance] = useState(32);
  const [background, setBackground] = useState('#ffffff');
  const [cols, setCols] = useState(24);
  const [manualRows, setManualRows] = useState<number | null>(null);
  const [mode, setMode] = useState<keyof typeof modes>('balanced');
  const [count, setCount] = useState(modes.balanced.colors);
  const [paletteId, setPaletteId] = useState('auto');
  const [dither, setDither] = useState(false);
  const [base, setBase] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function openFile(file?: File) {
    if (!file || busy) return;
    const id = ++request.current;
    setLoading(true);
    setError('');
    try {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        throw new Error('PNG, JPEG veya WebP biçiminde bir görsel seçin.');
      }
      if (file.size > 25 * 1024 * 1024) {
        throw new Error('Görsel dosyası çok büyük (en fazla 25 MB desteklenir).');
      }
      const bitmap = await createImageBitmap(file);
      try {
        if (id !== request.current) return;
        const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
        const ctx = surface(bitmap.width * scale, bitmap.height * scale);
        ctx.drawImage(bitmap, 0, 0, ctx.canvas.width, ctx.canvas.height);
        setSource(ctx.canvas);
      } finally {
        bitmap.close();
      }
      setTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 80));
      setFrame(initialFrame);
      setManualRows(null);
      setRotation(0);
      setBrightness(0);
      setContrast(0);
      setBase('');
      setRemove(false);
    } catch (err) {
      if (id === request.current) setError(err instanceof Error && !(err instanceof DOMException)
        ? err.message : 'Görsel açılamadı. Başka bir dosya deneyin.');
    } finally {
      if (id === request.current) setLoading(false);
    }
  }

  const prepared = useMemo(() => {
    if (!source || !remove) return source;
    const ctx = surface(source.width, source.height);
    ctx.drawImage(source, 0, 0);
    const pixels = ctx.getImageData(0, 0, source.width, source.height);
    removeBackdrop(pixels, tolerance);
    ctx.putImageData(pixels, 0, 0);
    return ctx.canvas;
  }, [source, remove, tolerance]);

  const width = prepared ? (rotation % 180 ? prepared.height : prepared.width) : 1;
  const height = prepared ? (rotation % 180 ? prepared.width : prepared.height) : 1;
  const rows = manualRows ?? clamp(Math.round(cols * height / width / KNOT_HEIGHT), 4, 120);
  const crop = useMemo(() => {
    if (!prepared) return null;
    const ratio = cols / (rows * KNOT_HEIGHT);
    const ctx = surface(900 * Math.min(1, ratio), 900 / Math.max(1, ratio));
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    const scaleToFit = Math.min(w / width, h / height);
    const scaleToFill = Math.max(w / width, h / height);
    const scale = (manualRows === null ? scaleToFit : scaleToFill) * frame.zoom / 100;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
    ctx.translate(w / 2 - (width * scale - w) * frame.x / 200,
      h / 2 - (height * scale - h) * frame.y / 200);
    ctx.rotate(rotation * Math.PI / 180);
    ctx.scale(scale, scale);
    ctx.filter = `brightness(${100 + brightness}%) contrast(${100 + contrast}%)`;
    ctx.drawImage(prepared, -prepared.width / 2, -prepared.height / 2);
    const sample = surface(cols, rows);
    sample.imageSmoothingQuality = 'high';
    sample.drawImage(ctx.canvas, 0, 0, cols, rows);
    return { image: ctx.canvas, pixels: sample.getImageData(0, 0, cols, rows) };
  }, [prepared, cols, rows, width, height, manualRows, rotation, brightness, contrast, background, frame]);

  const threads = useMemo(() => {
    if (paletteId === 'project') return project.palette;
    if (paletteId === 'dmc') return dmcColors;
    return CURATED_PALETTES.find(p => p.id === paletteId)?.swatches ?? [];
  }, [paletteId, project.palette]);
  const maxColors = threads.length ? Math.min(24, threads.length) : 24;
  const result = useMemo(() => {
    if (!crop) return null;
    const pattern = convertPhoto(crop.pixels, mode, Math.min(count, maxColors), threads, dither);
    const colors = new Map(pattern.palette.map(item => [item.id, item.hex]));
    const grid = surface(cols * 14, rows * 12);
    pattern.alpha.grid.forEach((line, y) => line.forEach((id, x) => {
      grid.fillStyle = colors.get(id)!;
      grid.fillRect(x * 14, y * 12, 14, 12);
    }));
    return { ...pattern, grid: grid.canvas };
  }, [crop, mode, count, maxColors, threads, dither, cols, rows]);

  const alpha = useMemo(() => {
    if (!result) return null;
    return result.palette.some(color => color.id === base)
      ? { ...result.alpha, baseColorId: base } : result.alpha;
  }, [result, base]);
  const bracelet = useMemo(() => {
    if (!result || !alpha) return null;
    const ctx = surface(520, 720);
    renderRealisticBracelet(ctx, { ...project, patternType: 'alpha', alpha, palette: result.palette }, {
      theme, width: 520, height: 720, repeatCount: 1, orientation: 'vertical',
      showTassels: true, showShadow: true, showBackdrop: false,
    });
    return ctx.canvas;
  }, [result, alpha, project, theme]);

  async function save() {
    if (!result || !alpha || busy || loading) return;
    setBusy(true);
    setError('');
    request.current++;
    try {
      await createProject('alpha', title.trim() || 'Fotoğraftan Alpha', { alpha, palette: result.palette });
      setSource(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Şablon kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  }

  const browse = () => fileInput.current?.click();
  return (
    <section className="photo-tab" aria-label="Fotoğraftan şablon"
      onDragOver={event => event.preventDefault()}
      onDrop={event => { event.preventDefault(); void openFile(event.dataTransfer.files[0]); }}>
      <input hidden ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp"
        onChange={event => { void openFile(event.target.files?.[0]); event.target.value = ''; }} />
      {error && <p role="alert">{error}</p>}
      {!crop || !result || !alpha || !bracelet ? (
        <button className="photo-drop focus-ring" type="button" onClick={browse}>
          <ImagePlus size={44} className="text-[var(--amber-text)]" />
          <h1>Fotoğraftan Alpha şablonu</h1>
          <span>Görseli buraya sürükle veya bilgisayarından seç.</span>
          <strong className="photo-primary"><Upload size={16} /> Görsel seç</strong>
          <small>PNG · JPEG · WebP</small>
        </button>
      ) : (
        <div className="photo-layout">
          <aside className="glass-panel">
            <div className="photo-line">
              <h2>Görsel ayarları</h2>
              <button className="photo-tool" onClick={browse}>Görseli değiştir</button>
            </div>
            <div className="photo-modes">
              {(Object.keys(modes) as Array<keyof typeof modes>).map(key => (
                <button key={key} aria-pressed={mode === key} onClick={() => {
                  setMode(key);
                  setCount(modes[key].colors);
                  setDither(false);
                }}>{modes[key].name}</button>
              ))}
            </div>
            <Range label="İp sayısı" min={4} max={48} value={cols} change={setCols} />
            <Range label="Sıra sayısı" min={4} max={120} value={rows} change={setManualRows} />
            <label><input type="checkbox" checked={manualRows === null}
              onChange={e => setManualRows(e.target.checked ? null : rows)} /> Sıra sayısını görsele uydur</label>
            <h3>Renk eşleştirme</h3>
            <ThemedSelect
              ariaLabel="Renk kaynağı"
              value={paletteId}
              options={[
                { value: 'auto', label: 'Fotoğraftan renk çıkar' },
                { value: 'project', label: `Açık proje · ${project.title}` },
                { value: 'dmc', label: 'Atölyedeki DMC renkleri' },
                ...CURATED_PALETTES.map((p) => ({ value: p.id, label: p.name })),
              ]}
              onChange={(next) => { setPaletteId(next); setBase(''); }}
              className="photo-select w-full"
            />
            <Range label="En fazla renk" min={Math.min(2, maxColors)} max={maxColors}
              value={Math.min(count, maxColors)} change={setCount} />
            <label><input type="checkbox" checked={dither} onChange={e => setDither(e.target.checked)} /> Noktalı gölgeleme (dithering)</label>
            <div className="photo-line">
              <h3>Kırpma ve ışık</h3>
              <button aria-label="Sola döndür" className="photo-tool" onClick={() => { setRotation((rotation + 270) % 360); setFrame(initialFrame); }}><RotateCcw size={16} /></button>
              <button aria-label="Sağa döndür" className="photo-tool" onClick={() => { setRotation((rotation + 90) % 360); setFrame(initialFrame); }}><RotateCw size={16} /></button>
            </div>
            <Range label="Yakınlaştırma (%)" min={100} max={500} value={frame.zoom} change={zoom => setFrame({ ...frame, zoom })} />
            {(frame.zoom > 100 || manualRows !== null) && <>
              <Range label="Yatay konum" min={-100} max={100} value={frame.x} change={x => setFrame({ ...frame, x })} />
              <Range label="Dikey konum" min={-100} max={100} value={frame.y} change={y => setFrame({ ...frame, y })} />
            </>}
            <Range label="Parlaklık" min={-70} max={70} value={brightness} change={setBrightness} />
            <Range label="Kontrast" min={-70} max={100} value={contrast} change={setContrast} />
            <label><input type="checkbox" checked={remove} onChange={e => setRemove(e.target.checked)} /> Arka planı kaldır</label>
            {remove && <Range label="Renk toleransı" min={1} max={120} value={tolerance} change={setTolerance} />}
            <div className="photo-line">
              <span>Boş alanların rengi</span>
              <ColorSwatchButton
                ariaLabel="Boş alanların rengi"
                value={background}
                showHex
                hideNameInput
                onChange={(nextHex) => setBackground(nextHex)}
              />
            </div>
          </aside>
          <div className="photo-results">
            <div className="photo-line">
              <input aria-label="Yeni şablon adı" maxLength={80} value={title} onChange={e => setTitle(e.target.value)} placeholder="Yeni şablon adı" />
              <span>{cols} ip · {rows} sıra · {cols * rows} düğüm</span>
              <button className="photo-primary" disabled={busy || loading} onClick={save}>
                {loading ? 'Yükleniyor…' : busy ? 'Kaydediliyor…' : 'Şablona Dönüştür'} <ArrowRight size={16} />
              </button>
            </div>
            <div className="photo-comparison">
              <Preview title="Görsel" canvas={crop.image} />
              <Preview title="Piksel şablonu" canvas={result.grid} pixelated />
              <Preview title="Örülmüş görünüm" canvas={bracelet} />
            </div>
            <div className="glass-panel photo-colors">
              <div className="photo-line"><h2>İp renkleri ({result.palette.length})</h2><span>Çözgü rengini seç</span></div>
              <div>
                {result.palette.map(color => (
                  <button key={color.id} onClick={() => setBase(color.id)} aria-pressed={color.id === alpha.baseColorId}
                    title={color.name + ' · ' + color.hex}>
                    <i style={{ background: color.hex }} />{color.label} · {color.code ?? color.hex}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
