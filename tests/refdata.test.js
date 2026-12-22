'use strict';
const test = require('node:test');
const assert = require('node:assert');
const RefData = require('../src/shared/refdata');

test('BED／EQD2：60 Gy/20 fx 攝護腺 α/β 1.8', () => {
  const d = RefData.solveDose({ total: 60, fx: 20 });
  assert.deepStrictEqual(d, { total: 60, perFx: 3, fx: 20 });
  assert.ok(Math.abs(RefData.bed(60, 3, 1.8) - 160) < 1e-9);
  assert.ok(Math.abs(RefData.eqd2(60, 3, 1.8) - 160 / (1 + 2 / 1.8)) < 1e-9);
  // EQD2 在 2 Gy/fx 時等於總劑量
  assert.ok(Math.abs(RefData.eqd2(70, 2, 10) - 70) < 1e-9);
});

test('solveDose：任兩個求第三個，不足回 null', () => {
  assert.deepStrictEqual(RefData.solveDose({ perFx: 5, fx: 5 }), { total: 25, perFx: 5, fx: 5 });
  assert.deepStrictEqual(RefData.solveDose({ total: 45, perFx: 1.8 }), { total: 45, perFx: 1.8, fx: 25 });
  assert.strictEqual(RefData.solveDose({ total: 45 }), null);
  assert.strictEqual(RefData.solveDose({ total: -1, fx: 5 }), null);
});

test('Dx 自動帶入癌別', () => {
  const t = (dx, id) => assert.strictEqual(RefData.cancerFromDx(dx), id, dx);
  t('nasopharyngeal carcinoma, cT2N1M0', 'hn');
  t('oral cavity squamous cell carcinoma', 'hn');
  t('small cell lung cancer, limited stage', 'sclc');
  t('lung adenocarcinoma, cT2aN2M0', 'nsclc');
  t('left breast invasive ductal carcinoma', 'breast');
  t('prostate adenocarcinoma, cT2cN0M0', 'prostate');
  t('cervical squamous cell carcinoma', 'cervix');
  t('endometrial endometrioid adenocarcinoma', 'endometrium');
  t('rectal adenocarcinoma, cT3N1M0', 'rectal');
  t('glioblastoma', 'brain');
  t('cervical esophageal squamous cell carcinoma, cT3N1M0', 'esophagus');
  t('esophageal cancer with lung metastasis', 'esophagus');
  t('rectal adenocarcinoma with liver metastasis', 'rectal');
  t('pancreatic head adenocarcinoma', 'pancreas');
  t('vulvar squamous cell carcinoma', 'vulva');
  t('lymphoma', '');
  t('', '');
});

