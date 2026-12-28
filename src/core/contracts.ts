import type {
  AlphaComputation,
  AlphaDiagramStyle,
  AlphaHitResult,
  AlphaHoverState,
  AlphaLayoutMetrics,
  AlphaPatternData,
  BraceletProject,
  ColorSwatch,
  ExportAnimationOptions,
  ExportStaticOptions,
  NormalComputation,
  NormalHitResult,
  NormalHoverState,
  NormalKnotType,
  NormalLayoutMetrics,
  NormalPatternData,
  NormalSymmetryMode,
  ThemeMode,
  YarnRequirement,
} from '../types/bracelet';

/* ============================================================================
   1. Alpha Engine Contract (`src/core/alphaEngine.ts`)
   ============================================================================ */

export type ComputeAlphaPatternFn = (
  alpha: AlphaPatternData,
  palette: ColorSwatch[],
) => AlphaComputation;

export type FloodFillAlphaFn = (
  grid: string[][],
  startRow: number,
  startCol: number,
  replacementColorId: string,
) => string[][];

export type CalculateAlphaYarnFn = (
  alpha: AlphaPatternData,
  palette: ColorSwatch[],
  braceletLengthCm?: number,
) => YarnRequirement[];

export interface AlphaEngineContract {
  computeAlphaPattern: ComputeAlphaPatternFn;
  floodFillAlpha: FloodFillAlphaFn;
  calculateAlphaYarn: CalculateAlphaYarnFn;
}

/* ============================================================================
   2. Normal Engine Contract (`src/core/normalEngine.ts`)
   ============================================================================ */

export type ComputeNormalPatternFn = (
  normal: NormalPatternData,
  palette: ColorSwatch[],
) => NormalComputation;

export type GenerateSymmetryKnotsFn = (
  stringCount: number,
  rows: number,
  mode: NormalSymmetryMode,
) => NormalKnotType[][];

export type CalculateNormalYarnFn = (
  normal: NormalPatternData,
  palette: ColorSwatch[],
  braceletLengthCm?: number,
) => YarnRequirement[];

export type CycleNormalKnotFn = (current: NormalKnotType) => NormalKnotType;

export interface NormalEngineContract {
  computeNormalPattern: ComputeNormalPatternFn;
  generateSymmetryKnots: GenerateSymmetryKnotsFn;
  calculateNormalYarn: CalculateNormalYarnFn;
  cycleNormalKnot: CycleNormalKnotFn;
}

/* ============================================================================
   3. Yarn Shader Contract (`src/core/yarnShader.ts`)
   ============================================================================ */

export interface DrawRealisticAlphaKnotOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  hex: string;
  direction?: 'R' | 'L';
  seed?: number;
  showTexture?: boolean;
  opacity?: number;
}

export interface DrawRealisticNormalKnotOptions {
  x: number;
  y: number;
  rx: number;
  ry: number;
  hex: string;
  knotType: NormalKnotType;
  seed?: number;
  showTexture?: boolean;
  opacity?: number;
}

export type DrawRealisticAlphaKnotFn = (
  ctx: CanvasRenderingContext2D,
  options: DrawRealisticAlphaKnotOptions,
) => void;

export type DrawRealisticNormalKnotFn = (
  ctx: CanvasRenderingContext2D,
  options: DrawRealisticNormalKnotOptions,
) => void;

export interface YarnShaderContract {
  drawRealisticAlphaKnot: DrawRealisticAlphaKnotFn;
  drawRealisticNormalKnot: DrawRealisticNormalKnotFn;
}

/* ============================================================================
   4. Canvas Renderer Contract (`src/core/canvasRenderer.ts`)
   ============================================================================ */

export interface NormalLayoutOptions {
  cellW?: number;
  cellH?: number;
  padX?: number;
  padTop?: number;
  padBottom?: number;
}

export interface RenderNormalDiagramOptions extends NormalLayoutOptions {
  theme: ThemeMode;
  showArrows: boolean;
  showGrid?: boolean;
  realistic: boolean;
  hover?: NormalHoverState;
  repeatCount?: number;
  repeatBoundaryInterval?: number;
  revealUpToRow?: number;
  revealUpToKnot?: { row: number; idx: number };
  showRowNumbers?: boolean;
  showStrandLabels?: boolean;
  background?: 'theme' | 'transparent' | 'parchment' | 'obsidian';
}

export interface AlphaLayoutOptions {
  cellSize?: number;
  cellW?: number;
  cellH?: number;
  padLeft?: number;
  padRight?: number;
  padTop?: number;
  padBottom?: number;
}

export interface TilePaintAnimation {
  /** Progress 0..1 of the overall animation (after delay) */
  progress: number;
  /** Smoothed spring scale multiplier (e.g., 0.93 -> 1.12 -> 1.0) */
  scale: number;
  /** Interpolated display hex transitioning smoothly from oldHex -> newHex */
  displayHex: string;
  /** Target painted hex for the expanding soft halo ripple */
  rippleHex: string;
  /** 0..1 expanding halo intensity (fades cleanly to 0) */
  rippleAlpha: number;
  /** Expanding halo radius multiplier (e.g., 0.90 -> 1.38) */
  rippleScale: number;
}

