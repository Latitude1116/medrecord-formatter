'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Deid = require('../src/shared/deid.js');
const Defaults = require('../src/shared/defaults.js');
const LocalLLM = require('../src/shared/llm.js');

const rules = Defaults.DEFAULT_RULES;
const run = (text, extra) => Deid.deidentify(text, { rules, mode: 'tag', ...extra }).output;

// 測試資料皆為虛構
test('所有預設規則都能編譯', () => {
  for (const r of rules) assert.strictEqual(Deid.validateRule(r), null, r.id);
});

test('驗收：姓名、身分證字號、地址', () => {
  const out = run('姓名：王小明，身分證字號 A123456789，地址：台北市大安區復興南路一段100號5樓');
  assert.strictEqual(out, '姓名：[姓名]，身分證字號 [身分證字號]，地址：[地址]');
});

test('姓名擴散：同名與名字後續出現也遮蔽', () => {
  const out = run('病人：陳志明。陳志明主訴頭痛，志明表示已三天。');
  assert.strictEqual(out, '病人：[姓名]。[姓名]主訴頭痛，[姓名]表示已三天。');
});

test('稱謂與醫護人員', () => {
  assert.strictEqual(run('王先生由林醫師診視'), '[姓名]由[醫護人員]診視');
});

test('電話、Email、病歷號、出生日期', () => {
  assert.strictEqual(run('手機 0912-345-678'), '手機 [電話]');
  assert.strictEqual(run('(02)2345-6789'), '[電話]');
  assert.strictEqual(run('wang@example.com'), '[Email]');
  assert.strictEqual(run('病歷號：AB123456'), '病歷號：[病歷號]');
  assert.strictEqual(run('MRN: 9876543'), 'MRN: [病歷號]');
  assert.strictEqual(run('出生日期：民國45年3月2日'), '出生日期：[出生日期]');
  assert.strictEqual(run('DOB: 1956/03/02'), 'DOB: [出生日期]');
});

test('沒有縣市的地址不吃掉前面的動詞', () => {
  assert.strictEqual(run('住在中山路100號'), '住在[地址]');
});

test('臨床數值與一般日期不受影響', () => {
  const s = '血壓 130/80 mmHg，Hb 12.3，2024/01/05 入院，CRP 0.52，WBC 10200，給予 Aspirin 100mg QD';
  assert.strictEqual(run(s), s);
});

test('遮蔽模式：固定長度與保留長度', () => {
  assert.strictEqual(Deid.deidentify('姓名：王小明', { rules, mode: 'mask' }).output, '姓名：○○○');
  assert.strictEqual(Deid.deidentify('A123456789', { rules, mode: 'mask', keepLength: true, maskChar: '*' }).output, '**********');
});

test('自訂關鍵字（英文不分大小寫）', () => {
  const out = run('轉自 Sunshine Clinic 與 sunshine clinic', { terms: [{ text: 'Sunshine Clinic', label: '機構' }] });
  assert.strictEqual(out, '轉自 [機構] 與 [機構]');
});

test('壞掉的規則被略過並回報', () => {
  const r = Deid.deidentify('abc', { rules: [{ id: 'x', label: '壞', enabled: true, pattern: '(' }] });
  assert.strictEqual(r.output, 'abc');
  assert.strictEqual(r.errors.length, 1);
});

test('重疊區段合併', () => {
  const m = Deid.mergeSpans([{ start: 0, end: 5, label: 'a' }, { start: 3, end: 8, label: 'b' }, { start: 10, end: 12, label: 'c' }]);
  assert.deepStrictEqual(m.map((s) => [s.start, s.end]), [[0, 8], [10, 12]]);
});

test('範本驗證', () => {
  const t = Defaults.normalizeTemplate({ sections: ['主訴', { title: '診斷', id: 'dx' }] });
  assert.strictEqual(t.sections.length, 2);
  assert.strictEqual(t.sections[1].id, 'dx');
  assert.throws(() => Defaults.normalizeTemplate({}));
});

