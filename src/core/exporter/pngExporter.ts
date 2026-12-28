import { calculateAlphaYarn, computeAlphaPattern } from '../alphaEngine';
import {
  getAlphaLayoutMetrics,
  getNormalLayoutMetrics,
  renderAlphaGrid,
  renderNormalDiagram,
} from '../canvasRenderer';
import type {
  ExportHighResPngFn,
  ExportResult,
} from '../contracts';
import { calculateNormalYarn, computeNormalPattern } from '../normalEngine';
import { getSwatchLetter } from '../../data/palettes';
import type {
  BraceletProject,
  ExportStaticOptions,
  ThemeMode,
  YarnRequirement,
} from '../../types/bracelet';

export interface SheetPalette {
  bg: string | null;
  surface: string;
  surfaceBorder: string;
  text: string;
  textMuted: string;
  accentAmber: string;
  accentPetrol: string;
  divider: string;
  chipBorder: string;
}

/**
 * Returns harmonious sheet surface and ink colors with NO pure #000000 or #FFFFFF.
 */
export function resolveSheetPalette(
  background: ExportStaticOptions['background'],
  theme: ThemeMode,
): SheetPalette {
  const effectiveDark =
    background === 'obsidian'
      ? true
      : background === 'parchment'
        ? false
        : theme === 'dark';

  if (background === 'transparent') {
    return effectiveDark
      ? {
          bg: null,
          surface: 'rgba(32, 28, 24, 0.72)',
          surfaceBorder: 'rgba(246, 235, 203, 0.16)',
          text: '#F6EBCB',
          textMuted: '#B8AA92',
          accentAmber: '#F2A900',
          accentPetrol: '#5FA8B8',
          divider: 'rgba(246, 235, 203, 0.14)',
          chipBorder: 'rgba(246, 235, 203, 0.22)',
        }
      : {
          bg: null,
          surface: 'rgba(250, 245, 230, 0.86)',
          surfaceBorder: 'rgba(77, 42, 0, 0.16)',
          text: '#4D2A00',
          textMuted: '#7D5A34',
          accentAmber: '#CC6F00',
          accentPetrol: '#1F5E6B',
          divider: 'rgba(77, 42, 0, 0.14)',
          chipBorder: 'rgba(77, 42, 0, 0.2)',
        };
  }

  if (effectiveDark) {
    return {
      bg: '#161412',
      surface: '#201C18',
      surfaceBorder: 'rgba(246, 235, 203, 0.12)',
      text: '#F6EBCB',
      textMuted: '#B8AA92',
      accentAmber: '#F2A900',
      accentPetrol: '#5FA8B8',
      divider: 'rgba(246, 235, 203, 0.1)',
      chipBorder: 'rgba(246, 235, 203, 0.22)',
    };
  }

  return {
    bg: '#FDFBF4',
    surface: '#FAF5E6',
    surfaceBorder: 'rgba(77, 42, 0, 0.13)',
    text: '#4D2A00',
    textMuted: '#7D5A34',
    accentAmber: '#CC6F00',
    accentPetrol: '#1F5E6B',
    divider: 'rgba(77, 42, 0, 0.12)',
    chipBorder: 'rgba(77, 42, 0, 0.2)',
  };
}

/**
 * Generates a filesystem-safe slug filename supporting Turkish characters.
 */
export function slugifyFilename(title: string, extension: string): string {
  const trMap: Record<string, string> = {
    ç: 'c',
    Ç: 'c',
    ğ: 'g',
    Ğ: 'g',
    ı: 'i',
    İ: 'i',
    ö: 'o',
    Ö: 'o',
    ş: 's',
    Ş: 's',
    ü: 'u',
    Ü: 'u',
  };

  const normalized = title
    .split('')
    .map((ch) => trMap[ch] ?? ch)
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);

  const safeBase = normalized.length > 0 ? normalized : 'bileklik-sablon';
  const cleanExt = extension.replace(/^\./, '');
  return `${safeBase}.${cleanExt}`;
}

/**
 * Triggers a clean browser download or native Electron save dialog for any ExportResult blob.
 */
