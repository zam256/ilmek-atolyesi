import {
  analyzeNormalLoop,
  computeNormalPattern,
  getNormalRowKnotCount,
} from './normalEngine';
import {
  autoSolveNormalFromPixels,
  solveNormalKnotsForStrings,
} from './normalSolver';
import type {
  ColorSwatch,
  NormalComputation,
  NormalKnotType,
  NormalLoopClosureResult,
  NormalLoopClosureStrategy,
  NormalPatternData,
} from '../types/bracelet';

const ALL_KNOTS: readonly NormalKnotType[] = ['FK', 'BK', 'FBK', 'BFK'];
const SWAP_KNOTS: readonly NormalKnotType[] = ['FK', 'BK'];
const STAY_KNOTS: readonly NormalKnotType[] = ['FBK', 'BFK'];

interface DetectedPeriod {
  period: number;
  matchRatio: number;
}

interface PatternProfile {
  stringCount: number;
  rowCount: number;
  knots: NormalKnotType[][];
  origColors: string[][];
  tailRow: [NormalKnotType[] | null, NormalKnotType[] | null];
  headRow: [NormalKnotType[] | null, NormalKnotType[] | null];
  dominantKnot: [NormalKnotType[], NormalKnotType[]];
  dominantSide: [('left' | 'right')[], ('left' | 'right')[]];
  switchbackRatio: number;
  zeroSwitchbackStyle: boolean;
  isHorizontallySymmetric: boolean;
  isColorHorizontallySymmetric: boolean;
  detectedPeriods: DetectedPeriod[];
  primaryPeriod: DetectedPeriod | null;
  headRow0Winners: string[];
  lastRowWinners: string[];
}

interface RawCandidate {
  kind: string;
  knots: NormalKnotType[][];
  exactMotifBonus?: number;
  isExactMotif?: boolean;
}

interface EvaluatedCandidate {
  knots: NormalKnotType[][];
  kind: string;
  addedRows: number;
  avgKnotScore: number;
  colorFlowRatio: number;
  foreignSwitchbacks: number;
  deadNeutralRows: number;
  avgSym: number;
  exactMotifBonus: number;
  isExactMotif: boolean;
}

interface KnotScoreContext {
  rowIndex: number;
  parity: 0 | 1;
  idx: number;
  leftColor: string;
  rightColor: string;
  progress: number;
  profile: PatternProfile;
  prevRowWinners: string[] | null;
  prevRowIsEven: boolean;
  nextRowWinners: string[] | null;
  nextRowIsEven: boolean;
}

function mirrorHorizontalKnot(knot: NormalKnotType): NormalKnotType {
  if (knot === 'FK') return 'BK';
  if (knot === 'BK') return 'FK';
  if (knot === 'FBK') return 'BFK';
  return 'FBK';
}

function invertMirrorKnot(knot: NormalKnotType): NormalKnotType {
  if (knot === 'FK') return 'BK';
  if (knot === 'BK') return 'FK';
  return knot;
}

function winnerSideOf(knot: NormalKnotType): 'left' | 'right' {
  return knot === 'FK' || knot === 'FBK' ? 'left' : 'right';
}

function isSwapKnot(knot: NormalKnotType): boolean {
  return knot === 'FK' || knot === 'BK';
}

function isPalindrome(values: readonly string[]): boolean {
  const half = Math.floor(values.length / 2);
  for (let i = 0; i < half; i += 1) {
    if (values[i] !== values[values.length - 1 - i]) return false;
  }
  return true;
}

function rowSymmetryRatio(row: readonly NormalKnotType[]): number {
  if (row.length <= 1) return 1;
  const half = Math.floor(row.length / 2);
  let matches = 0;
  for (let i = 0; i < half; i += 1) {
    if (row[row.length - 1 - i] === mirrorHorizontalKnot(row[i])) {
      matches += 1;
    }
  }
  return matches / half;
}

function statesEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function normalizeRow(
  row: readonly NormalKnotType[] | undefined,
  stringCount: number,
  rowIndex: number,
): NormalKnotType[] {
  const count = getNormalRowKnotCount(stringCount, rowIndex);
  return Array.from({ length: count }, (_, idx) => row?.[idx] ?? 'FK');
}

function tileKnotsToLength(
  cycleKnots: readonly NormalKnotType[][],
  cycleCount: number,
): NormalKnotType[][] {
  const tiled: NormalKnotType[][] = [];
  for (let rep = 0; rep < cycleCount; rep += 1) {
    for (let r = 0; r < cycleKnots.length; r += 1) {
      tiled.push(cycleKnots[r].slice());
    }
  }
  return tiled;
}

function applyKnotRow(
  state: readonly string[],
  rowKnots: readonly NormalKnotType[],
  rowIndex: number,
): { next: string[]; winners: string[] } {
  const stringCount = state.length;
  const isEven = rowIndex % 2 === 0;
  const count = getNormalRowKnotCount(stringCount, rowIndex);
  const next = state.slice();
  const winners = new Array<string>(count);

  for (let idx = 0; idx < count; idx += 1) {
    const leftCol = isEven ? idx * 2 : idx * 2 + 1;
    const rightCol = leftCol + 1;
    const knot = rowKnots[idx] ?? 'FK';
    winners[idx] = winnerSideOf(knot) === 'left' ? state[leftCol] : state[rightCol];
    if (isSwapKnot(knot)) {
      next[leftCol] = state[rightCol];
      next[rightCol] = state[leftCol];
    }
  }

  return { next, winners };
}

function applySwapMask(
  state: readonly string[],
  mask: readonly boolean[],
  rowIndex: number,
): string[] {
  const stringCount = state.length;
  const isEven = rowIndex % 2 === 0;
  const count = getNormalRowKnotCount(stringCount, rowIndex);
  const next = state.slice();

  for (let idx = 0; idx < count; idx += 1) {
    if (!mask[idx]) continue;
    const leftCol = isEven ? idx * 2 : idx * 2 + 1;
    const rightCol = leftCol + 1;
    next[leftCol] = state[rightCol];
    next[rightCol] = state[leftCol];
  }

  return next;
}

/**
 * Order-preserving FIFO target slot mapping minimizes inversions and preserves
 * horizontal palindrome symmetry when identical colors appear multiple times.
 */
function computeFifoDest(
  current: readonly string[],
  target: readonly string[],
): number[] {
  const queues = new Map<string, number[]>();
  for (let i = 0; i < target.length; i += 1) {
    const color = target[i];
    const q = queues.get(color);
    if (q) {
      q.push(i);
    } else {
      queues.set(color, [i]);
    }
  }

  return current.map((color, fallbackIdx) => {
    const q = queues.get(color);
    if (q && q.length > 0) return q.shift()!;
    return fallbackIdx;
  });
}

