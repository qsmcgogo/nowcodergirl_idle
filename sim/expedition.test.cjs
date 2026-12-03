const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.join(__dirname, '..');
const context = vm.createContext({
  console, Date, Math: Object.create(Math), atob, btoa,
  localStorage: { getItem: () => null, setItem() {} },
  setTimeout: () => 1, clearTimeout() {}
});
const modules = ['utils', 'resources', 'buildings', 'math_campaign', 'ranked_challenge', 'language_campaign', 'programming_campaign', 'skilltree',
  'achievements', 'attributes', 'exam', 'battle', 'card_effects', 'cards', 'challenge', 'rebirth',
  'expedition/role_kits', 'expedition/data', 'expedition/tactics', 'expedition/combat', 'expedition/equipment', 'expedition/progression', 'game', 'save'];
for (const name of modules) vm.runInContext(fs.readFileSync(path.join(root, 'js', name + '.js'), 'utf8'), context);
const run = code => vm.runInContext(code, context);
const rosterArt = JSON.parse(fs.readFileSync(path.join(root, 'pics', 'roles', 'art-direction.json'), 'utf8')).portraits;
assert.equal(rosterArt.length, 12);
for (const { id, name, file } of rosterArt) {
  assert.equal(run(`ExpeditionData.heroes['${id}'].name`), name);
  assert.equal(run(`ExpeditionData.heroes['${id}'].image`), 'pics/roles/' + file);
  assert.ok(fs.existsSync(path.join(root, 'pics', 'roles', file)));
}
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} != ${b}`);

run(`
  Math.random = () => 0.99;
  Game.init();
  const C = ExpeditionCombat, E = Expedition;
  const unit = (slot, speed) => ({ slot, speed, attack: 2, defense: 10, hp: 100 });
  const race = C.create([unit(0, 40)], [unit(0, 20)], () => 0);
  C.advance(race, 0.5);
`);
close(run('race.units[0].gauge'), 50);
close(run('race.units[1].gauge'), 25);
run('C.advance(race, 0.5);');
assert.equal(run('race.events[0].actor'), 'ally0');
close(run('race.units[1].gauge'), 50);
run('C.advance(race, C.ACTION_SECONDS / 2);');
close(run('race.units[0].gauge'), 0);
close(run('race.units[1].gauge'), 50);
run('C.advance(race, C.ACTION_SECONDS / 2 + 0.5);');
close(run('race.units[0].gauge'), 50);
close(run('race.units[1].gauge'), 75);
close(run('C.defenseFactor(0)'), 1);
close(run('C.defenseFactor(100)'), 0.5);
close(run('C.defenseFactor(300)'), 0.25);
assert.equal(run(`['single','row','column','diagonal','blast','all']
  .map(pattern => C.targets([0,1,2,3].map(i => unit(i, 30)), pattern, () => 0).length).join(',')`), '1,2,2,2,3,4');
run(`
  const tagged = race.units[1], source = race.units[0];
  tagged.traits = ['immune','anchored'];
  C.applyEffect(race, source, tagged, { stat:'attack', amount:-0.8, duration:8 }, 'a');
  C.applyEffect(race, source, tagged, { gauge:-20 }, 'b');
`);
close(run('C.scale(tagged, "attack")'), 1);
close(run('tagged.gauge'), 75);
run(`
  tagged.traits = ['invert'];
  C.applyEffect(race, source, tagged, { stat:'attack', amount:-1.4, duration:8 }, 'a');
`);
close(run('C.scale(tagged, "attack")'), 2 + Math.log1p(0.4));
run(`tagged.traits = [];
  C.applyEffect(race, source, tagged, { stat:'attack', amount:-0.8, duration:8 }, 'a');`);
close(run('C.scale(tagged, "attack")'), 0.25 / 0.8);
run(`
  const makeMatch = () => C.create([unit(0, 40), unit(1, 33)], [unit(0, 35)], () => 0);
  const whole = makeMatch(), split = makeMatch();
  C.advance(whole, 13.7);
  for (let i = 0; i < 137; i++) C.advance(split, 0.1);
`);
assert.equal(run('JSON.stringify(whole.events)'), run('JSON.stringify(split.events)'));
close(run('whole.units[0].gauge'), run('split.units[0].gauge'));

assert.equal(run('E.isRecruitmentOpen()'), false);
assert.equal(run('E.talentState("root")'), 'hidden');
assert.equal(run('E.draw()'), null);
assert.equal(run('Object.keys(E.heroes).join()'), 'coder');
assert.equal(run('E.heroUnit("coder", 0).skills.length'), 0);
assert.equal(run('E.start(2)'), false);
assert.equal(run('E.start(1, 10)'), false);
assert.equal(run('E.previewEnemies(1, 10).length'), 0);
run(`
  const fight = (stage, question) => {
    if (!E.start(stage, question, () => 0.99)) return false;
    for (let i = 0; i < 1210 && E.isFighting(); i++) E.advance(0.1);
    return E.battle.result === 'win';
  };
  const finishPaper = stage => {
    for (let question = E.nextQuestion(stage); question <= E.questionCount; question++) {
      if (!fight(stage, question)) return false;
    }
    return true;
  };
  const scouting = JSON.stringify(E.previewEnemies(1, 1));
`);
assert.equal(run('E.start(1, 1, () => 0.99)'), true);
assert.equal(run(`JSON.stringify(E.battle.units.filter(unit => unit.side === 'enemy')
  .map(({slot,boss,name,image,attack,defense,hp,speed,traits,skills}) =>
    ({slot,boss,name,image,attack,defense,hp,speed,traits,skills})))`), run('scouting'));
run('E.advance(10, false);');
assert.equal(run('E.battle.elapsed'), 0); // Time Sand never plays combat.
run('E.advance(20);');
assert.equal(run('E.battle.result'), 'win');
assert.equal(run('E.paperProgress[1]'), 1);
assert.equal(run('E.recruitTickets'), 0);
assert.equal(run('E.gearBag.pencil'), undefined);
assert.equal(run('E.start(2)'), false);
run('const midway = JSON.parse(JSON.stringify(Save.getSaveData())); E.reset(); Save.applySaveData(midway);');
assert.equal(run('E.nextQuestion(1)'), 2);
assert.equal(run('JSON.stringify(E.previewEnemies(1, 1))'), run('scouting'));
run('for (let q = 2; q < 10; q++) if (!fight(1, q)) throw Error(q);');
assert.equal(run('E.recruitTickets'), 0);
assert.equal(run('E.start(2)'), false);
assert.equal(run('E.previewEnemies(1, 10).filter(enemy => enemy.boss).length'), 1);
assert.equal(run('fight(1, 10)'), true);
assert.equal(run('E.recruitTickets'), 1);
assert.equal(run('E.gearBag.pencil'), 1);
assert.equal(run('E.claimedBossTickets.join()'), '1');
assert.equal(run('E.draw(() => 0.8).id'), 'r02');
assert.equal(run('E.recruitTickets'), 0);
assert.equal(run('E.gearBag.pencil'), 1);
assert.equal(run('fight(1, 10)'), true);
assert.equal(run('E.recruitTickets'), 0);
run('E.farmElapsed = 0; Resources.thinkingPower = Resources.focusPower = 0; Cards.reset();');
assert.equal(run('E.farm(9.9, 1, () => 0.99)'), 0);
assert.equal(run('E.farm(0.1, 1, () => 0.99)'), 1);
assert.equal(run('Resources.thinkingPower'), 16);
assert.equal(run('Resources.focusPower'), 14);
assert.equal(run('E.lastDrop.cards + E.lastDrop.cores'), 0);

// Clear through the first rebirth with only basic attacks, no card drops,
// and recruitment forced to produce a single repeated N-tier role.
run(`
  function earlyPath(heroRoll) {
    E.reset();
    Cards.reset();
    Resources.loadSnapshot({});
    const waits = [];
    for (let stage = 1; stage <= 5; stage++) {
      const wait = stage === 1 ? 0 : 10;
      E.farm(wait, E.cleared, () => 0.99);
      waits.push(wait);
      if (stage > 1) {
        const ids = Object.keys(E.heroes);
        for (let goal = 2; goal <= stage + 2; goal++) for (const id of ids) {
          if (E.heroes[id].level < goal) E.train(id);
        }
      }
      if (!finishPaper(stage)) return { stage, result: E.battle.result, heroes: E.heroes };
      E.draw(() => heroRoll);
      Object.keys(E.heroes).forEach(id => E.starUp(id));
    }
    return { stage: E.cleared, result: 'win', waited: waits.reduce((a, b) => a + b, 0) };
  }
