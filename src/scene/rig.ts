// ============================================================
// 3D 怪兽骨架系统 —— 程序化建模零件库 + 动画 + 登场/被破坏演出
// 模型统一面向 +Z 方向建造，由渲染层负责朝向对手
// ============================================================
import * as THREE from 'three';
import type { CardDef } from '../data/cards';
import { Ease, Ticker, blobShadow, hexagramTexture, tween } from './core';

// ---------- 卡通渲染材质 ----------
let gradientMap: THREE.DataTexture | null = null;
function getGradientMap(): THREE.DataTexture {
  if (!gradientMap) {
    const data = new Uint8Array([80, 160, 255]);
    gradientMap = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
    gradientMap.needsUpdate = true;
  }
  return gradientMap;
}

export function toon(color: number, opts: { emissive?: number; emissiveIntensity?: number } = {}): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getGradientMap(),
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
  });
}

// ---------- 几何零件 ----------
export const P = {
  sph(r: number, mat: THREE.Material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    return m;
  },
  box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    return m;
  },
  cyl(rTop: number, rBottom: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, 14), mat);
    m.position.set(x, y, z);
    return m;
  },
  cone(r: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 12), mat);
    m.position.set(x, y, z);
    return m;
  },
  torus(r: number, tube: number, mat: THREE.Material, arc = Math.PI * 2): THREE.Mesh {
    return new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 24, arc), mat);
  },
  /** 翅膀：扇形薄片（原点在翼根，向 +X 展开），放进 group 便于拍动 */
  wing(len: number, chord: number, mat: THREE.Material): THREE.Group {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(len * 0.45, chord * 0.9, len, chord * 0.15);
    // 膜后缘锯齿
    shape.lineTo(len * 0.78, -chord * 0.18);
    shape.lineTo(len * 0.52, -chord * 0.05);
    shape.lineTo(len * 0.3, -chord * 0.28);
    shape.lineTo(0, -chord * 0.12);
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape, 8);
    const mesh = new THREE.Mesh(geo, mat);
    (mat as THREE.MeshToonMaterial).side = THREE.DoubleSide;
    // 前缘骨
    const bone = P.cyl(0.035 * chord + 0.02, 0.05 * chord + 0.03, len, mat, len / 2, chord * 0.35, 0.01);
    bone.rotation.z = Math.PI / 2 - 0.35;
    const g = new THREE.Group();
    g.add(mesh, bone);
    return g;
  },
  /** 角/爪：弯曲圆锥 */
  horn(len: number, r: number, mat: THREE.Material, bend = 0.5): THREE.Group {
    const g = new THREE.Group();
    const segs = 3;
    for (let i = 0; i < segs; i++) {
      const k = i / segs;
      const seg = P.cone(r * (1 - k * 0.8), len / segs * 1.25, mat, 0, len / segs * (i + 0.4), 0);
      seg.position.z = Math.sin(k * bend) * len * 0.3;
      seg.rotation.x = k * bend;
      g.add(seg);
    }
    return g;
  },
};

