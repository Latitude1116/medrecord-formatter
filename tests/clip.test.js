'use strict';
// 報告內容與人名皆為虛構，只保留院內報告的版面格式
const test = require('node:test');
const assert = require('node:assert');
const Clip = require('../src/shared/clip.js');
const Deid = require('../src/shared/deid.js');
const Defaults = require('../src/shared/defaults.js');
const { formatBoxes } = require('../src/shared/format.js');
const cfg = Defaults.defaultConfig();

const head = (row, rep = '2026/05/06') => `============【9990001  王小明】============
ICD_10_PCS代碼:  檢查部位:  LOINC:
開單日期:2026/05/01 13:30:00  檢查日期:2026/05/03 14:33:00  報告日期:${rep} 10:32:42
王小明    ${row}
`;
const MRI = head('MRI    2026/05/03 14:33:00       林大同   周美玉   周美玉  ') + `影像上傳日期：2026/05/03 16:34:42　 　　　報告日期：2026/05/06 10:32

放射線檢查診斷: 
Prostate M.R.I. WITH ＆ WITHOUT CONTRAST MEDIUM核磁共振儀－有/無造影劑 51

Prostate MRI with 1.5T machine shows :

- Enlarged prostate gland.
- Restricted lesion in Rt lobe (Se:5 Im:11-12, 1 x 1.3cm). 
- Bladder neck is intact.
- Invasion of right seminal vesicle.
- Prominent left neurovascular bundles.

IMP : Lesion (PI-RADS 4) in Rt lobe.

Suggest clinical correlation.

* The follow appendix is used for medical personal internal reference only.
1. Imaging Modality
 □ CT scan  ■ MRI
6. Other findings：
  -cT2aN0M0
放射線專科醫師 : 周美玉 SMC, Licence No. 999
`;
const PSA = head('核醫    免疫    2026/05/06 13:52:17       林大同   趙文文') + ` 
檢體日期:2026/05/03
ITEM Radioimmunoassay for   PSA
RESULT:         H 12.30 ng/mL
REMARKS:         報告單位：某某組
REFERENCE RANGE:
      ＞60歲            ＜4.40 ng/mL
頁碼：1/1
`;
const bone = (body) => head('核子醫類    造影(1)    2026/05/06 14:26:24    林大同    趙文文') + 'PROCEDURE: 63611 TC-99M MDP WHOLE BODY SCAN\nRESULT:\n' + body;
const path = (dx, micro) => head('病理科            收件日：2026/05/03       林大同   孫中中   Ming-Hua') + `病理報告  病理編號：N0000001C   發行日期:2026/05/06

${dx}

The specimen submitted consists of 4 strips of tissue.
All for section. 

MICROSCOPIC
${micro}
     Pathologist: DR. Ming-Hua Sun   孫中中  病解專醫字第 000999 號
`;

function out(text, picks) {
  const r = Deid.deidentify(text, { rules: cfg.rules, mode: 'tag' });
  const items = Clip.clip(text, cfg.clip, picks);
  return items && items.map((i) => Clip.itemText(i, (s, e) => Deid.sliceSegments(r.segments, s, e).map((x) => x.text).join('')));
}

test('MRI：只留標題與結論（IMP 到附錄為止）；內文結論講過的略過，沒講過的陽性標黃', () => {
  assert.deepStrictEqual(out(MRI), [[
    '2026/05/06', 'Prostate M.R.I. WITH ＆ WITHOUT CONTRAST', 'IMP : Lesion (PI-RADS 4) in Rt lobe.', 'Suggest clinical correlation.', '-cT2aN0M0'].join('\n')]);
  const lines = Clip.clip(MRI, cfg.clip)[0].lines;
  const get = (re) => lines.find((l) => re.test(l.text));
  assert.ok(get(/Restricted lesion in Rt lobe/).covered, '結論已提到（Rt lobe lesion）');
  assert.ok(get(/Invasion of right seminal vesicle/).review, '結論沒提到 SV invasion → 標黃');
  // 位置不同（另一側）不算講過
  const other = MRI.replace('Restricted lesion in Rt lobe', 'Restricted lesion in Lt lobe');
  assert.ok(Clip.clip(other, cfg.clip)[0].lines.find((l) => /Restricted lesion in Lt lobe/.test(l.text)).review);
  // 關掉 conclusionOnly：恢復舊行為（陽性自動保留）
  const old = JSON.parse(JSON.stringify(cfg.clip));
  old.rules.find((r) => r.id === 'imaging').conclusionOnly = false;
  assert.match(Clip.itemText(Clip.clip(MRI, old)[0], (s, e) => MRI.slice(s, e)), /Invasion of right seminal vesicle/);
});

