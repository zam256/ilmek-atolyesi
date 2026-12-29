import { StudioTools } from './StudioTools';
import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Diamond,
  Eye,
  GitMerge,
  Minus,
  Pencil,
  Plus,
  Repeat,
  RotateCcw,
  Ruler,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import {
  getProjectRepeatCount,
  getProjectSizing,
  useProjectStore,
} from '../../store/useProjectStore';
import { CURATED_PALETTES, getSwatchLetter } from '../../data/palettes';
import { buildNormalLoopClosure } from '../../core/normalBridge';
import {
  analyzeNormalLoop,
  computeNormalPattern,
} from '../../core/normalEngine';
import { calculateFullLengthBraceletPlan } from '../../core/wristSizing';
import { computeNormalTemplatePreviewRows } from '../../core/customTemplates';
import type {
  AlphaSymmetryMode,
  CustomSymmetryTemplate,
  NormalSymmetryMode,
} from '../../types/bracelet';

const BUILTIN_NORMAL_TEMPLATES: Array<{
  mode: NormalSymmetryMode;
  label: string;
  icon: React.ReactNode;
}> = [
  {
    mode: 'chevron',
    label: 'Chevron',
    icon: (
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" aria-hidden="true">
        <path d="M2.5 5.5L8 11L13.5 5.5" stroke="var(--petrol-ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    mode: 'reverse-chevron',
    label: 'Ters V',
    icon: (
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" aria-hidden="true">
        <path d="M2.5 10.5L8 5L13.5 10.5" stroke="var(--amber)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    mode: 'diamond',
    label: 'Baklava',
    icon: <Diamond className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--amber)' }} />,
  },
  {
    mode: 'hourglass',
    label: 'Kum Saati',
    icon: (
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" aria-hidden="true">
        <path d="M3.5 3L12.5 13M12.5 3L3.5 13" stroke="var(--petrol-ink)" strokeWidth="1.9" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    mode: 'candy-stripe',
    label: 'Çapraz Şerit',
    icon: (
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" aria-hidden="true">
        <path d="M2.5 5L6.5 11M6.5 5L10.5 11M10.5 5L14.5 11" stroke="var(--amber)" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    mode: 'wave',
    label: 'Dalga',
    icon: (
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" aria-hidden="true">
        <path d="M5 2.5L11 6L5 9.5L11 13.5" stroke="var(--petrol-ink)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    mode: 'basket',
    label: 'Sepet Örgü',
    icon: (
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" aria-hidden="true">
        <path d="M3 5.5H13M3 10.5H13M5.5 3V13M10.5 3V13" stroke="var(--amber)" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    mode: 'heart',
    label: 'Kalp Kemer',
    icon: (
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" aria-hidden="true">
        <path d="M8 13C8 13 2.5 9.6 2.5 5.8C2.5 4.1 3.8 3 5.3 3C6.4 3 7.4 3.6 8 4.6C8.6 3.6 9.6 3 10.7 3C12.2 3 13.5 4.1 13.5 5.8C13.5 9.6 8 13 8 13Z" stroke="var(--petrol-ink)" strokeWidth="1.7" strokeLinejoin="round" />
      </svg>
    ),
  },
];

const BUILTIN_ALPHA_TEMPLATES: Array<{
  mode: AlphaSymmetryMode;
  label: string;
  icon: React.ReactNode;
}> = [
  {
    mode: 'diamond',
    label: 'Baklava',
    icon: <Diamond className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--amber)' }} />,
  },
  {
    mode: 'chevron',
    label: 'Chevron',
    icon: (
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" aria-hidden="true">
        <path d="M2.5 5.5L8 11L13.5 5.5" stroke="var(--petrol-ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    mode: 'checker',
    label: 'Dama',
    icon: (
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" aria-hidden="true">
        <rect x="2.5" y="2.5" width="5" height="5" rx="1" fill="var(--amber)" />
        <rect x="8.5" y="8.5" width="5" height="5" rx="1" fill="var(--amber)" />
        <rect x="8.5" y="2.5" width="5" height="5" rx="1" fill="var(--petrol-ink)" opacity="0.4" />
        <rect x="2.5" y="8.5" width="5" height="5" rx="1" fill="var(--petrol-ink)" opacity="0.4" />
      </svg>
    ),
  },
  {
    mode: 'heart',
    label: 'Kalp',
    icon: (
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" aria-hidden="true">
        <path d="M8 13C8 13 2.5 9.6 2.5 5.8C2.5 4.1 3.8 3 5.3 3C6.4 3 7.4 3.6 8 4.6C8.6 3.6 9.6 3 10.7 3C12.2 3 13.5 4.1 13.5 5.8C13.5 9.6 8 13 8 13Z" stroke="var(--petrol-ink)" strokeWidth="1.7" strokeLinejoin="round" />
      </svg>
    ),
  },
];

function TemplateMiniPreview({ template }: { template: CustomSymmetryTemplate }) {
  const colors = template.previewColors.length > 0 ? template.previewColors : ['#F2A900'];

  const normalRows = useMemo(() => {
    if (template.patternType !== 'normal') return null;
    return computeNormalTemplatePreviewRows(template, 6);
  }, [template]);

  if (template.patternType === 'normal' && normalRows && template.normal) {
    const sc = Math.max(2, template.normal.stringCount);
    const maxCols = Math.min(sc, 10);
    const w = 28;
    const h = 28;
    const stepX = w / Math.max(1, maxCols);
    const stepY = h / Math.max(1, normalRows.length + 1);
    const r = Math.min(stepX, stepY) * 0.72;
    return (
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="h-7 w-7 shrink-0 rounded-md border"
        style={{ backgroundColor: 'var(--panel)', borderColor: 'var(--border)' }}
        aria-hidden="true"
      >
        {normalRows.map((row, rIdx) => {
          const isEven = rIdx % 2 === 0;
          return row.slice(0, Math.ceil(maxCols / 2)).map((hex, idx) => {
            const col = isEven ? idx * 2 + 0.5 : idx * 2 + 1.5;
            if (col > maxCols) return null;
            const cx = col * stepX;
            const cy = (rIdx + 1) * stepY;
            return (
              <polygon
                key={`${rIdx}-${idx}`}
                points={`${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`}
                fill={hex}
              />
            );
          });
        })}
      </svg>
    );
  }

  if (template.patternType === 'alpha' && template.alpha) {
    const rows = Math.min(template.alpha.rows, 8);
    const cols = Math.min(template.alpha.cols, 8);
    const cw = 28 / Math.max(1, cols);
    const ch = 28 / Math.max(1, rows);
    return (
      <svg
        viewBox="0 0 28 28"
        className="h-7 w-7 shrink-0 rounded-md border"
        style={{ backgroundColor: 'var(--panel)', borderColor: 'var(--border)' }}
        aria-hidden="true"
      >
        {Array.from({ length: rows }, (_, r) =>
          Array.from({ length: cols }, (_, c) => {
            const sr = Math.floor((r / rows) * template.alpha!.rows);
            const sc = Math.floor((c / cols) * template.alpha!.cols);
            const slot = template.alpha!.gridSlots[sr]?.[sc] ?? 0;
            const hex = colors[slot] ?? colors[0];
            return (
              <rect
                key={`${r}-${c}`}
                x={c * cw}
                y={r * ch}
                width={cw + 0.3}
                height={ch + 0.3}
                fill={hex}
              />
            );
          }),
        )}
      </svg>
    );
  }

  return (
    <span
      className="h-7 w-7 shrink-0 rounded-md border"
      style={{ backgroundColor: colors[0], borderColor: 'var(--border)' }}
      aria-hidden="true"
    />
  );
}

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
  const seamlessPreview = useProjectStore((s) => s.seamlessPreview);
  const customTemplates = useProjectStore((s) => s.customTemplates);
  const hiddenBuiltinTemplates = useProjectStore((s) => s.hiddenBuiltinTemplates);

  const setActiveColorId = useProjectStore((s) => s.setActiveColorId);
  const setActiveTab = useProjectStore((s) => s.setActiveTab);
  const setRepeatCount = useProjectStore((s) => s.setRepeatCount);
  const toggleSeamlessPreview = useProjectStore((s) => s.toggleSeamlessPreview);
  const resizeAlpha = useProjectStore((s) => s.resizeAlpha);
  const setAlphaBaseColor = useProjectStore((s) => s.setAlphaBaseColor);
  const padAlphaToEvenRows = useProjectStore((s) => s.padAlphaToEvenRows);
  const applyAlphaSymmetry = useProjectStore((s) => s.applyAlphaSymmetry);
  const resizeNormal = useProjectStore((s) => s.resizeNormal);
  const applyNormalSymmetry = useProjectStore((s) => s.applyNormalSymmetry);
  const optimizeNormalLoopInPlace = useProjectStore((s) => s.optimizeNormalLoopInPlace);
  const closeNormalLoop = useProjectStore((s) => s.closeNormalLoop);
  const saveCurrentAsCustomTemplate = useProjectStore((s) => s.saveCurrentAsCustomTemplate);
  const applyCustomTemplate = useProjectStore((s) => s.applyCustomTemplate);
  const renameCustomTemplateById = useProjectStore((s) => s.renameCustomTemplateById);
  const deleteCustomTemplateById = useProjectStore((s) => s.deleteCustomTemplateById);
  const hideBuiltinTemplate = useProjectStore((s) => s.hideBuiltinTemplate);
  const restoreBuiltinTemplates = useProjectStore((s) => s.restoreBuiltinTemplates);
  const clearCurrentPattern = useProjectStore((s) => s.clearCurrentPattern);
  const addSwatch = useProjectStore((s) => s.addSwatch);
  const updateSwatch = useProjectStore((s) => s.updateSwatch);
  const removeSwatch = useProjectStore((s) => s.removeSwatch);
  const applyPresetPalette = useProjectStore((s) => s.applyPresetPalette);

  const [collapsed, setCollapsed] = useState(false);
  const [editingSwatchId, setEditingSwatchId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const selectedPresetId = CURATED_PALETTES.find(preset =>
    preset.swatches.length === project.palette.length &&
    preset.swatches.every((color, i) =>
      color.id === project.palette[i].id && color.hex === project.palette[i].hex
    )
  )?.id ?? '';
  const [loopFeedback, setLoopFeedback] = useState<string | null>(null);

  const [showSaveTemplateForm, setShowSaveTemplateForm] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [applyIncludeColors, setApplyIncludeColors] = useState(false);
  const [applyResizeToTemplate, setApplyResizeToTemplate] = useState(false);
  const [renamingTemplateId, setRenamingTemplateId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [templateFeedback, setTemplateFeedback] = useState<string | null>(null);

  const repeatCount = getProjectRepeatCount(project);
  const sizing = getProjectSizing(project);
  const wristPlan = useMemo(
    () => calculateFullLengthBraceletPlan(project, sizing),
    [project, sizing],
  );
  const activeCustomTemplates = useMemo(
    () => customTemplates.filter((t) => t.patternType === project.patternType),
    [customTemplates, project.patternType],
  );
  const hiddenSet = useMemo(() => new Set(hiddenBuiltinTemplates), [hiddenBuiltinTemplates]);
  const visibleNormalBuiltins = useMemo(
    () => BUILTIN_NORMAL_TEMPLATES.filter((t) => !hiddenSet.has(`normal:${t.mode}`)),
    [hiddenSet],
  );
  const visibleAlphaBuiltins = useMemo(
    () => BUILTIN_ALPHA_TEMPLATES.filter((t) => !hiddenSet.has(`alpha:${t.mode}`)),
    [hiddenSet],
  );
  const hiddenCountForCurrentMode =
    project.patternType === 'normal'
      ? BUILTIN_NORMAL_TEMPLATES.length - visibleNormalBuiltins.length
      : BUILTIN_ALPHA_TEMPLATES.length - visibleAlphaBuiltins.length;

  const handleSaveTemplateSubmit = async () => {
    const trimmed = newTemplateName.trim();
    if (!trimmed) return;
    const saved = await saveCurrentAsCustomTemplate(trimmed);
    if (saved) {
      setShowSaveTemplateForm(false);
      setNewTemplateName('');
      setTemplateFeedback(`"${saved.name}" şablonlara eklendi.`);
    }
  };

  const handleRenameSubmit = async () => {
    if (!renamingTemplateId) return;
    const trimmed = renameDraft.trim();
    if (trimmed) {
      await renameCustomTemplateById(renamingTemplateId, trimmed);
    }
    setRenamingTemplateId(null);
    setRenameDraft('');
  };

  const normalComp = useMemo(() => {
    if (project.patternType !== 'normal' || !project.normal) return null;
    return computeNormalPattern(project.normal, project.palette);
  }, [project.patternType, project.normal, project.palette]);

  const normalLoop = useMemo(() => {
    if (project.patternType !== 'normal' || !project.normal) return null;
    return analyzeNormalLoop(project.normal, project.palette);
  }, [project.patternType, project.normal, project.palette]);

  const bridgePreview = useMemo(() => {
    if (project.patternType !== 'normal' || !project.normal || !normalLoop || normalLoop.isSeamless) {
      return null;
    }
    return buildNormalLoopClosure(project.normal, project.palette, 'bridge');
  }, [project.patternType, project.normal, project.palette, normalLoop]);

  const mirrorPreview = useMemo(() => {
    if (project.patternType !== 'normal' || !project.normal || !normalLoop || normalLoop.isSeamless) {
      return null;
    }
    return buildNormalLoopClosure(project.normal, project.palette, 'mirror');
  }, [project.patternType, project.normal, project.palette, normalLoop]);

  const swatchById = useMemo(() => {
    const map = new Map<string, { hex: string; label: string }>();
    project.palette.forEach((s, i) => {
      map.set(s.id, { hex: s.hex, label: s.label ?? getSwatchLetter(i) });
    });
    return map;
  }, [project.palette]);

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
        <StudioTools />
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
                  max={Math.max(60, project.normal.rows)}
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
            <option value="" disabled>Özel palet</option>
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

        {/* 3. Tekrar ve Kesintisiz Döngü */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3
              className="font-display flex items-center gap-1.5 text-[11px] font-semibold tracking-wide uppercase"
              style={{ color: 'var(--muted)' }}
            >
              <Repeat className="h-3 w-3" />
              Tekrar & Döngü
            </h3>
            <span
              className="font-mono-num text-[11px] font-semibold"
              style={{ color: 'var(--amber-text)' }}
            >
              {repeatCount}x
            </span>
          </div>

          <div
            className="space-y-2.5 rounded-xl border p-2.5"
            style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}
          >
            {/* Repeat count stepper + quick chips */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={repeatCount <= 1}
                onClick={() => setRepeatCount(repeatCount - 1)}
                aria-label="Tekrar sayısını azalt"
                className="focus-ring flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors hover:bg-[var(--elevated-hover)] disabled:opacity-35"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--panel)' }}
              >
                <Minus className="h-3 w-3" />
              </button>
              <div className="grid flex-1 grid-cols-6 gap-1">
                {[1, 2, 3, 4, 6, 8].map((n) => {
                  const active = repeatCount === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRepeatCount(n)}
                      className="focus-ring font-mono-num cursor-pointer rounded-md py-1 text-[10px] font-semibold transition-colors"
                      style={
                        active
                          ? { backgroundColor: 'var(--amber)', color: 'var(--amber-ink)' }
                          : {
                              backgroundColor: 'var(--panel)',
                              color: 'var(--muted)',
                              border: '1px solid var(--border)',
                            }
                      }
                    >
                      {n}x
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={repeatCount >= 12}
                onClick={() => setRepeatCount(repeatCount + 1)}
                aria-label="Tekrar sayısını artır"
                className="focus-ring flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors hover:bg-[var(--elevated-hover)] disabled:opacity-35"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--panel)' }}
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
            <p className="text-[10px] leading-snug" style={{ color: 'var(--muted-soft)' }}>
              Şablon uzunluğunu değiştirmeden tekrar sayısını ayarlar.
            </p>

            {/* Ghost continuation seam preview toggle */}
            <button
              type="button"
              onClick={toggleSeamlessPreview}
              aria-pressed={seamlessPreview}
              className="focus-ring flex w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors"
              style={
                seamlessPreview
                  ? {
                      backgroundColor: 'var(--amber-surface)',
                      borderColor: 'var(--border-amber)',
                      color: 'var(--amber-text)',
                    }
                  : {
                      backgroundColor: 'var(--panel)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }
              }
            >
              <span className="flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5" />
                Devam Örgüsünü Göster
              </span>
              <span className="font-mono-num text-[10px] font-semibold uppercase">
                {seamlessPreview ? 'Açık' : 'Kapalı'}
              </span>
            </button>

            {/* Mode-specific live loop diagnostics & non-destructive closure tools */}
            {project.patternType === 'alpha' && project.alpha ? (
              project.alpha.rows % 2 === 0 ? (
                <div
                  className="flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[11px]"
                  style={{
                    backgroundColor: 'var(--amber-surface)',
                    borderColor: 'var(--border-amber)',
                    color: 'var(--amber-text)',
                  }}
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <div className="leading-snug">
                    <div className="font-semibold">Kesintisiz Tekrar ✓</div>
                    <div className="text-[10px] opacity-85">
                      Atkı yönü başa sararken korunur.
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div
                    className="flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[11px]"
                    style={{
                      backgroundColor: 'var(--danger-surface)',
                      borderColor: 'var(--danger)',
                      color: 'var(--danger)',
                    }}
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <div className="leading-snug">
                      <div className="font-semibold">Tek satır ({project.alpha.rows})</div>
                      <div className="text-[10px] opacity-90">
                        2. tekrarda atkı yönü ters döner.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      padAlphaToEvenRows();
                      setLoopFeedback('1 zemin satırı eklendi — atkı yönü eşitlendi.');
                    }}
                    className="focus-ring flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors hover:brightness-110"
                    style={{
                      backgroundColor: 'var(--petrol)',
                      borderColor: 'var(--petrol-border)',
                      color: 'var(--petrol-text-on)',
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    +1 Zemin Satırı Ekle
                  </button>
                </div>
              )
            ) : project.normal && normalLoop ? (
              <div className="space-y-2">
                <div
                  className="flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[11px]"
                  style={
                    normalLoop.isSeamless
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
                  {normalLoop.isSeamless ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  )}
                  <div className="min-w-0 leading-snug">
                    <div className="font-semibold">
                      {normalLoop.isSeamless
                        ? 'Kesintisiz Döngü ✓'
                        : !normalLoop.hasEvenRows
                          ? `Tek Satır (${project.normal.rows}) — Kayma Riski`
                          : normalLoop.cycleCount && normalLoop.cycleCount > 1
                            ? `${normalLoop.cycleCount} Tekrarda Başa Dönüyor`
                            : `İp Sırası Değişiyor (${normalLoop.matchedStrandCount}/${normalLoop.totalStrandCount})`}
                    </div>
                    <div className="text-[10px] opacity-85">
                      {normalLoop.isSeamless
                        ? 'Son ip sırası başlangıçla birebir eşleşiyor.'
                        : !normalLoop.hasEvenRows
                          ? 'Başa sararken parite kaymaması için çift satır gerekir.'
                          : normalLoop.cycleCount && normalLoop.cycleCount > 1
                            ? `İlk tekrar sonunda ipler farklı, ${normalLoop.cycleCount}x sonrası hizalanır.`
                            : 'Çiziminizi silmeden aşağıdaki araçlarla döngüyü kapatabilirsiniz.'}
                    </div>
                  </div>
                </div>

                {normalLoop.cycleCount && normalLoop.cycleCount > 1 && !normalLoop.isSeamless && (
                  <button
                    type="button"
                    onClick={() => {
                      setRepeatCount(normalLoop.cycleCount!);
                      setLoopFeedback(`Tekrar sayısı ${normalLoop.cycleCount}x olarak ayarlandı.`);
                    }}
                    className="focus-ring flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors hover:bg-[var(--elevated-hover)]"
                    style={{
                      backgroundColor: 'var(--amber-surface)',
                      borderColor: 'var(--border-amber)',
                      color: 'var(--amber-text)',
                    }}
                  >
                    <Repeat className="h-3 w-3" />
                    Tekrarı {normalLoop.cycleCount}x Yap
                  </button>
                )}

                {/* Compact start vs end strand comparison strip */}
                {!normalLoop.isSeamless && (
                  <div
                    className="space-y-1.5 rounded-lg border px-2 py-1.5"
                    style={{ backgroundColor: 'var(--panel)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center justify-between text-[9.5px] font-semibold uppercase tracking-wide" style={{ color: 'var(--muted-soft)' }}>
                      <span>Başlangıç</span>
                      <span>Bitiş ({normalLoop.matchedStrandCount}/{normalLoop.totalStrandCount})</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {normalLoop.initialStrings.map((colorId, idx) => {
                        const startSw = swatchById.get(colorId);
                        const endSw = swatchById.get(normalLoop.finalStrings[idx]);
                        const mismatch = normalLoop.finalStrings[idx] !== colorId;
                        return (
                          <div
                            key={idx}
                            title={`Sütun ${idx + 1}: ${startSw?.label ?? '?'} → ${endSw?.label ?? '?'}${mismatch ? ' (farklı)' : ''}`}
                            className="flex flex-col items-center gap-0.5 rounded px-0.5 py-0.5"
                            style={
                              mismatch
                                ? {
                                    outline: '1px solid var(--danger)',
                                    backgroundColor: 'var(--danger-surface)',
                                  }
                                : undefined
                            }
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-full border"
                              style={{
                                backgroundColor: startSw?.hex ?? '#F2A900',
                                borderColor: 'rgba(31, 23, 16, 0.25)',
                              }}
                            />
                            <span
                              className="h-2.5 w-2.5 rounded-full border"
                              style={{
                                backgroundColor: endSw?.hex ?? '#F2A900',
                                borderColor: mismatch ? 'var(--danger)' : 'rgba(31, 23, 16, 0.25)',
                              }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Non-destructive loop closure buttons */}
                {!normalLoop.isSeamless && (
                  <div className="space-y-1.5">
                    {normalLoop.hasEvenRows && (
                      <button
                        type="button"
                        onClick={() => {
                          const res = optimizeNormalLoopInPlace();
                          if (res.isSeamless) {
                            setLoopFeedback('Düğüm yönleri eşitlendi — kesintisiz döngü sağlandı!');
                          } else if (res.improved) {
                            setLoopFeedback(
                              `Eşleşen ip ${res.matchedBefore} → ${res.matchedAfter} arttı. Kalanlar için geçiş ekleyebilirsiniz.`,
                            );
                          } else {
                            setLoopFeedback(
                              'Uzunluğu sabit tutarak daha fazla eşleşemedi; geçiş veya ayna kapanış kullanın.',
                            );
                          }
                        }}
                        className="focus-ring flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors hover:brightness-110"
                        style={{
                          backgroundColor: 'var(--amber)',
                          borderColor: 'var(--border-amber)',
                          color: 'var(--amber-ink)',
                        }}
                      >
                        <Wand2 className="h-3.5 w-3.5" />
                        Düğüm Eşitle (Uzunluk Sabit)
                      </button>
                    )}

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const res = closeNormalLoop('bridge');
                          setLoopFeedback(
                            res.isSeamless
                              ? res.addedRows === 0
                                ? 'Örüntü başlangıcı hizalandı — döngü ek satırsız kapatıldı ✓'
                                : `+${res.addedRows} geçiş satırıyla döngü kapatıldı ✓`
                              : `+${res.addedRows} satır eklendi.`,
                          );
                        }}
                        className="focus-ring flex cursor-pointer items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[10.5px] font-semibold transition-colors hover:bg-[var(--elevated-hover)]"
                        style={{
                          backgroundColor: 'var(--panel)',
                          borderColor: 'var(--petrol-border)',
                          color: 'var(--petrol-ink)',
                        }}
                      >
                        <GitMerge className="h-3 w-3 shrink-0" />
                        <span className="truncate">
                          Geçiş (+{bridgePreview?.addedRows ?? 0})
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const res = closeNormalLoop('mirror');
                          setLoopFeedback(
                            res.isSeamless
                              ? `+${res.addedRows} ayna satırıyla döngü kapatıldı ✓`
                              : `+${res.addedRows} ayna satırı eklendi.`,
                          );
                        }}
                        className="focus-ring flex cursor-pointer items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[10.5px] font-semibold transition-colors hover:bg-[var(--elevated-hover)]"
                        style={{
                          backgroundColor: 'var(--panel)',
                          borderColor: 'var(--border-strong)',
                          color: 'var(--text-bright)',
                        }}
                      >
                        <RotateCcw className="h-3 w-3 shrink-0" />
                        <span className="truncate">
                          Ayna (+{mirrorPreview?.addedRows ?? 0})
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {loopFeedback && (
                  <div
                    role="status"
                    className="rounded-lg border px-2 py-1.5 text-[10px] leading-snug"
                    style={{
                      backgroundColor: 'var(--panel)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  >
                    {loopFeedback}
                  </div>
                )}
              </div>
            ) : null}

            {/* Compact wrist-size summary linking to full-length cut calculator */}
            <div
              className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5"
              style={{ backgroundColor: 'var(--panel)', borderColor: 'var(--border)' }}
            >
              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-1 text-[10.5px] font-semibold" style={{ color: 'var(--text-bright)' }}>
                  <Ruler className="h-3 w-3 shrink-0" style={{ color: 'var(--amber-text)' }} />
                  <span className="truncate font-mono-num">
                    Bilek {sizing.wristCm} cm → {wristPlan.targetRows} sat.
                  </span>
                </div>
                <div className="font-mono-num text-[9.5px]" style={{ color: 'var(--muted-soft)' }}>
                  {wristPlan.totalMeters.toFixed(2)} m toplam ip
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('sizing')}
                className="focus-ring shrink-0 cursor-pointer rounded-md border px-2 py-1 text-[10px] font-semibold transition-colors hover:bg-[var(--elevated-hover)]"
                style={{
                  backgroundColor: 'var(--amber-surface)',
                  borderColor: 'var(--border-amber)',
                  color: 'var(--amber-text)',
                }}
              >
                Tam Boy & Kesim
              </button>
            </div>
          </div>
        </section>

        {/* 4. Moda Özel Yardımcılar & Hazır Şablonlar */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3
              className="font-display text-[11px] font-semibold tracking-wide uppercase"
              style={{ color: 'var(--muted)' }}
            >
              {project.patternType === 'alpha' ? 'Hazır Motif & Simetri' : 'Hazır Simetri Şablonları'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowSaveTemplateForm((prev) => {
                  const next = !prev;
                  if (next) {
                    setNewTemplateName(project.title.trim().slice(0, 32) || 'Özel Şablon');
                    setTemplateFeedback(null);
                  }
                  return next;
                });
              }}
              className="focus-ring flex shrink-0 cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-semibold transition-colors hover:bg-[var(--elevated-hover)]"
              style={{
                backgroundColor: showSaveTemplateForm ? 'var(--amber-surface)' : 'var(--elevated)',
                borderColor: showSaveTemplateForm ? 'var(--border-amber)' : 'var(--border)',
                color: showSaveTemplateForm ? 'var(--amber-text)' : 'var(--text)',
              }}
            >
              <Plus className="h-3 w-3" />
              Kaydet
            </button>
          </div>

          {/* Inline save-current-as-template form */}
          {showSaveTemplateForm && (
            <div
              className="space-y-2 rounded-xl border p-2.5"
              style={{
                backgroundColor: 'var(--elevated)',
                borderColor: 'var(--border-amber)',
              }}
            >
              <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--muted)' }}>
                <span className="font-semibold" style={{ color: 'var(--amber-text)' }}>
                  Çizimi Şablon Kaydet
                </span>
                <span className="font-mono-num">
                  {project.patternType === 'alpha' && project.alpha
                    ? `${project.alpha.cols}×${project.alpha.rows}`
                    : project.normal
                      ? `${project.normal.stringCount} ip · ${project.normal.rows} sat.`
                      : ''}
                </span>
              </div>
              <input
                type="text"
                autoFocus
                maxLength={48}
                value={newTemplateName}
                onChange={(e) => setNewTemplateName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleSaveTemplateSubmit();
                  } else if (e.key === 'Escape') {
                    setShowSaveTemplateForm(false);
                  }
                }}
                placeholder="Şablon adı..."
                className="focus-ring w-full rounded-lg border px-2.5 py-1.5 text-xs"
                style={{
                  backgroundColor: 'var(--panel)',
                  borderColor: 'var(--border)',
                  color: 'var(--text-bright)',
                }}
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!newTemplateName.trim()}
                  onClick={() => void handleSaveTemplateSubmit()}
                  className="focus-ring flex-1 cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
                  style={{
                    backgroundColor: 'var(--amber)',
                    color: 'var(--amber-ink)',
                  }}
                >
                  Ekle
                </button>
                <button
                  type="button"
                  onClick={() => setShowSaveTemplateForm(false)}
                  className="focus-ring cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-medium"
                  style={{
                    backgroundColor: 'var(--panel)',
                    borderColor: 'var(--border)',
                    color: 'var(--muted)',
                  }}
                >
                  Vazgeç
                </button>
              </div>
            </div>
          )}

          {project.patternType === 'alpha' && project.alpha ? (
            <div className="space-y-2.5">
              <div className="space-y-2 rounded-xl border p-2.5" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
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

              {visibleAlphaBuiltins.length > 0 && (
                <div className="grid grid-cols-2 gap-1.5">
                  {visibleAlphaBuiltins.map((tpl) => (
                    <div key={tpl.mode} className="group relative">
                      <button
                        type="button"
                        onClick={() => applyAlphaSymmetry(tpl.mode)}
                        className="focus-ring flex w-full cursor-pointer items-center justify-start gap-1.5 rounded-lg border px-2 py-1.5 pr-6 text-[11px] font-medium transition-colors hover:bg-[var(--elevated-hover)]"
                        style={{
                          backgroundColor: 'var(--elevated)',
                          borderColor: 'var(--border)',
                          color: 'var(--text-bright)',
                        }}
                      >
                        {tpl.icon}
                        <span className="truncate">{tpl.label}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          hideBuiltinTemplate(`alpha:${tpl.mode}`);
                        }}
                        title={`${tpl.label} şablonunu kaldır`}
                        aria-label={`${tpl.label} şablonunu kaldır`}
                        className="focus-ring absolute top-1 right-1 flex h-4 w-4 cursor-pointer items-center justify-center rounded opacity-0 transition-opacity hover:bg-[var(--danger-surface)] group-hover:opacity-90"
                        style={{ color: 'var(--muted)' }}
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : project.normal ? (
            <div className="space-y-2">
              {visibleNormalBuiltins.length > 0 && (
                <div className="grid grid-cols-2 gap-1.5">
                  {visibleNormalBuiltins.map((tpl) => (
                    <div key={tpl.mode} className="group relative">
                      <button
                        type="button"
                        onClick={() => applyNormalSymmetry(tpl.mode)}
                        className="focus-ring flex w-full cursor-pointer items-center justify-start gap-1.5 rounded-lg border px-2 py-1.5 pr-6 text-[11px] font-medium transition-colors hover:bg-[var(--elevated-hover)]"
                        style={{
                          backgroundColor: 'var(--elevated)',
                          borderColor: 'var(--border)',
                          color: 'var(--text-bright)',
                        }}
                      >
                        {tpl.icon}
                        <span className="truncate">{tpl.label}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          hideBuiltinTemplate(`normal:${tpl.mode}`);
                        }}
                        title={`${tpl.label} şablonunu kaldır`}
                        aria-label={`${tpl.label} şablonunu kaldır`}
                        className="focus-ring absolute top-1 right-1 flex h-4 w-4 cursor-pointer items-center justify-center rounded opacity-0 transition-opacity hover:bg-[var(--danger-surface)] group-hover:opacity-90"
                        style={{ color: 'var(--muted)' }}
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          {hiddenCountForCurrentMode > 0 && (
            <button
              type="button"
              onClick={() => restoreBuiltinTemplates(project.patternType)}
              className="focus-ring flex w-full cursor-pointer items-center justify-center gap-1 rounded-lg border border-dashed px-2 py-1 text-[10px] font-medium transition-colors hover:bg-[var(--elevated)]"
              style={{
                borderColor: 'var(--border-strong)',
                color: 'var(--muted)',
              }}
            >
              <RotateCcw className="h-2.5 w-2.5" />
              Kaldırılan Hazır Şablonları Geri Getir ({hiddenCountForCurrentMode})
            </button>
          )}

          {/* User-saved custom templates */}
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between gap-2">
              <span
                className="font-display text-[10px] font-semibold tracking-wider uppercase"
                style={{ color: 'var(--muted-soft)' }}
              >
                Kayıtlı Şablonlarım ({activeCustomTemplates.length})
              </span>
              {activeCustomTemplates.length > 0 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setApplyIncludeColors((prev) => !prev)}
                    aria-pressed={applyIncludeColors}
                    title="Uygularken şablonun kayıtlı renklerini de yükle"
                    className="focus-ring cursor-pointer rounded border px-1.5 py-0.5 text-[9.5px] font-semibold transition-colors"
                    style={
                      applyIncludeColors
                        ? {
                            backgroundColor: 'var(--amber-surface)',
                            borderColor: 'var(--border-amber)',
                            color: 'var(--amber-text)',
                          }
                        : {
                            backgroundColor: 'var(--panel)',
                            borderColor: 'var(--border)',
                            color: 'var(--muted-soft)',
                          }
                    }
                  >
                    Renkler
                  </button>
                  <button
                    type="button"
                    onClick={() => setApplyResizeToTemplate((prev) => !prev)}
                    aria-pressed={applyResizeToTemplate}
                    title="Uygularken proje boyutunu şablon boyutuna göre değiştir"
                    className="focus-ring cursor-pointer rounded border px-1.5 py-0.5 text-[9.5px] font-semibold transition-colors"
                    style={
                      applyResizeToTemplate
                        ? {
                            backgroundColor: 'var(--petrol-surface)',
                            borderColor: 'var(--petrol-border)',
                            color: 'var(--petrol-ink)',
                          }
                        : {
                            backgroundColor: 'var(--panel)',
                            borderColor: 'var(--border)',
                            color: 'var(--muted-soft)',
                          }
                    }
                  >
                    Boyut
                  </button>
                </div>
              )}
            </div>

            {activeCustomTemplates.length === 0 ? (
              <div
                className="rounded-lg border border-dashed px-2.5 py-2 text-[10px]"
                style={{
                  borderColor: 'var(--border)',
                  color: 'var(--muted-soft)',
                }}
              >
                Çiziminizi &ldquo;+ Kaydet&rdquo; ile buraya ekleyebilirsiniz.
              </div>
            ) : (
              <div className="space-y-1">
                {activeCustomTemplates.map((tpl) => {
                  const isRenaming = renamingTemplateId === tpl.id;
                  const dims =
                    tpl.patternType === 'normal' && tpl.normal
                      ? `${tpl.normal.stringCount} ip · ${tpl.normal.rows} sat.`
                      : tpl.alpha
                        ? `${tpl.alpha.cols}×${tpl.alpha.rows}`
                        : '';
                  return (
                    <div
                      key={tpl.id}
                      className="group flex items-center gap-2 rounded-lg border p-1.5 transition-colors hover:bg-[var(--elevated-hover)]"
                      style={{
                        backgroundColor: 'var(--elevated)',
                        borderColor: 'var(--border)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          applyCustomTemplate(tpl.id, {
                            includeColors: applyIncludeColors,
                            resizeToTemplate: applyResizeToTemplate,
                          });
                          setTemplateFeedback(`"${tpl.name}" uygulandı.`);
                        }}
                        className="focus-ring flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                      >
                        <TemplateMiniPreview template={tpl} />
                        {isRenaming ? (
                          <input
                            type="text"
                            autoFocus
                            maxLength={48}
                            value={renameDraft}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              e.stopPropagation();
                              if (e.key === 'Enter') {
                                void handleRenameSubmit();
                              } else if (e.key === 'Escape') {
                                setRenamingTemplateId(null);
                              }
                            }}
                            className="focus-ring min-w-0 flex-1 rounded border px-1.5 py-0.5 text-[11px]"
                            style={{
                              backgroundColor: 'var(--panel)',
                              borderColor: 'var(--border-amber)',
                              color: 'var(--text-bright)',
                            }}
                          />
                        ) : (
                          <div className="min-w-0 flex-1">
                            <div
                              className="truncate text-[11px] font-medium leading-tight"
                              style={{ color: 'var(--text-bright)' }}
                            >
                              {tpl.name}
                            </div>
                            <div
                              className="font-mono-num text-[9.5px] leading-tight"
                              style={{ color: 'var(--muted-soft)' }}
                            >
                              {dims}
                            </div>
                          </div>
                        )}
                      </button>

                      <div className="flex shrink-0 items-center gap-0.5">
                        {isRenaming ? (
                          <button
                            type="button"
                            onClick={() => void handleRenameSubmit()}
                            aria-label="Yeniden adlandırmayı kaydet"
                            className="focus-ring flex h-6 w-6 cursor-pointer items-center justify-center rounded hover:bg-[var(--amber-surface)]"
                            style={{ color: 'var(--amber-text)' }}
                          >
                            <Check className="h-3 w-3" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingTemplateId(tpl.id);
                              setRenameDraft(tpl.name);
                            }}
                            title="Yeniden adlandır"
                            aria-label={`${tpl.name} adını düzenle`}
                            className="focus-ring flex h-6 w-6 cursor-pointer items-center justify-center rounded opacity-60 transition-opacity hover:bg-[var(--panel)] hover:opacity-100"
                            style={{ color: 'var(--muted)' }}
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            void deleteCustomTemplateById(tpl.id);
                            setTemplateFeedback(`"${tpl.name}" silindi.`);
                          }}
                          title="Şablonu sil"
                          aria-label={`${tpl.name} şablonunu sil`}
                          className="focus-ring flex h-6 w-6 cursor-pointer items-center justify-center rounded opacity-60 transition-opacity hover:bg-[var(--danger-surface)] hover:opacity-100"
                          style={{ color: 'var(--danger)' }}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {templateFeedback && (
              <div
                role="status"
                className="rounded-lg border px-2 py-1 text-[10px]"
                style={{
                  backgroundColor: 'var(--panel)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                {templateFeedback}
              </div>
            )}
          </div>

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
