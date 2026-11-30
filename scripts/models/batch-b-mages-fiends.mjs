// ============================================================
// Batch B Official-Art Generator (4 Iconic Spellcasters & Fiends)
//  1. 46986414 Dark Magician (黑魔导)
//  2. 38033121 Dark Magician Girl (黑魔导女孩)
//  3. 70781052 Summoned Skull (恶魔的召唤)
//  4. 40640057 Kuriboh (栗子球)
// ============================================================
import path from 'node:path';
import {
  MeshPart, v3, smoothstep,
  buildLoft, buildSculptSphere, buildHairBlade, buildSculptSheet, writeGLB,
} from './mesh-kit.mjs';
import {
  makeSkinSet, makeEyeSet, makeHairSet, makeMetalSet, makeFabricSet,
  makeBoneSet, makeScaleSet, makeCrystalSet, matFromMaps,
} from './pbr-lib.mjs';
import {
  groundParts, rotXYZ, buildAnimeHead, buildAnatomicalTorso,
  buildBentLimb, buildHand, buildHeroicBoot, buildRibbedWing,
} from './char-lib.mjs';

const ROOT = '/Users/meitianwang/workspace/gameking';
const TEX_DIR = path.join(ROOT, 'assets/models/tex/batch-b');

// ------------------------------------------------------------
// 1. 46986414 — Dark Magician (黑魔导)
// ------------------------------------------------------------
function buildDarkMagician() {
  const skin = matFromMaps('DM_Skin', makeSkinSet(TEX_DIR, 'dm_skin', {
    base: [232, 194, 158], shadow: [182, 134, 98], warm: [238, 170, 138], rough: 0.48,
  }));
  const eye = matFromMaps('DM_Eye', makeEyeSet(TEX_DIR, 'dm_eye', {
    irisOuter: [18, 92, 188], irisInner: [110, 218, 255], pupil: [8, 16, 36],
  }));
  const darkBrow = matFromMaps('DM_Brow', makeHairSet(TEX_DIR, 'dm_brow', {
    root: [18, 14, 34], mid: [34, 24, 62], tip: [54, 38, 92],
  }));
  const violetArmor = matFromMaps('DM_VioletArmor', makeMetalSet(TEX_DIR, 'dm_violet_armor', {
    base: [92, 36, 148], edge: [176, 108, 232], dark: [38, 12, 72], metallic: 0.78, rough: 0.24,
  }));
  const lilacTrim = matFromMaps('DM_LilacTrim', makeMetalSet(TEX_DIR, 'dm_lilac_trim', {
    base: [224, 158, 242], edge: [255, 224, 255], dark: [142, 82, 174], metallic: 0.72, rough: 0.26,
  }));
  const navyRobe = matFromMaps('DM_NavyRobe', makeFabricSet(TEX_DIR, 'dm_navy_robe', {
    base: [24, 28, 86], fold: [10, 12, 44], highlight: [58, 68, 152], rough: 0.52,
  }));
  const jadeRod = matFromMaps('DM_JadeRod', makeMetalSet(TEX_DIR, 'dm_jade_rod', {
    base: [38, 168, 128], edge: [132, 244, 206], dark: [14, 78, 58], metallic: 0.68, rough: 0.22,
  }));
  const emeraldCore = matFromMaps('DM_EmeraldCore', makeCrystalSet(TEX_DIR, 'dm_emerald', {
    base: [96, 228, 72], core: [224, 255, 176], rim: [28, 96, 24],
  }), { emissiveFactor: [0.55, 0.95, 0.38] });

  const parts = [];
  const headPivot = [0, 1.46, 0.01];

  // Stern sharp face under pointed visor
  parts.push(...buildAnimeHead({
    prefix: 'DM',
    headGroup: 'DM_HeadGroup',
    neckBase: headPivot,
    headCenter: [0, 1.59, 0.02],
    scale: 0.96,
    expression: 'fierce',
    skinMat: skin,
    eyeMat: eye,
    browMat: darkBrow,
  }));

  // Tall Backward-Curving Conical Wizard Hat + Cheek Guards + Raised Lilac Spiral Rings (leaves fierce eyes & face 100% visible!)
  const hat = buildLoft({
    name: 'DM_WizardHat',
    pts: [
      v3(0, 1.635, 0.015),
      v3(0, 1.78, -0.02),
      v3(0, 1.96, -0.11),
      v3(0, 2.15, -0.25),
      v3(0, 2.30, -0.41),
    ],
    steps: 28, radial: 28, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      const r = 0.102 * Math.pow(Math.max(0.03, 1 - t), 0.78);
      const visor = t < 0.18 && sa > 0.3 ? Math.pow((0.18 - t) / 0.18, 1.4) * Math.pow(sa, 3) * 0.024 : 0;
      return [ca * r, sa * r + visor];
    },
  }).inGroup('DM_HeadGroup', headPivot);
  hat.materialHint = violetArmor;
  parts.push(hat);

  // Cheek-guard helmet straps + lilac spiral bands around hat cone
  const hatTrim = new MeshPart('DM_HatTrim', lilacTrim);
  for (const t of [0.04, 0.26, 0.48, 0.70]) {
    const cy = 1.635 + t * 0.62;
    const cz = 0.015 - Math.pow(t, 1.5) * 0.34;
    const r = 0.105 * Math.pow(1 - t, 0.78) + 0.005;
    hatTrim.merge(buildLoft({
      pts: [v3(0, cy - 0.009, cz), v3(0, cy + 0.009, cz - 0.005)],
      steps: 4, radial: 24, taperCaps: false, refUp: v3(0, 0, 1),
      profile: (_, a) => [Math.cos(a) * r, Math.sin(a) * r],
    }));
  }
  for (const side of [-1, 1]) {
    hatTrim.merge(buildHairBlade({
      pts: [
        v3(side * 0.088, 1.62, 0.03),
        v3(side * 0.086, 1.54, 0.055),
        v3(side * 0.052, 1.48, 0.075),
      ],
      steps: 12, width: 0.018, thickness: 0.010, flutes: 1, rootTaper: 0.7, refUp: v3(1, 0, 0),
    }));
  }
  hatTrim.inGroup('DM_HeadGroup', headPivot);
  parts.push(hatTrim);

  // Outer Pointed Wizard Cowl Hood (framing the conical hat!)
  const cowl = buildSculptSheet({
    name: 'DM_OuterHood',
    segsU: 28, segsV: 18,
    evalPt: (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.42;
      const y = 1.88 - v * 0.44;
      const rad = 0.135 + Math.sin(v * Math.PI) * 0.045;
      return v3(Math.sin(ang) * rad, y, -Math.cos(ang) * rad - 0.02);
    },
    thickFn: () => [0.009, 0.006],
  }).inGroup('DM_HeadGroup', headPivot);
  cowl.materialHint = navyRobe;
  parts.push(cowl);

  // Violet Muscular Segmented Cuirass + Layered Pauldrons + Lilac Armor Ribbing
  parts.push(buildAnatomicalTorso({
    name: 'DM_TorsoArmor',
    pelvisY: 0.88,
    chestY: 1.45,
    shoulderWidth: 0.205,
    waistWidth: 0.125,
    hipWidth: 0.145,
    chestDepth: 0.112,
    neckRadius: 0.045,
    muscular: 0.72,
    leanFwd: 0.025,
    mat: violetArmor,
  }));

  const bodyTrim = new MeshPart('DM_ArmorTrim', lilacTrim);
  // Layered shoulder pauldrons (2 tiers per shoulder with lilac rims)
  for (const side of [-1, 1]) {
    for (let tier = 0; tier < 2; tier++) {
      const py = 1.42 - tier * 0.065;
      const px = side * (0.205 + tier * 0.032);
      const pauldron = buildSculptSheet({
        name: `DM_Pauldron_${side > 0 ? 'L' : 'R'}_${tier}`,
        segsU: 18, segsV: 12,
        evalPt: (u, v) => {
          const ang = (u - 0.5) * Math.PI * 1.15;
          const r = 0.068 + v * 0.028;
          return v3(px + side * Math.cos(ang) * r * 0.75, py - v * 0.085, Math.sin(ang) * r * 1.05);
        },
        thickFn: () => [0.008, 0.006],
      });
      pauldron.materialHint = violetArmor;
      parts.push(pauldron);
    }
    // Spiral thigh coil ornament on violet greaves!
    const spiralPts = [];
    for (let i = 0; i <= 20; i++) {
      const k = i / 20;
      const th = k * Math.PI * 3.5;
      const rad = 0.048 * (1 - k * 0.72);
      spiralPts.push(v3(side * (0.125 + 0.055), 0.72 + Math.sin(th) * rad, 0.045 + Math.cos(th) * rad));
    }
    bodyTrim.merge(buildLoft({
      pts: spiralPts, steps: 28, radial: 8, taperCaps: true, refUp: v3(1, 0, 0),
      profile: (_, a) => [Math.cos(a) * 0.007, Math.sin(a) * 0.007],
    }));
  }

  // Navy Flowing Split Battle Skirt + Lilac Border
  const skirt = buildSculptSheet({
    name: 'DM_BattleRobeSkirt',
    segsU: 44, segsV: 26,
    evalPt: (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.52;
      const flare = Math.pow(v, 1.15) * 0.34;
      const pleat = Math.sin(u * Math.PI * 8) * 0.020 * v;
      const rx = 0.158 + flare + pleat;
      const rz = 0.122 + flare * 0.85 + pleat;
      const y = 0.92 * (1 - v) + 0.18 * v;
      return v3(Math.sin(ang) * rx, y, -Math.cos(ang) * rz - v * 0.06);
    },
    thickFn: () => [0.009, 0.006],
  });
  skirt.materialHint = navyRobe;
  parts.push(skirt);

  // Arms: Left Arm poised in spellweaving gesture, Right Arm gripping Magician's Rod!
  parts.push(...buildBentLimb({
    name: 'DM_Arm_L',
    upperPts: [[0.20, 1.38, 0.0], [0.26, 1.25, 0.06], [0.28, 1.15, 0.15]],
    lowerPts: [[0.28, 1.15, 0.15], [0.22, 1.24, 0.25], [0.15, 1.34, 0.30]],
    rRoot: 0.048, rMid: 0.042, rEnd: 0.035,
    muscular: 0.55,
    upperMat: violetArmor,
  }));
  parts.push(buildHand({
    name: 'DM_Hand_L',
    wrist: [0.15, 1.34, 0.30],
    side: 1, pose: 'claw', scale: 0.94, rot: [-0.7, -0.3, 0.2], mat: skin,
  }));

  const rArmPiv = [-0.20, 1.38, 0.0];
  parts.push(...buildBentLimb({
    name: 'DM_Arm_R',
    upperPts: [[-0.20, 1.38, 0.0], [-0.27, 1.24, 0.05], [-0.29, 1.12, 0.16]],
    lowerPts: [[-0.29, 1.12, 0.16], [-0.24, 1.08, 0.28], [-0.18, 1.06, 0.38]],
    rRoot: 0.048, rMid: 0.042, rEnd: 0.035,
    muscular: 0.55,
    upperMat: violetArmor,
    groupName: 'DM_WeaponArmGroup',
    groupPivot: rArmPiv,
  }));
  parts.push(buildHand({
    name: 'DM_Hand_R',
    wrist: [-0.18, 1.06, 0.38],
    side: -1, pose: 'grip', scale: 0.94, rot: [-1.2, 0.15, 0], mat: skin,
    groupName: 'DM_WeaponArmGroup',
    groupPivot: rArmPiv,
  }));

  // Iconic Jade Magician's Rod with Open Teardrop Loop + Floating Emerald Sphere!
  const rod = new MeshPart('DM_MagicianRod', jadeRod);
  rod.merge(buildLoft({
    pts: [v3(-0.26, 0.42, 0.22), v3(-0.18, 1.06, 0.38), v3(-0.12, 1.56, 0.50)],
    steps: 24, radial: 16, taperCaps: true, refUp: v3(1, 0, 0),
    profile: (t, a) => {
      const ring = (Math.exp(-Math.pow((t - 0.28) / 0.02, 2)) + Math.exp(-Math.pow((t - 0.34) / 0.02, 2)) + Math.exp(-Math.pow((t - 0.88) / 0.025, 2))) * 0.010;
      const r = 0.016 + ring;
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
  }));
  // Open teardrop finial loop at top of staff
  for (const side of [-1, 1]) {
    rod.merge(buildLoft({
      pts: [
        v3(-0.12, 1.55, 0.50),
        v3(-0.12 + side * 0.068, 1.69, 0.53),
        v3(-0.095, 1.88, 0.58),
      ],
      steps: 18, radial: 12, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => [Math.cos(a) * (0.016 - 0.008 * t), Math.sin(a) * (0.012 - 0.005 * t)],
    }));
  }
  rod.inGroup('DM_WeaponArmGroup', rArmPiv);
  parts.push(rod);

  const rodGem = buildSculptSphere({
    name: 'DM_RodEmerald',
    rx: 0.032, ry: 0.032, rz: 0.032,
    cx: -0.112, cy: 1.69, cz: 0.535,
    segsU: 20, segsV: 16,
  }).inGroup('DM_WeaponArmGroup', rArmPiv);
  rodGem.materialHint = emeraldCore;
  parts.push(rodGem);

  // Banded Violet Armored Legs + Pointed Sabatons
  const hipBridge = buildSculptSphere({
    name: 'DM_HipArmor',
    rx: 0.140, ry: 0.082, rz: 0.096,
    cx: 0, cy: 0.88, cz: -0.005,
    segsU: 20, segsV: 14,
  });
  hipBridge.materialHint = violetArmor;
  parts.push(hipBridge);

  for (const side of [-1, 1]) {
    const hipX = side * 0.098;
    const ankleX = side * 0.135;
    const ankleZ = side > 0 ? 0.035 : -0.025;
    parts.push(...buildBentLimb({
      name: `DM_Leg_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[hipX, 0.89, 0.0], [hipX * 1.15, 0.68, ankleZ * 0.4 + 0.02], [ankleX * 0.96, 0.48, ankleZ * 0.7 + 0.02]],
      lowerPts: [[ankleX * 0.96, 0.48, ankleZ * 0.7 + 0.02], [ankleX, 0.30, ankleZ * 0.9], [ankleX, 0.16, ankleZ]],
      rRoot: 0.072, rMid: 0.058, rEnd: 0.048,
      muscular: 0.45,
      upperMat: violetArmor,
    }));
    for (const [ty, tr] of [[0.56, 0.062], [0.42, 0.056], [0.30, 0.052]]) {
      bodyTrim.merge(buildLoft({
        pts: [v3(ankleX * 0.98, ty - 0.009, ankleZ * 0.75 + 0.01), v3(ankleX * 0.98, ty + 0.009, ankleZ * 0.75 + 0.01)],
        steps: 4, radial: 20, taperCaps: false, refUp: v3(0, 0, 1),
        profile: (_, a) => [Math.cos(a) * tr, Math.sin(a) * tr],
      }));
    }
    parts.push(...buildHeroicBoot({
      name: `DM_Boot_${side > 0 ? 'L' : 'R'}`,
      anklePos: [ankleX, 0.18, ankleZ],
      toeDirYaw: side * -0.12,
      scale: 0.92,
      armored: true,
      mat: violetArmor,
    }));
  }
  parts.push(bodyTrim);

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/46986414-base.glb'), parts);
}

// ------------------------------------------------------------
// 2. 38033121 — Dark Magician Girl (黑魔导女孩)
// ------------------------------------------------------------
function buildDarkMagicianGirl() {
  const skin = matFromMaps('DMG_Skin', makeSkinSet(TEX_DIR, 'dmg_skin', {
    base: [248, 214, 190], shadow: [208, 158, 134], warm: [252, 186, 172], rough: 0.44,
  }));
  const eye = matFromMaps('DMG_Eye', makeEyeSet(TEX_DIR, 'dmg_eye', {
    irisOuter: [16, 118, 56], irisInner: [98, 236, 134], pupil: [10, 28, 16],
  }));
  const goldHair = matFromMaps('DMG_BlondeHair', makeHairSet(TEX_DIR, 'dmg_hair', {
    root: [188, 136, 28], mid: [238, 196, 56], tip: [255, 232, 118], rough: 0.34,
  }));
  const blueDress = matFromMaps('DMG_RoyalBlue', makeFabricSet(TEX_DIR, 'dmg_blue', {
    base: [32, 126, 218], fold: [16, 68, 142], highlight: [96, 186, 252], leather: true, rough: 0.36,
  }));
  const pinkTrim = matFromMaps('DMG_PinkTrim', makeFabricSet(TEX_DIR, 'dmg_pink', {
    base: [236, 78, 148], fold: [168, 34, 92], highlight: [255, 148, 198], leather: true, rough: 0.38,
  }));
  const goldWand = matFromMaps('DMG_GoldWand', makeMetalSet(TEX_DIR, 'dmg_gold', {
    base: [242, 196, 58], edge: [255, 242, 160], dark: [152, 108, 24], metallic: 0.88, rough: 0.20,
  }));
  const rubyBrooch = matFromMaps('DMG_Ruby', makeCrystalSet(TEX_DIR, 'dmg_ruby', {
    base: [232, 34, 68], core: [255, 168, 186], rim: [98, 10, 26],
  }), { emissiveFactor: [0.45, 0.12, 0.18] });

  const parts = [];
  const headPivot = [0, 1.38, 0.01];

  parts.push(...buildAnimeHead({
    prefix: 'DMG',
    headGroup: 'DMG_HeadGroup',
    neckBase: headPivot,
    headCenter: [0, 1.50, 0.02],
    scale: 0.94,
    female: true,
    expression: 'smile',
    skinMat: skin,
    eyeMat: eye,
    browMat: goldHair,
    lipTintMat: pinkTrim,
  }));

  // Long Flowing Golden-Blonde Locks (cheek-framing bangs + cascading back hair!)
  const hair = new MeshPart('DMG_BlondeHair', goldHair);
  hair.merge(buildSculptSphere({
    rx: 0.084, ry: 0.098, rz: 0.094,
    cx: 0, cy: 1.525, cz: 0.0,
    segsU: 30, segsV: 22,
    deform: (x, y, z) => {
      if (z > 0.015 && y < 0.02) z -= smoothstep(0.02, -0.04, y) * 0.042;
      return [x, y, z];
    },
  }));
  const blondeLocks = [
    // Swept golden forehead bangs framing emerald eyes!
    { pts: [v3(-0.01, 1.585, 0.045), v3(-0.025, 1.535, 0.100), v3(-0.008, 1.488, 0.104)], w: 0.032, th: 0.010, ref: v3(0, 0, 1) },
    { pts: [v3(0.028, 1.580, 0.042), v3(0.048, 1.532, 0.094), v3(0.056, 1.482, 0.092)], w: 0.026, th: 0.009, ref: v3(0, 0, 1) },
    // Long cheek-framing front-chest golden locks
    { pts: [v3(0.068, 1.55, 0.03), v3(0.092, 1.44, 0.05), v3(0.102, 1.30, 0.06), v3(0.088, 1.16, 0.07)], w: 0.040, th: 0.016, ref: v3(0, 0, 1) },
    { pts: [v3(-0.068, 1.55, 0.03), v3(-0.092, 1.44, 0.05), v3(-0.102, 1.30, 0.06), v3(-0.088, 1.16, 0.07)], w: 0.040, th: 0.016, ref: v3(0, 0, 1) },
    // Wide flowing back hair fan
    { pts: [v3(0, 1.52, -0.06), v3(0, 1.34, -0.13), v3(0, 1.14, -0.21)], w: 0.095, th: 0.026, ref: v3(1, 0, 0) },
    { pts: [v3(0.06, 1.51, -0.05), v3(0.12, 1.35, -0.12), v3(0.18, 1.16, -0.19)], w: 0.078, th: 0.022, ref: v3(0, 0, 1) },
    { pts: [v3(-0.06, 1.51, -0.05), v3(-0.12, 1.35, -0.12), v3(-0.18, 1.16, -0.19)], w: 0.078, th: 0.022, ref: v3(0, 0, 1) },
  ];
  for (const l of blondeLocks) {
    hair.merge(buildHairBlade({
      pts: l.pts, steps: 20, width: l.w, thickness: l.th, flutes: 2, ridgeSharp: 0.65, rootTaper: 0.30, refUp: l.ref,
    }));
  }
  hair.inGroup('DMG_HeadGroup', headPivot);
  parts.push(hair);

  // Iconic Dual-Horned Royal-Blue Wizard Hat + Pink Spiral Coils & Side Medallions!
  const hatBlue = new MeshPart('DMG_WizardHat', blueDress);
  // Main tall backward-curving horn cone
  hatBlue.merge(buildLoft({
    pts: [
      v3(0, 1.54, 0.015),
      v3(0.01, 1.68, -0.02),
      v3(0.04, 1.85, -0.12),
      v3(0.09, 2.02, -0.28),
    ],
    steps: 26, radial: 26, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const r = 0.114 * Math.pow(Math.max(0.04, 1 - t), 0.76);
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
  }));
  // Secondary shorter front-upper horn peak + wide winged front visor!
  hatBlue.merge(buildLoft({
    pts: [v3(-0.03, 1.60, 0.04), v3(-0.08, 1.71, 0.08), v3(-0.12, 1.79, 0.09)],
    steps: 14, radial: 18, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const r = 0.058 * Math.pow(Math.max(0.05, 1 - t), 0.85);
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
  }));
  hatBlue.merge(buildSculptSheet({
    segsU: 28, segsV: 10,
    evalPt: (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.18;
      const rad = 0.112 + (1 - v) * 0.038;
      const dip = Math.cos(ang * 2) * 0.018 * (1 - v);
      return v3(Math.sin(ang) * rad, 1.595 - v * 0.065 + dip, Math.cos(ang) * rad + 0.02);
    },
    thickFn: () => [0.007, 0.005],
  }));
  hatBlue.inGroup('DMG_HeadGroup', headPivot);
  parts.push(hatBlue);

  const hatPink = new MeshPart('DMG_HatPinkTrim', pinkTrim);
  for (const side of [-1, 1]) {
    hatPink.merge(buildSculptSphere({
      rx: 0.016, ry: 0.038, rz: 0.038,
      cx: side * 0.106, cy: 1.555, cz: 0.035,
      segsU: 16, segsV: 14,
    }));
  }
  for (const t of [0.22, 0.46, 0.70]) {
    const cy = 1.54 + t * 0.45;
    const cz = 0.015 - Math.pow(t, 1.4) * 0.25;
    const cx = t * 0.07;
    const r = 0.116 * Math.pow(1 - t, 0.76);
    hatPink.merge(buildLoft({
      pts: [v3(cx, cy - 0.009, cz), v3(cx, cy + 0.009, cz)],
      steps: 4, radial: 22, taperCaps: false, refUp: v3(0, 0, 1),
      profile: (_, a) => [Math.cos(a) * r, Math.sin(a) * r],
    }));
  }
  hatPink.inGroup('DMG_HeadGroup', headPivot);
  parts.push(hatPink);

  // Single Continuous Graceful Female Torso + Off-Shoulder Wrapped Blue Bodice & Pink Collar Fold!
  parts.push(buildAnatomicalTorso({
    name: 'DMG_TorsoSkin',
    pelvisY: 0.84,
    chestY: 1.37,
    shoulderWidth: 0.156,
    waistWidth: 0.095,
    hipWidth: 0.134,
    chestDepth: 0.094,
    neckRadius: 0.035,
    female: true,
    mat: skin,
  }));
  const corset = buildSculptSheet({
    name: 'DMG_BlueCorset',
    segsU: 40, segsV: 22,
    evalPt: (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.98;
      const topY = 1.245 + Math.cos(ang * 2) * 0.018;
      const y = topY * (1 - v) + 0.88 * v;
      const bust = Math.exp(-Math.pow((v - 0.22) / 0.22, 2)) * Math.max(0, Math.cos(ang)) * 0.028;
      const waist = Math.exp(-Math.pow((v - 0.72) / 0.26, 2)) * 0.024;
      const rx = 0.132 - waist + v * 0.012;
      const rz = 0.098 - waist * 0.7 + bust;
      return v3(Math.sin(ang) * rx, y, Math.cos(ang) * rz + 0.006);
    },
    thickFn: () => [0.007, 0.004],
  });
  corset.materialHint = blueDress;
  parts.push(corset);

  // Off-shoulder blue + pink neckline trim band wrapping shoulders & chest!
  const offShoulderBand = buildSculptSheet({
    name: 'DMG_OffShoulderTrim',
    segsU: 36, segsV: 8,
    evalPt: (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.75;
      const rx = 0.168 + Math.abs(Math.sin(ang)) * 0.038;
      const rz = 0.112;
      const dip = Math.cos(ang) * -0.028;
      return v3(Math.sin(ang) * rx, 1.275 - v * 0.048 + dip, Math.cos(ang) * rz + 0.01);
    },
    thickFn: () => [0.006, 0.005],
  });
  offShoulderBand.materialHint = pinkTrim;
  parts.push(offShoulderBand);

  // Yellow Choker with Ruby Gem + Pink Pentagram Chest Brooch
  const choker = buildLoft({
    name: 'DMG_GoldCollar',
    pts: [v3(0, 1.375, 0.01), v3(0, 1.402, 0.01)],
    steps: 5, radial: 22, taperCaps: false, refUp: v3(0, 0, 1),
    profile: (_, a) => [Math.cos(a) * 0.044, Math.sin(a) * 0.046],
  });
  choker.materialHint = goldWand;
  parts.push(choker);

  const collarRuby = buildSculptSphere({
    name: 'DMG_CollarRuby',
    rx: 0.014, ry: 0.018, rz: 0.010,
    cx: 0, cy: 1.375, cz: 0.056,
    segsU: 14, segsV: 12,
  });
  collarRuby.materialHint = rubyBrooch;
  parts.push(collarRuby);

  const chestBrooch = buildSculptSphere({
    name: 'DMG_PentagramBrooch',
    rx: 0.028, ry: 0.028, rz: 0.012,
    cx: 0, cy: 1.21, cz: 0.115,
    segsU: 18, segsV: 14,
  });
  chestBrooch.materialHint = pinkTrim;
  parts.push(chestBrooch);

  // Flared Pleated Blue & Pink Mini-Skirt + Back Capelet
  const miniSkirt = buildSculptSheet({
    name: 'DMG_PleatedSkirt',
    segsU: 44, segsV: 18,
    evalPt: (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.98;
      const flare = Math.pow(v, 1.05) * 0.16;
      const pleat = Math.sin(u * Math.PI * 14) * 0.014 * v;
      const rx = 0.132 + flare + pleat;
      const rz = 0.105 + flare * 0.92 + pleat;
      const y = 0.91 * (1 - v) + 0.66 * v;
      return v3(Math.sin(ang) * rx, y, Math.cos(ang) * rz);
    },
    thickFn: () => [0.007, 0.005],
  });
  miniSkirt.materialHint = blueDress;
  parts.push(miniSkirt);

  const pinkCapelet = buildSculptSheet({
    name: 'DMG_PinkCapelet',
    segsU: 28, segsV: 18,
    evalPt: (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.15;
      const rad = 0.145 + v * 0.22;
      return v3(Math.sin(ang) * rad, 1.26 - v * 0.36, -Math.cos(ang) * rad * 0.72 - v * 0.08);
    },
    thickFn: () => [0.006, 0.005],
  });
  pinkCapelet.materialHint = pinkTrim;
  parts.push(pinkCapelet);

  // Arms + Flared Blue Sleeve Gauntlets + Golden Spiral Wand!
  parts.push(...buildBentLimb({
    name: 'DMG_Arm_L',
    upperPts: [[0.158, 1.31, 0.0], [0.215, 1.19, 0.03], [0.235, 1.07, 0.08]],
    lowerPts: [[0.235, 1.07, 0.08], [0.215, 1.02, 0.18], [0.185, 0.99, 0.25]],
    rRoot: 0.038, rMid: 0.033, rEnd: 0.028,
    muscular: 0.2,
    upperMat: skin,
    lowerMat: blueDress,
  }));
  parts.push(buildHand({
    name: 'DMG_Hand_L',
    wrist: [0.185, 0.99, 0.25],
    side: 1, pose: 'open', scale: 0.82, rot: [-1.1, -0.25, 0.2], mat: skin,
  }));

  const rPiv = [-0.158, 1.31, 0.0];
  parts.push(...buildBentLimb({
    name: 'DMG_Arm_R',
    upperPts: [[-0.158, 1.31, 0.0], [-0.218, 1.21, 0.05], [-0.242, 1.11, 0.14]],
    lowerPts: [[-0.242, 1.11, 0.14], [-0.215, 1.16, 0.24], [-0.175, 1.22, 0.32]],
    rRoot: 0.038, rMid: 0.033, rEnd: 0.028,
    muscular: 0.2,
    upperMat: skin,
    lowerMat: blueDress,
    groupName: 'DMG_WeaponArmGroup',
    groupPivot: rPiv,
  }));
  parts.push(buildHand({
    name: 'DMG_Hand_R',
    wrist: [-0.175, 1.22, 0.32],
    side: -1, pose: 'grip', scale: 0.82, rot: [-0.9, 0.2, 0], mat: skin,
    groupName: 'DMG_WeaponArmGroup',
    groupPivot: rPiv,
  }));

  // Cute Golden Swirl Wand (official art spiral coil head!)
  const wand = new MeshPart('DMG_MagicWand', goldWand);
  const wandCoilPts = [
    v3(-0.22, 0.72, 0.20),
    v3(-0.175, 1.22, 0.32),
    v3(-0.145, 1.48, 0.39),
  ];
  for (let i = 1; i <= 22; i++) {
    const k = i / 22;
    const th = k * Math.PI * 3.4;
    const rad = 0.068 * (1 - k * 0.78);
    wandCoilPts.push(v3(-0.140 + Math.cos(th) * rad, 1.545 + Math.sin(th) * rad, 0.405));
  }
  wand.merge(buildLoft({
    pts: wandCoilPts, steps: 48, radial: 14, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const r = t < 0.45 ? 0.013 : 0.020 * (1 - (t - 0.45) * 0.45);
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
  }));
  wand.inGroup('DMG_WeaponArmGroup', rPiv);
  parts.push(wand);

  // Slender Legs + Blue & Pink Knee-High Wizard Boots
  for (const side of [-1, 1]) {
    const hipX = side * 0.078;
    const ankleX = side * 0.102;
    const ankleZ = side > 0 ? 0.025 : -0.018;
    parts.push(...buildBentLimb({
      name: `DMG_Leg_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[hipX, 0.84, 0.0], [hipX * 1.12, 0.64, ankleZ * 0.4 + 0.01], [ankleX * 0.96, 0.46, ankleZ * 0.7 + 0.015]],
      lowerPts: [[ankleX * 0.96, 0.46, ankleZ * 0.7 + 0.015], [ankleX, 0.30, ankleZ * 0.9], [ankleX, 0.16, ankleZ]],
      rRoot: 0.058, rMid: 0.046, rEnd: 0.039,
      muscular: 0.25,
      upperMat: skin,
      lowerMat: blueDress,
    }));
    parts.push(...buildHeroicBoot({
      name: `DMG_Boot_${side > 0 ? 'L' : 'R'}`,
      anklePos: [ankleX, 0.18, ankleZ],
      toeDirYaw: side * -0.08,
      scale: 0.84,
      cuffFlare: 0.020,
      mat: pinkTrim,
    }));
  }

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/38033121-base.glb'), parts);
}

