'use strict';
/*
 * Ollama 管理：檢查狀態、查模型大小與預估時間、下載模型、關閉雲端功能。
 * 這裡會連網的：plan()（向 registry.ollama.ai 查大小與測速）、Ollama 官方安裝檔（GitHub）。
 * 只送出模型名稱，不含任何病歷內容；模型本身由 Ollama 下載。
 */
const crypto = require('crypto');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { execFile, spawn } = require('child_process');
const LocalLLM = require('../shared/llm.js');

const REGISTRY = 'https://registry.ollama.ai';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function api(url, route, opts) {
  if (!LocalLLM.isLocalUrl(url)) throw new Error('只允許本機 LLM 位址（localhost / 127.0.0.1）');
  const { body, timeout, signal } = opts || {};
  return fetch(new URL(route, url).toString(), {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'error',
    signal: signal || AbortSignal.timeout(timeout || 5000),
  });
}

const isRunning = (url) => api(url, '/api/version', { timeout: 2500 }).then((r) => r.ok, () => false);

/** true = 已關閉；false = 開著；null = 這版 Ollama 無法查詢 */
async function cloudDisabled(url) {
  try {
    const r = await api(url, '/api/status');
    if (!r.ok) return null;
    const j = await r.json();
    return j.cloud ? !!j.cloud.disabled : null;
  } catch (e) {
    return null;
  }
}

async function waitUntil(fn, ms) {
  const end = Date.now() + ms;
  for (;;) {
    if (await fn()) return true;
    if (Date.now() > end) return false;
    await sleep(500);
  }
}

// ---- Ollama 應用程式（找位置、啟動、重新啟動）----
async function findApp() {
  const list = process.platform === 'darwin'
    ? ['/Applications/Ollama.app', path.join(os.homedir(), 'Applications/Ollama.app')]
    : process.platform === 'win32'
      ? [path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Ollama', 'ollama app.exe')]
      : [];
  for (const p of list) {
    try { await fs.access(p); return p; } catch (e) { /* 下一個 */ }
  }
  return null;
}

// 結束碼非 0（例如程式沒在跑）不算錯誤
const run = (cmd, args, env) => new Promise((r) => execFile(cmd, args, { windowsHide: true, env: { ...process.env, ...env } },
  (err, out, stderr) => r({ ok: !err, out: String(out || ''), err: String(stderr || (err && err.message) || '') })));

async function startApp(app) {
  if (process.platform === 'darwin') return run('/usr/bin/open', ['-g', app]);
  const child = spawn(app, [], { detached: true, stdio: 'ignore' });
  child.on('error', () => {});
  child.unref();
}

/** 只重新啟動「Ollama 應用程式」；用其他方式（brew、命令列）跑的服務不動，回傳 false */
async function restartApp(url) {
  const app = await findApp();
  if (!app) return false;
  if (process.platform === 'darwin') {
    const main = path.join(app, 'Contents/MacOS/');
    if (!(await run('/usr/bin/pgrep', ['-f', main])).ok) return false;
    await run('/usr/bin/pkill', ['-f', main]);
    await sleep(1000);
    await run('/usr/bin/pkill', ['-f', path.join(app, 'Contents/Resources/ollama')]);
  } else {
    const exe = path.basename(app);
    const list = await run('tasklist', ['/FI', 'IMAGENAME eq ' + exe, '/NH']);
    if (!list.out.toLowerCase().includes(exe)) return false;
    await run('taskkill', ['/F', '/T', '/IM', exe]);
    await run('taskkill', ['/F', '/T', '/IM', 'ollama.exe']);
  }
  await waitUntil(async () => !(await isRunning(url)), 10000);
  await startApp(app);
  return true;
}

async function status({ url, model }) {
  if (LocalLLM.isCloudName(model)) throw new Error('「' + model + '」是 Ollama 雲端模型，會把內容送出電腦，不能使用');
  let running = await isRunning(url);
  if (!running) {
    const app = await findApp();
    if (!app) return { running: false, installed: false };
    await startApp(app); // 已安裝但沒開 → 自動啟動
    running = await waitUntil(() => isRunning(url), 45000);
    if (!running) return { running: false, installed: true };
  }
  const r = await api(url, '/api/show', { body: { model } });
  if (!r.ok && r.status !== 404) throw new Error('Ollama 回應錯誤 HTTP ' + r.status);
  const meta = r.ok ? await r.json() : {};
  if (meta.remote_host || meta.remote_model) throw new Error('「' + model + '」是雲端模型，會把內容送出電腦，不能使用');
  return { running: true, installed: true, modelReady: r.ok, cloudDisabled: await cloudDisabled(url) };
}

// ---- 大小與預估時間 ----
/** 'qwen2.5:7b' → library/qwen2.5 + 7b；其他來源（hf.co/…）回傳 null */
function parseModel(model) {
  const m = /^(?:([\w.-]+)\/)?([\w.-]+)(?::([\w.-]+))?$/.exec(String(model).trim());
  return m ? { repo: (m[1] || 'library') + '/' + m[2], tag: m[3] || 'latest' } : null;
}

/** 實際下載模型檔開頭最多 3 秒／16 MB 來估速度（bytes/s） */
async function measureSpeed(blobUrl) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 8000);
  let bytes = 0;
  let start = 0;
  try {
    const r = await fetch(blobUrl, { signal: ac.signal, headers: { Range: 'bytes=0-16777215' } });
    if (!r.ok) return null;
    start = Date.now();
    for await (const chunk of r.body) {
      bytes += chunk.length;
      if (Date.now() - start > 3000 || bytes >= 16777216) break;
    }
  } catch (e) { /* 用已收到的部分估算 */ } finally {
    clearTimeout(timer);
    ac.abort();
  }
  const sec = (Date.now() - start) / 1000;
  return start && bytes > 262144 ? bytes / Math.max(sec, 0.05) : null;
}

