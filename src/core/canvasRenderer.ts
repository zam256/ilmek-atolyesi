import { getSwatchLetter } from '../data/palettes';
import type {
  AlphaComputation,
  AlphaDiagramHitResult,
  AlphaHitResult,
  AlphaKnotCell,
  AlphaLayoutMetrics,
  AlphaWeftThread,
  BraceletProject,
  ColorSwatch,
  NormalComputation,
  NormalHitResult,
  NormalKnotType,
  NormalLayoutMetrics,
  ThemeMode,
} from '../types/bracelet';
import { buildAlphaWeftThreads, computeAlphaPattern } from './alphaEngine';
import type {
  AlphaLayoutOptions,
  NormalLayoutOptions,
  RenderAlphaGridOptions,
  RenderNormalDiagramOptions,
  RenderRealisticBraceletOptions,
} from './contracts';
import { computeNormalPattern, expandNormalPattern } from './normalEngine';
import {
  drawRealisticAlphaKnot,
  drawRealisticNormalKnot,
  getContrastArrowColor,
  hexToRgb,
} from './yarnShader';

export interface RenderNormalDiagramAnimatedOptions extends RenderNormalDiagramOptions {
  /** Smooth 0..1 trace weights indexed by original top slot (`originIndex`). */
  stringWeights?: ArrayLike<number>;
  /** Smooth 0..1 pop scales keyed by `${row}:${idx}`. */
  knotScales?: Map<string, number>;
  /** Optional explicit hovered string origin index. */
  hoveredStringIndex?: number | null;
  /** Optional explicit hovered knot coordinates. */
  hoveredKnot?: { row: number; idx: number } | null;
}

export interface RenderRealisticBraceletAnimatedOptions
  extends RenderRealisticBraceletOptions {
  /** Optional vertical scroll offset (px) for continuous Showcase animation. */
  scrollOffsetY?: number;
}

interface PaletteThemeTokens {
  bg: string;
  bgSubtle: string;
  text: string;
  muted: string;
  guideLine: string;
  gridBorder: string;
  accent: string;
  accentSoft: string;
  petrol: string;
  petrolSoft: string;
  haloColor: string;
  casingColor: string;
  knotOutline: string;
  knotRing: string;
  shadow: string;
}

function getThemeTokens(
  theme: ThemeMode,
  background: 'theme' | 'transparent' | 'parchment' | 'obsidian' = 'theme',
): PaletteThemeTokens {
  const effectiveDark =
    background === 'obsidian'
      ? true
      : background === 'parchment'
        ? false
        : theme === 'dark';

  if (effectiveDark) {
    return {
      bg: background === 'obsidian' ? '#161412' : '#181512',
      bgSubtle: '#201C18',
      text: '#F6EBCB',
      muted: '#B8AA92',
      guideLine: 'rgba(246, 235, 203, 0.09)',
      gridBorder: 'rgba(246, 235, 203, 0.14)',
      accent: '#F2A900',
      accentSoft: 'rgba(242, 169, 0, 0.18)',
      petrol: '#5FA8B8',
      petrolSoft: 'rgba(95, 168, 184, 0.2)',
      haloColor: 'rgba(249, 230, 168, 0.72)',
      casingColor: 'rgba(22, 20, 18, 0.72)',
      knotOutline: 'rgba(31, 23, 16, 0.42)',
      knotRing: 'rgba(242, 169, 0, 0.72)',
      shadow: 'rgba(12, 10, 8, 0.56)',
    };
  }

  return {
    bg: background === 'parchment' ? '#F6EBCB' : '#FAF5E6',
    bgSubtle: '#EFE6CC',
    text: '#1F1710',
    muted: '#6E5233',
    guideLine: 'rgba(77, 42, 0, 0.1)',
    gridBorder: 'rgba(77, 42, 0, 0.18)',
    accent: '#CC6F00',
    accentSoft: 'rgba(204, 111, 0, 0.16)',
    petrol: '#1F5E6B',
    petrolSoft: 'rgba(31, 94, 107, 0.15)',
    haloColor: 'rgba(31, 94, 107, 0.62)',
    casingColor: 'rgba(58, 36, 16, 0.34)',
    knotOutline: 'rgba(58, 36, 16, 0.48)',
    knotRing: 'rgba(31, 94, 107, 0.72)',
    shadow: 'rgba(42, 28, 14, 0.26)',
  };
}

function buildPaletteLabelMap(palette: ColorSwatch[]): Map<string, string> {
  const map = new Map<string, string>();
  palette.forEach((s, i) => {
    map.set(s.id, s.label ?? getSwatchLetter(i));
  });
  return map;
}

function expandNormalComputation(
  computation: NormalComputation,
  palette: ColorSwatch[],
  repeatCount: number,
): NormalComputation {
  const safeRepeats = Math.max(1, Math.min(12, Math.floor(repeatCount)));
  if (safeRepeats <= 1 || computation.rows <= 0) return computation;

  const basePattern = {
    stringCount: computation.stringCount,
    rows: computation.rows,
    initialStrings: computation.initialStrings.slice(),
    knots: computation.knots.map((row) => row.map((k) => k.knotType)),
  };
  const { pattern } = expandNormalPattern(basePattern, safeRepeats);
  return computeNormalPattern(pattern, palette);
}

function drawRepeatBoundaryLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  y: number,
  repeatNumber: number,
  tokens: PaletteThemeTokens,
  labelAlignRightX?: number,
): void {
  ctx.save();
  ctx.strokeStyle = tokens.accent;
  ctx.globalAlpha = 0.78;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.setLineDash([]);

  const label = `↻ Tekrar ${repeatNumber}`;
  ctx.font = '700 9.5px "JetBrains Mono", ui-monospace, monospace';
  const tw = ctx.measureText(label).width;
  const pillW = tw + 10;
  const pillH = 15;
  const pillX = (labelAlignRightX ?? x2) - pillW;
  const pillY = y - pillH * 0.5;

  ctx.globalAlpha = 0.94;
  ctx.fillStyle = tokens.bg === 'transparent' ? '#161412' : tokens.bg;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 999);
  ctx.fill();
  ctx.strokeStyle = tokens.accent;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = tokens.accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, pillX + pillW * 0.5, y + 0.5);
  ctx.restore();
}

/* ============================================================================
   Normal Diagram Layout & Path Geometry
   ============================================================================ */

export function getNormalLayoutMetrics(
  stringCount: number,
  rows: number,
  options: NormalLayoutOptions = {},
): NormalLayoutMetrics {
  const safeStrings = Math.max(2, stringCount);
  const safeRows = Math.max(0, rows);

  const cellW = options.cellW ?? 34;
  const cellH = options.cellH ?? 38;
  const padX = options.padX ?? 62;
  const padTop = options.padTop ?? 72;
  const padBottom = options.padBottom ?? 46;

  const knotRadius = Math.min(cellW, cellH) * 0.39;
  const stringWidth = Math.max(4.5, Math.min(cellW * 0.21, 7.6));
  const gridLeft = padX;
  const headerY = padTop - 16;
  const gridTop = padTop + cellH * 0.56;
  const spanW = Math.max(0, safeStrings - 1) * cellW;
  const gridBottom = safeRows > 0 ? gridTop + (safeRows - 1) * cellH : gridTop;
  const footerY = gridBottom + cellH * 0.62;

  const width = padX * 2 + spanW;
  const height = footerY + padBottom;

  const knotCenters: Array<Array<{ x: number; y: number }>> = [];
  for (let r = 0; r < safeRows; r += 1) {
    const isEven = r % 2 === 0;
    const count = isEven
      ? Math.floor(safeStrings / 2)
      : Math.floor((safeStrings - 1) / 2);
    const rowCenters: Array<{ x: number; y: number }> = [];
    const y = gridTop + r * cellH;
    for (let i = 0; i < count; i += 1) {
      const leftCol = isEven ? i * 2 : i * 2 + 1;
      const x = gridLeft + (leftCol + 0.5) * cellW;
      rowCenters.push({ x, y });
    }
    knotCenters.push(rowCenters);
  }

  return {
    width,
    height,
    padX,
    padTop,
    padBottom,
    cellW,
    cellH,
    knotRadius,
    stringWidth,
    stringCount: safeStrings,
    rows: safeRows,
    headerY,
    footerY,
    gridLeft,
    gridTop,
    knotCenters,
  };
}

interface PolyPoint {
  x: number;
  y: number;
}

/**
 * Builds crisp continuous waypoints for a single `originIndex` string path,
 * matching the BraceletBook geometry: rounded top tab entry -> knot centers ->
 * crisp outer-edge bends on resting rows -> bottom tail.
 */
function buildStringPathPoints(
  metrics: NormalLayoutMetrics,
  computation: NormalComputation,
  stringIndex: number,
): PolyPoint[] {
  const pathData = computation.stringPaths[stringIndex];
  if (!pathData || pathData.points.length === 0) return [];

  const { gridLeft, cellW, cellH, headerY, footerY, gridTop, stringCount, knotCenters } = metrics;
  const pts: PolyPoint[] = [];

  const startCol = pathData.points[0].col;
  const startX = gridLeft + startCol * cellW;
  const tabTopY = Math.max(8, headerY - 30);

  pts.push({ x: startX, y: tabTopY });
  pts.push({ x: startX, y: headerY + 4 });

  const edgeOut = cellW * 0.36;

  for (let i = 1; i < pathData.points.length; i += 1) {
    const prev = pathData.points[i - 1];
    const curr = pathData.points[i];
    const rowIdx = curr.row - 1;

    if (curr.role === 'edge') {
      const colX = gridLeft + curr.col * cellW;
      const rowY = gridTop + rowIdx * cellH;
      const isLeft = curr.col === 0;
      const isRight = curr.col === stringCount - 1;
      const bendX = isLeft ? colX - edgeOut : isRight ? colX + edgeOut : colX;

      pts.push({ x: bendX, y: rowY - cellH * 0.08 });
      pts.push({ x: bendX, y: rowY + cellH * 0.08 });
    } else if (curr.knotRow !== undefined && curr.knotIdx !== undefined && curr.knotIdx >= 0) {
      const center = knotCenters[curr.knotRow]?.[curr.knotIdx];
      if (center) {
        // Subtle entry slant from previous column toward knot center
        if (i === 1) {
          pts.push({
            x: startX + (center.x - startX) * 0.42,
            y: headerY + (center.y - headerY) * 0.56,
          });
        }
        pts.push({ x: center.x, y: center.y });
      } else {
        pts.push({
          x: gridLeft + ((prev.col + curr.col) * 0.5) * cellW,
          y: gridTop + rowIdx * cellH,
        });
      }
    } else {
      pts.push({
        x: gridLeft + curr.col * cellW,
        y: gridTop + rowIdx * cellH,
      });
    }
  }

  const endPt = pathData.points[pathData.points.length - 1];
  const endX = gridLeft + endPt.col * cellW;
  pts.push({ x: endX, y: footerY - 2 });
  pts.push({ x: endX, y: footerY + 18 });

  return pts;
}

