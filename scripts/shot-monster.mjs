// 图鉴取景：按怪兽名自动对焦拍特写
import { chromium } from 'playwright-core';

const names = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ['青眼白龙', '青眼究极龙', '黑魔导', '恶魔的召唤', '栗子球', '牛头人'];

const browser = await chromium.launch({
  channel: 'chrome', headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
await page.goto('http://127.0.0.1:5173/?zoo=1', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3500);

for (const name of names) {
  const ok = await page.evaluate((n) => {
    const p = window.__zoo?.[n];
    if (!p) return false;
    const r = window.__gk.renderer;
    const d = Math.max(4.5, p.h * 1.7);
    r.camera.position.set(p.x + d * 0.35, p.h * 0.62, p.z + d);
    r.camTarget.set(p.x, p.h * 0.48, p.z);
    return true;
  }, name);
  if (!ok) { console.log(`未找到 ${name}`); continue; }
  await page.waitForTimeout(500);
  const file = `/tmp/gk-m-${Buffer.from(name).toString('hex').slice(0, 8)}.jpeg`;
  await page.screenshot({ path: file, quality: 88, type: 'jpeg' });
  console.log(`${name} → ${file}`);
}
await browser.close();
