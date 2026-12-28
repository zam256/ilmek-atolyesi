import { getSwatchLetter } from '../data/palettes';
import type {
  ColorSwatch,
  NormalComputation,
  NormalEdgeSegment,
  NormalKnotResult,
  NormalKnotType,
  NormalLoopAnalysis,
  NormalLoopClosureResult,
  NormalLoopClosureStrategy,
  NormalPatternData,
  NormalSegment,
  NormalStringPath,
  NormalSymmetryMode,
  YarnRequirement,
} from '../types/bracelet';

const FALLBACK_HEX = '#F2A900';

const KNOT_CYCLE: Record<NormalKnotType, NormalKnotType> = {
  FK: 'BK',
  BK: 'FBK',
  FBK: 'BFK',
  BFK: 'FK',
};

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

export function getNormalRowKnotCount(stringCount: number, row: number): number {
  if (stringCount < 2) return 0;
  return row % 2 === 0
    ? Math.floor(stringCount / 2)
    : Math.floor((stringCount - 1) / 2);
}

/**
 * Cycles knot type: FK -> BK -> FBK -> BFK -> FK.
 */
export function cycleNormalKnot(current: NormalKnotType): NormalKnotType {
  return KNOT_CYCLE[current] ?? 'FK';
}

interface KnotRuleResult {
  winnerSide: 'left' | 'right';
  primaryDir: 'R' | 'L';
  secondaryDir?: 'R' | 'L';
  swaps: boolean;
  leftRole: 'over' | 'under' | 'turn';
  rightRole: 'over' | 'under' | 'turn';
}

function resolveKnotRule(knotType: NormalKnotType): KnotRuleResult {
  switch (knotType) {
    case 'FK':
      return {
        winnerSide: 'left',
        primaryDir: 'R',
        swaps: true,
        leftRole: 'over',
        rightRole: 'under',
      };
    case 'BK':
      return {
        winnerSide: 'right',
        primaryDir: 'L',
        swaps: true,
        leftRole: 'under',
        rightRole: 'over',
      };
    case 'FBK':
      return {
        winnerSide: 'left',
        primaryDir: 'R',
        secondaryDir: 'L',
        swaps: false,
        leftRole: 'turn',
        rightRole: 'under',
      };
    case 'BFK':
      return {
        winnerSide: 'right',
        primaryDir: 'L',
        secondaryDir: 'R',
        swaps: false,
        leftRole: 'under',
        rightRole: 'turn',
      };
  }
}

/**
 * Computes the complete Normal friendship bracelet diagram state:
 * tracks BOTH current color IDs and original top slot index (`originIndices`)
 * so every individual string can be traced continuously even with duplicate colors.
 */