async function plan({ model, needOllama }, registry) {
  const base = registry || REGISTRY;
  const ref = parseModel(model);
  const out = { bytes: null, speed: null, freeBytes: null, ramBytes: os.totalmem() };
  try {
    const s = await fs.statfs(os.homedir());
    out.freeBytes = s.bavail * s.bsize;
  } catch (e) { /* 查不到就不顯示 */ }
  if (needOllama) {
    const i = await installerInfo();
    out.ollama = { version: i.version, size: i.size, diskBytes: i.diskBytes };
  }
  if (!ref) return out;
  let r;
  try {
    r = await fetch(base + '/v2/' + ref.repo + '/manifests/' + ref.tag, {
      headers: { Accept: 'application/vnd.docker.distribution.manifest.v2+json' },
      signal: AbortSignal.timeout(15000),
    });
  } catch (e) {
    throw new Error('無法連上 Ollama 模型庫，下載模型需要網路');
  }
  if (r.status === 404) throw new Error('模型庫裡沒有「' + model + '」，請到設定確認模型名稱');
  if (!r.ok) throw new Error('模型庫回應錯誤 HTTP ' + r.status);
  const layers = (await r.json()).layers || [];
  if (!layers.length) return out;
  out.bytes = layers.reduce((n, l) => n + (l.size || 0), 0);
  const big = layers.reduce((a, b) => (b.size > a.size ? b : a));
  out.speed = await measureSpeed(base + '/v2/' + ref.repo + '/blobs/' + big.digest);
  return out;
}

// ---- 安裝 Ollama ----
const RELEASE_API = 'https://api.github.com/repos/ollama/ollama/releases/latest';
const ASSET_PREFIX = 'https://github.com/ollama/ollama/releases/download/';
const MAC_TEAM_ID = '3MU9H2V9Y9'; // Ollama 的 Apple 開發者 Team ID

