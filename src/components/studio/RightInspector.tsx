import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Diamond,
  Info,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import { CURATED_PALETTES, getSwatchLetter } from '../../data/palettes';
import { computeNormalPattern } from '../../core/normalEngine';

function contrastText(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#1F1710';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luma > 0.56 ? '#1F1710' : '#FDFBF4';
}

export function RightInspector() {
  const project = useProjectStore((s) => s.project);
  const activeColorId = useProjectStore((s) => s.activeColorId);

  const setActiveColorId = useProjectStore((s) => s.setActiveColorId);
  const resizeAlpha = useProjectStore((s) => s.resizeAlpha);
  const setAlphaBaseColor = useProjectStore((s) => s.setAlphaBaseColor);
  const resizeNormal = useProjectStore((s) => s.resizeNormal);
  const applyNormalSymmetry = useProjectStore((s) => s.applyNormalSymmetry);
  const clearCurrentPattern = useProjectStore((s) => s.clearCurrentPattern);
  const addSwatch = useProjectStore((s) => s.addSwatch);
  const updateSwatch = useProjectStore((s) => s.updateSwatch);
  const removeSwatch = useProjectStore((s) => s.removeSwatch);
  const applyPresetPalette = useProjectStore((s) => s.applyPresetPalette);

  const [collapsed, setCollapsed] = useState(false);
  const [editingSwatchId, setEditingSwatchId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [selectedPresetId, setSelectedPresetId] = useState('kehribar-petrol');

  const normalComp = useMemo(() => {
    if (project.patternType !== 'normal' || !project.normal) return null;
    return computeNormalPattern(project.normal, project.palette);
  }, [project.patternType, project.normal, project.palette]);

  const totalKnots = useMemo(() => {
    if (project.patternType === 'normal' && normalComp) {
      return normalComp.totalKnots;
    }
    if (project.patternType === 'alpha' && project.alpha) {
      return project.alpha.cols * project.alpha.rows;
    }
    return 0;
  }, [project.patternType, project.alpha, normalComp]);

  if (collapsed) {
    return (
      <div
        className="relative z-20 flex shrink-0 flex-col items-center border-l py-3"
        style={{
          width: '40px',
          backgroundColor: 'var(--panel)',
          borderColor: 'var(--border)',
        }}
      >
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          title="Özellikler panelini aç"
          aria-label="Özellikler panelini aç"
          className="focus-ring flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-colors hover:bg-[var(--elevated-hover)]"
          style={{
            backgroundColor: 'var(--elevated)',
            borderColor: 'var(--border)',
          }}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Özellikler denetçisi"
      className="relative z-20 flex h-full w-[280px] shrink-0 flex-col border-l"
      style={{
        backgroundColor: 'var(--panel)',
        borderColor: 'var(--border)',
      }}
    >
      {/* Header */}
      <div
        className="flex shrink-0 items-center justify-between border-b px-3.5 py-2.5"
        style={{ borderColor: 'var(--border)' }}
      >
        <h2
          className="font-display text-xs font-semibold tracking-wider uppercase"
          style={{ color: 'var(--text-bright)' }}
        >
          Özellikler
        </h2>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          title="Paneli gizle"
          aria-label="Paneli gizle"
          className="focus-ring flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-[var(--elevated-hover)]"
          style={{ color: 'var(--muted)' }}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 space-y-5 overflow-y-auto px-3.5 py-3.5">
        {/* 1. Boyutlar */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3
              className="font-display text-[11px] font-semibold tracking-wide uppercase"
              style={{ color: 'var(--muted)' }}
            >
              Boyutlar
            </h3>
            <span
              className="font-mono-num text-[11px]"
              style={{ color: 'var(--muted-soft)' }}
            >
              {totalKnots} düğüm
            </span>
          </div>

          {project.patternType === 'alpha' && project.alpha ? (
            <div className="space-y-3 rounded-xl border p-2.5" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--text)' }}>Sütun</span>
                  <span
                    className="font-mono-num font-semibold"
                    style={{ color: 'var(--amber-text)' }}
                  >
                    {project.alpha.cols}
                  </span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={40}
                  value={project.alpha.cols}
                  onChange={(e) =>
                    resizeAlpha(Number(e.target.value), project.alpha!.rows)
                  }
                  className="studio-range w-full"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--text)' }}>Satır</span>
                  <span
                    className="font-mono-num font-semibold"
                    style={{ color: 'var(--amber-text)' }}
                  >
                    {project.alpha.rows}
                  </span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={80}
                  value={project.alpha.rows}
                  onChange={(e) =>
                    resizeAlpha(project.alpha!.cols, Number(e.target.value))
                  }
                  className="studio-range w-full"
                />
              </label>
            </div>
          ) : project.normal ? (
            <div className="space-y-3 rounded-xl border p-2.5" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--text)' }}>İp Sayısı</span>
                  <span
                    className="font-mono-num font-semibold"
                    style={{ color: 'var(--petrol-ink)' }}
                  >
                    {project.normal.stringCount}
                  </span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={24}
                  value={project.normal.stringCount}
                  onChange={(e) =>
                    resizeNormal(Number(e.target.value), project.normal!.rows)
                  }
                  className="studio-range w-full"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: 'var(--text)' }}>Satır</span>
                  <span
                    className="font-mono-num font-semibold"
                    style={{ color: 'var(--petrol-ink)' }}
                  >
                    {project.normal.rows}
                  </span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={60}
                  value={project.normal.rows}
                  onChange={(e) =>
                    resizeNormal(project.normal!.stringCount, Number(e.target.value))
                  }
                  className="studio-range w-full"
                />
              </label>
            </div>
          ) : null}
        </section>

        {/* 2. Renk Paleti */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3
              className="font-display text-[11px] font-semibold tracking-wide uppercase"
              style={{ color: 'var(--muted)' }}
            >
              Renk Paleti
            </h3>
            <button
              type="button"
              onClick={() => {
                const newSw = addSwatch({
                  hex: '#D96B4F',
                  name: `Özel Renk ${project.palette.length + 1}`,
                });
                setEditingSwatchId(newSw.id);
              }}
              className="focus-ring flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors hover:bg-[var(--elevated-hover)]"
              style={{
                backgroundColor: 'var(--elevated)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              <Plus className="h-3 w-3" />
              Ekle
            </button>
          </div>

          {/* Preset selector */}
          <select
            value={selectedPresetId}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedPresetId(id);
              applyPresetPalette(id);
              setEditingSwatchId(null);
            }}
            aria-label="Hazır renk paleti seç"
            className="focus-ring w-full cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs"
            style={{
              backgroundColor: 'var(--elevated)',
              borderColor: 'var(--border)',
              color: 'var(--text-bright)',
            }}
          >
            {CURATED_PALETTES.map((preset) => (
              <option
                key={preset.id}
                value={preset.id}
                style={{ backgroundColor: 'var(--panel)', color: 'var(--text-bright)' }}
              >
                {preset.name}
              </option>
            ))}
          </select>

          {/* Swatch grid */}
          <div className="grid grid-cols-4 gap-1.5">
            {project.palette.map((swatch, idx) => {
              const letter = swatch.label ?? getSwatchLetter(idx);
              const isSelected = activeColorId === swatch.id;
              const isBase =
                project.patternType === 'alpha' &&
                project.alpha?.baseColorId === swatch.id;
              return (
                <button
                  key={swatch.id}
                  type="button"
                  onClick={() => setActiveColorId(swatch.id)}
                  onDoubleClick={() =>
                    setEditingSwatchId(editingSwatchId === swatch.id ? null : swatch.id)
                  }
                  title={`${letter} — ${swatch.name} (${swatch.hex})${swatch.code ? ` · ${swatch.code}` : ''}\nÇift tık: Düzenle`}
                  className="focus-ring group relative flex h-11 cursor-pointer flex-col items-center justify-center rounded-xl border transition-all hover:scale-[1.04]"
                  style={{
                    backgroundColor: swatch.hex,
                    color: contrastText(swatch.hex),
                    borderColor: isSelected
                      ? 'var(--amber)'
                      : 'rgba(31, 23, 16, 0.22)',
                    boxShadow: isSelected
                      ? '0 0 0 2px var(--amber-surface-strong), var(--shadow-sm)'
                      : 'var(--shadow-sm)',
                  }}
                >
                  <span className="font-display text-xs font-bold leading-none">
                    {letter}
                  </span>
                  {isBase && (
                    <span className="mt-0.5 text-[8px] font-semibold uppercase leading-none opacity-85">
                      Zemin
                    </span>
                  )}
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingSwatchId(editingSwatchId === swatch.id ? null : swatch.id);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.stopPropagation();
                        e.preventDefault();
                        setEditingSwatchId(editingSwatchId === swatch.id ? null : swatch.id);
                      }
                    }}
                    aria-label={`${swatch.name} rengini düzenle`}
                    className="absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded opacity-0 transition-opacity group-hover:opacity-90"
                    style={{
                      backgroundColor: 'rgba(22, 20, 18, 0.55)',
                      color: '#FDFBF4',
                    }}
                  >
                    <Pencil className="h-2.5 w-2.5" />
                  </span>
                </button>
              );
            })}
          </div>

          {/* Inline swatch editor */}
          {editingSwatchId && (() => {
            const sw = project.palette.find((s) => s.id === editingSwatchId);
            if (!sw) return null;
            return (
              <div
                className="space-y-2 rounded-xl border p-2.5"
                style={{
                  backgroundColor: 'var(--elevated)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="font-mono-num text-[11px] font-semibold"
                    style={{ color: 'var(--text-bright)' }}
                  >
                    Düzenle · {sw.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingSwatchId(null)}
                    className="focus-ring flex h-5 w-5 cursor-pointer items-center justify-center rounded hover:bg-[var(--elevated-hover)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={sw.hex}
                    onChange={(e) => updateSwatch(sw.id, { hex: e.target.value })}
                    className="h-8 w-10 shrink-0 cursor-pointer rounded border bg-transparent"
                    style={{ borderColor: 'var(--border)' }}
                  />
                  <input
                    type="text"
                    value={sw.hex}
                    onChange={(e) => {
                      const val = e.target.value.trim();
                      if (/^#[0-9a-fA-F]{0,6}$/.test(val)) {
                        updateSwatch(sw.id, { hex: val });
                      }
                    }}
                    className="font-mono-num focus-ring min-w-0 flex-1 rounded-lg border px-2 py-1 text-xs uppercase"
                    style={{
                      backgroundColor: 'var(--panel)',
                      borderColor: 'var(--border)',
                    }}
                  />
                </div>

                <input
                  type="text"
                  value={sw.name}
                  placeholder="Renk adı"
                  onChange={(e) => updateSwatch(sw.id, { name: e.target.value })}
                  className="focus-ring w-full rounded-lg border px-2 py-1 text-xs"
                  style={{
                    backgroundColor: 'var(--panel)',
                    borderColor: 'var(--border)',
                  }}
                />

                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={sw.code ?? ''}
                    placeholder="DMC kodu"
                    onChange={(e) =>
                      updateSwatch(sw.id, { code: e.target.value || undefined })
                    }
                    className="font-mono-num focus-ring min-w-0 flex-1 rounded-lg border px-2 py-1 text-[11px]"
                    style={{
                      backgroundColor: 'var(--panel)',
                      borderColor: 'var(--border)',
                    }}
                  />
                  <button
                    type="button"
                    disabled={project.palette.length <= 2}
                    onClick={() => {
                      removeSwatch(sw.id);
                      setEditingSwatchId(null);
                    }}
                    title={
                      project.palette.length <= 2
                        ? 'En az 2 renk kalmalıdır'
                        : 'Rengi sil'
                    }
                    className="focus-ring flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border transition-colors hover:bg-[var(--danger-surface)] disabled:cursor-not-allowed disabled:opacity-35"
                    style={{
                      borderColor: 'var(--border)',
                      color: 'var(--danger)',
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })()}
        </section>

        {/* 3. Moda Özel Yardımcılar */}
        <section className="space-y-2.5">
          <h3
            className="font-display text-[11px] font-semibold tracking-wide uppercase"
            style={{ color: 'var(--muted)' }}
          >
            {project.patternType === 'alpha' ? 'Alpha Yardımcıları' : 'Normal Yardımcıları'}
          </h3>

          {project.patternType === 'alpha' && project.alpha ? (
            <div className="space-y-2.5 rounded-xl border p-2.5" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--text)' }}>
                  Zemin İpi
                </span>
                <select
                  value={project.alpha.baseColorId}
                  onChange={(e) => setAlphaBaseColor(e.target.value)}
                  className="focus-ring w-full cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs"
                  style={{
                    backgroundColor: 'var(--panel)',
                    borderColor: 'var(--border)',
                    color: 'var(--text-bright)',
                  }}
                >
                  {project.palette.map((sw, idx) => (
                    <option
                      key={sw.id}
                      value={sw.id}
                      style={{
                        backgroundColor: 'var(--panel)',
                        color: 'var(--text-bright)',
                      }}
                    >
                      {sw.label ?? getSwatchLetter(idx)} — {sw.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : project.normal ? (
            <div className="space-y-2.5">
              {/* Repeat compatibility badge */}
              <div
                className="flex items-start gap-2 rounded-xl border px-2.5 py-2 text-xs"
                style={
                  normalComp?.isRepeating
                    ? {
                        backgroundColor: 'var(--amber-surface)',
                        borderColor: 'var(--border-amber)',
                        color: 'var(--amber-text)',
                      }
                    : {
                        backgroundColor: 'var(--petrol-surface)',
                        borderColor: 'var(--petrol-border)',
                        color: 'var(--petrol-ink)',
                      }
                }
              >
                {normalComp?.isRepeating ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                ) : (
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                )}
                <div className="leading-snug">
                  <div className="font-semibold">
                    {normalComp?.isRepeating
                      ? 'Tekrarlıyor ✓'
                      : 'İp sırası değişiyor'}
                  </div>
                  <div className="text-[11px] opacity-85">
                    {normalComp?.isRepeating
                      ? 'Son ip dizilimi başlangıçla birebir eşleşiyor.'
                      : 'Tekrarlı bileklik için simetri ayarlayabilirsiniz.'}
                  </div>
                </div>
              </div>

              {/* Symmetry generator buttons */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => applyNormalSymmetry('chevron')}
                  className="focus-ring flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors hover:bg-[var(--elevated-hover)]"
                  style={{
                    backgroundColor: 'var(--elevated)',
                    borderColor: 'var(--border)',
                    color: 'var(--text-bright)',
                  }}
                >
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
                    <path
                      d="M2.5 5.5L8 11L13.5 5.5"
                      stroke="var(--petrol-ink)"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  Chevron
                </button>
                <button
                  type="button"
                  onClick={() => applyNormalSymmetry('diamond')}
                  className="focus-ring flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors hover:bg-[var(--elevated-hover)]"
                  style={{
                    backgroundColor: 'var(--elevated)',
                    borderColor: 'var(--border)',
                    color: 'var(--text-bright)',
                  }}
                >
                  <Diamond className="h-3.5 w-3.5" style={{ color: 'var(--amber)' }} />
                  Baklava
                </button>
              </div>
            </div>
          ) : null}

          {/* Quick clear with 2-step confirmation */}
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="focus-ring flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-[var(--danger-surface)]"
              style={{
                borderColor: 'var(--border)',
                color: 'var(--danger)',
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Şablonu Temizle
            </button>
          ) : (
            <div
              className="flex items-center gap-1.5 rounded-lg border p-1.5"
              style={{
                backgroundColor: 'var(--danger-surface)',
                borderColor: 'var(--danger)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  clearCurrentPattern();
                  setConfirmClear(false);
                }}
                className="focus-ring flex-1 cursor-pointer rounded-md px-2 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--danger)',
                  color: '#FDFBF4',
                }}
              >
                Evet, temizle
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="focus-ring cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--panel)',
                }}
              >
                Vazgeç
              </button>
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
