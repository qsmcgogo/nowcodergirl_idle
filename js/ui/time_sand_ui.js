/**
 * 牛客娘挂机游戏 - 时间之砂兑换与快进 UI
 */

const TimeSandUi = {
  fastForwardMinutes: 10,
  ticketCount: 1,
  lastFastForwardReport: null,
  refreshUI: null,
  switchPanel: null,

  init({ refreshUI, switchPanel }) {
    this.refreshUI = refreshUI;
    this.switchPanel = switchPanel;
  },

  clampState() {
    const maxMinutes = Math.floor(Resources.timeSand / Resources.getFastForwardCost(1));
    const maxTickets = Math.floor(Resources.timeSand / Resources.TIME_SAND_PER_TICKET);
    this.fastForwardMinutes = Math.max(1, Math.floor(this.fastForwardMinutes || 1));
    this.ticketCount = Math.max(1, Math.floor(this.ticketCount || 1));
    if (maxMinutes > 0) this.fastForwardMinutes = Math.min(this.fastForwardMinutes, maxMinutes);
    if (maxTickets > 0) this.ticketCount = Math.min(this.ticketCount, maxTickets);
  },

  updateModal() {
    this.clampState();
    const balanceEl = document.getElementById('exchange-time-sand-balance');
    const minutesEl = document.getElementById('exchange-ff-minutes');
    const ffCostEl = document.getElementById('exchange-ff-cost');
    const ticketCountEl = document.getElementById('exchange-ticket-count');
    const ticketCostEl = document.getElementById('exchange-ticket-cost');
    const btnFastForward = document.getElementById('btn-exchange-fast-forward');
    const btnTicket = document.getElementById('btn-exchange-ticket');
    const maxMinutes = Math.floor(Resources.timeSand / Resources.getFastForwardCost(1));
    const maxTickets = Math.floor(Resources.timeSand / Resources.TIME_SAND_PER_TICKET);
    const ffCost = Resources.getFastForwardCost(this.fastForwardMinutes);
    const ticketCost = Resources.getTicketExchangeCost(this.ticketCount);

    if (balanceEl) balanceEl.textContent = Utils.formatNumber(Resources.timeSand);
    if (minutesEl) minutesEl.textContent = this.fastForwardMinutes;
    if (ffCostEl) ffCostEl.textContent = Utils.formatNumber(ffCost);
    if (ticketCountEl) ticketCountEl.textContent = this.ticketCount;
    if (ticketCostEl) ticketCostEl.textContent = Utils.formatNumber(ticketCost);
    if (btnFastForward) btnFastForward.disabled = maxMinutes <= 0 || ffCost > Resources.timeSand || Expedition.isFighting();
    if (btnTicket) btnTicket.disabled = maxTickets <= 0 || ticketCost > Resources.timeSand;
  },

  openModal() {
    const modal = document.getElementById('modal-time-sand');
    const status = document.getElementById('exchange-status');
    if (Resources.timeSand >= Resources.getFastForwardCost(1)) {
      this.fastForwardMinutes = Math.min(10, Math.floor(Resources.timeSand / Resources.getFastForwardCost(1)));
    } else {
      this.fastForwardMinutes = 10;
    }
    this.ticketCount = 1;
    UiHelpers.setModalStatus(status, '');
    this.updateModal();
    modal?.classList.remove('hidden');
  },

  renderFastForwardReport(report) {
    this.lastFastForwardReport = report;
    const modal = document.getElementById('modal-fast-forward-report');
    const summary = document.getElementById('fast-forward-report-summary');
    const list = document.getElementById('fast-forward-report-list');
    if (!modal || !list) return;
    const resourceLabels = {
      thinkingPower: '思维力',
      focusPower: '专注力',
      inspiration: '灵感',
      timeSand: '时间之砂',
      answerTickets: '答题券',
      rebirthDust: '转生点'
    };
    if (summary) summary.textContent = '已快进 ' + report.durationMinutes + ' 分钟。';
    list.innerHTML = '';

    const sections = [
      {
        title: '卡片',
        rows: Object.entries(report.cards || {}).filter(([, n]) => n > 0)
          .map(([id, n]) => ({ label: CardDefs[id].name, value: '+' + Utils.formatNumber(n) }))
      },
      {
        title: '资源',
        rows: Object.entries(report.resources || {})
          .filter(([, data]) => Math.abs(data.gained || 0) > 0.0001)
          .map(([key, data]) => ({
            label: resourceLabels[key] || key,
            value: (data.gained >= 0 ? '+' : '') + Utils.formatNumber(data.gained)
          }))
      },
      {
        title: '远征挂机',
        rows: typeof Expedition !== 'undefined' ? [
          { label: '收成次数', value: '+' + (report.mainBattle?.cycles || 0) },
          { label: '演算晶核', value: '+' + (report.mainBattle?.cores || 0) },
          { label: '数字软糖', value: '+' + (report.mainBattle?.cardDrops || 0) },
          ...Object.entries(report.mainBattle?.equipment || {}).map(([id, count]) =>
            ({ label: ExpeditionGear.defs[id].name, value: '+' + count }))
        ].filter(row => row.value !== '+0') : [
          { label: '完成题目', value: '+' + (report.mainBattle?.questionsCleared || 0) },
          { label: '解锁试卷', value: '+' + (report.mainBattle?.examsUnlocked || 0) },
          { label: '获得灵感', value: '+' + Utils.formatNumber(report.mainBattle?.inspirationGained || 0) },
          { label: '战败次数', value: String(report.mainBattle?.defeats || 0) }
        ].filter(row => row.value !== '+0' && row.value !== '0')
      }
    ];

    sections.forEach((section) => {
      if (!section.rows.length) return;
      const block = document.createElement('section');
      block.className = 'fast-forward-report-section';
      const rows = section.rows.map((row) =>
        `<div class="fast-forward-report-row"><span>${row.label}</span><strong>${row.value}</strong></div>`
      ).join('');
      block.innerHTML = `<h4>${section.title}</h4>${rows}`;
      list.appendChild(block);
    });

    if (!list.children.length) {
      const block = document.createElement('section');
      block.className = 'fast-forward-report-section';
      block.innerHTML = '<h4>暂无收益</h4><div class="fast-forward-report-row"><span>当前没有可快进结算的系统。</span><strong>-</strong></div>';
      list.appendChild(block);
    }
    modal.classList.remove('hidden');
  },

  redeemFastForward() {
    const status = document.getElementById('exchange-status');
    if (Expedition.isFighting()) {
      UiHelpers.setModalStatus(status, '战斗结束后可快进。');
      this.updateModal();
      return;
    }
    const cost = Resources.getFastForwardCost(this.fastForwardMinutes);
    if (!Resources.spendTimeSand(cost)) {
      UiHelpers.setModalStatus(status, '时间之砂不足。');
      this.updateModal();
      return;
    }
    const modal = document.getElementById('modal-time-sand');
    const clock = document.getElementById('fast-forward-clock');
    modal?.classList.add('hidden');
    clock?.classList.remove('hidden');
    setTimeout(() => {
      const report = Game.fastForward(this.fastForwardMinutes);
      Achievements.recordFastForward();
      Save.saveToCache();
      clock?.classList.add('hidden');
      this.switchPanel?.('daily');
      this.renderFastForwardReport(report);
      this.refreshUI?.();
    }, 900);
  },

  redeemTickets() {
    const status = document.getElementById('exchange-status');
    if (!Resources.exchangeAnswerTickets(this.ticketCount)) {
      UiHelpers.setModalStatus(status, '时间之砂不足。');
      this.updateModal();
      return;
    }
    UiHelpers.setModalStatus(status, '已兑换 ' + this.ticketCount + ' 张答题券。');
    this.updateModal();
    this.refreshUI?.();
  },

  bindEvents() {
    const modalTimeSand = document.getElementById('modal-time-sand');
    const btnOpenTimeSand = document.getElementById('btn-open-time-sand');
    const btnCloseTimeSand = document.getElementById('btn-close-time-sand');
    const btnFfMinus = document.getElementById('btn-ff-minus');
    const btnFfPlus = document.getElementById('btn-ff-plus');
    const btnFfMax = document.getElementById('btn-ff-max');
    const btnTicketMinus = document.getElementById('btn-ticket-minus');
    const btnTicketPlus = document.getElementById('btn-ticket-plus');
    const btnTicketMax = document.getElementById('btn-ticket-max');
    const btnExchangeFastForward = document.getElementById('btn-exchange-fast-forward');
    const btnExchangeTicket = document.getElementById('btn-exchange-ticket');
    const modalFastForwardReport = document.getElementById('modal-fast-forward-report');
    const btnCloseFastForwardReport = document.getElementById('btn-close-fast-forward-report');

    if (btnOpenTimeSand) btnOpenTimeSand.addEventListener('click', () => this.openModal());
    if (btnCloseTimeSand) btnCloseTimeSand.addEventListener('click', () => modalTimeSand?.classList.add('hidden'));
    if (modalTimeSand) modalTimeSand.addEventListener('click', (e) => {
      if (e.target === modalTimeSand) modalTimeSand.classList.add('hidden');
    });
    if (btnFfMinus) btnFfMinus.addEventListener('click', () => {
      this.fastForwardMinutes = Math.max(1, this.fastForwardMinutes - 1);
      this.updateModal();
    });
    if (btnFfPlus) btnFfPlus.addEventListener('click', () => {
      this.fastForwardMinutes += 1;
      this.updateModal();
    });
    if (btnFfMax) btnFfMax.addEventListener('click', () => {
      this.fastForwardMinutes = Math.max(1, Math.floor(Resources.timeSand / Resources.getFastForwardCost(1)));
      this.updateModal();
    });
    if (btnTicketMinus) btnTicketMinus.addEventListener('click', () => {
      this.ticketCount = Math.max(1, this.ticketCount - 1);
      this.updateModal();
    });
    if (btnTicketPlus) btnTicketPlus.addEventListener('click', () => {
      this.ticketCount += 1;
      this.updateModal();
    });
    if (btnTicketMax) btnTicketMax.addEventListener('click', () => {
      this.ticketCount = Math.max(1, Math.floor(Resources.timeSand / Resources.TIME_SAND_PER_TICKET));
      this.updateModal();
    });
    if (btnExchangeFastForward) btnExchangeFastForward.addEventListener('click', () => this.redeemFastForward());
    if (btnExchangeTicket) btnExchangeTicket.addEventListener('click', () => this.redeemTickets());
    if (btnCloseFastForwardReport) btnCloseFastForwardReport.addEventListener('click', () => {
      modalFastForwardReport?.classList.add('hidden');
    });
    if (modalFastForwardReport) modalFastForwardReport.addEventListener('click', (e) => {
      if (e.target === modalFastForwardReport) modalFastForwardReport.classList.add('hidden');
    });
  }
};
