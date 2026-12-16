/* global Edu */
/*
 * 「病解」分頁：用卡通圖一步步向病人說明放射治療流程（模擬定位 → 治療計畫 → 上機治療）。
 * 圖片都在本機（assets/edu/*.webp），只依目前的 Dx 與性別挑解剖圖；不顯示姓名、病歷號，也不存任何東西。
 * app.js 呼叫 EduView.mount(host, ctx)；ctx：el、imgBase、imgQuery、getDx()、getSex()。
 */
(function () {
  'use strict';

  let host = null;
  let ctx = null;
  // 這位病人的選擇（只在記憶體；換下一位時 reset）
  let state = null;
  const fresh = () => ({ step: 0, sim: 0, fix: '', techs: new Set(), anatomy: '', igrt: false, mrsim: false });

  const STEPS = ['模擬定位', '治療計畫', '上機治療'];

  function mount(node, c) {
    host = node;
    ctx = c;
    state = fresh();
  }

  function reset() { state = fresh(); }

  const img = (name, alt, cls) => ctx.el('img', { src: ctx.imgBase + name + '.webp' + (ctx.imgQuery || ''), alt, class: cls || 'edu-img', draggable: 'false' });

  function card(name, title, text, cls) {
    return ctx.el('figure', { class: 'edu-card ' + (cls || '') }, img(name, title), ctx.el('figcaption', {}, ctx.el('b', { text: title }), text ? ctx.el('span', { text }) : null));
  }

  function render() {
    if (!host) return;
    const { el } = ctx;
    const stepBar = el('nav', { class: 'edu-steps', 'aria-label': '放射治療流程' }, ...STEPS.map((t, i) => el('button', {
      type: 'button', class: 'edu-step' + (i === state.step ? ' active' : ''), 'aria-current': i === state.step ? 'step' : null,
      onclick: () => { state.step = i; render(); },
    }, el('span', { class: 'edu-step-no', text: String(i + 1) }), el('span', { text: t }))));
    const body = [simStep, planStep, treatStep][state.step]();
    const nav = el('div', { class: 'edu-nav' },
      el('button', { type: 'button', class: 'btn', text: '‹ 上一步', disabled: state.step === 0, onclick: () => { state.step--; render(); } }),
      el('button', { type: 'button', class: 'btn btn-primary', text: '下一步 ›', disabled: state.step === STEPS.length - 1, onclick: () => { state.step++; render(); } }));
    host.replaceChildren(stepBar, body, nav);
  }

  // ---------------------------------------------------------------- 步驟一：模擬定位
  function simStep() {
    const { el } = ctx;
    const fixId = state.fix || Edu.fixationFor(ctx.getDx());
    const subs = Edu.SIM_STEPS;
    const cur = subs[state.sim];
    const pills = el('div', { class: 'edu-subs' }, ...subs.map((s, i) => el('button', {
      type: 'button', class: 'edu-sub' + (i === state.sim ? ' active' : ''), onclick: () => { state.sim = i; render(); },
    }, el('span', { class: 'edu-step-no', text: '1-' + (i + 1) }), el('span', { text: s.title }),
    s.id === 'prep' && state.techs.size ? el('span', { class: 'tab-badge', text: state.techs.size + ' 項' }) : null,
    s.id === 'ct' && state.mrsim ? el('span', { class: 'tab-badge', text: '＋MR' }) : null)));

    let main;
    if (cur.id === 'fix') {
      const f = Edu.FIXATION[fixId];
      const choose = el('div', { class: 'edu-choice', role: 'radiogroup', 'aria-label': '模具' }, ...Object.entries(Edu.FIXATION).map(([k, v]) => el('label', {},
        el('input', { type: 'radio', name: 'edu-fix', value: k, checked: k === fixId, onchange: () => { state.fix = k; render(); } }), v.title)));
      main = el('div', { class: 'edu-main' }, img(f.img, f.title, 'edu-img big'), el('div', { class: 'edu-text' }, el('h3', { text: cur.title }), choose, el('p', { text: f.text })));
    } else if (cur.id === 'prep') {
      const list = el('div', { class: 'edu-checks' }, ...Edu.TECHNIQUES.map((t) => el('label', {},
        el('input', { type: 'checkbox', value: t.id, checked: state.techs.has(t.id), onchange: (e) => { if (e.target.checked) state.techs.add(t.id); else state.techs.delete(t.id); render(); } }),
        t.title)));
      const chosen = Edu.TECHNIQUES.filter((t) => state.techs.has(t.id));
      main = el('div', { class: 'edu-prep' },
        el('div', { class: 'edu-text' }, el('h3', { text: cur.title }), el('p', { text: cur.text }), list),
        chosen.length
          ? el('div', { class: 'edu-grid n' + Math.min(chosen.length, 4) }, ...chosen.map((t) => card(t.img, t.title, t.text)))
          : el('p', { class: 'edu-empty', text: '勾選這位病人需要的準備，圖示會出現在這裡。' }));
    } else if (cur.id === 'ct') {
      const m = Edu.MRSIM;
      const mr = el('label', { class: 'edu-igrt' }, el('input', { type: 'checkbox', checked: state.mrsim, onchange: (e) => { state.mrsim = e.target.checked; render(); } }), 'MR-sim');
      main = state.mrsim
        ? el('div', { class: 'edu-prep' },
          el('div', { class: 'edu-treat-head' }, el('h3', { text: cur.title }), mr),
          el('div', { class: 'edu-grid n2 sim' }, card('s1-ct', cur.title, cur.text), card(m.img, m.title, m.text)))
        : el('div', { class: 'edu-main' }, img('s1-ct', cur.title, 'edu-img big'), el('div', { class: 'edu-text' }, el('h3', { text: cur.title }), el('p', { text: cur.text }), mr));
    } else {
      const name = 's1-marks';
      main = el('div', { class: 'edu-main' }, img(name, cur.title, 'edu-img big'), el('div', { class: 'edu-text' }, el('h3', { text: cur.title }), el('p', { text: cur.text })));
    }
    return el('section', { class: 'edu-body' }, pills, main);
  }

  // ---------------------------------------------------------------- 步驟二：治療計畫
  function planStep() {
    const { el } = ctx;
    const auto = Edu.anatomyFor(ctx.getDx(), ctx.getSex());
    const all = [Edu.EXAMPLE, ...Edu.ANATOMY.filter((a) => a.img)];
    const a = all.find((x) => x.id === state.anatomy) || auto;
    const pick = el('select', { 'aria-label': '解剖圖', class: 'edu-select', onchange: (e) => { state.anatomy = e.target.value; render(); } },
      ...all.map((x) => el('option', { value: x.id, text: x.title, selected: x.id === a.id })));
    const stage = el('div', { class: 'edu-draw' }, img(a.img, a.title, 'edu-img big'));
    const canvas = el('canvas', { class: 'edu-canvas', 'aria-label': '在圖上畫出治療範圍' });
    stage.append(canvas);
    const tools = el('div', { class: 'edu-tools' },
      el('span', { class: 'note', text: '可用滑鼠在圖上畫出治療範圍' }),
      el('button', { type: 'button', class: 'btn btn-sm', text: '清除畫筆', onclick: () => clear() }));
    let clear = () => {};
    // 畫筆：紅色細線（使用者要求細一點）；圖片大小改變時重設畫布（不保留，因為只是當下說明用）
    requestAnimationFrame(() => {
      const ref = stage.querySelector('img');
      const g = canvas.getContext('2d');
      // 圖片載入或視窗大小改變時跟著圖片調整畫布，已畫的內容等比例保留
      const fit = () => {
        const w = ref.clientWidth, h = ref.clientHeight;
        canvas.style.left = ref.offsetLeft + 'px'; canvas.style.top = ref.offsetTop + 'px';
        canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
        if (!w || !h || (w === canvas.width && h === canvas.height)) return;
        const old = canvas.width && canvas.height ? Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height }) : null;
        if (old) old.getContext('2d').drawImage(canvas, 0, 0);
        canvas.width = w; canvas.height = h;
        if (old) g.drawImage(old, 0, 0, w, h);
      };
      fit();
      new ResizeObserver(fit).observe(ref);
      clear = () => g.clearRect(0, 0, canvas.width, canvas.height);
      let down = false;
      const at = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      canvas.addEventListener('pointerdown', (e) => {
        down = true; canvas.setPointerCapture(e.pointerId);
        g.strokeStyle = 'rgba(220, 38, 38, 0.75)'; g.lineWidth = Math.max(3, canvas.width / 220); g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(...at(e));
      });
      canvas.addEventListener('pointermove', (e) => { if (!down) return; g.lineTo(...at(e)); g.stroke(); });
      canvas.addEventListener('pointerup', () => { down = false; });
    });
    const hint = a.id === 'example' && !String(ctx.getDx() || '').trim() ? el('p', { class: 'note', text: '尚未輸入 Dx，先顯示治療計畫範例圖；輸入 Dx 後會換成該部位的解剖圖。' }) : null;
    return el('section', { class: 'edu-body' },
      el('div', { class: 'edu-main' }, el('div', {}, stage, tools),
        el('div', { class: 'edu-text' }, el('h3', { text: '治療計畫' }), el('label', { class: 'edu-pick' }, '圖：', pick), hint,
          el('p', { text: Edu.PLAN.text }), el('p', { class: 'edu-wait', text: Edu.PLAN.wait }))));
  }

  // ---------------------------------------------------------------- 步驟三：上機治療
  function treatStep() {
    const { el } = ctx;
    const t = Edu.TREAT;
    const igrt = el('label', { class: 'edu-igrt' }, el('input', { type: 'checkbox', checked: state.igrt, onchange: (e) => { state.igrt = e.target.checked; render(); } }), t.igrt.title);
    const pics = el('div', { class: 'edu-grid n' + (state.igrt ? 2 : 1) }, card(t.img, '上機治療', t.text), state.igrt ? card(t.igrt.img, t.igrt.title, t.igrt.text) : null);
    return el('section', { class: 'edu-body' },
      el('div', { class: 'edu-treat-head' }, el('h3', { text: '上機治療' }), igrt,
        el('ul', { class: 'edu-notes' }, ...t.notes.map((n) => el('li', { text: n })))),
      pics);
  }

  window.EduView = { mount, render, reset };
})();
