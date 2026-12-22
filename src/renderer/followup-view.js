/* global Followup, RefData */
/*
 * 追蹤紀錄彈出視窗（Toxicity 分頁「追蹤紀錄」按鈕）。
 * 浮動、可拖動、不遮整個畫面（開著也能看後面的分級）；左邊填資料、右邊即時顯示模板，可整份或單行複製。
 * 資料只在記憶體：關掉視窗保留，按「清除全部」或換下一位（app.js clearPatient）才清空；不寫入硬碟。
 * FollowupView.open(ctx)：ctx＝{ el, toast, copy(text), cancer, cancers:[{id,name}] }；FollowupView.reset()。
 */
(function () {
  'use strict';

  let vals = blank();
  let cancer = '';
  let pop = null;
  let ctx = null;
  let lastFocus = null;
  let pos = null; // 使用者拖動後的位置（同一次開程式內記住）
  let examMsg = null; // 最近一次貼上 Exam 帶入了什麼（只在記憶體；貼上的原文帶入後就清掉）

  function blank() {
    return { rt: { cur: '', total: '', start: '', end: '', endAuto: true }, tox: { none: false, scale: 'ctcae', sel: {}, rsel: {} } };
  }

  function reset() {
    vals = blank();
    examMsg = null;
    close();
  }

  function close() {
    if (!pop) return;
    pop.remove();
    pop = null;
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('mousedown', onOutside, true);
    if (lastFocus && lastFocus.isConnected) lastFocus.focus();
  }

  // 點視窗以外的地方就關閉（資料仍在記憶體，再開會保留）；被點的東西照常作用
  function onOutside(ev) {
    if (pop && !pop.contains(ev.target)) close();
  }

  function onKey(ev) {
    if (!pop) return;
    if (ev.key === 'Escape') { ev.stopPropagation(); close(); return; }
    if (ev.key === 'Tab' && pop.contains(ev.target)) {
      const f = [...pop.querySelectorAll('input, select, button')].filter((n) => !n.disabled && n.offsetParent !== null);
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (ev.shiftKey && i <= 0) { ev.preventDefault(); f.at(-1).focus(); } else if (!ev.shiftKey && i === f.length - 1) { ev.preventDefault(); f[0].focus(); }
    }
  }

  /** 副作用下拉：CTCAE＝該癌別常見副作用；RTOG＝這些副作用對應的 RTOG 量表（不重複） */
  function toxItems() {
    const ids = (RefData.TOX_BY_CANCER[cancer] || RefData.TOX_BY_CANCER.general || []).filter((id) => RefData.TOX[id]);
    return ids.filter((id) => RefData.CTC[RefData.TOX[id].ctc]).map((id) => ({ id, name: RefData.TOX[id].name, c: RefData.CTC[RefData.TOX[id].ctc] }));
  }
  function rtogItems() {
    const ids = (RefData.TOX_BY_CANCER[cancer] || RefData.TOX_BY_CANCER.general || []).filter((id) => RefData.TOX[id]);
    const keys = [...new Set(ids.flatMap((id) => RefData.TOX[id].rtog || []))].filter((k) => RefData.RTOG[k]);
    return keys.map((k) => ({ id: k, name: RefData.RTOG[k].kind + ' ' + RefData.RTOG[k].organ, c: RefData.RTOG[k] }));
  }
  const hasFreq = () => toxItems().some((t) => t.id === FREQ_ID);
  const FREQ_ID = 'frequency';
  /** 頻尿次數：「frequency 2/hr, nocturia 3/night」（使用者指定寫法） */
  function freqLine() {
    const t = vals.tox;
    if (!hasFreq()) return '';
    const n = (v) => String(v == null ? '' : v).trim();
    return [n(t.freq) ? 'frequency ' + n(t.freq) + '/hr' : '', n(t.noct) ? 'nocturia ' + n(t.noct) + '/night' : ''].filter(Boolean).join(', ');
  }
  function toxLines() {
    const items = toxItems();
    const picked = items.filter((t) => Number(vals.tox.sel[t.id]) > 0);
    const out = picked.map((t) => RefData.toxLine(t.c, Number(vals.tox.sel[t.id])));
    // 頻尿次數接在頻尿那一級的下一行；沒選頻尿分級就放在 CTCAE 各項之後
    const f = freqLine();
    if (f) { const at = picked.findIndex((t) => t.id === FREQ_ID); out.splice(at >= 0 ? at + 1 : out.length, 0, f); }
    return out.concat(rtogItems().filter((t) => Number(vals.tox.rsel[t.id]) > 0).map((t) => RefData.toxLine(t.c, Number(vals.tox.rsel[t.id]))));
  }

  /** 清空所有欄位（癌別與視窗位置保留）；按兩下才清，避免誤按 */
  let clearArm = 0;
  function clearAll(btn) {
    if (!clearArm) {
      btn.textContent = '確定清空？';
      btn.classList.add('danger');
      clearArm = setTimeout(() => { clearArm = 0; if (btn.isConnected) { btn.textContent = '清空'; btn.classList.remove('danger'); } }, 3000);
      return;
    }
    clearTimeout(clearArm);
    clearArm = 0;
    vals = blank();
    examMsg = null;
    render();
    ctx.toast('已清空追蹤紀錄');
  }

  function lines() {
    return Followup.build(cancer, { ...vals, tox: { none: vals.tox.none, lines: toxLines() } });
  }

  // ------------------------------------------------------------------ 畫面
  function open(c) {
    ctx = c;
    if (c.cancer && c.cancer !== cancer) cancer = c.cancer;
    if (!cancer) cancer = 'prostate';
    if (pop) { render(); pop.querySelector('input, select').focus(); return; }
    lastFocus = document.activeElement;
    pop = ctx.el('div', { class: 'fu-pop', role: 'dialog', 'aria-label': '追蹤紀錄' });
    document.body.append(pop);
    render();
    place();
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('mousedown', onOutside, true);
    const first = pop.querySelector('.fu-form input');
    if (first) first.focus({ preventScroll: true });
  }

  function place() {
    if (!pop) return;
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    const p = pos || { left: window.innerWidth - w - 24, top: 60 }; // 工具列下方，盡量多留高度給表單
    pop.style.left = Math.max(8, Math.min(p.left, window.innerWidth - w - 8)) + 'px';
    pop.style.top = Math.max(8, Math.min(p.top, window.innerHeight - h - 8)) + 'px';
  }

  /** 拖動標題列移動視窗 */
  function dragStart(ev) {
    if (ev.button !== 0 || ev.target.closest('button, select, input')) return;
    ev.preventDefault();
    const r = pop.getBoundingClientRect();
    const dx = ev.clientX - r.left;
    const dy = ev.clientY - r.top;
    const move = (e) => { pos = { left: e.clientX - dx, top: e.clientY - dy }; place(); };
    const up = () => { document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up); };
    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', up);
  }

  function render() {
    const { el } = ctx;
    const head = el('div', { class: 'fu-head', onmousedown: dragStart, title: '拖動這一列可移動視窗' },
      el('b', { text: '追蹤紀錄' }),
      el('select', { 'aria-label': '癌別', onchange: (e) => { cancer = e.target.value; render(); } },
        ...ctx.cancers.map((x) => el('option', { value: x.id, text: x.name, selected: x.id === cancer }))),
      el('span', { class: 'note', text: '只存在記憶體，清除全部或換下一位時清空' }),
      el('button', { type: 'button', class: 'btn btn-sm fu-clear', text: '清空', title: '清空所有欄位（按兩下確認）', onclick: (e) => clearAll(e.currentTarget) }),
      el('button', { type: 'button', class: 'btn btn-sm fu-x', text: '✕', title: '關閉（Esc）；已填資料保留', 'aria-label': '關閉', onclick: close }));
    const prev = pop.querySelector('.fu-form');
    const keep = prev && prev.dataset.cancer === cancer ? prev.scrollTop : 0; // 重建表單時保留捲動位置
    const form = el('div', { class: 'fu-form', 'data-cancer': cancer }, ...Followup.templateFor(cancer).map(section));
    const preview = el('div', { class: 'fu-out' }, el('div', { class: 'fu-out-main' }), examBox());
    pop.replaceChildren(head, el('div', { class: 'fu-body' }, form, preview));
    form.scrollTop = keep;
    renderOut();
  }

  /** 只更新右邊模板與提醒（打字時不重建表單，焦點不跑掉） */
  function renderOut() {
    if (!pop) return;
    const { el } = ctx;
    const out = pop.querySelector('.fu-out-main');
    const ls = lines();
    const all = ls.map((l) => l.text).join('\n');
    const copy = (t) => ctx.copy(t).then(() => ctx.toast('已複製' + (t.includes('\n') ? '追蹤紀錄（' + t.split('\n').length + ' 行）' : '：' + t)));
    out.replaceChildren(
      el('div', { class: 'fu-out-head' }, el('b', { text: '模板' }),
        el('button', { type: 'button', class: 'btn btn-sm btn-primary', text: '複製全部', disabled: ls.length ? null : true, onclick: () => copy(all) })),
      ls.length
        ? el('ul', { class: 'fu-lines' }, ...ls.map((l) => el('li', {}, el('code', { text: l.text }),
          el('button', { type: 'button', class: 'btn btn-sm', text: '複製', title: '只複製這一行', onclick: () => copy(l.text) }))))
        : el('p', { class: 'ref-empty', text: '在左邊填入數據，模板就會出現在這裡。' }));
    for (const sec of Followup.templateFor(cancer).filter((x) => x.type === 'rt')) {
      const r = vals[sec.key] || {};
      const cur = pop.querySelector('input[data-k="' + sec.key + '.cur"]');
      if (cur) cur.classList.toggle('warn', Followup.rtNeedsCur(r, sec));
      const end = pop.querySelector('input[data-k="' + sec.key + '.end"]');
      if (end && end !== document.activeElement) end.value = r.end || '';
      const hint = pop.querySelector('.fu-endhint[data-for="' + sec.key + '"]');
      if (hint) hint.hidden = !(r.endAuto && r.end);
    }
  }

  /**
   * 模板下方的 Exam 貼上區：貼上檢驗報告或門診紀錄 → Followup.parseExam 找出日期與數值 → 併入左邊欄位。
   * 貼上就自動帶入；也可以打字後按「帶入」。帶入後清掉貼上的原文（不留在畫面、不存檔），只留帶入了什麼的摘要。
   */
  function examBox() {
    const { el } = ctx;
    const ta = el('textarea', { class: 'fu-exam-in', rows: '4', 'data-k': 'exam', spellcheck: 'false', autocomplete: 'off',
      'aria-label': '貼上檢查結果或門診紀錄', placeholder: '貼上檢驗報告或門診紀錄，自動帶入日期與數值\n例：PSA 報告、施打 ADT 的門診醫囑（Eligard 3M syringe…）' });
    const run = () => {
      const text = ta.value;
      if (!text.trim()) return;
      const r = Followup.parseExam(text, cancer);
      Followup.applyExam(vals, r);
      examMsg = r.found.length ? { ok: true, items: r.found } : { ok: false, items: [r.opd ? '門診紀錄裡沒有找到開立的 ADT' : '沒有找到這個癌別模板用得到的數值或施打紀錄'] };
      if (r.opd) examMsg.items.push('門診紀錄只抓開立藥物與日期，檢驗數值請貼檢驗報告');
      if (r.found.some((x) => /間隔沒寫明/.test(x))) examMsg.items.push('施打間隔只認紀錄裡明寫的 1M／3M／6M，請自行勾選');
      ta.value = '';
      render();
      ctx.toast(r.found.length ? '已帶入：' + r.found.length + ' 項' : '沒有找到可帶入的數據');
      const n = pop.querySelector('.fu-exam-in');
      if (n) n.focus({ preventScroll: true });
    };
    ta.addEventListener('paste', () => setTimeout(run, 0));
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); run(); } });
    return el('fieldset', { class: 'fu-sec fu-exam' },
      el('legend', {}, el('span', { text: 'Exam' }), el('small', { class: 'note-inline', text: '貼上自動帶入，原文不保留' }),
        el('button', { type: 'button', class: 'btn btn-sm', text: '帶入', title: '打字或修改後按這裡（⌘/Ctrl+Enter）', onclick: run })),
      ta,
      examMsg ? el('ul', { class: 'fu-exam-msg' + (examMsg.ok ? '' : ' none') }, ...examMsg.items.map((t) => el('li', { text: t }))) : null);
  }

  const field = (label, ...kids) => ctx.el('label', { class: 'fu-field' }, ctx.el('span', { class: 'fu-lab', text: label }), ...kids);

  function input(obj, key, type, dataK, attrs, after) {
    return ctx.el('input', {
      type, value: obj[key] || '', 'data-k': dataK, autocomplete: 'off', ...(attrs || {}),
      oninput: (e) => { obj[key] = e.target.value; if (after) after(); renderOut(); },
      // 日期：點欄位任何地方都直接跳出日曆
      onclick: type === 'date' ? (e) => { try { e.target.showPicker(); } catch (_) { /* 舊瀏覽器只能點圖示 */ } } : null,
    });
  }

  // 有 datalist 的欄位：已有值時瀏覽器只列相符項目，點進去先暫時清空（原值變淡字），沒選也沒打字離開就放回
  function pickInput(obj, key, dataK, attrs) {
    let prev = null;
    const node = input(obj, key, 'text', dataK, attrs);
    const ph = node.placeholder;
    node.addEventListener('input', () => { prev = null; });
    node.addEventListener('focus', () => {
      if (!obj[key]) return;
      prev = obj[key];
      node.placeholder = prev;
      node.value = '';
    });
    node.addEventListener('click', () => { try { node.showPicker(); } catch (_) { /* 不支援就照常 */ } });
    node.addEventListener('blur', () => {
      if (prev !== null && node.value === '') node.value = prev;
      prev = null;
      node.placeholder = ph;
    });
    return node;
  }

  // 兩三個選項的切換鈕；再點一次已選的就取消
  function seg(obj, key, opts, label) {
    return ctx.el('span', { class: 'ref-seg small fu-seg', role: 'group', 'aria-label': label },
      ...opts.map((o) => ctx.el('button', { type: 'button', class: obj[key] === o ? 'active' : '', 'aria-pressed': String(obj[key] === o), text: o,
        onclick: (e) => {
          obj[key] = obj[key] === o ? '' : o;
          for (const b of e.target.parentNode.children) { const on = obj[key] === b.textContent; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); }
          renderOut();
        } })));
  }

  const txt = (t) => ctx.el('span', { class: 'fu-sep', text: t });

  const objFor = (key, init) => vals[key] || (vals[key] = init);

  function section(sec) {
    const { el } = ctx;
    const box = (...kids) => el('fieldset', { class: 'fu-sec' }, el('legend', { text: sec.title ? sec.label + '（' + sec.title + '）' : sec.label }), ...kids);
    if (sec.type === 'rt') {
      const r = objFor(sec.key, { cur: '', total: '', start: '', end: '', endAuto: true });
      const auto = () => {
        if (!sec.estimate || !r.endAuto) return;
        const n = (Number(r.total) || 0) + (sec.boost ? Number(r.btotal) || 0 : 0);
        r.end = Followup.estimateEnd(r.start, n || '');
      };
      const k = sec.key;
      return box(
        el('div', { class: 'fu-row' },
          field('次數', input(r, 'cur', 'number', k + '.cur', { min: '0', step: '1', class: 'fu-num', 'aria-label': '目前次數', placeholder: '目前' }),
            txt('/'), input(r, 'total', 'number', k + '.total', { min: '1', step: '1', class: 'fu-num', 'aria-label': '總次數', placeholder: '總' }, auto), txt('fx')),
          sec.boost ? field('boost', input(r, 'bcur', 'number', k + '.bcur', { min: '0', step: '1', class: 'fu-num', 'aria-label': 'boost 目前次數', placeholder: '目前' }),
            txt('/'), input(r, 'btotal', 'number', k + '.btotal', { min: '0', step: '1', class: 'fu-num', 'aria-label': 'boost 總次數', placeholder: '總' }, auto), txt('fx')) : null),
        el('div', { class: 'fu-row' },
          field('日期', input(r, 'start', 'date', k + '.start', { 'aria-label': '起始日' }, auto),
            txt('～'), input(r, 'end', 'date', k + '.end', { 'aria-label': '結束日' }, () => { r.endAuto = !r.end; auto(); })),
          sec.estimate ? el('small', { class: 'fu-endhint', 'data-for': k, hidden: true, text: '估算', title: '結束日依起始日與總次數估算（週一至週五，未扣假日），可修改' }) : null));
    }
    if (sec.type === 'course') {
      const c = objFor(sec.key, { drug: '', cur: '', total: '', start: '', end: '', last: '' });
      const k = sec.key;
      const listId = 'fu-dl-' + k;
      return box(el('div', { class: 'fu-row' },
        sec.terms ? seg(c, 'term', sec.terms, '療程長短') : null,
        sec.intervals ? seg(c, 'q', sec.intervals, '施打間隔') : null,
        sec.drug ? field('藥物', pickInput(c, 'drug', k + '.drug', { list: listId, class: 'fu-drug', placeholder: sec.drug[0] }),
          el('datalist', { id: listId }, ...sec.drug.map((d) => el('option', { value: d })))) : null,
        sec.cycles ? field('C', input(c, 'cur', 'number', k + '.cur', { min: '0', step: '1', class: 'fu-num', 'aria-label': '目前 cycle', placeholder: '目前' }),
          txt('/'), input(c, 'total', 'number', k + '.total', { min: '1', step: '1', class: 'fu-num', 'aria-label': '總 cycle', placeholder: '總' })) : null,
        sec.range ? field('日期', input(c, 'start', 'date', k + '.start', { 'aria-label': '起始日' }), txt('~'), input(c, 'end', 'date', k + '.end', { 'aria-label': '結束日' })) : null,
        sec.last ? field('last', input(c, 'last', 'date', k + '.last', { 'aria-label': sec.lastLabel || '最後一次', title: sec.lastLabel || '最後一次' })) : null));
    }
    if (sec.type === 'weight') {
      const w = objFor(sec.key, { base: '', now: '' });
      return box(el('div', { class: 'fu-row' },
        field('治療前', input(w, 'base', 'text', sec.key + '.base', { class: 'fu-val', inputmode: 'decimal', 'aria-label': '治療前 kg' }), txt('→')),
        field('目前', input(w, 'now', 'text', sec.key + '.now', { class: 'fu-val', inputmode: 'decimal', 'aria-label': '目前 kg' }), txt('kg'))));
    }
    if (sec.type === 'event') {
      const e = objFor(sec.key, { kind: '', date: '' });
      return box(el('div', { class: 'fu-row' },
        field('種類', el('select', { 'data-k': sec.key + '.kind', onchange: (ev) => { e.kind = ev.target.value; renderOut(); } },
          el('option', { value: '', text: '—', selected: !e.kind }), ...sec.kinds.map((x) => el('option', { value: x, text: x, selected: e.kind === x })))),
        field('日期', input(e, 'date', 'date', sec.key + '.date'))));
    }
    if (sec.type === 'free') {
      const f = objFor(sec.key, { text: '' });
      return box(input(f, 'text', 'text', sec.key + '.text', { class: 'fu-free', placeholder: '例：Foley removed' }));
    }
    if (sec.type === 'series') {
      const list = objFor(sec.key, [{ v: '', d: '' }]);
      return box(
        ...list.map((x, i) => el('div', { class: 'fu-row' },
          input(x, 'v', 'text', sec.key + '.' + i + '.v', { placeholder: sec.placeholder || '數值', class: 'fu-val', inputmode: 'decimal', 'aria-label': sec.label + ' 數值' }),
          input(x, 'd', 'date', sec.key + '.' + i + '.d', { 'aria-label': sec.label + ' 日期' }),
          list.length > 1 ? el('button', { type: 'button', class: 'btn btn-sm fu-del', text: '✕', title: '刪除這一筆', 'aria-label': '刪除這一筆 ' + sec.label,
            onclick: () => { list.splice(i, 1); render(); } }) : null,
          i === list.length - 1 ? el('button', { type: 'button', class: 'btn btn-sm', text: '＋ 新增', title: '依日期由舊到新排列；沒填日期的照輸入順序', onclick: () => {
            list.push({ v: '', d: '' });
            render();
            const n = pop.querySelector('input[data-k="' + sec.key + '.' + (list.length - 1) + '.v"]');
            if (n) n.focus();
          } }) : null)));
    }
    if (sec.type === 'tox') {
      const t = vals.tox;
      const rtog = t.scale === 'rtog';
      const items = rtog ? rtogItems() : toxItems();
      const sel = rtog ? t.rsel : t.sel;
      const count = (o, list) => list.filter((x) => Number(o[x.id]) > 0).length;
      const tab = (k, label, n) => el('button', { type: 'button', class: t.scale === k ? 'active' : '', 'aria-pressed': String(t.scale === k), 'data-scale': k,
        text: label + (n ? '（' + n + '）' : ''), onclick: () => { t.scale = k; render(); } });
      return el('fieldset', { class: 'fu-sec' },
        el('legend', {}, el('span', { text: '副作用' }),
          el('span', { class: 'ref-seg small fu-scale', role: 'group', 'aria-label': '分級標準', title: 'CTCAE 與 RTOG 選的都會輸出；切換只換顯示的清單' },
            tab('ctcae', 'CTCAE', count(t.sel, toxItems())), tab('rtog', 'RTOG', count(t.rsel, rtogItems()))),
          el('label', { class: 'fu-check', title: '輸出「' + Followup.NO_TOX + '」' },
            el('input', { type: 'checkbox', checked: t.none ? true : null, onchange: (e) => { t.none = e.target.checked; render(); } }),
            el('span', { text: '尚未出現（nil）' }))),
        el('div', { class: 'fu-tox' }, ...items.map((it) => el('label', { class: 'fu-field' }, el('span', { text: it.name }),
          el('select', { disabled: t.none ? true : null, 'aria-label': it.name, 'data-tox': it.id, onchange: (e) => { sel[it.id] = e.target.value; render(); const n = pop.querySelector('select[data-tox="' + it.id + '"]'); if (n) n.focus(); } },
            el('option', { value: '', text: '—', selected: !sel[it.id] }),
            ...it.c.g.map((g, i) => (it.c.s && it.c.s[i] ? el('option', { value: String(i + 1), text: 'Gr. ' + (i + 1) + ' ' + it.c.s[i], selected: String(sel[it.id]) === String(i + 1) }) : null)))))),
        hasFreq() ? el('div', { class: 'fu-row fu-freq' },
          field('頻尿 frequency', input(t, 'freq', 'text', 'tox.freq', { class: 'fu-num', inputmode: 'decimal', disabled: t.none ? true : null, 'aria-label': '頻尿每小時次數' }), txt('/hr')),
          field('nocturia', input(t, 'noct', 'text', 'tox.noct', { class: 'fu-num', inputmode: 'decimal', disabled: t.none ? true : null, 'aria-label': '夜尿每晚次數' }), txt('/night'))) : null);
    }
    return null;
  }

  window.FollowupView = { open, reset, close };
})();
