const ExpeditionUi = {
  statLabels: { attack: '攻击', defense: '防御', hp: '血量', speed: '速度' },
  el(id) { return document.getElementById(id); },
  fmt(value) { return Utils.formatNumber(value); },
  set(id, value) {
    const node = this.el(id);
    const text = String(value);
    if (node.textContent !== text) node.textContent = text;
  },
  replace(key, node, html) {
    if (this.signatures[key] === html) return;
    this.signatures[key] = html;
    node.innerHTML = html;
  },
  reset() {
    this.stage = Expedition.lastOpenPaper();
    this.question = Expedition.nextQuestion(this.stage);
    this.hero = 'coder';
    this.dragSlot = null;
    this.formationDialog?.close();
    this.talent = 'root';
    this.lastBattle = null;
    this.advanceAt = null;
    this.transitionResult = null;
    this.arenaBattle = null;
    this.lastEvent = 0;
    this.drawResult = null;
    this.signatures = {};
  },

  updateResources() {
    const e = Expedition, r = Resources;
    const rows = [
      ['thinking-power', r.thinkingPower], ['focus-power', r.focusPower],
      ['campaign-time-sand', r.timeSand, 'expedition-sand-row', r.isCampaignUnlocked()],
      ['campaign-ticket-count', r.answerTickets, 'expedition-ticket-row', r.isCampaignUnlocked()],
      ['expedition-recruit-tickets', e.recruitTickets, 'expedition-recruit-row', e.isRecruitmentOpen()],
      ['rebirth-dust-owned', r.rebirthDust, 'expedition-dust-row', e.rebirthCount > 0],
      ['transcend-points-owned', e.transcendPoints, 'expedition-transcend-row', e.transcendCount > 0],
      ['inspiration-power', r.inspiration, 'expedition-inspiration-row', e.rebirthCount > 0],
      ['expedition-cores', e.cores, 'expedition-core-row', e.salvageUnlocked || e.cores > 0]
    ];
    rows.forEach(([id, value, row, visible]) => {
      if (row) this.el(row).hidden = !visible;
      this.set(id, this.fmt(Math.floor(value)));
    });
    this.el('expedition-farm').hidden = !e.cleared;
    if (!e.cleared) return;
    const farm = ExpeditionData.paper(e.cleared);
    this.set('expedition-farm-stage', farm.name);
    this.el('expedition-farm-progress').value = e.farmElapsed;
    const drop = e.lastDrop;
    const resources = drop ? `思维 +${this.fmt(drop.thinking)} · 专注 +${this.fmt(drop.focus)}` : '';
    this.set('expedition-farm-yield', e.isFighting() ? '战斗中暂停' : resources || '每 10 秒结算');
    this.set('expedition-farm-drop', [
      drop?.cards && `数字软糖 +${drop.cards}`, drop?.cores && `演算晶核 +${drop.cores}`,
      ...Object.entries(drop?.equipment || {}).map(([id, count]) => `${ExpeditionGear.defs[id].name} +${count}`)].filter(Boolean).join(' · '));
  },

  observeBattle(now = performance.now()) {
    const battle = Expedition.battle;
    if (!battle?.result) return;
    if (this.lastBattle !== battle) {
      this.lastBattle = battle;
      this.transitionResult = null;
      this.advanceAt = battle.result === 'retreat' ? null : now + Math.max(0.45, battle.pause || 0) * 1000;
      if (battle.questionCleared || battle.ticketAwarded) Save.saveToCache();
    }
    if (this.advanceAt == null || now < this.advanceAt) return;
    this.advanceAt = null;
    if (this.stage !== battle.stage || this.question !== battle.question) return;

    const e = Expedition;
    let { stage, question } = battle;
    if (battle.result === 'loss') question = Math.max(1, question - 1);
    else if (battle.result === 'win') {
      if (question < e.questionCount) question++;
      else if (e.canSelectPaper(stage + 1)) {
        stage++;
        question = e.nextQuestion(stage);
      }
    }
    if ((stage !== this.stage || question !== this.question) && e.canSelectQuestion(stage, question)) {
      this.stage = stage;
      this.question = question;
      this.transitionResult = battle;
    }
  },

  updateRoute() {
    const e = Expedition;
    const paper = this.el('expedition-paper');
    const last = e.lastOpenPaper();
    const low = last <= 100 ? 1 : Math.max(1, this.stage - 20);
    const high = last <= 100 ? last : Math.min(last, this.stage + 20);
    const ids = [...new Set([1, ...Array.from({ length: high - low + 1 }, (_, i) => low + i), last])];
    this.replace('paper', paper, ids.map(id =>
      `<option value="${id}">${id}. ${ExpeditionData.paper(id).name}</option>`).join(''));
    paper.hidden = last < 2;
    paper.disabled = e.isFighting();
    paper.value = this.stage;
    const route = ExpeditionData.questions.map((question, index) => {
      const n = index + 1;
      const canPlay = e.canSelectQuestion(this.stage, n);
      const isCleared = n <= (e.paperProgress[this.stage] || 0);
      const milestone = question.boss && (this.stage === ExpeditionData.transcendence.firstPaper ? '超越' :
        this.stage === ProgrammingCampaign.unlockPaper ? '编程' : this.stage === ExpeditionData.transcendence.nodes.origin.paper ? '原点' : '');
      const unlocks = ({ 超越: '超越、语文', 原点: 'UR 超越科技' })[milestone] || milestone;
      const label = question.boss ? `第 ${n} 题 · 最终首领${unlocks ? ' · ' + unlocks : ''}` : question.name;
      return `<button type="button" data-question="${n}" class="route-stop ${isCleared ? 'cleared' : ''} ${question.boss ? 'boss' : ''}"
        aria-pressed="${n === this.question}" ${!canPlay || e.isFighting() ? 'disabled' : ''} aria-label="${label}" title="${label}">
        <span>${String(n).padStart(2, '0')}</span>${question.boss ? `<small>${milestone || '首领'}</small>` : ''}</button>`;
    }).join('');
    this.replace('route', this.el('expedition-route'), route);
  },

  unitMarkup(unit, side, slot, selectable) {
    if (!unit) return '<div class="arena-empty" aria-hidden="true"></div>';
    const id = unit.id ?? side + slot;
    const traits = (unit.traits || []).map(trait => ExpeditionData.enemyTraits[trait]?.name).filter(Boolean).join(' · ');
    return `<article class="arena-unit ${unit.boss ? 'boss' : ''}" data-unit="${id}">
      ${selectable ? `<button type="button" class="arena-portrait arena-target" data-enemy-slot="${slot}" aria-pressed="false"
        aria-label="将勤王归来的目标设为${unit.name}" title="${['指定后优先为勤王归来蓄魔', traits].filter(Boolean).join(' · ')}">${this.portrait(unit)}</button>` :
        `<div class="arena-portrait" title="${traits}">${this.portrait(unit)}</div>`}
      <strong>${unit.name}</strong>
      <progress class="arena-hp" max="${unit.maxHp || unit.hp}" value="${unit.hp}" aria-label="${unit.name}血量"></progress>
      <progress class="arena-action" max="100" value="0" aria-label="${unit.name}行动条"></progress>
      ${unit.maxMp ? `<progress class="arena-mp" max="${unit.maxMp}" value="0" aria-label="${unit.name} MP"></progress>` : ''}
      <output class="arena-hit" aria-hidden="true"></output>
      <output class="arena-heal" aria-hidden="true"></output>
    </article>`;
  },

  portrait(def) {
    return def.image ? `<img src="${def.image}" alt="" draggable="false">` :
      `<span class="role-placeholder" data-rarity="${def.rarity}" aria-hidden="true">${def.rarity}</span>`;
  },

  updateArena(battle, preview) {
    const arena = this.el('expedition-arena');
    const caster = battle?.units.find(unit => unit.heroId === 'coder' && unit.skills.some(skill => skill.id === 'king_returns'));
    const newBattle = this.arenaBattle !== battle;
    if (!battle || newBattle || this.arenaRevision !== battle.layoutRevision) {
      const team = Expedition.formation.flatMap((id, slot) => id ? [Expedition.heroUnit(id, slot)] : []);
      const markup = ['ally', 'enemy'].map(side => {
        const members = battle ? battle.units.filter(unit => unit.side === side) : side === 'ally' ? team : preview;
        // Keep the front column facing the opposing team.
        const order = side === 'ally' ? [1, 0, 3, 2] : [0, 1, 2, 3];
        return `<div class="arena-team ${side}">${order.map(slot =>
          this.unitMarkup(members.find(unit => unit.slot === slot), side, slot, side === 'enemy' && !!caster)).join('')}</div>`;
      });
      if (battle && newBattle) {
        this.signatures.arena = '';
        this.lastEvent = 0;
      }
      this.replace('arena', arena, markup.join('<div class="arena-divider" aria-hidden="true">×</div>'));
      this.arenaRevision = battle?.layoutRevision;
    }
    this.arenaBattle = battle;
    if (!battle) return;
    for (const unit of battle.units) {
      const el = arena.querySelector(`[data-unit="${unit.id}"]`);
      el.classList.toggle('defeated', unit.hp <= 0);
      el.classList.toggle('warded', !!unit.ward);
      el.classList.toggle('taunting', !!unit.taunt);
      el.querySelector('.arena-hp').value = unit.hp;
      el.querySelector('.arena-hp').title = `${Math.ceil(unit.hp)} / ${Math.ceil(unit.maxHp)}`;
      el.querySelector('.arena-action').value = unit.gauge;
      const mp = el.querySelector('.arena-mp');
      if (mp) {
        mp.value = unit.mp;
        mp.title = `${Number(unit.mp.toFixed(2))} / ${unit.maxMp} MP`;
      }
      const button = el.querySelector('.arena-target');
      if (button) {
        button.disabled = !!battle.result || unit.hp <= 0 || caster.hp <= 0;
        button.setAttribute('aria-pressed', String(caster.focusId === unit.id && unit.hp > 0));
      }
    }
    const fresh = battle.events.filter(event => event.seq > this.lastEvent);
    fresh.slice(-4).forEach(event => this.animateStrike(arena, event));
    if (fresh.length) this.lastEvent = fresh.at(-1).seq;
  },

  animateStrike(arena, event) {
    const unit = id => arena.querySelector(`[data-unit="${id}"]`);
    const actor = unit(event.actor);
    const target = unit(event.strikes[0]?.id);
    if (!actor || !target) return;
    const motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const a = actor.getBoundingClientRect(), b = target.getBoundingClientRect();
    const dx = (b.left - a.left) * 0.54, dy = (b.top - a.top) * 0.54;
    if (motion && actor !== target) actor.querySelector('.arena-portrait').animate?.([
      { transform: 'translate(0,0)' }, { transform: `translate(${dx}px,${dy}px) rotate(${dx > 0 ? 9 : -9}deg)`, offset: 0.46 },
      { transform: 'translate(0,0)' }
    ], { duration: 330, easing: 'ease-out' });
    const battle = this.arenaBattle;
    const float = (element, label) => {
      element.textContent = label;
      element.getAnimations?.().forEach(animation => animation.cancel());
      element.animate?.([{ opacity: 1, transform: 'translateY(0)' },
        { opacity: 0, transform: motion ? 'translateY(-20px)' : 'none' }], { duration: 720 });
    };
    const healed = event.strikes.reduce((total, strike) => total + (strike.healed || 0), 0);
    if (healed >= 0.05) float(actor.querySelector('.arena-heal'), `+${this.fmt(Math.round(healed * 10) / 10)}`);
    const show = strike => {
      if (this.arenaBattle !== battle) return;
      const recipient = unit(strike.id);
      if (strike.restored >= 0.05 && recipient) {
        float(recipient.querySelector('.arena-heal'), `+${this.fmt(Math.round(strike.restored * 10) / 10)}`);
      }
      const hit = recipient?.querySelector('.arena-hit');
      if (!hit) return;
      if (strike.restored > 0 && !strike.damage) return;
      hit.classList.toggle('gauge-break', strike.gaugeBreak);
      float(hit, strike.damage ? `−${strike.damage}` : event.label);
    };
    event.strikes.forEach((strike, index) => {
      if (event.sequential && index > 0) setTimeout(() => show(strike), index * ExpeditionCombat.STRIKE_SECONDS * 1000);
      else show(strike);
    });
  },

  updateBattle() {
    const e = Expedition;
    const stage = ExpeditionData.paper(this.stage);
    const battle = e.battle?.stage === this.stage && e.battle.question === this.question ? e.battle : null;
    const preview = e.previewEnemies(this.stage, this.question);
    const active = e.isFighting();
    this.set('expedition-stage-number', `试卷 ${String(this.stage).padStart(2, '0')} · ${this.question === e.questionCount ? '最终首领' : '第 ' + this.question + ' 题'}`);
    this.set('expedition-stage-name', stage.name);
    this.el('expedition-start').hidden = active;
    this.el('expedition-retreat').hidden = !active;
    this.el('expedition-start').disabled = !e.canSelectQuestion(this.stage, this.question);
    this.el('expedition-recon').hidden = active || !preview.length;
    const settled = battle || (this.transitionResult === e.battle ? this.transitionResult : null);
    const result = settled?.result;
    const prefix = settled && settled !== battle ? `第 ${settled.question} 题` : '';
    this.set('expedition-start', this.question <= (e.paperProgress[this.stage] || 0) ? '再战' : '挑战');
    const winnings = result === 'win' ? [prefix + '胜利', settled.ticketAwarded && '角色招募券 +1',
      settled.inspirationAwarded && `灵感 +${settled.inspirationAwarded}`,
      settled.coresAwarded && `晶核 +${settled.coresAwarded}`,
      settled.gearAwarded && ExpeditionGear.defs[settled.gearAwarded].name + ' +1'].filter(Boolean).join(' · ') : '';
    this.set('expedition-status', result === 'win' ? winnings :
      result === 'loss' ? prefix + '战败' : result === 'retreat' ? '已撤退' :
      active ? (battle?.events.at(-1)?.label || '交战中') : `${preview.length} 敌方单位`);
    this.set('expedition-clock', battle ? `${battle.elapsed.toFixed(1)}s` : '');
    const cap = ExpeditionData.extension.developmentCapPaper;
    this.el('expedition-milestone').hidden = e.cleared < cap || e.isTranscendenceOpen();
    if (e.cleared >= cap) this.set('expedition-milestone-title', `第 ${cap} 卷已通关，进入进阶试卷`);
    this.updateRoute();
    this.updateArena(battle, preview);
  },

  showRecon() {
    const enemies = Expedition.previewEnemies(this.stage, this.question);
    if (Expedition.isFighting() || !enemies.length) return;
    const stat = (name, value) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;
    const skillText = (skill) => {
      const target = { single: '随机单体', row: '一行', column: '一列' }[skill.pattern] || '敌方';
      const effects = (skill.effects || [skill.effect]).filter(Boolean).map(effect => {
        const name = { attack: '攻击', defense: '防御', speed: '速度' }[effect.stat];
        const sign = effect.amount < 0 ? '−' : '+';
        return `${name} ${sign}${Math.round(Math.abs(effect.amount) * 100)}%，持续 ${effect.duration} 秒`;
      });
      return [target, `${Math.round((skill.power ?? 1) * 100)}% 伤害`, ...effects,
        skill.cooldown && `冷却 ${skill.cooldown} 次自身行动`].filter(Boolean).join(' · ');
    };
    this.el('expedition-recon-list').innerHTML = enemies.map(unit => `<article>
      <h3>${unit.name} <small>${['前排上', '后排上', '前排下', '后排下'][unit.slot]}</small></h3>
      <dl>${stat('攻击', unit.attack)}${stat('防御', unit.defense)}${stat('血量', unit.hp)}${stat('速度', unit.speed)}</dl>
      <ul><li><strong>普通攻击</strong> 随机单体 · 100% 伤害</li>${unit.skills.map(skill =>
        `<li><strong>${skill.name}</strong> ${skillText(skill)}</li>`).join('')}
        ${unit.traits.map(key => {
          const trait = ExpeditionData.enemyTraits[key];
          return `<li><strong>${trait.name}</strong> ${trait.desc}</li>`;
        }).join('')}</ul>
    </article>`).join('');
    this.el('expedition-recon-dialog').showModal();
  },

  costText(cost) {
    return cost ? [`思维 ${this.fmt(cost.thinking)}`, `专注 ${this.fmt(cost.focus)}`, cost.cores && `晶核 ${cost.cores}`].filter(Boolean).join(' · ') : '';
  },

  gearSlots(hero, busy) {
    if (!Expedition.cleared) return '';
    return `<div class="hero-gear"><h3>装备</h3>${Object.entries(ExpeditionGear.slots).map(([slot, { label }]) => {
      const worn = hero.equipment[slot];
      const choices = Object.entries(ExpeditionGear.defs).filter(([id]) =>
        ExpeditionGear.fits(slot, id) && (id === worn || Expedition.gearBag[id]));
      return `<label><span>${label}</span><select data-gear-slot="${slot}" ${busy ? 'disabled' : ''}>
        <option value="">空</option>${choices.map(([id, def]) => {
          const stats = ExpeditionGear.describe(id);
          return `<option value="${id}" ${id === worn ? 'selected' : ''}>${def.rarity} · ${def.name} · ${stats}${id === worn ? '' : ' ×' + Expedition.gearBag[id]}</option>`;
        }).join('')}</select></label>`;
    }).join('')}</div>`;
  },

  skillSummary(key, level) {
    const step = Math.max(0, level - 1);
    const power = (base, delta) => Math.round((base + delta * step) * 100) + '%';
    switch (key) {
      case 'no_ac': return `随机 3 敌 · ${power(1.10, 0.06)} 伤害 · ACT −20%`;
      case 'battle_growth': return `自身攻击、速度 +${power(0.10, 0.01)} · 不耗 ACT`;
      case 'timeout_combo': return `10 段 × ${power(0.10, 0.01)} · 每段 ACT −5% · 归零翻倍`;
      case 'king_returns': return `指定目标 · ${power(2, 0.20)} 伤害 · 防御 −20%`;
      case 'prism_echo': return `随机 3 敌 · ${power(1.16, 0.07)} 伤害 · 防御 −22%`;
      case 'harmonic': return `全队 · 速度 +${power(0.18, 0.02)} · 攻击 +${power(0.12, 0.02)}`;
      case 'origin_field': return `全队 · 防御 +${power(0.35, 0.04)} · ACT +${18 + step}%`;
      case 'zero_return': return `全体敌人 · ${power(0.92, 0.08)} 伤害 · 攻击 −${power(0.25, 0.02)} · ACT −25%`;
      default: {
        const skill = Expedition.heroSkill(key, level), { passive } = skill;
        if (passive) return `被动 · 攻击、速度 +${power(passive.attack, passive.growth)}`;
        const percent = amount => `${Number((Math.abs(amount) * 100).toFixed(2))}%`;
        const parts = [({ single: '单体', self: '自身', row: '一行', column: '一列', diagonal: '对角线', blast: '三格', all: skill.friendly ? '全队' : '全体敌人' })[skill.pattern]];
        if (!skill.friendly) parts.push(`${percent(skill.power)} 伤害`);
        if (skill.swap) parts.push(skill.swap === 'row' ? '同行换位' : '对角换位');
        if (skill.swapHp) parts.push('交换血量比例');
        if (skill.act) parts.push(`消耗 ${skill.act}% ACT`);
        if (skill.selfCost) parts.push(`自损 ${percent(skill.selfCost)} 最大 HP`);
        for (const effect of skill.effects) {
          if ('gauge' in effect) parts.push(`ACT ${effect.gauge > 0 ? '+' : ''}${effect.gauge}%`);
          else if (effect.stat) parts.push(`${this.statLabels[effect.stat]} ${effect.amount > 0 ? '+' : '−'}${percent(effect.amount)}`);
          else if (effect.kind === 'heal') parts.push(`回复 ${percent(effect.amount)} 最大 HP`);
          else if (effect.kind === 'mana') parts.push(`回复 ${effect.amount} MP`);
          else if (effect.kind === 'taunt') parts.push(`嘲讽 ${effect.amount} 次`);
          else if (effect.kind === 'ward') parts.push(`下一击伤害 −${percent(effect.amount)}`);
          else if (effect.kind === 'charge') parts.push(`下次攻击 ×${effect.amount}`);
          else if (effect.kind === 'hpCost') parts.push(`目标自损 ${percent(effect.amount)} 最大 HP`);
        }
        return parts.filter(Boolean).join(' · ');
      }
    }
  },

  updateRoster() {
    if (this.dragSlot != null) return;
    const e = Expedition, id = this.hero, hero = e.heroes[id], def = ExpeditionData.heroes[id];
    const stats = e.heroUnit(id, 0), cost = e.levelCost(id), shards = e.starCost(id);
    const tactics = e.canSetPriority(id), priority = e.skillPriority(id);
    const busy = e.isFighting();
    this.el('btn-formation-editor').disabled = busy;
    const slots = e.formation.map((member, i) => {
      const item = ExpeditionData.heroes[member];
      if (!item) return `<div class="formation-place" data-formation="${i}"><span>空</span></div>`;
      return `<button type="button" class="formation-place" data-formation="${i}" aria-pressed="${member === id}" draggable="${!busy}">
        ${this.portrait(item)}<span>${item.name}</span></button>`;
    }).join('');
    const tabs = Object.keys(e.heroes).map(member => `<button type="button" data-hero="${member}" aria-pressed="${member === id}">${ExpeditionData.heroes[member].name}</button>`).join('');
    const studyOrder = def.skillUnlockOrder || def.skills;
    const skillRows = !e.rebirthCount ? '' : [...priority, ...studyOrder.filter(key => !priority.includes(key))].map((key, i) => {
      const on = priority.includes(key);
      const disabled = busy ? 'disabled' : '';
      const level = hero.skills[key] || 0, skillCost = e.skillCost(id, key);
      const skill = e.heroSkill(key, level);
      const unlock = e.skillUnlockRebirth(id, key);
      const locked = e.rebirthCount < unlock;
      const details = [this.skillSummary(key, level), skill.mp && `${Number(skill.mp.toFixed(2))} MP`, skill.cooldown && `冷却 ${skill.cooldown} 回合`].filter(Boolean).join(' · ');
      return `<div><strong>${skill.name}${level ? ' Lv.' + level : ''}</strong><small>${details}</small>
        <button type="button" data-skill-learn="${key}" ${busy || skillCost == null || Resources.inspiration < skillCost ? 'disabled' : ''}>${locked ? `转生 ${unlock} 次解锁` : (level ? '升技' : '学习') + ' · 灵感 ' + this.fmt(skillCost)}</button>
        ${tactics && level && !skill.passive ? `<button type="button" data-priority="${key}" aria-label="提高${skill.name}优先级" ${!on || !i ? 'disabled' : disabled}>↑</button>
        <button type="button" data-toggle-skill="${key}" aria-pressed="${on}" ${disabled}>${on ? '启用' : '禁用'}</button>` : ''}</div>`;
    }).join('');
    const normalCost = e.skillCost(id, 'normal');
    const normal = `<div><strong>普通攻击${def.normal ? ' Lv.' + hero.normalLevel : ''}</strong><small>单体 · ${Math.round(stats.normalPower * 100)}%</small>
      ${def.normal && e.rebirthCount ? `<button type="button" data-skill-learn="normal" ${busy || normalCost == null || Resources.inspiration < normalCost ? 'disabled' : ''}>升技 · 灵感 ${this.fmt(normalCost)}</button>` : ''}</div>`;
    const html = `<div class="roster-layout">
      <section class="formation-panel"><h2>阵位</h2><div class="formation-grid">${slots}</div></section>
      <section class="hero-panel"><div class="hero-tabs">${tabs}</div>
        <div class="hero-lead">${this.portrait(def)}<div><h2>${def.name}</h2><span>${def.rarity} · Lv.${hero.level} · ★${hero.stars}</span></div></div>
        <dl class="hero-stats">${Object.entries(this.statLabels).map(([key, name]) => {
          const value = this.fmt(stats[key]);
          return `<div><dt>${name}</dt><dd><button type="button" data-stat="${key}" aria-label="查看${name}公式，当前 ${value}">${value}</button></dd></div>`;
        }).join('')}</dl>
        <div class="hero-action"><span>${this.costText(cost)}</span><button type="button" data-train class="expedition-primary" ${busy || !cost || !e.canSpend(cost) ? 'disabled' : ''}>升级</button></div>
        <div class="hero-action"><span title="${id === 'coder' ? '试卷里程碑奖励，不入招募池' : '招募重复角色获得'}">碎片 ${hero.shards}${shards ? ' / ' + shards : ''}</span>
          <button type="button" data-star ${busy || !shards || hero.shards < shards ? 'disabled' : ''}>升星</button></div>
        ${this.gearSlots(hero, busy)}
        <div class="hero-familiarity" title="每级增加 1% 全属性，熟悉度 2 级后可配置战术">
          <label for="hero-familiarity-progress">熟悉度 Lv.${stats.bond.level}</label>
          <progress id="hero-familiarity-progress" value="${stats.bond.xp}" max="${stats.bond.next}"></progress>
          <small>${stats.bond.xp}/${stats.bond.next} · 四维 +${stats.bond.level}%</small>
        </div>
        <div class="hero-skills"><h3>技能</h3>${normal}${skillRows}</div>
      </section></div>`;
    this.replace('roster', this.el('expedition-roster'), html);
  },

  selectFormationHero(slot) {
    const hero = Expedition.formation[slot];
    if (hero) this.hero = hero;
  },

  updateFormationEditor() {
    const e = Expedition;
    const bench = Object.keys(e.heroes).filter(id => !e.formation.includes(id));
    const last = e.formation.filter(Boolean).length <= 1;
    const names = ['前排上', '后排上', '前排下', '后排下'];
    this.replace('formation-editor', this.el('formation-editor-slots'), e.formation.map((id, slot) => {
      const candidates = id ? [id, ...bench] : bench;
      return `<label><span>${names[slot]}</span>
        <select data-edit-formation="${slot}" ${e.isFighting() || (id ? last && !bench.length : !bench.length) ? 'disabled' : ''}>
          <option value="" ${id && last ? 'disabled' : ''}>${id ? '下阵' : '空位'}</option>
          ${candidates.map(candidate => `<option value="${candidate}" ${candidate === id ? 'selected' : ''}>${ExpeditionData.heroes[candidate].name}</option>`).join('')}
        </select>
      </label>`;
    }).join(''));
  },

  updateRecruitment() {
    const e = Expedition, result = this.drawResult;
    const hero = result && ExpeditionData.heroes[result.id];
    const odds = e.recruitmentTiers().map(({ rarity, chance }) => `${rarity} ${Number((chance * 100).toFixed(2))}%`).join(' · ');
    const contracts = Object.keys(ExpeditionData.recruitment.contracts).flatMap(id => {
      const price = e.contractOffer(id);
      if (price == null) return [];
      const { name, rarity } = ExpeditionData.heroes[id];
      return [`<button type="button" data-contract="${id}" ${e.isFighting() || e.recruitTickets < price ? 'disabled' : ''}>
        <strong>${name} <span>${rarity}</span></strong><small>定向招募 · ${price} 券</small></button>`];
    });
    const html = `<div class="recruit-layout">
      <div class="recruit-display">${hero ? `${this.portrait(hero)}<strong>${hero.name} · ${hero.rarity}</strong><span>${result.isNew ? '加入队伍' : '碎片 +' + result.shards}</span>` : '<span class="recruit-symbol" aria-hidden="true">✦</span>'}</div>
      <button type="button" class="expedition-primary" data-draw ${e.isFighting() || !e.recruitTickets ? 'disabled' : ''}>招募 ×1</button>
      <small title="${odds}">角色招募券 ×${e.recruitTickets} · <abbr title="${odds}">概率</abbr></small>
      ${contracts.length ? `<div class="recruit-contracts">${contracts.join('')}</div>` : ''}
    </div>`;
    this.replace('recruit', this.el('expedition-recruit'), html);
  },

  updateTree() {
    const defs = ExpeditionData.talents, e = Expedition;
    const entries = Object.entries(defs).filter(([id]) => e.talentState(id) !== 'hidden');
    const edges = entries.filter(([, d]) => d.parent).map(([id, d]) => {
      const [x1, y1] = defs[d.parent].xy, [x2, y2] = d.xy, mid = (y1 + y2) / 2;
      return `<path class="${e.talentState(id)}" d="M${x1},${y1} C${x1},${mid} ${x2},${mid} ${x2},${y2}"/>`;
    }).join('');
    const nodes = entries.map(([id, d]) => `<button type="button" class="tree-node ${e.talentState(id)}" data-talent="${id}" style="--x:${d.xy[0]}%;--y:${d.xy[1]}%" aria-pressed="${id === this.talent}">
      <span aria-hidden="true">${d.icon}</span><strong>${d.name}</strong></button>`).join('');
    this.replace('tree', this.el('expedition-tree'), `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${edges}</svg>${nodes}`);
    const d = defs[this.talent], state = e.talentState(this.talent), cost = e.talentCost(this.talent);
    const req = d.parent && !e.talents[d.parent] ? defs[d.parent].name : '';
    this.replace('talent', this.el('expedition-talent-detail'), `<div><h2>${d.name}</h2><p>${d.desc}</p></div>
      <span>${state === 'owned' ? '已激活' : req || `转生点 ${cost}`}</span>
      <button type="button" class="expedition-primary" data-learn ${state !== 'available' || Resources.rebirthDust < cost || e.isFighting() ? 'disabled' : ''}>研究</button>`);
    this.updateTranscendTree();
  },

  updateTranscendTree() {
    const e = Expedition, tree = this.el('expedition-transcend-tree');
    tree.hidden = !e.transcendCount;
    if (tree.hidden) return;
    const defs = ExpeditionData.transcendence.nodes;
    const nodes = Object.entries(defs).filter(([, d]) => e.cleared >= (d.paper || 0)).map(([id, d]) => {
      const level = e.transcendNodes[id] || 0, cost = e.transcendNodeCost(id);
      const status = cost != null ? `◆ ${this.fmt(cost)}` : level ? '已激活' : defs[d.parent]?.name || '未开放';
      return `<button type="button" data-transcend-node="${id}" title="${d.desc}" ${cost == null || cost > e.transcendPoints || e.isFighting() ? 'disabled' : ''}>
        <strong>${d.name}${d.growth ? ` Lv.${level}` : ''}</strong><small>${status}</small></button>`;
    }).join('');
    this.replace('transcendTree', tree, `<h2>超越科技</h2><div>${nodes}</div>`);
  },

  updateTranscendence() {
    const e = Expedition, { paper, points } = e.transcendPreview();
    this.replace('transcend', this.el('expedition-transcend'), `<div class="rebirth-expedition">
      <dl><div><dt>已超越</dt><dd>${e.transcendCount} 次</dd></div>
        <div><dt>所需试卷</dt><dd>${this.fmt(e.cleared)} / ${this.fmt(paper)}</dd></div>
        <div><dt>获得超越点</dt><dd>+${this.fmt(points)}</dd></div></dl>
      <button type="button" class="expedition-primary" data-transcend ${e.canTranscend() ? '' : 'disabled'}>超越</button></div>`);
  },

  updateRebirth() {
    const e = Expedition, p = e.rebirthPreview();
    const row = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
    this.replace('rebirth', this.el('expedition-rebirth'), `<div class="rebirth-expedition">
      <dl>${row(`训练分（${p.training}）`, '×' + Math.log2(2 + p.training).toFixed(2))}
        ${row(`科技分（${p.research}）`, '×' + Math.log2(2 + p.research).toFixed(2))}
        ${row('攻击 / 血量', '×' + p.multiplier.toFixed(2))}
        ${row('获得转生点', '+' + p.dust)}
        ${row(`已转生 ${e.rebirthCount} 次`, '×' + (e.lastRebirth?.multiplier || 1).toFixed(2))}</dl>
      ${p.training < p.required ? `<small>训练分 ${p.training} / ${p.required}</small>` : ''}
      <button type="button" data-rebirth class="expedition-primary" ${e.canRebirth() ? '' : 'disabled'}>转生</button></div>`);
  },

  showFormula(stat) {
    const unit = Expedition.heroUnit(this.hero, 0);
    const part = unit.breakdown[stat];
    if (!part) return;
    this.set('combat-formula-title', this.statLabels[stat]);
    this.set('combat-formula-total', this.fmt(unit[stat]));
    const mult = value => '×' + Number(value.toFixed(5));
    const rows = [['等级基础', this.fmt(part.base)], ['装备', '+' + this.fmt(part.gear)], ['科技', '+' + this.fmt(part.tech)]];
    if (part.flat != null) rows.push(['卡片固定值', '+' + this.fmt(part.flat)]);
    if (part.percent != null) rows.push(['卡片乘区', mult(part.percent)]);
    rows.push(['星级', mult(part.stars)]);
    if (part.rebirth != null) rows.push(['转生', mult(part.rebirth)]);
    rows.push(['熟悉度', mult(unit.bond.multiplier)]);
    if (part.transcend > 1) rows.push(['超越共鸣', mult(part.transcend)]);
    if (part.passive > 1) rows.push(['角色被动', mult(part.passive)]);
    if (stat === 'defense') {
      const scale = ExpeditionCombat.DEFENSE_SCALE;
      const reduction = 1 - ExpeditionCombat.defenseFactor(unit.defense);
      rows.push(['所受伤害系数', `${scale} ÷ (${scale} + 防御)`], ['防御减伤', `${(reduction * 100).toFixed(2)}%`]);
    } else if (stat === 'speed') {
      rows.push(['走条时每秒 ACT', '自身速度 ÷ 场上最快速度 × 100%']);
    }
    this.el('combat-formula-rows').innerHTML = rows.map(([label, value]) => `<tr><th scope="row">${label}</th><td>${value}</td></tr>`).join('');
    this.el('modal-combat-formula').classList.remove('hidden');
  },

  bindEvents(refresh) {
    const persist = (changed) => { if (changed) Save.saveToCache(); refresh(); };
    this.el('expedition-start').addEventListener('click', () => { Expedition.start(this.stage, this.question); refresh(); });
    this.el('expedition-retreat').addEventListener('click', () => { Expedition.stop(); refresh(); });
    this.el('expedition-recon').addEventListener('click', () => this.showRecon());
    this.el('expedition-paper').addEventListener('change', event => {
      const stage = Number(event.target.value);
      if (Expedition.isFighting() || !Expedition.canSelectPaper(stage)) return;
      this.advanceAt = this.transitionResult = null;
      this.stage = stage;
      this.question = Expedition.nextQuestion(stage);
      refresh();
    });
    this.el('expedition-arena').addEventListener('click', event => {
      const target = event.target.closest('[data-enemy-slot]');
      if (target && Expedition.focusEnemy(Number(target.dataset.enemySlot))) refresh();
    });
    const modal = this.el('modal-combat-formula');
    this.el('btn-close-combat-formula').addEventListener('click', () => modal.classList.add('hidden'));
    modal.addEventListener('click', event => { if (event.target === modal) modal.classList.add('hidden'); });
    this.el('expedition-route').addEventListener('click', event => {
      const btn = event.target.closest('[data-question]');
      if (!btn || btn.disabled) return;
      this.advanceAt = this.transitionResult = null;
      this.question = Number(btn.dataset.question);
      refresh();
    });
    const roster = this.el('expedition-roster');
    const editor = this.el('formation-editor');
    this.formationDialog = editor;
    this.el('btn-formation-editor').addEventListener('click', () => {
      if (Expedition.isFighting()) return;
      this.updateFormationEditor();
      editor.showModal();
    });
    editor.addEventListener('change', event => {
      const slotSelect = event.target.closest('[data-edit-formation]');
      if (!slotSelect) return;
      const slot = slotSelect.dataset.editFormation;
      const changed = Expedition.editFormationSlot(Number(slot), slotSelect.value);
      if (!changed) slotSelect.value = Expedition.formation[slot] || '';
      this.updateFormationEditor();
      editor.querySelector(`[data-edit-formation="${slot}"]`)?.focus();
      persist(changed);
    });
    const stopDrag = () => {
      this.dragSlot = null;
      roster.querySelectorAll('.drop-target, .drag-source').forEach(node => node.classList.remove('drop-target', 'drag-source'));
    };
    roster.addEventListener('dragstart', event => {
      const card = event.target.closest('button[data-formation]');
      if (!card || Expedition.isFighting()) return;
      this.dragSlot = Number(card.dataset.formation);
      event.dataTransfer.setData('text/plain', card.dataset.formation);
      event.dataTransfer.effectAllowed = 'move';
      card.classList.add('drag-source');
    });
    roster.addEventListener('dragover', event => {
      const target = event.target.closest('[data-formation]');
      if (!target || this.dragSlot == null || Number(target.dataset.formation) === this.dragSlot || Expedition.isFighting()) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      target.classList.add('drop-target');
    });
    roster.addEventListener('dragleave', event => {
      const target = event.target.closest('[data-formation]');
      if (target && !target.contains(event.relatedTarget)) target.classList.remove('drop-target');
    });
    roster.addEventListener('drop', event => {
      const target = event.target.closest('[data-formation]');
      if (this.dragSlot == null || !target) return;
      event.preventDefault();
      const changed = Expedition.swapSlots(this.dragSlot, Number(target.dataset.formation));
      stopDrag();
      persist(changed);
    });
    roster.addEventListener('dragend', () => {
      stopDrag();
      refresh();
    });
    roster.addEventListener('click', event => {
      const btn = event.target.closest('button');
      if (!btn || btn.disabled) return;
      const e = Expedition, data = btn.dataset;
      let changed = false;
      if (data.formation != null) this.selectFormationHero(Number(data.formation));
      else if (data.hero) this.hero = data.hero;
      else if ('train' in data) changed = e.train(this.hero);
      else if ('star' in data) changed = e.starUp(this.hero);
      else if (data.stat) this.showFormula(data.stat);
      else if (data.skillLearn) changed = e.learnSkill(this.hero, data.skillLearn);
      else if (data.toggleSkill || data.priority) {
        const priority = e.skillPriority(this.hero);
        const key = data.toggleSkill || data.priority, i = priority.indexOf(key);
        if (data.toggleSkill) i >= 0 ? priority.splice(i, 1) : priority.push(key);
        else if (i > 0) [priority[i - 1], priority[i]] = [priority[i], priority[i - 1]];
        changed = e.setPriority(this.hero, priority);
      }
      persist(changed);
    });
    roster.addEventListener('change', event => {
      const select = event.target.closest('[data-gear-slot]');
      if (select) persist(Expedition.equip(this.hero, select.dataset.gearSlot, select.value));
    });
    this.el('expedition-recruit').addEventListener('click', async event => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      const id = button.dataset.contract;
      if (id) {
        const price = Expedition.contractOffer(id);
        if (price == null || !await DialogUi.confirm(`消耗 ${price} 张角色招募券，招募「${ExpeditionData.heroes[id].name}」。`,
          { title: '定向招募', accept: '招募' })) return;
      } else if (!button.hasAttribute('data-draw')) return;
      const result = id ? Expedition.recruitContract(id) : Expedition.draw();
      if (result) this.drawResult = result;
      persist(result);
    });
    this.el('expedition-tree').addEventListener('click', event => {
      const btn = event.target.closest('[data-talent]');
      if (btn) { this.talent = btn.dataset.talent; refresh(); }
    });
    this.el('expedition-talent-detail').addEventListener('click', event => {
      if (event.target.closest('[data-learn]')) persist(Expedition.learn(this.talent));
    });
    this.el('expedition-transcend-tree').addEventListener('click', event => {
      const button = event.target.closest('[data-transcend-node]');
      if (button) persist(Expedition.learnTranscendNode(button.dataset.transcendNode));
    });
    this.el('expedition-transcend').addEventListener('click', async event => {
      if (!event.target.closest('[data-transcend]')) return;
      if (!await DialogUi.confirm('转生点和全队熟悉度归零。已研究的科技、星级、技能、装备和试卷进度保留。', { title: '确认超越？', accept: '超越' })) return;
      persist(Expedition.transcend());
    });
    this.el('expedition-rebirth').addEventListener('click', async event => {
      if (!event.target.closest('[data-rebirth]')) return;
      if (!await DialogUi.confirm('角色回到 1 级，首领奖券资格刷新。角色、星级、技能、科技、装备和试卷进度保留。', { title: '确认转生？', accept: '转生' })) return;
      const changed = Expedition.rebirth();
      if (changed) this.reset();
      persist(changed);
    });
  }
};
