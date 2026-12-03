const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.join(__dirname, '..');
let clock = 0;
const context = vm.createContext({ console, Math: Object.create(Math),
  performance: { now: () => clock }, Date, btoa, atob,
  setTimeout: () => 1, clearTimeout() {},
  localStorage: { getItem: () => null, setItem() {} },
  document: { getElementById: () => null }, alert() {} });
const modules = ['utils', 'resources', 'buildings', 'math_campaign', 'ranked_challenge', 'language_campaign', 'programming_campaign', 'skilltree', 'achievements',
  'attributes', 'exam', 'battle', 'card_effects', 'cards', 'challenge', 'rebirth', 'game', 'save', 'ui/math_session_ui'];
modules.forEach(name => vm.runInContext(fs.readFileSync(path.join(root, 'js', name + '.js'), 'utf8'), context));
const run = code => vm.runInContext(code, context);
run('Exam.init(); Cards.init(); Challenge.reset(); Buildings.reset(); SkillTree.reset(); Achievements.init(); Exam.unlockedExamIndex = 1;');
assert.equal(run('MathCardData.length'), 18);
assert.equal(run('MathCardData.every(([, , rarity, , traits]) => Object.keys(traits).length === ({common:1,rare:2,epic:3,legendary:4})[rarity])'), true);
assert.equal(run('Challenge.pool(1).length'), 3);
assert.equal(run('Challenge.select(2)'), false);
assert.equal(run('Challenge.complete(1, 30)'), true);
assert.equal(run('Resources.mathStage'), 2);
assert.equal(run('Challenge.score(1)'), 2);
assert.equal(run('Challenge.pool(1).length'), 4);
assert.equal(run('Challenge.complete(1, 45)'), false);
assert.equal(run('Challenge.records[1]'), 30);
assert.equal(run('Challenge.complete(2, 120)'), true);
assert.equal(run('Challenge.score(2)'), 1);
run('Resources.mathStage = 10; Challenge.complete(10, 2);');
assert.equal(run('Challenge.score(10)'), 30); // No five-second floor or score ceiling.
assert.equal(run('Challenge.pool(10)[3][0]'), 'power_star');
run('Cards.addCard("bookmark", 3); Cards.mergeAll("bookmark"); Cards.equip("bookmark");');
assert.ok(Math.abs(run('CardEffects.remaining("damageReduction")') - 0.96 ** 2) < 1e-12);
run('Cards.addCard("constant");');
assert.ok(Math.abs(run('CardEffects.remaining("damageReduction")') - 0.96 ** 2 * 0.93 ** 0.1) < 1e-12);
run('Cards.reset(); Cards.addCard("number_candy", 81); Cards.mergeAll("number_candy"); Cards.equip("number_candy");');
assert.equal(run('Cards.getHighestLevel("number_candy")'), 5);
assert.equal(run('Cards.getBonuses().atkFlat'), 10.125);
run('Cards.reset(); Math.random = () => 0.75; Challenge.settle([["number_candy", 1.5]], 1);');
assert.equal(run('Cards.getTotalCount("number_candy")'), 1);
run('Math.random = () => 0.25; Challenge.settle([["number_candy", 1.5]], 1);');
assert.equal(run('Cards.getTotalCount("number_candy")'), 3);
assert.equal(run('Challenge.lastDrop.number_candy'), 2);
run('Challenge.settle([["number_candy", 0]], 1);');
assert.equal(run('Object.keys(Challenge.lastDrop).length'), 0);
run('Challenge.settle([["number_candy", 2]], 10);');
assert.equal(run('Challenge.lastDrop.number_candy'), 2);
assert.equal(run('Cards.getTotalCount("number_candy")'), 23);
run('Cards.reset(); Challenge.reset(); Challenge.active = 1; Math.random = () => 0.99; Challenge.tick(29);');
assert.equal(run('Cards.owned.length'), 0);
run('const partial = Challenge.getSnapshot(); Challenge.reset(); Challenge.loadSnapshot(partial); Challenge.tick(1);');
assert.equal(run('Challenge.cycles[1].elapsed'), 0);
assert.equal(run('Challenge.active'), 1);
run('Challenge.loadSnapshot(null);');
assert.equal(run('Challenge.records[9]'), 60);
assert.equal(run('Challenge.records[10]'), undefined);
run('Cards.reset(); Cards.addCard("symphony", 3); Cards.mergeAll("symphony"); Cards.equip("symphony"); MathSessionUi.session = MathSessionUi.createSession("exam", 10);');
assert.equal(run('MathSessionUi.session.timeLeft'), 80);
assert.ok(Math.abs(run('MathSessionUi.session.penalty') - 5 * 0.9 ** 2) < 1e-12);
clock = 1500;
run('MathSessionUi.tick(); Cards.reset();');
assert.equal(run('MathSessionUi.session.elapsed'), 1.5);
assert.ok(Math.abs(run('MathSessionUi.session.penalty') - 4.05) < 1e-12);
run('MathSessionUi.session.correct = 8; MathSessionUi.passExam();');
assert.equal(run('Resources.mathStage'), 11);
assert.equal(run('Challenge.records[10]'), 1.5);
run('Cards.reset(); Cards.addCard("star_map"); Cards.equip("star_map");');
assert.ok(run('CardEffects.remaining("skillCost")') < 1);
run('const saved = Save.getSaveData(); Challenge.reset(); Cards.reset(); Save.applySaveData(saved);');
assert.equal(run('Challenge.records[10]'), 1.5);
assert.equal(run('Cards.getHighestLevel("star_map")'), 1);
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const close = (value, expected) => assert.ok(Math.abs(value - expected) < 1e-8, `${value} != ${expected}`);
const equip = id => run(`Cards.reset(); Cards.addCard('${id}'); Cards.equip('${id}');`);
equip('power_star');
close(run('CardEffects.multiplier("cardDrop")'), 1.1);
close(run('Resources.getMathPracticeTimeSand(1, 100)'), 1200);
run('Cards.owned[0].stacks = Array(100).fill(0).concat([1]);');
assert.ok(run('Cards.getBonuses().challengeSeconds') > 60);
assert.ok(run('Cards.getBonuses().cardDrop') > 100);
assert.ok(run('CardEffects.remaining("examPenalty")') < 0.01);