export interface RenderAlphaGridOptions extends AlphaLayoutOptions {
  theme: ThemeMode;
  showGrid: boolean;
  showArrows: boolean;
  realistic: boolean;
  diagramStyle?: AlphaDiagramStyle;
  hoverCell?: { row: number; col: number } | null;
  hoverState?: AlphaHoverState;
  weftWeights?: Map<string, number>;
  knotScales?: Map<string, number>;
  paintAnimations?: Map<string, TilePaintAnimation>;
  activeBrushHex?: string | null;
  hoveredWarpCol?: number | null;
  mirrorH?: boolean;
  mirrorV?: boolean;
  repeatCount?: number;
  repeatBoundaryInterval?: number;
  revealUpToRow?: number;
  revealUpToKnot?: { row: number; idx: number };
  revealZigZag?: boolean;
  showRowNumbers?: boolean;
  showLegendLetters?: boolean;
  background?: 'theme' | 'transparent' | 'parchment' | 'obsidian';
}

export interface RenderRealisticBraceletOptions {
  theme: ThemeMode;
  repeatCount?: number;
  orientation?: 'vertical' | 'horizontal';
  showTassels?: boolean;
  showShadow?: boolean;
  showBackdrop?: boolean;
  revealProgress?: number;
  tiltAngle?: number;
  width?: number;
  height?: number;
}

export type GetNormalLayoutMetricsFn = (
  stringCount: number,
  rows: number,
  options?: NormalLayoutOptions,
) => NormalLayoutMetrics;

export type RenderNormalDiagramFn = (
  ctx: CanvasRenderingContext2D,
  computation: NormalComputation,
  palette: ColorSwatch[],
  options: RenderNormalDiagramOptions,
) => NormalLayoutMetrics;

export type HitTestNormalDiagramFn = (
  metrics: NormalLayoutMetrics,
  px: number,
  py: number,
  hitRadiusMultiplier?: number,
) => NormalHitResult;

export type GetAlphaLayoutMetricsFn = (
  cols: number,
  rows: number,
  options?: AlphaLayoutOptions,
) => AlphaLayoutMetrics;

export type RenderAlphaGridFn = (
  ctx: CanvasRenderingContext2D,
  computation: AlphaComputation,
  palette: ColorSwatch[],
  options: RenderAlphaGridOptions,
) => AlphaLayoutMetrics;

export type HitTestAlphaGridFn = (
  metrics: AlphaLayoutMetrics,
  px: number,
  py: number,
) => AlphaHitResult;

export type RenderRealisticBraceletFn = (
  ctx: CanvasRenderingContext2D,
  project: BraceletProject,
  options: RenderRealisticBraceletOptions,
) => void;

export type GenerateThumbnailDataUrlFn = (
  project: BraceletProject,
  size?: number,
) => string;

export interface CanvasRendererContract {
  getNormalLayoutMetrics: GetNormalLayoutMetricsFn;
  renderNormalDiagram: RenderNormalDiagramFn;
  hitTestNormalDiagram: HitTestNormalDiagramFn;
  getAlphaLayoutMetrics: GetAlphaLayoutMetricsFn;
  renderAlphaGrid: RenderAlphaGridFn;
  hitTestAlphaGrid: HitTestAlphaGridFn;
  renderRealisticBracelet: RenderRealisticBraceletFn;
  generateThumbnailDataUrl: GenerateThumbnailDataUrlFn;
}

/* ============================================================================
   5. SVG Generator Contract (`src/core/svgGenerator.ts`)
   ============================================================================ */

export interface GeneratePatternSvgOptions {
  theme: ThemeMode;
  includeLegend?: boolean;
  includeYarnGuide?: boolean;
  includeGrid?: boolean;
  includeArrows?: boolean;
  includeTitle?: boolean;
  repeatCount?: number;
  repeatBoundaryInterval?: number;
  background?: 'theme' | 'transparent' | 'parchment' | 'obsidian';
}

export type GeneratePatternSvgFn = (
  project: BraceletProject,
  options: GeneratePatternSvgOptions,
) => string;

export interface SvgGeneratorContract {
  generatePatternSvg: GeneratePatternSvgFn;
}

/* ============================================================================
   6. Exporter Contract (`src/core/exporter/*`)
   ============================================================================ */

export type ExportProgressCallback = (progress: number, statusText: string) => void;

export interface ExportResult {
  blob: Blob;
  filename: string;
  width: number;
  height: number;
  mimeType: string;
}

export interface RenderAnimationFrameOptions {
  project: BraceletProject;
  progress: number;
  frameIndex: number;
  totalFrames: number;
  exportOptions: ExportAnimationOptions;
}

export type ExportHighResPngFn = (
  project: BraceletProject,
  options: ExportStaticOptions,
  onProgress?: ExportProgressCallback,
) => Promise<ExportResult>;

export type ExportVectorSvgFn = (
  project: BraceletProject,
  options: ExportStaticOptions,
) => Promise<ExportResult>;

export type RenderAnimationFrameFn = (
  ctx: CanvasRenderingContext2D,
  options: RenderAnimationFrameOptions,
) => void;

export type ExportAnimatedGifFn = (
  project: BraceletProject,
  options: ExportAnimationOptions,
  onProgress?: ExportProgressCallback,
  signal?: AbortSignal,
) => Promise<ExportResult>;

export type ExportWebmVideoFn = (
  project: BraceletProject,
  options: ExportAnimationOptions,
  onProgress?: ExportProgressCallback,
  signal?: AbortSignal,
) => Promise<ExportResult>;

export interface ExporterContract {
  exportHighResPng: ExportHighResPngFn;
  exportVectorSvg: ExportVectorSvgFn;
  renderAnimationFrame: RenderAnimationFrameFn;
  exportAnimatedGif: ExportAnimatedGifFn;
  exportWebmVideo: ExportWebmVideoFn;
}
