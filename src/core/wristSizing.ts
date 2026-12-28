import { getSwatchLetter } from '../data/palettes';
import { cloneProject } from '../data/presets';
import { computeAlphaPattern } from './alphaEngine';
import { computeNormalPattern, getNormalRowKnotCount } from './normalEngine';
import type {
  BraceletProject,
  BraceletSizingConfig,
  ColorSwatch,
  FullLengthBraceletPlan,
  KnotTensionPreset,
  NormalKnotType,
  StrandCutRequirement,
  YarnRequirement,
} from '../types/bracelet';

export const DEFAULT_BRACELET_SIZING: BraceletSizingConfig = {
  wristCm: 16.5,
  tieAllowanceCm: 32,
  tension: 'standard',
};

export const WRIST_SIZE_PRESETS = [
  { label: 'Çocuk', cm: 13 },
  { label: 'İnce', cm: 15 },
  { label: 'Standart', cm: 16.5 },
  { label: 'Orta', cm: 18 },
  { label: 'Geniş', cm: 20 },
] as const;

export const TIE_ALLOWANCE_PRESETS = [24, 32, 40] as const;

export interface TensionMetrics {
  label: string;
  rowsPerCm: number;
  activeKnotCm: number;
  passiveKnotCm: number;
  alphaWeftKnotCm: number;
  travelFactor: number;
}

export const TENSION_PRESETS: Record<KnotTensionPreset, TensionMetrics> = {
  tight: {
    label: 'Sıkı',
    rowsPerCm: 5.8,
    activeKnotCm: 1.05,
    passiveKnotCm: 0.1,
    alphaWeftKnotCm: 1.15,
    travelFactor: 1.12,
  },
  standard: {
    label: 'Standart',
    rowsPerCm: 5.2,
    activeKnotCm: 1.15,
    passiveKnotCm: 0.12,
    alphaWeftKnotCm: 1.25,
    travelFactor: 1.15,
  },
  loose: {
    label: 'Gevşek',
    rowsPerCm: 4.5,
    activeKnotCm: 1.3,
    passiveKnotCm: 0.14,
    alphaWeftKnotCm: 1.4,
    travelFactor: 1.18,
  },
};

const MIN_TARGET_ROWS = 4;
const MAX_TARGET_ROWS = 240;

function roundCutCm(rawCm: number): number {
  return Math.max(20, Math.ceil((rawCm * 1.05) / 5) * 5);
}

function buildPaletteMeta(palette: ColorSwatch[]): {
  byId: Map<string, { swatch: ColorSwatch; label: string }>;
  fallback: { hex: string; name: string; label: string };
} {
  const byId = new Map<string, { swatch: ColorSwatch; label: string }>();
  palette.forEach((swatch, index) => {
    byId.set(swatch.id, {
      swatch,
      label: swatch.label ?? getSwatchLetter(index),
    });
  });
  const first = palette[0];
  return {
    byId,
    fallback: {
      hex: first?.hex ?? '#F2A900',
      name: first?.name ?? 'İp',
      label: first?.label ?? 'A',
    },
  };
}

/**
 * Clamps and fills defaults for a project's wrist-sizing configuration.
 */
export function normalizeBraceletSizing(
  sizing?: Partial<BraceletSizingConfig>,
): BraceletSizingConfig {
  const rawWrist = sizing?.wristCm ?? DEFAULT_BRACELET_SIZING.wristCm;
  const wristCm = Number.isFinite(rawWrist)
    ? Math.max(10, Math.min(26, Math.round(rawWrist * 2) / 2))
    : DEFAULT_BRACELET_SIZING.wristCm;

  const rawTie = sizing?.tieAllowanceCm ?? DEFAULT_BRACELET_SIZING.tieAllowanceCm;
  const tieAllowanceCm = Number.isFinite(rawTie)
    ? Math.max(16, Math.min(50, Math.round(rawTie)))
    : DEFAULT_BRACELET_SIZING.tieAllowanceCm;

  const tension: KnotTensionPreset =
    sizing?.tension === 'tight' ||
    sizing?.tension === 'standard' ||
    sizing?.tension === 'loose'
      ? sizing.tension
      : DEFAULT_BRACELET_SIZING.tension;

  return { wristCm, tieAllowanceCm, tension };
}

