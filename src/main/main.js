'use strict';
/*
 * Electron 主程序
 * 隱私設計：
 *  - 封鎖畫面發出的所有 http/https/ws 請求（只載入本機檔案）
 *  - LLM 請求由主程序代發，且只允許 localhost
 *  - 只把「設定」寫入硬碟；病歷內容只有在使用者按下「下載」或「匯出 Excel」時才會寫檔
 *  - 關閉拼字檢查（Windows 版 Chromium 拼字檢查會下載字典）
 */
const { app, BrowserWindow, ipcMain, dialog, clipboard, session, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs/promises');
const LocalLLM = require('../shared/llm.js');
const Ollama = require('./ollama.js');
const Xlsx = require('./xlsx.js');
const RtCodes = require('../shared/codes.js');

app.commandLine.appendSwitch('disable-features', 'SpellcheckService,AutofillServerCommunication');

// 畫面回報的「還沒存的內容」（只有一行說明文字，例如「整理中名單 2 位還沒匯出」，不含病歷內容）
let unsavedText = '';
ipcMain.on('unsaved:set', (e, t) => { unsavedText = String(t || '').slice(0, 500); });
const configPath = () => path.join(app.getPath('userData'), 'config.json');

async function readConfig() {
  try {
    return JSON.parse(await fs.readFile(configPath(), 'utf8'));
  } catch (e) {
    return null;
  }
}

async function writeConfig(cfg) {
  const file = configPath();
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  await fs.writeFile(tmp, JSON.stringify(cfg, null, 2), 'utf8');
  await fs.rename(tmp, file);
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 900,
    minHeight: 600,
    title: '病歷整理工具',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      devTools: !app.isPackaged,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  // 有內容還沒存就要關閉（名單沒匯出、展示名單的修改沒另存、正在整理的病歷沒加入名單）
  win.webContents.on('will-prevent-unload', (e) => {
    const choice = dialog.showMessageBoxSync(win, {
      type: 'warning', buttons: ['回去', '不存，直接關閉'], defaultId: 0, cancelId: 0,
      message: '還有內容沒有存起來',
      detail: (unsavedText ? unsavedText + '\n\n' : '可能是：Excel 名單還沒匯出、展示名單的修改還沒另存，或正在整理的病歷還沒加入名單。') + '這些只在記憶體中，關閉後就會消失。',
    });
    if (choice === 1) e.preventDefault();
  });
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
}

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    { role: 'editMenu' },
    {
      label: '檢視',
      submenu: [
        { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' },
        { type: 'separator' }, { role: 'togglefullscreen' },
        ...(app.isPackaged ? [] : [{ type: 'separator' }, { role: 'reload' }, { role: 'toggleDevTools' }]),
      ],
    },
    { role: 'windowMenu' },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
  const ses = session.defaultSession;
  // 畫面不得連到任何網路位址（包含本機 http）；LLM 由主程序代發
  ses.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    (details, cb) => cb({ cancel: true })
  );
  ses.setPermissionRequestHandler((wc, permission, cb) => cb(false));

  ipcMain.handle('config:load', () => readConfig());
  ipcMain.handle('config:save', async (e, cfg) => {
    await writeConfig(cfg);
    return { ok: true };
  });
  ipcMain.handle('config:path', () => configPath());

  ipcMain.handle('file:saveText', async (e, { defaultName, content }) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const r = await dialog.showSaveDialog(win, {
      defaultPath: path.join(app.getPath('documents'), defaultName || 'output.txt'),
      filters: defaultName && defaultName.endsWith('.json')
        ? [{ name: 'JSON', extensions: ['json'] }]
        : [{ name: '文字檔', extensions: ['txt'] }],
    });
    if (r.canceled || !r.filePath) return { saved: false };
    await fs.writeFile(r.filePath, content, 'utf8');
    return { saved: true, path: r.filePath };
  });

  // 名單匯出：append = 選一份既有 Excel 接著加；一律另存，不會默默改掉原檔
  const result = (fn) => async (e, req) => {
    try { return { ok: true, value: await fn(BrowserWindow.fromWebContents(e.sender), req) }; }
    catch (err) {
      const busy = err && ['EBUSY', 'EPERM', 'EACCES'].includes(err.code);
      return { ok: false, error: busy ? '無法寫入檔案，可能正在 Excel 中開啟，請關閉後再試' : String((err && err.message) || err) };
    }
  };
  ipcMain.handle('xlsx:export', result(async (win, { rows, append, defaultName }) => {
    const filters = [{ name: 'Excel 活頁簿', extensions: ['xlsx'] }];
    let source = null;
    let defaultPath = path.join(app.getPath('documents'), path.basename(defaultName));
    if (append) {
      const o = await dialog.showOpenDialog(win, { title: '選擇要接著加的名單', properties: ['openFile'], filters });
      if (o.canceled) return { saved: false };
      source = await fs.readFile(o.filePaths[0]);
      defaultPath = o.filePaths[0].replace(/\.xlsx$/i, '') + '_更新.xlsx';
      const have = new Set((await Xlsx.existingMrns(source)).map((x) => x.replace(/^0+/, '')));
      const dup = rows.filter((r) => r.mrn && have.has(r.mrn.replace(/^0+/, '')));
      if (dup.length) {
        const c = await dialog.showMessageBox(win, {
          type: 'question', buttons: ['取消', '仍要加入'], defaultId: 0, cancelId: 0,
          message: '這份 Excel 已經有 ' + dup.length + ' 位相同病歷號的病人', detail: dup.map((r) => r.name + '（' + r.mrn + '）').join('、'),
        });
        if (c.response !== 1) return { saved: false };
      }
    }
    const { buffer, grouped } = await Xlsx.addPatients(source, rows);
    const s = await dialog.showSaveDialog(win, { title: '儲存名單', defaultPath, filters });
    if (s.canceled || !s.filePath) return { saved: false };
    await fs.writeFile(s.filePath, buffer);
    return { saved: true, path: s.filePath, grouped };
  }));
  // 展示模式修改後另存：一定跳出存檔視窗由使用者選位置；先確認是名單格式才寫
  ipcMain.handle('xlsx:saveEdited', result(async (win, { defaultName, bytes }) => {
    const buf = Buffer.from(bytes);
    await Xlsx.open(buf);
    const s = await dialog.showSaveDialog(win, {
      title: '另存修改後的名單',
      defaultPath: path.join(app.getPath('documents'), path.basename(String(defaultName || '名單_修改.xlsx'))),
      filters: [{ name: 'Excel 活頁簿', extensions: ['xlsx'] }],
    });
    if (s.canceled || !s.filePath) return { saved: false };
    await fs.writeFile(s.filePath, buf);
    return { saved: true, path: s.filePath };
  }));
  // 只開 NCCN 網站，用系統瀏覽器；網址固定，不帶病人資料
  ipcMain.handle('nccn:open', result(async (win, url) => {
    if (!RtCodes.isNccnUrl(url)) throw new Error('只能開啟 https://www.nccn.org');
    await shell.openExternal(url);
  }));

  // OAR／Toxicity／MO 分頁的實證來源連結：只開 https，用系統瀏覽器；網址來自參考資料，不帶病人資料
  ipcMain.handle('link:open', result(async (win, url) => {
    let u;
    try { u = new URL(String(url || '')); } catch (e) { throw new Error('網址格式錯誤'); }
    if (u.protocol !== 'https:' || u.username || u.password) throw new Error('只能開啟 https 網址');
    await shell.openExternal(u.href);
  }));

  ipcMain.handle('clipboard:write', (e, text) => {
    clipboard.writeText(String(text || ''));
    return true;
  });

  ipcMain.handle('llm:detect', async (e, req) => {
    try {
      const items = await LocalLLM.detect({ ...req, fetchImpl: fetch });
      return { ok: true, items };
    } catch (err) {
      return { ok: false, error: err && err.name === 'TimeoutError' ? 'LLM 逾時' : String((err && err.message) || err) };
    }
  });

  // 下列連線只在使用者勾選 LLM 輔助時發生，且不含病歷內容
  const wrap = (fn) => async (e, req) => {
    try { return { ok: true, value: await fn(req || {}, e) }; }
    catch (err) { return { ok: false, error: String((err && err.message) || err) }; }
  };
  let pullAbort = null;
  ipcMain.handle('llm:status', wrap((req) => Ollama.status(req)));
  ipcMain.handle('llm:plan', wrap((req) => Ollama.plan(req)));
  ipcMain.handle('llm:disableCloud', wrap(({ url }) => Ollama.disableCloud({ url })));
  ipcMain.handle('llm:openDownloadPage', wrap(() => shell.openExternal('https://ollama.com/download')));
  ipcMain.handle('llm:cancelPull', wrap(() => { if (pullAbort) pullAbort.abort(); }));
  // 下載類工作：一次一個、可取消、回報進度
  const task = (fn) => wrap(async (req, e) => {
    if (pullAbort) throw new Error('已有下載正在進行');
    pullAbort = new AbortController();
    let last = 0;
    try {
      await fn({ ...req, signal: pullAbort.signal, onProgress: (p) => {
        const now = Date.now();
        if (now - last < 250 && p.completed < p.total) return;
        last = now;
        if (!e.sender.isDestroyed()) e.sender.send('llm:progress', p);
      } });
    } finally {
      pullAbort = null;
    }
  });
  ipcMain.handle('llm:pull', task((req) => Ollama.pull(req)));
  ipcMain.handle('llm:installOllama', task((req) => Ollama.installOllama(req)));

  buildMenu();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => app.quit());

app.on('before-quit', () => {
  // 清掉 Chromium 快取，不留任何畫面暫存
  session.defaultSession.clearCache().catch(() => {});
});
