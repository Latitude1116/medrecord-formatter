/* global Xlsx, Present */
/*
 * 展示名單：讀取已完成的名單 Excel，一次展示一位病人。
 * 檔案只在記憶體讀取（不上傳）；可以就地修改，但只有按「另存 Excel」才寫檔，原檔不會被覆蓋。
 */
(function () {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  function el(tag, attrs, ...children) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children) if (c != null && c !== false) n.append(c);
    return n;
  }
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  // 字級（px）：欄位大小固定，放不下才縮小該欄；縮到最小仍放不下，該欄自己捲動
  const SIZES = { dx: [34, 24], plan: [34, 24], line: [18, 13], exam: [18, 13], raw: [18, 13], note: [18, 12], pop: [30, 16] };
  const TABS = [['summary', '概要'], ['note', 'RT initial note']];

  let list = []; // { p: 原始列, v: 畫面資料 }
  let order = []; // 展示順序（根治在前、緩和在後；與 Excel 相同）
  let at = 0;
  let tab = 'summary';
  let fileName = '';
  let bytes = null; // 讀進來的原始檔（記憶體），另存時以它為底只改有修改的格子
  let editing = null; // 編輯中：{ 欄位: 輸入框 }
  let popAt = -1; // 正在暫時視窗裡展示的 Exam 項目（-1＝沒開）
  const edited = new Map(); // 列號 -> 要寫回 Excel 的欄位值（尚未另存）

  const present = $('#present');
  const isOpen = () => !present.hidden;

  function show(on) {
    present.hidden = !on;
    document.body.classList.toggle('presenting', on);
    if (on) render();
    else {
      closeDrawer();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }
  }

  async function load(file) {
    if (!file) return;
    if (edited.size && !confirm('目前名單有 ' + edited.size + ' 位的修改還沒另存，開啟新檔會放棄這些修改。要繼續嗎？')) return;
    if (!/\.xlsx$/i.test(file.name)) return alert('請選擇 .xlsx 檔（舊版 .xls 請先用 Excel 另存成 .xlsx）');
    try {
      const data = new Uint8Array(await file.arrayBuffer());
      const r = await Xlsx.readPatients(data, Xlsx.streamCodec);
      if (!r.patients.length) return alert('這份名單沒有病人資料');
      bytes = data;
      edited.clear();
      editing = null;
      list = r.patients.map((p) => ({ p, v: Present.view(p) }));
      order = [...list.filter((x) => !x.v.palliative), ...list.filter((x) => x.v.palliative)];
      fileName = file.name;
      at = 0;
      tab = 'summary';
      render();
      toast('已讀取 ' + list.length + ' 位' + (r.hasSex ? '' : '（這份名單沒有性別欄，能從內文判斷的才顯示）'));
    } catch (e) {
      alert('讀取失敗：' + e.message);
    }
  }

  function pick() {
    const input = el('input', { type: 'file', accept: '.xlsx' });
    input.addEventListener('change', () => load(input.files[0]));
    input.click();
  }

  function go(i) {
    if (!order.length) return;
    if (editing) commitEdit(); // 換人前先保留正在改的內容
    at = (i + order.length) % order.length;
    tab = 'summary';
    popAt = -1;
    render();
  }

  // ------------------------------------------------------------------ 畫面
  const dash = (s) => (String(s || '').trim() ? s : '—');

  function box(key, label, text, cls) {
    const [max, min] = SIZES[key];
    return el('section', { class: 'pv-box ' + (cls || '') },
      el('h3', { text: label }),
      el('div', { class: 'pv-text fit', 'data-max': max, 'data-min': min, text: dash(text) }));
  }

  function render() {
    $('#pvFile').textContent = fileName ? fileName + ' · ' + order.length + ' 位' : '';
    $('#pvPrev').disabled = $('#pvNext').disabled = order.length < 2;
    const card = $('#pvCard');
    if (!order.length) {
      card.replaceChildren(el('div', { class: 'pv-empty' },
        el('p', { text: '按「開啟名單 Excel…」或把名單檔拖到這裡' }),
        el('p', { class: 'status', text: '檔案只在這台電腦的記憶體裡讀取，不會上傳；修改後要按「另存 Excel…」才會寫檔。' })));
      renderSaveState();
      return;
    }
    const v = order[at].v;
    if (editing) return renderEdit();
    if (!TABS.some(([k]) => k === tab)) tab = 'summary';
    const head = el('header', { class: 'pv-head' },
      el('div', { class: 'pv-who' },
        el('span', { class: 'pv-name', text: v.name || '（無姓名）' }),
        el('span', { class: 'pv-sexage', text: [v.sex || '性別 —', v.age ? v.age + ' 歲' : '年齡 —'].join(' · ') }),
        el('span', {}, '病歷號 ', el('b', { text: dash(v.mrn) })),
        v.date ? el('span', { text: '日期 ' + v.date }) : null),
      el('div', { class: 'pv-who' },
        el('span', {}, 'VS ', el('b', { text: dash(v.vs) })),
        el('span', {}, '整理 ', el('b', { text: dash(v.by) })),
        v.intent.label ? el('span', { class: 'pv-intent ' + v.intent.kind, text: v.intent.label }) : null),
      // 姓名下方一行：ECOG（只取 PE 裡的 ECOG）＋ Initial presentation（一行，放不下縮字再放不下以…截斷，滑鼠移上去看全文）
      v.raw ? null : el('div', { class: 'pv-brief' },
        el('span', { class: 'pv-ecog' }, 'ECOG ', el('b', { text: dash(v.ecog) })),
        el('span', { class: 'pv-line fit', 'data-max': SIZES.line[0], 'data-min': SIZES.line[1], title: v.presentation || '', text: dash(String(v.presentation || '').replace(/\s*\n+\s*/g, '；')) })));
    const tabs = el('nav', { class: 'pv-tabs', role: 'tablist' },
      ...TABS.map(([k, label]) => el('button', {
        type: 'button', role: 'tab', class: 'pv-tab' + (tab === k ? ' active' : ''), 'aria-selected': String(tab === k),
        text: label, onclick: () => { tab = k; render(); },
      })));
    let body;
    if (tab === 'summary') {
      body = el('div', { class: 'pv-summary' },
        el('div', { class: 'pv-row top' }, box('dx', 'Dx', v.dx), box('plan', 'Plan', v.plan, 'right')),
        v.raw
          ? el('div', { class: 'pv-row bottom one' }, box('raw', 'Summary（找不到段落標題，顯示原文）', v.raw))
          : el('div', { class: 'pv-row bottom one' }, examMenu(v)));
    } else {
      // 完整的 RT initial note（名單的 Summary 原文）
      const [max, min] = SIZES.note;
      body = el('div', { class: 'pv-note fit', 'data-max': max, 'data-min': min, text: v.summary || [v.dx && 'Dx:\n' + v.dx, v.plan && 'Plan:\n' + v.plan].filter(Boolean).join('\n\n') || '（這位病人沒有 Summary）' });
    }
    const foot = el('footer', { class: 'pv-foot' },
      el('button', { type: 'button', class: 'btn', text: '‹ 上一位', onclick: () => go(at - 1), disabled: order.length < 2 }),
      el('span', { class: 'pv-pos', text: (at + 1) + ' / ' + order.length + (v.palliative ? '（緩和）' : '') }),
      el('button', { type: 'button', class: 'btn btn-primary', text: '下一位 ›', onclick: () => go(at + 1), disabled: order.length < 2 }));
    card.replaceChildren(head, tabs, body, foot);
    renderPop();
    fitAll();
    renderItems();
    renderSaveState();
  }

  /** 概要下方：Exam 選單，一份報告一顆按鈕；點了在暫時視窗放大展示 */
  function examMenu(v) {
    const items = v.exams;
    return el('section', { class: 'pv-box' },
      el('h3', { text: 'Exam（點選要展示的檢查）' }),
      items.length
        ? el('div', { class: 'pv-exam-menu' }, ...items.map((t, i) => el('button', {
          type: 'button', class: 'pv-exam-btn', title: t, onclick: () => openPop(i),
        }, el('span', { class: 'pv-no', text: String(i + 1) }), el('span', { class: 'pv-exam-label', text: t }))))
        : el('p', { class: 'status', text: '這位病人的 Summary 沒有 Exam 段落' }));
  }

  // ------------------------------------------------------------------ Exam 暫時視窗（擋住其他訊息；Esc／點外面關閉，←／→ 換上一份／下一份）
  function openPop(i) { popAt = i; renderPop(); }
  function closePop() {
    if (popAt < 0) return;
    const i = popAt;
    popAt = -1;
    renderPop();
    const b = present.querySelectorAll('.pv-exam-btn')[i];
    if (b) b.focus();
  }
  function renderPop() {
    const old = present.querySelector('.pv-pop');
    if (old) old.remove();
    const items = order.length ? order[at].v.exams : [];
    if (popAt < 0 || !items[popAt] || editing) { popAt = -1; return; }
    const [max, min] = SIZES.pop;
    const step = (d) => { popAt = (popAt + d + items.length) % items.length; renderPop(); };
    const pop = el('div', { class: 'pv-pop', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Exam ' + (popAt + 1),
      onclick: (e) => { if (e.target === pop) closePop(); } },
      el('div', { class: 'pv-pop-panel' },
        el('div', { class: 'pv-pop-head' },
          el('strong', { text: 'Exam ' + (popAt + 1) + ' / ' + items.length }),
          items.length > 1 ? el('button', { type: 'button', class: 'btn', text: '‹ 上一份', onclick: () => step(-1) }) : null,
          items.length > 1 ? el('button', { type: 'button', class: 'btn', text: '下一份 ›', onclick: () => step(1) }) : null,
          el('button', { type: 'button', class: 'btn pv-pop-close', text: '關閉 ✕', 'aria-label': '關閉（Esc）', onclick: closePop })),
        el('div', { class: 'pv-pop-text fit', 'data-max': max, 'data-min': min, text: items[popAt] })));
    present.append(pop);
    for (const n of pop.querySelectorAll('.fit')) fit(n);
    pop.querySelector('.pv-pop-close').focus();
  }

  // ------------------------------------------------------------------ 就地修改（只改記憶體；按「另存 Excel」才寫檔）
  /** 目前病人各欄位編輯前的原文（Summary 段落取原文，不含畫面上另外加的共病／病史） */
  function originals(x) {
    const s = Present.parseSummary(x.p.summary);
    const strip = (t, h) => String(t || '').replace(new RegExp('^\\s*' + h + '\\s*[:：]?[ \\t]*\\n?', 'i'), '').trim();
    const o = { intent: x.p.intent || '', vs: x.p.vs || '' };
    if (x.v.raw) o.raw = String(x.p.summary || '').trim();
    else Object.assign(o, { presentation: s.presentation, pe: s.pe, exam: s.exam });
    o.dx = strip(x.p.dx, 'Dx') || s.dx;
    o.plan = strip(x.p.plan, 'Plan') || s.plan;
    return o;
  }

  function startEdit() {
    if (!order.length || editing) return;
    if (tab === 'note') tab = 'summary';
    popAt = -1;
    editing = {};
    render();
  }

  function renderEdit() {
    const x = order[at];
    const o = originals(x);
    const card = $('#pvCard');
    const input = (k, label, rows, cls) => {
      const ta = el('textarea', { class: 'pv-edit-text', rows: String(rows || 3), spellcheck: 'false', autocomplete: 'off', 'aria-label': label });
      ta.value = o[k] || '';
      editing[k] = ta;
      return el('label', { class: 'pv-box pv-edit ' + (cls || '') }, el('h3', { text: label }), ta);
    };
    const small = (k, label, width) => {
      const i = el('input', { type: 'text', class: 'pv-edit-small ' + width, spellcheck: 'false', autocomplete: 'off', 'aria-label': label });
      i.value = o[k] || '';
      editing[k] = i;
      return el('label', {}, label + ' ', i);
    };
    const head = el('header', { class: 'pv-head' },
      el('div', { class: 'pv-who' },
        el('span', { class: 'pv-name', text: x.v.name || '（無姓名）' }),
        el('span', {}, '病歷號 ', el('b', { text: dash(x.v.mrn) })),
        el('span', { class: 'pv-editing', text: '編輯中' })),
      el('div', { class: 'pv-who' }, small('vs', 'VS', 'w-vs'), small('intent', 'Intent', 'w-intent')));
    const tabs = el('nav', { class: 'pv-tabs', role: 'tablist' },
      ...[['summary', '概要'], ['exam', 'Exam']].map(([k, label]) => el('button', {
        type: 'button', role: 'tab', class: 'pv-tab' + (tab === k ? ' active' : ''), 'aria-selected': String(tab === k),
        text: label, onclick: () => { keepDrafts(); tab = k; render(); },
      })));
    let body;
    if (tab === 'summary') {
      body = el('div', { class: 'pv-summary pv-editing-body' },
        el('div', { class: 'pv-row top' }, input('dx', 'Dx', 4), input('plan', 'Plan', 4, 'right')),
        o.raw !== undefined
          ? el('div', { class: 'pv-row bottom one' }, input('raw', 'Summary（找不到段落標題，修改整段原文）', 8))
          : el('div', { class: 'pv-row bottom' }, input('presentation', '病史 Initial presentation', 6), input('pe', 'PE', 6, 'right')));
    } else {
      body = el('div', { class: 'pv-summary pv-editing-body one' },
        o.raw !== undefined ? input('raw', 'Summary（找不到段落標題，修改整段原文）', 16) : input('exam', 'Exam（一行一份報告；完成後依日期由舊到新顯示）', 16));
    }
    // 切換分頁時保留另一頁已改的內容
    for (const [k, val] of Object.entries(drafts)) if (editing[k]) editing[k].value = val;
    const foot = el('footer', { class: 'pv-foot' },
      el('span', { class: 'status', text: '⌘/Ctrl+Enter 完成，Esc 取消；改完按右上「另存 Excel…」才會寫檔' }),
      el('button', { type: 'button', class: 'btn', text: '取消', onclick: cancelEdit }),
      el('button', { type: 'button', class: 'btn btn-primary', text: '完成修改', onclick: () => { commitEdit(); render(); } }));
    card.replaceChildren(head, tabs, body, foot);
    renderSaveState();
    const first = body.querySelector('textarea');
    if (first && !card.contains(document.activeElement)) first.focus();
  }

  let drafts = {}; // 編輯中切換分頁時暫存的內容
  function keepDrafts() {
    for (const [k, n] of Object.entries(editing || {})) drafts[k] = n.value;
  }

  function cancelEdit() {
    editing = null;
    drafts = {};
    render();
  }

  /** 有改的欄位才套用；寫回 Excel 的值累積在 edited，等另存 */
  function commitEdit() {
    keepDrafts();
    const x = order[at];
    const o = originals(x);
    const changed = {};
    for (const [k, val] of Object.entries(drafts)) if (String(val).trim() !== String(o[k] || '').trim()) changed[k] = val;
    editing = null;
    drafts = {};
    if (!Object.keys(changed).length) return;
    const values = Present.applyEdits(x.p, changed);
    Object.assign(x.p, values);
    x.p.palliative = !!x.p.below || /^p/i.test(x.p.intent || '');
    x.v = Present.view(x.p);
    edited.set(x.p.row, { ...(edited.get(x.p.row) || {}), ...values });
    toast('已修改（尚未存檔）：按右上「另存 Excel…」');
  }

  /** 帶回整理頁修改；更新回來時只記下有變的欄位 */
  function toEditor() {
    if (!order.length || !window.MedEditor) return;
    if (editing) commitEdit();
    const x = order[at];
    const back = () => { show(true); go(order.indexOf(x)); };
    const ok = window.MedEditor.editFromPresent({ ...x.p }, (row) => {
      const values = {};
      for (const k of Object.keys(Xlsx.HEADERS)) {
        if (row[k] === undefined) continue;
        const v = String(row[k] == null ? '' : row[k]).trim();
        if (v !== String(x.p[k] == null ? '' : x.p[k]).trim()) values[k] = v;
      }
      if (Object.keys(values).length) {
        Object.assign(x.p, values);
        x.p.palliative = !!x.p.below || /^p/i.test(x.p.intent || '');
        x.v = Present.view(x.p);
        edited.set(x.p.row, { ...(edited.get(x.p.row) || {}), ...values });
      }
      back();
      toast(Object.keys(values).length ? '已更新（尚未存檔）：按右上「另存 Excel…」' : '沒有變更');
    }, back);
    if (ok) show(false);
  }

  function renderSaveState() {
    const b = $('#pvSave');
    b.hidden = !edited.size;
    b.textContent = '另存 Excel…（' + edited.size + ' 位已修改）';
    $('#pvEdit').disabled = !order.length;
    $('#pvToEditor').disabled = !order.length || !window.MedEditor;
    $('#pvEdit').textContent = editing ? '編輯中…' : '編輯';
  }

  async function saveEdited() {
    if (editing) { commitEdit(); render(); }
    if (!edited.size || !bytes) return;
    try {
      const edits = [...edited].map(([row, values]) => ({ row, values }));
      const { buffer } = await Xlsx.updatePatients(bytes, edits, Xlsx.streamCodec);
      const name = fileName.replace(/\.xlsx$/i, '') + '_修改.xlsx';
      let r;
      if (window.medApi && window.medApi.saveXlsx) r = await window.medApi.saveXlsx(name, buffer);
      else {
        const a = el('a', { href: URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })), download: name });
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        r = { saved: true, path: name + '（已下載）' };
      }
      if (!r || !r.saved) return;
      bytes = buffer;
      edited.clear();
      renderSaveState();
      toast('已另存：' + r.path);
    } catch (e) {
      alert('另存失敗：' + e.message);
    }
  }

  // ------------------------------------------------------------------ 字放不下就縮小（每一格各自處理）
  const over = (n) => n.scrollHeight > n.clientHeight + 1 || n.scrollWidth > n.clientWidth + 1;
  function fit(n) {
    const max = Number(n.dataset.max);
    const min = Number(n.dataset.min);
    n.classList.remove('overflow');
    n.style.fontSize = max + 'px';
    if (!over(n)) return;
    let lo = min;
    let hi = max - 1;
    let best = min;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      n.style.fontSize = mid + 'px';
      if (over(n)) hi = mid - 1;
      else { best = mid; lo = mid + 1; }
    }
    n.style.fontSize = best + 'px';
    if (over(n)) n.classList.add('overflow'); // 最小字級仍放不下：只有這一格可以捲動
  }
  // 概要頁上下兩排的高度比例（%）。平常固定用第一個；Dx／Plan 縮到最小字級仍放不下時，才依序把下方病史／PE 的空間讓出來
  // [上排高度 %, Dx 寬度 %]
  const SPLITS = [[66, 50], [74, 50], [82, 50], [90, 50]]; // Dx：Plan 固定 1:1（使用者 2026-12-16 指定）
  function fitAll() {
    if (!isOpen()) return;
    const sum = present.querySelector('.pv-summary');
    for (const [top, dx] of SPLITS) {
      if (sum) {
        sum.style.gridTemplateRows = 'minmax(0, ' + top + 'fr) minmax(0, ' + (100 - top) + 'fr)';
        sum.querySelector('.pv-row.top').style.gridTemplateColumns = 'minmax(0, ' + dx + 'fr) minmax(0, ' + (100 - dx) + 'fr)';
      }
      for (const n of present.querySelectorAll('.fit')) fit(n);
      if (!sum || !sum.querySelector('.pv-row.top .fit.overflow')) break;
    }
  }
  let fitTimer;
  new ResizeObserver(() => { clearTimeout(fitTimer); fitTimer = setTimeout(fitAll, 50); }).observe($('#pvCard'));

  // ------------------------------------------------------------------ 完整名單（抽屜）
  function renderItems() {
    const q = $('#pvSearch').value.trim().toLowerCase();
    const hit = (x) => !q || [x.p.name, x.v.name, x.v.mrn, x.v.dx].some((s) => String(s || '').toLowerCase().includes(q));
    const group = (label, items) => {
      const shown = items.filter(hit);
      if (!shown.length) return null;
      return el('div', { class: 'pv-group' }, el('h4', { text: label + '（' + items.length + '）' }),
        ...shown.map((x) => {
          const i = order.indexOf(x);
          return el('button', {
            type: 'button', class: 'pv-item' + (i === at ? ' active' : ''), 'aria-current': i === at ? 'true' : null,
            onclick: () => { go(i); closeDrawer(); },
          },
          el('span', { class: 'pv-no', text: String(i + 1) }),
          el('span', { class: 'pv-item-main' },
            el('span', { class: 'pv-item-name', text: x.v.name + '　' + [x.v.sex, x.v.age].filter(Boolean).join(' ') }),
            el('span', { class: 'pv-item-dx', text: Present.shortDx(x.v.dx) })));
        }));
    };
    const nodes = [group('根治', order.filter((x) => !x.v.palliative)), group('Palliation', order.filter((x) => x.v.palliative))].filter(Boolean);
    $('#pvItems').replaceChildren(...(nodes.length ? nodes : [el('p', { class: 'status', text: order.length ? '找不到符合的病人' : '尚未開啟名單' })]));
  }
  function openDrawer() {
    $('#pvDrawer').hidden = false;
    $('#pvList').setAttribute('aria-expanded', 'true');
    renderItems();
    const cur = $('#pvItems .pv-item.active');
    if (cur) cur.scrollIntoView({ block: 'center' });
    $('#pvSearch').focus();
  }
  function closeDrawer() {
    if ($('#pvDrawer').hidden) return;
    $('#pvDrawer').hidden = true;
    $('#pvList').setAttribute('aria-expanded', 'false');
    $('#pvSearch').value = '';
    $('#pvList').focus();
  }

  // ------------------------------------------------------------------ 事件
  $('#btnPresent').addEventListener('click', () => show(true));
  $('#pvClose').addEventListener('click', () => { if (editing) { commitEdit(); render(); } show(false); });
  $('#pvEdit').addEventListener('click', startEdit);
  $('#pvSave').addEventListener('click', saveEdited);
  $('#pvToEditor').addEventListener('click', toEditor);
  // 有修改還沒另存就關閉或重新整理：瀏覽器會先詢問（不自動存檔）
  window.addEventListener('beforeunload', (e) => { if (edited.size || editing) { e.preventDefault(); e.returnValue = ''; } });
  $('#pvOpen').addEventListener('click', pick);
  $('#pvPrev').addEventListener('click', () => go(at - 1));
  $('#pvNext').addEventListener('click', () => go(at + 1));
  $('#pvList').addEventListener('click', () => ($('#pvDrawer').hidden ? openDrawer() : closeDrawer()));
  $('#pvDrawerClose').addEventListener('click', closeDrawer);
  $('#pvDrawerShade').addEventListener('click', closeDrawer);
  $('#pvSearch').addEventListener('input', renderItems);
  $('#pvSearch').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const first = $('#pvItems .pv-item');
    if (first) first.click();
  });
  $('#pvFull').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => toast('無法切換全螢幕'));
  });
  document.addEventListener('fullscreenchange', () => { $('#pvFull').textContent = document.fullscreenElement ? '離開全螢幕' : '全螢幕'; });

  // 拖曳檔案到展示畫面就讀取（攔下來，避免視窗直接打開檔案）
  present.addEventListener('dragover', (e) => { e.preventDefault(); present.classList.add('drop'); });
  present.addEventListener('dragleave', (e) => { if (e.target === present || !present.contains(e.relatedTarget)) present.classList.remove('drop'); });
  present.addEventListener('drop', (e) => {
    e.preventDefault();
    present.classList.remove('drop');
    load(e.dataTransfer.files[0]);
  });

  // ←／→、PageUp／PageDown 換人；Home／End 第一位／最後一位；Esc 關名單；⌘1／⌘2 切概要／RT initial note
  window.addEventListener('keydown', (e) => {
    if (!isOpen() || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape' && !$('#pvDrawer').hidden) { e.preventDefault(); closeDrawer(); return; }
    if (popAt >= 0) { // 暫時視窗開著：Esc 關閉、←／→ 換一份檢查，其他鍵不換人
      const n = order[at].v.exams.length;
      if (e.key === 'Escape') { e.preventDefault(); closePop(); }
      else if (/^(ArrowLeft|ArrowRight|PageUp|PageDown)$/.test(e.key)) { e.preventDefault(); popAt = (popAt + (/Left|Up/.test(e.key) ? -1 : 1) + n) % n; renderPop(); }
      else if (e.key === 'Tab') { e.preventDefault(); const b = [...present.querySelectorAll('.pv-pop button')]; const i = b.indexOf(document.activeElement); b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus(); }
      return;
    }
    if (editing) {
      if (e.key === 'Escape') { e.preventDefault(); cancelEdit(); }
      else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); commitEdit(); render(); }
      else if ((e.metaKey || e.ctrlKey) && /^[12]$/.test(e.key)) { e.preventDefault(); keepDrafts(); tab = e.key === '1' ? 'summary' : 'exam'; render(); }
      return; // 編輯中方向鍵用來移動游標，不換人
    }
    if ((e.metaKey || e.ctrlKey) && /^[12]$/.test(e.key)) {
      e.preventDefault();
      tab = e.key === '1' ? 'summary' : 'note';
      render();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const step = { ArrowLeft: -1, PageUp: -1, ArrowRight: 1, PageDown: 1 }[e.key];
    if (step) { e.preventDefault(); go(at + step); }
    else if (e.key === 'e' || e.key === 'E') { e.preventDefault(); startEdit(); }
    else if (e.key === 'Home') { e.preventDefault(); go(0); }
    else if (e.key === 'End') { e.preventDefault(); go(order.length - 1); }
  }, true);
})();
