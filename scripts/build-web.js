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

const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";
let html = fs.readFileSync(path.join(ROOT, 'src/renderer/index.html'), 'utf8');
const before = html;
html = html
  .replace(/(<meta http-equiv="Content-Security-Policy"\s+content=")[^"]*(")/, (m, a, b) => a + CSP + b)
  .replace(/src="\.\.\/shared\//g, 'src="shared/')
  .replace('<meta name="referrer" content="no-referrer">', '<meta name="referrer" content="no-referrer">\n  <meta name="robots" content="noindex, nofollow">')
  .replace(/<title>([^<]*)<\/title>/, (m, t) => '<title>' + t + '（網頁版 ' + pkg.version + '）</title>');
if (html === before || !html.includes(CSP) || html.includes('../shared/')) throw new Error('index.html 格式改變，請更新 build-web.js');
fs.writeFileSync(path.join(OUT, 'index.html'), html);
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');

// 防呆：網頁版不可含任何 docx／非範本的 xlsx
const all = [];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : all.push(path.relative(OUT, path.join(d, e.name)))));
walk(OUT);
const bad = all.filter((f) => /\.(docx?|xls)$/i.test(f) || (/\.xlsx$/i.test(f) && f !== path.join('assets', 'patient_list_template.xlsx')));
if (bad.length) throw new Error('網頁版不可包含：' + bad.join(', '));
console.log('web/ 已產生 ' + all.length + ' 個檔案（' + pkg.version + '）');
