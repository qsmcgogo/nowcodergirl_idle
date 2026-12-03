/**
 * 牛客娘挂机游戏 - 游戏状态
 * 存档逻辑见 save.js
 */

const Game = {
  /** 上次更新时间戳 */
  lastUpdateTime: null,

  /** 自动存档间隔（毫秒），默认 60 秒 */
  AUTO_SAVE_INTERVAL: 60000,

  /** 上次自动存档时间 */
  lastAutoSave: null,

  /**
   * 初始化游戏（读档或新游戏）
   */
  init() {
    this.lastUpdateTime = Date.now();
    Exam.init();
    Cards.init();
    Challenge.reset();
    Achievements.init();
    Buildings.init();
    const saved = Save.loadFromCache();
    if (saved) {
      Save.applySaveData(saved);
    } else {
      Battle.loadSnapshot(null);
    }
    if (typeof Expedition !== 'undefined') {
      this.advanceTime(Math.min(86400, (Date.now() - this.lastUpdateTime) / 1000), false);
      this.lastUpdateTime = Date.now();
    }
    this.lastAutoSave = Date.now();
  },

  /**
   * 主循环 tick
   */
  tick() {
    const now = Date.now();
    const deltaMs = now - this.lastUpdateTime;
    const deltaSeconds = deltaMs / 1000;
    this.lastUpdateTime = now;

    this.advanceTime(deltaSeconds);

    // 自动存档（60 秒）
    if (now - this.lastAutoSave >= this.AUTO_SAVE_INTERVAL) {
      Save.saveToCache();
      this.lastAutoSave = now;
    }
  },

  advanceTime(seconds, playBattle = true) {
    if (typeof Expedition !== 'undefined') {
      const elapsed = Number.isFinite(Number(seconds)) ? Math.max(0, Number(seconds)) : 0;
      Challenge.tick(elapsed);
      const before = Expedition.cores;
      const cards = Cards.getTotalCount('number_candy');
      const previousGear = { ...Expedition.gearBag };
      const cycles = Expedition.advance(elapsed, playBattle);
      const equipment = Object.fromEntries(Object.entries(Expedition.gearBag)
        .map(([id, count]) => [id, count - (previousGear[id] || 0)]).filter(([, count]) => count > 0));
      return { cycles, cores: Expedition.cores - before, cardDrops: Cards.getTotalCount('number_candy') - cards, equipment };
    }
    const battle = { questionsCleared: 0, examsUnlocked: 0, inspirationGained: 0, defeats: 0, recoverySeconds: 0 };
    let remaining = Math.max(0, Number(seconds) || 0);
    while (remaining > 0) {
      const active = Battle.isInBattle || Battle.isRecovering ||
        (Battle.autoPracticeLearned && Battle.autoChallengeOn && Exam.getCurrentQuestion());
      const step = active ? Math.min(1, remaining) : remaining;
      Resources.tick(step);
      Challenge.tick(step);
      const part = Battle.fastForward(step);
      Object.keys(battle).forEach(key => { battle[key] += part[key] || 0; });
      remaining -= step;
    }
    return battle;
  },

  fastForward(minutes) {
    const cardsBefore = { ...Challenge.recent };
    const totalSeconds = Math.max(0, Math.floor(Number(minutes) || 0)) * 60;
    const before = {
      thinkingPower: Resources.thinkingPower,
      focusPower: Resources.focusPower,
      inspiration: Resources.inspiration,
      timeSand: Resources.timeSand,
      answerTickets: Resources.answerTickets,
      rebirthDust: Resources.rebirthDust
    };
    const battle = this.advanceTime(totalSeconds, false);

    const after = {
      thinkingPower: Resources.thinkingPower,
      focusPower: Resources.focusPower,
      inspiration: Resources.inspiration,
      timeSand: Resources.timeSand,
      answerTickets: Resources.answerTickets,
      rebirthDust: Resources.rebirthDust
    };

    this.lastUpdateTime = Date.now();
    Save.saveToCache();

    return {
      durationMinutes: Math.floor(Number(minutes) || 0),
      resources: Object.fromEntries(
        Object.keys(before).map((key) => [key, {
          before: before[key],
          after: after[key],
          gained: after[key] - before[key]
        }])
      ),
      mainBattle: battle,
      cards: Object.fromEntries(Object.entries(Challenge.recent).map(([id, n]) => [id, n - (cardsBefore[id] || 0)]))
    };
  }
};
