import { computeNormalPattern, getNormalRowKnotCount } from './normalEngine';
import type { ColorSwatch, NormalKnotType, NormalPatternData } from '../types/bracelet';

export interface NormalMismatch {
  row: number;
  idx: number;
  expected: string;
  actual: string;
}

export interface NormalSolveResult {
  knots: NormalKnotType[][];
  mismatches: NormalMismatch[];
  matchCount: number;
  totalKnots: number;
  matchRatio: number;
}

export interface NormalAutoSolveResult extends NormalSolveResult {
  initialStrings: string[];
}

interface KnotOption {
  type: NormalKnotType;
  winnerIsLeft: boolean;
  swaps: boolean;
  isSimple: boolean;
}

const KNOT_OPTIONS: readonly KnotOption[] = [
  { type: 'FK', winnerIsLeft: true, swaps: true, isSimple: true },
  { type: 'BK', winnerIsLeft: false, swaps: true, isSimple: true },
  { type: 'FBK', winnerIsLeft: true, swaps: false, isSimple: false },
  { type: 'BFK', winnerIsLeft: false, swaps: false, isSimple: false },
];

const FLIP_SWAP_SAME_WINNER: Record<NormalKnotType, NormalKnotType> = {
  FK: 'FBK',
  FBK: 'FK',
  BK: 'BFK',
  BFK: 'BK',
};

const MATCH_SCORE = 1000;
const NEXT_KNOT_LOOKAHEAD = 40;
const ROW_PLUS_TWO_LOOKAHEAD = 10;
const DIVERSITY_BONUS = 15;
const SIMPLE_KNOT_BONUS = 1;
const STRONG_SIMPLE_BONUS = 100;
const CHEVRON_FLOW_BONUS = 0.2;

const MAX_AUTO_SOLVE_EVALS = 160;
const MAX_REPAIR_EVALS = 16;

type SolverStrategy = 'spec' | 'simple-first' | 'partner-aware';

interface InternalSolveOutcome {
  result: NormalSolveResult;
  finalStrings: string[];
  repeatMatches: number;
  isRepeating: boolean;
  simpleKnotCount: number;
}

interface KnotRef {
  row: number;
  idx: number;
  leftCol: number;
  rightCol: number;
}

/**
 * Returns the next knot reached by a strand standing at `col` when entering `startRow`,
 * skipping resting edge rows automatically (at most 1 resting row for stringCount >= 2).
 */
function findNextKnotForColumn(
  col: number,
  startRow: number,
  stringCount: number,
  totalRows: number,
): KnotRef | null {
  if (stringCount < 2 || col < 0 || col >= stringCount) return null;

  for (let r = startRow; r < totalRows; r += 1) {
    const isEven = r % 2 === 0;
    const knotCount = getNormalRowKnotCount(stringCount, r);
    if (isEven) {
      const idx = Math.floor(col / 2);
      if (idx < knotCount) {
        const leftCol = idx * 2;
        return { row: r, idx, leftCol, rightCol: leftCol + 1 };
      }
    } else if (col > 0) {
      const idx = Math.floor((col - 1) / 2);
      if (idx < knotCount) {
        const leftCol = idx * 2 + 1;
        return { row: r, idx, leftCol, rightCol: leftCol + 1 };
      }
    }
  }

  return null;
}

function getColumnKnotInRow(
  col: number,
  row: number,
  stringCount: number,
  totalRows: number,
): KnotRef | null {
  if (row < 0 || row >= totalRows || stringCount < 2 || col < 0 || col >= stringCount) {
    return null;
  }
  const knotCount = getNormalRowKnotCount(stringCount, row);
  if (row % 2 === 0) {
    const idx = Math.floor(col / 2);
    if (idx < knotCount) {
      const leftCol = idx * 2;
      return { row, idx, leftCol, rightCol: leftCol + 1 };
    }
    return null;
  }
  if (col === 0) return null;
  const idx = Math.floor((col - 1) / 2);
  if (idx < knotCount) {
    const leftCol = idx * 2 + 1;
    return { row, idx, leftCol, rightCol: leftCol + 1 };
  }
  return null;
}

