// ============================================================
// Batch E1 Official-Art Generator (5 Kaiba Signature Fiends & Beasts)
//  1. 14898066 Vorse Raider (血魔-赤色恶魔 / Blood Vorse)
//  2. 97590747 La Jinn the Mystical Genie of the Lamp (神灯精灵·拉金)
//  3. 5053103  Battle Ox (牛头人)
//  4. 66602787 Saggi the Dark Clown (暗黑小丑萨基)
//  5. 17985575 Lord of D. (龙之统治者)
// ============================================================
import path from 'node:path';
import {
  MeshPart, v3, smoothstep,
  buildLoft, buildSculptSphere, buildHairBlade, buildSculptSheet, writeGLB,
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
const TEX_DIR = path.join(ROOT, 'assets/models/tex/batch-e1');

// ------------------------------------------------------------
// 1. 14898066 — Vorse Raider (血魔-赤色恶魔)
// ------------------------------------------------------------
function buildVorseRaider() {
  const oliveSkin = matFromMaps('VR_OliveSkin', makeSkinSet(TEX_DIR, 'vr_skin', {
    base: [168, 134, 28], shadow: [92, 68, 10], warm: [204, 168, 48], rough: 0.44,
  }));
  const blackVest = matFromMaps('VR_BlackVest', makeFabricSet(TEX_DIR, 'vr_vest', {
    base: [18, 22, 28], fold: [6, 8, 12], highlight: [46, 54, 68], leather: true, rough: 0.42,
  }));
  const tealTrim = matFromMaps('VR_TealTrim', makeMetalSet(TEX_DIR, 'vr_teal', {
    base: [58, 186, 178], edge: [158, 248, 238], dark: [18, 86, 84], metallic: 0.78, rough: 0.24,
  }));
  const silverHorn = matFromMaps('VR_SilverHorn', makeMetalSet(TEX_DIR, 'vr_horn', {
    base: [186, 194, 218], edge: [248, 252, 255], dark: [78, 84, 112], metallic: 0.86, rough: 0.22,
  }));
  const bladeSteel = matFromMaps('VR_BladeSteel', makeMetalSet(TEX_DIR, 'vr_blade', {
    base: [212, 220, 232], edge: [255, 255, 255], dark: [64, 70, 82], metallic: 0.94, rough: 0.16,
  }));
  const violetOrb = matFromMaps('VR_VioletOrb', makeCrystalSet(TEX_DIR, 'vr_orb', {
    base: [186, 98, 228], core: [252, 242, 128], rim: [86, 28, 124],
  }), { emissiveFactor: [0.55, 0.42, 0.68] });
  const cyanPants = matFromMaps('VR_CyanPants', makeFabricSet(TEX_DIR, 'vr_pants', {
    base: [24, 128, 186], fold: [8, 56, 98], highlight: [86, 198, 242], leather: true, rough: 0.38,
  }));
  const fangWhite = matFromMaps('VR_Fangs', makeBoneSet(TEX_DIR, 'vr_fang', {
    base: [242, 246, 250], shadow: [156, 168, 184], rough: 0.28,
  }));
  const crimsonGem = matFromMaps('VR_SkullPendant', makeMetalSet(TEX_DIR, 'vr_pendant', {
    base: [208, 68, 58], edge: [252, 158, 142], dark: [96, 22, 18], metallic: 0.76, rough: 0.28,
  }));

  const parts = [];
  const headPiv = [0, 1.48, 0.03];

  // Snarling Fanged Beast-Warrior Head + Multi-Horned Silver/Violet Crown!
  const head = new MeshPart('VR_SnarlingHead', oliveSkin);
  head.merge(buildLoft({
    pts: [v3(0, 1.44, 0.01), v3(0, 1.56, 0.04)],
    steps: 8, radial: 20, taperCaps: false, refUp: v3(0, 0, 1),
    profile: (t, a) => [Math.cos(a) * (0.068 - t * 0.006), Math.sin(a) * 0.072],
  }));
  head.merge(buildSculptSphere({
    rx: 0.088, ry: 0.102, rz: 0.098,
    cx: 0, cy: 1.62, cz: 0.05,
    segsU: 30, segsV: 24,
    deform: (x, y, z) => {
      if (z > 0 && y < 0.02) z += 0.022; // protruding snarling jaw
      return [x, y, z];
    },
  }));
  head.inGroup('VR_HeadGroup', headPiv);
  parts.push(head);

  const teeth = new MeshPart('VR_SnarlTeeth', fangWhite);
  for (let i = -3; i <= 3; i++) {
    teeth.merge(buildLoft({
      pts: [v3(i * 0.014, 1.585, 0.145), v3(i * 0.014, 1.555, 0.148)],
      steps: 4, radial: 8, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => [Math.cos(a) * 0.007 * (1 - t * 0.6), Math.sin(a) * 0.006],
    }));
  }
  teeth.inGroup('VR_HeadGroup', headPiv);
  parts.push(teeth);

  // Glowing Fierce Green Beast Eyes + Crown Cabochon Orbs!
  const vrEyes = new MeshPart('VR_FierceEyes', tealTrim);
  const crownOrbs = new MeshPart('VR_CrownOrbs', violetOrb);
  for (const side of [-1, 1]) {
    vrEyes.merge(buildSculptSphere({
      rx: 0.016, ry: 0.008, rz: 0.010,
      cx: side * 0.036, cy: 1.625, cz: 0.148,
      segsU: 12, segsV: 10,
    }));
    crownOrbs.merge(buildSculptSphere({
      rx: 0.020, ry: 0.022, rz: 0.016,
      cx: side * 0.048, cy: 1.70, cz: 0.142,
      segsU: 12, segsV: 10,
    }));
  }
  crownOrbs.merge(buildSculptSphere({ rx: 0.020, ry: 0.022, rz: 0.016, cx: 0, cy: 1.71, cz: 0.155, segsU: 12, segsV: 10 }));
  vrEyes.inGroup('VR_HeadGroup', headPiv);
  crownOrbs.inGroup('VR_HeadGroup', headPiv);
  parts.push(vrEyes, crownOrbs);

  // Iconic Massive Forward/Downward Curving Silver Ram Horns + Forehead Spike!
  const crown = new MeshPart('VR_HornedHelm', silverHorn);
  crown.merge(buildLoft({
    pts: [v3(-0.11, 1.68, 0.04), v3(0, 1.71, 0.12), v3(0.11, 1.68, 0.04)],
    steps: 14, radial: 12, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (_, a) => [Math.cos(a) * 0.036, Math.sin(a) * 0.032],
  }));
  // Center nasal/forehead horn!
  crown.merge(buildLoft({
    pts: [v3(0, 1.68, 0.12), v3(0, 1.60, 0.24), v3(0, 1.51, 0.30)],
    steps: 10, radial: 12, taperCaps: true, refUp: v3(1, 0, 0),
    profile: (t, a) => {
      const r = 0.032 * Math.pow(Math.max(0.03, 1 - t), 0.85);
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
  }));
  for (const side of [-1, 1]) {
    crown.merge(buildLoft({
      pts: [
        v3(side * 0.09, 1.70, 0.06),
        v3(side * 0.24, 1.72, 0.10),
        v3(side * 0.32, 1.58, 0.16),
        v3(side * 0.26, 1.44, 0.22),
      ],
      steps: 18, radial: 14, taperCaps: true, refUp: v3(0, 1, 0),
      profile: (t, a) => {
        const r = 0.054 * Math.pow(Math.max(0.03, 1 - t), 0.82);
        return [Math.cos(a) * r, Math.sin(a) * r * 0.85];
      },
    }));
  }
  crown.inGroup('VR_HeadGroup', headPiv);
  parts.push(crown);

  // Heavy Striated Olive-Gold Bodybuilder Torso + Open Gem-Studded Black Vest + Teal Spikes!
  parts.push(buildAnatomicalTorso({
    name: 'VR_MuscularTorso',
    pelvisY: 0.88,
    chestY: 1.48,
    shoulderWidth: 0.245,
    waistWidth: 0.150,
    hipWidth: 0.175,
    chestDepth: 0.142,
    neckRadius: 0.062,
    muscular: 1.0,
    leanFwd: 0.04,
    mat: oliveSkin,
  }));

  const vest = new MeshPart('VR_BlackGemVest', blackVest);
  const orbs = new MeshPart('VR_CabochonOrbs', violetOrb);
  const trim = new MeshPart('VR_TealSpikedTrim', tealTrim);
  for (const side of [-1, 1]) {
    vest.merge(buildSculptSheet({
      segsU: 16, segsV: 16,
      evalPt: (u, v) => {
        const ang = side * (0.34 + u * 1.15);
        const y = 1.46 * (1 - v) + 0.96 * v;
        return v3(Math.sin(ang) * (0.23 - v * 0.04), y, Math.cos(ang) * 0.155 + 0.015);
      },
      thickFn: () => [0.012, 0.006],
    }));
    for (let k = 0; k < 3; k++) {
      const oy = 1.36 - k * 0.13;
      orbs.merge(buildSculptSphere({
        rx: 0.032, ry: 0.036, rz: 0.022,
        cx: side * 0.135, cy: oy, cz: 0.152,
        segsU: 14, segsV: 12,
      }));
    }
    trim.merge(buildHairBlade({
      pts: [v3(side * 0.18, 1.48, 0.02), v3(side * 0.28, 1.56, -0.02), v3(side * 0.34, 1.52, -0.06)],
      steps: 10, width: 0.038, thickness: 0.014, flutes: 1, ridgeSharp: 0.85, rootTaper: 0.75, refUp: v3(0, 1, 0),
    }));
  }
  // Studded waist belt
  vest.merge(buildLoft({
    pts: [v3(0, 0.88, 0.0), v3(0, 0.98, 0.0)],
    steps: 6, radial: 26, taperCaps: false, refUp: v3(1, 0, 0),
    profile: (_, a) => [Math.cos(a) * 0.172, Math.sin(a) * 0.132],
  }));
  orbs.merge(buildSculptSphere({ rx: 0.040, ry: 0.042, rz: 0.024, cx: 0, cy: 0.93, cz: 0.138, segsU: 14, segsV: 12 }));
  parts.push(vest, orbs, trim);

  const pendant = buildHairBlade({
    name: 'VR_CrimsonSkullPendant',
    pts: [v3(0, 1.35, 0.16), v3(0, 1.25, 0.17), v3(0, 1.15, 0.16)],
    steps: 10, width: 0.046, thickness: 0.022, flutes: 2, ridgeSharp: 0.82, rootTaper: 0.65, refUp: v3(0, 0, 1),
  });
  pendant.materialHint = crimsonGem;
  parts.push(pendant);

  // Massive Arms + Gem-Studded Teal/Black Vambraces + Giant Crescent Batleth Blade (`VR_WeaponArmGroup`)!
  const wPiv = [-0.25, 1.40, 0.0];
  parts.push(...buildBentLimb({
    name: 'VR_Arm_L',
    upperPts: [[0.25, 1.40, 0.0], [0.32, 1.24, 0.08], [0.26, 1.10, 0.20]],
    lowerPts: [[0.26, 1.10, 0.20], [0.16, 1.12, 0.32], [0.06, 1.18, 0.40]],
    rRoot: 0.076, rMid: 0.066, rEnd: 0.056,
    muscular: 0.95,
    upperMat: oliveSkin,
    lowerMat: blackVest,
  }));
  parts.push(buildHand({
    name: 'VR_Hand_L',
    wrist: [0.06, 1.18, 0.40],
    side: 1, pose: 'grip', scale: 1.12, rot: [-1.1, -0.3, 0], mat: oliveSkin,
  }));

  parts.push(...buildBentLimb({
    name: 'VR_Arm_R',
    upperPts: [[-0.25, 1.40, 0.0], [-0.33, 1.22, 0.06], [-0.28, 1.06, 0.18]],
    lowerPts: [[-0.28, 1.06, 0.18], [-0.18, 0.98, 0.30], [-0.06, 0.94, 0.38]],
    rRoot: 0.076, rMid: 0.066, rEnd: 0.056,
    muscular: 0.95,
    upperMat: oliveSkin,
    lowerMat: blackVest,
    groupName: 'VR_WeaponArmGroup',
    groupPivot: wPiv,
  }));
  parts.push(buildHand({
    name: 'VR_Hand_R',
    wrist: [-0.06, 0.94, 0.38],
    side: -1, pose: 'grip', scale: 1.12, rot: [-1.1, 0.25, 0], mat: oliveSkin,
    groupName: 'VR_WeaponArmGroup',
    groupPivot: wPiv,
  }));

  // Iconic Giant Crescent Scimitar-Batleth Blade!
  const crescentBlade = buildSculptSheet({
    name: 'VR_CrescentBlade',
    segsU: 12, segsV: 30,
    evalPt: (u, v) => {
      const ang = (v - 0.38) * Math.PI * 0.92;
      const rad = 0.68 + u * (0.18 * Math.sin(v * Math.PI));
      const bx = 0.42 - Math.cos(ang) * rad * 0.65;
      const by = 1.38 + Math.sin(ang) * rad;
      const bz = 0.44 + Math.sin(v * Math.PI) * 0.08;
      return v3(bx, by, bz);
    },
    thickFn: (u) => {
      const th = Math.max(0.002, (1 - u) * 0.018);
      return [th, th];
    },
  }).inGroup('VR_WeaponArmGroup', wPiv);
  crescentBlade.materialHint = bladeSteel;
  parts.push(crescentBlade);

  const gripBar = buildLoft({
    name: 'VR_BatlethGrip',
    pts: [v3(-0.08, 0.88, 0.36), v3(0.08, 1.26, 0.42)],
    steps: 12, radial: 12, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (_, a) => [Math.cos(a) * 0.022, Math.sin(a) * 0.022],
  }).inGroup('VR_WeaponArmGroup', wPiv);
  gripBar.materialHint = tealTrim;
  parts.push(gripBar);

  // Cyan-Blue Muscular Legs & Armored Boots!
  for (const side of [-1, 1]) {
    const hipX = side * 0.125;
    const ankleX = side * 0.195;
    const ankleZ = side > 0 ? 0.04 : -0.03;
    parts.push(...buildBentLimb({
      name: `VR_Leg_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[hipX, 0.90, 0.0], [hipX * 1.3, 0.68, ankleZ * 0.4 + 0.025], [ankleX * 0.96, 0.48, ankleZ * 0.7 + 0.025]],
      lowerPts: [[ankleX * 0.96, 0.48, ankleZ * 0.7 + 0.025], [ankleX, 0.29, ankleZ * 0.9], [ankleX, 0.16, ankleZ]],
      rRoot: 0.092, rMid: 0.076, rEnd: 0.060,
      muscular: 0.88,
      upperMat: cyanPants,
    }));
    parts.push(...buildHeroicBoot({
      name: `VR_Boot_${side > 0 ? 'L' : 'R'}`,
      anklePos: [ankleX, 0.18, ankleZ],
      toeDirYaw: side * -0.16,
      scale: 1.04,
      armored: true,
      mat: blackVest,
    }));
  }

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/14898066-base.glb'), parts);
}

// ------------------------------------------------------------
// 2. 97590747 — La Jinn the Mystical Genie of the Lamp (神灯精灵·拉金)
// ------------------------------------------------------------
function buildLaJinn() {
  const genieGreen = matFromMaps('LJ_EmeraldSkin', makeSkinSet(TEX_DIR, 'lj_skin', {
    base: [38, 168, 78], shadow: [14, 86, 36], warm: [82, 212, 112], rough: 0.44,
  }));
  const smokeJade = matFromMaps('LJ_MysticSmoke', makeSkinSet(TEX_DIR, 'lj_smoke', {
    base: [158, 232, 162], shadow: [68, 148, 86], warm: [224, 255, 212], rough: 0.52,
  }), { emissiveFactor: [0.14, 0.28, 0.16] });
  const genieGold = matFromMaps('LJ_LampGold', makeMetalSet(TEX_DIR, 'lj_gold', {
    base: [238, 194, 52], edge: [255, 246, 152], dark: [132, 92, 16], metallic: 0.90, rough: 0.20,
  }));
  const capBlue = matFromMaps('LJ_CapBlue', makeFabricSet(TEX_DIR, 'lj_cap', {
    base: [32, 72, 186], fold: [12, 32, 98], highlight: [78, 128, 242], rough: 0.48,
  }));
  const capRed = matFromMaps('LJ_CapRed', makeFabricSet(TEX_DIR, 'lj_red', {
    base: [204, 38, 38], fold: [96, 14, 14], highlight: [248, 96, 86], rough: 0.48,
  }));
  const blackHair = matFromMaps('LJ_Mustache', makeHairSet(TEX_DIR, 'lj_hair', {
    root: [12, 14, 18], mid: [24, 28, 34], tip: [38, 44, 52], rough: 0.40,
  }));

  const parts = [];

  // Mystical Golden Oil Lamp Base + Swirling Pale-Jade Genie Smoke Tail!
  const lamp = new MeshPart('LJ_MysticLamp', genieGold);
  // Lamp pedestal & bulbous Aladdin-style body + spout & handle!
  lamp.merge(buildLoft({
    pts: [v3(0, 0.0, 0.0), v3(0, 0.08, 0.0), v3(0, 0.18, 0.0), v3(0, 0.26, 0.0)],
    steps: 16, radial: 24, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const r = t < 0.3 ? 0.14 * (1 - t * 1.2) : 0.06 + Math.sin((t - 0.3) / 0.7 * Math.PI) * 0.18;
      return [Math.cos(a) * r, Math.sin(a) * r * 1.28];
    },
  }));
  // Curved lamp spout forward
  lamp.merge(buildLoft({
    pts: [v3(0, 0.18, 0.20), v3(0, 0.26, 0.34), v3(0, 0.34, 0.42)],
    steps: 10, radial: 14, taperCaps: true, refUp: v3(1, 0, 0),
    profile: (t, a) => {
      const r = 0.055 * (1 - t * 0.62);
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
  }));
  parts.push(lamp);

  // Swirling Genie Smoke Trail rising out of the Lamp Spout into Muscular Emerald Waist!
  const smoke = buildLoft({
    name: 'LJ_SmokeVortexTail',
    pts: [
      v3(0, 0.32, 0.40),
      v3(0.12, 0.48, 0.16),
      v3(-0.14, 0.68, -0.06),
      v3(0.06, 0.88, 0.02),
      v3(0.0, 1.08, 0.04),
    ],
    steps: 32, radial: 24, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const swirl = 1 + Math.sin(a * 3 + t * 12) * 0.18;
      const r = (0.032 + Math.pow(t, 1.3) * 0.135) * swirl;
      return [Math.cos(a) * r, Math.sin(a) * r * 0.88];
    },
  });
  smoke.materialHint = smokeJade;
  parts.push(smoke);

  // Colossal Hyper-Muscular Emerald Genie Upper Body!
  parts.push(buildAnatomicalTorso({
    name: 'LJ_GenieTorso',
    pelvisY: 1.04,
    chestY: 1.72,
    shoulderWidth: 0.30,
    waistWidth: 0.145,
    hipWidth: 0.135,
    chestDepth: 0.185,
    neckRadius: 0.078,
    muscular: 1.0,
    leanFwd: 0.12,
    mat: genieGreen,
  }));

  // Stern Aquiline Genie Head (`LJ_HeadGroup`) + Long Drooping Mustache + Tiny Blue/Red/Gold Fez Cap!
  const headPiv = [0, 1.68, 0.14];
  const head = new MeshPart('LJ_GenieHead', genieGreen);
  head.merge(buildSculptSphere({
    rx: 0.105, ry: 0.135, rz: 0.120,
    cx: 0, cy: 1.80, cz: 0.18,
    segsU: 34, segsV: 28,
    deform: (x, y, z) => {
      // Strong lantern chin + prominent hooked nose!
      if (y < -0.04 && z > 0) { z += 0.028; x *= 0.72; }
      const nose = Math.exp(-Math.pow(x / 0.022, 2) - Math.pow(y / 0.035, 2)) * (z > 0 ? 0.045 : 0);
      return [x, y, z + nose];
    },
  }));
  // Sculpted ears
  for (const side of [-1, 1]) {
    head.merge(buildSculptSphere({
      rx: 0.022, ry: 0.042, rz: 0.026,
      cx: side * 0.105, cy: 1.80, cz: 0.16,
      segsU: 14, segsV: 12,
    }));
  }
  head.inGroup('LJ_HeadGroup', headPiv);
  parts.push(head);

  // Drooping Fu-Manchu Mustache + Fierce furrowed brows!
  const stache = new MeshPart('LJ_MustacheAndBrows', blackHair);
  for (const side of [-1, 1]) {
    stache.merge(buildHairBlade({
      pts: [
        v3(side * 0.018, 1.755, 0.305),
        v3(side * 0.048, 1.68, 0.31),
        v3(side * 0.056, 1.54, 0.29),
      ],
      steps: 12, width: 0.018, thickness: 0.008, flutes: 1, ridgeSharp: 0.8, rootTaper: 0.65, refUp: v3(0, 0, 1),
    }));
    stache.merge(buildHairBlade({
      pts: [v3(side * 0.014, 1.815, 0.298), v3(side * 0.052, 1.832, 0.285)],
      steps: 6, width: 0.016, thickness: 0.008, flutes: 1, rootTaper: 0.7, refUp: v3(0, 0, 1),
    }));
  }
  stache.inGroup('LJ_HeadGroup', headPiv);
  parts.push(stache);

  // Tiny Blue/Red/Gold Genie Pillbox Cap on Crown!
  const cap = buildSculptSphere({
    name: 'LJ_PillboxCap',
    rx: 0.062, ry: 0.028, rz: 0.062,
    cx: 0, cy: 1.935, cz: 0.16,
    segsU: 18, segsV: 14,
  }).inGroup('LJ_HeadGroup', headPiv);
  cap.materialHint = capBlue;
  const capRim = buildLoft({
    name: 'LJ_PillboxRim',
    pts: [v3(0, 1.918, 0.16), v3(0, 1.932, 0.16)],
    steps: 4, radial: 20, taperCaps: false, refUp: v3(0, 0, 1),
    profile: (_, a) => [Math.cos(a) * 0.068, Math.sin(a) * 0.068],
  }).inGroup('LJ_HeadGroup', headPiv);
  capRim.materialHint = capRed;
  parts.push(cap, capRim);

  // Massive Golden Torque Neck Ring + Bicep Rings + Studded Wrist Bracers!
  const goldRings = new MeshPart('LJ_GoldenRings', genieGold);
  const ringPts = [];
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ringPts.push(v3(Math.cos(a) * 0.165, 1.66 - Math.sin(a) * 0.07, 0.09 + Math.sin(a) * 0.145));
  }
  goldRings.merge(buildLoft({
    pts: ringPts, steps: 26, radial: 14, taperCaps: false, refUp: v3(0, 1, 0),
    profile: (_, a) => [Math.cos(a) * 0.026, Math.sin(a) * 0.026],
  }));

  // Huge Muscular Emerald Arms + Clenched Genie Fists!
  const rPiv = [-0.30, 1.62, 0.06];
  for (const side of [-1, 1]) {
    const isRight = side < 0;
    const wrist = [side * 0.24, 1.24, 0.38];
    parts.push(...buildBentLimb({
      name: `LJ_Arm_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[side * 0.30, 1.62, 0.06], [side * 0.42, 1.46, 0.12], [side * 0.38, 1.30, 0.22]],
      lowerPts: [[side * 0.38, 1.30, 0.22], [side * 0.32, 1.26, 0.32], wrist],
      rRoot: 0.098, rMid: 0.088, rEnd: 0.072,
      muscular: 1.0,
      upperMat: genieGreen,
      groupName: isRight ? 'LJ_WeaponArmGroup' : undefined,
      groupPivot: isRight ? rPiv : undefined,
    }));
    parts.push(buildHand({
      name: `LJ_Fist_${side > 0 ? 'L' : 'R'}`,
      wrist,
      side, pose: 'fist', scale: 1.32, rot: [-1.1, side * -0.25, 0], mat: genieGreen,
      groupName: isRight ? 'LJ_WeaponArmGroup' : undefined,
      groupPivot: isRight ? rPiv : undefined,
    }));
    // Studded Golden Wrist Bracer & Bicep Band!
    const bracer = buildLoft({
      name: `LJ_Bracer_${side > 0 ? 'L' : 'R'}`,
      pts: [v3(side * 0.31, 1.26, 0.31), v3(wrist[0], wrist[1], wrist[2] - 0.02)],
      steps: 6, radial: 18, taperCaps: false, refUp: v3(0, 1, 0),
      profile: (_, a) => [Math.cos(a) * 0.078, Math.sin(a) * 0.078],
    });
    bracer.materialHint = genieGold;
    if (isRight) bracer.inGroup('LJ_WeaponArmGroup', rPiv);
    parts.push(bracer);
    // Bicep gold armlet + gold earring
    goldRings.merge(buildLoft({
      pts: [v3(side * 0.39, 1.51, 0.09), v3(side * 0.41, 1.46, 0.11)],
      steps: 4, radial: 16, taperCaps: false, refUp: v3(0, 0, 1),
      profile: (_, a) => [Math.cos(a) * 0.094, Math.sin(a) * 0.094],
    }));
    goldRings.merge(buildSculptSphere({
      rx: 0.014, ry: 0.018, rz: 0.014,
      cx: side * 0.106, cy: 1.76, cz: 0.17,
      segsU: 10, segsV: 10,
    }));
  }
  parts.push(goldRings);

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/97590747-base.glb'), parts);
}

// ------------------------------------------------------------
// 3. 5053103 — Battle Ox (牛头人)
// ------------------------------------------------------------
function buildBattleOx() {
  const oxHide = matFromMaps('BO_DarkBrownHide', makeSkinSet(TEX_DIR, 'bo_hide', {
    base: [108, 56, 30], shadow: [48, 22, 10], warm: [148, 82, 46], rough: 0.46,
  }));
  const crimsonArmor = matFromMaps('BO_CrimsonArmor', makeMetalSet(TEX_DIR, 'bo_crimson', {
    base: [204, 28, 32], edge: [255, 118, 112], dark: [88, 8, 12], metallic: 0.80, rough: 0.24,
  }));
  const brassGold = matFromMaps('BO_RivetedGold', makeMetalSet(TEX_DIR, 'bo_gold', {
    base: [232, 192, 42], edge: [255, 244, 142], dark: [132, 96, 14], metallic: 0.88, rough: 0.22,
  }));
  const axeSteel = matFromMaps('BO_AxeSteel', makeMetalSet(TEX_DIR, 'bo_steel', {
    base: [224, 234, 246], edge: [255, 255, 255], dark: [86, 98, 118], metallic: 0.94, rough: 0.16,
  }));
  const jadeHilt = matFromMaps('BO_JadeGrip', makeMetalSet(TEX_DIR, 'bo_jade', {
    base: [24, 148, 86], edge: [98, 228, 152], dark: [8, 68, 36], metallic: 0.72, rough: 0.28,
  }));
  const redGlow = matFromMaps('BO_RedEyes', makeCrystalSet(TEX_DIR, 'bo_eye', {
    base: [242, 38, 38], core: [255, 178, 168], rim: [108, 10, 12],
  }), { emissiveFactor: [0.85, 0.18, 0.18] });

  const parts = [];
  const headPiv = [0, 1.50, 0.04];

  // Bovine Minotaur Snout + Crimson/Gold Riveted Helm + 3 Long Golden Bull Horns!
  const snout = buildLoft({
    name: 'BO_BovineSnout',
    pts: [v3(0, 1.54, 0.02), v3(0, 1.58, 0.12), v3(0, 1.52, 0.24)],
    steps: 14, radial: 22, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (t, a) => {
      const rx = 0.098 * (1 - t * 0.28);
      const ry = 0.095 * (1 - t * 0.25);
      return [Math.cos(a) * rx, Math.sin(a) * ry];
    },
  }).inGroup('BO_HeadGroup', headPiv);
  snout.materialHint = oxHide;
  parts.push(snout);

  const helmRed = buildSculptSphere({
    name: 'BO_CrimsonHelm',
    rx: 0.112, ry: 0.118, rz: 0.115,
    cx: 0, cy: 1.65, cz: 0.06,
    segsU: 28, segsV: 22,
  }).inGroup('BO_HeadGroup', headPiv);
  helmRed.materialHint = crimsonArmor;
  parts.push(helmRed);

  const helmGold = new MeshPart('BO_HelmGoldAndHorns', brassGold);
  // Gold V-brow visor frame!
  helmGold.merge(buildLoft({
    pts: [v3(-0.095, 1.66, 0.14), v3(0, 1.59, 0.195), v3(0.095, 1.66, 0.14)],
    steps: 12, radial: 10, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (_, a) => [Math.cos(a) * 0.018, Math.sin(a) * 0.016],
  }));
  // Central vertical golden spike + Twin wide-swept golden bull horns!
  helmGold.merge(buildLoft({
    pts: [v3(0, 1.72, 0.10), v3(0, 1.92, 0.08)],
    steps: 10, radial: 12, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const r = 0.028 * (1 - t * 0.92);
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
  }));
  for (const side of [-1, 1]) {
    helmGold.merge(buildLoft({
      pts: [
        v3(side * 0.10, 1.68, 0.06),
        v3(side * 0.26, 1.71, 0.08),
        v3(side * 0.42, 1.79, 0.10),
      ],
      steps: 14, radial: 14, taperCaps: true, refUp: v3(0, 1, 0),
      profile: (t, a) => {
        const r = 0.036 * Math.pow(Math.max(0.03, 1 - t), 0.85);
        return [Math.cos(a) * r, Math.sin(a) * r];
      },
    }));
  }
  helmGold.inGroup('BO_HeadGroup', headPiv);
  parts.push(helmGold);

  const eyes = new MeshPart('BO_GlowingEyes', redGlow);
  for (const side of [-1, 1]) {
    eyes.merge(buildSculptSphere({
      rx: 0.018, ry: 0.010, rz: 0.012,
      cx: side * 0.042, cy: 1.62, cz: 0.175,
      segsU: 12, segsV: 10,
    }));
  }
  eyes.inGroup('BO_HeadGroup', headPiv);
  parts.push(eyes);

  // Massive Minotaur Muscular Torso + Crimson & Riveted-Gold Breastplate & Spiked Pauldrons!
  parts.push(buildAnatomicalTorso({
    name: 'BO_MinotaurTorso',
    pelvisY: 0.88,
    chestY: 1.52,
    shoulderWidth: 0.265,
    waistWidth: 0.165,
    hipWidth: 0.185,
    chestDepth: 0.155,
    neckRadius: 0.072,
    muscular: 1.0,
    leanFwd: 0.05,
    mat: oxHide,
  }));

  const cuirass = buildSculptSheet({
    name: 'BO_CrimsonCuirass',
    segsU: 30, segsV: 14,
    evalPt: (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.45;
      const y = 1.48 * (1 - v) + 1.08 * v;
      return v3(Math.sin(ang) * (0.23 - v * 0.04), y, Math.cos(ang) * 0.165 + 0.02);
    },
    thickFn: () => [0.012, 0.007],
  });
  cuirass.materialHint = crimsonArmor;
  parts.push(cuirass);

  const bodyGold = new MeshPart('BO_ArmorGoldTrim', brassGold);
  for (const side of [-1, 1]) {
    const pld = buildSculptSheet({
      name: `BO_Pauldron_${side > 0 ? 'L' : 'R'}`,
      segsU: 20, segsV: 14,
      evalPt: (u, v) => {
        const ang = (u - 0.5) * Math.PI * 1.15;
        return v3(side * (0.18 + v * 0.20), 1.52 - v * 0.16 + Math.sin(v * Math.PI) * 0.05, Math.sin(ang) * 0.145 + 0.01);
      },
      thickFn: () => [0.014, 0.008],
    });
    pld.materialHint = crimsonArmor;
    parts.push(pld);
    // Golden shoulder spike + gold rim!
    bodyGold.merge(buildLoft({
      pts: [v3(side * 0.30, 1.55, 0.01), v3(side * 0.36, 1.70, 0.01)],
      steps: 8, radial: 10, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => [Math.cos(a) * 0.024 * (1 - t * 0.9), Math.sin(a) * 0.024 * (1 - t * 0.9)],
    }));
  }
  parts.push(bodyGold);

  // Massive Brown Arms + Crimson/Gold Bracers Gripping the Huge Crescent Battle Axe (`BO_WeaponArmGroup`)!
  const wPiv = [-0.26, 1.44, 0.0];
  parts.push(...buildBentLimb({
    name: 'BO_Arm_L',
    upperPts: [[0.26, 1.44, 0.0], [0.34, 1.26, 0.10], [0.24, 1.12, 0.24]],
    lowerPts: [[0.24, 1.12, 0.24], [0.12, 1.06, 0.34], [0.02, 1.04, 0.42]],
    rRoot: 0.082, rMid: 0.072, rEnd: 0.060,
    muscular: 1.0,
    upperMat: oxHide,
    lowerMat: crimsonArmor,
  }));
  parts.push(buildHand({
    name: 'BO_Hand_L',
    wrist: [0.02, 1.04, 0.42],
    side: 1, pose: 'grip', scale: 1.15, rot: [-1.1, -0.3, 0], mat: oxHide,
  }));

  parts.push(...buildBentLimb({
    name: 'BO_Arm_R',
    upperPts: [[-0.26, 1.44, 0.0], [-0.34, 1.26, 0.08], [-0.26, 1.08, 0.22]],
    lowerPts: [[-0.26, 1.08, 0.22], [-0.14, 0.98, 0.32], [-0.04, 0.94, 0.40]],
    rRoot: 0.082, rMid: 0.072, rEnd: 0.060,
    muscular: 1.0,
    upperMat: oxHide,
    lowerMat: crimsonArmor,
    groupName: 'BO_WeaponArmGroup',
    groupPivot: wPiv,
  }));
  parts.push(buildHand({
    name: 'BO_Hand_R',
    wrist: [-0.04, 0.94, 0.40],
    side: -1, pose: 'grip', scale: 1.15, rot: [-1.1, 0.25, 0], mat: oxHide,
    groupName: 'BO_WeaponArmGroup',
    groupPivot: wPiv,
  }));

  // Emerald-Hilted Giant Twin-Bladed Crescent Silver Minotaur Battle Axe angled heroically to the side!
  const axeShaft = buildLoft({
    name: 'BO_AxeJadeShaft',
    pts: [v3(-0.08, 0.78, 0.36), v3(0.38, 1.56, 0.44)],
    steps: 18, radial: 14, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (_, a) => [Math.cos(a) * 0.024, Math.sin(a) * 0.024],
  }).inGroup('BO_WeaponArmGroup', wPiv);
  axeShaft.materialHint = jadeHilt;
  parts.push(axeShaft);

  const axeBlade = new MeshPart('BO_AxeTwinBlades', axeSteel);
  for (const dir of [-1, 1]) {
    axeBlade.merge(buildSculptSheet({
      segsU: 12, segsV: 24,
      evalPt: (u, v) => {
        const t = v - 0.5;
        const sx = 0.30 + t * 0.24;
        const sy = 1.42 + t * 0.40;
        const sz = 0.42 + t * 0.04;
        const crescent = 0.05 + u * (0.24 + Math.pow(Math.abs(t) * 2, 1.4) * 0.16);
        return v3(
          sx + dir * crescent * 0.78 - dir * t * u * 0.14,
          sy - dir * crescent * 0.46,
          sz + dir * crescent * 0.32,
        );
      },
      thickFn: (u) => {
        const th = Math.max(0.002, (1 - u) * 0.018);
        return [th, th];
      },
    }));
  }
  axeBlade.inGroup('BO_WeaponArmGroup', wPiv);
  parts.push(axeBlade);

  // Powerful Digitigrade Minotaur Legs & Cloven Iron-Shod Hooves!
  for (const side of [-1, 1]) {
    const hipX = side * 0.135;
    const ankleX = side * 0.215;
    const ankleZ = side > 0 ? 0.04 : -0.04;
    parts.push(...buildBentLimb({
      name: `BO_Leg_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[hipX, 0.90, 0.0], [hipX * 1.35, 0.66, ankleZ * 0.4 + 0.04], [ankleX * 0.96, 0.46, ankleZ * 0.7 - 0.02]],
      lowerPts: [[ankleX * 0.96, 0.46, ankleZ * 0.7 - 0.02], [ankleX, 0.28, ankleZ - 0.04], [ankleX, 0.12, ankleZ]],
      rRoot: 0.098, rMid: 0.078, rEnd: 0.062,
      muscular: 0.95,
      upperMat: oxHide,
      lowerMat: crimsonArmor,
    }));
    const hoof = buildLoft({
      name: `BO_ClovenHoof_${side > 0 ? 'L' : 'R'}`,
      pts: [v3(ankleX, 0.14, ankleZ - 0.01), v3(ankleX, 0.01, ankleZ + 0.05)],
      steps: 8, radial: 18, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => {
        const cleft = Math.sin(a) > 0.7 ? 0.78 : 1.0;
        const r = (0.064 + t * 0.024) * cleft;
        return [Math.cos(a) * r, Math.sin(a) * r * 1.15];
      },
    });
    hoof.materialHint = brassGold;
    parts.push(hoof);
  }

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/5053103-base.glb'), parts);
}

// ------------------------------------------------------------
// 4. 66602787 — Saggi the Dark Clown (暗黑小丑萨基)
// ------------------------------------------------------------
function buildSaggiDarkClown() {
  const clownWhite = matFromMaps('Saggi_WhiteFace', makeSkinSet(TEX_DIR, 'sg_white', {
    base: [232, 238, 246], shadow: [158, 174, 192], warm: [248, 250, 255], rough: 0.42,
  }));
  const clownTeal = matFromMaps('Saggi_TealMakeup', makeSkinSet(TEX_DIR, 'sg_teal', {
    base: [22, 128, 138], shadow: [8, 62, 68], warm: [58, 178, 188], rough: 0.44,
  }));
  const purpleHat = matFromMaps('Saggi_PurpleVelvet', makeFabricSet(TEX_DIR, 'sg_purple', {
    base: [96, 48, 152], fold: [42, 16, 78], highlight: [148, 88, 212], rough: 0.48,
  }));
  const redCollar = matFromMaps('Saggi_RedJester', makeFabricSet(TEX_DIR, 'sg_red', {
    base: [218, 38, 38], fold: [104, 14, 14], highlight: [252, 98, 92], rough: 0.48,
  }));
  const blueTunic = matFromMaps('Saggi_BlueTunic', makeFabricSet(TEX_DIR, 'sg_blue', {
    base: [26, 118, 196], fold: [10, 52, 108], highlight: [78, 172, 242], rough: 0.48,
  }));
  const bellGold = matFromMaps('Saggi_BellGold', makeMetalSet(TEX_DIR, 'sg_gold', {
    base: [242, 212, 62], edge: [255, 250, 168], dark: [138, 108, 18], metallic: 0.90, rough: 0.20,
  }));
  const pinkLips = matFromMaps('Saggi_PinkGrin', makeSkinSet(TEX_DIR, 'sg_pink', {
    base: [224, 92, 142], shadow: [138, 42, 82], warm: [250, 148, 186], rough: 0.38,
  }));

  const parts = [];
  const headPiv = [0, 1.44, 0.02];

  // Striped Jester Neck + Long Pointed Chin Harlequin Face + Pointed Elf Ears!
  const neck = buildLoft({
    name: 'Saggi_StripedNeck',
    pts: [v3(0, 1.38, 0.0), v3(-0.02, 1.50, 0.03)],
    steps: 10, radial: 18, taperCaps: false, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const rib = 1 + Math.sin(t * Math.PI * 8) * 0.08;
      return [Math.cos(a) * 0.036 * rib, Math.sin(a) * 0.038 * rib];
    },
  }).inGroup('Saggi_HeadGroup', headPiv);
  neck.materialHint = purpleHat;
  parts.push(neck);

  // Split White + Teal Jester Head with Long Pointed Chin!
  const faceWhite = buildSculptSphere({
    name: 'Saggi_WhiteFaceHalf',
    rx: 0.082, ry: 0.125, rz: 0.095,
    cx: 0.005, cy: 1.58, cz: 0.06,
    segsU: 30, segsV: 24,
    deform: (x, y, z) => {
      if (y < 0) {
        const k = Math.min(1, -y / 0.12);
        x *= 1 - k * 0.72;
        z += k * 0.032;
      }
      return [x, y, z];
    },
  }).inGroup('Saggi_HeadGroup', headPiv);
  faceWhite.materialHint = clownWhite;
  parts.push(faceWhite);

  // Teal Harlequin Left Mask Overlay + Pointed Elf Ears!
  const tealMask = buildSculptSheet({
    name: 'Saggi_TealMaskHalf',
    segsU: 14, segsV: 18,
    evalPt: (u, v) => {
      const ang = -0.05 - u * 1.35;
      const y = 1.68 * (1 - v) + 1.46 * v;
      const tap = 1 - Math.max(0, v - 0.5) * 1.1;
      return v3(Math.sin(ang) * 0.084 * tap, y, Math.cos(ang) * 0.098 * tap + 0.062);
    },
    thickFn: () => [0.004, 0.002],
  }).inGroup('Saggi_HeadGroup', headPiv);
  tealMask.materialHint = clownTeal;
  parts.push(tealMask);

  const ears = new MeshPart('Saggi_PointedEars', clownWhite);
  for (const side of [-1, 1]) {
    ears.merge(buildLoft({
      pts: [v3(side * 0.075, 1.59, 0.04), v3(side * 0.165, 1.64, 0.01)],
      steps: 8, radial: 12, taperCaps: true, refUp: v3(0, 1, 0),
      profile: (t, a) => {
        const r = 0.026 * (1 - t * 0.88);
        return [Math.cos(a) * r * 0.65, Math.sin(a) * r];
      },
    }));
  }
  ears.inGroup('Saggi_HeadGroup', headPiv);
  parts.push(ears);

  // Iconic Round Red Clown Nose + Yellow Right-Eye Star + Sinister Wide Pink Fanged Grin!
  const redNose = buildSculptSphere({
    name: 'Saggi_RedClownNose',
    rx: 0.022, ry: 0.022, rz: 0.024,
    cx: 0.012, cy: 1.575, cz: 0.162,
    segsU: 14, segsV: 12,
  }).inGroup('Saggi_HeadGroup', headPiv);
  redNose.materialHint = redCollar;

  const starEye = new MeshPart('Saggi_StarEyeAndBells', bellGold);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 - Math.PI * 0.5;
    starEye.merge(buildHairBlade({
      pts: [v3(0.036, 1.615, 0.150), v3(0.036 + Math.cos(a) * 0.028, 1.615 + Math.sin(a) * 0.028, 0.152)],
      steps: 4, width: 0.014, thickness: 0.005, flutes: 1, rootTaper: 0.9, refUp: v3(0, 0, 1),
    }));
  }
  // Slitted sinister left eye
  starEye.merge(buildSculptSphere({
    rx: 0.024, ry: 0.009, rz: 0.010,
    cx: -0.034, cy: 1.615, cz: 0.150,
    segsU: 12, segsV: 10,
  }));

  const grin = buildLoft({
    name: 'Saggi_SinisterGrin',
    pts: [v3(0.042, 1.525, 0.142), v3(0.0, 1.515, 0.156), v3(-0.056, 1.555, 0.132)],
    steps: 12, radial: 10, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (_, a) => [Math.cos(a) * 0.012, Math.sin(a) * 0.014],
  }).inGroup('Saggi_HeadGroup', headPiv);
  grin.materialHint = pinkLips;
  parts.push(redNose, grin);

  // Curved Purple Wizard-Jester Hat + Red Zigzag Hatband + Golden Tip Bell!
  const hatBrim = buildSculptSheet({
    name: 'Saggi_HatBrim',
    segsU: 28, segsV: 8,
    evalPt: (u, v) => {
      const a = u * Math.PI * 2;
      const r = 0.085 + v * 0.155;
      const curl = Math.sin(a * 2) * v * 0.045;
      return v3(Math.cos(a) * r, 1.67 + curl + v * 0.02, Math.sin(a) * r + 0.04);
    },
    thickFn: () => [0.008, 0.006],
  }).inGroup('Saggi_HeadGroup', headPiv);
  hatBrim.materialHint = purpleHat;

  const hatCone = buildLoft({
    name: 'Saggi_CurvedJesterCone',
    pts: [
      v3(0, 1.66, 0.04),
      v3(-0.04, 1.84, 0.02),
      v3(-0.16, 1.94, 0.02),
      v3(-0.26, 1.82, 0.05),
    ],
    steps: 22, radial: 20, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const r = 0.095 * Math.pow(Math.max(0.03, 1 - t), 0.85);
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
  }).inGroup('Saggi_HeadGroup', headPiv);
  hatCone.materialHint = purpleHat;

  const hatRedBand = buildLoft({
    name: 'Saggi_RedZigzagBand',
    pts: [v3(0, 1.665, 0.04), v3(-0.015, 1.745, 0.032)],
    steps: 6, radial: 20, taperCaps: false, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const zig = t > 0.7 ? (1 - Math.abs(Math.sin(a * 5)) * 0.22) : 1.0;
      return [Math.cos(a) * 0.098 * zig, Math.sin(a) * 0.098 * zig];
    },
  }).inGroup('Saggi_HeadGroup', headPiv);
  hatRedBand.materialHint = redCollar;

  // Golden Bell on Hat Tip!
  starEye.merge(buildSculptSphere({
    rx: 0.030, ry: 0.030, rz: 0.030,
    cx: -0.27, cy: 1.80, cz: 0.05,
    segsU: 14, segsV: 12,
  }));
  starEye.inGroup('Saggi_HeadGroup', headPiv);
  parts.push(hatBrim, hatCone, hatRedBand, starEye);

  // Multi-Pointed Red Jester Collar with Golden Bells on Every Tip!
  const collarSpikes = new MeshPart('Saggi_RedJesterCollar', redCollar);
  const collarBells = new MeshPart('Saggi_CollarBells', bellGold);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.35;
    const tx = Math.cos(a) * 0.32;
    const tz = Math.sin(a) * 0.24;
    const ty = 1.44 + Math.sin(i * 1.7) * 0.04;
    collarSpikes.merge(buildHairBlade({
      pts: [
        v3(Math.cos(a) * 0.06, 1.40, Math.sin(a) * 0.06),
        v3(tx * 0.55, 1.43, tz * 0.55),
        v3(tx, ty, tz),
      ],
      steps: 8, width: 0.048, thickness: 0.008, flutes: 1, rootTaper: 0.85, refUp: v3(0, 1, 0),
    }));
    collarBells.merge(buildSculptSphere({
      rx: 0.022, ry: 0.022, rz: 0.022,
      cx: tx * 1.04, cy: ty, cz: tz * 1.04,
      segsU: 12, segsV: 10,
    }));
  }
  parts.push(collarSpikes, collarBells);

  // Slender Harlequin Blue Tunic + Puffed Blue Shoulders + White Sleeves + Crossed Purple Clawed Gloves (`Saggi_WeaponArmGroup`)!
  parts.push(buildAnatomicalTorso({
    name: 'Saggi_JesterTorso',
    pelvisY: 0.86,
    chestY: 1.40,
    shoulderWidth: 0.175,
    waistWidth: 0.105,
    hipWidth: 0.135,
    chestDepth: 0.105,
    neckRadius: 0.040,
    muscular: 0.35,
    leanFwd: 0.03,
    mat: blueTunic,
  }));

  for (const side of [-1, 1]) {
    const puff = buildSculptSphere({
      name: `Saggi_PuffShoulder_${side > 0 ? 'L' : 'R'}`,
      rx: 0.095, ry: 0.092, rz: 0.092,
      cx: side * 0.21, cy: 1.36, cz: 0.01,
      segsU: 20, segsV: 16,
    });
    puff.materialHint = blueTunic;
    parts.push(puff);
  }

  // Sinister Crossed Arms with Oversized Purple Jester Gloves (`Saggi_WeaponArmGroup`)!
  const wPiv = [-0.21, 1.34, 0.01];
  parts.push(...buildBentLimb({
    name: 'Saggi_Arm_L',
    upperPts: [[0.21, 1.34, 0.01], [0.24, 1.14, 0.08], [0.16, 1.02, 0.18]],
    lowerPts: [[0.16, 1.02, 0.18], [0.04, 1.12, 0.26], [-0.05, 1.24, 0.30]],
    rRoot: 0.042, rMid: 0.036, rEnd: 0.034,
    muscular: 0.2,
    upperMat: clownWhite,
  }));
  parts.push(buildHand({
    name: 'Saggi_ClawGlove_L',
    wrist: [-0.05, 1.24, 0.30],
    side: 1, pose: 'claw', scale: 1.42, rot: [-0.4, -0.35, 0.2], mat: purpleHat,
  }));

  parts.push(...buildBentLimb({
    name: 'Saggi_Arm_R',
    upperPts: [[-0.21, 1.34, 0.01], [-0.24, 1.14, 0.08], [-0.16, 1.00, 0.18]],
    lowerPts: [[-0.16, 1.00, 0.18], [-0.02, 1.10, 0.24], [0.07, 1.20, 0.28]],
    rRoot: 0.042, rMid: 0.036, rEnd: 0.034,
    muscular: 0.2,
    upperMat: clownWhite,
    groupName: 'Saggi_WeaponArmGroup',
    groupPivot: wPiv,
  }));
  parts.push(buildHand({
    name: 'Saggi_ClawGlove_R',
    wrist: [0.07, 1.20, 0.28],
    side: -1, pose: 'claw', scale: 1.42, rot: [-0.4, 0.35, -0.2], mat: purpleHat,
    groupName: 'Saggi_WeaponArmGroup',
    groupPivot: wPiv,
  }));

  // Slender Jester Legs & Curled-Toe Purple Jester Shoes with Golden Toe Bells!
  for (const side of [-1, 1]) {
    const hipX = side * 0.105;
    const ankleX = side * 0.145;
    const ankleZ = side > 0 ? 0.03 : -0.02;
    parts.push(...buildBentLimb({
      name: `Saggi_Leg_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[hipX, 0.88, 0.0], [hipX * 1.15, 0.66, ankleZ * 0.5 + 0.02], [ankleX * 0.96, 0.46, ankleZ * 0.8 + 0.02]],
      lowerPts: [[ankleX * 0.96, 0.46, ankleZ * 0.8 + 0.02], [ankleX, 0.26, ankleZ], [ankleX, 0.12, ankleZ]],
      rRoot: 0.062, rMid: 0.048, rEnd: 0.038,
      muscular: 0.35,
      upperMat: side > 0 ? purpleHat : blueTunic,
      lowerMat: clownWhite,
    }));
    const shoe = buildLoft({
      name: `Saggi_CurlShoe_${side > 0 ? 'L' : 'R'}`,
      pts: [
        v3(ankleX, 0.13, ankleZ - 0.02),
        v3(ankleX, 0.03, ankleZ + 0.08),
        v3(ankleX, 0.05, ankleZ + 0.20),
        v3(ankleX, 0.14, ankleZ + 0.22),
      ],
      steps: 14, radial: 14, taperCaps: true, refUp: v3(0, 1, 0),
      profile: (t, a) => {
        const r = 0.046 * (1 - t * 0.78);
        return [Math.cos(a) * r, Math.sin(a) * r * 0.85];
      },
    });
    shoe.materialHint = purpleHat;
    parts.push(shoe);
  }

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/66602787-base.glb'), parts);
}

