import { useState, useRef, useEffect, useMemo } from 'react';
import { Type, Replace, ClipboardCheck, X } from 'lucide-react';
import { getSwatchLetter } from '../../data/palettes';
import { useProjectStore } from '../../store/useProjectStore';
import { changeColors, inspectPattern, textPattern } from '../../core/studioTools';
import { renderRealisticBracelet } from '../../core/canvasRenderer';
import type { BraceletProject } from '../../types/bracelet';
import { ThemedSelect } from '../ui/ThemedSelect';
import { ColorSwatchButton, suggestColorName } from './ColorPalettePicker';
import './tools.css';

const names = ['Yazıdan bileklik', 'Akıllı renk değiştirme', 'Örme hata kontrolü'];

export function StudioTools({ textOnly = false }: { textOnly?: boolean } = {}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [tool, setTool] = useState(-1);
  return (
    <div className="il-tools">
      {[Type, Replace, ClipboardCheck].slice(0, textOnly ? 1 : 3).map((Icon, i) => (
        <button
          key={i}
          type="button"
          onClick={() => {
            setTool(i);
            dialog.current?.showModal();
          }}
        >
          <Icon size={15} />
          {names[i]}
        </button>
      ))}
      <dialog
        aria-label={names[tool]}
        ref={dialog}
        onKeyDown={(e) => e.stopPropagation()}
        onClose={() => setTool(-1)}
      >
        <header>
          <h2>{names[tool]}</h2>
          <button
            type="button"
            className="il-close"
            aria-label="Kapat"
            onClick={() => dialog.current?.close()}
          >
            <X size={16} />
          </button>
        </header>
        {tool >= 0 && (
          <Tool
            tool={tool}
            dialogRef={dialog}
            close={() => dialog.current?.close()}
          />
        )}
      </dialog>
    </div>
  );
}

