/*
 * 依範本把各欄位（已去識別化）的內容組成輸出文字。純函式。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NoteFormat = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // 行首日期：2026/11/16、2026-11-16、民國 115/11/16（前面可有 *）
  const DATE_LINE = /^\*?\s*(?:\d{4}|1\d{2})[/.-]\d{1,2}[/.-]\d{1,2}(?!\d)/;

  function fill(fmt, vars) {
    return String(fmt || '').replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  }

  /**
   * 條列：每筆報告併成一段並加上前綴（例如 *）。
   * 行首是日期或前綴時開始新的一筆；整段都沒有日期時，空白行也視為分隔。
   */
  function formatItems(text, prefix) {
    const lines = String(text || '').split(/\r?\n/).map((l) => l.trim());
    const hasDates = lines.some((l) => DATE_LINE.test(l));
    const items = [];
    let cur = null;
    for (const line of lines) {
      if (!line) {
        if (!hasDates) cur = null;
        continue;
      }
      const marked = line.startsWith(prefix);
      if (!cur || marked || DATE_LINE.test(line)) items.push((cur = []));
      const body = marked ? line.slice(prefix.length).trim() : line;
      if (body) cur.push(body);
    }
    const out = items.filter((i) => i.length).map((i) => prefix + i.join(' '));
    return out.length ? out.join('\n') : prefix;
  }

  /** 小欄位的值：有對照表時把代碼（m）轉成文字（male）；不認得的代碼視為未填 */
  function fieldValue(def, raw) {
    const v = String(raw || '').normalize('NFKC').trim();
    if (!v || !def || !def.map) return v;
    const key = v.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(def.map, key)) return def.map[key];
    // other：勾選「其它」時填的文字原樣使用（例如性別）
    return Object.values(def.map).find((x) => x.toLowerCase() === key) || (def.other ? v : '');
  }

  /**
   * 自動文句，例如 'A {age} year-old {sex} case of {dx}'。
   * {名稱} 可以是其他欄位的 id，或 template.fields 定義的小欄位。
   * 全部都沒填時回傳空字串；只填一部分時，沒填的顯示 ___（optional 的小欄位則省略）。
   */
  function autoText(pattern, sectionIds, inputs, vars, fields) {
    const defs = fields || {};
    const names = autoVars(pattern);
    const oneLine = (s) => String(s || '').split(/\s*\n\s*/).join(' ').trim();
    const values = {};
    for (const n of names) values[n] = sectionIds.includes(n) ? oneLine(inputs[n]) : fieldValue(defs[n], vars[n]);
    if (names.length && names.every((n) => !values[n])) return '';
    // [ … ] 是可省略的片段：裡面的欄位都沒填就整段拿掉，例如 '[, comorbid {comorbid}]'
    const opt = pattern.replace(/\[([^\[\]]*)\]/g, (m, part) => (autoVars(part).some((n) => values[n]) ? part : ''));
    return opt.replace(/\{(\w+)\}( ?)/g, (m, n, sp) =>
      (values[n] ? values[n] + sp : defs[n] && defs[n].optional ? '' : '___' + sp)).replace(/ {2,}/g, ' ').trim();
  }

  /** 手動輸入的文句裡若有「NN year-old」，換成新的年齡；沒有就原樣回傳 */
  function replaceAge(text, age) {
    age = String(age || '').trim();
    return age ? text.replace(/(^|[^\w.])(?:\d{1,3}|_{2,})(?=[\s-]*(?:years?|y)[\s-]*(?:old|\/?o)\b)/i, (m, p) => p + age) : text;
  }

  function autoVars(pattern) {
    return [...new Set([...String(pattern || '').matchAll(/\{(\w+)\}/g)].map((m) => m[1]))];
  }

  /** 行首日期轉成可比較的數字（民國年換算）；沒有日期回傳 0 */
  function leadingDate(text) {
    const m = /^\*?\s*(\d{3,4})[/.-](\d{1,2})[/.-](\d{1,2})(?!\d)/.exec(text);
    return m ? (Number(m[1]) + (m[1].length === 3 ? 1911 : 0)) * 10000 + Number(m[2]) * 100 + Number(m[3]) : 0;
  }

  /**
   * 每格一項檢查：整格併成一段並加上前綴，各項換行；空格略過。
   * { text } 是已裁切好的項目，保留分行。sort='asc' 由舊到新、'desc' 由新到舊；沒有日期的排最後。
   */
  function formatBoxes(list, prefix, sort) {
    const textOf = (x) => String((x && typeof x === 'object' ? x.text : x) || '').trim();
    if (sort === 'asc' || sort === 'desc') {
      const key = (x) => leadingDate(textOf(x)) || Infinity; // 沒有日期的排最後
      const dir = sort === 'asc' ? 1 : -1;
      list = list.slice().sort((a, b) => (key(a) === key(b) ? 0 : key(a) === Infinity ? 1 : key(b) === Infinity ? -1 : dir * (key(a) - key(b))));
    }
    const items = list.map((x) => {
      const t = textOf(x);
      if (x && typeof x === 'object') return t;
      if (!prefix) return t;
      return (t.startsWith(prefix) ? t.slice(prefix.length) : t).split(/\s*\n\s*/).join(' ').trim();
    }).filter(Boolean);
    return items.length ? items.map((i) => prefix + i).join('\n') : prefix;
  }

  /** @param contents { sectionId: 去識別化後文字；多格欄位為陣列 } */
  function buildNote(template, contents, date) {
    const t = template;
    const vars = { date: date || '', template: t.name };
    const parts = [];
    for (const s of t.sections) {
      const boxes = Array.isArray(contents[s.id]) ? contents[s.id] : null;
      const raw = boxes ? boxes.map((x) => (x && typeof x === 'object' ? x.text : x)).join('').trim() : String(contents[s.id] || '').trim();
      if (!raw && t.skipEmpty) continue;
      const content = boxes ? formatBoxes(boxes, s.itemPrefix || '', s.sort) || t.emptyText : s.itemPrefix ? formatItems(raw, s.itemPrefix) : raw || t.emptyText;
      const part = fill(s.format || t.sectionFormat, { ...vars, title: s.title, id: s.id, content });
      parts.push(content ? part : part.replace(/\n+$/, '')); // 空欄位不多留空行
    }
    if (!parts.length) return '';
    return [fill(t.header, vars), parts.join(t.separator), fill(t.footer, vars)]
      .filter(Boolean).join(t.headerSeparator);
  }

  return { buildNote, formatItems, formatBoxes, fieldValue, autoText, autoVars, replaceAge };
});
