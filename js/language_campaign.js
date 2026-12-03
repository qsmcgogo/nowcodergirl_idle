const LanguageCampaign = {
  ...RankedChallenge,
  unlockPaper: 20,
  annotationBase: 0.95,
  records: {},
  words: [
    '画蛇添足', '亡羊补牢', '对牛弹琴', '掩耳盗铃', '守株待兔', '杯弓蛇影',
    '井底之蛙', '狐假虎威', '刻舟求剑', '滥竽充数', '叶公好龙', '坐井观天',
    '黔驴技穷', '买椟还珠', '指鹿为马', '临渊羡鱼', '投桃报李', '水落石出',
    '风声鹤唳', '按图索骥', '一蹴而就', '含英咀华', '切磋琢磨', '方兴未艾',
    '怙恶不悛', '草菅人命', '暴殄天物', '虚与委蛇', '枕戈待旦', '甚嚣尘上',
    '沆瀣一气', '铤而走险', '提纲挈领', '饮鸩止渴', '振聋发聩', '焚膏继晷'
  ],

  examTarget(rank) { return Math.ceil(8 * 1.13 ** (rank - 1)); },

  generateQuestionBatch(rank, count = 16, rng = Math.random) {
    const pool = this.words.slice(0, 18 + Math.min(18, (rank - 1) * 6));
    return this.shuffled(pool, rng).slice(0, count).map(word => {
      const chars = [...word], blank = Math.floor(rng() * chars.length), answer = chars[blank];
      const alternatives = [...new Set(pool.map(other => other[blank]))].filter(char => !chars.includes(char));
      const choices = this.shuffled([answer, ...this.shuffled(alternatives, rng).slice(0, 3)], rng);
      chars[blank] = '□';
      return { text: chars.join(''), answer, choices, sourceTitle: '成语填字' };
    });
  }
};
