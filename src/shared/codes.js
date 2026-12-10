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
    "plan": "IMRT (based on RTOG 05-29): for T2N0, 50.4/42Gy in 28fx to primary tumor/nodal region (mesorectum + presacral + bil external iliac + internal iliac + inguinal); for >=T3N+, 54/50.4/45Gy in 30fx to primary tumor and LN > 3cm/LN <= 3cm/nodal region",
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
    "indication": "Bladder cancer, >=T1, is indicated for definitive CCRT as an alternative to surgery with comparable DFS",
    "plan": "45/54/64.8 Gy at 1.8Gy/fx to pelvic/whole bladder/tumor boost",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1417"
  },
  {
    "code": "br40",
    "name": "乳癌 40Gy/15fx",
    "site": "\\bbreast\\b|\\bDCIS\\b",
    "timing": "a",
    "stage": "",
    "icd9": "1749",
    "icd10": "C50919",
    "indication": "Breast cancer is indicated for adjuvant RT post breast-conserving surgery to decrease recurrence by ~1/2 (DCIS, IDC) and breast cancer mortality by ~1/6 (IDC) (DCIS: NSABP B-17, EORTC 10853, UKCCR, SWEDCIS; IDC: NSABP B06, EORTC 10801, EBCTCG meta-analysis Lancet 2011); hypofractionation RT is non-inferior to conventional regimen (Whelan, NEJM 2010, Canadian regimen; START A and B trial, British regimen)",
    "plan": "hypofractionated 40Gy/15fx to whole breast+ 10Gy/5fx local boost to primary tumor bed",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1419"
  },
  {
    "code": "br50",
    "name": "乳癌 50Gy/25fx",
    "site": "\\bbreast\\b|\\bDCIS\\b",
    "timing": "a",
    "stage": "",
    "icd9": "1749",
    "icd10": "C50919",
    "indication": "Breast cancer is indicated for adjuvant RT post breast-conserving surgery to decrease recurrence by ~1/2 (DCIS, IDC) and breast cancer mortality by ~1/6 (IDC) (DCIS: NSABP B-17, EORTC 10853, UKCCR, SWEDCIS; IDC: NSABP B06, EORTC 10801, EBCTCG meta-analysis Lancet 2011); adjuvant RT post mastectomy is indicated for LN+, large tumor size, close margin and T4d(inflammatory breast cancer) to improve LR and CSS (EBCTCG meta-analysis Lancet 2014, Danish 82b, Danish 82c, British Columbia Trial)",
    "plan": "50Gy/25fx to whole breast+ 10Gy/5fx local boost to primary tumor bed",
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
    "indication": "Cervical cancer, FIGO stage IB-IIA, is indicated for definitive RT with non-inferior survival and local control to surgery+RT (Landoni et al, Lancet 1997 & JGO 2017); for large tumor size (>4cm) or FIGO stage >=IIB, is indicated for definitive cisplatin-based CCRT to improve OS/LC than RT alone (RTOG 9001); extended-field RT is indicated for PALN+ or common iliac LN+ (RTOG 7920)",
    "plan": "CCRT 45/50.4/59.4Gy at 1.8Gy/fx to para-aortic region/pelvic/parametrium boost + brachytherapy 5Gy x 6fx",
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
    "plan": "EBRT 45 or 50.4Gy at 1.8Gy/fx to pelvic +/- brachytherapy 5Gy x 4fx (if close vaginal margin)",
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
    "indication": "Endometrial carcinoma(malignant epithelial) is indicated for post-op RT: stage I-II is indicated to improve LC for vaginal cuff brachytherapy(>=IA Gr.III or >60yr+LVSI) and consider EBRT for pt >= IB HIR (PORTEC-1, GOG 99, PORTEC-2, GOG 249); consider EBRT+VCB for IB+Gr.III (Swedish intermediated risk trial 2012 IJROBP, Norweigian Radium Hospital 2013 JCO) and stage II (PORTEC-2, GOG 249) (HIR per GOG 249: <50yr+3 RF or 50-69yr+2 RF or >70yr+1 RF; risk factors: Gr2-3, LVSI+, DOI>1/2); stage III-IV is indicated for chemotherapy+/-EBRT with survival benefit; VCB is added if cervical stromal invasion (PORTEC-3, GOG 258); high risk histology (serous, clear cell, undiff., carcinosarcoma) is indicated for post-op systemic therapy + RT (EBRT or VCB) to improve LC (EORTC 55874); consider IMRT to improve GI/GU toxicity (TIME-C trial)",
    "plan": "EBRT 45-50.4Gy at 1.8Gy/fx to pelvic +/- vaginal cuff brachytherapy 5Gy*6fx; consider EFRT if PALN+, and boost to 65Gy for gross nodes",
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
    "plan": "EBRT45 or 50.4Gy at 1.8Gy/fx to pelvic +/- vaginal cuff brachytherapy 5Gy*6fx",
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
    "indication": "Esohageal cancer, >=T3 or N1, and T2 with high risk (>3cm, poorly differentiated, LVI+) is indicated for neoadjuvant-intent CCRT to improve LRC and survival (CALGB 9781, FFCD 9901, CROSS)",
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
    "indication": "definitive CCRT is indicated for inoperable esophageal cancer to improve survival than RT alone (RTOG 8501); also as an alternative to surgery with comparable survival (FFCD 9102); higher dose (>60Gy) can be considered for cervical esophageal SCC (Zenda, IJORBP 2016)",
    "plan": "CCRT 50.4/45Gy in 25fx to GTV+margin(cranial-caudal 3-4cm; transverse 1cm)/risky nodal region including CTV50.4+margin(cranial-caudal 1-2cm; transverse 0.5cm), consider boost to 64.8Gy for cervical esophgeal cancer",
    "link": ""
  },
  {
    "code": "gbm",
    "name": "高惡性度膠質瘤",
    "site": "gliobl|\\bGBM\\b|glioma|astrocytoma",
    "timing": "a",
    "stage": "",
    "icd9": "1919",
    "icd10": "C719",
    "indication": "high grade glioma, post-op RT improves MS than observation",
    "plan": "46Gy/23fx to tumor/surgical bed+perifocal edema, then boost 14Gy/7fx to tumor/surgical bed (guided by MRI T1/T2W)",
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
    "indication": "hypopharyngeal cancer, >=T2 or N1, is indicated for: \n(1) induction CHT followed by adjuvant RT+/-CHT based on response to indCHT (EORTC 24891)\n(2) definitive CCRT to preserve organ with non-inferior result compared with Sg+adj.RT (NCCN, Singapore study, Soo KC, Br J Cancer 2005)",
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
    "indication": "hypopharyngeal cancer, T1-2 N0, is indicated for definitive RT alone to preserve organ with good LRC and voice quality (Aaltonen, IJROBP 2014, Finland)",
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
    "plan": "70/63/56Gy in 35fx to GTV+0.5~1cm margin/bil Ib-IV/bil V+SCF,  if subglottic or soft tissue extension then consider to include VI",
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
    "indication": "laryngeal cancer, T1-2 N0, is indicated for definitive RT alone to preserve organ with good LRC and voice quality (Aaltonen, IJROBP 2014, Finland)",
    "plan": "66Gy in 33fx to laryngeal box",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1437"
  },
  {
    "code": "mm",
    "name": "多發性骨髓瘤",
    "site": "myeloma|plasmacytoma",
    "timing": "",
    "stage": "",
    "icd9": "",
    "icd10": "",
    "indication": "symptom/local control",
    "plan": "low dose RT to involved site, 20-36Gy@1.5-2Gy/fx",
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
    "indication": "NPC is indicated for definite RT; if >=T2 or N1, then definitive CCRT is indiacted for survival benefit (Int 0099; SQMP01); induction chemotherapy followed by CCRT can also be considered (Sun, Lancet Oncol 2016)",
    "plan": "70/63/56Gy in 35fx to GTV+0.5~1cm margin/bil. RPN+II-III+Va+NP+PPF+At least 5 mm from choana and Maxillary sinuses+ foramina ovale, rotundum,\nlacerum+Sphenoid sinus+Clivus/bil Ib+IV+Vb; plus 1-2 level below involved LN(+) level; include Ib in 63Gy for any of the following: Ib+, ENE or bulky level II LN(>2cm), ipsilateral >4 nodes, structure drain to Ib as first echelon site",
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
    "indication": "metastatic NPC is indicated for induction chemotherapy followed by CCRT to improve LRC and survival (You, JAMA Oncol 2020)",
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
    "indication": "SBRT for inoperable early-staged NSCLC is indicated based on ROSEL/STARS analysis; definitive CCRT for inoperable locally-advanced NSCLC is indicated to improve survival based on RTOG 9410 and meta-analysis of Auperin et al.; sequential CRT is the alternative if CCRT intolerable for survival benefit over RT alone (RTOG 8433, RTOG 8808)",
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
    "indication": "PORT for NSCLC is indicated as: (1) pN2 (ANITA analysis, SEER, National Cancer Database) (2) positive margin (National Cancer Database) (3) ENE+, to improve survival; chemotherapy is indicated as: (1) LN+ (LACE meta-analysis) (2) >4cm (CALGB 9633), to improve survival; chemotherapy and radiotherapy can be sequential or concurrent",
    "plan": "for pN2: 50.4Gy/28fx to involved nodal region; for ENE/margin+: 54-60Gy@1.8Gy/fx",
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
    "indication": "SBRT for inoperable early-staged NSCLC is indicated based on ROSEL/STARS analysis for comparable survival to lobectomy",
    "plan": "SBRT to gross tumor; dose: 25-34Gy/1fx or 45-60Gy/3fx for peripheral; 48-50Gy/4fx or 50-55Gy/5fx or 60-70Gy/8-10fx",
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
    "indication": "H&N SCC s/p operation with adverse pathological risk factors, is indicated for post-op RT to improve LRC (Ang, IJROBP 2001), post-op CCRT for ECE or postitive margin to improve LRC and survival (EORTC 22931; RTOG 95-01)",
    "plan": "66/60/54Gy in 33fx to surgical bed+0.5~1cm margin/ipsilat. Ib-III/ipsilat. IV+V+SCF+contralat. Ib-III  if ≧ T3 , N+ , or oral tongue/FOM lesion",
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
    "plan": "70/63/56Gy in 35fx to GTV+0.5~1cm margin/ipsilat. Ib-III/contralat. II-III of LN(-) side if ≧ T3 , N+ , or oral tongue/FOM lesion; include level Ib-IV in 63Gy for LN(+) side",
    "link": "https://www.nccn.org/guidelines/guidelines-detail?category=1&id=1437"
  },
  {
    "code": "opc",
    "name": "口咽癌 CCRT",
    "site": "oro-?pharyn|oral pharyn|tonsil|tongue base|base of tongue|soft palate",
    "timing": "d",
    "stage": "T3+ M0 | N1+ M0",
    "icd9": "1469",
    "icd10": "C109",
    "indication": "Oropharyngeal cancer, >=T3 or N+, is indicated for definitive CCRT to improve OS (GORTEC 94-01; Adelstein, JCO 2003, Intergroup)",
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
    "name": "緩和 30Gy/10fx",
    "site": "",
    "timing": "p",
    "stage": "",
    "icd9": "",
    "icd10": "",
    "indication": "symptom/local control",
    "plan": "3Gy*10fx",
    "link": ""
  },
  {
    "code": "pal35",
    "name": "緩和 35Gy/14fx",
    "site": "",
    "timing": "p",
    "stage": "",
    "icd9": "",
    "icd10": "",
    "indication": "symptom/local control",
    "plan": "2.5Gy*14fx",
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
    "indication": "localized prostate cancer is indicated for definitive RT with ADT for lower progression and metastasis rate than AS, though no survival benefit (ProtecT trial, NEJM 2016) and improved OS and PCSS than ADT alone in high risk pts (SPCG-7 trial; MRC trial); RT+ short-term ADT (4-6mo) suggested in intermediate-risk for better OS than RT alone (RTOG 9408; RTOG 8610; TTROG 9601); RT+ long-term ADT (1.5-3yr) in high-risk for better OS than short-term ADT(RTOG 8531 and 9202 EORTC 22863 and 22961); the bPFS benefit of dose escalation (>74Gy) with short/long-term ADT is demonstrated in MRC RT01 and EORTC 22991/DART01; whole pelvic RT have bPFS, DFS, and pelvic recurrence benefit for pts with LN risk >= 20% per Roach formula (POP-RT, RTOG 9413)",
    "plan": "75.6Gy in 42fx to prostate + SV without pelvic lymph node area",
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
    "indication": "Prostate cancer post op, with >=pT3, margin+, or biochemical failure (detectable PSA with twice confirmation), is indicated for salvage RT to improve survival (SWOG 8794, EORTC 22911, ARO 96-02); the bPFS benefit of dose escalation (>74Gy) is demonstrated in MDACC data and RTOG 0126",
    "plan": "64-72Gy@1.8-2Gy/fx to surgical bed, with cranial border 2-4cm above pubic symphysis, caudal border 5mm below VUA, anterior 1-2cm ant in bladder, posterior to mesorectal fascia",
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
    "indication": "locally advanced rectal adenocarcinoma, >=cT3orN1, is indicated for pre-op CCRT for better LC, sphincter preservation rate, and reduce Gr.III-IV acute/late toxicity over post-op CCRT (German rectal cancer study group, Sauer NEJM 2004); concurrent chemotherapy benefit is proved by FFCD 9203 and EORTC 22921; standard concurrent chemotherapy regimen is infusion 5-FU or capecitabine, and oxaliplatin is related to more severe Gr.III-IV GI toxicity (NSABP-04)",
    "plan": "CCRT 45/50.4Gy in 25/28fx to pelvic LN area(presacral+bil int iliac; include external iliac if T4)/gross rectal tumor with 2-5cm margin + mesorectum + LAP",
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
    "indication": "locally advanced rectal adenocarcinoma, >=cT3orN1, without risk factors for recurrence (mrCRM<2mm, <=5cm from anal verge, cT4, cN2, mrEMVI) is indicated for pre-op short-course RT alone to improve LC and reduce side-effects (SWEDISH, Dutch TME, Polish, TROG 01.04, MRC CR-07); surgery timing is either within one week or delay to 4-8wks (Stockholm III); tumors with above risk factors can still be considered short-course RT followed by chemotherapy (FOLFOX or CAPOX) before surgery (RAPIDO, ASTRO guideline 2020)",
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
    "indication": "Salivary gland tumor, post-op with adverse features is indicated for adjuvant RT to improve LC and survival; adverse features: >=T3 or N1, int./high grade, close margin, PNI, LVSI, or bony invasion (MSKCC data: Armstrong JG et al., 1990; Dutch NWHHT: Terhaard, IJROBP 2005)",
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
    "indication": "Limited stage small cell lung cancer, is indicated for CHT+RT, to reduce intrathoracic failures and improve survival",
    "plan": "45Gy@1.5Gy/fx BID or 60-70Gy in 33-35fx to gross tumor and nodal region+margin",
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
    "indication": "Small cell lung cancer s/p CCRT with PR, is indicated for prophylactic cranial irradiation to reduce brain mets incidence",
    "plan": "25Gy/10fx to whole brain",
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

  return { DEFAULT_CODES, NCCN_INDEX, parseStage, matchStage, suggest, icdWarning, isNccnUrl };
});
