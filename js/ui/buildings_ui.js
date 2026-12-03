/**
 * 牛客娘挂机游戏 - 建筑 UI
 */

const BuildingsUi = {
  gridSignature: '',
  refreshUI: null,
  updateBattleLog: null,

  init({ refreshUI, updateBattleLog }) {
    this.refreshUI = refreshUI;
    this.updateBattleLog = updateBattleLog;
  },

  invalidate() {
    this.gridSignature = '';
  },

  updateDisplay() {
    Buildings.refreshUnlocks();
    const section = document.getElementById('buildings-section');
    const grid = document.getElementById('building-grid');
    if (!section || !grid) return;

    const unlockedIds = Buildings.getResearchedIds();
    const showPanel = unlockedIds.length > 0 || Buildings.isUnlocked();
    section.classList.toggle('locked', !showPanel);
    section.classList.toggle('revealed', showPanel);
    if (!showPanel) {
      this.invalidate();
      grid.innerHTML = '';
      return;
    }

    const signature = JSON.stringify(unlockedIds.map((id) => ({
      id,
      level: Buildings.levels[id] || 0,
      researched: !!Buildings.researched[id],
      canResearch: Buildings.canAfford(Buildings.getResearchCost(id)),
      cost: Buildings.getCost(id),
      canUpgrade: Buildings.canAfford(Buildings.getCost(id))
    })));
    if (this.gridSignature === signature) return;

    this.gridSignature = signature;
    grid.innerHTML = '';
    unlockedIds.forEach((id) => {
      const def = Buildings.defs[id];
      const level = Buildings.levels[id] || 0;
      const researched = !!Buildings.researched[id];
      const cost = researched ? Buildings.getCost(id) : Buildings.getResearchCost(id);
      const canUpgrade = Buildings.canAfford(cost);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'building-card tooltip-btn' +
        (!researched || level === 0 ? ' new-unlock' : '') +
        (canUpgrade ? '' : ' reqs-not-met');
      card.setAttribute('data-building-id', id);
      if (typeof NewFeatureMarks !== 'undefined') {
        NewFeatureMarks.assign(card, 'building-' + id, researched);
      }
      card.setAttribute('data-tooltip',
        researched
          ? `${def.name}\n${def.desc}\n当前：${level > 0 ? def.effectText(level) : '未建造'}\n下级：${def.effectText(level + 1)}\n消耗：${UiHelpers.formatBuildingCost(cost)}`
          : `${def.name}图纸\n${def.desc}\n研究后开放建造\n研究消耗：${UiHelpers.formatBuildingCost(cost)}`);
      card.innerHTML = `
        <strong>${def.name}</strong>
        <span>${researched ? 'Lv.' + level : '图纸'}</span>
      `;
      grid.appendChild(card);
    });
  },

  bindEvents() {
    const buildingGrid = document.getElementById('building-grid');
    if (!buildingGrid) return;
    buildingGrid.addEventListener('click', (e) => {
      const card = e.target.closest('.building-card');
      if (!card || !buildingGrid.contains(card)) return;
      e.preventDefault();
      e.stopPropagation();
      const id = card.dataset.buildingId;
      const changed = Buildings.researched[id]
        ? Buildings.upgrade(id)
        : Buildings.researchBuilding(id);
      if (changed) {
        this.invalidate();
        this.refreshUI?.();
      } else {
        Exam.appendBattleLog(Buildings.researched[id] ? '建筑升级条件还不够。' : '图纸研究条件还不够。');
        this.updateBattleLog?.();
      }
    });
  }
};
