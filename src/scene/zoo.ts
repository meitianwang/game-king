// ============================================================
// 怪兽模型动物园 —— 每只动漫怪兽的程序化 3D 造型
// 全部面向 +Z 建造；返回 Monster3D 实体
// ============================================================
import * as THREE from 'three';
import type { CardDef } from '../data/cards';
import type { Ticker } from './core';
import { GLB_MONSTERS, hasGlbModel, instantiateGlbAsync, tryInstantiateGlbSync } from './modelLoader';
import { SOLID_VISION_PROTOS, hasSolidVisionProto, instantiateSolidVisionAsync } from './solidVisionHolo';
import { AnimRefs, Monster3D, P, W, toon } from './rig';

interface Built { model: THREE.Group; anim: AnimRefs; height: number; }

// ============================================================
// 基础体型
// ============================================================

interface HumanoidCfg {
  H?: number;               // 总高
  skin: number;             // 皮肤/主体色
  armor: number;            // 铠甲/衣着色
  accent: number;           // 点缀色
  bulk?: number;            // 壮硕程度 1=标准
  head?: 'helmet' | 'wizardHat' | 'skull' | 'bullHead' | 'clown' | 'golem' | 'elf' | 'dragonHelm' | 'beard' | 'hair';
  hairColor?: number;
  weapon?: THREE.Group | null;      // 右手武器（+Y 为刃方向）
  offhand?: THREE.Group | null;     // 左手（盾等）
  boneWings?: boolean;              // 骨翼（恶魔）
  robe?: boolean;                   // 长袍下摆（法师）
  spikes?: boolean;                 // 肩刺
  eye?: number;                     // 发光眼色
}

