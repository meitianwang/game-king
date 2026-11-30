// ============================================================
// Batch D Official-Art Generator (5 Iconic Dragons & Dragon Riders)
//  1. 28279543 Curse of Dragon (诅咒之龙)
//  2. 6368038  Gaia The Fierce Knight (暗黑骑士盖亚)
//  3. 66889139 Gaia the Dragon Champion (龙骑士盖亚)
//  4. 89631139 Blue-Eyes White Dragon (青眼白龙)
//  5. 23995346 Blue-Eyes Ultimate Dragon (青眼究极龙)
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
  buildHeroicBoot, buildClawFoot, buildRibbedWing,
} from './char-lib.mjs';

const ROOT = '/Users/meitianwang/workspace/gameking';
const TEX_DIR = path.join(ROOT, 'assets/models/tex/batch-d');

function shiftPart(part, dx, dy, dz) {
  part.transform((x, y, z) => [x + dx, y + dy, z + dz]);
  if (part.group && part.group.pivot) {
    part.group.pivot = [part.group.pivot[0] + dx, part.group.pivot[1] + dy, part.group.pivot[2] + dz];
  }
  return part;
}

// ------------------------------------------------------------
// Reusable High-Detail Curse of Dragon Assembly (used by 28279543 & 66889139)
// ------------------------------------------------------------
function buildCurseOfDragonAssembly(prefix, mats, offsetY = 0) {
  const { goldChitin, crimsonCore, fangBone } = mats;
  const parts = [];

  // S-Curved Segmented Skeletal-Armored Wyvern Spine & Thorax!
  const body = new MeshPart(`${prefix}_SegmentedBody`, goldChitin);
  const vents = new MeshPart(`${prefix}_CrimsonVents`, crimsonCore);

  body.merge(buildLoft({
    pts: [
      v3(0, 0.92, -0.34),
      v3(0, 1.06, -0.10),
      v3(0, 1.18, 0.14),
      v3(0, 1.28, 0.34),
    ],
    steps: 24, radial: 24, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (t, a) => {
      const seg = 1 + Math.sin(t * Math.PI * 12) * 0.10;
      const rx = (0.11 + Math.sin(t * Math.PI * 0.85) * 0.08) * seg;
      const ry = (0.12 + Math.sin(t * Math.PI * 0.85) * 0.09) * seg;
      return [Math.cos(a) * rx, Math.sin(a) * ry];
    },
  }));

  // Twin long swept-upward dorsal horns + ventral scythe claws!
  for (const side of [-1, 1]) {
    body.merge(buildLoft({
      pts: [
        v3(side * 0.11, 1.16, -0.06),
        v3(side * 0.24, 1.48, -0.16),
        v3(side * 0.32, 1.82, -0.26),
      ],
      steps: 14, radial: 12, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => {
        const r = 0.036 * Math.pow(Math.max(0.03, 1 - t), 0.85);
        return [Math.cos(a) * r, Math.sin(a) * r];
      },
    }));
    // Ventral scythe talons under chest
    body.merge(buildLoft({
      pts: [
        v3(side * 0.09, 1.02, 0.08),
        v3(side * 0.12, 0.72, 0.12),
        v3(side * 0.10, 0.52, 0.22),
      ],
      steps: 12, radial: 12, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => {
        const r = 0.038 * Math.pow(Math.max(0.04, 1 - t), 0.82);
        return [Math.cos(a) * r * 0.75, Math.sin(a) * r];
      },
    }));
    // Crimson ribbed gill vents along flanks
    for (let k = 0; k < 4; k++) {
      vents.merge(buildSculptSphere({
        rx: 0.018, ry: 0.026, rz: 0.038,
        cx: side * 0.145, cy: 1.08 + k * 0.045, cz: -0.06 + k * 0.09,
        segsU: 12, segsV: 10,
      }));
    }
  }
  parts.push(body, vents);

  // Serpentine Coiled Segmented Tail (`<prefix>_TailGroup`) with Crimson Inner Core & Twin Forked Tail Blades!
  const tPiv = [0, 0.92, -0.34];
  const tailSegs = new MeshPart(`${prefix}_SegmentedTail`, goldChitin);
  const tailCore = new MeshPart(`${prefix}_TailCrimsonCore`, crimsonCore);
  const tailCurve = [
    v3(0, 0.92, -0.34),
    v3(0.08, 0.74, -0.62),
    v3(0.14, 0.44, -0.78),
    v3(0.02, 0.18, -0.68),
    v3(-0.08, 0.08, -0.44),
    v3(0.0, 0.22, -0.22),
  ];
  tailSegs.merge(buildLoft({
    pts: tailCurve, steps: 32, radial: 18, taperCaps: true, refUp: v3(1, 0, 0),
    profile: (t, a) => {
      const seg = 1 + Math.sin(t * Math.PI * 18) * 0.14;
      const r = (0.092 * (1 - t * 0.68) + 0.014) * seg;
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
  }));
  tailCore.merge(buildLoft({
    pts: tailCurve, steps: 28, radial: 12, taperCaps: true, refUp: v3(1, 0, 0),
    profile: (t, a) => {
      const r = 0.072 * (1 - t * 0.68) + 0.010;
      return [Math.cos(a) * r * 0.75, Math.sin(a) * r * 1.12];
    },
  }));
  for (const side of [-1, 1]) {
    tailSegs.merge(buildHairBlade({
      pts: [v3(0.0, 0.22, -0.22), v3(side * 0.07, 0.36, -0.08), v3(side * 0.13, 0.52, 0.04)],
      steps: 10, width: 0.042, thickness: 0.014, flutes: 1, ridgeSharp: 0.88, rootTaper: 0.85, refUp: v3(0, 1, 0),
    }));
  }
  tailSegs.inGroup(`${prefix}_TailGroup`, tPiv);
  tailCore.inGroup(`${prefix}_TailGroup`, tPiv);
  parts.push(tailSegs, tailCore);

  // Iconic Curse of Dragon Skull (`<prefix>_HeadGroup`) + Nasal Scythe Horn + Crimson Vents + Roaring Jaw!
  const hPiv = [0, 1.28, 0.34];
  const skull = new MeshPart(`${prefix}_DragonSkull`, goldChitin);
  skull.merge(buildLoft({
    pts: [v3(0, 1.28, 0.34), v3(0, 1.32, 0.52), v3(0, 1.28, 0.78)],
    steps: 18, radial: 22, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (t, a) => {
      const w = 0.115 * (1 - t * 0.25) + (t > 0.65 ? 0.035 : 0); // bulbous nasal tip like card art!
      const h = 0.095 * (1 - t * 0.30);
      return [Math.cos(a) * w, Math.sin(a) * h];
    },
  }));
  // Huge downward-curving nasal horn!
  skull.merge(buildLoft({
    pts: [v3(0, 1.29, 0.76), v3(0, 1.18, 0.94), v3(0, 0.96, 1.02)],
    steps: 14, radial: 14, taperCaps: true, refUp: v3(1, 0, 0),
    profile: (t, a) => {
      const r = 0.046 * Math.pow(Math.max(0.03, 1 - t), 0.85);
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
  }));
  // Twin tall swept-back crown horns!
  for (const side of [-1, 1]) {
    skull.merge(buildLoft({
      pts: [v3(side * 0.075, 1.36, 0.44), v3(side * 0.13, 1.66, 0.36), v3(side * 0.18, 1.96, 0.24)],
      steps: 14, radial: 12, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => {
        const r = 0.036 * Math.pow(Math.max(0.03, 1 - t), 0.85);
        return [Math.cos(a) * r, Math.sin(a) * r];
      },
    }));
  }
  skull.inGroup(`${prefix}_HeadGroup`, hPiv);
  parts.push(skull);

  const headCrimson = new MeshPart(`${prefix}_EyesAndSnoutVents`, crimsonCore);
  for (const side of [-1, 1]) {
    // Fierce crimson eyes + snout gill vents!
    headCrimson.merge(buildSculptSphere({
      rx: 0.022, ry: 0.018, rz: 0.026,
      cx: side * 0.088, cy: 1.28, cz: 0.54,
      segsU: 12, segsV: 10,
    }));
    headCrimson.merge(buildSculptSphere({
      rx: 0.020, ry: 0.016, rz: 0.038,
      cx: side * 0.078, cy: 1.29, cz: 0.70,
      segsU: 12, segsV: 10,
    }));
  }
  headCrimson.inGroup(`${prefix}_HeadGroup`, hPiv);
  parts.push(headCrimson);

  // Lower Roaring Jaw + Chin Horn + Sharp Ivory Fangs!
  const jaw = new MeshPart(`${prefix}_LowerJaw`, goldChitin);
  jaw.merge(buildLoft({
    pts: [v3(0, 1.20, 0.44), v3(0, 1.04, 0.62), v3(0, 0.94, 0.74)],
    steps: 12, radial: 16, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (t, a) => [Math.cos(a) * (0.072 * (1 - t * 0.45)), Math.sin(a) * 0.036],
  }));
  // Forward-curving chin spike!
  jaw.merge(buildLoft({
    pts: [v3(0, 0.94, 0.73), v3(0, 0.90, 0.86), v3(0, 0.95, 0.96)],
    steps: 10, radial: 12, taperCaps: true, refUp: v3(1, 0, 0),
    profile: (t, a) => {
      const r = 0.030 * (1 - t * 0.9);
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
  }));
  jaw.inGroup(`${prefix}_HeadGroup`, hPiv);
  parts.push(jaw);

  const fangs = new MeshPart(`${prefix}_Fangs`, fangBone);
  for (const side of [-1, 1]) {
    fangs.merge(buildLoft({
      pts: [v3(side * 0.055, 1.23, 0.66), v3(side * 0.052, 1.12, 0.68)],
      steps: 6, radial: 10, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => [Math.cos(a) * 0.015 * (1 - t * 0.9), Math.sin(a) * 0.015 * (1 - t * 0.9)],
    }));
    fangs.merge(buildLoft({
      pts: [v3(side * 0.042, 0.98, 0.69), v3(side * 0.042, 1.09, 0.69)],
      steps: 6, radial: 10, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => [Math.cos(a) * 0.014 * (1 - t * 0.9), Math.sin(a) * 0.014 * (1 - t * 0.9)],
    }));
  }
  fangs.inGroup(`${prefix}_HeadGroup`, hPiv);
  parts.push(fangs);

  // Scythe-Bladed Golden Wyvern Wings (`<prefix>_WingLGroup` & `<prefix>_WingRGroup`)!
  const wingLPiv = [0.14, 1.22, 0.10];
  const wingLParts = buildRibbedWing({
    prefix,
    root: wingLPiv,
    span: 1.38,
    chord: 0.88,
    sweepBack: 0.24,
    rise: 0.62,
    boneMat: goldChitin,
    membraneMat: goldChitin,
    groupName: `${prefix}_WingLGroup`,
  });
  for (const wp of wingLParts) {
    parts.push(wp);
    const mir = wp.cloneMirrorX(wp.name.replace('_L_', '_R_'));
    mir.inGroup(`${prefix}_WingRGroup`, [-wingLPiv[0], wingLPiv[1], wingLPiv[2]]);
    parts.push(mir);
  }

  if (offsetY !== 0) {
    for (const p of parts) shiftPart(p, 0, offsetY, 0);
  }
  return parts;
}

// ------------------------------------------------------------
// Reusable High-Detail Gaia Knight Rider Assembly (used by 6368038 & 66889139)
// ------------------------------------------------------------
function buildGaiaRiderAssembly(prefix, mats, basePos = [0, 0, 0]) {
  const { azureArmor, crimsonHorn, silverGuard, darkSuit, greySkin, goldTrim } = mats;
  const [bx, by, bz] = basePos;
  const parts = [];
  const headPiv = [bx, by + 1.48, bz + 0.06];

  // Azure & Crimson Multi-Horned Samurai-Knight Helm + Pale Grey Stern Face!
  const face = buildSculptSphere({
    name: `${prefix}_KnightFace`,
    rx: 0.068, ry: 0.082, rz: 0.075,
    cx: bx, cy: by + 1.56, cz: bz + 0.08,
    segsU: 24, segsV: 20,
  }).inGroup(`${prefix}_HeadGroup`, headPiv);
  face.materialHint = greySkin;
  parts.push(face);

  const helm = new MeshPart(`${prefix}_AzureHelm`, azureArmor);
  helm.merge(buildSculptSphere({
    rx: 0.088, ry: 0.098, rz: 0.095,
    cx: bx, cy: by + 1.60, cz: bz + 0.07,
    segsU: 28, segsV: 22,
  }));
  helm.inGroup(`${prefix}_HeadGroup`, headPiv);
  parts.push(helm);

  const helmHorns = new MeshPart(`${prefix}_HelmCrimsonHorns`, crimsonHorn);
  // Central crest horn + twin upper horns + twin downward cheek tusks + glowing red visor!
  helmHorns.merge(buildHairBlade({
    pts: [v3(bx, by + 1.65, bz + 0.14), v3(bx, by + 1.79, bz + 0.11), v3(bx, by + 1.88, bz + 0.02)],
    steps: 10, width: 0.028, thickness: 0.012, flutes: 1, ridgeSharp: 0.85, rootTaper: 0.7, refUp: v3(1, 0, 0),
  }));
  for (const side of [-1, 1]) {
    // Glowing red visor slits
    helmHorns.merge(buildSculptSphere({
      rx: 0.022, ry: 0.010, rz: 0.014,
      cx: bx + side * 0.032, cy: by + 1.575, cz: bz + 0.155,
      segsU: 12, segsV: 10,
    }));
    // Swept-up side horns
    helmHorns.merge(buildLoft({
      pts: [v3(bx + side * 0.075, by + 1.63, bz + 0.08), v3(bx + side * 0.16, by + 1.74, bz + 0.07), v3(bx + side * 0.21, by + 1.84, bz + 0.04)],
      steps: 10, radial: 10, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => [Math.cos(a) * 0.022 * (1 - t * 0.9), Math.sin(a) * 0.018 * (1 - t * 0.9)],
    }));
    // Downward mandible cheek horns
    helmHorns.merge(buildLoft({
      pts: [v3(bx + side * 0.078, by + 1.58, bz + 0.09), v3(bx + side * 0.085, by + 1.48, bz + 0.12), v3(bx + side * 0.055, by + 1.40, bz + 0.15)],
      steps: 10, radial: 10, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => [Math.cos(a) * 0.018 * (1 - t * 0.9), Math.sin(a) * 0.015 * (1 - t * 0.9)],
    }));
  }
  helmHorns.inGroup(`${prefix}_HeadGroup`, headPiv);
  parts.push(helmHorns);

  // Muscular Rider Torso + Azure Cuirass + Crimson-Finned Pauldrons!
  const torso = buildAnatomicalTorso({
    name: `${prefix}_RiderTorso`,
    pelvisY: by + 0.94,
    chestY: by + 1.48,
    shoulderWidth: 0.205,
    waistWidth: 0.125,
    hipWidth: 0.150,
    chestDepth: 0.115,
    neckRadius: 0.048,
    muscular: 0.85,
    leanFwd: 0.06,
    mat: darkSuit,
  });
  shiftPart(torso, bx, 0, bz);
  parts.push(torso);

  const cuirass = buildSculptSheet({
    name: `${prefix}_AzureCuirass`,
    segsU: 28, segsV: 14,
    evalPt: (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.5;
      const y = by + 1.46 * (1 - v) + 1.14 * v;
      return v3(bx + Math.sin(ang) * (0.19 - v * 0.04), y, bz + Math.cos(ang) * 0.128 + 0.04);
    },
    thickFn: () => [0.010, 0.006],
  });
  cuirass.materialHint = azureArmor;
  parts.push(cuirass);

  const pauldronFins = new MeshPart(`${prefix}_CrimsonPauldronFins`, crimsonHorn);
  for (const side of [-1, 1]) {
    const pld = buildSculptSheet({
      name: `${prefix}_Pauldron_${side > 0 ? 'L' : 'R'}`,
      segsU: 18, segsV: 12,
      evalPt: (u, v) => {
        const ang = (u - 0.5) * Math.PI * 1.1;
        return v3(bx + side * (0.15 + v * 0.17), by + 1.46 - v * 0.08 + Math.sin(v * Math.PI) * 0.04, bz + Math.sin(ang) * 0.11 + 0.03);
      },
      thickFn: () => [0.010, 0.007],
    });
    pld.materialHint = azureArmor;
    parts.push(pld);

    pauldronFins.merge(buildHairBlade({
      pts: [v3(bx + side * 0.20, by + 1.49, bz + 0.03), v3(bx + side * 0.30, by + 1.57, bz + 0.01), v3(bx + side * 0.38, by + 1.53, bz - 0.02)],
      steps: 10, width: 0.034, thickness: 0.012, flutes: 1, ridgeSharp: 0.85, rootTaper: 0.75, refUp: v3(0, 1, 0),
    }));
  }
  parts.push(pauldronFins);

  // Both Arms with Ribbed Silver Vambraces + Twin Giant Crimson Conical Spiral Jousting Lances!
  for (const side of [-1, 1]) {
    const isRight = side < 0;
    const armPiv = [bx + side * 0.20, by + 1.40, bz + 0.03];
    const wrist = [bx + side * 0.30, by + 1.16, bz + 0.20];
    const grp = isRight ? `${prefix}_WeaponArmGroup` : undefined;
    const grpPiv = isRight ? armPiv : undefined;

    parts.push(...buildBentLimb({
      name: `${prefix}_Arm_${side > 0 ? 'L' : 'R'}`,
      upperPts: [armPiv, [bx + side * 0.28, by + 1.28, bz + 0.08], [bx + side * 0.32, by + 1.19, bz + 0.12]],
      lowerPts: [[bx + side * 0.32, by + 1.19, bz + 0.12], [bx + side * 0.31, by + 1.17, bz + 0.16], wrist],
      rRoot: 0.050, rMid: 0.044, rEnd: 0.038,
      muscular: 0.8,
      upperMat: darkSuit,
      lowerMat: silverGuard,
      groupName: grp,
      groupPivot: grpPiv,
    }));
    parts.push(buildHand({
      name: `${prefix}_Hand_${side > 0 ? 'L' : 'R'}`,
      wrist,
      side, pose: 'grip', scale: 0.94, rot: [-1.2, side * -0.15, 0], mat: greySkin,
      groupName: grp,
      groupPivot: grpPiv,
    }));

    // Giant Crimson Spiral Jousting Lance!
    const lance = new MeshPart(`${prefix}_CrimsonLance_${side > 0 ? 'L' : 'R'}`, crimsonHorn);
    const lx = wrist[0], ly = wrist[1], lz = wrist[2];
    const yawIn = side * -0.10;
    // Rear counter-shaft
    lance.merge(buildLoft({
      pts: [v3(lx - yawIn * 0.4, ly + 0.06, lz - 0.38), v3(lx, ly, lz + 0.08)],
      steps: 8, radial: 12, taperCaps: true, refUp: v3(0, 1, 0),
      profile: (_, a) => [Math.cos(a) * 0.020, Math.sin(a) * 0.020],
    }));
    // Massive flared vamplate cone + long lethal jousting tip projecting forward!
    lance.merge(buildLoft({
      pts: [
        v3(lx, ly, lz + 0.06),
        v3(lx + yawIn * 0.15, ly - 0.02, lz + 0.18),
        v3(lx + yawIn * 0.55, ly - 0.08, lz + 0.62),
        v3(lx + yawIn * 1.05, ly - 0.15, lz + 1.16),
      ],
      steps: 24, radial: 20, taperCaps: true, refUp: v3(0, 1, 0),
      profile: (t, a) => {
        const coneR = t < 0.14
          ? 0.022 + (t / 0.14) * 0.086
          : 0.108 * Math.pow(Math.max(0.02, 1 - (t - 0.14) / 0.86), 0.86);
        const flute = 1 + Math.sin(a * 6 + t * 10) * 0.04;
        return [Math.cos(a) * coneR * flute, Math.sin(a) * coneR * flute];
      },
    }));
    if (grp) lance.inGroup(grp, grpPiv);
    parts.push(lance);
  }

  // Astride Straddling Cavalry Legs with Azure Kneecaps & Ribbed Silver Greaves!
  for (const side of [-1, 1]) {
    parts.push(...buildBentLimb({
      name: `${prefix}_RiderLeg_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[bx + side * 0.11, by + 0.96, bz], [bx + side * 0.22, by + 0.82, bz + 0.10], [bx + side * 0.25, by + 0.68, bz + 0.16]],
      lowerPts: [[bx + side * 0.25, by + 0.68, bz + 0.16], [bx + side * 0.24, by + 0.50, bz + 0.08], [bx + side * 0.22, by + 0.36, bz + 0.02]],
      rRoot: 0.066, rMid: 0.054, rEnd: 0.044,
      muscular: 0.75,
      upperMat: darkSuit,
      lowerMat: silverGuard,
    }));
    const knee = buildSculptSphere({
      name: `${prefix}_KneeGuard_${side > 0 ? 'L' : 'R'}`,
      rx: 0.045, ry: 0.058, rz: 0.040,
      cx: bx + side * 0.25, cy: by + 0.69, cz: bz + 0.18,
      segsU: 14, segsV: 12,
    });
    knee.materialHint = azureArmor;
    parts.push(knee);
    const boot = buildLoft({
      name: `${prefix}_StirrupBoot_${side > 0 ? 'L' : 'R'}`,
      pts: [v3(bx + side * 0.22, by + 0.38, bz + 0.02), v3(bx + side * 0.22, by + 0.24, bz + 0.14)],
      steps: 8, radial: 14, taperCaps: true, refUp: v3(0, 1, 0),
      profile: (t, a) => [Math.cos(a) * 0.044 * (1 - t * 0.45), Math.sin(a) * 0.052 * (1 - t * 0.45)],
    });
    boot.materialHint = azureArmor;
    parts.push(boot);
  }

  return parts;
}

// ------------------------------------------------------------
// 1. 28279543 — Curse of Dragon (诅咒之龙)
// ------------------------------------------------------------
function buildCurseOfDragon() {
  const mats = {
    goldChitin: matFromMaps('CoD_GoldChitin', makeMetalSet(TEX_DIR, 'cod_gold', {
      base: [192, 188, 72], edge: [248, 246, 152], dark: [72, 74, 20], metallic: 0.72, rough: 0.30,
    })),
    crimsonCore: matFromMaps('CoD_CrimsonCore', makeScaleSet(TEX_DIR, 'cod_crimson', {
      base: [218, 34, 28], edge: [255, 118, 92], crevice: [86, 8, 8], rough: 0.34,
    }), { emissiveFactor: [0.35, 0.06, 0.05] }),
    fangBone: matFromMaps('CoD_FangBone', makeBoneSet(TEX_DIR, 'cod_fang', {
      base: [236, 240, 244], shadow: [148, 162, 174], rough: 0.30,
    })),
  };
  const parts = buildCurseOfDragonAssembly('CoD', mats, 0);
  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/28279543-base.glb'), parts);
}

// ------------------------------------------------------------
// 2. 6368038 — Gaia The Fierce Knight (暗黑骑士盖亚)
// ------------------------------------------------------------
function buildGaiaFierceKnight() {
  const riderMats = {
    azureArmor: matFromMaps('Gaia_AzureArmor', makeMetalSet(TEX_DIR, 'gaia_azure', {
      base: [24, 126, 214], edge: [118, 212, 255], dark: [8, 46, 98], metallic: 0.86, rough: 0.22,
    })),
    crimsonHorn: matFromMaps('Gaia_CrimsonLance', makeMetalSet(TEX_DIR, 'gaia_crimson', {
      base: [216, 28, 42], edge: [255, 138, 148], dark: [92, 8, 16], metallic: 0.80, rough: 0.22,
    })),
    silverGuard: matFromMaps('Gaia_SilverSteel', makeMetalSet(TEX_DIR, 'gaia_silver', {
      base: [214, 224, 236], edge: [255, 255, 255], dark: [96, 108, 124], metallic: 0.90, rough: 0.20,
    })),
    darkSuit: matFromMaps('Gaia_BlackSuit', makeFabricSet(TEX_DIR, 'gaia_suit', {
      base: [24, 30, 36], fold: [8, 10, 14], highlight: [58, 72, 84], leather: true, rough: 0.44,
    })),
    greySkin: matFromMaps('Gaia_GreySkin', makeSkinSet(TEX_DIR, 'gaia_skin', {
      base: [162, 178, 172], shadow: [108, 124, 118], warm: [176, 184, 178], rough: 0.48,
    })),
    goldTrim: matFromMaps('Gaia_GoldHarness', makeMetalSet(TEX_DIR, 'gaia_gold', {
      base: [236, 194, 52], edge: [255, 242, 148], dark: [138, 98, 18], metallic: 0.88, rough: 0.22,
    })),
  };
  const violetCoat = matFromMaps('Gaia_HorseCoat', makeSkinSet(TEX_DIR, 'gaia_horse', {
    base: [116, 68, 168], shadow: [58, 28, 98], warm: [152, 98, 208], rough: 0.42,
  }));
  const goldMane = matFromMaps('Gaia_GoldenMane', makeHairSet(TEX_DIR, 'gaia_mane', {
    root: [168, 132, 24], mid: [236, 206, 58], tip: [255, 244, 132], rough: 0.36,
  }));

  const parts = buildGaiaRiderAssembly('Gaia', riderMats, [0, 0.14, -0.02]);

  // Muscular Galloping Deep-Violet Warhorse + Azure/Crimson Chanfron Helm + Golden Mane & Tail!
  const horse = new MeshPart('Gaia_WarhorseBody', violetCoat);
  // Muscular horse barrel, broad chest & haunches
  horse.merge(buildLoft({
    pts: [v3(0, 0.92, -0.44), v3(0, 0.94, -0.06), v3(0, 1.02, 0.34), v3(0, 1.28, 0.56), v3(0, 1.06, 0.82)],
    steps: 28, radial: 24, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (t, a) => {
      let rx = 0.18, ry = 0.20;
      if (t > 0.55 && t < 0.82) { rx = 0.115; ry = 0.145; } // muscular arched equine neck
      else if (t >= 0.82) { rx = 0.088 * (1 - (t - 0.82) * 2.2); ry = 0.095 * (1 - (t - 0.82) * 2.0); } // equine muzzle
      return [Math.cos(a) * rx, Math.sin(a) * ry];
    },
  }));
  // 4 Muscular Equine Legs with Shoulder/Thigh Deltoids, Knees & Fetlocks!
  for (const side of [-1, 1]) {
    parts.push(...buildBentLimb({
      name: `Gaia_HorseHindLeg_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[side * 0.15, 0.90, -0.36], [side * 0.18, 0.64, -0.50], [side * 0.16, 0.44, -0.44]],
      lowerPts: [[side * 0.16, 0.44, -0.44], [side * 0.16, 0.24, -0.36], [side * 0.16, 0.06, -0.34]],
      rRoot: 0.105, rMid: 0.068, rEnd: 0.046,
      muscular: 0.95,
      upperMat: violetCoat,
    }));
    const raised = side < 0;
    parts.push(...buildBentLimb({
      name: `Gaia_HorseForeLeg_${side > 0 ? 'L' : 'R'}`,
      upperPts: raised
        ? [[side * 0.15, 0.94, 0.32], [side * 0.18, 0.76, 0.48], [side * 0.17, 0.64, 0.56]]
        : [[side * 0.15, 0.94, 0.32], [side * 0.17, 0.68, 0.40], [side * 0.16, 0.46, 0.44]],
      lowerPts: raised
        ? [[side * 0.17, 0.64, 0.56], [side * 0.16, 0.52, 0.48], [side * 0.15, 0.44, 0.40]]
        : [[side * 0.16, 0.46, 0.44], [side * 0.15, 0.24, 0.46], [side * 0.15, 0.06, 0.48]],
      rRoot: 0.095, rMid: 0.062, rEnd: 0.044,
      muscular: 0.92,
      upperMat: violetCoat,
    }));
  }
  parts.push(horse);

  // Silver Equine Hooves + Azure/Crimson Horned Horse Chanfron Armor!
  const hooves = new MeshPart('Gaia_HorseHooves', riderMats.silverGuard);
  for (const [hx, hy, hz] of [[-0.16, 0.04, -0.34], [0.16, 0.04, -0.34], [0.15, 0.04, 0.48], [-0.15, 0.42, 0.38]]) {
    hooves.merge(buildLoft({
      pts: [v3(hx, hy + 0.06, hz - 0.01), v3(hx, hy - 0.02, hz + 0.03)],
      steps: 6, radial: 14, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => [Math.cos(a) * (0.045 + t * 0.012), Math.sin(a) * (0.048 + t * 0.015)],
    }));
  }
  parts.push(hooves);

  const chanfron = buildSculptSheet({
    name: 'Gaia_HorseChanfron',
    segsU: 16, segsV: 12,
    evalPt: (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.25;
      const cz = 0.58 + v * 0.22;
      const cy = 1.35 - v * 0.22;
      return v3(Math.sin(ang) * 0.095, cy + Math.cos(ang) * 0.05, cz + Math.cos(ang) * 0.06);
    },
    thickFn: () => [0.009, 0.006],
  });
  chanfron.materialHint = riderMats.azureArmor;
  parts.push(chanfron);

  const horseHorns = new MeshPart('Gaia_HorseChanfronHorns', riderMats.crimsonHorn);
  horseHorns.merge(buildHairBlade({
    pts: [v3(0, 1.36, 0.62), v3(0, 1.48, 0.54), v3(0, 1.54, 0.42)],
    steps: 10, width: 0.036, thickness: 0.012, flutes: 1, ridgeSharp: 0.85, rootTaper: 0.75, refUp: v3(1, 0, 0),
  }));
  for (const side of [-1, 1]) {
    horseHorns.merge(buildLoft({
      pts: [v3(side * 0.09, 1.24, 0.64), v3(side * 0.14, 1.12, 0.70), v3(side * 0.11, 1.00, 0.76)],
      steps: 10, radial: 10, taperCaps: true, refUp: v3(0, 1, 0),
      profile: (t, a) => [Math.cos(a) * 0.020 * (1 - t * 0.9), Math.sin(a) * 0.016 * (1 - t * 0.9)],
    }));
  }
  parts.push(horseHorns);

  // Flowing Golden Horse Mane & Sweeping Tail!
  const mane = new MeshPart('Gaia_HorseManeAndTail', goldMane);
  for (let i = 0; i < 6; i++) {
    const f = i / 5;
    mane.merge(buildHairBlade({
      pts: [
        v3(0, 1.34 - f * 0.24, 0.52 - f * 0.22),
        v3((i % 2 ? 0.04 : -0.04), 1.44 - f * 0.20, 0.38 - f * 0.22),
        v3((i % 2 ? 0.08 : -0.08), 1.40 - f * 0.18, 0.22 - f * 0.22),
      ],
      steps: 10, width: 0.046, thickness: 0.016, flutes: 2, ridgeSharp: 0.78, rootTaper: 0.55, refUp: v3(1, 0, 0),
    }));
  }
  mane.merge(buildHairBlade({
    pts: [v3(0, 0.96, -0.46), v3(0, 1.04, -0.68), v3(0.04, 0.78, -0.84), v3(0.0, 0.48, -0.78)],
    steps: 16, width: 0.095, thickness: 0.036, flutes: 3, ridgeSharp: 0.72, rootTaper: 0.45, refUp: v3(1, 0, 0),
  }));
  parts.push(mane);

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/6368038-base.glb'), parts);
}

// ------------------------------------------------------------
// 3. 66889139 — Gaia the Dragon Champion (龙骑士盖亚)
// ------------------------------------------------------------
function buildGaiaDragonChampion() {
  const dragonMats = {
    goldChitin: matFromMaps('GDC_DragonGold', makeMetalSet(TEX_DIR, 'gdc_dgold', {
      base: [194, 190, 74], edge: [250, 248, 156], dark: [74, 76, 22], metallic: 0.72, rough: 0.30,
    })),
    crimsonCore: matFromMaps('GDC_DragonCrimson', makeScaleSet(TEX_DIR, 'gdc_dcrimson', {
      base: [218, 34, 28], edge: [255, 118, 92], crevice: [86, 8, 8], rough: 0.34,
    }), { emissiveFactor: [0.35, 0.06, 0.05] }),
    fangBone: matFromMaps('GDC_FangBone', makeBoneSet(TEX_DIR, 'gdc_fang', {
      base: [236, 240, 244], shadow: [148, 162, 174], rough: 0.30,
    })),
  };
  const riderMats = {
    azureArmor: matFromMaps('GDC_AzureArmor', makeMetalSet(TEX_DIR, 'gdc_azure', {
      base: [24, 126, 214], edge: [118, 212, 255], dark: [8, 46, 98], metallic: 0.86, rough: 0.22,
    })),
    crimsonHorn: matFromMaps('GDC_CrimsonLance', makeMetalSet(TEX_DIR, 'gdc_crimson', {
      base: [216, 28, 42], edge: [255, 138, 148], dark: [92, 8, 16], metallic: 0.80, rough: 0.22,
    })),
    silverGuard: matFromMaps('GDC_SilverSteel', makeMetalSet(TEX_DIR, 'gdc_silver', {
      base: [214, 224, 236], edge: [255, 255, 255], dark: [96, 108, 124], metallic: 0.90, rough: 0.20,
    })),
    darkSuit: matFromMaps('GDC_BlackSuit', makeFabricSet(TEX_DIR, 'gdc_suit', {
      base: [24, 30, 36], fold: [8, 10, 14], highlight: [58, 72, 84], leather: true, rough: 0.44,
    })),
    greySkin: matFromMaps('GDC_GreySkin', makeSkinSet(TEX_DIR, 'gdc_skin', {
      base: [162, 178, 172], shadow: [108, 124, 118], warm: [176, 184, 178], rough: 0.48,
    })),
    goldTrim: dragonMats.goldChitin,
  };

  // Fuse Curse of Dragon + Gaia Rider mounted proudly on its armored spine!
  const parts = [
    ...buildCurseOfDragonAssembly('GDC', dragonMats, 0),
    ...buildGaiaRiderAssembly('GDC_Rider', riderMats, [0, 0.32, 0.02]),
  ];
  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/66889139-base.glb'), parts);
}

// ------------------------------------------------------------
// Reusable Iconic Blue-Eyes Dragon Head & Ribbed Serpentine Neck Builder
// ------------------------------------------------------------
function buildBlueEyesHeadAndNeck({
  prefix, headGroup, jawGroup, neckPts, headYaw = 0, headPitch = 0, scale = 1.0, crimsonCrest = false, mats,
}) {
  const { silverScale, bellyPlate, sapphireEye, fangWhite, tongueRed, crestMark } = mats;
  const parts = [];

  // Ribbed Serpentine Dragon Neck!
  const neck = buildLoft({
    name: `${prefix}_SerpentineNeck`,
    pts: neckPts.map(p => v3(...p)),
    steps: 26, radial: 24, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const rib = Math.sin(a) > 0.15 ? 1 + Math.sin(t * Math.PI * 16) * 0.08 : 1.0;
      const r = (0.145 * (1 - t * 0.34)) * scale * rib;
      const dorsal = Math.sin(a) < -0.75 ? 1.15 : 1.0;
      return [Math.cos(a) * r * 0.92, Math.sin(a) * r * dorsal];
    },
  });
  neck.materialHint = silverScale;
  parts.push(neck);

  // Head Pivot at tip of serpentine neck!
  const hPiv = neckPts[neckPts.length - 1];
  const xf = (lx, ly, lz) => {
    const p = rotXYZ([lx * scale, ly * scale, lz * scale], headPitch, headYaw, 0);
    return v3(hPiv[0] + p[0], hPiv[1] + p[1], hPiv[2] + p[2]);
  };
  const xfArr = (lx, ly, lz) => {
    const p = rotXYZ([lx * scale, ly * scale, lz * scale], headPitch, headYaw, 0);
    return [hPiv[0] + p[0], hPiv[1] + p[1], hPiv[2] + p[2]];
  };

  // Iconic Aerodynamic Swept-Back Crown Shield + Snout + Brow Crests + Cheek Spikes!
  const skull = new MeshPart(`${prefix}_DragonSkull`, silverScale);
  // Upper snout & cranium
  skull.merge(buildLoft({
    pts: [xf(0, 0.04, -0.06), xf(0, 0.06, 0.16), xf(0, 0.01, 0.38), xf(0, -0.05, 0.50)],
    steps: 20, radial: 24, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (t, a) => {
      const w = (0.145 * (1 - Math.pow(t, 1.5) * 0.62)) * scale;
      const h = (0.105 * (1 - Math.pow(t, 1.4) * 0.55)) * scale;
      const ridge = Math.sin(a) > 0.6 ? 1.16 : 1.0;
      return [Math.cos(a) * w, Math.sin(a) * h * ridge];
    },
  }));
  // Swept-Back Pointed Aerodynamic Crown Shield (signature Blue-Eyes silhouette!)
  skull.merge(buildSculptSheet({
    segsU: 24, segsV: 18,
    evalPt: (u, v) => {
      const taper = Math.sin(Math.pow(v, 0.72) * Math.PI); // tapers cleanly to pointed tip at v=1!
      const sideX = (u - 0.5) * 2 * (0.02 + taper * 0.175);
      const archY = 0.07 + v * 0.28 - Math.abs(u - 0.5) * 0.07 * taper;
      const sweepZ = 0.38 - v * 0.74;
      return xf(sideX, archY, sweepZ);
    },
    thickFn: (u, v) => {
      const th = (0.015 * (1 - v * 0.65)) * scale;
      return [th, th * 0.7];
    },
  }));
  // Twin Curved Brow Horns + Triple Cheek Spikes per Side!
  for (const side of [-1, 1]) {
    skull.merge(buildHairBlade({
      pts: [xf(side * 0.08, 0.10, 0.24), xf(side * 0.15, 0.22, 0.02), xf(side * 0.18, 0.32, -0.24)],
      steps: 14, width: 0.046 * scale, thickness: 0.018 * scale, flutes: 1, ridgeSharp: 0.88, rootTaper: 0.75, refUp: v3(0, 1, 0),
    }));
    for (let k = 0; k < 3; k++) {
      skull.merge(buildLoft({
        pts: [
          xf(side * 0.11, 0.02 - k * 0.035, 0.14 - k * 0.04),
          xf(side * (0.24 - k * 0.02), 0.05 - k * 0.03, -0.08 - k * 0.05),
        ],
        steps: 8, radial: 10, taperCaps: true, refUp: v3(0, 1, 0),
        profile: (t, a) => {
          const r = 0.024 * scale * (1 - t * 0.92);
          return [Math.cos(a) * r, Math.sin(a) * r * 0.75];
        },
      }));
    }
  }
  if (headGroup) skull.inGroup(headGroup, hPiv);
  parts.push(skull);

  // Optional Crimson Forehead Flame-Crest (signature Blue-Eyes Ultimate Dragon detail!)
  if (crimsonCrest && crestMark) {
    const mark = new MeshPart(`${prefix}_ForeheadCrest`, crestMark);
    mark.merge(buildHairBlade({
      pts: [xf(0, 0.03, 0.44), xf(0, 0.10, 0.30), xf(0, 0.15, 0.16)],
      steps: 10, width: 0.042 * scale, thickness: 0.008 * scale, flutes: 2, ridgeSharp: 0.8, rootTaper: 0.4, refUp: v3(0, 1, 0),
    }));
    if (headGroup) mark.inGroup(headGroup, hPiv);
    parts.push(mark);
  }

  // Deep Sapphire-Blue Dragon Eyes!
  const eyes = new MeshPart(`${prefix}_SapphireEyes`, sapphireEye);
  for (const side of [-1, 1]) {
    const ep = xfArr(side * 0.095, 0.045, 0.24);
    eyes.merge(buildSculptSphere({
      rx: 0.024 * scale, ry: 0.020 * scale, rz: 0.030 * scale,
      cx: ep[0], cy: ep[1], cz: ep[2],
      segsU: 16, segsV: 14,
    }));
  }
  if (headGroup) eyes.inGroup(headGroup, hPiv);
  parts.push(eyes);

  // Upper Razor Teeth Row!
  const upperTeeth = new MeshPart(`${prefix}_UpperTeeth`, fangWhite);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const f = i / 5;
      const tz = 0.18 + f * 0.24;
      const tx = side * (0.095 - f * 0.048);
      const ty = 0.00 - f * 0.035;
      upperTeeth.merge(buildLoft({
        pts: [xf(tx, ty, tz), xf(tx * 0.96, ty - 0.048, tz + 0.01)],
        steps: 5, radial: 8, taperCaps: true, refUp: v3(0, 0, 1),
        profile: (t, a) => {
          const r = 0.012 * scale * (1 - t * 0.92);
          return [Math.cos(a) * r, Math.sin(a) * r];
        },
      }));
    }
  }
  if (headGroup) upperTeeth.inGroup(headGroup, hPiv);
  parts.push(upperTeeth);

  // Articulated Roaring Lower Jaw + Crimson Tongue + Lower Razor Teeth!
  const jPiv = xfArr(0, -0.02, 0.08);
  const jawGrp = jawGroup || headGroup;
  const jawGrpPiv = jawGroup ? jPiv : hPiv;

  const jaw = new MeshPart(`${prefix}_LowerJaw`, silverScale);
  jaw.merge(buildLoft({
    pts: [xf(0, -0.03, 0.06), xf(0, -0.14, 0.24), xf(0, -0.22, 0.42)],
    steps: 14, radial: 18, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (t, a) => {
      const w = 0.095 * scale * (1 - t * 0.55);
      const h = 0.042 * scale * (1 - t * 0.35);
      return [Math.cos(a) * w, Math.sin(a) * h];
    },
  }));
  if (jawGrp) jaw.inGroup(jawGrp, jawGrpPiv);
  parts.push(jaw);

  const tongue = new MeshPart(`${prefix}_CrimsonTongue`, tongueRed);
  tongue.merge(buildLoft({
    pts: [xf(0, -0.06, 0.12), xf(0, -0.13, 0.26), xf(0, -0.17, 0.36)],
    steps: 10, radial: 12, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (t, a) => [Math.cos(a) * 0.046 * scale * (1 - t * 0.5), Math.sin(a) * 0.018 * scale],
  }));
  if (jawGrp) tongue.inGroup(jawGrp, jawGrpPiv);
  parts.push(tongue);

  const lowerTeeth = new MeshPart(`${prefix}_LowerTeeth`, fangWhite);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const f = i / 4;
      const tz = 0.18 + f * 0.20;
      const tx = side * (0.072 - f * 0.038);
      const ty = -0.11 - f * 0.09;
      lowerTeeth.merge(buildLoft({
        pts: [xf(tx, ty, tz), xf(tx, ty + 0.042, tz)],
        steps: 5, radial: 8, taperCaps: true, refUp: v3(0, 0, 1),
        profile: (t, a) => {
          const r = 0.011 * scale * (1 - t * 0.92);
          return [Math.cos(a) * r, Math.sin(a) * r];
        },
      }));
    }
  }
  if (jawGrp) lowerTeeth.inGroup(jawGrp, jawGrpPiv);
  parts.push(lowerTeeth);

  return parts;
}

