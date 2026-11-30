// ============================================================
// 卡牌效果实现 —— 每张动漫经典卡的具体逻辑
// activate 返回：'grave' 发动完成进墓地 / 'field' 留场（永续）/ 'cancel' 取消发动
// ============================================================
import { CARDS } from '../data/cards';
import type { Duel } from './duel';
import type { CardInst, Choice, PlayerId } from './types';
import { hasStatus, setStatus, statusValue } from './status';

export type EffectResult = 'grave' | 'field' | 'cancel';

/** 攻击宣言窗口的结算结果：
 *  ended   = 战斗阶段被强制结束（攻击的无力化）
 *  negated = 本次攻击已被无效化，结算完毕
 *  fizzle  = 陷阱已发动但未生效（如对象受龙之统治者保护），攻击照常结算 */
export type AttackResponse = 'ended' | 'negated' | 'fizzle';

export interface EffectImpl {
  canActivate(duel: Duel, id: PlayerId, card: CardInst): boolean;
  activate(duel: Duel, id: PlayerId, card: CardInst): Promise<EffectResult>;
  /** 盖放陷阱可响应的窗口（取代原 ATTACK/MAIN_WINDOW_TRAPS 硬编码集合） */
  windows?: ('main' | 'attack')[];
  /** 攻击宣言窗口：防守方陷阱经确认后在此结算 */
  onAttackDeclared?(duel: Duel, defenderId: PlayerId, trap: CardInst, attacker: CardInst): Promise<AttackResponse>;
  /** 战斗伤害窗口（手牌触发）：返回 true = 本次伤害被无效化 */
  onBattleDamage?(duel: Duel, player: PlayerId, card: CardInst, amount: number): Promise<boolean>;
}

// ---------- 融合素材匹配 ----------
/** 检查额外卡组中某融合怪的素材是否可由 手牌+自己场上 满足 */
export function fusionMaterialsAvailable(duel: Duel, id: PlayerId, fusionDef: number[]): CardInst[] | null {
  const pool = [...duel.p(id).hand, ...duel.fieldMonsters(id)]
    .filter(c => c.def.kind === 'monster');
  const picked: CardInst[] = [];
  const used = new Set<number>();
  for (const matId of fusionDef) {
    const found = pool.find(c => c.def.id === matId && !used.has(c.uid));
    if (!found) return null;
    used.add(found.uid);
    picked.push(found);
  }
  return picked;
}

export function availableFusions(duel: Duel, id: PlayerId): { fusion: CardInst; materials: CardInst[] }[] {
  const out: { fusion: CardInst; materials: CardInst[] }[] = [];
  if (duel.freeMonsterZone(id) < 0) return out;
  for (const f of duel.p(id).extra) {
    const mats = f.def.fusionMaterials;
    if (!mats) continue;
    const picked = fusionMaterialsAvailable(duel, id, mats);
    if (picked) out.push({ fusion: f, materials: picked });
  }
  return out;
}

