/**
 * Rebirth system.
 * The combat multiplier always uses the latest rebirth result.
 */
const Rebirth = {
  lastBreakdown: null,

  isUnlocked() {
    return typeof Exam !== 'undefined' && Exam.isExamComplete(Exam.EXAM_COUNT - 1);
  },

  getPartMultiplier(score) {
    return Math.log2(2 + Math.max(0, Number(score) || 0));
  },

  getResearchScore() {
    let score = 0;
    if (Resources.practiceLearned) score += 1;
    if (typeof Battle !== 'undefined') {
      if (Battle.runningLearned) score += 1;
      if (Battle.autoPracticeLearned) score += 1;
      if (Battle.autoRunningLearned) score += 1;
    }
    if (typeof Buildings !== 'undefined') {
      if (Buildings.grindModeLearned) score += 1;
      score += Object.values(Buildings.researched || {}).filter(Boolean).length;
    }
    return score;
  },

  getBuildingScore() {
    if (typeof Buildings === 'undefined') return 0;
    return Object.values(Buildings.levels || {}).reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0);
  },

  getSkillScore() {
    return typeof SkillTree !== 'undefined' ? SkillTree.getTotalLevel() : 0;
  },

  getPreview() {
    const parts = [
      { id: 'research', label: '研究分', score: this.getResearchScore() },
      { id: 'building', label: '建筑分', score: this.getBuildingScore() },
      { id: 'skill', label: '技能树分', score: this.getSkillScore() }
    ].map((part) => ({
      ...part,
      multiplier: this.getPartMultiplier(part.score)
    }));
    const multiplier = parts.reduce((product, part) => product * part.multiplier, 1);
    return {
      parts,
      multiplier,
      dustGain: multiplier
    };
  },

  getCombatMultiplier() {
    return Math.max(1, Number(this.lastBreakdown?.multiplier) || 1);
  },

  resetProgressAfterRebirth() {
    const keepTimeSand = Resources.timeSand;
    const keepAnswerTickets = Resources.answerTickets;
    const keepMathStage = Resources.mathStage;
    const keepDust = Resources.rebirthDust;

    Resources.thinkingPower = 0;
    Resources.focusPower = 0;
    Resources.inspiration = 0;
    Resources.currentActivity = null;
    Resources.practiceLearned = false;
    Resources.practiceEverUnlocked = false;
    Resources.focusEverUnlocked = false;
    Resources.inspirationEverDropped = false;
    Resources.skilltreeEverUnlocked = false;
    Resources.timeSand = keepTimeSand;
    Resources.answerTickets = keepAnswerTickets;
    Resources.mathStage = keepMathStage;
    Resources.rebirthDust = keepDust;

    Attributes.siwei = 1;
    Attributes.zhishi = 1;
    Attributes.shousu = 1;
    Attributes.mali = 1;
    Attributes.naili = 10;

    if (typeof SkillTree !== 'undefined') SkillTree.reset();
    if (typeof Buildings !== 'undefined') Buildings.reset();
    if (typeof Battle !== 'undefined') {
      if (Battle.battleRoundTimer) {
        clearTimeout(Battle.battleRoundTimer);
        Battle.battleRoundTimer = null;
      }
      Battle.currentHp = Attributes.getHp();
      Battle.shieldHp = 0;
      Battle.fastRoundCarry = 0;
      Battle.isRecovering = false;
      Battle.runningUnlocked = false;
      Battle.runningLearned = false;
      Battle.hasDefeatedOnce = false;
      Battle.autoPracticeUnlocked = !!Exam.completed[0]?.[4];
      Battle.autoPracticeLearned = false;
      Battle.autoChallengeOn = true;
      Battle.autoRunningUnlocked = !!Exam.completed[0]?.[7];
      Battle.autoRunningLearned = false;
      Battle.autoRunningOn = true;
      Battle.victoriesWithoutDrop = 0;
      Battle.battleMode = 'push';
      Battle.isInBattle = false;
      Battle.battleEnemyHp = 0;
      Battle.battleEnemyMaxHp = 0;
      Battle.battleExamIndex = null;
      Battle.battleQuestionIndex = null;
    }
    if (typeof Buildings !== 'undefined') {
      Buildings.grindModeUnlocked = !!Exam.completed[0]?.[4];
    }
  },

  perform() {
    if (!this.isUnlocked()) return false;
    const preview = this.getPreview();
    this.lastBreakdown = {
      parts: preview.parts.map((part) => ({ ...part })),
      multiplier: preview.multiplier,
      dustGain: preview.dustGain,
      at: Date.now()
    };
    Resources.addRebirthDust(preview.dustGain);
    this.resetProgressAfterRebirth();
    if (typeof Save !== 'undefined') Save.saveToCache();
    return true;
  },

  reset() {
    this.lastBreakdown = null;
  },

  getSnapshot() {
    return {
      lastBreakdown: this.lastBreakdown ? {
        parts: this.lastBreakdown.parts.map((part) => ({ ...part })),
        multiplier: this.lastBreakdown.multiplier,
        dustGain: this.lastBreakdown.dustGain,
        at: this.lastBreakdown.at
      } : null
    };
  },

  loadSnapshot(snapshot) {
    this.lastBreakdown = snapshot?.lastBreakdown ? {
      parts: Array.isArray(snapshot.lastBreakdown.parts)
        ? snapshot.lastBreakdown.parts.map((part) => ({ ...part }))
        : [],
      multiplier: snapshot.lastBreakdown.multiplier ?? 1,
      dustGain: snapshot.lastBreakdown.dustGain ?? 0,
      at: snapshot.lastBreakdown.at ?? null
    } : null;
  }
};
