import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BrowserWindow,
  Menu,
  app,
  dialog,
  ipcMain,
  protocol,
  session,
  shell,
} from 'electron';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(APP_ROOT, 'dist');
const ICON_PATH = path.join(APP_ROOT, 'public', 'icon.png');
const IS_SMOKE_TEST = process.env.ILMEK_SMOKE_TEST === '1';
const DEV_URL = process.env.ILMEK_DEV_URL?.trim() || '';

const APP_ORIGIN = 'app://ilmek-atolyesi';
const DEFAULT_WINDOW = { width: 1400, height: 880 };
const MAX_SAVE_BYTES = 50 * 1024 * 1024;
const CONTENT_SECURITY_POLICY =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' blob: data:; worker-src 'self' blob:; frame-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none';";

function isAllowedOrigin(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.origin === APP_ORIGIN) return true;
    if (DEV_URL && parsed.origin === new URL(DEV_URL).origin) return true;
  } catch {
    return false;
  }
  return false;
}

function openSafeExternal(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || ''));
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      shell.openExternal(parsed.toString()).catch(() => {});
    }
  } catch {
    // Geçersiz URL'leri sessizce reddet
  }
}

app.setName('ilmek-atolyesi');
if (typeof app.setDesktopName === 'function') {
  app.setDesktopName('ilmek-atolyesi.desktop');
}

// Portsuz, güvenli özel protokol (Dexie IndexedDB + ES Module Web Worker destekli)
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.map': 'application/json; charset=utf-8',
};

let mainWindow = null;

function windowStatePath() {
  return path.join(app.getPath('userData'), 'window-state.json');
}

async function loadWindowState() {
  try {
    const raw = await fs.readFile(windowStatePath(), 'utf8');
    const parsed = JSON.parse(raw);
    const width = Math.max(1024, Number(parsed.width) || DEFAULT_WINDOW.width);
    const height = Math.max(680, Number(parsed.height) || DEFAULT_WINDOW.height);
    const state = { width, height, isMaximized: Boolean(parsed.isMaximized) };
    if (Number.isFinite(parsed.x) && Number.isFinite(parsed.y)) {
      state.x = parsed.x;
      state.y = parsed.y;
    }
    return state;
  } catch {
    return { ...DEFAULT_WINDOW, isMaximized: false };
  }
}

async function saveWindowState(win) {
  if (!win || win.isDestroyed()) return;
  try {
    const isMaximized = win.isMaximized();
    const bounds = isMaximized ? win.getNormalBounds() : win.getBounds();
    await fs.mkdir(app.getPath('userData'), { recursive: true });
    await fs.writeFile(
      windowStatePath(),
      JSON.stringify({ ...bounds, isMaximized }, null, 2),
      'utf8',
    );
  } catch {
    // Sessizce yok say
  }
}

function sanitizeFilename(rawName) {
  const base = path.basename(String(rawName || 'bileklik-sablon.png')).trim();
  const cleaned = base.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-');
  return cleaned || 'bileklik-sablon.png';
}

function getSaveFilters(filename) {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.pdf') return [{ name: 'A4 PDF', extensions: ['pdf'] }];
  if (ext === '.png') return [{ name: 'PNG Görseli', extensions: ['png'] }];
  if (ext === '.svg') return [{ name: 'Vektörel SVG', extensions: ['svg'] }];
  throw new Error('Yalnızca PNG, SVG ve PDF kaydedilebilir.');
}

