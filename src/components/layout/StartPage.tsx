import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  FolderKanban,
  ImagePlus,
  ListChecks,
  Pencil,
  Plus,
  Sparkles,
  WandSparkles,
} from 'lucide-react';
import { generateThumbnailDataUrl, renderRealisticBracelet } from '../../core/canvasRenderer';
import { getProjectWeavingSummary } from '../../core/weavingProgress';
import { useProjectStore } from '../../store/useProjectStore';
import type { BraceletProject } from '../../types/bracelet';
import { getSwatchLetter } from '../../data/palettes';
import { StudioTools } from '../studio/StudioTools';

function motif(title: string, colors: string[], names: string[], pixel: (row: number, col: number) => number): BraceletProject {
  const palette = colors.map((hex, i) => ({ id: 'thread-' + i, name: names[i], label: getSwatchLetter(i), hex }));
  return {
    id: title, title, patternType: 'alpha', palette, createdAt: 0, updatedAt: 0,
    alpha: {
      cols: 12, rows: 24, baseColorId: palette[0].id,
      grid: Array.from({ length: 24 }, (_, row) =>
        Array.from({ length: 12 }, (_, col) => palette[pixel(row, 11 - col)].id)),
    },
  };
}

const patterns = [
  motif('Anadolu yıldızı', ['#16575a','#f9dfad','#f4a440','#d76848','#68b6ab'],
    ['Petrol','Krem','Kehribar','Kiremit','Turkuaz'], (row, col) => {
      const dx = Math.abs(row % 12 - 5.5), dy = Math.abs(col - 5.5);
      if (dy === 5.5) return row % 2 ? 0 : 4;
      if (dx === 5.5 && dy < 2) return 3;
      if (dx === 4.5 && dy === 3.5) return 2;
      return [0,1,3,2,0,1][dx + dy] ?? 0;
    }),
  motif('Deniz dalgası', ['#133653','#f4edcb','#34bdb7','#8cd7ed','#387fb0'],
    ['Lacivert','Krem','Turkuaz','Gök mavisi','Deniz mavisi'],
    (row, col) => [0,1,2,3,4,0][(col + Math.floor(Math.abs(row % 8 - 3.5))) % 6]),
  motif('Minik kalpler', ['#633b53','#ffded0','#ed8894','#cc4662','#edbfa1'],
    ['Mürdüm','Pudra','Gül kurusu','Vişne','Şeftali'], (row, col) => {
      const heart = [0,1023,0,204,510,510,252,120,48,0,1023,0];
      const x = row % 12;
      if (!x || !(heart[col] & (1 << (x - 1)))) return 0;
      return col === 1 || col === 10 ? 4 : 2;
    }),
];

function Sample({ pattern }: { pattern: BraceletProject }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) renderRealisticBracelet(ctx, pattern, {
      width: 720, height: 340, orientation: 'horizontal', theme: 'dark',
      repeatCount: 1, showBackdrop: false, showShadow: true, showTassels: false,
    });
  }, [pattern]);
  return <canvas width="720" height="340" ref={ref} aria-label={pattern.title} />;
}

function getDimensionsLabel(project: BraceletProject): string {
  if (project.patternType === 'alpha' && project.alpha) {
    return `${project.alpha.cols} × ${project.alpha.rows}`;
  }
  if (project.patternType === 'normal' && project.normal) {
    return `${project.normal.stringCount} ip · ${project.normal.rows} satır`;
  }
  return '—';
}

