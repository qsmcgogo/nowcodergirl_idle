/**
 * 牛客娘挂机游戏 - Tooltip UI
 */

const Tooltips = {
  buildResearchTooltip(btn) {
    const type = btn.getAttribute('data-tooltip-type');
    if (!type) return null;
    const think = Resources.thinkingPower;
    const focus = Resources.focusPower;
    let costThink = 20;
    let costFocus = 20;
    let title = '解锁练习';
    let desc = '准备上战场了！';
    if (type === 'running') {
      costThink = 15;
      costFocus = 15;
      title = '解锁跑步';
      desc = '受伤恢复更快！';
    } else if (type === 'autopractice') {
      costThink = 30;
      costFocus = 30;
      title = '解锁自动练习';
      desc = '体力回满时自动开始练习！';
    } else if (type === 'autorunning') {
      costThink = 200;
      costFocus = 200;
      title = '解锁自动跑步';
      desc = '战败进入恢复时自动切换到跑步。';
    } else if (type === 'grind') {
      costThink = 20;
      costFocus = 20;
      title = '解锁刷题模式';
      desc = '消耗复习券，重复刷已通关题获得草稿纸。';
    }
    const discount = CardEffects.remaining('researchCost');
    costThink *= discount;
    costFocus *= discount;
    const thinkMet = think >= costThink;
    const focusMet = focus >= costFocus;
    const span = (text, met) => `<span class="${met ? 'req-met' : 'req-unmet'}">${text}</span>`;
    let extra = '';
    if (type === 'grind') extra = ' ' + span('复习券×' + Utils.formatNumber(2 * discount), Buildings.reviewTickets >= 2 * discount);
    if (type === 'autorunning') extra = ' ' + span('已学会跑步', Battle.runningLearned);
    return `${title}\n${desc}\n消耗 ${span('思维力×' + Utils.formatNumber(costThink), thinkMet)} ${span('专注力×' + Utils.formatNumber(costFocus), focusMet)}${extra}`;
  },

  buildSkillTreeTooltip(btn) {
    const type = btn.getAttribute('data-tooltip-type');
    if (!type) return null;
    const span = (text, met) => `<span class="${met ? 'req-met' : 'req-unmet'}">${text}</span>`;
    const resource = (name, value, met) => span(name + ' ×' + value, met);
    const formatCost = (cost) => {
      const rows = [];
      if (cost.inspiration != null) rows.push(resource('灵感', cost.inspiration, Resources.inspiration >= cost.inspiration));
      if (cost.thinking != null) rows.push(resource('思维力', cost.thinking, Resources.thinkingPower >= cost.thinking));
      if (cost.focus != null) rows.push(resource('专注力', cost.focus, Resources.focusPower >= cost.focus));
      return rows.join(' ');
    };
    if (type === 'skill-grammar') {
      const c = SkillTree.getGrammarCost();
      const inspMet = Resources.inspiration >= c.inspiration;
      const focusMet = Resources.focusPower >= c.focus;
      return `语法好，代码不报错！\n手速+0.1 知识点+0.1 耐力+1\n${span('灵感 ×' + c.inspiration, inspMet)} ${span('专注力 ×' + c.focus, focusMet)}`;
    }
    if (type === 'skill-math') {
      const c = SkillTree.getMathCost();
      const inspMet = Resources.inspiration >= c.inspiration;
      const thinkMet = Resources.thinkingPower >= c.thinking;
      return `数学是算法之母！\n思维+0.2 知识点+0.2\n${span('灵感 ×' + c.inspiration, inspMet)} ${span('思维力 ×' + c.thinking, thinkMet)}`;
    }
    if (type === 'skill-layer2-lock') {
      return SkillTree.getLayer2LockText();
    }
    if (type === 'skill-layer3-lock') {
      return SkillTree.getLayer3LockText();
    }
    if (type === 'skill-node') {
      const id = btn.dataset.skillNode;
      const names = {
        sequence: '顺序结构',
        variable: '变量类型',
        addition: '加法',
        subtraction: '减法'
      };
      const prereqs = {
        sequence: '前置：第二层解锁',
        variable: '前置：语法 Lv.10',
        addition: '前置：第二层解锁',
        subtraction: '前置：加法 Lv.5'
      };
      const def = SkillTree.nodeDefs[id];
      if (!def) return null;
      const unlocked = SkillTree.isNodeUnlocked(id);
      return `${names[id]}\n${prereqs[id]}${unlocked ? '' : '（未满足）'}\n每级：${def.effectText}\n消耗 ${formatCost(SkillTree.getNodeCost(id))}`;
    }
    return null;
  },

  positionTooltip(tooltipEl, btn, gap, margin) {
    const rect = btn.getBoundingClientRect();
    let left = rect.left + rect.width / 2;
    let top = rect.bottom + gap;

    tooltipEl.style.left = left + 'px';
    tooltipEl.style.top = top + 'px';
    tooltipEl.style.transform = 'translate(-50%, 0)';
    tooltipEl.style.maxWidth = Math.min(280, window.innerWidth - margin * 2) + 'px';

    requestAnimationFrame(() => {
      const tt = tooltipEl.getBoundingClientRect();
      let x = left - tt.width / 2;
      let y = top;

      if (x < margin) x = margin;
      if (x + tt.width > window.innerWidth - margin) x = window.innerWidth - tt.width - margin;
      if (y + tt.height > window.innerHeight - margin) {
        y = rect.top - tt.height - gap;
        if (y < margin) y = margin;
      }
      if (y < margin) y = rect.bottom + gap;

      tooltipEl.style.left = x + 'px';
      tooltipEl.style.top = y + 'px';
      tooltipEl.style.transform = 'none';
    });
  },

  getContent(btn) {
    if (btn.getAttribute('data-tooltip-type') === 'region-drops') {
      const stage = Challenge.selected;
      const multiplier = Challenge.multiplier(stage);
      const rows = Challenge.pool(stage).map(([id, probability]) => {
        const rate = probability * multiplier * 100;
        const formatted = rate > 0 && rate < 0.01 ? rate.toPrecision(2) : +rate.toFixed(2);
        return `${RARITY_LABELS[CardDefs[id].rarity]} · ${formatted}%`;
      });
      return ['每30秒 · 独立掉落', ...rows].join('\n');
    }
    if (btn.classList.contains('tooltip-research')) {
      return this.buildResearchTooltip(btn);
    }
    if (btn.classList.contains('tooltip-skilltree') || (btn.getAttribute('data-tooltip-type') || '').startsWith('skill-')) {
      return this.buildSkillTreeTooltip(btn);
    }
    return btn.getAttribute('data-tooltip');
  },

  init() {
    const tooltipEl = document.getElementById('tooltip-floating');
    if (!tooltipEl) return;
    const gap = 8;
    const margin = 10;

    document.addEventListener('mouseover', (e) => {
      const btn = e.target.closest('.tooltip-btn');
      if (!btn || btn.contains(e.relatedTarget)) return;
      const content = this.getContent(btn);
      if (!content) return;
      if (btn.classList.contains('tooltip-research') || btn.classList.contains('tooltip-skilltree') || btn.classList.contains('tooltip-multiline')) {
        tooltipEl.innerHTML = content.replace(/\n/g, '<br>');
      } else {
        tooltipEl.textContent = content;
      }
      tooltipEl.classList.add('visible');
      this.positionTooltip(tooltipEl, btn, gap, margin);
    });

    document.addEventListener('mouseout', (e) => {
      const btn = e.target.closest('.tooltip-btn');
      if (!btn || btn.contains(e.relatedTarget)) return;
      tooltipEl.classList.remove('visible');
      tooltipEl.innerHTML = '';
      tooltipEl.textContent = '';
    });
  }
};
