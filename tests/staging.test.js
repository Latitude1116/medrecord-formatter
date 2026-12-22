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
  assert.strictEqual(g('Rectal adenocarcinoma'), 'colorectal');
  assert.strictEqual(g('Something unknown'), undefined);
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
  const ap = (id, dx, sel) => { const st = site(id); return Staging.applyToDx(dx, st, sel, { ...Staging.computeStage(st, sel), risk: Staging.computeRisk(st, sel).risk }); };
  assert.deepStrictEqual(Staging.readDx('Prostate adenocarcinoma, cT2aN0M0, iPSA 22, GS 3+4, high risk group'),
    { prefix: 'c', t: 'T2a', n: 'N0', m: 'M0', psa: '22', gleason: '3+4' });
  // 沒有分期 → 接在第一行後面，第二行以後不動
  assert.strictEqual(ap('breast', 'Left breast IDC\nER+, PR+, HER2-', { prefix: 'c', t: 'T2', n: 'N1', m: 'M0' }),
    'Left breast IDC, cT2N1M0, stage IIB\nER+, PR+, HER2-');
  // 原有的換掉；沒改的 T 保留括號註記；stage 就地更新
  assert.strictEqual(ap('npc', 'NPC, cT3(sphenoid bone)N1(Rt II)M0 (AJCC 9th edition), stage II', { prefix: 'c', t: 'T3', n: 'N3', m: 'M0' }),
    'NPC, cT3(sphenoid bone)N3M0 (AJCC 9th edition), stage III');
  // iPSA、Gleason、risk 依原寫法就地改
  assert.strictEqual(ap('prostate', 'Gleason score 3+3=6 adenocarcinoma, iPSA:12.3, cT1cNxMx, stage IIA, intermediate risk group',
    { prefix: 'c', t: 'T1c', n: 'N0', m: 'M0', psa: '12.3', gleason: '3+4', coresPos: '2', coresTotal: '12' }),
  'Gleason score 3+4=7 adenocarcinoma, iPSA:12.3, cT1cN0M0, stage IIB, unfavorable intermediate risk group');
  assert.strictEqual(ap('prostate', 'Prostate adenocarcinoma', { prefix: 'c', t: 'T1c', n: 'N0', m: 'M0', psa: '6.5', gleason: '3+3' }),
    'Prostate adenocarcinoma, cT1cN0M0, iPSA 6.5, GS 3+3, stage I, low risk group');
  // 算不出期別 → 舊的 stage 拿掉
  assert.strictEqual(ap('lung', 'Lung adenocarcinoma, cT2aN2M0, stage IIIA', { prefix: 'c', t: 'T2a', n: 'N2b', m: 'M0', psa: '' }),
    'Lung adenocarcinoma, cT2aN2bM0, stage IIIB');
  // 不同前綴（原本 cTNM，這次 ypTNM）→ 另外接一段，原本的不動
  assert.strictEqual(ap('breast', 'Breast IDC, cT2N2bM0, stage IIIA', { prefix: 'yp', t: 'T1c', n: 'N0', m: 'M0' }),
    'Breast IDC, cT2N2bM0, stage IIIA, ypT1cN0M0, stage IA');
  // 換到別的癌別 → PSA、GS 不寫且刪掉殘留
  assert.strictEqual(ap('breast', 'Breast IDC, cT2N0M0, iPSA 8, GS 3+4, stage IIB', { prefix: 'c', t: 'T2', n: 'N0', m: 'M0', psa: '', gleason: '' }),
    'Breast IDC, cT2N0M0, stage IIA');
  assert.strictEqual(Staging.stripStaging('Prostate adenocarcinoma, cT2aN0M0, iPSA 22, GS 3+4, stage IIIA, high risk group, s/p TURP'), 'Prostate adenocarcinoma, s/p TURP');
});