/** 查官方最新版安裝檔。回傳 { version, name, url, size, sha256, diskBytes } */
async function installerInfo(fetchImpl) {
  const mac = process.platform === 'darwin';
  if (!mac && process.platform !== 'win32') throw new Error('這個作業系統不支援自動安裝 Ollama');
  if (mac && parseInt(os.release(), 10) < 23) throw new Error('Ollama 需要 macOS 14 以上');
  if (!mac && Number(os.release().split('.')[2]) < 19045) throw new Error('Ollama 需要 Windows 10 22H2 以上');
  let r;
  try {
    r = await (fetchImpl || fetch)(RELEASE_API, { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15000) });
  } catch (e) {
    throw new Error('無法連上 GitHub 查詢 Ollama 安裝檔');
  }
  if (!r.ok) throw new Error('查詢 Ollama 安裝檔失敗（HTTP ' + r.status + '）');
  const rel = await r.json();
  const name = mac ? 'Ollama-darwin.zip' : 'OllamaSetup.exe';
  const a = (rel.assets || []).find((x) => x.name === name);
  const sha = a && /^sha256:([0-9a-f]{64})$/.exec(a.digest || '');
  if (!sha || !String(a.browser_download_url).startsWith(ASSET_PREFIX)) throw new Error('找不到可驗證的 Ollama 官方安裝檔');
  return {
    version: rel.tag_name, name, url: a.browser_download_url, size: a.size, sha256: sha[1],
    diskBytes: mac ? a.size + 1e9 : a.size + 4e9, // 安裝檔 + 安裝後（官方文件：Windows 至少 4 GB）
  };
}

/** 下載並核對檢查碼；不符就丟出例外（呼叫端會刪除整個暫存資料夾） */
async function downloadVerified(info, file, { signal, onProgress, fetchImpl }) {
  const r = await (fetchImpl || fetch)(info.url, { signal });
  if (!r.ok) throw new Error('下載 Ollama 失敗（HTTP ' + r.status + '）');
  const hash = crypto.createHash('sha256');
  const fh = await fs.open(file, 'wx');
  let completed = 0;
  try {
    for await (const chunk of r.body) {
      hash.update(chunk);
      await fh.writeFile(chunk);
      completed += chunk.length;
      onProgress({ status: 'download', total: info.size, completed });
    }
  } finally {
    await fh.close();
  }
  if (hash.digest('hex') !== info.sha256) throw new Error('Ollama 安裝檔的檢查碼不符，已刪除，沒有安裝');
}

async function verifyMacApp(app) {
  const req = '=anchor apple generic and certificate leaf[subject.OU] = "' + MAC_TEAM_ID + '"';
  return (await run('/usr/bin/codesign', ['--verify', '--deep', '--strict', '-R' + req, app])).ok;
}

async function verifyWinExe(file) {
  const ps = "$s = Get-AuthenticodeSignature -LiteralPath $env:OLLAMA_SETUP_FILE; if ($s.Status -eq 'Valid') { $s.SignerCertificate.Subject }";
  const r = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { OLLAMA_SETUP_FILE: file });
  return r.ok && /(^|, )O=Ollama Inc\.(,|$)/m.test(r.out.trim());
}

const BAD_SIGNATURE = 'Ollama 安裝檔的數位簽章無法驗證，已刪除，沒有安裝';

/** 裝到第一個可寫入的資料夾；沒有管理者權限時用個人的 Applications */
async function installMac(zip, tmp, dirs) {
  const out = path.join(tmp, 'x');
  const un = await run('/usr/bin/ditto', ['-x', '-k', zip, out]);
  if (!un.ok) throw new Error('解壓縮 Ollama 失敗：' + un.err.slice(0, 200));
  const src = path.join(out, 'Ollama.app');
  if (!(await verifyMacApp(src))) throw new Error(BAD_SIGNATURE);
  for (const dir of dirs || ['/Applications', path.join(os.homedir(), 'Applications')]) {
    const dest = path.join(dir, 'Ollama.app');
    const part = path.join(dir, '.Ollama.app.partial');
    if (dir !== '/Applications') await fs.mkdir(dir, { recursive: true });
    if (!(await run('/usr/bin/ditto', [src, part])).ok) {
      await fs.rm(part, { recursive: true, force: true }).catch(() => {});
      continue;
    }
    try {
      await fs.rename(part, dest); // 已存在時會失敗，不覆蓋
    } catch (e) {
      await fs.rm(part, { recursive: true, force: true }).catch(() => {});
      throw new Error('無法安裝到 ' + dest + '：' + e.message);
    }
    return dest;
  }
  throw new Error('無法寫入「應用程式」資料夾，請確認權限與磁碟空間');
}

