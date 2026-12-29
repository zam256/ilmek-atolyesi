import { useEffect, useMemo, useRef, useState } from 'react';
import { Expand, Minus, Pause, Play, Plus, RotateCcw, X } from 'lucide-react';
import { getProjectRepeatCount, getProjectSizing, useProjectStore } from '../../store/useProjectStore';
import { ThemedSelect } from '../ui/ThemedSelect';
import { ColorSwatchButton } from '../studio/ColorPalettePicker';
import { loadViewer, modelFor, type SceneOptions, type Viewer } from './model';
import './viewer.css';

const defaults: SceneOptions = {
  form: 'Halka', fiber: 'Muline', skin: '#c98965', quality: 'Orta', backdrop: 'Stüdyo',
};

export function BraceletViewer({onReady, busy=false}: {onReady?:(viewer:Viewer|null)=>void; busy?:boolean}) {
  const project = useProjectStore(s => s.project);
  const canvas = useRef<HTMLCanvasElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [viewer, setViewer] = useState<Viewer>();
  const [options, setOptions] = useState(defaults);
  const [cm, setCm] = useState(getProjectSizing(project).wristCm);
  const [wide, setWide] = useState(false);
  const [spin, setSpin] = useState(false);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const model = useMemo(() => modelFor({ ...project, repeatCount: getProjectRepeatCount(project) }, options.form, cm),
    [project, cm, options.form]);

  useEffect(() => {
    let disposed = false;
    let instance: Viewer | undefined;
    loadViewer().then(module => {
      if (disposed) return;
      instance = module.createViewer(canvas.current!);
      setViewer(instance);
    }).catch(() => setError('3B görünüm açılamadı. WebGL 2 desteğini kontrol edin.'));
    return () => { disposed = true; instance?.dispose(); };
  }, []);
  useEffect(() => {
    const el = dialog.current!;
    if (wide) el.showModal();
    else el.show();
    return () => el.close();
  }, [wide]);
  useEffect(() => {
    if (!viewer || busy) return;
    setReady(false);
    const id = window.setTimeout(() => {
      try { viewer.update(model, options); setReady(true); }
      catch { setError('Model çizilemedi. Daha düşük kaliteyi deneyin.'); }
    }, 60);
    return () => clearTimeout(id);
  }, [viewer, model, options, busy]);
  useEffect(() => viewer?.spin(spin), [spin, viewer]);

  useEffect(()=>{
    onReady?.(ready ? viewer ?? null : null);
    return ()=>onReady?.(null);
  },[onReady,ready,viewer]);

  function select(key: 'fiber' | 'quality' | 'backdrop', label: string, choices: string[]) {
    return (
      <label className="b3-select-row">
        <span>{label}</span>
        <ThemedSelect
          ariaLabel={label}
          value={options[key]}
          options={choices.map((name) => ({ value: name, label: name }))}
          onChange={(next) => setOptions({ ...options, [key]: next })}
          portalContainer={wide ? dialog.current : undefined}
          className="b3-select"
        />
      </label>
    );
  }
  return <dialog ref={dialog} className="b3" aria-label="3B bileklik" data-wide={wide}
    onKeyDown={event => { if (wide || busy) event.stopPropagation(); }}
    onCancel={event => { event.preventDefault(); if (!busy) setWide(false); }}>
    <div className="b3-stage">
      <canvas ref={canvas} aria-label="Üç boyutlu bileklik" />
      <button className="b3-expand" disabled={!!busy} onClick={() => setWide(!wide)}>
        {wide ? <X size={15}/> : <Expand size={14}/>}{wide ? 'Küçült' : 'Büyüt'}
      </button>
      <fieldset disabled={!!busy || !ready} className="b3-tools">
        <button title="Uzaklaştır" onClick={() => viewer?.zoom(.8)}><Minus size={15}/></button>
        <button title="Yakınlaştır" onClick={() => viewer?.zoom(1.25)}><Plus size={15}/></button>
        <button title="Açıyı sıfırla" onClick={() => viewer?.reset()}><RotateCcw size={15}/></button>
        <button title={spin ? 'Durdur' : 'Otomatik döndür'} aria-pressed={spin} onClick={() => setSpin(!spin)}>
          {spin ? <Pause size={15}/> : <Play size={15}/>}
        </button>
      </fieldset>
      {(error || busy || !viewer) && <p role="status">{error || (busy ? 'PNG hazırlanıyor…' : 'Model hazırlanıyor…')}</p>}
    </div>
    <fieldset disabled={!!busy} className="b3-controls">
      {wide && <h2>3B Görünüm</h2>}
      <div className="b3-row">{(['Düz','Halka','Bilekte'] as const).map(form =>
        <button key={form} aria-pressed={options.form === form} onClick={() => setOptions({...options, form})}>{form}</button>)}</div>
      <small>{model.rows} sıra · {model.stitches.length} düğüm · ≈ {model.length} cm</small>
      {options.form !== 'Düz' && <label>Bilek çevresi <output>{cm} cm</output>
        <input type="range" min="10" max="26" step=".5" value={cm} onChange={e => setCm(+e.target.value)}/>
      </label>}
      {options.form === 'Bilekte' && (
        <div className="b3-select-row">
          <span>Ten rengi</span>
          <ColorSwatchButton
            ariaLabel="Ten rengi"
            value={options.skin}
            showHex
            hideNameInput
            portalContainer={wide ? dialog.current : undefined}
            className="b3-select"
            onChange={(nextHex) => setOptions({ ...options, skin: nextHex })}
          />
        </div>
      )}
      {select('fiber','İp türü',['Muline','Mumlu','Naylon','Metalik'])}
      {select('backdrop','Arka plan',['Stüdyo','Beyaz','Ahşap','Kumaş','Şeffaf'])}
      {select('quality','Kalite',['Düşük','Orta','Yüksek'])}
      <small>Sürükleyerek döndürün. Tekerlekle yakınlaşın. Sağ tuşla kaydırın.</small>
      {wide && <small>{options.form === 'Düz' ? 'Stüdyo tekrar sayısı kullanılır.' :
        'Desen bilek çevresine göre tekrarlanır veya kısaltılır. Ölçü değişikliği yalnızca önizlemeye uygulanır.'}</small>}
    </fieldset>
  </dialog>;
}
