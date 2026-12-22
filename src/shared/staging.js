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
    ['N3b', 'any node with clinically overt ENE(+)'],
  ];
  // 病理 N（第 8 版，非 HPV 頭頸癌、頭頸皮膚癌）：≤3 cm 但病理 ENE(+) 是 pN2a，不是 N3b
  const HN_PN = [
    ['N0', 'no regional node'],
    ['N1', 'single ipsilateral ≤3 cm, ENE(-)'],
    ['N2a', 'single ipsilateral ≤3 cm ENE(+), or >3–6 cm ENE(-)'],
    ['N2b', 'multiple ipsilateral ≤6 cm, ENE(-)'],
    ['N2c', 'bilateral / contralateral ≤6 cm, ENE(-)'],
    ['N3a', 'any node >6 cm, ENE(-)'],
    ['N3b', 'single ipsilateral >3 cm ENE(+); multiple nodes any ENE(+); single contralateral ENE(+)'],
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
  const hn = (id, name, match, t) => ({ id, name, edition: 'AJCC 8th', match, t, n: HN_N, m: HN_M, rules: HN_RULES, p: { n: HN_PN } });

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

  // 乳癌預後分期（AJCC 第 8 版 revised，2018 起適用）用的 grade、ER、PR、HER2；選填，只影響 prognostic stage
  const BR_BIO = [
    { key: 'g', title: 'Grade', optional: true, marker: true, stack: true, hint: 'Nottingham histologic grade（非 nuclear grade）',
      opts: [['G1', 'low (SBR 3–5)', ', grade 1'], ['G2', 'intermediate (SBR 6–7)', ', grade 2'], ['G3', 'high (SBR 8–9)', ', grade 3']] },
    { key: 'er', title: 'ER', optional: true, marker: true, stack: true, opts: [['+', '≥1%', ', ER+'], ['-', '<1%', ', ER-']] },
    { key: 'pr', title: 'PR', optional: true, marker: true, stack: true, opts: [['+', '≥1%', ', PR+'], ['-', '<1%', ', PR-']] },
    { key: 'her2', title: 'HER2', optional: true, marker: true, stack: true, hint: 'ISH equivocal 以 negative 分期',
      opts: [['+', 'IHC 3+ / ISH amp', ', HER2+'], ['-', 'IHC 0–1+ / ISH non-amp', ', HER2-']] },
  ];
  const BR_RS = { key: 'rs', title: 'Oncotype DX RS', optional: true, stack: true, hint: 'T1–2 N0、ER+、HER2- 且 <11 → 病理預後 IA',
    opts: [['<11', '', ', Oncotype DX RS <11'], ['≥11', '', '']] };

  const BASE = [
    {
      id: 'prostate', name: 'Prostate', edition: 'AJCC 8th', match: 'prostat', extras: ['psa', 'gleason', 'cores'], risk: 'nccn-prostate',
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
      // 病理：沒有 pT1，pT2 不再細分（第 8 版）；期別表同一張（pT2 與 cT1a–c、cT2a 同列）
      p: { extras: ['psa', 'gleason'], t: [
        ['T2', 'organ confined'],
        ['T3a', 'extraprostatic extension (uni/bilateral) or microscopic bladder neck invasion'],
        ['T3b', 'seminal vesicle invasion'],
        ['T4', 'fixed / invades external sphincter, rectum, bladder, levator, pelvic wall'],
      ] },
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
      id: 'breast', name: 'Breast', edition: 'AJCC 8th', match: 'breast|DCIS',
      // 預後分期表：5 組 TNM × grade 1–3，每格 8 個期別依序為 HER2+（ER+PR+、ER+PR-、ER-PR+、ER-PR-）、HER2-（同順序）
      // 組別：A = T1 N0、T0/T1 N1mi；B = T0/T1 N1、T2 N0；C = T2 N1、T3 N0；D = T0–3 N2、T3 N1；E = T4 N0–2、any T N3
      cols: BR_BIO,
      prog: 'breast-ajcc8',
      progTable: {
        c: [
        ['IA IA IA IA IA IA IA IB', 'IA IA IA IA IA IA IA IB', 'IA IA IA IA IA IB IB IB'],
        ['IB IIA IIA IIA IB IIA IIA IIA', 'IB IIA IIA IIA IB IIA IIA IIB', 'IB IIA IIA IIA IIA IIB IIB IIB'],
        ['IB IIA IIA IIB IIA IIB IIB IIB', 'IB IIA IIA IIB IIA IIB IIB IIIB', 'IB IIB IIB IIB IIB IIIA IIIA IIIB'],
        ['IIA IIIA IIIA IIIA IIA IIIA IIIA IIIB', 'IIA IIIA IIIA IIIA IIA IIIA IIIA IIIB', 'IIB IIIA IIIA IIIA IIIA IIIB IIIB IIIC'],
        ['IIIA IIIB IIIB IIIB IIIB IIIB IIIB IIIC', 'IIIA IIIB IIIB IIIB IIIB IIIB IIIB IIIC', 'IIIB IIIB IIIB IIIB IIIB IIIC IIIC IIIC']],
        p: [
        ['IA IA IA IA IA IA IA IA', 'IA IA IA IA IA IA IA IB', 'IA IA IA IA IA IA IA IB'],
        ['IA IB IB IIA IA IB IB IIA', 'IA IB IB IIA IA IIA IIA IIA', 'IA IIA IIA IIA IB IIA IIA IIA'],
        ['IA IIB IIB IIB IA IIB IIB IIB', 'IB IIB IIB IIB IB IIB IIB IIB', 'IB IIB IIB IIB IIA IIB IIB IIIA'],
        ['IB IIIA IIIA IIIA IB IIIA IIIA IIIA', 'IB IIIA IIIA IIIA IB IIIA IIIA IIIB', 'IIA IIIA IIIA IIIA IIB IIIA IIIA IIIC'],
        ['IIIA IIIB IIIB IIIB IIIA IIIB IIIB IIIB', 'IIIA IIIB IIIB IIIB IIIA IIIB IIIB IIIC', 'IIIB IIIB IIIB IIIB IIIB IIIC IIIC IIIC']],
      },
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
        ['N0', 'no regional node (imaging / exam)'],
        ['N1mi', 'micrometastasis >0.2–2 mm (rare: SLNB before resection)'],
        ['N1', 'movable ipsilateral axillary level I–II'],
        ['N2a', 'axillary level I–II fixed / matted'],
        ['N2b', 'ipsilateral internal mammary only, no axillary'],
        ['N3a', 'infraclavicular (level III)'],
        ['N3b', 'internal mammary + axillary'],
        ['N3c', 'supraclavicular'],
      ],
      // 病理 N 以淋巴結顆數分（第 8 版）；ypN 同一套。pCR（ypT0 ypN0）不給 anatomic stage
      p: { cols: [...BR_BIO, BR_RS], n: [
        ['N0', 'none, or ITCs only ≤0.2 mm — (i+) / (mol+) 寫在括號'],
        ['N1mi', 'micrometastasis >0.2–2 mm'],
        ['N1a', '1–3 axillary, ≥1 deposit >2 mm'],
        ['N1b', 'internal mammary sentinel node(s), excluding ITCs'],
        ['N1c', 'N1a + N1b'],
        ['N2a', '4–9 axillary, ≥1 deposit >2 mm'],
        ['N2b', 'clinically detected internal mammary, axilla pathologically negative'],
        ['N3a', '≥10 axillary, or infraclavicular (level III)'],
        ['N3b', 'N1a / N2a with cN2b (IMN by imaging), or N2a with N1b'],
        ['N3c', 'ipsilateral supraclavicular'],
      ] },
      m: [['M0', 'no distant metastasis'], ['M1', 'distant metastasis']],
      rules: [
        { stage: 'IV', m: ['M1'] },
        { stage: 'IIIC', n: ['N3*'] },
        { stage: 'IIIB', t: ['T4*'] },
        { stage: 'IIIA', t: ['T0', 'T1*', 'T2', 'T3'], n: ['N2*'] },
        { stage: 'IIIA', t: ['T3'], n: ['N1*'] },
        { stage: 'IIB', t: ['T2'], n: ['N1*'] },
        { stage: 'IIB', t: ['T3'], n: ['N0'] },
        { stage: 'IIA', t: ['T0', 'T1*'], n: ['N1', 'N1a', 'N1b', 'N1c'] },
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
        ['N1', 'ipsilateral, all ≤6 cm, no iENE / clinical ENE'],
        ['N2', 'ipsilateral ≤6 cm with iENE / clinical ENE; or contra- / bilateral ≤6 cm without'],
        ['N3', '>6 cm; or contra- / bilateral with iENE / clinical ENE'],
      ],
      nHint: 'V9：影像明確或臨床 ENE 讓 N1、N2 各升一級',
      // 病理 N 依顆數與病理 ENE；病理期別表與臨床不同（V9）
      p: {
        n: [
          ['N0', 'no regional node'],
          ['N1a', '1 node, no pENE'],
          ['N1b', '2–4 nodes, no pENE'],
          ['N2', '1–4 nodes with pENE; or >4 nodes without'],
          ['N3', '>4 nodes with pENE'],
        ],
        nHint: '',
        rules: [
          { stage: 'IV', m: ['M1'] },
          { stage: 'III', t: ['T4'] },
          { stage: 'III', t: ['T3'], n: ['N3'] },
          { stage: 'II', t: ['T3'] },
          { stage: 'II', n: ['N2', 'N3'] },
          { stage: 'I', t: ['T0'], n: ['N1*'] },
          { stage: 'I', t: ['T1', 'T2'], n: ['N0', 'N1*'] },
        ],
      },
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


  const M01 = [['M0', 'no distant metastasis'], ['M1', 'distant metastasis']];
  const N01 = [['N0', 'no regional node'], ['N1', 'regional node(s)']];
  // 單一欄位直接選期別（FIGO、BCLC、WHO grade…）
  const one = (id, name, edition, match, label, title, opts, extra) => ({ id, name, edition, match, label, cols: [{ key: 's', title, opts }], stageFrom: ['s'], ...(extra || {}) });

  // 食道（第 8 版）：病理期別要 grade（鱗癌還要腫瘤位置）；ypTNM 兩種組織型同一張
  const ESO_G = { key: 'g', title: 'Grade', opts: [['G1', 'well differentiated', ', G1'], ['G2', 'moderately differentiated', ', G2'], ['G3', 'poorly / undifferentiated', ', G3'], ['GX', 'cannot be assessed', ', GX']] };
  const ESO_LOC = { key: 'loc', title: '位置（腫瘤中心）', opts: [['Upper', 'cervical to lower border of azygos vein', ''], ['Middle', 'azygos to inferior pulmonary vein', ''],
    ['Lower', 'inferior pulmonary vein to stomach, incl. GEJ', ''], ['X', 'location unknown', '']] };
  const ESO_P_COMMON = [{ stage: 'IVB', m: ['M1'] }, { stage: 'IVA', n: ['N3'] }, { stage: 'IVA', t: ['T4b'] }, { stage: 'IVA', t: ['T4a'], n: ['N2'] },
    { stage: 'IIIB', t: ['T4a'] }, { stage: 'IIIB', t: ['T3'], n: ['N1', 'N2'] }, { stage: 'IIIB', t: ['T2'], n: ['N2'] }, { stage: 'IIIA', t: ['T2'], n: ['N1'] },
    { stage: 'IIIA', t: ['T1*'], n: ['N2'] }, { stage: 'IIB', t: ['T1*'], n: ['N1'] }];
  const ESO_YP = {
    t: [['T0', 'no residual tumor'], ['T1a', 'lamina propria / muscularis mucosae'], ['T1b', 'submucosa'], ['T2', 'muscularis propria'], ['T3', 'adventitia'],
      ['T4a', 'pleura, pericardium, azygos, diaphragm, peritoneum'], ['T4b', 'aorta, vertebral body, airway']],
    cols: [],
    rules: [{ stage: 'IVB', m: ['M1'] }, { stage: 'IVA', n: ['N3'] }, { stage: 'IVA', t: ['T4b'] }, { stage: 'IVA', t: ['T4a'], n: ['N1', 'N2'] }, { stage: 'IIIB', t: ['T4a'], n: ['N0'] },
      { stage: 'IIIB', n: ['N2'] }, { stage: 'IIIB', t: ['T3'], n: ['N1'] }, { stage: 'IIIA', n: ['N1'] }, { stage: 'II', t: ['T3'], n: ['N0'] }, { stage: 'I', t: ['T0', 'T1*', 'T2'], n: ['N0'] }],
  };

  const MORE = [
    // ---------- 頭頸 ----------
    { id: 'sinonasal-max', name: 'Maxillary sinus', edition: 'AJCC 8th', match: 'maxillary', n: HN_N, m: HN_M, rules: HN_RULES,
      t: [['Tis', 'carcinoma in situ'], ['T1', 'sinus mucosa only, no bone erosion'], ['T2', 'bone erosion incl. hard palate / middle meatus (not posterior wall, pterygoid plates)'],
        ['T3', 'posterior wall, subcutaneous tissue, orbital floor / medial wall, pterygoid fossa, ethmoid'], ['T4a', 'anterior orbit, cheek skin, pterygoid plates, infratemporal fossa, cribriform, sphenoid / frontal sinus'],
        ['T4b', 'orbital apex, dura, brain, middle cranial fossa, CN other than V2, nasopharynx, clivus']] },
    { id: 'sinonasal-eth', name: 'Nasal cavity / ethmoid', edition: 'AJCC 8th', match: 'nasal cavity|ethmoid|sinonasal|paranasal', n: HN_N, m: HN_M, rules: HN_RULES,
      t: [['Tis', 'carcinoma in situ'], ['T1', 'one subsite ± bone'], ['T2', 'two subsites in one region, or adjacent nasoethmoidal region'],
        ['T3', 'medial wall / floor of orbit, maxillary sinus, palate, cribriform plate'], ['T4a', 'anterior orbit, nose / cheek skin, minimal anterior cranial fossa, pterygoid plates, sphenoid / frontal sinus'],
        ['T4b', 'orbital apex, dura, brain, middle cranial fossa, CN other than V2, nasopharynx, clivus']] },
    { id: 'salivary', name: 'Salivary gland', edition: 'AJCC V9', match: 'parotid|salivary|submandibular|sublingual gland',
      t: [['Tis', 'carcinoma in situ'], ['T1', '≤2 cm, no extraparenchymal extension'], ['T2', '>2–4 cm, no extraparenchymal extension'], ['T3', '>4 cm and/or gross extraparenchymal extension'],
        ['T4a', 'skin, bone, cartilage, organ parenchyma, esophagus, trachea, named nerve'], ['T4b', 'carotid encasement, skull base, spine, intracranial, orbital apex, prevertebral, mediastinum, masticator space']],
      n: [['N0', 'no regional node'], ['N1', '1–3 nodes, no unequivocal ENE'], ['N2', '>3 nodes, or any node with unequivocal ENE']], m: M01,
      rules: [{ stage: 'IV', m: ['M1'] }, { stage: 'IIIB', t: ['T3', 'T4*'], n: ['N1', 'N2'] }, { stage: 'IIIB', n: ['N2'] }, { stage: 'IIIA', t: ['T3', 'T4*'] }, { stage: 'IIIA', n: ['N1'] },
        { stage: 'II', t: ['T2'] }, { stage: 'I', t: ['T1'] }, { stage: '0', t: ['Tis'], n: ['N0'] }] },
    { id: 'thyroid-mtc', name: 'Thyroid — medullary', edition: 'AJCC 8th', match: 'medullary thyroid|thyroid medullary|MTC\\b',
      t: [['T1a', '≤1 cm'], ['T1b', '>1–2 cm'], ['T2', '>2–4 cm'], ['T3a', '>4 cm, limited to thyroid'], ['T3b', 'gross extension to strap muscles only'],
        ['T4a', 'subcutaneous tissue, larynx, trachea, esophagus, recurrent laryngeal nerve'], ['T4b', 'prevertebral fascia, encasing carotid / mediastinal vessels']],
      n: [['N0', 'no regional node'], ['N1a', 'level VI / VII'], ['N1b', 'lateral neck, retropharyngeal']], m: M01,
      rules: [{ stage: 'IVC', m: ['M1'] }, { stage: 'IVB', t: ['T4b'] }, { stage: 'IVA', t: ['T4a'] }, { stage: 'IVA', n: ['N1b'] }, { stage: 'III', n: ['N1a'] },
        { stage: 'II', t: ['T2', 'T3*'] }, { stage: 'I', t: ['T1*'] }] },
    { id: 'thyroid-atc', name: 'Thyroid — anaplastic', edition: 'AJCC 8th', match: 'anaplastic thyroid|thyroid anaplastic|ATC\\b',
      t: [['T1a', '≤1 cm'], ['T1b', '>1–2 cm'], ['T2', '>2–4 cm'], ['T3a', '>4 cm, limited to thyroid'], ['T3b', 'gross extension to strap muscles only'],
        ['T4a', 'subcutaneous tissue, larynx, trachea, esophagus, recurrent laryngeal nerve'], ['T4b', 'prevertebral fascia, encasing carotid / mediastinal vessels']],
      n: [['N0', 'no regional node'], ['N1a', 'level VI / VII'], ['N1b', 'lateral neck, retropharyngeal']], m: M01,
      rules: [{ stage: 'IVC', m: ['M1'] }, { stage: 'IVB', t: ['T3b', 'T4*'] }, { stage: 'IVB', n: ['N1*'] }, { stage: 'IVA', n: ['N0'] }] },
    { id: 'thyroid', name: 'Thyroid — differentiated', edition: 'AJCC 8th', match: 'thyroid|papillary carcinoma|follicular carcinoma',
      t: [['T1a', '≤1 cm'], ['T1b', '>1–2 cm'], ['T2', '>2–4 cm'], ['T3a', '>4 cm, limited to thyroid'], ['T3b', 'gross extension to strap muscles only'],
        ['T4a', 'subcutaneous tissue, larynx, trachea, esophagus, recurrent laryngeal nerve'], ['T4b', 'prevertebral fascia, encasing carotid / mediastinal vessels']],
      n: [['N0', 'no regional node'], ['N1a', 'level VI / VII'], ['N1b', 'lateral neck, retropharyngeal']], m: M01,
      cols: [{ key: 'age', title: '診斷年齡', opts: [['<55', 'age <55 y', ''], ['≥55', 'age ≥55 y', '']] }],
      rules: [{ stage: 'II', age: ['<55'], m: ['M1'] }, { stage: 'I', age: ['<55'] }, { stage: 'IVB', m: ['M1'] }, { stage: 'IVA', t: ['T4b'] }, { stage: 'III', t: ['T4a'] },
        { stage: 'II', t: ['T3*'] }, { stage: 'II', n: ['N1*'] }, { stage: 'I', t: ['T1*', 'T2'] }] },
    { id: 'skin-scc', name: 'Cutaneous carcinoma, head & neck (cSCC / BCC)', edition: 'AJCC 8th', match: 'cutaneous|skin|basal cell|BCC\\b|cSCC',
      t: [['Tis', 'carcinoma in situ'], ['T1', '≤2 cm'], ['T2', '>2–4 cm'], ['T3', '>4 cm, minor bone erosion, perineural or deep invasion (>6 mm / beyond fat)'],
        ['T4a', 'gross cortical bone / marrow invasion'], ['T4b', 'skull base invasion and/or foramen involvement']], n: HN_N, m: HN_M, p: { n: HN_PN },
      rules: [{ stage: 'IV', m: ['M1'] }, { stage: 'IV', n: ['N2*', 'N3*'] }, { stage: 'IV', t: ['T4*'] }, { stage: 'III', t: ['T3'] }, { stage: 'III', n: ['N1'] },
        { stage: 'II', t: ['T2'] }, { stage: 'I', t: ['T1'] }, { stage: '0', t: ['Tis'] }] },
    { id: 'melanoma', name: 'Melanoma', edition: 'AJCC 8th', match: 'melanoma',
      t: [['Tis', 'melanoma in situ'], ['T0', 'no evidence of primary (unknown / regressed)'], ['T1a', '<0.8 mm, no ulceration'], ['T1b', '<0.8 mm with ulceration, or 0.8–1.0 mm'], ['T2a', '>1.0–2.0 mm, no ulceration'], ['T2b', '>1.0–2.0 mm, ulcerated'],
        ['T3a', '>2.0–4.0 mm, no ulceration'], ['T3b', '>2.0–4.0 mm, ulcerated'], ['T4a', '>4.0 mm, no ulceration'], ['T4b', '>4.0 mm, ulcerated']],
      n: [['N0', 'no regional metastasis'], ['N1a', '1 occult node'], ['N1b', '1 clinically detected node'], ['N1c', 'in-transit / satellite / microsatellite, no node'],
        ['N2a', '2–3 occult nodes'], ['N2b', '2–3 nodes, ≥1 clinically detected'], ['N2c', '1 node + in-transit / satellite'], ['N3a', '≥4 occult nodes'],
        ['N3b', '≥4 nodes (≥1 detected) or matted'], ['N3c', '≥2 nodes or matted + in-transit / satellite']],
      m: [['M0', 'no distant metastasis'], ['M1a', 'skin, soft tissue, non-regional node'], ['M1b', 'lung'], ['M1c', 'non-CNS viscera'], ['M1d', 'CNS']],
      rules: [{ stage: 'IV', m: ['M1*'] }, { stage: 'III', n: ['N1*', 'N2*', 'N3*'] }, { stage: 'IIC', t: ['T4b'], n: ['N0'] }, { stage: 'IIB', t: ['T3b', 'T4a'], n: ['N0'] },
        { stage: 'IIA', t: ['T2b', 'T3a'], n: ['N0'] }, { stage: 'IB', t: ['T1b', 'T2a'], n: ['N0'] }, { stage: 'IA', t: ['T1a'], n: ['N0'] }, { stage: '0', t: ['Tis'], n: ['N0'] }],
      // 病理期別：第 III 期再分 IIIA–IIID；pTis、pT1 不需病理淋巴結，可用 cN
      p: { rules: [{ stage: 'IV', m: ['M1*'] }, { stage: 'IIID', t: ['T4b'], n: ['N3*'] },
        { stage: 'IIIC', t: ['T0'], n: ['N2b', 'N2c', 'N3b', 'N3c'] }, { stage: 'IIIC', t: ['T1*', 'T2*', 'T3a'], n: ['N2c', 'N3*'] },
        { stage: 'IIIC', t: ['T3b', 'T4a'], n: ['N1*', 'N2*', 'N3*'] }, { stage: 'IIIC', t: ['T4b'], n: ['N1*', 'N2*'] },
        { stage: 'IIIB', t: ['T0'], n: ['N1b', 'N1c'] }, { stage: 'IIIB', t: ['T1*', 'T2a'], n: ['N1b', 'N1c', 'N2b'] }, { stage: 'IIIB', t: ['T2b', 'T3a'], n: ['N1*', 'N2a', 'N2b'] },
        { stage: 'IIIA', t: ['T1*', 'T2a'], n: ['N1a', 'N2a'] },
        { stage: 'IIC', t: ['T4b'], n: ['N0'] }, { stage: 'IIB', t: ['T3b', 'T4a'], n: ['N0'] }, { stage: 'IIA', t: ['T2b', 'T3a'], n: ['N0'] },
        { stage: 'IB', t: ['T1b', 'T2a'], n: ['N0'] }, { stage: 'IA', t: ['T1a'], n: ['N0'] }, { stage: '0', t: ['Tis'], n: ['N0'] }] } },

    // ---------- 胸腔 ----------
    { id: 'thymus', name: 'Thymus', edition: 'AJCC V9', match: 'thym',
      t: [['T1a', '≤5 cm; thymus ± mediastinal fat / mediastinal pleura only'], ['T1b', '>5 cm; thymus ± mediastinal fat / mediastinal pleura only'],
        ['T2', 'pericardium, lung, or phrenic nerve'], ['T3', 'brachiocephalic vein, SVC, chest wall, extrapericardial pulmonary vessels'],
        ['T4', 'aorta, arch vessels, intrapericardial pulmonary vessels, myocardium, trachea, esophagus']],
      n: [['N0', 'no regional node'], ['N1', 'anterior (perithymic) nodes'], ['N2', 'deep intrathoracic or cervical nodes']],
      m: [['M0', 'no distant metastasis'], ['M1a', 'separate pleural / pericardial nodule(s)'], ['M1b', 'pulmonary intraparenchymal nodule or distant']],
      rules: [{ stage: 'IVB', m: ['M1b'] }, { stage: 'IVB', n: ['N2'] }, { stage: 'IVA', m: ['M1a'] }, { stage: 'IVA', n: ['N1'] }, { stage: 'IIIB', t: ['T4'] }, { stage: 'IIIA', t: ['T3'] },
        { stage: 'II', t: ['T2'] }, { stage: 'I', t: ['T1*'] }] },
    { id: 'meso', name: 'Pleural mesothelioma', edition: 'AJCC V9', match: 'mesotheli',
      t: [['T1', 'ipsilateral pleura, Psum ≤12 mm, fissure ≤5 mm'], ['T2', 'Psum ≤12 mm + fissure >5 mm / mediastinal fat / solitary chest wall soft tissue; or Psum >12–30 mm'],
        ['T3', 'Psum >30 mm'], ['T4', 'rib, mediastinal organs, diffuse chest wall, through diaphragm / pericardium, contralateral pleura, malignant pericardial effusion']],
      n: [['N0', 'no regional node'], ['N1', 'ipsilateral bronchopulmonary, hilar, mediastinal (incl. IMN, peridiaphragmatic, intercostal)'], ['N2', 'contralateral mediastinal, supraclavicular']],
      m: M01,
      rules: [{ stage: 'IV', m: ['M1'] }, { stage: 'IIIB', t: ['T4'] }, { stage: 'IIIA', n: ['N2'] }, { stage: 'IIIA', t: ['T3'] }, { stage: 'IIIA', t: ['T2'], n: ['N1'] },
        { stage: 'II', t: ['T2'] }, { stage: 'II', n: ['N1'] }, { stage: 'I', t: ['T1'] }],
      // 病理 T 依侵犯構造，不用厚度（V9）；期別表同一張
      p: { t: [['T1', 'ipsilateral pleura, no fissure involvement'], ['T2', 'fissure, ipsilateral lung parenchyma, or diaphragm (non-transmural)'],
        ['T3', 'mediastinal fat, pericardial surface, endothoracic fascia, or solitary chest wall soft tissue'],
        ['T4', 'rib, mediastinal organs, diffuse chest wall, transmural diaphragm / pericardium, contralateral pleura, malignant pericardial effusion']] } },

    // ---------- 腸胃 ----------
    { id: 'esoph-scc', name: 'Esophagus SCC', edition: 'AJCC 8th', match: '(?=[\\s\\S]*esophag)(?=[\\s\\S]*(?:squamous|SCC))',
      t: [['Tis', 'high-grade dysplasia'], ['T1a', 'lamina propria / muscularis mucosae'], ['T1b', 'submucosa'], ['T2', 'muscularis propria'], ['T3', 'adventitia'],
        ['T4a', 'pleura, pericardium, azygos, diaphragm, peritoneum'], ['T4b', 'aorta, vertebral body, airway']],
      n: [['N0', 'no regional node'], ['N1', '1–2 nodes'], ['N2', '3–6 nodes'], ['N3', '≥7 nodes']], m: M01,
      rules: [{ stage: 'IVB', m: ['M1'] }, { stage: 'IVA', n: ['N3'] }, { stage: 'IVA', t: ['T4*'] }, { stage: 'III', n: ['N2'] }, { stage: 'III', t: ['T3'], n: ['N1'] },
        { stage: 'II', t: ['T3'] }, { stage: 'II', t: ['T2'] }, { stage: 'I', t: ['T1*'] }, { stage: '0', t: ['Tis'], n: ['N0'] }],
      p: { cols: [ESO_G, ESO_LOC], rules: [...ESO_P_COMMON,
        { stage: null, t: ['T3'], n: ['N0'], g: ['GX'], loc: ['Lower'], need: ['T3N0 GX 下段：表上兩列都符合（GX→IIB、下段→IIA），請人工判定'] },
        { stage: 'IIB', t: ['T3'], n: ['N0'], loc: ['X'] }, { stage: 'IIB', t: ['T3'], n: ['N0'], g: ['GX'] }, { stage: 'IIA', t: ['T3'], n: ['N0'], loc: ['Lower'] },
        { stage: 'IIB', t: ['T3'], n: ['N0'], g: ['G2', 'G3'] }, { stage: 'IIA', t: ['T3'], n: ['N0'], g: ['G1'] },
        { stage: 'IIA', t: ['T2'], n: ['N0'], g: ['G2', 'G3', 'GX'] }, { stage: 'IB', t: ['T2'], n: ['N0'], g: ['G1'] },
        { stage: 'IB', t: ['T1b'], n: ['N0'] }, { stage: 'IB', t: ['T1a'], n: ['N0'], g: ['G2', 'G3'] }, { stage: 'IA', t: ['T1a'], n: ['N0'], g: ['G1', 'GX'] },
        { stage: '0', t: ['Tis'], n: ['N0'] }] },
      yp: ESO_YP },
    { id: 'esoph-ac', name: 'Esophagus / GEJ adenocarcinoma', edition: 'AJCC 8th', match: 'esophag|GEJ|gastroesophageal|gastro-esophageal',
      t: [['Tis', 'high-grade dysplasia'], ['T1a', 'lamina propria / muscularis mucosae'], ['T1b', 'submucosa'], ['T2', 'muscularis propria'], ['T3', 'adventitia'],
        ['T4a', 'pleura, pericardium, azygos, diaphragm, peritoneum'], ['T4b', 'aorta, vertebral body, airway']],
      n: [['N0', 'no regional node'], ['N1', '1–2 nodes'], ['N2', '3–6 nodes'], ['N3', '≥7 nodes']], m: M01,
      rules: [{ stage: 'IVB', m: ['M1'] }, { stage: 'IVA', n: ['N2', 'N3'] }, { stage: 'IVA', t: ['T4b'] }, { stage: 'III', t: ['T3', 'T4a'] }, { stage: 'III', t: ['T2'], n: ['N1'] },
        { stage: 'IIB', t: ['T2'] }, { stage: 'IIA', t: ['T1*'], n: ['N1'] }, { stage: 'I', t: ['T1*'] }, { stage: '0', t: ['Tis'], n: ['N0'] }],
      p: { cols: [ESO_G], rules: [...ESO_P_COMMON, { stage: 'IIB', t: ['T3'], n: ['N0'] },
        { stage: 'IIA', t: ['T2'], n: ['N0'], g: ['G3', 'GX'] }, { stage: 'IC', t: ['T2'], n: ['N0'], g: ['G1', 'G2'] }, { stage: 'IC', t: ['T1*'], n: ['N0'], g: ['G3'] },
        { stage: 'IB', t: ['T1b'], n: ['N0'], g: ['G1', 'G2', 'GX'] }, { stage: 'IB', t: ['T1a'], n: ['N0'], g: ['G2'] }, { stage: 'IA', t: ['T1a'], n: ['N0'], g: ['G1', 'GX'] },
        { stage: '0', t: ['Tis'], n: ['N0'] }] },
      yp: ESO_YP },
    { id: 'stomach', name: 'Stomach', edition: 'AJCC 8th', match: 'gastric|stomach',
      t: [['Tis', 'carcinoma in situ / high-grade dysplasia'], ['T1a', 'lamina propria / muscularis mucosae'], ['T1b', 'submucosa'], ['T2', 'muscularis propria'],
        ['T3', 'subserosa, no visceral peritoneum'], ['T4a', 'serosa (visceral peritoneum)'], ['T4b', 'adjacent structures / organs']],
      n: [['N0', 'no regional node'], ['N1', '1–2 nodes'], ['N2', '3–6 nodes'], ['N3a', '7–15 nodes'], ['N3b', '≥16 nodes']], m: M01,
      rules: [{ stage: 'IVB', m: ['M1'] }, { stage: 'IVA', t: ['T4b'] }, { stage: 'III', t: ['T3', 'T4a'], n: ['N1', 'N2', 'N3*'] }, { stage: 'IIB', t: ['T3', 'T4a'] },
        { stage: 'IIA', n: ['N1', 'N2', 'N3*'] }, { stage: 'I', t: ['T1*', 'T2'] }, { stage: '0', t: ['Tis'] }],
      // 病理與術前治療後（yp）期別表各自不同（第 8 版）
      p: { rules: [{ stage: 'IV', m: ['M1'] },
        { stage: 'IIIC', t: ['T3', 'T4a'], n: ['N3b'] }, { stage: 'IIIC', t: ['T4b'], n: ['N3*'] },
        { stage: 'IIIB', t: ['T1*', 'T2'], n: ['N3b'] }, { stage: 'IIIB', t: ['T3', 'T4a'], n: ['N3a'] }, { stage: 'IIIB', t: ['T4b'], n: ['N1', 'N2'] },
        { stage: 'IIIA', t: ['T2'], n: ['N3a'] }, { stage: 'IIIA', t: ['T3'], n: ['N2'] }, { stage: 'IIIA', t: ['T4a'], n: ['N1', 'N2'] }, { stage: 'IIIA', t: ['T4b'], n: ['N0'] },
        { stage: 'IIB', t: ['T1*'], n: ['N3a'] }, { stage: 'IIB', t: ['T2'], n: ['N2'] }, { stage: 'IIB', t: ['T3'], n: ['N1'] }, { stage: 'IIB', t: ['T4a'], n: ['N0'] },
        { stage: 'IIA', t: ['T1*'], n: ['N2'] }, { stage: 'IIA', t: ['T2'], n: ['N1'] }, { stage: 'IIA', t: ['T3'], n: ['N0'] },
        { stage: 'IB', t: ['T1*'], n: ['N1'] }, { stage: 'IB', t: ['T2'], n: ['N0'] }, { stage: 'IA', t: ['T1*'], n: ['N0'] }, { stage: '0', t: ['Tis'], n: ['N0'] }] },
      yp: { rules: [{ stage: 'IV', m: ['M1'] }, { stage: 'III', t: ['T4b'] }, { stage: 'III', t: ['T4a'], n: ['N1', 'N2', 'N3*'] }, { stage: 'III', t: ['T3'], n: ['N2', 'N3*'] },
        { stage: 'III', t: ['T2'], n: ['N3*'] }, { stage: 'II', t: ['T4a'], n: ['N0'] }, { stage: 'II', t: ['T3'], n: ['N0', 'N1'] }, { stage: 'II', t: ['T2'], n: ['N1', 'N2'] },
        { stage: 'II', t: ['T1*'], n: ['N2', 'N3*'] }, { stage: 'I', t: ['T2'], n: ['N0'] }, { stage: 'I', t: ['T1*'], n: ['N0', 'N1'] }] } },
    { id: 'hcc', name: 'Liver HCC', edition: 'AJCC 8th', match: 'hepatocellular|HCC\\b|hepatoma',
      t: [['T1a', 'solitary ≤2 cm'], ['T1b', 'solitary >2 cm, no vascular invasion'], ['T2', 'solitary >2 cm with vascular invasion, or multiple none >5 cm'],
        ['T3', 'multiple, at least one >5 cm'], ['T4', 'major portal / hepatic vein branch, adjacent organ (not GB), visceral peritoneum perforation']],
      n: N01, m: M01,
      rules: [{ stage: 'IVB', m: ['M1'] }, { stage: 'IVA', n: ['N1'] }, { stage: 'IIIB', t: ['T4'] }, { stage: 'IIIA', t: ['T3'] }, { stage: 'II', t: ['T2'] }, { stage: 'IB', t: ['T1b'] }, { stage: 'IA', t: ['T1a'] }] },
    one('bclc', 'Liver HCC — BCLC', 'BCLC 2022', 'BCLC', 'BCLC stage', 'BCLC', [
      ['0', 'very early: single ≤2 cm, PS 0, preserved liver function'], ['A', 'early: single, or 2–3 nodules ≤3 cm, PS 0'], ['B', 'intermediate: multinodular, PS 0'],
      ['C', 'advanced: portal invasion and/or extrahepatic spread, PS 1–2'], ['D', 'end-stage liver function, PS 3–4']], { stageRe: '\\b(?:BCLC\\s+)?stage\\s+[0A-D](?![\\w])' }),
    { id: 'chol-ih', name: 'Bile duct — intrahepatic', edition: 'AJCC 8th', match: 'intrahepatic|cholangio|bile duct',
      t: [['Tis', 'carcinoma in situ'], ['T1a', 'solitary ≤5 cm, no vascular invasion'], ['T1b', 'solitary >5 cm, no vascular invasion'], ['T2', 'intrahepatic vascular invasion, or multiple tumors'],
        ['T3', 'perforates visceral peritoneum'], ['T4', 'local extrahepatic structures']], n: N01, m: M01,
      rules: [{ stage: 'IV', m: ['M1'] }, { stage: 'IIIB', n: ['N1'] }, { stage: 'IIIB', t: ['T4'] }, { stage: 'IIIA', t: ['T3'] }, { stage: 'II', t: ['T2'] }, { stage: 'IB', t: ['T1b'] },
        { stage: 'IA', t: ['T1a'] }, { stage: '0', t: ['Tis'] }] },
    { id: 'chol-ph', name: 'Bile duct — perihilar', edition: 'AJCC 8th', match: 'perihilar|hilar cholangio|klatskin',
      t: [['Tis', 'carcinoma in situ / high-grade dysplasia'], ['T1', 'confined to bile duct (up to muscle / fibrous layer)'], ['T2a', 'beyond duct wall into adipose tissue'],
        ['T2b', 'adjacent hepatic parenchyma'], ['T3', 'unilateral portal vein or hepatic artery branches'], ['T4', 'main / bilateral portal vein, common hepatic artery, or 2nd-order radicals + contralateral vessel']],
      n: [['N0', 'no regional node'], ['N1', '1–3 nodes'], ['N2', '≥4 nodes']], m: M01,
      rules: [{ stage: 'IVB', m: ['M1'] }, { stage: 'IVA', n: ['N2'] }, { stage: 'IIIC', n: ['N1'] }, { stage: 'IIIB', t: ['T4'] }, { stage: 'IIIA', t: ['T3'] }, { stage: 'II', t: ['T2*'] },
        { stage: 'I', t: ['T1'] }, { stage: '0', t: ['Tis'] }] },
    { id: 'chol-d', name: 'Bile duct — distal', edition: 'AJCC 8th', match: 'distal (?:bile|cholangio|CBD)|common bile duct|CBD\\b',
      t: [['Tis', 'carcinoma in situ / high-grade dysplasia'], ['T1', 'depth <5 mm'], ['T2', 'depth 5–12 mm'], ['T3', 'depth >12 mm'], ['T4', 'celiac axis, SMA and/or common hepatic artery']],
      n: [['N0', 'no regional node'], ['N1', '1–3 nodes'], ['N2', '≥4 nodes']], m: M01,
      rules: [{ stage: 'IV', m: ['M1'] }, { stage: 'IIIB', t: ['T4'] }, { stage: 'IIIA', n: ['N2'] }, { stage: 'IIB', t: ['T3'] }, { stage: 'IIB', t: ['T2'], n: ['N1'] },
        { stage: 'IIA', t: ['T2'] }, { stage: 'IIA', n: ['N1'] }, { stage: 'I', t: ['T1'] }, { stage: '0', t: ['Tis'] }] },
    { id: 'pancreas', name: 'Pancreas (exocrine)', edition: 'AJCC 8th', match: 'pancrea',
      t: [['Tis', 'carcinoma in situ (HG PanIN / IPMN)'], ['T1a', '≤0.5 cm'], ['T1b', '>0.5 to <1 cm'], ['T1c', '1–2 cm'], ['T2', '>2–4 cm'], ['T3', '>4 cm'],
        ['T4', 'celiac axis, SMA and/or common hepatic artery']],
      n: [['N0', 'no regional node'], ['N1', '1–3 nodes'], ['N2', '≥4 nodes']], m: M01,
      rules: [{ stage: 'IV', m: ['M1'] }, { stage: 'III', t: ['T4'] }, { stage: 'III', n: ['N2'] }, { stage: 'IIB', n: ['N1'] }, { stage: 'IIA', t: ['T3'] }, { stage: 'IB', t: ['T2'] },
        { stage: 'IA', t: ['T1*'] }, { stage: '0', t: ['Tis'] }] },
    { id: 'colorectal', name: 'Colon / rectum', edition: 'AJCC 8th', match: 'rect|colon|colorectal|sigmoid|cec(?:um|al)|caecum',
      t: [['Tis', 'intramucosal (lamina propria)'], ['T1', 'submucosa'], ['T2', 'muscularis propria'], ['T3', 'into pericolorectal tissue'], ['T4a', 'through visceral peritoneum'],
        ['T4b', 'invades / adheres to adjacent organs or structures']],
      n: [['N0', 'no regional node'], ['N1a', '1 node'], ['N1b', '2–3 nodes'], ['N1c', 'tumor deposits, no positive node'], ['N2a', '4–6 nodes'], ['N2b', '≥7 nodes']],
      m: [['M0', 'no distant metastasis'], ['M1a', 'one site / organ, no peritoneum'], ['M1b', '≥2 sites / organs, no peritoneum'], ['M1c', 'peritoneal surface ± other sites']],
      rules: [{ stage: 'IVC', m: ['M1c'] }, { stage: 'IVB', m: ['M1b'] }, { stage: 'IVA', m: ['M1a'] },
        { stage: 'IIIC', t: ['T4b'], n: ['N1*', 'N2*'] }, { stage: 'IIIC', t: ['T3', 'T4a'], n: ['N2b'] }, { stage: 'IIIC', t: ['T4a'], n: ['N2a'] },
        { stage: 'IIIB', t: ['T1', 'T2'], n: ['N2b'] }, { stage: 'IIIB', t: ['T2', 'T3'], n: ['N2a'] }, { stage: 'IIIB', t: ['T3', 'T4a'], n: ['N1*'] },
        { stage: 'IIIA', t: ['T1'], n: ['N2a'] }, { stage: 'IIIA', t: ['T1', 'T2'], n: ['N1*'] },
        { stage: 'IIC', t: ['T4b'] }, { stage: 'IIB', t: ['T4a'] }, { stage: 'IIA', t: ['T3'] }, { stage: 'I', t: ['T1', 'T2'] }, { stage: '0', t: ['Tis'] }] },
    { id: 'anus', name: 'Anus', edition: 'AJCC V9', match: '\\banus\\b|\\banal (?:canal|margin|squamous|SCC|cancer|carcinoma)',
      t: [['T1', '≤2 cm'], ['T2', '>2–5 cm'], ['T3', '>5 cm'], ['T4', 'invades adjacent organ (vagina, urethra, bladder); not rectal wall / skin / sphincter']],
      n: [['N0', 'no regional node'], ['N1a', 'inguinal, mesorectal, superior rectal, internal iliac, obturator'], ['N1b', 'external iliac'], ['N1c', 'external iliac + any N1a']], m: M01,
      rules: [{ stage: 'IV', m: ['M1'] }, { stage: 'IIIC', t: ['T4'], n: ['N1*'] }, { stage: 'IIIB', t: ['T4'] }, { stage: 'IIIA', t: ['T3'] }, { stage: 'IIB', n: ['N1*'] },
        { stage: 'IIA', t: ['T2'] }, { stage: 'I', t: ['T1'] }] },

    // ---------- 泌尿 ----------
    { id: 'bladder', name: 'Bladder', edition: 'AJCC 8th', match: 'bladder|urothelial',
      t: [['Ta', 'noninvasive papillary'], ['Tis', 'flat carcinoma in situ'], ['T1', 'lamina propria'], ['T2a', 'inner half muscularis propria'], ['T2b', 'outer half muscularis propria'],
        ['T3a', 'perivesical tissue, microscopic'], ['T3b', 'perivesical tissue, macroscopic'], ['T4a', 'prostatic stroma, seminal vesicle, uterus, vagina'], ['T4b', 'pelvic wall, abdominal wall']],
      n: [['N0', 'no regional node'], ['N1', 'single node in true pelvis'], ['N2', 'multiple nodes in true pelvis'], ['N3', 'common iliac node(s)']],
      m: [['M0', 'no distant metastasis'], ['M1a', 'nodes beyond common iliac'], ['M1b', 'non-nodal distant']],
      rules: [{ stage: 'IVB', m: ['M1b'] }, { stage: 'IVA', m: ['M1a'] }, { stage: 'IVA', t: ['T4b'] }, { stage: 'IIIB', n: ['N2', 'N3'] }, { stage: 'IIIA', n: ['N1'] },
        { stage: 'IIIA', t: ['T3*', 'T4a'] }, { stage: 'II', t: ['T2*'] }, { stage: 'I', t: ['T1'] }, { stage: '0is', t: ['Tis'] }, { stage: '0a', t: ['Ta'] }] },
    { id: 'kidney', name: 'Kidney (RCC)', edition: 'AJCC 8th', match: 'renal cell|kidney|RCC\\b',
      t: [['T1a', '≤4 cm, limited to kidney'], ['T1b', '>4–7 cm'], ['T2a', '>7–10 cm'], ['T2b', '>10 cm, limited to kidney'],
        ['T3a', 'renal vein / segmental branches, pelvicalyceal system, perirenal or sinus fat'], ['T3b', 'IVC below diaphragm'], ['T3c', 'IVC above diaphragm or IVC wall'],
        ['T4', 'beyond Gerota fascia incl. contiguous ipsilateral adrenal']], n: N01, m: M01,
      rules: [{ stage: 'IV', m: ['M1'] }, { stage: 'IV', t: ['T4'] }, { stage: 'III', n: ['N1'] }, { stage: 'III', t: ['T3*'] }, { stage: 'II', t: ['T2*'] }, { stage: 'I', t: ['T1*'] }] },
    { id: 'testis', name: 'Testis (germ cell)', edition: 'AJCC 8th', match: 'testi|seminoma|germ cell', prefix: 'p', inline: ['s'],
      t: [['Tis', 'germ cell neoplasia in situ'], ['T1', 'limited to testis, no LVI'], ['T2', 'LVI, or hilar soft tissue, epididymis, visceral mesothelium'], ['T3', 'spermatic cord'], ['T4', 'scrotum']],
      n: [['N0', 'no regional node'], ['N1', 'node mass ≤2 cm'], ['N2', 'node mass >2–5 cm'], ['N3', 'node mass >5 cm']],
      m: [['M0', 'no distant metastasis'], ['M1a', 'non-retroperitoneal node or lung'], ['M1b', 'non-pulmonary visceral']],
      cols: [{ key: 's', title: 'S（腫瘤指數）', opts: [['S0', 'markers normal'], ['S1', 'LDH <1.5×ULN, hCG <5,000, AFP <1,000'], ['S2', 'LDH 1.5–10×ULN, or hCG 5,000–50,000, or AFP 1,000–10,000'],
        ['S3', 'LDH >10×ULN, or hCG >50,000, or AFP >10,000']] }],
      rules: [{ stage: 'IIIC', m: ['M1b'] }, { stage: 'IIIC', s: ['S3'], m: ['M1a'] }, { stage: 'IIIC', s: ['S3'], n: ['N1', 'N2', 'N3'] }, { stage: 'IIIB', s: ['S2'], m: ['M1a'] },
        { stage: 'IIIB', s: ['S2'], n: ['N1', 'N2', 'N3'] }, { stage: 'IIIA', m: ['M1a'] }, { stage: 'IS', n: ['N0'], s: ['S1', 'S2', 'S3'] }, { stage: 'IIC', n: ['N3'] },
        { stage: 'IIB', n: ['N2'] }, { stage: 'IIA', n: ['N1'] }, { stage: 'IB', t: ['T2', 'T3', 'T4'] }, { stage: 'IA', t: ['T1'] }, { stage: '0', t: ['Tis'] }] },
    { id: 'penis', name: 'Penis', edition: 'AJCC 8th', match: 'penile|penis',
      t: [['Tis', 'PeIN'], ['Ta', 'noninvasive localized SCC'], ['T1a', 'subepithelial invasion, no LVI / PNI, not high grade'], ['T1b', 'subepithelial invasion with LVI / PNI or high grade'],
        ['T2', 'corpus spongiosum'], ['T3', 'corpora cavernosa'], ['T4', 'adjacent structures (scrotum, prostate, pubic bone)']],
      n: [['N0', 'no palpable / enlarged inguinal node'], ['N1', 'palpable mobile unilateral inguinal node'], ['N2', 'palpable mobile ≥2 unilateral or bilateral inguinal nodes'],
        ['N3', 'fixed inguinal mass or pelvic lymphadenopathy']], m: M01,
      p: { n: [['N0', 'no lymph node metastasis'], ['N1', '≤2 unilateral inguinal, no ENE'], ['N2', '≥3 unilateral or bilateral inguinal, no ENE'], ['N3', 'ENE, or pelvic node(s)']] },
      rules: [{ stage: 'IV', m: ['M1'] }, { stage: 'IV', n: ['N3'] }, { stage: 'IV', t: ['T4'] }, { stage: 'IIIB', n: ['N2'] }, { stage: 'IIIA', n: ['N1'] }, { stage: 'IIB', t: ['T3'] },
        { stage: 'IIA', t: ['T1b', 'T2'] }, { stage: 'I', t: ['T1a'] }, { stage: '0a', t: ['Ta'] }, { stage: '0is', t: ['Tis'] }] },

    // ---------- 婦科（FIGO） ----------
    one('uterine-sarcoma', 'Uterine leiomyosarcoma / ESS', 'FIGO', 'leiomyosarcoma|stromal sarcoma|uterine sarcoma', 'FIGO stage', 'FIGO', [
      ['IA', 'limited to uterus, ≤5 cm'], ['IB', 'limited to uterus, >5 cm'], ['IIA', 'adnexa'], ['IIB', 'other pelvic tissue'], ['IIIA', 'abdominal tissue, one site'],
      ['IIIB', 'abdominal tissue, >1 site'], ['IIIC', 'pelvic and/or para-aortic nodes'], ['IVA', 'bladder and/or rectum'], ['IVB', 'distant metastasis']]),
    one('adenosarcoma', 'Uterine adenosarcoma', 'FIGO', 'adenosarcoma', 'FIGO stage', 'FIGO', [
      ['IA', 'endometrium / endocervix, no myometrial invasion'], ['IB', '≤ half myometrium'], ['IC', '> half myometrium'], ['IIA', 'adnexa'], ['IIB', 'other pelvic tissue'],
      ['IIIA', 'abdominal tissue, one site'], ['IIIB', 'abdominal tissue, >1 site'], ['IIIC', 'pelvic and/or para-aortic nodes'], ['IVA', 'bladder and/or rectum'], ['IVB', 'distant metastasis']]),
    one('cervix', 'Cervix', 'FIGO 2018 / AJCC V9', 'cervix|cervical (?:squamous|SCC|cancer|carcinoma|adeno)', 'FIGO stage', 'FIGO', [
      ['IA1', 'stromal invasion ≤3 mm'], ['IA2', 'stromal invasion >3–5 mm'], ['IB1', '>5 mm invasion, ≤2 cm'], ['IB2', '>2–4 cm'], ['IB3', '>4 cm, confined to cervix'],
      ['IIA1', 'upper 2/3 vagina, no parametrium, ≤4 cm'], ['IIA2', 'upper 2/3 vagina, no parametrium, >4 cm'], ['IIB', 'parametrium, not to pelvic wall'],
      ['IIIA', 'lower 1/3 vagina, not pelvic wall'], ['IIIB', 'pelvic wall and/or hydronephrosis / nonfunctioning kidney'],
      ['IIIC1r', 'pelvic nodes (imaging)'], ['IIIC1p', 'pelvic nodes (pathology)'], ['IIIC2r', 'para-aortic nodes (imaging)'], ['IIIC2p', 'para-aortic nodes (pathology)'],
      ['IVA', 'bladder / rectal mucosa (biopsy-proven)'], ['IVB', 'distant organs']]),
    one('endometrium', 'Endometrium (FIGO 2009 / AJCC 8th)', 'FIGO 2009', 'FIGO 2009', 'FIGO stage', 'FIGO', [
      ['IA', '<50% myometrial invasion'], ['IB', '≥50% myometrial invasion'], ['II', 'cervical stroma'], ['IIIA', 'serosa and/or adnexa'], ['IIIB', 'vagina and/or parametrium'],
      ['IIIC1', 'pelvic nodes'], ['IIIC2', 'para-aortic nodes ± pelvic'], ['IVA', 'bladder and/or bowel mucosa'], ['IVB', 'distant, incl. intra-abdominal and/or inguinal nodes']]),
    one('endometrium-2023', 'Endometrium (FIGO 2023)', 'FIGO 2023', 'endometri|uterine (?:cancer|carcinoma|corpus)|corpus uteri|uterus', 'FIGO stage', 'FIGO 2023', [
      ['IA1', 'non-aggressive, limited to polyp or endometrium'], ['IA2', 'non-aggressive, <50% myometrium, no / focal LVSI'], ['IA3', 'low-grade endometrioid limited to uterus and ovary'],
      ['IB', 'non-aggressive, ≥50% myometrium, no / focal LVSI'], ['IC', 'aggressive histology limited to polyp or endometrium'], ['IIA', 'non-aggressive, cervical stroma'],
      ['IIB', 'non-aggressive, substantial LVSI'], ['IIC', 'aggressive histology with any myometrial invasion'], ['IIIA1', 'ovary / fallopian tube (not IA3)'], ['IIIA2', 'uterine subserosa / serosa'],
      ['IIIB1', 'vagina and/or parametrium'], ['IIIB2', 'pelvic peritoneum'], ['IIIC1i', 'pelvic nodes, micrometastasis'], ['IIIC1ii', 'pelvic nodes, macrometastasis'],
      ['IIIC2i', 'para-aortic nodes, micrometastasis'], ['IIIC2ii', 'para-aortic nodes, macrometastasis'], ['IVA', 'bladder / bowel mucosa'], ['IVB', 'abdominal peritoneum beyond pelvis'],
      ['IVC', 'distant, incl. nodes above renal vessels'], ['IAmPOLEmut', 'POLE-mutant, confined to corpus or cervical extension'], ['IICmp53abn', 'p53-abnormal, confined to corpus with myometrial invasion']]),
    one('ovary', 'Ovary / tube / peritoneum', 'FIGO 2014', 'ovar|fallopian|primary peritoneal', 'FIGO stage', 'FIGO', [
      ['IA', 'one ovary / tube, capsule intact'], ['IB', 'both ovaries / tubes, capsules intact'], ['IC1', 'surgical spill'], ['IC2', 'capsule ruptured before surgery or surface tumor'],
      ['IC3', 'malignant ascites / washings'], ['IIA', 'uterus / tubes / ovaries'], ['IIB', 'other pelvic intraperitoneal tissue'], ['IIIA1(i)', 'retroperitoneal nodes ≤10 mm'],
      ['IIIA1(ii)', 'retroperitoneal nodes >10 mm'], ['IIIA2', 'microscopic extrapelvic peritoneum ± nodes'], ['IIIB', 'macroscopic peritoneum ≤2 cm'],
      ['IIIC', 'macroscopic peritoneum >2 cm (incl. liver / spleen capsule)'], ['IVA', 'pleural effusion, cytology +'], ['IVB', 'parenchymal / extra-abdominal metastasis, distant nodes']]),
    one('vulva', 'Vulva', 'FIGO 2021 / AJCC V9', 'vulva', 'FIGO stage', 'FIGO', [
      ['IA', '≤2 cm and stromal invasion ≤1 mm'], ['IB', '>2 cm or stromal invasion >1 mm'], ['II', 'lower 1/3 urethra / vagina / anus, nodes negative'],
      ['IIIA', 'upper 2/3 urethra / vagina, bladder / rectal mucosa, or nodes ≤5 mm'], ['IIIB', 'regional nodes >5 mm'], ['IIIC', 'regional nodes with extracapsular spread'],
      ['IVA', 'fixed to pelvic bone, or fixed / ulcerated regional nodes'], ['IVB', 'distant metastasis']]),
    one('vagina', 'Vagina', 'FIGO', 'vagina', 'FIGO stage', 'FIGO', [
      ['I', 'limited to vaginal wall'], ['II', 'subvaginal tissue, not to pelvic wall'], ['III', 'to pelvic wall'],
      ['IVA', 'bladder / rectal mucosa, or beyond true pelvis'], ['IVB', 'distant organs']]),

    // ---------- 肉瘤 ----------
    { id: 'sarcoma-rp', name: 'Soft tissue sarcoma — retroperitoneum', edition: 'AJCC 8th', match: 'retroperitone',
      t: [['T1', '≤5 cm'], ['T2', '>5–10 cm'], ['T3', '>10–15 cm'], ['T4', '>15 cm']], n: N01, m: M01,
      cols: [{ key: 'g', title: 'FNCLCC grade', opts: [['GX', 'grade not assessed', ', FNCLCC grade X'], ['G1', 'score 2–3', ', FNCLCC grade 1'], ['G2', 'score 4–5', ', FNCLCC grade 2'], ['G3', 'score 6–8', ', FNCLCC grade 3']] }],
      rules: [{ stage: 'IV', m: ['M1'] }, { stage: 'IIIB', n: ['N1'] }, { stage: 'IIIB', t: ['T3', 'T4'], g: ['G2', 'G3'] }, { stage: 'IIIA', t: ['T2'], g: ['G2', 'G3'] },
        { stage: 'II', t: ['T1'], g: ['G2', 'G3'] }, { stage: 'IB', t: ['T2', 'T3', 'T4'] }, { stage: 'IA', t: ['T1'] }] },
    { id: 'sarcoma', name: 'Soft tissue sarcoma — trunk / extremity', edition: 'AJCC 8th', match: 'sarcoma',
      t: [['T1', '≤5 cm'], ['T2', '>5–10 cm'], ['T3', '>10–15 cm'], ['T4', '>15 cm']], n: N01, m: M01,
      cols: [{ key: 'g', title: 'FNCLCC grade', opts: [['GX', 'grade not assessed', ', FNCLCC grade X'], ['G1', 'score 2–3', ', FNCLCC grade 1'], ['G2', 'score 4–5', ', FNCLCC grade 2'], ['G3', 'score 6–8', ', FNCLCC grade 3']] }],
      rules: [{ stage: 'IV', m: ['M1'] }, { stage: 'IV', n: ['N1'] }, { stage: 'IIIB', t: ['T3', 'T4'], g: ['G2', 'G3'] }, { stage: 'IIIA', t: ['T2'], g: ['G2', 'G3'] },
        { stage: 'II', t: ['T1'], g: ['G2', 'G3'] }, { stage: 'IB', t: ['T2', 'T3', 'T4'] }, { stage: 'IA', t: ['T1'] }] },

    // ---------- 血液 ----------
    { id: 'hodgkin', name: 'Hodgkin lymphoma (Lugano)', edition: 'Lugano', match: '(?<!non[- ])hodgkin', label: 'Lugano stage',
      cols: [
        { key: 's', title: 'Stage', opts: [['I', 'single nodal region / lymphoid structure'], ['IE', 'single extralymphatic site, no nodes'], ['II', '≥2 nodal regions, same side of diaphragm'],
          ['IIE', 'contiguous extralymphatic extension, same side'], ['III', 'nodes both sides of diaphragm, or above + spleen'], ['IV', 'diffuse / noncontiguous extralymphatic organ']] },
        { key: 'b', title: 'B symptoms', opts: [['A', 'no B symptoms'], ['B', 'fever >38 °C, drenching night sweats, weight loss >10% / 6 mo']] },
        { key: 'bulky', title: 'Bulky', optional: true, opts: [['bulky', 'mediastinal mass >1/3 thoracic diameter or >10 cm', ', bulky']] }],
      stageFrom: ['s', 'b'] },
    { id: 'nhl', name: 'Non-Hodgkin lymphoma (Lugano)', edition: 'Lugano', match: 'lymphoma|DLBCL|MALT', label: 'Lugano stage',
      cols: [
        { key: 's', title: 'Stage', opts: [['I', 'single nodal region / lymphoid structure'], ['IE', 'single extralymphatic site, no nodes'], ['II', '≥2 nodal regions, same side of diaphragm'],
          ['IIE', 'contiguous extralymphatic extension, same side'], ['III', 'nodes both sides of diaphragm, or above + spleen'], ['IV', 'diffuse / noncontiguous extralymphatic organ']] },
        { key: 'bulky', title: 'Bulky', optional: true, opts: [['bulky', 'size cutoff by histology (FL ~6 cm; DLBCL 10 cm recommended)', ', bulky']] }],
      stageFrom: ['s'] },
    { id: 'myeloma', name: 'Multiple myeloma (R-ISS)', edition: 'R-ISS', match: 'myeloma', label: 'R-ISS', stageRe: '\\bR-ISS\\s*(?:stage\\s*)?I{1,3}(?![\\w])',
      cols: [
        { key: 'iss', title: 'ISS', opts: [['ISS I', 'β2M <3.5 mg/L and albumin ≥3.5 g/dL', ''], ['ISS II', 'neither I nor III', ''], ['ISS III', 'β2M ≥5.5 mg/L', '']] },
        { key: 'ca', title: 'FISH', opts: [['standard', 'no high-risk abnormality', ''], ['high', 'del(17p), t(4;14) and/or t(14;16)', '']] },
        { key: 'ldh', title: 'LDH', opts: [['normal', '≤ upper limit of normal', ''], ['high', '> upper limit of normal', '']] }],
      rules: [{ stage: 'I', iss: ['ISS I'], ca: ['standard'], ldh: ['normal'] }, { stage: 'III', iss: ['ISS III'], ca: ['high'] }, { stage: 'III', iss: ['ISS III'], ldh: ['high'] }, { stage: 'II' }] },

    // ---------- 中樞神經 ----------
    one('cns', 'CNS tumor (WHO grade)', 'WHO CNS5', 'glioma|glioblastoma|astrocytoma|oligodendro|ependymoma|meningioma|medulloblastoma', 'WHO grade', 'WHO grade',
      [['1', 'grade 1'], ['2', 'grade 2'], ['3', 'grade 3'], ['4', 'grade 4']], { stageRe: '\\b(?:CNS\\s+)?WHO grade\\s*[1-4IV]+(?![\\w])' }),

    // ---------- 沒有分期系統 ----------
    { id: 'none-meta', name: '轉移 / 壓迫（無分期）', match: 'metasta|cord compression|MSCC', none: '轉移病灶與脊髓壓迫沒有 TNM 分期，Dx 請寫原發癌別與轉移部位。' },
    { id: 'none-plasma', name: 'Solitary plasmacytoma（無分期）', match: 'plasmacytoma', none: '孤立性漿細胞瘤沒有 TNM 分期。' },
  ];

  // 癌別判斷的順序（越前面越優先，例如 NPC 要排在口咽前面、轉移排最後）
  const ORDER = ['prostate', 'breast', 'npc', 'opc-hpv', 'opc', 'hypopharynx', 'supraglottis', 'subglottis', 'glottis', 'sinonasal-max', 'sinonasal-eth', 'salivary',
    'thyroid-mtc', 'thyroid-atc', 'thyroid', 'oral', 'melanoma', 'skin-scc', 'thymus', 'meso', 'sclc', 'lung', 'esoph-scc', 'esoph-ac', 'stomach', 'bclc', 'hcc',
    'chol-ph', 'chol-d', 'chol-ih', 'pancreas', 'colorectal', 'anus', 'bladder', 'kidney', 'testis', 'penis', 'uterine-sarcoma', 'adenosarcoma', 'cervix',
    'endometrium-2023', 'endometrium', 'ovary', 'vulva', 'vagina', 'sarcoma-rp', 'sarcoma', 'hodgkin', 'nhl', 'myeloma', 'cns', 'none-meta', 'none-plasma'];

  const clone = (x) => JSON.parse(JSON.stringify(x));
  const lungSite = BASE.find((s) => s.id === 'lung');
  const SCLC = { ...clone(lungSite), id: 'sclc', name: 'Lung (SCLC)', match: 'small cell lung|SCLC|small cell carcinoma|small cell cancer',
    cols: [{ key: 'extent', title: 'LS / ES', optional: true, opts: [['LS', 'limited: one hemithorax ± mediastinal / supraclavicular nodes, one tolerable RT field', ', limited stage'],
      ['ES', 'extensive: beyond LS, incl. M1 / malignant effusion', ', extensive stage']] }] };
  const ALL = [...BASE, ...MORE, SCLC];
  const DEFAULT_SITES = ORDER.map((id) => ALL.find((s) => s.id === id));
  const DEFAULT_JSON = JSON.stringify(DEFAULT_SITES, null, 1);

  /** 設定裡的分期表（JSON 文字；空白 = 內建）→ 陣列；格式不對丟出錯誤訊息 */
  function parseSites(text) {
    if (!String(text || '').trim()) return clone(DEFAULT_SITES);
    const sites = JSON.parse(text);
    if (!Array.isArray(sites)) throw new Error('分期表必須是陣列');
    const pair = (x) => Array.isArray(x) && typeof x[0] === 'string';
    for (const s of sites) {
      if (!s || !s.id || !s.name) throw new Error('每個癌別都要有 id 與 name');
      if (s.none) continue;
      for (const k of ['t', 'n', 'm']) if (s[k] !== undefined && !(Array.isArray(s[k]) && s[k].every(pair))) throw new Error(s.name + ' 的 ' + k.toUpperCase() + ' 格式不對');
      if (s.cols !== undefined && !(Array.isArray(s.cols) && s.cols.every((c) => c && c.key && Array.isArray(c.opts) && c.opts.every(pair)))) throw new Error(s.name + ' 的 cols 格式不對');
      if (!s.t && !s.cols) throw new Error(s.name + ' 沒有可勾選的欄位');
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

  /**
   * 依前綴換成那一套定義：p／rp 用 site.p，yp 用 site.yp（沒有就用 site.p），yc 用 site.yc；
   * 沒定義的部分沿用臨床。例如攝護腺 pT 沒有 T1、乳癌 pN 依顆數、食道病理期別要 grade。
   */
  function kindOf(prefix) {
    const x = String(prefix || 'c').toLowerCase();
    return x === 'yp' ? 'yp' : x === 'yc' ? 'yc' : /^r?p$/.test(x) ? 'p' : 'c';
  }
  function forPrefix(site, prefix) {
    if (!site || site.none) return site;
    const k = kindOf(prefix);
    const over = k === 'yp' ? site.yp || site.p : k === 'p' ? site.p : k === 'yc' ? site.yc : null;
    if (!over) return site;
    return { ...site, ...over, p: site.p, yp: site.yp, yc: site.yc, variant: k === 'yp' && !site.yp ? 'p' : k };
  }

  /** 勾選欄位：TNM 三欄＋額外欄位（給 prefix 就用那一套定義） */
  function colsOf(site, prefix) {
    if (!site || site.none) return [];
    if (prefix !== undefined) site = forPrefix(site, prefix);
    const out = [];
    if (site.t) {
      out.push({ key: 't', title: 'T', opts: site.t }, { key: 'n', title: 'N', opts: site.n || [], hint: site.nHint }, { key: 'm', title: 'M', opts: site.m || [] });
    }
    return out.concat(site.cols || []);
  }

  const hit = (list, code) => !!code && list.some((p) => (p.endsWith('*') ? code.startsWith(p.slice(0, -1)) : p === code));
  const SKIP = new Set(['stage', 'gg', 'psaMin', 'psaMax', 'need']);

  function rulesOf(site) {
    const out = [...(site.rules || [])];
    const g = site.grid;
    if (g && g.rows) for (const [t, row] of Object.entries(g.rows)) row.forEach((stage, i) => out.push({ stage, t: [t], n: [g.n[i]], m: [g.m || 'M0'] }));
    return out;
  }

  const numOrNull = (v) => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));

  /**
   * 算期別：sel = { t, n, m, psa, gleason, …其他欄位 }
   * 回傳 { stage, need }：stage 是 null 代表無法判定；need 列出缺的項目
   */
  function computeStage(site, sel) {
    sel = sel || {};
    if (!site || site.none) return { stage: null, need: [] };
    site = forPrefix(site, sel.prefix);
    const missing = colsOf(site).filter((c) => !c.optional && !sel[c.key]).map((c) => c.title);
    if (missing.length) return { stage: null, need: missing };
    if (site.stageFrom) return { stage: site.stageFrom.map((k) => sel[k] || '').join(''), need: [] };
    const psa = numOrNull(sel.psa);
    const gg = gradeGroup(sel.gleason);
    for (const r of rulesOf(site)) {
      let ok = true;
      for (const [k, v] of Object.entries(r)) if (!SKIP.has(k) && Array.isArray(v) && !hit(v, sel[k])) { ok = false; break; }
      if (!ok) continue;
      if (r.need) return { stage: null, need: r.need };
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

  // ---------------- NCCN 攝護腺風險分組（Version 2.2026：已無 very low） ----------------
  const RISK_LABEL = { low: 'low', fir: 'favorable intermediate', uir: 'unfavorable intermediate', int: 'intermediate', high: 'high', vhigh: 'very high' };
  function riskExact(t, gg, psa, coresPct) {
    const t34 = /^T[34]/.test(t);
    const veryHigh = [t34, gg >= 4, psa > 40].filter(Boolean).length >= 2;
    if (veryHigh) return 'vhigh';
    if (t34 || gg >= 4 || psa > 20) return 'high';
    const irf = [/^T2[bc]/.test(t), gg === 2 || gg === 3, psa >= 10 && psa <= 20].filter(Boolean).length;
    if (!irf) return 'low';
    if (irf >= 2 || gg === 3) return 'uir';
    if (coresPct == null) return 'int';
    return coresPct >= 50 ? 'uir' : 'fir';
  }
  /** 臨床局限（N0 M0）才分組；PSA／Gleason 沒填時，結果不受影響才給答案 */
  function computeRisk(site, sel) {
    // NCCN 風險分組用治療前的臨床分期；病理（p／yp）或治療後（yc）不分組
    if (!site || site.risk !== 'nccn-prostate' || !sel || kindOf(sel.prefix) !== 'c' || !sel.t || sel.n !== 'N0' || sel.m !== 'M0') return { risk: null, need: [] };
    const psa = numOrNull(sel.psa);
    const gg = gradeGroup(sel.gleason);
    const pos = numOrNull(sel.coresPos), tot = numOrNull(sel.coresTotal);
    const pct = pos != null && tot ? (pos / tot) * 100 : null;
    const psas = psa == null ? [5, 15, 30, 50] : [psa];
    const ggs = gg == null ? [1, 2, 3, 4, 5] : [gg];
    const seen = new Set();
    for (const p of psas) for (const g of ggs) seen.add(riskExact(sel.t, g, p, pct));
    if (seen.size > 1) return { risk: null, need: [psa == null && 'PSA', gg == null && 'Gleason'].filter(Boolean) };
    const r = [...seen][0];
    return { risk: RISK_LABEL[r], need: r === 'int' ? ['陽性針數／總針數'] : [] };
  }

  // ---------------- 乳癌預後分期（AJCC 第 8 版） ----------------
  const PROG_KIND = (prefix) => { const x = String(prefix || 'c').toLowerCase(); return x === 'c' ? 'c' : x === 'p' ? 'p' : null; };
  const PROG_LABEL = { c: 'clinical prognostic stage', p: 'pathological prognostic stage' };
  /** TNM → 預後表的組別（0–4）；表上沒有的組合回傳 -1 */
  function progGroup(t, n) {
    const T = String(t || ''), N = String(n || '');
    if (/^N3/.test(N) || /^T4/.test(T)) return 4;
    if (/^N2/.test(N)) return /^T[0-3]/.test(T) ? 3 : -1;
    const n1 = /^N1(?!mi)/.test(N), mi = N === 'N1mi', n0 = N === 'N0';
    if (T === 'T3') return n1 || mi ? 3 : n0 ? 2 : -1;
    if (T === 'T2') return n1 || mi ? 2 : n0 ? 1 : -1;
    if (T === 'T0' || /^T1/.test(T)) {
      if (n1) return 1;
      if (mi || (n0 && T !== 'T0')) return 0;
    }
    return -1;
  }
  /**
   * 臨床（c）或病理（p）預後分期：yp／yc／r 前綴不給（AJCC：術前治療後不分預後期別）。
   * 回傳 { stage, label, need }；need 列出缺的 grade／ER／PR／HER2。
   */
  function computePrognostic(site, sel) {
    sel = sel || {};
    const k = PROG_KIND(sel.prefix);
    if (!site || site.prog !== 'breast-ajcc8' || !k || !site.progTable || !site.progTable[k] || !sel.t || !sel.n || !sel.m) return { stage: null, label: '', need: [] };
    const label = PROG_LABEL[k];
    if (/^M1/.test(sel.m)) return { stage: 'IV', label, need: [] };
    if (sel.t === 'Tis' && sel.n === 'N0') return { stage: '0', label, need: [] };
    const gi = progGroup(sel.t, sel.n);
    if (gi < 0) return { stage: null, label, need: [] };
    const need = [['g', 'Grade'], ['her2', 'HER2'], ['er', 'ER'], ['pr', 'PR']].filter(([x]) => !sel[x]).map((x) => x[1]);
    // Oncotype DX RS <11：T1–2 N0 M0、ER+、HER2-（PR 不拘）→ 病理預後 IA
    if (k === 'p' && sel.rs === '<11' && /^T[12]/.test(sel.t) && sel.n === 'N0' && sel.er === '+' && sel.her2 === '-') return { stage: 'IA', label, need: [] };
    if (need.length) return { stage: null, label, need };
    const row = String(site.progTable[k][gi][Number(sel.g.slice(1)) - 1] || '').split(/\s+/);
    const idx = (sel.her2 === '+' ? 0 : 4) + (sel.er === '+' ? 0 : 2) + (sel.pr === '+' ? 0 : 1);
    return { stage: row[idx] || null, label, need: [] };
  }

  // Dx 裡原本的 grade／ER／PR／HER2（各種寫法）→ 勾選值；看不出陰陽性的回傳 val: null
  const MARKER = {
    g: /(?<!nuclear\s)(?<![\w-])(?:Nottingham\s+|histologic(?:al)?\s+|SBR\s+)?grade\s*[:：]?\s*(III|II|I|[1-3])(?![\w+])|\bG([1-3])\b/i,
    er: /\bER\s*(?:[:：=]\s*)?(?:\(\s*)?(\+|-|−|positive|negative|pos\b|neg\b|\d{1,3}\s*%)\s*\)?/i,
    pr: /\b(?:PR|PgR)\s*(?:[:：=]\s*)?(?:\(\s*)?(\+|-|−|positive|negative|pos\b|neg\b|\d{1,3}\s*%)\s*\)?/i,
    her2: /\bHER-?2(?:\/neu)?\s*(?:[:：=]\s*)?(?:\(\s*)?(\+|-|−|positive|negative|pos\b|neg\b|(?:IHC\s*)?[0-3]\+?)\s*\)?/i,
  };
  function markerFind(text, key) {
    const m = MARKER[key] && MARKER[key].exec(text);
    if (!m) return null;
    const v = String(m[1] || m[2] || '').trim();
    let val = null;
    if (key === 'g') val = 'G' + ({ I: 1, II: 2, III: 3 }[v.toUpperCase()] || v);
    else if (/^(\+|positive|pos)$/i.test(v)) val = '+';
    else if (/^(-|−|negative|neg)$/i.test(v)) val = '-';
    else if (/%$/.test(v)) val = parseInt(v, 10) >= 1 ? '+' : '-';
    else if (key === 'her2') {
      const score = /([0-3])/.exec(v);
      if (score && score[1] === '3') val = '+';
      else if (score && (score[1] === '0' || score[1] === '1')) val = '-';
      else if (score && score[1] === '2') {
        const ish = /\b(?:FISH|ISH|SISH|CISH|DISH)\b[^,;\n]{0,20}?(not\s+amplified|non-?amplified|negative|\(\s*-\s*\)|-|amplified|positive|\(\s*\+\s*\)|\+)/i.exec(text.slice(m.index));
        if (ish) val = /not|non|neg|-/i.test(ish[1]) ? '-' : '+';
      }
    }
    return { m, val };
  }

  // ---------------- Dx 文字 ----------------
  const ANN = '(\\s*\\([^)]*\\))?';
  const TNM_SRC = '(?<![A-Za-z])(yc|yp|r?c|r?p|c|p|y)?(T(?:is|x|X|a|[0-4](?:mi|[a-d])?))' + ANN + '\\s*(N(?:x|X|[0-3](?:mi|[a-c])?))' + ANN +
    '\\s*(M(?:x|X|b|[01](?:[a-d][12]?)?))' + ANN + '(S[0-3X])?';
  const tnmRe = (g) => new RegExp(TNM_SRC, g || '');
  const VAL = '(?:0(?:is|a)?|[IV]{1,4}[A-E]{0,2}(?:[12](?:ii?|[rp])?)?(?:\\((?:ii?)\\))?(?:m(?:POLEmut|p53abn))?|[1-4][A-Ca-c]?)';
  const STAGE_DEFAULT = '\\b(?:(?:FIGO|Lugano|AJCC)\\s+)?(?<!prognostic\\s)stage\\s+' + VAL + '(?![\\w(])';
  const PROG_RE = { c: /\bclinical\s+prognostic\s+stage\s+(?:0|I[ABC]?|II[ABC]?|III[ABC]?|IV)(?![\w])/i, p: /\bpatholog(?:ic|ical)\s+prognostic\s+stage\s+(?:0|I[ABC]?|II[ABC]?|III[ABC]?|IV)(?![\w])/i };
  const stageRe = (site) => new RegExp(site && site.stageRe ? site.stageRe : STAGE_DEFAULT, 'i');
  const PSA_RE = /\b(iPSA|initial PSA)(\s*[:：=]?\s*)([\d.]+)/i;
  const GS_RE = /\b(GS|Gleason(?:\s+score)?)(\s*[:：=]?\s*)([1-5])\s*\+\s*([1-5])(\s*=\s*\d+)?/i;
  const RISK_RE = /\b(?:very\s+low|low|(?:un)?favou?rable\s+intermediate|intermediate|very\s+high|high)[\s-]+risk(?:\s+group)?/i;
  const ANY_STAGE = [PROG_RE.c, PROG_RE.p, new RegExp(STAGE_DEFAULT, 'i'), /\bR-ISS\s*(?:stage\s*)?I{1,3}(?![\w])/i, /\b(?:CNS\s+)?WHO grade\s*[1-4IV]+(?![\w])/i, /\b(?:BCLC\s+)?stage\s+[0A-D](?![\w])/i];
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  /** 額外欄位寫進 Dx 的文字（空字串 = 不寫，例如年齡、ISS 只用來算期別） */
  function outOf(site, col, code) {
    if ((site.stageFrom || []).includes(col.key) || (site.inline || []).includes(col.key) || ['t', 'n', 'm'].includes(col.key)) return '';
    const o = col.opts.find((x) => x[0] === code);
    if (!o) return '';
    return o.length > 2 ? o[2] : ', ' + o[0];
  }

  /** 找 Dx 裡同一個前綴（c／p／yp…）的 TNM；沒有就回傳第一個 */
  function findTnm(text, prefix) {
    const all = [...String(text || '').matchAll(tnmRe('g'))];
    if (!all.length) return { same: null, any: null, all };
    const norm = (p) => p || 'c';
    return { same: all.find((m) => norm(m[1]) === norm(prefix)) || null, any: all[0], all };
  }

  /** 從 Dx 讀出現有的分期（給勾選視窗預先打勾） */
  function readDx(dx, site) {
    const t = String(dx || '');
    const { any: m } = findTnm(t, 'c');
    const psa = PSA_RE.exec(t);
    const gs = GS_RE.exec(t);
    const out = {
      prefix: m ? (m[1] || '') : '', t: m ? m[2] : '', n: m ? m[4] : '', m: m ? m[6] : '',
      psa: psa ? psa[3] : '', gleason: gs ? gs[3] + '+' + gs[4] : '',
    };
    if (m && m[8]) out.s = m[8];
    if (site && !site.none) {
      const st = stageRe(site).exec(t);
      // 直接選期別的（FIGO、Lugano…）：把期別值依欄位選項拆回去，例如 IIEB → IIE + B
      if (st && site.stageFrom) {
        let v = st[0].replace(/^.*?(?:stage|grade|R-ISS)\s*/i, '');
        const got = {};
        for (const k of site.stageFrom) {
          const c = (site.cols || []).find((x) => x.key === k);
          const o = c && c.opts.map((x) => x[0]).filter((code) => v.startsWith(code)).sort((a, b) => b.length - a.length)[0];
          if (!o) break;
          got[k] = o;
          v = v.slice(o.length);
        }
        if (!v) Object.assign(out, got);
      }
      for (const c of colsOf(site, out.prefix)) {
        if (c.marker) { const f = markerFind(t, c.key); if (f && f.val && c.opts.some((o) => o[0] === f.val)) out[c.key] = f.val; continue; }
        for (const o of c.opts) if (o[2] && new RegExp(esc(o[2].replace(/^,\s*/, '')), 'i').test(t)) out[c.key] = o[0];
      }
    }
    return out;
  }

  /** 組出要寫進 Dx 的文字，例如「cT2aN0M0, iPSA 12.3, GS 3+4, stage IIB, unfavorable intermediate risk group」 */
  function stageText(site, sel, res, notes) {
    const r = res || {};
    const nt = notes || {};
    if (site) site = forPrefix(site, sel.prefix);
    const parts = [];
    if (site && site.t) parts.push((sel.prefix || '') + sel.t + (nt.t || '') + sel.n + (nt.n || '') + sel.m + (nt.m || '') + (site.inline || []).map((k) => sel[k] || '').join(''));
    if (sel.psa !== '' && sel.psa != null) parts.push('iPSA ' + sel.psa);
    if (sel.gleason) parts.push('GS ' + sel.gleason);
    const cs = colsOf(site);
    const push = (c) => { const o = outOf(site, c, sel[c.key]); if (o) parts.push(o.replace(/^,\s*/, '')); };
    cs.filter((c) => c.marker).forEach(push);
    if (r.stage) parts.push(((site && site.label) || 'stage') + ' ' + r.stage);
    if (r.prog) parts.push(r.progLabel + ' ' + r.prog);
    cs.filter((c) => !c.marker).forEach(push);
    if (r.risk) parts.push(r.risk + ' risk group');
    return parts.join(', ');
  }

  /** 刪掉一段，連同它前面（或後面）的逗號 */
  function cut(text, m) {
    const end = m.index + m[0].length;
    const before = text.slice(0, m.index);
    const c = /[,;]\s*$/.exec(before);
    if (c) return text.slice(0, c.index) + text.slice(end);
    const after = text.slice(end);
    const d = /^\s*[,;]\s*/.exec(after);
    return before + (d ? after.slice(d[0].length) : after);
  }
  const firstLineEnd = (text) => { const nl = text.indexOf('\n'); const line = nl < 0 ? text : text.slice(0, nl); return line.replace(/[\s,;]+$/, '').length; };
  const lineEndAt = (text, i) => { const nl = text.indexOf('\n', i); return nl < 0 ? text.length : nl; };

  /**
   * 只補 iPSA／GS：Dx 已經寫了（任何寫法：PSA、Gleason、GS、grade group）就不動，沒寫的接在第一行行尾
   * （Exam 讀到 PSA／Gleason 時自動帶入 Dx 用；不改分期）
   */
  function addLabs(dx, v) {
    const text = String(dx || '');
    const add = [];
    if (v && v.psa && !/\b(?:i|initial\s*)?PSA\b/i.test(text)) add.push('iPSA ' + v.psa);
    if (v && v.gleason && !/\bGleason\b|\bGS\s*[:：=]?\s*\d|\bgrade group\b|\bGG\s*[1-5]\b/i.test(text)) add.push('GS ' + v.gleason);
    if (!add.length) return text;
    const e = firstLineEnd(text);
    return text.slice(0, e) + (e ? ', ' : '') + add.join(', ') + text.slice(e);
  }

  /** 把 Dx 裡的分期相關文字都拿掉（換癌別時用） */
  function stripStaging(dx) {
    let text = String(dx || '');
    const res = [tnmRe(), PSA_RE, GS_RE, RISK_RE, ...ANY_STAGE, /\b(?:limited|extensive)[\s-]+stage\b/i, /\bbulky\b/i];
    for (let guard = 0; guard < 50; guard++) {
      const m = res.map((re) => re.exec(text)).find(Boolean);
      if (!m) break;
      text = cut(text, m);
    }
    return text;
  }

  /**
   * 把分期寫進 Dx：
   * - 同一前綴（c／p／yp…）的 TNM 就換掉（T/N/M 沒變的保留括號註記）；只有其他前綴的 TNM → 另外接一段，不動原本的
   * - 原本寫了 iPSA、Gleason、stage、risk group 的，就地改（保留原寫法）；沒寫的依序接在後面
   * - 清空的項目（或算不出期別）把原本的刪掉，免得留下過期的數值
   */
  function applyToDx(dx, site, sel, res) {
    let text = String(dx || '');
    const r = res || {};
    site = forPrefix(site, sel.prefix);
    const found = site.t ? findTnm(text, sel.prefix) : { same: null, all: [] };
    if (site.t && !found.same && found.all.length) {
      // 另一種前綴（例如原本 cTNM，這次 pTNM）：整段接在最後一個 TNM 那行的行尾，原本的不動；
      // Dx 已寫了一樣的 iPSA／GS 就不重複
      const last = found.all[found.all.length - 1];
      const at = lineEndAt(text, last.index);
      const head = text.slice(0, at).replace(/[\s,;]+$/, '');
      const ps = PSA_RE.exec(text), gs = GS_RE.exec(text);
      const s2 = { ...sel };
      if (ps && sel.psa != null && Number(ps[3]) === Number(sel.psa)) s2.psa = '';
      if (gs && sel.gleason === gs[3] + '+' + gs[4]) s2.gleason = '';
      for (const c of colsOf(site)) if (c.marker && sel[c.key]) { const f = markerFind(text, c.key); if (f && f.val === sel[c.key]) s2[c.key] = ''; }
      return head + ', ' + stageText(site, s2, r) + text.slice(at);
    }
    let cursor;
    let from = 0;
    if (site.t) {
      const old = found.same;
      const notes = old ? { t: old[2] === sel.t ? old[3] || '' : '', n: old[4] === sel.n ? old[5] || '' : '', m: old[6] === sel.m ? old[7] || '' : '' } : {};
      const tnm = stageText(site, { prefix: sel.prefix, t: sel.t, n: sel.n, m: sel.m, s: sel.s }, {}, notes);
      if (old) { text = text.slice(0, old.index) + tnm + text.slice(old.index + old[0].length); cursor = old.index + tnm.length; from = old.index; }
      else {
        const e = firstLineEnd(text);
        // 第一行已經寫了 iPSA／GS（例如 Exam 自動帶入的）：TNM 插在它們前面，維持「TNM, iPSA, GS, stage」的順序
        const lab = [PSA_RE, GS_RE].map((re) => re.exec(text)).filter((m) => m && m.index < e).sort((a, b) => a.index - b.index)[0];
        if (lab && lab.index > 0) {
          text = text.slice(0, lab.index) + tnm + ', ' + text.slice(lab.index);
          cursor = lab.index + tnm.length;
          from = lab.index;
        } else {
          const ins = (e ? ', ' : '') + tnm;
          text = text.slice(0, e) + ins + text.slice(e);
          cursor = e + ins.length;
          from = e;
        }
      }
    } else cursor = firstLineEnd(text);

    // 依序處理：就地更新或刪除，沒有的插在 cursor
    const step = (re, value, replace, fromIdx) => {
      const rx = new RegExp(re.source, re.flags.replace('g', '') + 'g');
      rx.lastIndex = fromIdx || 0;
      const m = rx.exec(text);
      if (m) {
        if (value == null || value === '') {
          const before = text.length;
          text = cut(text, m);
          if (m.index < cursor) cursor -= Math.min(before - text.length, cursor - m.index);
          return;
        }
        const nv = replace(m);
        text = text.slice(0, m.index) + nv + text.slice(m.index + m[0].length);
        const end = m.index + nv.length;
        if (end > cursor && lineEndAt(text, cursor) >= end) cursor = end;
        else if (m.index < cursor) cursor += nv.length - m[0].length;
        return;
      }
      if (value == null || value === '') return;
      const ins = (cursor > 0 && !/[\n]$/.test(text.slice(0, cursor)) ? ', ' : '') + value;
      text = text.slice(0, cursor) + ins + text.slice(cursor);
      cursor += ins.length;
    };
    const psaVal = sel.psa === '' || sel.psa == null ? '' : String(sel.psa);
    step(PSA_RE, psaVal && 'iPSA ' + psaVal, (m) => m[1] + m[2] + psaVal);
    step(GS_RE, sel.gleason && 'GS ' + sel.gleason, (m) => {
      const [a, b] = sel.gleason.split('+');
      return m[1] + m[2] + a + '+' + b + (m[5] ? '=' + (Number(a) + Number(b)) : '');
    });
    const label = site.label || 'stage';
    // grade／ER／PR／HER2：Dx 原本就有（任何寫法）且一致就不動；不一致才改；沒勾的不刪
    for (const c of colsOf(site).filter((x) => x.marker && sel[x.key])) {
      const want = outOf(site, c, sel[c.key]).replace(/^,\s*/, '');
      const f = markerFind(text, c.key);
      const re = new RegExp(MARKER[c.key].source, 'i');
      step(re, want, (m) => (f && f.val === sel[c.key] ? m[0] : want));
    }
    step(stageRe(site), r.stage && label + ' ' + r.stage, () => label + ' ' + r.stage, from);
    const pk = PROG_KIND(sel.prefix);
    if (site.prog && pk) step(PROG_RE[pk], r.prog && r.progLabel + ' ' + r.prog, () => r.progLabel + ' ' + r.prog, from);
    for (const c of colsOf(site)) {
      if (c.marker) continue;
      const outs = c.opts.map((o) => outOf(site, c, o[0])).filter(Boolean);
      if (!outs.length) continue;
      const re = new RegExp(outs.map((o) => esc(o.replace(/^,\s*/, ''))).join('|'), 'i');
      const want = outOf(site, c, sel[c.key]).replace(/^,\s*/, '');
      step(re, want, () => want);
    }
    if (site.risk && kindOf(sel.prefix) === 'c') step(RISK_RE, r.risk && r.risk + ' risk group', () => r.risk + ' risk group');
    return text;
  }

  return { DEFAULT_SITES, DEFAULT_JSON, GLEASON, gradeGroup, parseSites, sitesOf, guessSite, colsOf, forPrefix, computeStage, computeRisk, computePrognostic, readDx, stageText, applyToDx, stripStaging, addLabs };
});
