import type {
  AlphaComputation,
  AlphaWeftThread,
  ColorSwatch,
  NormalComputation,
  NormalKnotType,
} from '../../types/bracelet';
import { getSwatchLetter } from '../../data/palettes';
import { getContrastArrowColor } from '../../core/yarnShader';

export type PdfTheme = 'light' | 'dark' | 'mono';

interface NormalPdfDiagramProps {
  comp: NormalComputation;
  palette: ColorSwatch[];
  startRow: number;
  endRow: number;
  repeatBoundaryInterval: number;
  includeGrid: boolean;
  includeArrows: boolean;
  pdfTheme: PdfTheme;
}

interface AlphaPdfDiagramProps {
  comp: AlphaComputation;
  palette: ColorSwatch[];
  startRow: number;
  endRow: number;
  repeatBoundaryInterval: number;
  includeGrid: boolean;
  includeArrows: boolean;
  pdfTheme: PdfTheme;
}

function getDiagramPalette(pdfTheme: PdfTheme) {
  if (pdfTheme === 'dark') {
    return {
      isMono: false,
      accent: '#F2A900',
      mutedInk: '#B8AA92',
      guideStroke: 'rgba(246, 235, 203, 0.16)',
      casing: '#161412',
      knotStroke: 'rgba(246, 235, 203, 0.42)',
      tabStroke: 'rgba(246, 235, 203, 0.35)',
      warpFill: '#24201B',
      warpStroke: 'rgba(246, 235, 203, 0.48)',
      checkFill: '#201C18',
      checkStroke: '#8C7F6A',
      monoInk: '#F6EBCB',
    };
  }
  if (pdfTheme === 'mono') {
    return {
      isMono: true,
      accent: '#222222',
      mutedInk: '#333333',
      guideStroke: '#CCCCCC',
      casing: '#FFFFFF',
      knotStroke: '#222222',
      tabStroke: '#222222',
      warpFill: '#FFFFFF',
      warpStroke: '#444444',
      checkFill: '#FFFFFF',
      checkStroke: '#333333',
      monoInk: '#171717',
    };
  }
  return {
    isMono: false,
    accent: '#15585D',
    mutedInk: '#526063',
    guideStroke: '#D9D2C5',
    casing: '#FFFFFF',
    knotStroke: '#3A2E21',
    tabStroke: '#5E5346',
    warpFill: '#EFECE4',
    warpStroke: '#6A6054',
    checkFill: '#FFFFFF',
    checkStroke: '#8C8478',
    monoInk: '#171717',
  };
}

const KNOT_GLYPH: Record<NormalKnotType, string> = {
  FK: '↘',
  BK: '↙',
  FBK: '↘↙',
  BFK: '↙↘',
};

function getSwatchLabelMap(palette: ColorSwatch[]): Map<string, string> {
  const map = new Map<string, string>();
  palette.forEach((swatch, i) => {
    map.set(swatch.id, swatch.label ?? getSwatchLetter(i));
  });
  return map;
}

function buildSmoothPath(
  pts: Array<{ x: number; y: number }>,
  cornerRadius: number,
): string {
  if (pts.length < 2) return '';
  const parts: string[] = [`M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`];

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
      parts.push(`L ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`);
      continue;
    }

    const r = Math.min(cornerRadius, len1 * 0.42, len2 * 0.42);
    const sx = curr.x - (dx1 / len1) * r;
    const sy = curr.y - (dy1 / len1) * r;
    const ex = curr.x + (dx2 / len2) * r;
    const ey = curr.y + (dy2 / len2) * r;
    parts.push(
      `L ${sx.toFixed(2)} ${sy.toFixed(2)} Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${ex.toFixed(2)} ${ey.toFixed(2)}`,
    );
  }

  const last = pts[pts.length - 1];
  parts.push(`L ${last.x.toFixed(2)} ${last.y.toFixed(2)}`);
  return parts.join(' ');
}

