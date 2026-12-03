/**
 * 牛客娘挂机游戏 - 通用 UI 辅助函数
 */

const UiHelpers = {
  setTemporaryButtonText(button, text, fallback, duration = 1500) {
    if (!button) return;
    button.textContent = text;
    setTimeout(() => {
      button.textContent = fallback;
    }, duration);
  },

  setModalStatus(el, text) {
    if (!el) return;
    el.textContent = text;
  },

  buildSaveFileName() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = now.getFullYear()
      + pad(now.getMonth() + 1)
      + pad(now.getDate())
      + '-'
      + pad(now.getHours())
      + pad(now.getMinutes())
      + pad(now.getSeconds());
    return `nowcodergirl-idle-save-${stamp}.txt`;
  },

  downloadTextFile(filename, content) {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  },

  formatBuildingCost(cost) {
    const resourceLabels = {
      thinking: '思维力',
      focus: '专注力',
      draftPaper: '草稿纸',
      mistakeNotes: '错题笔记',
      reviewTickets: '复习券',
      memoryShards: '记忆碎片'
    };
    return Object.entries(cost)
      .map(([key, value]) => `${resourceLabels[key] || key}×${Utils.formatNumber(value)}`)
      .join(' ');
  }
};