function routeEagerForward(
  startState: readonly string[],
  targetState: readonly string[],
  startParity: 0 | 1,
  requiredEndParity: 0 | 1,
  maxSteps: number,
): boolean[][] | null {
  const stringCount = startState.length;
  const current = startState.slice();
  const dest = computeFifoDest(current, targetState);
  const masks: boolean[][] = [];
  let row = startParity;

  while (
    (!statesEqual(current, targetState) || row % 2 !== requiredEndParity) &&
    masks.length < maxSteps
  ) {
    const isEven = row % 2 === 0;
    const count = getNormalRowKnotCount(stringCount, row);
    const mask = new Array<boolean>(count).fill(false);

    for (let idx = 0; idx < count; idx += 1) {
      const leftCol = isEven ? idx * 2 : idx * 2 + 1;
      const rightCol = leftCol + 1;
      if (dest[leftCol] > dest[rightCol]) {
        mask[idx] = true;
        const tmpDest = dest[leftCol];
        dest[leftCol] = dest[rightCol];
        dest[rightCol] = tmpDest;
        const tmpColor = current[leftCol];
        current[leftCol] = current[rightCol];
        current[rightCol] = tmpColor;
      }
    }

    masks.push(mask);
    row += 1;
  }

  if (!statesEqual(current, targetState) || row % 2 !== requiredEndParity) {
    return null;
  }
  return masks;
}

function routeEagerBackward(
  startState: readonly string[],
  targetState: readonly string[],
  startParity: 0 | 1,
  lastBridgeRowParity: 0 | 1,
  maxSteps: number,
): boolean[][] | null {
  const stringCount = startState.length;
  const current = targetState.slice();
  const dest = computeFifoDest(current, startState);
  const revMasks: boolean[][] = [];
  let revRow = lastBridgeRowParity;

  const matchesStartParity = (len: number) =>
    len > 0 && (lastBridgeRowParity + len - 1) % 2 === startParity;

  while (
    (!statesEqual(current, startState) || !matchesStartParity(revMasks.length)) &&
    revMasks.length < maxSteps
  ) {
    const isEven = revRow % 2 === 0;
    const count = getNormalRowKnotCount(stringCount, revRow);
    const mask = new Array<boolean>(count).fill(false);

    for (let idx = 0; idx < count; idx += 1) {
      const leftCol = isEven ? idx * 2 : idx * 2 + 1;
      const rightCol = leftCol + 1;
      if (dest[leftCol] > dest[rightCol]) {
        mask[idx] = true;
        const tmpDest = dest[leftCol];
        dest[leftCol] = dest[rightCol];
        dest[rightCol] = tmpDest;
        const tmpColor = current[leftCol];
        current[leftCol] = current[rightCol];
        current[rightCol] = tmpColor;
      }
    }

    revMasks.push(mask);
    revRow += 1;
  }

  if (!statesEqual(current, startState) || !matchesStartParity(revMasks.length)) {
    return null;
  }
  return revMasks.reverse();
}

/**
 * Generates a non-swapping row (`FBK`/`BFK`) that preserves the winner orientation
 * of an adjacent reference row when available, falling back to centered chevron.
 */
export function buildPatternAwareNeutralRow(
  stringCount: number,
  rowIndex: number,
  referenceRow?: readonly NormalKnotType[],
): NormalKnotType[] {
  const isEven = rowIndex % 2 === 0;
  const count = getNormalRowKnotCount(stringCount, rowIndex);
  const row: NormalKnotType[] = [];

  for (let idx = 0; idx < count; idx += 1) {
    const refKnot =
      referenceRow && referenceRow.length > 0
        ? (referenceRow[idx] ?? referenceRow[referenceRow.length - 1])
        : undefined;
    if (refKnot) {
      row.push(winnerSideOf(refKnot) === 'left' ? 'FBK' : 'BFK');
    } else {
      const leftCol = isEven ? idx * 2 : idx * 2 + 1;
      row.push(leftCol + 0.5 < stringCount / 2 ? 'FBK' : 'BFK');
    }
  }

  return row;
}

// --- Layer 1: Visual Color-Pattern Loop Closure ---

function verifyColorExactSeamless(
  candidate: NormalPatternData,
  fullTarget: readonly string[][],
  palette: ColorSwatch[],
): boolean {
  if (candidate.rows !== fullTarget.length || candidate.rows <= 0 || candidate.rows % 2 !== 0) {
    return false;
  }
  const checkComp = computeNormalPattern(candidate, palette);
  if (!checkComp.isRepeating) return false;

  for (let r = 0; r < fullTarget.length; r += 1) {
    const compRow = checkComp.knots[r];
    const targetRow = fullTarget[r];
    if (!compRow || !targetRow || compRow.length !== targetRow.length) return false;
    for (let idx = 0; idx < targetRow.length; idx += 1) {
      if (compRow[idx].winnerColorId !== targetRow[idx]) {
        return false;
      }
    }
  }
  return true;
}

function detectColorPeriods(origColors: readonly string[][]): DetectedPeriod[] {
  const rowCount = origColors.length;
  const periods: DetectedPeriod[] = [];
  const maxPeriod = Math.min(rowCount - 1, 24);

  for (let p = 2; p <= maxPeriod; p += 2) {
    let matches = 0;
    let total = 0;
    let comparable = true;

    for (let r = p; r < rowCount; r += 1) {
      const curr = origColors[r];
      const ref = origColors[r % p];
      if (!curr || !ref || curr.length !== ref.length) {
        comparable = false;
        break;
      }
      for (let i = 0; i < curr.length; i += 1) {
        total += 1;
        if (curr[i] === ref[i]) matches += 1;
      }
    }

    if (comparable && total > 0 && matches / total >= 0.95) {
      periods.push({ period: p, matchRatio: matches / total });
    }
  }

  return periods;
}

function pushUniqueState(
  list: string[][],
  seen: Set<string>,
  state: readonly string[] | undefined,
): void {
  if (!state || state.length === 0) return;
  const key = state.join('\u0001');
  if (seen.has(key)) return;
  seen.add(key);
  list.push(state.slice());
}