`);
for (const roll of [0, 0.69, 0.9, 0.99]) {
  const result = run(`earlyPath(${roll})`);
  assert.equal(result.result, 'win', JSON.stringify(result));
  assert.equal(result.stage, 5);
  assert.equal(result.waited, 40);
}
assert.equal(run('E.start(6)'), false);
assert.equal(run('E.heroes.coder.stars'), 2);
assert.equal(run('E.heroes.coder.bond'), 5);
assert.equal(run('Resources.inspiration'), 35);
run(`
  const oldUnit = E.heroUnit('coder', 0);
  E.heroes.coder.stars--;
  const baseUnit = E.heroUnit('coder', 0);
  E.heroes.coder.stars++;
`);
for (const key of ['attack', 'defense', 'hp', 'speed']) close(run(`oldUnit.${key} / baseUnit.${key}`), 1.05);
assert.equal(run('E.starCost("coder")'), 30);
assert.equal(run('E.canSetPriority("coder")'), false);
assert.equal(run('E.learn("root")'), false);
assert.equal(run('E.learnSkill("coder", "no_ac")'), false);
assert.equal(run('E.swapSlots(0, 3)'), true);
assert.equal(run('E.formation[3]'), 'coder');
assert.equal(run('E.rebirth()'), true);
assert.equal(run('E.heroes.coder.level'), 1);
assert.equal(run('E.heroes.coder.stars'), 2);
assert.equal(run('E.formation[3]'), 'coder');
assert.equal(run('E.claimedBossTickets.length'), 0);
assert.equal(run('E.canRebirth()'), false);
assert.equal(run('E.cleared'), 5);
assert.equal(run('E.start(1, 10)'), false);
assert.equal(run('finishPaper(1)'), true);
assert.equal(run('E.recruitTickets'), 1);
assert.equal(run('E.heroes.coder.bond'), 6);
assert.equal(run('fight(1, 10)'), true);
assert.equal(run('E.recruitTickets'), 1);
assert.equal(run('E.heroes.coder.bond'), 6);
assert.equal(run('E.heroes.coder.shards'), 0);
assert.equal(run('E.draw(() => 0.96).id'), 'sr01');
assert.equal(run('E.formation.filter(Boolean).length'), 3);
assert.equal(run('E.talentState("root")'), 'available');
assert.equal(run('Resources.inspiration'), 35);
run('E.farm(50, E.cleared, () => 0);');
assert.equal(run('Resources.inspiration'), 35);
assert.equal(run('E.learnSkill("coder", "no_ac")'), true);
assert.equal(run('E.heroUnit("coder", 3).skills[0].id'), 'no_ac');
assert.equal(run('E.learnSkill("coder", "battle_growth")'), false);
assert.equal(run('E.learnSkill("coder", "timeout_combo")'), false);
assert.equal(run('E.learnSkill("sr01", "velvet_overture")'), true);
assert.equal(run('E.learnSkill("sr01", "finale")'), false);
run('Resources.rebirthDust += 4; E.learn("root"); E.learn("tactics"); E.learn("salvage");');
assert.equal(run('E.setPriority("coder", ["no_ac"])'), true);
assert.equal(run('E.setPriority("coder", ["no_ac", "no_ac"])'), false);
assert.equal(run('E.heroUnit("coder", 3).skills[0].id'), 'no_ac');
assert.equal(run('E.salvageUnlocked'), true);
assert.equal(run('E.heroes.coder.skills.no_ac'), 1);
run('E.farm(10, E.cleared, () => 0);');
assert.equal(run('E.cores'), 1);
run('E.heroes.coder.level = 10;');
assert.equal(run('E.train("coder")'), false);
run('E.cores = 2; Resources.thinkingPower += 100; Resources.focusPower += 100;');
assert.equal(run('E.train("coder")'), true);
assert.equal(run('E.cores'), 0);
run('E.recruitTickets = 12; const saved = JSON.parse(JSON.stringify(Save.getSaveData())); E.reset(); Save.applySaveData(saved);');
assert.equal(run('E.cleared'), 5);
assert.equal(run('E.recruitTickets'), 12);
assert.equal(run('E.claimedBossTickets.join()'), '1');
assert.equal(run('E.heroes.coder.level'), 11);
assert.equal(run('E.heroes.coder.stars'), 2);
assert.equal(run('E.heroes.coder.skills.no_ac'), 1);
assert.equal(run('E.heroes.coder.priority.join()'), 'no_ac');
assert.equal(run('E.formation[3]'), 'coder');
assert.equal(run('E.salvageUnlocked'), true);
assert.equal(run('E.battle'), null);
run('E.loadSnapshot(null, {exam:{completed:Array.from({length:3}, () => Array(20).fill(true))}});');
assert.equal(run('E.cleared'), 3);
assert.equal(run('E.recruitTickets'), 3);
assert.equal(run('E.heroes.coder.shards'), 10);
assert.equal(run('E.claimedBossTickets.join()'), '1,2,3');
assert.equal(run('E.paperProgress[3]'), 10);
assert.equal(run('E.nextQuestion(4)'), 1);
assert.equal(run(`E.recruitmentTiers()
  .map(tier => tier.rarity + ':' + tier.ids.length + ':' + tier.chance).join(',')`), 'N:5:0.7,R:3:0.25,SR:2:0.05');
run(`
  const draws = {};
  E.recruitTickets = 12000;
  for (let i = 0; i < 12000; i++) {
    const id = E.draw(() => (i + 0.5) / 12000).id;
    draws[id] = (draws[id] || 0) + 1;
  }
