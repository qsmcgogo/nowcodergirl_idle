/** Card traits: reductions store logarithmic exposure, never a capped percentage. */
const CardEffects = {
  defs: {
    battleSpeed: ['行动速度', '%'], personalRate: ['远征挂机与训练收益', '%'],
    damageReduction: ['受到伤害', '%', true], runningCost: ['跑步消耗', '%', true],
    bossDamage: ['对首领伤害', '%'], normalDamage: ['对普通敌人伤害', '%'],
    challengeSeconds: ['答题时限', '秒'], lifeSteal: ['吸血', '%'],
    buildingRate: ['建筑产量', '%'], fastCost: ['快进消耗', '%', true],
    runningRate: ['跑步恢复', '%'], paperRate: ['草稿纸掉落', '%'],
    buildingCost: ['建筑消耗', '%', true], researchCost: ['研究消耗', '%', true],
    bossReduction: ['受到首领伤害', '%', true], lowHpDamage: ['残血伤害', '%'],
    examPenalty: ['答错罚时', '%', true], cardDrop: ['数学区挂机掉卡', '%'],
    openingMp: ['开场 MP', ' MP'], openingAct: ['开场 ACT', '%'], groupDamage: ['群攻伤害', '%'],
    shield: ['开场护盾', '%'], skillCost: ['技能灵感消耗', '%', true]
  },
  isReduction(key) { return !!this.defs[key]?.[2]; },
  remaining(key, bonuses = Cards.getBonuses()) {
    return Math.exp(-(bonuses[key] || 0));
  },
  multiplier(key, bonuses = Cards.getBonuses()) { return 1 + (bonuses[key] || 0) / 100; },
  discount(cost, key) {
    const ratio = this.remaining(key);
    return Object.fromEntries(Object.entries(cost).map(([id, amount]) => [id, amount * ratio]));
  }
};

const MathCardData = [
  ['number_candy', '数字软糖', 'common', '＋', { atkFlat: 2 }],
  ['pencil', '演算铅笔', 'rare', 'Ⅰ', { battleSpeed: 3, hpFlat: 8 }],
  ['gear', '心算齿轮', 'rare', 'Ⅱ', { personalRate: 10, battleSpeed: 2 }],
  ['bookmark', '专注书签', 'rare', 'Ⅲ', { damageReduction: 4, defenseFlat: 5 }],
  ['matrix_paper', '方阵手稿', 'rare', 'Ⅳ', { bossDamage: 9, defenseFlat: 4 }],
  ['sand_scale', '流沙刻度', 'rare', 'Ⅴ', { challengeSeconds: 6, timeSandPracticePercent: 10 }],
  ['circuit', '演算回路', 'epic', '∑', { battleSpeed: 4, damageReduction: 5, lifeSteal: 4 }],
  ['mind_matrix', '思维矩阵', 'epic', '∏', { personalRate: 13, skillCost: 5, fastCost: 5 }],
  ['first_light', '初解之光', 'legendary', 'α', { atkFlat: 3, hpFlat: 14, personalRate: 8, battleSpeed: 3 }],
  ['order', '进退有序', 'legendary', 'β', { damageReduction: 5, defenseFlat: 6, shield: 8, openingAct: 12 }],
  ['momentum', '乘势而上', 'legendary', 'γ', { battleSpeed: 5, openingMp: 10, lifeSteal: 5, atkPercent: 4 }],
  ['star_map', '百位星图', 'legendary', 'δ', { personalRate: 16, cardDrop: 7, fastCost: 7, skillCost: 6 }],
  ['edge', '聚念成锋', 'legendary', 'ε', { bossDamage: 14, bossReduction: 7, atkPercent: 5, lowHpDamage: 10 }],
  ['symphony', '运算交响', 'legendary', 'ζ', { challengeSeconds: 10, examPenalty: 10, timeSandPracticePercent: 15, fastCost: 7 }],
  ['constant', '界内恒心', 'legendary', 'η', { damageReduction: 7, hpPercent: 9, defenseFlat: 8, shield: 10 }],
  ['resonance', '方阵共鸣', 'legendary', 'θ', { battleSpeed: 5, groupDamage: 9, bossDamage: 10, lifeSteal: 5 }],
  ['crown', '推演之冠', 'legendary', 'λ', { personalRate: 18, defenseFlat: 7, fastCost: 10, skillCost: 8 }],
  ['power_star', '幂之星', 'legendary', 'Ω', { challengeSeconds: 15, examPenalty: 20, timeSandPracticePercent: 20, cardDrop: 10 }]
];