function tryColorPeriodClosure(
  normal: NormalPatternData,
  comp: NormalComputation,
  origColors: string[][],
  palette: ColorSwatch[],
): NormalPatternData | null {
  const stringCount = comp.stringCount;
  const baseRows = normal.rows;
  const periods = detectColorPeriods(origColors);
  if (periods.length === 0) return null;

  const paletteIds = palette.map((s) => s.id);

  for (const { period: p } of periods) {
    const rem = (p - (baseRows % p)) % p;
    const predColors: string[][] = [];
    for (let s = 0; s < rem; s += 1) {
      const srcIdx = baseRows + s - p;
      const srcRow = origColors[srcIdx] ?? origColors[(baseRows + s) % p];
      predColors.push(srcRow.slice());
    }

    const fullTarget = [...origColors, ...predColors];
    const totalRows = fullTarget.length;
    if (totalRows <= 0 || totalRows % 2 !== 0) continue;
    const cycleCount = totalRows / p;

    // Strategy A: Keep initialStrings & original knots[0..R-1] untouched, solve only predColors
    if (rem > 0) {
      const subSolved = solveNormalKnotsForStrings(
        comp.finalStrings,
        predColors,
        stringCount,
        { preferSeamlessLoop: true },
      );
      if (subSolved.mismatches.length === 0) {
        const candidate: NormalPatternData = {
          stringCount,
          rows: totalRows,
          initialStrings: normal.initialStrings.slice(),
          knots: [...normal.knots.map((r) => r.slice()), ...subSolved.knots],
        };
        if (verifyColorExactSeamless(candidate, fullTarget, palette)) {
          return candidate;
        }
      }
    }

    // Strategy B: Reuse an existing internal self-closing steady-state cycle (O(N*R))
    const fullCyclesInOrig = Math.floor(baseRows / p);
    for (let k = 1; k < fullCyclesInOrig; k += 1) {
      const startState = comp.rowStates[k * p];
      const endState = comp.rowStates[(k + 1) * p];
      if (!startState || !endState || !statesEqual(startState, endState)) continue;

      const cycleKnots = normal.knots
        .slice(k * p, (k + 1) * p)
        .map((r, rIdx) => normalizeRow(r, stringCount, k * p + rIdx));
      const candidate: NormalPatternData = {
        stringCount,
        rows: totalRows,
        initialStrings: startState.slice(),
        knots: tileKnotsToLength(cycleKnots, cycleCount),
      };
      if (verifyColorExactSeamless(candidate, fullTarget, palette)) {
        return candidate;
      }
    }

    // Strategy C1: Solve 1 single period seamlessly from steady-state seed candidates
    const onePeriodColors = origColors.slice(0, p);
    const seedCandidates: string[][] = [];
    const seenSeeds = new Set<string>();
    for (let k = 1; k <= fullCyclesInOrig; k += 1) {
      pushUniqueState(seedCandidates, seenSeeds, comp.rowStates[k * p]);
    }
    pushUniqueState(seedCandidates, seenSeeds, comp.finalStrings);
    pushUniqueState(seedCandidates, seenSeeds, comp.initialStrings);

    for (const seed of seedCandidates) {
      const solved1 = solveNormalKnotsForStrings(seed, onePeriodColors, stringCount, {
        preferSeamlessLoop: true,
      });
      if (solved1.mismatches.length !== 0) continue;

      const onePeriod: NormalPatternData = {
        stringCount,
        rows: p,
        initialStrings: seed.slice(),
        knots: solved1.knots,
      };
      if (!analyzeNormalLoop(onePeriod, palette).isSeamless) continue;

      const candidate: NormalPatternData = {
        stringCount,
        rows: totalRows,
        initialStrings: seed.slice(),
        knots: tileKnotsToLength(solved1.knots, cycleCount),
      };
      if (verifyColorExactSeamless(candidate, fullTarget, palette)) {
        return candidate;
      }
    }

    // Strategy C2: Auto-solve 1 single period seamlessly (bounded for live UI latency)
    if (stringCount <= 16 && p <= 16) {
      const auto1 = autoSolveNormalFromPixels(
        onePeriodColors,
        stringCount,
        paletteIds,
        seedCandidates[0],
        { preferSeamlessLoop: true },
      );
      if (auto1.mismatches.length === 0) {
        const onePeriod: NormalPatternData = {
          stringCount,
          rows: p,
          initialStrings: auto1.initialStrings.slice(),
          knots: auto1.knots,
        };
        if (analyzeNormalLoop(onePeriod, palette).isSeamless) {
          const candidate: NormalPatternData = {
            stringCount,
            rows: totalRows,
            initialStrings: auto1.initialStrings.slice(),
            knots: tileKnotsToLength(auto1.knots, cycleCount),
          };
          if (verifyColorExactSeamless(candidate, fullTarget, palette)) {
            return candidate;
          }
        }
      }
    }

    // Strategy D: Auto-solve fullTarget directly with loop priority
    if (stringCount <= 16 && totalRows <= 40) {
      const autoFull = autoSolveNormalFromPixels(
        fullTarget,
        stringCount,
        paletteIds,
        seedCandidates[0],
        { preferSeamlessLoop: true },
      );
      if (autoFull.mismatches.length === 0) {
        const candidate: NormalPatternData = {
          stringCount,
          rows: totalRows,
          initialStrings: autoFull.initialStrings.slice(),
          knots: autoFull.knots,
        };
        if (verifyColorExactSeamless(candidate, fullTarget, palette)) {
          return candidate;
        }
      }
    }
  }

  return null;
}

function tryColorReflectionClosure(
  normal: NormalPatternData,
  comp: NormalComputation,
  origColors: string[][],
  palette: ColorSwatch[],
): NormalPatternData | null {
  const stringCount = comp.stringCount;
  const baseRows = normal.rows;
  if (baseRows < 4) return null;

  const paletteIds = palette.map((s) => s.id);
  const maxPred = Math.min(baseRows, 16);
  const minPivot = Math.max(1, Math.floor(baseRows / 2));

  for (let pivot = minPivot; pivot <= baseRows - 2; pivot += 1) {
    let matches = 0;
    let total = 0;
    let comparable = true;

    for (let r = pivot + 1; r < baseRows; r += 1) {
      const src = 2 * pivot - r;
      if (src < 0) break;
      const curr = origColors[r];
      const ref = origColors[src];
      if (!curr || !ref || curr.length !== ref.length) {
        comparable = false;
        break;
      }
      for (let i = 0; i < curr.length; i += 1) {
        total += 1;
        if (curr[i] === ref[i]) matches += 1;
      }
    }

    if (!comparable || total === 0 || matches / total < 0.95) continue;

    const predColors: string[][] = [];
    let lastSrc = -1;
    for (let step = 0; step < maxPred; step += 1) {
      const dst = baseRows + step;
      const src = 2 * pivot - dst;
      if (src < 0) break;
      predColors.push(origColors[src].slice());
      lastSrc = src;
    }

    if (predColors.length === 0) continue;

    const targetVariants: string[][][] = [];
    if ((baseRows + predColors.length) % 2 === 0) {
      targetVariants.push(predColors);
    } else if (lastSrc === 0 && origColors[1] && predColors.length + 1 <= maxPred) {
      targetVariants.push([...predColors, origColors[1].slice()]);
    }

    for (const pred of targetVariants) {
      const fullTarget = [...origColors, ...pred];
      const totalRows = fullTarget.length;

      // Strategy A: append seamlessly keeping original rows and initialStrings intact
      const subSolved = solveNormalKnotsForStrings(comp.finalStrings, pred, stringCount, {
        preferSeamlessLoop: true,
      });
      if (subSolved.mismatches.length === 0) {
        const candidate: NormalPatternData = {
          stringCount,
          rows: totalRows,
          initialStrings: normal.initialStrings.slice(),
          knots: [...normal.knots.map((r) => r.slice()), ...subSolved.knots],
        };
        if (verifyColorExactSeamless(candidate, fullTarget, palette)) {
          return candidate;
        }
      }

      // Strategy D: auto-solve fullTarget seamlessly
      if (stringCount <= 16 && totalRows <= 40) {
        const autoFull = autoSolveNormalFromPixels(
          fullTarget,
          stringCount,
          paletteIds,
          comp.initialStrings,
          { preferSeamlessLoop: true },
        );
        if (autoFull.mismatches.length === 0) {
          const candidate: NormalPatternData = {
            stringCount,
            rows: totalRows,
            initialStrings: autoFull.initialStrings.slice(),
            knots: autoFull.knots,
          };
          if (verifyColorExactSeamless(candidate, fullTarget, palette)) {
            return candidate;
          }
        }
      }
    }
  }

  return null;
}