`);
assert.equal(run('Object.keys(draws).length'), 10);
assert.equal(run('draws.coder'), undefined);
assert.equal(run('draws.n01'), 1680);
assert.equal(run('draws.r01'), 1000);
assert.equal(run('draws.sr01'), 300);
assert.equal(run('E.formation.filter(Boolean).length'), 4);
assert.equal(run('E.deploy("sr02", 0)'), true);
assert.equal(run('E.formation[0]'), 'sr02');
assert.equal(run('E.bench("sr02")'), true);
run('Expedition.loadSnapshot(JSON.parse(JSON.stringify(E.getSnapshot())));');
assert.equal(run('E.formation[0]'), null);
assert.equal(run('E.heroes.sr02.stars'), 0);
run(`
  earlyPath(0);
  E.rebirth();
  E.learn('root');
  finishPaper(2); E.draw(() => 0.3);
  finishPaper(3); E.draw(() => 0.55);
  const later = [];
  for (let stage = 6; stage <= 10; stage++) {
    E.farm(150, E.cleared, () => 0.99);
    const ids = E.formation.filter(Boolean);
    for (let goal = 2; goal <= 10; goal++) for (const id of ids) {
      if (E.heroes[id].level < goal) E.train(id);
    }
    for (const id of ids) {
      if (id === 'coder') {
        E.learnSkill(id, 'no_ac');
      } else {
        for (const skill of ExpeditionData.heroes[id].skills) E.learnSkill(id, skill);
      }
    }
    const win = finishPaper(stage);
    later.push([stage, E.battle.question, E.battle.result]);
    if (!win) break;
  }
`);
assert.equal(run('JSON.stringify(later)'), JSON.stringify([6, 7, 8, 9, 10].map(n => [n, 10, 'win'])),
  run('JSON.stringify(later)'));
run('E.learn("tactics"); E.learn("salvage"); const inspirationBeforeRebirth = Resources.inspiration; const skillBeforeRebirth = E.heroes.coder.skills.no_ac;');
assert.equal(run('E.rebirth()'), true);
assert.equal(run('E.talents.root'), true);
assert.equal(run('E.heroes.coder.skills.no_ac'), run('skillBeforeRebirth'));
assert.equal(run('E.learnSkill("coder", "battle_growth")'), true);
assert.equal(run('E.learnSkill("coder", "timeout_combo")'), false);
assert.equal(run('E.learnSkill("coder", "king_returns")'), false);
assert.equal(run('E.claimedBossTickets.length'), 0);
assert.equal(run('E.cleared'), 10);
assert.equal(run('Resources.inspiration'), run('inspirationBeforeRebirth - 10'));
run(`
  E.paperProgress[10] = 9;
  const lastPreview = E.previewEnemies(10, 10).find(unit => unit.boss);
  E.start(10, 10, () => 0.5);
  const lastFoe = E.battle.units.find(unit => unit.boss);
`);
assert.deepEqual(run('JSON.stringify(lastPreview.traits)'), run('JSON.stringify(lastFoe.traits)'));
assert.equal(run('JSON.stringify(lastPreview.skills)'), run('JSON.stringify(lastFoe.skills)'));
assert.equal(run('lastFoe.skills[0].id'), 'pressure');
assert.equal(run('lastPreview.hp'), run('lastFoe.maxHp'));
run('E.stop();');

// NiuCoder's action rules: three unique targets, a free self-buff, and sequential hits.
run(`
  const kit = key => ({ id: key, ...ExpeditionData.skills[key] });
  const teamOf = (skills) => [{ ...unit(0, 40), attack: 100, normalPower: 1.2, skills, maxMp: 100 }];
  const targets = [0, 1, 2, 3].map(slot => ({ ...unit(slot, 20), defense: 0, hp: 1000 }));
  const triple = C.create(teamOf([kit('no_ac')]), targets, () => 0);
  triple.units[0].mp = 10;
  triple.units.slice(1).forEach(u => { u.gauge = 35; });
  C.act(triple, triple.units[0]);
`);
assert.equal(run('triple.units[0].mp'), 0);
assert.equal(run('triple.events[0].strikes.map(s => s.id).join()'), 'enemy0,enemy1,enemy2');
assert.equal(run('triple.units.slice(1).map(u => u.gauge).join()'), '15,15,15,35');
assert.equal(run('triple.units[1].hp'), 890);
run(`
  const buff = C.create(teamOf([kit('battle_growth')]), [targets[0]], () => 0);
  const caster = buff.units[0];
  caster.gauge = 100; caster.mp = 37;
  C.act(buff, caster);
`);
close(run('C.scale(caster, "attack")'), 1.1);
close(run('C.scale(caster, "speed")'), 1.1);
assert.equal(run('caster.gauge'), 100);
assert.equal(run('caster.mp'), 37);
assert.equal(run('caster.turn'), 0);
run('for (let i = 0; i < 4; i++) C.act(buff, caster);');
assert.equal(run('buff.events.map(e => e.label).join()'), '越战越强,普攻,普攻,普攻,越战越强');
close(run('C.scale(caster, "attack")'), 1.2);
run(`
  const ten = C.create(teamOf([kit('timeout_combo')]), [targets[0]], () => 0);
  ten.units[0].mp = 20; ten.units[1].gauge = 6;
  C.act(ten, ten.units[0]);
  const anchored = C.create(teamOf([kit('timeout_combo')]), [{...targets[0], traits:['anchored']}], () => 0);
  anchored.units[0].mp = 20; anchored.units[1].gauge = 4;
  C.act(anchored, anchored.units[0]);
`);
assert.equal(run('ten.units[0].mp'), 0);
assert.equal(run('ten.events[0].strikes.map(s => s.damage).join()'), '10,20,10,10,10,10,10,10,10,10');
assert.equal(run('ten.units[1].gauge'), 0);
close(run('ten.pause'), run('C.ACTION_SECONDS + 9 * C.STRIKE_SECONDS'));
assert.equal(run('anchored.events[0].strikes.filter(s => s.gaugeBreak).length'), 0);
assert.equal(run('anchored.units[1].gauge'), 4);
run(`
  const king = C.create(teamOf([kit('king_returns'), kit('no_ac')]),
    [targets[0], { ...targets[1], defense: 100 }], () => 0);
  king.units[0].focusSlot = 1;
  king.units[0].mp = 10;
  C.act(king, king.units[0]);
  king.units[0].mp = 50;
  C.act(king, king.units[0]);
