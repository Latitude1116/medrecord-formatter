/* TNM 分期勾選（虛構 Dx，無真實病人資料） */
const test = require('node:test');
const assert = require('node:assert');
const Staging = require('../src/shared/staging.js');
const Defaults = require('../src/shared/defaults.js');

const sites = Staging.DEFAULT_SITES;
const site = (id) => sites.find((s) => s.id === id);
const stage = (id, sel) => Staging.computeStage(site(id), sel).stage;

test('guess site from Dx', () => {
  const g = (dx) => (Staging.guessSite(dx, sites) || {}).id;
  assert.strictEqual(g('Prostate adenocarcinoma'), 'prostate');
  assert.strictEqual(g('Left breast IDC'), 'breast');
  assert.strictEqual(g('NPC, WHO type III'), 'npc');
  assert.strictEqual(g('Right tonsil SCC, p16+'), 'opc-hpv');
  assert.strictEqual(g('p16-positive base of tongue SCC'), 'opc-hpv');
  assert.strictEqual(g('base of tongue SCC, p16(-)'), 'opc');
  assert.strictEqual(g('Left tongue SCC'), 'oral');
  assert.strictEqual(g('Supraglottic SCC'), 'supraglottis');
  assert.strictEqual(g('Glottic SCC'), 'glottis');
  assert.strictEqual(g('Pyriform sinus SCC'), 'hypopharynx');
  assert.strictEqual(g('Lung adenocarcinoma'), 'lung');
  assert.strictEqual(g('Rectal adenocarcinoma'), undefined);
});

test('Gleason → Grade Group', () => {
  assert.deepStrictEqual(Staging.GLEASON.map(Staging.gradeGroup), [1, 2, 3, 4, 4, 4, 5, 5, 5]);
  assert.strictEqual(Staging.gradeGroup(''), null);
});

test('prostate stage needs PSA and Gleason (AJCC 8th)', () => {
  const p = (t, psa, gleason, n = 'N0', m = 'M0') => stage('prostate', { t, n, m, psa, gleason });
  assert.strictEqual(p('T1c', '6', '3+3'), 'I');
  assert.strictEqual(p('T2a', '12', '3+3'), 'IIA');
  assert.strictEqual(p('T2c', '6', '3+3'), 'IIA');
  assert.strictEqual(p('T2a', '15', '3+4'), 'IIB');
  assert.strictEqual(p('T1c', '15', '4+3'), 'IIC');
  assert.strictEqual(p('T1c', '15', '3+5'), 'IIC');
  assert.strictEqual(p('T2a', '22', '3+4'), 'IIIA');
  assert.strictEqual(p('T3b', '', '3+4'), 'IIIB');
  assert.strictEqual(p('T1c', '', '4+5'), 'IIIC');
  assert.strictEqual(p('T1c', '', '', 'N1'), 'IVA');
  assert.strictEqual(p('T1c', '', '', 'N0', 'M1b'), 'IVB');
  assert.deepStrictEqual(Staging.computeStage(site('prostate'), { t: 'T1c', n: 'N0', m: 'M0', psa: '', gleason: '3+4' }), { stage: null, need: ['PSA'] });
  assert.deepStrictEqual(Staging.computeStage(site('prostate'), { t: 'T1c', n: 'N0', m: 'M0', psa: '5', gleason: '' }).need, ['Gleason']);
});

test('breast anatomic stage (AJCC 8th)', () => {
  const b = (t, n, m = 'M0') => stage('breast', { t, n, m });
  assert.strictEqual(b('Tis', 'N0'), '0');
  assert.strictEqual(b('T1c', 'N0'), 'IA');
  assert.strictEqual(b('T1mi', 'N1mi'), 'IB');
  assert.strictEqual(b('T1b', 'N1'), 'IIA');
  assert.strictEqual(b('T2', 'N0'), 'IIA');
  assert.strictEqual(b('T2', 'N1mi'), 'IIB');
  assert.strictEqual(b('T3', 'N0'), 'IIB');
  assert.strictEqual(b('T3', 'N1'), 'IIIA');
  assert.strictEqual(b('T2', 'N2a'), 'IIIA');
  assert.strictEqual(b('T4d', 'N0'), 'IIIB');
  assert.strictEqual(b('T2', 'N3c'), 'IIIC');
  assert.strictEqual(b('T1a', 'N0', 'M1'), 'IV');
});

