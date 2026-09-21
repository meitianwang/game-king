// ============================================================
// E2E 验证脚本：headless Chrome 跑自动对战，抓取截图+控制台错误
// 用法: node scripts/e2e.mjs [持续秒数]
// ============================================================
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const DURATION = Number(process.argv[2] ?? 60);
const OUT = '/tmp/gk-e2e';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });

const errors = [];
page.on('console', msg => {
  if (msg.type() === 'error') errors.push(msg.text());
});
page.on('pageerror', err => errors.push(`PAGE ERROR: ${err.message}\n${err.stack}`));

console.log('打开自动对战页面...');
await page.goto('http://127.0.0.1:5173/?auto=1', { waitUntil: 'domcontentloaded' });

// 周期截图 + 检查决斗进展
let shot = 0;
const t0 = Date.now();
let lastTurn = 0;
while (Date.now() - t0 < DURATION * 1000) {
  await page.waitForTimeout(5000);
  shot++;
  await page.screenshot({ path: `${OUT}/shot_${String(shot).padStart(2, '0')}.jpeg`, quality: 80, type: 'jpeg' });
  const info = await page.evaluate(() => {
    const gk = window.__gk;
    if (!gk) return null;
    return {
      turn: gk.duel.state.turnCount,
      phase: gk.duel.state.phase,
      lp: [gk.duel.state.players[0].lp, gk.duel.state.players[1].lp],
      over: gk.duel.state.over,
      winner: gk.duel.state.winner,
      monsters: gk.duel.state.players.map(p => p.monsters.filter(Boolean).map(m => m.def.name)),
    };
  });
  console.log(`[${Math.round((Date.now() - t0) / 1000)}s]`, JSON.stringify(info));
  if (info?.over) {
    console.log(`决斗结束！胜者: 玩家${info.winner}`);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${OUT}/final.jpeg`, quality: 80, type: 'jpeg' });
    break;
  }
  if (info && info.turn === lastTurn && shot > 8 && info.turn < 2) {
    console.log('警告: 决斗似乎卡住了');
    break;
  }
  lastTurn = info?.turn ?? 0;
}

if (errors.length) {
  console.log('\n=== 控制台错误 ===');
  for (const e of errors.slice(0, 20)) console.log(e);
} else {
  console.log('\n无控制台错误 ✓');
}
await browser.close();
console.log(`截图保存在 ${OUT}/`);
process.exit(errors.length ? 1 : 0);