test('PSA：用檢體日期，只留 ITEM 與 RESULT', () => {
  assert.deepStrictEqual(out(PSA), ['2026/05/03\nITEM Radioimmunoassay for   PSA\nRESULT:         H 12.30 ng/mL']);
});

test('Bone scan：陰性只留結論；有病灶時全留', () => {
  const t = '2026/05/06 TC-99M MDP WHOLE BODY SCAN\n';
  assert.deepStrictEqual(out(bone('Images show uptake in the maxilla due to dental processes.\n\nThere are no foci suspicious for osseous metastases.')),
    [t + 'There are no foci suspicious for osseous metastases.']);
  for (const end of ['Compatible with bone metastases.', 'No other osseous metastases.']) {
    assert.match(out(bone('Increased uptake in the L3 vertebra.\n\n' + end))[0], /L3 vertebra/);
  }
});

test('病理：診斷段折行接回；診斷沒寫 Gleason 時補上顯微鏡段的那行', () => {
  const dx = 'Prostate, left (medial base, lateral base, medial middle, and lateral\n   middle), transrectal biopsy, adenocarcinoma';
  const one = '2026/05/06\nProstate, left (medial base, lateral base, medial middle, and lateral middle), transrectal biopsy, adenocarcinoma';
  assert.deepStrictEqual(out(path(dx + ',\n   Gleason score 4+3=7.', 'GLEASON SCORE: 4+3=7')), [one + ', Gleason score 4+3=7.']);
  assert.deepStrictEqual(out(path(dx + '.', 'HISTOLOGIC TYPE: x\nHISTOLOGIC GRADE: Gleason score 3+4=7')), [one + '.\nHISTOLOGIC GRADE: Gleason score 3+4=7']);
});

test('找不到結論段時保留全文，只去掉表頭與簽名', () => {
  const o = out(MRI.replace('IMP : Lesion', 'Lesion').replace(/\* The follow[\s\S]*Im?aging Modality/, ''))[0];
  assert.match(o, /Enlarged prostate/);
  assert.match(o, /Bladder neck/);
  assert.doesNotMatch(o, /開單日期|專科醫師|王小明|\[姓名\]/);
});

test('不認得的報告只去表頭；手動輸入的短句不動', () => {
  assert.deepStrictEqual(out(head('內科    2026/05/06 14:26:24    林大同') + 'Foo: 1\nBar: 2'), ['2026/05/06\nFoo: 1\nBar: 2']);
  assert.strictEqual(Clip.clip('2026/01/02 Prostate biopsy\nMICROSCOPIC FINDINGS: x', cfg.clip), null);
  assert.strictEqual(Clip.clip('', cfg.clip), null);
});

test('一格貼多份報告會分開，並由新到舊排列', () => {
  const items = out(PSA + MRI);
  assert.strictEqual(items.length, 2);
  assert.match(formatBoxes(items.map((text) => ({ text })), '*', 'desc'), /^\*2026\/05\/06\n[\s\S]*\n\*2026\/05\/03\nITEM/);
});

test('點選可加回或刪除單行，加回的行照樣遮蔽', () => {
  const lines = Clip.clip(MRI, cfg.clip)[0].lines;
  const id = (t) => lines.find((l) => l.text.includes(t)).id;
  const o = out(MRI, { [id('Bladder neck')]: true, [id('專科醫師')]: true, [id('PI-RADS')]: false })[0];
  assert.match(o, /Bladder neck is intact/);
  assert.match(o, /放射線專科醫師 : \[[^\]]+\] SMC, Licence No\. \[證書字號\]/);
  assert.doesNotMatch(o, /PI-RADS/);
});

test('報告表頭的姓名、病歷號、醫師、病理編號都遮蔽', () => {
  const t = path('Prostate, biopsy, benign.', '[QC Note] Dr.吳一二 has reviewed the slide.') + MRI + PSA;
  const r = Deid.deidentify(t, { rules: cfg.rules, mode: 'tag' }).output;
  for (const s of ['王小明', '9990001', '林大同', '周美玉', '趙文文', '孫中中', 'Ming-Hua', 'Sun ', '吳一二', 'N0000001C', '000999', 'No. 999']) assert.ok(!r.includes(s), s);
  for (const s of ['病理報告', '病理科', '核醫', 'MRI', 'Prostate, biopsy, benign.', '2026/05/06']) assert.ok(r.includes(s), s);
});

