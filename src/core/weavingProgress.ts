import type {
  BraceletProject,
  BraceletWeavingState,
  PatternType,
  WeavingProgressEntry,
} from '../types/bracelet';

export interface ProjectWeavingSummary {
  done: number;
  total: number;
  percent: number;
  isStarted: boolean;
  isCompleted: boolean;
  fullLength: boolean;
  repeatCount: number;
  updatedAt: number;
}

const LEGACY_PREFIX = 'ilmek.weave';

export function buildWeavingSessionKey(
  patternType: PatternType,
  fullLength: boolean,
  width: number,
  baseRows: number | undefined,
  rowsLength: number,
): string {
  return [patternType, fullLength ? 'full' : 'repeat', width, baseRows ?? '', rowsLength].join(':');
}

export function buildLegacyWeaveStorageKey(projectId: string, sessionKey: string): string {
  return `${LEGACY_PREFIX}:${projectId}:${sessionKey}`;
}

export function readLegacyWeaveDone(
  projectId: string,
  sessionKey: string,
  total: number,
): number {
  if (total <= 0) return 0;
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 0;
    const raw = window.localStorage.getItem(buildLegacyWeaveStorageKey(projectId, sessionKey));
    if (raw === null) return 0;
    const value = Number(raw);
    return Number.isInteger(value) && value >= 0 && value <= total ? value : 0;
  } catch {
    return 0;
  }
}

export function writeLegacyWeaveDone(
  projectId: string,
  sessionKey: string,
  done: number,
): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(buildLegacyWeaveStorageKey(projectId, sessionKey), String(done));
    return true;
  } catch {
    return false;
  }
}

export function clearLegacyWeaveKeysForProject(projectId: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const prefix = `${LEGACY_PREFIX}:${projectId}:`;
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        toRemove.push(key);
      }
    }
    for (const key of toRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors.
  }
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SESSION_KEY_PATTERN = /^(alpha|normal):(full|repeat):\d+:\d*:\d+$/;
const MAX_WEAVING_SESSIONS = 32;

function isSafeSessionKey(key: string): boolean {
  return !FORBIDDEN_KEYS.has(key) && key.length <= 80;
}

export function cloneWeavingState(
  weaving?: BraceletWeavingState,
): BraceletWeavingState | undefined {
  if (!weaving) return undefined;
  const sessions: Record<string, WeavingProgressEntry> = Object.create(null);
  for (const [key, entry] of Object.entries(weaving.sessions ?? {})) {
    if (!entry || !isSafeSessionKey(key)) continue;
    sessions[key] = { ...entry };
  }
  const safeLastModeKey =
    weaving.lastModeKey !== undefined && isSafeSessionKey(weaving.lastModeKey)
      ? weaving.lastModeKey
      : undefined;
  return {
    ...(safeLastModeKey !== undefined ? { lastModeKey: safeLastModeKey } : {}),
    ...(weaving.lastFullLength !== undefined ? { lastFullLength: weaving.lastFullLength } : {}),
    sessions: { ...sessions },
  };
}

function estimateFallbackTotal(project: BraceletProject, rowsLength: number): number {
  if (rowsLength <= 0) return 0;
  if (project.patternType === 'alpha' && project.alpha) {
    return project.alpha.cols * rowsLength;
  }
  if (project.patternType === 'normal' && project.normal) {
    let sum = 0;
    for (let r = 0; r < rowsLength; r += 1) {
      sum += r % 2 === 0
        ? Math.floor(project.normal.stringCount / 2)
        : Math.floor((project.normal.stringCount - 1) / 2);
    }
    return sum;
  }
  return 0;
}