test('NCCN prostate risk groups (V2.2026)', () => {
  const r = (t, psa, gleason, cores, n = 'N0', m = 'M0') => {
    const [coresPos, coresTotal] = cores ? cores.split('/') : ['', ''];
    return Staging.computeRisk(site('prostate'), { t, n, m, psa, gleason, coresPos, coresTotal });
  };
  assert.strictEqual(r('T1c', '6', '3+3').risk, 'low');
  assert.strictEqual(r('T2a', '12', '3+3', '3/12').risk, 'favorable intermediate');
  assert.strictEqual(r('T1c', '6', '3+4', '6/12').risk, 'unfavorable intermediate');
  assert.strictEqual(r('T1c', '6', '4+3').risk, 'unfavorable intermediate');
  assert.strictEqual(r('T2b', '12', '3+3').risk, 'unfavorable intermediate');
  assert.deepStrictEqual(r('T1c', '6', '3+4'), { risk: 'intermediate', need: ['陽性針數／總針數'] });
  assert.strictEqual(r('T3a', '6', '3+3').risk, 'high');
  assert.strictEqual(r('T1c', '25', '3+3').risk, 'high');
  assert.strictEqual(r('T1c', '30', '4+4').risk, 'high'); // 只有 GG4（PSA 30 未 >40）
  assert.strictEqual(r('T1c', '45', '4+4').risk, 'very high');
  assert.strictEqual(r('T3b', '', '4+5').risk, 'very high');
  assert.strictEqual(r('T1c', '45', '').risk, null);
  assert.strictEqual(r('T1c', '6', '3+3', '', 'N1').risk, null);
});

