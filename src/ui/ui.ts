// ============================================================
// HUD + 真人玩家代理（Agent 实现）
// ============================================================
import { cardImg } from '../data/cards';
import type {
  Agent, BattleAction, CardInst, Choice, ChooseContext, ConfirmContext,
  DuelState, MainAction, Phase, PlayerId,
} from '../engine/types';
import type { DuelRenderer } from '../scene/renderer3d';

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;

type MainMode = { type: 'main'; actions: MainAction[]; resolve: (a: MainAction) => void };
type BattleMode = {
  type: 'battle'; actions: BattleAction[]; resolve: (a: BattleAction) => void;
  attackerUid: number | null;
};
type Mode = MainMode | BattleMode | null;

export class UI implements Agent {
  private state: DuelState | null = null;
  private mode: Mode = null;
  private uidIndex = new Map<number, CardInst>();
  private hoverTimer = 0;

  constructor(private renderer: DuelRenderer) {
    renderer.onPick = (r) => {
      if (r.kind === 'card') this.onFieldClick(r.uid);
      else this.hideMenu();
    };
    // 悬停详情（3D 场上的卡）
    this.hoverTimer = window.setInterval(() => {
      const uid = renderer.hoverUid;
      if (uid !== null) {
        const c = this.uidIndex.get(uid);
        if (c && (c.faceUp || c.owner === 0)) this.showDetail(c);
      }
    }, 180);

    // 屏幕红闪层
    const flash = document.createElement('div');
    flash.id = 'screen-flash';
    $('#app').appendChild(flash);

    $('#btn-end').addEventListener('click', () => {
      if (this.mode?.type === 'main') this.finishMain({ kind: 'endTurn' });
      else if (this.mode?.type === 'battle') this.finishBattle({ kind: 'endTurn' });
    });
    $('#btn-battle').addEventListener('click', () => {
      if (this.mode?.type === 'main') this.finishMain({ kind: 'toBattle' });
    });
    $('#btn-main2').addEventListener('click', () => {
      if (this.mode?.type === 'battle') this.finishBattle({ kind: 'toMain2' });
    });
  }

  // ============ 状态同步 ============
  sync(state: DuelState) {
    this.state = state;
    this.uidIndex.clear();
    for (const pl of state.players) {
      for (const c of [...pl.hand, ...pl.grave, ...pl.deck, ...pl.extra]) this.uidIndex.set(c.uid, c);
      for (const c of pl.monsters) if (c) this.uidIndex.set(c.uid, c);
      for (const c of pl.spellTraps) if (c) this.uidIndex.set(c.uid, c);
    }
    // LP
    this.setLp(0, state.players[0].lp);
    this.setLp(1, state.players[1].lp);
    $('#opp-hand-count').textContent = `手牌 ${state.players[1].hand.length}`;
    // 阶段
    document.querySelectorAll('.phase-chip').forEach(chip => {
      chip.classList.toggle('active', (chip as HTMLElement).dataset.phase === state.phase);
    });
    const isMe = state.turnPlayer === 0;
    $('#turn-indicator').innerHTML =
      `回合 ${state.turnCount} — <span class="${isMe ? 'who-me' : 'who-opp'}">${isMe ? '我方回合' : '对方回合'}</span>`;
    this.renderHand();
  }

  private setLp(player: PlayerId, lp: number) {
    const num = $(player === 0 ? '#my-lp' : '#opp-lp');
    const fill = $(player === 0 ? '#my-lp-fill' : '#opp-lp-fill');
    num.textContent = String(lp);
    fill.style.width = `${(lp / 4000) * 100}%`;
    fill.classList.toggle('low', lp <= 1200);
  }

  // ============ 手牌 ============
  private renderHand() {
    const area = $('#hand-area');
    area.innerHTML = '';
    if (!this.state) return;
    const hand = this.state.players[0].hand;
    const usableUids = new Set<number>();
    if (this.mode?.type === 'main') {
      for (const a of this.mode.actions) {
        if ('card' in a && a.card.location === 'hand') usableUids.add(a.card.uid);
      }
    }
    for (const c of hand) {
      const div = document.createElement('div');
      div.className = 'hand-card' + (usableUids.has(c.uid) ? ' usable' : (this.mode?.type === 'main' ? ' disabled' : ''));
      div.innerHTML = `<img src="${cardImg(c.def.id)}" alt="${c.def.name}" draggable="false">`;
      div.addEventListener('mouseenter', () => this.showDetail(c));
      div.addEventListener('click', (e) => {
        e.stopPropagation();
        this.onHandClick(c, div);
      });
      area.appendChild(div);
    }
  }