export function computeNormalPattern(
  normal: NormalPatternData,
  palette: ColorSwatch[],
): NormalComputation {
  const { byId, fallbackHex } = buildPaletteLookup(palette);
  const stringCount = Math.max(0, normal.stringCount);
  const rows = Math.max(0, normal.rows);
  const defaultColorId = normal.initialStrings[0] ?? palette[0]?.id ?? 'default';

  const initialStrings: string[] = Array.from(
    { length: stringCount },
    (_, i) => normal.initialStrings[i] ?? defaultColorId,
  );

  const currentColors = initialStrings.slice();
  const originIndices = Array.from({ length: stringCount }, (_, i) => i);

  const rowStates: string[][] = [currentColors.slice()];
  const knots: NormalKnotResult[][] = [];
  const segments: NormalSegment[] = [];
  const edgeSegments: NormalEdgeSegment[] = [];

  const stringPaths: NormalStringPath[] = initialStrings.map((colorId, idx) => {
    const entry = byId.get(colorId);
    return {
      stringIndex: idx,
      colorId,
      hex: entry?.swatch.hex ?? fallbackHex,
      label: entry?.label ?? getSwatchLetter(idx),
      points: [{ row: 0, col: idx, role: 'start' }],
    };
  });

  let totalKnots = 0;

  for (let row = 0; row < rows; row += 1) {
    const isEven = row % 2 === 0;
    const knotCount = getNormalRowKnotCount(stringCount, row);
    const usedCols = new Set<number>();
    const rowKnots: NormalKnotResult[] = [];
    const nextColors = currentColors.slice();
    const nextOrigins = originIndices.slice();

    for (let idx = 0; idx < knotCount; idx += 1) {
      const leftCol = isEven ? idx * 2 : idx * 2 + 1;
      const rightCol = leftCol + 1;
      usedCols.add(leftCol);
      usedCols.add(rightCol);

      const knotType: NormalKnotType = normal.knots[row]?.[idx] ?? 'FK';
      const rule = resolveKnotRule(knotType);

      const leftColorId = currentColors[leftCol];
      const rightColorId = currentColors[rightCol];
      const leftHex = byId.get(leftColorId)?.swatch.hex ?? fallbackHex;
      const rightHex = byId.get(rightColorId)?.swatch.hex ?? fallbackHex;
      const leftStringIndex = originIndices[leftCol];
      const rightStringIndex = originIndices[rightCol];

      const isLeftWinner = rule.winnerSide === 'left';
      const winnerColorId = isLeftWinner ? leftColorId : rightColorId;
      const winnerHex = isLeftWinner ? leftHex : rightHex;
      const winnerStringIndex = isLeftWinner ? leftStringIndex : rightStringIndex;

      rowKnots.push({
        row,
        idx,
        knotType,
        leftCol,
        rightCol,
        leftColorId,
        rightColorId,
        leftHex,
        rightHex,
        leftStringIndex,
        rightStringIndex,
        winnerColorId,
        winnerHex,
        winnerStringIndex,
        primaryDir: rule.primaryDir,
        secondaryDir: rule.secondaryDir,
        swaps: rule.swaps,
      });

      const leftToCol = rule.swaps ? rightCol : leftCol;
      const rightToCol = rule.swaps ? leftCol : rightCol;

      segments.push({
        stringIndex: leftStringIndex,
        colorId: leftColorId,
        hex: leftHex,
        fromRow: row,
        fromCol: leftCol,
        toRow: row + 1,
        toCol: leftToCol,
        knotRow: row,
        knotIdx: idx,
        role: rule.leftRole,
      });

      segments.push({
        stringIndex: rightStringIndex,
        colorId: rightColorId,
        hex: rightHex,
        fromRow: row,
        fromCol: rightCol,
        toRow: row + 1,
        toCol: rightToCol,
        knotRow: row,
        knotIdx: idx,
        role: rule.rightRole,
      });

      stringPaths[leftStringIndex]?.points.push({
        row: row + 1,
        col: leftToCol,
        knotRow: row,
        knotIdx: idx,
        role: rule.leftRole === 'turn' ? 'over' : rule.leftRole,
      });

      stringPaths[rightStringIndex]?.points.push({
        row: row + 1,
        col: rightToCol,
        knotRow: row,
        knotIdx: idx,
        role: rule.rightRole === 'turn' ? 'over' : rule.rightRole,
      });

      if (rule.swaps) {
        nextColors[leftCol] = rightColorId;
        nextColors[rightCol] = leftColorId;
        nextOrigins[leftCol] = rightStringIndex;
        nextOrigins[rightCol] = leftStringIndex;
      } else {
        nextColors[leftCol] = leftColorId;
        nextColors[rightCol] = rightColorId;
        nextOrigins[leftCol] = leftStringIndex;
        nextOrigins[rightCol] = rightStringIndex;
      }

      totalKnots += 1;
    }

    // Handle resting edge strings (e.g. col 0 and last col on odd 0-based rows, or last col on even rows with odd stringCount)
    for (let col = 0; col < stringCount; col += 1) {
      if (usedCols.has(col)) continue;
      const colorId = currentColors[col];
      const hex = byId.get(colorId)?.swatch.hex ?? fallbackHex;
      const stringIndex = originIndices[col];
      const side: 'left' | 'right' = col === 0 ? 'left' : 'right';

      edgeSegments.push({
        row,
        side,
        col,
        colorId,
        hex,
        stringIndex,
      });

      segments.push({
        stringIndex,
        colorId,
        hex,
        fromRow: row,
        fromCol: col,
        toRow: row + 1,
        toCol: col,
        knotRow: row,
        knotIdx: -1,
        role: 'edge',
      });

      stringPaths[stringIndex]?.points.push({
        row: row + 1,
        col,
        role: 'edge',
      });
    }

    for (let i = 0; i < stringCount; i += 1) {
      currentColors[i] = nextColors[i];
      originIndices[i] = nextOrigins[i];
    }

    knots.push(rowKnots);
    rowStates.push(currentColors.slice());
  }

  // Mark terminal points cleanly as 'end' if no knots exist or keep final row reachable
  for (let i = 0; i < stringPaths.length; i += 1) {
    const pts = stringPaths[i].points;
    if (pts.length > 0 && pts[pts.length - 1].role === 'start' && rows === 0) {
      pts[pts.length - 1].role = 'end';
    }
  }

  const finalStrings = currentColors.slice();
  const isRepeating =
    finalStrings.length === initialStrings.length &&
    finalStrings.every((c, i) => c === initialStrings[i]);

  return {
    stringCount,
    rows,
    initialStrings,
    finalStrings,
    rowStates,
    knots,
    segments,
    edgeSegments,
    stringPaths,
    totalKnots,
    yarn: calculateNormalYarnFromComputation(initialStrings, knots, palette),
    isRepeating,
  };
}

