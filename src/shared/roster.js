/* Excel 病人名單的共用邏輯（純函式） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Roster = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** 報告表頭「【病歷號 姓名】」裡的病人（去重複） */
  function identities(texts) {
    const out = new Map();
    for (const t of texts) for (const m of String(t || '').matchAll(/【\s*([A-Za-z0-9-]{4,})\s+([^】\n]+?)\s*】/g)) out.set(m[1] + '|' + m[2], { mrn: m[1], name: m[2] });
    return [...out.values()];
  }

  /** 手動填的姓名、病歷號也要在所有欄位遮蔽 */
  function identityTerms({ mrn, name }) {
    const out = [];
    if (String(mrn || '').trim().length >= 4) out.push({ text: mrn.trim(), label: '病歷號' });
    const n = String(name || '').trim();
    if (n.length >= 2) out.push({ text: n, label: '姓名' });
    if (/^[一-鿿]{3}$/.test(n)) out.push({ text: n.slice(1), label: '姓名' });
    return out;
  }

  /** 例如 新治療病人名單_1151123_1151127.xlsx（民國日期） */
  function fileName(rows) {
    const roc = (d) => String(Number(d.slice(0, 4)) - 1911) + d.slice(5, 7) + d.slice(8, 10);
    const dates = rows.map((r) => r.date).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '')).sort();
    if (!dates.length) return '新治療病人名單.xlsx';
    return '新治療病人名單_' + [...new Set([roc(dates[0]), roc(dates[dates.length - 1])])].join('_') + '.xlsx';
  }

  /**
   * PRM 預設值（可修改）：M1、遠端器官轉移、mets、stage M、extensive stage＝M（優先，復發合併遠端轉移也算 M）；recurrence 或 rcT／rpT＝R；其他有寫 Dx＝P。
   * 淋巴結轉移不算 M。
   */
  function guessPrm(dx) {
    const t = String(dx || '');
    if (!t.trim()) return '';
    if (/(?<![A-WYZa-wyz])(?:[cpy]|yp)?M1[a-c]?(?!\w)/.test(t) ||
      /\b(?:bones?|brain|liver|hepatic|lungs?|pulmonary|adrenal|peritoneal|distant|spinal|spine|osseous|multiple)\s+(?:meta|metz|mets)/i.test(t) ||
      /\bmet[sz]\b/i.test(t) || /\bstage\s+M\b/.test(t) || /\bextensive[\s-]+stage\b/i.test(t)) return 'M';
    if (/\brecurr/i.test(t) || /(?<![A-Za-z])r[cp]T/.test(t)) return 'R';
    return 'P';
  }

  return { identities, identityTerms, fileName, guessPrm };
});
