# 游戏王 · 决斗都市 — Solid Vision

最大化还原动漫观感的游戏王 3D 卡牌对战游戏：召唤怪兽时有全息光柱、粒子与实体化投影（海马公司 Solid Vision 系统的效果），战斗有运镜、光束、碎裂演出，配动漫台词。

**对局**：你使用武藤游戏的卡组，对战海马濑人（AI，青眼卡组）。

> **制作路线（2026-11-08 定调：圆梦作品 · 非商用粉丝向，免费发行）**：见 [制作计划.md](制作计划.md)；战役与设计文档在 [docs/](docs/)。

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
npm run golden           # 录制引擎行为基线（50 固定种子完整事件流 → golden/）
npm run golden:check     # 校验引擎行为与基线逐字节一致（引擎重构必须全绿）
node scripts/e2e.mjs     # headless Chrome 自动对战 E2E（需本机 Chrome）
node scripts/e2e-human.mjs # 模拟真人点击的交互链路 E2E
```

## 发行（免费 · 非商用）

```bash
npm run build            # 产出 dist/
npx electron .           # 本机桌面壳运行
```

- 网页版：`dist/` 部署到 GitHub Pages / itch.io，浏览器即开即玩
- 分享包：`npm i -D electron-builder`，配置 win/mac 目标产出安装包发给朋友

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

卡图来自 [YGOPRODeck API](https://ygoprodeck.com/api-guide/)（本地缓存于 `public/cards/`）。游戏王卡图版权归 Konami 所有。本项目为**非商用粉丝作品**（个人圆梦与朋友分享）：不收费、不变现；未来若商业化，须先按 [docs/世界观草案.md](docs/世界观草案.md) 的存档预案全面替换为原创/授权素材。
