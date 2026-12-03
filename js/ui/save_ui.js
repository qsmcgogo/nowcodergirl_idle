/**
 * 牛客娘挂机游戏 - 存档/导入导出 UI
 */

const SaveUi = {
  refreshUI: null,
  importSaveFromBase64: null,

  init({ refreshUI, importSaveFromBase64 }) {
    this.refreshUI = refreshUI;
    this.importSaveFromBase64 = importSaveFromBase64;
  },

  bindEvents() {
    const btnAutoSave = document.getElementById('btn-auto-save');
    const btnExport = document.getElementById('btn-export');
    const btnImport = document.getElementById('btn-import');
    const modalExport = document.getElementById('modal-export');
    const modalImport = document.getElementById('modal-import');
    const exportTextarea = document.getElementById('export-textarea');
    const importTextarea = document.getElementById('import-textarea');
    const exportStatusEl = document.getElementById('export-status');
    const importStatusEl = document.getElementById('import-status');
    const btnCopy = document.getElementById('btn-copy');
    const btnSaveFile = document.getElementById('btn-save-file');
    const btnLoadFile = document.getElementById('btn-load-file');
    const btnLoad = document.getElementById('btn-load');
    const importFileInput = document.getElementById('import-file-input');
    const btnCloseExport = document.getElementById('btn-close-export');
    const btnCloseImport = document.getElementById('btn-close-import');

    if (btnAutoSave) btnAutoSave.addEventListener('click', () => {
      Achievements.recordManualSave();
      if (Save.saveToCache()) {
        btnAutoSave.textContent = '已保存';
        setTimeout(() => { btnAutoSave.textContent = '自动保存'; }, 1500);
        this.refreshUI?.();
      }
    });

    if (btnExport) btnExport.addEventListener('click', () => {
      Achievements.recordManualSave();
      const base64 = Save.exportToBase64();
      exportTextarea.value = base64 || '';
      UiHelpers.setModalStatus(exportStatusEl, '');
      modalExport.classList.remove('hidden');
      this.refreshUI?.();
    });

    if (btnImport) btnImport.addEventListener('click', () => {
      importTextarea.value = '';
      if (importFileInput) importFileInput.value = '';
      UiHelpers.setModalStatus(importStatusEl, '');
      modalImport.classList.remove('hidden');
    });

    if (btnCopy) btnCopy.addEventListener('click', async () => {
      const text = exportTextarea.value;
      try {
        await navigator.clipboard.writeText(text);
        btnCopy.textContent = '已复制';
      } catch {
        exportTextarea.select();
        document.execCommand('copy');
        btnCopy.textContent = '已复制';
      }
      UiHelpers.setModalStatus(exportStatusEl, '已复制到剪贴板');
      setTimeout(() => { btnCopy.textContent = '一键复制'; }, 1500);
    });

    if (btnSaveFile) btnSaveFile.addEventListener('click', () => {
      const text = exportTextarea.value.trim();
      if (!text) {
        UiHelpers.setModalStatus(exportStatusEl, '当前没有可导出的存档内容。');
        return;
      }
      UiHelpers.downloadTextFile(UiHelpers.buildSaveFileName(), text);
      UiHelpers.setModalStatus(exportStatusEl, '已开始下载 txt 存档文件');
      UiHelpers.setTemporaryButtonText(btnSaveFile, '已保存', '保存为文件');
    });

    if (btnLoadFile && importFileInput) btnLoadFile.addEventListener('click', () => {
      importFileInput.value = '';
      importFileInput.click();
    });

    if (importFileInput) importFileInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        importTextarea.value = text.trim();
        UiHelpers.setModalStatus(importStatusEl, `已读取文件：${file.name}`);
        this.importSaveFromBase64?.(importTextarea.value, modalImport, btnLoad, importStatusEl);
      } catch {
        UiHelpers.setModalStatus(importStatusEl, '读取文件失败，请重试。');
        DialogUi.alert('请确认 txt 文件可正常访问。', { title: '读取失败' });
      }
    });

    if (btnLoad) btnLoad.addEventListener('click', () => {
      this.importSaveFromBase64?.(importTextarea.value, modalImport, btnLoad, importStatusEl);
    });

    if (btnCloseExport) btnCloseExport.addEventListener('click', () => modalExport.classList.add('hidden'));
    if (btnCloseImport) btnCloseImport.addEventListener('click', () => modalImport.classList.add('hidden'));

    const modalVersion = document.getElementById('modal-version');
    const btnVersion = document.getElementById('btn-version');
    const btnCloseVersion = document.getElementById('btn-close-version');
    const modalSettings = document.getElementById('modal-settings');
    const btnSettings = document.getElementById('btn-settings');
    const btnCloseSettings = document.getElementById('btn-close-settings');
    if (btnVersion) btnVersion.addEventListener('click', () => modalVersion?.classList.remove('hidden'));
    if (btnCloseVersion) btnCloseVersion.addEventListener('click', () => modalVersion?.classList.add('hidden'));
    if (modalVersion) modalVersion.addEventListener('click', (e) => {
      if (e.target === modalVersion) modalVersion.classList.add('hidden');
    });
    if (btnSettings) btnSettings.addEventListener('click', () => modalSettings?.classList.remove('hidden'));
    if (btnCloseSettings) btnCloseSettings.addEventListener('click', () => modalSettings?.classList.add('hidden'));
    if (modalSettings) modalSettings.addEventListener('click', (e) => {
      if (e.target === modalSettings) modalSettings.classList.add('hidden');
    });
  }
};
