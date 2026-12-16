'use strict';
/*
 * 推送前的個資比對：npm run phiscan
 * 比對字串來源（都在本機 templates/，已列入 .gitignore，不會上傳）：
 *   - 真實名單 Excel 的姓名與病歷號
 *   - 報告檔名裡的病歷號與姓名
 *   - 報告內容（txt／docx）表頭「【病歷號 姓名】」的身分
 * 比對對象：
 *   - 所有會進 git 的檔案（git ls-files -co --exclude-standard）
 *   - git 全部歷史的每個檔案版本、檔名、commit 訊息與作者（推上 GitHub 後歷史也公開）
 *   - Excel／Word 等 zip 格式會解開內容一起比對
 * 只印命中的檔名、commit 編號與數量，不印任何姓名或病歷號。讀不到真實檔案時報錯（避免誤以為通過）。
 */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { execSync, execFileSync } = require('child_process');
const PROJ = process.env.PROJ || path.join(__dirname, '..', '..');
const X = require(path.join(PROJ, 'src/main/xlsx.js'));
const Roster = require(path.join(PROJ, 'src/shared/roster.js'));

/** zip（xlsx／docx）裡每個檔案的文字 */
function unzipTexts(buf) {
  const out = [];
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) return out;
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0, n = buf.readUInt16LE(eocd + 10); i < n; i++) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20), off = buf.readUInt32LE(p + 42);
    const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
    try { const d = buf.subarray(start, start + size); out.push((method === 8 ? zlib.inflateRawSync(d) : d).toString('utf8')); } catch (e) { /* 略過壞檔 */ }
    p += 46 + buf.readUInt16LE(p + 28) + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return out;
}
const textOf = (buf) => [buf.toString('utf8'), ...(buf[0] === 0x50 && buf[1] === 0x4b ? unzipTexts(buf) : [])].join('\n');
const walk = (d, out = []) => { for (const f of fs.readdirSync(d)) { const q = path.join(d, f); fs.statSync(q).isDirectory() ? walk(q, out) : out.push(q); } return out; };

(async () => {
  const arch = path.join(PROJ, 'templates/Archive');
  if (!fs.existsSync(arch)) { console.error('找不到 templates/Archive：這台電腦沒有真實檔案，無法比對'); process.exit(2); }
  const set = new Set();
  const add = (s) => { s = String(s || '').trim(); if (s.length >= 2) set.add(s); };
  for (const f of fs.readdirSync(arch).filter((f) => f.startsWith('新治療病人名單_') && f.endsWith('.xlsx'))) {
    const r = await X.readPatients(fs.readFileSync(path.join(arch, f)));
    for (const p of r.patients) { add(p.name); if (String(p.mrn || '').trim().length >= 5) add(p.mrn); }
  }
  const reports = [];
  for (const d of ['Pca_case', 'New_202612'].map((x) => path.join(arch, x)).concat(path.join(PROJ, 'templates/New')))
    if (fs.existsSync(d)) reports.push(...walk(d));
  for (const q of reports) {
    // 檔名：病歷號（6 碼以上，排除名單檔名的民國日期）與中文姓名
    const n = path.parse(q).name;
    for (const m of n.match(/\d{6,}/g) || []) add(m);
    for (const m of n.match(/[一-鿿]{2,4}/g) || []) if (!/報告|病理|超音波|手術|切片|核醫|淋巴|攝影|乳房|腮腺|攝護腺|初診|紀錄|記錄|影像|檢查|病歷/.test(m)) add(m);
    // 內容：表頭「【病歷號 姓名】」
    if (/\.(txt|docx)$/i.test(q)) for (const id of Roster.identities([textOf(fs.readFileSync(q))])) { add(id.name); add(id.mrn); }
  }
  const strs = [...set];
  if (!strs.length) { console.error('比對字串為 0，可能讀不到真實名單'); process.exit(2); }
  let hits = 0;
  const scan = (label, text) => { const c = strs.filter((s) => text.includes(s)).length; if (c) { hits += c; console.log('HIT', label, c); } };
  const mask = (s) => s.replace(/[一-鿿]{2,}/g, '＊');

  // 1. 目前的檔案
  const files = execSync('git ls-files -co --exclude-standard', { cwd: PROJ }).toString().split('\n').filter(Boolean);
  for (const f of files) { let b; try { b = fs.readFileSync(path.join(PROJ, f)); } catch (e) { continue; } scan(f, textOf(b)); }
  // 2. git 全部歷史
  const objs = execSync('git rev-list --all --objects', { cwd: PROJ, maxBuffer: 1 << 28 }).toString().split('\n').filter(Boolean);
  const types = execFileSync('git', ['cat-file', '--batch-check=%(objectname) %(objecttype)'], { cwd: PROJ, input: objs.map((l) => l.split(' ')[0]).join('\n'), maxBuffer: 1 << 28 })
    .toString().split('\n').filter(Boolean).reduce((m, l) => { const [s, t] = l.split(' '); m[s] = t; return m; }, {});
  let blobs = 0;
  for (const line of objs) {
    const [sha, ...rest] = line.split(' ');
    if (types[sha] !== 'blob') continue;
    blobs++;
    scan('歷史 ' + sha.slice(0, 7) + ' ' + mask(rest.join(' ')), textOf(execFileSync('git', ['cat-file', 'blob', sha], { cwd: PROJ, maxBuffer: 1 << 28 })));
  }
  scan('歷史檔名', objs.join('\n'));
  scan('commit 訊息與作者', execSync('git log --all --format=%an%n%ae%n%B', { cwd: PROJ, maxBuffer: 1 << 28 }).toString());

  console.log('比對字串 ' + strs.length + ' 個、目前檔案 ' + files.length + ' 個、歷史檔案版本 ' + blobs + ' 個、命中 ' + hits);
  process.exit(hits ? 1 : 0);
})();
