'use strict';
// 病人資料皆為虛構
const test = require('node:test');
const assert = require('node:assert');
const Xlsx = require('../src/main/xlsx.js');
const RtCodes = require('../src/shared/codes.js');
const Roster = require('../src/shared/roster.js');
const Defaults = require('../src/shared/defaults.js');

const p = (o) => ({ date: '2026-05-06', mrn: '1001', name: '王小明', vs: 'VS', icd9: '185', icd10: 'C61', age: '70', prm: 'P', summary: '<RT initial note>\nA & B <1cm\u0007\nDx: \nx', dx: 'Dx:\nx', plan: '60Gy', intent: 'C', by: 'T1', ...o });
const view = async (buf) => {
  const b = await Xlsx.open(buf);
  return [...b.rows.values()].filter((r) => r.n >= 3).map((r) => b.value(r.cells.get('A')).trim() || b.value(r.cells.get(b.cols.mrn)));
};

test('匯出：根治在上、緩和在 Palliation 分隔列下方；可再接著加', async () => {
  const a = await Xlsx.addPatients(null, [p(), p({ mrn: '1002', intent: 'P' }), p({ mrn: '0003' })]);
  assert.deepStrictEqual(await view(a.buffer), ['1001', '0003', 'Palliation', '1002']);
  const b = await Xlsx.addPatients(a.buffer, [p({ mrn: '1005', intent: 'Pm' }), p({ mrn: '1004' }), p({ mrn: '1006', intent: 'Ph' }), p({ mrn: '1007', intent: 'Pl' })]);
  assert.deepStrictEqual(await view(b.buffer), ['1001', '0003', '1004', 'Palliation', '1002', '1005', '1006', '1007']);
  assert.deepStrictEqual(await Xlsx.existingMrns(b.buffer), ['1001', '0003', '1004', '1002', '1005', '1006', '1007']);
});

test('匯出：只有緩和或只有根治也正確；日期為 Excel 序號、公式列號正確、特殊字元安全', async () => {
  assert.deepStrictEqual(await view((await Xlsx.addPatients(null, [p({ intent: 'P' })])).buffer), ['Palliation', '1001']);
  assert.deepStrictEqual(await view((await Xlsx.addPatients(null, [p()])).buffer), ['1001', 'Palliation']);
  const b = await Xlsx.open((await Xlsx.addPatients(null, [p(), p({ mrn: '1002' }), p({ mrn: '1003', intent: 'P' })])).buffer);
  const r = b.rows.get(6);
  assert.strictEqual(b.value(r.cells.get(b.cols.date)), '46148'); // 2026-05-06
  assert.match(r.cells.get('T').body, /LEFT\(J6,FIND\(&quot;Dx:&quot;, J6\)-1\)&amp;&quot;&quot;&amp;K6/);
  assert.strictEqual(b.value(r.cells.get(b.cols.summary)), '<RT initial note>\nA & B <1cm\nDx: \nx');
  await assert.rejects(Xlsx.addPatients(null, [p({ summary: 'x'.repeat(32768) })]), /上限/);
  await assert.rejects(Xlsx.addPatients(Buffer.from('not excel, just some text here'), [p()]), /xlsx/);
});

test('內建範本不含任何病人', async () => {
  assert.deepStrictEqual(await Xlsx.existingMrns(require('node:fs').readFileSync(Xlsx.TEMPLATE)), []);
});

test('分期讀取', () => {
  const s = (t) => RtCodes.parseStage(t);
  assert.deepStrictEqual([s('cT3bN1M0').c.t, s('cT3bN1M0').c.n, s('cT3bN1M0').c.m], [3, 1, 0]);
  assert.strictEqual(s('cT3(vocal palsy)N0M0').c.t, 3);
  assert.strictEqual(s('pT1c(16mm) N0(i-, 0/13) Mb').p.n, 0);
  assert.strictEqual(s('cT2N2bM0 s/p PM, ypT1c(1.6cm)N0(0/1)Mb').c.n, 2);
  assert.ok(s('cT2N0M0 s/p lobectomy').op);
  assert.ok(!s('unresectable lung cancer, cT4N3M0').op);
  assert.strictEqual(s('cT1N0M0\nPHx\n- pTisN0').p, null);
});

