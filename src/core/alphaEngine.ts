import { getSwatchLetter } from '../data/palettes';
import type {
  AlphaComputation,
  AlphaKnotCell,
  AlphaPatternData,
  AlphaSymmetryMode,
  AlphaWeftThread,
  AlphaWeftWaypoint,
  ColorSwatch,
  YarnRequirement,
} from '../types/bracelet';

const FALLBACK_HEX = '#F2A900';

function buildPaletteLookup(palette: ColorSwatch[]): {
  byId: Map<string, { swatch: ColorSwatch; index: number; label: string }>;
  fallbackHex: string;
} {
  const byId = new Map<string, { swatch: ColorSwatch; index: number; label: string }>();
  palette.forEach((swatch, index) => {
    byId.set(swatch.id, {
      swatch,
      index,
      label: swatch.label ?? getSwatchLetter(index),
    });
  });
  return {
    byId,
    fallbackHex: palette[0]?.hex ?? FALLBACK_HEX,
  };
}

/**
 * Iterative, immutable flood fill on an Alpha pattern grid.
 * Returns a fresh row-major matrix copy without mutating the input grid.
 */
export function floodFillAlpha(
  grid: string[][],
  startRow: number,
  startCol: number,
  replacementColorId: string,
): string[][] {
  const rowCount = grid.length;
  if (rowCount === 0) return [];
  const colCount = grid[0]?.length ?? 0;
  if (colCount === 0) return grid.map((row) => row.slice());

  const next = grid.map((row) => row.slice());

  if (
    startRow < 0 ||
    startRow >= rowCount ||
    startCol < 0 ||
    startCol >= (next[startRow]?.length ?? 0)
  ) {
    return next;
  }

  const targetColorId = next[startRow][startCol];
  if (targetColorId === replacementColorId) {
    return next;
  }

  const queueRow: number[] = [startRow];
  const queueCol: number[] = [startCol];
  let head = 0;

  next[startRow][startCol] = replacementColorId;

  while (head < queueRow.length) {
    const r = queueRow[head];
    const c = queueCol[head];
    head += 1;

    const neighbors: Array<[number, number]> = [
      [r - 1, c],
      [r + 1, c],
      [r, c - 1],
      [r, c + 1],
    ];

    for (let i = 0; i < neighbors.length; i += 1) {
      const nr = neighbors[i][0];
      const nc = neighbors[i][1];
      if (nr < 0 || nr >= rowCount) continue;
      const rowRef = next[nr];
      if (!rowRef || nc < 0 || nc >= rowRef.length) continue;
      if (rowRef[nc] !== targetColorId) continue;

      rowRef[nc] = replacementColorId;
      queueRow.push(nr);
      queueCol.push(nc);
    }
  }

  return next;
}

/**
 * Estimates yarn requirements for an Alpha friendship bracelet.
 * Base color provides vertical core warp strands; weft/motif colors calculate
 * strand counts and weaving length including tying allowances.
 */
export function calculateAlphaYarn(
  alpha: AlphaPatternData,
  palette: ColorSwatch[],
  braceletLengthCm = 16,
): YarnRequirement[] {
  const { byId, fallbackHex } = buildPaletteLookup(palette);
  const counts = new Map<string, number>();

  for (let r = 0; r < alpha.rows; r += 1) {
    const row = alpha.grid[r];
    if (!row) continue;
    for (let c = 0; c < alpha.cols; c += 1) {
      const colorId = row[c] ?? alpha.baseColorId;
      counts.set(colorId, (counts.get(colorId) ?? 0) + 1);
    }
  }

  if (!counts.has(alpha.baseColorId)) {
    counts.set(alpha.baseColorId, 0);
  }

  const safeLengthCm = Math.max(8, braceletLengthCm);
  const tieAllowanceCm = 28;
  const baseWarpStrands = Math.max(1, alpha.cols);
  const approxRepeats = Math.max(1, Math.round((safeLengthCm * 5.2) / Math.max(1, alpha.rows)));
  const requirements: YarnRequirement[] = [];

  for (const [colorId, knotCount] of counts.entries()) {
    const entry = byId.get(colorId);
    const isBase = colorId === alpha.baseColorId;
    const hex = entry?.swatch.hex ?? fallbackHex;
    const name = entry?.swatch.name ?? colorId;
    const code = entry?.swatch.code;
    const label = entry?.label ?? '?';

    if (isBase) {
      // Vertical core strands + optional weft passes where base color fills background knots
      const scaledKnots = knotCount * approxRepeats;
      const coreCm = baseWarpStrands * (safeLengthCm + tieAllowanceCm);
      const weftCm = scaledKnots > 0 ? scaledKnots * 1.15 + tieAllowanceCm * 0.6 : 0;
      const estimatedCm = Math.round(coreCm + weftCm);
      requirements.push({
        colorId,
        hex,
        name,
        code,
        label,
        knotCount: scaledKnots,
        strandCount: baseWarpStrands,
        estimatedCm,
        estimatedMeters: Number((estimatedCm / 100).toFixed(2)),
        role: 'base',
      });
    } else {
      const scaledKnots = knotCount * approxRepeats;
      const strandCount = Math.max(1, Math.ceil(scaledKnots / 140));
      const estimatedCm = Math.round(scaledKnots * 1.45 + strandCount * (tieAllowanceCm * 0.9));
      requirements.push({
        colorId,
        hex,
        name,
        code,
        label,
        knotCount: scaledKnots,
        strandCount,
        estimatedCm,
        estimatedMeters: Number((estimatedCm / 100).toFixed(2)),
        role: 'motif',
      });
    }
  }

  requirements.sort((a, b) => {
    if (a.role === 'base' && b.role !== 'base') return -1;
    if (b.role === 'base' && a.role !== 'base') return 1;
    return b.knotCount - a.knotCount;
  });

  return requirements;
}

