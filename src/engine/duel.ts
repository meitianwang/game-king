// ============================================================
// 决斗引擎主体 —— 战斗城市规则状态机
//  · LP 4000 起始，先攻第一回合不能攻击
//  · 5-6星祭品1只 / 7星以上祭品2只
//  · 融合（融合卡）/ 仪式（仪式魔法）/ 魔法·陷阱 / 战斗
// ============================================================
import { CARDS, type CardDef } from '../data/cards';
import {
  type Agent, type BattleAction, type CardInst, type Choice, type DuelEvent,
  type DuelState, type EventSink, type MainAction, type Phase, type PlayerId,
  type PlayerState, nextUid,
} from './types';
import { EFFECTS, getSetCardActivatable } from './effects';

function makeInst(defId: number, owner: PlayerId): CardInst {
  return {
    uid: nextUid(), def: CARDS[defId], owner,
    location: 'deck', zone: -1, position: 'atk', faceUp: false,
    hasAttacked: false, changedPosition: false, summonedTurn: -1,
    spellboundBy: null, bindingTarget: null, swordsTurns: 0, setTurn: -1,
  };
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export class Duel {
  state: DuelState;
  agents: [Agent, Agent];
  sink: EventSink;
  rng: () => number;

  constructor(
    names: [string, string],
    decks: [number[], number[]],
    extras: [number[], number[]],
    agents: [Agent, Agent],
    sink: EventSink,
    rng: () => number = Math.random,
  ) {
    this.agents = agents;
    this.sink = sink;
    this.rng = rng;
    const mk = (id: PlayerId): PlayerState => ({
      id, name: names[id], lp: 4000,
      deck: shuffle(decks[id].map(d => makeInst(d, id)), rng),
      hand: [], extra: extras[id].map(d => { const c = makeInst(d, id); c.location = 'extra'; return c; }),
      grave: [],
      monsters: [null, null, null, null, null],
      spellTraps: [null, null, null, null, null],
      normalSummoned: false, attackLockTurns: 0, crushVirusTurns: 0,
    });
    this.state = {
      players: [mk(0), mk(1)],
      turnPlayer: 0, turnCount: 0, phase: 'draw',
      over: false, winner: null, winReason: '',
    };
  }

  // ---------- 工具 ----------
  p(id: PlayerId): PlayerState { return this.state.players[id]; }
  opp(id: PlayerId): PlayerState { return this.state.players[(1 - id) as PlayerId]; }
  async emit(ev: DuelEvent): Promise<void> { await this.sink(ev); }

  fieldMonsters(id: PlayerId): CardInst[] {
    return this.p(id).monsters.filter((m): m is CardInst => m !== null);
  }
  fieldSpellTraps(id: PlayerId): CardInst[] {
    return this.p(id).spellTraps.filter((m): m is CardInst => m !== null);
  }
  allFieldMonsters(): CardInst[] {
    return [...this.fieldMonsters(0), ...this.fieldMonsters(1)];
  }
  freeMonsterZone(id: PlayerId): number {
    return this.p(id).monsters.findIndex(m => m === null);
  }
  freeSpellZone(id: PlayerId): number {
    return this.p(id).spellTraps.findIndex(m => m === null);
  }

  /** 计算当前攻击力（含黑魔导女孩/破坏之剑士等永续加成） */
  getAtk(c: CardInst): number {
    let atk = c.def.atk ?? 0;
    if (c.def.effectId === 'dmg_boost') {
      const dm = [...this.p(0).grave, ...this.p(1).grave].filter(g => g.def.id === 46986414).length;
      atk += dm * 300;
    }
    if (c.def.effectId === 'buster_blader') {
      const oppId = (1 - c.owner) as PlayerId;
      const dragons = [...this.fieldMonsters(oppId), ...this.p(oppId).grave]
        .filter(m => m.def.kind === 'monster' && m.def.race === '龙').length;
      atk += dragons * 500;
    }
    return atk;
  }
  getDef(c: CardInst): number { return c.def.def ?? 0; }

  /** 场上是否存在「龙之统治者」（龙族不能被效果指定） */
  dragonsProtected(): boolean {
    return this.allFieldMonsters().some(m => m.faceUp && m.def.effectId === 'lord_of_d');
  }
  /** 判断怪兽能否成为效果对象 */
  canTarget(c: CardInst): boolean {
    if (c.location === 'monster' && c.faceUp && c.def.race === '龙' && this.dragonsProtected()) return false;
    return true;
  }

  // ---------- 卡片移动 ----------
  removeFromField(c: CardInst) {
    const pl = this.p(c.owner);
    if (c.location === 'monster' && c.zone >= 0) pl.monsters[c.zone] = null;
    if (c.location === 'spellTrap' && c.zone >= 0) pl.spellTraps[c.zone] = null;
    c.zone = -1;
  }

  async toGrave(cards: CardInst[]) {
    const bindings: CardInst[] = [];
    for (const c of cards) {
      // 怪兽离场时，封印它的六芒星陷阱一并破坏
      if (c.location === 'monster') {
        for (const pid of [0, 1] as PlayerId[]) {
          for (const st of this.fieldSpellTraps(pid)) {
            if (st.bindingTarget === c.uid) { st.bindingTarget = null; bindings.push(st); }
          }
        }
      }
      this.removeFromField(c);
      const hand = this.p(c.owner).hand;
      const hi = hand.indexOf(c);
      if (hi >= 0) hand.splice(hi, 1);
      c.location = 'grave';
      c.faceUp = true;
      this.p(c.owner).grave.push(c);
    }
    await this.emit({ type: 'toGrave', cards });
    if (bindings.length) await this.destroyCards(bindings, 'effect');
  }

  async destroyCards(cards: CardInst[], reason: 'battle' | 'effect') {
    if (!cards.length) return;
    await this.emit({ type: 'destroy', cards, reason });
    await this.toGrave(cards);
  }

  async damage(player: PlayerId, amount: number, kind: 'battle' | 'effect') {
    if (amount <= 0) return;
    // 栗子球：受到战斗伤害时可从手牌舍弃使伤害变 0
    if (kind === 'battle') {
      const pl = this.p(player);
      const kuriboh = pl.hand.find(h => h.def.effectId === 'kuriboh');
      if (kuriboh) {
        const use = await this.agents[player].confirm(
          `即将受到 ${amount} 点战斗伤害——舍弃「栗子球」使伤害变为 0？`, kuriboh, { damage: amount });
        if (use) {
          await this.emit({ type: 'kuriboh', player, card: kuriboh });
          await this.toGrave([kuriboh]);
          await this.emit({ type: 'log', text: `${pl.name} 的栗子球挡下了全部伤害！` });
          return;
        }
      }
    }
    const pl = this.p(player);
    pl.lp = Math.max(0, pl.lp - amount);
    await this.emit({ type: 'damage', player, amount, kind });
    await this.emit({ type: 'lpChange', player, lp: pl.lp });
    if (pl.lp <= 0) await this.endDuel((1 - player) as PlayerId, `${pl.name} 的基本分归零`);
  }

  async endDuel(winner: PlayerId, reason: string) {
    if (this.state.over) return;
    this.state.over = true;
    this.state.winner = winner;
    this.state.winReason = reason;
    await this.emit({ type: 'gameOver', winner, reason });
  }

  // ---------- 决斗主循环 ----------
  async run(maxTurns = 200) {
    // 起手 5 张
    for (const id of [0, 1] as PlayerId[]) {
      for (let i = 0; i < 5; i++) await this.drawCard(id, true);
    }
    await this.emit({ type: 'duelStart', state: this.state });
    while (!this.state.over) {
      if (this.state.turnCount >= maxTurns) {
        // 保险：超长对局按 LP 判胜
        const [a, b] = this.state.players;
        await this.endDuel(a.lp >= b.lp ? 0 : 1, '回合数达上限，按基本分判定');
        return;
      }
      await this.runTurn();
    }
  }

  async drawCard(id: PlayerId, silent = false): Promise<CardInst | null> {
    const pl = this.p(id);
    const card = pl.deck.pop();
    if (!card) {
      await this.endDuel((1 - id) as PlayerId, `${pl.name} 卡组耗尽`);
      return null;
    }
    card.location = 'hand';
    pl.hand.push(card);
    if (!silent) await this.emit({ type: 'draw', player: id, card });
    // 死之卡组破坏病毒：抽到攻击力 1500 以上怪兽即破坏
    if (pl.crushVirusTurns > 0 && card.def.kind === 'monster' && (card.def.atk ?? 0) >= 1500) {
      await this.emit({ type: 'log', text: `病毒侵蚀！${pl.name} 抽到的「${card.def.name}」被破坏！` });
      await this.toGrave([card]);
    }
    return card;
  }

  async runTurn() {
    const s = this.state;
    s.turnCount++;
    const id = s.turnPlayer;
    const pl = this.p(id);
    pl.normalSummoned = false;
    for (const m of this.fieldMonsters(id)) {
      m.hasAttacked = false;
      m.changedPosition = false;
    }
    await this.emit({ type: 'turnStart', player: id, turn: s.turnCount });

    // 抽牌阶段
    await this.setPhase('draw');
    await this.drawCard(id);
    if (s.over) return;

    // 准备阶段：死之卡组破坏病毒倒数（抽牌判定在抽牌阶段已完成）
    await this.setPhase('standby');
    if (pl.crushVirusTurns > 0) pl.crushVirusTurns--;

    // 主要阶段 1
    await this.setPhase('main1');
    const wentBattle = await this.mainPhase(id, true);
    if (s.over) return;

    if (wentBattle) {
      await this.setPhase('battle');
      const wantMain2 = await this.battlePhase(id);
      if (s.over) return;
      if (wantMain2) {
        await this.setPhase('main2');
        await this.mainPhase(id, false);
        if (s.over) return;
      }
    }

    await this.setPhase('end');
    // 光之护封剑：在被封锁方的回合结束时倒数，封满 3 个回合
    if (pl.attackLockTurns > 0) {
      pl.attackLockTurns--;
      if (pl.attackLockTurns === 0) {
        for (const pid of [0, 1] as PlayerId[]) {
          const swords = this.fieldSpellTraps(pid).find(st => st.def.effectId === 'swords' && st.faceUp);
          if (swords) await this.destroyCards([swords], 'effect');
        }
        await this.emit({ type: 'log', text: '光之护封剑的封锁解除了！' });
      }
    }
    s.turnPlayer = (1 - id) as PlayerId;
  }

  async setPhase(phase: Phase) {
    this.state.phase = phase;
    await this.emit({ type: 'phase', phase, player: this.state.turnPlayer });
  }

  // ---------- 主阶段 ----------
  /** 返回是否进入战斗阶段 */
  async mainPhase(id: PlayerId, allowBattle: boolean): Promise<boolean> {
    const s = this.state;
    let guard = 0;
    for (;;) {
      if (s.over) return false;
      if (++guard > 200) return false; // 防卡死保险
      const actions = this.legalMainActions(id, allowBattle);
      const act = await this.agents[id].chooseMain(s, actions);
      switch (act.kind) {
        case 'endTurn': return false;
        case 'toBattle': return true;
        case 'toMain2': return false;
        case 'summon': await this.normalSummon(id, act.card); break;
        case 'setMonster': await this.setMonster(id, act.card); break;
        case 'tributeSummon': await this.tributeSummon(id, act.card, act.tributesNeeded); break;
        case 'activateSpell': await this.activateSpell(id, act.card); break;
        case 'setSpellTrap': await this.setSpellTrap(id, act.card); break;
        case 'activateSetCard': await this.activateSetCard(id, act.card); break;
        case 'changePosition': await this.changePosition(act.card); break;
        case 'flipSummon': await this.flipSummon(act.card); break;
      }
    }
  }

  legalMainActions(id: PlayerId, allowBattle: boolean): MainAction[] {
    const s = this.state;
    const pl = this.p(id);
    const acts: MainAction[] = [];
    const hasZone = this.freeMonsterZone(id) >= 0;
    const hasSpellZone = this.freeSpellZone(id) >= 0;

    for (const c of pl.hand) {
      if (c.def.kind === 'monster' && c.def.monsterKind !== 'fusion') {
        const lv = c.def.level ?? 1;
        if (!pl.normalSummoned && c.def.monsterKind !== 'ritual') {
          if (lv <= 4 && hasZone) {
            acts.push({ kind: 'summon', card: c });
            acts.push({ kind: 'setMonster', card: c });
          } else if (lv >= 5) {
            const need = this.tributesNeededFor(c);
            if (this.tributeCapacity(id, c) >= need) {
              acts.push({ kind: 'tributeSummon', card: c, tributesNeeded: need });
            }
          }
        }
      } else if (c.def.kind === 'spell') {
        if (this.canActivateSpell(id, c)) acts.push({ kind: 'activateSpell', card: c });
        if (hasSpellZone) acts.push({ kind: 'setSpellTrap', card: c });
      } else if (c.def.kind === 'trap') {
        if (hasSpellZone) acts.push({ kind: 'setSpellTrap', card: c });
      }
    }
    // 已盖放的魔法（自己回合可翻开发动）/ 主阶段可发动的陷阱（破坏轮/六芒星/病毒）
    for (const st of this.fieldSpellTraps(id)) {
      if (!st.faceUp && getSetCardActivatable(this, id, st, 'main')) {
        acts.push({ kind: 'activateSetCard', card: st });
      }
    }
    // 表示形式变更 / 反转召唤
    for (const m of this.fieldMonsters(id)) {
      if (m.summonedTurn === s.turnCount || m.changedPosition || m.hasAttacked) continue;
      if (m.spellboundBy !== null) continue;
      if (!m.faceUp) acts.push({ kind: 'flipSummon', card: m });
      else acts.push({ kind: 'changePosition', card: m });
    }
    if (allowBattle && this.canEnterBattle(id)) acts.push({ kind: 'toBattle' });
    acts.push({ kind: 'endTurn' });
    return acts;
  }

  canEnterBattle(id: PlayerId): boolean {
    // 先攻第 1 回合不能攻击
    if (this.state.turnCount === 1) return false;
    if (this.p(id).attackLockTurns > 0) return false;
    return this.fieldMonsters(id).some(m => this.canAttackWith(m));
  }

  canAttackWith(m: CardInst): boolean {
    return m.faceUp && m.position === 'atk' && !m.hasAttacked && m.spellboundBy === null;
  }

  tributesNeededFor(c: CardInst): number {
    const lv = c.def.level ?? 1;
    return lv >= 7 ? 2 : 1;
  }

  /** 计入凯撒海马算 2 只的祭品容量 */
  tributeCapacity(id: PlayerId, forCard: CardInst): number {
    let cap = 0;
    for (const m of this.fieldMonsters(id)) {
      if (m.faceUp && m.def.effectId === 'kaiser_sea_horse' && forCard.def.attribute === '光') cap += 2;
      else cap += 1;
    }
    return cap;
  }

  canActivateSpell(id: PlayerId, c: CardInst): boolean {
    const eff = EFFECTS[c.def.effectId ?? ''];
    if (!eff) return false;
    return eff.canActivate(this, id, c);
  }

  // ---------- 召唤 ----------
  async normalSummon(id: PlayerId, card: CardInst, how: 'normal' | 'tribute' = 'normal', tributes: CardInst[] = []) {
    const pl = this.p(id);
    const zone = this.freeMonsterZone(id);
    if (zone < 0) return;
    // 选择表示形式
    const posChoice = await this.agents[id].choose(
      { type: 'position', prompt: `以什么表示形式召唤「${card.def.name}」？`, card, purpose: 'summon_position' },
      [{ label: '攻击表示', value: 'atk' }, { label: '守备表示', value: 'def' }], false);
    const pos = (posChoice?.[0]?.value ?? 'atk') as 'atk' | 'def';
    pl.hand.splice(pl.hand.indexOf(card), 1);
    card.location = 'monster';
    card.zone = zone;
    card.position = pos;
    card.faceUp = true;
    card.summonedTurn = this.state.turnCount;
    pl.monsters[zone] = card;
    pl.normalSummoned = true;
    await this.emit({ type: 'summon', card, how, tributes: tributes.length ? tributes : undefined });
  }

  async setMonster(id: PlayerId, card: CardInst) {
    const pl = this.p(id);
    const zone = this.freeMonsterZone(id);
    if (zone < 0) return;
    pl.hand.splice(pl.hand.indexOf(card), 1);
    card.location = 'monster';
    card.zone = zone;
    card.position = 'def';
    card.faceUp = false;
    card.summonedTurn = this.state.turnCount;
    pl.monsters[zone] = card;
    pl.normalSummoned = true;
    await this.emit({ type: 'setMonster', card });
  }

  async tributeSummon(id: PlayerId, card: CardInst, needed: number) {
    const pl = this.p(id);
    const options: Choice[] = this.fieldMonsters(id).map(m => ({
      label: `${m.faceUp ? m.def.name : '里侧怪兽'}`, card: m,
      value: (m.faceUp && m.def.effectId === 'kaiser_sea_horse' && card.def.attribute === '光') ? 2 : 1,
    }));
    // 选择祭品（允许凯撒海马 1 只顶 2）
    const picked = await this.agents[id].choose(
      { type: 'tribute', prompt: `选择 ${needed} 只祭品来召唤「${card.def.name}」`, min: 1, max: needed, card, purpose: 'tribute_summon' },
      options, true);
    if (!picked) return;
    const capacity = picked.reduce((a, c) => a + Number(c.value ?? 1), 0);
    if (capacity < needed) return;
    const tributes = picked.map(c => c.card!) ;
    await this.emit({ type: 'log', text: `${pl.name} 解放了 ${tributes.map(t => t.faceUp ? `「${t.def.name}」` : '里侧怪兽').join('、')}！` });
    await this.toGrave(tributes);
    await this.normalSummon(id, card, 'tribute', tributes);
  }

  async flipSummon(card: CardInst) {
    card.faceUp = true;
    card.position = 'atk';
    card.changedPosition = true;
    await this.emit({ type: 'flip', card, byAttack: false });
  }

  async changePosition(card: CardInst) {
    card.position = card.position === 'atk' ? 'def' : 'atk';
    card.changedPosition = true;
    await this.emit({ type: 'positionChange', card });
  }

  /** 特殊召唤（苏生/横笛/融合/仪式共用落场逻辑） */
  async specialSummon(id: PlayerId, card: CardInst, how: 'special' | 'fusion' | 'ritual', pos: 'atk' | 'def' = 'atk') {
    const pl = this.p(id);
    const zone = this.freeMonsterZone(id);
    if (zone < 0) return false;
    // 从原位置移除
    const hi = pl.hand.indexOf(card);
    if (hi >= 0) pl.hand.splice(hi, 1);
    const gi = pl.grave.indexOf(card);
    if (gi >= 0) pl.grave.splice(gi, 1);
    const oppPl = this.opp(id);
    const ogi = oppPl.grave.indexOf(card);
    if (ogi >= 0) oppPl.grave.splice(ogi, 1);
    const ei = pl.extra.indexOf(card);
    if (ei >= 0) pl.extra.splice(ei, 1);
    card.location = 'monster';
    card.zone = zone;
    card.position = pos;
    card.faceUp = true;
    card.summonedTurn = this.state.turnCount;
    card.spellboundBy = null;
    card.hasAttacked = false;
    pl.monsters[zone] = card;
    await this.emit({ type: 'summon', card, how });
    return true;
  }

  // ---------- 魔法/陷阱 ----------
  async activateSpell(id: PlayerId, card: CardInst) {
    const pl = this.p(id);
    const eff = EFFECTS[card.def.effectId ?? ''];
    if (!eff) return;
    pl.hand.splice(pl.hand.indexOf(card), 1);
    card.location = 'spellTrap';
    card.faceUp = true;
    await this.emit({ type: 'activateSpell', card });
    const result = await eff.activate(this, id, card);
    if (result === 'cancel') {
      // 选择目标时取消 → 卡回到手牌
      card.location = 'hand';
      card.faceUp = false;
      pl.hand.push(card);
      await this.emit({ type: 'cancelActivate', card });
      return;
    }
    if (result === 'grave') {
      card.location = 'grave';
      pl.grave.push(card);
      await this.emit({ type: 'toGrave', cards: [card] });
    } else {
      // 永续（光之护封剑）：占用魔陷格
      const zone = this.freeSpellZone(id);
      if (zone >= 0) { card.zone = zone; pl.spellTraps[zone] = card; }
    }
  }

  async setSpellTrap(id: PlayerId, card: CardInst) {
    const pl = this.p(id);
    const zone = this.freeSpellZone(id);
    if (zone < 0) return;
    pl.hand.splice(pl.hand.indexOf(card), 1);
    card.location = 'spellTrap';
    card.zone = zone;
    card.faceUp = false;
    card.setTurn = this.state.turnCount;
    pl.spellTraps[zone] = card;
    await this.emit({ type: 'setSpellTrap', card });
  }

  /** 发动已盖放的魔/陷（自己主阶段） */
  async activateSetCard(id: PlayerId, card: CardInst) {
    const eff = EFFECTS[card.def.effectId ?? ''];
    if (!eff) return;
    card.faceUp = true;
    await this.emit({ type: card.def.kind === 'trap' ? 'activateTrap' : 'activateSpell', card });
    const result = await eff.activate(this, id, card);
    if (result === 'cancel') {
      card.faceUp = false;
      await this.emit({ type: 'cancelActivate', card });
      return;
    }
    if (result === 'grave') {
      this.removeFromField(card);
      card.location = 'grave';
      this.p(id).grave.push(card);
      await this.emit({ type: 'toGrave', cards: [card] });
    }
    // 'field'：留在原格（六芒星等）
  }

  // ---------- 战斗阶段 ----------
  /** 返回是否进入主阶段 2 */
  async battlePhase(id: PlayerId): Promise<boolean> {
    const s = this.state;
    for (;;) {
      if (s.over) return false;
      const acts: BattleAction[] = [];
      const oppMonsters = this.fieldMonsters((1 - id) as PlayerId);
      for (const m of this.fieldMonsters(id)) {
        if (!this.canAttackWith(m)) continue;
        if (oppMonsters.length === 0) {
          acts.push({ kind: 'attack', attacker: m, target: null });
        } else {
          for (const t of oppMonsters) acts.push({ kind: 'attack', attacker: m, target: t });
        }
      }
      acts.push({ kind: 'toMain2' });
      acts.push({ kind: 'endTurn' });
      const act = await this.agents[id].chooseBattle(s, acts);
      if (act.kind === 'toMain2') return true;
      if (act.kind === 'endTurn') return false;
      const ended = await this.resolveAttack(id, act.attacker, act.target);
      if (ended) return false; // 攻击的无力化：战斗阶段直接结束
    }
  }

  /** 处理一次攻击。返回 true 表示战斗阶段被强制结束 */
  async resolveAttack(id: PlayerId, attacker: CardInst, target: CardInst | null): Promise<boolean> {
    const oppId = (1 - id) as PlayerId;
    attacker.hasAttacked = true;
    await this.emit({ type: 'attackDeclare', attacker, target });

    // —— 攻击宣言时点：对方陷阱响应窗口 ——
    const trap = await this.askAttackResponseTrap(oppId, attacker);
    if (trap) {
      const effId = trap.def.effectId;
      if (effId === 'mirror_force') {
        await this.activateTrapCard(oppId, trap);
        const targets = this.fieldMonsters(id).filter(m => m.faceUp && m.position === 'atk');
        await this.emit({ type: 'attackNegated', attacker, reason: '圣防护罩 -反射镜力-' });
        await this.destroyCards(targets, 'effect');
        return false;
      }
      if (effId === 'magic_cylinder') {
        await this.activateTrapCard(oppId, trap);
        await this.emit({ type: 'attackNegated', attacker, reason: '魔法筒' });
        await this.damage(id, this.getAtk(attacker), 'effect');
        return false;
      }
      if (effId === 'negate_attack') {
        await this.activateTrapCard(oppId, trap);
        await this.emit({ type: 'attackNegated', attacker, reason: '攻击的无力化' });
        return true;
      }
      if (effId === 'spellbinding') {
        await this.activateTrapCard(oppId, trap, true);
        if (this.canTarget(attacker)) {
          attacker.spellboundBy = trap.uid;
          trap.bindingTarget = attacker.uid;
          await this.emit({ type: 'attackNegated', attacker, reason: '六芒星的诅咒' });
          await this.emit({ type: 'effect', card: trap, text: `「${attacker.def.name}」被六芒星封印了！` });
          return false;
        }
      }
      if (effId === 'ring_of_destruction') {
        await this.activateTrapCard(oppId, trap);
        if (this.canTarget(attacker)) {
          const atkVal = this.getAtk(attacker);
          await this.emit({ type: 'effect', card: trap, text: `破坏轮套上了「${attacker.def.name}」！` });
          await this.destroyCards([attacker], 'effect');
          await this.damage(id, atkVal, 'effect');
          if (!this.state.over) await this.damage(oppId, atkVal, 'effect');
          return false;
        }
      }
    }

    // 攻击对象在响应中已离场 → 攻击中断（简化：重新选择）
    if (target && target.location !== 'monster') return false;
    if (attacker.location !== 'monster') return false;

    // —— 伤害计算 ——
    if (!target) {
      const dmg = this.getAtk(attacker);
      await this.emit({ type: 'battle', attacker, target: null, destroyed: [], damage: { player: oppId, amount: dmg } });
      await this.damage(oppId, dmg, 'battle');
      return false;
    }

    // 里侧守备：翻开
    if (!target.faceUp) {
      target.faceUp = true;
      await this.emit({ type: 'flip', card: target, byAttack: true });
    }

    const atkA = this.getAtk(attacker);
    if (target.position === 'atk') {
      const atkB = this.getAtk(target);
      if (atkA > atkB) {
        const dmg = atkA - atkB;
        await this.emit({ type: 'battle', attacker, target, destroyed: [target], damage: { player: oppId, amount: dmg } });
        await this.destroyCards([target], 'battle');
        await this.damage(oppId, dmg, 'battle');
      } else if (atkA < atkB) {
        const dmg = atkB - atkA;
        await this.emit({ type: 'battle', attacker, target, destroyed: [attacker], damage: { player: id, amount: dmg } });
        await this.destroyCards([attacker], 'battle');
        await this.damage(id, dmg, 'battle');
      } else {
        await this.emit({ type: 'battle', attacker, target, destroyed: [attacker, target], damage: null });
        await this.destroyCards([attacker, target], 'battle');
      }
    } else {
      const defB = this.getDef(target);
      if (atkA > defB) {
        await this.emit({ type: 'battle', attacker, target, destroyed: [target], damage: null });
        await this.destroyCards([target], 'battle');
      } else if (atkA < defB) {
        const dmg = defB - atkA;
        await this.emit({ type: 'battle', attacker, target, destroyed: [], damage: { player: id, amount: dmg } });
        await this.damage(id, dmg, 'battle');
      } else {
        await this.emit({ type: 'battle', attacker, target, destroyed: [], damage: null });
      }
    }
    return false;
  }

  /** 询问防御方是否发动攻击响应陷阱 */
  async askAttackResponseTrap(oppId: PlayerId, attacker: CardInst): Promise<CardInst | null> {
    const usable = this.fieldSpellTraps(oppId).filter(st =>
      !st.faceUp && getSetCardActivatable(this, oppId, st, 'attack'));
    for (const trap of usable) {
      const yes = await this.agents[oppId].confirm(
        `对方「${attacker.def.name}」攻击宣言——发动陷阱「${trap.def.name}」？`, trap, { attacker });
      if (yes) return trap;
    }
    return null;
  }

  /** 陷阱翻开发动（keepOnField 用于六芒星这类留场陷阱） */
  async activateTrapCard(id: PlayerId, trap: CardInst, keepOnField = false) {
    trap.faceUp = true;
    await this.emit({ type: 'activateTrap', card: trap });
    if (!keepOnField) {
      this.removeFromField(trap);
      trap.location = 'grave';
      this.p(id).grave.push(trap);
      await this.emit({ type: 'toGrave', cards: [trap] });
    }
  }
}
