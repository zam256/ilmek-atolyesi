import { getSwatchLetter } from '../data/palettes';
import { cloneProject } from '../data/presets';
import type {
  ApplyCustomTemplateOptions,
  BraceletProject,
  ColorSwatch,
  CustomSymmetryTemplate,
  NormalKnotType,
} from '../types/bracelet';
import { computeNormalPattern, getNormalRowKnotCount } from './normalEngine';

const FALLBACK_HEX = '#F2A900';

function createPaletteSwatchId(seed: number): string {
  return `sw-tpl-${Date.now().toString(36)}-${seed}-${Math.random().toString(36).slice(2, 6)}`;
}

function relabelPalette(palette: ColorSwatch[]): ColorSwatch[] {
  return palette.map((swatch, idx) => ({
    ...swatch,
    label: getSwatchLetter(idx),
  }));
}

function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

/**
 * Captures the active project's Normal or Alpha pattern as a reusable,
 * palette-independent custom symmetry template.
 */
export function captureCustomTemplateFromProject(
  project: BraceletProject,
  name: string,
  id: string,
): CustomSymmetryTemplate | null {
  const cleanName = name.trim().slice(0, 48);
  if (!cleanName) return null;

  const paletteHexById = new Map<string, string>();
  project.palette.forEach((sw) => paletteHexById.set(sw.id, sw.hex.toUpperCase()));
  const fallbackHex = project.palette[0]?.hex.toUpperCase() ?? FALLBACK_HEX;

  if (project.patternType === 'normal' && project.normal) {
    const slotById = new Map<string, number>();
    const previewColors: string[] = [];

    const stringSlots = project.normal.initialStrings.map((colorId) => {
      const existing = slotById.get(colorId);
      if (existing !== undefined) return existing;
      const slot = previewColors.length;
      slotById.set(colorId, slot);
      previewColors.push(paletteHexById.get(colorId) ?? fallbackHex);
      return slot;
    });

    const knots: NormalKnotType[][] = project.normal.knots.map((row) => row.slice());

    return {
      id,
      name: cleanName,
      patternType: 'normal',
      createdAt: Date.now(),
      previewColors: previewColors.length > 0 ? previewColors : [fallbackHex],
      normal: {
        stringCount: project.normal.stringCount,
        rows: project.normal.rows,
        knots,
        stringSlots,
      },
    };
  }

  if (project.patternType === 'alpha' && project.alpha) {
    const slotById = new Map<string, number>();
    const previewColors: string[] = [];

    // Slot 0 is always the base background thread color
    const baseId = project.alpha.baseColorId;
    slotById.set(baseId, 0);
    previewColors.push(paletteHexById.get(baseId) ?? fallbackHex);

    const gridSlots = project.alpha.grid.map((row) =>
      row.map((colorId) => {
        const existing = slotById.get(colorId);
        if (existing !== undefined) return existing;
        const slot = previewColors.length;
        slotById.set(colorId, slot);
        previewColors.push(paletteHexById.get(colorId) ?? fallbackHex);
        return slot;
      }),
    );

    return {
      id,
      name: cleanName,
      patternType: 'alpha',
      createdAt: Date.now(),
      previewColors,
      alpha: {
        cols: project.alpha.cols,
        rows: project.alpha.rows,
        gridSlots,
      },
    };
  }

  return null;
}

/**
 * Ensures every template slot maps to a swatch id in `palette`,
 * appending new swatches only when `includeColors` is true.
 */
function resolveSlotColorIds(
  template: CustomSymmetryTemplate,
  palette: ColorSwatch[],
  includeColors: boolean,
  baseColorId: string | null,
  activeColorId: string,
): { nextPalette: ColorSwatch[]; slotToId: string[] } {
  if (includeColors) {
    const nextPalette = palette.map((sw) => ({ ...sw }));
    const slotToId = template.previewColors.map((rawHex, idx) => {
      const hex = rawHex.toUpperCase();
      const existing = nextPalette.find((sw) => sw.hex.toUpperCase() === hex);
      if (existing) return existing.id;
      const newSwatch: ColorSwatch = {
        id: createPaletteSwatchId(idx),
        hex,
        name: `Şablon Rengi ${idx + 1}`,
        label: getSwatchLetter(nextPalette.length),
      };
      nextPalette.push(newSwatch);
      return newSwatch.id;
    });
    return {
      nextPalette: relabelPalette(nextPalette),
      slotToId: slotToId.length > 0 ? slotToId : [nextPalette[0]?.id ?? 'fallback'],
    };
  }

  // Remap onto the project's existing palette without adding new swatches
  const safeBaseId =
    baseColorId && palette.some((sw) => sw.id === baseColorId)
      ? baseColorId
      : palette[0]?.id ?? 'fallback';

  if (baseColorId !== null) {
    const nonBaseIds = palette.filter((sw) => sw.id !== safeBaseId).map((sw) => sw.id);
    const orderedForeground: string[] = [];
    if (activeColorId && activeColorId !== safeBaseId && nonBaseIds.includes(activeColorId)) {
      orderedForeground.push(activeColorId);
    }
    for (const id of nonBaseIds) {
      if (!orderedForeground.includes(id)) orderedForeground.push(id);
    }
    if (orderedForeground.length === 0) orderedForeground.push(safeBaseId);

    const slotToId = template.previewColors.map((_, slot) => {
      if (slot === 0) return safeBaseId;
      return orderedForeground[(slot - 1) % orderedForeground.length];
    });
    return { nextPalette: palette.map((sw) => ({ ...sw })), slotToId };
  }

  const fallbackPool = palette.map((sw) => sw.id);
  const slotToId = template.previewColors.map(
    (_, slot) => fallbackPool[slot % Math.max(1, fallbackPool.length)] ?? safeBaseId,
  );
  return { nextPalette: palette.map((sw) => ({ ...sw })), slotToId };
}