/**
 * Builds continuous weft thread paths in exact Alpha zig-zag weaving order:
 * - Base weft thread always enters from row 0 left and weaves back-and-forth across every row.
 * - Each motif color enters at its first zig-zag appearance row from the weaving pass side
 *   (opposite side or incremented tabSlot if occupied so side pills never collide).
 */
export function buildAlphaWeftThreads(
  cells: AlphaKnotCell[][],
  cols: number,
  baseColorId: string,
  palette: ColorSwatch[],
): AlphaWeftThread[] {
  const { byId, fallbackHex } = buildPaletteLookup(palette);
  const rows = cells.length;
  const threads: AlphaWeftThread[] = [];
  if (rows === 0 || cols === 0) return threads;

  // Base weft thread A: continuous zig-zag pass across every row
  const baseEntry = byId.get(baseColorId);
  const baseWaypoints: AlphaWeftWaypoint[] = [];
  for (let r = 0; r < rows; r += 1) {
    if (r % 2 === 0) {
      baseWaypoints.push({ row: r, col: 0 });
      if (cols > 1) baseWaypoints.push({ row: r, col: cols - 1 });
    } else {
      baseWaypoints.push({ row: r, col: cols - 1 });
      if (cols > 1) baseWaypoints.push({ row: r, col: 0 });
    }
  }
  threads.push({
    colorId: baseColorId,
    hex: baseEntry?.swatch.hex ?? fallbackHex,
    label: baseEntry?.label ?? 'A',
    isBase: true,
    entryRow: 0,
    entrySide: 'left',
    tabSlot: 0,
    waypoints: baseWaypoints,
  });

  // Collect motif waypoints in exact zig-zag weaving order
  const motifOrder: string[] = [];
  const motifWaypoints = new Map<string, AlphaWeftWaypoint[]>();
  for (let r = 0; r < rows; r += 1) {
    const rowCells = cells[r];
    if (!rowCells) continue;
    const isEven = r % 2 === 0;
    for (let step = 0; step < cols; step += 1) {
      const c = isEven ? step : cols - 1 - step;
      const cell = rowCells[c];
      if (!cell || cell.colorId === baseColorId) continue;
      let list = motifWaypoints.get(cell.colorId);
      if (!list) {
        list = [];
        motifWaypoints.set(cell.colorId, list);
        motifOrder.push(cell.colorId);
      }
      list.push({ row: r, col: c });
    }
  }

  // Assign non-overlapping (entryRow, entrySide, tabSlot) starting with row 0 left occupied by base
  const occupiedSlots = new Map<string, number>();
  occupiedSlots.set('0:left', 1);

  for (const colorId of motifOrder) {
    const waypoints = motifWaypoints.get(colorId);
    if (!waypoints || waypoints.length === 0) continue;

    const first = waypoints[0];
    const entryRow = first.row;
    const preferredSide: 'left' | 'right' = first.row % 2 === 0 ? 'left' : 'right';
    const oppositeSide: 'left' | 'right' = preferredSide === 'left' ? 'right' : 'left';

    const prefKey = `${entryRow}:${preferredSide}`;
    const oppKey = `${entryRow}:${oppositeSide}`;
    const prefCount = occupiedSlots.get(prefKey) ?? 0;
    const oppCount = occupiedSlots.get(oppKey) ?? 0;

    let entrySide: 'left' | 'right' = preferredSide;
    let tabSlot = prefCount;

    if (prefCount === 0) {
      entrySide = preferredSide;
      tabSlot = 0;
      occupiedSlots.set(prefKey, 1);
    } else if (oppCount === 0) {
      entrySide = oppositeSide;
      tabSlot = 0;
      occupiedSlots.set(oppKey, 1);
    } else {
      entrySide = preferredSide;
      tabSlot = prefCount;
      occupiedSlots.set(prefKey, prefCount + 1);
    }

    const entry = byId.get(colorId);
    threads.push({
      colorId,
      hex: entry?.swatch.hex ?? fallbackHex,
      label: entry?.label ?? '?',
      isBase: false,
      entryRow,
      entrySide,
      tabSlot,
      waypoints,
    });
  }

  return threads;
}

