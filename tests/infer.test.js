'use strict';
// 報告內容與人名皆為虛構，只保留院內報告的版面格式
const test = require('node:test');
const assert = require('node:assert');
const Clip = require('../src/shared/clip.js');
const Deid = require('../src/shared/deid.js');
const Defaults = require('../src/shared/defaults.js');
const Infer = require('../src/shared/infer.js');
const cfg = Defaults.defaultConfig();

const head = (row, rep = '2026/05/06') => `============【9990001  王小明】============
ICD_10_PCS代碼:  檢查部位:  LOINC:
開單日期:2026/05/01 13:30:00  檢查日期:2026/05/03 14:33:00  報告日期:${rep} 10:32:42
王小明    ${row}
`;
const path = (body, no = 'N0000001C') => head('病理科            收件日：2026/05/03       林大同   孫中中   Ming-Hua') + `病理報告  病理編號：${no}   發行日期:2026/05/06

${body}
     Pathologist: DR. Ming-Hua Sun   孫中中  病解專醫字第 000999 號
`;
const img = (title, body, rep) => head('MRI    2026/05/03 14:33:00       林大同   周美玉   周美玉  ', rep) + `放射線檢查診斷:
${title}

${body}
`;
const psa = (v, date) => head('核醫    免疫    ' + date + ' 13:52:17       林大同   趙文文', date) + `檢體日期:${date}
ITEM Radioimmunoassay for   PSA
RESULT:         H ${v} ng/mL
REMARKS:         報告單位：某某組
`;

/** 和 app.js 的 examReports 一樣：先遮蔽、裁切，再交給推測 */
function reportsOf(...boxes) {
  const out = [];
  for (const text of boxes) {
    const r = Deid.deidentify(text, { rules: cfg.rules, terms: Deid.propagatedTerms(text, cfg.rules), mode: 'mask' });
    const slice = (s, e) => Deid.sliceSegments(r.segments, s, e).map((x) => x.text).join('');
    const join = (ranges) => ranges.map(([s, e]) => slice(s, e)).join(' ');
    const items = Clip.clip(text, cfg.clip);
    if (!items) { out.push({ name: '', date: '', text: r.output }); continue; }
    for (const it of items) {
      const lines = it.lines.filter((l) => !l.noise);
      out.push({ name: it.heading || it.name, date: it.date, text: lines.map((l) => join(l.ranges)).join('\n'), kept: lines.filter((l) => l.keep).map((l) => join(l.out)) });
    }
  }
  return out;
}
const run = (...boxes) => Infer.infer(reportsOf(...boxes), { codes: cfg.codes, words: cfg.clip.words });
const NAMES = ['王小明', '9990001', '林大同', '周美玉', '趙文文', '孫中中', 'Ming-Hua', 'N0000001C', '000999'];
const noPhi = (o) => {
  const all = JSON.stringify(o);
  for (const s of NAMES) assert.ok(!all.includes(s), '依據裡不可有個資：' + s);
};

test('手術病理（唾液腺）：部位、側別、組織型態、依大小與淋巴結推估 pTN；依據已遮蔽', () => {
  const o = run(path(`Parotid gland, right, superficial parotidectomy ---
acinic cell carcinoma (see description)
Lymph node, level II, neck, right, selective neck dissection ---Negative for metastasis (0/7)

MICROSCOPIC FINDINGS:
Histologic type: Acinic cell carcinoma
Tumor size: 1.2x1x1 cm
Extra-salivary gland soft tissue invasion: Present
Lymph nodes: Negative for metastasis (0/7)
Distant Metastasis (pM) pMx: Not applicable.`));
  assert.strictEqual(o.site.id, 'salivary');
  assert.match(o.dx, /^Right parotid gland acinic cell carcinoma, pT1N0M0, stage I\b/);
  const by = (k) => o.findings.find((f) => f.key === k);
  assert.match(by('t').how, /大小/);
  assert.match(by('n').how, /0\/7/);
  assert.ok(by('t-ext'), '腺體外侵犯要提醒（顯微鏡下不算 T3）');
  assert.ok(o.warnings.some((w) => /M0/.test(w)), 'M0 是假設，要講明');
  assert.ok(!o.findings.some((f) => f.key === 'm' && f.value === 'M1'), '分期定義行不是轉移');
  assert.ok(o.plans.some((p) => p.code === 'sal'));
  noPhi(o);
});

