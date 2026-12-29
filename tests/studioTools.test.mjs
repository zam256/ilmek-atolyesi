// Run with node --test tests/studioTools.test.mjs
import assert from 'node:assert/strict';
import { test, after } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } });
after(() => server.close());
const g = await server.ssrLoadModule('/src/core/patternGenerator.ts');
const { textPattern,changeColors,inspectPattern } = await server.ssrLoadModule('/src/core/studioTools.ts');

test('Türkçe harfler, rakamlar ve simgeler çift sıralı Alpha ızgarasına sığar',()=>{
  for(const text of ['İlmek ♥','ÇĞİÖŞÜ','12.03.2026','A★B','ışık']){
    const a=textPattern(text,1,2,1);
    assert.equal(a.rows%2,0);
    assert.equal(a.grid.length,a.rows);
    assert(a.grid.every(row=>row.length===a.cols));
    assert(a.grid.flat().includes('ink'));
  }
  assert.notDeepEqual(textPattern('ı',1,2,1),textPattern('i',1,2,1));
  assert.throws(()=>textPattern('İ'.repeat(25),1,1,1));
  assert.throws(()=>textPattern('   ',1,1,1));
});

for(const type of ['alpha','normal']){
  test(type+' renk takası tersine çevrilebilir, eksik renkler saptanır',()=>{
    const p=g.generatePattern(g.createRecipe({...g.defaults,type},128,[],2));
    const original=structuredClone(p);
    const [a,b]=p.palette.map(c=>c.id);
    assert.deepEqual(inspectPattern(p),[]);
    changeColors(p,a,b,true);
    assert.notDeepEqual(p,original);
    changeColors(p,a,b,true);
    assert.deepEqual(p,original);
    changeColors(p,a,b,false);
    assert(!(p.alpha?.grid.flat()??p.normal.initialStrings).includes(a));
    if(p.alpha)p.alpha.grid[1][0]='missing';
    else p.normal.initialStrings[0]='missing';
    assert(inspectPattern(p).length>0);
  });
}