/**
 * Computes how many pattern repeats are needed before the ending strand color order
 * matches the starting order again. Returns null if > maxRepeats.
 */
export function getRepeatCycleCount(
  normal: NormalPatternData,
  _palette?: ColorSwatch[],
  maxRepeats = 12,
): number | null {
  const stringCount = Math.max(0, normal.stringCount);
  if (stringCount === 0 || normal.rows <= 0) return 1;

  // Build permutation of one repeat
  const perm = Array.from({ length: stringCount }, (_, i) => i);
  for (let row = 0; row < normal.rows; row += 1) {
    const isEven = row % 2 === 0;
    const knotCount = getNormalRowKnotCount(stringCount, row);
    for (let idx = 0; idx < knotCount; idx += 1) {
      const leftCol = isEven ? idx * 2 : idx * 2 + 1;
      const rightCol = leftCol + 1;
      const knotType: NormalKnotType = normal.knots[row]?.[idx] ?? 'FK';
      if (knotType === 'FK' || knotType === 'BK') {
        const tmp = perm[leftCol];
        perm[leftCol] = perm[rightCol];
        perm[rightCol] = tmp;
      }
    }
  }

  const initial = Array.from(
    { length: stringCount },
    (_, i) => normal.initialStrings[i] ?? '',
  );
  let state = initial.slice();

  for (let repeat = 1; repeat <= maxRepeats; repeat += 1) {
    const next = new Array<string>(stringCount);
    for (let col = 0; col < stringCount; col += 1) {
      next[col] = state[perm[col]];
    }
    state = next;
    let matches = true;
    for (let col = 0; col < stringCount; col += 1) {
      if (state[col] !== initial[col]) {
        matches = false;
        break;
      }
    }
    if (matches) return repeat;
  }

  return null;
}

function makeNeutralNormalRow(stringCount: number, rowIndex: number): NormalKnotType[] {
  const isEven = rowIndex % 2 === 0;
  const knotCount = getNormalRowKnotCount(stringCount, rowIndex);
  const row: NormalKnotType[] = [];
  for (let idx = 0; idx < knotCount; idx += 1) {
    const leftCol = isEven ? idx * 2 : idx * 2 + 1;
    row.push(leftCol + 0.5 < stringCount / 2 ? 'FBK' : 'BFK');
  }
  return row;
}

function invertMirrorKnot(knotType: NormalKnotType): NormalKnotType {
  if (knotType === 'FK') return 'BK';
  if (knotType === 'BK') return 'FK';
  return knotType;
}

/**
 * Repeats a Normal pattern `repeatCount` times while protecting row parity for
 * odd-row patterns so row knot counts always match `getNormalRowKnotCount`.
 */