  showDetail(c: CardInst) {
    const panel = $('#card-detail');
    panel.classList.remove('hidden');
    ($('#detail-img') as HTMLImageElement).src = cardImg(c.def.id);
    $('#detail-name').textContent = c.def.name;
    const d = c.def;
    $('#detail-stats').textContent = d.kind === 'monster'
      ? `★${d.level}  ${d.attribute}/${d.race}  ATK ${d.atk} / DEF ${d.def}`
      : (d.kind === 'spell' ? '魔法卡' : '陷阱卡');
    $('#detail-text').textContent = d.text;
  }

  // ============ 主阶段交互 ============
  chooseMain(state: DuelState, actions: MainAction[]): Promise<MainAction> {
    this.sync(state);
    return new Promise(resolve => {
      this.mode = { type: 'main', actions, resolve };
      this.refreshButtons();
      this.renderHand();
      this.highlightFieldActions();
      this.banner(state.phase === 'main2' ? '主要阶段 2 — 选择行动' : '主要阶段 — 点击卡片行动');
    });
  }

  private highlightFieldActions() {
    if (this.mode?.type !== 'main') return;
    const uids: number[] = [];
    for (const a of this.mode.actions) {
      if (('card' in a) && a.card.location !== 'hand') uids.push(a.card.uid);
    }
    this.renderer.setHighlights([...new Set(uids)], 0x66ff88);
  }

  private finishMain(a: MainAction) {
    if (this.mode?.type !== 'main') return;
    const resolve = this.mode.resolve;
    this.cleanupInteraction();
    resolve(a);
  }

  private onHandClick(c: CardInst, el: HTMLElement) {
    if (this.mode?.type !== 'main') return;
    const acts = this.mode.actions.filter(a => 'card' in a && a.card.uid === c.uid);
    if (!acts.length) return;
    const rect = el.getBoundingClientRect();
    this.showMenu(rect.left + rect.width / 2, rect.top, acts.map(a => ({
      label: this.actionLabel(a),
      danger: false,
      onClick: () => this.finishMain(a),
    })));
  }

  private onFieldClick(uid: number) {
    const c = this.uidIndex.get(uid);
    if (!c) return;
    if (this.mode?.type === 'main') {
      const acts = this.mode.actions.filter(a => 'card' in a && a.card.uid === uid);
      if (!acts.length) return;
      this.showMenuAtCenter(acts.map(a => ({
        label: this.actionLabel(a),
        danger: a.kind === 'activateSetCard',
        onClick: () => this.finishMain(a),
      })));
    } else if (this.mode?.type === 'battle') {
      const mode = this.mode;
      if (mode.attackerUid === null) {
        // 选攻击者
        const attackerActs = mode.actions.filter(a => a.kind === 'attack' && a.attacker.uid === uid) as Extract<BattleAction, { kind: 'attack' }>[];
        if (!attackerActs.length) return;
        mode.attackerUid = uid;
        const directAct = attackerActs.find(a => a.target === null);
        if (directAct && attackerActs.length === 1) {
          // 只有直接攻击
          this.showMenuAtCenter([
            { label: `⚔ 直接攻击！`, danger: true, onClick: () => this.finishBattle(directAct) },
            { label: '取消', danger: false, onClick: () => { mode.attackerUid = null; this.updateBattleHighlights(); } },
          ]);
        } else {
          this.banner('选择攻击目标 — 点击对方怪兽');
          this.updateBattleHighlights();
        }
      } else {
        // 选目标 / 换攻击者
        const atkActs = mode.actions.filter(a => a.kind === 'attack') as Extract<BattleAction, { kind: 'attack' }>[];
        const hit = atkActs.find(a => a.attacker.uid === mode.attackerUid && a.target?.uid === uid);
        if (hit) { this.finishBattle(hit); return; }
        // 点了自己的其他可攻击怪 → 切换攻击者
        if (atkActs.some(a => a.attacker.uid === uid)) {
          mode.attackerUid = uid;
          this.banner('选择攻击目标 — 点击对方怪兽');
          this.updateBattleHighlights();
        }
      }
    }
  }

