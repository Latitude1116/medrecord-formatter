'use strict';
const test = require('node:test');
const assert = require('node:assert');
const F = require('../src/shared/followup.js');

const texts = (cancer, v) => F.build(cancer, v).map((l) => l.text);

test('攝護腺：全部填好', () => {
  assert.deepStrictEqual(texts('prostate', {
    rt: { cur: '15', total: '28', start: '2026-12-01', end: '2027-01-08' },
    adt: { start: '2026-10-15', end: '2027-04-15', last: '2026-12-10' },
    psa: [{ v: '3.2', d: '2026-11-30' }, { v: '12.3', d: '2026-09-20' }, { v: '0.8', d: '2026-12-15' }],
    tox: { lines: ['Gr. 1 cystitis : microscopic hematuria', 'Gr. 1 proctitis : rectal discomfort'] },
  }), [
    'RT: 15/28 fx (2026/12/01～2027/01/08)',
    'ADT: 2026/10/15~2027/04/15, last: 2026/12/10',
    'PSA: 12.3(2026/09/20)->3.2(2026/11/30)->0.8(2026/12/15)',
    'Toxicity:\nGr. 1 cystitis : microscopic hematuria\nGr. 1 proctitis : rectal discomfort',
  ]);
});

test('沒填就不出現；日期沒填省略那一段', () => {
  assert.deepStrictEqual(texts('prostate', {}), []);
  assert.deepStrictEqual(texts('prostate', { rt: { cur: '15', total: '28' } }), ['RT: 15/28 fx']);
  assert.deepStrictEqual(texts('prostate', { rt: { cur: '3', total: '28', start: '2026-12-01' } }), ['RT: 3/28 fx (2026/12/01～)']);
  assert.deepStrictEqual(texts('prostate', { rt: { cur: '3', total: '28', end: '2027-01-08' } }), ['RT: 3/28 fx (～2027/01/08)']);
  assert.deepStrictEqual(texts('prostate', { adt: { start: '2026-10-15' } }), ['ADT: 2026/10/15~']);
  assert.deepStrictEqual(texts('prostate', { adt: { last: '2026-12-10' } }), ['ADT: last: 2026/12/10']);
  assert.deepStrictEqual(texts('prostate', { adt: { term: 'lt', start: '2026-10-15' } }), ['ADT (lt): 2026/10/15~']);
  assert.deepStrictEqual(texts('prostate', { adt: { term: 'st' } }), ['ADT (st)']);
  assert.deepStrictEqual(texts('prostate', { adt: { term: 'lt', q: 'Q3M', start: '2026-10-15', last: '2026-12-10' } }), ['ADT (lt, Q3M): 2026/10/15~, last: 2026/12/10']);
  assert.deepStrictEqual(texts('prostate', { adt: { q: 'Q6M' } }), ['ADT (Q6M)']);
  assert.deepStrictEqual(texts('prostate', { adt: { term: 'xx', start: '2026-10-15' } }), ['ADT: 2026/10/15~']);
  assert.deepStrictEqual(texts('prostate', { adt: {} }), []);
});

test('RT 目前次數沒填寫「?」並提醒', () => {
  assert.deepStrictEqual(texts('prostate', { rt: { total: '28', start: '2026-12-01' } }), ['RT: ?/28 fx (2026/12/01～)']);
  assert.ok(F.rtNeedsCur({ total: '28' }));
  assert.ok(!F.rtNeedsCur({ cur: '1', total: '28' }));
  assert.ok(!F.rtNeedsCur({}));
});

test('PSA：依日期排序，沒日期的留在原位，沒數值的不輸出', () => {
  assert.deepStrictEqual(texts('prostate', { psa: [{ v: '12.3' }, { v: '3.2', d: '2026-11-30' }] }), ['PSA: 12.3->3.2(2026/11/30)']);
  assert.deepStrictEqual(texts('prostate', { psa: [{ v: '12.3', d: '2026-09-20' }] }), ['PSA: 12.3(2026/09/20)->']);
  assert.deepStrictEqual(texts('prostate', { psa: [{ v: '5', d: '2026-12-01' }, { v: '9' }, { v: '7', d: '2026-10-01' }, { v: '', d: '2026-12-20' }] }), ['PSA: 7(2026/10/01)->9->5(2026/12/01)']);
});

test('尚未出現副作用', () => {
  assert.deepStrictEqual(texts('prostate', { tox: { none: true, lines: ['Gr. 1 cystitis : microscopic hematuria'] } }), ['Toxicity: nil']);
});