test('other sites: GI, GU, thorax, gyn, heme, CNS', () => {
  const st = (id, sel) => Staging.computeStage(site(id), sel).stage;
  const tnm = (t, n, m = 'M0', extra) => ({ t, n, m, ...(extra || {}) });
  assert.strictEqual(st('esoph-scc', tnm('T3', 'N1')), 'III');
  assert.strictEqual(st('esoph-scc', tnm('T2', 'N1')), 'II');
  assert.strictEqual(st('esoph-ac', tnm('T2', 'N0')), 'IIB');
  assert.strictEqual(st('esoph-ac', tnm('T1b', 'N2')), 'IVA');
  assert.strictEqual(st('colorectal', tnm('T3', 'N1b')), 'IIIB');
  assert.strictEqual(st('colorectal', tnm('T1', 'N2a')), 'IIIA');
  assert.strictEqual(st('colorectal', tnm('T4b', 'N0')), 'IIC');
  assert.strictEqual(st('colorectal', tnm('T3', 'N0', 'M1c')), 'IVC');
  assert.strictEqual(st('anus', tnm('T2', 'N1a')), 'IIB');
  assert.strictEqual(st('anus', tnm('T3', 'N1c')), 'IIIA');
  assert.strictEqual(st('pancreas', tnm('T2', 'N2')), 'III');
  assert.strictEqual(st('hcc', tnm('T1b', 'N0')), 'IB');
  assert.strictEqual(st('chol-ph', tnm('T2b', 'N1')), 'IIIC');
  assert.strictEqual(st('chol-d', tnm('T3', 'N1')), 'IIB');
  assert.strictEqual(st('bladder', tnm('T3a', 'N0')), 'IIIA');
  assert.strictEqual(st('bladder', tnm('T2b', 'N3')), 'IIIB');
  assert.strictEqual(st('kidney', tnm('T3a', 'N0')), 'III');
  assert.strictEqual(st('testis', tnm('T2', 'N0', 'M0', { s: 'S0' })), 'IB');
  assert.strictEqual(st('testis', tnm('T1', 'N2', 'M0', { s: 'S2' })), 'IIIB');
  assert.strictEqual(st('testis', tnm('T1', 'N0', 'M0', { s: 'S3' })), 'IS');
  assert.strictEqual(st('penis', tnm('T2', 'N0')), 'IIA');
  assert.strictEqual(st('thymus', tnm('T1b', 'N0')), 'I');
  assert.strictEqual(st('thymus', tnm('T2', 'N2', 'M1a')), 'IVB');
  assert.strictEqual(st('meso', tnm('T2', 'N1')), 'IIIA');
  assert.strictEqual(st('salivary', tnm('T2', 'N1')), 'IIIA');
  assert.strictEqual(st('salivary', tnm('T3', 'N1')), 'IIIB');
  assert.strictEqual(st('thyroid', tnm('T4a', 'N1b', 'M0', { age: '<55' })), 'I');
  assert.strictEqual(st('thyroid', tnm('T4a', 'N0', 'M0', { age: '≥55' })), 'III');
  assert.strictEqual(st('thyroid-mtc', tnm('T1a', 'N1b')), 'IVA');
  assert.strictEqual(st('melanoma', tnm('T3b', 'N0')), 'IIB');
  assert.strictEqual(st('sarcoma', tnm('T2', 'N1', 'M0', { g: 'G1' })), 'IV');
  assert.strictEqual(st('sarcoma-rp', tnm('T2', 'N1', 'M0', { g: 'G1' })), 'IIIB');
  assert.strictEqual(st('stomach', tnm('T2', 'N1')), 'IIA');
  assert.strictEqual(st('cervix', { s: 'IIIC1r' }), 'IIIC1r');
  assert.strictEqual(st('hodgkin', { s: 'II', b: 'A' }), 'IIA');
  assert.strictEqual(st('myeloma', { iss: 'ISS I', ca: 'standard', ldh: 'normal' }), 'I');
  assert.strictEqual(st('myeloma', { iss: 'ISS III', ca: 'standard', ldh: 'normal' }), 'II');
  assert.strictEqual(st('myeloma', { iss: 'ISS III', ca: 'high', ldh: 'normal' }), 'III');
  assert.deepStrictEqual(Staging.computeStage(site('hodgkin'), { s: 'II' }).need, ['B symptoms']);
  const g = (dx) => (Staging.guessSite(dx, sites) || {}).id;
  assert.strictEqual(g('Esophageal SCC, middle third'), 'esoph-scc');
  assert.strictEqual(g('Rectal adenocarcinoma, 5 cm from anal verge'), 'colorectal');
  assert.strictEqual(g('Anal canal SCC'), 'anus');
  assert.strictEqual(g('Small cell lung cancer'), 'sclc');
  assert.strictEqual(g('Breast IDC with bone metastases'), 'breast');
  assert.strictEqual(g('Bone metastasis'), 'none-meta');
  assert.strictEqual(g('Non-Hodgkin lymphoma'), 'nhl');
  assert.strictEqual(g('Classic Hodgkin lymphoma'), 'hodgkin');
  assert.strictEqual(g('Cervical SCC'), 'cervix');
  assert.strictEqual(g('Uterine leiomyosarcoma'), 'uterine-sarcoma');
  assert.strictEqual(g('Endometrial endometrioid adenocarcinoma'), 'endometrium-2023');
  assert.strictEqual(g('Endometrial carcinoma, FIGO 2009 stage IB'), 'endometrium-2023');
  assert.strictEqual(g('Glioblastoma, IDH-wildtype'), 'cns');
  // FIGO、Lugano、R-ISS、WHO grade 寫法
  const ap = (id, dx, sel) => Staging.applyToDx(dx, site(id), sel, Staging.computeStage(site(id), sel));
  assert.strictEqual(ap('cervix', 'Cervical SCC, FIGO stage IIB', { s: 'IIIC1r' }), 'Cervical SCC, FIGO stage IIIC1r');
  assert.strictEqual(ap('hodgkin', 'Hodgkin lymphoma', { s: 'IIE', b: 'B', bulky: 'bulky' }), 'Hodgkin lymphoma, Lugano stage IIEB, bulky');
  assert.strictEqual(ap('myeloma', 'Multiple myeloma', { iss: 'ISS III', ca: 'high', ldh: 'normal' }), 'Multiple myeloma, R-ISS III');
  assert.strictEqual(ap('cns', 'Glioblastoma, WHO grade 3', { s: '4' }), 'Glioblastoma, WHO grade 4');
  assert.strictEqual(ap('sclc', 'SCLC', { prefix: 'c', t: 'T2a', n: 'N2b', m: 'M0', extent: 'LS' }), 'SCLC, cT2aN2bM0, stage IIIB, limited stage');
  assert.strictEqual(ap('testis', 'Seminoma', { prefix: 'p', t: 'T1', n: 'N0', m: 'M0', s: 'S0' }), 'Seminoma, pT1N0M0S0, stage IA');
  assert.deepStrictEqual(Staging.readDx('Hodgkin lymphoma, Lugano stage IIEB, bulky', site('hodgkin')),
    { prefix: '', t: '', n: '', m: '', psa: '', gleason: '', s: 'IIE', b: 'B', bulky: 'bulky' });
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

test('clinical vs pathological definitions differ (forPrefix)', () => {
  const codes = (id, pre, k) => Staging.colsOf(site(id), pre).find((c) => c.key === k).opts.map((o) => o[0]);
  // 攝護腺：沒有 pT1，pT2 不細分
  assert.deepStrictEqual(codes('prostate', 'p', 't'), ['T2', 'T3a', 'T3b', 'T4']);
  assert.ok(codes('prostate', 'c', 't').includes('T1c'));
  // 乳癌：pN 依顆數
  assert.ok(codes('breast', 'p', 'n').includes('N1a') && !codes('breast', 'p', 'n').includes('N1'));
  assert.ok(codes('breast', 'yp', 'n').includes('N2a'));
  assert.ok(codes('breast', 'c', 'n').includes('N1'));
  // 頭頸：pN2a 含 ≤3 cm ENE(+)
  assert.match(Staging.colsOf(site('oral'), 'p').find((c) => c.key === 'n').opts.find((o) => o[0] === 'N2a')[1], /ENE\(\+\)/);
  // rc 仍是臨床
  assert.deepStrictEqual(codes('prostate', 'rc', 't'), codes('prostate', 'c', 't'));
});

test('prostate pathological stage and no NCCN risk for p', () => {
  const sel = (o) => ({ prefix: 'p', n: 'N0', m: 'M0', ...o });
  assert.strictEqual(stage('prostate', sel({ t: 'T2', psa: '6', gleason: '3+3' })), 'I');
  assert.strictEqual(stage('prostate', sel({ t: 'T2', psa: '12', gleason: '3+3' })), 'IIA');
  assert.strictEqual(stage('prostate', sel({ t: 'T2', psa: '6', gleason: '3+4' })), 'IIB');
  assert.strictEqual(stage('prostate', sel({ t: 'T3a', psa: '6', gleason: '4+3' })), 'IIIB');
  assert.strictEqual(stage('prostate', sel({ t: 'T3b', psa: '6', gleason: '4+5' })), 'IIIC');
  assert.strictEqual(Staging.computeRisk(site('prostate'), sel({ t: 'T2', psa: '6', gleason: '3+3' })).risk, null);
  assert.strictEqual(Staging.computeRisk(site('prostate'), { prefix: 'c', t: 'T1c', n: 'N0', m: 'M0', psa: '6', gleason: '3+3' }).risk, 'low');
  // 原本有 cTNM：pTNM 另接一段，臨床的 risk 不動，iPSA 一樣就不重複
  const dx = 'Prostate adenocarcinoma, cT2aN0M0, iPSA 6, GS 3+4, stage IIB, favorable intermediate risk group';
  const s = sel({ t: 'T3a', psa: '6', gleason: '4+3' });
  const out = Staging.applyToDx(dx, site('prostate'), s, Staging.computeStage(site('prostate'), s));
  assert.strictEqual(out, dx + ', pT3aN0M0, GS 4+3, stage IIIB');
});

test('breast pathological N anatomic stage', () => {
  const b = (t, n, prefix = 'p') => stage('breast', { prefix, t, n, m: 'M0' });
  assert.strictEqual(b('T1c', 'N1a'), 'IIA');
  assert.strictEqual(b('T1c', 'N1mi'), 'IB');
  assert.strictEqual(b('T2', 'N1mi'), 'IIB');
  assert.strictEqual(b('T3', 'N1mi'), 'IIIA');
  assert.strictEqual(b('T2', 'N1c'), 'IIB');
  assert.strictEqual(b('T1b', 'N2a'), 'IIIA');
  assert.strictEqual(b('T2', 'N3b'), 'IIIC');
  assert.strictEqual(b('T0', 'N0', 'yp'), null); // pCR：不給 anatomic stage
});

test('HPV OPC V9 pathological stage differs from clinical', () => {
  const o = (prefix, t, n) => stage('opc-hpv', { prefix, t, n, m: 'M0' });
  assert.strictEqual(o('c', 'T2', 'N3'), 'III');
  assert.strictEqual(o('p', 'T2', 'N3'), 'II');
  assert.strictEqual(o('p', 'T3', 'N3'), 'III');
  assert.strictEqual(o('p', 'T2', 'N1b'), 'I');
  assert.strictEqual(o('p', 'T4', 'N0'), 'III');
});

test('melanoma pathological stage III subgroups', () => {
  const m = (t, n) => stage('melanoma', { prefix: 'p', t, n, m: 'M0' });
  assert.strictEqual(m('T1a', 'N1a'), 'IIIA');
  assert.strictEqual(m('T2a', 'N2b'), 'IIIB');
  assert.strictEqual(m('T3a', 'N2a'), 'IIIB');
  assert.strictEqual(m('T3a', 'N2c'), 'IIIC');
  assert.strictEqual(m('T4a', 'N1a'), 'IIIC');
  assert.strictEqual(m('T4b', 'N2c'), 'IIIC');
  assert.strictEqual(m('T4b', 'N3a'), 'IIID');
  assert.strictEqual(m('T0', 'N1b'), 'IIIB');
  assert.strictEqual(m('T0', 'N2c'), 'IIIC');
  assert.strictEqual(stage('melanoma', { prefix: 'c', t: 'T1a', n: 'N1a', m: 'M0' }), 'III');
});

test('esophagus pathological (grade / location) and ypTNM', () => {
  const sq = (t, n, g, loc) => stage('esoph-scc', { prefix: 'p', t, n, m: 'M0', g, loc });
  assert.strictEqual(sq('T1a', 'N0', 'G1', 'Upper'), 'IA');
  assert.strictEqual(sq('T1a', 'N0', 'G2', 'Upper'), 'IB');
  assert.strictEqual(sq('T2', 'N0', 'G1', 'Middle'), 'IB');
  assert.strictEqual(sq('T2', 'N0', 'G3', 'Middle'), 'IIA');
  assert.strictEqual(sq('T3', 'N0', 'G3', 'Lower'), 'IIA');
  assert.strictEqual(sq('T3', 'N0', 'G1', 'Upper'), 'IIA');
  assert.strictEqual(sq('T3', 'N0', 'G2', 'Middle'), 'IIB');
  assert.strictEqual(sq('T3', 'N0', 'G1', 'X'), 'IIB');
  assert.strictEqual(sq('T3', 'N0', 'GX', 'Lower'), null);
  assert.strictEqual(sq('T1b', 'N1', 'G2', 'Lower'), 'IIB');
  assert.strictEqual(sq('T4a', 'N1', 'G2', 'Lower'), 'IIIB');
  assert.strictEqual(sq('T4a', 'N2', 'G2', 'Lower'), 'IVA');
  const ac = (t, n, g) => stage('esoph-ac', { prefix: 'p', t, n, m: 'M0', g });
  assert.strictEqual(ac('T1a', 'N0', 'GX'), 'IA');
  assert.strictEqual(ac('T1b', 'N0', 'G3'), 'IC');
  assert.strictEqual(ac('T2', 'N0', 'G2'), 'IC');
  assert.strictEqual(ac('T2', 'N0', 'GX'), 'IIA');
  assert.strictEqual(ac('T3', 'N0', 'G1'), 'IIB');
  const yp = (id, t, n) => stage(id, { prefix: 'yp', t, n, m: 'M0' });
  assert.strictEqual(yp('esoph-ac', 'T0', 'N0'), 'I');
  assert.strictEqual(yp('esoph-scc', 'T3', 'N0'), 'II');
  assert.strictEqual(yp('esoph-scc', 'T0', 'N1'), 'IIIA');
  assert.strictEqual(yp('esoph-scc', 'T0', 'N2'), 'IIIB');
  assert.strictEqual(yp('esoph-scc', 'T4a', 'N0'), 'IIIB');
  assert.strictEqual(yp('esoph-scc', 'T4a', 'N1'), 'IVA');
  // 臨床表不變
  assert.strictEqual(stage('esoph-scc', { prefix: 'c', t: 'T3', n: 'N0', m: 'M0' }), 'II');
  assert.strictEqual(stage('esoph-ac', { prefix: 'c', t: 'T1b', n: 'N1', m: 'M0' }), 'IIA');
});

test('stomach clinical / pathological / ypTNM', () => {
  const g = (prefix, t, n) => stage('stomach', { prefix, t, n, m: 'M0' });
  assert.strictEqual(g('c', 'T2', 'N1'), 'IIA');
  assert.strictEqual(g('c', 'T3', 'N0'), 'IIB');
  assert.strictEqual(g('c', 'T4a', 'N2'), 'III');
  assert.strictEqual(g('p', 'T2', 'N1'), 'IIA');
  assert.strictEqual(g('p', 'T1b', 'N3a'), 'IIB');
  assert.strictEqual(g('p', 'T4a', 'N2'), 'IIIA');
  assert.strictEqual(g('p', 'T4b', 'N0'), 'IIIA');
  assert.strictEqual(g('p', 'T2', 'N3b'), 'IIIB');
  assert.strictEqual(g('p', 'T4b', 'N3a'), 'IIIC');
  assert.strictEqual(g('yp', 'T1b', 'N1'), 'I');
  assert.strictEqual(g('yp', 'T1a', 'N3b'), 'II');
  assert.strictEqual(g('yp', 'T4a', 'N0'), 'II');
  assert.strictEqual(g('yp', 'T2', 'N3a'), 'III');
  assert.strictEqual(g('yp', 'T4b', 'N0'), 'III');
});

test('penis / mesothelioma pathological definitions', () => {
  const n = Staging.colsOf(site('penis'), 'p').find((c) => c.key === 'n').opts;
  assert.match(n.find((o) => o[0] === 'N1')[1], /≤2 unilateral/);
  assert.strictEqual(stage('penis', { prefix: 'p', t: 'T2', n: 'N2', m: 'M0' }), 'IIIB');
  const t = Staging.colsOf(site('meso'), 'p').find((c) => c.key === 't').opts;
  assert.doesNotMatch(t.find((o) => o[0] === 'T1')[1], /Psum/);
  assert.strictEqual(stage('meso', { prefix: 'p', t: 'T2', n: 'N1', m: 'M0' }), 'IIIA');
});

test('breast prognostic stage (AJCC 8th revised; examples from the AJCC breast slides)', () => {
  const pg = (o) => Staging.computePrognostic(site('breast'), { m: 'M0', ...o });
  // 例 1：G2, ER+, PR-, HER2-；cT2N0 → IIA；pT2N0 → IIA；Oncotype RS 9 → IA
  const ex1 = { g: 'G2', er: '+', pr: '-', her2: '-' };
  assert.deepStrictEqual(pg({ prefix: 'c', t: 'T2', n: 'N0', ...ex1 }), { stage: 'IIA', label: 'clinical prognostic stage', need: [] });
  assert.strictEqual(pg({ prefix: 'p', t: 'T2', n: 'N0', ...ex1 }).stage, 'IIA');
  assert.strictEqual(pg({ prefix: 'p', t: 'T2', n: 'N0', rs: '<11', ...ex1 }).stage, 'IA');
  // 例 2：G1, ER+, PR+, HER2+；cT3N1 → IIA；pT3N1a → IB
  const ex2 = { g: 'G1', er: '+', pr: '+', her2: '+' };
  assert.strictEqual(pg({ prefix: 'c', t: 'T3', n: 'N1', ...ex2 }).stage, 'IIA');
  assert.strictEqual(pg({ prefix: 'p', t: 'T3', n: 'N1a', ...ex2 }).stage, 'IB');
  // 例 3：G3 triple negative；cT1cN0 → IB；pT1cN1a → IIA
  const ex3 = { g: 'G3', er: '-', pr: '-', her2: '-' };
  assert.strictEqual(pg({ prefix: 'c', t: 'T1c', n: 'N0', ...ex3 }).stage, 'IB');
  assert.strictEqual(pg({ prefix: 'p', t: 'T1c', n: 'N1a', ...ex3 }).stage, 'IIA');
  // 例 4：G1, ER+, PR+, HER2+；cT1cN0 → IA；pT1cN1a → IA
  assert.strictEqual(pg({ prefix: 'c', t: 'T1c', n: 'N0', ...ex2 }).stage, 'IA');
  assert.strictEqual(pg({ prefix: 'p', t: 'T1c', n: 'N1a', ...ex2 }).stage, 'IA');
  // 表上逐格核對過的幾格（與 PDQ 原文一致）
  assert.strictEqual(pg({ prefix: 'c', t: 'T2', n: 'N1', g: 'G1', her2: '+', er: '-', pr: '+' }).stage, 'IIA');
  assert.strictEqual(pg({ prefix: 'c', t: 'T3', n: 'N2', g: 'G3', her2: '-', er: '+', pr: '+' }).stage, 'IIIA');
  assert.strictEqual(pg({ prefix: 'p', t: 'T1b', n: 'N0', g: 'G3', her2: '-', er: '+', pr: '+' }).stage, 'IA');
  // N1mi：T1 併入 N0 組，T2 併入 N1 組
  assert.strictEqual(pg({ prefix: 'c', t: 'T2', n: 'N1mi', ...ex1 }).stage, pg({ prefix: 'c', t: 'T2', n: 'N1', ...ex1 }).stage);
  assert.strictEqual(pg({ prefix: 'p', t: 'T1a', n: 'N1mi', ...ex3 }).stage, pg({ prefix: 'p', t: 'T1a', n: 'N0', ...ex3 }).stage);
  // 缺資料、M1、Tis、yp
  assert.deepStrictEqual(pg({ prefix: 'c', t: 'T2', n: 'N0', g: 'G2' }).need, ['HER2', 'ER', 'PR']);
  assert.strictEqual(pg({ prefix: 'c', t: 'T2', n: 'N0', m: 'M1' }).stage, 'IV');
  assert.strictEqual(pg({ prefix: 'p', t: 'Tis', n: 'N0' }).stage, '0');
  assert.strictEqual(pg({ prefix: 'yp', t: 'T2', n: 'N1a', ...ex1 }).stage, null);
  assert.strictEqual(pg({ prefix: 'yp', t: 'T2', n: 'N1a', ...ex1 }).label, '');
});

test('breast markers: read from Dx in any wording, write without duplicates', () => {
  const b = site('breast');
  const r = Staging.readDx('Left breast IDC, grade 2, ER (+) 90%, PgR: negative, HER2 IHC 2+, FISH not amplified', b);
  assert.deepStrictEqual([r.g, r.er, r.pr, r.her2], ['G2', '+', '-', '-']);
  assert.deepStrictEqual((({ er, pr, her2 }) => [er, pr, her2])(Staging.readDx('breast IDC, ER 0%, PR 5%, HER2 3+', b)), ['-', '+', '+']);
  assert.strictEqual(Staging.readDx('DCIS, nuclear grade 3', b).g, undefined);
  const apply = (dx, sel) => { const res = Staging.computeStage(b, sel); const g = Staging.computePrognostic(b, sel);
    return Staging.applyToDx(dx, b, sel, { ...res, prog: g.stage, progLabel: g.label }); };
  const sel = { prefix: 'c', t: 'T2', n: 'N0', m: 'M0', g: 'G2', er: '+', pr: '-', her2: '-' };
  assert.strictEqual(apply('Left breast IDC', sel), 'Left breast IDC, cT2N0M0, grade 2, ER+, PR-, HER2-, stage IIA, clinical prognostic stage IIA');
  // 原本就有（不同寫法）且一致：不重複、不改寫
  assert.strictEqual(apply('Left breast IDC, ER(+), PR(-), HER2 (-)', sel), 'Left breast IDC, ER(+), PR(-), HER2 (-), cT2N0M0, grade 2, stage IIA, clinical prognostic stage IIA');
  // 病理另接一段，臨床預後分期保留
  const c = apply('Left breast IDC', sel);
  const p = apply(c, { ...sel, prefix: 'p', n: 'N1a' });
  assert.strictEqual(p, c + ', pT2N1aM0, stage IIB, pathological prognostic stage IIB');
  // anatomic 的 stage 不會誤抓 prognostic stage
  assert.strictEqual(apply(p, { ...sel, prefix: 'c', t: 'T3' }), 'Left breast IDC, cT3N0M0, grade 2, ER+, PR-, HER2-, stage IIB, clinical prognostic stage IIB, pT2N1aM0, stage IIB, pathological prognostic stage IIB');
});

test('addLabs：只補 Dx 沒寫的 iPSA／GS，接在第一行行尾；已有任何寫法就不動', () => {
  assert.strictEqual(Staging.addLabs('prostate adenocarcinoma, cT2cN0M0', { psa: '23.5', gleason: '4+3' }), 'prostate adenocarcinoma, cT2cN0M0, iPSA 23.5, GS 4+3');
  assert.strictEqual(Staging.addLabs('prostate adenocarcinoma, PSA 12', { psa: '23.5', gleason: '4+3' }), 'prostate adenocarcinoma, PSA 12, GS 4+3');
  // 分期視窗已寫了 iPSA（後面還有 risk group）：不可再補一次到行尾
  const done = 'prostate adenocarcinoma, cT3aN0M0, iPSA 13.03, GS 4+4, stage IIIB, high risk group';
  assert.strictEqual(Staging.addLabs(done, { psa: '13.03', gleason: '4+4' }), done);
  assert.strictEqual(Staging.addLabs('prostate adenocarcinoma, initial PSA 8', { psa: '13.03' }), 'prostate adenocarcinoma, initial PSA 8');
  assert.strictEqual(Staging.addLabs('prostate adenocarcinoma, Gleason score 4+4=8', { gleason: '4+3' }), 'prostate adenocarcinoma, Gleason score 4+4=8');
  assert.strictEqual(Staging.addLabs('prostate adenocarcinoma, grade group 3', { gleason: '4+3' }), 'prostate adenocarcinoma, grade group 3');
  assert.strictEqual(Staging.addLabs('prostate adenocarcinoma\ns/p TURP', { psa: '8' }), 'prostate adenocarcinoma, iPSA 8\ns/p TURP');
  assert.strictEqual(Staging.addLabs('prostate adenocarcinoma', {}), 'prostate adenocarcinoma');
});

test('applyToDx：Dx 已有 iPSA／GS（沒有 TNM）時，TNM 插在前面，期別與風險接在 GS 後', () => {
  const p = site('prostate');
  const sel = { prefix: 'c', t: 'T2c', n: 'N0', m: 'M0', psa: '23.5', gleason: '5+5' };
  const res = { stage: Staging.computeStage(p, sel).stage, risk: Staging.computeRisk(p, sel).risk };
  assert.strictEqual(Staging.applyToDx('Prostate adenocarcinoma, iPSA 23.5, GS 5+5', p, sel, res), 'Prostate adenocarcinoma, cT2cN0M0, iPSA 23.5, GS 5+5, stage ' + res.stage + ', ' + res.risk + ' risk group');
});
