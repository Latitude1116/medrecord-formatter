/* global Staging */
/*
 * TNM 分期勾選視窗：依癌別列出 T/N/M 與精簡定義，選好後算期別帶入 Dx。
 * 由 app.js 呼叫 StagingView.open(按鈕, ctx)；ctx 提供 el、toast、staging（設定）、getDx()、applyDx(新文字)。
 * 鍵盤：打開時焦點在第一個選項；Tab 在視窗內循環；Enter 帶入 Dx（在下拉選單或文字框也可）；Esc 關閉。
 */
(function () {
  'use strict';

function open(btn, ctx) {
    const { el, toast } = ctx;
    const sites = Staging.sitesOf(ctx.staging);
    const dx = ctx.getDx();
    let base = Staging.guessSite(dx, sites) || sites.find((s) => !s.none) || sites[0];
    let site = base; // 依前綴（c／p／yp…）換成的那一套定義
    let sel = {};
    const PREFIXES = ['c', 'p', 'yc', 'yp', 'rc', 'rp'];
    // 依目前癌別從 Dx 預先勾選；Dx 裡不屬於這個癌別的值（例如換癌別後殘留的 PSA）不帶入
    const prefill = () => {
      const read = Staging.readDx(ctx.getDx(), base);
      sel = { prefix: PREFIXES.includes(read.prefix) ? read.prefix : base.prefix || 'c' };
      site = Staging.forPrefix(base, sel.prefix);
      const keys = new Set(Staging.colsOf(site).map((c) => c.key));
      const ex = site.extras || [];
      for (const k of keys) if (read[k] && Staging.colsOf(site).find((c) => c.key === k).opts.some((o) => o[0] === read[k])) sel[k] = read[k];
      if (ex.includes('psa')) sel.psa = read.psa;
      if (ex.includes('gleason')) sel.gleason = read.gleason;
    };
    prefill();
    const pop = el('div', { class: 'staging-pop', role: 'dialog', 'aria-label': '分期' });

    const siteSel = el('select', { 'aria-label': '癌別', 'data-staging': 'site' }, ...sites.map((s) => el('option', { value: s.id, text: s.name })));
    const prefixSel = el('select', { 'aria-label': '臨床或病理', 'data-staging': 'prefix' }, ...PREFIXES.map((x) => el('option', { value: x, text: x })));
    const edition = el('span', { class: 'staging-edition' });
    const body = el('div', { class: 'staging-body' });
    const extras = el('div', { class: 'staging-extras' });
    const result = el('div', { class: 'staging-result' });
    const applyBtn = el('button', { type: 'button', class: 'btn btn-sm btn-primary', 'data-staging': 'apply', text: '帶入 Dx' });

    const required = () => Staging.colsOf(site).filter((c) => !c.optional);
    const evaluate = () => {
      const r = Staging.computeStage(site, sel);
      const k = Staging.computeRisk(site, sel);
      const g = Staging.computePrognostic(site, sel);
      return { stage: r.stage, need: r.need, risk: k.risk, riskNeed: k.need, prog: g.stage, progLabel: g.label, progNeed: g.need };
    };
    const update = () => {
      result.replaceChildren();
      if (site.none) { applyBtn.disabled = true; return; }
      const ok = required().every((c) => sel[c.key]);
      const r = evaluate();
      result.append(el('span', { class: 'staging-preview', text: ok ? Staging.stageText(site, sel, r) : '請勾選 ' + required().filter((c) => !sel[c.key]).map((c) => c.title).join('、') }));
      if (ok && !r.stage) result.append(el('span', { class: 'staging-warn', text: r.need.length ? '期別：缺 ' + r.need.join('、') : '期別：此組合不在表上' }));
      if (ok && site.prog && r.progLabel && !r.prog) {
        result.append(el('span', { class: 'staging-warn', text: '預後分期：' + (r.progNeed.length ? '缺 ' + r.progNeed.join('、') : '此組合不在表上') }));
      }
      if (ok && site.risk && sel.n === 'N0' && sel.m === 'M0' && r.riskNeed.length) {
        result.append(el('span', { class: 'staging-warn', text: (r.risk ? '要分 favorable／unfavorable' : '風險分組') + '：缺 ' + r.riskNeed.join('、') }));
      }
      applyBtn.disabled = !ok;
    };
    const column = (c, into) => {
      const col = into || el('div', { class: 'staging-col' });
      const group = into ? el('div', { class: 'staging-group' + (c.opts.length === 2 ? ' two' : '') }) : col;
      if (into) into.append(group);
      group.append(el('h4', { text: c.title + (c.optional ? '（可不選）' : '') }));
      // 代碼欄寬依最長的代碼（例如 IAmPOLEmut），免得和定義重疊
      group.style.setProperty('--code-w', Math.max(4, Math.max(...c.opts.map((o) => o[0].length)) + 1.5) + 'ch');
      for (const [code, def] of c.opts) {
        const b = el('input', { type: 'checkbox', value: code, 'data-staging-k': c.key, checked: sel[c.key] === code });
        b.addEventListener('change', () => {
          sel[c.key] = b.checked ? code : '';
          for (const o of group.querySelectorAll('input')) if (o !== b) o.checked = false;
          update();
        });
        group.append(el('label', { class: 'staging-opt' }, b, el('b', { text: code }), el('span', { text: def })));
      }
      if (c.hint) group.append(el('p', { class: 'note', text: c.hint }));
      return col;
    };
    const smallInput = (key, label, ph, cls) => {
      const i = el('input', { type: 'text', inputmode: 'decimal', class: cls, 'data-staging': key, value: sel[key] || '', placeholder: ph, autocomplete: 'off' });
      i.addEventListener('input', () => { sel[key] = i.value.trim().replace(/[^\d.]/g, ''); update(); });
      return label ? el('label', { class: 'staging-psa' }, label, i) : i;
    };
    const render = () => {
      siteSel.value = base.id;
      const v = { p: '病理分期表', yp: '術前治療後（yp）分期表', yc: '治療後臨床分期表' }[site.variant];
      edition.textContent = (site.edition || '') + (v ? ' · ' + v : '');
      edition.hidden = !site.edition;
      prefixSel.hidden = !site.t;
      prefixSel.value = sel.prefix;
      if (site.none) {
        body.replaceChildren(el('p', { class: 'note', text: site.none }));
        extras.hidden = true;
        update();
        return;
      }
      // 乳癌 grade／ER／PR／HER2／Oncotype 疊成一欄，免得太寬
      const all = Staging.colsOf(site);
      const cols = all.filter((c) => !c.stack);
      const stack = all.filter((c) => c.stack);
      const nodes = cols.map((c) => column(c));
      if (stack.length) {
        const box = el('div', { class: 'staging-col staging-stack' });
        for (const c of stack) column(c, box);
        nodes.push(box);
      }
      body.style.gridTemplateColumns = cols.map((c) => (c.key === 't' ? '1.3fr' : c.key === 'n' ? '1.1fr' : '0.9fr')).concat(stack.length ? ['1fr'] : []).join(' ');
      body.replaceChildren(...nodes);
      const ex = site.extras || [];
      extras.hidden = !ex.length;
      const parts = [];
      if (ex.includes('psa')) parts.push(smallInput('psa', 'iPSA ', 'ng/mL', 'w-psa'));
      if (ex.includes('gleason')) {
        const gl = el('span', { class: 'staging-gleason' }, el('span', { text: 'Gleason' }));
        for (const g of Staging.GLEASON) {
          const b = el('input', { type: 'checkbox', value: g, 'data-staging-k': 'gleason', checked: sel.gleason === g });
          b.addEventListener('change', () => {
            sel.gleason = b.checked ? g : '';
            for (const o of gl.querySelectorAll('input')) if (o !== b) o.checked = false;
            update();
          });
          gl.append(el('label', { title: 'Grade Group ' + Staging.gradeGroup(g) }, b, g, el('small', { text: ' GG' + Staging.gradeGroup(g) })));
        }
        parts.push(gl);
      }
      if (ex.includes('cores')) {
        parts.push(el('span', { class: 'staging-psa', title: '中度風險分 favorable／unfavorable 用（≥50% 為 unfavorable）；不寫進 Dx' },
          '陽性針數 ', smallInput('coresPos', '', '陽性', 'w-core'), ' / ', smallInput('coresTotal', '', '總數', 'w-core')));
      }
      extras.replaceChildren(...parts);
      update();
    };
    siteSel.addEventListener('change', () => {
      base = sites.find((s) => s.id === siteSel.value) || sites[0];
      const keep = { prefix: sel.prefix };
      prefill();
      if (base.t) { sel.prefix = keep.prefix; site = Staging.forPrefix(base, sel.prefix); dropInvalid(); }
      render();
    });
    const dropInvalid = () => { for (const c of Staging.colsOf(site)) if (sel[c.key] && !c.opts.some((o) => o[0] === sel[c.key])) sel[c.key] = ''; };
    // 換前綴：臨床與病理定義不同的癌別（攝護腺、乳癌 pN、食道 grade…）換一套選項；新的一套沒有的勾選清掉
    prefixSel.addEventListener('change', () => {
      sel.prefix = prefixSel.value;
      site = Staging.forPrefix(base, sel.prefix);
      dropInvalid();
      render();
    });

    const close = () => {
      pop.remove();
      ro.disconnect();
      window.removeEventListener('resize', place);
      document.removeEventListener('mousedown', outside, true);
      document.removeEventListener('keydown', onKey, true);
    };
    const outside = (ev) => { if (!pop.contains(ev.target) && ev.target !== btn) close(); };
    const focusables = () => [...pop.querySelectorAll('input, select, button')].filter((n) => !n.disabled && !n.hidden && n.offsetParent !== null);
    const onKey = (ev) => {
      if (ev.key === 'Escape') { ev.stopPropagation(); close(); btn.focus(); return; }
      if (!pop.contains(ev.target)) return;
      // Enter：帶入 Dx（焦點在按鈕上時照按鈕本身；勾選框用空白鍵切換）
      if (ev.key === 'Enter' && !ev.isComposing && ev.target.tagName !== 'BUTTON') {
        ev.preventDefault();
        if (!applyBtn.disabled) applyBtn.click();
        return;
      }
      // Tab 在視窗內循環
      if (ev.key === 'Tab') {
        const f = focusables();
        if (!f.length) return;
        const i = f.indexOf(document.activeElement);
        if (ev.shiftKey && i <= 0) { ev.preventDefault(); f.at(-1).focus(); }
        else if (!ev.shiftKey && i === f.length - 1) { ev.preventDefault(); f[0].focus(); }
      }
    };
    applyBtn.addEventListener('click', () => {
      const r = evaluate();
      // 這個癌別沒有的項目（PSA、Gleason）不寫；Dx 裡殘留的會被刪掉
      const ex = site.extras || [];
      const s2 = { ...sel, psa: ex.includes('psa') ? sel.psa : '', gleason: ex.includes('gleason') ? sel.gleason : '' };
      close();
      ctx.applyDx(Staging.applyToDx(ctx.getDx(), site, s2, r));
      toast(r.stage ? '已帶入 ' + (site.label || 'stage') + ' ' + r.stage + (r.prog ? '、' + r.progLabel + ' ' + r.prog : '') + (r.risk ? '、' + r.risk + ' risk' : '') : '已帶入（期別無法判定）');
    });

    pop.append(
      el('div', { class: 'staging-head' }, el('b', { text: '分期' }), siteSel, prefixSel, edition,
        el('span', { class: 'note', text: '提示為精簡改寫，待科內核對' })),
      body, extras,
      el('div', { class: 'staging-foot' }, result,
        el('button', { type: 'button', class: 'btn btn-sm', text: '取消', onclick: () => { close(); btn.focus(); } }), applyBtn));
    render();
    document.body.append(pop);
    // 換癌別／臨床↔病理後內容變多（如乳癌 p 分期）要重新定位，否則底部「帶入 Dx」會跑出畫面
    const place = () => {
      const rect = btn.getBoundingClientRect();
      pop.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - pop.offsetWidth - 8)) + 'px';
      pop.style.top = Math.max(8, Math.min(rect.bottom + 4, window.innerHeight - pop.offsetHeight - 8)) + 'px';
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(pop);
    window.addEventListener('resize', place);
    document.addEventListener('mousedown', outside, true);
    document.addEventListener('keydown', onKey, true);
    // 焦點放在第一個選項（已勾選的優先），可直接用鍵盤操作
    const first = pop.querySelector('.staging-body input:checked') || pop.querySelector('.staging-body input') || siteSel;
    first.focus({ preventScroll: true });
  }

  window.StagingView = { open };
})();
