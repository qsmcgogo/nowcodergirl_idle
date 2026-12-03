const Expedition = {
  INTERVAL: 10,
  FREE_LEVEL_CAP: 10,
  BREAKTHROUGH_CORES: { 10: 2, 20: 4, 50: 8, 100: 16 },
  FIRST_REBIRTH_STAGE: 5,
  questionCount: ExpeditionData.questions.length,

  reset() {
    this.cleared = 0;
    this.farmElapsed = 0;
    this.heroes = { coder: this.newHero() };
    this.formation = ['coder', null, null, null];
    this.recruitTickets = 0;
    this.claimedBossTickets = [];
    this.paperProgress = {};
    this.encounterSeed = Math.floor(Math.random() * 0x100000000);
    this.draws = 0;
    this.talents = {};
    this.cores = 0;
    this.salvageUnlocked = false;
    this.rebirthCount = 0;
    this.lastRebirth = null;
    this.transcendCount = 0;
    this.transcendPoints = 0;
    this.transcendNodes = {};
    this.battle = null;
    this.lastDrop = null;
    this.gearBag = {};
    this.shopPurchases = {};
    this.corePurchases = 0;
  },

  newHero() { return { level: 1, bond: 0, priority: null, stars: 0, shards: 0, skills: {}, normalLevel: 1, equipment: {} }; },

  addGear(id) {
    if (Object.hasOwn(ExpeditionGear.defs, id)) this.gearBag[id] = (this.gearBag[id] || 0) + 1;
  },

  takeGear(id) {
    if (!Object.hasOwn(ExpeditionGear.defs, id) || !this.gearBag[id]) return false;
    if (--this.gearBag[id] === 0) delete this.gearBag[id];
    return true;
  },

  equip(id, slot, item) {
    const hero = this.heroes[id];
    if (this.isFighting() || !hero || !Object.hasOwn(ExpeditionGear.slots, slot)) return false;
    const old = hero.equipment[slot] || '';
    if (item === old) return false;
    if (item && (!ExpeditionGear.fits(slot, item) || !this.takeGear(item))) return false;
    if (old) this.addGear(old);
    if (item) {
      hero.equipment[slot] = item;
    } else delete hero.equipment[slot];
    return true;
  },

  isShopOpen() { return Resources.isCampaignUnlocked(); },

  coreOffer() {
    if (!this.isShopOpen() || (!this.rebirthCount &&
      !Object.values(this.heroes).some(hero => hero.level >= this.FREE_LEVEL_CAP))) return null;
    const { basePrice, priceStep } = ExpeditionData.coreShop;
    return { price: basePrice + priceStep * this.corePurchases };
  },

  buyCore() {
    const offer = this.coreOffer();
    if (!offer || !Resources.spendTimeSand(offer.price)) return false;
    this.corePurchases++;
    this.cores++;
    return true;
  },

  shopOffer(id) {
    if (!this.isShopOpen() || !Object.hasOwn(ExpeditionGear.catalog, id) || !Object.hasOwn(ExpeditionGear.defs, id)) return null;
    const offer = ExpeditionGear.catalog[id];
    if (this.cleared < (offer.minStage || 0) || (offer.node && !this.transcendNodes[offer.node]) || !Number.isSafeInteger(offer.price) ||
        offer.price <= ExpeditionGear.sellPrice(id)) return null;
    if (offer.limit != null && (!Number.isSafeInteger(offer.limit) || offer.limit < 0)) return null;
    const remaining = offer.limit == null ? null : Math.max(0, offer.limit - (this.shopPurchases[id] || 0));
    return { price: offer.price, remaining };
  },

  buyGear(id) {
    const offer = this.shopOffer(id);
    if (!offer || offer.remaining === 0 || !Resources.spendTimeSand(offer.price)) return false;
    this.addGear(id);
    if (offer.remaining != null) this.shopPurchases[id] = (this.shopPurchases[id] || 0) + 1;
    return true;
  },

  sellGear(id) {
    if (!this.isShopOpen()) return false;
    const price = ExpeditionGear.sellPrice(id);
    if (!price || !this.takeGear(id)) return false;
    Resources.addTimeSand(price);
    return true;
  },

  isRecruitmentOpen() { return this.cleared >= 1; },

  recruitmentTiers() {
    const boost = 1 + 0.12 * (this.transcendNodes.insight || 0);
    const active = Object.entries(ExpeditionData.recruitment.tiers)
      .filter(([, tier]) => !tier.unlock || this.transcendNodes[tier.unlock])
      .map(([rarity, tier]) => ({ rarity, ...tier, chance: tier.chance * (rarity === 'N' ? 1 : boost) }));
    const total = active.reduce((sum, tier) => sum + tier.chance, 0);
    return active.map(tier => ({ ...tier, chance: tier.chance / total }));
  },

  draw(rng = Math.random) {
    if (this.isFighting() || !this.isRecruitmentOpen() || this.recruitTickets < 1) return null;
    const entries = this.recruitmentTiers();
    let roll = rng();
    const tier = entries.find(({ chance }) => {
      if (roll < chance) return true;
      roll -= chance;
      return false;
    }) || entries.at(-1);
    const id = tier.ids[Math.min(tier.ids.length - 1, Math.floor(roll / tier.chance * tier.ids.length))];
    this.recruitTickets--;
    this.draws++;
    return this.recruitHero(id);
  },

  contractOffer(id) {
    const { contracts, tiers } = ExpeditionData.recruitment;
    if (!this.isRecruitmentOpen() || !Object.hasOwn(contracts, id) || Object.hasOwn(this.heroes, id)) return null;
    const tier = tiers[ExpeditionData.heroes[id].rarity];
    return this.transcendNodes[tier.unlock] ? contracts[id] : null;
  },

  recruitContract(id) {
    const price = this.contractOffer(id);
    if (this.isFighting() || price == null || this.recruitTickets < price) return null;
    this.recruitTickets -= price;
    return this.recruitHero(id);
  },

  recruitHero(id) {
    const { duplicateShards } = ExpeditionData.recruitment;
    const isNew = !this.heroes[id];
    if (isNew) {
      this.heroes[id] = this.newHero();
      const slot = this.formation.indexOf(null);
      if (slot !== -1) this.formation[slot] = id;
    } else {
      this.heroes[id].shards += duplicateShards;
    }
    return { id, isNew, shards: isNew ? 0 : duplicateShards };
  },

  starCost(id) {
    const hero = this.heroes[id];
    return hero ? Math.ceil(10 * (hero.stars + 1) * 1.18 ** Math.max(0, hero.stars - 2)) : null;
  },

  starUp(id) {
    const cost = this.starCost(id);
    if (this.isFighting() || !cost || this.heroes[id].shards < cost) return false;
    this.heroes[id].shards -= cost;
    this.heroes[id].stars++;
    return true;
  },

  levelCost(id) {
    const level = this.heroes[id]?.level;
    if (!level) return null;
    const scale = 1.21 ** (level - 1);
    return { thinking: Math.ceil(10 * scale), focus: Math.ceil(8 * scale),
      cores: this.BREAKTHROUGH_CORES[level] || 0 };
  },

  canSpend({ thinking, focus, cores = 0, dust = 0 }) {
    return Resources.thinkingPower >= thinking && Resources.focusPower >= focus &&
      this.cores >= cores && Resources.rebirthDust >= dust;
  },

  spend({ thinking, focus, cores = 0, dust = 0 }) {
    Resources.thinkingPower -= thinking;
    Resources.focusPower -= focus;
    this.cores -= cores;
    Resources.rebirthDust -= dust;
  },

  train(id) {
    const cost = this.levelCost(id);
    if (this.isFighting() || !cost || !this.canSpend(cost)) return false;
    this.spend(cost);
    this.heroes[id].level++;
    return true;
  },

  skillUnlockRebirth(id, skill) {
    const role = ExpeditionData.heroes[id];
    if (!role) return null;
    if (skill === 'normal') return role.normal ? 1 : null;
    const index = (role.skillUnlockOrder || role.skills).indexOf(skill);
    return index < 0 ? null : index + 1;
  },

  skillCost(id, skill) {
    const hero = this.heroes[id];
    const required = this.skillUnlockRebirth(id, skill);
    if (!hero || required == null || this.rebirthCount < required) return null;
    const role = ExpeditionData.heroes[id];
    const def = skill === 'normal' ? role.normal : role.skills.includes(skill) ? ExpeditionData.skills[skill] : null;
    if (!def) return null;
    const level = skill === 'normal' ? hero.normalLevel : hero.skills[skill] || 0;
    const factor = (level + 1) * 1.35 ** Math.max(0, level - 2);
    return Math.max(1, Math.ceil((def.cost ?? 8) * factor * CardEffects.remaining('skillCost')));
  },

  learnSkill(id, skill) {
    const cost = this.skillCost(id, skill);
    if (this.isFighting() || cost == null || Resources.inspiration < cost) return false;
    const hero = this.heroes[id];
    Resources.inspiration -= cost;
    if (skill === 'normal') {
      hero.normalLevel++;
      return true;
    }
    hero.skills[skill] = (hero.skills[skill] || 0) + 1;
    if (hero.skills[skill] === 1 && hero.priority && !ExpeditionData.skills[skill].passive && !hero.priority.includes(skill)) hero.priority.push(skill);
    return true;
  },

  familiarity(id) {
    let xp = this.heroes[id]?.bond || 0;
    let level = 0;
    let next = 2;
    while (xp >= next) {
      xp -= next;
      level++;
      next = Math.ceil(2 * 1.25 ** level);
    }
    return { level, xp, next, multiplier: 1 + level / 100 };
  },

  canSetPriority(id) { return !!this.talents.tactics && this.familiarity(id).level >= 2; },

  skillPriority(id) {
    const hero = this.heroes[id], role = ExpeditionData.heroes[id];
    if (!hero) return [];
    const order = this.canSetPriority(id) && Array.isArray(hero.priority) ? hero.priority : role.combatOrder || role.skills;
    return order.filter(key => hero.skills[key] > 0 && !ExpeditionData.skills[key].passive);
  },

  setPriority(id, priority) {
    const available = Object.keys(this.heroes[id]?.skills || {}).filter(key => !ExpeditionData.skills[key]?.passive);
    if (this.isFighting() || !this.canSetPriority(id) || !Array.isArray(priority) ||
        new Set(priority).size !== priority.length || !priority.every(skill => available.includes(skill))) return false;
    this.heroes[id].priority = [...priority];
    return true;
  },

  swapSlots(a, b) {
    if (this.isFighting() || a === b || ![a, b].every(slot => Number.isInteger(slot) && slot >= 0 && slot < 4) ||
        (!this.formation[a] && !this.formation[b])) return false;
    [this.formation[a], this.formation[b]] = [this.formation[b], this.formation[a]];
    return true;
  },

  deploy(id, slot = this.formation.indexOf(null)) {
    if (this.isFighting() || !Object.hasOwn(this.heroes, id) || this.formation.includes(id) ||
      !Number.isInteger(slot) || slot < 0 || slot >= 4) return false;
    this.formation[slot] = id;
    return true;
  },

  bench(id) {
    const slot = this.formation.indexOf(id);
    if (this.isFighting() || slot < 0 || this.formation.filter(Boolean).length <= 1) return false;
    this.formation[slot] = null;
    return true;
  },

  editFormationSlot(slot, id) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= this.formation.length) return false;
    if (id) return this.deploy(id, slot);
    const current = this.formation[slot];
    return !!current && this.bench(current);
  },

  talentState(id) {
    const def = ExpeditionData.talents[id];
    if (!def || !this.rebirthCount) return 'hidden';
    if (this.talents[id]) return 'owned';
    if (def.parent && !this.talents[def.parent]) return 'locked';
    return 'available';
  },

  talentCost(id) {
    return ExpeditionData.talents[id]?.points ?? null;
  },

  learn(id) {
    if (this.isFighting() || this.talentState(id) !== 'available') return false;
    const cost = this.talentCost(id);
    if (Resources.rebirthDust < cost) return false;
    Resources.rebirthDust -= cost;
    this.talents[id] = true;
    if (id === 'salvage') this.salvageUnlocked = true;
    return true;
  },

  heroSkill(key, level) {
    const skill = ExpeditionData.skills[key], steps = Math.max(0, level - 1);
    const effects = (skill.effects || (skill.effect ? [skill.effect] : [])).map(base => {
      const field = 'gauge' in base ? 'gauge' : 'amount';
      return { ...base, [field]: base[field] + steps * (base.growth ?? skill.effectGrowth ?? 0) };
    });
    const baseMp = skill.mp || 0, floor = skill.mpMin || 0, gap = baseMp - floor;
    const mp = skill.mpReduction && gap > 0 ? floor + gap * (1 - skill.mpReduction / gap) ** steps : baseMp;
    return { id: key, ...skill, effects, power: (skill.power ?? 1) + steps * (skill.powerGrowth || 0), mp };
  },

  heroUnit(id, slot, bonuses = Cards.getBonuses()) {
    const def = ExpeditionData.heroes[id], hero = this.heroes[id], t = this.talents;
    const gear = ExpeditionGear.totals(hero.equipment);
    const [atk, defn, health, act] = def.base.map((base, i) => base + def.growth[i] * (hero.level - 1));
    const stars = 1.05 ** hero.stars;
    const rebirth = this.lastRebirth?.multiplier || 1;
    const transcend = 1.35 ** (this.transcendNodes.resonance || 0);
    const bond = this.familiarity(id);
    const passive = stat => Object.entries(hero.skills).reduce((factor, [key, level]) => {
      const perk = ExpeditionData.skills[key]?.passive;
      return perk?.[stat] ? factor * (1 + perk[stat] + (level - 1) * perk.growth) : factor;
    }, 1);
    const breakdown = {
      attack: { base: atk, gear: gear.attack, tech: (t.root ? 2 : 0) + (t.edge ? 5 : 0), flat: bonuses.atkFlat || 0,
        percent: 1 + (bonuses.atkPercent || 0) / 100, stars, rebirth, transcend, passive: passive('attack') },
      hp: { base: health, gear: gear.hp, tech: (t.root ? 8 : 0) + (t.guard ? 15 : 0) + (t.resolve ? 30 : 0), flat: bonuses.hpFlat || 0,
        percent: 1 + (bonuses.hpPercent || 0) / 100, stars, rebirth, transcend },
      defense: { base: defn, gear: gear.defense, tech: t.guard ? 10 : 0, flat: bonuses.defenseFlat || 0, stars },
      speed: { base: act, gear: gear.speed, tech: t.tempo ? 4 : 0, percent: 1 + (bonuses.battleSpeed || 0) / 100, stars, passive: passive('speed') }
    };
    const total = ({ base, gear, tech, flat = 0, percent = 1, stars, rebirth = 1, transcend = 1, passive = 1 }) =>
      (base + gear + tech + flat) * percent * stars * rebirth * bond.multiplier * transcend * passive;
    const normalPower = (def.normal?.power ?? 1) + (hero.normalLevel - 1) * (def.normal?.powerGrowth || 0);
    return { heroId: id, name: def.name, image: def.image, rarity: def.rarity, slot,
      attack: total(breakdown.attack), defense: total(breakdown.defense), hp: total(breakdown.hp), speed: total(breakdown.speed),
      perks: bonuses, breakdown, bond, modifierSoftCaps: def.modifierSoftCaps,
      study: { incoming: LanguageCampaign.annotationMultiplier(), bossDefense: ProgrammingCampaign.annotationMultiplier() },
      normalPower, maxMp: def.mana?.max, mpGain: def.mana?.gain,
      skills: this.skillPriority(id).map(key => this.heroSkill(key, hero.skills[key])) };
  },

  canSelectPaper(stage) {
    return Number.isSafeInteger(stage) && stage >= 1 && stage <= this.lastOpenPaper();
  },

  lastOpenPaper() { return this.rebirthCount ? this.cleared + 1 : Math.min(this.FIRST_REBIRTH_STAGE, this.cleared + 1); },

  nextQuestion(stage) {
    return Math.min(this.questionCount, (this.paperProgress[stage] || 0) + 1);
  },

  canSelectQuestion(stage, question) {
    return this.canSelectPaper(stage) && Number.isInteger(question) && question >= 1 && question <= this.nextQuestion(stage);
  },

  previewEnemies(stage, question) {
    if (!this.canSelectQuestion(stage, question)) return [];
    // Separate encounter generation from combat randomness so retries match the preview.
    let seed = (this.encounterSeed ^ Math.imul(stage, 0x9e3779b9) ^
      Math.imul(question, 0x85ebca6b) ^ Math.imul(this.rebirthCount, 0xc2b2ae35)) >>> 0;
    const rng = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const def = ExpeditionData.paper(stage);
    const wave = ExpeditionData.questions[question - 1];
    const min = Math.min(wave.maxEnemies, def.size[0]);
    const max = Math.min(wave.maxEnemies, def.size[1]);
    const count = min + Math.floor(rng() * (max - min + 1));
    const free = [0, 1, 2, 3];
    return Array.from({ length: count }, (_, i) => {
      const slot = free.splice(Math.floor(rng() * free.length), 1)[0];
      const boss = !!wave.boss && i === 0;
      const variation = boss ? 1 : (0.94 + rng() * 0.12) * wave.statMult;
      const [attack, defense, hp, speed] = (boss ? def.boss : def.normal)
        .map(value => Math.round(value * variation * 10) / 10);
      const skill = boss && def.traits ? 'pressure' : i === 0 && !boss && question >= 7 && stage >= 3 ? 'column' : null;
      return { slot, boss, name: boss ? def.name + '·首领' : ['题影', '变式', '误区', '残式'][i],
        image: 'pics/cards/' + def.image + '.png', attack, defense, hp, speed,
        traits: boss ? (def.traits || []) : [],
        skills: skill ? [{ id: skill, ...ExpeditionData.skills[skill] }] : [] };
    });
  },

  isFighting() { return !!this.battle && !this.battle.result; },

  start(stage, question = this.nextQuestion(stage), rng = Math.random) {
    if (this.isFighting() || !this.canSelectQuestion(stage, question)) return false;
    const allies = this.formation.flatMap((id, slot) => id ? [this.heroUnit(id, slot)] : []);
    if (!allies.length) return false;
    this.battle = ExpeditionCombat.create(allies, this.previewEnemies(stage, question), rng);
    this.battle.stage = stage;
    this.battle.question = question;
    return true;
  },

  stop() {
    if (!this.isFighting()) return false;
    this.battle.result = 'retreat';
    return true;
  },

  focusEnemy(slot) {
    if (!this.isFighting()) return false;
    const target = this.battle.units.find(unit => unit.side === 'enemy' && unit.slot === slot && unit.hp > 0);
    if (!target) return false;
    const caster = this.battle.units.find(unit => unit.heroId === 'coder' && unit.hp > 0 &&
      unit.skills.some(skill => skill.id === 'king_returns'));
    if (!caster) return false;
    caster.focusId = caster.focusId === target.id ? null : target.id;
    return true;
  },

  inspirationReward(stage) { return 4 + stage; },

  finishVictory(battle) {
    if (!this.canSelectQuestion(battle.stage, battle.question)) return;
    if (battle.question > (this.paperProgress[battle.stage] || 0)) {
      this.paperProgress[battle.stage] = battle.question;
      battle.questionCleared = true;
    }
    if (!ExpeditionData.questions[battle.question - 1].boss) return;
    if (!this.claimedBossTickets.includes(battle.stage)) {
      this.claimedBossTickets.push(battle.stage);
      this.recruitTickets++;
      battle.ticketAwarded = true;
      battle.units.filter(unit => unit.side === 'ally').forEach(unit => { this.heroes[unit.heroId].bond++; });
    }
    if (battle.stage <= this.cleared) return;
    this.cleared = battle.stage;
    Challenge.startDefaultIdle();
    battle.firstClear = true;
    battle.inspirationAwarded = this.inspirationReward(this.cleared);
    Resources.inspiration += battle.inspirationAwarded;
    battle.gearAwarded = ExpeditionGear.clearReward(this.cleared);
    this.addGear(battle.gearAwarded);
    const stage = ExpeditionData.paper(this.cleared);
    this.addTraining(stage.xp, 2);
    if (this.cleared >= 2) Resources.addAnswerTickets(1);
    this.heroes.coder.shards += ExpeditionData.coderMilestones[this.cleared] || (this.cleared > 10 && this.cleared % 5 === 0 ? 40 : 0);
    if (this.cleared > ExpeditionData.transcendence.firstPaper) {
      battle.coresAwarded = 2 + Math.floor((this.cleared - ExpeditionData.transcendence.firstPaper - 1) / 2);
      this.cores += battle.coresAwarded;
    }
  },

  addTraining([thinking, focus], count) {
    const ratio = CardEffects.multiplier('personalRate') * 1.15 ** (this.transcendNodes.memory || 0);
    Resources.thinkingPower += thinking * count * ratio;
    Resources.focusPower += focus * count * ratio;
  },

  farm(seconds, stage = this.cleared, rng = Math.random) {
    if (!stage) return 0;
    this.farmElapsed += seconds;
    const cycles = Math.floor((this.farmElapsed + 1e-8) / this.INTERVAL);
    if (!cycles) return 0;
    this.farmElapsed = Math.max(0, this.farmElapsed - cycles * this.INTERVAL);
    const base = ExpeditionData.paper(stage).xp;
    const drops = { cores: 0, cards: 0, thinking: 0, focus: 0, equipment: {} };
    const varied = amount => {
      const spread = Math.floor(amount * 0.2);
      return amount - spread + Math.floor(rng() * (2 * spread + 1));
    };
    const rollCount = expected => Math.floor(expected) + (rng() < expected % 1 ? 1 : 0);
    for (let i = 0; i < cycles; i++) {
      drops.thinking += varied(base[0]);
      drops.focus += varied(base[1]);
      drops.cards += rollCount(0.045 + stage * 0.003);
      if (this.salvageUnlocked) drops.cores += rollCount(0.15 + stage * 0.02);
      const gear = ExpeditionGear.roll(stage, rng, this.transcendNodes);
      if (gear) {
        this.addGear(gear);
        drops.equipment[gear] = (drops.equipment[gear] || 0) + 1;
      }
    }
    this.addTraining([drops.thinking, drops.focus], 1);
    if (drops.cards) Cards.addCard('number_candy', drops.cards);
    this.cores += drops.cores;
    this.lastDrop = drops;
    return cycles;
  },

  advance(seconds, playBattle = true) {
    const elapsed = Math.max(0, Number(seconds) || 0);
    if (!Number.isFinite(elapsed)) return 0;
    if (!this.isFighting()) return this.farm(elapsed);
    if (!playBattle) return 0;
    const before = this.battle.elapsed;
    ExpeditionCombat.advance(this.battle, elapsed);
    const spent = this.battle.elapsed - before;
    if (this.battle.result === 'win') this.finishVictory(this.battle);
    return this.battle.result ? this.farm(Math.max(0, elapsed - spent)) : 0;
  },

  isRebirthOpen() { return this.cleared >= this.FIRST_REBIRTH_STAGE || this.rebirthCount > 0; },

  rebirthPreview() {
    const training = Object.values(this.heroes).reduce((n, hero) => n + hero.level - 1, 0);
    const research = Object.keys(this.talents).length;
    const multiplier = Math.log2(2 + training) * Math.log2(2 + research);
    return { training, research, multiplier, dust: Math.max(2, Math.floor(multiplier)),
      required: this.rebirthCount ? Math.ceil(10 * 1.22 ** (this.rebirthCount - 1)) : 0 };
  },

  canRebirth() { const p = this.rebirthPreview(); return this.isRebirthOpen() && !this.isFighting() && p.training >= p.required; },

  rebirth() {
    if (!this.canRebirth()) return false;
    const preview = this.rebirthPreview();
    this.lastRebirth = preview;
    this.rebirthCount++;
    this.claimedBossTickets = [];
    this.paperProgress = {};
    Resources.addRebirthDust(preview.dust);
    Resources.thinkingPower = 0;
    Resources.focusPower = 0;
    this.cores = 0;
    this.corePurchases = 0;
    Object.values(this.heroes).forEach(hero => { hero.level = 1; });
    this.battle = null;
    this.lastDrop = null;
    return true;
  },

  isTranscendenceOpen() { return this.cleared >= ExpeditionData.transcendence.firstPaper; },

  transcendPreview() {
    const { firstPaper, paperGrowth } = ExpeditionData.transcendence;
    const paper = Math.ceil(firstPaper * paperGrowth ** this.transcendCount);
    return { paper, points: 2 + this.transcendCount };
  },

  canTranscend() { return !this.isFighting() && this.cleared >= this.transcendPreview().paper; },

  transcend() {
    if (!this.canTranscend()) return false;
    this.transcendPoints += this.transcendPreview().points;
    this.transcendCount++;
    Resources.rebirthDust = 0;
    Object.values(this.heroes).forEach(hero => { hero.bond = 0; });
    return true;
  },

  transcendNodeCost(id) {
    const defs = ExpeditionData.transcendence.nodes;
    if (!Object.hasOwn(defs, id) || !this.transcendCount) return null;
    const node = defs[id], level = this.transcendNodes[id] || 0;
    if (this.cleared < (node.paper || 0) || (node.parent && !this.transcendNodes[node.parent]) || (level && !node.growth)) return null;
    return Math.ceil(node.cost * (node.growth || 1) ** level);
  },

  learnTranscendNode(id) {
    const cost = this.transcendNodeCost(id);
    if (this.isFighting() || !Number.isFinite(cost) || this.transcendPoints < cost) return false;
    this.transcendPoints -= cost;
    this.transcendNodes[id] = 1 + (this.transcendNodes[id] || 0);
    return true;
  },

  getSnapshot() {
    const { cleared, farmElapsed, heroes, formation, talents, cores, salvageUnlocked, rebirthCount, lastRebirth, recruitTickets, draws, claimedBossTickets } = this;
    return { cleared, farmElapsed, heroes, formation, talents, cores, salvageUnlocked, rebirthCount, lastRebirth,
      recruitTickets, draws, claimedBossTickets, gearBag: this.gearBag, shopPurchases: this.shopPurchases, corePurchases: this.corePurchases,
      paperProgress: this.paperProgress, encounterSeed: this.encounterSeed,
      transcendCount: this.transcendCount, transcendPoints: this.transcendPoints, transcendNodes: this.transcendNodes };
  },

  loadSnapshot(snapshot, legacy = {}) {
    this.reset();
    const n = (value, max = Number.MAX_SAFE_INTEGER) => {
      const num = Number(value);
      return Number.isFinite(num) ? Math.max(0, Math.min(max, Math.floor(num))) : 0;
    };
    if (!snapshot) {
      Resources.inspiration = 0;
      this.cleared = n(legacy.exam?.completed?.filter(row => row?.length === 20 && row.every(Boolean)).length, 5);
      if (!this.cleared && legacy.exam?.completed?.[0]?.some(Boolean)) this.cleared = 1;
      if (legacy.rebirth?.lastBreakdown) {
        this.rebirthCount = 1;
        this.lastRebirth = { multiplier: Math.max(1, Number(legacy.rebirth.lastBreakdown.multiplier) || 1) };
      }
      this.recruitTickets = this.cleared;
      this.claimedBossTickets = Array.from({ length: this.cleared }, (_, i) => i + 1);
      this.claimedBossTickets.forEach(stage => { this.paperProgress[stage] = this.questionCount; });
      ExpeditionGear.clearRewardsThrough(this.cleared).forEach(id => this.addGear(id));
      this.heroes.coder.shards = Object.entries(ExpeditionData.coderMilestones)
        .reduce((sum, [stage, shards]) => sum + (Number(stage) <= this.cleared ? shards : 0), 0);
      return;
    }
    this.cleared = n(snapshot.cleared);
    if (snapshot.gearBag) {
      for (const id of Object.keys(ExpeditionGear.defs)) {
        const count = n(snapshot.gearBag[id]);
        if (count) this.gearBag[id] = count;
      }
    } else ExpeditionGear.clearRewardsThrough(this.cleared).forEach(id => this.addGear(id));
    for (const id of Object.keys(ExpeditionGear.catalog)) {
      const count = n(snapshot.shopPurchases?.[id]);
      if (count) this.shopPurchases[id] = count;
    }
    this.corePurchases = n(snapshot.corePurchases);
    this.farmElapsed = Math.max(0, Math.min(this.INTERVAL - 0.000001, Number(snapshot.farmElapsed) || 0));
    this.rebirthCount = n(snapshot.rebirthCount);
    this.transcendCount = this.isTranscendenceOpen() ? n(snapshot.transcendCount) : 0;
    if (this.transcendCount) {
      this.transcendPoints = n(snapshot.transcendPoints);
      for (const [id, node] of Object.entries(ExpeditionData.transcendence.nodes)) {
        const level = n(snapshot.transcendNodes?.[id], node.growth ? Number.MAX_SAFE_INTEGER : 1);
        if (level && this.cleared >= (node.paper || 0) && (!node.parent || this.transcendNodes[node.parent])) this.transcendNodes[id] = level;
      }
    }
    this.recruitTickets = n(snapshot.recruitTickets);
    this.draws = n(snapshot.draws);
    this.claimedBossTickets = Array.isArray(snapshot.claimedBossTickets)
      ? [...new Set(snapshot.claimedBossTickets.filter(stage => Number.isInteger(stage) && stage >= 1 && stage <= this.cleared))]
      : Array.from({ length: this.cleared }, (_, i) => i + 1);
    if (snapshot.encounterSeed != null) this.encounterSeed = n(snapshot.encounterSeed, 0xffffffff);
    this.claimedBossTickets.forEach(stage => { this.paperProgress[stage] = this.questionCount; });
    for (const [key, value] of Object.entries(snapshot.paperProgress || {})) {
      const stage = Number(key);
      const progress = n(value, this.questionCount - 1);
      if (this.canSelectPaper(stage) && progress && !this.paperProgress[stage]) this.paperProgress[stage] = progress;
    }
    this.cores = n(snapshot.cores);
    this.salvageUnlocked = !!snapshot.salvageUnlocked && this.rebirthCount > 0;
    const multiplier = Number(snapshot.lastRebirth?.multiplier);
    this.lastRebirth = this.rebirthCount ? { multiplier: Number.isFinite(multiplier) ? Math.max(1, multiplier) : 1 } : null;
    for (const [id, def] of Object.entries(ExpeditionData.heroes)) {
      const saved = snapshot.heroes?.[id];
      if (!saved && id !== 'coder') continue;
      const oldKeys = id === 'coder' ? { no_ac: 'slash', timeout_combo: 'line' } : ExpeditionRoleKits.roles[id] ?
        { [def.skills[0]]: 'slash', [def.skills[1]]: 'line' } : {};
      const savedLevel = key => saved?.skills?.[key] ?? saved?.skills?.[oldKeys[key]];
      const skills = Object.fromEntries(def.skills.filter(key => n(savedLevel(key)) > 0)
        .map(key => [key, n(savedLevel(key))]));
      const migratedPriority = saved?.priority?.map?.(key => Object.keys(oldKeys).find(id => oldKeys[id] === key) || key);
      const equipment = Object.fromEntries(Object.keys(ExpeditionGear.slots).flatMap(slot => {
        const item = saved?.equipment?.[slot];
        return ExpeditionGear.fits(slot, item) ? [[slot, item]] : [];
      }));
      this.heroes[id] = { level: Math.max(1, n(saved?.level)), bond: n(saved?.bond), skills,
        stars: n(saved?.stars), shards: n(saved?.shards),
        normalLevel: Math.max(1, n(saved?.normalLevel ?? (id === 'coder' ? saved?.skills?.slash : 1))), equipment,
        priority: Array.isArray(migratedPriority) ? [...new Set(migratedPriority.filter(key => def.skills.includes(key) && !ExpeditionData.skills[key].passive))] : null };
    }
    const used = new Set();
    this.formation = [0, 1, 2, 3].map(slot => {
      const id = snapshot.formation?.[slot];
      if (!Object.hasOwn(this.heroes, id) || used.has(id)) return null;
      used.add(id);
      return id;
    });
    if (!used.size) this.formation[0] = 'coder';
    for (const id of Object.keys(ExpeditionData.talents)) {
      if (snapshot.talents?.[id] && this.talentState(id) === 'available') this.talents[id] = true;
    }
    this.salvageUnlocked = !!this.talents.salvage;
  }
};
Expedition.reset();