const top = (dx, o) => RtCodes.suggest(dx, RtCodes.DEFAULT_CODES, o).items.filter((x) => x.stageOk !== false && x.timingOk !== false).map((x) => x.code.code);
test('代碼候選：癌別、期別、時機', () => {
  assert.strictEqual(top('Glottic SCC, cT1N0M0')[0], 'larn0');
  assert.strictEqual(top('Glottic SCC, cT3N0M0')[0], 'lar');
  assert.strictEqual(top('NPC, cT3N1M0')[0], 'npc');
  assert.strictEqual(top('Prostate adenocarcinoma, cT3bN0M0', { timing: 'd' })[0], 'prodef');
  assert.ok(!top('Prostate adenocarcinoma, cT3bN1M0', { timing: 'd' }).includes('prodef')); // 內容是 localized、不含骨盆淋巴結
  assert.strictEqual(top('Prostate adenocarcinoma s/p RARP, pT3aN0')[0], 'proop');
  assert.ok(!top('Nasopharyngeal carcinoma, cT1N0M0').some((c) => c.startsWith('lar') || c.startsWith('opc')));
  assert.ok(!top('Non-small cell lung cancer, cT3N2M0').includes('sclc'));
  assert.ok(top('Lung cancer, cT4N3M1').includes('pal30'));
  assert.deepStrictEqual(top(''), []);
});

test('ICD 與 Dx 不符時提醒，同一類不誤報', () => {
  const w = (dx, icd) => RtCodes.icdWarning(dx, icd, RtCodes.DEFAULT_CODES);
  assert.match(w('Rt glottic SCC cT3N0M0', 'C369'), /C329/);
  for (const [dx, icd] of [['Left tonsil SCC', 'C099'], ['Left breast DCIS', 'D0512'], ['Prostate cancer', 'C61'], ['Hepatoma', 'C220'], ['Prostate cancer', '']]) assert.strictEqual(w(dx, icd), '', dx);
});

test('NCCN 只允許官網；預設連結都合法', () => {
  for (const c of RtCodes.DEFAULT_CODES) assert.ok(!c.link || RtCodes.isNccnUrl(c.link), c.code);
  for (const u of ['http://www.nccn.org/', 'https://www.nccn.org.evil.com/', 'file:///etc/passwd', 'https://evil.com/?www.nccn.org']) assert.ok(!RtCodes.isNccnUrl(u), u);
  for (const c of RtCodes.DEFAULT_CODES) for (const a of c.stage ? c.stage.split('|') : []) assert.match(a, /^\s*[TNM]\d(?:-\d|\+)?(?:\s+[TNM]\d(?:-\d|\+)?)*\s*$/);
});

test('名單：表頭辨識、遮蔽字串、檔名、設定升級', () => {
  assert.deepStrictEqual(Roster.identities(['=【1001  王小明】=', '【1001 王小明】', '【2002 李大同】']), [{ mrn: '1001', name: '王小明' }, { mrn: '2002', name: '李大同' }]);
  assert.deepStrictEqual(Roster.identityTerms({ mrn: '1001', name: '王小明' }).map((x) => x.text), ['1001', '王小明', '小明']);
  assert.strictEqual(Roster.fileName([p({ date: '2026-11-27' }), p({ date: '2026-11-23' })]), '新治療病人名單_1151123_1151127.xlsx');
  const old = Defaults.defaultConfig();
  old.version = 7;
  delete old.codes;
  delete old.settings.roster;
  assert.deepStrictEqual(Defaults.mergeConfig(old), Defaults.defaultConfig());
});

test('網頁版：用瀏覽器內建壓縮也能產生相同內容的 Excel', async () => {
  const Core = require('../src/shared/xlsx.js');
  const tpl = require('node:fs').readFileSync(Xlsx.TEMPLATE);
  const rows = [p(), p({ mrn: '1002', intent: 'P' })];
  const web = await Core.addPatients(new Uint8Array(tpl), rows, Core.streamCodec, true);
  const desk = await Xlsx.addPatients(null, rows);
  assert.deepStrictEqual(await view(Buffer.from(web.buffer)), await view(desk.buffer));
  assert.deepStrictEqual(await Core.existingMrns(web.buffer, Core.streamCodec), ['1001', '1002']);
  // 網頁版產生的檔，桌面版也能接著加
  assert.deepStrictEqual(await view((await Xlsx.addPatients(Buffer.from(web.buffer), [p({ mrn: '1003' })])).buffer), ['1001', '1003', 'Palliation', '1002']);
});

