// ============================================================
// 海马濑人 AI —— 青眼卡组出牌逻辑
// 风格：压制性强攻，优先展开青眼白龙 / 究极龙
// ============================================================
import type { Duel } from './duel';
import {
  type Agent, type BattleAction, type CardInst, type Choice, type ChooseContext,
  type ConfirmContext, type DuelState, type MainAction, type PlayerId,
} from './types';

export class KaibaAI implements Agent {
  constructor(private duel: () => Duel, private me: PlayerId) {}

  private d(): Duel { return this.duel(); }
  private myMonsters(): CardInst[] { return this.d().fieldMonsters(this.me); }
  private oppMonsters(): CardInst[] { return this.d().fieldMonsters((1 - this.me) as PlayerId); }

  /** 对方场上最大战斗数值（表侧） */
  private oppMaxPower(): number {
    let max = 0;
    for (const m of this.oppMonsters()) {
      if (!m.faceUp) { max = Math.max(max, 1800); continue; } // 里侧按威胁估计
      max = Math.max(max, m.position === 'atk' ? this.d().getAtk(m) : this.d().getDef(m));
    }
    return max;
  }

  // ---------- 主阶段 ----------
  async chooseMain(state: DuelState, actions: MainAction[]): Promise<MainAction> {
    const d = this.d();
    const find = (pred: (a: MainAction) => boolean) => actions.find(pred);

    // 1. 强欲之壶：有就发动
    const pot = find(a => (a.kind === 'activateSpell' || a.kind === 'activateSetCard') && a.card.def.effectId === 'pot_of_greed');
    if (pot) return pot;

    // 2. 融合出青眼究极龙
    const poly = find(a => a.kind === 'activateSpell' && a.card.def.effectId === 'polymerization');
    if (poly) return poly; // canActivate 已保证素材齐

    // 3. 龙之统治者 + 横笛连招：手上有横笛和青眼时先召统治者
    const flute = find(a => a.kind === 'activateSpell' && a.card.def.effectId === 'flute_of_dragon');
    if (flute) return flute;
    const lordSummon = find(a => a.kind === 'summon' && a.card.def.effectId === 'lord_of_d');
    if (lordSummon) {
      const hand = d.p(this.me).hand;
      const hasFlute = hand.some(c => c.def.effectId === 'flute_of_dragon');
      const hasDragon = hand.some(c => c.def.kind === 'monster' && c.def.race === '龙');
      if (hasFlute && hasDragon) return lordSummon;
    }

    // 4. 死者苏生：墓地里有 2500+ 的怪兽就复活
    const reborn = find(a => (a.kind === 'activateSpell' || a.kind === 'activateSetCard') && a.card.def.effectId === 'monster_reborn');
    if (reborn) {
      const best = [...d.p(0).grave, ...d.p(1).grave]
        .filter(c => c.def.kind === 'monster')
        .reduce((m, c) => Math.max(m, c.def.atk ?? 0), 0);
      if (best >= 2500) return reborn;
    }

    // 5. 祭品召唤（优先青眼白龙）
    const tributeActs = actions.filter(a => a.kind === 'tributeSummon') as Extract<MainAction, { kind: 'tributeSummon' }>[];
    if (tributeActs.length) {
      tributeActs.sort((a, b) => (b.card.def.atk ?? 0) - (a.card.def.atk ?? 0));
      const best = tributeActs[0];
      // 祭品数不超过场上低攻怪数量才划算——总是干，海马风格
      if ((best.card.def.atk ?? 0) >= 2200) return best;
    }

    // 6. 死之卡组破坏病毒：对方场上/手牌威胁大时发动
    const crush = find(a => a.kind === 'activateSetCard' && a.card.def.effectId === 'crush_card');
    if (crush && this.oppMaxPower() >= 1900) return crush;

    // 7. 黑洞：对方强于我方全部怪时清场
    const darkHole = find(a => (a.kind === 'activateSpell' || a.kind === 'activateSetCard') && a.card.def.effectId === 'dark_hole');
    if (darkHole) {
      const myMax = this.myMonsters().reduce((m, c) => Math.max(m, this.d().getAtk(c)), 0);
      const oppMax = this.oppMaxPower();
      if (oppMax >= 2500 && oppMax > myMax && this.oppMonsters().length >= this.myMonsters().length) return darkHole;
    }

    // 8. 敌人控制器：对方有打不过的攻表怪 → 掰成守备
    const ec = find(a => (a.kind === 'activateSpell' || a.kind === 'activateSetCard') && a.card.def.effectId === 'enemy_controller');
    if (ec) {
      const myMax = this.myMonsters().filter(m => m.position === 'atk').reduce((m, c) => Math.max(m, this.d().getAtk(c)), 0);
      const threat = this.oppMonsters().some(m => m.faceUp && m.position === 'atk' && this.d().getAtk(m) > myMax && this.d().getAtk(m) >= 2000);
      if (threat && myMax > 0) return ec;
    }

    // 9. 通常召唤最强的下级怪
    const summons = actions.filter(a => a.kind === 'summon') as Extract<MainAction, { kind: 'summon' }>[];
    if (summons.length) {
      summons.sort((a, b) => (b.card.def.atk ?? 0) - (a.card.def.atk ?? 0));
      const best = summons[0];
      const oppMax = this.oppMaxPower();
      // 打得过对面 → 攻击表示召唤；打不过 → 盖放防守
      if ((best.card.def.atk ?? 0) + 100 >= oppMax || this.oppMonsters().length === 0) return best;
      const set = actions.find(a => a.kind === 'setMonster' && (a.card.def.def ?? 0) >= 1400);
      if (set) return set;
      return best; // 没有好守备也硬上
    }

    // 10. 盖陷阱（每回合最多铺 2 张）
    const setTrap = actions.filter(a => a.kind === 'setSpellTrap' && a.card.def.kind === 'trap') as Extract<MainAction, { kind: 'setSpellTrap' }>[];
    if (setTrap.length && this.d().fieldSpellTraps(this.me).length < 2) return setTrap[0];

    // 11. 有能打的就进战斗
    const battle = find(a => a.kind === 'toBattle');
    if (battle && this.shouldBattle()) return battle;

    return find(a => a.kind === 'endTurn')!;
  }