function tryColorPatternClosure(
  normal: NormalPatternData,
  comp: NormalComputation,
  palette: ColorSwatch[],
): NormalPatternData | null {
  if (comp.stringCount < 2 || normal.rows < 4) return null;
  const origColors = comp.knots.map((row) => row.map((knot) => knot.winnerColorId));

  const periodMatch = tryColorPeriodClosure(normal, comp, origColors, palette);
  if (periodMatch) return periodMatch;

  return tryColorReflectionClosure(normal, comp, origColors, palette);
}

// --- Layer 2: Pattern-Aware Knot & Routing Bridge ---

function buildPatternProfile(
  normal: NormalPatternData,
  comp: NormalComputation,
): PatternProfile {
  const stringCount = comp.stringCount;
  const rowCount = normal.rows;
  const normalizedKnots = Array.from({ length: rowCount }, (_, r) =>
    normalizeRow(normal.knots[r], stringCount, r),
  );
  const origColors = comp.knots.map((row) => row.map((knot) => knot.winnerColorId));

  const tailRow: [NormalKnotType[] | null, NormalKnotType[] | null] = [null, null];
  const headRow: [NormalKnotType[] | null, NormalKnotType[] | null] = [null, null];

  for (let r = rowCount - 1; r >= 0; r -= 1) {
    const parity = (r % 2) as 0 | 1;
    if (!tailRow[parity]) {
      tailRow[parity] = normalizedKnots[r].slice();
    }
    if (tailRow[0] && tailRow[1]) break;
  }

  for (let r = 0; r < rowCount; r += 1) {
    const parity = (r % 2) as 0 | 1;
    if (!headRow[parity]) {
      headRow[parity] = normalizedKnots[r].slice();
    }
    if (headRow[0] && headRow[1]) break;
  }

  const dominantKnot: [NormalKnotType[], NormalKnotType[]] = [[], []];
  const dominantSide: [('left' | 'right')[], ('left' | 'right')[]] = [[], []];
  const row0 = normalizedKnots[0] ?? [];

  for (const parity of [0, 1] as const) {
    const count = getNormalRowKnotCount(stringCount, parity);
    for (let idx = 0; idx < count; idx += 1) {
      const weights: Record<NormalKnotType, number> = {
        FK: 0,
        BK: 0,
        FBK: 0,
        BFK: 0,
      };
      let leftWeight = 0;
      let rightWeight = 0;
      let sampleCount = 0;

      for (let r = parity; r < rowCount; r += 2) {
        const knot = normalizedKnots[r]?.[idx];
        if (!knot) continue;
        sampleCount += 1;
        const distTail = rowCount - 1 - r;
        const weight = (distTail < 4 ? 2.2 : 1.0) + (r < 2 ? 1.2 : 0);
        weights[knot] += weight;
        if (winnerSideOf(knot) === 'left') {
          leftWeight += weight;
        } else {
          rightWeight += weight;
        }
      }

      if (sampleCount === 0) {
        const inferred =
          row0.length > 0
            ? row0[Math.min(row0.length - 1, idx)]
            : (parity === 0 ? idx * 2 : idx * 2 + 1) + 0.5 < (stringCount - 1) / 2
              ? 'FK'
              : 'BK';
        dominantKnot[parity][idx] = inferred;
        dominantSide[parity][idx] = winnerSideOf(inferred);
      } else {
        let bestKnot: NormalKnotType =
          (parity === 0 ? idx * 2 : idx * 2 + 1) + 0.5 < (stringCount - 1) / 2
            ? 'FK'
            : 'BK';
        let bestWeight = -1;
        for (const candidate of ALL_KNOTS) {
          if (weights[candidate] > bestWeight) {
            bestWeight = weights[candidate];
            bestKnot = candidate;
          }
        }
        dominantKnot[parity][idx] = bestKnot;
        dominantSide[parity][idx] = leftWeight >= rightWeight ? 'left' : 'right';
      }
    }
  }

  let totalKnots = 0;
  let switchbackCount = 0;
  let symWeightedSum = 0;
  let symWeightTotal = 0;
  let colorSymWeightedSum = 0;
  let colorSymWeightTotal = 0;

  for (let r = 0; r < rowCount; r += 1) {
    const row = normalizedKnots[r];
    for (let i = 0; i < row.length; i += 1) {
      totalKnots += 1;
      if (!isSwapKnot(row[i])) switchbackCount += 1;
    }
    const weight = r >= rowCount - 4 || r < 2 ? 2 : 1;
    symWeightedSum += rowSymmetryRatio(row) * weight;
    symWeightTotal += weight;

    const colorRow = origColors[r];
    if (colorRow && colorRow.length > 0) {
      const half = Math.floor(colorRow.length / 2);
      let rowMatches = 0;
      for (let i = 0; i < half; i += 1) {
        if (colorRow[i] === colorRow[colorRow.length - 1 - i]) rowMatches += 1;
      }
      const ratio = half > 0 ? rowMatches / half : 1;
      colorSymWeightedSum += ratio * weight;
      colorSymWeightTotal += weight;
    }
  }

  const switchbackRatio = totalKnots > 0 ? switchbackCount / totalKnots : 0;
  const zeroSwitchbackStyle = switchbackRatio < 0.03;
  const knotSymScore = symWeightTotal > 0 ? symWeightedSum / symWeightTotal : 0;
  const colorSymScore =
    colorSymWeightTotal > 0 ? colorSymWeightedSum / colorSymWeightTotal : 0;
  const strandsPalindrome =
    isPalindrome(comp.initialStrings) && isPalindrome(comp.finalStrings);
  const isHorizontallySymmetric = knotSymScore >= 0.78 && strandsPalindrome;
  const isColorHorizontallySymmetric = colorSymScore >= 0.85 && strandsPalindrome;

  const detectedPeriods: DetectedPeriod[] = [];
  const maxPeriod = Math.min(rowCount - 1, 12);
  for (let p = 2; p <= maxPeriod; p += 2) {
    let matches = 0;
    let total = 0;
    for (let r = p; r < rowCount; r += 1) {
      const curr = normalizedKnots[r];
      const ref = normalizedKnots[r % p];
      for (let i = 0; i < curr.length; i += 1) {
        total += 1;
        if (curr[i] === ref[i]) matches += 1;
      }
    }
    if (total > 0 && matches / total >= 0.92) {
      detectedPeriods.push({ period: p, matchRatio: matches / total });
    }
  }

  const primaryPeriod = detectedPeriods.length > 0 ? detectedPeriods[0] : null;
  const headRow0Winners = (comp.knots[0] ?? []).map((k) => k.winnerColorId);
  const lastRowWinners = (comp.knots[rowCount - 1] ?? []).map((k) => k.winnerColorId);

  return {
    stringCount,
    rowCount,
    knots: normalizedKnots,
    origColors,
    tailRow,
    headRow,
    dominantKnot,
    dominantSide,
    switchbackRatio,
    zeroSwitchbackStyle,
    isHorizontallySymmetric,
    isColorHorizontallySymmetric,
    detectedPeriods,
    primaryPeriod,
    headRow0Winners,
    lastRowWinners,
  };
}

