import {useEffect,useMemo,useState} from 'react';
import {Download,ChevronLeft,ChevronRight,ArrowUp,ArrowDown} from 'lucide-react';
import {downloadExportResult,exportHighResPng,slugifyFilename} from '../../core/exporter/pngExporter';
import {exportVectorSvg} from '../../core/exporter/svgExporter';
import {calculateFullLengthBraceletPlan} from '../../core/wristSizing';
import {getProjectRepeatCount,useProjectStore} from '../../store/useProjectStore';
import type {ExportStaticOptions} from '../../types/bracelet';
import {BraceletViewer} from '../three/BraceletViewer';
import type {Viewer} from '../three/model';
import {patternDocument,exportPatternPdf} from './PatternPdf';
import type {PdfTheme} from './PdfPatternDiagram';
import {ThemedSelect} from '../ui/ThemedSelect';
import './export.css';

const flags={includeTitle:'Proje başlığı',includeLegend:'Renk tablosu',includeYarnGuide:'İp rehberi',includeGrid:'Izgara',includeArrows:'Yön okları',realistic:'Gerçekçi ip dokusu'};
const formats=['PNG','SVG','PDF'] as const;
const pdfThemes: ReadonlyArray<{ id: PdfTheme; label: string }> = [
  { id: 'light', label: 'Açık' },
  { id: 'dark', label: 'Koyu' },
  { id: 'mono', label: 'Siyah beyaz' },
];
const lengthOptions = [
  { value: '0', label: 'Tam bilek boyu' },
  ...Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `${i + 1} tekrar` })),
];
const scaleOptions = [1, 2, 3, 4].map((i) => ({ value: String(i), label: `${i}×` }));
const backgroundOptions: ReadonlyArray<{ value: ExportStaticOptions['background']; label: string }> = [
  { value: 'parchment', label: 'Açık' },
  { value: 'obsidian', label: 'Koyu' },
  { value: 'theme', label: 'Uygulama teması' },
  { value: 'transparent', label: 'Şeffaf' },
];

