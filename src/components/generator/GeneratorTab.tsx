import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Heart, Lock, LockOpen, Sparkles, Blend, Check } from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import { ThemedSelect } from '../ui/ThemedSelect';
import { ColorSwatchButton } from '../studio/ColorPalettePicker';
import { renderRealisticBracelet } from '../../core/canvasRenderer';
import {
  createRecipe, decodeRecipe, defaults, difficulties, encodeRecipe, families, generatePattern,
  harmonies, makeColors, parseDescription, randomSeed, symmetries, vary,
  type Settings, type Variation,
} from '../../core/patternGenerator';
import './generator.css';

const actions: Variation[] = ['Benzerini üret', 'Renkleri değiştir', 'Deseni değiştir', 'Sadeleştir', 'Karmaşıklaştır'];
const views = ['Galeri', 'Favoriler', 'Geçmiş'] as const;
const key = 'ilmek.generator.v1';

function normalize(s: Settings): Settings {
  const width = Math.max(4, Math.min(s.type === 'alpha' ? 48 : 24, s.width));
  const count = Math.max(2, Math.min(width, 12, s.count));
  return { ...s, width, count, rows: Math.max(4, Math.min(120, Math.round(s.rows / 2) * 2)),
    locks: s.locks.slice(0, count) };
}

function batch(s: Settings, pool: string[]) {
  return Array.from({ length: 12 }, (_, i) => encodeRecipe(createRecipe(s, randomSeed(), pool, i)));
}

function readLibrary(pool: string[]) {
  try {
    const data: { history: string[][]; favorites: string[]; settings: Settings } =
      JSON.parse(localStorage.getItem(key) ?? 'null');
    if (data.history[0].length) {
      [...data.history.flat(), ...data.favorites].forEach(decodeRecipe);
      return data;
    }
  } catch { /* First launch or incompatible local data. */ }
  return { history: [batch(defaults, pool)], favorites: [] as string[], settings: defaults };
}