test('LLM 只允許本機位址', () => {
  assert.ok(LocalLLM.isLocalUrl('http://127.0.0.1:11434'));
  assert.ok(LocalLLM.isLocalUrl('http://localhost:11434'));
  assert.ok(!LocalLLM.isLocalUrl('https://api.example.com'));
  assert.ok(!LocalLLM.isLocalUrl('http://192.168.1.5:11434'));
  return assert.rejects(LocalLLM.detect({ url: 'https://evil.example.com', model: 'x', text: 'y' }));
});

test('LLM 回應解析：丟掉不在原文中的字串與標籤', () => {
  const data = { message: { content: JSON.stringify({ items: [
    { text: '陳怡君', type: '姓名' }, { text: '不存在的人', type: '姓名' }, { text: '[姓名]', type: '姓名' },
  ] }) } };
  const items = LocalLLM.parseResponse(data, '[姓名]的女兒陳怡君陪同');
  assert.deepStrictEqual(items, [{ text: '陳怡君', type: '姓名' }]);
});

test('地址標記在逗號處停止，不吃掉同行電話', () => {
  assert.strictEqual(run('地址：台北市大安區復興南路一段100號5樓，電話 0912-345-678'), '地址：[地址]，電話 [電話]');
});

test('擴散字串可供其他欄位使用', () => {
  const terms = Deid.propagatedTerms('姓名：王小明', rules);
  assert.strictEqual(run('王小明 胸痛三天', { terms }), '[姓名] 胸痛三天');
});

// ---- RT initial note ----
const { buildNote, formatItems } = require('../src/shared/format.js');
const RT = Defaults.defaultConfig().template;
const rtDefaults = Object.fromEntries(RT.sections.map((s) => [s.id, s.default]));

test('RT 範本：未填寫時輸出與空白範本一致', () => {
  assert.strictEqual(buildNote(RT, rtDefaults), [
    '<RT initial note>', 'Brief History: ', 'Initial presentation: ', 'PE:', 'ECOG:1',
    'Abdomen: soft and flat, normal active bowel sound,tenderness(-)rebound pain(-)',
    'Skin: no rash, no wheal, no petechiae', 'Warm extremities, limb tenderness and weakness(-)',
    'Exam:', '*', 'Dx: ', 'Indication: ', 'Plan: ',
  ].join('\n'));
});

test('Exam 條列：日期開新的一筆，報告內換行與空行併成一段', () => {
  assert.strictEqual(formatItems('2026/01/02 MRI\nfinding A\n\nfinding B\n*2026/01/05 Bone scan\nnegative', '*'),
    '*2026/01/02 MRI finding A finding B\n*2026/01/05 Bone scan negative');
  assert.strictEqual(formatItems('CT: a\nb\n\nMRI: c', '*'), '*CT: a b\n*MRI: c');
  assert.strictEqual(formatItems('', '*'), '*');
});

test('電話、病歷號不會吃掉下一行的檢查日期或一般文字', () => {
  assert.strictEqual(run('電話：0912-345-678\n2026/11/16 biopsy'), '電話：[電話]\n2026/11/16 biopsy');
  assert.strictEqual(run('Tel: 02-23456789\n80 year-old'), 'Tel: [電話]\n80 year-old');
  for (const s of ['病歷號\n2026/11/16 MRI', 'MRN\nProstate MRI', '病歷 summary', '病人：男性 80歲']) assert.strictEqual(run(s), s);
  assert.strictEqual(run('病歷號\n1234567'), '病歷號\n[病歷號]');
});

test('英文姓名：全大寫、逗號、連字號', () => {
  assert.strictEqual(run('姓名：WANG, XIAO-MING\nDx: x'), '姓名：[姓名]\nDx: x');
  assert.strictEqual(run('Name: WANG XIAO MING'), 'Name: [姓名]');
  assert.strictEqual(run('Patient Name: Wang, Xiao-Ming'), 'Patient Name: [姓名]');
});