function buildHumanoid(cfg: HumanoidCfg): Built {
  const H = cfg.H ?? 2.4;
  const bulk = cfg.bulk ?? 1;
  const g = new THREE.Group();
  const skin = toon(cfg.skin);
  const armor = toon(cfg.armor);
  const accent = toon(cfg.accent);

  // 腿/袍
  if (cfg.robe) {
    g.add(P.cyl(0.11 * H * bulk, 0.17 * H * bulk, 0.5 * H, armor, 0, 0.25 * H, 0));
  } else {
    for (const s of [-1, 1]) {
      g.add(P.cyl(0.045 * H * bulk, 0.055 * H * bulk, 0.44 * H, armor, s * 0.085 * H, 0.22 * H, 0));
      g.add(P.sph(0.055 * H * bulk, armor, s * 0.085 * H, 0.045 * H, 0.02 * H, 1, 0.6, 1.4)); // 脚
    }
  }
  // 躯干
  g.add(P.sph(0.13 * H * bulk, armor, 0, 0.6 * H, 0, 1.15, 1.3, 0.75)); // 胸
  g.add(P.sph(0.1 * H * bulk, cfg.robe ? armor : skin, 0, 0.46 * H, 0, 1, 0.85, 0.7)); // 腹
  // 肩甲
  for (const s of [-1, 1]) {
    g.add(P.sph(0.065 * H * bulk, accent, s * 0.165 * H * bulk, 0.7 * H, 0));
    if (cfg.spikes) {
      const spike = P.cone(0.03 * H, 0.12 * H, accent, s * 0.19 * H * bulk, 0.76 * H, 0);
      spike.rotation.z = -s * 0.5;
      g.add(spike);
    }
  }
  // 手臂（组内建，肩部为枢轴，便于挥舞）
  const mkArm = (side: -1 | 1, hold: THREE.Group | null) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.18 * H * bulk, 0.68 * H, 0);
    arm.add(P.cyl(0.035 * H * bulk, 0.042 * H * bulk, 0.34 * H, skin, 0, -0.17 * H, 0));
    const hand = P.sph(0.048 * H * bulk, skin, 0, -0.35 * H, 0);
    arm.add(hand);
    if (hold) {
      hold.position.set(0, -0.35 * H, 0.03 * H);
      // 法师竖持法杖，其余武器前倾持握
      hold.rotation.x = cfg.robe ? 0.12 : Math.PI / 2.2;
      arm.add(hold);
    }
    arm.rotation.z = side * 0.14;
    g.add(arm);
    return arm;
  };
  const weaponArm = mkArm(1, cfg.weapon ?? null);
  mkArm(-1, cfg.offhand ?? null);

  // 头
  const head = new THREE.Group();
  head.position.set(0, 0.86 * H, 0.01 * H);
  const face = P.sph(0.105 * H, skin);
  head.add(face);
  const eyeMat = toon(cfg.eye ?? 0xffffff, { emissive: cfg.eye ?? 0x000000, emissiveIntensity: cfg.eye ? 1.6 : 0 });
  if (cfg.eye) {
    for (const s of [-1, 1]) head.add(P.sph(0.016 * H, eyeMat, s * 0.035 * H, 0.01 * H, 0.075 * H));
  }
  switch (cfg.head) {
    case 'helmet':
      head.add(P.sph(0.095 * H, accent, 0, 0.02 * H, -0.01 * H, 1, 1.05, 1));
      head.add(P.cone(0.02 * H, 0.14 * H, accent, 0, 0.14 * H, 0));
      break;
    case 'wizardHat': {
      const hat = P.cone(0.1 * H, 0.28 * H, armor, 0, 0.16 * H, 0);
      hat.rotation.z = 0.18;
      head.add(hat);
      head.add(P.cyl(0.115 * H, 0.115 * H, 0.02 * H, armor, 0, 0.055 * H, 0));
      break;
    }
    case 'skull': {
      face.material = toon(0xe8e4d8);
      head.add(P.box(0.09 * H, 0.05 * H, 0.06 * H, toon(0xd8d4c8), 0, -0.07 * H, 0.03 * H)); // 下颚
      for (const s of [-1, 1]) {
        const horn = P.horn(0.22 * H, 0.028 * H, toon(0xd8d4c8), 0.9);
        horn.position.set(s * 0.07 * H, 0.05 * H, 0);
        horn.rotation.z = -s * 1.0;
        head.add(horn);
        head.add(P.sph(0.02 * H, toon(0xff3322, { emissive: 0xff3322 }), s * 0.035 * H, 0.01 * H, 0.07 * H));
      }
      break;
    }
    case 'bullHead': {
      head.add(P.box(0.07 * H, 0.055 * H, 0.08 * H, skin, 0, -0.02 * H, 0.08 * H)); // 口鼻
      for (const s of [-1, 1]) {
        const horn = P.horn(0.2 * H, 0.026 * H, toon(0xf5eedd), 0.6);
        horn.position.set(s * 0.08 * H, 0.05 * H, 0);
        horn.rotation.z = -s * 1.25;
        head.add(horn);
      }
      head.add(P.sph(0.095 * H, accent, 0, 0.03 * H, -0.02 * H, 1, 0.8, 0.9)); // 头盔
      break;
    }
    case 'clown':
      head.add(P.cone(0.07 * H, 0.2 * H, armor, 0, 0.15 * H, 0));
      head.add(P.sph(0.025 * H, accent, 0, 0.26 * H, 0));
      head.add(P.torus(0.1 * H, 0.02 * H, accent).rotateX(Math.PI / 2).translateZ(-0.1 * H));
      face.material = toon(0xf0f0f5);
      break;
    case 'golem': {
      face.removeFromParent();
      const gh = P.box(0.14 * H, 0.11 * H, 0.12 * H, armor, 0, 0.01 * H, 0);
      head.add(gh);
      head.add(P.sph(0.032 * H, toon(0xffee44, { emissive: 0xffee44 }), 0, 0.01 * H, 0.065 * H));
      break;
    }
    case 'elf':
      head.add(P.sph(0.09 * H, toon(cfg.hairColor ?? 0xd8c878), 0, 0.035 * H, -0.02 * H, 1, 0.8, 1));
      for (const s of [-1, 1]) {
        const ear = P.cone(0.018 * H, 0.07 * H, skin, s * 0.095 * H, 0.01 * H, 0);
        ear.rotation.z = -s * Math.PI / 2;
        head.add(ear);
      }
      break;
    case 'beard':
      head.add(P.cone(0.05 * H, 0.12 * H, toon(0xe8e8e8), 0, -0.08 * H, 0.05 * H).rotateX(Math.PI));
      head.add(P.sph(0.09 * H, accent, 0, 0.04 * H, -0.01 * H, 1, 0.7, 1)); // 头巾
      break;
    case 'dragonHelm': {
      const helm = P.sph(0.1 * H, toon(0xe8e4d8), 0, 0.03 * H, 0, 1, 0.95, 1.1);
      head.add(helm);
      head.add(P.box(0.05 * H, 0.04 * H, 0.1 * H, toon(0xe8e4d8), 0, 0.05 * H, 0.1 * H)); // 龙吻
      for (const s of [-1, 1]) {
        const horn = P.horn(0.14 * H, 0.02 * H, toon(0xe8e4d8), 0.7);
        horn.position.set(s * 0.06 * H, 0.08 * H, -0.02 * H);
        horn.rotation.z = -s * 0.7;
        head.add(horn);
      }
      break;
    }
    default: // hair
      head.add(P.sph(0.09 * H, toon(cfg.hairColor ?? 0x684838), 0, 0.035 * H, -0.015 * H, 1, 0.85, 1));
  }
  g.add(head);

  // 骨翼（镜像容器对称）
  const wings: THREE.Group[] = [];
  if (cfg.boneWings) {
    for (const s of [-1, 1] as const) {
      const holder = new THREE.Group();
      holder.position.set(s * 0.12 * H, 0.68 * H, -0.08 * H);
      holder.scale.x = s;
      const wing = P.wing(0.5 * H, 0.28 * H, toon(0x3a2a4a));
      wing.rotation.order = 'YXZ';
      wing.rotation.y = -Math.PI * 0.3;
      wing.rotation.z = 0.45;
      holder.add(wing);
      g.add(holder);
      wings.push(wing);
    }
  }

  return { model: g, anim: { weaponArm, head, wings: wings.length ? wings : undefined }, height: H };
}