function Tool({
  tool,
  dialogRef,
  close,
}: {
  tool: number;
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  close: () => void;
}) {
  const p = useProjectStore((s) => s.project);
  const active = useProjectStore((s) => s.activeColorId);
  const mismatch = useProjectStore((s) => s.normalMismatches);
  const theme = useProjectStore((s) => s.theme);
  const [text, setText] = useState('İLMEK ♥');
  const [scale, setScale] = useState(1);
  const [margin, setMargin] = useState(2);
  const [spacing, setSpacing] = useState(1);
  const [bg, setBg] = useState('#184650');
  const [ink, setInk] = useState('#FFE3A0');
  const [from, setFrom] = useState(active || p.palette[0].id);
  const [to, setTo] = useState(p.palette.find((c) => c.id !== from)?.id || from);
  const [custom, setCustom] = useState(false);
  const [hex, setHex] = useState('#C74846');
  const [customName, setCustomName] = useState(() => suggestColorName('#C74846'));
  const [swap, setSwap] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);

  const result = useMemo(() => {
    try {
      if (tool === 0) {
        const alpha = textPattern(text, scale, margin, spacing);
        if (bg.toLowerCase() === ink.toLowerCase()) throw Error('Yazı ve zemin için farklı renkler seçin.');
        const project: BraceletProject = {
          id: 'text',
          createdAt: 0,
          updatedAt: 0,
          title: text.trim(),
          patternType: 'alpha',
          alpha,
          repeatCount: 1,
          palette: [
            { id: 'bg', name: 'Zemin', hex: bg, label: 'A' },
            { id: 'ink', name: 'Yazı', hex: ink, label: 'B' },
          ],
        };
        return { project };
      }
      if (tool === 1) {
        if (custom) {
          return {
            project: {
              ...p,
              palette: p.palette.map((c) => (c.id === from ? { ...c, hex } : c)),
            },
          };
        }
        if (from === to) throw Error('İki farklı renk seçin.');
        return { project: changeColors(structuredClone(p), from, to, swap) };
      }
      return { project: p };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [p, tool, custom, hex, text, scale, margin, spacing, bg, ink, from, to, swap]);

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 1000, 260);
    if (result.project) {
      renderRealisticBracelet(ctx, result.project, {
        width: 1000,
        height: 260,
        orientation: 'horizontal',
        theme,
        repeatCount: 1,
        showBackdrop: false,
        showShadow: true,
        showTassels: false,
      });
    }
  }, [result, theme]);

  const store = useProjectStore.getState();

  if (tool === 2) {
    const issues = inspectPattern(p, mismatch);
    return (
      <>
        <strong>{issues.length ? issues.length + ' uyarı' : 'Şablon kontrolleri geçti'}</strong>
        <p>
          Renkler, sıra yapısı, tekrar uyumu ve varsa hedef renk uyuşmazlıkları denetlenir. Fiziksel örme
          hataları bu kontrolde tespit edilemez.
        </p>
        {issues.map((issue, i) => (
          <div className="il-warning" key={i}>
            {issue}
          </div>
        ))}
        {p.patternType === 'alpha' && !!(p.alpha!.rows % 2) && (
          <button type="button" onClick={() => store.padAlphaToEvenRows()}>
            Çift sıraya tamamla
          </button>
        )}
        {p.patternType === 'normal' && issues.some((i) => i.startsWith('Tekrar sonunda')) && (
          <button
            type="button"
            onClick={() => {
              const res = store.closeNormalLoop('bridge');
              setError(res.isSeamless ? res.addedRows + ' sıra eklendi.' : 'Döngü kapatılamadı.');
            }}
          >
            Bağlantı sıraları ekleyerek döngüyü kapat
          </button>
        )}
        {error && <p>{error}</p>}
      </>
    );
  }

  const paletteOptions = p.palette.map((c, i) => ({
    value: c.id,
    label: `${c.label || getSwatchLetter(i)} · ${c.name}`,
    swatchColor: c.hex,
  }));

  function colorChoice(name: string, value: string, set: (v: string) => void) {
    return (
      <div className="il-field">
        <span className="il-field-label">{name}</span>
        <ThemedSelect
          ariaLabel={name}
          value={value}
          options={paletteOptions}
          onChange={set}
          portalContainer={dialogRef.current}
          className="il-select"
        />
      </div>
    );
  }

  const count = (id: string) =>
    p.patternType === 'normal'
      ? p.normal!.initialStrings.filter((c) => c === id).length
      : p.alpha!.grid.flat().filter((c) => c === id).length;

  return (
    <>
      {tool === 0 ? (
        <>
          <label className="il-field">
            <span className="il-field-label">Metin</span>
            <input maxLength={30} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <div className="il-symbols">
            {['♥', '★', '+', '-', '/', '.', '!'].map((char) => (
              <button
                key={char}
                type="button"
                disabled={text.length + char.length > 30}
                onClick={() => setText(text + char)}
              >
                {char}
              </button>
            ))}
          </div>
          <div className="il-text-grid">
            <div className="il-field">
              <span className="il-field-label">Harf boyutu</span>
              <ThemedSelect
                ariaLabel="Harf boyutu"
                value={String(scale)}
                options={[
                  { value: '1', label: 'Küçük' },
                  { value: '2', label: 'Büyük' },
                ]}
                onChange={(v) => setScale(+v)}
                portalContainer={dialogRef.current}
                className="il-select"
              />
            </div>
            <label className="il-field">
              <span className="il-field-label">Kenar payı · {margin}</span>
              <input type="range" min={1} max={6} value={margin} onChange={(e) => setMargin(+e.target.value)} />
            </label>
            <label className="il-field">
              <span className="il-field-label">Harf aralığı · {spacing}</span>
              <input type="range" min={1} max={5} value={spacing} onChange={(e) => setSpacing(+e.target.value)} />
            </label>
          </div>
          <div className="il-pair">
            <div className="il-field">
              <span className="il-field-label">Zemin rengi</span>
              <ColorSwatchButton
                ariaLabel="Zemin rengi"
                value={bg}
                showHex
                hideNameInput
                portalContainer={dialogRef.current}
                className="w-full"
                onChange={(nextHex) => setBg(nextHex)}
              />
            </div>
            <div className="il-field">
              <span className="il-field-label">Yazı rengi</span>
              <ColorSwatchButton
                ariaLabel="Yazı rengi"
                value={ink}
                showHex
                hideNameInput
                portalContainer={dialogRef.current}
                className="w-full"
                onChange={(nextHex) => setInk(nextHex)}
              />
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="il-pair">
            {colorChoice('Mevcut renk', from, setFrom)}
            {custom ? (
              <div className="il-field">
                <span className="il-field-label">Yeni özel renk</span>
                <ColorSwatchButton
                  ariaLabel="Yeni özel renk"
                  value={hex}
                  label={customName}
                  nameValue={customName}
                  showHex
                  hideNameInput={false}
                  portalContainer={dialogRef.current}
                  className="il-color-trigger w-full"
                  onChange={(nextHex, nextName) => {
                    setHex(nextHex.toUpperCase());
                    setCustomName(nextName || suggestColorName(nextHex));
                  }}
                />
              </div>
            ) : (
              colorChoice('Yeni renk', to, setTo)
            )}
          </div>
          <div className="il-checks">
            <label className="il-check">
              <input type="checkbox" checked={custom} onChange={(e) => setCustom(e.target.checked)} />
              <span>Palet rengini özel bir tonla değiştir</span>
            </label>
            {!custom && (
              <label className="il-check">
                <input type="checkbox" checked={swap} onChange={(e) => setSwap(e.target.checked)} />
                <span>İki rengi takas et</span>
              </label>
            )}
          </div>
          <p>
            {count(from)}
            {swap && !custom ? ' + ' + count(to) : ''}{' '}
            {p.patternType === 'alpha'
              ? 'hücre · Çözgü rengi de eşleşiyorsa değişir.'
              : 'başlangıç ipi · Bu iplerin oluşturduğu tüm düğümler güncellenir.'}
          </p>
        </>
      )}
      <canvas ref={canvas} width={1000} height={260} />
      {tool === 0 && result.project && (
        <p>
          Alpha · {result.project.alpha!.cols} ip · {result.project.alpha!.rows} sıra · Yazı bileklik boyunca
          okunur.
        </p>
      )}
      {(result.error || error) && <p role="alert">{result.error || error}</p>}
      <button
        type="button"
        className="il-primary"
        disabled={busy || !result.project}
        onClick={async () => {
          if (!result.project) return;
          setBusy(true);
          try {
            if (tool === 0) await store.createNewProject('alpha', result.project.title, result.project);
            else if (custom) store.updateSwatch(from, { name: customName.trim() || suggestColorName(hex), hex, code: undefined });
            else store.replaceColors(from, to, swap);
            close();
          } catch {
            setError('İşlem tamamlanamadı.');
            setBusy(false);
          }
        }}
      >
        {tool === 0 ? 'Yeni Alpha projesi oluştur' : 'Renkleri uygula'}
      </button>
    </>
  );
}
