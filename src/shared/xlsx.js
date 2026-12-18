/*
 * 把病人列寫進「新治療病人名單」Excel（桌面版與網頁版共用）。
 * 直接修改工作表 XML，其他內容（格式、欄寬、其他工作表）原封不動；不需要額外套件。
 * 壓縮由呼叫端提供 codec = { inflate(bytes), deflate(bytes) }（可回傳 Promise）：
 * Node 用 zlib，瀏覽器用 CompressionStream。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Xlsx = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FIRST = 3; // 資料從第 3 列開始
  const HEADERS = { date: '日期', mrn: '病歷號碼', name: '姓名', vs: 'VS', icd9: 'ICD9', icd10: 'ICD10', age: 'Age', prm: 'PRM', summary: 'Summary', dx: '診斷', plan: 'Plan', intent: 'Intent', by: '整理', sex: '性別' };
  // 0.9.0 才加的欄位：舊名單沒有也能讀；匯出時自動補在第一個空欄
  const OPTIONAL = ['sex'];
  const enc = (s) => new TextEncoder().encode(s);
  const dec = (b) => new TextDecoder('utf-8').decode(b);

  // ---------------------------------------------------------------- zip
  const CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(b) {
    let c = 0xffffffff;
    for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  async function unzip(bytes, codec) {
    const buf = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const u32 = (p) => dv.getUint32(p, true);
    const u16 = (p) => dv.getUint16(p, true);
    let e = buf.length - 22;
    while (e >= 0 && u32(e) !== 0x06054b50) e--;
    if (e < 0) throw new Error('不是有效的 .xlsx 檔（可能是舊版 .xls，或有密碼保護）');
    const out = new Map();
    let p = u32(e + 16);
    for (let i = u16(e + 10); i > 0; i--) {
      if (p + 46 > buf.length || u32(p) !== 0x02014b50) throw new Error('Excel 檔案損壞');
      const method = u16(p + 10);
      const size = u32(p + 20);
      const n = u16(p + 28);
      const name = dec(buf.subarray(p + 46, p + 46 + n));
      const local = u32(p + 42);
      const start = local + 30 + u16(local + 26) + u16(local + 28);
      const raw = buf.slice(start, start + size);
      if (method !== 0 && method !== 8) throw new Error('不支援的 Excel 壓縮格式');
      if (!name.endsWith('/')) out.set(name, method ? new Uint8Array(await codec.inflate(raw)) : raw);
      p += 46 + n + u16(p + 30) + u16(p + 32);
    }
    return out;
  }

  async function zip(files, codec) {
    const parts = [];
    const central = [];
    let offset = 0;
    for (const [name, data] of files) {
      const nb = enc(name);
      const comp = new Uint8Array(await codec.deflate(data));
      const h = new Uint8Array(26);
      const v = new DataView(h.buffer);
      v.setUint16(0, 20, true);
      v.setUint16(2, 0x800, true); // UTF-8 檔名
      v.setUint16(4, 8, true);
      v.setUint16(8, 0x21, true); // 1980-01-01
      v.setUint32(10, crc32(data), true);
      v.setUint32(14, comp.length, true);
      v.setUint32(18, data.length, true);
      v.setUint16(22, nb.length, true);
      parts.push(new Uint8Array([0x50, 0x4b, 3, 4]), h, nb, comp);
      const tail = new Uint8Array(14);
      new DataView(tail.buffer).setUint32(10, offset, true);
      central.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0]), h, tail, nb);
      offset += 30 + nb.length + comp.length;
    }
    const cdLen = central.reduce((n, x) => n + x.length, 0);
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.size, true);
    ev.setUint16(10, files.size, true);
    ev.setUint32(12, cdLen, true);
    ev.setUint32(16, offset, true);
    const all = [...parts, ...central, end];
    const out = new Uint8Array(all.reduce((n, x) => n + x.length, 0));
    let o = 0;
    for (const x of all) { out.set(x, o); o += x.length; }
    return out;
  }

  // ---------------------------------------------------------------- xml
  const esc = (s) => String(s).replace(/\r\n?/g, '\n').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f￾￿]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const unesc = (s) => s.replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const attr = (tag, n) => { const m = new RegExp('(?:^|\\s)' + n + '="([^"]*)"').exec(tag); return m ? unesc(m[1]) : ''; };
  const textOf = (xml) => [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => unesc(m[1])).join('');

  // 紅字：與 present.js 的 RED_ON／RED_OFF 相同
  const RED_ON = '\uE000';
  const RED_OFF = '\uE001';
  const isRed = (rPr) => /<color\s[^>]*rgb="(?:FF)?FF0000"/i.test(rPr || '');
  function markedOf(xml) {
    const runs = [...String(xml || '').replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<r>([\s\S]*?)<\/r>/g)];
    if (!runs.some((r) => isRed((/<rPr>([\s\S]*?)<\/rPr>/.exec(r[1]) || [])[1]))) return '';
    return runs.map((r) => {
      const t = textOf(r[1]);
      return isRed((/<rPr>([\s\S]*?)<\/rPr>/.exec(r[1]) || [])[1]) ? t.split('\n').map((x) => (x ? RED_ON + x + RED_OFF : x)).join('\n') : t;
    }).join('').trim();
  }
  /** 儲存格格式（s）的字型 → rich text run 的 rPr 內容；red = 改成紅色 */
  function runProps(b, s, red) {
    if (!b.fontCache) {
      const st = b.files.has('xl/styles.xml') ? dec(b.files.get('xl/styles.xml')) : '';
      const xfs = [...((/<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(st) || [])[1] || '').matchAll(/<xf\b([^>]*?)(?:\/>|>[\s\S]*?<\/xf>)/g)].map((m) => +attr(m[1], 'fontId') || 0);
      const fonts = [...((/<fonts[^>]*>([\s\S]*?)<\/fonts>/.exec(st) || [])[1] || '').matchAll(/<font\b[^>]*?(?:\/>|>([\s\S]*?)<\/font>)/g)].map((m) => m[1] || '');
      b.fontCache = { xfs, fonts };
    }
    const f = b.fontCache.fonts[b.fontCache.xfs[+s || 0] || 0] || '';
    const tags = {};
    for (const m of f.matchAll(/<(\w+)\b[^>]*\/>/g)) tags[m[1]] = m[0];
    if (tags.name) tags.rFont = tags.name.replace('<name', '<rFont');
    if (red) tags.color = '<color rgb="FFFF0000"/>';
    return ['rFont', 'charset', 'family', 'b', 'i', 'strike', 'outline', 'shadow', 'condense', 'extend', 'color', 'sz', 'u', 'vertAlign', 'scheme'].map((k) => tags[k] || '').join('');
  }

  /** 同一欄往下填的「共用公式」展開成一般公式，之後才能移動列；其他形式保留（addPatients 會改為接在最後） */
  function unshare(rows) {
    const cells = [...rows.values()].flatMap((r) => [...r.cells].map(([col, c]) => ({ n: r.n, col, c })));
    const masters = new Map();
    for (const x of cells) {
      const m = /<f\s([^>]*t="shared"[^>]*)>([\s\S]+?)<\/f>/.exec(x.c.body);
      if (m) masters.set(attr(m[1], 'si'), { ...x, f: unesc(m[2]) });
    }
    const members = cells.map((x) => ({ ...x, si: (/<f\s[^>]*t="shared"[^>]*>/.exec(x.c.body) || [''])[0] })).filter((x) => x.si);
    if (members.some((x) => { const m = masters.get(attr(x.si, 'si')); return !m || m.col !== x.col; })) return;
    for (const x of members) {
      const m = masters.get(attr(x.si, 'si'));
      const f = m.f.replace(/"[^"]*"|(\$?[A-Z]{1,3})(\d+)\b(?!\()/g, (s, c, n) => (c ? c + (+n + x.n - m.n) : s));
      x.c.body = x.c.body.replace(/<f\s[^>]*?(?:\/>|>[\s\S]*?<\/f>)/, () => '<f>' + esc(f) + '</f>');
    }
  }

  /** 從解壓後的檔案找到名單工作表並解析各列 */
  function parse(files) {
    const get = (n) => (files.has(n) ? dec(files.get(n)) : '');
    const wb = get('xl/workbook.xml');
    const rels = get('xl/_rels/workbook.xml.rels');
    const sharedXml = [...get('xl/sharedStrings.xml').matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>|<si\s*\/>/g)].map((m) => m[1] || '');
    const shared = sharedXml.map(textOf);
    // 儲存格裡的紅字（rich text 的紅色 run）→ 有標記的文字；沒有紅字回傳 ''
    const marked = (c) => {
      if (!c) return '';
      let xml = '';
      if (attr(c.attrs, 't') === 'inlineStr') xml = c.body;
      else if (attr(c.attrs, 't') === 's') { const v = /<v[^>]*>([\s\S]*?)<\/v>/.exec(c.body); xml = v ? sharedXml[+v[1]] || '' : ''; }
      return markedOf(xml);
    };
    const value = (c) => {
      if (!c) return '';
      if (attr(c.attrs, 't') === 'inlineStr') return textOf(c.body);
      const v = /<v[^>]*>([\s\S]*?)<\/v>/.exec(c.body);
      if (!v) return '';
      return attr(c.attrs, 't') === 's' ? shared[+v[1]] || '' : unesc(v[1]);
    };
    for (const s of wb.matchAll(/<sheet\s([^>]*)\/?>/g)) {
      const rel = [...rels.matchAll(/<Relationship\s([^>]*)\/?>/g)].find((r) => attr(r[1], 'Id') === attr(s[1], 'r:id'));
      if (!rel) continue;
      const target = attr(rel[1], 'Target');
      const file = target.startsWith('/') ? target.slice(1) : 'xl/' + target;
      const xml = get(file);
      const sd = /<sheetData>([\s\S]*)<\/sheetData>/.exec(xml);
      if (!sd) continue;
      const rows = new Map();
      for (const r of sd[1].matchAll(/<row\s([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
        const cells = new Map();
        for (const c of (r[2] || '').matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
          cells.set(attr(c[1], 'r').replace(/\d+/g, ''), { attrs: c[1], body: c[2] || '' });
        }
        rows.set(+attr(r[1], 'r'), { n: +attr(r[1], 'r'), attrs: r[1], cells });
      }
      const head = rows.get(FIRST - 1);
      if (!head) continue;
      const cols = {};
      for (const [k, title] of Object.entries(HEADERS)) for (const [col, c] of head.cells) if (value(c).trim() === title) cols[k] = col;
      if (!cols.mrn || !cols.summary) continue;
      const lost = Object.keys(HEADERS).filter((k) => !cols[k] && !OPTIONAL.includes(k));
      if (lost.length) throw new Error('名單工作表缺少欄位：' + lost.map((k) => HEADERS[k]).join('、'));
      unshare(rows);
      const hasData = (r) => !!r && Object.values(cols).some((col) => value(r.cells.get(col)).trim());
      return { files, file, xml, rows, cols, value, marked, hasData, sheetName: attr(s[1], 'name'), wb, rels };
    }
    throw new Error('這不是「新治療病人名單」格式：第 2 列找不到「病歷號碼」「Summary」等標題');
  }

  /** 檔案裡已有的病歷號 */
  async function existingMrns(bytes, codec) {
    const b = await open(bytes, codec);
    return [...b.rows.values()].filter((r) => r.n >= FIRST).map((r) => b.value(b.rows.get(r.n).cells.get(b.cols.mrn)).trim()).filter(Boolean);
  }

  const serial = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 864e5) : null;
  };
  const isNum = (s) => /^(?:0|[1-9]\d{0,14})$/.test(s); // 開頭是 0 的病歷號保留為文字
  const colNo = (c) => [...c].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0);
  const move = (f, from, to) => f.replace(/"[^"]*"|(\$?[A-Z]{1,3}\$?)(\d+)\b(?!\()/g, (m, c, n) => (c && +n === from ? c + to : m));

  function render(r, n) {
    const attrs = r.attrs.replace(/(^|\s)r="\d+"/, '$1r="' + n + '"').replace(/\s*\/$/, '');
    const cells = [...r.cells].sort((a, b) => colNo(a[0]) - colNo(b[0])).map(([col, c]) => {
      const a = c.attrs.replace(/(^|\s)r="[A-Z]+\d+"/, '$1r="' + col + n + '"');
      const body = n === r.n ? c.body : c.body.replace(/(<f[^>]*>)([\s\S]*?)(<\/f>)/g, (m, x, f, y) => x + esc(move(unesc(f), r.n, n)) + y);
      return body ? '<c ' + a + '>' + body + '</c>' : '<c ' + a + '/>';
    });
    return '<row ' + attrs + '>' + cells.join('') + '</row>';
  }

  /** 以 model 列的格式建立新的一列 */
  function makeRow(b, model, p) {
    const cells = new Map();
    for (const [col, c] of model.cells) {
      const s = attr(c.attrs, 's');
      const f = /<f>([\s\S]*?)<\/f>/.exec(c.body); // 例如 T 欄的合併公式；清掉舊的計算結果
      cells.set(col, { attrs: 'r="' + col + model.n + '"' + (s ? ' s="' + s + '"' : ''), body: f ? f[0] : '' });
    }
    for (const k of Object.keys(HEADERS)) putCell(b, cells, model.n, k, p[k]);
    return { n: model.n, attrs: model.attrs.replace(/\s*thick(?:Bot|Top)="1"/g, ''), cells };
  }

  /** 把欄位 k 的值寫進這一列（沿用原儲存格格式；日期、純數字的病歷號／ICD9／年齡存成數字） */
  function putCell(b, cells, n, k, v, marked) {
    v = String(v == null ? '' : v).trim();
    const col = b.cols[k];
    if (!col) return;
    const s = attr((cells.get(col) || cells.get(b.cols.by) || { attrs: '' }).attrs, 's');
    const base = 'r="' + col + n + '"' + (s ? ' s="' + s + '"' : '');
    const num = k === 'date' ? serial(v) : ['mrn', 'icd9', 'age'].includes(k) && isNum(v) ? v : null;
    if (v.length > 32767) throw new Error('「' + HEADERS[k] + '」超過 Excel 單格上限（32767 字）');
    if (!v) cells.set(col, { attrs: base, body: '' });
    else if (num != null) cells.set(col, { attrs: base, body: '<v>' + num + '</v>' });
    else if (marked && marked.includes(RED_ON) && marked.replace(/[\uE000\uE001]/g, '').trim() === v) {
      // 展示模式改過的字存成紅色（rich text），其他字沿用儲存格字型
      const runs = [];
      let red = false;
      for (const part of marked.trim().split(/([\uE000\uE001])/)) {
        if (part === RED_ON) red = true;
        else if (part === RED_OFF) red = false;
        else if (part) runs.push('<r><rPr>' + runProps(b, s, red) + '</rPr><t xml:space="preserve">' + esc(part) + '</t></r>');
      }
      cells.set(col, { attrs: base + ' t="inlineStr"', body: '<is>' + runs.join('') + '</is>' });
    } else cells.set(col, { attrs: base + ' t="inlineStr"', body: '<is><t xml:space="preserve">' + esc(v) + '</t></is>' });
  }

  /** 寫回工作表並讓 Excel 開啟時重算公式（舊的計算順序檔刪除後 Excel 會自動重建） */
  function finish(b, xml) {
    b.files.set(b.file, enc(xml));
    const calc = /<calcPr\b[^>]*>/.test(b.wb) ? b.wb.replace(/<calcPr\b(?![^>]*fullCalcOnLoad)/, '<calcPr fullCalcOnLoad="1"') : b.wb;
    b.files.set('xl/workbook.xml', enc(calc));
    if (b.files.delete('xl/calcChain.xml')) {
      b.files.set('xl/_rels/workbook.xml.rels', enc(b.rels.replace(/<Relationship\s[^>]*calcChain[^>]*\/>/, '')));
      const ct = dec(b.files.get('[Content_Types].xml'));
      b.files.set('[Content_Types].xml', enc(ct.replace(/<Override\s[^>]*calcChain[^>]*\/>/, '')));
    }
  }

  /**
   * 展示模式修改後另存：只改指定列的指定欄位，列的位置、其他儲存格與格式都不動。
   * @param edits [{ row: 列號（readPatients 給的 row）, values: { dx, plan, summary, intent, … } }]
   */
  async function updatePatients(bytes, edits, codec) {
    const b = await open(bytes, codec);
    for (const { row, values, marked } of edits) {
      const r = b.rows.get(row);
      if (!r || !b.hasData(r)) throw new Error('名單第 ' + row + ' 列找不到病人資料，檔案可能已被改過');
      for (const [k, v] of Object.entries(values)) {
        if (!HEADERS[k]) continue;
        if (!b.cols[k]) {
          if (!OPTIONAL.includes(k) || !String(v || '').trim()) continue;
          addMissingColumns(b);
        }
        putCell(b, r.cells, r.n, k, v, marked && marked[k]);
      }
    }
    const body = [...b.rows.values()].sort((x, y) => x.n - y.n).map((r) => render(r, r.n)).join('');
    finish(b, b.xml.replace(/<sheetData>[\s\S]*<\/sheetData>/, () => '<sheetData>' + body + '</sheetData>'));
    return { buffer: await zip(b.files, codec) };
  }

  const colName = (n) => { let s = ''; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };

  /** 舊名單缺少的選用欄位（例如性別）：標題補在標題列右邊第一個整欄空白的欄，格式照「整理」欄 */
  function addMissingColumns(b) {
    const head = b.rows.get(FIRST - 1);
    const used = new Set([...b.rows.values()].flatMap((r) => [...r.cells].filter(([, c]) => c.body).map(([col]) => col)));
    let n = Math.max(...Object.values(b.cols).map(colNo));
    for (const k of OPTIONAL) {
      if (b.cols[k]) continue;
      do n++; while (used.has(colName(n)));
      const col = colName(n);
      const s = attr((head.cells.get(b.cols.by) || { attrs: '' }).attrs, 's');
      head.cells.set(col, { attrs: 'r="' + col + (FIRST - 1) + '"' + (s ? ' s="' + s + '"' : '') + ' t="inlineStr"', body: '<is><t>' + esc(HEADERS[k]) + '</t></is>' });
      used.add(col);
      b.cols[k] = col;
      // 欄寬：只在沒有任何 <col> 涵蓋、且可以接在最後時才加，避免打亂既有設定
      b.xml = b.xml.replace(/<cols>([\s\S]*?)<\/cols>/, (m, inner) => {
        const last = Math.max(0, ...[...inner.matchAll(/\smax="(\d+)"/g)].map((x) => +x[1]));
        return last < n ? '<cols>' + inner + '<col min="' + n + '" max="' + n + '" width="6" customWidth="1"/></cols>' : m;
      });
    }
  }

  /** Excel 日期序號 → YYYY-MM-DD；其他文字原樣 */
  const isoDate = (v) => {
    if (!/^\d{4,6}(?:\.\d+)?$/.test(v)) return v;
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(+v) * 864e5);
    return d.toISOString().slice(0, 10);
  };

  /**
   * 讀出名單裡的病人（展示用，不改檔案）。Palliation 分隔列以下、或 Intent 以 P 開頭者標為緩和。
   * @returns { sheetName, hasSex, patients: [{ row, date, mrn, name, vs, icd9, icd10, age, prm, summary, dx, plan, intent, by, sex, palliative }] }
   */
  async function readPatients(bytes, codec) {
    const b = await open(bytes, codec);
    const patients = [];
    let below = false;
    for (const n of [...b.rows.keys()].filter((x) => x >= FIRST).sort((x, y) => x - y)) {
      const r = b.rows.get(n);
      if (!b.hasData(r)) {
        if (/palliat/i.test(b.value(r.cells.get('A')))) below = true;
        continue;
      }
      const p = { row: n };
      for (const k of Object.keys(HEADERS)) p[k] = b.cols[k] ? b.value(r.cells.get(b.cols[k])).trim() : '';
      // 之前存過的紅字（展示模式改過的地方）
      for (const k of Object.keys(HEADERS)) { const m = b.cols[k] && b.marked(r.cells.get(b.cols[k])); if (m) (p.marked = p.marked || {})[k] = m; }
      p.date = isoDate(p.date);
      p.below = below; // 在 Palliation 分隔列下方
      p.palliative = below || /^p/i.test(p.intent);
      patients.push(p);
    }
    return { sheetName: b.sheetName, hasSex: !!b.cols.sex, patients };
  }

  /** 打開活頁簿，找到名單工作表並解析各列 */
  async function open(bytes, codec) {
    return parse(await unzip(bytes, codec));
  }

  /**
   * @param buf 既有檔案；null = 用空白範本
   * 根治性排在分隔列（A 欄寫 Palliation）上方，緩和性（Intent 以 P 開頭）排在下方；沒有分隔列就依序接在最後
   */
  async function addPatients(bytes, patients, codec, isTemplate) {
    const b = await open(bytes, codec);
    addMissingColumns(b);
    const buf = !isTemplate;
    const max = Math.max(FIRST, ...b.rows.keys());
    const list = [];
    for (let n = FIRST; n <= max; n++) list.push(b.rows.get(n) || { n, attrs: 'r="' + n + '"', cells: new Map() });

    const data = list.filter(b.hasData);
    const isSep = (r) => !b.hasData(r) && /palliat/i.test(b.value(r.cells.get('A')));
    const sep = list.findIndex((r, i) => isSep(r));
    // 下方有合併儲存格等會受列位移影響的內容時，不在中間插入，一律接在最後
    const tail = b.xml.slice(b.xml.indexOf('</sheetData>'));
    const refs = [...tail.matchAll(/\b(?:ref|sqref)="([^"]*)"/g)].some((m) => (m[1].match(/\d+/g) || []).some((x) => +x >= FIRST));
    const name = b.sheetName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const refRe = new RegExp("(?<![A-Za-z0-9_])'?" + name + "'?!\\$?[A-Z]+\\$?(\\d+)(?::\\$?[A-Z]+\\$?(\\d+))?", 'g');
    const others = [...b.files].some(([n, d]) => /^xl\/(worksheets\/sheet|workbook\.xml)/.test(n) && n !== b.file &&
      [...unesc(dec(d)).matchAll(refRe)].some((m) => Math.max(+m[1], +(m[2] || 0)) >= FIRST + sep));
    const sharedF = [...b.rows.values()].some((r) => [...r.cells.values()].some((c) => /<f[^>]*t="(?:shared|array)"/.test(c.body)));
    const canInsert = sep >= 0 && !refs && !others && !sharedF;

    const modelFor = (i) => (data.length ? list.slice(0, i).reverse().find(b.hasData) || data[0] : list[0]);
    const insert = (at, people) => {
      if (!people.length) return;
      const model = modelFor(at) || list[0];
      // 先用掉緊鄰的空白列，再插入
      let free = 0;
      while (free < people.length && list[at + free] && !b.hasData(list[at + free]) && at + free !== list.indexOf(sepRow)) free++;
      list.splice(at, free, ...people.map((p) => makeRow(b, model, p)));
    };
    const sepRow = canInsert ? list[sep] : null;
    const pal = (p) => /^p/i.test(p.intent || '');
    const lastData = () => list.reduce((x, r, i) => (b.hasData(r) ? i : x), -1);
    if (canInsert) {
      insert(Math.max(lastData(), list.indexOf(sepRow)) + 1, patients.filter(pal));
      let at = list.indexOf(sepRow);
      while (at > 0 && !b.hasData(list[at - 1])) at--;
      insert(at, patients.filter((p) => !pal(p)));
    } else insert(lastData() + 1, patients);

    // 範本的空白示範列不留在成品裡
    const final = buf ? list : list.filter((r) => b.hasData(r) || r === sepRow);
    const before = [...b.rows.values()].filter((r) => r.n < FIRST).map((r) => render(r, r.n));
    const body = [...before, ...final.map((r, i) => (r.cells.size || b.rows.has(r.n) ? render(r, FIRST + i) : ''))].join('');
    let xml = b.xml.replace(/<sheetData>[\s\S]*<\/sheetData>/, () => '<sheetData>' + body + '</sheetData>');
    const right = [...b.rows.values()].flatMap((r) => [...r.cells.keys()]).reduce((x, c) => (colNo(c) > colNo(x) ? c : x), 'A');
    xml = xml.replace(/<dimension ref="([A-Z]+\d+):([A-Z]+)\d+"\/>/, (m, a, c) => '<dimension ref="' + a + ':' + (colNo(right) > colNo(c) ? right : c) + (FIRST - 1 + final.length) + '"/>');
    finish(b, xml);
    return { buffer: await zip(b.files, codec), grouped: canInsert };
  }


  /** 瀏覽器（與 Node 18+）內建的壓縮串流 */
  const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
  const streamCodec = {
    inflate: (b) => pipe(b, new DecompressionStream('deflate-raw')),
    deflate: (b) => pipe(b, new CompressionStream('deflate-raw')),
  };

  return { addPatients, updatePatients, existingMrns, readPatients, open, HEADERS, streamCodec };
});