export function downloadExportResult(result: ExportResult): void {
  const desktop = typeof window !== 'undefined' ? window.ilmekDesktop : undefined;
  if (desktop?.isDesktop && typeof desktop.saveFile === 'function') {
    void result.blob
      .arrayBuffer()
      .then((buf) =>
        desktop.saveFile({
          defaultFilename: result.filename,
          data: new Uint8Array(buf),
          mimeType: result.mimeType,
        }),
      )
      .catch(() => {
        // Fallback to standard blob anchor download if IPC fails
        const url = URL.createObjectURL(result.blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = result.filename;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(() => {
          URL.revokeObjectURL(url);
        }, 1500);
      });
    return;
  }

  const url = URL.createObjectURL(result.blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = result.filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function getReadableTextOnHex(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#FDFBF4';
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#2B1F12' : '#FDFBF4';
}

function getYarnGuideHeight(project: BraceletProject, contentWidth: number): number {
  const count =
    project.patternType === 'normal'
      ? (project.normal?.initialStrings.length ?? 0)
      : Math.max(1, project.palette.length);
  const itemW = project.patternType === 'normal' ? 40 : 128;
  const maxPerRow = Math.max(1, Math.floor((contentWidth - 36) / itemW));
  const rowCount = Math.max(1, Math.ceil(count / maxPerRow));
  return 44 + rowCount * 42;
}

function getLegendHeight(yarn: YarnRequirement[], contentWidth: number): { height: number; cols: number } {
  const count = Math.max(1, yarn.length);
  const minCardW = 198;
  const cols = Math.max(1, Math.min(4, Math.floor((contentWidth + 12) / (minCardW + 12))));
  const rows = Math.ceil(count / cols);
  return {
    height: 44 + rows * 58 + (rows - 1) * 10,
    cols,
  };
}

function drawHeader(
  ctx: CanvasRenderingContext2D,
  project: BraceletProject,
  x: number,
  y: number,
  width: number,
  palette: SheetPalette,
  repeatCount: number,
): void {
  ctx.save();
  const titleText = project.title.trim() || 'İsimsiz Bileklik Şablonu';
  const metaParts: string[] = [];
  if (project.patternType === 'alpha' && project.alpha) {
    metaParts.push(`ALPHA · ${project.alpha.cols} sütun × ${project.alpha.rows} sıra`);
  } else if (project.patternType === 'normal' && project.normal) {
    metaParts.push(`NORMAL · ${project.normal.stringCount} ip × ${project.normal.rows} sıra`);
  }
  if (repeatCount > 1) {
    metaParts.push(`${repeatCount}x Tekrar`);
  }

  ctx.fillStyle = palette.text;
  ctx.font = '700 28px "Space Grotesk", "IBM Plex Sans", system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(titleText, x, y, width - 190);

  const badgeText = project.patternType === 'alpha' ? 'ALPHA ŞABLON' : 'NORMAL ŞABLON';
  ctx.font = '600 11px "JetBrains Mono", ui-monospace, monospace';
  const badgeW = ctx.measureText(badgeText).width + 22;
  const badgeX = x + width - badgeW;
  drawRoundedRect(ctx, badgeX, y + 3, badgeW, 24, 999);
  ctx.fillStyle = project.patternType === 'alpha' ? palette.accentPetrol : palette.accentAmber;
  ctx.globalAlpha = 0.16;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = project.patternType === 'alpha' ? palette.accentPetrol : palette.accentAmber;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = project.patternType === 'alpha' ? palette.accentPetrol : palette.accentAmber;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, badgeX + badgeW / 2, y + 15.5);

  ctx.fillStyle = palette.textMuted;
  ctx.font = '500 13px "IBM Plex Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(metaParts.join('  •  '), x, y + 36);

  // Subtle amber-petrol accent rule
  const ruleY = y + 62;
  const ruleGrad = ctx.createLinearGradient(x, ruleY, x + width, ruleY);
  ruleGrad.addColorStop(0, palette.accentAmber);
  ruleGrad.addColorStop(0.55, palette.accentPetrol);
  ruleGrad.addColorStop(1, 'rgba(95, 168, 184, 0.15)');
  ctx.fillStyle = ruleGrad;
  ctx.fillRect(x, ruleY, width, 2);

  ctx.restore();
}

function drawYarnGuide(
  ctx: CanvasRenderingContext2D,
  project: BraceletProject,
  yarn: YarnRequirement[],
  x: number,
  y: number,
  width: number,
  height: number,
  palette: SheetPalette,
): void {
  ctx.save();
  drawRoundedRect(ctx, x, y, width, height, 14);
  ctx.fillStyle = palette.surface;
  ctx.fill();
  ctx.strokeStyle = palette.surfaceBorder;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = palette.textMuted;
  ctx.font = '600 11px "IBM Plex Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const heading =
    project.patternType === 'normal'
      ? 'BAŞLANGIÇ İP SIRASI (SOL → SAĞ)'
      : 'İP REHBERİ VE DÜĞÜM ÖZETİ';
  ctx.fillText(heading, x + 16, y + 13);

  const swatchMap = new Map(project.palette.map((s, idx) => [s.id, { swatch: s, label: s.label ?? getSwatchLetter(idx) }]));

  if (project.patternType === 'normal' && project.normal) {
    const strands = project.normal.initialStrings;
    const itemW = 40;
    const maxPerRow = Math.max(1, Math.floor((width - 32) / itemW));

    strands.forEach((colorId, idx) => {
      const col = idx % maxPerRow;
      const row = Math.floor(idx / maxPerRow);
      const cx = x + 16 + col * itemW + 14;
      const cy = y + 50 + row * 42;
      const entry = swatchMap.get(colorId);
      const hex = entry?.swatch.hex ?? '#B8AA92';
      const label = entry?.label ?? '?';

      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, Math.PI * 2);
      ctx.fillStyle = hex;
      ctx.fill();
      ctx.strokeStyle = palette.chipBorder;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = getReadableTextOnHex(hex);
      ctx.font = '700 11px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, cy + 0.5);

      ctx.fillStyle = palette.textMuted;
      ctx.font = '500 9px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillText(String(idx + 1), cx, cy + 20);
    });
  } else {
    const baseColorId = project.alpha?.baseColorId;
    const itemW = 128;
    const maxPerRow = Math.max(1, Math.floor((width - 32) / itemW));
    const guideItems = yarn.length > 0 ? yarn : project.palette.map((s, i) => ({
      colorId: s.id,
      hex: s.hex,
      name: s.name,
      code: s.code,
      label: s.label ?? getSwatchLetter(i),
      knotCount: 0,
      strandCount: s.id === baseColorId ? (project.alpha?.cols ?? 0) : 1,
      estimatedMeters: 0,
      estimatedCm: 0,
      role: (s.id === baseColorId ? 'base' : 'motif') as 'base' | 'motif',
    }));

    guideItems.forEach((item, idx) => {
      const col = idx % maxPerRow;
      const row = Math.floor(idx / maxPerRow);
      const ix = x + 16 + col * itemW;
      const iy = y + 36 + row * 42;

      drawRoundedRect(ctx, ix, iy, 118, 32, 8);
      ctx.fillStyle = palette.bg ?? 'rgba(246, 235, 203, 0.06)';
      ctx.globalAlpha = 0.55;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = palette.surfaceBorder;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ix + 16, iy + 16, 9, 0, Math.PI * 2);
      ctx.fillStyle = item.hex;
      ctx.fill();
      ctx.strokeStyle = palette.chipBorder;
      ctx.stroke();

      ctx.fillStyle = getReadableTextOnHex(item.hex);
      ctx.font = '700 9px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.label, ix + 16, iy + 16.5);

      ctx.fillStyle = palette.text;
      ctx.font = '600 11px "IBM Plex Sans", system-ui, sans-serif';
      ctx.textAlign = 'left';
      const roleTag = item.colorId === baseColorId ? 'Zemin' : `${item.knotCount} düğüm`;
      ctx.fillText(roleTag, ix + 32, iy + 16.5, 78);
    });
  }

  ctx.restore();
}

