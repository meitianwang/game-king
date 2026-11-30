// ============================================================
// 游戏王 · 决斗都市 —— 主控
//  引擎事件 → 3D 演出 + HUD + 音效 + 动漫台词 编排
// ============================================================
import { KAIBA_DECK, KAIBA_EXTRA, YUGI_DECK, YUGI_EXTRA } from './data/decks';
import { KaibaAI } from './engine/ai';
import { Duel } from './engine/duel';
import type { DuelEvent } from './engine/types';
import { SFX } from './audio/sfx';
import { DuelRenderer } from './scene/renderer3d';
import { UI } from './ui/ui';

const canvas = document.getElementById('scene3d') as HTMLCanvasElement;
const renderer = new DuelRenderer(canvas);
const ui = new UI(renderer);
const sfx = new SFX();
(window as any).__gk = { renderer, ui };

// ---------- 动漫台词 ----------
const KAIBA_LINES: Record<string, string[]> = {
  bewd: ['出来吧——青眼白龙！！', '粉碎一切吧，青眼白龙！'],
  ultimate: ['融合召唤！显现吧——青眼究极龙！！！'],
  bewdAtk: ['毁灭的喷射白光（バーストストリーム）！！', '青眼白龙，毁灭的喷射白光！'],
  ultimateAtk: ['究极毁灭喷射白光！！把一切烧成灰烬！'],
  crush: ['体验绝望吧！死之卡组破坏病毒！', '你的卡组已经被病毒侵蚀了！'],
  tribute: ['解放祭品——更强大的力量降临！'],
  win: ['哼，这就是你的实力吗。'],
  lose: ['可恶……我竟然会输……！'],
  hurt: ['唔……！有点意思！'],
  turn: ['轮到我了！抽卡！'],
};
const YUGI_LINES: Record<string, string[]> = {
  dm: ['出来吧，我永远的仆人——黑魔导！'],
  dmg: ['黑魔导女孩！'],
  dmAtk: ['黑魔导，黑·魔·导（ブラック・マジック）攻击！！'],
  bls: ['降临吧——混沌战士！'],
  gaia: ['融合召唤！龙骑士盖亚！'],
  win: ['这就是……决斗！'],
  lose: ['我输了……但决斗让我们心意相通！'],
  turn: ['我的回合，抽卡！'],
};
const pick = (arr: string[]) => arr[(Math.random() * arr.length) | 0];

// ---------- 决斗编排 ----------
let duel: Duel | null = null;
let humanAgent: UI = ui;

