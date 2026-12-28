export type PatternType = 'alpha' | 'normal';

export type NormalKnotType = 'FK' | 'BK' | 'FBK' | 'BFK';

export type ThemeMode = 'dark' | 'light';

export type StudioTabId = 'studio' | 'photo' | 'generator' | 'preview' | 'sizing' | 'library' | 'export';

export type AlphaTool = 'pen' | 'eraser' | 'fill' | 'eyedropper' | 'pan';

export type NormalTool = 'FK' | 'BK' | 'FBK' | 'BFK' | 'rotate' | 'pan';

export type ExportAnimationMode = 'row-by-row' | 'knot-by-knot' | 'showcase';

export type PreviewViewMode = 'bracelet' | 'diagram' | 'split' | 'weave';

export type SaveStatus = 'saved' | 'saving' | 'error';

export type NormalSymmetryMode =
  | 'chevron'
  | 'reverse-chevron'
  | 'diamond'
  | 'hourglass'
  | 'candy-stripe'
  | 'wave'
  | 'basket'
  | 'heart';

export type AlphaSymmetryMode = 'diamond' | 'chevron' | 'checker' | 'heart';

export interface CustomNormalTemplateData {
  stringCount: number;
  rows: number;
  knots: NormalKnotType[][];
  stringSlots: number[];
}

export interface CustomAlphaTemplateData {
  cols: number;
  rows: number;
  gridSlots: number[][];
}

export interface CustomSymmetryTemplate {
  id: string;
  name: string;
  patternType: PatternType;
  createdAt: number;
  previewColors: string[];
  normal?: CustomNormalTemplateData;
  alpha?: CustomAlphaTemplateData;
}

export interface ApplyCustomTemplateOptions {
  includeColors?: boolean;
  resizeToTemplate?: boolean;
}

export type AlphaDiagramStyle = 'knots' | 'pixels';

export interface AlphaWeftWaypoint {
  row: number;
  col: number;
}

export interface AlphaWeftThread {
  colorId: string;
  hex: string;
  label: string;
  isBase: boolean;
  entryRow: number;
  entrySide: 'left' | 'right';
  /** Horizontal stack index when multiple motif threads share the same row & side (0 = innermost) */
  tabSlot: number;
  /** Ordered knot waypoints in exact Alpha zig-zag weaving order */
  waypoints: AlphaWeftWaypoint[];
}

export type AlphaHoverState =
  | { kind: 'cell'; row: number; col: number; colorId: string }
  | { kind: 'weft'; colorId: string }
  | { kind: 'warp'; col: number }
  | null;

export interface ColorSwatch {
  id: string;
  hex: string;
  name: string;
  code?: string;
  label?: string;
}

export interface AlphaPatternData {
  cols: number;
  rows: number;
  baseColorId: string;
  /** Row-major matrix [row][col] containing ColorSwatch.id */
  grid: string[][];
}

export interface NormalPatternData {
  stringCount: number;
  rows: number;
  /** Starting strand ColorSwatch.id array of length stringCount */
  initialStrings: string[];
  /**
   * Knot rows.
   * Even 0-based row (0, 2, 4...) has floor(stringCount / 2) knots.
   * Odd 0-based row (1, 3, 5...) has floor((stringCount - 1) / 2) knots.
   */
  knots: NormalKnotType[][];
}

export type KnotTensionPreset = 'tight' | 'standard' | 'loose';

export interface BraceletSizingConfig {
  wristCm: number;
  tieAllowanceCm: number;
  tension: KnotTensionPreset;
}

export interface BraceletProject {
  id: string;
  title: string;
  patternType: PatternType;
  createdAt: number;
  updatedAt: number;
  palette: ColorSwatch[];
  thumbnailDataUrl?: string;
  repeatCount?: number;
  sizing?: BraceletSizingConfig;
  alpha?: AlphaPatternData;
  normal?: NormalPatternData;
}

export type NormalLoopClosureStrategy = 'bridge' | 'mirror';

export interface NormalLoopAnalysis {
  hasEvenRows: boolean;
  isColorOrderMatched: boolean;
  isSeamless: boolean;
  cycleCount: number | null;
  matchedStrandCount: number;
  totalStrandCount: number;
  mismatchedIndices: number[];
  initialStrings: string[];
  finalStrings: string[];
}

export interface NormalLoopClosureResult {
  normal: NormalPatternData;
  addedRows: number;
  strategy: NormalLoopClosureStrategy;
  isSeamless: boolean;
}

export interface PalettePreset {
  id: string;
  name: string;
  description: string;
  swatches: ColorSwatch[];
}

export interface YarnRequirement {
  colorId: string;
  hex: string;
  name: string;
  code?: string;
  label: string;
  knotCount: number;
  strandCount: number;
  estimatedMeters: number;
  estimatedCm: number;
  role?: 'base' | 'motif' | 'strand';
}

export interface StrandCutRequirement {
  strandNumber: number;
  colorId: string;
  hex: string;
  name: string;
  code?: string;
  label: string;
  role: 'strand' | 'base' | 'motif';
  activeKnots: number;
  passiveKnots: number;
  cutLengthCm: number;
  foldedLoopCm: number;
}