function strokeSmoothPolyline(
  ctx: CanvasRenderingContext2D,
  pts: PolyPoint[],
  cornerRadius: number,
): void {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);

  for (let i = 1; i < pts.length - 1; i += 1) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];

    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const len1 = Math.hypot(dx1, dy1);
    const len2 = Math.hypot(dx2, dy2);

    if (len1 < 0.5 || len2 < 0.5) {
      ctx.lineTo(curr.x, curr.y);
      continue;
    }

    const r = Math.min(cornerRadius, len1 * 0.42, len2 * 0.42);
    const sx = curr.x - (dx1 / len1) * r;
    const sy = curr.y - (dy1 / len1) * r;
    const ex = curr.x + (dx2 / len2) * r;
    const ey = curr.y + (dy2 / len2) * r;

    ctx.lineTo(sx, sy);
    ctx.quadraticCurveTo(curr.x, curr.y, ex, ey);
  }

  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
}

function drawRoundedTopTab(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  bottomY: number,
  w: number,
  fillHex: string,
  label: string,
  weight: number,
  tokens: PaletteThemeTokens,
): void {
  const half = w * 0.5;
  const r = Math.min(half, (bottomY - topY) * 0.55);

  ctx.save();
  if (weight > 0.01) {
    ctx.beginPath();
    ctx.moveTo(cx - half - 3, bottomY + 1);
    ctx.lineTo(cx - half - 3, topY + r - 2);
    ctx.arc(cx, topY + r - 2, half + 3, Math.PI, 0, false);
    ctx.lineTo(cx + half + 3, bottomY + 1);
    ctx.closePath();
    ctx.fillStyle = tokens.haloColor;
    ctx.globalAlpha = Math.min(0.85, 0.25 + 0.6 * weight);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.beginPath();
  ctx.moveTo(cx - half, bottomY + 2);
  ctx.lineTo(cx - half, topY + r);
  ctx.arc(cx, topY + r, half, Math.PI, 0, false);
  ctx.lineTo(cx + half, bottomY + 2);
  ctx.closePath();

  // Subtle vertical sheen on the top tab
  const grad = ctx.createLinearGradient(cx - half, topY, cx + half, topY);
  const base = hexToRgb(fillHex);
  const light = `rgb(${Math.min(253, Math.round(base.r + (253 - base.r) * 0.18))}, ${Math.min(251, Math.round(base.g + (251 - base.g) * 0.18))}, ${Math.min(244, Math.round(base.b + (244 - base.b) * 0.18))})`;
  grad.addColorStop(0, light);
  grad.addColorStop(0.5, fillHex);
  grad.addColorStop(1, fillHex);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle =
    weight > 0.05 ? tokens.accent : tokens.knotOutline;
  ctx.lineWidth = weight > 0.05 ? 1.8 : 1;
  ctx.stroke();

  if (label) {
    ctx.fillStyle = getContrastArrowColor(fillHex);
    const fontSize = Math.max(9.5, Math.min(13.5, w * 0.56));
    ctx.font = `700 ${fontSize}px "Space Grotesk", "IBM Plex Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, topY + (bottomY - topY) * 0.52);
  }
  ctx.restore();
}

function drawKnotArrow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  knotType: NormalKnotType,
  inkColor: string,
): void {
  const s = radius * 0.54;
  const head = Math.max(3.6, radius * 0.31);
  const lw = Math.max(1.6, radius * 0.155);

  ctx.save();
  ctx.strokeStyle = inkColor;
  ctx.fillStyle = inkColor;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawHead = (tx: number, ty: number, angle: number) => {
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx - head * Math.cos(angle - 0.58), ty - head * Math.sin(angle - 0.58));
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx - head * Math.cos(angle + 0.58), ty - head * Math.sin(angle + 0.58));
    ctx.stroke();
  };

  if (knotType === 'FK') {
    const x1 = cx - s * 0.85;
    const y1 = cy - s * 0.85;
    const x2 = cx + s * 0.88;
    const y2 = cy + s * 0.88;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    drawHead(x2, y2, Math.atan2(y2 - y1, x2 - x1));
  } else if (knotType === 'BK') {
    const x1 = cx + s * 0.85;
    const y1 = cy - s * 0.85;
    const x2 = cx - s * 0.88;
    const y2 = cy + s * 0.88;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    drawHead(x2, y2, Math.atan2(y2 - y1, x2 - x1));
  } else if (knotType === 'FBK') {
    // Bent right-then-left arrow (↘ then ↙)
    const x1 = cx - s * 0.52;
    const y1 = cy - s * 0.92;
    const xm = cx + s * 0.56;
    const ym = cy;
    const x2 = cx - s * 0.56;
    const y2 = cy + s * 0.9;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(xm + s * 0.22, ym, xm * 0.86 + x2 * 0.14, ym + s * 0.14);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    drawHead(x2, y2, Math.atan2(y2 - ym, x2 - xm));
  } else {
    // BFK: Bent left-then-right arrow (↙ then ↘)
    const x1 = cx + s * 0.52;
    const y1 = cy - s * 0.92;
    const xm = cx - s * 0.56;
    const ym = cy;
    const x2 = cx + s * 0.56;
    const y2 = cy + s * 0.9;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(xm - s * 0.22, ym, xm * 0.86 + x2 * 0.14, ym + s * 0.14);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    drawHead(x2, y2, Math.atan2(y2 - ym, x2 - xm));
  }

  ctx.restore();
}

export function renderNormalDiagram(
  ctx: CanvasRenderingContext2D,
  computation: NormalComputation,
  palette: ColorSwatch[],
  options: RenderNormalDiagramAnimatedOptions,
): NormalLayoutMetrics {
  const activeComputation =
    options.repeatCount && options.repeatCount > 1
      ? expandNormalComputation(computation, palette, options.repeatCount)
      : computation;

  const metrics = getNormalLayoutMetrics(
    activeComputation.stringCount,
    activeComputation.rows,
    options,
  );

  const tokens = getThemeTokens(options.theme, options.background);
  const showRowNumbers = options.showRowNumbers !== false;
  const showStrandLabels = options.showStrandLabels !== false;
  const showGrid = options.showGrid !== false;
  const labelMap = buildPaletteLabelMap(palette);

  // Clear / fill background
  ctx.save();
  if (options.background !== 'transparent') {
    ctx.fillStyle = tokens.bg;
    ctx.fillRect(0, 0, metrics.width, metrics.height);
  } else {
    ctx.clearRect(0, 0, metrics.width, metrics.height);
  }

  // Subtle horizontal row guide lines + JetBrains Mono row numbers (left & right)
  for (let r = 0; r < activeComputation.rows; r += 1) {
    const y = metrics.gridTop + r * metrics.cellH;
    const rowAlpha =
      options.revealUpToRow !== undefined && r > options.revealUpToRow ? 0.25 : 1;

    if (showGrid) {
      ctx.save();
      ctx.strokeStyle = tokens.guideLine;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(metrics.gridLeft - metrics.cellW * 0.45, y);
      ctx.lineTo(
        metrics.gridLeft + (activeComputation.stringCount - 1) * metrics.cellW + metrics.cellW * 0.45,
        y,
      );
      ctx.stroke();
      ctx.restore();
    }

    if (showRowNumbers) {
      ctx.save();
      ctx.globalAlpha = rowAlpha;
      ctx.fillStyle = tokens.muted;
      ctx.font = `600 11px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textBaseline = 'middle';

      const numStr = String(r + 1);
      ctx.textAlign = 'right';
      ctx.fillText(numStr, metrics.gridLeft - metrics.cellW * 0.72, y);

      ctx.textAlign = 'left';
      ctx.fillText(
        numStr,
        metrics.gridLeft + (activeComputation.stringCount - 1) * metrics.cellW + metrics.cellW * 0.72,
        y,
      );
      ctx.restore();
    }
  }

  // Resolve hover / animation weights per origin string
  const getStringWeight = (stringIndex: number): number => {
    if (options.stringWeights && stringIndex < options.stringWeights.length) {
      const w = Number(options.stringWeights[stringIndex]);
      if (Number.isFinite(w) && w > 0) return Math.min(1, w);
    }
    if (options.hoveredStringIndex === stringIndex) return 1;
    if (options.hover?.kind === 'string' && options.hover.stringIndex === stringIndex) return 1;
    return 0;
  };

  const getKnotScale = (r: number, idx: number): number => {
    const key = `${r}:${idx}`;
    const mapped = options.knotScales?.get(key);
    if (mapped !== undefined && mapped > 0) return Math.min(1, mapped);
    if (options.hoveredKnot?.row === r && options.hoveredKnot.idx === idx) return 1;
    if (options.hover?.kind === 'knot' && options.hover.row === r && options.hover.idx === idx) {
      return 1;
    }
    return 0;
  };

  // Precompute all string paths and sort so hovered strings render ON TOP
  const stringEntries = activeComputation.stringPaths.map((sp) => ({
    sp,
    weight: getStringWeight(sp.stringIndex),
    pts: buildStringPathPoints(metrics, activeComputation, sp.stringIndex),
  }));

  const maxActiveWeight = stringEntries.reduce((m, e) => Math.max(m, e.weight), 0);
  const nonHovered = stringEntries.filter((e) => e.weight <= 0.01);
  const hovered = stringEntries
    .filter((e) => e.weight > 0.01)
    .sort((a, b) => a.weight - b.weight);

  const drawSingleString = (entry: (typeof stringEntries)[number]) => {
    const { sp, weight, pts } = entry;
    if (pts.length < 2) return;

    const baseW = metrics.stringWidth;
    const width = baseW * (1 + 0.56 * weight);
    const cornerR = metrics.cellW * 0.34;
    const isDimmed = maxActiveWeight > 0.15 && weight <= 0.01;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (isDimmed) {
      ctx.globalAlpha = 1 - 0.36 * maxActiveWeight;
    }

    // Soft outer halo for traced string
    if (weight > 0.01) {
      ctx.save();
      ctx.strokeStyle = tokens.haloColor;
      ctx.globalAlpha = Math.min(0.88, 0.25 + 0.65 * weight);
      ctx.lineWidth = width + 5 + 4 * weight;
      strokeSmoothPolyline(ctx, pts, cornerR);
      ctx.restore();
    }

    // Crisp casing stroke so overlapping strands read cleanly like BraceletBook
    ctx.strokeStyle = tokens.casingColor;
    ctx.lineWidth = width + (weight > 0.01 ? 2.4 : 1.7);
    strokeSmoothPolyline(ctx, pts, cornerR);

    // Primary yarn stroke
    ctx.strokeStyle = sp.hex;
    ctx.lineWidth = width;
    strokeSmoothPolyline(ctx, pts, cornerR);

    ctx.restore();
  };

  // Layer 1: Non-hovered continuous strings
  for (let i = 0; i < nonHovered.length; i += 1) {
    drawSingleString(nonHovered[i]);
  }

  // Layer 2: Hovered/traced continuous strings floating ABOVE crossings
  for (let i = 0; i < hovered.length; i += 1) {
    drawSingleString(hovered[i]);
  }

  // Top rounded-top vertical string tabs with palette letter A/B/C...
  for (let col = 0; col < activeComputation.stringCount; col += 1) {
    const sp = activeComputation.stringPaths[col];
    if (!sp) continue;
    const w = getStringWeight(sp.stringIndex);
    const cx = metrics.gridLeft + col * metrics.cellW;
    const baseTabW = Math.min(metrics.cellW * 0.64, 23);
    const tabW = baseTabW * (1 + 0.22 * w);
    const lift = 4 * w;
    const tabTop = Math.max(6, metrics.headerY - 38 - lift);
    const tabBottom = metrics.headerY + 6;
    const label = showStrandLabels ? (labelMap.get(sp.colorId) ?? sp.label) : '';

    drawRoundedTopTab(ctx, cx, tabTop, tabBottom, tabW, sp.hex, label, w, tokens);
  }

  // Bottom subtle color caps (shows ending color order at a glance)
  const finalPaletteById = new Map<string, ColorSwatch>();
  palette.forEach((s) => finalPaletteById.set(s.id, s));
  for (let col = 0; col < activeComputation.stringCount; col += 1) {
    const colorId = activeComputation.finalStrings[col];
    const hex = finalPaletteById.get(colorId)?.hex ?? activeComputation.stringPaths[col]?.hex ?? '#F2A900';
    const cx = metrics.gridLeft + col * metrics.cellW;
    const cy = metrics.footerY + 18;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, metrics.stringWidth * 0.56, 0, Math.PI * 2);
    ctx.fillStyle = hex;
    ctx.fill();
    ctx.strokeStyle = tokens.casingColor;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();
  }

  // Staggered knot circles (or realistic yarn knots) + directional arrows
  const revealRow = options.revealUpToRow;
  const revealKnot = options.revealUpToKnot;

  for (let r = 0; r < activeComputation.rows; r += 1) {
    const rowKnots = activeComputation.knots[r];
    if (!rowKnots) continue;

    for (let idx = 0; idx < rowKnots.length; idx += 1) {
      const knot = rowKnots[idx];
      const center = metrics.knotCenters[r]?.[idx];
      if (!center) continue;

      let hidden = false;
      if (revealRow !== undefined && r > revealRow) hidden = true;
      if (revealKnot !== undefined) {
        if (r > revealKnot.row || (r === revealKnot.row && idx > revealKnot.idx)) {
          hidden = true;
        }
      }

      const scaleBoost = getKnotScale(r, idx);
      const radius = metrics.knotRadius * (1 + 0.14 * scaleBoost);

      if (hidden) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(center.x, center.y, radius * 0.88, 0, Math.PI * 2);
        ctx.fillStyle = tokens.bgSubtle;
        ctx.fill();
        ctx.strokeStyle = tokens.guideLine;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
        continue;
      }

      // Highlight knots connected to an actively traced string
      const touchesTraced =
        getStringWeight(knot.leftStringIndex) > 0.05 ||
        getStringWeight(knot.rightStringIndex) > 0.05;
      const knotAlpha =
        maxActiveWeight > 0.15 && !touchesTraced ? 1 - 0.24 * maxActiveWeight : 1;

      ctx.save();
      ctx.globalAlpha = knotAlpha;

      // Subtle glow ring on knot pop hover
      if (scaleBoost > 0.01) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(center.x, center.y, radius + 3.5 + 2.5 * scaleBoost, 0, Math.PI * 2);
        ctx.strokeStyle = tokens.knotRing;
        ctx.globalAlpha = Math.min(0.95, 0.25 + 0.7 * scaleBoost);
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      }

      if (options.realistic) {
        drawRealisticNormalKnot(ctx, {
          x: center.x,
          y: center.y,
          rx: radius * 1.12,
          ry: radius * 0.9,
          hex: knot.winnerHex,
          knotType: knot.knotType,
          seed: r * 53 + idx * 17 + 7,
          showTexture: true,
        });
      } else {
        // Soft drop shadow
        ctx.beginPath();
        ctx.arc(center.x, center.y + 1.4, radius, 0, Math.PI * 2);
        ctx.fillStyle = tokens.shadow;
        ctx.globalAlpha = knotAlpha * 0.35;
        ctx.fill();
        ctx.globalAlpha = knotAlpha;

        // Crisp circle fill with subtle inner highlight
        ctx.beginPath();
        ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = knot.winnerHex;
        ctx.fill();

        const isWinnerTraced = getStringWeight(knot.winnerStringIndex) > 0.05;
        ctx.strokeStyle =
          scaleBoost > 0.05
            ? tokens.accent
            : isWinnerTraced
              ? tokens.haloColor
              : tokens.knotOutline;
        ctx.lineWidth = scaleBoost > 0.05 || isWinnerTraced ? 2 : 1.35;
        ctx.stroke();
      }

      if (options.showArrows) {
        const ink = getContrastArrowColor(knot.winnerHex);
        drawKnotArrow(ctx, center.x, center.y, radius, knot.knotType, ink);
      }

      ctx.restore();
    }
  }

  // Repeat boundary markers (drawn clearly above strings and knots)
  const repeatInterval = options.repeatBoundaryInterval ?? 0;
  if (repeatInterval > 0 && activeComputation.rows > repeatInterval) {
    const x1 = metrics.gridLeft - metrics.cellW * 0.62;
    const x2 =
      metrics.gridLeft + (activeComputation.stringCount - 1) * metrics.cellW + metrics.cellW * 0.62;
    for (let r = repeatInterval; r < activeComputation.rows; r += repeatInterval) {
      const seamY = metrics.gridTop + (r - 0.5) * metrics.cellH;
      drawRepeatBoundaryLine(ctx, x1, x2, seamY, Math.floor(r / repeatInterval) + 1, tokens);
    }
  }

  ctx.restore();
  return metrics;
}

