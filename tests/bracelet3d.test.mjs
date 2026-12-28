// Run with node --test tests/bracelet3d.test.mjs
import assert from 'node:assert/strict';
import { test, after } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } });
after(() => server.close());
const g = await server.ssrLoadModule('/src/core/patternGenerator.ts');
const { modelFor } = await server.ssrLoadModule('/src/components/three/model.ts');
const { calculateRepeatPlan, calculateFullLengthBraceletPlan } = await server.ssrLoadModule('/src/core/wristSizing.ts');
const { computeNormalPattern } = await server.ssrLoadModule('/src/core/normalEngine.ts');

for (const type of ['alpha','normal']) {
  test(type + ' 3B modelinde ölçü, renk, düğüm yönü ve tekrarlar korunur', () => {
    const project = g.generatePattern(g.createRecipe({ ...g.defaults, type, seamless:false, width:13 }, 23287, [], 3));
    project.repeatCount = 3;
    const original = structuredClone(project);
    for (const form of ['Düz', 'Halka', 'Bilekte']) {
      for (const wristCm of [10, 16.5, 26]) {
        const plan = form === 'Düz' ? calculateRepeatPlan(project, 3) : calculateFullLengthBraceletPlan(project, { wristCm });
        const model = modelFor(project, form, wristCm);
        assert.equal(model.rows, plan.targetRows);
        assert.equal(model.length, plan.actualLengthCm);
        assert.equal(model.stitches.length, plan.totalKnots);
        const p = plan.fullProject;
        if (type === 'normal') {
          const knots = computeNormalPattern(p.normal, p.palette).knots.flat();
          model.stitches.forEach((s, i) => {
            assert.equal(s.color, knots[i].winnerHex);
            assert.equal(s.first === s.second, knots[i].swaps);
          });
        } else {
          const colors = new Map(p.palette.map(c => [c.id,c.hex]));
          assert.deepEqual(model.stitches.map(s=>s.color), p.alpha.grid.flat().map(id=>colors.get(id)));
        }
      }
    }
    assert.deepEqual(project,original);
  });
}