function scoreOutgoingStrand(
  colorId: string,
  destCol: number,
  nextRow: number,
  targetGrid: string[][],
  stringCount: number,
  totalRows: number,
  strategy: SolverStrategy,
  decidedNextRow: string[] | null,
): number {
  const nextKnot = findNextKnotForColumn(destCol, nextRow, stringCount, totalRows);
  if (!nextKnot) return 0;

  let bonus = 0;
  const nextTarget = targetGrid[nextKnot.row]?.[nextKnot.idx];

  if (strategy === 'partner-aware' && nextKnot.row === nextRow && decidedNextRow) {
    const partnerCol = destCol === nextKnot.leftCol ? nextKnot.rightCol : nextKnot.leftCol;
    const partnerDecided =
      partnerCol < destCol ? decidedNextRow[partnerCol] : '';
    if (partnerDecided) {
      if (nextTarget && nextTarget === colorId && partnerDecided !== nextTarget) {
        bonus += NEXT_KNOT_LOOKAHEAD;
      } else if (partnerDecided !== colorId) {
        // Keep diverse colors paired in the next row instead of creating stranded doubles (A,A)
        bonus += DIVERSITY_BONUS;
      }
    } else if (nextTarget && nextTarget === colorId) {
      bonus += NEXT_KNOT_LOOKAHEAD;
    }
  } else if (nextTarget && nextTarget === colorId) {
    bonus += NEXT_KNOT_LOOKAHEAD;
  }

  // Row + 2 reachability heuristic: from nextKnot, strand exits via either leftCol or rightCol
  const reachLeft = findNextKnotForColumn(nextKnot.leftCol, nextKnot.row + 1, stringCount, totalRows);
  const reachRight = findNextKnotForColumn(nextKnot.rightCol, nextKnot.row + 1, stringCount, totalRows);
  if (
    (reachLeft && targetGrid[reachLeft.row]?.[reachLeft.idx] === colorId) ||
    (reachRight && targetGrid[reachRight.row]?.[reachRight.idx] === colorId)
  ) {
    bonus += ROW_PLUS_TWO_LOOKAHEAD;
  }

  return bonus;
}

function chooseBestKnot(
  leftColor: string,
  rightColor: string,
  target: string | undefined,
  row: number,
  idx: number,
  knotCount: number,
  leftCol: number,
  rightCol: number,
  targetGrid: string[][],
  stringCount: number,
  totalRows: number,
  strategy: SolverStrategy,
  decidedNextRow: string[] | null,
): KnotOption {
  const isLeftHalf = idx + 0.5 <= knotCount / 2;
  const nextRow = row + 1;
  const simpleBonus = strategy === 'simple-first' ? STRONG_SIMPLE_BONUS : SIMPLE_KNOT_BONUS;

  // Compute lookahead for swap vs no-swap once instead of repeating per knot type
  const swapLookahead =
    scoreOutgoingStrand(
      rightColor,
      leftCol,
      nextRow,
      targetGrid,
      stringCount,
      totalRows,
      strategy,
      decidedNextRow,
    ) +
    scoreOutgoingStrand(
      leftColor,
      rightCol,
      nextRow,
      targetGrid,
      stringCount,
      totalRows,
      strategy,
      decidedNextRow,
    );
  const noSwapLookahead =
    scoreOutgoingStrand(
      leftColor,
      leftCol,
      nextRow,
      targetGrid,
      stringCount,
      totalRows,
      strategy,
      decidedNextRow,
    ) +
    scoreOutgoingStrand(
      rightColor,
      rightCol,
      nextRow,
      targetGrid,
      stringCount,
      totalRows,
      strategy,
      decidedNextRow,
    );

  let bestOption: KnotOption = KNOT_OPTIONS[0];
  let bestScore = -Infinity;

  for (let i = 0; i < KNOT_OPTIONS.length; i += 1) {
    const opt = KNOT_OPTIONS[i];
    const winner = opt.winnerIsLeft ? leftColor : rightColor;
    let score = opt.swaps ? swapLookahead : noSwapLookahead;

    if (target && winner === target) {
      score += MATCH_SCORE;
    }
    if (opt.isSimple) {
      score += simpleBonus;
    }
    if ((isLeftHalf && opt.type === 'FK') || (!isLeftHalf && opt.type === 'BK')) {
      score += CHEVRON_FLOW_BONUS;
    }

    if (score > bestScore) {
      bestScore = score;
      bestOption = opt;
    }
  }

  return bestOption;
}