function makeBlueEyesMats(tag) {
  return {
    silverScale: matFromMaps(`${tag}_SilverBlueScale`, makeMetalSet(TEX_DIR, `${tag}_silver`, {
      base: [204, 228, 250], edge: [252, 255, 255], dark: [72, 118, 168], metallic: 0.86, rough: 0.20,
    })),
    bellyPlate: matFromMaps(`${tag}_BellyArmor`, makeMetalSet(TEX_DIR, `${tag}_belly`, {
      base: [168, 204, 238], edge: [238, 248, 255], dark: [52, 92, 142], metallic: 0.82, rough: 0.24,
    })),
    wingMembrane: matFromMaps(`${tag}_WingMembrane`, makeScaleSet(TEX_DIR, `${tag}_wing`, {
      base: [152, 198, 242], edge: [228, 246, 255], crevice: [48, 88, 144], rough: 0.28,
    })),
    sapphireEye: matFromMaps(`${tag}_SapphireEye`, makeCrystalSet(TEX_DIR, `${tag}_eye`, {
      base: [18, 108, 242], core: [168, 236, 255], rim: [6, 32, 98],
    }), { emissiveFactor: [0.25, 0.65, 1.0] }),
    fangWhite: matFromMaps(`${tag}_IvoryFang`, makeBoneSet(TEX_DIR, `${tag}_fang`, {
      base: [246, 250, 255], shadow: [168, 186, 206], rough: 0.26,
    })),
    tongueRed: matFromMaps(`${tag}_TongueRed`, makeSkinSet(TEX_DIR, `${tag}_tongue`, {
      base: [198, 36, 52], shadow: [108, 12, 24], warm: [232, 68, 82], rough: 0.42,
    })),
    crestMark: matFromMaps(`${tag}_CrimsonCrest`, makeMetalSet(TEX_DIR, `${tag}_crest`, {
      base: [148, 24, 34], edge: [224, 68, 78], dark: [58, 8, 12], metallic: 0.65, rough: 0.30,
    })),
  };
}

