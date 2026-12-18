'use strict';
const { contextBridge, ipcRenderer } = require('electron');

async function call(channel, req) {
  const r = await ipcRenderer.invoke(channel, req);
  if (!r.ok) throw new Error(r.error);
  return r.value;
}

contextBridge.exposeInMainWorld('medApi', {
  loadConfig: () => ipcRenderer.invoke('config:load'),
  saveConfig: (cfg) => ipcRenderer.invoke('config:save', cfg),
  configPath: () => ipcRenderer.invoke('config:path'),
  saveText: (defaultName, content) => ipcRenderer.invoke('file:saveText', { defaultName, content }),
  copyText: (text) => ipcRenderer.invoke('clipboard:write', text),
  setUnsaved: (text) => ipcRenderer.send('unsaved:set', String(text || '')),
  exportExcel: (req) => call('xlsx:export', req),
  saveXlsx: (defaultName, bytes) => call('xlsx:saveEdited', { defaultName, bytes }),
  openNccn: (url) => call('nccn:open', url),
  openLink: (url) => call('link:open', url),
  llmDetect: (req) => ipcRenderer.invoke('llm:detect', req),
  llmStatus: (req) => call('llm:status', req),
  llmPlan: (req) => call('llm:plan', req),
  llmInstallOllama: () => call('llm:installOllama'),
  llmPull: (req) => call('llm:pull', req),
  llmCancelPull: () => call('llm:cancelPull'),
  llmDisableCloud: (req) => call('llm:disableCloud', req),
  llmOpenDownloadPage: () => call('llm:openDownloadPage'),
  onLlmProgress: (cb) => {
    const h = (e, p) => cb(p);
    ipcRenderer.on('llm:progress', h);
    return () => ipcRenderer.removeListener('llm:progress', h);
  },
});