function findFirstUsedColor(targetGrid: string[][]): string {
  for (let r = 0; r < targetGrid.length; r += 1) {
    const row = targetGrid[r];
    if (!row) continue;
    for (let i = 0; i < row.length; i += 1) {
      const color = row[i];
      if (color) return color;
    }
  }
  return '';
}

function normalizeInitialStrings(
  source: string[],
  stringCount: number,
  fallbackColor: string,
): string[] {
  const safeFallback = source[0] || fallbackColor;
  return Array.from({ length: stringCount }, (_, i) => source[i] || safeFallback);
}

function solveFromRow(
  initialStrings: string[],
  targetGrid: string[][],
  stringCount: number,
  strategy: SolverStrategy,
  fixedKnots: NormalKnotType[][] | null,
  fixedThroughRow: number,
  forcedFlip?: { row: number; idx: number },
): InternalSolveOutcome {
  const totalRows = targetGrid.length;
  const fallbackColor = findFirstUsedColor(targetGrid);
  const startStrings = normalizeInitialStrings(initialStrings, stringCount, fallbackColor);
  const current = startStrings.slice();

  const knots: NormalKnotType[][] = [];
  const mismatches: NormalMismatch[] = [];
  let matchCount = 0;
  let totalKnots = 0;
  let simpleKnotCount = 0;

  for (let row = 0; row < totalRows; row += 1) {
    const isEven = row % 2 === 0;
    const knotCount = getNormalRowKnotCount(stringCount, row);
    const rowKnots: NormalKnotType[] = new Array<NormalKnotType>(knotCount);
    const targetRow = targetGrid[row];
    const decidedNextRow =
      strategy === 'partner-aware' ? current.slice() : null;

    for (let idx = 0; idx < knotCount; idx += 1) {
      const leftCol = isEven ? idx * 2 : idx * 2 + 1;
      const rightCol = leftCol + 1;
      const leftColor = current[leftCol];
      const rightColor = current[rightCol];
      const target = targetRow?.[idx] || undefined;

      let chosenType: NormalKnotType;
      let swaps: boolean;
      let winner: string;

      if (fixedKnots && row <= fixedThroughRow) {
        const baseType = fixedKnots[row]?.[idx] ?? 'FK';
        chosenType =
          forcedFlip && forcedFlip.row === row && forcedFlip.idx === idx
            ? FLIP_SWAP_SAME_WINNER[baseType]
            : baseType;
        swaps = chosenType === 'FK' || chosenType === 'BK';
        winner = chosenType === 'FK' || chosenType === 'FBK' ? leftColor : rightColor;
      } else {
        const best = chooseBestKnot(
          leftColor,
          rightColor,
          target,
          row,
          idx,
          knotCount,
          leftCol,
          rightCol,
          targetGrid,
          stringCount,
          totalRows,
          strategy,
          decidedNextRow,
        );
        chosenType = best.type;
        swaps = best.swaps;
        winner = best.winnerIsLeft ? leftColor : rightColor;
      }

      rowKnots[idx] = chosenType;
      if (swaps) {
        simpleKnotCount += 1;
        current[leftCol] = rightColor;
        current[rightCol] = leftColor;
      }
      if (decidedNextRow) {
        decidedNextRow[leftCol] = current[leftCol];
        decidedNextRow[rightCol] = current[rightCol];
      }

      if (target) {
        totalKnots += 1;
        if (winner === target) {
          matchCount += 1;
        } else {
          mismatches.push({
            row,
            idx,
            expected: target,
            actual: winner,
          });
        }
      }
    }

    knots.push(rowKnots);
  }

  let repeatMatches = 0;
  for (let i = 0; i < stringCount; i += 1) {
    if (current[i] === startStrings[i]) {
      repeatMatches += 1;
    }
  }

  return {
    result: {
      knots,
      mismatches,
      matchCount,
      totalKnots,
      matchRatio: totalKnots === 0 ? 1 : matchCount / totalKnots,
    },
    finalStrings: current,
    repeatMatches,
    isRepeating: stringCount === 0 || repeatMatches === stringCount,
    simpleKnotCount,
  };
}

