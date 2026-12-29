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

    // 1. Entry page is clean: no .resume arrow button and no inline .projects-grid
    await until(query('.start-page .projects-trigger'));
    assert.equal(await run('document.querySelectorAll(".start-page .resume").length'), 0, 'Resume arrow button should be removed');
    assert.equal(await run('document.querySelectorAll(".start-page .projects-grid").length'), 0, 'Inline projects grid should be removed from StartPage');
    const headerHeights = await run(`(() => {
      const proj = document.querySelector('.flow-header .flow-btn');
      const exp = document.querySelector('.flow-header .export-btn');
      const guide = document.querySelector('.flow-header .knot-guide-btn');
      return [proj, exp, guide].map(el => Math.round(el.getBoundingClientRect().height));
    })()`);
    assert.equal(headerHeights[0], headerHeights[1], `TopBar heights mismatch: ${headerHeights}`);
    assert.equal(headerHeights[1], headerHeights[2], `TopBar heights mismatch: ${headerHeights}`);

    // Verify opening a starter pattern does NOT auto-save it into Projelerim
    const countBeforeSample = await run('Number(document.querySelector(".start-page .projects-count")?.textContent)');
    await click('.sample-grid button');
    await until(query('.project-bar'));
    await click('.brand');
    await until(query('.start-page .projects-count'));
    const countAfterDraft = await run('Number(document.querySelector(".start-page .projects-count")?.textContent)');
    assert.equal(countAfterDraft, countBeforeSample, 'Opening a sample should NOT auto-save into Projelerim');

    // Now manually click Kaydet and verify it IS added to Projelerim
    await click('.flow-header nav button:nth-child(2)');
    await until(query('.project-bar [title="Şimdi kaydet"]'));
    await click('.project-bar [title="Şimdi kaydet"]');
    await until(`${query('.project-bar [title="Şimdi kaydet"]')}.innerText.includes("Kaydedildi")`);
    await click('.brand');
    await until(query('.start-page .projects-count'));
    const countAfterSave = await run('Number(document.querySelector(".start-page .projects-count")?.textContent)');
    assert.equal(countAfterSave, countBeforeSample + 1, 'Clicking Kaydet should save draft into Projelerim');

    // Switch back to first seeded Normal project so remaining checks run on Normal
    await click('.start-page .projects-trigger');
    await until(query('[role="dialog"] article'));
    const firstNormalIdx = await run(`[...document.querySelectorAll('[role=dialog] article')].findIndex(a => a.innerText.includes('NORMAL'))`);
    assert.ok(firstNormalIdx >= 0, 'Expected a Normal project in Projelerim');
    await run(`[...document.querySelectorAll('[role=dialog] article')[${firstNormalIdx}].querySelectorAll('button')].find(b => b.innerText.trim().startsWith('Düzenle')).click()`);
    await until(query('.project-bar'));

    // Clicking "Projelerim" button opens the projects drawer with cards and aligned buttons
    await click('.flow-header .flow-btn');
    await until(query('[role="dialog"] article'));
    const cardCount = await run('document.querySelectorAll("[role=dialog] article").length');
    assert.ok(cardCount >= 2, 'Expected at least 2 project cards inside Projelerim drawer');
    const btnHeights = await run(`(() => {
      const btns = [...document.querySelectorAll('[role=dialog] article:first-child .grid:first-child button')];
      return btns.map(b => Math.round(b.getBoundingClientRect().height));
    })()`);
    assert.equal(btnHeights.length, 2, 'Expected 2 primary action buttons on project card');
    assert.equal(btnHeights[0], btnHeights[1], `Expected equal button heights, got ${btnHeights}`);
    assert.ok(btnHeights[0] <= 38, `Expected single-line button height <= 38, got ${btnHeights[0]}`);
    await click('[aria-label="Paneli kapat"]');
    await until('!document.querySelector("[role=dialog]")');

    // 2. Open Studio via top nav "Düzenle" and verify custom themed dropdown + color palette picker
    await click('.flow-header nav button:nth-child(2)');
    await until(query('.project-bar [role="combobox"][aria-label="Desen türü"]'));
    assert.equal(await run('document.querySelectorAll(".project-bar select").length'), 0, 'ProjectBar should not use native <select>');

    // Add a custom thread color via the new color palette picker
    const initialSwatchCount = await run('document.querySelectorAll(".thread-options .thread-row").length');
    await click('[aria-label="Yeni renk ekle"]');
    await until(query('.color-picker-popover input[aria-label="HEX renk kodu"]'));
    await run(`(() => {
      const input = document.querySelector('.color-picker-popover input[aria-label="HEX renk kodu"]');
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(input, '#E85D75');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await run(`${byText('.color-picker-popover button', 'Palete ekle')}.click()`);
    await until(`document.querySelectorAll(".thread-options .thread-row").length === ${initialSwatchCount + 1}`);
    const addedColorTitle = await run('document.querySelector(".thread-options .thread-row:last-child button").title');
    assert.ok(addedColorTitle.includes('#E85D75'), `Expected added color #E85D75, got ${addedColorTitle}`);

    // Verify edit color button height matches the sibling swatch button
    const rowMetrics = await run(`(() => {
      const row = document.querySelector('.thread-options .thread-row');
      const mainH = Math.round(row.children[0].getBoundingClientRect().height);
      const editH = Math.round(row.children[1].getBoundingClientRect().height);
      return { mainH, editH };
    })()`);
    assert.ok(rowMetrics.editH >= 36, `Expected edit button height >= 36, got ${rowMetrics.editH}`);
    assert.ok(Math.abs(rowMetrics.mainH - rowMetrics.editH) <= 6, `Edit button height (${rowMetrics.editH}) should match row (${rowMetrics.mainH})`);

    // Verify Akıllı renk değiştirme dialog uses themed controls (zero native select / color inputs)
    await click('.thread-list .il-tools > button:nth-child(2)');
    await until(query('dialog[open]'));
    const nativeInDialog = await run('document.querySelectorAll("dialog[open] select, dialog[open] input[type=color]").length');
    assert.equal(nativeInDialog, 0, 'Akıllı renk değiştirme should not use native select or color input');
    await run(`[...document.querySelectorAll('dialog[open] label')].find(l => l.innerText.includes('özel bir tonla')).querySelector('input').click()`);
    await until(query('dialog[open] .il-color-trigger'));
    await click('dialog[open] .il-color-trigger');
    await until(query('dialog[open] .color-picker-popover'));
    await click('dialog[open] [aria-label="Renk seçiciyi kapat"]');
    await click('dialog[open] [aria-label="Kapat"]');
    await until('!document.querySelector("dialog[open]")');

    const comboSelector = '.project-bar [role="combobox"][aria-label="Desen türü"]';
    await click(comboSelector);
    await until(query('[role="listbox"][aria-label="Desen türü"]'));
    const optionTexts = await run('[...document.querySelectorAll("[role=listbox] [role=option]")].map(o => o.innerText.trim().split("\\n")[0])');
    assert.deepEqual(optionTexts, ['Alpha', 'Normal']);

    // Escape closes dropdown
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

    await wait(250);

    // Reload the app completely
    const reload = once(wc, 'did-finish-load');
    wc.reload();
    await reload;

    // Entry screen shows .resume-weave shortcut AND clicking Projelerim shows saved progress
    await until(query('.start-page .resume-weave'));
    await click('.start-page .projects-trigger');
    await until(query('[role="dialog"] article'));
    const compactSummary = summaryBeforeReload.replace(' / ', '/');
    await until(`document.querySelector("[role=dialog]").innerText.includes(${JSON.stringify(compactSummary)})`);

    // Click "Devam Et" on the card -> opens Canlı Örme with Tam Boy restored
    await run(`${byText('[role=dialog] article button', 'Devam Et')}.click()`);
    await until(progress);
    await until(`${progress}?.includes(${JSON.stringify(summaryBeforeReload)})`);
    assert.equal(await run(`${full}.getAttribute("aria-pressed")`), 'true', 'Tam Boy mode should be restored');

    // 4. Switch to a second project via Projelerim, weave 1 knot, verify BOTH projects preserve progress
    await click('.flow-header .flow-btn');
    await until(query('[role="dialog"] article'));
    const secondTitle = await run('document.querySelectorAll("[role=dialog] article h3")[1].textContent');
    await run(`[...document.querySelectorAll("[role=dialog] article")[1].querySelectorAll("button")].find(b => b.innerText.trim().startsWith("Canlı Ör")).click()`);
    await until(`document.querySelector('section[aria-label="Canlı örme"] h2')?.textContent === ${JSON.stringify(secondTitle)}`);
    await run(`${finishKnot}.click()`);
    await until(`${progress}?.includes("1 / ")`);
    await wait(250);

    await click('.flow-header .flow-btn');
    await until(query('[role="dialog"] article'));
    const drawerText = await run('document.querySelector("[role=dialog]").innerText');
    assert.ok(drawerText.includes(compactSummary), 'First project progress preserved');
    assert.ok(drawerText.includes('(1/'), 'Second project progress saved');

    console.log('PROJECTS_AND_SELECT_OK');
    app.exit(0);
  } catch (error) {
    console.error(error);
    app.exit(1);
  }
});
import('../electron/main.mjs');
