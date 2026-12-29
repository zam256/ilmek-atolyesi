import { changeColors } from '../core/studioTools';
import { create } from 'zustand';
import { temporal } from 'zundo';
import type {
  AlphaDiagramStyle,
  AlphaPatternData,
  AlphaSymmetryMode,
  AlphaTool,
  ApplyCustomTemplateOptions,
  BraceletProject,
  BraceletSizingConfig,
  BraceletWeavingState,
  ColorSwatch,
  CustomSymmetryTemplate,
  NormalKnotType,
  NormalLoopClosureStrategy,
  NormalPatternData,
  NormalSymmetryMode,
  NormalTool,
  PatternType,
  SaveStatus,
  StudioTabId,
  ThemeMode,
  WeavingProgressEntry,
} from '../types/bracelet';
import {
  clearLegacyWeaveKeysForProject,
  cloneWeavingState,
} from '../core/weavingProgress';
import { clonePaletteSwatches, getPaletteById, getSwatchLetter } from '../data/palettes';
import { cloneProject, createStarterPresets } from '../data/presets';
import { generateAlphaSymmetryGrid } from '../core/alphaEngine';
import {
  applyCustomTemplateToProject,
  captureCustomTemplateFromProject,
} from '../core/customTemplates';
import { buildNormalLoopClosure } from '../core/normalBridge';
import { analyzeNormalLoop, generateSymmetryKnots } from '../core/normalEngine';
import {
  calculateFullLengthBraceletPlan,
  normalizeBraceletSizing,
} from '../core/wristSizing';
import {
  autoSolveNormalFromPixels,
  extractNormalTargetGrid,
  optimizeNormalLoopInPlace as runOptimizeNormalLoopInPlace,
  solveNormalKnotsForStrings,
} from '../core/normalSolver';
import {
  createTemplateId,
  deleteCustomTemplate as dbDeleteCustomTemplate,
  deleteProject as dbDeleteProject,
  duplicateProject as dbDuplicateProject,
  parseProjectJson,
  listCustomTemplates,
  listProjects,
  renameCustomTemplate as dbRenameCustomTemplate,
  saveCustomTemplate as dbSaveCustomTemplate,
  saveProject as dbSaveProject,
  seedIfEmpty,
  updateProjectWeaving as dbUpdateProjectWeaving,
} from './db';

const THEME_STORAGE_KEY = 'ilmek-atolyesi:theme';
const SEAMLESS_PREVIEW_STORAGE_KEY = 'ilmek-seamless-preview';
const HIDDEN_BUILTINS_STORAGE_KEY = 'ilmek-hidden-builtin-presets';
const LAST_PROJECT_STORAGE_KEY = 'ilmek-atolyesi:last-project-id';
const AUTOSAVE_DELAY_MS = 650;
const EMPTY_MISMATCHES: NormalPixelMismatch[] = [];

function readLastProjectId(): string | null {
  try {
    if (typeof window !== 'undefined') {
      const value = window.localStorage.getItem(LAST_PROJECT_STORAGE_KEY);
      return value && value.trim() ? value.trim() : null;
    }
  } catch {
    // Ignore storage errors.
  }
  return null;
}

function persistLastProjectId(id: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LAST_PROJECT_STORAGE_KEY, id);
    }
  } catch {
    // Ignore storage errors.
  }
}

function readHiddenBuiltins(): string[] {
  try {
    if (typeof window !== 'undefined') {
      const raw = window.localStorage.getItem(HIDDEN_BUILTINS_STORAGE_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((x): x is string => typeof x === 'string');
      }
    }
  } catch {
    // Ignore storage errors.
  }
  return [];
}

function persistHiddenBuiltins(keys: string[]): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(HIDDEN_BUILTINS_STORAGE_KEY, JSON.stringify(keys));
    }
  } catch {
    // Ignore storage errors.
  }
}

export function getProjectRepeatCount(project: BraceletProject): number {
  const raw = project.repeatCount ?? 2;
  if (!Number.isFinite(raw)) return 2;
  return Math.max(1, Math.min(12, Math.round(raw)));
}

export function getProjectSizing(project: BraceletProject): BraceletSizingConfig {
  return normalizeBraceletSizing(project.sizing);
}

function readInitialSeamlessPreview(): boolean {
  try {
    if (typeof window !== 'undefined') {
      return window.localStorage.getItem(SEAMLESS_PREVIEW_STORAGE_KEY) === '1';
    }
  } catch {
    // Ignore storage access errors.
  }
  return false;
}

function persistSeamlessPreview(enabled: boolean): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SEAMLESS_PREVIEW_STORAGE_KEY, enabled ? '1' : '0');
    }
  } catch {
    // Ignore storage access errors.
  }
}

type ThumbnailGenerator = (project: BraceletProject, size?: number) => string;

let registeredThumbnailGenerator: ThumbnailGenerator | null = null;
let autoSaveTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Allows App.tsx (Stage 3) to register canvas thumbnail generation without creating
 * a static dependency from the store to Stage 2 renderer files.
 */
export function registerThumbnailGenerator(generator: ThumbnailGenerator | null): void {
  registeredThumbnailGenerator = generator;
}