test('head and neck stages: NPC V9, HPV OPC V9, non-HPV 8th', () => {
  assert.strictEqual(stage('npc', { t: 'T2', n: 'N0', m: 'M0' }), 'IA');
  assert.strictEqual(stage('npc', { t: 'T1', n: 'N1', m: 'M0' }), 'IB');
  assert.strictEqual(stage('npc', { t: 'T2', n: 'N2', m: 'M0' }), 'II');
  assert.strictEqual(stage('npc', { t: 'T3', n: 'N1', m: 'M0' }), 'II');
  assert.strictEqual(stage('npc', { t: 'T4', n: 'N0', m: 'M0' }), 'III');
  assert.strictEqual(stage('npc', { t: 'T1', n: 'N3', m: 'M0' }), 'III');
  assert.strictEqual(stage('npc', { t: 'T1', n: 'N0', m: 'M1a' }), 'IVA');
  assert.strictEqual(stage('npc', { t: 'T1', n: 'N0', m: 'M1b' }), 'IVB');
  assert.strictEqual(stage('opc-hpv', { t: 'T2', n: 'N1', m: 'M0' }), 'I');
  assert.strictEqual(stage('opc-hpv', { t: 'T0', n: 'N1', m: 'M0' }), 'I');
  assert.strictEqual(stage('opc-hpv', { t: 'T3', n: 'N0', m: 'M0' }), 'II');
  assert.strictEqual(stage('opc-hpv', { t: 'T1', n: 'N2', m: 'M0' }), 'II');
  assert.strictEqual(stage('opc-hpv', { t: 'T3', n: 'N3', m: 'M0' }), 'III');
  assert.strictEqual(stage('opc-hpv', { t: 'T4', n: 'N0', m: 'M0' }), 'III');
  assert.strictEqual(stage('opc-hpv', { t: 'T1', n: 'N0', m: 'M1' }), 'IV');
  for (const id of ['oral', 'opc', 'hypopharynx', 'supraglottis', 'glottis', 'subglottis']) {
    const t1 = site(id).t.find((x) => x[0].startsWith('T1'))[0];
    assert.strictEqual(stage(id, { t: t1, n: 'N0', m: 'M0' }), 'I', id);
    assert.strictEqual(stage(id, { t: 'T2', n: 'N0', m: 'M0' }), 'II', id);
    assert.strictEqual(stage(id, { t: 'T3', n: 'N0', m: 'M0' }), 'III', id);
    assert.strictEqual(stage(id, { t: t1, n: 'N1', m: 'M0' }), 'III', id);
    assert.strictEqual(stage(id, { t: 'T4a', n: 'N1', m: 'M0' }), 'IVA', id);
    assert.strictEqual(stage(id, { t: 'T2', n: 'N2c', m: 'M0' }), 'IVA', id);
    assert.strictEqual(stage(id, { t: 'T2', n: 'N3b', m: 'M0' }), 'IVB', id);
    assert.strictEqual(stage(id, { t: 'T4b', n: 'N0', m: 'M0' }), 'IVB', id);
    assert.strictEqual(stage(id, { t: 'T2', n: 'N0', m: 'M1' }), 'IVC', id);
  }
});

