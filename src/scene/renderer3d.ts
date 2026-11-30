// ============================================================
// 决斗渲染编排器 —— 引擎事件 → 3D 演出
// ============================================================
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { CardInst, DuelEvent, DuelState, PlayerId } from '../engine/types';
import { hasStatus, statusValue } from '../engine/status';
import { buildArena, type Arena } from './arena';
import { Ease, Ticker, delay, textSprite, tween } from './core';
import { Duelist } from './duelists';
import { FX, FieldCard, TextureBank } from './holo';
import { initModelEnv, preloadGlbModels } from './modelLoader';
import { Monster3D } from './rig';
import { buildMonster } from './zoo';

interface CardVisual {
  card: FieldCard;
  holo: Monster3D | null;
  label: THREE.Sprite | null;
  labelText: string;
  uid: number;
}

export type PickResult =
  | { kind: 'card'; uid: number }
  | { kind: 'none' };

export class DuelRenderer {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  ticker = new Ticker();
  bank = new TextureBank();
  arena: Arena;
  fx: FX;
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;

  private visuals = new Map<number, CardVisual>();
  private camTarget = new THREE.Vector3(0, 1.3, -6.5);
  private camHome = new THREE.Vector3(0, 6.2, 24.5);
  private camTargetHome = new THREE.Vector3(0, 1.3, -6.5);
  private shake = 0;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private highlights = new Map<number, THREE.Mesh>();
  private swordsGroups: [THREE.Group | null, THREE.Group | null] = [null, null];
  private lastState: DuelState | null = null;
  duelists: [Duelist, Duelist];

