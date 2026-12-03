const ChallengeUi = {
  signature: '',
  updateDisplay() {
    const root = document.getElementById('challenge-regions');
    if (!root) return;
    root.classList.toggle('hidden', !Resources.isCampaignUnlocked() || MathSessionUi.hasRunningSession());
    if (root.classList.contains('hidden')) return;
    const signature = JSON.stringify([Resources.mathStage, Challenge.selected, Challenge.active,
      Challenge.records, Challenge.lastDrop, Cards.owned, Cards.slots]);
    if (signature !== this.signature) {
      this.signature = signature;
      const tabs = document.getElementById('challenge-region-tabs');
      tabs.replaceChildren();
      const last = Resources.mathStage;
      const low = last <= 24 ? 1 : Math.max(1, Challenge.selected - 8);
      const high = last <= 24 ? last : Math.min(last, Challenge.selected + 8);
      const stages = [...new Set([1, ...Array.from({ length: high - low + 1 }, (_, i) => low + i),
        ...(Challenge.active ? [Challenge.active] : []), last])].sort((a, b) => a - b);
      for (const stage of stages) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = MathCampaign.rankName(stage);
        button.className = 'region-tab' + (stage === Challenge.selected ? ' selected' : '');
        button.setAttribute('aria-pressed', String(stage === Challenge.selected));
        button.title = Challenge.records[stage] ? `最佳 ${Challenge.records[stage].toFixed(2)}秒` : '尚未通关';
        if (stage === Challenge.active) button.classList.add('running');
        NewFeatureMarks.assign(button, `region-${stage}`, true);
        button.addEventListener('click', () => { Challenge.select(stage); NowCoderGirlIdleApp.refreshUI(); });
        tabs.appendChild(button);
      }
      const record = Challenge.records[Challenge.selected];
      document.getElementById('challenge-record').textContent = record ? `最佳 ${record.toFixed(2)}s` : '';
      const score = document.getElementById('challenge-score');
      score.textContent = `积分 ${Challenge.totalScore()}`;
      score.hidden = !Challenge.totalScore();
      const button = document.getElementById('btn-region-idle');
      button.textContent = Challenge.active === Challenge.selected ? '暂停挂机' : '挂机';
      document.getElementById('challenge-recent').textContent = Object.entries(Challenge.lastDrop)
        .map(([id, count]) => `${CardDefs[id].name} +${Utils.formatNumber(count)}`).join(' · ');
    }
    const progress = document.getElementById('challenge-progress');
    progress.hidden = Challenge.active == null;
    if (Challenge.active != null) {
      const elapsed = Challenge.cycles[Challenge.active]?.elapsed || 0;
      progress.value = elapsed;
      progress.title = `${MathCampaign.rankName(Challenge.active)} · ${(30 - elapsed).toFixed(1)}s`;
    }
  },
  bindEvents() {
    document.getElementById('btn-region-idle')?.addEventListener('click', () => {
      Challenge.toggleIdle();
      Save.saveToCache();
      NowCoderGirlIdleApp.refreshUI();
    });
  }
};