interface DragonCfg {
  H?: number;
  body: number; belly: number; membrane: number; eye: number;
  heads?: number;           // 青眼究极龙 = 3
  noseHorn?: boolean;
  slim?: boolean;
}

function buildDragon(cfg: DragonCfg): Built {
  const H = cfg.H ?? 3.6;
  const g = new THREE.Group();
  const body = toon(cfg.body);
  const belly = toon(cfg.belly);
  const memb = toon(cfg.membrane);
  const slim = cfg.slim ? 0.8 : 1;

  // 后腿（存在感强的大腿+脚）
  for (const s of [-1, 1]) {
    g.add(P.sph(0.085 * H * slim, body, s * 0.13 * H, 0.3 * H, -0.02 * H, 1, 1.3, 1.1)); // 大腿
    g.add(P.cyl(0.04 * H * slim, 0.055 * H * slim, 0.22 * H, body, s * 0.13 * H, 0.13 * H, 0));
    g.add(P.sph(0.06 * H * slim, body, s * 0.13 * H, 0.035 * H, 0.04 * H, 1.1, 0.5, 1.6)); // 脚
    for (let c = -1; c <= 1; c++) {
      g.add(P.cone(0.014 * H, 0.06 * H, belly, s * 0.13 * H + c * 0.03 * H, 0.03 * H, 0.12 * H).rotateX(Math.PI / 2.3));
    }
  }
  // 躯干：胸腏前倾，龙的站姿
  const chest = P.sph(0.15 * H * slim, body, 0, 0.46 * H, 0.03 * H, 1.05, 1.35, 1.0);
  chest.rotation.x = 0.45;
  g.add(chest);
  g.add(P.sph(0.11 * H * slim, body, 0, 0.32 * H, -0.04 * H, 1, 1.1, 1)); // 臀
  // 腹甲段（胸口到小腹的横条）
  for (let i = 0; i < 4; i++) {
    const seg = P.sph(0.075 * H * slim * (1 - i * 0.08), belly, 0, (0.5 - i * 0.065) * H, (0.115 - i * 0.012) * H, 1.15, 0.45, 0.5);
    seg.rotation.x = 0.5;
    g.add(seg);
  }
  // 小前臂（抱胸前）
  for (const s of [-1, 1]) {
    const arm = P.cyl(0.026 * H, 0.032 * H, 0.17 * H, body, s * 0.12 * H, 0.5 * H, 0.1 * H);
    arm.rotation.x = -1.1;
    arm.rotation.z = s * 0.35;
    g.add(arm);
    g.add(P.sph(0.032 * H, body, s * 0.1 * H, 0.44 * H, 0.16 * H));
  }

  // 颈：从胸口斜 45° 前上方拉出，头在最前端
  const headCount = cfg.heads ?? 1;
  let mainHead: THREE.Group | null = null;
  let mainJaw: THREE.Object3D | null = null;
  for (let i = 0; i < headCount; i++) {
    const spread = headCount === 1 ? 0 : (i - (headCount - 1) / 2);
    const neck = new THREE.Group();
    neck.position.set(spread * 0.1 * H, 0.56 * H, 0.08 * H);
    neck.rotation.y = spread * 0.5;
    // 颈段：前伸为主，抬升为辅（45° 弧线），密集球串无缝衔接
    const N = 9;
    for (let n = 0; n <= N; n++) {
      const t = n / N;
      const y = 0.165 * t;
      const z = 0.25 * Math.pow(t, 1.12);
      neck.add(P.sph(0.062 * H * slim * (1 - t * 0.28), body, 0, y * H, z * H));
    }
    // 头：加大颅骨 + 长吻 + 下颇
    const head = new THREE.Group();
    head.position.set(0, 0.21 * H, 0.31 * H);
    head.add(P.sph(0.085 * H * slim, body, 0, 0.01 * H, -0.01 * H, 1, 0.85, 1.1));            // 颅骨
    head.add(P.box(0.08 * H * slim, 0.05 * H, 0.16 * H, body, 0, -0.005 * H, 0.11 * H));      // 上吻
    head.add(P.box(0.084 * H * slim, 0.02 * H, 0.06 * H, body, 0, 0.03 * H, 0.06 * H));       // 眉弓
    const jaw = new THREE.Group();
    jaw.position.set(0, -0.04 * H, 0.03 * H);
    jaw.add(P.box(0.062 * H * slim, 0.022 * H, 0.14 * H, belly, 0, 0, 0.06 * H));
    head.add(jaw);
    // 发光蓝眼（青眼！）
    const eyeMat = toon(cfg.eye, { emissive: cfg.eye, emissiveIntensity: 2.4 });
    for (const s of [-1, 1]) head.add(P.sph(0.018 * H, eyeMat, s * 0.055 * H, 0.025 * H, 0.045 * H));
    // 后掠双角
    for (const s of [-1, 1]) {
      const fin = P.horn(0.2 * H, 0.02 * H, body, 0.35);
      fin.position.set(s * 0.05 * H, 0.05 * H, -0.05 * H);
      fin.rotation.x = -2.5;
      head.add(fin);
    }
    if (cfg.noseHorn) head.add(P.cone(0.018 * H, 0.08 * H, belly, 0, 0.055 * H, 0.12 * H).rotateX(0.4));
    // 头默认微俯，盯着前方
    head.rotation.x = 0.25;
    neck.add(head);
    g.add(neck);
    if (i === Math.floor((headCount - 1) / 2)) { mainHead = head; mainJaw = jaw; }
  }

  // 翅膀：右翼建造 + 左侧用镜像容器，彻底对称
  const wings: THREE.Group[] = [];
  for (const s of [-1, 1] as const) {
    const holder = new THREE.Group();          // 镜像容器
    holder.position.set(s * 0.09 * H, 0.56 * H, -0.05 * H);
    holder.scale.x = s;                        // 左侧整体镜像
    const wing = P.wing(0.66 * H, 0.36 * H, memb);
    wing.rotation.order = 'YXZ';
    wing.rotation.y = -Math.PI * 0.3;          // 展向侧后方
    wing.rotation.z = 0.5;                     // 上扬
    holder.add(wing);
    g.add(holder);
    wings.push(wing);
  }
  // 尾：拖地后伸逐渐变细（密集球串）
  const tail = new THREE.Group();
  tail.position.set(0, 0.3 * H, -0.12 * H);
  const TN = 11;
  for (let n = 0; n <= TN; n++) {
    const t = n / TN;
    tail.add(P.sph(0.055 * H * slim * (1 - t * 0.62), body, 0, -0.27 * t * H, (-0.06 - 0.55 * t) * H));
  }
  tail.add(P.cone(0.018 * H, 0.09 * H, belly, 0, -0.28 * H, -0.67 * H).rotateX(-1.9)); // 尾尖
  g.add(tail);

  return {
    model: g,
    anim: { wings, tail, head: mainHead ?? undefined, jaw: mainJaw ?? undefined, breathScale: 1.4 },
    height: H,
  };
}

