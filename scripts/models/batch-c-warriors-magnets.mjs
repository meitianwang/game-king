// ============================================================
// Batch C Official-Art Generator (5 Iconic Warriors & Magnet Mecha)
//  1. 91152256 Celtic Guardian (精灵剑士)
//  2. 78193831 Buster Blader (破坏之剑士)
//  3. 5405694  Black Luster Soldier (混沌战士)
//  4. 99785935 Alpha The Magnet Warrior (磁石战士α)
//  5. 39256679 Beta The Magnet Warrior (磁石战士β)
// ============================================================
import path from 'node:path';
import {
  MeshPart, v3, smoothstep,
  buildLoft, buildSculptSphere, buildHairBlade, buildSculptSheet, buildCurvedPlate, writeGLB,
} from './mesh-kit.mjs';
import {
  makeSkinSet, makeEyeSet, makeHairSet, makeMetalSet, makeFabricSet,
  makeBoneSet, makeCrystalSet, matFromMaps,
} from './pbr-lib.mjs';
import {
  groundParts, rotXYZ, buildAnimeHead, buildAnatomicalTorso,
  buildBentLimb, buildHand, buildHeroicBoot, buildFlowingCape,
} from './char-lib.mjs';

const ROOT = '/Users/meitianwang/workspace/gameking';
const TEX_DIR = path.join(ROOT, 'assets/models/tex/batch-c');