`);
assert.equal(run('king.events[0].label'), '普攻');
assert.equal(run('king.events[0].strikes[0].damage'), 120);
assert.equal(run('king.events[1].strikes[0].id'), 'enemy1');
assert.equal(run('king.events[1].strikes[0].damage'), 100); // Debuff applies after the hit.
close(run('C.scale(king.units[2], "defense")'), 0.8);
assert.equal(run('king.units[0].mp'), 0);

// Equipment ownership, fixed first clears, save migration and pause/resume.
run(`
  E.reset(); Resources.loadSnapshot({}); Cards.reset();
  finishPaper(1);
`);
assert.equal(run('E.gearBag.pencil'), 1);
assert.equal(run('E.equip("coder", "armor", "pencil")'), false);
assert.equal(run('E.equip("coder", "weapon", "pencil")'), true);
assert.equal(run('E.heroUnit("coder", 0).attack'), 18);
run('E.draw(() => 0);');
assert.equal(run('E.equip("n01", "weapon", "pencil")'), false);
assert.equal(run('E.equip("coder", "weapon", "")'), true);
assert.equal(run('E.equip("n01", "weapon", "pencil")'), true);
run('E.farmElapsed = 8; E.start(2, 1, () => 0.99);');
assert.equal(run('E.advance(5, false)'), 0);
assert.equal(run('E.advance(0.25)'), 0);
close(run('E.farmElapsed'), 8);
run('E.stop(); E.advance(2);');
close(run('E.farmElapsed'), 0);
assert.equal(run('Resources.inspiration'), 5);
assert.equal(run('Object.keys(E.lastDrop.equipment).length'), 0);
assert.equal(run('ExpeditionGear.roll(10, () => 0.103)'), 'prism');
assert.equal(run('ExpeditionGear.roll(2, () => 0.103)'), null);
run('E.farm(10, 1, () => 0);');
assert.equal(run('E.lastDrop.equipment.pencil'), 1);
assert.equal(run('E.lastDrop.thinking'), 12);
assert.equal(run('E.lastDrop.focus'), 10);
run('E.rebirthCount = 1; E.talents.root = true; Resources.inspiration = 100;');
assert.equal(run('E.learnSkill("coder", "normal")'), true);
close(run('E.heroUnit("coder", 0).normalPower'), 1.1);
run(`
  ['battle_growth','timeout_combo','king_returns'].forEach(key => { E.heroes.coder.skills[key] = 3; });
  const kitAt3 = (key) => E.heroUnit('coder', 0).skills.find(skill => skill.id === key);
`);
close(run('kitAt3("battle_growth").effects[0].amount'), 0.12);
close(run('kitAt3("battle_growth").effects[1].amount'), 0.12);
close(run('kitAt3("timeout_combo").power'), 0.12);
close(run('kitAt3("king_returns").power'), 2.4);
run('const geared = JSON.parse(JSON.stringify(Save.getSaveData())); Save.applySaveData(geared);');
assert.equal(run('E.heroes.n01.equipment.weapon'), 'pencil');
assert.equal(run('E.gearBag.pencil'), 1);
assert.equal(run('E.heroes.coder.normalLevel'), 2);
run('delete geared.expedition.gearBag; delete geared.expedition.heroes.n01.equipment; Save.applySaveData(geared);');
assert.equal(run('E.gearBag.pencil'), 1);

// Shop sales cannot reach equipped copies. A second identical accessory requires
// another copy, and a limited offer does not refill on sale, reload, or rebirth.
run('E.reset(); Resources.loadSnapshot({ timeSand: 120 }); E.addGear("charm");');
assert.equal(run('E.isShopOpen()'), false);
assert.equal(run('E.buyGear("charm")'), false);
assert.equal(run('E.sellGear("charm")'), false);
assert.equal(run('E.equip("coder", "accessory", "charm")'), true);
assert.equal(run('E.equip("coder", "accessory2", "charm")'), false);
run('E.cleared = 2;');
assert.equal(run('E.isShopOpen()'), true);
assert.equal(run('E.sellGear("charm")'), false);
assert.equal(run('E.buyGear("prism")'), false);
assert.equal(run('E.buyGear("charm")'), true);
assert.equal(run('Resources.timeSand'), 30);
assert.equal(run('E.buyGear("charm")'), false);
assert.equal(run('E.equip("coder", "accessory2", "charm")'), true);
close(run('E.heroUnit("coder", 0).speed'), 39);
assert.equal(run('E.equip("coder", "accessory2", "")'), true);
assert.equal(run('E.sellGear("charm")'), true);
assert.equal(run('Resources.timeSand'), 60);
assert.equal(run('E.sellGear("charm")'), false);
run('ExpeditionGear.catalog.plate = { price: 500, minStage: 5, limit: 1 }; Resources.timeSand = 1000;');
assert.equal(run('E.buyGear("plate")'), false);
run('E.cleared = 5;');
assert.equal(run('E.buyGear("plate")'), true);
assert.equal(run('E.shopOffer("plate").remaining'), 0);
assert.equal(run('E.buyGear("plate")'), false);
assert.equal(run('E.sellGear("plate")'), true);
assert.equal(run('Resources.timeSand'), 760);
assert.equal(run('E.buyGear("plate")'), false);
run('E.addGear("charm"); E.equip("coder", "accessory2", "charm"); const traded = JSON.parse(JSON.stringify(Save.getSaveData())); Save.applySaveData(traded);');
assert.equal(run('E.heroes.coder.equipment.accessory'), 'charm');
assert.equal(run('E.heroes.coder.equipment.accessory2'), 'charm');
assert.equal(run('E.shopOffer("plate").remaining'), 0);
assert.equal(run('E.rebirth()'), true);
assert.equal(run('E.shopOffer("plate").remaining'), 0);
assert.equal(run('E.heroes.coder.equipment.accessory2'), 'charm');

vm.runInContext(fs.readFileSync(path.join(root, 'js', 'ui', 'expedition_ui.js'), 'utf8'), context);
run(`
  const routeUi = ExpeditionUi;
  const settleRoute = (stage, question, result) => {
    Object.assign(routeUi, { stage, question });
    E.battle = { stage, question, result, pause: 0.42 };
    routeUi.observeBattle(0);
    routeUi.observeBattle(449);
    if (routeUi.stage !== stage || routeUi.question !== question) throw Error('Skipped result display');
    routeUi.observeBattle(500);
    routeUi.observeBattle(1000);
    return [routeUi.stage, routeUi.question, E.battle.result].join();
  };
  E.reset();
  routeUi.reset();
  E.paperProgress[1] = 2;