test('乳癌：切片 grade／ER／PR／HER2、MRI 寫的 cTNM → 解剖與臨床預後分期', () => {
  const o = run(
    path('Breast, left, core needle biopsy ---\nInvasive ductal carcinoma, Nottingham histologic grade 2\nER: positive (90%)\nPR: positive (60%)\nHER2: negative (1+)'),
    img('Breast M.R.I. WITH CONTRAST', 'IMP : Left breast cancer with left axillary lymphadenopathy, cT2N1M0.'));
  assert.strictEqual(o.site.id, 'breast');
  assert.match(o.dx, /^Left breast invasive ductal carcinoma, cT2N1M0/);
  assert.match(o.dx, /stage IIB/);
  assert.match(o.dx, /clinical prognostic stage/);
  for (const k of ['g', 'er', 'pr', 'her2']) assert.ok(o.findings.some((f) => f.key === k), k);
  noPhi(o);
});

test('攝護腺：iPSA 取最早、Gleason 取最高、骨掃描沒轉移 → M0 有依據', () => {
  const o = run(
    path('Prostate, right, needle biopsy ---\nAdenocarcinoma, Gleason score 3+4=7\nProstate, left, needle biopsy ---\nAdenocarcinoma, Gleason score 4+4=8'),
    psa('8.00', '2026/05/01'), psa('12.50', '2026/03/01'),
    img('Prostate M.R.I. WITH CONTRAST', 'IMP : Prostate cancer with right extraprostatic extension, cT3aN0.'),
    head('核子醫類    造影(1)    2026/05/06 14:26:24    林大同    趙文文') + 'PROCEDURE: 63611 TC-99M MDP WHOLE BODY SCAN\nRESULT:\nNo evidence of bone metastasis.\n');
  assert.strictEqual(o.site.id, 'prostate');
  assert.match(o.dx, /cT3aN0M0/);
  assert.match(o.dx, /iPSA 12\.5/);
  assert.match(o.dx, /GS 4\+4/);
  assert.match(o.findings.find((f) => f.key === 'm').how, /沒有遠端轉移/);
  noPhi(o);
});

test('遠端轉移：影像明確寫骨轉移 → M1；否定句與「no residual carcinoma」不算', () => {
  const o = run(
    path('Lung, right lower lobe, CT-guided biopsy ---\nAdenocarcinoma'),
    img('Chest C.T. WITH CONTRAST', 'IMP : Right lower lobe lung cancer, cT2aN2.\nMultiple bone metastases in thoracic spine.'));
  assert.strictEqual(o.site.id, 'lung');
  assert.match(o.dx, /^Right lung adenocarcinoma/);
  assert.strictEqual(o.sel.t, 'T2a');
  assert.strictEqual(o.findings.find((f) => f.key === 'm').value, 'M1');
  // AJCC V9 肺癌的 N2、M1 要再細分：講明，不自己挑
  assert.ok(o.warnings.some((w) => /N2a／N2b/.test(w)), 'N2 要細分');
  assert.ok(o.warnings.some((w) => /M1a/.test(w)), 'M1 要細分');

  const n = run(path('Breast, left, partial mastectomy, no residual carcinoma.\nSurgical margins:\n  Uninvolved by carcinoma.'));
  assert.ok(!n.findings.some((f) => f.key === 'histology'), '否定的組織型態不算');
  assert.match(n.base, /^Left breast/);
});

test('沒有報告、讀不到癌別：不亂猜', () => {
  assert.strictEqual(run().dx, '');
  const o = run(img('Chest X-RAY', 'IMP : No active lung lesion.'));
  assert.strictEqual(o.dx, '');
  assert.strictEqual(o.findings.length, 0);
});

test('攝護腺切片沒有 TNM：推測的 Dx 仍帶 iPSA 與 GS（分期視窗會讀回來）；labs() 取最早 PSA、最高 Gleason', () => {
  const sites = require('../src/shared/staging.js').sitesOf('');
  const reps = [
    { name: '切片病理', date: '2026/10/23', text: 'Prostate, right, transrectal biopsy, adenocarcinoma (conventional acinar), Gleason score 4+3=7, involving 2 cores.\nProstate, left, biopsy, adenocarcinoma, Gleason score 4+4=8.' },
    { name: '檢驗', date: '2026/11/01', text: 'PSA 9.1 ng/mL' },
    { name: '檢驗', date: '2026/09/01', text: 'PSA 23.5 ng/mL' },
  ];
  const r = Infer.infer(reps, { sites, codes: cfg.codes, words: cfg.clip.words });
  assert.strictEqual(r.dx, 'Prostate adenocarcinoma, iPSA 23.5, GS 4+4');
  const lab = Infer.labs(reps);
  assert.strictEqual(lab.psa.v, '23.5');
  assert.strictEqual(lab.psa.n, 2);
  assert.strictEqual(lab.gleason.v, '4+4');
  assert.deepStrictEqual(Infer.labs([{ text: 'no lab' }]), { psa: null, gleason: null });
});
