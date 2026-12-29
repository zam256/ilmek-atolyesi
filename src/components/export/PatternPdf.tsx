import { createContext, useContext } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { computeAlphaPattern } from '../../core/alphaEngine';
import { computeNormalPattern } from '../../core/normalEngine';
import { calculateFullLengthBraceletPlan, calculateRepeatPlan, TENSION_PRESETS } from '../../core/wristSizing';
import { getContrastArrowColor } from '../../core/yarnShader';
import { downloadExportResult, slugifyFilename } from '../../core/exporter/pngExporter';
import { getSwatchLetter } from '../../data/palettes';
import type { BraceletProject, FullLengthBraceletPlan } from '../../types/bracelet';
import { AlphaPdfDiagram, NormalPdfDiagram, type PdfTheme } from './PdfPatternDiagram';
import './patternPdf.css';

export interface PrintOptions {
  project: BraceletProject;
  repeats: number;
  fullLength: boolean;
  monochrome: boolean;
  pdfTheme?: PdfTheme;
  includeArrows?: boolean;
  includeGrid?: boolean;
  includeLegend?: boolean;
  includeYarnGuide?: boolean;
}

const Page = createContext('');
function PageNumber() {
  return <b>{useContext(Page)}</b>;
}

function MiniPattern({ project, mono }: { project: BraceletProject; mono: boolean }) {
  const paths = new Map<string, string>();
  const draw = (x: number, y: number, hex: string, shape: string) => {
    paths.set(hex, (paths.get(hex) ?? '') + 'M' + x + ' ' + y + shape);
  };
  let rows = 0;
  let width = 0;
  if (project.patternType === 'alpha' && project.alpha) {
    const a = project.alpha;
    rows = a.rows;
    width = a.cols;
    const colors = new Map(project.palette.map((c) => [c.id, c.hex]));
    a.grid.forEach((r, i) => r.forEach((id, j) => draw(i, width - j - 1, colors.get(id) ?? '#888', 'h1v1h-1z')));
  } else if (project.normal) {
    const n = computeNormalPattern(project.normal, project.palette);
    rows = n.rows + 1;
    width = n.stringCount;
    n.knots.forEach((row) => row.forEach((k) => draw(k.row, width - k.leftCol - 1, k.winnerHex, 'l1 -1 1 1 -1 1z')));
  }
  return (
    <svg width="100%" height="100%" viewBox={'0 0 ' + rows + ' ' + width} style={{ filter: mono ? 'grayscale(1)' : undefined }}>
      {[...paths].map(([hex, d]) => <path key={hex} fill={hex} d={d} />)}
    </svg>
  );
}

function decimal(value: number) {
  return value.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
}

