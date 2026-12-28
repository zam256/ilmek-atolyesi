import { computeAlphaPattern } from '../alphaEngine';
import {
  expandAlphaComputation,
  getAlphaLayoutMetrics,
  getNormalLayoutMetrics,
  renderAlphaGrid,
  renderNormalDiagram,
  renderRealisticBracelet,
} from '../canvasRenderer';
import type {
  ExportAnimatedGifFn,
  ExportWebmVideoFn,
  RenderAnimationFrameFn,
} from '../contracts';
import { computeNormalPattern } from '../normalEngine';
import type {
  BraceletProject,
  ExportAnimationOptions,
  ThemeMode,
} from '../../types/bracelet';
import type { GifEncodeRequest, GifWorkerResponse } from '../../workers/gifEncoder.worker';
import { slugifyFilename } from './pngExporter';

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function easeOutCubic(t: number): number {
  const p = clamp01(t);
  return 1 - (1 - p) ** 3;
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * clamp01(t)) - 1) / 2;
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

function getStageColors(theme: ThemeMode) {
  if (theme === 'dark') {
    return {
      bgTop: '#161412',
      bgBottom: '#211C17',
      glowAmber: 'rgba(242, 169, 0, 0.14)',
      glowPetrol: 'rgba(31, 94, 107, 0.18)',
      text: '#F6EBCB',
      muted: '#B8AA92',
      panel: 'rgba(32, 28, 24, 0.78)',
      border: 'rgba(246, 235, 203, 0.14)',
      amber: '#F2A900',
      petrol: '#5FA8B8',
      track: 'rgba(246, 235, 203, 0.12)',
    };
  }
  return {
    bgTop: '#FDFBF4',
    bgBottom: '#F4ECDA',
    glowAmber: 'rgba(242, 169, 0, 0.16)',
    glowPetrol: 'rgba(31, 94, 107, 0.1)',
    text: '#4D2A00',
    muted: '#7D5A34',
    panel: 'rgba(250, 245, 230, 0.88)',
    border: 'rgba(77, 42, 0, 0.14)',
    amber: '#CC6F00',
    petrol: '#1F5E6B',
    track: 'rgba(77, 42, 0, 0.12)',
  };
}

function drawStageBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  theme: ThemeMode,
  progress: number,
): void {
  const colors = getStageColors(theme);
  const bgGrad = ctx.createLinearGradient(0, 0, width * 0.4, height);
  bgGrad.addColorStop(0, colors.bgTop);
  bgGrad.addColorStop(1, colors.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Gently drifting warm amber & petrol ambient orbs
  const drift = Math.sin(progress * Math.PI * 2);
  const amberX = width * (0.18 + 0.05 * drift);
  const amberY = height * 0.16;
  const amberGrad = ctx.createRadialGradient(amberX, amberY, 0, amberX, amberY, Math.max(width, height) * 0.55);
  amberGrad.addColorStop(0, colors.glowAmber);
  amberGrad.addColorStop(1, 'rgba(242, 169, 0, 0)');
  ctx.fillStyle = amberGrad;
  ctx.fillRect(0, 0, width, height);

  const petrolX = width * (0.84 - 0.05 * drift);
  const petrolY = height * 0.86;
  const petrolGrad = ctx.createRadialGradient(petrolX, petrolY, 0, petrolX, petrolY, Math.max(width, height) * 0.58);
  petrolGrad.addColorStop(0, colors.glowPetrol);
  petrolGrad.addColorStop(1, 'rgba(31, 94, 107, 0)');
  ctx.fillStyle = petrolGrad;
  ctx.fillRect(0, 0, width, height);
}

function drawOverlayChrome(
  ctx: CanvasRenderingContext2D,
  project: BraceletProject,
  options: ExportAnimationOptions,
  progress: number,
  counterText: string,
): void {
  const { width, height, theme } = options;
  const colors = getStageColors(theme);
  const scaleFactor = Math.max(0.75, Math.min(1.5, Math.min(width, height) / 600));
  const padX = Math.round(28 * scaleFactor);
  const padY = Math.round(22 * scaleFactor);

  if (options.includeTitle) {
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = colors.text;
    ctx.font = `700 ${Math.round(22 * scaleFactor)}px "Space Grotesk", "IBM Plex Sans", system-ui, sans-serif`;
    ctx.fillText(
      project.title.trim() || 'İsimsiz Bileklik Şablonu',
      padX,
      padY,
      width - padX * 2 - 190 * scaleFactor,
    );

    const modeLabel =
      options.mode === 'row-by-row'
        ? 'Satır Satır Örme'
        : options.mode === 'knot-by-knot'
          ? 'Düğüm Düğüm Örme'
          : 'Vitrin Önizleme';
    ctx.fillStyle = colors.muted;
    ctx.font = `500 ${Math.round(12 * scaleFactor)}px "IBM Plex Sans", system-ui, sans-serif`;
    ctx.fillText(
      `${project.patternType === 'alpha' ? 'Alpha' : 'Normal'} · ${modeLabel}`,
      padX,
      padY + Math.round(28 * scaleFactor),
    );
    ctx.restore();
  }

  if (options.includeRowCounter && counterText.length > 0) {
    ctx.save();
    ctx.font = `600 ${Math.round(12 * scaleFactor)}px "JetBrains Mono", ui-monospace, monospace`;
    const pillPadX = Math.round(14 * scaleFactor);
    const pillW = ctx.measureText(counterText).width + pillPadX * 2;
    const pillH = Math.round(30 * scaleFactor);
    const pillX = width - padX - pillW;
    const pillY = padY;

    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 999);
    ctx.fillStyle = colors.panel;
    ctx.fill();
    ctx.strokeStyle = colors.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = colors.amber;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(counterText, pillX + pillW / 2, pillY + pillH / 2 + 0.5);
    ctx.restore();
  }

  if (options.includeProgressBar) {
    ctx.save();
    const barH = Math.max(4, Math.round(5 * scaleFactor));
    const barY = height - padY - barH;
    const barW = width - padX * 2;

    drawRoundedRect(ctx, padX, barY, barW, barH, 999);
    ctx.fillStyle = colors.track;
    ctx.fill();

    const fillW = Math.max(barH, barW * clamp01(progress));
    const fillGrad = ctx.createLinearGradient(padX, barY, padX + barW, barY);
    fillGrad.addColorStop(0, colors.amber);
    fillGrad.addColorStop(1, colors.petrol);
    drawRoundedRect(ctx, padX, barY, fillW, barH, 999);
    ctx.fillStyle = fillGrad;
    ctx.fill();
    ctx.restore();
  }
}

function getAlphaKnotPosition(
  globalKnotIndex: number,
  cols: number,
  totalRows: number,
): { row: number; col: number; idx: number } {
  const safeCols = Math.max(1, cols);
  const clamped = Math.max(0, Math.min(safeCols * totalRows - 1, globalKnotIndex));
  const row = Math.floor(clamped / safeCols);
  const idx = clamped % safeCols;
  // Alpha zig-zag weaving order: even 0-based rows L→R, odd 0-based rows R→L
  const col = row % 2 === 0 ? idx : safeCols - 1 - idx;
  return { row, col, idx };
}

function getNormalKnotPosition(
  globalKnotIndex: number,
  rowCounts: number[],
): { row: number; idx: number } {
  let remaining = Math.max(0, globalKnotIndex);
  for (let r = 0; r < rowCounts.length; r++) {
    const count = rowCounts[r];
    if (remaining < count) {
      return { row: r, idx: remaining };
    }
    remaining -= count;
  }
  const lastRow = Math.max(0, rowCounts.length - 1);
  return { row: lastRow, idx: Math.max(0, (rowCounts[lastRow] ?? 1) - 1) };
}

