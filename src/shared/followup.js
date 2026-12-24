/*
 * 追蹤紀錄模板（Toxicity 分頁「追蹤紀錄」彈出視窗）：依癌別把使用者填的數據組成幾行文字，供一鍵複製。
 * 只處理畫面上填的值，不讀也不存病歷；輸出規則（使用者 2026-12-20 確認）：
 *   - 日期一律 YYYY/MM/DD（不省略年份）
 *   - 日期沒填就省略那一段；整行沒有內容就不出現
 *   - RT 有日期或次數但目前次數沒填 → 寫「?」（畫面標黃提醒）
 *   - 數值串（如 PSA）依日期由舊到新，沒日期的留在原本位置；有日期沒數值的不輸出
 * 各癌別要哪些行寫在 TEMPLATES（資料，不寫死在畫面程式裡）。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Followup = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /**
   * 每個癌別的行（使用者 2026-12-20 確認各癌別項目）：
   *   rt＝放療次數與起訖（boost：乳癌加 boost 次數；estimate：依週一至週五估算結束日）
   *   course＝一段療程：drug（藥名，可選建議）、cycles（C 目前/總）、range（起~迄）、last（最後一次）
   *   series＝數值串（PSA、CEA…）；weight＝體重變化；event＝事件與日期（NG/PEG）；free＝自由輸入；tox＝副作用
   */
  const RT = { type: 'rt', key: 'rt', label: 'RT', estimate: true };
  const BRACHY = { type: 'rt', key: 'brachy', label: 'Brachy', title: '近接治療' };
  const TOX = { type: 'tox' };
  /**
   * 貼上門診紀錄時辨識「這次有施打 ADT」：一行裡同時有藥名（商品名或學名）與劑型／給藥途徑（syringe、inj、/SC…），
   * 只寫在病史裡的「ADT: zoladex since …」不算。顯示名稱＝輸出時的藥名。
   */
  const ADT_DRUGS = [
    { re: /eligard/i, name: 'Eligard' },
    { re: /leuplin|lupron|leuprorelin|leuprolide/i, name: 'Leuplin' },
    { re: /camcevi/i, name: 'Camcevi' },
    { re: /zoladex|goserelin/i, name: 'Zoladex' },
    { re: /firmagon|degarelix/i, name: 'Firmagon' },
    { re: /diphereline|pamorelin|trelstar|triptorelin/i, name: 'Diphereline' },
  ];
  const FREE = { type: 'free', key: 'free', label: '其他（自由輸入，原樣輸出）' };
  const TEMPLATES = {
    prostate: [
      RT,
      { type: 'course', key: 'adt', label: 'ADT', terms: ['st', 'lt'], intervals: ['QM', 'Q3M', 'Q6M'], range: true, last: true, lastLabel: '最後一次施打',
        drug: ['Eligard', 'Leuplin', 'Zoladex', 'Firmagon', 'Diphereline'], inject: ADT_DRUGS },
      { type: 'series', key: 'psa', label: 'PSA', placeholder: '例 0.8', match: /\bPSA\b/i, not: /\b(?:free|f|i|c)[\s-]?PSA\b|PSA\s*(?:ratio|density|velocity|doubling|DT)\b|\bPSAD\b|%\s*PSA/i },
      { type: 'series', key: 'testo', label: 'Testosterone', placeholder: '例 15', match: /\btestosterone\b|\btesto\b/i, not: /\b(?:free|bioavailable)\s+testosterone\b/i },
      TOX, FREE,
    ],
    hn: [
      RT,
      { type: 'course', key: 'ccrt', label: 'CCRT', drug: ['cisplatin', 'weekly cisplatin', 'cetuximab', 'carboplatin'], cycles: true, last: true },
      { type: 'weight', key: 'bw', label: 'BW' },
      { type: 'event', key: 'tube', label: 'Tube', kinds: ['NG', 'PEG'], title: '鼻胃管／PEG' },
      TOX, FREE,
    ],
    nsclc: [
      RT,
      { type: 'course', key: 'ccrt', label: 'CCRT', drug: ['cisplatin/etoposide', 'carboplatin/paclitaxel', 'cisplatin/pemetrexed'], cycles: true, last: true },
      { type: 'course', key: 'durva', label: 'Durvalumab', range: true, last: true },
      { type: 'course', key: 'tki', label: 'TKI', drug: ['osimertinib', 'alectinib', 'lorlatinib'], range: true },
      TOX, FREE,
    ],
    sclc: [
      RT,
      { type: 'course', key: 'ccrt', label: 'CCRT', drug: ['cisplatin/etoposide', 'carboplatin/etoposide'], cycles: true, last: true },
      { type: 'course', key: 'durva', label: 'Durvalumab', range: true, last: true },
      TOX, FREE,
    ],
    breast: [
      { ...RT, boost: true },
      { type: 'course', key: 'endo', label: 'Endocrine', drug: ['tamoxifen', 'letrozole', 'anastrozole', 'exemestane'], range: true },
      { type: 'course', key: 'her2', label: 'HER2', drug: ['trastuzumab', 'trastuzumab + pertuzumab', 'T-DM1'], cycles: true, last: true },
      TOX, FREE,
    ],
    rectal: [
      RT,
      { type: 'course', key: 'ccrt', label: 'CCRT', drug: ['capecitabine', '5-FU'], range: true },
      { type: 'course', key: 'tnt', label: 'TNT', drug: ['CAPOX', 'FOLFOX', 'FOLFIRINOX'], cycles: true, last: true },
      { type: 'series', key: 'cea', label: 'CEA', placeholder: '例 3.2', match: /\bCEA\b/i },
      TOX, FREE,
    ],
    cervix: [
      RT, BRACHY,
      { type: 'course', key: 'ccrt', label: 'CCRT', drug: ['weekly cisplatin'], cycles: true, last: true },
      { type: 'series', key: 'scc', label: 'SCC Ag', placeholder: '例 1.5', match: /\bSCC(?:[\s-]*(?:Ag|antigen))?\b/i },
      TOX, FREE,
    ],
    endometrium: [
      RT, BRACHY,
      { type: 'course', key: 'chemo', label: 'Chemo', drug: ['carboplatin/paclitaxel', 'weekly cisplatin'], cycles: true, last: true },
      { type: 'series', key: 'ca125', label: 'CA-125', placeholder: '例 12', match: /\bCA[\s-]?125\b/i },
      TOX, FREE,
    ],
    default: [RT, TOX, FREE],
  };
  const templateFor = (cancer) => TEMPLATES[cancer] || TEMPLATES.default;

  const str = (v) => String(v == null ? '' : v).trim();

  /** 'YYYY-MM-DD'（date input 的值）→ 'YYYY/MM/DD'；其他格式回空字串 */
  function fmtDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str(iso));
    return m ? m[1] + '/' + m[2] + '/' + m[3] : '';
  }

  /** 由起始日與總次數估算結束日：週一到週五每天一次（不扣國定假日）；起始日若在週末，從下一個週一算起 */
  function estimateEnd(startIso, total) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str(startIso));
    const n = Math.floor(Number(total));
    if (!m || !(n >= 1) || n > 200) return '';
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    const weekday = () => { const w = d.getUTCDay(); return w !== 0 && w !== 6; };
    while (!weekday()) d.setUTCDate(d.getUTCDate() + 1);
    for (let k = 1; k < n;) { d.setUTCDate(d.getUTCDate() + 1); if (weekday()) k++; }
    return d.toISOString().slice(0, 10);
  }

  /** 「(起～迄)」：兩個都沒填回空字串 */
  function span(a, b, sep) {
    const x = fmtDate(a);
    const y = fmtDate(b);
    return x || y ? x + sep + y : '';
  }

  /** 「目前/總」：兩個都沒填回空字串；只缺目前次數寫「?」 */
  function frac(cur, total) {
    const c = str(cur);
    const t = str(total);
    return c || t ? (c || '?') + '/' + (t || '?') : '';
  }

  function rtLine(sec, v) {
    const r = v || {};
    const main = frac(r.cur, r.total);
    const boost = sec.boost ? frac(r.bcur, r.btotal) : '';
    const dates = span(r.start, r.end, '～');
    if (!main && !boost && !dates) return '';
    return sec.label + ': ' + (main || '?/?') + ' fx' + (boost ? ' + boost ' + boost + ' fx' : '') + (dates ? ' (' + dates + ')' : '');
  }

  function courseLine(sec, v) {
    const c = v || {};
    const cyc = sec.cycles ? frac(c.cur, c.total) : '';
    const head = [sec.drug ? str(c.drug) : '', cyc ? 'C' + cyc : ''].filter(Boolean).join(' ');
    const range = sec.range ? span(c.start, c.end, '~') : '';
    const last = sec.last ? fmtDate(c.last) : '';
    // 有藥名時起訖放括號：「letrozole (2027/01/10~)」；沒藥名照「ADT: 2026/10/15~, last: …」
    const parts = [head && range ? head + ' (' + range + ')' : head || range, last ? 'last: ' + last : ''].filter(Boolean);
    // 療程長短（ADT st／lt）接在標題後：「ADT (st): 2026/10/15~」
    // 施打間隔（ADT QM／Q3M／Q6M）也放括號：「ADT (lt, Q3M): …」
    const term = sec.terms && sec.terms.includes(c.term) ? c.term : '';
    const q = sec.intervals && sec.intervals.includes(c.q) ? c.q : '';
    const tag = [term, q].filter(Boolean).join(', ');
    const label = tag ? sec.label + ' (' + tag + ')' : sec.label;
    if (!parts.length) return tag ? label : '';
    return label + ': ' + parts.join(', ');
  }

  /** 體重：基準→目前（變化百分比，一位小數） */
  function weightLine(sec, v) {
    const w = v || {};
    const b = Number(str(w.base));
    const n = Number(str(w.now));
    const okB = str(w.base) !== '' && b > 0;
    const okN = str(w.now) !== '' && n > 0;
    if (okB && okN) {
      const pct = Math.round(((n - b) / b) * 1000) / 10;
      return sec.label + ': ' + str(w.base) + '->' + str(w.now) + ' kg (' + (pct > 0 ? '+' : '') + pct.toFixed(1) + '%)';
    }
    if (okB || okN) return sec.label + ': ' + (okB ? str(w.base) : str(w.now)) + ' kg';
    return '';
  }

  /** 事件：「PEG: 2026/12/10」；只選種類寫「PEG」；只填日期用標籤 */
  function eventLine(sec, v) {
    const e = v || {};
    const kind = str(e.kind);
    const d = fmtDate(e.date);
    if (!kind && !d) return '';
    return (kind || sec.label) + (d ? ': ' + d : '');
  }

  /** 數值串：有日期的依日期排序後放回「有日期的位置」，沒日期的位置不動 */
  function seriesItems(list) {
    const rows = (list || []).map((x) => ({ v: str(x && x.v), d: str(x && x.d) })).filter((x) => x.v);
    const dated = rows.filter((x) => fmtDate(x.d)).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
    let k = 0;
    return rows.map((x) => (fmtDate(x.d) ? dated[k++] : x));
  }
  function seriesLine(sec, v) {
    const items = seriesItems(v);
    if (!items.length) return '';
    // 只有一筆也加箭頭（使用者指定：表示之後還會追蹤）
    return sec.label + ': ' + items.map((x) => x.v + (fmtDate(x.d) ? '(' + fmtDate(x.d) + ')' : '')).join('->') + (items.length === 1 ? '->' : '');
  }

  /** 副作用：none＝尚未出現副作用；lines＝已組好的「Gr. 1 cystitis : microscopic hematuria」，標題後每項一行 */
  const NO_TOX = 'Toxicity: nil';
  function toxLine(v) {
    const t = v || {};
    if (t.none) return NO_TOX;
    const lines = (t.lines || []).filter(Boolean);
    return lines.length ? ['Toxicity:'].concat(lines).join('\n') : '';
  }

  /** 依癌別模板組出各行（[{ type, key, text }]，空行不列） */
  function build(cancer, values) {
    const vals = values || {};
    const out = [];
    for (const sec of templateFor(cancer)) {
      const v = vals[sec.key];
      const text = sec.type === 'rt' ? rtLine(sec, v)
        : sec.type === 'course' ? courseLine(sec, v)
          : sec.type === 'series' ? seriesLine(sec, v)
            : sec.type === 'weight' ? weightLine(sec, v)
              : sec.type === 'event' ? eventLine(sec, v)
                : sec.type === 'free' ? str(v && v.text)
                  : sec.type === 'tox' ? toxLine(vals.tox) : '';
      if (text) out.push({ type: sec.type, key: sec.key || sec.type, text });
    }
    return out;
  }

  /** RT 那一行有出現、但目前次數沒填 → 畫面標黃 */
  const rtNeedsCur = (v, sec) => !!rtLine(sec || RT, v) && !str((v || {}).cur);


  // ------------------------------------------------------------------ 貼上檢查結果／門診紀錄
  /*
   * parseExam(text, cancer)：從貼上的文字找出模板用得到的日期與數值（純文字規則，不送出、不存檔）。
   *   - 數值串（PSA、CEA…）：①追蹤寫法「PSA: 13.03(2026/9/17) -> 0.08(2026/12/16)」②檢驗報告「PSA … 0.08」或下一兩行「RESULT: H 13.03」，
   *     日期取同一行的日期，否則往上找最近的日期（檢體日期／報告日期／行首日期）
   *   - ADT 施打：藥名＋劑型／途徑同一行（醫囑），日期取該份紀錄的開立／就診日期；施打間隔只認明寫的 1M／3M／6M（不由劑量推算）
   *   - 門診紀錄（有《門診》、SOAP 段落或醫囑段）只抓開立藥物與日期，不讀數值：病史裡引用的舊 PSA 等容易抓錯（使用者 2026-12-22 指定）
   * 回傳 { series: { key: [{ v, d }] }, inject: { key: { last, first, q, drug, raw } }, opd, found: [文字說明] }
   */
  const DATE_RE = /(?:^|[^\d])((?:19|20)\d{2}|1\d{2})\s*[/.\-年]\s*(\d{1,2})\s*[/.\-月]\s*(\d{1,2})(?!\d)/;
  const DATE_G = new RegExp(DATE_RE.source, 'g');
  function isoOf(y, m, d) {
    let yy = Number(y);
    if (yy < 1000) yy += 1911; // 民國年
    const mm = Number(m);
    const dd = Number(d);
    if (!(yy >= 1990 && yy <= 2100 && mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31)) return '';
    return yy + '-' + String(mm).padStart(2, '0') + '-' + String(dd).padStart(2, '0');
  }
  const dateIn = (line) => { const m = DATE_RE.exec(line); return m ? isoOf(m[1], m[2], m[3]) : ''; };
  // 一份紀錄的「這次」日期：開立／就診／門診／檢體／採檢／報告日期，或行首的日期（「*2026/12/16 …」）
  const HEAD_DATE = /(開立日期|就診日期|門診日期|看診日期|檢體日期|採檢日期|採集日期|簽收日期|報告日期|檢驗日期|Date)|^\W{0,3}(?:(?:19|20)\d{2}|1\d{2})[/.\-]\d{1,2}[/.\-]\d{1,2}/i;
  // 標籤後 40 字內的第一個數字；排除參考範圍（0-4）、長度（cm／mm）、百分比、年齡
  const OPD_RE = /《門診》|門診紀錄|門診病歷|【\s*(?:S|O|A|P|Order|處方|醫囑)\s*】|^\s*\[(?:S|O|A|P|Order)\]|^\s*(?:Subjective|Objective|Assessment)\s*[:：]/im;
  // 這次門診的日期：明寫「開立日期」等，或表頭「(台北)115-12-03 17:41:51 腫瘤科 ○○○ 醫師 健保(0059)」（日期＋時間＋科別／醫師；生命徵象那行沒有科別，不算）
  const VISIT_DATE = /開立日期|就診日期|門診日期|看診日期|門診】|《門診》|\d[/.\-]\d{1,2}[/.\-]\d{1,2}\s+\d{1,2}:\d{2}(?::\d{2})?.*(?:科|醫師|健保|自費)/;
  // 醫囑區：【P】醫令名稱 …（這裡列的藥就是這次開立的，不需要另外寫劑型）；遇到其他段落標題就離開
  const ORDER_HEAD = /【\s*(?:P|Order|處方|醫囑|醫令)\s*】|\[(?:P|Order)\]|醫令名稱/i;
  const SECTION_HEAD = /^\s*(?:【[^】\d]{1,8}】|\[(?:S|O|A|P|Order)\]|(?:Subjective|Objective|Assessment|Plan)\s*[:：])/i;
  const NUM = /^[^\d<>≤≥]{0,40}?([<>≤≥]?\s*\d+(?:\.\d+)?)(?![\d.]|\s*(?:[-~～]\s*\d|cm|mm|%|歲|y\/o|\/))/i;
  const RESULT = /^\s*(?:RESULT|結果|檢驗值|數值)\s*[:：]?\s*(?:\(?[HL]\)?\s*)?([<>≤≥]?\s*\d+(?:\.\d+)?)/i;

  function parseExam(text, cancer) {
    const lines = String(text || '').replace(/\r/g, '').split('\n');
    const secs = templateFor(cancer);
    const opd = OPD_RE.test(text || '');
    const out = { series: {}, inject: {}, opd, found: [] };
    // 每一行的「目前日期」：往上最近一次的表頭日期
    const ctxDate = [];
    const visitDate = []; // 門診紀錄本身的日期（施打日期用這個，不被同一份紀錄裡引用的檢驗日期蓋過）
    let cur = '';
    let visit = '';
    lines.forEach((l, i) => {
      const d = dateIn(l);
      if (d && HEAD_DATE.test(l)) cur = d;
      if (d && VISIT_DATE.test(l)) visit = d;
      ctxDate[i] = cur;
      visitDate[i] = visit;
    });

    for (const sec of opd ? [] : secs.filter((x) => x.type === 'series' && x.match)) {
      const got = [];
      const add = (v, d) => {
        const val = v.replace(/\s+/g, '');
        if (!got.some((x) => x.v === val && x.d === d)) got.push({ v: val, d });
      };
      lines.forEach((line, i) => {
        const m = sec.match.exec(line);
        if (!m || (sec.not && sec.not.test(line))) return;
        const rest = line.slice(m.index + m[0].length);
        // ① 追蹤寫法：數值(日期) -> 數值(日期)
        const pairs = [...rest.matchAll(/((?:(?<![-=])[<>≤≥])?\s*\d+(?:\.\d+)?)\s*(?:ng\/m[lL]|U\/m[lL])?\s*[(（]\s*([^()（）]{6,12})\s*[)）]/g)]
          .map((p) => ({ v: p[1], d: dateIn(' ' + p[2]) })).filter((p) => p.d);
        if (pairs.length) { pairs.forEach((p) => add(p.v, p.d)); return; }
        // ② 同一行標籤後的數值，或下兩行的 RESULT
        let v = '';
        const tail = rest.replace(DATE_G, ' ').replace(/[(（][^)）]*[)）]/g, ' ');
        const n = NUM.exec(tail);
        if (n) v = n[1];
        for (let k = 1; !v && k <= 2 && i + k < lines.length; k++) {
          const r = RESULT.exec(lines[i + k]);
          if (r) v = r[1];
        }
        if (!v) return;
        let d = dateIn(line) || ctxDate[i];
        if (!d) for (let k = 1; k <= 4 && i + k < lines.length && !d; k++) if (HEAD_DATE.test(lines[i + k])) d = dateIn(lines[i + k]);
        add(v, d);
      });
      if (got.length) {
        out.series[sec.key] = got;
        out.found.push(sec.label + ' ' + got.map((x) => x.v + (x.d ? '（' + fmtDate(x.d) + '）' : '（無日期）')).join('、'));
      }
    }

    for (const sec of secs.filter((x) => x.type === 'course' && x.inject)) {
      const FORM = /syringe|\binj\b|inject|implant|depot|vial|\bkit\b|\/\s*(?:SC|IM)\b|\b(?:SC|IM|SQ)\b|皮下|肌肉|針/i;
      let best = null;
      let first = '';
      let inOrder = false;
      // 紀錄裡有醫囑區時只看醫囑區（病史／計畫寫的「maybe Zoladex injection」不算）
      const hasOrder = lines.some((l) => ORDER_HEAD.test(l));
      // 醫囑區的藥名那行還要像醫令：有劑型／途徑、劑量 mg，或行尾是總量數字
      const ROW = /\d\s*mg\b|\s\d+\s*$/i;
      lines.forEach((line, i) => {
        if (ORDER_HEAD.test(line)) inOrder = true;
        else if (SECTION_HEAD.test(line)) inOrder = false;
        const drug = sec.inject.find((x) => x.re.test(line));
        if (!drug || (hasOrder && !inOrder) || !(FORM.test(line) || (inOrder && ROW.test(line)))) return;
        if (/^\s*(?:ADT|hormone|荷爾蒙)\s*[:：]/i.test(line) || /\bsince\b|\bfrom\b|曾|自從/i.test(line)) return; // 病史敘述
        const d = visitDate[i] || dateIn(line) || ctxDate[i];
        const qm = /\bQ?\s*([136])\s*-?\s*(?:M|mo|months?)\b|([136])\s*個月/i.exec(line);
        const q = qm ? ({ 1: 'QM', 3: 'Q3M', 6: 'Q6M' })[qm[1] || qm[2]] : '';
        if (d && (!first || d < first)) first = d;
        const hit = { last: d, q, drug: drug.name, raw: line.trim() };
        if (!best || (d && (!best.last || d >= best.last))) best = hit;
      });
      if (best) {
        best.first = first;
        out.inject[sec.key] = best;
        out.found.push(sec.label + ' 施打 ' + (best.last ? fmtDate(best.last) : '（無日期）') + '：' + best.drug + (best.q ? '，' + best.q : '，間隔沒寫明'));
      }
    }
    return out;
  }

  /**
   * 把 parseExam 的結果併入畫面上的值（vals 會被直接修改）：
   *   數值串：同數值同日期不重複；空白列換掉；同日期不同數值兩筆都留（讓使用者看到）
   *   ADT：最後一次施打取較晚的日期；間隔、藥名以那一次的紀錄為準（沒寫就不動）；
   *        起始日空白或晚於這次貼上最早的一次施打 → 帶入／取代（使用者 2026-12-22 指定）
   */
  function applyExam(vals, parsed) {
    for (const [key, items] of Object.entries(parsed.series || {})) {
      const list = (vals[key] || []).filter((x) => str(x.v) || str(x.d));
      for (const it of items) if (!list.some((x) => str(x.v) === it.v && str(x.d) === it.d)) list.push({ v: it.v, d: it.d });
      vals[key] = list.length ? list : [{ v: '', d: '' }];
    }
    for (const [key, it] of Object.entries(parsed.inject || {})) {
      const c = vals[key] || (vals[key] = { drug: '', cur: '', total: '', start: '', end: '', last: '' });
      const first = it.first || it.last;
      if (first && (!c.start || first < c.start)) c.start = first;
      if (!it.last || !c.last || it.last >= c.last) {
        if (it.last) c.last = it.last;
        if (it.q) c.q = it.q;
        if (it.drug) c.drug = it.drug;
      }
    }
    return vals;
  }

  return { TEMPLATES, templateFor, fmtDate, estimateEnd, seriesItems, build, rtNeedsCur, NO_TOX, parseExam, applyExam };
});
