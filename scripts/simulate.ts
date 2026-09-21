// ============================================================
// 无头模拟对局 —— AI vs AI 验证引擎正确性
// 用法: npm run sim [局数] [-v]
// ============================================================
import { Duel } from '../src/engine/duel';
import { KaibaAI } from '../src/engine/ai';
import { YUGI_DECK, YUGI_EXTRA, KAIBA_DECK, KAIBA_EXTRA } from '../src/data/decks';
import type { DuelEvent } from '../src/engine/types';

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const evName = (ev: DuelEvent): string => {
  switch (ev.type) {
    case 'turnStart': return `\n===== 回合 ${ev.turn}（玩家${ev.player}）=====`;
    case 'draw': return `玩家${ev.player} 抽卡「${ev.card.def.name}」`;
    case 'summon': return `玩家${ev.card.owner} ${ev.how}召唤「${ev.card.def.name}」(${ev.card.position})`;
    case 'setMonster': return `玩家${ev.card.owner} 盖放怪兽`;
    case 'activateSpell': return `玩家${ev.card.owner} 发动魔法「${ev.card.def.name}」`;
    case 'activateTrap': return `玩家${ev.card.owner} 发动陷阱「${ev.card.def.name}」!!`;
    case 'setSpellTrap': return `玩家${ev.card.owner} 盖放魔陷`;
    case 'attackDeclare': return `⚔ 「${ev.attacker.def.name}」攻击 ${ev.target ? `「${ev.target.def.name}」` : '直接攻击'}`;
    case 'attackNegated': return `✋ 攻击被「${ev.reason}」阻止`;
    case 'battle': return `  战斗结果: 破坏[${ev.destroyed.map(c => c.def.name).join(',')}] 伤害:${ev.damage ? `玩家${ev.damage.player} -${ev.damage.amount}` : '无'}`;
    case 'damage': return `💥 玩家${ev.player} 受到 ${ev.amount} 伤害(${ev.kind})`;
    case 'lpChange': return `  LP: 玩家${ev.player} → ${ev.lp}`;
    case 'destroy': return `破坏: ${ev.cards.map(c => c.def.name).join(',')} (${ev.reason})`;
    case 'effect': return `✨ ${ev.text}`;
    case 'log': return `· ${ev.text}`;
    case 'kuriboh': return `🟤 玩家${ev.player} 舍弃栗子球！伤害变0`;
    case 'gameOver': return `\n🏆 玩家${ev.winner} 获胜！（${ev.reason}）`;
    default: return '';
  }
};

async function runOne(seed: number, verbose: boolean) {
  let duel!: Duel;
  const agents: [KaibaAI, KaibaAI] = [new KaibaAI(() => duel, 0), new KaibaAI(() => duel, 1)];
  let events = 0;
  const sink = async (ev: DuelEvent) => {
    events++;
    if (verbose) {
      const s = evName(ev);
      if (s) console.log(s);
    }
    if (events > 20000) throw new Error('事件数异常，疑似死循环');
  };
  duel = new Duel(
    ['游戏', '海马'],
    [[...YUGI_DECK], [...KAIBA_DECK]],
    [[...YUGI_EXTRA], [...KAIBA_EXTRA]],
    agents, sink, mulberry32(seed),
  );
  await duel.run(120);
  return {
    winner: duel.state.winner,
    reason: duel.state.winReason,
    turns: duel.state.turnCount,
    lp: [duel.state.players[0].lp, duel.state.players[1].lp] as const,
  };
}

const n = Number(process.argv[2] ?? 20);
const verbose = process.argv.includes('-v');
const stats = { p0: 0, p1: 0, totalTurns: 0, reasons: new Map<string, number>() };
for (let i = 0; i < n; i++) {
  try {
    const r = await runOne(1000 + i * 7, verbose && i === 0);
    if (r.winner === 0) stats.p0++; else stats.p1++;
    stats.totalTurns += r.turns;
    stats.reasons.set(r.reason, (stats.reasons.get(r.reason) ?? 0) + 1);
    if (!verbose) console.log(`第${i + 1}局: 玩家${r.winner}胜 ${r.turns}回合 LP[${r.lp}] ${r.reason}`);
  } catch (e) {
    console.error(`第${i + 1}局 崩溃:`, e);
    process.exit(1);
  }
}
console.log(`\n统计: 游戏(P0) ${stats.p0} 胜 / 海马(P1) ${stats.p1} 胜, 平均 ${(stats.totalTurns / n).toFixed(1)} 回合`);
for (const [reason, count] of stats.reasons) console.log(`  - ${reason}: ${count}`);
