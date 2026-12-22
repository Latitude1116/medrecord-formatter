/*
 * 檢查報告裁切：從整份報告挑出要放進 note 的行。純函式，只依規則挑選，不改寫文字。
 * 回傳的都是「原文位置」，遮蔽後的文字由呼叫端依位置切出。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ReportClip = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DATE = String.raw`\d{3,4}[/.-]\d{1,2}[/.-]\d{1,2}(?!\d)`;
  const SPLIT = /^=+【.*(?:[\r\n]+ICD_10.*)?|^ICD_10_PCS代碼.*/gm;

  function validate(cfg) {
    const bad = [];
    const check = (name, p) => { try { if (p) new RegExp(p, 'gmi'); } catch (e) { bad.push(name + '：' + e.message); } };
    (cfg.noise || []).forEach((p) => check('一律刪除的行', p));
    for (const [k, p] of Object.entries(cfg.words || {})) check('判斷用詞 ' + k, p);
    for (const r of cfg.rules || []) {
      for (const p of [r.match, r.title, r.keepIfMissing, ...(r.keep || []), ...(r.sections || []).flatMap((s) => [s.from, s.to])]) check(r.name, p);
    }
    return bad;
  }

  const re = (p, flags) => { try { return p ? new RegExp(p, flags || 'i') : null; } catch (e) { return null; } };

  function trimRange(text, s, e) {
    while (s < e && /\s/.test(text[s])) s++;
    while (e > s && /\s/.test(text[e - 1])) e--;
    return [s, e];
  }

  /** 切成行，並把被系統折行的句子接回去（上一行夠長又沒結束，且下一行縮排，或以小寫字母、括號開頭） */
  function logicalLines(text, start, end) {
    const out = [];
    let prev = null;
    let pos = start;
    for (const raw of text.slice(start, end).split('\n')) {
      const [s, e] = trimRange(text, pos, pos + raw.length);
      if (s === e) prev = null;
      else if (prev && /^(?:\s{2,}[A-Za-z(]|[a-z(])/.test(raw) && prev.len >= 45 && !/[.:：。]$/.test(prev.last)) {
        prev.line.ranges.push([s, e]);
        prev.len = raw.length;
        prev.last = text.slice(s, e);
      } else {
        const line = { ranges: [[s, e]] };
        out.push(line);
        prev = { line, len: raw.length, last: text.slice(s, e) };
      }
      pos += raw.length + 1;
    }
    for (const l of out) l.text = l.ranges.map(([s, e]) => text.slice(s, e)).join(' ');
    return out;
  }

  /** 規則有括號群組時只留群組內的文字；折行接回的行（多段）也對回原文位置 */
  function groupRanges(line, regex) {
    const g = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : regex.flags + 'g');
    const spans = [];
    for (const m of line.text.matchAll(g)) {
      if (m[1] === undefined) return line.ranges; // 沒有括號群組：整行
      if (!m[1]) continue;
      const from = line.text.indexOf(m[1], m.index);
      spans.push([from, from + m[1].length]);
      if (!m[0]) break;
    }
    if (!spans.length) return line.ranges;
    const out = [];
    let pos = 0; // line.text 是各段以一個空格接起來
    for (const [s, e] of line.ranges) {
      for (const [from, to] of spans) {
        const a = Math.max(from, pos), b = Math.min(to, pos + (e - s));
        if (a < b) out.push([s + a - pos, s + b - pos]);
      }
      pos += e - s + 1;
    }
    return out.length ? out : line.ranges;
  }

  function findDate(text, start, end, labels) {
    for (const label of labels) {
      const m = new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*[:：]\\s*(' + DATE + ')').exec(text.slice(start, end));
      if (m) return m[1];
    }
    return '';
  }

  /**
   * 判斷一行描述：'positive' 明確陽性、'negative' 明確陰性或正常、'unsure' 其他。
   * strong = 這行有重要字眼（侵犯、轉移…）但否定範圍不明。寧可 unsure，不猜成 negative。
   */
  function classify(text, words) {
    const w = words || {};
    const has = (k, s) => { const r = re(w[k]); return !!r && r.test(s); };
    let unsure = false;
    let strong = false;
    // 先切成否定詞不會跨越的子句，再依逗號切小段；without／no 另起一段，前面的陽性不受它影響
    const clauses = String(text).split(/[.。;；](?=\s|$)|[。；]|\b(?:but|however|except|although|though|while|whereas)\b|但是?|然而/i);
    for (const clause of clauses) {
      const segs = clause.split(/[,，、]|\bwith\b(?!\s*(?:no|out)\b)|\band\b(?=\s+(?:no|without|an?|the|\d|left|right|lt|rt|multiple|several)\b)|(?<=[一-鿿])\s+(?=[一-鿿])|(?=\b(?:without|no)\b)/i).filter((x) => /[A-Za-z一-鿿]/.test(x));
      const neg = segs.map((s) => has('negative', s) && !has('uncertain', s));
      const ok = segs.map((s, i) => neg[i] || has('normal', s));
      // no A, B, or C：整串都是否定；中間夾著側別、大小等具體描述的不算
      const specific = /\b(?:left|right|lt|rt|bilateral|an?|multiple|several|[CTLS]\d+|\d+(?:\.\d+)?\s*(?:cm|mm))\b/i;
      const list = neg[0] && !segs.slice(1).some((s) => specific.test(s)) && segs.length > 1 && /^\s*(?:or|nor)\b/i.test(segs[segs.length - 1]);
      // 「A, B are normal」的 normal 管得到 A；「A, normal B」「A without B」管不到
      const covers = (s, i) => ok[i] && !/^\s*(?:no|not|without|normal|intact|clear|patent|unremarkable|preserved|symmetric(?:al)?|negative|free|absent|無|未|沒有|正常)/i.test(s);
      const leadIn = /\b(?:is|are|was|were|has|have|shows?|showed|reveals?|revealed|demonstrates?)\s*$/i; // 「There is」＋「no …」
      for (let i = 0; i < segs.length; i++) {
        if (neg[i] || (list && !has('uncertain', segs[i]))) continue;
        if (has('strong', segs[i])) {
          if (!neg.slice(0, i).some(Boolean)) return { kind: 'positive', strong: true };
          // 「no A, B invasion」：看不出 B 是否也被否定
          if (!/^\s*(?:no|without)\b/i.test(segs[i])) unsure = strong = true;
        } else if (has('weak', segs[i]) || has('uncertain', segs[i])) unsure = true;
        else if (!ok[i] && !(leadIn.test(segs[i]) && neg[i + 1]) && !segs.some((s, j) => j > i && covers(s, j))) unsure = true; // 沒有任何正常／陰性字眼
      }
    }
    return { kind: unsure ? 'unsure' : 'negative', strong };
  }

  // ---- 結論已提到的發現（conclusionOnly）：內文的陽性描述若結論都講過就不再列出 ----
  const STOP = new Set('the and with for from this that there are was were has have had its into onto over under upon than then also seen noted note show shows showed reveal reveals revealed suggest suggests suggestive compatible consistent likely about which may might could would should both side sides level levels region regions area areas part parts some other more less most'.split(' '));
  const stem = (w) => w.replace(/(?:es|s)$/, '').replace(/(?:ic|al)$/, '');
  /** 有意義的字：去掉常用字、純數字與尺寸（結論常省略大小） */
  const tokens = (t) => String(t).toLowerCase().match(/[a-z][a-z0-9-]*|[一-鿿]+/g)?.filter((w) => w.length >= 3 && !STOP.has(w)).map(stem) || [];
  // 位置與側別：內文寫了、結論沒寫 → 可能是另一處病灶，不能算講過
  const SPECIFIC = /\b(?:left|right|lt|rt|bilateral|[CTLS]\d{1,2}|segment\s*[1-8IVX]+|S[1-8])\b/gi;
  const specOf = (t) => (String(t).match(SPECIFIC) || []).map((x) => x.toLowerCase().replace(/\s+/g, '').replace(/^lt$/, 'left').replace(/^rt$/, 'right'));
  function covered(line, concl) {
    const t = tokens(line);
    if (t.length < 2) return false;
    const spec = specOf(line);
    if (spec.some((x) => !concl.spec.has(x))) return false;
    return t.filter((w) => concl.words.has(w)).length / t.length >= 0.6;
  }

  /** 沒被規則選到的行：陽性自動保留或標示待確認（review） */
  function markFindings(rule, usable, words, concl) {
    const appendix = re(words && words.appendix);
    const boiler = re(words && words.boiler);
    let inAppendix = false;
    for (const l of usable) {
      if (appendix && appendix.test(l.text)) inAppendix = true;
      if (l.keep || l.dup) continue;
      if (inAppendix || /[□■]/.test(l.text)) { // 勾選表：只看有勾的重要項目
        const ticked = (l.text.match(/■[^□■]*/g) || []).join(' ; ');
        if (ticked && classify(ticked, words).strong) l.review = true;
        continue;
      }
      if (boiler && boiler.test(l.text)) continue;
      const c = classify(l.text, words);
      if (concl) { // 只留結論：內文陽性／不確定的行，結論講過就略過（淡色、可點回），沒講過的標黃待確認
        if (c.kind === 'negative') continue;
        if (covered(l.text, concl)) l.covered = true; else l.review = true;
        continue;
      }
      if (rule.findings === 'keep' && c.kind === 'positive') l.keep = true;
      else if (rule.findings === 'strong' ? c.strong : c.kind !== 'negative') l.review = true;
    }
  }

  function clipReport(text, start, end, cfg) {
    const body = text.slice(start, end);
    const lines = logicalLines(text, start, end);
    const noise = [];
    for (const p of cfg.noise || []) {
      const r = re(p, 'gmi');
      if (r) for (const m of body.matchAll(r)) if (m[0].trim()) noise.push([start + m.index, start + m.index + m[0].length]);
    }
    for (const l of lines) l.noise = noise.some(([s, e]) => l.ranges[0][0] < e && l.ranges[0][1] > s);

    const rule = (cfg.rules || []).find((r) => r.enabled !== false && r.match && (re(r.match, 'mi') || { test: () => false }).test(body));
    if (lines.length < 3 || (!rule && !noise.length)) return null; // 手動輸入的短句不裁

    const usable = lines.filter((l) => !l.noise);
    // heading：報告裡沒有檢查名稱可挑時（例如勾選式超音波表單），規則設定的固定標題
    const item = { name: rule ? rule.name : '', heading: (rule && rule.heading) || '', full: !rule, lines };
    item.date = findDate(text, start, end, (rule && rule.dates && rule.dates.length ? rule.dates : null) || cfg.dates || []);
    // 沒有表頭、但第一行就是日期（例如自己整理過的內容）
    const lead = !item.date && usable[0] && new RegExp('^\\*?\\s*(' + DATE + ')\\s*').exec(usable[0].text);
    if (lead) {
      item.date = lead[1];
      const first = usable.shift();
      first.ranges[0] = [first.ranges[0][0] + lead[0].length, first.ranges[0][1]];
      first.keep = first.inline = true;
    }

    if (rule) {
      let hit = false;
      for (const s of rule.sections || []) {
        const from = re(s.from);
        const to = re(s.to);
        let on = !s.from;
        for (const l of usable) {
          if (from && from.test(l.text)) on = true;
          else if (on && to && to.test(l.text)) on = false;
          if (on) l.keep = l.sec = hit = true;
        }
      }
      const needSection = (rule.sections || []).length > 0;
      for (const p of rule.keep || []) {
        const r = re(p);
        if (r) for (const l of usable) if (!l.keep && r.test(l.text)) { l.keep = true; l.out = groupRanges(l, r); if (!needSection) hit = true; }
      }
      const extra = re(rule.keepIfMissing);
      if (extra && !usable.some((l) => l.keep && extra.test(l.text))) for (const l of usable) if (extra.test(l.text)) l.keep = true;
      item.full = !hit; // 找不到結論段：寧可全留，也不要漏掉
      const t = re(rule.title);
      const tl = t && usable.find((l) => t.test(l.text));
      if (tl) { tl.keep = true; tl.out = groupRanges(tl, t); tl.inline = !!rule.titleInline; }
    }
    if (item.full) for (const l of usable) l.keep = true;
    else {
      // 同一份報告重複出現的行（例如病理摘要重抄一次 Lymph node status）只留第一次，其餘裁掉（仍可點回）
      const kept = new Set();
      for (const l of usable) {
        if (!l.keep) continue;
        const k = l.text.replace(/\s+/g, ' ').trim().toLowerCase();
        if (kept.has(k) && !l.inline) { l.keep = false; l.dup = true; }
        kept.add(k);
      }
      // conclusionOnly：找到結論段時只留結論（＋標題），規則 keep 選到的內文行也改走「結論講過就略過」
      let concl = null;
      if (rule.conclusionOnly) { // 走到這裡＝有找到結論段（item.full 為 false）
        const t = re(rule.title);
        // 只動結論段之前（內文描述）的行；結論後面的附錄（例如 cTNM）照規則保留
        const first = usable.findIndex((l) => l.sec);
        for (const l of usable.slice(0, first)) if (l.keep && !l.inline && !(t && t.test(l.text))) { l.keep = false; delete l.out; }
        const text = usable.filter((l) => l.sec).map((l) => l.text).join(' ');
        concl = { words: new Set(tokens(text)), spec: new Set(specOf(text)) };
      }
      if (rule.findings) markFindings(rule, usable, cfg.words, concl);
    }
    return item;
  }

  /**
   * @param overrides { 行代號: true|false } 使用者點選的結果
   * @returns null（不需裁切）或 [{ name, date, full, lines:[{id, ranges, out, keep, review, inline, noise}] }]
   */
  function clip(text, cfg, overrides) {
    if (!cfg || cfg.enabled === false) return null;
    const starts = [...text.matchAll(SPLIT)].map((m) => m.index);
    if (!starts.length || text.slice(0, starts[0]).trim()) starts.unshift(0);
    const items = [];
    let any = false;
    starts.forEach((s, i) => {
      const e = i + 1 < starts.length ? starts[i + 1] : text.length;
      const item = clipReport(text, s, e, cfg);
      if (item) any = true;
      // 同一格混有手打短句時，短句全留
      const plain = item || { name: '', date: '', full: true, lines: logicalLines(text, s, e).map((l) => ({ ...l, keep: true })) };
      if (plain.lines.length) items.push(plain);
    });
    if (!any) return null;
    const seen = {};
    for (const [i, it] of items.entries()) for (const l of it.lines) {
      const base = i + '|' + l.text;
      seen[base] = (seen[base] || 0) + 1;
      l.id = base + '|' + seen[base];
      l.keep = !!l.keep;
      l.review = !!l.review;
      if (overrides && l.id in overrides) { l.keep = overrides[l.id]; l.review = false; }
      l.out = l.out || l.ranges;
    }
    return items;
  }

  /** 組成一項檢查的文字；slice(start, end) 由呼叫端提供遮蔽後的文字 */
  function itemText(item, slice) {
    const get = (l) => l.out.map(([s, e]) => slice(s, e)).join(' ').trim();
    const kept = item.lines.filter((l) => l.keep);
    if (!kept.length) return '';
    const head = [item.date, item.heading, ...kept.filter((l) => l.inline).map(get)].filter(Boolean).join(' ');
    return [head, ...kept.filter((l) => !l.inline).map(get)].filter(Boolean).join('\n');
  }

  return { clip, itemText, classify, validate };
});
