import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Box, Check, CheckCircle2, ChevronLeft, RotateCcw, Save } from 'lucide-react';
import type {
  AlphaComputation, AlphaKnotCell, BraceletProject, NormalComputation, NormalKnotResult,
} from '../../types/bracelet';
import { GuideDialog } from '../layout/KnotGuide';
import { getContrastArrowColor } from '../../core/yarnShader';
import {
  buildWeavingSessionKey,
  readLegacyWeaveDone,
  writeLegacyWeaveDone,
} from '../../core/weavingProgress';
import { useProjectStore } from '../../store/useProjectStore';

interface Props {
  project: BraceletProject;
  normal: NormalComputation | null;
  alpha: AlphaComputation | null;
  fullLength: boolean;
  repeatCount: number;
}

const knotNames = { FK: 'İleri', BK: 'Geri', FBK: 'İleri-geri', BFK: 'Geri-ileri' };
const arrows = { FK: '↘', BK: '↙', FBK: '↘↙', BFK: '↙↘' };
const secondary = 'focus-ring cursor-pointer rounded-xl border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold hover:bg-[var(--elevated-hover)] disabled:opacity-40 disabled:cursor-default';

export function WeavingPanel({ project, normal, alpha, fullLength, repeatCount }: Props) {
  const rows = normal?.knots ?? alpha?.cells ?? [];
  const width = normal?.stringCount ?? alpha?.cols ?? 0;
  const baseRows = project[project.patternType]?.rows;
  const sessionKey = buildWeavingSessionKey(project.patternType, fullLength, width, baseRows, rows.length);
  const componentKey = `${project.id}:${sessionKey}`;
  return (
    <WeavingSession
      key={componentKey}
      sessionKey={sessionKey}
      rows={rows}
      project={project}
      fullLength={fullLength}
      repeatCount={repeatCount}
    />
  );
}

interface SessionProps {
  sessionKey: string;
  rows: NormalKnotResult[][] | AlphaKnotCell[][];
  project: BraceletProject;
  fullLength: boolean;
  repeatCount: number;
}

function readInitialDone(
  project: BraceletProject,
  sessionKey: string,
  total: number,
): { value: number; fromLegacy: boolean } {
  const stored = project.weaving?.sessions[sessionKey];
  if (stored && Number.isInteger(stored.done) && stored.done >= 0 && stored.done <= total) {
    return { value: stored.done, fromLegacy: false };
  }
  const legacy = readLegacyWeaveDone(project.id, sessionKey, total);
  return { value: legacy, fromLegacy: legacy > 0 };
}

