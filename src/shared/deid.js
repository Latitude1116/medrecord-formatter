/*
 * 去識別化引擎（規則式）
 * 純函式、無 I/O，可同時在瀏覽器、Electron 與 Node 測試中使用。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Deid = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function escapeRegExp(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /** 編譯規則；強制加上 g（全部比對）與 d（取得群組位置）旗標 */
  function compileRule(rule) {
    const flags = String(rule.flags || '').replace(/[^imsu]/g, '');
    return new RegExp(rule.pattern, Array.from(new Set(flags + 'gd')).join(''));
  }

  /** 檢查規則是否可編譯，回傳錯誤訊息或 null */
  function validateRule(rule) {
    try {
      compileRule(rule);
      return null;
    } catch (e) {
      return e.message;
    }
  }

  const ONLY_CJK = /^[一-鿿]{2,4}$/;
  const SPACED_CJK = /^[一-鿿](?:[ \t　]+[一-鿿]){1,3}$/;

  function findSpans(text, opts) {
    const spans = [];
    const errors = [];
    const propagated = [];

    for (const rule of opts.rules || []) {
      if (!rule || !rule.enabled || !rule.pattern) continue;
      let re;
      try {
        re = compileRule(rule);
      } catch (e) {
        errors.push({ rule: rule.id, label: rule.label, message: e.message });
        continue;
      }
      const g = Number(rule.group) || 0;
      for (const m of text.matchAll(re)) {
        const idx = m.indices && m.indices[g];
        if (!idx || idx[1] <= idx[0]) continue;
        const label = rule.label || '敏感資訊';
        spans.push({ start: idx[0], end: idx[1], label, source: rule.id });
        if (rule.propagate) {
          let found = text.slice(idx[0], idx[1]).trim();
          if (SPACED_CJK.test(found)) found = found.replace(/[ \t　]/g, ''); // 「王 大 明」→「王大明」
          if (found.length >= 2) propagated.push({ text: found, label });
          // 三字中文姓名：同時遮蔽名字（去掉姓）
          if (rule.propagateGivenName && /^[一-鿿]{3}$/.test(found)) {
            propagated.push({ text: found.slice(1), label });
          }
        }
      }
    }

    for (const t of [...(opts.terms || []), ...propagated]) {
      const s = String((t && t.text) || '').trim();
      if (!s) continue;
      // 中文姓名之類：字之間多了空格也算（「陳建國」也遮「陳 建 國」）
      const src = ONLY_CJK.test(s) ? Array.from(s).map(escapeRegExp).join('[ \\t　]?') : escapeRegExp(s);
      const re = new RegExp(src, /[A-Za-z]/.test(s) ? 'gi' : 'g');
      for (const m of text.matchAll(re)) {
        spans.push({ start: m.index, end: m.index + m[0].length, label: t.label || '關鍵字', source: 'term' });
      }
    }
    return { spans, errors, propagated };
  }

  /** 只取「擴散」字串（例如姓名），讓其他欄位也能一併遮蔽 */
  function propagatedTerms(text, rules) {
    return findSpans(String(text || ''), { rules, terms: [] }).propagated;
  }

  /** 合併重疊區段：起點相同時較長者優先，重疊者併入 */
  function mergeSpans(spans) {
    const sorted = spans.slice().sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
    const out = [];
    for (const s of sorted) {
      const last = out[out.length - 1];
      if (last && s.start < last.end) {
        if (s.end > last.end) last.end = s.end;
        continue;
      }
      out.push({ ...s });
    }
    return out;
  }

  function replacementFor(span, original, opts) {
    if (opts.mode === 'tag') return '[' + span.label + ']';
    const ch = opts.maskChar || '○';
    const n = opts.keepLength ? Array.from(original).length : Number(opts.maskLength) || 3;
    return ch.repeat(Math.max(1, n));
  }

  /**
   * @param {string} text 原始文字
   * @param {object} opts { rules, terms:[{text,label}], mode:'mask'|'tag', maskChar, keepLength, maskLength }
   * @returns {{output:string, segments:Array, spans:Array, errors:Array, count:number}}
   */
  function deidentify(text, opts) {
    text = String(text || '');
    opts = opts || {};
    const found = findSpans(text, opts);
    const spans = mergeSpans(found.spans);
    const segments = [];
    let pos = 0;
    for (const s of spans) {
      if (s.start > pos) segments.push({ text: text.slice(pos, s.start), masked: false });
      const original = text.slice(s.start, s.end);
      segments.push({ text: replacementFor(s, original, opts), masked: true, label: s.label, original });
      pos = s.end;
    }
    if (pos < text.length) segments.push({ text: text.slice(pos), masked: false });
    return {
      output: segments.map((x) => x.text).join(''),
      segments,
      spans,
      errors: found.errors,
      count: spans.length,
    };
  }

  /** 取出原文位置 [start, end) 對應的遮蔽後片段；切到遮蔽區段時整段都遮 */
  function sliceSegments(segments, start, end) {
    const out = [];
    let pos = 0;
    for (const seg of segments) {
      const len = (seg.masked ? seg.original : seg.text).length;
      const s = Math.max(start, pos);
      const e = Math.min(end, pos + len);
      if (s < e) out.push(seg.masked ? seg : { ...seg, text: seg.text.slice(s - pos, e - pos) });
      pos += len;
    }
    return out;
  }

  return { deidentify, sliceSegments, propagatedTerms, mergeSpans, compileRule, validateRule, escapeRegExp };
});