export function hitTestNormalDiagram(
  metrics: NormalLayoutMetrics,
  px: number,
  py: number,
  hitRadiusMultiplier = 1.18,
): NormalHitResult {
  const { knotCenters, knotRadius, gridLeft, cellW, stringCount, headerY, footerY } = metrics;
  const hitR = knotRadius * hitRadiusMultiplier;
  const hitRSq = hitR * hitR;

  // 1. Check knots first
  for (let r = 0; r < knotCenters.length; r += 1) {
    const row = knotCenters[r];
    for (let idx = 0; idx < row.length; idx += 1) {
      const c = row[idx];
      const dx = px - c.x;
      const dy = py - c.y;
      if (dx * dx + dy * dy <= hitRSq) {
        return { kind: 'knot', row: r, idx, x: c.x, y: c.y };
      }
    }
  }

  // 2. Check top rounded tabs (start-string)
  const tabTop = Math.max(2, headerY - 46);
  const tabBottom = headerY + 12;
  if (py >= tabTop && py <= tabBottom) {
    const halfW = cellW * 0.44;
    for (let col = 0; col < stringCount; col += 1) {
      const cx = gridLeft + col * cellW;
      if (Math.abs(px - cx) <= halfW) {
        return { kind: 'start-string', col, x: cx, y: headerY - 14 };
      }
    }
  }

  // 3. Check bottom caps (end-string)
  if (py >= footerY - 8 && py <= footerY + 34) {
    const halfW = cellW * 0.42;
    for (let col = 0; col < stringCount; col += 1) {
      const cx = gridLeft + col * cellW;
      if (Math.abs(px - cx) <= halfW) {
        return { kind: 'end-string', col, x: cx, y: footerY + 18 };
      }
    }
  }

  return null;
}

function distToSegmentSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.0001) {
    const ex = px - ax;
    const ey = py - ay;
    return ex * ex + ey * ey;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  const ex = px - cx;
  const ey = py - cy;
  return ex * ex + ey * ey;
}

/**
 * Hit tests pointer coordinates against EVERY diagonal strand segment,
 * outer-edge resting bend, top tab, and bottom tail so hovering ANY strand
 * segment traces that exact continuous string (`originIndex`).
 */
export function hitTestNormalSegment(
  metrics: NormalLayoutMetrics,
  computation: NormalComputation,
  px: number,
  py: number,
  threshold?: number,
): number | null {
  const maxDist = threshold ?? Math.max(9, metrics.stringWidth * 1.45);
  const maxDistSq = maxDist * maxDist;

  let bestStringIndex: number | null = null;
  let bestDistSq = maxDistSq;

  for (let s = 0; s < computation.stringPaths.length; s += 1) {
    const sp = computation.stringPaths[s];
    const pts = buildStringPathPoints(metrics, computation, sp.stringIndex);
    for (let i = 0; i < pts.length - 1; i += 1) {
      const dSq = distToSegmentSq(px, py, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        bestStringIndex = sp.stringIndex;
      }
    }
  }

  return bestStringIndex;
}

/* ============================================================================
   Alpha Grid Layout & Renderer
   ============================================================================ */

export interface AlphaWeftTabGeometry {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  innerX: number;
  innerY: number;
}

function getAlphaThreadMaxSlots(weftThreads: AlphaWeftThread[]): {
  maxLeftSlot: number;
  maxRightSlot: number;
} {
  let maxLeftSlot = 0;
  let maxRightSlot = 0;
  for (let i = 0; i < weftThreads.length; i += 1) {
    const t = weftThreads[i];
    if (t.isBase) continue;
    if (t.entrySide === 'left' && t.tabSlot > maxLeftSlot) maxLeftSlot = t.tabSlot;
    if (t.entrySide === 'right' && t.tabSlot > maxRightSlot) maxRightSlot = t.tabSlot;
  }
  return { maxLeftSlot, maxRightSlot };
}