function buildKuriboh(): Built {
  const H = 1.15;
  const g = new THREE.Group();
  const fur = toon(0x7a5230);
  const body = P.sph(0.42 * H, fur, 0, 0.5 * H, 0);
  g.add(body);
  // 毛发簇
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2;
    const b = Math.random() * Math.PI;
    const r = 0.42 * H;
    const tuft = P.cone(0.05 * H, 0.16 * H, fur,
      Math.sin(b) * Math.cos(a) * r, 0.5 * H + Math.cos(b) * r, Math.sin(b) * Math.sin(a) * r);
    tuft.lookAt(0, 0.5 * H, 0);
    tuft.rotateX(-Math.PI / 2);
    g.add(tuft);
  }
  // 大眼睛
  for (const s of [-1, 1]) {
    g.add(P.sph(0.1 * H, toon(0xf5f0e0), s * 0.14 * H, 0.55 * H, 0.34 * H));
    g.add(P.sph(0.05 * H, toon(0x203020, { emissive: 0x101810 }), s * 0.14 * H, 0.55 * H, 0.42 * H));
  }
  // 绿爪
  for (const s of [-1, 1]) {
    for (let c = 0; c < 3; c++) {
      g.add(P.cone(0.025 * H, 0.1 * H, toon(0x66aa44), s * (0.3 + c * 0.05) * H, 0.22 * H, 0.18 * H - c * 0.04 * H).rotateX(1.2));
    }
  }
  return { model: g, anim: { floaty: true }, height: H };
}