export const renderAnimationFrame: RenderAnimationFrameFn = (ctx, options) => {
  const { project, exportOptions } = options;
  const { width, height, theme, mode, realistic } = exportOptions;
  const repeatCount = Math.max(1, Math.min(12, Math.round(exportOptions.repeatCount || 1)));
  const rawProgress = clamp01(options.progress);
  const colors = getStageColors(theme);

  ctx.save();
  drawStageBackdrop(ctx, width, height, theme, rawProgress);

  const scaleFactor = Math.max(0.75, Math.min(1.5, Math.min(width, height) / 600));
  const topSafe = exportOptions.includeTitle || exportOptions.includeRowCounter ? Math.round(78 * scaleFactor) : Math.round(28 * scaleFactor);
  const bottomSafe = exportOptions.includeProgressBar ? Math.round(46 * scaleFactor) : Math.round(28 * scaleFactor);
  const sideSafe = Math.round(32 * scaleFactor);
  const availW = Math.max(120, width - sideSafe * 2);
  const availH = Math.max(120, height - topSafe - bottomSafe);

  // Brief hold phase at the end of the timeline so the finished piece can be appreciated
  const weaveT = clamp01(rawProgress / 0.86);
  let counterText = '';

  if (mode === 'showcase') {
    const orientation = width >= height * 1.12 ? 'horizontal' : 'vertical';
    const revealProgress = easeOutCubic(clamp01(rawProgress / 0.42));
    const sway = easeInOutSine((Math.sin(rawProgress * Math.PI * 2 - Math.PI / 2) + 1) / 2) * 2 - 1;
    const tiltAngle = sway * 0.045;
    const floatOffset = sway * (orientation === 'horizontal' ? width * 0.02 : height * 0.018);

    ctx.save();
    ctx.translate(
      width / 2 + (orientation === 'horizontal' ? floatOffset : 0),
      topSafe + availH / 2 + (orientation === 'vertical' ? floatOffset : 0),
    );
    const stageW = Math.min(availW, orientation === 'horizontal' ? availW * 0.96 : availW * 0.72);
    const stageH = Math.min(availH, orientation === 'vertical' ? availH * 0.96 : availH * 0.86);
    ctx.translate(-stageW / 2, -stageH / 2);

    renderRealisticBracelet(ctx, project, {
      theme,
      repeatCount,
      orientation,
      showTassels: true,
      showShadow: true,
      showBackdrop: false,
      revealProgress,
      tiltAngle,
      width: stageW,
      height: stageH,
    });

    // Soft warm studio sheen sweep gliding smoothly across the bracelet
    const sheenPos = rawProgress * 1.4 - 0.2;
    const sheenX = stageW * sheenPos;
    const sheenGrad = ctx.createLinearGradient(sheenX - 70, 0, sheenX + 70, stageH * 0.4);
    sheenGrad.addColorStop(0, 'rgba(249, 230, 168, 0)');
    sheenGrad.addColorStop(0.5, theme === 'dark' ? 'rgba(249, 230, 168, 0.14)' : 'rgba(253, 251, 244, 0.26)');
    sheenGrad.addColorStop(1, 'rgba(249, 230, 168, 0)');
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(0, 0, stageW, stageH);
    ctx.restore();

    counterText = `VİTRİN · ${Math.round(rawProgress * 100)}%`;
  } else if (project.patternType === 'alpha' && project.alpha) {
    const computation = computeAlphaPattern(project.alpha, project.palette);
    const expandedComp = expandAlphaComputation(computation, project.palette, repeatCount);
    const totalRows = expandedComp.rows;
    const totalKnots = expandedComp.cols * totalRows;
    const cellSize = 32;

    let maxLeftSlot = 0;
    let maxRightSlot = 0;
    for (const thread of expandedComp.weftThreads) {
      if (thread.isBase) continue;
      if (thread.entrySide === 'left' && thread.tabSlot > maxLeftSlot) maxLeftSlot = thread.tabSlot;
      if (thread.entrySide === 'right' && thread.tabSlot > maxRightSlot) maxRightSlot = thread.tabSlot;
    }
    const padLeft = 72 + maxLeftSlot * 30;
    const padRight = 72 + maxRightSlot * 30;

    const metrics = getAlphaLayoutMetrics(expandedComp.cols, totalRows, {
      cellSize,
      padLeft,
      padRight,
      padTop: 46,
      padBottom: 32,
    });
    const fitScale = Math.min(availW / metrics.width, availH / metrics.height, 2.2);
    const drawW = metrics.width * fitScale;
    const drawH = metrics.height * fitScale;
    const offsetX = sideSafe + (availW - drawW) / 2;
    const offsetY = topSafe + (availH - drawH) / 2;

    const currentRow =
      rawProgress >= 0.86
        ? totalRows - 1
        : Math.min(totalRows - 1, Math.floor(weaveT * totalRows));
    const currentKnotStep =
      rawProgress >= 0.86
        ? totalKnots - 1
        : Math.min(totalKnots - 1, Math.floor(weaveT * totalKnots));
    const activeKnot = getAlphaKnotPosition(currentKnotStep, expandedComp.cols, totalRows);

    if (mode === 'row-by-row') {
      counterText = `Satır ${currentRow + 1} / ${totalRows}`;
    } else {
      counterText = `Düğüm ${currentKnotStep + 1} / ${totalKnots}`;
    }

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(fitScale, fitScale);

    // Subtle glass frame behind pattern
    drawRoundedRect(ctx, -10, -10, metrics.width + 20, metrics.height + 20, 14);
    ctx.fillStyle = colors.panel;
    ctx.fill();
    ctx.strokeStyle = colors.border;
    ctx.lineWidth = 1 / fitScale;
    ctx.stroke();

    const isKnotMode = mode === 'knot-by-knot';

    renderAlphaGrid(ctx, computation, project.palette, {
      theme,
      diagramStyle: 'knots',
      revealZigZag: true,
      showGrid: true,
      showArrows: true,
      realistic,
      repeatCount,
      cellSize,
      padLeft,
      padRight,
      padTop: 46,
      padBottom: 32,
      revealUpToRow: mode === 'row-by-row' ? currentRow : undefined,
      revealUpToKnot: isKnotMode ? { row: activeKnot.row, idx: activeKnot.col } : undefined,
      showRowNumbers: true,
      showLegendLetters: false,
      background: 'transparent',
    });

    // Active highlight glow
    const knotR = Math.min(metrics.cellW, metrics.cellH) * 0.39;
    if (mode === 'row-by-row' && rawProgress < 0.96) {
      const rowY = metrics.gridTop + currentRow * metrics.cellH;
      const glowAlpha = rawProgress >= 0.86 ? (1 - (rawProgress - 0.86) / 0.1) * 0.6 : 0.72;
      const glowGrad = ctx.createLinearGradient(metrics.gridLeft, rowY, metrics.gridLeft + metrics.gridW, rowY);
      glowGrad.addColorStop(0, `rgba(242, 169, 0, ${0.26 * glowAlpha})`);
      glowGrad.addColorStop(0.5, `rgba(95, 168, 184, ${0.2 * glowAlpha})`);
      glowGrad.addColorStop(1, `rgba(242, 169, 0, ${0.26 * glowAlpha})`);
      drawRoundedRect(
        ctx,
        metrics.gridLeft - 4,
        rowY + 1,
        metrics.gridW + 8,
        metrics.cellH - 2,
        metrics.cellH * 0.44,
      );
      ctx.fillStyle = glowGrad;
      ctx.fill();
      ctx.strokeStyle = `rgba(242, 169, 0, ${0.88 * glowAlpha})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (mode === 'knot-by-knot' && rawProgress < 0.96) {
      const cx = metrics.gridLeft + (activeKnot.col + 0.5) * metrics.cellW;
      const cy = metrics.gridTop + (activeKnot.row + 0.5) * metrics.cellH;
      const subPulse = Math.sin(((weaveT * totalKnots) % 1) * Math.PI);
      const glowAlpha = rawProgress >= 0.86 ? (1 - (rawProgress - 0.86) / 0.1) * 0.55 : 0.68 + 0.32 * subPulse;
      const haloR = knotR * 1.35 + subPulse * 2.8;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(242, 169, 0, ${glowAlpha})`;
      ctx.lineWidth = 2.8;
      ctx.stroke();

      ctx.shadowColor = colors.petrol;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(cx, cy, haloR + 3.5, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(95, 168, 184, ${glowAlpha * 0.68})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  } else if (project.patternType === 'normal' && project.normal) {
    const computation = computeNormalPattern(project.normal, project.palette);
    const totalRows = computation.rows * repeatCount;
    const rowCounts = Array.from({ length: totalRows }, (_, r) => {
      const baseRow = r % computation.rows;
      return computation.knots[baseRow]?.length ?? 0;
    });
    const totalKnots = Math.max(1, rowCounts.reduce((acc, n) => acc + n, 0));
    const cellW = 40;
    const cellH = 38;
    const metrics = getNormalLayoutMetrics(computation.stringCount, totalRows, { cellW, cellH });
    const fitScale = Math.min(availW / metrics.width, availH / metrics.height, 2.2);
    const drawW = metrics.width * fitScale;
    const drawH = metrics.height * fitScale;
    const offsetX = sideSafe + (availW - drawW) / 2;
    const offsetY = topSafe + (availH - drawH) / 2;

    const currentRow =
      rawProgress >= 0.86
        ? totalRows - 1
        : Math.min(totalRows - 1, Math.floor(weaveT * totalRows));
    const currentKnotStep =
      rawProgress >= 0.86
        ? totalKnots - 1
        : Math.min(totalKnots - 1, Math.floor(weaveT * totalKnots));
    const activeKnot = getNormalKnotPosition(currentKnotStep, rowCounts);

    if (mode === 'row-by-row') {
      counterText = `Satır ${currentRow + 1} / ${totalRows}`;
    } else {
      counterText = `Düğüm ${currentKnotStep + 1} / ${totalKnots}`;
    }

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(fitScale, fitScale);

    drawRoundedRect(ctx, -10, -10, metrics.width + 20, metrics.height + 20, 14);
    ctx.fillStyle = colors.panel;
    ctx.fill();
    ctx.strokeStyle = colors.border;
    ctx.lineWidth = 1 / fitScale;
    ctx.stroke();

    renderNormalDiagram(ctx, computation, project.palette, {
      theme,
      showArrows: true,
      showGrid: true,
      realistic,
      repeatCount,
      cellW,
      cellH,
      revealUpToRow: mode === 'row-by-row' ? currentRow : undefined,
      revealUpToKnot:
        mode === 'knot-by-knot'
          ? { row: activeKnot.row, idx: activeKnot.idx }
          : undefined,
      showRowNumbers: true,
      showStrandLabels: true,
      background: 'transparent',
    });

    if (mode === 'row-by-row' && rawProgress < 0.96) {
      const centerList = metrics.knotCenters[currentRow];
      const rowY = centerList?.[0]?.y ?? metrics.gridTop + currentRow * metrics.cellH;
      const glowAlpha = rawProgress >= 0.86 ? (1 - (rawProgress - 0.86) / 0.1) * 0.58 : 0.72;
      const bandX = metrics.gridLeft - metrics.knotRadius;
      const bandW = (metrics.stringCount - 1) * metrics.cellW + metrics.knotRadius * 2;
      ctx.fillStyle = `rgba(242, 169, 0, ${0.18 * glowAlpha})`;
      drawRoundedRect(ctx, bandX, rowY - metrics.knotRadius - 4, bandW, metrics.knotRadius * 2 + 8, 10);
      ctx.fill();
      ctx.strokeStyle = `rgba(242, 169, 0, ${0.86 * glowAlpha})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (mode === 'knot-by-knot' && rawProgress < 0.96) {
      const pos = metrics.knotCenters[activeKnot.row]?.[activeKnot.idx];
      if (pos) {
        const subPulse = Math.sin(((weaveT * totalKnots) % 1) * Math.PI);
        const glowAlpha = rawProgress >= 0.86 ? (1 - (rawProgress - 0.86) / 0.1) * 0.55 : 0.7 + 0.3 * subPulse;
        const r = metrics.knotRadius + 5 + subPulse * 4;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(242, 169, 0, ${glowAlpha})`;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(pos.x, pos.y, r + 4, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(95, 168, 184, ${glowAlpha * 0.6})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  drawOverlayChrome(ctx, project, exportOptions, rawProgress, counterText);
  ctx.restore();
};

function createAbortError(): DOMException {
  return new DOMException('Dışa aktarma kullanıcı tarafından iptal edildi.', 'AbortError');
}

function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 0);
  });
}

export const exportAnimatedGif: ExportAnimatedGifFn = async (
  project,
  options,
  onProgress,
  signal,
) => {
  if (signal?.aborted) throw createAbortError();

  const width = Math.max(160, Math.floor(options.width));
  const height = Math.max(160, Math.floor(options.height));
  const fps = Math.max(8, Math.min(30, Math.round(options.fps)));
  const durationSeconds = Math.max(1, Math.min(15, options.durationSeconds));
  const totalFrames = Math.max(2, Math.round(fps * durationSeconds));
  const delayMs = Math.max(20, Math.round(1000 / fps));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('GIF kareleri için çizim bağlamı oluşturulamadı.');
  }

  const frames: ArrayBuffer[] = [];

  for (let i = 0; i < totalFrames; i++) {
    if (signal?.aborted) throw createAbortError();

    const progress = totalFrames > 1 ? i / (totalFrames - 1) : 1;
    renderAnimationFrame(ctx, {
      project,
      progress,
      frameIndex: i,
      totalFrames,
      exportOptions: {
        ...options,
        width,
        height,
        fps,
        durationSeconds,
      },
    });

    const imageData = ctx.getImageData(0, 0, width, height);
    frames.push(imageData.data.buffer);

    if (i % 2 === 0 || i === totalFrames - 1) {
      const renderRatio = (i + 1) / totalFrames;
      onProgress?.(
        renderRatio * 0.55,
        `Kareler çiziliyor (${i + 1}/${totalFrames})...`,
      );
      await yieldToEventLoop();
    }
  }

  if (signal?.aborted) throw createAbortError();

  onProgress?.(0.58, 'GIF Web Worker başlatılıyor...');

  const maxColors =
    options.quality === 'draft' ? 64 : options.quality === 'high' ? 255 : 128;
  const dither = options.quality === 'high' ? 'floyd-steinberg' : undefined;

  const gifBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    const worker = new Worker(
      new URL('../../workers/gifEncoder.worker.ts', import.meta.url),
      { type: 'module' },
    );

    const cleanup = () => {
      signal?.removeEventListener('abort', handleAbort);
      worker.terminate();
    };

    const handleAbort = () => {
      cleanup();
      reject(createAbortError());
    };

    signal?.addEventListener('abort', handleAbort, { once: true });

    worker.onmessage = (event: MessageEvent<GifWorkerResponse>) => {
      const msg = event.data;
      if (msg.type === 'progress') {
        const mapped = 0.58 + clamp01(msg.progress) * 0.4;
        onProgress?.(mapped, 'GIF optimize ediliyor (Web Worker)...');
      } else if (msg.type === 'done') {
        cleanup();
        resolve(msg.buffer);
      } else if (msg.type === 'error') {
        cleanup();
        reject(new Error(msg.message));
      }
    };

    worker.onerror = (event) => {
      cleanup();
      reject(new Error(event.message || 'GIF Web Worker çalışırken hata oluştu.'));
    };

    const request: GifEncodeRequest = {
      width,
      height,
      delay: delayMs,
      frames,
      maxColors,
      dither,
    };

    worker.postMessage(request, frames);
  });

  onProgress?.(1, 'GIF hazır!');

  return {
    blob: new Blob([gifBuffer], { type: 'image/gif' }),
    filename: slugifyFilename(`${project.title}-${options.mode}`, 'gif'),
    width,
    height,
    mimeType: 'image/gif',
  };
};

function selectWebmMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime));
}

export const exportWebmVideo: ExportWebmVideoFn = async (
  project,
  options,
  onProgress,
  signal,
) => {
  if (signal?.aborted) throw createAbortError();

  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Bu tarayıcı WebM video kaydını (MediaRecorder) desteklemiyor.');
  }

  const width = Math.max(160, Math.floor(options.width));
  const height = Math.max(160, Math.floor(options.height));
  const fps = Math.max(10, Math.min(60, Math.round(options.fps)));
  const durationSeconds = Math.max(1, Math.min(15, options.durationSeconds));
  const totalFrames = Math.max(2, Math.round(fps * durationSeconds));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('WebM kaydı için çizim bağlamı başlatılamadı.');
  }

  if (typeof canvas.captureStream !== 'function') {
    throw new Error('Bu tarayıcı canvas.captureStream özelliğini desteklemiyor.');
  }

  const mimeType = selectWebmMimeType();
  const bitrate =
    options.quality === 'draft'
      ? 2_500_000
      : options.quality === 'high'
        ? 9_000_000
        : 5_000_000;

  // Render initial frame before starting MediaRecorder to avoid an empty first frame
  renderAnimationFrame(ctx, {
    project,
    progress: 0,
    frameIndex: 0,
    totalFrames,
    exportOptions: {
      ...options,
      width,
      height,
      fps,
      durationSeconds,
    },
  });

  const stream = canvas.captureStream(fps);
  let recorder: MediaRecorder;
  try {
    recorder = mimeType
      ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: bitrate })
      : new MediaRecorder(stream, { videoBitsPerSecond: bitrate });
  } catch {
    recorder = new MediaRecorder(stream);
  }

  const chosenMime = recorder.mimeType || mimeType || 'video/webm';
  const chunks: BlobPart[] = [];

  const videoBlob = await new Promise<Blob>((resolve, reject) => {
    let timerId: number | null = null;
    let settled = false;

    const cleanup = () => {
      if (timerId !== null) {
        window.clearInterval(timerId);
        timerId = null;
      }
      signal?.removeEventListener('abort', handleAbort);
      stream.getTracks().forEach((track) => track.stop());
    };

    const fail = (err: Error | DOMException) => {
      if (settled) return;
      settled = true;
      try {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      } catch {
        // Ignore recorder stop errors during abort/error teardown.
      }
      cleanup();
      reject(err);
    };

    const handleAbort = () => {
      fail(createAbortError());
    };

    signal?.addEventListener('abort', handleAbort, { once: true });

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    recorder.onerror = () => {
      fail(new Error('WebM video kaydı sırasında bir hata oluştu.'));
    };

    recorder.onstop = () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (chunks.length === 0) {
        reject(new Error('Video verisi üretilemedi.'));
        return;
      }
      resolve(new Blob(chunks, { type: chosenMime }));
    };

    recorder.start(Math.max(100, Math.round(1000 / Math.min(fps, 10))));

    let frameIdx = 0;
    const frameIntervalMs = 1000 / fps;

    onProgress?.(0.02, `WebM kaydediliyor (1/${totalFrames})...`);

    timerId = window.setInterval(() => {
      if (signal?.aborted) {
        handleAbort();
        return;
      }

      frameIdx += 1;
      if (frameIdx >= totalFrames) {
        if (timerId !== null) {
          window.clearInterval(timerId);
          timerId = null;
        }
        onProgress?.(0.95, 'Video dosyası sonlandırılıyor...');
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }

      const progress = totalFrames > 1 ? frameIdx / (totalFrames - 1) : 1;
      renderAnimationFrame(ctx, {
        project,
        progress,
        frameIndex: frameIdx,
        totalFrames,
        exportOptions: {
          ...options,
          width,
          height,
          fps,
          durationSeconds,
        },
      });

      onProgress?.(
        Math.min(0.92, (frameIdx / totalFrames) * 0.92),
        `WebM kaydediliyor (${frameIdx + 1}/${totalFrames})...`,
      );
    }, frameIntervalMs);
  });

  onProgress?.(1, 'WebM video hazır!');

  return {
    blob: videoBlob,
    filename: slugifyFilename(`${project.title}-${options.mode}`, 'webm'),
    width,
    height,
    mimeType: chosenMime,
  };
};
