import {useEffect, useRef, useState} from 'react';
import {Mic,Settings2,Volume2,Repeat2} from 'lucide-react';
import {commands,instruction,listen,narrator,numberWords,parseCommand} from '../../core/voice';
import type {AlphaKnotCell,NormalKnotResult} from '../../types/bracelet';
import {useProjectStore} from '../../store/useProjectStore';

interface Props {
  knot?:AlphaKnotCell|NormalKnotResult;
  base:string;
  done:number;
  row:number;
  position:number;
  total:number;
  nextRow:number;
  move:(n:number)=>void;
  blocked:boolean;
}
export function VoiceAssistant({knot,base,done,row,position,total,nextRow,move,blocked}:Props){
  const [voice,setVoice]=useState(false);
  const [mic,setMic]=useState('Kapalı');
  const [paused,setPaused]=useState(false);
  const [talking,setTalking]=useState(false);
  const [message,setMessage]=useState('');
  const [wake,setWake]=useState(false);
  const [colors,setColors]=useState(true);
  const [announce,setAnnounce]=useState(true);
  const [level,setLevel]=useState('Orta');
  const [speed,setSpeed]=useState(1);
  const [volume,setVolume]=useState(.9);
  const audio=useRef<ReturnType<typeof narrator>|null>(null);
  const listener=useRef<ReturnType<typeof listen>|null>(null);
  const confirmUntil=useRef(0);
  const settings=useRef<HTMLDialogElement>(null);
  const active=useProjectStore(s=>s.activeTab==='preview');
  const command=useRef<(text:string)=>void>(()=>{});
  const lastRow=useRef(row);
  const current=()=>!knot?['örme tamamlandı']:[
    ...(level==='Uzman'?[]:['sıra',...numberWords(row+1),'düğüm',...numberWords(position+1)]),
    ...instruction(knot,level,colors,base)];
  function stop(){
    audio.current?.stop();
    setTalking(false);
    listener.current?.mute(false);
  }
  function say(words:string[]){
    listener.current?.mute(true);
    setTalking(true);
    const finish=()=>{setTalking(false);listener.current?.mute(false)};
    audio.current??=narrator();
    void audio.current.speak(words,speed,volume,finish).catch(()=>{
      setMessage('Ses dosyası açılamadı');finish();
    });
  }
  function closeMic(){
    listener.current?.close();
    listener.current=null;
    confirmUntil.current=0;
    setMic('Kapalı');setPaused(false);setMessage('');
  }
  function toggleMic(){
    if(listener.current) return closeMic();
    setMessage('');
    setMic('Yükleniyor…');
    listener.current=listen(text=>command.current(text),()=>setMic('Dinliyor'),()=>{
      closeMic();setMessage('Mikrofon veya model açılamadı');
    });
    listener.current.mute(talking);
  }
  command.current=text=>{
    const cmd=parseCommand(text,wake);
    if(!cmd || blocked || !active || (paused && cmd!=='başla')) return;
    const confirmed=Date.now()<confirmUntil.current;
    confirmUntil.current=0;
    setMessage(cmd);
    switch(cmd){
      case 'dur': setPaused(true);say(['duraklatıldı']);break;
      case 'başla': setPaused(false);setVoice(true);if(voice)say(current());break;
      case 'geri': move(Math.max(0,done-1));break;
      case 'sırayı bitir': if(knot)move(nextRow);break;
      case 'tamam':case 'devam':case 'yaptım':if(knot)move(done+1);break;
      case 'hangi sıra':say(['sıra',...numberWords(row+1)]);break;
      case 'ne kadar kaldı':say([...numberWords(total-done),'düğüm','kaldı']);break;
      case 'yavaş konuş':setSpeed(v=>Math.max(.6,v-.1));break;
      case 'hızlı konuş':setSpeed(v=>Math.min(1.6,v+.1));break;
      case 'baştan başla':
        confirmUntil.current=Date.now()+12000;
        say(['yeniden başlamak için onayla de']);break;
      case 'onayla': if(confirmed)move(0);break;
      case 'iptal':say(['iptal edildi']);break;
      default:say(current());
    }
  };
  useEffect(()=>()=>{listener.current?.close();audio.current?.close()},[]);
  useEffect(()=>{
    if(!active || blocked){stop();closeMic();setVoice(false)}
  },[active,blocked]);
  useEffect(()=>{
    confirmUntil.current=0;
    const completed=lastRow.current<row;
    lastRow.current=row;
    if(voice && !paused && active && !blocked)
      say([...(announce && completed?['sıra','tamamlandı']:[]),...current()]);
    else stop();
  },[done,voice]);
  const cls='focus-ring flex items-center gap-1 rounded-lg border border-[var(--border-strong)] px-2 py-1.5 text-xs cursor-pointer hover:border-[var(--amber)] aria-pressed:bg-[var(--petrol)] aria-pressed:text-white';
  return <div className="flex shrink-0 items-center gap-1">
    <button className={cls} aria-pressed={voice} title="Sesli anlatımı aç veya kapat" onClick={()=>{setPaused(false);setVoice(!voice)}}><Volume2 size={15}/>Anlatım</button>
    <button className={cls} aria-pressed={mic!=='Kapalı'} title="Sesli komutlar için mikrofonu aç veya kapat" onClick={toggleMic}><Mic size={15}/>{paused?'Duraklatıldı':talking?'Konuşuyor':mic}</button>
    <button className={cls} title="Talimatı tekrar söyle" onClick={()=>say(current())}><Repeat2 size={15}/></button>
    <button className={cls} title="Sesli örme ayarları" onClick={()=>settings.current?.showModal()}><Settings2 size={15}/></button>
    <dialog ref={settings} aria-label="Sesli örme ayarları" className="m-auto w-[420px] max-h-[90vh] overflow-auto rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-6 text-sm text-[var(--text)] backdrop:bg-black/60">
      <div className="flex flex-col gap-4">
        <h3 className="font-display text-lg font-semibold">Sesli örme asistanı</h3>
        <label>Anlatım <select className="float-right bg-[var(--elevated)]" value={level} onChange={e=>setLevel(e.target.value)}>{['Başlangıç','Orta','Uzman'].map(v=><option key={v}>{v}</option>)}</select></label>
        <label>Hız ×{speed.toFixed(1)} <input className="float-right" type="range" min=".6" max="1.6" step=".1" value={speed} onChange={e=>setSpeed(+e.target.value)}/></label>
        <label>Ses %{Math.round(volume*100)} <input className="float-right" type="range" min="0" max="1" step=".05" value={volume} onChange={e=>setVolume(+e.target.value)}/></label>
        <label><input type="checkbox" checked={colors} onChange={e=>setColors(e.target.checked)}/> Yaklaşık renk adlarını söyle</label>
        <label><input type="checkbox" checked={announce} onChange={e=>setAnnounce(e.target.checked)}/> Sıra sonunu bildir</label>
        <label><input type="checkbox" checked={wake} onChange={e=>setWake(e.target.checked)}/> Komuttan önce “Asistan” demeyi gerektir</label>
        <p>Mikrofon ve anlatım ayrı açılır. Ses cihazda işlenir, kaydedilmez. “Dur” sonrasında mikrofon “Başla” komutunu bekler.</p>
        <p className="text-xs leading-5 text-[var(--muted)]">{commands.join(' · ')}</p>
        <button className={cls} onClick={()=>settings.current?.close()}>Kapat</button>
      </div>
    </dialog>
    {message && <span role="status" className="absolute left-3 top-full z-10 rounded-lg bg-[var(--panel)] px-2 text-xs text-[var(--amber-text)]">{message}</span>}
  </div>;
}
