import type { BraceletProject } from '../types/bracelet';
import { analyzeNormalLoop, computeNormalPattern, getNormalRowKnotCount } from './normalEngine';

// Five-bit rows, top to bottom. Two extra rows above and one below for Turkish accents.
const letters: Record<string, number[]> = {
  A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],
  D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[14,4,4,4,4,4,14],
  J:[7,2,2,2,2,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17],N:[17,25,21,19,17,17,17],O:[14,17,17,17,17,17,14],
  P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],
  V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,21,10],X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],
  0:[14,17,19,21,25,17,14],1:[4,12,4,4,4,4,14],2:[14,17,1,2,4,8,31],
  3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],
  6:[14,16,16,30,17,17,14],7:[31,1,2,4,8,8,8],8:[14,17,17,14,17,17,14],9:[14,17,17,15,1,1,14],
  '♥':[0,10,31,31,14,4,0],'★':[4,4,31,14,14,17,0],'-':[0,0,0,31,0,0,0],
  '.':[0,0,0,0,0,0,4],'/':[1,1,2,4,8,16,16],'!':[4,4,4,4,4,0,4],'+':[0,4,4,31,4,4,0],
};
export function textPattern(text:string, scale:number, margin:number, spacing:number) {
  const label=text.normalize('NFC').trim().toLocaleUpperCase('tr-TR').replace(/❤️?/gu,'♥');
  if(!label) throw Error('Bir isim, tarih veya mesaj yazın.');
  const grid:string[][]=[];
  const cols=10*scale+margin*2;
  const blank=(count:number)=>{for(let i=0;i<count;i++)grid.push(Array(cols).fill('bg'))};
  blank(margin);
  for(const ch of label){
    if(ch===' '){blank(3*scale+spacing);continue}
    const base=ch.normalize('NFD')[0];
    if(!letters[base] || (base!==ch && !'ÇĞİÖŞÜ'.includes(ch))) throw Error('Desteklenmeyen karakter '+ch);
    const rows=[ch==='İ'?4:'ÖÜĞ'.includes(ch)?10:0,ch==='Ğ'?4:0,...letters[base],'ÇŞ'.includes(ch)?8:0];
    for(let x=4;x>=0;x--){
      const line=Array<string>(cols).fill('bg');
      rows.forEach((bits,y)=>{if(bits&(1<<x))line.fill('ink',margin+y*scale,margin+(y+1)*scale)});
      for(let i=0;i<scale;i++)grid.push([...line].reverse());
    }
    blank(spacing);
  }
  grid.splice(-spacing);
  blank(margin);
  if(grid.length%2)blank(1);
  if(grid.length>120) throw Error('120 sıra sınırı aşıldı. Metni kısaltın veya harfleri küçültün.');
  return {cols,rows:grid.length,grid,baseColorId:'bg'};
}

export function changeColors(p:BraceletProject,from:string,to:string,swap:boolean){
  const replace=(id:string)=>id===from?to:swap&&id===to?from:id;
  if(p.patternType==='alpha' && p.alpha){
    p.alpha.grid=p.alpha.grid.map(row=>row.map(replace));
    p.alpha.baseColorId=replace(p.alpha.baseColorId);
  }else if(p.normal) p.normal.initialStrings=p.normal.initialStrings.map(replace);
  return p;
}

export function inspectPattern(p:BraceletProject, mismatches:{row:number;idx:number;actual:string}[]=[]){
  const issues:string[]=[];
  const ids=new Set(p.palette.map(c=>c.id));
  const invalid=(id:string)=>!ids.has(id);
  const {alpha:a,normal:n}=p;
  if(p.patternType==='alpha' && a){
    if(a.rows%2) issues.push('Tek sayıda sıra var. Atkı yönünün tekrarda korunması için bir sıra ekleyin.');
    if(invalid(a.baseColorId)) issues.push('Çözgü rengi palette yok.');
    if(a.grid.length!==a.rows) issues.push('Sıra sayısı şablonla uyuşmuyor.');
    a.grid.forEach((row,i)=>{
      if(row.length!==a.cols) issues.push((i+1)+'. sıranın genişliği yanlış.');
      const col=row.findIndex(invalid);
      if(col>=0) issues.push((i+1)+'. sıra, '+(col+1)+'. sütunda renk eksik.');
    });
  }else if(n && p.patternType==='normal'){
    if(n.initialStrings.length!==n.stringCount || n.initialStrings.some(invalid)) issues.push('Başlangıç iplerinin sayısını ve renklerini kontrol edin.');
    if(n.knots.length!==n.rows) issues.push('Düğüm sıraları eksik veya fazla.');
    n.knots.forEach((row,i)=>{
      if(row.length!==getNormalRowKnotCount(n.stringCount,i) || row.some(k=>!['FK','BK','FBK','BFK'].includes(k)))
        issues.push((i+1)+'. sırada düğüm sayısı veya yönü geçersiz.');
    });
    if(!issues.length){
      const loop=analyzeNormalLoop(n,p.palette);
      if(!loop.hasEvenRows) issues.push('Tekrarın aynı kenardan başlaması için sıra sayısını çift yapın.');
      if(!loop.isColorOrderMatched) issues.push('Tekrar sonunda ip renkleri değişiyor. Konumlar '+loop.mismatchedIndices.map(i=>i+1).join(', ')+(loop.cycleCount?' · Döngü '+loop.cycleCount+' tekrarda kapanıyor.':''));
      if(mismatches.length){
        const result=computeNormalPattern(n,p.palette);
        for(const m of mismatches) if(result.knots[m.row]?.[m.idx]?.winnerColorId===m.actual)
          issues.push((m.row+1)+'. sıra, '+(m.idx+1)+'. düğüm hedef renkle uyuşmuyor.');
      }
    }
  } else issues.push('Şablon verisi eksik.');
  return issues;
}