/**
 * Expands a Normal or Alpha project non-cyclically to an exact even row count
 * (`repeatCount: 1`), preserving Normal row parity even when the source pattern
 * has an odd number of rows.
 */
export function expandProjectToRowCount(
  project: BraceletProject,
  targetRows: number,
): BraceletProject {
  const rounded = Math.round(Number.isFinite(targetRows) ? targetRows : MIN_TARGET_ROWS);
  const clamped = Math.max(MIN_TARGET_ROWS, Math.min(MAX_TARGET_ROWS, rounded));
  const safeRows = clamped % 2 === 1 ? Math.min(MAX_TARGET_ROWS, clamped + 1) : clamped;

  return expandExactRows(project, safeRows);
}

// A printed repeat can have an odd row count or exceed the wrist sizing limit.
function expandExactRows(project: BraceletProject, safeRows: number): BraceletProject {
  const next = cloneProject(project);
  next.repeatCount = 1;

  if (next.patternType === 'normal' && next.normal && next.normal.rows > 0) {
    const baseRows = next.normal.rows;
    const isOddBase = baseRows % 2 === 1;
    const stringCount = next.normal.stringCount;
    const expandedKnots: NormalKnotType[][] = [];

    for (let r = 0; r < safeRows; r += 1) {
      const srcRow = next.normal.knots[r % baseRows] ?? [];
      if (!isOddBase) {
        expandedKnots.push(srcRow.slice());
      } else {
        const expected = getNormalRowKnotCount(stringCount, r);
        expandedKnots.push(
          Array.from({ length: expected }, (_, idx) => srcRow[idx] ?? 'FBK'),
        );
      }
    }

    next.normal = {
      ...next.normal,
      rows: safeRows,
      knots: expandedKnots,
    };
  } else if (next.patternType === 'alpha' && next.alpha && next.alpha.rows > 0) {
    const baseRows = next.alpha.rows;
    const baseColorId = next.alpha.baseColorId;
    const cols = next.alpha.cols;
    const expandedGrid: string[][] = [];

    for (let r = 0; r < safeRows; r += 1) {
      const srcRow = next.alpha.grid[r % baseRows] ?? [];
      expandedGrid.push(
        Array.from({ length: cols }, (_, c) => srcRow[c] ?? baseColorId),
      );
    }

    next.alpha = {
      ...next.alpha,
      rows: safeRows,
      grid: expandedGrid,
    };
  }

  return next;
}

/**
 * Computes exact full-length target rows, a standalone non-cycling pattern
 * project, individual strand/column cut lengths in cm, and aggregated color
 * yarn totals for the given wrist size, tying allowance, and knot tension.
 */
export function calculateFullLengthBraceletPlan(
  project: BraceletProject,
  sizingInput?: Partial<BraceletSizingConfig>,
): FullLengthBraceletPlan {
  const sizing = normalizeBraceletSizing(sizingInput ?? project.sizing);
  const preset = TENSION_PRESETS[sizing.tension];

  const rawTarget = Math.max(MIN_TARGET_ROWS, Math.round(sizing.wristCm * preset.rowsPerCm));
  const targetRows = Math.min(
    MAX_TARGET_ROWS,
    rawTarget % 2 === 1 ? rawTarget + 1 : rawTarget,
  );
  return planRows(project, sizing, targetRows);
}

export function calculateRepeatPlan(project: BraceletProject, repeats: number): FullLengthBraceletPlan {
  const rows = project[project.patternType]?.rows;
  if (!rows || !Number.isInteger(repeats) || repeats < 1 || repeats > 12) {
    throw new Error('Şablon veya tekrar sayısı geçersiz.');
  }
  return planRows(project, normalizeBraceletSizing(project.sizing), rows * repeats);
}