test('舊版設定：沒改過的通用範本會換新，改過的保留', () => {
  const old = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '../templates/通用範例範本.json'), 'utf8'));
  assert.strictEqual(Defaults.mergeConfig({ version: 1, template: old }).template.name, 'RT initial note');
  old.sections[0].title = '我的欄位';
  assert.strictEqual(Defaults.mergeConfig({ version: 1, template: old }).template.sections[0].title, '我的欄位');
});

const { autoText } = require('../src/shared/format.js');
test('Brief History 自動文句', () => {
  const p = 'A {age} year-old case of {dx}';
  assert.strictEqual(autoText(p, ['dx'], { dx: 'Lung cancer,\ncT1N0M0' }, { age: '70' }), 'A 70 year-old case of Lung cancer, cT1N0M0');
  assert.strictEqual(autoText(p, ['dx'], { dx: 'Lung cancer' }, {}), 'A ___ year-old case of Lung cancer');
  assert.strictEqual(autoText(p, ['dx'], { dx: '' }, { age: '70' }), 'A 70 year-old case of ___');
  assert.strictEqual(autoText(p, ['dx'], {}, {}), '');
});

const jsonRes = (o, ok = true) => ({ ok, status: ok ? 200 : 404, json: async () => o, text: async () => '' });
test('LLM 拒絕雲端模型，且不送出病歷', async () => {
  const calls = [];
  const fetchImpl = async (u) => { calls.push(u); return jsonRes({ remote_host: 'https://ollama.com' }); };
  const req = { url: 'http://127.0.0.1:11434', text: 'secret', fetchImpl };
  await assert.rejects(LocalLLM.detect({ ...req, model: 'x:120b-cloud' }), /雲端/);
  assert.strictEqual(calls.length, 0);
  await assert.rejects(LocalLLM.detect({ ...req, model: 'renamed' }), /雲端/);
  assert.ok(calls.every((u) => u.endsWith('/api/show')));
});

test('LLM 回覆壞掉要報錯，不可當成沒有遺漏', () => {
  for (const content of ['', 'sorry', '{"foo":1}']) assert.throws(() => LocalLLM.parseResponse({ message: { content } }, 'x'));
  assert.deepStrictEqual(LocalLLM.parseResponse({ message: { content: '{"items":[]}' } }, 'x'), []);
});

test('LLM 長文分段涵蓋全文', async () => {
  const text = 'a'.repeat(7000) + '美玲';
  const fetchImpl = async (u, o) => u.endsWith('/api/show') ? jsonRes({}) :
    jsonRes({ message: { content: JSON.stringify({ items: JSON.parse(o.body).messages[1].content.includes('美玲') ? [{ text: '美玲', type: '姓名' }] : [] }) } });
  assert.deepStrictEqual(await LocalLLM.detect({ url: 'http://localhost:1', model: 'm', text, fetchImpl }), [{ text: '美玲', type: '姓名' }]);
});

test('手動輸入的 Brief History 更新年齡', () => {
  const { replaceAge } = require('../src/shared/format.js');
  assert.strictEqual(replaceAge('A 80 year-old man, smoked for 30 years', '75'), 'A 75 year-old man, smoked for 30 years');
  assert.strictEqual(replaceAge('This 80-year-old man', '75'), 'This 75-year-old man');
  assert.strictEqual(replaceAge('smoked for 30 years', '75'), 'smoked for 30 years');
  assert.strictEqual(replaceAge('A 80 year-old man', ''), 'A 80 year-old man');
});