function buildGenie(): Built {
  const H = 2.6;
  const g = new THREE.Group();
  const skin = toon(0x3fae5a);
  // 烟雾下身
  g.add(P.sph(0.16 * H, toon(0x2c7a42), 0, 0.28 * H, 0, 1, 1.2, 1));
  g.add(P.sph(0.09 * H, toon(0x225f33), 0, 0.12 * H, 0.02 * H));
  g.add(P.cone(0.04 * H, 0.1 * H, toon(0x1a4a28), 0, 0.03 * H, 0.03 * H));
  // 壮硕上身
  g.add(P.sph(0.2 * H, skin, 0, 0.55 * H, 0, 1.15, 1.1, 0.8));
  // 交叉双臂
  for (const s of [-1, 1]) {
    const arm = P.cyl(0.045 * H, 0.055 * H, 0.3 * H, skin, s * 0.1 * H, 0.6 * H, 0.14 * H);
    arm.rotation.z = s * Math.PI / 2.3;
    arm.rotation.y = -s * 0.3;
    g.add(arm);
    g.add(P.sph(0.055 * H, skin, -s * 0.14 * H, 0.62 * H, 0.16 * H));
  }
  // 头
  const head = new THREE.Group();
  head.position.set(0, 0.82 * H, 0.02 * H);
  head.add(P.sph(0.095 * H, skin));
  head.add(P.cone(0.03 * H, 0.12 * H, toon(0x2c7a42), 0, 0.12 * H, 0)); // 冲天辫
  head.add(P.cone(0.045 * H, 0.1 * H, toon(0x2c7a42), 0, -0.08 * H, 0.05 * H).rotateX(Math.PI)); // 山羊胡
  const eyeMat = toon(0xffdd44, { emissive: 0xffaa22, emissiveIntensity: 1.6 });
  for (const s of [-1, 1]) head.add(P.sph(0.018 * H, eyeMat, s * 0.04 * H, 0.015 * H, 0.08 * H));
  // 金耳环
  for (const s of [-1, 1]) {
    const ring = P.torus(0.03 * H, 0.008 * H, toon(0xd8b040));
    ring.position.set(s * 0.095 * H, -0.02 * H, 0);
    head.add(ring);
  }
  g.add(head);
  return { model: g, anim: { floaty: true, head }, height: H };
}