function scoreKnotChoice(knot: NormalKnotType, ctx: KnotScoreContext): number {
  const {
    rowIndex,
    parity,
    idx,
    leftColor,
    rightColor,
    progress,
    profile,
    prevRowWinners,
    prevRowIsEven,
    nextRowWinners,
    nextRowIsEven,
  } = ctx;

  const side = winnerSideOf(knot);
  const swaps = isSwapKnot(knot);
  const winnerColor = side === 'left' ? leftColor : rightColor;
  let score = 0;

  if (profile.primaryPeriod) {
    const expected = profile.knots[rowIndex % profile.primaryPeriod.period]?.[idx];
    if (expected) {
      if (knot === expected) score += 6.2;
      if (side === winnerSideOf(expected)) score += 3.6;
      if (swaps === isSwapKnot(expected)) score += 1.6;
    }
  } else {
    const tailKnot = profile.tailRow[parity]?.[idx];
    const headKnot = profile.headRow[parity]?.[idx];
    const domKnot = profile.dominantKnot[parity]?.[idx];
    const domSide = profile.dominantSide[parity]?.[idx];

    const tailWeight = 1 - progress * 0.72;
    const headWeight = progress * 0.72;

    if (tailKnot) {
      if (knot === tailKnot) score += 3.4 * tailWeight;
      if (side === winnerSideOf(tailKnot)) score += 2.6 * tailWeight;
      if (swaps === isSwapKnot(tailKnot)) score += 1.0 * tailWeight;
    }
    if (headKnot) {
      if (knot === headKnot) score += 2.6 * headWeight;
      if (side === winnerSideOf(headKnot)) score += 2.2 * headWeight;
      if (swaps === isSwapKnot(headKnot)) score += 0.8 * headWeight;
    }
    if (domKnot) {
      if (knot === domKnot) score += 1.2;
      if (side === domSide) score += 1.4;
    }
  }

  if (profile.zeroSwitchbackStyle) {
    score += swaps ? 2.6 : -1.4;
  } else if (profile.switchbackRatio < 0.25 && swaps) {
    score += 0.5;
  }

  const isEven = parity === 0;
  const leftCol = isEven ? idx * 2 : idx * 2 + 1;
  const rightCol = leftCol + 1;

  if (prevRowWinners) {
    const upCol = side === 'left' ? leftCol : rightCol;
    const upIdx = prevRowIsEven ? Math.floor(upCol / 2) : Math.floor((upCol - 1) / 2);
    if (upIdx >= 0 && upIdx < prevRowWinners.length && prevRowWinners[upIdx] === winnerColor) {
      score += 1.5;
    }
  }

  if (nextRowWinners) {
    const outCol = swaps
      ? side === 'left'
        ? rightCol
        : leftCol
      : side === 'left'
        ? leftCol
        : rightCol;
    const dnIdx = nextRowIsEven ? Math.floor(outCol / 2) : Math.floor((outCol - 1) / 2);
    if (dnIdx >= 0 && dnIdx < nextRowWinners.length && nextRowWinners[dnIdx] === winnerColor) {
      score += swaps ? 1.8 : 1.4;
    }
  }

  return score;
}