test('代碼表 2026-12 更新：劑量寫法、新代碼、舊設定升級', () => {
  const C = RtCodes.DEFAULT_CODES;
  const get = (k) => C.find((c) => c.code === k);
  assert.strictEqual(C.length, 55);
  for (const c of C) {
    for (const k of ['name', 'plan', 'indication']) {
      assert.doesNotMatch(c[k], /\d\s+Gy|\dGy\s*\/\s*\d+fx|Gy\s*[x*×]\s*\d|\d\s+fx/, c.code + ' ' + k);
    }
    // 0.9.3：Plan 與 Indication 的多劑量由高到低（如 48/43.2Gy in 24fx）
    for (const m of (c.plan + '\n' + c.indication).matchAll(/((?:\d+(?:\.\d+)?\/)+\d+(?:\.\d+)?)Gy/g)) {
      const n = m[1].split('/').map(Number);
      assert.ok(n.every((x, i) => !i || x <= n[i - 1]), c.code + ' 劑量由高到低：' + m[0]);
    }
    if (c.site) new RegExp(c.site, 'i');
  }
  assert.match(get('pron1').plan, /^75\.6\/59\.4\/45Gy in 42\/33\/25fx to P\+SV\/gross LNs\/pelvic LN/);
  assert.match(get('eso').plan, /48\/43\.2Gy in 24fx to GTV/);
  assert.match(get('proop').plan, /pelvic LN RT 45Gy@1\.8Gy\/fx/); // 0.9.16 依 SPPORT 補上，不再待核對
  // gbm 不再比對低惡性度，改由 lgg
  const top = (dx) => RtCodes.suggest(dx, C).items.map((x) => x.code.code);
  assert.ok(top('Low-grade glioma, s/p partial resection').includes('lgg'));
  assert.ok(!top('Low-grade glioma, s/p partial resection').includes('gbm'));
  assert.ok(!top('WHO grade 2 astrocytoma').includes('gbm'));
  assert.ok(top('Glioblastoma, IDH-wildtype').includes('gbm'));
  assert.ok(top('Anaplastic astrocytoma').includes('gbm'));
  // N1 攝護腺：pron1 符合、prodef 不符
  const pro = RtCodes.suggest('Prostate adenocarcinoma, cT3bN1M0', C, { intent: 'c', timing: 'd' }).items;
  assert.strictEqual(pro.find((x) => x.code.code === 'pron1').stageOk, true);
  assert.strictEqual(pro.find((x) => x.code.code === 'prodef').stageOk, false);
  // 舊設定：沒改過的換新、改過的保留、刪掉的不加回、新代碼補上
  const old = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, 'fixtures/codes_v9.json'), 'utf8'));
  const mine = old.filter((c) => c.code !== 'anal').map((c) => (c.code === 'npc' ? { ...c, plan: '科內自訂' } : c));
  const v9 = JSON.parse(JSON.stringify(Defaults.mergeConfig(null)));
  Object.assign(v9, { version: 9, codes: mine });
  const up = Defaults.mergeConfig(v9).codes;
  const u = (k) => up.find((c) => c.code === k);
  assert.strictEqual(u('npc').plan, '科內自訂');
  assert.strictEqual(u('anal'), undefined);
  assert.deepStrictEqual(u('prodef'), get('prodef'));
  assert.deepStrictEqual(u('pron1'), get('pron1'));
  assert.strictEqual(up.length, 55 - 1);
  const r = RtCodes.upgradeCodes(mine, 9);
  assert.deepStrictEqual(r.kept, ['npc']);
  assert.strictEqual(r.added.length, 19);
});

test('適應症引用只寫試驗名；0.8.3 存過的代碼表也會換新', () => {
  for (const c of RtCodes.DEFAULT_CODES) {
    assert.doesNotMatch(c.indication.replace(/FIGO 2014/g, ''), /\b(?:19|20)\d\d\b|Lancet|NEJM|\bJCO\b|JAMA|IJROBP|IJORBP|et al|待核對/, c.code);
  }
  const v10 = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, 'fixtures/codes_v10.json'), 'utf8'));
  const mine = v10.map((c) => (c.code === 'gbm' ? { ...c, plan: '科內自訂' } : c));
  const cfg = JSON.parse(JSON.stringify(Defaults.mergeConfig(null)));
  Object.assign(cfg, { version: 10, codes: mine });
  const up = Defaults.mergeConfig(cfg).codes;
  assert.strictEqual(up.find((c) => c.code === 'pron1').indication, RtCodes.DEFAULT_CODES.find((c) => c.code === 'pron1').indication);
  assert.strictEqual(up.find((c) => c.code === 'gbm').plan, '科內自訂');
  assert.strictEqual(up.length, 55);
  assert.deepStrictEqual(RtCodes.upgradeCodes(mine, 10).kept, ['gbm']);
  // 0.8.3 的人刪掉的新代碼不會被加回
  assert.deepStrictEqual(RtCodes.upgradeCodes(mine.filter((c) => c.code !== 'hcc'), 10).added, ['lungsrs']);
});