// ---------- 武器/装备 ----------
export const W = {
  sword(len: number, mat: THREE.Material, guardMat: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    const blade = P.box(0.09, len, 0.028, mat, 0, len / 2 + 0.14, 0);
    const tip = P.cone(0.063, 0.2, mat, 0, len + 0.24, 0);
    tip.scale.z = 0.3;
    const guard = P.box(0.3, 0.06, 0.08, guardMat, 0, 0.14, 0);
    const hilt = P.cyl(0.035, 0.035, 0.26, guardMat, 0, -0.02, 0);
    g.add(blade, tip, guard, hilt);
    return g;
  },
  axe(len: number, headMat: THREE.Material, poleMat: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    const pole = P.cyl(0.045, 0.05, len, poleMat, 0, len / 2, 0);
    for (const s of [1, -1]) {
      const blade = P.cyl(0.34, 0.34, 0.05, headMat, s * 0.24, len * 0.82, 0);
      blade.rotation.x = Math.PI / 2;
      blade.scale.y = 0.75;
      g.add(blade);
    }
    g.add(pole);
    return g;
  },
  lance(len: number, mat: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    const shaft = P.cyl(0.035, 0.09, len * 0.75, mat, 0, len * 0.375, 0);
    const tip = P.cone(0.1, len * 0.3, mat, 0, len * 0.85, 0);
    const guard = P.cone(0.16, 0.18, mat, 0, len * 0.28, 0);
    g.add(shaft, tip, guard);
    return g;
  },
  staff(len: number, rodMat: THREE.Material, gemMat: THREE.Material, crescent = false): THREE.Group {
    const g = new THREE.Group();
    g.add(P.cyl(0.035, 0.035, len, rodMat, 0, len / 2, 0));
    if (crescent) {
      const c = P.torus(0.17, 0.045, gemMat, Math.PI * 1.4);
      c.position.y = len + 0.1;
      c.rotation.z = Math.PI * 0.8;
      g.add(c);
      g.add(P.sph(0.075, gemMat, 0, len + 0.1, 0));
    } else {
      g.add(P.sph(0.11, gemMat, 0, len + 0.08, 0));
    }
    return g;
  },
  club(len: number, mat: THREE.Material, studMat: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    g.add(P.cyl(0.14, 0.06, len, mat, 0, len / 2, 0));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.add(P.cone(0.04, 0.12, studMat, Math.cos(a) * 0.13, len * 0.8, Math.sin(a) * 0.13));
    }
    return g;
  },
  trident(len: number, mat: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    g.add(P.cyl(0.035, 0.035, len, mat, 0, len / 2, 0));
    for (const s of [-1, 0, 1]) {
      const prong = P.cone(0.05, 0.3, mat, s * 0.12, len + 0.12, 0);
      if (s !== 0) prong.rotation.z = -s * 0.16;
      g.add(prong);
    }
    g.add(P.box(0.3, 0.05, 0.05, mat, 0, len - 0.02, 0));
    return g;
  },
  shield(wd: number, ht: number, mat: THREE.Material, rimMat: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    const face = P.box(wd, ht, 0.07, mat);
    const rim = P.box(wd * 1.08, ht * 1.06, 0.05, rimMat, 0, 0, -0.02);
    g.add(rim, face);
    return g;
  },
};

// ---------- 动画部件角色 ----------
export interface AnimRefs {
  wings?: THREE.Group[];        // 拍动
  tail?: THREE.Group;           // 摇摆
  head?: THREE.Object3D;        // 攻击时前探
  jaw?: THREE.Object3D;         // 攻击时张嘴
  weaponArm?: THREE.Object3D;   // 攻击时挥舞
  shield?: THREE.Object3D;      // 盾牌（攻击盾击 / 守备举盾）
  floaty?: boolean;             // 悬浮型（漂浮起伏更大）
  breathScale?: number;         // 呼吸幅度（默认 1）
  holoLunge?: THREE.Object3D;   // 全息投影前冲蓄力节点
}

// ---------- 3D 怪兽实体 ----------
export class Monster3D {
  group = new THREE.Group();     // 场地定位（外部控制 position/rotation.y）
  model = new THREE.Group();     // 模型本体（动画作用于此）
  hitMesh: THREE.Mesh;           // 拾取用包围体
  ring: THREE.Mesh;
  hexagram: THREE.Mesh;
  readonly height: number;
  private baseY = 0;
  private mats: THREE.Material[] = [];
  private disposed = false;
  private defense = false;
  private bound = false;
  private attackT = -10;         // 攻击动作时间戳