test('0.6.x 設定升級：開啟裁切並補上報告表頭規則，保留使用者規則', () => {
  const old = Defaults.defaultConfig();
  old.version = 4;
  delete old.clip;
  const exam = old.template.sections.find((s) => s.id === 'exam');
  exam.clip = false; exam.sort = '';
  old.rules = [{ id: 'mine', label: 'x', enabled: true, pattern: 'x' }];
  const up = Defaults.mergeConfig(old);
  assert.ok(up.template.sections.find((s) => s.id === 'exam').clip);
  assert.strictEqual(up.rules[0].id, 'mine');
  assert.ok(up.rules.some((r) => r.id === 'report-name'));
  assert.strictEqual(up.clip.rules.length, Defaults.DEFAULT_CLIP.rules.length);
  assert.deepStrictEqual(Clip.validate(up.clip), []);
  assert.strictEqual(Clip.validate({ rules: [{ name: 'a', match: '(' }] }).length, 1);
});

test('陽性判斷：否定只管該管的範圍，看不清楚就標待確認，不可當成陰性', () => {
  const kind = (t) => Clip.classify(t, cfg.clip.words).kind;
  const cases = {
    positive: [
      '- Invasion and atrophic of left seminal vesicle.', 'Invasion of left seminal vesicle without bladder invasion.',
      'No bladder invasion, but rectal invasion is seen.', 'No enlarged lymph node. Bone metastasis at L3.',
      'Bladder invasion cannot be excluded.', 'No significant change of the pelvic mass.', 'Intact capsule, mass in left lobe.',
      'Normal bladder with invasion of rectum.', 'Invasion of rectum and no ascites.', 'The fat plane is not preserved, suspicious for invasion.',
      'Rectal invasion not seen previously.', 'Suspicious nodule in RUL', '左側儲精囊侵犯',
    ],
    negative: [
      '- Bladder neck and Apex are intact.', 'No evidence of bone metastasis.', 'Seminal vesicle invasion: not identified.',
      'Lower abdominal survey shows no intra-abdominal metastatic lesions, nor any grossly visible bony lesions within the visible field.',
      'No mass, lymphadenopathy, or ascites.', 'The liver, spleen and pancreas are unremarkable.', 'LYMPHATIC INVASION: absent.', '無骨轉移',
    ],
    unsure: [
      '- Intact prostate capsule, prominent left neurovascular bundles', 'No ascites, left pelvic sidewall invasion.', 'Tiny calculi in gallbladder.',
      'The capsule is not intact.', 'Normal liver, calculi in gallbladder.',
    ],
  };
  for (const [k, list] of Object.entries(cases)) for (const t of list) assert.strictEqual(kind(t), k, t);
});

const reviews = (t, picks) => Clip.clip(t, cfg.clip, picks)[0].lines.filter((l) => l.review);
test('待確認：影像的不確定描述、勾選表有勾的項目、病理的陽性項目', () => {
  assert.deepStrictEqual(reviews(MRI).map((l) => l.text), ['- Enlarged prostate gland.', '- Invasion of right seminal vesicle.', '- Prominent left neurovascular bundles.']); // 結論沒提到的陽性也標黃（0.9.40 只留結論）
  const ticked = MRI.replace('6. Other', ' ■ Seminal vesicle invasion (Rt _■_)\n □ Pelvic organs invasion\n ■ No or Equivocal\n6. Other');
  assert.ok(reviews(ticked).some((l) => l.text.startsWith('■ Seminal')));
  assert.ok(!reviews(ticked).some((l) => /Pelvic organs|Equivocal/.test(l.text)));
  const p = path('Prostate, biopsy, adenocarcinoma, Gleason score 3+3=6.', 'PERINEURAL INVASION: Present.\nLYMPHATIC INVASION: absent.\nHISTOLOGIC TYPE: acinar');
  assert.deepStrictEqual(reviews(p).map((l) => l.text), ['PERINEURAL INVASION: Present.']);
  const b = bone('Increased activity in the maxilla due to dental processes.\n\nThere are no foci suspicious for osseous metastases.');
  assert.strictEqual(reviews(b).length, 1);
  assert.strictEqual(reviews(b, { [reviews(b)[0].id]: false }).length, 0);
});