// ------------------------------------------------------------
// 4. 89631139 — Blue-Eyes White Dragon (青眼白龙)
// ------------------------------------------------------------
function buildBlueEyesWhiteDragon() {
  const mats = makeBlueEyesMats('bewd');
  const parts = [];

  // Muscular Armored Dragon Torso + Layered Pectoral Shield!
  const body = new MeshPart('BEWD_ArmoredTorso', mats.silverScale);
  body.merge(buildLoft({
    pts: [v3(0, 0.72, -0.12), v3(0, 1.04, -0.02), v3(0, 1.38, 0.08)],
    steps: 20, radial: 26, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const rx = 0.19 + Math.sin(t * Math.PI * 0.85) * 0.08;
      const rz = 0.17 + Math.sin(t * Math.PI * 0.85) * 0.07;
      const keel = Math.sin(a) > 0.5 ? 1.18 : 1.0;
      return [Math.cos(a) * rx, Math.sin(a) * rz * keel];
    },
  }));
  // Layered shoulder & neck armor collar
  body.merge(buildSculptSheet({
    segsU: 26, segsV: 12,
    evalPt: (u, v) => {
      const ang = (u - 0.5) * Math.PI * 1.45;
      const r = 0.22 + (1 - v) * 0.04;
      return v3(Math.sin(ang) * r, 1.44 - v * 0.22, Math.cos(ang) * 0.18 + 0.06);
    },
    thickFn: () => [0.014, 0.008],
  }));
  parts.push(body);

  // Iconic S-Curved Serpentine Neck + Roaring Blue-Eyes Head (`BEWD_HeadGroup` & `BEWD_JawGroup`)!
  parts.push(...buildBlueEyesHeadAndNeck({
    prefix: 'BEWD',
    headGroup: 'BEWD_HeadGroup',
    jawGroup: 'BEWD_JawGroup',
    neckPts: [
      [0, 1.38, 0.08],
      [0, 1.62, -0.04],
      [0, 1.88, 0.04],
      [0, 2.02, 0.22],
    ],
    headYaw: 0,
    headPitch: 0.12,
    scale: 1.05,
    crimsonCrest: false,
    mats,
  }));

  // Muscular 3-Clawed Dragon Forelimbs!
  for (const side of [-1, 1]) {
    const wrist = [side * 0.30, 1.06, 0.34];
    parts.push(...buildBentLimb({
      name: `BEWD_Forearm_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[side * 0.24, 1.30, 0.06], [side * 0.34, 1.16, 0.14], [side * 0.34, 1.04, 0.22]],
      lowerPts: [[side * 0.34, 1.04, 0.22], [side * 0.32, 1.05, 0.28], wrist],
      rRoot: 0.078, rMid: 0.066, rEnd: 0.056,
      muscular: 0.85,
      upperMat: mats.silverScale,
    }));
    const claws = new MeshPart(`BEWD_ForeClaws_${side > 0 ? 'L' : 'R'}`, mats.fangWhite);
    for (let c = -1; c <= 1; c++) {
      claws.merge(buildLoft({
        pts: [
          v3(wrist[0] + c * 0.036, wrist[1] + 0.01, wrist[2]),
          v3(wrist[0] + c * 0.048, wrist[1] - 0.05, wrist[2] + 0.10),
          v3(wrist[0] + c * 0.052, wrist[1] - 0.14, wrist[2] + 0.15),
        ],
        steps: 10, radial: 10, taperCaps: true, refUp: v3(0, 1, 0),
        profile: (t, a) => {
          const r = 0.026 * Math.pow(Math.max(0.03, 1 - t), 0.82);
          return [Math.cos(a) * r, Math.sin(a) * r];
        },
      }));
    }
    parts.push(claws);
  }

  // Powerful Digitigrade Dragon Hind Legs & Grounded 3-Toed Talons!
  for (const side of [-1, 1]) {
    const ankle = [side * 0.28, 0.14, 0.04];
    parts.push(...buildBentLimb({
      name: `BEWD_HindLeg_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[side * 0.18, 0.78, -0.08], [side * 0.32, 0.62, 0.12], [side * 0.30, 0.46, 0.16]],
      lowerPts: [[side * 0.30, 0.46, 0.16], [side * 0.29, 0.30, -0.04], ankle],
      rRoot: 0.115, rMid: 0.085, rEnd: 0.068,
      muscular: 0.90,
      upperMat: mats.silverScale,
    }));
    parts.push(...buildClawFoot({
      name: `BEWD_TalonFoot_${side > 0 ? 'L' : 'R'}`,
      anklePos: ankle,
      toeCount: 3,
      toeLen: 0.22,
      spread: 0.44,
      scale: 1.15,
      skinMat: mats.silverScale,
      clawMat: mats.fangWhite,
    }));
  }

  // Sweeping Segmented Dragon Tail (`BEWD_TailGroup`)!
  const tailPiv = [0, 0.68, -0.16];
  const tail = buildLoft({
    name: 'BEWD_DragonTail',
    pts: [
      v3(0, 0.68, -0.16),
      v3(0.06, 0.42, -0.52),
      v3(0.18, 0.22, -0.84),
      v3(0.08, 0.16, -1.12),
      v3(-0.06, 0.32, -1.26),
    ],
    steps: 28, radial: 18, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (t, a) => {
      const seg = 1 + Math.sin(t * Math.PI * 18) * 0.08;
      const r = (0.135 * Math.pow(Math.max(0.04, 1 - t), 0.78)) * seg;
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
  }).inGroup('BEWD_TailGroup', tailPiv);
  tail.materialHint = mats.silverScale;
  parts.push(tail);

  // Colossal Bladed Silver-Blue Dragon Wings (`BEWD_WingLGroup` & `BEWD_WingRGroup`)!
  const wLPiv = [0.18, 1.36, -0.04];
  const wingL = buildRibbedWing({
    prefix: 'BEWD',
    root: wLPiv,
    span: 1.56,
    chord: 1.02,
    sweepBack: 0.34,
    rise: 0.74,
    boneMat: mats.silverScale,
    membraneMat: mats.wingMembrane,
    groupName: 'BEWD_WingLGroup',
  });
  for (const wp of wingL) {
    parts.push(wp);
    const mir = wp.cloneMirrorX(wp.name.replace('_L_', '_R_'));
    mir.inGroup('BEWD_WingRGroup', [-wLPiv[0], wLPiv[1], wLPiv[2]]);
    parts.push(mir);
  }

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/89631139-base.glb'), parts);
}

