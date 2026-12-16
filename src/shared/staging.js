/* TNM 分期勾選：各癌別的 T/N/M 精簡提示與期別規則（純函式）
 *
 * 提示是自己寫的精簡版，不是 AJCC 原文；科內核對後可在「設定 → 代碼表」修改（JSON）。
 * 版本：有 AJCC Version 9 的部位用 V9（鼻咽、HPV 相關口咽、肺），其餘用第 8 版。
 * 規則由上往下比對，第一條符合的就是期別；需要但沒填的條件（例如 PSA）會讓結果變成「無法判定」。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Staging = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // 非 HPV 頭頸癌（第 8 版）共用的臨床 N 與期別
  const HN_N = [
    ['N0', 'no regional node'],
    ['N1', 'single ipsilateral ≤3 cm, ENE(-)'],
    ['N2a', 'single ipsilateral >3–6 cm, ENE(-)'],
    ['N2b', 'multiple ipsilateral ≤6 cm, ENE(-)'],
    ['N2c', 'bilateral / contralateral ≤6 cm, ENE(-)'],
    ['N3a', 'any node >6 cm, ENE(-)'],
    ['N3b', 'clinically overt ENE(+)'],
  ];
  const HN_M = [['M0', 'no distant metastasis'], ['M1', 'distant metastasis']];
  const HN_RULES = [
    { stage: 'IVC', m: ['M1'] },
    { stage: 'IVB', n: ['N3*'] },
    { stage: 'IVB', t: ['T4b'] },
    { stage: 'IVA', t: ['T4a'] },
    { stage: 'IVA', n: ['N2*'] },
    { stage: 'III', t: ['T3'] },
    { stage: 'III', n: ['N1'] },
    { stage: 'II', t: ['T2'], n: ['N0'] },
    { stage: 'I', t: ['T1*'], n: ['N0'] },
    { stage: '0', t: ['Tis'], n: ['N0'] },
  ];
  const hn = (id, name, match, t) => ({ id, name, edition: 'AJCC 8th', match, t, n: HN_N, m: HN_M, rules: HN_RULES });

  const GLEASON = ['3+3', '3+4', '4+3', '4+4', '3+5', '5+3', '4+5', '5+4', '5+5'];
  /** Gleason a+b → Grade Group（第 8 版：≤6=1、3+4=2、4+3=3、8=4、9–10=5） */
  function gradeGroup(gs) {
    const m = /^\s*([1-5])\s*\+\s*([1-5])\s*$/.exec(String(gs || ''));
    if (!m) return null;
    const a = Number(m[1]), b = Number(m[2]), s = a + b;
    if (s <= 6) return 1;
    if (s === 7) return a === 3 ? 2 : 3;
    return s === 8 ? 4 : 5;
  }

  const DEFAULT_SITES = [
    {
      id: 'prostate', name: 'Prostate', edition: 'AJCC 8th', match: 'prostat', extras: ['psa', 'gleason'],
      t: [
        ['T1a', 'incidental, ≤5% of resected tissue'],
        ['T1b', 'incidental, >5% of resected tissue'],
        ['T1c', 'found by needle biopsy, not palpable'],
        ['T2a', 'palpable, ≤ half of one side'],
        ['T2b', 'palpable, > half of one side, not both'],
        ['T2c', 'palpable, both sides'],
        ['T3a', 'extraprostatic extension'],
        ['T3b', 'seminal vesicle invasion'],
        ['T4', 'fixed / invades rectum, bladder, sphincter, levator, pelvic wall'],
      ],
      n: [['N0', 'no regional node'], ['N1', 'regional node(s)']],
      m: [['M0', 'no distant metastasis'], ['M1a', 'non-regional node(s)'], ['M1b', 'bone'], ['M1c', 'other site ± bone']],
      rules: [
        { stage: 'IVB', m: ['M1*'] },
        { stage: 'IVA', n: ['N1'] },
        { stage: 'IIIC', gg: [5] },
        { stage: 'IIIB', t: ['T3*', 'T4'] },
        { stage: 'IIIA', psaMin: 20 },
        { stage: 'IIC', gg: [3, 4] },
        { stage: 'IIB', gg: [2] },
        { stage: 'IIA', t: ['T2b', 'T2c'], gg: [1] },
        { stage: 'IIA', gg: [1], psaMin: 10 },
        { stage: 'I', gg: [1] },
      ],
    },
    {
      id: 'breast', name: 'Breast (anatomic)', edition: 'AJCC 8th', match: 'breast|DCIS',
      t: [
        ['Tis', 'DCIS / Paget without invasive tumor'],
        ['T0', 'no primary tumor found'],
        ['T1mi', '≤1 mm'],
        ['T1a', '>1–5 mm'],
        ['T1b', '>5–10 mm'],
        ['T1c', '>10–20 mm'],
        ['T2', '>20–50 mm'],
        ['T3', '>50 mm'],
        ['T4a', 'chest wall (pectoralis alone does not count)'],
        ['T4b', 'skin ulceration / satellite nodules / edema, not inflammatory'],
        ['T4c', 'both T4a and T4b'],
        ['T4d', 'inflammatory carcinoma'],
      ],
      n: [
        ['N0', 'no regional node'],
        ['N1mi', 'micrometastasis >0.2–2 mm'],
        ['N1', 'movable ipsilateral axillary level I–II'],
        ['N2a', 'axillary level I–II fixed / matted'],
        ['N2b', 'internal mammary only, no axillary'],
        ['N3a', 'infraclavicular (level III)'],
        ['N3b', 'internal mammary + axillary'],
        ['N3c', 'supraclavicular'],
      ],
      m: [['M0', 'no distant metastasis'], ['M1', 'distant metastasis']],
      rules: [
        { stage: 'IV', m: ['M1'] },
        { stage: 'IIIC', n: ['N3*'] },
        { stage: 'IIIB', t: ['T4*'] },
        { stage: 'IIIA', t: ['T0', 'T1*', 'T2', 'T3'], n: ['N2*'] },
        { stage: 'IIIA', t: ['T3'], n: ['N1', 'N1mi'] },
        { stage: 'IIB', t: ['T2'], n: ['N1', 'N1mi'] },
        { stage: 'IIB', t: ['T3'], n: ['N0'] },
        { stage: 'IIA', t: ['T0', 'T1*'], n: ['N1'] },
        { stage: 'IIA', t: ['T2'], n: ['N0'] },
        { stage: 'IB', t: ['T0', 'T1*'], n: ['N1mi'] },
        { stage: 'IA', t: ['T1*'], n: ['N0'] },
        { stage: '0', t: ['Tis'], n: ['N0'] },
      ],
    },
    {
      id: 'npc', name: 'Nasopharynx', edition: 'AJCC V9', match: 'nasophar|NPC',
      t: [
        ['T1', 'nasopharynx ± oropharynx / nasal cavity, no parapharyngeal'],
        ['T2', 'parapharyngeal space, medial/lateral pterygoid, prevertebral muscle'],
        ['T3', 'unequivocal skull base, pterygoid structures, paranasal sinus, C-spine'],
        ['T4', 'intracranial, cranial nerve, hypopharynx, orbit, parotid, beyond lateral pterygoid'],
      ],
      n: [
        ['N0', 'no regional node'],
        ['N1', 'unilateral cervical or RPLN (uni/bilateral); ≤6 cm, above cricoid, no advanced ENE'],
        ['N2', 'bilateral cervical; ≤6 cm, above cricoid, no advanced ENE'],
        ['N3', '>6 cm, or below cricoid, or advanced ENE (muscle, skin, neurovascular)'],
      ],
      m: [['M0', 'no distant metastasis'], ['M1a', '≤3 metastatic lesions'], ['M1b', '>3 metastatic lesions']],
      rules: [
        { stage: 'IVB', m: ['M1b'] },
        { stage: 'IVA', m: ['M1a'] },
        { stage: 'III', t: ['T4'] },
        { stage: 'III', n: ['N3'] },
        { stage: 'II', t: ['T3'] },
        { stage: 'II', n: ['N2'] },
        { stage: 'IB', n: ['N1'] },
        { stage: 'IA', n: ['N0'] },
      ],
    },
    {
      id: 'opc-hpv', name: 'Oropharynx HPV-associated (p16+)', edition: 'AJCC V9', match: '^(?=[\\s\\S]*(?:oropharyn|tonsil|base of tongue|BOT\\b))(?=[\\s\\S]*(?:p16\\s*\\(?\\+|p16[- ]positive|HPV[- ]?(?:assoc|related|positive|\\+)))',
      t: [
        ['T0', 'no primary found, HPV-associated node'],
        ['T1', '≤2 cm'],
        ['T2', '>2–4 cm'],
        ['T3', '>4 cm, or lingual surface of epiglottis'],
        ['T4', 'larynx, deep tongue muscle, pterygoid, hard palate, mandible, skull base, carotid'],
      ],
      n: [
        ['N0', 'no regional node'],
        ['N1', 'ipsilateral ≤6 cm'],
        ['N2', 'bilateral / contralateral ≤6 cm'],
        ['N3', '>6 cm'],
      ],
      nHint: 'V9：影像或臨床明確 ENE（侵犯肌肉、神經血管）N 往上加一級',
      m: [['M0', 'no distant metastasis'], ['M1', 'distant metastasis']],
      rules: [
        { stage: 'IV', m: ['M1'] },
        { stage: 'III', t: ['T4'] },
        { stage: 'III', n: ['N3'] },
        { stage: 'II', t: ['T3'], n: ['N0', 'N1', 'N2'] },
        { stage: 'II', n: ['N2'] },
        { stage: 'I', t: ['T0'], n: ['N1'] },
        { stage: 'I', t: ['T1', 'T2'], n: ['N0', 'N1'] },
      ],
    },
    hn('opc', 'Oropharynx p16-negative', 'oropharyn|tonsil|base of tongue|BOT\\b|vallecula|soft palate|uvula', [
      ['Tis', 'carcinoma in situ'],
      ['T1', '≤2 cm'],
      ['T2', '>2–4 cm'],
      ['T3', '>4 cm, or lingual surface of epiglottis'],
      ['T4a', 'larynx, extrinsic tongue muscle, medial pterygoid, hard palate, mandible'],
      ['T4b', 'lateral pterygoid, pterygoid plates, lateral nasopharynx, skull base, carotid'],
    ]),
    hn('hypopharynx', 'Hypopharynx', 'hypophar|pyriform|piriform|postcricoid', [
      ['Tis', 'carcinoma in situ'],
      ['T1', 'one subsite and/or ≤2 cm'],
      ['T2', '>1 subsite or adjacent site, or >2–4 cm, no hemilarynx fixation'],
      ['T3', '>4 cm, hemilarynx fixation, or esophageal mucosa'],
      ['T4a', 'thyroid/cricoid cartilage, hyoid, thyroid gland, esophageal muscle, central soft tissue'],
      ['T4b', 'prevertebral fascia, carotid encasement, mediastinum'],
    ]),
    hn('supraglottis', 'Larynx — supraglottis', 'supraglott|epiglott', [
      ['Tis', 'carcinoma in situ'],
      ['T1', 'one supraglottic subsite, cord mobile'],
      ['T2', '>1 adjacent subsite or outside supraglottis, no fixation'],
      ['T3', 'cord fixation, postcricoid, pre-epiglottic / paraglottic space, inner thyroid cortex'],
      ['T4a', 'through outer thyroid cortex or beyond larynx'],
      ['T4b', 'prevertebral space, carotid encasement, mediastinum'],
    ]),
    hn('subglottis', 'Larynx — subglottis', 'subglott', [
      ['Tis', 'carcinoma in situ'],
      ['T1', 'limited to subglottis'],
      ['T2', 'extends to vocal cord(s)'],
      ['T3', 'cord fixation, paraglottic space, inner thyroid cortex'],
      ['T4a', 'cricoid or thyroid cartilage, or beyond larynx'],
      ['T4b', 'prevertebral space, carotid encasement, mediastinum'],
    ]),
    hn('glottis', 'Larynx — glottis', 'glott|vocal|laryn', [
      ['Tis', 'carcinoma in situ'],
      ['T1a', 'one cord, mobile'],
      ['T1b', 'both cords, mobile'],
      ['T2', 'to supraglottis / subglottis, or impaired mobility'],
      ['T3', 'cord fixation, paraglottic space, inner thyroid cortex'],
      ['T4a', 'through outer thyroid cortex or beyond larynx'],
      ['T4b', 'prevertebral space, carotid encasement, mediastinum'],
    ]),
    hn('oral', 'Oral cavity', 'oral|tongue|buccal|gingiv|mouth|\\blip\\b|hard palate|retromolar', [
      ['Tis', 'carcinoma in situ'],
      ['T1', '≤2 cm and DOI ≤5 mm'],
      ['T2', '≤2 cm with DOI >5 mm, or >2–4 cm with DOI ≤10 mm'],
      ['T3', '>2–4 cm with DOI >10 mm, or >4 cm with DOI ≤10 mm'],
      ['T4a', '>4 cm with DOI >10 mm, or cortical bone, maxillary sinus, facial skin'],
      ['T4b', 'masticator space, pterygoid plates, skull base, ICA encasement'],
    ]),
    {
      id: 'lung', name: 'Lung (NSCLC)', edition: 'AJCC V9', match: 'lung|NSCLC|pulmonary|bronch',
      t: [
        ['Tis', 'carcinoma in situ'],
        ['T1mi', 'minimally invasive adenocarcinoma'],
        ['T1a', '≤1 cm'],
        ['T1b', '>1–2 cm'],
        ['T1c', '>2–3 cm'],
        ['T2a', '>3–4 cm, or visceral pleura, adjacent lobe, main bronchus, atelectasis to hilum'],
        ['T2b', '>4–5 cm'],
        ['T3', '>5–7 cm, or chest wall, parietal pleura, pericardium, phrenic, nodule same lobe'],
        ['T4', '>7 cm, or mediastinum, heart, vessels, trachea, carina, esophagus, spine, nodule other ipsilateral lobe'],
      ],
      n: [
        ['N0', 'no regional node'],
        ['N1', 'ipsilateral peribronchial / hilar / intrapulmonary'],
        ['N2a', 'single ipsilateral mediastinal / subcarinal station'],
        ['N2b', 'multiple N2 stations'],
        ['N3', 'contralateral mediastinal / hilar, or scalene / supraclavicular'],
      ],
      m: [
        ['M0', 'no distant metastasis'],
        ['M1a', 'pleural / pericardial nodule or effusion, contralateral lobe nodule'],
        ['M1b', 'single extrathoracic metastasis'],
        ['M1c1', 'multiple extrathoracic, one organ system'],
        ['M1c2', 'multiple extrathoracic, multiple organ systems'],
      ],
      rules: [
        { stage: 'IVB', m: ['M1c*'] },
        { stage: 'IVA', m: ['M1a', 'M1b'] },
        { stage: '0', t: ['Tis'], n: ['N0'] },
        { stage: 'IA1', t: ['T1mi'], n: ['N0'] },
      ],
      grid: {
        n: ['N0', 'N1', 'N2a', 'N2b', 'N3'],
        rows: {
          T1a: ['IA1', 'IIA', 'IIB', 'IIIA', 'IIIB'],
          T1b: ['IA2', 'IIA', 'IIB', 'IIIA', 'IIIB'],
          T1c: ['IA3', 'IIA', 'IIB', 'IIIA', 'IIIB'],
          T2a: ['IB', 'IIB', 'IIIA', 'IIIB', 'IIIB'],
          T2b: ['IIA', 'IIB', 'IIIA', 'IIIB', 'IIIB'],
          T3: ['IIB', 'IIIA', 'IIIA', 'IIIB', 'IIIC'],
          T4: ['IIIA', 'IIIA', 'IIIB', 'IIIB', 'IIIC'],
        },
      },
    },
  ];

  const clone = (x) => JSON.parse(JSON.stringify(x));
  const DEFAULT_JSON = JSON.stringify(DEFAULT_SITES, null, 1);

  /** 設定裡的分期表（JSON 文字；空白 = 內建）→ 陣列；格式不對丟出錯誤訊息 */
  function parseSites(text) {
    if (!String(text || '').trim()) return clone(DEFAULT_SITES);
    const sites = JSON.parse(text);
    if (!Array.isArray(sites)) throw new Error('分期表必須是陣列');
    for (const s of sites) {
      if (!s || !s.id || !s.name) throw new Error('每個癌別都要有 id 與 name');
      for (const k of ['t', 'n', 'm']) {
        if (!Array.isArray(s[k]) || !s[k].every((x) => Array.isArray(x) && typeof x[0] === 'string')) throw new Error(s.name + ' 的 ' + k.toUpperCase() + ' 格式不對');
      }
      if (s.rules && !Array.isArray(s.rules)) throw new Error(s.name + ' 的 rules 必須是陣列');
    }
    return sites;
  }

  /** 讀不到就用內建，不讓設定壞掉整個畫面 */
  function sitesOf(text) {
    try { return parseSites(text); } catch (e) { return clone(DEFAULT_SITES); }
  }

  /** 依 Dx 文字猜癌別（第一個符合的） */
  function guessSite(dx, sites) {
    const t = String(dx || '');
    for (const s of sites) {
      try { if (s.match && new RegExp(s.match, 'i').test(t)) return s; } catch (e) { /* 壞掉的 regex 略過 */ }
    }
    return null;
  }

  const hit = (list, code) => list.some((p) => (p.endsWith('*') ? code.startsWith(p.slice(0, -1)) : p === code));

  function rulesOf(site) {
    const out = [...(site.rules || [])];
    const g = site.grid;
    if (g && g.rows) for (const [t, row] of Object.entries(g.rows)) row.forEach((stage, i) => out.push({ stage, t: [t], n: [g.n[i]], m: [g.m || 'M0'] }));
    return out;
  }

  /**
   * 算期別：sel = { t, n, m, psa, gleason }
   * 回傳 { stage, need }：stage 是 null 代表無法判定；need 列出缺的項目
   */
  function computeStage(site, sel) {
    const { t, n, m } = sel || {};
    if (!site || !t || !n || !m) return { stage: null, need: ['T', 'N', 'M'].filter((k) => !(sel || {})[k.toLowerCase()]) };
    const psa = sel.psa === '' || sel.psa == null || isNaN(Number(sel.psa)) ? null : Number(sel.psa);
    const gg = gradeGroup(sel.gleason);
    for (const r of rulesOf(site)) {
      if (r.t && !hit(r.t, t)) continue;
      if (r.n && !hit(r.n, n)) continue;
      if (r.m && !hit(r.m, m)) continue;
      const need = [];
      if (r.gg) { if (gg == null) need.push('Gleason'); else if (!r.gg.includes(gg)) continue; }
      if (r.psaMin != null || r.psaMax != null) {
        if (psa == null) need.push('PSA');
        else if ((r.psaMin != null && psa < r.psaMin) || (r.psaMax != null && psa >= r.psaMax)) continue;
      }
      if (need.length) return { stage: null, need };
      return { stage: r.stage, need: [] };
    }
    return { stage: null, need: [] };
  }

  // Dx 裡已經寫的 TNM：cT3(sphenoid bone)N1(Rt II)M0；括號註記保留
  const ANN = '(\\s*\\([^)]*\\))?';
  const TNM_RE = new RegExp('(?<![A-Za-z])(yc|yp|r?c|r?p|c|p|y)?(T(?:is|x|X|[0-4](?:mi|[a-d])?))' + ANN + '\\s*(N(?:x|X|[0-3](?:mi|[a-c])?))' + ANN + '\\s*(M(?:x|X|[01](?:[a-c][12]?)?))' + ANN, '');
  const STAGE_RE = /\bstage\s+(?:0|[IV]+[ABC]?[123]?)(?![\w])/i;
  const PSA_RE = /\b(iPSA|initial PSA)(\s*[:：=]?\s*)([\d.]+)/i;
  const GS_RE = /\b(GS|Gleason(?:\s+score)?)(\s*[:：=]?\s*)([1-5])\s*\+\s*([1-5])(\s*=\s*\d+)?/i;

  /** 從 Dx 讀出現有的分期（給勾選視窗預先打勾） */
  function readDx(dx) {
    const t = String(dx || '');
    const m = TNM_RE.exec(t);
    const psa = PSA_RE.exec(t);
    const gs = GS_RE.exec(t);
    return {
      prefix: m ? (m[1] || '') : '',
      t: m ? m[2] : '', n: m ? m[4] : '', m: m ? m[6] : '',
      psa: psa ? psa[3] : '', gleason: gs ? gs[3] + '+' + gs[4] : '',
    };
  }

  /** 組出要寫進 Dx 的文字，例如「cT2aN0M0, iPSA 12.3, GS 3+4, stage IIB」 */
  function stageText(sel, stage, notes) {
    const nt = notes || {};
    let s = (sel.prefix || '') + sel.t + (nt.t || '') + sel.n + (nt.n || '') + sel.m + (nt.m || '');
    if (sel.psa !== '' && sel.psa != null) s += ', iPSA ' + sel.psa;
    if (sel.gleason) s += ', GS ' + sel.gleason;
    if (stage) s += ', stage ' + stage;
    return s;
  }

  /** 刪掉一段，連同它前面的逗號 */
  function cut(text, m) {
    let a = m.index;
    const before = text.slice(0, a);
    const c = /,\s*$/.exec(before);
    if (c) a = c.index;
    else if (/^\s*,\s*/.test(text.slice(m.index + m[0].length))) return before + text.slice(m.index + m[0].length).replace(/^\s*,\s*/, '');
    return text.slice(0, a) + text.slice(m.index + m[0].length);
  }

  /**
   * 把分期寫進 Dx：
   * - 原本有 TNM 就換掉（T/N/M 沒變的保留括號註記）；沒有就接在第一行後面
   * - 原本寫了 iPSA、Gleason、stage 的，就地改數值（保留原寫法）；沒寫的接在 TNM 後面
   * - 清空的項目（或算不出期別）把原本的刪掉，免得留下過期的數值
   */
  function applyToDx(dx, sel, stage) {
    let text = String(dx || '');
    const old = TNM_RE.exec(text);
    const notes = old ? { t: old[2] === sel.t ? old[3] || '' : '', n: old[4] === sel.n ? old[5] || '' : '', m: old[6] === sel.m ? old[7] || '' : '' } : {};
    const extra = { psa: '', gleason: '', stage: '' };
    const psaVal = sel.psa === '' || sel.psa == null ? '' : String(sel.psa);
    let m;
    if ((m = PSA_RE.exec(text))) text = psaVal ? text.slice(0, m.index) + m[1] + m[2] + psaVal + text.slice(m.index + m[0].length) : cut(text, m);
    else if (psaVal) extra.psa = ', iPSA ' + psaVal;
    if ((m = GS_RE.exec(text))) {
      if (sel.gleason) {
        const [a, b] = sel.gleason.split('+');
        text = text.slice(0, m.index) + m[1] + m[2] + a + '+' + b + (m[5] ? '=' + (Number(a) + Number(b)) : '') + text.slice(m.index + m[0].length);
      } else text = cut(text, m);
    } else if (sel.gleason) extra.gleason = ', GS ' + sel.gleason;
    if ((m = STAGE_RE.exec(text))) text = stage ? text.slice(0, m.index) + m[0].replace(/(stage\s+)\S+$/i, '$1' + stage) + text.slice(m.index + m[0].length) : cut(text, m);
    else if (stage) extra.stage = ', stage ' + stage;
    const add = stageText({ prefix: sel.prefix, t: sel.t, n: sel.n, m: sel.m }, '', notes) + extra.psa + extra.gleason;
    const now = TNM_RE.exec(text);
    if (now) text = text.slice(0, now.index) + add + text.slice(now.index + now[0].length);
    else {
      const nl = text.indexOf('\n');
      const first = (nl < 0 ? text : text.slice(0, nl)).replace(/[\s,]+$/, '');
      text = (first ? first + ', ' : '') + add + (nl < 0 ? '' : text.slice(nl));
    }
    if (!extra.stage) return text;
    // 期別接在 TNM／iPSA／GS 中最後一個後面
    const end = Math.max(...[TNM_RE, PSA_RE, GS_RE].map((re) => { const x = re.exec(text); return x ? x.index + x[0].length : -1; }));
    return text.slice(0, end) + extra.stage + text.slice(end);
  }

  return { DEFAULT_SITES, DEFAULT_JSON, GLEASON, gradeGroup, parseSites, sitesOf, guessSite, computeStage, readDx, stageText, applyToDx };
});