test('沒有專屬模板的癌別只有 RT、副作用與自由輸入', () => {
  assert.deepStrictEqual(texts('brain', { rt: { cur: '1', total: '35' }, adt: { start: '2026-01-01' }, tox: { none: true } }), ['RT: 1/35 fx', 'Toxicity: nil']);
});

test('結束日估算：週一到週五', () => {
  assert.strictEqual(F.estimateEnd('2026-12-01', 1), '2026-12-01'); // 週二
  assert.strictEqual(F.estimateEnd('2026-12-01', 5), '2026-12-07'); // 二三四五＋下週一
  assert.strictEqual(F.estimateEnd('2026-12-05', 1), '2026-12-07'); // 週六起算 → 週一
  assert.strictEqual(F.estimateEnd('2026-12-01', 28), '2027-01-07');
  assert.strictEqual(F.estimateEnd('', 28), '');
  assert.strictEqual(F.estimateEnd('2026-12-01', ''), '');
  assert.strictEqual(F.fmtDate('2026-12-01'), '2026/12/01');
});

test('各癌別模板', () => {
  assert.deepStrictEqual(texts('hn', { rt: { cur: '20', total: '35' }, ccrt: { drug: 'cisplatin', cur: '2', total: '3', last: '2026-12-10' }, bw: { base: '68', now: '63' }, tube: { kind: 'PEG', date: '2026-12-10' }, free: { text: 'NG removed' } }),
    ['RT: 20/35 fx', 'CCRT: cisplatin C2/3, last: 2026/12/10', 'BW: 68->63 kg (-7.4%)', 'PEG: 2026/12/10', 'NG removed']);
  assert.deepStrictEqual(texts('breast', { rt: { cur: '15', total: '15', bcur: '1', btotal: '4', start: '2026-12-01' }, endo: { drug: 'letrozole', start: '2027-01-10' }, her2: { drug: 'trastuzumab', cur: '8', total: '17', last: '2026-12-15' } }),
    ['RT: 15/15 fx + boost 1/4 fx (2026/12/01～)', 'Endocrine: letrozole (2027/01/10~)', 'HER2: trastuzumab C8/17, last: 2026/12/15']);
  assert.deepStrictEqual(texts('nsclc', { durva: { start: '2027-02-01', last: '2027-03-01' }, tki: { drug: 'osimertinib' } }), ['Durvalumab: 2027/02/01~, last: 2027/03/01', 'TKI: osimertinib']);
  assert.deepStrictEqual(texts('rectal', { ccrt: { drug: 'capecitabine', start: '2026-12-01', end: '2027-01-07' }, tnt: { drug: 'CAPOX', cur: '3', total: '4' }, cea: [{ v: '5.1', d: '2026-11-01' }, { v: '2.0', d: '2027-01-02' }] }),
    ['CCRT: capecitabine (2026/12/01~2027/01/07)', 'TNT: CAPOX C3/4', 'CEA: 5.1(2026/11/01)->2.0(2027/01/02)']);
  assert.deepStrictEqual(texts('cervix', { rt: { cur: '25', total: '25' }, brachy: { cur: '2', total: '4', start: '2027-01-10' }, ccrt: { drug: 'weekly cisplatin', cur: '5', total: '5' }, scc: [{ v: '1.2' }] }),
    ['RT: 25/25 fx', 'Brachy: 2/4 fx (2027/01/10～)', 'CCRT: weekly cisplatin C5/5', 'SCC Ag: 1.2->']);
  assert.deepStrictEqual(texts('endometrium', { chemo: { total: '6' }, ca125: [{ v: '12', d: '2026-12-01' }] }), ['Chemo: C?/6', 'CA-125: 12(2026/12/01)->']);
  assert.deepStrictEqual(texts('hn', { bw: { now: '60' }, tube: { kind: 'NG' } }), ['BW: 60 kg', 'NG']);
});

// ---- 貼上檢查結果／門診紀錄（以下皆為虛構內容）
const OPD = [
  '《門診》【開立日期】 2026/12/22 09:37:09 【科別】泌尿科 【醫師】王大同',
  '【S】',
  'Prostate cancer, cT3aN0M0, iPSA 13.03, GS 4+4',
  'ADT: zoladex, since 2025/03, shift to eligard injection',
  '【O】',
  '*2026/12/16 PSA 0.08 ng/mL',
  '【Order】',
  '前列腺癌_ELIGARD* 3M 22.5mg syringe( ST/SC 1A 1 1A',
  'Tamsulosin 0.2mg cap PO QD 28',
].join('\n');

