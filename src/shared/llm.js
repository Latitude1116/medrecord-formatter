/*
 * 選用的本機 LLM 輔助偵測（Ollama /api/chat 介面）
 * 只允許 localhost / 127.0.0.1 / ::1，資料不會送到雲端。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LocalLLM = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]', '::1'];

  const SYSTEM_PROMPT = [
    '你是醫療文件去識別化助手。請找出文字中「仍可識別特定個人」的資訊，例如：人名、暱稱、身分證字號、病歷號、電話、地址、Email、出生日期、工作單位或學校名稱、車牌、帳號。',
    '已經被替換成 [標籤]（例如 [姓名]、[地址]）的部分不要再列出。',
    '不要列出：疾病、症狀、藥名、劑量、檢驗數值、醫院科別、一般日期、年齡、性別。',
    '只輸出 JSON，格式：{"items":[{"text":"與原文完全相同的字串","type":"姓名|身分證字號|病歷號|電話|地址|Email|出生日期|其他"}]}。',
    '如果沒有，輸出 {"items":[]}。',
  ].join('\n');

  function isLocalUrl(u) {
    try {
      const x = new URL(u);
      return (x.protocol === 'http:' || x.protocol === 'https:') && LOCAL_HOSTS.includes(x.hostname);
    } catch (e) {
      return false;
    }
  }

  function isCloudName(model) {
    return /[:-]cloud$/i.test(String(model).trim());
  }

  /** 長文分段送出，避免超過模型上下文而被悄悄截斷；段與段重疊，避免名字被切開 */
  function splitText(text, size, overlap) {
    size = size || 1500;
    overlap = overlap || 100;
    const out = [];
    for (let i = 0; ; i += size - overlap) {
      out.push(text.slice(i, i + size));
      if (i + size >= text.length) return out;
    }
  }

  function buildRequest(model, text) {
    return {
      model,
      stream: false,
      format: 'json',
      options: { temperature: 0, num_ctx: 4096 },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: text },
      ],
    };
  }

  /** 解析模型輸出，只保留確實出現在 sourceText 中的字串 */
  function parseResponse(data, sourceText) {
    const content = data && data.message && data.message.content;
    const bad = () => new Error('模型回覆格式無法解析，這段等於沒有檢查');
    if (!content) throw bad();
    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch (e) {
      const m = String(content).match(/\{[\s\S]*\}/);
      if (!m) throw bad();
      try { parsed = JSON.parse(m[0]); } catch (e2) { throw bad(); }
    }
    const items = Array.isArray(parsed) ? parsed : parsed && parsed.items;
    if (!Array.isArray(items)) throw bad();
    const seen = new Set();
    const out = [];
    for (const it of items) {
      const text = String((it && (it.text || it.value)) || '').trim();
      if (text.length < 2 || seen.has(text)) continue;
      if (/^\[[^\]]*\]$/.test(text)) continue; // 已是標籤
      if (sourceText && !sourceText.includes(text)) continue; // 模型幻覺
      seen.add(text);
      out.push({ text, type: String((it && it.type) || 'LLM偵測').trim() || 'LLM偵測' });
    }
    return out;
  }

  async function detect({ url, model, text, fetchImpl, timeoutMs }) {
    if (!isLocalUrl(url)) throw new Error('只允許本機 LLM 位址（localhost / 127.0.0.1），已拒絕：' + url);
    if (!model) throw new Error('尚未設定模型名稱');
    if (isCloudName(model)) throw new Error('「' + model + '」是 Ollama 雲端模型，會把內容送出電腦，已拒絕');
    const f = fetchImpl || fetch;
    const post = (path, body) => f(new URL(path, url).toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      redirect: 'error', // 不跟隨轉址，避免內容被導到外部
      signal: AbortSignal.timeout(timeoutMs || 280000),
    });

    // 送出病歷前先查模型資訊（此請求不含病歷）；雲端模型會帶有 remote_host / remote_model
    const info = await post('/api/show', { model });
    if (!info.ok) throw new Error('找不到模型「' + model + '」，請先用 ollama pull 下載（HTTP ' + info.status + '）');
    const meta = await info.json();
    if (meta.remote_host || meta.remote_model) throw new Error('「' + model + '」是雲端模型，會把內容送出電腦，已拒絕');

    const found = new Map();
    for (const chunk of splitText(text)) {
      const res = await post('/api/chat', buildRequest(model, chunk));
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error('LLM 回應錯誤 HTTP ' + res.status + '：' + body.slice(0, 200));
      }
      for (const it of parseResponse(await res.json(), chunk)) found.set(it.text, it);
    }
    return [...found.values()];
  }

  return { detect, isLocalUrl, isCloudName, splitText, parseResponse, buildRequest, SYSTEM_PROMPT };
});