async function installWin(exe) {
  if (!(await verifyWinExe(exe))) throw new Error(BAD_SIGNATURE);
  // 只等安裝程式本身結束（exit）；Ollama 會由它啟動並繼續執行，不能等子程序
  const code = await new Promise((resolve) => {
    const c = spawn(exe, ['/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART'], { stdio: 'ignore', windowsHide: true });
    c.on('error', () => resolve(-1));
    c.on('exit', resolve);
  });
  if (code !== 0) throw new Error('Ollama 安裝程式沒有完成，可能被系統政策或防毒軟體擋下');
  const app = await findApp();
  if (!app) throw new Error('安裝程式已結束，但找不到 Ollama');
  return app;
}

async function installOllama({ signal, onProgress }) {
  if (await findApp()) return;
  const info = await installerInfo();
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'ollama-setup-'));
  try {
    const file = path.join(tmp, info.name);
    await downloadVerified(info, file, { signal, onProgress });
    signal.throwIfAborted();
    onProgress({ status: 'install', total: 0, completed: 0 }); // 之後不可取消
    await writeNoCloud(); // 第一次啟動前就關閉雲端
    if (process.platform === 'darwin') await installMac(file, tmp);
    else await installWin(file);
  } finally {
    await fs.rm(tmp, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
  }
}

// ---- 下載模型 ----
async function pull({ url, model, signal, onProgress }) {
  const r = await api(url, '/api/pull', { body: { model }, signal });
  if (!r.ok) throw new Error('下載失敗 HTTP ' + r.status + '：' + (await r.text()).slice(0, 200));
  const layers = new Map();
  let success = false;
  const handle = (line) => {
    if (!line.trim()) return;
    const j = JSON.parse(line);
    if (j.error) throw new Error('下載失敗：' + j.error);
    if (j.status === 'success') success = true;
    if (j.digest && j.total) layers.set(j.digest, { total: j.total, completed: j.completed || 0 });
    let total = 0;
    let completed = 0;
    for (const l of layers.values()) { total += l.total; completed += l.completed; }
    onProgress({ status: j.status || '', total, completed });
  };
  const dec = new TextDecoder();
  let buf = '';
  for await (const chunk of r.body) {
    buf += dec.decode(chunk, { stream: true });
    const lines = buf.split('\n');
    buf = lines.pop();
    lines.forEach(handle);
  }
  handle(buf);
  if (!success) throw new Error('下載中斷，請再試一次（會從中斷處繼續）');
}

// ---- 關閉雲端功能 ----
async function writeNoCloud(home) {
  const file = path.join(home || os.homedir(), '.ollama', 'server.json');
  let cfg = {};
  try {
    cfg = JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (e) {
    // 檔案存在但讀不懂時不覆蓋，避免毀掉使用者的設定
    if (e.code !== 'ENOENT') throw new Error('無法讀取 Ollama 設定檔 ' + file + '：' + e.message);
  }
  if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) throw new Error('Ollama 設定檔格式不符：' + file);
  if (cfg.disable_ollama_cloud === true) return;
  cfg.disable_ollama_cloud = true;
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file + '.tmp', JSON.stringify(cfg, null, 2) + '\n');
  await fs.rename(file + '.tmp', file);
}

/** 寫設定 → 重新啟動 → 向 Ollama 確認真的已關閉。回傳 { disabled, restarted } */
async function disableCloud({ url, home, restart }) {
  if ((await cloudDisabled(url)) === true) return { disabled: true, restarted: false };
  await writeNoCloud(home);
  const restarted = await (restart || restartApp)(url);
  if (restarted) await waitUntil(() => isRunning(url), 40000);
  return { disabled: await cloudDisabled(url), restarted };
}

module.exports = {
  status, plan, pull, disableCloud, installOllama,
  writeNoCloud, parseModel, installerInfo, downloadVerified, installMac, verifyMacApp, // 供測試
};
