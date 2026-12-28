import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from 'react';
import { Maximize2, Minus, Plus, X } from 'lucide-react';
import { useProjectStore } from '../../store/useProjectStore';
import { computeAlphaPattern } from '../../core/alphaEngine';
import {
  analyzeNormalLoop,
  computeNormalPattern,
  expandNormalPattern,
} from '../../core/normalEngine';
import {
  expandAlphaComputation,
  getAlphaLayoutMetrics,
  getNormalLayoutMetrics,
  hitTestAlphaDiagram,
  hitTestAlphaGrid,
  hitTestNormalDiagram,
  hitTestNormalSegment,
  renderAlphaGrid,
  renderNormalDiagram,
  type RenderNormalDiagramAnimatedOptions,
} from '../../core/canvasRenderer';
import { getContrastArrowColor, hexToRgb } from '../../core/yarnShader';
import type { TilePaintAnimation } from '../../core/contracts';
import type {
  AlphaComputation,
  AlphaHoverState,
  ColorSwatch,
  NormalComputation,
  NormalHoverState,
  NormalLayoutMetrics,
} from '../../types/bracelet';
import { getSwatchLetter } from '../../data/palettes';

export interface StudioCanvasHandle {
  fitView: () => void;
}

interface StudioCanvasProps {
  externalHoverStringRef: MutableRefObject<number | null>;
  wakeLoopRef: MutableRefObject<(() => void) | null>;
}

interface CameraState {
  scale: number;
  tx: number;
  ty: number;
}

interface StringPopoverState {
  stringIndex: number;
  screenX: number;
  screenY: number;
}

const MIN_ZOOM = 0.35;
const MAX_ZOOM = 3.5;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function findOriginAtEndCol(computation: NormalComputation, col: number): number {
  for (const sp of computation.stringPaths) {
    const last = sp.points[sp.points.length - 1];
    if (last && last.col === col) return sp.stringIndex;
  }
  return clamp(col, 0, Math.max(0, computation.stringCount - 1));
}

function getSwatchInfo(
  palette: ColorSwatch[],
  colorId: string,
): { label: string; name: string } {
  const idx = palette.findIndex((sw) => sw.id === colorId);
  if (idx === -1) return { label: '?', name: colorId };
  const sw = palette[idx];
  return {
    label: sw.label ?? getSwatchLetter(idx),
    name: sw.name,
  };
}

function alphaHoverEquals(a: AlphaHoverState, b: AlphaHoverState): boolean {
  if (a === b) return true;
  if (a === null || b === null) return false;
  if (a.kind !== b.kind) return false;
  if (a.kind === 'cell' && b.kind === 'cell') {
    return a.row === b.row && a.col === b.col && a.colorId === b.colorId;
  }
  if (a.kind === 'weft' && b.kind === 'weft') {
    return a.colorId === b.colorId;
  }
  if (a.kind === 'warp' && b.kind === 'warp') {
    return a.col === b.col;
  }
  return false;
}

interface NormalPixelMetrics {
  width: number;
  height: number;
  gridLeft: number;
  gridTop: number;
  padRight: number;
  padBottom: number;
  diag: number;
  halfDiag: number;
  stringCount: number;
  rows: number;
  gridW: number;
  gridH: number;
}

type NormalPixelHitResult =
  | { kind: 'cell'; row: number; idx: number; x: number; y: number }
  | { kind: 'start-string'; col: number; x: number; y: number }
  | null;

function getNormalPixelMetrics(stringCount: number, rows: number): NormalPixelMetrics {
  const safeStrings = Math.max(2, stringCount);
  const safeRows = Math.max(1, rows);
  const diag = 44;
  const halfDiag = diag * 0.5;
  const gridLeft = 52;
  const gridTop = 50;
  const padRight = 52;
  const padBottom = 30;
  const evenCount = Math.floor(safeStrings / 2);
  const oddCount = Math.floor((safeStrings - 1) / 2);
  const evenW = evenCount > 0 ? evenCount * diag : 0;
  const oddW = oddCount > 0 ? (oddCount + 0.5) * diag : 0;
  const gridW = Math.max(diag, evenW, oddW);
  const gridH = (safeRows + 1) * halfDiag;
  return {
    width: gridLeft + gridW + padRight,
    height: gridTop + gridH + padBottom,
    gridLeft,
    gridTop,
    padRight,
    padBottom,
    diag,
    halfDiag,
    stringCount: safeStrings,
    rows: safeRows,
    gridW,
    gridH,
  };
}

function getNormalDiamondCenter(
  metrics: NormalPixelMetrics,
  row: number,
  idx: number,
): { cx: number; cy: number } {
  const isOdd = row % 2 === 1;
  return {
    cx: metrics.gridLeft + (isOdd ? (idx + 0.5) * metrics.diag : idx * metrics.diag) + metrics.halfDiag,
    cy: metrics.gridTop + row * metrics.halfDiag + metrics.halfDiag,
  };
}

function getNormalPixelStringPos(
  metrics: NormalPixelMetrics,
  col: number,
): { x: number; y: number } {
  return {
    x: metrics.gridLeft + col * metrics.halfDiag + metrics.halfDiag * 0.5,
    y: metrics.gridTop - 22,
  };
}

function hitTestNormalPixelGrid(
  metrics: NormalPixelMetrics,
  px: number,
  py: number,
): NormalPixelHitResult {
  // Check top string dots first
  if (py >= metrics.gridTop - 38 && py <= metrics.gridTop - 4) {
    for (let col = 0; col < metrics.stringCount; col += 1) {
      const sp = getNormalPixelStringPos(metrics, col);
      const dx = px - sp.x;
      const dy = py - sp.y;
      if (dx * dx + dy * dy <= 12 * 12) {
        return { kind: 'start-string', col, x: sp.x, y: sp.y };
      }
    }
  }

  // Exact Manhattan diamond hit-test: |px - cx| + |py - cy| <= R
  const R = metrics.halfDiag;
  let bestHit: NormalPixelHitResult = null;
  let bestDist = R + 0.01;

  for (let r = 0; r < metrics.rows; r += 1) {
    const count =
      r % 2 === 0
        ? Math.floor(metrics.stringCount / 2)
        : Math.floor((metrics.stringCount - 1) / 2);
    for (let idx = 0; idx < count; idx += 1) {
      const { cx, cy } = getNormalDiamondCenter(metrics, r, idx);
      const dist = Math.abs(px - cx) + Math.abs(py - cy);
      if (dist <= R && dist < bestDist) {
        bestDist = dist;
        bestHit = { kind: 'cell', row: r, idx, x: cx, y: cy };
      }
    }
  }
  return bestHit;
}

interface PaintPulseRecord {
  startedAt: number;
  delayMs: number;
  fromHex: string;
  toHex: string;
}

const PAINT_ANIM_DURATION_MS = 380;
const PAINT_COLOR_DURATION_MS = 190;
const PAINT_RIPPLE_DURATION_MS = 340;

function easeOutCubic(t: number): number {
  const c = 1 - Math.max(0, Math.min(1, t));
  return 1 - c * c * c;
}

function lerpHexColor(fromHex: string, toHex: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped <= 0) return fromHex;
  if (clamped >= 1) return toHex;
  const a = hexToRgb(fromHex);
  const b = hexToRgb(toHex);
  const r = Math.round(a.r + (b.r - a.r) * clamped);
  const g = Math.round(a.g + (b.g - a.g) * clamped);
  const bl = Math.round(a.b + (b.b - a.b) * clamped);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}

/**
 * Silky damped spring curve: gentle press-in -> soft bloom pop -> smooth settle.
 */
function evalPaintSpringScale(t: number): number {
  if (t <= 0 || t >= 1) return 1;
  if (t < 0.14) {
    const p = t / 0.14;
    return 1 - 0.075 * Math.sin(p * Math.PI * 0.5);
  }
  if (t < 0.46) {
    const p = (t - 0.14) / 0.32;
    return 0.925 + 0.195 * easeOutCubic(p);
  }
  const p = (t - 0.46) / 0.54;
  return 1.12 - 0.12 * easeOutCubic(p);
}

function evalPaintPulse(pulse: PaintPulseRecord, now: number): TilePaintAnimation | null {
  const elapsed = now - pulse.startedAt - pulse.delayMs;
  if (elapsed < 0) {
    return {
      progress: 0,
      scale: 1,
      displayHex: pulse.fromHex,
      rippleHex: pulse.toHex,
      rippleAlpha: 0,
      rippleScale: 0.92,
    };
  }
  if (elapsed >= PAINT_ANIM_DURATION_MS) return null;

  const progress = elapsed / PAINT_ANIM_DURATION_MS;
  const colorT = easeOutCubic(Math.min(1, elapsed / PAINT_COLOR_DURATION_MS));
  const rippleT = Math.min(1, elapsed / PAINT_RIPPLE_DURATION_MS);
  const rippleEase = easeOutCubic(rippleT);

  return {
    progress,
    scale: evalPaintSpringScale(progress),
    displayHex: lerpHexColor(pulse.fromHex, pulse.toHex, colorT),
    rippleHex: pulse.toHex,
    rippleAlpha: 0.55 * (1 - rippleT) * (1 - rippleT),
    rippleScale: 0.92 + 0.46 * rippleEase,
  };
}

function traceRoundedDiamondPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  cornerR = radius * 0.28,
): void {
  const r = Math.max(0.5, Math.min(cornerR, radius * 0.42));
  const topX = cx;
  const topY = cy - radius;
  const rightX = cx + radius;
  const rightY = cy;
  const botX = cx;
  const botY = cy + radius;
  const leftX = cx - radius;
  const leftY = cy;

  ctx.beginPath();
  ctx.moveTo((topX + leftX) * 0.5, (topY + leftY) * 0.5);
  ctx.arcTo(topX, topY, rightX, rightY, r);
  ctx.arcTo(rightX, rightY, botX, botY, r);
  ctx.arcTo(botX, botY, leftX, leftY, r);
  ctx.arcTo(leftX, leftY, topX, topY, r);
  ctx.closePath();
}