// ------------------------------------------------------------
// 3. 70781052 — Summoned Skull (恶魔的召唤)
// ------------------------------------------------------------
function buildSummonedSkull() {
  const muscle = matFromMaps('SS_Muscle', makeSkinSet(TEX_DIR, 'ss_muscle', {
    base: [148, 28, 108], shadow: [68, 10, 52], warm: [196, 52, 146], rough: 0.42, normalStrength: 0.48,
  }));
  const bone = matFromMaps('SS_Bone', makeBoneSet(TEX_DIR, 'ss_bone', {
    base: [222, 224, 218], shadow: [132, 138, 136], rough: 0.38, normalStrength: 0.45,
  }));
  const eyeGlow = matFromMaps('SS_GreenEye', makeCrystalSet(TEX_DIR, 'ss_eye', {
    base: [42, 245, 92], core: [210, 255, 220], rim: [12, 96, 36],
  }), { emissiveFactor: [0.45, 1.0, 0.55] });
  const wingBlue = matFromMaps('SS_WingMembrane', makeFabricSet(TEX_DIR, 'ss_wing', {
    base: [32, 52, 138], fold: [14, 22, 74], highlight: [72, 104, 198], leather: true, rough: 0.46,
  }));

  const parts = [];
  const headPiv = [0, 1.66, 0.04];

  // Striated muscular neck
  const neck = buildLoft({
    name: 'SS_MuscleNeck',
    pts: [v3(0, 1.56, 0.02), v3(0, 1.72, 0.05)],
    steps: 12, radial: 24, taperCaps: false, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const stria = Math.cos(a * 12) * 0.004;
      return [Math.cos(a) * (0.095 - 0.022 * t + stria), Math.sin(a) * (0.088 - 0.020 * t + stria)];
    },
  });
  neck.materialHint = muscle;
  parts.push(neck);

  // Horned Demon Skull Cranium + Fierce Brow + Snarling Teeth + Curved Ribbed Ram Horns!
  const skull = new MeshPart('SS_SkullHead', bone);
  skull.merge(buildSculptSphere({
    rx: 0.118, ry: 0.132, rz: 0.115,
    cx: 0, cy: 1.80, cz: 0.06,
    segsU: 42, segsV: 34,
    deform: (x, y, z) => {
      const yn = y / 0.132;
      // Wide horned cranium crest above, narrow sunken cheeks & squared toothy jaw below!
      if (yn < 0.05) {
        const k = (0.05 - yn) / 1.05;
        x *= (1 - 0.46 * Math.pow(k, 0.9));
        z *= (1 - 0.18 * k);
      } else {
        x *= (1 + 0.28 * yn);
      }
      // Deep angry V-brow + jagged M-shaped bone skull crest on crown!
      const brow = Math.exp(-Math.pow((yn - 0.08) / 0.09, 2)) * Math.exp(-Math.pow((Math.abs(x) - 0.038) / 0.04, 2));
      const crest = yn > 0.35 ? Math.cos(x * 46) * 0.022 * smoothstep(0.35, 0.85, yn) : 0;
      y += crest;
      if (z > 0) z += brow * 0.030 - Math.exp(-Math.pow((yn + 0.06) / 0.09, 2)) * 0.020;
      return [x, y, z];
    },
  }));
  // Individual clenched upper & lower teeth!
  for (let i = -3; i <= 3; i++) {
    for (const row of [-1, 1]) {
      skull.merge(buildSculptSphere({
        rx: 0.0065, ry: 0.011, rz: 0.006,
        cx: i * 0.011, cy: 1.715 + row * 0.011, cz: 0.152 - Math.abs(i) * 0.004,
        segsU: 8, segsV: 8,
      }));
    }
  }
  // Sweeping Ribbed Demon Horns (curving outward then sharply forward/downward like official art!)
  for (const side of [-1, 1]) {
    skull.merge(buildLoft({
      pts: [
        v3(side * 0.09, 1.86, 0.05),
        v3(side * 0.24, 1.94, 0.04),
        v3(side * 0.38, 1.88, 0.10),
        v3(side * 0.43, 1.72, 0.18),
      ],
      steps: 26, radial: 18, taperCaps: true, refUp: v3(0, 1, 0),
      profile: (t, a) => {
        const rib = 1 + Math.sin(t * Math.PI * 22) * 0.08;
        const r = 0.052 * Math.pow(Math.max(0.03, 1 - t), 0.78) * rib;
        return [Math.cos(a) * r, Math.sin(a) * r * 0.88];
      },
    }));
  }
  skull.inGroup('SS_HeadGroup', headPiv);
  parts.push(skull);

  const eyes = new MeshPart('SS_GlowingEyes', eyeGlow);
  for (const side of [-1, 1]) {
    eyes.merge(buildSculptSphere({
      rx: 0.018, ry: 0.010, rz: 0.012,
      cx: side * 0.034, cy: 1.785, cz: 0.152,
      segsU: 14, segsV: 10,
    }));
  }
  eyes.inGroup('SS_HeadGroup', headPiv);
  parts.push(eyes);

  // Striated Magenta Muscular Torso Core + External Ribcage + Segmented Sternum & Pelvic Bone!
  parts.push(buildAnatomicalTorso({
    name: 'SS_StriatedTorso',
    pelvisY: 0.92,
    chestY: 1.62,
    shoulderWidth: 0.28,
    waistWidth: 0.155,
    hipWidth: 0.185,
    chestDepth: 0.145,
    neckRadius: 0.088,
    muscular: 1.0,
    leanFwd: 0.04,
    mat: muscle,
  }));

  const exoBone = new MeshPart('SS_ExoskeletonRibs', bone);
  // 4 pairs of prominent external curved ribs wrapping OUTSIDE chest + central segmented sternum spine!
  for (let r = 0; r < 4; r++) {
    const ry = 1.54 - r * 0.105;
    const rw = 0.27 - r * 0.020;
    const rd = 0.188 - r * 0.012;
    for (const side of [-1, 1]) {
      exoBone.merge(buildLoft({
        pts: [
          v3(side * 0.025, ry - 0.01, rd + 0.015),
          v3(side * rw * 0.78, ry + 0.01, rd * 0.82),
          v3(side * rw, ry + 0.02, -0.02),
          v3(side * 0.04, ry + 0.01, -rd * 0.85),
        ],
        steps: 20, radial: 12, taperCaps: true, refUp: v3(0, 1, 0),
        profile: (t, a) => [Math.cos(a) * (0.026 - 0.006 * t), Math.sin(a) * (0.020 - 0.004 * t)],
      }));
    }
    exoBone.merge(buildSculptSphere({
      rx: 0.040, ry: 0.034, rz: 0.030,
      cx: 0, cy: ry - 0.01, cz: rd + 0.020,
      segsU: 14, segsV: 10,
    }));
  }
  // Pelvic bone girdle with hip horns
  exoBone.merge(buildLoft({
    pts: [v3(-0.20, 0.98, 0.02), v3(0, 0.90, 0.14), v3(0.20, 0.98, 0.02)],
    steps: 18, radial: 12, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (_, a) => [Math.cos(a) * 0.034, Math.sin(a) * 0.026],
  }));
  // Massive Domed Bone Shoulder Pauldrons (exact match to official card art!)
  for (const side of [-1, 1]) {
    exoBone.merge(buildSculptSphere({
      rx: 0.155, ry: 0.165, rz: 0.150,
      cx: side * 0.32, cy: 1.56, cz: 0.02,
      segsU: 28, segsV: 22,
      deform: (x, y, z) => {
        if (y < -0.02) {
          const flare = (-0.02 - y) * 0.35;
          x *= (1 + flare);
          z *= (1 + flare);
        }
        return [x, y, z];
      },
    }));
  }
  parts.push(exoBone);

  // Crossed/Clenched Muscular & Bone-Plated Arms + Skeletal Claws!
  for (const side of [-1, 1]) {
    const isR = side < 0;
    const piv = [side * 0.30, 1.50, 0.02];
    const grp = isR ? 'SS_WeaponArmGroup' : null;
    parts.push(...buildBentLimb({
      name: `SS_MuscleArm_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[side * 0.30, 1.50, 0.02], [side * 0.36, 1.28, 0.06], [side * 0.32, 1.08, 0.14]],
      lowerPts: [[side * 0.32, 1.08, 0.14], [side * 0.22, 1.18, 0.26], [side * 0.08, 1.30, 0.30]],
      rRoot: 0.075, rMid: 0.068, rEnd: 0.056,
      muscular: 0.95,
      upperMat: muscle,
      groupName: grp,
      groupPivot: piv,
    }));
    // Bone forearm vambrace armor
    const armBone = buildLoft({
      name: `SS_ForearmBone_${side > 0 ? 'L' : 'R'}`,
      pts: [v3(side * 0.34, 1.06, 0.14), v3(side * 0.23, 1.17, 0.27), v3(side * 0.10, 1.28, 0.31)],
      steps: 14, radial: 16, taperCaps: true, refUp: v3(0, 1, 0),
      profile: (t, a) => {
        const ridge = a > 0 ? 1.22 : 0.75;
        return [Math.cos(a) * (0.072 - 0.015 * t) * ridge, Math.sin(a) * (0.065 - 0.012 * t) * ridge];
      },
    });
    armBone.materialHint = bone;
    if (grp) armBone.inGroup(grp, piv);
    parts.push(armBone);

    parts.push(buildHand({
      name: `SS_BoneClaw_${side > 0 ? 'L' : 'R'}`,
      wrist: [side * 0.08, 1.30, 0.30],
      side, pose: 'claw', scale: 1.28, rot: [-0.9, side * -0.4, 0], mat: bone,
      groupName: grp,
      groupPivot: piv,
    }));
  }

  // Huge Blue-Membrane Skeletal Demon Bat Wings (with top horn-hooks!)
  const wingL = buildRibbedWing({
    prefix: 'SS',
    root: [0.15, 1.62, -0.10],
    span: 1.05, chord: 0.92, sweepBack: 0.28, rise: 0.52,
    boneMat: bone, membraneMat: wingBlue,
    groupName: 'SS_WingLGroup',
  });
  parts.push(...wingL);
  for (const wl of wingL) {
    const wr = wl.cloneMirrorX(wl.name.replace('_L', '_R'));
    wr.inGroup('SS_WingRGroup', [-0.15, 1.62, -0.10]);
    parts.push(wr);
  }

  // Powerful Striated Muscular Legs + Bone Shin Guards & Taloned Feet!
  for (const side of [-1, 1]) {
    const hipX = side * 0.14;
    const ankleX = side * 0.20;
    const ankleZ = side > 0 ? 0.04 : -0.03;
    parts.push(...buildBentLimb({
      name: `SS_Leg_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[hipX, 0.92, 0.0], [hipX * 1.25, 0.68, 0.05], [ankleX * 0.95, 0.46, 0.03]],
      lowerPts: [[ankleX * 0.95, 0.46, 0.03], [ankleX, 0.28, 0.01], [ankleX, 0.14, ankleZ]],
      rRoot: 0.092, rMid: 0.075, rEnd: 0.058,
      muscular: 0.9,
      upperMat: muscle,
      lowerMat: bone,
    }));
    parts.push(...buildHeroicBoot({
      name: `SS_TalonFoot_${side > 0 ? 'L' : 'R'}`,
      anklePos: [ankleX, 0.16, ankleZ],
      toeDirYaw: side * -0.14,
      scale: 1.12,
      armored: true,
      mat: bone,
    }));
  }

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/70781052-base.glb'), parts);
}

