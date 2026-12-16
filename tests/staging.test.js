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