export function ExportStudio(){
  const project=useProjectStore(s=>s.project);
  const list=useProjectStore(s=>s.projectsList);
  const theme=useProjectStore(s=>s.theme);
  const full=useProjectStore(s=>s.previewFullLength);
  const [format,setFormat]=useState<typeof formats[number]>('PNG');
  const [photo,setPhoto]=useState(false);
  const [viewer,setViewer]=useState<Viewer|null>(null);
  const [book,setBook]=useState(false);
  const [title,setTitle]=useState('Desen kitapçığım');
  const [selected,setSelected]=useState([project.id]);
  const [pdfTheme,setPdfTheme]=useState<PdfTheme>('light');
  const [length,setLength]=useState(full?0:getProjectRepeatCount(project));
  const [page,setPage]=useState(0);
  const [zoom,setZoom]=useState(false);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('');
  const [preview,setPreview]=useState('');
  const [settings,setSettings]=useState<ExportStaticOptions>({
    scale:2,theme,background:'parchment',repeatCount:1,includeTitle:true,includeLegend:true,includeGrid:true,includeYarnGuide:true,includeArrows:true,realistic:false,
  });
  const pdf=format==='PDF', image3D=format==='PNG' && photo, booklet=pdf && book;
  const all=useMemo(()=>[project,...list.filter(p=>p.id!==project.id)],[project,list]);
  const doc=useMemo(()=>{
    if(!pdf)return {pages:[]};
    const projects=booklet?selected.flatMap(id=>all.filter(p=>p.id===id)):[project];
    try{
      return {
        pages: patternDocument(
          projects,
          {
            monochrome: pdfTheme === 'mono',
            pdfTheme,
            fullLength: !length,
            repeats: length || 1,
            includeArrows: settings.includeArrows,
            includeGrid: settings.includeGrid,
            includeLegend: settings.includeLegend,
            includeYarnGuide: settings.includeYarnGuide,
          },
          booklet ? title.trim() || 'Desen kitapçığı' : undefined,
        ),
      };
    }catch(e){return {pages:[],error:(e as Error).message}}
  },[pdf,booklet,selected,all,project,pdfTheme,length,title,settings.includeArrows,settings.includeGrid,settings.includeLegend,settings.includeYarnGuide]);
  const source=useMemo(()=>length?project:calculateFullLengthBraceletPlan(project).fullProject,[project,length]);
  const options=useMemo(()=>({...settings,theme,repeatCount:length||1}),[settings,theme,length]);
  const last=doc.pages.length-1;
  const index=Math.max(0,Math.min(last,page));
  useEffect(()=>{setPage(0);setZoom(false);setStatus('')},[format,photo,book,selected,length]);
  useEffect(()=>{
    if(pdf||image3D)return;
    let stale=false,url='';
    setPreview('');
    const timer=setTimeout(async()=>{
      try {
        const result=await (format==='SVG'?exportVectorSvg:exportHighResPng)(source,{...options,scale:1});
        if(!stale){url=URL.createObjectURL(result.blob);setPreview(url)}
      }catch{if(!stale)setStatus('Önizleme oluşturulamadı. Tekrar sayısını azaltmayı deneyin.')}
    },120);
    return ()=>{stale=true;clearTimeout(timer);if(url)URL.revokeObjectURL(url)};
  },[source,options,format,pdf,image3D]);

  async function save(){
    setBusy(true);setStatus('');
    try{
      if(pdf){
        const name=await exportPatternPdf(doc.pages,booklet?title.trim()||'Desen kitapçığı':project.title);
        if(name)setStatus(name+' kaydedildi.');
      }else{
        const result=image3D?{blob:await viewer!.photo(),mimeType:'image/png',filename:slugifyFilename(project.title+'-3b','png')}:
          await (format==='SVG'?exportVectorSvg:exportHighResPng)(source,options);
        if(await downloadExportResult(result))setStatus(result.filename+' kaydedildi.');
      }
    }catch(e){setStatus((e as Error).message||'Kayıt tamamlanamadı.')}
    finally{setBusy(false)}
  }
  function reorder(i:number,delta:number){
    const ids=[...selected];
    ids.splice(i+delta,0,...ids.splice(i,1));
    setSelected(ids);
  }
  const ordered=[...selected,...all.map(p=>p.id).filter(id=>!selected.includes(id))];
  return <div className="out">
    <fieldset disabled={busy} className="out-side">
      <div className="out-settings">
        <h3>Dosya biçimi</h3>
        <div className="out-row">{formats.map(f=><button key={f} aria-pressed={f===format} onClick={()=>setFormat(f)}>{f}</button>)}</div>
        {format==='PNG' && <div className="out-row"><button aria-pressed={!photo} onClick={()=>setPhoto(false)}>Şablon</button><button aria-pressed={photo} onClick={()=>setPhoto(true)}>3B bileklik</button></div>}
        {pdf && <div className="out-row"><button aria-pressed={!book} onClick={()=>setBook(false)}>Tek desen</button><button aria-pressed={book} onClick={()=>setBook(true)}>Desen kitapçığı</button></div>}
        {image3D?<p>Önizlemede bilekliği döndürün ve arka planı seçin. PNG görselinin uzun kenarı 2560 piksel olur.</p>:<>
          <label className="out-select-row">Uzunluk<ThemedSelect ariaLabel="Uzunluk" value={String(length)} options={lengthOptions} onChange={(v) => setLength(+v)} className="out-select" /></label>
          {pdf?<>
            <h3>PDF teması</h3>
            <div className="out-row">
              {pdfThemes.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={pdfTheme === t.id}
                  onClick={() => setPdfTheme(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <h3>PDF içeriği</h3>
            <label><input type="checkbox" checked={settings.includeArrows} onChange={()=>setSettings({...settings,includeArrows:!settings.includeArrows})}/> Yön okları</label>
            <label><input type="checkbox" checked={settings.includeGrid} onChange={()=>setSettings({...settings,includeGrid:!settings.includeGrid})}/> Izgara çizgileri</label>
            <label><input type="checkbox" checked={settings.includeLegend} onChange={()=>setSettings({...settings,includeLegend:!settings.includeLegend})}/> Renk anahtarı</label>
            <label><input type="checkbox" checked={settings.includeYarnGuide} onChange={()=>setSettings({...settings,includeYarnGuide:!settings.includeYarnGuide})}/> İp ve kesim listesi</label>
          </>:<>
            {format==='PNG' && <label className="out-select-row">Çözünürlük<ThemedSelect ariaLabel="Çözünürlük" value={String(settings.scale)} options={scaleOptions} onChange={(v) => setSettings({...settings, scale: +v as ExportStaticOptions['scale']})} className="out-select" /></label>}
            <label className="out-select-row">Arka plan<ThemedSelect ariaLabel="Arka plan" value={settings.background} options={backgroundOptions} onChange={(v) => setSettings({...settings, background: v})} className="out-select" /></label>
            <h3>Şablon içeriği</h3>
            {(Object.keys(flags) as (keyof typeof flags)[]).filter(k=>k!=='realistic'||format==='PNG').map(k=>
              <label key={k}><input type="checkbox" checked={settings[k]} onChange={()=>setSettings({...settings,[k]:!settings[k]})}/> {flags[k]}</label>)}
          </>}
        </>}
        {booklet && <>
          <input type="text" aria-label="Kitapçık başlığı" value={title} maxLength={55} onChange={e=>setTitle(e.target.value)}/>
          <h3>Desenler · {selected.length} seçili</h3>
          {ordered.map((id,i)=>{
            const p=all.find(item=>item.id===id);
            if(!p)return null;
            const checked=selected.includes(id);
            return <div className="out-item" key={id}>
              <label title={p.title}><input type="checkbox" checked={checked} onChange={()=>setSelected(checked?selected.filter(v=>v!==id):[...selected,id])}/> {p.title}</label>
              {checked && <><button title="Yukarı taşı" disabled={!i} onClick={()=>reorder(i,-1)}><ArrowUp size={14}/></button><button title="Aşağı taşı" disabled={i===selected.length-1} onClick={()=>reorder(i,1)}><ArrowDown size={14}/></button></>}
            </div>
          })}
        </>}
      </div>
      <footer>{status && <p role="status">{status}</p>}
        <button disabled={image3D?!viewer:pdf?!doc.pages.length:!preview} onClick={save}><Download size={16}/>{busy?'Hazırlanıyor…':format+' kaydet'}</button>
      </footer>
    </fieldset>
    <section className="out-stage">
      <header><strong>{booklet?title:project.title}</strong>
        {pdf && last>=0 && <><button disabled={!index} onClick={()=>setPage(index-1)} aria-label="Önceki sayfa"><ChevronLeft size={15}/></button>
        <span>{index+1} / {last+1}</span><button disabled={index===last} onClick={()=>setPage(index+1)} aria-label="Sonraki sayfa"><ChevronRight size={15}/></button></>}
        {!image3D && <button onClick={()=>setZoom(!zoom)}>{zoom?'Sığdır':'Yakınlaştır'}</button>}
      </header>
      {image3D?<BraceletViewer onReady={setViewer} busy={busy}/>:<div key={index} className="out-canvas" data-zoom={zoom}>
        {pdf ? last<0?<p>{doc.error||'Kitapçık için bir desen seçin.'}</p>:<div className="pdf-preview">{doc.pages[index]}</div>:
          preview?<img alt="Çıktı önizlemesi" src={preview}/>:<p>Önizleme hazırlanıyor…</p>}
      </div>}
    </section>
  </div>;
}