// ------------------------------------------------------------
// 5. 23995346 — Blue-Eyes Ultimate Dragon (青眼究极龙)
// ------------------------------------------------------------
function buildBlueEyesUltimateDragon() {
  const mats = makeBlueEyesMats('beud');
  const parts = [];

  // Massive Multi-Collared Fusion Dragon Thorax!
  const body = new MeshPart('BEUD_UltimateTorso', mats.silverScale);
  body.merge(buildLoft({
    pts: [v3(0, 0.76, -0.16), v3(0, 1.12, -0.04), v3(0, 1.48, 0.10)],
    steps: 22, radial: 28, taperCaps: true, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const rx = 0.25 + Math.sin(t * Math.PI * 0.85) * 0.11;
      const rz = 0.20 + Math.sin(t * Math.PI * 0.85) * 0.09;
      const keel = Math.sin(a) > 0.5 ? 1.20 : 1.0;
      return [Math.cos(a) * rx, Math.sin(a) * rz * keel];
    },
  }));
  // Triple Armored Neck-Root Collars!
  for (const [cx, cy, cz] of [[0, 1.48, 0.10], [0.22, 1.38, 0.08], [-0.22, 1.38, 0.08]]) {
    body.merge(buildLoft({
      pts: [v3(cx, cy - 0.06, cz - 0.02), v3(cx, cy + 0.08, cz + 0.02)],
      steps: 6, radial: 20, taperCaps: false, refUp: v3(0, 0, 1),
      profile: (t, a) => {
        const flare = 0.155 + t * 0.028;
        return [Math.cos(a) * flare, Math.sin(a) * flare];
      },
    }));
  }
  parts.push(body);

  // Central Towering Ultimate Head (`BEUD_HeadGroup` & `BEUD_JawGroup`)!
  parts.push(...buildBlueEyesHeadAndNeck({
    prefix: 'BEUD_Center',
    headGroup: 'BEUD_HeadGroup',
    jawGroup: 'BEUD_JawGroup',
    neckPts: [
      [0, 1.48, 0.10],
      [0, 1.78, -0.02],
      [0, 2.08, 0.08],
      [0, 2.24, 0.28],
    ],
    headYaw: 0,
    headPitch: 0.14,
    scale: 1.04,
    crimsonCrest: true,
    mats,
  }));

  // Left & Right Flanking Serpentine Necks & Roaring Ultimate Heads!
  for (const side of [-1, 1]) {
    const sideTag = side > 0 ? 'Left' : 'Right';
    parts.push(...buildBlueEyesHeadAndNeck({
      prefix: `BEUD_${sideTag}`,
      headGroup: undefined,
      jawGroup: undefined,
      neckPts: [
        [side * 0.22, 1.38, 0.08],
        [side * 0.44, 1.56, 0.04],
        [side * 0.62, 1.74, 0.16],
        [side * 0.68, 1.84, 0.36],
      ],
      headYaw: side * 0.28,
      headPitch: 0.18,
      scale: 0.94,
      crimsonCrest: true,
      mats,
    }));
  }

  // Muscular Spiked Dragon Forelimbs & Giant Claws!
  for (const side of [-1, 1]) {
    const wrist = [side * 0.38, 1.06, 0.38];
    parts.push(...buildBentLimb({
      name: `BEUD_Forearm_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[side * 0.30, 1.30, 0.06], [side * 0.44, 1.16, 0.16], [side * 0.42, 1.04, 0.26]],
      lowerPts: [[side * 0.42, 1.04, 0.26], [side * 0.40, 1.05, 0.32], wrist],
      rRoot: 0.086, rMid: 0.072, rEnd: 0.060,
      muscular: 0.88,
      upperMat: mats.silverScale,
    }));
    const claws = new MeshPart(`BEUD_ForeClaws_${side > 0 ? 'L' : 'R'}`, mats.fangWhite);
    // Elbow horn spike + 3 razor claws!
    claws.merge(buildLoft({
      pts: [v3(side * 0.42, 1.04, 0.22), v3(side * 0.50, 0.94, 0.08)],
      steps: 8, radial: 10, taperCaps: true, refUp: v3(0, 1, 0),
      profile: (t, a) => [Math.cos(a) * 0.028 * (1 - t * 0.9), Math.sin(a) * 0.028 * (1 - t * 0.9)],
    }));
    for (let c = -1; c <= 1; c++) {
      claws.merge(buildLoft({
        pts: [
          v3(wrist[0] + c * 0.038, wrist[1] + 0.01, wrist[2]),
          v3(wrist[0] + c * 0.052, wrist[1] - 0.05, wrist[2] + 0.11),
          v3(wrist[0] + c * 0.056, wrist[1] - 0.15, wrist[2] + 0.16),
        ],
        steps: 10, radial: 10, taperCaps: true, refUp: v3(0, 1, 0),
        profile: (t, a) => {
          const r = 0.028 * Math.pow(Math.max(0.03, 1 - t), 0.82);
          return [Math.cos(a) * r, Math.sin(a) * r];
        },
      }));
    }
    parts.push(claws);
  }

  // Heavy Digitigrade Hind Legs & Grounded Talons!
  for (const side of [-1, 1]) {
    const ankle = [side * 0.34, 0.15, 0.04];
    parts.push(...buildBentLimb({
      name: `BEUD_HindLeg_${side > 0 ? 'L' : 'R'}`,
      upperPts: [[side * 0.22, 0.82, -0.10], [side * 0.38, 0.64, 0.12], [side * 0.36, 0.48, 0.16]],
      lowerPts: [[side * 0.36, 0.48, 0.16], [side * 0.35, 0.31, -0.04], ankle],
      rRoot: 0.128, rMid: 0.095, rEnd: 0.074,
      muscular: 0.92,
      upperMat: mats.silverScale,
    }));
    parts.push(...buildClawFoot({
      name: `BEUD_TalonFoot_${side > 0 ? 'L' : 'R'}`,
      anklePos: ankle,
      toeCount: 3,
      toeLen: 0.24,
      spread: 0.46,
      scale: 1.22,
      skinMat: mats.silverScale,
      clawMat: mats.fangWhite,
    }));
  }

  // Sweeping Ultimate Dragon Tail (`BEUD_TailGroup`)!
  const tailPiv = [0, 0.72, -0.20];
  const tail = buildLoft({
    name: 'BEUD_UltimateTail',
    pts: [
      v3(0, 0.72, -0.20),
      v3(0.08, 0.44, -0.60),
      v3(0.20, 0.24, -0.96),
      v3(0.08, 0.18, -1.28),
      v3(-0.08, 0.36, -1.44),
    ],
    steps: 28, radial: 18, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (t, a) => {
      const seg = 1 + Math.sin(t * Math.PI * 18) * 0.09;
      const r = (0.155 * Math.pow(Math.max(0.04, 1 - t), 0.78)) * seg;
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
  }).inGroup('BEUD_TailGroup', tailPiv);
  tail.materialHint = mats.silverScale;
  parts.push(tail);

  // Gigantic Wide-Span Ultimate Dragon Wings (`BEUD_WingLGroup` & `BEUD_WingRGroup`)!
  const wLPiv = [0.24, 1.44, -0.08];
  const wingL = buildRibbedWing({
    prefix: 'BEUD',
    root: wLPiv,
    span: 1.78,
    chord: 1.14,
    sweepBack: 0.38,
    rise: 0.86,
    boneMat: mats.silverScale,
    membraneMat: mats.wingMembrane,
    groupName: 'BEUD_WingLGroup',
  });
  for (const wp of wingL) {
    parts.push(wp);
    const mir = wp.cloneMirrorX(wp.name.replace('_L_', '_R_'));
    mir.inGroup('BEUD_WingRGroup', [-wLPiv[0], wLPiv[1], wLPiv[2]]);
    parts.push(mir);
  }

  groundParts(parts, 0);
  return writeGLB(path.join(ROOT, 'assets/models/23995346-base.glb'), parts);
}

console.log('1/5 Building Curse of Dragon (28279543)...');
console.log(buildCurseOfDragon().bytes, 'bytes');
console.log('2/5 Building Gaia The Fierce Knight (6368038)...');
console.log(buildGaiaFierceKnight().bytes, 'bytes');
console.log('3/5 Building Gaia the Dragon Champion (66889139)...');
console.log(buildGaiaDragonChampion().bytes, 'bytes');
console.log('4/5 Building Blue-Eyes White Dragon (89631139)...');
console.log(buildBlueEyesWhiteDragon().bytes, 'bytes');
console.log('5/5 Building Blue-Eyes Ultimate Dragon (23995346)...');
console.log(buildBlueEyesUltimateDragon().bytes, 'bytes');