export interface FullLengthBraceletPlan {
  wristCm: number;
  tieAllowanceCm: number;
  tension: KnotTensionPreset;
  rowsPerCm: number;
  targetRows: number;
  actualLengthCm: number;
  baseRows: number;
  fullRepeats: number;
  remainderRows: number;
  repeatCountToCover: number;
  fullProject: BraceletProject;
  strandCuts: StrandCutRequirement[];
  colorTotals: YarnRequirement[];
  totalKnots: number;
  totalCm: number;
  totalMeters: number;
  estimatedSkeins: number;
}

export interface AlphaKnotCell {
  row: number;
  col: number;
  colorId: string;
  hex: string;
  /** Weft pass direction for that row (even rows left-to-right 'R', odd rows 'L') */
  direction: 'R' | 'L';
  isBase: boolean;
}

export interface AlphaComputation {
  cols: number;
  rows: number;
  baseColorId: string;
  cells: AlphaKnotCell[][];
  weftThreads: AlphaWeftThread[];
  totalKnots: number;
  yarn: YarnRequirement[];
  usedColorIds: string[];
}

export interface NormalKnotResult {
  row: number;
  idx: number;
  knotType: NormalKnotType;
  leftCol: number;
  rightCol: number;
  leftColorId: string;
  rightColorId: string;
  leftHex: string;
  rightHex: string;
  leftStringIndex: number;
  rightStringIndex: number;
  winnerColorId: string;
  winnerHex: string;
  winnerStringIndex: number;
  primaryDir: 'R' | 'L';
  secondaryDir?: 'R' | 'L';
  swaps: boolean;
}

export interface NormalSegment {
  stringIndex: number;
  colorId: string;
  hex: string;
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
  knotRow: number;
  knotIdx: number;
  role: 'over' | 'under' | 'turn' | 'edge';
}

export interface NormalEdgeSegment {
  row: number;
  side: 'left' | 'right';
  col: number;
  colorId: string;
  hex: string;
  stringIndex: number;
}

export interface NormalStringPoint {
  row: number;
  col: number;
  knotRow?: number;
  knotIdx?: number;
  role?: 'start' | 'end' | 'over' | 'under' | 'edge';
}

export interface NormalStringPath {
  stringIndex: number;
  colorId: string;
  hex: string;
  label: string;
  points: NormalStringPoint[];
}

export interface NormalComputation {
  stringCount: number;
  rows: number;
  initialStrings: string[];
  finalStrings: string[];
  /** Color IDs at each column before each row (length rows + 1) */
  rowStates: string[][];
  knots: NormalKnotResult[][];
  segments: NormalSegment[];
  edgeSegments: NormalEdgeSegment[];
  stringPaths: NormalStringPath[];
  totalKnots: number;
  yarn: YarnRequirement[];
  isRepeating: boolean;
}

export interface ExportStaticOptions {
  scale: 1 | 2 | 3 | 4;
  includeLegend: boolean;
  includeYarnGuide: boolean;
  includeGrid: boolean;
  includeArrows: boolean;
  includeTitle: boolean;
  realistic: boolean;
  theme: ThemeMode;
  background: 'theme' | 'transparent' | 'parchment' | 'obsidian';
  repeatCount: number;
  width?: number;
  height?: number;
}

export interface ExportAnimationOptions {
  mode: ExportAnimationMode;
  width: number;
  height: number;
  fps: number;
  durationSeconds: number;
  repeatCount: number;
  theme: ThemeMode;
  includeTitle: boolean;
  includeRowCounter: boolean;
  includeProgressBar: boolean;
  realistic: boolean;
  quality: 'draft' | 'standard' | 'high';
  format: 'gif' | 'webm';
}

export type NormalHoverState =
  | { kind: 'knot'; row: number; idx: number }
  | { kind: 'string'; stringIndex: number }
  | null;

export interface NormalLayoutMetrics {
  width: number;
  height: number;
  padX: number;
  padTop: number;
  padBottom: number;
  cellW: number;
  cellH: number;
  knotRadius: number;
  stringWidth: number;
  stringCount: number;
  rows: number;
  headerY: number;
  footerY: number;
  gridLeft: number;
  gridTop: number;
  knotCenters: Array<Array<{ x: number; y: number }>>;
}

export type NormalHitResult =
  | { kind: 'knot'; row: number; idx: number; x: number; y: number }
  | { kind: 'start-string'; col: number; x: number; y: number }
  | { kind: 'end-string'; col: number; x: number; y: number }
  | null;

export interface AlphaLayoutMetrics {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  cellW: number;
  cellH: number;
  cols: number;
  rows: number;
  gridLeft: number;
  gridTop: number;
  gridW: number;
  gridH: number;
}

export type AlphaHitResult = { kind: 'cell'; row: number; col: number } | null;

export type AlphaDiagramHitResult =
  | { kind: 'cell'; row: number; col: number; colorId: string }
  | { kind: 'weft-tab'; colorId: string }
  | { kind: 'warp'; col: number }
  | null;