  /** UI 注册的 3D 点击回调 */
  onPick: ((r: PickResult) => void) | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(innerWidth, innerHeight);
    // 电影感色调映射
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.65;
    this.camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.1, 400);
    this.camera.position.copy(this.camHome);
    this.arena = buildArena(this.scene);
    initModelEnv(this.renderer);
    preloadGlbModels();
    this.fx = new FX(this.scene, this.ticker, this.bank);

    // 后处理：泛光辉光（开启 4x MSAA 渲染目标，消除怪兽轮廓锯齿）
    const msaaTarget = new THREE.WebGLRenderTarget(innerWidth, innerHeight, {
      samples: 4,
      type: THREE.HalfFloatType,
    });
    this.composer = new EffectComposer(this.renderer, msaaTarget);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.55, 0.85);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    // 决斗者：游戏（近端，背对镜头）/ 海马（远端，面向镜头）
    this.duelists = [new Duelist('yugi', this.ticker), new Duelist('kaiba', this.ticker)];
    this.duelists[0].group.position.copy(this.arena.duelistPos(0));
    this.duelists[0].group.rotation.y = Math.PI; // 面向对手（-Z）
    this.duelists[1].group.position.copy(this.arena.duelistPos(1));
    this.scene.add(this.duelists[0].group, this.duelists[1].group);

    addEventListener('resize', () => {
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(innerWidth, innerHeight);
      this.composer.setSize(innerWidth, innerHeight);
    });

    canvas.addEventListener('pointerdown', (e) => this.handlePointer(e));
    canvas.addEventListener('pointermove', (e) => {
      const hit = this.pick(e);
      canvas.style.cursor = hit.kind === 'card' ? 'pointer' : 'default';
      this.hoverUid = hit.kind === 'card' ? hit.uid : null;
    });

    let last = performance.now();
    const loop = (now: number) => {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.ticker.update(dt);
      this.arena.update(this.ticker.time);
      // 摄像机（含震动 + FOV punch 回弹）
      const shakeV = new THREE.Vector3(
        (Math.random() - 0.5) * this.shake,
        (Math.random() - 0.5) * this.shake,
        0,
      );
      this.shake *= Math.pow(0.02, dt);
      if (Math.abs(this.camera.fov - 46) > 0.01) {
        this.camera.fov += (46 - this.camera.fov) * Math.min(1, dt * 7);
        this.camera.updateProjectionMatrix();
      }
      this.camera.position.add(shakeV);
      this.camera.lookAt(this.camTarget);
      this.camera.position.sub(shakeV);
      this.composer.render();
    };
    requestAnimationFrame(loop);
  }

  /** 命中顿帧：瞬间慢动作 + FOV 冲击 */
  hitStop(power = 1) {
    this.ticker.timeScale = 0.06;
    this.camera.fov = 46 - 3.5 * power;
    this.camera.updateProjectionMatrix();
    setTimeout(() => { this.ticker.timeScale = 1; }, 70 + power * 50);
  }

  hoverUid: number | null = null;

  // ---------- 拾取 ----------
  private pick(e: PointerEvent): PickResult {
    this.pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const meshes: THREE.Object3D[] = [];
    for (const v of this.visuals.values()) {
      // 隐藏的卡（表侧怪兽的卡体）不参与拾取，raycaster 不会自动跳过 invisible
      if (v.card.group.visible) {
        v.card.group.traverse(o => { o.userData.uid = v.uid; meshes.push(o); });
      }
      if (v.holo) v.holo.hitMesh.userData.uid = v.uid, meshes.push(v.holo.hitMesh);
    }
    const hits = this.raycaster.intersectObjects(meshes, false);
    if (hits.length) return { kind: 'card', uid: hits[0].object.userData.uid };
    return { kind: 'none' };
  }
  private handlePointer(e: PointerEvent) {
    const r = this.pick(e);
    this.onPick?.(r);
  }

  // ---------- 状态同步（每个事件后调用，兜底保证一致） ----------
  sync(state: DuelState) {
    this.lastState = state;
    const seen = new Set<number>();
    for (const pid of [0, 1] as PlayerId[]) {
      const pl = state.players[pid];
      // 怪兽区
      pl.monsters.forEach((m, i) => {
        if (!m) return;
        seen.add(m.uid);
        const v = this.ensureVisual(m);
        const pos = this.arena.zonePos(pid, 'monster', i);
        // 表侧怪兽：只显示 3D 本体；里侧盖放：显示大张卡背投影悬浮地面
        // 卡片位置始终同步（拾取/动画取景依赖它）
        if (m.faceUp) {
          v.card.group.visible = false;
          v.card.group.position.copy(pos).setY(0.02);
          v.card.group.scale.setScalar(1);
        } else {
          v.card.group.visible = true;
          v.card.setState(false, m.position === 'def', pid);
          v.card.group.position.copy(pos).setY(0.5);
          v.card.group.scale.setScalar(1.9);
        }
        // 3D 怪兽模型
        if (m.faceUp) {
          if (!v.holo) {
            v.holo = buildMonster(m.def, this.ticker);
            v.holo.setInstant();
            this.scene.add(v.holo.group);
          }
          v.holo.group.position.copy(pos);
          // 面向对手（模型建造时朝 +Z）
          v.holo.group.rotation.y = pid === 0 ? Math.PI : 0;
          v.holo.setDefense(m.position === 'def');
          v.holo.setSpellbound(hasStatus(m, 'sealed'));
          this.updateLabel(v, m);
        } else if (v.holo) {
          v.holo.dispose();
          v.holo = null;
          this.clearLabel(v);
        }
      });
      // 魔陷区：立在决斗者身前的卡（盖卡背面朝向对手）
      pl.spellTraps.forEach((st, i) => {
        if (!st) return;
        seen.add(st.uid);
        const v = this.ensureVisual(st);
        const pos = this.arena.zonePos(pid, 'spellTrap', i);
        v.card.group.visible = true;
        v.card.group.position.copy(pos).setY(0.92);
        v.card.group.scale.setScalar(0.78);
        // 立牌：顶端向自家决斗者微仰；表侧正面朝镜头，里侧一律卡背朝镜头（不泄密）
        v.card.group.rotation.set(pid === 0 ? 0.18 : -0.18, st.faceUp ? 0 : Math.PI, 0);
        this.clearLabel(v);
      });
      // 光之护封剑视觉
      this.updateSwords(pid, statusValue(pl, 'attackLock') > 0);
    }
    // 移除已离场的
    for (const [uid, v] of this.visuals) {
      if (!seen.has(uid)) {
        v.holo?.dispose();
        v.card.dispose();
        this.clearLabel(v);
        this.visuals.delete(uid);
      }
    }
  }

  private ensureVisual(c: CardInst): CardVisual {
    let v = this.visuals.get(c.uid);
    if (!v) {
      v = { card: new FieldCard(this.bank, c.def.id), holo: null, label: null, labelText: '', uid: c.uid };
      this.scene.add(v.card.group);
      this.visuals.set(c.uid, v);
    }
    return v;
  }

  private updateLabel(v: CardVisual, m: CardInst) {
    if (!this.lastState) return;
    const duelLikeAtk = this.computeAtk(m);
    const text = m.position === 'atk' ? `ATK ${duelLikeAtk}` : `DEF ${m.def.def}`;
    if (v.labelText === text && v.label) return;
    this.clearLabel(v);
    v.label = textSprite(text, {
      size: 46,
      color: m.position === 'atk' ? '#ffcc55' : '#77bbff',
    });
    // 近端（我方）缩小、远端（对手）放大，抵消透视差异
    v.label.scale.multiplyScalar(m.owner === 0 ? 0.62 : 1.15);
    const pos = v.card.group.position;
    // 标签放在怪兽脚下光环靠镜头一侧
    const zonePos = this.arena.zonePos(m.owner, 'monster', m.zone >= 0 ? m.zone : 2);
    v.label.position.set(zonePos.x, 0.5, zonePos.z + 2.9);
    this.scene.add(v.label);
    v.labelText = text;
  }
  /** 渲染层的攻击力计算（与引擎口径一致，仅用于展示） */
  private computeAtk(m: CardInst): number {
    const s = this.lastState!;
    let atk = m.def.atk ?? 0;
    if (m.def.effectId === 'dmg_boost') {
      const dm = [...s.players[0].grave, ...s.players[1].grave].filter(g => g.def.id === 46986414).length;
      atk += dm * 300;
    }
    if (m.def.effectId === 'buster_blader') {
      const opp = s.players[(1 - m.owner) as PlayerId];
      const dragons = [...opp.monsters.filter((x): x is CardInst => !!x), ...opp.grave]
        .filter(c => c.def.kind === 'monster' && c.def.race === '龙').length;
      atk += dragons * 500;
    }
    return atk;
  }
  private clearLabel(v: CardVisual) {
    if (v.label) {
      v.label.removeFromParent();
      v.label.material.map?.dispose();
      v.label.material.dispose();
      v.label = null;
      v.labelText = '';
    }
  }

  /** 光之护封剑：被封锁方场上插三把光剑 */
  private updateSwords(pid: PlayerId, active: boolean) {
    const cur = this.swordsGroups[pid];
    if (active && !cur) {
      const g = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const sword = new THREE.Group();
        const blade = new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.22, 4.6, 6),
          new THREE.MeshBasicMaterial({ color: 0xffe98a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, fog: false }),
        );
        blade.position.y = 2.3;
        const tip = new THREE.Mesh(
          new THREE.ConeGeometry(0.22, 0.8, 6),
          new THREE.MeshBasicMaterial({ color: 0xfff3bb, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, fog: false }),
        );
        tip.rotation.x = Math.PI;
        tip.position.y = -0.1;
        sword.add(blade, tip);
        sword.position.set((i - 1) * 4.2, 0, pid === 0 ? 0.2 : -0.2);
        sword.rotation.z = (i - 1) * 0.1;
        g.add(sword);
      }
      g.position.z = pid === 0 ? 5.4 : -5.4;
      this.scene.add(g);
      this.swordsGroups[pid] = g;
      this.fx.spawnRisingParticles(new THREE.Vector3(0, 0, pid === 0 ? 5.4 : -5.4), 0xffe98a, 40, 6);
    } else if (!active && cur) {
      cur.removeFromParent();
      this.swordsGroups[pid] = null;
    }
  }

  // ---------- 高亮 ----------
  setHighlights(uids: number[], color = 0x66ff88) {
    for (const [, m] of this.highlights) m.removeFromParent();
    this.highlights.clear();
    for (const uid of uids) {
      const v = this.visuals.get(uid);
      if (!v) continue;
      const r = v.holo ? v.holo.height * 0.34 : 1.45;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r, r * 1.16, 40),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.copy(v.card.group.position).y = 0.12;
      this.scene.add(ring);
      this.highlights.set(uid, ring);
      this.ticker.add((dt, t) => {
        if (!this.highlights.has(uid)) return false;
        ring.scale.setScalar(1 + Math.sin(t * 5) * 0.06);
      });
    }
  }

  // ---------- 摄像机 ----------
  private async camTo(pos: THREE.Vector3, target: THREE.Vector3, dur = 0.7) {
    const p0 = this.camera.position.clone();
    const t0 = this.camTarget.clone();
    await tween(this.ticker, dur, k => {
      this.camera.position.lerpVectors(p0, pos, k);
      this.camTarget.lerpVectors(t0, target, k);
    }, Ease.inOutCubic);
  }
  async camHomeReset(dur = 0.8) {
    await this.camTo(this.camHome, this.camTargetHome, dur);
  }

  addShake(amount: number) { this.shake = Math.max(this.shake, amount); }

  // ---------- 事件演出 ----------
  async handleEvent(ev: DuelEvent, state: DuelState): Promise<void> {
    switch (ev.type) {
      case 'draw': {
        await this.animDraw(ev.player);
        break;
      }
      case 'summon': {
        this.sync(state);
        const v = this.visuals.get(ev.card.uid);
        if (v?.holo) {
          v.holo.hideNow();
          const big = (ev.card.def.level ?? 0) >= 6 || ev.how === 'fusion' || ev.how === 'ritual';
          const pos = v.card.group.position.clone();
          const color = ev.card.def.holoColor ?? 0x66ccff;
          if (big) {
            const camPos = new THREE.Vector3(pos.x * 0.5 + (pos.x >= 0 ? 5 : -5), 3.6, pos.z + 9.5);
            await Promise.all([
              this.camTo(camPos, pos.clone().setY(2.6), 0.55),
              this.fx.lightPillar(pos, color, true),
              v.holo.materialize(this.ticker),
            ]);
            await delay(this.ticker, 0.5);
            await this.camHomeReset(0.7);
          } else {
            await Promise.all([
              this.fx.lightPillar(pos, color, false),
              v.holo.materialize(this.ticker),
            ]);
          }
        }
        break;
      }
      case 'setMonster':
      case 'setSpellTrap': {
        this.sync(state);
        const v = this.visuals.get(ev.card.uid);
        if (v) {
          const target = v.card.group.position.clone();
          v.card.group.position.y += 3;
          await tween(this.ticker, 0.35, k => {
            v.card.group.position.y = target.y + 3 * (1 - k);
          }, Ease.outCubic);
        }
        break;
      }
      case 'flip': {
        this.sync(state);
        const v = this.visuals.get(ev.card.uid);
        if (v?.holo) {
          v.holo.hideNow();
          await Promise.all([
            this.fx.lightPillar(v.card.group.position.clone(), ev.card.def.holoColor ?? 0x66ccff),
            v.holo.materialize(this.ticker),
          ]);
        }
        break;
      }
      case 'positionChange': {
        this.sync(state);
        await delay(this.ticker, 0.3);
        break;
      }
      case 'activateSpell':
      case 'activateTrap': {
        // 卡片立起展示
        const v = this.ensureVisual(ev.card);
        const owner = ev.card.owner;
        const basePos = ev.card.zone >= 0
          ? this.arena.zonePos(owner, 'spellTrap', ev.card.zone)
          : new THREE.Vector3(0, 0, owner === 0 ? 11.8 : -11.8);
        v.card.group.position.copy(basePos);
        const isTrap = ev.type === 'activateTrap';
        const color = isTrap ? 0xff44aa : 0x44ff99;
        // 立起 + 发光
        await tween(this.ticker, 0.4, k => {
          v.card.group.rotation.x = -Math.PI / 2 + (Math.PI / 2.6) * k;
          v.card.group.rotation.y = 0;
          v.card.group.rotation.z = 0;
          v.card.group.position.y = basePos.y + k * 1.6;
        }, Ease.outBack);
        this.fx.shockRing(basePos, color, 4);
        this.fx.spawnRisingParticles(basePos, color, 40, 5);
        await delay(this.ticker, 0.75);
        this.sync(state);
        break;
      }
      case 'cancelActivate': {
        this.sync(state);
        break;
      }
      case 'attackDeclare': {
        const av = this.visuals.get(ev.attacker.uid);
        if (av) {
          // 攻击者蓄力发光
          const pos = av.card.group.position.clone();
          this.fx.spawnRisingParticles(pos, ev.attacker.def.holoColor ?? 0xffffff, 30, 4);
          const targetPos = ev.target
            ? this.visuals.get(ev.target.uid)?.card.group.position.clone() ?? this.arena.playerPos((1 - ev.attacker.owner) as PlayerId)
            : this.arena.playerPos((1 - ev.attacker.owner) as PlayerId);
          if (!ev.target) {
            // 直接攻击：回到主视角，让怪兽冲向镜头/对面
            await this.camHomeReset(0.45);
            break;
          }
          // 侧面 3/4 运镜：站在攻击线的垂直方向看双方
          const mid = pos.clone().add(targetPos).multiplyScalar(0.5);
          const dir = targetPos.clone().sub(pos).setY(0).normalize();
          const perp = new THREE.Vector3(dir.z, 0, -dir.x);
          if (perp.lengthSq() < 0.01) perp.set(1, 0, 0);
          if (perp.z < 0) perp.negate(); // 优先从玩家一侧观看
          const camPos = mid.clone().addScaledVector(perp, 13).add(new THREE.Vector3(0, 5.4, 0));
          await this.camTo(camPos, mid.clone().setY(2.2), 0.5);
        }
        break;
      }
      case 'attackNegated': {
        // 防御屏障闪光
        const av = this.visuals.get(ev.attacker.uid);
        if (av) {
          const defenderSide = (1 - ev.attacker.owner) as PlayerId;
          const barrierPos = new THREE.Vector3(0, 1.6, defenderSide === 0 ? 5.5 : -5.5);
          this.fx.shockRing(barrierPos, 0x66eeff, 8);
          this.fx.explosion(barrierPos.clone().setY(2), 0x66eeff, false);
          this.addShake(0.15);
        }
        await delay(this.ticker, 0.6);
        await this.camHomeReset(0.6);
        this.sync(state);
        break;
      }
      case 'battle': {
        const av = this.visuals.get(ev.attacker.uid);
        if (!av) break;
        const from = av.holo
          ? av.holo.beamOrigin()
          : av.card.group.position.clone().setY(1.6);
        const to = ev.target
          ? (this.visuals.get(ev.target.uid)?.card.group.position.clone().setY(1.6) ?? this.arena.playerPos((1 - ev.attacker.owner) as PlayerId))
          : this.arena.playerPos((1 - ev.attacker.owner) as PlayerId);
        const color = ev.attacker.def.holoColor ?? 0xffffff;
        const race = ev.attacker.def.race;
        // 攻击动作（张嘴/挥武器）与光束/突进并行
        if (av.holo) void av.holo.attackAnim(this.ticker);
        if (race === '龙' || race === '魔法师' || race === '恶魔') {
          // 远程光束攻击
          await this.fx.beam(from, to, color, (ev.attacker.def.atk ?? 1000) >= 3000 ? 0.8 : 0.5);
        } else {
          // 突进攻击
          const g = av.holo?.group ?? av.card.group;
          const orig = g.position.clone();
          await tween(this.ticker, 0.28, k => {
            g.position.lerpVectors(orig, to.clone().setY(orig.y), k);
          }, Ease.inCubic);
          tween(this.ticker, 0.4, k => {
            g.position.lerpVectors(to.clone().setY(orig.y), orig, k);
          }, Ease.outCubic);
        }
        this.fx.explosion(to, 0xffaa44, (ev.attacker.def.atk ?? 0) >= 2800);
        // 命中顿帧：伤害越大冲击越强
        this.hitStop(ev.damage ? Math.min(1.6, ev.damage.amount / 2500 + 0.5) : 0.5);
        this.addShake(ev.damage ? Math.min(0.5, ev.damage.amount / 6000) + 0.18 : 0.18);
        if (!ev.target) {
          await this.fx.playerHit(to);
        }
        await delay(this.ticker, 0.35);
        break;
      }
      case 'destroy': {
        const jobs: Promise<void>[] = [];
        for (const c of ev.cards) {
          const v = this.visuals.get(c.uid);
          if (v?.holo) {
            const pos = v.holo.group.position.clone().setY(v.holo.height * 0.5);
            this.fx.explosion(pos, c.def.holoColor ?? 0x88ccff, false);
            jobs.push(v.holo.explode(this.ticker));
          } else if (v) {
            const pos = v.card.group.position.clone();
            this.fx.explosion(pos.setY(0.8), 0xff8866, false);
          }
        }
        await Promise.all(jobs);
        this.sync(state);
        await this.camHomeReset(0.55);
        break;
      }
      case 'damage': {
        this.addShake(Math.min(0.6, ev.amount / 5000) + 0.1);
        // 决斗者受击后仰
        void this.duelists[ev.player].hitReact(this.ticker);
        break;
      }
      case 'toGrave': {
        this.sync(state);
        break;
      }
      case 'fusionStart': {
        // 素材飞向中央漩涡
        const center = new THREE.Vector3(0, 0, ev.result.owner === 0 ? 7 : -7);
        const jobs: Promise<void>[] = [];
        for (const m of ev.materials) {
          const v = this.visuals.get(m.uid);
          if (v) {
            const g = v.holo?.group ?? v.card.group;
            const orig = g.position.clone();
            jobs.push(tween(this.ticker, 0.6, k => {
              g.position.lerpVectors(orig, center, k);
              g.scale.setScalar(1 - k * 0.5);
            }, Ease.inCubic));
          }
        }
        await Promise.all(jobs);
        await this.fx.fusionVortex(center);
        this.sync(state);
        break;
      }
      case 'ritualStart': {
        const center = new THREE.Vector3(0, 0, ev.result.owner === 0 ? 7 : -7);
        this.fx.spawnRisingParticles(center, 0x8899ff, 80, 9);
        await this.fx.lightPillar(center, 0x5566ff, true);
        this.sync(state);
        break;
      }
      case 'reborn': {
        const gravePos = this.arena.gravePos(ev.from);
        await this.fx.lightPillar(gravePos, 0xffdd66, false);
        this.sync(state);
        break;
      }
      case 'trigger': {
        const pos = new THREE.Vector3(0, 1.8, ev.player === 0 ? 12.5 : -12.5);
        const color = ev.card.def.holoColor ?? 0xcc8844;
        this.fx.explosion(pos, color, true);
        this.fx.shockRing(pos.clone().setY(0.1), color, 7);
        await delay(this.ticker, 0.5);
        break;
      }
      case 'phase':
      case 'turnStart': {
        if (this.camera.position.distanceTo(this.camHome) > 1) {
          await this.camHomeReset(0.5);
        }
        this.sync(state);
        break;
      }
      case 'gameOver': {
        await delay(this.ticker, 0.4);
        break;
      }
      default:
        this.sync(state);
    }
  }

  private async animDraw(player: PlayerId) {
    const from = this.arena.deckPos(player);
    const card = new FieldCard(this.bank, 0);
    // 用卡背飞行动画（从决斗盘飞向手牌方向）
    card.front.visible = false;
    card.group.position.copy(from);
    this.scene.add(card.group);
    const to = player === 0
      ? new THREE.Vector3(2.2, 3.4, 18.5)
      : new THREE.Vector3(-2.2, 3.0, -15.5);
    await tween(this.ticker, 0.32, k => {
      card.group.position.lerpVectors(from, to, k);
      card.group.rotation.x = -Math.PI / 2 + k * 0.9;
    }, Ease.outCubic);
    card.dispose();
  }
}