// ---------- 效果表 ----------
export const EFFECTS: Record<string, EffectImpl> = {

  // 融合
  polymerization: {
    canActivate: (duel, id) => availableFusions(duel, id).length > 0,
    activate: async (duel, id) => {
      const fusions = availableFusions(duel, id);
      let pick = fusions[0];
      if (fusions.length > 1) {
        const choice = await duel.agents[id].choose(
          { type: 'fusionPick', prompt: '融合召唤哪只怪兽？' },
          fusions.map(f => ({ label: f.fusion.def.name, card: f.fusion })), true);
        if (!choice) return 'cancel';
        pick = fusions.find(f => f.fusion.uid === choice[0].card!.uid)!;
      }
      await duel.emit({ type: 'fusionStart', materials: pick.materials, result: pick.fusion });
      await duel.toGrave(pick.materials);
      await duel.specialSummon(id, pick.fusion, 'fusion', 'atk');
      return 'grave';
    },
  },

  // 死者苏生
  monster_reborn: {
    canActivate: (duel, id) => {
      if (duel.freeMonsterZone(id) < 0) return false;
      return [...duel.p(id).grave, ...duel.opp(id).grave].some(c => c.def.kind === 'monster');
    },
    activate: async (duel, id) => {
      const candidates = [...duel.p(id).grave, ...duel.opp(id).grave]
        .filter(c => c.def.kind === 'monster');
      const choice = await duel.agents[id].choose(
        { type: 'target', prompt: '复活哪只怪兽？', purpose: 'monster_reborn' },
        candidates.map(c => ({
          label: `${c.def.name}（${c.owner === id ? '我方' : '对方'}墓地 ATK${c.def.atk}）`, card: c,
        })), true);
      if (!choice) return 'cancel';
      const target = choice[0].card!;
      const from = target.owner;
      target.owner = id; // 苏生到自己场上（控制权转移）
      await duel.emit({ type: 'reborn', card: target, from });
      await duel.specialSummon(id, target, 'special', 'atk');
      return 'grave';
    },
  },

  // 黑洞
  dark_hole: {
    canActivate: (duel) => duel.allFieldMonsters().length > 0,
    activate: async (duel, id, card) => {
      const all = duel.allFieldMonsters();
      await duel.emit({ type: 'effect', card, text: '黑洞吞噬了场上的一切！' });
      await duel.destroyCards(all, 'effect');
      return 'grave';
    },
  },

  // 光之护封剑
  swords: {
    canActivate: (duel, id) => duel.freeSpellZone(id) >= 0 && statusValue(duel.opp(id), 'attackLock') === 0,
    activate: async (duel, id, card) => {
      const opp = duel.opp(id);
      setStatus(opp, { id: 'attackLock', value: 3 });
      // 动漫效果：圣光照出对方里侧怪兽
      for (const m of duel.fieldMonsters(opp.id)) {
        if (!m.faceUp) {
          m.faceUp = true;
          await duel.emit({ type: 'flip', card: m, byAttack: false });
        }
      }
      await duel.emit({ type: 'effect', card, text: `圣光之剑封锁了 ${opp.name} 的攻击（3 回合）！` });
      return 'field'; // 留在场上
    },
  },

  // 旋风 / 魔法除去
  mst: {
    canActivate: (duel, id) => [...duel.fieldSpellTraps(0), ...duel.fieldSpellTraps(1)].length > 0,
    activate: async (duel, id, card) => {
      const targets = [...duel.fieldSpellTraps(0), ...duel.fieldSpellTraps(1)]
        .filter(c => c.uid !== card.uid);
      if (!targets.length) return 'cancel';
      const choice = await duel.agents[id].choose(
        { type: 'target', prompt: '破坏哪张魔法·陷阱？', purpose: 'mst' },
        targets.map(c => ({
          label: c.faceUp ? c.def.name : `${c.owner === id ? '我方' : '对方'}的盖卡`, card: c,
        })), true);
      if (!choice) return 'cancel';
      await duel.destroyCards([choice[0].card!], 'effect');
      return 'grave';
    },
  },
  de_spell: {
    canActivate: (duel, id) => EFFECTS.mst.canActivate(duel, id, null as any),
    activate: (duel, id, card) => EFFECTS.mst.activate(duel, id, card),
  },

  // 千本刀
  thousand_knives: {
    canActivate: (duel, id) =>
      duel.fieldMonsters(id).some(m => m.faceUp && m.def.id === 46986414) &&
      duel.fieldMonsters((1 - id) as PlayerId).some(m => duel.canTarget(m)),
    activate: async (duel, id, card) => {
      const targets = duel.fieldMonsters((1 - id) as PlayerId).filter(m => duel.canTarget(m));
      const choice = await duel.agents[id].choose(
        { type: 'target', prompt: '千本刀刺向哪只怪兽？', purpose: 'destroy_monster' },
        targets.map(c => ({ label: c.faceUp ? c.def.name : '里侧怪兽', card: c })), true);
      if (!choice) return 'cancel';
      await duel.emit({ type: 'effect', card, text: '千本魔刀，贯穿吧！' });
      await duel.destroyCards([choice[0].card!], 'effect');
      return 'grave';
    },
  },

  // 强欲之壶
  pot_of_greed: {
    canActivate: (duel, id) => duel.p(id).deck.length >= 2,
    activate: async (duel, id, card) => {
      await duel.emit({ type: 'effect', card, text: '从卡组抽 2 张卡！' });
      await duel.drawCard(id);
      await duel.drawCard(id);
      return 'grave';
    },
  },

  // 混沌之仪式
  ritual_chaos: {
    canActivate: (duel, id) => {
      const pl = duel.p(id);
      const soldier = pl.hand.find(c => c.def.id === 5405694);
      if (!soldier || duel.freeMonsterZone(id) < 0) return false;
      const pool = [...pl.hand.filter(c => c.def.kind === 'monster' && c.uid !== soldier.uid), ...duel.fieldMonsters(id)];
      const totalLv = pool.reduce((a, c) => a + (c.def.level ?? 0), 0);
      return totalLv >= 8;
    },
    activate: async (duel, id, card) => {
      const pl = duel.p(id);
      const soldier = pl.hand.find(c => c.def.id === 5405694)!;
      const pool = [...pl.hand.filter(c => c.def.kind === 'monster' && c.uid !== soldier.uid), ...duel.fieldMonsters(id)];
      const choice = await duel.agents[id].choose(
        { type: 'tribute', prompt: '解放合计等级 8 以上的怪兽（仪式祭品）', min: 1, max: 3, purpose: 'ritual' },
        pool.map(c => ({ label: `${c.def.name}（★${c.def.level}）`, card: c, value: c.def.level })), true);
      if (!choice) return 'cancel';
      const totalLv = choice.reduce((a, c) => a + Number(c.value ?? 0), 0);
      if (totalLv < 8) return 'cancel';
      const tributes = choice.map(c => c.card!);
      await duel.emit({ type: 'ritualStart', tributes, result: soldier });
      await duel.toGrave(tributes);
      await duel.specialSummon(id, soldier, 'ritual', 'atk');
      return 'grave';
    },
  },

  // 龙之呼唤横笛
  flute_of_dragon: {
    canActivate: (duel, id) =>
      duel.fieldMonsters(id).some(m => m.faceUp && m.def.effectId === 'lord_of_d') &&
      duel.p(id).hand.some(c => c.def.kind === 'monster' && c.def.race === '龙') &&
      duel.freeMonsterZone(id) >= 0,
    activate: async (duel, id, card) => {
      const dragons = duel.p(id).hand.filter(c => c.def.kind === 'monster' && c.def.race === '龙');
      const choice = await duel.agents[id].choose(
        { type: 'target', prompt: '横笛响起——从手牌特殊召唤最多 2 只龙族！', min: 1, max: 2, purpose: 'flute' },
        dragons.map(c => ({ label: `${c.def.name}（ATK${c.def.atk}）`, card: c })), true);
      if (!choice) return 'cancel';
      await duel.emit({ type: 'effect', card, text: '龙之呼唤横笛响彻决斗场！' });
      for (const ch of choice.slice(0, 2)) {
        if (duel.freeMonsterZone(id) < 0) break;
        await duel.specialSummon(id, ch.card!, 'special', 'atk');
      }
      return 'grave';
    },
  },

  // 敌人控制器
  enemy_controller: {
    canActivate: (duel, id) =>
      duel.fieldMonsters((1 - id) as PlayerId).some(m => m.faceUp && duel.canTarget(m)),
    activate: async (duel, id, card) => {
      const targets = duel.fieldMonsters((1 - id) as PlayerId).filter(m => m.faceUp && duel.canTarget(m));
      const choice = await duel.agents[id].choose(
        { type: 'target', prompt: '变更哪只对方怪兽的表示形式？', purpose: 'enemy_controller' },
        targets.map(c => ({ label: `${c.def.name}（${c.position === 'atk' ? '攻击' : '守备'}表示）`, card: c })), true);
      if (!choice) return 'cancel';
      const t = choice[0].card!;
      t.position = t.position === 'atk' ? 'def' : 'atk';
      await duel.emit({ type: 'effect', card, text: `敌人控制器！「${t.def.name}」表示形式被强制变更！` });
      await duel.emit({ type: 'positionChange', card: t });
      return 'grave';
    },
  },

  // ---------- 陷阱（windows = 盖放发动窗口；onAttackDeclared = 攻击宣言结算） ----------
  mirror_force: {
    canActivate: () => true, // 时点由攻击响应窗口控制
    activate: async () => 'grave',
    windows: ['attack'],
    async onAttackDeclared(duel, defenderId, trap, attacker) {
      await duel.activateTrapCard(defenderId, trap);
      const targets = duel.fieldMonsters(attacker.owner).filter(m => m.faceUp && m.position === 'atk');
      await duel.emit({ type: 'attackNegated', attacker, reason: '圣防护罩 -反射镜力-' });
      await duel.destroyCards(targets, 'effect');
      return 'negated';
    },
  },
  magic_cylinder: {
    canActivate: () => true,
    activate: async () => 'grave',
    windows: ['attack'],
    async onAttackDeclared(duel, defenderId, trap, attacker) {
      await duel.activateTrapCard(defenderId, trap);
      await duel.emit({ type: 'attackNegated', attacker, reason: '魔法筒' });
      await duel.damage(attacker.owner, duel.getAtk(attacker), 'effect');
      return 'negated';
    },
  },
  negate_attack: {
    canActivate: () => true,
    activate: async () => 'grave',
    windows: ['attack'],
    async onAttackDeclared(duel, defenderId, trap, attacker) {
      await duel.activateTrapCard(defenderId, trap);
      await duel.emit({ type: 'attackNegated', attacker, reason: '攻击的无力化' });
      return 'ended';
    },
  },

  // 六芒星的诅咒（主阶段也可对表侧怪兽发动）
  spellbinding: {
    canActivate: (duel, id) =>
      duel.fieldMonsters((1 - id) as PlayerId).some(m => m.faceUp && !hasStatus(m, 'sealed') && duel.canTarget(m)),
    activate: async (duel, id, card) => {
      const targets = duel.fieldMonsters((1 - id) as PlayerId)
        .filter(m => m.faceUp && !hasStatus(m, 'sealed') && duel.canTarget(m));
      if (!targets.length) return 'cancel';
      const choice = await duel.agents[id].choose(
        { type: 'target', prompt: '六芒星封印哪只怪兽？', purpose: 'spellbinding' },
        targets.map(c => ({ label: c.def.name, card: c })), true);
      if (!choice) return 'cancel';
      const t = choice[0].card!;
      setStatus(t, { id: 'sealed', sourceUid: card.uid });
      setStatus(card, { id: 'binding', refUid: t.uid });
      await duel.emit({ type: 'effect', card, text: `「${t.def.name}」被六芒星的诅咒封印，无法行动！` });
      return 'field'; // 留场
    },
    windows: ['attack', 'main'],
    async onAttackDeclared(duel, defenderId, trap, attacker) {
      await duel.activateTrapCard(defenderId, trap, true);
      if (duel.canTarget(attacker)) {
        setStatus(attacker, { id: 'sealed', sourceUid: trap.uid });
        setStatus(trap, { id: 'binding', refUid: attacker.uid });
        await duel.emit({ type: 'attackNegated', attacker, reason: '六芒星的诅咒' });
        await duel.emit({ type: 'effect', card: trap, text: `「${attacker.def.name}」被六芒星封印了！` });
        return 'negated';
      }
      return 'fizzle';
    },
  },

  // 破坏轮（主阶段发动版）
  ring_of_destruction: {
    canActivate: (duel, id) =>
      duel.allFieldMonsters().some(m => m.faceUp && duel.canTarget(m)),
    activate: async (duel, id, card) => {
      const targets = duel.allFieldMonsters().filter(m => m.faceUp && duel.canTarget(m));
      const choice = await duel.agents[id].choose(
        { type: 'target', prompt: '破坏轮套在哪只怪兽上？', purpose: 'ring' },
        targets.map(c => ({ label: `${c.owner === id ? '我方' : '对方'}「${c.def.name}」ATK${duel.getAtk(c)}`, card: c })), true);
      if (!choice) return 'cancel';
      const t = choice[0].card!;
      const atkVal = duel.getAtk(t);
      await duel.emit({ type: 'effect', card, text: `破坏轮！「${t.def.name}」爆炸，双方各受 ${atkVal} 点伤害！` });
      await duel.destroyCards([t], 'effect');
      await duel.damage(id, atkVal, 'effect');
      if (!duel.state.over) await duel.damage((1 - id) as PlayerId, atkVal, 'effect');
      return 'grave';
    },
    windows: ['attack', 'main'],
    async onAttackDeclared(duel, defenderId, trap, attacker) {
      await duel.activateTrapCard(defenderId, trap);
      if (duel.canTarget(attacker)) {
        const atkVal = duel.getAtk(attacker);
        await duel.emit({ type: 'effect', card: trap, text: `破坏轮套上了「${attacker.def.name}」！` });
        await duel.destroyCards([attacker], 'effect');
        await duel.damage(attacker.owner, atkVal, 'effect');
        if (!duel.state.over) await duel.damage(defenderId, atkVal, 'effect');
        return 'negated';
      }
      return 'fizzle';
    },
  },

  // 死之卡组破坏病毒
  crush_card: {
    windows: ['main'],
    canActivate: (duel, id) =>
      duel.fieldMonsters(id).some(m => m.def.attribute === '暗' && (m.def.atk ?? 0) <= 1000),
    activate: async (duel, id, card) => {
      const sacrifices = duel.fieldMonsters(id)
        .filter(m => m.def.attribute === '暗' && (m.def.atk ?? 0) <= 1000);
      const choice = await duel.agents[id].choose(
        { type: 'tribute', prompt: '解放哪只暗属性怪兽散播病毒？', min: 1, max: 1, purpose: 'crush_card' },
        sacrifices.map(c => ({ label: c.def.name, card: c })), true);
      if (!choice) return 'cancel';
      const opp = duel.opp(id);
      await duel.emit({ type: 'effect', card, text: '死之卡组破坏病毒散播！攻击力 1500 以上的怪兽全部被侵蚀！' });
      await duel.toGrave([choice[0].card!]);
      // 场上
      const fieldVictims = duel.fieldMonsters(opp.id).filter(m => (m.def.atk ?? 0) >= 1500);
      if (fieldVictims.length) await duel.destroyCards(fieldVictims, 'effect');
      // 手牌
      const handVictims = opp.hand.filter(c => c.def.kind === 'monster' && (c.def.atk ?? 0) >= 1500);
      if (handVictims.length) {
        await duel.emit({ type: 'log', text: `${opp.name} 手牌中的 ${handVictims.map(c => `「${c.def.name}」`).join('、')} 被病毒破坏！` });
        await duel.toGrave(handVictims);
      }
      // 之后 3 回合抽到的也破坏
      setStatus(opp, { id: 'crushVirus', value: 3 });
      return 'grave';
    },
  },

  // 栗子球（手牌触发：受战斗伤害时舍弃使伤害变 0 —— 时点由 onBattleDamage 控制）
  kuriboh: {
    canActivate: () => false, // 非主动发动的魔陷
    activate: async () => 'grave',
    async onBattleDamage(duel, player, card, amount) {
      const use = await duel.agents[player].confirm(
        `即将受到 ${amount} 点战斗伤害——舍弃「${card.def.name}」使伤害变为 0？`, card, { damage: amount });
      if (!use) return false;
      await duel.emit({ type: 'trigger', player, card, effectId: card.def.effectId ?? '' });
      await duel.toGrave([card]);
      await duel.emit({ type: 'log', text: `${duel.p(player).name} 的${card.def.name}挡下了全部伤害！` });
      return true;
    },
  },
};

// ---------- 盖卡发动时机判定（窗口成员资格由各效果 windows 声明，取代硬编码集合） ----------
export function getSetCardActivatable(duel: Duel, id: PlayerId, card: CardInst, window: 'main' | 'attack'): boolean {
  const eff = EFFECTS[card.def.effectId ?? ''];
  if (!eff) return false;
  if (card.def.kind === 'trap') {
    // 陷阱盖放当回合不能发动
    if (card.setTurn === duel.state.turnCount && duel.state.turnPlayer === id) return false;
    return !!eff.windows?.includes(window) && eff.canActivate(duel, id, card);
  }
  // 盖放的魔法：自己主阶段可发动
  if (window === 'main') return eff.canActivate(duel, id, card);
  return false;
}
