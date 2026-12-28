import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleDot,
  Columns2,
  Copy,
  Download,
  FileCode2,
  Grid3x3,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Minus,
  Plus,
  RotateCcw,
  Ruler,
  Scissors,
  Sparkles,
  Wrench,
  ZoomIn,
} from 'lucide-react';
import type {
  AlphaDiagramStyle,
  AlphaHoverState,
  AlphaLayoutMetrics,
  KnotTensionPreset,
  NormalHoverState,
  NormalLayoutMetrics,
  PatternType,
  PreviewViewMode,
  YarnRequirement,
} from '../../types/bracelet';
import {
  getProjectRepeatCount,
  getProjectSizing,
  useProjectStore,
} from '../../store/useProjectStore';
import {
  getAlphaLayoutMetrics,
  getNormalLayoutMetrics,
  hitTestAlphaDiagram,
  hitTestAlphaGrid,
  hitTestNormalDiagram,
  hitTestNormalSegment,
  renderAlphaGrid,
  renderNormalDiagram,
  renderRealisticBracelet,
} from '../../core/canvasRenderer';
import {
  analyzeNormalLoop,
  computeNormalPattern,
  expandNormalPattern,
} from '../../core/normalEngine';
import { computeAlphaPattern } from '../../core/alphaEngine';
import {
  calculateFullLengthBraceletPlan,
  TENSION_PRESETS,
  TIE_ALLOWANCE_PRESETS,
  WRIST_SIZE_PRESETS,
} from '../../core/wristSizing';
import { exportHighResPng } from '../../core/exporter/pngExporter';
import { exportVectorSvg } from '../../core/exporter/svgExporter';

const VIEW_MODES: Array<{ id: PreviewViewMode; label: string; icon: React.ReactNode }> = [
  { id: 'split', label: 'Yan Yana', icon: <Columns2 className="h-3.5 w-3.5" /> },
  { id: 'diagram', label: 'Teknik Şablon', icon: <Wrench className="h-3.5 w-3.5" /> },
  { id: 'bracelet', label: 'Gerçekçi Bileklik', icon: <Sparkles className="h-3.5 w-3.5" /> },
];

const REPEAT_OPTIONS = [1, 2, 3, 4, 6, 8] as const;

const ROLE_META: Record<NonNullable<YarnRequirement['role']>, { label: string; className: string }> = {
  base: {
    label: 'Zemin',
    className: 'bg-[var(--elevated)] text-[var(--muted)] border border-[var(--border-strong)]',
  },
  motif: {
    label: 'Motif',
    className: 'bg-[var(--amber-surface)] text-[var(--amber-text)] border border-[var(--border-amber)]',
  },
  strand: {
    label: 'İp',
    className: 'bg-[var(--petrol-surface)] text-[var(--petrol-ink)] border border-[var(--petrol-border)]',
  },
};

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function formatKnotTypeLabel(knotType: string): string {
  switch (knotType) {
    case 'FK':
      return 'İleri (FK)';
    case 'BK':
      return 'Geri (BK)';
    case 'FBK':
      return 'İleri-Geri (FBK)';
    case 'BFK':
      return 'Geri-İleri (BFK)';
    default:
      return knotType;
  }
}

function getIdleHoverCaption(patternType: PatternType, alphaStyle: AlphaDiagramStyle): string {
  if (patternType === 'normal') {
    return 'İp izini görmek için düğüm veya ip üzerine gelin';
  }
  return alphaStyle === 'knots'
    ? 'İp yolunu ve düğüm yönünü izlemek için düğüm veya kenar ipi üzerine gelin'
    : 'Hücre bilgisini görmek için şablon üzerine gelin';
}

function getAlphaSidePadding(
  weftThreads: Array<{ isBase: boolean; entrySide: 'left' | 'right'; tabSlot: number }>,
  style: AlphaDiagramStyle,
): { padLeft: number; padRight: number } {
  if (style !== 'knots') {
    return { padLeft: 72, padRight: 72 };
  }
  let maxLeftSlot = 0;
  let maxRightSlot = 0;
  for (let i = 0; i < weftThreads.length; i += 1) {
    const wt = weftThreads[i];
    if (wt.isBase) continue;
    if (wt.entrySide === 'left') {
      if (wt.tabSlot > maxLeftSlot) maxLeftSlot = wt.tabSlot;
    } else if (wt.tabSlot > maxRightSlot) {
      maxRightSlot = wt.tabSlot;
    }
  }
  return {
    padLeft: 72 + maxLeftSlot * 30,
    padRight: 72 + maxRightSlot * 30,
  };
}