function renderNormalPixelGrid(
  ctx: CanvasRenderingContext2D,
  comp: NormalComputation,
  palette: ColorSwatch[],
  options: {
    theme: 'dark' | 'light';
    showGrid: boolean;
    mirrorH: boolean;
    mirrorV: boolean;
    hoverCell: { row: number; idx: number } | null;
    hoverStringCol: number | null;
    externalHoverString: number | null;
    cellScales: Map<string, number>;
    paintAnimations: Map<string, TilePaintAnimation>;
    activeBrushHex: string | null;
    targetGrid: string[][] | null;
    mismatches: Array<{ row: number; idx: number; expected: string; actual: string }>;
  },
): NormalPixelMetrics {
  const metrics = getNormalPixelMetrics(comp.stringCount, comp.rows);
  const isDark = options.theme === 'dark';
  const R = metrics.halfDiag;
  const inset = 2.6;
  const tileR = Math.max(8, R - inset);
  const cornerR = tileR * 0.28;

  const paletteById = new Map<string, { hex: string; label: string }>();
  palette.forEach((sw, i) => {
    paletteById.set(sw.id, {
      hex: sw.hex,
      label: sw.label ?? getSwatchLetter(i),
    });
  });

  const mismatchMap = new Map<string, { expected: string; actual: string }>();
  for (const mm of options.mismatches) {
    const actualKnot = comp.knots[mm.row]?.[mm.idx];
    if (actualKnot && actualKnot.winnerColorId === mm.actual) {
      mismatchMap.set(`${mm.row}:${mm.idx}`, {
        expected: mm.expected,
        actual: mm.actual,
      });
    }
  }

  const textMuted = isDark ? '#B8AA92' : '#7D5A34';
  const accent = isDark ? '#F2A900' : '#CC6F00';
  const petrol = isDark ? '#5FA8B8' : '#1F5E6B';
  const danger = isDark ? '#D96B4F' : '#B03E26';
  const guideStroke = isDark ? 'rgba(246, 235, 203, 0.08)' : 'rgba(77, 42, 0, 0.09)';

  // Subtle horizontal row guides & outer row numbers aligned to diamond centers
  ctx.save();
  ctx.font = '600 10.5px "JetBrains Mono", ui-monospace, monospace';
  ctx.textBaseline = 'middle';
  for (let r = 0; r < comp.rows; r += 1) {
    const cy = metrics.gridTop + r * R + R;
    const isHoverRow = options.hoverCell?.row === r;
    if (options.showGrid) {
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = isHoverRow ? 'rgba(242, 169, 0, 0.28)' : guideStroke;
      ctx.lineWidth = isHoverRow ? 1.3 : 1;
      ctx.beginPath();
      ctx.moveTo(metrics.gridLeft - 14, cy);
      ctx.lineTo(metrics.gridLeft + metrics.gridW + 14, cy);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = isHoverRow ? accent : textMuted;
    ctx.textAlign = 'right';
    ctx.fillText(String(r + 1), metrics.gridLeft - 20, cy);
    ctx.textAlign = 'left';
    ctx.fillText(String(r + 1), metrics.gridLeft + metrics.gridW + 20, cy);
  }
  ctx.restore();

  // Top starting string color dots (mathematically aligned above diagonal column pairs)
  for (let col = 0; col < comp.stringCount; col += 1) {
    const colorId = comp.initialStrings[col];
    const sw = paletteById.get(colorId);
    const hex = sw?.hex ?? '#F2A900';
    const label = sw?.label ?? '?';
    const sp = getNormalPixelStringPos(metrics, col);
    const isHighlighted =
      options.hoverStringCol === col || options.externalHoverString === col;
    const dotR = isHighlighted ? 10.5 : 8.5;

    ctx.save();
    // Subtle vertical tick down to row 0 diamond edge
    ctx.strokeStyle = isHighlighted ? petrol : isDark ? 'rgba(246, 235, 203, 0.14)' : 'rgba(77, 42, 0, 0.15)';
    ctx.lineWidth = isHighlighted ? 1.8 : 1;
    ctx.beginPath();
    ctx.moveTo(sp.x, sp.y + dotR);
    ctx.lineTo(sp.x, metrics.gridTop + R * 0.52);
    ctx.stroke();

    if (isHighlighted) {
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, dotR + 3.5, 0, Math.PI * 2);
      ctx.strokeStyle = petrol;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.beginPath();
    ctx.arc(sp.x, sp.y, dotR, 0, Math.PI * 2);
    ctx.fillStyle = hex;
    ctx.fill();
    ctx.strokeStyle = isHighlighted
      ? accent
      : isDark
        ? 'rgba(246, 235, 203, 0.3)'
        : 'rgba(77, 42, 0, 0.28)';
    ctx.lineWidth = isHighlighted ? 2 : 1.15;
    ctx.stroke();

    ctx.fillStyle = getContrastArrowColor(hex);
    ctx.font = `700 ${isHighlighted ? 9 : 7.8}px "Space Grotesk", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, sp.x, sp.y + 0.5);
    ctx.restore();
  }

  // Soft ambient tray silhouette behind rounded diamond lattice
  ctx.save();
  for (let r = 0; r < comp.rows; r += 1) {
    const rowKnots = comp.knots[r];
    if (!rowKnots) continue;
    for (let idx = 0; idx < rowKnots.length; idx += 1) {
      const { cx, cy } = getNormalDiamondCenter(metrics, r, idx);
      traceRoundedDiamondPath(ctx, cx, cy + 2.4, tileR + 1.2, cornerR + 0.6);
      ctx.fillStyle = isDark ? 'rgba(12, 10, 8, 0.48)' : 'rgba(77, 42, 0, 0.14)';
      ctx.fill();
    }
  }
  ctx.restore();

  // Draw resting rounded diamonds first, hovered/animating diamonds on top so glows never clip
  const drawQueue: Array<{
    r: number;
    idx: number;
    pop: number;
    isHovered: boolean;
    anim?: TilePaintAnimation;
    priority: number;
  }> = [];
  for (let r = 0; r < comp.rows; r += 1) {
    const rowKnots = comp.knots[r];
    if (!rowKnots) continue;
    for (let idx = 0; idx < rowKnots.length; idx += 1) {
      const key = `${r}:${idx}`;
      const pop = options.cellScales.get(key) ?? 0;
      const isHovered = options.hoverCell?.row === r && options.hoverCell?.idx === idx;
      const anim = options.paintAnimations.get(key);
      const priority = anim ? 2 + (1 - anim.progress) : isHovered || pop > 0.02 ? 1 + pop : 0;
      drawQueue.push({ r, idx, pop, isHovered, anim, priority });
    }
  }
  drawQueue.sort((a, b) => a.priority - b.priority);

  for (const item of drawQueue) {
    const { r, idx, pop, isHovered, anim } = item;
    const knot = comp.knots[r]?.[idx];
    if (!knot) continue;
    const { cx, cy } = getNormalDiamondCenter(metrics, r, idx);
    const key = `${r}:${idx}`;
    const mm = mismatchMap.get(key);
    const targetColorId =
      mm && options.targetGrid?.[r]?.[idx] ? options.targetGrid[r][idx] : null;
    const shownColorId = targetColorId ?? knot.winnerColorId;
    const shownSw = paletteById.get(shownColorId);
    const baseHex = shownSw?.hex ?? knot.winnerHex;
    const hex = anim ? anim.displayHex : baseHex;
    const letter = shownSw?.label ?? '?';

    const drawScale = (1 + 0.08 * pop) * (anim ? anim.scale : 1);
    const drawR = tileR * drawScale;
    const drawCornerR = cornerR * drawScale;
    const lift = pop * 1.6 + (anim ? Math.max(0, anim.scale - 1) * 14 : 0);
    const touchesExternal =
      options.externalHoverString !== null &&
      (knot.leftStringIndex === options.externalHoverString ||
        knot.rightStringIndex === options.externalHoverString);

    ctx.save();
    if (options.externalHoverString !== null && !touchesExternal) {
      ctx.globalAlpha = 0.36;
    }

    // Soft expanding diamond ripple halo on paint
    if (anim && anim.rippleAlpha > 0.01) {
      const rippleR = tileR * anim.rippleScale;
      ctx.save();
      traceRoundedDiamondPath(ctx, cx, cy, rippleR, cornerR * anim.rippleScale);
      ctx.strokeStyle = anim.rippleHex;
      ctx.globalAlpha = anim.rippleAlpha;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();
    }

    // Soft contact shadow lifting gently on hover/pop
    ctx.save();
    traceRoundedDiamondPath(ctx, cx, cy + 1.8 + lift * 0.5, drawR, drawCornerR);
    ctx.fillStyle = isDark
      ? `rgba(10, 8, 6, ${(0.36 + pop * 0.14).toFixed(3)})`
      : `rgba(58, 36, 16, ${(0.14 + pop * 0.09).toFixed(3)})`;
    ctx.fill();
    ctx.restore();

    // Main soft rounded 45° baklava tile
    traceRoundedDiamondPath(ctx, cx, cy, drawR, drawCornerR);
    ctx.fillStyle = hex;
    ctx.fill();

    // Soft pillow cushion gradient (gentle top sheen + warm grounded bottom)
    const sheen = ctx.createLinearGradient(cx, cy - drawR, cx, cy + drawR);
    sheen.addColorStop(0, 'rgba(253, 251, 244, 0.24)');
    sheen.addColorStop(0.42, 'rgba(253, 251, 244, 0.04)');
    sheen.addColorStop(0.65, 'rgba(18, 13, 8, 0)');
    sheen.addColorStop(1, 'rgba(18, 13, 8, 0.22)');
    ctx.fillStyle = sheen;
    ctx.fill();

    // Delicate inner upper-V specular highlight
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - drawR * 0.54, cy - drawR * 0.18);
    ctx.quadraticCurveTo(cx, cy - drawR * 0.72, cx + drawR * 0.54, cy - drawR * 0.18);
    ctx.strokeStyle = 'rgba(253, 251, 244, 0.24)';
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();

    // Soft border (luminous brush/amber rim on hover)
    traceRoundedDiamondPath(ctx, cx, cy, drawR, drawCornerR);
    if (mm) {
      ctx.save();
      ctx.setLineDash([4, 2.5]);
      ctx.strokeStyle = danger;
      ctx.lineWidth = 2.1;
      ctx.stroke();
      ctx.restore();
    } else if (isHovered || pop > 0.05) {
      ctx.strokeStyle = options.activeBrushHex || accent;
      ctx.lineWidth = 2.2;
      ctx.shadowColor = options.activeBrushHex || accent;
      ctx.shadowBlur = 9 * Math.max(pop, isHovered ? 0.7 : 0);
      ctx.stroke();
      ctx.shadowBlur = 0;
    } else if (touchesExternal) {
      ctx.strokeStyle = petrol;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    } else {
      ctx.strokeStyle = isDark
        ? 'rgba(246, 235, 203, 0.16)'
        : 'rgba(58, 36, 16, 0.2)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Subtle centered swatch letter
    ctx.fillStyle = getContrastArrowColor(hex);
    ctx.globalAlpha = options.externalHoverString !== null && !touchesExternal ? 0.35 : 0.78;
    ctx.font = '700 10px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, cx, cy + 0.5);

    // Mismatch indicator: crisp small coral warning ring + actual color mini dot
    if (mm) {
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(cx, cy - drawR * 0.56, 4.6, 0, Math.PI * 2);
      ctx.fillStyle = danger;
      ctx.fill();
      ctx.strokeStyle = isDark ? '#181512' : '#FDFBF4';
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.fillStyle = '#FDFBF4';
      ctx.font = '800 6.8px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillText('!', cx, cy - drawR * 0.56 + 0.4);

      ctx.beginPath();
      ctx.arc(cx, cy + drawR * 0.54, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = knot.winnerHex;
      ctx.fill();
      ctx.strokeStyle = '#FDFBF4';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.restore();
  }

  // Mirror guide lines
  if (options.mirrorH || options.mirrorV) {
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.6;
    if (options.mirrorH) {
      const mx = metrics.gridLeft + metrics.gridW * 0.5;
      ctx.beginPath();
      ctx.moveTo(mx, metrics.gridTop - 8);
      ctx.lineTo(mx, metrics.gridTop + metrics.gridH + 8);
      ctx.stroke();
    }
    if (options.mirrorV) {
      const my = metrics.gridTop + metrics.gridH * 0.5;
      ctx.beginPath();
      ctx.moveTo(metrics.gridLeft - 10, my);
      ctx.lineTo(metrics.gridLeft + metrics.gridW + 10, my);
      ctx.stroke();
    }
    ctx.restore();
  }

  return metrics;
}

function drawStudioSeamBanner(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  seamY: number,
  label: string,
  tone: 'ok' | 'warn',
  isDark: boolean,
): void {
  const color =
    tone === 'ok'
      ? isDark
        ? '#F2A900'
        : '#CC6F00'
      : isDark
        ? '#E67A60'
        : '#B03E26';
  const pillBg = isDark ? 'rgba(22, 20, 18, 0.94)' : 'rgba(253, 251, 244, 0.96)';

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(x1, seamY);
  ctx.lineTo(x2, seamY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = '700 9.5px "JetBrains Mono", ui-monospace, monospace';
  const tw = ctx.measureText(label).width;
  const pillW = tw + 14;
  const pillH = 16;
  const pillX = (x1 + x2 - pillW) * 0.5;
  const pillY = seamY - pillH * 0.5;

  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 999);
  ctx.fillStyle = pillBg;
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, pillX + pillW * 0.5, seamY + 0.5);
  ctx.restore();
}

export const StudioCanvas = forwardRef<StudioCanvasHandle, StudioCanvasProps>(
  function StudioCanvas({ externalHoverStringRef, wakeLoopRef }, ref) {
    const project = useProjectStore((s) => s.project);
    const theme = useProjectStore((s) => s.theme);
    const alphaTool = useProjectStore((s) => s.alphaTool);
    const normalTool = useProjectStore((s) => s.normalTool);
    const normalEditorStyle = useProjectStore((s) => s.normalEditorStyle);
    const normalPixelTool = useProjectStore((s) => s.normalPixelTool);
    const normalTargetDraft = useProjectStore((s) => s.normalTargetDraft);
    const normalMismatches = useProjectStore((s) => s.normalMismatches);
    const mirrorH = useProjectStore((s) => s.mirrorH);
    const mirrorV = useProjectStore((s) => s.mirrorV);
    const showArrows = useProjectStore((s) => s.showArrows);
    const showGrid = useProjectStore((s) => s.showGrid);
    const realisticView = useProjectStore((s) => s.realisticView);
    const alphaDiagramStyle = useProjectStore((s) => s.alphaDiagramStyle);
    const seamlessPreview = useProjectStore((s) => s.seamlessPreview);
    const activeColorId = useProjectStore((s) => s.activeColorId);

    const paintAlphaCell = useProjectStore((s) => s.paintAlphaCell);
    const floodFillAlphaCell = useProjectStore((s) => s.floodFillAlphaCell);
    const setActiveColorId = useProjectStore((s) => s.setActiveColorId);
    const setAlphaTool = useProjectStore((s) => s.setAlphaTool);
    const setNormalPixelTool = useProjectStore((s) => s.setNormalPixelTool);
    const paintNormalPixel = useProjectStore((s) => s.paintNormalPixel);
    const setNormalKnot = useProjectStore((s) => s.setNormalKnot);
    const cycleNormalKnot = useProjectStore((s) => s.cycleNormalKnot);
    const setNormalStringColor = useProjectStore((s) => s.setNormalStringColor);

    const [stringPopover, setStringPopover] = useState<StringPopoverState | null>(null);

    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const zoomTextRef = useRef<HTMLSpanElement>(null);
    const hoverPillRef = useRef<HTMLDivElement>(null);
    const hoverTextRef = useRef<HTMLSpanElement>(null);

    // Precompute pattern data on domain changes only
    const alphaComp = useMemo<AlphaComputation | null>(() => {
      if (project.patternType !== 'alpha' || !project.alpha) return null;
      return computeAlphaPattern(project.alpha, project.palette);
    }, [project.patternType, project.alpha, project.palette]);

    const normalComp = useMemo<NormalComputation | null>(() => {
      if (project.patternType !== 'normal' || !project.normal) return null;
      return computeNormalPattern(project.normal, project.palette);
    }, [project.patternType, project.normal, project.palette]);

    const normalLoop = useMemo(() => {
      if (!seamlessPreview || project.patternType !== 'normal' || !project.normal) return null;
      return analyzeNormalLoop(project.normal, project.palette);
    }, [seamlessPreview, project.patternType, project.normal, project.palette]);

    const normalExpanded2x = useMemo<NormalComputation | null>(() => {
      if (!seamlessPreview || project.patternType !== 'normal' || !project.normal) return null;
      if (project.normal.rows <= 0) return null;
      const { pattern } = expandNormalPattern(project.normal, 2);
      return computeNormalPattern(pattern, project.palette);
    }, [seamlessPreview, project.patternType, project.normal, project.palette]);

    const alphaExpanded2x = useMemo<AlphaComputation | null>(() => {
      if (!seamlessPreview || project.patternType !== 'alpha' || !alphaComp) return null;
      if (alphaComp.rows <= 0) return null;
      return expandAlphaComputation(alphaComp, project.palette, 2);
    }, [seamlessPreview, project.patternType, alphaComp, project.palette]);

    // Live refs for zero-rerender 60 FPS RAF loop
    const stateRef = useRef({
      project,
      alphaComp,
      normalComp,
      normalLoop,
      normalExpanded2x,
      alphaExpanded2x,
      theme,
      alphaTool,
      normalTool,
      normalEditorStyle,
      normalPixelTool,
      normalTargetDraft,
      normalMismatches,
      mirrorH,
      mirrorV,
      showArrows,
      showGrid,
      realisticView,
      alphaDiagramStyle,
      seamlessPreview,
      activeColorId,
    });
    stateRef.current = {
      project,
      alphaComp,
      normalComp,
      normalLoop,
      normalExpanded2x,
      alphaExpanded2x,
      theme,
      alphaTool,
      normalTool,
      normalEditorStyle,
      normalPixelTool,
      normalTargetDraft,
      normalMismatches,
      mirrorH,
      mirrorV,
      showArrows,
      showGrid,
      realisticView,
      alphaDiagramStyle,
      seamlessPreview,
      activeColorId,
    };

    const viewportRef = useRef({ w: 800, h: 600, dpr: 1 });
    const cameraRef = useRef<CameraState>({ scale: 1, tx: 0, ty: 0 });
    const hasAutoFittedRef = useRef<string | null>(null);

    const hoverAlphaStateRef = useRef<AlphaHoverState>(null);
    const alphaWeftWeightsRef = useRef<Map<string, number>>(new Map());
    const alphaKnotScalesRef = useRef<Map<string, number>>(new Map());
    const hoverNormalRef = useRef<NormalHoverState>(null);
    const hoverNormalPixelRef = useRef<NormalPixelHitResult>(null);
    const normalPixelScalesRef = useRef<Map<string, number>>(new Map());
    const stringWeightsRef = useRef<Float32Array>(new Float32Array(0));
    const knotScalesRef = useRef<Map<string, number>>(new Map());
    const paintPulsesRef = useRef<Map<string, PaintPulseRecord>>(new Map());
    const activePaintAnimsRef = useRef<Map<string, TilePaintAnimation>>(new Map());
    const lastMetricsNormalRef = useRef<NormalLayoutMetrics | null>(null);
    const lastMetricsNormalPixelRef = useRef<NormalPixelMetrics | null>(null);
    const lastMetricsAlphaRef = useRef<ReturnType<typeof getAlphaLayoutMetrics> | null>(null);

    const pointerRef = useRef<{
      isPanning: boolean;
      isPainting: boolean;
      spaceDown: boolean;
      panStartX: number;
      panStartY: number;
      panOriginTx: number;
      panOriginTy: number;
      lastPaintKey: string | null;
      cursorX: number;
      cursorY: number;
    }>({
      isPanning: false,
      isPainting: false,
      spaceDown: false,
      panStartX: 0,
      panStartY: 0,
      panOriginTx: 0,
      panOriginTy: 0,
      lastPaintKey: null,
      cursorX: -1,
      cursorY: -1,
    });

    const dirtyRef = useRef(true);
    const rafIdRef = useRef<number | null>(null);
    const lastTimeRef = useRef<number>(0);

    const updateZoomHud = useCallback(() => {
      if (zoomTextRef.current) {
        zoomTextRef.current.textContent = `${Math.round(cameraRef.current.scale * 100)}%`;
      }
    }, []);

    const updateHoverHud = useCallback((text: string | null) => {
      if (!hoverPillRef.current || !hoverTextRef.current) return;
      if (text) {
        hoverTextRef.current.textContent = text;
        hoverPillRef.current.style.opacity = '1';
      } else {
        hoverPillRef.current.style.opacity = '0';
      }
    }, []);

    const getDiagramSize = useCallback(() => {
      const s = stateRef.current;
      if (s.project.patternType === 'normal' && s.project.normal) {
        const ghostRows = s.seamlessPreview ? Math.min(s.project.normal.rows, 4) : 0;
        if (s.normalEditorStyle === 'pixels') {
          const m = getNormalPixelMetrics(s.project.normal.stringCount, s.project.normal.rows);
          return { w: m.width, h: m.height + (ghostRows > 0 ? ghostRows * m.halfDiag + 28 : 0) };
        }
        const m = getNormalLayoutMetrics(s.project.normal.stringCount, s.project.normal.rows);
        return { w: m.width, h: m.height + (ghostRows > 0 ? ghostRows * m.cellH + 28 : 0) };
      }
      if (s.project.patternType === 'alpha' && s.project.alpha) {
        const ghostRows = s.seamlessPreview ? Math.min(s.project.alpha.rows, 4) : 0;
        if (s.alphaDiagramStyle === 'knots' && s.alphaComp?.weftThreads?.length) {
          let maxLeftSlot = 0;
          let maxRightSlot = 0;
          for (const wt of s.alphaComp.weftThreads) {
            if (wt.entrySide === 'left' && wt.tabSlot > maxLeftSlot) maxLeftSlot = wt.tabSlot;
            if (wt.entrySide === 'right' && wt.tabSlot > maxRightSlot) maxRightSlot = wt.tabSlot;
          }
          const m = getAlphaLayoutMetrics(s.project.alpha.cols, s.project.alpha.rows, {
            padLeft: 72 + maxLeftSlot * 30,
            padRight: 72 + maxRightSlot * 30,
          });
          return { w: m.width, h: m.height + (ghostRows > 0 ? ghostRows * m.cellH + 28 : 0) };
        }
        const defaultMetrics = getAlphaLayoutMetrics(s.project.alpha.cols, s.project.alpha.rows);
        return {
          w: defaultMetrics.width,
          h: defaultMetrics.height + (ghostRows > 0 ? ghostRows * defaultMetrics.cellH + 28 : 0),
        };
      }
      return { w: 400, h: 400 };
    }, []);

    const scheduleFrame = useCallback(() => {
      dirtyRef.current = true;
      if (rafIdRef.current !== null) return;
      lastTimeRef.current = performance.now();

      const tick = (now: number) => {
        rafIdRef.current = null;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTimeRef.current) / 1000));
        lastTimeRef.current = now;

        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const s = stateRef.current;
        const vp = viewportRef.current;
        const cam = cameraRef.current;

        let animating = false;

        // Smooth 60 FPS hover weights & knot pop scales
        if (s.project.patternType === 'normal' && s.normalComp) {
          if (s.normalEditorStyle === 'pixels') {
            const localPixelHover = hoverNormalPixelRef.current;
            const targetKey =
              localPixelHover?.kind === 'cell'
                ? `${localPixelHover.row}:${localPixelHover.idx}`
                : null;
            const cellScales = normalPixelScalesRef.current;
            const lerp = 1 - Math.exp(-dt * 20);
            if (targetKey && !cellScales.has(targetKey)) {
              cellScales.set(targetKey, 0);
            }
            for (const [key, val] of cellScales.entries()) {
              const target = key === targetKey ? 1 : 0;
              const next = val + (target - val) * lerp;
              if (Math.abs(next - target) > 0.004) {
                cellScales.set(key, next);
                animating = true;
              } else if (target === 0) {
                cellScales.delete(key);
                dirtyRef.current = true;
              } else {
                cellScales.set(key, 1);
                if (val !== 1) dirtyRef.current = true;
              }
            }
          } else {
            const count = s.normalComp.stringCount;
            if (stringWeightsRef.current.length !== count) {
              stringWeightsRef.current = new Float32Array(count);
            }
            const weights = stringWeightsRef.current;
            const extIdx = externalHoverStringRef.current;
            const localHover = hoverNormalRef.current;
            const targetString =
              extIdx !== null
                ? extIdx
                : localHover?.kind === 'string'
                  ? localHover.stringIndex
                  : null;
            const lerpFactor = 1 - Math.exp(-dt * 18);

            for (let i = 0; i < count; i++) {
              const target = targetString === i ? 1 : 0;
              const prev = weights[i];
              const next = prev + (target - prev) * lerpFactor;
              if (Math.abs(next - target) > 0.004) {
                weights[i] = next;
                animating = true;
              } else {
                weights[i] = target;
                if (prev !== target) dirtyRef.current = true;
              }
            }

            const targetKnotKey =
              extIdx === null && localHover?.kind === 'knot'
                ? `${localHover.row}:${localHover.idx}`
                : null;
            const knotScales = knotScalesRef.current;

            if (targetKnotKey && !knotScales.has(targetKnotKey)) {
              knotScales.set(targetKnotKey, 0);
            }
            for (const [key, val] of knotScales.entries()) {
              const target = key === targetKnotKey ? 1 : 0;
              const next = val + (target - val) * (1 - Math.exp(-dt * 20));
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
        } else if (s.project.patternType === 'alpha' && s.alphaComp) {
          const localHover = hoverAlphaStateRef.current;
          const targetWeftColorId =
            s.alphaDiagramStyle === 'knots' && localHover
              ? localHover.kind === 'weft' || localHover.kind === 'cell'
                ? localHover.colorId
                : null
              : null;

          const weftWeights = alphaWeftWeightsRef.current;
          const weftLerp = 1 - Math.exp(-dt * 18);
          if (targetWeftColorId && !weftWeights.has(targetWeftColorId)) {
            weftWeights.set(targetWeftColorId, 0);
          }
          for (const [colorId, val] of weftWeights.entries()) {
            const target = colorId === targetWeftColorId ? 1 : 0;
            const next = val + (target - val) * weftLerp;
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
            localHover?.kind === 'cell' ? `${localHover.row}:${localHover.col}` : null;
          const alphaKnotScales = alphaKnotScalesRef.current;
          const knotLerp = 1 - Math.exp(-dt * 20);
          if (targetKnotKey && !alphaKnotScales.has(targetKnotKey)) {
            alphaKnotScales.set(targetKnotKey, 0);
          }
          for (const [key, val] of alphaKnotScales.entries()) {
            const target = key === targetKnotKey ? 1 : 0;
            const next = val + (target - val) * knotLerp;
            if (Math.abs(next - target) > 0.004) {
              alphaKnotScales.set(key, next);
              animating = true;
            } else if (target === 0) {
              alphaKnotScales.delete(key);
              dirtyRef.current = true;
            } else {
              alphaKnotScales.set(key, 1);
              if (val !== 1) dirtyRef.current = true;
            }
          }
        }

        // Evaluate silky 60 FPS paint pulse animations (zero React re-renders)
        const pulseMap = paintPulsesRef.current;
        const activeAnims = activePaintAnimsRef.current;
        activeAnims.clear();
        if (pulseMap.size > 0) {
          for (const [key, pulse] of pulseMap.entries()) {
            const evaluated = evalPaintPulse(pulse, now);
            if (!evaluated) {
              pulseMap.delete(key);
              dirtyRef.current = true;
            } else {
              activeAnims.set(key, evaluated);
              animating = true;
            }
          }
        }

        // Only draw if dirty or animating
        if (dirtyRef.current || animating) {
          dirtyRef.current = false;

          const activeBrushHex =
            s.project.palette.find((sw) => sw.id === s.activeColorId)?.hex ?? null;

          ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
          ctx.clearRect(0, 0, vp.w, vp.h);

          ctx.save();
          ctx.translate(cam.tx, cam.ty);
          ctx.scale(cam.scale, cam.scale);

          if (s.project.patternType === 'normal' && s.normalComp) {
            if (s.normalEditorStyle === 'pixels') {
              const pxHover = hoverNormalPixelRef.current;
              const draft = s.normalTargetDraft;
              const validDraft =
                draft &&
                s.project.normal &&
                draft.projectId === s.project.id &&
                draft.stringCount === s.project.normal.stringCount &&
                draft.rows === s.project.normal.rows
                  ? draft.grid
                  : null;
              const metrics = renderNormalPixelGrid(ctx, s.normalComp, s.project.palette, {
                theme: s.theme,
                showGrid: s.showGrid,
                mirrorH: s.mirrorH,
                mirrorV: s.mirrorV,
                hoverCell:
                  pxHover?.kind === 'cell' ? { row: pxHover.row, idx: pxHover.idx } : null,
                hoverStringCol: pxHover?.kind === 'start-string' ? pxHover.col : null,
                externalHoverString: externalHoverStringRef.current,
                cellScales: normalPixelScalesRef.current,
                paintAnimations: activeAnims,
                activeBrushHex,
                targetGrid: validDraft,
                mismatches: validDraft ? s.normalMismatches : [],
              });
              lastMetricsNormalPixelRef.current = metrics;

              // Ghost continuation rows (non-interactive seam preview for repeat 2)
              if (s.seamlessPreview && s.normalExpanded2x && s.normalLoop) {
                const baseRows = s.normalComp.rows;
                const ghostRows = Math.min(baseRows, 4);
                const R = metrics.halfDiag;
                const tileR = Math.max(8, R - 2.6);
                const cornerR = tileR * 0.28;
                const seamY = metrics.gridTop + baseRows * R + R * 0.5;
                const isDark = s.theme === 'dark';

                const labelMap = new Map<string, { hex: string; label: string }>();
                s.project.palette.forEach((sw, i) => {
                  labelMap.set(sw.id, { hex: sw.hex, label: sw.label ?? getSwatchLetter(i) });
                });

                ctx.save();
                ctx.globalAlpha = 0.44;
                for (let r = baseRows; r < baseRows + ghostRows; r += 1) {
                  const rowKnots = s.normalExpanded2x.knots[r];
                  if (!rowKnots) continue;
                  for (let idx = 0; idx < rowKnots.length; idx += 1) {
                    const knot = rowKnots[idx];
                    const { cx, cy } = getNormalDiamondCenter(metrics, r, idx);
                    const sw = labelMap.get(knot.winnerColorId);
                    const hex = sw?.hex ?? knot.winnerHex;
                    traceRoundedDiamondPath(ctx, cx, cy, tileR, cornerR);
                    ctx.fillStyle = hex;
                    ctx.fill();
                    ctx.strokeStyle = isDark ? 'rgba(246, 235, 203, 0.24)' : 'rgba(58, 36, 16, 0.26)';
                    ctx.lineWidth = 1;
                    ctx.stroke();

                    if (sw?.label) {
                      ctx.fillStyle = getContrastArrowColor(hex);
                      ctx.font = '700 9.5px "Space Grotesk", system-ui, sans-serif';
                      ctx.textAlign = 'center';
                      ctx.textBaseline = 'middle';
                      ctx.fillText(sw.label, cx, cy + 0.5);
                    }
                  }
                }
                ctx.restore();

                drawStudioSeamBanner(
                  ctx,
                  metrics.gridLeft - 14,
                  metrics.gridLeft + metrics.gridW + 14,
                  seamY,
                  s.normalLoop.isSeamless
                    ? '↻ Başa Sarıyor · Kesintisiz ✓'
                    : !s.normalLoop.hasEvenRows
                      ? '↻ Başa Sarıyor · Satır Kayması!'
                      : '↻ Başa Sarıyor · İp Sırası Kayıyor!',
                  s.normalLoop.isSeamless ? 'ok' : 'warn',
                  isDark,
                );
              }
            } else {
              const extIdx = externalHoverStringRef.current;
              const activeHover: NormalHoverState =
                extIdx !== null
                  ? { kind: 'string', stringIndex: extIdx }
                  : hoverNormalRef.current;

              const renderOpts: RenderNormalDiagramAnimatedOptions = {
                theme: s.theme,
                showArrows: s.showArrows,
                showGrid: s.showGrid,
                realistic: s.realisticView,
                hover: activeHover,
                showRowNumbers: true,
                showStrandLabels: true,
                background: 'transparent',
                stringWeights: stringWeightsRef.current,
                knotScales: knotScalesRef.current,
                hoveredStringIndex:
                  activeHover?.kind === 'string' ? activeHover.stringIndex : null,
                hoveredKnot:
                  activeHover?.kind === 'knot'
                    ? { row: activeHover.row, idx: activeHover.idx }
                    : null,
              };

              const metrics = renderNormalDiagram(
                ctx,
                s.normalComp,
                s.project.palette,
                renderOpts,
              );
              lastMetricsNormalRef.current = metrics;

              if (s.seamlessPreview && s.normalExpanded2x && s.normalLoop) {
                const baseRows = s.normalComp.rows;
                const ghostRows = Math.min(baseRows, 4);
                const seamY = metrics.gridTop + (baseRows - 0.5) * metrics.cellH;
                const clipBottom = seamY + ghostRows * metrics.cellH + 14;

                ctx.save();
                ctx.beginPath();
                ctx.rect(-40, seamY, metrics.width + 80, Math.max(0, clipBottom - seamY));
                ctx.clip();
                ctx.globalAlpha = 0.44;
                renderNormalDiagram(ctx, s.normalExpanded2x, s.project.palette, {
                  theme: s.theme,
                  showArrows: s.showArrows,
                  showGrid: s.showGrid,
                  realistic: s.realisticView,
                  showRowNumbers: true,
                  showStrandLabels: false,
                  background: 'transparent',
                });
                ctx.restore();

                drawStudioSeamBanner(
                  ctx,
                  metrics.gridLeft - metrics.cellW * 0.62,
                  metrics.gridLeft + (s.normalComp.stringCount - 1) * metrics.cellW + metrics.cellW * 0.62,
                  seamY,
                  s.normalLoop.isSeamless
                    ? '↻ Başa Sarıyor · Kesintisiz ✓'
                    : !s.normalLoop.hasEvenRows
                      ? '↻ Başa Sarıyor · Satır Kayması!'
                      : '↻ Başa Sarıyor · İp Sırası Kayıyor!',
                  s.normalLoop.isSeamless ? 'ok' : 'warn',
                  s.theme === 'dark',
                );
              }
            }
          } else if (s.project.patternType === 'alpha' && s.alphaComp) {
            const alphaHover = hoverAlphaStateRef.current;
            const metrics = renderAlphaGrid(ctx, s.alphaComp, s.project.palette, {
              theme: s.theme,
              showGrid: s.showGrid,
              showArrows: s.showArrows,
              realistic: s.realisticView,
              diagramStyle: s.alphaDiagramStyle,
              hoverCell:
                alphaHover?.kind === 'cell'
                  ? { row: alphaHover.row, col: alphaHover.col }
                  : null,
              hoverState: alphaHover,
              weftWeights: alphaWeftWeightsRef.current,
              knotScales: alphaKnotScalesRef.current,
              paintAnimations: activeAnims,
              activeBrushHex,
              hoveredWarpCol: alphaHover?.kind === 'warp' ? alphaHover.col : null,
              mirrorH: s.mirrorH,
              mirrorV: s.mirrorV,
              showRowNumbers: true,
              showLegendLetters: true,
              background: 'transparent',
            });
            lastMetricsAlphaRef.current = metrics;

            if (s.seamlessPreview && s.alphaExpanded2x) {
              const baseRows = s.alphaComp.rows;
              const ghostRows = Math.min(baseRows, 4);
              const seamY = metrics.gridTop + baseRows * metrics.cellH;
              const clipH = ghostRows * metrics.cellH + 6;
              const isEvenRows = baseRows % 2 === 0;

              ctx.save();
              ctx.beginPath();
              ctx.rect(-20, seamY, metrics.width + 40, clipH);
              ctx.clip();
              ctx.globalAlpha = 0.44;
              renderAlphaGrid(ctx, s.alphaExpanded2x, s.project.palette, {
                theme: s.theme,
                showGrid: s.showGrid,
                showArrows: s.showArrows,
                realistic: s.realisticView,
                diagramStyle: s.alphaDiagramStyle,
                padLeft: metrics.padLeft,
                padRight: metrics.padRight,
                padTop: metrics.padTop,
                padBottom: metrics.padBottom,
                showRowNumbers: true,
                showLegendLetters: true,
                background: 'transparent',
              });
              ctx.restore();

              drawStudioSeamBanner(
                ctx,
                metrics.gridLeft - 12,
                metrics.gridLeft + metrics.gridW + 12,
                seamY,
                isEvenRows
                  ? '↻ Başa Sarıyor · Devam Örgüsü'
                  : '↻ Başa Sarıyor · Atkı Yönü Ters Döner',
                isEvenRows ? 'ok' : 'warn',
                s.theme === 'dark',
              );
            }
          }

          ctx.restore();
        }

        if (animating) {
          rafIdRef.current = requestAnimationFrame(tick);
        }
      };

      rafIdRef.current = requestAnimationFrame(tick);
    }, [externalHoverStringRef]);

    // Expose wake callback so TopStringBar triggers smooth trace without React re-render
    useEffect(() => {
      wakeLoopRef.current = () => {
        const ext = externalHoverStringRef.current;
        const s = stateRef.current;
        if (ext !== null && s.normalComp) {
          const sp = s.normalComp.stringPaths[ext];
          if (sp) {
            updateHoverHud(`İp ${ext + 1} · ${sp.label}`);
          }
        } else if (hoverNormalRef.current === null) {
          updateHoverHud(null);
        }
        scheduleFrame();
      };
      return () => {
        wakeLoopRef.current = null;
      };
    }, [externalHoverStringRef, scheduleFrame, updateHoverHud, wakeLoopRef]);

    const fitView = useCallback(() => {
      const vp = viewportRef.current;
      const diag = getDiagramSize();
      const padLeft = 64;
      const padRight = 28;
      const padY = 28;
      const availW = Math.max(120, vp.w - padLeft - padRight);
      const availH = Math.max(120, vp.h - padY * 2);
      const scale = clamp(Math.min(availW / diag.w, availH / diag.h), MIN_ZOOM, 1.85);
      cameraRef.current = {
        scale,
        tx: padLeft + (availW - diag.w * scale) / 2,
        ty: padY + (availH - diag.h * scale) / 2,
      };
      updateZoomHud();
      scheduleFrame();
    }, [getDiagramSize, scheduleFrame, updateZoomHud]);

    useImperativeHandle(ref, () => ({ fitView }), [fitView]);

    const zoomBy = useCallback(
      (factor: number, centerX?: number, centerY?: number) => {
        const vp = viewportRef.current;
        const cam = cameraRef.current;
        const cx = centerX ?? vp.w / 2;
        const cy = centerY ?? vp.h / 2;
        const nextScale = clamp(cam.scale * factor, MIN_ZOOM, MAX_ZOOM);
        const ratio = nextScale / cam.scale;
        cam.tx = cx - (cx - cam.tx) * ratio;
        cam.ty = cy - (cy - cam.ty) * ratio;
        cam.scale = nextScale;
        updateZoomHud();
        scheduleFrame();
      },
      [scheduleFrame, updateZoomHud],
    );

    // ResizeObserver for HiDPI canvas sizing
    useEffect(() => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;

      const applySize = () => {
        const rect = container.getBoundingClientRect();
        const w = Math.max(1, Math.floor(rect.width));
        const h = Math.max(1, Math.floor(rect.height));
        const dpr = Math.min(2.5, window.devicePixelRatio || 1);
        viewportRef.current = { w, h, dpr };
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;

        const key = `${stateRef.current.project.id}:${stateRef.current.project.patternType}:${stateRef.current.project.patternType === 'alpha' ? stateRef.current.alphaDiagramStyle : stateRef.current.normalEditorStyle}`;
        if (hasAutoFittedRef.current !== key) {
          hasAutoFittedRef.current = key;
          fitView();
        } else {
          scheduleFrame();
        }
      };

      const observer = new ResizeObserver(applySize);
      observer.observe(container);
      applySize();

      return () => {
        observer.disconnect();
        if (rafIdRef.current !== null) {
          cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = null;
        }
      };
    }, [fitView, scheduleFrame]);

    // Auto-fit when switching project, pattern mode, or editor style
    useEffect(() => {
      const styleKey = project.patternType === 'alpha' ? alphaDiagramStyle : normalEditorStyle;
      const key = `${project.id}:${project.patternType}:${styleKey}`;
      if (hasAutoFittedRef.current !== key) {
        hasAutoFittedRef.current = key;
        setStringPopover(null);
        hoverNormalRef.current = null;
        hoverNormalPixelRef.current = null;
        normalPixelScalesRef.current.clear();
        hoverAlphaStateRef.current = null;
        alphaWeftWeightsRef.current.clear();
        alphaKnotScalesRef.current.clear();
        fitView();
      } else {
        scheduleFrame();
      }
    }, [
      project.id,
      project.patternType,
      alphaDiagramStyle,
      normalEditorStyle,
      alphaComp,
      normalComp,
      normalTargetDraft,
      normalMismatches,
      theme,
      showArrows,
      showGrid,
      realisticView,
      mirrorH,
      mirrorV,
      seamlessPreview,
      normalLoop,
      normalExpanded2x,
      alphaExpanded2x,
      fitView,
      scheduleFrame,
    ]);

    // Keyboard spacebar pan & Escape popover close
    useEffect(() => {
      const onKeyDown = (e: KeyboardEvent) => {
        const target = e.target as HTMLElement | null;
        const isInput =
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable);
        if (e.key === 'Escape') {
          setStringPopover(null);
        }
        if (e.code === 'Space' && !isInput && !pointerRef.current.spaceDown) {
          e.preventDefault();
          pointerRef.current.spaceDown = true;
          if (canvasRef.current) canvasRef.current.style.cursor = 'grab';
        }
      };
      const onKeyUp = (e: KeyboardEvent) => {
        if (e.code === 'Space') {
          pointerRef.current.spaceDown = false;
          if (canvasRef.current) canvasRef.current.style.cursor = '';
        }
      };
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      return () => {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      };
    }, []);

    // Helper: screen to world
    const toWorld = (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return { sx: 0, sy: 0, wx: 0, wy: 0 };
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const cam = cameraRef.current;
      return {
        sx,
        sy,
        wx: (sx - cam.tx) / cam.scale,
        wy: (sy - cam.ty) / cam.scale,
      };
    };

    const resolveNormalHover = (
      wx: number,
      wy: number,
    ): { hover: NormalHoverState; label: string | null } => {
      const s = stateRef.current;
      const metrics = lastMetricsNormalRef.current;
      const comp = s.normalComp;
      if (!metrics || !comp) return { hover: null, label: null };

      const hit = hitTestNormalDiagram(metrics, wx, wy, 1.15);
      if (hit?.kind === 'knot') {
        const knotRes = comp.knots[hit.row]?.[hit.idx];
        const knotTypeLabel = knotRes ? knotRes.knotType : '';
        return {
          hover: { kind: 'knot', row: hit.row, idx: hit.idx },
          label: `Satır ${hit.row + 1} · Düğüm ${hit.idx + 1} · ${knotTypeLabel}`,
        };
      }
      if (hit?.kind === 'start-string') {
        const sp = comp.stringPaths[hit.col];
        return {
          hover: { kind: 'string', stringIndex: hit.col },
          label: `İp ${hit.col + 1} · ${sp?.label ?? ''}`,
        };
      }
      if (hit?.kind === 'end-string') {
        const origin = findOriginAtEndCol(comp, hit.col);
        const sp = comp.stringPaths[origin];
        return {
          hover: { kind: 'string', stringIndex: origin },
          label: `İp ${origin + 1} · ${sp?.label ?? ''}`,
        };
      }

      const strandIdx = hitTestNormalSegment(
        metrics,
        comp,
        wx,
        wy,
        Math.max(8, metrics.stringWidth * 1.4),
      );
      if (strandIdx !== null) {
        const sp = comp.stringPaths[strandIdx];
        return {
          hover: { kind: 'string', stringIndex: strandIdx },
          label: `İp ${strandIdx + 1} · ${sp?.label ?? ''}`,
        };
      }

      return { hover: null, label: null };
    };

    const applyNormalPixelAction = (
      wx: number,
      wy: number,
      sx: number,
      sy: number,
      isRightClick: boolean,
      isDrag: boolean,
    ) => {
      const s = stateRef.current;
      const metrics = lastMetricsNormalPixelRef.current;
      if (!metrics || !s.normalComp || !s.project.normal) return;

      const hit = hitTestNormalPixelGrid(metrics, wx, wy);
      if (!hit) return;

      if (hit.kind === 'start-string' && !isDrag && !isRightClick) {
        const clampedX = clamp(sx, 90, viewportRef.current.w - 130);
        const clampedY = clamp(sy + 18, 24, viewportRef.current.h - 170);
        setStringPopover({
          stringIndex: hit.col,
          screenX: clampedX,
          screenY: clampedY,
        });
        return;
      }

      if (hit.kind === 'cell') {
        const key = `${hit.row}:${hit.idx}`;
        if (isDrag && pointerRef.current.lastPaintKey === key) return;
        pointerRef.current.lastPaintKey = key;

        if (isRightClick || s.normalPixelTool === 'eyedropper') {
          if (!isDrag) {
            const draft = s.normalTargetDraft;
            const validDraft =
              draft &&
              draft.projectId === s.project.id &&
              draft.stringCount === s.project.normal.stringCount &&
              draft.rows === s.project.normal.rows;
            const knot = s.normalComp.knots[hit.row]?.[hit.idx];
            const mm =
              validDraft &&
              s.normalMismatches.find(
                (m) =>
                  m.row === hit.row &&
                  m.idx === hit.idx &&
                  knot &&
                  knot.winnerColorId === m.actual,
              );
            const picked =
              mm && draft.grid[hit.row]?.[hit.idx]
                ? draft.grid[hit.row][hit.idx]
                : s.normalComp.knots[hit.row]?.[hit.idx]?.winnerColorId;
            if (picked) {
              setActiveColorId(picked);
              if (s.normalPixelTool === 'eyedropper') {
                setNormalPixelTool('pen');
              }
            }
          }
        } else if (s.normalPixelTool === 'pen') {
          const brushHex =
            s.project.palette.find((sw) => sw.id === s.activeColorId)?.hex ?? '#F2A900';
          const now = performance.now();
          const rowCount = s.project.normal.rows;
          const stringCount = s.project.normal.stringCount;
          const targets: Array<[number, number]> = [[hit.row, hit.idx]];
          if (s.mirrorH) {
            const count =
              hit.row % 2 === 0
                ? Math.floor(stringCount / 2)
                : Math.floor((stringCount - 1) / 2);
            const mIdx = count - 1 - hit.idx;
            if (mIdx >= 0 && mIdx < count) targets.push([hit.row, mIdx]);
          }
          if (s.mirrorV) {
            const mRow = rowCount - 1 - hit.row;
            if (mRow >= 0 && mRow < rowCount) {
              const count =
                mRow % 2 === 0
                  ? Math.floor(stringCount / 2)
                  : Math.floor((stringCount - 1) / 2);
              if (hit.idx < count) targets.push([mRow, hit.idx]);
              if (s.mirrorH) {
                const mIdx = count - 1 - hit.idx;
                if (mIdx >= 0 && mIdx < count) targets.push([mRow, mIdx]);
              }
            }
          }
          const seen = new Set<string>();
          for (const [tr, ti] of targets) {
            const tk = `${tr}:${ti}`;
            if (seen.has(tk)) continue;
            seen.add(tk);
            const prevHex = s.normalComp.knots[tr]?.[ti]?.winnerHex ?? brushHex;
            paintPulsesRef.current.set(tk, {
              startedAt: now,
              delayMs: 0,
              fromHex: activePaintAnimsRef.current.get(tk)?.displayHex ?? prevHex,
              toHex: brushHex,
            });
          }
          scheduleFrame();
          paintNormalPixel(hit.row, hit.idx);
        }
      }
    };

    const applyNormalAction = (wx: number, wy: number, sx: number, sy: number, isRightClick: boolean, isDrag: boolean) => {
      const s = stateRef.current;
      const metrics = lastMetricsNormalRef.current;
      if (!metrics || !s.project.normal) return;

      const hit = hitTestNormalDiagram(metrics, wx, wy, 1.15);
      if (!hit) return;

      if (hit.kind === 'knot') {
        const key = `${hit.row}:${hit.idx}`;
        if (isDrag && pointerRef.current.lastPaintKey === key) return;
        pointerRef.current.lastPaintKey = key;

        if (isRightClick || s.normalTool === 'rotate') {
          if (!isDrag) {
            cycleNormalKnot(hit.row, hit.idx);
          }
        } else if (s.normalTool !== 'pan') {
          setNormalKnot(hit.row, hit.idx, s.normalTool);
        }
      } else if (hit.kind === 'start-string' && !isDrag && !isRightClick) {
        const clampedX = clamp(sx, 90, viewportRef.current.w - 130);
        const clampedY = clamp(sy + 18, 24, viewportRef.current.h - 170);
        setStringPopover({
          stringIndex: hit.col,
          screenX: clampedX,
          screenY: clampedY,
        });
      }
    };

    const applyAlphaAction = (wx: number, wy: number, isDrag: boolean) => {
      const s = stateRef.current;
      const metrics = lastMetricsAlphaRef.current;
      if (!metrics || !s.project.alpha) return;

      let cellHit: { row: number; col: number } | null = null;
      if (s.alphaDiagramStyle === 'knots' && s.alphaComp) {
        const hit = hitTestAlphaDiagram(metrics, s.alphaComp, wx, wy);
        if (hit?.kind === 'cell') {
          cellHit = { row: hit.row, col: hit.col };
        }
      } else {
        const hit = hitTestAlphaGrid(metrics, wx, wy);
        if (hit) {
          cellHit = { row: hit.row, col: hit.col };
        }
      }
      if (!cellHit) return;

      const key = `${cellHit.row}:${cellHit.col}`;
      if (isDrag && pointerRef.current.lastPaintKey === key) return;
      pointerRef.current.lastPaintKey = key;

      if (s.alphaTool === 'pen' || s.alphaTool === 'eraser') {
        const targetColorId =
          s.alphaTool === 'eraser' ? s.project.alpha.baseColorId : s.activeColorId;
        const toHex =
          s.project.palette.find((sw) => sw.id === targetColorId)?.hex ?? '#F2A900';
        const now = performance.now();
        const rows = s.project.alpha.rows;
        const cols = s.project.alpha.cols;
        const targets: Array<[number, number]> = [[cellHit.row, cellHit.col]];
        if (s.mirrorH) targets.push([cellHit.row, cols - 1 - cellHit.col]);
        if (s.mirrorV) targets.push([rows - 1 - cellHit.row, cellHit.col]);
        if (s.mirrorH && s.mirrorV) {
          targets.push([rows - 1 - cellHit.row, cols - 1 - cellHit.col]);
        }
        const seen = new Set<string>();
        for (const [tr, tc] of targets) {
          if (tr < 0 || tr >= rows || tc < 0 || tc >= cols) continue;
          const tk = `${tr}:${tc}`;
          if (seen.has(tk)) continue;
          seen.add(tk);
          const prevColorId = s.project.alpha.grid[tr]?.[tc];
          const prevHex =
            s.project.palette.find((sw) => sw.id === prevColorId)?.hex ?? toHex;
          paintPulsesRef.current.set(tk, {
            startedAt: now,
            delayMs: 0,
            fromHex: activePaintAnimsRef.current.get(tk)?.displayHex ?? prevHex,
            toHex,
          });
        }
        scheduleFrame();
        paintAlphaCell(cellHit.row, cellHit.col);
      } else if (s.alphaTool === 'fill' && !isDrag) {
        const grid = s.project.alpha.grid;
        const rows = grid.length;
        const cols = grid[0]?.length ?? 0;
        const targetOld = grid[cellHit.row]?.[cellHit.col];
        const newColorId = s.activeColorId;
        if (targetOld && targetOld !== newColorId) {
          const fromHex =
            s.project.palette.find((sw) => sw.id === targetOld)?.hex ?? '#201C18';
          const toHex =
            s.project.palette.find((sw) => sw.id === newColorId)?.hex ?? '#F2A900';
          const now = performance.now();
          const visited = new Set<string>();
          const queue: Array<[number, number]> = [[cellHit.row, cellHit.col]];
          visited.add(`${cellHit.row}:${cellHit.col}`);
          while (queue.length > 0) {
            const [r, c] = queue.shift()!;
            const dist = Math.abs(r - cellHit.row) + Math.abs(c - cellHit.col);
            paintPulsesRef.current.set(`${r}:${c}`, {
              startedAt: now,
              delayMs: Math.min(240, dist * 18),
              fromHex,
              toHex,
            });
            const dirs: Array<[number, number]> = [
              [r - 1, c],
              [r + 1, c],
              [r, c - 1],
              [r, c + 1],
            ];
            for (const [nr, nc] of dirs) {
              if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
              const nk = `${nr}:${nc}`;
              if (visited.has(nk)) continue;
              if (grid[nr]?.[nc] !== targetOld) continue;
              visited.add(nk);
              queue.push([nr, nc]);
            }
          }
          scheduleFrame();
        }
        floodFillAlphaCell(cellHit.row, cellHit.col);
      } else if (s.alphaTool === 'eyedropper' && !isDrag) {
        const picked = s.project.alpha.grid[cellHit.row]?.[cellHit.col];
        if (picked) {
          setActiveColorId(picked);
          setAlphaTool('pen');
        }
      }
    };

    // Wheel zoom around cursor (native non-passive listener)
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
        zoomBy(factor, sx, sy);
      };
      canvas.addEventListener('wheel', onWheel, { passive: false });
      return () => canvas.removeEventListener('wheel', onWheel);
    }, [zoomBy]);

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const s = stateRef.current;
      const { sx, sy, wx, wy } = toWorld(e.clientX, e.clientY);
      const isPanTool =
        (s.project.patternType === 'alpha' && s.alphaTool === 'pan') ||
        (s.project.patternType === 'normal' && s.normalEditorStyle === 'pixels' && s.normalPixelTool === 'pan') ||
        (s.project.patternType === 'normal' && s.normalEditorStyle === 'knots' && s.normalTool === 'pan');

      if (stringPopover) setStringPopover(null);

      // Pan via middle click, pan tool, or space+drag
      if (e.button === 1 || isPanTool || pointerRef.current.spaceDown) {
        e.preventDefault();
        pointerRef.current.isPanning = true;
        pointerRef.current.panStartX = sx;
        pointerRef.current.panStartY = sy;
        pointerRef.current.panOriginTx = cameraRef.current.tx;
        pointerRef.current.panOriginTy = cameraRef.current.ty;
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.style.cursor = 'grabbing';
        return;
      }

      if (e.button === 2 && s.project.patternType === 'normal') {
        e.preventDefault();
        if (s.normalEditorStyle === 'pixels') {
          applyNormalPixelAction(wx, wy, sx, sy, true, false);
        } else {
          applyNormalAction(wx, wy, sx, sy, true, false);
        }
        return;
      }

      if (e.button === 0) {
        pointerRef.current.isPainting = true;
        pointerRef.current.lastPaintKey = null;
        e.currentTarget.setPointerCapture(e.pointerId);
        if (s.project.patternType === 'normal') {
          if (s.normalEditorStyle === 'pixels') {
            applyNormalPixelAction(wx, wy, sx, sy, false, false);
          } else {
            applyNormalAction(wx, wy, sx, sy, false, false);
          }
        } else {
          applyAlphaAction(wx, wy, false);
        }
      }
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const { sx, sy, wx, wy } = toWorld(e.clientX, e.clientY);
      pointerRef.current.cursorX = sx;
      pointerRef.current.cursorY = sy;

      if (pointerRef.current.isPanning) {
        const dx = sx - pointerRef.current.panStartX;
        const dy = sy - pointerRef.current.panStartY;
        cameraRef.current.tx = pointerRef.current.panOriginTx + dx;
        cameraRef.current.ty = pointerRef.current.panOriginTy + dy;
        scheduleFrame();
        return;
      }

      const s = stateRef.current;

      if (s.project.patternType === 'normal') {
        if (s.normalEditorStyle === 'pixels') {
          const metrics = lastMetricsNormalPixelRef.current;
          const hit = metrics ? hitTestNormalPixelGrid(metrics, wx, wy) : null;
          const prev = hoverNormalPixelRef.current;
          const changed =
            prev?.kind !== hit?.kind ||
            (prev?.kind === 'cell' &&
              hit?.kind === 'cell' &&
              (prev.row !== hit.row || prev.idx !== hit.idx)) ||
            (prev?.kind === 'start-string' &&
              hit?.kind === 'start-string' &&
              prev.col !== hit.col);

          if (changed) {
            hoverNormalPixelRef.current = hit;
            if (externalHoverStringRef.current === null) {
              if (hit?.kind === 'start-string' && s.normalComp) {
                const sp = s.normalComp.stringPaths[hit.col];
                updateHoverHud(`İp ${hit.col + 1} · ${sp?.label ?? ''} — Renk seç`);
              } else if (hit?.kind === 'cell' && s.normalComp) {
                const draft = s.normalTargetDraft;
                const validDraft =
                  draft &&
                  s.project.normal &&
                  draft.projectId === s.project.id &&
                  draft.stringCount === s.project.normal.stringCount &&
                  draft.rows === s.project.normal.rows;
                const knot = s.normalComp.knots[hit.row]?.[hit.idx];
                const mm =
                  validDraft &&
                  s.normalMismatches.find(
                    (m) =>
                      m.row === hit.row &&
                      m.idx === hit.idx &&
                      knot &&
                      knot.winnerColorId === m.actual,
                  );
                if (mm && knot) {
                  const expInfo = getSwatchInfo(s.project.palette, mm.expected);
                  const actInfo = getSwatchInfo(s.project.palette, mm.actual);
                  updateHoverHud(
                    `Satır ${hit.row + 1} · Karo ${hit.idx + 1} · ! ${expInfo.label} → ${actInfo.label} (Otomatik Çöz)`,
                  );
                } else if (knot) {
                  const info = getSwatchInfo(s.project.palette, knot.winnerColorId);
                  updateHoverHud(
                    `Satır ${hit.row + 1} · Karo ${hit.idx + 1} · ${info.label} (${info.name})`,
                  );
                } else {
                  updateHoverHud(null);
                }
              } else {
                updateHoverHud(null);
              }
            }
            scheduleFrame();
          }

          if (pointerRef.current.isPainting && s.normalPixelTool === 'pen') {
            applyNormalPixelAction(wx, wy, sx, sy, false, true);
          }
        } else {
          const { hover, label } = resolveNormalHover(wx, wy);
          const prev = hoverNormalRef.current;
          const changed =
            (prev === null) !== (hover === null) ||
            prev?.kind !== hover?.kind ||
            (prev?.kind === 'knot' &&
              hover?.kind === 'knot' &&
              (prev.row !== hover.row || prev.idx !== hover.idx)) ||
            (prev?.kind === 'string' &&
              hover?.kind === 'string' &&
              prev.stringIndex !== hover.stringIndex);

          if (changed) {
            hoverNormalRef.current = hover;
            if (externalHoverStringRef.current === null) {
              updateHoverHud(label);
            }
            scheduleFrame();
          }

          if (pointerRef.current.isPainting && s.normalTool !== 'rotate' && s.normalTool !== 'pan') {
            applyNormalAction(wx, wy, sx, sy, false, true);
          }
        }
      } else if (s.project.patternType === 'alpha') {
        const metrics = lastMetricsAlphaRef.current;
        let nextHover: AlphaHoverState = null;
        let hudText: string | null = null;

        if (metrics && s.alphaComp && s.alphaDiagramStyle === 'knots') {
          const hit = hitTestAlphaDiagram(metrics, s.alphaComp, wx, wy);
          if (hit?.kind === 'weft-tab') {
            nextHover = { kind: 'weft', colorId: hit.colorId };
            const info = getSwatchInfo(s.project.palette, hit.colorId);
            hudText = `İp ${info.label} · ${info.name}`;
          } else if (hit?.kind === 'warp') {
            nextHover = { kind: 'warp', col: hit.col };
            hudText = `Baz İp ${hit.col + 1}`;
          } else if (hit?.kind === 'cell') {
            nextHover = {
              kind: 'cell',
              row: hit.row,
              col: hit.col,
              colorId: hit.colorId,
            };
            const dir = hit.row % 2 === 0 ? '→' : '←';
            const info = getSwatchInfo(s.project.palette, hit.colorId);
            hudText = `Satır ${hit.row + 1} · Sütun ${hit.col + 1} · ${dir} (${info.label})`;
          }
        } else if (metrics) {
          const hit = hitTestAlphaGrid(metrics, wx, wy);
          if (hit) {
            const colorId =
              s.project.alpha?.grid[hit.row]?.[hit.col] ??
              s.project.alpha?.baseColorId ??
              '';
            nextHover = { kind: 'cell', row: hit.row, col: hit.col, colorId };
            const dir = hit.row % 2 === 0 ? '→' : '←';
            hudText = `Satır ${hit.row + 1} · Sütun ${hit.col + 1} · ${dir}`;
          }
        }

        if (!alphaHoverEquals(hoverAlphaStateRef.current, nextHover)) {
          hoverAlphaStateRef.current = nextHover;
          updateHoverHud(hudText);
          scheduleFrame();
        }
        if (pointerRef.current.isPainting) {
          applyAlphaAction(wx, wy, true);
        }
      }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (pointerRef.current.isPanning) {
        pointerRef.current.isPanning = false;
        e.currentTarget.style.cursor = pointerRef.current.spaceDown ? 'grab' : '';
      }
      pointerRef.current.isPainting = false;
      pointerRef.current.lastPaintKey = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    };

    const handlePointerLeave = () => {
      if (
        hoverNormalRef.current !== null ||
        hoverNormalPixelRef.current !== null ||
        hoverAlphaStateRef.current !== null
      ) {
        hoverNormalRef.current = null;
        hoverNormalPixelRef.current = null;
        hoverAlphaStateRef.current = null;
        if (externalHoverStringRef.current === null) {
          updateHoverHud(null);
        }
        scheduleFrame();
      }
    };

    const isPanMode =
      (project.patternType === 'alpha' && alphaTool === 'pan') ||
      (project.patternType === 'normal' && normalEditorStyle === 'pixels' && normalPixelTool === 'pan') ||
      (project.patternType === 'normal' && normalEditorStyle === 'knots' && normalTool === 'pan');

    const isEyedropperMode =
      (project.patternType === 'alpha' && alphaTool === 'eyedropper') ||
      (project.patternType === 'normal' &&
        normalEditorStyle === 'pixels' &&
        normalPixelTool === 'eyedropper');

    const activeNormalStringColor =
      stringPopover !== null
        ? project.normal?.initialStrings[stringPopover.stringIndex]
        : undefined;

    return (
      <div
        ref={containerRef}
        className="canvas-backdrop relative h-full w-full overflow-hidden select-none"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerLeave}
          onContextMenu={(e) => e.preventDefault()}
          className="block h-full w-full touch-none"
          style={{
            cursor: isPanMode
              ? 'grab'
              : isEyedropperMode
                ? 'crosshair'
                : 'pointer',
          }}
        />

        {/* Inline canvas popover when clicking a top A/B tab directly */}
        {stringPopover !== null && project.normal && (
          <div
            className="glass-elevated absolute z-30 w-52 rounded-xl p-2.5"
            style={{
              left: stringPopover.screenX,
              top: stringPopover.screenY,
              boxShadow: 'var(--shadow-lg)',
            }}
          >
            <div className="mb-2 flex items-center justify-between">
              <span
                className="font-mono-num text-[11px] font-semibold"
                style={{ color: 'var(--text-bright)' }}
              >
                İp {stringPopover.stringIndex + 1} Rengi
              </span>
              <button
                type="button"
                onClick={() => setStringPopover(null)}
                className="focus-ring flex h-6 w-6 cursor-pointer items-center justify-center rounded-md hover:bg-[var(--elevated-hover)]"
                aria-label="Kapat"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {project.palette.map((sw, sIdx) => {
                const letter = sw.label ?? getSwatchLetter(sIdx);
                const selected = sw.id === activeNormalStringColor;
                return (
                  <button
                    key={sw.id}
                    type="button"
                    onClick={() => {
                      setNormalStringColor(stringPopover.stringIndex, sw.id);
                      setStringPopover(null);
                    }}
                    title={`${letter} — ${sw.name}`}
                    className="focus-ring flex h-8 cursor-pointer items-center justify-center rounded-lg border text-[11px] font-bold transition-transform hover:scale-105"
                    style={{
                      backgroundColor: sw.hex,
                      color: getContrastArrowColor(sw.hex),
                      borderColor: selected ? 'var(--amber)' : 'rgba(31, 23, 16, 0.25)',
                      boxShadow: selected ? '0 0 0 2px var(--amber-surface-strong)' : 'none',
                    }}
                  >
                    {letter}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Bottom-left subtle shortcut hint */}
        <div
          className="glass-panel pointer-events-none absolute bottom-3 left-[76px] z-10 hidden items-center gap-2 rounded-full px-3 py-1 text-[11px] md:flex"
          style={{ color: 'var(--muted-soft)' }}
        >
          {project.patternType === 'normal' ? (
            normalEditorStyle === 'pixels' ? (
              <span>Sürükle: Renk boya · Sağ tık: Renk al · Boşluk+Sürükle: Kaydır · Tekerlek: Yakınlaştır</span>
            ) : (
              <span>Sağ tık: Düğüm döndür · Boşluk+Sürükle: Kaydır · Tekerlek: Yakınlaştır</span>
            )
          ) : (
            <span>Sürükle: Boya · Boşluk+Sürükle: Kaydır · Tekerlek: Yakınlaştır</span>
          )}
        </div>

        {/* Bottom-right glass HUD: live hover pill + zoom controls */}
        <div className="absolute right-3 bottom-3 z-20 flex flex-col items-end gap-2">
          <div
            ref={hoverPillRef}
            className="glass-panel pointer-events-none rounded-full px-3 py-1 transition-opacity duration-150"
            style={{
              opacity: 0,
              borderColor:
                project.patternType === 'normal'
                  ? 'var(--petrol-border)'
                  : 'var(--border-amber)',
            }}
          >
            <span
              ref={hoverTextRef}
              className="font-mono-num text-[11px] font-semibold"
              style={{
                color:
                  project.patternType === 'normal'
                    ? 'var(--petrol-ink)'
                    : 'var(--amber-text)',
              }}
            />
          </div>

          <div className="glass-panel flex items-center gap-1 rounded-full p-1">
            <button
              type="button"
              onClick={() => zoomBy(1 / 1.18)}
              title="Uzaklaştır"
              aria-label="Uzaklaştır"
              className="focus-ring flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-[var(--elevated-hover)]"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span
              ref={zoomTextRef}
              className="font-mono-num min-w-[46px] text-center text-[11px] font-semibold"
              style={{ color: 'var(--text-bright)' }}
            >
              100%
            </span>
            <button
              type="button"
              onClick={() => zoomBy(1.18)}
              title="Yakınlaştır"
              aria-label="Yakınlaştır"
              className="focus-ring flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-[var(--elevated-hover)]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <span
              className="mx-0.5 h-4 w-px"
              style={{ backgroundColor: 'var(--border-strong)' }}
            />
            <button
              type="button"
              onClick={fitView}
              title="Tuvale sığdır"
              className="focus-ring flex h-7 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-medium transition-colors hover:bg-[var(--elevated-hover)]"
              style={{ color: 'var(--text)' }}
            >
              <Maximize2 className="h-3 w-3" />
              <span>Sığdır</span>
            </button>
          </div>
        </div>
      </div>
    );
  },
);