// ------------------------------------------------------------
// 4. 40640057 — Kuriboh (栗子球) — Layered Fluffy Chestnut Fur & Reptilian Green Claws!
// ------------------------------------------------------------
function buildKuriboh() {
  const furCore = matFromMaps('Kuri_FurCore', makeHairSet(TEX_DIR, 'kuri_fur_core', {
    root: [56, 30, 14], mid: [132, 82, 36], tip: [196, 142, 62], rough: 0.58,
  }));
  const furTuft = matFromMaps('Kuri_FurTuft', makeHairSet(TEX_DIR, 'kuri_fur_tuft_v2', {
    root: [118, 72, 30], mid: [148, 92, 40], tip: [72, 38, 16], rough: 0.56,
  }));
  const greenSkin = matFromMaps('Kuri_GreenSkin', makeScaleSet(TEX_DIR, 'kuri_green', {
    base: [42, 162, 68], dark: [16, 78, 32], highlight: [108, 224, 122], rough: 0.44, normalStrength: 0.38,
  }));
  const clawIvory = matFromMaps('Kuri_Claw', makeBoneSet(TEX_DIR, 'kuri_claw', {
    base: [246, 192, 108], shadow: [182, 106, 38], rough: 0.34,
  }));
  const goldRim = matFromMaps('Kuri_EyeGold', makeMetalSet(TEX_DIR, 'kuri_eye_gold', {
    base: [252, 204, 48], edge: [255, 246, 148], dark: [186, 112, 18], metallic: 0.72, rough: 0.24,
  }));
  const purpleIris = matFromMaps('Kuri_PurpleEye', makeCrystalSet(TEX_DIR, 'kuri_purple_eye', {
    base: [78, 36, 168], core: [148, 92, 240], rim: [24, 10, 68],
  }), { emissiveFactor: [0.22, 0.12, 0.45] });

  const parts = [];
  const cx = 0, cy = 0.56, cz = 0;

  // 1. Fluffy Sculpted Chestnut Core Body (warm golden crown shading to rich dark chocolate below!)
  const body = buildSculptSphere({
    name: 'Kuriboh_BodyCore',
    rx: 0.36, ry: 0.37, rz: 0.34,
    cx, cy, cz,
    segsU: 48, segsV: 38,
    deform: (x, y, z, u, v, phi, theta) => {
      // Subtle organic fur ripple so it NEVER looks like a plastic ball!
      const furWave = Math.sin(theta * 14) * Math.sin(phi * 11) * 0.012;
      return [x * (1 + furWave), y * (1 + furWave * 0.8), z * (1 + furWave)];
    },
  });
  body.materialHint = furCore;
  parts.push(body);

  // 2. Dense Overlapping 3D Chestnut Fur Spikes (roots buried deep inside core so silhouette is 100% seamless fluffy Kuriboh!)
  const tufts = new MeshPart('Kuriboh_FurTufts', furTuft);
  // Swept-outward crown & upper-head jagged spikes (NOT a vertical pineapple!)
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const sx = Math.sin(ang), sz = Math.cos(ang);
    tufts.merge(buildHairBlade({
      pts: [
        v3(sx * 0.14, cy + 0.22, sz * 0.13),
        v3(sx * 0.30, cy + 0.35, sz * 0.28),
        v3(sx * 0.44, cy + 0.42 - (i % 2) * 0.05, sz * 0.41),
      ],
      steps: 12, width: 0.115, thickness: 0.042, flutes: 2, ridgeSharp: 0.72, rootTaper: 0.35,
      refUp: v3(sz, 0, -sx),
    }));
  }
  // 3 Overlapping Lateral/Back Fur Rings (leaving front eyes & paws clean!)
  for (let ring = 0; ring < 3; ring++) {
    const count = 22;
    const yBase = cy + (0.20 - ring * 0.14);
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 - Math.PI;
      if (Math.abs(ang) < 0.68) continue;
      const sx = Math.sin(ang), sz = Math.cos(ang);
      tufts.merge(buildHairBlade({
        pts: [
          v3(sx * 0.24, yBase + 0.04, sz * 0.23),
          v3(sx * 0.38, yBase - 0.04, sz * 0.36),
          v3(sx * 0.48, yBase - 0.15 - (i % 2) * 0.04, sz * 0.45),
        ],
        steps: 12, width: 0.110, thickness: 0.040, flutes: 2, ridgeSharp: 0.70, rootTaper: 0.35,
        refUp: v3(sz, 0, -sx),
      }));
    }
  }
  // Shaggy Jagged Bottom Fur Fringe all 360 degrees around lower body!
  for (let i = 0; i < 20; i++) {
    const ang = (i / 20) * Math.PI * 2;
    const sx = Math.sin(ang), sz = Math.cos(ang);
    tufts.merge(buildHairBlade({
      pts: [
        v3(sx * 0.22, cy - 0.16, sz * 0.21),
        v3(sx * 0.32, cy - 0.28, sz * 0.30),
        v3(sx * 0.30, cy - 0.41 - (i % 2) * 0.04, sz * 0.29),
      ],
      steps: 10, width: 0.095, thickness: 0.036, flutes: 2, ridgeSharp: 0.72, rootTaper: 0.40,
      refUp: v3(sz, 0, -sx),
    }));
  }
  parts.push(tufts);

  // 3. Signature Closed-Bezel Golden-Rimmed Purple Eyes + Flat Golden Pie-Wedge Highlights!
  const eyeRings = new MeshPart('Kuriboh_EyeRims', goldRim);
  const eyeBalls = new MeshPart('Kuriboh_EyeIrises', purpleIris);
  for (const side of [-1, 1]) {
    const ex = side * 0.105, ey = cy + 0.04, ez = 0.325;
    const ringPts = [];
    for (let i = 0; i <= 28; i++) {
      const a = (i / 26) * Math.PI * 2;
      ringPts.push(v3(ex + Math.cos(a) * 0.072, ey + Math.sin(a) * 0.076, ez));
    }
    eyeRings.merge(buildLoft({
      pts: ringPts, steps: 32, radial: 10, taperCaps: false, refUp: v3(0, 0, 1),
      profile: (_, a) => [Math.cos(a) * 0.012, Math.sin(a) * 0.012],
    }));
    eyeBalls.merge(buildSculptSphere({
      rx: 0.064, ry: 0.068, rz: 0.024,
      cx: ex, cy: ey, cz: ez - 0.004,
      segsU: 22, segsV: 18,
    }));
    // Flat golden pie-wedge highlight on left edge of iris!
    eyeRings.merge(buildHairBlade({
      pts: [v3(ex - 0.060, ey, ez + 0.018), v3(ex - 0.026, ey, ez + 0.022), v3(ex - 0.004, ey, ez + 0.021)],
      steps: 6, width: 0.040, thickness: 0.006, flutes: 1, rootTaper: 0.95, refUp: v3(0, 1, 0),
    }));
  }
  parts.push(eyeRings, eyeBalls);

  // 4. Wrinkled Emerald-Green 3-Clawed Forepaws & Grounded 3-Clawed Hind Feet!
  const paws = new MeshPart('Kuriboh_GreenPaws', greenSkin);
  const claws = new MeshPart('Kuriboh_IvoryClaws', clawIvory);

  // Reaching 3-fingered forepaws (exact match to official art!)
  for (const side of [-1, 1]) {
    const px = side * 0.27, py = cy - 0.10, pz = 0.25;
    paws.merge(buildLoft({
      pts: [v3(side * 0.20, cy - 0.06, 0.16), v3(px, py, pz)],
      steps: 10, radial: 16, taperCaps: true, refUp: v3(0, 1, 0),
      profile: (t, a) => {
        const wrinkle = 1 + Math.sin(t * Math.PI * 6) * 0.08;
        return [Math.cos(a) * 0.062 * wrinkle, Math.sin(a) * 0.052 * wrinkle];
      },
    }));
    for (let f = -1; f <= 1; f++) {
      const fx = px + f * 0.042 + side * 0.012;
      const fz = pz + 0.048 - Math.abs(f) * 0.012;
      paws.merge(buildLoft({
        pts: [v3(px + f * 0.028, py - 0.01, pz + 0.01), v3(fx, py - 0.055, fz)],
        steps: 8, radial: 12, taperCaps: true, refUp: v3(0, 0, 1),
        profile: (_, a) => [Math.cos(a) * 0.024, Math.sin(a) * 0.022],
      }));
      claws.merge(buildLoft({
        pts: [v3(fx, py - 0.048, fz), v3(fx + f * 0.008, py - 0.125, fz + 0.025)],
        steps: 10, radial: 12, taperCaps: true, refUp: v3(0, 0, 1),
        profile: (t, a) => {
          const r = 0.021 * Math.pow(Math.max(0.03, 1 - t), 0.85);
          return [Math.cos(a) * r, Math.sin(a) * r];
        },
      }));
    }
  }

  // Grounded 3-toed green reptilian feet with sharp ivory claws!
  for (const side of [-1, 1]) {
    const fx0 = side * 0.15, fy0 = 0.075, fz0 = 0.03;
    paws.merge(buildLoft({
      pts: [v3(side * 0.13, 0.24, 0.0), v3(fx0, fy0, fz0)],
      steps: 10, radial: 16, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => [Math.cos(a) * (0.058 + 0.012 * t), Math.sin(a) * (0.055 + 0.018 * t)],
    }));
    for (let tIdx = -1; tIdx <= 1; tIdx++) {
      const yaw = side * -0.22 + tIdx * 0.34;
      const dx = Math.sin(yaw), dz = Math.cos(yaw);
      paws.merge(buildLoft({
        pts: [v3(fx0, 0.048, fz0), v3(fx0 + dx * 0.095, 0.036, fz0 + dz * 0.095)],
        steps: 8, radial: 12, taperCaps: true, refUp: v3(0, 1, 0),
        profile: (_, a) => [Math.cos(a) * 0.026, Math.sin(a) * 0.022],
      }));
      claws.merge(buildLoft({
        pts: [
          v3(fx0 + dx * 0.085, 0.036, fz0 + dz * 0.085),
          v3(fx0 + dx * 0.168, 0.014, fz0 + dz * 0.168),
        ],
        steps: 10, radial: 12, taperCaps: true, refUp: v3(0, 1, 0),
        profile: (t, a) => {
          const r = 0.022 * Math.pow(Math.max(0.03, 1 - t), 0.85);
          return [Math.cos(a) * r, Math.sin(a) * r * 0.85];
        },
      }));
    }
  }
  parts.push(paws, claws);

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/40640057-base.glb'), parts);
}

console.log('1/4 Building Dark Magician (46986414)...');
console.log(buildDarkMagician().bytes, 'bytes');
console.log('2/4 Building Dark Magician Girl (38033121)...');
console.log(buildDarkMagicianGirl().bytes, 'bytes');
console.log('3/4 Building Summoned Skull (70781052)...');
console.log(buildSummonedSkull().bytes, 'bytes');
console.log('4/4 Building Kuriboh (40640057)...');
console.log(buildKuriboh().bytes, 'bytes');
