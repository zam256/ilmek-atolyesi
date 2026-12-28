import { useEffect, useMemo, useRef, useState } from 'react';
import { BraceletViewer } from '../three/BraceletViewer';
import { ArrowRight, Box, Sparkles, Wand2, X } from 'lucide-react';
import {
  getProjectRepeatCount,
  getProjectSizing,
  useProjectStore,
} from '../../store/useProjectStore';
import { computeAlphaPattern } from '../../core/alphaEngine';
import {
  analyzeNormalLoop,
  computeNormalPattern,
} from '../../core/normalEngine';
import { calculateFullLengthBraceletPlan } from '../../core/wristSizing';
import {
  getAlphaLayoutMetrics,
  getNormalLayoutMetrics,
  renderAlphaGrid,
  renderNormalDiagram,
  renderRealisticBracelet,
} from '../../core/canvasRenderer';

const REPEAT_OPTIONS = [1, 2, 3, 4, 6] as const;
type LivePreviewMode = 'bracelet' | 'diagram' | 'both' | '3d';

function syncCanvasDpr(
  canvas: HTMLCanvasElement,
  w: number,
  h: number,
): CanvasRenderingContext2D | null {
  if (w < 8 || h < 8) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const dpr = Math.min(2.5, window.devicePixelRatio || 1);
  const targetW = Math.floor(w * dpr);
  const targetH = Math.floor(h * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

export function LivePreviewPanel() {
  const project = useProjectStore((s) => s.project);
  const theme = useProjectStore((s) => s.theme);
  const showArrows = useProjectStore((s) => s.showArrows);
  const normalMismatches = useProjectStore((s) => s.normalMismatches);
  const autoSolveNormalPixels = useProjectStore((s) => s.autoSolveNormalPixels);
  const setShowLivePreview = useProjectStore((s) => s.setShowLivePreview);
  const setActiveTab = useProjectStore((s) => s.setActiveTab);
  const setRepeatCount = useProjectStore((s) => s.setRepeatCount);

  const [mode, setMode] = useState<LivePreviewMode>('both');
  const repeatCount = getProjectRepeatCount(project);
  const [showTassels, setShowTassels] = useState(true);

  const braceletBoxRef = useRef<HTMLDivElement>(null);
  const braceletCanvasRef = useRef<HTMLCanvasElement>(null);
  const braceletSizeRef = useRef<{ w: number; h: number }>({ w: 200, h: 200 });

  const diagramBoxRef = useRef<HTMLDivElement>(null);
  const diagramCanvasRef = useRef<HTMLCanvasElement>(null);
  const diagramSizeRef = useRef<{ w: number; h: number }>({ w: 200, h: 220 });

  const rafRef = useRef<number | null>(null);

  const alphaComp = useMemo(() => {
    if (project.patternType !== 'alpha' || !project.alpha) return null;
    return computeAlphaPattern(project.alpha, project.palette);
  }, [project.patternType, project.alpha, project.palette]);

  const normalComp = useMemo(() => {
    if (project.patternType !== 'normal' || !project.normal) return null;
    return computeNormalPattern(project.normal, project.palette);
  }, [project.patternType, project.normal, project.palette]);

  const normalLoop = useMemo(() => {
    if (project.patternType !== 'normal' || !project.normal) return null;
    return analyzeNormalLoop(project.normal, project.palette);
  }, [project.patternType, project.normal, project.palette]);

  const kpis = useMemo(() => {
    const plan = calculateFullLengthBraceletPlan(project, getProjectSizing(project));
    if (project.patternType === 'alpha' && project.alpha) {
      const baseKnots = project.alpha.rows * project.alpha.cols;
      return { baseKnots, totalKnots: baseKnots * repeatCount, totalMeters: plan.totalMeters };
    }
    if (project.patternType === 'normal' && project.normal) {
      const baseKnots = project.normal.knots.reduce((acc, row) => acc + row.length, 0);
      return { baseKnots, totalKnots: baseKnots * repeatCount, totalMeters: plan.totalMeters };
    }
    return { baseKnots: 0, totalKnots: 0, totalMeters: 0 };
  }, [project, repeatCount]);

  const activeMismatchCount = useMemo(() => {
    if (project.patternType !== 'normal' || !normalComp) return 0;
    let count = 0;
    for (const mm of normalMismatches) {
      const knot = normalComp.knots[mm.row]?.[mm.idx];
      if (knot && knot.winnerColorId === mm.actual) count += 1;
    }
    return count;
  }, [project.patternType, normalComp, normalMismatches]);

  const drawNow = useMemo(() => {
    return () => {
      if (mode === 'bracelet' || mode === 'both') {
        const bCanvas = braceletCanvasRef.current;
        if (bCanvas) {
          const { w, h } = braceletSizeRef.current;
          const ctx = syncCanvasDpr(bCanvas, w, h);
          if (ctx) {
            renderRealisticBracelet(ctx, project, {
              theme,
              repeatCount,
              orientation: 'vertical',
              showTassels,
              showShadow: true,
              showBackdrop: true,
              width: w,
              height: h,
            });
          }
        }
      }

      if (mode === 'diagram' || mode === 'both') {
        const dCanvas = diagramCanvasRef.current;
        if (dCanvas) {
          const { w, h } = diagramSizeRef.current;
          const ctx = syncCanvasDpr(dCanvas, w, h);
          if (ctx) {
            ctx.fillStyle = theme === 'dark' ? '#181512' : '#FAF5E6';
            ctx.fillRect(0, 0, w, h);

            const pad = 8;
            const availW = Math.max(40, w - pad * 2);
            const availH = Math.max(40, h - pad * 2);

            if (project.patternType === 'normal' && normalComp) {
              const totalRows = normalComp.rows * repeatCount;
              const metrics = getNormalLayoutMetrics(normalComp.stringCount, totalRows);
              const scale = Math.min(availW / metrics.width, availH / metrics.height, 1);
              const tx = (w - metrics.width * scale) * 0.5;
              const ty = (h - metrics.height * scale) * 0.5;

              ctx.save();
              ctx.translate(tx, ty);
              ctx.scale(scale, scale);
              renderNormalDiagram(ctx, normalComp, project.palette, {
                theme,
                showArrows,
                showGrid: false,
                realistic: false,
                repeatCount,
                ...(repeatCount > 1 ? { repeatBoundaryInterval: normalComp.rows } : {}),
                showRowNumbers: true,
                showStrandLabels: true,
                background: 'transparent',
              });
              ctx.restore();
            } else if (project.patternType === 'alpha' && alphaComp) {
              let maxLeftSlot = 0;
              let maxRightSlot = 0;
              for (const wt of alphaComp.weftThreads ?? []) {
                if (wt.entrySide === 'left' && wt.tabSlot > maxLeftSlot) {
                  maxLeftSlot = wt.tabSlot;
                }
                if (wt.entrySide === 'right' && wt.tabSlot > maxRightSlot) {
                  maxRightSlot = wt.tabSlot;
                }
              }
              const totalRows = alphaComp.rows * repeatCount;
              const metrics = getAlphaLayoutMetrics(alphaComp.cols, totalRows, {
                padLeft: 72 + maxLeftSlot * 30,
                padRight: 72 + maxRightSlot * 30,
              });
              const scale = Math.min(availW / metrics.width, availH / metrics.height, 1);
              const tx = (w - metrics.width * scale) * 0.5;
              const ty = (h - metrics.height * scale) * 0.5;

              ctx.save();
              ctx.translate(tx, ty);
              ctx.scale(scale, scale);
              renderAlphaGrid(ctx, alphaComp, project.palette, {
                theme,
                showGrid: true,
                showArrows,
                realistic: false,
                diagramStyle: 'knots',
                repeatCount,
                ...(repeatCount > 1 ? { repeatBoundaryInterval: alphaComp.rows } : {}),
                showRowNumbers: true,
                showLegendLetters: false,
                background: 'transparent',
              });
              ctx.restore();
            }
          }
        }
      }
    };
  }, [
    mode,
    project,
    alphaComp,
    normalComp,
    theme,
    repeatCount,
    showTassels,
    showArrows,
  ]);

  const scheduleDraw = useMemo(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        drawNow();
      });
    };
  }, [drawNow]);

  useEffect(() => {
    scheduleDraw();
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [scheduleDraw]);

  useEffect(() => {
    const observers: ResizeObserver[] = [];

    if ((mode === 'bracelet' || mode === 'both') && braceletBoxRef.current) {
      const box = braceletBoxRef.current;
      const update = () => {
        const rect = box.getBoundingClientRect();
        braceletSizeRef.current = {
          w: Math.max(1, Math.floor(rect.width)),
          h: Math.max(1, Math.floor(rect.height)),
        };
        scheduleDraw();
      };
      const ro = new ResizeObserver(update);
      ro.observe(box);
      update();
      observers.push(ro);
    }

    if ((mode === 'diagram' || mode === 'both') && diagramBoxRef.current) {
      const box = diagramBoxRef.current;
      const update = () => {
        const rect = box.getBoundingClientRect();
        diagramSizeRef.current = {
          w: Math.max(1, Math.floor(rect.width)),
          h: Math.max(1, Math.floor(rect.height)),
        };
        scheduleDraw();
      };
      const ro = new ResizeObserver(update);
      ro.observe(box);
      update();
      observers.push(ro);
    }

    return () => {
      observers.forEach((ro) => ro.disconnect());
    };
  }, [mode, scheduleDraw]);

  return (
    <aside
      aria-label="Canlı bileklik önizlemesi"
      className="glass-panel relative z-20 flex h-full w-[244px] shrink-0 flex-col border-l xl:w-[264px]"
      style={{
        backgroundColor: 'var(--panel)',
        borderColor: 'var(--border)',
      }}
    >
      {/* Header */}
      <div
        className="flex shrink-0 items-center justify-between border-b px-3 py-2.5"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="animate-pulse-soft h-2 w-2 shrink-0 rounded-full"
            style={{
              backgroundColor: 'var(--amber)',
              boxShadow: '0 0 8px rgba(242, 169, 0, 0.55)',
            }}
            aria-hidden="true"
          />
          <h2
            className="font-display truncate text-xs font-semibold tracking-wide uppercase"
            style={{ color: 'var(--text-bright)' }}
          >
            Canlı Önizleme
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setShowLivePreview(false)}
          title="Canlı önizlemeyi kapat"
          aria-label="Canlı önizlemeyi kapat"
          className="focus-ring flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-[var(--elevated-hover)]"
          style={{ color: 'var(--muted)' }}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Preview modes */}
      <div
        className="shrink-0 space-y-2 border-b px-2.5 py-2"
        style={{ borderColor: 'var(--border)' }}
      >
        <div
          className="grid grid-cols-[1.3fr_1fr_1fr_.8fr] gap-0.5 rounded-lg border p-0.5"
          style={{
            backgroundColor: 'var(--elevated)',
            borderColor: 'var(--border)',
          }}
          role="tablist"
          aria-label="Canlı önizleme modu"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'bracelet'}
            onClick={() => setMode('bracelet')}
            className="focus-ring flex cursor-pointer items-center justify-center gap-1 rounded-md px-1 py-1 text-[10px] font-semibold transition-colors"
            style={
              mode === 'bracelet'
                ? {
                    backgroundColor: 'var(--amber)',
                    color: 'var(--amber-ink)',
                  }
                : { color: 'var(--muted)' }
            }
          >
            <Sparkles className="h-3 w-3 shrink-0" />
            <span>Gerçekçi</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'diagram'}
            onClick={() => setMode('diagram')}
            className="focus-ring flex cursor-pointer items-center justify-center gap-1 rounded-md px-1 py-1 text-[10px] font-semibold transition-colors"
            style={
              mode === 'diagram'
                ? {
                    backgroundColor: 'var(--petrol)',
                    color: 'var(--petrol-text-on)',
                  }
                : { color: 'var(--muted)' }
            }
          >
            <span>Şablon</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'both'}
            onClick={() => setMode('both')}
            className="focus-ring flex cursor-pointer items-center justify-center gap-1 rounded-md px-1 py-1 text-[10px] font-semibold transition-colors"
            style={
              mode === 'both'
                ? {
                    backgroundColor: 'var(--amber)',
                    color: 'var(--amber-ink)',
                  }
                : { color: 'var(--muted)' }
            }
          >
            <span>İkisi</span>
          </button>
          <button type="button" role="tab" title="3B Görünüm" aria-selected={mode === '3d'}
            onClick={() => setMode('3d')}
            className="focus-ring flex cursor-pointer items-center justify-center gap-1 rounded-md py-1 text-[10px] font-semibold"
            style={mode === '3d' ? { background: 'var(--amber)', color: 'var(--amber-ink)' } : { color: 'var(--muted)' }}>
            <Box size={12}/>3B
          </button>
        </div>

        {mode !== '3d' && <>
        {/* Shared repeat pill controls (applies to both diagram & realistic views) */}
        <div className="flex items-center justify-between gap-1.5">
          <div
            className="flex items-center rounded-lg border p-0.5"
            style={{
              backgroundColor: 'var(--elevated)',
              borderColor: 'var(--border)',
            }}
            role="group"
            aria-label="Tekrar sayısı"
          >
            {REPEAT_OPTIONS.map((count) => {
              const active = repeatCount === count;
              return (
                <button
                  key={count}
                  type="button"
                  onClick={() => setRepeatCount(count)}
                  aria-pressed={active}
                  className="font-mono-num focus-ring cursor-pointer rounded-md px-1.5 py-0.5 text-[10px] font-semibold transition-colors"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--amber)',
                          color: 'var(--amber-ink)',
                        }
                      : { color: 'var(--muted)' }
                  }
                >
                  {count}x
                </button>
              );
            })}
            {!(REPEAT_OPTIONS as readonly number[]).includes(repeatCount) && (
              <span
                className="font-mono-num rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                style={{
                  backgroundColor: 'var(--amber)',
                  color: 'var(--amber-ink)',
                }}
              >
                {repeatCount}x
              </span>
            )}
          </div>

          {mode !== 'diagram' ? (
            <button
              type="button"
              onClick={() => setShowTassels((prev) => !prev)}
              aria-pressed={showTassels}
              className="focus-ring flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors"
              style={
                showTassels
                  ? {
                      backgroundColor: 'var(--petrol-surface)',
                      borderColor: 'var(--petrol-border)',
                      color: 'var(--petrol-ink)',
                    }
                  : {
                      backgroundColor: 'var(--elevated)',
                      borderColor: 'var(--border)',
                      color: 'var(--muted)',
                    }
              }
            >
              <Sparkles className="h-2.5 w-2.5" />
              Püskül
            </button>
          ) : project.patternType === 'normal' && normalLoop ? (
            <span
              className="text-[10px] font-semibold"
              style={{ color: normalLoop.isSeamless ? 'var(--amber-text)' : 'var(--petrol-ink)' }}
            >
              {normalLoop.isSeamless
                ? 'Kesintisiz ✓'
                : normalLoop.cycleCount && normalLoop.cycleCount > 1
                  ? `${normalLoop.cycleCount}x Döngü`
                  : 'Döngü Açık'}
            </span>
          ) : null}
        </div>
        </>}
      </div>

      {mode === '3d' ? <BraceletViewer key={project.id} /> : <>
      {/* Live canvas viewport(s) */}
      <div className="flex min-h-0 flex-1 flex-col gap-2 p-2.5">
        {(mode === 'diagram' || mode === 'both') && (
          <div
            className={`flex min-h-0 flex-col overflow-hidden rounded-xl border ${
              mode === 'both' ? 'flex-[1.08]' : 'flex-1'
            }`}
            style={{
              borderColor: 'var(--petrol-border)',
              backgroundColor: theme === 'dark' ? '#181512' : '#FAF5E6',
              boxShadow: 'inset 0 2px 10px rgba(18, 14, 10, 0.22)',
            }}
          >
            {mode === 'both' && (
              <div
                className="flex shrink-0 items-center gap-1.5 border-b px-2 py-1"
                style={{
                  backgroundColor: 'var(--elevated)',
                  borderColor: 'var(--petrol-border)',
                }}
              >
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: 'var(--petrol-ink)' }}
                  aria-hidden="true"
                />
                <span
                  className="font-display text-[9px] font-semibold tracking-wider uppercase leading-none"
                  style={{ color: 'var(--petrol-ink)' }}
                >
                  Düğüm Şablonu
                </span>
              </div>
            )}
            <div ref={diagramBoxRef} className="relative min-h-0 flex-1 overflow-hidden">
              <canvas ref={diagramCanvasRef} className="block h-full w-full" />
            </div>
          </div>
        )}

        {(mode === 'bracelet' || mode === 'both') && (
          <div
            className={`flex min-h-0 flex-col overflow-hidden rounded-xl border ${
              mode === 'both' ? 'flex-[0.92]' : 'flex-1'
            }`}
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--canvas-bg)',
              boxShadow: 'inset 0 2px 10px rgba(18, 14, 10, 0.25)',
            }}
          >
            {mode === 'both' && (
              <div
                className="flex shrink-0 items-center gap-1.5 border-b px-2 py-1"
                style={{
                  backgroundColor: 'var(--elevated)',
                  borderColor: 'var(--border)',
                }}
              >
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: 'var(--amber)' }}
                  aria-hidden="true"
                />
                <span
                  className="font-display text-[9px] font-semibold tracking-wider uppercase leading-none"
                  style={{ color: 'var(--amber-text)' }}
                >
                  Gerçekçi İp
                </span>
              </div>
            )}
            <div ref={braceletBoxRef} className="relative min-h-0 flex-1 overflow-hidden">
              <canvas ref={braceletCanvasRef} className="block h-full w-full" />
            </div>
          </div>
        )}
      </div>

      {/* Mismatch auto-solve hint for Normal pixel editor */}
      {activeMismatchCount > 0 && (
        <div
          className="mx-2.5 mb-2 flex shrink-0 items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5"
          style={{
            backgroundColor: 'var(--danger-surface)',
            borderColor: 'var(--danger)',
          }}
        >
          <span
            className="font-mono-num truncate text-[10px] font-semibold"
            style={{ color: 'var(--danger)' }}
          >
            {activeMismatchCount} uyumsuz karo
          </span>
          <button
            type="button"
            onClick={autoSolveNormalPixels}
            className="focus-ring flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--danger)',
              color: '#FDFBF4',
            }}
          >
            <Wand2 className="h-2.5 w-2.5" />
            Çöz
          </button>
        </div>
      )}

      {/* Footer KPIs & quick jump */}
      <div
        className="shrink-0 space-y-2 border-t px-2.5 py-2.5"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="grid grid-cols-2 gap-1.5">
          <div
            className="rounded-lg border px-2 py-1.5"
            style={{
              backgroundColor: 'var(--elevated)',
              borderColor: 'var(--border)',
            }}
          >
            <div
              className="text-[9px] font-medium uppercase tracking-wide"
              style={{ color: 'var(--muted-soft)' }}
            >
              Düğüm ({repeatCount}x)
            </div>
            <div
              className="font-mono-num text-xs font-semibold leading-tight"
              style={{ color: 'var(--text-bright)' }}
            >
              {kpis.totalKnots}
              {repeatCount > 1 && (
                <span className="ml-1 text-[9px] font-normal" style={{ color: 'var(--muted-soft)' }}>
                  ({kpis.baseKnots})
                </span>
              )}
            </div>
          </div>

          <div
            className="rounded-lg border px-2 py-1.5"
            style={{
              backgroundColor: 'var(--elevated)',
              borderColor: 'var(--border)',
            }}
          >
            <div
              className="text-[9px] font-medium uppercase tracking-wide"
              style={{ color: 'var(--muted-soft)' }}
            >
              Tahmini İp
            </div>
            <div
              className="font-mono-num text-xs font-semibold leading-tight"
              style={{ color: 'var(--amber-text)' }}
            >
              ~{kpis.totalMeters.toFixed(1)} m
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('preview')}
          className="focus-ring flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors hover:brightness-110"
          style={{
            backgroundColor: 'var(--petrol)',
            borderColor: 'var(--petrol-border)',
            color: 'var(--petrol-text-on)',
          }}
        >
          <span>Tam Şablon</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
      </>}
    </aside>
  );
}