function Preview({ code }: { code: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const theme = useProjectStore(s => s.theme);
  useEffect(() => {
    const node = canvas.current!;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      const ctx = node.getContext('2d');
      const r = decodeRecipe(code);
      if (ctx) renderRealisticBracelet(ctx, generatePattern(r), {
        width: node.width, height: node.height, orientation: 'horizontal', theme,
        repeatCount: r.seamless ? Math.min(5, Math.max(1, Math.round(r.width * 2.4 / r.rows))) : 1,
        showTassels: true, showShadow: true, showBackdrop: false,
      });
    }, { rootMargin: '120px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [code, theme]);
  return <canvas ref={canvas} width={560} height={220} />;
}

export function GeneratorTab() {
  const palette = useProjectStore(s => s.project.palette);
  const pool = useMemo(() => palette.map(p => p.hex), [palette]);
  const createProject = useProjectStore(s => s.createNewProject);
  const [library, setLibrary] = useState(() => readLibrary(pool));
  const { favorites, history, settings: s } = library;
  const [prompt, setPrompt] = useState('');
  const [view, setView] = useState<typeof views[number]>('Galeri');
  const [selected, setSelected] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const colors = makeColors(s, decodeRecipe(history[0][0]).seed, pool);
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(library)); }
    catch { setNotice('Geçmiş ve favoriler bu cihazda kaydedilemedi.'); }
  }, [library]);

  function update(patch: Partial<Settings>) {
    setLibrary(prev => ({ ...prev, settings: normalize({ ...prev.settings, ...patch }) }));
    setNotice('');
  }
  function lock(index: number, color: string | null) {
    const locks = [...s.locks];
    locks[index] = color;
    update({ locks });
  }
  function changeView(next: typeof view) {
    setView(next);
    setNotice('');
    scroller.current?.scrollTo(0, 0);
  }
  function show(codes: string[], settings = s) {
    setLibrary(prev => ({ ...prev, settings, history: [codes, ...prev.history.filter(h => h !== codes)].slice(0, 12) }));
    setSelected([]);
    changeView('Galeri');
  }
  function generate(text = '') {
    try {
      if (text.startsWith('IA1.')) {
        const r = decodeRecipe(text);
        const { colors, seed, blend, ...shape } = r;
        show([encodeRecipe(r)], normalize({ ...s, ...shape, count: colors.length, locks: colors }));
        return;
      }
      const next = normalize(text ? parseDescription(text, s) : s);
      show(batch(next, pool), next);
    } catch (error) { setNotice((error as Error).message); }
  }
  function variants(code: string, action: Variation, second?: string) {
    const r = decodeRecipe(code);
    if (action === 'Renkleri değiştir' && r.colors.every((_, i) => s.locks[i])) {
      setNotice('Renk değiştirmek için en az bir kilidi açın.');
      return;
    }
    const other = second ? decodeRecipe(second) : undefined;
    const codes = Array.from({ length: 12 }, () => encodeRecipe(vary(r, action, s, pool, other)));
    const unique = [...new Set(codes)].filter(c => c !== code);
    if (unique.length) show(unique);
    else setNotice('Farklı bir sonuç için renk uyumunu veya kilitleri değiştirin.');
  }
  async function open(code: string) {
    setSaving(true);
    try {
      const p = generatePattern(decodeRecipe(code));
      await createProject(p.patternType, p.title, p);
    } catch { setNotice('Yeni proje kaydedilemedi.'); }
    finally { setSaving(false); }
  }
  function choice(field: 'family' | 'difficulty' | 'symmetry' | 'harmony', label: string, options: readonly string[]) {
    return (
      <label className="gen-select-field">
        <span>{label}</span>
        <ThemedSelect
          ariaLabel={label}
          value={s[field]}
          options={options.map((option) => ({ value: option, label: option }))}
          onChange={(next) => update({ [field]: next })}
          className="gen-select w-full"
        />
      </label>
    );
  }
  function slider(field: 'size' | 'complexity' | 'density' | 'count' | 'width' | 'rows', label: string, min: number, max: number, step = 1) {
    return <label><output>{s[field]}</output>{label}
      <input type="range" min={min} max={max} step={step} value={s[field]} onChange={e => update({ [field]: +e.target.value })} />
    </label>;
  }
  const list = view === 'Favoriler' ? favorites : view === 'Geçmiş' ? history.map(h => h[0]) : history[0];
  return <section className="gen" aria-label="Otomatik desen üretici">
    <aside>
      <div className="gen-settings">
        <h2>Desen ayarları</h2>
        <div className="gen-pair">{(['alpha','normal'] as const).map(type =>
          <button key={type} aria-pressed={s.type === type} onClick={() => update({ type })}>{type === 'alpha' ? 'Alpha' : 'Normal'}</button>)}</div>
        {choice('family', 'Desen ailesi', families)}
        <div className="gen-pair">{choice('symmetry', 'Simetri', symmetries)}{choice('difficulty', 'Zorluk', difficulties)}</div>
        {slider('width', 'İp sayısı', 4, s.type === 'alpha' ? 48 : 24)}
        {slider('rows', 'Sıra sayısı', 4, 120, 2)}
        {slider('size', 'Motif boyutu', 4, 32)}
        {slider('density', 'Yoğunluk', 0, 100)}
        {slider('complexity', 'Karmaşıklık', 0, 100)}
        <label><input type="checkbox" checked={s.seamless} onChange={e => update({ seamless: e.target.checked })} /> Kesintisiz tekrar</label>
        <h2>Renk paleti</h2>
        {choice('harmony', 'Renk uyumu', harmonies)}
        {slider('count', 'Renk sayısı', 2, Math.min(12, s.width))}
        <div className="gen-locks">{colors.map((color, i) => <div key={i} className="gen-lock-cell">
          <ColorSwatchButton
            ariaLabel={`${i + 1}. renk`}
            value={color}
            hideNameInput
            className="gen-color-btn"
            onChange={(nextHex) => lock(i, nextHex.toUpperCase())}
          />
          <button title={s.locks[i] ? 'Kilidi aç' : 'Rengi sabitle'} onClick={() => lock(i, s.locks[i] ? null : color)}>
            {s.locks[i] ? <Lock size={13}/> : <LockOpen size={13}/>}
          </button>
        </div>)}</div>
        <small>Kilitli renkler yeni üretimlerde korunur.</small>
        <button onClick={() => update(defaults)}>Ayarları sıfırla</button>
      </div>
      <footer><button className="gen-primary" onClick={() => generate()}><Sparkles size={16}/>12 desen üret</button></footer>
    </aside>
    <div className="gen-main">
      <form onSubmit={e => { e.preventDefault(); generate(prompt.trim()); }}>
        <input aria-label="Türkçe tarif veya desen kodu" placeholder="16 ipli, lacivert ve altın sarısı, Selçuklu motifli… veya desen kodu" value={prompt} onChange={e => setPrompt(e.target.value)} />
        <button className="gen-primary" disabled={!prompt.trim()}>{prompt.trim().startsWith('IA1.') ? 'Kodu aç' : 'Tarifle üret'}</button>
      </form>
      <nav>{views.map(name => <button key={name} aria-pressed={view === name} onClick={() => changeView(name)}>
        {name} · {name === 'Galeri' ? history[0].length : name === 'Favoriler' ? favorites.length : history.length}
      </button>)}
        {selected.length > 0 && <button onClick={() => setSelected([])}>Temizle</button>}
        <button className="gen-mix" disabled={selected.length !== 2} onClick={() => variants(selected[0], 'Harmanla', selected[1])}>
          <Blend size={15}/> Harmanla ({selected.length}/2)</button>
      </nav>
      {notice && <div role="status">{notice}</div>}
      <div className="gen-scroll" ref={scroller}>
        {!list.length && <p>Beğendiğiniz desenleri kalp simgesiyle burada saklayın.</p>}
        <div className="gen-grid">{list.map((code, index) => {
          const r = decodeRecipe(code);
          const fav = favorites.includes(code);
          const picked = selected.includes(code);
          const knots = r.rows * (r.type === 'alpha' ? r.width : (r.width - 1) / 2);
          const past = view === 'Geçmiş';
          return <article key={code + index} data-picked={picked}>
            <header>
              {!past && <button title="Harmanlamak için seç" aria-pressed={picked} disabled={!picked && selected.length === 2}
                onClick={() => setSelected(picked ? selected.filter(c => c !== code) : [...selected, code])}>{picked ? <Check size={14}/> : <Blend size={14}/>}</button>}
              <strong>{r.family}{r.blend && ' × ' + r.blend}</strong>
              {!past && <><button title="Desen kodunu kopyala" onClick={async () => {
                try { await navigator.clipboard.writeText(code); setNotice('Kod kopyalandı. Tekrar açmak için tarif alanına yapıştırın.'); }
                catch { setPrompt(code); setNotice('Kodu tarif alanından kopyalayabilirsiniz.'); }
              }}><Copy size={14}/></button>
              <button title={fav ? 'Favorilerden kaldır' : 'Favorilere ekle'} onClick={() =>
                setLibrary({ ...library, favorites: fav ? favorites.filter(c => c !== code) : [code, ...favorites] })}>
                <Heart size={16} fill={fav ? 'currentColor' : 'none'} /></button></>}
            </header>
            <Preview code={code}/>
            <small>{r.type === 'alpha' ? 'Alpha' : 'Normal'} · {r.width} ip × {r.rows} sıra · {knots} düğüm · {r.difficulty}</small>
            {past ? <button onClick={() => show(history[index])}>{index === 0 ? 'Son üretim' : index + ' üretim önce'} · {history[index].length} desen aç</button> :
            <>
              <button className="gen-strip" title="Bu paleti al ve kilitle" onClick={() => update({ count: r.colors.length, locks: r.colors, width: Math.max(s.width, r.colors.length) })}>
                {r.colors.map((color,i) => <span key={i} style={{ background: color }} title={color + ' · Paleti kilitle'}/>)}
              </button>
              <div className="gen-pair">
                <ThemedSelect
                  ariaLabel="Deseni çeşitlendir"
                  value=""
                  placeholder="Çeşitlendir"
                  options={actions.map((a) => ({ value: a, label: a }))}
                  onChange={(next) => variants(code, next as Variation)}
                  className="gen-select w-full"
                />
                <button className="gen-open" disabled={saving} onClick={() => open(code)}>Stüdyoda aç</button>
              </div>
            </>}
          </article>;
        })}</div>
      </div>
    </div>
  </section>;
}
