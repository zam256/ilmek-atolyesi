import type {AlphaKnotCell, NormalKnotResult} from '../types/bracelet';
import {hexToRgb} from './yarnShader';

export const commands = ['devam','tamam','yaptım','geri','tekrar','tekrar söyle','sırayı bitir',
  'hangi ip','hangi sıra','ne kadar kaldı','yavaş konuş','hızlı konuş','dur','başla','baştan başla','onayla','iptal'];
export function parseCommand(text: string, wake: boolean) {
  if (wake && !text.startsWith('asistan ')) return '';
  const cmd = text.replace(/^asistan /, '');
  return commands.includes(cmd) ? cmd : '';
}
export function numberWords(n: number): string[] {
  if (n <= 20 || (n < 100 && n%10===0)) return [String(n)];
  const base = n>=1000 ? 1000 : n>=100 ? 100 : 10;
  const head = Math.floor(n/base);
  const prefix = base===10 ? [String(head*10)] : [...(head===1 ? [] : numberWords(head)),base===100 ? 'yüz':'bin'];
  return n%base ? [...prefix,...numberWords(n%base)] : prefix;
}
const palette: Record<string,string> = {
  siyah:'#181818', beyaz:'#ffffff', krem:'#fff0ce', gri:'#888888', lacivert:'#132A59', mavi:'#2771cf',
  kırmızı:'#d52021', sarı:'#ffdf23', yeşil:'#309443', mor:'#8837aa', pembe:'#ee82ab', turuncu:'#ef7624',
  kahverengi:'#744323', turkuaz:'#31babc','petrol mavisi':'#1f5e6b',kehribar:'#f2a900',fildişi:'#f6ebcb',
  bordo:'#791b37',bej:'#dfceaf',altın:'#e9b32f',
};
function color(hex: string) {
  const a = hexToRgb(hex);
  let best = Infinity, name = '';
  for (const [key,code] of Object.entries(palette)) {
    const b = hexToRgb(code);
    const d = (a.r-b.r)**2 + (a.g-b.g)**2 + (a.b-b.b)**2;
    if (d<best) { name=key; best=d; }
  }
  return name;
}
export function instruction(k: AlphaKnotCell | NormalKnotResult, level: string, colors: boolean, base: string) {
  const shade = (hex: string) => colors ? [color(hex)] : [];
  if (!('knotType' in k)) {
    return [...(level==='Uzman'?[]:['sütun',...numberWords(k.col+1),'atkı']),...shade(k.hex),
      k.direction==='R'?'soldan sağa':'sağdan sola',...(level==='Başlangıç'?['çözgü',...shade(base)]:[])];
  }
  const left = k.winnerStringIndex===k.leftStringIndex;
  const brief = {FK:'ileri',BK:'geri',FBK:'ileri geri',BFK:'geri ileri'};
  const full = {FK:'iki ileri bağ at',BK:'iki geri bağ at',FBK:'bir ileri ardından bir geri bağ at',BFK:'bir geri ardından bir ileri bağ at'};
  const active = [left?'sol':'sağ',...shade(k.winnerHex)];
  if (level==='Uzman') return [...active,brief[k.knotType]];
  return [...active,'aktif', ...(level==='Başlangıç'?[left?'sağ':'sol',...shade(left?k.rightHex:k.leftHex),'sabit','sabit ipi gergin tut']:[]),
    full[k.knotType],...(level==='Başlangıç'?[k.swaps?'ipler yer değiştirir':'ipler aynı tarafta kalır']:[])];
}

interface Recognizer {
  setWords(on:boolean):void;
  acceptWaveformFloat(data:Float32Array,rate:number):void;
  on(event:'result', handler:(message:{result:{text:string;result?:{conf:number}[]}})=>void):void;
  on(event:'error',handler:()=>void):void;
  remove():void;
}
interface Model {
  KaldiRecognizer:new(rate:number,grammar:string)=>Recognizer;
  on(event:'load',handler:(message:{result:boolean})=>void):void;
  on(event:'error',handler:()=>void):void;
  terminate():void;
}
declare global { interface Window { Vosk: {Model:new(url:string,level:number)=>Model} } }
const url = (name:string)=>new URL('./voice/'+name,document.baseURI).href;

export function listen(onCommand:(text:string)=>void, ready:()=>void, fail:()=>void) {
  let closed=false, stream:MediaStream|undefined, model:Model|undefined, rec:Recognizer|undefined;
  let input:AudioWorkletNode|undefined, muted=false, last=0;
  const ctx = new AudioContext({sampleRate:16000});
  const timer = window.setTimeout(error,30000);
  function close() {
    if(closed) return;
    closed=true;
    clearTimeout(timer);
    stream?.getTracks().forEach(t=>t.stop());
    input?.disconnect();
    void ctx.close();
    rec?.remove();
    model?.terminate();
  }
  function error() { if(!closed){close();fail();} }
  async function start() {
    stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
    if(closed){stream.getTracks().forEach(t=>t.stop());return;}
    stream.getAudioTracks()[0].onended=error;
    await ctx.resume();
    const path=url('vosk.js');
    await Promise.all([import(/* @vite-ignore */ path),ctx.audioWorklet.addModule(url('input.js'))]);
    if(closed) return;
    model=new window.Vosk.Model(url('tr03.tar.gz'),-1);
    model.on('error',error);
    model.on('load',({result})=>{
      if(closed) return;
      if(!result || !model || !stream) return error();
      try {
        const grammar=[...commands,...commands.map(c=>'asistan '+c),'[unk]'];
        rec=new model.KaldiRecognizer(ctx.sampleRate,JSON.stringify(grammar));
        rec.setWords(true);
        rec.on('error',error);
        rec.on('result',({result:r})=>{
          if(closed || muted || !r.text || !r.result?.length || r.result.some(w=>w.conf<.72)) return;
          const now=performance.now();
          if(now-last<900) return;
          last=now;
          onCommand(r.text);
        });
        input=new AudioWorkletNode(ctx,'ilmek-input');
        input.port.onmessage=e=>{if(!closed && !muted) rec?.acceptWaveformFloat(e.data,ctx.sampleRate)};
        input.port.postMessage(!muted);
        ctx.createMediaStreamSource(stream).connect(input).connect(ctx.destination);
        clearTimeout(timer);
        ready();
      } catch {error()}
    });
  }
  void start().catch(error);
  return {close,mute(value:boolean){muted=value;input?.port.postMessage(!value)}};
}

export function narrator() {
  const ctx=new AudioContext();
  const gain=ctx.createGain();
  gain.connect(ctx.destination);
  const clips=Promise.all([fetch(url('tr.json')).then(r=>r.json() as Promise<Record<string,[number,number]>>),
    fetch(url('tr.wav')).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b))]);
  let sources:AudioBufferSourceNode[]=[],version=0;
  function stop(){version++;sources.forEach(s=>s.stop());sources=[];}
  return {stop,close(){stop();void ctx.close()},async speak(words:string[],rate:number,volume:number,end:()=>void){
    stop();
    const current=version;
    const [index,buffer]=await clips;
    if(current!==version) return;
    gain.gain.value=volume;
    let time=ctx.currentTime+.025;
    for(const word of words){
      const [offset,length]=index[word];
      const source=ctx.createBufferSource();
      source.buffer=buffer;
      source.playbackRate.value=rate;
      source.connect(gain);
      source.start(time,offset/22050,length/22050);
      time+=length/22050/rate;
      sources.push(source);
    }
    sources[sources.length-1].onended=()=>{if(version===current)end()};
  }};
}
