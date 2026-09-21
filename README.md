# 游戏王 · 决斗都市 — Solid Vision

最大化还原动漫观感的游戏王 3D 卡牌对战游戏：召唤怪兽时有全息光柱、粒子与实体化投影（海马公司 Solid Vision 系统的效果），战斗有运镜、光束、碎裂演出，配动漫台词。

**对局**：你使用武藤游戏的卡组，对战海马濑人（AI，青眼卡组）。

## 规则（动漫·战斗城市篇）

- 基本分 4000，先攻第 1 回合不能攻击
- 5-6 星祭品 1 只 / 7 星以上祭品 2 只（凯撒海马对光属性可当 2 只）
- 融合召唤（融合 + 手牌/场上素材）、仪式召唤（混沌之仪式）
- 陷阱在对方攻击宣言时可发动（反射镜力/魔法筒/攻击无力化/六芒星/破坏轮）
- 栗子球：受战斗伤害时从手牌舍弃，伤害变 0
- 死之卡组破坏病毒、龙之统治者+横笛连招等动漫经典效果均已实现

## 运行

```bash
npm install
npm run download-cards   # 首次：下载真实卡图（YGOPRODeck）
npm run dev              # 浏览器打开 http://localhost:5173
```

- `http://localhost:5173/?auto=1`：双 AI 自动对战演示模式

## 验证/测试

```bash
npm run sim 50           # 引擎无头模拟 50 局（规则回归）
node scripts/e2e.mjs     # headless Chrome 自动对战 E2E（需本机 Chrome）
node scripts/e2e-human.mjs # 模拟真人点击的交互链路 E2E
```

## Steam 打包（Electron）

```bash
npm run build            # 产出 dist/
npx electron .           # 本机桌面壳运行
```

发行到 Steam 的后续步骤：

1. `npm i -D electron-builder`，配置 mac/win 目标产出安装包
2. `npm i steamworks.js`，在 `electron/main.cjs` 中初始化 AppID（成就/云存档/覆盖层）
3. Steamworks 后台上传 depot

## 结构

```
src/
├── data/     卡牌数据库（中文名/数值/效果定义）+ 卡组
├── engine/   决斗引擎（回合状态机/召唤/战斗/效果/AI）——与渲染完全解耦，事件驱动
├── scene/    Three.js：竞技场/全息 shader/粒子/光束/运镜编排
├── ui/       HUD/手牌/菜单/台词/日志（真人玩家 Agent）
├── audio/    WebAudio 程序化音效 + BGM
└── main.ts   引擎事件 → 3D+UI+音效+台词 总编排
```

## 素材说明

卡图来自 [YGOPRODeck API](https://ygoprodeck.com/api-guide/)（本地缓存于 `public/cards/`）。游戏王卡图版权归 Konami 所有，本项目仅供个人学习研究，商业发行（上架 Steam）前必须替换为自有/授权美术素材。