`);
assert.equal(run('settleRoute(1, 2, "win")'), '1,3,win');
assert.equal(run('settleRoute(1, 3, "loss")'), '1,2,loss');
assert.equal(run('settleRoute(1, 1, "loss")'), '1,1,loss');
assert.equal(run('settleRoute(1, 2, "retreat")'), '1,2,retreat');
run('E.cleared = 1; E.paperProgress[1] = 10;');
assert.equal(run('settleRoute(1, 10, "win")'), '2,1,win');
run('E.cleared = 5; E.paperProgress[5] = 10;');
assert.equal(run('settleRoute(5, 10, "win")'), '5,10,win');
run('E.rebirthCount = 1;');
assert.equal(run('settleRoute(5, 10, "win")'), '6,1,win');
run('E.cleared = 10; E.paperProgress[10] = 10;');
assert.equal(run('settleRoute(10, 10, "win")'), '11,1,win');
run('E.cleared = 50; E.paperProgress[50] = 10;');
assert.equal(run('settleRoute(50, 10, "win")'), '51,1,win');
assert.equal(run('E.canSelectPaper(51)'), true);
assert.equal(run('E.canSelectPaper(52)'), false);
assert.equal(run('ExpeditionData.extension.developmentCapPaper'), 10);
assert.equal(run('ExpeditionData.paper(11).boss[0]'), 186);
assert.ok(run('ExpeditionData.paper(51).boss[2] > ExpeditionData.paper(50).boss[2]'));
assert.ok(run('ExpeditionData.paper(1000).xp[0] > ExpeditionData.paper(51).xp[0]'));
assert.equal(run('ExpeditionGear.clearReward(11)'), 'prism');
assert.equal(run('ExpeditionGear.clearReward(50)'), 'crest');
run(`
  E.cleared = 9; E.paperProgress[10] = 9;
  E.claimedBossTickets = [];
  const beforeMilestone = E.recruitTickets;
  E.finishVictory({ stage: 10, question: 10, units: [] });
`);
assert.equal(run('E.cleared'), 10);
assert.equal(run('E.recruitTickets'), run('beforeMilestone + 1'));
assert.equal(run('E.canSelectPaper(11)'), true);

run('E.reset(); routeUi.reset(); E.heroes.n01 = E.newHero(); E.heroes.n02 = E.newHero();');
assert.equal(run('E.editFormationSlot(0, "")'), false);
assert.equal(run('E.editFormationSlot(2, "n01")'), true);
assert.equal(run('E.editFormationSlot(1, "n01")'), false);
run('routeUi.selectFormationHero(2); routeUi.selectFormationHero(1);');
assert.equal(run('routeUi.hero'), 'n01');
assert.equal(run('E.formation.join()'), 'coder,,n01,');
assert.equal(run('E.swapSlots(0, 2)'), true);
assert.equal(run('E.formation.join()'), 'n01,,coder,');
assert.equal(run('E.editFormationSlot(2, "n02")'), true);
assert.equal(run('E.editFormationSlot(0, "")'), true);
assert.equal(run('E.formation.join()'), ',,n02,');
assert.equal(run('E.editFormationSlot(2, "")'), false);
run('E.start(1, 1);');
assert.equal(run('E.editFormationSlot(0, "coder")'), false);
assert.equal(run('E.swapSlots(0, 2)'), false);

run('E.reset(); Resources.loadSnapshot({timeSand: 59}); E.cleared = 2;');
assert.equal(run('E.coreOffer()'), null);
run('E.heroes.coder.level = 10;');
assert.equal(run('E.coreOffer().price'), 60);
assert.equal(run('E.buyCore()'), false);
assert.equal(run('E.corePurchases'), 0);
assert.equal(run('E.cores'), 0);
run('Resources.timeSand = 2000;');
for (const price of [60, 90, 120, 150, 180, 210, 240, 270]) {
  assert.equal(run('E.coreOffer().price'), price);
  assert.equal(run('E.buyCore()'), true);
}
assert.equal(run('E.cores'), 8);
assert.equal(run('Resources.timeSand'), 680);
assert.equal(run('E.coreOffer().price'), 300);
run('const boughtCores = JSON.parse(JSON.stringify(Save.getSaveData())); E.reset(); Save.applySaveData(boughtCores);');
assert.equal(run('E.coreOffer().price'), 300);
assert.equal(run('E.buyCore()'), true);
assert.equal(run('E.salvageUnlocked'), false);
run('Resources.thinkingPower = Resources.focusPower = 1000;');
assert.equal(run('E.train("coder")'), true);
assert.equal(run('E.cores'), 7);
assert.equal(run('E.coreOffer().price'), 330);
run('E.cleared = 5;');
assert.equal(run('E.rebirth()'), true);
assert.equal(run('E.cores'), 0);
assert.equal(run('E.coreOffer().price'), 60);
assert.equal(run('E.corePurchases'), 0);

run('E.reset(); Challenge.reset(); Resources.loadSnapshot({}); Cards.reset();');
assert.equal(run('finishPaper(1)'), true);
assert.equal(run('Challenge.active'), null);
run('E.train("coder"); E.draw(() => 0); E.train("n01");');
assert.equal(run('finishPaper(2)'), true);
assert.equal(run('Challenge.active'), 1);
assert.equal(run('Challenge.selected'), 1);
run('Challenge.toggleIdle(); Challenge.tick(60);');
assert.equal(run('Challenge.active'), null);
run('const pausedIdle = JSON.parse(JSON.stringify(Save.getSaveData())); E.reset(); Save.applySaveData(pausedIdle); Challenge.tick(10);');
assert.equal(run('Challenge.active'), null);
run('Resources.mathStage = 2; Challenge.select(2); Challenge.toggleIdle(); Challenge.tick(12);');
run('const runningIdle = JSON.parse(JSON.stringify(Save.getSaveData())); E.reset(); Save.applySaveData(runningIdle);');
assert.equal(run('Challenge.active'), 2);
assert.equal(run('Challenge.selected'), 2);
assert.equal(run('Challenge.cycles[2].elapsed'), 12);

run(`
  const leechBattle = C.create(
    [{ ...unit(0, 40), attack: 100, perks: { lifeSteal: 10 } }],
    [{ ...unit(0, 20), defense: 100, hp: 1000 }], () => 0);
  const [leechActor, leechTarget] = leechBattle.units;
  leechActor.hp = 40;
  leechTarget.shieldHp = 80;
  const shieldHit = C.strike(leechBattle, leechActor, leechTarget, { id: 'normal', power: 1 });
  const halfShieldHit = C.strike(leechBattle, leechActor, leechTarget, { id: 'normal', power: 1 });
  leechTarget.hp = 5;
  const overkillHit = C.strike(leechBattle, leechActor, leechTarget, { id: 'normal', power: 1 });
`);
assert.equal(run('shieldHit.healed'), 0);
assert.equal(run('halfShieldHit.healed'), 2);
assert.equal(run('overkillHit.healed'), 0.5);
assert.equal(run('leechActor.hp'), 42.5);
run(`
  leechTarget.hp = 100;
  leechActor.hp = 99;
  const cappedHit = C.strike(leechBattle, leechActor, leechTarget, { id: 'normal', power: 1 });
  const groupCaster = [{ ...unit(0, 40), attack: 100, maxMp: 20,
    perks: { lifeSteal: 5, groupDamage: 9, openingAct: 12, openingMp: 100 },
    skills: [{ id: 'row', name: 'row', power: 1, pattern: 'row' }] }];
  const groupFight = C.create(groupCaster, targets.slice(0, 3), () => 0);
  groupFight.units[0].hp = 80;
  C.act(groupFight, groupFight.units[0]);
  const singleFight = C.create(groupCaster, [targets[0], targets[2]], () => 0);
  C.act(singleFight, singleFight.units[0]);