function drawLegend(
  ctx: CanvasRenderingContext2D,
  yarn: YarnRequirement[],
  x: number,
  y: number,
  width: number,
  height: number,
  cols: number,
  palette: SheetPalette,
): void {
  ctx.save();
  drawRoundedRect(ctx, x, y, width, height, 14);
  ctx.fillStyle = palette.surface;
  ctx.fill();
  ctx.strokeStyle = palette.surfaceBorder;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = palette.textMuted;
  ctx.font = '600 11px "IBM Plex Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('RENK LEJANTI VE TAHMİNİ İP İHTİYACI', x + 16, y + 13);

  const gap = 10;
  const innerW = width - 32;
  const cardW = (innerW - gap * (cols - 1)) / cols;
  const cardH = 54;

  yarn.forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = x + 16 + col * (cardW + gap);
    const cy = y + 36 + row * (cardH + gap);

    drawRoundedRect(ctx, cx, cy, cardW, cardH, 10);
    ctx.fillStyle = palette.bg ?? 'rgba(246, 235, 203, 0.05)';
    ctx.globalAlpha = palette.bg ? 0.85 : 0.45;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = palette.surfaceBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Swatch chip with letter badge
    drawRoundedRect(ctx, cx + 10, cy + 10, 34, 34, 8);
    ctx.fillStyle = item.hex;
    ctx.fill();
    ctx.strokeStyle = palette.chipBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = getReadableTextOnHex(item.hex);
    ctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.label, cx + 27, cy + 27.5);

    // Name + hex / DMC
    ctx.fillStyle = palette.text;
    ctx.font = '600 12px "IBM Plex Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(item.name, cx + 52, cy + 10, cardW - 62);

    const codePart = item.code ? `${item.code} · ` : '';
    ctx.fillStyle = palette.textMuted;
    ctx.font = '500 10px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`${codePart}${item.hex.toUpperCase()}`, cx + 52, cy + 27, cardW - 62);

    const lengthLabel =
      item.estimatedMeters >= 1
        ? `≈ ${item.estimatedMeters.toFixed(2)} m`
        : `≈ ${Math.max(10, Math.round(item.estimatedCm))} cm`;
    const metaRight = item.knotCount > 0 ? `${item.knotCount} düğüm · ${lengthLabel}` : lengthLabel;
    ctx.fillStyle = palette.accentPetrol;
    ctx.font = '500 10px "IBM Plex Sans", system-ui, sans-serif';
    ctx.fillText(metaRight, cx + 52, cy + 40, cardW - 62);
  });

  ctx.restore();
}