function buildLizard(): Built {
  const H = 1.9; // 站高（体长更长）
  const g = new THREE.Group();
  const scale = toon(0x5a9948);
  const plate = toon(0xb8c4cc);
  // 横卧躯体
  g.add(P.sph(0.24 * H, scale, 0, 0.3 * H, 0, 1, 0.85, 1.9));
  // 背甲
  for (let i = 0; i < 4; i++) {
    g.add(P.box(0.26 * H, 0.04 * H, 0.14 * H, plate, 0, 0.47 * H - i * 0.008 * H, 0.24 * H - i * 0.16 * H));
    g.add(P.cone(0.03 * H, 0.1 * H, plate, 0, 0.53 * H, 0.2 * H - i * 0.16 * H));
  }
  // 四肢
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(P.cyl(0.045 * H, 0.055 * H, 0.26 * H, scale, sx * 0.2 * H, 0.14 * H, sz * 0.24 * H));
  }
  // 头
  const head = new THREE.Group();
  head.position.set(0, 0.38 * H, 0.5 * H);
  head.add(P.sph(0.11 * H, scale, 0, 0, 0, 1, 0.85, 1.2));
  const jaw = new THREE.Group();
  jaw.add(P.box(0.1 * H, 0.03 * H, 0.14 * H, toon(0x487a38), 0, -0.045 * H, 0.06 * H));
  head.add(jaw);
  const eyeMat = toon(0xffcc33, { emissive: 0xcc8811, emissiveIntensity: 1.4 });
  for (const s of [-1, 1]) head.add(P.sph(0.02 * H, eyeMat, s * 0.055 * H, 0.03 * H, 0.05 * H));
  g.add(head);
  // 尾
  const tail = new THREE.Group();
  tail.position.set(0, 0.28 * H, -0.42 * H);
  for (let n = 0; n < 3; n++) tail.add(P.sph(0.1 * H * (1 - n * 0.25), scale, 0, 0, -n * 0.16 * H));
  g.add(tail);
  return { model: g, anim: { head, jaw, tail }, height: H };
}

// ============================================================
// 具名怪兽
// ============================================================
type Builder = () => Built;

