// ============================================================
// 决斗者本体 —— 武藤游戏 / 海马濑人（站在场地两端）
// 优先加载 3D 工作室高精度 PBR GLB 模型；模型面向 +Z 建造，受击时后仰红闪
// ============================================================
import * as THREE from 'three';
import { Ease, Ticker, blobShadow, tween } from './core';
import { instantiateDuelistAsync, tryInstantiateDuelistSync } from './modelLoader';
import { P, toon, type AnimRefs } from './rig';

type ColorMaterial = THREE.MeshToonMaterial | THREE.MeshStandardMaterial;

export class Duelist {
  group = new THREE.Group();
  model = new THREE.Group();
  private mats: ColorMaterial[] = [];
  private anim: AnimRefs = {};
  private disposed = false;

  constructor(public who: 'yugi' | 'kaiba', ticker: Ticker) {
    const g = this.model;
    this.group.add(g);
    this.group.add(blobShadow(0.9, 0.45));

    const cached = tryInstantiateDuelistSync(who);
    if (cached) {
      this.mountGlb(cached.model, cached.anim, cached.materials);
    } else {
      this.buildFallback();
      void instantiateDuelistAsync(who).then((loaded) => {
        if (!loaded || this.disposed) return;
        this.clearCurrentModel();
        this.mountGlb(loaded.model, loaded.anim, loaded.materials);
      });
    }

    // 待机微动（呼吸 + 头部/手臂自然神态）
    const phase = Math.random() * Math.PI * 2;
    ticker.add((_dt, t) => {
      if (this.disposed) return false;
      const tt = t + phase;
      g.position.y = Math.sin(tt * 1.8) * 0.018;
      g.rotation.y = Math.sin(tt * 0.7) * 0.035;
      if (this.anim.head) {
        const base = (this.anim.head.userData.baseRot as THREE.Euler | undefined) ?? new THREE.Euler();
        this.anim.head.rotation.x = base.x + Math.sin(tt * 1.5) * 0.03;
      }
      if (this.anim.weaponArm) {
        const base = (this.anim.weaponArm.userData.baseRot as THREE.Euler | undefined) ?? new THREE.Euler();
        this.anim.weaponArm.rotation.x = base.x + Math.sin(tt * 1.2) * 0.04;
      }
    });
  }

  private mountGlb(glbRoot: THREE.Group, anim: AnimRefs, materials: THREE.MeshStandardMaterial[]) {
    this.model.add(glbRoot);
    this.anim = anim;
    if (anim.head) anim.head.userData.baseRot = anim.head.rotation.clone();
    if (anim.weaponArm) anim.weaponArm.userData.baseRot = anim.weaponArm.rotation.clone();
    this.mats = materials;
  }

  private clearCurrentModel() {
    this.model.traverse((o) => {
      if (o instanceof THREE.Mesh && !o.userData.sharedGeo) {
        o.geometry.dispose();
      }
    });
    for (const m of this.mats) m.dispose();
    this.mats = [];
    this.model.clear();
  }

  private buildFallback() {
    const H = 1.95;
    const g = this.model;
    const reg = (m: THREE.MeshToonMaterial) => { this.mats.push(m); return m; };
    const coat = reg(toon(this.who === 'yugi' ? 0x1a1e3a : 0xe8e8f0));
    g.add(P.cyl(0.1 * H, 0.14 * H, 0.9 * H, coat, 0, 0.45 * H, 0));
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
    this.clearCurrentModel();
  }
}
