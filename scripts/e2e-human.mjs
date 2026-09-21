// ============================================================
// 真人交互流程 E2E：模拟玩家点击手牌/菜单/战斗目标
// 用法: node scripts/e2e-human.mjs
// ============================================================
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const OUT = '/tmp/gk-e2e-human';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  channel: 'chrome', headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
const errors = [];
page.on('pageerror', err => errors.push(`PAGE ERROR: ${err.message}`));

await page.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' });
await page.click('#btn-start');
console.log('决斗开始');

const visible = async (sel) => {
  const el = await page.$(sel);
  if (!el) return false;
  return el.evaluate(e => !e.classList.contains('hidden') && e.offsetParent !== null);
};

/** 把 3D 场上某张卡投影到屏幕坐标（按条件筛选） */
const cardScreenPos = (criteria) => page.evaluate((cr) => {
  const gk = window.__gk;
  if (!gk) return null;
  const r = gk.renderer;
  for (const [uid, v] of r.visuals) {
    const inst = [...gk.duel.state.players.flatMap(p => [...p.monsters, ...p.spellTraps])]
      .find(c => c && c.uid === uid);
    if (!inst) continue;
    if (cr.owner !== undefined && inst.owner !== cr.owner) continue;
    if (cr.location !== undefined && inst.location !== cr.location) continue;
    if (cr.faceUp !== undefined && inst.faceUp !== cr.faceUp) continue;
    if (cr.position !== undefined && inst.position !== cr.position) continue;
    const pos = v.card.group.position.clone();
    pos.y += 1;
    pos.project(r.camera);
    return { x: (pos.x + 1) / 2 * innerWidth, y: (1 - pos.y) / 2 * innerHeight, uid, name: inst.def.name };
  }
  return null;
}, criteria);

let summoned = 0, attacked = 0, spellsUsed = 0, turnsEnded = 0;
const t0 = Date.now();

while (Date.now() - t0 < 150000) {
  await page.waitForTimeout(700);
  const over = await page.evaluate(() => window.__gk?.duel.state.over ?? false);
  if (over) { console.log('决斗结束'); break; }

  // 1. 提示框（陷阱确认/表示形式/目标选择）
  if (await visible('#prompt-box')) {
    const optionCard = await page.$('#prompt-box .option-card');
    if (optionCard) {
      await optionCard.click(); // 选第一个目标/祭品
      const confirmBtn = await page.$('#prompt-buttons .btn-prompt.yes');
      if (confirmBtn) await confirmBtn.click().catch(() => {});
      console.log('  · 选择了目标/祭品');
    } else {
      // 攻击表示 / 发动 等按钮，点第一个
      const btn = await page.$('#prompt-buttons .btn-prompt');
      if (btn) {
        const label = await btn.textContent();
        await btn.click();
        console.log(`  · 提示框: 点击「${label?.trim()}」`);
      }
    }
    continue;
  }

  // 2. 操作菜单
  if (await visible('#action-menu')) {
    const item = await page.$('#action-menu .menu-item:not(.cancel)');
    if (item) {
      const label = await item.textContent();
      await item.click();
      console.log(`  · 菜单: ${label?.trim()}`);
      if (label?.includes('召唤')) summoned++;
      if (label?.includes('发动')) spellsUsed++;
      if (label?.includes('直接攻击')) attacked++;
    }
    continue;
  }

  // 3. 我方主阶段：点可用手牌（优先怪兽召唤）
  const canAct = await visible('#phase-actions');
  if (canAct) {
    const battleBtn = await visible('#btn-battle');
    const usable = await page.$$('.hand-card.usable');
    // 场上有怪 + 能进战斗 → 打
    const myMonsters = await page.evaluate(() =>
      window.__gk.duel.state.players[0].monsters.filter(Boolean).length);
    if (battleBtn && myMonsters > 0 && summoned > 0) {
      await page.click('#btn-battle');
      console.log('  · 进入战斗阶段');
      await page.waitForTimeout(800);
      // 点我方怪兽（canvas 3D 点击）
      const mine = await cardScreenPos({ owner: 0, location: 'monster', faceUp: true, position: 'atk' });
      if (mine) {
        await page.mouse.click(mine.x, mine.y);
        console.log(`  · 点击我方怪兽「${mine.name}」`);
        await page.waitForTimeout(600);
        // 若出现直接攻击菜单 → 点；否则点对方怪
        if (await visible('#action-menu')) {
          const direct = await page.$('#action-menu .menu-item:not(.cancel)');
          if (direct) { await direct.click(); attacked++; console.log('  · 直接攻击!'); }
        } else {
          const enemy = await cardScreenPos({ owner: 1, location: 'monster' });
          if (enemy) {
            await page.mouse.click(enemy.x, enemy.y);
            attacked++;
            console.log(`  · 攻击对方「${enemy.name}」`);
          }
        }
        await page.waitForTimeout(3500);
      }
      // 战斗后结束回合
      if (await visible('#btn-end')) { await page.click('#btn-end').catch(() => {}); turnsEnded++; }
      continue;
    }
    if (usable.length) {
      await usable[0].click();
      continue;
    }
    // 没可用行动 → 结束回合
    if (await visible('#btn-end')) {
      await page.click('#btn-end');
      turnsEnded++;
      console.log(`  · 结束回合 (第${turnsEnded}次)`);
      await page.waitForTimeout(2000);
    }
  }
}

await page.screenshot({ path: `${OUT}/final.jpeg`, quality: 80, type: 'jpeg' });
const state = await page.evaluate(() => ({
  turn: window.__gk.duel.state.turnCount,
  lp: [window.__gk.duel.state.players[0].lp, window.__gk.duel.state.players[1].lp],
  over: window.__gk.duel.state.over,
}));
console.log(`\n交互统计: 召唤${summoned} 发动${spellsUsed} 攻击${attacked} 结束回合${turnsEnded}`);
console.log('对局状态:', JSON.stringify(state));
if (errors.length) {
  console.log('=== 页面错误 ===');
  errors.slice(0, 10).forEach(e => console.log(e));
}
await browser.close();
const ok = summoned > 0 && attacked > 0 && errors.length === 0;
console.log(ok ? '\n真人交互链路验证通过 ✓' : '\n验证未完全通过 ✗');
process.exit(ok ? 0 : 1);
