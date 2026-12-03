const ExpeditionGear = {
  slots: {
    weapon: { label: '武器', type: 'weapon' },
    armor: { label: '防具', type: 'armor' },
    accessory: { label: '饰品 1', type: 'accessory' },
    accessory2: { label: '饰品 2', type: 'accessory' }
  },
  defs: {
    pencil: { name: '木芯铅笔', rarity: 'N', slot: 'weapon', stats: { attack: 2 } },
    sleeve: { name: '练习护腕', rarity: 'N', slot: 'armor', stats: { defense: 3, hp: 6 } },
    charm: { name: '计时挂坠', rarity: 'N', slot: 'accessory', stats: { speed: 1.5 } },
    nib: { name: '校准笔尖', rarity: 'R', slot: 'weapon', stats: { attack: 4, speed: 1 } },
    binder: { name: '覆页护甲', rarity: 'R', slot: 'armor', stats: { defense: 6, hp: 10 } },
    bookmark: { name: '回响书签', rarity: 'R', slot: 'accessory', stats: { attack: 2, speed: 2.5 } },
    prism: { name: '裂解棱镜', rarity: 'SR', slot: 'weapon', stats: { attack: 7, speed: 2 } },
    plate: { name: '恒量甲片', rarity: 'SR', slot: 'armor', stats: { defense: 10, hp: 18 } },
    dial: { name: '矩阵表盘', rarity: 'SR', slot: 'accessory', stats: { speed: 4, hp: 10 } },
    crest: { name: '幂之徽', rarity: 'SR', slot: 'accessory', stats: { attack: 4, defense: 4, speed: 3 } },
    crossover: { name: '交域调音叉', rarity: 'SSR', slot: 'weapon', stats: { attack: 28, speed: 6 } },
    originSeal: { name: '原点环印', rarity: 'UR', slot: 'accessory', stats: { attack: 22, defense: 25, hp: 75, speed: 9 } }
  },
  firstClear: ['pencil', 'sleeve', 'charm', 'nib', 'binder', 'bookmark', 'prism', 'plate', 'dial', 'crest'],
  extensionRewards: ['prism', 'plate', 'dial', 'crest'],
  dropRates: { N: 0.08, R: 0.021, SR: 0.004 },
  sellPrices: { N: 30, R: 90, SR: 260, SSR: 1400, UR: 6000 },
  transcendDrops: [
    { node: 'horizon', stage: 35, id: 'originSeal', chance: 0.00022 },
    { node: 'forge', stage: 20, id: 'crossover', chance: 0.0014 }
  ],
  catalog: {
    pencil: { price: 90 },
    sleeve: { price: 90 },
    charm: { price: 90 },
    crossover: { price: 6000, minStage: 20, node: 'forge', limit: 1 },
    originSeal: { price: 24000, minStage: 35, node: 'horizon', limit: 1 }
  },

  clearReward(paper) {
    return this.firstClear[paper - 1] ??
      this.extensionRewards[(paper - this.firstClear.length - 1) % this.extensionRewards.length];
  },

  clearRewardsThrough(paper) {
    return Array.from({ length: paper }, (_, index) => this.clearReward(index + 1));
  },

  fits(slot, id) {
    return Object.hasOwn(this.slots, slot) && Object.hasOwn(this.defs, id) &&
      this.slots[slot].type === this.defs[id].slot;
  },

  sellPrice(id) {
    return Object.hasOwn(this.defs, id) ? (this.defs[id].sellPrice ?? this.sellPrices[this.defs[id].rarity] ?? 0) : 0;
  },

  statLabel: { attack: '攻击', defense: '防御', hp: '血量', speed: '速度' },

  describe(id) {
    return Object.entries(this.defs[id].stats).map(([key, value]) => `${this.statLabel[key]} +${value}`).join(' / ');
  },

  roll(stage, rng, nodes = {}) {
    const roll = rng();
    let ceiling = 0;
    for (const drop of this.transcendDrops) {
      if (!nodes[drop.node] || stage < drop.stage) continue;
      ceiling += drop.chance;
      if (roll < ceiling) return drop.id;
    }
    for (const [rarity, chance] of Object.entries(this.dropRates)) {
      const pool = this.firstClear.slice(0, stage).filter(id => this.defs[id].rarity === rarity);
      if (!pool.length) continue;
      ceiling += chance;
      if (roll < ceiling) return ExpeditionCombat.pick(pool, rng);
    }
    return null;
  },

  totals(equipped) {
    const total = { attack: 0, defense: 0, hp: 0, speed: 0 };
    for (const [slot, id] of Object.entries(equipped)) {
      if (!this.fits(slot, id)) continue;
      for (const [stat, amount] of Object.entries(this.defs[id].stats)) total[stat] += amount;
    }
    return total;
  }
};
