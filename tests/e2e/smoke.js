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
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'medrec-smoke-ud-')));
dialog.showMessageBoxSync = () => 1; // 關閉時「仍要關閉」
dialog.showMessageBox = async () => ({ response: 0 });
require(path.join(ROOT, 'src/main/main.js'));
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

    console.log('展示名單');
    const buf = (await Xlsx.addPatients(null, FAKE)).buffer;
    await js(`__t.nextFile = new File([Uint8Array.from(atob('${buf.toString('base64')}'), (c) => c.charCodeAt(0))], 'fake.xlsx'); document.querySelector('#btnPresent').click()`);
    await wait(300);
    await js(`document.querySelector('#pvOpen').click()`);
    await wait(800);
    const pv = await js(`({ shown: !document.querySelector('#present').hidden, text: document.querySelector('#present').innerText })`);
    check('展示名單讀入虛構名單，姓名部分遮蔽', pv.shown && pv.text.includes('王○明') && !pv.text.includes('王小明'), pv.shown);
    const pvScroll = await js(`document.scrollingElement.scrollHeight - innerHeight`);
    check('展示名單 1440×920 整頁不用捲動', pvScroll <= 0, pvScroll);
    await shot('03-present-1440');
    await js(`document.querySelector('#pvClose').click()`);

    check('沒有 console 錯誤', !consoleErrors.length, consoleErrors);
  } catch (e) {
    check('執行到最後', false, e.message);
  }

  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} 通過；截圖：${OUT}`);
  app.exit(failed ? 1 : 0);
});
