import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileCode2,
  FileImage,
  Printer,
  Film,
  Grid3X3,
  Layers,
  Loader2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  exportAnimatedGif,
  exportWebmVideo,
  renderAnimationFrame,
} from '../../core/exporter/animationExporter';
import {
  downloadExportResult,
  exportHighResPng,
} from '../../core/exporter/pngExporter';
import { exportPatternPdf } from './PatternPdf';
import { exportVectorSvg } from '../../core/exporter/svgExporter';
import { getProjectRepeatCount, getProjectSizing, useProjectStore } from '../../store/useProjectStore';
import type {
  ExportAnimationMode,
  ExportAnimationOptions,
  ExportStaticOptions,
} from '../../types/bracelet';

type ResolutionPresetId = '480p' | '720p' | '1080p';

const RESOLUTION_PRESETS: Array<{
  id: ResolutionPresetId;
  label: string;
  width: number;
  height: number;
}> = [
  { id: '480p', label: '480p', width: 854, height: 480 },
  { id: '720p', label: '720p', width: 1280, height: 720 },
  { id: '1080p', label: '1080p', width: 1920, height: 1080 },
];

const BACKGROUND_OPTIONS: Array<{
  id: ExportStaticOptions['background'];
  label: string;
  swatch: string;
}> = [
  { id: 'theme', label: 'Tema', swatch: 'linear-gradient(135deg, #201C18 50%, #F2A900 50%)' },
  { id: 'parchment', label: 'Parşömen', swatch: '#FAF5E6' },
  { id: 'obsidian', label: 'Obsidiyen', swatch: '#161412' },
  {
    id: 'transparent',
    label: 'Şeffaf',
    swatch:
      'repeating-conic-gradient(#8C7F6A 0% 25%, #2B2520 0% 50%) 50% / 10px 10px',
  },
];

const ANIMATION_MODES: Array<{
  id: ExportAnimationMode;
  title: string;
  description: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'row-by-row',
    title: 'Satır Satır Örme',
    description: 'Yukarıdan aşağıya aktif sıra parlamasıyla adım adım dokuma.',
    icon: Layers,
  },
  {
    id: 'knot-by-knot',
    title: 'Düğüm Düğüm Örme',
    description: 'Alpha zig-zag veya Normal sıralı tekil düğüm animasyonu.',
    icon: Grid3X3,
  },
  {
    id: 'showcase',
    title: 'Vitrin',
    description: 'Gerçekçi ip dokusu ve sıcak ışıkla süzülen bitmiş bileklik.',
    icon: Sparkles,
  },
];

const QUALITY_OPTIONS: Array<{
  id: ExportAnimationOptions['quality'];
  label: string;
}> = [
  { id: 'draft', label: 'Taslak' },
  { id: 'standard', label: 'Standart' },
  { id: 'high', label: 'Yüksek' },
];

interface ToastState {
  id: number;
  kind: 'success' | 'error' | 'info';
  title: string;
  detail?: string;
}