async function handleEvent(ev: DuelEvent): Promise<void> {
  const state = duel!.state;
  // 先做 3D 演出（内部会 sync），后刷 HUD
  switch (ev.type) {
    case 'duelStart': {
      ui.sync(state);
      renderer.sync(state);
      await ui.cutin('决 斗 ！！', 'gold');
      sfx.startBgm();
      break;
    }
    case 'turnStart': {
      ui.sync(state);
      if (ev.turn > 1) {
        const isMe = ev.player === 0;
        ui.log(`—— 回合 ${ev.turn}：${isMe ? '游戏' : '海马'} ——`, 'important');
        if (!isMe) void ui.dialogue('海马濑人', pick(KAIBA_LINES.turn), 1100);
      }
      await renderer.handleEvent(ev, state);
      break;
    }
    case 'draw': {
      sfx.draw();
      await renderer.handleEvent(ev, state);
      ui.sync(state);
      break;
    }
    case 'summon': {
      const name = ev.card.def.name;
      const owner = ev.card.owner;
      const lines = ownerLines(owner, ev);
      if (lines) void ui.dialogue(owner === 0 ? '武藤游戏' : '海马濑人', lines, 1800);
      const big = (ev.card.def.level ?? 0) >= 6 || ev.how === 'fusion' || ev.how === 'ritual';
      sfx.summon(big);
      if (ev.how === 'tribute') ui.log(`祭品召唤「${name}」！`, 'important');
      else if (ev.how === 'fusion') ui.log(`融合召唤「${name}」！！`, 'important');
      else if (ev.how === 'ritual') ui.log(`仪式召唤「${name}」！！`, 'important');
      else ui.log(`${owner === 0 ? '游戏' : '海马'} 召唤「${name}」`);
      if (big) void ui.cutin(name, owner === 0 ? 'gold' : 'cyan');
      await renderer.handleEvent(ev, state);
      ui.sync(state);
      break;
    }
    case 'setMonster': {
      sfx.place();
      ui.log(`${ev.card.owner === 0 ? '游戏' : '海马'} 盖放了一只怪兽`);
      await renderer.handleEvent(ev, state);
      ui.sync(state);
      break;
    }
    case 'setSpellTrap': {
      sfx.place();
      ui.log(`${ev.card.owner === 0 ? '游戏' : '海马'} 盖放了一张卡`);
      await renderer.handleEvent(ev, state);
      ui.sync(state);
      break;
    }
    case 'activateSpell': {
      sfx.trap();
      ui.log(`发动魔法「${ev.card.def.name}」`, 'important');
      void ui.cutin(ev.card.def.name, 'cyan');
      await renderer.handleEvent(ev, state);
      ui.sync(state);
      break;
    }
    case 'activateTrap': {
      sfx.trap();
      ui.log(`陷阱发动！「${ev.card.def.name}」！`, 'battle');
      void ui.cutin(`陷阱发动！${ev.card.def.name}`, 'red');
      if (ev.card.def.effectId === 'crush_card') {
        void ui.dialogue('海马濑人', pick(KAIBA_LINES.crush), 2000);
      }
      await renderer.handleEvent(ev, state);
      ui.sync(state);
      break;
    }
    case 'attackDeclare': {
      const atkName = ev.attacker.def.name;
      const line = attackLine(ev.attacker.owner, ev.attacker.def.id);
      if (line) void ui.dialogue(ev.attacker.owner === 0 ? '武藤游戏' : '海马濑人', line, 1500);
      ui.log(`「${atkName}」攻击${ev.target ? `「${ev.target.def.name}」` : '——直接攻击！'}`, 'battle');
      await renderer.handleEvent(ev, state);
      break;
    }
    case 'attackNegated': {
      ui.log(`攻击被「${ev.reason}」挡下！`, 'battle');
      await renderer.handleEvent(ev, state);
      ui.sync(state);
      break;
    }
    case 'battle': {
      sfx.beam();
      setTimeout(() => sfx.explosion((ev.attacker.def.atk ?? 0) >= 2800), 500);
      await renderer.handleEvent(ev, state);
      ui.sync(state);
      break;
    }
    case 'destroy': {
      await renderer.handleEvent(ev, state);
      ui.sync(state);
      break;
    }
    case 'damage': {
      sfx.damage();
      ui.dmgFloat(ev.player, ev.amount);
      if (ev.player === 1 && ev.amount >= 1000) void ui.dialogue('海马濑人', pick(KAIBA_LINES.hurt), 1200);
      await renderer.handleEvent(ev, state);
      break;
    }
    case 'lpChange': {
      ui.sync(state);
      break;
    }
    case 'effect': {
      ui.log(ev.text, 'important');
      await renderer.handleEvent(ev, state);
      ui.sync(state);
      break;
    }
    case 'log': {
      ui.log(ev.text);
      break;
    }
    case 'fusionStart': {
      sfx.summon(true);
      ui.log(`融合发动！素材：${ev.materials.map(m => m.def.name).join(' + ')}`, 'important');
      await renderer.handleEvent(ev, state);
      break;
    }
    case 'ritualStart': {
      sfx.summon(true);
      ui.log(`仪式开始！解放 ${ev.tributes.map(m => m.def.name).join('、')}`, 'important');
      await renderer.handleEvent(ev, state);
      break;
    }
    case 'reborn': {
      sfx.summon(false);
      ui.log(`死者苏生！「${ev.card.def.name}」复活！`, 'important');
      await renderer.handleEvent(ev, state);
      break;
    }
    case 'trigger': {
      sfx.explosion(false);
      void ui.cutin(`${ev.card.def.name}防御！`, 'gold');
      await renderer.handleEvent(ev, state);
      ui.sync(state);
      break;
    }
    case 'flip': {
      ui.log(`翻开了「${ev.card.def.name}」！`);
      sfx.place();
      await renderer.handleEvent(ev, state);
      ui.sync(state);
      break;
    }
    case 'gameOver': {
      sfx.stopBgm();
      const win = ev.winner === 0;
      if (win) sfx.fanfare();
      await ui.dialogue(win ? '武藤游戏' : '海马濑人', win ? pick(YUGI_LINES.win) : pick(KAIBA_LINES.win), 2000);
      await renderer.handleEvent(ev, state);
      ui.showResult(win, ev.reason);
      break;
    }
    default: {
      await renderer.handleEvent(ev, state);
      ui.sync(state);
    }
  }
}

