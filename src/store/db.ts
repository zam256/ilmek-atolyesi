import Dexie, { type Table } from 'dexie';
import type {
  BraceletProject,
  BraceletWeavingState,
  ColorSwatch,
  CustomSymmetryTemplate,
  NormalKnotType,
} from '../types/bracelet';
import { cloneWeavingState, sanitizeWeavingState } from '../core/weavingProgress';
import { cloneProject, createStarterPresets } from '../data/presets';

export class BileklikStudioDatabase extends Dexie {
  projects!: Table<BraceletProject, string>;
  customTemplates!: Table<CustomSymmetryTemplate, string>;

  constructor() {
    super('BileklikStudioDB');
    this.version(1).stores({
      projects: 'id, updatedAt, patternType, title',
    });
    this.version(2).stores({
      projects: 'id, updatedAt, patternType, title',
      customTemplates: 'id, patternType, createdAt, name',
    });
  }
}

export const db = new BileklikStudioDatabase();

function createId(prefix = 'proj'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Ensures the database contains the curated starter presets when opened for the first time.
 */
export async function seedIfEmpty(): Promise<BraceletProject[]> {
  const count = await db.projects.count();
  if (count === 0) {
    const starters = createStarterPresets();
    await db.projects.bulkPut(starters);
    return starters;
  }
  return listProjects();
}

export async function listProjects(): Promise<BraceletProject[]> {
  const items = await db.projects.orderBy('updatedAt').reverse().toArray();
  return items;
}

export async function getProject(id: string): Promise<BraceletProject | undefined> {
  return db.projects.get(id);
}

export async function saveProject(project: BraceletProject): Promise<BraceletProject> {
  const normalized: BraceletProject = {
    ...cloneProject(project),
    updatedAt: Date.now(),
  };
  await db.projects.put(normalized);
  return normalized;
}

export async function updateProjectWeaving(
  id: string,
  weaving: BraceletWeavingState,
  updatedAt: number,
): Promise<number> {
  return db.projects.update(id, {
    weaving: cloneWeavingState(weaving),
    updatedAt,
  });
}

export async function deleteProject(id: string): Promise<void> {
  await db.projects.delete(id);
}

export async function duplicateProject(id: string): Promise<BraceletProject | undefined> {
  const original = await db.projects.get(id);
  if (!original) return undefined;
  const now = Date.now();
  const copy: BraceletProject = {
    ...cloneProject(original),
    id: createId('proj'),
    title: `${original.title} (Kopya)`,
    weaving: undefined,
    createdAt: now,
    updatedAt: now,
  };
  await db.projects.put(copy);
  return copy;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidHex(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
}

function isValidNormalKnot(value: unknown): value is NormalKnotType {
  return value === 'FK' || value === 'BK' || value === 'FBK' || value === 'BFK';
}

const MAX_IMPORT_JSON_CHARS = 5 * 1024 * 1024;
const MAX_PALETTE_COLORS = 64;
const MAX_ALPHA_COLS = 64;
const MAX_ALPHA_ROWS = 300;
const MAX_NORMAL_STRINGS = 48;
const MAX_NORMAL_ROWS = 300;

function validatePalette(raw: unknown): ColorSwatch[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_PALETTE_COLORS) {
    throw new Error('Proje paleti boş, geçersiz veya çok büyük.');
  }
  return raw.map((item, idx) => {
    if (!isRecord(item) || typeof item.id !== 'string' || !isValidHex(item.hex)) {
      throw new Error(`Geçersiz renk kartelası öğesi (#${idx + 1}).`);
    }
    const id = item.id.trim().slice(0, 64);
    const name =
      typeof item.name === 'string' && item.name.trim()
        ? item.name.trim().slice(0, 64)
        : `Renk ${idx + 1}`;
    const code =
      typeof item.code === 'string' && item.code.trim()
        ? item.code.trim().slice(0, 32)
        : undefined;
    const label =
      typeof item.label === 'string' && item.label.trim()
        ? item.label.trim().slice(0, 8)
        : undefined;
    return {
      id,
      hex: item.hex.toUpperCase(),
      name,
      code,
      label,
    };
  });
}

/**
 * Validate before the store generates the thumbnail and writes the project once.
 */
export function parseProjectJson(jsonText: string): BraceletProject {
  if (typeof jsonText !== 'string' || jsonText.length > MAX_IMPORT_JSON_CHARS) {
    throw new Error('JSON dosyası çok büyük (en fazla 5 MB desteklenir).');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('JSON dosyası okunamadı. Lütfen geçerli bir proje dosyası seçin.');
  }

  const candidate =
    isRecord(parsed) && isRecord(parsed.project) ? parsed.project : parsed;

  if (!isRecord(candidate)) {
    throw new Error('Geçersiz proje yapısı.');
  }

  const patternType = candidate.patternType;
  if (patternType !== 'alpha' && patternType !== 'normal') {
    throw new Error('Proje türü "alpha" veya "normal" olmalıdır.');
  }

  const palette = validatePalette(candidate.palette);
  const colorIds = new Set(palette.map((color) => color.id));
  if (colorIds.size !== palette.length || palette.some((color) => !color.id.trim())) {
    throw new Error('Palet renk kimlikleri benzersiz ve dolu olmalıdır.');
  }
  function checkColor(id: unknown): string {
    if (typeof id !== 'string' || !colorIds.has(id)) {
      throw new Error('Desende palete ait olmayan bir renk var.');
    }
    return id;
  }
  const now = Date.now();
  const title =
    typeof candidate.title === 'string' && candidate.title.trim()
      ? candidate.title.trim().slice(0, 120)
      : 'İçe Aktarılan Şablon';

  const rawRepeat = Number(candidate.repeatCount);
  const repeatCount =
    Number.isFinite(rawRepeat) && rawRepeat >= 1
      ? Math.max(1, Math.min(12, Math.round(rawRepeat)))
      : undefined;

  let sizing: BraceletProject['sizing'];
  if (isRecord(candidate.sizing)) {
    const rawWrist = Number(candidate.sizing.wristCm);
    const rawTie = Number(candidate.sizing.tieAllowanceCm);
    const rawTension = candidate.sizing.tension;
    const wristCm = Number.isFinite(rawWrist)
      ? Math.max(10, Math.min(26, Math.round(rawWrist * 2) / 2))
      : 16.5;
    const tieAllowanceCm = Number.isFinite(rawTie)
      ? Math.max(16, Math.min(50, Math.round(rawTie)))
      : 32;
    const tension =
      rawTension === 'tight' || rawTension === 'standard' || rawTension === 'loose'
        ? rawTension
        : 'standard';
    sizing = { wristCm, tieAllowanceCm, tension };
  }

  const weaving = sanitizeWeavingState(candidate.weaving);

  const project: BraceletProject = {
    id: createId('proj'),
    title,
    patternType,
    createdAt: now,
    updatedAt: now,
    palette,
    // Dış JSON içindeki thumbnailDataUrl güvenilir kabul edilmez; uygulama güvenle yeniden üretir.
    thumbnailDataUrl: undefined,
    ...(repeatCount !== undefined ? { repeatCount } : {}),
    ...(sizing ? { sizing } : {}),
    ...(weaving ? { weaving } : {}),
  };

  if (isRecord(candidate.alpha)) {
    const cols = Number(candidate.alpha.cols);
    const rows = Number(candidate.alpha.rows);
    const baseColorId =
      typeof candidate.alpha.baseColorId === 'string'
        ? candidate.alpha.baseColorId
        : palette[0].id;
    checkColor(baseColorId);
    const rawGrid = candidate.alpha.grid;
    if (
      !Number.isInteger(cols) ||
      !Number.isInteger(rows) ||
      cols < 1 ||
      cols > MAX_ALPHA_COLS ||
      rows < 1 ||
      rows > MAX_ALPHA_ROWS ||
      !Array.isArray(rawGrid) ||
      rawGrid.length !== rows
    ) {
      throw new Error('Alpha desen ızgarası geçersiz boyutlarda.');
    }
    const grid = rawGrid.map((row) => {
      if (!Array.isArray(row) || row.length !== cols) {
        throw new Error('Alpha desen satır uzunluğu sütun sayısıyla uyuşmuyor.');
      }
      return row.map(checkColor);
    });
    project.alpha = { cols, rows, baseColorId, grid };
  }

  if (isRecord(candidate.normal)) {
    const stringCount = Number(candidate.normal.stringCount);
    const rows = Number(candidate.normal.rows);
    const rawStrings = candidate.normal.initialStrings;
    const rawKnots = candidate.normal.knots;
    if (
      !Number.isInteger(stringCount) ||
      !Number.isInteger(rows) ||
      stringCount < 2 ||
      stringCount > MAX_NORMAL_STRINGS ||
      rows < 1 ||
      rows > MAX_NORMAL_ROWS ||
      !Array.isArray(rawStrings) ||
      rawStrings.length !== stringCount ||
      !Array.isArray(rawKnots) ||
      rawKnots.length !== rows
    ) {
      throw new Error('Normal desen ip veya düğüm yapısı geçersiz.');
    }
    const initialStrings = rawStrings.map(checkColor);
    const knots = rawKnots.map((row, r) => {
      const expected = r % 2 === 0 ? Math.floor(stringCount / 2) : Math.floor((stringCount - 1) / 2);
      if (!Array.isArray(row) || row.length !== expected) {
        throw new Error(`Normal desen ${r + 1}. satır düğüm sayısı geçersiz (${expected} bekleniyordu).`);
      }
      if (!row.every(isValidNormalKnot)) {
        throw new Error(`Normal desen ${r + 1}. satırda geçersiz düğüm türü var.`);
      }
      return row;
    });
    project.normal = { stringCount, rows, initialStrings, knots };
  }

  if (patternType === 'alpha' && !project.alpha) {
    throw new Error('Alpha projede "alpha" verisi bulunamadı.');
  }
  if (patternType === 'normal' && !project.normal) {
    throw new Error('Normal projede "normal" verisi bulunamadı.');
  }

  return project;
}

export function createTemplateId(): string {
  return createId('tpl');
}

export async function listCustomTemplates(): Promise<CustomSymmetryTemplate[]> {
  return db.customTemplates.orderBy('createdAt').reverse().toArray();
}

export async function saveCustomTemplate(
  template: CustomSymmetryTemplate,
): Promise<CustomSymmetryTemplate> {
  const copy: CustomSymmetryTemplate = {
    ...template,
    previewColors: [...template.previewColors],
    normal: template.normal
      ? {
          ...template.normal,
          stringSlots: [...template.normal.stringSlots],
          knots: template.normal.knots.map((row) => [...row]),
        }
      : undefined,
    alpha: template.alpha
      ? {
          ...template.alpha,
          gridSlots: template.alpha.gridSlots.map((row) => [...row]),
        }
      : undefined,
  };
  await db.customTemplates.put(copy);
  return copy;
}

export async function renameCustomTemplate(id: string, name: string): Promise<void> {
  const clean = name.trim().slice(0, 48);
  if (!clean) return;
  await db.customTemplates.update(id, { name: clean });
}

export async function deleteCustomTemplate(id: string): Promise<void> {
  await db.customTemplates.delete(id);
}