// ------------------------------------------------------------
// 1. 91152256 — Celtic Guardian (精灵剑士)
// ------------------------------------------------------------
function buildCelticGuardian() {
  const skin = matFromMaps('CG_Skin', makeSkinSet(TEX_DIR, 'cg_skin', {
    base: [236, 198, 162], shadow: [186, 138, 102], warm: [242, 174, 144], rough: 0.46,
  }));
  const eye = matFromMaps('CG_Eye', makeEyeSet(TEX_DIR, 'cg_eye', {
    irisOuter: [148, 86, 14], irisInner: [242, 178, 42], pupil: [18, 12, 8],
  }));
  const limeHair = matFromMaps('CG_LimeHair', makeHairSet(TEX_DIR, 'cg_hair', {
    root: [126, 148, 42], mid: [186, 208, 72], tip: [224, 238, 112], rough: 0.38,
  }));
  const greenArmor = matFromMaps('CG_EmeraldArmor', makeMetalSet(TEX_DIR, 'cg_green_armor', {
    base: [24, 142, 92], edge: [92, 218, 158], dark: [10, 68, 42], metallic: 0.72, rough: 0.28,
  }));
  const silverRim = matFromMaps('CG_Silver', makeMetalSet(TEX_DIR, 'cg_silver', {
    base: [212, 222, 218], edge: [250, 255, 252], dark: [104, 116, 114], metallic: 0.88, rough: 0.22,
  }));
  const brownSuit = matFromMaps('CG_BrownSuit', makeFabricSet(TEX_DIR, 'cg_brown_suit', {
    base: [118, 62, 40], fold: [58, 28, 16], highlight: [164, 96, 66], leather: true, rough: 0.46,
  }));
  const blueCape = matFromMaps('CG_BlueCape', makeFabricSet(TEX_DIR, 'cg_blue_cape', {
    base: [26, 48, 118], fold: [12, 22, 64], highlight: [58, 92, 178], rough: 0.56,
  }));
  const rubyGem = matFromMaps('CG_Ruby', makeCrystalSet(TEX_DIR, 'cg_ruby', {
    base: [224, 28, 52], core: [255, 156, 172], rim: [96, 10, 22],
  }), { emissiveFactor: [0.45, 0.10, 0.14] });

  const parts = [];
  const headPiv = [0, 1.44, 0.01];

  // Elf head with long pointed ears!
  parts.push(...buildAnimeHead({
    prefix: 'CG',
    headGroup: 'CG_HeadGroup',
    neckBase: headPiv,
    headCenter: [0, 1.57, 0.02],
    scale: 0.96,
    elfEars: true,
    expression: 'stern',
    skinMat: skin,
    eyeMat: eye,
    browMat: limeHair,
  }));

  // Blue triangular cheek warpaint markings under eyes!
  const warpaint = new MeshPart('CG_CheekMarks', blueCape);
  for (const side of [-1, 1]) {
    warpaint.merge(buildHairBlade({
      pts: [
        v3(side * 0.032, 1.555, 0.098),
        v3(side * 0.030, 1.535, 0.101),
        v3(side * 0.028, 1.512, 0.096),
      ],
      steps: 6, width: 0.015, thickness: 0.004, flutes: 1, rootTaper: 0.95, refUp: v3(0, 0, 1),
    }));
  }
  warpaint.inGroup('CG_HeadGroup', headPiv);
  parts.push(warpaint);

  // Straight V-fringe lime-blonde bangs + shoulder-length side hair locks!
  const hair = new MeshPart('CG_Hair', limeHair);
  for (let i = -3; i <= 3; i++) {
    const dip = (3 - Math.abs(i)) * 0.006;
    hair.merge(buildHairBlade({
      pts: [
        v3(i * 0.014, 1.635, 0.045),
        v3(i * 0.016, 1.608, 0.102),
        v3(i * 0.015, 1.582 - dip, 0.108),
      ],
      steps: 10, width: 0.020, thickness: 0.008, flutes: 1, rootTaper: 0.35, refUp: v3(0, 0, 1),
    }));
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const zOff = -0.01 - k * 0.028;
      hair.merge(buildHairBlade({
        pts: [
          v3(side * 0.072, 1.60, zOff),
          v3(side * 0.095, 1.51, zOff - 0.01),
          v3(side * 0.110, 1.41, zOff - 0.02),
        ],
        steps: 12, width: 0.034, thickness: 0.012, flutes: 2, rootTaper: 0.45, refUp: v3(1, 0, 0),
      }));
    }
  }
  hair.inGroup('CG_HeadGroup', headPiv);
  parts.push(hair);

  // Conical Green Elf Helmet + Silver Headband + Ruby Forehead Gem + Crescent Bull Horns!
  const helmGreen = buildLoft({
    name: 'CG_HelmetCone',
    pts: [v3(0, 1.625, 0.005), v3(0, 1.74, 0.0), v3(0, 1.88, -0.02)],
    steps: 18, radial: 24, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const r = 0.098 * Math.pow(Math.max(0.03, 1 - t), 0.82);
      return [Math.cos(a) * r, Math.sin(a) * r * 1.05];
    },
  }).inGroup('CG_HeadGroup', headPiv);
  helmGreen.materialHint = greenArmor;
  parts.push(helmGreen);

  const helmSilver = new MeshPart('CG_HelmetHorns', silverRim);
  helmSilver.merge(buildLoft({
    pts: [v3(0, 1.618, 0.008), v3(0, 1.648, 0.008)],
    steps: 5, radial: 24, taperCaps: false, refUp: v3(0, 0, 1),
    profile: (_, a) => {
      const browCrest = Math.sin(a) > 0.5 ? Math.pow(Math.sin(a), 3) * 0.022 : 0;
      return [Math.cos(a) * 0.102, Math.sin(a) * 0.106 + browCrest];
    },
  }));
  // Side crescent horns curving outward & downward at tips like official art!
  for (const side of [-1, 1]) {
    helmSilver.merge(buildLoft({
      pts: [
        v3(side * 0.065, 1.72, 0.01),
        v3(side * 0.155, 1.77, 0.02),
        v3(side * 0.215, 1.72, 0.03),
        v3(side * 0.205, 1.65, 0.04),
      ],
      steps: 18, radial: 14, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => {
        const r = 0.036 * Math.sin(Math.max(0.08, 1 - t * 0.85) * Math.PI * 0.65);
        return [Math.cos(a) * r, Math.sin(a) * r * 0.55];
      },
    }));
  }
  helmSilver.inGroup('CG_HeadGroup', headPiv);
  parts.push(helmSilver);

  const helmGem = buildSculptSphere({
    name: 'CG_HelmRuby',
    rx: 0.013, ry: 0.020, rz: 0.012,
    cx: 0, cy: 1.655, cz: 0.130,
    segsU: 14, segsV: 12,
  }).inGroup('CG_HeadGroup', headPiv);
  helmGem.materialHint = rubyGem;
  parts.push(helmGem);

  // Muscular Brown Bodysuit + Emerald/Silver Riveted Cuirass + 4 Silver Medallion Pendants + Wide Pauldrons!
  parts.push(buildAnatomicalTorso({
    name: 'CG_MuscularBodysuit',
    pelvisY: 0.86,
    chestY: 1.43,
    shoulderWidth: 0.205,
    waistWidth: 0.126,
    hipWidth: 0.145,
    chestDepth: 0.110,
    neckRadius: 0.044,
    muscular: 0.82,
    leanFwd: 0.02,
    mat: brownSuit,
  }));

  const cuirass = buildSculptSheet({
    name: 'CG_EmeraldCuirass',
    segsU: 34, segsV: 16,
    evalPt: (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.55;
      const y = 1.42 * (1 - v) + 1.03 * v;
      const rx = 0.205 - v * 0.042;
      const rz = 0.142 - v * 0.022;
      return v3(Math.sin(ang) * rx, y, Math.cos(ang) * rz + 0.014);
    },
    thickFn: () => [0.011, 0.006],
  });
  cuirass.materialHint = greenArmor;
  parts.push(cuirass);

  // High Standing Armor Collar + Wide Winged Shoulder Pauldrons + Silver Pendant Coins!
  const armorSilver = new MeshPart('CG_SilverTrimAndCoins', silverRim);
  armorSilver.merge(buildSculptSheet({
    segsU: 24, segsV: 10,
    evalPt: (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.35;
      const rad = 0.076 + (1 - v) * 0.016;
      return v3(Math.sin(ang) * rad, 1.51 - v * 0.10, -Math.cos(ang) * rad + 0.008);
    },
    thickFn: () => [0.009, 0.006],
  }));
  // Collar & chest silver coins (1 at throat, 3 along chest leather bib!)
  for (const [cx, cy, cz] of [[0, 1.35, 0.160], [-0.045, 1.07, 0.150], [0, 1.05, 0.156], [0.045, 1.07, 0.150]]) {
    armorSilver.merge(buildSculptSphere({
      rx: 0.020, ry: 0.026, rz: 0.008,
      cx, cy, cz, segsU: 14, segsV: 12,
    }));
  }
  for (const side of [-1, 1]) {
    const pGreen = buildSculptSheet({
      name: `CG_Pauldron_${side > 0 ? 'L' : 'R'}`,
      segsU: 22, segsV: 14,
      evalPt: (u, v) => {
        const ang = (u - 0.5) * Math.PI * 1.10;
        const w = v * 0.22;
        const arch = Math.sin(v * Math.PI) * 0.055;
        return v3(side * (0.12 + w), 1.42 + arch - v * 0.05, Math.sin(ang) * (0.115 + v * 0.025));
      },
      thickFn: () => [0.012, 0.008],
    });
    pGreen.materialHint = greenArmor;
    parts.push(pGreen);
    // Thick Silver Riveted Rim around Pauldron!
    armorSilver.merge(buildLoft({
      pts: [
        v3(side * 0.12, 1.43, -0.115),
        v3(side * 0.24, 1.46, -0.125),
        v3(side * 0.34, 1.37, 0.0),
        v3(side * 0.24, 1.46, 0.125),
        v3(side * 0.12, 1.43, 0.115),
      ],
      steps: 22, radial: 10, taperCaps: true, refUp: v3(0, 1, 0),
      profile: (_, a) => [Math.cos(a) * 0.018, Math.sin(a) * 0.014],
    }));
  }
  // Studded silver waist belt
  armorSilver.merge(buildLoft({
    pts: [v3(0, 0.90, 0.0), v3(0, 0.94, 0.0)],
    steps: 5, radial: 26, taperCaps: false, refUp: v3(1, 0, 0),
    profile: (_, a) => [Math.cos(a) * 0.142, Math.sin(a) * 0.102],
  }));
  parts.push(armorSilver);

  // Flowing Royal-Blue Cape
  parts.push(buildFlowingCape({
    name: 'CG_RoyalCape',
    neckY: 1.40, bottomY: 0.26, topHalfW: 0.20, botHalfW: 0.46, topZ: -0.05, botZ: -0.26, pleats: 6, mat: blueCape,
  }));

  // Muscular Arms: Left hand reaching forward in battle ward, Right hand gripping Elf Broadsword!
  parts.push(...buildBentLimb({
    name: 'CG_Arm_L',
    upperPts: [[0.20, 1.36, 0.0], [0.25, 1.24, 0.06], [0.26, 1.15, 0.16]],
    lowerPts: [[0.26, 1.15, 0.16], [0.24, 1.13, 0.28], [0.21, 1.12, 0.39]],
    rRoot: 0.052, rMid: 0.044, rEnd: 0.036,
    muscular: 0.85,
    upperMat: brownSuit,
  }));
  parts.push(buildHand({
    name: 'CG_Hand_L',
    wrist: [0.21, 1.12, 0.39],
    side: 1, pose: 'claw', scale: 0.98, rot: [-1.45, -0.2, 0.2], mat: skin,
  }));

  const rPiv = [-0.20, 1.36, 0.0];
  parts.push(...buildBentLimb({
    name: 'CG_Arm_R',
    upperPts: [[-0.20, 1.36, 0.0], [-0.27, 1.22, 0.04], [-0.29, 1.08, 0.12]],
    lowerPts: [[-0.29, 1.08, 0.12], [-0.26, 1.04, 0.24], [-0.22, 1.02, 0.34]],
    rRoot: 0.052, rMid: 0.044, rEnd: 0.038,
    muscular: 0.85,
    upperMat: brownSuit,
    lowerMat: silverRim,
    groupName: 'CG_WeaponArmGroup',
    groupPivot: rPiv,
  }));
  parts.push(buildHand({
    name: 'CG_Hand_R',
    wrist: [-0.22, 1.02, 0.34],
    side: -1, pose: 'grip', scale: 0.96, rot: [-1.1, 0.15, 0], mat: skin,
    groupName: 'CG_WeaponArmGroup',
    groupPivot: rPiv,
  }));

  // Double-Edged Silver Elf Broadsword with Winged Crossguard!
  const sword = new MeshPart('CG_ElfBroadsword', silverRim);
  sword.merge(buildLoft({
    pts: [v3(-0.22, 0.86, 0.31), v3(-0.22, 1.12, 0.36)],
    steps: 8, radial: 12, taperCaps: true, refUp: v3(1, 0, 0),
    profile: (_, a) => [Math.cos(a) * 0.015, Math.sin(a) * 0.015],
  }));
  sword.merge(buildLoft({
    pts: [v3(-0.34, 1.13, 0.36), v3(-0.22, 1.11, 0.36), v3(-0.10, 1.13, 0.36)],
    steps: 10, radial: 10, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (_, a) => [Math.cos(a) * 0.016, Math.sin(a) * 0.012],
  }));
  sword.merge(buildHairBlade({
    pts: [v3(-0.22, 1.12, 0.36), v3(-0.22, 1.56, 0.44), v3(-0.22, 1.98, 0.52)],
    steps: 20, width: 0.068, thickness: 0.016, flutes: 1, ridgeSharp: 0.88, rootTaper: 0.92, refUp: v3(0, 0, 1),
  }));
  sword.inGroup('CG_WeaponArmGroup', rPiv);
  parts.push(sword);

  // Legs + Emerald/Silver Armored Boots
  for (const side of [-1, 1]) {
    const hipX = side * 0.098;
    const ankleX = side * 0.138;
    const ankleZ = side > 0 ? 0.035 : -0.025;
    parts.push(...buildBentLimb({
      name: `CG_Leg_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[hipX, 0.87, 0.0], [hipX * 1.15, 0.67, ankleZ * 0.4 + 0.015], [ankleX * 0.96, 0.47, ankleZ * 0.7 + 0.02]],
      lowerPts: [[ankleX * 0.96, 0.47, ankleZ * 0.7 + 0.02], [ankleX, 0.29, ankleZ * 0.9], [ankleX, 0.16, ankleZ]],
      rRoot: 0.072, rMid: 0.058, rEnd: 0.048,
      muscular: 0.65,
      upperMat: blueCape,
      lowerMat: greenArmor,
    }));
    parts.push(...buildHeroicBoot({
      name: `CG_Boot_${side > 0 ? 'L' : 'R'}`,
      anklePos: [ankleX, 0.18, ankleZ],
      toeDirYaw: side * -0.12,
      scale: 0.94,
      armored: true,
      mat: silverRim,
    }));
  }

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/91152256-base.glb'), parts);
}

// ------------------------------------------------------------
// 2. 78193831 — Buster Blader (破坏之剑士)
// ------------------------------------------------------------
function buildBusterBlader() {
  const indigoPlate = matFromMaps('BB_IndigoPlate', makeMetalSet(TEX_DIR, 'bb_indigo', {
    base: [58, 52, 126], edge: [138, 132, 224], dark: [22, 18, 58], metallic: 0.84, rough: 0.24,
  }));
  const blackHelm = matFromMaps('BB_BlackHelm', makeMetalSet(TEX_DIR, 'bb_black', {
    base: [22, 22, 34], edge: [78, 78, 108], dark: [8, 8, 14], metallic: 0.82, rough: 0.26,
  }));
  const goldTrim = matFromMaps('BB_GoldTrim', makeMetalSet(TEX_DIR, 'bb_gold', {
    base: [238, 184, 52], edge: [255, 238, 148], dark: [142, 96, 20], metallic: 0.90, rough: 0.20,
  }));
  const silverSteel = matFromMaps('BB_SilverSteel', makeMetalSet(TEX_DIR, 'bb_steel', {
    base: [216, 224, 236], edge: [255, 255, 255], dark: [98, 108, 126], metallic: 0.92, rough: 0.18,
  }));
  const fangBone = matFromMaps('BB_FangBone', makeBoneSet(TEX_DIR, 'bb_fang', {
    base: [232, 232, 224], shadow: [148, 152, 150], rough: 0.34,
  }));
  const cyanOrb = matFromMaps('BB_CyanOrb', makeCrystalSet(TEX_DIR, 'bb_cyan', {
    base: [56, 178, 248], core: [212, 248, 255], rim: [18, 68, 136],
  }), { emissiveFactor: [0.45, 0.82, 1.0] });
  const redEye = matFromMaps('BB_RedGem', makeCrystalSet(TEX_DIR, 'bb_red', {
    base: [238, 36, 48], core: [255, 168, 168], rim: [98, 10, 18],
  }), { emissiveFactor: [0.85, 0.18, 0.20] });

  const parts = [];
  const headPiv = [0, 1.54, 0.02];

  // Ribbed Silver Armored Neck + Masked Black Knight Visor + Sweeping Lightning Crest Antennae + Tall Pointed Hood!
  const neck = buildLoft({
    name: 'BB_RibbedNeck',
    pts: [v3(0, 1.48, 0.01), v3(0, 1.62, 0.02)],
    steps: 14, radial: 22, taperCaps: false, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const rib = 1 + Math.sin(t * Math.PI * 10) * 0.08;
      return [Math.cos(a) * 0.052 * rib, Math.sin(a) * 0.054 * rib];
    },
  });
  neck.materialHint = silverSteel;
  parts.push(neck);

  const helm = new MeshPart('BB_MaskedHelm', blackHelm);
  helm.merge(buildSculptSphere({
    rx: 0.082, ry: 0.104, rz: 0.092,
    cx: 0, cy: 1.68, cz: 0.03,
    segsU: 32, segsV: 26,
    deform: (x, y, z) => {
      if (y < 0) x *= (1 + y * 3.2);
      if (z > 0) z += Math.exp(-Math.pow(x / 0.02, 2)) * 0.018; // sharp faceplate ridge!
      return [x, y, z];
    },
  }));
  // Sweeping jagged V-horn antennae on forehead!
  for (const side of [-1, 1]) {
    helm.merge(buildHairBlade({
      pts: [
        v3(side * 0.018, 1.73, 0.09),
        v3(side * 0.14, 1.79, 0.08),
        v3(side * 0.29, 1.88, 0.03),
      ],
      steps: 14, width: 0.026, thickness: 0.010, flutes: 1, ridgeSharp: 0.85, rootTaper: 0.55, refUp: v3(0, 1, 0),
    }));
  }
  helm.inGroup('BB_HeadGroup', headPiv);
  parts.push(helm);

  const helmEyes = new MeshPart('BB_HelmEyes', redEye);
  for (const side of [-1, 1]) {
    helmEyes.merge(buildSculptSphere({
      rx: 0.016, ry: 0.008, rz: 0.010,
      cx: side * 0.028, cy: 1.685, cz: 0.118,
      segsU: 12, segsV: 10,
    }));
  }
  // Collar red gems
  for (const side of [-1, 1]) {
    helmEyes.merge(buildSculptSphere({
      rx: 0.020, ry: 0.024, rz: 0.016,
      cx: side * 0.115, cy: 1.54, cz: 0.115,
      segsU: 14, segsV: 12,
    }));
  }
  helmEyes.inGroup('BB_HeadGroup', headPiv);
  parts.push(helmEyes);

  // Tall Gothic Pointed Armored Cowl framing head (with gold rim!)
  const cowl = buildSculptSheet({
    name: 'BB_ArmoredCowl',
    segsU: 28, segsV: 18,
    evalPt: (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.48;
      const y = 2.02 - v * 0.52;
      const rad = 0.04 + Math.sin(v * Math.PI * 0.85) * 0.125;
      return v3(Math.sin(ang) * rad, y, -Math.cos(ang) * rad - 0.01);
    },
    thickFn: () => [0.011, 0.008],
  }).inGroup('BB_HeadGroup', headPiv);
  cowl.materialHint = indigoPlate;
  parts.push(cowl);

  // Heavy Indigo & Gold Segmented Dragon-Slayer Breastplate + Spiked Layered Pauldrons!
  parts.push(buildAnatomicalTorso({
    name: 'BB_Breastplate',
    pelvisY: 0.90,
    chestY: 1.52,
    shoulderWidth: 0.235,
    waistWidth: 0.145,
    hipWidth: 0.175,
    chestDepth: 0.132,
    neckRadius: 0.056,
    muscular: 0.85,
    leanFwd: 0.03,
    mat: indigoPlate,
  }));

  const goldArmor = new MeshPart('BB_GoldFiligree', goldTrim);
  // Gold V-collar breastplate trim + waist codpiece trim
  goldArmor.merge(buildLoft({
    pts: [v3(-0.16, 1.53, 0.08), v3(0, 1.24, 0.155), v3(0.16, 1.53, 0.08)],
    steps: 18, radial: 10, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (_, a) => [Math.cos(a) * 0.014, Math.sin(a) * 0.012],
  }));
  goldArmor.merge(buildLoft({
    pts: [v3(-0.14, 0.96, 0.10), v3(0, 0.82, 0.135), v3(0.14, 0.96, 0.10)],
    steps: 14, radial: 10, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (_, a) => [Math.cos(a) * 0.014, Math.sin(a) * 0.012],
  }));
  parts.push(goldArmor);

  for (const side of [-1, 1]) {
    const pPlate = buildSculptSheet({
      name: `BB_SpikedPauldron_${side > 0 ? 'L' : 'R'}`,
      segsU: 22, segsV: 14,
      evalPt: (u, v) => {
        const ang = (u - 0.5) * Math.PI * 1.15;
        const r = 0.095 + v * 0.065;
        return v3(side * (0.20 + v * 0.14), 1.52 - v * 0.14 + Math.sin(v * Math.PI) * 0.04, Math.sin(ang) * r);
      },
      thickFn: () => [0.012, 0.008],
    });
    pPlate.materialHint = indigoPlate;
    // Curved shoulder horn spike!
    pPlate.merge(buildLoft({
      pts: [v3(side * 0.26, 1.52, 0.0), v3(side * 0.34, 1.61, -0.02), v3(side * 0.40, 1.65, -0.05)],
      steps: 10, radial: 12, taperCaps: true, refUp: v3(0, 1, 0),
      profile: (t, a) => {
        const r = 0.028 * (1 - t * 0.92);
        return [Math.cos(a) * r, Math.sin(a) * r * 0.7];
      },
    }));
    parts.push(pPlate);
  }

  // Ribbed Silver Biceps + Spiked Indigo Vambraces Gripping the Colossal Greatsword!
  const wPiv = [-0.22, 1.44, 0.0];
  parts.push(...buildBentLimb({
    name: 'BB_Arm_L',
    upperPts: [[0.22, 1.44, 0.0], [0.24, 1.28, 0.10], [0.18, 1.14, 0.22]],
    lowerPts: [[0.18, 1.14, 0.22], [0.09, 1.08, 0.32], [0.01, 1.05, 0.39]],
    rRoot: 0.064, rMid: 0.058, rEnd: 0.050,
    muscular: 0.75,
    upperMat: silverSteel,
    lowerMat: indigoPlate,
  }));
  parts.push(buildHand({
    name: 'BB_Gauntlet_L',
    wrist: [0.01, 1.05, 0.39],
    side: 1, pose: 'grip', scale: 1.08, rot: [-1.1, -0.35, 0], mat: indigoPlate,
  }));

  parts.push(...buildBentLimb({
    name: 'BB_Arm_R',
    upperPts: [[-0.22, 1.44, 0.0], [-0.25, 1.28, 0.08], [-0.20, 1.12, 0.20]],
    lowerPts: [[-0.20, 1.12, 0.20], [-0.11, 1.02, 0.30], [-0.03, 0.96, 0.38]],
    rRoot: 0.064, rMid: 0.058, rEnd: 0.050,
    muscular: 0.75,
    upperMat: silverSteel,
    lowerMat: indigoPlate,
    groupName: 'BB_WeaponArmGroup',
    groupPivot: wPiv,
  }));
  parts.push(buildHand({
    name: 'BB_Gauntlet_R',
    wrist: [-0.03, 0.96, 0.38],
    side: -1, pose: 'grip', scale: 1.08, rot: [-1.1, 0.25, 0], mat: indigoPlate,
    groupName: 'BB_WeaponArmGroup',
    groupPivot: wPiv,
  }));

  // Colossal Dragon-Buster Curved Cleaver Greatsword (broad silver blade + gold spine + 3 cyan orbs + 5 dragon fangs!)
  const blade = buildSculptSheet({
    name: 'BB_BusterBlade',
    segsU: 14, segsV: 30,
    evalPt: (u, v) => {
      // v=0 at hilt (y=1.18), v=1 at towering curved apex (y=2.42)
      const spineX = -0.02 - Math.pow(v, 1.35) * 0.22;
      const spineY = 1.18 + v * 1.24;
      const spineZ = 0.42 + v * 0.14;
      const chordW = (0.16 + Math.sin(v * Math.PI * 0.82) * 0.15) * (1 - Math.pow(v, 5) * 0.85);
      return v3(spineX - u * chordW * 0.85, spineY + u * 0.04, spineZ + u * chordW * 0.45);
    },
    thickFn: (u) => {
      // Thick spine at u=0, razor cutting edge at u=1!
      const th = Math.max(0.002, (1 - u) * 0.022);
      return [th, th];
    },
  }).inGroup('BB_WeaponArmGroup', wPiv);
  blade.materialHint = silverSteel;
  parts.push(blade);

  const hiltGold = new MeshPart('BB_SwordGoldHilt', goldTrim);
  // Two-handed grip + gold spine backing
  hiltGold.merge(buildLoft({
    pts: [v3(-0.04, 0.80, 0.34), v3(-0.01, 1.18, 0.42), v3(-0.10, 1.72, 0.48)],
    steps: 20, radial: 12, taperCaps: true, refUp: v3(1, 0, 0),
    profile: (t, a) => {
      const r = t < 0.42 ? 0.022 : 0.032 * (1 - (t - 0.42));
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
  }));
  hiltGold.inGroup('BB_WeaponArmGroup', wPiv);
  parts.push(hiltGold);

  const swordFangs = new MeshPart('BB_SwordDragonFangs', fangBone);
  for (const [fx, fy, fz, tx, ty, tz] of [
    [-0.03, 1.22, 0.42, 0.06, 1.36, 0.40],
    [-0.05, 1.28, 0.43, 0.04, 1.44, 0.41],
    [-0.07, 1.34, 0.44, 0.01, 1.51, 0.42],
    [-0.04, 1.14, 0.41, -0.16, 1.00, 0.46],
    [-0.06, 1.10, 0.40, -0.19, 0.95, 0.45],
  ]) {
    swordFangs.merge(buildLoft({
      pts: [v3(fx, fy, fz), v3((fx + tx) * 0.5, (fy + ty) * 0.5 + 0.01, (fz + tz) * 0.5), v3(tx, ty, tz)],
      steps: 10, radial: 10, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => {
        const r = 0.018 * (1 - t * 0.92);
        return [Math.cos(a) * r, Math.sin(a) * r];
      },
    }));
  }
  swordFangs.inGroup('BB_WeaponArmGroup', wPiv);
  parts.push(swordFangs);

  const swordOrbs = new MeshPart('BB_SwordCyanOrbs', cyanOrb);
  for (const [ox, oy, oz, r] of [[-0.03, 1.18, 0.43, 0.034], [-0.07, 1.44, 0.46, 0.026], [-0.14, 1.74, 0.50, 0.028]]) {
    swordOrbs.merge(buildSculptSphere({
      rx: r, ry: r * 1.15, rz: r, cx: ox, cy: oy, cz: oz, segsU: 16, segsV: 14,
    }));
  }
  swordOrbs.inGroup('BB_WeaponArmGroup', wPiv);
  parts.push(swordOrbs);

  // Wide Heroic Stance Armored Cuisses & Greaves!
  for (const side of [-1, 1]) {
    const hipX = side * 0.125;
    const ankleX = side * 0.215;
    const ankleZ = side > 0 ? 0.05 : -0.04;
    parts.push(...buildBentLimb({
      name: `BB_Leg_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[hipX, 0.92, 0.0], [hipX * 1.35, 0.69, ankleZ * 0.4 + 0.03], [ankleX * 0.96, 0.48, ankleZ * 0.7 + 0.03]],
      lowerPts: [[ankleX * 0.96, 0.48, ankleZ * 0.7 + 0.03], [ankleX, 0.29, ankleZ * 0.9], [ankleX, 0.16, ankleZ]],
      rRoot: 0.088, rMid: 0.074, rEnd: 0.060,
      muscular: 0.85,
      upperMat: silverSteel,
      lowerMat: indigoPlate,
    }));
    parts.push(...buildHeroicBoot({
      name: `BB_Sabaton_${side > 0 ? 'L' : 'R'}`,
      anklePos: [ankleX, 0.18, ankleZ],
      toeDirYaw: side * -0.18,
      scale: 1.06,
      armored: true,
      cuffFlare: 0.022,
      mat: indigoPlate,
    }));
  }

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/78193831-base.glb'), parts);
}