interface ToggleRowProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({
  label,
  description,
  checked,
  onChange,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="focus-ring flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-[var(--elevated-hover)]"
    style={{
      border: '1px solid var(--border)',
      backgroundColor: checked ? 'var(--amber-surface)' : 'var(--elevated)',
    }}
  >
    <div className="min-w-0">
      <div className="truncate text-xs font-medium text-[var(--text-bright)]">
        {label}
      </div>
      {description && (
        <div className="truncate text-[11px] text-[var(--muted)]">{description}</div>
      )}
    </div>
    <span
      className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors"
      style={{
        backgroundColor: checked ? 'var(--amber)' : 'var(--panel)',
        border: '1px solid var(--border-strong)',
      }}
    >
      <span
        className="inline-block h-3.5 w-3.5 rounded-full transition-transform"
        style={{
          backgroundColor: checked ? 'var(--amber-ink)' : 'var(--muted)',
          transform: checked ? 'translateX(17px)' : 'translateX(2px)',
        }}
      />
    </span>
  </button>
);

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ExportStudio: React.FC = () => {
  const project = useProjectStore((s) => s.project);
  const theme = useProjectStore((s) => s.theme);

  // Static export options
  const [pngScale, setPngScale] = useState<1 | 2 | 4>(2);
  const [staticBackground, setStaticBackground] =
    useState<ExportStaticOptions['background']>('theme');
  const [includeTitleStatic, setIncludeTitleStatic] = useState(true);
  const [includeYarnGuide, setIncludeYarnGuide] = useState(true);
  const [includeGrid, setIncludeGrid] = useState(true);
  const [includeArrows, setIncludeArrows] = useState(true);
  const [includeLegend, setIncludeLegend] = useState(true);
  const [staticRealistic, setStaticRealistic] = useState(false);
  const projectRepeat = getProjectRepeatCount(project);
  const [pdfFullLength, setPdfFullLength] = useState(useProjectStore.getState().previewFullLength);
  const [monochrome, setMonochrome] = useState(false);
  const [pdfRepeat, setPdfRepeat] = useState(projectRepeat);
  const [staticRepeat, setStaticRepeat] = useState(projectRepeat);

  // Animation export options
  const [animMode, setAnimMode] = useState<ExportAnimationMode>('row-by-row');
  const [fps, setFps] = useState(18);
  const [durationSeconds, setDurationSeconds] = useState(4);
  const [resolutionId, setResolutionId] = useState<ResolutionPresetId>('720p');
  const [animRepeat, setAnimRepeat] = useState(projectRepeat);

  useEffect(() => {
    const synced = getProjectRepeatCount(project);
    setPdfRepeat(synced);
    setStaticRepeat(synced);
    setAnimRepeat(synced);
  }, [project.id, project.repeatCount]);
  const [animQuality, setAnimQuality] =
    useState<ExportAnimationOptions['quality']>('standard');
  const [animRealistic, setAnimRealistic] = useState(false);
  const [animTitle, setAnimTitle] = useState(true);
  const [animCounter, setAnimCounter] = useState(true);
  const [animProgressBar, setAnimProgressBar] = useState(true);

  // Live preview playback state
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewStageRef = useRef<HTMLDivElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [previewProgress, setPreviewProgress] = useState(0);
  const progressRef = useRef(0);
  const lastFrameTimeRef = useRef<number | null>(null);

  // Export progress & toast feedback
  const [isExporting, setIsExporting] = useState(false);
  const [activeTask, setActiveTask] = useState<'pdf' | 'png' | 'svg' | 'gif' | 'webm' | null>(null);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatusText, setExportStatusText] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const selectedResolution = useMemo(
    () => RESOLUTION_PRESETS.find((r) => r.id === resolutionId) ?? RESOLUTION_PRESETS[1],
    [resolutionId],
  );

  const animExportOptions = useMemo<ExportAnimationOptions>(
    () => ({
      mode: animMode,
      width: selectedResolution.width,
      height: selectedResolution.height,
      fps,
      durationSeconds,
      repeatCount: animRepeat,
      theme,
      includeTitle: animTitle,
      includeRowCounter: animCounter,
      includeProgressBar: animProgressBar,
      realistic: animRealistic,
      quality: animQuality,
      format: 'gif',
    }),
    [
      animMode,
      selectedResolution,
      fps,
      durationSeconds,
      animRepeat,
      theme,
      animTitle,
      animCounter,
      animProgressBar,
      animRealistic,
      animQuality,
    ],
  );

  const staticExportOptions = useMemo<ExportStaticOptions>(
    () => ({
      scale: pngScale,
      includeLegend,
      includeYarnGuide,
      includeGrid,
      includeArrows,
      includeTitle: includeTitleStatic,
      realistic: staticRealistic,
      theme,
      background: staticBackground,
      repeatCount: staticRepeat,
    }),
    [
      pngScale,
      includeLegend,
      includeYarnGuide,
      includeGrid,
      includeArrows,
      includeTitleStatic,
      staticRealistic,
      theme,
      staticBackground,
      staticRepeat,
    ],
  );

  const showToast = useCallback(
    (kind: ToastState['kind'], title: string, detail?: string) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), kind, title, detail });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, 4800);
    },
    [],
  );

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const drawPreviewFrame = useCallback(
    (progressValue: number) => {
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(320, Math.round(rect.width || 640));
      const targetH = Math.max(180, Math.round(rect.height || 360));
      const backingW = Math.round(targetW * dpr);
      const backingH = Math.round(targetH * dpr);

      if (canvas.width !== backingW || canvas.height !== backingH) {
        canvas.width = backingW;
        canvas.height = backingH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const totalFrames = Math.max(2, Math.round(fps * durationSeconds));
      renderAnimationFrame(ctx, {
        project,
        progress: progressValue,
        frameIndex: Math.floor(progressValue * (totalFrames - 1)),
        totalFrames,
        exportOptions: {
          ...animExportOptions,
          width: targetW,
          height: targetH,
        },
      });
      ctx.restore();
    },
    [project, fps, durationSeconds, animExportOptions],
  );

  // Live 60 FPS preview loop
  useEffect(() => {
    let rafId = 0;

    const tick = (now: number) => {
      if (lastFrameTimeRef.current === null) {
        lastFrameTimeRef.current = now;
      }
      const deltaSeconds = Math.min(0.1, (now - lastFrameTimeRef.current) / 1000);
      lastFrameTimeRef.current = now;

      if (isPlaying) {
        const next = (progressRef.current + deltaSeconds / durationSeconds) % 1;
        progressRef.current = next;
        setPreviewProgress(next);
        drawPreviewFrame(next);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    if (isPlaying) {
      lastFrameTimeRef.current = null;
      rafId = window.requestAnimationFrame(tick);
    } else {
      drawPreviewFrame(progressRef.current);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isPlaying, durationSeconds, drawPreviewFrame]);

  // Redraw immediately when paused and options/project change
  useEffect(() => {
    if (!isPlaying) {
      drawPreviewFrame(progressRef.current);
    }
  }, [isPlaying, drawPreviewFrame]);

  // Handle stage resize cleanly
  useEffect(() => {
    const stage = previewStageRef.current;
    if (!stage || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      drawPreviewFrame(progressRef.current);
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, [drawPreviewFrame]);

  const handleScrub = (value: number) => {
    const clamped = Math.max(0, Math.min(1, value));
    progressRef.current = clamped;
    setPreviewProgress(clamped);
    drawPreviewFrame(clamped);
  };

  const handleRestart = () => {
    progressRef.current = 0;
    setPreviewProgress(0);
    lastFrameTimeRef.current = null;
    drawPreviewFrame(0);
    setIsPlaying(true);
  };

  const handleCancelExport = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  };

  const handleExportPdf = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setActiveTask('pdf');
    try {
      const filename = await exportPatternPdf({ project, repeats: pdfRepeat, fullLength: pdfFullLength, monochrome });
      if (filename) showToast('success', 'PDF kaydedildi', filename);
    } catch (error) {
      showToast('error', 'PDF kaydedilemedi', error instanceof Error ? error.message : 'Baskı hatası');
    } finally {
      setIsExporting(false);
      setActiveTask(null);
    }
  };

  const handleExportPng = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setActiveTask('png');
    setExportProgress(0.05);
    setExportStatusText('PNG hazırlanıyor...');
    try {
      const result = await exportHighResPng(
        project,
        staticExportOptions,
        (prog, text) => {
          setExportProgress(prog);
          setExportStatusText(text);
        },
      );
      if (!(await downloadExportResult(result))) return;
      showToast(
        'success',
        'PNG başarıyla indirildi',
        `${result.filename} · ${result.width}×${result.height}px · ${formatFileSize(result.blob.size)}`,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'PNG dışa aktarılamadı.';
      showToast('error', 'PNG oluşturulamadı', message);
    } finally {
      setIsExporting(false);
      setActiveTask(null);
      setExportProgress(0);
      setExportStatusText('');
    }
  };

  const handleExportSvg = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setActiveTask('svg');
    setExportProgress(0.45);
    setExportStatusText('Vektörel SVG oluşturuluyor...');
    try {
      const result = await exportVectorSvg(project, staticExportOptions);
      if (!(await downloadExportResult(result))) return;
      showToast(
        'success',
        'Vektörel SVG indirildi',
        `${result.filename} · ${result.width}×${result.height} · ${formatFileSize(result.blob.size)}`,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'SVG dışa aktarılamadı.';
      showToast('error', 'SVG oluşturulamadı', message);
    } finally {
      setIsExporting(false);
      setActiveTask(null);
      setExportProgress(0);
      setExportStatusText('');
    }
  };

  const handleExportGif = async () => {
    if (isExporting) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setIsExporting(true);
    setActiveTask('gif');
    setExportProgress(0.02);
    setExportStatusText('GIF kareleri hazırlanıyor...');
    try {
      const result = await exportAnimatedGif(
        project,
        { ...animExportOptions, format: 'gif' },
        (prog, text) => {
          setExportProgress(prog);
          setExportStatusText(text);
        },
        controller.signal,
      );
      if (!(await downloadExportResult(result))) return;
      showToast(
        'success',
        'Animasyonlu GIF indirildi',
        `${result.filename} · ${result.width}×${result.height}px · ${formatFileSize(result.blob.size)}`,
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        showToast('info', 'GIF dışa aktarma iptal edildi');
      } else {
        const message = err instanceof Error ? err.message : 'GIF kodlanamadı.';
        showToast('error', 'GIF oluşturulamadı', message);
      }
    } finally {
      abortRef.current = null;
      setIsExporting(false);
      setActiveTask(null);
      setExportProgress(0);
      setExportStatusText('');
    }
  };

  const handleExportWebm = async () => {
    if (isExporting) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setIsExporting(true);
    setActiveTask('webm');
    setExportProgress(0.02);
    setExportStatusText('WebM video kaydediliyor...');
    try {
      const result = await exportWebmVideo(
        project,
        { ...animExportOptions, format: 'webm' },
        (prog, text) => {
          setExportProgress(prog);
          setExportStatusText(text);
        },
        controller.signal,
      );
      if (!(await downloadExportResult(result))) return;
      showToast(
        'success',
        'WebM video indirildi',
        `${result.filename} · ${result.width}×${result.height}px · ${formatFileSize(result.blob.size)}`,
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        showToast('info', 'WebM kaydı iptal edildi');
      } else {
        const message = err instanceof Error ? err.message : 'WebM kaydedilemedi.';
        showToast('error', 'WebM oluşturulamadı', message);
      }
    } finally {
      abortRef.current = null;
      setIsExporting(false);
      setActiveTask(null);
      setExportProgress(0);
      setExportStatusText('');
    }
  };

  const estimatedFrames = Math.round(fps * durationSeconds);

  return (
    <div className="relative h-full w-full overflow-y-auto px-4 py-5 md:px-6 lg:px-8">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-5 pb-12">
        {/* Header bar */}
        <header className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: 'var(--amber-surface)',
                  color: 'var(--amber-text)',
                  border: '1px solid var(--border-amber)',
                }}
              >
                <Download className="h-4 w-4" />
              </span>
              <h1 className="font-display truncate text-lg font-semibold tracking-tight text-[var(--text-bright)] md:text-xl">
                Dışa Aktarma Stüdyosu
              </h1>
            </div>
            <p className="mt-1 text-xs text-[var(--muted)]">
              <span className="font-medium text-[var(--text)]">{project.title}</span>
              {' · '}
              {project.patternType === 'alpha' && project.alpha
                ? `Alpha (${project.alpha.cols}×${project.alpha.rows})`
                : project.normal
                  ? `Normal (${project.normal.stringCount} ip × ${project.normal.rows} sıra)`
                  : 'Şablon'}
              {' — A4 PDF, yüksek çözünürlüklü PNG, vektörel SVG, GIF ve WebM üretin.'}
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span
              className="font-mono-num rounded-full px-3 py-1"
              style={{
                backgroundColor: 'var(--petrol-surface)',
                color: 'var(--petrol-ink)',
                border: '1px solid var(--petrol-border)',
              }}
            >
              {project.palette.length} renk paleti
            </span>
          </div>
        </header>

        <section className="glass-panel flex flex-wrap items-center gap-4 rounded-2xl px-5 py-4">
          <div className="mr-auto">
            <h2 className="font-display text-sm font-semibold text-[var(--text-bright)]">A4 örme rehberi</h2>
            <p className="mt-1 text-xs text-[var(--muted)]">İp alışverişi, kesim listesi ve işaretlenebilir sıralar</p>
          </div>
          <select
            aria-label="PDF şablon uzunluğu"
            value={pdfFullLength ? 'full' : pdfRepeat}
            onChange={(event) => {
              const value = event.target.value;
              setPdfFullLength(value === 'full');
              if (value !== 'full') setPdfRepeat(Number(value));
            }}
            className="focus-ring rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3 py-2 text-xs"
          >
            <option value="full">Tam boy · {getProjectSizing(project).wristCm.toLocaleString('tr-TR')} cm bilek</option>
            {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{i + 1} tekrar</option>)}
          </select>
          <label className="flex cursor-pointer items-center gap-2 text-xs">
            <input type="checkbox" checked={monochrome} onChange={e => setMonochrome(e.target.checked)} className="accent-[var(--amber)]" />
            Siyah-beyaz
          </label>
          <button
            type="button"
            disabled={isExporting}
            onClick={handleExportPdf}
            className="focus-ring flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--amber)] px-4 py-2.5 text-sm font-bold text-[var(--amber-ink)] hover:brightness-110 disabled:opacity-55"
          >
            {activeTask === 'pdf' ? <Loader2 size={16} className="animate-spin" /> : <Printer size={16} />}
            {window.ilmekDesktop?.isDesktop ? 'PDF Kaydet' : 'Yazdır / PDF'}
          </button>
        </section>

        {/* Main 2-column grid */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
          {/* LEFT: Static Export Panel */}
          <section className="glass-panel flex flex-col gap-4 rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileImage className="h-4 w-4 text-[var(--amber-text)]" />
                <h2 className="font-display text-sm font-semibold text-[var(--text-bright)]">
                  Statik Dışa Aktarma
                </h2>
              </div>
              <span className="font-mono-num text-[11px] text-[var(--muted)]">
                PNG / SVG
              </span>
            </div>

            {/* PNG Scale */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--muted)]">PNG Ölçeği</span>
                <span className="font-mono-num text-[var(--amber-text)]">
                  {pngScale}x Baskı Kalitesi
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([1, 2, 4] as const).map((s) => {
                  const active = pngScale === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setPngScale(s)}
                      className="focus-ring font-mono-num rounded-xl py-2 text-xs font-semibold transition-all"
                      style={{
                        backgroundColor: active
                          ? 'var(--amber-surface-strong)'
                          : 'var(--elevated)',
                        color: active ? 'var(--text-bright)' : 'var(--muted)',
                        border: active
                          ? '1px solid var(--amber)'
                          : '1px solid var(--border)',
                      }}
                    >
                      {s}x
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Background selector */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-[var(--muted)]">
                Arka Plan
              </span>
              <div className="grid grid-cols-2 gap-2">
                {BACKGROUND_OPTIONS.map((opt) => {
                  const active = staticBackground === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStaticBackground(opt.id)}
                      className="focus-ring flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-all"
                      style={{
                        backgroundColor: active
                          ? 'var(--amber-surface)'
                          : 'var(--elevated)',
                        color: active ? 'var(--text-bright)' : 'var(--text)',
                        border: active
                          ? '1px solid var(--amber)'
                          : '1px solid var(--border)',
                      }}
                    >
                      <span
                        className="h-4 w-4 shrink-0 rounded-md"
                        style={{
                          background: opt.swatch,
                          border: '1px solid var(--border-strong)',
                        }}
                      />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Repeat count */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-medium text-[var(--muted)]">
                  <Repeat className="h-3.5 w-3.5" />
                  Desen Tekrarı
                </span>
                <span className="font-mono-num text-[var(--text-bright)]">
                  {staticRepeat}x
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => {
                  const active = staticRepeat === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setStaticRepeat(n)}
                      className="focus-ring font-mono-num rounded-lg py-1.5 text-xs font-medium transition-all"
                      style={{
                        backgroundColor: active
                          ? 'var(--petrol-surface)'
                          : 'var(--elevated)',
                        color: active ? 'var(--petrol-ink)' : 'var(--muted)',
                        border: active
                          ? '1px solid var(--petrol-border)'
                          : '1px solid var(--border)',
                      }}
                    >
                      {n}x
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Static toggles */}
            <div className="space-y-1.5">
              <span className="mb-1 block text-xs font-medium text-[var(--muted)]">
                İçerik Katmanları
              </span>
              <ToggleRow
                label="Başlık"
                checked={includeTitleStatic}
                onChange={setIncludeTitleStatic}
              />
              <ToggleRow
                label="İp Sırası / Rehber"
                checked={includeYarnGuide}
                onChange={setIncludeYarnGuide}
              />
              <ToggleRow
                label="Izgara"
                checked={includeGrid}
                onChange={setIncludeGrid}
              />
              <ToggleRow
                label="Yön Okları"
                checked={includeArrows}
                onChange={setIncludeArrows}
              />
              <ToggleRow
                label="Renk Lejantı"
                description="Harf kodu, HEX, DMC ve tahmini ip metrajı"
                checked={includeLegend}
                onChange={setIncludeLegend}
              />
              <ToggleRow
                label="Gerçekçi İp Dokusu"
                description="PNG çıktısında bükümlü ip gölgelendirmesi"
                checked={staticRealistic}
                onChange={setStaticRealistic}
              />
            </div>

            {/* Static export buttons */}
            <div className="mt-auto flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                disabled={isExporting}
                onClick={handleExportPng}
                className="focus-ring flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-55"
                style={{
                  backgroundColor: 'var(--amber)',
                  color: 'var(--amber-ink)',
                  boxShadow: 'var(--shadow-amber)',
                }}
              >
                {activeTask === 'png' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileImage className="h-4 w-4" />
                )}
                <span>PNG İndir ({pngScale}x)</span>
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={handleExportSvg}
                className="focus-ring flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-55"
                style={{
                  backgroundColor: 'var(--petrol)',
                  color: 'var(--petrol-text-on)',
                  border: '1px solid var(--petrol-border)',
                }}
              >
                {activeTask === 'svg' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileCode2 className="h-4 w-4" />
                )}
                <span>Vektörel SVG İndir</span>
              </button>
            </div>
          </section>

          {/* RIGHT: Animated Export Studio */}
          <section className="glass-panel flex flex-col gap-5 rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Film className="h-4 w-4 text-[var(--petrol-ink)]" />
                <h2 className="font-display text-sm font-semibold text-[var(--text-bright)]">
                  Animasyonlu Dışa Aktarma Stüdyosu
                </h2>
              </div>
              <span className="font-mono-num text-[11px] text-[var(--muted)]">
                {selectedResolution.width}×{selectedResolution.height} · {fps} FPS ·{' '}
                {estimatedFrames} kare
              </span>
            </div>

            {/* Live Preview Stage */}
            <div
              ref={previewStageRef}
              className="relative overflow-hidden rounded-2xl"
              style={{
                border: '1px solid var(--border-strong)',
                backgroundColor: 'var(--canvas-bg)',
                boxShadow: 'var(--shadow-md)',
              }}
            >
              <div className="aspect-video w-full">
                <canvas
                  ref={previewCanvasRef}
                  className="block h-full w-full"
                  aria-label="Animasyon önizleme tuvali"
                />
              </div>

              {/* Floating transport controls */}
              <div
                className="flex items-center gap-3 px-4 py-2.5 backdrop-blur-md"
                style={{
                  backgroundColor: 'var(--glass-bg)',
                  borderTop: '1px solid var(--border)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setIsPlaying((prev) => !prev)}
                  className="focus-ring inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors"
                  style={{
                    backgroundColor: 'var(--amber-surface)',
                    color: 'var(--amber-text)',
                    border: '1px solid var(--border-amber)',
                  }}
                  title={isPlaying ? 'Duraklat' : 'Oynat'}
                  aria-label={isPlaying ? 'Önizlemeyi duraklat' : 'Önizlemeyi oynat'}
                >
                  {isPlaying ? (
                    <Pause className="h-3.5 w-3.5" />
                  ) : (
                    <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleRestart}
                  className="focus-ring inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-[var(--elevated-hover)]"
                  style={{
                    backgroundColor: 'var(--elevated)',
                    color: 'var(--text)',
                    border: '1px solid var(--border)',
                  }}
                  title="Baştan oynat"
                  aria-label="Animasyonu baştan oynat"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>

                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.002}
                  value={previewProgress}
                  onChange={(e) => {
                    if (isPlaying) setIsPlaying(false);
                    handleScrub(Number.parseFloat(e.target.value));
                  }}
                  className="studio-range flex-1"
                  aria-label="Animasyon zaman çizelgesi"
                />

                <span className="font-mono-num shrink-0 text-[11px] text-[var(--muted)]">
                  {(previewProgress * durationSeconds).toFixed(1)}s /{' '}
                  {durationSeconds.toFixed(1)}s
                </span>
              </div>
            </div>

            {/* Animation Mode Cards */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {ANIMATION_MODES.map((mode) => {
                const Icon = mode.icon;
                const active = animMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setAnimMode(mode.id)}
                    className="focus-ring flex flex-col items-start gap-1.5 rounded-xl p-3.5 text-left transition-all"
                    style={{
                      backgroundColor: active
                        ? 'var(--amber-surface)'
                        : 'var(--elevated)',
                      border: active
                        ? '1px solid var(--amber)'
                        : '1px solid var(--border)',
                      boxShadow: active ? 'var(--shadow-amber)' : 'none',
                    }}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg"
                        style={{
                          backgroundColor: active
                            ? 'var(--amber)'
                            : 'var(--panel)',
                          color: active ? 'var(--amber-ink)' : 'var(--petrol-ink)',
                        }}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      {active && (
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: 'var(--amber)' }}
                        />
                      )}
                    </div>
                    <div className="text-xs font-semibold text-[var(--text-bright)]">
                      {mode.title}
                    </div>
                    <p className="text-[11px] leading-snug text-[var(--muted)]">
                      {mode.description}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Sliders & selectors grid */}
            <div className="grid grid-cols-1 gap-4 rounded-xl p-4 md:grid-cols-2"
              style={{
                backgroundColor: 'var(--elevated)',
                border: '1px solid var(--border)',
              }}
            >
              {/* FPS */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text)]">Kare Hızı (FPS)</span>
                  <span className="font-mono-num text-[var(--amber-text)]">{fps} FPS</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={30}
                  step={1}
                  value={fps}
                  onChange={(e) => setFps(Number.parseInt(e.target.value, 10))}
                  className="studio-range w-full"
                />
              </div>

              {/* Duration */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text)]">Süre</span>
                  <span className="font-mono-num text-[var(--amber-text)]">
                    {durationSeconds} sn
                  </span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={10}
                  step={1}
                  value={durationSeconds}
                  onChange={(e) => setDurationSeconds(Number.parseInt(e.target.value, 10))}
                  className="studio-range w-full"
                />
              </div>

              {/* Resolution */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-[var(--text)]">
                  Çözünürlük
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {RESOLUTION_PRESETS.map((res) => {
                    const active = resolutionId === res.id;
                    return (
                      <button
                        key={res.id}
                        type="button"
                        onClick={() => setResolutionId(res.id)}
                        className="focus-ring flex flex-col items-center rounded-lg py-1.5 text-xs transition-all"
                        style={{
                          backgroundColor: active
                            ? 'var(--petrol-surface)'
                            : 'var(--panel)',
                          color: active ? 'var(--petrol-ink)' : 'var(--muted)',
                          border: active
                            ? '1px solid var(--petrol-border)'
                            : '1px solid var(--border)',
                        }}
                      >
                        <span className="font-mono-num font-semibold">{res.label}</span>
                        <span className="font-mono-num text-[10px] opacity-80">
                          {res.width}×{res.height}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Repeat + Quality */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-[var(--text)]">
                    Tekrar
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => {
                      const active = animRepeat === n;
                      return (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setAnimRepeat(n)}
                          className="focus-ring font-mono-num rounded-lg py-1.5 text-[11px] font-semibold transition-all"
                          style={{
                            backgroundColor: active
                              ? 'var(--amber-surface-strong)'
                              : 'var(--panel)',
                            color: active ? 'var(--text-bright)' : 'var(--muted)',
                            border: active
                              ? '1px solid var(--amber)'
                              : '1px solid var(--border)',
                          }}
                        >
                          {n}x
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="flex items-center gap-1 text-xs font-medium text-[var(--text)]">
                    <SlidersHorizontal className="h-3 w-3" />
                    Kalite
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {QUALITY_OPTIONS.map((q) => {
                      const active = animQuality === q.id;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setAnimQuality(q.id)}
                          className="focus-ring rounded-lg py-2 text-[11px] font-medium transition-all"
                          style={{
                            backgroundColor: active
                              ? 'var(--petrol-surface)'
                              : 'var(--panel)',
                            color: active ? 'var(--petrol-ink)' : 'var(--muted)',
                            border: active
                              ? '1px solid var(--petrol-border)'
                              : '1px solid var(--border)',
                          }}
                        >
                          {q.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Animation overlays & realistic toggle */}
              <div className="grid grid-cols-2 gap-2 md:col-span-2 lg:grid-cols-4">
                <ToggleRow
                  label="Gerçekçi İp"
                  checked={animRealistic}
                  onChange={setAnimRealistic}
                />
                <ToggleRow
                  label="Başlık"
                  checked={animTitle}
                  onChange={setAnimTitle}
                />
                <ToggleRow
                  label="Sıra Sayacı"
                  checked={animCounter}
                  onChange={setAnimCounter}
                />
                <ToggleRow
                  label="İlerleme Çubuğu"
                  checked={animProgressBar}
                  onChange={setAnimProgressBar}
                />
              </div>
            </div>

            {/* Active progress bar */}
            {isExporting && activeTask !== 'pdf' && (
              <div
                className="flex flex-col gap-2 rounded-xl px-4 py-3"
                style={{
                  backgroundColor: 'var(--elevated)',
                  border: '1px solid var(--border-amber)',
                }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-bright)]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--amber-text)]" />
                    <span>{exportStatusText || 'İşleniyor...'}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono-num text-xs font-semibold text-[var(--amber-text)]">
                      %{Math.round(exportProgress * 100)}
                    </span>
                    {(activeTask === 'gif' || activeTask === 'webm') && (
                      <button
                        type="button"
                        onClick={handleCancelExport}
                        className="focus-ring rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors"
                        style={{
                          backgroundColor: 'var(--danger-surface)',
                          color: 'var(--danger)',
                          border: '1px solid var(--danger)',
                        }}
                      >
                        İptal
                      </button>
                    )}
                  </div>
                </div>
                <div
                  className="h-2 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--panel)' }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-150"
                    style={{
                      width: `${Math.max(2, Math.min(100, Math.round(exportProgress * 100)))}%`,
                      background:
                        'linear-gradient(90deg, var(--amber) 0%, var(--petrol-ink) 100%)',
                    }}
                  />
                </div>
              </div>
            )}

            {/* Resolution note for high-res GIF */}
            {resolutionId === '1080p' && !isExporting && (
              <p
                className="rounded-xl px-3 py-2 text-[11px]"
                style={{
                  backgroundColor: 'var(--warning-surface)',
                  color: 'var(--warning)',
                  border: '1px solid var(--border-amber)',
                }}
              >
                1080p GIF kodlama daha fazla bellek ve süre kullanabilir. Sosyal medya videoları
                için <strong>WebM Video İndir</strong> veya GIF için <strong>720p / 480p</strong>{' '}
                önerilir.
              </p>
            )}

            {/* Action buttons */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={isExporting}
                onClick={handleExportGif}
                className="focus-ring flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-55"
                style={{
                  backgroundColor: 'var(--amber)',
                  color: 'var(--amber-ink)',
                  boxShadow: 'var(--shadow-amber)',
                }}
              >
                {activeTask === 'gif' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>GIF İndir (Web Worker)</span>
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={handleExportWebm}
                className="focus-ring flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-55"
                style={{
                  backgroundColor: 'var(--petrol)',
                  color: 'var(--petrol-text-on)',
                  border: '1px solid var(--petrol-border)',
                }}
              >
                {activeTask === 'webm' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Film className="h-4 w-4" />
                )}
                <span>WebM Video İndir</span>
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="glass-elevated fixed right-5 bottom-5 z-50 flex max-w-sm items-start gap-3 rounded-2xl px-4 py-3"
          style={{
            borderColor:
              toast.kind === 'error'
                ? 'var(--danger)'
                : toast.kind === 'success'
                  ? 'var(--petrol-border)'
                  : 'var(--border-amber)',
          }}
        >
          <span className="mt-0.5 shrink-0">
            {toast.kind === 'error' ? (
              <AlertCircle className="h-4 w-4 text-[var(--danger)]" />
            ) : toast.kind === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
            ) : (
              <Sparkles className="h-4 w-4 text-[var(--amber-text)]" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[var(--text-bright)]">
              {toast.title}
            </div>
            {toast.detail && (
              <div className="mt-0.5 break-all text-[11px] text-[var(--muted)]">
                {toast.detail}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="focus-ring rounded-md p-0.5 text-[var(--muted)] hover:text-[var(--text-bright)]"
            aria-label="Bildirimi kapat"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export default ExportStudio;