test('多種 regimen 每行一種；0.8.4 存過的代碼表也會換新', () => {
  const get = (k) => RtCodes.DEFAULT_CODES.find((c) => c.code === k);
  assert.deepStrictEqual(RtCodes.regimens('a\n\n b \r\nc'), ['a', 'b', 'c']);
  assert.deepStrictEqual(RtCodes.regimens(get('prodef').plan), ['75.6Gy in 42fx to prostate + SV', '60Gy in 20fx to prostate + SV', 'SBRT 36.25Gy in 5fx to prostate (low and favorable intermediate risk)']);
  assert.strictEqual(RtCodes.regimens(get('pron1').plan).length, 1);
  assert.strictEqual(RtCodes.regimens(get('npc').plan).length, 1); // 原本 Excel 儲存格裡的換行已接回
  const multi = RtCodes.DEFAULT_CODES.filter((c) => RtCodes.regimens(c.plan).length > 1).map((c) => c.code);
  assert.deepStrictEqual(multi, ['anal', 'bla', 'br40', 'brpmrt', 'fl', 'gbm', 'hcc', 'mm', 'mscc', 'nsclcop', 'nsclcsbrt', 'lungsrs', 'prodef', 'prohr', 'prom1', 'sclc', 'vul']);
  const v11 = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, 'fixtures/codes_v11.json'), 'utf8'));
  const cfg = JSON.parse(JSON.stringify(Defaults.mergeConfig(null)));
  Object.assign(cfg, { version: 11, codes: v11.map((c) => (c.code === 'mscc' ? { ...c, plan: '8Gy in 1fx' } : c)) });
  const up = Defaults.mergeConfig(cfg).codes;
  assert.strictEqual(up.find((c) => c.code === 'prodef').plan, get('prodef').plan);
  assert.strictEqual(up.find((c) => c.code === 'mscc').plan, '8Gy in 1fx'); // 改過的保留
});

test('攝護腺高風險改 45/68Gy 並加 PCS5；0.8.8 存過的代碼表沒改過才換新', () => {
  const RtCodes = require('../src/shared/codes.js');
  const Defaults = require('../src/shared/defaults.js');
  const prohr = RtCodes.DEFAULT_CODES.find((c) => c.code === 'prohr');
  assert.deepStrictEqual(RtCodes.regimens(prohr.plan), ['68/45Gy in 25fx to prostate/pelvic LN, with ADT >=2 years', '75.6/45Gy in 42/25fx to P+SV/pelvic LN, with long-term ADT']);
  assert.match(prohr.indication, /\(PCS5\)/);
  const v15 = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, 'fixtures/codes_v15.json'), 'utf8'));
  const up = Defaults.mergeConfig({ version: 15, codes: JSON.parse(JSON.stringify(v15)) }).codes;
  assert.deepStrictEqual(up, RtCodes.DEFAULT_CODES);
  const mine = JSON.parse(JSON.stringify(v15)).filter((c) => c.code !== 'sem');
  mine.find((c) => c.code === 'prohr').plan = 'my own plan';
  const up2 = Defaults.mergeConfig({ version: 15, codes: mine }).codes;
  assert.strictEqual(up2.find((c) => c.code === 'prohr').plan, 'my own plan');
  assert.ok(!up2.some((c) => c.code === 'sem'));
});

test('0.8.9 存過的代碼表：prodef、prohr 沒改過才換新', () => {
  const RtCodes = require('../src/shared/codes.js');
  const Defaults = require('../src/shared/defaults.js');
  const v16 = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, 'fixtures/codes_v16.json'), 'utf8'));
  assert.deepStrictEqual(Defaults.mergeConfig({ version: 16, codes: JSON.parse(JSON.stringify(v16)) }).codes, RtCodes.DEFAULT_CODES);
  const mine = JSON.parse(JSON.stringify(v16));
  mine.find((c) => c.code === 'prodef').plan = 'my plan';
  const up = Defaults.mergeConfig({ version: 16, codes: mine }).codes;
  assert.strictEqual(up.find((c) => c.code === 'prodef').plan, 'my plan');
  assert.match(up.find((c) => c.code === 'prohr').plan, /75\.6\/45Gy/);
});