function printSheets(plan: FullLengthBraceletPlan, options: PrintOptions) {
  const { fullProject, strandCuts, colorTotals, targetRows } = plan;
  const { palette, patternType, normal, alpha } = fullProject;
  const includeArrows = options.includeArrows !== false;
  const includeGrid = options.includeGrid !== false;
  const includeLegend = options.includeLegend !== false;
  const includeYarnGuide = options.includeYarnGuide !== false;

  const normalPattern = patternType === 'normal' && normal ? computeNormalPattern(normal, palette) : null;
  const alphaPattern = patternType === 'alpha' && alpha ? computeAlphaPattern(alpha, palette) : null;
  const columns = normalPattern?.stringCount ?? alphaPattern?.cols ?? 0;
  const baseRows = options.project[patternType]?.rows ?? 0;
  const repeatBoundaryInterval = targetRows > baseRows ? baseRows : 0;

  const pdfTheme: PdfTheme = options.pdfTheme ?? (options.monochrome ? 'mono' : 'light');
  const isMono = pdfTheme === 'mono';
  const isDark = pdfTheme === 'dark';
  const sheetClass = isDark ? 'pdf-sheet pdf-dark' : 'pdf-sheet';
  const labels = new Map(palette.map((swatch, i) => [swatch.id, swatch.label ?? getSwatchLetter(i)]));
  const colors = new Map(palette.map((swatch) => [swatch.id, swatch]));
  const accent = isDark ? '#F2A900' : isMono ? '#222' : '#15585d';
  const pages: React.ReactNode[] = [];

  function chip(id: string, knot?: string) {
    const hex = colors.get(id)?.hex;
    if (!hex) throw new Error('Şablonda palete ait olmayan bir ip rengi var.');
    const style = isMono ? undefined : { backgroundColor: hex, color: getContrastArrowColor(hex) };
    return <b className="pdf-chip" style={style}>{labels.get(id)}{knot && <small>{knot}</small>}</b>;
  }

  // 1. Visual vector Şablon pages FIRST so Page 1 is immediately the printable pattern diagram
  const maxPerPage = normalPattern ? 22 : columns > 28 ? 30 : 26;
  const pageCount = Math.max(1, Math.ceil(targetRows / maxPerPage));
  const perPage = Math.max(1, Math.ceil(targetRows / pageCount));

  for (let first = 0; first < targetRows; first += perPage) {
    const end = Math.min(targetRows, first + perPage);
    const isFirstChartPage = first === 0;
    pages.push(
      <section className="pdf-diagram-sheet">
        <div className="pdf-subhead pdf-subhead-compact">
          <div>
            <h2>Düğüm şablonu</h2>
            <p className="pdf-hint">
              {normalPattern
                ? 'FK ↘ ileri · BK ↙ geri · FBK ↘↙ ileri-geri · BFK ↙↘ geri-ileri'
                : `Çözgü: ${labels.get(alpha!.baseColorId) ?? 'A'} · Her sırayı ok yönünde ör`}
            </p>
          </div>
          <strong>Sıra {first + 1}–{end} / {targetRows}</strong>
        </div>

        {isFirstChartPage && includeLegend && colorTotals.length > 0 && (
          <div className="pdf-legend" aria-label="Renk anahtarı">
            {colorTotals.map((item) => (
              <div className="pdf-legend-item" key={item.colorId}>
                {chip(item.colorId)}
                <span className="pdf-legend-name">{item.name}</span>
                {item.code && <small>{item.code}</small>}
                <small className="pdf-legend-m">{decimal(item.estimatedMeters)} m</small>
              </div>
            ))}
          </div>
        )}

        <div className="pdf-diagram-box">
          {normalPattern ? (
            <NormalPdfDiagram
              comp={normalPattern}
              palette={palette}
              startRow={first}
              endRow={end}
              repeatBoundaryInterval={repeatBoundaryInterval}
              includeGrid={includeGrid}
              includeArrows={includeArrows}
              pdfTheme={pdfTheme}
            />
          ) : alphaPattern ? (
            <AlphaPdfDiagram
              comp={alphaPattern}
              palette={palette}
              startRow={first}
              endRow={end}
              repeatBoundaryInterval={repeatBoundaryInterval}
              includeGrid={includeGrid}
              includeArrows={includeArrows}
              pdfTheme={pdfTheme}
            />
          ) : null}
        </div>
      </section>,
    );
  }

  // 2. Optional yarn shopping & cutting list sheet(s)
  if (includeYarnGuide) {
    const shopping = colorTotals.map((item) => (
      <div className="pdf-line" key={item.colorId}>
        {chip(item.colorId)}
        <strong>{item.name}</strong>
        <span>{item.code}</span>
        <span>{item.hex}</span>
        <span>{decimal(item.estimatedMeters)} m</span>
        <span>{Math.ceil(item.estimatedMeters / 8)} çile</span>
      </div>
    ));

    const warp = strandCuts.filter((item) => item.role === 'base');
    const cuts = strandCuts.filter((item) => item.role !== 'base' || item === warp[0]).map((item) => (
      <div className="pdf-line" key={item.strandNumber}>
        {chip(item.colorId)}
        <strong>{item.name}</strong>
        <span>{item.role === 'base'
          ? `Çözgü 1–${warp.length}`
          : `${item.role === 'strand' ? 'İp' : 'Atkı'} ${item.strandNumber}`}</span>
        <span>{item.role === 'base' ? `${warp.length} adet ×` : `${item.activeKnots} düğüm`}</span>
        <span>{item.cutLengthCm} cm</span>
        <i className="pdf-box" />
      </div>
    ));

    let lines: React.ReactNode[] = [];
    let available = 24;
    function finishList() {
      pages.push(
        <div className="pdf-list">
          {lines}
          {strandCuts.some((item) => item.cutLengthCm > 800) && (
            <p>8 metreyi aşan ipler için aynı renkte ek ip hazırlayın.</p>
          )}
        </div>,
      );
      lines = [];
      available = 24;
    }
    function list(title: string, detail: string, items: React.ReactNode[]) {
      for (let start = 0; start < items.length;) {
        if (available < 3) finishList();
        const part = items.slice(start, start + available - 2);
        lines.push(
          <section key={`${title}-${start}`}>
            <div className="pdf-subhead"><h2>{title}</h2><span>{detail}</span></div>
            {part}
          </section>,
        );
        available -= part.length + 2;
        start += part.length;
      }
    }
    list('İp alışveriş listesi', `${decimal(plan.totalMeters)} m toplam · ${plan.estimatedSkeins} çile (8 m)`, shopping);
    list('Kesim listesi', `Tek kat · ${plan.tieAllowanceCm} cm bağ payı dahil · ${TENSION_PRESETS[plan.tension].label} gerginlik`, cuts);
    if (lines.length) finishList();
  }

  return pages.map((content, index) => (
    <article className={sheetClass} key={index} style={{ '--pdf-accent': accent } as React.CSSProperties}>
      <header className="pdf-header">
        <div className="pdf-header-main">
          <div className="pdf-header-top">
            <b>İLMEK ATÖLYESİ</b>
            <span>{normalPattern ? 'Normal' : 'Alpha'} · {options.fullLength ? 'Tam boy' : `${options.repeats} tekrar`}</span>
          </div>
          <h1 style={{ fontSize: fullProject.title.length > 48 ? '12pt' : '16pt' }}>{fullProject.title}</h1>
          <p>{columns} {normalPattern ? 'ip' : 'sütun'} · {targetRows} sıra · {plan.totalKnots} düğüm · ~{decimal(plan.actualLengthCm)} cm</p>
        </div>
        {index === 0 && (
          <div className="pdf-header-thumb" aria-hidden="true">
            <MiniPattern project={options.project} mono={isMono} />
          </div>
        )}
      </header>
      <div className="pdf-body">{content}</div>
      <footer>
        <span>{index === 0 ? 'İp miktarları tahminidir. Örme sıklığına göre değişebilir.' : fullProject.title}</span>
        <PageNumber />
      </footer>
    </article>
  ));
}

