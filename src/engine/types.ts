// ============================================================
// 决斗引擎 —— 类型定义（战斗城市规则）
// ============================================================
import type { CardDef } from '../data/cards';

export type PlayerId = 0 | 1;
export type Phase = 'draw' | 'standby' | 'main1' | 'battle' | 'main2' | 'end';
export type Position = 'atk' | 'def';
export type Location = 'deck' | 'hand' | 'monster' | 'spellTrap' | 'grave' | 'extra';

let uidCounter = 1;
export function nextUid(): number { return uidCounter++; }

/** 场上/手牌中的一张实体卡 */
export interface CardInst {
  uid: number;
  def: CardDef;
  owner: PlayerId;
  location: Location;
  /** 怪兽区/魔陷区格子号 0-4，-1 表示不在场上 */
  zone: number;
  position: Position;
  faceUp: boolean;
  /** 本回合已攻击 */
  hasAttacked: boolean;
  /** 本回合已变更表示形式 */
  changedPosition: boolean;
  /** 召唤的当回合（不能变更表示形式） */
  summonedTurn: number;
  /** 被六芒星的诅咒封印（记录陷阱 uid） */
  spellboundBy: number | null;
  /** 六芒星诅咒陷阱所封印的怪兽 uid（陷阱卡自己记录） */
  bindingTarget: number | null;
  /** 光之护封剑剩余回合数（放在发动者的魔陷区，计对方回合） */
  swordsTurns: number;
  /** 陷阱盖放的回合（当回合不能发动） */
  setTurn: number;
}

export interface PlayerState {
  id: PlayerId;
  name: string;
  lp: number;
  deck: CardInst[];
  hand: CardInst[];
  extra: CardInst[];
  grave: CardInst[];
  monsters: (CardInst | null)[];   // 5 格
  spellTraps: (CardInst | null)[]; // 5 格
  /** 本回合是否已通常召唤/盖放怪兽 */
  normalSummoned: boolean;
  /** 光之护封剑封锁剩余回合（>0 时不能攻击） */
  attackLockTurns: number;
  /** 死之卡组破坏病毒剩余回合（>0 时抽到的高攻怪兽被破坏） */
  crushVirusTurns: number;
}

export interface DuelState {
  players: [PlayerState, PlayerState];
  turnPlayer: PlayerId;
  turnCount: number;      // 从 1 开始
  phase: Phase;
  over: boolean;
  winner: PlayerId | null;
  winReason: string;
}

// ---------- 主阶段/战斗阶段可选行动 ----------
export type MainAction =
  | { kind: 'summon'; card: CardInst }                       // 通常召唤（≤4星）
  | { kind: 'setMonster'; card: CardInst }                   // 盖放怪兽
  | { kind: 'tributeSummon'; card: CardInst; tributesNeeded: number }
  | { kind: 'activateSpell'; card: CardInst }                // 手牌发动魔法
  | { kind: 'setSpellTrap'; card: CardInst }                 // 盖放魔法/陷阱
  | { kind: 'activateSetCard'; card: CardInst }              // 发动已盖放的魔法/陷阱
  | { kind: 'changePosition'; card: CardInst }
  | { kind: 'flipSummon'; card: CardInst }
  | { kind: 'toBattle' }
  | { kind: 'toMain2' }
  | { kind: 'endTurn' };

export type BattleAction =
  | { kind: 'attack'; attacker: CardInst; target: CardInst | null } // null = 直接攻击
  | { kind: 'toMain2' }
  | { kind: 'endTurn' };

/** 通用选择项（选目标/选祭品/是非/表示形式等） */
export interface Choice {
  label: string;
  card?: CardInst;
  value?: string | number;
}

export interface ChooseContext {
  /** 语义类型，AI 据此决策 */
  type: 'tribute' | 'target' | 'position' | 'yesno' | 'fusionPick' | 'option';
  prompt: string;
  min?: number;
  max?: number;
  /** 相关卡片（如：正在召唤的怪兽） */
  card?: CardInst;
  /** 决策语义标识（效果 id / 'tribute_summon' / 'summon_position'），供 AI 精确决策 */
  purpose?: string;
}

/** 确认类决策的额外上下文 */
export interface ConfirmContext {
  /** 攻击响应窗口：当前攻击者 */
  attacker?: CardInst;
  /** 即将受到的伤害量 */
  damage?: number;
}

/** 玩家代理（真人 UI / AI 实现同一接口） */
export interface Agent {
  /** 主阶段选行动 */
  chooseMain(state: DuelState, actions: MainAction[]): Promise<MainAction>;
  /** 战斗阶段选行动 */
  chooseBattle(state: DuelState, actions: BattleAction[]): Promise<BattleAction>;
  /** 从 options 里选 n 个（用于目标/祭品/素材）。cancellable 时可返回 null 表示取消 */
  choose(ctx: ChooseContext, options: Choice[], cancellable: boolean): Promise<Choice[] | null>;
  /** 是否发动（陷阱/栗子球等时点确认） */
  confirm(prompt: string, card: CardInst, ctx?: ConfirmContext): Promise<boolean>;
}

// ---------- 引擎向表现层广播的事件 ----------
export type DuelEvent =
  | { type: 'duelStart'; state: DuelState }
  | { type: 'turnStart'; player: PlayerId; turn: number }
  | { type: 'phase'; phase: Phase; player: PlayerId }
  | { type: 'draw'; player: PlayerId; card: CardInst }
  | { type: 'summon'; card: CardInst; how: 'normal' | 'tribute' | 'special' | 'fusion' | 'ritual'; tributes?: CardInst[] }
  | { type: 'setMonster'; card: CardInst }
  | { type: 'flip'; card: CardInst; byAttack: boolean }
  | { type: 'positionChange'; card: CardInst }
  | { type: 'activateSpell'; card: CardInst }
  | { type: 'setSpellTrap'; card: CardInst }
  | { type: 'activateTrap'; card: CardInst }
  | { type: 'cancelActivate'; card: CardInst }
  | { type: 'attackDeclare'; attacker: CardInst; target: CardInst | null }
  | { type: 'attackNegated'; attacker: CardInst; reason: string }
  | { type: 'battle'; attacker: CardInst; target: CardInst | null; destroyed: CardInst[]; damage: { player: PlayerId; amount: number } | null }
  | { type: 'destroy'; cards: CardInst[]; reason: 'battle' | 'effect' }
  | { type: 'damage'; player: PlayerId; amount: number; kind: 'battle' | 'effect' }
  | { type: 'lpChange'; player: PlayerId; lp: number }
  | { type: 'toGrave'; cards: CardInst[] }
  | { type: 'reborn'; card: CardInst; from: PlayerId }
  | { type: 'fusionStart'; materials: CardInst[]; result: CardInst }
  | { type: 'ritualStart'; tributes: CardInst[]; result: CardInst }
  | { type: 'effect'; card: CardInst; text: string }
  | { type: 'kuriboh'; player: PlayerId; card: CardInst }
  | { type: 'gameOver'; winner: PlayerId; reason: string }
  | { type: 'log'; text: string };

export type EventSink = (ev: DuelEvent) => Promise<void>;
