'use strict';
const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Ollama = require('../src/main/ollama.js');

async function serve(t, handler) {
  const srv = http.createServer(handler);
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  t.after(() => { srv.closeAllConnections(); srv.close(); });
  return 'http://127.0.0.1:' + srv.address().port;
}
const tmpHome = (t) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'oll-'));
  t.after(() => fs.rmSync(d, { recursive: true }));
  return d;
};

test('模型名稱解析', () => {
  assert.deepStrictEqual(Ollama.parseModel('qwen2.5:7b'), { repo: 'library/qwen2.5', tag: '7b' });
  assert.deepStrictEqual(Ollama.parseModel('me/m'), { repo: 'me/m', tag: 'latest' });
  assert.strictEqual(Ollama.parseModel('hf.co/a/b:Q4'), null);
});

test('查大小與測速；模型不存在時報錯', async (t) => {
  const reg = await serve(t, (q, r) => {
    if (q.url === '/v2/library/m/manifests/1b') return r.end(JSON.stringify({ layers: [{ digest: 'sha256:a', size: 4e9 }, { digest: 'sha256:b', size: 100 }] }));
    if (q.url === '/v2/library/m/blobs/sha256:a') return r.end(Buffer.alloc(2e6));
    r.statusCode = 404; r.end();
  });
  const p = await Ollama.plan({ model: 'm:1b' }, reg);
  assert.strictEqual(p.bytes, 4e9 + 100);
  assert.ok(p.speed > 0 && p.freeBytes > 0);
  await assert.rejects(Ollama.plan({ model: 'none:1b' }, reg), /沒有/);
});

test('下載：進度加總、錯誤、中斷、取消', async (t) => {
  let lines;
  let hang = false;
  const url = await serve(t, (q, r) => { r.write(lines.map((l) => JSON.stringify(l)).join('\n') + '\n'); if (!hang) r.end(); });
  const seen = [];
  const run = (signal) => Ollama.pull({ url, model: 'm', signal, onProgress: (p) => seen.push(p) });
  lines = [{ status: 'pulling manifest' }, { status: 'pulling a', digest: 'a', total: 100, completed: 50 }, { status: 'pulling b', digest: 'b', total: 10, completed: 10 }, { status: 'success' }];
  await run();
  assert.deepStrictEqual([seen.at(-1).total, seen.at(-1).completed], [110, 60]);
  lines = [{ error: 'no space left' }];
  await assert.rejects(run(), /no space left/);
  lines = [{ status: 'pulling manifest' }];
  await assert.rejects(run(), /中斷/);
  hang = true;
  const ac = new AbortController();
  setTimeout(() => ac.abort(), 100);
  await assert.rejects(run(ac.signal));
});

test('關閉雲端：保留其他設定、重啟後向 Ollama 確認', async (t) => {
  const home = tmpHome(t);
  const file = path.join(home, '.ollama', 'server.json');
  fs.mkdirSync(path.dirname(file));
  fs.writeFileSync(file, '{"other":1}');
  let disabled = false; // 與真實 Ollama 相同：重啟後才會套用
  const url = await serve(t, (q, r) => r.end(JSON.stringify({ cloud: { disabled } })));
  const none = await Ollama.disableCloud({ url, home, restart: async () => false });
  assert.deepStrictEqual(none, { disabled: false, restarted: false });
  const done = await Ollama.disableCloud({ url, home, restart: async () => { disabled = JSON.parse(fs.readFileSync(file)).disable_ollama_cloud; return true; } });
  assert.deepStrictEqual(done, { disabled: true, restarted: true });
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(file)), { other: 1, disable_ollama_cloud: true });
});

test('關閉雲端：設定檔損壞時不覆蓋', async (t) => {
  const home = tmpHome(t);
  fs.mkdirSync(path.join(home, '.ollama'));
  fs.writeFileSync(path.join(home, '.ollama/server.json'), '{bad');
  await assert.rejects(Ollama.writeNoCloud(home), /無法讀取/);
  assert.strictEqual(fs.readFileSync(path.join(home, '.ollama/server.json'), 'utf8'), '{bad');
});

const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

test('安裝檔：檢查碼相符才通過，檔案內容完整', async (t) => {
  const data = crypto.randomBytes(3e6);
  const url = await serve(t, (q, r) => r.end(data));
  const dir = tmpHome(t);
  const info = { url, size: data.length, sha256: crypto.createHash('sha256').update(data).digest('hex') };
  let last;
  await Ollama.downloadVerified(info, path.join(dir, 'a'), { onProgress: (p) => { last = p; } });
  assert.ok(fs.readFileSync(path.join(dir, 'a')).equals(data));
  assert.strictEqual(last.completed, data.length);
  await assert.rejects(Ollama.downloadVerified({ ...info, sha256: '0'.repeat(64) }, path.join(dir, 'b'), { onProgress() {} }), /檢查碼/);
});

test('安裝檔資訊：沒有檢查碼或來源不是官方 GitHub 就拒絕', { skip: !['darwin', 'win32'].includes(process.platform) }, async () => {
  const rel = (o) => async () => ({ ok: true, json: async () => ({ tag_name: 'v1', assets: ['Ollama-darwin.zip', 'OllamaSetup.exe'].map((name) => ({
    name, size: 1, digest: 'sha256:' + 'a'.repeat(64), browser_download_url: 'https://github.com/ollama/ollama/releases/download/v1/' + name, ...o })) }) });
  assert.strictEqual((await Ollama.installerInfo(rel({}))).version, 'v1');
  await assert.rejects(Ollama.installerInfo(rel({ digest: null })), /可驗證/);
  await assert.rejects(Ollama.installerInfo(rel({ browser_download_url: 'https://evil.example/x' })), /可驗證/);
});

test('Mac：簽章不符的程式不會被安裝', { skip: process.platform !== 'darwin' }, async (t) => {
  const dir = tmpHome(t);
  const bin = path.join(dir, 'src/Ollama.app/Contents/MacOS');
  fs.mkdirSync(bin, { recursive: true });
  fs.writeFileSync(path.join(bin, 'Ollama'), '#!/bin/sh\n', { mode: 0o755 });
  execFileSync('/usr/bin/ditto', ['-c', '-k', '--keepParent', path.join(dir, 'src/Ollama.app'), path.join(dir, 'o.zip')]);
  const dest = path.join(dir, 'Apps');
  await assert.rejects(Ollama.installMac(path.join(dir, 'o.zip'), dir, [dest]), /簽章/);
  assert.ok(!fs.existsSync(path.join(dest, 'Ollama.app')));
});