test('門診紀錄：只抓開立的 ADT（日期、間隔、商品名），病史裡的藥名與數值都不讀', () => {
  const r = F.parseExam(OPD, 'prostate');
  assert.ok(r.opd);
  assert.deepStrictEqual(r.inject.adt, { last: '2026-12-22', first: '2026-12-22', q: 'Q3M', drug: 'Eligard', raw: '前列腺癌_ELIGARD* 3M 22.5mg syringe( ST/SC 1A 1 1A' });
  assert.deepStrictEqual(r.series, {});
  // 起始日空白 → 帶入這次施打日期
  assert.deepStrictEqual(texts('prostate', F.applyExam({}, r)), ['ADT (Q3M): Eligard (2026/12/22~), last: 2026/12/22']);
  // 起始日晚於這次 → 取代；早於 → 不動
  assert.strictEqual(F.applyExam({ adt: { start: '2027-01-05' } }, r).adt.start, '2026-12-22');
  assert.strictEqual(F.applyExam({ adt: { start: '2026-06-01' } }, r).adt.start, '2026-06-01');
});

test('門診紀錄格式：SOAP 段落也算門診（不讀檢驗數值）', () => {
  const r = F.parseExam('[S]\nPSA: 13.03(2026/9/17) -> 0.08(2026/12/16)\nTestosterone 15\n[Order]\nZOLADEX 10.8mg implant SC 3M', 'prostate');
  assert.ok(r.opd);
  assert.deepStrictEqual(r.series, {});
  assert.strictEqual(r.inject.adt.q, 'Q3M');
});

test('門診紀錄：只有病史提到 ADT、沒有醫囑 → 不帶入', () => {
  const r = F.parseExam('《門診》【開立日期】 2026/12/22\nADT: zoladex, since 2025/03\nPrevious Eligard 45mg injection from 2025/9', 'prostate');
  assert.deepStrictEqual(r.inject, {});
});

test('門診紀錄：間隔沒寫明就不猜', () => {
  const r = F.parseExam('【開立日期】 2027/03/20\nLEUPLIN DEPOT 11.25mg inj /SC 1 vial', 'prostate');
  assert.deepStrictEqual(r.inject.adt, { last: '2027-03-20', first: '2027-03-20', q: '', drug: 'Leuplin', raw: 'LEUPLIN DEPOT 11.25mg inj /SC 1 vial' });
  assert.match(r.found.join(), /間隔沒寫明/);
});

test('多份門診紀錄取最後一次施打', () => {
  const t = '【開立日期】 2026/09/22\nELIGARD 3M 22.5mg syringe ST/SC\n\n【開立日期】 2026/12/22\nELIGARD 6M 45mg syringe ST/SC\n';
  assert.deepStrictEqual(F.parseExam(t, 'prostate').inject.adt.last, '2026-12-22');
  assert.deepStrictEqual(F.parseExam(t, 'prostate').inject.adt.q, 'Q6M');
  // 畫面已有較晚的日期 → 不往回改
  const v = F.applyExam({ adt: { last: '2027-03-22', q: 'Q3M' } }, F.parseExam(t, 'prostate'));
  assert.strictEqual(v.adt.last, '2027-03-22');
  assert.strictEqual(v.adt.q, 'Q3M');
  // 起始日取這次貼上最早的一次施打
  assert.strictEqual(F.applyExam({}, F.parseExam(t, 'prostate')).adt.start, '2026-09-22');
});

test('檢驗報告：RESULT 在下一行、日期在表頭；free PSA 不算', () => {
  const lab = [
    '檢體日期: 2026/09/17 08:10  報告日期: 2026/09/17 15:00',
    'ITEM Radioimmunoassay for PSA',
    'RESULT: H 13.03 ng/mL   參考值 0-4',
    'ITEM free PSA',
    'RESULT: 1.20 ng/mL',
  ].join('\n');
  assert.deepStrictEqual(F.parseExam(lab, 'prostate').series.psa, [{ v: '13.03', d: '2026-09-17' }]);
});

test('Testosterone：檢驗報告與同一行寫法；free testosterone 不算', () => {
  const lab = '檢體日期: 2026/12/16\nITEM Testosterone\nRESULT: L 12.5 ng/dL\nITEM Free testosterone\nRESULT: 0.3 pg/mL';
  assert.deepStrictEqual(F.parseExam(lab, 'prostate').series.testo, [{ v: '12.5', d: '2026-12-16' }]);
  const r = F.parseExam('2026/12/16 Testosterone <20 ng/dL', 'prostate');
  assert.deepStrictEqual(r.series.testo, [{ v: '<20', d: '2026-12-16' }]);
  assert.deepStrictEqual(texts('prostate', F.applyExam({}, r)), ['Testosterone: <20(2026/12/16)->']);
});