function registerAppProtocol() {
  const resolvedDist = path.resolve(DIST_DIR);

  protocol.handle('app', async (request) => {
    try {
      const reqUrl = new URL(request.url);
      let relPath = decodeURIComponent(reqUrl.pathname || '/');
      if (relPath === '/' || relPath === '') {
        relPath = '/index.html';
      }

      const candidate = path.resolve(resolvedDist, `.${relPath}`);
      if (
        candidate !== resolvedDist &&
        !candidate.startsWith(`${resolvedDist}${path.sep}`)
      ) {
        return new Response('Yasak erişim', {
          status: 403,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      }

      let targetFile = candidate;
      let stat;
      try {
        stat = await fs.stat(targetFile);
        if (stat.isDirectory()) {
          targetFile = path.join(targetFile, 'index.html');
          stat = await fs.stat(targetFile);
        }
      } catch {
        // SPA fallback yalnızca uzantısız yollar için
        if (!path.extname(relPath)) {
          targetFile = path.join(resolvedDist, 'index.html');
        } else {
          return new Response('Dosya bulunamadı', {
            status: 404,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }
      }

      const ext = path.extname(targetFile).toLowerCase();
      const mimeType = MIME_TYPES[ext] || 'application/octet-stream';
      const data = await fs.readFile(targetFile);

      const headers = {
        'Content-Type': mimeType,
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Cache-Control': targetFile.includes(`${path.sep}assets${path.sep}`)
          ? 'public, max-age=31536000, immutable'
          : 'no-cache',
      };
      if (ext === '.html') {
        headers['Content-Security-Policy'] = CONTENT_SECURITY_POLICY;
      }

      return new Response(data, {
        status: 200,
        headers,
      });
    } catch (err) {
      console.error('[app://ilmek-atolyesi]', err);
      return new Response('Sunucu hatası', {
        status: 500,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
  });
}

function registerIpcHandlers() {
  ipcMain.handle('pattern:pdf', (event) => {
    if (event.senderFrame !== event.sender.mainFrame) throw new Error('Geçersiz baskı isteği.');
    return event.sender.printToPDF({
      pageSize: 'A4',
      preferCSSPageSize: true,
      printBackground: true,
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
    });
  });

  ipcMain.handle('file:save', async (event, payload = {}) => {
    if (event.senderFrame !== event.sender.mainFrame) {
      throw new Error('Geçersiz dosya kayıt isteği.');
    }
    const win = BrowserWindow.fromWebContents(event.sender) || mainWindow;
    const safeName = sanitizeFilename(payload?.defaultFilename);
    const data = payload?.data;

    if (
      !(data instanceof Uint8Array) ||
      data.byteLength === 0 ||
      data.byteLength > MAX_SAVE_BYTES
    ) {
      throw new Error('Kaydedilecek dosya verisi geçersiz.');
    }

    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: 'Dosyayı Kaydet',
      defaultPath: path.join(app.getPath('documents'), safeName),
      filters: getSaveFilters(safeName),
    });

    if (canceled || !filePath) {
      return { canceled: true };
    }

    const buf = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    await fs.writeFile(filePath, buf);
    return {
      canceled: false,
      filePath,
      filename: path.basename(filePath),
    };
  });
}

async function runSmokeTest(win) {
  const consoleErrors = [];
  const failedRequests = [];

  win.webContents.on('console-message', (details) => {
    if (details.level === 'error') {
      consoleErrors.push(details.message || String(details));
    }
  });
  win.webContents.on('did-fail-load', (_event, code, desc, url) => {
    failedRequests.push({ code, desc, url });
  });
  win.webContents.session.webRequest.onErrorOccurred((details) => {
    if (!details.url.startsWith('data:')) {
      failedRequests.push({ error: details.error, url: details.url });
    }
  });

  const timeout = setTimeout(() => {
    console.error('ELECTRON_SMOKE_FAIL', { reason: 'timeout', consoleErrors, failedRequests });
    app.exit(1);
  }, 10000);

  try {
    // Dexie seed ve ilk çizim için bekle
    let result = null;
    for (let i = 0; i < 32; i += 1) {
      result = await win.webContents.executeJavaScript(`(() => {
        document.querySelector('.flow-header nav button:nth-child(2)')?.click();
        const titleInput = document.querySelector('input[aria-label="Proje adı"]');
        const canvases = Array.from(document.querySelectorAll('canvas'));
        const nonEmptyCanvas = canvases.some((c) => c.width > 0 && c.height > 0);
        const fontsLoaded = Array.from(document.fonts)
          .filter((f) => f.status === 'loaded')
          .map((f) => f.family);
        return {
          title: document.title,
          isDesktop: Boolean(window.ilmekDesktop && window.ilmekDesktop.isDesktop),
          hasTitle: Boolean(titleInput?.value.trim()),
          titleValue: titleInput ? titleInput.value : '',
          canvasCount: canvases.length,
          nonEmptyCanvas,
          workerSupported: typeof Worker === 'function',
          fontsLoadedCount: new Set(fontsLoaded).size,
        };
      })()`);
      if (result.hasTitle && result.nonEmptyCanvas && result.isDesktop) {
        break;
      }
      await new Promise((r) => setTimeout(r, 250));
    }

    // Worker oluşturma kontrolü
    const workerOk = await win.webContents.executeJavaScript(`(() => {
      try {
        const b = new Blob(['self.postMessage("ok")'], { type: 'text/javascript' });
        const u = URL.createObjectURL(b);
        return new Promise((resolve) => {
          const w = new Worker(u);
          w.onmessage = () => { w.terminate(); URL.revokeObjectURL(u); resolve(true); };
          w.onerror = () => { w.terminate(); URL.revokeObjectURL(u); resolve(false); };
        });
      } catch {
        return false;
      }
    })()`);

    clearTimeout(timeout);
    const summary = {
      ...result,
      workerOk,
      consoleErrorsCount: consoleErrors.length,
      failedRequestsCount: failedRequests.length,
    };

    if (
      !result?.isDesktop ||
      !result?.hasTitle ||
      !result?.nonEmptyCanvas ||
      !workerOk ||
      consoleErrors.length > 0 ||
      failedRequests.length > 0
    ) {
      console.error('ELECTRON_SMOKE_FAIL', { summary, consoleErrors, failedRequests });
      app.exit(1);
      return;
    }

    console.log('ELECTRON_SMOKE_OK', JSON.stringify(summary));
    app.exit(0);
  } catch (err) {
    clearTimeout(timeout);
    console.error('ELECTRON_SMOKE_FAIL', err);
    app.exit(1);
  }
}

async function createWindow() {
  const winState = IS_SMOKE_TEST
    ? { ...DEFAULT_WINDOW, isMaximized: false }
    : await loadWindowState();

  const win = new BrowserWindow({
    width: winState.width,
    height: winState.height,
    x: winState.x,
    y: winState.y,
    minWidth: 1024,
    minHeight: 680,
    title: 'İlmek Atölyesi — Arkadaş Bilekliği Şablon Stüdyosu',
    icon: fsSync.existsSync(ICON_PATH) ? ICON_PATH : undefined,
    backgroundColor: '#161412',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow = win;

  win.webContents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    openSafeExternal(url);
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (!isAllowedOrigin(url)) {
      event.preventDefault();
      openSafeExternal(url);
    }
  });

  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      event.preventDefault();
      win.setFullScreen(!win.isFullScreen());
      return;
    }
    if (input.control && input.shift && input.key.toLowerCase() === 'i') {
      event.preventDefault();
      win.webContents.toggleDevTools();
      return;
    }
    if (input.control && !input.shift && input.key.toLowerCase() === 'q') {
      event.preventDefault();
      app.quit();
    }
  });

  win.on('resize', () => {
    if (!IS_SMOKE_TEST) void saveWindowState(win);
  });
  win.on('move', () => {
    if (!IS_SMOKE_TEST) void saveWindowState(win);
  });
  win.on('close', () => {
    if (!IS_SMOKE_TEST) void saveWindowState(win);
  });
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
  });

  if (!IS_SMOKE_TEST) {
    win.once('ready-to-show', () => {
      if (winState.isMaximized) win.maximize();
      win.show();
    });
  } else {
    win.webContents.once('did-finish-load', () => {
      void runSmokeTest(win);
    });
  }

  await win.loadURL(DEV_URL || `${APP_ORIGIN}/`);
}

const gotLock = IS_SMOKE_TEST ? true : app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);

    session.defaultSession.setPermissionCheckHandler((_wc, permission, requestingOrigin) => {
      if (permission === 'clipboard-sanitized-write') {
        return isAllowedOrigin(requestingOrigin);
      }
      return false;
    });

    session.defaultSession.setPermissionRequestHandler((wc, permission, callback, details) => {
      if (permission === 'clipboard-sanitized-write') {
        const requestingUrl = details?.requestingUrl || wc?.getURL() || '';
        return callback(isAllowedOrigin(requestingUrl));
      }
      return callback(false);
    });

    registerAppProtocol();
    registerIpcHandlers();
    await createWindow();
  });

  app.on('window-all-closed', () => {
    app.quit();
  });
}
