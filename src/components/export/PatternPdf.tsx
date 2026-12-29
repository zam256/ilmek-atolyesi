import { createContext, useContext } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { computeNormalPattern } from '../../core/normalEngine';
import { calculateFullLengthBraceletPlan, calculateRepeatPlan, TENSION_PRESETS } from '../../core/wristSizing';
import { getContrastArrowColor } from '../../core/yarnShader';
import { downloadExportResult, slugifyFilename } from '../../core/exporter/pngExporter';
import { getSwatchLetter } from '../../data/palettes';
import type { BraceletProject, FullLengthBraceletPlan } from '../../types/bracelet';
import './patternPdf.css';

interface PrintOptions {
  project: BraceletProject;
  repeats: number;
  fullLength: boolean;
  monochrome: boolean;
}

const Page = createContext('');
function PageNumber(){return <b>{useContext(Page)}</b>}

function MiniPattern({project,mono}:{project:BraceletProject;mono:boolean}){
  const paths=new Map<string,string>();
  const draw=(x:number,y:number,hex:string,shape:string)=>{
    paths.set(hex,(paths.get(hex)??'')+'M'+x+' '+y+shape);
  };
  let rows=0, width=0;
  if(project.patternType==='alpha' && project.alpha){
    const a=project.alpha;
    rows=a.rows; width=a.cols;
    const colors=new Map(project.palette.map(c=>[c.id,c.hex]));
    a.grid.forEach((r,i)=>r.forEach((id,j)=>draw(i,width-j-1,colors.get(id)??'#888','h1v1h-1z')));
  }else if(project.normal){
    const n=computeNormalPattern(project.normal,project.palette);
    rows=n.rows+1; width=n.stringCount;
    n.knots.forEach(row=>row.forEach(k=>draw(k.row,width-k.leftCol-1,k.winnerHex,'l1 -1 1 1 -1 1z')));
  }
  return <svg width="100%" height="100%" viewBox={'0 0 '+rows+' '+width} style={{filter:mono?'grayscale(1)':undefined}}>
    {[...paths].map(([hex,d])=><path key={hex} fill={hex} d={d}/>)}
  </svg>;
}

function decimal(value: number) {
  return value.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
}

