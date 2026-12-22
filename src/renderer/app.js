/* global Deid, Defaults, RtCodes, Roster, ReportClip, ExamInfer, LocalLLM, NoteFormat, LlmSetup, Xlsx, Staging, StagingView, EduView, Edu, RefData, RefView */
(function () {
  'use strict';

  // ------------------------------------------------------------------
  // 小工具
  // ------------------------------------------------------------------
  const $ = (sel, root) => (root || document).querySelector(sel);
  function el(tag, attrs, ...children) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k === 'value') n.value = v;
      else if (k === 'checked') n.checked = !!v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children) if (c != null && c !== false) n.append(c);
    return n;
  }
  const clone = (o) => JSON.parse(JSON.stringify(o));
  /** 畫面上顯示的病人姓名一律部分遮蔽（王○明）；沒有姓名用病歷號。名單欄位裡的姓名仍是完整的（匯出用） */
  const who = (name, mrn, fallback) => Present.maskName(name) || String(mrn || '').trim() || fallback || '';
  const toEsc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\t/g, '\\t');
  const fromEsc = (s) => String(s || '').replace(/\\(n|t|\\)/g, (m, c) => (c === 'n' ? '\n' : c === 't' ? '\t' : '\\'));
  const pad = (n) => String(n).padStart(2, '0');
  function nowStamp(withTime) {
    const d = new Date();
    const date = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    return withTime ? date + '_' + pad(d.getHours()) + pad(d.getMinutes()) : date;
  }

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  function setStatus(node, text, kind) {
    node.textContent = text || '';
    node.className = 'status' + (kind ? ' ' + kind : '');
  }

  // ------------------------------------------------------------------
  // 平台層：Electron（preload 提供 medApi）或一般瀏覽器
  // ------------------------------------------------------------------
  const api = window.medApi;
  function download(name, blob) {
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  /** 讓使用者選一個檔；取消時回傳 null */
  function pickFile(accept) {
    return new Promise((resolve) => {
      const input = el('input', { type: 'file', accept });
      input.addEventListener('change', () => resolve(input.files[0] || null));
      input.addEventListener('cancel', () => resolve(null));
      input.click();
    });
  }
  const BROWSER_KEY = 'medrec-formatter-config';
  const platform = api
    ? {
        name: 'desktop',
        loadConfig: () => api.loadConfig(),
        saveConfig: (c) => api.saveConfig(c),
        configPath: () => api.configPath(),
        saveText: (name, content) => api.saveText(name, content),
        copyText: (t) => api.copyText(t),
        llmDetect: (req) => api.llmDetect(req),
        exportExcel: (req) => api.exportExcel(req),
        openNccn: (url) => api.openNccn(url),
        openLink: (url) => api.openLink(url),
      }
    : {
        name: 'browser',
        async loadConfig() {
          try { return JSON.parse(localStorage.getItem(BROWSER_KEY) || 'null'); } catch (e) { return null; }
        },
        async saveConfig(c) { localStorage.setItem(BROWSER_KEY, JSON.stringify(c)); return { ok: true }; },
        async configPath() { return '瀏覽器 localStorage（只存設定，不存病歷）'; },
        async saveText(name, content) {
          download(name, new Blob([content], { type: 'text/plain;charset=utf-8' }));
          return { saved: true };
        },
        // 網頁版：範本與要接著加的檔都只在瀏覽器記憶體處理，成品用下載的方式存檔
        async exportExcel({ rows, append, defaultName }) {
          const codec = Xlsx.streamCodec;
          let source = null;
          let name = defaultName;
          if (append) {
            const file = await pickFile('.xlsx');
            if (!file) return { saved: false };
            source = new Uint8Array(await file.arrayBuffer());
            name = file.name.replace(/\.xlsx$/i, '') + '_更新.xlsx';
            const have = new Set((await Xlsx.existingMrns(source, codec)).map((x) => x.replace(/^0+/, '')));
            const dup = rows.filter((r) => r.mrn && have.has(r.mrn.replace(/^0+/, '')));
            if (dup.length && !confirm('這份 Excel 已經有 ' + dup.length + ' 位相同病歷號的病人：\n' + dup.map((r) => who(r.name) + '（' + r.mrn + '）').join('、') + '\n\n仍要加入嗎？')) return { saved: false };
          } else {
            const res = await fetch('assets/patient_list_template.xlsx');
            if (!res.ok) throw new Error('讀不到名單範本（' + res.status + '）');
            source = new Uint8Array(await res.arrayBuffer());
          }
          const { buffer, grouped } = await Xlsx.addPatients(source, rows, codec, !append);
          download(name, new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
          return { saved: true, path: name + '（已下載）', grouped };
        },
        async openNccn(url) { window.open(url, '_blank', 'noopener,noreferrer'); },
        async openLink(url) {
          if (!/^https:\/\//i.test(url)) throw new Error('只能開啟 https 網址');
          window.open(url, '_blank', 'noopener,noreferrer');
        },
        async copyText(t) {
          try {
            await navigator.clipboard.writeText(t);
          } catch (e) {
            const ta = el('textarea', { value: t });
            document.body.append(ta);
            ta.select();
            document.execCommand('copy');
            ta.remove();
          }
          return true;
        },
        async llmDetect(req) {
          try { return { ok: true, items: await LocalLLM.detect(req) }; }
          catch (e) { return { ok: false, error: String(e.message || e) }; }
        },
      };

  // ------------------------------------------------------------------
  // 狀態（病歷內容只存在記憶體）
  // ------------------------------------------------------------------
  let config;
  let inputs = {}; // sectionId -> 原始文字
  let autoInputs = {}; // 自動文句的變數，例如 { age: '80' }
  let otherOpen = {}; // 勾選欄位的「其它」是否勾著（例如性別）
  let boxCount = {}; // 多格欄位（Exam）目前的格數
  let manual = {}; // sectionId -> 使用者已自行修改，不再自動產生
  const filledDefaults = {}; // sectionId -> 目前填入的範本預設內容
  let results = {}; // sectionId -> deidentify 結果
  let clipped = {}; // 輸入框代號 -> 裁切結果（null = 不裁切）
  let clipPicks = {}; // 輸入框代號 -> { 行代號: 保留? }，使用者點選的結果
  let clipOff = {}; // 輸入框代號 -> 這格不裁切
  let llmTerms = {}; // sectionId -> [{text,label}]
  let roster = []; // 待匯出的病人 [{ key, row, snap, dirty }]，只在記憶體；dirty＝這次加入或改過、還沒匯出
  let rosterSeq = 0;
  const newKey = () => 'r' + (++rosterSeq);
  let rosterDirty = false; // 有病人還沒匯出
  let linked = null; // 從展示名單帶過來修改：{ name, done(values), cancel() }
  let inputsUnsaved = false; // 正在整理的病歷改過、還沒加入名單（關閉前提醒；不自動存檔）
  let person = {}; // 目前病人的名單欄位（使用者填過的）
  let visitDate = ''; // 每位病人各自填，換下一位時清空
  let pickedCode = ''; // 適應症參考中展開的代碼
  let pickedRegimen = 0; // 該代碼有多種 regimen 時選的是第幾種
  let withBoost = true; // regimen 有「+ boost …」時是否帶入 boost
  let indOpen = false; // 適應症參考的 Indication 是否展開全文
  let inputTab = ''; // 輸入區目前的分頁；空白 = 主分頁「病歷」
  let sessionTerms = []; // 本次額外遮蔽 [{text,label}]
  const llmTimers = {};
  const llmSeq = {};
  let llmPending = 0;
  let llmErrors = {}; // sectionId -> 錯誤；任何一欄沒檢查成功都要持續顯示
  let outputTimer;

  function deidOptions(extraTerms, modeOverride) {
    const s = config.settings;
    return {
      rules: config.rules,
      terms: [...config.keywords, ...sessionTerms, ...(extraTerms || [])],
      mode: modeOverride || s.mode,
      maskChar: s.maskChar,
      maskLength: s.maskLength,
      keepLength: s.keepLength,
    };
  }

  async function persistConfig() {
    try {
      await platform.saveConfig(config);
    } catch (e) {
      toast('設定儲存失敗：' + e.message);
    }
  }

  // ------------------------------------------------------------------
  // 欄位
  // ------------------------------------------------------------------
  /** 欄位對應的輸入框代號；多格欄位（Exam）為 exam#1、exam#2… */
  function keysOf(sec) {
    if (!sec.multi) return [sec.id];
    const n = Math.max(sec.multi, boxCount[sec.id] || 0);
    return Array.from({ length: n }, (_, i) => sec.id + '#' + (i + 1));
  }
  const allKeys = () => config.template.sections.flatMap(keysOf);
  /** 有輸入框的才需要 LLM 檢查；小欄位只會產生固定詞彙 */
  const typedKeys = () => config.template.sections.filter((s) => !s.attachTo).flatMap(keysOf);
  const sectionTexts = () => Object.fromEntries(config.template.sections.map((s) => [s.id, keysOf(s).map((k) => inputs[k] || '').join('\n')]));

  /** 標題旁的小欄位（年齡、性別、c/p…） */
  function smallFields(sec) {
    const ids = config.template.sections.map((s) => s.id);
    const nodes = NoteFormat.autoVars(sec.auto).filter((v) => !ids.includes(v)).map((v) => {
      const def = config.template.fields[v] || { label: v === 'age' ? '年齡' : v };
      if (def.choices) return choiceField(sec, v, def);
      const input = el('input', {
        type: 'text', 'data-var': v, autocomplete: 'off', spellcheck: 'false', value: autoInputs[v] || '',
        class: def.map ? 'code' : def.wide ? 'wide' : '',
        title: def.map ? Object.entries(def.map).map(([k, t]) => k + ' = ' + t).join('，') : def.label,
      });
      const check = () => input.classList.toggle('invalid', !!input.value.trim() && !NoteFormat.fieldValue(def, input.value));
      check();
      input.addEventListener('input', () => {
        autoInputs[v] = input.value;
        check();
        if (v === 'age' && manual[sec.id]) {
          inputs[sec.id] = NoteFormat.replaceAge(inputs[sec.id], input.value);
          const ta = $('textarea[data-id="' + sec.id + '"]');
          if (ta) ta.value = inputs[sec.id];
        }
        processAll();
        if (!sec.attachTo) scheduleLLM(sec.id);
      });
      if (v === 'comorbid') return el('span', { class: 'field-inline auto-field pick-field' }, el('label', {}, def.label, input), pickButton(input, v));
      return el('label', { class: 'field-inline auto-field' }, def.label, input);
    });
    if (nodes.length && !sec.attachTo) nodes.push(el('span', { class: 'auto-hint', 'data-hint': sec.id }));
    return nodes;
  }

  /** 共病：▾ 打開常用選項勾選，勾的項目以「, 」接在輸入框裡；也可以直接打字 */
  function pickButton(input, v) {
    const options = String(config.comorbidOptions || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    const btn = el('button', { type: 'button', class: 'btn btn-sm pick-btn', text: '▾', title: '常用選項（可在設定修改）', 'aria-haspopup': 'true' });
    if (!options.length) return null;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const old = $('.pick-pop');
      if (old) { old.remove(); if (old.dataset.for === v) return; }
      const items = () => String(input.value || '').split(/\s*,\s*/).map((x) => x.trim()).filter(Boolean);
      const pop = el('div', { class: 'pick-pop', 'data-for': v, role: 'dialog', 'aria-label': '常用共病' },
        ...options.map((o) => {
          const b = el('input', { type: 'checkbox' });
          b.checked = items().some((x) => x.toLowerCase() === o.toLowerCase());
          b.addEventListener('change', () => {
            const now = items().filter((x) => x.toLowerCase() !== o.toLowerCase());
            if (b.checked) now.push(o);
            input.value = now.join(', ');
            input.dispatchEvent(new Event('input', { bubbles: true }));
          });
          return el('label', {}, b, ' ' + o);
        }));
      const r = btn.getBoundingClientRect();
      pop.style.top = (r.bottom + 4) + 'px';
      pop.style.left = Math.max(8, Math.min(r.left - 200, window.innerWidth - 520)) + 'px';
      document.body.append(pop);
      const close = (ev) => {
        if (ev.type === 'keydown' ? ev.key !== 'Escape' : pop.contains(ev.target)) return;
        pop.remove();
        document.removeEventListener('mousedown', close, true);
        document.removeEventListener('keydown', close, true);
      };
      document.addEventListener('mousedown', close, true);
      document.addEventListener('keydown', close, true);
    });
    return btn;
  }

  /** 用勾選的小欄位（例如性別：男／女／其它）；一次只能勾一個，再點一次取消；只有「其它」要填字 */
  function choiceField(sec, v, def) {
    const cur = String(autoInputs[v] || '').trim();
    const keys = Object.keys(def.choices);
    if (cur && !keys.includes(cur.toLowerCase())) otherOpen[v] = true;
    const boxes = [];
    const text = el('input', {
      type: 'text', 'data-var': v, class: 'other-text', autocomplete: 'off', spellcheck: 'false',
      placeholder: '請填寫', 'aria-label': def.label + '（' + def.other + '）', value: otherOpen[v] ? cur : '',
    });
    text.hidden = !otherOpen[v];
    const set = (value) => {
      autoInputs[v] = value;
      processAll();
      if (!sec.attachTo) scheduleLLM(sec.id);
    };
    const sync = () => {
      const now = String(autoInputs[v] || '').trim().toLowerCase();
      for (const b of boxes) b.checked = b.value === '\u0000other' ? !!otherOpen[v] : !otherOpen[v] && b.value === now;
      text.hidden = !otherOpen[v];
    };
    const box = (value, label) => {
      const b = el('input', { type: 'checkbox', value, 'data-choice': v });
      b.addEventListener('change', () => {
        if (value === '\u0000other') {
          otherOpen[v] = b.checked;
          set(b.checked ? text.value : '');
          sync();
          if (b.checked) text.focus();
        } else {
          otherOpen[v] = false;
          text.value = '';
          set(b.checked ? value : '');
          sync();
        }
      });
      boxes.push(b);
      return el('label', { class: 'choice' }, b, label);
    };
    text.addEventListener('input', () => set(text.value));
    const nodes = keys.map((k) => box(k, def.choices[k]));
    if (def.other) nodes.push(box('\u0000other', def.other), text);
    sync();
    return el('span', { class: 'field-inline auto-field choice-field', role: 'group', 'aria-label': def.label }, el('span', { text: def.label }), ...nodes);
  }

  /** 一組「原始｜去識別化」輸入框 */
  function buildPair(sec, key, label) {
    const ta = el('textarea', {
      spellcheck: 'false', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off',
      placeholder: sec.placeholder || '在此貼上「' + sec.title + '」原始內容',
      'data-id': key, 'aria-label': label + ' 原始內容',
      value: inputs[key] || '',
    });
    ta.addEventListener('input', (e) => {
      // 換貼另一份報告時，上一份的點選不可沿用
      if (e.inputType === 'insertFromPaste' || !ta.value.trim()) { delete clipPicks[key]; delete clipOff[key]; }
      inputs[key] = ta.value;
      inputsUnsaved = true;
      manual[key] = true;
      // Plan 清空：Indication 恢復依 Intent 自動產生
      if (key === 'plan' && !ta.value.trim()) manual.indication = false;
      processAll();
      scheduleLLM(key);
      // 剛貼上報告：結果欄直接捲到第一個保留或待確認的行，不停在表頭
      const first = e.inputType === 'insertFromPaste' && $('.preview[data-id="' + key + '"] :is(.keep, .review)');
      if (first) first.parentElement.scrollTop = first.offsetTop - 8;
    });
    // 打 Dx 時不自動插入 iPSA／GS（會打斷輸入），離開欄位再補
    if (key === 'dx') ta.addEventListener('blur', () => renderInfer());
    // 清空後離開欄位 → 恢復自動產生
    if (sec.auto) ta.addEventListener('blur', () => {
      if (!ta.value.trim() && manual[key]) { manual[key] = false; processAll(); }
    });
    const preview = el('div', { class: 'preview', 'data-id': key, 'aria-label': label + ' 去識別化結果' });
    if (sec.rows) {
      ta.rows = sec.rows;
      ta.style.height = 'calc(' + (sec.rows * 1.6) + 'em + 10px)'; // 剛好 N 行（行高 1.6、上下 padding 與框線），不露出下一行的半截
      return el('div', { class: 'pair fixed by-rows' }, ta, preview);
    }
    if (!sec.multi && !sec.clip) return el('div', { class: 'pair' }, ta, preview);
    // 報告欄位：高度固定、左右等高（拖曳左框右下角時右邊跟著變），內容在框內捲動
    return el('div', { class: 'pair fixed' }, el('div', { class: 'clip-bar', 'data-clip': key, hidden: true }), ta, preview);
  }

  function buildSections() {
    const host = $('#sections');
    const heights = Object.fromEntries([...host.querySelectorAll('.pair.fixed textarea')].map((t) => [t.dataset.id, t.style.height])); // 保留拖曳過的高度
    host.replaceChildren();
    const sections = config.template.sections;
    const keep = new Set(allKeys());
    for (const k of Object.keys(inputs)) if (!keep.has(k)) { delete inputs[k]; delete results[k]; delete llmTerms[k]; delete clipped[k]; delete clipPicks[k]; delete clipOff[k]; }

    // 輸入框的排列：order 小的在上；沒設 order 的依 top 與範本順序（輸出順序不受影響）
    const uiKey = (s, i) => s.order || (s.top ? 0.5 : 50 + i);
    const ordered = sections.map((s, i) => [s, uiKey(s, i)]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
    for (const sec of ordered) {
      const keys = keysOf(sec);
      keys.forEach((key, i) => {
        // 沒動過的欄位填入（或更新為）範本預設內容；使用者改過的不覆蓋
        const def = i === 0 ? sec.default : '';
        if (inputs[key] === undefined || inputs[key] === filledDefaults[key]) inputs[key] = def;
        filledDefaults[key] = def;
      });
      if (sec.attachTo) continue; // 小欄位放在其他欄位的標題旁

      const fields = [...smallFields(sec), ...sections.filter((s) => s.attachTo === sec.id).flatMap(smallFields)];
      const withCodes = sec.id === 'plan' && sections.some((s) => s.id === 'dx');
      const addBtn = sec.multi ? el('button', {
        type: 'button', class: 'btn btn-sm btn-add', 'data-add': sec.id, text: '+', title: '增加一項', 'aria-label': '增加一項 ' + sec.title,
        onclick: () => {
          boxCount[sec.id] = keysOf(sec).length + 1;
          buildSections();
          const last = $('textarea[data-id="' + keysOf(sec).at(-1) + '"]');
          last.focus();
          last.scrollIntoView({ block: 'nearest' });
        },
      }) : null;
      host.append(el('div', { class: 'card', 'data-id': sec.id, 'data-tab': sec.tab, hidden: sec.tab !== inputTab },
        el('div', { class: 'card-head' },
          el('h3', { text: sec.title }), ...fields,
          sec.id === 'dx' ? dxPicker() : null,
          sec.id === 'dx' ? stagingButton() : null,
          withCodes ? el('div', { id: 'codePanel', class: 'code-panel' }) : null,
          el('span', { class: 'count', 'data-count': sec.id })),
        sec.id === 'dx' ? el('div', { id: 'inferPanel', class: 'infer-panel', hidden: true }) : null,
        withCodes ? el('div', { id: 'codeDetail' }) : null,
        ...keys.map((key, i) => buildPair(sec, key, sec.title + (sec.multi ? ' ' + (i + 1) : ''))),
        sec.id === 'plan' ? el('div', { class: 'dose-lint', 'data-lint': 'plan', role: 'status', hidden: true }) : null,
        addBtn));
    }
    for (const t of host.querySelectorAll('.pair.fixed textarea')) if (heights[t.dataset.id]) t.style.height = heights[t.dataset.id];
    buildInputTabs();
    $('#templateName').textContent = '— ' + config.template.name;
    processAll();
    typedKeys().forEach(scheduleLLM);
  }

  // ------------------------------------------------------------------
  // 輸入區分頁（例如 Exam 獨立一頁，主分頁不用上下捲動）
  // ------------------------------------------------------------------
  const tabNames = () => [...new Set(config.template.sections.filter((s) => !s.attachTo && s.tab).map((s) => s.tab))];

  const EDU = '病解'; // 向病人說明放療流程的分頁（edu-view.js），永遠排在最後
  // OAR／Toxicity／MO 參考分頁（ref-view.js），排在病解後面
  const REF = { OAR: 'oar', Toxicity: 'tox', MO: 'mo' };
  const allTabs = () => ['', ...tabNames(), EDU, ...Object.keys(REF)];

  function buildInputTabs() {
    const names = tabNames();
    const bar = $('#inputTabs');
    if (inputTab !== EDU && !REF[inputTab] && !names.includes(inputTab)) inputTab = '';
    bar.hidden = false;
    bar.replaceChildren(...allTabs().map((t, i) => el('button', {
      type: 'button', class: 'tab' + (t === inputTab ? ' active' : ''), 'data-input-tab': t,
      title: (t || '病歷') + '（' + (navigator.platform.startsWith('Mac') ? '⌘' : 'Ctrl+') + (i + 1) + '）',
      onclick: () => showInputTab(t),
    }, el('span', { text: t || '病歷' }), el('span', { class: 'tab-badge', 'data-badge': t }))));
    for (const c of $('#sections').children) c.hidden = (c.dataset.tab || '') !== inputTab;
    // 病解：整個畫面給圖（隱藏輸出區與欄位標題），每次切過來依目前 Dx 重畫
    const edu = inputTab === EDU;
    const ref = REF[inputTab];
    $('.layout').classList.toggle('edu-mode', edu || !!ref);
    $('.layout').classList.toggle('ref-mode', !!ref);
    $('#eduView').hidden = !edu;
    $('#refView').hidden = !ref;
    $('.col-heads').hidden = edu || !!ref;
    if (edu) EduView.render();
    if (ref) RefView.render(ref);
    updateTabBadges();
  }

  function showInputTab(t) {
    inputTab = t;
    buildInputTabs();
    $('.inputs').scrollTop = 0;
    const first = [...$('#sections').children].find((c) => !c.hidden);
    const ta = first && first.querySelector('textarea');
    if (ta && !ta.value) ta.focus();
  }

  /** 分頁標籤上顯示：貼了幾份、還有幾行黃色待確認（切到別頁也不會漏看） */
  function updateTabBadges() {
    for (const t of tabNames()) {
      const keys = config.template.sections.filter((s) => s.tab === t && !s.attachTo).flatMap(keysOf);
      const filled = keys.filter((k) => (inputs[k] || '').trim()).length;
      const review = keys.flatMap((k) => clipped[k] || []).flatMap((i) => i.lines).filter((l) => l.review).length;
      const b = $('[data-badge="' + t + '"]');
      if (!b) continue;
      b.textContent = [filled && filled + ' 份', review && review + ' 行待確認'].filter(Boolean).join('、');
      b.classList.toggle('warn', !!review);
    }
  }

  /**
   * 跨欄位共用的遮蔽字串：任一欄位找到的姓名（擴散規則）與 LLM 結果，
   * 在所有欄位都要遮蔽。例如基本資料寫了「姓名：王小明」，主訴裡的「王小明」也要遮。
   */
  function sharedTerms() {
    const terms = [];
    for (const key of allKeys()) {
      const text = inputs[key] || '';
      if (text) terms.push(...Deid.propagatedTerms(text, config.rules));
    }
    for (const list of Object.values(llmTerms)) terms.push(...(list || []));
    terms.push(...Roster.identityTerms({ mrn: rosterValue('mrn'), name: rosterValue('name') }));
    return terms;
  }

  /** 更新自動文句（例如 Brief History）；使用者改過的欄位不動 */
  function refreshAuto() {
    const ids = config.template.sections.map((s) => s.id);
    for (const sec of config.template.sections) {
      if (!sec.auto || sec.multi) continue;
      // 手動輸入的內容不含所填的值時要講明，避免以為已經帶入
      const missing = manual[sec.id] && NoteFormat.autoVars(sec.auto).some((v) => {
        const val = ids.includes(v) ? '' : NoteFormat.fieldValue(config.template.fields[v], autoInputs[v]);
        return val && !(' ' + inputs[sec.id].toLowerCase().replace(/[^a-z0-9\u0080-\uffff]+/g, ' ') + ' ').includes(' ' + val.toLowerCase() + ' ');
      });
      const hint = $('[data-hint="' + sec.id + '"]');
      if (hint) hint.textContent = missing ? '⚠ 此欄已手動輸入，未帶入；清空內容即可自動產生' : '';
      if (manual[sec.id]) continue;
      const text = NoteFormat.autoText(sec.auto, ids, sectionTexts(), autoInputs, config.template.fields) || sec.default;
      if (inputs[sec.id] === text) continue;
      inputs[sec.id] = text;
      const ta = $('textarea[data-id="' + sec.id + '"]');
      if (ta) ta.value = text;
    }
  }

  /** 任一欄位變動都重算全部欄位（文字量小，速度足夠），確保跨欄位一致 */
  function processAll() {
    refreshAuto();
    reportUnsaved();
    const shared = sharedTerms();
    for (const sec of config.template.sections) {
      let filled = false;
      let total = 0;
      for (const key of keysOf(sec)) {
        const text = inputs[key] || '';
        const r = Deid.deidentify(text, deidOptions(shared));
        results[key] = r;
        clipped[key] = sec.clip && !clipOff[key] ? ReportClip.clip(text, config.clip, clipPicks[key]) : null;
        if (clipped[key]) renderClip(key, r);
        else renderPreview(key, r, text);
        if (sec.clip) renderClipBar(key);
        filled = filled || !!text.trim();
        total += r.count;
      }
      const count = $('[data-count="' + sec.id + '"]');
      if (!count) continue;
      count.textContent = filled ? '已遮蔽 ' + total + ' 處' : '';
      count.classList.toggle('has', total > 0);
    }
    renderRuleErrors();
    renderDoseLint();
    syncDxSide();
    renderCodes();
    renderInfer();
    refreshRoster();
    const n = reviewCount();
    $('#reviewHint').textContent = n ? '⚠ 還有 ' + n + ' 行可能的陽性發現待確認（黃色），目前不在輸出中' : '';
    updateTabBadges();
    updateOutput();
  }

  const segNodes = (segs) => segs.map((s) => (s.masked
    ? el('mark', { class: 'mask', title: s.label + '｜原文：' + s.original, text: s.text })
    : document.createTextNode(s.text)));

  /** 報告裁切的對照：保留的行正常顯示，裁掉的行變淡；點一下切換 */
  function renderClip(key, r) {
    const box = $('.preview[data-id="' + key + '"]');
    if (!box) return;
    const top = box.scrollTop;
    const nodes = [];
    clipped[key].forEach((item, i) => {
      if (i) nodes.push(el('hr'));
      for (const l of item.lines) {
        const row = el('div', { class: 'clip-line' + (l.keep ? ' keep' : l.review ? ' review' : l.covered ? ' covered' : ''), title: l.keep ? '點一下：不要這行' : l.review ? '待確認：可能是陽性發現（結論沒提到）。點一下加入輸出' : l.covered ? '結論已提到，不重複列出。點一下加回這行' : '點一下：加回這行' });
        (l.keep ? l.out : l.ranges).forEach(([s, e], n) => row.append(n ? ' ' : '', ...segNodes(Deid.sliceSegments(r.segments, s, e))));
        row.addEventListener('click', () => {
          if (String(window.getSelection())) return; // 正在選取文字（要遮蔽），不切換
          (clipPicks[key] = clipPicks[key] || {})[l.id] = !l.keep;
          processAll();
          scheduleLLM(key);
        });
        nodes.push(row);
      }
    });
    box.replaceChildren(...nodes);
    box.scrollTop = top;
  }

  function renderClipBar(key) {
    const bar = $('[data-clip="' + key + '"]');
    if (!bar) return;
    const items = clipped[key];
    bar.hidden = !items && !clipOff[key];
    if (bar.hidden) return;
    const toggle = el('button', { type: 'button', class: 'btn btn-sm', text: clipOff[key] ? '自動裁切' : '不裁切', onclick: () => {
      clipOff[key] = !clipOff[key];
      processAll();
      scheduleLLM(key);
    } });
    if (!items) return bar.replaceChildren(el('span', { text: '這格不裁切，輸出全文' }), toggle);
    const lines = items.flatMap((i) => i.lines);
    const kept = lines.filter((l) => l.keep).length;
    const review = lines.filter((l) => l.review);
    const warn = [];
    if (items.some((i) => i.full && i.name)) warn.push('找不到結論段，已保留全文，請自行點選');
    else if (items.some((i) => i.full)) warn.push('沒有符合的裁切規則，只去掉表頭');
    if (items.some((i) => !i.date)) warn.push('找不到日期');
    const dismiss = review.length ? el('button', { type: 'button', class: 'btn btn-sm btn-review', text: '黃色 ' + review.length + ' 行看過了，不用加', onclick: () => {
      const picks = (clipPicks[key] = clipPicks[key] || {});
      for (const l of review) picks[l.id] = false;
      processAll();
    } }) : '';
    bar.replaceChildren(
      el('span', { text: [...new Set(items.map((i) => i.name).filter(Boolean))].concat('保留 ' + kept + ' 行、裁掉 ' + (lines.length - kept) + ' 行（點任一行可切換）').join('｜') }),
      warn.length ? el('span', { class: 'clip-warn', text: '⚠ ' + warn.join('；') }) : '', dismiss, toggle);
  }

  const reviewCount = () => allKeys().flatMap((k) => clipped[k] || []).flatMap((i) => i.lines).filter((l) => l.review).length;

  /** 這格實際會輸出的內容：裁切過的是 [{text}]，否則是整段文字 */
  function boxItems(key, r) {
    if (!clipped[key]) return [r.output];
    const slice = (s, e) => Deid.sliceSegments(r.segments, s, e).map((x) => x.text).join('');
    return clipped[key].map((item) => ({ text: ReportClip.itemText(item, slice) }));
  }

  function renderPreview(id, r, text) {
    const box = $('.preview[data-id="' + id + '"]');
    if (!box) return;
    if (!text.trim()) {
      box.replaceChildren(el('span', { class: 'empty', text: '去識別化結果會即時顯示在這裡' }));
    } else {
      const frag = document.createDocumentFragment();
      frag.append(...segNodes(r.segments));
      box.replaceChildren(frag);
    }
  }

  function renderRuleErrors(errs) {
    const errors = errs || Object.values(results).flatMap((r) => r.errors || []);
    const box = $('#ruleErrors');
    const uniq = [...new Map(errors.map((e) => [e.rule, e])).values()];
    box.hidden = uniq.length === 0;
    box.textContent = uniq.length ? '⚠ 以下規則格式錯誤，已略過：' + uniq.map((e) => e.label + '（' + e.message + '）').join('；') : '';
  }

  // ------------------------------------------------------------------
  // 輸出
  // ------------------------------------------------------------------
  function buildOutput() {
    const contents = {};
    for (const s of config.template.sections) {
      const out = keysOf(s).flatMap((k) => (results[k] ? boxItems(k, results[k]) : ['']));
      contents[s.id] = s.multi || clipped[s.id] ? out : out[0];
    }
    return NoteFormat.buildNote(config.template, contents, nowStamp(false));
  }

  function updateOutput() {
    clearTimeout(outputTimer);
    outputTimer = setTimeout(() => {
      const out = buildOutput();
      const pre = $('#output');
      pre.textContent = out || '（貼上病歷後，這裡會依範本自動整理）';
      pre.classList.toggle('empty', !out);
      renderOutLen(out || '');
    }, 30);
  }

  // 輸出字數：超過 1000／2000／3000／4000 字時警告（使用者指定）；字數不含換行
  const LEN_LEVELS = [1000, 2000, 3000, 4000];
  let lenLevel = 0;
  function renderOutLen(out) {
    const n = out.replace(/\r?\n/g, '').length;
    const level = LEN_LEVELS.filter((x) => n > x).pop() || 0;
    const box = $('#outLen');
    if (box) {
      box.textContent = n ? (level ? '⚠ ' : '') + n.toLocaleString() + ' 字' + (level ? ' >' + level : '') : '';
      box.classList.toggle('warn', !!level);
      box.title = '字數不含換行；超過 ' + LEN_LEVELS.join('／') + ' 字時提醒';
    }
    if (level > lenLevel) toast('⚠ 整理後輸出已超過 ' + level + ' 字（目前 ' + n.toLocaleString() + ' 字），請考慮精簡 Exam');
    lenLevel = level;
  }

  /** Plan 劑量寫法提示（只提示；按「修正」才改，改完照一般輸入流程重新處理） */
  function renderDoseLint() {
    const box = $('[data-lint=plan]');
    if (!box) return;
    const r = RtCodes.doseLint(inputs.plan || '');
    box.hidden = !r.issues.length;
    if (!r.issues.length) return box.replaceChildren();
    box.replaceChildren(
      el('span', { text: '⚠ 劑量寫法：' + r.issues.join('；') }),
      r.fixed ? el('button', {
        type: 'button', class: 'btn btn-sm', 'data-lint-fix': 'plan', text: '修正',
        title: '改成：' + r.fixed,
        onclick: () => {
          const ta = $('textarea[data-id=plan]');
          if (!ta) return;
          ta.value = r.fixed;
          ta.dispatchEvent(new Event('input', { bubbles: true }));
        },
      }) : null);
  }

  // ------------------------------------------------------------------
  // Dx 旁的部位選單：選部位 → 選癌別 → 帶入該癌別最常見的組織型態
  // ------------------------------------------------------------------
  // 成對器官：帶入癌別後可選左／右／雙側（寫在 Dx 最前面，例如 left breast invasive ductal carcinoma）
  const SIDE_RE = /^(left|right|bilateral)\s+/i;
  const stripSide = (dx) => String(dx || '').replace(SIDE_RE, '');
  const sideOf = (dx) => ((SIDE_RE.exec(String(dx || '')) || [])[1] || '').toLowerCase();
  const isPaired = (dx) => /^(?:breast|lung|parotid|renal|kidney|testicular|testis|ovarian|ovary|pleural)\b/i.test(stripSide(dx).trim());
  let syncDxSide = () => {};

  function dxPicker() {
    const groups = Defaults.parseDxSites(config.dxSites);
    if (!groups.length) return null;
    const items = el('select', { class: 'dx-item', title: '癌別', hidden: true, 'aria-label': '癌別' });
    const site = el('select', { class: 'dx-site', title: '部位', 'aria-label': '部位' },
      el('option', { value: '', text: '部位…' }), ...groups.map((g) => el('option', { value: g.group, text: g.group })));
    const side = el('select', { class: 'dx-side', title: '側別（成對器官）', 'aria-label': '側別', hidden: true },
      ...[['', '側別…'], ['left', '左 left'], ['right', '右 right'], ['bilateral', '雙側 bilateral']].map(([v, t]) => el('option', { value: v, text: t })));
    const group = () => groups.find((g) => g.group === site.value);
    let stagingNext = false; // 選完癌別、等選側別；選好（或略過）再開分期
    const maybeStaging = () => {
      if (!stagingNext) return;
      stagingNext = false;
      const st = Staging.guessSite(inputs.dx || '', Staging.sitesOf(config.staging));
      if (st && !st.none && !$('.staging-pop')) openStaging();
    };
    syncDxSide = () => {
      side.hidden = !isPaired(inputs.dx);
      side.value = sideOf(inputs.dx);
    };
    site.addEventListener('change', () => {
      const g = group();
      items.replaceChildren(el('option', { value: '', text: '癌別…' }), ...(g ? g.items : []).map((it, i) => el('option', { value: String(i), text: it.label })));
      items.hidden = !g;
      if (g) { items.focus(); try { items.showPicker(); } catch (e) { /* 舊瀏覽器沒有 showPicker */ } }
    });
    items.addEventListener('change', () => {
      const it = group() && group().items[Number(items.value)];
      if (!it) return;
      const done = setDx(it.dx, groups.flatMap((g) => g.items.map((x) => x.dx)));
      site.value = '';
      items.hidden = true;
      if (!done) return;
      // 選完癌別接著開分期視窗（該癌別有分期表才開，例如 metastasis 類不開）；成對器官先選側別
      stagingNext = true;
      syncDxSide();
      if (isPaired(inputs.dx) && !sideOf(inputs.dx)) { side.focus(); try { side.showPicker(); } catch (e) { /* 沒有 showPicker */ } }
      else maybeStaging();
    });
    side.addEventListener('change', () => {
      const next = (side.value ? side.value + ' ' : '') + stripSide(inputs.dx);
      inputs.dx = next;
      manual.dx = true;
      const ta = $('textarea[data-id=dx]');
      if (ta) ta.value = next;
      processAll();
      scheduleLLM('dx');
      maybeStaging();
    });
    side.addEventListener('blur', () => setTimeout(maybeStaging, 0)); // 不選側別直接離開也照樣開分期
    syncDxSide();
    return el('span', { class: 'field-inline dx-picker' }, site, items, side);
  }

  // ------------------------------------------------------------------
  // TNM 分期勾選：依癌別列出 T/N/M 與精簡定義，選好後算期別帶入 Dx
  // ------------------------------------------------------------------
  function stagingButton() {
    const btn = el('button', { type: 'button', class: 'btn btn-sm staging-btn', text: '分期 ▾', title: '勾選 TNM，自動帶入期別', 'aria-haspopup': 'dialog' });
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const old = $('.staging-pop');
      if (old) { old.remove(); return; }
      openStaging(btn);
    });
    return btn;
  }

  /**
   * 開分期視窗（staging-view.js）；選完癌別後也會自動打開。
   * from：以這段文字（Exam 推測的 Dx）預先勾選，按「帶入 Dx」才寫進 Dx；onApply：帶入後要做的事
   */
  function openStaging(btn, opt) {
    const o = opt || {};
    StagingView.open(btn || $('.staging-btn'), {
      el, toast,
      staging: config.staging,
      getDx: () => (o.from != null ? o.from : inputs.dx || ''),
      applyDx: (next) => {
        const cur = (inputs.dx || '').trim();
        if (o.from != null && cur && cur !== next.trim() && !confirm('Dx 已有內容，要以確認後的分期取代嗎？\n\n' + next)) return;
        if (o.onApply) o.onApply();
        inputs.dx = next;
        manual.dx = true;
        const ta = $('textarea[data-id=dx]');
        if (ta) ta.value = next;
        processAll();
        scheduleLLM('dx');
        if (o.from != null) toast('已帶入 Dx');
      },
    });
  }

  /** 帶入癌別：Dx 開頭若是另一個清單上的癌別就只換掉那段（保留後面的分期）；其他內容先問過再取代 */
  function setDx(text, known) {
    const side = isPaired(text) ? (SIDE_RE.exec(inputs.dx || '') || [''])[0] : ''; // 換成另一個成對器官時保留左右
    const old = stripSide(inputs.dx);
    const prefix = known.filter((k) => old.toLowerCase().startsWith(k.toLowerCase())).sort((a, b) => b.length - a.length)[0];
    let next = text;
    if (prefix) {
      let rest = old.slice(prefix.length);
      // 換成另一種癌別：原本的 TNM、期別、PSA、Gleason、risk 都不適用，拿掉
      const sites = Staging.sitesOf(config.staging);
      const a = Staging.guessSite(prefix, sites), b = Staging.guessSite(text, sites);
      if ((a && a.id) !== (b && b.id)) rest = Staging.stripStaging(rest);
      next = text + (rest.trim() ? rest : '');
    }
    else if (old.trim() && !confirm('Dx 已有內容，要以「' + text + '」取代嗎？')) return false;
    next = side + next;
    inputs.dx = next;
    manual.dx = true;
    const ta = $('textarea[data-id=dx]');
    if (ta) { ta.value = next; ta.focus(); ta.setSelectionRange(side.length + text.length, side.length + text.length); }
    processAll();
    scheduleLLM('dx');
    return true;
  }

  // ------------------------------------------------------------------
  // 適應症參考（依 Dx 列出代碼表的候選，由使用者選用）
  // ------------------------------------------------------------------
  function renderCodes() {
    const host = $('#codePanel');
    if (!host) return;
    const dx = inputs.dx || '';
    const { stage, items } = RtCodes.suggest(dx, config.codes, {
      intent: (autoInputs.intent || '').trim().toLowerCase(), timing: (autoInputs.timing || '').trim().toLowerCase(),
    });
    const detailHost = $('#codeDetail');
    const shown = items.slice(0, 8);
    const read = [stage.c && stage.c.text, stage.p && stage.p.text, stage.op && '術後'].filter(Boolean).join('、');
    const chip = (x) => {
      const off = [x.stageOk === false && '期別不符', x.timingOk === false && '時機不符'].filter(Boolean).join('、');
      return el('button', {
        type: 'button', class: 'code-chip' + (off ? ' off' : '') + (pickedCode === x.code.code ? ' active' : ''), 'data-code': x.code.code,
        title: off || (x.stageOk ? '期別符合' : '期別未設條件或讀不到，請自行判斷'), text: (x.stageOk && !off ? '✓ ' : '') + x.code.name + (off ? '（' + off + '）' : ''),
        onclick: () => { pickedCode = pickedCode === x.code.code ? '' : x.code.code; pickedRegimen = 0; withBoost = true; indOpen = false; renderCodes(); },
      });
    };
    const all = el('select', { title: '從全部代碼選', onchange: (e) => { pickedCode = e.target.value; pickedRegimen = 0; withBoost = true; indOpen = false; renderCodes(); } },
      el('option', { value: '', text: '全部代碼…' }), ...config.codes.map((c) => el('option', { value: c.code, text: c.code + '｜' + c.name })));
    const c = config.codes.find((x) => x.code === pickedCode);
    all.value = c ? c.code : '';
    const row = el('div', { class: 'code-row' }, el('span', { class: 'code-label', text: '適應症參考' + (read ? '（讀到 ' + read + '）' : '') }), ...shown.map(chip), all);
    // 順序：先選 regimen、帶入，Indication 放後面（只顯示 2 行，點一下展開），主分頁才不用捲動
    const ind = el('p', { class: 'ind-text' + (indOpen ? '' : ' clamp'), title: indOpen ? '點一下收合' : '點一下看全文',
      onclick: () => { indOpen = !indOpen; ind.classList.toggle('clamp', !indOpen); ind.title = indOpen ? '點一下收合' : '點一下看全文'; } },
    el('b', { text: 'Indication　' }), c ? c.indication : '');
    const detail = c ? el('div', { class: 'code-detail' },
      planChoice(c),
      el('p', {}, el('b', { text: 'ICD　' }), (c.icd9 || '—') + ' / ' + (c.icd10 || '—')),
      el('div', { class: 'row-actions' }, ...boostOption(c),
        el('button', { type: 'button', class: 'btn btn-sm btn-primary', 'data-apply': 'plan', text: '帶入 Plan、Indication 與 ICD', onclick: () => applyCode(c, true, chosenRegimen(c)) }),
        el('button', { type: 'button', class: 'btn btn-sm', 'data-apply': 'plan-icd', text: '只帶入 Plan 與 ICD', title: 'Indication 不改，仍依 Intent 寫成 curative／palliative RT',
          onclick: () => applyCode(c, true, chosenRegimen(c), false) }),
        el('button', { type: 'button', class: 'btn btn-sm', 'data-apply': 'icd', text: '只帶入 ICD', onclick: () => applyCode(c, false) }),
        el('button', { type: 'button', class: 'btn btn-sm', text: '開啟 NCCN' + (c.link ? '' : '（總目錄）') + ' ↗', title: '用瀏覽器開啟 nccn.org，需自行登入；不會送出病人資料',
          onclick: () => platform.openNccn(c.link || RtCodes.NCCN_INDEX).catch((e) => toast(e.message)) })),
      ind,
      el('p', { class: 'note', text: '科內代碼表的內容，不是 NCCN 指引，也可能不是最新；候選只依文字比對，請自行判斷是否適用。' })) : null;
    host.replaceChildren(row);
    if (detailHost) detailHost.replaceChildren(...(detail ? [detail] : []));
  }

  // ------------------------------------------------------------------
  // 依 Exam 推測 Dx、分期與 Plan（infer.js）：只顯示在畫面上供參考，不寫進輸出
  // ------------------------------------------------------------------
  let inferOpen = false;
  // 已自動帶入 Dx 的 iPSA／GS 值：使用者刪掉後不再補回（換下一位時清空）
  let labsDone = new Set();

  /** Dx 是攝護腺（有 iPSA／GS 欄位的癌別）且還沒寫 PSA／Gleason：Exam 有抓到就自動補進 Dx */
  function autoLabs(reports) {
    const dx = inputs.dx || '';
    if (!dx.trim() || !reports.length) return false;
    const ta = $('textarea[data-id=dx]');
    if (ta && document.activeElement === ta) return false; // 正在打 Dx，離開欄位再補
    const site = Staging.guessSite(dx, Staging.sitesOf(config.staging));
    const ex = (site && site.extras) || [];
    if (!ex.includes('psa') && !ex.includes('gleason')) return false;
    const lab = ExamInfer.labs(reports);
    const v = {
      psa: ex.includes('psa') && lab.psa && !labsDone.has('psa:' + lab.psa.v) ? lab.psa.v : '',
      gleason: ex.includes('gleason') && lab.gleason && !labsDone.has('gs:' + lab.gleason.v) ? lab.gleason.v : '',
    };
    if (v.psa) labsDone.add('psa:' + v.psa);
    if (v.gleason) labsDone.add('gs:' + v.gleason);
    const next = Staging.addLabs(dx, v);
    if (next === dx) return false;
    inputs.dx = next;
    manual.dx = true;
    if (ta) ta.value = next;
    const got = [next.includes('iPSA ' + v.psa) && v.psa ? 'iPSA ' + v.psa : '', next.includes('GS ' + v.gleason) && v.gleason ? 'GS ' + v.gleason : ''].filter(Boolean);
    toast('已從 Exam 帶入 Dx：' + got.join('、') + '（PSA 取最早一次、Gleason 取最高）');
    processAll();
    scheduleLLM('dx');
    return true;
  }
  /** Exam 各格遮蔽後的文字（推測只看遮蔽後的內容，依據裡不會出現姓名） */
  function examReports() {
    const out = [];
    for (const sec of config.template.sections) {
      if (!sec.clip) continue;
      for (const key of keysOf(sec)) {
        const r = results[key];
        if (!r || !(inputs[key] || '').trim()) continue;
        const slice = (s, e) => Deid.sliceSegments(r.segments, s, e).map((x) => x.text).join('');
        const join = (ranges) => ranges.map(([s, e]) => slice(s, e)).join(' ');
        if (!clipped[key]) { out.push({ name: '', date: '', text: r.output }); continue; }
        for (const it of clipped[key]) {
          const lines = it.lines.filter((l) => !l.noise);
          out.push({ name: it.heading || it.name, date: it.date, text: lines.map((l) => join(l.ranges)).join('\n'), kept: lines.filter((l) => l.keep).map((l) => join(l.out)) });
        }
      }
    }
    return out;
  }

  function renderInfer() {
    const host = $('#inferPanel');
    if (!host) return;
    const reports = examReports();
    if (autoLabs(reports)) return; // 已重新處理一次，面板也已更新
    const inf = reports.length ? ExamInfer.infer(reports, { sites: Staging.sitesOf(config.staging), codes: config.codes, words: config.clip.words }) : null;
    host.hidden = !inf || (!inf.dx && !inf.findings.length);
    if (host.hidden) { host.replaceChildren(); return; }
    const same = !!inf.dx && (inputs.dx || '').trim() === inf.dx;
    const toggle = el('button', { type: 'button', class: 'btn btn-sm', 'data-infer': 'why', 'aria-expanded': String(inferOpen), text: '依據 ' + inf.findings.length + ' 項' + (inf.warnings.length ? '・注意 ' + inf.warnings.length : '') + (inferOpen ? ' ▴' : ' ▾'),
      onclick: () => { inferOpen = !inferOpen; renderInfer(); } });
    // 有分期表的癌別：打開分期視窗、以推測結果預先勾選，使用者確認（可補勾 T／N）後才帶入
    const stageable = !!(inf.site && inf.site.t && !inf.site.none);
    const usePlan = () => { if (inf.plans[0]) { pickedCode = inf.plans[0].code; pickedRegimen = 0; withBoost = true; indOpen = false; } };
    const apply = el('button', { type: 'button', class: 'btn btn-sm btn-primary', 'data-infer': 'apply', disabled: same || !inf.dx,
      text: same ? '✓ 已帶入' : stageable ? '確認分期並帶入 Dx…' : '帶入 Dx',
      title: stageable ? '打開分期視窗，已依 Exam 預先勾選；確認或補勾後按「帶入 Dx」' : '',
      onclick: (ev) => {
        if (stageable) { ev.stopPropagation(); openStaging(ev.currentTarget, { from: inf.dx, onApply: usePlan }); return; }
        const cur = (inputs.dx || '').trim();
        if (cur && !confirm('Dx 已有內容，要以 Exam 推測的結果取代嗎？\n\n' + inf.dx)) return;
        inputs.dx = inf.dx;
        manual.dx = true;
        const ta = $('textarea[data-id=dx]');
        if (ta) ta.value = inf.dx;
        if (inf.plans[0]) { pickedCode = inf.plans[0].code; pickedRegimen = 0; withBoost = true; indOpen = false; }
        processAll();
        scheduleLLM('dx');
        toast('已帶入 Dx：請對照依據核對分期');
      } });
    const plans = inf.plans.map((x) => el('button', { type: 'button', class: 'code-chip' + (pickedCode === x.code ? ' active' : ''), 'data-infer-plan': x.code,
      title: (x.regimen || '') + '（點一下看代碼內容）', text: (x.stageOk ? '✓ ' : '') + x.name,
      onclick: () => { pickedCode = x.code; pickedRegimen = 0; withBoost = true; indOpen = false; renderCodes(); renderInfer(); } }));
    const row = el('div', { class: 'infer-row' },
      el('span', { class: 'code-label', text: 'Exam 推測（參考，不輸出）' }),
      el('span', { class: 'infer-dx', title: inf.dx || inf.base, text: inf.dx || '（讀不到癌別）' }),
      apply, toggle, plans.length ? el('span', { class: 'code-label', text: 'Plan' }) : '', ...plans);
    const detail = inferOpen ? el('div', { class: 'infer-detail', role: 'region', 'aria-label': '推測依據' },
      el('table', {}, el('thead', {}, el('tr', {}, ...['項目', '判讀', '方式', '來源', '原文（已遮蔽）'].map((t) => el('th', { text: t })))),
        el('tbody', {}, ...inf.findings.map((f) => el('tr', { class: f.how === '明寫' ? '' : 'guess' },
          el('td', { text: f.label }), el('td', { text: f.value }), el('td', { text: f.how }), el('td', { text: f.src }), el('td', { text: f.snippet })))) ),
      inf.warnings.length ? el('ul', { class: 'infer-warn' }, ...inf.warnings.map((w) => el('li', { text: w }))) : '',
      el('p', { class: 'note', text: '依文字比對推測，可能有誤，請以原始報告為準；推測結果不會出現在輸出，按「確認分期並帶入 Dx」在分期視窗確認後才會填入（Dx 已是攝護腺時，Exam 抓到的 iPSA／GS 會自動補上）。' })) : null;
    host.replaceChildren(row, ...(detail ? [detail] : []));
  }

  /** RT plan：只有一種 regimen 直接顯示；多種時列成單選，帶入選到的那一種 */
  function planChoice(c) {
    const list = RtCodes.regimens(c.plan);
    if (pickedRegimen >= list.length) pickedRegimen = 0;
    if (list.length < 2) return el('p', {}, el('b', { text: 'RT plan　' }), list[0] || '');
    return el('div', { class: 'regimens', role: 'radiogroup', 'aria-label': 'RT plan' },
      el('b', { text: 'RT plan（' + list.length + ' 種，選一種帶入）' }),
      ...list.map((r, i) => el('label', { class: 'regimen' + (i === pickedRegimen ? ' active' : '') },
        el('input', { type: 'radio', name: 'regimen', value: String(i), checked: i === pickedRegimen, onchange: () => { pickedRegimen = i; renderCodes(); } }),
        el('span', { text: r }))));
  }

  /** 選到的 regimen 有「+ boost …」時，在帶入按鈕旁勾選要不要 boost（放在固定的按鈕列，不會被捲走） */
  function boostOption(c) {
    const sel = RtCodes.splitBoost(RtCodes.regimens(c.plan)[pickedRegimen]);
    if (!sel) return [];
    return [el('label', { class: 'boost-opt', title: 'boost 依年齡、grade、margin 決定，不是每位都需要' },
      el('input', { type: 'checkbox', 'data-boost': '', checked: withBoost, onchange: (e) => { withBoost = e.target.checked; renderCodes(); } }),
      '加 boost（' + sel.boost.replace(/^boost\s*/i, '') + '）')];
  }

  /** 要帶入的 regimen：多種時是選到的那一種；有 boost 而沒勾時去掉 boost */
  function chosenRegimen(c) {
    const list = RtCodes.regimens(c.plan);
    const r = list[pickedRegimen] || '';
    const sp = RtCodes.splitBoost(r);
    return sp && !withBoost ? sp.base : r;
  }

  function applyCode(c, withPlan, regimen, withIndication = true) {
    if (withPlan) {
      const plan = regimen || RtCodes.regimens(c.plan).join('\n');
      const old = (inputs.plan || '').trim();
      if (old && old !== plan && !confirm('Plan 已有內容，要以代碼表的內容取代嗎？')) return;
      inputs.plan = plan;
      manual.plan = true;
      $('textarea[data-id=plan]').value = plan;
      scheduleLLM('plan');
      // Indication 改用代碼的內容；沒帶入代碼時依 Intent 自動產生「curative／palliative RT」
      if (withIndication && c.indication && config.template.sections.some((s) => s.id === 'indication')) {
        inputs.indication = c.indication;
        manual.indication = true;
      } else if (!withIndication) manual.indication = false; // 恢復依 Intent 自動產生
    }
    person.icd9 = c.icd9;
    person.icd10 = c.icd10;
    // Intent 還沒勾：依代碼自動勾（緩和代碼＝緩和；根治、術後、術前代碼＝根治；未標示的不動）
    const guess = c.timing === 'p' ? 'p' : ['d', 'a', 'n'].includes(c.timing) ? 'c' : '';
    if (guess && !String(autoInputs.intent || '').trim()) {
      autoInputs.intent = guess;
      for (const b of document.querySelectorAll('[data-choice=intent]')) b.checked = b.value === guess;
    }
    processAll();
    toast(withPlan ? (withIndication ? '已帶入 Plan、Indication 與 ICD' : '已帶入 Plan 與 ICD') + '，請依病人情況修改' : '已帶入 ICD');
  }

  // ------------------------------------------------------------------
  // Excel 名單（只在記憶體；按匯出才寫檔）
  // ------------------------------------------------------------------
  const ROSTER_FIELDS = [
    ['mrn', '病歷號碼'], ['name', '姓名'], ['date', '日期'], ['vs', 'VS'], ['icd9', 'ICD9'], ['icd10', 'ICD10'],
    ['prm', 'PRM', 'Primary／Recurrent／Metastatic：P、R、M。依 Dx 自動判斷（M1 或遠端轉移＝M、recurrence＝R、其他＝P），可修改'], ['intent', 'Intent', 'C＝根治；P＝緩和，可依國內定義加風險：Pl 低、Pm 中、Ph 高。由 Plan 旁的根治／緩和帶入 C 或 P，可修改'], ['by', '整理', '整理者代號'],
  ];
  // 可直接點選的常用值（仍可自行輸入）；VS 為這次用過的名字，只在記憶體
  const ROSTER_OPTIONS = { prm: ['P', 'R', 'M'], intent: ['C', 'P', 'Pl', 'Pm', 'Ph'] };
  const vsUsed = new Set();


  const found = () => Roster.identities(Object.values(inputs));
  /** 使用者填的優先，否則用自動帶入的值 */
  function rosterValue(k) {
    if (person[k] !== undefined) return person[k];
    const ids = found();
    if (k === 'mrn' || k === 'name') return ids.length === 1 ? ids[0][k] : '';
    if (k === 'date') return visitDate;
    if (k === 'by') return config.settings.roster.by;
    if (k === 'intent') return { c: 'C', p: 'P' }[(autoInputs.intent || '').trim().toLowerCase()] || '';
    if (k === 'prm') return Roster.guessPrm(inputs.dx);
    return '';
  }

  function buildRoster() {
    const lists = Object.entries(ROSTER_OPTIONS).map(([k, opts]) => el('datalist', { id: 'opt-' + k }, ...opts.map((v) => el('option', { value: v }))));
    lists.push(el('datalist', { id: 'opt-vs' }));
    $('#rosterFields').replaceChildren(...lists, ...ROSTER_FIELDS.map(([k, label, title]) => el('label', { title }, el('span', { text: label }),
      el('input', { type: k === 'date' ? 'date' : 'text', 'data-roster': k, list: ROSTER_OPTIONS[k] || k === 'vs' ? 'opt-' + k : null, autocomplete: 'off', spellcheck: 'false', oninput: (e) => {
        const v = e.target.value;
        if (k === 'date') visitDate = v;
        else if (k === 'by') config.settings.roster.by = v;
        else if (v === '' && ['mrn', 'name', 'intent'].includes(k)) delete person[k]; // 清空＝恢復自動帶入
        else person[k] = v;
        processAll();
      }, onchange: () => { if (k === 'by') persistConfig(); } }))));
    // 有選單的欄位（PRM、Intent、VS）：已有值時選單只列出相符的項目，等於無法改選。
    // 點進欄位時先暫時清空讓選單列出全部，沒選也沒打字就離開時放回原值
    for (const i of $('#rosterFields').querySelectorAll('input[list]')) {
      i.addEventListener('focus', () => {
        i.dataset.prev = i.value; i.dataset.typed = '';
        if (!i.value) return;
        i.placeholder = i.value; i.value = '';
      });
      i.addEventListener('input', () => { i.dataset.typed = '1'; });
      i.addEventListener('blur', () => {
        i.placeholder = '';
        if (!i.dataset.typed && !i.value) i.value = i.dataset.prev || '';
      });
    }
    $('#btnRosterAdd').addEventListener('click', () => addToRoster());
    $('#btnRosterNext').addEventListener('click', () => {
      if (!addToRoster()) return;
      clearPatient();
      const next = roster.find(pending); // 匯入的名單：接著帶入下一位還沒整理的
      if (next) loadEntry(next, true);
    });
    $('#btnRosterImport').addEventListener('click', importRoster);
    $('#btnXlsxImported').addEventListener('click', saveImported);
    $('#btnXlsxNew').addEventListener('click', () => exportRoster(false));
    $('#btnXlsxAppend').addEventListener('click', () => exportRoster(true));
    // 名單還沒匯出、或正在整理的病歷還沒加入名單：關閉／重新整理前先問（只提醒，不寫入硬碟）
    window.addEventListener('beforeunload', (e) => { if (rosterDirty || (inputsUnsaved && hasWork())) { e.preventDefault(); e.returnValue = ''; } });
  }

  function identityProblem() {
    const ids = found();
    if (ids.length > 1) return '貼上的報告屬於不同病人：' + ids.map((x) => who(x.name) + '（' + x.mrn + '）').join('、');
    if (ids.length && (rosterValue('mrn').trim() !== ids[0].mrn || rosterValue('name').trim() !== ids[0].name)) return '病歷號或姓名和報告表頭不同：' + who(ids[0].name) + '（' + ids[0].mrn + '）';
    return '';
  }

  function refreshRoster() {
    for (const [k] of ROSTER_FIELDS) {
      const i = $('[data-roster=' + k + ']');
      if (i && i !== document.activeElement) i.value = rosterValue(k);
    }
    const p = identityProblem() || RtCodes.icdWarning(inputs.dx, rosterValue('icd10'), config.codes);
    setStatus($('#rosterHint'), p ? '⚠ ' + p : imported ? $('#rosterHint').dataset.imported || '' : '', p ? 'err' : '');
  }

  function rosterRow() {
    const g = (id) => ((results[id] && results[id].output) || '').trim();
    const row = Object.fromEntries(ROSTER_FIELDS.map(([k]) => [k, String(rosterValue(k) || '').trim()]));
    // 性別：勾選的男／女寫成中文，「其它」填的字原樣寫入
    const sex = String(autoInputs.sex || '').trim();
    return { ...row, age: (autoInputs.age || '').trim(), sex: { m: '男', f: '女' }[sex.toLowerCase()] || sex, summary: buildOutput(), dx: g('dx') && 'Dx:\n' + g('dx'), plan: g('plan') };
  }

  function addToRoster() {
    const row = rosterRow();
    const names = { mrn: '病歷號碼', name: '姓名', date: '日期', vs: 'VS', icd10: 'ICD10', age: '年齡', prm: 'PRM', dx: 'Dx', plan: 'Plan', intent: 'Intent', by: '整理' };
    const blank = Object.keys(names).filter((k) => !row[k]).map((k) => names[k]);
    const warn = [
      identityProblem(), RtCodes.icdWarning(inputs.dx, row.icd10, config.codes),
      blank.length ? '空白欄位：' + blank.join('、') : '', reviewCount() ? '還有 ' + reviewCount() + ' 行黃色的可能陽性發現沒確認' : '',
      config.settings.llm.enabled && (llmPending || typedKeys().some((k) => llmErrors[k])) ? 'LLM 還沒檢查完' : '',
    ].filter(Boolean);
    if (warn.length && !confirm('請確認：\n\n• ' + warn.join('\n• ') + '\n\n仍要加入名單嗎？')) return false;
    const snap = clone({ inputs, autoInputs, boxCount, manual, clipPicks, clipOff, llmTerms, sessionTerms, person: { ...person, mrn: row.mrn, name: row.name, icd9: row.icd9, icd10: row.icd10, intent: row.intent }, visitDate });
    const at = row.mrn ? roster.findIndex((x) => x.row.mrn === row.mrn) : -1;
    if (at >= 0) roster[at] = { ...roster[at], row, snap, dirty: true }; // 匯入的病人保留原本在 Excel 的列號
    else roster.push({ key: newKey(), row, snap, dirty: true });
    rosterDirty = true;
    inputsUnsaved = false;
    rememberVs([row.vs]);
    renderRoster();
    toast((at >= 0 ? '已更新名單中的 ' : '已加入名單：') + who(row.name, row.mrn, '未命名'));
    return true;
  }

  const hasWork = () => allKeys().some((k) => (inputs[k] || '').trim() && inputs[k] !== filledDefaults[k]);

  function loadFromRoster(x) {
    if (hasWork() && !confirm('載入「' + who(x.row.name, x.row.mrn) + '」會取代目前欄位的內容，繼續嗎？')) return;
    const s = clone(x.snap);
    for (const k in llmSeq) llmSeq[k]++;
    ({ inputs, autoInputs, boxCount, manual, clipPicks, clipOff, llmTerms, sessionTerms, person, visitDate } = s);
    otherOpen = {};
    results = {}; clipped = {}; pickedCode = ''; pickedRegimen = 0; withBoost = true;
    renderSessionTerms();
    buildSections();
    toast('已載入，修改後請再按一次「加入名單」更新');
  }

  // ------------------------------------------------------------------
  // 展示名單 ⇄ 整理頁：把名單的一位帶回整理頁修改，改完更新回展示名單（只改記憶體，另存 Excel 才寫檔）
  // ------------------------------------------------------------------
  function editFromPresent(p, done, cancel, opts) {
    if (hasWork() && inputsUnsaved && !confirm('整理頁目前有還沒加入名單的內容，帶入「' + who(p.name, p.mrn) + '」會取代它們。要繼續嗎？')) return false;
    if (linked) endLink();
    clearPatient();
    fillFromRow(p);
    linked = { name: who(p.name, p.mrn, '這位病人'), done, cancel, stay: !!(opts && opts.stay), onEnd: opts && opts.onEnd };
    renderLink();
    return true;
  }

  /** 名單的一列（Excel 讀出來的欄位）放回整理頁各欄；已整理過的 Summary 切段放回，未整理的只帶名單欄位 */
  function fillFromRow(p) {
    const s = Present.parseSummary(p.summary);
    const strip = (t, h) => String(t || '').replace(new RegExp('^\\s*' + h + '\\s*[:：]?[ \\t]*\\n?', 'i'), '').trim();
    const put = (k, v) => { v = String(v || '').trim(); if (v) { inputs[k] = v; manual[k] = true; } };
    if (s.ok) {
      put('presentation', s.presentation);
      put('pe', s.pe);
      // 帶入過代碼的 Indication 才固定；「curative RT」這類自動文句讓它繼續依 Intent 產生
      if (s.indication && !/^(curative|palliative) RT\.?$/i.test(s.indication.trim())) put('indication', s.indication);
      // Exam 已是裁切好的文字：一份一格、不再裁切
      const items = Present.examItems(s.exam);
      items.forEach((t, i) => { inputs['exam#' + (i + 1)] = t; clipOff['exam#' + (i + 1)] = true; });
      boxCount.exam = items.length;
    } else if (String(p.summary || '').trim()) put('presentation', p.summary); // 找不到段落標題：整段放在 Initial presentation，請使用者自行整理
    put('dx', strip(p.dx, 'Dx') || s.dx);
    put('plan', strip(p.plan, 'Plan') || s.plan);
    const sex = String(p.sex || '').trim();
    const extras = Present.historyExtras(s.brief);
    const ex = (label) => ((new RegExp('^' + label + ': (.*)$', 'm').exec(extras) || [])[1] || '');
    autoInputs = {
      age: String(p.age || '').trim(),
      sex: { 男: 'm', 女: 'f', m: 'm', f: 'f', male: 'm', female: 'f' }[sex.toLowerCase()] || sex,
      comorbid: ex('Comorbid'), pmh: ex('History'),
      intent: /^p/i.test(p.intent || '') ? 'p' : /^c/i.test(p.intent || '') ? 'c' : '',
    };
    for (const k of ['mrn', 'name', 'vs', 'icd9', 'icd10', 'prm', 'intent', 'by']) if (String(p[k] || '').trim()) person[k] = String(p[k]).trim();
    visitDate = p.date || '';
    inputsUnsaved = false;
    buildSections();
  }

  function renderLink() {
    const bar = $('#linkBar');
    bar.hidden = !linked;
    for (const b of [$('#btnRosterAdd'), $('#btnRosterNext')]) b.disabled = !!linked;
    if (!linked) return;
    bar.replaceChildren(
      el('span', { text: linked.stay
        ? '正在修改展示中 Excel 的「' + linked.name + '」。改完按「更新到展示名單」（整份 Summary 依範本重新產生），再點下方「展示中的 Excel」換下一位；最後在展示名單按「另存 Excel…」才寫檔。'
        : '正在修改展示名單中的「' + linked.name + '」。改完按「更新回展示名單」，整份 Summary 會依範本重新產生；' + (linked.toRoster ? '這位在整理中名單，最後在整理頁「匯出」才寫檔。' : '最後在展示名單按「另存 Excel…」才寫檔。') }),
      el('button', { type: 'button', class: 'btn', text: linked.stay ? '取消修改' : '取消，回展示名單', onclick: () => { const c = linked.cancel; endLink(); clearPatient(); c(); } }),
      el('button', { type: 'button', class: 'btn btn-primary', text: linked.stay ? '更新到展示名單' : '更新回展示名單', onclick: updateLinked }));
  }

  function endLink() {
    const f = linked && linked.onEnd;
    linked = null;
    if (f) f();
    renderLink();
  }

  function updateLinked() {
    if (!linked) return false;
    const warn = [identityProblem(), reviewCount() ? '還有 ' + reviewCount() + ' 行黃色的可能陽性發現沒確認' : ''].filter(Boolean);
    if (warn.length && !confirm('請確認：\n\n• ' + warn.join('\n• ') + '\n\n仍要更新嗎？')) return false;
    const row = rosterRow();
    const snap = clone({ inputs, autoInputs, boxCount, manual, clipPicks, clipOff, llmTerms, sessionTerms, person: { ...person, mrn: row.mrn, name: row.name, icd9: row.icd9, icd10: row.icd10, intent: row.intent }, visitDate });
    const done = linked.done;
    endLink();
    clearPatient();
    done(row, snap);
    return true;
  }

  // ------------------------------------------------------------------
  // 先匯入名單再一位一位整理：名單只在記憶體；存回時另存新檔，原檔不動
  // ------------------------------------------------------------------
  let imported = null; // { name, bytes } 匯入的名單檔
  /** 匯入的病人還沒整理：Excel 裡沒有 Summary，這次也還沒加入過 */
  const pending = (x) => x.src && !x.snap && !String(x.orig.summary || '').trim();

  async function importRoster() {
    if (roster.length && rosterDirty && !confirm('目前名單有 ' + roster.length + ' 位還沒匯出，匯入新名單會取代它們。要繼續嗎？')) return;
    const file = await pickFile('.xlsx');
    if (!file) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const r = await Xlsx.readPatients(bytes, Xlsx.streamCodec);
      if (!r.patients.length) return alert('這份名單沒有病人資料');
      imported = { name: file.name, bytes };
      roster = r.patients.map((p) => ({ key: newKey(), row: rowOf(p), snap: null, src: p.row, orig: p, dirty: false }));
      rememberVs(r.patients.map((p) => p.vs));
      rosterDirty = false;
      renderRoster();
      const left = roster.filter(pending).length;
      toast('已匯入 ' + roster.length + ' 位' + (left ? '，' + left + ' 位還沒整理' : ''));
      const next = roster.find(pending);
      if (next && !(hasWork() && inputsUnsaved)) loadEntry(next, true);
    } catch (e) {
      alert('匯入失敗：' + e.message);
    }
  }

  /** VS 選單：這次用過的名字（只在記憶體，關閉就清除） */
  function rememberVs(names) {
    for (const n of names) if (String(n || '').trim()) vsUsed.add(String(n).trim());
    const dl = $('#opt-vs');
    if (dl) dl.replaceChildren(...[...vsUsed].sort().map((v) => el('option', { value: v })));
  }

  /** Excel 的一列 → 名單項目的欄位（與 rosterRow 相同的鍵） */
  const rowOf = (p) => Object.fromEntries(Object.keys(Xlsx.HEADERS).map((k) => [k, String(p[k] == null ? '' : p[k])]));

  /** 點名單上的人：這次整理過的載回快照；匯入但還沒動過的從 Excel 內容帶入 */
  function loadEntry(x, quiet) {
    if (linked && x.snap) endLink();
    if (x.snap) return loadFromRoster(x);
    if (!x.orig) x.orig = { ...x.row };
    if (!quiet && hasWork() && inputsUnsaved && !confirm('載入「' + who(x.row.name, x.row.mrn) + '」會取代目前欄位的內容，繼續嗎？')) return;
    if (linked) endLink();
    clearPatient();
    fillFromRow(x.orig);
    toast((pending(x) ? '開始整理：' : '已帶入：') + who(x.row.name, x.row.mrn) + '（整理完按「加入名單」）');
  }

  /** 存回匯入的名單：原本的列就地更新、新加的病人接在後面；另存新檔 */
  async function saveImported() {
    if (!imported) return;
    try {
      const codec = Xlsx.streamCodec;
      const changed = roster.filter((x) => x.src && x.snap);
      const added = roster.filter((x) => !x.src);
      let bytes = imported.bytes;
      if (changed.length) bytes = (await Xlsx.updatePatients(bytes, changed.map((x) => ({ row: x.src, values: x.row })), codec)).buffer;
      if (added.length) bytes = (await Xlsx.addPatients(bytes, added.map((x) => x.row), codec, false)).buffer;
      const name = imported.name.replace(/\.xlsx$/i, '') + '_整理.xlsx';
      let r;
      if (platform.name === 'desktop') r = await api.saveXlsx(name, bytes);
      else { download(name, new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); r = { saved: true, path: name + '（已下載）' }; }
      if (!r || !r.saved) return;
      // 存好的檔成為新的底稿（新加的病人有了列號，之後可以繼續改）
      const snaps = new Map(roster.filter((x) => x.snap && x.row.mrn).map((x) => [x.row.mrn, x.snap]));
      const back = await Xlsx.readPatients(bytes, codec);
      imported = { name: imported.name, bytes };
      roster = back.patients.map((p) => ({ key: newKey(), row: rowOf(p), snap: snaps.get(String(p.mrn).trim()) || null, src: p.row, orig: p, dirty: false }));
      rosterDirty = false;
      renderRoster();
      toast('已另存：' + r.path + '（更新 ' + changed.length + ' 位、新增 ' + added.length + ' 位）');
    } catch (e) {
      alert('存檔失敗：' + e.message);
    }
  }

  function renderRoster() {
    $('#rosterList').replaceChildren(...roster.map((x, i) => el('span', { class: 'chip' },
      el('button', { type: 'button', class: 'chip-name' + (pending(x) ? ' todo' : ''), title: pending(x) ? '還沒整理，點一下帶入' : '點一下載回來修改',
        text: (imported ? (pending(x) ? '○ ' : '✓ ') : '') + (i + 1) + '. ' + who(x.row.name, x.row.mrn, '未命名') + (/^p/i.test(x.row.intent) ? '（緩和）' : ''), onclick: () => loadEntry(x) }),
      el('button', { type: 'button', title: '從名單移除', 'aria-label': '移除 ' + who(x.row.name, x.row.mrn), text: '×', onclick: () => {
        if (!confirm('從名單移除「' + who(x.row.name, x.row.mrn) + '」？')) return;
        roster.splice(i, 1);
        rosterDirty = rosterDirty && roster.length > 0;
        renderRoster();
      } }))));
    $('#rosterExport').hidden = !roster.length;
    for (const f of rosterListeners) f();
    reportUnsaved();
    $('#btnXlsxNew').textContent = '匯出新 Excel（' + roster.length + ' 位）';
    $('#btnXlsxImported').hidden = !imported;
    if (imported) {
      const left = roster.filter(pending).length;
      $('#btnXlsxImported').textContent = '存回匯入的名單…（另存）';
      $('#rosterHint').dataset.imported = '匯入 ' + roster.length + ' 位，' + (left ? '還有 ' + left + ' 位沒整理' : '都整理過了');
    }
    refreshRoster();
  }

  async function exportRoster(append) {
    try {
      const rows = roster.map((x) => x.row);
      const r = await platform.exportExcel({ rows, append, defaultName: Roster.fileName(rows) });
      if (!r.saved) return;
      rosterDirty = false;
      for (const x of roster) x.dirty = false;
      renderRoster();
      toast('已匯出 ' + rows.length + ' 位：' + r.path + (r.grouped ? '' : '（此檔無法分區，已接在最後）'));
      if (confirm('已匯出 ' + rows.length + ' 位。要清空名單嗎？\n（不清空的話，下次匯出會再包含這些病人）')) { roster = []; imported = null; renderRoster(); }
    } catch (e) {
      alert('匯出失敗：' + e.message);
    }
  }

  function clearPatient() {
    if (linked) endLink();
    inputsUnsaved = false;
    inputs = {}; autoInputs = {}; boxCount = {}; manual = {}; results = {}; clipped = {}; clipPicks = {}; clipOff = {}; llmTerms = {}; sessionTerms = [];
    person = {}; pickedCode = ''; pickedRegimen = 0; withBoost = true; visitDate = '';
    labsDone = new Set();
    otherOpen = {};
    for (const k in llmSeq) llmSeq[k]++;
    renderSessionTerms();
    buildSections();
    inputTab = '';
    EduView.reset();
    if (window.FollowupView) FollowupView.reset();
    buildInputTabs();
    $('.inputs').scrollTop = 0;
  }

  // ------------------------------------------------------------------
  // 選用：本機 LLM
  // ------------------------------------------------------------------
  function keyTitle(key) {
    const [id, n] = key.split('#');
    const sec = config.template.sections.find((s) => s.id === id);
    return (sec ? sec.title : id) + (n ? ' ' + n : '');
  }

  function updateLlmStatus(text, kind) {
    const s = config.settings.llm;
    if (!s.enabled) return setStatus($('#llmStatus'), '', '');
    const failed = typedKeys().filter((k) => llmErrors[k]);
    if (failed.length) return setStatus($('#llmStatus'), 'LLM 未完成檢查（' + failed.map(keyTitle).join('、') + '）：' + llmErrors[failed[0]], 'err');
    if (text && !llmPending) return setStatus($('#llmStatus'), text, kind);
    setStatus($('#llmStatus'), llmPending ? 'LLM 分析中…' : 'LLM 待命（' + s.model + '）', llmPending ? 'busy' : '');
  }

  function scheduleLLM(id) {
    clearTimeout(llmTimers[id]);
    llmSeq[id] = (llmSeq[id] || 0) + 1; // 內容已變，作廢進行中的分析
    delete llmErrors[id];
    updateLlmStatus();
    if (!config.settings.llm.enabled) return;
    if (!(inputs[id] || '').trim() || inputs[id] === filledDefaults[id]) { llmTerms[id] = []; return; }
    llmTimers[id] = setTimeout(() => runLLM(id), 1500);
  }

  // 一次只分析一欄：同時送出會在 Ollama 排隊而逾時
  let llmQueue = Promise.resolve();
  function runLLM(id) {
    const token = llmSeq[id];
    llmPending++;
    updateLlmStatus();
    llmQueue = llmQueue.then(() => analyze(id, token)).catch((e) => { llmErrors[id] = String(e.message || e); updateLlmStatus(); });
  }

  async function analyze(id, token) {
    if (token !== llmSeq[id] || !config.settings.llm.enabled) { llmPending--; return updateLlmStatus(); }
    const s = config.settings.llm;
    const raw = inputs[id] || '';
    // 交給 LLM 的是「已用規則遮蔽、以標籤顯示」的文字，只需找剩下的
    // 裁切過的報告只檢查會輸出的行；之後加回的行會重新檢查
    const tagged = boxItems(id, Deid.deidentify(raw, deidOptions(sharedTerms(), 'tag'))).map((x) => (typeof x === 'string' ? x : x.text)).join('\n');
    let res;
    try {
      res = await platform.llmDetect({ url: s.url, model: s.model, text: tagged });
    } catch (e) {
      res = { ok: false, error: String(e.message || e) };
    }
    llmPending--;
    if (token !== llmSeq[id] || !config.settings.llm.enabled) return updateLlmStatus();
    if (!res.ok) { llmErrors[id] = res.error; return updateLlmStatus(); }
    const prev = llmTerms[id] || [];
    const merged = new Map(prev.map((t) => [t.text, t]));
    for (const it of res.items) merged.set(it.text, { text: it.text, label: it.type || 'LLM偵測' });
    llmTerms[id] = [...merged.values()].filter((t) => raw.includes(t.text));
    processAll();
    const total = new Set(Object.values(llmTerms).flat().map((t) => t.text)).size; // 所有欄位合計
    updateLlmStatus(total ? 'LLM 另找到並遮蔽 ' + total + ' 項' : 'LLM 未發現遺漏', total ? 'busy' : 'ok');
  }

  // ------------------------------------------------------------------
  // 本次額外遮蔽
  // ------------------------------------------------------------------
  function renderSessionTerms() {
    const host = $('#sessionTerms');
    host.replaceChildren(...sessionTerms.map((t, i) =>
      el('span', { class: 'chip' }, t.text,
        el('button', { type: 'button', title: '移除', 'aria-label': '移除 ' + t.text, text: '×',
          onclick: () => { sessionTerms.splice(i, 1); renderSessionTerms(); processAll(); } }))));
    $('#sessionBar').hidden = sessionTerms.length === 0;
  }

  function getSelectedText() {
    const ae = document.activeElement;
    if (ae && ae.tagName === 'TEXTAREA' && ae.selectionEnd > ae.selectionStart) {
      return ae.value.slice(ae.selectionStart, ae.selectionEnd);
    }
    return String(window.getSelection() || '');
  }

  function maskSelection() {
    const s = getSelectedText().trim();
    if (s.length < 2) return toast('請先在原始或結果欄選取至少 2 個字');
    if (/^[○*＊]+$/.test(s) || /^\[[^\]]*\]$/.test(s)) return toast('這段已經遮蔽了');
    if (!sessionTerms.some((t) => t.text === s)) sessionTerms.push({ text: s, label: '手動' });
    renderSessionTerms();
    processAll();
    toast('已遮蔽「' + s + '」（本次有效）');
  }

  function setLlm(on) {
    config.settings.llm.enabled = on;
    $('#llmToggle').checked = on;
    if (!on) llmTerms = {};
    persistConfig();
    processAll();
    typedKeys().forEach(scheduleLLM); // 已貼上的內容也要檢查
  }

  /** 先確認 Ollama、模型、雲端設定都就緒才真正啟用 */
  async function enableLlm() {
    const { url, model } = config.settings.llm;
    $('#llmToggle').checked = false;
    if (!api || (await LlmSetup.ensure({ url, model, api }))) setLlm(true);
  }

  // ------------------------------------------------------------------
  // 工具列
  // ------------------------------------------------------------------
  function bindToolbar() {
    const mode = $('#mode');
    mode.value = config.settings.mode;
    mode.addEventListener('change', () => {
      config.settings.mode = mode.value;
      persistConfig();
      processAll();
    });

    const llm = $('#llmToggle');
    llm.checked = !!config.settings.llm.enabled;
    llm.addEventListener('change', () => {
      if (llm.checked) enableLlm();
      else setLlm(false);
    });
    updateLlmStatus();

    const btnMask = $('#btnMaskSel');
    btnMask.addEventListener('mousedown', (e) => e.preventDefault()); // 保留選取
    btnMask.addEventListener('click', maskSelection);

    $('#btnClear').addEventListener('click', () => {
      if (!confirm('清除所有貼上的內容與本次額外遮蔽？（範本預設內容會還原；Excel 名單保留）')) return;
      clearPatient();
      toast('已清除');
    });

    $('#btnCopy').addEventListener('click', async () => {
      const out = buildOutput();
      if (!out) return toast('沒有可複製的內容');
      await platform.copyText(out);
      toast('已複製到剪貼簿' + (reviewCount() ? '（還有 ' + reviewCount() + ' 行黃色待確認，未包含）' : ''));
    });

    $('#btnDownload').addEventListener('click', async () => {
      const out = buildOutput();
      if (!out) return toast('沒有可下載的內容');
      const r = await platform.saveText('病歷整理_' + nowStamp(true) + '.txt', out);
      if (r && r.saved) toast('已儲存' + (r.path ? '：' + r.path : ''));
    });

    $('#btnSettings').addEventListener('click', openSettings);
  }

  // ------------------------------------------------------------------
  // 設定視窗
  // ------------------------------------------------------------------
  let draft = null;
  let currentTab = 'template';

  function openSettings() {
    draft = clone(config);
    draft._keywordsText = draft.keywords.map((k) => (k.label && k.label !== '關鍵字' ? k.text + ' | ' + k.label : k.text)).join('\n');
    setStatus($('#settingsMsg'), '');
    showTab(currentTab);
    $('#settingsDialog').showModal();
  }

  function showTab(name) {
    currentTab = name;
    for (const b of document.querySelectorAll('#tabs .tab')) b.classList.toggle('active', b.dataset.tab === name);
    const body = $('#settingsBody');
    body.replaceChildren(TABS[name]());
    body.scrollTop = 0;
  }

  function pickJsonFile() {
    return new Promise((resolve) => {
      const fp = $('#filePicker');
      fp.value = '';
      fp.onchange = async () => {
        const f = fp.files && fp.files[0];
        if (!f) return resolve(null);
        try { resolve(JSON.parse(await f.text())); }
        catch (e) { toast('JSON 解析失敗：' + e.message); resolve(null); }
      };
      fp.click();
    });
  }

  const TABS = {
    template() {
      const t = draft.template;
      const wrap = el('div');
      const tbody = el('tbody');
      const redraw = () => showTab('template');

      t.sections.forEach((s, i) => {
        tbody.append(el('tr', {},
          el('td', { class: 'narrow', text: String(i + 1) }),
          el('td', {}, el('input', { type: 'text', value: s.title, oninput: (e) => { s.title = e.target.value; } })),
          el('td', { class: 'w-default' }, el('textarea', { rows: '2', spellcheck: 'false', value: s.default || '', placeholder: '（選填）每份都要有的內容', oninput: (e) => { s.default = e.target.value; } })),
          el('td', {}, el('input', { type: 'text', class: 'mono', value: toEsc(s.format), placeholder: '沿用共用格式', oninput: (e) => { s.format = fromEsc(e.target.value); } })),
          el('td', { class: 'w-flags' }, el('input', { type: 'text', class: 'mono', value: s.itemPrefix || '', title: '例如 *：每筆報告併成一段並加上此符號', oninput: (e) => { s.itemPrefix = e.target.value.trim(); } })),
          el('td', { class: 'w-group' }, el('input', { type: 'number', min: '0', max: '20', value: String(s.multi || 0), title: '預設幾格，每格一項，可按 + 增加；0 = 單一輸入框', oninput: (e) => { s.multi = Number(e.target.value) || 0; } })),
          el('td', { class: 'w-group' }, el('input', { type: 'number', min: '0', max: '40', value: String(s.rows || 0), title: '輸入框固定幾行高；0 = 預設高度', oninput: (e) => { s.rows = Number(e.target.value) || 0; } })),
          el('td', { class: 'narrow' }, el('input', { type: 'checkbox', checked: !!s.top, title: '輸入框排到最上面（不影響輸出順序）', onchange: (e) => { s.top = e.target.checked; } })),
          el('td', {}, el('input', { type: 'text', class: 'mono', value: s.auto || '', title: '例如 A {age} year-old case of {dx}；{ } 內可用其他欄位的 id，其餘名稱會變成小輸入框', oninput: (e) => { s.auto = e.target.value; } })),
          el('td', {}, el('input', { type: 'text', value: s.placeholder || '', placeholder: '（選填）輸入框提示文字', oninput: (e) => { s.placeholder = e.target.value; } })),
          el('td', { class: 'narrow mono', text: s.id, title: '欄位代號（範本檔內的 id）' }),
          el('td', { class: 'narrow' },
            el('button', { type: 'button', class: 'btn btn-sm', text: '↑', disabled: i === 0, onclick: () => { t.sections.splice(i - 1, 0, t.sections.splice(i, 1)[0]); redraw(); } }),
            ' ',
            el('button', { type: 'button', class: 'btn btn-sm', text: '↓', disabled: i === t.sections.length - 1, onclick: () => { t.sections.splice(i + 1, 0, t.sections.splice(i, 1)[0]); redraw(); } }),
            ' ',
            el('button', { type: 'button', class: 'btn btn-sm btn-danger', text: '刪除', onclick: () => { t.sections.splice(i, 1); redraw(); } }))));
      });

      wrap.append(
        el('h3', { text: '範本名稱與欄位' }),
        el('p', { class: 'note', text: '每個欄位會成為一個輸入框；輸出依此順序排列。「預設內容」會預先填入輸入框；請只放通用文字，不要放病人資料（會存進設定檔）。「條列」填入符號（如 *）後，每筆報告會併成一段並加上該符號。' }),
        el('div', { class: 'grid-form' },
          el('label', { text: '範本名稱' }),
          el('input', { type: 'text', value: t.name, oninput: (e) => { t.name = e.target.value; } })),
        el('table', { class: 'edit' },
          el('thead', {}, el('tr', {}, el('th', { text: '#' }), el('th', { text: '欄位標題' }), el('th', { text: '預設內容' }), el('th', { text: '欄位格式' }), el('th', { text: '條列' }), el('th', { text: '格數', title: '預設幾格，每格一項，可按 + 增加；0 = 單一輸入框' }), el('th', { text: '行高', title: '輸入框固定幾行高；0 = 預設高度' }), el('th', { text: '置頂', title: '輸入框排到最上面（不影響輸出順序）' }), el('th', { text: '自動文句' }), el('th', { text: '提示文字' }), el('th', { text: 'id' }), el('th', { text: '' }))),
          tbody),
        el('div', { class: 'row-actions' },
          el('button', { type: 'button', class: 'btn', text: '＋ 新增欄位', onclick: () => { t.sections.push({ id: Defaults.makeId('s').replace('-', ''), title: '新欄位', placeholder: '' }); redraw(); } })),

        el('h3', { text: '輸出格式' }),
        el('p', { class: 'note', text: '可用變數：{title} 欄位標題、{content} 內容、{date} 今天日期、{template} 範本名稱。換行請輸入 \\n。' }),
        el('div', { class: 'grid-form' },
          el('label', { text: '共用欄位格式' }),
          el('input', { type: 'text', class: 'mono', value: toEsc(t.sectionFormat), oninput: (e) => { t.sectionFormat = fromEsc(e.target.value); } }),
          el('label', { text: '欄位之間的分隔' }),
          el('input', { type: 'text', class: 'mono', value: toEsc(t.separator), oninput: (e) => { t.separator = fromEsc(e.target.value); } }),
          el('label', { text: '開頭文字' }),
          el('input', { type: 'text', class: 'mono', value: toEsc(t.header), placeholder: '例如：病歷摘要（{date}）', oninput: (e) => { t.header = fromEsc(e.target.value); } }),
          el('label', { text: '開頭／結尾的間隔' }),
          el('input', { type: 'text', class: 'mono', value: toEsc(t.headerSeparator), oninput: (e) => { t.headerSeparator = fromEsc(e.target.value); } }),
          el('label', { text: '結尾文字' }),
          el('input', { type: 'text', class: 'mono', value: toEsc(t.footer), oninput: (e) => { t.footer = fromEsc(e.target.value); } }),
          el('label', { text: '空白欄位' }),
          el('div', {},
            el('label', {}, el('input', { type: 'checkbox', checked: t.skipEmpty, onchange: (e) => { t.skipEmpty = e.target.checked; } }), ' 不輸出空白欄位'),
            '　否則顯示：',
            el('input', { type: 'text', value: t.emptyText, oninput: (e) => { t.emptyText = e.target.value; } }))),

        el('h3', { text: '匯入／匯出範本' }),
        el('p', { class: 'note', text: '範本是一個 JSON 檔。拿到固定格式後，可直接匯入取代目前範本。' }),
        el('div', { class: 'row-actions' },
          el('button', { type: 'button', class: 'btn', text: '匯入範本 JSON', onclick: async () => {
            const j = await pickJsonFile();
            if (!j) return;
            try { draft.template = Defaults.normalizeTemplate(j.template || j); redraw(); setStatus($('#settingsMsg'), '已載入範本，按「儲存」套用', 'ok'); }
            catch (e) { setStatus($('#settingsMsg'), e.message, 'err'); }
          } }),
          el('button', { type: 'button', class: 'btn', text: '匯出目前範本', onclick: () => platform.saveText('範本_' + (t.name || 'template') + '.json', JSON.stringify(t, null, 2)) }),
          el('button', { type: 'button', class: 'btn', text: '還原 RT initial note 範本', onclick: () => { draft.template = Defaults.normalizeTemplate(Defaults.DEFAULT_TEMPLATE); redraw(); } })),
      );
      return wrap;
    },

    clip() {
      const c = draft.clip;
      const t = draft.template;
      const lines = (v) => v.split('\n').map((x) => x.trim()).filter(Boolean);
      const tester = el('textarea', { spellcheck: 'false', placeholder: '貼一份報告測試，右邊即時顯示裁切結果（測試內容不會儲存）' });
      const testOut = el('div', { class: 'preview' });
      const run = () => {
        const items = ReportClip.clip(tester.value, { ...c, enabled: true });
        testOut.textContent = items
          ? items.map((i) => '〔' + (i.name || '沒有符合的規則') + '〕\n' + ReportClip.itemText(i, (s, e) => tester.value.slice(s, e)) + i.lines.filter((l) => l.review).map((l) => '\n〔待確認〕' + l.text).join('')).join('\n\n')
          : tester.value && '（不裁切：太短，或沒有符合的規則）';
      };
      tester.addEventListener('input', run);
      const inp = (o, k) => el('input', { type: 'text', class: 'mono', value: o[k] || '', oninput: (e) => { o[k] = e.target.value; run(); } });
      const area = (value, rows, set) => el('textarea', { class: 'mono', rows: String(rows), spellcheck: 'false', value, oninput: (e) => { set(e.target.value); run(); } });
      const ruleCard = (r, i) => el('details', { class: 'clip-rule' },
        el('summary', {}, el('input', { type: 'checkbox', checked: r.enabled !== false, title: '啟用', onclick: (e) => e.stopPropagation(), onchange: (e) => { r.enabled = e.target.checked; run(); } }), ' ' + r.name),
        el('div', { class: 'grid-form' },
          el('label', { text: '名稱' }), inp(r, 'name'),
          el('label', { text: '報告符合（RegExp）' }), inp(r, 'match'),
          el('label', { text: '採用的日期' }),
          el('input', { type: 'text', value: (r.dates || []).join('、'), title: '依序尋找，用第一個找到的', oninput: (e) => { r.dates = e.target.value.split(/[、,，]/).map((x) => x.trim()).filter(Boolean); run(); } }),
          el('label', { text: '標題行' }), inp(r, 'title'),
          el('label', { text: '固定標題', title: '報告裡沒有檢查名稱可挑時（例如勾選式表單），放在日期後面的文字' }), inp(r, 'heading'),
          el('label', { text: '' }),
          el('label', {}, el('input', { type: 'checkbox', checked: !!r.titleInline, onchange: (e) => { r.titleInline = e.target.checked; run(); } }), ' 標題與日期同一行'),
          el('label', { text: '保留段落' }),
          area((r.sections || []).map((s) => s.from + ' ~~ ' + s.to).join('\n'), 2, (v) => {
            r.sections = lines(v).map((x) => { const [from, to] = x.split('~~'); return { from: from.trim(), to: (to || '').trim() }; });
          }),
          el('label', { text: '另外保留的行' }), area((r.keep || []).join('\n'), 2, (v) => { r.keep = lines(v); }),
          el('label', { text: '前面沒提到才保留' }), inp(r, 'keepIfMissing'),
          el('label', { text: '' }),
          el('label', { title: '找到「保留段落」（例如 IMPRESSION）時：其他行的陽性描述，結論已經講過的淡色略過，沒講過的標黃待確認' },
            el('input', { type: 'checkbox', checked: !!r.conclusionOnly, onchange: (e) => { r.conclusionOnly = e.target.checked; run(); } }), ' 只留結論（內文重複的略過）'),
          el('label', { text: '其餘的行' }),
          (() => {
            const sel = el('select', { onchange: (e) => { r.findings = e.target.value; run(); } },
              ...[['keep', '明確陽性自動保留，不確定的標黃'], ['flag', '除了明確陰性，都標黃'], ['strong', '只有重要字眼（侵犯、轉移…）才標黃'], ['', '直接裁掉，不檢查']]
                .map(([value, text]) => el('option', { value, text })));
            sel.value = r.findings || '';
            return sel;
          })()),
        el('div', { class: 'row-actions' },
          el('button', { type: 'button', class: 'btn btn-sm', text: '↑ 優先', disabled: i === 0, onclick: () => { c.rules.splice(i - 1, 0, c.rules.splice(i, 1)[0]); showTab('clip'); } }),
          el('button', { type: 'button', class: 'btn btn-sm btn-danger', text: '刪除', onclick: () => { c.rules.splice(i, 1); showTab('clip'); } })));
      return el('div', {},
        el('h3', { text: '檢查報告自動裁切' }),
        el('p', { class: 'note', text: '依報告種類挑出要放進 note 的行，只挑選、不改寫文字。找不到結論段時會保留全文；沒被選到、又不是明確陰性的行會標黃待確認。' }),
        el('label', {}, el('input', { type: 'checkbox', checked: c.enabled !== false, onchange: (e) => { c.enabled = e.target.checked; } }), ' 啟用自動裁切'),
        el('p', { class: 'note' }, '套用的欄位：', ...t.sections.filter((s) => s.multi).map((s) =>
          el('label', { class: 'clip-sec' }, el('input', { type: 'checkbox', checked: !!s.clip, onchange: (e) => { s.clip = e.target.checked; } }), ' ' + s.title,
            '　排序 ', el('select', { onchange: (e) => { s.sort = e.target.value; } },
              ...[['asc', '依日期由舊到新'], ['desc', '依日期由新到舊'], ['', '照貼上順序']].map(([v, t]) => el('option', { value: v, text: t, selected: (s.sort || '') === v })))))),
        el('h3', { text: '裁切規則（由上往下，用第一個符合的）' }),
        el('p', { class: 'note', text: '「保留段落」每行一段，格式為「開始 ~~ 結束」：從符合開始的行（含）留到符合結束的行（不含）；開始空白＝從頭，結束空白＝到最後。「標題行」「另外保留的行」有括號群組時只留括號內的文字。' }),
        ...c.rules.map(ruleCard),
        el('div', { class: 'row-actions' },
          el('button', { type: 'button', class: 'btn', text: '＋ 新增規則', onclick: () => {
            c.rules.unshift({ id: Defaults.makeId('c'), name: '新規則', enabled: true, match: '', dates: ['報告日期'], title: '', titleInline: false, keep: [], sections: [], keepIfMissing: '', findings: 'keep' });
            showTab('clip');
          } }),
          el('button', { type: 'button', class: 'btn', text: '還原預設裁切規則', onclick: () => { if (confirm('以預設值取代目前所有裁切規則？')) { draft.clip = clone(Defaults.DEFAULT_CLIP); showTab('clip'); } } })),
        el('h3', { text: '一律刪除的行（表頭、簽名；每行一條 RegExp）' }),
        area(c.noise.join('\n'), 6, (v) => { c.noise = lines(v); }),
        el('h3', { text: '陽性／陰性判斷用詞（RegExp，以 | 分隔）' }),
        el('div', { class: 'grid-form clip-words' }, ...[['strong', '重要陽性'], ['weak', '可能異常（標黃）'], ['negative', '否定'], ['normal', '正常'], ['uncertain', '不算否定（如無法排除）'], ['boiler', '非描述的行'], ['appendix', '附錄開始']]
          .flatMap(([k, label]) => [el('label', { text: label }), area(c.words[k], 2, (v) => { c.words[k] = v.replace(/\n/g, ''); })])),
        el('h3', { text: '裁切測試' }),
        el('div', { class: 'tester' }, tester, testOut));
    },

    codes() {
      const list = draft.codes;
      const inp = (o, k, ph) => el('input', { type: 'text', class: 'mono', value: o[k] || '', placeholder: ph || '', oninput: (e) => { o[k] = e.target.value.trim(); } });
      const area = (o, k) => el('textarea', { rows: '3', spellcheck: 'false', value: o[k] || '', oninput: (e) => { o[k] = e.target.value; } });
      const sites = el('textarea', { rows: '8', class: 'mono', spellcheck: 'false', value: draft.dxSites || '', oninput: (e) => { draft.dxSites = e.target.value; } });
      return el('div', {},
        el('h3', { text: 'Dx 部位選單' }),
        el('p', { class: 'note', text: '主畫面 Dx 旁的選單。每行「部位 | 癌別 | 帶入 Dx 的文字」，例如 GU | Prostate | prostate adenocarcinoma；同一部位的行會歸在一起。' }),
        sites,
        el('div', { class: 'row-actions' },
          el('button', { type: 'button', class: 'btn', text: '還原預設部位選單', onclick: () => { if (confirm('以預設值取代目前的部位選單？')) { draft.dxSites = Defaults.DEFAULT_DX_SITES; sites.value = draft.dxSites; } } })),
        el('h3', { text: '共病常用選項' }),
        el('p', { class: 'note', text: 'Initial presentation 旁「共病」的 ▾ 選單，每行一個。勾選的項目會以逗號接在共病欄裡。' }),
        el('textarea', { rows: '6', class: 'mono', spellcheck: 'false', value: draft.comorbidOptions || '', oninput: (e) => { draft.comorbidOptions = e.target.value; } }),
        el('div', { class: 'row-actions' },
          el('button', { type: 'button', class: 'btn', text: '還原預設共病選項', onclick: (e) => { if (confirm('以預設值取代目前的共病選項？')) { draft.comorbidOptions = Defaults.DEFAULT_COMORBID; e.target.closest('div').previousElementSibling.value = draft.comorbidOptions; } } })),
        el('h3', { text: 'TNM 分期表' }),
        el('p', { class: 'note', text: '主畫面 Dx 旁「分期 ▾」用的 T/N/M 提示與期別規則（JSON）。提示是精簡改寫，不是 AJCC 原文；有 AJCC Version 9 的部位（鼻咽、HPV 相關口咽、肺）用 V9，其餘用第 8 版。' }),
        el('p', { class: 'warn', text: '⚠ 內容待科內核對；分期系統改版時請更新。rules 由上往下比對，第一條符合的就是期別。' }),
        el('textarea', { rows: '8', class: 'mono', spellcheck: 'false', value: draft.staging || Staging.DEFAULT_JSON, oninput: (e) => { draft.staging = e.target.value; } }),
        el('div', { class: 'row-actions' },
          el('button', { type: 'button', class: 'btn', text: '還原預設分期表', onclick: (e) => { if (confirm('以預設值取代目前的分期表？')) { draft.staging = ''; e.target.closest('div').previousElementSibling.value = Staging.DEFAULT_JSON; } } })),
        el('h3', { text: 'OAR／Toxicity／MO 參考資料' }),
        el('p', { class: 'note', text: '空白＝用內建資料（每筆附來源連結）。要修改時貼 JSON，例如 {"OAR": {"rectal": [ … ]}, "MO": { … }, "SRC": { … }}，只會覆蓋有給的癌別；格式同 src/shared/refdata.js。' }),
        el('p', { class: 'warn', text: '⚠ 內建內容整理自 2026-12 的試驗 protocol 與指引，可能不是最新，請科內定期核對。' }),
        el('textarea', { rows: '4', class: 'mono', spellcheck: 'false', value: draft.refdata || '', placeholder: '（空白＝內建）', oninput: (e) => { draft.refdata = e.target.value; } }),
        el('h3', { text: '適應症代碼表' }),
        el('p', { class: 'note', text: '初始內容取自科內名單 Excel 的 code 工作表。主畫面會依 Dx 列出符合「癌別」的代碼，並標示期別、時機是否符合；這裡的修改只存在本機。' }),
        el('p', { class: 'warn', text: '⚠ 內容引用的試驗與劑量可能不是最新，請由科內定期更新。請勿整段貼入 NCCN 指引內容（受著作權保護）。' }),
        el('div', { class: 'row-actions' },
          el('button', { type: 'button', class: 'btn', text: '＋ 新增代碼', onclick: () => { list.unshift({ code: Defaults.makeId('c').replace('-', ''), name: '新代碼', site: '', timing: '', stage: '', icd9: '', icd10: '', indication: '', plan: '', link: '' }); showTab('codes'); } }),
          el('button', { type: 'button', class: 'btn', text: '還原預設代碼表', onclick: () => { if (confirm('以預設值取代目前的代碼表？')) { draft.codes = clone(RtCodes.DEFAULT_CODES); showTab('codes'); } } })),
        ...list.map((c, i) => el('details', { class: 'clip-rule' },
          el('summary', { text: c.code + '｜' + c.name }),
          el('div', { class: 'grid-form' },
            el('label', { text: '代碼' }), inp(c, 'code'), el('label', { text: '名稱' }), inp(c, 'name'),
            el('label', { text: 'Indication' }), area(c, 'indication'), el('label', { text: 'RT plan（多種 regimen 請每行寫一種）' }), area(c, 'plan'),
            el('label', { text: 'ICD9' }), inp(c, 'icd9'), el('label', { text: 'ICD10' }), inp(c, 'icd10'),
            el('label', { text: '癌別（RegExp）' }), inp(c, 'site', '空白＝不限癌別，只在緩和性時列出'),
            el('label', { text: '期別條件' }), inp(c, 'stage', '例如 T3+ M0 | N1+ M0（| 表示或）'),
            el('label', { text: '時機' }), inp(c, 'timing', 'd 根治、a 術後、n 術前、p 緩和；空白＝不限'),
            el('label', { text: 'NCCN 網址' }), inp(c, 'link', '空白＝NCCN 總目錄')),
          el('div', { class: 'row-actions' }, el('button', { type: 'button', class: 'btn btn-sm btn-danger', text: '刪除', onclick: () => { list.splice(i, 1); showTab('codes'); } })))));
    },

    rules() {
      const wrap = el('div');
      const tbody = el('tbody');
      const tester = el('textarea', { spellcheck: 'false', placeholder: '在這裡貼測試文字，右邊即時顯示套用規則的結果（測試內容不會儲存）' });
      const testOut = el('div', { class: 'preview' });
      const runTest = () => {
        const r = Deid.deidentify(tester.value, { rules: draft.rules, terms: [], mode: 'tag' });
        testOut.replaceChildren(...r.segments.map((s) => s.masked ? el('mark', { class: 'mask', title: '原文：' + s.original, text: s.text }) : document.createTextNode(s.text)));
      };

      draft.rules.forEach((r, i) => {
        const pat = el('input', { type: 'text', class: 'mono', value: r.pattern });
        const check = () => pat.classList.toggle('invalid', !!Deid.validateRule(r));
        pat.addEventListener('input', () => { r.pattern = pat.value; check(); runTest(); });
        check();
        tbody.append(el('tr', {},
          el('td', { class: 'narrow' }, el('input', { type: 'checkbox', checked: r.enabled, title: '啟用', onchange: (e) => { r.enabled = e.target.checked; runTest(); } })),
          el('td', { class: 'w-label' }, el('input', { type: 'text', value: r.label, title: '標籤名稱（標籤模式顯示 [標籤]）', oninput: (e) => { r.label = e.target.value; runTest(); } })),
          el('td', {}, pat, r.description ? el('div', { class: 'rule-desc', text: r.description }) : null),
          el('td', { class: 'w-flags' }, el('input', { type: 'text', class: 'mono', value: r.flags || '', title: '旗標：i 不分大小寫、m 多行、s 點號含換行', oninput: (e) => { r.flags = e.target.value; check(); runTest(); } })),
          el('td', { class: 'w-group' }, el('input', { type: 'number', min: '0', max: '9', value: String(r.group || 0), title: '要遮蔽第幾個括號群組（0 = 整段）', oninput: (e) => { r.group = Number(e.target.value) || 0; runTest(); } })),
          el('td', { class: 'narrow' }, el('input', { type: 'checkbox', checked: !!r.propagate, title: '找到後，全文相同字串一併遮蔽', onchange: (e) => { r.propagate = e.target.checked; runTest(); } })),
          el('td', { class: 'narrow' }, el('button', { type: 'button', class: 'btn btn-sm btn-danger', text: '刪除', onclick: () => { draft.rules.splice(i, 1); showTab('rules'); } }))));
      });

      wrap.append(
        el('h3', { text: '遮蔽規則（正規表示式）' }),
        el('p', { class: 'note', text: '第一層去識別化。「群組」= 只遮蔽第幾個括號內的內容（例如只遮蔽「姓名：」後面的名字），0 代表整段。「擴散」= 找到後，全文同一字串都遮蔽。格式錯誤的規則會顯示紅框並被略過。' }),
        el('table', { class: 'edit' },
          el('thead', {}, el('tr', {},
            el('th', { text: '啟用' }), el('th', { text: '標籤' }), el('th', { text: '規則（RegExp）' }),
            el('th', { text: '旗標' }), el('th', { text: '群組' }), el('th', { text: '擴散' }), el('th', { text: '' }))),
          tbody),
        el('div', { class: 'row-actions' },
          el('button', { type: 'button', class: 'btn', text: '＋ 新增規則', onclick: () => { draft.rules.push({ id: Defaults.makeId('r'), label: '自訂', enabled: true, pattern: '', flags: '', group: 0, propagate: false }); showTab('rules'); } }),
          el('button', { type: 'button', class: 'btn', text: '還原預設規則', onclick: () => { if (confirm('以預設規則取代目前所有規則？')) { draft.rules = clone(Defaults.DEFAULT_RULES); showTab('rules'); } } })),
        el('h3', { text: '規則測試' }),
        el('div', { class: 'tester' }, tester, testOut),
      );
      tester.addEventListener('input', runTest);
      return wrap;
    },

    keywords() {
      const ta = el('textarea', { class: 'full mono', spellcheck: 'false', value: draft._keywordsText,
        placeholder: '每行一個，例如：\n台大醫院 | 機構\n某某護理之家 | 機構\n大同國小', oninput: (e) => { draft._keywordsText = e.target.value; } });
      return el('div', {},
        el('h3', { text: '固定關鍵字清單' }),
        el('p', { class: 'note', text: '每行一個要永遠遮蔽的字串。可在後面加「 | 標籤」指定標籤名稱（預設為「關鍵字」）。英文不分大小寫。' }),
        el('p', { class: 'warn', text: '⚠ 此清單會存在本機設定檔。請勿放入個別病人的姓名等資料——那種情況請在主畫面用「遮蔽選取文字」，只在本次有效、關閉即清除。' }),
        ta);
    },

    llm() {
      const l = draft.settings.llm;
      const result = el('span', { class: 'status' });
      return el('div', {},
        el('h3', { text: '本機 LLM 輔助偵測（選用，預設關閉）' }),
        el('p', { class: 'note', text: '在規則遮蔽之後，再請本機模型找出漏掉的個資。只接受 localhost / 127.0.0.1 位址，資料不會離開這台電腦。需要先自行安裝 Ollama 並下載模型。' }),
        el('div', { class: 'grid-form' },
          el('label', { text: '啟用' }),
          el('label', {}, el('input', { type: 'checkbox', checked: l.enabled, onchange: (e) => { l.enabled = e.target.checked; } }), ' 貼上後自動用 LLM 再檢查一次'),
          el('label', { text: 'Ollama 位址' }),
          el('input', { type: 'url', value: l.url, oninput: (e) => { l.url = e.target.value.trim(); } }),
          el('label', { text: '模型名稱' }),
          el('input', { type: 'text', value: l.model, placeholder: 'qwen2.5:7b', oninput: (e) => { l.model = e.target.value.trim(); } }),
          el('label', { text: '' }),
          el('div', {},
            el('button', { type: 'button', class: 'btn', text: '測試連線', onclick: async () => {
              if (!LocalLLM.isLocalUrl(l.url)) return setStatus(result, '只允許本機位址', 'err');
              setStatus(result, '測試中…（第一次載入模型可能要數十秒）', 'busy');
              const sample = '[姓名]今天回診，他的女兒陳怡君陪同，住在信義區松仁路附近。';
              const r = await platform.llmDetect({ url: l.url, model: l.model, text: sample });
              if (r.ok) setStatus(result, '連線成功，測試句找到：' + (r.items.map((x) => x.text).join('、') || '（無）'), 'ok');
              else setStatus(result, '失敗：' + r.error, 'err');
            } }),
            ' ', result)),
        el('p', { class: 'note', text: '請勿使用 Ollama 的雲端模型（名稱結尾為 cloud），工具會拒絕使用。安裝方式：啟用時會自動檢查，缺少 Ollama 或模型時會跳出視窗引導下載（模型名稱僅為建議，可換成其他模型）。LLM 也可能誤判或漏判，結果仍需人工確認。' }));
    },

    general() {
      const s = draft.settings;
      const pathLine = el('span', { class: 'mono', text: '…' });
      platform.configPath().then((p) => { pathLine.textContent = p; });
      return el('div', {},
        el('h3', { text: '外觀' }),
        el('div', { class: 'grid-form' },
          el('label', { text: '顏色' }),
          el('select', { onchange: (e) => { s.theme = e.target.value; } },
            ...[['light', '淺色'], ['dark', '深色'], ['system', '跟隨系統']].map(([v, t]) => el('option', { value: v, text: t, selected: (s.theme || 'light') === v })))),
        el('h3', { text: '遮蔽顯示' }),
        el('div', { class: 'grid-form' },
          el('label', { text: '遮蔽符號' }),
          el('input', { type: 'text', value: s.maskChar, maxlength: '2', oninput: (e) => { s.maskChar = e.target.value || '○'; } }),
          el('label', { text: '遮蔽長度' }),
          el('div', {},
            el('input', { type: 'number', min: '1', max: '10', value: String(s.maskLength), oninput: (e) => { s.maskLength = Math.max(1, Number(e.target.value) || 3); } }),
            '　',
            el('label', {}, el('input', { type: 'checkbox', checked: s.keepLength, onchange: (e) => { s.keepLength = e.target.checked; } }), ' 改為與原文等長（會透露字數）'))),
        el('h3', { text: '多台電腦共用設定' }),
        el('p', { class: 'note', text: '匯出的設定檔包含範本、規則、關鍵字清單與顯示選項，不含任何病歷內容。到另一台電腦按「匯入全部設定」即可。' }),
        el('div', { class: 'row-actions' },
          el('button', { type: 'button', class: 'btn', text: '匯出全部設定', onclick: () => {
            const out = clone(draft); delete out._keywordsText; out.keywords = parseKeywords(draft._keywordsText);
            platform.saveText('病歷整理工具_設定_' + nowStamp(false) + '.json', JSON.stringify(out, null, 2));
          } }),
          el('button', { type: 'button', class: 'btn', text: '匯入全部設定', onclick: async () => {
            const j = await pickJsonFile();
            if (!j) return;
            const merged = Defaults.mergeConfig(j);
            draft = merged;
            draft._keywordsText = merged.keywords.map((k) => (k.label && k.label !== '關鍵字' ? k.text + ' | ' + k.label : k.text)).join('\n');
            showTab('general');
            setStatus($('#settingsMsg'), '已載入設定，按「儲存」套用', 'ok');
          } }),
          el('button', { type: 'button', class: 'btn btn-danger', text: '全部還原預設', onclick: () => {
            if (!confirm('還原所有設定（範本、規則、關鍵字）為預設值？')) return;
            draft = Defaults.defaultConfig(); draft._keywordsText = ''; showTab('general');
          } })),
        el('p', { class: 'note' }, '設定檔位置：', pathLine));
    },
  };

  function parseKeywords(text) {
    return String(text || '').split(/\r?\n/).map((line) => {
      const [t, label] = line.split('|').map((x) => x.trim());
      return t ? { text: t, label: label || '關鍵字' } : null;
    }).filter(Boolean);
  }

  async function saveSettings() {
    const d = clone(draft);
    d.keywords = parseKeywords(d._keywordsText);
    delete d._keywordsText;
    const short = d.keywords.filter((k) => k.text.length < 2);
    if (short.length) return setStatus($('#settingsMsg'), '關鍵字至少要 2 個字：' + short.map((k) => k.text).join('、'), 'err');
    const bad = d.rules.filter((r) => r.enabled && Deid.validateRule(r));
    if (bad.length) return setStatus($('#settingsMsg'), '規則格式錯誤：' + bad.map((r) => r.label).join('、'), 'err');
    const badCode = d.codes.find((c) => !c.code || Deid.validateRule({ pattern: c.site || 'x' }) || (c.link && !RtCodes.isNccnUrl(c.link)) ||
      (c.stage && !c.stage.split('|').every((a) => /^\s*[TNM]\d(?:-\d|\+)?(?:\s+[TNM]\d(?:-\d|\+)?)*\s*$/i.test(a))));
    if (badCode) return setStatus($('#settingsMsg'), '適應症代碼「' + badCode.code + '」的代碼、癌別、期別條件或 NCCN 網址格式錯誤', 'err');
    if (new Set(d.codes.map((c) => c.code)).size !== d.codes.length) return setStatus($('#settingsMsg'), '適應症代碼重複', 'err');
    const badSite = String(d.dxSites || '').split(/\r?\n/).find((l) => l.trim() && l.split('|').filter((x) => x.trim()).length !== 3);
    if (badSite) return setStatus($('#settingsMsg'), 'Dx 部位選單格式不對（需「部位 | 癌別 | Dx 文字」）：' + badSite.trim(), 'err');
    if (String(d.staging || '').trim() === Staging.DEFAULT_JSON.trim()) d.staging = '';
    try { Staging.parseSites(d.staging); } catch (e) { return setStatus($('#settingsMsg'), 'TNM 分期表格式錯誤：' + e.message, 'err'); }
    d.refdata = String(d.refdata || '').trim();
    try { RefData.load(d.refdata); } catch (e) { return setStatus($('#settingsMsg'), 'OAR／Toxicity／MO 參考資料格式錯誤：' + e.message, 'err'); }
    const badClip = ReportClip.validate(d.clip);
    if (badClip.length) return setStatus($('#settingsMsg'), '裁切規則格式錯誤：' + badClip[0], 'err');
    try {
      d.template = Defaults.normalizeTemplate(d.template);
    } catch (e) {
      return setStatus($('#settingsMsg'), e.message, 'err');
    }
    if (!d.template.sections.length) return setStatus($('#settingsMsg'), '範本至少需要一個欄位', 'err');
    if (d.settings.llm.enabled && !LocalLLM.isLocalUrl(d.settings.llm.url)) {
      return setStatus($('#settingsMsg'), 'LLM 位址必須是 localhost 或 127.0.0.1', 'err');
    }
    const old = config.settings.llm;
    const now = d.settings.llm;
    // 新開啟、換模型或換位址 → 先走準備流程，完成後才啟用
    const needSetup = now.enabled && (!old.enabled || old.model !== now.model || old.url !== now.url);
    if (needSetup) now.enabled = false;
    config = Defaults.mergeConfig(d);
    applyTheme();
    if (!config.settings.llm.enabled) llmTerms = {};
    await persistConfig();
    $('#settingsDialog').close();
    $('#mode').value = config.settings.mode;
    $('#llmToggle').checked = config.settings.llm.enabled;
    updateLlmStatus();
    buildSections();
    toast('設定已儲存');
    if (needSetup) enableLlm();
  }

  function bindSettings() {
    for (const b of document.querySelectorAll('#tabs .tab')) b.addEventListener('click', () => showTab(b.dataset.tab));
    $('#btnSettingsCancel').addEventListener('click', () => $('#settingsDialog').close());
    $('#btnSettingsSave').addEventListener('click', saveSettings);
    $('#settingsForm').addEventListener('submit', (e) => e.preventDefault());
  }

  // ------------------------------------------------------------------
  // ⌘1／Ctrl+1 病歷、⌘2／Ctrl+2 Exam …（設定視窗開著時不切換）
  window.addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || !/^[1-9]$/.test(e.key)) return;
    const names = allTabs();
    if ($('dialog[open]') || !$('#present').hidden) return;
    const t = names[Number(e.key) - 1];
    if (t === undefined) return;
    e.preventDefault();
    showInputTab(t);
  });

  /** 淺色（預設）／深色／跟隨系統 */
  const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function applyTheme() {
    const t = (config && config.settings.theme) || 'light';
    document.documentElement.dataset.theme = t === 'system' ? (darkQuery && darkQuery.matches ? 'dark' : 'light') : t === 'dark' ? 'dark' : 'light';
  }
  if (darkQuery) darkQuery.addEventListener('change', applyTheme);

  window.MedEditor = {
    editFromPresent,
    /** 正在修改展示名單的某位、且已經改過（換人前要先問是否更新） */
    busy: () => !!linked && inputsUnsaved && hasWork(),
    commit: () => updateLinked(),
  };

  // ------------------------------------------------------------------
  // 整理中的名單 ⇄ 展示名單（只在記憶體）：展示沒開 Excel 時展示這份；開了 Excel 可合併展示
  // ------------------------------------------------------------------
  const rosterListeners = new Set();
  /** 名單一位 → 展示用的列（與 Xlsx.readPatients 的欄位相同） */
  const entryRow = (x) => ({ ...(x.orig || {}), ...x.row, row: x.src || 0 });
  window.MedRoster = {
    list: () => roster.map((x) => ({ key: x.key, p: entryRow(x), row: { ...x.row }, pending: pending(x), dirty: !!x.dirty, imported: !!x.src })),
    /** 展示名單合併另存後：這些病人已寫進檔案，不再算「未匯出」 */
    markSaved(keys) {
      const set = new Set(keys);
      for (const x of roster) if (set.has(x.key)) x.dirty = false;
      rosterDirty = roster.some((x) => x.dirty);
      renderRoster();
    },
    count: () => roster.length,
    importedName: () => (imported ? imported.name : ''),
    onChange: (f) => { rosterListeners.add(f); return () => rosterListeners.delete(f); },
    /** 展示模式的修改寫回名單（values：要改的欄位）；之後在整理頁點這位會依修改後的內容帶入 */
    update(key, values) {
      const x = roster.find((e) => e.key === key);
      if (!x) return false;
      x.row = { ...x.row, ...Object.fromEntries(Object.entries(values).filter(([k]) => k in x.row)) };
      x.orig = { ...(x.orig || {}), ...x.row };
      x.snap = null; // 快照已舊：改用修改後的列帶入整理頁
      x.dirty = true;
      rosterDirty = true;
      renderRoster();
      return true;
    },
    /** 到整理頁修改名單中的這位；改完「更新回展示名單」直接更新名單 */
    edit(key, back) {
      const x = roster.find((e) => e.key === key);
      if (!x) return false;
      if (hasWork() && inputsUnsaved && !confirm('整理頁目前有還沒加入名單的內容，帶入「' + who(x.row.name, x.row.mrn) + '」會取代它們。要繼續嗎？')) return false;
      if (linked) endLink();
      if (x.snap) { clearPatient(); const s = clone(x.snap); ({ inputs, autoInputs, boxCount, manual, clipPicks, clipOff, llmTerms, sessionTerms, person, visitDate } = s); otherOpen = {}; results = {}; clipped = {}; renderSessionTerms(); buildSections(); }
      else { clearPatient(); fillFromRow(x.orig || x.row); }
      linked = { name: who(x.row.name, x.row.mrn, '這位病人'), toRoster: true,
        done: (row, snap) => { Object.assign(x, { row, snap, dirty: true }); rosterDirty = true; renderRoster(); back(); toast('已更新名單（尚未匯出）'); },
        cancel: back };
      renderLink();
      return true;
    },
    /** 先匯出：有匯入的名單就存回匯入的名單，否則匯出新 Excel */
    exportNow: () => (imported ? saveImported() : exportRoster(false)),
    /** 目前整理頁這位（尚未加入名單）的預覽列 */
    preview: () => ({ ...rosterRow(), row: 0 }),
  };
  $('#btnRosterShow').addEventListener('click', () => {
    if (!hasWork()) return toast('目前沒有內容可以展示');
    if (window.PresentView) window.PresentView.preview(window.MedRoster.preview());
  });

  // 關閉前的提醒：一次列出哪些還沒存（桌面版顯示在關閉對話框；網頁版瀏覽器只會顯示固定文字）
  const unsavedParts = {};
  window.MedUnsaved = (part, text) => { unsavedParts[part] = text; sendUnsaved(); };
  function reportUnsaved() {
    const n = roster.filter((x) => x.dirty).length;
    unsavedParts.roster = rosterDirty && n ? '整理中名單 ' + n + ' 位還沒匯出' : '';
    unsavedParts.current = inputsUnsaved && hasWork() ? '正在整理的病歷還沒加入名單' : '';
    sendUnsaved();
  }
  let unsavedTimer;
  function sendUnsaved() {
    clearTimeout(unsavedTimer);
    unsavedTimer = setTimeout(() => { if (api && api.setUnsaved) api.setUnsaved(Object.values(unsavedParts).filter(Boolean).join('\n')); }, 200);
  }

  async function init() {
    let saved = null;
    try { saved = await platform.loadConfig(); } catch (e) { /* 用預設 */ }
    config = Defaults.mergeConfig(saved);
    applyTheme();
    // 網頁版不提供本機 LLM（無法安裝 Ollama，網頁也禁止連到任何其他位址）
    if (platform.name === 'browser') {
      config.settings.llm.enabled = false;
      for (const x of [$('#llmToggle').closest('label'), $('#llmStatus'), $('[data-tab=llm]')]) if (x) x.hidden = true;
    }
    bindToolbar();
    bindSettings();
    renderSessionTerms();
    buildRoster();
    renderRoster();
    // 病解分頁：圖在本機（桌面版 src/assets/edu，網頁版 assets/edu），只依 Dx 與性別挑解剖圖
    EduView.mount($('#eduView'), {
      el, imgBase: platform.name === 'browser' ? 'assets/edu/' : '../assets/edu/',
      // 網頁版圖片網址帶版本號（與 Service Worker 快取一致），取自 app.js 自己的 ?v=
      imgQuery: (/\?v=[^"]+$/.exec(($('script[src*="app.js"]') || {}).src || '') || [''])[0],
      getDx: () => inputs.dx || '', getSex: () => autoInputs.sex || '',
    });
    // OAR／Toxicity／MO：參考資料（內建＋設定覆蓋），Dx 只用來自動選癌別
    let refCache = null;
    RefView.mount($('#refView'), {
      el, toast, getDx: () => inputs.dx || '',
      getSites: () => Defaults.parseDxSites(config.dxSites),
      copy: (t) => platform.copyText(t),
      open: (url) => platform.openLink(url).catch((e) => toast(e.message)),
      openNccn: (url) => platform.openNccn(url).catch((e) => toast(e.message)),
      getData: () => {
        const key = config.refdata || '';
        if (!refCache || refCache.key !== key) refCache = { key, data: RefData.load(key) };
        return refCache.data;
      },
    });
    buildSections();
  }

  init();
})();
