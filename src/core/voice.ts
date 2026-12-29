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
export function numbered(label:'sıra'|'düğüm'|'sütun', n:number) {
  const limit = {'sıra':20,'düğüm':24,'sütun':16}[label];
  return n > 0 && n <= limit ? [label+' '+n] : [label,...numberWords(n)];
}
export function instruction(k: AlphaKnotCell | NormalKnotResult, level: string, colors: boolean, base: string) {
  if (!('knotType' in k)) {
    return [...(level==='Uzman'?[]:numbered('sütun',k.col+1)),
      ...(colors?[color(k.hex)+' ipi kullan']:[]),
      k.direction==='R'?'soldan sağa ör':'sağdan sola ör',
      ...(level==='Başlangıç' && colors?['çözgü ipi '+color(base)]:[])];
  }
  const left = k.winnerStringIndex===k.leftStringIndex;
  const brief = {FK:'ileri',BK:'geri',FBK:'önce ileri sonra geri',BFK:'önce geri sonra ileri'};
  const full = {FK:'iki kez ileri bağla',BK:'iki kez geri bağla',FBK:'önce ileri, sonra geri bağla',BFK:'önce geri, sonra ileri bağla'};
  const active = (left?'soldaki ':'sağdaki ')+(colors?color(k.winnerHex)+' ':'')+'ipi al';
  if (level==='Uzman') return [active,brief[k.knotType]];
  return [active, ...(level==='Başlangıç'?[left?'sağdaki ipi gergin tut':'soldaki ipi gergin tut']:[]),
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

// Assemble a single utterance from mono PCM, so speed changes preserve pitch
// and never cause adjacent phrases to overlap. scripts/voice.py writes PCM16.
export function utterance(wav: ArrayBuffer, index: Record<string,[number,number]>, words:string[]) {
  const header = wav.slice(0,44);
  const view = new DataView(header);
  const rate = view.getUint32(24,true);
  const chunks: ArrayBuffer[] = [];
  for(const word of words){
    const [offset,length] = index[word];
    const start = 44+offset*2;
    chunks.push(wav.slice(start,start+length*2));
    const pause = /^([0-9]+|bin|yüz|sıra|düğüm|sütun)$/.test(word) ? .045 : .19;
    chunks.push(new ArrayBuffer(2*Math.round(rate*pause)));
  }
  const bytes=chunks.reduce((n,c)=>n+c.byteLength,0);
  view.setUint32(4,36+bytes,true);
  view.setUint32(40,bytes,true);
  return new Blob([header,...chunks],{type:'audio/wav'});
}

export function narrator() {
  const clips=Promise.all([fetch(url('tr.json')).then(r=>r.json() as Promise<Record<string,[number,number]>>),
    fetch(url('tr.wav')).then(r=>r.arrayBuffer())]);
  let playing: HTMLAudioElement | undefined;
  let version=0;
  function stop(){
    version++;
    if (!playing) return;
    playing.onended=playing.onerror=null;
    playing.pause();
    URL.revokeObjectURL(playing.src);
    playing=undefined;
  }
  return {stop,close:stop,async speak(words:string[],rate:number,volume:number,end:()=>void){
    stop();
    const current=version;
    const [index,wav]=await clips;
    if(current!==version) return;
    const audio=new Audio(URL.createObjectURL(utterance(wav,index,words)));
    playing=audio;
    audio.volume=volume;
    audio.preservesPitch=true;
    audio.playbackRate=rate;
    audio.onended=audio.onerror=()=>{if(version===current){stop();end()}};
    try { await audio.play(); }
    catch(error) { if(current===version){stop();throw error} }
  }};
}