test('小欄位：性別與 Indication 代碼', () => {
  const ids = RT.sections.map((s) => s.id);
  const auto = (id, vars, inputs) => autoText(RT.sections.find((s) => s.id === id).auto, ids, inputs || {}, vars, RT.fields);
  assert.strictEqual(auto('history', { age: '80', sex: 'm' }, { dx: 'Prostate cancer' }), 'A 80-year-old male patient with Prostate cancer');
  assert.strictEqual(auto('history', { age: '80', sex: 'F' }, { dx: 'X' }), 'A 80-year-old female patient with X');
  assert.strictEqual(auto('history', { age: '80' }, { dx: 'X' }), 'A 80-year-old patient with X');
  // 性別勾「其它」時填的字原樣帶入；沒有「其它」的代碼欄位，打錯就省略
  assert.strictEqual(auto('history', { age: '80', sex: 'transgender' }, { dx: 'X' }), 'A 80-year-old transgender patient with X');
  assert.strictEqual(auto('indication', { intent: 'z' }), '');
  // 共病、病史沒填就連接詞一起省略
  assert.strictEqual(auto('history', { age: '70', sex: 'm', comorbid: 'HTN, DM', pmh: 'TURP' }, { dx: 'X' }), 'A 70-year-old male patient with X, comorbid HTN, DM, and a history of TURP');
  assert.strictEqual(auto('history', { age: '70', pmh: 'TURP' }, { dx: 'X' }), 'A 70-year-old patient with X, and a history of TURP');
  assert.strictEqual(auto('history', { age: '70', comorbid: 'HTN' }, { dx: 'X' }), 'A 70-year-old patient with X, comorbid HTN');
  for (const [c, out] of [['c', 'curative RT'], ['C', 'curative RT'], ['p', 'palliative RT'], ['', '']]) {
    assert.strictEqual(auto('indication', { intent: c }), out);
  }
});

test('Exam 分格：每格一項、各自換行，空格略過', () => {
  const exam = (list) => buildNote(RT, { ...rtDefaults, exam: list }).split('Exam:\n')[1].split('\nDx:')[0];
  assert.strictEqual(exam(['2026/01/02 MRI\nfinding\n\n2025/12/01 compared', '', '*2026/01/05 Bone scan\nnegative']),
    '*2026/01/02 MRI finding 2025/12/01 compared\n*2026/01/05 Bone scan negative'); // 由舊到新（0.9.3）
  // 由新到舊、照貼上順序仍可在設定選；沒有日期的排最後
  const RTd = { ...RT, sections: RT.sections.map((s) => (s.id === 'exam' ? { ...s, sort: 'desc' } : s)) };
  assert.strictEqual(buildNote(RTd, { ...rtDefaults, exam: ['no date', '2026/01/02 A', '2026/01/05 B'] }).split('Exam:\n')[1].split('\nDx:')[0], '*2026/01/05 B\n*2026/01/02 A\n*no date');
  assert.strictEqual(exam(['no date', '2026/01/05 B', '115/01/02 A']), '*115/01/02 A\n*2026/01/05 B\n*no date');
  assert.strictEqual(exam(['', '']), '*');
});

test('0.5.x 存過的 RT 範本會升級，改過的部分保留', () => {
  const old = () => ({ name: 'RT initial note', sections: [
    { id: 'history', title: 'Brief History', auto: 'A {age} year-old case of {dx}' }, { id: 'exam', title: 'Exam', itemPrefix: '*' },
    { id: 'dx', title: 'Dx' }, { id: 'indication', title: 'Indication' }, { id: 'plan', title: 'Plan' }] });
  const up = Defaults.mergeConfig({ version: 3, template: old() }).template;
  assert.match(up.sections[0].auto, /\{sex\}/);
  assert.strictEqual(up.sections[1].multi, 2);
  assert.strictEqual(up.sections[3].attachTo, 'plan');
  assert.strictEqual(up.fields.sex.map.m, 'male');
  const mine = old();
  mine.sections[0].auto = 'my {dx}';
  assert.strictEqual(Defaults.mergeConfig({ version: 3, template: mine }).template.sections[0].auto, 'my {dx}');
  assert.deepStrictEqual(Defaults.mergeConfig(JSON.parse(JSON.stringify(Defaults.mergeConfig(null)))), Defaults.mergeConfig(null));
});