function normalArrowD(cx: number, cy: number, r: number, knotType: NormalKnotType): string {
  const s = r * 0.54;
  const head = Math.max(3.4, r * 0.31);

  const headPath = (tx: number, ty: number, angle: number) => {
    const xA = tx - head * Math.cos(angle - 0.58);
    const yA = ty - head * Math.sin(angle - 0.58);
    const xB = tx - head * Math.cos(angle + 0.58);
    const yB = ty - head * Math.sin(angle + 0.58);
    return `M ${xA.toFixed(2)} ${yA.toFixed(2)} L ${tx.toFixed(2)} ${ty.toFixed(2)} L ${xB.toFixed(2)} ${yB.toFixed(2)}`;
  };

  if (knotType === 'FK') {
    const x1 = cx - s * 0.85;
    const y1 = cy - s * 0.85;
    const x2 = cx + s * 0.88;
    const y2 = cy + s * 0.88;
    const ang = Math.atan2(y2 - y1, x2 - x1);
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)} ${headPath(x2, y2, ang)}`;
  }
  if (knotType === 'BK') {
    const x1 = cx + s * 0.85;
    const y1 = cy - s * 0.85;
    const x2 = cx - s * 0.88;
    const y2 = cy + s * 0.88;
    const ang = Math.atan2(y2 - y1, x2 - x1);
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)} ${headPath(x2, y2, ang)}`;
  }
  if (knotType === 'FBK') {
    const x1 = cx - s * 0.52;
    const y1 = cy - s * 0.92;
    const xm = cx + s * 0.56;
    const ym = cy;
    const x2 = cx - s * 0.56;
    const y2 = cy + s * 0.9;
    const ang = Math.atan2(y2 - ym, x2 - xm);
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} Q ${(xm + s * 0.22).toFixed(2)} ${ym.toFixed(2)} ${(xm * 0.86 + x2 * 0.14).toFixed(2)} ${(ym + s * 0.14).toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)} ${headPath(x2, y2, ang)}`;
  }

  const x1 = cx + s * 0.52;
  const y1 = cy - s * 0.92;
  const xm = cx - s * 0.56;
  const ym = cy;
  const x2 = cx + s * 0.56;
  const y2 = cy + s * 0.9;
  const ang = Math.atan2(y2 - ym, x2 - xm);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} Q ${(xm - s * 0.22).toFixed(2)} ${ym.toFixed(2)} ${(xm * 0.86 + x2 * 0.14).toFixed(2)} ${(ym + s * 0.14).toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)} ${headPath(x2, y2, ang)}`;
}

function alphaArrowD(cx: number, cy: number, r: number, direction: 'R' | 'L'): string {
  const halfLen = r * 0.46;
  const head = Math.max(2.6, r * 0.34);
  const dir = direction === 'R' ? 1 : -1;
  const xStart = cx - dir * halfLen;
  const xTip = cx + dir * halfLen;
  const xWing = xTip - dir * head;
  const yTop = cy - head * 0.82;
  const yBot = cy + head * 0.82;
  return `M ${xStart.toFixed(2)} ${cy.toFixed(2)} L ${xTip.toFixed(2)} ${cy.toFixed(2)} M ${xWing.toFixed(2)} ${yTop.toFixed(2)} L ${xTip.toFixed(2)} ${cy.toFixed(2)} L ${xWing.toFixed(2)} ${yBot.toFixed(2)}`;
}