  private actionLabel(a: MainAction): string {
    switch (a.kind) {
      case 'summon': return '⚡ 召唤';
      case 'setMonster': return '🛡 盖放（守备）';
      case 'tributeSummon': return `⚡ 祭品召唤（需 ${a.tributesNeeded} 祭品）`;
      case 'activateSpell': return '✨ 发动魔法';
      case 'setSpellTrap': return '🂠 盖放';
      case 'activateSetCard': return '✨ 发动';
      case 'changePosition': return `🔄 变更为${a.card.position === 'atk' ? '守备' : '攻击'}表示`;
      case 'flipSummon': return '🔃 反转召唤';
      default: return a.kind;
    }
  }

  // ============ 战斗阶段交互 ============
  chooseBattle(state: DuelState, actions: BattleAction[]): Promise<BattleAction> {
    this.sync(state);
    return new Promise(resolve => {
      this.mode = { type: 'battle', actions, resolve, attackerUid: null };
      this.refreshButtons();
      this.renderHand();
      this.banner('战斗阶段 — 点击我方怪兽发动攻击');
      this.updateBattleHighlights();
    });
  }

  private updateBattleHighlights() {
    if (this.mode?.type !== 'battle') return;
    const mode = this.mode;
    const atkActs = mode.actions.filter(a => a.kind === 'attack') as Extract<BattleAction, { kind: 'attack' }>[];
    if (mode.attackerUid === null) {
      this.renderer.setHighlights([...new Set(atkActs.map(a => a.attacker.uid))], 0xff8844);
    } else {
      const targets = atkActs.filter(a => a.attacker.uid === mode.attackerUid && a.target).map(a => a.target!.uid);
      const direct = atkActs.find(a => a.attacker.uid === mode.attackerUid && a.target === null);
      this.renderer.setHighlights([mode.attackerUid, ...targets], 0xff4444);
      if (direct) {
        this.showMenuAtCenter([
          { label: '⚔ 直接攻击！', danger: true, onClick: () => this.finishBattle(direct) },
          { label: '取消', danger: false, onClick: () => { mode.attackerUid = null; this.hideMenu(); this.updateBattleHighlights(); } },
        ]);
      }
    }
  }

  private finishBattle(a: BattleAction) {
    if (this.mode?.type !== 'battle') return;
    const resolve = this.mode.resolve;
    this.cleanupInteraction();
    resolve(a);
  }

  private refreshButtons() {
    const pa = $('#phase-actions');
    pa.classList.remove('hidden');
    const btnBattle = $('#btn-battle');
    const btnMain2 = $('#btn-main2');
    const btnEnd = $('#btn-end');
    if (this.mode?.type === 'main') {
      btnBattle.classList.toggle('hidden', !this.mode.actions.some(a => a.kind === 'toBattle'));
      btnMain2.classList.add('hidden');
      btnEnd.classList.remove('hidden');
    } else if (this.mode?.type === 'battle') {
      btnBattle.classList.add('hidden');
      btnMain2.classList.toggle('hidden', !this.mode.actions.some(a => a.kind === 'toMain2'));
      btnEnd.classList.remove('hidden');
    }
  }

  private cleanupInteraction() {
    this.mode = null;
    this.hideMenu();
    this.hideBanner();
    $('#phase-actions').classList.add('hidden');
    this.renderer.setHighlights([]);
    this.renderHand();
  }