function printSheets(plan: FullLengthBraceletPlan, options: PrintOptions) {
  const { fullProject, strandCuts, colorTotals, targetRows } = plan;
  const { palette, patternType, normal, alpha } = fullProject;
  const normalPattern = patternType === 'normal' && normal ? computeNormalPattern(normal, palette) : null;
  const columns = normalPattern?.stringCount ?? alpha?.cols ?? 0;
  const labels = new Map(palette.map((swatch, i) => [swatch.id, getSwatchLetter(i)]));
  const colors = new Map(palette.map(swatch => [swatch.id, swatch]));
  const rowHeight = (count: number) => Math.min(10, 189 / count);
  const accent = options.monochrome ? '#222' : '#15585d';
  const pages: React.ReactNode[] = [];

  function chip(id: string, knot?: string) {
    const hex = colors.get(id)?.hex;
    if (!hex) throw new Error('Şablonda palete ait olmayan bir ip rengi var.');
    const style = options.monochrome ? undefined : { backgroundColor: hex, color: getContrastArrowColor(hex) };
    return <b className="pdf-chip" style={style}>{labels.get(id)}{knot && <small>{knot}</small>}</b>;
  }

  // Budget one line per item and two per section heading. Repeat headings on continuation sheets.
  const shopping = colorTotals.map(item => (
    <div className="pdf-line" key={item.colorId}>
      {chip(item.colorId)}
      <strong>{item.name}</strong>
      <span>{item.code}</span>
      <span>{item.hex}</span>
      <span>{decimal(item.estimatedMeters)} m</span>
      <span>{Math.ceil(item.estimatedMeters / 8)} çile</span>
    </div>
  ));
  // Alpha warp threads share one color and cut length. Keep the starting order
  // of individual Normal strands visible, even when their colors match.
  const warp = strandCuts.filter(item => item.role === 'base');
  const cuts = strandCuts.filter(item => item.role !== 'base' || item === warp[0]).map(item => (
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
    pages.push(<div className="pdf-list">
      {lines}
      {strandCuts.some(item => item.cutLengthCm > 800) && (
        <p>8 metreyi aşan ipler için aynı renkte ek ip hazırlayın.</p>
      )}
    </div>);
    lines = [];
    available = 24;
  }
  function list(title: string, detail: string, items: React.ReactNode[]) {
    for (let start = 0; start < items.length;) {
      if (available < 3) finishList();
      const part = items.slice(start, start + available - 2);
      lines.push(
        <section key={title}>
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

  const pageCount = Math.ceil(targetRows / 26);
  const perPage = Math.ceil(targetRows / pageCount);
  for (let first = 0; first < targetRows; first += perPage) {
    const end = Math.min(targetRows, first + perPage);
    const startingColors = normalPattern?.rowStates[first];
    pages.push(
      <section className={columns > 32 ? 'pdf-chart pdf-wide' : 'pdf-chart'}>
        <div className="pdf-subhead">
          <h2>Örme çizelgesi</h2>
          <strong>Sıra {first + 1}–{end} / {targetRows}</strong>
        </div>
        {normalPattern ? (
          <p>Harf aktif ipi gösterir. FK ileri · BK geri · FBK ileri-geri · BFK geri-ileri</p>
        ) : (
          <p>Çözgü rengi {labels.get(alpha!.baseColorId)} · Her sırayı ok yönünde, hücredeki harfin rengiyle ör.</p>
        )}
        <div className="pdf-row pdf-start">
          <small>{startingColors ? 'İp' : 'Sütun'}</small>
          <div className="pdf-cells">
            {Array.from({ length: columns }, (_, i) => (
              <span key={i}>{i + 1}{startingColors && chip(startingColors[i])}</span>
            ))}
          </div>
          <small>Bitti</small>
        </div>
        {Array.from({ length: end - first }, (_, index) => {
          const r = first + index;
          return (
            <div key={r} className="pdf-row" style={{ height: `${rowHeight(end - first)}mm` }}>
              <strong>{r + 1}{!normalPattern && (r % 2 ? ' ←' : ' →')}</strong>
              <div className="pdf-cells" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
                {normalPattern ? normalPattern.knots[r].map(knot => (
                  <span key={knot.idx} style={{ gridColumn: `${knot.leftCol + 1} / span 2` }}>
                    {chip(knot.winnerColorId, knot.knotType)}
                  </span>
                )) : alpha!.grid[r].map((id, i) => <span key={i}>{chip(id)}</span>)}
              </div>
              <i className="pdf-box" />
            </div>
          );
        })}
      </section>,
    );
  }

  return pages.map((content, index) => (
    <article className="pdf-sheet" key={index} style={{ '--pdf-accent': accent } as React.CSSProperties}>
      <header>
        <div><b>İLMEK ATÖLYESİ</b><span>{normalPattern ? 'Normal' : 'Alpha'} · {options.fullLength ? 'Tam boy' : `${options.repeats} tekrar`}</span></div>
        <h1 style={{ fontSize: fullProject.title.length > 48 ? '12pt' : '17pt' }}>{fullProject.title}</h1>
        <p>{columns} {normalPattern ? 'ip' : 'sütun'} · {targetRows} sıra · {plan.totalKnots} düğüm · Tahmini uzunluk {decimal(plan.actualLengthCm)} cm</p>
      </header>
      {content}
      <footer>
        <span>{index === 0 ? 'İp miktarları tahminidir. Örme sıklığına göre değişebilir.' : fullProject.title}</span>
        <PageNumber/>
      </footer>
    </article>
  ));
}

export function patternDocument(projects: BraceletProject[], options: Omit<PrintOptions,'project'>, title?:string) {
  const sections=projects.map(project=>{
    const plan=options.fullLength ? calculateFullLengthBraceletPlan(project) : calculateRepeatPlan(project,options.repeats);
    return {project,pages:printSheets(plan,{...options,project})};
  });
  const pages:React.ReactNode[]=[];
  if(title){
    const perSheet=8;
    const count=Math.ceil(sections.length/perSheet);
    let start=count+1;
    for(let i=0;i<count;i++){
      pages.push(<article key={'index'+i} className="pdf-sheet" style={{'--pdf-accent':options.monochrome?'#222':'#15585d'} as React.CSSProperties}>
        <header><div><b>İLMEK ATÖLYESİ</b><span>Desen kitapçığı</span></div><h1>{title}</h1><p>{sections.length} desen</p></header>
        <div className="pdf-subhead"><h2>İçindekiler</h2><span>Başlangıç sayfası</span></div>
        {sections.slice(i*perSheet,(i+1)*perSheet).map(({project,pages},j)=>{
          const page=start;
          start+=pages.length;
          return <div key={project.id} className="pdf-entry"><MiniPattern project={project} mono={options.monochrome}/><b>{i*perSheet+j+1}. {project.title}</b><span>{project.patternType==='alpha'?'Alpha':'Normal'}</span><strong>{page}</strong></div>
        })}
        <footer><span>{title}</span><PageNumber/></footer>
      </article>);
    }
  }
  for(const section of sections) pages.push(...section.pages);
  return pages.map((page,i)=><Page.Provider key={i} value={(i+1)+' / '+pages.length}>{page}</Page.Provider>);
}

export async function exportPatternPdf(pages:React.ReactNode[], title:string) {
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
