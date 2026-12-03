/** Math regions and independent, count-based card rewards. */
const Challenge = {
  selected: 1,
  active: null,
  idleInitialized: false,
  records: {},
  cycles: {},
  recent: {},
  lastDrop: {},
  revision: 0,
  reset() {
    this.selected = 1;
    this.active = null;
    this.idleInitialized = false;
    this.records = {};
    this.cycles = {};
    this.recent = {};
    this.lastDrop = {};
    this.revision++;
  },
  isOpen(stage) {
    return Resources.isCampaignUnlocked() && Number.isSafeInteger(stage) && stage >= 1 && stage <= Resources.mathStage;
  },
  startDefaultIdle() {
    if (this.idleInitialized || !this.isOpen(1)) return;
    this.idleInitialized = true;
    if (this.active == null) this.active = 1;
    this.revision++;
  },
  select(stage) {
    if (!this.isOpen(stage)) return false;
    this.selected = stage;
    this.revision++;
    return true;
  },
  toggleIdle() {
    if (!this.isOpen(this.selected)) return;
    this.idleInitialized = true;
    this.active = this.active === this.selected ? null : this.selected;
    this.revision++;
  },
  complete(stage, elapsed) {
    if (!this.isOpen(stage) || !Number.isFinite(elapsed) || elapsed <= 0) return false;
    const improved = !this.records[stage] || elapsed < this.records[stage];
    if (improved) this.records[stage] = elapsed;
    Resources.mathStage = Math.max(Resources.mathStage, stage + 1);
    this.revision++;
    return improved;
  },
  score(stage) {
    const t = this.records[stage];
    return t ? Math.max(1, Math.floor(60 / t)) : 0;
  },
  totalScore() { return Object.keys(this.records).reduce((sum, s) => sum + this.score(s), 0); },
  multiplier(stage) {
    const total = this.totalScore();
    const local = this.records[stage] ? Math.max(1, 60 / this.records[stage]) ** 0.8 : 1;
    return local * (1 + total / 10) ** 2 * 2 ** (total / 40) * CardEffects.multiplier('cardDrop');
  },
  pool(stage) {
    const entries = [
      ['number_candy', 0.3],
      [MathCardData[1 + Math.floor((stage - 1) / 2) % 5][0], 0.05],
      [MathCardData[Math.floor((stage - 1) / 5) % 2 === 0 ? 6 : 7][0], 0.005]
    ];
    if (this.records[stage]) entries.push([MathCardData[8 + (stage - 1) % 10][0], 0.005 * 0.7 ** (stage - 1)]);
    return entries;
  },
  // Geometric skipping gives an exact binomial sample without one random draw per cycle.
  binomial(n, p) {
    if (p <= 0) return 0;
    if (p >= 1) return n;
    if (p > 0.5) return n - this.binomial(n, 1 - p);
    const logFailure = Math.log1p(-p);
    let index = 0, result = 0;
    while (index < n) {
      index += Math.floor(Math.log1p(-Math.random()) / logFailure) + 1;
      if (index <= n) result++;
    }
    return result;
  },
  settle(rates, rounds) {
    this.lastDrop = {};
    rates.forEach(([id, rate]) => {
      const lastCount = Math.floor(rate) + this.binomial(1, rate % 1);
      const count = Math.floor(rate) * (rounds - 1) + this.binomial(rounds - 1, rate % 1) + lastCount;
      if (lastCount > 0) this.lastDrop[id] = lastCount;
      if (count > 0) {
        Cards.addCard(id, count);
        this.recent[id] = (this.recent[id] || 0) + count;
      }
    });
    this.revision++;
  },
  tick(seconds) {
    this.startDefaultIdle();
    const stage = this.active;
    if (!this.isOpen(stage) || !Number.isFinite(seconds) || seconds <= 0) return;
    let cycle = this.cycles[stage];
    const rates = () => this.pool(stage).map(([id, p]) => [id, p * this.multiplier(stage)]);
    if (!cycle) cycle = this.cycles[stage] = { elapsed: 0, rates: rates() };
    const first = Math.min(seconds, 30 - cycle.elapsed);
    cycle.elapsed += first;
    seconds -= first;
    if (cycle.elapsed < 30) return;
    this.settle(cycle.rates, 1);
    let nextRates = rates();
    // A first copy can improve the next cycle even when unequipped.
    while (seconds >= 30 && this.pool(stage).some(([id]) => CardDefs[id].baseBonus.cardDrop && !Cards.getHighestLevel(id))) {
      this.settle(nextRates, 1);
      seconds -= 30;
      nextRates = rates();
    }
    const rounds = Math.floor(seconds / 30);
    if (rounds) this.settle(nextRates, rounds);
    this.cycles[stage] = { elapsed: seconds % 30, rates: nextRates };
  },
  getSnapshot() {
    return { selected: this.selected, active: this.active, idleInitialized: this.idleInitialized, records: { ...this.records },
      cycles: JSON.parse(JSON.stringify(this.cycles)), recent: { ...this.recent } };
  },
  loadSnapshot(data) {
    this.reset();
    if (!data) {
      for (let i = 1; i < Math.min(Resources.mathStage, MathCampaign.TEMPLATE_COUNT); i++) this.records[i] = 60;
      this.startDefaultIdle();
      return;
    }
    for (const key of new Set([...Object.keys(data.records || {}), ...Object.keys(data.cycles || {})])) {
      const i = Number(key);
      if (!Number.isSafeInteger(i) || i < 1 || i > Resources.mathStage) continue;
      const t = Number(data.records?.[i]);
      if (Number.isFinite(t) && t > 0) this.records[i] = t;
      const cycle = data.cycles?.[i];
      if (cycle && Number.isFinite(cycle.elapsed) && cycle.elapsed >= 0 && cycle.elapsed < 30 &&
        Array.isArray(cycle.rates) && cycle.rates.every(([id, p]) =>
          this.pool(i).some(([valid]) => valid === id) && Number.isFinite(p) && p >= 0)) {
        this.cycles[i] = cycle;
      }
    }
    if (this.isOpen(data.selected)) this.selected = data.selected;
    if (this.isOpen(data.active)) this.active = data.active;
    this.idleInitialized = data.idleInitialized ?? (this.isOpen(1) && Object.hasOwn(data, 'active'));
    this.startDefaultIdle();
    Object.entries(data.recent || {}).forEach(([id, n]) => {
      if (CardDefs[id] && Number.isFinite(n) && n > 0) this.recent[id] = Math.floor(n);
    });
  }
};
