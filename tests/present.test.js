'use strict';
// 病人資料皆為虛構
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const Xlsx = require('../src/main/xlsx.js');
const Present = require('../src/shared/present.js');

const SUMMARY = [
  'Brief History: A 66-year-old female patient with left breast IDC, pT1cN1aM0, comorbid hypertension, and a history of appendectomy',
  'Initial presentation: Palpable left breast mass for 2 months.',
  's/p BCS + ALND.',
  '',
  'PE:',
  'ECOG: 0',
  'Lt breast: wound healed',
  '',
  'Exam:',
  '- 2026/11/03 CT chest: no metastasis.',
  '- 2026/11/14 Pathology: IDC, 1.8 cm, LN 1/12.',
  '',
  'Dx: Left breast IDC, pT1cN1aM0',
  '',
  'Plan: 40Gy in 15fx to left whole breast',
].join('\n');
const p = (o) => ({ date: '2026-12-01', mrn: '1001', name: '王小明', vs: '陳VS', icd9: '174', icd10: 'C50.4', age: '66', prm: 'P', summary: SUMMARY, dx: 'Dx:\nLeft breast IDC, pT1cN1aM0', plan: '40Gy in 15fx to left whole breast', intent: 'C', by: 'T1', sex: '女', ...o });

test('姓名部分遮蔽：兩字遮第二字、三字遮中間、四字以上只留頭尾', () => {
  assert.strictEqual(Present.maskName('王明'), '王○');
  assert.strictEqual(Present.maskName('王小明'), '王○明');
  assert.strictEqual(Present.maskName('歐陽小明'), '歐○○明');
  assert.strictEqual(Present.maskName(' 司馬大中華 '), '司○○○華');
  assert.strictEqual(Present.maskName('王'), '王');
  assert.strictEqual(Present.maskName(''), '');
});

test('Summary 切段：標題單獨一行或「標題: 內容」；重複標題接在一起；找不到標題時保留原文', () => {
  const s = Present.parseSummary(SUMMARY);
  assert.ok(s.ok);
  assert.strictEqual(s.presentation, 'Palpable left breast mass for 2 months.\ns/p BCS + ALND.');
  assert.strictEqual(s.pe, 'ECOG: 0\nLt breast: wound healed');
  assert.match(s.exam, /^- 2026\/11\/03 CT chest[\s\S]*LN 1\/12\.$/);
  assert.strictEqual(s.dx, 'Left breast IDC, pT1cN1aM0');
  assert.strictEqual(Present.parseSummary('Pe: ECOG 1\nPE\nno LAP').pe, 'ECOG 1\nno LAP');
  // 內文的「ECOG:」「Chest:」不是段落標題
  assert.strictEqual(Present.parseSummary('PE:\nChest: clear\nExam:\nx').pe, 'Chest: clear');
  const v = Present.view(p({ summary: '隨手寫的摘要，沒有段落' }));
  assert.strictEqual(v.raw, '隨手寫的摘要，沒有段落');
});

test('畫面資料：Dx 去掉標題、共病與病史接在病史下方、性別欄優先，舊名單從內文推斷', () => {
  const v = Present.view(p());
  assert.strictEqual(v.name, '王○明');
  assert.strictEqual(v.dx, 'Left breast IDC, pT1cN1aM0');
  assert.strictEqual(v.presentation, 'Palpable left breast mass for 2 months.\ns/p BCS + ALND.\nComorbid: hypertension\nHistory: appendectomy');
  assert.strictEqual(v.sex, '女');
  assert.strictEqual(Present.view(p({ sex: '' })).sex, '女');
  assert.strictEqual(Present.view(p({ sex: '', summary: 'Brief History: A 70 year-old case of x' })).sex, '');
  assert.strictEqual(Present.view(p({ intent: 'P' })).intent.kind, 'pal');
  assert.strictEqual(Present.view(p({ intent: 'Pm' })).intent.label, '緩和 Palliative（Pm 中風險）');
  assert.strictEqual(Present.view(p({ intent: 'Pl' })).intent.label, '緩和 Palliative（Pl 低風險）');
  assert.strictEqual(Present.view(p({ intent: 'PH' })).intent.label, '緩和 Palliative（PH 高風險）');
  assert.strictEqual(Present.view(p({ intent: 'Px' })).intent.label, '緩和 Palliative（Px）');
  assert.strictEqual(Present.view(p({ dx: '' })).dx, 'Left breast IDC, pT1cN1aM0');
});