function planRows(
  project: BraceletProject,
  sizing: BraceletSizingConfig,
  targetRows: number,
): FullLengthBraceletPlan {
  const paletteMeta = buildPaletteMeta(project.palette);
  const preset = TENSION_PRESETS[sizing.tension];
  const actualLengthCm = Number((targetRows / preset.rowsPerCm).toFixed(1));

  const baseRows = Math.max(
    1,
    project.patternType === 'normal'
      ? (project.normal?.rows ?? 1)
      : (project.alpha?.rows ?? 1),
  );
  const fullRepeats = Math.floor(targetRows / baseRows);
  const remainderRows = targetRows % baseRows;
  const repeatCountToCover = Math.max(1, Math.ceil(targetRows / baseRows));

  const fullProject = expandExactRows(project, targetRows);
  fullProject.sizing = { ...sizing };

  const strandCuts: StrandCutRequirement[] = [];
  const colorTotals: YarnRequirement[] = [];
  let totalKnots = 0;

  if (fullProject.patternType === 'normal' && fullProject.normal) {
    const fullComp = computeNormalPattern(fullProject.normal, fullProject.palette);
    const stringCount = fullComp.stringCount;
    const activeCounts = new Int32Array(stringCount);
    const passiveCounts = new Int32Array(stringCount);

    for (let r = 0; r < fullComp.knots.length; r += 1) {
      const row = fullComp.knots[r];
      for (let i = 0; i < row.length; i += 1) {
        const knot = row[i];
        totalKnots += 1;
        if (knot.winnerStringIndex >= 0 && knot.winnerStringIndex < stringCount) {
          activeCounts[knot.winnerStringIndex] += 1;
        }
        if (
          knot.leftStringIndex >= 0 &&
          knot.leftStringIndex < stringCount &&
          knot.leftStringIndex !== knot.winnerStringIndex
        ) {
          passiveCounts[knot.leftStringIndex] += 1;
        }
        if (
          knot.rightStringIndex >= 0 &&
          knot.rightStringIndex < stringCount &&
          knot.rightStringIndex !== knot.winnerStringIndex
        ) {
          passiveCounts[knot.rightStringIndex] += 1;
        }
      }
    }

    const byColor = new Map<string, YarnRequirement>();

    for (let s = 0; s < stringCount; s += 1) {
      const colorId = fullComp.initialStrings[s] ?? fullProject.palette[0]?.id ?? 'default';
      const entry = paletteMeta.byId.get(colorId);
      const hex = entry?.swatch.hex ?? paletteMeta.fallback.hex;
      const name = entry?.swatch.name ?? colorId;
      const code = entry?.swatch.code;
      const label = entry?.label ?? paletteMeta.fallback.label;
      const activeKnots = activeCounts[s];
      const passiveKnots = passiveCounts[s];

      const rawCm =
        actualLengthCm * preset.travelFactor +
        activeKnots * preset.activeKnotCm +
        passiveKnots * preset.passiveKnotCm +
        sizing.tieAllowanceCm;
      const cutLengthCm = roundCutCm(rawCm);

      strandCuts.push({
        strandNumber: s + 1,
        colorId,
        hex,
        name,
        code,
        label,
        role: 'strand',
        activeKnots,
        passiveKnots,
        cutLengthCm,
        foldedLoopCm: cutLengthCm * 2,
      });

      const existing = byColor.get(colorId);
      if (existing) {
        existing.strandCount += 1;
        existing.knotCount += activeKnots;
        existing.estimatedCm += cutLengthCm;
        existing.estimatedMeters = Number((existing.estimatedCm / 100).toFixed(2));
      } else {
        byColor.set(colorId, {
          colorId,
          hex,
          name,
          code,
          label,
          knotCount: activeKnots,
          strandCount: 1,
          estimatedCm: cutLengthCm,
          estimatedMeters: Number((cutLengthCm / 100).toFixed(2)),
          role: 'strand',
        });
      }
    }

    for (const item of byColor.values()) {
      colorTotals.push(item);
    }
    colorTotals.sort(
      (a, b) => b.strandCount - a.strandCount || b.knotCount - a.knotCount,
    );
  } else if (fullProject.patternType === 'alpha' && fullProject.alpha) {
    const fullComp = computeAlphaPattern(fullProject.alpha, fullProject.palette);
    const cols = fullProject.alpha.cols;
    const baseColorId = fullProject.alpha.baseColorId;
    const baseEntry = paletteMeta.byId.get(baseColorId);
    const baseHex = baseEntry?.swatch.hex ?? paletteMeta.fallback.hex;
    const baseName = baseEntry?.swatch.name ?? baseColorId;
    const baseCode = baseEntry?.swatch.code;
    const baseLabel = baseEntry?.label ?? paletteMeta.fallback.label;

    const warpCutCm = roundCutCm(actualLengthCm * 1.1 + sizing.tieAllowanceCm);
    for (let c = 0; c < cols; c += 1) {
      strandCuts.push({
        strandNumber: c + 1,
        colorId: baseColorId,
        hex: baseHex,
        name: baseName,
        code: baseCode,
        label: baseLabel,
        role: 'base',
        activeKnots: 0,
        passiveKnots: fullComp.rows,
        cutLengthCm: warpCutCm,
        foldedLoopCm: warpCutCm * 2,
      });
    }

    const knotCounts = new Map<string, number>();
    for (let r = 0; r < fullProject.alpha.rows; r += 1) {
      const row = fullProject.alpha.grid[r];
      if (!row) continue;
      for (let c = 0; c < cols; c += 1) {
        const colorId = row[c] ?? baseColorId;
        knotCounts.set(colorId, (knotCounts.get(colorId) ?? 0) + 1);
        totalKnots += 1;
      }
    }

    let weftIndex = 0;
    let baseWeftCm = 0;
    const baseKnotCount = knotCounts.get(baseColorId) ?? 0;

    for (const [colorId, knotCount] of knotCounts.entries()) {
      if (knotCount <= 0) continue;
      const entry = paletteMeta.byId.get(colorId);
      const hex = entry?.swatch.hex ?? paletteMeta.fallback.hex;
      const name = entry?.swatch.name ?? colorId;
      const code = entry?.swatch.code;
      const label = entry?.label ?? paletteMeta.fallback.label;
      const weftCutCm = roundCutCm(
        knotCount * preset.alphaWeftKnotCm + sizing.tieAllowanceCm * 0.85,
      );

      strandCuts.push({
        strandNumber: cols + weftIndex + 1,
        colorId,
        hex,
        name,
        code,
        label,
        role: 'motif',
        activeKnots: knotCount,
        passiveKnots: 0,
        cutLengthCm: weftCutCm,
        foldedLoopCm: weftCutCm * 2,
      });
      weftIndex += 1;

      if (colorId === baseColorId) {
        baseWeftCm = weftCutCm;
      } else {
        colorTotals.push({
          colorId,
          hex,
          name,
          code,
          label,
          knotCount,
          strandCount: Math.max(1, Math.ceil(knotCount / 140)),
          estimatedCm: weftCutCm,
          estimatedMeters: Number((weftCutCm / 100).toFixed(2)),
          role: 'motif',
        });
      }
    }

    const baseTotalCm = cols * warpCutCm + baseWeftCm;
    colorTotals.unshift({
      colorId: baseColorId,
      hex: baseHex,
      name: baseName,
      code: baseCode,
      label: baseLabel,
      knotCount: baseKnotCount,
      strandCount: cols,
      estimatedCm: baseTotalCm,
      estimatedMeters: Number((baseTotalCm / 100).toFixed(2)),
      role: 'base',
    });

    colorTotals.sort((a, b) => {
      if (a.role === 'base' && b.role !== 'base') return -1;
      if (b.role === 'base' && a.role !== 'base') return 1;
      return b.knotCount - a.knotCount;
    });
  }

  const totalCm = strandCuts.reduce((sum, item) => sum + item.cutLengthCm, 0);
  const totalMeters = Number((totalCm / 100).toFixed(2));
  const estimatedSkeins = colorTotals.reduce(
    (total, color) => total + Math.ceil(color.estimatedMeters / 8),
    0,
  );

  return {
    wristCm: sizing.wristCm,
    tieAllowanceCm: sizing.tieAllowanceCm,
    tension: sizing.tension,
    rowsPerCm: preset.rowsPerCm,
    targetRows,
    actualLengthCm,
    baseRows,
    fullRepeats,
    remainderRows,
    repeatCountToCover,
    fullProject,
    strandCuts,
    colorTotals,
    totalKnots,
    totalCm,
    totalMeters,
    estimatedSkeins,
  };
}
