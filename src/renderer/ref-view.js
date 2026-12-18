/* global RefData */
/*
 * OAR／Toxicity／MO 三個參考分頁（資料在 shared/refdata.js）。
 * 只顯示內建／設定裡的參考資料，不讀也不存任何病歷；Dx 只用來自動選癌別。
 * app.js 呼叫 RefView.mount(host, ctx)、RefView.render(kind)；
 * ctx：el、toast、copy(text)、open(url)、getDx()、getData()（RefData.load 的結果）。
 */
(function () {
  'use strict';

  let host = null;
  let ctx = null;
  const state = { cancer: '', picked: false, lastDx: null, regimen: {}, calc: { total: '', perFx: '', fx: '' }, order: [], customAb: '' };

  function mount(node, c) { host = node; ctx = c; }

  /** Dx 變了就重新依 Dx 選癌別；使用者手動選過、且 Dx 沒變則保留 */
  function syncCancer() {
    const dx = ctx.getDx();
    if (dx !== state.lastDx) {
      state.lastDx = dx;
      const id = RefData.cancerFromDx(dx);
      if (id) { state.cancer = id; state.picked = false; }
    }
    if (!state.cancer) state.cancer = 'hn';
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

  function header(kind) {
    const { el } = ctx;
    const cur = cancerOf(state.cancer);
    const fromDx = !state.picked && RefData.cancerFromDx(ctx.getDx()) === state.cancer;
    const pick = (id) => { state.cancer = id; state.picked = true; render(kind); };
    const sites = [...new Set(RefData.CANCERS.map((c) => c.site))];
    const siteSel = el('select', { 'aria-label': '部位', onchange: (e) => pick(RefData.CANCERS.find((c) => c.site === e.target.value).id) },
      ...sites.map((s) => el('option', { value: s, text: s, selected: s === cur.site })));
    const cancerSel = el('select', { 'aria-label': '癌別', onchange: (e) => pick(e.target.value) },
      ...RefData.CANCERS.filter((c) => c.site === cur.site).map((c) => el('option', { value: c.id, text: c.name, selected: c.id === cur.id })));
    return el('div', { class: 'ref-head' },
      el('div', { class: 'ref-common', role: 'group', 'aria-label': '常見癌別' },
        ...RefData.COMMON.map(([id, t]) => el('button', { type: 'button', class: 'btn btn-sm' + (id === state.cancer ? ' active' : ''), text: t, onclick: () => pick(id) }))),
      el('label', { class: 'ref-pick' }, '部位 ', siteSel),
      el('label', { class: 'ref-pick' }, '癌別 ', cancerSel),
      el('span', { class: 'ref-hint', text: fromDx ? '已依 Dx 帶入' : '' }));
  }

  // ---------------------------------------------------------------- OAR
  function oarView(data) {
    const { el } = ctx;
    const list = (data.OAR[state.cancer] || []).concat([RefData.QUANTEC]);
    let reg = list.find((r) => r.id === state.regimen[state.cancer]) || list[0];
    const chips = el('div', { class: 'ref-chips', role: 'radiogroup', 'aria-label': 'Regimen' }, ...list.map((r) => el('button', {
      type: 'button', role: 'radio', 'aria-checked': String(r === reg), class: 'ref-chip' + (r === reg ? ' active' : ''), text: r.label,
      onclick: () => { state.regimen[state.cancer] = r.id; render('oar'); },
    })));
    const src = data.SRC[reg.src];
    const short = reg.label.split('（')[0];
    const copyRow = (row) => ctx.copy(RefData.oarLine(row, { short }, src)).then(() => ctx.toast('已複製：' + row.oar + ' ' + row.metric));
    const table = reg.rows.length
      ? el('table', { class: 'ref-table' },
        el('thead', {}, el('tr', {}, ...['OAR', '指標', '限制', '可接受偏差', '備註', ''].map((h) => el('th', { text: h })))),
        el('tbody', {}, ...reg.rows.map((row) => el('tr', {},
          el('td', { text: row.oar }), el('td', { text: row.metric }), el('td', { class: 'num', text: row.limit }),
          el('td', { text: row.variation }), el('td', { class: 'ref-note', text: row.note }),
          el('td', {}, el('button', { type: 'button', class: 'btn btn-sm', text: '複製', title: '複製這一列', onclick: () => copyRow(row) }))))))
      : el('p', { class: 'ref-empty', text: '這個 regimen 的試驗沒有列 OAR 限制。' });
    const none = !(data.OAR[state.cancer] || []).length
      ? el('p', { class: 'warn', text: '「' + cancerOf(state.cancer).name + '」尚未建立試驗專屬的 OAR 限制，以下為 QUANTEC 通用值。' }) : null;
    return el('div', { class: 'ref-oar' },
      el('div', { class: 'ref-main' }, none, chips,
        el('div', { class: 'ref-src' }, el('b', { text: '來源：' }), el('span', { text: src ? src.cite : '' }), srcLink(data, reg.src, '開啟原文')),
        reg.note ? el('p', { class: 'note', text: reg.note }) : null,
        el('p', { class: 'warn', text: '⚠ 只能用在同一個 regimen（總劑量／分次）；不同分次的限制不可互相套用。' }),
        table),
      bedCalc(data));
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
    const field = (k, label, unit) => el('label', { class: 'bed-field' }, el('span', { text: label }),
      el('input', {
        type: 'number', min: '0', step: 'any', inputmode: 'decimal', value: state.calc[k],
        placeholder: dose && !last.includes(k) ? fmt(dose[k]) : '',
        oninput: (e) => {
          state.calc[k] = e.target.value;
          state.order = state.order.filter((x) => x !== k).concat(e.target.value.trim() ? [k] : []);
          const pos = e.target.selectionStart;
          render('oar');
          const again = host.querySelector('.bed-field input[data-k="' + k + '"]');
          if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (err) { /* number 欄不支援 */ } }
        },
        'data-k': k,
      }), el('span', { class: 'unit', text: unit }));
    const cur = state.cancer;
    const rows = [];
    const t = data.TUMOR_AB[cur];
    if (t) rows.push({ name: cancerOf(cur).name + '（腫瘤）', ab: t.ab, src: t.src, note: t.note, hl: true });
    for (const [id] of RefData.COMMON) {
      if (id === cur || !data.TUMOR_AB[id]) continue;
      const x = data.TUMOR_AB[id];
      rows.push({ name: cancerOf(id).name + '（腫瘤）', ab: x.ab, src: x.src, note: x.note });
    }
    for (const o of RefData.OAR_AB) rows.push(o);
    const cab = num(state.customAb);
    if (cab > 0) rows.push({ name: '自訂', ab: cab, note: '' });
    return el('aside', { class: 'bed' },
      el('h3', { text: 'BED／EQD2 計算' }),
      el('div', { class: 'bed-inputs' }, field('total', '總劑量', 'Gy'), field('perFx', '單次', 'Gy'), field('fx', '次數', 'fx')),
      el('p', { class: 'note', text: dose ? '= ' + fmt(dose.total) + ' Gy / ' + fmt(dose.perFx) + ' Gy × ' + (Math.round(dose.fx * 100) / 100) + ' fx' : '填任兩欄，第三欄自動算出。' }),
      el('table', { class: 'ref-table bed-table' },
        el('thead', {}, el('tr', {}, ...['', 'α/β', 'BED', 'EQD2'].map((h) => el('th', { text: h })))),
        el('tbody', {}, ...rows.map((r) => el('tr', { class: r.hl ? 'hl' : '', title: r.note || '' },
          el('td', {}, el('span', { text: r.name }), r.src ? srcLink(data, r.src, '') : null),
          el('td', { class: 'num', text: String(r.ab) }),
          el('td', { class: 'num', text: dose ? fmt(RefData.bed(dose.total, dose.perFx, r.ab)) : '—' }),
          el('td', { class: 'num', text: dose ? fmt(RefData.eqd2(dose.total, dose.perFx, r.ab)) : '—' }))))),
      el('label', { class: 'bed-field' }, el('span', { text: '自訂 α/β' }),
        el('input', { type: 'number', min: '0', step: 'any', value: state.customAb, 'data-k': 'ab', oninput: (e) => { state.customAb = e.target.value; render('oar'); const a = host.querySelector('[data-k="ab"]'); if (a) a.focus(); } }), el('span', { class: 'unit', text: 'Gy' })),
      el('p', { class: 'note', text: 'BED = nd(1 + d/(α/β))；EQD2 = BED ÷ (1 + 2/(α/β))。未考慮治療時間與修復。滑鼠移到列上看 α/β 依據。' }));
  }

  // ---------------------------------------------------------------- Toxicity
  function gradeTable(headers, cells) {
    const { el } = ctx;
    return el('table', { class: 'ref-table grade' },
      el('thead', {}, el('tr', {}, ...headers.map((h) => el('th', { text: h })))),
      el('tbody', {}, ...cells.map((row) => el('tr', {}, ...row.map((c, i) => el(i ? 'td' : 'th', { text: c }))))));
  }

  function toxView(data) {
    const { el } = ctx;
    const ids = data.TOX_BY_CANCER[state.cancer] || [];
    const cards = ids.map((id) => data.TOX[id]).filter(Boolean).map((t) => {
      const c = RefData.CTC[t.ctc];
      const rt = (t.rtog || []).map((k) => RefData.RTOG[k]).filter(Boolean);
      return el('details', { class: 'ref-card', open: true },
        el('summary', {}, el('b', { text: t.name }), c ? el('span', { class: 'ref-note', text: ' ' + c.term }) : null),
        c ? el('div', {}, el('div', { class: 'ref-src' }, el('b', { text: 'CTCAE v6.0' }), srcLink(data, 'ctcae6', '原文')),
          gradeTable(['', 'G1', 'G2', 'G3', 'G4', 'G5'], [[c.term].concat(c.g)])) : null,
        rt.length ? el('div', {}, el('div', { class: 'ref-src' }, el('b', { text: 'RTOG' }),
          rt.some((r) => r.kind === '急性') ? srcLink(data, 'rtogAcute', '急性') : null,
          rt.some((r) => r.kind === '晚期') ? srcLink(data, 'rtogLate', '晚期') : null),
        gradeTable(['', 'G1', 'G2', 'G3', 'G4'], rt.map((r) => [r.kind + '｜' + r.organ].concat(r.g)))) : null,
        el('h4', { text: '建議處理' }),
        el('ul', { class: 'ref-mgmt' }, ...(t.mgmt || []).map(([txt, s]) => el('li', {}, el('span', { text: txt + ' ' }), srcLink(data, s)))),
        (t.drugs || []).length ? el('table', { class: 'ref-table' },
          el('thead', {}, el('tr', {}, ...['藥物（學名）', '用法用量', '實證', '台灣醫院衛教'].map((h) => el('th', { text: h })))),
          el('tbody', {}, ...t.drugs.map((d) => el('tr', {},
            el('td', { text: d.name }), el('td', { text: d.dose }), el('td', {}, srcLink(data, d.src)),
            el('td', {}, d.tw ? el('button', { type: 'button', class: 'ref-link', text: '衛教單張 ↗', title: d.tw, onclick: () => ctx.open(d.tw) }) : el('span', { class: 'ref-note', text: RefData.NO_TW }))))))
          : null);
    });
    return el('div', { class: 'ref-tox' },
      el('p', { class: 'warn', text: '⚠ 用藥前請依病人狀況與最新仿單調整。分級原文為英文；處理建議與用法摘要自所附來源。台灣醫院衛教單張多為臺北市立聯合醫院用藥指導單張。' }),
      ...cards);
  }

  // ---------------------------------------------------------------- MO
  function moView(data) {
    const { el } = ctx;
    const list = data.MO[state.cancer] || [];
    if (!list.length) return el('p', { class: 'warn', text: '「' + cancerOf(state.cancer).name + '」尚未建立藥物資料。' });
    return el('div', { class: 'ref-mo' },
      el('p', { class: 'warn', text: '⚠ 劑量取自所附試驗；實際使用請依腎功能、體能狀態、最新仿單與腫瘤內科決定。副作用標「仿單」者為藥品仿單常見項目，其餘為試驗報告數據。' }),
      el('table', { class: 'ref-table' },
        el('thead', {}, el('tr', {}, ...['藥物', '用法用量', '使用時機', '常見副作用', '來源', ''].map((h) => el('th', { text: h })))),
        el('tbody', {}, ...list.map((m) => el('tr', {},
          el('td', {}, el('b', { text: m.drug }), m.note ? el('div', { class: 'ref-note', text: m.note }) : null),
          el('td', { text: m.dose }), el('td', {}, el('span', { class: 'ref-tag', text: m.timing })), el('td', { text: m.ae }),
          el('td', {}, srcLink(data, m.src)),
          el('td', {}, el('button', { type: 'button', class: 'btn btn-sm', text: '複製', onclick: () => ctx.copy(m.drug + '：' + m.dose + '（' + m.timing + '）［' + ((data.SRC[m.src] || {}).name || '') + '］').then(() => ctx.toast('已複製：' + m.drug)) })))))));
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
