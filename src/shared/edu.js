/*
 * 病解（向病人說明放射治療流程）的內容與圖片對應。
 * 圖片是開發時事先畫好、打包在程式裡的卡通圖（src/assets/edu/*.webp）；使用時只依 Dx 挑圖，不連網、不送出任何資料。
 * 瀏覽器與 Node 測試共用（UMD）。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Edu = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** 步驟一的子步驟（依序：模具 → 定位線 → 定位前準備 → 電腦斷層） */
  const SIM_STEPS = [
    { id: 'fix', title: '模具製作', text: '先做一個專屬的模具，讓每次治療都躺在同一個位置。模具做好後會保留到療程結束。' },
    { id: 'marks', title: '畫定位線', text: '依牆上的雷射光，在皮膚上畫小十字與線條。療程中請盡量保留，不要洗掉；變淡請告知技術師補畫。' },
    { id: 'prep', title: '定位前準備', text: '依治療部位，電腦斷層前可能需要以下準備：' },
    { id: 'ct', title: '電腦斷層', text: '躺在模具上做電腦斷層，用來規劃治療範圍。過程約 10–20 分鐘，不會痛，請放鬆、保持不動。' },
  ];

  /** 電腦斷層之外另外安排的 MRI 模擬定位（勾選後出現圖示） */
  const MRSIM = { title: 'MR-sim（MRI 模擬定位）', img: 's1-mrsim', text: '有些部位會再做一次 MRI 模擬定位：由技術師帶著您和您的專屬模具，到放射科做磁振造影，讓腫瘤和周圍器官看得更清楚，再和電腦斷層影像合在一起規劃。進 MRI 前要取下身上所有金屬物品。' };

  /** 模具：面罩（頭頸、腦部）或發泡塑形模 Alpha Cradle（其他部位） */
  const FIXATION = {
    mask: { title: '面罩（mask）', img: 's1-mask', text: '溫熱軟化的網狀面罩貼著臉型塑形，口鼻處挖空，可以正常呼吸；冷卻後變硬即完成。' },
    mold: { title: '塑形模具（mold）', img: 's1-mold', text: '在身體周圍放入發泡材料（Alpha Cradle），材料膨脹後貼合身形並變硬，成為專屬的固定模具。' },
  };

  /** 定位前準備（在電腦斷層前），使用者勾選後出現圖示 */
  const TECHNIQUES = [
    { id: 'fullbladder', title: '漲尿', img: 't-fullbladder', text: '先去小便、排空膀胱後再喝水、憋尿，讓膀胱漲起來，把小腸推離治療範圍。每次治療前也要依同樣方式喝水。' },
    { id: 'emptybladder', title: '排空膀胱', img: 't-emptybladder', text: '定位前請先去小便，把膀胱排空。' },
    { id: 'emptyrectum', title: '排空直腸', img: 't-emptyrectum', text: '來醫院定位前，請先在家裡排便；有需要時醫師會開軟便塞劑。' },
    { id: 'breath', title: '呼吸調控', img: 't-breath', text: '胸前放一個呼吸感測器，依指示吸氣後閉氣或規律呼吸，讓腫瘤位置在治療時保持穩定。' },
    { id: 'rectalmarker', title: 'Rectal marker', img: 't-rectalmarker', text: '定位時在肛門放入一條細軟的標記管，讓電腦斷層看清楚直腸的位置；做完就拿出來。' },
    { id: 'oralcontrast', title: '喝顯影劑', img: 't-oralcontrast', text: '定位前喝下顯影劑，讓腸胃道在電腦斷層上看得更清楚。' },
    { id: 'ivcontrast', title: '靜脈注射顯影劑', img: 't-ivcontrast', text: '從手臂靜脈打顯影劑，讓血管與腫瘤看得更清楚；打的時候可能會覺得全身溫熱，是正常的。' },
  ];

  /** 步驟二：依癌別挑解剖圖（由上往下第一個符合的） */
  const ANATOMY = [
    { id: 'brain', title: '腦部', img: 'a-brain', re: /\b(?:brain|cerebr|cerebell|glio|astrocyt|oligodendro|meningioma|medulloblast|ependym|intracranial|\bCNS\b)/i },
    { id: 'headneck', title: '頭頸部', img: 'a-headneck', re: /nasopharyn|\bNPC\b|oral|tongue|bucca|gingiv|mouth|lip\b|palate|oro-?pharyn|tonsil|hypopharyn|p[iy]riform|laryn|glott|parotid|salivary|sinonasal|nasal|maxill|ethmoid|thyroid|head and neck|\bH&N\b/i },
    { id: 'breast', title: '乳房', img: 'a-breast', re: /breast|\bDCIS\b/i },
    { id: 'thorax', title: '胸腔', img: 'a-thorax', re: /lung|\bNSCLC\b|\bSCLC\b|thym|mesothelioma|pleura|esophag|mediastin/i },
    { id: 'abdomen', title: '上腹部', img: 'a-abdomen', re: /liver|hepat|\bHCC\b|gastric|stomach|pancrea|biliary|cholangio|gallbladder|kidney|renal/i },
    { id: 'pelvis-f', title: '骨盆腔（女性）', img: 'a-pelvis-f', re: /cervi[cx]|endometri|uter|ovar|vulv|vagin/i },
    { id: 'pelvis-m', title: '骨盆腔（男性）', img: 'a-pelvis-m', re: /prostat|testi|seminoma|penil|penis/i },
    { id: 'pelvis', title: '骨盆腔', img: '', re: /rect|anal\b|anus|bladder|urothel|colon|sigmoid/i }, // 依性別選男／女
    { id: 'bone', title: '骨骼與脊椎', img: 'a-bone', re: /bone|spine|spinal|vertebra|cord compression|\bMSCC\b|myeloma|plasmacytoma/i },
    { id: 'lymph', title: '淋巴系統', img: 'a-lymph', re: /lymphoma|hodgkin|\bDLBCL\b|follicular|marginal zone|\bMALT\b/i },
  ];
  const EXAMPLE = { id: 'example', title: '放射治療計畫（範例）', img: 's2-example' };

  /** 依 Dx（與性別 m／f）挑解剖圖；沒有 Dx 或對不上 → 放療範例圖 */
  function anatomyFor(dx, sex) {
    const text = String(dx || '');
    if (!text.trim()) return EXAMPLE;
    // 轉移：腦轉移看腦、骨轉移看骨（寫在原發癌別之前判斷）
    if (/(?:brain|cerebral|intracranial)\s+met|metasta\w*\s+(?:to\s+(?:the\s+)?)?brain/i.test(text)) return ANATOMY[0];
    if (/(?:bone|spin\w*|vertebra\w*)\s+met|metasta\w*\s+(?:to\s+(?:the\s+)?)?(?:bone|spine)|cord compression|\bMSCC\b/i.test(text)) return ANATOMY.find((a) => a.id === 'bone');
    const a = ANATOMY.find((x) => x.re.test(text));
    if (!a) return EXAMPLE;
    if (a.id !== 'pelvis') return a;
    const f = /^(?:f|女|female)/i.test(String(sex || '').trim());
    return ANATOMY.find((x) => x.id === (f ? 'pelvis-f' : 'pelvis-m'));
  }

  /** 預設模具：頭頸與腦部用面罩，其他用塑形模具 */
  function fixationFor(dx) {
    const a = anatomyFor(dx);
    return a.id === 'brain' || a.id === 'headneck' ? 'mask' : 'mold';
  }

  const PLAN = {
    img: 's2-example',
    text: '醫師與物理師依定位的電腦斷層，在電腦上規劃治療範圍與劑量，讓腫瘤得到足夠劑量、周圍正常器官盡量避開。可以在圖上畫出這次的治療範圍。',
    wait: '等待時間以主治醫師說明為主',
  };

  const TREAT = {
    img: 's3-linac',
    text: '躺在直線加速器的治療床上，用定位時做的模具固定身體，技術師用雷射光對準身上的定位線，確認位置後才開始治療。',
    igrt: { title: 'IGRT 影像導引（自費）', img: 's3-cbct', text: '治療前先做錐狀射束電腦斷層（CBCT），由醫師在治療室外與定位影像比對，確認位置準確後再治療。' },
    notes: ['一次治療時間通常 < 10 分鐘', '治療期間每 1–2 週門診一次'],
  };

  /** 所有用到的圖檔名（打包與離線快取用） */
  const IMAGES = [...new Set([
    ...Object.values(FIXATION).map((x) => x.img), 's1-marks', 's1-ct', MRSIM.img,
    ...TECHNIQUES.map((x) => x.img), ...ANATOMY.map((x) => x.img).filter(Boolean), EXAMPLE.img, PLAN.img, TREAT.img, TREAT.igrt.img,
  ])];

  return { SIM_STEPS, MRSIM, FIXATION, TECHNIQUES, ANATOMY, EXAMPLE, PLAN, TREAT, IMAGES, anatomyFor, fixationFor };
});