// Saved partial cycle uses its original rates after equipment changes.
run('Challenge.reset(); Challenge.active = 1; Cards.reset(); Challenge.tick(15);');
const lockedRate = run('Challenge.cycles[1].rates[0][1]');
equip('power_star');
close(run('Challenge.cycles[1].rates[0][1]'), lockedRate);
run('Challenge.tick(15);');
close(run('Challenge.cycles[1].rates[0][1]'), lockedRate * 1.1);
assert.equal(run('Challenge.binomial(1000, 0)'), 0);
assert.equal(run('Challenge.binomial(1000, 1)'), 1000);
assert.equal(run('Challenge.isOpen(11)'), true);
assert.equal(run('Challenge.isOpen(12)'), false);
assert.equal(run('MathCampaign.rankName(11)'), 'SSS+1');
assert.equal(run('MathCampaign.examTarget(10)'), 8);
assert.equal(run('MathSessionUi.createSession("exam", 11).target'), 10);
run('Challenge.complete(11, 30); Challenge.select(11); Challenge.toggleIdle(); Challenge.tick(7);');
assert.equal(run('Challenge.isOpen(12)'), true);
assert.equal(run('Challenge.pool(11).length'), 4);
run('Save.applySaveData(JSON.parse(JSON.stringify(Save.getSaveData())));');
assert.equal(run('Challenge.active'), 11);
assert.equal(run('Challenge.records[11]'), 30);
assert.equal(run('Challenge.cycles[11].elapsed'), 7);
run('let randomSeed = 123456; Math.random = () => ((randomSeed = (1664525 * randomSeed + 1013904223) >>> 0) / 4294967296);');
const sampled = run('Challenge.binomial(100000, 0.25)');
assert.ok(Math.abs(sampled - 25000) < 500);
// Rebirth preserves the region records and collection.
run('Exam.completed = Array.from({length: 5}, () => Array(20).fill(true)); Challenge.records = {1:15, 2:30}; Cards.reset(); Cards.addCard("number_candy", 9); Resources.timeSand = 123; Resources.answerTickets = 4; Rebirth.perform();');
assert.equal(run('Challenge.records[1]'), 15);
assert.equal(run('Cards.getTotalCount("number_candy")'), 9);
assert.equal(run('Resources.timeSand'), 123);
assert.equal(run('Resources.answerTickets'), 4);
['expedition/role_kits', 'expedition/data', 'expedition/tactics', 'expedition/combat', 'expedition/equipment', 'expedition/progression'].forEach(name =>
  run(fs.readFileSync(path.join(root, 'js', name + '.js'), 'utf8')));
run('Expedition.reset(); Expedition.cleared = 19;');
assert.equal(run('LanguageCampaign.isUnlocked()'), false);
assert.equal(run('LanguageCampaign.complete(1, 10)'), false);
run('Expedition.cleared = 20; Expedition.rebirthCount = 2;');
assert.equal(run('LanguageCampaign.isUnlocked()'), true);
assert.equal(run(`LanguageCampaign.generateQuestionBatch(3).every(q =>
  q.text.includes('□') && q.choices.length === 4 && new Set(q.choices).size === 4 && q.choices.includes(q.answer))`), true);
