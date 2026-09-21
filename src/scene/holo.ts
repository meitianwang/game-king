// ============================================================
// Solid Vision 全息投影系统
//  怪兽全息立绘(shader) / 召唤光柱 / 粒子 / 光束 / 碎裂
// ============================================================
import * as THREE from 'three';
import { cardArt, cardImg, type CardDef } from '../data/cards';
import { Ease, Ticker, cardBackTexture, glowTexture, tween } from './core';

// ---------- 贴图缓存 ----------
export class TextureBank {
  private cache = new Map<string, THREE.Texture>();
  private loader = new THREE.TextureLoader();
  readonly cardBack: THREE.Texture;
  readonly glow: THREE.Texture;

  constructor() {
    this.cardBack = cardBackTexture();
    this.glow = glowTexture();
  }
  get(url: string): THREE.Texture {
    let tex = this.cache.get(url);
    if (!tex) {
      tex = this.loader.load(url);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      this.cache.set(url, tex);
    }
    return tex;
  }
  card(defId: number) { return this.get(cardImg(defId)); }
  art(defId: number) { return this.get(cardArt(defId)); }
}

// ---------- 场上的卡牌实体 ----------
export class FieldCard {
  group = new THREE.Group();
  front: THREE.Mesh;
  back: THREE.Mesh;

  constructor(bank: TextureBank, public defId: number) {
    const geo = new THREE.PlaneGeometry(1.9, 2.77);
    this.front = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      map: defId > 0 ? bank.card(defId) : null, transparent: true,
    }));
    this.back = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      map: bank.cardBack, transparent: true,
    }));
    this.back.rotation.y = Math.PI;
    this.group.add(this.front, this.back);
    // 默认平躺表侧
    this.group.rotation.x = -Math.PI / 2;
  }

  /** faceUp + 守备横置 */
  setState(faceUp: boolean, defPosition: boolean, owner: 0 | 1) {
    this.group.rotation.set(-Math.PI / 2, 0, 0);
    if (!faceUp) this.group.rotation.y = Math.PI; // 翻到背面
    const zRot = defPosition ? Math.PI / 2 : 0;
    this.group.rotation.z = zRot + (owner === 1 ? Math.PI : 0); // 对手的卡转 180°
    if (!faceUp) this.group.rotation.z = -this.group.rotation.z;
  }

  dispose() {
    this.group.removeFromParent();
    this.front.geometry.dispose();
    (this.front.material as THREE.Material).dispose();
    (this.back.material as THREE.Material).dispose();
  }
}

// ---------- 特效工厂 ----------
export class FX {
  constructor(private scene: THREE.Scene, private ticker: Ticker, private bank: TextureBank) {}