function solveInternal(
  initialStrings: string[],
  targetGrid: string[][],
  stringCount: number,
  enableMultiPass: boolean,
): InternalSolveOutcome {
  if (stringCount < 2 || targetGrid.length === 0) {
    const startStrings = normalizeInitialStrings(initialStrings, Math.max(0, stringCount), '');
    return {
      result: {
        knots: targetGrid.map(() => []),
        mismatches: [],
        matchCount: 0,
        totalKnots: 0,
        matchRatio: 1,
      },
      finalStrings: startStrings,
      repeatMatches: startStrings.length,
      isRepeating: true,
      simpleKnotCount: 0,
    };
  }

  let bestStrategy: SolverStrategy = 'spec';
  let best = solveFromRow(initialStrings, targetGrid, stringCount, 'spec', null, -1);

  if (best.result.mismatches.length === 0) {
    return best;
  }

  // Try partner-aware and simple-first strategies whenever greedy lookahead misses a knot.
  const fallbackStrategies: SolverStrategy[] = enableMultiPass
    ? ['partner-aware', 'simple-first']
    : ['simple-first'];

  for (const strategy of fallbackStrategies) {
    const attempt = solveFromRow(initialStrings, targetGrid, stringCount, strategy, null, -1);
    if (isBetterOutcome(attempt, best)) {
      best = attempt;
      bestStrategy = strategy;
      if (best.result.mismatches.length === 0) {
        return best;
      }
    }
  }

  if (!enableMultiPass || best.result.mismatches.length === 0) {
    return best;
  }

  // Bounded ancestor flip repair: tries keeping a previous knot's winner while toggling swap
  // (FK<->FBK or BK<->BFK) when a deeper row needed the opposite outgoing routing.
  let repairEvals = 0;
  const seen = new Set<string>();

  for (let m = 0; m < best.result.mismatches.length && m < 5 && repairEvals < MAX_REPAIR_EVALS; m += 1) {
    const mismatch = best.result.mismatches[m];
    const isEven = mismatch.row % 2 === 0;
    const colsToCheck = isEven
      ? [mismatch.idx * 2, mismatch.idx * 2 + 1]
      : [mismatch.idx * 2 + 1, mismatch.idx * 2 + 2];

    const candidates: Array<{ row: number; idx: number }> = [];
    for (let dist = 1; dist <= 2; dist += 1) {
      const ancRow = mismatch.row - dist;
      if (ancRow < 0) continue;
      for (const col of colsToCheck) {
        const ref = getColumnKnotInRow(col, ancRow, stringCount, targetGrid.length);
        if (!ref) continue;
        const key = `${ref.row}:${ref.idx}`;
        if (!seen.has(key)) {
          seen.add(key);
          candidates.push({ row: ref.row, idx: ref.idx });
        }
      }
    }

    for (const cand of candidates) {
      if (repairEvals >= MAX_REPAIR_EVALS) break;
      repairEvals += 1;
      const attempt = solveFromRow(
        initialStrings,
        targetGrid,
        stringCount,
        bestStrategy,
        best.result.knots,
        cand.row,
        cand,
      );
      if (attempt.result.matchCount > best.result.matchCount) {
        best = attempt;
        if (best.result.mismatches.length === 0) {
          return best;
        }
      }
    }
  }

  return best;
}

function isBetterOutcome(candidate: InternalSolveOutcome, current: InternalSolveOutcome): boolean {
  if (candidate.result.matchCount !== current.result.matchCount) {
    return candidate.result.matchCount > current.result.matchCount;
  }
  if (candidate.isRepeating !== current.isRepeating) {
    return candidate.isRepeating;
  }
  if (candidate.repeatMatches !== current.repeatMatches) {
    return candidate.repeatMatches > current.repeatMatches;
  }
  return candidate.simpleKnotCount > current.simpleKnotCount;
}