run(`
  const mathRankBefore = Resources.mathStage;
  MathSessionUi.session = MathSessionUi.createSession('exam', 1, 'language');
  MathSessionUi.animateAnswer = () => {};
  const langSandBefore = Resources.timeSand;
  const languageFirst = MathSessionUi.session.question;
  MathSessionUi.submitChoice(languageFirst.choices.find(choice => choice !== languageFirst.answer));
`);
assert.equal(run('MathSessionUi.session.timeLeft'), 55);
assert.notEqual(run('MathSessionUi.session.question.text'), run('languageFirst.text'));
clock += 10000;
run(`for (let q = 0; q < 8; q++) MathSessionUi.submitChoice(MathSessionUi.session.question.answer);`);
assert.equal(run('MathSessionUi.session'), null);
assert.equal(run('LanguageCampaign.rank'), 2);
assert.equal(run('LanguageCampaign.records[1]'), 15);
assert.equal(run('LanguageCampaign.selectedRank'), 2);
assert.equal(run('LanguageCampaign.select(3)'), false);
assert.equal(run('LanguageCampaign.select(1)'), true);
close(run('LanguageCampaign.annotationScore()'), 1.5);
close(run('LanguageCampaign.annotationMultiplier()'), 0.95 ** 1.5);
assert.equal(run('LanguageCampaign.complete(1, 20)'), false);
close(run('LanguageCampaign.annotationScore()'), 1.5);
assert.equal(run('LanguageCampaign.complete(1, 7.5)'), true);
assert.equal(run('LanguageCampaign.rank'), 2);
assert.equal(run('LanguageCampaign.selectedRank'), 1);
close(run('LanguageCampaign.annotationScore()'), 1.75);
close(run('ProgrammingCampaign.annotationMultiplier()'), 1);
assert.equal(run('Resources.mathStage'), run('mathRankBefore'));
assert.equal(run('Resources.timeSand - langSandBefore'), 220);
assert.equal(run('ProgrammingCampaign.isUnlocked()'), false);
run('Expedition.cleared = 30;');
assert.equal(run('ProgrammingCampaign.isUnlocked()'), true);
assert.equal(run('ProgrammingCampaign.preview(55, "double")'), null);
assert.equal(run('ProgrammingCampaign.preview(7, "reverse")'), 70);
assert.ok(run(`Array.from({length:20}, (_, i) => i + 1).every(rank =>
  ProgrammingCampaign.generateQuestionBatch(rank, 30).every(q => {
    const steps = ProgrammingCampaign.distances(q.start).get(q.target);
    return steps > 1 && steps === q.limit - 1 && q.choices.length === 4;
  }))`));
run(`
  const machine = ProgrammingCampaign;
  const retryQuestion = machine.generateQuestionBatch(1, 1)[0];
  machine.execute(retryQuestion, retryQuestion.choices.find(action => machine.preview(retryQuestion.value, action) != null));
  machine.retry(retryQuestion);
  MathSessionUi.session = MathSessionUi.createSession('exam', 1, 'programming');
`);
assert.equal(run('retryQuestion.remaining'), run('retryQuestion.limit'));
assert.equal(run('retryQuestion.value'), run('retryQuestion.start'));
assert.equal(run('const failedPuzzle = {value:60, target:24, remaining:3}; machine.execute(failedPuzzle,"sub"); machine.execute(failedPuzzle,"sub"); machine.execute(failedPuzzle,"sub");'), false);
const programBefore = run('Resources.timeSand');
clock += 5000;
run(`
  for (let move = 0; move < 20 && MathSessionUi.session; move++) {
    const q = MathSessionUi.session.question;
    const steps = machine.distances(q.value).get(q.target);
    const action = q.choices.find(id => {
      const value = machine.preview(q.value, id);
      return value != null && machine.distances(value).get(q.target) === steps - 1;
    });
    if (!action) throw Error('Generated puzzle has no solution');
    MathSessionUi.submitChoice(action);
  }
`);
assert.equal(run('ProgrammingCampaign.rank'), 2);
assert.equal(run('ProgrammingCampaign.records[1]'), 5);
assert.equal(run('Resources.timeSand') - programBefore, 110);
run('Save.applySaveData(JSON.parse(JSON.stringify(Save.getSaveData())));');
assert.equal(run('ProgrammingCampaign.rank'), 2);
assert.equal(run('LanguageCampaign.rank'), 2);
assert.equal(run('LanguageCampaign.records[1]'), 7.5);
assert.equal(run('LanguageCampaign.selectedRank'), 2);
assert.ok(run('ProgrammingCampaign.annotationMultiplier()') < 0.86);
for (const [, file] of html.matchAll(/<script src="([^"]+)"/g)) assert.ok(fs.existsSync(path.join(root, file)), file);
console.log('Challenge progression, drops, saves, card traits and exam timing checks passed.');
