/*
 * 適應症代碼表（取自科內名單 Excel 的 code 工作表）與候選比對。純函式。
 * 只依 Dx 文字列出候選，供醫師選用；不做治療決定。內容不含 NCCN 指引文字。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RtCodes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const NCCN_INDEX = 'https://www.nccn.org/guidelines/category_1';

  // plan：多種 regimen 時每行寫一種，帶入時讓使用者選
  // site：Dx 要符合的文字（RegExp，空白＝不限癌別）；timing：d 根治 a 術後 n 術前 p 緩和；
  // stage：例如 'T3+ M0 | N1+ M0'（| 表示或）；link：NCCN 頁面，空白＝總目錄
  const DEFAULT_CODES = [
  {
    "code": "anal",
    "name": "肛門癌",
    "site": "\\banal\\b|\\banus\\b",
    "timing": "d",
    "stage": "M0",
    "icd9": "1543",
    "icd10": "C210",
    "indication": "locoregional anal canal cancer is indicated for definitive CCRT to preserve organ and improve LC over RT alone (UKCCCCR=ACT I, EORTC); standard concurrent chemotherapy regimen: 5-FU/MMC or capecitabine/MMC (RTOG 87-04, RTOG 98-11, ACT II); cisplatin is used as the alternative of MMC when metastasis (followed by IO) or considering hemotoxicity (ex. HIV+ w/CD4#<200); IMRT is superior to conventional RT in side-effects (RTOG 05-29)",
    "plan": "IMRT (based on RTOG 05-29): for T2N0, 50.4/42Gy in 28fx to primary tumor/nodal region (mesorectum + presacral + bil external iliac + internal iliac + inguinal)\nIMRT (based on RTOG 05-29): for >=T3N+, 54/50.4/45Gy in 30fx to primary tumor and LN > 3cm/LN <= 3cm/nodal region",
    "link": ""
  },
  {
    "code": "bla",
    "name": "膀胱癌",
    "site": "\\bbladder\\b|urothelial",
    "timing": "d",
    "stage": "T1+ M0",
    "icd9": "1889",
    "icd10": "C679",
    "indication": "Bladder cancer, >=T1, is indicated for definitive CCRT as an alternative to surgery with comparable DFS; concurrent 5-FU + mitomycin C improves locoregional control over RT alone (BC2001)",
    "plan": "64.8/54/45Gy at 1.8Gy/fx to tumor boost/whole bladder/pelvic\n55Gy in 20fx to whole bladder",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1417"
  },
  {
    "code": "bmsrs",
    "name": "腦轉移 SRS",
    "site": "(?:brain|cerebral|cerebellar|intracranial)\\s+(?:met|lesion)|metasta\\w*\\s+(?:to\\s+(?:the\\s+)?)?brain",
    "timing": "",
    "stage": "",
    "icd9": "",
    "icd10": "",
    "indication": "1-3 brain metastases: SRS alone, as adding WBRT increases cognitive deterioration without OS benefit (N0574)",
    "plan": "SRS, without routine WBRT",
    "link": ""
  },
  {
    "code": "bmwb",
    "name": "腦轉移 全腦（避開海馬迴）",
    "site": "(?:brain|cerebral|cerebellar|intracranial)\\s+(?:met|lesion)|metasta\\w*\\s+(?:to\\s+(?:the\\s+)?)?brain",
    "timing": "",
    "stage": "",
    "icd9": "",
    "icd10": "",
    "indication": "Brain metastases requiring WBRT without metastasis near the hippocampus: hippocampal-avoidance WBRT + memantine reduces cognitive failure (NRG CC001)",
    "plan": "30Gy in 10fx to whole brain (hippocampal avoidance) + memantine",
    "link": ""
  },
  {
    "code": "br40",
    "name": "乳癌 40Gy in 15fx",
    "site": "\\bbreast\\b|\\bDCIS\\b",
    "timing": "a",
    "stage": "",
    "icd9": "1749",
    "icd10": "C50919",
    "indication": "Breast cancer is indicated for adjuvant RT post breast-conserving surgery to decrease recurrence by ~1/2 (DCIS, IDC) and breast cancer mortality by ~1/6 (IDC) (DCIS: NSABP B-17, EORTC 10853, UKCCR, SWEDCIS; IDC: NSABP B06, EORTC 10801, EBCTCG meta-analysis); hypofractionation RT is non-inferior to conventional regimen (Canadian regimen; START A and B trial, British regimen); boost is decided by age, grade and margin, not given to every patient (BIG 3-07); 26Gy in 5fx is non-inferior to 40Gy in 15fx (FAST-Forward); simultaneous integrated boost 48Gy in 15fx is non-inferior to sequential boost (IMPORT HIGH; whole breast 36Gy in the trial, 40Gy in our department)",
    "plan": "40Gy in 15fx to whole breast + boost 10Gy in 5fx to tumor bed\n26Gy in 5fx to whole breast\nsimultaneous integrated boost 48/40Gy in 15fx to tumor bed/whole breast",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1419"
  },
  {
    "code": "br50",
    "name": "乳癌 50Gy in 25fx",
    "site": "\\bbreast\\b|\\bDCIS\\b",
    "timing": "a",
    "stage": "",
    "icd9": "1749",
    "icd10": "C50919",
    "indication": "Breast cancer is indicated for adjuvant RT post breast-conserving surgery to decrease recurrence by ~1/2 (DCIS, IDC) and breast cancer mortality by ~1/6 (IDC) (DCIS: NSABP B-17, EORTC 10853, UKCCR, SWEDCIS; IDC: NSABP B06, EORTC 10801, EBCTCG meta-analysis); conventional fractionation is reserved for patients unsuitable for hypofractionation; omission of RT is an option for patients aged >=65 with hormone receptor-positive, low-risk disease (PRIME II); post-mastectomy RT: see brpmrt",
    "plan": "50Gy in 25fx to whole breast + boost 10Gy in 5fx to tumor bed",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1419"
  },
  {
    "code": "brpbi",
    "name": "乳癌 部分乳房",
    "site": "\\bbreast\\b|\\bDCIS\\b",
    "timing": "a",
    "stage": "T1-2",
    "icd9": "1749",
    "icd10": "C50919",
    "indication": "Breast cancer, age >=50, pT <=3cm, low risk, post breast-conserving surgery, is indicated for partial breast RT with non-inferior local relapse and equal or fewer late effects compared with whole breast RT (IMPORT LOW)",
    "plan": "40Gy in 15fx to partial breast",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1419"
  },
  {
    "code": "brpmrt",
    "name": "乳癌 乳房切除術後",
    "site": "\\bbreast\\b|\\bDCIS\\b",
    "timing": "a",
    "stage": "",
    "icd9": "1749",
    "icd10": "C50919",
    "indication": "adjuvant RT post mastectomy is indicated for LN+, large tumor size, close margin and T4d(inflammatory breast cancer) to improve LR and CSS (EBCTCG meta-analysis, Danish 82b, Danish 82c, British Columbia Trial); hypofractionated PMRT 43.5Gy in 15fx is non-inferior to 50Gy in 25fx (Wang); regional nodal irradiation including internal mammary and medial supraclavicular nodes improves DFS (MA.20; EORTC 22922)",
    "plan": "43.5Gy in 15fx to chest wall +/- regional LN (including internal mammary and medial supraclavicular)\n50Gy in 25fx to chest wall +/- regional LN (including internal mammary and medial supraclavicular)",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1419"
  },
  {
    "code": "ccdef",
    "name": "子宮頸癌 根治",
    "site": "\\bcervix\\b|\\bcervical\\s+(?:\\w+\\s+){0,2}(?:ca\\b|cancer|carcinoma|SCC|adenocarcinoma)",
    "timing": "d",
    "stage": "M0",
    "icd9": "1809",
    "icd10": "C539",
    "indication": "Cervical cancer, FIGO stage IB-IIA, is indicated for definitive RT with non-inferior survival and local control to surgery+RT (Landoni); for large tumor size (>4cm) or FIGO stage >=IIB, is indicated for definitive cisplatin-based CCRT to improve OS/LC than RT alone (RTOG 9001); extended-field RT is indicated for PALN+ or common iliac LN+ (RTOG 7920); induction weekly carboplatin + paclitaxel for 6 weeks before CCRT improves PFS and OS (INTERLACE); for FIGO 2014 stage III-IVA high-risk disease, pembrolizumab added to CCRT improves OS (KEYNOTE-A18)",
    "plan": "CCRT 59.4/50.4/45Gy at 1.8Gy/fx to parametrium boost/pelvic/para-aortic region + brachytherapy 30Gy in 6fx",
    "link": ""
  },
  {
    "code": "ccop",
    "name": "子宮頸癌 術後",
    "site": "\\bcervix\\b|\\bcervical\\s+(?:\\w+\\s+){0,2}(?:ca\\b|cancer|carcinoma|SCC|adenocarcinoma)",
    "timing": "a",
    "stage": "",
    "icd9": "1809",
    "icd10": "C539",
    "indication": "Cervical cancer, post-op, with one of the following: LN+, margin+, parametrium+, is indicated for cisplatin-based CCRT as adjuvant treatment to improve survival/LC (GOG 109); if none of the previous but compatible with Sedlis criteria (LVSI/stromal invasion/tumor size), is indicated for adjuvant RT alone to reduce LR (GOG 92)",
    "plan": "EBRT 45 or 50.4Gy at 1.8Gy/fx to pelvic +/- brachytherapy 20Gy in 4fx (if close vaginal margin)",
    "link": ""
  },
  {
    "code": "end",
    "name": "子宮內膜癌 術後",
    "site": "endometri|uterine (?:corpus )?(?:ca\\b|cancer|carcinoma)",
    "timing": "a",
    "stage": "",
    "icd9": "1820",
    "icd10": "C541",
    "indication": "Endometrial carcinoma(malignant epithelial) is indicated for post-op RT: stage I-II is indicated to improve LC for vaginal cuff brachytherapy(>=IA Gr.III or >60yr+LVSI) and consider EBRT for pt >= IB HIR (PORTEC-1, GOG 99, PORTEC-2, GOG 249); consider EBRT+VCB for IB+Gr.III (Swedish intermediate risk trial, Norwegian Radium Hospital) and stage II (PORTEC-2, GOG 249) (HIR per GOG 249: <50yr+3 RF or 50-69yr+2 RF or >70yr+1 RF; risk factors: Gr2-3, LVSI+, DOI>1/2); stage III-IV is indicated for chemotherapy+/-EBRT with survival benefit; VCB is added if cervical stromal invasion (PORTEC-3, GOG 258); high risk histology (serous, clear cell, undiff., carcinosarcoma) is indicated for post-op systemic therapy + RT (EBRT or VCB) to improve LC (EORTC 55874); consider IMRT to improve GI/GU toxicity (TIME-C trial); molecular classification: p53-abnormal tumors have the largest benefit from CCRT (PORTEC-3)",
    "plan": "EBRT 45-50.4Gy at 1.8Gy/fx to pelvic +/- vaginal cuff brachytherapy 30Gy in 6fx; consider EFRT if PALN+, and boost to 65Gy for gross nodes",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1473"
  },
  {
    "code": "endsar",
    "name": "子宮肉瘤 術後",
    "site": "(?:uter\\w+|endometri\\w+).*sarcoma|leiomyosarcoma",
    "timing": "a",
    "stage": "",
    "icd9": "1820",
    "icd10": "C541",
    "indication": "Uterine sarcoma (malignant mesenchymal) is indicated for post-op RT to improve LC",
    "plan": "EBRT 45 or 50.4Gy at 1.8Gy/fx to pelvic +/- vaginal cuff brachytherapy 30Gy in 6fx",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1473"
  },
  {
    "code": "eso",
    "name": "食道癌 術前",
    "site": "esophag|\\besoph|esohag",
    "timing": "n",
    "stage": "T2+ M0 | N1+ M0",
    "icd9": "1509",
    "icd10": "C159",
    "indication": "Esophageal cancer, >=T3 or N1, and T2 with high risk (>3cm, poorly differentiated, LVI+) is indicated for neoadjuvant-intent CCRT to improve LRC and survival (CALGB 9781, FFCD 9901, CROSS); CROSS regimen: 41.4Gy in 23fx with weekly carboplatin/paclitaxel (CROSS); adjuvant nivolumab for patients without pCR after neoadjuvant CCRT and surgery (CheckMate 577); for adenocarcinoma, perioperative FLOT chemotherapy improves OS over CROSS (ESOPEC)",
    "plan": "pre-op CCRT 48/43.2Gy in 24fx to GTV+margin(cranial-caudal 3-4cm; transverse 1cm)/risky nodal region including CTV48+margin(cranial-caudal 1-2cm; transverse 0.5cm)",
    "link": ""
  },
  {
    "code": "esodef",
    "name": "食道癌 根治",
    "site": "esophag|\\besoph|esohag",
    "timing": "d",
    "stage": "M0",
    "icd9": "1509",
    "icd10": "C159",
    "indication": "definitive CCRT is indicated for inoperable esophageal cancer to improve survival than RT alone (RTOG 8501); also as an alternative to surgery with comparable survival (FFCD 9102); higher dose (>60Gy) can be considered for cervical esophageal SCC (Zenda); dose escalation to 61.6Gy for thoracic esophageal cancer showed no benefit in local control (ARTDECO)",
    "plan": "CCRT 50.4/45Gy in 25fx to GTV+margin(cranial-caudal 3-4cm; transverse 1cm)/risky nodal region including CTV50.4+margin(cranial-caudal 1-2cm; transverse 0.5cm), consider boost to 64.8Gy for cervical esophageal cancer",
    "link": ""
  },
  {
    "code": "fl",
    "name": "濾泡性／邊緣區淋巴瘤",
    "site": "follicular lymphoma|marginal zone|\\bMALT\\b|\\bFL\\b",
    "timing": "",
    "stage": "",
    "icd9": "",
    "icd10": "C8290",
    "indication": "low-grade follicular or marginal zone lymphoma: 24Gy in 12fx gives better local control than 4Gy in 2fx (FoRT)",
    "plan": "24Gy in 12fx\n4Gy in 2fx for palliation",
    "link": ""
  },
  {
    "code": "gbm",
    "name": "高惡性度膠質瘤",
    "site": "gliobl|\\bGBM\\b|(?<!low[- ]?grade\\s+(?:\\w+\\s+)?)(?<!grade\\s*(?:2|II)\\s+(?:\\w+\\s+)?)(?:glioma|astrocytoma)",
    "timing": "a",
    "stage": "",
    "icd9": "1919",
    "icd10": "C719",
    "indication": "high grade glioma, post-op RT improves MS than observation; for patients aged >=65, short-course 40Gy in 15fx with concurrent temozolomide improves OS over RT alone (Perry)",
    "plan": "60/46Gy in 30/23fx to tumor or surgical bed (guided by MRI T1/T2W)/tumor or surgical bed+perifocal edema\nfor age >=65: 40Gy in 15fx with concurrent temozolomide",
    "link": ""
  },
  {
    "code": "hcc",
    "name": "肝癌 門靜脈侵犯",
    "site": "hepatocellular|\\bHCC\\b|hepatoma|liver (?:cancer|carcinoma)",
    "timing": "",
    "stage": "",
    "icd9": "",
    "icd10": "C220",
    "indication": "HCC with portal vein invasion (lower level of evidence): TACE + RT improved PFS and OS over sorafenib (Yoon); SBRT + sorafenib (NRG/RTOG 1112)",
    "plan": "TACE combined with RT\nSBRT 27.5-50Gy in 5fx combined with systemic therapy",
    "link": ""
  },
  {
    "code": "hpc",
    "name": "下咽癌 CCRT",
    "site": "hypopharyn|p[iy]riform|post-?cricoid",
    "timing": "d",
    "stage": "T2+ M0 | N1+ M0",
    "icd9": "1489",
    "icd10": "C139",
    "indication": "hypopharyngeal cancer, >=T2 or N1, is indicated for: \n(1) induction CHT followed by adjuvant RT+/-CHT based on response to indCHT (EORTC 24891)\n(2) definitive CCRT to preserve organ with non-inferior result compared with Sg+adj.RT (NCCN, Singapore study)",
    "plan": "CCRT 70/63/56Gy in 35fx to GTV+0.5~1cm margin/PPS+RPN+ipsilat. Ib-V/contralat. II-V+bilat. SCF",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1437"
  },
  {
    "code": "hpcn0",
    "name": "下咽癌 T1-2N0",
    "site": "hypopharyn|p[iy]riform|post-?cricoid",
    "timing": "d",
    "stage": "T1-2 N0 M0",
    "icd9": "1489",
    "icd10": "C139",
    "indication": "hypopharyngeal cancer, T1-2 N0, is indicated for definitive RT alone to preserve organ with good LRC and voice quality (Aaltonen)",
    "plan": "70/63/56Gy in 35fx to GTV+0.5~1cm margin/PPS+RPN+ipsilat. Ib-V/contralat. II-V+bilat. SCF",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1437"
  },
  {
    "code": "lar",
    "name": "喉癌 CCRT",
    "site": "(?<!hypo)laryn|glott",
    "timing": "d",
    "stage": "T2+ M0 | N1+ M0",
    "icd9": "1619",
    "icd10": "C329",
    "indication": "laryngeal cancer, >=T2 or N1, is indicated for:\n(1) definitive CCRT to preserve organ with good LRC (RTOG 91-11)\n(2) induction CHT followed by adjuvant RT+/-CHT based on response to indCHT with less acute toxicity (VALSG, RTOG 91-11)",
    "plan": "70/63/56Gy in 35fx to GTV+0.5~1cm margin/bil Ib-IV/bil V+SCF, if subglottic or soft tissue extension then consider to include VI",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1437"
  },
  {
    "code": "larn0",
    "name": "喉癌 T1-2N0",
    "site": "(?<!hypo)laryn|glott",
    "timing": "d",
    "stage": "T1-2 N0 M0",
    "icd9": "1619",
    "icd10": "C329",
    "indication": "laryngeal cancer, T1-2 N0, is indicated for definitive RT alone to preserve organ with good LRC and voice quality (Aaltonen)",
    "plan": "66Gy in 33fx to laryngeal box",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1437"
  },
  {
    "code": "lgg",
    "name": "低惡性度膠質瘤",
    "site": "low[- ]?grade\\s+(?:\\w+\\s+)?(?:glioma|astrocytoma|oligodendroglioma)|grade\\s*(?:2|II)\\s+(?:\\w+\\s+)?(?:glioma|astrocytoma|oligodendroglioma)|\\bLGG\\b",
    "timing": "a",
    "stage": "",
    "icd9": "1919",
    "icd10": "C719",
    "indication": "High-risk low-grade glioma: RT followed by PCV improves OS (RTOG 9802)",
    "plan": "54Gy in 30fx, followed by PCV for 6 cycles",
    "link": ""
  },
  {
    "code": "mm",
    "name": "多發性骨髓瘤／漿細胞瘤",
    "site": "myeloma|plasmacytoma",
    "timing": "",
    "stage": "",
    "icd9": "",
    "icd10": "C9000",
    "indication": "multiple myeloma: palliative RT for symptom/local control; solitary plasmacytoma: definitive RT for local control (ILROG guideline)",
    "plan": "multiple myeloma: low dose RT to involved site, 20-36Gy@1.5-2Gy/fx\nsolitary plasmacytoma: about 40-50Gy (exact dose per ILROG guideline, 待核對)",
    "link": ""
  },
  {
    "code": "mscc",
    "name": "脊髓壓迫",
    "site": "cord compression|\\bMSCC\\b|cauda equina",
    "timing": "p",
    "stage": "",
    "icd9": "",
    "icd10": "",
    "indication": "metastatic spinal cord compression: single 8Gy is broadly comparable to 20Gy in 5fx for ambulatory status (SCORAD III)",
    "plan": "8Gy in 1fx\n20Gy in 5fx",
    "link": ""
  },
  {
    "code": "npc",
    "name": "鼻咽癌",
    "site": "nasopharyn|\\bNPC\\b",
    "timing": "d",
    "stage": "M0",
    "icd9": "1479",
    "icd10": "C119",
    "indication": "NPC is indicated for definitive RT; if >=T2 or N1, then definitive CCRT is indicated for survival benefit (Int 0099; SQMP01); induction chemotherapy followed by CCRT can also be considered (Sun); induction gemcitabine + cisplatin for 3 cycles followed by CCRT improves RFS and OS (Zhang)",
    "plan": "70/63/56Gy in 35fx to GTV+0.5~1cm margin/bil. RPN+II-III+Va+NP+PPF+At least 5 mm from choana and Maxillary sinuses+ foramina ovale, rotundum, lacerum+Sphenoid sinus+Clivus/bil Ib+IV+Vb; plus 1-2 level below involved LN(+) level; include Ib in 63Gy for any of the following: Ib+, ENE or bulky level II LN(>2cm), ipsilateral >4 nodes, structure drain to Ib as first echelon site",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1437"
  },
  {
    "code": "npcm1",
    "name": "鼻咽癌 M1",
    "site": "nasopharyn|\\bNPC\\b",
    "timing": "d",
    "stage": "M1",
    "icd9": "1479",
    "icd10": "C119",
    "indication": "metastatic NPC is indicated for induction chemotherapy followed by CCRT to improve LRC and survival (You)",
    "plan": "induction platinum-based chemotherapy followed by CCRT 70/63/56Gy in 35fx to GTV+0.5~1cm margin/RPN+bil Ib-V/bil SCF",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1437"
  },
  {
    "code": "nsclcdef",
    "name": "NSCLC 局部晚期",
    "site": "(?<!M1\\()\\blung\\b(?!\\s+(?:meta|mets?\\b|nodul))|\\bNSCLC\\b",
    "timing": "d",
    "stage": "T3+ M0 | N1+ M0",
    "icd9": "1629",
    "icd10": "C3490",
    "indication": "definitive CCRT for inoperable locally-advanced NSCLC is indicated to improve survival based on RTOG 9410 and meta-analysis; sequential CRT is the alternative if CCRT intolerable for survival benefit over RT alone (RTOG 8433, RTOG 8808); consolidation durvalumab after CCRT improves OS (PACIFIC)",
    "plan": "60-66Gy@1.8-2Gy/fx to gross tumor and involved LN regions; with concurrent or sequential chemotherapy",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1450"
  },
  {
    "code": "nsclcop",
    "name": "NSCLC 術後",
    "site": "(?<!M1\\()\\blung\\b(?!\\s+(?:meta|mets?\\b|nodul))|\\bNSCLC\\b",
    "timing": "a",
    "stage": "",
    "icd9": "1629",
    "icd10": "C3490",
    "indication": "PORT is not routine for completely resected pN2 NSCLC, as it did not improve DFS (Lung ART); PORT is decided individually for (1) positive margin (National Cancer Database) (2) ENE+; chemotherapy is indicated as: (1) LN+ (LACE meta-analysis) (2) >4cm (CALGB 9633), to improve survival; chemotherapy and radiotherapy can be sequential or concurrent",
    "plan": "for pN2: 50.4Gy in 28fx to involved nodal region\nfor ENE/margin+: 54-60Gy@1.8Gy/fx",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1450"
  },
  {
    "code": "nsclcsbrt",
    "name": "NSCLC 早期 SBRT",
    "site": "(?<!M1\\()\\blung\\b(?!\\s+(?:meta|mets?\\b|nodul))|\\bNSCLC\\b",
    "timing": "d",
    "stage": "T1-2 N0 M0",
    "icd9": "1629",
    "icd10": "C3490",
    "indication": "SBRT for inoperable early-staged NSCLC is indicated based on ROSEL/STARS analysis for comparable survival to lobectomy; also for operable patients who decline surgery (revised STARS)",
    "plan": "SBRT to gross tumor: 25-34Gy in 1fx (peripheral)\nSBRT to gross tumor: 45-60Gy in 3fx (peripheral)\nSBRT to gross tumor: 48-50Gy in 4fx\nSBRT to gross tumor: 50-55Gy in 5fx\nSBRT to gross tumor: 60-70Gy in 8-10fx",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1450"
  },
  {
    "code": "lungsrs",
    "name": "肺癌 腦轉移 SRS",
    "site": "(?:(?<!M1\\()\\blung\\b(?!\\s+(?:meta|mets?\\b|nodul))|\\bN?SCLC\\b|(?<!non[- ])(?<!non)small cell)(?=[\\s\\S]*?\\b(?:brain|cerebral|cerebellar|intracranial)\\b)|\\b(?:brain|cerebral|cerebellar|intracranial)\\b(?=[\\s\\S]*?(?:(?<!M1\\()\\blung\\b(?!\\s+(?:meta|mets?\\b|nodul))|\\bN?SCLC\\b|(?<!non[- ])(?<!non)small cell))",
    "timing": "",
    "stage": "M1",
    "icd9": "1629",
    "icd10": "C3490",
    "indication": "Lung cancer (NSCLC or SCLC) with limited brain metastases and ECOG 0-2: SRS alone is preferred, as adding WBRT increases cognitive deterioration without OS benefit (N0574); SRS alone for 5-10 metastases is non-inferior to 2-4 metastases in OS (JLGK0901); lesions >2cm: fractionated SRS improves local control and reduces radionecrosis over single fraction (Minniti); after resection, SRS to the cavity reduces local recurrence over observation (Mahajan) with less cognitive decline than WBRT (N107C); SCLC brain metastases: SRS had similar neurocognitive failure and longer OS than HA-WBRT + memantine (NRG CC009); asymptomatic brain metastases eligible for CNS-active systemic therapy (e.g. EGFR/ALK TKI): deferral of SRS may be considered after multidisciplinary discussion (ASTRO guideline)",
    "plan": "20-24Gy in 1fx to brain metastasis <2cm\n18Gy in 1fx to brain metastasis 2-3cm\n27Gy in 3fx to brain metastasis 2-4cm\n30Gy in 5fx to brain metastasis 2-4cm\n12-20Gy in 1fx to resection cavity (by cavity volume, N107C)",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1450"
  },
  {
    "code": "oc",
    "name": "頭頸癌 術後",
    "site": "\\boral (?:cavity|tongue)|\\btongue(?! base)|\\bbucca|gingiv|\\bFOM\\b|mouth floor|floor of mouth|hard palate|retromolar|\\blip\\b|oro-?pharyn|oral pharyn|tonsil|tongue base|base of tongue|soft palate|hypopharyn|p[iy]riform|post-?cricoid|(?<!hypo)laryn|glott",
    "timing": "a",
    "stage": "",
    "icd9": "",
    "icd10": "",
    "indication": "H&N SCC s/p operation with adverse pathological risk factors, is indicated for post-op RT to improve LRC (Ang), post-op CCRT for ECE or positive margin to improve LRC and survival (EORTC 22931; RTOG 95-01); concurrent cisplatin can be 100 mg/m² every 3 weeks or 40 mg/m² weekly (JCOG1008)",
    "plan": "66/60/54Gy in 33fx to surgical bed+0.5~1cm margin/ipsilat. Ib-III/ipsilat. IV+V+SCF+contralat. Ib-III; contralat. Ib-III only if ≧ T3 , N+ , or oral tongue/FOM lesion",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1437"
  },
  {
    "code": "ocdef",
    "name": "口腔癌 根治",
    "site": "\\boral (?:cavity|tongue)|\\btongue(?! base)|\\bbucca|gingiv|\\bFOM\\b|mouth floor|floor of mouth|hard palate|retromolar|\\blip\\b",
    "timing": "d",
    "stage": "M0",
    "icd9": "",
    "icd10": "",
    "indication": "head and neck cancer, inoperable,  is indicated for definitive CCRT",
    "plan": "70/63/56Gy in 35fx to GTV+0.5~1cm margin/ipsilat. Ib-III/contralat. II-III of LN(-) side; contralat. II-III only if ≧ T3 , N+ , or oral tongue/FOM lesion; include level Ib-IV in 63Gy for LN(+) side",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1437"
  },
  {
    "code": "oligo",
    "name": "寡轉移 SABR",
    "site": "oligo",
    "timing": "",
    "stage": "",
    "icd9": "",
    "icd10": "",
    "indication": "controlled primary with 1-5 metastases: SABR to all metastatic sites improves OS (SABR-COMET)",
    "plan": "SABR to all metastatic sites",
    "link": ""
  },
  {
    "code": "opc",
    "name": "口咽癌 CCRT",
    "site": "oro-?pharyn|oral pharyn|tonsil|tongue base|base of tongue|soft palate",
    "timing": "d",
    "stage": "T3+ M0 | N1+ M0",
    "icd9": "1469",
    "icd10": "C109",
    "indication": "Oropharyngeal cancer, >=T3 or N+, is indicated for definitive CCRT to improve OS (GORTEC 94-01; Intergroup)",
    "plan": "CCRT 70/63/56Gy in 35fx to GTV+0.5~1cm margin/PPS+RPN+ipsilat. Ib-V/contralat. II-V +bilat. SCF",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1437"
  },
  {
    "code": "opcn0",
    "name": "口咽癌 T1-2N0",
    "site": "oro-?pharyn|oral pharyn|tonsil|tongue base|base of tongue|soft palate",
    "timing": "d",
    "stage": "T1-2 N0 M0",
    "icd9": "1469",
    "icd10": "C109",
    "indication": "Oropharyngeal cancer, T1-2 N0, is indicated for definitive RT alone to preserve organ with good LRC",
    "plan": "70/63/56Gy in 35fx to GTV+0.5~1cm margin/PPS+RPN+ipsilat. Ib-V/contralat. II-V+bilat. SCF, if T1N0 tonsil then consider to exclude level IV, V and SCF",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1437"
  },
  {
    "code": "pal30",
    "name": "緩和 30Gy in 10fx",
    "site": "",
    "timing": "p",
    "stage": "",
    "icd9": "",
    "icd10": "",
    "indication": "symptom/local control",
    "plan": "30Gy in 10fx",
    "link": ""
  },
  {
    "code": "pal35",
    "name": "緩和 35Gy in 14fx",
    "site": "",
    "timing": "p",
    "stage": "",
    "icd9": "",
    "icd10": "",
    "indication": "symptom/local control",
    "plan": "35Gy in 14fx",
    "link": ""
  },
  {
    "code": "pal8",
    "name": "緩和 8Gy in 1fx",
    "site": "",
    "timing": "p",
    "stage": "",
    "icd9": "",
    "icd10": "",
    "indication": "painful bone metastasis: single 8Gy gives pain response similar to multiple fractions, with more re-irradiation (Dutch Bone Metastasis Study)",
    "plan": "8Gy in 1fx",
    "link": ""
  },
  {
    "code": "panc",
    "name": "胰臟癌 局部晚期",
    "site": "pancrea",
    "timing": "",
    "stage": "M0",
    "icd9": "",
    "icd10": "C259",
    "indication": "Locally advanced pancreatic cancer stable after induction chemotherapy (lower level of evidence): CCRT for local control; patients should be informed that it does not prolong survival (LAP07)",
    "plan": "CCRT 54Gy + capecitabine",
    "link": ""
  },
  {
    "code": "prodef",
    "name": "攝護腺癌 根治",
    "site": "prostat",
    "timing": "d",
    "stage": "N0 M0",
    "icd9": "185",
    "icd10": "C61",
    "indication": "localized prostate cancer is indicated for definitive RT with ADT for lower progression and metastasis rate than AS, though no survival benefit (ProtecT trial) and improved OS and PCSS than ADT alone in high risk pts (SPCG-7 trial; MRC trial); RT+ short-term ADT (4-6mo) suggested in intermediate-risk for better OS than RT alone (RTOG 9408; RTOG 8610; TTROG 9601); RT+ long-term ADT (1.5-3yr) in high-risk for better OS than short-term ADT(RTOG 8531 and 9202 EORTC 22863 and 22961); the bPFS benefit of dose escalation (>74Gy) with short/long-term ADT is demonstrated in MRC RT01 and EORTC 22991/DART01; whole pelvic RT have bPFS, DFS, and pelvic recurrence benefit for pts with LN risk >= 20% per Roach formula (POP-RT, RTOG 9413); moderate hypofractionation 60Gy in 20fx is non-inferior to 74Gy (CHHiP); SBRT 36.25Gy in 5fx is an option for low and favorable intermediate risk (PACE-B)",
    "plan": "75.6Gy in 42fx to prostate + SV\n60Gy in 20fx to prostate + SV\nSBRT 36.25Gy in 5fx to prostate (low and favorable intermediate risk)",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1459"
  },
  {
    "code": "prohr",
    "name": "攝護腺癌 高風險（含骨盆）",
    "site": "prostat",
    "timing": "d",
    "stage": "N0 M0",
    "icd9": "185",
    "icd10": "C61",
    "indication": "high-risk prostate cancer with LN risk >=20% is indicated for whole pelvic RT with ADT to improve biochemical failure-free survival, DFS and DMFS, without OS difference (POP-RT); hypofractionated 68/45Gy in 25fx to prostate/pelvic LN is non-inferior to conventional 76/46Gy in 38/23fx (PCS5)",
    "plan": "68/45Gy in 25fx to prostate/pelvic LN, with ADT >=2 years\n75.6/45Gy in 42/25fx to P+SV/pelvic LN, with long-term ADT",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1459"
  },
  {
    "code": "prom1",
    "name": "攝護腺癌 低負荷 M1",
    "site": "prostat",
    "timing": "p",
    "stage": "M1",
    "icd9": "185",
    "icd10": "C61",
    "indication": "newly diagnosed, low metastatic burden M1 prostate cancer: prostate RT combined with systemic therapy improves OS (STAMPEDE arm H)",
    "plan": "36Gy in 6fx to prostate, combined with systemic therapy\n55Gy in 20fx to prostate, combined with systemic therapy",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1459"
  },
  {
    "code": "pron1",
    "name": "攝護腺癌 N1",
    "site": "prostat",
    "timing": "d",
    "stage": "N1 M0",
    "icd9": "185",
    "icd10": "C61",
    "indication": "cN1M0 prostate cancer: RT with long-term ADT improved failure-free survival in a non-randomized analysis (STAMPEDE N+)",
    "plan": "75.6/59.4/45Gy in 42/33/25fx to P+SV/gross LNs/pelvic LN, with long-term ADT",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1459"
  },
  {
    "code": "proop",
    "name": "攝護腺癌 術後",
    "site": "prostat",
    "timing": "a",
    "stage": "",
    "icd9": "185",
    "icd10": "C61",
    "indication": "Prostate cancer post op: early salvage RT at PSA rise (detectable PSA with twice confirmation) is preferred over immediate adjuvant RT, with similar bPFS and fewer urethral strictures (RADICALS-RT); post-op RT improves survival (SWOG 8794, EORTC 22911, ARO 96-02); adding short-term ADT and pelvic LN RT to salvage RT improves freedom from progression (SPPORT); the bPFS benefit of dose escalation (>74Gy) is demonstrated in MDACC data and RTOG 0126",
    "plan": "64-72Gy@1.8-2Gy/fx to surgical bed, with cranial border 2-4cm above pubic symphysis, caudal border 5mm below VUA, anterior 1-2cm ant in bladder, posterior to mesorectal fascia; +/- pelvic LN RT 45Gy@1.8Gy/fx (then surgical bed to 64.8-70.2Gy) and short-term ADT for 4-6 months (SPPORT)",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1459"
  },
  {
    "code": "rec",
    "name": "直腸癌 術前 CCRT",
    "site": "\\brect(?:al|um)\\b|\\brecto",
    "timing": "n",
    "stage": "T3+ M0 | N1+ M0",
    "icd9": "1541",
    "icd10": "C20",
    "indication": "locally advanced rectal adenocarcinoma, >=cT3orN1, is indicated for pre-op CCRT for better LC, sphincter preservation rate, and reduce Gr.III-IV acute/late toxicity over post-op CCRT (German rectal cancer study group); concurrent chemotherapy benefit is proved by FFCD 9203 and EORTC 22921; standard concurrent chemotherapy regimen is infusion 5-FU or capecitabine, and oxaliplatin is related to more severe Gr.III-IV GI toxicity (NSABP-04); total neoadjuvant therapy (TNT) improves DFS or disease-related treatment failure (RAPIDO; PRODIGE 23); watch-and-wait after clinical complete response achieves organ preservation in about half of patients (OPRA)",
    "plan": "CCRT 50.4/45Gy in 28/25fx to gross rectal tumor with 2-5cm margin + mesorectum + LAP/pelvic LN area(presacral+bil int iliac; include external iliac if T4)",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1461"
  },
  {
    "code": "recop",
    "name": "直腸癌 術後",
    "site": "\\brect(?:al|um)\\b|\\brecto",
    "timing": "a",
    "stage": "T3+ | N1+",
    "icd9": "1541",
    "icd10": "C20",
    "indication": "locally advanced rectal cancer post-TAR, >=pT3 or N+, is indicated for post-op CCRT to improve LC and OS (GITSG 7175, NSABP R-01, NCCTG 79-47-51); for T1N0, adjuvant CCRT in high risk after local excision is an alternative option than TAR, where high risk is defined as: size>3cm, margin<3mm, DOI>sm3, >1/3 circumferential involvement, LVSI+, or Gr.III (RTOG 8902, CALGB 8984)",
    "plan": "CCRT 45-50.4Gy in 25-28fx to pelvic LN area(include external iliac if T4)+5.4-9Gy boost to mesorectum and anastomosis+sup/inf 2cm margin",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1461"
  },
  {
    "code": "recsh",
    "name": "直腸癌 術前短療程",
    "site": "\\brect(?:al|um)\\b|\\brecto",
    "timing": "n",
    "stage": "T3+ M0 | N1+ M0",
    "icd9": "1541",
    "icd10": "C20",
    "indication": "locally advanced rectal adenocarcinoma, >=cT3orN1, without risk factors for recurrence (mrCRM<2mm, <=5cm from anal verge, cT4, cN2, mrEMVI) is indicated for pre-op short-course RT alone to improve LC and reduce side-effects (SWEDISH, Dutch TME, Polish, TROG 01.04, MRC CR-07); surgery timing is either within one week or delay to 4-8wks (Stockholm III); tumors with above risk factors can still be considered short-course RT followed by chemotherapy (FOLFOX or CAPOX) before surgery (RAPIDO, ASTRO guideline)",
    "plan": "25Gy in 5fx to gross rectal tumor + LAP(mesorectum) + pelvic LN area",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1461"
  },
  {
    "code": "sal",
    "name": "唾液腺腫瘤 術後",
    "site": "parotid|salivary|submandibular gland|sublingual gland",
    "timing": "a",
    "stage": "",
    "icd9": "1429",
    "icd10": "C089",
    "indication": "Salivary gland tumor, post-op with adverse features is indicated for adjuvant RT to improve LC and survival; adverse features: >=T3 or N1, int./high grade, close margin, PNI, LVSI, or bony invasion (MSKCC data; Dutch NWHHT)",
    "plan": "66/60/54Gy in 33fx to surgical bed+0.5~1cm margin/Ib + II-IV +V/SCF, consider ipsil for oral cavity or salivary gland, level V in 60Gy if N+",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1437"
  },
  {
    "code": "sar",
    "name": "軟組織肉瘤 術後",
    "site": "sarcoma|liposarcoma",
    "timing": "a",
    "stage": "",
    "icd9": "1719",
    "icd10": "C499",
    "indication": "soft tissue sarcoma, post op, with close margin or high grade, is indicated for post-op RT to improve LC",
    "plan": "50Gy@2Gy/fx to tumor bed and scar-drainage site plus 4-5cm/1.5-2cm longitudinal/radial margins; consider boost 10/16/20-26Gy to surgical bed for negative margin/positive margin/gross tumor",
    "link": ""
  },
  {
    "code": "sclc",
    "name": "小細胞肺癌 局限期",
    "site": "(?<!non[- ])(?<!non)small cell|\\bSCLC\\b",
    "timing": "d",
    "stage": "M0",
    "icd9": "1629",
    "icd10": "C3490",
    "indication": "Limited stage small cell lung cancer, is indicated for CHT+RT, to reduce intrathoracic failures and improve survival; 70Gy once daily did not improve OS over 45Gy BID (CALGB 30610); consolidation durvalumab after CCRT improves OS and PFS (ADRIATIC); high-dose 54Gy in 30fx BID (simultaneous integrated boost, PTV 45Gy) improves OS over 45Gy in 30fx BID (Yu)",
    "plan": "45Gy in 30fx BID (preferred) to gross tumor and nodal region+margin\n60-70Gy in 33-35fx to gross tumor and nodal region+margin",
    "link": ""
  },
  {
    "code": "sclces",
    "name": "小細胞肺癌 廣泛期胸腔",
    "site": "(?<!non[- ])(?<!non)small cell|\\bSCLC\\b",
    "timing": "",
    "stage": "M1",
    "icd9": "1629",
    "icd10": "C3490",
    "indication": "Extensive-stage small cell lung cancer responding to chemotherapy: thoracic RT improves 2-year OS and reduces progression (CREST)",
    "plan": "30Gy in 10fx to thorax",
    "link": ""
  },
  {
    "code": "sclcpci",
    "name": "小細胞肺癌 PCI",
    "site": "(?<!non[- ])(?<!non)small cell|\\bSCLC\\b",
    "timing": "",
    "stage": "",
    "icd9": "1629",
    "icd10": "C3490",
    "indication": "Limited-stage small cell lung cancer s/p CCRT with PR, is indicated for prophylactic cranial irradiation to reduce brain mets incidence; for extensive stage, PCI or regular brain MRI surveillance, as PCI did not improve OS with MRI surveillance (Takahashi)",
    "plan": "25Gy in 10fx to whole brain",
    "link": ""
  },
  {
    "code": "sem",
    "name": "精原細胞瘤 第一期",
    "site": "seminoma",
    "timing": "a",
    "stage": "N0 M0",
    "icd9": "",
    "icd10": "C6290",
    "indication": "stage I seminoma when RT is chosen: 20Gy is non-inferior to 30Gy with less lethargy (TE18)",
    "plan": "20Gy in 10fx to para-aortic",
    "link": ""
  },
  {
    "code": "spsbrt",
    "name": "脊椎轉移 SBRT",
    "site": "spin(?:e|al)|vertebra",
    "timing": "p",
    "stage": "",
    "icd9": "",
    "icd10": "",
    "indication": "painful spinal metastasis without cord compression: SBRT 24Gy in 2fx improves complete pain response over 20Gy in 5fx (SC.24)",
    "plan": "SBRT 24Gy in 2fx",
    "link": ""
  },
  {
    "code": "vul",
    "name": "外陰癌",
    "site": "vulva",
    "timing": "",
    "stage": "",
    "icd9": "",
    "icd10": "C519",
    "indication": "Unresectable locally advanced vulvar cancer: definitive CCRT (GOG 205); LN+ after surgery: adjuvant inguinal and pelvic RT (GOG 37)",
    "plan": "57.6Gy in 32fx + weekly cisplatin 40 mg/m²\npost-op LN+: inguinal and pelvic RT",
    "link": ""
  }
];

  const SURGERY = /\b(?:mastectomy|PM|TM|MRM|BCS|lumpectomy|prostatectomy|RARP|LRP|hysterectomy|ATH|lobectomy|segmentectomy|wedge|(?<!un)resection|resected|LAR|APR|TAR|TME|excision|craniotomy|TORS|esophagectomy|glossectomy|laryngectomy|cystectomy|parotidectomy|post-?op\w*)\b/i;

  /** 讀出 TNM；p=病理分期、c=臨床分期（沒寫前綴視為臨床） */
  function parseStage(dx) {
    const text = String(dx || '').split(/^\s*(?:PHx|Past (?:medical )?history)\b/im)[0]; // 過去病史的分期不算
    const out = { c: null, p: null, op: SURGERY.test(text) };
    const re = /(?<![A-Za-z])(y?r?)([cp]?)T(is|[0-4xX])([a-d](?![a-z]))?(?:\s*\([^)]*\))?[^A-Za-z(]{0,12}(?:m\d?\s*)?(?:\([^)]*\)\s*)?N([0-3xX])([a-c](?![a-z])|mi)?(?:\s*\([^)]*\))?[\s,+-]*(?:M([01xXb]))?/g;
    for (const m of text.matchAll(re)) {
      const num = (v) => (/^\d$/.test(v || '') ? Number(v) : v === 'is' ? 0 : null);
      const s = { text: m[0].replace(/\([^)]*\)/g, '').replace(/[\s,]+/g, '').replace(/\+$/, ''), t: num(m[3]), n: num(m[5]), m: num(m[7]) };
      const key = m[2] === 'p' ? 'p' : 'c';
      if (key === 'p' || !out.c) out[key] = s; // 臨床取第一個（治療前），病理取最後一個
    }
    if (out.p) out.op = true;
    return out;
  }

  // 2026-12 更新前的預設代碼指紋：設定升級時，沒改過的舊代碼換成新版，改過的保留
  const LEGACY_V9 = {"anal":"ccmfb8","bla":"1v36jxg","br40":"1cc4ovj","br50":"x35ge0","ccdef":"19to43u","ccop":"7pe4qr","end":"d63gl8","endsar":"17m7cz1","eso":"o9jnj4","esodef":"109gsm2","gbm":"xx01xq","hpc":"iuykm5","hpcn0":"16nr75s","lar":"1bdkbop","larn0":"1rp1z8q","mm":"1tp0vqq","npc":"oiklk9","npcm1":"wm60va","nsclcdef":"zxvq6i","nsclcop":"bxn8vl","nsclcsbrt":"1t0g5y1","oc":"xhphld","ocdef":"1hh29lf","opc":"1pwdlea","opcn0":"ghshl3","pal30":"18x5uwv","pal35":"b76733","prodef":"147w533","proop":"ge83n0","rec":"1vqd2g3","recop":"23wfsl","recsh":"89b1xh","sal":"1bz3r7f","sar":"gsczdl","sclc":"baqb0s","sclcpci":"i9ogrz"};
  // 0.8.3（引用含作者、期刊、年份）的預設代碼指紋
  const LEGACY_V10 = {"anal":"1jzjdnk","bla":"ezamn3","bmsrs":"d44iwg","bmwb":"4wvroe","br40":"1bgu5vi","br50":"1m6v3ke","brpbi":"1rlud04","brpmrt":"uhh6hx","ccdef":"1jk6594","ccop":"19tt8jh","end":"1l0vx6e","endsar":"1nnd4re","eso":"1om3kpm","esodef":"1hnehoi","fl":"1ty9bka","gbm":"1fwh5c2","hcc":"1yttbio","hpc":"1kql20l","hpcn0":"h0u1ek","lar":"1t1bot","larn0":"1rp1z8q","lgg":"13us7yl","mm":"557sig","mscc":"y3k4jg","npc":"hn2srp","npcm1":"u0u21e","nsclcdef":"qriyg5","nsclcop":"ppfaoz","nsclcsbrt":"1jtl6rb","oc":"1iyzv13","ocdef":"jjqbb4","oligo":"1jhdw9p","opc":"so82bo","opcn0":"1rp9rj","pal30":"v3oai8","pal35":"hg6o05","pal8":"1evcl8r","panc":"1j0a82l","prodef":"1xtcmfp","prohr":"1y5quvl","prom1":"g7aj15","pron1":"18i9xj2","proop":"khvwxp","rec":"l08hae","recop":"23wfsl","recsh":"89b1xh","sal":"aitiwn","sar":"gsczdl","sclc":"nbsvpz","sclces":"5jlzpm","sclcpci":"96e17d","sem":"1wxq0rj","spsbrt":"7pgloe","vul":"1h05vny"};
  // 0.8.4（多種 regimen 寫在同一行）的預設代碼指紋
  const LEGACY_V11 = {"anal":"1jzjdnk","bla":"1256cvk","bmsrs":"1uzhwbo","bmwb":"1ksicfk","br40":"1v6ecx9","br50":"15cjdla","brpbi":"3u8udp","brpmrt":"1hm5el7","ccdef":"16lskg2","ccop":"19tt8jh","end":"npcxy3","endsar":"1nnd4re","eso":"1qnr97","esodef":"14xhoq1","fl":"qcigq1","gbm":"ysoee4","hcc":"1jo6cd7","hpc":"xhht6d","hpcn0":"kcmhpf","lar":"1t1bot","larn0":"1wav6rd","lgg":"4aodni","mm":"1gr9yik","mscc":"p2524j","npc":"1w7bgds","npcm1":"1hnds8w","nsclcdef":"xqqwd1","nsclcop":"1va5kwi","nsclcsbrt":"l7rkmv","oc":"lrm09","ocdef":"jjqbb4","oligo":"n2bxkm","opc":"oj0ssu","opcn0":"1rp9rj","pal30":"v3oai8","pal35":"hg6o05","pal8":"1gmwmfp","panc":"1kpczbd","prodef":"10j2rqr","prohr":"rvou89","prom1":"rmchke","pron1":"17b755r","proop":"zv09me","rec":"189lo01","recop":"23wfsl","recsh":"1qrt5r7","sal":"4e260y","sar":"gsczdl","sclc":"ozig34","sclces":"sf5ztn","sclcpci":"18h4cw1","sem":"24dt49","spsbrt":"19hr7jj","vul":"warm6u"};
  // 0.8.5–0.8.8（CONFIG_VERSION 12–15）的預設代碼指紋
  const LEGACY_V15 = {"anal":"4mx69n","bla":"t6aqrj","bmsrs":"1uzhwbo","bmwb":"1ksicfk","br40":"1v7fbm7","br50":"15cjdla","brpbi":"3u8udp","brpmrt":"1pfkl3","ccdef":"16lskg2","ccop":"19tt8jh","end":"npcxy3","endsar":"1nnd4re","eso":"1qnr97","esodef":"14xhoq1","fl":"k1fbua","gbm":"1m6plof","hcc":"1y39c6r","hpc":"xhht6d","hpcn0":"kcmhpf","lar":"1t1bot","larn0":"1wav6rd","lgg":"4aodni","mm":"m814q5","mscc":"1gu9tk8","npc":"1w14e6q","npcm1":"1hnds8w","nsclcdef":"xqqwd1","nsclcop":"xcv8fl","nsclcsbrt":"f4xyoy","oc":"lrm09","ocdef":"jjqbb4","oligo":"n2bxkm","opc":"oj0ssu","opcn0":"1rp9rj","pal30":"v3oai8","pal35":"hg6o05","pal8":"1gmwmfp","panc":"1kpczbd","prodef":"14l5z9y","prohr":"rvou89","prom1":"1553e5h","pron1":"17b755r","proop":"zv09me","rec":"189lo01","recop":"23wfsl","recsh":"1qrt5r7","sal":"4e260y","sar":"gsczdl","sclc":"jzu0av","sclces":"sf5ztn","sclcpci":"18h4cw1","sem":"24dt49","spsbrt":"19hr7jj","vul":"1qz5pod"};
  // 0.8.9（CONFIG_VERSION 16）的預設代碼指紋
  const LEGACY_V16 = {"anal":"4mx69n","bla":"t6aqrj","bmsrs":"1uzhwbo","bmwb":"1ksicfk","br40":"1v7fbm7","br50":"15cjdla","brpbi":"3u8udp","brpmrt":"1pfkl3","ccdef":"16lskg2","ccop":"19tt8jh","end":"npcxy3","endsar":"1nnd4re","eso":"1qnr97","esodef":"14xhoq1","fl":"k1fbua","gbm":"1m6plof","hcc":"1y39c6r","hpc":"xhht6d","hpcn0":"kcmhpf","lar":"1t1bot","larn0":"1wav6rd","lgg":"4aodni","mm":"m814q5","mscc":"1gu9tk8","npc":"1w14e6q","npcm1":"1hnds8w","nsclcdef":"xqqwd1","nsclcop":"xcv8fl","nsclcsbrt":"f4xyoy","oc":"lrm09","ocdef":"jjqbb4","oligo":"n2bxkm","opc":"oj0ssu","opcn0":"1rp9rj","pal30":"v3oai8","pal35":"hg6o05","pal8":"1gmwmfp","panc":"1kpczbd","prodef":"14l5z9y","prohr":"3h31t6","prom1":"1553e5h","pron1":"17b755r","proop":"zv09me","rec":"189lo01","recop":"23wfsl","recsh":"1qrt5r7","sal":"4e260y","sar":"gsczdl","sclc":"jzu0av","sclces":"sf5ztn","sclcpci":"18h4cw1","sem":"24dt49","spsbrt":"19hr7jj","vul":"1qz5pod"};
  const LEGACY_V17 = {"anal":"4mx69n","bla":"t6aqrj","bmsrs":"1uzhwbo","bmwb":"1ksicfk","br40":"1v7fbm7","br50":"15cjdla","brpbi":"3u8udp","brpmrt":"1pfkl3","ccdef":"16lskg2","ccop":"19tt8jh","end":"npcxy3","endsar":"1nnd4re","eso":"1qnr97","esodef":"14xhoq1","fl":"k1fbua","gbm":"1m6plof","hcc":"1y39c6r","hpc":"xhht6d","hpcn0":"kcmhpf","lar":"1t1bot","larn0":"1wav6rd","lgg":"4aodni","mm":"m814q5","mscc":"1gu9tk8","npc":"1w14e6q","npcm1":"1hnds8w","nsclcdef":"xqqwd1","nsclcop":"xcv8fl","nsclcsbrt":"f4xyoy","oc":"lrm09","ocdef":"jjqbb4","oligo":"n2bxkm","opc":"oj0ssu","opcn0":"1rp9rj","pal30":"v3oai8","pal35":"hg6o05","pal8":"1gmwmfp","panc":"1kpczbd","prodef":"1fa5v8i","prohr":"1fvz1yk","prom1":"1553e5h","pron1":"17b755r","proop":"zv09me","rec":"189lo01","recop":"23wfsl","recsh":"1qrt5r7","sal":"4e260y","sar":"gsczdl","sclc":"jzu0av","sclces":"sf5ztn","sclcpci":"18h4cw1","sem":"24dt49","spsbrt":"19hr7jj","vul":"1qz5pod"};
  // 0.9.3–0.9.15（CONFIG_VERSION 18–19）的預設代碼指紋
  const LEGACY_V19 = {"anal":"na1a8f","bla":"1n1pxol","bmsrs":"1uzhwbo","bmwb":"1ksicfk","br40":"bv9xo9","br50":"15cjdla","brpbi":"3u8udp","brpmrt":"1pfkl3","ccdef":"ekcvp2","ccop":"19tt8jh","end":"npcxy3","endsar":"1nnd4re","eso":"1tnrg23","esodef":"e9ie4x","fl":"k1fbua","gbm":"1oxe91z","hcc":"1y39c6r","hpc":"1umzdr1","hpcn0":"rnqbqj","lar":"1cfkfk5","larn0":"1wav6rd","lgg":"4aodni","mm":"m814q5","mscc":"1gu9tk8","npc":"bu0xdu","npcm1":"1uzkrp8","nsclcdef":"xqqwd1","nsclcop":"xcv8fl","nsclcsbrt":"f4xyoy","oc":"ceotql","ocdef":"1mplfyu","oligo":"n2bxkm","opc":"1241o0c","opcn0":"ghshl3","pal30":"v3oai8","pal35":"hg6o05","pal8":"1gmwmfp","panc":"1kpczbd","prodef":"1fa5v8i","prohr":"4xusb2","prom1":"1553e5h","pron1":"uw7q7","proop":"zv09me","rec":"iqzi47","recop":"23wfsl","recsh":"1qrt5r7","sal":"1yxrxvy","sar":"gsczdl","sclc":"jzu0av","sclces":"sf5ztn","sclcpci":"18h4cw1","sem":"24dt49","spsbrt":"19hr7jj","vul":"1qz5pod"};
  // 0.9.16–0.9.44（CONFIG_VERSION 20–23）的預設代碼指紋
  const LEGACY_V23 = {"anal":"na1a8f","bla":"1n1pxol","bmsrs":"1uzhwbo","bmwb":"beplz7","br40":"bv9xo9","br50":"15cjdla","brpbi":"3u8udp","brpmrt":"1pfkl3","ccdef":"ekcvp2","ccop":"19tt8jh","end":"npcxy3","endsar":"1nnd4re","eso":"jessc5","esodef":"2izrj6","fl":"16ay1xi","gbm":"1oxe91z","hcc":"y5djla","hpc":"1umzdr1","hpcn0":"rnqbqj","lar":"1cfkfk5","larn0":"1wav6rd","lgg":"4aodni","mm":"ivhij9","mscc":"1gu9tk8","npc":"hb4t3","npcm1":"1uzkrp8","nsclcdef":"xqqwd1","nsclcop":"xcv8fl","nsclcsbrt":"f4xyoy","oc":"acgl8z","ocdef":"1mplfyu","oligo":"n2bxkm","opc":"1241o0c","opcn0":"ghshl3","pal30":"v3oai8","pal35":"hg6o05","pal8":"1gmwmfp","panc":"1om51n0","prodef":"1fa5v8i","prohr":"4xusb2","prom1":"1553e5h","pron1":"uw7q7","proop":"mard6t","rec":"iqzi47","recop":"23wfsl","recsh":"1qrt5r7","sal":"1yxrxvy","sar":"gsczdl","sclc":"8mmy3l","sclces":"sf5ztn","sclcpci":"18h4cw1","sem":"1a2r5uv","spsbrt":"19hr7jj","vul":"a90jrz"};
  const LEGACY = [LEGACY_V9, LEGACY_V10, LEGACY_V11, LEGACY_V15, LEGACY_V16, LEGACY_V17, LEGACY_V19, LEGACY_V23];
  const fingerprint = (c) => {
    let x = 0x811c9dc5;
    for (const ch of JSON.stringify(c)) { x ^= ch.codePointAt(0); x = Math.imul(x, 0x01000193) >>> 0; }
    return x.toString(36);
  };

  /**
   * 舊設定的代碼表升級：回傳 { codes, kept: 使用者改過而保留的代碼, added: 新增的代碼 }
   * @param version 舊設定的 CONFIG_VERSION；用來判斷使用者原本有哪些預設代碼（沒有的才補，刪掉的不加回）
   */
  function upgradeCodes(saved, version) {
    const fresh = Object.fromEntries(DEFAULT_CODES.map((c) => [c.code, c]));
    const have = new Set(saved.map((c) => c.code));
    const kept = [];
    const codes = saved.map((c) => {
      const f = fingerprint(c);
      if (LEGACY.some((m) => m[c.code] === f)) return fresh[c.code] ? JSON.parse(JSON.stringify(fresh[c.code])) : c;
      if (LEGACY.some((m) => m[c.code]) && JSON.stringify(c) !== JSON.stringify(fresh[c.code])) kept.push(c.code);
      return c;
    });
    // 只補真正新增的代碼；使用者刪掉的舊代碼不會被加回來
    const own = (version || 1) < 10 ? LEGACY_V9 : version < 11 ? LEGACY_V10 : version < 12 ? LEGACY_V11 : version < 16 ? LEGACY_V15 : version < 17 ? LEGACY_V16 : version < 18 ? LEGACY_V17 : version < 20 ? LEGACY_V19 : LEGACY_V23;
    const added = DEFAULT_CODES.filter((c) => !have.has(c.code) && !own[c.code]).map((c) => c.code);
    // 新代碼插在預設表裡的位置（接在它前一個預設代碼後面，例如 lungsrs 接在 nsclcsbrt 後），找不到才放最後
    for (const k of added) {
      const di = DEFAULT_CODES.findIndex((c) => c.code === k);
      let at = codes.length;
      for (let j = di - 1; j >= 0; j--) {
        const idx = codes.findIndex((c) => c.code === DEFAULT_CODES[j].code);
        if (idx >= 0) { at = idx + 1; break; }
      }
      codes.splice(at, 0, JSON.parse(JSON.stringify(fresh[k])));
    }
    return { codes, kept, added };
  }

  /** 期別是否符合：true／false／null（資料不足） */
  function matchStage(cond, s) {
    if (!String(cond || '').trim()) return null;
    if (!s) return null;
    let unknown = false;
    for (const alt of cond.split('|')) {
      let r = true;
      for (const tok of alt.trim().split(/\s+/)) {
        const m = /^([TNM])(\d)(?:-(\d)|(\+))?$/i.exec(tok);
        if (!m) { r = null; continue; }
        const v = s[m[1].toLowerCase()];
        if (v == null) { if (r) r = null; continue; }
        if (v < Number(m[2]) || v > (m[4] ? 9 : Number(m[3] || m[2]))) { r = false; break; }
      }
      if (r) return true;
      if (r === null) unknown = true;
    }
    return unknown ? null : false;
  }

  /**
   * @param opts { intent:'c'|'p'|'', timing:'d'|'a'|'n'|'' } 使用者填的 Indication 小欄位
   * @returns {{stage, items:[{code, stageOk, timingOk}]}} 依符合程度排序
   */
  function suggest(dx, codes, opts) {
    const o = opts || {};
    const text = String(dx || '');
    const stage = parseStage(text);
    const m1 = [stage.c, stage.p].some((s) => s && s.m === 1) || /\bstage\s*(?:IV|4)/i.test(text);
    const pal = o.intent === 'p' || (!o.intent && m1);
    const timing = o.timing || (stage.op ? 'a' : '');
    const items = [];
    codes.forEach((code, i) => {
      let at = 0;
      if (code.site) {
        let m = null;
        try { m = new RegExp(code.site, 'i').exec(text); } catch (e) { /* 壞規則略過 */ }
        if (!m) return;
        at = m.index;
      } else if (!text.trim() || !pal) return;
      const st = code.timing === 'a' ? stage.p || stage.c : stage.c || stage.p;
      const stageOk = matchStage(code.stage, st);
      const timingOk = !code.timing ? null : code.timing === 'p' ? pal : pal && o.intent === 'p' ? false : timing ? code.timing === timing : null;
      items.push({ code, stageOk, timingOk, at, i });
    });
    const bad = (x) => (x.stageOk === false) + (x.timingOk === false);
    const good = (x) => (x.stageOk === true) + (x.timingOk === true);
    items.sort((a, b) => bad(a) - bad(b) || a.at - b.at || good(b) - good(a) || a.i - b.i);
    return { stage, items };
  }

  /** ICD10 在代碼表裡屬於別的癌別時回傳提醒文字 */
  function icdWarning(dx, icd10, codes) {
    const key = (s) => {
      const k = String(s || '').replace(/\W/g, '').toUpperCase().slice(0, 3);
      if (/^C(?:0\d|1[0-4]|3[0-2])$/.test(k)) return '頭頸'; // 頭頸各部位互通，例如扁桃腺 C09 與口咽 C10
      return { D05: 'C50', C55: 'C54' }[k] || k;
    };
    if (!key(icd10)) return '';
    const own = suggest(dx, codes).items.filter((x) => x.code.icd10 && x.at < 40); // 只看 Dx 開頭的癌別，後面多半是轉移或共病
    if (!own.length || own.some((x) => key(x.code.icd10) === key(icd10))) return '';
    const first = Math.min(...own.map((x) => x.at));
    const c = own.find((x) => x.at === first).code;
    return 'ICD10「' + icd10 + '」和 Dx 可能不符（代碼表的「' + c.name + '」是 ' + c.icd10 + '）';
  }

  const isNccnUrl = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && x.hostname === 'www.nccn.org'; } catch (e) { return false; } };

  /** Plan 的各種 regimen（每行一種） */
  const regimens = (plan) => String(plan || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  /** 序列 boost 寫成「… + boost …」時可選擇不加（例如乳癌）；沒有這種寫法回傳 null。SIB 不算（不能拆） */
  function splitBoost(regimen) {
    const m = /^(.+?)\s*\+\s*(boost\b.+)$/i.exec(String(regimen || '').trim());
    return m ? { base: m[1], boost: m[2] } : null;
  }

  /**
   * Plan 劑量寫法檢查（科內寫法：數字與 Gy／fx 之間不留空格；多劑量由高到低，分次與 target 跟著反轉）
   * @returns {{ issues: string[], fixed: string|null }} fixed＝可一鍵修正後的全文（沒有可自動修的就是 null）
   */
  function doseLint(text) {
    const src = String(text || '');
    const issues = [];
    const unit = (u) => ({ cgy: 'cGy', gy: 'Gy', fx: 'fx' })[u.toLowerCase()];
    let out = src.replace(/(\d)[ \t]*(cGy|Gy|fx)\b/gi, (m, d, u) => d + unit(u));
    const spaced = src.match(/\d+(?:\.\d+)?[ \t]+(?:c?Gy|fx)\b/gi) || [];
    const cased = (src.match(/\d+(?:\.\d+)?(?:c?Gy|fx)\b/gi) || []).filter((m) => { const u = m.replace(/^[\d.]+/, ''); return u !== unit(u); });
    if (spaced.length || cased.length) issues.push('數字與 Gy／fx 之間不留空格、寫成 Gy 與 fx（' + spaced.concat(cased).map((x) => x.trim()).slice(0, 3).join('、') + '）');
    out = out.replace(/(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)+)Gy(\s+in\s+(\d+(?:\/\d+)*)fx)?(\s+to\s+([^,;\n]+))?/g, (m, dose, inPart, fx, toPart, to) => {
      const d = dose.split('/').map(Number);
      if (d.every((x, i) => i === 0 || d[i - 1] >= x)) return m; // 已由高到低
      const asc = d.every((x, i) => i === 0 || d[i - 1] < x);
      const fxs = fx ? fx.split('/') : [];
      const tos = to ? to.trim().split('/') : [];
      const ok = asc && (fxs.length <= 1 || fxs.length === d.length) && (!to || tos.length === d.length);
      issues.push('多劑量應由高到低（' + dose + 'Gy）' + (ok ? '' : '，分次或 target 無法對應，請手動調整'));
      if (!ok) return m;
      let r = d.slice().reverse().join('/') + 'Gy';
      if (inPart) r += inPart.replace(fx, fxs.slice().reverse().join('/'));
      if (toPart) r += toPart.replace(to.trim(), tos.slice().reverse().join('/'));
      return r;
    });
    return { issues, fixed: out !== src ? out : null };
  }

  return { regimens, splitBoost, doseLint, DEFAULT_CODES, NCCN_INDEX, parseStage, matchStage, suggest, icdWarning, isNccnUrl, upgradeCodes };
});