function collectColorFrequency(
  targetGrid: string[][],
  paletteIds: string[],
): { orderedUsed: string[]; counts: Map<string, number> } {
  const counts = new Map<string, number>();
  for (let r = 0; r < targetGrid.length; r += 1) {
    const row = targetGrid[r];
    if (!row) continue;
    for (let i = 0; i < row.length; i += 1) {
      const id = row[i];
      if (!id) continue;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }

  const allUsed = Array.from(counts.keys()).sort(
    (a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0),
  );

  if (paletteIds.length === 0) {
    return { orderedUsed: allUsed, counts };
  }

  const paletteSet = new Set(paletteIds);
  const filtered = allUsed.filter((id) => paletteSet.has(id));
  if (filtered.length > 0) {
    return { orderedUsed: filtered, counts };
  }

  if (allUsed.length > 0) {
    return { orderedUsed: allUsed, counts };
  }

  return { orderedUsed: Array.from(paletteSet), counts };
}

function buildFrequencyAllocation(
  orderedColors: string[],
  counts: Map<string, number>,
  stringCount: number,
): string[] {
  if (orderedColors.length === 0 || stringCount <= 0) return [];
  if (orderedColors.length >= stringCount) {
    return orderedColors.slice(0, stringCount);
  }

  // Ensure every used color gets at least 1 strand when slots allow, then apportion remainder.
  const alloc = new Map<string, number>();
  let assigned = 0;
  let totalWeight = 0;
  for (const color of orderedColors) {
    alloc.set(color, 1);
    assigned += 1;
    totalWeight += Math.max(1, counts.get(color) ?? 1);
  }

  const remaining = stringCount - assigned;
  if (remaining > 0) {
    const remainders: Array<{ color: string; frac: number }> = [];
    let extraAssigned = 0;
    for (const color of orderedColors) {
      const exact = ((Math.max(1, counts.get(color) ?? 1)) / totalWeight) * remaining;
      const whole = Math.floor(exact);
      alloc.set(color, (alloc.get(color) ?? 0) + whole);
      extraAssigned += whole;
      remainders.push({ color, frac: exact - whole });
    }
    remainders.sort((a, b) => b.frac - a.frac);
    let idx = 0;
    while (extraAssigned < remaining) {
      const color = remainders[idx % remainders.length].color;
      alloc.set(color, (alloc.get(color) ?? 0) + 1);
      extraAssigned += 1;
      idx += 1;
    }
  }

  // Interleave colors round-robin so frequent colors sit evenly across the bracelet width.
  const result: string[] = [];
  const left = new Map(alloc);
  while (result.length < stringCount) {
    let added = false;
    for (const color of orderedColors) {
      const count = left.get(color) ?? 0;
      if (count > 0 && result.length < stringCount) {
        result.push(color);
        left.set(color, count - 1);
        added = true;
      }
    }
    if (!added) break;
  }

  return result;
}

function buildMirroredAllocation(interleaved: string[], stringCount: number): string[] {
  if (stringCount <= 0 || interleaved.length === 0) return [];
  const out = new Array<string>(stringCount);
  let left = 0;
  let right = stringCount - 1;
  let cursor = 0;

  while (left <= right) {
    const color = interleaved[cursor % interleaved.length];
    out[left] = color;
    if (left !== right) {
      out[right] = color;
    }
    left += 1;
    right -= 1;
    cursor += 1;
  }
  return out;
}

function buildRowSeededPairs(
  targetGrid: string[][],
  stringCount: number,
  fallbackColors: string[],
  partnerMode: 'duplicate' | 'complement',
): string[] {
  const result = new Array<string>(stringCount);
  const row0 = targetGrid[0] ?? [];
  const row0Count = getNormalRowKnotCount(stringCount, 0);
  const fallback = fallbackColors[0] ?? '';

  for (let idx = 0; idx < row0Count; idx += 1) {
    const primary = row0[idx] || fallbackColors[idx % fallbackColors.length] || fallback;
    let partner = primary;

    if (partnerMode === 'complement') {
      // Look down the partner column's next diagonal appearances for a contrasting color
      const rightCol = idx * 2 + 1;
      const nextKnot = findNextKnotForColumn(rightCol, 1, stringCount, targetGrid.length);
      const nextColor = nextKnot ? targetGrid[nextKnot.row]?.[nextKnot.idx] : undefined;
      if (nextColor && nextColor !== primary) {
        partner = nextColor;
      } else {
        const edgeKnot = findNextKnotForColumn(idx * 2, 1, stringCount, targetGrid.length);
        const edgeColor = edgeKnot ? targetGrid[edgeKnot.row]?.[edgeKnot.idx] : undefined;
        if (edgeColor && edgeColor !== primary) {
          partner = edgeColor;
        } else if (fallbackColors.length > 1) {
          partner = fallbackColors[0] === primary ? fallbackColors[1] : fallbackColors[0];
        }
      }
    }

    result[idx * 2] = primary;
    result[idx * 2 + 1] = partner;
  }

  // Handle trailing odd strand
  for (let col = row0Count * 2; col < stringCount; col += 1) {
    result[col] =
      targetGrid[1]?.[Math.max(0, row0Count - 1)] ||
      fallbackColors[col % Math.max(1, fallbackColors.length)] ||
      fallback;
  }

  return result;
}

function buildColumnFirstAppearanceSeed(
  targetGrid: string[][],
  stringCount: number,
  fallbackColors: string[],
): string[] {
  const fallback = fallbackColors[0] ?? '';
  const seed = new Array<string>(stringCount);
  const row0Count = getNormalRowKnotCount(stringCount, 0);

  for (let idx = 0; idx < row0Count; idx += 1) {
    const colA = idx * 2;
    const colB = colA + 1;
    const primary = targetGrid[0]?.[idx] || fallback;
    let secondary = '';

    for (let r = 1; r < targetGrid.length; r += 1) {
      const knot = getColumnKnotInRow(colA, r, stringCount, targetGrid.length);
      const c = knot ? targetGrid[knot.row]?.[knot.idx] : undefined;
      if (c && c !== primary) {
        secondary = c;
        break;
      }
    }
    if (!secondary) {
      for (let r = 1; r < targetGrid.length; r += 1) {
        const knot = getColumnKnotInRow(colB, r, stringCount, targetGrid.length);
        const c = knot ? targetGrid[knot.row]?.[knot.idx] : undefined;
        if (c && c !== primary) {
          secondary = c;
          break;
        }
      }
    }

    const placePrimaryLeft = idx < row0Count / 2;
    seed[colA] = placePrimaryLeft ? primary : secondary || primary;
    seed[colB] = placePrimaryLeft ? secondary || primary : primary;
  }

  for (let col = row0Count * 2; col < stringCount; col += 1) {
    seed[col] = fallback;
  }

  return seed;
}

function buildFirstAppearanceMirroredSeed(
  targetGrid: string[][],
  stringCount: number,
  orderedUsed: string[],
): string[] {
  const seen = new Set<string>();
  const firstOrder: string[] = [];
  for (let r = 0; r < targetGrid.length; r += 1) {
    const row = targetGrid[r];
    if (!row) continue;
    for (let i = 0; i < row.length; i += 1) {
      const c = row[i];
      if (c && !seen.has(c)) {
        seen.add(c);
        firstOrder.push(c);
      }
    }
  }
  for (const c of orderedUsed) {
    if (!seen.has(c)) {
      seen.add(c);
      firstOrder.push(c);
    }
  }
  return buildMirroredAllocation(firstOrder, stringCount);
}

function isTargetHorizontallySymmetric(targetGrid: string[][]): boolean {
  let checks = 0;
  let matches = 0;
  for (let r = 0; r < targetGrid.length; r += 1) {
    const row = targetGrid[r];
    if (!row) continue;
    const len = row.length;
    for (let i = 0; i < Math.floor(len / 2); i += 1) {
      checks += 1;
      if (row[i] === row[len - 1 - i]) matches += 1;
    }
  }
  return checks > 0 && matches / checks >= 0.85;
}

function buildCandidateStrings(
  targetGrid: string[][],
  stringCount: number,
  orderedUsed: string[],
  counts: Map<string, number>,
  baseInitialStrings?: string[],
): string[][] {
  const seen = new Set<string>();
  const candidates: string[][] = [];
  const fallback = orderedUsed[0] ?? '';

  const pushUnique = (arr: string[] | undefined): void => {
    if (!arr || arr.length === 0 || stringCount <= 0) return;
    const normalized = normalizeInitialStrings(arr, stringCount, fallback);
    const key = normalized.join('\u0001');
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push(normalized);
  };

  if (baseInitialStrings && baseInitialStrings.length > 0) {
    pushUnique(baseInitialStrings);
  }

  // Row-0 seeded pairs (duplicated & complementary partner)
  pushUnique(buildRowSeededPairs(targetGrid, stringCount, orderedUsed, 'complement'));
  pushUnique(buildRowSeededPairs(targetGrid, stringCount, orderedUsed, 'duplicate'));
  pushUnique(buildColumnFirstAppearanceSeed(targetGrid, stringCount, orderedUsed));
  pushUnique(buildFirstAppearanceMirroredSeed(targetGrid, stringCount, orderedUsed));

  // Frequency-weighted allocations (interleaved & mirrored)
  const interleaved = buildFrequencyAllocation(orderedUsed, counts, stringCount);
  pushUnique(interleaved);
  pushUnique(buildMirroredAllocation(interleaved, stringCount));

  return candidates;
}

function rankColorsForMismatches(
  mismatches: NormalMismatch[],
  orderedUsed: string[],
): string[] {
  if (mismatches.length === 0) return orderedUsed;
  const deficit = new Map<string, number>();
  for (const m of mismatches) {
    deficit.set(m.expected, (deficit.get(m.expected) ?? 0) + 1);
  }
  return orderedUsed.slice().sort((a, b) => (deficit.get(b) ?? 0) - (deficit.get(a) ?? 0));
}

function rankSlotsForMismatches(
  mismatches: NormalMismatch[],
  stringCount: number,
): number[] {
  const weights = new Float64Array(stringCount);
  for (let i = 0; i < mismatches.length; i += 1) {
    const m = mismatches[i];
    const rowWeight = 1 / (1 + m.row * 0.25);
    const col = m.row % 2 === 0 ? m.idx * 2 : m.idx * 2 + 1;
    for (let s = 0; s < stringCount; s += 1) {
      const dist = Math.min(Math.abs(s - col), Math.abs(s - (col + 1)));
      if (dist <= 3) {
        weights[s] += rowWeight / (1 + dist * 0.5);
      }
    }
  }
  return Array.from({ length: stringCount }, (_, i) => i).sort(
    (a, b) => weights[b] - weights[a] || a - b,
  );
}

/**
 * Extracts each knot's resulting winner color ID matrix `[row][idx]` from a Normal pattern.
 */
export function extractNormalTargetGrid(
  normal: NormalPatternData,
  palette: ColorSwatch[],
): string[][] {
  const computed = computeNormalPattern(normal, palette);
  return computed.knots.map((row) => row.map((knot) => knot.winnerColorId));
}

/**
 * Solves Normal knot types (`FK`, `BK`, `FBK`, `BFK`) for a fixed top strand ordering
 * against a target staggered pixel grid `[row][idx] -> ColorSwatch.id`.
 */
export function solveNormalKnotsForStrings(
  initialStrings: string[],
  targetGrid: string[][],
  stringCount: number,
): NormalSolveResult {
  return solveInternal(initialStrings, targetGrid, stringCount, true).result;
}

/**
 * Finds an optimized top strand ordering and matching Normal knot matrix for a painted
 * staggered pixel grid `[row][idx] -> ColorSwatch.id`.
 */
export function autoSolveNormalFromPixels(
  targetGrid: string[][],
  stringCount: number,
  paletteIds: string[],
  baseInitialStrings?: string[],
): NormalAutoSolveResult {
  const safeCount = Math.max(0, stringCount);
  if (safeCount < 2 || targetGrid.length === 0) {
    const emptyStrings = normalizeInitialStrings(baseInitialStrings ?? [], safeCount, paletteIds[0] ?? '');
    const solved = solveInternal(emptyStrings, targetGrid, safeCount, false);
    return { ...solved.result, initialStrings: emptyStrings };
  }

  const { orderedUsed, counts } = collectColorFrequency(targetGrid, paletteIds);
  const candidates = buildCandidateStrings(
    targetGrid,
    safeCount,
    orderedUsed,
    counts,
    baseInitialStrings,
  );

  let bestStrings = candidates[0] ?? normalizeInitialStrings(baseInitialStrings ?? [], safeCount, orderedUsed[0] ?? '');
  let bestOutcome = solveInternal(bestStrings, targetGrid, safeCount, false);
  let evals = 1;

  for (let i = 1; i < candidates.length && evals < MAX_AUTO_SOLVE_EVALS; i += 1) {
    const cand = candidates[i];
    const outcome = solveInternal(cand, targetGrid, safeCount, false);
    evals += 1;
    if (isBetterOutcome(outcome, bestOutcome)) {
      bestStrings = cand;
      bestOutcome = outcome;
    }
  }

  // Bounded first-improvement coordinate descent (color edits + swaps + symmetric swaps).
  const isSymmetric = isTargetHorizontallySymmetric(targetGrid);
  const halfCount = Math.floor(safeCount / 2);

  while (
    evals < MAX_AUTO_SOLVE_EVALS &&
    !(bestOutcome.result.matchRatio === 1 && bestOutcome.isRepeating)
  ) {
    let improved = false;

    // 0. For horizontally symmetric motifs, test mirrored slot swaps first for rapid convergence.
    if (isSymmetric && halfCount >= 2) {
      for (let i = 0; i < halfCount && evals < MAX_AUTO_SOLVE_EVALS; i += 1) {
        const mi = safeCount - 1 - i;
        for (let j = i + 1; j < halfCount && evals < MAX_AUTO_SOLVE_EVALS; j += 1) {
          const mj = safeCount - 1 - j;
          if (bestStrings[i] === bestStrings[j] && bestStrings[mi] === bestStrings[mj]) continue;
          const trial = bestStrings.slice();
          const tmpL = trial[i];
          trial[i] = trial[j];
          trial[j] = tmpL;
          const tmpR = trial[mi];
          trial[mi] = trial[mj];
          trial[mj] = tmpR;
          const outcome = solveInternal(trial, targetGrid, safeCount, false);
          evals += 1;
          if (isBetterOutcome(outcome, bestOutcome)) {
            bestStrings = trial;
            bestOutcome = outcome;
            improved = true;
            break;
          }
        }
        if (improved) break;
      }
      if (improved) continue;
    }

    const rankedColors = rankColorsForMismatches(bestOutcome.result.mismatches, orderedUsed);
    const rankedSlots = rankSlotsForMismatches(bestOutcome.result.mismatches, safeCount);

    // 1. Single-slot color changes
    for (let si = 0; si < rankedSlots.length && evals < MAX_AUTO_SOLVE_EVALS; si += 1) {
      const slot = rankedSlots[si];
      const original = bestStrings[slot];

      for (let ci = 0; ci < rankedColors.length && evals < MAX_AUTO_SOLVE_EVALS; ci += 1) {
        const nextColor = rankedColors[ci];
        if (nextColor === original) continue;

        const trial = bestStrings.slice();
        trial[slot] = nextColor;
        const outcome = solveInternal(trial, targetGrid, safeCount, false);
        evals += 1;

        if (isBetterOutcome(outcome, bestOutcome)) {
          bestStrings = trial;
          bestOutcome = outcome;
          improved = true;
          break;
        }
      }
      if (improved) break;
    }

    if (improved) continue;

    // 2. Adjacent slot swaps
    for (let i = 0; i < safeCount - 1 && evals < MAX_AUTO_SOLVE_EVALS; i += 1) {
      if (bestStrings[i] === bestStrings[i + 1]) continue;
      const trial = bestStrings.slice();
      trial[i] = bestStrings[i + 1];
      trial[i + 1] = bestStrings[i];
      const outcome = solveInternal(trial, targetGrid, safeCount, false);
      evals += 1;

      if (isBetterOutcome(outcome, bestOutcome)) {
        bestStrings = trial;
        bestOutcome = outcome;
        improved = true;
        break;
      }
    }

    if (improved) continue;

    // 3. Non-adjacent slot swaps (prioritizing mismatch-relevant slots)
    for (let a = 0; a < rankedSlots.length && evals < MAX_AUTO_SOLVE_EVALS; a += 1) {
      const i = rankedSlots[a];
      for (let b = a + 1; b < rankedSlots.length && evals < MAX_AUTO_SOLVE_EVALS; b += 1) {
        const j = rankedSlots[b];
        if (Math.abs(i - j) <= 1 || bestStrings[i] === bestStrings[j]) continue;

        const trial = bestStrings.slice();
        trial[i] = bestStrings[j];
        trial[j] = bestStrings[i];
        const outcome = solveInternal(trial, targetGrid, safeCount, false);
        evals += 1;

        if (isBetterOutcome(outcome, bestOutcome)) {
          bestStrings = trial;
          bestOutcome = outcome;
          improved = true;
          break;
        }
      }
      if (improved) break;
    }

    if (!improved) break;
  }

  // Final ancestor-flip repair pass on the winning strand order if any mismatches remain.
  if (bestOutcome.result.mismatches.length > 0) {
    const repaired = solveInternal(bestStrings, targetGrid, safeCount, true);
    if (isBetterOutcome(repaired, bestOutcome)) {
      bestOutcome = repaired;
    }
  }

  return {
    ...bestOutcome.result,
    initialStrings: bestStrings,
  };
}