  // ============ 通用选择（目标/祭品/表示形式） ============
  choose(ctx: ChooseContext, options: Choice[], cancellable: boolean): Promise<Choice[] | null> {
    // 表示形式：简单双按钮
    if (ctx.type === 'position') {
      return new Promise(resolve => {
        this.showPrompt(ctx.prompt, [
          { label: '⚔ 攻击表示', primary: true, onClick: () => resolve([options[0]]) },
          { label: '🛡 守备表示', primary: false, onClick: () => resolve([options[1]]) },
        ]);
      });
    }
    // 卡牌多选模态
    return new Promise(resolve => {
      const box = $('#prompt-box');
      box.classList.remove('hidden');
      $('#prompt-text').textContent = ctx.prompt;
      const btns = $('#prompt-buttons');
      btns.innerHTML = '';

      const cardsRow = document.createElement('div');
      cardsRow.className = 'option-cards';
      const selected = new Set<number>();
      const maxPick = ctx.max ?? 1;
      const isTribute = ctx.purpose === 'tribute_summon';
      const isRitual = ctx.purpose === 'ritual';

      const confirmBtn = document.createElement('button');
      confirmBtn.className = 'btn-prompt yes';
      confirmBtn.textContent = '确 定';

      const refreshConfirm = () => {
        let ok: boolean;
        const picked = options.filter((_, i) => selected.has(i));
        if (isTribute) {
          const cap = picked.reduce((a, o) => a + Number(o.value ?? 1), 0);
          ok = cap >= maxPick && picked.length > 0;
        } else if (isRitual) {
          const lv = picked.reduce((a, o) => a + Number(o.value ?? 0), 0);
          ok = lv >= 8;
        } else {
          ok = picked.length >= (ctx.min ?? 1) && picked.length <= maxPick;
        }
        confirmBtn.style.opacity = ok ? '1' : '0.35';
        confirmBtn.style.pointerEvents = ok ? 'auto' : 'none';
      };

      options.forEach((o, i) => {
        const div = document.createElement('div');
        div.className = 'option-card';
        div.innerHTML = o.card
          ? `<img src="${cardImg(o.card.def.id)}"><div class="oc-label">${o.label}</div>`
          : `<div class="oc-label" style="padding:20px 4px">${o.label}</div>`;
        div.addEventListener('click', () => {
          if (maxPick === 1 && (ctx.min ?? 1) === 1 && !isTribute && !isRitual) {
            // 单选直接确定
            box.classList.add('hidden');
            resolve([o]);
            return;
          }
          if (selected.has(i)) selected.delete(i);
          else {
            if (selected.size >= 3 && (isTribute || isRitual)) return;
            if (!isTribute && !isRitual && selected.size >= maxPick) return;
            selected.add(i);
          }
          div.classList.toggle('selected', selected.has(i));
          refreshConfirm();
        });
        cardsRow.appendChild(div);
      });

      $('#prompt-text').appendChild(cardsRow);

      const multi = !(maxPick === 1 && (ctx.min ?? 1) === 1 && !isTribute && !isRitual);
      if (multi) {
        confirmBtn.addEventListener('click', () => {
          box.classList.add('hidden');
          resolve(options.filter((_, i) => selected.has(i)));
        });
        btns.appendChild(confirmBtn);
        refreshConfirm();
      }
      if (cancellable) {
        const cancelBtn = document.createElement('button');
        cancelBtn.className = 'btn-prompt';
        cancelBtn.textContent = '取 消';
        cancelBtn.addEventListener('click', () => {
          box.classList.add('hidden');
          resolve(null);
        });
        btns.appendChild(cancelBtn);
      }
    });
  }

  confirm(prompt: string, card: CardInst, _ctx?: ConfirmContext): Promise<boolean> {
    return new Promise(resolve => {
      this.showPrompt(prompt, [
        { label: '发 动！', primary: true, onClick: () => resolve(true) },
        { label: '不发动', primary: false, onClick: () => resolve(false) },
      ], card);
    });
  }

