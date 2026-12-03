/** Application shell: tabs, the shared clock, and cross-panel updates. */
const NowCoderGirlIdleApp = (() => {
  const $ = id => document.getElementById(id);
  let activePanel = 'daily';
  let pendingAchievementUpdate = true;
  const panels = ['daily', 'roster', 'recruit', 'shop', 'skilltree', 'campaign', 'cards', 'rebirth', 'transcend'];

  function renderChallengeRanks(subject, campaign) {
    const select = $(subject + '-current-rank');
    const key = `${campaign.rank}:${campaign.selectedRank}`;
    if (select.dataset.ranks === key) return;
    select.dataset.ranks = key;
    const low = campaign.rank <= 16 ? 1 : Math.max(1, campaign.selectedRank - 5);
    const high = campaign.rank <= 16 ? campaign.rank : Math.min(campaign.rank, campaign.selectedRank + 5);
    const ranks = [...new Set([1, ...Array.from({ length: high - low + 1 }, (_, i) => low + i), campaign.rank])];
    select.replaceChildren(...ranks.map(rank => new Option(MathCampaign.rankName(rank), rank)));
    select.value = campaign.selectedRank;
    select.disabled = campaign.rank <= 1;
  }

  function availability() {
    return {
      daily: true, roster: true, recruit: Expedition.isRecruitmentOpen(), shop: Expedition.isShopOpen(),
      skilltree: Expedition.rebirthCount > 0, campaign: Resources.isCampaignUnlocked(),
      cards: Cards.isUnlocked(), rebirth: Expedition.isRebirthOpen(), transcend: Expedition.isTranscendenceOpen()
    };
  }

  function updateMath() {
    const running = MathSessionUi.hasRunningSession();
    $('campaign-hub-view').classList.toggle('session-active', running);
    $('campaign-current-rank').textContent = MathCampaign.rankName(Challenge.selected);
    for (const [subject, campaign, revealed] of [['language', LanguageCampaign, true], ['programming', ProgrammingCampaign, LanguageCampaign.isUnlocked()]]) {
      const open = campaign.isUnlocked();
      $(subject + '-lock').hidden = open || !revealed;
      $(subject + '-region-card').hidden = !open;
      if (open) renderChallengeRanks(subject, campaign);
      const annotation = $(subject + '-annotation');
      const score = open ? campaign.annotationScore() : 0;
      annotation.hidden = !score;
      if (score) {
        const label = subject === 'language' ? '受到伤害' : '首领有效防御';
        const result = `${label} ×${Number((campaign.annotationBase ** score).toPrecision(4))}`;
        if (annotation.textContent !== result) annotation.textContent = result;
        annotation.title = `纪录批注 ${Number(score.toFixed(2))}`;
      }
      NewFeatureMarks.assign($(`btn-start-${subject}-practice`), subject + '-practice', open);
    }
    const result = MathSessionUi.lastResult;
    const output = $('campaign-result');
    output.classList.toggle('hidden', !result || running);
    output.classList.toggle('success', result?.type === 'success');
    output.classList.toggle('error', result?.type === 'error');
    output.textContent = result?.message || '';
    MathSessionUi.updateDisplay();
    ChallengeUi.updateDisplay();
  }

  function refreshUI() {
    const available = availability();
    const shell = document.querySelector('.expedition-shell');
    const focus = activePanel === 'campaign' && MathSessionUi.hasRunningSession();
    shell.classList.toggle('math-focus', focus);
    document.body.classList.toggle('math-focus-page', focus);
    for (const panel of panels) {
      const button = $('tab-' + panel);
      button.hidden = !available[panel];
      if (!['daily', 'roster'].includes(panel)) NewFeatureMarks.assign(button, 'expedition-' + panel, available[panel]);
    }
    ExpeditionUi.observeBattle();
    ExpeditionUi.updateResources();
    if (activePanel === 'daily') ExpeditionUi.updateBattle();
    if (activePanel === 'roster') ExpeditionUi.updateRoster();
    if (activePanel === 'recruit') ExpeditionUi.updateRecruitment();
    if (activePanel === 'shop') ShopUi.update();
    if (activePanel === 'skilltree') ExpeditionUi.updateTree();
    if (activePanel === 'campaign') updateMath();
    if (activePanel === 'rebirth') ExpeditionUi.updateRebirth();
    if (activePanel === 'transcend') ExpeditionUi.updateTranscendence();
    if (activePanel === 'cards') CardsUi.updateDisplay();
    if (pendingAchievementUpdate) {
      pendingAchievementUpdate = false;
      Achievements.updateProgress();
      AchievementsUi.updateDisplay();
    }
    NewFeatureMarks.apply();
  }

  function switchPanel(panel) {
    if (!availability()[panel] || (MathSessionUi.hasRunningSession() && panel !== 'campaign')) return;
    activePanel = panel;
    for (const id of panels) {
      const selected = panel === id;
      $('panel-' + id).classList.toggle('hidden', !selected);
      $('tab-' + id).classList.toggle('active', selected);
      $('tab-' + id).setAttribute('aria-pressed', String(selected));
    }
    refreshUI();
  }

  function restoreUi() {
    ExpeditionUi.reset();
    ShopUi.reset();
    MathSessionUi.reset();
    CardsUi.resetSelection();
    AchievementsUi.resetCategory();
    pendingAchievementUpdate = true;
    Game.lastUpdateTime = Game.lastAutoSave = Date.now();
    switchPanel('daily');
  }

  function importSaveFromBase64(base64, modal, button, status) {
    if (!Save.importFromBase64((base64 || '').trim())) {
      UiHelpers.setModalStatus(status, '无法读取存档。');
      return false;
    }
    restoreUi();
    Save.saveToCache();
    modal?.classList.add('hidden');
    UiHelpers.setTemporaryButtonText(button, '加载成功', '加载');
    return true;
  }

  function start() {
    Game.init();
    ExpeditionUi.reset();
    const update = () => { pendingAchievementUpdate = true; refreshUI(); };
    CardsUi.init({ refreshUI: update, getActivePanel: () => activePanel });
    AchievementsUi.init({ refreshUI: update });
    MathSessionUi.init({ refreshUI: update, getSelectedSubject: () => 'math', getSelectedPracticeStage: () => Challenge.selected });
    for (const [subject, campaign] of [['language', LanguageCampaign], ['programming', ProgrammingCampaign]]) {
      $(subject + '-current-rank').addEventListener('change', event => {
        if (!MathSessionUi.hasRunningSession() && campaign.select(Number(event.target.value))) update();
      });
    }
    TimeSandUi.init({ refreshUI: update, switchPanel });
    SaveUi.init({ refreshUI: update, importSaveFromBase64 });

    document.querySelector('.expedition-nav').addEventListener('click', event => {
      const button = event.target.closest('[data-view]');
      if (button) switchPanel(button.dataset.view);
    });
    const achievements = $('modal-achievements');
    $('btn-achievements').addEventListener('click', () => { achievements.classList.remove('hidden'); update(); });
    $('btn-close-achievements').addEventListener('click', () => achievements.classList.add('hidden'));
    achievements.addEventListener('click', event => { if (event.target === achievements) achievements.classList.add('hidden'); });
    $('btn-reset').addEventListener('click', async () => {
      if (!await DialogUi.confirm('所有进度都会清空。', { title: '重置游戏？', accept: '重置', danger: true })) return;
      Resources.loadSnapshot({});
      Cards.reset();
      Challenge.reset();
      LanguageCampaign.loadSnapshot(null);
      ProgrammingCampaign.loadSnapshot(null);
      Achievements.init();
      Expedition.reset();
      Exam.init();
      Battle.loadSnapshot(null);
      Buildings.reset();
      SkillTree.reset();
      Rebirth.reset();
      $('modal-settings').classList.add('hidden');
      restoreUi();
      Save.saveToCache();
    });

    CardsUi.bindEvents();
    MathSessionUi.bindEvents();
    ChallengeUi.bindEvents();
    SaveUi.bindEvents();
    TimeSandUi.bindEvents();
    ExpeditionUi.bindEvents(update);
    ShopUi.bindEvents(update);
    Tooltips.init();
    NewFeatureMarks.init();
    switchPanel('daily');
    Achievements.onUnlock = def => AchievementsUi.showToast(def);
    let achievementClock = 0;
    setInterval(() => {
      Game.tick();
      MathSessionUi.tick();
      if (++achievementClock >= 10) { achievementClock = 0; pendingAchievementUpdate = true; }
      refreshUI();
    }, 100);
    window.addEventListener('beforeunload', () => Save.saveToCache());
  }

  return { start, refreshUI };
})();