// ------------------------------------------------------------
// 3. 5405694 — Black Luster Soldier (混沌战士)
// ------------------------------------------------------------
function buildBlackLusterSoldier() {
  const cobaltArmor = matFromMaps('BLS_CobaltArmor', makeMetalSet(TEX_DIR, 'bls_cobalt', {
    base: [20, 28, 108], edge: [88, 112, 232], dark: [6, 8, 42], metallic: 0.88, rough: 0.20,
  }));
  const paleGold = matFromMaps('BLS_ChampagneGold', makeMetalSet(TEX_DIR, 'bls_pale_gold', {
    base: [226, 224, 132], edge: [255, 255, 212], dark: [132, 128, 52], metallic: 0.90, rough: 0.20,
  }));
  const bronzeHilt = matFromMaps('BLS_Bronze', makeMetalSet(TEX_DIR, 'bls_bronze', {
    base: [198, 138, 58], edge: [248, 204, 128], dark: [108, 66, 22], metallic: 0.86, rough: 0.24,
  }));
  const bladeSilver = matFromMaps('BLS_BladeSilver', makeMetalSet(TEX_DIR, 'bls_blade', {
    base: [228, 236, 248], edge: [255, 255, 255], dark: [118, 132, 156], metallic: 0.94, rough: 0.16,
  }));
  const crimsonPlume = matFromMaps('BLS_CrimsonPlume', makeHairSet(TEX_DIR, 'bls_plume', {
    root: [96, 22, 14], mid: [176, 52, 26], tip: [224, 96, 48], rough: 0.36,
  }));
  const rubyGem = matFromMaps('BLS_Ruby', makeCrystalSet(TEX_DIR, 'bls_ruby', {
    base: [238, 32, 42], core: [255, 168, 168], rim: [98, 8, 14],
  }), { emissiveFactor: [0.85, 0.16, 0.16] });

  const parts = [];
  const headPiv = [0, 1.48, 0.01];

  // Armored Cobalt Neck Gorget + Sleek Eagle-Visor Knight Helmet + Twin Swept-Back Crest Horns!
  const helm = new MeshPart('BLS_Helmet', cobaltArmor);
  helm.merge(buildLoft({
    pts: [v3(0, 1.43, 0.01), v3(0, 1.58, 0.02)],
    steps: 10, radial: 20, taperCaps: false, refUp: v3(0, 0, 1),
    profile: (t, a) => [Math.cos(a) * (0.058 - t * 0.006), Math.sin(a) * (0.062 - t * 0.006)],
  }));
  helm.merge(buildSculptSphere({
    rx: 0.084, ry: 0.108, rz: 0.112,
    cx: 0, cy: 1.62, cz: 0.025,
    segsU: 34, segsV: 26,
    deform: (x, y, z) => {
      // Aerodynamic hawk-beak visor projecting forward!
      if (z > 0 && y < 0.04) {
        z += (1 - Math.abs(x) / 0.084) * 0.045;
        x *= 0.76;
      }
      return [x, y, z];
    },
  }));
  // Twin serrated swept-back crest horns (signature BLS silhouette!)
  for (const [oy, oz, ty, tz] of [[1.68, 0.02, 1.98, -0.22], [1.62, -0.04, 1.90, -0.32]]) {
    helm.merge(buildHairBlade({
      pts: [v3(0, oy, oz), v3(0, (oy + ty) * 0.5 + 0.03, (oz + tz) * 0.5), v3(0, ty, tz)],
      steps: 16, width: 0.052, thickness: 0.018, flutes: 1, ridgeSharp: 0.86, rootTaper: 0.65, refUp: v3(1, 0, 0),
    }));
  }
  helm.inGroup('BLS_HeadGroup', headPiv);
  parts.push(helm);

  const visorGold = new MeshPart('BLS_VisorMask', paleGold);
  visorGold.merge(buildSculptSphere({
    rx: 0.062, ry: 0.058, rz: 0.068,
    cx: 0, cy: 1.59, cz: 0.072,
    segsU: 20, segsV: 16,
    deform: (x, y, z) => [x * 0.8, y, z],
  }));
  visorGold.inGroup('BLS_HeadGroup', headPiv);
  parts.push(visorGold);

  const eyes = new MeshPart('BLS_GlowingEyes', rubyGem);
  for (const side of [-1, 1]) {
    eyes.merge(buildSculptSphere({
      rx: 0.014, ry: 0.008, rz: 0.010,
      cx: side * 0.026, cy: 1.615, cz: 0.125,
      segsU: 12, segsV: 10,
    }));
  }
  eyes.inGroup('BLS_HeadGroup', headPiv);
  parts.push(eyes);

  // Flowing Crimson-Auburn Plume sweeping dramatically down behind shoulders!
  const plume = new MeshPart('BLS_HairPlume', crimsonPlume);
  for (const [ox, w] of [[0, 0.068], [0.025, 0.048], [-0.025, 0.048]]) {
    plume.merge(buildHairBlade({
      pts: [
        v3(ox, 1.66, -0.06),
        v3(ox * 1.8, 1.72, -0.22),
        v3(ox * 2.4, 1.54, -0.36),
        v3(ox * 2.8, 1.28, -0.42),
      ],
      steps: 22, width: w, thickness: 0.024, flutes: 3, ridgeSharp: 0.72, rootTaper: 0.40, refUp: v3(1, 0, 0),
    }));
  }
  plume.inGroup('BLS_HeadGroup', headPiv);
  parts.push(plume);

  // Sleek Athletic Cobalt Armor Torso + Champagne-Gold Filigree Eagle Breastplate & Winged Pauldrons!
  parts.push(buildAnatomicalTorso({
    name: 'BLS_CobaltTorso',
    pelvisY: 0.88,
    chestY: 1.48,
    shoulderWidth: 0.198,
    waistWidth: 0.112,
    hipWidth: 0.138,
    chestDepth: 0.108,
    neckRadius: 0.044,
    muscular: 0.78,
    leanFwd: 0.025,
    mat: cobaltArmor,
  }));

  const filigree = new MeshPart('BLS_GoldArmorTrim', paleGold);
  // Winged gold shoulder spikes + eagle chest crest!
  for (const side of [-1, 1]) {
    filigree.merge(buildHairBlade({
      pts: [
        v3(side * 0.02, 1.34, 0.125),
        v3(side * 0.18, 1.45, 0.04),
        v3(side * 0.34, 1.53, -0.10),
      ],
      steps: 16, width: 0.056, thickness: 0.020, flutes: 2, ridgeSharp: 0.78, rootTaper: 0.75, refUp: v3(0, 1, 0),
    }));
    // Gold kneecap guards!
    filigree.merge(buildSculptSphere({
      rx: 0.042, ry: 0.058, rz: 0.036,
      cx: side * 0.132, cy: 0.50, cz: 0.068,
      segsU: 16, segsV: 14,
    }));
  }
  parts.push(filigree);

  const chestGem = buildSculptSphere({
    name: 'BLS_ChestRuby',
    rx: 0.022, ry: 0.028, rz: 0.018,
    cx: 0, cy: 1.35, cz: 0.135,
    segsU: 14, segsV: 12,
  });
  chestGem.materialHint = rubyGem;
  parts.push(chestGem);

  // Right Arm + Iconic Curved Notched Chaos Blade!
  const rPiv = [-0.195, 1.40, 0.0];
  parts.push(...buildBentLimb({
    name: 'BLS_Arm_R',
    upperPts: [[-0.195, 1.40, 0.0], [-0.26, 1.25, 0.05], [-0.28, 1.11, 0.15]],
    lowerPts: [[-0.28, 1.11, 0.15], [-0.25, 1.08, 0.27], [-0.21, 1.07, 0.36]],
    rRoot: 0.046, rMid: 0.040, rEnd: 0.034,
    muscular: 0.65,
    upperMat: cobaltArmor,
    groupName: 'BLS_WeaponArmGroup',
    groupPivot: rPiv,
  }));
  parts.push(buildHand({
    name: 'BLS_Hand_R',
    wrist: [-0.21, 1.07, 0.36],
    side: -1, pose: 'grip', scale: 0.92, rot: [-1.1, 0.15, 0], mat: cobaltArmor,
    groupName: 'BLS_WeaponArmGroup',
    groupPivot: rPiv,
  }));

  const swordHilt = new MeshPart('BLS_ChaosSwordHilt', bronzeHilt);
  swordHilt.merge(buildLoft({
    pts: [v3(-0.21, 0.88, 0.33), v3(-0.21, 1.16, 0.38)],
    steps: 10, radial: 12, taperCaps: true, refUp: v3(1, 0, 0),
    profile: (t, a) => [Math.cos(a) * (0.018 - 0.004 * t), Math.sin(a) * 0.015],
  }));
  // S-curved bronze crossguard
  swordHilt.merge(buildLoft({
    pts: [v3(-0.34, 1.12, 0.37), v3(-0.21, 1.17, 0.38), v3(-0.09, 1.21, 0.39)],
    steps: 12, radial: 10, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (_, a) => [Math.cos(a) * 0.015, Math.sin(a) * 0.012],
  }));
  swordHilt.inGroup('BLS_WeaponArmGroup', rPiv);
  parts.push(swordHilt);

  const chaosBlade = buildSculptSheet({
    name: 'BLS_ChaosSwordBlade',
    segsU: 10, segsV: 26,
    evalPt: (u, v) => {
      const curveX = -0.21 + Math.sin(v * Math.PI * 0.85) * 0.06;
      const y = 1.17 + v * 0.92;
      const z = 0.38 + v * 0.10;
      const notch = Math.exp(-Math.pow((v - 0.58) / 0.06, 2)) * 0.032;
      const w = (0.068 + Math.sin(v * Math.PI * 0.75) * 0.038 - notch) * (1 - Math.pow(v, 4) * 0.92);
      return v3(curveX - (u - 0.5) * w * 0.4, y, z + (u - 0.5) * w);
    },
    thickFn: (u) => {
      const th = (1 - Math.abs(u - 0.5) * 1.8) * 0.012 + 0.002;
      return [th, th];
    },
  }).inGroup('BLS_WeaponArmGroup', rPiv);
  chaosBlade.materialHint = bladeSilver;
  parts.push(chaosBlade);

  // Left Arm + Ornate Cobalt & Champagne-Gold Heart-Crest Kite Shield (`BLS_ShieldGroup`)!
  parts.push(...buildBentLimb({
    name: 'BLS_Arm_L',
    upperPts: [[0.195, 1.40, 0.0], [0.25, 1.25, 0.04], [0.26, 1.10, 0.12]],
    lowerPts: [[0.26, 1.10, 0.12], [0.23, 1.03, 0.22], [0.19, 0.98, 0.30]],
    rRoot: 0.046, rMid: 0.040, rEnd: 0.034,
    muscular: 0.65,
    upperMat: cobaltArmor,
  }));

  const sPiv = [0.22, 0.96, 0.32];
  const shieldContour = [
    [0.0, -0.44],
    [0.14, -0.24],
    [0.24,  0.08],
    [0.21,  0.28],
    [0.07,  0.32],
    [0.0,   0.23],
    [-0.07, 0.32],
    [-0.21, 0.28],
    [-0.24, 0.08],
    [-0.14, -0.24],
  ];
  const shieldFace = buildCurvedPlate({
    name: 'BLS_ShieldBody',
    contour: shieldContour,
    thickness: 0.026,
    bevel: 0.010,
    interiorRings: 4,
    mapSurface: (sx, sy, zOff) => {
      const dome = (1 - Math.pow(sx / 0.25, 2) * 0.65) * 0.038;
      const p = rotXYZ([sx, sy, dome + zOff], -0.08, -0.32, 0);
      return [sPiv[0] + p[0], sPiv[1] + p[1], sPiv[2] + p[2]];
    },
  }).inGroup('BLS_ShieldGroup', sPiv);
  shieldFace.materialHint = cobaltArmor;
  parts.push(shieldFace);

  const shieldRim = new MeshPart('BLS_ShieldGoldCrest', paleGold);
  const rimLoop = [...shieldContour, shieldContour[0]].map(([sx, sy]) => {
    const dome = (1 - Math.pow(sx / 0.25, 2) * 0.65) * 0.044;
    const p = rotXYZ([sx * 1.04, sy * 1.03, dome], -0.08, -0.32, 0);
    return v3(sPiv[0] + p[0], sPiv[1] + p[1], sPiv[2] + p[2]);
  });
  shieldRim.merge(buildLoft({
    pts: rimLoop, steps: 44, radial: 10, taperCaps: false, refUp: v3(0, 0, 1),
    profile: (_, a) => [Math.cos(a) * 0.018, Math.sin(a) * 0.014],
  }));
  // Central vertical spine & ornate winged crossbars on shield face
  for (const [x0, y0, x1, y1] of [[0, -0.38, 0, 0.24], [-0.16, 0.06, 0.16, 0.06], [-0.11, -0.14, 0.11, -0.14]]) {
    const p0 = rotXYZ([x0, y0, 0.052], -0.08, -0.32, 0);
    const p1 = rotXYZ([x1, y1, 0.052], -0.08, -0.32, 0);
    shieldRim.merge(buildLoft({
      pts: [v3(sPiv[0] + p0[0], sPiv[1] + p0[1], sPiv[2] + p0[2]), v3(sPiv[0] + p1[0], sPiv[1] + p1[1], sPiv[2] + p1[2])],
      steps: 8, radial: 8, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (_, a) => [Math.cos(a) * 0.014, Math.sin(a) * 0.010],
    }));
  }
  shieldRim.inGroup('BLS_ShieldGroup', sPiv);
  parts.push(shieldRim);

  // Sleek Cobalt Armored Legs + Pointed Knight Sabatons!
  for (const side of [-1, 1]) {
    const hipX = side * 0.095;
    const ankleX = side * 0.138;
    const ankleZ = side > 0 ? 0.04 : -0.03;
    parts.push(...buildBentLimb({
      name: `BLS_Leg_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[hipX, 0.89, 0.0], [hipX * 1.25, 0.68, ankleZ * 0.4 + 0.025], [ankleX * 0.96, 0.48, ankleZ * 0.7 + 0.025]],
      lowerPts: [[ankleX * 0.96, 0.48, ankleZ * 0.7 + 0.025], [ankleX, 0.29, ankleZ * 0.9], [ankleX, 0.16, ankleZ]],
      rRoot: 0.068, rMid: 0.054, rEnd: 0.045,
      muscular: 0.65,
      upperMat: cobaltArmor,
    }));
    parts.push(...buildHeroicBoot({
      name: `BLS_Boot_${side > 0 ? 'L' : 'R'}`,
      anklePos: [ankleX, 0.18, ankleZ],
      toeDirYaw: side * -0.14,
      scale: 0.94,
      armored: true,
      mat: cobaltArmor,
    }));
  }

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/5405694-base.glb'), parts);
}

// ------------------------------------------------------------
// Helper: Rectangular Cross-Section Industrial Magnet Block Loft
// ------------------------------------------------------------
function rectProfile(hw, hh, chamfer = 0.16) {
  return (_t, a) => {
    const ang = typeof a === 'number' ? a : _t;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const p = 6; // rounded-chamfer rectangle superellipse!
    const denom = Math.pow(Math.pow(Math.abs(ca), p) + Math.pow(Math.abs(sa), p), 1 / p) || 1;
    return [(ca / denom) * hw * (1 - chamfer * 0.08), (sa / denom) * hh * (1 - chamfer * 0.08)];
  };
}

// ------------------------------------------------------------
// 4. 99785935 — Alpha The Magnet Warrior (磁石战士α)
// ------------------------------------------------------------
function buildAlphaMagnet() {
  const sageSteel = matFromMaps('Alpha_SageSteel', makeMetalSet(TEX_DIR, 'alpha_sage', {
    base: [164, 184, 170], edge: [228, 242, 232], dark: [72, 88, 78], metallic: 0.86, rough: 0.24,
  }));
  const darkJoint = matFromMaps('Alpha_DarkJoint', makeMetalSet(TEX_DIR, 'alpha_joint', {
    base: [38, 46, 44], edge: [96, 108, 104], dark: [12, 16, 16], metallic: 0.82, rough: 0.34,
  }));
  const redPole = matFromMaps('Alpha_RedPole', makeMetalSet(TEX_DIR, 'alpha_red', {
    base: [226, 38, 28], edge: [255, 138, 118], dark: [118, 14, 10], metallic: 0.78, rough: 0.22,
  }));
  const bluePole = matFromMaps('Alpha_BluePole', makeMetalSet(TEX_DIR, 'alpha_blue', {
    base: [42, 54, 198], edge: [136, 148, 255], dark: [16, 22, 98], metallic: 0.78, rough: 0.22,
  }));
  const goldEmblem = matFromMaps('Alpha_GoldStar', makeMetalSet(TEX_DIR, 'alpha_gold', {
    base: [244, 198, 38], edge: [255, 246, 156], dark: [148, 104, 14], metallic: 0.90, rough: 0.18,
  }));
  const visorGlow = matFromMaps('Alpha_VisorGlow', makeCrystalSet(TEX_DIR, 'alpha_visor', {
    base: [232, 248, 255], core: [255, 255, 255], rim: [128, 186, 224],
  }), { emissiveFactor: [0.85, 0.92, 1.0] });

  const parts = [];
  const headPiv = [0, 1.44, 0.02];

  // Beveled Mecha Visor Helm + Central Sword-Blade Crest + Red/Blue Magnet Ear-Horns!
  const helm = new MeshPart('Alpha_MechaHelm', sageSteel);
  helm.merge(buildLoft({
    pts: [v3(0, 1.46, 0.01), v3(0, 1.56, 0.03), v3(0, 1.68, 0.02)],
    steps: 14, radial: 24, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const chin = t < 0.35 && Math.sin(a) > 0.2 ? 0.022 : 0;
      return [Math.cos(a) * (0.095 + t * 0.012), Math.sin(a) * 0.105 + chin];
    },
  }));
  // Thick brow visor plate
  helm.merge(buildLoft({
    pts: [v3(-0.10, 1.65, 0.05), v3(0, 1.63, 0.135), v3(0.10, 1.65, 0.05)],
    steps: 14, radial: 12, taperCaps: true, refUp: v3(0, 1, 0),
    profile: rectProfile(0.022, 0.026),
  }));
  // Tall beveled central sword-blade crest on crown!
  helm.merge(buildHairBlade({
    pts: [v3(0, 1.66, 0.03), v3(0, 1.88, 0.01), v3(0, 2.08, -0.02)],
    steps: 14, width: 0.072, thickness: 0.026, flutes: 1, ridgeSharp: 0.92, rootTaper: 0.95, refUp: v3(0, 0, 1),
  }));
  helm.inGroup('Alpha_HeadGroup', headPiv);
  parts.push(helm);

  // Dark visor recess + glowing white mecha optic eyes!
  const visorBlack = buildSculptSphere({
    name: 'Alpha_VisorRecess',
    rx: 0.076, ry: 0.032, rz: 0.045,
    cx: 0, cy: 1.595, cz: 0.095,
    segsU: 18, segsV: 14,
  }).inGroup('Alpha_HeadGroup', headPiv);
  visorBlack.materialHint = darkJoint;
  parts.push(visorBlack);

  const optics = new MeshPart('Alpha_OpticEyes', visorGlow);
  for (const side of [-1, 1]) {
    optics.merge(buildSculptSphere({
      rx: 0.020, ry: 0.012, rz: 0.010,
      cx: side * 0.032, cy: 1.595, cz: 0.132,
      segsU: 14, segsV: 12,
    }));
  }
  optics.inGroup('Alpha_HeadGroup', headPiv);
  parts.push(optics);

  // Head & Shoulder Red/Blue Magnet Poles!
  const redParts = new MeshPart('Alpha_RedMagnets', redPole);
  const blueParts = new MeshPart('Alpha_BlueMagnets', bluePole);
  // Head magnet horns (Left = Red, Right = Blue in viewer / character space matched to card!)
  redParts.merge(buildLoft({
    pts: [v3(0.065, 1.67, 0.03), v3(0.115, 1.79, 0.04)],
    steps: 8, radial: 16, taperCaps: true, refUp: v3(0, 0, 1),
    profile: rectProfile(0.026, 0.020),
  }));
  blueParts.merge(buildLoft({
    pts: [v3(-0.065, 1.67, 0.03), v3(-0.115, 1.79, 0.04)],
    steps: 8, radial: 16, taperCaps: true, refUp: v3(0, 0, 1),
    profile: rectProfile(0.026, 0.020),
  }));
  redParts.inGroup('Alpha_HeadGroup', headPiv);
  blueParts.inGroup('Alpha_HeadGroup', headPiv);
  parts.push(redParts, blueParts);

  // Industrial Beveled Mecha Torso + Giant Curved Horseshoe Magnet Shoulder Pauldrons!
  const mechaBody = new MeshPart('Alpha_MechaTorso', sageSteel);
  mechaBody.merge(buildLoft({
    pts: [v3(0, 0.88, 0.0), v3(0, 1.15, 0.01), v3(0, 1.44, 0.02)],
    steps: 18, radial: 24, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const hw = 0.145 + t * 0.085;
      const hh = 0.115 + t * 0.045;
      return rectProfile(hw, hh)(t, a);
    },
  }));
  // Steel U-bases of both shoulder magnet pauldrons
  for (const side of [-1, 1]) {
    mechaBody.merge(buildLoft({
      pts: [
        v3(side * 0.18, 1.34, -0.01),
        v3(side * 0.30, 1.38, 0.01),
        v3(side * 0.35, 1.50, 0.02),
      ],
      steps: 14, radial: 18, taperCaps: false, refUp: v3(0, 0, 1),
      profile: rectProfile(0.056, 0.076),
    }));
  }
  parts.push(mechaBody);

  // Colored Magnetic Pole Tips on Shoulder Pauldrons!
  const shRed = buildLoft({
    name: 'Alpha_ShoulderRedTip',
    pts: [v3(-0.35, 1.50, 0.02), v3(-0.39, 1.70, 0.03)],
    steps: 10, radial: 18, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (t, a) => rectProfile(0.056 * (1 - t * 0.35), 0.076 * (1 - t * 0.25))(t, a),
  });
  shRed.materialHint = redPole;
  const shBlue = buildLoft({
    name: 'Alpha_ShoulderBlueTip',
    pts: [v3(0.35, 1.50, 0.02), v3(0.39, 1.70, 0.03)],
    steps: 10, radial: 18, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (t, a) => rectProfile(0.056 * (1 - t * 0.35), 0.076 * (1 - t * 0.25))(t, a),
  });
  shBlue.materialHint = bluePole;
  parts.push(shRed, shBlue);

  // Right Mecha Arm + Magnet-Crossguard Broadsword!
  const rPiv = [-0.22, 1.36, 0.0];
  parts.push(...buildBentLimb({
    name: 'Alpha_Arm_R',
    upperPts: [[-0.22, 1.36, 0.0], [-0.28, 1.20, 0.06], [-0.28, 1.06, 0.16]],
    lowerPts: [[-0.28, 1.06, 0.16], [-0.22, 1.04, 0.28], [-0.14, 1.05, 0.36]],
    rRoot: 0.054, rMid: 0.052, rEnd: 0.048,
    muscular: 0.35,
    upperMat: darkJoint,
    lowerMat: sageSteel,
    groupName: 'Alpha_WeaponArmGroup',
    groupPivot: rPiv,
  }));
  parts.push(buildHand({
    name: 'Alpha_Hand_R',
    wrist: [-0.14, 1.05, 0.36],
    side: -1, pose: 'grip', scale: 1.02, rot: [-1.05, 0.25, 0], mat: sageSteel,
    groupName: 'Alpha_WeaponArmGroup',
    groupPivot: rPiv,
  }));

  const swordSteel = new MeshPart('Alpha_MagnetSword', sageSteel);
  swordSteel.merge(buildLoft({
    pts: [v3(-0.16, 0.88, 0.33), v3(-0.12, 1.15, 0.38)],
    steps: 10, radial: 14, taperCaps: true, refUp: v3(1, 0, 0),
    profile: (_, a) => [Math.cos(a) * 0.020, Math.sin(a) * 0.020],
  }));
  // Horseshoe U-crossguard base
  swordSteel.merge(buildLoft({
    pts: [v3(-0.24, 1.18, 0.38), v3(-0.12, 1.13, 0.38), v3(0.0, 1.18, 0.38)],
    steps: 12, radial: 14, taperCaps: false, refUp: v3(0, 0, 1),
    profile: rectProfile(0.022, 0.026),
  }));
  // Beveled industrial diamond-section mecha broadsword blade!
  swordSteel.merge(buildHairBlade({
    pts: [v3(-0.12, 1.15, 0.38), v3(-0.04, 1.62, 0.44), v3(0.04, 2.06, 0.50)],
    steps: 18, width: 0.092, thickness: 0.032, flutes: 1, ridgeSharp: 0.94, rootTaper: 0.96, refUp: v3(0, 0, 1),
  }));
  swordSteel.inGroup('Alpha_WeaponArmGroup', rPiv);
  parts.push(swordSteel);

  const guardRed = buildLoft({
    name: 'Alpha_GuardRedPole',
    pts: [v3(-0.24, 1.18, 0.38), v3(-0.26, 1.26, 0.39)],
    steps: 6, radial: 14, taperCaps: true, refUp: v3(0, 0, 1),
    profile: rectProfile(0.022, 0.026),
  }).inGroup('Alpha_WeaponArmGroup', rPiv);
  guardRed.materialHint = redPole;
  const guardBlue = buildLoft({
    name: 'Alpha_GuardBluePole',
    pts: [v3(0.0, 1.18, 0.38), v3(0.02, 1.26, 0.39)],
    steps: 6, radial: 14, taperCaps: true, refUp: v3(0, 0, 1),
    profile: rectProfile(0.022, 0.026),
  }).inGroup('Alpha_WeaponArmGroup', rPiv);
  guardBlue.materialHint = bluePole;
  parts.push(guardRed, guardBlue);

  // Left Mecha Arm + Beveled Hexagonal Magnet Shield (`Alpha_ShieldGroup`) with Gold Star & Red Chevron!
  parts.push(...buildBentLimb({
    name: 'Alpha_Arm_L',
    upperPts: [[0.22, 1.36, 0.0], [0.27, 1.20, 0.06], [0.26, 1.06, 0.16]],
    lowerPts: [[0.26, 1.06, 0.16], [0.24, 1.02, 0.26], [0.20, 1.00, 0.33]],
    rRoot: 0.054, rMid: 0.052, rEnd: 0.048,
    muscular: 0.35,
    upperMat: darkJoint,
    lowerMat: sageSteel,
  }));

  const sPiv = [0.24, 1.02, 0.35];
  const hexContour = [
    [0.0, -0.38], [0.22, -0.18], [0.24, 0.20], [0.0, 0.34], [-0.24, 0.20], [-0.22, -0.18],
  ];
  const shield = buildCurvedPlate({
    name: 'Alpha_HexShield',
    contour: hexContour,
    thickness: 0.036,
    bevel: 0.014,
    interiorRings: 3,
    mapSurface: (sx, sy, zOff) => {
      const ridge = (1 - Math.abs(sx) / 0.26) * 0.032;
      const p = rotXYZ([sx, sy, ridge + zOff], -0.06, -0.34, 0);
      return [sPiv[0] + p[0], sPiv[1] + p[1], sPiv[2] + p[2]];
    },
  }).inGroup('Alpha_ShieldGroup', sPiv);
  shield.materialHint = sageSteel;
  parts.push(shield);

  const shieldStar = buildSculptSphere({
    name: 'Alpha_ShieldStar',
    rx: 0.065, ry: 0.065, rz: 0.022,
    cx: sPiv[0] + 0.01, cy: sPiv[1] + 0.08, cz: sPiv[2] + 0.055,
    segsU: 16, segsV: 14,
    deform: (x, y, z) => {
      const a = Math.atan2(y, x);
      const star = 0.65 + 0.35 * Math.cos(a * 4);
      return [x * star, y * star, z];
    },
  }).inGroup('Alpha_ShieldGroup', sPiv);
  shieldStar.materialHint = goldEmblem;
  parts.push(shieldStar);

  const shieldChevron = buildLoft({
    name: 'Alpha_ShieldRedChevron',
    pts: [
      v3(sPiv[0] - 0.10, sPiv[1] - 0.08, sPiv[2] + 0.05),
      v3(sPiv[0] + 0.01, sPiv[1] - 0.18, sPiv[2] + 0.06),
      v3(sPiv[0] + 0.12, sPiv[1] - 0.08, sPiv[2] + 0.02),
    ],
    steps: 10, radial: 12, taperCaps: true, refUp: v3(0, 0, 1),
    profile: rectProfile(0.022, 0.018),
  }).inGroup('Alpha_ShieldGroup', sPiv);
  shieldChevron.materialHint = redPole;
  parts.push(shieldChevron);

  // Armored Mecha Legs & Industrial Treads
  for (const side of [-1, 1]) {
    const hipX = side * 0.115;
    const ankleX = side * 0.165;
    const ankleZ = side > 0 ? 0.04 : -0.03;
    parts.push(...buildBentLimb({
      name: `Alpha_Leg_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[hipX, 0.88, 0.0], [hipX * 1.25, 0.66, ankleZ * 0.4 + 0.02], [ankleX * 0.96, 0.46, ankleZ * 0.7 + 0.02]],
      lowerPts: [[ankleX * 0.96, 0.46, ankleZ * 0.7 + 0.02], [ankleX, 0.28, ankleZ * 0.9], [ankleX, 0.15, ankleZ]],
      rRoot: 0.078, rMid: 0.066, rEnd: 0.062,
      muscular: 0.40,
      upperMat: darkJoint,
      lowerMat: sageSteel,
    }));
    parts.push(...buildHeroicBoot({
      name: `Alpha_MechaBoot_${side > 0 ? 'L' : 'R'}`,
      anklePos: [ankleX, 0.17, ankleZ],
      toeDirYaw: side * -0.14,
      scale: 1.02,
      armored: true,
      cuffFlare: 0.020,
      mat: sageSteel,
    }));
  }

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/99785935-base.glb'), parts);
}