export function expandNormalPattern(
  normal: NormalPatternData,
  repeatCount: number,
): { pattern: NormalPatternData; parityAdjusted: boolean } {
  const safeRepeats = Math.max(1, Math.min(12, Math.floor(repeatCount || 1)));
  if (safeRepeats <= 1 || normal.rows <= 0) {
    return {
      pattern: {
        stringCount: normal.stringCount,
        rows: normal.rows,
        initialStrings: normal.initialStrings.slice(),
        knots: normal.knots.map((row) => row.slice()),
      },
      parityAdjusted: false,
    };
  }

  const baseRows = normal.rows;
  const isOddRows = baseRows % 2 === 1;
  const repeatedKnots: NormalKnotType[][] = [];

  for (let rep = 0; rep < safeRepeats; rep += 1) {
    for (let r = 0; r < baseRows; r += 1) {
      const srcRow = normal.knots[r] ?? [];
      if (!isOddRows) {
        repeatedKnots.push(srcRow.slice());
      } else {
        const outRow = rep * baseRows + r;
        const expected = getNormalRowKnotCount(normal.stringCount, outRow);
        repeatedKnots.push(
          Array.from({ length: expected }, (_, idx) => srcRow[idx] ?? 'FBK'),
        );
      }
    }
  }

  return {
    pattern: {
      stringCount: normal.stringCount,
      rows: baseRows * safeRepeats,
      initialStrings: normal.initialStrings.slice(),
      knots: repeatedKnots,
    },
    parityAdjusted: isOddRows,
  };
}

/**
 * Analyzes whether a Normal pattern repeats seamlessly back to row 1.
 */
export function analyzeNormalLoop(
  normal: NormalPatternData,
  palette: ColorSwatch[],
  maxRepeats = 12,
): NormalLoopAnalysis {
  const comp = computeNormalPattern(normal, palette);
  const hasEvenRows = normal.rows > 0 && normal.rows % 2 === 0;
  const mismatchedIndices: number[] = [];
  for (let i = 0; i < comp.stringCount; i += 1) {
    if (comp.finalStrings[i] !== comp.initialStrings[i]) {
      mismatchedIndices.push(i);
    }
  }
  const totalStrandCount = comp.stringCount;
  const matchedStrandCount = Math.max(0, totalStrandCount - mismatchedIndices.length);
  const isColorOrderMatched = comp.isRepeating;
  const isSeamless = hasEvenRows && isColorOrderMatched;
  const cycleCount = hasEvenRows ? getRepeatCycleCount(normal, palette, maxRepeats) : null;

  return {
    hasEvenRows,
    isColorOrderMatched,
    isSeamless,
    cycleCount,
    matchedStrandCount,
    totalStrandCount,
    mismatchedIndices,
    initialStrings: comp.initialStrings.slice(),
    finalStrings: comp.finalStrings.slice(),
  };
}

/**
 * Appends the minimal transition bridge or exact mirror inverse rows needed so
 * the ending strand order and row parity match row 1 seamlessly.
 */
