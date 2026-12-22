/*
 * 由 Exam（已去識別化的報告文字）推測 Dx、分期與 Plan，並列出每一項的依據。
 * 只供參考：結果不寫進輸出，使用者按「帶入」才會填到 Dx。
 * 純函式，瀏覽器與 Node 共用（UMD）。不連網、不用 LLM。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./staging.js'), require('./codes.js'), require('./clip.js'));
  else root.ExamInfer = factory(root.Staging, root.RtCodes, root.ReportClip);
})(typeof self !== 'undefined' ? self : this, function (Staging, RtCodes, ReportClip) {
  'use strict';

  // 原發部位：[比對, Dx 用詞, 成對器官（要寫側別）]；由上往下，愈具體的愈前面
  const ORGANS = [
    [/\bbase of (?:the )?tongue\b|\bBOT\b/i, 'base of tongue', false],
    [/\btonsil/i, 'tonsillar', true],
    [/oropharyn/i, 'oropharyngeal', false],
    [/nasophar/i, 'nasopharyngeal', false],
    [/hypophar|pyriform|piriform|postcricoid/i, 'hypopharyngeal', false],
    [/supraglott|epiglott/i, 'supraglottic', false],
    [/laryn|\bglott|vocal cord/i, 'laryngeal', false],
    [/\bparotid/i, 'parotid gland', true],
    [/submandibular gland/i, 'submandibular gland', true],
    [/\btongue\b/i, 'tongue', false],
    [/\bbuccal/i, 'buccal', true],
    [/gingiv/i, 'gingival', false],
    [/oral cavity|floor of (?:the )?mouth|mouth floor|retromolar|hard palate/i, 'oral cavity', false],
    [/maxillary sinus/i, 'maxillary sinus', true],
    [/nasal cavity|ethmoid|sinonasal/i, 'sinonasal', false],
    [/thyroid/i, 'thyroid', false],
    [/\bbreast\b|乳房/i, 'breast', true],
    [/\blung\b|pulmonary|bronch/i, 'lung', true],
    [/thym/i, 'thymic', false],
    [/esophag/i, 'esophageal', false],
    [/\bstomach\b|gastric/i, 'gastric', false],
    [/\brect(?:um|al)\b|rectosigmoid/i, 'rectal', false],
    [/\bcolon\b|\bsigmoid\b|\bc(?:a)?ecum\b/i, 'colon', false],
    [/\banus\b|\banal canal\b/i, 'anal', false],
    [/pancrea/i, 'pancreatic', false],
    [/\bprostat/i, 'prostate', false],
    [/urinary bladder|\bbladder\b/i, 'bladder', false],
    [/\bkidney\b|\brenal\b/i, 'renal', true],
    [/\btest(?:is|icular)\b/i, 'testicular', true],
    [/\bpenile\b|\bpenis\b/i, 'penile', false],
    [/\bcervix\b|uterine cervix|cervical (?:squamous|adeno|carcinoma|cancer)/i, 'cervical', false],
    [/endometri|uterine corpus|corpus uteri|\buterus\b/i, 'endometrial', false],
    [/\bovar/i, 'ovarian', true],
    [/\bvulva/i, 'vulvar', false],
    [/\bvagina/i, 'vaginal', false],
  ];

  // 組織型態：[比對, Dx 用詞, 已含部位（不再加部位）]
  const HISTOLOGY = [
    [/invasive ductal carcinoma|infiltrating ductal carcinoma|invasive (?:breast )?carcinoma of no special type|\bIDC\b/i, 'invasive ductal carcinoma'],
    [/invasive lobular carcinoma|\bILC\b/i, 'invasive lobular carcinoma'],
    [/ductal carcinoma in situ|\bDCIS\b/i, 'ductal carcinoma in situ (DCIS)'],
    [/lymphoepithelial carcinoma/i, 'lymphoepithelial carcinoma'],
    [/(?<!non-?)small cell (?:lung )?(?:carcinoma|cancer)/i, 'small cell carcinoma'],
    [/non-?keratinizing (?:squamous cell )?carcinoma/i, 'non-keratinizing carcinoma'],
    [/squamous cell carcinoma|\bSCC\b/i, 'squamous cell carcinoma'],
    [/urothelial carcinoma/i, 'urothelial carcinoma'],
    [/hepatocellular carcinoma|\bHCC\b/i, 'hepatocellular carcinoma', true],
    [/cholangiocarcinoma/i, 'cholangiocarcinoma', true],
    [/papillary (?:thyroid )?carcinoma/i, 'papillary carcinoma'],
    [/follicular (?:thyroid )?carcinoma/i, 'follicular carcinoma'],
    [/medullary (?:thyroid )?carcinoma/i, 'medullary carcinoma'],
    [/anaplastic (?:thyroid )?carcinoma/i, 'anaplastic carcinoma'],
    [/adenoid cystic carcinoma/i, 'adenoid cystic carcinoma'],
    [/mucoepidermoid carcinoma/i, 'mucoepidermoid carcinoma'],
    [/salivary duct carcinoma/i, 'salivary duct carcinoma'],
    [/acinic cell carcinoma/i, 'acinic cell carcinoma'],
    [/signet[- ]ring cell/i, 'signet ring cell carcinoma'],
    [/endometrioid (?:adeno)?carcinoma/i, 'endometrioid adenocarcinoma'],
    [/(?:high[- ]grade )?serous (?:adeno)?carcinoma/i, 'serous carcinoma'],
    [/clear cell (?:renal cell )?carcinoma/i, 'clear cell carcinoma'],
    [/renal cell carcinoma|\bRCC\b/i, 'renal cell carcinoma'],
    [/mucinous adenocarcinoma/i, 'mucinous adenocarcinoma'],
    [/acinar adenocarcinoma|adenocarcinoma/i, 'adenocarcinoma'],
    [/neuroendocrine (?:carcinoma|tumou?r)/i, 'neuroendocrine carcinoma'],
    [/melanoma/i, 'melanoma'],
    [/glioblastoma/i, 'glioblastoma', true],
    [/oligodendroglioma/i, 'oligodendroglioma', true],
    [/astrocytoma/i, 'astrocytoma', true],
    [/meningioma/i, 'meningioma', true],
    [/diffuse large B[- ]cell lymphoma|\bDLBCL\b/i, 'diffuse large B-cell lymphoma', true],
    [/follicular lymphoma/i, 'follicular lymphoma', true],
    [/(?<!non[- ])hodgkin(?:'s)? lymphoma/i, 'Hodgkin lymphoma', true],
    [/\blymphoma\b/i, 'lymphoma', true],
    [/plasmacytoma/i, 'plasmacytoma', true],
    [/multiple myeloma/i, 'multiple myeloma', true],
    [/seminoma/i, 'seminoma'],
    [/thymoma/i, 'thymoma', true],
    [/mesothelioma/i, 'mesothelioma'],
    [/\b\w*sarcoma\b/i, ''], // 用原文的字，例如 leiomyosarcoma
    [/\bcarcinoma\b/i, 'carcinoma'],
  ];
  // 這些字後面接的組織型態不算（「no residual carcinoma」「negative for malignancy」「exclusion of metastatic SCC」）
  const NEGATED = /\b(?:no|not|without|negative for|free of|absence of|exclusion of|exclude[ds]?|rule out|r\/o|ruled out|history of|hx of|uninvolved by|not involved by|clear of|away from|distance from)\b[^.;\n]{0,40}$/i;
  // 分期定義、摘要表的欄位名（「Distant Metastasis (pM) pMb: Blank」）不是發現
  const DEFINITION = /\((?:y?[pc])?[TNM]\)|\by?p[TNM][bx]\b|^\W*(?:Primary Tumou?r|Regional Lymph Nodes|Distant Metasta\w*)\b/i;
  const DISTANT = /\b(?:bone|osseous|skeletal|liver|hepatic|lung|pulmonary|brain|adrenal|peritone\w*|pleural|distant|vertebral|spinal)\s+metasta\w*|\bmetasta\w*\s+(?:to|in|of|at)\s+(?:the\s+)?(?:\w+\s+)?(?:bones?|liver|lungs?|brain|adrenals?|spine|vertebra\w*|peritone\w*|pleura)/i;
  const TNM = /(?<![A-Za-z])(yp|yc|rp|p|c)?T(is|x|X|[0-4](?:mi|[a-d])?)\s*(?:\([^)]*\))?\s*N([0-3xX](?:mi|[a-c])?)\s*(?:\([^)]*\))?\s*(?:M([01xXb](?:[a-d])?))?/;
  const GLEASON = /Gleason(?:'s)?\s*(?:score|sum|grade)?\s*[:：]?\s*([1-5])\s*\+\s*([1-5])/i;
  // 檢驗報告的 PSA 與數值常在不同行（ITEM … PSA／RESULT: 12.3）
  const PSA = /(?<![a-z])PSA(?!\s*(?:ratio|density|velocity|%|\/))\b[^\d]{0,60}?(\d+(?:\.\d+)?)/gi;
  const SIDE = /\b(left|right|bilateral|lt\.?|rt\.?)\b|([左右])側?/i;

  const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const snip = (s) => { const t = clean(s); return t.length > 160 ? t.slice(0, 157) + '…' : t; };
  const kindOf = (r) => (/病理|patholog/i.test(r.name || '') || /病理報告|病理編號|\bspecimens?\b[^.\n]*\bsubmitted|^\s*MICROSCOPIC/im.test(r.text) ? 'path'
    : /檢驗|\bITEM\b/i.test(r.name || '') ? 'lab' : 'img');
  const srcOf = (r) => clean([r.date, r.name || ({ path: '病理', img: '影像', lab: '檢驗' }[r.kind])].filter(Boolean).join(' '));
  const sizeCm = (s) => {
    const m = /(\d+(?:\.\d+)?)\s*(?:x\s*(\d+(?:\.\d+)?)\s*)?(?:x\s*(\d+(?:\.\d+)?)\s*)?(cm|mm)\b/i.exec(s);
    if (!m) return null;
    const v = Math.max(...[m[1], m[2], m[3]].filter(Boolean).map(Number));
    return m[4].toLowerCase() === 'mm' ? v / 10 : v;
  };

  /** 一行裡的組織型態；rank 愈小愈具體（只寫 carcinoma 的排最後） */
  function findHistology(line) {
    if (DEFINITION.test(line)) return null;
    for (const [i, [re, word, own]] of HISTOLOGY.entries()) {
      const m = re.exec(line);
      if (!m || NEGATED.test(line.slice(0, m.index))) continue;
      return { word: word || m[0].toLowerCase(), own: !!own, at: m.index, rank: i === HISTOLOGY.length - 1 ? 1 : 0 };
    }
    return null;
  }
  const findOrgan = (line) => { for (const o of ORGANS) if (o[0].test(line)) return o; return null; };
  function sideOf(line) {
    const m = SIDE.exec(line);
    if (!m) return '';
    const v = (m[1] || m[2]).toLowerCase();
    return /^(?:left|lt|左)/.test(v) ? 'Left' : /^(?:right|rt|右)/.test(v) ? 'Right' : 'Bilateral';
  }
  /** 代碼不在這個癌別的選項裡：試著去掉字尾（T1a → T1）；都不行回傳 '' */
  function fit(code, opts) {
    const list = (opts || []).map((o) => o[0]);
    for (let c = code; c.length >= 2; c = c.slice(0, -1)) if (list.includes(c)) return c;
    return '';
  }

  /**
   * 攝護腺用的 PSA（取最早的一次）與 Gleason（取最高的）；整理頁「Exam 有抓到就帶入 Dx」也用這個
   * @returns { psa: {v, r, l, n} | null, gleason: {v, r, l} | null }
   */
  function labs(reports) {
    const list = (reports || []).filter((r) => r && clean(r.text));
    const lines = (r) => String(r.text).split('\n').map(clean).filter(Boolean);
    const psas = [];
    for (const r of list) {
      const t = lines(r).join('\n');
      for (const m of t.matchAll(PSA)) if (!/free\s*$/i.test(t.slice(Math.max(0, m.index - 8), m.index))) psas.push({ r, l: t.slice(m.index, m.index + m[0].length).replace(/\n/g, ' '), v: m[1] });
    }
    psas.sort((a, b) => String(a.r.date || '9').localeCompare(String(b.r.date || '9')));
    let best = null;
    for (const r of list) for (const l of lines(r)) { const m = GLEASON.exec(l); if (m && (!best || +m[1] + +m[2] > best.s || (+m[1] + +m[2] === best.s && +m[1] > best.a))) best = { r, l, a: +m[1], b: +m[2], s: +m[1] + +m[2] }; }
    return {
      psa: psas[0] ? { ...psas[0], n: psas.length } : null,
      gleason: best ? { v: best.a + '+' + best.b, r: best.r, l: best.l } : null,
    };
  }

  /**
   * @param reports [{ text: 遮蔽後全文, name: 裁切規則名, date, kept: 保留的行（可省略） }]
   * @param opts { sites: 分期表, codes: 代碼表 }
   * @returns { dx, base, site, sel, res, findings: [{key,label,value,how,src,snippet}], plans, warnings }
   */
  function infer(reports, opts) {
    const o = opts || {};
    const sites = o.sites || Staging.sitesOf('');
    const list = (reports || []).filter((r) => r && clean(r.text)).map((r) => ({ ...r, kind: kindOf(r) }));
    const out = { dx: '', base: '', site: null, sel: null, res: null, findings: [], plans: [], warnings: [] };
    if (!list.length) return out;
    const add = (key, label, value, how, r, line) => out.findings.push({ key, label, value, how, src: srcOf(r), snippet: snip(line) });
    const lines = (r) => String(r.text).split('\n').map(clean).filter(Boolean);
    // 病理優先（手術病理在切片之前），其次影像
    const order = [...list].sort((a, b) => ({ path: 0, img: 1, lab: 2 }[a.kind] - { path: 0, img: 1, lab: 2 }[b.kind]));

    // ---- 原發部位與組織型態：病理診斷段（保留的行）優先 ----
    let hist = null;
    let organ = null;
    for (const r of order) {
      const ls = r.kept && r.kept.length ? [...r.kept.map(clean), ...lines(r)] : lines(r);
      for (const l of ls) {
        if (/^\W*(?:clinical (?:history|information|data|diagnosis)|indications?|history|reason)\b/i.test(l)) continue; // 開單理由是臨床猜測
        const h = findHistology(l);
        if (!h || (hist && h.rank >= hist.rank)) continue;
        hist = { ...h, r, line: l };
        const g = findOrgan(l.slice(0, h.at + 80));
        if (g) organ = { o: g, r, line: l };
        if (!h.rank) break;
      }
      if (hist && (r.kind === 'path' || organ || hist.own)) break; // 病理找到就不看影像
    }
    if (!organ) {
      // 部位：同一份報告裡的診斷行優先
      const src = hist ? [hist.r, ...order.filter((r) => r !== hist.r)] : order;
      for (const r of src) { for (const l of (r.kept && r.kept.length ? r.kept : lines(r))) { const g = !DEFINITION.test(l) && findOrgan(l); if (g) { organ = { o: g, r, line: clean(l) }; break; } } if (organ) break; }
    }
    if (hist) add('histology', '組織型態', hist.word, '明寫', hist.r, hist.line);
    let side = '';
    if (organ) {
      add('organ', '原發部位', organ.o[1], '明寫', organ.r, organ.line);
      if (organ.o[2]) {
        side = sideOf(organ.line);
        if (side) add('side', '側別', side, '明寫', organ.r, organ.line);
        else out.warnings.push('找不到側別（left／right），請自行補上');
      }
    }
    // p16／HPV：口咽癌要分 HPV 相關與否
    let p16 = '';
    for (const r of order) for (const l of lines(r)) {
      if (p16) break;
      const m = /\bp16\b[^.\n]{0,30}?(\(\s*[+-]\s*\)|positive|negative|\+|-)/i.exec(l) || /\bHPV\b[^.\n]{0,20}?(positive|negative|detected|not detected)/i.exec(l);
      if (m) { p16 = /neg|not|-/.test(m[1]) ? 'negative' : 'positive'; add('p16', 'p16／HPV', p16, '明寫', r, l); }
    }
    const organWord = organ ? organ.o[1] : '';
    // 沒有組織型態時，要有「cancer／malignancy」且沒被否定，才用部位寫成「… cancer」
    const cancerWord = !hist && !!organ && (list.some((r) => lines(r).some((l) => { const m = /\b(?:cancer|malignan\w*|ca)\b/i.exec(l); return m && findOrgan(l) && !NEGATED.test(l.slice(0, m.index)); }))
      || (organ.r.kind === 'path' && (TNM.test(organ.r.text) || /\bresidual (?:carcinoma|tumou?r|cancer)\b/i.test(organ.r.text)))); // 手術病理寫了 pTNM 或「no residual carcinoma」：已知是癌
    const base = hist ? clean([side, hist.own ? '' : organWord, hist.word].join(' ')) : cancerWord ? clean(side + ' ' + organWord + ' cancer') : '';
    out.base = base ? base[0].toUpperCase() + base.slice(1) + (p16 && /oropharyn|tonsil|base of tongue/i.test(base) ? ', p16-' + p16 : '') : '';
    if (!out.base) out.findings = out.findings.filter((f) => !['organ', 'side'].includes(f.key)); // 只有部位（例如「No active lung lesion」）不算
    const site = out.base ? Staging.guessSite(out.base, sites) : null;
    out.site = site;

    // ---- TNM：病理明寫的 pTNM／ypTNM 優先，其次影像或其他報告寫的 cTNM ----
    const sel = {};
    let tnm = null;
    for (const r of order) for (const l of lines(r)) {
      if (tnm && tnm.r.kind === 'path') break;
      const m = TNM.exec(l);
      if (!m) continue;
      const pre = (m[1] || (r.kind === 'path' ? 'p' : 'c')).toLowerCase();
      if (!tnm || (r.kind === 'path' && tnm.r.kind !== 'path')) tnm = { m, pre, r, line: l };
    }
    const post = list.some((r) => r.kind === 'path' && /\b\w*(?:ectomy|dissection|resection|excision)\b/i.test(r.text));
    const neo = list.some((r) => /\b(?:post[- ]?neoadjuvant|after neoadjuvant|treatment effect|tumou?r regression|regression grade|residual cancer burden|ypT)/i.test(r.text));
    sel.prefix = tnm ? (tnm.pre === 'p' && neo ? 'yp' : tnm.pre) : post ? (neo ? 'yp' : 'p') : 'c';
    const cols = site && site.t ? Staging.colsOf(site, sel.prefix) : [];
    const optsOf = (k) => (cols.find((c) => c.key === k) || {}).opts;
    /** 報告寫的代碼在分期表要再細分時（例如 V9 肺癌 N2 → N2a／N2b）講明，不自己挑 */
    const fitW = (code, k) => {
      const v = fit(code, optsOf(k));
      if (v) return v;
      const subs = (optsOf(k) || []).map((x) => x[0]).filter((x) => x.startsWith(code) && x !== code);
      if (subs.length) out.warnings.push('報告寫 ' + code + '，' + ((site && site.edition) || '') + ' 分期表要再細分（' + subs.join('／') + '），請在分期視窗勾選');
      return '';
    };
    if (tnm && site && site.t) {
      const [, , t, n, mm] = tnm.m;
      const T = fitW('T' + t, 't');
      const N = fitW('N' + n.replace(/X/, 'x'), 'n');
      if (T) { sel.t = T; add('t', 'T', sel.prefix + T, '明寫', tnm.r, tnm.line); }
      if (N) { sel.n = N; add('n', 'N', sel.prefix + N, '明寫', tnm.r, tnm.line); }
      if (mm && /^[01]/.test(mm)) { sel.m = fitW('M' + mm, 'm'); if (sel.m) add('m', 'M', sel.m, '明寫', tnm.r, tnm.line); }
      if (tnm.pre === 'p' && neo) out.warnings.push('報告寫 pTNM，但有前導性治療的字眼，已改用 ypTNM，請確認');
    }
    // ---- 沒寫 TNM 時，由病理摘要表推估（只做定義單純的幾種） ----
    const path = list.filter((r) => r.kind === 'path');
    if (site && site.t && /^y?p$/.test(sel.prefix) && path.length) {
      const pl = path.flatMap((r) => lines(r).map((l) => ({ r, l })));
      const find = (re) => pl.find((x) => re.test(x.l));
      if (!sel.t && ['breast', 'salivary', 'lung'].includes(site.id)) {
        const sz = find(/^\W*(?:(?:invasive )?tumou?r size|size of (?:the )?(?:invasive )?tumou?r|greatest dimension)\b[^:：\n]*[:：]?.*\d/i);
        const cm = sz && sizeCm(sz.l.replace(/^[^:：]*[:：]/, ''));
        if (cm) {
          let T = '';
          if (site.id === 'breast') T = cm <= 0.1 ? 'T1mi' : cm <= 0.5 ? 'T1a' : cm <= 1 ? 'T1b' : cm <= 2 ? 'T1c' : cm <= 5 ? 'T2' : 'T3';
          if (site.id === 'salivary') {
            T = cm > 4 ? 'T3' : cm > 2 ? 'T2' : 'T1';
            const ext = find(/extra[\w-]*(?: [\w-]+){0,3} (?:invasion|extension)\s*[:：]\s*(?:present|yes|identified)/i);
            if (ext && T !== 'T3') {
              add('t-ext', '腺體外侵犯', '病理有', '只在顯微鏡下看到的不算 extraparenchymal extension；臨床或肉眼可見才升為 T3', ext.r, ext.l);
              out.warnings.push('病理有腺體外侵犯：臨床或肉眼可見時 T 應為 T3（顯微鏡下才看到的不算），請確認');
            }
          }
          if (site.id === 'lung') T = cm <= 1 ? 'T1a' : cm <= 2 ? 'T1b' : cm <= 3 ? 'T1c' : cm <= 4 ? 'T2a' : cm <= 5 ? 'T2b' : cm <= 7 ? 'T3' : 'T4';
          T = fit(T, optsOf('t'));
          if (T) { sel.t = T; add('t', 'T', sel.prefix + T, '依腫瘤大小推估（' + cm + ' cm）；未計入侵犯範圍，請核對', sz.r, sz.l); }
        }
      }
      if (!sel.n) {
        // 淋巴結：取總計那行（「Lymph nodes: Negative for metastasis (0/12)」「total lymph node: 0/14」）
        // 每行取「total」後面的分數，沒有就取最後一個；全部報告取總數最大的那行
        let pick = null;
        for (const x of pl) {
          if (!/\b(?:total (?:lymph )?nodes?|lymph nodes?|LNs?)\b/i.test(x.l)) continue;
          const fr = [...x.l.matchAll(/(\d+)\s*\/\s*(\d+)(?![\d/])/g)];
          if (!fr.length) continue;
          const t = /\btotal\b/i.exec(x.l);
          const f = (t && fr.find((m) => m.index > t.index)) || fr[fr.length - 1];
          const v = { ...x, pos: Number(f[1]), all: Number(f[2]) };
          if (v.pos <= v.all && (!pick || v.all > pick.all)) pick = v;
        }
        if (pick) {
          const pos = pick.pos;
          let N = '';
          if (pos === 0) N = 'N0';
          else if (site.id === 'breast') N = pos <= 3 ? 'N1a' : pos <= 9 ? 'N2a' : 'N3a';
          else if (site.id === 'colorectal') N = pos === 1 ? 'N1a' : pos <= 3 ? 'N1b' : pos <= 6 ? 'N2a' : 'N2b';
          else if (site.id === 'stomach') N = pos <= 2 ? 'N1' : pos <= 6 ? 'N2' : pos <= 15 ? 'N3a' : 'N3b';
          N = fit(N, optsOf('n'));
          if (N) { sel.n = N; add('n', 'N', sel.prefix + N, '依淋巴結 ' + pos + '/' + pick.all + ' 推估' + (pos ? '；未計入 ENE、大小，請核對' : ''), pick.r, pick.l); }
          else if (pos) out.warnings.push('淋巴結 ' + pos + '/' + pick.all + ' 陽性：這個癌別的 N 要看位置或大小，請自行勾選');
        }
      }
    }
    // ---- 遠端轉移 ----
    if (site && site.t && !sel.m) {
      let pos = null, unsure = null, neg = null;
      for (const r of list) for (const l of lines(r)) {
        for (const s of l.split(/(?<=[.。;；])\s+/)) {
          if (DEFINITION.test(s)) continue;
          const hit = DISTANT.test(s) || (/metasta/i.test(s) && /whole\s*body|bone\s*scan|PET/i.test(r.text) && r.kind === 'img');
          if (!hit) continue;
          const c = ReportClip.classify(s, o.words || {});
          if (c.kind === 'positive' && !pos) pos = { r, l: s };
          else if (c.kind === 'unsure' && !unsure) unsure = { r, l: s };
          else if (c.kind === 'negative' && !neg) neg = { r, l: s };
        }
      }
      if (pos) { sel.m = fitW('M1', 'm'); add('m', 'M', 'M1', '影像描述遠端轉移' + (sel.m ? '' : '（要再細分，未計入期別）'), pos.r, pos.l); }
      else {
        sel.m = fit('M0', optsOf('m'));
        if (neg) add('m', 'M', 'M0', '報告寫沒有遠端轉移', neg.r, neg.l);
        else out.warnings.push('沒有看到遠端轉移的描述，暫以 M0 計算；未做全身評估時請改為 Mx 或自行判斷');
        if (unsure) { out.warnings.push('有不確定的轉移描述，請確認'); add('m?', 'M（不確定）', '可能轉移', '待確認', unsure.r, unsure.l); }
      }
    }
    // ---- 攝護腺：PSA（取最早的一次）、Gleason（取最高的） ----
    const lab = site && (site.extras || []).some((x) => x === 'psa' || x === 'gleason') ? labs(list) : {};
    if (lab.psa && site.extras.includes('psa')) { sel.psa = lab.psa.v; add('psa', 'iPSA', lab.psa.v, lab.psa.n > 1 ? '取最早的一次（共 ' + lab.psa.n + ' 次）' : '明寫', lab.psa.r, lab.psa.l); }
    if (lab.gleason && site.extras.includes('gleason')) { sel.gleason = lab.gleason.v; add('gleason', 'Gleason', sel.gleason, '取最高的一個', lab.gleason.r, lab.gleason.l); }
    // ---- 乳癌 grade／ER／PR／HER2：用分期表同一套判讀 ----
    if (site && cols.some((c) => c.marker)) {
      const ptext = path.map((r) => r.text).join('\n');
      const got = Staging.readDx(ptext, site);
      for (const c of cols.filter((x) => x.marker)) {
        if (!got[c.key]) continue;
        sel[c.key] = got[c.key];
        const r = path.find((x) => Staging.readDx(x.text, site)[c.key]);
        const l = r && lines(r).find((x) => Staging.readDx(x, site)[c.key]);
        add(c.key, c.title, got[c.key], '明寫', r || path[0], l || '');
      }
    }
    out.sel = sel;
    // ---- 期別與 Dx ----
    if (site && !site.none && site.t) {
      const r = Staging.computeStage(site, sel);
      const k = Staging.computeRisk(site, sel);
      const g = Staging.computePrognostic(site, sel);
      out.res = { stage: r.stage, need: r.need, risk: k.risk, riskNeed: k.need, prog: g.stage, progLabel: g.label, progNeed: g.need };
      if (sel.t && sel.n && sel.m) {
        const ex = site.extras || [];
        const s2 = { ...sel, psa: ex.includes('psa') ? sel.psa || '' : '', gleason: ex.includes('gleason') ? sel.gleason || '' : '' };
        out.dx = Staging.applyToDx(out.base, site, s2, out.res);
        if (!r.stage) out.warnings.push(r.need.length ? '期別：缺 ' + r.need.join('、') : '期別：此組合不在表上');
        if (g.label && !g.stage && g.need.length) out.warnings.push('預後分期：缺 ' + g.need.join('、'));
        if (k.need.length && sel.n === 'N0' && sel.m === 'M0') out.warnings.push('風險分組：缺 ' + k.need.join('、'));
      } else {
        // TNM 不完整：至少把 iPSA／GS 帶進 Dx（分期視窗會讀回來，再勾 T／N）
        const ex = site.extras || [];
        out.dx = Staging.addLabs(out.base, { psa: ex.includes('psa') ? sel.psa : '', gleason: ex.includes('gleason') ? sel.gleason : '' });
        out.warnings.push('讀不到完整的 TNM（' + ['t', 'n', 'm'].filter((x) => !sel[x]).map((x) => x.toUpperCase()).join('、') + '），請用分期視窗勾選');
      }
    } else {
      out.dx = out.base;
      if (site && !site.t && !site.none) out.warnings.push('這個癌別用 ' + (site.edition || '其他') + ' 分期，請用分期視窗勾選');
    }
    if (!out.base) out.warnings.push('Exam 裡找不到明確的組織型態或原發部位');
    // ---- Plan：依推測的 Dx 查代碼表 ----
    if (out.dx && o.codes) {
      const timing = /^y?p$/.test(sel.prefix) && post ? 'a' : '';
      const { items } = RtCodes.suggest(out.dx, o.codes, { timing, intent: '' });
      out.plans = items.filter((x) => x.stageOk !== false && x.timingOk !== false).slice(0, 3)
        .map((x) => ({ code: x.code.code, name: x.code.name, regimen: RtCodes.regimens(x.code.plan)[0] || '', stageOk: x.stageOk, timingOk: x.timingOk }));
      out.timing = timing;
    }
    return out;
  }

  return { infer, labs, ORGANS, HISTOLOGY };
});