test('匯出補上「性別」欄，再讀回來：日期、性別、根治／緩和分組正確；接續匯出不重複加欄', async () => {
  const tpl = await Xlsx.readPatients(fs.readFileSync(Xlsx.TEMPLATE));
  assert.strictEqual(tpl.hasSex, false);
  assert.deepStrictEqual(tpl.patients, []);
  const a = await Xlsx.addPatients(null, [p(), p({ mrn: '1002', name: '李大同', sex: '男', intent: 'P' }), p({ mrn: '1003', sex: '' })]);
  const b = await Xlsx.open(a.buffer);
  assert.strictEqual(b.cols.sex, 'Q');
  assert.match(b.xml, /<dimension ref="A1:T\d+"\/>/);
  const r = await Xlsx.readPatients(a.buffer);
  assert.strictEqual(r.hasSex, true);
  assert.deepStrictEqual(r.patients.map((x) => [x.mrn, x.sex, x.palliative, x.date]), [
    ['1001', '女', false, '2026-12-01'], ['1003', '', false, '2026-12-01'], ['1002', '男', true, '2026-12-01']]);
  const c = await Xlsx.addPatients(a.buffer, [p({ mrn: '1004', sex: '男' })]);
  const cb = await Xlsx.open(c.buffer);
  assert.strictEqual(cb.cols.sex, 'Q');
  assert.strictEqual([...cb.rows.get(2).cells.values()].filter((x) => cb.value(x) === '性別').length, 1);
  assert.deepStrictEqual((await Xlsx.readPatients(c.buffer)).patients.map((x) => x.mrn + x.sex), ['1001女', '1003', '1004男', '1002男']);
});

test('網頁版讀取：瀏覽器內建解壓縮結果相同', async () => {
  const Core = require('../src/shared/xlsx.js');
  const a = await Xlsx.addPatients(null, [p()]);
  const r = await Core.readPatients(new Uint8Array(a.buffer), Core.streamCodec);
  assert.strictEqual(r.patients[0].name, '王小明');
});

test('Exam 切成一份一份：行內 * 項目、*緊接日期、以日期開頭的連續報告；4*3 cm 不切', () => {
  assert.deepStrictEqual(Present.examItems('* Breast echo: mass 4*3 cm (2026/3/19) * Chest CT: no meta. (2026/3/26)'),
    ['Breast echo: mass 4*3 cm (2026/3/19)', 'Chest CT: no meta. (2026/3/26)']);
  assert.deepStrictEqual(Present.examItems('*2026/3/1 MRI: x. *2026/3/5 Bone scan: y'), ['2026/3/1 MRI: x.', '2026/3/5 Bone scan: y']);
  assert.deepStrictEqual(Present.examItems('Image: *2026/3/1 CT: x'), ['Image:', '2026/3/1 CT: x']);
  assert.deepStrictEqual(Present.examItems('2026/3/19 CT: mass (comparing 2025/1/2). 2026/3/25 Path: IDC 2026/4/1 PET: no meta'),
    ['2026/3/19 CT: mass (comparing 2025/1/2).', '2026/3/25 Path: IDC', '2026/4/1 PET: no meta']);
  assert.deepStrictEqual(Present.examItems('- 2026/11/03 CT chest: ok\n- 2026/11/14 Path: IDC'), ['- 2026/11/03 CT chest: ok', '- 2026/11/14 Path: IDC']);
  assert.deepStrictEqual(Present.examItems('No exam yet'), ['No exam yet']);
  assert.deepStrictEqual(Present.examItems(''), []);
});

test('Exam 依日期由舊到新（0.9.3）：第一個日期為準、民國年換算；沒日期的小標題跟下一份、長段跟上一份；字不變', () => {
  assert.deepStrictEqual(Present.examItems('* 2026/3/25 CT: b * Breast echo (2026/3/19): a * Image: * 2026/1/2 MRI: c * no date long report text here'),
    ['Image:', '2026/1/2 MRI: c', 'no date long report text here', 'Breast echo (2026/3/19): a', '2026/3/25 CT: b']);
  assert.deepStrictEqual(Present.examItems('115/3/25 CT: x\n2026/03/20 PET: y'), ['2026/03/20 PET: y', '115/3/25 CT: x']);
  assert.deepStrictEqual(Present.examItems('* only text a * only text b'), ['only text a', 'only text b']); // 都沒有日期：順序不動
  const src = '*2026/5/1 A *2026/1/1 B *2026/3/1 C';
  assert.strictEqual(Present.examItems(src).join('').length, src.replace(/\*| /g, '').length + 3);
});