test('每一筆資料的來源都存在、連結都是 https', () => {
  const ids = new Set(Object.keys(RefData.SRC));
  for (const s of Object.values(RefData.SRC)) assert.match(s.url, /^https:\/\//, s.name);
  const all = Object.values(RefData.OAR).flat().concat([RefData.QUANTEC]);
  for (const r of all) {
    assert.ok(ids.has(r.src), r.id);
    for (const row of r.rows) assert.ok(row.oar && row.metric && row.limit, r.id + ' ' + row.oar);
  }
  for (const list of Object.values(RefData.MO)) for (const m of list) for (const id of [].concat(m.src)) assert.ok(ids.has(id), m.drug + ' ' + id);
  for (const t of Object.values(RefData.TOX)) {
    assert.ok(RefData.CTC[t.ctc], t.name);
    for (const k of t.rtog) assert.ok(RefData.RTOG[k], k);
    for (const [, s] of t.mgmt) assert.ok(ids.has(s), t.name + ' ' + s);
    for (const d of t.drugs) { assert.ok(ids.has(d.src), d.name); if (d.tw) assert.match(d.tw, /^https:\/\//); }
  }
  for (const v of Object.values(RefData.TUMOR_AB)) if (v.src) assert.ok(ids.has(v.src));
  for (const v of RefData.OAR_AB) assert.ok(ids.has(v.src));
  for (const c of RefData.CANCERS) {
    assert.ok(c.id in RefData.OAR && c.id in RefData.MO && c.id in RefData.TOX_BY_CANCER && c.id in RefData.TUMOR_AB, c.id);
    for (const id of RefData.TOX_BY_CANCER[c.id]) assert.ok(RefData.TOX[id], id);
  }
  // CTCAE 每項 5 級、RTOG 4 級
  for (const c of Object.values(RefData.CTC)) assert.strictEqual(c.g.length, 5, c.term);
  for (const r of Object.values(RefData.RTOG)) assert.strictEqual(r.g.length, 4, r.organ);
});

test('regimen 不混用：同一張表的 id 不重複，標籤都寫明分次', () => {
  for (const [cancer, list] of Object.entries(RefData.OAR)) {
    const ids = list.map((r) => r.id);
    assert.strictEqual(new Set(ids).size, ids.length, cancer);
    for (const r of list) assert.match(r.label, /fx|EQD2/, r.id);
  }
});

test('JSON 覆蓋：只換有給的癌別；格式錯丟錯', () => {
  const d = RefData.load(JSON.stringify({ OAR: { rectal: [{ id: 'x', label: '25 Gy/5 fx', src: 'quantec', rows: [] }] } }));
  assert.strictEqual(d.OAR.rectal[0].id, 'x');
  assert.strictEqual(d.OAR.prostate, RefData.OAR.prostate);
  assert.deepStrictEqual(Object.keys(RefData.load('  ').OAR), Object.keys(RefData.OAR));
  assert.throws(() => RefData.load('[1]'));
  assert.throws(() => RefData.load('{"OAR": []}'));
  assert.throws(() => RefData.load('{bad'));
});

test('複製一個 OAR 的完整限制（不含來源）', () => {
  const rows = [
    { oar: 'Rectum', metric: 'V40', limit: '<60%', variation: 'optimal <50%', note: '' },
    { oar: 'Bladder', metric: 'V40', limit: '<50%', variation: '', note: '' },
    { oar: 'Rectum', metric: 'V24', limit: '—', variation: 'optimal <80%', note: '' },
    { oar: 'Rectum', metric: 'V60', limit: '<3%', variation: '', note: '*' },
    { oar: 'Lung', metric: 'V20', limit: '≤30%', variation: '', note: '症狀性肺炎 <20%' },
  ];
  const g = RefData.groupRows(rows);
  assert.deepStrictEqual(g.map((x) => [x.oar, x.rows.length]), [['Rectum', 3], ['Bladder', 1], ['Lung', 1]]);
  assert.strictEqual(RefData.oarLine(g[0]), 'Rectum: V40 <50%; V24 <80%; V60 <3%');
  assert.strictEqual(RefData.oarLine(g[1]), 'Bladder: V40 <50%');
  // 限制欄內含 optimal、有可接受偏差、建議值
  const g2 = RefData.groupRows([
    { oar: 'Bladder', metric: 'V37', limit: '<10 cc（optimal <5 cc）', variation: '10–20 cc minor', note: '' },
    { oar: 'Bladder', metric: 'V60', limit: '≤5%', variation: '<15%', note: '' },
    { oar: 'Penile bulb', metric: 'Mean', limit: '≤40 Gy', variation: '', note: '建議值，不可犧牲靶區覆蓋' },
  ]);
  assert.strictEqual(RefData.oarLine(g2[0]), 'Bladder: V37 <5 cc; V60 <5%');
  assert.strictEqual(RefData.oarLine(g2[1]), 'Penile bulb: Mean <40 Gy（建議值，不可犧牲靶區覆蓋）');
  assert.strictEqual(RefData.oarLine(g[2]), 'Lung: V20 <30%');
});

test('每個癌別都有 NCCN 連結，且都通過 nccn:open 的網址檢查', () => {
  const RtCodes = require('../src/shared/codes.js');
  for (const c of RefData.CANCERS) {
    assert.ok(RefData.NCCN[c.id], c.id);
    assert.ok(RtCodes.isNccnUrl(RefData.NCCN[c.id]), RefData.NCCN[c.id]);
  }
});

test('OAR regimen 依分次排序：hypofx → conventional → SBRT', () => {
  assert.strictEqual(RefData.fxGroup('60 Gy/20 fx（CHHiP）'), 'hypo');
  assert.strictEqual(RefData.fxGroup('78 Gy/39 fx'), 'conv');
  assert.strictEqual(RefData.fxGroup('45–50.4 Gy/25–28 fx'), 'conv');
  assert.strictEqual(RefData.fxGroup('36.25 Gy/5 fx SBRT（PACE）'), 'sbrt');
  assert.strictEqual(RefData.fxGroup('SRS 1 fx'), 'sbrt');
  assert.strictEqual(RefData.fxGroup('EBRT＋近接治療累計'), 'other');
  const rank = { Hypofractionation: 0, Conventional: 1, SBRT: 2, 其他: 3 };
  for (const [cancer, list] of Object.entries(RefData.OAR)) {
    const g = RefData.sortByFx(list).map((r) => rank[r.group]);
    assert.deepStrictEqual(g, [...g].sort((a, b) => a - b), cancer);
    assert.strictEqual(RefData.sortByFx(list).length, list.length);
  }
  assert.deepStrictEqual(RefData.sortByFx(RefData.OAR.prostate).map((r) => r.group[0]), ['H', 'H', 'H', 'H', 'H', 'H', 'C', 'C', 'C', 'S', 'S', 'S']);
});

test('NRG 範本：各部位都有表、新癌別可由 Dx 帶入', () => {
  const nrg = Object.values(RefData.OAR).flat().filter((r) => /^nrg/.test(r.src));
  assert.ok(nrg.length >= 25, String(nrg.length));
  for (const id of ['brain', 'esophagus', 'pancreas', 'liver', 'anal', 'bladder', 'vulva']) assert.ok(RefData.OAR[id].length, id);
  assert.strictEqual(RefData.cancerFromDx('esophageal squamous cell carcinoma, cT3N1M0'), 'esophagus');
  assert.strictEqual(RefData.cancerFromDx('anal canal squamous cell carcinoma'), 'anal');
  assert.strictEqual(RefData.cancerFromDx('urothelial carcinoma of bladder'), 'bladder');
  assert.strictEqual(RefData.cancerFromDx('HCC, BCLC B'), 'liver');
  assert.strictEqual(RefData.cancerFromDx('rectal adenocarcinoma'), 'rectal');
  assert.strictEqual(RefData.cancerFromDx('prostate adenocarcinoma'), 'prostate');
});

test('放射性直腸炎：處理含內視鏡 APC、福馬林、高壓氧', () => {
  const t = RefData.TOX.proctitis.mgmt.map(([x]) => x).join('\n');
  for (const re of [/APC/, /福馬林/, /高壓氧/, /sucralfate/, /HOT2/]) assert.match(t, re);
});

test('ASTRO 2026 DVH 共識：各癌別排在同分次群組最前，數值抽查', () => {
  const ids = (c) => RefData.OAR[c].filter((r) => r.astro).map((r) => r.id);
  assert.deepStrictEqual(ids('prostate'), ['astro-t20', 'astro-t21', 'astro-t19', 'astro-t22', 'astro-t23']);
  assert.strictEqual(ids('nsclc').length, 8);
  assert.strictEqual(ids('breast').length, 5);
  assert.strictEqual(ids('liver').length, 3);
  assert.strictEqual(ids('rectal').length, 2);
  assert.strictEqual(ids('hn').length, 2);
  const hypo = RefData.sortByFx(RefData.OAR.prostate).filter((r) => r.group === 'Hypofractionation');
  assert.strictEqual(hypo[0].id, 'astro-t20');
  const row = (c, id, oar, metric) => RefData.OAR[c].find((r) => r.id === id).rows.find((r) => r.oar === oar && r.metric === metric);
  assert.deepStrictEqual([row('prostate', 'astro-t23', 'Rectum', 'V36Gy').limit, row('prostate', 'astro-t23', 'Rectum', 'V36Gy').variation], ['<1 cc', '<3 cc']);
  assert.strictEqual(row('nsclc', 'astro-t11', 'Lungs − GTV/iGTV', 'V20Gy').limit, '≤33%');
  assert.strictEqual(row('hn', 'astro-t6', 'Parotid（對側）', 'Mean（雙側頸照射）').limit, '≤26 Gy');
  assert.strictEqual(row('liver', 'astro-t9', 'Liver − GTV/iGTV', 'CV15Gy（Child-Pugh A）').limit, '≥700 cc');
  assert.ok(RefData.SRC.astro && /^https:/.test(RefData.SRC.astro.url));
});

test('副作用一鍵複製：Gr. 級數 名稱 : 簡述（三個字以內），每個有定義的級數都有簡述', () => {
  assert.strictEqual(RefData.toxLine(RefData.CTC.proctitis, 2), 'Gr. 2 proctitis : bleeding, mucus, urgency');
  assert.strictEqual(RefData.toxLine(RefData.RTOG['acute-gu'], 2), 'Gr. 2 RTOG acute GU : dysuria, bladder spasm');
  for (const [k, c] of Object.entries({ ...RefData.CTC, ...RefData.RTOG })) {
    c.g.forEach((g, i) => {
      const has = g && g !== '—' && g !== '-';
      assert.strictEqual(!!(c.s && c.s[i]), has, k + ' G' + (i + 1));
      if (has) assert.ok(c.s[i].split(/\s+/).length <= 3, k + ' ' + c.s[i]);
    });
  }
});

test('處理與用藥：每點都有類別', () => {
  const cats = new Set(['eval', 'prev', 'care', 'tx', 'no', 'more']);
  for (const t of Object.values(RefData.TOX)) for (const m of t.mgmt) assert.ok(cats.has(m[2]), t.name + ' ' + m[0]);
});

test('OAR 複製：≤／≥ 改成 <／>，減號、上標換成一般字元（貼到院內系統才不會變問號）', () => {
  const g = RefData.groupRows([{ oar: 'Cord', metric: 'D0.03cm³', limit: '≤45 Gy' }, { oar: 'Cord', metric: 'D95', limit: '≥95%−100%' }]);
  assert.strictEqual(RefData.oarLine(g[0]), 'Cord: D0.03cm3 <45 Gy; D95 >95%-100%');
  // 內建所有 OAR 複製出來都沒有這些符號
  for (const k of Object.keys(RefData.OAR)) for (const reg of RefData.OAR[k]) for (const gr of RefData.groupRows(reg.rows || [])) assert.doesNotMatch(RefData.oarLine(gr), /[≤≥−–—³²]/);
});
