// ============================================================
// golden master 基线录制/校验 —— 效果系统重构的回归门禁
// （docs/效果系统架构.md §6 迁移与验证 的第 1 步与日常校验入口）
//
//   录制基线: npm run golden          → golden/seed-*.jsonl + index.json
//   校验行为: npm run golden:check    → 事件流必须与基线逐字节一致
//
// 原理: 引擎完全确定性（注入 mulberry32 种子随机，无 Date/random 依赖，
// 已核查 src/engine 无其他非确定源），固定种子 → 固定 DuelEvent 流。
// 任何引擎重构后跑 check，哈希不一致即行为漂移；漂移日志落 golden/drift/
// 供人工比对，白名单差异（如 kuriboh→trigger 事件改名）须显式更新基线。
// ============================================================
import { Duel } from '../src/engine/duel';
import { KaibaAI } from '../src/engine/ai';
import { YUGI_DECK, YUGI_EXTRA, KAIBA_DECK, KAIBA_EXTRA } from '../src/data/decks';
import type { DuelEvent } from '../src/engine/types';
import { mulberry32 } from './rng';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const GOLDEN_DIR = join(ROOT, 'golden');
const SEED_COUNT = 50;
const seedAt = (i: number) => 1000 + i * 7; // 与 scripts/simulate.ts 相同的种子序列

/** 事件序列化：表示无关的规范投影（canonical projection）。
 *  - CardInst → uid/cardId/cardName + 行为相关字段 + 规范化 statuses（去掉体积大的静态 CardDef）
 *  - PlayerState → id/name/lp/normalSummoned + 各区 + 规范化 statuses
 *  - 状态兼容旧 ad-hoc 字段（spellboundBy 等）与新 Status[] 两种表示，归一为同一规范条目，
 *    因此 Status 层重构（docs/效果系统架构.md §6 步骤 2a）不改变基线字节；行为改变才会。
 *  - 规范条目键序固定 id/sourceUid/value/refUid，按 id 排序，保证字节稳定。 */
type CanonStatus = { id: string; sourceUid: number | null; value: number | null; refUid: number | null };

function isCardInst(v: any): boolean {
  return !!v && typeof v === 'object' && !Array.isArray(v) &&
    'uid' in v && 'def' in v && !!v.def && typeof v.def === 'object' && 'id' in v.def;
}

function isPlayerState(v: any): boolean {
  return !!v && typeof v === 'object' && !Array.isArray(v) && !isCardInst(v) &&
    'lp' in v && 'name' in v && 'deck' in v && 'monsters' in v && 'spellTraps' in v;
}