const NOTE = '<RT initial note>\nBrief History: A 66-year-old female\n\nInitial presentation:\nlump 2m\n\nPE: ECOG 1\n\nExam:\n*2026/3/1 CT: a\n\nDx:\nLeft breast IDC\n\nPlan:\n40Gy in 15fx';
test('展示模式修改：只換該段，其他行不動；一行的「PE: …」維持一行；缺的段落加在最後', () => {
  const r = Present.replaceSection(NOTE, 'pe', 'ECOG 0');
  assert.strictEqual(r, NOTE.replace('PE: ECOG 1', 'PE: ECOG 0'));
  const r2 = Present.replaceSection(NOTE, 'exam', '*2026/2/1 MRI: b\n*2026/3/1 CT: a');
  assert.strictEqual(r2, NOTE.replace('*2026/3/1 CT: a', '*2026/2/1 MRI: b\n*2026/3/1 CT: a'));
  assert.strictEqual(Present.parseSummary(Present.replaceSection(NOTE, 'pe', 'a\nb')).pe, 'a\nb');
  assert.strictEqual(Present.replaceSection('Dx:\nx', 'pe', 'ECOG 0'), 'Dx:\nx\n\nPE:\nECOG 0');
  // 同一段出現兩次：合併成一段
  assert.strictEqual(Present.replaceSection('PE: a\nDx: x\nPE: b', 'pe', 'c'), 'PE: c\nDx: x');
  const v = Present.applyEdits({ summary: NOTE, dx: 'Dx:\nLeft breast IDC', plan: '40Gy in 15fx' }, { dx: 'Left breast IDC, pT1N0', plan: '26Gy in 5fx', intent: ' Pm ' });
  assert.deepStrictEqual(Object.keys(v).sort(), ['dx', 'intent', 'plan', 'summary']);
  assert.strictEqual(v.dx, 'Dx:\nLeft breast IDC, pT1N0'); // 診斷欄原本的「Dx:」保留
  assert.strictEqual(v.plan, '26Gy in 5fx');
  assert.strictEqual(v.intent, 'Pm');
  assert.strictEqual(Present.parseSummary(v.summary).dx, 'Left breast IDC, pT1N0'); // Summary 裡的 Dx 一起改
  assert.strictEqual(Present.parseSummary(v.summary).plan, '26Gy in 5fx');
  assert.deepStrictEqual(Present.applyEdits({ summary: 'free text', dx: '', plan: '' }, { raw: 'new text' }), { summary: 'new text' });
});

test('展示模式另存：只改指定列的指定格，其他列、格式、公式、列號都不動', async () => {
  const a = await Xlsx.addPatients(null, [p(), p({ mrn: '1002', name: '李大同', sex: '男', intent: 'P' })]);
  const before = await Xlsx.open(a.buffer);
  const list = (await Xlsx.readPatients(a.buffer)).patients;
  const t = list.find((x) => x.mrn === '1001');
  const vals = Present.applyEdits(t, { plan: '26Gy in 5fx to whole breast', pe: 'ECOG 0', intent: 'Pm' });
  const { buffer } = await Xlsx.updatePatients(a.buffer, [{ row: t.row, values: vals }]);
  const after = await Xlsx.open(buffer);
  const back = (await Xlsx.readPatients(buffer)).patients;
  const u = back.find((x) => x.mrn === '1001');
  assert.strictEqual(u.row, t.row);
  assert.strictEqual(u.plan, '26Gy in 5fx to whole breast');
  assert.strictEqual(u.intent, 'Pm');
  assert.strictEqual(Present.parseSummary(u.summary).pe, 'ECOG 0');
  assert.strictEqual(u.dx, t.dx);
  assert.deepStrictEqual(back.find((x) => x.mrn === '1002'), list.find((x) => x.mrn === '1002'));
  // 其他列的 XML 完全相同；改的列沿用原本的儲存格格式
  for (const [n, r] of before.rows) {
    if (n === t.row) continue;
    assert.deepStrictEqual([...after.rows.get(n).cells], [...r.cells], 'row ' + n);
  }
  const s = (b, col) => / s="(\d+)"/.exec(b.rows.get(t.row).cells.get(b.cols[col]).attrs)[1];
  assert.strictEqual(s(after, 'plan'), s(before, 'plan'));
  await assert.rejects(Xlsx.updatePatients(a.buffer, [{ row: 999, values: { plan: 'x' } }]), /找不到病人資料/);
});

test('匯入名單後存回：原本的列就地更新、新病人接在後面，沒動到的列不變', async () => {
  const todo = (mrn) => p({ mrn, summary: '', dx: '', plan: '', intent: '', icd10: '', age: '' });
  const a = await Xlsx.addPatients(null, [p(), todo('1002'), todo('1003'), p({ mrn: '1009', intent: 'P' })]);
  const list = (await Xlsx.readPatients(a.buffer)).patients;
  const t = list.find((x) => x.mrn === '1002');
  const up = await Xlsx.updatePatients(a.buffer, [{ row: t.row, values: { ...t, plan: '60Gy in 20fx to prostate', summary: NOTE, intent: 'C' } }]);
  const done = await Xlsx.addPatients(up.buffer, [p({ mrn: '2001', name: '新病人' })]);
  const back = (await Xlsx.readPatients(done.buffer)).patients;
  assert.deepStrictEqual(back.map((x) => x.mrn), ['1001', '1002', '1003', '2001', '1009']); // 新的根治病人排在 Palliation 上方
  assert.strictEqual(back.find((x) => x.mrn === '1002').plan, '60Gy in 20fx to prostate');
  assert.strictEqual(back.find((x) => x.mrn === '1003').summary, '');
  assert.strictEqual(back.find((x) => x.mrn === '1009').palliative, true);
});

