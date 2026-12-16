'use strict';
/*
 * 產生網頁版（GitHub Pages）到 web/：
 *   node scripts/build-web.js
 * 內容 = src/renderer + src/shared + 空白名單範本；不含任何範例病歷。
 * 網頁的安全設定改成「只能讀取本站檔案」，頁面無法把資料送到任何地方。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'web');
const pkg = require(path.join(ROOT, 'package.json'));

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'shared'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });

const copyJs = (from, to) => {
  for (const f of fs.readdirSync(from).filter((x) => /\.(js|css)$/.test(x))) fs.copyFileSync(path.join(from, f), path.join(to, f));
};
copyJs(path.join(ROOT, 'src/renderer'), OUT);
copyJs(path.join(ROOT, 'src/shared'), path.join(OUT, 'shared'));
fs.copyFileSync(path.join(ROOT, 'src/assets/patient_list_template.xlsx'), path.join(OUT, 'assets/patient_list_template.xlsx'));
// 病解分頁的卡通圖（開發時生成、隨程式發布；執行時不連網）
fs.mkdirSync(path.join(OUT, 'assets/edu'), { recursive: true });
const eduImgs = fs.readdirSync(path.join(ROOT, 'src/assets/edu')).filter((f) => f.endsWith('.webp'));
for (const f of eduImgs) fs.copyFileSync(path.join(ROOT, 'src/assets/edu', f), path.join(OUT, 'assets/edu', f));

const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";
let html = fs.readFileSync(path.join(ROOT, 'src/renderer/index.html'), 'utf8');
const before = html;
html = html
  .replace(/(<meta http-equiv="Content-Security-Policy"\s+content=")[^"]*(")/, (m, a, b) => a + CSP + b)
  .replace(/src="\.\.\/shared\//g, 'src="shared/')
  .replace('<meta name="referrer" content="no-referrer">', '<meta name="referrer" content="no-referrer">\n  <meta name="robots" content="noindex, nofollow">')
  .replace(/<title>([^<]*)<\/title>/, (m, t) => '<title>' + t + '（網頁版 ' + pkg.version + '）</title>')
  // 每個 js／css 網址加版本號：改版後瀏覽器一定抓新檔，不會新舊混用（GitHub Pages 會快取約 10 分鐘）
  .replace(/(<script src="|<link rel="stylesheet" href=")([^"?]+\.(?:js|css))"/g, (m, a, f) => a + f + '?v=' + pkg.version + '"')
  // 網頁版才有的離線支援（桌面版是本機檔案，不需要）
  .replace('</body>', '  <script src="sw-register.js?v=' + pkg.version + '"></script>\n</body>');
if (html === before || !html.includes(CSP) || html.includes('../shared/') || !html.includes('sw-register.js')) throw new Error('index.html 格式改變，請更新 build-web.js');
fs.writeFileSync(path.join(OUT, 'index.html'), html);
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');

// 離線：Service Worker 只快取本站的程式檔（html／js／css／空白範本），不碰任何病歷或名單內容
const assets = ['./'].concat(
  [...html.matchAll(/(?:src|href)="([^"]+\?v=[^"]+)"/g)].map((m) => m[1]),
  ['assets/patient_list_template.xlsx'],
  eduImgs.map((f) => 'assets/edu/' + f + '?v=' + pkg.version),
);
fs.writeFileSync(path.join(OUT, 'sw-register.js'), `'use strict';
// 網頁版離線支援：註冊 Service Worker（只快取程式檔）
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
`);
fs.writeFileSync(path.join(OUT, 'sw.js'), `'use strict';
// 由 scripts/build-web.js 產生。只快取本站程式檔；病歷與名單只在記憶體，不經過這裡。
const CACHE = 'medrec-${pkg.version}';
const ASSETS = ${JSON.stringify(assets, null, 2)};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('medrec-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // 頁面：有網路就抓最新版（才看得到新版本），沒網路用快取
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
      .then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('./', copy)); } return res; })
      .catch(() => caches.match('./')));
    return;
  }
  // 程式檔網址帶版本號，內容固定：快取優先
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
`);

// 防呆：網頁版不可含任何 docx／非範本的 xlsx
const all = [];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : all.push(path.relative(OUT, path.join(d, e.name)))));
walk(OUT);
const bad = all.filter((f) => /\.(docx?|xls)$/i.test(f) || (/\.xlsx$/i.test(f) && f !== path.join('assets', 'patient_list_template.xlsx')));
if (bad.length) throw new Error('網頁版不可包含：' + bad.join(', '));
console.log('web/ 已產生 ' + all.length + ' 個檔案（' + pkg.version + '）');
