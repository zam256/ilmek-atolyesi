// Run with node --test tests/patternGenerator.test.mjs
import assert from 'node:assert/strict';
import { test, after } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } });
after(() => server.close());
const g = await server.ssrLoadModule('/src/core/patternGenerator.ts');
const { analyzeNormalLoop } = await server.ssrLoadModule('/src/core/normalEngine.ts');

test('Desen kodu tüm ip sayılarında aynı şablonu üretir, kesintisiz düğümler başlangıca döner', () => {
  let n = 0;
  for (const type of ['normal', 'alpha']) {
    for (let width = 4; width <= (type === 'alpha' ? 48 : 24); width++) {
      for (let i = 0; i < 9; i++) {
        for (const rows of [4, 38, 40, 120]) {
          const settings = { ...g.defaults, width, rows, type, symmetry: g.symmetries[n % 5] };
          const recipe = g.createRecipe(settings, n++ * 4637, [], i);
          const p = g.generatePattern(recipe);
          assert.deepEqual(g.generatePattern(g.decodeRecipe(p.id)), p);
          if (p.normal) assert.ok(analyzeNormalLoop(p.normal, p.palette).isSeamless);
          if (p.alpha) assert.ok(new Set(p.alpha.grid.flat()).size > 1);
        }
      }
    }
  }
  assert.equal(n, 2376);
});

test('Renk değişikliği kilidi ve düğüm düzenini korur', () => {
  for (const type of ['alpha', 'normal']) {
    const s = { ...g.defaults, type, locks: ['#132A59'] };
    const recipe = g.createRecipe(s, 4567, [], 2);
    const next = g.vary(recipe, 'Renkleri değiştir', { ...s, harmony: 'Pastel' }, []);
    assert.equal(next.colors[0], s.locks[0]);
    assert.notDeepEqual(next.colors, recipe.colors);
    assert.deepEqual(g.generatePattern(next)[type], g.generatePattern(recipe)[type]);
  }
});

test('Türkçe tarif renkleri ve motif ailesini belirler, bozuk kod reddedilir', () => {
  const s = g.parseDescription('14 ipli 50 sıra lacivert ve altın sarısı ağırlıklı Selçuklu geometrik motifli normal', g.defaults);
  assert.deepEqual([s.width,s.rows,s.type,s.family,s.count], [14,50,'normal','Etnik',2]);
  assert.deepEqual(s.locks, ['#132A59', '#E9B32F']);
  assert.throws(() => g.decodeRecipe('IA1.alpha.2'));
});
