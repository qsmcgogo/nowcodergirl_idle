const ProgrammingCampaign = {
  ...RankedChallenge,
  unlockPaper: 30,
  annotationBase: 0.86,
  records: {},
  operations: {
    add: { name: '+3', apply: n => n + 3 },
    sub: { name: '−2', apply: n => n - 2 },
    double: { name: '×2', apply: n => n * 2 },
    reverse: { name: '倒序', apply: n => 10 * (n % 10) + Math.floor(n / 10) }
  },

  examTarget(rank) { return Math.ceil(5 * 1.14 ** (rank - 1)); },

  preview(value, action) {
    if (!Object.hasOwn(this.operations, action)) return null;
    const next = this.operations[action].apply(value);
    return next === value || next < 0 || next > 99 ? null : next;
  },

  distances(start) {
    const queue = [start], seen = new Map([[start, 0]]), actions = Object.keys(this.operations);
    for (let i = 0; i < queue.length; i++) {
      const value = queue[i];
      for (const action of actions) {
        const next = this.preview(value, action);
        if (next == null || seen.has(next)) continue;
        seen.set(next, seen.get(value) + 1);
        queue.push(next);
      }
    }
    return seen;
  },

  generateQuestionBatch(rank, count = 16, rng = Math.random) {
    const starts = this.shuffled(Array.from({ length: 99 }, (_, i) => i + 1), rng);
    return starts.slice(0, count).map(start => {
      const reachable = [...this.distances(start)];
      const depth = Math.min(2 + Math.floor(Math.log2(rank)), reachable.at(-1)[1]);
      const goals = reachable.filter(([, distance]) => distance === depth);
      const [target] = goals[Math.floor(rng() * goals.length)];
      return { start, value: start, target, limit: depth + 1, remaining: depth + 1,
        choices: Object.keys(this.operations), get text() { return `${this.value} → ${this.target}`; },
        get sourceTitle() { return `剩余 ${this.remaining} 步`; } };
    });
  },

  execute(question, action) {
    if (question.remaining <= 0 || question.value === question.target) return null;
    const value = this.preview(question.value, action);
    if (value == null) return null;
    question.value = value;
    question.remaining--;
    if (value === question.target) return true;
    return question.remaining ? null : false;
  },

  retry(question) {
    question.value = question.start;
    question.remaining = question.limit;
  }
};