/**
 * Applies a saved custom template onto a project, tiling cleanly to the current
 * dimensions or resizing to match the template's original size.
 */
export function applyCustomTemplateToProject(
  project: BraceletProject,
  template: CustomSymmetryTemplate,
  activeColorId: string,
  options: ApplyCustomTemplateOptions = {},
): BraceletProject {
  if (project.patternType !== template.patternType) return project;

  const includeColors = options.includeColors === true;
  const resizeToTemplate = options.resizeToTemplate === true;
  const next = cloneProject(project);

  if (template.patternType === 'normal' && template.normal && next.normal) {
    const tpl = template.normal;
    if (tpl.rows <= 0 || tpl.stringCount < 2) return project;

    const targetStrings = resizeToTemplate
      ? clampInt(tpl.stringCount, 4, 24)
      : next.normal.stringCount;
    const targetRows = resizeToTemplate
      ? clampInt(tpl.rows, 4, 120)
      : next.normal.rows;

    const { nextPalette, slotToId } = resolveSlotColorIds(
      template,
      next.palette,
      includeColors,
      null,
      activeColorId,
    );
    next.palette = nextPalette;

    if (includeColors && tpl.stringSlots.length > 0) {
      next.normal.initialStrings = Array.from({ length: targetStrings }, (_, col) => {
        const slot = tpl.stringSlots[col % tpl.stringSlots.length] ?? 0;
        return slotToId[slot] ?? slotToId[0] ?? nextPalette[0].id;
      });
    } else if (next.normal.initialStrings.length !== targetStrings) {
      const prev = next.normal.initialStrings;
      next.normal.initialStrings = Array.from(
        { length: targetStrings },
        (_, col) => prev[col % Math.max(1, prev.length)] ?? nextPalette[0].id,
      );
    }

    const nextKnots: NormalKnotType[][] = Array.from({ length: targetRows }, (_, r) => {
      let srcRowIndex = r % tpl.rows;
      if (tpl.rows % 2 === 1 && tpl.rows > 1 && srcRowIndex % 2 !== r % 2) {
        srcRowIndex = (srcRowIndex + 1) % tpl.rows;
      }
      const srcRow = tpl.knots[srcRowIndex] ?? [];
      const expected = getNormalRowKnotCount(targetStrings, r);
      return Array.from({ length: expected }, (_, idx) => {
        if (srcRow.length === 0) return 'FK';
        return srcRow[idx % srcRow.length] ?? 'FK';
      });
    });

    next.normal.stringCount = targetStrings;
    next.normal.rows = targetRows;
    next.normal.knots = nextKnots;
    return next;
  }

  if (template.patternType === 'alpha' && template.alpha && next.alpha) {
    const tpl = template.alpha;
    if (tpl.rows <= 0 || tpl.cols <= 0) return project;

    const targetCols = resizeToTemplate ? clampInt(tpl.cols, 4, 48) : next.alpha.cols;
    const targetRows = resizeToTemplate ? clampInt(tpl.rows, 4, 120) : next.alpha.rows;

    const { nextPalette, slotToId } = resolveSlotColorIds(
      template,
      next.palette,
      includeColors,
      next.alpha.baseColorId,
      activeColorId,
    );
    next.palette = nextPalette;

    const baseId = includeColors ? slotToId[0] ?? next.alpha.baseColorId : next.alpha.baseColorId;
    const nextGrid: string[][] = Array.from({ length: targetRows }, (_, r) => {
      const srcRow = tpl.gridSlots[r % tpl.rows] ?? [];
      return Array.from({ length: targetCols }, (_, c) => {
        const slot = srcRow[c % tpl.cols] ?? 0;
        return slotToId[slot] ?? baseId;
      });
    });

    next.alpha.cols = targetCols;
    next.alpha.rows = targetRows;
    next.alpha.baseColorId = baseId;
    next.alpha.grid = nextGrid;
    return next;
  }

  return project;
}

/**
 * Simulates up to `maxRows` of a Normal custom template using its saved
 * preview colors for rendering compact inspector thumbnails.
 */
export function computeNormalTemplatePreviewRows(
  template: CustomSymmetryTemplate,
  maxRows = 8,
): string[][] {
  if (template.patternType !== 'normal' || !template.normal) return [];
  const tpl = template.normal;
  const rows = Math.min(tpl.rows, Math.max(1, maxRows));
  if (rows <= 0 || tpl.stringCount < 2) return [];

  const syntheticPalette: ColorSwatch[] = (
    template.previewColors.length > 0 ? template.previewColors : [FALLBACK_HEX]
  ).map((hex, idx) => ({
    id: `slot-${idx}`,
    hex,
    name: `R${idx + 1}`,
    label: getSwatchLetter(idx),
  }));

  const initialStrings = Array.from({ length: tpl.stringCount }, (_, i) => {
    const slot = tpl.stringSlots[i % Math.max(1, tpl.stringSlots.length)] ?? 0;
    return `slot-${Math.min(slot, syntheticPalette.length - 1)}`;
  });

  const knots = tpl.knots.slice(0, rows).map((row) => row.slice());
  const comp = computeNormalPattern(
    { stringCount: tpl.stringCount, rows, initialStrings, knots },
    syntheticPalette,
  );
  return comp.knots.map((row) => row.map((knot) => knot.winnerHex));
}