function canonStatuses(holder: any): CanonStatus[] {
  const out: CanonStatus[] = [];
  if (Array.isArray(holder.statuses)) {
    for (const s of holder.statuses) {
      out.push({ id: s.id, sourceUid: s.sourceUid ?? null, value: s.value ?? null, refUid: s.refUid ?? null });
    }
  } else {
    if (holder.spellboundBy != null) out.push({ id: 'sealed', sourceUid: holder.spellboundBy, value: null, refUid: null });
    if (holder.bindingTarget != null) out.push({ id: 'binding', sourceUid: null, value: null, refUid: holder.bindingTarget });
    if ((holder.swordsTurns ?? 0) > 0) out.push({ id: 'swords', sourceUid: null, value: holder.swordsTurns, refUid: null });
    if ((holder.attackLockTurns ?? 0) > 0) out.push({ id: 'attackLock', sourceUid: null, value: holder.attackLockTurns, refUid: null });
    if ((holder.crushVirusTurns ?? 0) > 0) out.push({ id: 'crushVirus', sourceUid: null, value: holder.crushVirusTurns, refUid: null });
  }
  return out.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

function stableStringify(ev: DuelEvent): string {
  return JSON.stringify(ev, (_key, value) => {
    if (isCardInst(value)) {
      const c = value as any;
      return {
        uid: c.uid, cardId: c.def.id, cardName: c.def.name, owner: c.owner,
        location: c.location, zone: c.zone, position: c.position, faceUp: c.faceUp,
        hasAttacked: c.hasAttacked, changedPosition: c.changedPosition,
        summonedTurn: c.summonedTurn, setTurn: c.setTurn,
        statuses: canonStatuses(c),
      };
    }
    if (isPlayerState(value)) {
      const p = value as any;
      return {
        id: p.id, name: p.name, lp: p.lp, normalSummoned: p.normalSummoned,
        deck: p.deck, hand: p.hand, extra: p.extra, grave: p.grave,
        monsters: p.monsters, spellTraps: p.spellTraps,
        statuses: canonStatuses(p),
      };
    }
    return value;
  });
}

interface SeedResult {
  seed: number;
  sha256: string;
  log: string;
  winner: number | null;
  turns: number;
  lp: readonly [number, number];
  reason: string;
  events: number;
}

async function runSeed(seed: number): Promise<SeedResult> {
  let duel!: Duel;
  const agents: [KaibaAI, KaibaAI] = [new KaibaAI(() => duel, 0), new KaibaAI(() => duel, 1)];
  const lines: string[] = [];
  let events = 0;
  const sink = async (ev: DuelEvent) => {
    events++;
    if (events > 20000) throw new Error(`seed ${seed}: 事件数异常，疑似死循环`);
    lines.push(stableStringify(ev));
  };
  duel = new Duel(
    ['游戏', '海马'],
    [[...YUGI_DECK], [...KAIBA_DECK]],
    [[...YUGI_EXTRA], [...KAIBA_EXTRA]],
    agents, sink, mulberry32(seed),
  );
  await duel.run(120);
  const log = lines.join('\n') + '\n';
  return {
    seed,
    sha256: createHash('sha256').update(log).digest('hex'),
    log,
    winner: duel.state.winner,
    turns: duel.state.turnCount,
    lp: [duel.state.players[0].lp, duel.state.players[1].lp],
    reason: duel.state.winReason,
    events,
  };
}

const check = process.argv.includes('--check');
const results: SeedResult[] = [];
for (let i = 0; i < SEED_COUNT; i++) {
  results.push(await runSeed(seedAt(i)));
  if ((i + 1) % 10 === 0) console.log(`  …已跑 ${i + 1}/${SEED_COUNT} 局`);
}

if (check) {
  const indexPath = join(GOLDEN_DIR, 'index.json');
  if (!existsSync(indexPath)) {
    console.error('未找到 golden/index.json —— 请先运行 npm run golden 录制基线');
    process.exit(2);
  }
  const baseline = JSON.parse(readFileSync(indexPath, 'utf8')) as { seeds: { seed: number; sha256: string }[] };
  const baseMap = new Map(baseline.seeds.map(s => [s.seed, s.sha256]));
  let drift = 0;
  for (const r of results) {
    const expect = baseMap.get(r.seed);
    if (expect !== r.sha256) {
      drift++;
      const driftDir = join(GOLDEN_DIR, 'drift');
      mkdirSync(driftDir, { recursive: true });
      writeFileSync(join(driftDir, `seed-${r.seed}.jsonl`), r.log);
      console.error(`✗ seed ${r.seed} 行为漂移: 基线 ${expect?.slice(0, 12) ?? '(缺失)'}… → 当前 ${r.sha256.slice(0, 12)}…，当前日志已存 golden/drift/seed-${r.seed}.jsonl`);
    }
  }
  for (const s of baseline.seeds) {
    if (!results.some(r => r.seed === s.seed)) { drift++; console.error(`✗ 基线中的 seed ${s.seed} 本次未跑（种子集不一致）`); }
  }
  if (drift === 0) {
    console.log(`✓ golden master 全绿: ${results.length} 个种子的完整事件流与基线逐字节一致`);
    process.exit(0);
  }
  console.error(`✗ ${drift} 处漂移/不一致 —— 重构改变了引擎行为，请解释每一处差异后决定回滚或更新基线`);
  process.exit(1);
} else {
  mkdirSync(GOLDEN_DIR, { recursive: true });
  for (const r of results) writeFileSync(join(GOLDEN_DIR, `seed-${r.seed}.jsonl`), r.log);
  const index = {
    note: '引擎行为基线：npm run golden 录制，npm run golden:check 校验。任何引擎改动后 check 必须全绿或显式重录。',
    seedCount: results.length,
    seeds: results.map(({ log: _log, ...meta }) => meta),
  };
  writeFileSync(join(GOLDEN_DIR, 'index.json'), JSON.stringify(index, null, 2) + '\n');
  const p0 = results.filter(r => r.winner === 0).length;
  console.log(`✓ 基线已录制: ${results.length} 个种子 → golden/（P0 胜 ${p0} / P1 胜 ${results.length - p0}）`);
}
