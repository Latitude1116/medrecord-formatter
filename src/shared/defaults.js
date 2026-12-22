/*
 * 預設設定：規則、範本、顯示選項。
 * 使用者修改後會以 JSON 存在本機（Electron：userData/config.json）。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./codes.js'));
  else root.Defaults = factory(root.RtCodes);
})(typeof self !== 'undefined' ? self : this, function (RtCodes) {
  'use strict';

  const CONFIG_VERSION = 24;

  // ---- 共用片段 ----
  const CJK = String.raw`一-鿿`;
  const D = String.raw`[0-9０-９]`;
  const SURNAMES = '陳林黃張李王吳劉蔡楊許鄭謝洪郭邱曾廖賴徐周葉蘇莊呂江何蕭羅高潘簡朱鍾游彭詹胡施沈余盧梁趙顏柯翁魏孫戴范方宋鄧杜傅侯溫薛丁馬蔣唐卓藍馮姚石董紀歐程連古汪湯姜田康鄒白涂尤巫韓龔嚴袁黎金阮陸倪夏童邵';
  const NAME = String.raw`(?:歐陽|司馬|諸葛|上官|司徒|張簡|范姜|端木|皇甫)[${CJK}]{1,2}|[${CJK}]{2,3}|[A-Z][A-Za-z'-]+(?:(?:,[ ]*|[ ]+)[A-Z][A-Za-z'-]*){1,2}`;
  const COMPOUND = '(?:歐陽|司馬|諸葛|上官|司徒|張簡|范姜|端木|皇甫)';
  // 職稱／稱謂（接在完整姓名後面）
  const TITLES = '(?:主治醫師|住院醫師|醫師|醫生|護理師|專科護理師|藥師|主任|副主任|個管師|社工師|治療師|放射師|醫檢師|營養師|心理師|技術師|教授|副教授)';
  const HONORIFICS = '(?:先生|小姐|女士|太太)';
  // 名字第二個字幾乎不會是這些（避免「高級護理師」「林口院區」之類被當姓名）
  const NOT_GIVEN = '級階院科診區醫部室組年資度危險口';
  // 以姓氏字開頭的常見詞（「母親曾中風」「曾擔任主任」「高血壓」不是姓名）
  const NOT_NAME = '(?!曾[罹患有經中接做在因於得是被住開行使服任擔當多]|高[血燒齡度危風]|何[時處種]|方[式法面便向]|連[續同日]|程[度序]|康[復]|白[血天內班]|石[頭化]|金[屬額]|古[代]|尤[其]|夏[天季]|黃[疸色]|童[年]|馬[上]|施[打行予作]|溫[度]|周[邊圍]|左[側邊]|安[排寧全靜]|于|於|余[下])';
  const RELATIONS = '病人|病患|患者|個案|案主|家屬|配偶|案妻|案夫|太太|妻子|丈夫|老公|老婆|女兒|兒子|長子|長女|次子|次女|母親|父親|媽媽|爸爸|姊姊|姐姐|妹妹|哥哥|弟弟|孫子|孫女|媳婦|女婿|聯絡人|代理人|簽署人|立同意書人';
  // 姓名後面常接的字（「王小美陪同」「黃志成及家屬」）
  const NAME_END = '及和與的之於在今已因並陪同表說也是有前來到等經';
  const EN_BY = '(?:[Rr]eported|[Ss]igned|[Dd]ictated|[Rr]eviewed|[Vv]erified|[Aa]pproved|[Ii]nterpreted|[Pp]erformed|[Ee]xamined|[Tt]ranscribed|[Tt]yped|REPORTED|SIGNED|DICTATED|REVIEWED|VERIFIED|APPROVED|INTERPRETED|PERFORMED|EXAMINED)';
  const EN_ROLE = '(?:Pathologist|Radiologist|Physician|Surgeon|Doctor|Attending|Resident|Fellow|Nurse|Technologist|Technician|Consultant|Reporter|PATHOLOGIST|RADIOLOGIST|PHYSICIAN|SURGEON|DOCTOR|ATTENDING|RESIDENT|NURSE|TECHNOLOGIST|TECHNICIAN|CONSULTANT|REPORTER)(?=[ \t]*[:：])';
  // 簽核欄位（後面要有冒號，或空格接常見姓氏開頭的姓名）
  const SIGNERS = '(?:報告者|報告人|審核者|審核人|審核|覆核者|覆核|確認者|確認人|簽核|簽名|簽章|記錄者|紀錄者|記錄人|紀錄人|執行者|執行人|檢查者|檢查人|判讀者|判讀|打字者|打字|繕打|開單者|開單人|送檢者|申請者|申請人|負責人|技術員)';
  // 判讀、審核欄後面常見的結果字（不是姓名）
  const NOT_RESULT = '(?:正常|異常|陰性|陽性|良性|惡性|無|未|不|待|同上|如上|通過|完成|已|是|否|有)';
  const EN_SIGNERS = '(?:Typist|Transcriptionist|Typed by|Transcribed by|Verified by|Confirmed by|Approved by|Reviewed by|Requested by|Operator|Technologist|Technician|Radiographer)';
  const CITY = String.raw`(?:臺北|台北|新北|桃園|臺中|台中|臺南|台南|高雄|基隆|新竹|嘉義|苗栗|彰化|南投|雲林|屏東|宜蘭|花蓮|臺東|台東|澎湖|金門|連江)[市縣]`;
  const DIST = String.raw`[${CJK}]{1,3}?[區鄉鎮市]`;
  const LI = String.raw`(?:[${CJK}]{1,3}?[里村](?:${D}+鄰)?)`;
  const ROAD = String.raw`[${CJK}0-9０-９]{1,6}?(?:路|街|大道)(?:[一二三四五六七八九十0-9０-９]+段)?`;
  const NUM = String.raw`(?:${D}+巷)?(?:${D}+弄)?(?:${D}+(?:之${D}+)?號)?(?:${D}+樓)?(?:之${D}+)?`;

  const DEFAULT_RULES = [
    {
      id: 'name-labeled', label: '姓名', enabled: true, group: 1, flags: '',
      propagate: true, propagateGivenName: true,
      description: '「姓名：」「病人：」「家屬：」「醫師：」等標記後的人名；找到後全文同名一併遮蔽',
      pattern: String.raw`(?:姓名\s*[:：]?|(?:病患姓名|病人姓名|患者姓名|病患|病人|患者|個案|家屬|聯絡人|緊急聯絡人|主治醫師|住院醫師|醫師|護理師|Patient\s*Name|[Nn]ame|NAME)\s*[:：])\s*(?!男性|女性)(${NAME})`,
    },
    {
      id: 'name-honorific', label: '姓名', enabled: true, group: 0, flags: '',
      description: '常見姓氏＋稱謂，如「王先生」「林小姐」「陳阿嬤」',
      pattern: String.raw`[${SURNAMES}](?:先生|小姐|女士|太太|阿姨|伯伯|阿伯|阿嬤|阿公|奶奶|爺爺|老師|同學)`,
    },
    {
      id: 'name-staff', label: '醫護人員', enabled: true, group: 0, flags: '',
      description: '常見姓氏＋醫護職稱，如「陳醫師」「林護理師」',
      pattern: String.raw`[${SURNAMES}](?:醫師|醫生|護理師|藥師|主任|個管師|社工師|治療師)`,
    },
    {
      id: 'name-english-title', label: '姓名', enabled: true, group: 0, flags: '',
      description: 'Mr./Mrs./Ms./Dr. + 英文姓名',
      pattern: String.raw`\b(?:Mr|Mrs|Ms|Miss|Dr)\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?`,
    },
    // ---- 0.8.1 新增：內文中的完整姓名 ----
    {
      id: 'name-full-title', label: '姓名', enabled: true, group: 1, flags: '', propagate: true, propagateGivenName: true,
      description: '完整姓名＋職稱或稱謂，如「王大明醫師」「林小華 主任」「陳大文先生」；找到後全文同名一併遮蔽',
      pattern: String.raw`(${COMPOUND}[${CJK}]{1,2}|${NOT_NAME}[${SURNAMES}](?![${NOT_GIVEN}])[${CJK}]{2})[ \t　]?(?:${TITLES}|${HONORIFICS})`,
    },
    {
      id: 'name-after-title', label: '醫護人員', enabled: true, group: 1, flags: '', propagate: true, propagateGivenName: true,
      description: '職稱後空一格接三字姓名，如「判讀醫師 蔡宗翰」「會診 鄭家豪」',
      pattern: String.raw`(?:${TITLES}|會診|照會)[ \t　]+(${COMPOUND}[${CJK}]{1,2}|${NOT_NAME}[${SURNAMES}][${CJK}]{2})(?![${CJK}])`,
    },
    {
      id: 'name-relation', label: '姓名', enabled: true, group: 1, flags: '', propagate: true, propagateGivenName: true,
      description: '病人或家屬稱謂後的姓名，如「其女兒王小美陪同」「配偶 李美華」「病人黃志成及家屬」',
      pattern: String.raw`(?:${RELATIONS})[ \t　]*[:：]?[ \t　]*(${COMPOUND}[${CJK}]{1,2}|${NOT_NAME}[${SURNAMES}](?![${NOT_GIVEN}])[${CJK}]{2})(?=$|[^${CJK}]|[${NAME_END}])`,
    },
    {
      id: 'name-spaced', label: '姓名', enabled: true, group: 1, flags: '', propagate: true, propagateGivenName: true,
      description: '字之間有空格的姓名，如「病人：王 大 明」',
      pattern: String.raw`(?:姓名|病人|病患|患者|個案|家屬|醫師|Name|NAME)[ \t　]*[:：]?[ \t　]*([${CJK}](?:[ 　][${CJK}]){1,2})(?![ 　]?[${CJK}])`,
    },
    {
      id: 'name-english-label', label: '醫護人員', enabled: true, group: 1, flags: '', propagate: true,
      description: '英文簽名欄，如「Reported by: Wang Ta-Ming」「Radiologist: Chen, Chih-Hung」「Pathologist: 陳怡君」',
      pattern: String.raw`(?:${EN_BY}[ ]+by|${EN_ROLE})[ \t]*[:：]?[ \t]*(?:(?:Dr|DR)\.?[ ]*)?(${COMPOUND}[${CJK}]{1,2}|[${CJK}]{2,3}|[A-Z][A-Za-z'-]+(?:(?:,[ ]*|[ ]+)[A-Z][A-Za-z'-]+){1,2})`,
    },
    // ---- 0.9.25 新增：簽核欄、職級縮寫、姓名接性別年齡、床號與單號 ----
    {
      id: 'name-signer', label: '醫護人員', enabled: true, group: 1, flags: '', propagate: true, propagateGivenName: true,
      description: '簽核欄位後的姓名，如「報告者：林志明」「審核：張偉傑」「Typist: Chen Mei-Ling」；找到後全文同名一併遮蔽',
      pattern: String.raw`(?:${SIGNERS}|${EN_SIGNERS})[ \t　]*[:：][ \t　]*(?:(?:Dr|DR)\.?[ ]*)?(?!${NOT_RESULT})(${COMPOUND}[${CJK}]{1,2}|[${CJK}]{2,3}(?![${CJK}])|[A-Z][A-Za-z'-]+(?:(?:,[ ]*|[ ]+)[A-Z][A-Za-z'-]+){1,2})`,
    },
    {
      id: 'name-signer-space', label: '醫護人員', enabled: true, group: 1, flags: '', propagate: true, propagateGivenName: true,
      description: '簽核欄位或職級縮寫後空格接姓名，如「主治 洪志明」「確認者 王大同」「VS 蘇怡君」「R1 莊子謙」',
      pattern: String.raw`(?:${SIGNERS}|主治|主診|(?<![A-Za-z])(?:VS|CR|NP|PGY[1-3]?|R[1-5]|Int|Fellow|F[1-3])(?![A-Za-z0-9]))[ \t　]+(${COMPOUND}[${CJK}]{1,2}|${NOT_NAME}[${SURNAMES}](?![${NOT_GIVEN}])[${CJK}]{1,2})(?=$|[^${CJK}]|[${NAME_END}])`,
    },
    {
      id: 'name-sex-age', label: '姓名', enabled: true, group: 1, flags: '', propagate: true, propagateGivenName: true,
      description: '姓名後面接性別或年齡，如「王小明(男) 65歲」「林美惠（女，58歲）」「陳志強 男 72歲」',
      pattern: String.raw`(${COMPOUND}[${CJK}]{1,2}|${NOT_NAME}[${SURNAMES}](?![${NOT_GIVEN}])[${CJK}]{1,2})(?:[ \t　]*[（(][ \t　]*[男女](?:性)?|[ \t　]+[男女](?:性)?[ \t　]*[,，、/]?[ \t　]*${D}{1,3}[ \t　]*歲)`,
    },
    {
      id: 'bed-no', label: '床號', enabled: true, group: 1, flags: 'i',
      description: '「床號：」「床位：」「Bed No.」後的號碼',
      pattern: String.raw`(?:床號|床位|病床號?|Bed\s*(?:No\.?|#))\s*[:：#]?\s*([A-Za-z0-9-]{1,10})`,
    },
    {
      id: 'order-no', label: '單號', enabled: true, group: 1, flags: 'i',
      description: '檢查單號、檢體編號、Accession No. 等可回查病人的號碼',
      pattern: String.raw`(?:[${CJK}]{0,4}單號|檢查編號|檢體編號|檢體號|收件號|醫令號|報告編號|Accession\s*(?:No\.?|Number|#)?|Acc\.?\s*No\.?|(?:Order|Exam|Study|Request|Specimen)\s*(?:No\.?|Number|#|ID))\s*[:：#]?\s*(?=[A-Za-z-]*[0-9])([A-Za-z0-9-]{4,})`,
    },
    {
      id: 'tw-id', label: '身分證字號', enabled: true, group: 0, flags: 'i',
      description: '身分證字號、居留證號（新舊式），未驗檢查碼以避免漏抓',
      pattern: String.raw`(?<![A-Za-z0-9])[A-Z][12ABCD89][0-9]{8}(?![A-Za-z0-9])`,
    },
    {
      id: 'mrn-labeled', label: '病歷號', enabled: true, group: 1, flags: 'i',
      description: '「病歷號：」「MRN:」「Chart No.」後的號碼',
      pattern: String.raw`(?:病歷號碼|病歷編號|病歷號|病歷|MRN|Chart\s*No\.?|Medical\s*Record\s*(?:No\.?|Number)|Hospital\s*No\.?)\s*[:：#]?\s*(?![0-9]{3,4}[/.-][0-9]{1,2}[/.-])(?=[A-Za-z-]*[0-9])([A-Za-z0-9-]{4,})`,
    },
    {
      id: 'nhi-card', label: '健保卡號', enabled: true, group: 1, flags: '',
      description: '「健保卡號：」後的號碼',
      pattern: String.raw`(?:健保卡號|健保號碼|健保卡)\s*[:：]?\s*([0-9]{8,12})`,
    },
    {
      id: 'mobile', label: '電話', enabled: true, group: 0, flags: '',
      description: '台灣手機（09xx-xxx-xxx、+886 9xx…）',
      pattern: String.raw`(?<![0-9])(?:\+?886[-\s]?9|09)[0-9]{2}[-\s]?[0-9]{3}[-\s]?[0-9]{3}(?![0-9])`,
    },
    {
      id: 'landline', label: '電話', enabled: true, group: 0, flags: '',
      description: '台灣市話（02-2345-6789、(04)2234-5678…）',
      pattern: String.raw`(?<![0-9])(?:\(0[2-8][0-9]?\)|（0[2-8][0-9]?）|0[2-8][0-9]?)[-\s]?[0-9]{3,4}[-\s]?[0-9]{4}(?![0-9])`,
    },
    {
      id: 'phone-labeled', label: '電話', enabled: true, group: 1, flags: 'i',
      description: '「電話：」「Tel:」後的號碼（含分機）',
      pattern: String.raw`(?:聯絡電話|行動電話|電話|手機|Tel|Phone|Mobile)\s*[:：]?\s*([+0-9()（）\- \t#]{6,}[0-9])`,
    },
    {
      id: 'email', label: 'Email', enabled: true, group: 0, flags: '',
      description: '電子郵件',
      pattern: String.raw`[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}`,
    },
    {
      id: 'dob-labeled', label: '出生日期', enabled: true, group: 1, flags: 'i',
      description: '「出生日期：」「生日：」「DOB:」後的日期（一般臨床日期不遮蔽）',
      pattern: String.raw`(?:出生日期|出生年月日|生日|DOB|D\.O\.B\.?|Date\s*of\s*Birth|Birth\s*Date)\s*[:：]?\s*((?:民國\s*)?${D}{2,4}\s*[年/.\-]\s*${D}{1,2}\s*[月/.\-]\s*${D}{1,2}\s*日?)`,
    },
    {
      id: 'address-labeled', label: '地址', enabled: true, group: 1, flags: 'i',
      description: '「地址：」「住址：」後到換行或逗號為止',
      pattern: String.raw`(?:戶籍地址|通訊地址|居住地址|地址|住址|戶籍地|Address)\s*[:：]\s*([^\n，,；;]+)`,
    },
    {
      id: 'address-city', label: '地址', enabled: true, group: 0, flags: '',
      description: '縣市開頭的地址（台北市大安區…路…號）',
      pattern: String.raw`${CITY}(?:${DIST}${LI}?(?:${ROAD}${NUM})?|${ROAD}${NUM})`,
    },
    {
      id: 'address-road', label: '地址', enabled: true, group: 0, flags: '',
      description: '沒有縣市、但有「…路…號」的地址',
      pattern: String.raw`(?![住在於到往搬移])[${CJK}]{1,4}(?:路|街|大道)(?:[一二三四五六七八九十0-9０-９]+段)?(?:${D}+巷)?(?:${D}+弄)?${D}+(?:之${D}+)?號(?:${D}+樓)?(?:之${D}+)?`,
    },
    // ---- 院內檢查報告的表頭與簽名（0.7.0 新增，id 以 report- 開頭） ----
    {
      id: 'report-mrn', label: '病歷號', enabled: true, group: 1, flags: '', propagate: true,
      description: '報告表頭「【病歷號 姓名】」的病歷號',
      pattern: String.raw`【\s*([A-Za-z0-9-]{4,})\s`,
    },
    {
      id: 'report-name', label: '姓名', enabled: true, group: 1, flags: '', propagate: true, propagateGivenName: true,
      description: '報告表頭「【病歷號 姓名】」的姓名',
      pattern: String.raw`【\s*[A-Za-z0-9-]{4,}\s+([^】\n]+?)\s*】`,
    },
    {
      id: 'report-staff', label: '醫護人員', enabled: true, group: 0, flags: '', propagate: true,
      description: '報告表頭「開單日期」下一行、日期後面的醫師姓名',
      pattern: String.raw`(?<=開單日期[^\n]*\n+[^\n]*[0-9]{4}/[0-9]{1,2}/[0-9]{1,2}[^\n]*[ \t　])(?:[${CJK}]{2,4}|[A-Z][a-z]+(?:-[A-Z][a-z]+)+|[A-Z][a-z]+ [A-Z][a-z]+)(?=\s|$)`,
    },
    // 0.9.39：病理表頭「收件日：日期」後面接的是檢查者／醫師（中文、英文、縮寫都有）
    {
      id: 'report-staff-recv', label: '醫護人員', enabled: true, group: 0, flags: '', propagate: true,
      description: '病理表頭「收件日：日期」後面的醫師姓名（中文或英文全名）；找到後全文同名一併遮蔽',
      pattern: String.raw`(?<=收件日[ \t　]*[:：]?[ \t　]*[0-9]{4}/[0-9]{1,2}/[0-9]{1,2}[^\n]*[ \t　])(?:[${CJK}]{2,4}|[A-Z][a-z]+(?:-[A-Z][a-z]*)+(?:[ ]+[A-Z][a-z]*\.?)?|[A-Z][a-z]+[ ]+[A-Z][a-z]+(?:-[A-Z][a-z]+)?)(?=\s|$)`,
    },
    {
      id: 'report-staff-recv-short', label: '醫護人員', enabled: true, group: 0, flags: '',
      description: '病理表頭「收件日：日期」後面的姓名縮寫或殘字（如 CYH、H）；只遮這一行，以免誤遮內文縮寫',
      pattern: String.raw`(?<=收件日[ \t　]*[:：]?[ \t　]*[0-9]{4}/[0-9]{1,2}/[0-9]{1,2}[^\n]*[ \t　])(?:[A-Z]{2,4}|[A-Z][a-z]{0,3}\.?)(?=\s|$)`,
    },
    {
      id: 'report-dr', label: '醫護人員', enabled: true, group: 1, flags: '', propagate: true,
      description: 'Dr.／DR. 後的中文或英文姓名',
      pattern: String.raw`\b(?:Dr|DR)\b\.?[ ]*([${CJK}]{2,3}|[A-Z][a-z]+(?:-[A-Z][a-z]+)?(?:[ ]+[A-Z][a-z]+)?)`,
    },
    {
      id: 'report-license', label: '證書字號', enabled: true, group: 1, flags: 'i',
      description: '專科醫師證書字號、Licence No.',
      pattern: String.raw`(?:專醫字第|Licen[cs]e\s*No\.?)[^0-9\n]{0,12}?([0-9]+)`,
    },
    {
      id: 'report-path-no', label: '病理編號', enabled: true, group: 1, flags: '', propagate: true,
      description: '「病理編號：」後的號碼',
      pattern: String.raw`病理(?:編)?號(?:碼)?\s*[:：]\s*([A-Za-z0-9-]{4,})`,
    },
  ];

  // 0.8.7 以前的預設內容：使用者沒改過才換成新版（CONFIG_VERSION 15）
  const OLD_V14 = {
    imagingTitle: "^(?=.*(?:M\\.?R\\.?I|\\bC\\.?T\\b|\\bPET\\b|SONO|ULTRASO|X-?RAY|\\bCHEST\\b|\\bKUB\\b))(?:PROCEDURE\\s*[:：]\\s*(?:\\d+\\s+)?)?(.+?)(?:\\s+MEDIUM)?(?:\\s*[一-鿿].*)?$",
    pathologyTo: "specimens? submitted|^MICROSCOPIC|^GROSS|^All for section",
    boiler: "^\\W*(?:Indications?|Comparison|Clinical (?:history|information|data)|Techniques?|Protocol|PROCEDURE)\\b|^(?:RESULT|FINDINGS?|DESCRIPTION|REPORT)\\s*[:：]?\\s*$|\\b(?:shows?|reveals?|demonstrates?)\\s*[:：]\\s*$",
    staff: "(?<=開單日期[^\\n]*\\n+[^\\n]*[0-9]{4}/[0-9]{1,2}/[0-9]{1,2}[^\\n]*[ \\t　])(?:[一-鿿]{2,4}|[A-Z][a-z]+(?:-[A-Z][a-z]+)+)(?=\\s|$)",
    license: "(?:專醫字第|Licen[cs]e\\s*No\\.?)\\s*([0-9]+)",
  };

  const NAME_RULES_V9 = ['name-full-title', 'name-after-title', 'name-relation', 'name-spaced', 'name-english-label'];
  const RULES_V21 = ['name-signer', 'name-signer-space', 'name-sex-age', 'bed-no', 'order-no'];
  const RULES_V22 = ['report-staff-recv', 'report-staff-recv-short'];

  // ---- 檢查報告裁切規則（依 templates/Pca_case 的取捨方式） ----
  // 規則由上往下，用第一個符合的。比對不分大小寫；title／keep 有括號群組時只留括號內的文字。
  const ADDENDUM = { from: String.raw`^\W*(?:ADDENDUM|補充報告|修正報告)`, to: '' };
  // findings：沒被規則選到的行怎麼處理
  //   keep = 明確陽性自動保留、不確定的標黃；flag = 除了明確陰性都標黃；strong = 只有重要字眼才標黃；空白 = 不檢查
  // 病理：診斷段到哪裡結束（大體描述、顯微描述、摘要表開始）
  const PATH_DX_END = String.raw`specimens? submitted|^\W*The specimens?\b[^.\n]*\bsubmitted|^\W*(?:SUMMARY OF GROSS|MICROSCOPIC|GROSS)|^All for section`;
  // 病理摘要表（synoptic）裡放療會用到的項目：要有填值才留；另留寫出距離的 margin 句
  const PATH_SYNOPTIC_V20 = [
    String.raw`^\W*(?:Histologic (?:type|grade)|Tumou?r size|(?:Surgical |Closest )?margins?(?: status)?|Lymph ?nodes?|Lymphovascular invasion|Perineural invasion|Extra[\w-]*(?: [\w-]+){0,3} (?:invasion|extension)|Depth of invasion|Estrogen receptor|Progesterone receptor|ER|PR|HER-?2(?:/neu)?|Ki-?67)\b[^:：\n]*[:：][ \t]*\S`,
    String.raw`^\W*(?:Surgical )?margins?\s*[:：]\s*$|^\W*(?:un)?involved by\b`,
    String.raw`\bmargins?\b[^.\n]*\b\d+(?:\.\d+)?\s*(?:cm|mm)\b|\b\d+(?:\.\d+)?\s*(?:cm|mm)\b[^.\n]*\bmargins?\b`,
  ];
  const SENT = String.raw`(?:[^.\n]|\.(?=\d))*`;
  const PATH_SYNOPTIC = [
    String.raw`^\W*(?:Histologic (?:type|grade)|Tumou?r (?:size|site|location|focality)|Laterality|(?:Surgical |Closest )?margins?(?: status)?|Lymph ?nodes?|Lymphovascular invasion|Perineural invasion|Extra[\w-]*(?: [\w-]+){0,3} (?:invasion|extension)|Depth of invasion|Estrogen receptor|Progesterone receptor|ER|PR|HER-?2(?:/neu)?|Ki-?67|Gleason[\w ]*|Grade group|Treatment effect|Tumou?r regression[\w ]*|Residual (?:tumou?r|cancer)[\w ]*|p16|EBER[\w-]*|HPV[\w ]*|Mismatch repair[\w ]*|MMR|MLH1|PMS2|MSH[26]|PD-?L1[\w ()]*|EGFR|ALK|ROS-?1|KRAS|NRAS|BRAF|IDH-?[12]?|MGMT[\w ]*|1p/19q[\w ]*)\b[^:：\n]*[:：][ \t]*\S`,
    String.raw`^\W*(?:Surgical )?margins?\s*[:：]\s*$|^\W*(?:un)?involved by\b`, // 「Surgical margins:」下一行才寫結果
    // 寫出距離的 margin 句：只留那一句（大體描述的其他句子不留）；句中的小數點不算句號
    String.raw`(?:^|\.\s+)(${SENT}\bmargins?\b${SENT}\b\d+(?:\.\d+)?\s*(?:cm|mm)\b${SENT}|${SENT}\b\d+(?:\.\d+)?\s*(?:cm|mm)\b${SENT}\bmargins?\b${SENT})`,
  ];


  const DEFAULT_CLIP = {
    enabled: true,
    words: {
      strong: String.raw`\binva(?:sion|sive|d)|infiltrat|\bencas|metasta|malignan|suspicious|suspect|extra-?(?:capsular|prostat\w*|nodal)|\b(?:EPE|ECE|SVI|ENE)\b|\binvolv|\bmass(?:es)?\b|destruct|\b(?:osteo)?(?:lytic|blastic)\b|thromb|\bfracture|cord compression|hydronephrosis|perforat|obstruct|fistula|carcinomatosis|seeding|implants?\b|necro|recurren|progress(?:ion|ive)|lymphadenopathy|enlarged[^,.]*(?:lymph|\bnodes?\b|\bLNs?\b)|restricted diffusion|water restriction|PI-?RADS\s*[:：]?\s*[45]|margins?\b.*\bpositive|轉移|侵犯|浸潤|腫塊|惡性|復發`,
      weak: String.raw`enlarge|prominen|increase|decrease|nodul|\bnodes?\b|\bLNs?\b|lesion|tumou?r|cancer|carcinoma|\bCA\b|thicken|atroph|irregular|bulg|abut|obliterat|effac|\bloss\b|asymmetr|enhanc|uptake|effusion|ascites|abnormal|\bcysts?\b|dilat|swelling|結節|腫大|增厚|積液`,
      negative: String.raw`\b(?:no|not|nor|none|without|absent|negative|free|nil|neither)\b|無|未見|未發現|沒有`,
      normal: String.raw`\b(?:intact|normal|unremarkable|preserved|patent|clear|symmetric(?:al)?)\b|正常`,
      uncertain: String.raw`\bno\.\s*\d|\bno (?:doubt|more than|less than)|\b(?:no|not|without)\b[^,.]*\b(?:regress|respon|improv|resol|spared|chang)|\bneither\b[^,.]*\bspared|^\W*absent\b|\bfree (?:air|gas|fluid)|\b(?:cannot|can't|could not|not)\b[^,.]*\b(?:exclu|rule|ruling)|\bno\b[^,.]*\bchange|\bnot (?:only|seen (?:on|in) (?:the )?(?:prior|previous)|(?:seen|noted) (?:previously|before))|without[^,.]*\bchange|\bno longer (?:intact|normal|clear|patent)|\bnot (?:intact|normal|clear|patent|preserved|free)|possib|probab|indeterminate|equivocal|無法排除|不能排除|疑似`,
      boiler: String.raw`^\W*(?:Indications?|Comparison|Clinical (?:history|information|data)|Techniques?|Protocol|PROCEDURE)\b|^\W*It is our understanding that|\(pM\)\s*pM[bx]\b|^(?:RESULT|FINDINGS?|DESCRIPTION|REPORT)\s*[:：]?\s*$|\b(?:shows?|reveals?|demonstrates?)\s*[:：]\s*$`,
      appendix: String.raw`The follow(?:ing)? appendix|Imaging Modality`,
    },
    dates: ['檢體日期', '發行日期', '報告日期', '檢查日期'],
    noise: [
      String.raw`^=+【.*$`,
      String.raw`^ICD_10_PCS代碼.*$`,
      String.raw`^開單日期.*(?:\n+[^\s\d].*?[ \t　]{2,}.*\d{4}/\d{1,2}/\d{1,2}.*)?$`,
      String.raw`^影像上傳日期.*$`,
      String.raw`^病理報告.*$`,
      String.raw`^檢體日期.*$`,
      String.raw`^放射線檢查診斷\s*[:：]?\s*$`,
      String.raw`^.*專科醫師\s*[:：].*$`,
      String.raw`^\s*Pathologist\s*[:：].*$`,
      String.raw`^\s*頁碼.*$`,
    ],
    rules: [
      {
        id: 'bone-neg', name: 'Bone scan（無轉移）', enabled: true,
        match: String.raw`^(?=[\s\S]*(?:whole\s*body\s*(?:bone\s*)?scan|bone\s*scan))[\s\S]*\bno\b(?!\s+other)[^.]*metasta`,
        dates: ['報告日期'],
        title: String.raw`^PROCEDURE\s*[:：]\s*(?:\d+\s+)?(.+)$`, titleInline: true,
        keep: ['metasta|suspicious|malignan|indeterminate|equivocal|fracture'], sections: [], keepIfMissing: '', findings: 'flag',
      },
      {
        id: 'bone', name: 'Bone scan', enabled: true,
        match: String.raw`whole\s*body\s*(?:bone\s*)?scan|bone\s*scan\b[\s\S]*^\s*RESULT`,
        dates: ['報告日期'],
        title: String.raw`^PROCEDURE\s*[:：]\s*(?:\d+\s+)?(.+)$`, titleInline: true,
        keep: [], sections: [{ from: String.raw`^(?:RESULT|IMP)`, to: '' }], keepIfMissing: '', findings: '',
      },
      {
        id: 'ria', name: '檢驗（PSA 等）', enabled: true,
        match: String.raw`^ITEM\b[\s\S]*^RESULT\s*[:：]`,
        dates: ['檢體日期', '檢查日期'],
        title: '', titleInline: false,
        keep: [], sections: [{ from: String.raw`^ITEM\b`, to: '^(?:REMARKS?|REFERENCE|備註|參考值)' }], keepIfMissing: '', findings: '',
      },
      {
        // 手術病理（切除、廓清）：診斷段之外，另留摘要表裡放療會用到的項目與 margin 距離；切片病理照舊
        id: 'pathology-op', name: '手術病理', enabled: true,
        match: String.raw`(?:病理報告|病理編號)[\s\S]*\b\w*(?:ectomy|dissection|resection|excision)\b`,
        dates: ['發行日期', '報告日期'],
        title: '', titleInline: false,
        keep: [String.raw`\b[yr]{0,2}pT(?:[0-4x]|is)[a-d]?[^a-z]*N[0-3x]`, ...PATH_SYNOPTIC],
        sections: [{ from: '', to: PATH_DX_END }, ADDENDUM],
        keepIfMissing: '', findings: 'strong',
      },
      {
        id: 'pathology', name: '病理', enabled: true,
        match: String.raw`病理報告|病理編號|^The specimens? submitted|^MICROSCOPIC`,
        dates: ['發行日期', '報告日期'],
        title: '', titleInline: false,
        keep: [String.raw`\b[yr]{0,2}pT(?:[0-4x]|is)[a-d]?[^a-z]*N[0-3x]`],
        sections: [{ from: '', to: PATH_DX_END }, ADDENDUM],
        keepIfMissing: 'Gleason', findings: 'strong',
      },
      {
        // 外科的乳房超音波勾選表單（A. Masses … H. Final assessment … I. Diagnosis）；表單沒有檢查名稱，用固定標題
        id: 'breast-sono', name: '乳房超音波（勾選表單）', enabled: true,
        match: String.raw`^\W*A\.\s*Mass(?:es)?\s*[:：][\s\S]*\bFin\w*\s+assessment`,
        dates: ['報告日期', '檢查日期'],
        heading: 'Breast sono', title: '', titleInline: false,
        keep: [
          String.raw`^\W*[A-G]\.\s*[^:：\n]+[:：][ \t]*\S`, // 有填內容的 A–G 項（例如 A. Masses : NO）
          String.raw`\(\s*[VvXx✓√]\s*\)\s*(?:Yes|Axillary|Supraclavicular|Internal|Cervical)`, // 勾了 Yes 的淋巴結
        ],
        sections: [{ from: String.raw`^\W*H\.\s*Fin\w*\s+assessment`, to: String.raw`^\W*J\.\s*COMMENTS?` }],
        keepIfMissing: '', findings: 'strong',
      },
      {
        id: 'imaging', name: '影像（MRI／CT 等）', enabled: true,
        match: String.raw`^\W*(?:IMP|IMPRESSION|CONCLUSION)\b|放射線檢查診斷`,
        dates: ['報告日期', '檢查日期'],
        title: String.raw`^(?=.*(?:M\.?R\.?I|\bC\.?T\b|\bPET\b|SONO|ULTRASO|X-?RAY|\bCHEST\b|\bKUB\b|SCINTI|SPECT|MAMMO))(?:PROCEDURE\s*[:：]\s*(?:\d+\s+)?)?(.+?)(?:\s+MEDIUM)?(?:\s*[一-鿿].*)?$`,
        titleInline: false,
        keep: [
          String.raw`\bSe(?:r|ries)?\b[^)\n]{0,20}\bIm(?:g|ages?)?\b|\bImg?\s*[:#]\s*\d`,
          String.raw`\b[cpyr]{1,2}T(?:[0-4x]|is)[a-d]?[^a-z]*N[0-3x]`,
        ],
        sections: [
          { from: String.raw`^\W*(?:IMP|IMPRESSION|CONCLUSION)\b`, to: String.raw`The follow(?:ing)? appendix|Imaging Modality|[□■]` },
          ADDENDUM,
        ],
        keepIfMissing: '', findings: 'keep', conclusionOnly: true, // 0.9.40：只留結論，內文重複的略過、沒提到的陽性標黃
      },
    ],
  };

  const HISTORY_AUTO_V3 = 'A {age} year-old case of {dx}';
  const HISTORY_AUTO_V4 = 'A {age} year-old {sex} case of {dx}';
  // [ … ] 是沒填就整段省略的片段
  const HISTORY_AUTO = 'A {age}-year-old {sex} patient with {dx}[, comorbid {comorbid}][, and a history of {pmh}]';
  const INDICATION_AUTO_V4 = '{intent} {timing} RT';
  const INDICATION_AUTO = '{intent} RT'; // 從適應症參考帶入 Plan 時，改用該代碼的 Indication
  const EXAM_HINT = '每格貼一份完整報告（含表頭），會自動裁切重點並帶入日期；也可以直接輸入';

  // 共病的常用選項（勾選帶入，每行一個；可在設定修改）
  const DEFAULT_COMORBID = [
    'HTN', 'T2DM', 'Hyperlipidemia', 'CAD', 'Heart failure', 'Atrial fibrillation', 'Old CVA', 'CKD', 'ESRD under hemodialysis',
    'COPD', 'Asthma', 'Chronic hepatitis B', 'Chronic hepatitis C', 'Liver cirrhosis', 'BPH', 'Gout', 'Hypothyroidism',
    'Dementia', "Parkinson's disease", 'Depression',
  ].join('\n');

  // 標題旁的小欄位；map = 代碼對照，optional = 沒填就省略（不顯示 ___）
  const DEFAULT_FIELDS = {
    age: { label: '年齡' },
    // choices = 用勾選的選項（值 → 畫面上的字）；other = 「其它」選項，勾了才填文字，填的字原樣帶入
    sex: { label: '性別', map: { m: 'male', f: 'female' }, choices: { m: '男', f: '女' }, other: '其它', optional: true },
    comorbid: { label: '共病', optional: true, wide: true },
    pmh: { label: '病史', optional: true, wide: true },
    intent: { label: 'Intent', map: { c: 'curative', p: 'palliative' }, choices: { c: '根治', p: '緩和' }, optional: true },
  };

  // Dx 旁的部位選單：每行「部位 | 癌別 | 帶入 Dx 的文字（該癌別最常見的組織型態）」
  const DEFAULT_DX_SITES = [
    'H&N | Nasopharynx | nasopharyngeal carcinoma',
    'H&N | Oral cavity | oral cavity squamous cell carcinoma',
    'H&N | Oropharynx | oropharyngeal squamous cell carcinoma',
    'H&N | Hypopharynx | hypopharyngeal squamous cell carcinoma',
    'H&N | Larynx | laryngeal squamous cell carcinoma',
    'H&N | Salivary gland | parotid gland carcinoma',
    'H&N | Sinonasal | sinonasal squamous cell carcinoma',
    'H&N | Thyroid | papillary thyroid carcinoma',
    'Breast | Breast | breast invasive ductal carcinoma',
    'Breast | DCIS | breast ductal carcinoma in situ (DCIS)',
    'Thorax | NSCLC | lung adenocarcinoma',
    'Thorax | SCLC | small cell lung cancer',
    'Thorax | Thymus | thymoma',
    'Thorax | Mesothelioma | pleural mesothelioma',
    'UGI | Esophagus | esophageal squamous cell carcinoma',
    'UGI | Stomach | gastric adenocarcinoma',
    'UGI | Liver | hepatocellular carcinoma',
    'UGI | Pancreas | pancreatic adenocarcinoma',
    'UGI | Biliary | cholangiocarcinoma',
    'LGI | Rectum | rectal adenocarcinoma',
    'LGI | Colon | colon adenocarcinoma',
    'LGI | Anus | anal squamous cell carcinoma',
    'GU | Prostate | prostate adenocarcinoma',
    'GU | Bladder | bladder urothelial carcinoma',
    'GU | Kidney | renal cell carcinoma',
    'GU | Testis | testicular seminoma',
    'GU | Penis | penile squamous cell carcinoma',
    'Gyn | Cervix | cervical squamous cell carcinoma',
    'Gyn | Endometrium | endometrial endometrioid adenocarcinoma',
    'Gyn | Vulva | vulvar squamous cell carcinoma',
    'Gyn | Vagina | vaginal squamous cell carcinoma',
    'Gyn | Ovary | ovarian high-grade serous carcinoma',
    'CNS | Glioblastoma | glioblastoma, IDH-wildtype',
    'CNS | Low-grade glioma | low-grade glioma',
    'CNS | Meningioma | meningioma',
    'Heme | Follicular lymphoma | follicular lymphoma',
    'Heme | DLBCL | diffuse large B-cell lymphoma',
    'Heme | Hodgkin | Hodgkin lymphoma',
    'Heme | Myeloma | multiple myeloma',
    'Heme | Plasmacytoma | solitary plasmacytoma',
    'Skin/Sarcoma | Soft tissue sarcoma | soft tissue sarcoma',
    'Skin/Sarcoma | Skin SCC | cutaneous squamous cell carcinoma',
    'Skin/Sarcoma | Skin BCC | basal cell carcinoma',
    'Skin/Sarcoma | Melanoma | melanoma',
    'Metastasis | Bone | bone metastasis',
    'Metastasis | Brain | brain metastasis',
    'Metastasis | Spinal cord compression | metastatic spinal cord compression',
  ].join('\n');

  /** 部位清單文字 → [{ group, items: [{ label, dx }] }]；格式不對的行略過 */
  function parseDxSites(text) {
    const groups = [];
    for (const line of String(text || '').split(/\r?\n/)) {
      const [group, label, dx] = line.split('|').map((x) => x.trim());
      if (!group || !label || !dx) continue;
      let g = groups.find((x) => x.group === group);
      if (!g) groups.push((g = { group, items: [] }));
      g.items.push({ label, dx });
    }
    return groups;
  }

  // 依 RT_initial_note_template_plain.docx：default 是每份 note 都要有的內容
  const DEFAULT_TEMPLATE = {
    name: 'RT initial note',
    header: '<RT initial note>',
    footer: '',
    headerSeparator: '\n',
    sectionFormat: '{title}: {content}',
    separator: '\n',
    skipEmpty: false,
    emptyText: '',
    fields: DEFAULT_FIELDS,
    sections: [
      // Brief History 不顯示輸入框，由 Initial presentation 旁的年齡、性別、共病、病史與 Dx 自動產生
      { id: 'history', title: 'Brief History', auto: HISTORY_AUTO, attachTo: 'presentation' },
      { id: 'presentation', title: 'Initial presentation', rows: 1, order: 1, placeholder: '例如 BPH and PSA elevation' },
      {
        id: 'pe', title: 'PE', format: '{title}:\n{content}', rows: 1, order: 9,
        default: [
          'ECOG:1',
          'Abdomen: soft and flat, normal active bowel sound,tenderness(-)rebound pain(-)',
          'Skin: no rash, no wheal, no petechiae',
          'Warm extremities, limb tenderness and weakness(-)',
        ].join('\n'),
      },
      {
        id: 'exam', title: 'Exam', format: '{title}:\n{content}', itemPrefix: '*', multi: 2, clip: true, sort: 'asc', order: 4, tab: 'Exam',
        placeholder: EXAM_HINT,
      },
      { id: 'dx', title: 'Dx', rows: 1, order: 2, format: '{title}: \n{content}', placeholder: '診斷、分期、risk group（可用左上的部位選單帶入）' },
      { id: 'indication', title: 'Indication', auto: INDICATION_AUTO, attachTo: 'plan' },
      { id: 'plan', title: 'Plan', rows: 3, order: 3, format: '{title}: \n{content}', placeholder: '例如 60Gy in 20fx to …' },
    ],
  };

  // 0.1.0 的通用範例範本；使用者沒改過就自動換成新範本
  const V1_TITLES = '基本資料|主訴 Chief Complaint|現病史 Present Illness|過去病史 Past History|用藥 Medication|理學檢查 Physical Exam|檢驗與影像 Lab / Imaging|診斷 Diagnosis|處置與計畫 Plan';
  function isUntouchedV1Template(saved) {
    const t = saved.template;
    return (saved.version || 1) < 2 && t.name === '通用範例範本' && t.sectionFormat === '【{title}】\n{content}' &&
      !t.header && !t.footer && Array.isArray(t.sections) && t.sections.map((s) => s.title).join('|') === V1_TITLES;
  }

  const DEFAULT_SETTINGS = {
    mode: 'mask', // 'mask' = ○○○，'tag' = [姓名]
    maskChar: '○',
    maskLength: 3,
    keepLength: false,
    theme: 'light', // 'light'＝淺色（預設）、'dark'＝深色、'system'＝跟隨系統
    roster: { by: '' }, // Excel 名單：記住整理者代號（VS、日期每位病人各自填）
    llm: {
      enabled: false,
      url: 'http://127.0.0.1:11434', // Ollama 預設位址
      model: 'qwen2.5:7b',
    },
  };

  function clone(o) {
    return JSON.parse(JSON.stringify(o));
  }

  function makeId(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  /** 驗證並補齊範本；格式錯誤時丟出例外 */
  function normalizeTemplate(t) {
    if (!t || typeof t !== 'object' || !Array.isArray(t.sections)) {
      throw new Error('範本格式錯誤：需要 sections 陣列');
    }
    const seen = new Set();
    const sections = t.sections.map((s, i) => {
      if (typeof s === 'string') s = { title: s };
      if (!s || !String(s.title || '').trim()) throw new Error('第 ' + (i + 1) + ' 個欄位缺少 title');
      let id = String(s.id || '').trim() || makeId('s');
      while (seen.has(id)) id = makeId('s');
      seen.add(id);
      return {
        id,
        title: String(s.title).trim(),
        placeholder: String(s.placeholder || ''),
        auto: String(s.auto || ''), // 自動文句，可引用其他欄位的 id
        default: String(s.default || ''), // 預先填入輸入框的內容
        format: String(s.format || ''), // 空白 = 沿用 sectionFormat
        itemPrefix: String(s.itemPrefix || ''), // 有值 = 條列，每筆併成一段
        multi: Math.min(20, Math.max(0, Math.floor(Number(s.multi)) || 0)), // 預設幾格（每格一項，可按 + 增加）；0 = 單一輸入框
        rows: Math.min(40, Math.max(0, Math.floor(Number(s.rows)) || 0)), // 輸入框固定幾行高；0 = 預設
        top: !!s.top, // 輸入框排到最上面（不影響輸出順序）
        order: Math.min(99, Math.max(0, Math.floor(Number(s.order)) || 0)), // 輸入框的排列順序（小的在上；0 = 依 top 與範本順序）；不影響輸出順序
        clip: !!s.clip, // 貼上的檢查報告自動裁切
        sort: ['asc', 'desc'].includes(s.sort) ? s.sort : '', // asc = 各項依日期由舊到新；desc = 由新到舊
        attachTo: String(s.attachTo || ''), // 不顯示輸入框，小欄位改放在這個欄位的標題旁
        tab: String(s.tab || '').trim().slice(0, 20), // 輸入框放在另一個分頁（例如 Exam）；空白 = 主分頁「病歷」
      };
    });
    for (const s of sections) {
      const target = sections.find((x) => x.id === s.attachTo);
      if (!s.auto || !target || target === s || target.attachTo) s.attachTo = '';
    }
    const fields = {};
    for (const [k, f] of Object.entries(t.fields && typeof t.fields === 'object' ? t.fields : {})) {
      if (!/^\w+$/.test(k) || !f || typeof f !== 'object') continue;
      fields[k] = { label: String(f.label || k) };
      if (f.optional) fields[k].optional = true;
      if (f.wide) fields[k].wide = true; // 文字較長的小欄位（例如共病）
      if (f.map && typeof f.map === 'object') {
        fields[k].map = Object.fromEntries(Object.entries(f.map).map(([a, b]) => [a.toLowerCase(), String(b)]));
      }
      if (f.choices && typeof f.choices === 'object') {
        fields[k].choices = Object.fromEntries(Object.entries(f.choices).map(([a, b]) => [a.toLowerCase(), String(b)]));
      }
      if (f.other) fields[k].other = String(f.other);
    }
    return {
      name: String(t.name || '未命名範本'),
      header: String(t.header || ''),
      footer: String(t.footer || ''),
      headerSeparator: typeof t.headerSeparator === 'string' ? t.headerSeparator : '\n\n',
      sectionFormat: typeof t.sectionFormat === 'string' ? t.sectionFormat : '【{title}】\n{content}',
      separator: typeof t.separator === 'string' ? t.separator : '\n\n',
      skipEmpty: t.skipEmpty !== false,
      emptyText: typeof t.emptyText === 'string' ? t.emptyText : '（無）',
      fields,
      sections,
    };
  }

  function defaultConfig() {
    return {
      version: CONFIG_VERSION,
      template: normalizeTemplate(DEFAULT_TEMPLATE),
      rules: clone(DEFAULT_RULES),
      clip: clone(DEFAULT_CLIP),
      codes: clone(RtCodes.DEFAULT_CODES),
      dxSites: DEFAULT_DX_SITES,
      comorbidOptions: DEFAULT_COMORBID,
      staging: '', // 空白 = 用內建分期表（staging.js）
      refdata: '', // 空白 = 用內建 OAR／Toxicity／MO 資料（refdata.js）
      keywords: [],
      settings: clone(DEFAULT_SETTINGS),
    };
  }

  /** 把讀到的設定與預設值合併；任何欄位壞掉就退回預設 */
  function mergeConfig(saved) {
    const base = defaultConfig();
    if (!saved || typeof saved !== 'object') return base;
    let template = base.template;
    try {
      if (saved.template && !isUntouchedV1Template(saved)) template = normalizeTemplate(saved.template);
    } catch (e) { /* 保留預設 */ }
    // 0.2.0 存過的 RT 範本補上自動文句
    if ((saved.version || 1) < 3 && template.name === 'RT initial note') {
      const h = template.sections.find((s) => s.id === 'history');
      if (h && !h.auto && !h.default && template.sections.some((s) => s.id === 'dx')) h.auto = HISTORY_AUTO_V3;
    }
    // 0.5.x 以前的 RT 範本：補上性別、Exam 分格、Indication 小欄位；使用者改過的部分不動
    if ((saved.version || 1) < 4 && template.name === 'RT initial note') {
      const get = (id) => template.sections.find((s) => s.id === id);
      const [h, exam, ind] = [get('history'), get('exam'), get('indication')];
      template.fields = { ...clone(DEFAULT_FIELDS), ...template.fields };
      if (h && h.auto === HISTORY_AUTO_V3) h.auto = HISTORY_AUTO_V4;
      if (exam && exam.itemPrefix === '*' && !exam.default) Object.assign(exam, { multi: 2, placeholder: EXAM_HINT });
      if (ind && !ind.auto && !ind.default && get('plan')) Object.assign(ind, { auto: INDICATION_AUTO_V4, attachTo: 'plan' });
    }
    let rules = Array.isArray(saved.rules) ? saved.rules : base.rules;
    // 0.6.x 以前：Exam 開啟報告裁切，並補上報告表頭的遮蔽規則（不動使用者原有的規則）
    if ((saved.version || 1) < 5) {
      const exam = template.name === 'RT initial note' && template.sections.find((s) => s.id === 'exam' && s.multi);
      if (exam) {
        Object.assign(exam, { clip: true, sort: 'asc' });
        if (/^每格貼一項檢查/.test(exam.placeholder)) exam.placeholder = EXAM_HINT;
      }
      rules = [...rules, ...base.rules.filter((r) => r.id.startsWith('report-') && !rules.some((x) => x.id === r.id))];
    }
    // 0.8.0 以前：補上內文完整姓名的規則（不動使用者原有的規則）
    if ((saved.version || 1) < 9) {
      rules = [...rules, ...base.rules.filter((r) => NAME_RULES_V9.includes(r.id) && !rules.some((x) => x.id === r.id))];
    }
    // 0.7.x 以前：Brief History 等縮成一行，Dx、Plan 的輸入框移到最上面
    if ((saved.version || 1) < 7 && template.name === 'RT initial note' && template.sections.every((s) => !s.order)) {
      for (const s of template.sections) {
        if (s.attachTo) continue;
        if (['history', 'presentation'].includes(s.id)) s.rows = 1;
        if (['dx', 'plan'].includes(s.id)) s.top = true;
      }
    }
    // 0.8.3 以前的 RT 範本：Brief History 改為自動（年齡、性別、共病、病史）、Initial presentation 移到最上面、
    // Dx 與 PE 一行高、Exam 移到 Plan 下方、Indication 改為 Intent 或代碼的 Indication；使用者改過的部分不動
    if ((saved.version || 1) < 11 && template.name === 'RT initial note') {
      const get = (id) => template.sections.find((s) => s.id === id);
      const [h, pres, ind, dx, plan, exam, pe] = ['history', 'presentation', 'indication', 'dx', 'plan', 'exam', 'pe'].map(get);
      const f = template.fields;
      if (h && pres && [HISTORY_AUTO_V4, HISTORY_AUTO_V3].includes(h.auto)) {
        Object.assign(h, { auto: HISTORY_AUTO, attachTo: 'presentation', rows: 0, placeholder: '' });
        for (const k of ['comorbid', 'pmh']) if (!f[k]) f[k] = clone(DEFAULT_FIELDS[k]);
      }
      if (ind && ind.auto === INDICATION_AUTO_V4) {
        ind.auto = INDICATION_AUTO;
        if (f.timing && f.timing.label === 'd/a/n') delete f.timing;
      }
      if (f.intent && f.intent.label === 'Indication c/p') f.intent.label = 'Intent c/p';
      if (dx && !dx.multi && dx.rows === 0) dx.rows = 1;
      if (pe && pe.rows === 0) pe.rows = 1;
      if (template.sections.every((s) => !s.order)) {
        [[pres, 1], [dx, 2], [plan, 3], [exam, 4], [pe, 9]].forEach(([s, n]) => { if (s) { s.order = n; s.top = false; } });
      }
      if (dx && /^診斷、分期、risk group$/.test(dx.placeholder)) dx.placeholder = '診斷、分期、risk group（可用左上的部位選單帶入）';
    }
    // 0.8.5 以前：Exam 移到獨立分頁，主分頁不用上下捲動
    if ((saved.version || 1) < 13 && template.name === 'RT initial note' && template.sections.every((s) => !s.tab)) {
      const exam = template.sections.find((s) => s.id === 'exam');
      if (exam) exam.tab = 'Exam';
    }
    if ((saved.version || 1) < 13 && template.name === 'RT initial note') {
      const plan = template.sections.find((s) => s.id === 'plan');
      if (plan && !plan.rows && !plan.multi) plan.rows = 3; // Plan 固定 3 行高，主分頁不用捲動
    }
    // 0.9.5 以前：Plan 的 Intent c/p 改成勾選 根治／緩和（使用者改過的不動）
    if ((saved.version || 1) < 19 && template.fields.intent && template.fields.intent.label === 'Intent c/p' && !template.fields.intent.choices &&
      JSON.stringify(template.fields.intent.map) === JSON.stringify(DEFAULT_FIELDS.intent.map)) {
      Object.assign(template.fields.intent, { label: DEFAULT_FIELDS.intent.label, choices: clone(DEFAULT_FIELDS.intent.choices) });
    }
    // 0.8.6 以前：性別改成勾選 男／女／其它（使用者改過的不動）
    if ((saved.version || 1) < 14 && template.fields.sex && template.fields.sex.label === '性別 m/f' && !template.fields.sex.choices) {
      const sex = template.fields.sex;
      Object.assign(sex, { label: DEFAULT_FIELDS.sex.label, choices: clone(DEFAULT_FIELDS.sex.choices), other: DEFAULT_FIELDS.sex.other });
    }
    // 0.9.2 以前：Exam 預設由新到舊，改為由舊到新（使用者 2026-12-15 指定）
    if ((saved.version || 1) < 18 && template.name === 'RT initial note') {
      const exam = template.sections.find((s) => s.id === 'exam');
      if (exam && exam.sort === 'desc') exam.sort = 'asc';
    }
    let codes = Array.isArray(saved.codes) ? saved.codes.filter((x) => x && x.code) : base.codes;
    // 0.8.x 以前：代碼表更新（2026-12），沒改過的代碼換新、補上新代碼
    // 0.8.3：適應症引用改成只寫試驗名
    // 0.8.4：多種 regimen 改成每行一種
    // 0.8.9：攝護腺高風險改 45/68Gy、加 PCS5；0.8.10：prodef 文字精簡、prohr 加 45/75.6Gy
    // 0.9.3：多劑量改由高到低（如 48/43.2Gy in 24fx），target 順序跟著反轉
    // 0.9.16：錯字、bmwb／proop 的待核對、ESOPEC、54Gy BID（Yu）、6 組 ICD10
    if (Array.isArray(saved.codes) && (saved.version || 1) < 24) codes = RtCodes.upgradeCodes(codes, saved.version).codes;
    const c = clone(saved.clip || null);
    // 0.7.0 存過的裁切規則補上陽性判斷
    if (c && Array.isArray(c.rules) && saved.version < 6) {
      for (const r of c.rules) if (r.findings === undefined) r.findings = (base.clip.rules.find((x) => x.id === r.id) || {}).findings || '';
    }
    // 0.8.7 以前：新報告格式（核醫、乳房超音波表單、手術病理）的裁切，表頭英文姓名與證書字號的遮蔽；只換沒改過的預設
    if ((saved.version || 1) < 15) {
      rules = rules.map((r) => {
        const def = base.rules.find((x) => x.id === r.id);
        const old = { 'report-staff': OLD_V14.staff, 'report-license': OLD_V14.license }[r.id];
        return def && old && r.pattern === old ? { ...r, pattern: def.pattern } : r;
      });
      if (c && Array.isArray(c.rules)) {
        const get = (id) => c.rules.find((r) => r.id === id);
        const baseRule = (id) => clone(base.clip.rules.find((r) => r.id === id));
        const img = get('imaging');
        if (img && img.title === OLD_V14.imagingTitle) img.title = baseRule('imaging').title;
        const path = get('pathology');
        if (path && path.sections && path.sections[0] && path.sections[0].to === OLD_V14.pathologyTo) path.sections[0].to = PATH_DX_END;
        if (c.words && c.words.boiler === OLD_V14.boiler) c.words.boiler = base.clip.words.boiler;
        const at = path ? c.rules.indexOf(path) : c.rules.length;
        if (!get('pathology-op')) c.rules.splice(at, 0, baseRule('pathology-op'));
        if (!get('breast-sono')) c.rules.splice(c.rules.indexOf(path) + 1 || c.rules.length, 0, baseRule('breast-sono'));
      }
    }
    // 0.9.24 以前：手術病理多留生物標記與治療反應、大體描述不再因 margin 被留下；補上簽核欄、床號與單號的遮蔽規則
    if ((saved.version || 1) < 21) {
      rules = [...rules, ...base.rules.filter((r) => RULES_V21.includes(r.id) && !rules.some((x) => x.id === r.id))];
      const op = c && Array.isArray(c.rules) && c.rules.find((r) => r.id === 'pathology-op');
      const oldKeep = [String.raw`\b[yr]{0,2}pT(?:[0-4x]|is)[a-d]?[^a-z]*N[0-3x]`, ...PATH_SYNOPTIC_V20];
      if (op && JSON.stringify(op.keep) === JSON.stringify(oldKeep)) op.keep = clone(base.clip.rules.find((r) => r.id === 'pathology-op').keep);
    }
    // 0.9.39 以前：影像規則改成只留結論（使用者沒設定過這個選項才開）
    if ((saved.version || 1) < 23 && c && Array.isArray(c.rules)) {
      const img = c.rules.find((r) => r.id === 'imaging');
      if (img && img.conclusionOnly === undefined) img.conclusionOnly = true;
    }
    // 0.9.38 以前：補上病理表頭「收件日」後的醫師姓名規則（只補新規則，放在 report-staff 後面）
    if ((saved.version || 1) < 22) {
      rules = rules.slice();
      for (const id of RULES_V22) {
        if (rules.some((x) => x.id === id)) continue;
        const r = clone(base.rules.find((x) => x.id === id));
        const at = rules.findIndex((x) => x.id === (id === RULES_V22[0] ? 'report-staff' : RULES_V22[0]));
        if (at >= 0) rules.splice(at + 1, 0, r); else rules.push(r);
      }
    }
    return {
      version: CONFIG_VERSION,
      template,
      rules,
      clip: c && Array.isArray(c.rules) && Array.isArray(c.noise) ? { ...base.clip, ...c, words: { ...base.clip.words, ...c.words } } : base.clip,
      codes,
      dxSites: typeof saved.dxSites === 'string' ? saved.dxSites : base.dxSites,
      comorbidOptions: typeof saved.comorbidOptions === 'string' ? saved.comorbidOptions : base.comorbidOptions,
      staging: typeof saved.staging === 'string' ? saved.staging : '',
      refdata: typeof saved.refdata === 'string' ? saved.refdata : '',
      keywords: Array.isArray(saved.keywords) ? saved.keywords.filter((k) => k && k.text) : [],
      settings: {
        ...base.settings,
        ...(saved.settings || {}),
        roster: { by: String(((saved.settings && saved.settings.roster) || {}).by || '') }, // 舊版存的 VS 不再沿用
        llm: { ...base.settings.llm, ...((saved.settings && saved.settings.llm) || {}) },
      },
    };
  }

  return {
    CONFIG_VERSION,
    DEFAULT_RULES,
    DEFAULT_CLIP,
    DEFAULT_TEMPLATE,
    DEFAULT_SETTINGS,
    DEFAULT_DX_SITES,
    DEFAULT_COMORBID,
    parseDxSites,
    defaultConfig,
    mergeConfig,
    normalizeTemplate,
    makeId,
    clone,
  };
});