test('0.7.0 存過的裁切規則補上陽性判斷', () => {
  const old = Defaults.defaultConfig();
  old.version = 5;
  delete old.clip.words;
  for (const r of old.clip.rules) delete r.findings;
  assert.deepStrictEqual(Defaults.mergeConfig(old), Defaults.defaultConfig());
});

test('陽性判斷：容易誤判成陰性的句子，一律不可歸為陰性', () => {
  for (const t of `There is no doubt of rectal invasion.
No pleural effusion, 2cm nodule at RUL.
No pleural effusion and a 2cm mass at RUL.
No evidence of regression of the metastases.
No response of liver metastases.
Absent left kidney.
Free air noted.
Free fluid in pelvis.
L3 vertebral body collapse without cord compression.
No mass in liver, spleen, or pancreas, and left adrenal metastasis.
No ascites, left adrenal metastasis, or pleural effusion.
No.8 rib destruction.
無腹水 左骨盆淋巴結腫大
Not significantly changed lung nodules.
No more than 3 enlarged nodes.
Neither bladder nor rectum is spared.
Prostate size 5x4x3 cm, normal SV
Loss of normal fat plane with rectum.
Negative for ascites, positive for nodal metastasis
Lymph node enlargement at left obturator, not present on prior CT.`.split('\n')) assert.notStrictEqual(Clip.classify(t, cfg.clip.words).kind, 'negative', t);
  for (const t of ['There is no bone metastasis.', 'There are no enlarged nodes.', 'The liver and the spleen are normal.']) assert.strictEqual(Clip.classify(t, cfg.clip.words).kind, 'negative', t);
});

test('0.7.2 以前的設定升級：一行高與置頂，輸出順序不變', () => {
  const old = Defaults.defaultConfig();
  old.version = 6;
  for (const s of old.template.sections) { delete s.rows; delete s.top; delete s.order; }
  const up = Defaults.mergeConfig(old);
  assert.deepStrictEqual(up, Defaults.defaultConfig());
  const ui = up.template.sections.filter((s) => s.order).sort((a, b) => a.order - b.order).map((s) => s.id);
  assert.deepStrictEqual(ui, ['presentation', 'dx', 'plan', 'exam', 'pe']);
  assert.deepStrictEqual(up.template.sections.map((s) => s.id), ['history', 'presentation', 'pe', 'exam', 'dx', 'indication', 'plan']);
});

// ---- 0.8.7：核醫、乳房超音波勾選表單、手術病理（版面依院內報告，內容與人名虛構） ----
const LYMPHO = head('核子醫類    造影(2)    2026/05/03 17:52:33    林大同    周美玉') + `PROCEDURE: 63652 LYMPHOSCINTIGRAPHY
RESULT:
1) Sequent imaging after periareolar injection of 1 mci Tc-99m phytate revealed one focal area of increased radioactivity in the right axillary region.
It is our understanding that the patient had right breast cancer.

Impression:
1) Consistent with one sentinel lymph node at the right axillary region.
`;
const SONO = (mass, ln, dx) => head('外科超 61108     2026/05/03 18:22:56       1234     林大同') + `                                                           檢查日期 :115/05/03
                                                           檢查時間 :182114
A. Masses : ${mass}
B. Shape :
   
C. Orientation :
   
D. Margin :
   
G. Calcification (if present)
   
 ＜1＞.Lymphnode :   ${ln}   ＜2＞.Others :
   ( ) Axillary  ( ) Supraclavicular    Dilated ducts
H. Finial assessment :
  Category 2 – Benign finding : No malignant features
I. Diagnosis :
  ${dx}
J. COMMENTS :
  Follow-up 12 months later and BSE
`;
const OP = head('病理科            收件日：2026/05/03       林大同   孫中中   Li Hua') + `病理報告  病理編號：N0000002F   發行日期:2026/05/06

Parotid gland, right, superficial parotidectomy ---
acinic cell carcinoma (see description)
Lymph node, level II, neck, right, selective neck dissection ---Negative for metastasis (0/7)

The specimen (1) (right parotid tumor) submitted consists of a piece of salivary gland tissue, measuring 5x4x2 cm. The tumor is 0.2 cm away from surgical margin.
a1-3: tumor and margin.

MICROSCOPIC FINDINGS:
Histologic type: Acinic cell carcinoma
Histologic grade: Low grade
Tumor size: 1.2x1x1 cm
Lymphovascular invasion: Absent
Perineural invasion: Present
Margins: Close margin (less than 1 mm)
Lymph nodes: Negative for metastasis (0/7)
Surgical margins:
  Uninvolved by carcinoma.
Distant Metastasis (pM) pMx: Not applicable.
[QC Note] Dr.陳小華 has reviewed the slide.
     Pathologist: DR. Hua Li   孫中中  病解專醫字第 口病專醫 字 000123 號
`;