export function buildNormalLoopClosure(
  normal: NormalPatternData,
  palette: ColorSwatch[],
  strategy: NormalLoopClosureStrategy,
): NormalLoopClosureResult {
  const currentAnalysis = analyzeNormalLoop(normal, palette);
  if (currentAnalysis.isSeamless) {
    return {
      normal: {
        stringCount: normal.stringCount,
        rows: normal.rows,
        initialStrings: normal.initialStrings.slice(),
        knots: normal.knots.map((row) => row.slice()),
      },
      addedRows: 0,
      strategy,
      isSeamless: true,
    };
  }

  const N = Math.max(0, normal.stringCount);

  if (strategy === 'bridge') {
    const comp = computeNormalPattern(normal, palette);
    const current = comp.finalStrings.slice();
    const target = comp.initialStrings.slice();

    // Order-preserving FIFO target slot mapping avoids unnecessary swaps of identical colors
    const targetQueues = new Map<string, number[]>();
    for (let i = 0; i < target.length; i += 1) {
      const color = target[i];
      const q = targetQueues.get(color);
      if (q) {
        q.push(i);
      } else {
        targetQueues.set(color, [i]);
      }
    }
    const dest = current.map((color, fallbackIdx) => {
      const q = targetQueues.get(color);
      if (q && q.length > 0) return q.shift()!;
      return fallbackIdx;
    });

    const isMatched = () => current.every((c, i) => c === target[i]);
    const extraKnots: NormalKnotType[][] = [];
    let nextRow = normal.rows;
    const maxExtra = N + 4;

    while ((!isMatched() || nextRow % 2 !== 0) && extraKnots.length < maxExtra) {
      const isEven = nextRow % 2 === 0;
      const knotCount = getNormalRowKnotCount(N, nextRow);
      const rowKnots: NormalKnotType[] = [];

      for (let idx = 0; idx < knotCount; idx += 1) {
        const leftCol = isEven ? idx * 2 : idx * 2 + 1;
        const rightCol = leftCol + 1;
        if (dest[leftCol] > dest[rightCol]) {
          rowKnots.push(leftCol + 0.5 < N / 2 ? 'FK' : 'BK');
          const tmpDest = dest[leftCol];
          dest[leftCol] = dest[rightCol];
          dest[rightCol] = tmpDest;
          const tmpColor = current[leftCol];
          current[leftCol] = current[rightCol];
          current[rightCol] = tmpColor;
        } else {
          rowKnots.push(leftCol + 0.5 < N / 2 ? 'FBK' : 'BFK');
        }
      }

      extraKnots.push(rowKnots);
      nextRow += 1;
    }

    const nextNormal: NormalPatternData = {
      stringCount: normal.stringCount,
      rows: normal.rows + extraKnots.length,
      initialStrings: normal.initialStrings.slice(),
      knots: [...normal.knots.map((r) => r.slice()), ...extraKnots],
    };

    return {
      normal: nextNormal,
      addedRows: extraKnots.length,
      strategy,
      isSeamless: analyzeNormalLoop(nextNormal, palette).isSeamless,
    };
  }

  // Mirror closure: exact permutation inverse preserving row parity
  const R = normal.rows;
  const outKnots = normal.knots.map((row) => row.slice());
  const lastRow = R > 0 ? normal.knots[R - 1] ?? [] : [];
  const lastRowHasNoSwaps =
    R >= 2 && lastRow.every((k) => k === 'FBK' || k === 'BFK');

  if (lastRowHasNoSwaps) {
    for (let r = R - 2; r >= 0; r -= 1) {
      outKnots.push((normal.knots[r] ?? []).map(invertMirrorKnot));
    }
    if (outKnots.length % 2 !== 0) {
      outKnots.push(makeNeutralNormalRow(N, outKnots.length));
    }
  } else {
    outKnots.push(makeNeutralNormalRow(N, outKnots.length));
    for (let r = R - 1; r >= 0; r -= 1) {
      outKnots.push((normal.knots[r] ?? []).map(invertMirrorKnot));
    }
    outKnots.push(makeNeutralNormalRow(N, outKnots.length));
  }

  const nextNormal: NormalPatternData = {
    stringCount: normal.stringCount,
    rows: outKnots.length,
    initialStrings: normal.initialStrings.slice(),
    knots: outKnots,
  };

  return {
    normal: nextNormal,
    addedRows: Math.max(0, outKnots.length - normal.rows),
    strategy,
    isSeamless: analyzeNormalLoop(nextNormal, palette).isSeamless,
  };
}

/**
 * Generates clean symmetric knot matrices for Normal friendship bracelets.
 */