function realizeSwapSchedule(
  startState: readonly string[],
  swapMasks: readonly (readonly boolean[])[],
  startRow: number,
  profile: PatternProfile,
): NormalKnotType[][] {
  const length = swapMasks.length;
  const stringCount = profile.stringCount;
  const states: string[][] = [startState.slice()];

  for (let b = 0; b < length; b += 1) {
    states.push(applySwapMask(states[b], swapMasks[b], startRow + b));
  }

  const chosenKnots: NormalKnotType[][] = new Array(length);
  const chosenWinners: string[][] = new Array(length);

  const pickRow = (
    b: number,
    nextRowWinners: string[] | null,
    nextRowIsEven: boolean,
  ): void => {
    const rowIndex = startRow + b;
    const parity = (rowIndex % 2) as 0 | 1;
    const isEven = parity === 0;
    const state = states[b];
    const mask = swapMasks[b];
    const count = getNormalRowKnotCount(stringCount, rowIndex);
    const prevRowWinners = b === 0 ? profile.lastRowWinners : chosenWinners[b - 1];
    const prevRowIsEven = (rowIndex - 1) % 2 === 0;
    const progress = (b + 1) / (length + 1);
    const statePalindrome = isPalindrome(state);
    const enforceKnotSym = profile.isHorizontallySymmetric && statePalindrome;
    const enforceColorSym =
      !enforceKnotSym && profile.isColorHorizontallySymmetric && statePalindrome;

    const rowKnots = new Array<NormalKnotType>(count);
    const rowWinners = new Array<string>(count);

    const allowedFor = (idx: number): readonly NormalKnotType[] => {
      const leftCol = isEven ? idx * 2 : idx * 2 + 1;
      const rightCol = leftCol + 1;
      if (state[leftCol] === state[rightCol]) return ALL_KNOTS;
      return mask[idx] ? SWAP_KNOTS : STAY_KNOTS;
    };

    const pickCenter = (cIdx: number): void => {
      const leftCol = isEven ? cIdx * 2 : cIdx * 2 + 1;
      const allow = allowedFor(cIdx);
      let bestKnot: NormalKnotType = allow[0];
      let bestScore = -Infinity;
      for (const knot of allow) {
        const s = scoreKnotChoice(knot, {
          rowIndex,
          parity,
          idx: cIdx,
          leftColor: state[leftCol],
          rightColor: state[leftCol + 1],
          progress,
          profile,
          prevRowWinners,
          prevRowIsEven,
          nextRowWinners,
          nextRowIsEven,
        });
        if (s > bestScore) {
          bestScore = s;
          bestKnot = knot;
        }
      }
      rowKnots[cIdx] = bestKnot;
      rowWinners[cIdx] =
        winnerSideOf(bestKnot) === 'left' ? state[leftCol] : state[leftCol + 1];
    };

    if (enforceKnotSym) {
      const half = Math.floor(count / 2);
      for (let idx = 0; idx < half; idx += 1) {
        const mIdx = count - 1 - idx;
        const leftColL = isEven ? idx * 2 : idx * 2 + 1;
        const leftColR = isEven ? mIdx * 2 : mIdx * 2 + 1;
        const allowL = allowedFor(idx);
        const allowR = new Set(allowedFor(mIdx));

        let bestKnot: NormalKnotType = allowL[0];
        let bestScore = -Infinity;

        for (const kL of allowL) {
          const kR = mirrorHorizontalKnot(kL);
          if (!allowR.has(kR)) continue;
          const sL = scoreKnotChoice(kL, {
            rowIndex,
            parity,
            idx,
            leftColor: state[leftColL],
            rightColor: state[leftColL + 1],
            progress,
            profile,
            prevRowWinners,
            prevRowIsEven,
            nextRowWinners,
            nextRowIsEven,
          });
          const sR = scoreKnotChoice(kR, {
            rowIndex,
            parity,
            idx: mIdx,
            leftColor: state[leftColR],
            rightColor: state[leftColR + 1],
            progress,
            profile,
            prevRowWinners,
            prevRowIsEven,
            nextRowWinners,
            nextRowIsEven,
          });
          if (sL + sR > bestScore) {
            bestScore = sL + sR;
            bestKnot = kL;
          }
        }

        const mirrored = mirrorHorizontalKnot(bestKnot);
        rowKnots[idx] = bestKnot;
        rowKnots[mIdx] = mirrored;
        rowWinners[idx] =
          winnerSideOf(bestKnot) === 'left' ? state[leftColL] : state[leftColL + 1];
        rowWinners[mIdx] =
          winnerSideOf(mirrored) === 'left' ? state[leftColR] : state[leftColR + 1];
      }

      if (count % 2 === 1) {
        pickCenter(half);
      }
    } else if (enforceColorSym) {
      const half = Math.floor(count / 2);
      for (let idx = 0; idx < half; idx += 1) {
        const mIdx = count - 1 - idx;
        const leftColL = isEven ? idx * 2 : idx * 2 + 1;
        const leftColR = isEven ? mIdx * 2 : mIdx * 2 + 1;
        const allowL = allowedFor(idx);
        const allowR = allowedFor(mIdx);

        let bestL: NormalKnotType = allowL[0];
        let bestR: NormalKnotType = allowR[0];
        let bestScore = -Infinity;

        for (const kL of allowL) {
          const winnerL =
            winnerSideOf(kL) === 'left' ? state[leftColL] : state[leftColL + 1];
          const sL = scoreKnotChoice(kL, {
            rowIndex,
            parity,
            idx,
            leftColor: state[leftColL],
            rightColor: state[leftColL + 1],
            progress,
            profile,
            prevRowWinners,
            prevRowIsEven,
            nextRowWinners,
            nextRowIsEven,
          });
          for (const kR of allowR) {
            const winnerR =
              winnerSideOf(kR) === 'left' ? state[leftColR] : state[leftColR + 1];
            const sR = scoreKnotChoice(kR, {
              rowIndex,
              parity,
              idx: mIdx,
              leftColor: state[leftColR],
              rightColor: state[leftColR + 1],
              progress,
              profile,
              prevRowWinners,
              prevRowIsEven,
              nextRowWinners,
              nextRowIsEven,
            });
            const colorBonus = winnerL === winnerR ? 3.6 : 0;
            if (sL + sR + colorBonus > bestScore) {
              bestScore = sL + sR + colorBonus;
              bestL = kL;
              bestR = kR;
            }
          }
        }

        rowKnots[idx] = bestL;
        rowKnots[mIdx] = bestR;
        rowWinners[idx] =
          winnerSideOf(bestL) === 'left' ? state[leftColL] : state[leftColL + 1];
        rowWinners[mIdx] =
          winnerSideOf(bestR) === 'left' ? state[leftColR] : state[leftColR + 1];
      }

      if (count % 2 === 1) {
        pickCenter(half);
      }
    } else {
      for (let idx = 0; idx < count; idx += 1) {
        pickCenter(idx);
      }
    }

    chosenKnots[b] = rowKnots;
    chosenWinners[b] = rowWinners;
  };

  for (let b = 0; b < length; b += 1) {
    const isLast = b === length - 1;
    pickRow(b, isLast ? profile.headRow0Winners : null, isLast);
  }
  for (let b = length - 2; b >= 0; b -= 1) {
    pickRow(b, chosenWinners[b + 1], (startRow + b + 1) % 2 === 0);
  }

  return chosenKnots;
}

function evaluateCandidate(
  candidate: RawCandidate,
  startState: readonly string[],
  targetState: readonly string[],
  profile: PatternProfile,
): EvaluatedCandidate | null {
  const { knots, kind, exactMotifBonus = 0, isExactMotif = false } = candidate;
  const addedRows = knots.length;
  const baseRows = profile.rowCount;
  if (addedRows === 0 || (baseRows + addedRows) % 2 !== 0) return null;

  let state = startState.slice();
  const winnersByRow: string[][] = [];
  for (let b = 0; b < addedRows; b += 1) {
    const step = applyKnotRow(state, knots[b], baseRows + b);
    state = step.next;
    winnersByRow.push(step.winners);
  }
  if (!statesEqual(state, targetState)) return null;

  let totalScore = 0;
  let totalKnotCount = 0;
  let foreignSwitchbacks = 0;
  let deadNeutralRows = 0;
  let symSum = 0;
  let colorFlowHits = 0;

  state = startState.slice();
  let prevWinners: string[] | null = profile.lastRowWinners;
  let prevIsEven = (baseRows - 1) % 2 === 0;

  for (let b = 0; b < addedRows; b += 1) {
    const rowIndex = baseRows + b;
    const parity = (rowIndex % 2) as 0 | 1;
    const isEven = parity === 0;
    const row = knots[b];
    const progress = (b + 1) / (addedRows + 1);
    const nextWinners =
      b === addedRows - 1 ? profile.headRow0Winners : winnersByRow[b + 1];
    const nextIsEven = b === addedRows - 1 ? true : (rowIndex + 1) % 2 === 0;
    let rowSwaps = 0;

    for (let idx = 0; idx < row.length; idx += 1) {
      const leftCol = isEven ? idx * 2 : idx * 2 + 1;
      const rightCol = leftCol + 1;
      const knot = row[idx];
      const swaps = isSwapKnot(knot);
      const side = winnerSideOf(knot);
      const winnerColor = side === 'left' ? state[leftCol] : state[rightCol];

      if (swaps) {
        rowSwaps += 1;
      } else if (profile.zeroSwitchbackStyle) {
        foreignSwitchbacks += 1;
      }

      if (prevWinners) {
        const upCol = side === 'left' ? leftCol : rightCol;
        const upIdx = prevIsEven ? Math.floor(upCol / 2) : Math.floor((upCol - 1) / 2);
        if (upIdx >= 0 && upIdx < prevWinners.length && prevWinners[upIdx] === winnerColor) {
          colorFlowHits += 1;
        }
      }

      if (nextWinners) {
        const outCol = swaps
          ? side === 'left'
            ? rightCol
            : leftCol
          : side === 'left'
            ? leftCol
            : rightCol;
        const dnIdx = nextIsEven ? Math.floor(outCol / 2) : Math.floor((outCol - 1) / 2);
        if (dnIdx >= 0 && dnIdx < nextWinners.length && nextWinners[dnIdx] === winnerColor) {
          colorFlowHits += 1;
        }
      }

      totalScore += scoreKnotChoice(knot, {
        rowIndex,
        parity,
        idx,
        leftColor: state[leftCol],
        rightColor: state[rightCol],
        progress,
        profile,
        prevRowWinners: prevWinners,
        prevRowIsEven: prevIsEven,
        nextRowWinners: nextWinners,
        nextRowIsEven: nextIsEven,
      });
      totalKnotCount += 1;
    }

    if (rowSwaps === 0 && profile.zeroSwitchbackStyle) {
      deadNeutralRows += 1;
    }
    symSum += rowSymmetryRatio(row);

    const step = applyKnotRow(state, row, rowIndex);
    state = step.next;
    prevWinners = step.winners;
    prevIsEven = isEven;
  }

  return {
    knots,
    kind,
    addedRows,
    avgKnotScore: totalKnotCount > 0 ? totalScore / totalKnotCount : 0,
    colorFlowRatio: totalKnotCount > 0 ? colorFlowHits / (totalKnotCount * 2) : 0,
    foreignSwitchbacks,
    deadNeutralRows,
    avgSym: symSum / addedRows,
    exactMotifBonus,
    isExactMotif,
  };
}

