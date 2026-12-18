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
  const DM = 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=';
  const NRGT = 'https://www.nrgoncology.org/wp-content/uploads/2025/09/';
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
    // NRG Oncology CIRO 各部位 RT section protocol template（公開 PDF；2026-12-18 下載核對）。表內多為「範例值」，供 PI 依各試驗調整
    nrgHn: { name: 'NRG 頭頸範本', cite: 'NRG RT section template — Head & Neck（2025-03-04，cGy 版）Table 5.2.7A／D（口咽癌範例）', url: NRGT + 'Template-for-RT-sections-Protocols_HN_CIRO_NKupdated_to-cGy_03042025.pdf' },
    nrgHnSbrt: { name: 'NRG 頭頸 SBRT 範本', cite: 'NRG RT section template — H&N SBRT（2019-07）§5.2.7（40 Gy/5 fx）', url: NRGT + 'Final_Protocol-Template-for-RT-Sections-Protocol-HN-SBRT_72019_updated.pdf' },
    nrgLung: { name: 'NRG 肺傳統分次範本', cite: 'NRG Standard Fx Lung physics template（2024-08-27）Table 5.2.7B（標明為 60 Gy/30 fx 的範例值）', url: NRGT + 'NRG-Standard-Fx-Lung-Protocol-Physics-Template-Rev_2024-08-27_JP_updated-1.pdf' },
    nrgLungSbrt: { name: 'NRG 肺 SBRT 範本', cite: 'NRG SBRT Lung physics template（2022-03-01）Table 5.2.7B 附表（1／3／5 fx）', url: NRGT + 'NRG-SBRT-Lung-Protocol-Physics-Template-2022-03-01_Updated-1.pdf' },
    nrgBreast: { name: 'NRG 乳癌範本', cite: 'NRG RT template — Breast photon/proton（2025-02-04）Table 11–17（範例值）', url: NRGT + 'NRG-Protocol-Radiation-Therapy-Template-Breast_Photon-and-Proton-62822-20250204-updated.pdf' },
    nrgCervix: { name: 'NRG 子宮頸範本', cite: 'NRG RT template — GYN cervical（EBRT photon／brachy）§5.2.7', url: NRGT + 'NRG-Protocol-Radiation-Therapy-Template_GYN_cervical_EBRTphoton-MRLprotonbrachy_final_Updated.pdf' },
    nrgEndo: { name: 'NRG 子宮內膜範本', cite: 'NRG RT template — GYN endometrial（EBRT photon／brachy）§5.2.7', url: NRGT + 'NRG-Protocol-Radiation-Therapy-Template_GYN_endometrial_EBRTphoton-MRLprotonbrachy_final_updated-1.pdf' },
    nrgVulva: { name: 'NRG 外陰範本', cite: 'NRG RT template — GYN vulva（EBRT photon）§5.2.7', url: NRGT + 'NRG-Protocol-Radiation-Therapy-Template_GYN_vulva_EBRTphoton-MRLproton_final_updated-1.pdf' },
    nrgLgi: { name: 'NRG 下消化道範本', cite: 'NRG Lower GI template（2021-07-04）§5.2.7（45／50.4 Gy）', url: NRGT + 'NRG_Lower-GI-Template_Update20210704_Updated.pdf' },
    nrgAnal: { name: 'NRG 肛門癌範本', cite: 'NRG Anal cancer template（2025-01-10）§5.2.7', url: NRGT + 'Anal-Cancer-Template_20250110_updated.pdf' },
    nrgEso: { name: 'NRG 食道範本', cite: 'NRG Esophageal template（2020-04 修訂）§5.2.7（50.4 Gy/28 fx）', url: NRGT + 'NRG_Esophageal_template_revised-April-2020finalized_updated.pdf' },
    nrgPanc: { name: 'NRG 胰臟範本', cite: 'NRG Pancreas template（2021-07-04）§5.2.7（50.4 Gy/28 fx）', url: NRGT + 'NRG_Pancreas-Template_Update20210704_Updated.pdf' },
    nrgLiver: { name: 'NRG 肝 SBRT 範本', cite: 'NRG RT template — Liver SBRT（2019-03-29）§5.2.7（5 fx SBRT 與 15 fx）', url: NRGT + 'NRG-Protocol-Radiation-Therapy-Template-Liver-SBRT032919_Updated.pdf' },
    nrgBladder: { name: 'NRG 膀胱範本', cite: 'NRG RT section template — Bladder（2020-09-24）§5.2.7', url: NRGT + 'RT-section-Protocol-BladderTreatment-Template-FINAL-09_24_2020_updated.pdf' },
    nrgBrain: { name: 'NRG 腦部範本', cite: 'NRG Brain photon & proton template（2021-08-05）§5.2.7', url: NRGT + 'Brain-photon-and-proton-template-08052021_Clean_Updated.pdf' },
    nrgSrs: { name: 'NRG 腦部 SRS 範本', cite: 'NRG Brain SRS template（2016-06-15）§5.2.7（單次）', url: NRGT + 'Brain-SRS-template-final-6-15-16_updated.pdf' },
    nrgSpine: { name: 'NRG 脊椎 SBRT 範本', cite: 'NRG Spine SBRT template（2023-07）§5.2.7（例：24 Gy/2 fx）', url: NRGT + 'Spine-SBRT-template-072023_updated.pdf' },
    nrgOligo: { name: 'NRG 寡轉移 SBRT 範本', cite: 'NRG RT template — oligometastatic GU（v2025.01.31）Table 8–10（1／3／5 fx）', url: NRGT + 'NRG-Protocol-Radiation-Therapy-Template-oligo-GU-v2025.01.31-FINAL_updated.pdf' },
    rapidoProt: { name: 'RAPIDO', cite: 'NCT01558921 protocol（未列 OAR 限制）', url: CT + '21/NCT01558921/Prot_SAP_000.pdf' },
    // MO（2026-12 新增）：PubMed＝試驗原始論文；DailyMed＝美國 FDA 仿單（用法用量、常見副作用）
    marcap: { name: 'MARCAP', cite: 'Kishan AU, et al. Lancet Oncol 2022;23:304–16（12 試驗 IPD 統合分析）', url: PM + '35051385/' },
    pcs4: { name: 'PCS IV', cite: 'Nabid A, et al. Eur Urol 2018;74:432–41（18 vs 36 個月 ADT）', url: PM + '29980331/' },
    radar: { name: 'TROG RADAR', cite: 'Denham JW, et al. Int J Radiat Oncol Biol Phys 2020（6 vs 18 個月 ADT）', url: PM + '32092343/' },
    radicalsHd: { name: 'RADICALS-HD', cite: 'Parker CC, et al. Lancet 2024（術後 RT＋6 vs 24 個月 ADT）', url: PM + '38763153/' },
    getug16: { name: 'GETUG-AFU 16', cite: 'Carrie C, et al. Lancet Oncol 2016;17:747–56', url: PM + '27160475/' },
    rtog9601: { name: 'RTOG 9601', cite: 'Shipley WU, et al. N Engl J Med 2017;376:417–28', url: PM + '28146658/' },
    embark: { name: 'EMBARK', cite: 'Freedland SJ, et al. N Engl J Med 2023；OS：Shore ND, et al. N Engl J Med 2026', url: PM + '37851874/' },
    spartan: { name: 'SPARTAN', cite: 'Smith MR, et al. N Engl J Med 2018;378:1408–18', url: PM + '29420164/' },
    prosper: { name: 'PROSPER', cite: 'Sternberg CN, et al. N Engl J Med 2020;382:2197–206', url: PM + '32469184/' },
    aramis: { name: 'ARAMIS', cite: 'Fizazi K, et al. N Engl J Med 2019;380:1235–46', url: PM + '30763142/' },
    latitude: { name: 'LATITUDE', cite: 'Fizazi K, et al. N Engl J Med 2017;377:352–60', url: PM + '28578607/' },
    titan: { name: 'TITAN', cite: 'Chi KN, et al. N Engl J Med 2019;381:13–24', url: PM + '31150574/' },
    arches: { name: 'ARCHES', cite: 'Armstrong AJ, et al. J Clin Oncol 2019;37:2974–86', url: PM + '31329516/' },
    enzamet: { name: 'ENZAMET', cite: 'Davis ID, et al. N Engl J Med 2019;381:121–31', url: PM + '31157964/' },
    arasens: { name: 'ARASENS', cite: 'Smith MR, et al. N Engl J Med 2022;386:1132–42', url: PM + '35179323/' },
    aranote: { name: 'ARANOTE', cite: 'Saad F, et al. J Clin Oncol 2024', url: PM + '39279580/' },
    peace1: { name: 'PEACE-1', cite: 'Fizazi K, et al. Lancet 2022;399:1695–707', url: PM + '35405085/' },
    amplitude: { name: 'AMPLITUDE', cite: 'Attard G, et al. Nat Med 2025', url: PM + '41057655/' },
    tax327: { name: 'TAX 327', cite: 'Tannock IF, et al. N Engl J Med 2004;351:1502–12', url: PM + '15470213/' },
    profound: { name: 'PROfound', cite: 'de Bono J, et al. N Engl J Med 2020;382:2091–102', url: PM + '32343890/' },
    propel: { name: 'PROpel', cite: 'Clarke NW, et al. NEJM Evid 2022', url: PM + '38319800/' },
    magnitude: { name: 'MAGNITUDE', cite: 'Chi KN, et al. J Clin Oncol 2023;41:3339–51', url: PM + '36952634/' },
    talapro2: { name: 'TALAPRO-2', cite: 'Agarwal N, et al. Lancet 2023;402:291–303', url: PM + '37285865/' },
    card: { name: 'CARD', cite: 'de Wit R, et al. N Engl J Med 2019;381:2506–18', url: PM + '31566937/' },
    vision: { name: 'VISION', cite: 'Sartor O, et al. N Engl J Med 2021;385:1091–103', url: PM + '34161051/' },
    alsympca: { name: 'ALSYMPCA', cite: 'Parker C, et al. N Engl J Med 2013;369:213–23', url: PM + '23863050/' },
    peace3: { name: 'PEACE-3', cite: 'Gillessen S, et al. Ann Oncol 2026（enzalutamide＋radium-223 OS）', url: PM + '41763609/' },
    fdaErleada: { name: 'FDA 仿單 Erleada', cite: 'Apalutamide 美國仿單（DailyMed，2026-07）', url: DM + 'd1cda4f7-cb33-46ea-b9ac-431f6452b1a5' },
    fdaXtandi: { name: 'FDA 仿單 Xtandi', cite: 'Enzalutamide 美國仿單（DailyMed，2026-07）', url: DM + 'b129fdc9-1d8e-425c-a5a9-8a2ed36dfbdf' },
    fdaNubeqa: { name: 'FDA 仿單 Nubeqa', cite: 'Darolutamide 美國仿單（DailyMed，2026-09）', url: DM + '1a7cb212-56e4-4b9d-a73d-bfee7fe4735e' },
    fdaZytiga: { name: 'FDA 仿單 Abiraterone', cite: 'Abiraterone acetate 美國仿單（DailyMed，2026-09）', url: DM + '2ac063f0-4177-c90f-27c3-e70e29689255' },
    fdaAkeega: { name: 'FDA 仿單 Akeega', cite: 'Niraparib／abiraterone 美國仿單（DailyMed，2025-12）', url: DM + '8245a990-3268-4613-b5c5-9537858a1eb9' },
    fdaLynparza: { name: 'FDA 仿單 Lynparza', cite: 'Olaparib 美國仿單（DailyMed，2025-07）', url: DM + '741ff3e3-dc1a-45a6-84e5-2481b27131aa' },
    fdaTalzenna: { name: 'FDA 仿單 Talzenna', cite: 'Talazoparib 美國仿單（DailyMed，2026-11）', url: DM + 'b653221e-971f-4452-92d4-797924f1ff59' },
    fdaPluvicto: { name: 'FDA 仿單 Pluvicto', cite: 'Lutetium Lu 177 vipivotide tetraxetan 美國仿單（DailyMed，2026-08）', url: DM + '14908037-2892-4d98-a053-253ce35afb1a' },
    fdaXofigo: { name: 'FDA 仿單 Xofigo', cite: 'Radium-223 美國仿單（DailyMed，2026-03）', url: DM + 'a398400e-bd31-41a9-9696-4f7c06569ede' },
    fdaJevtana: { name: 'FDA 仿單 Jevtana', cite: 'Cabazitaxel 美國仿單（DailyMed，2025-10）', url: DM + 'de3d9c26-572b-4ea4-9b2d-dd58a2b3e8fa' },
    fdaDocetaxel: { name: 'FDA 仿單 Docetaxel', cite: 'Docetaxel 美國仿單（DailyMed，2026-04）', url: DM + '2992d633-08fa-44f3-b14d-41700f24686b' },
    fdaOrgovyx: { name: 'FDA 仿單 Orgovyx', cite: 'Relugolix 美國仿單（DailyMed，2026-10）', url: DM + '077a92f6-9f1b-479a-87c7-c92b5db6aa9c' },
    fdaFirmagon: { name: 'FDA 仿單 Firmagon', cite: 'Degarelix 美國仿單（DailyMed，2024-01）', url: DM + 'ab11dd8a-0fd9-4013-89ab-e114557c7e4b' },
    fdaEligard: { name: 'FDA 仿單 Eligard', cite: 'Leuprolide acetate 美國仿單（DailyMed，2026-04）', url: DM + 'b7b679a9-6823-4ef8-8d31-3ab5058ffcfc' },
    fdaZoladex: { name: 'FDA 仿單 Zoladex 10.8', cite: 'Goserelin 10.8 mg 美國仿單（DailyMed）', url: DM + 'e4cb3c20-2738-400a-b522-3f36f71fe6c5' },
    fdaKeytruda: { name: 'FDA 仿單 Keytruda（pembrolizumab）', cite: 'Keytruda（pembrolizumab） 美國仿單（DailyMed，2026-10；§14 臨床試驗）', url: DM + '9333c79b-d487-4538-a9f0-71b91a02b287' },
    fdaImfinzi: { name: 'FDA 仿單 Imfinzi（durvalumab）', cite: 'Imfinzi（durvalumab） 美國仿單（DailyMed，2026-11；§14 臨床試驗）', url: DM + '8baba4ea-2855-42fa-9bd9-5a7548d4cec3' },
    fdaTecentriq: { name: 'FDA 仿單 Tecentriq（atezolizumab）', cite: 'Tecentriq（atezolizumab） 美國仿單（DailyMed，2026-11；§14 臨床試驗）', url: DM + '6fa682c9-a312-4932-9831-f286908660ee' },
    fdaOpdivo: { name: 'FDA 仿單 Opdivo（nivolumab）', cite: 'Opdivo（nivolumab） 美國仿單（DailyMed，2026-08；§14 臨床試驗）', url: DM + 'f570b9c4-6846-4de2-abfa-4d0a4ae4e394' },
    fdaYervoy: { name: 'FDA 仿單 Yervoy（ipilimumab）', cite: 'Yervoy（ipilimumab） 美國仿單（DailyMed，2026-08；§14 臨床試驗）', url: DM + '2265ef30-253e-11df-8a39-0800200c9a66' },
    fdaTagrisso: { name: 'FDA 仿單 Tagrisso（osimertinib）', cite: 'Tagrisso（osimertinib） 美國仿單（DailyMed，2026-09；§14 臨床試驗）', url: DM + '5e81b4a7-b971-45e1-9c31-29cea8c87ce7' },
    fdaAlecensa: { name: 'FDA 仿單 Alecensa（alectinib）', cite: 'Alecensa（alectinib） 美國仿單（DailyMed，2026-08；§14 臨床試驗）', url: DM + '42c49deb-713b-427a-9670-08af08adcffb' },
    fdaLorbrena: { name: 'FDA 仿單 Lorbrena（lorlatinib）', cite: 'Lorbrena（lorlatinib） 美國仿單（DailyMed，2026-06；§14 臨床試驗）', url: DM + '2b34d62d-e02a-4af3-bc0d-1571dd4ee76d' },
    fdaLazcluze: { name: 'FDA 仿單 Lazcluze（lazertinib）', cite: 'Lazcluze（lazertinib） 美國仿單（DailyMed，2026-11；§14 臨床試驗）', url: DM + 'c417f9ee-2027-4ed5-92ad-3c19266de16c' },
    fdaZepzelca: { name: 'FDA 仿單 Zepzelca（lurbinectedin）', cite: 'Zepzelca（lurbinectedin） 美國仿單（DailyMed，2026-09；§14 臨床試驗）', url: DM + '632bb50c-3bcb-4c85-9056-fc33410550ae' },
    fdaImdelltra: { name: 'FDA 仿單 Imdelltra（tarlatamab）', cite: 'Imdelltra（tarlatamab） 美國仿單（DailyMed，2026-09；§14 臨床試驗）', url: DM + '1e7b6163-5d83-42ea-82c9-cf7620cdc782' },
    fdaJemperli: { name: 'FDA 仿單 Jemperli（dostarlimab）', cite: 'Jemperli（dostarlimab） 美國仿單（DailyMed，2026-10；§14 臨床試驗）', url: DM + '095eab9f-545a-4f12-bfb7-19477fb901a5' },
    fdaEnhertu: { name: 'FDA 仿單 Enhertu（trastuzumab deruxtecan）', cite: 'Enhertu（trastuzumab deruxtecan） 美國仿單（DailyMed，2026-05；§14 臨床試驗）', url: DM + '7e67e73e-ddf4-4e4d-8b50-09d7514910b6' },
    fdaTrodelvy: { name: 'FDA 仿單 Trodelvy（sacituzumab govitecan）', cite: 'Trodelvy（sacituzumab govitecan） 美國仿單（DailyMed，2026-06；§14 臨床試驗）', url: DM + '57a597d2-03f0-472e-b148-016d7169169d' },
    fdaPerjeta: { name: 'FDA 仿單 Perjeta（pertuzumab）', cite: 'Perjeta（pertuzumab） 美國仿單（DailyMed，2026-04；§14 臨床試驗）', url: DM + '17f85d17-ab71-4f5b-9fe3-0b8c822f69ff' },
    fdaKadcyla: { name: 'FDA 仿單 Kadcyla（T-DM1）', cite: 'Kadcyla（T-DM1） 美國仿單（DailyMed，2026-10；§14 臨床試驗）', url: DM + '23f3c1f4-0fc8-4804-a9e3-04cf25dd302e' },
    fdaNerlynx: { name: 'FDA 仿單 Nerlynx（neratinib）', cite: 'Nerlynx（neratinib） 美國仿單（DailyMed，2026-07；§14 臨床試驗）', url: DM + 'd1e41dcf-e82a-47c2-a0ad-6c6eef621834' },
    fdaVerzenio: { name: 'FDA 仿單 Verzenio（abemaciclib）', cite: 'Verzenio（abemaciclib） 美國仿單（DailyMed，2026-09；§14 臨床試驗）', url: DM + 'be4bc0de-0fdc-4d46-8d25-be43c79e6a06' },
    fdaKisqali: { name: 'FDA 仿單 Kisqali（ribociclib）', cite: 'Kisqali（ribociclib） 美國仿單（DailyMed，2026-07；§14 臨床試驗）', url: DM + 'aaeaef94-f3f5-4367-8ea2-b181d7be2da8' },
    fdaHerceptin: { name: 'FDA 仿單 Herceptin（trastuzumab）', cite: 'Herceptin（trastuzumab） 美國仿單（DailyMed，2026-11；§14 臨床試驗）', url: DM + '492dbdb2-077e-4064-bff3-372d6af0a7a2' },
    fdaTamoxifen: { name: 'FDA 仿單 Tamoxifen（Soltamox）', cite: 'Tamoxifen（Soltamox） 美國仿單（DailyMed，2026；§14 臨床試驗）', url: DM + '1e6ff055-590c-41e6-9530-1fdf04cdbd02' },
    fdaArimidex: { name: 'FDA 仿單 Arimidex（anastrozole）', cite: 'Arimidex（anastrozole） 美國仿單（DailyMed，2026-03；§14 臨床試驗）', url: DM + 'acbfaaa9-503c-4691-9828-76a7146ed6de' },
    fdaFemara: { name: 'FDA 仿單 Femara（letrozole）', cite: 'Femara（letrozole） 美國仿單（DailyMed，2026-06；§14 臨床試驗）', url: DM + '82b77d74-085f-45ac-a7dd-1f5c038bf406' },
    fdaAromasin: { name: 'FDA 仿單 Aromasin（exemestane）', cite: 'Aromasin（exemestane） 美國仿單（DailyMed，2025-12；§14 臨床試驗）', url: DM + 'cf066b7a-032a-416c-8d40-15ba581423e3' },
    fdaXeloda: { name: 'FDA 仿單 Xeloda（capecitabine）', cite: 'Xeloda（capecitabine） 美國仿單（DailyMed，2026-11；§14 臨床試驗）', url: DM + 'e702d84d-7162-4751-bf37-d724cc7e45a5' },
    fdaErbitux: { name: 'FDA 仿單 Erbitux（cetuximab）', cite: 'Erbitux（cetuximab） 美國仿單（DailyMed，2026-04；§14 臨床試驗）', url: DM + '8bc6397e-4bd8-4d37-a007-a327e4da34d9' },
    fdaLoqtorzi: { name: 'FDA 仿單 Loqtorzi（toripalimab）', cite: 'Loqtorzi（toripalimab） 美國仿單（DailyMed，2026-07；§14 臨床試驗）', url: DM + '82e7921a-1e84-4988-9799-0ad7d19b2a75' },
    fdaTivdak: { name: 'FDA 仿單 Tivdak（tisotumab vedotin）', cite: 'Tivdak（tisotumab vedotin） 美國仿單（DailyMed，2026-10；§14 臨床試驗）', url: DM + 'c9fe3f32-4219-466e-acb9-3f609b4f4df1' },
    fdaAvastin: { name: 'FDA 仿單 Avastin（bevacizumab）', cite: 'Avastin（bevacizumab） 美國仿單（DailyMed，2026-10；§14 臨床試驗）', url: DM + '939b5d1f-9fb2-4499-80ef-0607aa6b114e' },
    fdaVectibix: { name: 'FDA 仿單 Vectibix（panitumumab）', cite: 'Vectibix（panitumumab） 美國仿單（DailyMed，2026-06；§14 臨床試驗）', url: DM + 'e0fa4bca-f245-4d92-ae29-b0c630a315c2' },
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
    masccDerm23: { name: 'MASCC 2023 皮膚炎指引', cite: 'Behroozian T, et al. Lancet Oncol 2023;24:e172–85（MASCC 放射性皮膚炎指引，Delphi 共識 ≥75% 才建議）', url: PM + '36990615/' },
    esmoCachexia: { name: 'ESMO 2021 惡病質', cite: 'Arends J, et al. ESMO Open 2021;6:100092（惡病質指引；括號內為 [證據等級, 建議強度]）', url: PMC + 'PMC8233663/' },
    hovan2010: { name: 'MASCC/ISOO 2010 味覺', cite: 'Hovan AJ, et al. Support Care Cancer 2010;18:1081–7（味覺改變系統性回顧）', url: PM + '20495984/' },
    chestCough: { name: 'CHEST 2017 咳嗽', cite: 'Molassiotis A, et al. Chest 2017;151:861–74（肺癌病人咳嗽症狀治療指引，GRADE）', url: PMC + 'PMC6026217/' },
    cuaRhc: { name: 'CUA 2019 出血性膀胱炎', cite: 'Goucher G, et al. Can Urol Assoc J 2019;13(2):15–23（放射性出血性膀胱炎 best practice report）', url: PMC + 'PMC6363576/' },
    cochraneDilator: { name: 'Cochrane 2014 擴張器', cite: 'Miles T, Johnson N. Cochrane Database Syst Rev 2014;CD007291', url: PMC + 'PMC6513398/' },
    vsConsensus: { name: 'Dutch/Brazil 共識 2019', cite: 'Matos SRL, et al. PLoS One 2019;14:e0221054（陰道狹窄預防共識，荷蘭共識的巴西驗證版）', url: PMC + 'PMC6688793/' },
    radarGi: { name: 'RADAR GI 分析', cite: 'Yahya N, et al. Radiat Oncol 2014;9:282（RADAR 試驗：用瀉劑做直腸準備者排便次數增加風險較高，OR 3.6）', url: PM + '25498565/' },
    sbrtPrep: { name: 'SBRT 直腸準備 2026', cite: 'van der Walle R, et al. Tech Innov Patient Support Radiat Oncol 2026;38:100405（攝護腺 SBRT 四種直腸準備，回溯 n=56）', url: PM + '42064969/' },
    westonLax: { name: 'Weston 2020 RCT', cite: 'Weston N, et al. Nutr Cancer 2020;72:999–1003（滲透性瀉劑 vs 膨脹劑＋益生菌，攝護腺 RT 直腸氣體）', url: PM + '31560227/' },
    simethicone: { name: 'Ward 2022 RCT', cite: 'Ward J, et al. J Med Imaging Radiat Oncol 2022;66:866–73（simethicone 直腸準備，n=30）', url: PM + '35322563/' },
    estroSbrt: { name: 'ESTRO 2026 攝護腺 SBRT', cite: 'Draulans C, et al. Radiother Oncol 2026;223:111710（攝護腺 SBRT 臨床共識）', url: PM + '42486233/' },
    ascrs2018: { name: 'ASCRS 2018', cite: 'Paquette IM, et al. Dis Colon Rectum 2018;61:1135–40（慢性放射性直腸炎治療指引；括號內為 GRADE 等級）', url: PM + '30192320/' },
    hot2: { name: 'HOT2', cite: 'Glover M, et al. Lancet Oncol 2016;17:224–33（高壓氧 vs 假治療，骨盆放療後慢性腸道症狀）', url: PM + '26703894/' },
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
    { id: 'hn', site: '頭頸 H&N', name: '頭頸癌', re: /nasopharyn|\bNPC\b|parotid|salivary|submandibular gland|sinonasal|nasal cavity|paranasal|maxillary sinus|oral|tongue|bucca|gingiv|mouth|palate|oro-?pharyn|tonsil|hypopharyn|p[iy]riform|laryn|glott|head and neck|\bH&N\b|頭頸|鼻咽|口腔|喉/i },
    { id: 'esophagus', site: '上消化道 UGI', name: '食道癌', re: /esophag|oesophag|食道/i },
    { id: 'sclc', site: '胸腔 Thorax', name: '小細胞肺癌', re: /\bSCLC\b|small[- ]cell (?:lung )?(?:carcinoma|cancer)|小細胞肺/i },
    { id: 'nsclc', site: '胸腔 Thorax', name: '非小細胞肺癌', re: /\bNSCLC\b|lung|肺癌|肺腺癌/i },
    { id: 'breast', site: '乳房 Breast', name: '乳癌', re: /breast|\bDCIS\b|乳癌/i },
    { id: 'prostate', site: '泌尿 GU', name: '攝護腺癌', re: /prostat|攝護腺|前列腺/i },
    { id: 'cervix', site: '婦科 Gyn', name: '子宮頸癌', re: /cervi[cx]|子宮頸/i },
    { id: 'endometrium', site: '婦科 Gyn', name: '子宮內膜癌', re: /endometri|uterine|子宮內膜/i },
    { id: 'rectal', site: '下消化道 LGI', name: '直腸癌', re: /\brect(?:al|um)\b|rectosigmoid|直腸/i },
    { id: 'brain', site: '中樞神經 CNS', name: '腦部腫瘤', re: /\b(?:brain|cerebr|cerebell|glio|astrocyt|oligodendro|meningioma|ependym|intracranial)|腦瘤|膠質/i },
    { id: 'pancreas', site: '上消化道 UGI', name: '胰臟癌', re: /pancrea|胰/i },
    { id: 'liver', site: '上消化道 UGI', name: '肝癌', re: /\bHCC\b|hepatocell|liver|cholangio|肝/i },
    { id: 'anal', site: '下消化道 LGI', name: '肛門癌', re: /\banal\b|\banus\b|肛門/i },
    { id: 'bladder', site: '泌尿 GU', name: '膀胱癌', re: /bladder|urothel|膀胱/i },
    { id: 'vulva', site: '婦科 Gyn', name: '外陰癌', re: /vulv|外陰/i },
    { id: 'general', site: '其他', name: '其他（轉移 SBRT、QUANTEC 通用）', re: /$^/ },
  ];
  /** 頁面最上方的常見癌別快捷鈕 */
  const COMMON = [['hn', '頭頸癌'], ['nsclc', '肺癌'], ['breast', '乳癌'], ['prostate', '攝護腺癌'], ['cervix', '婦癌'], ['rectal', '直腸癌']];

  /**
   * Regimen 依分次歸類（使用者 2026-12-18 指定清單順序：hypofx → conventional → SBRT）。
   * 從標籤讀「X Gy/Y fx」（多劑量取最高）算單次劑量：標籤有 SBRT／SRS／SABR 或 ≥6 Gy/fx＝SBRT；>2.2 Gy/fx＝hypofx；其餘 conventional；讀不出來＝other。
   */
  const FX_GROUPS = [['hypo', 'Hypofractionation'], ['conv', 'Conventional'], ['sbrt', 'SBRT'], ['other', '其他']];
  function fxGroup(label) {
    const t = String(label || '');
    if (/\b(?:SBRT|SRS|SABR)\b/i.test(t)) return 'sbrt';
    // 「45–50.4 Gy/25–28 fx」這類範圍取前面的數字
    const m = t.match(/([\d.]+)(?:\s*[–-]\s*[\d.]+)?(?:\s*\/\s*[\d.]+)*\s*Gy\s*\/\s*(\d+)(?:\s*[–-]\s*\d+)?\s*fx/i);
    if (!m) return 'other';
    const d = Number(m[1]) / Number(m[2]);
    return d >= 6 ? 'sbrt' : d > 2.2 ? 'hypo' : 'conv';
  }
  /** 依 FX_GROUPS 排序（同組維持原順序），每筆加 group 名稱 */
  function sortByFx(list) {
    const rank = (g) => FX_GROUPS.findIndex(([k]) => k === g);
    return list.map((r, i) => ({ r, i, g: r.fx || fxGroup(r.label) })) // r.fx：標籤讀不出分次時手動指定
      .sort((a, b) => rank(a.g) - rank(b.g) || a.i - b.i)
      .map(({ r, g }) => ({ ...r, group: FX_GROUPS[rank(g)][1] }));
  }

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
      {
        id: 'nrg-hn-70', label: '70 Gy/35 fx（NRG 頭頸範本，口咽癌範例）', src: 'nrgHn',
        note: '前 6 項（脊髓、腦幹、視路、顳葉）為計分用 critical OAR；其餘為 Table 5.2.7D 建議值（不計分）。' + 'NRG 範本的「範例值」（PI 依各試驗調整），非單一試驗的強制限制。',
        rows: [
          R('SpinalCord', 'D0.03cc', '≤45 Gy', '≤48 Gy'),
          R('SpinalCord_PRV05', 'D0.03cc', '≤50 Gy', '≤52 Gy'),
          R('BrainStem_PRV03', 'D0.03cc', '≤52 Gy', '≤54 Gy'),
          R('OpticNrv / OpticChiasm', 'D0.03cc', '≤54 Gy', '≤60 Gy'),
          R('Temporal lobe', 'D0.03cc', '≤70 Gy', '≤72 Gy'),
          R('Brachial plexus', 'D0.03cc', '≤66 Gy（不與 PTV_70 重疊）／≤72 Gy（重疊）', '', '建議值'),
          R('Parotid（至少一側）', 'Mean', '≤26 Gy', '', '建議值'),
          R('Larynx（supraglottic，未侵犯）', 'Mean', '≤30 Gy', '', '建議值'),
          R('Pharynx（未侵犯）', 'Mean', '≤45 Gy', '', '建議值'),
          R('Oral cavity（未侵犯）', 'Mean', '≤30 Gy', '', '建議值'),
          R('Cochlea', 'Mean', '≤35 Gy', '', '建議值'),
          R('Esophagus（cervical）', 'Mean / V54', '≤30 Gy / ≤15%', '', '建議值'),
          R('Lips', 'Mean', '≤20 Gy', '', '建議值'),
          R('Submandibular gland（對側）', 'Mean', '≤39 Gy', '', '建議值'),
          R('Eye', 'D0.03cc', '≤55 Gy', '', '建議值'),
          R('Lens', 'D0.03cc', '≤15 Gy', '', '建議值'),
          R('Mandible / TMJ', 'D0.03cc', '≤73.5 Gy', '', '建議值'),
          R('Thyroid', 'Mean', '≤50 Gy', '', '建議值'),
        ],
      },
      {
        id: 'nrg-hn-sbrt', label: '40 Gy/5 fx SBRT（NRG 頭頸 SBRT 範本）', src: 'nrgHnSbrt',
        rows: [
          R('SpinalCord', 'D0.03cc', '≤8 Gy', '<10 Gy'),
          R('SpinalCord_PRV05', 'D0.03cc', '≤10 Gy', '<12 Gy'),
          R('BrainStem', 'D0.03cc', '≤10 Gy', '<12 Gy'),
          R('BrainStem_PRV03', 'D0.03cc', '≤12 Gy', '<14 Gy'),
          R('Carotid artery', 'D0.03cc', '≤42 Gy', '<44 Gy'),
          R('Carotid artery', 'D50%', '≤32 Gy', '<34 Gy'),
          R('Esophagus（cervical）', 'D0.03cc', '≤25 Gy', '<30 Gy'),
          R('Skin', 'D0.03cc', '≤30 Gy', '<35 Gy'),
          R('OpticNrv / OpticChiasm', 'D0.03cc', '≤8 Gy', '<10 Gy', '近顱底時必填'),
          R('Brachial plexus', 'D0.03cc', '≤10 Gy', '<12 Gy', '低頸部病灶時必填'),
          R('Mandible / TMJ', 'D0.03cc', '≤42 Gy', '', '建議值'),
          R('Oral cavity', 'Mean', '≤25 Gy', '', '建議值'),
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
      {
        id: 'nrg-lung-60', label: '60 Gy/30 fx（NRG 肺傳統分次範本）', src: 'nrgLung',
        note: '範本標明為「30 fx、60 Gy 處方」的範例值，需依同步化療與處方調整。脊髓、臂神經叢備註「不可超過 variation acceptable」。',
        rows: [
          R('SpinalCanal', 'D0.03cc', '<45 Gy', '<50 Gy', '不可超過 variation'),
          R('Brachial plexus', 'D0.03cc', '<60 Gy', '<63 Gy', '不可超過 variation'),
          R('Esophagus', 'D0.03cc', '<60 Gy', '<63 Gy'),
          R('Esophagus', 'Mean', '<34 Gy', '—'),
          R('Trachea / Bronchus', 'D0.03cc', '<60 Gy', '<63 Gy'),
          R('Stomach', 'D0.03cc', '<54 Gy', '<58 Gy'),
          R('Heart + A_Pulm', 'D0.03cc', '<60 Gy', '<63 Gy'),
          R('Heart + A_Pulm', 'Mean', '<24 Gy', '<26 Gy'),
          R('Great vessels', 'D0.03cc', '<60 Gy', '<63 Gy'),
          R('Skin', 'D0.03cc', '<60 Gy', '<63 Gy'),
          R('Lungs − IGTV', 'V20', '<35%', '<37%'),
          R('Lungs − IGTV', 'Mean', '<15 Gy', '<20 Gy'),
          R('Liver', 'Mean', '<20 Gy', '<25 Gy'),
        ],
      },
      {
        id: 'nrg-lung-sbrt1', label: 'SBRT 1 fx（NRG 肺 SBRT 範本）', src: 'nrgLungSbrt',
        note: '範本附表（PI 選用，以 ≥G3 毒性為終點）；CV＝cold volume：至少這麼多體積的劑量低於門檻。避免食道、氣管環周照射。',
        rows: [
          R('SpinalCanal', 'D0.03cc', '<14 Gy'),
          R('SpinalCanal', 'D0.35cc', '<10 Gy'),
          R('SpinalCanal', 'D1.2cc', '<8 Gy'),
          R('Esophagus', 'D0.03cc', '<15.4 Gy'),
          R('Esophagus', 'D5cc', '<11.9 Gy'),
          R('Brachial plexus', 'D0.03cc', '<16.4 Gy'),
          R('Brachial plexus', 'D3cc', '<13.6 Gy'),
          R('Heart + A_Pulm', 'D0.03cc', '<22 Gy'),
          R('Heart + A_Pulm', 'D15cc', '<16 Gy'),
          R('Great vessels', 'D0.03cc', '<25 Gy'),
          R('Great vessels', 'D10cc', '<23 Gy'),
          R('Trachea / Bronchus', 'D0.03cc', '<20.2 Gy'),
          R('Trachea / Bronchus', 'D4cc / D5cc', '<10.5（D4cc） Gy'),
          R('Rib', 'D0.03cc', '<33 Gy'),
          R('Rib', 'D5cc', '<28 Gy'),
          R('Skin', 'D0.03cc', '<27.5 Gy'),
          R('Skin', 'D10cc', '<25.5 Gy'),
          R('Stomach', 'D0.03cc', '<22 Gy'),
          R('Stomach', 'D5cc', '<17.4 Gy'),
          R('Lungs − GTV', 'CV7', '>1500 cc', '', 'parallel：至少這麼多體積低於此劑量'),
          R('Lungs − GTV', 'V8', '<37%', '', 'parallel：'),
          R('Liver', 'CV11', '>700 cc', '', 'parallel：至少這麼多體積低於此劑量'),
        ],
      },
      {
        id: 'nrg-lung-sbrt3', label: 'SBRT 3 fx（NRG 肺 SBRT 範本）', src: 'nrgLungSbrt',
        note: '範本附表（PI 選用，以 ≥G3 毒性為終點）；CV＝cold volume：至少這麼多體積的劑量低於門檻。避免食道、氣管環周照射。',
        rows: [
          R('SpinalCanal', 'D0.03cc', '<22.5 Gy'),
          R('SpinalCanal', 'D0.35cc', '<15.9 Gy'),
          R('SpinalCanal', 'D1.2cc', '<13 Gy'),
          R('Esophagus', 'D0.03cc', '<25.2 Gy'),
          R('Esophagus', 'D5cc', '<17.7 Gy'),
          R('Brachial plexus', 'D0.03cc', '<26 Gy'),
          R('Brachial plexus', 'D3cc', '<22 Gy'),
          R('Heart + A_Pulm', 'D0.03cc', '<30 Gy'),
          R('Heart + A_Pulm', 'D15cc', '<24 Gy'),
          R('Great vessels', 'D0.03cc', '<42 Gy'),
          R('Great vessels', 'D10cc', '<38 Gy'),
          R('Trachea / Bronchus', 'D0.03cc', '<30 Gy'),
          R('Trachea / Bronchus', 'D4cc / D5cc', '<25.8（D5cc） Gy'),
          R('Rib', 'D0.03cc', '<50 Gy'),
          R('Rib', 'D5cc', '<40 Gy'),
          R('Skin', 'D0.03cc', '<33 Gy'),
          R('Skin', 'D10cc', '<31 Gy'),
          R('Stomach', 'D0.03cc', '<30 Gy'),
          R('Stomach', 'D5cc', '<22.5 Gy'),
          R('Lungs − GTV', 'CV10.5', '>1500 cc', '', 'parallel：至少這麼多體積低於此劑量'),
          R('Lungs − GTV', 'V11', '<37%', '', 'parallel：'),
          R('Liver', 'CV17.1', '>700 cc', '', 'parallel：至少這麼多體積低於此劑量'),
        ],
      },
      {
        id: 'nrg-lung-sbrt5', label: 'SBRT 5 fx（NRG 肺 SBRT 範本）', src: 'nrgLungSbrt',
        note: '範本附表（PI 選用，以 ≥G3 毒性為終點）；CV＝cold volume：至少這麼多體積的劑量低於門檻。避免食道、氣管環周照射。',
        rows: [
          R('SpinalCanal', 'D0.03cc', '<28 Gy'),
          R('SpinalCanal', 'D0.35cc', '<22 Gy'),
          R('SpinalCanal', 'D1.2cc', '<15.6 Gy'),
          R('Esophagus', 'D0.03cc', '<35 Gy'),
          R('Esophagus', 'D5cc', '<19.5 Gy'),
          R('Brachial plexus', 'D0.03cc', '<32.5 Gy'),
          R('Brachial plexus', 'D3cc', '<27 Gy'),
          R('Heart + A_Pulm', 'D0.03cc', '<38 Gy'),
          R('Heart + A_Pulm', 'D15cc', '<32 Gy'),
          R('Great vessels', 'D0.03cc', '<52.5 Gy'),
          R('Great vessels', 'D10cc', '<47 Gy'),
          R('Trachea / Bronchus', 'D0.03cc', '<40 Gy'),
          R('Trachea / Bronchus', 'D4cc / D5cc', '<32（D5cc） Gy'),
          R('Rib', 'D0.03cc', '<57 Gy'),
          R('Rib', 'D5cc', '<45 Gy'),
          R('Skin', 'D0.03cc', '<38.5 Gy'),
          R('Skin', 'D10cc', '<36.5 Gy'),
          R('Stomach', 'D0.03cc', '<35 Gy'),
          R('Stomach', 'D5cc', '<26.5 Gy'),
          R('Lungs − GTV', 'CV12.5', '>1500 cc', '', 'parallel：至少這麼多體積低於此劑量'),
          R('Lungs − GTV', 'V13.5', '<37%', '', 'parallel：'),
          R('Liver', 'CV21', '>700 cc', '', 'parallel：至少這麼多體積低於此劑量'),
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
      {
        id: 'nrg-lung-60s', label: '60 Gy/30 fx（NRG 肺傳統分次範本）', src: 'nrgLung',
        note: '同非小細胞肺癌的 NRG 肺範本（60 Gy/30 fx 範例值）；45 Gy/30 fx BID 請以 NRG-LU005 表為準。',
        rows: [
          R('SpinalCanal', 'D0.03cc', '<45 Gy', '<50 Gy', '不可超過 variation'),
          R('Brachial plexus', 'D0.03cc', '<60 Gy', '<63 Gy', '不可超過 variation'),
          R('Esophagus', 'D0.03cc', '<60 Gy', '<63 Gy'),
          R('Esophagus', 'Mean', '<34 Gy', '—'),
          R('Heart + A_Pulm', 'Mean', '<24 Gy', '<26 Gy'),
          R('Lungs − IGTV', 'V20', '<35%', '<37%'),
          R('Lungs − IGTV', 'Mean', '<15 Gy', '<20 Gy'),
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
      {
        id: 'nrg-br-50', label: '50 Gy/25 fx（NRG 乳癌範本 Table 11／12）', src: 'nrgBreast',
        note: '左側／右側分列（同側 lung＝治療側）。備註為範本標示的來源試驗。',
        rows: [
          R('Ipsilateral lung', 'D15%', '≤20 Gy', '≤25 Gy', 'RTOG 1005'),
          R('Ipsilateral lung', 'D35%', '≤10 Gy', '≤12 Gy', 'RTOG 1005'),
          R('Ipsilateral lung', 'D50%', '≤5 Gy', '≤6 Gy', 'RTOG 1005'),
          R('Contralateral lung', 'D10%', '≤5 Gy', '≤7 Gy', 'RTOG 1005'),
          R('Contralateral breast', 'D0.03cc', '≤3.1 Gy', '≤5 Gy', 'BR007'),
          R('Contralateral breast', 'D5%', '≤1.86 Gy', '≤3.1 Gy', 'BR007'),
          R('Heart', 'D5%', '≤20 Gy', '≤25 Gy', 'RTOG 1005'),
          R('Heart（左側）', 'D30%', '≤10 Gy', '≤12 Gy', 'RTOG 1005'),
          R('Heart（右側）', 'D10%', '≤10 Gy', '≤12 Gy', 'RTOG 1005'),
          R('Heart', 'Mean', '≤2 Gy（左）／≤1 Gy（右）', '≤3 Gy／≤2 Gy', 'BR007'),
        ],
      },
      {
        id: 'nrg-br-4256', label: '42.56 Gy/16 fx（NRG 乳癌範本 Table 13／14）', src: 'nrgBreast',
        note: '只限 intact breast。',
        rows: [
          R('Ipsilateral lung', 'D10%', '≤16 Gy', '≤21 Gy', 'BR008'),
          R('Ipsilateral lung', 'D15%', '≤8 Gy', '≤9 Gy', 'BR008'),
          R('Ipsilateral lung', 'D25%', '≤4 Gy', '≤5 Gy', 'BR008'),
          R('Contralateral lung', 'D10%', '≤4 Gy', '≤5 Gy', 'BR007'),
          R('Contralateral breast', 'D0.03cc', '≤2.4 Gy', '≤3.4 Gy', 'BR007'),
          R('Heart', 'D5%（左）／Dmax（右）', '≤16 Gy', '≤20 Gy', 'BR007'),
          R('Heart', 'Mean', '≤1.6 Gy（左）／≤0.8 Gy（右）', '≤3.2 Gy／≤1.6 Gy', 'BR007'),
        ],
      },
      {
        id: 'nrg-br-26', label: '26 Gy/5 fx（NRG 乳癌範本 Table 17）', src: 'nrgBreast',
        rows: [
          R('Ipsilateral lung', 'D15%', '≤8 Gy', '≤9.3 Gy', 'FAST-Forward／BR007'),
          R('Contralateral lung', 'D10%', '≤5 Gy', '≤6.3 Gy', 'FAST-Forward'),
          R('Contralateral breast', 'D0.03cc', '≤3.1 Gy', '≤5 Gy', 'BR008'),
          R('Contralateral breast', 'D5%', '≤1.86 Gy', '≤3.1 Gy', 'BR008'),
          R('Heart（右側）', 'D5%', '≤1.5 Gy', '≤2.8 Gy', 'BR007'),
          R('Heart（左側）', 'D5%', '≤7 Gy', '≤8.3 Gy', 'FAST-Forward／BR007'),
          R('Heart（左側）', 'D30%', '≤1.5 Gy', '≤2.8 Gy', 'FAST-Forward／BR007'),
          R('Heart（左側）', 'Mean', '≤0.5 Gy', '≤1 Gy', 'BR007'),
        ],
      },
      {
        id: 'nrg-br-apbi10', label: 'APBI 38.5 Gy/10 fx BID（NRG 乳癌範本 Table 15）', src: 'nrgBreast',
        rows: [
          R('Ipsilateral lung', 'D15%', '≤11.55 Gy', '≤13.48 Gy', 'B-39／RTOG 0413、BR007'),
          R('Contralateral lung', 'D15%', '≤1.92 Gy', '≤3.85 Gy', 'B-39／RTOG 0413、BR007'),
          R('Uninvolved ipsilateral breast（Breast − PTV）', 'D50%', '≤19.25 Gy', '≤21.18 Gy', 'BR008'),
          R('Uninvolved ipsilateral breast（Breast − PTV）', 'D30%', '≤38.5 Gy', '≤40.43 Gy', 'BR008'),
          R('Contralateral breast', 'D0.03cc', '≤1.15 Gy', '≤3.08 Gy', 'BR007'),
          R('Heart（右側腫瘤）', 'D5%', '≤1.92 Gy', '≤3.85 Gy', 'B-39／RTOG 0413'),
          R('Heart（左側腫瘤）', 'D40%', '≤1.92 Gy', '≤3.85 Gy', 'B-39／RTOG 0413'),
          R('Heart（左側腫瘤）', 'Mean', '≤0.8 Gy', '≤1.5 Gy', 'BR007'),
        ],
      },
      {
        id: 'nrg-br-apbi5', label: 'APBI 27–30 Gy/5 fx（NRG 乳癌範本 Table 16）', src: 'nrgBreast',
        note: '每日或隔日；BR008 本身不允許 variation。',
        rows: [
          R('Ipsilateral lung', 'D15%', '≤9 Gy', '≤10.5 Gy', 'BR008'),
          R('Contralateral lung', 'D15%', '≤1.5 Gy', '≤3 Gy', 'BR008'),
          R('Uninvolved ipsilateral breast（Breast − PTV）', 'D50%', '≤15 Gy', '≤16.5 Gy', 'BR008'),
          R('Uninvolved ipsilateral breast（Breast − PTV）', 'D30%', '≤30 Gy', '≤31.5 Gy', 'BR008'),
          R('Contralateral breast', 'D0.03cc', '≤0.9 Gy', '≤2.4 Gy', 'BR008'),
          R('Heart（右側腫瘤）', 'D5%', '≤1.5 Gy', '≤3 Gy', 'BR007'),
          R('Heart（左側腫瘤）', 'D40%', '≤1.5 Gy', '≤3 Gy', 'BR008'),
          R('Heart（左側腫瘤）', 'Mean', '≤0.6 Gy', '≤1.1 Gy', 'BR007'),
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
      {
        id: 'nrg-cx-45', label: 'IMRT 45 Gy/25 fx（NRG 子宮頸範本）', src: 'nrgCervix',
        note: '骨盆 IMRT＋宮旁／淋巴 boost（SIB 或循序）的合計計畫；範本註明可依試驗調整。',
        rows: [
          R('Rectum', 'D50%', '≤45 Gy', '≤54 Gy'),
          R('Rectum', 'D0.03cc', '≤50 Gy', '≤55 Gy'),
          R('Bladder', 'D50%', '≤45 Gy', '≤55 Gy'),
          R('Bladder', 'D0.03cc', '≤50 Gy', '≤57.5 Gy'),
          R('Bowel space', 'D30%', '≤40 Gy', '≤50 Gy', 'MR-linac 線上調適時改圈 bowel loops，限制相同'),
          R('Bowel space', 'D0.03cc', '≤59.4 Gy', '≤62.1 Gy'),
          R('Femurs', 'D15%', '≤30 Gy', '≤50 Gy'),
          R('Femurs', 'D0.03cc', '≤50 Gy', '≤55 Gy'),
          R('Bone marrow', 'Mean', '≤27 Gy', '≤29 Gy', '如適用'),
          R('Bone marrow', 'V10', '≤85.5%', '≤90%', '如適用'),
          R('Bone marrow', 'V20', '≤66%', '≤75%', '如適用'),
        ],
      },
      {
        id: 'nrg-cx-brachy', label: 'EBRT＋近接治療累計 EQD2（NRG 子宮頸範本）', src: 'nrgCervix', fx: 'other',
        note: 'HDR 為 EQD2（α/β 3），PDR／LDR 為物理劑量；EBRT 以處方劑量計入。',
        rows: [
          R('Rectum', 'D2cc（volume-directed）', '≤65 Gy', '≤75 Gy'),
          R('Bladder', 'D2cc（volume-directed）', '≤80 Gy', '≤90 Gy'),
          R('Sigmoid', 'D2cc（volume-directed）', '≤70 Gy', '≤75 Gy'),
          R('Point rectum', 'HDR point-directed', '≤75 Gy', '≤80 Gy', 'PDR／LDR：≤80（≤85）'),
          R('Point bladder', 'HDR point-directed', '≤80 Gy', '≤85 Gy', 'PDR／LDR：≤85（≤90）'),
          R('Point vaginal surface', 'point-directed', '≤150 Gy', '≤175 Gy'),
        ],
      },
    ],
    endometrium: [
      {
        id: 'nrg-endo', label: 'IMRT 45–50.4 Gy/25–28 fx（NRG 子宮內膜範本）', src: 'nrgEndo',
        note: '術後骨盆 IMRT；範本註明可依試驗調整。',
        rows: [
          R('Rectum', 'V40', '≤80%', '<100%'),
          R('Bladder', 'V45', '≤35%', '<70%'),
          R('Bowel space', 'V40', '≤30%', '<70%'),
          R('Femurs', 'D15%', '≤30 Gy', '≤50 Gy'),
          R('Femurs', 'D0.03cc', '≤50 Gy', '≤55 Gy'),
          R('Bone marrow', 'Mean', '≤27 Gy', '≤29 Gy', '如適用'),
          R('Bone marrow', 'V10', '≤90%', 'V25 <90%', '如適用'),
          R('Bone marrow', 'V40', '≤37%', '<60%', '如適用'),
        ],
      },
    ],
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
      {
        id: 'nrg-lgi', label: '45–50.4 Gy/25–28 fx（NRG 下消化道範本）', src: 'nrgLgi',
        note: 'Small bowel 只圈 PTV 上方 1–2 cm 的腸圈，故用絕對體積（cc）。',
        rows: [
          R('Small bowel', 'D150cc', '≤15 Gy', '≤16.5 Gy'),
          R('Small bowel', 'D120cc', '≤35 Gy', '≤38.5 Gy'),
          R('Small bowel', 'D70cc', '≤40 Gy', '≤44 Gy'),
          R('Small bowel', 'D35cc', '≤45 Gy', '≤49.5 Gy'),
          R('Small bowel', 'D0.03cc', '≤50 Gy', '≤55 Gy'),
          R('Femur（左右各）', 'D50%', '≤30 Gy', '≤33 Gy'),
          R('Femur（左右各）', 'D40%', '≤40 Gy', '≤44 Gy'),
          R('Femur（左右各）', 'D5%', '≤45 Gy', '≤49.5 Gy'),
          R('Femur（左右各）', 'D0.03cc', '≤50 Gy', '≤55 Gy'),
          R('Bladder', 'Mean', '≤40 Gy', '≤44 Gy'),
          R('E-PTV（PTV 外）', 'D1cc', '≤50.4 Gy', '≤54.5 Gy'),
        ],
      },
    ],
    brain: [
      {
        id: 'nrg-brain-60', label: '60 Gy/30 fx（NRG 腦部範本）', src: 'nrgBrain',
        note: '光子／質子共用（質子為 Gy(RBE)）；範本另有 75 Gy 劑量提升範例的靶區表。',
        rows: [
          R('BrainStem', 'D0.03cc', '≤55 Gy', '≤60 Gy'),
          R('OpticNrv_PRV / OpticChiasm_PRV', 'D0.03cc', '≤55 Gy', '≤60 Gy'),
          R('Retina', 'D0.03cc', '≤45 Gy', '≤50 Gy'),
          R('Lens', 'D0.03cc', '≤7 Gy', '≤10 Gy'),
        ],
      },
      {
        id: 'nrg-srs', label: 'SRS 1 fx（NRG 腦部 SRS 範本）', src: 'nrgSrs',
        rows: [
          R('BrainStem', 'D0.03cc', '<14 Gy', '<14 Gy'),
          R('BrainStem', 'D99%', '<12 Gy', '<12 Gy'),
          R('OpticChiasm / OpticNrv', 'D0.03cc', '<8 Gy', '<8 Gy'),
        ],
      },
    ],
    esophagus: [
      {
        id: 'nrg-eso', label: '50.4 Gy/28 fx（NRG 食道範本）', src: 'nrgEso',
        rows: [
          R('Lungs', 'Mean', '≤20 Gy', '≤21 Gy'),
          R('Lungs', 'V30 / V20 / V10 / V5', '≤20% / ≤30% / ≤50% / ≤65%', '≤25% / ≤35% / ≤55% / ≤75%'),
          R('Lungs', 'D0.03cc', '≤110% Rx', '≤113% Rx'),
          R('Heart', 'D0.03cc', '≤52 Gy', '≤54 Gy'),
          R('Heart', 'Mean', '≤34 Gy', '≤40 Gy'),
          R('Heart', 'V40', '≤50%', '≤55%'),
          R('Kidney（各側）', 'D0.03cc', '≤45 Gy', '≤50 Gy'),
          R('Kidney（各側）', 'V20', '≤30%', '≤40%'),
          R('SpinalCanal', 'D0.03cc', '≤45 Gy', '≤50 Gy'),
          R('Liver', 'Mean', '≤21 Gy', '≤25 Gy'),
          R('Liver', 'V30', '≤30%', '≤40%'),
          R('Small bowel', 'D0.03cc', '≤52 Gy', '≤54 Gy'),
          R('Large bowel', 'D0.03cc', '≤52 Gy', '≤54 Gy'),
          R('Stomach', 'Mean', '≤40 Gy', '≤45 Gy'),
          R('Spleen', 'Mean', '≤45 Gy', '≤50 Gy'),
        ],
      },
    ],
    pancreas: [
      {
        id: 'nrg-panc', label: '50.4 Gy/28 fx（NRG 胰臟範本）', src: 'nrgPanc',
        rows: [
          R('Kidneys', 'V18', '≤55%', '≤60%'),
          R('SpinalCord', 'D0.03cc', '≤45 Gy', '不允許超過'),
          R('Liver', 'Mean', '≤28 Gy', '≤30 Gy'),
          R('Stomach', 'D0.03cc', '≤58 Gy', '≤60 Gy'),
          R('Stomach', 'V55', '≤1 cc', '≤5 cc'),
          R('Duodenum', 'D0.03cc', '≤58 Gy', '≤60 Gy'),
          R('Duodenum', 'V55', '≤1 cc', '≤5 cc'),
          R('Jejunum / ileum', 'D0.03cc', '≤55 Gy', '', '建議值，不計分'),
        ],
      },
    ],
    liver: [
      {
        id: 'nrg-liver-15', label: '37.5–67.5 Gy/15 fx（NRG 肝範本）', src: 'nrgLiver',
        note: 'Liver − GTV 平均劑量上限依 PTV 處方而定（過去 RTOG 1112、NRG GI-001／GI-003 以此決定處方）；variation＝≤102%。',
        rows: [
          R('Liver − GTV', 'Mean（PTV 67.5 Gy）', '<20.7 Gy', '<20.9 Gy', '表列 20.5 Gy 的 101%／102%'),
          R('Liver − GTV', 'Mean（PTV 58.05 Gy）', '<21.4 Gy', '<22.3 Gy', '表列 21.2 Gy'),
          R('Liver − GTV', 'Mean（PTV 45 Gy）', '<22.7 Gy', '<23 Gy', '表列 22.5 Gy'),
          R('Liver − GTV', 'Mean（PTV 37.5 Gy）', '<28.3 Gy', '<28.6 Gy', '表列 28 Gy'),
          R('Esophagus', 'D0.5cc', '<40 Gy', '<45 Gy'),
          R('Stomach', 'D0.5cc', '<40 Gy', '<45 Gy'),
          R('Duodenum', 'D0.5cc', '<40 Gy', '<45 Gy'),
          R('Small bowel', 'D0.5cc', '<40 Gy', '<45 Gy'),
          R('Large bowel', 'D0.5cc', '<40 Gy', '<45 Gy'),
          R('SpinalCord_PRV05', 'D0.5cc', '<30 Gy', '<35 Gy'),
          R('Kidneys', 'V18 / V10', '<30% / <60%', '<32% / <64%', 'V10：只剩單側功能時'),
          R('Heart', 'D0.5cc', '<30 Gy', '<34 Gy'),
          R('Chest wall', 'D2cc', '<40 Gy', '<45 Gy'),
        ],
      },
      {
        id: 'nrg-liver-sbrt', label: 'SBRT 30–50 Gy/5 fx（NRG 肝 SBRT 範本）', src: 'nrgLiver',
        note: 'Liver − GTV 平均劑量上限依 PTV 處方而定；variation＝≤105%。CV＝cold volume。',
        rows: [
          R('Liver − GTV', 'Mean（PTV 50 Gy）', '<13.13 Gy', '<13.65 Gy', '表列 13 Gy 的 101%／105%'),
          R('Liver − GTV', 'Mean（PTV 40–45 Gy）', '<15.15 Gy', '<15.75 Gy', '表列 15 Gy'),
          R('Liver − GTV', 'Mean（PTV 35 Gy）', '<15.65 Gy', '<16.28 Gy', '表列 15.5 Gy'),
          R('Liver − GTV', 'Mean（PTV 30 Gy）', '<16.16 Gy', '<16.8 Gy', '表列 16 Gy'),
          R('Liver', 'CV21', '>700 cc', '', '保留基本肝功能'),
          R('Esophagus', 'D0.5cc', '<30 Gy', '<34 Gy'),
          R('Stomach', 'D0.5cc', '<30 Gy', '<32 Gy'),
          R('Duodenum', 'D0.5cc', '<30 Gy', '<32 Gy'),
          R('Small bowel', 'D0.5cc', '<30 Gy', '<32 Gy'),
          R('Large bowel', 'D0.5cc', '<32 Gy', '<34 Gy'),
          R('SpinalCord', 'D0.03cc', '28 Gy', '28 Gy', '絕對上限'),
          R('SpinalCord_PRV05', 'D0.5cc', '25 Gy', '28 Gy'),
          R('Kidneys（合計）', 'D33%（原文寫 V33%[Gy]）', '<15 Gy', '<17 Gy'),
          R('Kidneys（合計）', 'Mean', '<10 Gy', '<12 Gy'),
          R('Kidneys（合計）', 'D10%（原文寫 V10%[Gy]）', '<7 Gy', '<8 Gy', '只剩單側功能時'),
          R('Kidneys（合計，不含腎門）', 'CV18', '>200 cc', '', '保留基本腎功能'),
          R('Heart', 'D0.5cc', '<20 Gy', '<22 Gy'),
          R('Chest wall', 'D2cc', '<35 Gy', '<40 Gy'),
        ],
      },
    ],
    anal: [
      {
        id: 'nrg-anal', label: '50.4–54 Gy/28–30 fx（NRG 肛門癌範本）', src: 'nrgAnal',
        note: '原文表格的不等號在 PDF 轉文字時遺失，依表頭（Per Protocol 為上限）補 ≤；空白＝原文未列 variation。',
        rows: [
          R('Bladder', 'V35 / V40 / V50', '≤50% / ≤35% / ≤5%'),
          R('Femur（左右）', 'V30 / V40', '≤50% / ≤35%'),
          R('Femur（左右）', 'V44', '≤5%', '<10%'),
          R('Bowel space', 'V30', '≤200 cc'),
          R('Bowel space', 'V35', '≤150 cc', '<300 cc'),
          R('Bowel space', 'V45', '≤20 cc', '<30 cc'),
          R('Bowel space', 'D0.03cc', '≤50 Gy'),
          R('Bone marrow', 'V30 / V40 / V50', '≤50% / ≤35% / ≤5%'),
          R('Genitals', 'V20 / V30 / V40', '≤50% / ≤35% / ≤5%'),
          R('Gluteal cleft − PTV', 'D50%', '≤20 Gy', '≤35 Gy'),
          R('Vaginal wall − PTV', 'D50%', '≤30 Gy', '≤40 Gy'),
        ],
      },
    ],
    bladder: [
      {
        id: 'nrg-bladder', label: '骨盆 40–50 Gy（1.8–2 Gy/fx）＋boost（NRG 膀胱範本）', src: 'nrgBladder', fx: 'conv',
        note: '範本的處方為空白待填（骨盆 1.8–2 Gy/fx）；限制以合計計畫（骨盆＋所有縮野）評估。',
        rows: [
          R('Rectum', 'V30', '≤50%', '≤55%'),
          R('Rectum', 'V55', '≤10%', '≤15%'),
          R('Femoral heads', 'D0.03cc', '≤50 Gy', '≤55 Gy'),
          R('Femoral heads', 'V45', '≤50%', '≤55%'),
          R('Small bowel', 'D0.03cc', '≤55 Gy', '≤57.5 Gy'),
          R('Small bowel', 'V50 / V45 / V40 / V30', '≤15 / ≤100 / ≤130 / ≤150 cc', '≤20 / ≤120 / ≤150 / ≤170 cc'),
          R('Small bowel', 'V40', '≤30%', '≤35%'),
          R('Bowel space', 'V40', '<30%', '30–50%'),
          R('Pelvic bone', 'V15', '<90%'),
        ],
      },
    ],
    vulva: [
      {
        id: 'nrg-vulva', label: '45–57.5 Gy/25–28 fx（NRG 外陰範本）', src: 'nrgVulva',
        note: '以 SIB 及／或循序 boost 的合計計畫評估；腫瘤往後侵犯時 Anus Dmax 可能無法達成。',
        rows: [
          R('Rectum', 'D60%', '≤45 Gy', '≤50 Gy'),
          R('Rectum', 'D0.03cc', '≤60 Gy', '≤65 Gy'),
          R('Bladder', 'D35%', '≤45 Gy', '≤50 Gy'),
          R('Bladder', 'D0.03cc', '≤60 Gy', '≤65 Gy'),
          R('Femurs', 'D15% / D5% / D0.03cc', '≤30 / ≤40 / ≤50 Gy', '≤35 / ≤44 / ≤55 Gy'),
          R('Anus', 'D50%', '≤40 Gy', '≤45 Gy'),
          R('Anus', 'D0.03cc', '≤50 Gy', '≤55 Gy', '後側侵犯時可能無法達成'),
          R('Bowel space', 'D30%', '≤40 Gy', '≤45 Gy'),
          R('Bowel space', 'D0.03cc', '≤55 Gy', '≤60 Gy'),
          R('Bowel space', 'V45', '≤190 cc', '≤300 cc'),
          R('Bone marrow', 'Mean', '≤30 Gy', '≤35 Gy'),
          R('Bone marrow', 'V10 / V20', '≤85% / ≤70%', '≤90% / ≤75%'),
        ],
      },
    ],
    general: [
      {
        id: 'nrg-spine', label: '脊椎 SBRT 24 Gy/2 fx（NRG 脊椎 SBRT 範本）', src: 'nrgSpine',
        note: '範本以 24 Gy/2 fx 為例；脊髓 PRV、馬尾為嚴格限制（−5% 內）。原文表格有合併儲存格（食道／臂神經叢、心臟／肝、皮膚／大血管）對應不明，未列入，請看原文。',
        rows: [
          R('SpinalCord_PRV', 'D0.03cc', '≤17 Gy', '', '嚴格遵守'),
          R('Cauda equina（thecal sac）', 'D0.03cc', '≤17 Gy', '', '嚴格遵守'),
          R('Sacral plexus', 'D0.03cc', '<26 Gy'),
          R('Parotid', 'Mean', '≤7 Gy'),
          R('Trachea', 'D0.03cc', '≤20 Gy'),
          R('Pharynx', 'D0.03cc / Mean', '≤20 Gy / ≤9 Gy'),
          R('Larynx', 'D0.03cc / Mean', '≤20 Gy / ≤9 Gy'),
          R('Stomach', 'D0.03cc', '≤20 Gy'),
          R('Duodenum', 'D0.03cc', '≤20 Gy', '', '避免環周照射'),
          R('Small bowel', 'D0.03cc', '≤20 Gy', '', '避免環周照射'),
          R('Colon', 'D0.03cc', '≤20 Gy', '', '避免環周照射'),
          R('Rectum', 'D0.03cc', '≤20 Gy'),
          R('Lungs', 'V5 / V10 / V20', '<35% / <10% / <3%'),
          R('Lungs', 'Mean', '<5 Gy'),
          R('Kidney（各側）', 'D0.03cc / Mean', '<26 Gy / ≤6 Gy'),
        ],
      },
      {
        id: 'nrg-oligo1', label: '寡轉移 SBRT 1 fx（NRG 寡轉移範本）', src: 'nrgOligo',
        note: '範本 Table 8：限制以「VxGy 不超過某體積」表示（如 V22Gy <0.03 cc＝D0.03cc <22 Gy）；備註為終點。避免環周照射（*）。',
        rows: [
          R('SpinalCord', 'V14 / V10 / V8', '<0.03 / <0.35 / <1.2 cc', '', 'myelitis'),
          R('SpinalCord', 'V10（partial cord）', '<10%', '', 'RTOG 0631'),
          R('Brachial plexus（同側）', 'V17.5 / V14', '<0.03 / <3 cc', '', 'neuropathy'),
          R('Cauda equina', 'V16 / V14', '<0.03 / <5 cc', '', 'neuritis'),
          R('Sacral plexus', 'V18 / V14.4', '<0.03 / <5 cc', '', 'neuropathy'),
          R('Trachea / ipsilateral bronchus*', 'V20.2 / V17.4', '<0.03 / <4 cc', '', 'stenosis／fistula'),
          R('Esophagus*', 'V15.4 / V11.9', '<0.03 / <5 cc', '', 'stenosis／fistula'),
          R('Heart / pericardium', 'V22 / V16', '<0.03 / <15 cc', '', 'pericarditis'),
          R('Great vessels', 'V37 / V31', '<0.03 / <10 cc', '', 'aneurysm'),
          R('Skin', 'V27.5 / V25.5', '<0.03 / <10 cc', '', 'ulceration'),
          R('Stomach', 'V22 / V17.4', '<0.03 / <5 cc', '', 'ulceration／fistula'),
          R('Duodenum*', 'V17 / V11.2 / V9', '<0.03 / <5 / <10 cc', '', 'ulceration'),
          R('Bowel*', 'V29.2 / V18', '<0.03 / <20 cc', '', 'colitis／fistula'),
          R('Rectum*', 'V44.2 / V39 / V22', '<0.03 / <3.5 / <20 cc', '', 'proctitis／fistula'),
          R('Bladder', 'V25 / V12', '<0.03 / <15 cc', '', 'cystitis／fistula'),
          R('Ureter', 'V35', '<0.03 cc', '', 'stenosis'),
          R('Penile bulb', 'V16', '<3 cc', '', 'impotence'),
          R('Femur', 'V15', '<10 cc', '', 'necrosis'),
          R('Bile duct', 'V30', '<0.03 cc', '', 'stenosis'),
          R('Renal hilum / vascular trunk', 'V14', '<15 cc', '', 'malignant hypertension'),
          R('Rib', 'V33 / V28', '<0.03 / <5 cc', '', 'pain／fracture'),
          R('Lungs', 'V8', '<37%', '', 'pneumonitis'),
          R('Lungs', 'CV7 / CV7.6', '>1500 / >1000 cc', '', 'basic lung function'),
          R('Kidneys', 'CV9.5', '>200 cc', '', 'basic renal function'),
          R('Liver', 'CV11', '>700 cc', '', 'liver function'),
        ],
      },
      {
        id: 'nrg-oligo3', label: '寡轉移 SBRT 3 fx（NRG 寡轉移範本）', src: 'nrgOligo',
        note: '範本 Table 9：限制以「VxGy 不超過某體積」表示（如 V22Gy <0.03 cc＝D0.03cc <22 Gy）；備註為終點。避免環周照射（*）。',
        rows: [
          R('SpinalCord', 'V22.5 / V13', '<0.03 / <1.2 cc', '', 'myelitis'),
          R('Brachial plexus（同側）', 'V26 / V22', '<0.03 / <3 cc', '', 'plexopathy'),
          R('Cauda equina', 'V25.5 / V21.9', '<0.03 / <5 cc', '', 'neuritis'),
          R('Sacral plexus', 'V24 / V22.5', '<0.03 / <5 cc', '', 'neuropathy'),
          R('Trachea / ipsilateral bronchus*', 'V30 / V25.8', '<0.03 / <5 cc', '', 'stenosis／fistula'),
          R('Esophagus*', 'V27 / V17.7', '<0.03 / <5 cc', '', 'stenosis／fistula'),
          R('Heart / pericardium', 'V30 / V24', '<0.03 / <15 cc', '', 'pericarditis'),
          R('Great vessels', 'V45 / V39', '<0.03 / <10 cc', '', 'aneurysm'),
          R('Skin', 'V33 / V31', '<0.03 / <10 cc', '', 'ulceration'),
          R('Stomach', 'V30 / V22.5', '<0.03 / <10 cc', '', 'ulceration／fistula'),
          R('Duodenum*', 'V24 / V15', '<0.03 / <10 cc', '', 'ulceration'),
          R('Bowel*', 'V34.5 / V24', '<0.03 / <20 cc', '', 'ulceration；colitis／fistula'),
          R('Rectum*', 'V49.5 / V45 / V27.5', '<0.03 / <3.5 / <20 cc', '', 'proctitis／fistula'),
          R('Bladder', 'V33 / V16.8', '<0.03 / <15 cc', '', 'cystitis／fistula'),
          R('Ureter', 'V40', '<0.03 cc', '', 'stenosis'),
          R('Penile bulb', 'V25', '<3 cc', '', 'impotence'),
          R('Femur', 'V24', '<10 cc', '', 'necrosis'),
          R('Bile duct', 'V36', '<0.03 cc', '', 'stenosis'),
          R('Renal hilum / vascular trunk', 'V19.5', '<15 cc', '', 'malignant hypertension'),
          R('Rib', 'V50 / V40', '<0.03 / <5 cc', '', 'pain／fracture'),
          R('Lungs', 'V20 / V11', '<15% / <37%', '', 'pneumonitis'),
          R('Lungs', 'CV10.5 / CV11.4', '>1500 / >1000 cc', '', 'basic lung function'),
          R('Kidneys', 'CV15', '>200 cc', '', 'basic renal function'),
          R('Liver', 'CV17.1', '>700 cc', '', 'basic liver function'),
        ],
      },
      {
        id: 'nrg-oligo5', label: '寡轉移 SBRT 5 fx（NRG 寡轉移範本）', src: 'nrgOligo',
        note: '範本 Table 10：限制以「VxGy 不超過某體積」表示（如 V22Gy <0.03 cc＝D0.03cc <22 Gy）；備註為終點。避免環周照射（*）。',
        rows: [
          R('SpinalCanal', 'V28 / V22 / V15.6', '<0.03 / <0.35 / <1.2 cc', '', 'myelitis'),
          R('Brachial plexus（同側）', 'V32 / V30', '<0.03 / <3 cc', '', 'plexopathy'),
          R('Cauda equina', 'V32 / V30', '<0.03 / <5 cc', '', 'neuritis'),
          R('Sacral plexus', 'V32 / V30', '<0.03 / <5 cc', '', 'neuropathy'),
          R('Trachea / ipsilateral bronchus*', 'V40 / V32', '<0.03 / <5 cc', '', 'stenosis／fistula'),
          R('Esophagus*', 'V35 / V27.5', '<0.03 / <5 cc', '', 'stenosis／fistula'),
          R('Heart / pericardium', 'V38 / V32', '<0.03 / <15 cc', '', 'pericarditis'),
          R('Great vessels', 'V53 / V47', '<0.03 / <10 cc', '', 'aneurysm'),
          R('Skin', 'V38.5 / V36.5', '<0.03 / <10 cc', '', 'ulceration'),
          R('Stomach', 'V35 / V26.5', '<0.5 / <5 cc', '', 'ulceration／fistula'),
          R('Duodenum*', 'V30 / V18.3', '<0.5 / <5 cc', '', 'ulceration'),
          R('Bowel*', 'V40 / V28.5', '<0.03 / <20 cc', '', 'ulceration；colitis／fistula'),
          R('Rectum*', 'V55 / V50 / V32.5', '<0.03 / <3.5 / <20 cc', '', 'proctitis／fistula'),
          R('Bladder', 'V38 / V20', '<0.03 / <15 cc', '', 'cystitis／fistula'),
          R('Ureter', 'V45', '<0.03 cc', '', 'stenosis'),
          R('Penile bulb', 'V30', '<3 cc', '', 'impotence'),
          R('Femur', 'V30', '<10 cc', '', 'necrosis'),
          R('Common bile duct', 'V41', '<0.03 cc', '', 'stenosis'),
          R('Renal hilum / vascular trunk', 'V23', '<15 cc', '', 'malignant hypertension'),
          R('Rib', 'V57 / V45', '<0.03 / <5 cc', '', 'pain／fracture'),
          R('Lungs', 'V13.5', '<37%', '', 'pneumonitis'),
          R('Lungs', 'CV12.5 / CV13.5', '>1500 / >1000 cc', '', 'basic lung function'),
          R('Kidneys', 'CV18', '>200 cc', '', 'basic renal function'),
          R('Liver', 'CV21', '>700 cc', '', 'basic liver function'),
        ],
      },

    ],
  };

  // ------------------------------------------------------------------ α/β
  /** 腫瘤 α/β：依指引（攝護腺 EAU 1.5、乳癌 RCR 3、直腸 ESTRO 5；使用者 2026-12-18 指定），note 附試驗估計；無依據者標「慣用值」 */
  const TUMOR_AB = {
    hn: { ab: 10, src: '', note: '慣用值；未找到頭頸癌試驗推得的估計' },
    nsclc: { ab: 10, src: '', note: '慣用值；未找到肺癌試驗推得的估計' },
    brain: { ab: 10, src: '', note: '慣用值' },
    esophagus: { ab: 10, src: '', note: '慣用值' },
    pancreas: { ab: 10, src: '', note: '慣用值' },
    liver: { ab: 10, src: '', note: '慣用值' },
    anal: { ab: 10, src: '', note: '慣用值' },
    bladder: { ab: 10, src: '', note: '慣用值' },
    vulva: { ab: 10, src: '', note: '慣用值' },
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
        ['一般照護：溫和、pH 調整的清潔用品照常洗澡洗頭；含 2–5% urea 的基礎乳霜保養；照射前可用體香劑或乳霜', 's3'],
        ['預防（MASCC 建議）：外用類固醇 mometasone 或 betamethasone', 'masccDerm23'],
        ['預防（MASCC 建議）：乳癌用 Mepitel film；Hydrofilm 敷料；光生物調節（PBM，乳癌）；橄欖油', 'masccDerm23'],
        ['S3：外用類固醇用於高風險者（皮膚劑量 ≥50 Gy、皮膚皺摺、乳房大／肥胖、抽菸）；長期使用很少見皮膚萎縮', 's3'],
        ['頭頸部用敷料、噴霧型皮膚保護劑：證據不足，不建議；不再建議 silver sulfadiazine（療效不足、有嚴重副作用風險）', 's3'],
        ['治療：冷敷＋外用類固醇；濕性脫皮與慢性潰瘍依一般傷口照護', 's3'],
        ['濕性脫皮（MASCC 建議）：Mepilex Lite 敷料', 'masccDerm23'],
      ],
      drugs: [D('Mometasone furoate 0.1% cream（Elomet 皚膚美得）', '每日 1–2 次，照射區薄擦（台灣單張）', 'masccDerm23', TW.mometasone)],
    },
    mucositis: {
      name: '口腔黏膜炎', ctc: 'mucositis', rtog: ['acute-mucous', 'late-mucous'],
      mgmt: [
        ['基本口腔照護是預防基礎：軟毛牙刷、規律漱口、避免刺激物、塗氟、治療中與治療後密切追蹤', 's3'],
        ['預防（recommendation）：口內光生物調節（低能量雷射，PBM），頭頸 RT 單獨或合併化療皆適用；口腔癌需考慮安全性', 'mascc2020'],
        ['預防：benzydamine 漱口，頭頸 RT <50 Gy 為 recommendation，RT 併用化療為 suggestion', 'mascc2020'],
        ['預防（suggestion）：多種成分的口腔照護方案；蜂蜜（頭頸 RT 或 RT 併用化療）；RT 併用化療可口服 glutamine', 'mascc2020'],
        ['不建議：chlorhexidine 漱口（suggestion against）；sucralfate 預防或治療（recommendation against）', 'mascc2020'],
        ['S3 亦不建議：Manuka 蜂蜜、預防性抗菌漱口、misoprostol、curcumin、gabapentin', 's3'],
        ['疼痛（RT 併用化療）：0.2% morphine 漱口液（suggestion）；其餘依疼痛階梯給局部與全身止痛', 'mascc2020'],
      ],
      drugs: [
        D('Benzydamine HCl（Difflam 得伏寧）', '試驗用漱口液；台灣單張為 3 mg/ml 噴劑：每次 2–4 噴，每 1.5–3 小時一次，連續不超過 7 天', 'mascc2020', TW.benzydamine),
        D('Morphine 0.2% mouthwash', '各院自製配方，劑量依院內規範', 'mascc2020', ''),
      ],
    },
    drymouth: {
      name: '口乾（唾液腺）', ctc: 'drymouth', rtog: ['acute-salivary', 'late-salivary'],
      mgmt: [
        ['預防：盡量使用保護唾液腺的照射技術（高品質證據）', 'xero2021'],
        ['RT 期間可考慮：bethanechol、針灸（證據較弱）', 'xero2021'],
        ['已發生口乾：口腔潤滑劑、人工唾液、無糖喉糖或口香糖', 'xero2021'],
        ['頭頸癌 RT 後：可給口服 pilocarpine 或 cevimeline、針灸、經皮電刺激（TENS）', 'xero2021'],
      ],
      drugs: [D('Pilocarpine HCl 5 mg（Salagen 舒樂津）', '起始 5 mg TID，依反應調整（台灣單張）；台大衛教：每日 15–30 mg，至少服用 2 個月才看得出效果', 'xero2021', TW.pilocarpine)],
    },
    dysphagia: {
      name: '吞嚥困難／咽喉食道炎', ctc: 'dysphagia', rtog: ['acute-pharynx', 'late-esophagus'],
      mgmt: [
        ['頭頸癌或上消化道癌，預期經口（含 ONS）攝取不足超過數天：建議管灌以維持體重 [I, A]', 'esmoCachexia'],
        ['預期管灌 >4 週：PEG 優於鼻胃管 [II, C]', 'esmoCachexia'],
        ['管灌病人：篩檢與處理吞嚥困難，並鼓勵、教導維持吞嚥功能 [II, B]', 'esmoCachexia'],
        ['疼痛控制：依口腔黏膜炎處理（含 morphine 漱口液）', 'mascc2020'],
      ],
      drugs: [],
    },
    esophagitis: {
      name: '放射性食道炎', ctc: 'esophagitis', rtog: ['acute-pharynx', 'late-esophagus'],
      mgmt: [
        ['以止痛與營養支持為主；指引沒有特定藥物可治療放射性食道炎', 's3'],
        ['營養：劑量足夠的飲食諮詢與 ONS；經口不足數天以上考慮管灌 [I, A]', 'esmoCachexia'],
        ['預防：MASCC/ISOO 2014 對非小細胞肺癌同步化放療 suggestion 靜脈 amifostine（第 III 級證據；臨床少用）', 'mascc2014'],
      ],
      drugs: [],
    },
    dysgeusia: { name: '味覺改變', ctc: 'dysgeusia', rtog: [], mgmt: [
        ['目前沒有可預測有效的預防或治療方法', 'hovan2010'],
        ['預防性 zinc sulfate、amifostine 效益有限', 'hovan2010'],
        ['營養諮詢可能對部分病人有幫助', 'hovan2010'],
      ], drugs: [] },
    weight: { name: '體重減輕', ctc: 'weight', rtog: ['acute-upperGI'], mgmt: [
        ['接受抗癌治療者定期營養篩檢與支持（必要時腸道或靜脈營養）[V, B]', 'esmoCachexia'],
        ['營養目標：至少 25–30 kcal/kg/天 [V, B]；蛋白質至少 1.2 g/kg/天 [V, B]', 'esmoCachexia'],
        ['由受過訓練的專業人員做飲食諮詢 [II, B]；ONS 可增加熱量與體重 [II, B]', 'esmoCachexia'],
        ['頭頸癌或上消化道癌經口攝取預期不足數天以上：管灌 [I, A]；>4 週用 PEG [II, C]', 'esmoCachexia'],
        ['營養介入合併運動訓練與心理支持 [II, B]', 'esmoCachexia'],
        ['藥物：progestins 可增加食慾與體重，但不增加肌肉、生活品質 [I, B]；類固醇短期增加食慾，效果隨時間消失 [I, B]；olanzapine 可考慮 [II, B]', 'esmoCachexia'],
      ], drugs: [] },
    pneumonitis: {
      name: '放射性肺炎', ctc: 'pneumonitis', rtog: ['acute-lung', 'late-lung'],
      mgmt: [
        ['先排除感染、腫瘤進展、藥物（含免疫治療）等其他原因', 'rili'],
        ['有症狀者：prednisone 1 mg/kg/天 2–4 週，之後 6–12 週慢慢減量（文中舉例）', 'rili'],
        ['預防：人體試驗中只有 amifostine 與 pentoxifylline（＋tocopherol）顯示可降低肺炎發生率；非常規使用', 'rili'],
      ],
      drugs: [D('Prednisolone 5 mg（Compesolon 康速龍）', '肺炎：1 mg/kg/day（prednisone 等效劑量）2–4 週後慢慢減量 6–12 週', 'rili', TW.prednisolone)],
    },
    cough: { name: '咳嗽', ctc: 'cough', rtog: ['acute-lung'], mgmt: [
        ['先全面評估並處理其他原因（含放射性肺炎、感染）（共識）', 'chestCough'],
        ['需要藥物時先試 demulcent 糖漿（如 butamirate）（2C）', 'chestCough'],
        ['demulcent 無效：鴉片類衍生物，調到可接受的副作用（2C）', 'chestCough'],
        ['鴉片類無效：周邊作用止咳藥（levodropropizine、levocloperastine 等，2C）；再無效可試局部麻醉劑（共識）', 'chestCough'],
        ['止咳練習（cough suppression exercise）可作為藥物的替代或加強（2C）', 'chestCough'],
      ], drugs: [] },
    breastpain: { name: '乳房疼痛', ctc: 'breastpain', rtog: ['acute-skin'], mgmt: [
        ['止痛藥；合併皮膚炎依皮膚炎處理（乳房疼痛無專屬指引）', 's3'],
      ], drugs: [] },
    diarrhea: {
      name: '腹瀉（放射性腸炎）', ctc: 'diarrhea', rtog: ['acute-lowerGI', 'late-bowel'],
      mgmt: [
        ['Loperamide 為標準治療；放射性腹瀉處理原則同化療腹瀉，但多不需住院；慢性低到中度症狀可持續用 loperamide', 'benson'],
        ['預防：高纖飲食可考慮（一項 n=166 的隨機試驗）；其他特定飲食介入證據不足，不常規建議', 's3'],
        ['預防（suggestion）：含 Lactobacillus 的益生菌；免疫低下者需小心（敗血症風險，僅病例報告）', 'mascc2020'],
        ['預防（suggestion）：sulfasalazine 500 mg BID', 'mascc2014'],
        ['不建議：口服 5-ASA（mesalazine、olsalazine）預防（recommendation against）；口服 sucralfate 治療（recommendation against）', 'mascc2014'],
      ],
      drugs: [
        D('Loperamide 2 mg（Imodium）', '首次 2 顆（4 mg），之後每次稀便後 1 顆，每日最多 8 顆（16 mg）（台灣單張）', 'benson', TW.loperamide),
        D('Sulfasalazine 500 mg（撒樂腸溶錠）', '500 mg PO BID，用於骨盆放療期間預防', 'mascc2014', TW.sulfasalazine),
      ],
    },
    proctitis: {
      name: '放射性直腸炎', ctc: 'proctitis', rtog: ['acute-lowerGI', 'late-bowel'],
      mgmt: [
        ['評估：病史與理學檢查，著重出血程度與持續時間（1C）；出血需排除腫瘤復發與其他原因', 'ascrs2018'],
        ['出血 — 內視鏡氬氣電漿凝固術（APC）：安全有效（1B），轉腸胃科', 'ascrs2018'],
        ['出血 — 福馬林（formalin）局部塗抹：有效（1B）；稀釋濃度依執行單位', 'ascrs2018'],
        ['出血 — sucralfate 保留灌腸：中度有效（1C）；MASCC/ISOO 亦為 suggestion', 'ascrs2018'],
        ['出血 — 高壓氧：可減少出血（1B；MASCC/ISOO 2020 suggestion）', 'ascrs2018'],
        ['高壓氧注意：HOT2 隨機試驗（每日 90 分鐘、2.4 ATA、共 40 次）對慢性腸道症狀與直腸出血分數無改善', 'hot2'],
        ['不建議：短鏈脂肪酸灌腸（1B）；mesalamine、metronidazole、ozone 證據不足（1C）', 'ascrs2018'],
        ['證據不足、不常規使用：內視鏡雙極電燒、射頻燒灼（RFA）、Nd-YAG 雷射、冷凍治療（1C）', 'ascrs2018'],
        ['預防：不建議 mesalazine、misoprostol、sucralfate、hydrocortisone foam', 's3'],
        ['預防：MASCC/ISOO 建議靜脈 amifostine ≥340 mg/m² 預防放射性直腸炎（第 II 級證據；臨床少用）', 'mascc2014'],
        ['便秘與直腸準備：目前指引沒有為預防直腸炎而常規使用軟便劑或瀉劑的建議；放療中的便秘依一般原則處理', 'estroSbrt'],
        ['直腸準備（灌腸、瀉劑）主要為了定位重現性：ESTRO 2026 攝護腺 SBRT 共識強烈建議有膀胱與腸道準備流程（PACE 用灌腸）', 'estroSbrt'],
        ['瀉劑做直腸準備未減少毒性：RADAR 次分析中用瀉劑做直腸準備者，排便次數增加的風險較高（OR 3.6）', 'radarGi'],
        ['小型 RCT：滲透性瀉劑比膨脹劑＋益生菌更能減少直腸氣體（終點為氣體，非毒性）', 'westonLax'],
        ['小型 RCT：simethicone 未明顯減少直腸體積或氣體，毒性無差異', 'simethicone'],
        ['SBRT 回溯研究：四種直腸準備都沒有比不準備更能降低腸胃毒性', 'sbrtPrep'],
      ],
      drugs: [
        D('Sucralfate 保留灌腸', '各院自製配方，劑量依院內規範', 'ascrs2018', ''),
        D('Formalin 局部塗抹', '內視鏡下施作（腸胃科／大腸直腸外科），非處方用藥', 'ascrs2018', ''),
        D('高壓氧', 'HOT2：2.4 ATA、90 分鐘、每週 5 次 × 8 週（40 次）', 'hot2', ''),
      ],
    },
    cystitis: {
      name: '放射性膀胱炎／頻尿', ctc: 'cystitis', rtog: ['acute-gu', 'late-bladder'],
      mgmt: [
        ['先排除感染、結石、腫瘤等其他原因', 's3'],
        ['骨盆底肌肉訓練（督導下）可減少下泌尿道症狀', 's3'],
        ['阻塞症狀：α 阻斷劑（tamsulosin）；膀胱過動：抗膽鹼藥（trospium）；可考慮 NSAIDs／celecoxib；不建議蔓越莓', 's3'],
        ['出血性膀胱炎：至少做一次膀胱鏡（必要時電燒、切片），並排除凝血異常、惡性腫瘤', 'cuaRhc'],
        ['持續或反覆明顯血尿：膀胱內 alum 灌洗（腎功能差者小心）、膀胱內玻尿酸（起效慢）、高壓氧（膀胱鏡電燒失敗後早期考慮）、pentosan polysulfate（起效慢）', 'cuaRhc'],
        ['高壓氧也可用於慢性放射性膀胱炎（一般 30–40 次、每次 90–120 分鐘）', 's3'],
        ['難治且危及生命：選擇性動脈栓塞；膀胱內福馬林（併發症多，僅用於其他方法失敗）；尿路改道／膀胱切除最後考慮', 'cuaRhc'],
      ],
      drugs: [
        D('Tamsulosin 0.4 mg（Harnalidge 活路利淨）', '0.4 mg PO QD（台灣單張）', 's3', TW.tamsulosin),
        D('Trospium', '劑量依仿單', 's3', ''),
      ],
    },
    frequency: { name: '頻尿／急尿', ctc: 'frequency', rtog: ['acute-gu'], mgmt: [
        ['先排除泌尿道感染、結石', 's3'],
        ['督導下骨盆底肌肉訓練；阻塞症狀用 tamsulosin，膀胱過動用 trospium（證據多來自攝護腺近接治療）', 's3'],
      ], drugs: [] },
    ed: {
      name: '勃起功能障礙', ctc: 'ed', rtog: [],
      mgmt: [
        ['PDE5 抑制劑是放療後 ED 的第一線治療（約三分之二改善）；不建議用來預防', 's3'],
        ['放療後 ED：sildenafil 50→100 mg 隨機對照試驗有效', 'incrocci'],
      ],
      drugs: [D('Sildenafil（Viagra 威而鋼）', '性行為前 1–4 小時 25–100 mg，每日最多一次（台灣單張）；試驗 50 mg 起、可調至 100 mg', 'incrocci', TW.sildenafil)],
    },
    vaginal: {
      name: '陰道狹窄', ctc: 'vaginal', rtog: ['late-mucous'],
      mgmt: [
        ['陰道擴張器與潤滑劑可用於預防與治療；局部雌激素可緩解症狀，但子宮內膜癌有爭議', 's3'],
        ['Cochrane：沒有可靠證據顯示放療期間規律擴張可預防狹窄；觀察性研究顯示放療後常擴張者自述狹窄較少', 'cochraneDilator'],
        ['共識：每次 5–10 分鐘、每週 2–3 次；開始時間（放療後 2–4 週或黏膜恢復後）未達共識', 'vsConsensus'],
        ['衛教性生活與減少焦慮、必要時轉介性諮商', 'vsConsensus'],
      ],
      drugs: [],
    },
    nausea: {
      name: '噁心嘔吐', ctc: 'nausea', rtog: ['acute-upperGI'],
      mgmt: [
        ['高風險（全身照射 TBI）：預防 5-HT3 拮抗劑＋dexamethasone [II/B]', 'rinv2023'],
        ['中度風險（上腹部、全腦全脊髓）：預防 5-HT3 拮抗劑 ± dexamethasone [II/A]', 'rinv2023'],
        ['低風險（腦、頭頸、胸腔、骨盆）與極低風險（四肢、乳房）：有症狀才用 dexamethasone、dopamine 拮抗劑或 5-HT3 拮抗劑 [IV/B]', 'rinv2023'],
        ['同步 weekly cisplatin 40 mg/m²：day 1 用 5-HT3 拮抗劑＋dexamethasone＋NK1 拮抗劑，day 2–4 dexamethasone [II/B]', 'rinv2023'],
        ['其他同步化放療：依化療的致吐風險預防，除非放療風險較高 [IV/B]', 'rinv2023'],
      ],
      drugs: [D('Ondansetron（5-HT3 拮抗劑）', '指引引用的試驗：8 mg PO BID；實際劑量依仿單與院內規範', 'rinv2023', '')],
    },
    fatigue: {
      name: '疲憊', ctc: 'fatigue', rtog: [],
      mgmt: [
        ['運動（有氧、阻力或合併）[中等證據，強建議]', 'fatigue'],
        ['認知行為治療（± 催眠）、正念課程、低到中強度太極或氣功 [中等證據，強建議]', 'fatigue'],
        ['可考慮：心理衛教 [中等，條件式]；花旗蔘 2,000 mg/天 [低，條件式]', 'fatigue'],
        ['不建議：modafinil／armodafinil [強]、L-carnitine、methylphenidate 等精神興奮劑、paroxetine 等抗憂鬱藥 [條件式]', 'fatigue'],
      ],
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
    brain: ['dermatitis', 'nausea', 'fatigue'],
    esophagus: ['esophagitis', 'pneumonitis', 'nausea', 'weight', 'fatigue'],
    pancreas: ['nausea', 'diarrhea', 'weight', 'fatigue'],
    liver: ['nausea', 'fatigue'],
    anal: ['dermatitis', 'diarrhea', 'proctitis', 'cystitis', 'vaginal', 'fatigue'],
    bladder: ['cystitis', 'frequency', 'diarrhea', 'proctitis', 'fatigue'],
    vulva: ['dermatitis', 'diarrhea', 'cystitis', 'vaginal', 'fatigue'],
    general: ['dermatitis', 'nausea', 'fatigue'],
  };


  // 各癌別的 NCCN 指引頁（只放連結，不放 NCCN 內容；id 由搜尋確認，其餘連總目錄）
  const NCCN_URL = (id) => 'https://www.nccn.org/guidelines/guidelines-detail?category=1&id=' + id;
  const NCCN = {
    hn: NCCN_URL(1437), breast: NCCN_URL(1419), prostate: NCCN_URL(1459), nsclc: NCCN_URL(1450),
    endometrium: NCCN_URL(1473), rectal: NCCN_URL(1461),
    sclc: 'https://www.nccn.org/guidelines/category_1', cervix: 'https://www.nccn.org/guidelines/category_1',
    general: 'https://www.nccn.org/guidelines/category_1',
    brain: 'https://www.nccn.org/guidelines/category_1',
    esophagus: 'https://www.nccn.org/guidelines/category_1',
    pancreas: 'https://www.nccn.org/guidelines/category_1',
    liver: 'https://www.nccn.org/guidelines/category_1',
    anal: 'https://www.nccn.org/guidelines/category_1',
    bladder: 'https://www.nccn.org/guidelines/category_1',
    vulva: 'https://www.nccn.org/guidelines/category_1',
  };

  // ------------------------------------------------------------------ MO
  // [藥物, 用法用量, 使用時機, 常見副作用, 來源, 備註]
  const M = (drug, dose, timing, ae, src, note) => ({ drug, dose, timing, ae, src, note: note || '' });
  /** 依情境分組：G('情境', [M(…)…]) → 每筆加上 stage */
  const G = (stage, list) => list.map((m) => ({ ...m, stage }));
  const MO = {
    hn: [
      ...G('局部晚期・根治性／術後 CCRT', [
        M('Cisplatin（weekly）', '40 mg/m² 每週一次，與 RT 同步（術後 JCOG1008 為 7 次）', 'CCRT（根治性／術後）', '根治性：≥G3 AE 44.7%（q3w 為 60.7%），住院較少；常見：噁心嘔吐、腎毒性、聽力受損、骨髓抑制（仿單）', 'concert', 'ConCERT（非鼻咽、70 Gy）與 JCOG1008（術後高風險）皆證實不劣於 q3w'),
        M('Cisplatin（q3w）', '100 mg/m² 每 3 週（RT day 1、22、43）', 'CCRT', '≥G3 AE 60.7%；噁心嘔吐、腎毒性、聽力受損', 'concert', '傳統標準'),
        M('Cisplatin weekly 30 mg/m²（勿用）', '—', 'CCRT（術後為主）', '—', 'tata', 'Tata 試驗：weekly 30 的局部控制劣於 q3w 100，不建議用 30'),
        M('Cetuximab＋RT', '400 mg/m² IV（RT 開始前 1 週），之後 250 mg/m² 每週，整個 RT 期間（6–7 週）；RT 前 1 小時給完', 'Bio-RT（不能用 cisplatin 時）', '痤瘡樣皮疹、輸注反應、低血鎂（仿單）', ['bonner', 'fdaErbitux'], 'RTOG 1016：HPV+ 口咽用 cetuximab 存活劣於 cisplatin，cisplatin 可用者不應替換'),
        M('Pembrolizumab（術前＋術後，KEYNOTE-689）', '200 mg q3w 或 400 mg q6w：術前單用 6 週 → 術後合併 RT（± cisplatin）→ 單用，總共最多 1 年', '可切除局部晚期 HNSCC，PD-L1 CPS ≥1', '免疫相關副作用（肺炎、結腸炎、肝炎、甲狀腺／腎上腺）、疲倦、皮疹（仿單）', 'fdaKeytruda', 'FDA 核准（2025）；cisplatin 同天時先給 pembrolizumab'),
      ]),
      ...G('鼻咽癌', [
        M('Gemcitabine＋Cisplatin（GP 誘導）', 'Gemcitabine 1 g/m² D1、D8＋Cisplatin 80 mg/m² D1，q3w ×3；之後 CCRT cisplatin 100 mg/m² q3w', '局部晚期：誘導化療 → CCRT', 'G3–4 急性 AE 75.7%：嗜中性球低下、血小板低下、貧血、噁心嘔吐', 'npcGp'),
        M('Capecitabine（metronomic 輔助）', '650 mg/m² BID，連續 1 年（CRT 結束後 12–16 週開始）', 'CCRT 後輔助（高風險 III–IVA）', '手足症候群（G3 9%）；G3 AE 17%', 'npcCape', '排除 T3–4N0、T3N1'),
        M('Toripalimab＋GP', 'Toripalimab 240 mg IV q3w＋gemcitabine／cisplatin，最長 24 個月（JUPITER-02）', '轉移或復發第一線', '免疫相關副作用（肺炎、結腸炎、肝炎、甲狀腺／腎上腺）、疲倦、皮疹（仿單）', 'fdaLoqtorzi', '用過鉑類後惡化：toripalimab 單用 3 mg/kg q2w'),
      ]),
      ...G('復發／轉移（第一線與之後）', [
        M('Pembrolizumab ± 鉑類＋5-FU', '200 mg q3w 或 400 mg q6w，最長 24 個月；單用限 PD-L1 CPS ≥1（KEYNOTE-048）', '第一線（復發不可切除或轉移）', '免疫相關副作用（肺炎、結腸炎、肝炎、甲狀腺／腎上腺）、疲倦、皮疹（仿單）', 'fdaKeytruda'),
        M('Cetuximab＋鉑類＋5-FU（EXTREME）', 'Cetuximab 400 mg/m² 起始，之後 250 mg/m² 每週（或 500 mg/m² q2w）', '第一線（不適合免疫治療時）', '皮疹、低血鎂、輸注反應（仿單）', 'fdaErbitux'),
        M('Nivolumab', '240 mg q2w 或 480 mg q4w（CheckMate 141）', '鉑類治療中或之後惡化', '免疫相關副作用（肺炎、結腸炎、肝炎、甲狀腺／腎上腺）、疲倦、皮疹（仿單）', 'fdaOpdivo'),
      ]),
    ],
    nsclc: [
      ...G('可切除・術前／術後', [
        M('Pembrolizumab（術前＋術後，KEYNOTE-671）', '200 mg q3w 或 400 mg q6w：術前合併鉑類化療 12 週 → 術後單用 39 週', '可切除（≥4 cm 或淋巴結陽性）', '免疫相關副作用（肺炎、結腸炎、肝炎、甲狀腺／腎上腺）、疲倦、皮疹（仿單）', 'fdaKeytruda'),
        M('Nivolumab（術前 CheckMate 816／術前＋術後 77T）', '術前：360 mg＋鉑類雙藥 q3w ×3；或術前 360 mg q3w ×4 → 術後 480 mg q4w 最多 13 次（約 1 年）', '可切除（≥4 cm 或淋巴結陽性）', '免疫相關副作用（肺炎、結腸炎、肝炎、甲狀腺／腎上腺）、疲倦、皮疹（仿單）', 'fdaOpdivo'),
        M('Durvalumab（術前＋術後，AEGEAN）', '術前 1500 mg＋鉑類化療 q3w ×4 → 術後 1500 mg q4w 最多 12 次', '可切除（≥4 cm 和／或淋巴結陽性），無 EGFR／ALK', '貧血、噁心、便秘、疲倦、皮疹（仿單）', 'fdaImfinzi'),
        M('Osimertinib（輔助，ADAURA）', '80 mg PO QD，最多 3 年', '切除後 EGFR exon 19 del／L858R', '腹瀉、皮疹、甲溝炎、口腔炎（仿單）', 'fdaTagrisso'),
        M('Alectinib（輔助，ALINA）', '600 mg PO BID（隨餐），共 2 年', '切除後 ALK 陽性', '便秘、肌痛、水腫、肝指數上升（仿單）', 'fdaAlecensa'),
        M('Atezolizumab（輔助，IMpower010）', '840 mg q2w／1200 mg q3w／1680 mg q4w，最多 1 年（術後化療 ≤4 週期之後）', '切除＋鉑類輔助化療後，II–IIIA、PD-L1 ≥1%', '免疫相關副作用（肺炎、結腸炎、肝炎、甲狀腺／腎上腺）、疲倦、皮疹（仿單）', 'fdaTecentriq'),
        M('Pembrolizumab（輔助，KEYNOTE-091）', '200 mg q3w 或 400 mg q6w，最多 12 個月', '切除＋鉑類輔助化療後，IB（≥4 cm）–IIIA', '免疫相關副作用（肺炎、結腸炎、肝炎、甲狀腺／腎上腺）、疲倦、皮疹（仿單）', 'fdaKeytruda'),
      ]),
      ...G('不可切除 III 期・CCRT', [
        M('Carboplatin＋Paclitaxel（weekly）', 'Carboplatin AUC 2＋Paclitaxel 45 mg/m² 每週，與 RT 同步；之後鞏固 paclitaxel 200 mg/m²＋carboplatin AUC 6 ×2', 'CCRT（60 Gy/30 fx）', '骨髓抑制、食道炎、神經病變（仿單）', 'rtog0617', 'RTOG 0617：74 Gy 不優於 60 Gy 且可能有害'),
        M('Durvalumab（鞏固，PACIFIC）', '10 mg/kg q2w 或 1500 mg q4w，最多 12 個月', 'CCRT 後未惡化', '咳嗽、疲倦、肺炎／放射性肺炎、上呼吸道感染（仿單）', ['pacific', 'fdaImfinzi'], 'EGFR 突變者改用 osimertinib（LAURA）'),
        M('Osimertinib（鞏固，LAURA）', '80 mg PO QD，持續到惡化', 'CCRT 後未惡化，EGFR exon 19 del／L858R', '腹瀉、皮疹、甲溝炎（仿單）', ['laura', 'fdaTagrisso'], 'PFS 39.1 vs 5.6 個月'),
      ]),
      ...G('轉移性・第一線（重點）', [
        M('Osimertinib ± 化療', '80 mg PO QD；或合併 pemetrexed＋鉑類（FLAURA2）', 'EGFR exon 19 del／L858R', '腹瀉、皮疹、甲溝炎；合併化療加骨髓抑制（仿單）', 'fdaTagrisso'),
        M('Amivantamab＋Lazertinib（MARIPOSA）', 'Lazertinib 240 mg PO QD＋amivantamab（劑量依 amivantamab 仿單）；需預防皮膚副作用，前 4 個月預防性抗凝', 'EGFR exon 19 del／L858R', '皮疹、甲溝炎、輸注反應、靜脈血栓（仿單）', 'fdaLazcluze'),
        M('Lorlatinib／Alectinib', 'Lorlatinib 100 mg PO QD（CROWN）；或 alectinib 600 mg BID', 'ALK 陽性', 'Lorlatinib：高血脂、水腫、認知／情緒變化（仿單）', ['fdaLorbrena', 'fdaAlecensa']),
        M('Pembrolizumab 單用', '200 mg q3w 或 400 mg q6w，最長 24 個月', '無 EGFR／ALK，PD-L1 TPS ≥1%（≥50% 證據最強，KEYNOTE-024）', '免疫相關副作用（肺炎、結腸炎、肝炎、甲狀腺／腎上腺）、疲倦、皮疹（仿單）', 'fdaKeytruda'),
        M('Pembrolizumab＋化療', '非鱗狀：＋pemetrexed＋鉑類（KEYNOTE-189）；鱗狀：＋carboplatin＋paclitaxel 或 nab-paclitaxel（KEYNOTE-407）', '無 EGFR／ALK，不論 PD-L1', '免疫相關副作用（肺炎、結腸炎、肝炎、甲狀腺／腎上腺）、疲倦、皮疹（仿單）；化療骨髓抑制', 'fdaKeytruda'),
      ]),
    ],
    sclc: [
      ...G('局限期（LS）・CCRT', [
        M('Cisplatin＋Etoposide', 'Etoposide 100 mg/m² D1–3＋Cisplatin 75 mg/m² D1（或 25 mg/m² D1–3），q3w ×4–6；RT 從第 22 天（第 2 週期）開始', 'CCRT（45 Gy/30 fx BID 或 66 Gy/33 fx）', 'G3–4 嗜中性球低下 65–74%；G3–4 食道炎 19%', 'convert'),
        M('Cisplatin／Carboplatin＋Etoposide（LU005 方案）', 'Cisplatin 60 mg/m² D1＋Etoposide 120 mg/m² D1–3；或 Carboplatin AUC 5 D1＋Etoposide 100 mg/m² D1–3，q3w', 'CCRT', '骨髓抑制（仿單）', 'lu005'),
        M('Durvalumab（鞏固，ADRIATIC）', '1500 mg IV q4w，最長 24 個月', 'CCRT 後未惡化', 'G3–4 AE 24.4%（安慰劑 24.2%）；G3–4 肺炎 3.1%', ['adriatic', 'fdaImfinzi'], 'OS 55.9 vs 33.4 個月'),
      ]),
      ...G('廣泛期（ES）', [
        M('Atezolizumab＋Carboplatin＋Etoposide（IMpower133）', 'Atezolizumab 1200 mg q3w＋carboplatin＋etoposide ×4 → atezolizumab 維持（840 q2w／1200 q3w／1680 q4w）', '第一線', '疲倦、噁心、掉髮、便秘；免疫相關副作用（仿單）', 'fdaTecentriq'),
        M('Durvalumab＋Etoposide＋鉑類（CASPIAN）', 'Durvalumab 1500 mg＋化療 q3w ×4 → 1500 mg q4w 維持', '第一線', '噁心、疲倦、掉髮；免疫相關副作用（仿單）', 'fdaImfinzi'),
        M('Lurbinectedin＋Atezolizumab 維持（IMforte）', 'Lurbinectedin 3.2 mg/m² IV q21d＋atezolizumab；ANC ≥1500、血小板 ≥10 萬才給；建議 G-CSF', '第一線誘導後未惡化的維持', '骨髓抑制、疲倦、噁心、肝指數上升（仿單）', ['fdaZepzelca', 'fdaTecentriq']),
        M('Tarlatamab（DeLLphi-304）', '第 1 天 1 mg、第 8、15 天 10 mg，之後 10 mg q2w；前兩次輸注後需監測 CRS／神經毒性', '鉑類化療中或之後惡化（第二線）', '細胞激素釋放症候群、ICANS、味覺改變、疲倦（仿單）', 'fdaImdelltra'),
      ]),
    ],
    breast: [
      ...G('早期・HER2 陽性', [
        M('Trastuzumab', '8 mg/kg 起始，之後 6 mg/kg IV q3w，共 52 週（或併 taxane 期間每週 2 mg/kg）', '術前／術後；可與 RT 同時進行', '心臟毒性（LVEF 下降）、輸注反應（仿單）', ['n9831', 'fdaHerceptin'], 'N9831：RT 同時給 trastuzumab 未增加急性副作用'),
        M('Pertuzumab', '840 mg 起始，之後 420 mg IV q3w，與 trastuzumab＋化療（術後總共 1 年）', '術前（>2 cm 或淋巴結陽性）；術後高復發風險（APHINITY）', '腹瀉、掉髮、噁心、疲倦（併化療，仿單）', 'fdaPerjeta'),
        M('T-DM1（殘存病灶）', '3.6 mg/kg IV q3w ×14 週期', '術前治療後仍有殘存侵襲性病灶 → 輔助（KATHERINE）', '血小板低下、肝指數上升、神經病變（仿單）', ['katherine', 'fdaKadcyla']),
        M('T-DXd（術前或殘存病灶）', '5.4 mg/kg IV q3w：術前 ×4 → THP ×4（DESTINY-Breast11）；或殘存病灶術後 ×14（DESTINY-Breast05）', 'HER2+ II–III 期術前；或術前治療後殘存病灶', '噁心、疲倦、嗜中性球低下；間質性肺病（需監測）（仿單）', 'fdaEnhertu', 'FDA 核准；與放療併用的肺部風險請特別注意'),
        M('Neratinib（延長輔助）', '240 mg PO QD 隨餐，1 年；前 56 天預防性 loperamide', '完成 trastuzumab 輔助治療後', '腹瀉（需預防）、噁心、疲倦（仿單）', 'fdaNerlynx'),
      ]),
      ...G('早期・三陰性', [
        M('Pembrolizumab＋化療（KEYNOTE-522）', '200 mg q3w ×8（或 400 mg q6w ×4）合併術前化療 24 週 → 術後單用 ×9（或 ×5），最多 27 週', '高風險早期 TNBC（術前 → 術後）', '免疫相關副作用（肺炎、結腸炎、肝炎、甲狀腺／腎上腺）、疲倦、皮疹（仿單）', 'fdaKeytruda'),
        M('Capecitabine', '1250 mg/m² BID D1–14，q3w ×6–8 週期', 'HER2− 術前化療後殘存病灶 → 輔助（通常 RT 後，不同步）', '手足症候群 73.4%', 'createx'),
        M('Olaparib', '300 mg PO BID ×1 年', 'gBRCA、高風險 HER2− → 輔助', '噁心、疲倦、貧血（仿單）', ['olympia', 'fdaLynparza']),
      ]),
      ...G('早期・荷爾蒙受體陽性', [
        M('Tamoxifen', '20 mg PO QD，5–10 年', '輔助（停經前為主，或不能用 AI）', '熱潮紅、陰道分泌物；子宮內膜癌與靜脈血栓風險（仿單）', 'fdaTamoxifen'),
        M('Aromatase inhibitor', 'Anastrozole 1 mg／letrozole 2.5 mg／exemestane 25 mg PO QD（停經前需合併卵巢功能抑制）', '輔助（停經後）；最佳期間仿單未定，通常 5 年起', '關節痛、熱潮紅、骨質流失（仿單）', ['fdaArimidex', 'fdaFemara', 'fdaAromasin']),
        M('Abemaciclib', '150 mg PO BID ×2 年＋內分泌治療', '淋巴結陽性高復發風險 → 輔助', '腹瀉、嗜中性球低下、疲倦（仿單）', ['monarche', 'fdaVerzenio']),
        M('Ribociclib', '400 mg PO QD，服 3 週停 1 週，共 3 年＋AI', 'II–III 期高復發風險 → 輔助', '嗜中性球低下、肝指數上升、QT 延長（仿單）', ['natalee', 'fdaKisqali']),
      ]),
      ...G('轉移性（重點）', [
        M('CDK4/6 抑制劑＋內分泌治療', 'Ribociclib 600 mg QD（3 週服 1 週停）或 abemaciclib 150 mg BID，合併 AI 或 fulvestrant', 'HR+/HER2− 第一線', '嗜中性球低下、腹瀉、肝指數上升、QT 延長（ribociclib）（仿單）', ['fdaKisqali', 'fdaVerzenio']),
        M('THP（CLEOPATRA）或 T-DXd＋Pertuzumab', 'Docetaxel＋trastuzumab＋pertuzumab（840 → 420 mg q3w）；或 T-DXd 5.4 mg/kg＋pertuzumab q3w（DESTINY-Breast09）', 'HER2+ 第一線', '腹瀉、嗜中性球低下；T-DXd 注意間質性肺病（仿單）', ['fdaPerjeta', 'fdaEnhertu']),
        M('T-DXd', '5.4 mg/kg IV q3w', 'HER2+ 後線；HER2-low／ultralow（DESTINY-Breast04、06）', '噁心、疲倦、嗜中性球低下；間質性肺病（仿單）', 'fdaEnhertu'),
        M('Pembrolizumab＋化療（KEYNOTE-355）', '200 mg q3w 或 400 mg q6w，最長 24 個月', 'TNBC 第一線，PD-L1 CPS ≥10', '免疫相關副作用（肺炎、結腸炎、肝炎、甲狀腺／腎上腺）、疲倦、皮疹（仿單）', 'fdaKeytruda'),
        M('Sacituzumab govitecan', '10 mg/kg IV D1、D8 q21d（單用或合併 pembrolizumab）', 'TNBC 第一線（不適合 PD-1／PD-L1 者，或 CPS ≥10 合併 pembrolizumab）；或 ≥2 線後（ASCENT）', '嗜中性球低下、腹瀉、噁心、掉髮（仿單）', 'fdaTrodelvy'),
      ]),
    ],
    prostate: [
      // 依情境（stage）分組；建議強度取自 EAU 2026 攝護腺癌指引（全文公開）
      ...G('局部中風險・合併根治性 RT', [
        M('ADT 短期（4–6 個月）', 'LHRH agonist 或 antagonist（用法見下方「ADT 藥物」），總共 4–6 個月', 'RT 前先導＋同步，可延續到 RT 後（輔助）', '熱潮紅、性慾／勃起功能下降、疲倦（仿單）', ['eauPca', 'marcap', 'rtog9408'],
          'EAU 2026（Strong）：中風險合併 RT 用短期 ADT 4–6 個月（RTOG 9408 為 4 個月）。MARCAP 統合分析：延長先導 ADT 沒有效益；延長 RT 後的輔助 ADT 才改善無轉移存活。'),
      ]),
      ...G('局部高風險／局部晚期・合併根治性 RT', [
        M('ADT 長期（18 個月–3 年）', 'LHRH agonist 或 antagonist，總共 18–36 個月（EAU：至少 2 年，建議 2–3 年）', 'RT 前先導 2–3 個月＋同步＋輔助；重點在 RT 後的輔助期', '熱潮紅、骨質流失、代謝症候群、疲倦（仿單）', ['eauPca', 'marcap', 'pcs4', 'radar'],
          'EAU 2026（Strong）：長期 ADT 至少 2 年。PCS IV：18 與 36 個月的 OS 無差異（5 年 86% vs 91%，p=0.07），18 個月生活品質較好，可用於選擇性病人；RADAR：18 個月優於 6 個月。MARCAP：效益來自延長 RT 後的輔助 ADT。'),
        M('Abiraterone＋Prednisolone（2 年）', 'Abiraterone 1000 mg＋prednisolone 5 mg PO QD ×2 年；ADT 共 3 年', 'cN0 且 ≥2 項高風險因子（cT3–4、Gleason ≥8、PSA ≥40）或 cN1，合併 RT（cN1 含骨盆）', '高血壓、低血鉀、肝指數上升、水腫（仿單）', ['eauPca', 'stampede', 'fdaZytiga'],
          'EAU 2026（Strong）；STAMPEDE 統合分析：無轉移存活與 OS 改善；不建議再加 enzalutamide'),
      ]),
      ...G('術後・輔助／救援 RT', [
        M('救援 RT＋ADT 6 個月', 'LHRH agonist 6 個月（GETUG-AFU 16：goserelin 10.8 mg SC，RT 第 1 天與 3 個月後各一次）', '救援 RT；較低風險（如 PSA <0.7 ng/mL 且 Gleason <8）', 'ADT 副作用（熱潮紅等）', ['eauPca', 'getug16', 'radicalsHd'],
          'EAU 2026：救援 RT 可加荷爾蒙治療（Weak）；PSA <0.5 且 Gleason <8 可單純 SRT。GETUG-AFU 16 改善 MFS 有限；RADICALS-HD 的 RT vs RT＋6 個月 ADT，10 年 MFS 無差異。pN0 不給輔助 ADT（EAU Strong）。'),
        M('救援／術後 RT＋ADT 24 個月', 'LHRH agonist 24 個月（RADICALS-HD），或 bicalutamide 150 mg PO QD ×24 個月（RTOG 9601）', '救援 RT；高風險（如 PSA ≥0.7 ng/mL 且 Gleason ≥8）', 'RADICALS-HD ≥G3 毒性 19%（6 個月組 14%）', ['eauPca', 'radicalsHd', 'rtog9601'],
          'RADICALS-HD：24 個月比 6 個月改善 MFS。RTOG 9601：bicalutamide 2 年改善 OS，但 PSA <0.6 者無 OS 效益、其他死因與心臟／神經毒性增加。bicalutamide 150 mg 在美國仿單未核准（核准劑量為 50 mg 合併 LHRH）。'),
        M('pN1：輔助 ADT ± RT', 'LHRH agonist 或 antagonist（EAU 未明定期間）', '擴大淋巴廓清後 pN1：輔助 ADT，或輔助 ADT＋RT；≤2 顆且 PSA 測不到可觀察', 'ADT 副作用', 'eauPca', 'EAU 2026（Weak），依淋巴結數與 PSA 決定'),
      ]),
      ...G('生化復發（BCR，傳統影像 M0）', [
        M('Enzalutamide ± Leuprolide（EMBARK）', 'Enzalutamide 160 mg PO QD＋leuprolide q12w（或 enzalutamide 單用）；36 週後 PSA <0.2 可暫停，PSA 回升再用', '高風險 BCR：PSA 倍增時間 ≤9 個月', '疲倦、熱潮紅、肌肉骨骼痛、高血壓、跌倒、骨折（仿單）', ['eauPca', 'embark', 'fdaXtandi'],
          'EAU 2026（Strong）。5 年 MFS：合併 87.3%、enzalutamide 單用 80.0%、leuprolide 單用 71.4%；2026 更新 OS 改善。PSA 倍增時間 >12 個月的 M0 不給 ADT（EAU Strong）。'),
      ]),
      ...G('nmCRPC（未轉移去勢抗性）', [
        M('Apalutamide', '240 mg PO QD，持續 ADT', 'nmCRPC，PSA 倍增時間 ≤10 個月', '疲倦、關節痛、皮疹、食慾下降、跌倒、骨折、高血壓、甲狀腺低下（仿單）', ['spartan', 'fdaErleada']),
        M('Enzalutamide', '160 mg PO QD，持續 ADT', 'nmCRPC，PSA 倍增時間 ≤10 個月', '疲倦、熱潮紅、高血壓、跌倒、骨折；癲癇罕見（仿單）', ['prosper', 'fdaXtandi']),
        M('Darolutamide', '600 mg PO BID（隨餐），持續 ADT', 'nmCRPC，PSA 倍增時間 ≤10 個月', '疲倦、肢端痛、皮疹（仿單）；中樞副作用較少', ['aramis', 'fdaNubeqa']),
      ]),
      ...G('mHSPC（轉移性荷爾蒙敏感）', [
        M('ADT＋Abiraterone', 'Abiraterone 1000 mg PO QD（空腹）＋prednisone 5 mg QD', 'M1 初診或復發，可耐受者', '高血壓、低血鉀、水腫、肝指數上升（仿單）', ['eauPca', 'latitude', 'stampede', 'fdaZytiga'], 'EAU 2026（Strong）；不建議 ADT 單一治療（可耐受合併治療者）'),
        M('ADT＋Apalutamide', '240 mg PO QD', 'M1', '疲倦、關節痛、皮疹、跌倒、骨折（仿單）', ['eauPca', 'titan', 'fdaErleada'], 'EAU 2026（Strong）'),
        M('ADT＋Enzalutamide', '160 mg PO QD', 'M1', '疲倦、熱潮紅、高血壓、跌倒（仿單）', ['eauPca', 'arches', 'enzamet', 'fdaXtandi'], 'EAU 2026（Strong）'),
        M('ADT＋Darolutamide', '600 mg PO BID（隨餐）', 'M1', '便秘、皮疹、食慾下降、高血壓（仿單）', ['eauPca', 'aranote', 'fdaNubeqa'], 'EAU 2026：雙藥（ADT＋darolutamide）為 Weak；三藥（加 docetaxel）見下'),
        M('Docetaxel（三藥合併）', '75 mg/m² IV q3w ×6，合併 ADT＋darolutamide（ARASENS）或＋abiraterone（PEACE-1）', 'M1、可耐受化療（高腫瘤量為主）', '嗜中性球低下、發燒性嗜中性球低下、神經病變、水腫、掉髮（仿單）', ['eauPca', 'arasens', 'peace1', 'fdaDocetaxel'], 'EAU 2026（Strong）：docetaxel 只能與 ADT＋abiraterone 或 darolutamide 合用（不再用 ADT＋docetaxel 雙藥）'),
        M('Niraparib／Abiraterone（AMPLITUDE）', '200 mg／1000 mg PO QD（空腹）＋prednisone 5 mg QD', 'M1 且 HRR／BRCA 突變（FDA 核准：BRCA2 突變）', '貧血、高血壓、血小板低下、疲倦（仿單）；G3–4 AE 75%（對照 59%）', ['eauPca', 'amplitude', 'fdaAkeega'], 'EAU 2026（Weak）：M1 病人應檢測 HRR'),
        M('Lu-177-PSMA-617＋ARPI', '7.4 GBq（200 mCi）IV q6w ×6，合併 ARPI', 'PSMA PET 陽性 mHSPC', '淋巴球低下、貧血、疲倦、口乾、噁心（仿單）', 'fdaPluvicto', 'FDA 2026 核准（PSMAddition）；EAU 2026 尚未列入 mHSPC 建議'),
        M('ADT＋攝護腺 RT', '攝護腺 RT（EAU：最高相當於 EQD2 72 Gy）', '初診 M1、CHAARTED 低腫瘤量', '—', ['eauPca', 'stampede'], 'EAU 2026（Strong）；PEACE-1 用 74 Gy/37 fx'),
      ]),
      ...G('mCRPC（轉移性去勢抗性）', [
        M('Docetaxel', '75 mg/m² IV q3w＋prednisone 5 mg BID（最多 10 週期）', '未用過化療；可耐受化療', '嗜中性球低下、疲倦、神經病變、掉髮（仿單）', ['eauPca', 'tax327', 'fdaDocetaxel'], 'EAU 2026（Strong）；用過 ARPI 者優先化療'),
        M('Abiraterone', '1000 mg PO QD（空腹）＋prednisone 5 mg BID', '未用過 ARPI', '高血壓、低血鉀、水腫、肝指數上升（仿單）', ['eauPca', 'fdaZytiga'], 'EAU：避免連續換用 ARPI（Weak）'),
        M('Enzalutamide', '160 mg PO QD', '未用過 ARPI', '疲倦、熱潮紅、高血壓、跌倒（仿單）', ['eauPca', 'fdaXtandi'], '骨轉移、無內臟轉移且無症狀或輕微症狀：可合併 radium-223（PEACE-3，EAU Strong）'),
        M('Olaparib', '300 mg PO BID（單用，或合併 abiraterone＋prednisone）', 'HRR 突變、用過 ARPI 後（單用）；BRCA 突變、第一線（＋abiraterone）', '貧血、噁心、疲倦、食慾下降（仿單）', ['eauPca', 'profound', 'propel', 'fdaLynparza']),
        M('Niraparib／Abiraterone', '200 mg／1000 mg PO QD＋prednisone 10 mg QD', 'BRCA 突變 mCRPC，未用過 ARPI', '貧血、高血壓、血小板低下（仿單）', ['eauPca', 'magnitude', 'fdaAkeega']),
        M('Talazoparib＋Enzalutamide', 'Talazoparib 0.5 mg PO QD＋enzalutamide 160 mg QD', 'HRR 突變（EAU：未檢出 HRR 突變者為 Weak）', '貧血、嗜中性球低下、血小板低下、疲倦（仿單）', ['eauPca', 'talapro2', 'fdaTalzenna']),
        M('Cabazitaxel', '20 mg/m² IV q3w（選擇性 25 mg/m²）＋prednisone 10 mg QD；需預防性用藥', '用過 docetaxel（且 ARPI 12 個月內惡化）', '嗜中性球低下、腹瀉、疲倦、噁心（仿單）；建議 G-CSF', ['eauPca', 'card', 'fdaJevtana'], 'CARD 用 25 mg/m²'),
        M('Lu-177-PSMA-617', '7.4 GBq（200 mCi）IV q6w ×6', 'PSMA PET 高表現、用過 ARPI（＋taxane，或不適合 docetaxel）', '淋巴球低下、貧血、疲倦、口乾、噁心（仿單）', ['eauPca', 'vision', 'fdaPluvicto']),
        M('Radium-223', '55 kBq/kg IV q4w ×6', '有症狀骨轉移、無內臟轉移', '噁心、腹瀉、嘔吐、水腫；血球低下（仿單）', ['eauPca', 'alsympca', 'peace3', 'fdaXofigo'], '合併 enzalutamide 見 PEACE-3；不與 abiraterone 合用（ERA 223）'),
      ]),
      ...G('ADT 藥物（各情境共用）', [
        M('LHRH agonist', 'Leuprolide 7.5 mg q4w／22.5 mg q12w／30 mg q16w／45 mg q24w；Goserelin 3.6 mg SC q28d 或 10.8 mg SC q12w', '各情境的 ADT', '熱潮紅、性功能障礙、骨質流失、疲倦；初期睪固酮上升（flare）（仿單）', ['eauPca', 'fdaEligard', 'fdaZoladex'], 'M1 開始用 agonist 時可短期合併舊一代抗雄性素（如 bicalutamide 50 mg QD）預防 flare（EAU Weak）'),
        M('LHRH antagonist', 'Degarelix 240 mg SC 起始（兩針 120 mg），之後 80 mg q28d；Relugolix 360 mg PO 第一天，之後 120 mg PO QD', '各情境的 ADT；即將發生脊髓壓迫或膀胱出口阻塞時優先（無 flare）', 'Degarelix：注射部位反應；Relugolix：熱潮紅、血糖／三酸甘油酯上升、肌肉骨骼痛（仿單）', ['eauPca', 'fdaFirmagon', 'fdaOrgovyx'], 'EAU 2026（Strong）：即將有臨床併發症時用 antagonist 或睪丸切除'),
      ]),
    ],
    cervix: [
      ...G('局部晚期・CCRT', [
        M('Cisplatin（weekly）', '40 mg/m² 每週 ×5，與 RT 同步', 'CCRT（標準）', '骨髓抑制、噁心嘔吐、腎毒性（仿單）', 'interlace'),
        M('Carboplatin＋Paclitaxel（INTERLACE 誘導）', 'Carboplatin AUC 2＋Paclitaxel 80 mg/m² 每週 ×6，之後接 CCRT', '誘導化療 → CCRT', '≥G3 AE 59%（單純 CCRT 48%）', 'interlace', '5 年 PFS 72% vs 64%'),
        M('Pembrolizumab＋CCRT（KEYNOTE-A18）', '200 mg q3w ×5（與 CCRT 同步），之後 400 mg q6w ×15', 'CCRT 同步＋維持', '免疫相關 AE 39%（安慰劑 17%）；貧血、白血球低下', ['a18', 'fdaKeytruda'], '試驗納入 FIGO 2014 IB2–IIB 淋巴結陽性及 III–IVA；FDA 核准限 III–IVA'),
      ]),
      ...G('持續／復發／轉移', [
        M('Pembrolizumab＋化療 ± Bevacizumab（KEYNOTE-826）', 'Pembrolizumab 200 mg q3w 或 400 mg q6w（最長 24 個月）＋paclitaxel＋鉑類 ± bevacizumab 15 mg/kg q3w', '第一線，PD-L1 CPS ≥1', '免疫相關副作用（肺炎、結腸炎、肝炎、甲狀腺／腎上腺）、疲倦、皮疹（仿單）；bevacizumab：高血壓、出血、瘻管（仿單）', ['fdaKeytruda', 'fdaAvastin']),
        M('Bevacizumab＋化療（GOG-240）', '15 mg/kg IV q3w＋paclitaxel＋cisplatin（或 paclitaxel＋topotecan）', '第一線', '高血壓、出血、瘻管／穿孔、蛋白尿（仿單）', 'fdaAvastin', '曾接受骨盆放療者注意瘻管風險'),
        M('Tisotumab vedotin（innovaTV 301）', '2 mg/kg（最多 200 mg）IV q3w', '化療中或之後惡化（第二線）', '眼部毒性（需眼藥水與眼科追蹤）、周邊神經病變、出血（仿單）', 'fdaTivdak'),
      ]),
    ],
    endometrium: [
      ...G('術後・高風險', [
        M('Cisplatin → Carboplatin＋Paclitaxel（PORTEC-3）', 'RT（48.6 Gy/27 fx）中 cisplatin 50 mg/m² ×2，之後 carboplatin AUC 5＋paclitaxel 175 mg/m² ×4', '高風險術後 CCRT → 輔助化療', '治療中 ≥G3 AE 60%（單純 RT 12%）', 'portec3'),
      ]),
      ...G('原發晚期／復發', [
        M('Dostarlimab＋Carboplatin＋Paclitaxel（RUBY）', 'Dostarlimab 500 mg q3w ×6（合併化療）→ 1000 mg q6w 單用', '原發晚期或復發（不論 MMR）', '免疫相關副作用（肺炎、結腸炎、肝炎、甲狀腺／腎上腺）、疲倦、皮疹（仿單）；化療骨髓抑制', 'fdaJemperli'),
        M('Pembrolizumab＋Carboplatin＋Paclitaxel（NRG-GY018）', '200 mg q3w 或 400 mg q6w（合併化療，之後單用），最長 24 個月', '原發晚期或復發', '免疫相關副作用（肺炎、結腸炎、肝炎、甲狀腺／腎上腺）、疲倦、皮疹（仿單）', 'fdaKeytruda'),
        M('Durvalumab＋Carboplatin＋Paclitaxel（DUO-E）', 'Durvalumab 1120 mg q3w ×6（合併化療）→ 1500 mg q4w 單用', 'dMMR 原發晚期或復發', '免疫相關副作用（肺炎、結腸炎、肝炎、甲狀腺／腎上腺）、疲倦、皮疹（仿單）', 'fdaImfinzi'),
        M('Pembrolizumab＋Lenvatinib（KEYNOTE-775）', 'Pembrolizumab 200 mg q3w 或 400 mg q6w＋lenvatinib 20 mg PO QD', 'pMMR（非 MSI-H），先前全身治療後惡化、不適合根治手術或放療', '高血壓、甲狀腺低下、疲倦、腹瀉；免疫相關副作用（仿單）', 'fdaKeytruda'),
      ]),
    ],
    rectal: [
      ...G('局部晚期・CCRT／TNT', [
        M('Capecitabine', '825 mg/m² BID，放療日服用', 'CCRT（50–50.4 Gy）', '腹瀉、手足症候群', 'rapido', 'Hofheinz 2012：capecitabine 可取代 5-FU'),
        M('5-FU 連續滴注', '225 mg/m²/day，與 RT 同步', 'CCRT', '腹瀉', 'hofheinz'),
        M('短程放療 → CAPOX／FOLFOX4（RAPIDO）', '5×5 Gy 後 CAPOX ×6（capecitabine 1000 mg/m² BID D1–14＋oxaliplatin 130 mg/m² D1，q3w）或 FOLFOX4 ×9', 'TNT（SCRT → 化療 → TME）', '術前 ≥G3 腹瀉 18%', 'rapido'),
        M('mFOLFIRINOX → CCRT（PRODIGE 23）', 'Oxaliplatin 85＋Irinotecan 180＋Leucovorin 400＋5-FU 2400 mg/m²，q14d ×6；之後 50 Gy＋capecitabine 800 mg/m² BID（每週 5 天）', 'TNT（誘導化療 → CCRT → TME）', '誘導期 G3–4 嗜中性球低下 17%、腹瀉 11%', 'prodige23'),
      ]),
      ...G('dMMR／MSI-H 局部晚期', [
        M('Dostarlimab', '500 mg IV q3w ×9（約 6 個月）', 'dMMR／MSI-H 局部晚期：單獨免疫治療（可免放療與手術）', '第二期無 ≥G3 AE；免疫相關副作用（肺炎、結腸炎、肝炎、甲狀腺／腎上腺）、疲倦、皮疹（仿單）', ['cercek', 'fdaJemperli'], 'FDA 已核准（MSI-H/dMMR LARC）；臨床完全反應者觀察'),
      ]),
      ...G('輔助（未做 TNT 時）', [
        M('Capecitabine 或 CAPOX／FOLFOX', 'Capecitabine 1250 mg/m² BID D1–14 q3w，最多 8 週期（X-ACT，第三期結腸癌）', '術前 CCRT＋手術後的輔助化療', '手足症候群、腹瀉（仿單）', 'fdaXeloda', '直腸癌的輔助化療證據多外推自結腸癌'),
      ]),
      ...G('轉移性（重點）', [
        M('FOLFOX／FOLFIRI＋Bevacizumab', 'Bevacizumab 5 mg/kg q2w（或 7.5 mg/kg q3w）', '第一線或第二線', '高血壓、出血、蛋白尿、傷口癒合不良（術前後 28 天停用）（仿單）', 'fdaAvastin'),
        M('FOLFOX／FOLFIRI＋Anti-EGFR', 'Panitumumab 6 mg/kg q2w；或 cetuximab 400 → 250 mg/m² 每週（或 500 mg/m² q2w）', 'RAS 野生型（左側為主）', '痤瘡樣皮疹、低血鎂、甲溝炎（仿單）', ['fdaVectibix', 'fdaErbitux']),
        M('Pembrolizumab（KEYNOTE-177）', '200 mg q3w 或 400 mg q6w，最長 24 個月', 'MSI-H／dMMR 第一線', '免疫相關副作用（肺炎、結腸炎、肝炎、甲狀腺／腎上腺）、疲倦、皮疹（仿單）', 'fdaKeytruda'),
        M('Nivolumab＋Ipilimumab（CheckMate 8HW）', 'Nivolumab 240 mg＋ipilimumab 1 mg/kg q3w ×4 → nivolumab 240 mg q2w 或 480 mg q4w', 'MSI-H／dMMR', '免疫相關副作用（較單用多）、疲倦、腹瀉（仿單）', ['fdaOpdivo', 'fdaYervoy']),
      ]),
    ],
    brain: [],
    esophagus: [],
    pancreas: [],
    liver: [],
    anal: [],
    bladder: [],
    vulva: [],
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
    return /^(建議|soft)/.test(n) ? n : '';
  }

  /** 一個指標只取一種限制：有 optimal 用 optimal，沒有才用一般限制（不帶可接受偏差） */
  function pickLimit(r) {
    const v = /^optimal\s+(.+)$/i.exec(String(r.variation || '').trim());
    if (v) return v[1];
    const lim = String(r.limit || '').trim();
    const inner = /^(.*?)\s*（optimal\s*([^）]+)）\s*$/i.exec(lim);
    if (inner) return inner[2];
    return lim === '—' ? '' : lim;
  }

  /** 複製一個 OAR 的完整限制（不含來源）：「Rectum: V40 <50%; V48 <35% …」 */
  function oarLine(group) {
    const parts = group.rows.map((r) => {
      const tag = noteTag(r.note);
      return [r.metric, pickLimit(r)].filter(Boolean).join(' ') + (tag ? '（' + tag + '）' : '');
    });
    return group.oar + ': ' + parts.join('; ');
  }

  return { SRC, CANCERS, COMMON, QUANTEC, OAR, OAR_AB, TUMOR_AB, CTC, RTOG, TOX, TOX_BY_CANCER, MO, NCCN, NO_TW, DEFAULT, cancerFromDx, fxGroup, sortByFx, FX_GROUPS, solveDose, bed, eqd2, load, groupRows, oarLine };
});
