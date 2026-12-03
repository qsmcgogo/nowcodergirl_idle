/**
 * 牛客娘挂机游戏 - 日常/战斗展示 UI
 */

const DailyUi = {
  refs: {},
  getActivePanel: null,

  init({ refs, getActivePanel }) {
    this.refs = refs || {};
    this.getActivePanel = getActivePanel;
  },

  formatFormulaValue(row) {
    if (row.multiplier) return '×' + Utils.formatNumber(row.value);
    if (row.percent) return Utils.formatNumber(row.value) + '%';
    return Utils.formatCombatNum(row.value);
  },

  openCombatFormula(type) {
    const modal = document.getElementById('modal-combat-formula');
    const titleEl = document.getElementById('combat-formula-title');
    const totalEl = document.getElementById('combat-formula-total');
    const rowsEl = document.getElementById('combat-formula-rows');
    if (!modal || !titleEl || !totalEl || !rowsEl) return;

    const data = type === 'hp' ? Attributes.getHpBreakdown() : Attributes.getAttackBreakdown();
    const isGrindMode = typeof Buildings !== 'undefined' && Buildings.grindModeLearned && Buildings.mode === 'grind';
    const shownBattleMode = Battle.isInBattle ? Battle.battleMode : (isGrindMode ? 'grind' : 'push');
    if (type === 'attack' && shownBattleMode !== 'grind') {
      const level = Buildings.levels.mistakeNotebook || 0;
      if (level > 0) {
        const multiplier = Buildings.getBonuses().retryAtkMultiplier || 1;
        data.total *= multiplier;
        data.rows.push({ name: '当前题错题本', op: '*', value: multiplier, multiplier: true });
      }
    }
    titleEl.textContent = data.title;
    totalEl.textContent = Utils.formatCombatNum(data.total);
    rowsEl.innerHTML = '';
    data.rows
      .filter(row => row.value !== 0)
      .forEach((row) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <th>${row.name}</th>
          <td>${row.op}</td>
          <td>${this.formatFormulaValue(row)}</td>
        `;
        rowsEl.appendChild(tr);
      });
    modal.classList.remove('hidden');
  },

  updateResourceDisplay() {
    const {
      thinkingEl,
      focusEl,
      inspirationEl,
      thinkingRateEl,
      focusRateEl,
      focusResource,
      btnFocus,
      practiceSection
    } = this.refs;
    const fmt = n => (n < 1000 ? n.toFixed(1) : Utils.formatNumber(n));
    thinkingEl.textContent = fmt(Resources.thinkingPower);
    focusEl.textContent = fmt(Resources.focusPower);
    if (inspirationEl) inspirationEl.textContent = fmt(Resources.inspiration);
    const draftPaperEl = document.getElementById('draft-paper-count');
    const mistakeNotesEl = document.getElementById('mistake-notes-count');
    const reviewTicketsEl = document.getElementById('review-ticket-count');
    const memoryShardsEl = document.getElementById('memory-shards-count');
    if (draftPaperEl) draftPaperEl.textContent = fmt(Buildings.draftPaper);
    if (mistakeNotesEl) mistakeNotesEl.textContent = fmt(Buildings.mistakeNotes);
    if (reviewTicketsEl) reviewTicketsEl.textContent = fmt(Buildings.reviewTickets);
    if (memoryShardsEl) memoryShardsEl.textContent = fmt(Buildings.memoryShards || 0);

    const act = Resources.currentActivity;
    const buildingBonuses = Buildings.getBonuses();
    const thinkingRate = (act === 'thinking' ? Resources.getActivityRate('thinking') : 0) +
      (buildingBonuses.autoThinkingRate || 0) * CardEffects.multiplier('buildingRate');
    const focusRate = (act === 'focus' ? Resources.getActivityRate('focus') : 0) +
      (buildingBonuses.autoFocusRate || 0) * CardEffects.multiplier('buildingRate');
    if (thinkingRateEl) {
      thinkingRateEl.textContent = +thinkingRate.toFixed(2) + '/s';
      thinkingRateEl.classList.toggle('rate-active', thinkingRate > 0);
    }
    if (focusRateEl) {
      focusRateEl.textContent = +focusRate.toFixed(2) + '/s';
      focusRateEl.classList.toggle('rate-active', focusRate > 0);
    }

    const focusUnlocked = Resources.isFocusUnlocked();
    [focusResource, btnFocus].forEach((el) => {
      if (focusUnlocked) {
        if (el.classList.contains('locked')) {
          el.classList.remove('locked');
          el.classList.add('revealed');
        }
      } else {
        el.classList.add('locked');
        el.classList.remove('revealed');
      }
    });
    if (focusUnlocked) btnFocus.disabled = false;
    if (typeof NewFeatureMarks !== 'undefined') {
      NewFeatureMarks.assign(btnFocus, 'collect-focus', focusUnlocked);
    }

    [
      { el: document.getElementById('draft-paper-resource'), show: Buildings.draftPaper > 0 || Buildings.isUnlocked() },
      { el: document.getElementById('mistake-notes-resource'), show: Buildings.mistakeNotes > 0 || Battle.hasDefeatedOnce },
      { el: document.getElementById('review-tickets-resource'), show: Buildings.reviewTickets > 0 || Buildings.grindModeUnlocked },
      { el: document.getElementById('memory-shards-resource'), show: (Buildings.memoryShards || 0) > 0 }
    ].forEach(({ el, show }) => {
      if (!el) return;
      el.classList.toggle('locked', !show);
      el.classList.toggle('revealed', show);
    });

    const systemsUnlocked = Resources.isSkilltreeUnlocked();
    const skilltreeTabUnlocked = Resources.isSkilltreeUnlocked();
    const skilltreeLayerUnlocked = Resources.isSkilltreeLayerUnlocked();
    [document.getElementById('inspiration-resource'), document.getElementById('tab-skilltree'), document.getElementById('attr-inspiration-rate')].forEach((el) => {
      if (!el) return;
      if (systemsUnlocked) {
        el.classList.remove('locked');
        el.classList.add('revealed');
      } else {
        el.classList.add('locked');
        el.classList.remove('revealed');
      }
    });
    const tabSkilltree = document.getElementById('tab-skilltree');
    if (tabSkilltree) {
      tabSkilltree.classList.toggle('skilltree-locked', !skilltreeTabUnlocked);
      tabSkilltree.disabled = !skilltreeTabUnlocked;
      if (typeof NewFeatureMarks !== 'undefined') {
        NewFeatureMarks.assign(tabSkilltree, 'tab-skilltree', skilltreeTabUnlocked);
      }
    }
    const tabCampaign = document.getElementById('tab-campaign');
    if (tabCampaign) {
      const campaignUnlocked = Resources.isCampaignUnlocked();
      tabCampaign.disabled = !campaignUnlocked;
      if (campaignUnlocked) {
        tabCampaign.classList.remove('locked');
        tabCampaign.classList.add('revealed');
      } else {
        tabCampaign.classList.add('locked');
        tabCampaign.classList.remove('revealed');
      }
      if (typeof NewFeatureMarks !== 'undefined') {
        NewFeatureMarks.assign(tabCampaign, 'tab-campaign', campaignUnlocked);
      }
    }
    const tabCards = document.getElementById('tab-cards');
    if (tabCards) {
      const cardsUnlocked = Cards.isUnlocked();
      if (cardsUnlocked) {
        tabCards.classList.remove('locked');
        tabCards.classList.add('revealed');
        tabCards.disabled = false;
      } else {
        tabCards.classList.add('locked');
        tabCards.classList.remove('revealed');
        tabCards.disabled = true;
      }
      if (typeof NewFeatureMarks !== 'undefined') {
        NewFeatureMarks.assign(tabCards, 'tab-cards', cardsUnlocked);
      }
    }
    const ph = document.getElementById('skilltree-placeholder');
    const stc = document.getElementById('skilltree-content');
    if (ph && stc) {
      ph.classList.toggle('hidden', skilltreeLayerUnlocked);
      stc.classList.toggle('hidden', !skilltreeLayerUnlocked);
    }

    const practiceUnlocked = Resources.isPracticeUnlocked();
    const runningUnlocked = typeof Battle !== 'undefined' && Battle.runningUnlocked;
    const hasBuildingResearch = typeof Buildings !== 'undefined' && Buildings.getResearchableIds().length > 0;
    const sectionRevealed = practiceUnlocked || runningUnlocked || hasBuildingResearch;
    if (practiceSection) {
      if (sectionRevealed) {
        if (practiceSection.classList.contains('locked')) {
          practiceSection.classList.remove('locked');
          practiceSection.classList.add('revealed');
        }
      } else {
        practiceSection.classList.add('locked');
        practiceSection.classList.remove('revealed');
      }
    }
  },

  updatePracticeDisplay() {
    const { practiceDisplay, placeholder, activityDisplay } = this.refs;
    const learned = Resources.practiceLearned;
    if (practiceDisplay) practiceDisplay.classList.toggle('hidden', !learned);
    const btnWrap = document.getElementById('practice-buttons');
    const hasResearchToShow = !learned ||
      (typeof Battle !== 'undefined' && (
        (Battle.runningUnlocked && !Battle.runningLearned) ||
        (Battle.autoPracticeUnlocked && !Battle.autoPracticeLearned) ||
        (Battle.autoRunningUnlocked && !Battle.autoRunningLearned) ||
        (Buildings.grindModeUnlocked && !Buildings.grindModeLearned)
      )) ||
      (typeof Buildings !== 'undefined' && Buildings.getResearchableIds().length > 0);
    if (btnWrap) btnWrap.classList.toggle('hidden', !hasResearchToShow);

    const btnLearnRunning = document.getElementById('btn-learn-running');
    if (btnLearnRunning) {
      const showRunning = typeof Battle !== 'undefined' && Battle.runningUnlocked && !Battle.runningLearned;
      if (showRunning) {
        btnLearnRunning.classList.remove('locked');
        btnLearnRunning.classList.add('revealed');
      } else {
        btnLearnRunning.classList.add('locked');
        btnLearnRunning.classList.remove('revealed');
      }
      if (typeof NewFeatureMarks !== 'undefined') {
        NewFeatureMarks.assign(btnLearnRunning, 'research-running', showRunning);
      }
    }

    const btnPractice = document.getElementById('btn-learn-practice');
    if (btnPractice) {
      btnPractice.classList.toggle('research-done-hidden', learned);
      if (!learned) {
        const canPractice = Buildings.canAfford(CardEffects.discount({ thinking: 20, focus: 20 }, 'researchCost'));
        btnPractice.classList.toggle('reqs-not-met', !canPractice);
      }
      if (typeof NewFeatureMarks !== 'undefined') {
        NewFeatureMarks.assign(btnPractice, 'research-practice', !learned && Resources.isPracticeUnlocked());
      }
    }
    const btnRunResearch = document.getElementById('btn-learn-running');
    if (btnRunResearch) {
      const canRun = Buildings.canAfford(CardEffects.discount({ thinking: 15, focus: 15 }, 'researchCost'));
      btnRunResearch.classList.toggle('reqs-not-met', !canRun);
    }
    const btnAutoPractice = document.getElementById('btn-learn-autopractice');
    if (btnAutoPractice) {
      const showAuto = typeof Battle !== 'undefined' && Battle.autoPracticeUnlocked && !Battle.autoPracticeLearned;
      btnAutoPractice.classList.toggle('research-done-hidden', Battle.autoPracticeLearned);
      if (showAuto) {
        btnAutoPractice.classList.remove('locked');
        btnAutoPractice.classList.add('revealed');
        const canAuto = Buildings.canAfford(CardEffects.discount({ thinking: 30, focus: 30 }, 'researchCost'));
        btnAutoPractice.classList.toggle('reqs-not-met', !canAuto);
      } else if (!Battle.autoPracticeLearned) {
        btnAutoPractice.classList.add('locked');
        btnAutoPractice.classList.remove('revealed');
      }
      if (typeof NewFeatureMarks !== 'undefined') {
        NewFeatureMarks.assign(btnAutoPractice, 'research-autopractice', showAuto);
      }
    }
    const btnAutoRunning = document.getElementById('btn-learn-autorunning');
    if (btnAutoRunning) {
      const showAutoRunning = typeof Battle !== 'undefined' && Battle.autoRunningUnlocked && !Battle.autoRunningLearned;
      btnAutoRunning.classList.toggle('research-done-hidden', Battle.autoRunningLearned);
      if (showAutoRunning) {
        btnAutoRunning.classList.remove('locked');
        btnAutoRunning.classList.add('revealed');
        const canAutoRunning = Battle.runningLearned && Buildings.canAfford(CardEffects.discount({ thinking: 200, focus: 200 }, 'researchCost'));
        btnAutoRunning.classList.toggle('reqs-not-met', !canAutoRunning);
      } else if (!Battle.autoRunningLearned) {
        btnAutoRunning.classList.add('locked');
        btnAutoRunning.classList.remove('revealed');
      }
      if (typeof NewFeatureMarks !== 'undefined') {
        NewFeatureMarks.assign(btnAutoRunning, 'research-autorunning', showAutoRunning);
      }
    }

    const existingBuildingResearch = document.querySelectorAll('[data-building-research-id]');
    existingBuildingResearch.forEach((el) => el.remove());
    if (btnWrap && typeof Buildings !== 'undefined') {
      Buildings.getResearchableIds().forEach((id) => {
        const def = Buildings.defs[id];
        const cost = Buildings.getResearchCost(id);
        const canResearch = Buildings.canAfford(cost);
        const btn = document.createElement('button');
        btn.className = 'action-btn tooltip-btn' + (canResearch ? '' : ' reqs-not-met');
        btn.type = 'button';
        btn.dataset.buildingResearchId = id;
        if (typeof NewFeatureMarks !== 'undefined') {
          NewFeatureMarks.assign(btn, 'research-building-' + id, true);
        }
        btn.dataset.tooltip = `${def.name}图纸\n研究消耗：${UiHelpers.formatBuildingCost(cost)}\n${def.desc}`;
        btn.textContent = def.name;
        btnWrap.appendChild(btn);
      });
    }

    const btnCollectRunning = document.getElementById('btn-collect-running');
    if (btnCollectRunning) {
      const showRunningBtn = typeof Battle !== 'undefined' && Battle.runningLearned;
      if (showRunningBtn) {
        btnCollectRunning.classList.remove('locked');
        btnCollectRunning.classList.add('revealed');
        const canRun = Battle.isRecovering && !Battle.isInBattle;
        btnCollectRunning.disabled = !canRun;
        btnCollectRunning.classList.toggle('reqs-not-met', !canRun);
      } else {
        btnCollectRunning.classList.add('locked');
        btnCollectRunning.classList.remove('revealed');
      }
      if (typeof NewFeatureMarks !== 'undefined') {
        NewFeatureMarks.assign(btnCollectRunning, 'collect-running', showRunningBtn);
      }
    }
    if (learned) {
      placeholder.classList.add('hidden');
      activityDisplay.classList.add('hidden');
    }
  },

  updateAttributesDisplay() {
    if (!Resources.practiceLearned) return;
    const ids = ['attr-siwei', 'attr-zhishi', 'attr-shousu', 'attr-mali', 'attr-naili'];
    const baseVals = [Attributes.siwei, Attributes.zhishi, Attributes.shousu, Attributes.mali, Attributes.naili];
    const bonus = typeof SkillTree !== 'undefined' ? SkillTree.getBonuses() : { siwei: 0, zhishi: 0, shousu: 0, mali: 0, naili: 0 };
    const keys = ['siwei', 'zhishi', 'shousu', 'mali', 'naili'];
    ids.forEach((id, i) => {
      const el = document.getElementById(id);
      if (el) {
        const total = baseVals[i] + (bonus[keys[i]] ?? 0);
        el.textContent = total % 1 ? total.toFixed(1) : total;
      }
    });
    const rateEl = document.getElementById('attr-inspiration-rate-val');
    if (rateEl && typeof Battle !== 'undefined') {
      rateEl.textContent = Math.round(Battle.INSPIRATION_DROP_RATE * 100) + '%';
    }
  },

  updateCombatDisplay() {
    if (!Resources.practiceLearned) return;
    const btnChallenge = document.getElementById('btn-challenge');
    const cur = Exam.getCurrentQuestion();
    const grindTarget = Battle.getGrindTarget();
    const maxHp = Attributes.getHp();
    const hpZero = Battle.currentHp <= 0;
    const isGrindMode = Buildings.grindModeLearned && Buildings.mode === 'grind';
    const canChallenge = !hpZero && !Battle.isInBattle && !Battle.isRecovering &&
      (isGrindMode ? Battle.canStartGrind() : cur != null);

    if (btnChallenge) {
      btnChallenge.disabled = !canChallenge;
      btnChallenge.classList.toggle('challenge-disabled', hpZero);
      btnChallenge.textContent = isGrindMode ? '刷题' : '练习';
    }

    const battleModeToggle = document.getElementById('battle-mode-toggle');
    const btnModePush = document.getElementById('btn-mode-push');
    const btnModeGrind = document.getElementById('btn-mode-grind');
    if (battleModeToggle) {
      battleModeToggle.classList.toggle('locked', !Buildings.grindModeLearned);
      battleModeToggle.classList.toggle('revealed', Buildings.grindModeLearned);
      if (typeof NewFeatureMarks !== 'undefined') {
        NewFeatureMarks.assign(battleModeToggle, 'battle-mode-grind', Buildings.grindModeLearned);
      }
    }
    if (btnModePush) btnModePush.classList.toggle('active', !isGrindMode);
    if (btnModeGrind) {
      btnModeGrind.classList.toggle('active', isGrindMode);
      btnModeGrind.disabled = !Buildings.grindModeLearned || grindTarget == null;
    }

    const btnAutoChallenge = document.getElementById('btn-auto-challenge');
    if (btnAutoChallenge) {
      const showAutoBtn = Battle.autoPracticeLearned;
      btnAutoChallenge.classList.toggle('hidden', !showAutoBtn);
      if (showAutoBtn) {
        btnAutoChallenge.classList.toggle('auto-challenge-on', Battle.autoChallengeOn);
        btnAutoChallenge.classList.toggle('auto-challenge-off', !Battle.autoChallengeOn);
        btnAutoChallenge.textContent = Battle.autoChallengeOn ? '自动练习' : '关闭自动练习';
        btnAutoChallenge.title = Battle.autoChallengeOn ? '点击关闭自动练习' : '点击开启自动练习';
      }
      if (typeof NewFeatureMarks !== 'undefined') {
        NewFeatureMarks.assign(btnAutoChallenge, 'button-autopractice', showAutoBtn);
      }
    }
    const btnAutoRunning = document.getElementById('btn-auto-running');
    if (btnAutoRunning) {
      const showAutoRunningBtn = Battle.autoRunningLearned;
      btnAutoRunning.classList.toggle('hidden', !showAutoRunningBtn);
      if (showAutoRunningBtn) {
        btnAutoRunning.classList.toggle('auto-challenge-on', Battle.autoRunningOn);
        btnAutoRunning.classList.toggle('auto-challenge-off', !Battle.autoRunningOn);
        btnAutoRunning.textContent = Battle.autoRunningOn ? '自动跑步' : '关闭自动跑步';
        btnAutoRunning.title = Battle.autoRunningOn ? '点击关闭自动跑步' : '点击开启自动跑步';
      }
      if (typeof NewFeatureMarks !== 'undefined') {
        NewFeatureMarks.assign(btnAutoRunning, 'button-autorunning', showAutoRunningBtn);
      }
    }

    const atkSelf = document.getElementById('combat-atk-self');
    const hpFillSelf = document.getElementById('hp-fill-self');
    const hpTextSelf = document.getElementById('hp-text-self');
    const questionLabel = document.getElementById('combat-question-label');
    const atkEnemy = document.getElementById('combat-atk-enemy');
    const hpFillEnemy = document.getElementById('hp-fill-enemy');
    const hpTextEnemy = document.getElementById('hp-text-enemy');

    const buildingBonuses = typeof Buildings !== 'undefined' ? Buildings.getBonuses() : {};
    const shownBattleMode = Battle.isInBattle ? Battle.battleMode : (isGrindMode ? 'grind' : 'push');
    const retryAtkMultiplier = shownBattleMode === 'grind' ? 1 : (buildingBonuses.retryAtkMultiplier || 1);
    const retryEnemyAtkMultiplier = shownBattleMode === 'grind' ? 1 : (buildingBonuses.retryEnemyAtkMultiplier || 1);
    const selfAtk = Attributes.getAttack() * retryAtkMultiplier;
    if (atkSelf) atkSelf.textContent = Utils.formatCombatNum(selfAtk);
    if (hpFillSelf) hpFillSelf.style.width = Math.max(0, (Battle.currentHp / maxHp) * 100) + '%';
    if (hpTextSelf) {
      hpTextSelf.textContent = Utils.formatCombatNum(Math.max(0, Battle.currentHp)) + '/' + Utils.formatCombatNum(maxHp) +
        (Battle.shieldHp > 0 ? ` (+${Utils.formatCombatNum(Battle.shieldHp)})` : '');
      hpTextSelf.title = Battle.shieldHp > 0 ? `护盾 ${Utils.formatCombatNum(Battle.shieldHp)}` : '';
    }

    if (Battle.isInBattle && Battle.battleExamIndex != null && Battle.battleQuestionIndex != null) {
      const e = Battle.battleExamIndex;
      const q = Battle.battleQuestionIndex;
      if (questionLabel) questionLabel.textContent = Exam.getQuestionLabel(q);
      const qAtk = Exam.getQuestionAttack(e, q) * (Battle.battleMode === 'grind' ? 0.6 : retryEnemyAtkMultiplier);
      if (atkEnemy) atkEnemy.textContent = Utils.formatCombatNum(qAtk);
      if (hpFillEnemy) hpFillEnemy.style.width = Math.max(0, (Battle.battleEnemyHp / Battle.battleEnemyMaxHp) * 100) + '%';
      if (hpTextEnemy) hpTextEnemy.textContent = Utils.formatCombatNum(Math.max(0, Battle.battleEnemyHp)) + '/' + Utils.formatCombatNum(Battle.battleEnemyMaxHp);
    } else if ((isGrindMode && grindTarget) || cur != null) {
      const shown = isGrindMode && grindTarget ? grindTarget : cur;
      const qAtk = Exam.getQuestionAttack(shown.examIndex, shown.questionIndex) *
        (isGrindMode ? 0.6 : retryEnemyAtkMultiplier);
      const qHp = isGrindMode
        ? Exam.getQuestionHp(shown.examIndex, shown.questionIndex) * 0.6
        : Exam.getQuestionCurrentHp(shown.examIndex, shown.questionIndex);
      const qMax = Exam.getQuestionHp(shown.examIndex, shown.questionIndex) * (isGrindMode ? 0.6 : 1);
      if (questionLabel) questionLabel.textContent = (isGrindMode ? '复习 ' : '') + Exam.getQuestionLabel(shown.questionIndex);
      if (atkEnemy) atkEnemy.textContent = Utils.formatCombatNum(qAtk);
      if (hpFillEnemy) hpFillEnemy.style.width = Math.max(0, (qHp / qMax) * 100) + '%';
      if (hpTextEnemy) hpTextEnemy.textContent = Utils.formatCombatNum(Math.max(0, qHp)) + '/' + Utils.formatCombatNum(qMax);
    } else {
      if (questionLabel) questionLabel.textContent = '—';
      if (atkEnemy) atkEnemy.textContent = '0';
      if (hpFillEnemy) hpFillEnemy.style.width = '0%';
      if (hpTextEnemy) hpTextEnemy.textContent = '—';
    }
  },

  updateBattleLog() {
    const el = document.getElementById('battle-log');
    if (!el) return;
    const intro = Exam.BATTLE_LOG_INTRO;
    const maxEvents = Exam.BATTLE_LOG_MAX_EVENTS;
    const log = Exam.battleLog || '';
    const escape = (s) => String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const lines = log.split('\n').filter(Boolean);
    let events = [];
    if (lines[0] === intro) {
      events = lines.slice(1);
    } else {
      events = lines;
    }
    events = events.slice(-maxEvents);
    const parts = ['<span class="battle-log-intro">' + escape(intro) + '</span>'];
    events.forEach((line) => parts.push(escape(line)));
    el.innerHTML = parts.join('<br>');
  },

  renderExamLabel() {
    const el = document.getElementById('exam-label');
    if (el) el.textContent = '试卷' + (Exam.unlockedExamIndex + 1);
  },

  renderQuestionsGrid() {
    const container = document.getElementById('questions-grid');
    if (!container) return;

    container.innerHTML = '';
    const examIdx = Exam.unlockedExamIndex;
    const cur = Exam.getCurrentQuestion();

    for (let i = 0; i < Exam.QUESTIONS_PER_EXAM; i++) {
      const span = document.createElement('span');
      span.className = 'question-chip' + (Exam.completed[examIdx]?.[i] ? ' completed' : '') +
        (cur && cur.examIndex === examIdx && cur.questionIndex === i ? ' current' : '');
      const isExam1E = examIdx === 0 && i === 4;
      const isExam1H = examIdx === 0 && i === 7;
      const isExam1Boss = examIdx === 0 && i === 19;
      const isExam2E = examIdx === 1 && i === 4;
      const isExam2Boss = examIdx === 1 && i === 19;
      const showBook = isExam1E && !Exam.completed[0]?.[4];
      const showAutoRunning = isExam1H && !Exam.completed[0]?.[7];
      const showChapterUnlock = isExam1Boss && !Exam.completed[0]?.[19];
      const showNapMat = isExam2E && !Exam.completed[1]?.[4];
      const showMemoryShelf = isExam2Boss && !Exam.completed[1]?.[19];
      if (showBook || showAutoRunning || showChapterUnlock || showNapMat || showMemoryShelf) {
        span.classList.add('question-chip-book', 'tooltip-btn');
        const tooltip = showMemoryShelf ? '绯想' : (showNapMat ? '窥衡' : (showChapterUnlock ? '锤炼' : (showAutoRunning ? '续航' : '下一题')));
        const icon = showMemoryShelf ? '✦' : (showNapMat ? '◈' : (showChapterUnlock ? '◆' : (showAutoRunning ? '⚡' : '📖')));
        span.setAttribute('data-tooltip', tooltip);
        span.innerHTML = '<span class="question-book-icon">' + icon + '</span>';
      } else {
        span.textContent = '';
      }
      container.appendChild(span);
    }
  },

  updateExamDisplay() {
    if (!Resources.practiceLearned) return;
    this.renderExamLabel();
    this.renderQuestionsGrid();
    this.updateCombatDisplay();
    this.updateBattleLog();
  },

  updateActivityDisplay() {
    const {
      btnThinking,
      btnFocus,
      currentActivityEl,
      placeholder,
      activityDisplay,
      activityText,
      activityRate,
      avatarImg
    } = this.refs;
    const act = Resources.currentActivity;
    const learned = Resources.practiceLearned;

    if (btnThinking) btnThinking.classList.toggle('active', act === 'thinking');
    if (btnFocus) btnFocus.classList.toggle('active', act === 'focus');
    const btnRunning = document.getElementById('btn-collect-running');
    if (btnRunning) btnRunning.classList.toggle('active', act === 'running');

    if (learned) {
      placeholder.classList.add('hidden');
      activityDisplay.classList.add('hidden');
      if (act === 'thinking') currentActivityEl.textContent = '正在收集思维力...';
      else if (act === 'focus') currentActivityEl.textContent = '正在收集专注力...';
      else if (act === 'running') currentActivityEl.textContent = '正在跑步恢复...';
      else currentActivityEl.textContent = '空闲中...';
      return;
    }

    if (act === 'thinking') {
      currentActivityEl.textContent = '正在收集思维力...';
      placeholder.classList.add('hidden');
      activityDisplay.classList.remove('hidden');
      activityText.textContent = '牛客娘正在思考...';
      activityRate.textContent = '';
      if (avatarImg) avatarImg.src = 'pics/learning.png';
    } else if (act === 'focus') {
      currentActivityEl.textContent = '正在收集专注力...';
      placeholder.classList.add('hidden');
      activityDisplay.classList.remove('hidden');
      activityText.textContent = '牛客娘正在专注学习...';
      activityRate.textContent = '';
      if (avatarImg) avatarImg.src = 'pics/learning.png';
    } else {
      currentActivityEl.textContent = '空闲中...';
      placeholder.classList.remove('hidden');
      activityDisplay.classList.add('hidden');
    }
  },

  bindEvents() {
    document.addEventListener('click', (e) => {
      const formulaBtn = e.target.closest('[data-formula]');
      if (formulaBtn) {
        this.openCombatFormula(formulaBtn.dataset.formula);
        return;
      }
      if (e.target?.id === 'btn-close-combat-formula' ||
          e.target?.id === 'modal-combat-formula') {
        document.getElementById('modal-combat-formula')?.classList.add('hidden');
      }
    });
  }
};
