// Run after npm run build with node_modules/.bin/electron tests/projects-and-select.cjs
const { app } = require('electron');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const { setTimeout: wait } = require('node:timers/promises');

app.setPath('userData', mkdtempSync(join(tmpdir(), 'ilmek-proj-test-')));
setTimeout(() => { console.error('Projects/Select test timed out'); app.exit(1); }, 90000);

app.once('browser-window-created', async (_, win) => {
  const wc = win.webContents;
  const run = code => wc.executeJavaScript(code);
  const query = selector => 'document.querySelector(' + JSON.stringify(selector) + ')';
  async function until(condition) {
    for (let i = 0; i < 120; ++i) {
      if (await run('Boolean(' + condition + ')')) return;
      await wait(50);
    }
    throw Error('Did not reach ' + condition);
  }
  async function click(selector) {
    await until(query(selector));
    await run(query(selector) + '.click()');
  }
  const byText = (scope, label) => `[...document.querySelectorAll(${JSON.stringify(scope)})].find(b=>b.innerText.trim().startsWith(${JSON.stringify(label)}))`;
  const progress = query('section[aria-label="Canlı örme"] aside') + '?.innerText';
  const full = byText('main button', 'Tam Boy (');
  const finishKnot = byText('main button', 'Düğümü tamamla');
  try {
    await once(wc, 'did-finish-load');
    win.setContentSize(1280, 800);
    await click('[aria-label="Rehberi kapat"]');

    // 1. Entry page shows Projelerim section with seeded projects
    await until(query('.projects-grid .project-card'));
    const cardCount = await run('document.querySelectorAll(".projects-grid .project-card").length');
    assert.ok(cardCount >= 2, 'Expected at least 2 project cards on StartPage');

    // 2. Open Studio and verify custom themed dropdown replaced native <select>
    await click('.start-page .resume');
    await until(query('.project-bar [role="combobox"][aria-label="Desen türü"]'));
    const nativeSelectCount = await run('document.querySelectorAll(".project-bar select").length');
    assert.equal(nativeSelectCount, 0, 'ProjectBar should not use native <select>');

    // Open dropdown, verify options, switch Normal -> Alpha -> Normal, test Escape close
    const comboSelector = '.project-bar [role="combobox"][aria-label="Desen türü"]';
    await click(comboSelector);
    await until(query('[role="listbox"][aria-label="Desen türü"]'));
    const optionTexts = await run('[...document.querySelectorAll("[role=listbox] [role=option]")].map(o => o.innerText.trim().split("\\n")[0])');
    assert.deepEqual(optionTexts, ['Alpha', 'Normal']);

    // Press Escape to close dropdown
    await run(`${query(comboSelector)}.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    await until('!document.querySelector("[role=listbox]")');

    // Switch mode via dropdown and back
    await click(comboSelector);
    await until(query('[role="listbox"] [role="option"]'));
    await run('document.querySelectorAll("[role=listbox] [role=option]")[0].click()');
    await until(`${query(comboSelector)}.innerText.includes("Alpha")`);
    await click(comboSelector);
    await until(query('[role="listbox"] [role="option"]'));
    await run('document.querySelectorAll("[role=listbox] [role=option]")[1].click()');
    await until(`${query(comboSelector)}.innerText.includes("Normal")`);

    // 3. Start live weaving in Tam Boy mode, advance 3 knots, reload WITHOUT clicking "Şimdi kaydet"
    await click('.weave-start');
    await until(full);
    await run(`${full}.click()`);
    await until(`${full}.getAttribute("aria-pressed")==="true"`);
    await until(finishKnot);
    await run(`${finishKnot}.click()`);
    await until(`${progress}?.includes("1 / ")`);
    await run(`${finishKnot}.click()`);
    await until(`${progress}?.includes("2 / ")`);
    await run(`${finishKnot}.click()`);
    await until(`${progress}?.includes("3 / ")`);
    const summaryBeforeReload = await run(`${progress}.match(/3 \\/ \\d+/)?.[0]`);
    assert.ok(summaryBeforeReload, 'Expected "3 / <total>" in weaving sidebar');

    // Wait briefly for IndexedDB update
    await wait(250);

    // Reload the app completely
    const reload = once(wc, 'did-finish-load');
    wc.reload();
    await reload;

    // Entry screen should show the project with 3 / <total> progress and "Örmeye devam et"
    await until(query('.projects-grid .project-card'));
    await until(`document.querySelector(".projects-grid").innerText.includes(${JSON.stringify(summaryBeforeReload.replace(' / ', '/'))})`);

    // Click "Örmeye devam et" inside the first project card -> opens Canlı Örme with Tam Boy restored
    await run('document.querySelector(".projects-grid .project-card .is-continue").click()');
    await until(progress);
    await until(`${progress}?.includes(${JSON.stringify(summaryBeforeReload)})`);
    assert.equal(await run(`${full}.getAttribute("aria-pressed")`), 'true', 'Tam Boy mode should be restored');

    // 4. Switch to a different project via StartPage, weave 1 knot, then switch back to the first project
    await click('.brand');
    await until(query('.projects-grid .project-card'));
    const secondTitle = await run('document.querySelectorAll(".projects-grid .project-card h3")[1].textContent');
    await run('document.querySelectorAll(".projects-grid .project-card .project-card-actions button:first-child")[1].click()');
    await until(`document.querySelector('section[aria-label="Canlı örme"] h2')?.textContent === ${JSON.stringify(secondTitle)}`);
    await run(`${finishKnot}.click()`);
    await until(`${progress}?.includes("1 / ")`);
    await wait(250);

    // Return to StartPage and confirm BOTH projects show their own progress
    await click('.brand');
    await until(query('.projects-grid .project-card'));
    const firstCardProgress = await run(`document.querySelector(".projects-grid").innerText`);
    assert.ok(firstCardProgress.includes(summaryBeforeReload.replace(' / ', '/')), 'First project progress preserved');
    assert.ok(firstCardProgress.includes('1/'), 'Second project progress saved');

    console.log('PROJECTS_AND_SELECT_OK');
    app.exit(0);
  } catch (error) {
    console.error(error);
    app.exit(1);
  }
});
import('../electron/main.mjs');