const builders: Record<number, Builder> = {
  // ---- 青眼白龙 ----
  89631139: () => buildDragon({ H: 4.6, body: 0xe8eef8, belly: 0xc2d4e8, membrane: 0xaac6e8, eye: 0x2277ff }),
  // ---- 青眼究极龙 ----
  23995346: () => buildDragon({ H: 5.8, body: 0xe8eef8, belly: 0xc2d4e8, membrane: 0xaac6e8, eye: 0x2277ff, heads: 3 }),
  // ---- 诅咒之龙 ----
  28279543: () => buildDragon({ H: 3.6, body: 0xd8b850, belly: 0xb89838, membrane: 0x8a5aa8, eye: 0xff5522, noseHorn: true, slim: true }),
  // ---- 黑魔导 ----
  46986414: () => buildHumanoid({
    H: 2.6, skin: 0xd8b090, armor: 0x7a4fd0, accent: 0x5a3aa8, head: 'wizardHat', robe: true,
    weapon: W.staff(1.2, toon(0x4a3888), toon(0x66ff88, { emissive: 0x44cc66, emissiveIntensity: 1.8 })),
  }),
  // ---- 黑魔导女孩 ----
  38033121: () => buildHumanoid({
    H: 2.35, skin: 0xf0c8a8, armor: 0xf078b8, accent: 0x66a8f0, head: 'wizardHat', hairColor: 0xf0d868, robe: true,
    weapon: W.staff(1.05, toon(0xe86aa8), toon(0x88ccff, { emissive: 0x5599ff, emissiveIntensity: 1.8 }), true),
  }),
  // ---- 恶魔的召唤 ----
  70781052: () => buildHumanoid({
    H: 2.75, skin: 0x8a7aa8, armor: 0x5a4878, accent: 0xe8e4d8, head: 'skull', bulk: 1.25, boneWings: true, eye: 0xff3322,
  }),
  // ---- 精灵剑士 ----
  91152256: () => buildHumanoid({
    H: 2.3, skin: 0xe8c8a8, armor: 0x4a9858, accent: 0xc8b060, head: 'elf', hairColor: 0xd8c878,
    weapon: W.sword(0.85, toon(0xd8dde8), toon(0xa88838)),
  }),
  // ---- 暗黑骑士盖亚 ----
  6368038: () => buildHumanoid({
    H: 2.5, skin: 0x8888a0, armor: 0x5a5aa8, accent: 0xb04868, head: 'helmet', bulk: 1.1,
    weapon: W.lance(1.5, toon(0x9098b8)), offhand: W.lance(1.3, toon(0x8890b0)),
  }),
  // ---- 龙骑士盖亚 ----
  66889139: () => {
    const dragon = buildDragon({ H: 3.8, body: 0xd8b850, belly: 0xb89838, membrane: 0x8a5aa8, eye: 0xff5522, slim: true });
    const knight = buildHumanoid({
      H: 1.6, skin: 0x8888a0, armor: 0x5a5aa8, accent: 0xb04868, head: 'helmet',
      weapon: W.lance(1.1, toon(0x9098b8)),
    });
    knight.model.position.set(0, 0.5 * 3.8, -0.05 * 3.8);
    dragon.model.add(knight.model);
    return { model: dragon.model, anim: { ...dragon.anim, weaponArm: knight.anim.weaponArm }, height: 4.3 };
  },
  // ---- 栗子球 ----
  40640057: () => buildKuriboh(),
  // ---- 破坏之剑士 ----
  78193831: () => buildHumanoid({
    H: 2.65, skin: 0x687888, armor: 0x2a7a88, accent: 0x8a4aa8, head: 'helmet', bulk: 1.15,
    weapon: W.sword(1.35, toon(0xc8d4e0), toon(0x5a4888)),
  }),
  // ---- 大盾守卫 ----
  65240384: () => buildHumanoid({
    H: 2.35, skin: 0xc8a888, armor: 0x8a6848, accent: 0xa88848, head: 'hair', hairColor: 0x483828, bulk: 1.1,
    offhand: W.shield(1.25, 1.8, toon(0x9a8a68), toon(0x6a5a40)),
  }),
  // ---- 混沌战士 ----
  5405694: () => buildHumanoid({
    H: 2.7, skin: 0x9098b0, armor: 0x3a4a88, accent: 0x88b8f0, head: 'helmet', bulk: 1.1, eye: 0x88ccff,
    weapon: W.sword(1.15, toon(0xe0e8f8), toon(0x4a5a98)), offhand: W.shield(0.65, 0.9, toon(0x3a4a88), toon(0x88b8f0)),
  }),
  // ---- 磁石战士α ----
  99785935: () => buildHumanoid({
    H: 2.2, skin: 0x9aa0aa, armor: 0x8a9098, accent: 0xcc4444, head: 'golem', bulk: 1.2,
    weapon: W.sword(0.75, toon(0xc8ccd4), toon(0xcc4444)),
  }),
  // ---- 磁石战士β ----
  39256679: () => buildHumanoid({
    H: 2.2, skin: 0xd8c050, armor: 0xc8b040, accent: 0x4466cc, head: 'golem', bulk: 1.25,
  }),
  // ---- 血魔-赤色恶魔 ----
  14898066: () => buildHumanoid({
    H: 2.45, skin: 0x6a5a70, armor: 0x3a3048, accent: 0x8a2838, head: 'bullHead', bulk: 1.2, spikes: true, eye: 0xff4422,
    weapon: W.axe(1.25, toon(0xb8c0cc), toon(0x4a4058)),
  }),
  // ---- 神灯精灵·拉金 ----
  97590747: () => buildGenie(),
  // ---- 牛头人 ----
  5053103: () => buildHumanoid({
    H: 2.45, skin: 0x9a6848, armor: 0xb03838, accent: 0xd8a040, head: 'bullHead', bulk: 1.25,
    weapon: W.axe(1.3, toon(0xc8ccd8), toon(0x6a4a30)),
  }),
  // ---- 暗黑小丑萨基 ----
  66602787: () => buildHumanoid({
    H: 2.3, skin: 0xb0b8d0, armor: 0x3a3a68, accent: 0x8a3050, head: 'clown', eye: 0x66ffee,
  }),
  // ---- 龙之统治者 ----
  17985575: () => buildHumanoid({
    H: 2.35, skin: 0xc8b8a8, armor: 0x2a2a3a, accent: 0x4a4a5a, head: 'dragonHelm', robe: true, eye: 0x88aaff,
    weapon: W.staff(1.0, toon(0x3a3a4a), toon(0xe8e4d8)),
  }),
  // ---- 凯撒海马 ----
  17444133: () => buildHumanoid({
    H: 2.4, skin: 0x6888c0, armor: 0x2a5a9a, accent: 0x88c8e8, head: 'helmet', eye: 0xaaddff,
    weapon: W.trident(1.3, toon(0xb8d0e8)), offhand: W.shield(0.6, 0.85, toon(0x2a5a9a), toon(0x88c8e8)),
  }),
  // ---- 审判之人 ----
  30113682: () => buildHumanoid({
    H: 2.6, skin: 0xe0b898, armor: 0x4a8858, accent: 0xc8b060, head: 'beard', bulk: 1.3,
    weapon: W.club(1.15, toon(0x9a7a50), toon(0xb8c0cc)),
  }),
  // ---- 装甲蜥蜴 ----
  6007213: () => buildLizard(),
};

