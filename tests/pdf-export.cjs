// Run after npm run build with node_modules/.bin/electron tests/pdf-export.cjs
const { app } = require('electron');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const { setTimeout: wait } = require('node:timers/promises');

app.setPath('userData', mkdtempSync(join(tmpdir(), 'ilmek-pdf-test-')));
setTimeout(() => { console.error('PDF export test timed out'); app.exit(1); }, 90000);

app.once('browser-window-created', async (_, win) => {
  const wc = win.webContents;
  const consoleErrors = [];
  wc.on('console-message', (details) => {
    if (details.level === 'error') consoleErrors.push(details.message || String(details));
  });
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
  try {
    await once(wc, 'did-finish-load');
    win.setContentSize(1280, 800);
    await click('[aria-label="Rehberi kapat"]');

    // 1. Open Export drawer and select PDF for the default Normal project
    await click('.export-btn');
    await until(byText('.out-row button', 'PDF'));
    assert.equal(await run('document.querySelectorAll(".out select").length'), 0, 'ExportStudio should not use native <select>');
    await run(`${byText('.out-row button', 'PDF')}.click()`);

    // Page 1 must immediately show the vector diagram SVG with knot circles and continuous paths
    await until(query('.pdf-preview .pdf-diagram-svg'));
    const normalStats = await run(`(() => {
      const svg = document.querySelector('.pdf-preview .pdf-diagram-svg');
      const box = document.querySelector('.pdf-preview .pdf-sheet');
      const footerText = box?.querySelector('footer b')?.textContent?.trim() || '';
      return {
        circles: svg?.querySelectorAll('circle').length || 0,
        paths: svg?.querySelectorAll('path').length || 0,
        hasLegend: Boolean(document.querySelector('.pdf-preview .pdf-legend')),
        footerText,
      };
    })()`);
    assert.ok(normalStats.circles > 10, 'Expected Normal PDF knot circles');
    assert.ok(normalStats.paths > 10, 'Expected Normal PDF string/arrow paths');
    assert.equal(normalStats.hasLegend, true, 'Expected color legend on page 1');
    const totalWithGuide = Number(normalStats.footerText.split('/')[1]?.trim());
    assert.ok(totalWithGuide >= 2, 'Expected at least 2 pages with yarn guide');

    // 2. Toggle off "İp ve kesim listesi" -> reduces page count (pure şablon PDF)
    await run(`[...document.querySelectorAll('.out-side label')].find(l => l.innerText.includes('İp ve kesim listesi')).querySelector('input').click()`);
    await wait(100);
    const totalWithoutGuide = await run(`Number(document.querySelector('.pdf-preview .pdf-sheet footer b')?.textContent?.split('/')[1]?.trim())`);
    assert.ok(totalWithoutGuide < totalWithGuide, `Expected fewer pages without yarn guide (${totalWithoutGuide} < ${totalWithGuide})`);

    // Toggle legend off & test Dark / Mono PDF themes
    await run(`[...document.querySelectorAll('.out-side label')].find(l => l.innerText.includes('Renk anahtarı')).querySelector('input').click()`);
    await until('!document.querySelector(".pdf-preview .pdf-legend")');

    // Switch to Koyu (dark) PDF theme
    await run(`${byText('.out-row button', 'Koyu')}.click()`);
    await until(query('.pdf-preview .pdf-sheet.pdf-dark'));
    const darkBg = await run(`getComputedStyle(document.querySelector('.pdf-preview .pdf-sheet.pdf-dark')).backgroundColor`);
    assert.equal(darkBg, 'rgb(22, 20, 18)', `Expected dark PDF background rgb(22, 20, 18), got ${darkBg}`);

    // Verify dark printToPDF bytes start with %PDF-
    const darkPdfHeader = await run(`(async () => {
      const bytes = await window.ilmekDesktop.printPatternPdf();
      const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
      return String.fromCharCode(arr[0], arr[1], arr[2], arr[3], arr[4]);
    })()`);
    assert.equal(darkPdfHeader, '%PDF-', 'Expected valid dark PDF header bytes');

    // Switch to Siyah beyaz then back to Açık
    await run(`${byText('.out-row button', 'Siyah beyaz')}.click()`);
    await until('!document.querySelector(".pdf-preview .pdf-sheet.pdf-dark")');
    await run(`${byText('.out-row button', 'Açık')}.click()`);
    await wait(60);
    await run(`[...document.querySelectorAll('.out-side label')].find(l => l.innerText.includes('Renk anahtarı')).querySelector('input').click()`);
    await run(`[...document.querySelectorAll('.out-side label')].find(l => l.innerText.includes('İp ve kesim listesi')).querySelector('input').click()`);

    // 3. Test Booklet mode ("Desen kitapçığı")
    await run(`${byText('.out-row button', 'Desen kitapçığı')}.click()`);
    await until(query('.pdf-preview .pdf-entry'));
    await run(`${byText('.out-row button', 'Tek desen')}.click()`);
    await until(query('.pdf-preview .pdf-diagram-svg'));

    // 4. Test real Electron printToPDF bytes
    const pdfHeader = await run(`(async () => {
      const bytes = await window.ilmekDesktop.printPatternPdf();
      const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
      return String.fromCharCode(arr[0], arr[1], arr[2], arr[3], arr[4]);
    })()`);
    assert.equal(pdfHeader, '%PDF-', 'Expected valid PDF header bytes');

    // 5. Close Export, create an Alpha sample, and verify Alpha PDF diagram
    await click('[aria-label="Paneli kapat"]');
    await until('!document.querySelector("[role=dialog]")');
    await click('.sample-grid button');
    await until(query('.project-bar'));
    await click('.export-btn');
    await until(byText('.out-row button', 'PDF'));
    await run(`${byText('.out-row button', 'PDF')}.click()`);
    await until(query('.pdf-preview .pdf-diagram-svg'));
    const alphaCircles = await run(`document.querySelector('.pdf-preview .pdf-diagram-svg')?.querySelectorAll('circle').length || 0`);
    assert.ok(alphaCircles > 100, `Expected Alpha PDF knot circles, got ${alphaCircles}`);

    assert.equal(consoleErrors.length, 0, `Unexpected console errors: ${consoleErrors.join('; ')}`);
    console.log('PDF_EXPORT_OK', JSON.stringify({ normalStats, alphaCircles, totalWithGuide, totalWithoutGuide }));
    app.exit(0);
  } catch (error) {
    console.error(error);
    app.exit(1);
  }
});
import('../electron/main.mjs');