function findLegacyWeavingSummary(project: BraceletProject): ProjectWeavingSummary | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const prefix = `${LEGACY_PREFIX}:${project.id}:`;
    let best: ProjectWeavingSummary | null = null;
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith(prefix)) continue;
      const done = Number(window.localStorage.getItem(key));
      if (!Number.isInteger(done) || done <= 0) continue;
      const rest = key.slice(prefix.length);
      const parts = rest.split(':');
      const modeFlag = parts[1];
      const baseRows = Number(parts[3]);
      const rowsLength = Number(parts[4]);
      const width = Number(parts[2]);
      let total = 0;
      if (parts[0] === 'alpha' && Number.isInteger(width) && width > 0 && Number.isInteger(rowsLength) && rowsLength > 0) {
        total = width * rowsLength;
      } else if (parts[0] === 'normal' && Number.isInteger(width) && width > 1 && Number.isInteger(rowsLength) && rowsLength > 0) {
        for (let r = 0; r < rowsLength; r += 1) {
          total += r % 2 === 0 ? Math.floor(width / 2) : Math.floor((width - 1) / 2);
        }
      } else {
        total = estimateFallbackTotal(project, rowsLength);
      }
      if (total <= 0 || done > total) continue;
      const repeatCount =
        Number.isInteger(baseRows) && baseRows > 0 && Number.isInteger(rowsLength) && rowsLength > 0
          ? Math.max(1, Math.round(rowsLength / baseRows))
          : 1;
      const candidate: ProjectWeavingSummary = {
        done,
        total,
        percent: Math.floor((100 * done) / total),
        isStarted: done > 0,
        isCompleted: done >= total,
        fullLength: modeFlag === 'full',
        repeatCount,
        updatedAt: project.updatedAt,
      };
      if (!best || candidate.done > best.done) {
        best = candidate;
      }
    }
    return best;
  } catch {
    return null;
  }
}

export function getProjectWeavingSummary(project: BraceletProject): ProjectWeavingSummary | null {
  const weaving = project.weaving;
  if (weaving && weaving.sessions) {
    let picked: WeavingProgressEntry | undefined;
    if (weaving.lastModeKey && weaving.sessions[weaving.lastModeKey]) {
      const last = weaving.sessions[weaving.lastModeKey];
      if (last.total > 0) {
        picked = last;
      }
    }
    if (!picked || picked.done === 0) {
      let bestActive: WeavingProgressEntry | undefined;
      for (const entry of Object.values(weaving.sessions)) {
        if (!entry || entry.total <= 0 || entry.done <= 0) continue;
        if (!bestActive || entry.updatedAt > bestActive.updatedAt) {
          bestActive = entry;
        }
      }
      if (bestActive) picked = bestActive;
    }
    if (picked && picked.total > 0) {
      const done = Math.max(0, Math.min(picked.total, Math.floor(picked.done)));
      return {
        done,
        total: picked.total,
        percent: Math.floor((100 * done) / picked.total),
        isStarted: done > 0,
        isCompleted: done >= picked.total,
        fullLength: Boolean(picked.fullLength),
        repeatCount: picked.repeatCount || 1,
        updatedAt: picked.updatedAt || project.updatedAt,
      };
    }
  }
  return findLegacyWeavingSummary(project);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function sanitizeWeavingState(raw: unknown): BraceletWeavingState | undefined {
  if (!isRecord(raw) || !isRecord(raw.sessions)) return undefined;
  const sessions: Record<string, WeavingProgressEntry> = Object.create(null);
  let count = 0;
  for (const [key, value] of Object.entries(raw.sessions)) {
    if (count >= MAX_WEAVING_SESSIONS) break;
    if (!isSafeSessionKey(key) || !SESSION_KEY_PATTERN.test(key)) continue;
    if (!isRecord(value)) continue;
    const total = Number(value.total);
    const done = Number(value.done);
    const rowsLength = Number(value.rowsLength);
    const repeatCount = Number(value.repeatCount);
    const updatedAt = Number(value.updatedAt);
    if (
      !Number.isInteger(total) ||
      total <= 0 ||
      !Number.isInteger(done) ||
      done < 0 ||
      done > total
    ) {
      continue;
    }
    sessions[key] = {
      done,
      total,
      fullLength: Boolean(value.fullLength),
      repeatCount: Number.isInteger(repeatCount) && repeatCount >= 1 ? Math.min(repeatCount, 12) : 1,
      rowsLength: Number.isInteger(rowsLength) && rowsLength >= 0 ? Math.min(rowsLength, 1000) : 0,
      updatedAt: Number.isFinite(updatedAt) && updatedAt > 0 ? updatedAt : Date.now(),
    };
    count += 1;
  }
  if (count === 0) return undefined;
  const plainSessions: Record<string, WeavingProgressEntry> = { ...sessions };
  const lastModeKey =
    typeof raw.lastModeKey === 'string' &&
    isSafeSessionKey(raw.lastModeKey) &&
    Object.prototype.hasOwnProperty.call(plainSessions, raw.lastModeKey)
      ? raw.lastModeKey
      : undefined;
  const lastFullLength =
    typeof raw.lastFullLength === 'boolean' ? raw.lastFullLength : undefined;
  return {
    ...(lastModeKey !== undefined ? { lastModeKey } : {}),
    ...(lastFullLength !== undefined ? { lastFullLength } : {}),
    sessions: plainSessions,
  };
}
