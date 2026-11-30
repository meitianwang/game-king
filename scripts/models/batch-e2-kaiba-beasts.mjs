// ============================================================
// Batch E2 Official-Art Generator (Final 3 Kaiba Signature Monsters)
//  1. 17444133 Kaiser Sea Horse (凯撒海马)
//  2. 30113682 Judge Man (审判之人)
//  3. 6007213  Armored Lizard (装甲蜥蜴)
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
  groundParts, rotXYZ, buildAnatomicalTorso, buildBentLimb, buildHand,
  buildHeroicBoot, buildClawFoot, buildFlowingCape,
} from './char-lib.mjs';

const ROOT = '/Users/meitianwang/workspace/gameking';
const TEX_DIR = path.join(ROOT, 'assets/models/tex/batch-e2');

// ------------------------------------------------------------
// 1. 17444133 — Kaiser Sea Horse (凯撒海马)
// ------------------------------------------------------------
function buildKaiserSeaHorse() {
  const aquaPlate = matFromMaps('KSH_AquaCarapace', makeMetalSet(TEX_DIR, 'ksh_aqua', {
    base: [46, 178, 186], edge: [152, 248, 246], dark: [14, 72, 84], metallic: 0.82, rough: 0.22,
  }));
  const roseExoskeleton = matFromMaps('KSH_RoseTrim', makeMetalSet(TEX_DIR, 'ksh_rose', {
    base: [182, 128, 176], edge: [244, 208, 242], dark: [78, 42, 82], metallic: 0.78, rough: 0.26,
  }));
  const indigoHelm = matFromMaps('KSH_IndigoHelm', makeMetalSet(TEX_DIR, 'kSH_indigo', {
    base: [88, 86, 152], edge: [172, 174, 238], dark: [32, 28, 72], metallic: 0.80, rough: 0.25,
  }));
  const darkUnder = matFromMaps('KSH_DarkBioSuit', makeFabricSet(TEX_DIR, 'ksh_suit', {
    base: [38, 24, 38], fold: [14, 8, 16], highlight: [78, 52, 76], leather: true, rough: 0.42,
  }));
  const tridentGold = matFromMaps('KSH_TridentGold', makeMetalSet(TEX_DIR, 'ksh_gold', {
    base: [228, 188, 58], edge: [255, 242, 152], dark: [118, 86, 18], metallic: 0.90, rough: 0.20,
  }));
  const orangeEye = matFromMaps('KSH_OrangeEye', makeCrystalSet(TEX_DIR, 'ksh_eye', {
    base: [248, 128, 24], core: [255, 224, 128], rim: [138, 46, 8],
  }), { emissiveFactor: [0.90, 0.48, 0.10] });

  const parts = [];
  const headPiv = [0, 1.48, 0.02];

  // Spiky Sea-Dragon Arthropod Helmet (`KSH_HeadGroup`) with Long Horizontal Cheek Spikes & Dorsal Fin Crest!
  const helm = new MeshPart('KSH_SpikyHelm', indigoHelm);
  helm.merge(buildSculptSphere({
    rx: 0.088, ry: 0.105, rz: 0.102,
    cx: 0, cy: 1.62, cz: 0.04,
    segsU: 28, segsV: 22,
    deform: (x, y, z) => {
      if (z > 0.02 && y < 0.02) z += 0.028; // sea-dragon beak visor
      return [x, y, z];
    },
  }));
  // 5 spiky dorsal sea-horse crown fins!
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const ang = -0.35 + t * 0.9;
    helm.merge(buildLoft({
      pts: [
        v3(0, 1.68 - t * 0.04, 0.06 - t * 0.06),
        v3(0, 1.86 - t * 0.06, 0.08 - t * 0.12 - Math.sin(ang) * 0.04),
      ],
      steps: 8, radial: 10, taperCaps: true, refUp: v3(1, 0, 0),
      profile: (s, a) => [Math.cos(a) * 0.016 * (1 - s * 0.9), Math.sin(a) * 0.028 * (1 - s * 0.9)],
    }));
  }
  // Long horizontal swept lateral cheek spikes!
  for (const side of [-1, 1]) {
    helm.merge(buildLoft({
      pts: [v3(side * 0.07, 1.64, 0.08), v3(side * 0.28, 1.66, 0.06)],
      steps: 10, radial: 10, taperCaps: true, refUp: v3(0, 1, 0),
      profile: (s, a) => [Math.cos(a) * 0.020 * (1 - s * 0.92), Math.sin(a) * 0.014 * (1 - s * 0.92)],
    }));
  }
  helm.inGroup('KSH_HeadGroup', headPiv);
  parts.push(helm);

  const eyes = new MeshPart('KSH_GlowingEyes', orangeEye);
  for (const side of [-1, 1]) {
    eyes.merge(buildSculptSphere({
      rx: 0.016, ry: 0.008, rz: 0.010,
      cx: side * 0.036, cy: 1.625, cz: 0.145,
      segsU: 12, segsV: 10,
    }));
  }
  eyes.inGroup('KSH_HeadGroup', headPiv);
  parts.push(eyes);

  // Biomechanical Dark Suit + Segmented Aqua-Teal Carapace + Rose-Violet Skeletal Rib Frame!
  parts.push(buildAnatomicalTorso({
    name: 'KSH_BioTorso',
    pelvisY: 0.88,
    chestY: 1.50,
    shoulderWidth: 0.225,
    waistWidth: 0.120,
    hipWidth: 0.165,
    chestDepth: 0.132,
    neckRadius: 0.056,
    muscular: 0.88,
    leanFwd: 0.03,
    mat: darkUnder,
  }));

  const aquaBody = new MeshPart('KSH_AquaChestAndFins', aquaPlate);
  const roseFrame = new MeshPart('KSH_RoseExoskeleton', roseExoskeleton);

  // Segmented chevron chest plates
  for (let k = 0; k < 3; k++) {
    const cy = 1.40 - k * 0.11;
    aquaBody.merge(buildSculptSheet({
      segsU: 20, segsV: 8,
      evalPt: (u, v) => {
        const ang = (u - 0.5) * Math.PI * 1.15;
        const w = (0.19 - k * 0.022) * (1 - v * 0.1);
        return v3(Math.sin(ang) * w, cy - v * 0.09 - Math.abs(u - 0.5) * 0.04, Math.cos(ang) * 0.148 + 0.02);
      },
      thickFn: () => [0.012, 0.006],
    }));
  }
  // Rose exoskeleton sternum, curved pectoral ribs & V-pelvis crest!
  roseFrame.merge(buildLoft({
    pts: [v3(0, 1.48, 0.165), v3(0, 1.15, 0.165), v3(0, 0.78, 0.165)],
    steps: 16, radial: 10, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (_, a) => [Math.cos(a) * 0.024, Math.sin(a) * 0.018],
  }));

  // Multi-Tiered Sharply Upward-Sweeping Aqua Shoulder Pauldrons + Webbed Hip Fin Tassets!
  for (const side of [-1, 1]) {
    for (let r = 0; r < 2; r++) {
      const ry = 1.42 - r * 0.13;
      roseFrame.merge(buildLoft({
        pts: [v3(side * 0.02, ry, 0.165), v3(side * 0.13, ry + 0.02, 0.145), v3(side * 0.19, ry - 0.01, 0.06)],
        steps: 10, radial: 8, taperCaps: true, refUp: v3(0, 1, 0),
        profile: (_, a) => [Math.cos(a) * 0.016, Math.sin(a) * 0.014],
      }));
    }
    for (let tier = 0; tier < 2; tier++) {
      const py = 1.44 - tier * 0.10;
      aquaBody.merge(buildSculptSheet({
        segsU: 16, segsV: 12,
        evalPt: (u, v) => {
          const ang = (u - 0.5) * Math.PI * 1.05;
          const flare = 0.14 + v * (0.24 - tier * 0.03);
          const upSweep = Math.pow(v, 1.35) * (0.30 - tier * 0.06);
          return v3(side * flare, py + upSweep - Math.abs(u - 0.5) * 0.06, Math.sin(ang) * 0.135);
        },
        thickFn: () => [0.012, 0.006],
      }));
    }
    // Webbed Sea-Dragon Hip Skirt Fins!
    aquaBody.merge(buildSculptSheet({
      segsU: 12, segsV: 12,
      evalPt: (u, v) => {
        const x = side * (0.06 + u * 0.24);
        const y = 0.96 - v * 0.26 - Math.sin(u * Math.PI * 3) * v * 0.04;
        const z = 0.12 - u * 0.10;
        return v3(x, y, z);
      },
      thickFn: () => [0.008, 0.005],
    }));
  }
  parts.push(aquaBody, roseFrame);

  // Right Arm with Webbed Sea-Fin Shield (`KSH_ShieldGroup`) & Left Arm with Golden Barbed Trident (`KSH_WeaponArmGroup`)!
  const shPiv = [0.24, 1.38, 0.02];
  parts.push(...buildBentLimb({
    name: 'KSH_Arm_L',
    upperPts: [[0.24, 1.38, 0.02], [0.30, 1.20, 0.06], [0.28, 1.02, 0.12]],
    lowerPts: [[0.28, 1.02, 0.12], [0.26, 0.88, 0.18], [0.24, 0.78, 0.22]],
    rRoot: 0.062, rMid: 0.054, rEnd: 0.048,
    muscular: 0.8,
    upperMat: aquaPlate,
    lowerMat: indigoHelm,
    groupName: 'KSH_ShieldGroup',
    groupPivot: shPiv,
  }));
  parts.push(buildHand({
    name: 'KSH_Hand_L',
    wrist: [0.24, 0.78, 0.22],
    side: 1, pose: 'claw', scale: 1.06, rot: [-0.4, 0, 0], mat: roseExoskeleton,
    groupName: 'KSH_ShieldGroup',
    groupPivot: shPiv,
  }));

  // Iconic Webbed Sea-Fin Forearm Shield on Right Side of Image (Character's Right/Left)!
  const finShield = buildSculptSheet({
    name: 'KSH_WebbedFinShield',
    segsU: 12, segsV: 18,
    evalPt: (u, v) => {
      const sy = 1.30 - v * 0.72;
      const flare = u * (0.28 + Math.sin(v * Math.PI * 2.5) * 0.05);
      return v3(0.30 + flare, sy, 0.08 - flare * 0.35);
    },
    thickFn: () => [0.008, 0.006],
  }).inGroup('KSH_ShieldGroup', shPiv);
  finShield.materialHint = aquaPlate;
  parts.push(finShield);

  const wPiv = [-0.24, 1.38, 0.02];
  parts.push(...buildBentLimb({
    name: 'KSH_Arm_R',
    upperPts: [[-0.24, 1.38, 0.02], [-0.30, 1.20, 0.08], [-0.28, 1.04, 0.16]],
    lowerPts: [[-0.28, 1.04, 0.16], [-0.28, 0.90, 0.24], [-0.28, 0.80, 0.30]],
    rRoot: 0.062, rMid: 0.054, rEnd: 0.048,
    muscular: 0.8,
    upperMat: aquaPlate,
    lowerMat: indigoHelm,
    groupName: 'KSH_WeaponArmGroup',
    groupPivot: wPiv,
  }));
  parts.push(buildHand({
    name: 'KSH_Hand_R',
    wrist: [-0.28, 0.80, 0.30],
    side: -1, pose: 'grip', scale: 1.08, rot: [-1.1, 0, 0], mat: roseExoskeleton,
    groupName: 'KSH_WeaponArmGroup',
    groupPivot: wPiv,
  }));

  // Golden Barbed Sea-Emperor Halberd/Trident (`KSH_Trident`)!
  const trident = new MeshPart('KSH_GoldenTrident', tridentGold);
  trident.merge(buildLoft({
    pts: [v3(-0.28, 0.24, 0.28), v3(-0.28, 1.98, 0.32)],
    steps: 20, radial: 12, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (_, a) => [Math.cos(a) * 0.018, Math.sin(a) * 0.018],
  }));
  // Tiered serrated golden spearhead!
  for (let b = 0; b < 3; b++) {
    const by = 1.56 + b * 0.15;
    trident.merge(buildHairBlade({
      pts: [v3(-0.28, by, 0.31), v3(-0.28, by + 0.22, 0.32)],
      steps: 8, width: 0.095 - b * 0.018, thickness: 0.018, flutes: 2, ridgeSharp: 0.9, rootTaper: 0.85, refUp: v3(0, 0, 1),
    }));
  }
  // Lower crescent guard!
  trident.merge(buildLoft({
    pts: [v3(-0.38, 0.82, 0.30), v3(-0.28, 0.64, 0.29), v3(-0.18, 0.82, 0.30)],
    steps: 14, radial: 10, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (_, a) => [Math.cos(a) * 0.018, Math.sin(a) * 0.014],
  }));
  trident.inGroup('KSH_WeaponArmGroup', wPiv);
  parts.push(trident);

  // Armored Sea-Knight Legs & Finned Greaves!
  for (const side of [-1, 1]) {
    const hipX = side * 0.115;
    const ankleX = side * 0.175;
    const ankleZ = side > 0 ? 0.03 : -0.03;
    parts.push(...buildBentLimb({
      name: `KSH_Leg_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[hipX, 0.88, 0.0], [hipX * 1.25, 0.66, ankleZ * 0.5 + 0.02], [ankleX * 0.96, 0.46, ankleZ * 0.8 + 0.02]],
      lowerPts: [[ankleX * 0.96, 0.46, ankleZ * 0.8 + 0.02], [ankleX, 0.28, ankleZ], [ankleX, 0.16, ankleZ]],
      rRoot: 0.082, rMid: 0.068, rEnd: 0.054,
      muscular: 0.82,
      upperMat: darkUnder,
      lowerMat: indigoHelm,
    }));
    parts.push(...buildHeroicBoot({
      name: `KSH_Boot_${side > 0 ? 'L' : 'R'}`,
      anklePos: [ankleX, 0.17, ankleZ],
      toeDirYaw: side * -0.15,
      scale: 1.0,
      armored: true,
      mat: aquaPlate,
    }));
  }

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/17444133-base.glb'), parts);
}

// ------------------------------------------------------------
// 2. 30113682 — Judge Man (审判之人)
// ------------------------------------------------------------
function buildJudgeMan() {
  const goldSkin = matFromMaps('JM_GoldTanSkin', makeSkinSet(TEX_DIR, 'jm_skin', {
    base: [208, 162, 78], shadow: [128, 88, 32], warm: [232, 186, 98], rough: 0.46,
  }));
  const whiteBeard = matFromMaps('JM_WhiteHair', makeHairSet(TEX_DIR, 'jm_hair', {
    root: [178, 182, 196], mid: [226, 230, 242], tip: [250, 252, 255], rough: 0.40,
  }));
  const maskNavy = matFromMaps('JM_MaskNavy', makeMetalSet(TEX_DIR, 'jm_navy', {
    base: [32, 42, 118], edge: [88, 108, 212], dark: [12, 16, 56], metallic: 0.82, rough: 0.24,
  }));
  const crownCyan = matFromMaps('JM_CrownCyan', makeMetalSet(TEX_DIR, 'jm_cyan', {
    base: [24, 148, 204], edge: [112, 224, 252], dark: [8, 66, 102], metallic: 0.84, rough: 0.22,
  }));
  const judgeGold = matFromMaps('JM_JudgeGold', makeMetalSet(TEX_DIR, 'jm_gold', {
    base: [232, 204, 48], edge: [255, 248, 152], dark: [128, 102, 14], metallic: 0.88, rough: 0.22,
  }));
  const oliveArmor = matFromMaps('JM_OliveArmor', makeMetalSet(TEX_DIR, 'jm_olive', {
    base: [118, 142, 48], edge: [188, 214, 98], dark: [52, 66, 18], metallic: 0.72, rough: 0.28,
  }));
  const purpleCape = matFromMaps('JM_PurpleCape', makeFabricSet(TEX_DIR, 'jm_cape', {
    base: [128, 48, 148], fold: [56, 16, 68], highlight: [186, 92, 208], rough: 0.50,
  }));
  const clubIron = matFromMaps('JM_SpikedClub', makeMetalSet(TEX_DIR, 'jm_iron', {
    base: [152, 162, 178], edge: [238, 244, 252], dark: [52, 58, 68], metallic: 0.90, rough: 0.22,
  }));
  const fangIvory = matFromMaps('JM_Fangs', makeBoneSet(TEX_DIR, 'jm_fang', {
    base: [244, 246, 250], shadow: [162, 168, 182], rough: 0.28,
  }));

  const parts = [];
  const headPiv = [0, 1.48, 0.02];

  // Stern Fanged Judge Head + Thick Flowing White Hair & Striated Beard + Cyan Crown + Iconic Cross-Arrow Mask!
  const head = new MeshPart('JM_JudgeFace', goldSkin);
  head.merge(buildSculptSphere({
    rx: 0.098, ry: 0.112, rz: 0.105,
    cx: 0, cy: 1.62, cz: 0.05,
    segsU: 30, segsV: 24,
    deform: (x, y, z) => {
      if (z > 0.03 && y < -0.01) z += 0.024; // heavy frowning jaw
      return [x, y, z];
    },
  }));
  // Pointed ears!
  for (const side of [-1, 1]) {
    head.merge(buildLoft({
      pts: [v3(side * 0.092, 1.61, 0.04), v3(side * 0.165, 1.65, 0.02)],
      steps: 6, radial: 10, taperCaps: true, refUp: v3(0, 1, 0),
      profile: (t, a) => [Math.cos(a) * 0.022 * (1 - t * 0.85), Math.sin(a) * 0.026 * (1 - t * 0.85)],
    }));
  }
  head.inGroup('JM_HeadGroup', headPiv);
  parts.push(head);

  // Lower tusks + White Swept-Back Hair & Thick Striated Chin Beard!
  const fangs = new MeshPart('JM_LowerTusks', fangIvory);
  for (const side of [-1, 1]) {
    fangs.merge(buildLoft({
      pts: [v3(side * 0.044, 1.565, 0.152), v3(side * 0.040, 1.605, 0.158)],
      steps: 5, radial: 8, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => [Math.cos(a) * 0.012 * (1 - t * 0.85), Math.sin(a) * 0.010 * (1 - t * 0.85)],
    }));
  }
  fangs.inGroup('JM_HeadGroup', headPiv);
  parts.push(fangs);

  const beardAndHair = new MeshPart('JM_HairAndBeard', whiteBeard);
  // Striated full white beard hanging over collar
  for (let i = -4; i <= 4; i++) {
    const bx = i * 0.018;
    const len = 0.16 - Math.abs(i) * 0.012;
    beardAndHair.merge(buildHairBlade({
      pts: [v3(bx, 1.555, 0.145), v3(bx * 1.08, 1.48, 0.152), v3(bx * 0.95, 1.555 - len, 0.135)],
      steps: 10, width: 0.024, thickness: 0.014, flutes: 2, ridgeSharp: 0.75, rootTaper: 0.85, refUp: v3(0, 0, 1),
    }));
  }
  // Swept-back white hair dome
  beardAndHair.merge(buildSculptSphere({
    rx: 0.105, ry: 0.108, rz: 0.112,
    cx: 0, cy: 1.68, cz: 0.02,
    segsU: 24, segsV: 20,
  }));
  beardAndHair.inGroup('JM_HeadGroup', headPiv);
  parts.push(beardAndHair);

  // Cyan Horned Crown Band + Iconic 4-Way Cross-Arrow Face Mask with Golden Studs!
  const crown = buildSculptSheet({
    name: 'JM_CyanCrown',
    segsU: 24, segsV: 8,
    evalPt: (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.5;
      const horn = Math.pow(Math.abs(u - 0.5) * 2, 2.2) * (1 - v) * 0.08;
      return v3(Math.sin(ang) * 0.115, 1.74 - v * 0.09 + horn, Math.cos(ang) * 0.118 + 0.03);
    },
    thickFn: () => [0.008, 0.006],
  }).inGroup('JM_HeadGroup', headPiv);
  crown.materialHint = crownCyan;

  const crossMask = new MeshPart('JM_CrossArrowMask', maskNavy);
  const maskGold = new MeshPart('JM_MaskGoldStuds', judgeGold);
  // Vertical arrow bar + Horizontal arrow bar standing upright across face!
  crossMask.merge(buildHairBlade({
    pts: [v3(0, 1.55, 0.168), v3(0, 1.66, 0.174), v3(0, 1.79, 0.162)],
    steps: 10, width: 0.048, thickness: 0.010, flutes: 1, rootTaper: 0.85, refUp: v3(0, 0, 1),
  }));
  crossMask.merge(buildHairBlade({
    pts: [v3(-0.145, 1.655, 0.145), v3(0, 1.655, 0.176), v3(0.145, 1.655, 0.145)],
    steps: 12, width: 0.046, thickness: 0.010, flutes: 1, rootTaper: 0.85, refUp: v3(0, 1, 0),
  }));
  // Diagonal inner cross arrows + glowing white judge eyes!
  for (const side of [-1, 1]) {
    crossMask.merge(buildHairBlade({
      pts: [v3(0, 1.66, 0.172), v3(side * 0.075, 1.725, 0.162)],
      steps: 6, width: 0.026, thickness: 0.008, flutes: 1, rootTaper: 0.85, refUp: v3(0, 0, 1),
    }));
    fangs.merge(buildSculptSphere({
      rx: 0.018, ry: 0.008, rz: 0.010,
      cx: side * 0.046, cy: 1.622, cz: 0.158,
      segsU: 10, segsV: 8,
    }));
  }
  for (let s = -2; s <= 2; s++) {
    maskGold.merge(buildSculptSphere({
      rx: 0.009, ry: 0.009, rz: 0.008,
      cx: s * 0.044, cy: 1.655, cz: 0.182 - Math.abs(s) * 0.006,
      segsU: 8, segsV: 8,
    }));
    if (s !== 0) {
      maskGold.merge(buildSculptSphere({
        rx: 0.009, ry: 0.009, rz: 0.008,
        cx: 0, cy: 1.655 + s * 0.040, cz: 0.178,
        segsU: 8, segsV: 8,
      }));
    }
  }
  crossMask.inGroup('JM_HeadGroup', headPiv);
  maskGold.inGroup('JM_HeadGroup', headPiv);
  parts.push(crown, crossMask, maskGold);

  // Heavy Muscular Judge Armor + Studded Golden Gorget Collar + High-Collared Purple Cape!
  parts.push(buildAnatomicalTorso({
    name: 'JM_JudgeTorso',
    pelvisY: 0.88,
    chestY: 1.50,
    shoulderWidth: 0.255,
    waistWidth: 0.160,
    hipWidth: 0.185,
    chestDepth: 0.150,
    neckRadius: 0.068,
    muscular: 0.95,
    leanFwd: 0.03,
    mat: oliveArmor,
  }));

  const gorget = buildLoft({
    name: 'JM_StuddedGoldGorget',
    pts: [v3(0, 1.38, 0.03), v3(0, 1.48, 0.02)],
    steps: 6, radial: 24, taperCaps: false, refUp: v3(0, 0, 1),
    profile: (t, a) => [Math.cos(a) * (0.20 - t * 0.05), Math.sin(a) * (0.165 - t * 0.04)],
  });
  gorget.materialHint = judgeGold;
  parts.push(gorget);

  for (const side of [-1, 1]) {
    const pld = buildSculptSphere({
      name: `JM_Pauldron_${side > 0 ? 'L' : 'R'}`,
      rx: 0.105, ry: 0.095, rz: 0.105,
      cx: side * 0.27, cy: 1.44, cz: 0.01,
      segsU: 20, segsV: 16,
    });
    pld.materialHint = crownCyan;
    parts.push(pld);
  }

  const highCollar = new MeshPart('JM_HighPurpleCollar', purpleCape);
  for (const side of [-1, 1]) {
    highCollar.merge(buildHairBlade({
      pts: [v3(side * 0.12, 1.48, -0.06), v3(side * 0.22, 1.72, -0.10), v3(side * 0.26, 1.92, -0.12)],
      steps: 10, width: 0.095, thickness: 0.012, flutes: 1, rootTaper: 0.85, refUp: v3(0, 0, 1),
    }));
  }
  parts.push(highCollar);
  parts.push(buildFlowingCape({
    name: 'JM_PurpleCape',
    shoulderY: 1.48,
    shoulderWidth: 0.26,
    bottomY: 0.10,
    bottomWidth: 0.58,
    billowBack: 0.26,
    pleats: 7,
    thickness: 0.012,
    mat: purpleCape,
  }));

  // Powerful Golden-Skinned Clawed Arms + Heavy Spiked Iron Judgment Mace (`JM_WeaponArmGroup`)!
  const wPiv = [-0.27, 1.42, 0.01];
  parts.push(...buildBentLimb({
    name: 'JM_Arm_L',
    upperPts: [[0.27, 1.42, 0.01], [0.34, 1.24, 0.08], [0.30, 1.08, 0.20]],
    lowerPts: [[0.30, 1.08, 0.20], [0.26, 1.06, 0.30], [0.20, 1.10, 0.36]],
    rRoot: 0.078, rMid: 0.068, rEnd: 0.058,
    muscular: 0.95,
    upperMat: goldSkin,
  }));
  parts.push(buildHand({
    name: 'JM_Fist_L',
    wrist: [0.20, 1.10, 0.36],
    side: 1, pose: 'fist', scale: 1.18, rot: [-0.9, -0.2, 0], mat: goldSkin,
  }));

  parts.push(...buildBentLimb({
    name: 'JM_Arm_R',
    upperPts: [[-0.27, 1.42, 0.01], [-0.35, 1.24, 0.08], [-0.32, 1.08, 0.20]],
    lowerPts: [[-0.32, 1.08, 0.20], [-0.30, 1.06, 0.30], [-0.26, 1.12, 0.38]],
    rRoot: 0.078, rMid: 0.068, rEnd: 0.058,
    muscular: 0.95,
    upperMat: goldSkin,
    groupName: 'JM_WeaponArmGroup',
    groupPivot: wPiv,
  }));
  parts.push(buildHand({
    name: 'JM_Hand_R',
    wrist: [-0.26, 1.12, 0.38],
    side: -1, pose: 'grip', scale: 1.18, rot: [-1.1, 0.1, 0], mat: goldSkin,
    groupName: 'JM_WeaponArmGroup',
    groupPivot: wPiv,
  }));

  // Colossal Spiked Steel Judgment Club / Kanabo (`JM_JudgmentClub`)!
  const club = new MeshPart('JM_SpikedJudgmentClub', clubIron);
  club.merge(buildLoft({
    pts: [v3(-0.24, 0.92, 0.36), v3(-0.28, 1.32, 0.42), v3(-0.34, 1.92, 0.50)],
    steps: 22, radial: 16, taperCaps: true, refUp: v3(1, 0, 0),
    profile: (t, a) => {
      const r = t < 0.3 ? 0.026 : 0.045 + Math.sin((t - 0.3) / 0.7 * Math.PI * 0.88) * 0.068;
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
  }));
  // Rings of iron spikes around the heavy mace head!
  for (let row = 0; row < 3; row++) {
    const t = 0.48 + row * 0.18;
    const cx = -0.24 - t * 0.10;
    const cy = 0.92 + t * 1.00;
    const cz = 0.36 + t * 0.14;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + row * 0.5;
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      club.merge(buildLoft({
        pts: [v3(cx + dx * 0.08, cy, cz + dz * 0.08), v3(cx + dx * 0.16, cy + 0.02, cz + dz * 0.16)],
        steps: 5, radial: 8, taperCaps: true, refUp: v3(0, 1, 0),
        profile: (s, pa) => [Math.cos(pa) * 0.020 * (1 - s * 0.9), Math.sin(pa) * 0.020 * (1 - s * 0.9)],
      }));
    }
  }
  club.inGroup('JM_WeaponArmGroup', wPiv);
  parts.push(club);

  // Heavy Armored Judge Greaves & Boots!
  for (const side of [-1, 1]) {
    const hipX = side * 0.130;
    const ankleX = side * 0.195;
    const ankleZ = side > 0 ? 0.03 : -0.03;
    parts.push(...buildBentLimb({
      name: `JM_Leg_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[hipX, 0.90, 0.0], [hipX * 1.25, 0.68, ankleZ * 0.5 + 0.02], [ankleX * 0.96, 0.48, ankleZ * 0.8 + 0.02]],
      lowerPts: [[ankleX * 0.96, 0.48, ankleZ * 0.8 + 0.02], [ankleX, 0.28, ankleZ], [ankleX, 0.16, ankleZ]],
      rRoot: 0.092, rMid: 0.076, rEnd: 0.062,
      muscular: 0.9,
      upperMat: oliveArmor,
      lowerMat: crownCyan,
    }));
    parts.push(...buildHeroicBoot({
      name: `JM_Boot_${side > 0 ? 'L' : 'R'}`,
      anklePos: [ankleX, 0.18, ankleZ],
      toeDirYaw: side * -0.15,
      scale: 1.06,
      armored: true,
      mat: judgeGold,
    }));
  }

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/30113682-base.glb'), parts);
}