export function NormalPdfDiagram({
  comp,
  palette,
  startRow,
  endRow,
  repeatBoundaryInterval,
  includeGrid,
  includeArrows,
  pdfTheme,
}: NormalPdfDiagramProps) {
  const dp = getDiagramPalette(pdfTheme);
  const monochrome = dp.isMono;
  const sliceRows = Math.max(0, endRow - startRow);
  const labelMap = getSwatchLabelMap(palette);
  const colorById = new Map(palette.map((s) => [s.id, s.hex]));

  const cellW = 34;
  const cellH = 38;
  const padLeft = 52;
  const padRight = 72;
  const topPad = 58;
  const botPad = 24;
  const knotR = 13.2;
  const stringW = 6.0;
  const edgeOut = 12;

  const spanW = Math.max(0, comp.stringCount - 1) * cellW;
  const totalW = Math.max(260, padLeft + spanW + padRight);
  const gridLeft = padLeft + Math.max(0, (totalW - (padLeft + spanW + padRight)) / 2);
  const headerY = topPad - 8;
  const gridTop = topPad + cellH * 0.6;
  const footerY = (sliceRows > 0 ? gridTop + (sliceRows - 1) * cellH : gridTop) + cellH * 0.62;
  const totalH = footerY + botPad;

  const knotCenters: Array<Array<{ x: number; y: number }>> = [];
  for (let i = 0; i < sliceRows; i += 1) {
    const r = startRow + i;
    const y = gridTop + i * cellH;
    const isEven = r % 2 === 0;
    const count = isEven ? Math.floor(comp.stringCount / 2) : Math.floor((comp.stringCount - 1) / 2);
    const centers: Array<{ x: number; y: number }> = [];
    for (let k = 0; k < count; k += 1) {
      const leftCol = isEven ? k * 2 : k * 2 + 1;
      centers.push({ x: gridLeft + (leftCol + 0.5) * cellW, y });
    }
    knotCenters.push(centers);
  }

  const startColors = comp.rowStates[startRow] ?? comp.initialStrings;
  const accent = dp.accent;
  const mutedInk = dp.mutedInk;
  const guideStroke = dp.guideStroke;
  const checkX = gridLeft + spanW + 46;

  return (
    <svg
      className="pdf-diagram-svg"
      viewBox={`0 0 ${Math.ceil(totalW)} ${Math.ceil(totalH)}`}
      preserveAspectRatio="xMidYMin meet"
      role="img"
      aria-label={`Normal düğüm şablonu sıra ${startRow + 1}-${endRow}`}
    >
      {/* Row guides, numbers, and check boxes */}
      {Array.from({ length: sliceRows }, (_, i) => {
        const r = startRow + i;
        const y = gridTop + i * cellH;
        return (
          <g key={`row-guide-${r}`}>
            {includeGrid && (
              <line
                x1={gridLeft - 16}
                y1={y}
                x2={gridLeft + spanW + 16}
                y2={y}
                stroke={guideStroke}
                strokeWidth="1"
                strokeDasharray="4 4"
              />
            )}
            <text
              x={gridLeft - 24}
              y={y + 4}
              textAnchor="end"
              fill={mutedInk}
              fontSize="10.5"
              fontWeight="600"
              fontFamily="JetBrains Mono, monospace"
            >
              {r + 1}
            </text>
            <text
              x={gridLeft + spanW + 24}
              y={y + 4}
              textAnchor="start"
              fill={mutedInk}
              fontSize="10.5"
              fontWeight="600"
              fontFamily="JetBrains Mono, monospace"
            >
              {r + 1}
            </text>
            <rect
              x={checkX}
              y={y - 5.5}
              width="11"
              height="11"
              rx="2"
              fill={dp.checkFill}
              stroke={dp.checkStroke}
              strokeWidth="1"
            />
          </g>
        );
      })}

      {/* Check column label */}
      <text
        x={checkX + 5.5}
        y={headerY - 12}
        textAnchor="middle"
        fill={mutedInk}
        fontSize="8.5"
        fontWeight="600"
        fontFamily="IBM Plex Sans, sans-serif"
      >
        ✓
      </text>

      {/* Continuous string paths across this slice */}
      {comp.stringPaths.map((sp) => {
        const startPt = sp.points[startRow];
        const endPt = sp.points[endRow];
        if (!startPt || !endPt) return null;
        const startX = gridLeft + startPt.col * cellW;
        const dParts: string[] = [
          `M ${startX.toFixed(2)} ${(headerY - 6).toFixed(2)}`,
          `L ${startX.toFixed(2)} ${(headerY + 6).toFixed(2)}`,
        ];

        for (let i = 0; i < sliceRows; i += 1) {
          const r = startRow + i;
          const pt = sp.points[r + 1];
          if (!pt) continue;
          if (pt.role === 'edge') {
            const cx = gridLeft + pt.col * cellW;
            const ry = gridTop + i * cellH;
            const bx = pt.col === 0 ? cx - edgeOut : pt.col === comp.stringCount - 1 ? cx + edgeOut : cx;
            dParts.push(`L ${bx.toFixed(2)} ${(ry - cellH * 0.08).toFixed(2)}`);
            dParts.push(`L ${bx.toFixed(2)} ${(ry + cellH * 0.08).toFixed(2)}`);
          } else if (pt.knotIdx !== undefined && pt.knotIdx >= 0) {
            const center = knotCenters[i]?.[pt.knotIdx];
            if (center) {
              dParts.push(`L ${center.x.toFixed(2)} ${center.y.toFixed(2)}`);
            }
          }
        }

        const endX = gridLeft + endPt.col * cellW;
        dParts.push(`L ${endX.toFixed(2)} ${(footerY + 8).toFixed(2)}`);
        const d = dParts.join(' ');
        const strokeHex = monochrome ? '#6E6E6E' : sp.hex;
        return (
          <g key={`str-${sp.stringIndex}`}>
            <path
              d={d}
              fill="none"
              stroke={dp.casing}
              strokeWidth={(stringW + 2.2).toFixed(2)}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={d}
              fill="none"
              stroke={strokeHex}
              strokeWidth={stringW.toFixed(2)}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        );
      })}

      {/* Top strand order tabs for this slice's starting row */}
      {Array.from({ length: comp.stringCount }, (_, col) => {
        const colorId = startColors[col];
        const hex = colorById.get(colorId) ?? '#888888';
        const label = labelMap.get(colorId) ?? '';
        const cx = gridLeft + col * cellW;
        const tabW = 22;
        const halfTab = tabW / 2;
        const topY = headerY - 26;
        const botY = headerY + 4;
        const tabD = `M ${(cx - halfTab).toFixed(2)} ${botY.toFixed(2)} L ${(cx - halfTab).toFixed(2)} ${(topY + halfTab).toFixed(2)} A ${halfTab.toFixed(2)} ${halfTab.toFixed(2)} 0 0 1 ${(cx + halfTab).toFixed(2)} ${(topY + halfTab).toFixed(2)} L ${(cx + halfTab).toFixed(2)} ${botY.toFixed(2)} Z`;
        const fill = monochrome ? '#FFFFFF' : hex;
        const ink = monochrome ? '#171717' : getContrastArrowColor(hex);
        return (
          <g key={`tab-${col}`}>
            <text
              x={cx}
              y={topY - 6}
              textAnchor="middle"
              fill={mutedInk}
              fontSize="8.5"
              fontWeight="600"
              fontFamily="JetBrains Mono, monospace"
            >
              {col + 1}
            </text>
            <path d={tabD} fill={fill} stroke={dp.tabStroke} strokeWidth="1" />
            <text
              x={cx}
              y={topY + (botY - topY) * 0.62}
              textAnchor="middle"
              fill={ink}
              fontSize="10.5"
              fontWeight="700"
              fontFamily="Space Grotesk, sans-serif"
            >
              {label}
            </text>
          </g>
        );
      })}

      {/* Staggered circular knots */}
      {Array.from({ length: sliceRows }, (_, i) => {
        const r = startRow + i;
        const rowKnots = comp.knots[r];
        if (!rowKnots) return null;
        return rowKnots.map((knot, idx) => {
          const c = knotCenters[i]?.[idx];
          if (!c) return null;
          const letter = labelMap.get(knot.winnerColorId) ?? '';
          const fill = monochrome ? '#FFFFFF' : knot.winnerHex;
          const ink = monochrome ? '#171717' : getContrastArrowColor(knot.winnerHex);
          return (
            <g key={`k-${r}-${idx}`}>
              <circle
                cx={c.x}
                cy={c.y}
                r={knotR}
                fill={fill}
                stroke={dp.knotStroke}
                strokeWidth="1.2"
              />
              {monochrome ? (
                includeArrows ? (
                  <>
                    <text
                      x={c.x}
                      y={c.y - 1.2}
                      textAnchor="middle"
                      fill={ink}
                      fontSize="8.5"
                      fontWeight="700"
                      fontFamily="Space Grotesk, sans-serif"
                    >
                      {letter}
                    </text>
                    <text
                      x={c.x}
                      y={c.y + 8.5}
                      textAnchor="middle"
                      fill={ink}
                      fontSize={knot.knotType.length === 3 ? '7.5' : '9'}
                      fontWeight="700"
                      fontFamily="IBM Plex Sans, sans-serif"
                    >
                      {KNOT_GLYPH[knot.knotType]}
                    </text>
                  </>
                ) : (
                  <text
                    x={c.x}
                    y={c.y + 3.8}
                    textAnchor="middle"
                    fill={ink}
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="Space Grotesk, sans-serif"
                  >
                    {letter}
                  </text>
                )
              ) : includeArrows ? (
                <path
                  d={normalArrowD(c.x, c.y, knotR, knot.knotType)}
                  fill="none"
                  stroke={ink}
                  strokeWidth="2.05"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : (
                <text
                  x={c.x}
                  y={c.y + 3.8}
                  textAnchor="middle"
                  fill={ink}
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="Space Grotesk, sans-serif"
                >
                  {letter}
                </text>
              )}
            </g>
          );
        });
      })}

      {/* Repeat seam indicators */}
      {repeatBoundaryInterval > 0 &&
        Array.from({ length: sliceRows }, (_, i) => {
          const r = startRow + i;
          if (i === 0 || r % repeatBoundaryInterval !== 0) return null;
          const seamY = gridTop + (i - 0.5) * cellH;
          const repNum = Math.floor(r / repeatBoundaryInterval) + 1;
          return (
            <g key={`rep-${r}`}>
              <line
                x1={gridLeft - 18}
                y1={seamY}
                x2={gridLeft + spanW + 18}
                y2={seamY}
                stroke={accent}
                strokeWidth="1.4"
                strokeDasharray="5 4"
              />
              <text
                x={gridLeft + spanW + 18}
                y={seamY - 4}
                textAnchor="end"
                fill={accent}
                fontSize="8.8"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                ↻ Tekrar {repNum}
              </text>
            </g>
          );
        })}
    </svg>
  );
}

interface SlicedMotifThread {
  thread: AlphaWeftThread;
  entryRow: number;
  entrySide: 'left' | 'right';
  tabSlot: number;
  waypoints: Array<{ row: number; col: number }>;
}

export function AlphaPdfDiagram({
  comp,
  palette,
  startRow,
  endRow,
  repeatBoundaryInterval,
  includeGrid,
  includeArrows,
  pdfTheme,
}: AlphaPdfDiagramProps) {
  const dp = getDiagramPalette(pdfTheme);
  const monochrome = dp.isMono;
  const sliceRows = Math.max(0, endRow - startRow);
  const cols = comp.cols;
  const labelMap = getSwatchLabelMap(palette);

  const cellW = 32;
  const cellH = 32;
  const knotR = 12.2;

  // Determine active motif weft threads intersecting this slice and assign compact non-overlapping slots
  const motifThreads: SlicedMotifThread[] = [];
  const leftUsed = new Map<number, number>();
  const rightUsed = new Map<number, number>();

  for (const thread of comp.weftThreads) {
    if (thread.isBase) continue;
    const wps = thread.waypoints.filter((wp) => wp.row >= startRow && wp.row < endRow);
    if (wps.length === 0) continue;
    const entryRow = wps[0].row;
    const entrySide: 'left' | 'right' = entryRow % 2 === 0 ? 'left' : 'right';
    const counter = entrySide === 'left' ? leftUsed : rightUsed;
    const tabSlot = counter.get(entryRow) ?? 0;
    counter.set(entryRow, tabSlot + 1);
    motifThreads.push({
      thread,
      entryRow,
      entrySide,
      tabSlot,
      waypoints: wps,
    });
  }

  let maxLeftSlot = 0;
  let maxRightSlot = 0;
  for (const mt of motifThreads) {
    if (mt.entrySide === 'left' && mt.tabSlot > maxLeftSlot) maxLeftSlot = mt.tabSlot;
    if (mt.entrySide === 'right' && mt.tabSlot > maxRightSlot) maxRightSlot = mt.tabSlot;
  }

  const baseEntrySide: 'left' | 'right' = startRow % 2 === 0 ? 'left' : 'right';
  const basePillOffset = baseEntrySide === 'left' ? maxLeftSlot : maxRightSlot;
  const padLeft = 72 + Math.max(maxLeftSlot, baseEntrySide === 'left' ? basePillOffset : 0) * 30;
  const padRight = 92 + Math.max(maxRightSlot, baseEntrySide === 'right' ? basePillOffset : 0) * 30;

  const gridW = cols * cellW;
  const gridH = sliceRows * cellH;
  const gridLeft = padLeft;
  const gridTop = 44;
  const totalW = padLeft + gridW + padRight;
  const totalH = gridTop + gridH + 22;

  const leftRowNumX = gridLeft - 52 - maxLeftSlot * 30;
  const rightRowNumX = gridLeft + gridW + 52 + maxRightSlot * 30;
  const checkX = rightRowNumX + 28;
  const accent = dp.accent;
  const mutedInk = dp.mutedInk;
  const guideStroke = dp.guideStroke;

  // Base weft thread coordinates across this slice
  const baseThread = comp.weftThreads.find((t) => t.isBase);
  const baseHex = baseThread?.hex ?? palette.find((s) => s.id === comp.baseColorId)?.hex ?? '#888888';
  const baseLabel = labelMap.get(comp.baseColorId) ?? 'A';

  const pillW = 24;
  const pillH = 13;

  const basePillCy = gridTop + 0.5 * cellH;
  const basePillX = baseEntrySide === 'left'
    ? gridLeft - 14 - pillW
    : gridLeft + gridW + 14;
  const baseInnerX = baseEntrySide === 'left' ? basePillX + pillW : basePillX;
  const basePts: Array<{ x: number; y: number }> = [{ x: baseInnerX, y: basePillCy }];
  for (let i = 0; i < sliceRows; i += 1) {
    const r = startRow + i;
    const ry = gridTop + (i + 0.5) * cellH;
    const isEven = r % 2 === 0;
    const startC = isEven ? 0 : cols - 1;
    const endC = isEven ? cols - 1 : 0;
    basePts.push({ x: gridLeft + (startC + 0.5) * cellW, y: ry });
    if (endC !== startC) {
      basePts.push({ x: gridLeft + (endC + 0.5) * cellW, y: ry });
    }
  }
  const baseD = buildSmoothPath(basePts, Math.min(cellW, cellH) * 0.24);

  const loopW = cellW * 0.24;
  const halfLoop = loopW * 0.5;
  const loopTop = gridTop - cellH * 0.58;
  const loopBot = gridTop + gridH + cellH * 0.22;
  const colNumY = gridTop - cellH * 0.86;

  return (
    <svg
      className="pdf-diagram-svg"
      viewBox={`0 0 ${Math.ceil(totalW)} ${Math.ceil(totalH)}`}
      preserveAspectRatio="xMidYMin meet"
      role="img"
      aria-label={`Alpha düğüm şablonu sıra ${startRow + 1}-${endRow}`}
    >
      {/* Row guides, row numbers with direction arrow, and check boxes */}
      {Array.from({ length: sliceRows }, (_, i) => {
        const r = startRow + i;
        const cy = gridTop + (i + 0.5) * cellH;
        const dirChar = r % 2 === 0 ? '→' : '←';
        return (
          <g key={`ag-${r}`}>
            {includeGrid && (
              <line
                x1={leftRowNumX + 8}
                y1={cy}
                x2={rightRowNumX - 8}
                y2={cy}
                stroke={guideStroke}
                strokeWidth="1"
                strokeDasharray="3 4"
              />
            )}
            <text
              x={leftRowNumX}
              y={cy + 3.5}
              textAnchor="end"
              fill={mutedInk}
              fontSize="9.5"
              fontWeight="600"
              fontFamily="JetBrains Mono, monospace"
            >
              {r + 1}{dirChar}
            </text>
            <text
              x={rightRowNumX}
              y={cy + 3.5}
              textAnchor="start"
              fill={mutedInk}
              fontSize="9.5"
              fontWeight="600"
              fontFamily="JetBrains Mono, monospace"
            >
              {r + 1}
            </text>
            <rect
              x={checkX}
              y={cy - 5.5}
              width="11"
              height="11"
              rx="2"
              fill={dp.checkFill}
              stroke={dp.checkStroke}
              strokeWidth="1"
            />
          </g>
        );
      })}

      {/* Check column header */}
      <text
        x={checkX + 5.5}
        y={colNumY + 3.5}
        textAnchor="middle"
        fill={mutedInk}
        fontSize="8.5"
        fontWeight="600"
        fontFamily="IBM Plex Sans, sans-serif"
      >
        ✓
      </text>

      {/* Warp hairpin loops + column numbers */}
      {Array.from({ length: cols }, (_, c) => {
        const cx = gridLeft + (c + 0.5) * cellW;
        const loopD = `M ${(cx - halfLoop).toFixed(2)} ${loopBot.toFixed(2)} L ${(cx - halfLoop).toFixed(2)} ${(loopTop + halfLoop).toFixed(2)} A ${halfLoop.toFixed(2)} ${halfLoop.toFixed(2)} 0 0 1 ${(cx + halfLoop).toFixed(2)} ${(loopTop + halfLoop).toFixed(2)} L ${(cx + halfLoop).toFixed(2)} ${loopBot.toFixed(2)}`;
        return (
          <g key={`warp-${c}`}>
            <text
              x={cx}
              y={colNumY + 3.5}
              textAnchor="middle"
              fill={mutedInk}
              fontSize="9.5"
              fontWeight="600"
              fontFamily="JetBrains Mono, monospace"
            >
              {c + 1}
            </text>
            <path
              d={loopD}
              fill={dp.warpFill}
              stroke={dp.warpStroke}
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </g>
        );
      })}

      {/* Base weft continuous zig-zag */}
      {baseD && (
        <g>
          <path
            d={baseD}
            fill="none"
            stroke={dp.casing}
            strokeWidth={(knotR * 0.54 + 2).toFixed(2)}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={baseD}
            fill="none"
            stroke={monochrome ? '#777777' : baseHex}
            strokeWidth={(knotR * 0.54).toFixed(2)}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect
            x={basePillX}
            y={basePillCy - pillH / 2}
            width={pillW}
            height={pillH}
            rx={pillH / 2}
            fill={monochrome ? '#FFFFFF' : baseHex}
            stroke={dp.tabStroke}
            strokeWidth="0.95"
          />
          <text
            x={basePillX + pillW / 2}
            y={basePillCy + 3.2}
            textAnchor="middle"
            fill={monochrome ? '#171717' : getContrastArrowColor(baseHex)}
            fontSize="8.8"
            fontWeight="700"
            fontFamily="Space Grotesk, sans-serif"
          >
            {baseLabel}
          </text>
        </g>
      )}

      {/* Active motif weft threads */}
      {motifThreads.map((mt, idx) => {
        const pillCy = gridTop + (mt.entryRow - startRow + 0.5) * cellH;
        const slotShift = (mt.tabSlot + (mt.entryRow === startRow && mt.entrySide === baseEntrySide ? 1 : 0)) * 28;
        const pillX = mt.entrySide === 'left'
          ? gridLeft - 14 - slotShift - pillW
          : gridLeft + gridW + 14 + slotShift;
        const innerX = mt.entrySide === 'left' ? pillX + pillW : pillX;
        const pts: Array<{ x: number; y: number }> = [
          { x: innerX, y: pillCy },
          ...mt.waypoints.map((wp) => ({
            x: gridLeft + (wp.col + 0.5) * cellW,
            y: gridTop + (wp.row - startRow + 0.5) * cellH,
          })),
        ];
        const d = buildSmoothPath(pts, Math.min(cellW, cellH) * 0.16);
        const pillLabel = labelMap.get(mt.thread.colorId) ?? mt.thread.label;
        const fill = monochrome ? '#FFFFFF' : mt.thread.hex;
        const ink = monochrome ? '#171717' : getContrastArrowColor(mt.thread.hex);
        return (
          <g key={`mt-${mt.thread.colorId}-${idx}`}>
            {d && (
              <>
                <path
                  d={d}
                  fill="none"
                  stroke={dp.casing}
                  strokeWidth={(knotR * 0.4 + 2).toFixed(2)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={d}
                  fill="none"
                  stroke={monochrome ? '#888888' : mt.thread.hex}
                  strokeWidth={(knotR * 0.4).toFixed(2)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            )}
            <rect
              x={pillX}
              y={pillCy - pillH / 2}
              width={pillW}
              height={pillH}
              rx={pillH / 2}
              fill={fill}
              stroke={dp.tabStroke}
              strokeWidth="0.95"
            />
            <text
              x={pillX + pillW / 2}
              y={pillCy + 3.2}
              textAnchor="middle"
              fill={ink}
              fontSize="8.6"
              fontWeight="700"
              fontFamily="Space Grotesk, sans-serif"
            >
              {pillLabel}
            </text>
          </g>
        );
      })}

      {/* Knot circles + directional arrows or color letters */}
      {Array.from({ length: sliceRows }, (_, i) => {
        const r = startRow + i;
        const rowCells = comp.cells[r];
        if (!rowCells) return null;
        const direction: 'R' | 'L' = r % 2 === 0 ? 'R' : 'L';
        const cy = gridTop + (i + 0.5) * cellH;
        return rowCells.map((cell, c) => {
          const cx = gridLeft + (c + 0.5) * cellW;
          const fill = monochrome ? '#FFFFFF' : cell.hex;
          const ink = monochrome ? '#171717' : getContrastArrowColor(cell.hex);
          const letter = labelMap.get(cell.colorId) ?? '';
          return (
            <g key={`ak-${r}-${c}`}>
              <circle
                cx={cx}
                cy={cy}
                r={knotR}
                fill={fill}
                stroke={dp.knotStroke}
                strokeWidth="1.15"
              />
              {monochrome || !includeArrows ? (
                <text
                  x={cx}
                  y={cy + 3.4}
                  textAnchor="middle"
                  fill={ink}
                  fontSize="9.5"
                  fontWeight="700"
                  fontFamily="Space Grotesk, sans-serif"
                >
                  {letter}
                </text>
              ) : (
                <path
                  d={alphaArrowD(cx, cy, knotR, direction)}
                  fill="none"
                  stroke={ink}
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </g>
          );
        });
      })}

      {/* Repeat boundary lines */}
      {repeatBoundaryInterval > 0 &&
        Array.from({ length: sliceRows }, (_, i) => {
          const r = startRow + i;
          if (i === 0 || r % repeatBoundaryInterval !== 0) return null;
          const seamY = gridTop + i * cellH;
          const repNum = Math.floor(r / repeatBoundaryInterval) + 1;
          return (
            <g key={`arep-${r}`}>
              <line
                x1={gridLeft - 12}
                y1={seamY}
                x2={gridLeft + gridW + 12}
                y2={seamY}
                stroke={accent}
                strokeWidth="1.4"
                strokeDasharray="5 4"
              />
              <text
                x={gridLeft + gridW + 12}
                y={seamY - 4}
                textAnchor="end"
                fill={accent}
                fontSize="8.8"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                ↻ Tekrar {repNum}
              </text>
            </g>
          );
        })}
    </svg>
  );
}