`);
assert.equal(run('cappedHit.healed'), 1);
assert.equal(run('leechActor.hp'), 100);
assert.equal(run('groupFight.units[0].mp'), 20);
assert.equal(run('groupFight.events[0].strikes.map(x => x.damage).join()'), '109,109');
close(run('groupFight.units[0].hp'), 90.9);
assert.equal(run('singleFight.events[0].strikes[0].damage'), 100);
run(`
  const initiative = C.create([groupCaster[0], { ...groupCaster[0], slot: 1, maxMp: 0 }], [targets[0]], () => 0);
  const multiLeech = C.create([{ ...teamOf([kit('timeout_combo')])[0], perks: { groupDamage: 99, lifeSteal: 5 } }], [targets[0]], () => 0);
  multiLeech.units[0].hp = 80;
  multiLeech.units[0].mp = 20;
  C.act(multiLeech, multiLeech.units[0]);
`);
assert.equal(run('initiative.units[0].gauge'), 12);
assert.equal(run('initiative.units[1].mp'), 0);
assert.equal(run('multiLeech.events[0].strikes.length'), 10);
assert.equal(run('multiLeech.events[0].strikes[0].damage'), 10);
assert.equal(run('multiLeech.units[0].hp'), 85);
run('Cards.reset(); Cards.addCard("circuit", 3); Cards.mergeAll("circuit");');
close(run('Cards.getBonuses().lifeSteal'), 0.8);
run('Cards.equip("circuit");');
close(run('Cards.getBonuses().lifeSteal'), 8);
run(`
  E.reset();
  E.talents = { guard: true, tempo: true };
  E.heroes.coder.stars = 2;
  E.lastRebirth = { multiplier: 3 };
  E.addGear('plate'); E.equip('coder', 'armor', 'plate');
  E.addGear('charm'); E.equip('coder', 'accessory', 'charm');
  const formulaUnit = E.heroUnit('coder', 0, { defenseFlat: 5, battleSpeed: 3 });
`);
close(run('formulaUnit.defense'), (13 + 10 + 10 + 5) * 1.05 ** 2);
close(run('formulaUnit.speed'), (36 + 1.5 + 4) * 1.03 * 1.05 ** 2);
assert.equal(run('formulaUnit.breakdown.defense.flat'), 5);
assert.equal(run('formulaUnit.breakdown.speed.percent'), 1.03);
assert.equal(run('formulaUnit.breakdown.defense.rebirth'), undefined);
assert.equal(run('formulaUnit.breakdown.speed.rebirth'), undefined);
run('E.reset(); Resources.loadSnapshot({});');
for (const [level, cores] of [[9, 0], [10, 2], [11, 0], [15, 0], [20, 4], [25, 0], [49, 0], [50, 8], [51, 0], [99, 0], [100, 16], [101, 0], [119, 0]]) {
  run(`E.heroes.coder.level = ${level};`);
  assert.equal(run('E.levelCost("coder").cores'), cores);
  assert.equal(run('E.levelCost("coder").thinking'), Math.ceil(10 * 1.21 ** (level - 1)));
  assert.equal(run('E.levelCost("coder").focus'), Math.ceil(8 * 1.21 ** (level - 1)));
}
run('E.heroes.coder.level = 100; Resources.thinkingPower = Resources.focusPower = 1e12; E.cores = 15;');
assert.equal(run('E.train("coder")'), false);
run('E.cores++;');
assert.equal(run('E.train("coder")'), true);
assert.equal(run('E.heroes.coder.level'), 101);
assert.equal(run('E.train("coder")'), true);
assert.equal(run('E.cores'), 0);
run(`
  E.cleared = 5; E.rebirthCount = 1; Resources.inspiration = 12;
  const oldInspiration = JSON.parse(JSON.stringify(Save.getSaveData()));
  oldInspiration.version = 18;
  oldInspiration.expedition.heroes.coder.skills.timeout_combo = 2;
  Save.applySaveData(oldInspiration);
`);
assert.equal(run('Resources.inspiration'), 47);
assert.equal(run('E.heroUnit("coder", 0).skills[0].power'), 0.11);
assert.equal(run('E.learnSkill("coder", "timeout_combo")'), false);
run('Save.applySaveData(JSON.parse(JSON.stringify(Save.getSaveData())));');
assert.equal(run('Resources.inspiration'), 47);
assert.equal(run('E.heroes.coder.level'), 102);
run('E.reset(); Cards.reset(); E.rebirthCount = 1; E.talents.tactics = true;');
run('E.heroes.coder.bond = 1; const beforeFamiliarity = E.heroUnit("coder", 0);');
assert.equal(run('E.familiarity("coder").level'), 0);
assert.equal(run('E.familiarity("coder").xp'), 1);
assert.equal(run('E.familiarity("coder").next'), 2);
run('E.heroes.coder.bond++; const afterFamiliarity = E.heroUnit("coder", 0);');
assert.equal(run('E.familiarity("coder").level'), 1);
assert.equal(run('E.familiarity("coder").xp'), 0);
assert.equal(run('E.familiarity("coder").next'), 3);
for (const stat of ['attack', 'defense', 'hp', 'speed']) {
  close(run(`afterFamiliarity.${stat} / beforeFamiliarity.${stat}`), 1.01);
}
assert.equal(run('E.canSetPriority("coder")'), false);
run('E.heroes.coder.bond = 5;');
assert.equal(run('E.canSetPriority("coder")'), true);
run('E.heroes.coder.level = 120; E.heroes.coder.stars = 10; E.heroes.coder.shards = 10000; E.heroes.coder.skills.no_ac = 5;');
run('Resources.thinkingPower = Resources.focusPower = 1e15; Resources.inspiration = 1000;');
assert.equal(run('E.train("coder")'), true);
assert.equal(run('E.starUp("coder")'), true);
assert.equal(run('E.learnSkill("coder", "no_ac")'), true);
run('E.cleared = 54; E.paperProgress[55] = 9; E.finishVictory({stage:55, question:10, units:[{side:"ally", heroId:"coder"}]});');
run('Save.applySaveData(JSON.parse(JSON.stringify(Save.getSaveData())));');
assert.equal(run('E.canSelectPaper(56)'), true);
assert.equal(run('E.heroes.coder.level'), 121);
assert.equal(run('E.heroes.coder.stars'), 11);
assert.equal(run('E.heroes.coder.skills.no_ac'), 6);
assert.equal(run('E.familiarity("coder").level'), 2);
assert.equal(run('E.familiarity("coder").xp'), 1);
const scale = amount => run(`C.scale({effects:[{stat:'attack', amount:${amount}}]}, 'attack')`);
close(scale(1), 2);
assert.ok(scale(3) > scale(2) && scale(2) > scale(1));
close(scale(-0.5), 0.5);
assert.ok(scale(-2) > 0 && scale(-2) < scale(-1) && scale(-1) < scale(-0.5));
run(`
  E.reset(); E.cleared = 19; E.rebirthCount = 2;
  E.lastRebirth = { multiplier: 25 }; E.heroes.coder.stars = 3; E.heroes.coder.bond = 15;
  E.heroes.coder.skills.no_ac = 2; E.talents = { root:true, tactics:true, salvage:true };
  Resources.rebirthDust = 9; E.salvageUnlocked = true;
