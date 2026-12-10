/*
 * 勾選「LLM 輔助」時的準備流程：
 * 檢查 → 詢問一次（大小、預估時間）→ 自動安裝 Ollama、下載模型、關閉雲端功能。
 * LlmSetup.ensure() 回傳 true = 可以啟用，false = 使用者取消或未完成。
 */
(function (root) {
  'use strict';

  const fmtSize = (b) => (b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : Math.max(1, Math.round(b / 1e6)) + ' MB');
  function fmtTime(sec) {
    if (!isFinite(sec)) return '計算中';
    if (sec < 60) return '不到 1 分鐘';
    const min = Math.ceil(sec / 60);
    return min < 60 ? '約 ' + min + ' 分鐘' : '約 ' + Math.floor(min / 60) + ' 小時 ' + (min % 60) + ' 分鐘';
  }
  const errText = (e) => String((e && e.message) || e);

  function ensure({ url, model, api }) {
    const dlg = document.getElementById('llmDialog');
    const body = document.getElementById('llmDialogBody');
    const foot = document.getElementById('llmDialogFoot');
    const title = document.getElementById('llmDialogTitle');

    return new Promise((resolve) => {
      let onEsc = null;
      const finish = (ok) => {
        dlg.removeEventListener('cancel', cancel);
        dlg.close();
        resolve(ok);
      };
      const cancel = (e) => { e.preventDefault(); if (onEsc) onEsc(); };
      dlg.addEventListener('cancel', cancel);

      /** buttons: [文字, 動作, 樣式]；esc = 按 Esc 的動作（null = 不可中斷） */
      function show(heading, lines, buttons, esc) {
        title.textContent = heading;
        body.replaceChildren(...lines.map((l) => {
          if (typeof l !== 'string') return l;
          const p = document.createElement('p');
          p.textContent = l;
          return p;
        }));
        foot.replaceChildren(...buttons.map(([text, fn, cls]) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn ' + (cls || '');
          b.textContent = text;
          b.addEventListener('click', fn);
          return b;
        }));
        onEsc = esc === undefined ? () => finish(false) : esc;
      }
      const CANCEL = ['取消', () => finish(false)];
      const fail = (msg, retry) => show('無法啟用 LLM 輔助', [msg], [CANCEL, ['重試', retry, 'btn-primary']]);
      let agreed = false; // 同意一次後，安裝、下載、關閉雲端全部自動進行；重試也不再問

      async function check() {
        show('準備 LLM 輔助', ['正在檢查 Ollama…（啟動時可能需要幾十秒）'], [], null);
        let s;
        try { s = await api.llmStatus({ url, model }); } catch (e) { return fail(errText(e), check); }
        if (!s.running && s.installed) {
          return fail('Ollama 已安裝，但還沒有啟動完成。如果 Ollama 跳出自己的視窗，請先完成提示（詢問建立 ollama 指令時可以拒絕），再按「重試」。', check);
        }
        if (!s.running) return agreed ? install() : ask(true);
        if (!s.modelReady) return agreed ? download() : ask(false);
        if (s.cloudDisabled !== true) return agreed ? closeCloud() : askCloud();
        return agreed ? done() : finish(true);
      }

      async function ask(needOllama) {
        show('準備 LLM 輔助', ['正在查詢檔案大小，並測試下載速度（約 3 秒）…'], [], null);
        let p;
        try { p = await api.llmPlan({ model, needOllama }); } catch (e) {
          return needOllama ? manual(errText(e)) : fail(errText(e), () => ask(false));
        }
        const o = p.ollama;
        const total = p.bytes ? p.bytes + (o ? o.size : 0) : null;
        const lines = [o
          ? 'LLM 輔助需要下面兩項，按一次「同意並安裝」就會全部自動完成：'
          : '這台電腦還沒有模型「' + model + '」，要現在下載嗎？'];
        if (o) {
          lines.push('1. Ollama ' + o.version + '（在本機執行模型的免費程式）：' + fmtSize(o.size));
          lines.push('2. 模型 ' + model + '：' + (p.bytes ? fmtSize(p.bytes) : '大小無法取得'));
          if (total) lines.push('合計下載：' + fmtSize(total));
        } else {
          lines.push('檔案大小：' + (p.bytes ? fmtSize(p.bytes) : '無法取得'));
        }
        lines.push('預計下載時間：' + (total && p.speed
          ? fmtTime(total / p.speed) + '（依剛才測得的 ' + fmtSize(p.speed) + '/秒 估算' + (o ? '，安裝另需幾分鐘' : '') + '）'
          : '無法估算，開始下載後會顯示'));
        const need = (p.bytes || 0) + (o ? o.diskBytes : 0);
        if (p.freeBytes) lines.push('磁碟可用空間：' + fmtSize(p.freeBytes) + (need ? '（約需 ' + fmtSize(need) + '）' : ''));
        if (p.freeBytes && p.freeBytes < need * 1.1) lines.push('⚠ 磁碟空間可能不足，建議先清出空間。');
        if (p.bytes && p.ramBytes && p.ramBytes < p.bytes * 1.5) lines.push('⚠ 記憶體只有 ' + fmtSize(p.ramBytes) + '，執行這個模型可能很慢或失敗。');
        lines.push(o
          ? '安裝檔來自 Ollama 官方，會先核對檢查碼與數位簽章。Ollama 的雲端功能會一併關閉。公務電腦請先確認單位允許安裝軟體。'
          : '完成後會自動關閉 Ollama 的雲端功能並重新啟動 Ollama，這台電腦上其他使用 Ollama 的程式也會受影響。');
        show(o ? '安裝 LLM 輔助' : '下載 LLM 模型', lines,
          [CANCEL, [o ? '同意並安裝' : '同意並下載', () => { agreed = true; if (o) install(); else download(); }, 'btn-primary']]);
      }

      /** 無法自動安裝時的退路 */
      function manual(reason) {
        show('無法自動安裝 Ollama', [reason, '可以再試一次，或按「開啟下載頁面」自行安裝，完成後按「重新檢查」。'],
          [CANCEL, ['開啟下載頁面', () => api.llmOpenDownloadPage()], ['重新檢查', check, 'btn-primary']]);
      }

      /** 顯示進度並執行下載工作；回傳 'ok' | 'cancelled' | 錯誤物件 */
      async function withProgress(heading, note, job, onInstall) {
        const bar = document.createElement('progress');
        bar.max = 1;
        const info = document.createElement('p');
        info.textContent = '準備下載…';
        let cancelled = false;
        const stop = () => { cancelled = true; api.llmCancelPull(); };
        show(heading, [bar, info, note], [['取消下載', stop]], stop);

        const samples = []; // 最近 15 秒的 [時間, 已下載]
        const off = api.onLlmProgress((p) => {
          if (p.status === 'install') return onInstall();
          const now = Date.now();
          if (!p.total) return;
          bar.value = p.completed / p.total;
          if (p.completed >= p.total) { info.textContent = '下載完成，正在驗證檔案…'; return; }
          samples.push([now, p.completed]);
          while (now - samples[0][0] > 15000) samples.shift();
          const sec = (now - samples[0][0]) / 1000;
          const speed = sec >= 1 ? (p.completed - samples[0][1]) / sec : 0;
          info.textContent = fmtSize(p.completed) + ' / ' + fmtSize(p.total) + '（' + Math.floor((p.completed / p.total) * 100) + '%）' +
            (speed > 0 ? '，' + fmtSize(speed) + '/秒，剩餘 ' + fmtTime((p.total - p.completed) / speed) : '');
        });
        try {
          await job();
          return 'ok';
        } catch (e) {
          return cancelled ? 'cancelled' : e;
        } finally {
          off();
        }
      }

      async function install() {
        const r = await withProgress('步驟 1／2：下載並安裝 Ollama', '完成後會自動繼續下載模型，請保持程式開啟。', () => api.llmInstallOllama(),
          () => show('步驟 1／2：正在安裝 Ollama', ['下載完成，正在驗證並安裝，可能需要幾分鐘，請稍候…'], [], null));
        if (r === 'cancelled') return finish(false);
        if (r !== 'ok') return manual(errText(r));
        check();
      }

      async function download() {
        const r = await withProgress('正在下載模型 ' + model, '下載期間請保持程式開啟。取消後再次下載，會從中斷處繼續。', () => api.llmPull({ url, model }));
        if (r === 'cancelled') return finish(false);
        if (r !== 'ok') return fail(errText(r), check);
        closeCloud();
      }

      /** 立即啟用；視窗留著，讓離開座位的人回來看得到結果 */
      function done() {
        resolve(true);
        show('LLM 輔助已啟用', ['✓ Ollama 與模型已就緒。', '✓ 已確認 Ollama 雲端功能關閉，內容只在這台電腦處理。'],
          [['開始使用', () => finish(true), 'btn-primary']], () => finish(true));
      }

      function askCloud() {
        show('關閉 Ollama 雲端功能', [
          '模型已就緒，但這台電腦的 Ollama 雲端功能尚未確認關閉。',
          '為了避免病歷內容送到外部，將關閉雲端功能並重新啟動 Ollama。其他使用 Ollama 的程式也會受影響。',
        ], [CANCEL, ['關閉雲端並啟用', () => { agreed = true; closeCloud(); }, 'btn-primary']]);
      }

      async function closeCloud() {
        show('正在關閉雲端功能', ['模型已就緒，正在關閉並確認 Ollama 雲端功能，請稍候…'], [], null);
        let r;
        try { r = await api.llmDisableCloud({ url }); } catch (e) { r = { error: errText(e) }; }
        if (r.disabled === true) return done();
        const why = r.error || (r.disabled === null
          ? '無法向 Ollama 確認雲端狀態，可能是版本較舊或尚未重新啟動完成。請更新或重新開啟 Ollama。'
          : r.restarted ? '已寫入設定並重新啟動，但 Ollama 回報雲端仍開啟。' : '已寫入設定，但無法自動重新啟動 Ollama。請手動結束並重新開啟 Ollama。');
        show('尚未確認雲端功能已關閉', ['模型已就緒。', '⚠ ' + why, '在確認關閉之前，LLM 輔助不會啟用。'],
          [CANCEL, ['重新確認', closeCloud, 'btn-primary']]);
      }

      dlg.showModal();
      check();
    });
  }

  root.LlmSetup = { ensure, fmtSize, fmtTime };
})(typeof self !== 'undefined' ? self : globalThis);
