'use strict';
/*
 * 推送前的個資比對：npm run phiscan
 * 從本機 templates/Archive（已列入 .gitignore，不會上傳）的真實名單讀姓名與病歷號，加上報告檔名裡的病歷號與姓名，
 * 比對所有會進 git 的檔案（git ls-files -co --exclude-standard）。只印命中的檔名與數量，不印任何姓名或病歷號。
 * 這台電腦沒有真實檔案時，比對字串為 0 個，直接報錯（避免誤以為通過）。
 */
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const PROJ = process.env.PROJ || path.join(__dirname, '..', '..');
const X = require(path.join(PROJ, 'src/main/xlsx.js'));
(async () => {
  const set = new Set();
  const arch = path.join(PROJ, 'templates/Archive');
  if (!fs.existsSync(arch)) { console.error('找不到 templates/Archive：這台電腦沒有真實檔案，無法比對'); process.exit(2); }
  for (const f of fs.readdirSync(arch).filter((f) => f.startsWith('新治療病人名單_') && f.endsWith('.xlsx'))) {
    const r = await X.readPatients(fs.readFileSync(path.join(arch, f)));
    for (const p of r.patients) { if (p.name && p.name.trim().length >= 2) set.add(p.name.trim()); if (p.mrn && String(p.mrn).trim().length >= 5) set.add(String(p.mrn).trim()); }
  }
  const names = [];
  for (const d of ['Pca_case', 'New_202612'].map((x) => path.join(arch, x)).concat(path.join(PROJ, 'templates/New')))
    if (fs.existsSync(d)) for (const f of fs.readdirSync(d)) names.push(path.parse(f).name);
  for (const n of names) {
    for (const m of n.match(/\d{6,}/g) || []) set.add(m);
    for (const m of n.match(/[一-鿿]{2,4}/g) || []) if (!/報告|病理|超音波|手術|切片|核醫|淋巴|攝影|乳房|腮腺|攝護腺|初診|紀錄|記錄|影像|檢查|病歷/.test(m)) set.add(m);
  }
  const strs = [...set];
  const files = execSync('git ls-files -co --exclude-standard', { cwd: PROJ }).toString().split('\n').filter(Boolean);
  let hits = 0;
  for (const f of files) {
    let t; try { t = fs.readFileSync(path.join(PROJ, f), 'utf8'); } catch { continue; }
    const c = strs.filter((s) => t.includes(s)).length;
    if (c) { hits += c; console.log('HIT', f, c); }
  }
  console.log('比對字串 ' + strs.length + ' 個、檔案 ' + files.length + ' 個、命中 ' + hits);
  if (!strs.length) { console.error('比對字串為 0，可能讀不到真實名單'); process.exit(2); }
  process.exit(hits ? 1 : 0);
})();
