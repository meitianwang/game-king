// 下载全部卡图（整卡图 + 裁切卡面立绘）到 public/cards/
// 用法: npm run download-cards
import { mkdir, writeFile, access } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const outDir = join(root, 'public', 'cards');

// 与 src/data/cards.ts 保持一致的全部卡 id
const IDS = [
  // 游戏
  46986414, 38033121, 70781052, 91152256, 6368038, 28279543, 66889139,
  40640057, 78193831, 65240384, 5405694, 99785935, 39256679,
  24094653, 83764718, 53129443, 72302403, 5318639, 63391643, 55144522, 55761792,
  44095762, 18807108, 62279055,
  // 海马
  89631139, 23995346, 14898066, 97590747, 5053103, 66602787, 17985575,
  17444133, 30113682, 6007213,
  43973174, 98045062, 19159413,
  14315573, 83555666, 57728570,
];

async function exists(p) {
  try { await access(p); return true; } catch { return false; }
}

async function dl(url, dest) {
  if (await exists(dest)) return 'skip';
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await writeFile(dest, buf);
  return 'ok';
}

await mkdir(outDir, { recursive: true });
let done = 0, fail = 0;
for (const id of IDS) {
  try {
    const r1 = await dl(`https://images.ygoprodeck.com/images/cards/${id}.jpg`, join(outDir, `${id}.jpg`));
    const r2 = await dl(`https://images.ygoprodeck.com/images/cards_cropped/${id}.jpg`, join(outDir, `art_${id}.jpg`));
    done++;
    console.log(`[${done}/${IDS.length}] ${id} 卡图:${r1} 立绘:${r2}`);
    // 遵守 API 速率限制
    if (r1 === 'ok' || r2 === 'ok') await new Promise(r => setTimeout(r, 150));
  } catch (e) {
    fail++;
    console.error(`失败 ${id}: ${e.message}`);
  }
}
console.log(`完成: ${done} 成功, ${fail} 失败`);
if (fail > 0) process.exit(1);
