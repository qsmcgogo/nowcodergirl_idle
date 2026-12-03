/**
 * Rebirth UI.
 */
const RebirthUi = {
  refreshUI: null,

  init({ refreshUI }) {
    this.refreshUI = refreshUI;
  },

  formatMultiplier(value) {
    const n = Number(value) || 1;
    return '×' + (n < 10 ? n.toFixed(2) : Utils.formatNumber(n));
  },

  renderRows(container, preview) {
    if (!container) return;
    container.innerHTML = '';
    preview.parts.forEach((part) => {
      const row = document.createElement('div');
      row.className = 'rebirth-row';
      row.innerHTML = `
        <span>${part.label}（${Utils.formatNumber(part.score)}）</span>
        <strong>${this.formatMultiplier(part.multiplier)}</strong>
      `;
      container.appendChild(row);
    });
  },

  updateDisplay() {
    const tab = document.getElementById('tab-rebirth');
    const panel = document.getElementById('panel-rebirth');
    const rows = document.getElementById('rebirth-score-rows');
    const atk = document.getElementById('rebirth-atk-mult');
    const hp = document.getElementById('rebirth-hp-mult');
    const gain = document.getElementById('rebirth-dust-gain');
    const owned = document.getElementById('rebirth-dust-owned');
    const last = document.getElementById('rebirth-last-mult');
    const btn = document.getElementById('btn-rebirth');
    const unlocked = typeof Rebirth !== 'undefined' && Rebirth.isUnlocked();

    if (tab) {
      tab.disabled = !unlocked;
      tab.classList.toggle('locked', !unlocked);
      tab.classList.toggle('revealed', unlocked);
      if (typeof NewFeatureMarks !== 'undefined') {
        NewFeatureMarks.assign(tab, 'tab-rebirth', unlocked);
      }
    }
    if (!panel) return;

    const preview = Rebirth.getPreview();
    this.renderRows(rows, preview);
    const multText = this.formatMultiplier(preview.multiplier);
    if (atk) atk.textContent = multText;
    if (hp) hp.textContent = multText;
    if (gain) gain.textContent = this.formatMultiplier(preview.dustGain);
    if (owned) owned.textContent = Utils.formatNumber(Resources.rebirthDust || 0);
    if (last) last.textContent = this.formatMultiplier(Rebirth.getCombatMultiplier());
    if (btn) btn.disabled = !unlocked;
  },

  bindEvents() {
    const btn = document.getElementById('btn-rebirth');
    if (!btn) return;
    btn.addEventListener('click', async () => {
      if (!Rebirth.isUnlocked()) return;
      if (!await DialogUi.confirm('重置资源、研究、建筑和技能树等级，保留关卡、卡片、时间之砂和答题券。', { title: '开启转生？', accept: '转生' })) return;
      if (Rebirth.perform()) {
        BuildingsUi.invalidate();
        this.refreshUI?.();
      }
    });
  }
};
