import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  FolderKanban,
  ImagePlus,
  ListChecks,
  Plus,
  WandSparkles,
} from 'lucide-react';
import { renderRealisticBracelet } from '../../core/canvasRenderer';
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

export function StartPage() {
  const go = useProjectStore(s => s.setActiveTab);
  const create = useProjectStore(s => s.createNewProject);
  const projectsCount = useProjectStore(s => s.projectsList.length);
  const activeProject = useProjectStore(s => s.project);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const activeSummary = useMemo(
    () => getProjectWeavingSummary(activeProject),
    [activeProject],
  );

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
          <h1>Hazır bir desenle başla</h1>
          <p>Beğendiğin deseni seç. Renklerini bir sonraki adımda değiştirebilirsin.</p>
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
          <button
            type="button"
            className="flow-btn projects-trigger"
            onClick={() => go('library')}
          >
            <FolderKanban size={17} />
            <span>Projelerim</span>
            <span className="projects-count">{projectsCount}</span>
          </button>
        </div>
      </div>

      {failed && <p role="alert">Proje oluşturulamadı. Kaydı kontrol edip tekrar dene.</p>}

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
