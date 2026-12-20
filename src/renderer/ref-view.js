/* global RefData */
/*
 * OAR／Toxicity／MO 三個參考分頁（資料在 shared/refdata.js）。
 * 版面一律「左邊清單、右邊內容」：使用者點選想看的項目，一次只顯示一項；整頁不捲動，必要時只有內容區捲動。
 * 只顯示內建／設定裡的參考資料，不讀也不存任何病歷；Dx 只用來自動選癌別。
 * app.js 呼叫 RefView.mount(host, ctx)、RefView.render(kind)；
 * ctx：el、toast、copy(text)、open(url)、openNccn(url)、getDx()、getData()（RefData.load 的結果）、getSites()（Dx 部位選單）。
 */
(function () {
  'use strict';

  let host = null;
  let ctx = null;
  const state = {
    cancer: '', picked: false, pick: null, lastDx: null,
    regimen: {}, tox: {}, toxView: 'grade', mo: {},
    calc: { total: '', perFx: '', fx: '' }, order: [], customAb: '',
  };

  function mount(node, c) { host = node; ctx = c; }

  /** Dx 變了就重新依 Dx 選癌別（沒有專屬資料的癌別用「其他」通用表）；使用者手動選過、且 Dx 沒變則保留 */
  function syncCancer() {
    const dx = ctx.getDx();
    if (dx !== state.lastDx) {
      state.lastDx = dx;
      if (String(dx || '').trim()) {
        state.cancer = RefData.cancerFromDx(dx) || 'general';
        state.picked = false;
        state.pick = null;
      }
    }
    if (!state.cancer) state.cancer = 'hn';
  }

  /** Dx 部位選單（設定「Dx 部位選單」，與整理頁相同）→ [{ group, label, dx, id }]，id＝對應的參考資料癌別 */
  function dxItems() {
    const groups = (ctx.getSites && ctx.getSites()) || [];
    const out = [];
    for (const g of groups) for (const it of g.items) out.push({ group: g.group, label: it.label, dx: it.dx, id: RefData.cancerFromDx(it.dx) || 'general' });
    return out;
  }

  /** 目前在選單上要顯示的 Dx 項目：手動選的 > 依 Dx 文字找到的 > 第一個對應到目前癌別的 */
  function curItem(items) {
    if (state.pick) {
      const it = items.find((x) => x.group === state.pick.group && x.label === state.pick.label);
      if (it) return it;
    }
    const dx = String(ctx.getDx() || '').toLowerCase();
    if (!state.picked && dx) {
      const it = items.find((x) => x.id === state.cancer && dx.includes(x.dx.toLowerCase()))
        || items.find((x) => x.id === state.cancer && dx.includes(x.label.toLowerCase()));
      if (it) return it;
    }
    if (state.cancer === 'general') return null;
    return items.find((x) => x.id === state.cancer) || null;
  }

  /** 畫面上的癌別名稱（選了 Dx 項目就用它的名稱） */
  function curName() {
    const it = curItem(dxItems());
    return it && it.id === state.cancer && state.cancer === 'general' ? it.label : cancerOf(state.cancer).name;
  }

  const cancerOf = (id) => RefData.CANCERS.find((c) => c.id === id) || RefData.CANCERS[0];

  function srcLink(data, id, label) {
    const s = data.SRC[id];
    if (!s) return null;
    return ctx.el('button', {
      type: 'button', class: 'ref-link', title: s.cite + '\n' + s.url, text: (label || s.name) + ' ↗',
      onclick: () => ctx.open(s.url),
    });
  }

  // ---------------------------------------------------------------- 共用：癌別列、左側清單
  function header(kind) {
    const { el } = ctx;
    const fromDx = !state.picked && String(ctx.getDx() || '').trim() && (RefData.cancerFromDx(ctx.getDx()) || 'general') === state.cancer;
    const pick = (id) => { state.cancer = id; state.picked = true; state.pick = null; render(kind); };
    const pickItem = (it) => { state.cancer = it.id; state.picked = true; state.pick = { group: it.group, label: it.label }; render(kind); };
    const items = dxItems();
    const cur = curItem(items);
    const groups = [...new Set(items.map((x) => x.group))];
    const curGroup = cur ? cur.group : '';
    const siteSel = el('select', { 'aria-label': '部位', title: '與整理頁 Dx 部位選單相同（設定可改）', onchange: (e) => pickItem(items.find((x) => x.group === e.target.value)) },
      cur ? null : el('option', { value: '', text: '部位…', selected: true, disabled: true }),
      ...groups.map((g) => el('option', { value: g, text: g, selected: g === curGroup })));
    const cancerSel = el('select', { 'aria-label': '癌別', onchange: (e) => pickItem(items[Number(e.target.value)]) },
      cur ? null : el('option', { value: '', text: '癌別…', selected: true, disabled: true }),
      ...items.map((x, i) => [x, i]).filter(([x]) => x.group === curGroup).map(([x, i]) => el('option', { value: String(i), text: x.label + (x.id === 'general' ? '（通用）' : ''), selected: x === cur })));
    const general = state.cancer === 'general';
    const hint = general
      ? el('span', { class: 'ref-hint warn', text: (cur ? '「' + cur.label + '」' : '此癌別') + '沒有專屬資料，顯示通用表（轉移 SBRT、QUANTEC）', title: '可在「其他」選其他癌別' })
      : (fromDx ? el('span', { class: 'ref-hint', text: '依 Dx 帶入' }) : null);
    return el('div', { class: 'ref-head' },
      el('div', { class: 'ref-seg', role: 'group', 'aria-label': '常見癌別' },
        ...RefData.COMMON.map(([id, t]) => el('button', { type: 'button', class: id === state.cancer ? 'active' : '', 'aria-pressed': String(id === state.cancer), text: t, onclick: () => pick(id) }))),
      el('span', { class: 'ref-sep' }),
      el('span', { class: 'ref-label', text: '其他' }), siteSel, cancerSel, hint,
      kind === 'tox' && window.FollowupView ? el('button', {
        type: 'button', class: 'btn btn-sm ref-fu', text: '追蹤紀錄', title: '填 RT 次數、ADT、PSA、副作用等，產生可複製的追蹤模板（只存在記憶體）',
        onclick: () => window.FollowupView.open({ el, toast: ctx.toast, copy: ctx.copy, cancer: state.cancer, cancers: RefData.CANCERS.map((c) => ({ id: c.id, name: c.name })) }),
      }) : null);
  }

  /** 左側清單：items＝[{ id, title, sub, group }]，cur＝目前選的 id；group 改變時插入分組標題 */
  function nav(label, items, cur, onPick, extra) {
    const { el } = ctx;
    const rows = [];
    let last = null;
    for (const it of items) {
      if (it.group && it.group !== last) { rows.push(el('div', { class: 'ref-nav-group', text: it.group })); last = it.group; }
      rows.push(el('button', {
        type: 'button', class: 'ref-nav-item' + (it.id === cur ? ' active' : ''), 'aria-current': it.id === cur ? 'true' : null,
        onclick: () => onPick(it.id),
      }, el('span', { class: 'ref-nav-title', text: it.title }), it.sub ? el('span', { class: 'ref-nav-sub', text: it.sub }) : null));
    }
    return el('nav', { class: 'ref-nav', 'aria-label': label },
      el('div', { class: 'ref-nav-label', text: label }),
      el('div', { class: 'ref-nav-list' }, ...rows),
      extra || null);
  }

  const emptyBody = (text, extra) => ctx.el('div', { class: 'ref-body' }, ctx.el('section', { class: 'ref-pane' }, ctx.el('p', { class: 'ref-empty', text }), extra || null));

  // ---------------------------------------------------------------- OAR
  const splitLabel = (label) => { const i = label.indexOf('（'); return i < 0 ? [label, ''] : [label.slice(0, i), label.slice(i + 1).replace(/）$/, '')]; };

  function oarView(data) {
    const { el } = ctx;
    const own = data.OAR[state.cancer] || [];
    // 清單順序：hypofx → conventional → SBRT（使用者指定），QUANTEC 綜論放最後
    const list = RefData.sortByFx(own).concat([{ ...RefData.QUANTEC, group: '綜論' }]);
    const reg = list.find((r) => r.id === state.regimen[state.cancer]) || list[0];
    const items = list.map((r) => { const [t, s] = splitLabel(r.label); return { id: r.id, title: t, sub: s, group: r.group }; });
    const left = nav('Regimen', items, reg.id, (id) => { state.regimen[state.cancer] = id; render('oar'); },
      own.length ? null : el('p', { class: 'ref-nav-note', text: '此癌別尚無試驗專屬的 OAR 表，先看 QUANTEC。' }));

    const src = data.SRC[reg.src];
    const [title, sub] = splitLabel(reg.label);
    const copyOar = (g) => ctx.copy(RefData.oarLine(g)).then(() => ctx.toast('已複製：' + g.oar + '（' + g.rows.length + ' 項）'));
    const body = [];
    for (const g of RefData.groupRows(reg.rows)) {
      g.rows.forEach((row, i) => body.push(el('tr', { class: i ? '' : 'grp' },
        i ? null : el('th', { rowspan: String(g.rows.length), scope: 'row', text: g.oar }),
        el('td', { text: row.metric }), el('td', { class: 'num lim', text: row.limit }),
        el('td', { text: row.variation }), el('td', { class: 'ref-note', text: row.note }),
        i ? null : el('td', { rowspan: String(g.rows.length), class: 'copy' },
          el('button', { type: 'button', class: 'btn btn-sm', text: '複製', title: '複製 ' + g.oar + ' 的全部限制（不含來源）', onclick: () => copyOar(g) })))));
    }
    const table = reg.rows.length
      ? el('div', { class: 'ref-scroll' }, el('table', { class: 'ref-table oar-table' },
        el('colgroup', {}, ...['oar', 'metric', 'limit', 'var', 'note', 'copy'].map((c) => el('col', { class: 'c-' + c }))),
        el('thead', {}, el('tr', {}, ...['OAR', '指標', '限制', '可接受偏差', '備註', ''].map((h) => el('th', { text: h })))),
        el('tbody', {}, ...body)))
      : el('p', { class: 'ref-empty', text: '這個 regimen 的試驗沒有列 OAR 限制，請參考左側 QUANTEC。' });
    const center = el('section', { class: 'ref-pane' },
      el('div', { class: 'ref-pane-head' },
        el('h3', {}, el('span', { text: title }), sub ? el('small', { text: sub }) : null),
        srcLink(data, reg.src, '原文')),
      el('p', { class: 'ref-meta', title: src ? src.cite : '', text: [src ? src.name : '', reg.note, '⚠ 只用在同一分次，不同分次不可互相套用。'].filter(Boolean).join('　') }),
      table);
    return el('div', { class: 'ref-body three' }, left, center, bedCalc(data));
  }

  /** BED／EQD2 計算器：總劑量、單次、次數填任兩個 */
  function bedCalc(data) {
    const { el } = ctx;
    const num = (v) => (String(v).trim() === '' ? null : Number(v));
    const last = state.order.filter((k) => num(state.calc[k]) > 0).slice(-2);
    const given = {};
    for (const k of last) given[k] = num(state.calc[k]);
    const dose = last.length === 2 ? RefData.solveDose(given) : null;
    const fmt = (v) => (Math.round(v * 10) / 10).toFixed(1);
    const refocus = (k) => { const n = host.querySelector('.bed input[data-k="' + k + '"]'); if (n) n.focus(); };
    const field = (k, label, unit) => el('label', { class: 'bed-field' }, el('span', { text: label }),
      el('span', { class: 'bed-input' },
        el('input', {
          type: 'number', min: '0', step: 'any', inputmode: 'decimal', value: state.calc[k], 'data-k': k,
          placeholder: dose && !last.includes(k) ? fmt(dose[k]) : '',
          oninput: (e) => {
            state.calc[k] = e.target.value;
            state.order = state.order.filter((x) => x !== k).concat(e.target.value.trim() ? [k] : []);
            render('oar');
            refocus(k);
          },
        }), el('span', { class: 'unit', text: unit })));
    const cur = state.cancer;
    const tumor = [];
    const t = data.TUMOR_AB[cur];
    if (t) tumor.push({ name: cur === 'general' ? curName() + '（慣用）' : cancerOf(cur).name, ab: t.ab, src: t.src, note: t.note, hl: true });
    for (const [id] of RefData.COMMON) {
      if (id === cur || !data.TUMOR_AB[id]) continue;
      const x = data.TUMOR_AB[id];
      tumor.push({ name: cancerOf(id).name, ab: x.ab, src: x.src, note: x.note });
    }
    const cab = num(state.customAb);
    const row = (r) => el('tr', { class: r.hl ? 'hl' : '', title: r.note || '' },
      el('td', {}, el('span', { text: r.name + ' ' }), r.src ? srcLink(data, r.src, 'ⓘ') : null),
      el('td', { class: 'num', text: String(r.ab) }),
      el('td', { class: 'num', text: dose ? fmt(RefData.bed(dose.total, dose.perFx, r.ab)) : '—' }),
      el('td', { class: 'num', text: dose ? fmt(RefData.eqd2(dose.total, dose.perFx, r.ab)) : '—' }));
    const group = (label, list) => (list.length ? [el('tr', { class: 'bed-group' }, el('th', { colspan: '4', text: label })), ...list.map(row)] : []);
    return el('aside', { class: 'ref-pane bed' },
      el('div', { class: 'ref-pane-head' }, el('h3', { text: 'BED／EQD2' })),
      el('div', { class: 'bed-inputs' }, field('total', '總劑量', 'Gy'), field('perFx', '單次', 'Gy'), field('fx', '次數', 'fx')),
      el('p', { class: 'ref-meta bed-eq', text: dose ? fmt(dose.total) + ' Gy ＝ ' + fmt(dose.perFx) + ' Gy × ' + (Math.round(dose.fx * 100) / 100) + ' fx' : '填任兩欄，第三欄自動算出' }),
      el('div', { class: 'ref-scroll' }, el('table', { class: 'ref-table bed-table' },
        el('colgroup', {}, el('col', {}), el('col', { class: 'c-n' }), el('col', { class: 'c-n' }), el('col', { class: 'c-n' })),
        el('thead', {}, el('tr', {}, ...['', 'α/β', 'BED', 'EQD2'].map((h) => el('th', { text: h })))),
        el('tbody', {}, ...group('腫瘤', tumor), ...group('正常組織', RefData.OAR_AB),
          ...group('自訂', cab > 0 ? [{ name: '自訂', ab: cab }] : [])))),
      el('label', { class: 'bed-field bed-custom' }, el('span', { text: '自訂 α/β' }),
        el('span', { class: 'bed-input' },
          el('input', { type: 'number', min: '0', step: 'any', value: state.customAb, 'data-k': 'ab', oninput: (e) => { state.customAb = e.target.value; render('oar'); refocus('ab'); } }),
          el('span', { class: 'unit', text: 'Gy' }))),
      el('p', { class: 'ref-meta', text: 'BED = nd(1 + d/(α/β))；EQD2 = BED ÷ (1 + 2/(α/β))；未考慮治療時間。ⓘ＝α/β 依據。' }));
  }

  // ---------------------------------------------------------------- Toxicity
  function toxView(data) {
    const { el } = ctx;
    const ids = (data.TOX_BY_CANCER[state.cancer] || []).filter((id) => data.TOX[id]);
    if (!ids.length) return emptyBody('「' + curName() + '」尚未建立副作用資料。');
    const curId = ids.includes(state.tox[state.cancer]) ? state.tox[state.cancer] : ids[0];
    const t = data.TOX[curId];
    const left = nav('副作用', ids.map((id) => ({ id, title: data.TOX[id].name, sub: (RefData.CTC[data.TOX[id].ctc] || {}).term || '' })), curId,
      (id) => { state.tox[state.cancer] = id; render('tox'); });
    const views = [['grade', '分級'], ['mgmt', '處理與用藥']];
    const seg = el('div', { class: 'ref-seg small', role: 'tablist', 'aria-label': '內容' }, ...views.map(([k, txt]) => el('button', {
      type: 'button', role: 'tab', 'aria-selected': String(state.toxView === k), class: state.toxView === k ? 'active' : '', text: txt, 'data-view': k,
      onclick: () => { state.toxView = k; render('tox'); },
    })));
    const c = RefData.CTC[t.ctc];
    const head = el('div', { class: 'ref-pane-head' },
      el('h3', {}, el('span', { text: t.name }), c ? el('small', { text: c.term }) : null), seg);
    const content = state.toxView === 'grade' ? gradeTable(data, t) : mgmtView(data, t);
    return el('div', { class: 'ref-body two' }, left, el('section', { class: 'ref-pane' }, head, content));
  }

  /** 分級條列：CTCAE 與 RTOG 每級一行（症狀簡述＋原文＋一鍵複製「Gr. 2 proctitis : bleeding, mucus, urgency」） */
  function gradeTable(data, t) {
    const { el } = ctx;
    const has = (v) => v && v !== '—' && v !== '-';
    const block = (title, srcId, c, cls) => {
      const copyOne = (n) => { const line = RefData.toxLine(c, n); return ctx.copy(line).then(() => ctx.toast('已複製：' + line)); };
      return [
        el('div', { class: 'tox-head' }, el('h4', { class: 'ref-sub', text: title }), srcLink(data, srcId, '原文')),
        el('ul', { class: 'tox-grades ' + cls }, ...c.g.map((g, i) => (has(g) ? el('li', {},
          el('span', { class: 'tox-gr g' + (i + 1), text: 'Gr. ' + (i + 1) }),
          el('div', { class: 'tox-txt' }, el('b', { text: (c.s && c.s[i]) || '' }), el('span', { class: 'ref-note', text: g })),
          c.s && c.s[i] ? el('button', { type: 'button', class: 'btn btn-sm', text: '複製', title: RefData.toxLine(c, i + 1), onclick: () => copyOne(i + 1) }) : el('span')) : null))),
      ];
    };
    const parts = [];
    const c = RefData.CTC[t.ctc];
    if (c) parts.push(...block('CTCAE v6.0　' + c.term, 'ctcae6', c, 'ctcae'));
    for (const k of t.rtog || []) {
      const r = RefData.RTOG[k];
      if (r) parts.push(...block('RTOG ' + r.kind + '　' + r.organ, r.kind === '急性' ? 'rtogAcute' : 'rtogLate', r, 'rtog'));
    }
    parts.push(el('p', { class: 'ref-meta', text: '複製格式：Gr. 級數 名稱 : 症狀簡述（RTOG 名稱前加 RTOG）。簡述為本工具依原文縮寫（三個字以內），判讀以灰字原文為準；RTOG 無 Grade 5 列（G5＝死亡）。' }));
    return el('div', { class: 'ref-scroll tox-list' }, ...parts);
  }

  /** 處理與用藥：依類別分段（評估→預防→一般照護→治療→不建議→補充），藥物另成一段 */
  const MGMT_CATS = [['eval', '先評估／排除'], ['prev', '預防'], ['care', '一般照護'], ['tx', '治療'], ['no', '不建議／證據不足'], ['more', '補充']];
  function mgmtView(data, t) {
    const { el } = ctx;
    const drugs = t.drugs || [];
    const items = (t.mgmt || []).map(([txt, s, cat]) => ({ txt, s, cat: cat || 'tx' }));
    const parts = [];
    for (const [k, label] of MGMT_CATS) {
      const list = items.filter((x) => x.cat === k);
      if (!list.length) continue;
      parts.push(el('section', { class: 'mgmt-sec ' + k },
        el('h4', { class: 'ref-sub', text: label }),
        el('ul', { class: 'ref-mgmt' }, ...list.map((x) => el('li', {}, el('span', { text: x.txt + ' ' }), srcLink(data, x.s))))));
    }
    parts.push(el('section', { class: 'mgmt-sec drugs' }, el('h4', { class: 'ref-sub', text: '常用藥物' }),
      drugs.length
        ? el('ul', { class: 'drug-list' }, ...drugs.map((d) => el('li', {},
          el('div', { class: 'drug-main' }, el('b', { text: d.name }), el('span', { text: d.dose })),
          el('div', { class: 'drug-links' }, srcLink(data, d.src, '實證'),
            d.tw ? el('button', { type: 'button', class: 'ref-link', text: '衛教單張 ↗', title: d.tw, onclick: () => ctx.open(d.tw) }) : el('span', { class: 'ref-note', text: RefData.NO_TW })))))
        : el('p', { class: 'ref-empty', text: '所附指引未建議特定藥物。' })));
    parts.push(el('p', { class: 'ref-meta', text: '⚠ 用藥前請依病人狀況與最新仿單調整。台灣醫院衛教單張多為臺北市立聯合醫院用藥指導單張。' }));
    return el('div', { class: 'ref-scroll mgmt' }, ...parts);
  }

  // ---------------------------------------------------------------- MO
  function moView(data) {
    const { el } = ctx;
    const list = data.MO[state.cancer] || [];
    const nccn = (RefData.NCCN || {})[state.cancer];
    const nccnBtn = nccn && ctx.openNccn ? el('button', { type: 'button', class: 'btn btn-sm ref-nccn', text: 'NCCN 指引 ↗', title: '用瀏覽器開啟 nccn.org（需自行登入）；不會送出病人資料', onclick: () => ctx.openNccn(nccn) }) : null;
    if (!list.length) return emptyBody('「' + curName() + '」尚未建立藥物資料。', nccnBtn);
    const idx = Math.min(state.mo[state.cancer] || 0, list.length - 1);
    const m = list[idx];
    const left = nav('藥物', list.map((x, i) => ({ id: i, title: x.drug, sub: x.stage ? '' : x.timing, group: x.stage })), idx, (i) => { state.mo[state.cancer] = i; render('mo'); }, nccnBtn);
    const srcs = [].concat(m.src || []).filter((id) => data.SRC[id]);
    const copy = () => ctx.copy(m.drug + '：' + m.dose + '（' + m.timing + '）').then(() => ctx.toast('已複製：' + m.drug));
    const dl = el('dl', { class: 'ref-dl' },
      ...[['用法用量', m.dose], ['使用時機', m.timing], ['常見副作用', m.ae], ['建議／備註', m.note]].filter(([, v]) => v)
        .flatMap(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })]),
      el('dt', { text: '來源' }), el('dd', {}, el('ul', { class: 'ref-srcs' }, ...srcs.map((id) => el('li', {}, el('span', { text: data.SRC[id].cite + ' ' }), srcLink(data, id, data.SRC[id].name))))));
    return el('div', { class: 'ref-body two' }, left,
      el('section', { class: 'ref-pane' },
        el('div', { class: 'ref-pane-head' }, el('h3', {}, el('span', { text: m.drug }), m.stage ? el('small', { text: m.stage }) : null),
          el('button', { type: 'button', class: 'btn btn-sm', text: '複製用法', onclick: copy })),
        el('div', { class: 'ref-scroll' }, dl,
          el('p', { class: 'ref-meta', text: '⚠ 建議強度取自所附指引（攝護腺為 EAU 2026）；用法用量與「仿單」副作用取自美國 FDA 仿單，台灣仿單與健保給付條件可能不同；實際使用請依腎肝功能、體能狀態與腫瘤內科決定。' }))));
  }

  function render(kind) {
    if (!host) return;
    syncCancer();
    let data;
    try { data = ctx.getData(); } catch (e) { data = RefData.load(''); ctx.toast('參考資料設定有誤，改用內建：' + e.message); }
    const body = kind === 'oar' ? oarView(data) : kind === 'tox' ? toxView(data) : moView(data);
    host.dataset.kind = kind;
    host.replaceChildren(header(kind), body);
  }

  window.RefView = { mount, render };
})();
