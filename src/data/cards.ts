// ============================================================
// 卡牌数据库 —— 动漫（战斗城市篇）还原
// 卡图来自 YGOPRODeck（scripts/download-cards.mjs 下载到本地）
// ============================================================

export type CardKind = 'monster' | 'spell' | 'trap';
export type MonsterKind = 'normal' | 'effect' | 'fusion' | 'ritual';
export type Attribute = '光' | '暗' | '地' | '水' | '炎' | '风' | '神';

export interface CardDef {
  /** YGOPRODeck 卡片 id，用于卡图文件名 */
  id: number;
  /** 中文卡名 */
  name: string;
  /** 日文原名（动漫称呼） */
  jpName?: string;
  kind: CardKind;
  /** 怪兽专有 */
  monsterKind?: MonsterKind;
  level?: number;
  atk?: number;
  def?: number;
  attribute?: Attribute;
  race?: string;
  /** 魔法/陷阱专有：效果标识，engine/effects.ts 中实现 */
  effectId?: string;
  /** 效果说明（展示给玩家） */
  text: string;
  /** 融合素材（卡 id 列表） */
  fusionMaterials?: number[];
  /** 仪式召唤所需仪式魔法卡 id */
  ritualSpellId?: number;
  /** 全息投影主题色 */
  holoColor?: number;
  /** 怪兽投影体型缩放（1 = 标准） */
  holoScale?: number;
}

// ---------- 工具 ----------
const M = (
  id: number, name: string, level: number, atk: number, def: number,
  attribute: Attribute, race: string, text: string,
  opts: Partial<CardDef> = {},
): CardDef => ({
  id, name, kind: 'monster', monsterKind: 'normal',
  level, atk, def, attribute, race, text, ...opts,
});

const S = (id: number, name: string, effectId: string, text: string, opts: Partial<CardDef> = {}): CardDef =>
  ({ id, name, kind: 'spell', effectId, text, ...opts });

const T = (id: number, name: string, effectId: string, text: string, opts: Partial<CardDef> = {}): CardDef =>
  ({ id, name, kind: 'trap', effectId, text, ...opts });

// ============================================================
// 怪兽卡
// ============================================================
export const CARDS: Record<number, CardDef> = {};