// ------------------------------------------------------------
// 3. 6007213 — Armored Lizard (装甲蜥蜴 — Official Art 15480588!)
// ------------------------------------------------------------
function buildArmoredLizard() {
  const cobaltPlate = matFromMaps('AL_CobaltCarapace', makeScaleSet(TEX_DIR, 'al_cobalt', {
    base: [52, 92, 198], highlight: [142, 188, 255], crevasse: [16, 28, 86], metallic: 0.68, rough: 0.26,
  }));
  const emeraldThroat = matFromMaps('AL_EmeraldUnderbelly', makeScaleSet(TEX_DIR, 'al_emerald', {
    base: [52, 198, 96], highlight: [162, 246, 152], crevasse: [16, 88, 38], metallic: 0.18, rough: 0.44,
  }));
  const steelClaw = matFromMaps('AL_SilverTalons', makeMetalSet(TEX_DIR, 'al_claw', {
    base: [226, 234, 246], edge: [255, 255, 255], dark: [86, 96, 114], metallic: 0.92, rough: 0.18,
  }));
  const crimsonEye = matFromMaps('AL_RedReptileEye', makeCrystalSet(TEX_DIR, 'al_eye', {
    base: [238, 36, 32], core: [255, 168, 132], rim: [108, 8, 10],
  }), { emissiveFactor: [0.85, 0.16, 0.12] });

  const parts = [];

  // Bipedal Muscular Cobalt-Armored Raptor Torso + Emerald Throat Neck + Segmented Dorsal Neck Plates!
  parts.push(buildAnatomicalTorso({
    name: 'AL_ArmoredCarapaceTorso',
    pelvisY: 0.78,
    chestY: 1.38,
    shoulderWidth: 0.215,
    waistWidth: 0.135,
    hipWidth: 0.175,
    chestDepth: 0.145,
    neckRadius: 0.068,
    muscular: 0.95,
    leanFwd: 0.10,
    mat: cobaltPlate,
  }));

  // Emerald-Green Striated Reptile Throat + Segmented Cobalt Dorsal Neck Armor!
  const headPiv = [0, 1.38, 0.08];
  const throat = buildLoft({
    name: 'AL_EmeraldThroat',
    pts: [v3(0, 1.34, 0.08), v3(0, 1.52, 0.14), v3(0, 1.66, 0.18)],
    steps: 14, radial: 20, taperCaps: false, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const rib = 1 + Math.sin(t * Math.PI * 12) * 0.05;
      return [Math.cos(a) * (0.068 - t * 0.010) * rib, Math.sin(a) * (0.072 - t * 0.010)];
    },
  }).inGroup('AL_HeadGroup', headPiv);
  throat.materialHint = emeraldThroat;

  const neckArmor = new MeshPart('AL_CobaltNeckPlates', cobaltPlate);
  // Collar orb + 3 overlapping dorsal neck plates!
  neckArmor.merge(buildSculptSphere({ rx: 0.036, ry: 0.036, rz: 0.032, cx: 0, cy: 1.36, cz: 0.21, segsU: 14, segsV: 12 }));
  for (let k = 0; k < 3; k++) {
    const ny = 1.42 + k * 0.085;
    const nz = 0.04 + k * 0.03;
    neckArmor.merge(buildSculptSheet({
      segsU: 14, segsV: 8,
      evalPt: (u, v) => {
        const ang = Math.PI + (u - 0.5) * Math.PI * 1.15;
        return v3(Math.sin(ang) * 0.082, ny - v * 0.07, Math.cos(ang) * 0.085 + nz + 0.08);
      },
      thickFn: () => [0.012, 0.006],
    }));
  }
  neckArmor.inGroup('AL_HeadGroup', headPiv);
  parts.push(throat, neckArmor);

  // Sleek Ferocious Cobalt Raptor Head (`AL_HeadGroup`) + 3 Swept Back Spikes + Roaring Fanged Jaw (`AL_JawGroup`)!
  const skull = new MeshPart('AL_RaptorSkull', cobaltPlate);
  skull.merge(buildLoft({
    pts: [v3(0, 1.68, 0.12), v3(0, 1.71, 0.28), v3(0, 1.67, 0.46)],
    steps: 16, radial: 20, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (t, a) => {
      const rx = 0.095 * (1 - t * 0.56);
      const ry = (0.072 * (1 - t * 0.48)) * (Math.sin(a) < 0 ? 0.35 : 1.0);
      return [Math.cos(a) * rx, Math.sin(a) * ry];
    },
  }));
  // 3 pairs of swept-back cranial spikes!
  for (const side of [-1, 1]) {
    for (let s = 0; s < 3; s++) {
      const sy = 1.72 - s * 0.042;
      skull.merge(buildLoft({
        pts: [v3(side * 0.068, sy, 0.14 - s * 0.02), v3(side * 0.145, sy + 0.03 - s * 0.02, -0.02 - s * 0.03)],
        steps: 8, radial: 10, taperCaps: true, refUp: v3(0, 1, 0),
        profile: (t, a) => [Math.cos(a) * 0.024 * (1 - t * 0.9), Math.sin(a) * 0.018 * (1 - t * 0.9)],
      }));
    }
  }
  skull.inGroup('AL_HeadGroup', headPiv);
  parts.push(skull);

  const upperTeeth = new MeshPart('AL_UpperFangs', steelClaw);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const tz = 0.22 + k * 0.048;
      const tx = side * (0.072 - k * 0.008);
      upperTeeth.merge(buildLoft({
        pts: [v3(tx, 1.66, tz), v3(tx, 1.615, tz + 0.006)],
        steps: 4, radial: 6, taperCaps: true, refUp: v3(0, 0, 1),
        profile: (t, a) => [Math.cos(a) * 0.008 * (1 - t * 0.9), Math.sin(a) * 0.008 * (1 - t * 0.9)],
      }));
    }
  }
  upperTeeth.inGroup('AL_HeadGroup', headPiv);

  const eyes = new MeshPart('AL_ReptileEyes', crimsonEye);
  for (const side of [-1, 1]) {
    eyes.merge(buildSculptSphere({
      rx: 0.018, ry: 0.012, rz: 0.018,
      cx: side * 0.068, cy: 1.715, cz: 0.24,
      segsU: 12, segsV: 10,
    }));
  }
  eyes.inGroup('AL_HeadGroup', headPiv);
  parts.push(upperTeeth, eyes);

  // Articulated Roaring Lower Jaw (`AL_JawGroup`)!
  const jawPiv = [0, 1.62, 0.16];
  const jaw = buildLoft({
    name: 'AL_LowerJaw',
    pts: [v3(0, 1.62, 0.16), v3(0, 1.54, 0.29), v3(0, 1.50, 0.42)],
    steps: 12, radial: 16, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (t, a) => {
      const rx = 0.076 * (1 - t * 0.55);
      const ry = 0.042 * (1 - t * 0.45);
      return [Math.cos(a) * rx, Math.sin(a) * ry];
    },
  }).inGroup('AL_JawGroup', jawPiv);
  jaw.materialHint = cobaltPlate;

  const lowerTeeth = new MeshPart('AL_LowerFangs', steelClaw);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const tz = 0.22 + k * 0.046;
      const ty = 1.58 - k * 0.018;
      const tx = side * (0.058 - k * 0.007);
      lowerTeeth.merge(buildLoft({
        pts: [v3(tx, ty, tz), v3(tx, ty + 0.036, tz + 0.005)],
        steps: 4, radial: 6, taperCaps: true, refUp: v3(0, 0, 1),
        profile: (t, a) => [Math.cos(a) * 0.007 * (1 - t * 0.9), Math.sin(a) * 0.007 * (1 - t * 0.9)],
      }));
    }
  }
  lowerTeeth.inGroup('AL_JawGroup', jawPiv);
  parts.push(jaw, lowerTeeth);

  // Rounded Cobalt Shoulder Pauldrons + Raptor Slash Arms with Huge Silver Wrist/Knuckle Talons (`AL_WeaponArmGroup`)!
  const wPiv = [-0.23, 1.34, 0.06];
  for (const side of [-1, 1]) {
    const isRight = side < 0;
    const pld = buildSculptSphere({
      name: `AL_ShoulderDome_${side > 0 ? 'L' : 'R'}`,
      rx: 0.105, ry: 0.105, rz: 0.105,
      cx: side * 0.24, cy: 1.38, cz: 0.06,
      segsU: 20, segsV: 16,
    });
    pld.materialHint = cobaltPlate;
    parts.push(pld);

    const wrist = [side * 0.26, 1.28, 0.36];
    parts.push(...buildBentLimb({
      name: `AL_Arm_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[side * 0.24, 1.34, 0.06], [side * 0.32, 1.18, 0.14], [side * 0.30, 1.14, 0.24]],
      lowerPts: [[side * 0.30, 1.14, 0.24], [side * 0.28, 1.20, 0.30], wrist],
      rRoot: 0.065, rMid: 0.056, rEnd: 0.048,
      muscular: 0.9,
      upperMat: cobaltPlate,
      groupName: isRight ? 'AL_WeaponArmGroup' : undefined,
      groupPivot: isRight ? wPiv : undefined,
    }));

    // 3 Giant Razor-Sharp Silver Raptor Hand Claws + Wrist Spike!
    const talons = new MeshPart(`AL_Talons_${side > 0 ? 'L' : 'R'}`, steelClaw);
    for (let c = -1; c <= 1; c++) {
      talons.merge(buildLoft({
        pts: [
          v3(wrist[0] + c * 0.028, wrist[1] + 0.02, wrist[2]),
          v3(wrist[0] + c * 0.036, wrist[1] + 0.12, wrist[2] + 0.12),
        ],
        steps: 8, radial: 8, taperCaps: true, refUp: v3(0, 1, 0),
        profile: (t, a) => [Math.cos(a) * 0.018 * (1 - t * 0.9), Math.sin(a) * 0.024 * (1 - t * 0.9)],
      }));
    }
    // Iconic silver wrist spur spike from the card art!
    talons.merge(buildLoft({
      pts: [v3(wrist[0] + side * 0.03, wrist[1] - 0.04, wrist[2] - 0.02), v3(wrist[0] + side * 0.08, wrist[1] - 0.12, wrist[2] + 0.04)],
      steps: 6, radial: 8, taperCaps: true, refUp: v3(0, 1, 0),
      profile: (t, a) => [Math.cos(a) * 0.020 * (1 - t * 0.9), Math.sin(a) * 0.016 * (1 - t * 0.9)],
    }));
    if (isRight) talons.inGroup('AL_WeaponArmGroup', wPiv);
    parts.push(talons);
  }

  // Digitigrade Raptor Legs & Clawed Saurian Feet + Long Segmented Cobalt Lizard Tail (`AL_TailGroup`)!
  for (const side of [-1, 1]) {
    const hipX = side * 0.145;
    const ankleX = side * 0.205;
    parts.push(...buildBentLimb({
      name: `AL_Leg_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[hipX, 0.82, 0.0], [hipX * 1.35, 0.56, 0.14], [ankleX, 0.36, -0.04]],
      lowerPts: [[ankleX, 0.36, -0.04], [ankleX, 0.22, 0.02], [ankleX, 0.12, 0.08]],
      rRoot: 0.095, rMid: 0.075, rEnd: 0.056,
      muscular: 0.95,
      upperMat: cobaltPlate,
    }));
    parts.push(...buildClawFoot({
      name: `AL_Foot_${side > 0 ? 'L' : 'R'}`,
      anklePos: [ankleX, 0.12, 0.08],
      yaw: side * -0.15,
      scale: 1.08,
      skinMat: cobaltPlate,
      clawMat: steelClaw,
    }));
  }

  const tailPiv = [0, 0.76, -0.14];
  const tail = buildLoft({
    name: 'AL_SegmentedTail',
    pts: [
      v3(0, 0.76, -0.14),
      v3(0.06, 0.50, -0.48),
      v3(0.14, 0.26, -0.82),
      v3(0.04, 0.18, -1.14),
    ],
    steps: 24, radial: 18, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (t, a) => {
      const seg = 1 + Math.sin(t * Math.PI * 16) * 0.08;
      const r = (0.125 * Math.pow(Math.max(0.04, 1 - t), 0.78)) * seg;
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
  }).inGroup('AL_TailGroup', tailPiv);
  tail.materialHint = cobaltPlate;
  parts.push(tail);

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/6007213-base.glb'), parts);
}

console.log('1/3 Building Kaiser Sea Horse (17444133)...');
console.log(buildKaiserSeaHorse().bytes, 'bytes');
console.log('2/3 Building Judge Man (30113682)...');
console.log(buildJudgeMan().bytes, 'bytes');
console.log('3/3 Building Armored Lizard (6007213)...');
console.log(buildArmoredLizard().bytes, 'bytes');