  private shouldBattle(): boolean {
    const d = this.d();
    const opp = this.oppMonsters();
    const mine = this.myMonsters().filter(m => d.canAttackWith(m));
    if (!mine.length) return false;
    if (!opp.length) return true;
    // 存在能占优的对拼就打
    const oppFaceUp = opp.filter(m => m.faceUp);
    const maxMine = Math.max(...mine.map(m => d.getAtk(m)));
    if (!oppFaceUp.length) return maxMine >= 1400; // 全里侧，试探
    return oppFaceUp.some(t =>
      mine.some(m => d.getAtk(m) > (t.position === 'atk' ? d.getAtk(t) : d.getDef(t))));
  }

  // ---------- 战斗阶段 ----------
  async chooseBattle(state: DuelState, actions: BattleAction[]): Promise<BattleAction> {
    const d = this.d();
    const attacks = actions.filter(a => a.kind === 'attack') as Extract<BattleAction, { kind: 'attack' }>[];
    let best: { act: BattleAction; score: number } | null = null;
    for (const a of attacks) {
      const atk = d.getAtk(a.attacker);
      let score: number;
      if (!a.target) {
        score = atk + 5000; // 直接攻击优先级最高
      } else if (!a.target.faceUp) {
        score = atk >= 2000 ? atk : atk - 500; // 里侧有风险，高攻怪去踩
      } else if (a.target.position === 'atk') {
        const diff = atk - d.getAtk(a.target);
        if (diff > 0) score = 2000 + diff;         // 能赢的对拼
        else if (diff === 0) score = -100;          // 同归尽量避免
        else score = -10000;                        // 打不过绝不送
      } else {
        const diff = atk - d.getDef(a.target);
        score = diff > 0 ? 1000 + diff : -10000;
      }
      if (!best || score > best.score) best = { act: a, score };
    }
    if (best && best.score > 0) return best.act;
    return actions.find(a => a.kind === 'endTurn')!;
  }

