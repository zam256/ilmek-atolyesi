import { getSwatchLetter } from '../data/palettes';
import type {
  BraceletProject,
  ColorSwatch,
  NormalComputation,
  NormalKnotType,
  YarnRequirement,
} from '../types/bracelet';
import { computeAlphaPattern } from './alphaEngine';
import { expandAlphaComputation } from './canvasRenderer';
import type { GeneratePatternSvgOptions } from './contracts';
import { computeNormalPattern, expandNormalPattern } from './normalEngine';
import { getContrastArrowColor } from './yarnShader';

function alphaHorizontalArrowSvgPath(
  cx: number,
  cy: number,
  radius: number,
  direction: 'R' | 'L',
  ink: string,
): string {
  const halfLen = radius * 0.46;
  const head = Math.max(2.6, radius * 0.34);
  const sw = Math.max(1.3, radius * 0.145);
  const dir = direction === 'R' ? 1 : -1;
  const xStart = cx - dir * halfLen;
  const xTip = cx + dir * halfLen;
  const xWing = xTip - dir * head;
  const yTop = cy - head * 0.82;
  const yBot = cy + head * 0.82;
  const d = `M ${xStart.toFixed(2)} ${cy.toFixed(2)} L ${xTip.toFixed(2)} ${cy.toFixed(2)} M ${xWing.toFixed(2)} ${yTop.toFixed(2)} L ${xTip.toFixed(2)} ${cy.toFixed(2)} L ${xWing.toFixed(2)} ${yBot.toFixed(2)}`;
  return `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${sw.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function buildSmoothSvgPath(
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

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeHex(raw: string, fallback = '#888888'): string {
  return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : fallback;
}

function getSvgPaletteTokens(options: GeneratePatternSvgOptions) {
  const isDark =
    options.background === 'obsidian'
      ? true
      : options.background === 'parchment'
        ? false
        : options.theme === 'dark';

  if (isDark) {
    return {
      isDark: true,
      bg: options.background === 'obsidian' ? '#161412' : '#181512',
      surface: '#24201B',
      text: '#F6EBCB',
      muted: '#B8AA92',
      border: '#3A3229',
      guide: '#2E2821',
      accent: '#F2A900',
      petrol: '#5FA8B8',
      casing: '#161412',
    };
  }

  return {
    isDark: false,
    bg: options.background === 'parchment' ? '#F6EBCB' : '#FAF5E6',
    surface: '#EFE6CC',
    text: '#1F1710',
    muted: '#6E5233',
    border: '#CBB896',
    guide: '#E4D8BB',
    accent: '#CC6F00',
    petrol: '#1F5E6B',
    casing: '#FDFBF4',
  };
}

function expandNormalForSvg(
  project: BraceletProject,
  repeatCount: number,
): NormalComputation | null {
  if (!project.normal) return null;
  const safeRepeats = Math.max(1, Math.min(12, Math.floor(repeatCount)));
  const { pattern } = expandNormalPattern(project.normal, safeRepeats);
  return computeNormalPattern(pattern, project.palette);
}

function knotArrowSvgPaths(
  cx: number,
  cy: number,
  r: number,
  knotType: NormalKnotType,
  ink: string,
): string {
  const s = r * 0.54;
  const head = Math.max(3.5, r * 0.31);
  const sw = Math.max(1.5, r * 0.155);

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
    return `<path d="M ${x1.toFixed(2)} ${y1.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)} ${headPath(x2, y2, ang)}" fill="none" stroke="${ink}" stroke-width="${sw.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  if (knotType === 'BK') {
    const x1 = cx + s * 0.85;
    const y1 = cy - s * 0.85;
    const x2 = cx - s * 0.88;
    const y2 = cy + s * 0.88;
    const ang = Math.atan2(y2 - y1, x2 - x1);
    return `<path d="M ${x1.toFixed(2)} ${y1.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)} ${headPath(x2, y2, ang)}" fill="none" stroke="${ink}" stroke-width="${sw.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  if (knotType === 'FBK') {
    const x1 = cx - s * 0.52;
    const y1 = cy - s * 0.92;
    const xm = cx + s * 0.56;
    const ym = cy;
    const x2 = cx - s * 0.56;
    const y2 = cy + s * 0.9;
    const ang = Math.atan2(y2 - ym, x2 - xm);
    return `<path d="M ${x1.toFixed(2)} ${y1.toFixed(2)} Q ${(xm + s * 0.22).toFixed(2)} ${ym.toFixed(2)} ${(xm * 0.86 + x2 * 0.14).toFixed(2)} ${(ym + s * 0.14).toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)} ${headPath(x2, y2, ang)}" fill="none" stroke="${ink}" stroke-width="${sw.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  const x1 = cx + s * 0.52;
  const y1 = cy - s * 0.92;
  const xm = cx - s * 0.56;
  const ym = cy;
  const x2 = cx + s * 0.56;
  const y2 = cy + s * 0.9;
  const ang = Math.atan2(y2 - ym, x2 - xm);
  return `<path d="M ${x1.toFixed(2)} ${y1.toFixed(2)} Q ${(xm - s * 0.22).toFixed(2)} ${ym.toFixed(2)} ${(xm * 0.86 + x2 * 0.14).toFixed(2)} ${(ym + s * 0.14).toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)} ${headPath(x2, y2, ang)}" fill="none" stroke="${ink}" stroke-width="${sw.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function buildLegendSvg(
  yarn: YarnRequirement[],
  x: number,
  y: number,
  maxWidth: number,
  includeYarnGuide: boolean,
  tokens: ReturnType<typeof getSvgPaletteTokens>,
): { svg: string; height: number } {
  if (yarn.length === 0) return { svg: '', height: 0 };

  const parts: string[] = [];
  const itemW = includeYarnGuide ? 204 : 148;
  const itemH = 30;
  const cols = Math.max(1, Math.floor(maxWidth / itemW));
  const rowCount = Math.ceil(yarn.length / cols);
  const totalH = 34 + rowCount * itemH + 14;

  parts.push(
    `<rect x="${x}" y="${y}" width="${maxWidth}" height="${totalH}" rx="10" fill="${tokens.surface}" stroke="${tokens.border}" stroke-width="1"/>`,
  );
  parts.push(
    `<text x="${x + 14}" y="${y + 21}" fill="${tokens.muted}" font-size="10.5" font-weight="700" font-family="Space Grotesk, IBM Plex Sans, sans-serif" letter-spacing="0.06em">${includeYarnGuide ? 'RENK &amp; İP REHBERİ' : 'RENK ANAHTARI'}</text>`,
  );

  yarn.forEach((item, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const ix = x + 14 + col * itemW;
    const iy = y + 36 + row * itemH;
    const ink = getContrastArrowColor(item.hex);

    parts.push(
      `<circle cx="${ix + 10}" cy="${iy + 10}" r="9.5" fill="${safeHex(item.hex)}" stroke="${tokens.border}" stroke-width="1"/>`,
    );
    parts.push(
      `<text x="${ix + 10}" y="${iy + 13.5}" text-anchor="middle" fill="${ink}" font-size="9.5" font-weight="700" font-family="Space Grotesk, sans-serif">${escapeXml(item.label)}</text>`,
    );
    parts.push(
      `<text x="${ix + 26}" y="${iy + 13.5}" fill="${tokens.text}" font-size="11" font-weight="600" font-family="IBM Plex Sans, sans-serif">${escapeXml(item.name)}</text>`,
    );
    if (includeYarnGuide) {
      parts.push(
        `<text x="${ix + itemW - 18}" y="${iy + 13.5}" text-anchor="end" fill="${tokens.muted}" font-size="10" font-family="JetBrains Mono, monospace">${item.strandCount} ip · ${item.estimatedMeters.toFixed(1)}m</text>`,
      );
    }
  });

  return { svg: parts.join('\n  '), height: totalH };
}

function getSwatchLabelMap(palette: ColorSwatch[]): Map<string, string> {
  const map = new Map<string, string>();
  palette.forEach((s, i) => map.set(s.id, s.label ?? getSwatchLetter(i)));
  return map;
}

/**
 * Generates a standalone, print-quality vector SVG for either a Normal or Alpha
 * friendship bracelet pattern. Uses zero pure #000000 or #FFFFFF colors.
 */
export function generatePatternSvg(
  project: BraceletProject,
  options: GeneratePatternSvgOptions,
): string {
  const tokens = getSvgPaletteTokens(options);
  const includeTitle = options.includeTitle !== false;
  const includeLegend = options.includeLegend !== false;
  const includeYarnGuide = options.includeYarnGuide === true;
  const includeGrid = options.includeGrid !== false;
  const includeArrows = options.includeArrows !== false;
  const repeatCount = options.repeatCount ?? 1;
  const labelMap = getSwatchLabelMap(project.palette);

  const titleH = includeTitle ? 58 : 16;
  const marginX = 32;

  if (project.patternType === 'normal' && project.normal) {
    const comp = expandNormalForSvg(project, repeatCount);
    if (!comp) return '';

    const cellW = 34;
    const cellH = 38;
    const padX = 60;
    const diagramTop = titleH + 54;
    const knotR = Math.min(cellW, cellH) * 0.39;
    const stringW = Math.max(4.6, Math.min(cellW * 0.21, 7.6));
    const gridLeft = padX;
    const gridTop = diagramTop + cellH * 0.56;
    const spanW = Math.max(0, comp.stringCount - 1) * cellW;
    const diagramW = padX * 2 + spanW;
    const footerY = (comp.rows > 0 ? gridTop + (comp.rows - 1) * cellH : gridTop) + cellH * 0.62;
    const contentW = Math.max(diagramW, includeLegend || includeYarnGuide ? 460 : diagramW);
    const offsetX = (contentW - diagramW) * 0.5;

    const legendRes =
      includeLegend || includeYarnGuide
        ? buildLegendSvg(
            comp.yarn,
            marginX,
            footerY + 34,
            contentW - marginX * 2,
            includeYarnGuide,
            tokens,
          )
        : { svg: '', height: 0 };

    const totalW = contentW;
    const totalH = footerY + 34 + legendRes.height + 24;
    const layers: string[] = [];

    if (options.background !== 'transparent') {
      layers.push(`<rect width="${totalW}" height="${totalH}" fill="${tokens.bg}"/>`);
    }

    if (includeTitle) {
      layers.push(
        `<text x="${marginX}" y="30" fill="${tokens.text}" font-size="18" font-weight="700" font-family="Space Grotesk, IBM Plex Sans, sans-serif">${escapeXml(project.title)}</text>`,
      );
      layers.push(
        `<text x="${marginX}" y="48" fill="${tokens.muted}" font-size="11" font-family="JetBrains Mono, monospace">Normal Şablon · ${comp.stringCount} ip · ${comp.rows} sıra · ${comp.totalKnots} düğüm</text>`,
      );
      layers.push(
        `<line x1="${marginX}" y1="${titleH - 2}" x2="${totalW - marginX}" y2="${titleH - 2}" stroke="${tokens.border}" stroke-width="1"/>`,
      );
    }

    // Subtle row guides + row numbers
    const knotCenters: Array<Array<{ x: number; y: number }>> = [];
    for (let r = 0; r < comp.rows; r += 1) {
      const y = gridTop + r * cellH;
      const isEven = r % 2 === 0;
      const count = isEven ? Math.floor(comp.stringCount / 2) : Math.floor((comp.stringCount - 1) / 2);
      const rowCenters: Array<{ x: number; y: number }> = [];
      for (let i = 0; i < count; i += 1) {
        const leftCol = isEven ? i * 2 : i * 2 + 1;
        rowCenters.push({ x: offsetX + gridLeft + (leftCol + 0.5) * cellW, y });
      }
      knotCenters.push(rowCenters);

      if (includeGrid) {
        layers.push(
          `<line x1="${offsetX + gridLeft - cellW * 0.45}" y1="${y}" x2="${offsetX + gridLeft + spanW + cellW * 0.45}" y2="${y}" stroke="${tokens.guide}" stroke-width="1" stroke-dasharray="4 5"/>`,
        );
      }
      layers.push(
        `<text x="${offsetX + gridLeft - cellW * 0.7}" y="${y + 4}" text-anchor="end" fill="${tokens.muted}" font-size="11" font-weight="600" font-family="JetBrains Mono, monospace">${r + 1}</text>`,
      );
      layers.push(
        `<text x="${offsetX + gridLeft + spanW + cellW * 0.7}" y="${y + 4}" text-anchor="start" fill="${tokens.muted}" font-size="11" font-weight="600" font-family="JetBrains Mono, monospace">${r + 1}</text>`,
      );
    }

    // Continuous string <path> elements
    const headerY = diagramTop - 10;
    const edgeOut = cellW * 0.36;

    for (const sp of comp.stringPaths) {
      if (sp.points.length < 2) continue;
      const startX = offsetX + gridLeft + sp.points[0].col * cellW;
      const dParts: string[] = [`M ${startX.toFixed(2)} ${(headerY - 12).toFixed(2)}`, `L ${startX.toFixed(2)} ${(headerY + 4).toFixed(2)}`];

      for (let i = 1; i < sp.points.length; i += 1) {
        const curr = sp.points[i];
        const rowIdx = curr.row - 1;
        if (curr.role === 'edge') {
          const cx = offsetX + gridLeft + curr.col * cellW;
          const ry = gridTop + rowIdx * cellH;
          const bx = curr.col === 0 ? cx - edgeOut : curr.col === comp.stringCount - 1 ? cx + edgeOut : cx;
          dParts.push(`L ${bx.toFixed(2)} ${(ry - cellH * 0.08).toFixed(2)}`);
          dParts.push(`L ${bx.toFixed(2)} ${(ry + cellH * 0.08).toFixed(2)}`);
        } else if (curr.knotRow !== undefined && curr.knotIdx !== undefined && curr.knotIdx >= 0) {
          const center = knotCenters[curr.knotRow]?.[curr.knotIdx];
          if (center) {
            dParts.push(`L ${center.x.toFixed(2)} ${center.y.toFixed(2)}`);
          }
        }
      }

      const endCol = sp.points[sp.points.length - 1].col;
      const endX = offsetX + gridLeft + endCol * cellW;
      dParts.push(`L ${endX.toFixed(2)} ${(footerY + 12).toFixed(2)}`);

      const d = dParts.join(' ');
      layers.push(
        `<path d="${d}" fill="none" stroke="${tokens.casing}" stroke-width="${(stringW + 1.8).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`,
      );
      layers.push(
        `<path d="${d}" fill="none" stroke="${safeHex(sp.hex)}" stroke-width="${stringW.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`,
      );
    }

    // Top rounded-top vertical A/B tabs
    const tabW = Math.min(cellW * 0.64, 22);
    const halfTab = tabW * 0.5;
    for (let col = 0; col < comp.stringCount; col += 1) {
      const sp = comp.stringPaths[col];
      if (!sp) continue;
      const cx = offsetX + gridLeft + col * cellW;
      const topY = headerY - 34;
      const botY = headerY + 4;
      const label = labelMap.get(sp.colorId) ?? sp.label;
      const ink = getContrastArrowColor(sp.hex);
      const tabD = `M ${(cx - halfTab).toFixed(2)} ${botY.toFixed(2)} L ${(cx - halfTab).toFixed(2)} ${(topY + halfTab).toFixed(2)} A ${halfTab.toFixed(2)} ${halfTab.toFixed(2)} 0 0 1 ${(cx + halfTab).toFixed(2)} ${(topY + halfTab).toFixed(2)} L ${(cx + halfTab).toFixed(2)} ${botY.toFixed(2)} Z`;
      layers.push(
        `<path d="${tabD}" fill="${safeHex(sp.hex)}" stroke="${tokens.border}" stroke-width="1"/>`,
      );
      layers.push(
        `<text x="${cx.toFixed(2)}" y="${(topY + (botY - topY) * 0.58).toFixed(2)}" text-anchor="middle" fill="${ink}" font-size="11" font-weight="700" font-family="Space Grotesk, sans-serif">${escapeXml(label)}</text>`,
      );
    }

    // Staggered knot circles + arrows
    for (let r = 0; r < comp.rows; r += 1) {
      const rowKnots = comp.knots[r];
      if (!rowKnots) continue;
      for (let i = 0; i < rowKnots.length; i += 1) {
        const knot = rowKnots[i];
        const c = knotCenters[r]?.[i];
        if (!c) continue;
        layers.push(
          `<circle cx="${c.x.toFixed(2)}" cy="${c.y.toFixed(2)}" r="${knotR.toFixed(2)}" fill="${safeHex(knot.winnerHex)}" stroke="${tokens.casing}" stroke-width="1.3"/>`,
        );
        if (includeArrows) {
          layers.push(
            knotArrowSvgPaths(c.x, c.y, knotR, knot.knotType, getContrastArrowColor(knot.winnerHex)),
          );
        }
      }
    }

    const normalInterval =
      options.repeatBoundaryInterval ?? (repeatCount > 1 ? project.normal.rows : 0);
    if (normalInterval > 0 && comp.rows > normalInterval) {
      const bx1 = offsetX + gridLeft - cellW * 0.62;
      const bx2 = offsetX + gridLeft + spanW + cellW * 0.62;
      for (let r = normalInterval; r < comp.rows; r += normalInterval) {
        const seamY = gridTop + (r - 0.5) * cellH;
        const repNum = Math.floor(r / normalInterval) + 1;
        layers.push(
          `<line x1="${bx1.toFixed(2)}" y1="${seamY.toFixed(2)}" x2="${bx2.toFixed(2)}" y2="${seamY.toFixed(2)}" stroke="${tokens.accent}" stroke-width="1.5" stroke-dasharray="5 4" stroke-opacity="0.82"/>`,
        );
        layers.push(
          `<text x="${bx2.toFixed(2)}" y="${(seamY - 5).toFixed(2)}" text-anchor="end" fill="${tokens.accent}" font-size="9.5" font-weight="700" font-family="JetBrains Mono, monospace">↻ Tekrar ${repNum}</text>`,
        );
      }
    }

    if (legendRes.svg) layers.push(legendRes.svg);

    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(totalW)}" height="${Math.ceil(totalH)}" viewBox="0 0 ${Math.ceil(totalW)} ${Math.ceil(totalH)}" role="img" aria-label="${escapeXml(project.title)}">\n  ${layers.join('\n  ')}\n</svg>`;
  }

  // Alpha mode SVG — BraceletBook Alpha Knot & String Diagram
  if (!project.alpha) return '';
  const baseComp = computeAlphaPattern(project.alpha, project.palette);
  const safeRepeats = Math.max(1, Math.min(12, Math.floor(repeatCount)));
  const comp = expandAlphaComputation(baseComp, project.palette, safeRepeats);
  const totalRows = comp.rows;
  const cols = comp.cols;
  const cellW = 32;
  const cellH = 32;
  const knotR = Math.min(cellW, cellH) * 0.39;

  let maxLeftSlot = 0;
  let maxRightSlot = 0;
  for (const thread of comp.weftThreads) {
    if (thread.isBase) continue;
    if (thread.entrySide === 'left' && thread.tabSlot > maxLeftSlot) maxLeftSlot = thread.tabSlot;
    if (thread.entrySide === 'right' && thread.tabSlot > maxRightSlot) maxRightSlot = thread.tabSlot;
  }

  const padLeft = 72 + maxLeftSlot * 30;
  const padRight = 72 + maxRightSlot * 30;
  const gridTop = titleH + 46;
  const gridW = cols * cellW;
  const gridH = totalRows * cellH;
  const diagramW = padLeft + gridW + padRight;
  const totalW = Math.max(diagramW, includeLegend || includeYarnGuide ? 460 : diagramW);
  const offsetX = (totalW - diagramW) * 0.5;
  const gridLeft = offsetX + padLeft;

  const legendY = gridTop + gridH + 34;
  const legendRes =
    includeLegend || includeYarnGuide
      ? buildLegendSvg(
          comp.yarn,
          marginX,
          legendY,
          totalW - marginX * 2,
          includeYarnGuide,
          tokens,
        )
      : { svg: '', height: 0 };

  const totalH = legendY + legendRes.height + 24;
  const layers: string[] = [];

  if (options.background !== 'transparent') {
    layers.push(`<rect width="${totalW}" height="${totalH}" fill="${tokens.bg}"/>`);
  }

  if (includeTitle) {
    layers.push(
      `<text x="${marginX}" y="30" fill="${tokens.text}" font-size="18" font-weight="700" font-family="Space Grotesk, IBM Plex Sans, sans-serif">${escapeXml(project.title)}</text>`,
    );
    layers.push(
      `<text x="${marginX}" y="48" fill="${tokens.muted}" font-size="11" font-family="JetBrains Mono, monospace">Alpha Şablon · ${cols}×${totalRows} · ${cols * totalRows} düğüm</text>`,
    );
    layers.push(
      `<line x1="${marginX}" y1="${titleH - 2}" x2="${totalW - marginX}" y2="${titleH - 2}" stroke="${tokens.border}" stroke-width="1"/>`,
    );
  }

  const leftRowNumX = gridLeft - 54 - maxLeftSlot * 30;
  const rightRowNumX = gridLeft + gridW + 54 + maxRightSlot * 30;
  const guideStroke = tokens.isDark ? '#F6EBCB' : '#4D2A00';
  const guideOpacity = tokens.isDark ? '0.14' : '0.16';
  const warpFill = tokens.isDark ? '#1E1A16' : '#EFE6CC';
  const warpStroke = tokens.isDark ? '#F6EBCB' : '#4D2A00';
  const warpStrokeOpacity = tokens.isDark ? '0.52' : '1';
  const casingHex = tokens.isDark ? '#F6EBCB' : '#3A2410';
  const casingOpacity = tokens.isDark ? '0.44' : '0.34';
  const knotStroke = tokens.isDark ? '#F6EBCB' : '#3A2410';
  const knotStrokeOpacity = tokens.isDark ? '0.4' : '0.48';

  // 1. Subtle dashed horizontal row guide lines + outer left & right row numbers
  for (let r = 0; r < totalRows; r += 1) {
    const cy = gridTop + (r + 0.5) * cellH;
    if (includeGrid) {
      layers.push(
        `<line x1="${(leftRowNumX + 8).toFixed(2)}" y1="${cy.toFixed(2)}" x2="${(rightRowNumX - 8).toFixed(2)}" y2="${cy.toFixed(2)}" stroke="${guideStroke}" stroke-opacity="${guideOpacity}" stroke-width="1" stroke-dasharray="3 4"/>`,
      );
    }
    layers.push(
      `<text x="${leftRowNumX.toFixed(2)}" y="${(cy + 3.5).toFixed(2)}" text-anchor="end" fill="${tokens.muted}" font-size="10.5" font-weight="600" font-family="JetBrains Mono, monospace">${r + 1}</text>`,
    );
    layers.push(
      `<text x="${rightRowNumX.toFixed(2)}" y="${(cy + 3.5).toFixed(2)}" text-anchor="start" fill="${tokens.muted}" font-size="10.5" font-weight="600" font-family="JetBrains Mono, monospace">${r + 1}</text>`,
    );
  }

  // 2. Vertical base warp strings with narrow rounded-top hairpin loops + column numbers
  const loopW = cellW * 0.24;
  const halfLoop = loopW * 0.5;
  const loopTop = gridTop - cellH * 0.62;
  const loopBot = gridTop + gridH + cellH * 0.26;
  const colNumY = gridTop - cellH * 0.9;

  for (let c = 0; c < cols; c += 1) {
    const cx = gridLeft + (c + 0.5) * cellW;
    layers.push(
      `<text x="${cx.toFixed(2)}" y="${(colNumY + 3.5).toFixed(2)}" text-anchor="middle" fill="${tokens.muted}" font-size="10" font-weight="600" font-family="JetBrains Mono, monospace">${c + 1}</text>`,
    );
    const loopD = `M ${(cx - halfLoop).toFixed(2)} ${loopBot.toFixed(2)} L ${(cx - halfLoop).toFixed(2)} ${(loopTop + halfLoop).toFixed(2)} A ${halfLoop.toFixed(2)} ${halfLoop.toFixed(2)} 0 0 1 ${(cx + halfLoop).toFixed(2)} ${(loopTop + halfLoop).toFixed(2)} L ${(cx + halfLoop).toFixed(2)} ${loopBot.toFixed(2)}`;
    layers.push(
      `<path d="${loopD}" fill="${warpFill}" stroke="${warpStroke}" stroke-opacity="${warpStrokeOpacity}" stroke-width="1.25" stroke-linecap="round"/>`,
    );
  }

  // 3. Continuous weft threads (base A first, motif B/C/D... next) with casing & side pills
  for (const thread of comp.weftThreads) {
    const pillW = 26;
    const pillH = thread.isBase ? 14 : 13;
    const pillCy = gridTop + (thread.entryRow + 0.5) * cellH;
    const pillY = pillCy - pillH * 0.5;
    let pillX = gridLeft - 14 - pillW;
    let innerX = pillX + pillW;

    if (!thread.isBase) {
      if (thread.entrySide === 'left') {
        pillX = gridLeft - 14 - thread.tabSlot * 30 - pillW;
        innerX = pillX + pillW;
      } else {
        pillX = gridLeft + gridW + 14 + thread.tabSlot * 30;
        innerX = pillX;
      }
    }

    const pts: Array<{ x: number; y: number }> = [{ x: innerX, y: pillCy }];
    if (thread.isBase) {
      for (let r = 0; r < totalRows; r += 1) {
        const ry = gridTop + (r + 0.5) * cellH;
        const isEven = r % 2 === 0;
        const startC = isEven ? 0 : cols - 1;
        const endC = isEven ? cols - 1 : 0;
        pts.push({ x: gridLeft + (startC + 0.5) * cellW, y: ry });
        if (endC !== startC) {
          pts.push({ x: gridLeft + (endC + 0.5) * cellW, y: ry });
        }
      }
    } else {
      for (const wp of thread.waypoints) {
        pts.push({
          x: gridLeft + (wp.col + 0.5) * cellW,
          y: gridTop + (wp.row + 0.5) * cellH,
        });
      }
    }

    const strandW = thread.isBase ? knotR * 0.54 : knotR * 0.4;
    const cornerR = Math.min(cellW, cellH) * (thread.isBase ? 0.24 : 0.16);
    const casingW = strandW + (thread.isBase ? 1.8 : 2.0);
    const d = buildSmoothSvgPath(pts, cornerR);
    if (d) {
      layers.push(
        `<path d="${d}" fill="none" stroke="${casingHex}" stroke-opacity="${casingOpacity}" stroke-width="${casingW.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`,
      );
      layers.push(
        `<path d="${d}" fill="none" stroke="${safeHex(thread.hex)}" stroke-width="${strandW.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`,
      );
    }

    const pillLabel = labelMap.get(thread.colorId) ?? thread.label;
    const pillInk = getContrastArrowColor(thread.hex);
    layers.push(
      `<rect x="${pillX.toFixed(2)}" y="${pillY.toFixed(2)}" width="${pillW}" height="${pillH}" rx="${(pillH * 0.5).toFixed(2)}" fill="${safeHex(thread.hex)}" stroke="${tokens.isDark ? '#F6EBCB' : tokens.border}" stroke-opacity="${tokens.isDark ? '0.52' : '1'}" stroke-width="0.95"/>`,
    );
    layers.push(
      `<text x="${(pillX + pillW * 0.5).toFixed(2)}" y="${(pillCy + 3.2).toFixed(2)}" text-anchor="middle" fill="${pillInk}" font-size="${thread.isBase ? '9.5' : '9'}" font-weight="700" font-family="Space Grotesk, IBM Plex Sans, sans-serif">${escapeXml(pillLabel)}</text>`,
    );
  }

  // 4. Circular knots + centered vector horizontal arrows
  for (let r = 0; r < totalRows; r += 1) {
    const rowCells = comp.cells[r];
    if (!rowCells) continue;
    const direction: 'R' | 'L' = r % 2 === 0 ? 'R' : 'L';
    const cy = gridTop + (r + 0.5) * cellH;

    for (let c = 0; c < cols; c += 1) {
      const cell = rowCells[c];
      if (!cell) continue;
      const cx = gridLeft + (c + 0.5) * cellW;
      const ink = getContrastArrowColor(cell.hex);

      layers.push(
        `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${knotR.toFixed(2)}" fill="${safeHex(cell.hex)}" stroke="${knotStroke}" stroke-opacity="${knotStrokeOpacity}" stroke-width="1.15"/>`,
      );

      if (includeArrows) {
        layers.push(alphaHorizontalArrowSvgPath(cx, cy, knotR, direction, ink));
      } else if (includeLegend) {
        const letter = labelMap.get(cell.colorId) ?? '';
        layers.push(
          `<text x="${cx.toFixed(2)}" y="${(cy + 3.5).toFixed(2)}" text-anchor="middle" fill="${ink}" font-size="9.5" font-weight="700" font-family="Space Grotesk, sans-serif">${escapeXml(letter)}</text>`,
        );
      }
    }
  }

  const alphaInterval =
    options.repeatBoundaryInterval ?? (safeRepeats > 1 ? project.alpha.rows : 0);
  if (alphaInterval > 0 && totalRows > alphaInterval) {
    const bx1 = gridLeft - 12;
    const bx2 = gridLeft + gridW + 12;
    for (let r = alphaInterval; r < totalRows; r += alphaInterval) {
      const seamY = gridTop + r * cellH;
      const repNum = Math.floor(r / alphaInterval) + 1;
      layers.push(
        `<line x1="${bx1.toFixed(2)}" y1="${seamY.toFixed(2)}" x2="${bx2.toFixed(2)}" y2="${seamY.toFixed(2)}" stroke="${tokens.accent}" stroke-width="1.5" stroke-dasharray="5 4" stroke-opacity="0.82"/>`,
      );
      layers.push(
        `<text x="${bx2.toFixed(2)}" y="${(seamY - 5).toFixed(2)}" text-anchor="end" fill="${tokens.accent}" font-size="9.5" font-weight="700" font-family="JetBrains Mono, monospace">↻ Tekrar ${repNum}</text>`,
      );
    }
  }

  if (legendRes.svg) layers.push(legendRes.svg);

  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(totalW)}" height="${Math.ceil(totalH)}" viewBox="0 0 ${Math.ceil(totalW)} ${Math.ceil(totalH)}" role="img" aria-label="${escapeXml(project.title)}">\n  ${layers.join('\n  ')}\n</svg>`;
}
