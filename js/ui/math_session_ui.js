/**
 * 牛客娘挂机游戏 - 数学练习/考试 UI
 */

const MathSessionUi = {
  EXAM_QUESTION_BATCH_SIZE: 32,
  session: null,
  refreshUI: null,
  getSelectedSubject: null,
  getSelectedPracticeStage: null,
  onRankAdvance: null,
  lastResult: null,

  init({ refreshUI, getSelectedSubject, getSelectedPracticeStage, onRankAdvance }) {
    this.refreshUI = refreshUI;
    this.getSelectedSubject = getSelectedSubject;
    this.getSelectedPracticeStage = getSelectedPracticeStage;
    this.onRankAdvance = onRankAdvance;
  },

  reset() {
    this.session = null;
    this.lastResult = null;
    this.renderedChoices = null;
  },

  hasRunningSession() {
    return !!(this.session && !this.session.ended);
  },

  campaignFor(subject) {
    if (subject === 'language') return LanguageCampaign;
    if (subject === 'programming') return ProgrammingCampaign;
    return MathCampaign;
  },

  createSession(mode, stage, subject = 'math') {
    const bonuses = Cards.getBonuses();
    const campaign = this.campaignFor(subject);
    const queued = mode === 'exam' || subject !== 'math';
    const questionQueue = queued ? campaign.generateQuestionBatch(stage, this.EXAM_QUESTION_BATCH_SIZE) : [];
    return {
      mode, subject,
      stage,
      timeLeft: 60 + (bonuses.challengeSeconds || 0),
      elapsed: 0,
      penaltyTotal: 0,
      penalty: 5 * CardEffects.remaining('examPenalty', bonuses),
      bonuses,
      lastClock: performance.now(),
      correct: 0,
      target: mode === 'exam' ? campaign.examTarget(stage) : null,
      questionQueue,
      question: queued ? questionQueue.shift() : MathCampaign.generateQuestion(stage),
      feedback: '',
      feedbackType: '',
      ended: false
    };
  },

  takeNextQuestion() {
    if (!this.session) return null;
    if (this.session.mode === 'exam' || this.session.subject !== 'math') {
      if (!Array.isArray(this.session.questionQueue)) this.session.questionQueue = [];
      if (this.session.questionQueue.length === 0) {
        const campaign = this.campaignFor(this.session.subject);
        this.session.questionQueue.push(...campaign.generateQuestionBatch(
          this.session.stage,
          this.EXAM_QUESTION_BATCH_SIZE
        ));
      }
      return this.session.questionQueue.shift();
    }
    return MathCampaign.generateQuestion(this.session.stage);
  },

  startPractice() {
    if (this.getSelectedSubject?.() !== 'math' || !Resources.isCampaignUnlocked()) return;
    this.lastResult = null;
    this.session = this.createSession('practice', this.getSelectedPracticeStage());
    this.refreshUI?.();
    setTimeout(() => document.getElementById('math-answer-input')?.focus(), 0);
  },

  startExam() {
    if (this.getSelectedSubject?.() !== 'math' || !Resources.isCampaignUnlocked()) return;
    if (!this.spendAnswerTicket()) return;
    this.lastResult = null;
    this.session = this.createSession('exam', Challenge.selected);
    this.refreshUI?.();
    setTimeout(() => document.getElementById('math-answer-input')?.focus(), 0);
  },

  spendAnswerTicket() {
    if (Resources.answerTickets <= 0) {
      DialogUi.alert('兑换答题券后再来试试。', { title: '答题券不足' });
      return false;
    }
    Resources.answerTickets--;
    return true;
  },

  startChoiceSession(mode, subject) {
    const campaign = this.campaignFor(subject);
    if (!campaign.isUnlocked() || this.hasRunningSession() || (mode === 'exam' && !this.spendAnswerTicket())) return;
    this.lastResult = null;
    this.session = this.createSession(mode, campaign.selectedRank, subject);
    this.refreshUI?.();
    document.querySelector('#challenge-answer-choices button:not(:disabled)')?.focus();
  },

  finishSession(message, type = 'success') {
    if (!this.session || this.session.ended) return;
    this.lastResult = { message, type };
    this.session.ended = true;
    this.session.timeLeft = Math.max(0, this.session.timeLeft);
    this.session = null;
  },

  finishPractice() {
    if (!this.session || this.session.mode !== 'practice') return;
    const gained = Resources.getMathPracticeTimeSand(this.session.stage, this.session.correct, this.session.bonuses);
    Resources.addTimeSand(gained);
    if (this.session.subject === 'math') Achievements.achieved.challenge_math_first = true;
    this.finishSession(`+${gained} 时间之砂`, 'success');
  },

  getExamTimeSandReward() {
    if (!this.session || this.session.mode !== 'exam') return 0;
    return Resources.getMathPracticeTimeSand(this.session.stage, this.session.correct, this.session.bonuses) * 10;
  },

  passExam() {
    if (!this.session || this.session.mode !== 'exam') return;
    const gained = this.getExamTimeSandReward();
    Resources.addTimeSand(gained);
    const time = this.session.elapsed + this.session.penaltyTotal;
    const math = this.session.subject === 'math';
    const campaign = math ? Challenge : this.campaignFor(this.session.subject);
    const improved = campaign.complete(this.session.stage, time);
    if (math) this.onRankAdvance?.(Resources.mathStage);
    this.finishSession(`${improved ? '新纪录' : '通过'} · +${gained} 时间之砂`, 'success');
    Save.saveToCache();
  },

  failExam() {
    if (!this.session || this.session.mode !== 'exam') return;
    const gained = this.getExamTimeSandReward();
    Resources.addTimeSand(gained);
    this.finishSession(`未通过，+${gained} 时间之砂`, 'error');
  },

  animateAnswer(correct, penalty = 0) {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const flash = (anchorId, text, kind) => {
      const anchor = document.getElementById(anchorId);
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const effect = document.createElement('span');
      effect.className = `math-answer-effect ${kind}`;
      effect.textContent = text;
      effect.setAttribute('aria-hidden', 'true');
      effect.style.left = `${rect.left + rect.width / 2}px`;
      effect.style.top = `${rect.bottom + 6}px`;
      document.body.appendChild(effect);
      const animation = effect.animate([
        { opacity: 0, transform: 'translate(-50%, 4px) scale(.9)' },
        { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 0.2 },
        { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 0.55 },
        { opacity: 0, transform: `translate(-50%, ${reducedMotion ? 0 : -14}px) scale(1)` }
      ], { duration: reducedMotion ? 400 : 700, easing: 'ease-out' });
      animation.onfinish = () => effect.remove();
      animation.oncancel = () => effect.remove();
    };
    flash('math-question-expression', correct ? 'AC' : 'WA', correct ? 'ac' : 'wa');
    if (!correct) flash('math-session-time', `−${penalty > 0 && penalty < 0.01 ? penalty.toPrecision(2) : +penalty.toFixed(2)}s`, 'penalty');
  },

  submitAnswer() {
    this.tick();
    if (!this.session || this.session.ended || this.session.subject !== 'math' || !this.session.question) return;
    const input = document.getElementById('math-answer-input');
    if (!input) return;
    const value = input.value.trim();
    if (value === '') return;
    const answer = Number(value);
    const isCorrect = Number.isFinite(answer) && answer === this.session.question.answer;
    input.value = '';
    this.gradeAnswer(isCorrect);
  },

  submitChoice(action) {
    this.tick();
    const question = this.session?.question;
    if (!question?.choices?.includes(action)) return;
    const result = this.session.subject === 'programming' ? ProgrammingCampaign.execute(question, action) : action === question.answer;
    if (result == null) this.refreshUI?.();
    else this.gradeAnswer(result);
  },

  gradeAnswer(isCorrect) {
    this.animateAnswer(isCorrect, Math.min(this.session.timeLeft, this.session.penalty));

    if (isCorrect) {
      this.session.correct += 1;
      if (this.session.mode === 'exam' && this.session.correct >= this.session.target) {
        this.passExam();
      } else {
        this.session.question = this.takeNextQuestion();
      }
    } else {
      this.session.penaltyTotal += this.session.penalty;
      this.session.timeLeft = Math.max(0, this.session.timeLeft - this.session.penalty);
      if (this.session.timeLeft <= 0) {
        if (this.session.mode === 'practice') this.finishPractice();
        else this.failExam();
      } else {
        this.session.question = this.takeNextQuestion();
      }
    }
    this.refreshUI?.();
  },

  tick(deltaSeconds) {
    if (!this.session || this.session.ended) return;
    const now = performance.now();
    deltaSeconds = Math.max(0, (now - this.session.lastClock) / 1000);
    this.session.lastClock = now;
    this.session.elapsed += deltaSeconds;
    this.session.timeLeft = Math.max(0, this.session.timeLeft - deltaSeconds);
    if (this.session.timeLeft > 0) return;
    if (this.session.mode === 'practice') this.finishPractice();
    else this.failExam();
  },

  updateDisplay() {
    const panel = document.getElementById('math-session-panel');
    if (!panel) return;
    panel.classList.toggle('hidden', !this.session);
    if (!this.session) return;

    const modeEl = document.getElementById('math-session-mode');
    const titleEl = document.getElementById('math-session-title');
    const timeEl = document.getElementById('math-session-time');
    const correctEl = document.getElementById('math-session-correct');
    const sourceEl = document.getElementById('math-question-source');
    const exprEl = document.getElementById('math-question-expression');
    const feedbackEl = document.getElementById('math-session-feedback');
    const input = document.getElementById('math-answer-input');
    const answerForm = document.getElementById('math-answer-form');
    const choicesEl = document.getElementById('challenge-answer-choices');
    const retryBtn = document.getElementById('btn-retry-puzzle');
    const submitBtn = document.querySelector('#math-answer-form button[type="submit"]');
    const endBtn = document.getElementById('btn-end-math-session');
    const math = this.session.subject === 'math';
    const programming = this.session.subject === 'programming';

    if (modeEl) modeEl.textContent = this.session.mode === 'exam' ? '考试' : '练习';
    if (titleEl) {
      const targetText = this.session.mode === 'exam' ? ` · 目标 ${this.session.target} 题` : '';
      const title = math ? `${MathCampaign.getStageLabel(this.session.stage)} · ${MathCampaign.getStageTitle(this.session.stage)}` :
        `${programming ? '编程' : '语文'} · ${MathCampaign.rankName(this.session.stage)}`;
      titleEl.textContent = title + targetText;
    }
    if (timeEl) timeEl.textContent = this.session.timeLeft.toFixed(1) + 's';
    if (correctEl) correctEl.textContent = this.session.mode === 'exam'
      ? `${this.session.correct}/${this.session.target}`
      : String(this.session.correct);
    if (sourceEl && this.session.question) {
      const { sourceLabel, sourceTitle } = this.session.question;
      sourceEl.textContent = sourceLabel ? `${sourceLabel} · ${sourceTitle}` : sourceTitle;
    }
    if (exprEl && this.session.question) {
      if (math) exprEl.innerHTML = this.session.question.html;
      else exprEl.textContent = this.session.question.text;
    }
    if (answerForm) answerForm.hidden = !math;
    if (retryBtn) {
      retryBtn.hidden = !programming;
      retryBtn.disabled = !programming || this.session.question.limit === this.session.question.remaining;
    }
    if (choicesEl) {
      choicesEl.hidden = math;
      if (!math && this.renderedChoices !== this.session.question) {
        this.renderedChoices = this.session.question;
        const previousIndex = [...choicesEl.children].indexOf(document.activeElement);
        choicesEl.replaceChildren(...this.session.question.choices.map(action => {
          const button = document.createElement('button');
          button.type = 'button';
          button.dataset.action = action;
          button.textContent = programming ? ProgrammingCampaign.operations[action].name : action;
          return button;
        }));
        if (previousIndex >= 0) choicesEl.children[previousIndex]?.focus();
      }
      if (programming) for (const button of choicesEl.children) {
        const next = ProgrammingCampaign.preview(this.session.question.value, button.dataset.action);
        button.disabled = next == null;
        button.title = next == null ? '不可执行' : `→ ${next}`;
      }
    }
    if (feedbackEl) {
      feedbackEl.textContent = this.session.feedback || '';
      feedbackEl.className = 'math-session-feedback' + (this.session.feedbackType ? ' ' + this.session.feedbackType : '');
    }
    if (input) input.disabled = this.session.ended;
    if (submitBtn) submitBtn.disabled = this.session.ended;
    if (endBtn) endBtn.textContent = this.session.ended ? '关闭' : '结束';
  },

  bindEvents() {
    const btnStartMathPractice = document.getElementById('btn-start-math-practice');
    const btnStartMathExam = document.getElementById('btn-start-math-exam');
    const mathAnswerForm = document.getElementById('math-answer-form');
    const btnEndMathSession = document.getElementById('btn-end-math-session');
    if (btnStartMathPractice) btnStartMathPractice.addEventListener('click', () => this.startPractice());
    if (btnStartMathExam) btnStartMathExam.addEventListener('click', () => this.startExam());
    for (const subject of ['language', 'programming']) for (const mode of ['practice', 'exam']) {
      document.getElementById(`btn-start-${subject}-${mode}`)?.addEventListener('click', () => this.startChoiceSession(mode, subject));
    }
    document.getElementById('challenge-answer-choices')?.addEventListener('click', event => {
      const button = event.target.closest('[data-action]');
      if (button) this.submitChoice(button.dataset.action);
    });
    document.getElementById('btn-retry-puzzle')?.addEventListener('click', () => {
      this.tick();
      if (this.session?.subject !== 'programming') return;
      ProgrammingCampaign.retry(this.session.question);
      this.refreshUI?.();
    });
    if (mathAnswerForm) {
      mathAnswerForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.submitAnswer();
      });
    }
    if (btnEndMathSession) {
      btnEndMathSession.addEventListener('click', () => {
        if (!this.session) return;
        if (!this.session.ended && this.session.mode === 'practice') this.finishPractice();
        else if (!this.session.ended) this.failExam();
        this.refreshUI?.();
      });
    }
  }
};