test('內文中的完整姓名（0.8.1）', () => {
  const masked = [
    '已通知王大明醫師，並與家屬討論。', '經林小華 醫師會診後建議手術', '陳志強主任同意此治療計畫', '由謝淑芬社工師協助',
    '病人陳大文先生今日回診', '其女兒王小美陪同', '配偶：李美華', '緊急聯絡人 張大同', '歐陽志明醫師', '曾國華教授建議',
    '判讀醫師 蔡宗翰', '會診 鄭家豪 醫師', '與病人黃志成及其太太討論', '病人：王 大 明',
    'Reported by: Wang Ta-Ming', 'Radiologist: Chen, Chih-Hung', 'Signed by Lin Mei-Hua, MD', 'Pathologist: 陳怡君',
  ];
  for (const t of masked) assert.doesNotMatch(run(t), /王大明|林小華|陳志強|謝淑芬|陳大文|王小美|李美華|張大同|歐陽志明|曾國華|蔡宗翰|鄭家豪|黃志成|王 大 明|Wang|Chen|Lin Mei|陳怡君/, t);
  const kept = [
    '主治醫師建議追蹤', '高級護理師衛教', '放射科主任會議', '值班醫師評估', '林口長庚', '高雄榮總', '黃疸指數上升',
    '母親曾中風。', '父親曾罹患肺癌', '曾擔任主任', '母親高血壓。', '家屬同意治療', '太太陪同', '女兒安排住院',
    '兒子連日照顧', '照會 營養師', '會診 心臟科', 'Radiologist: The lesion', 'Reviewed by the team', '家屬：無',
  ];
  for (const t of kept) assert.strictEqual(run(t), t);
});

test('姓名字間有空格也一併遮蔽', () => {
  assert.strictEqual(run('【1234567  陳建國】\n病人陳 建 國今日回診，建國表示'), '【[病歷號]  [姓名]】\n病人[姓名]今日回診，[姓名]表示');
  assert.strictEqual(run('病人：王 大 明\n王大明今天回診'), '病人：[姓名]\n[姓名]今天回診');
});

test('0.8.0 設定升級：補上姓名規則、不再沿用 VS', () => {
  const v8 = JSON.parse(JSON.stringify(Defaults.mergeConfig(null)));
  v8.version = 8;
  v8.rules = v8.rules.filter((r) => !r.id.startsWith('name-') || ['name-labeled', 'name-honorific', 'name-staff', 'name-english-title'].includes(r.id));
  v8.rules[0].enabled = false; // 使用者自己的修改要保留
  v8.settings.roster = { vs: '王大明', by: 'B084' };
  const c = Defaults.mergeConfig(v8);
  for (const id of ['name-full-title', 'name-after-title', 'name-relation', 'name-spaced', 'name-english-label']) assert.ok(c.rules.some((r) => r.id === id), id);
  assert.strictEqual(c.rules[0].enabled, false);
  assert.deepStrictEqual(c.settings.roster, { by: 'B084' });
});

test('0.8.3 的 RT 範本升級成新版版面（Brief History 自動、Initial presentation 最上、PE 最下）', () => {
  const old = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, 'fixtures/template_v10.json'), 'utf8'));
  const up = Defaults.mergeConfig({ version: 10, template: old }).template;
  assert.deepStrictEqual(up, Defaults.defaultConfig().template);
  // 改過 Brief History 文句的人保留自己的
  const mine = JSON.parse(JSON.stringify(old));
  mine.sections[0].auto = 'My own {dx}';
  const up2 = Defaults.mergeConfig({ version: 10, template: mine }).template;
  assert.strictEqual(up2.sections[0].auto, 'My own {dx}');
  assert.strictEqual(up2.sections[0].attachTo, '');
  // 輸出順序不變
  assert.deepStrictEqual(up.sections.map((s) => s.id), ['history', 'presentation', 'pe', 'exam', 'dx', 'indication', 'plan']);
});