function createProjectId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `proj-${crypto.randomUUID()}`;
  }
  return `proj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function createSwatchId(prefix = 'sw'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function readInitialTheme(): ThemeMode {
  try {
    const stored = typeof window !== 'undefined' ? window.localStorage.getItem(THEME_STORAGE_KEY) : null;
    if (stored === 'light' || stored === 'dark') {
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-theme', stored);
      }
      return stored;
    }
  } catch {
    // Ignore storage access errors in restricted environments.
  }
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
  return 'dark';
}

function persistTheme(theme: ThemeMode): void {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
  }
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    }
  } catch {
    // Ignore storage access errors.
  }
}

function mirrorKnotType(knot: NormalKnotType): NormalKnotType {
  switch (knot) {
    case 'FK':
      return 'BK';
    case 'BK':
      return 'FK';
    case 'FBK':
      return 'BFK';
    case 'BFK':
      return 'FBK';
  }
}

function nextNormalKnotType(current: NormalKnotType): NormalKnotType {
  switch (current) {
    case 'FK':
      return 'BK';
    case 'BK':
      return 'FBK';
    case 'FBK':
      return 'BFK';
    case 'BFK':
      return 'FK';
  }
}

function expectedKnotCount(stringCount: number, rowIndex: number): number {
  return rowIndex % 2 === 0 ? Math.floor(stringCount / 2) : Math.floor((stringCount - 1) / 2);
}

function buildDefaultAlpha(palette: ColorSwatch[], cols = 14, rows = 18): AlphaPatternData {
  const baseColorId = palette[0]?.id ?? 'fallback-a';
  const grid = Array.from({ length: rows }, () => Array.from({ length: cols }, () => baseColorId));
  return { cols, rows, baseColorId, grid };
}

function buildDefaultNormal(palette: ColorSwatch[], stringCount = 12, rows = 12): NormalPatternData {
  const safeCount = Math.max(4, Math.min(24, stringCount));
  const safeRows = Math.max(4, Math.min(60, rows));
  const half = Math.ceil(safeCount / 2);
  const initialStrings: string[] = [];
  for (let i = 0; i < safeCount; i++) {
    const mirrorIdx = i < half ? i : safeCount - 1 - i;
    initialStrings.push(palette[mirrorIdx % palette.length]?.id ?? palette[0].id);
  }
  const knots = generateSymmetryKnots(safeCount, safeRows, 'chevron');
  return { stringCount: safeCount, rows: safeRows, initialStrings, knots };
}

function floodFillAlphaGrid(
  grid: string[][],
  startRow: number,
  startCol: number,
  replacementColorId: string,
): string[][] {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  if (startRow < 0 || startRow >= rows || startCol < 0 || startCol >= cols) {
    return grid;
  }
  const target = grid[startRow][startCol];
  if (target === replacementColorId) return grid;

  const next = grid.map((row) => [...row]);
  const stack: Array<[number, number]> = [[startRow, startCol]];
  while (stack.length > 0) {
    const [r, c] = stack.pop()!;
    if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
    if (next[r][c] !== target) continue;
    next[r][c] = replacementColorId;
    stack.push([r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]);
  }
  return next;
}

function relabelPalette(palette: ColorSwatch[]): ColorSwatch[] {
  return palette.map((swatch, idx) => ({
    ...swatch,
    label: getSwatchLetter(idx),
  }));
}

function makeInitialProject(): BraceletProject {
  const starters = createStarterPresets();
  return cloneProject(starters[0]);
}

function pickInitialColorId(project: BraceletProject): string {
  if (project.patternType === 'alpha' && project.palette.length > 1) {
    const nonBase = project.palette.find((s) => s.id !== project.alpha?.baseColorId);
    if (nonBase) return nonBase.id;
  }
  return project.palette[0]?.id ?? '';
}

function buildThumbnailSafe(project: BraceletProject): string | undefined {
  if (!registeredThumbnailGenerator) return project.thumbnailDataUrl;
  try {
    return registeredThumbnailGenerator(project, 180);
  } catch {
    return project.thumbnailDataUrl;
  }
}

export type NormalEditorStyle = 'pixels' | 'knots';
export type NormalPixelTool = 'pen' | 'eyedropper' | 'pan';

export interface NormalPixelMismatch {
  row: number;
  idx: number;
  expected: string;
  actual: string;
}

interface NormalTargetDraft {
  projectId: string;
  stringCount: number;
  rows: number;
  grid: string[][];
}

function isDraftCompatible(
  draft: NormalTargetDraft | null,
  project: BraceletProject,
): draft is NormalTargetDraft {
  if (!draft || !project.normal) return false;
  if (
    draft.projectId !== project.id ||
    draft.stringCount !== project.normal.stringCount ||
    draft.rows !== project.normal.rows
  ) {
    return false;
  }
  return draft.grid.length === project.normal.rows;
}

export interface ProjectStoreState {
  // Undoable domain state (ONLY `project` is tracked by zundo temporal middleware)
  project: BraceletProject;

  // Ephemeral / UI state (excluded from undo/redo history)
  projectsList: BraceletProject[];
  customTemplates: CustomSymmetryTemplate[];
  hiddenBuiltinTemplates: string[];
  isInitialized: boolean;
  isDirty: boolean;
  saveStatus: SaveStatus;
  theme: ThemeMode;
  activeTab: StudioTabId;
  alphaTool: AlphaTool;
  normalTool: NormalTool;
  normalEditorStyle: NormalEditorStyle;
  normalPixelTool: NormalPixelTool;
  normalTargetDraft: NormalTargetDraft | null;
  normalMismatches: NormalPixelMismatch[];
  activeColorId: string;
  mirrorH: boolean;
  mirrorV: boolean;
  showArrows: boolean;
  showGrid: boolean;
  realisticView: boolean;
  previewFullLength: boolean;
  alphaDiagramStyle: AlphaDiagramStyle;
  showLivePreview: boolean;
  seamlessPreview: boolean;
  preferSeamlessSolve: boolean;
  hoveredStringIdx: number | null;
  errorMessage: string | null;

  // Initialization & project lifecycle
  initialize: () => Promise<void>;
  refreshProjectsList: () => Promise<void>;
  loadProject: (id: string) => Promise<boolean>;
  openProject: (id: string, targetTab?: StudioTabId) => Promise<boolean>;
  recordWeavingProgress: (
    sessionKey: string,
    entry: Omit<WeavingProgressEntry, 'updatedAt'>,
  ) => Promise<boolean>;
  createNewProject: (
    patternType: PatternType,
    title?: string,
    design?: Pick<BraceletProject, 'alpha' | 'normal' | 'palette'>,
  ) => Promise<BraceletProject>;
  duplicateProjectById: (id: string) => Promise<BraceletProject | undefined>;
  deleteProjectById: (id: string) => Promise<void>;
  importProjectFromJson: (jsonText: string) => Promise<BraceletProject>;
  saveNow: () => Promise<void>;

  // Project metadata & mode
  setProjectTitle: (title: string) => void;
  setPatternType: (patternType: PatternType) => void;
  setRepeatCount: (count: number) => void;
  setProjectSizing: (patch: Partial<BraceletSizingConfig>) => void;
  createFullLengthProject: () => Promise<BraceletProject | null>;

  // Alpha editing actions
  paintAlphaCell: (row: number, col: number, colorId?: string) => void;
  floodFillAlphaCell: (row: number, col: number, colorId?: string) => void;
  resizeAlpha: (cols: number, rows: number) => void;
  setAlphaBaseColor: (colorId: string) => void;
  padAlphaToEvenRows: () => void;
  applyAlphaSymmetry: (mode: AlphaSymmetryMode) => void;

  // Custom & built-in symmetry template management
  saveCurrentAsCustomTemplate: (name: string) => Promise<CustomSymmetryTemplate | null>;
  applyCustomTemplate: (id: string, options?: ApplyCustomTemplateOptions) => void;
  renameCustomTemplateById: (id: string, name: string) => Promise<void>;
  deleteCustomTemplateById: (id: string) => Promise<void>;
  hideBuiltinTemplate: (key: string) => void;
  restoreBuiltinTemplates: (patternType?: PatternType) => void;

  // Normal editing actions
  setNormalKnot: (row: number, idx: number, knotType?: NormalKnotType) => void;
  cycleNormalKnot: (row: number, idx: number) => void;
  paintNormalPixel: (
    row: number,
    idx: number,
    colorId?: string,
    autoOptimizeStrings?: boolean,
  ) => void;
  autoSolveNormalPixels: () => void;
  setNormalStringColor: (stringIndex: number, colorId: string) => void;
  reorderNormalStrings: (fromIndex: number, toIndex: number) => void;
  resizeNormal: (stringCount: number, rows: number) => void;
  applyNormalSymmetry: (mode: NormalSymmetryMode) => void;
  optimizeNormalLoopInPlace: () => {
    improved: boolean;
    isSeamless: boolean;
    matchedBefore: number;
    matchedAfter: number;
  };
  closeNormalLoop: (strategy: NormalLoopClosureStrategy) => {
    addedRows: number;
    isSeamless: boolean;
  };

  // Shared pattern utilities
  clearCurrentPattern: () => void;

  // Palette actions
  addSwatch: (swatch: Omit<ColorSwatch, 'id'> & { id?: string }) => ColorSwatch;
  replaceColors: (from:string,to:string,swap:boolean)=>void;
  updateSwatch: (id: string, patch: Partial<Omit<ColorSwatch, 'id'>>) => void;
  removeSwatch: (id: string) => void;
  applyPresetPalette: (paletteId: string) => void;

  // UI state setters
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setActiveTab: (tab: StudioTabId) => void;
  setAlphaTool: (tool: AlphaTool) => void;
  setNormalTool: (tool: NormalTool) => void;
  setNormalEditorStyle: (style: NormalEditorStyle) => void;
  toggleNormalEditorStyle: () => void;
  setNormalPixelTool: (tool: NormalPixelTool) => void;
  setActiveColorId: (colorId: string) => void;
  setMirrorH: (enabled: boolean) => void;
  setMirrorV: (enabled: boolean) => void;
  setShowArrows: (enabled: boolean) => void;
  setShowGrid: (enabled: boolean) => void;
  setRealisticView: (enabled: boolean) => void;
  setPreviewFullLength: (enabled: boolean) => void;
  setAlphaDiagramStyle: (style: AlphaDiagramStyle) => void;
  toggleAlphaDiagramStyle: () => void;
  setShowLivePreview: (show: boolean) => void;
  toggleShowLivePreview: () => void;
  setSeamlessPreview: (enabled: boolean) => void;
  toggleSeamlessPreview: () => void;
  setPreferSeamlessSolve: (enabled: boolean) => void;
  setHoveredStringIdx: (index: number | null) => void;
  clearError: () => void;
}

const initialProject = makeInitialProject();

// A different project starts with its own drawing and preview state.
const editorDefaults = {
  alphaTool: 'pen',
  normalTool: 'rotate',
  normalEditorStyle: 'pixels',
  normalPixelTool: 'pen',
  mirrorH: false,
  mirrorV: false,
  previewFullLength: false,
  hoveredStringIdx: null,
} as const;

export const useProjectStore = create<ProjectStoreState>()(
  temporal(
    (set, get) => {
      const flushChanges = async () => {
        while (get().isDirty) {
          await get().saveNow();
          if (get().saveStatus === 'error') {
            throw new Error(get().errorMessage || 'Proje kaydedilemedi.');
          }
        }
      };

      const updateProject = (
        updater: (draft: BraceletProject) => BraceletProject,
        extra?: Partial<
          Pick<ProjectStoreState, 'normalTargetDraft' | 'normalMismatches' | 'activeColorId'>
        >,
      ) => {
        const current = get().project;
        const nextBase = updater(cloneProject(current));
        const nextProject: BraceletProject = {
          ...nextBase,
          updatedAt: Date.now(),
        };
        set({
          project: nextProject,
          ...(extra ?? {}),
        });
      };

      const clearDraftPatch = () => {
        const st = get();
        if (st.normalTargetDraft === null && st.normalMismatches.length === 0) {
          return undefined;
        }
        return {
          normalTargetDraft: null,
          normalMismatches: EMPTY_MISMATCHES,
        };
      };

      const clearUndoHistory = () => {
        useProjectStore.temporal.getState().clear();
      };

      return {
        project: initialProject,
        projectsList: [],
        customTemplates: [],
        hiddenBuiltinTemplates: readHiddenBuiltins(),
        isInitialized: false,
        isDirty: false,
        saveStatus: 'saved',
        theme: readInitialTheme(),
        activeTab: 'home',
        ...editorDefaults,
        normalTargetDraft: null,
        normalMismatches: EMPTY_MISMATCHES,
        activeColorId: pickInitialColorId(initialProject),
        showArrows: true,
        showGrid: true,
        realisticView: false,
        alphaDiagramStyle: 'pixels',
        showLivePreview: true,
        seamlessPreview: readInitialSeamlessPreview(),
        preferSeamlessSolve: true,
        errorMessage: null,

        initialize: async () => {
          if (get().isInitialized) return;
          try {
            const [projects, customTemplates] = await Promise.all([
              seedIfEmpty(),
              listCustomTemplates().catch(() => [] as CustomSymmetryTemplate[]),
            ]);
            const lastId = readLastProjectId();
            const active =
              (lastId ? projects.find((p) => p.id === lastId) : undefined) ??
              projects[0] ??
              makeInitialProject();
            persistLastProjectId(active.id);
            set({
              projectsList: projects,
              customTemplates,
              project: cloneProject(active),
              ...editorDefaults,
              previewFullLength: Boolean(active.weaving?.lastFullLength),
              activeColorId: pickInitialColorId(active),
              isInitialized: true,
              isDirty: false,
              saveStatus: 'saved',
              errorMessage: null,
            });
            clearUndoHistory();
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Veritabanı başlatılamadı.';
            set({
              isInitialized: true,
              saveStatus: 'error',
              errorMessage: message,
            });
          }
        },

        refreshProjectsList: async () => {
          try {
            const projects = await listProjects();
            set({ projectsList: projects });
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Projeler listelenemedi.';
            set({ errorMessage: message });
          }
        },

        loadProject: async (id) => {
          try {
            await flushChanges();
            const projects = await listProjects();
            const found = projects.find((p) => p.id === id);
            if (!found) {
              set({ errorMessage: 'Seçilen proje bulunamadı.' });
              return false;
            }
            const cloned = cloneProject(found);
            persistLastProjectId(cloned.id);
            set({
              project: cloned,
              projectsList: projects,
              ...editorDefaults,
              previewFullLength: Boolean(cloned.weaving?.lastFullLength),
              activeColorId: pickInitialColorId(cloned),
              normalTargetDraft: null,
              normalMismatches: EMPTY_MISMATCHES,
              isDirty: false,
              saveStatus: 'saved',
              errorMessage: null,
            });
            clearUndoHistory();
            return true;
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Proje yüklenemedi.';
            set({ errorMessage: message });
            return false;
          }
        },

        openProject: async (id, targetTab) => {
          const currentId = get().project.id;
          const ok = currentId === id ? true : await get().loadProject(id);
          if (!ok) return false;
          if (currentId === id) {
            persistLastProjectId(id);
          }
          if (targetTab) {
            set({ activeTab: targetTab });
          }
          return true;
        },

        recordWeavingProgress: async (sessionKey, entry) => {
          const now = Date.now();
          const current = get().project;
          const baseWeaving = cloneWeavingState(current.weaving) ?? { sessions: {} };
          const nextWeaving: BraceletWeavingState = {
            sessions: {
              ...baseWeaving.sessions,
              [sessionKey]: {
                ...entry,
                updatedAt: now,
              },
            },
            lastModeKey: sessionKey,
            lastFullLength: entry.fullLength,
          };

          const wasDirty = get().isDirty;
          const updatedProject: BraceletProject = {
            ...current,
            weaving: nextWeaving,
            updatedAt: now,
          };
          const nextList = get()
            .projectsList.map((p) =>
              p.id === current.id ? { ...p, weaving: cloneWeavingState(nextWeaving), updatedAt: now } : p,
            )
            .sort((a, b) => b.updatedAt - a.updatedAt);

          persistLastProjectId(current.id);

          const temporal = useProjectStore.temporal.getState();
          temporal.pause();
          try {
            set({
              project: updatedProject,
              projectsList: nextList,
            });
          } finally {
            temporal.resume();
          }

          try {
            if (wasDirty) {
              await get().saveNow();
              return get().saveStatus !== 'error';
            }
            await dbUpdateProjectWeaving(current.id, nextWeaving, now);
            return true;
          } catch {
            return false;
          }
        },

        createNewProject: async (patternType, title, design) => {
          await flushChanges();
          const presetPalette = getPaletteById('kehribar-petrol');
          const palette = design?.palette ?? (presetPalette
            ? clonePaletteSwatches(presetPalette)
            : relabelPalette(cloneProject(get().project).palette));
          const now = Date.now();
          const newProj: BraceletProject = {
            id: createProjectId(),
            title:
              title?.trim() ||
              (patternType === 'alpha' ? 'Yeni Alpha Şablon' : 'Yeni Normal Şablon'),
            patternType,
            createdAt: now,
            updatedAt: now,
            palette,
            alpha: patternType === 'alpha' ? design?.alpha ?? buildDefaultAlpha(palette) : undefined,
            repeatCount: design ? 1 : undefined,
            normal: patternType === 'normal' ? design?.normal ?? buildDefaultNormal(palette) : undefined,
          };
          newProj.thumbnailDataUrl = buildThumbnailSafe(newProj);
          const saved = await dbSaveProject(newProj);
          const list = await listProjects();
          persistLastProjectId(saved.id);
          set({
            project: cloneProject(saved),
            projectsList: list,
            ...editorDefaults,
            activeColorId: pickInitialColorId(saved),
            normalTargetDraft: null,
            normalMismatches: [],
            isDirty: false,
            saveStatus: 'saved',
            activeTab: 'studio',
            errorMessage: null,
          });
          clearUndoHistory();
          return saved;
        },

        duplicateProjectById: async (id) => {
          if (id === get().project.id) await flushChanges();
          const copy = await dbDuplicateProject(id);
          if (!copy) return undefined;
          const list = await listProjects();
          set({ projectsList: list });
          return copy;
        },

        deleteProjectById: async (id) => {
          if (id === get().project.id) await flushChanges();
          clearLegacyWeaveKeysForProject(id);
          await dbDeleteProject(id);
          const list = await listProjects();
          const currentId = get().project.id;
          if (currentId === id) {
            if (list.length > 0) {
              const next = cloneProject(list[0]);
              persistLastProjectId(next.id);
              set({
                project: next,
                projectsList: list,
                ...editorDefaults,
                previewFullLength: Boolean(next.weaving?.lastFullLength),
                activeColorId: pickInitialColorId(next),
                normalTargetDraft: null,
                normalMismatches: [],
                isDirty: false,
                saveStatus: 'saved',
              });
              clearUndoHistory();
            } else {
              const seeded = await seedIfEmpty();
              const next = cloneProject(seeded[0]);
              persistLastProjectId(next.id);
              set({
                project: next,
                projectsList: seeded,
                ...editorDefaults,
                previewFullLength: Boolean(next.weaving?.lastFullLength),
                activeColorId: pickInitialColorId(next),
                normalTargetDraft: null,
                normalMismatches: [],
                isDirty: false,
                saveStatus: 'saved',
              });
              clearUndoHistory();
            }
          } else {
            set({ projectsList: list });
          }
        },

        importProjectFromJson: async (jsonText) => {
          await flushChanges();
          const imported = parseProjectJson(jsonText);
          imported.thumbnailDataUrl = buildThumbnailSafe(imported);
          const saved = await dbSaveProject(imported);
          const list = await listProjects();
          persistLastProjectId(saved.id);
          set({
            project: cloneProject(saved),
            projectsList: list,
            ...editorDefaults,
            previewFullLength: Boolean(saved.weaving?.lastFullLength),
            activeColorId: pickInitialColorId(saved),
            normalTargetDraft: null,
            normalMismatches: [],
            isDirty: false,
            saveStatus: 'saved',
            errorMessage: null,
          });
          clearUndoHistory();
          return saved;
        },


        saveNow: async () => {
          if (autoSaveTimer) {
            clearTimeout(autoSaveTimer);
            autoSaveTimer = null;
          }
          set({ saveStatus: 'saving' });
          try {
            const current = get().project;
            const withThumb: BraceletProject = {
              ...cloneProject(current),
              thumbnailDataUrl: buildThumbnailSafe(current),
            };
            const saved = await dbSaveProject(withThumb);
            const list = await listProjects();
            // Keep active project synced with thumbnail without pushing an undo snapshot.
            const latestProject = get().project;
            if (latestProject.id === saved.id) {
              set({
                projectsList: list,
                isDirty: latestProject !== current,
                saveStatus: latestProject !== current ? 'saving' : 'saved',
                errorMessage: null,
              });
            } else {
              set({ projectsList: list });
            }
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Otomatik kayıt başarısız.';
            set({ saveStatus: 'error', errorMessage: message });
          }
        },

        setProjectTitle: (title) => {
          const trimmed = title.slice(0, 80);
          updateProject((draft) => ({ ...draft, title: trimmed }));
        },

        setRepeatCount: (count) => {
          if (get().previewFullLength) set({ previewFullLength: false });
          const safe = Math.max(1, Math.min(12, Math.round(Number.isFinite(count) ? count : 1)));
          if (getProjectRepeatCount(get().project) === safe && get().project.repeatCount === safe) {
            return;
          }
          updateProject((draft) => ({ ...draft, repeatCount: safe }));
        },

        setProjectSizing: (patch) => {
          updateProject((draft) => ({
            ...draft,
            sizing: normalizeBraceletSizing({
              ...draft.sizing,
              ...patch,
            }),
          }));
        },

        createFullLengthProject: async () => {
          await flushChanges();
          const current = get().project;
          const sizing = getProjectSizing(current);
          const plan = calculateFullLengthBraceletPlan(current, sizing);
          const now = Date.now();
          const fullCopy: BraceletProject = {
            ...cloneProject(plan.fullProject),
            id: createProjectId(),
            title: `${current.title.trim() || 'Şablon'} (${plan.wristCm} cm Tam Boy)`.slice(0, 80),
            createdAt: now,
            updatedAt: now,
            repeatCount: 1,
            sizing: {
              wristCm: plan.wristCm,
              tieAllowanceCm: plan.tieAllowanceCm,
              tension: plan.tension,
            },
          };
          fullCopy.thumbnailDataUrl = buildThumbnailSafe(fullCopy);
          const saved = await dbSaveProject(fullCopy);
          const list = await listProjects();
          persistLastProjectId(saved.id);
          set({
            project: cloneProject(saved),
            projectsList: list,
            ...editorDefaults,
            activeColorId: pickInitialColorId(saved),
            normalTargetDraft: null,
            normalMismatches: EMPTY_MISMATCHES,
            isDirty: false,
            saveStatus: 'saved',
            errorMessage: null,
          });
          clearUndoHistory();
          return saved;
        },

        setPatternType: (patternType) => {
          const current = get().project;
          if (current.patternType === patternType) return;
          updateProject((draft) => {
            const next: BraceletProject = {
              ...draft,
              patternType,
            };
            if (patternType === 'alpha' && !next.alpha) {
              next.alpha = buildDefaultAlpha(next.palette);
            }
            if (patternType === 'normal' && !next.normal) {
              next.normal = buildDefaultNormal(next.palette);
            }
            return next;
          });
        },

        paintAlphaCell: (row, col, colorId) => {
          const { project, activeColorId, alphaTool, mirrorH, mirrorV } = get();
          if (!project.alpha) return;
          const { rows, cols, baseColorId, grid } = project.alpha;
          if (row < 0 || row >= rows || col < 0 || col >= cols) return;

          const chosenColor =
            colorId ?? (alphaTool === 'eraser' ? baseColorId : activeColorId || baseColorId);

          const targets: Array<[number, number]> = [[row, col]];
          if (mirrorH) targets.push([row, cols - 1 - col]);
          if (mirrorV) targets.push([rows - 1 - row, col]);
          if (mirrorH && mirrorV) targets.push([rows - 1 - row, cols - 1 - col]);

          const hasChange = targets.some(([r, c]) => grid[r]?.[c] !== chosenColor);
          if (!hasChange) return;

          updateProject((draft) => {
            if (!draft.alpha) return draft;
            for (const [r, c] of targets) {
              if (r >= 0 && r < draft.alpha.rows && c >= 0 && c < draft.alpha.cols) {
                draft.alpha.grid[r][c] = chosenColor;
              }
            }
            return draft;
          });
        },

        floodFillAlphaCell: (row, col, colorId) => {
          const { project, activeColorId } = get();
          if (!project.alpha) return;
          const replacement = colorId ?? activeColorId;
          const nextGrid = floodFillAlphaGrid(project.alpha.grid, row, col, replacement);
          if (nextGrid === project.alpha.grid) return;

          updateProject((draft) => {
            if (!draft.alpha) return draft;
            draft.alpha.grid = nextGrid;
            return draft;
          });
        },

        resizeAlpha: (cols, rows) => {
          const safeCols = Math.max(4, Math.min(48, Math.round(cols)));
          // Full-length copies can already exceed the normal editor's 120-row limit.
          const maxRows = Math.max(120, get().project.alpha?.rows ?? 0);
          const safeRows = Math.max(4, Math.min(maxRows, Math.round(rows)));
          updateProject((draft) => {
            const current = draft.alpha ?? buildDefaultAlpha(draft.palette, safeCols, safeRows);
            const nextGrid = Array.from({ length: safeRows }, (_, r) =>
              Array.from({ length: safeCols }, (_, c) =>
                current.grid[r]?.[c] ?? current.baseColorId,
              ),
            );
            draft.alpha = {
              cols: safeCols,
              rows: safeRows,
              baseColorId: current.baseColorId,
              grid: nextGrid,
            };
            return draft;
          });
        },

        setAlphaBaseColor: (colorId) => {
          updateProject((draft) => {
            if (!draft.alpha) return draft;
            const prevBase = draft.alpha.baseColorId;
            if (prevBase === colorId) return draft;
            draft.alpha.baseColorId = colorId;
            draft.alpha.grid = draft.alpha.grid.map((row) =>
              row.map((cell) => (cell === prevBase ? colorId : cell)),
            );
            return draft;
          });
        },

        padAlphaToEvenRows: () => {
          const alpha = get().project.alpha;
          if (!alpha || alpha.rows % 2 === 0) return;
          get().resizeAlpha(alpha.cols, alpha.rows + 1);
        },

        applyAlphaSymmetry: (mode) => {
          const { project, activeColorId } = get();
          if (!project.alpha) return;
          const baseId = project.alpha.baseColorId;
          const nonBase = project.palette.filter((sw) => sw.id !== baseId);
          const primaryId =
            activeColorId && activeColorId !== baseId
              ? activeColorId
              : nonBase[0]?.id ?? baseId;
          const secondaryId =
            nonBase.find((sw) => sw.id !== primaryId)?.id ?? undefined;
          const nextGrid = generateAlphaSymmetryGrid(
            project.alpha.cols,
            project.alpha.rows,
            mode,
            baseId,
            primaryId,
            secondaryId,
          );
          updateProject((draft) => {
            if (!draft.alpha) return draft;
            draft.alpha.grid = nextGrid;
            return draft;
          });
        },

        saveCurrentAsCustomTemplate: async (name) => {
          const captured = captureCustomTemplateFromProject(
            get().project,
            name,
            createTemplateId(),
          );
          if (!captured) return null;
          const saved = await dbSaveCustomTemplate(captured);
          set((state) => ({
            customTemplates: [saved, ...state.customTemplates.filter((t) => t.id !== saved.id)],
          }));
          return saved;
        },

        applyCustomTemplate: (id, options) => {
          const { project, customTemplates, activeColorId } = get();
          const tpl = customTemplates.find((t) => t.id === id);
          if (!tpl || tpl.patternType !== project.patternType) return;
          const nextProject = applyCustomTemplateToProject(project, tpl, activeColorId, options);
          const extra =
            project.patternType === 'normal'
              ? {
                  ...(clearDraftPatch() ?? {}),
                  activeColorId: nextProject.palette.some((s) => s.id === activeColorId)
                    ? activeColorId
                    : nextProject.palette[0]?.id ?? activeColorId,
                }
              : {
                  activeColorId: nextProject.palette.some((s) => s.id === activeColorId)
                    ? activeColorId
                    : nextProject.palette[0]?.id ?? activeColorId,
                };
          updateProject(() => nextProject, extra);
        },

        renameCustomTemplateById: async (id, name) => {
          const clean = name.trim().slice(0, 48);
          if (!clean) return;
          await dbRenameCustomTemplate(id, clean);
          set((state) => ({
            customTemplates: state.customTemplates.map((t) =>
              t.id === id ? { ...t, name: clean } : t,
            ),
          }));
        },

        deleteCustomTemplateById: async (id) => {
          await dbDeleteCustomTemplate(id);
          set((state) => ({
            customTemplates: state.customTemplates.filter((t) => t.id !== id),
          }));
        },

        hideBuiltinTemplate: (key) => {
          const current = get().hiddenBuiltinTemplates;
          if (current.includes(key)) return;
          const next = [...current, key];
          persistHiddenBuiltins(next);
          set({ hiddenBuiltinTemplates: next });
        },

        restoreBuiltinTemplates: (patternType) => {
          const current = get().hiddenBuiltinTemplates;
          const next = patternType
            ? current.filter((k) => !k.startsWith(`${patternType}:`))
            : [];
          persistHiddenBuiltins(next);
          set({ hiddenBuiltinTemplates: next });
        },

        setNormalKnot: (row, idx, knotType) => {
          const { project, normalTool, mirrorH, mirrorV } = get();
          if (!project.normal) return;
          const { stringCount, rows, knots } = project.normal;
          if (row < 0 || row >= rows) return;
          const rowLen = expectedKnotCount(stringCount, row);
          if (idx < 0 || idx >= rowLen) return;

          const currentVal = knots[row][idx];
          const chosenVal: NormalKnotType =
            knotType ??
            (normalTool === 'rotate' || normalTool === 'pan'
              ? nextNormalKnotType(currentVal)
              : normalTool);

          const updates: Array<{ r: number; i: number; val: NormalKnotType }> = [
            { r: row, i: idx, val: chosenVal },
          ];
          if (mirrorH) {
            const mIdx = rowLen - 1 - idx;
            if (mIdx !== idx) updates.push({ r: row, i: mIdx, val: mirrorKnotType(chosenVal) });
          }
          if (mirrorV) {
            const mRow = rows - 1 - row;
            const mRowLen = expectedKnotCount(stringCount, mRow);
            if (idx < mRowLen) {
              updates.push({ r: mRow, i: idx, val: chosenVal });
            }
            if (mirrorH) {
              const mIdx = mRowLen - 1 - idx;
              if (mIdx !== idx && mIdx >= 0 && mIdx < mRowLen) {
                updates.push({ r: mRow, i: mIdx, val: mirrorKnotType(chosenVal) });
              }
            }
          }

          const hasChange = updates.some((u) => knots[u.r]?.[u.i] !== u.val);
          if (!hasChange) return;

          updateProject(
            (draft) => {
              if (!draft.normal) return draft;
              for (const u of updates) {
                if (draft.normal.knots[u.r] && u.i >= 0 && u.i < draft.normal.knots[u.r].length) {
                  draft.normal.knots[u.r][u.i] = u.val;
                }
              }
              return draft;
            },
            clearDraftPatch(),
          );
        },

        cycleNormalKnot: (row, idx) => {
          const { project } = get();
          if (!project.normal) return;
          const current = project.normal.knots[row]?.[idx];
          if (!current) return;
          get().setNormalKnot(row, idx, nextNormalKnotType(current));
        },

        paintNormalPixel: (row, idx, colorId, autoOptimizeStrings = false) => {
          const { project, activeColorId, mirrorH, mirrorV, normalTargetDraft } = get();
          if (!project.normal) return;
          const { stringCount, rows, initialStrings } = project.normal;
          if (row < 0 || row >= rows) return;
          const rowLen = expectedKnotCount(stringCount, row);
          if (idx < 0 || idx >= rowLen) return;

          const chosenColor = colorId ?? (activeColorId || project.palette[0]?.id);
          if (!chosenColor) return;

          const baseGrid = isDraftCompatible(normalTargetDraft, project)
            ? normalTargetDraft.grid.map((r) => [...r])
            : extractNormalTargetGrid(project.normal, project.palette);

          const targets: Array<[number, number]> = [[row, idx]];
          if (mirrorH) {
            const mIdx = rowLen - 1 - idx;
            targets.push([row, mIdx]);
          }
          if (mirrorV) {
            const mRow = rows - 1 - row;
            const mRowLen = expectedKnotCount(stringCount, mRow);
            if (idx < mRowLen) {
              targets.push([mRow, idx]);
            }
            if (mirrorH) {
              const mIdx = mRowLen - 1 - idx;
              if (mIdx >= 0 && mIdx < mRowLen) {
                targets.push([mRow, mIdx]);
              }
            }
          }

          let changed = false;
          for (const [r, i] of targets) {
            if (baseGrid[r] && i >= 0 && i < baseGrid[r].length && baseGrid[r][i] !== chosenColor) {
              baseGrid[r][i] = chosenColor;
              changed = true;
            }
          }
          if (!changed && !autoOptimizeStrings) return;

          if (autoOptimizeStrings) {
            const solved = autoSolveNormalFromPixels(
              baseGrid,
              stringCount,
              project.palette.map((s) => s.id),
              initialStrings,
              { preferSeamlessLoop: get().preferSeamlessSolve },
            );
            updateProject(
              (draft) => {
                if (!draft.normal) return draft;
                draft.normal.initialStrings = solved.initialStrings;
                draft.normal.knots = solved.knots;
                return draft;
              },
              {
                normalTargetDraft: {
                  projectId: project.id,
                  stringCount,
                  rows,
                  grid: baseGrid,
                },
                normalMismatches: solved.mismatches,
              },
            );
          } else {
            const solved = solveNormalKnotsForStrings(initialStrings, baseGrid, stringCount, {
              preferSeamlessLoop: get().preferSeamlessSolve,
            });
            updateProject(
              (draft) => {
                if (!draft.normal) return draft;
                draft.normal.knots = solved.knots;
                return draft;
              },
              {
                normalTargetDraft: {
                  projectId: project.id,
                  stringCount,
                  rows,
                  grid: baseGrid,
                },
                normalMismatches: solved.mismatches,
              },
            );
          }
        },

        autoSolveNormalPixels: () => {
          const { project, normalTargetDraft } = get();
          if (!project.normal) return;
          const { stringCount, rows, initialStrings } = project.normal;
          const targetGrid = isDraftCompatible(normalTargetDraft, project)
            ? normalTargetDraft.grid.map((r) => [...r])
            : extractNormalTargetGrid(project.normal, project.palette);

          const solved = autoSolveNormalFromPixels(
            targetGrid,
            stringCount,
            project.palette.map((s) => s.id),
            initialStrings,
            { preferSeamlessLoop: get().preferSeamlessSolve },
          );

          updateProject(
            (draft) => {
              if (!draft.normal) return draft;
              draft.normal.initialStrings = solved.initialStrings;
              draft.normal.knots = solved.knots;
              return draft;
            },
            {
              normalTargetDraft: {
                projectId: project.id,
                stringCount,
                rows,
                grid: targetGrid,
              },
              normalMismatches: solved.mismatches,
            },
          );
        },

        setNormalStringColor: (stringIndex, colorId) => {
          const { project, normalTargetDraft } = get();
          const hasDraft = isDraftCompatible(normalTargetDraft, project);
          const nextBase = cloneProject(project);
          if (!nextBase.normal) return;
          if (stringIndex < 0 || stringIndex >= nextBase.normal.stringCount) return;
          nextBase.normal.initialStrings[stringIndex] = colorId;
          let extra: Partial<Pick<ProjectStoreState, 'normalMismatches'>> | undefined;
          if (hasDraft) {
            const solved = solveNormalKnotsForStrings(
              nextBase.normal.initialStrings,
              normalTargetDraft.grid,
              nextBase.normal.stringCount,
            );
            nextBase.normal.knots = solved.knots;
            extra = { normalMismatches: solved.mismatches };
          }
          updateProject(() => nextBase, extra);
        },

        reorderNormalStrings: (fromIndex, toIndex) => {
          const { project, normalTargetDraft } = get();
          if (!project.normal) return;
          const len = project.normal.initialStrings.length;
          if (
            fromIndex < 0 ||
            fromIndex >= len ||
            toIndex < 0 ||
            toIndex >= len ||
            fromIndex === toIndex
          ) {
            return;
          }
          const hasDraft = isDraftCompatible(normalTargetDraft, project);
          const nextBase = cloneProject(project);
          if (!nextBase.normal) return;
          const next = [...nextBase.normal.initialStrings];
          const [moved] = next.splice(fromIndex, 1);
          next.splice(toIndex, 0, moved);
          nextBase.normal.initialStrings = next;
          let extra: Partial<Pick<ProjectStoreState, 'normalMismatches'>> | undefined;
          if (hasDraft) {
            const solved = solveNormalKnotsForStrings(
              nextBase.normal.initialStrings,
              normalTargetDraft.grid,
              nextBase.normal.stringCount,
            );
            nextBase.normal.knots = solved.knots;
            extra = { normalMismatches: solved.mismatches };
          }
          updateProject(() => nextBase, extra);
        },

        resizeNormal: (stringCount, rows) => {
          const safeCount = Math.max(4, Math.min(24, Math.round(stringCount)));
          // Full-length copies can already exceed the normal editor's 120-row limit.
          const maxRows = Math.max(120, get().project.normal?.rows ?? 0);
          const safeRows = Math.max(4, Math.min(maxRows, Math.round(rows)));
          updateProject(
            (draft) => {
              const current = draft.normal ?? buildDefaultNormal(draft.palette, safeCount, safeRows);
              const nextStrings = Array.from({ length: safeCount }, (_, i) =>
                current.initialStrings[i] ??
                current.initialStrings[i % current.initialStrings.length] ??
                draft.palette[i % draft.palette.length].id,
              );
              const nextKnots = Array.from({ length: safeRows }, (_, r) => {
                const count = expectedKnotCount(safeCount, r);
                return Array.from({ length: count }, (_, idx) => current.knots[r]?.[idx] ?? 'FK');
              });
              draft.normal = {
                stringCount: safeCount,
                rows: safeRows,
                initialStrings: nextStrings,
                knots: nextKnots,
              };
              return draft;
            },
            clearDraftPatch(),
          );
        },

        applyNormalSymmetry: (mode) => {
          updateProject(
            (draft) => {
              if (!draft.normal) return draft;
              draft.normal.knots = generateSymmetryKnots(
                draft.normal.stringCount,
                draft.normal.rows,
                mode,
              );
              return draft;
            },
            clearDraftPatch(),
          );
        },

        optimizeNormalLoopInPlace: () => {
          const { project } = get();
          if (!project.normal) {
            return { improved: false, isSeamless: false, matchedBefore: 0, matchedAfter: 0 };
          }
          const result = runOptimizeNormalLoopInPlace(project.normal, project.palette);
          if (result.improved) {
            updateProject(
              (draft) => {
                draft.normal = result.normal;
                return draft;
              },
              clearDraftPatch(),
            );
          }
          return {
            improved: result.improved,
            isSeamless: result.isSeamless,
            matchedBefore: result.matchedBefore,
            matchedAfter: result.matchedAfter,
          };
        },

        closeNormalLoop: (strategy) => {
          const { project } = get();
          if (!project.normal) {
            return { addedRows: 0, isSeamless: false };
          }
          const wasSeamless = analyzeNormalLoop(project.normal, project.palette).isSeamless;
          const closed = buildNormalLoopClosure(project.normal, project.palette, strategy);
          if (closed.addedRows > 0 || (!wasSeamless && closed.isSeamless)) {
            updateProject(
              (draft) => {
                draft.normal = closed.normal;
                return draft;
              },
              clearDraftPatch(),
            );
          }
          return {
            addedRows: closed.addedRows,
            isSeamless: closed.isSeamless,
          };
        },

        clearCurrentPattern: () => {
          updateProject(
            (draft) => {
              if (draft.patternType === 'alpha' && draft.alpha) {
                draft.alpha.grid = Array.from({ length: draft.alpha.rows }, () =>
                  Array.from({ length: draft.alpha!.cols }, () => draft.alpha!.baseColorId),
                );
              } else if (draft.patternType === 'normal' && draft.normal) {
                draft.normal.knots = Array.from({ length: draft.normal.rows }, (_, r) =>
                  Array.from({ length: expectedKnotCount(draft.normal!.stringCount, r) }, () => 'FK'),
                );
              }
              return draft;
            },
            clearDraftPatch(),
          );
        },

        addSwatch: (swatchInput) => {
          const current = get().project;
          const swatch: ColorSwatch = {
            id: swatchInput.id ?? createSwatchId(),
            hex: swatchInput.hex.toUpperCase(),
            name: swatchInput.name.trim() || `Renk ${current.palette.length + 1}`,
            code: swatchInput.code,
            label: swatchInput.label ?? getSwatchLetter(current.palette.length),
          };
          updateProject((draft) => {
            draft.palette = relabelPalette([...draft.palette, swatch]);
            return draft;
          });
          set({ activeColorId: swatch.id });
          return swatch;
        },

        replaceColors: (from,to,swap) => {
          const ids=get().project.palette.map(c=>c.id);
          if(from!==to && ids.includes(from) && ids.includes(to))
            updateProject(draft=>changeColors(draft,from,to,swap),{...clearDraftPatch(),activeColorId:to});
        },

        updateSwatch: (id, patch) => {
          updateProject((draft) => {
            draft.palette = draft.palette.map((s) =>
              s.id === id
                ? {
                    ...s,
                    ...patch,
                    hex: patch.hex ? patch.hex.toUpperCase() : s.hex,
                  }
                : s,
            );
            return draft;
          });
        },

        removeSwatch: (id) => {
          const current = get().project;
          if (current.palette.length <= 2) return;
          const fallback = current.palette.find((s) => s.id !== id);
          if (!fallback) return;

          updateProject(
            (draft) => {
              draft.palette = relabelPalette(draft.palette.filter((s) => s.id !== id));
              if (draft.alpha) {
                if (draft.alpha.baseColorId === id) {
                  draft.alpha.baseColorId = fallback.id;
                }
                draft.alpha.grid = draft.alpha.grid.map((row) =>
                  row.map((cell) => (cell === id ? fallback.id : cell)),
                );
              }
              if (draft.normal) {
                draft.normal.initialStrings = draft.normal.initialStrings.map((sId) =>
                  sId === id ? fallback.id : sId,
                );
              }
              return draft;
            },
            {
              ...(clearDraftPatch() ?? {}),
              ...(get().activeColorId === id ? { activeColorId: fallback.id } : {}),
            },
          );
        },

        applyPresetPalette: (paletteId) => {
          const preset = getPaletteById(paletteId);
          if (!preset) return;
          const nextPalette = clonePaletteSwatches(preset);
          updateProject(
            (draft) => {
              const oldToNew = new Map<string, string>();
              draft.palette.forEach((oldSwatch, idx) => {
                const target = nextPalette[idx % nextPalette.length];
                oldToNew.set(oldSwatch.id, target.id);
              });
              draft.palette = nextPalette;
              if (draft.alpha) {
                draft.alpha.baseColorId =
                  oldToNew.get(draft.alpha.baseColorId) ?? nextPalette[0].id;
                draft.alpha.grid = draft.alpha.grid.map((row) =>
                  row.map((cell) => oldToNew.get(cell) ?? nextPalette[0].id),
                );
              }
              if (draft.normal) {
                draft.normal.initialStrings = draft.normal.initialStrings.map(
                  (sId, i) => oldToNew.get(sId) ?? nextPalette[i % nextPalette.length].id,
                );
              }
              return draft;
            },
            {
              activeColorId: nextPalette[1]?.id ?? nextPalette[0].id,
              ...(clearDraftPatch() ?? {}),
            },
          );
        },

        setTheme: (theme) => {
          persistTheme(theme);
          set({ theme });
        },
        toggleTheme: () => {
          const next: ThemeMode = get().theme === 'dark' ? 'light' : 'dark';
          persistTheme(next);
          set({ theme: next });
        },
        setActiveTab: (activeTab) => set({ activeTab }),
        setAlphaTool: (alphaTool) => set({ alphaTool }),
        setNormalTool: (normalTool) => set({ normalTool }),
        setNormalEditorStyle: (normalEditorStyle) => set({ normalEditorStyle }),
        toggleNormalEditorStyle: () =>
          set((state) => ({
            normalEditorStyle: state.normalEditorStyle === 'pixels' ? 'knots' : 'pixels',
          })),
        setNormalPixelTool: (normalPixelTool) => set({ normalPixelTool }),
        setActiveColorId: (activeColorId) => set({ activeColorId }),
        setMirrorH: (mirrorH) => set({ mirrorH }),
        setMirrorV: (mirrorV) => set({ mirrorV }),
        setShowArrows: (showArrows) => set({ showArrows }),
        setShowGrid: (showGrid) => set({ showGrid }),
        setRealisticView: (realisticView) => set({ realisticView }),
        setPreviewFullLength: (previewFullLength) => set({ previewFullLength }),
        setAlphaDiagramStyle: (alphaDiagramStyle) => set({ alphaDiagramStyle }),
        toggleAlphaDiagramStyle: () =>
          set((state) => ({
            alphaDiagramStyle: state.alphaDiagramStyle === 'knots' ? 'pixels' : 'knots',
          })),
        setShowLivePreview: (showLivePreview) => set({ showLivePreview }),
        toggleShowLivePreview: () =>
          set((state) => ({ showLivePreview: !state.showLivePreview })),
        setSeamlessPreview: (seamlessPreview) => {
          persistSeamlessPreview(seamlessPreview);
          set({ seamlessPreview });
        },
        toggleSeamlessPreview: () => {
          const next = !get().seamlessPreview;
          persistSeamlessPreview(next);
          set({ seamlessPreview: next });
        },
        setPreferSeamlessSolve: (preferSeamlessSolve) => set({ preferSeamlessSolve }),
        setHoveredStringIdx: (hoveredStringIdx) => set({ hoveredStringIdx }),
        clearError: () => set({ errorMessage: null }),
      };
    },
    {
      partialize: (state) => ({
        project: state.project,
        normalTargetDraft: state.normalTargetDraft,
        normalMismatches: state.normalMismatches,
      }),
      equality: (pastState, currentState) =>
        pastState.project === currentState.project &&
        pastState.normalTargetDraft === currentState.normalTargetDraft &&
        pastState.normalMismatches === currentState.normalMismatches,
      limit: 100,
    },
  ),
);

export type TemporalProjectState = ReturnType<typeof useProjectStore.temporal.getState>;

// History restores bypass updateProject. Observe edits and undo/redo together.
// Loading or replacing a project also supplies a fresh library snapshot.
useProjectStore.subscribe((state, previous) => {
  if (state.project === previous.project) return;
  if (autoSaveTimer) clearTimeout(autoSaveTimer);
  autoSaveTimer = null;
  if (state.project.id !== previous.project.id || state.projectsList !== previous.projectsList) return;

  const validColor = state.project.palette.some((color) => color.id === state.activeColorId);
  useProjectStore.setState({
    isDirty: true,
    saveStatus: 'saving',
    activeColorId: validColor ? state.activeColorId : pickInitialColorId(state.project),
  });
  autoSaveTimer = setTimeout(() => {
    autoSaveTimer = null;
    void useProjectStore.getState().saveNow();
  }, AUTOSAVE_DELAY_MS);
});
