// ============================================================
// 决斗者本体 —— 武藤游戏 / 海马濑人（站在场地两端）
// 模型面向 +Z 建造；受击时后仰红闪
// ============================================================
import * as THREE from 'three';
import { Ease, Ticker, blobShadow, tween } from './core';
import { P, toon } from './rig';

export class Duelist {
  group = new THREE.Group();
  model = new THREE.Group();
  private mats: THREE.MeshToonMaterial[] = [];
  private disposed = false;

  constructor(public who: 'yugi' | 'kaiba', ticker: Ticker) {
    const H = 1.95;
    const g = this.model;
    const reg = (m: THREE.MeshToonMaterial) => { this.mats.push(m); return m; };

    if (who === 'yugi') {
      const skin = reg(toon(0xf0c8a0));
      const jacket = reg(toon(0x1a1e3a));   // 深蓝校服
      const pants = reg(toon(0x22264a));
      const gold = reg(toon(0xf0d040));
      // 腿
      for (const s of [-1, 1]) {
        g.add(P.cyl(0.05 * H, 0.055 * H, 0.46 * H, pants, s * 0.08 * H, 0.23 * H, 0));
        g.add(P.sph(0.055 * H, reg(toon(0x111122)), s * 0.08 * H, 0.04 * H, 0.02 * H, 1, 0.55, 1.4));
      }
      // 躯干（校服 + 内衬）
      g.add(P.sph(0.115 * H, jacket, 0, 0.6 * H, 0, 1.1, 1.25, 0.7));
      g.add(P.sph(0.09 * H, reg(toon(0x0e0e18)), 0, 0.47 * H, 0.01 * H, 0.95, 0.8, 0.65));
      // 手臂
      for (const s of [-1, 1]) {
        const arm = P.cyl(0.032 * H, 0.038 * H, 0.34 * H, jacket, s * 0.15 * H, 0.52 * H, 0);
        arm.rotation.z = s * 0.12;
        g.add(arm);
      }
      // 头 + 标志性三色刺头
      const head = new THREE.Group();
      head.position.set(0, 0.84 * H, 0);
      head.add(P.sph(0.095 * H, skin));
      const hairBase = reg(toon(0x1a1026));
      const hairRim = reg(toon(0xb03050));
      head.add(P.sph(0.1 * H, hairBase, 0, 0.03 * H, -0.015 * H, 1, 0.9, 1));
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const spike = P.cone(0.032 * H, 0.17 * H, i % 2 ? hairRim : hairBase,
          Math.cos(a) * 0.07 * H, 0.12 * H, Math.sin(a) * 0.05 * H - 0.01 * H);
        spike.rotation.x = Math.sin(a) * 0.8;
        spike.rotation.z = -Math.cos(a) * 0.8;
        head.add(spike);
      }
      // 金色刘海
      for (const s of [-1, 0, 1]) {
        const bang = P.cone(0.016 * H, 0.1 * H, gold, s * 0.045 * H, 0.045 * H, 0.075 * H);
        bang.rotation.x = Math.PI - 0.5;
        head.add(bang);
      }
      g.add(head);
      // 千年积木（挂饰）
      g.add(P.cone(0.045 * H, 0.07 * H, gold, 0, 0.5 * H, 0.09 * H).rotateX(Math.PI));
    } else {
      const skin = reg(toon(0xe8c0a0));
      const coat = reg(toon(0xe8e8f0));     // 白色风衣
      const inner = reg(toon(0x222638));
      // 风衣下摆（宽大）
      g.add(P.cyl(0.1 * H, 0.2 * H, 0.52 * H, coat, 0, 0.26 * H, -0.01 * H));
      // 腿（下摆开衩前露出）
      for (const s of [-1, 1]) {
        g.add(P.cyl(0.045 * H, 0.05 * H, 0.3 * H, inner, s * 0.07 * H, 0.15 * H, 0.05 * H));
      }
      // 躯干
      g.add(P.sph(0.12 * H, coat, 0, 0.62 * H, 0, 1.15, 1.3, 0.72));
      g.add(P.sph(0.085 * H, inner, 0, 0.52 * H, 0.045 * H, 0.85, 0.9, 0.5));
      // 立领
      g.add(P.cyl(0.085 * H, 0.095 * H, 0.09 * H, coat, 0, 0.78 * H, -0.01 * H));
      // 手臂
      for (const s of [-1, 1]) {
        const arm = P.cyl(0.036 * H, 0.042 * H, 0.36 * H, coat, s * 0.16 * H, 0.52 * H, 0);
        arm.rotation.z = s * 0.1;
        g.add(arm);
      }
      // 头 + 棕发
      const head = new THREE.Group();
      head.position.set(0, 0.88 * H, 0);
      head.add(P.sph(0.09 * H, skin));
      head.add(P.sph(0.095 * H, reg(toon(0x5a4028)), 0, 0.03 * H, -0.02 * H, 1, 0.85, 1.05));
      for (const s of [-1, 1]) {
        head.add(P.sph(0.04 * H, reg(toon(0x5a4028)), s * 0.06 * H, 0.01 * H, 0.055 * H, 1, 1.1, 0.5));
      }
      g.add(head);
    }

    // 决斗盘（左前臂）
    const disk = new THREE.Group();
    const diskBody = reg(toon(0xd8dce8));
    const diskGlow = reg(toon(0x66aaff, { emissive: 0x3366cc, emissiveIntensity: 1.2 }));
    disk.add(P.box(0.34 * H, 0.03 * H, 0.14 * H, diskBody));
    disk.add(P.box(0.3 * H, 0.012 * H, 0.1 * H, diskGlow, 0, 0.022 * H, 0));
    disk.add(P.sph(0.05 * H, reg(toon(0xcc3344)), -0.18 * H, 0.01 * H, 0));
    disk.position.set(-0.2 * H, 0.42 * H, 0.1 * H);
    disk.rotation.y = 0.5;
    g.add(disk);

    this.group.add(g);
    // 接地软阴影
    this.group.add(blobShadow(0.9, 0.45));

    // 待机微动
    const phase = Math.random() * Math.PI * 2;
    ticker.add((dt, t) => {
      if (this.disposed) return false;
      g.position.y = Math.sin(t * 1.8 + phase) * 0.02;
      g.rotation.y = Math.sin(t * 0.7 + phase) * 0.04;
    });
  }

  /** 受到伤害：后仰 + 红闪 */
  async hitReact(ticker: Ticker) {
    const flash = this.mats.map(m => ({ m, c: m.color.clone() }));
    for (const { m } of flash) m.color.lerp(new THREE.Color(0xff3322), 0.55);
    await tween(ticker, 0.16, k => {
      this.model.rotation.x = -0.3 * k;
    }, Ease.outCubic);
    await tween(ticker, 0.5, k => {
      this.model.rotation.x = -0.3 * (1 - k);
      for (const { m, c } of flash) m.color.copy(c).lerp(new THREE.Color(0xff3322), (1 - k) * 0.55);
    }, Ease.outCubic);
    for (const { m, c } of flash) m.color.copy(c);
  }

  dispose() {
    this.disposed = true;
    this.group.removeFromParent();
    this.group.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    for (const m of this.mats) m.dispose();
  }
}