// ------------------------------------------------------------
// 5. 17985575 — Lord of D. (龙之统治者)
// ------------------------------------------------------------
function buildLordOfD() {
  const tanSkin = matFromMaps('LoD_TanSkin', makeSkinSet(TEX_DIR, 'lod_skin', {
    base: [198, 122, 68], shadow: [122, 64, 30], warm: [224, 148, 88], rough: 0.46,
  }));
  const dragonBone = matFromMaps('LoD_DragonBone', makeBoneSet(TEX_DIR, 'lod_bone', {
    base: [212, 198, 162], shadow: [112, 98, 72], rough: 0.42,
  }));
  const ivoryClaw = matFromMaps('LoD_IvoryFangs', makeBoneSet(TEX_DIR, 'lod_fang', {
    base: [244, 242, 232], shadow: [158, 152, 136], rough: 0.28,
  }));
  const darkSuit = matFromMaps('LoD_BlackSuit', makeFabricSet(TEX_DIR, 'lod_suit', {
    base: [18, 22, 28], fold: [6, 8, 12], highlight: [42, 48, 62], leather: true, rough: 0.44,
  }));
  const midnightCape = matFromMaps('LoD_MidnightCape', makeFabricSet(TEX_DIR, 'lod_cape', {
    base: [16, 42, 92], fold: [6, 16, 44], highlight: [46, 118, 168], rough: 0.52,
  }));
  const yellowEye = matFromMaps('LoD_GlowingEye', makeCrystalSet(TEX_DIR, 'lod_eye', {
    base: [248, 208, 28], core: [255, 252, 168], rim: [138, 96, 8],
  }), { emissiveFactor: [0.85, 0.68, 0.12] });

  const parts = [];
  const headPiv = [0, 1.44, 0.02];

  // Stern Sorcerer Face peering from inside the Dragon-Skull Helmet (`LoD_HeadGroup`)!
  parts.push(...buildAnimeHead({
    prefix: 'LoD',
    headGroup: 'LoD_HeadGroup',
    neckBase: headPiv,
    headCenter: [0, 1.56, 0.04],
    scale: 0.94,
    expression: 'stern',
    skinMat: tanSkin,
    eyeMat: yellowEye,
    browMat: darkSuit,
  }));

  // Iconic Horned Dragon-Skull Helmet enclosing his head with Gaping Upper & Lower Fangs!
  const skullHelm = new MeshPart('LoD_DragonSkullHelm', dragonBone);
  const skullFangs = new MeshPart('LoD_SkullFangs', ivoryClaw);

  // Upper dragon cranium + snout visor
  skullHelm.merge(buildSculptSphere({
    rx: 0.118, ry: 0.115, rz: 0.135,
    cx: 0, cy: 1.64, cz: 0.04,
    segsU: 28, segsV: 22,
    deform: (x, y, z) => {
      if (z > 0.04 && y < -0.02) y += 0.03; // open upper jaw arch over face
      return [x, y, z];
    },
  }));
  // Twin curved upper dragon horns!
  for (const side of [-1, 1]) {
    skullHelm.merge(buildLoft({
      pts: [v3(side * 0.065, 1.72, 0.04), v3(side * 0.085, 1.83, 0.02), v3(side * 0.055, 1.92, -0.02)],
      steps: 12, radial: 12, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => {
        const r = 0.034 * Math.pow(Math.max(0.04, 1 - t), 0.85);
        return [Math.cos(a) * r, Math.sin(a) * r];
      },
    }));
    // Cheekbone jaw mandibles framing face into chin guard!
    skullHelm.merge(buildLoft({
      pts: [v3(side * 0.105, 1.60, 0.04), v3(side * 0.082, 1.50, 0.10), v3(0, 1.45, 0.135)],
      steps: 10, radial: 10, taperCaps: true, refUp: v3(0, 1, 0),
      profile: (_, a) => [Math.cos(a) * 0.022, Math.sin(a) * 0.020],
    }));
    // Upper fangs hanging down over forehead!
    skullFangs.merge(buildLoft({
      pts: [v3(side * 0.052, 1.61, 0.155), v3(side * 0.048, 1.55, 0.160)],
      steps: 6, radial: 8, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => [Math.cos(a) * 0.014 * (1 - t * 0.88), Math.sin(a) * 0.012 * (1 - t * 0.88)],
    }));
  }
  // Center chin fang spike
  skullFangs.merge(buildLoft({
    pts: [v3(0, 1.46, 0.145), v3(0, 1.41, 0.155)],
    steps: 6, radial: 8, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (t, a) => [Math.cos(a) * 0.015 * (1 - t * 0.88), Math.sin(a) * 0.014 * (1 - t * 0.88)],
  }));
  skullHelm.inGroup('LoD_HeadGroup', headPiv);
  skullFangs.inGroup('LoD_HeadGroup', headPiv);
  parts.push(skullHelm, skullFangs);

  // Dark Sorcerer Bodysuit + Skeletal Dragon-Ribbone Cuirass & Pelvis + 3-Clawed Dragon-Foot Pauldrons!
  parts.push(buildAnatomicalTorso({
    name: 'LoD_SorcererTorso',
    pelvisY: 0.88,
    chestY: 1.46,
    shoulderWidth: 0.215,
    waistWidth: 0.135,
    hipWidth: 0.165,
    chestDepth: 0.125,
    neckRadius: 0.055,
    muscular: 0.72,
    leanFwd: 0.04,
    mat: darkSuit,
  }));

  const ribArmor = new MeshPart('LoD_SkeletalRibCuirass', dragonBone);
  const pauldronClaws = new MeshPart('LoD_ShoulderTalons', ivoryClaw);
  // Central sternum bone column & Prominent Exterior Skeletal Dragon Ribcage!
  ribArmor.merge(buildLoft({
    pts: [v3(0, 1.42, 0.155), v3(0, 1.18, 0.172), v3(0, 0.92, 0.150)],
    steps: 14, radial: 12, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (t, a) => [Math.cos(a) * (0.052 - t * 0.012), Math.sin(a) * 0.026],
  }));
  for (const side of [-1, 1]) {
    // 4 pairs of prominent skeletal dragon ribs wrapping OUTSIDE torso!
    for (let k = 0; k < 4; k++) {
      const ry = 1.38 - k * 0.090;
      const wScale = 1 - k * 0.06;
      ribArmor.merge(buildLoft({
        pts: [
          v3(side * 0.02, ry, 0.172),
          v3(side * 0.14 * wScale, ry + 0.015, 0.152),
          v3(side * 0.21 * wScale, ry + 0.035, 0.04),
        ],
        steps: 12, radial: 10, taperCaps: true, refUp: v3(0, 1, 0),
        profile: (t, a) => [Math.cos(a) * 0.022 * (1 - t * 0.35), Math.sin(a) * 0.018 * (1 - t * 0.35)],
      }));
    }
    // Iconic 3-Clawed Dragon-Foot Shoulder Pauldrons gripping snugly over shoulders!
    for (let c = -1; c <= 1; c++) {
      const cz = c * 0.052;
      ribArmor.merge(buildLoft({
        pts: [
          v3(side * 0.15, 1.49, cz - 0.02),
          v3(side * 0.25, 1.54, cz + 0.02),
          v3(side * 0.31, 1.45, cz + 0.06),
        ],
        steps: 10, radial: 10, taperCaps: true, refUp: v3(0, 1, 0),
        profile: (_, a) => [Math.cos(a) * 0.028, Math.sin(a) * 0.026],
      }));
      pauldronClaws.merge(buildLoft({
        pts: [v3(side * 0.30, 1.46, cz + 0.05), v3(side * 0.34, 1.37, cz + 0.09)],
        steps: 6, radial: 8, taperCaps: true, refUp: v3(0, 1, 0),
        profile: (t, a) => [Math.cos(a) * 0.022 * (1 - t * 0.88), Math.sin(a) * 0.020 * (1 - t * 0.88)],
      }));
    }
  }
  // Bone pelvis armor
  ribArmor.merge(buildLoft({
    pts: [v3(0, 0.86, 0.0), v3(0, 0.96, 0.0)],
    steps: 6, radial: 24, taperCaps: false, refUp: v3(1, 0, 0),
    profile: (_, a) => [Math.cos(a) * 0.175, Math.sin(a) * 0.135],
  }));
  parts.push(ribArmor, pauldronClaws);

  // High-Collared Midnight-Blue Sorcerer Cape (`LoD_Cape`)!
  const collar = new MeshPart('LoD_HighCollar', midnightCape);
  for (const side of [-1, 1]) {
    collar.merge(buildHairBlade({
      pts: [v3(side * 0.10, 1.46, -0.06), v3(side * 0.22, 1.68, -0.10), v3(side * 0.30, 1.88, -0.14)],
      steps: 12, width: 0.095, thickness: 0.012, flutes: 1, rootTaper: 0.85, refUp: v3(0, 0, 1),
    }));
  }
  parts.push(collar);
  parts.push(buildFlowingCape({
    name: 'LoD_MidnightCape',
    shoulderY: 1.48,
    shoulderWidth: 0.24,
    bottomY: 0.08,
    bottomWidth: 0.56,
    billowBack: 0.28,
    pleats: 7,
    thickness: 0.012,
    mat: midnightCape,
  }));

  // Dramatic Twin Outstretched Spellcasting Hands (`LoD_WeaponArmGroup`)!
  const wPiv = [-0.22, 1.38, 0.02];
  for (const side of [-1, 1]) {
    const isRight = side < 0;
    const wrist = [side * 0.18, 1.24, 0.38];
    parts.push(...buildBentLimb({
      name: `LoD_Arm_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[side * 0.22, 1.38, 0.02], [side * 0.26, 1.28, 0.14], [side * 0.22, 1.24, 0.26]],
      lowerPts: [[side * 0.22, 1.24, 0.26], [side * 0.20, 1.24, 0.32], wrist],
      rRoot: 0.058, rMid: 0.050, rEnd: 0.044,
      muscular: 0.65,
      upperMat: dragonBone,
      groupName: isRight ? 'LoD_WeaponArmGroup' : undefined,
      groupPivot: isRight ? wPiv : undefined,
    }));
    parts.push(buildHand({
      name: `LoD_CastingHand_${side > 0 ? 'L' : 'R'}`,
      wrist,
      side, pose: 'claw', scale: 1.36, rot: [-0.25, side * -0.15, 0], mat: tanSkin,
      groupName: isRight ? 'LoD_WeaponArmGroup' : undefined,
      groupPivot: isRight ? wPiv : undefined,
    }));
  }

  // Bone-Greave Legs & Armored Boots!
  for (const side of [-1, 1]) {
    const hipX = side * 0.115;
    const ankleX = side * 0.165;
    const ankleZ = side > 0 ? 0.03 : -0.03;
    parts.push(...buildBentLimb({
      name: `LoD_Leg_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[hipX, 0.88, 0.0], [hipX * 1.2, 0.66, ankleZ * 0.5 + 0.02], [ankleX * 0.96, 0.46, ankleZ * 0.8 + 0.02]],
      lowerPts: [[ankleX * 0.96, 0.46, ankleZ * 0.8 + 0.02], [ankleX, 0.28, ankleZ], [ankleX, 0.16, ankleZ]],
      rRoot: 0.078, rMid: 0.064, rEnd: 0.052,
      muscular: 0.72,
      upperMat: darkSuit,
      lowerMat: dragonBone,
    }));
    parts.push(...buildHeroicBoot({
      name: `LoD_Boot_${side > 0 ? 'L' : 'R'}`,
      anklePos: [ankleX, 0.17, ankleZ],
      toeDirYaw: side * -0.14,
      scale: 0.98,
      armored: true,
      mat: dragonBone,
    }));
  }

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/17985575-base.glb'), parts);
}

console.log('1/5 Building Vorse Raider (14898066)...');
console.log(buildVorseRaider().bytes, 'bytes');
console.log('2/5 Building La Jinn (97590747)...');
console.log(buildLaJinn().bytes, 'bytes');
console.log('3/5 Building Battle Ox (5053103)...');
console.log(buildBattleOx().bytes, 'bytes');
console.log('4/5 Building Saggi the Dark Clown (66602787)...');
console.log(buildSaggiDarkClown().bytes, 'bytes');
console.log('5/5 Building Lord of D. (17985575)...');
console.log(buildLordOfD().bytes, 'bytes');
