'use strict';
/*
 * 網頁版實測（Electron，不帶 preload，等同一般瀏覽器）：
 *   node scripts/build-web.js && npm run webtest          測本機 web/（localhost 伺服器）
 *   BASE=https://latitude1116.github.io/medrecord-formatter/ npm run webtest   測正式網址
 * 檢查：無對外連線、無 console 錯誤、程式檔都帶版本號、分期視窗、離線（只測本機：關掉伺服器後重新整理仍可用）。
 * 只用虛構資料。
 */
const { app, BrowserWindow, session } = require('electron');
const http = require('http');
const path = require('path');
const fs = require('fs');
const os = require('os');

const ROOT = path.join(__dirname, '..', '..');
const WEB = path.join(ROOT, 'web');
const pkg = require(path.join(ROOT, 'package.json'));
// 先清掉前幾次留下的測試 userData（Chromium 關閉時可能又寫回少量檔案，結束時刪不乾淨）
for (const d of fs.readdirSync(os.tmpdir())) if (d.startsWith('medrec-webtest-ud-')) fs.rmSync(path.join(os.tmpdir(), d), { recursive: true, force: true });
const UD = fs.mkdtempSync(path.join(os.tmpdir(), 'medrec-webtest-ud-'));
app.setPath('userData', UD);
// 結束時刪掉這次的 userData（只有虛構資料，但不留暫存）；app.exit 不會觸發 process 的 exit 事件，所以包一層
const realExit = app.exit.bind(app);
app.exit = (code) => { try { fs.rmSync(UD, { recursive: true, force: true }); } catch (e) { /* 略過 */ } realExit(code); };

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok: !!ok });
  console.log((ok ? '  ✓ ' : '  ✗ ') + name + (ok || detail === undefined ? '' : '  → ' + JSON.stringify(detail)));
};

function serve() {
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.xlsx': 'application/octet-stream' };
  const server = http.createServer((req, res) => {
    let f = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (f.endsWith('/')) f += 'index.html';
    const file = path.join(WEB, path.normalize(f));
    if (!file.startsWith(WEB) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((r) => server.listen(0, 'localhost', () => r(server)));
}

app.whenReady().then(async () => {
  const live = process.env.BASE;
  let server = null;
  let base = live;
  if (!live) {
    if (!fs.existsSync(path.join(WEB, 'index.html'))) { console.error('先執行 node scripts/build-web.js'); app.exit(2); return; }
    server = await serve();
    base = 'http://localhost:' + server.address().port + '/';
  }
  const origin = new URL(base).origin;
  const outside = [];
  session.defaultSession.webRequest.onBeforeRequest((d, cb) => {
    if (!d.url.startsWith(origin) && !/^(devtools|data|blob|chrome-extension):/.test(d.url)) outside.push(d.url);
    cb({});
  });
  const win = new BrowserWindow({ width: 1440, height: 920, show: false, webPreferences: { contextIsolation: true } });
  const errors = [];
  win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 3) errors.push(e.message); });
  const js = (c) => win.webContents.executeJavaScript(c);

  try {
    await win.loadURL(base);
    await wait(1500);
    const title = await js('document.title');
    check('標題是網頁版 ' + pkg.version, live ? /網頁版/.test(title) : title.includes(pkg.version), title);
    const unversioned = await js(`[...document.querySelectorAll('script[src], link[rel=stylesheet]')].map((n) => n.getAttribute('src') || n.getAttribute('href')).filter((u) => !/\\?v=/.test(u))`);
    check('所有 js／css 都帶版本號', !unversioned.length, unversioned);

    // 分期：選完癌別自動打開
    await js(`(() => { const p = (s, v) => { const n = document.querySelector(s); n.value = v; n.dispatchEvent(new Event('change', { bubbles: true })); };
      p('.dx-site', 'Breast'); p('.dx-item', '0'); p('.dx-side', 'left'); })()`);
    await wait(400);
    check('選完癌別與側別自動打開分期視窗', await js(`!!document.querySelector('.staging-pop')`));
    await js(`document.querySelector('.staging-pop .btn:not(.btn-primary)').click()`);

    // 病解：乳癌 → 乳房解剖圖，圖片都載入
    await js(`[...document.querySelectorAll('#inputTabs button')].find((b) => b.textContent.includes('病解')).click()`);
    await wait(300);
    await js(`document.querySelectorAll('.edu-step')[1].click()`);
    await wait(800);
    const edu = await js(`({ alt: document.querySelector('.edu-draw img').alt, ok: [...document.querySelectorAll('#eduView img')].every((i) => i.complete && i.naturalWidth > 0), src: document.querySelector('.edu-draw img').getAttribute('src') })`);
    check('病解分頁：乳癌顯示乳房圖、圖片網址帶版本號且載入', edu.alt === '乳房' && edu.ok && /\?v=/.test(edu.src), edu);

    if (server) {
      await wait(1000);
      const sw = await js(`navigator.serviceWorker.getRegistration().then((r) => !!(r && r.active))`);
      check('Service Worker 已啟用', sw);
      await js('window.__before = 1');
      await new Promise((r) => server.close(r));
      server.closeAllConnections && server.closeAllConnections();
      await win.loadURL(base).catch(() => null);
      await wait(1500);
      const ok = await js(`window.__before === undefined && !!document.querySelector('textarea[data-id=dx]') && typeof StagingView === 'object'`).catch(() => false);
      const offImg = await js(`new Promise((r) => { const i = new Image(); i.onload = () => r(i.naturalWidth > 0); i.onerror = () => r(false); i.src = 'assets/edu/s3-cbct.webp' + (/\\?v=[^"]+$/.exec(document.querySelector('script[src*="app.js"]').src) || [''])[0]; })`).catch(() => false);
      check('離線時病解圖片仍可載入', offImg);
      check('伺服器關掉後重新整理仍可使用（離線）', ok);
    }
    check('沒有對外連線', !outside.length, outside);
    check('沒有 console 錯誤', !errors.length, errors);
  } catch (e) {
    check('執行到最後', false, e.message);
  }
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} 通過（${base}）`);
  if (server) server.close();
  app.exit(failed ? 1 : 0);
});