/**
 * Builds a seamless transition bridge for Normal patterns by analyzing the
 * existing motif (periodicity, partial reflection, horizontal symmetry,
 * switchback style, tail/head knot directions, and color flow into repeat 2).
 */
export function buildPatternAwareNormalBridge(
  normal: NormalPatternData,
  comp: NormalComputation,
): NormalKnotType[][] {
  const stringCount = comp.stringCount;
  const baseRows = normal.rows;
  if (stringCount < 2 || baseRows <= 0) return [];

  const startState = comp.finalStrings.slice();
  const targetState = comp.initialStrings.slice();
  const profile = buildPatternProfile(normal, comp);
  const maxRouteSteps = stringCount + 4;
  const maxContSteps = Math.min(Math.max(stringCount * 2, 16), 24);
  const rawCandidates: RawCandidate[] = [];

  // Family 1a: confirmed periodic continuation (p = 2, 4, ..., 12)
  for (const { period, matchRatio } of profile.detectedPeriods) {
    let state = startState.slice();
    const acc: NormalKnotType[][] = [];
    for (let step = 0; step < maxContSteps; step += 1) {
      const rowIndex = baseRows + step;
      const row = profile.knots[rowIndex % period].slice();
      acc.push(row);
      state = applyKnotRow(state, row, rowIndex).next;
      if (statesEqual(state, targetState) && (baseRows + acc.length) % 2 === 0) {
        const isPrimary = profile.primaryPeriod?.period === period;
        rawCandidates.push({
          kind: `period-${period}`,
          knots: acc.map((r) => r.slice()),
          exactMotifBonus: (isPrimary ? 10.0 : 6.0) * matchRatio,
          isExactMotif: true,
        });
        break;
      }
    }
  }

  // Family 1b: tail-2 continuation (useful when earlier rows were edited)
  if (profile.tailRow[0] && profile.tailRow[1]) {
    let state = startState.slice();
    const acc: NormalKnotType[][] = [];
    for (let step = 0; step < maxContSteps; step += 1) {
      const rowIndex = baseRows + step;
      const row = profile.tailRow[rowIndex % 2]!.slice();
      acc.push(row);
      state = applyKnotRow(state, row, rowIndex).next;
      if (statesEqual(state, targetState) && (baseRows + acc.length) % 2 === 0) {
        const overriddenByLargerPeriod =
          profile.primaryPeriod !== null && profile.primaryPeriod.period > 2;
        rawCandidates.push({
          kind: 'tail2',
          knots: acc.map((r) => r.slice()),
          exactMotifBonus: overriddenByLargerPeriod ? 0 : 2.0,
          isExactMotif: !overriddenByLargerPeriod,
        });
        break;
      }
    }
  }

  // Family 2: partial reflection completion (+ short tail routing if src hits 0 early)
  const minPivot = Math.max(0, Math.floor(baseRows / 2) - 1);
  for (let pivot = minPivot; pivot < baseRows; pivot += 1) {
    let refMatches = 0;
    let refTotal = 0;
    for (let r = pivot + 1; r < baseRows; r += 1) {
      const src = 2 * pivot - r;
      if (src < 0) break;
      const curr = profile.knots[r];
      const mirroredSrc = profile.knots[src];
      for (let i = 0; i < curr.length; i += 1) {
        refTotal += 1;
        if (curr[i] === invertMirrorKnot(mirroredSrc[i])) {
          refMatches += 1;
        }
      }
    }
    const refRatio = refTotal > 0 ? refMatches / refTotal : 0;

    let state = startState.slice();
    const acc: NormalKnotType[][] = [];
    let matchedExact = false;

    for (let step = 0; step < maxContSteps; step += 1) {
      const dst = baseRows + step;
      const src = 2 * pivot - dst;
      if (src < 0) break;
      const row = normalizeRow(profile.knots[src], stringCount, dst).map(invertMirrorKnot);
      acc.push(row);
      state = applyKnotRow(state, row, dst).next;
      if (statesEqual(state, targetState)) {
        matchedExact = true;
        const isHighRef = refRatio >= 0.7;
        if ((baseRows + acc.length) % 2 === 0) {
          rawCandidates.push({
            kind: `reflect-p${pivot}`,
            knots: acc.map((r) => r.slice()),
            exactMotifBonus: isHighRef ? 7.0 * refRatio : 1.0,
            isExactMotif: isHighRef,
          });
        } else {
          const neutralMask = new Array<boolean>(
            getNormalRowKnotCount(stringCount, baseRows + acc.length),
          ).fill(false);
          const neutralRow = realizeSwapSchedule(
            state,
            [neutralMask],
            baseRows + acc.length,
            profile,
          )[0];
          rawCandidates.push({
            kind: `reflect-p${pivot}+n`,
            knots: [...acc.map((r) => r.slice()), neutralRow],
            exactMotifBonus: isHighRef ? 6.0 * refRatio : 0.5,
            isExactMotif: isHighRef,
          });
        }
        break;
      }
    }

    if (!matchedExact && acc.length > 0 && !statesEqual(state, targetState)) {
      const remStartRow = baseRows + acc.length;
      const remStartParity = (remStartRow % 2) as 0 | 1;
      const tailFwd = routeEagerForward(state, targetState, remStartParity, 0, 4);
      if (tailFwd && tailFwd.length > 0 && (remStartRow + tailFwd.length) % 2 === 0) {
        const tailKnots = realizeSwapSchedule(state, tailFwd, remStartRow, profile);
        rawCandidates.push({
          kind: `reflect-p${pivot}+fwd`,
          knots: [...acc.map((r) => r.slice()), ...tailKnots],
          exactMotifBonus: refRatio >= 0.7 ? 3.5 * refRatio : 0.5,
          isExactMotif: false,
        });
      }
      const tailBwd = routeEagerBackward(state, targetState, remStartParity, 1, 4);
      if (tailBwd && tailBwd.length > 0 && (remStartRow + tailBwd.length) % 2 === 0) {
        const tailKnots = realizeSwapSchedule(state, tailBwd, remStartRow, profile);
        rawCandidates.push({
          kind: `reflect-p${pivot}+bwd`,
          knots: [...acc.map((r) => r.slice()), ...tailKnots],
          exactMotifBonus: refRatio >= 0.7 ? 3.5 * refRatio : 0.5,
          isExactMotif: false,
        });
      }
    }
  }

  // Family 3: smart routing schedules realized with pattern direction & symmetry
  const addSchedule = (kind: string, masks: boolean[][] | null): void => {
    if (!masks || masks.length === 0 || (baseRows + masks.length) % 2 !== 0) return;
    rawCandidates.push({
      kind,
      knots: realizeSwapSchedule(startState, masks, baseRows, profile),
    });
  };

  const startParity = (baseRows % 2) as 0 | 1;
  addSchedule(
    'fwd',
    routeEagerForward(startState, targetState, startParity, 0, maxRouteSteps),
  );
  addSchedule(
    'bwd',
    routeEagerBackward(startState, targetState, startParity, 1, maxRouteSteps),
  );

  for (const seedLen of [1, 2] as const) {
    if (seedLen === 2 && (!profile.tailRow[0] || !profile.tailRow[1])) continue;
    const seedMasks: boolean[][] = [];
    let state = startState.slice();
    let valid = true;

    for (let s = 0; s < seedLen; s += 1) {
      const rowIndex = baseRows + s;
      const seedSource = profile.primaryPeriod
        ? profile.knots[rowIndex % profile.primaryPeriod.period]
        : profile.tailRow[rowIndex % 2];
      if (!seedSource) {
        valid = false;
        break;
      }
      const mask = seedSource.map(isSwapKnot);
      seedMasks.push(mask);
      state = applySwapMask(state, mask, rowIndex);
    }

    if (!valid) continue;
    if (statesEqual(state, targetState) && (baseRows + seedLen) % 2 === 0) {
      addSchedule(`tailSeed-${seedLen}`, seedMasks);
    } else {
      const remSteps = maxRouteSteps - seedLen;
      const remStartParity = ((baseRows + seedLen) % 2) as 0 | 1;
      const fwd = routeEagerForward(state, targetState, remStartParity, 0, remSteps);
      if (fwd) addSchedule(`tailSeed${seedLen}+fwd`, [...seedMasks, ...fwd]);
      const bwd = routeEagerBackward(state, targetState, remStartParity, 1, remSteps);
      if (bwd) addSchedule(`tailSeed${seedLen}+bwd`, [...seedMasks, ...bwd]);
    }
  }

  if (profile.headRow[1]) {
    const lead1Mask = profile.headRow[1].map(isSwapKnot);
    const preTarget1 = applySwapMask(targetState, lead1Mask, 1);
    if (statesEqual(startState, preTarget1) && baseRows % 2 === 1) {
      addSchedule('head1', [lead1Mask]);
    } else {
      const fwd = routeEagerForward(
        startState,
        preTarget1,
        startParity,
        1,
        maxRouteSteps - 1,
      );
      if (fwd && (baseRows + fwd.length + 1) % 2 === 0) {
        addSchedule('fwd+head1', [...fwd, lead1Mask]);
      }
      const bwd = routeEagerBackward(
        startState,
        preTarget1,
        startParity,
        0,
        maxRouteSteps - 1,
      );
      if (bwd && (baseRows + bwd.length + 1) % 2 === 0) {
        addSchedule('bwd+head1', [...bwd, lead1Mask]);
      }
    }
  }

  const evaluated: EvaluatedCandidate[] = [];
  for (const candidate of rawCandidates) {
    const result = evaluateCandidate(candidate, startState, targetState, profile);
    if (result) evaluated.push(result);
  }

  if (evaluated.length === 0) {
    const fallback = routeEagerForward(
      startState,
      targetState,
      startParity,
      0,
      stringCount + 6,
    );
    if (!fallback || fallback.length === 0) return [];
    return realizeSwapSchedule(startState, fallback, baseRows, profile);
  }

  let minRows = Infinity;
  for (const item of evaluated) {
    if (item.addedRows < minRows) minRows = item.addedRows;
  }

  let best = evaluated[0];
  let bestScore = -Infinity;

  for (const item of evaluated) {
    const isPureExactContinuation =
      item.isExactMotif && item.foreignSwitchbacks === 0 && item.deadNeutralRows === 0;
    const maxAllowed = isPureExactContinuation
      ? maxContSteps
      : item.isExactMotif
        ? Math.min(minRows + 4, Math.max(8, stringCount), Math.max(baseRows, 8))
        : minRows + 2;
    if (item.addedRows > maxAllowed) continue;

    const lengthPenaltyRate = isPureExactContinuation
      ? 0.85
      : item.isExactMotif
        ? 2.4
        : 3.6;
    let score =
      item.avgKnotScore * 3.0 +
      item.colorFlowRatio * 3.5 +
      item.exactMotifBonus -
      (item.addedRows - minRows) * lengthPenaltyRate -
      item.foreignSwitchbacks * 1.2 -
      item.deadNeutralRows * 4.2;

    if (profile.isHorizontallySymmetric) {
      score += item.avgSym * 4.5;
    }

    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }

  return best.knots;
}