test('核醫淋巴攝影：檢查名稱當標題、留 Impression；病史套話不標黃', () => {
  assert.deepStrictEqual(out(LYMPHO), [['2026/05/06', 'LYMPHOSCINTIGRAPHY', 'Impression:', '1) Consistent with one sentinel lymph node at the right axillary region.'].join('\n')]);
  const lines = Clip.clip(LYMPHO, cfg.clip)[0].lines;
  assert.ok(!lines.find((l) => /our understanding/.test(l.text)).review);
});

test('乳房超音波勾選表單：固定標題、有填的項目、有勾的淋巴結、評估與診斷', () => {
  assert.deepStrictEqual(out(SONO('NO', '(V) No ( ) Yes', 'Fibrocystic change')), [['2026/05/06 Breast sono', 'A. Masses : NO', 'H. Finial assessment :',
    'Category 2 – Benign finding : No malignant features', 'I. Diagnosis :', 'Fibrocystic change'].join('\n')]);
  const o = out(SONO('YES', '( ) No (V) Yes', 'Suspicious nodule'))[0];
  assert.match(o, /\(V\) Yes/);
  assert.doesNotMatch(o, /B\. Shape|檢查時間|COMMENTS|Follow-up/);
});

test('手術病理：診斷段、摘要表重要項目與 margin 距離；切片病理照舊', () => {
  const o = out(OP)[0];
  for (const want of ['acinic cell carcinoma', 'Negative for metastasis (0/7)', '0.2 cm away from surgical margin', 'Histologic grade: Low grade',
    'Tumor size: 1.2x1x1 cm', 'Perineural invasion: Present', 'Margins: Close margin (less than 1 mm)', 'Surgical margins:\nUninvolved by carcinoma.']) {
    assert.ok(o.includes(want), want);
  }
  assert.doesNotMatch(o, /a1-3|MICROSCOPIC|QC Note|Pathologist|pMx/);
  // 重複的行只留一次
  assert.strictEqual(o.split('Lymph nodes: Negative').length, 2);
  assert.strictEqual(Clip.clip(OP, cfg.clip)[0].name, '手術病理');
  assert.strictEqual(Clip.clip(path('Prostate, biopsy, adenocarcinoma, Gleason score 3+4=7.', 'HISTOLOGIC TYPE: x'), cfg.clip)[0].name, '病理');
});

test('遮蔽：表頭的英文姓名（空格隔開）、證書字號前夾著文字', () => {
  const r = Deid.deidentify(OP, { rules: cfg.rules, mode: 'tag' });
  const text = r.segments.map((x) => x.text).join('');
  assert.doesNotMatch(text, /Li Hua|000123|陳小華|Hua Li/);
  assert.match(text, /Acinic cell carcinoma/);
});

test('0.8.6 存過的裁切與遮蔽規則升級；使用者改過的不動', () => {
  const old = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, 'fixtures/clip_v14.json'), 'utf8'));
  const base = Defaults.defaultConfig();
  const up = Defaults.mergeConfig({ version: 14, clip: JSON.parse(JSON.stringify(old)) }).clip;
  assert.deepStrictEqual(up, base.clip);
  const mine = JSON.parse(JSON.stringify(old));
  mine.rules.find((r) => r.id === 'imaging').title = 'MY TITLE';
  mine.rules = mine.rules.filter((r) => r.id !== 'bone');
  const up2 = Defaults.mergeConfig({ version: 14, clip: mine }).clip;
  assert.strictEqual(up2.rules.find((r) => r.id === 'imaging').title, 'MY TITLE');
  assert.ok(!up2.rules.some((r) => r.id === 'bone'));
  assert.ok(up2.rules.some((r) => r.id === 'breast-sono'));
  // 遮蔽規則：預設沒改過的換新
  const oldRules = base.rules.map((r) => ({ ...r }));
  oldRules.find((r) => r.id === 'report-license').pattern = String.raw`(?:專醫字第|Licen[cs]e\s*No\.?)\s*([0-9]+)`;
  const rules = Defaults.mergeConfig({ version: 14, rules: oldRules }).rules;
  assert.strictEqual(rules.find((r) => r.id === 'report-license').pattern, base.rules.find((r) => r.id === 'report-license').pattern);
});

