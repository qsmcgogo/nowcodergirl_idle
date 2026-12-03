/** Pure action-gauge combat. Each side's slots are [front top, back top, front bottom, back bottom]. */
const ExpeditionCombat = {
  GAUGE: 100,
  LIMIT: 120,
  ACTION_SECONDS: 0.42,
  STRIKE_SECONDS: 0.10,
  DEBUFF_SOFT_CAP: -0.5,
  BUFF_SOFT_CAP: 1,
  DEFENSE_SCALE: 100,

  scale(unit, stat) {
    const sum = unit.effects.filter(effect => effect.stat === stat).reduce((total, effect) => total + effect.amount, 0);
    const { min = this.DEBUFF_SOFT_CAP, max = this.BUFF_SOFT_CAP } = unit.modifierSoftCaps?.[stat] || {};
    if (sum > max) return 1 + max + Math.log1p(sum - max);
    if (sum < min) return (1 + min) ** 2 / (1 + min + (min - sum));
    return 1 + sum;
  },

  defenseFactor(defense) {
    return this.DEFENSE_SCALE / (this.DEFENSE_SCALE + Math.max(0, defense));
  },

  create(allies, enemies, rng = Math.random) {
    const make = (unit, side) => ({
      ...unit, id: side + unit.slot, side, maxHp: unit.hp, turn: 0,
      gauge: Math.min(this.GAUGE, unit.perks?.openingAct || 0),
      mp: Math.min(unit.maxMp || 0, unit.perks?.openingMp || 0), maxMp: unit.maxMp || 0, mpGain: unit.mpGain || 0,
      shieldHp: unit.hp * (unit.perks?.shield || 0) / 100, effects: [], cooldowns: {}
    });
    return { units: [...allies.map(unit => make(unit, 'ally')), ...enemies.map(unit => make(unit, 'enemy'))],
      rng, elapsed: 0, clock: 0, pause: 0, events: [], sequence: 0, layoutRevision: 0, result: null };
  },

  pick(items, rng) {
    return items[Math.floor(rng() * items.length)];
  },

  targets(units, pattern, rng) {
    const anchor = this.pick(units, rng);
    if (!anchor) return [];
    const row = Math.floor(anchor.slot / 2);
    switch (pattern) {
      case 'randomThree': {
        const candidates = units.filter(unit => unit !== anchor);
        const chosen = [anchor];
        while (chosen.length < 3 && candidates.length) {
          chosen.push(candidates.splice(Math.floor(rng() * candidates.length), 1)[0]);
        }
        return chosen;
      }
      case 'row': return units.filter(unit => Math.floor(unit.slot / 2) === row);
      case 'column': return units.filter(unit => unit.slot % 2 === anchor.slot % 2);
      case 'diagonal': return units.filter(unit => unit.slot === anchor.slot || unit.slot === 3 - anchor.slot);
      case 'blast': return units.filter(unit => unit.slot !== 3 - anchor.slot);
      case 'all': return units;
      default: return [anchor];
    }
  },

  applyEffect(battle, source, target, effect, skillId) {
    if (effect.kind) return ExpeditionTactics.utility(battle, target, effect);
    if (effect.gauge) {
      if (effect.gauge < 0 && target.traits?.includes('anchored')) return false;
      const before = target.gauge;
      target.gauge = Math.min(this.GAUGE, Math.max(0, before + effect.gauge));
      return before > 0 && target.gauge === 0;
    }
    let amount = effect.amount;
    if (amount < 0 && target.traits?.includes('immune')) return;
    if (amount < 0 && target.traits?.includes('invert') && battle.rng() < 0.5) amount *= -1;
    const key = source.id + ':' + skillId + ':' + effect.stat;
    if (effect.stack) amount += target.effects.find(active => active.key === key)?.amount || 0;
    target.effects = target.effects.filter(active => active.key !== key);
    target.effects.push({ key, stat: effect.stat, amount, until: effect.duration == null ? Infinity : battle.clock + effect.duration,
      untilTurn: effect.turns == null ? null : target.turn + effect.turns });
  },

  strike(battle, actor, target, skill, groupHit = false) {
    const effects = skill.effects || (skill.effect ? [skill.effect] : []);
    const gaugeBreak = skill.doubleOnGaugeBreak && effects.some(effect => effect.gauge < 0 &&
      this.applyEffect(battle, actor, target, effect, skill.id));
    let damage = 0;
    let healed = 0, restored = 0;
    if (!skill.friendly && (skill.power ?? 1) > 0) {
      const perks = actor.perks || {};
      const targetPerks = target.perks || {};
      const attack = actor.attack * this.scale(actor, 'attack');
      const defense = target.defense * this.scale(target, 'defense') * (target.boss ? actor.study?.bossDefense ?? 1 : 1);
      const bonus = ((target.boss ? perks.bossDamage : perks.normalDamage) || 0) +
        (groupHit ? (perks.groupDamage || 0) : 0);
      const lowHp = actor.hp <= actor.maxHp * 0.35 ? (perks.lowHpDamage || 0) : 0;
      const reduction = (targetPerks.damageReduction || 0) + (actor.boss ? (targetPerks.bossReduction || 0) : 0);
      const power = (skill.power ?? 1) * (gaugeBreak ? 2 : 1);
      damage = Math.max(1, Math.round(attack * power * (1 + (bonus + lowHp) / 100) *
        this.defenseFactor(defense) * Math.exp(-reduction) * (target.study?.incoming ?? 1)));
      if (target.ward) {
        damage = Math.max(1, Math.round(damage * (1 - target.ward.amount)));
        target.ward = null;
      }
      const absorbed = Math.min(damage, target.shieldHp);
      target.shieldHp -= absorbed;
      const hpLost = Math.min(target.hp, damage - absorbed);
      target.hp -= hpLost;
      healed = Math.min(actor.maxHp - actor.hp, hpLost * (perks.lifeSteal || 0) / 100);
      actor.hp += healed;
    }
    if (target.hp > 0) {
      effects.forEach(effect => {
        if (skill.doubleOnGaugeBreak && effect.gauge < 0) return;
        const result = this.applyEffect(battle, actor, target, effect, skill.id);
        if (effect.kind === 'heal') restored += result;
      });
    }
    return { id: target.id, damage, healed, restored, gaugeBreak: !!gaugeBreak };
  },

  act(battle, actor) {
    const turn = actor.turn + 1;
    const opponents = battle.units.filter(unit => unit.hp > 0 && unit.side !== actor.side);
    const friends = battle.units.filter(unit => unit.hp > 0 && unit.side === actor.side);
    const targetLists = new Map();
    const scale = this.scale.bind(this);
    const ready = skill => {
      if ((actor.cooldowns[skill.id] || 0) > turn || actor.mp < (skill.mp || 0)) return false;
      const targets = ExpeditionTactics.select(actor, skill, friends, opponents, scale);
      targetLists.set(skill.id, targets);
      return targets?.length !== 0;
    };
    const instant = actor.skills?.find(skill => skill.instant && ready(skill));
    const marked = opponents.find(unit => actor.focusId ? unit.id === actor.focusId : unit.slot === actor.focusSlot);
    const aimed = marked &&
      actor.skills?.find(skill => skill.pattern === 'designated');
    // A manually marked target reserves MP for its designated skill.
    const queued = aimed ? (ready(aimed) && aimed) : actor.skills?.find(entry => !entry.instant && ready(entry));
    let skill = instant || queued ||
      { id: 'normal', name: '普攻', power: actor.normalPower ?? 1 };
    const actSpent = skill.act ?? this.GAUGE;
    if (!instant) {
      actor.turn = turn;
      actor.gauge = this.GAUGE - actSpent;
    }
    if (skill.cooldown || instant) actor.cooldowns[skill.id] = turn + Math.max(1, skill.cooldown || 0);
    actor.mp -= skill.mp || 0;
    if (!skill.friendly && actor.charge && (skill.power ?? 1) > 0) {
      skill = { ...skill, power: (skill.power ?? 1) * actor.charge.amount };
      actor.charge = null;
    }
    const strikes = [];
    if (skill.pattern === 'repeat') {
      for (let i = 0; i < skill.hits; i++) {
        const target = this.pick(opponents.filter(unit => unit.hp > 0), battle.rng);
        if (!target) break;
        strikes.push(this.strike(battle, actor, target, skill));
      }
    } else {
      let targets = targetLists.get(skill.id);
      if (!targets) {
        targets = skill.pattern === 'designated' && marked ? [marked] : skill.pattern === 'self' ? [actor] :
          this.targets(skill.friendly ? friends : opponents, skill.pattern, battle.rng);
      }
      if (targets.length === 1) targets = [ExpeditionTactics.redirect(skill, targets[0], opponents)];
      if (skill.swap && targets.length) ExpeditionTactics.swap(battle, targets[0], skill.swap);
      if (skill.swap && skill.pattern === 'column' && targets.length) {
        targets = opponents.filter(unit => unit.slot % 2 === targets[0].slot % 2);
      }
      if (skill.swapHp && targets.length === 2) {
        const [low, high] = targets;
        const ratio = ExpeditionTactics.hpRatio(low);
        low.hp = Math.max(1, low.maxHp * ExpeditionTactics.hpRatio(high));
        high.hp = Math.max(1, high.maxHp * ratio);
      }
      targets.forEach(target => strikes.push(this.strike(battle, actor, target, skill, targets.length > 1)));
    }
    if (skill.actorEffect) this.applyEffect(battle, actor, actor, skill.actorEffect, skill.id);
    if (skill.selfCost) actor.hp -= actor.maxHp * skill.selfCost;
    if (!instant) {
      actor.mp = Math.min(actor.maxMp, actor.mp + actor.mpGain * actSpent / this.GAUGE);
      ExpeditionTactics.finishTurn(actor);
    }
    const sequential = skill.pattern === 'repeat';
    battle.events.push({ seq: ++battle.sequence, actor: actor.id, label: skill.name, strikes, sequential });
    if (battle.events.length > 24) battle.events.shift();
    if (!battle.units.some(unit => unit.side !== actor.side && unit.hp > 0)) {
      battle.result = actor.side === 'ally' ? 'win' : 'loss';
    }
    battle.pause = this.ACTION_SECONDS + (sequential ? Math.max(0, strikes.length - 1) * this.STRIKE_SECONDS : 0);
  },

  advance(battle, seconds) {
    if (!battle || battle.result) return;
    const end = Math.min(this.LIMIT, battle.elapsed + Math.max(0, seconds));
    while (!battle.result) {
      if (battle.pause > 1e-8) {
        if (battle.elapsed >= end) break;
        const wait = Math.min(battle.pause, end - battle.elapsed);
        battle.elapsed += wait;
        battle.pause -= wait;
        continue;
      }
      const alive = battle.units.filter(unit => unit.hp > 0);
      alive.forEach(unit => { unit.effects = unit.effects.filter(effect => effect.until > battle.clock + 1e-8); });
      const actor = alive.find(unit => unit.gauge >= this.GAUGE - 1e-8);
      if (actor) {
        this.act(battle, actor);
        continue;
      }
      if (battle.elapsed >= end) break;
      const effective = alive.map(unit => unit.speed * this.scale(unit, 'speed'));
      const fastest = Math.max(...effective);
      const speeds = effective.map(speed => this.GAUGE * speed / fastest);
      const dt = Math.min(end - battle.elapsed, ...alive.map((unit, i) => (this.GAUGE - unit.gauge) / speeds[i]),
        ...alive.flatMap(unit => unit.effects.map(effect => effect.until - battle.clock)));
      alive.forEach((unit, i) => { unit.gauge = Math.min(this.GAUGE, unit.gauge + dt * speeds[i]); });
      battle.elapsed += dt;
      battle.clock += dt;
    }
    if (!battle.result && battle.elapsed >= this.LIMIT) battle.result = 'loss';
  }
};