`);
assert.equal(run('E.isTranscendenceOpen()'), false);
assert.equal(run('E.transcend()'), false);
run('E.cleared = 20;');
assert.equal(run('E.start(21, 1)'), true);
assert.equal(run('E.transcend()'), false);
run('E.stop();');
assert.equal(run('E.transcend()'), true);
assert.equal(run('E.transcend()'), false);
assert.equal(run('E.transcendPreview().paper'), 27);
assert.equal(run('E.transcendPoints'), 2);
assert.equal(run('Resources.rebirthDust'), 0);
assert.equal(run('Object.keys(E.talents).length'), 3);
assert.equal(run('E.salvageUnlocked'), true);
assert.equal(run('E.heroes.coder.bond'), 0);
assert.equal(run('E.heroes.coder.stars'), 3);
assert.equal(run('E.heroes.coder.skills.no_ac'), 2);
assert.equal(run('E.lastRebirth.multiplier'), 25);
assert.equal(run('E.learnTranscendNode("archive")'), true);
assert.equal(run('E.learnTranscendNode("archive")'), false);
assert.equal(run('E.learnTranscendNode("forge")'), false);
assert.equal(run('E.recruitmentTiers().map(t => t.rarity).join()'), 'N,R,SR,SSR');
run('E.recruitTickets = 2;');
assert.equal(run('E.draw(() => 0.999).id'), 'ssr01');
run('E.cleared = 27;');
assert.equal(run('E.transcend()'), true);
assert.equal(run('E.learnTranscendNode("insight")'), true);
assert.equal(run('E.transcendNodeCost("insight")'), 4);
close(run('E.recruitmentTiers().reduce((p, t) => p + t.chance, 0)'), 1);
assert.ok(run('E.recruitmentTiers()[0].chance') < 0.7);
assert.notEqual(run('ExpeditionGear.roll(35, () => 0, {})'), 'originSeal');
assert.equal(run('ExpeditionGear.roll(35, () => 0, {forge:1})'), 'crossover');
assert.equal(run('ExpeditionGear.roll(35, () => 0, {horizon:1})'), 'originSeal');
run('E.cleared = 34;');
assert.equal(run('E.transcendPreview().paper'), 35);
assert.equal(run('E.transcend()'), false);
assert.equal(run('E.learnTranscendNode("origin")'), false);
run('E.cleared = 35;');
assert.equal(run('E.transcend()'), true);
assert.equal(run('E.learnTranscendNode("origin")'), true);
assert.equal(run('E.draw(() => 0.9999).id'), 'ur01');
assert.equal(run('E.transcendPreview().paper'), 46);
run('E.cleared = 50;');
assert.equal(run('E.transcend()'), true);
run('Save.applySaveData(JSON.parse(JSON.stringify(Save.getSaveData())));');
assert.equal(run('E.transcendCount'), 4);
assert.equal(run('E.transcendPoints'), 5);
assert.equal(run('E.transcendNodes.origin'), 1);
assert.equal(run('E.transcendNodes.insight'), 1);
assert.ok(run('Object.hasOwn(E.heroes, "ssr01") && Object.hasOwn(E.heroes, "ur01")'));
run('const beforeResonance = E.heroUnit("coder", 0);');
assert.equal(run('E.learnTranscendNode("resonance")'), true);
close(run('E.heroUnit("coder", 0).attack / beforeResonance.attack'), 1.35);
close(run('E.heroUnit("coder", 0).hp / beforeResonance.hp'), 1.35);
close(run('E.heroUnit("coder", 0).speed / beforeResonance.speed'), 1);
run(`
  E.paperProgress[51] = 9; const beforeCores = E.cores;
  E.finishVictory({stage:51, question:10, units:[]});
  E.finishVictory({stage:51, question:10, units:[]});
`);
assert.equal(run('E.cores - beforeCores'), 17);

// Distinct kits: targeting, half actions, team protection, movement, and combos.
run(`
  const kitUnit = (slot, keys = [], extra = {}) => ({ ...unit(slot, 40), hp: 1000, attack: 100, defense: 0,
    maxMp: 100, mpGain: 12, skills: keys.map(key => E.heroSkill(key, 1)), ...extra });
  const doAct = (battle, actor, mp) => {
    actor.gauge = 100;
    if (mp != null) actor.mp = mp;
    C.act(battle, actor);
    return battle.events.at(-1);
  };
  const stitchBattle = C.create([kitUnit(0, ['close_stitch']), kitUnit(1)], [kitUnit(0)], () => 0);
  const [nurse, patient] = stitchBattle.units;
  patient.hp = 900;
  const stitch = doAct(stitchBattle, nurse, 12);
  nurse.cooldowns = {};
  const noWound = doAct(stitchBattle, nurse, 12);
  const halfBattle = C.create([kitUnit(0, ['skim'])], [kitUnit(0)], () => 0);
  const halfActor = halfBattle.units[0];
  const halfStrike = doAct(halfBattle, halfActor, 8);
`);
assert.equal(run('patient.hp'), 1000);
assert.equal(run('stitch.strikes[0].restored'), 100);
assert.equal(run('noWound.label'), '普攻');
assert.equal(run('halfActor.gauge'), 50);
assert.equal(run('halfActor.mp'), 6);
assert.equal(run('halfStrike.strikes[0].damage'), 72);
run(`
  const defenseTeam = C.create([kitUnit(0), kitUnit(1, ['cover_me']), kitUnit(2, ['tide_ward'])],
    [kitUnit(0), kitUnit(1, ['zero_return'])], () => 0);
  const [bait, rivet, librarian, striker, sweeper] = defenseTeam.units;
  doAct(defenseTeam, rivet, 12);
  doAct(defenseTeam, librarian, 46);
  const sweep = doAct(defenseTeam, sweeper, 20);
  const firstRedirect = doAct(defenseTeam, striker, 0);
  const secondRedirect = doAct(defenseTeam, striker, 0);
  const noRedirect = doAct(defenseTeam, striker, 0);
  const wardCombo = C.create([kitUnit(0, ['tide_ward'])], [kitUnit(0, ['timeout_combo'])], () => 0);
  doAct(wardCombo, wardCombo.units[0], 46);
  const tenAgainstWard = doAct(wardCombo, wardCombo.units[1], 20);