/**
 * Computes the complete row-major Alpha pattern metadata, including
 * zig-zag row pass directions, continuous weft threads, used color IDs, and yarn estimates.
 */
export function computeAlphaPattern(
  alpha: AlphaPatternData,
  palette: ColorSwatch[],
): AlphaComputation {
  const { byId, fallbackHex } = buildPaletteLookup(palette);
  const cols = Math.max(0, alpha.cols);
  const rows = Math.max(0, alpha.rows);

  const cells: AlphaKnotCell[][] = [];
  const usedSet = new Set<string>();
  const usedColorIds: string[] = [];

  for (let r = 0; r < rows; r += 1) {
    const srcRow = alpha.grid[r] ?? [];
    const direction: 'R' | 'L' = r % 2 === 0 ? 'R' : 'L';
    const rowCells: AlphaKnotCell[] = [];

    for (let c = 0; c < cols; c += 1) {
      const colorId = srcRow[c] ?? alpha.baseColorId;
      const hex = byId.get(colorId)?.swatch.hex ?? fallbackHex;

      if (!usedSet.has(colorId)) {
        usedSet.add(colorId);
        usedColorIds.push(colorId);
      }

      rowCells.push({
        row: r,
        col: c,
        colorId,
        hex,
        direction,
        isBase: colorId === alpha.baseColorId,
      });
    }

    cells.push(rowCells);
  }

  const weftThreads = buildAlphaWeftThreads(cells, cols, alpha.baseColorId, palette);

  return {
    cols,
    rows,
    baseColorId: alpha.baseColorId,
    cells,
    weftThreads,
    totalKnots: rows * cols,
    yarn: calculateAlphaYarn(alpha, palette),
    usedColorIds,
  };
}

/**
 * Generates clean symmetric Alpha pixel grids scaled to the active dimensions.
 */
export function generateAlphaSymmetryGrid(
  cols: number,
  rows: number,
  mode: AlphaSymmetryMode,
  baseColorId: string,
  primaryColorId: string,
  secondaryColorId?: string,
): string[][] {
  const safeCols = Math.max(4, Math.round(cols));
  const safeRows = Math.max(4, Math.round(rows));
  const secondary = secondaryColorId ?? primaryColorId;
  const centerX = (safeCols - 1) / 2;
  const centerY = (safeRows - 1) / 2;

  return Array.from({ length: safeRows }, (_, r) =>
    Array.from({ length: safeCols }, (_, c) => {
      if (mode === 'checker') {
        const block = Math.floor(r / 2) + Math.floor(c / 2);
        return block % 2 === 0 ? primaryColorId : baseColorId;
      }

      if (mode === 'chevron') {
        const dist = Math.floor(Math.abs(c - centerX));
        const band = (r + dist) % 6;
        if (band === 0 || band === 1) return primaryColorId;
        if (band === 3 && secondary !== primaryColorId) return secondary;
        return baseColorId;
      }

      if (mode === 'diamond') {
        const halfW = Math.max(2, Math.floor(safeCols / 2));
        const period = halfW * 2;
        const dx = Math.abs(c - centerX);
        const dy = Math.abs(((r + halfW) % period) - halfW);
        const manhattan = Math.round(dx + dy);
        if (manhattan === halfW - 1 || manhattan === halfW - 2) return primaryColorId;
        if (manhattan <= Math.max(0, halfW - 4) && secondary !== primaryColorId) return secondary;
        return baseColorId;
      }

      // Heart motif normalized to fit neatly inside the canvas
      const nx = (c - centerX) / Math.max(1.5, safeCols * 0.34);
      const ny = (centerY - r) / Math.max(1.5, safeRows * 0.3);
      const eq = Math.pow(nx * nx + ny * ny - 1, 3) - nx * nx * Math.pow(ny, 3);
      if (eq <= 0) {
        return secondary !== primaryColorId && Math.abs(eq) < 0.25 ? secondary : primaryColorId;
      }
      return baseColorId;
    }),
  );
}