function getAlphaWeftTabGeometry(
  metrics: AlphaLayoutMetrics,
  thread: AlphaWeftThread,
): AlphaWeftTabGeometry {
  const cy = metrics.gridTop + (thread.entryRow + 0.5) * metrics.cellH;
  const w = 26;
  const h = thread.isBase ? 14 : 13;
  const y = cy - h * 0.5;

  if (thread.isBase) {
    const x = metrics.gridLeft - 14 - w;
    return { x, y, w, h, cx: x + w * 0.5, cy, innerX: x + w, innerY: cy };
  }

  if (thread.entrySide === 'left') {
    const x = metrics.gridLeft - 14 - thread.tabSlot * 30 - w;
    return { x, y, w, h, cx: x + w * 0.5, cy, innerX: x + w, innerY: cy };
  }

  const x = metrics.gridLeft + metrics.gridW + 14 + thread.tabSlot * 30;
  return { x, y, w, h, cx: x + w * 0.5, cy, innerX: x, innerY: cy };
}

function drawRoundedPillPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arc(x + w - rad, y + rad, rad, -Math.PI * 0.5, Math.PI * 0.5, false);
  ctx.lineTo(x + rad, y + h);
  ctx.arc(x + rad, y + rad, rad, Math.PI * 0.5, -Math.PI * 0.5, false);
  ctx.closePath();
}

export function expandAlphaComputation(
  computation: AlphaComputation,
  palette: ColorSwatch[],
  repeatCount: number,
): AlphaComputation {
  const safeRepeats = Math.max(1, Math.min(12, Math.floor(repeatCount)));
  if (safeRepeats <= 1 || computation.rows <= 0) return computation;

  const baseRows = computation.rows;
  const totalRows = baseRows * safeRepeats;
  const expandedCells: AlphaKnotCell[][] = [];

  for (let r = 0; r < totalRows; r += 1) {
    const srcRow = computation.cells[r % baseRows] ?? [];
    const direction: 'R' | 'L' = r % 2 === 0 ? 'R' : 'L';
    const nextRow: AlphaKnotCell[] = [];
    for (let c = 0; c < computation.cols; c += 1) {
      const srcCell = srcRow[c];
      if (srcCell) {
        nextRow.push({
          ...srcCell,
          row: r,
          col: c,
          direction,
        });
      }
    }
    expandedCells.push(nextRow);
  }

  return {
    ...computation,
    rows: totalRows,
    cells: expandedCells,
    weftThreads: buildAlphaWeftThreads(
      expandedCells,
      computation.cols,
      computation.baseColorId,
      palette,
    ),
    totalKnots: computation.cols * totalRows,
  };
}

export function drawAlphaHorizontalArrow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  direction: 'R' | 'L',
  ink: string,
): void {
  const halfLen = radius * 0.46;
  const head = Math.max(2.6, radius * 0.34);
  const lw = Math.max(1.3, radius * 0.145);
  const dir = direction === 'R' ? 1 : -1;
  const xStart = cx - dir * halfLen;
  const xTip = cx + dir * halfLen;

  ctx.save();
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(xStart, cy);
  ctx.lineTo(xTip, cy);
  ctx.moveTo(xTip - dir * head, cy - head * 0.82);
  ctx.lineTo(xTip, cy);
  ctx.lineTo(xTip - dir * head, cy + head * 0.82);
  ctx.stroke();
  ctx.restore();
}

export function isAlphaCellRevealed(
  r: number,
  c: number,
  revealRow?: number,
  revealKnot?: { row: number; idx: number },
  revealZigZag?: boolean,
): boolean {
  if (revealRow !== undefined && r > revealRow) return false;
  if (revealKnot !== undefined) {
    if (r > revealKnot.row) return false;
    if (r === revealKnot.row) {
      if (revealZigZag) {
        return r % 2 === 0 ? c <= revealKnot.idx : c >= revealKnot.idx;
      }
      return c <= revealKnot.idx;
    }
  }
  return true;
}