test('追蹤寫法：數值(日期) -> 數值(日期)，日期補零；與畫面已有的不重複', () => {
  const r = F.parseExam('PSA: 13.03(2026/9/17) -> 0.08(2026/12/16)', 'prostate');
  assert.deepStrictEqual(r.series.psa, [{ v: '13.03', d: '2026-09-17' }, { v: '0.08', d: '2026-12-16' }]);
  const v = F.applyExam({ psa: [{ v: '0.08', d: '2026-12-16' }] }, r);
  assert.deepStrictEqual(texts('prostate', v), ['PSA: 13.03(2026/09/17)->0.08(2026/12/16)']);
  // 空白的第一列被換掉
  assert.deepStrictEqual(F.applyExam({ psa: [{ v: '', d: '' }] }, r).psa.length, 2);
});

test('其他癌別的腫瘤指數；病理的 SCC 不當成數值；民國年', () => {
  assert.deepStrictEqual(F.parseExam('115/12/01 SCC Ag 1.5 ng/mL', 'cervix').series.scc, [{ v: '1.5', d: '2026-12-01' }]);
  assert.deepStrictEqual(F.parseExam('Diagnosis: SCC, 3.5 cm, moderately differentiated', 'cervix').series, {});
  assert.deepStrictEqual(F.parseExam('2026/11/30 CEA 3.2', 'rectal').series.cea, [{ v: '3.2', d: '2026-11-30' }]);
  assert.deepStrictEqual(F.parseExam('2026/11/30 CA-125 12', 'endometrium').series.ca125, [{ v: '12', d: '2026-11-30' }]);
  // 攝護腺模板不讀 CEA
  assert.deepStrictEqual(F.parseExam('2026/11/30 CEA 3.2', 'prostate').series, {});
});

test('門診紀錄（院內格式：民國年表頭、【P】醫令表沒寫劑型）：抓出 ADT 與日期', () => {
  // 虛構內容，依使用者回報的格式
  const t = [
    '*══════【9990003-1 王大同】 血型： 型 ══════',
    '(台北)115-12-03 17:41:51 腫瘤科 林志明 醫師  健保(0059)',
    '',
    '【S】<RT Initial Note>',
    '*2026/11/18',
    'Prostate M.R.I. WITH & WITHOUT CONTRAST MEDIUM',
    '*2026/07/03',
    'ITEM Radioimmunoassay for   PSA',
    'RESULT:         H 9.96 ng/mL',
    'plan: 1. RARP 2. RT+ ADT',
    'maybe Zoladex injection on 12/29',
    '',
    '【O】{體重:75Kg}',
    '2023/05/26 15:47 BP:120/76, PR:78',
    'PSA level:  4.28 →5.11 →9.96 ng/mL(under avodart)',
    '',
    '【A】 C61 Malignant neoplasm of prostate',
    '【註】ask about RT',
    '',
    '【P】-------- 醫令名稱 -------- 劑量 ---服法--- 總量',
    '■BICALUTAMIDE-ACEPHARM* 50mg(  1      QD      28',
    'I.M.INFILTRATION DRUG,HYPODERM 1       1',
    '前列腺癌_■ELIGARD* 3M 22.5mg   1      ST      1',
  ].join('\n');
  const r = F.parseExam(t, 'prostate');
  assert.ok(r.opd);
  assert.deepStrictEqual(r.series, {});
  assert.strictEqual(r.inject.adt.last, '2026-12-03');
  assert.strictEqual(r.inject.adt.q, 'Q3M');
  assert.strictEqual(r.inject.adt.drug, 'Eligard');
  assert.deepStrictEqual(texts('prostate', F.applyExam({}, r)), ['ADT (Q3M): Eligard (2026/12/03~), last: 2026/12/03']);
  // 同一份紀錄沒開 ADT：病史／計畫提到的不算；【P】寫的是文字計畫也不算
  const none = t.split('\n').filter((l) => !/ELIGARD/.test(l)).join('\n');
  assert.deepStrictEqual(F.parseExam(none, 'prostate').inject, {});
  assert.deepStrictEqual(F.parseExam('(台北)115-12-03 17:41:51 腫瘤科 林志明 醫師\n【S】\n【P】\nconsider Eligard next visit', 'prostate').inject, {});
});
