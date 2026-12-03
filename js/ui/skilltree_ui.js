/**
 * 牛客娘挂机游戏 - 技能树 UI
 */

const SkillTreeUi = {
  refreshUI: null,

  init({ refreshUI }) {
    this.refreshUI = refreshUI;
  },

  updateDisplay() {
    if (!Resources.isSkilltreeUnlocked()) return;
    const gl = document.getElementById('skill-grammar-lv');
    const ml = document.getElementById('skill-math-lv');
    if (gl) gl.textContent = SkillTree.grammarLevel;
    if (ml) ml.textContent = SkillTree.mathLevel;
    const layer2Unlocked = SkillTree.isLayer2Unlocked();
    const layer2Lock = document.getElementById('skilltree-layer2-lock');
    const layer2 = document.getElementById('skilltree-layer2');
    const layer3Lock = document.getElementById('skilltree-layer3-lock');
    if (layer2Lock) layer2Lock.classList.toggle('hidden', layer2Unlocked);
    if (layer2) layer2.classList.toggle('hidden', !layer2Unlocked);
    if (layer3Lock) layer3Lock.classList.toggle('hidden', !layer2Unlocked);
    const btnG = document.getElementById('btn-upgrade-grammar');
    const btnM = document.getElementById('btn-upgrade-math');
    if (btnG) {
      const canUpgrade = SkillTree.canUpgradeGrammar();
      btnG.disabled = !canUpgrade;
      btnG.classList.toggle('reqs-not-met', !canUpgrade);
    }
    if (btnM) {
      const canUpgrade = SkillTree.canUpgradeMath();
      btnM.disabled = !canUpgrade;
      btnM.classList.toggle('reqs-not-met', !canUpgrade);
    }
    document.querySelectorAll('[data-skill-node]').forEach((btn) => {
      const id = btn.dataset.skillNode;
      const levelEl = btn.querySelector('em b') || btn.querySelector('em');
      if (levelEl) levelEl.textContent = SkillTree.getNodeLevel(id);
      const unlocked = SkillTree.isNodeUnlocked(id);
      const canUpgrade = SkillTree.canUpgradeNode(id);
      btn.disabled = false;
      btn.classList.toggle('reqs-not-met', !canUpgrade);
      btn.classList.toggle('skill-node-locked', !unlocked);
    });
  },

  bindEvents() {
    const btnUpgradeGrammar = document.getElementById('btn-upgrade-grammar');
    const btnUpgradeMath = document.getElementById('btn-upgrade-math');
    if (btnUpgradeGrammar) {
      btnUpgradeGrammar.addEventListener('click', () => {
        if (SkillTree.upgradeGrammar()) this.refreshUI?.();
      });
    }
    if (btnUpgradeMath) {
      btnUpgradeMath.addEventListener('click', () => {
        if (SkillTree.upgradeMath()) this.refreshUI?.();
      });
    }
    document.querySelectorAll('[data-skill-node]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (SkillTree.upgradeNode(btn.dataset.skillNode)) this.refreshUI?.();
      });
    });
  }
};