test('lung stage grid (AJCC V9)', () => {
  const l = (t, n, m = 'M0') => stage('lung', { t, n, m });
  assert.strictEqual(l('T1a', 'N0'), 'IA1');
  assert.strictEqual(l('T1c', 'N0'), 'IA3');
  assert.strictEqual(l('T1b', 'N1'), 'IIA');
  assert.strictEqual(l('T1c', 'N2a'), 'IIB');
  assert.strictEqual(l('T1a', 'N2b'), 'IIIA');
  assert.strictEqual(l('T2a', 'N0'), 'IB');
  assert.strictEqual(l('T2b', 'N0'), 'IIA');
  assert.strictEqual(l('T2a', 'N2b'), 'IIIB');
  assert.strictEqual(l('T3', 'N2a'), 'IIIA');
  assert.strictEqual(l('T3', 'N3'), 'IIIC');
  assert.strictEqual(l('T4', 'N1'), 'IIIA');
  assert.strictEqual(l('T4', 'N3'), 'IIIC');
  assert.strictEqual(l('T2a', 'N1', 'M1b'), 'IVA');
  assert.strictEqual(l('T2a', 'N1', 'M1c1'), 'IVB');
});

test('read and write TNM in Dx', () => {
  assert.deepStrictEqual(Staging.readDx('Prostate adenocarcinoma, cT2aN0M0, iPSA 22, GS 3+4, high risk group'),
    { prefix: 'c', t: 'T2a', n: 'N0', m: 'M0', psa: '22', gleason: '3+4' });
  // 沒有分期 → 接在第一行後面，第二行以後不動
  assert.strictEqual(Staging.applyToDx('Left breast IDC\nER+, PR+, HER2-', { prefix: 'c', t: 'T2', n: 'N1', m: 'M0' }, 'IIB'),
    'Left breast IDC, cT2N1M0, stage IIB\nER+, PR+, HER2-');
  // 原有的換掉；沒改的 T 保留括號註記；stage 就地更新
  assert.strictEqual(Staging.applyToDx('NPC, cT3(sphenoid bone)N1(Rt II)M0 (AJCC 9th edition), stage II', { prefix: 'c', t: 'T3', n: 'N3', m: 'M0' }, 'III'),
    'NPC, cT3(sphenoid bone)N3M0 (AJCC 9th edition), stage III');
  // iPSA、Gleason 依原寫法就地改
  assert.strictEqual(Staging.applyToDx('Gleason score 3+3=6 adenocarcinoma, iPSA:12.3, cT1cNxMx, stage IIA, favorable', { prefix: 'c', t: 'T1c', n: 'N0', m: 'M0', psa: '12.3', gleason: '3+4' }, 'IIB'),
    'Gleason score 3+4=7 adenocarcinoma, iPSA:12.3, cT1cN0M0, stage IIB, favorable');
  assert.strictEqual(Staging.applyToDx('Prostate adenocarcinoma', { prefix: 'c', t: 'T1c', n: 'N0', m: 'M0', psa: '6.5', gleason: '3+3' }, 'I'),
    'Prostate adenocarcinoma, cT1cN0M0, iPSA 6.5, GS 3+3, stage I');
  // 算不出期別 → 舊的 stage 拿掉
  assert.strictEqual(Staging.applyToDx('Lung adenocarcinoma, cT2aN2M0, stage IIIA', { prefix: 'c', t: 'T2a', n: 'N2b', m: 'M0' }, null),
    'Lung adenocarcinoma, cT2aN2bM0');
});

test('staging table in settings: blank = built-in, bad JSON rejected', () => {
  assert.strictEqual(Defaults.defaultConfig().staging, '');
  assert.strictEqual(Defaults.mergeConfig({ version: 19 }).staging, '');
  assert.strictEqual(Staging.parseSites('').length, sites.length);
  assert.deepStrictEqual(Staging.parseSites(Staging.DEFAULT_JSON), sites);
  assert.throws(() => Staging.parseSites('{'));
  assert.throws(() => Staging.parseSites('[{"id":"x","name":"X","t":"bad","n":[],"m":[]}]'), /T 格式/);
  assert.strictEqual(Staging.sitesOf('{').length, sites.length);
});
