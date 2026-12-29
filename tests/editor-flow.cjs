// Run after npm run build with node_modules/.bin/electron tests/editor-flow.cjs
const { app } = require('electron');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const { setTimeout: wait } = require('node:timers/promises');

app.setPath('userData', mkdtempSync(join(tmpdir(), 'ilmek-editor-test-')));
setTimeout(() => { console.error('Editor test timed out'); app.exit(1); }, 90000);

app.once('browser-window-created', async (_, win) => {
  const wc = win.webContents;
  const run = code => wc.executeJavaScript(code);
  const query = selector => 'document.querySelector(' + JSON.stringify(selector) + ')';
  async function until(condition) {
    for (let i = 0; i < 100; ++i) {
      if (await run('Boolean(' + condition + ')')) return;
      await wait(50);
    }
    throw Error('Did not reach ' + condition);
  }
  async function click(selector) {
    await until(query(selector));
    await run(query(selector) + '.click()');
  }
  const byText = label => '[...document.querySelectorAll("main button")].find(b=>b.innerText.trim().startsWith(' + JSON.stringify(label) + '))';
  const full = byText('Tam Boy (');
  const progress = query('section[aria-label="Canlı örme"] aside') + '?.innerText';
  try {
    await once(wc, 'did-finish-load');
    win.setContentSize(1024, 680);
    await click('[aria-label="Rehberi kapat"]');
    await click('.sample-grid button');
    const count = query('#thread-count');
    const preview = query('aside[aria-label="Canlı bileklik önizlemesi"]');
    await click('[aria-label="İp sayısını artır"]');
    await until(count + '.value === "13"');
    await until(preview + '.innerText.includes("312")');
    await click('[aria-label="İp sayısını azalt"]');
    await until(count + '.value === "12"');
    await run(`{const input = ${count}; input.focus(); input.value = '16'; input.blur()}`);
    await until(preview + '.innerText.includes("384")');
    await click('.project-bar [title^="Geri al"]');
    await until(count + '.value === "12"');
    await click('.thread-list .il-tools>button:nth-child(2)');
    await until(query('dialog [role="combobox"]'));
    assert.match(await run(query('dialog [role="combobox"]') + '.innerText.trim()'), /^[A-Z] · /);
    await click('dialog [aria-label="Kapat"]');
    await click('[title="Yatay Ayna"]');
    await click('.weave-start');
    await until(full);
    await run(full + '.click()');
    await until(full + '.getAttribute("aria-pressed")==="true"');
    await run(byText('2x') + '.click()');
    await until(full + '.getAttribute("aria-pressed")==="false"');
    await until(progress + '?.includes("0 / 576")');
    await run(byText('Düğümü tamamla') + '.click()');
    await until(progress + '?.includes("1 / 576")');
    await click('.flow-header nav button:nth-child(2)');
    await click('[title="Şimdi kaydet"]');
    await until(query('[title="Şimdi kaydet"]') + '.innerText.includes("Kaydedildi")');
    const reload = once(wc, 'did-finish-load');
    wc.reload();
    await reload;
    await click('.flow-header nav button:nth-child(2)');
    await click('.weave-start');
    await until(progress + '?.includes("1 / 576")');
    await click('.flow-header nav button:nth-child(2)');
    await click('[title="Yatay Ayna"]');
    await click('.weave-start');
    await until(full);
    await run(full + '.click()');
    await click('.brand');
    await click('.create-options>button:nth-child(2)');
    await until(query('[title="Yatay Ayna"]'));
    await click('[aria-label="İp sayısını artır"]');
    await until(count + '.value === "13"');
    await until('document.querySelector(".drawing-area").innerText.includes("13 ip · 12 satır")');
    await until(preview + '.innerText.includes("144")');
    assert.equal(await run(query('[title="Yatay Ayna"]') + '.getAttribute("aria-pressed")'), 'false');
    await click('.weave-start');
    await until(full);
    assert.equal(await run(full + '.getAttribute("aria-pressed")'), 'false');
    console.log('EDITOR_FLOW_OK');
    app.exit(0);
  } catch (error) {
    console.error(error);
    app.exit(1);
  }
});
import('../electron/main.mjs');
