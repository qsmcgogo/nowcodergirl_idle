const ExpeditionRoles = {
  N: { chance: 0.70, base: [14, 11, 96, 35], growth: [3.5, 2.5, 16, 1], ids: ['n01', 'n02', 'n03', 'n04', 'n05'] },
  R: { chance: 0.25, base: [16, 13, 104, 37], growth: [4, 3, 18, 1.1], ids: ['r01', 'r02', 'r03'] },
  SR: { chance: 0.05, base: [18, 15, 114, 39], growth: [4.5, 3.5, 20, 1.2], ids: ['sr01', 'sr02'] },
  SSR: { chance: 0.012, unlock: 'archive', base: [24, 17, 130, 43], growth: [5.5, 4, 23, 1.35], ids: ['ssr01'] },
  UR: { chance: 0.002, unlock: 'origin', base: [26, 24, 155, 44], growth: [6, 5, 26, 1.5], ids: ['ur01'] }
};
const ExpeditionRoleOverrides = {
  ssr01: { name: '棱镜调律师', image: 'pics/roles/ssr01.png', skills: ['prism_echo', 'harmonic'] },
  ur01: { name: '原点见证者', image: 'pics/roles/ur01.png', skills: ['origin_field', 'zero_return'] }
};

const ExpeditionData = {
  extension: {
    benchmarkPapers: 50,
    developmentCapPaper: 10,
    softCurvePaper: 20,
    enemyCurveWidth: 5,
    trainingCurveWidth: 10,
    statsPerPaper: [1.28, 1.20, 1.30, 1.08],
    xpPerPaper: 1.27
  },
  skills: {
    ...ExpeditionRoleKits.skills,
    no_ac: { name: '不许AC', power: 1.10, powerGrowth: 0.06, pattern: 'randomThree', mp: 10, cost: 8, effect: { gauge: -20 } },
    battle_growth: { name: '越战越强', friendly: true, pattern: 'self', instant: true, cooldown: 3, cost: 10,
      effects: [{ stat: 'attack', amount: 0.10, growth: 0.01, stack: true }, { stat: 'speed', amount: 0.10, growth: 0.01, stack: true }] },
    timeout_combo: { name: '超时十连抽', power: 0.10, powerGrowth: 0.01, pattern: 'repeat', hits: 10,
      mp: 20, cost: 12, effect: { gauge: -5 }, doubleOnGaugeBreak: true },
    king_returns: { name: '勤王归来', power: 2, powerGrowth: 0.20, pattern: 'designated', mp: 50,
      cost: 16, effect: { stat: 'defense', amount: -0.20 } },
    prism_echo: { name: '折光回声', power: 1.16, powerGrowth: 0.07, pattern: 'randomThree', cooldown: 3,
      cost: 12, effect: { stat: 'defense', amount: -0.22, duration: 6 } },
    harmonic: { name: '共振校音', friendly: true, pattern: 'all', cooldown: 4, cost: 16,
      effects: [{ stat: 'speed', amount: 0.18, growth: 0.02, duration: 6 }, { stat: 'attack', amount: 0.12, growth: 0.02, duration: 6 }] },
    origin_field: { name: '原点校准', friendly: true, pattern: 'all', cooldown: 3, cost: 14,
      effects: [{ stat: 'defense', amount: 0.35, growth: 0.04, duration: 7 }, { gauge: 18, growth: 1 }] },
    zero_return: { name: '零界重写', power: 0.92, powerGrowth: 0.08, pattern: 'all', cooldown: 4, cost: 20,
      effects: [{ stat: 'attack', amount: -0.25, growth: -0.02, duration: 7 }, { gauge: -25 }] },
    column: { name: '贯列', power: 1.1, pattern: 'column', cooldown: 3 },
    pierce: { name: '对角标记', power: 0.9, pattern: 'diagonal', cooldown: 3, effectGrowth: -0.025, effect: { stat: 'defense', amount: -0.25, duration: 8 } },
    guard: { name: '同阵共守', friendly: true, pattern: 'all', cooldown: 4, effectGrowth: 0.05, effect: { stat: 'defense', amount: 0.35, duration: 8 } },
    haste: { name: '同频', friendly: true, pattern: 'all', cooldown: 4, effectGrowth: 0.035, effect: { stat: 'speed', amount: 0.22, duration: 7 } },
    blast: { name: '裂解', power: 0.8, pattern: 'blast', cooldown: 4, effectGrowth: -2, effect: { gauge: -18 } },
    wave: { name: '归零波', power: 0.7, pattern: 'all', cooldown: 4, effectGrowth: -0.025, effect: { stat: 'attack', amount: -0.15, duration: 6 } },
    pressure: { name: '错位', power: 1.15, pattern: 'row', cooldown: 4, effect: { stat: 'speed', amount: -0.2, duration: 6 } }
  },
  // Stat order: attack, defense, HP, relative speed.
  heroes: {
    coder: { name: '牛客娘', rarity: '专属', image: 'pics/learning.png', base: [16, 13, 104, 36], growth: [4, 3, 18, 1.1],
      normal: { name: '普通攻击', power: 1, powerGrowth: 0.10, cost: 6 }, mana: { max: 100, gain: 12 },
      skills: ['battle_growth', 'king_returns', 'timeout_combo', 'no_ac'],
      skillUnlockOrder: ['no_ac', 'battle_growth', 'timeout_combo', 'king_returns'] },
    ...Object.fromEntries(Object.entries(ExpeditionRoles).flatMap(([rarity, role]) =>
      role.ids.map(id => [id, { base: role.base, growth: role.growth, image: `pics/roles/${id}.png`,
        normal: { power: 1, powerGrowth: 0.10, cost: 6 },
        ...(ExpeditionRoleKits.roles[id] ? { mana: { max: 100, gain: 12 }, ...ExpeditionRoleKits.roles[id] } : ExpeditionRoleOverrides[id]), rarity }])
    ))
  },
  recruitment: {
    tiers: ExpeditionRoles,
    duplicateShards: 10,
    contracts: { ssr01: 8, ur01: 16 }
  },
  transcendence: {
    firstPaper: 20, paperGrowth: 1.32,
    nodes: {
      archive: { name: '折光档案', cost: 2, desc: '解锁 SSR 角色招募与定向招募' },
      forge: { name: '星炉', cost: 2, desc: '解锁 SSR 远征装备掉落与商店首购' },
      insight: { name: '寻星', cost: 2, growth: 1.65, desc: '每级 R 及以上招募权重 +12%' },
      memory: { name: '恒迹', cost: 2, growth: 1.65, desc: '每级远征思维力、专注力收益 ×1.15' },
      resonance: { name: '共鸣', cost: 2, growth: 1.65, desc: '每级攻击、血量 ×1.35，独立乘区' },
      origin: { name: '原点档案', parent: 'archive', paper: 35, cost: 5, desc: '解锁 UR 角色招募与定向招募' },
      horizon: { name: '界外星炉', parent: 'forge', paper: 35, cost: 5, desc: '解锁 UR 远征装备掉落与商店首购' }
    }
  },
  coreShop: { basePrice: 60, priceStep: 30 },
  coderMilestones: { 3: 10, 5: 20, 7: 30, 10: 40 },
  questions: Array.from({ length: 10 }, (_, i) => ({
    name: i === 9 ? '最终首领' : `第 ${i + 1} 题`,
    statMult: i === 9 ? 1 : 0.60 + i * 0.04,
    maxEnemies: i === 9 ? 4 : 2 + Math.floor(i / 3),
    boss: i === 9
  })),
  enemyTraits: {
    anchored: { name: '行动条免减', desc: '免疫减少 ACT 的效果。' },
    immune: { name: '属性减益免疫', desc: '免疫降低攻击、防御和速度的效果。' },
    invert: { name: '减益反转', desc: '受到属性减益时，有 50% 概率改为等量增益。' }
  },
  // size range, normal stats, optional boss stats/traits, and training paid per cycle.
  stages: [
    { name: '加法试卷', mark: '＋', image: 'number_candy', size: [1, 1], normal: [5, 3, 32, 24], boss: [6, 6, 36, 25], xp: [14, 12] },
    { name: '符号试卷', mark: '±', image: 'first_light', size: [1, 2], normal: [8, 7, 43, 26], boss: [11, 10, 61, 28], xp: [20, 18] },
    { name: '乘法试卷', mark: '×', image: 'momentum', size: [2, 3], normal: [10, 9, 51, 28], boss: [14, 13, 81, 30], xp: [28, 24] },
    { name: '坐标试卷', mark: '↗', image: 'star_map', size: [2, 3], normal: [13, 13, 61, 30], boss: [18, 20, 112, 31], xp: [36, 32] },
    { name: '综合试卷', mark: 'Σ', image: 'crown', size: [2, 3], normal: [15, 15, 72, 30], boss: [27, 30, 176, 32], traits: ['anchored'], xp: [48, 42] },
    { name: '裂解试卷', mark: '∴', image: 'resonance', size: [2, 4], normal: [31, 24, 128, 34], boss: [39, 30, 205, 36], xp: [66, 56] },
    { name: '恒量试卷', mark: '≡', image: 'constant', size: [3, 4], normal: [39, 34, 160, 36], boss: [68, 65, 440, 39], traits: ['immune'], xp: [90, 76] },
    { name: '矩阵试卷', mark: '▦', image: 'matrix_paper', size: [3, 4], normal: [55, 42, 208, 41], boss: [72, 55, 340, 45], xp: [120, 100] },
    { name: '递推试卷', mark: '∞', image: 'circuit', size: [3, 4], normal: [72, 54, 275, 45], boss: [100, 70, 515, 49], xp: [155, 130] },
    { name: '幂之试卷', mark: 'Ω', image: 'power_star', size: [4, 4], normal: [92, 68, 350, 48], boss: [145, 95, 930, 53], traits: ['anchored', 'invert'], xp: [205, 170] }
  ],
  paper(stage) {
    if (!Number.isSafeInteger(stage) || stage < 1) return null;
    const count = this.stages.length;
    if (stage <= count) return this.stages[stage - 1];
    const steps = stage - count;
    const baseline = this.extension.softCurvePaper - count;
    const curve = width => steps <= baseline ? steps : baseline + width * Math.log1p((steps - baseline) / width);
    const enemyPower = curve(this.extension.enemyCurveWidth);
    const trainingPower = curve(this.extension.trainingCurveWidth);
    const base = this.stages.at(-1);
    const theme = this.stages[steps % count];
    const traits = [['anchored'], ['immune'], ['anchored', 'invert']][(steps - 1) % 3];
    const scale = values => values.map((value, i) => Math.round(value * this.extension.statsPerPaper[i] ** enemyPower));
    return {
      name: `进阶试卷 ${stage}`, image: theme.image, size: [4, 4],
      normal: scale(base.normal), boss: scale(base.boss), traits,
      xp: base.xp.map(value => Math.round(value * this.extension.xpPerPaper ** trainingPower))
    };
  },
  talents: {
    root: { name: '启程', icon: '✦', xy: [50, 82], points: 1, desc: '全队攻击 +2，血量 +8' },
    edge: { name: '锐意', icon: '◇', xy: [26, 61], parent: 'root', points: 2, desc: '全队攻击 +5' },
    guard: { name: '定阵', icon: '⬡', xy: [74, 61], parent: 'root', points: 2, desc: '全队防御 +10，血量 +15' },
    tempo: { name: '先机', icon: '»', xy: [12, 34], parent: 'edge', points: 3, desc: '全队速度 +4' },
    resolve: { name: '凝神', icon: '◈', xy: [88, 34], parent: 'guard', points: 3, desc: '全队血量 +30' },
    tactics: { name: '战术推演', icon: '⌘', xy: [50, 39], parent: 'root', points: 2, desc: '熟悉度 2 级的队员可配置技能顺序' },
    salvage: { name: '知微', icon: '✧', xy: [50, 12], parent: 'tactics', points: 2, desc: '解锁挂机掉落演算晶核' }
  }
};