test('展示：PE 只取 ECOG；view 帶完整 Summary 供 RT initial note 分頁', () => {
  assert.strictEqual(Present.ecogOf('ECOG 1'), '1');
  assert.strictEqual(Present.ecogOf('Alert, ECOG PS: 0-1, BW 60kg'), '0-1');
  assert.strictEqual(Present.ecogOf('ecog=2'), '2');
  assert.strictEqual(Present.ecogOf('KPS 90'), '');
  assert.strictEqual(Present.ecogOf('ECOG 10'), '');
  const v = Present.view({ name: '測試', summary: 'Initial presentation:\nmass\nPE:\nECOG:1, no LAP\nExam:\n* 2026/1/2 CT: x\nDx:\nfoo\nPlan:\nbar' });
  assert.strictEqual(v.ecog, '1');
  assert.match(v.summary, /^Initial presentation:/);
  assert.strictEqual(v.exams.length, 1);
});

test('修改處標紅：只紅新增或改掉的字詞，原本的紅字保留，標記不跨行', () => {
  const R = (s) => s.replace(//g, '[').replace(//g, ']');
  const m1 = Present.markDiff('Dx: prostate ca\n60Gy in 20fx to prostate', 'Dx: prostate ca\n66Gy in 22fx to prostate + SV');
  assert.strictEqual(R(m1), 'Dx: prostate ca\n[66Gy] in [22fx] to prostate [+ SV]');
  assert.strictEqual(R(Present.markDiff(m1, 'Dx: prostate adenocarcinoma\n66Gy in 22fx to prostate + SV')), 'Dx: prostate [adenocarcinoma]\n[66Gy] in [22fx] to prostate [+ SV]');
  assert.strictEqual(Present.markDiff('same text', 'same text'), '');
  // 只有刪除：整個欄位紅字（每行各自標，不跨行）
  assert.strictEqual(R(Present.markDiff('Dx: prostate ca, cT2cN0M0\n60Gy in 20fx', 'Dx: prostate ca\n60Gy in 20fx')), '[Dx: prostate ca]\n[60Gy in 20fx]');
  // 有刪也有加：照常只標新增的字
  assert.strictEqual(R(Present.markDiff('60Gy in 20fx to prostate', '66Gy in 20fx')), '[66Gy] in 20fx');
  assert.strictEqual(R(Present.markDiff('a', 'a\nnew line\nmore')), 'a\n[new line]\n[more]');
  assert.strictEqual(Present.plainOf(m1), 'Dx: prostate ca\n66Gy in 22fx to prostate + SV');
});

test('展示模式另存：改過的字存成紅字（沿用儲存格字型），再讀回來仍是紅字', async () => {
  const a = await Xlsx.addPatients(null, [p()]);
  const t = (await Xlsx.readPatients(a.buffer)).patients[0];
  assert.strictEqual(t.marked, undefined);
  const vals = Present.applyEdits(t, { plan: '26Gy in 5fx to whole breast' });
  const marked = { plan: Present.markDiff(t.plan, vals.plan) };
  const { buffer } = await Xlsx.updatePatients(a.buffer, [{ row: t.row, values: vals, marked }]);
  const b = await Xlsx.open(buffer);
  const cell = b.rows.get(t.row).cells.get(b.cols.plan).body;
  assert.match(cell, /<r><rPr>[^]*?<color rgb="FFFF0000"\/>[^]*?<\/rPr><t xml:space="preserve">26Gy<\/t><\/r>/);
  assert.match(cell, /<rFont val="[^"]+"\/>/, '紅字 run 沿用儲存格字型');
  const u = (await Xlsx.readPatients(buffer)).patients[0];
  assert.strictEqual(u.plan, vals.plan); // 純文字欄位不受影響
  assert.strictEqual(Present.plainOf(u.marked.plan), vals.plan);
  assert.ok(u.marked.plan.includes(''));
  // 標記和值對不上（例如另一處改了值）就存純文字，不會存錯
  const r2 = await Xlsx.updatePatients(a.buffer, [{ row: t.row, values: { plan: 'other' }, marked }]);
  assert.strictEqual((await Xlsx.readPatients(r2.buffer)).patients[0].marked, undefined);
});
