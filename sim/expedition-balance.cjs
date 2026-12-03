const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const files = ['utils', 'resources', 'buildings', 'math_campaign', 'ranked_challenge', 'language_campaign', 'programming_campaign', 'skilltree', 'achievements',
  'attributes', 'exam', 'battle', 'card_effects', 'cards', 'challenge', 'rebirth',
  'expedition/role_kits', 'expedition/data', 'expedition/tactics', 'expedition/combat', 'expedition/equipment', 'expedition/progression', 'game', 'save'];
const scripts = files.map(name => new vm.Script(fs.readFileSync(path.join(__dirname, '..', 'js', name + '.js'), 'utf8')));
const simulate = new vm.Script(`
  (() => {
    const E = Expedition;
    const rest = seconds => Game.advanceTime(seconds, false);
    const rarity = { '专属': 4, UR: 6, SSR: 5, SR: 3, R: 2, N: 1 };
    const bought = [];
    const contracted = [], purchasedGear = [];
    const budget = late ? { initial: 300, retries: 3, retryWait: 600 } : { initial: 60, retries: 2, retryWait: 90 };
    const studySubjects = [LanguageCampaign, ProgrammingCampaign];
    const applyStudy = () => {
      if (!study) return;
      for (const subject of studySubjects) {
        const rank = subject.rank;
        if (!subject.isUnlocked() || rank > (rarePath === 'gear' ? 5 : 4) || rank > E.cleared - subject.unlockPaper + 1 || Resources.answerTickets < 1) continue;
        const elapsed = 36 + 6 * rank;
        if (!subject.complete(rank, elapsed)) continue;
        Resources.answerTickets--;
        Resources.addTimeSand(10 * Resources.getMathPracticeTimeSand(rank, subject.examTarget(rank)));
      }
    };
    const pickTeam = () => {
      const best = Object.keys(E.heroes).sort((a, b) => {
        const score = id => rarity[ExpeditionData.heroes[id].rarity] * 4 + E.heroes[id].stars * 2 + E.heroes[id].level;
        return score(b) - score(a);
      }).slice(0, 4);
      for (const id of best) {
        if (E.formation.includes(id)) continue;
        const slot = E.formation.findIndex(current => !current || !best.includes(current));
        E.deploy(id, slot);
      }
      return E.formation.filter(Boolean);
    };
    const prepare = () => {
      if (rarePath === 'role') {
        for (const id of ['ssr01', 'ur01']) if (E.recruitContract(id)) contracted.push(id);
      }
      const reserveTickets = rarePath === 'role' && !E.heroes.ur01 && E.cleared >= 10;
      if (!reserveTickets) while (E.draw()) {}
      if (rarePath === 'gear') {
        for (const id of ['crossover', 'originSeal']) if (E.buyGear(id)) purchasedGear.push(id);
      }
      const party = pickTeam();
      party.forEach(id => E.starUp(id));
      if (E.rebirthCount) ['root', 'tactics', 'salvage', 'guard', 'edge', 'tempo', 'resolve'].forEach(id => E.learn(id));
      const priorities = ['battle_growth', 'king_returns', 'normal', 'no_ac', 'timeout_combo'];
      party.forEach(id => {
        const skills = id === 'coder' ? priorities : ExpeditionData.heroes[id].skills;
        for (let i = 0; i < 5; i++) skills.forEach(skill => E.learnSkill(id, skill));
      });
      const equipmentScore = item => {
        const s = ExpeditionGear.defs[item].stats;
        return (s.attack || 0) * 4 + (s.defense || 0) + (s.hp || 0) / 2 + (s.speed || 0) * 2;
      };
      for (const id of party) {
        for (const slot of Object.keys(ExpeditionGear.slots)) {
          const old = E.heroes[id].equipment[slot];
          const choices = Object.keys(E.gearBag).filter(item => ExpeditionGear.fits(slot, item))
            .sort((a, b) => equipmentScore(b) - equipmentScore(a));
          if (choices.length && (!old || equipmentScore(choices[0]) > equipmentScore(old))) E.equip(id, slot, choices[0]);
        }
      }
      while (party.slice().sort((a, b) => E.heroes[a].level - E.heroes[b].level).map(id => E.train(id)).some(Boolean)) {}
      for (const id of Object.keys(E.gearBag)) {
        while (E.gearBag[id] > 1 && E.sellGear(id)) {}
      }
      if (party.some(id => {
        const cost = E.levelCost(id);
        return cost?.cores > E.cores && Resources.thinkingPower >= cost.thinking && Resources.focusPower >= cost.focus;
      })) {
        const offer = E.coreOffer();
        if (offer && offer.price <= 300 && E.buyCore()) bought.push(E.cleared);
      }
      while (party.slice().sort((a, b) => E.heroes[a].level - E.heroes[b].level).map(id => E.train(id)).some(Boolean)) {}
      const cardScore = id => {
        const bonus = Cards.getLevelBonus(id, Cards.getHighestLevel(id));
        return (bonus.atkFlat || 0) * 3 + (bonus.atkPercent || 0) + (bonus.hpFlat || 0) / 4 +
          (bonus.hpPercent || 0) + (bonus.battleSpeed || 0) + (bonus.bossDamage || 0) / 2 +
          (bonus.normalDamage || 0) / 2 + (bonus.defenseFlat || 0) / 2 + (bonus.damageReduction || 0) * 100;
      };
      Cards.owned.forEach(({defId}) => Cards.mergeAll(defId));
      const cards = Cards.owned.map(({defId}) => defId).sort((a, b) => cardScore(b) - cardScore(a));
      cards.slice(0, Cards.SLOT_COUNT).forEach((id, slot) => Cards.equip(id, slot));
    };
    const checkPaper = paper => {
      let retries = budget.retries;
      applyStudy();
      rest(budget.initial);
      prepare();
      for (let q = E.nextQuestion(paper); q <= E.questionCount; q++) {
        while (true) {
          if (!E.start(paper, q)) throw Error('Unexpected lock: ' + paper + '/' + q);
          for (let t = 0; t < ExpeditionCombat.LIMIT && E.isFighting(); t++) Game.advanceTime(1);
          if (E.battle.result === 'win') break;
          if (!retries--) return q;
          rest(budget.retryWait);
          prepare();
        }
      }
      return null;
    };
    const reincarnations = [];
    const reincarnate = () => {
      if (!E.rebirth()) throw Error('Rebirth not available at ' + E.cleared);
      reincarnations.push({ paper: E.cleared, multiplier: +E.lastRebirth.multiplier.toFixed(2) });
    };
    const summary = wall => ({
      cleared: E.cleared, wall, reincarnations, transcendences: E.transcendCount, boughtCores: bought.length,
      levels: E.formation.filter(Boolean).map(id => E.heroes[id].level),
      study: studySubjects.map(subject => subject.rank - 1),
      rare: { nodes: Object.keys(E.transcendNodes), contracted, purchasedGear, tickets: E.recruitTickets, sand: Resources.timeSand }
    });
    Game.init();
    for (let paper = 1; paper <= ExpeditionData.extension.benchmarkPapers; paper++) {
      let wall = checkPaper(paper);
      if (wall && E.rebirthCount < (late ? 6 : 2) && E.canRebirth() &&
          (!late || E.rebirthPreview().multiplier > (E.lastRebirth?.multiplier || 1))) {
        reincarnate();
        wall = checkPaper(paper);
      }
      if (wall) return summary({ paper, question: wall });
      if (paper === E.FIRST_REBIRTH_STAGE) {
        prepare();
        reincarnate();
      }
      if (late && E.canTranscend()) {
        E.transcend();
        const tech = rarePath === 'role' ? ['archive', 'origin'] : ['forge', 'horizon'];
        if (rarePath && E.transcendCount > 1) {
          for (const id of tech) E.learnTranscendNode(id);
          if (E.transcendNodes[tech[1]]) E.learnTranscendNode('resonance');
        } else for (const id of ['resonance', 'memory', 'archive', 'forge', 'insight']) E.learnTranscendNode(id);
      }
    }
    return summary(null);
  })();
`);