  constructor(
    public def: CardDef,
    model: THREE.Group,
    private anim: AnimRefs,
    height: number,
    private ticker: Ticker,
  ) {
    this.height = height;
    this.model = model;
    this.group.add(model);
    this.baseY = model.position.y;

    // 收集材质（登场淡入/被破坏淡出用）
    this.collectMats();

    // 拾取包围体（不可见）
    this.hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(height * 0.42, height * 0.42, height, 8),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.hitMesh.position.y = height / 2;
    this.group.add(this.hitMesh);

    // 底座光环
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(height * 0.3, height * 0.38, 48),
      new THREE.MeshBasicMaterial({
        color: def.holoColor ?? 0x66ccff, transparent: true, opacity: 0.65,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.08;
    this.group.add(this.ring);

    // 六芒星封印法阵
    this.hexagram = new THREE.Mesh(
      new THREE.PlaneGeometry(height * 0.95, height * 0.95),
      new THREE.MeshBasicMaterial({
        map: hexagramTexture(), color: 0xbb44ff, transparent: true, opacity: 0.9,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      }),
    );
    this.hexagram.rotation.x = -Math.PI / 2;
    this.hexagram.position.y = 0.14;
    this.hexagram.visible = false;
    this.group.add(this.hexagram);

    // 接地软阴影
    this.group.add(blobShadow(height * 0.42, 0.5));

    // 常驻动画（在基础姿态上叠加，不覆盖建造时的朝向）
    this.captureBasePose();
    const phase = Math.random() * Math.PI * 2;
    ticker.add((dt, t) => {
      if (this.disposed) return false;
      const tt = t + phase;
      const breathe = (this.anim.breathScale ?? 1);
      // 呼吸/悬浮
      if (this.anim.floaty) {
        this.model.position.y = this.baseY + Math.sin(tt * 1.6) * 0.16;
      } else {
        this.model.position.y = this.baseY + Math.sin(tt * 2.1) * 0.03 * breathe;
        this.model.scale.y = 1 + Math.sin(tt * 2.1) * 0.012 * breathe;
      }
      // 翅膀：绕自身 z 轴在基础姿态上拍动（支持镜像容器同号叠加或 GLB 左右对称 flapSign）
      if (this.anim.wings) {
        const flap = Math.sin(tt * 2.4) * 0.24;
        this.anim.wings.forEach((w) => {
          const base = w.userData.baseRot as THREE.Euler;
          const sign = (w.userData.flapSign as number | undefined) ?? 1;
          w.rotation.set(base.x, base.y, base.z + flap * sign);
        });
      }
      // 尾巴
      if (this.anim.tail) {
        const base = this.anim.tail.userData.baseRot as THREE.Euler;
        this.anim.tail.rotation.y = base.y + Math.sin(tt * 1.3) * 0.22;
      }
      // 头部微动
      if (this.anim.head && t - this.attackT > 1) {
        const base = this.anim.head.userData.baseRot as THREE.Euler;
        this.anim.head.rotation.x = base.x + Math.sin(tt * 1.7) * 0.05;
      }
      // 法阵旋转
      this.hexagram.rotation.z = -t * 0.6;
      this.ring.rotation.z = t * 0.5;
    });
  }

  private collectMats() {
    this.mats = [];
    this.model.traverse(o => {
      if (o instanceof THREE.Mesh) {
        const list = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of list) {
          if (m && !this.mats.includes(m)) {
            if (m.userData.baseEmissiveIntensity === undefined) {
              const mt = m as THREE.MeshStandardMaterial;
              m.userData.baseEmissiveIntensity = mt.emissiveIntensity ?? 1;
            }
            this.mats.push(m);
          }
        }
      }
    });
  }

  private captureBasePose() {
    for (const w of this.anim.wings ?? []) w.userData.baseRot = w.rotation.clone();
    if (this.anim.head) this.anim.head.userData.baseRot = this.anim.head.rotation.clone();
    if (this.anim.jaw) this.anim.jaw.userData.baseRot = this.anim.jaw.rotation.clone();
    if (this.anim.tail) this.anim.tail.userData.baseRot = this.anim.tail.rotation.clone();
    if (this.anim.shield) {
      this.anim.shield.userData.basePos = this.anim.shield.position.clone();
      this.anim.shield.userData.baseRot = this.anim.shield.rotation.clone();
    }
  }

  /** 异步 GLB 加载完成后无缝热替换模型本体 */
  swapModel(newModel: THREE.Group, newAnim: AnimRefs) {
    if (this.disposed) return;
    const wasVisible = this.model.visible;
    const oldScale = this.model.scale.clone();
    const oldRot = this.model.rotation.clone();
    // 清理旧占位几何与材质
    this.model.removeFromParent();
    this.model.traverse(o => {
      if (o instanceof THREE.Mesh && !o.userData.sharedGeo) o.geometry.dispose();
    });
    for (const m of this.mats) m.dispose();

    this.model = newModel;
    this.anim = newAnim;
    this.baseY = newModel.position.y;
    this.model.visible = wasVisible;
    this.model.scale.copy(oldScale);
    this.model.rotation.copy(oldRot);
    this.group.add(this.model);
    this.collectMats();
    this.captureBasePose();
    this.setDefense(this.defense);
  }

  /** 立即完全可见（重连/同步用） */
  setInstant() {
    this.model.visible = true;
    for (const m of this.mats) {
      if (m.userData.keepTransparent) {
        m.transparent = true;
        m.opacity = (m.userData.baseOpacity as number | undefined) ?? 0.14;
      } else {
        m.transparent = false;
        m.opacity = 1;
      }
    }
  }

  hideNow() {
    this.model.visible = false;
  }

  /** 登场：从光中实体化（缩放 + 淡入 + 发光脉冲） */
  async materialize(ticker: Ticker) {
    this.model.visible = true;
    for (const m of this.mats) { m.transparent = true; m.opacity = 0; }
    const s0 = 0.25;
    await tween(ticker, 0.85, k => {
      const s = s0 + (1 - s0) * k;
      this.model.scale.setScalar(s);
      for (const m of this.mats) {
        m.opacity = Math.min(1, k * 1.6);
        const mt = m as THREE.MeshStandardMaterial;
        const baseE = (m.userData.baseEmissiveIntensity as number | undefined) ?? 1;
        if (mt.emissive && (mt.emissive.r > 0 || mt.emissive.g > 0 || mt.emissive.b > 0)) {
          mt.emissiveIntensity = baseE + (1 - k) * 4;
        }
      }
    }, Ease.outCubic);
    for (const m of this.mats) {
      if (m.userData.keepTransparent) {
        m.transparent = true;
        m.opacity = (m.userData.baseOpacity as number | undefined) ?? 0.14;
      } else {
        m.transparent = false;
        m.opacity = 1;
      }
      const mt = m as THREE.MeshStandardMaterial;
      if (mt.emissive) mt.emissiveIntensity = (m.userData.baseEmissiveIntensity as number | undefined) ?? 1;
    }
    this.model.scale.setScalar(1);
  }

  async dematerialize(ticker: Ticker) {
    for (const m of this.mats) m.transparent = true;
    await tween(ticker, 0.4, k => {
      for (const m of this.mats) m.opacity = 1 - k;
    });
  }

  /** 被破坏：部件炸飞 + 淡出 */
  async explode(ticker: Ticker) {
    const parts: { o: THREE.Object3D; v: THREE.Vector3; spin: THREE.Vector3 }[] = [];
    this.model.traverse(o => {
      if (o instanceof THREE.Mesh && !o.userData.noExplode) {
        parts.push({
          o,
          v: new THREE.Vector3((Math.random() - 0.5) * 7, Math.random() * 6 + 1, (Math.random() - 0.5) * 7),
          spin: new THREE.Vector3(Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3),
        });
      }
    });
    for (const m of this.mats) m.transparent = true;
    // 白闪
    for (const m of this.mats) {
      const mt = m as THREE.MeshToonMaterial;
      if (mt.emissive) { mt.emissive.set(0xffffff); mt.emissiveIntensity = 2; }
    }
    (this.ring.material as THREE.MeshBasicMaterial).opacity = 0;
    await tween(ticker, 0.7, k => {
      const dt = 0.7 / 60;
      for (const p of parts) {
        p.v.y -= 11 * dt;
        p.o.position.addScaledVector(p.v, dt);
        p.o.rotation.x += p.spin.x * dt;
        p.o.rotation.y += p.spin.y * dt;
      }
      for (const m of this.mats) m.opacity = 1 - k;
    }, Ease.outQuad);
    this.model.visible = false;
  }

  /** 攻击动作：挥武器/张嘴前探 */
  async attackAnim(ticker: Ticker) {
    this.attackT = ticker.time;
    const jobs: Promise<void>[] = [];
    if (this.anim.weaponArm) {
      const arm = this.anim.weaponArm;
      const r0 = arm.rotation.x;
      jobs.push((async () => {
        await tween(ticker, 0.18, k => { arm.rotation.x = r0 - k * 1.7; }, Ease.outCubic); // 举起
        await tween(ticker, 0.14, k => { arm.rotation.x = r0 - 1.7 + k * 2.3; }, Ease.inCubic); // 劈下
        await tween(ticker, 0.3, k => { arm.rotation.x = r0 + 0.6 - k * 0.6; }, Ease.outCubic);
      })());
    }
    if (this.anim.jaw) {
      const jaw = this.anim.jaw;
      const jBase = (jaw.userData.baseRot as THREE.Euler | undefined)?.x ?? jaw.rotation.x;
      jobs.push((async () => {
        await tween(ticker, 0.22, k => { jaw.rotation.x = jBase + k * 0.55; }, Ease.outCubic);
        await tween(ticker, 0.45, () => {}, Ease.linear);
        await tween(ticker, 0.25, k => { jaw.rotation.x = jBase + 0.55 * (1 - k); }, Ease.outCubic);
      })());
    }
    if (this.anim.shield) {
      const sh = this.anim.shield;
      const basePos = (sh.userData.basePos as THREE.Vector3 | undefined) ?? sh.position.clone();
      const baseRot = (sh.userData.baseRot as THREE.Euler | undefined) ?? sh.rotation.clone();
      jobs.push((async () => {
        await tween(ticker, 0.16, k => {
          sh.position.z = basePos.z - k * 0.14;
          sh.rotation.x = baseRot.x - k * 0.14;
        }, Ease.outCubic);
        await tween(ticker, 0.12, k => {
          sh.position.z = basePos.z - 0.14 + k * 0.42;
          sh.rotation.x = baseRot.x - 0.14 + k * 0.24;
        }, Ease.inCubic);
        await tween(ticker, 0.32, k => {
          sh.position.z = basePos.z + 0.28 * (1 - k);
          sh.rotation.x = baseRot.x + 0.10 * (1 - k);
        }, Ease.outCubic);
      })());
    }
    if (this.anim.head) {
      const head = this.anim.head;
      const base = (head.userData.baseRot as THREE.Euler | undefined)?.x ?? 0;
      jobs.push((async () => {
        await tween(ticker, 0.2, k => { head.rotation.x = base - k * 0.35; }, Ease.outCubic);
        await tween(ticker, 0.5, k => { head.rotation.x = base - 0.35 + k * 0.35; }, Ease.outCubic);
      })());
    }
    if (this.anim.holoLunge) {
      const hl = this.anim.holoLunge;
      jobs.push((async () => {
        await tween(ticker, 0.16, k => {
          hl.position.z = -0.22 * k;
          hl.scale.setScalar(1 + 0.04 * k);
        }, Ease.outCubic);
        await tween(ticker, 0.14, k => {
          hl.position.z = -0.22 + 0.92 * k;
          hl.scale.setScalar(1.04 + 0.06 * k);
        }, Ease.inCubic);
        await tween(ticker, 0.36, k => {
          hl.position.z = 0.70 * (1 - k);
          hl.scale.setScalar(1 + 0.10 * (1 - k));
        }, Ease.outCubic);
      })());
    }
    await Promise.all(jobs);
  }

  /** 吐息/法术光束的发射点（世界坐标） */
  beamOrigin(): THREE.Vector3 {
    const src = this.anim.head ?? this.model;
    const v = new THREE.Vector3();
    src.getWorldPosition(v);
    if (!this.anim.head) v.y += this.height * 0.6;
    return v;
  }

  setDefense(def: boolean) {
    // 守备：俯身压低的防御姿态；有盾牌组则略微压低前倾格挡
    this.defense = def;
    this.model.rotation.x = def ? 0.14 : 0;
    this.model.scale.setScalar(def ? 0.92 : 1);
    if (this.anim.shield) {
      const basePos = this.anim.shield.userData.basePos as THREE.Vector3 | undefined;
      if (basePos) {
        this.anim.shield.position.y = basePos.y + (def ? -0.05 : 0);
        this.anim.shield.position.z = basePos.z + (def ? 0.06 : 0);
      }
    }
    this.updateRingColor();
  }

  setSpellbound(bound: boolean) {
    this.bound = bound;
    this.hexagram.visible = bound;
    this.updateRingColor();
  }

  private updateRingColor() {
    const c = this.bound ? 0xbb44ff : this.defense ? 0x4488ff : (this.def.holoColor ?? 0x66ccff);
    (this.ring.material as THREE.MeshBasicMaterial).color.set(c);
  }

  dispose() {
    this.disposed = true;
    this.group.removeFromParent();
    this.group.traverse(o => {
      if (o instanceof THREE.Mesh && !o.userData.sharedGeo) o.geometry.dispose();
    });
    for (const m of this.mats) m.dispose();
  }
}