export function patternDocument(
  projects: BraceletProject[],
  options: Omit<PrintOptions, 'project'>,
  title?: string,
) {
  const sections = projects.map((project) => {
    const plan = options.fullLength
      ? calculateFullLengthBraceletPlan(project)
      : calculateRepeatPlan(project, options.repeats);
    return { project, pages: printSheets(plan, { ...options, project }) };
  });
  const pages: React.ReactNode[] = [];
  if (title) {
    const pdfTheme: PdfTheme = options.pdfTheme ?? (options.monochrome ? 'mono' : 'light');
    const isDark = pdfTheme === 'dark';
    const isMono = pdfTheme === 'mono';
    const tocClass = isDark ? 'pdf-sheet pdf-dark' : 'pdf-sheet';
    const tocAccent = isDark ? '#F2A900' : isMono ? '#222' : '#15585d';
    const perSheet = 8;
    const count = Math.ceil(sections.length / perSheet);
    let start = count + 1;
    for (let i = 0; i < count; i += 1) {
      pages.push(
        <article key={'index' + i} className={tocClass} style={{ '--pdf-accent': tocAccent } as React.CSSProperties}>
          <header className="pdf-header">
            <div className="pdf-header-main">
              <div className="pdf-header-top"><b>İLMEK ATÖLYESİ</b><span>Desen kitapçığı</span></div>
              <h1>{title}</h1>
              <p>{sections.length} desen</p>
            </div>
          </header>
          <div className="pdf-body">
            <div className="pdf-subhead"><h2>İçindekiler</h2><span>Başlangıç sayfası</span></div>
            {sections.slice(i * perSheet, (i + 1) * perSheet).map(({ project, pages: secPages }, j) => {
              const pageNum = start;
              start += secPages.length;
              return (
                <div key={project.id} className="pdf-entry">
                  <MiniPattern project={project} mono={isMono} />
                  <b>{i * perSheet + j + 1}. {project.title}</b>
                  <span>{project.patternType === 'alpha' ? 'Alpha' : 'Normal'}</span>
                  <strong>{pageNum}</strong>
                </div>
              );
            })}
          </div>
          <footer><span>{title}</span><PageNumber /></footer>
        </article>,
      );
    }
  }
  for (const section of sections) pages.push(...section.pages);
  return pages.map((page, i) => <Page.Provider key={i} value={(i + 1) + ' / ' + pages.length}>{page}</Page.Provider>);
}

export async function exportPatternPdf(pages: React.ReactNode[], title: string) {
  const host = document.createElement('div');
  host.id = 'pattern-print';
  host.setAttribute('aria-hidden', 'true');
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    flushSync(() => root.render(pages));
    await document.fonts.ready;
    if (!window.ilmekDesktop?.isDesktop) {
      window.print();
      return;
    }
    const bytes = await window.ilmekDesktop.printPatternPdf();
    const filename = slugifyFilename(title, 'pdf');
    const saved = await downloadExportResult({
      blob: new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
      filename,
      mimeType: 'application/pdf',
    });
    if (saved) return filename;
  } finally {
    root.unmount();
    host.remove();
  }
}