const defs: CardDef[] = [
  // ---------- 游戏（武藤游戏）卡组 ----------
  M(46986414, '黑魔导', 7, 2500, 2100, '暗', '魔法师', '作为魔法师而言，攻击力·守备力都是最高级别的传说之魔法师。', {
    jpName: 'ブラック・マジシャン', holoColor: 0x9b4dff, holoScale: 1.15,
  }),
  M(38033121, '黑魔导女孩', 6, 2000, 1700, '暗', '魔法师', '双方墓地每存在 1 只「黑魔导」，这张卡的攻击力上升 300 点。', {
    monsterKind: 'effect', effectId: 'dmg_boost', jpName: 'ブラック・マジシャン・ガール', holoColor: 0xff66cc, holoScale: 1.0,
  }),
  M(70781052, '恶魔的召唤', 6, 2500, 1200, '暗', '恶魔', '拥有高攻击力的恶魔。以雷电攻击敌人，一击粉碎。', {
    jpName: 'デーモンの召喚', holoColor: 0xb04dff, holoScale: 1.1,
  }),
  M(91152256, '精灵剑士', 4, 1400, 1200, '地', '战士', '师从精灵习得剑术的剑士。以迅捷的攻击玩弄敌人。', {
    jpName: 'エルフの剣士', holoColor: 0x66ff99,
  }),
  M(6368038, '暗黑骑士盖亚', 7, 2300, 2100, '地', '战士', '骑着疾风黑马驰骋战场的骑士。冲锋之枪威力无穷。', {
    jpName: '暗黒騎士ガイア', holoColor: 0x8899ff, holoScale: 1.1,
  }),
  M(28279543, '诅咒之龙', 5, 2000, 1500, '暗', '龙', '被诅咒缠身的暗黑之龙。以黑暗世界的力量席卷大地。', {
    jpName: 'カース・オブ・ドラゴン', holoColor: 0xffaa33, holoScale: 1.05,
  }),
  M(66889139, '龙骑士盖亚', 7, 2600, 2100, '风', '龙', '「暗黑骑士盖亚」+「诅咒之龙」的融合体。骑乘诅咒之龙的暗黑骑士。', {
    monsterKind: 'fusion', fusionMaterials: [6368038, 28279543],
    jpName: '竜騎士ガイア', holoColor: 0x77c8ff, holoScale: 1.2,
  }),
  M(40640057, '栗子球', 1, 300, 200, '暗', '恶魔', '受到战斗伤害时，可以从手牌舍弃这张卡：该伤害变为 0。', {
    monsterKind: 'effect', effectId: 'kuriboh', jpName: 'クリボー', holoColor: 0xcc8844, holoScale: 0.55,
  }),
  M(78193831, '破坏之剑士', 7, 2600, 2300, '地', '战士', '对方场上和墓地每存在 1 只龙族怪兽，这张卡的攻击力上升 500 点。', {
    monsterKind: 'effect', effectId: 'buster_blader', jpName: 'バスター・ブレイダー', holoColor: 0x66ffee, holoScale: 1.15,
  }),
  M(65240384, '大盾守卫', 4, 100, 2600, '地', '战士', '手持巨盾的守护战士。铜墙铁壁般的守备将一切攻击挡下。', {
    jpName: 'ビッグ・シールド・ガードナー', holoColor: 0xccaa66,
  }),
  M(5405694, '混沌战士', 8, 3000, 2500, '地', '战士', '以「混沌之仪式」降临的传说最强战士。', {
    monsterKind: 'ritual', ritualSpellId: 55761792, jpName: 'カオス・ソルジャー', holoColor: 0x88aaff, holoScale: 1.25,
  }),
  M(99785935, '磁石战士α', 4, 1400, 1700, '地', '岩石', '以磁力将敌人吸引后斩杀的磁石战士。', {
    jpName: '磁石の戦士α', holoColor: 0xaaaaee,
  }),
  M(39256679, '磁石战士β', 4, 1700, 1600, '地', '岩石', '磁力驱动的钢铁战士，以磁力爪撕裂敌人。', {
    jpName: '磁石の戦士β', holoColor: 0xffcc66,
  }),

  S(24094653, '融合', 'polymerization', '将手牌·场上的融合素材怪兽融合，特殊召唤 1 只融合怪兽！'),
  S(83764718, '死者苏生', 'monster_reborn', '选择任意一方墓地的 1 只怪兽，特殊召唤到自己场上。'),
  S(53129443, '黑洞', 'dark_hole', '破坏场上的全部怪兽。'),
  S(72302403, '光之护封剑', 'swords', '圣光之剑封锁对方：对方 3 个回合内不能攻击。'),
  S(5318639, '旋风', 'mst', '破坏场上 1 张魔法·陷阱卡。'),
  S(63391643, '千本刀', 'thousand_knives', '自己场上有「黑魔导」存在时才能发动：破坏对方场上 1 只怪兽。'),
  S(55144522, '强欲之壶', 'pot_of_greed', '从卡组抽 2 张卡。'),
  S(55761792, '混沌之仪式', 'ritual_chaos', '仪式魔法。解放手牌·场上合计等级 8 以上的怪兽，仪式召唤「混沌战士」！'),

  T(44095762, '圣防护罩 -反射镜力-', 'mirror_force', '对方怪兽攻击宣言时发动：破坏对方场上全部攻击表示怪兽。'),
  T(18807108, '六芒星的诅咒', 'spellbinding', '选择场上 1 只怪兽：被六芒星封印，不能攻击、不能变更表示形式。'),
  T(62279055, '魔法筒', 'magic_cylinder', '对方怪兽攻击宣言时发动：使其攻击无效，并给予对方等同其攻击力的伤害！'),

  // ---------- 海马濑人卡组 ----------
  M(89631139, '青眼白龙', 8, 3000, 2500, '光', '龙', '以高攻击力著称的传说之龙。任何对手都能粉碎，其破坏力不可估量。', {
    jpName: 'ブルーアイズ・ホワイト・ドラゴン', holoColor: 0x66ccff, holoScale: 1.35,
  }),
  M(23995346, '青眼究极龙', 12, 4500, 3800, '光', '龙', '3 只「青眼白龙」融合而成的究极之龙。究极爆裂咆哮将一切化为灰烬！', {
    monsterKind: 'fusion', fusionMaterials: [89631139, 89631139, 89631139],
    jpName: 'ブルーアイズ・アルティメット・ドラゴン', holoColor: 0x99e6ff, holoScale: 1.7,
  }),
  M(14898066, '血魔-赤色恶魔', 4, 1900, 1200, '暗', '兽战士', '以战斗为乐的邪恶兽战士，挥舞魔斧粉碎敌人。', {
    jpName: 'ブラッド・ヴォルス', holoColor: 0xff5544,
  }),
  M(97590747, '神灯精灵·拉金', 4, 1800, 1000, '暗', '恶魔', '栖息于神灯中的精灵，忠实执行主人的命令。', {
    jpName: 'ランプの魔精・ラ・ジーン', holoColor: 0x44ff88,
  }),
  M(5053103, '牛头人', 4, 1700, 1000, '地', '兽战士', '力大无穷的牛头战士，巨斧一挥地动山摇。', {
    jpName: 'ミノタウルス', holoColor: 0xcc7744,
  }),
  M(66602787, '暗黑小丑萨基', 3, 600, 1500, '暗', '魔法师', '如影子般贴近敌人、悄然夺命的暗黑小丑。', {
    jpName: '闇・道化師のサギー', holoColor: 0x8866ff,
  }),
  M(17985575, '龙之统治者', 4, 1200, 1100, '暗', '魔法师', '只要这张卡在场上，双方的龙族怪兽不会成为魔法·陷阱·效果的对象。', {
    monsterKind: 'effect', effectId: 'lord_of_d', jpName: 'ロード・オブ・ドラゴン－ドラゴンの支配者－', holoColor: 0x9999cc,
  }),
  M(17444133, '凯撒海马', 4, 1700, 1650, '光', '海龙', '祭品召唤光属性怪兽时，这张卡可以当作 2 只祭品。', {
    monsterKind: 'effect', effectId: 'kaiser_sea_horse', jpName: 'カイザー・シーホース', holoColor: 0x55aaff,
  }),
  M(30113682, '审判之人', 6, 2200, 1500, '地', '战士', '挥舞狼牙棒将一切裁决粉碎的审判者。', {
    jpName: 'ジャッジ・マン', holoColor: 0x88cc55, holoScale: 1.05,
  }),
  M(6007213, '装甲蜥蜴', 4, 1500, 1200, '地', '爬虫类', '全身覆盖钢铁鳞甲的蜥蜴战士。', {
    jpName: 'アーマード・リザード', holoColor: 0x77bb77,
  }),

  S(43973174, '龙之呼唤横笛', 'flute_of_dragon', '自己场上有「龙之统治者」存在时才能发动：从手牌特殊召唤最多 2 只龙族怪兽！'),
  S(98045062, '敌人控制器', 'enemy_controller', '变更对方场上 1 只怪兽的表示形式。'),
  S(19159413, '魔法除去', 'de_spell', '破坏场上 1 张魔法·陷阱卡。'),

  T(14315573, '攻击的无力化', 'negate_attack', '对方怪兽攻击宣言时发动：攻击无效，并结束这个战斗阶段。'),
  T(83555666, '破坏轮', 'ring_of_destruction', '选择场上 1 只表侧表示怪兽破坏：双方受到等同其攻击力的伤害！'),
  T(57728570, '死之卡组破坏病毒', 'crush_card', '解放自己场上 1 只攻击力 1000 以下的暗属性怪兽发动：病毒侵蚀对方——破坏对方场上·手牌全部攻击力 1500 以上的怪兽！'),
];

for (const d of defs) CARDS[d.id] = d;

export function cardImg(id: number): string {
  return `cards/${id}.jpg`;
}
export function cardArt(id: number): string {
  return `cards/art_${id}.jpg`;
}