test('Dx 部位選單：預設清單可解析，常見癌別帶入後能對到適應症代碼', () => {
  const groups = Defaults.parseDxSites(Defaults.DEFAULT_DX_SITES);
  assert.deepStrictEqual(groups.map((g) => g.group), ['H&N', 'Breast', 'Thorax', 'UGI', 'LGI', 'GU', 'Gyn', 'CNS', 'Heme', 'Skin/Sarcoma', 'Metastasis']);
  const dx = (label) => groups.flatMap((g) => g.items).find((x) => x.label === label).dx;
  assert.strictEqual(dx('Prostate'), 'prostate adenocarcinoma');
  const RtCodes = require('../src/shared/codes.js');
  const codes = (label) => RtCodes.suggest(dx(label), RtCodes.DEFAULT_CODES).items.map((x) => x.code.code);
  for (const [label, code] of [['Nasopharynx', 'npc'], ['Oral cavity', 'ocdef'], ['Oropharynx', 'opc'], ['Hypopharynx', 'hpc'], ['Larynx', 'lar'],
    ['Salivary gland', 'sal'], ['Breast', 'br40'], ['DCIS', 'br40'], ['NSCLC', 'nsclcdef'], ['SCLC', 'sclc'], ['Esophagus', 'eso'], ['Liver', 'hcc'],
    ['Pancreas', 'panc'], ['Rectum', 'rec'], ['Anus', 'anal'], ['Prostate', 'prodef'], ['Bladder', 'bla'], ['Testis', 'sem'], ['Cervix', 'ccdef'],
    ['Endometrium', 'end'], ['Vulva', 'vul'], ['Glioblastoma', 'gbm'], ['Low-grade glioma', 'lgg'], ['Follicular lymphoma', 'fl'], ['Myeloma', 'mm'],
    ['Plasmacytoma', 'mm'], ['Soft tissue sarcoma', 'sar'], ['Brain', 'bmsrs'], ['Spinal cord compression', 'mscc']]) {
    assert.ok(codes(label).includes(code), label + ' → ' + code + '，實際：' + codes(label).join(','));
  }
  assert.ok(!codes('Low-grade glioma').includes('gbm'));
});

test('0.8.5 的 RT 範本升級：Exam 移到獨立分頁、Plan 固定 3 行；自訂過分頁的不動', () => {
  const cur = Defaults.defaultConfig();
  const old = JSON.parse(JSON.stringify(cur));
  old.version = 12;
  for (const s of old.template.sections) { delete s.tab; if (s.id === 'plan') delete s.rows; }
  assert.deepStrictEqual(Defaults.mergeConfig(old).template, cur.template);
  const mine = JSON.parse(JSON.stringify(old));
  mine.template.sections.find((s) => s.id === 'pe').tab = '其他';
  const up = Defaults.mergeConfig(mine).template.sections;
  assert.strictEqual(up.find((s) => s.id === 'exam').tab, '');
  assert.strictEqual(up.find((s) => s.id === 'pe').tab, '其他');
});

test('0.8.6 的性別欄位升級成勾選（男／女／其它）；改過標籤的不動', () => {
  const cur = Defaults.defaultConfig();
  const old = JSON.parse(JSON.stringify(cur));
  old.version = 13;
  old.template.fields.sex = { label: '性別 m/f', map: { m: 'male', f: 'female' }, optional: true };
  assert.deepStrictEqual(Defaults.mergeConfig(old).template, cur.template);
  const mine = JSON.parse(JSON.stringify(old));
  mine.template.fields.sex.label = 'Sex';
  const up = Defaults.mergeConfig(mine).template.fields.sex;
  assert.strictEqual(up.label, 'Sex');
  assert.strictEqual(up.choices, undefined);
});

