// Run with node --test tests/voice.test.mjs
import assert from 'node:assert/strict';
import { test, after } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } });
after(() => server.close());
const {instruction,parseCommand,numberWords} = await server.ssrLoadModule('/src/core/voice.ts');
import {readFileSync} from 'node:fs';
const clips=JSON.parse(readFileSync('public/voice/tr.json','utf8'));
test('Only exact commands are accepted with the configured wake word',()=>{
  assert.equal(parseCommand('asistan devam',true),'devam');
  assert.equal(parseCommand('devam',true),'');
  assert.equal(parseCommand('geri',false),'geri');
  assert.equal(parseCommand('tamam mı',false),'');
  assert.equal(parseCommand('baştan başla',false),'baştan başla');
});
test('Recorded words cover knot instructions and progress counts',()=>{
  for(let n=0;n<=20000;n++) for(const word of numberWords(n)) assert.ok(clips[word],word);
  for(const level of ['Başlangıç','Orta','Uzman']){
    for(const knotType of ['FK','BK','FBK','BFK',undefined]){
      const k={knotType,leftHex:'#ffffff',rightHex:'#000000',winnerHex:'#ff0000'};
      for(const word of instruction(knotType?k:{col:22,direction:'L',hex:'#123456'},level,true,'#ffffff')) assert.ok(clips[word],word);
    }
  }
});
test('Offline narration preserves the source sample rate and separates instructions',async()=>{
  const {numbered,utterance}=await server.ssrLoadModule('/src/core/voice.ts');
  const wav=readFileSync('public/voice/tr.wav');
  const keys=[...numbered('sıra',1),...numbered('düğüm',2),'soldaki sarı ipi al','iki kez ileri bağla'];
  const out=await utterance(wav.buffer.slice(wav.byteOffset,wav.byteOffset+wav.byteLength),clips,keys).arrayBuffer();
  const view=new DataView(out);
  assert.equal(view.getUint32(24,true),24000);
  assert.equal(view.getUint32(40,true),out.byteLength-44);
  assert.equal(out.byteLength-44,keys.reduce((n,k)=>n+2*(clips[k][1]+4560),0));
});