test('0.9.2 存過的代碼表：多劑量改由高到低，沒改過才換新；Exam 由新到舊改成由舊到新', () => {
  const RtCodes = require('../src/shared/codes.js');
  const Defaults = require('../src/shared/defaults.js');
  const v17 = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, 'fixtures/codes_v17.json'), 'utf8'));
  assert.deepStrictEqual(Defaults.mergeConfig({ version: 17, codes: JSON.parse(JSON.stringify(v17)) }).codes, RtCodes.DEFAULT_CODES);
  const mine = JSON.parse(JSON.stringify(v17)).filter((c) => c.code !== 'sal');
  mine.find((c) => c.code === 'eso').plan = 'my eso plan 43.2/48Gy';
  const up = Defaults.mergeConfig({ version: 17, codes: mine }).codes;
  assert.strictEqual(up.find((c) => c.code === 'eso').plan, 'my eso plan 43.2/48Gy'); // 使用者改過的不動
  assert.ok(!up.some((c) => c.code === 'sal')); // 刪掉的不加回
  assert.match(up.find((c) => c.code === 'bla').plan, /^64\.8\/54\/45Gy/);
  const t = Defaults.defaultConfig().template;
  assert.strictEqual(t.sections.find((s) => s.id === 'exam').sort, 'asc');
  const old = JSON.parse(JSON.stringify(t));
  old.sections.find((s) => s.id === 'exam').sort = 'desc';
  assert.strictEqual(Defaults.mergeConfig({ version: 17, template: old }).template.sections.find((s) => s.id === 'exam').sort, 'asc');
  assert.strictEqual(Defaults.mergeConfig({ version: 18, template: old }).template.sections.find((s) => s.id === 'exam').sort, 'desc');
  assert.strictEqual(Defaults.defaultConfig().settings.theme, 'light');
  assert.strictEqual(Defaults.mergeConfig({ version: 17, settings: { mode: 'mask' } }).settings.theme, 'light');
});

test('PRM 依 Dx 自動判斷；Plan 的 Intent 改成勾選（0.9.6）', () => {
  const Roster = require('../src/shared/roster.js');
  const Defaults = require('../src/shared/defaults.js');
  const g = Roster.guessPrm;
  assert.strictEqual(g(''), '');
  assert.strictEqual(g('Prostate adenocarcinoma, cT3aN0M0'), 'P');
  assert.strictEqual(g('Prostate adenocarcinoma, cT3aN1M1b'), 'M');
  assert.strictEqual(g('Left breast IDC with bone metastases'), 'M');
  assert.strictEqual(g('NSCLC with LN metastasis, cT2N2M0'), 'P'); // 淋巴結轉移不算 M
  assert.strictEqual(g('Rectal cancer, local recurrence'), 'R');
  assert.strictEqual(g('Lung cancer, cM1c'), 'M');
  assert.strictEqual(g('ypT2N0M1'), 'M');
  assert.strictEqual(g('MM10 something'), 'P');
  assert.strictEqual(g('SCLC, cT4N3M0, extensive stage'), 'M');
  assert.strictEqual(g('breast cancer, now with multiple metz'), 'M');
  assert.strictEqual(g('Neuroblastoma stage M, multiple bones metastases'), 'M');
  assert.strictEqual(g('Thyroid carcinoma, rcT4N1'), 'R');
  assert.strictEqual(g('recurrence with liver metastasis'), 'M'); // 復發合併遠端轉移算 M
  assert.strictEqual(g('Metformin use, cT1N0M0'), 'P');
  const t = Defaults.defaultConfig().template;
  assert.deepStrictEqual(t.fields.intent.choices, { c: '根治', p: '緩和' });
  const old = JSON.parse(JSON.stringify(t));
  old.fields.intent = { label: 'Intent c/p', map: { c: 'curative', p: 'palliative' }, optional: true };
  assert.deepStrictEqual(Defaults.mergeConfig({ version: 18, template: old }).template.fields.intent.choices, { c: '根治', p: '緩和' });
  const mine = JSON.parse(JSON.stringify(old));
  mine.fields.intent.label = '我的 Intent';
  assert.strictEqual(Defaults.mergeConfig({ version: 18, template: mine }).template.fields.intent.choices, undefined); // 改過的不動
});