  /** 召唤光柱 */
  async lightPillar(pos: THREE.Vector3, color: number, big = false) {
    const h = big ? 16 : 11;
    const r = big ? 2.6 : 1.8;
    const geo = new THREE.CylinderGeometry(r * 0.75, r, h, 24, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    const pillar = new THREE.Mesh(geo, mat);
    pillar.position.copy(pos).y += h / 2;
    this.scene.add(pillar);

    const inner = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.3, r * 0.42, h, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: false,
      }),
    );
    inner.position.copy(pillar.position);
    this.scene.add(inner);

    this.spawnRisingParticles(pos, color, big ? 90 : 55, h);
    this.shockRing(pos, color, big ? 7 : 5);

    await tween(this.ticker, 0.35, k => {
      mat.opacity = k * 0.65;
      (inner.material as THREE.MeshBasicMaterial).opacity = k * 0.8;
      pillar.scale.set(1, k, 1);
      inner.scale.set(1, k, 1);
    }, Ease.outCubic);
    await tween(this.ticker, 0.8, k => {
      mat.opacity = 0.65 * (1 - k);
      (inner.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - k);
      pillar.rotation.y = k * 1.5;
      pillar.scale.set(1 + k * 0.4, 1, 1 + k * 0.4);
    }, Ease.outQuad);
    pillar.removeFromParent();
    inner.removeFromParent();
    geo.dispose(); mat.dispose();
  }

  /** 上升粒子群 */
  spawnRisingParticles(pos: THREE.Vector3, color: number, count: number, height: number) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const vels: number[] = [];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.4 + Math.random() * 1.6;
      positions[i * 3] = pos.x + Math.cos(a) * r;
      positions[i * 3 + 1] = pos.y + Math.random() * 0.5;
      positions[i * 3 + 2] = pos.z + Math.sin(a) * r;
      vels.push((Math.random() - 0.5) * 0.5, 2.5 + Math.random() * 4, (Math.random() - 0.5) * 0.5);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: this.bank.glow, color, size: 0.35, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    this.scene.add(pts);
    let life = 0;
    this.ticker.add((dt) => {
      life += dt;
      const arr = geo.attributes.position.array as Float32Array;
      for (let i = 0; i < count; i++) {
        arr[i * 3] += vels[i * 3] * dt;
        arr[i * 3 + 1] += vels[i * 3 + 1] * dt;
        arr[i * 3 + 2] += vels[i * 3 + 2] * dt;
      }
      geo.attributes.position.needsUpdate = true;
      mat.opacity = Math.max(0, 0.95 - life * 0.8);
      if (life > 1.3) {
        pts.removeFromParent(); geo.dispose(); mat.dispose();
        return false;
      }
    });
  }

  /** 冲击波圆环 */
  shockRing(pos: THREE.Vector3, color: number, maxR = 5) {
    const geo = new THREE.RingGeometry(0.95, 1.0, 48);
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    const ring = new THREE.Mesh(geo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(pos).y += 0.1;
    this.scene.add(ring);
    tween(this.ticker, 0.6, k => {
      ring.scale.setScalar(1 + k * maxR);
      mat.opacity = 0.9 * (1 - k);
    }, Ease.outCubic).then(() => {
      ring.removeFromParent(); geo.dispose(); mat.dispose();
    });
  }

  /** 爆炸（火花 + 闪光） */
  explosion(pos: THREE.Vector3, color = 0xffaa44, big = false) {
    const count = big ? 130 : 70;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const vels: number[] = [];
    for (let i = 0; i < count; i++) {
      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;
      const speed = (big ? 9 : 6) * (0.4 + Math.random());
      const a = Math.random() * Math.PI * 2;
      const b = (Math.random() - 0.3) * Math.PI;
      vels.push(Math.cos(a) * Math.cos(b) * speed, Math.sin(b) * speed + 2, Math.sin(a) * Math.cos(b) * speed);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: this.bank.glow, color, size: big ? 0.6 : 0.42, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    this.scene.add(pts);

    // 中心闪光
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.bank.glow, color: 0xffffff, transparent: true, opacity: 1,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    flash.position.copy(pos);
    flash.scale.setScalar(big ? 10 : 6);
    this.scene.add(flash);

    let life = 0;
    this.ticker.add((dt) => {
      life += dt;
      const arr = geo.attributes.position.array as Float32Array;
      for (let i = 0; i < count; i++) {
        vels[i * 3 + 1] -= 12 * dt; // 重力
        arr[i * 3] += vels[i * 3] * dt;
        arr[i * 3 + 1] += vels[i * 3 + 1] * dt;
        arr[i * 3 + 2] += vels[i * 3 + 2] * dt;
      }
      geo.attributes.position.needsUpdate = true;
      mat.opacity = Math.max(0, 1 - life * 1.1);
      flash.material.opacity = Math.max(0, 1 - life * 3);
      flash.scale.setScalar((big ? 10 : 6) * (1 + life * 2));
      if (life > 1.1) {
        pts.removeFromParent(); flash.removeFromParent();
        geo.dispose(); mat.dispose(); flash.material.dispose();
        return false;
      }
    });
  }

  /** 攻击光束（龙吐息/魔法波动） */
  async beam(from: THREE.Vector3, to: THREE.Vector3, color: number, thickness = 0.5) {
    const dir = to.clone().sub(from);
    const len = dir.length();
    const mid = from.clone().add(to).multiplyScalar(0.5);

    const mk = (r: number, c: number, op: number) => {
      const geo = new THREE.CylinderGeometry(r, r * 1.4, len, 12, 1, true);
      const mat = new THREE.MeshBasicMaterial({
        color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: false,
      });
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(mid);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      this.scene.add(m);
      return m;
    };
    const outer = mk(thickness, color, 0.55);
    const core = mk(thickness * 0.4, 0xffffff, 0.9);

    // 蓄力光球
    const charge = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.bank.glow, color, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    charge.position.copy(from);
    charge.scale.setScalar(0.1);
    this.scene.add(charge);

    await tween(this.ticker, 0.35, k => {
      charge.scale.setScalar(0.1 + k * 3.2);
      outer.scale.set(0.01, 1, 0.01);
      core.scale.set(0.01, 1, 0.01);
    }, Ease.outQuad);
    await tween(this.ticker, 0.16, k => {
      outer.scale.set(k, 1, k);
      core.scale.set(k, 1, k);
      charge.scale.setScalar(3.2 * (1 - k * 0.7));
    }, Ease.outCubic);
    await tween(this.ticker, 0.42, k => {
      const pulse = 1 + Math.sin(k * 40) * 0.12;
      outer.scale.set(pulse, 1, pulse);
      (outer.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - k * 0.4);
    }, Ease.linear);
    await tween(this.ticker, 0.2, k => {
      (outer.material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - k);
      (core.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k);
      charge.material.opacity = 0.95 * (1 - k);
    });
    for (const m of [outer, core]) {
      m.removeFromParent();
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    charge.removeFromParent();
    charge.material.dispose();
  }

  /** 融合漩涡 */
  async fusionVortex(pos: THREE.Vector3) {
    const spiral = new THREE.Group();
    spiral.position.copy(pos).y += 3;
    this.scene.add(spiral);
    const mats: THREE.MeshBasicMaterial[] = [];
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xff8833 : i === 1 ? 0x3388ff : 0xffffff,
        transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: false,
      });
      mats.push(mat);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2 + i * 1.1, 0.12, 8, 64), mat);
      ring.rotation.x = Math.PI / 2 + (Math.random() - 0.5) * 0.8;
      spiral.add(ring);
    }
    const stop = this.ticker.add((dt, t) => {
      spiral.rotation.y += dt * 6;
      spiral.rotation.x = Math.sin(t * 3) * 0.3;
    });
    this.spawnRisingParticles(pos, 0xff8833, 60, 8);
    this.spawnRisingParticles(pos, 0x3388ff, 60, 8);
    await tween(this.ticker, 1.1, k => {
      spiral.scale.setScalar(1 - k * 0.7);
      mats.forEach(m => (m.opacity = 0.7 * (1 - k * 0.5)));
    }, Ease.inCubic);
    this.explosion(pos.clone().setY(pos.y + 3), 0xffffff, true);
    stop();
    spiral.removeFromParent();
    mats.forEach(m => m.dispose());
  }

  /** 直击玩家的冲击闪光 */
  async playerHit(pos: THREE.Vector3, color = 0xff5533) {
    this.explosion(pos, color, true);
    this.shockRing(pos.clone().setY(0.1), color, 9);
  }
}
