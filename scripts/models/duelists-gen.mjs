// ============================================================
// Battle City Iconic Duelists Generator (v2 Official Art Edition)
//  1. Yami Yugi (武藤游戏 / 暗游戏) -> assets/models/duelist-yugi-base.glb
//  2. Seto Kaiba (海马濑人)         -> assets/models/duelist-kaiba-base.glb
// ============================================================
import path from 'node:path';
import {
  MeshPart, v3, smoothstep,
  buildLoft, buildSculptSphere, buildHairBlade, buildSculptSheet, writeGLB,
} from './mesh-kit.mjs';
import {
  makeSkinSet, makeEyeSet, makeHairSet, makeMetalSet, makeFabricSet, makeCrystalSet, matFromMaps,
} from './pbr-lib.mjs';
import {
  groundParts, buildAnimeHead, buildAnatomicalTorso,
  buildBentLimb, buildHand, buildHeroicBoot, buildFlowingCape, buildDuelDisk,
} from './char-lib.mjs';

const ROOT = '/Users/meitianwang/workspace/gameking';
const TEX_DIR = path.join(ROOT, 'assets/models/tex/duelists');

function buildYamiYugi() {
  const skin = matFromMaps('Yugi_Skin', makeSkinSet(TEX_DIR, 'yugi_skin', {
    base: [242, 204, 174], shadow: [198, 146, 116], warm: [248, 176, 152], rough: 0.48,
  }));
  const eye = matFromMaps('Yugi_Eye', makeEyeSet(TEX_DIR, 'yugi_eye', {
    irisOuter: [86, 26, 138], irisInner: [196, 98, 245], pupil: [16, 8, 28],
  }));
  const hairBlackCrimson = matFromMaps('Yugi_HairCrimson', makeHairSet(TEX_DIR, 'yugi_hair_crimson', {
    root: [14, 10, 22], mid: [44, 14, 38], tip: [186, 28, 76], rough: 0.34,
  }));
  const hairCoreBlack = matFromMaps('Yugi_HairBlack', makeHairSet(TEX_DIR, 'yugi_hair_black', {
    root: [12, 10, 18], mid: [20, 16, 30], tip: [56, 22, 48], rough: 0.38,
  }));
  const hairGold = matFromMaps('Yugi_HairGold', makeHairSet(TEX_DIR, 'yugi_hair_gold', {
    root: [196, 146, 32], mid: [242, 204, 62], tip: [255, 236, 124], rough: 0.32, metallic: 0.12,
  }));
  const blueUniform = matFromMaps('Yugi_UniformBlue', makeFabricSet(TEX_DIR, 'yugi_blue', {
    base: [32, 46, 118], fold: [16, 22, 68], highlight: [64, 86, 172], rough: 0.62,
  }));
  const blackLeather = matFromMaps('Yugi_BlackLeather', makeFabricSet(TEX_DIR, 'yugi_black_leather', {
    base: [24, 24, 32], fold: [10, 10, 16], highlight: [58, 58, 74], leather: true, rough: 0.38,
  }));
  const goldPuzzle = matFromMaps('Yugi_Gold', makeMetalSet(TEX_DIR, 'yugi_gold', {
    base: [244, 198, 64], edge: [255, 242, 162], dark: [152, 106, 26], metallic: 0.90, rough: 0.18,
  }));
  const silverMetal = matFromMaps('Yugi_Silver', makeMetalSet(TEX_DIR, 'yugi_silver', {
    base: [208, 216, 230], edge: [248, 250, 255], dark: [104, 112, 132], metallic: 0.88, rough: 0.24,
  }));
  const diskWhite = matFromMaps('Disk_Pearl', makeMetalSet(TEX_DIR, 'disk_pearl', {
    base: [228, 234, 246], edge: [255, 255, 255], dark: [146, 156, 178], metallic: 0.65, rough: 0.26,
  }));
  const diskRed = matFromMaps('Disk_Ruby', makeMetalSet(TEX_DIR, 'disk_ruby', {
    base: [204, 32, 52], edge: [255, 110, 124], dark: [98, 12, 24], metallic: 0.72, rough: 0.22,
  }));
  const diskGlow = matFromMaps('Disk_CyanGlow', makeCrystalSet(TEX_DIR, 'disk_cyan', {
    base: [56, 168, 255], core: [200, 244, 255], rim: [18, 68, 148],
  }), { emissiveFactor: [0.55, 0.85, 1.0] });

  const parts = [];

  // 1. Lean Chiseled Pharaoh Head + Proportional Neck
  const headPivot = [0, 1.415, 0.008];
  parts.push(...buildAnimeHead({
    prefix: 'Yugi',
    headGroup: 'Yugi_HeadGroup',
    neckBase: headPivot,
    headCenter: [0, 1.545, 0.018],
    scale: 0.96,
    expression: 'smirk',
    skinMat: skin,
    eyeMat: eye,
    browMat: hairCoreBlack,
  }));

  // 1b. Cranial Black Widow's-Peak Hair Cap (covers upper forehead cleanly!)
  const scalp = buildSculptSphere({
    name: 'Yugi_HairScalp',
    rx: 0.088, ry: 0.106, rz: 0.100,
    cx: 0, cy: 1.568, cz: 0.002,
    segsU: 36, segsV: 26,
    deform: (x, y, z) => {
      if (z > 0.015 && y < 0.026) {
        const cut = smoothstep(0.026, -0.04, y) * smoothstep(0.015, 0.06, z);
        z -= cut * 0.046;
      }
      return [x, y, z];
    },
  }).inGroup('Yugi_HeadGroup', headPivot);
  scalp.materialHint = hairCoreBlack;
  parts.push(scalp);

  // 1c. 10 Multi-Layered Crimson-Edged Star Spikes (roots buried cleanly inside scalp!)
  const spikeSpecs = [
    { pts: [v3(0, 1.59, -0.02), v3(0.0, 1.78, -0.05), v3(0.0, 1.97, -0.09)], w: 0.082, th: 0.044, ref: v3(0, 0, 1) },
    { pts: [v3(0.03, 1.58, -0.01), v3(0.18, 1.73, -0.04), v3(0.35, 1.86, -0.08)], w: 0.080, th: 0.042, ref: v3(0, 0, 1) },
    { pts: [v3(-0.03, 1.58, -0.01), v3(-0.18, 1.73, -0.04), v3(-0.35, 1.86, -0.08)], w: 0.080, th: 0.042, ref: v3(0, 0, 1) },
    { pts: [v3(0.04, 1.55, -0.01), v3(0.21, 1.59, -0.04), v3(0.38, 1.61, -0.09)], w: 0.074, th: 0.038, ref: v3(0, 1, 0) },
    { pts: [v3(-0.04, 1.55, -0.01), v3(-0.21, 1.59, -0.04), v3(-0.38, 1.61, -0.09)], w: 0.074, th: 0.038, ref: v3(0, 1, 0) },
    { pts: [v3(0.04, 1.50, -0.02), v3(0.17, 1.46, -0.06), v3(0.29, 1.41, -0.10)], w: 0.064, th: 0.034, ref: v3(0, 1, 0) },
    { pts: [v3(-0.04, 1.50, -0.02), v3(-0.17, 1.46, -0.06), v3(-0.29, 1.41, -0.10)], w: 0.064, th: 0.034, ref: v3(0, 1, 0) },
    { pts: [v3(0.03, 1.57, -0.04), v3(0.12, 1.65, -0.17), v3(0.19, 1.71, -0.27)], w: 0.068, th: 0.036, ref: v3(0, 1, 0) },
    { pts: [v3(-0.03, 1.57, -0.04), v3(-0.12, 1.65, -0.17), v3(-0.19, 1.71, -0.27)], w: 0.068, th: 0.036, ref: v3(0, 1, 0) },
    { pts: [v3(0.0, 1.51, -0.05), v3(0.0, 1.44, -0.16), v3(0.0, 1.37, -0.24)], w: 0.068, th: 0.034, ref: v3(1, 0, 0) },
  ];
  const crimsonSpikes = new MeshPart('Yugi_StarSpikes', hairBlackCrimson);
  for (const s of spikeSpecs) {
    crimsonSpikes.merge(buildHairBlade({
      pts: s.pts, steps: 20, width: s.w, thickness: s.th, flutes: 3, ridgeSharp: 0.74, rootTaper: 0.55, refUp: s.ref,
    }));
  }
  crimsonSpikes.inGroup('Yugi_HeadGroup', headPivot);
  parts.push(crimsonSpikes);

  // 1d. Official-Art Golden Lightning Bangs & Swept-Up Pharaoh Blond Horns (emerging from dark hairline — ZERO yellow egg!)
  const goldLocks = new MeshPart('Yugi_GoldBangs', hairGold);
  const goldSpecs = [
    // Two iconic Yami Yugi upward-sweeping lightning blond horn-locks (originating deep inside black crown!)
    { pts: [v3(0.018, 1.615, 0.035), v3(0.098, 1.715, 0.088), v3(0.190, 1.835, 0.065)], w: 0.034, th: 0.014, ref: v3(0, 0, 1) },
    { pts: [v3(-0.018, 1.615, 0.035), v3(-0.098, 1.715, 0.088), v3(-0.190, 1.835, 0.065)], w: 0.034, th: 0.014, ref: v3(0, 0, 1) },
    // Secondary upper-side blond lightning spikes
    { pts: [v3(0.042, 1.602, 0.038), v3(0.128, 1.652, 0.072), v3(0.205, 1.688, 0.045)], w: 0.024, th: 0.012, ref: v3(0, 1, 0) },
    { pts: [v3(-0.042, 1.602, 0.038), v3(-0.128, 1.652, 0.072), v3(-0.205, 1.688, 0.045)], w: 0.024, th: 0.012, ref: v3(0, 1, 0) },
    // Cheek-framing crooked blond side locks (framing angular jawline cleanly outside eyes!)
    { pts: [v3(0.046, 1.612, 0.052), v3(0.080, 1.540, 0.090), v3(0.070, 1.465, 0.082), v3(0.078, 1.395, 0.068)], w: 0.028, th: 0.011, ref: v3(0, 0, 1) },
    { pts: [v3(-0.046, 1.612, 0.052), v3(-0.080, 1.540, 0.090), v3(-0.070, 1.465, 0.082), v3(-0.078, 1.395, 0.068)], w: 0.028, th: 0.011, ref: v3(0, 0, 1) },
    // Layered central lightning bangs sweeping across upper forehead above amethyst eyes!
    { pts: [v3(0.0, 1.628, 0.048), v3(0.008, 1.596, 0.104), v3(-0.006, 1.564, 0.112)], w: 0.026, th: 0.009, ref: v3(0, 0, 1) },
    { pts: [v3(0.028, 1.622, 0.046), v3(0.042, 1.592, 0.098), v3(0.048, 1.564, 0.100)], w: 0.022, th: 0.008, ref: v3(0, 0, 1) },
    { pts: [v3(-0.028, 1.622, 0.046), v3(-0.042, 1.592, 0.098), v3(-0.048, 1.564, 0.100)], w: 0.022, th: 0.008, ref: v3(0, 0, 1) },
  ];
  for (const g of goldSpecs) {
    goldLocks.merge(buildHairBlade({
      pts: g.pts, steps: 18, width: g.w, thickness: g.th, flutes: 2, ridgeSharp: 0.78, rootTaper: 0.20, refUp: g.ref,
    }));
  }
  goldLocks.inGroup('Yugi_HeadGroup', headPivot);
  parts.push(goldLocks);

  // 2. Fitted Sleeveless Black Leather Vest + Clean Leather Choker + Silver Buckle
  parts.push(buildAnatomicalTorso({
    name: 'Yugi_BlackVest',
    pelvisY: 0.84,
    chestY: 1.41,
    shoulderWidth: 0.182,
    waistWidth: 0.112,
    hipWidth: 0.132,
    chestDepth: 0.098,
    neckRadius: 0.042,
    muscular: 0.45,
    leanFwd: 0.015,
    mat: blackLeather,
  }));

  const choker = buildLoft({
    name: 'Yugi_CollarChoker',
    pts: [v3(0, 1.418, 0.008), v3(0, 1.442, 0.009)],
    steps: 6, radial: 24, taperCaps: false, refUp: v3(0, 0, 1),
    profile: (t, a) => [Math.cos(a) * 0.052, Math.sin(a) * 0.054],
  });
  choker.materialHint = blackLeather;
  parts.push(choker);

  // 3. Millennium Puzzle + Silver Neck Chain
  const puzzle = new MeshPart('Yugi_MillenniumPuzzle', goldPuzzle);
  const px = 0, pyTop = 1.275, pyApex = 1.150, pz = 0.142, hw = 0.058;
  const cTL = puzzle.addVert(px - hw, pyTop, pz - hw, 0, 0);
  const cTR = puzzle.addVert(px + hw, pyTop, pz - hw, 1, 0);
  const cFR = puzzle.addVert(px + hw, pyTop, pz + hw, 1, 1);
  const cFL = puzzle.addVert(px - hw, pyTop, pz + hw, 0, 1);
  const vApex = puzzle.addVert(px, pyApex, pz, 0.5, 0.5);
  puzzle.addQuad(cTL, cFL, cFR, cTR);
  puzzle.addTri(cFL, vApex, cFR);
  puzzle.addTri(cFR, vApex, cTR);
  puzzle.addTri(cTR, vApex, cTL);
  puzzle.addTri(cTL, vApex, cFL);
  // Raised Eye of Wdjat circular emblem on front face + top suspension ring
  puzzle.merge(buildSculptSphere({
    rx: 0.018, ry: 0.014, rz: 0.006,
    cx: 0, cy: 1.232, cz: pz + hw * 0.65,
    segsU: 14, segsV: 10,
  }));
  puzzle.merge(buildLoft({
    pts: [v3(0, pyTop, pz), v3(0, pyTop + 0.026, pz)],
    steps: 8, radial: 12, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (t, a) => [Math.cos(a) * 0.011, Math.sin(a) * 0.011],
  }));
  puzzle.ensureOutward().splitCreases(40);
  parts.push(puzzle);

  const chain = buildLoft({
    name: 'Yugi_PuzzleChain',
    pts: [
      v3(0, 1.42, -0.048),
      v3(0.062, 1.38, 0.025),
      v3(0.030, 1.30, 0.128),
      v3(0, 1.292, pz),
      v3(-0.030, 1.30, 0.128),
      v3(-0.062, 1.38, 0.025),
      v3(0, 1.42, -0.048),
    ],
    steps: 28, radial: 10, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (t, a) => [Math.cos(a) * 0.005, Math.sin(a) * 0.005],
  });
  chain.materialHint = silverMetal;
  parts.push(chain);

  // 4. Domino High Royal-Blue Uniform Jacket Draped Over Shoulders as Pharaoh Cape!
  parts.push(buildFlowingCape({
    name: 'Yugi_ShoulderJacketCape',
    neckY: 1.40,
    bottomY: 0.72,
    topHalfW: 0.205,
    botHalfW: 0.44,
    topZ: -0.035,
    botZ: -0.25,
    pleats: 5,
    billow: 0.055,
    mat: blueUniform,
  }));

  const collar = buildSculptSheet({
    name: 'Yugi_JacketCollar',
    segsU: 28, segsV: 12,
    evalPt: (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.32;
      const rad = 0.088 + v * 0.026;
      const y = 1.485 - v * 0.10;
      return v3(Math.sin(ang) * rad, y, -Math.cos(ang) * rad + 0.004);
    },
    thickFn: () => [0.007, 0.007],
  });
  collar.materialHint = blueUniform;
  parts.push(collar);

  for (const side of [-1, 1]) {
    const emptySleeve = buildLoft({
      name: `Yugi_DrapedSleeve_${side > 0 ? 'L' : 'R'}`,
      pts: [
        v3(side * 0.20, 1.37, -0.045),
        v3(side * 0.28, 1.15, -0.13),
        v3(side * 0.34, 0.89, -0.21),
      ],
      steps: 18, radial: 18, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => [Math.cos(a) * (0.044 - 0.006 * t), Math.sin(a) * (0.030 - 0.004 * t)],
    });
    emptySleeve.materialHint = blueUniform;
    parts.push(emptySleeve);
  }

  // 5. Continuous Toned Arms + Black Studded Wristbands + Duel Disk on Left Arm (+X)
  parts.push(...buildBentLimb({
    name: 'Yugi_Arm_L',
    upperPts: [[0.175, 1.34, 0.0], [0.228, 1.20, 0.03], [0.255, 1.07, 0.07]],
    lowerPts: [[0.255, 1.07, 0.07], [0.238, 1.04, 0.16], [0.200, 1.03, 0.24]],
    rRoot: 0.043, rMid: 0.036, rEnd: 0.029,
    muscular: 0.45,
    upperMat: skin,
  }));
  parts.push(buildHand({
    name: 'Yugi_Hand_L',
    wrist: [0.200, 1.03, 0.24],
    side: 1, pose: 'grip', scale: 0.86, rot: [-1.2, -0.3, 0], mat: skin,
  }));

  parts.push(...buildBentLimb({
    name: 'Yugi_Arm_R',
    upperPts: [[-0.175, 1.34, 0.0], [-0.235, 1.21, 0.04], [-0.265, 1.08, 0.10]],
    lowerPts: [[-0.265, 1.08, 0.10], [-0.255, 0.98, 0.20], [-0.228, 0.92, 0.28]],
    rRoot: 0.043, rMid: 0.036, rEnd: 0.029,
    muscular: 0.45,
    upperMat: skin,
    groupName: 'Yugi_WeaponArmGroup',
    groupPivot: [-0.175, 1.34, 0.0],
  }));
  parts.push(buildHand({
    name: 'Yugi_Hand_R',
    wrist: [-0.228, 0.92, 0.28],
    side: -1, pose: 'point', scale: 0.86, rot: [-1.1, 0.2, 0], mat: skin,
    groupName: 'Yugi_WeaponArmGroup',
    groupPivot: [-0.175, 1.34, 0.0],
  }));

  parts.push(...buildDuelDisk({
    prefix: 'Yugi',
    mount: [0.232, 1.055, 0.175],
    yaw: -0.38, pitch: 0.12, roll: -0.18,
    scale: 0.90,
    bodyMat: diskWhite, trimMat: silverMetal, orbMat: diskRed, glowMat: diskGlow,
  }));

  // 6. Snug Double Studded Waist Belt + Seamless Domino High Trousers + Grounded Black Shoes
  const belt = buildLoft({
    name: 'Yugi_StuddedBelt',
    pts: [v3(0, 0.885, 0.0), v3(0, 0.922, 0.0)],
    steps: 6, radial: 28, taperCaps: false, refUp: v3(1, 0, 0),
    profile: (t, a) => [Math.cos(a) * 0.135, Math.sin(a) * 0.092],
  });
  belt.materialHint = silverMetal;
  parts.push(belt);

  // Pelvis trouser bridge (prevents crotch gap)
  const hipBridge = buildSculptSphere({
    name: 'Yugi_TrouserHip',
    rx: 0.132, ry: 0.078, rz: 0.090,
    cx: 0, cy: 0.855, cz: -0.004,
    segsU: 22, segsV: 16,
  });
  hipBridge.materialHint = blueUniform;
  parts.push(hipBridge);

  for (const side of [-1, 1]) {
    const hipX = side * 0.088;
    const ankleX = side * 0.118;
    const ankleZ = side > 0 ? 0.030 : -0.022;
    parts.push(...buildBentLimb({
      name: `Yugi_Trouser_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[hipX, 0.86, 0.0], [hipX * 1.12, 0.66, ankleZ * 0.5 + 0.012], [ankleX * 0.96, 0.47, ankleZ * 0.7 + 0.016]],
      lowerPts: [[ankleX * 0.96, 0.47, ankleZ * 0.7 + 0.016], [ankleX, 0.28, ankleZ * 0.9], [ankleX, 0.12, ankleZ]],
      rRoot: 0.068, rMid: 0.055, rEnd: 0.048,
      muscular: 0.25,
      upperMat: blueUniform,
    }));
    parts.push(...buildHeroicBoot({
      name: `Yugi_Shoe_${side > 0 ? 'L' : 'R'}`,
      anklePos: [ankleX, 0.14, ankleZ],
      toeDirYaw: side * -0.10,
      scale: 0.86,
      cuffFlare: 0.006,
      mat: blackLeather,
    }));
  }

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/duelist-yugi-base.glb'), parts);
}

function buildSetoKaiba() {
  const skin = matFromMaps('Kaiba_Skin', makeSkinSet(TEX_DIR, 'kaiba_skin', {
    base: [244, 210, 184], shadow: [198, 152, 126], warm: [246, 184, 164], rough: 0.46,
  }));
  const eye = matFromMaps('Kaiba_Eye', makeEyeSet(TEX_DIR, 'kaiba_eye', {
    irisOuter: [18, 72, 168], irisInner: [96, 198, 255], pupil: [10, 18, 36],
  }));
  const hairBrown = matFromMaps('Kaiba_Hair', makeHairSet(TEX_DIR, 'kaiba_hair', {
    root: [48, 28, 18], mid: [98, 60, 38], tip: [142, 92, 58], rough: 0.36,
  }));
  const whiteCoat = matFromMaps('Kaiba_WhiteCoat', makeFabricSet(TEX_DIR, 'kaiba_white_coat', {
    base: [238, 241, 248], fold: [184, 192, 212], highlight: [255, 255, 255], leather: true, rough: 0.40,
  }));
  const crimsonLining = matFromMaps('Kaiba_CrimsonLining', makeFabricSet(TEX_DIR, 'kaiba_crimson_lining', {
    base: [148, 24, 42], fold: [86, 12, 24], highlight: [196, 48, 68], rough: 0.58,
  }));
  const blackSuit = matFromMaps('Kaiba_BlackSuit', makeFabricSet(TEX_DIR, 'kaiba_black_suit', {
    base: [24, 26, 38], fold: [12, 13, 20], highlight: [56, 60, 82], leather: true, rough: 0.36,
  }));
  const silverBuckle = matFromMaps('Kaiba_Silver', makeMetalSet(TEX_DIR, 'kaiba_silver', {
    base: [214, 222, 236], edge: [252, 254, 255], dark: [108, 118, 138], metallic: 0.90, rough: 0.22,
  }));
  const diskWhite = matFromMaps('Disk_Pearl', makeMetalSet(TEX_DIR, 'disk_pearl', {}));
  const diskRed = matFromMaps('Disk_Ruby', makeMetalSet(TEX_DIR, 'disk_ruby', {}));
  const diskGlow = matFromMaps('Disk_CyanGlow', makeCrystalSet(TEX_DIR, 'disk_cyan', {}), { emissiveFactor: [0.55, 0.85, 1.0] });

  const parts = [];

  // 1. Tall Aristocratic Frame (Neck base Y=1.54, Head center Y=1.675)
  const headPivot = [0, 1.54, 0.008];
  parts.push(...buildAnimeHead({
    prefix: 'Kaiba',
    headGroup: 'Kaiba_HeadGroup',
    neckBase: headPivot,
    headCenter: [0, 1.675, 0.018],
    scale: 0.98,
    expression: 'smirk',
    skinMat: skin,
    eyeMat: eye,
    browMat: hairBrown,
  }));

  // 1b. Seto Kaiba's Layered Chestnut-Brown Hair (sleek sideburns hugging cheeks — ZERO twin-tail flare!)
  const hairMesh = new MeshPart('Kaiba_Hair', hairBrown);
  hairMesh.merge(buildSculptSphere({
    rx: 0.092, ry: 0.106, rz: 0.102,
    cx: 0, cy: 1.700, cz: 0.002,
    segsU: 36, segsV: 26,
    deform: (x, y, z) => {
      if (z > 0.015 && y < 0.022) {
        const cut = smoothstep(0.022, -0.04, y) * smoothstep(0.015, 0.06, z);
        z -= cut * 0.044;
      }
      return [x, y, z];
    },
  }));
  const kaibaLocks = [
    // Swept asymmetrical parted front bangs framing outer brow & cheekbones!
    { pts: [v3(0.010, 1.768, 0.040), v3(0.046, 1.718, 0.098), v3(0.072, 1.645, 0.092), v3(0.076, 1.575, 0.074)], w: 0.038, th: 0.012, ref: v3(0, 0, 1) },
    { pts: [v3(-0.010, 1.768, 0.040), v3(-0.044, 1.718, 0.098), v3(-0.070, 1.645, 0.092), v3(-0.074, 1.575, 0.074)], w: 0.038, th: 0.012, ref: v3(0, 0, 1) },
    // Central signature M-part fine bangs above eyebrows
    { pts: [v3(-0.004, 1.772, 0.044), v3(0.012, 1.722, 0.104), v3(0.018, 1.678, 0.108)], w: 0.024, th: 0.009, ref: v3(0, 0, 1) },
    { pts: [v3(-0.018, 1.768, 0.042), v3(-0.024, 1.720, 0.100), v3(-0.020, 1.682, 0.104)], w: 0.020, th: 0.008, ref: v3(0, 0, 1) },
    // Sleek temple-to-jawline sideburn locks hugging temples cleanly!
    { pts: [v3(0.062, 1.745, 0.018), v3(0.086, 1.682, 0.030), v3(0.084, 1.608, 0.022), v3(0.074, 1.545, 0.016)], w: 0.028, th: 0.012, ref: v3(1, 0, 0) },
    { pts: [v3(-0.062, 1.745, 0.018), v3(-0.086, 1.682, 0.030), v3(-0.084, 1.608, 0.022), v3(-0.074, 1.545, 0.016)], w: 0.028, th: 0.012, ref: v3(1, 0, 0) },
    // Layered tapered nape locks
    { pts: [v3(0, 1.72, -0.06), v3(0, 1.61, -0.108), v3(0, 1.52, -0.118)], w: 0.064, th: 0.022, ref: v3(1, 0, 0) },
    { pts: [v3(0.045, 1.71, -0.05), v3(0.068, 1.61, -0.098), v3(0.062, 1.53, -0.108)], w: 0.046, th: 0.018, ref: v3(1, 0, 0) },
    { pts: [v3(-0.045, 1.71, -0.05), v3(-0.068, 1.61, -0.098), v3(-0.062, 1.53, -0.108)], w: 0.046, th: 0.018, ref: v3(1, 0, 0) },
  ];
  for (const l of kaibaLocks) {
    hairMesh.merge(buildHairBlade({
      pts: l.pts, steps: 18, width: l.w, thickness: l.th, flutes: 2, ridgeSharp: 0.68, rootTaper: 0.25, refUp: l.ref,
    }));
  }
  hairMesh.inGroup('Kaiba_HeadGroup', headPivot);
  parts.push(hairMesh);

  // 2. Fitted Black Turtleneck Inner Suit
  parts.push(buildAnatomicalTorso({
    name: 'Kaiba_InnerTurtleneck',
    pelvisY: 0.90,
    chestY: 1.54,
    shoulderWidth: 0.195,
    waistWidth: 0.124,
    hipWidth: 0.144,
    chestDepth: 0.102,
    neckRadius: 0.044,
    muscular: 0.35,
    leanFwd: 0.012,
    mat: blackSuit,
  }));

  const turtleneckCollar = buildLoft({
    name: 'Kaiba_TurtleneckCollar',
    pts: [v3(0, 1.532, 0.008), v3(0, 1.568, 0.009)],
    steps: 6, radial: 24, taperCaps: false, refUp: v3(0, 0, 1),
    profile: (t, a) => [Math.cos(a) * 0.054, Math.sin(a) * 0.056],
  });
  turtleneckCollar.materialHint = blackSuit;
  parts.push(turtleneckCollar);

  // White Sleeveless Trench Coat Upper Bodice (generous clearance outside inner suit!)
  for (const side of [-1, 1]) {
    const vestPanel = buildSculptSheet({
      name: `Kaiba_CoatBodice_${side > 0 ? 'L' : 'R'}`,
      segsU: 22, segsV: 22,
      evalPt: (u, v) => {
        const ang = side * (0.26 + u * (Math.PI - 0.26));
        const y = 1.515 * (1 - v) + 0.94 * v;
        const shoulderSlope = (1 - v) * 0.042;
        const waistPinch = Math.exp(-Math.pow((v - 0.78) / 0.25, 2)) * 0.032;
        const rx = 0.188 + shoulderSlope - waistPinch;
        const rz = 0.128 + shoulderSlope * 0.35 - waistPinch * 0.55;
        return v3(Math.sin(ang) * rx, y, Math.cos(ang) * rz + 0.010);
      },
      thickFn: () => [0.010, 0.005],
    });
    vestPanel.materialHint = whiteCoat;
    parts.push(vestPanel);
  }

  // Tall Stiff Standing White Coat Collar (framing his exposed neck & jawline cleanly!)
  const highCollar = buildSculptSheet({
    name: 'Kaiba_HighCollar',
    segsU: 28, segsV: 12,
    evalPt: (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.44;
      const rad = 0.088 + (1 - v) * 0.024;
      const y = 1.655 - v * 0.135;
      return v3(Math.sin(ang) * rad, y, -Math.cos(ang) * rad + 0.008);
    },
    thickFn: () => [0.008, 0.006],
  });
  highCollar.materialHint = whiteCoat;
  parts.push(highCollar);

  // Dramatic Flared Battle City Long White Trench Coat Skirt + Crimson Inner Lining!
  const coatTails = buildSculptSheet({
    name: 'Kaiba_LongCoatTails',
    segsU: 48, segsV: 30,
    evalPt: (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.56;
      const flare = Math.pow(v, 1.15) * 0.38;
      const pleat = Math.sin(u * Math.PI * 10) * 0.022 * v;
      const rx = 0.162 + flare + pleat;
      const rz = 0.126 + flare * 0.85 + pleat;
      const y = 0.95 * (1 - v) + (0.14 + Math.abs(Math.sin(ang * 2)) * 0.04 * v) * v;
      return v3(Math.sin(ang) * rx, y, -Math.cos(ang) * rz - v * 0.075);
    },
    thickFn: () => [0.010, 0.005],
  });
  coatTails.materialHint = whiteCoat;
  parts.push(coatTails);

  const lining = buildSculptSheet({
    name: 'Kaiba_CoatCrimsonLining',
    segsU: 36, segsV: 22,
    evalPt: (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.50;
      const flare = Math.pow(v, 1.15) * 0.365;
      const rx = 0.153 + flare;
      const rz = 0.117 + flare * 0.85;
      const y = 0.94 * (1 - v) + 0.155 * v;
      return v3(Math.sin(ang) * rx, y, -Math.cos(ang) * rz - v * 0.073);
    },
    thickFn: () => [0.003, 0.003],
  });
  lining.materialHint = crimsonLining;
  parts.push(lining);

  // 3. Continuous Long-Sleeve Black Arms + Silver Straps + Duel Disk
  parts.push(...buildBentLimb({
    name: 'Kaiba_Arm_L',
    upperPts: [[0.195, 1.46, 0.0], [0.255, 1.31, 0.03], [0.285, 1.17, 0.08]],
    lowerPts: [[0.285, 1.17, 0.08], [0.258, 1.13, 0.18], [0.215, 1.11, 0.27]],
    rRoot: 0.048, rMid: 0.041, rEnd: 0.033,
    muscular: 0.5,
    upperMat: blackSuit,
  }));
  parts.push(buildHand({
    name: 'Kaiba_Hand_L',
    wrist: [0.215, 1.11, 0.27],
    side: 1, pose: 'grip', scale: 0.92, rot: [-1.2, -0.25, 0], mat: skin,
  }));

  parts.push(...buildBentLimb({
    name: 'Kaiba_Arm_R',
    upperPts: [[-0.195, 1.46, 0.0], [-0.265, 1.34, 0.06], [-0.305, 1.23, 0.15]],
    lowerPts: [[-0.305, 1.23, 0.15], [-0.285, 1.17, 0.28], [-0.248, 1.14, 0.38]],
    rRoot: 0.048, rMid: 0.041, rEnd: 0.033,
    muscular: 0.5,
    upperMat: blackSuit,
    groupName: 'Kaiba_WeaponArmGroup',
    groupPivot: [-0.195, 1.46, 0.0],
  }));
  parts.push(buildHand({
    name: 'Kaiba_Hand_R',
    wrist: [-0.248, 1.14, 0.38],
    side: -1, pose: 'open', scale: 0.92, rot: [-1.35, 0.25, 0.3], mat: skin,
    groupName: 'Kaiba_WeaponArmGroup',
    groupPivot: [-0.195, 1.46, 0.0],
  }));

  const buckles = new MeshPart('Kaiba_BeltsAndBuckles', silverBuckle);
  buckles.merge(buildLoft({
    pts: [v3(0, 0.935, 0.005), v3(0, 0.972, 0.005)],
    steps: 6, radial: 28, taperCaps: false, refUp: v3(1, 0, 0),
    profile: (t, a) => [Math.cos(a) * 0.148, Math.sin(a) * 0.104],
  }));
  for (const [cx, cy, cz, r] of [
    [0.238, 1.37, 0.02, 0.050], [0.270, 1.24, 0.05, 0.046],
    [-0.238, 1.37, 0.03, 0.050], [-0.285, 1.28, 0.10, 0.046],
    [0.205, 1.505, 0.00, 0.036], [-0.205, 1.505, 0.00, 0.036],
  ]) {
    buckles.merge(buildLoft({
      pts: [v3(cx, cy - 0.010, cz), v3(cx, cy + 0.010, cz)],
      steps: 4, radial: 18, taperCaps: false, refUp: v3(0, 0, 1),
      profile: (t, a) => [Math.cos(a) * r, Math.sin(a) * r],
    }));
  }

  parts.push(...buildDuelDisk({
    prefix: 'Kaiba',
    mount: [0.250, 1.135, 0.195],
    yaw: -0.35, pitch: 0.14, roll: -0.16,
    scale: 0.98,
    bodyMat: diskWhite, trimMat: silverBuckle, orbMat: diskRed, glowMat: diskGlow,
  }));

  // 4. Pelvis Bridge + Continuous Belted Leather Trousers + Solid Heel Riding Boots
  const hipBridge = buildSculptSphere({
    name: 'Kaiba_TrouserHip',
    rx: 0.142, ry: 0.082, rz: 0.098,
    cx: 0, cy: 0.915, cz: -0.004,
    segsU: 22, segsV: 16,
  });
  hipBridge.materialHint = blackSuit;
  parts.push(hipBridge);

  for (const side of [-1, 1]) {
    const hipX = side * 0.098;
    const ankleX = side * 0.132;
    const ankleZ = side > 0 ? 0.032 : -0.026;
    parts.push(...buildBentLimb({
      name: `Kaiba_Trouser_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[hipX, 0.93, 0.0], [hipX * 1.12, 0.72, ankleZ * 0.4 + 0.012], [ankleX * 0.96, 0.51, ankleZ * 0.7 + 0.016]],
      lowerPts: [[ankleX * 0.96, 0.51, ankleZ * 0.7 + 0.016], [ankleX, 0.34, ankleZ * 0.9], [ankleX, 0.24, ankleZ]],
      rRoot: 0.072, rMid: 0.058, rEnd: 0.050,
      muscular: 0.35,
      upperMat: blackSuit,
    }));
    for (const [tx, ty, tz, tr] of [
      [hipX * 1.10, 0.75, ankleZ * 0.35 + 0.010, 0.068],
      [hipX * 1.18, 0.61, ankleZ * 0.55 + 0.014, 0.064],
    ]) {
      buckles.merge(buildLoft({
        pts: [v3(tx, ty - 0.011, tz), v3(tx, ty + 0.011, tz)],
        steps: 4, radial: 20, taperCaps: false, refUp: v3(0, 0, 1),
        profile: (t, a) => [Math.cos(a) * tr, Math.sin(a) * tr],
      }));
    }
    parts.push(...buildHeroicBoot({
      name: `Kaiba_Boot_${side > 0 ? 'L' : 'R'}`,
      anklePos: [ankleX, 0.28, ankleZ],
      toeDirYaw: side * -0.10,
      scale: 0.94,
      armored: true,
      cuffFlare: 0.016,
      mat: blackSuit,
    }));
  }
  parts.push(buckles);

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/duelist-kaiba-base.glb'), parts);
}

console.log('Building Yami Yugi v2...');
const resYugi = buildYamiYugi();
console.log('Yugi v2 done:', resYugi.bytes, 'bytes,', resYugi.parts.length, 'parts');

console.log('Building Seto Kaiba v2...');
const resKaiba = buildSetoKaiba();
console.log('Kaiba v2 done:', resKaiba.bytes, 'bytes,', resKaiba.parts.length, 'parts');
