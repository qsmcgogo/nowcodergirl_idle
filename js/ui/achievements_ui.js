/**
 * 牛客娘挂机游戏 - 成就 UI
 */

const AchievementsUi = {
  selectedCategory: 'map',
  toastId: 0,
  refreshUI: null,

  init({ refreshUI }) {
    this.refreshUI = refreshUI;
  },

  resetCategory() {
    this.selectedCategory = 'map';
  },

  updateDisplay() {
    const modal = document.getElementById('modal-achievements');
    const isAchievementsOpen = modal && !modal.classList.contains('hidden');
    const pointsEl = document.getElementById('achievement-total-points');
    const categoryTabs = document.getElementById('achievement-category-tabs');
    const list = document.getElementById('achievement-list');
    if (pointsEl) pointsEl.textContent = Achievements.getTotalPoints();
    if (!isAchievementsOpen || !categoryTabs || !list) return;

    categoryTabs.innerHTML = '';
    const visibleCategoryKeys = Achievements.getVisibleCategoryKeys();
    if (!visibleCategoryKeys.includes(this.selectedCategory)) {
      this.selectedCategory = visibleCategoryKeys[0] || 'map';
    }
    visibleCategoryKeys.forEach((key) => {
      const label = AchievementCategories[key];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'achievement-category-tab' + (key === this.selectedCategory ? ' active' : '');
      button.textContent = label;
      button.addEventListener('click', () => {
        this.selectedCategory = key;
        this.refreshUI?.();
      });
      categoryTabs.appendChild(button);
    });

    const defs = Achievements.getVisibleDefs(this.selectedCategory);
    list.innerHTML = '';
    defs.forEach((def) => {
      const achieved = !!Achievements.achieved[def.id];
      const secretVisible = Achievements.isSecretVisible(def);
      const item = document.createElement('article');
      item.className = 'achievement-item' + (achieved ? ' achieved' : ' locked') + (def.secret && !secretVisible ? ' secret' : '');
      const title = secretVisible ? def.title : '隐藏成就';
      const desc = secretVisible ? def.desc : '达成某个特殊条件后显示。';
      const category = AchievementCategories[def.category] || def.category;
      item.innerHTML = `
        <div class="achievement-item-head">
          <span class="achievement-category-label">${category}</span>
          <span class="achievement-point-value">+${def.points}</span>
        </div>
        <h3>${title}</h3>
        <p>${desc}</p>
        <strong>${achieved ? '已获得' : '未获得'}</strong>
      `;
      list.appendChild(item);
    });
  },

  showToast(def) {
    const container = document.getElementById('achievement-toast-container');
    if (!container || !def) return;

    const toast = document.createElement('div');
    toast.className = 'achievement-toast';
    toast.dataset.toastId = String(++this.toastId);

    const badge = document.createElement('span');
    badge.className = 'achievement-toast-badge';
    badge.textContent = '成就';

    const body = document.createElement('div');
    body.className = 'achievement-toast-body';

    const title = document.createElement('strong');
    title.textContent = def.title;

    const meta = document.createElement('span');
    meta.textContent = `+${def.points} 成就点`;

    body.appendChild(title);
    body.appendChild(meta);
    toast.appendChild(badge);
    toast.appendChild(body);
    container.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add('visible'));
    setTimeout(() => {
      toast.classList.remove('visible');
      toast.addEventListener('transitionend', () => toast.remove(), { once: true });
      setTimeout(() => toast.remove(), 400);
    }, 5000);
  }
};