export function generateSymmetryKnots(
  stringCount: number,
  rows: number,
  mode: NormalSymmetryMode,
): NormalKnotType[][] {
  const safeCount = Math.max(2, stringCount);
  const safeRows = Math.max(1, rows);
  const matrix: NormalKnotType[][] = [];

  if (mode === 'chevron' || mode === 'reverse-chevron') {
    const isReverse = mode === 'reverse-chevron';
    for (let r = 0; r < safeRows; r += 1) {
      const knotCount = getNormalRowKnotCount(safeCount, r);
      const row: NormalKnotType[] = [];
      const half = knotCount / 2;

      for (let i = 0; i < knotCount; i += 1) {
        if (i + 0.5 < half) {
          row.push(isReverse ? 'BK' : 'FK');
        } else if (i + 0.5 > half) {
          row.push(isReverse ? 'FK' : 'BK');
        } else {
          row.push(isReverse ? 'BK' : 'FK');
        }
      }
      matrix.push(row);
    }
    return matrix;
  }

  if (mode === 'candy-stripe') {
    for (let r = 0; r < safeRows; r += 1) {
      const knotCount = getNormalRowKnotCount(safeCount, r);
      matrix.push(Array.from({ length: knotCount }, () => 'FK'));
    }
    return matrix;
  }

  if (mode === 'wave') {
    const halfPeriod = Math.max(2, Math.floor(safeRows / 2));
    const cycleLen = halfPeriod * 2;
    for (let r = 0; r < safeRows; r += 1) {
      const knotCount = getNormalRowKnotCount(safeCount, r);
      const phase = r % cycleLen;
      let knotType: NormalKnotType;
      if (phase < halfPeriod - 1) {
        knotType = 'FK';
      } else if (phase === halfPeriod - 1) {
        knotType = 'FBK';
      } else if (phase < cycleLen - 1) {
        knotType = 'BK';
      } else {
        knotType = 'BFK';
      }
      matrix.push(Array.from({ length: knotCount }, () => knotType));
    }
    return matrix;
  }

  if (mode === 'hourglass') {
    const halfPeriod = Math.max(2, Math.floor(safeRows / 2));
    const cycleLen = halfPeriod * 2;
    for (let r = 0; r < safeRows; r += 1) {
      const knotCount = getNormalRowKnotCount(safeCount, r);
      const half = knotCount / 2;
      const phase = r % cycleLen;
      const row: NormalKnotType[] = [];
      for (let i = 0; i < knotCount; i += 1) {
        const isLeft = i + 0.5 < half;
        if (phase < halfPeriod - 1) {
          row.push(isLeft ? 'FK' : 'BK');
        } else if (phase === halfPeriod - 1) {
          row.push(isLeft ? 'FBK' : 'BFK');
        } else if (phase < cycleLen - 1) {
          row.push(isLeft ? 'BK' : 'FK');
        } else {
          row.push(isLeft ? 'BFK' : 'FBK');
        }
      }
      matrix.push(row);
    }
    return matrix;
  }

  if (mode === 'basket') {
    for (let r = 0; r < safeRows; r += 1) {
      const knotCount = getNormalRowKnotCount(safeCount, r);
      const phase = r % 4;
      const row: NormalKnotType[] = [];
      for (let i = 0; i < knotCount; i += 1) {
        const isEvenIdx = i % 2 === 0;
        if (phase === 0) {
          row.push(isEvenIdx ? 'FBK' : 'BFK');
        } else if (phase === 1) {
          row.push(isEvenIdx ? 'FK' : 'BK');
        } else if (phase === 2) {
          row.push(isEvenIdx ? 'BFK' : 'FBK');
        } else {
          row.push(isEvenIdx ? 'BK' : 'FK');
        }
      }
      matrix.push(row);
    }
    return matrix;
  }

  if (mode === 'heart') {
    const halfPeriod = Math.max(2, Math.floor(safeRows / 2));
    const cycleLen = halfPeriod * 2;
    for (let r = 0; r < safeRows; r += 1) {
      const knotCount = getNormalRowKnotCount(safeCount, r);
      const half = knotCount / 2;
      const quarter = half / 2;
      const phase = r % cycleLen;
      const row: NormalKnotType[] = [];
      for (let i = 0; i < knotCount; i += 1) {
        const pos = i + 0.5;
        const isLeftHalf = pos < half;
        if (phase < halfPeriod - 1) {
          // Double top arch lobes expanding from 1/4 and 3/4 axes
          if (isLeftHalf) {
            row.push(pos < quarter ? 'BK' : 'FK');
          } else {
            row.push(pos < half + quarter ? 'BK' : 'FK');
          }
        } else if (phase === halfPeriod - 1) {
          // Crisp heart waist
          row.push(isLeftHalf ? 'FBK' : 'BFK');
        } else {
          // Tapered V heart point
          row.push(isLeftHalf ? 'FK' : 'BK');
        }
      }
      matrix.push(row);
    }
    return matrix;
  }

  // Diamond mode: nested diamonds expanding outward then contracting inward
  const diamondHalf = Math.max(2, Math.floor(safeCount / 2));
  const cycleLen = diamondHalf * 2;

  for (let r = 0; r < safeRows; r += 1) {
    const knotCount = getNormalRowKnotCount(safeCount, r);
    const phase = r % cycleLen;
    const isExpanding = phase < diamondHalf;
    const row: NormalKnotType[] = [];
    const half = knotCount / 2;

    for (let i = 0; i < knotCount; i += 1) {
      const distFromCenter = Math.abs(i + 0.5 - half);
      const isLeft = i + 0.5 < half;
      const isCenter = Math.abs(i + 0.5 - half) < 0.01;

      if (isCenter) {
        row.push(isExpanding ? 'FK' : 'BK');
        continue;
      }

      if (isExpanding) {
        // Outward V inside, alternating chevron bands outside
        row.push(distFromCenter <= phase + 0.5 ? (isLeft ? 'BK' : 'FK') : (isLeft ? 'FK' : 'BK'));
      } else {
        const contractStep = cycleLen - phase;
        row.push(distFromCenter <= contractStep - 0.5 ? (isLeft ? 'FK' : 'BK') : (isLeft ? 'BK' : 'FK'));
      }
    }

    matrix.push(row);
  }

  return matrix;
}