export const exportHighResPng: ExportHighResPngFn = async (
  project,
  options,
  onProgress,
) => {
  onProgress?.(0.08, 'Şablon hesaplanıyor...');

  const scale = options.scale;
  const repeatCount = Math.max(1, Math.min(8, Math.round(options.repeatCount || 1)));
  const sheetPalette = resolveSheetPalette(options.background, options.theme);
  const padX = 36;
  const padY = 32;
  const sectionGap = 20;

  let diagramWidth = 0;
  let diagramHeight = 0;
  let yarn: YarnRequirement[] = [];
  let drawDiagram: (ctx: CanvasRenderingContext2D) => void;

  if (project.patternType === 'alpha' && project.alpha) {
    const computation = computeAlphaPattern(project.alpha, project.palette);
    yarn = calculateAlphaYarn(project.alpha, project.palette, project.sizing?.wristCm);
    const baseCellSize = computation.cols > 22 ? 24 : 30;
    const metrics = getAlphaLayoutMetrics(computation.cols, computation.rows * repeatCount, {
      cellSize: baseCellSize,
    });
    diagramWidth = metrics.width;
    diagramHeight = metrics.height;
    drawDiagram = (ctx) => {
      renderAlphaGrid(ctx, computation, project.palette, {
        theme: options.background === 'obsidian' ? 'dark' : options.background === 'parchment' ? 'light' : options.theme,
        showGrid: options.includeGrid,
        showArrows: options.includeArrows,
        realistic: options.realistic,
        repeatCount,
        ...(repeatCount > 1 ? { repeatBoundaryInterval: computation.rows } : {}),
        cellSize: baseCellSize,
        showRowNumbers: true,
        showLegendLetters: options.includeLegend,
        background: 'transparent',
      });
    };
  } else if (project.patternType === 'normal' && project.normal) {
    const computation = computeNormalPattern(project.normal, project.palette);
    yarn = calculateNormalYarn(project.normal, project.palette, project.sizing?.wristCm);
    const cellW = computation.stringCount > 16 ? 34 : 40;
    const cellH = 38;
    const metrics = getNormalLayoutMetrics(computation.stringCount, computation.rows * repeatCount, {
      cellW,
      cellH,
    });
    diagramWidth = metrics.width;
    diagramHeight = metrics.height;
    drawDiagram = (ctx) => {
      renderNormalDiagram(ctx, computation, project.palette, {
        theme: options.background === 'obsidian' ? 'dark' : options.background === 'parchment' ? 'light' : options.theme,
        showArrows: options.includeArrows,
        showGrid: options.includeGrid,
        realistic: options.realistic,
        repeatCount,
        ...(repeatCount > 1 ? { repeatBoundaryInterval: computation.rows } : {}),
        cellW,
        cellH,
        showRowNumbers: true,
        showStrandLabels: true,
        background: 'transparent',
      });
    };
  } else {
    throw new Error('Dışa aktarılacak geçerli şablon verisi bulunamadı.');
  }

  onProgress?.(0.28, 'Sayfa düzeni hazırlanıyor...');

  const minSheetWidth = options.includeLegend || options.includeTitle ? 720 : 420;
  const logicalWidth = Math.max(minSheetWidth, Math.ceil(diagramWidth + padX * 2));
  const contentWidth = logicalWidth - padX * 2;

  const headerH = options.includeTitle ? 74 : 0;
  const yarnGuideH = options.includeYarnGuide ? getYarnGuideHeight(project, contentWidth) : 0;
  const legendLayout = options.includeLegend ? getLegendHeight(yarn, contentWidth) : { height: 0, cols: 1 };
  const footerH = 26;

  let logicalHeight = padY * 2 + diagramHeight + footerH;
  if (headerH > 0) logicalHeight += headerH + sectionGap;
  if (yarnGuideH > 0) logicalHeight += yarnGuideH + sectionGap;
  if (legendLayout.height > 0) logicalHeight += legendLayout.height + sectionGap;
  logicalHeight = Math.ceil(logicalHeight);

  const pixelWidth = Math.round(logicalWidth * scale);
  const pixelHeight = Math.round(logicalHeight * scale);

  const canvas = document.createElement('canvas');
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('PNG oluşturmak için 2B çizim bağlamı başlatılamadı.');
  }

  ctx.save();
  ctx.scale(scale, scale);

  // Sheet background
  if (sheetPalette.bg) {
    ctx.fillStyle = sheetPalette.bg;
    ctx.fillRect(0, 0, logicalWidth, logicalHeight);

    // Subtle warm corner ambiance
    const glow = ctx.createRadialGradient(
      logicalWidth * 0.14,
      logicalHeight * 0.08,
      20,
      logicalWidth * 0.14,
      logicalHeight * 0.08,
      logicalWidth * 0.72,
    );
    glow.addColorStop(0, options.background === 'obsidian' || (options.background === 'theme' && options.theme === 'dark') ? 'rgba(242, 169, 0, 0.05)' : 'rgba(242, 169, 0, 0.08)');
    glow.addColorStop(1, 'rgba(31, 94, 107, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, logicalWidth, logicalHeight);
  } else {
    ctx.clearRect(0, 0, logicalWidth, logicalHeight);
  }

  let cursorY = padY;

  if (options.includeTitle) {
    drawHeader(ctx, project, padX, cursorY, contentWidth, sheetPalette, repeatCount);
    cursorY += headerH + sectionGap;
  }

  if (options.includeYarnGuide) {
    drawYarnGuide(ctx, project, yarn, padX, cursorY, contentWidth, yarnGuideH, sheetPalette);
    cursorY += yarnGuideH + sectionGap;
  }

  onProgress?.(0.56, 'Düğümler yüksek çözünürlükte çiziliyor...');

  // Centered diagram frame
  const diagramX = Math.round(padX + (contentWidth - diagramWidth) / 2);
  ctx.save();
  ctx.translate(diagramX, cursorY);
  drawDiagram(ctx);
  ctx.restore();
  cursorY += diagramHeight + sectionGap;

  if (options.includeLegend && yarn.length > 0) {
    drawLegend(
      ctx,
      yarn,
      padX,
      cursorY,
      contentWidth,
      legendLayout.height,
      legendLayout.cols,
      sheetPalette,
    );
    cursorY += legendLayout.height + sectionGap;
  }

  // Subtle footer stamp
  ctx.fillStyle = sheetPalette.textMuted;
  ctx.globalAlpha = 0.72;
  ctx.font = '500 11px "IBM Plex Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('İlmek Atölyesi · Arkadaş Bilekliği Şablon Stüdyosu', logicalWidth / 2, logicalHeight - 12);
  ctx.globalAlpha = 1;

  ctx.restore();

  onProgress?.(0.84, 'PNG dosyası paketleniyor...');

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) {
          resolve(result);
        } else {
          reject(new Error('PNG verisi üretilemedi.'));
        }
      },
      'image/png',
    );
  });

  onProgress?.(1, 'PNG hazır!');

  return {
    blob,
    filename: slugifyFilename(`${project.title}-${scale}x`, 'png'),
    width: pixelWidth,
    height: pixelHeight,
    mimeType: 'image/png',
  };
};