function WeavingSession({ sessionKey, rows, project, fullLength, repeatCount }: SessionProps) {
  const recordWeavingProgress = useProjectStore((s) => s.recordWeavingProgress);
  const isSavedProject = useProjectStore((s) => s.projectsList.some((p) => p.id === project.id));
  const saveNow = useProjectStore((s) => s.saveNow);
  const offsets = [0];
  for (const row of rows) offsets.push(offsets[offsets.length - 1] + row.length);
  const total = offsets[rows.length];
  const initialRef = useRef<{ value: number; fromLegacy: boolean } | null>(null);
  if (initialRef.current === null) {
    initialRef.current = readInitialDone(project, sessionKey, total);
  }
  const [done, setDone] = useState(initialRef.current.value);
  const [guideKnot, setGuideKnot] = useState<NormalKnotResult | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [savedOnce, setSavedOnce] = useState(initialRef.current.value > 0);
  const viewport = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const finished = done === total;
  const rowIndex = rows.findIndex((_, i) => offsets[i + 1] > Math.min(done, total - 1));
  const row = rows[rowIndex] ?? [];
  const position = done - offsets[rowIndex];
  const backwards = (r: number) => project.patternType === 'alpha' && r % 2 === 1;
  const column = backwards(rowIndex) ? row.length - position - 1 : position;
  const current = row[column];

  useEffect(() => {
    if (total <= 0) return;
    if (!initialRef.current?.fromLegacy) return;
    initialRef.current.fromLegacy = false;
    void recordWeavingProgress(sessionKey, {
      done: initialRef.current.value,
      total,
      fullLength,
      repeatCount,
      rowsLength: rows.length,
    });
  }, [sessionKey, total, fullLength, repeatCount, rows.length, recordWeavingProgress]);

  useLayoutEffect(() => {
    const panel = viewport.current;
    const step = marker.current;
    if (!panel || !step) return;
    const reveal = () => {
      const box = panel.getBoundingClientRect();
      const knot = step.getBoundingClientRect();
      if (knot.left < box.left + 8 || knot.right > box.right - 8) {
        panel.scrollLeft += knot.left - box.left + (knot.width - panel.clientWidth) / 2;
      }
      panel.scrollTop += knot.top - box.top + (knot.height - panel.clientHeight) / 2;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [done]);

  function move(next: number) {
    setDone(next);
    if (!isSavedProject) {
      setSavedOnce(false);
      setSaveFailed(false);
      void recordWeavingProgress(sessionKey, {
        done: next,
        total,
        fullLength,
        repeatCount,
        rowsLength: rows.length,
      });
      return;
    }
    const localOk = writeLegacyWeaveDone(project.id, sessionKey, next);
    setSavedOnce(true);
    void recordWeavingProgress(sessionKey, {
      done: next,
      total,
      fullLength,
      repeatCount,
      rowsLength: rows.length,
    }).then((dbOk) => {
      setSaveFailed(!dbOk && !localOk);
    });
  }

  function thread(id: string, hex: string, label: string) {
    const swatch = project.palette.find((color) => color.id === id);
    return (
      <div className="flex items-center gap-3">
        <span className="h-7 w-7 shrink-0 rounded-full border border-black/15 shadow-inner" style={{ background: hex }} />
        <div className="min-w-0">
          <div className="text-xs text-[var(--muted)]">{label}</div>
          <div className="truncate text-sm font-semibold">{swatch?.name ?? hex}</div>
        </div>
      </div>
    );
  }

  if (!total) return <p>Bu şablonda örülecek düğüm yok.</p>;

  return (
    <section aria-label="Canlı örme" className="glass-panel grid min-h-0 grid-rows-1 grid-cols-[minmax(0,1fr)_310px] overflow-hidden rounded-2xl">
      <div className="flex min-h-0 min-w-0 flex-col">
        <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] px-5 py-4">
          <h2 className="truncate font-display font-semibold">{project.title}</h2>
          <span className="shrink-0 text-sm font-semibold text-[var(--amber-text)]">
            {finished ? 'Tüm sıralar tamamlandı' : `Sıra ${rowIndex + 1} / ${rows.length}`}
          </span>
        </div>
        <div ref={viewport} className="flex min-h-0 flex-1 flex-col overflow-auto py-3">
          <div className="my-auto min-w-max shrink-0 space-y-1">
            {rows.map((cells, r) => {
              const active = !finished && rowIndex === r;
              const complete = offsets[r + 1] <= done;
              return (
                <div key={r} className={`flex items-center gap-3 px-4 py-1.5 ${active ? 'bg-[var(--amber-surface)]' : ''}`}>
                  <span className="w-10 text-right font-mono-num text-xs">{r + 1}</span>
                  <div
                    className="flex flex-1 justify-center gap-2 px-2"
                    style={project.normal && project.patternType === 'normal' && project.normal.stringCount % 2
                      ? { transform: `translateX(${r % 2 ? 11 : -11}px)` }
                      : undefined}
                  >
                    {cells.map((cell, i) => {
                      const hex = 'winnerHex' in cell ? cell.winnerHex : cell.hex;
                      const index = offsets[r] + (backwards(r) ? cells.length - 1 - i : i);
                      const selected = index === done;
                      const arrow = 'knotType' in cell ? arrows[cell.knotType] : cell.direction === 'R' ? '→' : '←';
                      const symbol = index < done ? <Check size={17} /> : arrow;
                      const circle = `flex size-9 items-center justify-center rounded-full text-sm font-bold shadow-sm ${selected ? 'ring-2 ring-[var(--amber)] ring-offset-2 ring-offset-[var(--bg)]' : ''} ${index < done ? 'opacity-50' : ''}`;
                      const style = { backgroundColor: hex, color: getContrastArrowColor(hex) };
                      return (
                        <span key={i} ref={index === Math.min(done, total - 1) ? marker : null} aria-current={selected ? 'step' : undefined}>
                          {'knotType' in cell ? (
                            <button
                              type="button"
                              aria-haspopup="dialog"
                              aria-label={`Sıra ${r + 1}, düğüm ${i + 1}, ${cell.knotType} 3B rehberi`}
                              title={`${knotNames[cell.knotType]} · 3B izle`}
                              onClick={() => setGuideKnot(cell)}
                              className={`${circle} focus-ring cursor-pointer hover:scale-110 hover:opacity-100`}
                              style={style}
                            >
                              {symbol}
                            </button>
                          ) : <span className={circle} style={style}>{symbol}</span>}
                        </span>
                      );
                    })}
                  </div>
                  <span className="w-10 text-[var(--petrol-ink)]">{complete && <CheckCircle2 size={18} />}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <aside className="flex min-h-0 flex-col gap-4 overflow-auto border-l border-[var(--border)] bg-[var(--panel)] p-5">
        <div>
          <div className="mb-2 flex justify-between text-xs">
            <span>{done} / {total} düğüm</span>
            <strong>%{Math.floor(100 * done / total)}</strong>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-[var(--elevated)]">
            <div className="h-full bg-[var(--amber)]" style={{ width: `${100 * done / total}%` }} />
          </div>
        </div>
        <div aria-live="polite" className="space-y-3">
          {finished ? (
            <h3 className="font-display text-xl font-bold">Örme tamamlandı</h3>
          ) : (
            <>
              <p className="text-xs text-[var(--muted)]">Sıra {rowIndex + 1} · Düğüm {position + 1} / {row.length}</p>
              {'knotType' in current ? (
                <>
                  <h3 className="font-display text-xl font-bold">{arrows[current.knotType]} {knotNames[current.knotType]} ({current.knotType})</h3>
                  {thread(current.leftColorId, current.leftHex, `Sol · ${current.leftCol + 1}. ip · ${current.winnerStringIndex === current.leftStringIndex ? 'Aktif' : 'Sabit'}`)}
                  {thread(current.rightColorId, current.rightHex, `Sağ · ${current.rightCol + 1}. ip · ${current.winnerStringIndex === current.rightStringIndex ? 'Aktif' : 'Sabit'}`)}
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => setGuideKnot(current)}
                    className="focus-ring flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--petrol-border)] bg-[var(--petrol)] py-2.5 text-sm font-semibold text-[var(--petrol-text-on)] hover:bg-[var(--petrol-hover)]"
                  >
                    <Box size={17} /> Düğümü 3B izle
                  </button>
                  <p className="text-xs text-[var(--muted)]">{current.swaps ? 'İpler yer değiştirir.' : 'İpler kendi tarafında kalır.'}</p>
                </>
              ) : (
                <>
                  <h3 className="font-display text-xl font-bold">{current.direction === 'R' ? '→ Soldan sağa' : '← Sağdan sola'}</h3>
                  {thread(current.colorId, current.hex, `Atkı ipi · ${current.col + 1}. sütun`)}
                  {project.alpha && thread(project.alpha.baseColorId, project.palette.find(c => c.id === project.alpha?.baseColorId)?.hex ?? '#808080', 'Çözgü ipi')}
                </>
              )}
            </>
          )}
        </div>
        {!isSavedProject ? (
          <div className="space-y-2 rounded-xl border border-[var(--border-amber)] bg-[var(--amber-surface)] p-3">
            <p className="text-[11px] leading-snug text-[var(--text)]">
              Bu şablon henüz kayıtlı değil. Kaldığın yerden devam etmek için projeyi kaydet.
            </p>
            <button
              type="button"
              onClick={() => void saveNow()}
              className="focus-ring flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[var(--amber)] py-2 text-xs font-bold text-[var(--amber-ink)] hover:brightness-105"
            >
              <Save size={14} /> Projeyi kaydet
            </button>
          </div>
        ) : saveFailed ? (
          <p role="alert" className="text-xs text-[var(--danger)]">İlerleme bu cihazda kaydedilemedi.</p>
        ) : savedOnce && done > 0 ? (
          <p className="text-[11px] text-[var(--petrol-ink)]">İlerleme otomatik kaydedildi</p>
        ) : null}
        <div className="mt-auto grid grid-cols-2 gap-2">
          {!finished && (
            <button type="button" onClick={() => move(done + 1)} className="focus-ring col-span-2 flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--amber)] py-3 text-sm font-bold text-[var(--amber-ink)] hover:brightness-110">
              <Check size={18} /> Düğümü tamamla
            </button>
          )}
          <button type="button" className={secondary} disabled={!done} onClick={() => move(done - 1)}>
            <ChevronLeft size={15} className="inline" /> Geri al
          </button>
          {finished ? (
            <button type="button" className={secondary} onClick={() => move(0)}>Yeniden ör</button>
          ) : (
            <button type="button" className={secondary} onClick={() => move(offsets[rowIndex + 1])}>Sırayı bitir</button>
          )}
          {!finished && (
            <button type="button" disabled={!done} className="focus-ring col-span-2 cursor-pointer py-1 text-xs text-[var(--muted)] disabled:invisible" onClick={() => {
              if (window.confirm('Bu şablondaki örme ilerlemesi sıfırlansın mı?')) move(0);
            }}>
              <RotateCcw size={12} className="inline" /> Baştan başla
            </button>
          )}
        </div>
      </aside>
      {guideKnot && <GuideDialog knot={guideKnot} onClose={() => setGuideKnot(null)} />}
    </section>
  );
}