const count = Math.max(1, Number(process.argv[2]) || 24);
const rarePath = process.argv.includes('--rare-role') ? 'role' : process.argv.includes('--rare-gear') ? 'gear' : '';
const study = !!rarePath || process.argv.includes('--study');
const late = study || process.argv.includes('--late');
const results = Array.from({ length: count }, (_, index) => {
  let state = Math.imul(index + 1, 0x9e3779b9) >>> 0;
  const math = Object.create(Math);
  math.random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 0x100000000);
  const context = vm.createContext({ Math: math, Date, console, btoa, atob, late, study, rarePath,
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 1, clearTimeout() {} });
  scripts.forEach(script => script.runInContext(context));
  return { seed: index + 1, ...simulate.runInContext(context) };
});
const twice = results.filter(result => result.reincarnations.length === 2).map(result => result.cleared).sort((a, b) => a - b);
const papers = late ? results.map(result => result.cleared).sort((a, b) => a - b) : twice;
const totals = Object.fromEntries([...new Set(papers)].map(paper => [paper, papers.filter(value => value === paper).length]));
console.log(JSON.stringify({ samples: count, mode: rarePath ? `rare-${rarePath}` : study ? 'study' : late ? 'late' : 'standard', twoRebirths: twice.length, lastBossCleared: totals,
  medianLastBoss: papers.length ? papers[Math.floor(papers.length / 2)] : null, results }, null, 2));