test('regimen 的序列 boost 可選擇不帶入（SIB 不拆）', () => {
  const RtCodes = require('../src/shared/codes.js');
  const plans = (code) => RtCodes.regimens(RtCodes.DEFAULT_CODES.find((c) => c.code === code).plan);
  assert.deepStrictEqual(RtCodes.splitBoost(plans('br40')[0]), { base: '40Gy in 15fx to whole breast', boost: 'boost 10Gy in 5fx to tumor bed' });
  assert.deepStrictEqual(RtCodes.splitBoost(plans('br50')[0]), { base: '50Gy in 25fx to whole breast', boost: 'boost 10Gy in 5fx to tumor bed' });
  assert.strictEqual(RtCodes.splitBoost(plans('br40')[1]), null);
  assert.strictEqual(RtCodes.splitBoost(plans('br40')[2]), null); // simultaneous integrated boost
  // 目前只有乳癌用「+ boost」寫法
  const withBoost = RtCodes.DEFAULT_CODES.filter((c) => RtCodes.regimens(c.plan).some((r) => RtCodes.splitBoost(r))).map((c) => c.code);
  assert.deepStrictEqual(withBoost, ['br40', 'br50']);
});

test('0.9.25：簽核欄、職級縮寫、姓名接性別年齡、床號與單號（人名皆虛構）', () => {
  const cases = {
    '報告者：林志明': '林志明', '審核者：張偉傑 2026/01/02': '張偉傑', '確認者 王大同': '王大同', '打字：蔡佳蓉': '蔡佳蓉',
    'Typist: Chen Mei-Ling': 'Chen', '主治 洪志明': '洪志明', 'VS 蘇怡君': '蘇怡君', 'R1 莊子謙': '莊子謙',
    '王小明(男) 65歲': '王小明', '林美惠（女，58歲）': '林美惠', '床號：12A-03': '12A-03', 'Accession No: 2026120001': '2026120001',
  };
  for (const [text, secret] of Object.entries(cases)) assert.ok(!run(text).includes(secret), text);
  // 不該遮的：判讀結果、R1 切除、一般病史
  assert.strictEqual(run('判讀：正常'), '判讀：正常');
  assert.strictEqual(run('R1 resection with positive margin'), 'R1 resection with positive margin');
  assert.strictEqual(run('高血壓 10 年，糖尿病'), '高血壓 10 年，糖尿病');
  // 擴散：簽核欄找到的姓名，內文其他地方也遮
  assert.ok(!run('報告者：林志明\n已由林志明確認').includes('林志明'));
});

test('0.9.39：病理表頭「收件日：日期」後面的醫師姓名（中文、英文、縮寫；人名皆虛構）', () => {
  const head = '王小明　病理科　　收件日：2026/10/23　林志明　張偉傑　Yi-Ren Huang';
  const out = run(head);
  for (const s of ['林志明', '張偉傑', 'Yi-Ren', 'Huang']) assert.ok(!out.includes(s), s);
  assert.ok(out.includes('收件日：2026/10/23'), '日期不遮');
  // 英文縮寫、拆成兩個字、被截斷的英文名
  for (const line of ['收件日：2026/11/02  CYH  LWC  Mei-Ling C', '收件日：2026/11/02 Wu Hsin', '收件日：2026/11/02 Yi-Ren H']) {
    assert.ok(!/[A-Za-z]/.test(run(line).replace(/\[[^\]]*\]/g, '')), line);
  }
  // 中文全名擴散到內文；縮寫不擴散（以免遮到內文縮寫）
  assert.ok(!run(head + '\n已由林志明確認').includes('林志明'));
  assert.ok(run('收件日：2026/11/02 PSA\nPSA 12.3').includes('PSA 12.3'));
  // 不是收件日那一行的照常
  assert.strictEqual(run('Prostate, right, transrectal biopsy, adenocarcinoma, Gleason score 5+5=10'), 'Prostate, right, transrectal biopsy, adenocarcinoma, Gleason score 5+5=10');
});