// ---------- 种族兜底 ----------
function fallback(def: CardDef): Built {
  const c = def.holoColor ?? 0x8899aa;
  switch (def.race) {
    case '龙': return buildDragon({ H: 3.6, body: c, belly: 0xc8c8c8, membrane: 0x8888aa, eye: 0xff5522 });
    case '魔法师': return buildHumanoid({ H: 2.4, skin: 0xd8b090, armor: c, accent: 0x555577, head: 'wizardHat', robe: true, weapon: W.staff(1.05, toon(0x555577), toon(c, { emissive: c })) });
    case '恶魔': return buildHumanoid({ H: 2.6, skin: c, armor: 0x443355, accent: 0xddd8cc, head: 'skull', bulk: 1.2, boneWings: true, eye: 0xff3322 });
    case '岩石': return buildHumanoid({ H: 2.2, skin: c, armor: c, accent: 0x666666, head: 'golem', bulk: 1.3 });
    case '兽战士': return buildHumanoid({ H: 2.45, skin: c, armor: 0x554433, accent: 0x882222, head: 'bullHead', bulk: 1.2, weapon: W.axe(1.15, toon(0xb8c0cc), toon(0x554433)) });
    case '海龙': return buildHumanoid({ H: 2.4, skin: c, armor: 0x2a5a9a, accent: 0x88c8e8, head: 'helmet', weapon: W.trident(1.25, toon(0xb8d0e8)) });
    case '爬虫类': return buildLizard();
    default: return buildHumanoid({ H: 2.4, skin: 0xd8b898, armor: c, accent: 0x777788, head: 'helmet', weapon: W.sword(0.9, toon(0xd0d8e0), toon(0x777788)) });
  }
}

/** 构建怪兽 3D 实体（优先使用 3D 工作室 GLB 资产，无则按程序化造型/种族兜底） */
export function buildMonster(def: CardDef, ticker: Ticker): Monster3D {
  // 体型差异已由各自 H 体现；整体放大适配街头对峙尺度（怪兽明显大于决斗者）
  const scale = 1.25;
  if (hasGlbModel(def.id)) {
    const syncHit = tryInstantiateGlbSync(def.id);
    if (syncHit) {
      syncHit.model.scale.multiplyScalar(scale);
      const wrapper = new THREE.Group();
      wrapper.add(syncHit.model);
      return new Monster3D(def, wrapper, syncHit.anim, syncHit.height * scale, ticker);
    }
    // 预加载尚未完成时先用空容器占位，数毫秒内 GLB 就绪后无缝热替换
    const targetH = GLB_MONSTERS[def.id].targetHeight;
    const placeholder = new THREE.Group();
    const monster = new Monster3D(def, placeholder, { breathScale: 0.75 }, targetH * scale, ticker);
    void instantiateGlbAsync(def.id).then((loaded) => {
      if (!loaded) return;
      loaded.model.scale.multiplyScalar(scale);
      const wrapper = new THREE.Group();
      wrapper.add(loaded.model);
      monster.swapModel(wrapper, loaded.anim);
    });
    return monster;
  }
  if (hasSolidVisionProto(def.id)) {
    const targetH = SOLID_VISION_PROTOS[def.id].targetHeight;
    const placeholder = new THREE.Group();
    const monster = new Monster3D(def, placeholder, { breathScale: 1.0 }, targetH * scale, ticker);
    void instantiateSolidVisionAsync(def.id, scale).then((loaded) => {
      if (!loaded) return;
      const wrapper = new THREE.Group();
      wrapper.add(loaded.model);
      monster.swapModel(wrapper, loaded.anim);
    });
    return monster;
  }

  const built = (builders[def.id] ?? (() => fallback(def)))();
  built.model.scale.multiplyScalar(scale);
  const wrapper = new THREE.Group();
  wrapper.add(built.model);
  return new Monster3D(def, wrapper, built.anim, built.height * scale, ticker);
}