export const PatternPreviewTab: React.FC = () => {
  const project = useProjectStore((s) => s.project);
  const theme = useProjectStore((s) => s.theme);
  const showArrows = useProjectStore((s) => s.showArrows);
  const showGrid = useProjectStore((s) => s.showGrid);
  const setShowArrows = useProjectStore((s) => s.setShowArrows);
  const setShowGrid = useProjectStore((s) => s.setShowGrid);
  const setRepeatCount = useProjectStore((s) => s.setRepeatCount);
  const setProjectSizing = useProjectStore((s) => s.setProjectSizing);
  const createFullLengthProject = useProjectStore((s) => s.createFullLengthProject);
  const optimizeNormalLoopInPlace = useProjectStore((s) => s.optimizeNormalLoopInPlace);
  const closeNormalLoop = useProjectStore((s) => s.closeNormalLoop);

  const [viewMode, setViewMode] = useState<PreviewViewMode>('split');
  const [alphaDiagramStyle, setAlphaDiagramStyle] = useState<AlphaDiagramStyle>('knots');
  const [fullLengthView, setFullLengthView] = useState<boolean>(false);
  const [yarnTableTab, setYarnTableTab] = useState<'strands' | 'colors'>('strands');
  const repeatCount = getProjectRepeatCount(project);
  const sizing = getProjectSizing(project);
  const [showTassels, setShowTassels] = useState<boolean>(true);
  const [orientation, setOrientation] = useState<'vertical' | 'horizontal'>('vertical');
  const [realisticZoom, setRealisticZoom] = useState<number>(1.0);
  const [exportingFormat, setExportingFormat] = useState<'png' | 'svg' | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Diagram pan/zoom UI state (synced with refs for 60fps canvas rendering)
  const [diagramZoomDisplay, setDiagramZoomDisplay] = useState<number>(100);
  const [hoverCaption, setHoverCaption] = useState<string>(() =>
    getIdleHoverCaption(project.patternType, 'knots'),
  );

  const diagramCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const diagramContainerRef = useRef<HTMLDivElement | null>(null);
  const realisticCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const realisticViewportRef = useRef<HTMLDivElement | null>(null);

  // Mutable animation & pointer refs (no React re-renders during mousemove/drag)
  const viewStateRef = useRef({
    zoom: 1,
    panX: 0,
    panY: 0,
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
    panStartX: 0,
    panStartY: 0,
    didPanMove: false,
  });

  const realisticCameraRef = useRef({
    zoom: 1,
    panX: 0,
    panY: 0,
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
    panStartX: 0,
    panStartY: 0,
  });
  const renderRealisticRef = useRef<(() => void) | null>(null);

  const normalHoverRef = useRef<NormalHoverState>(null);
  const normalStringWeightsRef = useRef<Float32Array>(new Float32Array(0));
  const normalKnotScalesRef = useRef<Map<string, number>>(new Map());
  const alphaHoverStateRef = useRef<AlphaHoverState>(null);
  const alphaWeftWeightsRef = useRef<Map<string, number>>(new Map());
  const alphaKnotScalesRef = useRef<Map<string, number>>(new Map());
  const lastNormalMetricsRef = useRef<NormalLayoutMetrics | null>(null);
  const lastAlphaMetricsRef = useRef<AlphaLayoutMetrics | null>(null);
  const lastHoverKeyRef = useRef<string>('none');
  const renderOffsetRef = useRef<{ originX: number; originY: number; scale: number }>({
    originX: 0,
    originY: 0,
    scale: 1,
  });
  const dirtyRef = useRef<boolean>(true);
  const rafIdRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const scheduleFrameRef = useRef<(() => void) | null>(null);

  // Compute pattern & yarn requirements
  const normalComputation = useMemo(() => {
    if (project.patternType !== 'normal' || !project.normal) return null;
    return computeNormalPattern(project.normal, project.palette);
  }, [project.patternType, project.normal, project.palette]);

  const alphaComputation = useMemo(() => {
    if (project.patternType !== 'alpha' || !project.alpha) return null;
    return computeAlphaPattern(project.alpha, project.palette);
  }, [project.patternType, project.alpha, project.palette]);

  const normalLoop = useMemo(() => {
    if (project.patternType !== 'normal' || !project.normal) return null;
    return analyzeNormalLoop(project.normal, project.palette);
  }, [project.patternType, project.normal, project.palette]);

  const fullLengthPlan = useMemo(
    () => calculateFullLengthBraceletPlan(project, sizing),
    [project, sizing],
  );

  // Pre-expand computations for diagram rendering & hit testing so repeated or full-length rows match 1:1
  const displayNormalComputation = useMemo(() => {
    if (project.patternType !== 'normal' || !project.normal || !normalComputation) return null;
    if (fullLengthView && fullLengthPlan.fullProject.normal) {
      return computeNormalPattern(fullLengthPlan.fullProject.normal, project.palette);
    }
    const safeRepeat = Math.max(1, Math.min(12, Math.floor(repeatCount)));
    if (safeRepeat <= 1 || project.normal.rows <= 0) return normalComputation;
    const { pattern } = expandNormalPattern(project.normal, safeRepeat);
    return computeNormalPattern(pattern, project.palette);
  }, [
    project.patternType,
    project.normal,
    project.palette,
    normalComputation,
    repeatCount,
    fullLengthView,
    fullLengthPlan.fullProject.normal,
  ]);

  const displayAlphaComputation = useMemo(() => {
    if (project.patternType !== 'alpha' || !project.alpha || !alphaComputation) return null;
    if (fullLengthView && fullLengthPlan.fullProject.alpha) {
      return computeAlphaPattern(fullLengthPlan.fullProject.alpha, project.palette);
    }
    const safeRepeat = Math.max(1, Math.min(12, Math.floor(repeatCount)));
    if (safeRepeat <= 1 || project.alpha.rows <= 0) return alphaComputation;
    const repeatedGrid: string[][] = [];
    for (let rep = 0; rep < safeRepeat; rep += 1) {
      for (let r = 0; r < project.alpha.rows; r += 1) {
        repeatedGrid.push(project.alpha.grid[r] ? project.alpha.grid[r].slice() : []);
      }
    }
    return computeAlphaPattern(
      {
        ...project.alpha,
        rows: project.alpha.rows * safeRepeat,
        grid: repeatedGrid,
      },
      project.palette,
    );
  }, [
    project.patternType,
    project.alpha,
    project.palette,
    alphaComputation,
    repeatCount,
    fullLengthView,
    fullLengthPlan.fullProject.alpha,
  ]);

  const repeatBoundaryInterval = fullLengthView
    ? fullLengthPlan.targetRows > fullLengthPlan.baseRows
      ? fullLengthPlan.baseRows
      : 0
    : repeatCount > 1
      ? project.patternType === 'normal'
        ? (project.normal?.rows ?? 0)
        : (project.alpha?.rows ?? 0)
      : 0;

  // Live render snapshot ref for zero-teardown 60 FPS RAF loop
  const renderStateRef = useRef({
    patternType: project.patternType,
    palette: project.palette,
    displayNormalComputation,
    displayAlphaComputation,
    repeatBoundaryInterval,
    theme,
    showArrows,
    showGrid,
    alphaDiagramStyle,
  });
  renderStateRef.current = {
    patternType: project.patternType,
    palette: project.palette,
    displayNormalComputation,
    displayAlphaComputation,
    repeatBoundaryInterval,
    theme,
    showArrows,
    showGrid,
    alphaDiagramStyle,
  };

  const yarnRequirements = fullLengthPlan.colorTotals;
  const totalKnots = fullLengthPlan.totalKnots;
  const totalCm = fullLengthPlan.totalCm;
  const totalMeters = fullLengthPlan.totalMeters;
  const estimatedSkeins = fullLengthPlan.estimatedSkeins;

  const effectiveProject = fullLengthView ? fullLengthPlan.fullProject : project;
  const effectiveRepeatCount = fullLengthView ? 1 : repeatCount;

  const swatchMap = useMemo(() => {
    const map = new Map(project.palette.map((s) => [s.id, s]));
    return map;
  }, [project.palette]);

  const showToast = useCallback((kind: 'success' | 'error', text: string) => {
    setToast({ kind, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Reset diagram view & animation state when switching projects or pattern types
  useEffect(() => {
    viewStateRef.current.zoom = 1;
    viewStateRef.current.panX = 0;
    viewStateRef.current.panY = 0;
    normalHoverRef.current = null;
    normalStringWeightsRef.current = new Float32Array(0);
    normalKnotScalesRef.current.clear();
    alphaHoverStateRef.current = null;
    alphaWeftWeightsRef.current.clear();
    alphaKnotScalesRef.current.clear();
    lastHoverKeyRef.current = 'none';
    setDiagramZoomDisplay(100);
    setHoverCaption(getIdleHoverCaption(project.patternType, alphaDiagramStyle));
    scheduleFrameRef.current?.();
  }, [project.id, project.patternType]);

  // Clear hover animation caches when switching diagram style or repeat count (preserve zoom/pan)
  useEffect(() => {
    normalHoverRef.current = null;
    normalStringWeightsRef.current = new Float32Array(0);
    normalKnotScalesRef.current.clear();
    alphaHoverStateRef.current = null;
    alphaWeftWeightsRef.current.clear();
    alphaKnotScalesRef.current.clear();
    lastHoverKeyRef.current = 'none';
    setHoverCaption(getIdleHoverCaption(project.patternType, alphaDiagramStyle));
    scheduleFrameRef.current?.();
  }, [alphaDiagramStyle, repeatCount, project.patternType]);

  // Trigger redraw whenever visual options change
  useEffect(() => {
    scheduleFrameRef.current?.();
  }, [
    project.palette,
    displayNormalComputation,
    displayAlphaComputation,
    theme,
    showArrows,
    showGrid,
    alphaDiagramStyle,
    viewMode,
  ]);

  const updateZoom = useCallback((nextZoom: number) => {
    const clamped = clamp(nextZoom, 0.45, 3.2);
    viewStateRef.current.zoom = clamped;
    setDiagramZoomDisplay(Math.round(clamped * 100));
    scheduleFrameRef.current?.();
  }, []);

  const resetDiagramView = useCallback(() => {
    viewStateRef.current.zoom = 1;
    viewStateRef.current.panX = 0;
    viewStateRef.current.panY = 0;
    setDiagramZoomDisplay(100);
    scheduleFrameRef.current?.();
  }, []);

  // Self-scheduling 60 FPS lerped thread-trace & knot-pop canvas loop (0% CPU when settled)
  useEffect(() => {
    if (viewMode === 'bracelet') return;
    const canvas = diagramCanvasRef.current;
    const container = diagramContainerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let disposed = false;
    let width = Math.max(320, container.clientWidth);
    let height = Math.max(360, container.clientHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const offscreen = document.createElement('canvas');
    const offCtx = offscreen.getContext('2d');

    const tick = (now: number) => {
      rafIdRef.current = null;
      if (disposed) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      const s = renderStateRef.current;
      let animating = false;
      const weightLerp = 1 - Math.exp(-dt * 18);
      const scaleLerp = 1 - Math.exp(-dt * 20);

      // Lerp Normal string-trace weights & knot-pop scales
      if (s.patternType === 'normal' && s.displayNormalComputation) {
        const count = s.displayNormalComputation.stringCount;
        if (normalStringWeightsRef.current.length !== count) {
          normalStringWeightsRef.current = new Float32Array(count);
        }
        const weights = normalStringWeightsRef.current;
        const hover = normalHoverRef.current;
        const targetString = hover?.kind === 'string' ? hover.stringIndex : null;

        for (let i = 0; i < count; i += 1) {
          const target = targetString === i ? 1 : 0;
          const prev = weights[i];
          const next = prev + (target - prev) * weightLerp;
          if (Math.abs(next - target) > 0.004) {
            weights[i] = next;
            animating = true;
          } else {
            weights[i] = target;
            if (prev !== target) dirtyRef.current = true;
          }
        }

        const targetKnotKey =
          hover?.kind === 'knot' ? `${hover.row}:${hover.idx}` : null;
        const knotScales = normalKnotScalesRef.current;
        if (targetKnotKey && !knotScales.has(targetKnotKey)) {
          knotScales.set(targetKnotKey, 0);
        }
        for (const [key, val] of knotScales.entries()) {
          const target = key === targetKnotKey ? 1 : 0;
          const next = val + (target - val) * scaleLerp;
          if (Math.abs(next - target) > 0.004) {
            knotScales.set(key, next);
            animating = true;
          } else if (target === 0) {
            knotScales.delete(key);
            dirtyRef.current = true;
          } else {
            knotScales.set(key, 1);
            if (val !== 1) dirtyRef.current = true;
          }
        }
      } else if (
        s.patternType === 'alpha' &&
        s.displayAlphaComputation &&
        s.alphaDiagramStyle === 'knots'
      ) {
        // Lerp Alpha weft-thread weights & knot-pop scales
        const hover = alphaHoverStateRef.current;
        const targetColorId =
          hover?.kind === 'weft'
            ? hover.colorId
            : hover?.kind === 'cell'
              ? hover.colorId
              : null;
        const weftWeights = alphaWeftWeightsRef.current;
        if (targetColorId && !weftWeights.has(targetColorId)) {
          weftWeights.set(targetColorId, 0);
        }
        for (const [colorId, val] of weftWeights.entries()) {
          const target = colorId === targetColorId ? 1 : 0;
          const next = val + (target - val) * weightLerp;
          if (Math.abs(next - target) > 0.004) {
            weftWeights.set(colorId, next);
            animating = true;
          } else if (target === 0) {
            weftWeights.delete(colorId);
            dirtyRef.current = true;
          } else {
            weftWeights.set(colorId, 1);
            if (val !== 1) dirtyRef.current = true;
          }
        }

        const targetKnotKey =
          hover?.kind === 'cell' ? `${hover.row}:${hover.col}` : null;
        const knotScales = alphaKnotScalesRef.current;
        if (targetKnotKey && !knotScales.has(targetKnotKey)) {
          knotScales.set(targetKnotKey, 0);
        }
        for (const [key, val] of knotScales.entries()) {
          const target = key === targetKnotKey ? 1 : 0;
          const next = val + (target - val) * scaleLerp;
          if (Math.abs(next - target) > 0.004) {
            knotScales.set(key, next);
            animating = true;
          } else if (target === 0) {
            knotScales.delete(key);
            dirtyRef.current = true;
          } else {
            knotScales.set(key, 1);
            if (val !== 1) dirtyRef.current = true;
          }
        }
      }

      if (dirtyRef.current || animating) {
        dirtyRef.current = false;

        // Clear main viewport canvas
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        const bgFill = s.theme === 'dark' ? '#181512' : '#F7F1E2';
        ctx.fillStyle = bgFill;
        ctx.fillRect(0, 0, width, height);

        // Compute logical offscreen diagram at crisp 2x scale
        if (offCtx) {
          const pad = 28;
          const drawScale = 2;

          if (s.patternType === 'normal' && s.displayNormalComputation) {
            const comp = s.displayNormalComputation;
            const cellW = 46;
            const cellH = 44;
            const padX = 48;
            const padTop = 62;
            const padBottom = 56;
            const expected = getNormalLayoutMetrics(comp.stringCount, comp.rows, {
              cellW,
              cellH,
              padX,
              padTop,
              padBottom,
            });
            const targetOffW = Math.max(200, Math.round(expected.width * drawScale));
            const targetOffH = Math.max(200, Math.round(expected.height * drawScale));
            if (offscreen.width !== targetOffW || offscreen.height !== targetOffH) {
              offscreen.width = targetOffW;
              offscreen.height = targetOffH;
            }

            const hover = normalHoverRef.current;
            offCtx.save();
            offCtx.setTransform(drawScale, 0, 0, drawScale, 0, 0);
            offCtx.clearRect(0, 0, expected.width, expected.height);
            const metrics = renderNormalDiagram(offCtx, comp, s.palette, {
              theme: s.theme,
              showArrows: s.showArrows,
              showGrid: s.showGrid,
              realistic: false,
              hover,
              stringWeights: normalStringWeightsRef.current,
              knotScales: normalKnotScalesRef.current,
              hoveredStringIndex: hover?.kind === 'string' ? hover.stringIndex : null,
              hoveredKnot:
                hover?.kind === 'knot' ? { row: hover.row, idx: hover.idx } : null,
              repeatCount: 1,
              ...(s.repeatBoundaryInterval > 0
                ? { repeatBoundaryInterval: s.repeatBoundaryInterval }
                : {}),
              showRowNumbers: true,
              showStrandLabels: true,
              background: 'theme',
              cellW,
              cellH,
              padX,
              padTop,
              padBottom,
            });
            offCtx.restore();
            lastNormalMetricsRef.current = metrics;

            const fitScale = Math.min(
              (width - pad * 2) / Math.max(1, metrics.width),
              (height - pad * 2) / Math.max(1, metrics.height),
              1.15,
            );
            const finalScale = fitScale * viewStateRef.current.zoom;
            const drawW = metrics.width * finalScale;
            const drawH = metrics.height * finalScale;
            const originX = (width - drawW) / 2 + viewStateRef.current.panX;
            const originY = (height - drawH) / 2 + viewStateRef.current.panY;

            renderOffsetRef.current = { originX, originY, scale: finalScale };

            ctx.save();
            ctx.shadowColor =
              s.theme === 'dark' ? 'rgba(10, 8, 6, 0.5)' : 'rgba(77, 42, 0, 0.14)';
            ctx.shadowBlur = 24;
            ctx.shadowOffsetY = 8;
            ctx.drawImage(
              offscreen,
              0,
              0,
              metrics.width * drawScale,
              metrics.height * drawScale,
              originX,
              originY,
              drawW,
              drawH,
            );
            ctx.restore();
          } else if (s.patternType === 'alpha' && s.displayAlphaComputation) {
            const comp = s.displayAlphaComputation;
            const cellSize = 32;
            const { padLeft, padRight } = getAlphaSidePadding(
              comp.weftThreads,
              s.alphaDiagramStyle,
            );
            const padTop = 46;
            const padBottom = 32;
            const expected = getAlphaLayoutMetrics(comp.cols, comp.rows, {
              cellSize,
              padLeft,
              padRight,
              padTop,
              padBottom,
            });

            const targetOffW = Math.max(200, Math.round(expected.width * drawScale));
            const targetOffH = Math.max(200, Math.round(expected.height * drawScale));
            if (offscreen.width !== targetOffW || offscreen.height !== targetOffH) {
              offscreen.width = targetOffW;
              offscreen.height = targetOffH;
            }

            const hover = alphaHoverStateRef.current;
            offCtx.save();
            offCtx.setTransform(drawScale, 0, 0, drawScale, 0, 0);
            offCtx.clearRect(0, 0, expected.width, expected.height);
            const metrics = renderAlphaGrid(offCtx, comp, s.palette, {
              theme: s.theme,
              showGrid: s.showGrid,
              showArrows: s.showArrows,
              realistic: false,
              diagramStyle: s.alphaDiagramStyle,
              hoverCell:
                hover?.kind === 'cell' ? { row: hover.row, col: hover.col } : null,
              hoverState: hover,
              weftWeights:
                s.alphaDiagramStyle === 'knots' ? alphaWeftWeightsRef.current : undefined,
              knotScales:
                s.alphaDiagramStyle === 'knots' ? alphaKnotScalesRef.current : undefined,
              hoveredWarpCol: hover?.kind === 'warp' ? hover.col : null,
              repeatCount: 1,
              ...(s.repeatBoundaryInterval > 0
                ? { repeatBoundaryInterval: s.repeatBoundaryInterval }
                : {}),
              showRowNumbers: true,
              showLegendLetters: true,
              background: 'theme',
              cellSize,
              padLeft,
              padRight,
              padTop,
              padBottom,
            });
            offCtx.restore();
            lastAlphaMetricsRef.current = metrics;

            const fitScale = Math.min(
              (width - pad * 2) / Math.max(1, metrics.width),
              (height - pad * 2) / Math.max(1, metrics.height),
              1.15,
            );
            const finalScale = fitScale * viewStateRef.current.zoom;
            const drawW = metrics.width * finalScale;
            const drawH = metrics.height * finalScale;
            const originX = (width - drawW) / 2 + viewStateRef.current.panX;
            const originY = (height - drawH) / 2 + viewStateRef.current.panY;

            renderOffsetRef.current = { originX, originY, scale: finalScale };

            ctx.save();
            ctx.shadowColor =
              s.theme === 'dark' ? 'rgba(10, 8, 6, 0.5)' : 'rgba(77, 42, 0, 0.14)';
            ctx.shadowBlur = 24;
            ctx.shadowOffsetY = 8;
            ctx.drawImage(
              offscreen,
              0,
              0,
              metrics.width * drawScale,
              metrics.height * drawScale,
              originX,
              originY,
              drawW,
              drawH,
            );
            ctx.restore();
          }
        }

        ctx.restore();
      }

      if (animating || dirtyRef.current) {
        rafIdRef.current = window.requestAnimationFrame(tick);
      }
    };

    const scheduleFrame = () => {
      if (disposed) return;
      dirtyRef.current = true;
      if (rafIdRef.current !== null) return;
      lastTimeRef.current = performance.now();
      rafIdRef.current = window.requestAnimationFrame(tick);
    };

    scheduleFrameRef.current = scheduleFrame;

    const syncSize = () => {
      width = Math.max(320, container.clientWidth);
      height = Math.max(360, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      scheduleFrame();
    };

    syncSize();
    const resizeObserver = new ResizeObserver(syncSize);
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      scheduleFrameRef.current = null;
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      resizeObserver.disconnect();
    };
  }, [viewMode]);

  // Reset realistic simulator camera when project, orientation, or repeat count changes
  useEffect(() => {
    realisticCameraRef.current.panX = 0;
    realisticCameraRef.current.panY = 0;
    renderRealisticRef.current?.();
  }, [project.id, orientation, repeatCount]);

  // Keep realistic camera zoom ref synced with slider state
  useEffect(() => {
    realisticCameraRef.current.zoom = realisticZoom;
    renderRealisticRef.current?.();
  }, [realisticZoom]);

  const resetRealisticView = useCallback(() => {
    realisticCameraRef.current.zoom = 1;
    realisticCameraRef.current.panX = 0;
    realisticCameraRef.current.panY = 0;
    setRealisticZoom(1);
    renderRealisticRef.current?.();
  }, []);

  // Render realistic bracelet canvas using a true camera transform inside a fixed viewport
  useEffect(() => {
    if (viewMode === 'diagram') return;
    const canvas = realisticCanvasRef.current;
    const viewport = realisticViewportRef.current;
    if (!canvas || !viewport) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      const vpW = Math.max(240, viewport.clientWidth);
      const vpH = Math.max(300, viewport.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      const targetW = Math.round(vpW * dpr);
      const targetH = Math.round(vpH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      canvas.style.width = `${vpW}px`;
      canvas.style.height = `${vpH}px`;

      const cam = realisticCameraRef.current;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vpW, vpH);

      ctx.translate(vpW * 0.5 + cam.panX, vpH * 0.5 + cam.panY);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-vpW * 0.5, -vpH * 0.5);

      renderRealisticBracelet(ctx, effectiveProject, {
        theme,
        repeatCount: effectiveRepeatCount,
        orientation,
        showTassels,
        showShadow: true,
        showBackdrop: false,
        width: vpW,
        height: vpH,
      });

      ctx.restore();
    };

    renderRealisticRef.current = render;
    render();
    const ro = new ResizeObserver(render);
    ro.observe(viewport);
    return () => {
      renderRealisticRef.current = null;
      ro.disconnect();
    };
  }, [viewMode, effectiveProject, theme, effectiveRepeatCount, orientation, showTassels]);

  // Native non-passive wheel zoom around cursor for Technical Pattern canvas (prevents page scroll)
  useEffect(() => {
    if (viewMode === 'bracelet') return;
    const canvas = diagramCanvasRef.current;
    if (!canvas) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const cx = rect.width * 0.5;
      const cy = rect.height * 0.5;

      const prevZoom = viewStateRef.current.zoom;
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      const nextZoom = clamp(prevZoom * factor, 0.45, 3.6);
      const ratio = nextZoom / prevZoom;

      viewStateRef.current.panX =
        (sx - cx) - ((sx - cx) - viewStateRef.current.panX) * ratio;
      viewStateRef.current.panY =
        (sy - cy) - ((sy - cy) - viewStateRef.current.panY) * ratio;
      viewStateRef.current.zoom = nextZoom;

      setDiagramZoomDisplay(Math.round(nextZoom * 100));
      scheduleFrameRef.current?.();
    };

    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [viewMode]);

  // Native non-passive wheel zoom around cursor for Realistic Bracelet canvas (prevents page scroll)
  useEffect(() => {
    if (viewMode === 'diagram') return;
    const canvas = realisticCanvasRef.current;
    if (!canvas) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const cx = rect.width * 0.5;
      const cy = rect.height * 0.5;

      const prevZoom = realisticCameraRef.current.zoom;
      const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
      const nextZoom = clamp(Math.round(prevZoom * factor * 100) / 100, 0.65, 2.5);
      const ratio = nextZoom / prevZoom;

      realisticCameraRef.current.panX =
        (sx - cx) - ((sx - cx) - realisticCameraRef.current.panX) * ratio;
      realisticCameraRef.current.panY =
        (sy - cy) - ((sy - cy) - realisticCameraRef.current.panY) * ratio;
      realisticCameraRef.current.zoom = nextZoom;

      setRealisticZoom(nextZoom);
      renderRealisticRef.current?.();
    };

    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [viewMode]);

  const handleRealisticPointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    realisticCameraRef.current.isDragging = true;
    realisticCameraRef.current.dragStartX = e.clientX;
    realisticCameraRef.current.dragStartY = e.clientY;
    realisticCameraRef.current.panStartX = realisticCameraRef.current.panX;
    realisticCameraRef.current.panStartY = realisticCameraRef.current.panY;
  }, []);

  const handleRealisticPointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!realisticCameraRef.current.isDragging) return;
    realisticCameraRef.current.panX =
      realisticCameraRef.current.panStartX + (e.clientX - realisticCameraRef.current.dragStartX);
    realisticCameraRef.current.panY =
      realisticCameraRef.current.panStartY + (e.clientY - realisticCameraRef.current.dragStartY);
    renderRealisticRef.current?.();
  }, []);

  const handleRealisticPointerUp = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    realisticCameraRef.current.isDragging = false;
  }, []);

  // Pointer handlers for diagram pan, zoom & hover string-trace
  const handleDiagramPointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    viewStateRef.current.isDragging = true;
    viewStateRef.current.dragStartX = e.clientX;
    viewStateRef.current.dragStartY = e.clientY;
    viewStateRef.current.panStartX = viewStateRef.current.panX;
    viewStateRef.current.panStartY = viewStateRef.current.panY;
    viewStateRef.current.didPanMove = false;
  }, []);

  const handleDiagramPointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = diagramCanvasRef.current;
      if (!canvas) return;

      if (viewStateRef.current.isDragging) {
        const dx = e.clientX - viewStateRef.current.dragStartX;
        const dy = e.clientY - viewStateRef.current.dragStartY;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
          viewStateRef.current.didPanMove = true;
        }
        viewStateRef.current.panX = viewStateRef.current.panStartX + dx;
        viewStateRef.current.panY = viewStateRef.current.panStartY + dy;
        scheduleFrameRef.current?.();
        return;
      }

      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const { originX, originY, scale } = renderOffsetRef.current;
      if (scale <= 0) return;
      const lx = (px - originX) / scale;
      const ly = (py - originY) / scale;

      if (
        project.patternType === 'normal' &&
        displayNormalComputation &&
        lastNormalMetricsRef.current
      ) {
        const metrics = lastNormalMetricsRef.current;
        const hit = hitTestNormalDiagram(metrics, lx, ly, 1.35);
        let nextHover: NormalHoverState = null;
        let nextKey = 'none';
        let nextCaption = getIdleHoverCaption('normal', alphaDiagramStyle);

        if (hit?.kind === 'knot') {
          nextHover = { kind: 'knot', row: hit.row, idx: hit.idx };
          nextKey = `knot:${hit.row}:${hit.idx}`;
          const knot = displayNormalComputation.knots[hit.row]?.[hit.idx];
          if (knot) {
            const winner = swatchMap.get(knot.winnerColorId);
            nextCaption = `Satır ${hit.row + 1} · Düğüm ${hit.idx + 1} · ${formatKnotTypeLabel(
              knot.knotType,
            )}${winner ? ` (${winner.name})` : ''}`;
          }
        } else if (hit?.kind === 'start-string' || hit?.kind === 'end-string') {
          const matchedPath = displayNormalComputation.stringPaths.find((sp) => {
            if (sp.points.length === 0) return false;
            const pt = hit.kind === 'start-string' ? sp.points[0] : sp.points[sp.points.length - 1];
            return pt.col === hit.col;
          });
          const stringIndex = matchedPath?.stringIndex ?? hit.col;
          nextHover = { kind: 'string', stringIndex };
          nextKey = `string:${stringIndex}`;
          const sw = matchedPath ? swatchMap.get(matchedPath.colorId) : undefined;
          nextCaption = `İp #${stringIndex + 1} izleniyor${sw ? ` · ${sw.label ?? ''} ${sw.name}` : ''}`;
        } else {
          const strandIdx = hitTestNormalSegment(
            metrics,
            displayNormalComputation,
            lx,
            ly,
            Math.max(9, metrics.stringWidth * 1.45),
          );
          if (strandIdx !== null) {
            const sp = displayNormalComputation.stringPaths.find(
              (p) => p.stringIndex === strandIdx,
            );
            const sw = sp ? swatchMap.get(sp.colorId) : undefined;
            nextHover = { kind: 'string', stringIndex: strandIdx };
            nextKey = `string:${strandIdx}`;
            nextCaption = `İp #${strandIdx + 1} izleniyor${sw ? ` · ${sw.label ?? ''} ${sw.name}` : ''}`;
          }
        }

        if (nextKey !== lastHoverKeyRef.current) {
          lastHoverKeyRef.current = nextKey;
          normalHoverRef.current = nextHover;
          scheduleFrameRef.current?.();
          setHoverCaption(nextCaption);
        }
      } else if (
        project.patternType === 'alpha' &&
        displayAlphaComputation &&
        lastAlphaMetricsRef.current
      ) {
        const metrics = lastAlphaMetricsRef.current;
        let nextHover: AlphaHoverState = null;
        let nextKey = 'none';
        let nextCaption = getIdleHoverCaption('alpha', alphaDiagramStyle);

        if (alphaDiagramStyle === 'knots') {
          const hit = hitTestAlphaDiagram(metrics, displayAlphaComputation, lx, ly);
          if (hit?.kind === 'weft-tab') {
            nextHover = { kind: 'weft', colorId: hit.colorId };
            nextKey = `weft:${hit.colorId}`;
            const sw = swatchMap.get(hit.colorId);
            nextCaption = `İp ${sw?.label ?? ''} · ${sw?.name ?? 'Atkı İpi'} izleniyor`;
          } else if (hit?.kind === 'warp') {
            nextHover = { kind: 'warp', col: hit.col };
            nextKey = `warp:${hit.col}`;
            nextCaption = `Baz İp ${hit.col + 1} · Dikey çözgü ipi`;
          } else if (hit?.kind === 'cell') {
            nextHover = { kind: 'cell', row: hit.row, col: hit.col, colorId: hit.colorId };
            nextKey = `cell:${hit.row}:${hit.col}`;
            const cell = displayAlphaComputation.cells[hit.row]?.[hit.col];
            const sw = swatchMap.get(hit.colorId);
            const dirLabel = cell?.direction === 'L' ? '← Sola' : 'Sağa →';
            nextCaption = `Satır ${hit.row + 1}, Sütun ${hit.col + 1} · ${dirLabel}${
              sw ? ` · ${sw.label ?? ''} ${sw.name}` : ''
            }`;
          }
        } else {
          const hit = hitTestAlphaGrid(metrics, lx, ly);
          if (hit?.kind === 'cell') {
            const cell = displayAlphaComputation.cells[hit.row]?.[hit.col];
            nextHover = {
              kind: 'cell',
              row: hit.row,
              col: hit.col,
              colorId: cell?.colorId ?? '',
            };
            nextKey = `cell:${hit.row}:${hit.col}`;
            const sw = cell ? swatchMap.get(cell.colorId) : undefined;
            const dirLabel = cell?.direction === 'L' ? '← Sola' : 'Sağa →';
            nextCaption = `Satır ${hit.row + 1}, Sütun ${hit.col + 1} · ${dirLabel}${
              sw ? ` · ${sw.label ?? ''} ${sw.name}` : ''
            }`;
          }
        }

        if (nextKey !== lastHoverKeyRef.current) {
          lastHoverKeyRef.current = nextKey;
          alphaHoverStateRef.current = nextHover;
          scheduleFrameRef.current?.();
          setHoverCaption(nextCaption);
        }
      }
    },
    [
      project.patternType,
      alphaDiagramStyle,
      displayNormalComputation,
      displayAlphaComputation,
      swatchMap,
    ],
  );

  const handleDiagramPointerUp = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    viewStateRef.current.isDragging = false;
  }, []);

  const handleDiagramPointerLeave = useCallback(() => {
    viewStateRef.current.isDragging = false;
    if (lastHoverKeyRef.current !== 'none') {
      lastHoverKeyRef.current = 'none';
      normalHoverRef.current = null;
      alphaHoverStateRef.current = null;
      scheduleFrameRef.current?.();
      setHoverCaption(getIdleHoverCaption(project.patternType, alphaDiagramStyle));
    }
  }, [project.patternType, alphaDiagramStyle]);

  const handleQuickExport = useCallback(
    async (format: 'png' | 'svg') => {
      setExportingFormat(format);
      try {
        const opts = {
          scale: 2 as const,
          includeLegend: true,
          includeYarnGuide: true,
          includeGrid: showGrid,
          includeArrows: showArrows,
          includeTitle: true,
          realistic: viewMode === 'bracelet',
          theme,
          background: 'theme' as const,
          repeatCount: effectiveRepeatCount,
        };
        const result =
          format === 'png'
            ? await exportHighResPng(effectiveProject, opts)
            : await exportVectorSvg(effectiveProject, opts);
        triggerBlobDownload(result.blob, result.filename);
        showToast('success', `${format.toUpperCase()} dosyası indirildi: ${result.filename}`);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : `${format.toUpperCase()} dışa aktarım hatası.`;
        showToast('error', message);
      } finally {
        setExportingFormat(null);
      }
    },
    [effectiveProject, showGrid, showArrows, viewMode, theme, effectiveRepeatCount, showToast],
  );

  const handleCopyCutList = useCallback(async () => {
    const lines: string[] = [
      `${project.title} — Bilek Ölçüsü Kesim Listesi`,
      `Bilek: ${fullLengthPlan.wristCm} cm · Hedef: ${fullLengthPlan.targetRows} satır (~${fullLengthPlan.actualLengthCm} cm) · Bağlama payı: ${fullLengthPlan.tieAllowanceCm} cm · Sıklık: ${TENSION_PRESETS[fullLengthPlan.tension].label}`,
      '',
      ...fullLengthPlan.strandCuts.map((cut) => {
        const roleTag =
          cut.role === 'base'
            ? 'Çözgü'
            : cut.role === 'motif'
              ? 'Atkı'
              : 'İp';
        return `${roleTag} #${cut.strandNumber} (${cut.label} — ${cut.name}): ${cut.cutLengthCm} cm (katlı ${cut.foldedLoopCm} cm)`;
      }),
      '',
      `Toplam: ${fullLengthPlan.totalMeters.toFixed(2)} m (${fullLengthPlan.totalCm} cm) · ~${fullLengthPlan.estimatedSkeins} çile`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast('success', 'Kesim listesi panoya kopyalandı.');
    } catch {
      showToast('error', 'Pano erişimi başarısız oldu.');
    }
  }, [project.title, fullLengthPlan, showToast]);

  const handleCreateFullLengthCopy = useCallback(async () => {
    try {
      const saved = await createFullLengthProject();
      if (saved) {
        setFullLengthView(false);
        showToast(
          'success',
          `Tam boy proje oluşturuldu: ${saved.title} (${fullLengthPlan.targetRows} satır).`,
        );
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Tam boy proje oluşturulamadı.';
      showToast('error', message);
    }
  }, [createFullLengthProject, fullLengthPlan.targetRows, showToast]);

  const dimensionLabel = fullLengthView
    ? project.patternType === 'alpha' && project.alpha
      ? `${project.alpha.cols} × ${fullLengthPlan.targetRows} (~${fullLengthPlan.actualLengthCm} cm Tam Boy)`
      : project.normal
        ? `${project.normal.stringCount} İp · ${fullLengthPlan.targetRows} Satır (~${fullLengthPlan.actualLengthCm} cm Tam Boy)`
        : '—'
    : project.patternType === 'alpha' && project.alpha
      ? `${project.alpha.cols} × ${project.alpha.rows}`
      : project.normal
        ? `${project.normal.stringCount} İp · ${project.normal.rows} Satır`
        : '—';

  return (
    <div className="relative flex h-full flex-col overflow-y-auto px-4 pb-8 pt-3 md:px-6">
      {/* Top glassmorphic control strip */}
      <div className="glass-panel sticky top-0 z-20 mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5">
        {/* View mode switcher */}
        <div className="flex items-center gap-1 rounded-xl bg-[var(--bg-subtle)] p-1 border border-[var(--border)]">
          {VIEW_MODES.map((mode) => {
            const active = viewMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setViewMode(mode.id)}
                className={`focus-ring flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-[var(--amber)] text-[var(--amber-ink)] shadow-[var(--shadow-sm)]'
                    : 'text-[var(--muted)] hover:text-[var(--text-bright)] hover:bg-[var(--elevated)]'
                }`}
              >
                {mode.icon}
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>

        {/* Middle controls: Repeat + Toggles */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 rounded-xl bg-[var(--bg-subtle)] px-2 py-1 border border-[var(--border)]">
            <Layers className="h-3.5 w-3.5 text-[var(--muted)]" />
            <span className="text-[11px] font-medium text-[var(--muted)] mr-0.5">Tekrar</span>
            <button
              type="button"
              disabled={repeatCount <= 1}
              onClick={() => setRepeatCount(repeatCount - 1)}
              aria-label="Tekrar sayısını azalt"
              className="focus-ring rounded-md p-1 text-[var(--muted)] hover:bg-[var(--elevated)] hover:text-[var(--text)] cursor-pointer disabled:opacity-35"
            >
              <Minus className="h-3 w-3" />
            </button>
            {REPEAT_OPTIONS.map((count) => {
              const active = repeatCount === count;
              return (
                <button
                  key={count}
                  type="button"
                  onClick={() => setRepeatCount(count)}
                  className={`focus-ring font-mono-num rounded-md px-1.5 py-0.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--petrol)] text-[var(--petrol-text-on)]'
                      : 'text-[var(--muted)] hover:bg-[var(--elevated)] hover:text-[var(--text)]'
                  }`}
                >
                  {count}x
                </button>
              );
            })}
            {!(REPEAT_OPTIONS as readonly number[]).includes(repeatCount) && (
              <span className="font-mono-num rounded-md bg-[var(--petrol)] px-1.5 py-0.5 text-xs font-semibold text-[var(--petrol-text-on)]">
                {repeatCount}x
              </span>
            )}
            <button
              type="button"
              disabled={repeatCount >= 12}
              onClick={() => setRepeatCount(repeatCount + 1)}
              aria-label="Tekrar sayısını artır"
              className="focus-ring rounded-md p-1 text-[var(--muted)] hover:bg-[var(--elevated)] hover:text-[var(--text)] cursor-pointer disabled:opacity-35"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setFullLengthView((prev) => !prev)}
            aria-pressed={fullLengthView}
            className={`focus-ring flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
              fullLengthView
                ? 'bg-[var(--amber)] text-[var(--amber-ink)] border-[var(--border-amber)] shadow-[var(--shadow-sm)]'
                : 'bg-[var(--bg-subtle)] text-[var(--muted)] border-[var(--border)] hover:text-[var(--text)] hover:bg-[var(--elevated)]'
            }`}
          >
            <Ruler className="h-3.5 w-3.5" />
            <span className="font-mono-num">Tam Boy ({sizing.wristCm} cm)</span>
          </button>

          {project.patternType === 'alpha' && (
            <div
              className="flex items-center gap-0.5 rounded-xl bg-[var(--bg-subtle)] p-1 border border-[var(--border)]"
              role="group"
              aria-label="Alpha şablon görünümü"
            >
              <button
                type="button"
                onClick={() => setAlphaDiagramStyle('knots')}
                className={`focus-ring flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  alphaDiagramStyle === 'knots'
                    ? 'bg-[var(--amber)] text-[var(--amber-ink)] shadow-[var(--shadow-sm)]'
                    : 'text-[var(--muted)] hover:bg-[var(--elevated)] hover:text-[var(--text)]'
                }`}
              >
                <CircleDot className="h-3.5 w-3.5" />
                <span>Düğüm</span>
              </button>
              <button
                type="button"
                onClick={() => setAlphaDiagramStyle('pixels')}
                className={`focus-ring flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  alphaDiagramStyle === 'pixels'
                    ? 'bg-[var(--amber)] text-[var(--amber-ink)] shadow-[var(--shadow-sm)]'
                    : 'text-[var(--muted)] hover:bg-[var(--elevated)] hover:text-[var(--text)]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Piksel</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowArrows(!showArrows)}
            className={`focus-ring flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
              showArrows
                ? 'bg-[var(--amber-surface)] text-[var(--amber-text)] border-[var(--border-amber)]'
                : 'bg-[var(--bg-subtle)] text-[var(--muted)] border-[var(--border)] hover:text-[var(--text)]'
            }`}
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>Yön Okları</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGrid(!showGrid)}
            className={`focus-ring flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
              showGrid
                ? 'bg-[var(--amber-surface)] text-[var(--amber-text)] border-[var(--border-amber)]'
                : 'bg-[var(--bg-subtle)] text-[var(--muted)] border-[var(--border)] hover:text-[var(--text)]'
            }`}
          >
            <Grid3x3 className="h-3.5 w-3.5" />
            <span>Izgara</span>
          </button>
        </div>

        {/* Quick Export Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={exportingFormat !== null}
            onClick={() => void handleQuickExport('png')}
            className="focus-ring flex items-center gap-1.5 rounded-xl bg-[var(--elevated)] hover:bg-[var(--elevated-hover)] border border-[var(--border-strong)] px-3 py-1.5 text-xs font-semibold text-[var(--text-bright)] transition-colors cursor-pointer disabled:opacity-60"
          >
            <ImageIcon className="h-3.5 w-3.5 text-[var(--amber-text)]" />
            <span>{exportingFormat === 'png' ? 'İndiriliyor...' : 'PNG'}</span>
          </button>

          <button
            type="button"
            disabled={exportingFormat !== null}
            onClick={() => void handleQuickExport('svg')}
            className="focus-ring flex items-center gap-1.5 rounded-xl bg-[var(--petrol)] hover:bg-[var(--petrol-hover)] border border-[var(--petrol-border)] px-3 py-1.5 text-xs font-semibold text-[var(--petrol-text-on)] transition-colors cursor-pointer disabled:opacity-60"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            <span>{exportingFormat === 'svg' ? 'İndiriliyor...' : 'SVG'}</span>
          </button>
        </div>
      </div>

      {/* Main Preview Stage */}
      <div
        className={`grid gap-4 ${
          viewMode === 'split' ? 'grid-cols-1 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,1fr)]' : 'grid-cols-1'
        }`}
      >
        {/* Technical Pattern Panel */}
        {(viewMode === 'split' || viewMode === 'diagram') && (
          <section className="glass-panel flex h-[clamp(460px,calc(100vh-200px),720px)] flex-col overflow-hidden rounded-2xl">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-sm font-semibold text-[var(--text-bright)]">
                  Teknik Şablon Önizleme
                </h2>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold border ${
                    project.patternType === 'alpha'
                      ? 'bg-[var(--amber-surface)] text-[var(--amber-text)] border-[var(--border-amber)]'
                      : 'bg-[var(--petrol-surface)] text-[var(--petrol-ink)] border-[var(--petrol-border)]'
                  }`}
                >
                  {project.patternType === 'alpha' ? 'Alpha' : 'Normal'}
                </span>
                <span className="font-mono-num text-[11px] text-[var(--muted)]">
                  {dimensionLabel}
                </span>

                {project.patternType === 'normal' && normalLoop && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${
                        normalLoop.isSeamless
                          ? 'bg-[var(--success-surface)] text-[var(--success)] border-[var(--petrol-border)]'
                          : 'bg-[var(--warning-surface)] text-[var(--warning)] border-[var(--border-amber)]'
                      }`}
                    >
                      {normalLoop.isSeamless ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Kesintisiz Döngü ✓</span>
                        </>
                      ) : !normalLoop.hasEvenRows ? (
                        <>
                          <AlertTriangle className="h-3 w-3" />
                          <span>Tek Satır Kayması</span>
                        </>
                      ) : normalLoop.cycleCount && normalLoop.cycleCount > 1 ? (
                        <>
                          <AlertTriangle className="h-3 w-3" />
                          <span>{normalLoop.cycleCount}x Tam Döngü</span>
                        </>
                      ) : (
                        <>
                          <AlertTriangle className="h-3 w-3" />
                          <span>İp Sırası Değişiyor ({normalLoop.matchedStrandCount}/{normalLoop.totalStrandCount})</span>
                        </>
                      )}
                    </span>
                    {!normalLoop.isSeamless && (
                      <button
                        type="button"
                        onClick={() => {
                          if (normalLoop.hasEvenRows) {
                            const opt = optimizeNormalLoopInPlace();
                            if (opt.isSeamless) {
                              showToast('success', 'Düğüm yönleri eşitlendi — kesintisiz döngü sağlandı!');
                              return;
                            }
                          }
                          const closed = closeNormalLoop('bridge');
                          showToast(
                            closed.isSeamless ? 'success' : 'error',
                            closed.isSeamless
                              ? closed.addedRows === 0
                                ? 'Örüntü başlangıcı hizalandı — döngü kapatıldı.'
                                : `+${closed.addedRows} geçiş satırıyla döngü kapatıldı.`
                              : 'Döngü kapatılamadı.',
                          );
                        }}
                        className="focus-ring cursor-pointer rounded-full border border-[var(--border-amber)] bg-[var(--amber-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--amber-text)] transition-colors hover:brightness-110"
                      >
                        Döngüyü Kapat
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Zoom Toolbar */}
              <div className="flex items-center gap-1 rounded-xl bg-[var(--bg-subtle)] p-0.5 border border-[var(--border)]">
                <button
                  type="button"
                  title="Uzaklaştır"
                  onClick={() => updateZoom(viewStateRef.current.zoom * 0.85)}
                  className="focus-ring rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--elevated)] hover:text-[var(--text)] cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono-num min-w-[44px] text-center text-[11px] font-semibold text-[var(--text)]">
                  %{diagramZoomDisplay}
                </span>
                <button
                  type="button"
                  title="Yakınlaştır"
                  onClick={() => updateZoom(viewStateRef.current.zoom * 1.18)}
                  className="focus-ring rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--elevated)] hover:text-[var(--text)] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Görünümü Sıfırla"
                  onClick={resetDiagramView}
                  className="focus-ring rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--elevated)] hover:text-[var(--text)] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </header>

            <div
              ref={diagramContainerRef}
              className="canvas-backdrop relative min-h-0 flex-1 overflow-hidden overscroll-contain select-none"
            >
              <canvas
                ref={diagramCanvasRef}
                onPointerDown={handleDiagramPointerDown}
                onPointerMove={handleDiagramPointerMove}
                onPointerUp={handleDiagramPointerUp}
                onPointerLeave={handleDiagramPointerLeave}
                className="block h-full w-full cursor-grab active:cursor-grabbing"
              />
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--bg-subtle)]/70 px-4 py-2 text-[11px] text-[var(--muted)]">
              <span className="font-medium text-[var(--text)]">{hoverCaption}</span>
              <span className="hidden sm:inline">Kaydır: Sürükle · Yakınlaştır: Fare Tekerleği</span>
            </footer>
          </section>
        )}

        {/* Realistic Bracelet Simulator Panel */}
        {(viewMode === 'split' || viewMode === 'bracelet') && (
          <section className="glass-panel flex h-[clamp(460px,calc(100vh-200px),720px)] flex-col overflow-hidden rounded-2xl">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-sm font-semibold text-[var(--text-bright)]">
                  Gerçekçi Bileklik Simülatörü
                </h2>
                <span className="font-mono-num rounded-full bg-[var(--elevated)] px-2 py-0.5 text-[11px] text-[var(--muted)] border border-[var(--border)]">
                  {repeatCount}x Tekrar
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowTassels((prev) => !prev)}
                  className={`focus-ring rounded-lg px-2.5 py-1 text-[11px] font-medium border transition-colors cursor-pointer ${
                    showTassels
                      ? 'bg-[var(--amber-surface)] text-[var(--amber-text)] border-[var(--border-amber)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--muted)] border-[var(--border)]'
                  }`}
                >
                  Püsküller
                </button>
                <div className="flex items-center rounded-lg bg-[var(--bg-subtle)] p-0.5 border border-[var(--border)]">
                  <button
                    type="button"
                    onClick={() => setOrientation('vertical')}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                      orientation === 'vertical'
                        ? 'bg-[var(--petrol)] text-[var(--petrol-text-on)]'
                        : 'text-[var(--muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    Dikey
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrientation('horizontal')}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                      orientation === 'horizontal'
                        ? 'bg-[var(--petrol)] text-[var(--petrol-text-on)]'
                        : 'text-[var(--muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    Yatay
                  </button>
                </div>
              </div>
            </header>

            <div
              ref={realisticViewportRef}
              className="relative min-h-0 flex-1 overflow-hidden overscroll-contain select-none"
              style={{
                background:
                  theme === 'dark'
                    ? 'radial-gradient(circle at 50% 35%, rgba(242, 169, 0, 0.08), rgba(22, 20, 18, 0.96) 74%)'
                    : 'radial-gradient(circle at 50% 35%, rgba(249, 230, 168, 0.5), rgba(244, 236, 218, 0.94) 74%)',
              }}
            >
              <canvas
                ref={realisticCanvasRef}
                onPointerDown={handleRealisticPointerDown}
                onPointerMove={handleRealisticPointerMove}
                onPointerUp={handleRealisticPointerUp}
                onPointerLeave={handleRealisticPointerUp}
                className="block h-full w-full cursor-grab active:cursor-grabbing"
              />
            </div>

            <footer className="flex items-center justify-between gap-2.5 border-t border-[var(--border)] bg-[var(--bg-subtle)]/70 px-4 py-2">
              <div className="flex items-center gap-2 text-[11px] text-[var(--muted)]">
                <ZoomIn className="h-3.5 w-3.5 text-[var(--amber-text)]" />
                <span className="hidden sm:inline">Yakınlık</span>
              </div>
              <input
                type="range"
                min={0.65}
                max={2.5}
                step={0.05}
                value={realisticZoom}
                onChange={(e) => setRealisticZoom(Number(e.target.value))}
                className="studio-range w-32 sm:w-48"
                aria-label="Gerçekçi bileklik yakınlık ayarı"
              />
              <div className="flex items-center gap-1.5">
                <span className="font-mono-num min-w-[40px] text-right text-[11px] font-semibold text-[var(--text)]">
                  %{Math.round(realisticZoom * 100)}
                </span>
                <button
                  type="button"
                  title="Görünümü Sıfırla"
                  onClick={resetRealisticView}
                  className="focus-ring rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--elevated)] hover:text-[var(--text)] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </footer>
          </section>
        )}
      </div>

      {/* Wrist-Size Yarn & Per-Strand Cut Calculator */}
      <section className="glass-panel mt-5 overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--amber-surface)] border border-[var(--border-amber)] text-[var(--amber-text)]">
              <Ruler className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold text-[var(--text-bright)]">
                Bilek Ölçüsü & İp Kesim Hesaplayıcı
              </h3>
              <p className="text-[11px] text-[var(--muted)]">
                Her ipin aktif/pasif düğüm yüküne göre ayrı kesim uzunluğu ve tam boy şablon hesabı (%5 güvenlik payı dahil).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border)] px-3 py-1.5 text-center">
              <div className="text-[10px] uppercase tracking-wider text-[var(--muted)]">Renk</div>
              <div className="font-mono-num text-sm font-semibold text-[var(--text-bright)]">
                {yarnRequirements.length}
              </div>
            </div>
            <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border)] px-3 py-1.5 text-center">
              <div className="text-[10px] uppercase tracking-wider text-[var(--muted)]">
                Tam Boy Düğüm
              </div>
              <div className="font-mono-num text-sm font-semibold text-[var(--text-bright)]">
                {totalKnots}
              </div>
            </div>
            <div className="rounded-xl bg-[var(--amber-surface)] border border-[var(--border-amber)] px-3 py-1.5 text-center">
              <div className="text-[10px] uppercase tracking-wider text-[var(--amber-text)]">
                Toplam İp
              </div>
              <div className="font-mono-num text-sm font-semibold text-[var(--text-bright)]">
                {totalMeters.toFixed(2)} m
                <span className="ml-1 text-[11px] font-normal text-[var(--muted)]">
                  ({Math.round(totalCm)} cm)
                </span>
              </div>
            </div>
            <div className="rounded-xl bg-[var(--petrol-surface)] border border-[var(--petrol-border)] px-3 py-1.5 text-center">
              <div className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-wider text-[var(--petrol-ink)]">
                <Scissors className="h-3 w-3" />
                <span>Tahmini Çile</span>
              </div>
              <div className="font-mono-num text-sm font-semibold text-[var(--text-bright)]">
                {estimatedSkeins} adet
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Sizing Controls */}
        <div className="grid gap-3 border-b border-[var(--border)] bg-[var(--bg-subtle)]/50 px-5 py-3.5 lg:grid-cols-[minmax(0,1.4fr)_auto_auto]">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                Bilek Ölçüsü
              </span>
              <span className="font-mono-num rounded-md bg-[var(--amber-surface)] border border-[var(--border-amber)] px-2 py-0.5 text-xs font-bold text-[var(--amber-text)]">
                {sizing.wristCm.toFixed(1).replace(/\.0$/, '')} cm
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={26}
              step={0.5}
              value={sizing.wristCm}
              onChange={(e) => setProjectSizing({ wristCm: Number(e.target.value) })}
              className="studio-range w-full"
              aria-label="Bilek ölçüsü (cm)"
            />
            <div className="flex flex-wrap gap-1.5">
              {WRIST_SIZE_PRESETS.map((preset) => {
                const active = Math.abs(sizing.wristCm - preset.cm) < 0.01;
                return (
                  <button
                    key={preset.cm}
                    type="button"
                    onClick={() => setProjectSizing({ wristCm: preset.cm })}
                    className={`focus-ring font-mono-num cursor-pointer rounded-lg border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-[var(--amber)] text-[var(--amber-ink)] border-[var(--border-amber)]'
                        : 'bg-[var(--panel)] text-[var(--muted)] border-[var(--border)] hover:text-[var(--text)]'
                    }`}
                  >
                    {preset.label} ({preset.cm})
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
              Bağlama Payı
            </span>
            <div className="flex items-center gap-1 rounded-xl bg-[var(--panel)] p-1 border border-[var(--border)]">
              {TIE_ALLOWANCE_PRESETS.map((cm) => {
                const active = sizing.tieAllowanceCm === cm;
                return (
                  <button
                    key={cm}
                    type="button"
                    onClick={() => setProjectSizing({ tieAllowanceCm: cm })}
                    className={`focus-ring font-mono-num cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-[var(--petrol)] text-[var(--petrol-text-on)]'
                        : 'text-[var(--muted)] hover:bg-[var(--elevated)] hover:text-[var(--text)]'
                    }`}
                  >
                    {cm} cm
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
              Örgü Sıklığı
            </span>
            <div className="flex items-center gap-1 rounded-xl bg-[var(--panel)] p-1 border border-[var(--border)]">
              {(Object.keys(TENSION_PRESETS) as KnotTensionPreset[]).map((key) => {
                const active = sizing.tension === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setProjectSizing({ tension: key })}
                    className={`focus-ring cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-[var(--amber)] text-[var(--amber-ink)]'
                        : 'text-[var(--muted)] hover:bg-[var(--elevated)] hover:text-[var(--text)]'
                    }`}
                  >
                    {TENSION_PRESETS[key].label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Full-Length Loop Breakdown & Action Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text)]">
            <span className="font-mono-num rounded-lg bg-[var(--elevated)] border border-[var(--border)] px-2.5 py-1 font-semibold text-[var(--text-bright)]">
              Hedef: {fullLengthPlan.targetRows} satır (~{fullLengthPlan.actualLengthCm} cm)
            </span>
            <span className="text-[var(--muted)]">
              Döngü:{' '}
              <strong className="font-mono-num text-[var(--text-bright)]">
                {fullLengthPlan.fullRepeats} tam tekrar
                {fullLengthPlan.remainderRows > 0
                  ? ` + ${fullLengthPlan.remainderRows} satır`
                  : ''}
              </strong>
              {' '}({fullLengthPlan.baseRows} satırlık şablondan)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFullLengthView((prev) => !prev)}
              aria-pressed={fullLengthView}
              className={`focus-ring flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                fullLengthView
                  ? 'bg-[var(--amber)] text-[var(--amber-ink)] border-[var(--border-amber)]'
                  : 'bg-[var(--elevated)] text-[var(--text-bright)] border-[var(--border-strong)] hover:bg-[var(--elevated-hover)]'
              }`}
            >
              {fullLengthView ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Tam Boy Aktif ✓</span>
                </>
              ) : (
                <>
                  <Ruler className="h-3.5 w-3.5 text-[var(--amber-text)]" />
                  <span>Tam Boyu Önizle</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleCreateFullLengthCopy()}
              className="focus-ring flex items-center gap-1.5 rounded-xl bg-[var(--petrol)] hover:bg-[var(--petrol-hover)] border border-[var(--petrol-border)] px-3 py-1.5 text-xs font-semibold text-[var(--petrol-text-on)] transition-colors cursor-pointer"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Tam Boy Kopya Oluştur</span>
            </button>
          </div>
        </div>

        {/* Table Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-5 py-2.5">
          <div className="flex items-center gap-1 rounded-xl bg-[var(--bg-subtle)] p-1 border border-[var(--border)]">
            <button
              type="button"
              onClick={() => setYarnTableTab('strands')}
              className={`focus-ring cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                yarnTableTab === 'strands'
                  ? 'bg-[var(--amber)] text-[var(--amber-ink)]'
                  : 'text-[var(--muted)] hover:bg-[var(--elevated)] hover:text-[var(--text)]'
              }`}
            >
              İp Bazlı Kesim (#1–#{fullLengthPlan.strandCuts.length})
            </button>
            <button
              type="button"
              onClick={() => setYarnTableTab('colors')}
              className={`focus-ring cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                yarnTableTab === 'colors'
                  ? 'bg-[var(--amber)] text-[var(--amber-ink)]'
                  : 'text-[var(--muted)] hover:bg-[var(--elevated)] hover:text-[var(--text)]'
              }`}
            >
              Renk Bazlı Toplam ({yarnRequirements.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleCopyCutList()}
            className="focus-ring flex items-center gap-1.5 rounded-xl bg-[var(--elevated)] hover:bg-[var(--elevated-hover)] border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--text-bright)] transition-colors cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5 text-[var(--amber-text)]" />
            <span>Kesim Listesini Kopyala</span>
          </button>
        </div>

        {fullLengthPlan.strandCuts.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-[var(--muted)]">
            Bu şablonda henüz hesaplanacak aktif ip verisi bulunmuyor.
          </div>
        ) : yarnTableTab === 'strands' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)]/70 text-[11px] uppercase tracking-wide text-[var(--muted)]">
                  <th className="px-5 py-2.5 font-semibold">İp / Sütun</th>
                  <th className="px-4 py-2.5 font-semibold">Renk</th>
                  <th className="px-4 py-2.5 font-semibold">Rol</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Aktif Düğüm</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Kesim (cm)</th>
                  <th className="px-5 py-2.5 font-semibold text-right">Katlı Başlangıç (2x)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {fullLengthPlan.strandCuts.map((cut) => {
                  const roleInfo = ROLE_META[cut.role];
                  const slotLabel =
                    cut.role === 'base'
                      ? `Çözgü #${cut.strandNumber}`
                      : cut.role === 'motif'
                        ? `Atkı #${cut.strandNumber}`
                        : `İp #${cut.strandNumber}`;
                  return (
                    <tr
                      key={`${cut.role}-${cut.strandNumber}`}
                      className="transition-colors hover:bg-[var(--elevated)]/60"
                    >
                      <td className="font-mono-num px-5 py-2.5 font-semibold text-[var(--text-bright)]">
                        {slotLabel}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--border-strong)]"
                            style={{ backgroundColor: cut.hex }}
                          >
                            <span className="rounded bg-[#161412]/55 px-1 text-[9.5px] font-bold text-[#FDFBF4]">
                              {cut.label}
                            </span>
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-[var(--text-bright)]">
                              {cut.name}
                            </div>
                            <div className="font-mono-num text-[10.5px] text-[var(--muted)]">
                              {cut.code ? `${cut.code} · ` : ''}
                              {cut.hex}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${roleInfo.className}`}
                        >
                          {roleInfo.label}
                        </span>
                      </td>
                      <td className="font-mono-num px-4 py-2.5 text-right font-medium text-[var(--text)]">
                        {cut.activeKnots}
                      </td>
                      <td className="font-mono-num px-4 py-2.5 text-right text-sm font-bold text-[var(--amber-text)]">
                        {cut.cutLengthCm} cm
                      </td>
                      <td className="font-mono-num px-5 py-2.5 text-right font-medium text-[var(--muted)]">
                        {cut.foldedLoopCm} cm
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)]/70 text-[11px] uppercase tracking-wide text-[var(--muted)]">
                  <th className="px-5 py-2.5 font-semibold">Renk</th>
                  <th className="px-4 py-2.5 font-semibold">Rol</th>
                  <th className="px-4 py-2.5 font-semibold text-right">İp Adedi</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Düğüm</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Toplam (cm)</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Toplam (m)</th>
                  <th className="px-5 py-2.5 font-semibold text-right">Çile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {yarnRequirements.map((item) => {
                  const roleInfo = item.role ? ROLE_META[item.role] : ROLE_META.strand;
                  const skeins = item.estimatedMeters > 0 ? Math.max(1, Math.ceil(item.estimatedMeters / 8)) : 0;
                  return (
                    <tr
                      key={item.colorId}
                      className="transition-colors hover:bg-[var(--elevated)]/60"
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <span
                            className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-strong)] shadow-[var(--shadow-sm)]"
                            style={{
                              background: `linear-gradient(135deg, ${item.hex} 0%, ${item.hex} 72%, rgba(253, 251, 244, 0.22) 100%)`,
                            }}
                          >
                            <span className="rounded bg-[#161412]/55 px-1 text-[10px] font-bold text-[#FDFBF4] backdrop-blur-[2px]">
                              {item.label}
                            </span>
                          </span>
                          <div>
                            <div className="font-semibold text-[var(--text-bright)]">
                              {item.name}
                            </div>
                            <div className="font-mono-num text-[11px] text-[var(--muted)]">
                              {item.code ? `${item.code} · ` : ''}
                              {item.hex}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${roleInfo.className}`}
                        >
                          {roleInfo.label}
                        </span>
                      </td>
                      <td className="font-mono-num px-4 py-3 text-right font-medium text-[var(--text)]">
                        {item.strandCount}
                      </td>
                      <td className="font-mono-num px-4 py-3 text-right font-medium text-[var(--text)]">
                        {item.knotCount}
                      </td>
                      <td className="font-mono-num px-4 py-3 text-right font-medium text-[var(--text)]">
                        {Math.round(item.estimatedCm)} cm
                      </td>
                      <td className="font-mono-num px-4 py-3 text-right font-semibold text-[var(--amber-text)]">
                        {item.estimatedMeters.toFixed(2)} m
                      </td>
                      <td className="font-mono-num px-5 py-3 text-right font-medium text-[var(--muted)]">
                        {skeins}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`glass-elevated fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-medium shadow-[var(--shadow-lg)] ${
            toast.kind === 'success'
              ? 'border-[var(--petrol-border)] text-[var(--text-bright)]'
              : 'border-[var(--danger)] text-[var(--danger)]'
          }`}
        >
          {toast.kind === 'success' ? (
            <Download className="h-4 w-4 text-[var(--petrol-ink)]" />
          ) : (
            <AlertTriangle className="h-4 w-4" />
          )}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
};