export function getAlphaLayoutMetrics(
  cols: number,
  rows: number,
  options: AlphaLayoutOptions = {},
): AlphaLayoutMetrics {
  const safeCols = Math.max(1, cols);
  const safeRows = Math.max(1, rows);
  const cellW = options.cellW ?? options.cellSize ?? 32;
  const cellH = options.cellH ?? options.cellSize ?? 32;
  const padLeft = options.padLeft ?? 72;
  const padRight = options.padRight ?? 72;
  const padTop = options.padTop ?? 46;
  const padBottom = options.padBottom ?? 32;

  const gridW = safeCols * cellW;
  const gridH = safeRows * cellH;

  return {
    width: padLeft + gridW + padRight,
    height: padTop + gridH + padBottom,
    padLeft,
    padRight,
    padTop,
    padBottom,
    cellW,
    cellH,
    cols: safeCols,
    rows: safeRows,
    gridLeft: padLeft,
    gridTop: padTop,
    gridW,
    gridH,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function renderAlphaPixelGrid(
  ctx: CanvasRenderingContext2D,
  activeComputation: AlphaComputation,
  palette: ColorSwatch[],
  options: RenderAlphaGridOptions,
  metrics: AlphaLayoutMetrics,
  tokens: PaletteThemeTokens,
): AlphaLayoutMetrics {
  const totalRows = activeComputation.rows;
  const showRowNumbers = options.showRowNumbers !== false;
  const labelMap = buildPaletteLabelMap(palette);
  const isDark =
    options.background === 'obsidian'
      ? true
      : options.background === 'parchment'
        ? false
        : options.theme === 'dark';

  const hoverRow = options.hoverCell?.row ?? (options.hoverState?.kind === 'cell' ? options.hoverState.row : -1);
  const hoverCol = options.hoverCell?.col ?? (options.hoverState?.kind === 'cell' ? options.hoverState.col : -1);

  // Subtle recessed warm tray behind cushioned Alpha tiles
  ctx.save();
  const trayPad = 6;
  drawRoundedRect(
    ctx,
    metrics.gridLeft - trayPad,
    metrics.gridTop - trayPad,
    metrics.gridW + trayPad * 2,
    metrics.gridH + trayPad * 2,
    13,
  );
  ctx.fillStyle = isDark ? 'rgba(18, 14, 11, 0.88)' : 'rgba(233, 222, 196, 0.72)';
  ctx.fill();
  ctx.strokeStyle = isDark ? 'rgba(246, 235, 203, 0.08)' : 'rgba(77, 42, 0, 0.14)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  // Column numbers ruler
  if (showRowNumbers) {
    ctx.font = `600 10.5px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let c = 0; c < activeComputation.cols; c += 1) {
      const cx = metrics.gridLeft + (c + 0.5) * metrics.cellW;
      ctx.fillStyle = c === hoverCol ? tokens.accent : tokens.muted;
      ctx.fillText(String(c + 1), cx, metrics.gridTop - 19);
    }
  }

  // Row soft wash behind rulers + row numbers + zig-zag direction arrows
  for (let r = 0; r < totalRows; r += 1) {
    const y = metrics.gridTop + r * metrics.cellH;
    const midY = y + metrics.cellH * 0.5;
    const direction: 'R' | 'L' = r % 2 === 0 ? 'R' : 'L';

    if (r === hoverRow) {
      ctx.save();
      drawRoundedRect(ctx, metrics.gridLeft - 38, y + 1, metrics.gridW + 76, metrics.cellH - 2, 8);
      ctx.fillStyle = tokens.accentSoft;
      ctx.globalAlpha = 0.6;
      ctx.fill();
      ctx.restore();
    }

    if (showRowNumbers) {
      ctx.font = `600 10.5px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textBaseline = 'middle';
      ctx.fillStyle = r === hoverRow ? tokens.accent : tokens.muted;
      ctx.textAlign = 'right';
      ctx.fillText(String(r + 1), metrics.gridLeft - 27, midY);
      ctx.textAlign = 'left';
      ctx.fillText(String(r + 1), metrics.gridLeft + metrics.gridW + 27, midY);
    }

    if (options.showArrows) {
      ctx.save();
      ctx.font = `700 12px "IBM Plex Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const activeArrow = r === hoverRow;
      ctx.fillStyle = activeArrow ? tokens.accent : tokens.petrol;
      ctx.globalAlpha = activeArrow ? 1 : 0.85;
      const arrowGlyph = direction === 'R' ? '→' : '←';
      ctx.fillText(arrowGlyph, metrics.gridLeft - 14, midY);
      ctx.fillText(arrowGlyph, metrics.gridLeft + metrics.gridW + 14, midY);
      ctx.restore();
    }
  }

  // Subtle column wash line when hovering
  if (hoverCol >= 0 && hoverCol < activeComputation.cols) {
    ctx.save();
    drawRoundedRect(
      ctx,
      metrics.gridLeft + hoverCol * metrics.cellW + 0.5,
      metrics.gridTop - 4,
      metrics.cellW - 1,
      metrics.gridH + 8,
      8,
    );
    ctx.strokeStyle = tokens.petrol;
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  // Draw cushioned rounded Alpha tiles (resting tiles first, hovered/animating tiles on top)
  const revealRow = options.revealUpToRow;
  const revealKnot = options.revealUpToKnot;
  const gap = Math.max(2, Math.min(3.4, Math.min(metrics.cellW, metrics.cellH) * 0.095));
  const baseTileW = Math.max(4, metrics.cellW - gap);
  const baseTileH = Math.max(4, metrics.cellH - gap);
  const baseRadius = Math.max(4, Math.min(8, Math.min(baseTileW, baseTileH) * 0.26));

  interface TileQueueItem {
    r: number;
    c: number;
    cx: number;
    cy: number;
    hex: string;
    colorId: string;
    direction: 'R' | 'L';
    isHovered: boolean;
    hoverPop: number;
    anim?: import('./contracts').TilePaintAnimation;
    priority: number;
  }

  const queue: TileQueueItem[] = [];

  for (let r = 0; r < totalRows; r += 1) {
    const srcRow = activeComputation.cells[r];
    if (!srcRow) continue;
    const direction: 'R' | 'L' = r % 2 === 0 ? 'R' : 'L';
    const cy = metrics.gridTop + (r + 0.5) * metrics.cellH;

    for (let c = 0; c < activeComputation.cols; c += 1) {
      const cell = srcRow[c];
      if (!cell) continue;
      const cx = metrics.gridLeft + (c + 0.5) * metrics.cellW;

      if (!isAlphaCellRevealed(r, c, revealRow, revealKnot, options.revealZigZag)) {
        drawRoundedRect(ctx, cx - baseTileW * 0.5, cy - baseTileH * 0.5, baseTileW, baseTileH, baseRadius);
        ctx.fillStyle = tokens.bgSubtle;
        ctx.globalAlpha = 0.5;
        ctx.fill();
        ctx.globalAlpha = 1;
        continue;
      }

      const key = `${r}:${c}`;
      const anim = options.paintAnimations?.get(key);
      const isHovered = r === hoverRow && c === hoverCol;
      const hoverPop = options.knotScales?.get(key) ?? (isHovered ? 1 : 0);
      const priority = anim ? 2 + (1 - anim.progress) : isHovered || hoverPop > 0.02 ? 1 + hoverPop : 0;

      queue.push({
        r,
        c,
        cx,
        cy,
        hex: cell.hex,
        colorId: cell.colorId,
        direction,
        isHovered,
        hoverPop,
        anim,
        priority,
      });
    }
  }

  queue.sort((a, b) => a.priority - b.priority);

  for (const item of queue) {
    const { r, c, cx, cy, direction, isHovered, hoverPop, anim } = item;
    const scale = (1 + 0.075 * hoverPop) * (anim ? anim.scale : 1);
    const tileW = baseTileW * scale;
    const tileH = baseTileH * scale;
    const tx = cx - tileW * 0.5;
    const ty = cy - tileH * 0.5;
    const radius = Math.max(4, baseRadius * scale);
    const fillHex = anim ? anim.displayHex : item.hex;
    const lift = hoverPop * 1.4 + (anim ? Math.max(0, anim.scale - 1) * 12 : 0);

    ctx.save();

    // Soft expanding ripple ring when painted
    if (anim && anim.rippleAlpha > 0.01) {
      const rw = baseTileW * anim.rippleScale;
      const rh = baseTileH * anim.rippleScale;
      const rr = Math.max(5, baseRadius * anim.rippleScale);
      ctx.save();
      drawRoundedRect(ctx, cx - rw * 0.5, cy - rh * 0.5, rw, rh, rr);
      ctx.strokeStyle = anim.rippleHex;
      ctx.globalAlpha = anim.rippleAlpha;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
    }

    // Soft tactile contact shadow beneath tile
    ctx.save();
    drawRoundedRect(ctx, tx, ty + 1.5 + lift * 0.45, tileW, tileH, radius);
    ctx.fillStyle = isDark
      ? `rgba(10, 8, 6, ${(0.34 + hoverPop * 0.14).toFixed(3)})`
      : `rgba(58, 36, 16, ${(0.13 + hoverPop * 0.09).toFixed(3)})`;
    ctx.fill();
    ctx.restore();

    if (options.realistic) {
      ctx.save();
      drawRoundedRect(ctx, tx, ty, tileW, tileH, radius);
      ctx.clip();
      drawRealisticAlphaKnot(ctx, {
        x: tx,
        y: ty,
        width: tileW,
        height: tileH,
        hex: fillHex,
        direction,
        seed: r * 41 + c * 13 + 3,
        showTexture: true,
      });
      ctx.restore();
    } else {
      // Base tile color
      drawRoundedRect(ctx, tx, ty, tileW, tileH, radius);
      ctx.fillStyle = fillHex;
      ctx.fill();

      // Soft pillow cushion gradient (gentle top sheen + grounded bottom tone)
      const cushion = ctx.createLinearGradient(tx, ty, tx, ty + tileH);
      cushion.addColorStop(0, 'rgba(253, 251, 244, 0.2)');
      cushion.addColorStop(0.42, 'rgba(253, 251, 244, 0.03)');
      cushion.addColorStop(0.65, 'rgba(18, 13, 8, 0)');
      cushion.addColorStop(1, 'rgba(18, 13, 8, 0.2)');
      ctx.fillStyle = cushion;
      ctx.fill();

      // Subtle inner top specular rim
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(tx + radius * 0.85, ty + 1.2);
      ctx.lineTo(tx + tileW - radius * 0.85, ty + 1.2);
      ctx.strokeStyle = 'rgba(253, 251, 244, 0.24)';
      ctx.lineWidth = 1.1;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    // Soft outer border (luminous brush/amber rim on hover)
    drawRoundedRect(ctx, tx, ty, tileW, tileH, radius);
    if (isHovered || hoverPop > 0.08) {
      ctx.strokeStyle = options.activeBrushHex || tokens.accent;
      ctx.lineWidth = 2.1;
      ctx.shadowColor = options.activeBrushHex || tokens.accent;
      ctx.shadowBlur = 8 * Math.max(hoverPop, isHovered ? 0.7 : 0);
      ctx.stroke();
      ctx.shadowBlur = 0;
    } else {
      ctx.strokeStyle = isDark
        ? 'rgba(246, 235, 203, 0.14)'
        : 'rgba(58, 36, 16, 0.2)';
      ctx.lineWidth = 0.95;
      ctx.stroke();
    }

    // Subtle centered swatch letter
    if (options.showLegendLetters && metrics.cellW >= 18 && metrics.cellH >= 18) {
      const letter = labelMap.get(item.colorId) ?? '';
      if (letter) {
        ctx.fillStyle = getContrastArrowColor(fillHex);
        ctx.globalAlpha = 0.76;
        ctx.font = `700 ${Math.max(8, Math.min(11.5, metrics.cellW * 0.38))}px "Space Grotesk", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(letter, cx, cy + 0.5);
      }
    }

    ctx.restore();
  }

  // Whisper-soft 5-cell counting guide lines (never cluttering individual tiles)
  if (options.showGrid) {
    ctx.save();
    ctx.strokeStyle = tokens.accent;
    ctx.globalAlpha = isDark ? 0.22 : 0.26;
    ctx.lineWidth = 1.15;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    for (let c = 5; c < activeComputation.cols; c += 5) {
      const x = metrics.gridLeft + c * metrics.cellW;
      ctx.moveTo(x, metrics.gridTop - 2);
      ctx.lineTo(x, metrics.gridTop + metrics.gridH + 2);
    }
    for (let r = 5; r < totalRows; r += 5) {
      const y = metrics.gridTop + r * metrics.cellH;
      ctx.moveTo(metrics.gridLeft - 2, y);
      ctx.lineTo(metrics.gridLeft + metrics.gridW + 2, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Mirror symmetry guide lines
  if (options.mirrorH) {
    const midX = metrics.gridLeft + metrics.gridW * 0.5;
    ctx.save();
    ctx.strokeStyle = tokens.accent;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(midX, metrics.gridTop - 8);
    ctx.lineTo(midX, metrics.gridTop + metrics.gridH + 8);
    ctx.stroke();
    ctx.restore();
  }

  if (options.mirrorV) {
    const midY = metrics.gridTop + metrics.gridH * 0.5;
    ctx.save();
    ctx.strokeStyle = tokens.petrol;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(metrics.gridLeft - 8, midY);
    ctx.lineTo(metrics.gridLeft + metrics.gridW + 8, midY);
    ctx.stroke();
    ctx.restore();
  }

  const repeatInterval = options.repeatBoundaryInterval ?? 0;
  if (repeatInterval > 0 && totalRows > repeatInterval) {
    for (let r = repeatInterval; r < totalRows; r += repeatInterval) {
      const seamY = metrics.gridTop + r * metrics.cellH;
      drawRepeatBoundaryLine(
        ctx,
        metrics.gridLeft - 10,
        metrics.gridLeft + metrics.gridW + 10,
        seamY,
        Math.floor(r / repeatInterval) + 1,
        tokens,
      );
    }
  }

  return metrics;
}

export function renderAlphaGrid(
  ctx: CanvasRenderingContext2D,
  computation: AlphaComputation,
  palette: ColorSwatch[],
  options: RenderAlphaGridOptions,
): AlphaLayoutMetrics {
  const repeatCount = Math.max(1, Math.min(12, Math.floor(options.repeatCount ?? 1)));
  const activeComputation = expandAlphaComputation(computation, palette, repeatCount);
  const tokens = getThemeTokens(options.theme, options.background);
  const effectiveDark =
    options.background === 'obsidian'
      ? true
      : options.background === 'parchment'
        ? false
        : options.theme === 'dark';

  const isPixelMode = options.diagramStyle === 'pixels';
  const { maxLeftSlot, maxRightSlot } = isPixelMode
    ? { maxLeftSlot: 0, maxRightSlot: 0 }
    : getAlphaThreadMaxSlots(activeComputation.weftThreads);

  const metrics = getAlphaLayoutMetrics(
    activeComputation.cols,
    activeComputation.rows,
    isPixelMode
      ? options
      : {
          ...options,
          padLeft: Math.max(options.padLeft ?? 72, 72 + maxLeftSlot * 30),
          padRight: Math.max(options.padRight ?? 72, 72 + maxRightSlot * 30),
        },
  );

  ctx.save();
  if (options.background !== 'transparent') {
    ctx.fillStyle = tokens.bg;
    ctx.fillRect(0, 0, metrics.width, metrics.height);
  } else {
    ctx.clearRect(0, 0, metrics.width, metrics.height);
  }

  if (isPixelMode) {
    renderAlphaPixelGrid(ctx, activeComputation, palette, options, metrics, tokens);
    ctx.restore();
    return metrics;
  }

  const totalRows = activeComputation.rows;
  const cols = activeComputation.cols;
  const showRowNumbers = options.showRowNumbers !== false;
  const labelMap = buildPaletteLabelMap(palette);
  const knotR = Math.min(metrics.cellW, metrics.cellH) * 0.39;
  const revealRow = options.revealUpToRow;
  const revealKnot = options.revealUpToKnot;
  const revealZigZag = options.revealZigZag;

  const hoverCell =
    options.hoverCell ??
    (options.hoverState?.kind === 'cell'
      ? { row: options.hoverState.row, col: options.hoverState.col }
      : null);
  const hoverRow = hoverCell?.row ?? -1;
  const hoverCol = hoverCell?.col ?? -1;
  const hoveredWarpCol =
    options.hoveredWarpCol ??
    (options.hoverState?.kind === 'warp' ? options.hoverState.col : null);

  const leftRowNumX = metrics.gridLeft - 54 - maxLeftSlot * 30;
  const rightRowNumX = metrics.gridLeft + metrics.gridW + 54 + maxRightSlot * 30;
  const guideStroke = effectiveDark
    ? 'rgba(246, 235, 203, 0.14)'
    : 'rgba(77, 42, 0, 0.16)';
  const weftCasing = effectiveDark
    ? 'rgba(246, 235, 203, 0.44)'
    : 'rgba(58, 36, 16, 0.34)';
  const warpFill = effectiveDark ? '#1E1A16' : '#EFE6CC';
  const warpStroke = effectiveDark ? 'rgba(246, 235, 203, 0.52)' : '#4D2A00';
  const knotBorder = effectiveDark ? 'rgba(246, 235, 203, 0.4)' : tokens.knotOutline;

  // 1. Subtle dashed horizontal row guide lines + outer left & right row numbers
  for (let r = 0; r < totalRows; r += 1) {
    const cy = metrics.gridTop + (r + 0.5) * metrics.cellH;
    const isRowHovered = r === hoverRow;

    if (isRowHovered) {
      ctx.save();
      ctx.fillStyle = tokens.accentSoft;
      drawRoundedPillPath(
        ctx,
        metrics.gridLeft - 6,
        metrics.gridTop + r * metrics.cellH + 1,
        metrics.gridW + 12,
        metrics.cellH - 2,
        metrics.cellH * 0.42,
      );
      ctx.fill();
      ctx.restore();
    }

    if (options.showGrid) {
      ctx.save();
      ctx.strokeStyle = isRowHovered ? tokens.accent : guideStroke;
      ctx.globalAlpha = isRowHovered ? 0.45 : 1;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(leftRowNumX + 8, cy);
      ctx.lineTo(rightRowNumX - 8, cy);
      ctx.stroke();
      ctx.restore();
    }

    if (showRowNumbers) {
      ctx.save();
      ctx.font = `600 10.5px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isRowHovered ? tokens.accent : tokens.muted;

      const label = String(r + 1);
      ctx.textAlign = 'right';
      ctx.fillText(label, leftRowNumX, cy);

      ctx.textAlign = 'left';
      ctx.fillText(label, rightRowNumX, cy);
      ctx.restore();
    }
  }

  // 2. Vertical base warp strings with narrow rounded-top hairpin loops + subtle column numbers
  const loopW = metrics.cellW * 0.24;
  const halfLoop = loopW * 0.5;
  const loopTop = metrics.gridTop - metrics.cellH * 0.62;
  const loopBot = metrics.gridTop + metrics.gridH + metrics.cellH * 0.26;

  for (let c = 0; c < cols; c += 1) {
    const cx = metrics.gridLeft + (c + 0.5) * metrics.cellW;
    const isWarpHovered = hoveredWarpCol === c;

    if (isWarpHovered) {
      ctx.save();
      ctx.fillStyle = tokens.petrolSoft;
      ctx.fillRect(
        metrics.gridLeft + c * metrics.cellW + metrics.cellW * 0.14,
        loopTop - 4,
        metrics.cellW * 0.72,
        loopBot - loopTop + 8,
      );
      ctx.restore();
    }

    if (showRowNumbers) {
      ctx.save();
      ctx.font = `600 10px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isWarpHovered || c === hoverCol ? tokens.accent : tokens.muted;
      ctx.fillText(String(c + 1), cx, metrics.gridTop - metrics.cellH * 0.9);
      ctx.restore();
    }

    ctx.save();
    if (isWarpHovered) {
      ctx.beginPath();
      ctx.moveTo(cx - halfLoop, loopBot);
      ctx.lineTo(cx - halfLoop, loopTop + halfLoop);
      ctx.arc(cx, loopTop + halfLoop, halfLoop, Math.PI, 0, false);
      ctx.lineTo(cx + halfLoop, loopBot);
      ctx.strokeStyle = tokens.haloColor;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(cx - halfLoop, loopBot);
    ctx.lineTo(cx - halfLoop, loopTop + halfLoop);
    ctx.arc(cx, loopTop + halfLoop, halfLoop, Math.PI, 0, false);
    ctx.lineTo(cx + halfLoop, loopBot);
    ctx.fillStyle = warpFill;
    ctx.fill();

    ctx.strokeStyle = isWarpHovered ? tokens.accent : warpStroke;
    ctx.lineWidth = isWarpHovered ? 1.9 : 1.25;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  // 3. Continuous weft threads (base A first, motif B/C/D... next, hovered thread sorted ON TOP)
  const getWeftWeight = (colorId: string): number => {
    if (options.weftWeights?.has(colorId)) {
      const val = Number(options.weftWeights.get(colorId));
      return Number.isFinite(val) ? Math.max(0, Math.min(1, val)) : 0;
    }
    if (options.hoverState?.kind === 'weft' && options.hoverState.colorId === colorId) return 1;
    if (options.hoverState?.kind === 'cell' && options.hoverState.colorId === colorId) return 0.85;
    return 0;
  };

  interface WeftDrawEntry {
    thread: AlphaWeftThread;
    weight: number;
    pts: PolyPoint[];
    tab: AlphaWeftTabGeometry;
    index: number;
  }

  const threadEntries: WeftDrawEntry[] = [];
  for (let i = 0; i < activeComputation.weftThreads.length; i += 1) {
    const thread = activeComputation.weftThreads[i];
    const tab = getAlphaWeftTabGeometry(metrics, thread);
    const weight = getWeftWeight(thread.colorId);

    if (thread.isBase) {
      const pts: PolyPoint[] = [];
      for (let r = 0; r < totalRows; r += 1) {
        const isEven = r % 2 === 0;
        let firstCol = -1;
        let lastCol = -1;
        for (let step = 0; step < cols; step += 1) {
          const c = isEven ? step : cols - 1 - step;
          if (!isAlphaCellRevealed(r, c, revealRow, revealKnot, revealZigZag)) continue;
          if (firstCol === -1) firstCol = c;
          lastCol = c;
        }
        if (firstCol === -1) break;
        const ry = metrics.gridTop + (r + 0.5) * metrics.cellH;
        if (r === 0) {
          pts.push({ x: tab.innerX, y: tab.innerY });
        }
        pts.push({ x: metrics.gridLeft + (firstCol + 0.5) * metrics.cellW, y: ry });
        if (lastCol !== firstCol) {
          pts.push({ x: metrics.gridLeft + (lastCol + 0.5) * metrics.cellW, y: ry });
        }
      }
      if (pts.length === 0) continue;
      threadEntries.push({ thread, weight, pts, tab, index: i });
    } else {
      const revealedWaypoints = thread.waypoints.filter((wp) =>
        isAlphaCellRevealed(wp.row, wp.col, revealRow, revealKnot, revealZigZag),
      );
      if (revealedWaypoints.length === 0) continue;
      const pts: PolyPoint[] = [
        { x: tab.innerX, y: tab.innerY },
        ...revealedWaypoints.map((wp) => ({
          x: metrics.gridLeft + (wp.col + 0.5) * metrics.cellW,
          y: metrics.gridTop + (wp.row + 0.5) * metrics.cellH,
        })),
      ];
      threadEntries.push({ thread, weight, pts, tab, index: i });
    }
  }

  const maxActiveWeight = threadEntries.reduce((m, e) => Math.max(m, e.weight), 0);
  const weightByColor = new Map<string, number>();
  threadEntries.forEach((e) => weightByColor.set(e.thread.colorId, e.weight));

  const sortedEntries = threadEntries.slice().sort((a, b) => {
    const aHot = a.weight > 0.01 ? 1 : 0;
    const bHot = b.weight > 0.01 ? 1 : 0;
    if (aHot !== bHot) return aHot - bHot;
    if (aHot === 1 && a.weight !== b.weight) return a.weight - b.weight;
    if (a.thread.isBase !== b.thread.isBase) return a.thread.isBase ? -1 : 1;
    return a.index - b.index;
  });

  const drawWeftEntry = (entry: WeftDrawEntry) => {
    const { thread, weight, pts, tab } = entry;
    const isDimmed = maxActiveWeight > 0.08 && weight <= 0.01;
    const strandW = thread.isBase
      ? knotR * 0.54 * (1 + 0.48 * weight)
      : knotR * 0.4 * (1 + 0.55 * weight);
    const cornerR = Math.min(metrics.cellW, metrics.cellH) * (thread.isBase ? 0.24 : 0.16);
    const casingExtra = thread.isBase ? (weight > 0.01 ? 2.4 : 1.8) : 2.0;

    ctx.save();
    if (isDimmed) {
      ctx.globalAlpha = 1 - 0.35 * maxActiveWeight;
    }

    if (pts.length >= 2) {
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      if (weight > 0.01) {
        ctx.save();
        ctx.strokeStyle = tokens.haloColor;
        ctx.globalAlpha = Math.min(0.9, 0.26 + 0.62 * weight);
        ctx.lineWidth = strandW + 5 + 4 * weight;
        strokeSmoothPolyline(ctx, pts, cornerR);
        ctx.restore();
      }

      ctx.strokeStyle = weftCasing;
      ctx.lineWidth = strandW + casingExtra;
      strokeSmoothPolyline(ctx, pts, cornerR);

      ctx.strokeStyle = thread.hex;
      ctx.lineWidth = strandW;
      strokeSmoothPolyline(ctx, pts, cornerR);
    }

    // Side rounded pill tab
    const pillScale = 1 + 0.16 * weight;
    ctx.save();
    ctx.translate(tab.cx, tab.cy);
    ctx.scale(pillScale, pillScale);

    if (weight > 0.01) {
      drawRoundedPillPath(ctx, -tab.w * 0.5 - 2.5, -tab.h * 0.5 - 2.5, tab.w + 5, tab.h + 5, (tab.h + 5) * 0.5);
      ctx.fillStyle = tokens.haloColor;
      ctx.globalAlpha = Math.min(0.85, 0.28 + 0.58 * weight);
      ctx.fill();
      ctx.globalAlpha = isDimmed ? 1 - 0.35 * maxActiveWeight : 1;
    }

    drawRoundedPillPath(ctx, -tab.w * 0.5, -tab.h * 0.5, tab.w, tab.h, tab.h * 0.5);
    ctx.fillStyle = thread.hex;
    ctx.fill();
    ctx.strokeStyle =
      weight > 0.05
        ? tokens.accent
        : effectiveDark
          ? 'rgba(246, 235, 203, 0.52)'
          : tokens.knotOutline;
    ctx.lineWidth = weight > 0.05 ? 1.65 : 0.95;
    ctx.stroke();

    const pillLabel = labelMap.get(thread.colorId) ?? thread.label;
    ctx.fillStyle = getContrastArrowColor(thread.hex);
    ctx.font = `700 ${thread.isBase ? 9.5 : 9}px "Space Grotesk", "IBM Plex Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillLabel, 0, 0.5);
    ctx.restore();

    ctx.restore();
  };

  for (let i = 0; i < sortedEntries.length; i += 1) {
    drawWeftEntry(sortedEntries[i]);
  }

  // 4. Circular knots + centered vector horizontal arrows
  for (let r = 0; r < totalRows; r += 1) {
    const rowCells = activeComputation.cells[r];
    if (!rowCells) continue;
    const direction: 'R' | 'L' = r % 2 === 0 ? 'R' : 'L';
    const cy = metrics.gridTop + (r + 0.5) * metrics.cellH;

    for (let c = 0; c < cols; c += 1) {
      const cell = rowCells[c];
      if (!cell) continue;
      const cx = metrics.gridLeft + (c + 0.5) * metrics.cellW;

      if (!isAlphaCellRevealed(r, c, revealRow, revealKnot, revealZigZag)) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, knotR * 0.84, 0, Math.PI * 2);
        ctx.fillStyle = tokens.bgSubtle;
        ctx.globalAlpha = 0.36;
        ctx.fill();
        ctx.globalAlpha = 0.72;
        ctx.strokeStyle = guideStroke;
        ctx.lineWidth = 1;
        ctx.setLineDash([2.5, 2.5]);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      const knotKey = `${r}:${c}`;
      let knotPop = 0;
      if (options.knotScales?.has(knotKey)) {
        const mapped = Number(options.knotScales.get(knotKey));
        knotPop = Number.isFinite(mapped) ? Math.max(0, Math.min(1, mapped)) : 0;
      } else if (hoverRow === r && hoverCol === c) {
        knotPop = 1;
      }

      const scale = 1 + 0.15 * knotPop;
      const drawR = knotR * scale;
      const colorWeight = weightByColor.get(cell.colorId) ?? 0;
      const knotAlpha =
        maxActiveWeight > 0.15 && colorWeight <= 0.05 && hoveredWarpCol !== c
          ? 1 - 0.24 * maxActiveWeight
          : 1;

      ctx.save();
      ctx.globalAlpha = knotAlpha;

      // Hover ring glow on popped knot or traced weft color
      if (knotPop > 0.01) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, drawR + 3 + 2 * knotPop, 0, Math.PI * 2);
        ctx.strokeStyle = tokens.knotRing;
        ctx.globalAlpha = Math.min(0.95, 0.28 + 0.68 * knotPop);
        ctx.lineWidth = 2.1;
        ctx.stroke();
        ctx.restore();
      } else if (colorWeight > 0.15) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, drawR + 2.2, 0, Math.PI * 2);
        ctx.strokeStyle = tokens.haloColor;
        ctx.globalAlpha = Math.min(0.75, 0.2 + 0.55 * colorWeight);
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }

      if (options.realistic) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, drawR, 0, Math.PI * 2);
        ctx.clip();
        drawRealisticAlphaKnot(ctx, {
          x: cx - drawR,
          y: cy - drawR,
          width: drawR * 2,
          height: drawR * 2,
          hex: cell.hex,
          direction,
          seed: r * 41 + c * 13 + 3,
          showTexture: true,
        });
        ctx.restore();

        ctx.beginPath();
        ctx.arc(cx, cy, drawR, 0, Math.PI * 2);
        ctx.strokeStyle =
          knotPop > 0.05
            ? tokens.accent
            : colorWeight > 0.15
              ? tokens.haloColor
              : knotBorder;
        ctx.lineWidth = knotPop > 0.05 || colorWeight > 0.15 ? 1.9 : 1.15;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(cx, cy + 1.2, drawR, 0, Math.PI * 2);
        ctx.fillStyle = tokens.shadow;
        ctx.globalAlpha = knotAlpha * 0.3;
        ctx.fill();
        ctx.globalAlpha = knotAlpha;

        ctx.beginPath();
        ctx.arc(cx, cy, drawR, 0, Math.PI * 2);
        ctx.fillStyle = cell.hex;
        ctx.fill();
        ctx.strokeStyle =
          knotPop > 0.05
            ? tokens.accent
            : colorWeight > 0.15
              ? tokens.haloColor
              : knotBorder;
        ctx.lineWidth = knotPop > 0.05 || colorWeight > 0.15 ? 1.9 : 1.15;
        ctx.stroke();
      }

      const ink = getContrastArrowColor(cell.hex);
      if (options.showArrows) {
        drawAlphaHorizontalArrow(ctx, cx, cy, drawR, direction, ink);
      } else if (options.showLegendLetters && metrics.cellW >= 18 && metrics.cellH >= 18) {
        const letter = labelMap.get(cell.colorId) ?? '';
        if (letter) {
          ctx.fillStyle = ink;
          ctx.font = `700 ${Math.max(8, Math.min(11.5, drawR * 0.92))}px "Space Grotesk", system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(letter, cx, cy + 0.5);
        }
      }

      ctx.restore();
    }
  }

  // 5. Mirror guide lines crisp on top when enabled
  if (options.mirrorH) {
    const midX = metrics.gridLeft + metrics.gridW * 0.5;
    ctx.save();
    ctx.strokeStyle = tokens.accent;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(midX, metrics.gridTop - 10);
    ctx.lineTo(midX, metrics.gridTop + metrics.gridH + 10);
    ctx.stroke();
    ctx.restore();
  }

  if (options.mirrorV) {
    const midY = metrics.gridTop + metrics.gridH * 0.5;
    ctx.save();
    ctx.strokeStyle = tokens.petrol;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(metrics.gridLeft - 10, midY);
    ctx.lineTo(metrics.gridLeft + metrics.gridW + 10, midY);
    ctx.stroke();
    ctx.restore();
  }

  const repeatInterval = options.repeatBoundaryInterval ?? 0;
  if (repeatInterval > 0 && totalRows > repeatInterval) {
    for (let r = repeatInterval; r < totalRows; r += repeatInterval) {
      const seamY = metrics.gridTop + r * metrics.cellH;
      drawRepeatBoundaryLine(
        ctx,
        metrics.gridLeft - 12,
        metrics.gridLeft + metrics.gridW + 12,
        seamY,
        Math.floor(r / repeatInterval) + 1,
        tokens,
      );
    }
  }

  ctx.restore();
  return metrics;
}

export function hitTestAlphaDiagram(
  metrics: AlphaLayoutMetrics,
  computation: AlphaComputation,
  px: number,
  py: number,
): AlphaDiagramHitResult {
  // 1. Check side A/B/C... weft pill tabs
  const tabPad = 3;
  for (let i = 0; i < computation.weftThreads.length; i += 1) {
    const thread = computation.weftThreads[i];
    if (thread.entryRow >= metrics.rows) continue;
    const tab = getAlphaWeftTabGeometry(metrics, thread);
    if (
      px >= tab.x - tabPad &&
      px <= tab.x + tab.w + tabPad &&
      py >= tab.y - tabPad &&
      py <= tab.y + tab.h + tabPad
    ) {
      return { kind: 'weft-tab', colorId: thread.colorId };
    }
  }

  // 2. Check top warp hairpin loop caps (including column ruler label zone)
  const loopTop = metrics.gridTop - metrics.cellH * 1.15;
  const loopBot = metrics.gridTop + 2;
  if (py >= loopTop && py <= loopBot) {
    const halfHit = Math.max(metrics.cellW * 0.24 * 0.95, metrics.cellW * 0.42);
    for (let c = 0; c < metrics.cols; c += 1) {
      const cx = metrics.gridLeft + (c + 0.5) * metrics.cellW;
      if (Math.abs(px - cx) <= halfHit) {
        return { kind: 'warp', col: c };
      }
    }
  }

  // 3. Check grid cell boxes
  const rx = px - metrics.gridLeft;
  const ry = py - metrics.gridTop;
  if (rx >= 0 && ry >= 0 && rx < metrics.gridW && ry < metrics.gridH) {
    const col = Math.floor(rx / metrics.cellW);
    const row = Math.floor(ry / metrics.cellH);
    if (row >= 0 && row < metrics.rows && col >= 0 && col < metrics.cols) {
      const srcRow = computation.cells[row % Math.max(1, computation.rows)];
      const colorId = srcRow?.[col]?.colorId ?? computation.baseColorId;
      return { kind: 'cell', row, col, colorId };
    }
  }

  return null;
}

export function hitTestAlphaGrid(
  metrics: AlphaLayoutMetrics,
  px: number,
  py: number,
): AlphaHitResult {
  const rx = px - metrics.gridLeft;
  const ry = py - metrics.gridTop;
  if (rx < 0 || ry < 0 || rx >= metrics.gridW || ry >= metrics.gridH) {
    return null;
  }
  const col = Math.floor(rx / metrics.cellW);
  const row = Math.floor(ry / metrics.cellH);
  if (row < 0 || row >= metrics.rows || col < 0 || col >= metrics.cols) {
    return null;
  }
  return { kind: 'cell', row, col };
}

/* ============================================================================
   Realistic Woven Bracelet Preview
   ============================================================================ */

export function renderRealisticBracelet(
  ctx: CanvasRenderingContext2D,
  project: BraceletProject,
  options: RenderRealisticBraceletAnimatedOptions,
): void {
  const width = options.width ?? (ctx.canvas.clientWidth || ctx.canvas.width || 640);
  const height = options.height ?? (ctx.canvas.clientHeight || ctx.canvas.height || 480);
  const orientation = options.orientation ?? 'vertical';
  const showTassels = options.showTassels !== false;
  const showShadow = options.showShadow !== false;
  const showBackdrop = options.showBackdrop !== false;
  const repeatCount = Math.max(1, Math.min(12, Math.floor(options.repeatCount ?? 3)));
  const revealProgress = Math.max(0, Math.min(1, options.revealProgress ?? 1));
  const tiltAngle = options.tiltAngle ?? 0;
  const scrollOffsetY = options.scrollOffsetY ?? 0;
  const isDark = options.theme === 'dark';

  ctx.save();

  if (showBackdrop) {
    const bgGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.42,
      Math.min(width, height) * 0.08,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72,
    );
    if (isDark) {
      bgGrad.addColorStop(0, '#2B2520');
      bgGrad.addColorStop(0.58, '#1B1815');
      bgGrad.addColorStop(1, '#141210');
    } else {
      bgGrad.addColorStop(0, '#FDFBF4');
      bgGrad.addColorStop(0.62, '#F4ECDA');
      bgGrad.addColorStop(1, '#E6D8B8');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.clearRect(0, 0, width, height);
  }

  ctx.translate(width * 0.5, height * 0.5);
  if (tiltAngle !== 0) ctx.rotate(tiltAngle);
  if (orientation === 'horizontal') ctx.rotate(-Math.PI * 0.5);

  const availW = orientation === 'horizontal' ? height * 0.86 : width * 0.86;
  const availH = orientation === 'horizontal' ? width * 0.88 : height * 0.86;
  const tasselReserve = showTassels ? Math.min(58, availH * 0.14) : 14;
  const bandAvailH = Math.max(80, availH - tasselReserve * 2);

  if (project.patternType === 'alpha' && project.alpha) {
    const comp = computeAlphaPattern(project.alpha, project.palette);
    const totalRows = Math.max(1, comp.rows * repeatCount);
    const cols = Math.max(1, comp.cols);
    const cellW = Math.min(28, availW / (cols + 1.2), (bandAvailH / totalRows) * 1.18);
    const cellH = Math.min(22, bandAvailH / totalRows, cellW * 0.86);
    const bandW = cols * cellW;
    const bandH = totalRows * cellH;
    const startX = -bandW * 0.5;
    const startY = -bandH * 0.5;

    const paletteById = new Map<string, string>();
    project.palette.forEach((s) => paletteById.set(s.id, s.hex));
    const baseHex = paletteById.get(comp.baseColorId) ?? '#F6EBCB';

    // Shadow
    if (showShadow) {
      ctx.save();
      ctx.shadowColor = isDark ? 'rgba(10, 8, 6, 0.72)' : 'rgba(54, 34, 14, 0.28)';
      ctx.shadowBlur = 28;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 14;
      ctx.fillStyle = baseHex;
      ctx.fillRect(startX + 1, startY + 2, bandW - 2, bandH - 4);
      ctx.restore();
    }

    // Top/bottom warp tassels
    if (showTassels) {
      for (let c = 0; c < cols; c += 1) {
        const tx = startX + (c + 0.5) * cellW;
        const sway = Math.sin(c * 1.7) * 3;
        ctx.save();
        ctx.strokeStyle = baseHex;
        ctx.lineWidth = Math.max(2, cellW * 0.24);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tx, startY + 2);
        ctx.quadraticCurveTo(tx * 0.7, startY - tasselReserve * 0.55, tx * 0.28, startY - tasselReserve);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(tx, startY + bandH - 2);
        ctx.quadraticCurveTo(tx + sway, startY + bandH + tasselReserve * 0.55, tx * 1.04 + sway, startY + bandH + tasselReserve);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Clip band if scrolling
    ctx.save();
    ctx.beginPath();
    ctx.rect(startX - 4, startY - 2, bandW + 8, bandH + 4);
    ctx.clip();

    const maxVisibleRow = Math.floor(totalRows * revealProgress);
    const wrappedOffset = scrollOffsetY % (comp.rows * cellH || 1);

    for (let r = -1; r <= maxVisibleRow + 1; r += 1) {
      const y = startY + r * cellH + wrappedOffset - (scrollOffsetY !== 0 ? comp.rows * cellH * 0.5 : 0);
      if (y + cellH < startY - 4 || y > startY + bandH + 4) continue;
      const srcR = ((r % comp.rows) + comp.rows) % comp.rows;
      const rowCells = comp.cells[srcR];
      if (!rowCells) continue;

      for (let c = 0; c < cols; c += 1) {
        const cell = rowCells[c];
        drawRealisticAlphaKnot(ctx, {
          x: startX + c * cellW,
          y,
          width: cellW,
          height: cellH,
          hex: cell.hex,
          direction: r % 2 === 0 ? 'R' : 'L',
          seed: srcR * 37 + c * 19 + 5,
          showTexture: true,
        });
      }
    }

    ctx.restore();

    // Subtle fabric edge highlight rim
    ctx.save();
    ctx.strokeStyle = isDark ? 'rgba(246, 235, 203, 0.14)' : 'rgba(77, 42, 0, 0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(startX, startY, bandW, bandH);
    ctx.restore();
  } else if (project.normal) {
    const comp = expandNormalComputation(
      computeNormalPattern(project.normal, project.palette),
      project.palette,
      repeatCount,
    );
    const cols = Math.max(2, comp.stringCount);
    const totalRows = Math.max(1, comp.rows);
    const maxKnotsAcross = cols * 0.5;
    const cellW = Math.min(26, availW / (maxKnotsAcross * 1.15 + 0.8), (bandAvailH / totalRows) * 2.25);
    const cellH = Math.min(13, bandAvailH / totalRows, cellW * 0.58);
    const bandW = cols * (cellW * 0.54) + cellW * 0.25;
    const bandH = totalRows * cellH + cellH * 0.8;
    const startX = -bandW * 0.5;
    const startY = -bandH * 0.5;

    // Backing shadow capsule
    if (showShadow) {
      ctx.save();
      ctx.shadowColor = isDark ? 'rgba(10, 8, 6, 0.72)' : 'rgba(54, 34, 14, 0.28)';
      ctx.shadowBlur = 30;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 14;
      ctx.fillStyle = isDark ? '#201C18' : '#E8DEC3';
      ctx.fillRect(startX + 4, startY + 2, bandW - 8, bandH - 4);
      ctx.restore();
    }

    // Tassel fringe strands with exact start/end strand colors!
    if (showTassels) {
      const paletteById = new Map<string, string>();
      project.palette.forEach((s) => paletteById.set(s.id, s.hex));
      for (let i = 0; i < cols; i += 1) {
        const startHex = paletteById.get(comp.initialStrings[i]) ?? '#F2A900';
        const endHex = paletteById.get(comp.finalStrings[i]) ?? startHex;
        const frac = cols === 1 ? 0.5 : i / (cols - 1);
        const sx = startX + 8 + frac * (bandW - 16);
        const sway = Math.sin(i * 1.9 + 0.5) * 4;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(2.2, cellW * 0.16);

        // Top braided taper
        ctx.strokeStyle = startHex;
        ctx.beginPath();
        ctx.moveTo(sx, startY + 4);
        ctx.quadraticCurveTo(sx * 0.65, startY - tasselReserve * 0.52, sx * 0.2, startY - tasselReserve);
        ctx.stroke();

        // Bottom tassel fringe
        ctx.strokeStyle = endHex;
        ctx.beginPath();
        ctx.moveTo(sx, startY + bandH - 4);
        ctx.quadraticCurveTo(sx + sway * 0.5, startY + bandH + tasselReserve * 0.5, sx * 1.08 + sway, startY + bandH + tasselReserve);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Core dark fabric backing so no gaps peek through between tilted knots
    ctx.save();
    ctx.fillStyle = isDark ? '#1A1612' : '#4D3822';
    ctx.fillRect(startX + 4, startY + 2, bandW - 8, bandH - 4);

    // Clip to band for smooth scroll offset
    ctx.beginPath();
    ctx.rect(startX - 4, startY - 2, bandW + 8, bandH + 4);
    ctx.clip();

    const maxVisibleRow = Math.floor(totalRows * revealProgress);
    const repeatSpanPx = Math.max(1, project.normal.rows) * cellH;
    const wrappedOffset = scrollOffsetY !== 0 ? (scrollOffsetY % repeatSpanPx) : 0;

    for (let r = -2; r <= maxVisibleRow + 2; r += 1) {
      const y = startY + cellH * 0.55 + r * cellH + wrappedOffset - (scrollOffsetY !== 0 ? repeatSpanPx * 0.5 : 0);
      if (y + cellH * 2 < startY || y - cellH * 2 > startY + bandH) continue;

      const srcR = ((r % totalRows) + totalRows) % totalRows;
      const rowKnots = comp.knots[srcR];
      if (!rowKnots) continue;

      const spacingX = (bandW - 14) / Math.max(1, cols - 1);
      for (let i = 0; i < rowKnots.length; i += 1) {
        const knot = rowKnots[i];
        const centerCol = (knot.leftCol + knot.rightCol) * 0.5;
        const x = startX + 7 + centerCol * spacingX;

        drawRealisticNormalKnot(ctx, {
          x,
          y,
          rx: spacingX * 0.86,
          ry: cellH * 0.72,
          hex: knot.winnerHex,
          knotType: knot.knotType,
          seed: srcR * 67 + i * 29 + 11,
          showTexture: true,
        });
      }
    }

    // Subtle cylindrical lighting sheen across strap width
    const cylGrad = ctx.createLinearGradient(startX, 0, startX + bandW, 0);
    cylGrad.addColorStop(0, 'rgba(18, 13, 8, 0.28)');
    cylGrad.addColorStop(0.22, 'rgba(253, 251, 244, 0.08)');
    cylGrad.addColorStop(0.5, 'rgba(253, 251, 244, 0.14)');
    cylGrad.addColorStop(0.8, 'rgba(18, 13, 8, 0.05)');
    cylGrad.addColorStop(1, 'rgba(18, 13, 8, 0.32)');
    ctx.fillStyle = cylGrad;
    ctx.fillRect(startX, startY, bandW, bandH);

    ctx.restore();
  }

  ctx.restore();
}

/* ============================================================================
   Dexie Library Card Thumbnail Generator
   ============================================================================ */

export function generateThumbnailDataUrl(
  project: BraceletProject,
  size = 320,
): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = Math.round(size * 0.72);
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const w = canvas.width;
  const h = canvas.height;

  // Warm anthracite studio card backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#221E1A');
  bg.addColorStop(0.55, '#181512');
  bg.addColorStop(1, '#12100E');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle ambient amber/petrol glow orbs
  const amberGlow = ctx.createRadialGradient(w * 0.22, h * 0.25, 4, w * 0.22, h * 0.25, w * 0.5);
  amberGlow.addColorStop(0, 'rgba(242, 169, 0, 0.18)');
  amberGlow.addColorStop(1, 'rgba(242, 169, 0, 0)');
  ctx.fillStyle = amberGlow;
  ctx.fillRect(0, 0, w, h);

  const petrolGlow = ctx.createRadialGradient(w * 0.82, h * 0.82, 4, w * 0.82, h * 0.82, w * 0.52);
  petrolGlow.addColorStop(0, 'rgba(31, 94, 107, 0.24)');
  petrolGlow.addColorStop(1, 'rgba(31, 94, 107, 0)');
  ctx.fillStyle = petrolGlow;
  ctx.fillRect(0, 0, w, h);

  // Tilted realistic bracelet strip in the center
  renderRealisticBracelet(ctx, project, {
    theme: 'dark',
    repeatCount: project.patternType === 'normal' ? 3 : 2,
    orientation: 'vertical',
    showTassels: true,
    showShadow: true,
    showBackdrop: false,
    tiltAngle: -0.28,
    width: w,
    height: h,
  });

  // Subtle inner card edge highlight
  ctx.strokeStyle = 'rgba(246, 235, 203, 0.08)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);

  return canvas.toDataURL('image/png');
}