test('共病常用選項：預設清單、舊設定補上、使用者改過的保留', () => {
  const Defaults = require('../src/shared/defaults.js');
  assert.match(Defaults.defaultConfig().comorbidOptions, /^HTN\nT2DM\n/);
  assert.strictEqual(Defaults.mergeConfig({ version: 18 }).comorbidOptions, Defaults.DEFAULT_COMORBID);
  assert.strictEqual(Defaults.mergeConfig({ version: 19, comorbidOptions: 'HTN\nMy own' }).comorbidOptions, 'HTN\nMy own');
});

test('0.9.16 代碼表：錯字、待核對、ESOPEC、54Gy BID、ICD10；沒改過才換新、改過與刪掉的保留', () => {
  const RtCodes = require('../src/shared/codes.js');
  const Defaults = require('../src/shared/defaults.js');
  const v19 = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, 'fixtures/codes_v19.json'), 'utf8'));
  for (const v of [18, 19]) assert.deepStrictEqual(Defaults.mergeConfig({ version: v, codes: JSON.parse(JSON.stringify(v19)) }).codes, RtCodes.DEFAULT_CODES);
  const mine = JSON.parse(JSON.stringify(v19)).filter((c) => c.code !== 'vul');
  mine.find((c) => c.code === 'eso').indication = 'my eso text';
  const up = Defaults.mergeConfig({ version: 19, codes: mine }).codes;
  assert.strictEqual(up.find((c) => c.code === 'eso').indication, 'my eso text'); // 使用者改過的不動
  assert.ok(!up.some((c) => c.code === 'vul')); // 刪掉的不加回
  const get = (k) => up.find((c) => c.code === k);
  assert.ok(!/待核對/.test(get('bmwb').plan + get('proop').plan));
  assert.match(get('proop').plan, /45Gy@1\.8Gy\/fx .*64\.8-70\.2Gy.*\(SPPORT\)/);
  assert.match(get('sclc').indication, /54Gy in 30fx BID.*\(Yu\)/);
  assert.match(get('npc').indication, /definitive RT.*is indicated for/);
  assert.strictEqual(get('hcc').icd10, 'C220');
  assert.strictEqual(get('mm').icd10, 'C9000');
  assert.strictEqual(get('bmsrs').icd10, ''); // 轉移類不填（名單通常寫原發癌的 ICD）
  const all = JSON.stringify(RtCodes.DEFAULT_CODES);
  for (const typo of ['Esohageal', 'esophgeal', 'indiacted', 'postitive', 'definite RT']) assert.ok(!all.includes(typo), typo);
  assert.match(RtCodes.DEFAULT_CODES.find((c) => c.code === 'eso').indication, /FLOT .*\(ESOPEC\)/);
});

test('0.9.45 新增肺癌腦轉移 SRS（lungsrs）：肺癌＋腦才列；舊設定升級時插在 nsclcsbrt 後', () => {
  const RtCodes = require('../src/shared/codes.js');
  const Defaults = require('../src/shared/defaults.js');
  const codes = RtCodes.DEFAULT_CODES;
  const has = (dx) => RtCodes.suggest(dx, codes).items.some((x) => x.code.code === 'lungsrs');
  assert.ok(has('Lung adenocarcinoma, cT2aN2M1c (brain, bone)'));
  assert.ok(has('NSCLC with brain metastases'));
  assert.ok(has('Small cell lung cancer, extensive stage, brain mets'));
  assert.ok(has('Brain metastases from lung adenocarcinoma'));
  assert.ok(!has('Lung adenocarcinoma, cT2aN0M0'));
  assert.ok(!has('Breast cancer with brain metastases'));
  const c = codes.find((x) => x.code === 'lungsrs');
  assert.strictEqual(RtCodes.doseLint(c.plan).issues.length, 0);
  assert.strictEqual(RtCodes.regimens(c.plan).length, 5);
  assert.match(c.indication, /\(N0574\).*\(JLGK0901\).*\(N107C\).*\(NRG CC009\)/);
  const v23 = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, 'fixtures/codes_v23.json'), 'utf8'));
  for (const v of [20, 23]) {
    const up = Defaults.mergeConfig({ version: v, codes: JSON.parse(JSON.stringify(v23)) }).codes;
    assert.deepStrictEqual(up, codes);
    assert.strictEqual(up[up.findIndex((x) => x.code === 'nsclcsbrt') + 1].code, 'lungsrs');
  }
  // 使用者改過的保留
  const mine = JSON.parse(JSON.stringify(v23));
  mine.find((x) => x.code === 'bmsrs').plan = 'my SRS';
  assert.strictEqual(Defaults.mergeConfig({ version: 23, codes: mine }).codes.find((x) => x.code === 'bmsrs').plan, 'my SRS');
});
