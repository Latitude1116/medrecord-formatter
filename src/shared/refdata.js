/*
 * OAR／Toxicity／MO 三個參考分頁的內建資料（瀏覽器與 Node 測試共用，UMD）。
 * 每一筆數字都附來源（SRC 的 id）；來源連結由使用者點開核對。整理日期 2026-12-18。
 * 原則：同一張表只放同一個 regimen 的限制，不混用；試驗原文的「可接受偏差」另列一欄。
 * 使用者可在設定貼 JSON 覆蓋（空白 = 用內建），格式同 RefData.DEFAULT（見 load()）。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RefData = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CT = 'https://cdn.clinicaltrials.gov/large-docs/';
  const PMC = 'https://pmc.ncbi.nlm.nih.gov/articles/';
  const PM = 'https://pubmed.ncbi.nlm.nih.gov/';
  const TPE = 'https://www-ws.gov.taipei/001/Upload/446/relfile/22055/9101903/';

  /** 來源：name 是顯示用的試驗／指引名，cite 是出處，url 給使用者點開核對 */
  const SRC = {
    quantec: { name: 'QUANTEC', cite: 'Marks LB, et al. IJROBP 2010;76(3 Suppl):S10–S19（Table 1）', url: PMC + 'PMC4041542/' },
    hn005: { name: 'NRG-HN005', cite: 'NCT03952585 protocol（2023-08-21 版）§5', url: CT + '85/NCT03952585/Prot_SAP_000.pdf' },
    hn004: { name: 'NRG-HN004', cite: 'NCT03258554 protocol（2022-03-09 版）§5', url: CT + '54/NCT03258554/Prot_SAP_000.pdf' },
    lu004: { name: 'NRG-LU004', cite: 'NCT03801902 protocol（2021-11-03 版）§5', url: CT + '02/NCT03801902/Prot_SAP_001.pdf' },
    lu005: { name: 'NRG-LU005', cite: 'NCT03811002 protocol（2024-07-10 版）§5', url: CT + '02/NCT03811002/Prot_SAP_000.pdf' },
    lu002: { name: 'NRG-LU002', cite: 'NCT03137771 protocol（2023-10-18 版）Table 5.4.7C／D', url: CT + '71/NCT03137771/Prot_SAP_000.pdf' },
    ff: { name: 'FAST-Forward', cite: 'Brunt AM, et al. Lancet 2020;395:1613–26（Methods）', url: PMC + 'PMC7262592/' },
    rtog1005: { name: 'RTOG 1005', cite: 'NCT01349322 protocol（2021-12-16 版）§6', url: CT + '22/NCT01349322/Prot_SAP_000.pdf' },
    pace: { name: 'PACE', cite: 'PACE protocol v9（2017-06-14）Table 4／5；Brand DH, et al. Lancet Oncol 2019 附錄', url: PMC + 'PMC6838670/' },
    chhip: { name: 'CHHiP', cite: 'CHHiP protocol（Dearnaley D, et al. Lancet Oncol 2016 附錄）；限制以處方劑量百分比訂定', url: PMC + 'PMC4961874/' },
    gu005: { name: 'NRG-GU005', cite: 'NCT03367702 protocol（2022-02-23 版）§5', url: CT + '02/NCT03367702/Prot_SAP_000.pdf' },
    embrace2: { name: 'EMBRACE II', cite: 'Pötter R, et al. Clin Transl Radiat Oncol 2018;9:48–60（Table 3／4）', url: PMC + 'PMC5862686/' },
    gy006: { name: 'NRG-GY006', cite: 'NCT02466971 protocol（2021-02-17 版）§5', url: CT + '71/NCT02466971/Prot_SAP_001.pdf' },
    prospect: { name: 'PROSPECT (N1048)', cite: 'NCT01515787 protocol（2022-08-25，Addendum 10）§6', url: CT + '87/NCT01515787/Prot_SAP_000.pdf' },
    nrgPros: { name: 'NRG 攝護腺範本', cite: 'NRG Oncology RT section protocol template — Prostate（v2.4.2025）Table 10', url: 'https://www.nrgoncology.org/wp-content/uploads/2025/09/RT-section-Protocol-Prostate-Treatment-Template-update-v.2.4.2025-FINAL_updated.pdf#page=28' },
    pcs5: { name: 'PCS5', cite: 'Niazi T, et al. Eur Urol 2025（存活）；Int J Radiat Oncol Biol Phys 2024;118:52–62（安全性）；NCT01444820。公開資料未列 OAR 限制', url: 'https://clinicaltrials.gov/study/NCT01444820' },
    rapidoProt: { name: 'RAPIDO', cite: 'NCT01558921 protocol（未列 OAR 限制）', url: CT + '21/NCT01558921/Prot_SAP_000.pdf' },
    // α/β
    chhipAb: { name: 'CHHiP', cite: 'Dearnaley D, et al. Lancet Oncol 2016;17:1047–60（α/β 1.8 Gy）', url: PMC + 'PMC4961874/' },
    vogelius: { name: 'Vogelius & Bentzen 2020', cite: 'IJROBP 2020（攝護腺 α/β 統合分析 1.6 Gy）', url: PM + '32976792/' },
    start: { name: 'START', cite: 'Haviland JS, et al. Lancet Oncol 2013;14:1086–94（10 年追蹤，α/β 3.5 Gy）', url: PM + '24055415/' },
    eauPca: { name: 'EAU 2026', cite: 'EAU-EANM-ESTRO-ESUR-ISUP-SIOG Guidelines on Prostate Cancer 2026，§6.2.3 Table 6.2.5 註腳：EQD2 以 α/β 1.5 Gy 計算', url: 'https://uroweb.org/guidelines/prostate-cancer' },
    rcr4Breast: { name: 'RCR 2024', cite: 'Royal College of Radiologists. Radiotherapy dose fractionation, 4th ed. 2024：Breast cancer（boost 換算假設乳癌 α/β 3 Gy）', url: 'https://www.rcr.ac.uk/media/br2aqgpd/03-breast-cancer-radiotherapy-dose-fractionation-fourth-edition.pdf' },
    estroRectal: { name: 'ESTRO 2026 直腸', cite: 'ESTRO consensus guidelines on GTV delineation and dose-escalation in rectal cancer. Clin Transl Radiat Oncol 2026;58:101131（Statement 20 以 BEDα/β=5 計算）', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12954289/' },
    suwinski: { name: 'Suwinski 2007', cite: 'IJROBP 2007（直腸癌 α/β 5.06 Gy，單一機構 n=168）', url: PM + '17499451/' },
    // 毒性分級
    ctcae6: { name: 'CTCAE v6.0', cite: 'NCI CTCAE v6.0（2025-07-22）', url: 'https://dctd.cancer.gov/research/ctep-trials/for-sites/adverse-events/ctcae-v6.pdf' },
    rtogAcute: { name: 'RTOG 急性', cite: 'RTOG Acute Radiation Morbidity Scoring Criteria（Cox JD, IJROBP 1995）', url: 'https://web.archive.org/web/20150615053239/http://www.rtog.org:80/ResearchAssociates/AdverseEventReporting/AcuteRadiationMorbidityScoringCriteria.aspx' },
    rtogLate: { name: 'RTOG/EORTC 晚期', cite: 'RTOG/EORTC Late Radiation Morbidity Scoring Schema', url: 'https://web.archive.org/web/20200618234147/https://www.rtog.org/ResearchAssociates/AdverseEventReporting/RTOGEORTCLateRadiationMorbidityScoringSchema.aspx' },
    // 處置指引
    mascc2020: { name: 'MASCC/ISOO 2020', cite: 'Elad S, et al. Cancer 2020;126:4423–31（mucositis 指引）', url: PMC + 'PMC7540329/' },
    mascc2014: { name: 'MASCC/ISOO 2014 GI', cite: 'Lalla RV, et al. Cancer 2014;120:1453–61（GI mucositis 指引）', url: PMC + 'PMC4164022/' },
    masccDerm: { name: 'MASCC 2023 放射性皮膚炎', cite: 'Behroozian T, et al. eClinicalMedicine 2023;58:101886', url: PMC + 'PMC10166790/' },
    xero2021: { name: 'ISOO/MASCC/ASCO 2021', cite: 'Mercadante V, et al. J Clin Oncol 2021（唾液腺功能低下／口乾指引）', url: PM + '34283635/' },
    rinv2023: { name: 'MASCC/ESMO 2023', cite: 'MASCC/ESMO 放療引起噁心嘔吐指引 2023 更新', url: PMC + 'PMC10721706/' },
    rili: { name: 'Hanania 2019', cite: 'Hanania AN, et al. Chest 2019（放射性肺損傷）', url: PMC + 'PMC8097634/' },
    benson: { name: 'Benson 2004', cite: 'Benson AB, et al. J Clin Oncol 2004（癌症治療相關腹瀉指引）', url: PM + '15254061/' },
    s3: { name: 'German S3 2026', cite: 'S3 放療支持療法指引，Strahlenther Onkol 2026', url: PMC + 'PMC13290784/' },
    incrocci: { name: 'Incrocci 2001', cite: 'Incrocci L, et al. IJROBP 2001（sildenafil RCT）', url: PM + '11728676/' },
    fatigue: { name: 'ASCO-SIO 2024', cite: 'Bower JE, et al. J Clin Oncol 2024（癌因性疲憊指引）', url: PMC + 'PMC12082589/' },
    dilator: { name: 'Vaginal dilator review 2026', cite: 'Gynecol Oncol Rep 2026', url: PMC + 'PMC13276794/' },
    // MO
    concert: { name: 'ConCERT', cite: 'J Natl Cancer Inst 2026（weekly 40 vs q3w 100，第三期）', url: PM + '42636269/' },
    jcog1008: { name: 'JCOG1008', cite: 'Kiyota N, et al. J Clin Oncol 2022；長期追蹤 J Clin Oncol 2026', url: PMC + 'PMC9197353/' },
    tata: { name: 'Tata（Noronha 2018）', cite: 'Noronha V, et al. J Clin Oncol 2018（weekly 30 劣於 q3w 100）', url: PM + '29220295/' },
    rtog1016: { name: 'RTOG 1016', cite: 'Gillison ML, et al. Lancet 2019;393:40–50', url: PMC + 'PMC6541928/' },
    bonner: { name: 'Bonner 2006', cite: 'Bonner JA, et al. N Engl J Med 2006;354:567–78', url: PM + '16467544/' },
    npcGp: { name: 'GP induction（Zhang 2019）', cite: 'Zhang Y, et al. N Engl J Med 2019;381:1124–35', url: PM + '31150573/' },
    npcCape: { name: 'Metronomic capecitabine（Chen 2021）', cite: 'Chen YP, et al. Lancet 2021;398:303–13', url: PM + '34111416/' },
    pacific: { name: 'PACIFIC', cite: 'Antonia SJ, et al. N Engl J Med 2017;377:1919–29', url: PM + '28885881/' },
    adriatic: { name: 'ADRIATIC', cite: 'Cheng Y, et al. N Engl J Med 2024;391:1313–27', url: PM + '39268857/' },
    laura: { name: 'LAURA', cite: 'Lu S, et al. N Engl J Med 2024；劑量見 NCT03521154', url: PM + '38828946/' },
    rtog0617: { name: 'RTOG 0617', cite: 'Bradley JD, et al. Lancet Oncol 2015;16:187–99', url: PMC + 'PMC4419359/' },
    convert: { name: 'CONVERT', cite: 'Faivre-Finn C, et al. Lancet Oncol 2017;18:1116–25', url: PMC + 'PMC5555437/' },
    katherine: { name: 'KATHERINE', cite: 'von Minckwitz G, et al. N Engl J Med 2019；劑量見 NCT01772472', url: PM + '30516102/' },
    n9831: { name: 'N9831 RT 分析', cite: 'Halyard MY, et al. J Clin Oncol 2009（放療同時 trastuzumab）', url: PMC + 'PMC2690390/' },
    createx: { name: 'CREATE-X', cite: 'Masuda N, et al. N Engl J Med 2017（劑量另見 PMC11276086 綜論）', url: PM + '28564564/' },
    olympia: { name: 'OlympiA', cite: 'Tutt ANJ, et al. N Engl J Med 2021;384:2394–405', url: PMC + 'PMC9126186/' },
    monarche: { name: 'monarchE', cite: 'Johnston SRD, et al. J Clin Oncol 2020;38:3987–98', url: PMC + 'PMC7768339/' },
    natalee: { name: 'NATALEE', cite: 'Slamon D, et al. N Engl J Med 2024;390:1080–91', url: PM + '38507751/' },
    stampede: { name: 'STAMPEDE', cite: 'Attard G, et al. Lancet 2022;399:447–60', url: PMC + 'PMC8811484/' },
    rtog9408: { name: 'RTOG 9408', cite: 'Jones CU, et al. N Engl J Med 2011;365:107–18', url: PM + '21751904/' },
    dart: { name: 'DART 01/05', cite: 'Zapatero A, et al. Lancet Oncol 2015;16:320–7', url: PM + '25702876/' },
    interlace: { name: 'INTERLACE', cite: 'McCormack M, et al. Lancet 2024;404:1525–35', url: PM + '39419054/' },
    a18: { name: 'KEYNOTE-A18', cite: 'Lorusso D, et al. Lancet 2024;403:1341–50；OS Lancet 2024', url: PM + '38521086/' },
    portec3: { name: 'PORTEC-3', cite: 'de Boer SM, et al. Lancet Oncol 2018;19:295–309', url: PMC + 'PMC5840256/' },
    rapido: { name: 'RAPIDO', cite: 'Bahadoer RR, et al. Lancet Oncol 2021;22:29–42', url: PM + '33301740/' },
    prodige23: { name: 'PRODIGE 23', cite: 'Conroy T, et al. Lancet Oncol 2021;22:702–15', url: PM + '33862000/' },
    hofheinz: { name: 'Hofheinz 2012', cite: 'Hofheinz RD, et al. Lancet Oncol 2012;13:579–88', url: PM + '22503032/' },
    cercek: { name: 'Cercek 2022', cite: 'Cercek A, et al. N Engl J Med 2022;386:2363–76（第二期）', url: PMC + 'PMC9492301/' },
  };

  /** 癌別；re 用來從 Dx 自動帶入（由上往下第一個符合） */
  const CANCERS = [
    { id: 'hn', site: '頭頸 H&N', name: '頭頸癌', re: /nasopharyn|\bNPC\b|oral|tongue|bucca|gingiv|mouth|palate|oro-?pharyn|tonsil|hypopharyn|p[iy]riform|laryn|glott|head and neck|\bH&N\b|頭頸|鼻咽|口腔|喉/i },
    { id: 'sclc', site: '胸腔 Thorax', name: '小細胞肺癌', re: /\bSCLC\b|small[- ]cell (?:lung )?(?:carcinoma|cancer)|小細胞肺/i },
    { id: 'nsclc', site: '胸腔 Thorax', name: '非小細胞肺癌', re: /\bNSCLC\b|lung|肺癌|肺腺癌/i },
    { id: 'breast', site: '乳房 Breast', name: '乳癌', re: /breast|\bDCIS\b|乳癌/i },
    { id: 'prostate', site: '泌尿 GU', name: '攝護腺癌', re: /prostat|攝護腺|前列腺/i },
    { id: 'cervix', site: '婦科 Gyn', name: '子宮頸癌', re: /cervi[cx]|子宮頸/i },
    { id: 'endometrium', site: '婦科 Gyn', name: '子宮內膜癌', re: /endometri|uterine|子宮內膜/i },
    { id: 'rectal', site: '下消化道 LGI', name: '直腸癌', re: /\brect(?:al|um)\b|rectosigmoid|直腸/i },
    { id: 'general', site: '其他', name: '其他癌別（QUANTEC 通用）', re: /$^/ },
  ];
  /** 頁面最上方的常見癌別快捷鈕 */
  const COMMON = [['hn', '頭頸癌'], ['nsclc', '肺癌'], ['breast', '乳癌'], ['prostate', '攝護腺癌'], ['cervix', '婦癌'], ['rectal', '直腸癌']];

  function cancerFromDx(dx) {
    const t = String(dx || '');
    if (!t.trim()) return '';
    const c = CANCERS.find((x) => x.re.test(t));
    return c ? c.id : '';
  }

  // ------------------------------------------------------------------ OAR
  // 每列：[OAR, 指標, 限制（per protocol）, 可接受偏差, 備註]；同一個 regimen 一張表
  const R = (oar, metric, limit, variation, note) => ({ oar, metric, limit, variation: variation || '', note: note || '' });

  const QUANTEC = {
    id: 'quantec', label: 'QUANTEC（傳統分次 1.8–2 Gy；附 SRS／SBRT 列）', src: 'quantec',
    note: '括號內為對應的併發症機率。為 2010 年綜論，各癌別請優先參考上方試驗的表。',
    rows: [
      R('Brain', 'Dmax', '<60 Gy', '', '症狀性壞死 <3%（72 Gy → 5%，90 Gy → 10%）'),
      R('Brain（SRS 單次）', 'V12', '<5–10 cc', '', '症狀性壞死 <20%'),
      R('Brainstem', 'Dmax（全腦幹）', '<54 Gy', '', '神經病變／壞死 <5%'),
      R('Brainstem', 'D1–10cc', '≤59 Gy', '', '<5%'),
      R('Brainstem', 'Dmax（點，≪1 cc）', '<64 Gy', '', '<5%'),
      R('Brainstem（SRS 單次）', 'Dmax', '<12.5 Gy', '', '<5%'),
      R('Optic nerve / chiasm', 'Dmax', '<55 Gy', '', '視神經病變 <3%（55–60 Gy → 3–7%）'),
      R('Optic nerve / chiasm（SRS 單次）', 'Dmax', '<12 Gy', '', '<10%'),
      R('Spinal cord', 'Dmax', '50 Gy', '', '脊髓病變 0.2%（60 Gy → 6%，69 Gy → 50%）'),
      R('Spinal cord（SRS 單次）', 'Dmax', '13 Gy', '', '1%'),
      R('Spinal cord（SBRT 3 fx）', 'Dmax', '20 Gy', '', '1%'),
      R('Cochlea', 'Dmean', '≤45 Gy', '', '感音性聽損 <30%'),
      R('Cochlea（SRS）', '處方劑量', '≤14 Gy', '', '聽損 <25%'),
      R('Parotid（雙側）', 'Dmean', '<25 Gy', '', '長期唾液功能 <25% 機率 <20%'),
      R('Parotid（單側）', 'Dmean', '<20 Gy', '', '<20%'),
      R('Pharyngeal constrictors', 'Dmean', '<50 Gy', '', '吞嚥困難／嗆咳 <20%'),
      R('Larynx', 'Dmax', '<66 Gy', '', '聲音功能障礙 <20%（併用化療）'),
      R('Larynx', 'Dmean', '<50 Gy', '', '嗆咳 <30%（併用化療）'),
      R('Larynx', 'Dmean', '<44 Gy', '', '水腫 <20%'),
      R('Larynx', 'V50', '<27%', '', '水腫 <20%'),
      R('Lung', 'V20', '≤30%', '', '症狀性肺炎 <20%'),
      R('Lung', 'MLD', '7 / 13 / 20 / 24 / 27 Gy', '', '肺炎 5 / 10 / 20 / 30 / 40%'),
      R('Esophagus', 'Dmean', '<34 Gy', '', '≥G3 急性食道炎 5–20%'),
      R('Esophagus', 'V35 / V50 / V70', '<50% / <40% / <20%', '', '≥G2 食道炎 <30%'),
      R('Heart（pericardium）', 'Dmean', '<26 Gy', '', '心包膜炎 <15%'),
      R('Heart（pericardium）', 'V30', '<46%', '', '心包膜炎 <15%'),
      R('Heart（whole）', 'V25', '<10%', '', '長期心臟死亡 <1%'),
      R('Liver（normal liver）', 'Dmean', '<30–32 Gy', '', 'RILD <5%（原發肝癌、Child-Pugh A 為 <28 Gy）'),
      R('Liver（SBRT 3 fx）', 'Dmean', '<15 Gy（轉移）／<13 Gy（原發）', '', 'RILD <5%'),
      R('Liver（SBRT 3–5 fx）', '≥700 cc normal liver', '<15 Gy', '', '<5%'),
      R('Kidney（雙側）', 'Dmean', '<15–18 Gy', '', '臨床腎功能異常 <5%'),
      R('Kidney（雙側）', 'V12 / V20 / V23 / V28', '<55% / <32% / <30% / <20%', '', '<5%'),
      R('Stomach', 'D100', '<45 Gy', '', '潰瘍 <7%'),
      R('Small bowel（individual loops）', 'V15', '<120 cc', '', '≥G3 急性毒性 <10%'),
      R('Small bowel（peritoneal cavity）', 'V45', '<195 cc', '', '≥G3 急性毒性 <10%'),
      R('Rectum', 'V50 / V60 / V65 / V70 / V75', '<50% / <35% / <25% / <20% / <15%', '', '攝護腺 RT：≥G2 晚期 <15%、≥G3 <10%'),
      R('Bladder', 'Dmax', '<65 Gy', '', '膀胱癌 RT：≥G3 晚期 <6%'),
      R('Bladder', 'V65 / V70 / V75 / V80', '≤50% / ≤35% / ≤25% / ≤15%', '', '攝護腺 RT（RTOG 0415 標準）'),
      R('Penile bulb', 'Dmean to 95% of gland', '<50 Gy', '', '嚴重勃起功能障礙 <35%'),
      R('Penile bulb', 'D60–70', '<70 Gy', '', '<55%'),
    ],
  };

  const OAR = {
    hn: [
      {
        id: 'hn005-70', label: '70 Gy/35 fx（NRG-HN005 Arm 1，p16+ 口咽）', src: 'hn005',
        note: 'D0.03cc 為最大劑量。標「建議」者試驗不計分，只是優化目標。',
        rows: [
          R('SpinalCord_PRV05', 'D0.03cc', '≤50 Gy', '≤52 Gy'),
          R('SpinalCord', 'D0.03cc', '≤45 Gy', '≤48 Gy'),
          R('BrainStem_PRV03', 'D0.03cc', '≤52 Gy', '≤54 Gy'),
          R('BrachialPlexus', 'D0.03cc', '≤66 Gy', '', '建議'),
          R('Parotid（至少一側）', 'Dmean', '≤26 Gy', '', '建議'),
          R('Submandibular（對側）', 'Dmean', '≤39 Gy', '', '建議'),
          R('Larynx_SG', 'Dmean', '≤40 Gy', '', '建議'),
          R('Pharynx（未受侵犯）', 'Dmean', '≤45 Gy', '', '建議'),
          R('Oral cavity（未受侵犯）', 'Dmean', '≤35 Gy', '', '建議'),
          R('Lips', 'Dmean', '≤20 Gy', '', '建議'),
          R('Esophagus_S', 'Dmean', '≤30 Gy', '', '建議'),
          R('Cochlea', 'Dmean', '≤35 Gy', '', '建議'),
          R('Mandible', 'D0.03cc', '≤73.5 Gy', '', '建議'),
          R('Thyroid', 'Dmean', '≤50 Gy', '', '建議'),
          R('E-PTV（PTV 外）', 'D1cc', '≤73.5 Gy', '', '建議'),
        ],
      },
      {
        id: 'hn005-60', label: '60 Gy/30 fx（NRG-HN005 Arm 3，降階）', src: 'hn005',
        note: '降階劑量專用；建議優化目標同 Arm 1。',
        rows: [
          R('SpinalCord_PRV05', 'D0.03cc', '≤48 Gy', '≤50 Gy'),
          R('SpinalCord', 'D0.03cc', '≤45 Gy', '≤48 Gy'),
          R('BrainStem_PRV03', 'D0.03cc', '≤50 Gy', '≤52 Gy'),
        ],
      },
      {
        id: 'hn004-70', label: '70 Gy/35 fx（NRG-HN004，含鼻咽／視路結構）', src: 'hn004',
        note: '含視神經、視交叉、顳葉等，鼻咽或上頸部腫瘤可參考。',
        rows: [
          R('SpinalCord_PRV05', 'D0.03cc', '≤50 Gy', '≤52 Gy'),
          R('BrainStem_PRV05', 'D0.03cc', '≤54 Gy', '≤56 Gy'),
          R('OpticNerve L/R', 'D0.03cc', '≤54 Gy', '≤56 Gy'),
          R('Chiasm', 'D0.03cc', '≤54 Gy', '≤56 Gy'),
          R('Temporal lobe', 'D0.03cc', '≤70 Gy', '≤72 Gy'),
          R('Mandible', 'D0.03cc', '≤70 Gy', '≤75 Gy'),
          R('TM joint', 'D0.03cc', '≤70 Gy', '≤75 Gy'),
          R('Parotid（至少一側）', 'Dmean', '<26 Gy', '', '建議'),
          R('Submandibular（對側）', 'Dmean', '<39 Gy', '', '建議'),
          R('Larynx_SG', 'Dmean', '<20 Gy', '', '建議'),
          R('Pharynx', 'Dmean', '<45 Gy', '', '建議'),
          R('Oral cavity', 'Dmean／D0.03cc', '<30 Gy／<60 Gy', '', '建議'),
          R('Lips', 'Dmean', '<20 Gy', '', '建議'),
          R('Esophagus_S', 'Dmean／D0.03cc', '<30 Gy／<60 Gy', '', '建議'),
          R('E-PTV（PTV 外）', 'D1cc', '<74 Gy', '', '建議'),
        ],
      },
    ],
    nsclc: [
      {
        id: 'lu004-60', label: '60 Gy/30 fx（NRG-LU004 傳統分次）', src: 'lu004',
        note: '避免整圈食道 >60 Gy。',
        rows: [
          R('Lungs − GTV', 'V5', '≤65%', '≤70%'),
          R('Lungs − GTV', 'V20', '≤37%', '≤40%'),
          R('Lungs − GTV', 'Dmean', '≤20 Gy', '≤22 Gy'),
          R('SpinalCord', 'D0.03cc', '≤45 Gy', '≤50 Gy'),
          R('SpinalCord_PRV03', 'D0.03cc', '≤50 Gy', '≤55 Gy'),
          R('Esophagus', 'D0.03cc', '≤67 Gy', '≤70 Gy'),
          R('Esophagus', 'Dmean', '≤34 Gy', '≤35 Gy'),
          R('BrachialPlexus', 'D0.03cc', '≤63 Gy', '≤66 Gy'),
          R('Heart', 'D0.03cc', '≤63 Gy', '≤66 Gy'),
          R('Heart', 'Dmean', '≤20 Gy', '≤22 Gy'),
          R('Trachea', 'D0.03cc', '≤66 Gy', '≤68 Gy'),
          R('Great vessels', 'D0.03cc', '≤68 Gy', '≤70 Gy'),
        ],
      },
      {
        id: 'lu004-15', label: '60 Gy/15 fx（NRG-LU004 ACRT 加速）', src: 'lu004',
        note: '加速分次專用（4 Gy/fx），不可套用到 30 fx。避免整圈食道 >53.1 Gy。',
        rows: [
          R('Lungs − GTV', 'V5', '≤65%', '≤70%'),
          R('Lungs − GTV', 'V16.5', '≤37%', '≤40%'),
          R('Lungs − GTV', 'Dmean', '≤16.5 Gy', '≤18.5 Gy'),
          R('SpinalCord', 'D0.03cc', '≤36.5 Gy', '≤40.2 Gy'),
          R('SpinalCord_PRV03', 'D0.03cc', '≤40.2 Gy', '≤43.9 Gy'),
          R('Esophagus', 'D0.03cc', '≤58.9 Gy', '≤61.3 Gy'),
          R('Esophagus', 'Dmean', '≤31 Gy', '≤32 Gy'),
          R('BrachialPlexus', 'D0.03cc', '≤49.8 Gy', '≤52 Gy'),
          R('Heart', 'D0.03cc', '≤49.8 Gy', '≤52 Gy'),
          R('Heart', 'Dmean', '≤16.5 Gy', '≤18.5 Gy'),
          R('Trachea', 'D0.03cc', '≤52 Gy', '≤53.5 Gy'),
          R('Great vessels', 'D0.03cc', '≤53.5 Gy', '≤55 Gy'),
        ],
      },
      {
        id: 'lu002-sbrt', label: 'SBRT 1 / 3 / 5 fx（NRG-LU002 Table 5.4.7C）', src: 'lu002',
        note: '「限制」欄依序為 1 fx / 3 fx / 5 fx 的上限。* 避免整圈照射。脊髓限制為絕對限制。CVxGy = 接受 <x Gy 的體積須大於該值。',
        rows: [
          R('Spinal cord & medulla', 'D0.03cc', '14 / 22.5 / 28 Gy'),
          R('Spinal cord & medulla', 'D0.35cc', '10 / 15.9 / 22 Gy'),
          R('Spinal cord & medulla', 'D1.2cc', '8 / 13 / 15.6 Gy'),
          R('Esophagus*', 'D0.03cc', '15.4 / 25.2 / 35 Gy'),
          R('Esophagus*', 'D5cc', '11.9 / 17.7 / 19.5 Gy'),
          R('Brachial plexus', 'D0.03cc', '16.4 / 26 / 32.5 Gy'),
          R('Brachial plexus', 'D3cc', '13.6 / 22 / 27 Gy'),
          R('Heart / pericardium', 'D0.03cc', '22 / 30 / 38 Gy'),
          R('Heart / pericardium', 'D15cc', '16 / 24 / 32 Gy'),
          R('Great vessels', 'D0.03cc', '37 / 45 / 53 Gy'),
          R('Great vessels', 'D10cc', '31 / 39 / 47 Gy'),
          R('Trachea & large bronchus*', 'D0.03cc', '20.2 / 30 / 40 Gy'),
          R('Trachea & large bronchus*', 'D4cc（1 fx）／D5cc（3、5 fx）', '17.4 / 25.8 / 32 Gy'),
          R('Bronchus（smaller airways）', 'D0.03cc', '13.3 / 23.1 / 33 Gy'),
          R('Bronchus（smaller airways）', 'D0.5cc', '12.4 / 18.9 / 21 Gy'),
          R('Rib', 'D0.03cc', '33 / 50 / 57 Gy'),
          R('Rib', 'D5cc', '28 / 40 / 45 Gy'),
          R('Skin', 'D0.03cc', '27.5 / 33 / 38.5 Gy'),
          R('Skin', 'D10cc', '25.5 / 31 / 36.5 Gy'),
          R('Stomach', 'D0.03cc', '22 / 30 / 35 Gy'),
          R('Stomach', 'D5cc', '17.4 / 22.5 / 26.5 Gy'),
          R('Lungs − GTV', 'CV7 / CV10.5 / CV12.5 Gy', '>1500 cc'),
          R('Lungs − GTV', 'V8 / V11 / V13.5 Gy', '<37%'),
          R('Liver', 'CV11 / CV17.1 / CV21 Gy', '>700 cc'),
          R('Renal cortex', 'CV9.5 / CV15 / CV18 Gy', '>200 cc'),
          R('Optic pathway', 'D0.03cc', '10 / 17.4 / 25 Gy'),
          R('Brainstem', 'D0.03cc', '15 / 23.1 / 31 Gy'),
          R('Cochlea', 'D0.03cc', '9 / 14.4 / 22 Gy'),
        ],
      },
      {
        id: 'lu002-45', label: '45 Gy/15 fx（NRG-LU002 Table 5.4.7D，原發腫瘤）', src: 'lu002',
        rows: [
          R('Lungs − GTV', 'V18', '≤37%', '≤40%'),
          R('Lungs − GTV', 'Dmean', '≤18 Gy', '≤19.7 Gy'),
          R('SpinalCord', 'D0.03cc', '≤42 Gy', '≤46 Gy'),
          R('SpinalCord', 'D5cc', '≤39 Gy', '≤42.8 Gy'),
          R('Esophagus（非相鄰）', 'D0.03cc', '≤54 Gy', '≤59.4 Gy'),
          R('Esophagus（非相鄰）', 'D5cc', '≤45 Gy', '≤51.3 Gy'),
          R('BrachialPlexus', 'D0.03cc', '≤50.6 Gy', '≤52.5 Gy'),
          R('BrachialPlexus', 'D3cc', '≤44.5 Gy', '≤48 Gy'),
          R('Heart', 'D0.03cc', '≤48.9 Gy', '≤53.7 Gy'),
          R('Heart', 'D15cc', '≤39.5 Gy', '≤42 Gy'),
          R('Great vessels', 'D0.03cc', '≤54.3 Gy', '≤59.6 Gy'),
          R('Great vessels', 'D10cc', '≤48.9 Gy', '≤53.7 Gy'),
          R('Main bronchus', 'D0.03cc', '≤45.6 Gy', '≤50.1 Gy'),
          R('Main bronchus', 'D5cc', '≤39.5 Gy', '≤43.4 Gy'),
          R('Rib', 'D0.03cc', '≤52.2 Gy', '≤57.3 Gy'),
          R('Rib', 'D5cc', '≤48.9 Gy', '≤53.7 Gy'),
          R('Skin', 'D0.03cc', '≤55 Gy', '≤60.8 Gy'),
          R('Skin', 'D10cc', '≤49 Gy', '≤53.8 Gy'),
        ],
      },
    ],
    sclc: [
      {
        id: 'lu005-66', label: '66 Gy/33 fx 每日一次（NRG-LU005）', src: 'lu005',
        rows: [
          R('Lungs − IGTV', 'V5', '<60%', '<70%'),
          R('Lungs − IGTV', 'V20', '<35%', '<37%'),
          R('Lungs − IGTV', 'Dmean', '<18 Gy', '<20 Gy'),
          R('SpinalCord', 'D0.03cc', '<48 Gy', '<50 Gy'),
          R('Esophagus', 'D0.03cc', '<72.6 Gy', '<75.9 Gy'),
          R('Esophagus', 'Dmean', '<34 Gy', '<40 Gy'),
          R('BrachialPlexus', 'D0.03cc', '<60 Gy', '<66 Gy'),
          R('Heart', 'V30', '<50%', '<55%'),
          R('Heart', 'D0.03cc', '<70 Gy', '<75 Gy'),
          R('Heart', 'Dmean', '<20 Gy', '<22 Gy'),
        ],
      },
      {
        id: 'lu005-45', label: '45 Gy/30 fx 每日兩次（NRG-LU005）', src: 'lu005',
        note: 'BID 專用，不可套用到每日一次。',
        rows: [
          R('Lungs − IGTV', 'V5', '<50%', '<58%'),
          R('Lungs − IGTV', 'V20', '<29%', '<31%'),
          R('Lungs − IGTV', 'Dmean', '<15 Gy', '<17 Gy'),
          R('SpinalCord', 'D0.03cc', '<41 Gy', '無（不允許偏差）'),
          R('Esophagus', 'D0.03cc', '<49.5 Gy', '<51.75 Gy'),
          R('Esophagus', 'Dmean', '<28 Gy', '<33 Gy'),
          R('BrachialPlexus', 'D0.03cc', '<50 Gy', '<55 Gy'),
          R('Heart', 'V30', '<42%', '<46%'),
          R('Heart', 'D0.03cc', '<48 Gy', '<51 Gy'),
          R('Heart', 'Dmean', '<18 Gy', '<20 Gy'),
        ],
      },
    ],
    breast: [
      {
        id: 'ff-26', label: '26 Gy/5 fx（FAST-Forward）', src: 'ff',
        rows: [
          R('Ipsilateral lung', 'V8Gy', '<15%'),
          R('Heart', 'V1.5Gy', '<30%'),
          R('Heart', 'V7Gy', '<5%'),
        ],
      },
      {
        id: 'ff-40', label: '40 Gy/15 fx（FAST-Forward 對照組）', src: 'ff',
        rows: [
          R('Ipsilateral lung', 'V12Gy', '<15%'),
          R('Heart', 'V2Gy', '<30%'),
          R('Heart', 'V10Gy', '<5%'),
        ],
      },
      {
        id: '1005-arm2', label: '40 Gy/15 fx ＋ SIB 48 Gy（RTOG 1005 Arm 2）', src: 'rtog1005',
        rows: [
          R('Contralateral breast', 'Dmax', '2.40 Gy', '3.84 Gy'),
          R('Contralateral breast', 'V1.44Gy', '≤5%', 'Dmax ≤2.40 Gy 時可'),
          R('Ipsilateral lung', 'V16', '≤15%', '≤20%'),
          R('Ipsilateral lung', 'V8', '≤35%', '≤40%'),
          R('Ipsilateral lung', 'V4', '≤50%', '≤55%'),
          R('Contralateral lung', 'V4', '≤10%', '≤15%'),
          R('Heart（左側）', 'V16', '≤5%', 'V20 ≤5%'),
          R('Heart（右側）', 'V16', '0%', ''),
          R('Heart', 'V8', '≤30%（左）／≤10%（右）', '≤35%／≤15%'),
          R('Heart', 'Dmean', '≤3.2 Gy', '≤4 Gy'),
          R('Thyroid', 'Dmax', '≤0.96 Gy', '≤1.44 Gy'),
        ],
      },
      {
        id: '1005-arm1', label: '50 Gy/25 fx 或 42.7 Gy/16 fx ＋ 循序 boost（RTOG 1005 Arm 1）', src: 'rtog1005',
        rows: [
          R('Contralateral breast', 'Dmax', '3.10 Gy', '4.96 Gy'),
          R('Contralateral breast', 'V1.86Gy', '≤5%', 'Dmax ≤3.10 Gy 時可'),
          R('Ipsilateral lung', 'V20', '≤15%', '≤20%'),
          R('Ipsilateral lung', 'V10', '≤35%', '≤40%'),
          R('Ipsilateral lung', 'V5', '≤50%', '≤55%'),
          R('Contralateral lung', 'V5', '≤10%', '≤15%'),
          R('Heart（左側）', 'V20', '≤5%', 'V25 ≤5%'),
          R('Heart（右側）', 'V20', '0%', ''),
          R('Heart', 'V10', '≤30%（左）／≤10%（右）', '≤35%／≤15%'),
          R('Heart', 'Dmean', '≤4 Gy', '≤5 Gy'),
          R('Thyroid', 'Dmax', '≤2% 處方劑量', ''),
        ],
      },
    ],
    prostate: [
      {
        id: 'pace-sbrt', label: '36.25 Gy/5 fx SBRT（PACE Table 5）', src: 'pace',
        rows: [
          R('Rectum', 'V18.1', '<50%'),
          R('Rectum', 'V29', '<20%'),
          R('Rectum', 'V36', '<1 cc', '1–2 cc 為 minor variation，≥2 cc 為 major'),
          R('Bladder', 'V18.1', '<40%'),
          R('Bladder', 'V37', '<10 cc（optimal <5 cc）', '10–20 cc minor，≥20 cc major'),
          R('Prostatic urethra', 'V42', '<50%', '', 'optimal'),
          R('Femoral heads', 'V14.5', '<5%'),
          R('Penile bulb', 'V29.5', '<50%'),
          R('Bowel', 'V18.1', '<5 cc'),
          R('Bowel', 'V30', '<1 cc'),
        ],
      },
      {
        id: 'gu005-sbrt', label: '36.25 Gy/5 fx SBRT（NRG-GU005 Arm 2）', src: 'gu005',
        rows: [
          R('Rectum', 'D0.03cc', '≤38 Gy', '<40 Gy'),
          R('Rectum', 'D3cc', '≤35 Gy', '<36 Gy'),
          R('Rectum', 'D10%', '≤32 Gy', '<34 Gy'),
          R('Rectum', 'D20%', '≤25 Gy', '<30 Gy'),
          R('Rectum', 'D50%', '≤18 Gy', '<19 Gy'),
          R('Bladder', 'D0.03cc', '≤39 Gy', '<40 Gy'),
          R('Bladder', 'D50%', '≤15 Gy', '<20 Gy'),
          R('Bowel', 'D0.03cc', '≤20 Gy', '<30 Gy'),
          R('Urethra', 'D0.03cc', '≤38.78 Gy', '43.5 Gy'),
          R('Penile bulb', 'D3cc', '≤55%（19.9 Gy）', '', '建議'),
        ],
      },
      {
        id: 'gu005-70', label: '70 Gy/28 fx（NRG-GU005 Arm 1，IMRT）', src: 'gu005',
        rows: [
          R('Rectum', 'D15%', '≤70 Gy', '<75 Gy'),
          R('Rectum', 'D25%', '≤65 Gy', '<70 Gy'),
          R('Rectum', 'D30%', '≤50 Gy', '<60 Gy'),
          R('Rectum', 'D50%', '≤38 Gy', '<45 Gy'),
          R('Rectum', 'D0.03cc', '≤73.5 Gy', '<75 Gy'),
          R('Bladder', 'D30%', '≤50 Gy', '<60 Gy'),
          R('Bladder', 'D50%', '≤38 Gy', '<45 Gy'),
          R('Bladder', 'D90%', '≤15 Gy', '<20 Gy'),
          R('Bowel', 'D0.03cc', '≤45 Gy', '<50 Gy'),
          R('Penile bulb', 'Dmean', '≤52.5 Gy', '', '建議'),
        ],
      },
      {
        id: 'pace-62', label: '62 Gy/20 fx（PACE Table 4）', src: 'pace',
        note: '「限制」為 mandatory，「可接受偏差」欄改放 optimal 目標。',
        rows: [
          R('Rectum', 'V24', '—', 'optimal <80%'),
          R('Rectum', 'V32', '—', 'optimal <65%'),
          R('Rectum', 'V40', '<60%', 'optimal <50%'),
          R('Rectum', 'V48', '<50%', 'optimal <35%'),
          R('Rectum', 'V52', '<30%', ''),
          R('Rectum', 'V56', '<25%', 'optimal <15%'),
          R('Rectum', 'V60', '<5%', 'optimal <3%'),
          R('Bladder', 'V40', '<50%'),
          R('Bladder', 'V48', '<25%'),
          R('Bladder', 'V59', '<15%', 'optimal <5%'),
          R('Femoral heads', 'V40', '<50%', 'optimal <5%'),
          R('Bowel', 'V40', '<17 cc'),
          R('Penile bulb', 'V40 / V48', '—', 'optimal <50% / <10%'),
        ],
      },
      {
        id: 'chhip-60', label: '60 Gy/20 fx（CHHiP）', src: 'chhip',
        note: 'CHHiP 以處方劑量百分比訂限制，各分組通用；此表換算成 60 Gy。* 為 optimal（非強制）。',
        rows: [
          R('Rectum', 'V24.6（41%）', '<80%', '', '*'),
          R('Rectum', 'V32.4（54%）', '<70%', '', '*'),
          R('Rectum', 'V40.8（68%）', '<60%'),
          R('Rectum', 'V48.6（81%）', '<50%'),
          R('Rectum', 'V52.8（88%）', '<30%'),
          R('Rectum', 'V57（95%）', '<15%'),
          R('Rectum', 'V60（100%）', '<3%'),
          R('Bladder', 'V40.8（68%）', '<50%'),
          R('Bladder', 'V48.6（81%）', '<25%'),
          R('Bladder', 'V60（100%）', '<5%'),
          R('Femoral heads', 'V40.8（68%）', '<50%'),
          R('Bowel', 'V40.8（68%）', '<17 cc'),
          R('Urethral bulb', 'V40.8（68%）', '<50%', '', '*'),
          R('Urethral bulb', 'V48.6（81%）', '<10%', '', '*'),
        ],
      },
      {
        id: 'pcs5-68', label: '68/45 Gy/25 fx（PCS5 處方＋NRG 範本限制）', src: 'nrgPros',
        note: 'PCS5（NCT01444820）：高風險攝護腺癌，攝護腺＋近端 1 cm 精囊 68 Gy、骨盆淋巴結 45 Gy，同 25 fx（SIB；T3b 整個精囊 68 Gy），合併長期 ADT。PCS5 本身的 OAR 限制公開資料查無；下表為 NRG 攝護腺 protocol 範本 v2.4.2025 Table 10（2.72 Gy 或 3.0–3.1 Gy/fx），範本註明為計畫指引、非試驗限制；% 以攝護腺／精囊處方劑量計。',
        rows: [
          R('Rectum', 'V60', '≤3%', '<8%'),
          R('Rectum', 'V56', '≤15%', '<25%'),
          R('Rectum', 'V52', '≤30%', '<35%'),
          R('Rectum', 'V48', '≤35%', '<50%'),
          R('Rectum', 'V40', '≤50%', '<60%'),
          R('Bladder', 'V60', '≤5%', '<15%'),
          R('Bladder', 'V48', '≤25%', '<30%'),
          R('Bladder', 'V40', '≤50%', '<55%'),
          R('Bowel bag', 'V40', '≤150 cc', '<195 cc'),
          R('Small bowel', 'D0.03cc', '≤47.5 Gy', '<52.5 Gy'),
          R('Sigmoid colon', 'D0.03cc', '≤50 Gy', '<55 Gy'),
          R('Femoral heads', 'V40', '≤5%', '<10%'),
          R('Penile bulb', 'Mean', '≤40 Gy', '', '建議值，不可犧牲靶區覆蓋'),
        ],
      },
      {
        id: 'pace-78', label: '78 Gy/39 fx（PACE Table 4）', src: 'pace',
        note: '「限制」為 mandatory，「可接受偏差」欄改放 optimal 目標。',
        rows: [
          R('Rectum', 'V30', '—', 'optimal <80%'),
          R('Rectum', 'V40', '—', 'optimal <65%'),
          R('Rectum', 'V50', '<60%', 'optimal <50%'),
          R('Rectum', 'V60', '<50%', 'optimal <35%'),
          R('Rectum', 'V65', '<30%', ''),
          R('Rectum', 'V70', '<25%', 'optimal <15%'),
          R('Rectum', 'V75', '<5%', 'optimal <3%'),
          R('Bladder', 'V50', '<50%'),
          R('Bladder', 'V60', '<25%'),
          R('Bladder', 'V74', '<15%', 'optimal <5%'),
          R('Femoral heads', 'V50', '<50%', 'optimal <5%'),
          R('Bowel', 'V50', '<17 cc'),
          R('Penile bulb', 'V50 / V60', '—', 'optimal <50% / <10%'),
        ],
      },
    ],
    cervix: [
      {
        id: 'emb2-ebrt', label: 'EBRT 45 Gy/25 fx（EMBRACE II）', src: 'embrace2',
        note: '「限制」為 hard constraint；備註「soft」者為 soft constraint。% 指 45 Gy 的百分比。',
        rows: [
          R('Bowel / Bladder / Rectum / Sigmoid', 'Dmax', '<105%'),
          R('Spinal cord', 'Dmax', '<48 Gy'),
          R('Femoral heads', 'Dmax', '<50 Gy'),
          R('Kidney', 'Dmean', '<15 Gy', '', 'soft <10 Gy'),
          R('Body', 'Dmax', '<107%'),
          R('Duodenum', 'V55', '<15 cm³'),
          R('Ovaries（移位）', 'Dmean', '<8 Gy', '', 'soft <5 Gy'),
          R('Bowel', 'V40 / V30', '<250 cm³ / <500 cm³', '', 'soft；照主動脈旁時 <300 / <650 cm³'),
          R('Bladder', 'V40 / V30', '<60% / <80%', '', 'soft'),
          R('Rectum', 'V40 / V30', '<75% / <95%', '', 'soft'),
          R('Vagina', 'D at PIBS−2cm', '<5 Gy', '', 'soft'),
        ],
      },
      {
        id: 'emb2-bt', label: 'EBRT＋近接治療 累計 EQD2（EMBRACE II）', src: 'embrace2',
        note: 'EQD2：OAR α/β 3、腫瘤 α/β 10。「限制」為 planning aim，「可接受偏差」為 limit。',
        rows: [
          R('Bladder', 'D2cm³', '<80 Gy', '<90 Gy'),
          R('Rectum', 'D2cm³', '<65 Gy', '<75 Gy'),
          R('Recto-vaginal point', 'Dose', '<65 Gy', '<75 Gy'),
          R('Sigmoid / Bowel', 'D2cm³', '<70 Gy', '<75 Gy'),
          R('CTV-HR（目標）', 'D90', '>90 Gy 且 <95 Gy', '>85 Gy'),
          R('GTVres（目標）', 'D98', '>95 Gy', '>90 Gy'),
          R('CTV-HR（目標）', 'D98', '>75 Gy'),
          R('CTV-IR（目標）', 'D98', '>60 Gy'),
          R('Point A（目標）', 'Dose', '>65 Gy'),
        ],
      },
      {
        id: 'gy006', label: 'IMRT 45 Gy/25 fx＋累計 EQD2（NRG-GY006）', src: 'gy006',
        rows: [
          R('Bladder', 'D50%', '≤45 Gy', '≤55 Gy'),
          R('Bladder', 'Dmax', '≤50 Gy', '≤57.5 Gy'),
          R('Rectum', 'D50%', '≤45 Gy', '≤54 Gy'),
          R('Rectum', 'D60%', '≤30 Gy', '≤50 Gy'),
          R('Rectum', 'Dmax', '≤50 Gy', '≤55 Gy'),
          R('Bowel', 'D30%', '≤40 Gy', '≤50 Gy'),
          R('Bowel', 'Dmax', '≤59.4 Gy', '≤62.1 Gy'),
          R('Bowel', 'V45', '≤200 cc', '≤250 cc'),
          R('Bone marrow', 'Dmean', '≤27 Gy', '≤29 Gy'),
          R('Bone marrow', 'V10', '≤85.5%', '≤90%'),
          R('Bone marrow', 'V20', '≤66%', '≤75%'),
          R('Femurs', 'D15%', '≤30 Gy', '≤50 Gy'),
          R('Femurs', 'Dmax', '≤50 Gy', '≤55 Gy'),
          R('Bladder（累計 EQD2）', 'D2cc', '≤90 Gy', '≤95 Gy'),
          R('Rectum（累計 EQD2）', 'D2cc', '≤75 Gy', '≤80 Gy'),
          R('Sigmoid（累計 EQD2）', 'D2cc', '≤75 Gy', '≤80 Gy'),
          R('Vaginal surface（累計 EQD2）', 'Dose', '≤150 Gy', '≤200 Gy'),
        ],
      },
    ],
    endometrium: [],
    rectal: [
      {
        id: 'prospect-504', label: '50.4 Gy/28 fx（PROSPECT N1048；45 Gy＋boost 5.4 Gy）', src: 'prospect',
        note: '試驗列為 guideline，不算違規。',
        rows: [
          R('Small bowel', 'V35', '≤150 cc'),
          R('Small bowel', 'V40', '≤70 cc'),
          R('Small bowel', 'V45', '≤35 cc'),
          R('Small bowel', 'Dmax', '<50 Gy（不得有體積 >50 Gy）'),
          R('Femoral heads', 'V30', '≤50%'),
          R('Femoral heads', 'V40', '≤40%'),
          R('Femoral heads', 'V45', '≤5%'),
          R('Femoral heads', 'Dmax', '<50 Gy'),
          R('Bladder', 'Dmean', '<40 Gy'),
        ],
      },
      {
        id: 'rapido-25', label: '25 Gy/5 fx（RAPIDO）', src: 'rapidoProt',
        note: 'RAPIDO protocol 未列 OAR 劑量限制；短程放療請依各院常規，或參考下方 QUANTEC。',
        rows: [],
      },
    ],
    general: [],
  };

  // ------------------------------------------------------------------ α/β
  /** 腫瘤 α/β：依指引（攝護腺 EAU 1.5、乳癌 RCR 3、直腸 ESTRO 5；使用者 2026-12-18 指定），note 附試驗估計；無依據者標「慣用值」 */
  const TUMOR_AB = {
    hn: { ab: 10, src: '', note: '慣用值；未找到頭頸癌試驗推得的估計' },
    nsclc: { ab: 10, src: '', note: '慣用值；未找到肺癌試驗推得的估計' },
    sclc: { ab: 10, src: '', note: '慣用值' },
    breast: { ab: 3, src: 'rcr4Breast', note: 'RCR 2024 第四版；START 試驗估計 3.5（95% CI 1.2–5.7）' },
    prostate: { ab: 1.5, src: 'eauPca', note: 'EAU 2026；CHHiP 估計 1.8、統合分析 1.6（Vogelius 2020）' },
    cervix: { ab: 10, src: 'embrace2', note: 'EMBRACE II 計算 EQD2 用的腫瘤 α/β' },
    endometrium: { ab: 10, src: '', note: '慣用值' },
    rectal: { ab: 5, src: 'estroRectal', note: 'ESTRO 2026 直腸癌劑量提升共識；Suwinski 2007 估計 5.06（95% CI −0.1–10.3）' },
    general: { ab: 10, src: '', note: '慣用值' },
  };
  /** OAR α/β：BED 計算器一併列出 */
  const OAR_AB = [
    { name: 'OAR 晚期反應（通用）', ab: 3, src: 'embrace2', note: 'EMBRACE II 用 3' },
    { name: 'Lung／cord／heart／brachial plexus', ab: 2.5, src: 'lu004', note: 'NRG-LU004 劑量換算表' },
    { name: 'Esophagus', ab: 10, src: 'lu004', note: 'NRG-LU004' },
    { name: 'Rectum（攝護腺試驗）', ab: 3, src: 'embrace2', note: '晚期反應慣用值' },
  ];

  /** BED／EQD2；輸入總劑量 D、單次 d、次數 n 任兩個 */
  function solveDose({ total, perFx, fx }) {
    const ok = (v) => typeof v === 'number' && isFinite(v) && v > 0;
    let D = ok(total) ? total : null;
    let d = ok(perFx) ? perFx : null;
    let n = ok(fx) ? fx : null;
    if (D && d && !n) n = D / d;
    else if (D && n && !d) d = D / n;
    else if (d && n && !D) D = d * n;
    else if (D && d && n && Math.abs(D - d * n) > 1e-6) D = d * n; // 三個都填但不一致：以 d × n 為準
    if (!(D && d && n)) return null;
    return { total: D, perFx: d, fx: n };
  }
  function bed(D, d, ab) { return D * (1 + d / ab); }
  function eqd2(D, d, ab) { return bed(D, d, ab) / (1 + 2 / ab); }

  // ------------------------------------------------------------------ Toxicity
  const CTC = {
    dermatitis: { term: 'Dermatitis radiation', g: ['Faint erythema or dry desquamation', 'Moderate to brisk erythema; patchy moist desquamation, mostly confined to skin folds and creases; moderate edema', 'Moist desquamation in areas other than skin folds and creases; bleeding induced by minor trauma or abrasion', 'Life-threatening consequences; skin necrosis or ulceration of full thickness dermis; spontaneous bleeding from involved site; skin graft indicated', 'Death'] },
    mucositis: { term: 'Mucositis oral', g: ['Asymptomatic or mild symptoms; intervention not indicated', 'Moderate pain or ulcer that does not interfere with oral intake; modified diet indicated', 'Severe pain; interfering with oral intake', 'Life-threatening consequences; urgent intervention indicated', 'Death'] },
    drymouth: { term: 'Dry mouth', g: ['Symptomatic (e.g., dry or thick saliva) without significant dietary alteration; unstimulated saliva flow >0.2 ml/min', 'Moderate symptoms; oral intake alterations (e.g., copious water, other lubricants, diet limited to purees and/or soft, moist foods); unstimulated saliva 0.1 to 0.2 ml/min', 'Inability to adequately aliment orally; tube feeding or TPN indicated; unstimulated saliva <0.1 ml/min', '—', '—'] },
    dysphagia: { term: 'Dysphagia', g: ['Symptomatic, able to eat regular diet', 'Symptomatic and altered eating/swallowing', 'Severely altered eating/swallowing; tube feeding, TPN, or hospitalization indicated', 'Life-threatening consequences; urgent intervention indicated', 'Death'] },
    dysgeusia: { term: 'Dysgeusia', g: ['Altered taste but no change in diet', 'Altered taste with change in diet (e.g., oral supplements); noxious or unpleasant taste; loss of taste', '—', '—', '—'] },
    esophagitis: { term: 'Esophagitis', g: ['Asymptomatic; clinical or diagnostic observations only; intervention not indicated', 'Symptomatic; altered eating/swallowing; oral supplements indicated', 'Severely altered eating/swallowing; tube feeding, TPN, or hospitalization indicated', 'Life-threatening consequences; urgent operative intervention indicated', 'Death'] },
    pneumonitis: { term: 'Pneumonitis', g: ['Asymptomatic; clinical or diagnostic observations only; intervention not indicated', 'Symptomatic; medical intervention indicated; limiting instrumental ADL', 'Severe symptoms; oxygen indicated; limiting self-care ADL', 'Life-threatening respiratory compromise; urgent intervention indicated (e.g., tracheotomy or intubation)', 'Death'] },
    cough: { term: 'Cough', g: ['Mild symptoms; nonprescription intervention indicated', 'Moderate symptoms, medical intervention indicated; limiting instrumental ADL', 'Severe symptoms; limiting self-care ADL', '—', '—'] },
    diarrhea: { term: 'Diarrhea', g: ['Change in consistency or frequency', 'Increase of 4–6 stools per day over baseline; moderate increase in ostomy output compared to baseline; limiting instrumental ADL', 'Increase of ≥7 stools per day over baseline; hospitalization indicated; severe increase in ostomy output compared to baseline requires IV intervention; limiting self-care ADL', 'Life-threatening consequences; urgent intervention indicated', 'Death'] },
    proctitis: { term: 'Proctitis', g: ['Rectal discomfort, intervention not indicated', 'Symptomatic (e.g., rectal discomfort, passing blood or mucus); fecal urgency or stool incontinence; medical intervention indicated; limiting instrumental ADL', 'Severe symptoms; limiting self-care ADL', 'Life-threatening consequences; urgent intervention indicated', 'Death'] },
    cystitis: { term: 'Cystitis noninfective', g: ['Microscopic hematuria; minimal increase in frequency, urgency, dysuria, or nocturia; new onset of incontinence', 'Moderate hematuria; moderate increase in frequency, urgency, dysuria, nocturia or incontinence; urinary catheter placement or bladder irrigation indicated; limiting instrumental ADL', 'Gross hematuria; transfusion, IV medications, or hospitalization indicated; elective invasive intervention indicated', 'Life-threatening consequences; urgent invasive intervention indicated', 'Death'] },
    frequency: { term: 'Urinary frequency／urgency', g: ['Present', 'Medical management indicated; limiting instrumental ADL', '—', '—', '—'] },
    nausea: { term: 'Nausea', g: ['Loss of appetite without alteration in eating habits', 'Oral intake decreased without significant weight loss, dehydration or malnutrition; IV intervention indicated', 'Inadequate oral caloric or fluid intake; tube feeding, TPN, or hospitalization indicated', '—', '—'] },
    fatigue: { term: 'Fatigue', g: ['Fatigue relieved by rest', 'Fatigue not relieved by rest; limiting instrumental ADL', 'Fatigue not relieved by rest, limiting self-care ADL', '—', '—'] },
    vaginal: { term: 'Vaginal stricture', g: ['Asymptomatic; mild vaginal shortening or narrowing', 'Vaginal narrowing and/or shortening not interfering with physical examination', 'Vaginal narrowing and/or shortening interfering with the use of tampons, sexual activity or physical examination', '—', 'Death'] },
    ed: { term: 'Erectile dysfunction', g: ['Decrease in erectile function (frequency or rigidity of erections) but intervention not indicated', 'Decrease in erectile function, erectile intervention indicated (e.g., medication or mechanical devices such as penile pump)', 'Decrease in erectile function but erectile intervention not helpful; placement of a permanent penile prosthesis indicated', '—', '—'] },
    breastpain: { term: 'Breast pain', g: ['Mild pain', 'Moderate pain; limiting instrumental ADL', 'Severe pain; limiting self-care ADL', '—', '—'] },
    weight: { term: 'Weight loss', g: ['5 – <10% from baseline; intervention not indicated', '10 – <20% from baseline; nutritional support indicated', '≥20% from baseline; tube feeding or TPN indicated', '—', '—'] },
  };

  /** RTOG：急性（Cox 1995）與 RTOG/EORTC 晚期，G1–G4（G5 均為死亡） */
  const RTOG = {
    'acute-skin': { kind: '急性', organ: 'Skin', g: ['Follicular, faint or dull erythema / epilation / dry desquamation / decreased sweating', 'Tender or bright erythema, patchy moist desquamation / moderate edema', 'Confluent, moist desquamation other than skin folds, pitting edema', 'Ulceration, hemorrhage, necrosis'] },
    'acute-mucous': { kind: '急性', organ: 'Mucous membrane', g: ['Injection / may experience mild pain not requiring analgesic', 'Patchy mucositis which may produce an inflammatory serosanguinous discharge / may experience moderate pain requiring analgesia', 'Confluent fibrinous mucositis / may include severe pain requiring narcotic', 'Ulceration, hemorrhage or necrosis'] },
    'acute-salivary': { kind: '急性', organ: 'Salivary gland', g: ['Mild mouth dryness / slightly thickened saliva / may have slightly altered taste such as metallic taste / these changes not reflected in alteration in baseline feeding behavior', 'Moderate to complete dryness / thick, sticky saliva / markedly altered taste', '—', 'Acute salivary gland necrosis'] },
    'acute-pharynx': { kind: '急性', organ: 'Pharynx & esophagus', g: ['Mild dysphagia or odynophagia / may require topical anesthetic or non-narcotic analgesics / may require soft diet', 'Moderate dysphagia or odynophagia / may require narcotic analgesics / may require puree or liquid diet', 'Severe dysphagia or odynophagia with dehydration or weight loss (>15% from pre-treatment baseline) requiring N-G feeding tube, I.V. fluids or hyperalimentation', 'Complete obstruction, ulceration, perforation, fistula'] },
    'acute-upperGI': { kind: '急性', organ: 'Upper G.I.', g: ['Anorexia with ≤5% weight loss / nausea not requiring antiemetics / abdominal discomfort not requiring parasympatholytic drugs or analgesics', 'Anorexia with ≤15% weight loss / nausea and/or vomiting requiring antiemetics / abdominal pain requiring analgesics', 'Anorexia with >15% weight loss or requiring N-G tube or parenteral support; nausea and/or vomiting requiring tube or parenteral support / abdominal pain, severe despite medication / hematemesis or melena / abdominal distention', 'Ileus, subacute or acute obstruction, perforation, GI bleeding requiring transfusion / abdominal pain requiring tube decompression or bowel diversion'] },
    'acute-lowerGI': { kind: '急性', organ: 'Lower G.I. including pelvis', g: ['Increased frequency or change in quality of bowel habits not requiring medication / rectal discomfort not requiring analgesics', 'Diarrhea requiring parasympatholytic drugs (e.g., Lomotil) / mucous discharge not necessitating sanitary pads / rectal or abdominal pain requiring analgesics', 'Diarrhea requiring parenteral support / severe mucous or blood discharge necessitating sanitary pads / abdominal distention', 'Acute or subacute obstruction, fistula or perforation; GI bleeding requiring transfusion; abdominal pain or tenesmus requiring tube decompression or bowel diversion'] },
    'acute-lung': { kind: '急性', organ: 'Lung', g: ['Mild symptoms of dry cough or dyspnea on exertion', 'Persistent cough requiring narcotic, antitussive agents / dyspnea with minimal effort but not at rest', 'Severe cough unresponsive to narcotic antitussive agent or dyspnea at rest / clinical or radiologic evidence of acute pneumonitis / intermittent oxygen or steroids may be required', 'Severe respiratory insufficiency / continuous oxygen or assisted ventilation'] },
    'acute-gu': { kind: '急性', organ: 'Genitourinary', g: ['Frequency of urination or nocturia twice pretreatment habit / dysuria, urgency not requiring medication', 'Frequency of urination or nocturia which is less frequent than every hour; dysuria, urgency, bladder spasm requiring local anesthetic (e.g., Pyridium)', 'Frequency with urgency and nocturia hourly or more frequently / dysuria, pelvis pain or bladder spasm requiring regular, frequent narcotic / gross hematuria with or without clot passage', 'Hematuria requiring transfusion / acute bladder obstruction not secondary to clot passage, ulceration or necrosis'] },
    'late-skin': { kind: '晚期', organ: 'Skin', g: ['Slight atrophy; pigmentation change; some hair loss', 'Patch atrophy; moderate telangiectasia; total hair loss', 'Marked atrophy; gross telangiectasia', 'Ulceration'] },
    'late-subcut': { kind: '晚期', organ: 'Subcutaneous tissue', g: ['Slight induration (fibrosis) and loss of subcutaneous fat', 'Moderate fibrosis but asymptomatic; slight field contracture; <10% linear reduction', 'Severe induration and loss of subcutaneous tissue; field contracture; >10% linear measurement', 'Necrosis'] },
    'late-mucous': { kind: '晚期', organ: 'Mucous membrane', g: ['Slight atrophy and dryness', 'Moderate atrophy and telangiectasia; little mucous', 'Marked atrophy with complete dryness; severe telangiectasia', 'Ulceration'] },
    'late-salivary': { kind: '晚期', organ: 'Salivary glands', g: ['Slight dryness of mouth; good response on stimulation', 'Moderate dryness of mouth; poor response on stimulation', 'Complete dryness of mouth; no response on stimulation', 'Fibrosis'] },
    'late-lung': { kind: '晚期', organ: 'Lung', g: ['Asymptomatic or mild symptoms (dry cough); slight radiographic appearances', 'Moderate symptomatic fibrosis or pneumonitis (severe cough); low grade fever; patchy radiographic appearances', 'Severe symptomatic fibrosis or pneumonitis; dense radiographic changes', 'Severe respiratory insufficiency / continuous O2 / assisted ventilation'] },
    'late-esophagus': { kind: '晚期', organ: 'Esophagus', g: ['Mild fibrosis; slight difficulty in swallowing solids; no pain on swallowing', 'Unable to take solid food normally; swallowing semi-solid food; dilatation may be indicated', 'Severe fibrosis; able to swallow only liquids; may have pain on swallowing; dilation required', 'Necrosis / perforation, fistula'] },
    'late-bowel': { kind: '晚期', organ: 'Small / large intestine', g: ['Mild diarrhea; mild cramping; bowel movement 5 times daily; slight rectal discharge or bleeding', 'Moderate diarrhea and colic; bowel movement >5 times daily; excessive rectal mucus or intermittent bleeding', 'Obstruction or bleeding requiring surgery', 'Necrosis / perforation, fistula'] },
    'late-bladder': { kind: '晚期', organ: 'Bladder', g: ['Slight epithelial atrophy; minor telangiectasia (microscopic hematuria)', 'Moderate frequency; generalized telangiectasia; intermittent macroscopic hematuria', 'Severe frequency and dysuria; severe generalized telangiectasia (often with petechiae); frequent hematuria; reduction in bladder capacity (<150 cc)', 'Necrosis / contracted bladder (capacity <100 cc); severe hemorrhagic cystitis'] },
  };

  const NO_TW = '未找到台灣醫院衛教單張';
  /** 藥物：name 學名（商品名）、dose 用法用量、src 實證、tw 台灣醫院衛教頁 */
  const D = (name, dose, src, tw) => ({ name, dose, src: src || '', tw: tw || '' });
  const TW = {
    benzydamine: TPE + 'fcfe9492-b742-4c5a-8230-7331f08d959d.pdf',
    mometasone: TPE + 'd7a91338-28f9-47ed-abf5-8cde26d212e1.pdf',
    pilocarpine: TPE + '69da9ddb-36b5-41b1-81dd-515cd20c4596.pdf',
    loperamide: TPE + '0e9d5c91-1862-44ed-bfc4-67c7838c74df.pdf',
    tamsulosin: TPE + 'c64e8bb4-b5c8-486f-a554-c026b5ed9324.pdf',
    sildenafil: TPE + '87051c2a-45e9-4c38-86bb-e04dce3bc64f.pdf',
    sulfasalazine: TPE + '967476c1-0c25-4ee7-9f03-c657c8f33909.pdf',
    prednisolone: TPE + '85744d51-3582-40a7-8080-1d6eae4f810a.pdf',
  };

  /** 副作用：ctc 對 CTC、rtog 對 RTOG 的 key；mgmt 每點附來源 */
  const TOX = {
    dermatitis: {
      name: '放射性皮膚炎', ctc: 'dermatitis', rtog: ['acute-skin', 'late-skin', 'late-subcut'],
      mgmt: [
        ['預防：照射區塗中效類固醇（mometasone 或 betamethasone）有效', 'masccDerm'],
        ['預防：Mepitel film／Hydrofilm 敷料；已發生濕性脫皮可用 Mepilex Lite', 'masccDerm'],
        ['治療：冷敷＋外用類固醇', 's3'],
      ],
      drugs: [D('Mometasone furoate 0.1% cream（Elomet 皚膚美得）', '每日 1–2 次，照射區薄擦（台灣單張）', 'masccDerm', TW.mometasone)],
    },
    mucositis: {
      name: '口腔黏膜炎', ctc: 'mucositis', rtog: ['acute-mucous', 'late-mucous'],
      mgmt: [
        ['Benzydamine 漱口：建議用於頭頸 RT <50 Gy 預防；RT 併用化療為 suggestion', 'mascc2020'],
        ['口腔黏膜炎疼痛（RT 併用化療）：0.2% morphine 漱口液（suggestion）', 'mascc2020'],
        ['不建議用 sucralfate 預防或治療', 'mascc2020'],
        ['疼痛控制、含類鴉片漱口液', 's3'],
      ],
      drugs: [
        D('Benzydamine HCl（Difflam 得伏寧）', '試驗用漱口液；台灣單張為 3 mg/ml 噴劑：每次 2–4 噴，每 1.5–3 小時一次，連續不超過 7 天', 'mascc2020', TW.benzydamine),
        D('Morphine 0.2% mouthwash', '各院自製配方，劑量依院內規範', 'mascc2020', ''),
      ],
    },
    drymouth: {
      name: '口乾（唾液腺）', ctc: 'drymouth', rtog: ['acute-salivary', 'late-salivary'],
      mgmt: [
        ['優先以保護唾液腺的照射技術預防', 'xero2021'],
        ['放療後：可考慮 pilocarpine 或 cevimeline、針灸、TENS', 'xero2021'],
        ['潤滑劑、人工唾液、無糖口香糖緩解症狀', 'xero2021'],
      ],
      drugs: [D('Pilocarpine HCl 5 mg（Salagen 舒樂津）', '起始 5 mg TID，依反應調整（台灣單張）；台大衛教：每日 15–30 mg，至少服用 2 個月才看得出效果', 'xero2021', TW.pilocarpine)],
    },
    dysphagia: {
      name: '吞嚥困難／咽喉食道炎', ctc: 'dysphagia', rtog: ['acute-pharynx', 'late-esophagus'],
      mgmt: [['疼痛控制、營養支持；體重下降 >10% 考慮管灌', 's3']],
      drugs: [],
    },
    esophagitis: {
      name: '放射性食道炎', ctc: 'esophagitis', rtog: ['acute-pharynx', 'late-esophagus'],
      mgmt: [['以止痛與營養支持為主；目前指引無特定藥物推薦', 's3']],
      drugs: [],
    },
    dysgeusia: { name: '味覺改變', ctc: 'dysgeusia', rtog: [], mgmt: [['營養諮詢、調整飲食', 's3']], drugs: [] },
    weight: { name: '體重減輕', ctc: 'weight', rtog: ['acute-upperGI'], mgmt: [['營養諮詢與支持；必要時管灌', 's3']], drugs: [] },
    pneumonitis: {
      name: '放射性肺炎', ctc: 'pneumonitis', rtog: ['acute-lung', 'late-lung'],
      mgmt: [
        ['先排除感染；有症狀者 prednisone 1 mg/kg/day 2–4 週，之後 6–12 週慢慢減量', 'rili'],
      ],
      drugs: [D('Prednisolone 5 mg（Compesolon 康速龍）', '肺炎：1 mg/kg/day（prednisone 等效劑量）2–4 週後慢慢減量 6–12 週', 'rili', TW.prednisolone)],
    },
    cough: { name: '咳嗽', ctc: 'cough', rtog: ['acute-lung'], mgmt: [['評估是否為放射性肺炎或感染', 'rili']], drugs: [] },
    breastpain: { name: '乳房疼痛', ctc: 'breastpain', rtog: ['acute-skin'], mgmt: [['止痛藥；合併皮膚炎依皮膚炎處理', 's3']], drugs: [] },
    diarrhea: {
      name: '腹瀉（放射性腸炎）', ctc: 'diarrhea', rtog: ['acute-lowerGI', 'late-bowel'],
      mgmt: [
        ['Loperamide 為標準治療', 'benson'],
        ['預防：含 Lactobacillus 的益生菌（suggestion）', 'mascc2020'],
        ['預防：sulfasalazine 500 mg BID（suggestion）；不建議 5-ASA、口服 sucralfate、misoprostol 栓劑', 'mascc2014'],
        ['高纖飲食、益生菌', 's3'],
      ],
      drugs: [
        D('Loperamide 2 mg（Imodium）', '首次 2 顆（4 mg），之後每次稀便後 1 顆，每日最多 8 顆（16 mg）（台灣單張）', 'benson', TW.loperamide),
        D('Sulfasalazine 500 mg（撒樂腸溶錠）', '500 mg PO BID，用於骨盆放療期間預防', 'mascc2014', TW.sulfasalazine),
      ],
    },
    proctitis: {
      name: '放射性直腸炎', ctc: 'proctitis', rtog: ['acute-lowerGI', 'late-bowel'],
      mgmt: [
        ['慢性直腸炎合併出血：sucralfate 灌腸（suggestion）', 'mascc2014'],
        ['放射性直腸炎：高壓氧（suggestion）', 'mascc2020'],
        ['預防：不建議 mesalazine、misoprostol、sucralfate、hydrocortisone foam', 's3'],
      ],
      drugs: [D('Sucralfate enema', '各院自製配方，劑量依院內規範', 'mascc2014', '')],
    },
    cystitis: {
      name: '放射性膀胱炎／頻尿', ctc: 'cystitis', rtog: ['acute-gu', 'late-bladder'],
      mgmt: [
        ['先排除泌尿道感染', 's3'],
        ['阻塞症狀：tamsulosin；膀胱過動：trospium；NSAIDs／celecoxib 止痛；不建議蔓越莓', 's3'],
      ],
      drugs: [
        D('Tamsulosin 0.4 mg（Harnalidge 活路利淨）', '0.4 mg PO QD（台灣單張）', 's3', TW.tamsulosin),
        D('Trospium', '劑量依仿單', 's3', ''),
      ],
    },
    frequency: { name: '頻尿／急尿', ctc: 'frequency', rtog: ['acute-gu'], mgmt: [['同放射性膀胱炎：排除感染後依症狀用藥', 's3']], drugs: [] },
    ed: {
      name: '勃起功能障礙', ctc: 'ed', rtog: [],
      mgmt: [
        ['PDE5 抑制劑為第一線治療；不建議作為預防', 's3'],
        ['放療後 ED：sildenafil 50→100 mg 隨機對照試驗有效', 'incrocci'],
      ],
      drugs: [D('Sildenafil（Viagra 威而鋼）', '性行為前 1–4 小時 25–100 mg，每日最多一次（台灣單張）；試驗 50 mg 起、可調至 100 mg', 'incrocci', TW.sildenafil)],
    },
    vaginal: {
      name: '陰道狹窄', ctc: 'vaginal', rtog: ['late-mucous'],
      mgmt: [
        ['陰道擴張器＋潤滑劑，預防與治療皆可', 's3'],
        ['擴張器實證回顧', 'dilator'],
        ['局部雌激素在子宮內膜癌有爭議', 's3'],
      ],
      drugs: [],
    },
    nausea: {
      name: '噁心嘔吐', ctc: 'nausea', rtog: ['acute-upperGI'],
      mgmt: [
        ['依照射部位分級：上腹部為中度風險 → 5-HT3 拮抗劑 ± 短期 dexamethasone 預防', 'rinv2023'],
        ['頭頸／胸腔／骨盆為低風險 → 有症狀再用 dexamethasone、dopamine 拮抗劑或 5-HT3 拮抗劑', 'rinv2023'],
        ['同步 weekly cisplatin 40：5-HT3 拮抗劑＋dexamethasone＋NK1 拮抗劑 day 1，dexamethasone day 2–4', 'rinv2023'],
      ],
      drugs: [D('Ondansetron（5-HT3 拮抗劑）', '指引引用的試驗：8 mg PO BID；實際劑量依仿單與院內規範', 'rinv2023', '')],
    },
    fatigue: {
      name: '疲憊', ctc: 'fatigue', rtog: [],
      mgmt: [['運動、認知行為治療、正念、太極／氣功；可考慮花旗蔘（American ginseng）', 'fatigue']],
      drugs: [],
    },
  };
  const TOX_BY_CANCER = {
    hn: ['mucositis', 'dermatitis', 'drymouth', 'dysphagia', 'dysgeusia', 'weight', 'nausea', 'fatigue'],
    nsclc: ['esophagitis', 'pneumonitis', 'cough', 'dermatitis', 'nausea', 'fatigue'],
    sclc: ['esophagitis', 'pneumonitis', 'cough', 'dermatitis', 'nausea', 'fatigue'],
    breast: ['dermatitis', 'breastpain', 'pneumonitis', 'fatigue'],
    prostate: ['cystitis', 'frequency', 'diarrhea', 'proctitis', 'ed', 'fatigue'],
    cervix: ['diarrhea', 'proctitis', 'cystitis', 'nausea', 'vaginal', 'fatigue'],
    endometrium: ['diarrhea', 'proctitis', 'cystitis', 'nausea', 'vaginal', 'fatigue'],
    rectal: ['diarrhea', 'proctitis', 'cystitis', 'dermatitis', 'nausea', 'fatigue'],
    general: ['dermatitis', 'nausea', 'fatigue'],
  };


  // 各癌別的 NCCN 指引頁（只放連結，不放 NCCN 內容；id 由搜尋確認，其餘連總目錄）
  const NCCN_URL = (id) => 'https://www.nccn.org/guidelines/guidelines-detail?category=1&id=' + id;
  const NCCN = {
    hn: NCCN_URL(1437), breast: NCCN_URL(1419), prostate: NCCN_URL(1459), nsclc: NCCN_URL(1450),
    endometrium: NCCN_URL(1473), rectal: NCCN_URL(1461),
    sclc: 'https://www.nccn.org/guidelines/category_1', cervix: 'https://www.nccn.org/guidelines/category_1',
    general: 'https://www.nccn.org/guidelines/category_1',
  };

  // ------------------------------------------------------------------ MO
  // [藥物, 用法用量, 使用時機, 常見副作用, 來源, 備註]
  const M = (drug, dose, timing, ae, src, note) => ({ drug, dose, timing, ae, src, note: note || '' });
  const MO = {
    hn: [
      M('Cisplatin（weekly）', '40 mg/m² 每週一次，與 RT 同步（術後 JCOG1008 為 7 次）', 'CCRT（根治性／術後）', '根治性：≥G3 AE 44.7%（q3w 為 60.7%），住院較少；常見：噁心嘔吐、腎毒性、聽力受損、骨髓抑制（仿單）', 'concert', 'ConCERT（非鼻咽、70 Gy）與 JCOG1008（術後高風險）皆證實不劣於 q3w'),
      M('Cisplatin（q3w）', '100 mg/m² 每 3 週（RT day 1、22、43）', 'CCRT', '≥G3 AE 60.7%；噁心嘔吐、腎毒性、聽力受損', 'concert', '傳統標準'),
      M('Cisplatin weekly 30 mg/m²（勿用）', '—', 'CCRT（術後為主）', '—', 'tata', 'Tata 試驗：weekly 30 的局部控制劣於 q3w 100，不建議用 30'),
      M('Cetuximab', '400 mg/m² loading（RT 前 5–7 天），之後 250 mg/m² 每週 ×7', 'Bio-RT（不能用 cisplatin 時）', '痤瘡樣皮疹、輸注反應', 'bonner', 'RTOG 1016：HPV+ 口咽用 cetuximab 存活劣於 cisplatin，cisplatin 可用者不應替換'),
      M('Gemcitabine＋Cisplatin（鼻咽 GP 誘導）', 'Gemcitabine 1 g/m² D1、D8＋Cisplatin 80 mg/m² D1，q3w ×3；之後 CCRT cisplatin 100 mg/m² q3w', '鼻咽癌誘導化療 → CCRT', 'G3–4 急性 AE 75.7%：嗜中性球低下、血小板低下、貧血、噁心嘔吐', 'npcGp'),
      M('Capecitabine（鼻咽 metronomic 輔助）', '650 mg/m² BID，連續 1 年（CRT 結束後 12–16 週開始）', '鼻咽癌 CCRT 後輔助', '手足症候群（G3 9%）；G3 AE 17%', 'npcCape', '高風險 III–IVA（排除 T3–4N0、T3N1）'),
    ],
    nsclc: [
      M('Carboplatin＋Paclitaxel（weekly）', 'Carboplatin AUC 2＋Paclitaxel 45 mg/m² 每週，與 RT 同步；之後鞏固 paclitaxel 200 mg/m²＋carboplatin AUC 6 ×2', 'CCRT（60 Gy/30 fx）', '骨髓抑制、食道炎、神經病變（仿單）', 'rtog0617', 'RTOG 0617：74 Gy 不優於 60 Gy 且可能有害'),
      M('Durvalumab', 'PACIFIC：10 mg/kg IV q2w，最長 12 個月；NRG-LU004 用固定劑量 1500 mg', 'CCRT 後鞏固（未惡化者）', '免疫相關副作用、肺炎', 'pacific', 'EGFR 突變者改用 osimertinib（LAURA）'),
      M('Osimertinib', '80 mg PO QD（可降至 40 mg），持續到惡化或無法耐受', 'CCRT 後鞏固（EGFR 突變）', '腹瀉、皮疹、甲溝炎（仿單）', 'laura', 'LAURA：PFS 39.1 vs 5.6 個月'),
    ],
    sclc: [
      M('Cisplatin＋Etoposide', 'Etoposide 100 mg/m² D1–3＋Cisplatin 75 mg/m² D1（或 25 mg/m² D1–3），q3w ×4–6；RT 從第 22 天（第 2 週期）開始', 'CCRT（45 Gy/30 fx BID 或 66 Gy/33 fx）', 'G3–4 嗜中性球低下 65–74%；G3–4 食道炎 19%', 'convert'),
      M('Cisplatin／Carboplatin＋Etoposide（LU005 方案）', 'Cisplatin 60 mg/m² D1＋Etoposide 120 mg/m² D1–3；或 Carboplatin AUC 5 D1＋Etoposide 100 mg/m² D1–3，q3w', 'CCRT', '骨髓抑制（仿單）', 'lu005'),
      M('Durvalumab', '1500 mg IV q4w，最長 24 個月', 'CCRT 後鞏固（未惡化者）', 'G3–4 AE 24.4%（安慰劑 24.2%）；G3–4 肺炎 3.1%', 'adriatic', 'ADRIATIC：OS 55.9 vs 33.4 個月'),
    ],
    breast: [
      M('Trastuzumab', '6 mg/kg IV q3w（KATHERINE 對照組）', '輔助；可與 RT 同時進行', '心臟毒性（LVEF 下降）', 'n9831', 'N9831：RT 同時給 trastuzumab 未增加急性副作用'),
      M('Trastuzumab emtansine（T-DM1）', '3.6 mg/kg IV q3w ×14 週期', 'HER2+ 術前治療後殘存病灶 → 輔助', '血小板低下、肝指數上升、神經病變（仿單）', 'katherine'),
      M('Capecitabine', '1250 mg/m² BID D1–14，q3w ×6–8 週期', 'HER2− 術前化療後殘存病灶 → 輔助（通常 RT 後，不同步）', '手足症候群 73.4%', 'createx'),
      M('Olaparib', '300 mg PO BID ×1 年', 'gBRCA、高風險 HER2− → 輔助', '噁心、疲倦、貧血（仿單）', 'olympia'),
      M('Abemaciclib', '150 mg PO BID ×2 年＋內分泌治療', 'HR+/HER2− 淋巴結陽性高風險 → 輔助', '腹瀉、嗜中性球低下（仿單）', 'monarche'),
      M('Ribociclib', '400 mg PO QD，服 3 週停 1 週，共 3 年＋NSAI', 'HR+/HER2− 早期 → 輔助', '嗜中性球低下、肝指數上升、QT 延長（仿單）', 'natalee'),
    ],
    prostate: [
      M('ADT 短期（4 個月）', 'LHRH agonist：RT 前 2 個月＋RT 中 2 個月', '中風險（T1b–T2b、PSA ≤20）合併 RT', '熱潮紅、性慾降低（仿單）；≥G3 荷爾蒙相關毒性 <5%', 'rtog9408'),
      M('ADT 長期（4 個月＋24 個月）', 'Goserelin q3m；前 2 個月加抗雄性素（flutamide 750 mg/day 或 bicalutamide 50 mg/day）', '高風險合併高劑量 RT（76–82 Gy）', '晚期 G3 直腸毒性 2%，無增加', 'dart'),
      M('Abiraterone＋Prednisolone', 'Abiraterone 1000 mg＋Prednisolone 5 mg PO QD ×2 年；ADT 共 3 年', '高風險 N0／N1 非轉移合併 RT', '高血壓、低血鉀、肝指數上升（仿單）', 'stampede', 'STAMPEDE：不建議再加 enzalutamide'),
    ],
    cervix: [
      M('Cisplatin（weekly）', '40 mg/m² 每週 ×5，與 RT 同步', 'CCRT（標準）', '骨髓抑制、噁心嘔吐、腎毒性（仿單）', 'interlace'),
      M('Carboplatin＋Paclitaxel（INTERLACE 誘導）', 'Carboplatin AUC 2＋Paclitaxel 80 mg/m² 每週 ×6，之後接 CCRT', '誘導化療 → CCRT', '≥G3 AE 59%（單純 CCRT 48%）', 'interlace', '5 年 PFS 72% vs 64%'),
      M('Pembrolizumab', '200 mg q3w ×5（與 CCRT 同步），之後 400 mg q6w ×15', 'CCRT 同步＋維持（FIGO 2014 IB2–IIB N+ 或 III–IVA）', '免疫相關 AE 39%（安慰劑 17%）；貧血、白血球低下', 'a18'),
    ],
    endometrium: [
      M('Cisplatin → Carboplatin＋Paclitaxel（PORTEC-3）', 'RT（48.6 Gy/27 fx）中 cisplatin 50 mg/m² ×2，之後 carboplatin AUC 5＋paclitaxel 175 mg/m² ×4', '高風險術後 CCRT → 輔助化療', '治療中 ≥G3 AE 60%（單純 RT 12%）', 'portec3'),
    ],
    rectal: [
      M('Capecitabine', '825 mg/m² BID，放療日服用', 'CCRT（50–50.4 Gy）', '腹瀉、手足症候群', 'rapido', 'Hofheinz 2012：capecitabine 可取代 5-FU'),
      M('5-FU 連續滴注', '225 mg/m²/day，與 RT 同步', 'CCRT', '腹瀉', 'hofheinz'),
      M('短程放療 → CAPOX／FOLFOX4（RAPIDO）', '5×5 Gy 後 CAPOX ×6（capecitabine 1000 mg/m² BID D1–14＋oxaliplatin 130 mg/m² D1，q3w）或 FOLFOX4 ×9', 'TNT（SCRT → 化療 → TME）', '術前 ≥G3 腹瀉 18%', 'rapido'),
      M('mFOLFIRINOX → CCRT（PRODIGE 23）', 'Oxaliplatin 85＋Irinotecan 180＋Leucovorin 400＋5-FU 2400 mg/m²，q14d ×6；之後 50 Gy＋capecitabine 800 mg/m² BID（每週 5 天）', 'TNT（誘導化療 → CCRT → TME）', '誘導期 G3–4 嗜中性球低下 17%、腹瀉 11%', 'prodige23'),
      M('Dostarlimab（dMMR）', '500 mg IV q3w ×6 個月（9 次）', 'dMMR 局部晚期：單獨免疫治療', '第二期 n=12，無 ≥G3 AE', 'cercek', '小型第二期試驗'),
    ],
    general: [],
  };

  const DEFAULT = { OAR, MO, TOX_BY_CANCER, TUMOR_AB };

  /**
   * 合併使用者的 JSON 覆蓋：{ OAR: { 癌別: [regimen…] }, MO: {…}, TOX_BY_CANCER: {…}, TUMOR_AB: {…}, SRC: {…} }
   * 只覆蓋有給的癌別；格式不對就丟錯（設定頁顯示）。
   */
  function load(json) {
    const out = { SRC: { ...SRC }, OAR: { ...OAR }, MO: { ...MO }, TOX_BY_CANCER: { ...TOX_BY_CANCER }, TUMOR_AB: { ...TUMOR_AB }, TOX: { ...TOX } };
    const text = String(json || '').trim();
    if (!text) return out;
    const user = JSON.parse(text);
    if (!user || typeof user !== 'object' || Array.isArray(user)) throw new Error('參考資料 JSON 必須是物件');
    for (const k of ['SRC', 'OAR', 'MO', 'TOX_BY_CANCER', 'TUMOR_AB', 'TOX']) {
      if (user[k] == null) continue;
      if (typeof user[k] !== 'object' || Array.isArray(user[k])) throw new Error(k + ' 必須是物件');
      Object.assign(out[k], user[k]);
    }
    return out;
  }

  /** 同一張表裡同名的 OAR 合成一組（保留原順序），畫面一個 OAR 一列 */
  function groupRows(rows) {
    const out = [];
    const by = new Map();
    for (const r of rows || []) {
      if (!by.has(r.oar)) { const g = { oar: r.oar, rows: [] }; by.set(r.oar, g); out.push(g); }
      by.get(r.oar).rows.push(r);
    }
    return out;
  }

  /** 備註裡屬於限制本身的標記（optimal、建議、soft）才複製；併發症機率等說明不複製 */
  function noteTag(note) {
    const n = String(note || '').trim();
    if (n === '*') return 'optimal';
    return /^(建議|soft|optimal)/.test(n) ? n : '';
  }

  /** 複製一個 OAR 的完整限制（不含來源）：「Rectum: V40 <60%（可接受 optimal <50%）; V48 <50% …」 */
  function oarLine(group) {
    const parts = group.rows.map((r) => {
      const extra = [r.variation && '可接受 ' + r.variation, noteTag(r.note)].filter(Boolean).join('，');
      return [r.metric, r.limit].filter((x) => x && x !== '—').join(' ') + (extra ? '（' + extra + '）' : '');
    });
    return group.oar + ': ' + parts.join('; ');
  }

  return { SRC, CANCERS, COMMON, QUANTEC, OAR, OAR_AB, TUMOR_AB, CTC, RTOG, TOX, TOX_BY_CANCER, MO, NCCN, NO_TW, DEFAULT, cancerFromDx, solveDose, bed, eqd2, load, groupRows, oarLine };
});
