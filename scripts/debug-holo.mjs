// 诊断：自动对战中周期截图 + 抓 3D 怪兽状态
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const OUT = '/tmp/gk-holo-debug';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  channel: 'chrome', headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
await page.goto('http://127.0.0.1:5173/?auto=1', { waitUntil: 'domcontentloaded' });

for (let i = 0; i < 40; i++) {
  await page.waitForTimeout(2000);
  const info = await page.evaluate(() => {
    const gk = window.__gk;
    if (!gk) return null;
    const out = [];
    for (const [uid, v] of gk.renderer.visuals) {
      if (!v.holo) continue;
      out.push({
        uid,
        name: v.holo.def.name,
        visible: v.holo.model.visible,
        scale: +v.holo.model.scale.x.toFixed(2),
        pos: v.holo.group.position.toArray().map(n => +n.toFixed(1)),
      });
    }
    return { turn: gk.duel.state.turnCount, over: gk.duel.state.over, monsters: out };
  });
  if (!info) continue;
  console.log(`[${i * 2}s] turn=${info.turn}`, JSON.stringify(info.monsters));
  await page.screenshot({ path: `${OUT}/t_${String(i).padStart(2, '0')}.jpeg`, quality: 85, type: 'jpeg' });
  if (info.over) break;
}
await browser.close();
console.log(`截图在 ${OUT}/`);
