const RankedChallenge = {
  rank: 1,
  records: {},

  isUnlocked() { return typeof Expedition !== 'undefined' && Expedition.cleared >= this.unlockPaper; },

  shuffled(values, rng) {
    const result = values.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  },

  complete(rank, seconds) {
    if (!this.isUnlocked() || !Number.isSafeInteger(rank) || rank < 1 || rank > this.rank || !Number.isFinite(seconds) || seconds <= 0) return false;
    const improved = !this.records[rank] || seconds < this.records[rank];
    if (improved) this.records[rank] = seconds;
    if (rank === this.rank) this.rank++;
    return improved;
  },

  getSnapshot() { return { rank: this.rank, records: { ...this.records } }; },

  loadSnapshot(snapshot) {
    this.rank = Number.isSafeInteger(snapshot?.rank) ? Math.max(1, snapshot.rank) : 1;
    this.records = {};
    for (const [key, time] of Object.entries(snapshot?.records || {})) {
      const rank = Number(key);
      if (Number.isSafeInteger(rank) && rank > 0 && rank < this.rank && Number.isFinite(time) && time > 0) this.records[rank] = time;
    }
  }
};