`);
assert.equal(run('sweep.strikes.length'), 3);
assert.equal(run('sweep.strikes[0].damage'), 18);
assert.equal(run('firstRedirect.strikes[0].id'), 'ally1');
assert.equal(run('secondRedirect.strikes[0].id'), 'ally1');
assert.equal(run('noRedirect.strikes[0].id'), 'ally0');
assert.equal(run('tenAgainstWard.strikes.slice(0, 2).map(strike => strike.damage).join()'), '2,10');
run(`
  const positions = C.create([kitUnit(0, ['crosswind']), kitUnit(1, ['king_returns'])], [kitUnit(0), kitUnit(2)], () => 0);
  const [kite, designated, moved, fixed] = positions.units;
  designated.focusId = moved.id;
  const drag = doAct(positions, kite, 16);
  const markedHit = doAct(positions, designated, 50);
  const mirror = C.create([kitUnit(0, ['mirror_trade']), kitUnit(1, [], { hp: 500 })], [kitUnit(0)], () => 0);
  mirror.units[0].hp = 300;
  mirror.units[1].hp = 400;
  doAct(mirror, mirror.units[0], 32);
  const gala = C.create([kitUnit(0, ['velvet_overture', 'finale', 'stay_seated'])], [kitUnit(0), kitUnit(1)], () => 0);
  const rehearsal = doAct(gala, gala.units[0], 52);
  const overtureAction = doAct(gala, gala.units[0], 56);
  const finaleAction = doAct(gala, gala.units[0]);
`);
assert.equal(run('positions.layoutRevision'), 1);
assert.equal(run('moved.slot'), 1);
assert.equal(run('fixed.slot'), 2);
assert.equal(run('drag.strikes[0].id'), run('moved.id'));
assert.equal(run('markedHit.strikes[0].id'), run('moved.id'));
assert.equal(run('mirror.units[0].hp'), 800);
assert.equal(run('mirror.units[1].hp'), 150);
assert.equal(run('rehearsal.label'), '普攻');
assert.equal(run('overtureAction.label'), '红绒序曲');
assert.equal(run('finaleAction.strikes.map(s => s.damage).join()'), '800,800');
assert.equal(run('gala.units[0].hp'), 800);
run(`
  const oldRaven = JSON.parse(JSON.stringify(E.getSnapshot()));
  oldRaven.talents = {root:true, tactics:true};
  oldRaven.heroes.r01 = { ...E.newHero(), bond: 5, skills: {slash: 1, line: 3}, priority: ['line', 'slash'] };
  E.loadSnapshot(oldRaven);
`);
assert.equal(run('E.heroes.r01.skills.dark_feather'), 1);
assert.equal(run('E.heroes.r01.skills.skim'), 3);
assert.equal(run('E.skillPriority("r01").join()'), 'skim');
close(run('E.heroUnit("r01", 0).breakdown.speed.passive'), 1.2);
assert.equal(run('E.setPriority("r01", ["dark_feather"])'), false);
assert.equal(run('E.setPriority("r01", [])'), true);
assert.equal(run('E.heroUnit("r01", 0).skills.length'), 0);
run(`
  LanguageCampaign.loadSnapshot(null);
  ProgrammingCampaign.loadSnapshot(null);
  LanguageCampaign.complete(1, 60);
  ProgrammingCampaign.complete(1, 60);
  const studyPerks = E.heroUnit('coder', 0).study;
  const studiedBattle = C.create([kitUnit(0, [], { study: studyPerks })],
    [kitUnit(0, [], { defense: 200, boss: true }), kitUnit(1, [], { defense: 200 })], () => 0);
  const [studied, armoredBoss, armoredMob] = studiedBattle.units;
  const normalStrike = { id: 'normal', power: 1 };
  const pierceBoss = C.strike(studiedBattle, studied, armoredBoss, normalStrike);
  const noPierceNormal = C.strike(studiedBattle, studied, armoredMob, normalStrike);
  const readDamage = C.strike(studiedBattle, armoredBoss, studied, normalStrike);
`);
close(run('studyPerks.incoming'), 0.95);
close(run('studyPerks.bossDefense'), 0.86);
assert.equal(run('pierceBoss.damage'), 37);
assert.equal(run('noPierceNormal.damage'), 33);
assert.equal(run('readDamage.damage'), 95);

// An actual three-transcend route covers early power plus either UR branch.
run(`
  const threeTranscends = id => {
    E.reset();
    E.rebirthCount = 2;
    E.cleared = 20; E.transcend(); E.learnTranscendNode('resonance');
    E.cleared = 27; E.transcend(); E.learnTranscendNode(id);
    E.cleared = 35; E.transcend();
  };
  threeTranscends('archive');
`);
assert.equal(run('E.transcendPoints'), 5);
assert.equal(run('E.contractOffer("ur01")'), null);
assert.equal(run('E.recruitContract("constructor")'), null);
assert.equal(run('E.contractOffer("ssr01")'), 8);
run('E.recruitTickets = 7;');
assert.equal(run('E.recruitContract("ssr01")'), null);
assert.equal(run('E.recruitTickets'), 7);
run('E.recruitTickets = 24; E.start(36, 1);');
assert.equal(run('E.recruitContract("ssr01")'), null);
assert.equal(run('E.recruitTickets'), 24);
run('E.stop();');
assert.equal(run('E.recruitContract("ssr01").id'), 'ssr01');
assert.equal(run('E.formation[1]'), 'ssr01');
assert.equal(run('E.learnTranscendNode("origin")'), true);
assert.equal(run('E.recruitContract("ur01").id'), 'ur01');
assert.equal(run('E.formation[2]'), 'ur01');
assert.equal(run('E.recruitTickets'), 0);
assert.equal(run('E.draws'), 0);
assert.equal(run('E.contractOffer("ssr01")'), null);
run('Save.applySaveData(JSON.parse(JSON.stringify(Save.getSaveData())));');
assert.equal(run('E.contractOffer("ur01")'), null);
assert.equal(run('E.shopOffer("originSeal")'), null);

run('threeTranscends("forge"); Resources.timeSand = 30000;');
assert.equal(run('E.learnTranscendNode("horizon")'), true);
assert.equal(run('E.shopOffer("originSeal").price'), 24000);
assert.equal(run('E.buyGear("originSeal")'), true);
assert.equal(run('E.buyGear("crossover")'), true);
assert.equal(run('Resources.timeSand'), 0);
assert.equal(run('E.equip("coder", "accessory", "originSeal")'), true);
assert.equal(run('E.buyGear("originSeal")'), false);
assert.equal(run('E.rebirth()'), false); // Too little training to refresh the turn.
run('E.heroes.coder.level = 30;');
assert.equal(run('E.rebirth()'), true);
run('Save.applySaveData(JSON.parse(JSON.stringify(Save.getSaveData())));');
assert.equal(run('E.shopOffer("originSeal").remaining'), 0);
assert.equal(run('E.shopOffer("crossover").remaining'), 0);
assert.equal(run('E.heroes.coder.equipment.accessory'), 'originSeal');
console.log('Expedition action timing, character skills, loot, equipment, shop, progression, formation and saves passed.');
