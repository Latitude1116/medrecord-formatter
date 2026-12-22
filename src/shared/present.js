/*
 * 展示名單：把 Excel 名單的一列整理成畫面要顯示的欄位（純函式，瀏覽器與 Node 測試共用）。
 * 不改寫內容，只切段落、去掉段落標題、遮蔽部分姓名。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Present = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** 王小明 → 王○明；王明 → 王○；四個字以上只留頭尾（歐陽小明 → 歐○○明） */
  function maskName(name) {
    const c = [...String(name || '').trim()];
    if (c.length < 2) return c.join('');
    if (c.length === 2) return c[0] + '○';
    return c[0] + '○'.repeat(c.length - 2) + c[c.length - 1];
  }

  // RT initial note 的段落標題：單獨一行，或「標題: 內容」
  const HEADS = [['brief', 'Brief History'], ['presentation', 'Initial presentation'], ['pe', 'PE'], ['exam', 'Exam'], ['dx', 'Dx'], ['indication', 'Indication'], ['plan', 'Plan']];
  const HEAD_RE = new RegExp('^\\s*(' + HEADS.map((h) => h[1].replace(/ /g, '\\s+')).join('|') + ')\\s*(?:[:：]\\s*(.*))?$', 'i');
  const keyOf = (t) => HEADS.find((h) => h[1].toLowerCase() === t.replace(/\s+/g, ' ').toLowerCase())[0];

  /**
   * Summary → { brief, presentation, pe, exam, dx, indication, plan }；同一標題出現兩次就接在一起。
   * 找不到任何標題時 ok = false（畫面改顯示整段原文）。
   */
  function parseSummary(text) {
    const out = { ok: false };
    for (const [k] of HEADS) out[k] = '';
    let cur = null;
    const buf = {};
    for (const line of String(text || '').replace(/\r\n?/g, '\n').split('\n')) {
      const m = HEAD_RE.exec(line);
      if (m) {
        cur = keyOf(m[1]);
        out.ok = true;
        buf[cur] = buf[cur] || [];
        if (m[2]) buf[cur].push(m[2]);
      } else if (cur) buf[cur].push(line);
    }
    for (const k in buf) out[k] = buf[k].join('\n').replace(/\n{3,}/g, '\n\n').trim();
    return out;
  }

  /** 去掉開頭重複的段落標題（Excel 的診斷欄是「Dx:\n…」） */
  const stripHead = (s, head) => String(s || '').replace(new RegExp('^\\s*' + head + '\\s*[:：]?[ \\t]*\\n?', 'i'), '').trim();

  /** Brief History 裡的共病與過去病史（新版範本才有） */
  function historyExtras(brief) {
    const b = String(brief || '').replace(/\s+/g, ' ');
    const out = [];
    const c = /,\s*comorbid\s+(.+?)(?:,\s*and a history of\s|\.?$)/i.exec(b);
    if (c) out.push('Comorbid: ' + c[1].trim());
    const h = /,\s*and a history of\s+(.+?)\.?$/i.exec(b);
    if (h) out.push('History: ' + h[1].trim());
    return out.join('\n');
  }

  /** 性別欄優先；舊名單沒有這欄時，從 Brief History「… male patient …」推斷，推不出來就空白 */
  function sexOf(p, brief) {
    const s = String(p.sex || '').trim();
    if (s) return { m: '男', male: '男', f: '女', female: '女' }[s.toLowerCase()] || s;
    const m = /\b(male|female)\b/i.exec(brief || '');
    return m ? (m[1].toLowerCase() === 'male' ? '男' : '女') : '';
  }

  /** PE 裡的 ECOG（ECOG 1、ECOG PS: 0-1、ECOG=2…）；找不到回傳空字串 */
  function ecogOf(pe) {
    const m = /\bECOG\b(?:\s*(?:PS|performance status))?\s*[:：=]?\s*([0-5](?:\s*[-~–/]\s*[0-5])?)(?!\d)/i.exec(String(pe || ''));
    return m ? m[1].replace(/\s+/g, '') : '';
  }

  function intentOf(p) {
    const i = String(p.intent || '').trim();
    if (/^p/i.test(i) || (!i && p.palliative)) {
      // 國內定義（非 NCCN）：Pl／Pm／Ph＝低／中／高風險；其他寫法原樣附上
      const risk = { l: '低風險', m: '中風險', h: '高風險' }[i.slice(1).toLowerCase()];
      return { label: '緩和 Palliative' + (i.length > 1 ? '（' + i + (risk ? ' ' + risk : '') + '）' : ''), kind: 'pal' };
    }
    if (/^c/i.test(i)) return { label: '根治 Curative' + (i.length > 1 ? '（' + i + '）' : ''), kind: 'cur' };
    return { label: i, kind: i ? 'other' : '' };
  }

  /** 名單一列 → 畫面用的資料 */
  function view(p) {
    const s = parseSummary(p.summary);
    const extras = historyExtras(s.brief);
    return {
      name: maskName(p.name),
      sex: sexOf(p, s.brief),
      age: String(p.age || '').trim(),
      mrn: String(p.mrn || '').trim(),
      date: p.date || '',
      vs: p.vs || '',
      by: p.by || '',
      intent: intentOf(p),
      dx: stripHead(p.dx, 'Dx') || s.dx,
      plan: stripHead(p.plan, 'Plan') || s.plan,
      presentation: [s.presentation, extras].filter(Boolean).join('\n'),
      pe: s.pe,
      ecog: ecogOf(s.pe),
      summary: String(p.summary || '').trim(),
      exam: s.exam,
      exams: examItems(s.exam),
      // 切不出段落（例如手動改過標題）就顯示整段 Summary，不漏內容
      raw: s.ok ? '' : String(p.summary || '').trim(),
      palliative: !!p.palliative,
    };
  }

  /**
   * Exam 段落切成一份一份的報告。名單裡常整段接在同一行：
   *  - 「* Breast echo …(2026/3/19) * Chest CT …」或「*2026/3/19 MRI: …」：在前面是開頭或空白的 * 斷開（4*3 cm 不算）
   *  - 沒有 *、整行以日期開頭（「2026/3/19 CT: … 2026/3/25 Path: …」）：在「空白＋日期＋空白」前斷開
   * 已經分行的（新版範本每份一行）照原本的行。只切不改字。
   */
  const DATE = '\\d{4}\\/\\d{1,2}\\/\\d{1,2}(?![\\d/])';
  const DATE_START = new RegExp('^\\s*' + DATE);
  const DATE_SPLIT = new RegExp('\\s+(?=' + DATE + '\\s)');
  function examItems(text) {
    const out = [];
    for (const line of String(text || '').split('\n')) {
      if (!line.trim()) continue;
      let parts = line.split(/(?:^|\s)\*(?=\s*\S)/);
      if (parts.length === 1 && DATE_START.test(line)) parts = line.split(DATE_SPLIT);
      out.push(...parts.map((x) => x.trim()).filter(Boolean));
    }
    return sortByDate(out);
  }

  /** 項目裡第一個日期（西元或民國年，/ . - 分隔）轉成數字；沒有回傳 0 */
  function firstDate(t) {
    const m = /(?:^|[^\d/.-])(\d{4}|1\d\d)[/.-](\d{1,2})[/.-](\d{1,2})(?![\d/])/.exec(t);
    if (!m) return 0;
    const y = Number(m[1]) + (m[1].length === 3 ? 1911 : 0);
    return Number(m[2]) <= 12 && Number(m[3]) <= 31 ? y * 10000 + Number(m[2]) * 100 + Number(m[3]) : 0;
  }

  /**
   * 依日期由舊到新（使用者 2026-12-15 指定）。沒有日期的項目跟著鄰近的報告走：
   * 短的（像「Image:」小標題）跟下一份，其他跟上一份；整組都沒有日期的排最後。只調順序、不改字。
   */
  function sortByDate(items) {
    if (items.length < 2) return items;
    const groups = [];
    let carry = [];
    items.forEach((t, i) => {
      const d = firstDate(t);
      if (d) { groups.push({ d, items: [...carry, t] }); carry = []; return; }
      const prev = groups[groups.length - 1];
      if (t.length > 20 && prev && !carry.length) prev.items.push(t);
      else carry.push(t);
      if (i === items.length - 1 && carry.length) {
        if (prev) prev.items.push(...carry);
        else groups.push({ d: 0, items: carry });
      }
    });
    const key = (g) => g.d || Infinity;
    return groups.map((g, i) => ({ g, i }))
      .sort((a, b) => (key(a.g) === key(b.g) ? a.i - b.i : key(a.g) === Infinity ? 1 : key(b.g) === Infinity ? -1 : key(a.g) - key(b.g)))
      .flatMap((x) => x.g.items);
  }

  /**
   * 把 Summary 裡某一段換成新內容（展示模式修改用）。只動該段，其他行原樣保留。
   * 原本是「標題: 內容」一行且新內容也只有一行，就維持同一行；同一段出現兩次時合併成一段。
   * 找不到該段就加在最後。
   */
  function replaceSection(summary, key, text) {
    const title = (HEADS.find((h) => h[0] === key) || [])[1];
    if (!title) throw new Error('未知的段落：' + key);
    text = String(text || '').replace(/\r\n?/g, '\n').trim();
    const lines = String(summary || '').replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let cur = null;
    let done = false;
    for (let i = 0; i < lines.length; i++) {
      const m = HEAD_RE.exec(lines[i]);
      if (m) cur = keyOf(m[1]);
      if (cur !== key) { out.push(lines[i]); continue; }
      if (!m) continue; // 舊內容不要
      if (done) continue; // 同一段第二次出現：已合併到第一次
      done = true;
      // 段落結尾的空行保留（段與段之間的間隔）
      let j = i + 1;
      while (j < lines.length && !HEAD_RE.exec(lines[j])) j++;
      let blanks = 0;
      while (j - blanks - 1 > i && !lines[j - blanks - 1].trim()) blanks++;
      const sep = (/[:：]/.exec(lines[i].slice(lines[i].indexOf(m[1]) + m[1].length)) || [':'])[0];
      if (m[2] !== undefined && m[2] !== '' && !text.includes('\n')) out.push(lines[i].replace(/[:：].*$/, sep + ' ' + text));
      else out.push(lines[i].replace(/[:：].*$/, '').replace(/\s+$/, '') + (/[:：]/.test(lines[i]) ? sep : ''), ...(text ? text.split('\n') : []));
      for (let k = 0; k < blanks; k++) out.push('');
    }
    if (!done) {
      while (out.length && !out[out.length - 1].trim()) out.pop();
      out.push('', title + ':', ...(text ? text.split('\n') : []));
    }
    return out.join('\n');
  }

  /** 診斷／Plan 欄原本若以「Dx:」「Plan:」開頭，改完照樣加回 */
  function withHead(old, head, text) {
    const m = new RegExp('^\\s*' + head + '\\s*[:：]?[ \\t]*(\\n?)', 'i').exec(String(old || ''));
    return m && String(old).trim() ? m[0].trim() + (m[1] ? '\n' : ' ') + String(text || '').trim() : String(text || '').trim();
  }

  /**
   * 展示模式的修改套回名單的一列。edits 的鍵：dx、plan、presentation、pe、exam（Summary 裡的段落）、
   * raw（找不到段落標題時的整段 Summary）、intent、vs。回傳要寫回 Excel 的欄位值。
   */
  function applyEdits(p, edits) {
    const out = {};
    let summary = String(p.summary || '');
    const s = parseSummary(summary);
    for (const [k, v] of Object.entries(edits)) {
      if (k === 'raw') summary = String(v || '').trim();
      else if (k === 'dx' || k === 'plan') {
        out[k] = withHead(p[k], k === 'dx' ? 'Dx' : 'Plan', v);
        if (s.ok && s[k]) summary = replaceSection(summary, k, v); // Summary 裡也有這段就一起改，兩邊一致
      } else if (['presentation', 'pe', 'exam'].includes(k)) summary = replaceSection(summary, k, v);
      else if (k === 'intent' || k === 'vs') out[k] = String(v || '').trim();
    }
    if (summary !== String(p.summary || '')) out.summary = summary;
    return out;
  }

  // ---------------------------------------------------------------- 修改處標紅（展示模式改過的字）
  // 紅字以私用區字元包起來：RED_ON … RED_OFF；只存在 p.marked（顯示與寫 Excel 用），p 的欄位本身永遠是純文字
  const RED_ON = '';
  const RED_OFF = '';
  const plainOf = (s) => String(s || '').replace(/[]/g, '');
  /** 有標記的文字 → [{ text, red }] */
  function redSegments(marked) {
    const out = [];
    let red = false;
    for (const part of String(marked || '').split(/([])/)) {
      if (part === RED_ON) red = true;
      else if (part === RED_OFF) red = false;
      else if (part) out.push({ text: part, red });
    }
    return out;
  }
  /** 每個字是否紅字 → 有標記的文字（標記不跨行，段落標題的偵測不受影響）；沒有紅字回傳 '' */
  function toMarked(chars, flags) {
    let out = '';
    let red = false;
    let any = false;
    for (let i = 0; i < chars.length; i++) {
      const want = flags[i] && chars[i] !== '\n';
      if (want !== red) { out += want ? RED_ON : RED_OFF; red = want; }
      if (want) any = true;
      out += chars[i];
    }
    if (red) out += RED_OFF;
    return any ? out : '';
  }
  const TOKEN = /[A-Za-z0-9]+(?:[.\/+~-][A-Za-z0-9]+)*|\s+|[^\sA-Za-z0-9]/g;
  /**
   * 修改前（可能已有紅字）→ 修改後：新增或改掉的字標紅，原本的紅字留著；刪掉的字不留。
   * 以字詞比對（LCS），例如 60Gy→66Gy 只紅「66Gy」。回傳有標記的文字；沒有紅字回傳 ''。
   */
  function markDiff(oldMarked, next) {
    const oldSegs = redSegments(oldMarked);
    const oldText = oldSegs.map((x) => x.text).join('');
    const oldFlags = oldSegs.flatMap((x) => Array.from(x.text, () => x.red));
    const a = oldText.match(TOKEN) || [];
    const b = String(next || '').match(TOKEN) || [];
    // 頭尾相同的部分先略過，比對量小很多
    let pre = 0;
    while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++;
    let suf = 0;
    while (suf < a.length - pre && suf < b.length - pre && a[a.length - 1 - suf] === b[b.length - 1 - suf]) suf++;
    const A = a.slice(pre, a.length - suf), B = b.slice(pre, b.length - suf);
    const n = A.length, m = B.length;
    const dp = new Uint32Array((n + 1) * (m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
      dp[i * (m + 1) + j] = A[i] === B[j] ? dp[(i + 1) * (m + 1) + j + 1] + 1 : Math.max(dp[(i + 1) * (m + 1) + j], dp[i * (m + 1) + j + 1]);
    }
    // 新文字每個 token 對到舊文字的哪個 token（-1 = 新增）
    const from = new Array(b.length).fill(-1);
    for (let k = 0; k < pre; k++) from[k] = k;
    for (let k = 0; k < suf; k++) from[b.length - 1 - k] = a.length - 1 - k;
    for (let i = 0, j = 0; i < n && j < m;) {
      if (A[i] === B[j]) { from[pre + j] = pre + i; i++; j++; } else if (dp[(i + 1) * (m + 1) + j] >= dp[i * (m + 1) + j + 1]) i++; else j++;
    }
    const start = [];
    for (let k = 0, pos = 0; k < a.length; k++) { start.push(pos); pos += a[k].length; }
    const chars = [];
    const flags = [];
    b.forEach((tok, k) => {
      const o = from[k];
      for (let c = 0; c < tok.length; c++) {
        chars.push(tok[c]);
        flags.push(o >= 0 ? oldFlags[start[o] + c] : /^\s+$/.test(tok) ? null : true);
      }
    });
    // 只有刪除（舊字有被刪、沒有新增任何字）：標記看不出改過 → 整個欄位改成紅字（使用者指定）
    const kept = new Set(from.filter((o) => o >= 0));
    const deleted = a.some((tok, k) => !/^\s+$/.test(tok) && !kept.has(k));
    const added = b.some((tok, k) => from[k] < 0 && !/^\s+$/.test(tok));
    if (deleted && !added) return toMarked(chars, chars.map(() => true));
    // 新增的空白：前後都是紅字才紅（「+ SV」連成一段）
    for (let i = 0; i < flags.length; i++) if (flags[i] === null) { let j = i; while (j < flags.length && flags[j] === null) j++; const v = i > 0 && flags[i - 1] === true && flags[j] === true; for (; i < j; i++) flags[i] = v; i--; }
    return toMarked(chars, flags);
  }

  /** 名單抽屜裡顯示的一行簡短診斷 */
  const shortDx = (dx) => String(dx || '').split('\n').map((x) => x.trim()).find(Boolean) || '';

  return { maskName, parseSummary, historyExtras, ecogOf, examItems, sortByDate, replaceSection, applyEdits, view, shortDx, markDiff, redSegments, plainOf, RED_ON, RED_OFF };
});