export function StartPage() {
  const go = useProjectStore(s => s.setActiveTab);
  const create = useProjectStore(s => s.createNewProject);
  const openProject = useProjectStore(s => s.openProject);
  const projectsList = useProjectStore(s => s.projectsList);
  const activeProject = useProjectStore(s => s.project);
  const title = activeProject.title;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [lazyThumbs, setLazyThumbs] = useState<Record<string, string>>({});

  const recentProjects = useMemo(() => projectsList.slice(0, 4), [projectsList]);
  const activeSummary = useMemo(
    () => getProjectWeavingSummary(activeProject),
    [activeProject],
  );

  useEffect(() => {
    let cancelled = false;
    const pending = recentProjects.filter((p) => {
      const key = `${p.id}:${p.updatedAt}`;
      return !p.thumbnailDataUrl && !lazyThumbs[key];
    });
    if (pending.length === 0) return;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const updates: Record<string, string> = {};
      for (const item of pending) {
        const key = `${item.id}:${item.updatedAt}`;
        try {
          updates[key] = generateThumbnailDataUrl(item, 220);
        } catch {
          // Ignore thumbnail errors for individual items
        }
      }
      if (!cancelled && Object.keys(updates).length > 0) {
        setLazyThumbs((prev) => ({ ...prev, ...updates }));
      }
    }, 30);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [recentProjects, lazyThumbs]);

  async function start(pattern?: BraceletProject, type: 'alpha' | 'normal' = 'alpha') {
    setBusy(true);
    setFailed(false);
    try {
      await create(type, pattern?.title, pattern && structuredClone(pattern));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return <div className="start-scroll">
    <div className="start-page">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1>İlmek Atölyesi</h1>
          <p>Kayıtlı projelerinden kaldığın yerden devam et veya hazır bir desenle başla.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {activeSummary && activeSummary.isStarted && !activeSummary.isCompleted && (
            <button
              type="button"
              className="flow-btn resume-weave"
              onClick={() => go('preview')}
            >
              <ListChecks size={17} />
              <span>Örmeye devam et · %{activeSummary.percent}</span>
            </button>
          )}
          <button className="flow-btn resume" onClick={() => go('studio')}>
            <span className="truncate">Devam et · {title}</span><ArrowRight size={17}/>
          </button>
        </div>
      </div>

      {failed && <p role="alert">Proje oluşturulamadı. Kaydı kontrol edip tekrar dene.</p>}

      {recentProjects.length > 0 && (
        <section className="projects-section" aria-label="Projelerim">
          <div className="projects-head">
            <div className="projects-head-title">
              <h2>Projelerim</h2>
              <span className="projects-count">{projectsList.length}</span>
            </div>
            <button type="button" className="flow-btn" onClick={() => go('library')}>
              <FolderKanban size={15} />
              <span>Tüm projeler</span>
            </button>
          </div>
          <div className="projects-grid">
            {recentProjects.map((proj) => {
              const isActive = proj.id === activeProject.id;
              const summary = getProjectWeavingSummary(proj);
              const thumbSrc = proj.thumbnailDataUrl || lazyThumbs[`${proj.id}:${proj.updatedAt}`];
              const isInProgress = Boolean(summary && summary.isStarted && !summary.isCompleted);
              return (
                <article
                  key={proj.id}
                  className={`project-card ${isActive ? 'is-active' : ''}`}
                >
                  <div className="project-card-thumb">
                    {thumbSrc ? (
                      <img src={thumbSrc} alt={proj.title} />
                    ) : (
                      <Sparkles size={20} style={{ color: 'var(--muted-soft)' }} />
                    )}
                    <span
                      className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide border ${
                        proj.patternType === 'alpha'
                          ? 'bg-[var(--amber-surface)] text-[var(--amber-text)] border-[var(--border-amber)]'
                          : 'bg-[var(--petrol-surface)] text-[var(--petrol-ink)] border-[var(--petrol-border)]'
                      }`}
                    >
                      {proj.patternType === 'alpha' ? 'Alpha' : 'Normal'}
                    </span>
                    {isActive && (
                      <span className="absolute right-2 top-2 rounded-full bg-[var(--amber)] px-2 py-0.5 text-[10px] font-bold text-[var(--amber-ink)]">
                        Aktif
                      </span>
                    )}
                  </div>
                  <div className="project-card-body">
                    <h3
                      className="font-display truncate text-sm font-semibold"
                      style={{ color: 'var(--text-bright)' }}
                      title={proj.title}
                    >
                      {proj.title}
                    </h3>
                    <div className="project-card-meta">
                      <span className="font-mono-num">{getDimensionsLabel(proj)}</span>
                      <span>{proj.palette.length} renk</span>
                    </div>
                    {summary && summary.isStarted ? (
                      <div className="project-card-progress">
                        <div className="project-card-bar">
                          <span style={{ width: `${summary.percent}%` }} />
                        </div>
                        <span className="font-mono-num text-[11px]" style={{ color: summary.isCompleted ? 'var(--petrol-ink)' : 'var(--amber-text)' }}>
                          {summary.isCompleted
                            ? 'Örme tamamlandı ✓'
                            : `%${summary.percent} · ${summary.done}/${summary.total} düğüm${summary.fullLength ? ' · Tam Boy' : ''}`}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[11px]" style={{ color: 'var(--muted-soft)' }}>
                        Örmeye hazır
                      </span>
                    )}
                    <div className="project-card-actions">
                      <button
                        type="button"
                        className={isInProgress ? 'is-continue' : ''}
                        onClick={() => void openProject(proj.id, 'preview')}
                      >
                        <ListChecks size={14} />
                        <span>{isInProgress ? 'Örmeye devam et' : 'Canlı ör'}</span>
                      </button>
                      <button
                        type="button"
                        title="Stüdyoda düzenle"
                        onClick={() => void openProject(proj.id, 'studio')}
                      >
                        <Pencil size={13} />
                        <span>Düzenle</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <h2 className="start-section-title">Hazır bir desenle başla</h2>
      <fieldset disabled={busy} className="sample-grid">
        {patterns.map(p => <button key={p.title} onClick={() => void start(p)}>
          <Sample pattern={p}/>
          <strong>{p.title}</strong><span>12 ip · 24 sıra · Alpha</span>
          <b>Bu deseni seç <ArrowRight size={16}/></b>
        </button>)}
      </fieldset>
      <h2>Kendi desenini oluştur</h2>
      <div className="create-options">
        <button className="flow-btn" disabled={busy} onClick={() => void start()}><Plus/>Yeni Alpha</button>
        <button className="flow-btn" disabled={busy} onClick={() => void start(undefined,'normal')}><Plus/>Yeni Normal</button>
        <StudioTools textOnly />
        <button className="flow-btn" onClick={() => go('photo')}><ImagePlus/>Fotoğraftan</button>
        <button className="flow-btn" onClick={() => go('generator')}><WandSparkles/>Desen üret</button>
      </div>
    </div>
  </div>;
}