  private showPrompt(
    text: string,
    buttons: { label: string; primary: boolean; onClick: () => void }[],
    card?: CardInst,
  ) {
    const box = $('#prompt-box');
    box.classList.remove('hidden');
    const pt = $('#prompt-text');
    pt.innerHTML = '';
    if (card) {
      const img = document.createElement('img');
      img.src = cardImg(card.def.id);
      img.style.cssText = 'width:110px;border-radius:6px;display:block;margin:0 auto 12px;box-shadow:0 0 20px rgba(255,215,94,0.4)';
      pt.appendChild(img);
    }
    const span = document.createElement('div');
    span.textContent = text;
    pt.appendChild(span);
    const btns = $('#prompt-buttons');
    btns.innerHTML = '';
    for (const b of buttons) {
      const el = document.createElement('button');
      el.className = 'btn-prompt' + (b.primary ? ' yes' : '');
      el.textContent = b.label;
      el.addEventListener('click', () => {
        box.classList.add('hidden');
        b.onClick();
      });
      btns.appendChild(el);
    }
  }

  // ============ 菜单 ============
  private showMenu(x: number, y: number, items: { label: string; danger: boolean; onClick: () => void }[]) {
    const menu = $('#action-menu');
    menu.innerHTML = '';
    for (const it of items) {
      const div = document.createElement('div');
      div.className = 'menu-item' + (it.danger ? ' danger' : '');
      div.textContent = it.label;
      div.addEventListener('click', (e) => {
        e.stopPropagation();
        this.hideMenu();
        it.onClick();
      });
      menu.appendChild(div);
    }
    const cancel = document.createElement('div');
    cancel.className = 'menu-item cancel';
    cancel.textContent = '取消';
    cancel.addEventListener('click', () => this.hideMenu());
    menu.appendChild(cancel);
    menu.classList.remove('hidden');
    const mw = 190, mh = items.length * 44 + 50;
    menu.style.left = `${Math.min(innerWidth - mw - 10, Math.max(10, x - mw / 2))}px`;
    menu.style.top = `${Math.max(10, y - mh)}px`;
  }
  private showMenuAtCenter(items: { label: string; danger: boolean; onClick: () => void }[]) {
    this.showMenu(innerWidth / 2, innerHeight / 2 + 60, items);
  }
  private hideMenu() { $('#action-menu').classList.add('hidden'); }

  // ============ 展示效果 ============
  banner(text: string) {
    const b = $('#select-banner');
    b.textContent = text;
    b.classList.remove('hidden');
  }
  hideBanner() { $('#select-banner').classList.add('hidden'); }

  cutin(text: string, style: 'cyan' | 'gold' | 'red' = 'cyan'): Promise<void> {
    return new Promise(resolve => {
      const c = $('#cutin');
      c.textContent = text;
      c.className = '';
      c.classList.add(style === 'cyan' ? 'show' : style);
      void c.offsetWidth; // 重启动画
      c.classList.add('show');
      setTimeout(() => { c.className = 'hidden'; resolve(); }, 1400);
    });
  }

  dialogue(speaker: string, text: string, holdMs = 1600): Promise<void> {
    return new Promise(resolve => {
      const d = $('#dialogue');
      d.classList.remove('hidden');
      $('#dialogue-speaker').textContent = speaker;
      $('#dialogue-text').textContent = text;
      setTimeout(() => { d.classList.add('hidden'); resolve(); }, holdMs);
    });
  }

  log(text: string, cls: 'normal' | 'important' | 'battle' = 'normal') {
    const logEl = $('#duel-log');
    const item = document.createElement('div');
    item.className = 'log-item' + (cls !== 'normal' ? ` ${cls}` : '');
    item.textContent = text;
    logEl.prepend(item);
    while (logEl.children.length > 40) logEl.lastChild?.remove();
  }

  dmgFloat(player: PlayerId, amount: number) {
    const el = document.createElement('div');
    el.className = 'dmg-float';
    el.textContent = `-${amount}`;
    el.style.left = player === 0 ? '270px' : '270px';
    el.style.top = player === 0 ? 'calc(100vh - 120px)' : '60px';
    $('#app').appendChild(el);
    setTimeout(() => el.remove(), 1500);
    if (player === 0) {
      const flash = $('#screen-flash');
      flash.style.opacity = '1';
      setTimeout(() => (flash.style.opacity = '0'), 180);
    }
  }

  showResult(win: boolean, reason: string) {
    $('#result-screen').classList.remove('hidden');
    const title = $('#result-title');
    title.textContent = win ? '胜  利' : '败  北';
    title.classList.toggle('lose', !win);
    $('#result-reason').textContent = reason;
  }
}