function calculateNormalYarnFromComputation(
  initialStrings: string[],
  knots: NormalKnotResult[][],
  palette: ColorSwatch[],
  braceletLengthCm = 16,
): YarnRequirement[] {
  const { byId, fallbackHex } = buildPaletteLookup(palette);
  const strandCounts = new Map<string, number>();
  const knotCounts = new Map<string, number>();

  for (const colorId of initialStrings) {
    strandCounts.set(colorId, (strandCounts.get(colorId) ?? 0) + 1);
  }

  for (const row of knots) {
    for (const knot of row) {
      knotCounts.set(knot.winnerColorId, (knotCounts.get(knot.winnerColorId) ?? 0) + 1);
    }
  }

  const safeLengthCm = Math.max(8, braceletLengthCm);
  const basePerStrandCm = safeLengthCm + 32; // tying + loop + buckle allowance
  const totalRows = Math.max(1, knots.length);
  const approxRepeats = Math.max(1, Math.round((safeLengthCm * 5.2) / totalRows));

  const requirements: YarnRequirement[] = [];
  for (const [colorId, strandCount] of strandCounts.entries()) {
    const entry = byId.get(colorId);
    const knotCount = knotCounts.get(colorId) ?? 0;
    const hex = entry?.swatch.hex ?? fallbackHex;
    const name = entry?.swatch.name ?? colorId;
    const code = entry?.swatch.code;
    const label = entry?.label ?? '?';

    // Total length across all strands of this color for the target bracelet length
    const estimatedCm = Math.round(
      strandCount * basePerStrandCm + knotCount * approxRepeats * 0.58,
    );

    requirements.push({
      colorId,
      hex,
      name,
      code,
      label,
      knotCount,
      strandCount,
      estimatedCm,
      estimatedMeters: Number((estimatedCm / 100).toFixed(2)),
      role: 'strand',
    });
  }

  requirements.sort((a, b) => b.strandCount - a.strandCount || b.knotCount - a.knotCount);
  return requirements;
}

/**
 * Estimates yarn requirements for a Normal friendship bracelet.
 */
export function calculateNormalYarn(
  normal: NormalPatternData,
  palette: ColorSwatch[],
  braceletLengthCm = 16,
): YarnRequirement[] {
  const computed = computeNormalPattern(normal, palette);
  return calculateNormalYarnFromComputation(
    computed.initialStrings,
    computed.knots,
    palette,
    braceletLengthCm,
  );
}
