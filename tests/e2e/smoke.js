'use strict';
/*
 * 實機測試（Electron）：用虛構資料操作桌面版畫面並截圖。
 *   npm run smoke            截圖存到系統暫存資料夾 medrec-smoke/（結尾會印出路徑）
 *   OUT=/某資料夾 npm run smoke
 * 換掉 userData（不碰使用者設定）、關閉時的對話框自動回答、不開任何真實檔案。
 * 只用虛構姓名與病歷號；不可在這裡放真實病歷。
 */
const { app, BrowserWindow, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

const ROOT = path.join(__dirname, '..', '..');
const OUT = process.env.OUT || path.join(os.tmpdir(), 'medrec-smoke');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
// 先清掉前幾次留下的測試 userData（Chromium 關閉時可能又寫回少量檔案，結束時刪不乾淨）
for (const d of fs.readdirSync(os.tmpdir())) if (d.startsWith('medrec-smoke-ud-')) fs.rmSync(path.join(os.tmpdir(), d), { recursive: true, force: true });
const UD = fs.mkdtempSync(path.join(os.tmpdir(), 'medrec-smoke-ud-'));
app.setPath('userData', UD);
// 結束時刪掉這次的 userData（只有虛構資料，但不留暫存）；app.exit 不會觸發 process 的 exit 事件，所以包一層
const realExit = app.exit.bind(app);
app.exit = (code) => { try { fs.rmSync(UD, { recursive: true, force: true }); } catch (e) { /* 略過 */ } realExit(code); };
let closeDetail = '';
let closeChoice = 1;
dialog.showMessageBoxSync = (w, o) => { closeDetail = ((o || w) && (o || w).detail) || ''; return closeChoice; }; // 關閉時「仍要關閉」，並記下對話框列出的內容
dialog.showMessageBox = async () => ({ response: 0 });
const SAVED = path.join(UD, 'saved.xlsx');
dialog.showSaveDialog = async () => ({ canceled: false, filePath: SAVED }); // 存檔視窗：存到測試用資料夾
require(path.join(ROOT, 'src/main/main.js'));
// 外部連結：不真的開瀏覽器，只記下網址
const opened = [];
require('electron').shell.openExternal = async (u) => { opened.push(u); };
// 剪貼簿：不動使用者真正的剪貼簿，只記下最後一次複製的文字
let lastCopied = null;
require('electron').clipboard.writeText = (t) => { lastCopied = String(t); };
const Xlsx = require(path.join(ROOT, 'src/main/xlsx.js'));

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok: !!ok });
  console.log((ok ? '  ✓ ' : '  ✗ ') + name + (ok || detail === undefined ? '' : '  → ' + JSON.stringify(detail)));
};

// 畫面操作的小工具（在頁面裡執行）
const HELPERS = `
  window.__t = {
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    setText(sel, v) { const n = document.querySelector(sel); n.value = v; n.dispatchEvent(new Event('input', { bubbles: true })); },
    pick(sel, v) { const n = document.querySelector(sel); n.value = v; n.dispatchEvent(new Event('change', { bubbles: true })); },
    key(k, o) { document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...(o || {}) })); },
    rect(sel) { const n = document.querySelector(sel); return n ? n.getBoundingClientRect().toJSON() : null; },
    // 選檔：不開對話框，直接給一份虛構的檔案
    nextFile: null,
  };
  const click = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function () {
    if (this.type === 'file' && window.__t.nextFile) {
      const dt = new DataTransfer();
      dt.items.add(window.__t.nextFile);
      window.__t.nextFile = null;
      this.files = dt.files;
      this.dispatchEvent(new Event('change'));
      return;
    }
    return click.call(this);
  };
  true;
`;

const SUMMARY = 'Brief History:\nA 66-year-old female patient with left breast invasive ductal carcinoma\nInitial presentation:\nPalpable left breast mass for 2 months.\nPE:\nECOG:1\nExam:\n* 2026/11/02 Breast sono: 2.1 cm mass\n* 2026/11/10 Chest CT: no distant metastasis\nDx:\nleft breast invasive ductal carcinoma, cT2N0M0, stage IIA\nIndication:\ncurative RT\nPlan:\n40Gy in 15fx to left whole breast';
const FAKE = [
  { date: '2026-12-01', mrn: '1001', name: '王小明', vs: '陳VS', icd9: '174', icd10: 'C50.4', age: '66', prm: 'P', summary: SUMMARY, dx: 'Dx:\nleft breast invasive ductal carcinoma, cT2N0M0, stage IIA', plan: '40Gy in 15fx to left whole breast', intent: 'C', by: 'T1', sex: '女' },
  { date: '2026-12-02', mrn: '1002', name: '李大同', vs: '林VS', icd9: '185', icd10: 'C61', age: '72', prm: 'P', summary: SUMMARY.replace(/left breast invasive ductal carcinoma/g, 'prostate adenocarcinoma'), dx: 'Dx:\nprostate adenocarcinoma, cT3aN0M0', plan: '70Gy in 28fx to prostate + SV', intent: 'C', by: 'T1', sex: '男' },
];