test('0.9.24 存過的設定升級：手術病理多留生物標記、大體描述只留 margin 句；補上新的遮蔽規則；改過的不動', () => {
  const old = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, 'fixtures/clip_v20.json'), 'utf8'));
  const base = Defaults.defaultConfig();
  const up = Defaults.mergeConfig(JSON.parse(JSON.stringify(old)));
  assert.deepStrictEqual(up.clip, base.clip);
  for (const id of ['name-signer', 'name-signer-space', 'name-sex-age', 'bed-no', 'order-no']) assert.ok(up.rules.some((r) => r.id === id), id);
  const mine = JSON.parse(JSON.stringify(old));
  mine.clip.rules.find((r) => r.id === 'pathology-op').keep.push('MY KEEP');
  mine.rules = mine.rules.filter((r) => r.id !== 'mobile');
  const up2 = Defaults.mergeConfig(mine);
  assert.ok(up2.clip.rules.find((r) => r.id === 'pathology-op').keep.includes('MY KEEP'));
  assert.ok(!up2.rules.some((r) => r.id === 'mobile'), '使用者刪掉的規則不加回');
});

test('0.9.38 存過的設定升級：補上收件日醫師姓名規則（接在 report-staff 後面）；已有的不重複', () => {
  const base = Defaults.defaultConfig();
  const old = { version: 21, rules: base.rules.filter((r) => !r.id.startsWith('report-staff-recv')).map((r) => ({ ...r })) };
  const up = Defaults.mergeConfig(old);
  const ids = up.rules.map((r) => r.id);
  const at = ids.indexOf('report-staff');
  assert.deepStrictEqual(ids.slice(at, at + 3), ['report-staff', 'report-staff-recv', 'report-staff-recv-short']);
  assert.strictEqual(up.rules.length, base.rules.length);
  assert.strictEqual(Defaults.mergeConfig({ version: 21, rules: base.rules }).rules.length, base.rules.length);
});

test('手術病理：大體描述只留寫出 margin 距離的那一句（含折行）；摘要表的生物標記保留', () => {
  const t = path(`Breast, left, partial mastectomy ---
Invasive ductal carcinoma

GROSS DESCRIPTION:
The specimen received consists of a piece of breast tissue measuring 6x5x2 cm, covered by skin measuring 4x1 cm. The tumor is 0.8 cm away from the closest surgical margin, grossly. [specify]
   The distance from superior margin is 1.5 cm, grossly.
a1-4: tumor.`, `Histologic grade: Nottingham grade 2
Ki-67: 20%
Tumor location: Upper outer quadrant
Treatment effect: Not identified`).replace('The specimen submitted consists of 4 strips of tissue.\nAll for section. \n', '');
  const o = out(t.replace('病理報告', '病理報告 partial mastectomy'))[0];
  assert.match(o, /The tumor is 0\.8 cm away from the closest surgical margin/);
  assert.match(o, /superior margin is 1\.5 cm/);
  assert.doesNotMatch(o, /covered by skin|6x5x2/);
  for (const s of ['Ki-67: 20%', 'Tumor location: Upper outer quadrant', 'Treatment effect: Not identified']) assert.ok(o.includes(s), s);
});

test('0.9.39 存過的設定升級：影像規則開「只留結論」；使用者明確關掉的不動', () => {
  const old = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, 'fixtures/clip_v20.json'), 'utf8'));
  const up = Defaults.mergeConfig(JSON.parse(JSON.stringify(old)));
  assert.strictEqual(up.clip.rules.find((r) => r.id === 'imaging').conclusionOnly, true);
  const mine = JSON.parse(JSON.stringify(old));
  mine.clip.rules.find((r) => r.id === 'imaging').conclusionOnly = false;
  assert.strictEqual(Defaults.mergeConfig(mine).clip.rules.find((r) => r.id === 'imaging').conclusionOnly, false);
});