/**
 * Closes a Normal pattern into a seamless even-row repeating loop using either:
 * - `'bridge'`: visual color-period / reflection closure first, then pattern-aware knot bridge
 * - `'mirror'`: exact permutation inverse preserving row parity and neighbor orientation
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

    // Layer 1: exact visible color-period / color-reflection closure (handles Pixel Mode steady-state)
    const colorClosed = tryColorPatternClosure(normal, comp, palette);
    if (colorClosed) {
      return {
        normal: colorClosed,
        addedRows: Math.max(0, colorClosed.rows - normal.rows),
        strategy,
        isSeamless: true,
      };
    }

    // Layer 2: pattern-aware knot continuation, reflection, and routing bridge
    const extraKnots = buildPatternAwareNormalBridge(normal, comp);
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
    R >= 2 &&
    lastRow.length === getNormalRowKnotCount(N, R - 1) &&
    lastRow.every((k) => k === 'FBK' || k === 'BFK');

  if (lastRowHasNoSwaps) {
    for (let r = R - 2; r >= 0; r -= 1) {
      outKnots.push((normal.knots[r] ?? []).map(invertMirrorKnot));
    }
    if (outKnots.length % 2 !== 0) {
      outKnots.push(
        buildPatternAwareNeutralRow(N, outKnots.length, outKnots[outKnots.length - 1]),
      );
    }
  } else {
    outKnots.push(buildPatternAwareNeutralRow(N, outKnots.length, normal.knots[R - 1]));
    for (let r = R - 1; r >= 0; r -= 1) {
      outKnots.push((normal.knots[r] ?? []).map(invertMirrorKnot));
    }
    outKnots.push(
      buildPatternAwareNeutralRow(N, outKnots.length, outKnots[outKnots.length - 1]),
    );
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
