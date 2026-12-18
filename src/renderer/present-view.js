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

  // 展示的來源：沒開 Excel＝整理中名單（MedRoster）；開了 Excel 可「合併」整理中的病人或「只看 Excel」
  let fileItems = []; // Excel 讀進來的 { p: 原始列, v: 畫面資料, src: 'file' }
  let mode = 'roster'; // 'roster' | 'merge' | 'file'
  let previewItem = null; // 整理頁「展示這位」：暫時的預覽，關掉就消失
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
    if (on) { rebuild(); render(); }
    else {
      if (previewItem) { previewItem = null; rebuild(); }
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
      // 整理中名單有病人：合併展示／先匯出／只展示 Excel
      let next = 'file';
      if (roster() && roster().count()) {
        const c = await askMode(roster().count());
        if (!c) return;
        if (c === 'export') { await roster().exportNow(); next = roster().count() ? 'merge' : 'file'; }
        else next = c;
      }
      bytes = data;
      edited.clear();
      editing = null;
      fileItems = r.patients.map((p) => ({ p, v: Present.view(p), src: 'file' }));
      fileName = file.name;
      mode = next;
      rebuild(true);
      tab = 'summary';
      render();
      toast('已讀取 ' + fileItems.length + ' 位' + (mode === 'merge' ? '，加上整理中名單一起展示' : '') + (r.hasSex ? '' : '（這份名單沒有性別欄，能從內文判斷的才顯示）'));
    } catch (e) {
      alert('讀取失敗：' + e.message);
    }
  }

  const roster = () => window.MedRoster;

  /** 開 Excel 時整理中名單有病人：三選一（回傳 'merge'｜'export'｜'file'｜null） */
  function askMode(n) {
    return new Promise((resolve) => {
      const d = el('dialog', { class: 'pv-ask', 'aria-label': '整理中名單' });
      const done = (v) => { d.close(); d.remove(); resolve(v); };
      d.append(el('h3', { text: '整理中名單有 ' + n + ' 位病人' }),
        el('p', { text: '要怎麼展示？整理中的病人只在記憶體，選哪一項都不會被清掉。' }),
        el('div', { class: 'pv-ask-btns' },
          el('button', { type: 'button', class: 'btn btn-primary', text: '合併展示（Excel＋整理中）', onclick: () => done('merge') }),
          el('button', { type: 'button', class: 'btn', text: '先匯出整理中名單，再展示', onclick: () => done('export') }),
          el('button', { type: 'button', class: 'btn', text: '只展示 Excel', onclick: () => done('file') }),
          el('button', { type: 'button', class: 'btn', text: '取消', onclick: () => done(null) })),
        el('p', { class: 'status', text: '合併時同一病歷號以整理中的版本為準（比較新），旁邊標「未匯出」。' }));
      d.addEventListener('cancel', (e) => { e.preventDefault(); done(null); });
      document.body.append(d);
      d.showModal();
    });
  }

  /** 依來源重組展示清單；keep＝盡量停在原本那一位 */
  function rebuild(reset) {
    const cur = order[at];
    const curId = cur && (cur.key || cur.p.mrn || cur.p.row);
    const rItems = mode === 'file' || !roster() ? [] : roster().list().map((e) => {
      const p = { ...e.p, palliative: !!e.p.below || /^p/i.test(e.p.intent || '') };
      return { p, v: Present.view(p), src: 'roster', key: e.key, pending: e.pending, dirty: e.dirty };
    });
    let items;
    if (mode === 'roster') items = rItems;
    else if (mode === 'file') items = fileItems;
    else {
      const byMrn = new Map(rItems.filter((x) => String(x.p.mrn || '').trim()).map((x) => [String(x.p.mrn).trim(), x]));
      const used = new Set();
      items = fileItems.map((f) => {
        const r = byMrn.get(String(f.p.mrn || '').trim());
        // 整理中的較新；但整理中這位還沒整理、Excel 有內容時用 Excel 的
        if (!r || (r.pending && String(f.p.summary || '').trim())) return f;
        used.add(r);
        return r;
      });
      items.push(...rItems.filter((x) => !used.has(x)));
    }
    order = [...items.filter((x) => !x.v.palliative), ...items.filter((x) => x.v.palliative)];
    if (previewItem) order.unshift(previewItem);
    const i = reset ? -1 : order.findIndex((x) => (x.key || x.p.mrn || x.p.row) === curId && curId);
    at = i >= 0 ? i : Math.min(at, Math.max(0, order.length - 1));
    if (reset) at = 0;
  }

  /** 整理頁「展示這位」：預覽目前這位（不在名單裡，不能編輯） */
  function preview(row) {
    const p = { ...row, palliative: /^p/i.test(row.intent || '') };
    previewItem = { p, v: Present.view(p), src: 'preview', key: 'preview' };
    show(true);
    at = 0;
    tab = 'summary';
    render();
  }

  /** 開了 Excel 之後改回只看整理中名單 */
  function closeFile() {
    if (edited.size && !confirm('Excel 有 ' + edited.size + ' 位的修改還沒另存，改看整理中名單會放棄這些修改。要繼續嗎？')) return;
    if (editing) cancelEdit();
    edited.clear();
    fileItems = []; fileName = ''; bytes = null; mode = 'roster';
    rebuild(true);
    render();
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
  /** 顯示用：展示模式改過的字（p.marked）標紅；p 本身的欄位是純文字 */
  const shown = (x) => (x.p.marked && Object.keys(x.p.marked).length ? Present.view({ ...x.p, ...x.p.marked }) : x.v);
  /** 把畫面上的紅字標記換成紅色 span；title 等屬性裡的標記去掉 */
  function paintRed(root) {
    if (!root) return;
    for (const n of root.querySelectorAll('[title]')) if (/[\uE000\uE001]/.test(n.title)) n.title = Present.plainOf(n.title);
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const hits = [];
    for (let t = walk.nextNode(); t; t = walk.nextNode()) if (/[\uE000\uE001]/.test(t.nodeValue)) hits.push(t);
    for (const t of hits) {
      const frag = document.createDocumentFragment();
      for (const seg of Present.redSegments(t.nodeValue)) frag.append(seg.red ? el('span', { class: 'pv-red', title: '展示模式修改過', text: seg.text }) : document.createTextNode(seg.text));
      t.replaceWith(frag);
    }
  }
  /** 改過的欄位：新增或改掉的字標紅（原本的紅字保留） */
  function markChanges(x, values) {
    for (const [k, val] of Object.entries(values)) {
      const old = (x.p.marked && x.p.marked[k]) || x.p[k] || '';
      const m = Present.markDiff(old, val);
      if (m) (x.p.marked = x.p.marked || {})[k] = m;
      else if (x.p.marked) delete x.p.marked[k];
    }
  }

  function box(key, label, text, cls) {
    const [max, min] = SIZES[key];
    return el('section', { class: 'pv-box ' + (cls || '') },
      el('h3', { text: label }),
      el('div', { class: 'pv-text fit', 'data-max': max, 'data-min': min, text: dash(text) }));
  }

  function render() {
    renderSource();
    $('#pvPrev').disabled = $('#pvNext').disabled = order.length < 2;
    const card = $('#pvCard');
    if (!order.length) {
      card.replaceChildren(el('div', { class: 'pv-empty' },
        el('p', { text: '整理中名單沒有病人：按「開啟名單 Excel…」或把名單檔拖到這裡' }),
        el('p', { class: 'status', text: '檔案只在這台電腦的記憶體裡讀取，不會上傳；修改後要按「另存 Excel…」才會寫檔。' })));
      renderSaveState();
      return;
    }
    const v = shown(order[at]);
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
        v.intent.label ? el('span', { class: 'pv-intent ' + v.intent.kind, text: v.intent.label }) : null,
        tagOf(order[at])),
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
    const x = order[at];
    const notice = x.pending
      ? el('div', { class: 'pv-pending', role: 'status' }, el('span', { text: '○ 這位還沒整理：匯入的名單裡還沒有 Summary，下面的內容可能是空的。' }),
        el('button', { type: 'button', class: 'btn btn-sm', text: '到整理頁整理', onclick: toEditor }))
      : null;
    card.replaceChildren(head, ...(notice ? [notice] : []), tabs, body, foot);
    paintRed(card);
    renderPop();
    fitAll();
    renderItems();
    renderSaveState();
  }

  /** 另存時要寫的：Excel 的修改＋（合併展示時）整理中名單還沒匯出的病人：同病歷號更新該列，其他接在後面 */
  function saveCounts() {
    const replace = [], add = [];
    if (mode === 'merge' && roster()) {
      const byMrn = new Map(fileItems.filter((f) => String(f.p.mrn || '').trim()).map((f) => [String(f.p.mrn).trim(), f]));
      for (const e of roster().list()) {
        if (!e.dirty || e.pending) continue;
        const f = byMrn.get(String(e.row.mrn || '').trim());
        if (f) {
          const values = {};
          for (const k of Object.keys(Xlsx.HEADERS)) if (e.row[k] !== undefined) values[k] = e.row[k];
          replace.push({ key: e.key, fileRow: f.p.row, values });
        } else add.push({ key: e.key, row: e.row });
      }
    }
    const fromRoster = replace.length + add.length;
    return { edited: edited.size, replace, add, fromRoster, total: edited.size + fromRoster };
  }
  function saveLabel(c) {
    const parts = [];
    const mod = new Set([...edited.keys(), ...c.replace.map((x) => x.fileRow)]).size;
    if (mod) parts.push('修改 ' + mod + ' 位');
    if (c.add.length) parts.push('新增 ' + c.add.length + ' 位');
    return '另存 Excel…（' + parts.join('、') + '）';
  }

  /** 來源標籤：整理中名單（未匯出／未整理）、Excel、合併、預覽 */
  function tagOf(x) {
    if (!x) return null;
    if (x.src === 'preview') return el('span', { class: 'pv-tag preview', text: '預覽（尚未加入名單）' });
    if (x.pending) return el('span', { class: 'pv-tag todo', text: '○ 未整理' });
    if (x.src === 'roster' && x.dirty) return el('span', { class: 'pv-tag dirty', text: '未匯出' });
    return null;
  }

  function renderSource() {
    const box = $('#pvFile');
    const r = order.filter((x) => x.src === 'roster');
    const dirty = r.filter((x) => x.dirty).length, todo = r.filter((x) => x.pending).length;
    const extra = [dirty ? '未匯出 ' + dirty + ' 位' : '', todo ? '未整理 ' + todo + ' 位' : ''].filter(Boolean).join('、');
    const parts = [];
    if (mode === 'roster') {
      const imp = roster() && roster().importedName();
      parts.push('來源：整理中名單' + (imp ? '（匯入 ' + imp + '）' : '') + ' · ' + r.length + ' 位' + (extra ? '（' + extra + '）' : ''));
    } else {
      parts.push(fileName + ' · ' + fileItems.length + ' 位' + (mode === 'merge' ? '＋整理中 ' + r.length + ' 位' + (extra ? '（' + extra + '）' : '') : ''));
    }
    if (previewItem) parts.push('＋預覽 1 位');
    // 只展示 Excel：整理中名單有病人（例如結束展示後又加入的）就提醒，可一鍵改成合併展示
    const hidden = mode === 'file' && roster() ? roster().count() : 0;
    if (hidden) {
      box.replaceChildren(parts.join(' '),
        el('span', { class: 'pv-hidden-note', text: '整理中名單有 ' + hidden + ' 位沒在展示' }),
        el('button', { type: 'button', class: 'btn btn-sm', text: '改成合併展示', onclick: () => { mode = 'merge'; rebuild(); render(); toast('已加入整理中名單的 ' + hidden + ' 位'); } }),
        el('button', { type: 'button', class: 'btn btn-sm', text: '改看整理中名單', title: '關閉這份 Excel（不會改檔）', onclick: closeFile }));
      return;
    }
    box.replaceChildren(parts.join(' '), mode !== 'roster' ? el('button', { type: 'button', class: 'btn btn-sm', text: '改看整理中名單', title: '關閉這份 Excel（不會改檔）', onclick: closeFile }) : '');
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
    const items = order.length ? shown(order[at]).exams : [];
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
    paintRed(pop);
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
    if (order[at].src === 'preview') return toast('預覽中的這位還沒加入名單，請回整理頁修改');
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
    if (x.src === 'roster') { // 整理中名單的病人：改回名單，最後在整理頁匯出
      roster().update(x.key, values);
      rebuild();
      toast('已修改整理中名單（尚未匯出）');
      return;
    }
    markChanges(x, values);
    Object.assign(x.p, values);
    x.p.palliative = !!x.p.below || /^p/i.test(x.p.intent || '');
    x.v = Present.view(x.p);
    edited.set(x.p.row, { ...(edited.get(x.p.row) || {}), ...values });
    toast('已修改（尚未存檔；改過的字以紅字標示）：按右上「另存 Excel…」');
  }

  /** 帶回整理頁修改；更新回來時只記下有變的欄位 */
  function toEditor() {
    if (!order.length || !window.MedEditor) return;
    if (editing) commitEdit();
    const x = order[at];
    if (x.src === 'preview') { show(false); return; } // 預覽：本來就在整理頁
    if (x.src === 'roster') {
      const key = x.key;
      const back = () => { show(true); const i = order.findIndex((y) => y.key === key); if (i >= 0) go(i); };
      if (roster().edit(key, back)) show(false);
      return;
    }
    const back = () => { show(true); go(order.indexOf(x)); };
    const ok = window.MedEditor.editFromPresent({ ...x.p }, (row) => {
      const n = applyRow(x, row);
      back();
      toast(n ? '已更新（尚未存檔）：按右上「另存 Excel…」' : '沒有變更');
    }, back);
    if (ok) show(false);
  }

  /** 整理頁改完的一列套回 Excel 的這位：只記下有變的欄位，等「另存 Excel…」 */
  function applyRow(x, row) {
    const values = {};
    for (const k of Object.keys(Xlsx.HEADERS)) {
      if (row[k] === undefined) continue;
      const v = String(row[k] == null ? '' : row[k]).trim();
      if (v !== String(x.p[k] == null ? '' : x.p[k]).trim()) values[k] = v;
    }
    const n = Object.keys(values).length;
    if (n) {
      markChanges(x, values);
      Object.assign(x.p, values);
      x.p.palliative = !!x.p.below || /^p/i.test(x.p.intent || '');
      x.v = Present.view(x.p);
      edited.set(x.p.row, { ...(edited.get(x.p.row) || {}), ...values });
    }
    renderSaveState();
    return n;
  }

  // ------------------------------------------------------------------ 整理頁也看得到展示中的 Excel：點名字帶到上方修改，可一位接一位改
  let linkedFile = null;
  function renderFileRoster() {
    const box = $('#fileRoster');
    if (!box) return;
    box.hidden = !fileItems.length;
    if (!fileItems.length) { box.replaceChildren(); return; }
    box.replaceChildren(
      el('div', { class: 'file-roster-head' },
        el('strong', { text: '展示中的 Excel：' + fileName + '（' + fileItems.length + ' 位）' }),
        el('span', { class: 'status', text: edited.size ? '✎＝已修改，按「另存 Excel…」才寫檔（原檔不會被覆蓋）' : '點名字帶到上方修改，可一位接一位改' })),
      el('div', { class: 'roster-list' }, ...fileItems.map((x, i) => el('span', { class: 'chip' + (linkedFile === x ? ' active' : '') },
        el('button', { type: 'button', class: 'chip-name', title: '帶到上方修改', 'aria-current': linkedFile === x ? 'true' : null,
          text: (edited.has(x.p.row) ? '✎ ' : '') + (i + 1) + '. ' + (x.v.name || x.v.mrn || '未命名') + (x.v.palliative ? '（緩和）' : ''),
          onclick: () => editFileItem(x) })))),
      saveCounts().total ? el('div', { class: 'roster-actions' }, el('button', { type: 'button', class: 'btn btn-primary', text: saveLabel(saveCounts()), onclick: saveEdited })) : '');
  }
  function editFileItem(x) {
    const E = window.MedEditor;
    if (!E) return;
    if (linkedFile === x) return;
    if (E.busy()) {
      if (!confirm('目前這位的修改還沒更新到展示名單。\n按「確定」先更新再換到「' + (x.v.name || x.v.mrn) + '」，按「取消」留在目前這位。')) return;
      if (!E.commit()) return;
    }
    const ok = E.editFromPresent({ ...x.p }, (row) => {
      const n = applyRow(x, row);
      linkedFile = null;
      renderFileRoster();
      if (isOpen()) render();
      toast(n ? '已更新「' + (x.v.name || x.v.mrn) + '」（尚未另存）' : '沒有變更');
    }, () => { linkedFile = null; renderFileRoster(); }, { stay: true, onEnd: () => { linkedFile = null; renderFileRoster(); } });
    if (ok) { linkedFile = x; renderFileRoster(); }
  }

  function renderSaveState() {
    const b = $('#pvSave');
    const c = saveCounts();
    b.hidden = !c.total;
    b.textContent = saveLabel(c);
    b.title = c.fromRoster ? '另存成新檔：寫入 Excel 的修改，並把整理中名單的病人一起存進去（同病歷號更新該列、其他接在後面，緩和的放在 Palliation 列下方）；原檔不會被覆蓋' : '另存成新檔，原檔不會被覆蓋';
    $('#pvEdit').disabled = !order.length;
    $('#pvToEditor').disabled = !order.length || !window.MedEditor;
    $('#pvEdit').textContent = editing ? '修改中…' : '快速修改';
    renderFileRoster();
    if (window.MedUnsaved) window.MedUnsaved('present', edited.size ? '展示名單（Excel）' + edited.size + ' 位的修改還沒另存' : editing ? '展示名單正在編輯' : '');
  }

  async function saveEdited() {
    if (editing) { commitEdit(); render(); }
    const c = saveCounts();
    if (!c.total || !bytes) return;
    try {
      const all = new Map(edited);
      for (const x of c.replace) all.set(x.fileRow, { ...(all.get(x.fileRow) || {}), ...x.values });
      const markOf = (row) => { const it = fileItems.find((y) => y.p.row === row); return it && it.p.marked; };
      const edits = [...all].map(([row, values]) => ({ row, values, marked: markOf(row) }));
      let buffer = bytes;
      if (edits.length) buffer = (await Xlsx.updatePatients(buffer, edits, Xlsx.streamCodec)).buffer;
      if (c.add.length) buffer = (await Xlsx.addPatients(buffer, c.add.map((x) => x.row), Xlsx.streamCodec, false)).buffer;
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
      // 存好的檔成為新的底稿；整理中名單寫進去的病人不再算「未匯出」
      const back = await Xlsx.readPatients(buffer, Xlsx.streamCodec);
      fileItems = back.patients.map((p) => ({ p, v: Present.view(p), src: 'file' }));
      if (c.fromRoster) roster().markSaved([...c.replace, ...c.add].map((x) => x.key));
      rebuild();
      render();
      toast('已另存：' + r.path + (c.fromRoster ? '（含整理中名單：更新 ' + c.replace.length + ' 位、新增 ' + c.add.length + ' 位）' : ''));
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
    // Exam 選單至少保留兩列按鈕（只有一列就一列）的高度：Dx 再長也不能把選單擠掉，Dx 放不下就在格內捲動
    let keep = 0;
    const menu = sum && sum.querySelector('.pv-exam-menu');
    if (menu) {
      const btn = menu.querySelector('.pv-exam-btn');
      const cols = getComputedStyle(menu).gridTemplateColumns.split(' ').filter(Boolean).length || 1;
      const rows = Math.min(2, Math.ceil(menu.children.length / cols));
      const gap = parseFloat(getComputedStyle(menu).rowGap) || 0;
      const box = menu.parentElement, row = box.parentElement;
      const extra = row.getBoundingClientRect().height - menu.getBoundingClientRect().height; // 標題與上方間距
      keep = Math.ceil((btn ? btn.offsetHeight : 0) * rows + gap * Math.max(0, rows - 1) + extra + 2);
    } else if (sum && sum.querySelector('.pv-row.bottom .status')) keep = 60;
    for (const [top, dx] of SPLITS) {
      if (sum) {
        sum.style.gridTemplateRows = 'minmax(0, ' + top + 'fr) minmax(' + keep + 'px, ' + (100 - top) + 'fr)';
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
            el('span', { class: 'pv-item-name', text: (x.pending ? '○ ' : '') + x.v.name + '　' + [x.v.sex, x.v.age].filter(Boolean).join(' ') + (x.src === 'preview' ? '（預覽）' : x.src === 'roster' && x.dirty ? '（未匯出）' : '') }),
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
  // 整理中名單有變動（加入、修改、匯出、匯入）：展示中就即時更新
  if (window.MedRoster) window.MedRoster.onChange(() => {
    if (mode !== 'file') rebuild();
    if (isOpen() && !editing) render(); else renderSaveState();
  });
  window.PresentView = { preview };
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
