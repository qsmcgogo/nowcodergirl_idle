/** Target choice and non-damage effects for expedition combat. */
const ExpeditionTactics = {
  hpRatio(unit) { return unit.hp / unit.maxHp; },

  select(actor, skill, friends, opponents, scale) {
    const hp = unit => this.hpRatio(unit);
    const others = friends.filter(unit => unit !== actor);
    const sort = (units, value) => units.slice().sort((a, b) => value(b) - value(a) || a.slot - b.slot);
    const best = (units, value) => sort(units, value).slice(0, 1);
    const stat = key => unit => unit[key] * scale(unit, key);
    if ((skill.minAllies || 0) > friends.length || (skill.minEnemies || 0) > opponents.length ||
        hp(actor) <= (skill.hpAbove || skill.selfCost || 0) || hp(actor) > (skill.selfBelow ?? Infinity) ||
        (skill.minWounded && friends.filter(unit => hp(unit) < skill.hpBelow).length < skill.minWounded) ||
        (skill.unwarded && friends.every(unit => unit.ward)) || (skill.swap && opponents.length === 1 && skill.select === 'crosswind')) return [];
    if (skill.prepareBurst) {
      if (actor.charge) return [];
      const finale = actor.skills.find(entry => entry.comboFinisher);
      if (finale && opponents.length > 1 && hp(actor) > finale.selfCost) {
        if (actor.mp < skill.mp + finale.mp - actor.mpGain || (actor.cooldowns[finale.id] || 0) > actor.turn + 2) return [];
      }
    }
    if (skill.comboFinisher && !actor.charge) {
      const overture = actor.skills.find(entry => entry.prepareBurst);
      if (overture && (actor.cooldowns[overture.id] || 0) <= actor.turn + 1) return [];
    }
    if (skill.id === 'stay_seated' && !actor.charge && opponents.length > 1 && actor.skills.some(entry => entry.id === 'finale')) return [];
    switch (skill.select) {
      case 'strongestAlly': return best(others, stat('attack'));
      case 'sturdyAlly': return best(others.filter(unit => hp(unit) >= 0.30), stat('attack'));
      case 'strongestEnemy': return best(opponents, stat('attack'));
      case 'toughest': return best(opponents, stat('defense'));
      case 'fastest': return best(opponents, stat('speed'));
      case 'weakest': return best(opponents, unit => -unit.hp);
      case 'execute': return best(opponents.filter(unit => hp(unit) <= skill.hpBelow), unit => -unit.hp);
      case 'wounded':
      case 'woundedAlly': return best((skill.select === 'wounded' ? friends : others).filter(unit => hp(unit) < skill.hpBelow), unit => -hp(unit));
      case 'manaNeedy': return best(others.filter(unit => unit.maxMp - unit.mp >= 10), unit => -unit.mp);
      case 'relay':
      case 'upbeat': {
        const gain = skill.effects.find(effect => 'gauge' in effect).gauge;
        const open = others.filter(unit => unit.gauge < 100);
        const within = open.filter(unit => unit.gauge + gain <= 100);
        if (skill.select === 'upbeat') {
          const primed = open.filter(unit => unit.maxMp > 0 && unit.mp >= unit.maxMp * 0.65 && unit.gauge + gain >= 100);
          if (primed.length) return best(primed, unit => unit.mp / unit.maxMp);
        }
        return best(within.length ? within : open, unit => within.length ? unit.gauge : -unit.gauge);
      }
      case 'crowded': {
        const group = unit => skill.pattern === 'row' ? Math.floor(unit.slot / 2) : unit.slot % 2;
        const dense = [0, 1].map(key => opponents.filter(unit => group(unit) === key)).sort((a, b) => b.length - a.length)[0];
        return dense.length >= 2 ? dense : [];
      }
      case 'balanceHp': {
        const ranks = sort(friends, hp);
        return hp(ranks[0]) >= 0.65 && hp(ranks.at(-1)) <= 0.35 ? [ranks.at(-1), ranks[0]] : [];
      }
      case 'crosswind': return best(opponents, unit => (unit.immovable ? 0 : 2) + unit.speed / (1 + unit.speed));
      case 'mirrorShift': return best(opponents, unit => (unit.immovable ? 0 : 2) + opponents.filter(other => other.slot % 2 !== unit.slot % 2).length);
      default: return null;
    }
  },

  swap(battle, unit, mode) {
    const slot = mode === 'row' ? unit.slot ^ 1 : 3 - unit.slot;
    const other = battle.units.find(member => member.side === unit.side && member.slot === slot);
    if (unit.immovable || other?.immovable) return;
    if (other) other.slot = unit.slot;
    unit.slot = slot;
    battle.layoutRevision++;
  },

  redirect(skill, target, opponents) {
    if (skill.friendly || !target || !['single', 'designated'].includes(skill.pattern ?? 'single')) return target;
    const guard = opponents.filter(unit => unit.taunt).sort((a, b) => b.taunt.seq - a.taunt.seq)[0];
    if (!guard) return target;
    if (--guard.taunt.remaining === 0) guard.taunt = null;
    return guard;
  },

  utility(battle, target, { kind, amount, turns }) {
    const untilTurn = target.turn + turns;
    switch (kind) {
      case 'heal': {
        const restored = Math.min(target.maxHp - target.hp, target.maxHp * amount);
        target.hp += restored;
        return restored;
      }
      case 'mana': target.mp = Math.min(target.maxMp, target.mp + amount); break;
      case 'hpCost': target.hp = Math.max(1, target.hp - target.maxHp * amount); break;
      case 'charge': target.charge = { amount, untilTurn }; break;
      case 'ward': target.ward ??= { amount, untilTurn }; break;
      case 'taunt': target.taunt = { remaining: amount, untilTurn, seq: battle.sequence }; break;
    }
  },

  finishTurn(unit) {
    unit.effects = unit.effects.filter(effect => effect.untilTurn == null || effect.untilTurn > unit.turn);
    for (const type of ['charge', 'ward', 'taunt']) if (unit[type]?.untilTurn <= unit.turn) unit[type] = null;
  }
};
