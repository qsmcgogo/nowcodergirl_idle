/**
 * 牛客娘挂机游戏 - 第一章建筑与刷题资源
 */

const Buildings = {
  draftPaper: 0,
  mistakeNotes: 0,
  reviewTickets: 0,
  grindModeUnlocked: false,
  grindModeLearned: false,
  mode: 'push',

  levels: {
    draftDesk: 0,
    quietCorner: 0,
    mistakeNotebook: 0,
    napMat: 0,
    memoryShelf: 0
  },

  researched: {
    draftDesk: false,
    quietCorner: false,
    mistakeNotebook: false,
    napMat: false,
    memoryShelf: false
  },

  defs: {
    draftDesk: {
      name: '草稿桌',
      unlock: () => Resources.focusEverUnlocked || Resources.thinkingPower >= 10,
      costMult: 1.42,
      baseCost: { focus: 18, thinking: 6 },
      desc: '自动收集思维力，不提升主动收集效率。',
      effectText: level => `思维力自动 +${(0.08 * level).toFixed(2)}/s`
    },
    quietCorner: {
      name: '安静角落',
      unlock: () => Resources.isFocusUnlocked(),
      costMult: 1.45,
      baseCost: { thinking: 18, focus: 6 },
      desc: '自动收集专注力，补齐第二基础资源。',
      effectText: level => `专注力自动 +${(0.07 * level).toFixed(2)}/s`
    },
    mistakeNotebook: {
      name: '错题本',
      unlock: () => Battle.hasDefeatedOnce,
      costMult: 1.5,
      baseCost: { mistakeNotes: 5, thinking: 10 },
      desc: '当前题卡住时提供一次性攻防补偿。',
      effectText: level => `当前题攻击 ×${Math.pow(1.2, level).toFixed(2)}，敌攻 ×${Math.pow(0.8, level).toFixed(2)}`
    },
    napMat: {
      name: '小憩垫',
      unlock: () => !!Exam.completed[1]?.[4],
      costMult: 1.48,
      baseCost: { mistakeNotes: 6, focus: 15 },
      desc: '提高非跑步恢复速度。',
      effectText: level => `恢复速度 +${(0.12 * level).toFixed(2)}/s`
    },
    memoryShelf: {
      name: '记忆书架',
      unlock: () => !!Exam.completed[1]?.[19],
      costMult: 1.7,
      baseCost: { memoryShards: 3, thinking: 30 },
      desc: '记录章节进度，提供少量全局攻血。',
      effectText: level => `攻击/血量 +${(1.5 * level).toFixed(1)}%`
    }
  },

  init() {
    this.refreshUnlocks();
  },

  reset() {
    this.draftPaper = 0;
    this.mistakeNotes = 0;
    this.reviewTickets = 0;
    this.grindModeUnlocked = false;
    this.grindModeLearned = false;
    this.mode = 'push';
    Object.keys(this.levels).forEach((id) => { this.levels[id] = 0; });
    Object.keys(this.researched).forEach((id) => { this.researched[id] = false; });
  },

  refreshUnlocks() {
    if (Exam.completed[0]?.[4]) this.grindModeUnlocked = true;
  },

  getUnlockedIds() {
    return Object.keys(this.defs).filter((id) => this.defs[id].unlock());
  },

  getResearchableIds() {
    return this.getUnlockedIds().filter((id) => !this.researched[id]);
  },

  getResearchedIds() {
    return this.getUnlockedIds().filter((id) => this.researched[id]);
  },

  isUnlocked() {
    return this.getResearchedIds().length > 0 || this.draftPaper > 0 ||
      this.mistakeNotes > 0 || this.reviewTickets > 0;
  },

  getCost(id) {
    const def = this.defs[id];
    if (!def) return {};
    const nextLevel = (this.levels[id] || 0) + 1;
    const mult = Math.pow(def.costMult, nextLevel - 1);
    return CardEffects.discount(Object.fromEntries(
      Object.entries(def.baseCost).map(([key, amount]) => [key, Math.ceil(amount * mult)])
    ), 'buildingCost');
  },

  getResearchCost(id) {
    const def = this.defs[id];
    if (!def) return {};
    const mult = Math.pow(def.costMult, 2);
    return CardEffects.discount(Object.fromEntries(
      Object.entries(def.baseCost).map(([key, amount]) => [key, Math.ceil(amount * mult)])
    ), 'researchCost');
  },

  getResource(key) {
    if (key === 'thinking') return Resources.thinkingPower;
    if (key === 'focus') return Resources.focusPower;
    if (key === 'draftPaper') return this.draftPaper;
    if (key === 'mistakeNotes') return this.mistakeNotes;
    if (key === 'reviewTickets') return this.reviewTickets;
    if (key === 'memoryShards') return this.memoryShards || 0;
    return 0;
  },

  spendCost(cost) {
    Object.entries(cost).forEach(([key, amount]) => {
      if (key === 'thinking') Resources.thinkingPower -= amount;
      else if (key === 'focus') Resources.focusPower -= amount;
      else if (key === 'draftPaper') this.draftPaper -= amount;
      else if (key === 'mistakeNotes') this.mistakeNotes -= amount;
      else if (key === 'reviewTickets') this.reviewTickets -= amount;
      else if (key === 'memoryShards') this.memoryShards = Math.max(0, (this.memoryShards || 0) - amount);
    });
  },

  canAfford(cost) {
    return Object.entries(cost).every(([key, amount]) => this.getResource(key) >= amount);
  },

  upgrade(id) {
    const def = this.defs[id];
    if (!def || !def.unlock() || !this.researched[id]) return false;
    const cost = this.getCost(id);
    if (!this.canAfford(cost)) return false;
    this.spendCost(cost);
    this.levels[id] += 1;
    return true;
  },

  researchBuilding(id) {
    const def = this.defs[id];
    if (!def || !def.unlock() || this.researched[id]) return false;
    const cost = this.getResearchCost(id);
    if (!this.canAfford(cost)) return false;
    this.spendCost(cost);
    this.researched[id] = true;
    return true;
  },

  clearCurrentQuestionBonuses() {
    const cleared = {
      mistakeNotebook: this.levels.mistakeNotebook || 0
    };
    this.levels.mistakeNotebook = 0;
    return cleared;
  },

  learnGrindMode() {
    const cost = CardEffects.discount({ thinking: 20, focus: 20, reviewTickets: 2 }, 'researchCost');
    if (!this.grindModeUnlocked || this.grindModeLearned || !this.canAfford(cost)) return false;
    this.spendCost(cost);
    this.grindModeLearned = true;
    this.mode = 'grind';
    return true;
  },

  addDraftPaper(amount) {
    const expected = Math.max(0, Number(amount) || 0) * CardEffects.multiplier('paperRate');
    const gain = Math.floor(expected) + (Math.random() < expected % 1 ? 1 : 0);
    this.draftPaper += gain;
    return gain;
  },

  addMistakeNotes(amount) {
    this.mistakeNotes += Math.max(0, Math.floor(Number(amount) || 0));
  },

  addReviewTickets(amount) {
    this.reviewTickets += Math.max(0, Math.floor(Number(amount) || 0));
  },

  addMemoryShards(amount) {
    this.memoryShards = (this.memoryShards || 0) + Math.max(0, Math.floor(Number(amount) || 0));
  },

  getBonuses() {
    return {
      autoThinkingRate: this.levels.draftDesk * 0.08,
      autoFocusRate: this.levels.quietCorner * 0.07,
      retryAtkMultiplier: Math.pow(1.2, this.levels.mistakeNotebook || 0),
      retryEnemyAtkMultiplier: Math.pow(0.8, this.levels.mistakeNotebook || 0),
      regenFlat: this.levels.napMat * 0.12,
      globalCombatPercent: this.levels.memoryShelf * 1.5
    };
  },

  getSnapshot() {
    return {
      draftPaper: this.draftPaper,
      mistakeNotes: this.mistakeNotes,
      reviewTickets: this.reviewTickets,
      memoryShards: this.memoryShards || 0,
      grindModeUnlocked: this.grindModeUnlocked,
      grindModeLearned: this.grindModeLearned,
      mode: this.mode,
      researched: { ...this.researched },
      levels: { ...this.levels }
    };
  },

  loadSnapshot(snapshot) {
    this.reset();
    if (!snapshot) return;
    this.draftPaper = snapshot.draftPaper ?? 0;
    this.mistakeNotes = snapshot.mistakeNotes ?? 0;
    this.reviewTickets = snapshot.reviewTickets ?? 0;
    this.memoryShards = snapshot.memoryShards ?? 0;
    this.grindModeUnlocked = snapshot.grindModeUnlocked ?? false;
    this.grindModeLearned = snapshot.grindModeLearned ?? false;
    this.mode = snapshot.mode ?? 'push';
    Object.keys(this.levels).forEach((id) => {
      this.levels[id] = snapshot.levels?.[id] ?? 0;
      this.researched[id] = snapshot.researched?.[id] ?? (this.levels[id] > 0);
    });
    this.refreshUnlocks();
  }
};