  // ---------- 通用选择 ----------
  async choose(ctx: ChooseContext, options: Choice[], cancellable: boolean): Promise<Choice[] | null> {
    const d = this.d();
    switch (ctx.purpose) {
      case 'summon_position':
        return [options[0]]; // 走到召唤这步的都是主动打，攻表
      case 'tribute_summon': {
        // 祭品挑攻击力最低的组合（凯撒海马价值 2 优先）
        const need = ctx.max ?? 1;
        const sorted = [...options].sort((a, b) => {
          const va = Number(a.value ?? 1), vb = Number(b.value ?? 1);
          if (va !== vb) return vb - va; // 大祭品容量优先（凯撒海马）
          return (a.card ? d.getAtk(a.card) : 0) - (b.card ? d.getAtk(b.card) : 0);
        });
        const picked: Choice[] = [];
        let cap = 0;
        for (const o of sorted) {
          if (cap >= need) break;
          picked.push(o);
          cap += Number(o.value ?? 1);
        }
        return cap >= need ? picked : null;
      }
      case 'monster_reborn': {
        // 复活攻击力最高的
        const best = [...options].sort((a, b) => (b.card?.def.atk ?? 0) - (a.card?.def.atk ?? 0))[0];
        return [best];
      }
      case 'flute': {
        // 全上，最多 2 只攻击力最高的龙
        const sorted = [...options].sort((a, b) => (b.card?.def.atk ?? 0) - (a.card?.def.atk ?? 0));
        return sorted.slice(0, Math.min(2, sorted.length));
      }
      case 'mst': {
        // 优先破坏对方的卡
        const oppCard = options.find(o => o.card && o.card.owner !== this.me);
        return [oppCard ?? options[0]];
      }
      case 'enemy_controller':
      case 'spellbinding':
      case 'destroy_monster':
      case 'ring': {
        // 挑对方攻击力最高的表侧怪
        const enemies = options.filter(o => o.card && o.card.owner !== this.me);
        const pool = enemies.length ? enemies : options;
        const best = [...pool].sort((a, b) =>
          (b.card ? d.getAtk(b.card) : 0) - (a.card ? d.getAtk(a.card) : 0))[0];
        return [best];
      }
      case 'crush_card': {
        // 解放攻击力最低的暗属性怪
        const best = [...options].sort((a, b) => (a.card?.def.atk ?? 0) - (b.card?.def.atk ?? 0))[0];
        return [best];
      }
      case 'ritual': {
        // 凑等级刚好 ≥8 的最小组合
        const sorted = [...options].sort((a, b) => Number(b.value ?? 0) - Number(a.value ?? 0));
        const picked: Choice[] = [];
        let lv = 0;
        for (const o of sorted) {
          if (lv >= 8) break;
          picked.push(o);
          lv += Number(o.value ?? 0);
        }
        return lv >= 8 ? picked : null;
      }
      default:
        return options.length ? [options[0]] : null;
    }
  }

  // ---------- 陷阱/栗子球确认 ----------
  async confirm(prompt: string, card: CardInst, ctx?: ConfirmContext): Promise<boolean> {
    const d = this.d();
    const effId = card.def.effectId ?? '';
    if (ctx?.attacker) {
      const atkPower = d.getAtk(ctx.attacker);
      const myMax = this.myMonsters().filter(m => m.faceUp).reduce((m, c) => Math.max(m, d.getAtk(c)), 0);
      switch (effId) {
        case 'mirror_force':
          // 对方多只攻表怪 或 单只大怪时打出去
          return this.oppMonsters().filter(m => m.position === 'atk' && m.faceUp).length >= 2 || atkPower >= 2500;
        case 'magic_cylinder':
          return atkPower >= 1800 || atkPower >= d.p(this.me).lp; // 大伤害反弹 / 致命一击必挡
        case 'negate_attack': {
          // 会造成重大损失才挡
          const lethal = this.wouldBeLethal(ctx.attacker);
          return lethal || atkPower >= 2500;
        }
        case 'spellbinding':
          return atkPower >= 2000 && atkPower > myMax;
        case 'ring_of_destruction': {
          const myLp = d.p(this.me).lp;
          const oppLp = d.opp(this.me).lp;
          if (atkPower >= myLp) return false;         // 会把自己炸死
          if (atkPower >= oppLp) return true;         // 能炸死对面
          return atkPower >= 2500;                     // 炸掉大怪
        }
      }
    }
    if (effId === 'kuriboh') {
      const dmg = ctx?.damage ?? 0;
      return dmg >= 1500 || dmg >= d.p(this.me).lp;
    }
    return false;
  }

  /** 这次攻击是否可能致命 */
  private wouldBeLethal(attacker: CardInst): boolean {
    const d = this.d();
    const atk = d.getAtk(attacker);
    const mine = this.myMonsters();
    if (!mine.length) return atk >= d.p(this.me).lp;
    // 最坏情况：打我方最弱的攻表怪
    const weakest = mine.filter(m => m.position === 'atk').reduce((min, m) => Math.min(min, d.getAtk(m)), Infinity);
    if (weakest === Infinity) return false;
    return atk - weakest >= d.p(this.me).lp;
  }
}