// ------------------------------------------------------------
// 5. 39256679 — Beta The Magnet Warrior (磁石战士β)
// ------------------------------------------------------------
function buildBetaMagnet() {
  const goldBrass = matFromMaps('Beta_GoldenBrass', makeMetalSet(TEX_DIR, 'beta_brass', {
    base: [232, 198, 28], edge: [255, 246, 128], dark: [128, 96, 8], metallic: 0.88, rough: 0.20,
  }));
  const copperCoil = matFromMaps('Beta_CopperCoil', makeMetalSet(TEX_DIR, 'beta_copper', {
    base: [176, 88, 24], edge: [238, 152, 68], dark: [78, 32, 6], metallic: 0.86, rough: 0.26,
  }));
  const magnetGrey = matFromMaps('Beta_MagnetGrey', makeMetalSet(TEX_DIR, 'beta_grey', {
    base: [164, 174, 188], edge: [236, 242, 250], dark: [68, 76, 90], metallic: 0.88, rough: 0.22,
  }));
  const redPole = matFromMaps('Beta_RedPole', makeMetalSet(TEX_DIR, 'beta_red', {
    base: [236, 28, 24], edge: [255, 136, 124], dark: [124, 10, 10], metallic: 0.78, rough: 0.20,
  }));
  const bluePole = matFromMaps('Beta_BluePole', makeMetalSet(TEX_DIR, 'beta_blue', {
    base: [24, 48, 232], edge: [128, 152, 255], dark: [10, 20, 118], metallic: 0.78, rough: 0.20,
  }));
  const blackEye = matFromMaps('Beta_EyeBlack', makeMetalSet(TEX_DIR, 'beta_black', {
    base: [16, 18, 24], edge: [64, 68, 82], dark: [4, 4, 8], metallic: 0.50, rough: 0.18,
  }));
  const whiteSpark = matFromMaps('Beta_EyeSpark', makeCrystalSet(TEX_DIR, 'beta_spark', {
    base: [245, 250, 255], core: [255, 255, 255], rim: [190, 210, 235],
  }), { emissiveFactor: [0.9, 0.95, 1.0] });

  const parts = [];
  const headPiv = [0, 1.18, 0.04];

  // Helper: Ribbed Copper Bellows Joint Tube
  const addCopperCoil = (p0, p1, r0, r1, rings = 6) => buildLoft({
    pts: [v3(...p0), v3(...p1)],
    steps: rings * 4, radial: 20, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const r = (r0 * (1 - t) + r1 * t) * (1 + Math.sin(t * Math.PI * rings * 2) * 0.14);
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
  });

  // Helper: U-Shaped Industrial Horseshoe Magnet with Red & Blue Pole Blocks!
  const addHorseshoeMagnet = ({ greyPart, redPart, bluePart, center, radius, height, thickW, thickD, rot = [0, 0, 0], flipPoles = false }) => {
    const xform = (lx, ly, lz) => {
      const p = rotXYZ([lx, ly, lz], rot[0], rot[1], rot[2]);
      return v3(center[0] + p[0], center[1] + p[1], center[2] + p[2]);
    };
    const uPts = [];
    for (let i = 0; i <= 14; i++) {
      const ang = Math.PI + (i / 14) * Math.PI; // bottom semicircle from -X to +X!
      uPts.push(xform(Math.cos(ang) * radius, Math.sin(ang) * radius * 0.85, 0));
    }
    greyPart.merge(buildLoft({
      pts: uPts, steps: 20, radial: 18, taperCaps: false, refUp: v3(0, 0, 1),
      profile: rectProfile(thickW, thickD),
    }));
    // Left & Right Pole Tips!
    const leftPole = flipPoles ? bluePart : redPart;
    const rightPole = flipPoles ? redPart : bluePart;
    leftPole.merge(buildLoft({
      pts: [xform(-radius, 0, 0), xform(-radius * 0.94, height, 0)],
      steps: 8, radial: 18, taperCaps: true, refUp: v3(0, 0, 1),
      profile: rectProfile(thickW * 1.02, thickD * 1.02),
    }));
    rightPole.merge(buildLoft({
      pts: [xform(radius, 0, 0), xform(radius * 0.94, height, 0)],
      steps: 8, radial: 18, taperCaps: true, refUp: v3(0, 0, 1),
      profile: rectProfile(thickW * 1.02, thickD * 1.02),
    }));
  };

  // Golden Spherical Droid Head + Two Round Black Eyes with White Highlights + Giant U-Magnet Crest!
  const headDome = buildSculptSphere({
    name: 'Beta_GoldenHead',
    rx: 0.21, ry: 0.215, rz: 0.20,
    cx: 0, cy: 1.32, cz: 0.06,
    segsU: 38, segsV: 30,
    deform: (x, y, z) => {
      // Flattened bottom collar rim like official art!
      if (y < -0.14) y = -0.14 + (y + 0.14) * 0.35;
      return [x, y, z];
    },
  }).inGroup('Beta_HeadGroup', headPiv);
  headDome.materialHint = goldBrass;
  parts.push(headDome);

  const eyesBlack = new MeshPart('Beta_EyesBlack', blackEye);
  const eyesSpark = new MeshPart('Beta_EyesSpark', whiteSpark);
  for (const side of [-1, 1]) {
    eyesBlack.merge(buildSculptSphere({
      rx: 0.022, ry: 0.024, rz: 0.012,
      cx: side * 0.056, cy: 1.255, cz: 0.248,
      segsU: 16, segsV: 14,
    }));
    eyesSpark.merge(buildSculptSphere({
      rx: 0.009, ry: 0.010, rz: 0.008,
      cx: side * 0.052, cy: 1.260, cz: 0.258,
      segsU: 12, segsV: 10,
    }));
  }
  eyesBlack.inGroup('Beta_HeadGroup', headPiv);
  eyesSpark.inGroup('Beta_HeadGroup', headPiv);
  parts.push(eyesBlack, eyesSpark);

  // Colossal U-Shaped Horseshoe Magnet wrapping around Beta's Head (Red on viewer's left = -X, Blue on viewer's right = +X!)
  const headMagGrey = new MeshPart('Beta_HeadMagnetU', magnetGrey);
  const headMagRed = new MeshPart('Beta_HeadMagnetRed', redPole);
  const headMagBlue = new MeshPart('Beta_HeadMagnetBlue', bluePole);
  addHorseshoeMagnet({
    greyPart: headMagGrey,
    redPart: headMagRed,
    bluePart: headMagBlue,
    center: [0, 1.44, 0.02],
    radius: 0.34,
    height: 0.32,
    thickW: 0.072,
    thickD: 0.058,
    rot: [-0.08, 0, 0],
    flipPoles: false,
  });
  headMagGrey.inGroup('Beta_HeadGroup', headPiv);
  headMagRed.inGroup('Beta_HeadGroup', headPiv);
  headMagBlue.inGroup('Beta_HeadGroup', headPiv);
  parts.push(headMagGrey, headMagRed, headMagBlue);

  // Compact Golden Torso Core + Hip Armor Skirt + Ribbed Copper Coil Joints!
  const torso = new MeshPart('Beta_GoldenTorso', goldBrass);
  torso.merge(buildSculptSphere({
    rx: 0.175, ry: 0.165, rz: 0.155,
    cx: 0, cy: 0.98, cz: 0.01,
    segsU: 30, segsV: 24,
  }));
  // Pelvis center armor plate
  torso.merge(buildLoft({
    pts: [v3(0, 0.72, 0.06), v3(0, 0.88, 0.03)],
    steps: 8, radial: 16, taperCaps: true, refUp: v3(0, 0, 1),
    profile: rectProfile(0.055, 0.095),
  }));
  parts.push(torso);

  const coils = new MeshPart('Beta_CopperJointCoils', copperCoil);
  coils.merge(addCopperCoil([0, 1.10, 0.02], [0, 1.20, 0.04], 0.085, 0.080, 4));
  // Right Arm Thrust Forward + Left Arm Cocked Back with Spherical Forearms & U-Magnet Pincer Hands!
  coils.merge(addCopperCoil([-0.15, 1.03, 0.02], [-0.24, 0.97, 0.18], 0.068, 0.062, 5));
  coils.merge(addCopperCoil([0.15, 1.03, 0.02], [0.30, 1.06, -0.06], 0.068, 0.062, 5));

  const rPiv = [-0.15, 1.03, 0.02];
  const armSpheres = new MeshPart('Beta_ForearmSpheres', goldBrass);
  const pincerGrey = new MeshPart('Beta_PincerGrey', magnetGrey);
  const pincerRed = new MeshPart('Beta_PincerRed', redPole);
  const pincerBlue = new MeshPart('Beta_PincerBlue', bluePole);

  // Right thrusting magnet fist (`Beta_WeaponArmGroup`)
  const rFist = buildSculptSphere({
    name: 'Beta_FistSphere_R',
    rx: 0.125, ry: 0.125, rz: 0.125,
    cx: -0.26, cy: 0.92, cz: 0.30,
    segsU: 26, segsV: 22,
  }).inGroup('Beta_WeaponArmGroup', rPiv);
  rFist.materialHint = goldBrass;
  parts.push(rFist);

  const rGrey = new MeshPart('Beta_RightMagnetU', magnetGrey);
  const rRed = new MeshPart('Beta_RightMagnetRed', redPole);
  const rBlue = new MeshPart('Beta_RightMagnetBlue', bluePole);
  addHorseshoeMagnet({
    greyPart: rGrey, redPart: rRed, bluePart: rBlue,
    center: [-0.26, 0.92, 0.34],
    radius: 0.155, height: 0.14, thickW: 0.038, thickD: 0.036,
    rot: [1.35, 0.15, 0.1],
    flipPoles: false,
  });
  rGrey.inGroup('Beta_WeaponArmGroup', rPiv);
  rRed.inGroup('Beta_WeaponArmGroup', rPiv);
  rBlue.inGroup('Beta_WeaponArmGroup', rPiv);
  parts.push(rGrey, rRed, rBlue);

  // Left cocked magnet fist
  armSpheres.merge(buildSculptSphere({
    rx: 0.115, ry: 0.115, rz: 0.115,
    cx: 0.38, cy: 1.08, cz: -0.08,
    segsU: 24, segsV: 20,
  }));
  addHorseshoeMagnet({
    greyPart: pincerGrey, redPart: pincerRed, bluePart: pincerBlue,
    center: [0.43, 1.08, -0.08],
    radius: 0.145, height: 0.13, thickW: 0.035, thickD: 0.034,
    rot: [0.2, 0.2, -1.55],
    flipPoles: true,
  });

  // Dynamic Rocket-Pod Golden Legs with Copper Bellows Hip & Ankle Coils!
  for (const side of [-1, 1]) {
    const kneeX = side * 0.18;
    const kneeY = side > 0 ? 0.72 : 0.68;
    const kneeZ = side > 0 ? 0.10 : -0.04;
    const footX = side * 0.22;
    const footZ = side > 0 ? 0.14 : -0.06;

    coils.merge(addCopperCoil([side * 0.08, 0.80, 0.02], [kneeX, kneeY, kneeZ], 0.064, 0.056, 5));
    armSpheres.merge(buildSculptSphere({
      rx: 0.082, ry: 0.082, rz: 0.082,
      cx: kneeX, cy: kneeY, cz: kneeZ,
      segsU: 22, segsV: 18,
    }));
    coils.merge(addCopperCoil([kneeX, kneeY - 0.05, kneeZ], [footX, 0.44, footZ], 0.058, 0.066, 5));

    // Sleek tapered golden teardrop rocket-pod foot grounded smoothly!
    armSpheres.merge(buildLoft({
      pts: [
        v3(footX, 0.46, footZ - 0.02),
        v3(footX * 1.04, 0.26, footZ + 0.04),
        v3(footX * 1.05, 0.08, footZ + 0.12),
        v3(footX * 1.04, 0.02, footZ + 0.18),
      ],
      steps: 18, radial: 24, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => {
        const swell = Math.sin(Math.pow(t, 0.65) * Math.PI * 0.92);
        const rx = 0.04 + swell * 0.095;
        const rz = 0.04 + swell * 0.115;
        const flat = Math.sin(a) < -0.4 && t > 0.55 ? 0.78 : 1.0;
        return [Math.cos(a) * rx, Math.sin(a) * rz * flat];
      },
    }));
  }

  parts.push(coils, armSpheres, pincerGrey, pincerRed, pincerBlue);

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/39256679-base.glb'), parts);
}

console.log('1/5 Building Celtic Guardian (91152256)...');
console.log(buildCelticGuardian().bytes, 'bytes');
console.log('2/5 Building Buster Blader (78193831)...');
console.log(buildBusterBlader().bytes, 'bytes');
console.log('3/5 Building Black Luster Soldier (5405694)...');
console.log(buildBlackLusterSoldier().bytes, 'bytes');
console.log('4/5 Building Alpha The Magnet Warrior (99785935)...');
console.log(buildAlphaMagnet().bytes, 'bytes');
console.log('5/5 Building Beta The Magnet Warrior (39256679)...');
console.log(buildBetaMagnet().bytes, 'bytes');