app.whenReady().then(async () => {
  await wait(2500);
  const win = BrowserWindow.getAllWindows()[0];
  const consoleErrors = [];
  win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 3) consoleErrors.push(e.message); });
  const js = (code) => win.webContents.executeJavaScript(code);
  const shot = async (name) => fs.writeFileSync(path.join(OUT, name + '.png'), (await win.webContents.capturePage()).toPNG());
  const size = async (w, h) => { win.setContentSize(w, h); await wait(400); };
  await js(HELPERS);

  try {
    console.log('版面');
    await size(1440, 920);
    const scroll = await js(`({ doc: document.scrollingElement.scrollHeight - innerHeight, body: document.body.scrollHeight - innerHeight })`);
    check('1440×920 主分頁整頁不用捲動', scroll.doc <= 0 && scroll.body <= 0, scroll);
    await shot('01-main-1440');

    console.log('去識別化');
    await js(`__t.setText('textarea[data-id=presentation]', '病歷號：AB123456 王小明先生，left breast mass')`);
    await wait(400);
    const out = await js(`document.querySelector('#output').textContent`);
    check('病歷號不出現在輸出', !out.includes('AB123456'));

    console.log('部位 → 癌別 → 自動開分期');
    // 預設選單：Breast | Breast | breast invasive ductal carcinoma（第一項）
    await js(`window.confirm = () => true; __t.pick('.dx-site', 'Breast'); __t.pick('.dx-item', '0')`);
    await wait(300);
    const sideUi = await js(`({ shown: !document.querySelector('.dx-side').hidden, focused: document.activeElement === document.querySelector('.dx-side'), pop: !!document.querySelector('.staging-pop') })`);
    check('成對器官：先出現側別選單（分期還沒開）', sideUi.shown && sideUi.focused && !sideUi.pop, sideUi);
    await js(`__t.pick('.dx-side', 'left')`);
    await wait(400);
    check('選側別後 Dx 開頭是 left breast', /^left breast invasive ductal carcinoma/.test(await js(`document.querySelector('textarea[data-id=dx]').value`)));
    await shot('02-dx-side-staging');
    const popOpen = await js(`!!document.querySelector('.staging-pop')`);
    check('選完癌別自動打開分期視窗', popOpen);
    check('分期視窗的癌別是 Breast', (await js(`document.querySelector('[data-staging=site]').value`)) === 'breast');
    check('打開時焦點在視窗內', await js(`document.querySelector('.staging-pop').contains(document.activeElement)`));

    console.log('分期視窗：大小與鍵盤');
    for (const [w, h] of [[1440, 920], [1280, 760]]) {
      await size(w, h);
      for (const pre of ['c', 'p', 'yp']) {
        await js(`__t.pick('[data-staging=prefix]', '${pre}')`);
        await wait(300);
        const r = await js(`({ apply: __t.rect('[data-staging=apply]'), head: __t.rect('.staging-head'), vh: innerHeight })`);
        check(`${w}×${h} ${pre}：標題與「帶入 Dx」都在畫面內`, r.apply.bottom <= r.vh && r.head.top >= 0, r);
        if (pre === 'p') await shot(`02-staging-${w}-p`);
      }
    }
    await size(1440, 920);
    await js(`__t.pick('[data-staging=prefix]', 'c')`);
    // Tab 循環：最後一個 → 第一個
    const cyc = await js(`(() => {
      const pop = document.querySelector('.staging-pop');
      const f = [...pop.querySelectorAll('input, select, button')].filter((n) => !n.disabled && !n.hidden && n.offsetParent !== null);
      f.at(-1).focus(); __t.key('Tab');
      const a = document.activeElement === f[0];
      f[0].focus(); __t.key('Tab', { shiftKey: true });
      return a && document.activeElement === f.at(-1);
    })()`);
    check('Tab／Shift+Tab 在視窗內循環', cyc);
    await js(`for (const k of ['T2', 'N0', 'M0']) document.querySelector('.staging-pop input[value="' + k + '"]').click();
      document.querySelector('.staging-pop input[value="T2"]').focus(); __t.key('Enter')`);
    await wait(400);
    const dx = await js(`document.querySelector('textarea[data-id=dx]').value`);
    check('Enter 帶入 Dx（cT2N0M0、stage IIA）', /cT2N0M0/.test(dx) && /stage IIA/.test(dx) && !(await js(`!!document.querySelector('.staging-pop')`)), dx);
    await js(`document.querySelector('.staging-btn').click()`);
    await wait(200);
    await js(`__t.key('Escape')`);
    await wait(200);
    check('Esc 關閉、焦點回到「分期」按鈕', await js(`!document.querySelector('.staging-pop') && document.activeElement === document.querySelector('.staging-btn')`));

    console.log('換癌別保留左右、Plan 劑量寫法');
    await js(`__t.pick('.dx-site', 'Thorax'); __t.pick('.dx-item', '0')`);
    await wait(300);
    const lung = await js(`document.querySelector('textarea[data-id=dx]').value`);
    check('換成另一個成對器官保留側別、去掉乳癌分期', /^left lung adenocarcinoma/.test(lung) && !/stage|cT2/.test(lung), lung);
    await js(`document.querySelector('.staging-pop') && document.querySelector('.staging-pop .btn:not(.btn-primary)').click()`);
    await js(`__t.setText('textarea[data-id=plan]', '45/68Gy in 25 fx to pelvic LN/prostate')`);
    await wait(300);
    const lint = await js(`({ shown: !document.querySelector('[data-lint=plan]').hidden, text: document.querySelector('[data-lint=plan]').textContent })`);
    check('Plan 劑量寫法提示出現', lint.shown && /由高到低/.test(lint.text) && /不留空格/.test(lint.text), lint);
    await shot('04-dose-lint');
    await js(`document.querySelector('[data-lint-fix=plan]').click()`);
    await wait(300);
    const fixed = await js(`({ v: document.querySelector('textarea[data-id=plan]').value, hidden: document.querySelector('[data-lint=plan]').hidden })`);
    check('按「修正」→ 68/45Gy in 25fx to prostate/pelvic LN，提示消失', fixed.v === '68/45Gy in 25fx to prostate/pelvic LN' && fixed.hidden, fixed);
    const scroll2 = await js(`document.scrollingElement.scrollHeight - innerHeight`);
    check('有提示與側別時 1440×920 仍不用捲動', scroll2 <= 0, scroll2);
    await js(`__t.setText('textarea[data-id=plan]', '')`);

    console.log('無分期的癌別不自動開');
    // 預設選單：Metastasis | Bone | bone metastasis（第一項）
    const meta = await js(`__t.pick('.dx-site', 'Metastasis'); __t.pick('.dx-item', '0'); document.querySelector('textarea[data-id=dx]').value`);
    await wait(400);
    check('轉移類癌別不自動開分期', /bone metastasis/.test(meta) && !(await js(`!!document.querySelector('.staging-pop')`)), meta);

    console.log('整理中名單 ⇄ 展示名單');
    await js(`__t.setText('[data-roster=mrn]', '9001'); __t.setText('[data-roster=name]', '張三豐'); __t.setText('textarea[data-id=plan]', '8Gy in 1fx to T10')`);
    await wait(300);
    await js(`document.querySelector('#btnRosterAdd').click()`);
    await wait(300);
    await js(`document.querySelector('#btnPresent').click()`);
    await wait(500);
    const r1 = await js(`({ src: document.querySelector('#pvFile').textContent, name: document.querySelector('.pv-name').textContent, tag: (document.querySelector('.pv-tag') || {}).textContent, dx: document.querySelector('.pv-row.top .pv-text').textContent })`);
    check('沒開 Excel：展示整理中名單，標「未匯出」', /整理中名單/.test(r1.src) && /1 位/.test(r1.src) && r1.name === '張○豐' && r1.tag === '未匯出' && /bone metastasis/.test(r1.dx), r1);
    await js(`document.querySelector('#pvClose').click()`);
    await js(`__t.setText('textarea[data-id=plan]', '30Gy in 10fx to T10')`);
    await wait(200);
    await js(`document.querySelector('#btnRosterShow').click()`);
    await wait(500);
    const r2 = await js(`({ tag: (document.querySelector('.pv-tag') || {}).textContent, plan: document.querySelectorAll('.pv-row.top .pv-text')[1].textContent, pos: document.querySelector('.pv-pos').textContent })`);
    check('整理頁「展示這位」：預覽目前內容（未加入名單）', r2.tag === '預覽（尚未加入名單）' && /30Gy in 10fx/.test(r2.plan) && /1 \/ 2/.test(r2.pos), r2);
    await js(`document.querySelector('#pvClose').click()`);
    await wait(200);
    await js(`document.querySelector('#btnPresent').click()`);
    await wait(300);
    check('關掉後預覽消失', /1 \/ 1/.test(await js(`document.querySelector('.pv-pos').textContent`)));
    await js(`document.querySelector('#pvClose').click()`);

    console.log('展示名單');
    const buf = (await Xlsx.addPatients(null, FAKE)).buffer;
    await js(`__t.nextFile = new File([Uint8Array.from(atob('${buf.toString('base64')}'), (c) => c.charCodeAt(0))], 'fake.xlsx'); document.querySelector('#btnPresent').click()`);
    await wait(300);
    await js(`document.querySelector('#pvOpen').click()`);
    await wait(500);
    const ask = await js(`(() => { const d = document.querySelector('dialog.pv-ask[open]'); return d ? [...d.querySelectorAll('button')].map((b) => b.textContent) : null; })()`);
    check('開 Excel 時整理中有病人：詢問合併／先匯出／只展示 Excel', ask && ask.length === 4 && /合併/.test(ask[0]) && /匯出/.test(ask[1]), ask);
    await js(`document.querySelector('dialog.pv-ask button').click()`);
    await wait(800);
    check('合併展示：Excel 2 位＋整理中 1 位', /＋整理中 1 位/.test(await js(`document.querySelector('#pvFile').textContent`)) && /1 \/ 3/.test(await js(`document.querySelector('.pv-pos').textContent`)));
    const pv = await js(`({ shown: !document.querySelector('#present').hidden, text: document.querySelector('#present').innerText })`);
    check('展示名單讀入虛構名單，姓名部分遮蔽', pv.shown && pv.text.includes('王○明') && !pv.text.includes('王小明'), pv.shown);
    const pvScroll = await js(`document.scrollingElement.scrollHeight - innerHeight`);
    check('展示名單 1440×920 整頁不用捲動', pvScroll <= 0, pvScroll);
    await shot('03-present-1440');
    const lay = await js(`(() => { const r = (s) => document.querySelector(s).getBoundingClientRect();
      const top = [...document.querySelectorAll('.pv-row.top .pv-box')].map((b) => b.getBoundingClientRect().width);
      return { ecog: document.querySelector('.pv-ecog').textContent, line: document.querySelector('.pv-line').textContent,
        lineH: r('.pv-line').height, below: r('.pv-brief').top > r('.pv-name').bottom - 2, top,
        exams: document.querySelectorAll('.pv-exam-btn').length, oldPe: [...document.querySelectorAll('.pv-box h3')].some((h) => /^PE$|Initial presentation/.test(h.textContent)) }; })()`);
    check('展示：姓名下方 ECOG＋一行 Initial presentation，Dx：Plan＝1:1，下方是 Exam 選單', /ECOG\s*1/.test(lay.ecog) && /Palpable left breast mass/.test(lay.line) && lay.lineH < 34 && lay.below
      && Math.abs(lay.top[0] - lay.top[1]) < 40 && lay.exams === 2 && !lay.oldPe, lay);
    await js(`document.querySelectorAll('.pv-exam-btn')[1].click()`);
    await wait(300);
    const pop = await js(`(() => { const p = document.querySelector('.pv-pop'); if (!p) return null; const r = p.getBoundingClientRect();
      return { text: p.querySelector('.pv-pop-text').textContent, cover: r.width >= innerWidth - 1 && r.height >= innerHeight - 1, top: document.elementFromPoint(innerWidth / 2, 20) === p }; })()`);
    check('點 Exam 出現暫時視窗擋住其他訊息', pop && /Chest CT/.test(pop.text) && pop.cover && pop.top, pop);
    await shot('03-present-exam-pop');
    await js(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))`);
    await wait(200);
    const prevTxt = await js(`document.querySelector('.pv-pop-text').textContent`);
    await js(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    await wait(200);
    check('暫時視窗內 ← 換上一份、Esc 關閉且不換人', /Breast sono/.test(prevTxt) && !(await js(`!!document.querySelector('.pv-pop')`)) && /1 \//.test(await js(`document.querySelector('.pv-pos').textContent`)), prevTxt);
    await js(`[...document.querySelectorAll('.pv-tab')].find((b) => b.textContent === 'RT initial note').click()`);
    await wait(300);
    const note = await js(`document.querySelector('.pv-note') && document.querySelector('.pv-note').textContent`);
    check('第二頁顯示完整 RT initial note', /Brief History:/.test(note || '') && /Indication:/.test(note || '') && /40Gy in 15fx/.test(note || ''));
    await shot('03-present-note');
    // 修改整理中名單的病人：寫回名單，不算 Excel 的另存
    await js(`[...document.querySelectorAll('.pv-tab')][0].click()`);
    await js(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }))`);
    await wait(300);
    await js(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' }))`);
    await wait(300);
    await js(`(() => { const t = document.querySelectorAll('.pv-edit-text')[1]; t.value = '20Gy in 5fx to T10'; })()`);
    await js(`[...document.querySelectorAll('.pv-foot .btn')].find((b) => b.textContent === '完成修改').click()`);
    await wait(400);
    const r3 = await js(`({ plan: MedRoster.list()[0].p.plan, save: document.querySelector('#pvSave').hidden || !/修改/.test(document.querySelector('#pvSave').textContent), shown: document.querySelectorAll('.pv-row.top .pv-text')[1].textContent })`);
    check('展示中修改整理中名單的病人 → 寫回名單（不進 Excel 另存）', /20Gy in 5fx/.test(r3.plan) && r3.save && /20Gy in 5fx/.test(r3.shown), r3);
    await js(`[...document.querySelectorAll('#pvFile button')].find((b) => /改看整理中名單/.test(b.textContent)).click()`);
    await wait(300);
    check('「改看整理中名單」回到整理中名單', /來源：整理中名單/.test(await js(`document.querySelector('#pvFile').textContent`)) && /1 \/ 1/.test(await js(`document.querySelector('.pv-pos').textContent`)));
    await js(`document.querySelector('#pvClose').click()`);

    console.log('病解分頁');
    const imgsOk = `[...document.querySelectorAll('#eduView img')].every((i) => i.complete && i.naturalWidth > 0)`;
    const eduScroll = `Math.max(document.scrollingElement.scrollHeight - innerHeight, document.querySelector('.inputs').scrollHeight - document.querySelector('.inputs').clientHeight)`;
    await js(`[...document.querySelectorAll('#inputTabs button')].find((b) => b.textContent.includes('病解')).click()`);
    await wait(500);
    const e1 = await js(`({ shown: !document.querySelector('#eduView').hidden, out: getComputedStyle(document.querySelector('.output-panel')).display, mold: document.querySelector('input[name=edu-fix][value=mold]').checked, imgs: ${imgsOk} })`);
    check('病解分頁：全寬、Dx 為骨轉移時預設塑形模具、圖有載入', e1.shown && e1.out === 'none' && e1.mold && e1.imgs, e1);
    await shot('05-edu-1-mold');
    await js(`[...document.querySelectorAll('.edu-sub')][2].click()`);
    await wait(200);
    await js(`for (const v of ['fullbladder', 'emptyrectum', 'rectalmarker']) document.querySelector('.edu-checks input[value=' + v + ']').click()`);
    await wait(500);
    const e2 = await js(`({ n: document.querySelectorAll('.edu-grid .edu-card').length, imgs: ${imgsOk}, scroll: ${eduScroll} })`);
    check('定位前準備勾 3 項 → 出現 3 張圖，1440×920 不用捲動', e2.n === 3 && e2.imgs && e2.scroll <= 0, e2);
    await shot('05-edu-1-prep');
    await js(`[...document.querySelectorAll('.edu-sub')][3].click()`);
    await wait(200);
    const m0 = await js(`document.querySelectorAll('.edu-grid .edu-card').length`);
    await js(`document.querySelector('.edu-igrt input').click()`);
    await wait(500);
    const em = await js(`({ n: document.querySelectorAll('.edu-grid .edu-card').length, text: document.querySelector('#eduView').innerText, badge: [...document.querySelectorAll('.edu-sub')][3].textContent, imgs: ${imgsOk}, scroll: ${eduScroll} })`);
    check('電腦斷層：勾 MR-sim 出現 MRI 圖（技術師帶病人與模具到放射科），不用捲動', m0 === 0 && em.n === 2 && /放射科/.test(em.text) && /＋MR/.test(em.badge) && em.imgs && em.scroll <= 0, { n: em.n, scroll: em.scroll, badge: em.badge });
    await shot('05-edu-1-mrsim');
    await js(`document.querySelectorAll('.edu-step')[1].click()`);
    await wait(500);
    const e3 = await js(`({ alt: document.querySelector('.edu-draw img').alt, wait: document.querySelector('#eduView').innerText.includes('等待時間以主治醫師說明為主'), imgs: ${imgsOk}, scroll: ${eduScroll} })`);
    check('治療計畫：骨轉移 → 骨骼圖，有「等待時間以主治醫師說明為主」，不用捲動', e3.alt === '骨骼與脊椎' && e3.wait && e3.imgs && e3.scroll <= 0, e3);
    // 畫筆
    const drew = await js(`(() => { const c = document.querySelector('.edu-canvas'); const r = c.getBoundingClientRect();
      const ev = (t, x, y) => c.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 1, clientX: r.left + x, clientY: r.top + y }));
      ev('pointerdown', 100, 100); for (let i = 1; i < 20; i++) ev('pointermove', 100 + i * 8, 100 + i * 5); ev('pointerup', 260, 200);
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return { w: c.width, n }; })()`);
    check('治療計畫圖可用畫筆畫範圍', drew.w > 100 && drew.n > 500, drew);
    await shot('05-edu-2-plan');
    await js(`__t.setText('textarea[data-id=dx]', '')`);
    await wait(300);
    await js(`document.querySelectorAll('.edu-step')[1].click()`);
    await wait(400);
    check('沒有 Dx → 治療計畫範例圖', (await js(`document.querySelector('.edu-draw img').alt`)) === '放射治療計畫（範例）');
    for (const [id, name] of [['pelvis-m', '05-edu-2-pelvis-m'], ['pelvis-f', '05-edu-2-pelvis-f'], ['abdomen', '05-edu-2-abdomen']]) {
      await js(`__t.pick('.edu-draw ~ * .edu-select, .edu-select', '${id}')`);
      await wait(700);
      const pv = await js(`({ w: document.querySelector('.edu-draw img').naturalWidth, alt: document.querySelector('.edu-draw img').alt, scroll: ${eduScroll},
        canvas: document.querySelector('.edu-canvas').width })`);
      check('解剖圖 ' + id + '：' + (id === 'abdomen' ? '正常臟器顏色' : '冠狀＋矢狀切面並排') + '，載入且不用捲動', pv.w === (id === 'abdomen' ? 1024 : 2048) && pv.scroll <= 0 && pv.canvas > 100, pv);
      await shot(name);
    }
    await js(`document.querySelectorAll('.edu-step')[2].click()`);
    await wait(300);
    await js(`document.querySelector('.edu-igrt input').click()`);
    await wait(500);
    const e4 = await js(`({ n: document.querySelectorAll('.edu-grid .edu-card').length, text: document.querySelector('#eduView').innerText, imgs: ${imgsOk}, scroll: ${eduScroll} })`);
    check('上機治療：勾 IGRT 出現 CBCT 圖，有 10 分鐘與門診說明，不用捲動', e4.n === 2 && /CBCT/.test(e4.text) && /10 分鐘/.test(e4.text) && /1–2 週門診/.test(e4.text) && e4.imgs && e4.scroll <= 0, { n: e4.n, scroll: e4.scroll });
    await shot('05-edu-3-treat');
    await js(`document.querySelector('#inputTabs button').click()`);
    await wait(300);
    check('回到病歷分頁恢復輸出區', (await js(`getComputedStyle(document.querySelector('.output-panel')).display`)) !== 'none' && (await js(`document.querySelector('#eduView').hidden`)));

    console.log('OAR／Toxicity／MO 參考分頁');
    const refTab = (t) => js(`[...document.querySelectorAll('#inputTabs button')].find((b) => b.textContent.trim() === '${t}').click()`);
    const refScroll = `Math.max(document.scrollingElement.scrollHeight - innerHeight, document.querySelector('.inputs').scrollHeight - document.querySelector('.inputs').clientHeight)`;
    await js(`__t.setText('textarea[data-id=dx]', 'prostate adenocarcinoma, cT2cN0M0')`);
    await wait(200);
    await refTab('OAR');
    await wait(400);
    const navItems = `[...document.querySelectorAll('#refView .ref-nav-item')]`;
    const ref1 = await js(`({ shown: !document.querySelector('#refView').hidden, out: getComputedStyle(document.querySelector('.output-panel')).display,
      active: (document.querySelector('.ref-seg button.active') || {}).textContent, hint: (document.querySelector('.ref-hint') || {}).textContent,
      chips: ${navItems}.map((c) => c.textContent), rows: document.querySelectorAll('.oar-table tbody tr.grp').length, scroll: ${refScroll},
      groups: [...document.querySelectorAll('#refView .ref-nav-group')].map((g) => g.textContent) })`);
    check('OAR 分頁：全寬、依 Dx 帶入攝護腺癌、左側 regimen 清單（含 QUANTEC）、頁面本身不捲動', ref1.shown && ref1.out === 'none' && ref1.active === '攝護腺癌' && /Dx/.test(ref1.hint) && ref1.chips.length === 13 && /QUANTEC/.test(ref1.chips[12]) && /ASTRO/.test(ref1.chips[0]) && ref1.chips.some((c) => /PCS5/.test(c)) && ref1.rows > 3 && ref1.scroll <= 0, ref1);
    check('regimen 依 hypofx → conventional → SBRT 排列、各組 ASTRO 共識在前，QUANTEC 最後', JSON.stringify(ref1.groups) === JSON.stringify(['Hypofractionation', 'Conventional', 'SBRT', '綜論']) && /60 Gy\/20 fx.*ASTRO/.test(ref1.chips[0]) && /74–81 Gy.*ASTRO/.test(ref1.chips[6]) && /78 Gy/.test(ref1.chips[8]) && /SBRT.*ASTRO/.test(ref1.chips[9]), { groups: ref1.groups, chips: ref1.chips });
    await js(`document.querySelector('.oar-table tbody tr.grp button').click()`);
    await wait(300);
    check('ASTRO 表複製只取 primary goal', lastCopied === 'Bladder: V60Gy <5%; V48Gy <25%; V40Gy <50%', lastCopied);
    await js(`${navItems}.find((c) => /CHHiP/.test(c.textContent)).click()`);
    await wait(300);
    await js(`document.querySelector('.oar-table tbody tr.grp button').click()`);
    await wait(300);
    const refCopied = lastCopied;
    const refGroups = await js(`document.querySelectorAll('.oar-table tbody tr.grp').length`);
    check('一個 OAR 一列，複製得到該 OAR 完整限制（每個指標只取一種：optimal 優先，不含來源）', refCopied === 'Rectum: V24.6（41%） <80%; V32.4（54%） <70%; V40.8（68%） <60%; V48.6（81%） <50%; V52.8（88%） <30%; V57（95%） <15%; V60（100%） <3%' && refGroups === 5, { refCopied, refGroups });
    await js(`__t.setText('.bed input[data-k=total]', '60'); __t.setText('.bed input[data-k=fx]', '20')`);
    await wait(300);
    const refBed = await js(`({ ph: document.querySelector('.bed input[data-k=perFx]').placeholder,
      row: [...document.querySelector('.bed-table tr.hl').children].map((c) => c.textContent), n: document.querySelectorAll('.bed-table tbody tr:not(.bed-group)').length })`);
    check('BED 計算器：60 Gy/20 fx → 3 Gy/fx；攝護腺 α/β 1.5 → BED 180.0、EQD2 77.1', refBed.ph === '3.0' && /1\.5/.test(refBed.row[1]) && refBed.row[2] === '180.0' && refBed.row[3] === '77.1' && refBed.n >= 9, refBed);
    opened.length = 0;
    await js(`document.querySelector('.ref-pane-head .ref-link').click()`);
    await wait(400);
    check('來源連結用系統瀏覽器開（https）', opened.length === 1 && /^https:\/\//.test(opened[0]), opened);
    const overlap = await js(`[...document.querySelectorAll('.oar-table td')].filter((c) => c.scrollWidth > c.clientWidth + 1).map((c) => c.textContent)`);
    check('OAR 表格沒有文字超出欄位（限制欄長字會換行）', overlap.length === 0, overlap);
    await shot('08-ref-oar');
    // 所有癌別 × 所有 regimen：表格不溢出、頁面不捲動
    const allOar = await js(`(async () => {
      const bad = []; let n = 0; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const sites = [...document.querySelector('#refView select[aria-label=部位]').options].map((o) => o.value).filter(Boolean);
      for (const s of sites) {
        const ss = document.querySelector('#refView select[aria-label=部位]'); ss.value = s; ss.dispatchEvent(new Event('change')); await sleep(30);
        const cs = [...document.querySelector('#refView select[aria-label=癌別]').options].map((o) => o.value).filter(Boolean);
        for (const c of cs) {
          const cc = document.querySelector('#refView select[aria-label=癌別]'); cc.value = c; cc.dispatchEvent(new Event('change')); await sleep(30);
          const k = document.querySelectorAll('#refView .ref-nav-item').length;
          for (let i = 0; i < k; i++) {
            document.querySelectorAll('#refView .ref-nav-item')[i].click(); await sleep(20); n++;
            const o = [...document.querySelectorAll('.oar-table td')].filter((x) => x.scrollWidth > x.clientWidth + 1);
            const sc = ${refScroll};
            if (o.length || sc > 0) bad.push(c + '#' + i + ':' + (o[0] ? o[0].textContent : 'scroll ' + sc));
          }
        }
      }
      return { n, bad };
    })()`);
    check('所有癌別的 OAR 表（含 NRG 範本）都不溢出、頁面不捲動', allOar.n > 40 && allOar.bad.length === 0, allOar);
    const otherSel = async (group, label) => js(`(async () => {
      const ss = document.querySelector('#refView select[aria-label=部位]'); ss.value = ${JSON.stringify(group)}; ss.dispatchEvent(new Event('change')); await new Promise((r) => setTimeout(r, 50));
      const cc = document.querySelector('#refView select[aria-label=癌別]'); const o = [...cc.options].find((x) => x.textContent.startsWith(${JSON.stringify(label)}));
      cc.value = o.value; cc.dispatchEvent(new Event('change')); await new Promise((r) => setTimeout(r, 80));
      return { groups: [...document.querySelector('#refView select[aria-label=部位]').options].map((x) => x.value).filter(Boolean),
        cancers: [...document.querySelector('#refView select[aria-label=癌別]').options].map((x) => x.textContent),
        hint: (document.querySelector('#refView .ref-hint') || {}).textContent || '', warn: !!document.querySelector('#refView .ref-hint.warn'),
        nav: [...document.querySelectorAll('#refView .ref-nav-item')].map((x) => x.textContent) };
    })()`);
    const o1 = await otherSel('UGI', 'Esophagus');
    check('「其他」選單＝整理頁 Dx 部位與癌別（11 個部位），選食道顯示 NRG 食道表', o1.groups.length === 11 && o1.groups.includes('Heme') && o1.cancers.includes('Stomach（通用）') && o1.nav.some((x) => /NRG 食道/.test(x)) && !o1.warn, o1);
    const o2 = await otherSel('Heme', 'DLBCL');
    check('沒有專屬資料的癌別（DLBCL）顯示通用表並提示', o2.warn && /DLBCL/.test(o2.hint) && o2.nav.some((x) => /QUANTEC/.test(x)), { hint: o2.hint, nav: o2.nav.length });
    await shot('08-ref-other');
    await js(`[...document.querySelectorAll('#refView .ref-seg button')].find((b) => b.textContent === '攝護腺癌').click()`);
    await wait(200);
    await js(`${navItems}.find((c) => /62 Gy\\/20 fx/.test(c.textContent)).click()`);
    await wait(300);
    await shot('08-ref-oar-pace');
    await refTab('Toxicity');
    await wait(400);
    const ref2 = await js(`({ items: ${navItems}.length, grades: [...document.querySelectorAll('.tox-grades.ctcae li')].map((li) => li.children.length), rtog: document.querySelectorAll('.tox-grades.rtog').length, rtogBtns: document.querySelectorAll('.tox-grades.rtog li button').length, table: document.querySelectorAll('.grade-table').length, text: document.querySelector('#refView').innerText, scroll: ${refScroll} })`);
    check('Toxicity：攝護腺 6 項清單；CTCAE 與 RTOG 每級一行條列＋複製鈕', ref2.items === 6 && ref2.grades.length === 5 && ref2.grades.every((n) => n === 3) && ref2.rtog >= 1 && ref2.rtogBtns >= 4 && ref2.table === 0 && /CTCAE v6\.0/.test(ref2.text) && ref2.scroll <= 0, { items: ref2.items, grades: ref2.grades, rtog: ref2.rtog, scroll: ref2.scroll });
    await js(`[...document.querySelectorAll('.tox-grades.ctcae li')][1].querySelector('button').click()`);
    await wait(300);
    check('副作用一鍵複製：Gr. 2 cystitis : moderate hematuria', lastCopied === 'Gr. 2 cystitis : moderate hematuria', lastCopied);
    await js(`[...document.querySelectorAll('.tox-grades.rtog')][0].querySelectorAll('li')[1].querySelector('button').click()`);
    await wait(300);
    check('RTOG 也可一鍵複製：Gr. 2 RTOG acute GU : dysuria, bladder spasm', lastCopied === 'Gr. 2 RTOG acute GU : dysuria, bladder spasm', lastCopied);
    await shot('08-ref-tox');
    await js(`document.querySelector('.ref-seg [data-view=mgmt]').click()`);
    await wait(300);
    const ref2b = await js(`({ tw: document.querySelectorAll('#refView .ref-link[title*="gov.taipei"]').length, text: document.querySelector('#refView').innerText })`);
    await js(`${navItems}[1].click()`);
    await wait(300);
    const ref2c = await js(`({ stays: !!document.querySelector('.ref-seg [data-view=mgmt].active'), drugs: document.querySelectorAll('.drug-list li').length, secs: [...document.querySelectorAll('.mgmt-sec .ref-sub')].map((h) => h.textContent) })`);
    check('Toxicity「處理與用藥」：依類別分段、藥物與台灣衛教單張；換項目仍停在同一個子分頁', ref2b.tw >= 1 && /Tamsulosin/i.test(ref2b.text) && /先評估／排除/.test(ref2b.text) && /\n治療\n/.test(ref2b.text) && ref2c.stays && ref2c.secs.includes('常用藥物'), { tw: ref2b.tw, ref2c });
    await shot('08-ref-tox-mgmt');
    await js(`${navItems}.find((c) => /直腸炎/.test(c.textContent)).click()`);
    await wait(300);
    const ref2d = await js(`({ text: document.querySelector('#refView').innerText, drugs: document.querySelectorAll('.drug-list li').length, scroll: ${refScroll} })`);
    check('放射性直腸炎：處理列出 APC、福馬林、高壓氧（含 HOT2）、sucralfate', /APC/.test(ref2d.text) && /福馬林/.test(ref2d.text) && /HOT2/.test(ref2d.text) && ref2d.drugs === 3 && ref2d.scroll <= 0, { drugs: ref2d.drugs, scroll: ref2d.scroll });
    await shot('08-ref-tox-proctitis');
    // 追蹤紀錄彈出視窗（攝護腺）：填了才出現、日期 YYYY/MM/DD、目前次數沒填標黃、尚未出現副作用
    await js(`document.querySelector('#refView .ref-fu').click()`);
    await wait(300);
    const fu0 = await js(`({ open: !!document.querySelector('.fu-pop'), lines: document.querySelectorAll('.fu-lines li').length, secs: [...document.querySelectorAll('.fu-sec legend')].map((x) => x.textContent) })`);
    check('追蹤紀錄：攝護腺有 RT／ADT／PSA／Testosterone／副作用／其他，沒填資料時沒有模板', fu0.open && fu0.lines === 0 && fu0.secs.slice(0, 4).join() === 'RT,ADT,PSA,Testosterone' && /^副作用CTCAE/.test(fu0.secs[4]) && /其他/.test(fu0.secs[5]), fu0);
    await js(`__t.setText('.fu-pop input[data-k="rt.total"]', '28'); __t.setText('.fu-pop input[data-k="rt.start"]', '2026-12-01')`);
    await wait(150);
    const fu1 = await js(`({ text: [...document.querySelectorAll('.fu-lines code')].map((c) => c.textContent), warn: document.querySelector('.fu-pop input[data-k="rt.cur"]').classList.contains('warn'), end: document.querySelector('.fu-pop input[data-k="rt.end"]').value })`);
    check('RT 目前次數沒填寫「?」並標黃；結束日依週一至週五估算', fu1.text[0] === 'RT: ?/28 fx (2026/12/01～2027/01/07)' && fu1.warn && fu1.end === '2027-01-07', fu1);
    await js(`__t.setText('.fu-pop input[data-k="rt.cur"]', '15');
      __t.setText('.fu-pop input[data-k="adt.start"]', '2026-10-15'); __t.setText('.fu-pop input[data-k="adt.last"]', '2026-12-10');
      __t.setText('.fu-pop input[data-k="psa.0.v"]', '12.3'); __t.setText('.fu-pop input[data-k="psa.0.d"]', '2026-09-20')`);
    await js(`[...document.querySelectorAll('.fu-pop .fu-sec button')].find((b) => /新增/.test(b.textContent)).click()`);
    await wait(150);
    await js(`__t.setText('.fu-pop input[data-k="psa.1.v"]', '0.8'); __t.setText('.fu-pop input[data-k="psa.1.d"]', '2026-12-15');
      const s = document.querySelector('.fu-pop .fu-tox select'); s.value = '1'; s.dispatchEvent(new Event('change', { bubbles: true }))`);
    await wait(150);
    await js(`[...document.querySelectorAll('.fu-out button')].find((b) => b.textContent === '複製全部').click()`);
    await wait(300);
    check('追蹤紀錄複製全部', lastCopied === 'RT: 15/28 fx (2026/12/01～2027/01/07)\nADT: 2026/10/15~, last: 2026/12/10\nPSA: 12.3(2026/09/20)->0.8(2026/12/15)\nToxicity:\nGr. 1 cystitis : microscopic hematuria', lastCopied);
    await shot('08-ref-followup');
    {
      const over = await js(`(() => { const f = document.querySelector('.fu-form'); return f.scrollHeight - f.clientHeight; })()`);
      check('攝護腺追蹤紀錄（PSA 兩筆）表單不用捲動', over <= 0, over);
      await js(`[...document.querySelectorAll('.fu-pop .fu-seg button')].find((b) => b.textContent === 'lt').click()`);
      await wait(150);
      const lt = await js(`[...document.querySelectorAll('.fu-lines code')].map((c) => c.textContent)[1]`);
      await js(`[...document.querySelectorAll('.fu-pop .fu-seg button')].find((b) => b.textContent === 'lt').click()`);
      await wait(150);
      const off = await js(`[...document.querySelectorAll('.fu-lines code')].map((c) => c.textContent)[1]`);
      await js(`[...document.querySelectorAll('.fu-pop .fu-seg button')].find((b) => b.textContent === 'Q3M').click()`);
      await wait(100);
      const q3 = await js(`[...document.querySelectorAll('.fu-lines code')].map((c) => c.textContent)[1]`);
      await js(`[...document.querySelectorAll('.fu-pop .fu-seg button')].find((b) => b.textContent === 'Q3M').click()`);
      await wait(100);
      check('ADT 可選 QM／Q3M／Q6M', q3 === 'ADT (Q3M): 2026/10/15~, last: 2026/12/10', q3);
      check('ADT 可選 st／lt，再點一次取消', lt === 'ADT (lt): 2026/10/15~, last: 2026/12/10' && off === 'ADT: 2026/10/15~, last: 2026/12/10', { lt, off });
    }
    await js(`document.querySelector('.fu-check input').click()`);
    await wait(150);
    const fu2 = await js(`({ last: [...document.querySelectorAll('.fu-lines code')].map((c) => c.textContent).at(-1), dis: document.querySelector('.fu-pop .fu-tox select').disabled })`);
    check('勾「尚未出現副作用」→ Toxicity: nil，下拉停用', fu2.last === 'Toxicity: nil' && fu2.dis, fu2);
    await js(`document.querySelector('.fu-check input').click()`);
    await wait(150);
    await js(`document.querySelector('.fu-scale [data-scale=rtog]').click()`);
    await wait(150);
    await js(`{ const s = document.querySelector('.fu-pop select[data-tox="acute-gu"]'); s.value = '2'; s.dispatchEvent(new Event('change', { bubbles: true })) }`);
    await wait(150);
    const fuR = await js(`({ last: [...document.querySelectorAll('.fu-lines code')].map((c) => c.textContent).at(-1), tabs: [...document.querySelectorAll('.fu-scale button')].map((b) => b.textContent) })`);
    check('副作用可切 RTOG，CTCAE 與 RTOG 一起輸出', fuR.last === 'Toxicity:\nGr. 1 cystitis : microscopic hematuria\nGr. 2 RTOG acute GU : dysuria, bladder spasm' && fuR.tabs.join() === 'CTCAE（1）,RTOG（1）', fuR);
    await shot('08-ref-followup-rtog');
    {
      await js(`__t.setText('.fu-pop input[data-k="tox.freq"]', '2'); __t.setText('.fu-pop input[data-k="tox.noct"]', '3')`);
      await wait(150);
      const fr = await js(`[...document.querySelectorAll('.fu-lines code')].map((c) => c.textContent).at(-1)`);
      check('頻尿次數 frequency /hr、nocturia /night 列在 Toxicity 裡', fr === 'Toxicity:\nGr. 1 cystitis : microscopic hematuria\nfrequency 2/hr, nocturia 3/night\nGr. 2 RTOG acute GU : dysuria, bladder spasm', fr);
      await js(`__t.setText('.fu-pop input[data-k="tox.freq"]', ''); __t.setText('.fu-pop input[data-k="tox.noct"]', '')`);
      await wait(100);
    }
    {
      // Exam 貼上（虛構門診紀錄）：只帶入開立的 ADT（日期、Q3M、商品名），紀錄裡的 PSA 不讀；原文清掉
      const opd = '(台北)115-12-22 17:41:51 腫瘤科 林志明 醫師  健保(0059)\\n【S】\\nmaybe Zoladex injection on 12/29\\n*2026/12/16 PSA 0.08 ng/mL\\n【O】\\n2023/05/26 15:47 BP:120/76, PR:78\\n【P】-------- 醫令名稱 -------- 劑量 ---服法--- 總量\\n前列腺癌_■ELIGARD* 3M 22.5mg   1      ST      1';
      await js(`{ const t = document.querySelector('.fu-exam-in'); t.focus(); t.value = '${opd}'; t.dispatchEvent(new Event('paste', { bubbles: true })) }`);
      await wait(300);
      const ex = await js(`({ lines: [...document.querySelectorAll('.fu-lines code')].map((c) => c.textContent), ta: document.querySelector('.fu-exam-in').value, msg: [...document.querySelectorAll('.fu-exam-msg li')].map((x) => x.textContent),
        drug: document.querySelector('.fu-pop input[data-k="adt.drug"]').value, q: (document.querySelector('.fu-pop .fu-seg button.active[aria-pressed=true]:not([data-scale])') || {}).textContent,
        over: (() => { const o = document.querySelector('.fu-out'); const p = document.querySelector('.fu-pop').getBoundingClientRect(); return { out: o.scrollHeight - o.clientHeight, bottom: Math.round(p.bottom - innerHeight) }; })() })`);
      check('Exam 貼上門診紀錄：只帶入 ADT 2026/12/22、Q3M、Eligard（起始日較早不動），PSA 不讀，原文清掉', ex.lines[1] === 'ADT (Q3M): Eligard (2026/10/15~), last: 2026/12/22' && ex.lines[2] === 'PSA: 12.3(2026/09/20)->0.8(2026/12/15)' && ex.ta === '' && ex.msg.length === 2 && /只抓開立藥物/.test(ex.msg[1]) && ex.drug === 'Eligard', ex);
      // 檢驗報告：Testosterone
      await js(`{ const t = document.querySelector('.fu-exam-in'); t.value = '檢體日期: 2026/12/16\\nITEM Testosterone\\nRESULT: L 12.5 ng/dL'; t.dispatchEvent(new Event('paste', { bubbles: true })) }`);
      await wait(300);
      const te = await js(`[...document.querySelectorAll('.fu-lines code')].map((c) => c.textContent)`);
      check('Exam 貼上檢驗報告：Testosterone 帶入', te.includes('Testosterone: 12.5(2026/12/16)->'), te);
      check('Exam 貼上區不用捲動、視窗不超出畫面', ex.over.out <= 0 && ex.over.bottom <= 0, ex.over);
      await shot('08-ref-followup-exam');
    }
    await js(`{ const s = document.querySelector('.fu-head select'); s.value = 'hn'; s.dispatchEvent(new Event('change', { bubbles: true })) }`);
    await wait(150);
    const fuH = await js(`({ secs: [...document.querySelectorAll('.fu-sec legend')].map((x) => x.textContent), tabs: [...document.querySelectorAll('.fu-scale button')].map((b) => b.textContent).join(), lines: [...document.querySelectorAll('.fu-lines code')].map((c) => c.textContent) })`);
    check('換頭頸癌：CCRT、BW、鼻胃管／PEG；RT 數據保留', fuH.secs.some((x) => /^CCRT/.test(x)) && fuH.secs.includes('BW') && fuH.secs.some((x) => /PEG/.test(x)) && /^RT: 15\/28/.test(fuH.lines[0]) && fuH.lines.length === 1 && fuH.tabs === 'CTCAE,RTOG', fuH);
    await shot('08-ref-followup-hn');
    {
      win.focus(); win.webContents.focus(); // 視窗沒有焦點時 focus 事件不會觸發
      await js(`__t.setText('.fu-pop input[data-k="ccrt.drug"]', 'cisplatin')`);
      await js(`document.activeElement && document.activeElement.blur()`);
      await wait(100);
      const d1 = await js(`(() => { const i = document.querySelector('.fu-pop input[data-k="ccrt.drug"]'); i.focus(); return { v: i.value, ph: i.placeholder }; })()`);
      const d2 = await js(`(() => { const i = document.querySelector('.fu-pop input[data-k="ccrt.drug"]'); i.blur(); return { v: i.value, line: [...document.querySelectorAll('.fu-lines code')].map((c) => c.textContent)[1] }; })()`);
      await js(`(() => { const i = document.querySelector('.fu-pop input[data-k="ccrt.drug"]'); i.focus(); i.value = 'cetuximab'; i.dispatchEvent(new Event('input', { bubbles: true })); i.blur(); })()`);
      await wait(100);
      const d3 = await js(`[...document.querySelectorAll('.fu-lines code')].map((c) => c.textContent)[1]`);
      check('藥物已選時點進去列出全部選項（原值變淡字），沒選就放回；可直接換藥', d1.v === '' && d1.ph === 'cisplatin' && d2.v === 'cisplatin' && d2.line === 'CCRT: cisplatin' && d3 === 'CCRT: cetuximab', { d1, d2, d3 });
      await js(`__t.setText('.fu-pop input[data-k="ccrt.drug"]', '')`);
      const over = await js(`(async () => { const sel = document.querySelector('.fu-head select'); const out = {};
        for (const o of [...sel.options]) { sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 60));
          const f = document.querySelector('.fu-form'); out[o.value] = f.scrollHeight - f.clientHeight; }
        sel.value = 'hn'; sel.dispatchEvent(new Event('change', { bubbles: true })); return out; })()`);
      console.log('    追蹤紀錄表單超出高度（px，≤0＝不用捲動）：', JSON.stringify(over));
      check('各癌別追蹤紀錄表單不用捲動（1440×920）', Object.values(over).every((v) => v <= 0), over);
    }
    await js(`{ const s = document.querySelector('.fu-head select'); s.value = 'prostate'; s.dispatchEvent(new Event('change', { bubbles: true })) }`);
    await wait(150);
    await js(`document.querySelector('.fu-check input').click()`);
    await wait(150);
    await js(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    await wait(150);
    await js(`document.querySelector('#refView .ref-fu').click()`);
    await wait(200);
    const fu3 = await js(`({ cur: document.querySelector('.fu-pop input[data-k="rt.cur"]').value, n: document.querySelectorAll('.fu-lines li').length })`);
    check('關掉再開資料還在（只在記憶體）', fu3.cur === '15' && fu3.n === 5, fu3);
    { // 點視窗外關閉：用真的滑鼠點左側清單（視窗外）
      const r = await js(`(() => { const b = document.querySelector('.ref-nav').getBoundingClientRect(); return { x: Math.round(b.left + 20), y: Math.round(b.top + 20) }; })()`);
      for (const type of ['mouseDown', 'mouseUp']) win.webContents.sendInputEvent({ type, x: r.x, y: r.y, button: 'left', clickCount: 1 });
      await wait(200);
      const gone = await js(`!document.querySelector('.fu-pop')`);
      await js(`document.querySelector('#refView .ref-fu').click()`);
      await wait(200);
      const r2 = await js(`(() => { const b = document.querySelector('.fu-pop .fu-form').getBoundingClientRect(); return { x: Math.round(b.left + 300), y: Math.round(b.top + 8) }; })()`);
      for (const type of ['mouseDown', 'mouseUp']) win.webContents.sendInputEvent({ type, x: r2.x, y: r2.y, button: 'left', clickCount: 1 });
      await wait(200);
      const stay = await js(`!!document.querySelector('.fu-pop') && document.querySelector('.fu-pop input[data-k="rt.cur"]').value`);
      check('點視窗外關閉、點視窗內不關，資料保留', gone && stay === '15', { gone, stay });
      await js(`document.querySelector('.fu-pop .fu-clear').click()`);
      await wait(100);
      const c1 = await js(`({ t: document.querySelector('.fu-pop .fu-clear').textContent, n: document.querySelectorAll('.fu-lines li').length })`);
      await js(`document.querySelector('.fu-pop .fu-clear').click()`);
      await wait(150);
      const c2 = await js(`({ n: document.querySelectorAll('.fu-lines li').length, cur: document.querySelector('.fu-pop input[data-k="rt.cur"]').value, cancer: document.querySelector('.fu-head select').value })`);
      check('「清空」按兩下才清空所有欄位，癌別保留', c1.t === '確定清空？' && c1.n === 5 && c2.n === 0 && c2.cur === '' && c2.cancer === 'prostate', { c1, c2 });
    }
    await js(`document.querySelector('.fu-pop .fu-x').click()`);
    await wait(150);
    await refTab('MO');
    await wait(400);
    await js(`[...document.querySelectorAll('.ref-seg button')].find((b) => b.textContent === '乳癌').click()`);
    await wait(300);
    await js(`${navItems}[2].click()`);
    await wait(300);
    opened.length = 0;
    await js(`document.querySelector('.ref-nccn').click()`);
    await wait(400);
    const ref3 = await js(`({ rows: ${navItems}.length, cur: document.querySelector('.ref-nav-item.active .ref-nav-title').textContent, h: document.querySelector('.ref-pane-head h3 span').textContent, groups: document.querySelectorAll('#refView .ref-nav-group').length, srcs: document.querySelectorAll('.ref-srcs li').length,
      dt: [...document.querySelectorAll('.ref-dl dt')].map((d) => d.textContent), active: document.querySelector('.ref-seg button.active').textContent, hint: document.querySelector('.ref-hint'), scroll: ${refScroll} })`);
    check('MO：手動改選乳癌（不再標依 Dx），左側依情境分組列藥物、點選顯示情境／用法／時機／副作用／多筆來源；NCCN 連結', ref3.rows >= 15 && ref3.groups >= 4 && ref3.srcs >= 1 && ref3.cur === ref3.h && ref3.dt.includes('用法用量') && ref3.dt.includes('來源') && ref3.active === '乳癌' && !ref3.hint && ref3.scroll <= 0 && opened.length === 1 && /nccn\.org/.test(opened[0]), { ...ref3, opened });
    await shot('08-ref-mo');
    await js(`document.querySelector('#inputTabs button').click()`);
    await wait(300);
    check('回到病歷分頁時參考分頁隱藏', await js(`document.querySelector('#refView').hidden && getComputedStyle(document.querySelector('.output-panel')).display !== 'none'`));

    console.log('匯入名單的未整理病人');
    const buf2 = (await Xlsx.addPatients(null, [FAKE[0], { ...FAKE[1], mrn: '1003', summary: '', dx: '', plan: '' }])).buffer;
    await js(`__t.nextFile = new File([Uint8Array.from(atob('${buf2.toString('base64')}'), (c) => c.charCodeAt(0))], 'fake2.xlsx'); document.querySelector('#btnRosterImport').click()`);
    await wait(1000);
    await js(`document.querySelector('#btnPresent').click()`);
    await wait(500);
    await js(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }))`);
    await wait(300);
    const imp = await js(`({ src: document.querySelector('#pvFile').textContent, pending: !!document.querySelector('.pv-pending'), tag: (document.querySelector('.pv-tag') || {}).textContent, pos: document.querySelector('.pv-pos').textContent })`);
    check('匯入名單：未整理的也展示，標「○ 未整理」並提醒', /匯入 fake2\.xlsx/.test(imp.src) && /未整理 1 位/.test(imp.src) && imp.pending && imp.tag === '○ 未整理' && /2 \/ 2/.test(imp.pos), imp);
    await shot('03-present-pending');
    await js(`document.querySelector('.pv-pending .btn').click()`);
    await wait(500);
    const link = await js(`({ present: !document.querySelector('#present').hidden, bar: document.querySelector('#linkBar').textContent, mrn: document.querySelector('[data-roster=mrn]').value })`);
    check('「到整理頁整理」帶回整理頁，改完更新回整理中名單', !link.present && /整理中名單/.test(link.bar) && link.mrn === '1003', link);
    await js(`__t.setText('textarea[data-id=dx]', 'prostate adenocarcinoma, cT2aN0M0')`);
    await wait(200);
    await js(`[...document.querySelectorAll('#linkBar button')].find((b) => /更新回展示名單/.test(b.textContent)).click()`);
    await wait(600);
    const after = await js(`({ present: !document.querySelector('#present').hidden, pending: !!document.querySelector('.pv-pending'), tag: (document.querySelector('.pv-tag') || {}).textContent, dx: document.querySelector('.pv-row.top .pv-text').textContent })`);
    check('更新後回到展示，這位變成「未匯出」', after.present && !after.pending && after.tag === '未匯出' && /cT2aN0M0/.test(after.dx), after);
    await js(`document.querySelector('#pvClose').click()`);

    console.log('整理頁看得到展示中的 Excel、連續修改多位');
    await js(`__t.nextFile = new File([Uint8Array.from(atob('${buf.toString('base64')}'), (c) => c.charCodeAt(0))], 'fake.xlsx'); document.querySelector('#btnPresent').click(); document.querySelector('#pvOpen').click()`);
    await wait(500);
    await js(`[...document.querySelectorAll('dialog.pv-ask button')].find((b) => b.textContent === '只展示 Excel').click()`);
    await wait(800);
    await js(`document.querySelector('#pvClose').click()`);
    await wait(300);
    const fr = await js(`({ shown: !document.querySelector('#fileRoster').hidden, chips: [...document.querySelectorAll('#fileRoster .chip-name')].map((b) => b.textContent), roster: document.querySelector('#rosterList').textContent })`);
    check('整理頁姓名遮蔽，並列出展示中的 Excel', fr.shown && fr.chips.length === 2 && /王○明/.test(fr.chips[0]) && !/王小明|李大同/.test(fr.chips.join('') + fr.roster) && /○/.test(fr.roster), fr);
    await js(`document.querySelectorAll('#fileRoster .chip-name')[0].click()`);
    await wait(400);
    const l1 = await js(`document.querySelector('#linkBar').textContent`);
    await js(`__t.setText('textarea[data-id=plan]', '42.56Gy in 16fx to left whole breast')`);
    await wait(200);
    await js(`document.querySelectorAll('#fileRoster .chip-name')[1].click()`); // 換下一位：先問是否更新（confirm＝確定）
    await wait(500);
    const l2 = await js(`({ bar: document.querySelector('#linkBar').textContent, chips: [...document.querySelectorAll('#fileRoster .chip-name')].map((b) => b.textContent), mrn: document.querySelector('[data-roster=mrn]').value })`);
    await js(`__t.setText('textarea[data-id=plan]', '60Gy in 20fx to prostate + SV')`);
    await wait(200);
    await js(`[...document.querySelectorAll('#linkBar button')].find((b) => /更新到展示名單/.test(b.textContent)).click()`);
    await wait(500);
    const l3 = await js(`({ chips: [...document.querySelectorAll('#fileRoster .chip-name')].map((b) => b.textContent), save: document.querySelector('#pvSave').textContent, fsave: /另存 Excel…（修改 2 位/.test(document.querySelector('#fileRoster').textContent), bar: !document.querySelector('#linkBar').hidden })`);
    check('在整理頁連續修改展示中 Excel 的兩位，都記為已修改，這一區也能另存', /王○明/.test(l1) && /更新到展示名單/.test(l1) && /李○同/.test(l2.bar) && l2.mrn === '1002' && /^✎/.test(l2.chips[0])
      && l3.chips.every((c) => /^✎/.test(c)) && /修改 2 位/.test(l3.save) && l3.fsave && !l3.bar, { l1, l2, l3 });
    await js(`document.querySelector('#btnPresent').click()`);
    await wait(400);
    check('展示名單顯示整理頁改過的 Plan', /42\.56Gy in 16fx/.test(await js(`document.querySelectorAll('.pv-row.top .pv-text')[1].textContent`)));
    const red = await js(`[...document.querySelectorAll('.pv-row.top .pv-text')[1].querySelectorAll('.pv-red')].map((n) => n.textContent).join('|')`);
    check('展示模式改過的字以紅字標示（只紅改掉的字詞）', /42\.56Gy/.test(red) && /16fx/.test(red) && !/whole breast/.test(red), red);
    { // 只刪字（沒有新增）：整個欄位紅字，否則看不出改過
      await js(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' }))`);
      await wait(300);
      await js(`(() => { const t = document.querySelectorAll('.pv-edit-text')[1]; t.value = t.value.replace(/ to left whole breast/, ''); })()`);
      await js(`[...document.querySelectorAll('.pv-foot .btn')].find((b) => b.textContent === '完成修改').click()`);
      await wait(400);
      const rDel = await js(`({ red: [...document.querySelectorAll('.pv-row.top .pv-text')[1].querySelectorAll('.pv-red')].map((n) => n.textContent).join('|'), text: document.querySelectorAll('.pv-row.top .pv-text')[1].textContent.trim() })`);
      check('展示模式只刪字：整個欄位以紅字呈現', rDel.text === '42.56Gy in 16fx' && rDel.red === '42.56Gy in 16fx', rDel);
    }
    await shot('03-present-after-edits');
    await js(`document.querySelector('#pvClose').click()`);
    await wait(300);
    await shot('06-editor-file-roster');

    console.log('只展示 Excel 後又加入新病人 → 提醒、合併、一次另存');
    await js(`__t.setText('[data-roster=mrn]', '9100'); __t.setText('[data-roster=name]', '趙子龍'); __t.setText('textarea[data-id=dx]', 'rectal adenocarcinoma, cT3N1M0'); __t.setText('textarea[data-id=plan]', '25Gy in 5fx to pelvis')`);
    await wait(300);
    await js(`document.querySelector('#btnRosterAdd').click()`);
    await wait(300);
    await js(`document.querySelector('#btnPresent').click()`);
    await wait(500);
    const h1 = await js(`({ src: document.querySelector('#pvFile').textContent, pos: document.querySelector('.pv-pos').textContent })`);
    check('只展示 Excel：提醒整理中名單有病人沒在展示', /整理中名單有 \d+ 位沒在展示/.test(h1.src) && /改成合併展示/.test(h1.src) && /\/ 2$/.test(h1.pos.trim()), h1);
    await shot('03-present-hidden-note');
    await js(`[...document.querySelectorAll('#pvFile button')].find((b) => b.textContent === '改成合併展示').click()`);
    await wait(500);
    const h2 = await js(`({ src: document.querySelector('#pvFile').textContent, pos: document.querySelector('.pv-pos').textContent, save: document.querySelector('#pvSave').textContent, hidden: document.querySelector('#pvSave').hidden })`);
    check('改成合併展示：新病人出現，另存按鈕列出修改與新增', /＋整理中/.test(h2.src) && !/沒在展示/.test(h2.src) && !h2.hidden && /修改 2 位/.test(h2.save) && /新增 \d+ 位/.test(h2.save), h2);
    await js(`document.querySelector('#pvSave').click()`);
    await wait(1500);
    const saved = fs.existsSync(SAVED) ? await Xlsx.readPatients(fs.readFileSync(SAVED)) : { patients: [] };
    const zhao = saved.patients.find((p) => p.mrn === '9100');
    const wang = saved.patients.find((p) => p.mrn === '1001');
    const h3 = await js(`({ hidden: document.querySelector('#pvSave').hidden, list: MedRoster.list().filter((e) => e.dirty).length })`);
    check('合併另存：同一檔寫入 Excel 的修改並接上新病人，之後不再算未匯出', !!zhao && /25Gy in 5fx/.test(zhao.plan || '') && !!wang && /42\.56Gy/.test(wang.plan || wang.summary || '') && h3.hidden && h3.list === 0,
      { n: saved.patients.length, zhao: !!zhao, wangPlan: wang && wang.plan, h3 });
    check('另存的 Excel 裡改過的字是紅字（讀回來仍是紅字）', !!wang && !!wang.marked && /\uE000[^\uE001]*42\.56Gy/.test(wang.marked.plan || ''), wang && wang.marked);
    await js(`document.querySelector('#pvClose').click()`);
    await wait(300);

    console.log('Exam 推測 Dx、分期、Plan（參考，不輸出）');
    const EX_PATH = `============【9990001  王小明】============
ICD_10_PCS代碼:  檢查部位:  LOINC:
開單日期:2026/05/01 13:30:00  檢查日期:2026/05/03 14:33:00  報告日期:2026/05/06 10:32:42
王小明    病理科            收件日：2026/05/03       林大同   孫中中   Ming-Hua
病理報告  病理編號：N0000002F   發行日期:2026/05/06

Parotid gland, right, superficial parotidectomy ---
acinic cell carcinoma (see description)
Lymph node, level II, neck, right, selective neck dissection ---Negative for metastasis (0/7)

MICROSCOPIC FINDINGS:
Histologic type: Acinic cell carcinoma
Tumor size: 1.2x1x1 cm
Lymph nodes: Negative for metastasis (0/7)
報告者：林志明
     Pathologist: DR. Ming-Hua Sun   孫中中  病解專醫字第 000999 號
`;
    await js(`__t.setText('textarea[data-id=dx]', ''); __t.setText('textarea[data-id=plan]', '')`);
    await js(`[...document.querySelectorAll('#inputTabs button')].find((b) => /Exam/.test(b.textContent)).click()`);
    await wait(300);
    await js(`__t.setText('textarea[data-id="exam#1"]', ${JSON.stringify(EX_PATH)})`);
    await wait(500);
    await js(`document.querySelector('#inputTabs button').click()`);
    await wait(400);
    const inf1 = await js(`({ shown: !document.querySelector('#inferPanel').hidden, dx: document.querySelector('.infer-dx').textContent, out: document.querySelector('#output').textContent,
      plans: [...document.querySelectorAll('[data-infer-plan]')].map((b) => b.dataset.inferPlan) })`);
    check('Exam 推測出 Dx 與分期，並列出 Plan 候選', inf1.shown && /^Right parotid gland acinic cell carcinoma, pT1N0M0, stage I\b/.test(inf1.dx) && inf1.plans.includes('sal'), inf1.dx);
    check('推測結果不在輸出裡；Exam 輸出的簽核欄姓名已遮蔽', !/pT1N0M0|stage I\b/.test(inf1.out) && !/林志明|孫中中|王小明/.test(inf1.out), inf1.out.slice(0, 200));
    await js(`document.querySelector('[data-infer=why]').click()`);
    await wait(300);
    const inf2 = await js(`({ rows: document.querySelectorAll('.infer-detail tbody tr').length, text: document.querySelector('.infer-detail').innerText,
      scroll: document.scrollingElement.scrollHeight - innerHeight })`);
    check('依據表列出判讀方式與原文，原文已遮蔽；1440×920 不用捲動', inf2.rows >= 5 && /大小/.test(inf2.text) && /0\/7/.test(inf2.text) && !/王小明|林大同|孫中中|林志明|9990001/.test(inf2.text) && inf2.scroll <= 0, { rows: inf2.rows, scroll: inf2.scroll });
    await shot('07-infer-why');
    await js(`document.querySelector('[data-infer=why]').click()`);
    await js(`document.querySelector('[data-infer=apply]').click()`);
    await wait(400);
    const infS = await js(`({ pop: !!document.querySelector('.staging-pop'), dx: document.querySelector('textarea[data-id=dx]').value, btn: document.querySelector('[data-infer=apply]').textContent })`);
    check('「確認分期並帶入 Dx…」先開分期視窗、Dx 還沒寫入', infS.pop && infS.dx === '' && /確認分期/.test(infS.btn), infS);
    await js(`document.querySelector('.staging-pop [data-staging=apply]').click()`);
    await wait(500);
    const inf3 = await js(`({ dx: document.querySelector('textarea[data-id=dx]').value, btn: document.querySelector('[data-infer=apply]').textContent, chip: (document.querySelector('.code-chip.active') || {}).textContent || '', detail: !!document.querySelector('#codeDetail .code-detail') })`);
    check('分期視窗按「帶入 Dx」後填入 Dx，並選好第一個 Plan 代碼', /^Right parotid gland acinic cell carcinoma, pT1N0M0, stage I\b/.test(inf3.dx) && /已帶入/.test(inf3.btn) && /唾液腺/.test(inf3.chip) && inf3.detail, inf3);
    await shot('07-infer-applied');
    { // 攝護腺切片（虛構）：收件日後的檢查者姓名要遮；Dx 已是攝護腺 → 自動補 iPSA／GS；Dx 空白 → 分期視窗預先帶 PSA／GS
      const EX_PCA = `【9990002 王大同】【檢查日期:115/10/23】(SPNO:12345678901)
王大同　病理科　　收件日：2026/10/23　林志明　張偉傑　Yi-Ren Huang

病理報告  病理編號：N0000003A   發行日期:2026/10/29

Prostate, right (medial base, lateral base), transrectal biopsy, adenocarcinoma (conventional acinar), Gleason score 5+5=10, involving 3 cores (15%, 25%, 5%, 0%).
The specimen submitted consists of 4 strips of prostatic tissue.

PSA 23.5 ng/mL (2026/10/01)
`;
      await js(`__t.setText('textarea[data-id=dx]', 'prostate adenocarcinoma'); document.activeElement.blur && document.activeElement.blur()`);
      await js(`[...document.querySelectorAll('#inputTabs button')].find((b) => /Exam/.test(b.textContent)).click()`);
      await wait(300);
      await js(`__t.setText('textarea[data-id="exam#1"]', ${JSON.stringify(EX_PCA)})`);
      await wait(500);
      const pc1 = await js(`({ dx: document.querySelector('textarea[data-id=dx]').value, out: document.querySelector('#output').textContent, prev: document.querySelector('.preview[data-id="exam#1"]').textContent })`);
      check('病理表頭收件日後的檢查者姓名已遮蔽', !/林志明|張偉傑|Yi-Ren|Huang|王大同/.test(pc1.out + pc1.prev), pc1.prev.slice(0, 160));
      check('Dx 已是攝護腺：Exam 抓到的 iPSA／GS 自動帶入 Dx', pc1.dx === 'prostate adenocarcinoma, iPSA 23.5, GS 5+5', pc1.dx);
      await js(`document.querySelector('#inputTabs button').click()`);
      await wait(300);
      await js(`__t.setText('textarea[data-id=dx]', '')`);
      await wait(300);
      const pc2 = await js(`({ dx: document.querySelector('textarea[data-id=dx]').value, inf: document.querySelector('.infer-dx').textContent })`);
      check('Dx 清空後不再自動補；推測 Dx 含 iPSA／GS', pc2.dx === '' && pc2.inf === 'Prostate adenocarcinoma, iPSA 23.5, GS 5+5', pc2);
      await js(`document.querySelector('[data-infer=apply]').click()`);
      await wait(400);
      const pc3 = await js(`({ psa: (document.querySelector('.staging-pop [data-staging=psa]') || {}).value, gs: (document.querySelector('.staging-pop input[data-staging-k=gleason]:checked') || {}).value })`);
      check('分期視窗已預先填入 Exam 的 iPSA 與 Gleason', pc3.psa === '23.5' && pc3.gs === '5+5', pc3);
      await shot('07-infer-pca-staging');
      await js(`for (const [k, v] of [['t', 'T2c'], ['n', 'N0'], ['m', 'M0']]) document.querySelector('.staging-pop input[data-staging-k=' + k + '][value=' + v + ']').click()`);
      await wait(200);
      await js(`document.querySelector('.staging-pop [data-staging=apply]').click()`);
      await wait(400);
      const pc4 = await js(`document.querySelector('textarea[data-id=dx]').value`);
      check('勾完 T／N／M 帶入：Dx 含分期、iPSA、GS', /^Prostate adenocarcinoma, cT2cN0M0, iPSA 23\.5, GS 5\+5/.test(pc4) && pc4.split('PSA').length === 2 && pc4.split('GS ').length === 2, pc4);
      // 新病人（自動補紀錄清空）：Dx 空白貼 Exam → 從推測開分期視窗帶入 → 之後 iPSA／GS 不可再被補到 risk group 後面
      await js(`window.confirm = () => true; document.querySelector('#btnClear').click()`);
      await wait(400);
      await js(`[...document.querySelectorAll('#inputTabs button')].find((b) => /Exam/.test(b.textContent)).click()`);
      await wait(300);
      await js(`__t.setText('textarea[data-id="exam#1"]', ${JSON.stringify(EX_PCA.replace('involving 3 cores', 'cT3a, involving 3 cores'))})`);
      await wait(500);
      await js(`document.querySelector('#inputTabs button').click()`);
      await wait(300);
      await js(`document.querySelector('[data-infer=apply]').click()`);
      await wait(400);
      await js(`for (const [k, v] of [['t', 'T3a'], ['n', 'N0'], ['m', 'M0']]) document.querySelector('.staging-pop input[data-staging-k=' + k + '][value=' + v + ']').click()`);
      await wait(200);
      await js(`document.querySelector('.staging-pop [data-staging=apply]').click()`);
      await wait(600);
      const pc5 = await js(`document.querySelector('textarea[data-id=dx]').value`);
      check('分期視窗帶入後 iPSA／GS 只出現一次（不會重複接在 risk group 後面）', /risk group$/.test(pc5) && pc5.split('PSA').length === 2 && pc5.split('GS ').length === 2, pc5);
    }

    { // 肺癌腦轉移：適應症參考列出 lungsrs（肺癌 腦轉移 SRS），5 種 regimen 單選
      await js(`window.confirm = () => true; document.querySelector('#btnClear').click()`);
      await wait(400);
      await js(`__t.setText('textarea[data-id=dx]', 'Lung adenocarcinoma, cT2aN2M1c (brain, bone)'); document.activeElement.blur && document.activeElement.blur()`);
      await wait(400);
      const chip = await js(`(() => { const c = document.querySelector('.code-chip[data-code=lungsrs]'); if (c) c.click(); return c ? c.textContent : ''; })()`);
      await wait(300);
      const det = await js(`({ text: (document.querySelector('#codeDetail') || {}).innerText || '', radios: document.querySelectorAll('#codeDetail input[type=radio]').length, scroll: document.scrollingElement.scrollHeight - innerHeight })`);
      check('肺癌＋腦轉移：適應症參考有「肺癌 腦轉移 SRS」，5 種 regimen、引用 N0574／NRG CC009', /肺癌 腦轉移 SRS/.test(chip) && det.radios === 5 && /20-24Gy in 1fx/.test(det.text) && /NRG CC009/.test(det.text) && det.scroll <= 0, { chip, radios: det.radios, scroll: det.scroll });
      await shot('07-lung-brain-srs');
      await js(`document.querySelector('#btnClear').click()`);
      await wait(300);
    }
    { // 輸出字數警告：超過 2000 字（1000 字不警示）
      const n0 = await js(`({ t: document.querySelector('#outLen').textContent, warn: document.querySelector('#outLen').classList.contains('warn') })`);
      await js(`__t.setText('textarea[data-id=presentation]', ${JSON.stringify('Long history. '.repeat(150))})`);
      await wait(300);
      const n1 = await js(`({ t: document.querySelector('#outLen').textContent, warn: document.querySelector('#outLen').classList.contains('warn'), toast: document.querySelector('#toast').textContent })`);
      check('輸出超過 2000 字：標題旁紅字警告（不寫「>2000」）並跳出提醒', !n0.warn && /字$/.test(n0.t) && n1.warn && /^⚠ [\d,]+ 字$/.test(n1.t) && /已超過 2000 字/.test(n1.toast), { n0, n1 });
      await shot('07-output-length');
      await js(`__t.setText('textarea[data-id=presentation]', '')`);
      await wait(200);
    }
    check('沒有 console 錯誤', !consoleErrors.length, consoleErrors);
    await wait(400);
    await js(`__t.setText('[data-roster=mrn]', '9200'); __t.setText('[data-roster=name]', '孫小美'); __t.setText('textarea[data-id=plan]', '8Gy in 1fx to T8')`);
    await wait(200);
    await js(`document.querySelector('#btnRosterAdd').click()`);
    await wait(600);
    closeChoice = 0; // 選「回去」：視窗留著
    win.close();
    await wait(800);
    closeChoice = 1;
    check('關閉時對話框列出還沒存的內容', /整理中名單 \d+ 位還沒匯出/.test(closeDetail), closeDetail);
  } catch (e) {
    check('執行到最後', false, e.message);
  }

  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} 通過；截圖：${OUT}`);
  app.exit(failed ? 1 : 0);
});
