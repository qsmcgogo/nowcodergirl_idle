/**
 * 牛客娘挂机游戏 - 属性系统
 * 攻击 = 思维 * 知识点 * 手速
 * 血量 = 码力 * 耐力
 * 初始：耐力 10，其余 1
 */

const Attributes = {
  /** 基础属性 */
  siwei: 1,       // 思维
  zhishi: 1,      // 知识点
  shousu: 1,      // 手速
  mali: 1,        // 码力
  naili: 10,      // 耐力

  /** 有效属性（基础 + 技能树加成） */
  getEffective(attr) {
    const bonus = typeof SkillTree !== 'undefined' ? SkillTree.getBonuses()[attr] ?? 0 : 0;
    return this[attr] + bonus;
  },

  /** 攻击力 = (基础攻击 + 基础攻击加值) * 百分比加成 + 攻击加值 */
  getAttack() {
    return this.getAttackBreakdown().total;
  },

  /** 血量 = (基础血量 + 基础血量加值) * 百分比加成 + 血量加值 */
  getHp() {
    return this.getHpBreakdown().total;
  },

  getAttackBreakdown() {
    const cardBonuses = typeof Cards !== 'undefined' ? Cards.getBonuses() : {};
    const buildingBonuses = typeof Buildings !== 'undefined' ? Buildings.getBonuses() : {};
    const base = this.getEffective('siwei') * this.getEffective('zhishi') * this.getEffective('shousu');
    const baseFlat = cardBonuses.baseAtkFlat || 0;
    const panelBase = base + baseFlat;
    const cardPercent = cardBonuses.atkPercent || 0;
    const achievementBonus = typeof Achievements !== 'undefined' ? Achievements.getBonusPercent() : 0;
    const buildingPercent = buildingBonuses.globalCombatPercent || 0;
    const flat = cardBonuses.atkFlat || 0;
    const multiplier = 1 + (cardPercent + achievementBonus + buildingPercent) / 100;
    const rebirthMultiplier = typeof Rebirth !== 'undefined' ? Rebirth.getCombatMultiplier() : 1;
    return {
      title: '攻击',
      total: (panelBase * multiplier + flat) * rebirthMultiplier,
      rows: [
        { name: '基础攻击', op: '', value: base },
        { name: '卡片基础攻击', op: '+', value: baseFlat },
        { name: '卡片攻击', op: '*', value: cardPercent, percent: true },
        { name: '成就点', op: '*', value: achievementBonus, percent: true },
        { name: '记忆书架', op: '*', value: buildingPercent, percent: true },
        { name: '卡片攻击', op: '+', value: flat },
        { name: '转生乘区', op: '*', value: rebirthMultiplier, multiplier: true }
      ]
    };
  },

  getHpBreakdown() {
    const cardBonuses = typeof Cards !== 'undefined' ? Cards.getBonuses() : {};
    const buildingBonuses = typeof Buildings !== 'undefined' ? Buildings.getBonuses() : {};
    const base = this.getEffective('mali') * this.getEffective('naili');
    const baseFlat = cardBonuses.baseHpFlat || 0;
    const panelBase = base + baseFlat;
    const cardPercent = cardBonuses.hpPercent || 0;
    const achievementBonus = typeof Achievements !== 'undefined' ? Achievements.getBonusPercent() : 0;
    const buildingPercent = buildingBonuses.globalCombatPercent || 0;
    const flat = cardBonuses.hpFlat || 0;
    const multiplier = 1 + (cardPercent + achievementBonus + buildingPercent) / 100;
    const rebirthMultiplier = typeof Rebirth !== 'undefined' ? Rebirth.getCombatMultiplier() : 1;
    return {
      title: '血量',
      total: Math.floor((panelBase * multiplier + flat) * rebirthMultiplier),
      rows: [
        { name: '基础血量', op: '', value: base },
        { name: '卡片基础血量', op: '+', value: baseFlat },
        { name: '卡片血量', op: '*', value: cardPercent, percent: true },
        { name: '成就点', op: '*', value: achievementBonus, percent: true },
        { name: '记忆书架', op: '*', value: buildingPercent, percent: true },
        { name: '卡片血量', op: '+', value: flat },
        { name: '转生乘区', op: '*', value: rebirthMultiplier, multiplier: true }
      ]
    };
  },

  getSnapshot() {
    return {
      siwei: this.siwei,
      zhishi: this.zhishi,
      shousu: this.shousu,
      mali: this.mali,
      naili: this.naili
    };
  },

  loadSnapshot(snapshot) {
    if (!snapshot) return;
    this.siwei = snapshot.siwei ?? 1;
    this.zhishi = snapshot.zhishi ?? 1;
    this.shousu = snapshot.shousu ?? 1;
    this.mali = snapshot.mali ?? 1;
    this.naili = snapshot.naili ?? 10;
  }
};