function ownerLines(owner: number, ev: Extract<DuelEvent, { type: 'summon' }>): string | null {
  const id = ev.card.def.id;
  if (owner === 1) {
    if (id === 89631139) return pick(KAIBA_LINES.bewd);
    if (id === 23995346) return pick(KAIBA_LINES.ultimate);
    if (ev.how === 'tribute') return pick(KAIBA_LINES.tribute);
  } else {
    if (id === 46986414) return pick(YUGI_LINES.dm);
    if (id === 38033121) return pick(YUGI_LINES.dmg);
    if (id === 5405694) return pick(YUGI_LINES.bls);
    if (id === 66889139) return pick(YUGI_LINES.gaia);
  }
  return null;
}
function attackLine(owner: number, defId: number): string | null {
  if (owner === 1 && defId === 89631139) return pick(KAIBA_LINES.bewdAtk);
  if (owner === 1 && defId === 23995346) return pick(KAIBA_LINES.ultimateAtk);
  if (owner === 0 && defId === 46986414) return pick(YUGI_LINES.dmAtk);
  return null;
}

// ---------- 启动 ----------
const AUTO_MODE = new URLSearchParams(location.search).has('auto');
const ZOO_MODE = new URLSearchParams(location.search).has('zoo');

// 怪兽图鉴模式：列队展示全部 3D 模型，目检造型用
async function startZoo() {
  document.getElementById('title-screen')!.classList.add('hidden');
  const { CARDS } = await import('./data/cards');
  const { buildMonster } = await import('./scene/zoo');
  const { textSprite } = await import('./scene/core');
  const monsters = Object.values(CARDS).filter(c => c.kind === 'monster');
  const cols = 8;
  const index: Record<string, { x: number; z: number; h: number }> = {};
  monsters.forEach((def, i) => {
    const m = buildMonster(def, renderer.ticker);
    const col = i % cols, row = Math.floor(i / cols);
    m.group.position.set((col - (cols - 1) / 2) * 5.6, 0, 2 - row * 7);
    // 模型建造时即面向 +Z（镜头方向），无需旋转
    m.setInstant();
    renderer.scene.add(m.group);
    const label = textSprite(def.name, { size: 40, color: '#ffe9a0' });
    label.position.set(m.group.position.x, m.height + 0.6, m.group.position.z);
    renderer.scene.add(label);
    index[def.name] = { x: m.group.position.x, z: m.group.position.z, h: m.height };
  });
  renderer.camera.position.set(0, 7, 15);
  (renderer as any).camTarget?.set?.(0, 2, 0);
  (window as any).__gk = { renderer };
  (window as any).__zoo = index;
}

async function startDuel() {
  document.getElementById('title-screen')!.classList.add('hidden');
  document.getElementById('result-screen')!.classList.add('hidden');
  document.getElementById('hud')!.classList.remove('hidden');
  sfx.init();

  let duelRef!: Duel;
  const kaibaAI = new KaibaAI(() => duelRef, 1);
  // auto 模式：我方也由 AI 操作（用于演示/自动化验证）
  const myAgent = AUTO_MODE ? new KaibaAI(() => duelRef, 0) : humanAgent;
  duelRef = new Duel(
    ['武藤游戏', '海马濑人'],
    [[...YUGI_DECK], [...KAIBA_DECK]],
    [[...YUGI_EXTRA], [...KAIBA_EXTRA]],
    [myAgent, kaibaAI],
    handleEvent,
  );
  duel = duelRef;
  (window as any).__gk = { duel: duelRef, renderer };
  await ui.dialogue('海马濑人', '来吧游戏！让我看看你和你那张黑魔导的实力！', 2200);
  duelRef.run().catch(err => console.error('决斗异常:', err));
}

document.getElementById('btn-start')!.addEventListener('click', startDuel);
document.getElementById('btn-restart')!.addEventListener('click', () => location.reload());
if (ZOO_MODE) startZoo();
else if (AUTO_MODE) startDuel();
