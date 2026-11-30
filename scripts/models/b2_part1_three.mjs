#!/usr/bin/env node
/**
 * b2_part1_three.mjs
 * Builds 3 of the 6 Batch-2 monsters natively through Klaus 3D Studio 1.3.0:
 *   1. 17444133 — Kaiser Sea Horse (Cross Duel 11759_01J.fbx + seahorse helm, finned shield & golden trident)
 *   2. 30113682 — Judge Man (Cross Duel 06190_01J.fbx monarch plate/cape + 4-way cross-arrow crown, silver beard & war club)
 *   3. 6007213  — Armored Lizard (Cross Duel 04767_01J.fbx reptile rig + cobalt cranial horns, pauldrons & emerald throat)
 */
import path from 'node:path';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createStudio130Session,
  synthesizePbrSet,
  finalizeCharacterInStudio,
} from './studio130-pipeline.mjs';
import { worldMatrixOf } from '/Users/meitianwang/workspace/klaus/apps/desktop/dist/main/model3d/scene-math.js';

const CD_ROOT = '/tmp/ygo-community-models/cross_duel/Cross Duel Models';

function mergeAny(geoms) {
  const norm = geoms.map((src) => {
    const tmp = src.clone();
    if (!tmp.attributes.normal) tmp.computeVertexNormals();
    const g = tmp.index ? tmp.toNonIndexed() : tmp;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const cnt = g.attributes.position.count;
      const uv = new Float32Array(cnt * 2);
      uv.fill(0.5);
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    }
    return g;
  });
  return mergeGeometries(norm, false);
}

function geomToExtraPart(geom, name, bucket, matKey) {
  const tmp = geom.clone();
  if (!tmp.attributes.normal) tmp.computeVertexNormals();
  const g = tmp.index ? tmp.toNonIndexed() : tmp;
  const pos = g.attributes.position.array;
  const nrm = g.attributes.normal.array;
  let uv = g.attributes.uv?.array;
  if (!uv) {
    uv = new Float32Array((pos.length / 3) * 2);
    for (let i = 0; i < pos.length / 3; i++) {
      uv[i * 2] = 0.5;
      uv[i * 2 + 1] = 0.5;
    }
  }
  let idx;
  if (g.index) {
    idx = g.index.array;
  } else {
    idx = new Uint32Array(pos.length / 3);
    for (let i = 0; i < idx.length; i++) idx[i] = i;
  }
  return { name, bucket, matKey, positions: pos, normals: nrm, uvs: uv, indices: idx };
}

function mkTaperedHorn(pts, r0, r1, radial = 10) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  const steps = 16;
  const frames = curve.computeFrenetFrames(steps, false);
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = curve.getPointAt(t);
    const r = r0 * (1 - t) + r1 * t;
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      positions.push(
        p.x + (N.x * ca + B.x * sa) * r,
        p.y + (N.y * ca + B.y * sa) * r,
        p.z + (N.z * ca + B.z * sa) * r,
      );
      uvs.push(j / radial, t);
    }
  }
  const ring = radial + 1;
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * ring + j;
      const b = a + ring;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function transformGeom(g, pos, eulerDeg = [0, 0, 0], scale = [1, 1, 1]) {
  const q = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(eulerDeg[0]),
      THREE.MathUtils.degToRad(eulerDeg[1]),
      THREE.MathUtils.degToRad(eulerDeg[2]),
      'XYZ',
    ),
  );
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), q, new THREE.Vector3(...scale)));
  return g;
}

// ============================================================================
// 1. Kaiser Sea Horse (17444133)
// ============================================================================
async function buildKaiserSeaHorse(studio, sid) {
  const { svc, call, sessionTag } = studio;
  await call('model3d_scene', { id: sid, action: 'clear' });
  const dir = path.join(CD_ROOT, 'garum');
  await call('model3d_io', { id: sid, action: 'import', path: path.join(dir, '11759_01J.fbx') });

  // Pose Garum into Kaiser Sea Horse's regal abyssal knight stance (`art_17444133.jpg`):
  //   - Right arm (`-X_doc`) holds finned sea-dragon shield across right flank (`KSH_ShieldGroup`)
  //   - Left arm (`+X_doc`) grips tall golden double-crescent sea trident (`KSH_WeaponArmGroup`)
  await call('model3d_rig', {
    id: sid,
    action: 'pose',
    poses: [
      { bone: 'Spine01', world_axis_angle: [0, 0, 1, -10] },
      { bone: 'Spine02', world_axis_angle: [1, 0, 0, 8] },
      { bone: 'Head01', world_axis_angle: [0, 0, 1, 10] },
      { bone: 'Head01', world_axis_angle: [1, 0, 0, -6] },
      // Legs in wide sea-knight stance
      { bone: 'L_UpLeg01', world_axis_angle: [0, 1, 0, -14] },
      { bone: 'L_UpLeg01', world_axis_angle: [1, 0, 0, -10] },
      { bone: 'L_Leg01', world_axis_angle: [1, 0, 0, 14] },
      { bone: 'R_UpLeg01', world_axis_angle: [0, 1, 0, 14] },
      { bone: 'R_UpLeg01', world_axis_angle: [1, 0, 0, 8] },
      { bone: 'R_Leg01', world_axis_angle: [1, 0, 0, 10] },
      // Left arm (+X) lowered & bent forward gripping golden trident shaft
      { bone: 'L_Arm01', world_axis_angle: [0, 1, 0, 52] },
      { bone: 'L_Arm01', world_axis_angle: [0, 0, 1, -22] },
      { bone: 'L_ForeArm01', world_axis_angle: [0, 0, 1, -38] },
      { bone: 'L_ForeArm01', world_axis_angle: [1, 0, 0, 22] },
      { bone: 'L_Index01', world_axis_angle: [0, 1, 0, 75] },
      { bone: 'L_Middle01', world_axis_angle: [0, 1, 0, 75] },
      { bone: 'L_Ring01', world_axis_angle: [0, 1, 0, 75] },
      { bone: 'L_Pinky01', world_axis_angle: [0, 1, 0, 75] },
      // Right arm (-X) braced with sea-dragon buckler shield
      { bone: 'R_Arm01', world_axis_angle: [0, 1, 0, -48] },
      { bone: 'R_Arm01', world_axis_angle: [0, 0, 1, 20] },
      { bone: 'R_ForeArm01', world_axis_angle: [0, 0, 1, 44] },
      { bone: 'R_ForeArm01', world_axis_angle: [1, 0, 0, 18] },
      { bone: 'R_Index01', world_axis_angle: [0, 1, 0, -75] },
      { bone: 'R_Middle01', world_axis_angle: [0, 1, 0, -75] },
      { bone: 'R_Ring01', world_axis_angle: [0, 1, 0, -75] },
      { bone: 'R_Pinky01', world_axis_angle: [0, 1, 0, -75] },
    ],
  });
  await call('model3d_rig', { id: sid, action: 'bake_pose', keep_rig: true });

  const doc = svc.store.load(sid, sessionTag);
  const wHead = worldMatrixOf(doc, 'Head01');
  const wLHand = worldMatrixOf(doc, 'L_Hand01');
  const wRFore = worldMatrixOf(doc, 'R_ForeArm01');
  const headP = [wHead[12], wHead[13], wHead[14]];
  const lHandP = [wLHand[12], wLHand[13], wLHand[14]];
  const rForeP = [wRFore[12], wRFore[13], wRFore[14]];

  // 1A. Seahorse-dragon dorsal crest & cheek spines on Head01
  const helmParts = [
    mkTaperedHorn([
      [headP[0], headP[1] - 0.14, headP[2] + 0.08],
      [headP[0], headP[1] - 0.02, headP[2] + 0.24],
      [headP[0], headP[1] + 0.22, headP[2] + 0.42],
    ], 0.036, 0.004, 10),
  ];
  for (const s of [-1, 1]) {
    helmParts.push(
      mkTaperedHorn([
        [headP[0] + s * 0.07, headP[1] - 0.05, headP[2] + 0.08],
        [headP[0] + s * 0.22, headP[1] + 0.06, headP[2] + 0.16],
        [headP[0] + s * 0.36, headP[1] + 0.18, headP[2] + 0.22],
      ], 0.024, 0.003, 8),
      mkTaperedHorn([
        [headP[0] + s * 0.06, headP[1] - 0.04, headP[2] + 0.01],
        [headP[0] + s * 0.18, headP[1] + 0.05, headP[2] + 0.03],
        [headP[0] + s * 0.28, headP[1] + 0.15, headP[2] + 0.05],
      ], 0.018, 0.003, 8),
    );
  }
  const helmGeom = mergeAny(helmParts, false);

  // 1B. Golden Double-Crescent Sea Trident in Left Hand (`L_Hand01`)
  const tridentGeoms = [];
  // Long shaft standing from ground past shoulder (`z = 0.05 .. 2.55`)
  const shaft = new THREE.CylinderGeometry(0.022, 0.020, 2.48, 14);
  shaft.rotateX(Math.PI / 2); // align along +Z_doc
  shaft.translate(lHandP[0] + 0.04, lHandP[1] - 0.06, 1.29);
  tridentGeoms.push(shaft);
  // Central spearhead
  const spearTip = new THREE.ConeGeometry(0.052, 0.36, 8);
  spearTip.rotateX(Math.PI / 2);
  spearTip.translate(lHandP[0] + 0.04, lHandP[1] - 0.06, 2.66);
  tridentGeoms.push(spearTip);
  // Twin crescent prongs (`art_17444133.jpg` right side + lower crescent!)
  for (const [zOff, dirZ, span] of [[2.38, 1, 0.22], [0.42, -1, 0.18]]) {
    const collar = new THREE.SphereGeometry(0.048, 12, 10);
    collar.translate(lHandP[0] + 0.04, lHandP[1] - 0.06, zOff);
    tridentGeoms.push(collar);
    for (const s of [-1, 1]) {
      tridentGeoms.push(
        mkTaperedHorn([
          [lHandP[0] + 0.04, lHandP[1] - 0.06, zOff],
          [lHandP[0] + 0.04 + s * span * 0.72, lHandP[1] - 0.06, zOff + dirZ * 0.08],
          [lHandP[0] + 0.04 + s * span, lHandP[1] - 0.06, zOff + dirZ * 0.28],
        ], 0.024, 0.004, 10),
      );
    }
  }
  const tridentGeom = mergeAny(tridentGeoms, false);

  // 1C. Finned Sea-Dragon Buckler Shield on Right Forearm (`R_ForeArm01`)
  const shieldGeoms = [];
  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(0, -0.44);
  shieldShape.quadraticCurveTo(0.26, -0.22, 0.32, 0.12);
  shieldShape.lineTo(0.42, 0.36);
  shieldShape.quadraticCurveTo(0.18, 0.28, 0, 0.44);
  shieldShape.quadraticCurveTo(-0.18, 0.28, -0.42, 0.36);
  shieldShape.lineTo(-0.32, 0.12);
  shieldShape.quadraticCurveTo(-0.26, -0.22, 0, -0.44);
  const shieldPlate = new THREE.ExtrudeGeometry(shieldShape, {
    curveSegments: 20,
    depth: 0.034,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.016,
    bevelSegments: 4,
  });
  const spPos = shieldPlate.attributes.position;
  for (let i = 0; i < spPos.count; i++) {
    const sx = spPos.getX(i);
    spPos.setZ(i, spPos.getZ(i) - sx * sx * 0.38);
  }
  shieldPlate.computeVertexNormals();
  transformGeom(shieldPlate, [rForeP[0] - 0.18, rForeP[1] - 0.16, rForeP[2] - 0.04], [82, 0, 42]);
  shieldGeoms.push(shieldPlate);
  const shieldGeom = mergeAny(shieldGeoms, false);

  // Synthesize iridescent abyssal sea-blue / violet-indigo carapace PBR maps from Garum's texture
  const armorPbr = synthesizePbrSet(
    'ksh_armor',
    path.join(dir, 'tex_11759_01J_1_def.png'),
    {
      size: 1024,
      sharpness: 0.52,
      normalStrength: 3.1,
      gradePixel: (r, g, b) => {
        if (r > 165 && r > g * 1.45 && r > b * 1.35) return [255, 32, 48];
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (g >= r * 0.9 && lum > 0.22) {
          const hi = Math.pow(lum, 1.45);
          return [
            Math.min(255, 28 + hi * 66),
            Math.min(255, 42 + hi * 142),
            Math.min(255, 88 + hi * 145),
          ];
        }
        if (r > b + 30 && g > b + 20) {
          return [Math.min(255, r * 1.08), Math.min(255, g * 0.92), Math.max(25, b * 0.65)];
        }
        return [Math.min(255, r * 0.65 + 24), Math.min(255, g * 0.45 + 14), Math.min(255, b * 0.85 + 48)];
      },
      classifyPixel: (r, g, b) => {
        if (r > 200 && g < 80) {
          return { metallic: 0.2, roughness: 0.18, emissive: [1.0, 0.12, 0.16] };
        }
        return { metallic: 0.74, roughness: 0.28 };
      },
    },
  );

  return finalizeCharacterInStudio(studio, sid, {
    slug: 'kaiser-sea-horse',
    cardId: 17444133,
    name: 'KaiserSeaHorse',
    title: '凯撒海马 Kaiser Sea Horse',
    targetHeight: 2.46,
    flipV: false,
    defaultMaterialKey: 'KSH_ArmorMat',
    materials: {
      KSH_ArmorMat: { pbrSet: armorPbr, doubleSided: true },
      KSH_GoldTridentMat: { baseColor: [0.92, 0.74, 0.24], metallic: 0.88, roughness: 0.22, doubleSided: true },
      KSH_ShieldMat: { baseColor: [0.16, 0.38, 0.62], metallic: 0.80, roughness: 0.26, doubleSided: true },
    },
    extraParts: [
      geomToExtraPart(helmGeom, 'KSH_SeahorseCrest', 'head', 'KSH_ArmorMat'),
      geomToExtraPart(tridentGeom, 'KSH_GoldenTrident', 'weaponArm', 'KSH_GoldTridentMat'),
      geomToExtraPart(shieldGeom, 'KSH_SeaShield', 'shield', 'KSH_ShieldMat'),
    ],
    groups: {
      root: 'KSH_Root',
      head: { name: 'KSH_HeadGroup', pivotBone: 'Neck01', match: /^(Neck01|Head01|Head01_End)$/ },
      weaponArm: { name: 'KSH_WeaponArmGroup', pivotBone: 'L_Arm01', match: /^L_(Arm|ForeArm|Hand|Thumb|Index|Middle|Ring|Pinky|Elbow|FirstWing|SecondWing)/ },
      shield: { name: 'KSH_ShieldGroup', pivotBone: 'R_Arm01', match: /^R_(Arm|ForeArm|Hand|Thumb|Index|Middle|Ring|Pinky|Elbow|FirstWing|SecondWing)/ },
    },
  });
}

// ============================================================================
// 2. Judge Man (30113682)
// ============================================================================
async function buildJudgeMan(studio, sid) {
  const { svc, call, sessionTag } = studio;
  await call('model3d_scene', { id: sid, action: 'clear' });
  const dir = path.join(CD_ROOT, 'thestalos');
  await call('model3d_io', { id: sid, action: 'import', path: path.join(dir, '06190_01J.fbx') });

  // Pose Monarch full-plate body into Judge Man's towering judgment stance (`art_30113682.jpg`)
  await call('model3d_rig', {
    id: sid,
    action: 'pose',
    poses: [
      // Left arm (+X) lowered & bent so armored hand rests boldly by collar/chest
      { bone: 'L_Arm01', world_axis_angle: [0, 1, 0, 56] },
      { bone: 'L_Arm01', world_axis_angle: [0, 0, 1, -26] },
      { bone: 'L_ForeArm01', world_axis_angle: [0, 0, 1, -68] },
      { bone: 'L_ForeArm01', world_axis_angle: [1, 0, 0, 34] },
      { bone: 'L_Index01', world_axis_angle: [0, 1, 0, 55] },
      { bone: 'L_Middle01', world_axis_angle: [0, 1, 0, 60] },
      { bone: 'L_Ring01', world_axis_angle: [0, 1, 0, 65] },
      { bone: 'L_Pinky01', world_axis_angle: [0, 1, 0, 70] },
      // Right arm (-X) raised forward wielding the heavy Judge's War Club!
      { bone: 'R_Arm01', world_axis_angle: [0, 1, 0, -46] },
      { bone: 'R_Arm01', world_axis_angle: [0, 0, 1, 28] },
      { bone: 'R_ForeArm01', world_axis_angle: [0, 0, 1, 52] },
      { bone: 'R_ForeArm01', world_axis_angle: [1, 0, 0, 42] },
      { bone: 'R_Index01', world_axis_angle: [0, 1, 0, -78] },
      { bone: 'R_Middle01', world_axis_angle: [0, 1, 0, -78] },
      { bone: 'R_Ring01', world_axis_angle: [0, 1, 0, -78] },
      { bone: 'R_Pinky01', world_axis_angle: [0, 1, 0, -78] },
      // Slight authoritative wide leg stance
      { bone: 'L_UpLeg01', world_axis_angle: [0, 1, 0, -8] },
      { bone: 'R_UpLeg01', world_axis_angle: [0, 1, 0, 8] },
    ],
  });
  await call('model3d_rig', { id: sid, action: 'bake_pose', keep_rig: true });

  const doc = svc.store.load(sid, sessionTag);
  const wNeck = worldMatrixOf(doc, 'Neck01');
  const wRHand = worldMatrixOf(doc, 'R_Hand01');
  // Native scale of 06190_01J is ~8.5m tall! Neck01 is around [0, 0.085, 7.365]
  const hx = wNeck[12], hy = wNeck[13] - 0.14, hz = wNeck[14] + 0.56;
  const rHandP = [wRHand[12], wRHand[13], wRHand[14]];

  // 2A. Sculpt Judge Man's stern face, pointed ears, silver-white flowing beard & crown hair
  const faceGeoms = [];
  const cranium = new THREE.SphereGeometry(0.46, 24, 20);
  cranium.scale(0.88, 0.94, 1.08);
  cranium.translate(hx, hy + 0.04, hz + 0.04);
  faceGeoms.push(cranium);
  // Stern nose & closed-eye brow ridges + pointed ears
  for (const s of [-1, 1]) {
    const brow = new THREE.BoxGeometry(0.20, 0.08, 0.06);
    transformGeom(brow, [hx + s * 0.16, hy - 0.38, hz + 0.06], [0, s * -12, 0]);
    faceGeoms.push(brow);
    const eyelid = new THREE.SphereGeometry(0.085, 12, 8);
    eyelid.scale(1.15, 0.55, 0.55);
    eyelid.translate(hx + s * 0.16, hy - 0.37, hz + 0.0);
    faceGeoms.push(eyelid);
    // Pointed ear (`art_30113682.jpg`)
    faceGeoms.push(
      mkTaperedHorn([
        [hx + s * 0.36, hy - 0.05, hz - 0.02],
        [hx + s * 0.56, hy - 0.02, hz + 0.05],
        [hx + s * 0.72, hy + 0.04, hz + 0.14],
      ], 0.11, 0.015, 8),
    );
  }
  const faceGeom = mergeAny(faceGeoms, false);

  // Flowing vertically-fluted silver-white beard & swept crown hair (`art_30113682.jpg`)
  const hairGeoms = [];
  for (let k = -6; k <= 6; k++) {
    const t = k / 6;
    const bx = hx + t * 0.36;
    const by = hy - 0.34 + Math.abs(t) * 0.12;
    const len = 0.76 - Math.abs(t) * 0.22;
    hairGeoms.push(
      mkTaperedHorn([
        [bx * 0.92, by, hz - 0.14],
        [bx * 1.04, by - 0.05, hz - 0.14 - len * 0.52],
        [bx * 1.08, by - 0.02, hz - 0.14 - len],
      ], 0.078, 0.026, 8),
    );
  }
  // Mustache wings framing mouth
  for (const s of [-1, 1]) {
    hairGeoms.push(
      mkTaperedHorn([
        [hx + s * 0.04, hy - 0.42, hz - 0.12],
        [hx + s * 0.24, hy - 0.38, hz - 0.20],
        [hx + s * 0.40, hy - 0.28, hz - 0.34],
      ], 0.068, 0.022, 8),
    );
  }
  // Crown swept silver hair tufts rising above helmet band (`art_30113682.jpg` top!)
  for (let k = -5; k <= 5; k++) {
    const t = k / 5;
    hairGeoms.push(
      mkTaperedHorn([
        [hx + t * 0.34, hy - 0.12 + Math.abs(t) * 0.10, hz + 0.34],
        [hx + t * 0.42, hy + 0.06 + Math.abs(t) * 0.12, hz + 0.68],
        [hx + t * 0.46, hy + 0.26 + Math.abs(t) * 0.14, hz + 0.96 - Math.abs(t) * 0.14],
      ], 0.095, 0.020, 8),
    );
  }
  const beardHairGeom = mergeAny(hairGeoms, false);

  // 2B. Judge Man's Signature 4-Way Royal-Blue & Gold Cross-Arrow Visor Crown (`art_30113682.jpg`!)
  // Build cross arrow polygon in 2D (X, Z), extrude along Y, place at `hy - 0.47` in front of brow/nose!
  function buildCrossArrowShape(pad = 0) {
    const bw = 0.095 + pad;   // half-width of cross stem
    const arm = 0.42 + pad;   // start of left/right arrowhead
    const tipX = 0.68 + pad * 1.4;
    const ahW = 0.21 + pad * 1.2;
    const topArm = 0.38 + pad;
    const tipTop = 0.66 + pad * 1.4;
    const botArm = -0.26 - pad;
    const tipBot = -0.52 - pad * 1.4;

    const sh = new THREE.Shape();
    sh.moveTo(0, tipTop);
    sh.lineTo(ahW, topArm);
    sh.lineTo(bw, topArm);
    sh.lineTo(bw, bw);
    sh.lineTo(arm, bw);
    sh.lineTo(arm, ahW);
    sh.lineTo(tipX, 0);
    sh.lineTo(arm, -ahW);
    sh.lineTo(arm, -bw);
    sh.lineTo(bw, -bw);
    sh.lineTo(bw, botArm);
    sh.lineTo(ahW, botArm);
    sh.lineTo(0, tipBot);
    sh.lineTo(-ahW, botArm);
    sh.lineTo(-bw, botArm);
    sh.lineTo(-bw, -bw);
    sh.lineTo(-arm, -bw);
    sh.lineTo(-arm, -ahW);
    sh.lineTo(-tipX, 0);
    sh.lineTo(-arm, ahW);
    sh.lineTo(-arm, bw);
    sh.lineTo(-bw, bw);
    sh.lineTo(-bw, topArm);
    sh.lineTo(-ahW, topArm);
    sh.closePath();
    return sh;
  }

  const goldBack = new THREE.ExtrudeGeometry(buildCrossArrowShape(0.032), {
    depth: 0.065, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.015, bevelSegments: 2,
  });
  const blueInlay = new THREE.ExtrudeGeometry(buildCrossArrowShape(-0.005), {
    depth: 0.055, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.010, bevelSegments: 1,
  });
  // Rotate from XY plane into XZ plane (`rotateX(90°)`) and curve gently around head!
  const curveVisor = (g, yFront) => {
    g.rotateX(Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i);
      p.setY(i, p.getY(i) + vx * vx * 0.34);
    }
    g.translate(hx, yFront, hz + 0.24);
    g.computeVertexNormals();
    return g;
  };
  curveVisor(goldBack, hy - 0.42);
  curveVisor(blueInlay, hy - 0.455);

  // Domed gold rivets along vertical & horizontal bars of the cross-arrow visor + gold headband
  const goldCrownGeoms = [goldBack];
  const rivetCoords = [
    [0, 0.42], [0, 0.21], [0, 0], [0, -0.18], [0, -0.34],
    [-0.44, 0], [-0.22, 0], [0.22, 0], [0.44, 0],
  ];
  for (const [rx, rz] of rivetCoords) {
    const rv = new THREE.SphereGeometry(0.038, 14, 10);
    rv.translate(hx + rx, hy - 0.528 + rx * rx * 0.34, hz + 0.24 + rz);
    goldCrownGeoms.push(rv);
  }
  const headBand = new THREE.TorusGeometry(0.43, 0.045, 12, 28);
  headBand.translate(hx, hy - 0.02, hz + 0.30);
  goldCrownGeoms.push(headBand);
  const goldCrownGeom = mergeAny(goldCrownGeoms, false);

  // Twin swept teal-blue side horn fins (`art_30113682.jpg` flanking the cross-arrow!)
  const blueCrownGeoms = [blueInlay];
  for (const s of [-1, 1]) {
    blueCrownGeoms.push(
      mkTaperedHorn([
        [hx + s * 0.34, hy - 0.22, hz + 0.30],
        [hx + s * 0.46, hy - 0.12, hz + 0.64],
        [hx + s * 0.52, hy - 0.02, hz + 1.02],
      ], 0.11, 0.012, 10),
    );
  }
  const blueCrownGeom = mergeAny(blueCrownGeoms, false);

  // 2C. Judge Man's Heavy Iron-Banded Oak Gavel / War Club in Right Hand (`R_Hand01`) — capped & oriented!
  const clubStart = new THREE.Vector3(rHandP[0] + 0.12, rHandP[1] + 0.55, rHandP[2] - 0.45);
  const clubEnd = new THREE.Vector3(rHandP[0] - 0.48, rHandP[1] - 2.35, rHandP[2] + 1.65);
  const clubDir = clubEnd.clone().sub(clubStart);
  const clubLen = clubDir.length();
  const clubMid = clubStart.clone().addScaledVector(clubDir, 0.5);
  const clubQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), clubDir.clone().normalize());

  const barrel = new THREE.CylinderGeometry(0.32, 0.11, clubLen, 18, 4, false);
  barrel.applyMatrix4(new THREE.Matrix4().compose(clubMid, clubQuat, new THREE.Vector3(1, 1, 1)));
  const endDome = new THREE.SphereGeometry(0.32, 18, 12);
  endDome.scale(1, 0.45, 1);
  endDome.applyMatrix4(new THREE.Matrix4().compose(clubEnd, clubQuat, new THREE.Vector3(1, 1, 1)));
  const pommel = new THREE.SphereGeometry(0.14, 14, 10);
  pommel.translate(clubStart.x, clubStart.y, clubStart.z);
  const clubWoodGeom = mergeAny([barrel, endDome], false);

  const clubMetalGeoms = [pommel];
  for (const t of [0.52, 0.75, 0.93]) {
    const ringPos = clubStart.clone().addScaledVector(clubDir, t);
    const rad = 0.11 * (1 - t) + 0.32 * t;
    const band = new THREE.CylinderGeometry(rad * 1.06, rad * 1.04, 0.10, 18);
    band.applyMatrix4(new THREE.Matrix4().compose(ringPos, clubQuat, new THREE.Vector3(1, 1, 1)));
    clubMetalGeoms.push(band);
  }
  const clubMetalGeom = mergeAny(clubMetalGeoms, false);

  // Synthesize TWO dedicated PBR textures from KONAMI's `tex_06190_01J_1_def.png`:
  //   1) `JM_GoldArmorMat`: ochre-gold knight plate & clawed gauntlets (preserving every KONAMI rivet & bevel!)
  //   2) `JM_RoyalCapeMat`: royal purple-magenta cloak & high collar!
  const goldPlatePbr = synthesizePbrSet(
    'jm_gold_plate',
    path.join(dir, 'tex_06190_01J_1_def.png'),
    {
      size: 1024,
      sharpness: 0.48,
      normalStrength: 3.1,
      gradePixel: (r, g, b) => {
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const hi = Math.pow(lum, 0.95);
        return [
          Math.min(255, 55 + hi * 195),  // rich warm ochre-gold
          Math.min(255, 44 + hi * 158),
          Math.min(255, 16 + hi * 68),
        ];
      },
      classifyPixel: () => ({ metallic: 0.80, roughness: 0.28 }),
    },
  );

  const royalCapePbr = synthesizePbrSet(
    'jm_royal_cape',
    path.join(dir, 'tex_06190_01J_1_def.png'),
    {
      size: 1024,
      sharpness: 0.35,
      normalStrength: 2.2,
      gradePixel: (r, g, b) => {
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        // Inner cape red lining vs outer royal purple cloak (`art_30113682.jpg`)
        if (r > b * 1.5 && r > 120) {
          return [Math.min(255, 85 + lum * 145), Math.min(255, 18 + lum * 32), Math.min(255, 65 + lum * 95)];
        }
        return [
          Math.min(255, 48 + lum * 120),
          Math.min(255, 16 + lum * 38),
          Math.min(255, 82 + lum * 155),
        ];
      },
      classifyPixel: () => ({ metallic: 0.08, roughness: 0.78 }),
    },
  );

  return finalizeCharacterInStudio(studio, sid, {
    slug: 'judge-man',
    cardId: 30113682,
    name: 'JudgeMan',
    title: '审判之人 Judge Man',
    targetHeight: 2.68,
    flipV: false,
    excludeBoneRegex: /^(Head01|Head01_End|Chin01|Chin01_End|[CLR]_\d+_Lip01)$/,
    defaultMaterialKey: 'JM_GoldArmorMat',
    triangleMaterialFn: ({ bone, pos }) => {
      if (/Mant|Collar/i.test(bone)) return 'JM_RoyalCapeMat';
      if (/Skirt/i.test(bone) && pos[2] < 4.95) return 'JM_RoyalCapeMat';
      return 'JM_GoldArmorMat';
    },
    materials: {
      JM_GoldArmorMat: { pbrSet: goldPlatePbr, doubleSided: true },
      JM_RoyalCapeMat: { pbrSet: royalCapePbr, doubleSided: true },
      JM_SkinMat: { baseColor: [0.82, 0.66, 0.52], metallic: 0.04, roughness: 0.65, doubleSided: true },
      JM_SilverBeardMat: { baseColor: [0.86, 0.88, 0.92], metallic: 0.12, roughness: 0.52, doubleSided: true },
      JM_CrownGoldMat: { baseColor: [0.95, 0.76, 0.20], metallic: 0.88, roughness: 0.22, doubleSided: true },
      JM_CrownBlueMat: { baseColor: [0.10, 0.24, 0.72], metallic: 0.45, roughness: 0.32, doubleSided: true },
      JM_ClubWoodMat: { baseColor: [0.36, 0.20, 0.09], metallic: 0.08, roughness: 0.74, doubleSided: true },
    },
    extraParts: [
      geomToExtraPart(faceGeom, 'JM_JudgeFace', 'head', 'JM_SkinMat'),
      geomToExtraPart(beardHairGeom, 'JM_SilverBeardHair', 'head', 'JM_SilverBeardMat'),
      geomToExtraPart(goldCrownGeom, 'JM_CrossArrowGold', 'head', 'JM_CrownGoldMat'),
      geomToExtraPart(blueCrownGeom, 'JM_CrossArrowBlue', 'head', 'JM_CrownBlueMat'),
      geomToExtraPart(clubWoodGeom, 'JM_WarClubOak', 'weaponArm', 'JM_ClubWoodMat'),
      geomToExtraPart(clubMetalGeom, 'JM_WarClubBands', 'weaponArm', 'JM_CrownGoldMat'),
    ],
    groups: {
      root: 'JM_Root',
      head: { name: 'JM_HeadGroup', pivotBone: 'Neck01', match: /^(Neck01)$/ },
      weaponArm: { name: 'JM_WeaponArmGroup', pivotBone: 'R_Arm01', match: /^R_(Arm|ForeArm|Hand|Thumb|Index|Middle|Ring|Pinky|Elbow)/ },
    },
  });
}

// ============================================================================
// 3. Armored Lizard (6007213)
// ============================================================================
async function buildArmoredLizard(studio, sid) {
  const { svc, call, sessionTag } = studio;
  await call('model3d_scene', { id: sid, action: 'clear' });
  const dir = path.join(CD_ROOT, "alligator's sword");
  await call('model3d_io', { id: sid, action: 'import', path: path.join(dir, '04767_01J.fbx') });

  // Pose into Armored Lizard's ferocious roaring 3/4 stance (`art_6007213.jpg`)!
  await call('model3d_rig', {
    id: sid,
    action: 'pose',
    poses: [
      // Forward predatory reptile lean + roaring open jaws (`Chin01`)!
      { bone: 'Spine01', world_axis_angle: [1, 0, 0, 14] },
      { bone: 'Spine02', world_axis_angle: [1, 0, 0, 12] },
      { bone: 'Neck01', world_axis_angle: [1, 0, 0, 10] },
      { bone: 'Head01', world_axis_angle: [1, 0, 0, -14] },
      { bone: 'Head01', world_axis_angle: [0, 0, 1, -12] },
      { bone: 'Chin01', world_axis_angle: [1, 0, 0, 32] },
      // Right arm (-X) raised high & bent upward with slashing claws (`art_6007213.jpg` left foreground!)
      { bone: 'R_Arm01', world_axis_angle: [0, 1, 0, -28] },
      { bone: 'R_Arm01', world_axis_angle: [0, 0, 1, 46] },
      { bone: 'R_ForeArm01', world_axis_angle: [0, 1, 0, 68] },
      { bone: 'R_ForeArm01', world_axis_angle: [0, 0, 1, 44] },
      { bone: 'R_Hand01', world_axis_angle: [0, 0, 1, 24] },
      // Left arm (+X) poised at side ready to strike
      { bone: 'L_Arm01', world_axis_angle: [0, 1, 0, 48] },
      { bone: 'L_Arm01', world_axis_angle: [0, 0, 1, -24] },
      { bone: 'L_ForeArm01', world_axis_angle: [0, 1, 0, -44] },
      { bone: 'L_ForeArm01', world_axis_angle: [0, 0, 1, -36] },
      // Reptilian crouched legs + dynamic S-curved tail (`AL_TailGroup`)
      { bone: 'L_UpLeg01', world_axis_angle: [0, 1, 0, -16] },
      { bone: 'L_UpLeg01', world_axis_angle: [1, 0, 0, -24] },
      { bone: 'L_Leg01', world_axis_angle: [1, 0, 0, 32] },
      { bone: 'R_UpLeg01', world_axis_angle: [0, 1, 0, 16] },
      { bone: 'R_UpLeg01', world_axis_angle: [1, 0, 0, -18] },
      { bone: 'R_Leg01', world_axis_angle: [1, 0, 0, 26] },
      { bone: 'Tail01', world_axis_angle: [1, 0, 0, -18] },
      { bone: 'Tail02', world_axis_angle: [0, 0, 1, 18] },
      { bone: 'Tail03', world_axis_angle: [0, 0, 1, 22] },
      { bone: 'Tail04', world_axis_angle: [0, 0, 1, -16] },
    ],
  });
  await call('model3d_rig', { id: sid, action: 'bake_pose', keep_rig: true });

  const doc = svc.store.load(sid, sessionTag);
  const wHead = worldMatrixOf(doc, 'Head01');
  const wLArm = worldMatrixOf(doc, 'L_Arm01');
  const wRArm = worldMatrixOf(doc, 'R_Arm01');
  const headP = [wHead[12], wHead[13], wHead[14]];
  const lArmP = [wLArm[12], wLArm[13], wLArm[14]];
  const rArmP = [wRArm[12], wRArm[13], wRArm[14]];

  // Sculpt Armored Lizard's swept cobalt cranial horn-crest (`art_6007213.jpg`)!
  const hornGeoms = [
    mkTaperedHorn([
      [headP[0], headP[1] - 0.12, headP[2] + 0.14],
      [headP[0] + 0.04, headP[1] + 0.14, headP[2] + 0.24],
      [headP[0] + 0.08, headP[1] + 0.44, headP[2] + 0.30],
    ], 0.055, 0.008, 10),
  ];
  for (const s of [-1, 1]) {
    hornGeoms.push(
      mkTaperedHorn([
        [headP[0] + s * 0.08, headP[1] - 0.08, headP[2] + 0.10],
        [headP[0] + s * 0.18, headP[1] + 0.14, headP[2] + 0.17],
        [headP[0] + s * 0.26, headP[1] + 0.38, headP[2] + 0.21],
      ], 0.042, 0.006, 8),
    );
  }
  const hornGeom = mergeAny(hornGeoms, false);

  // Sculpt rounded armored cobalt shoulder carapaces (`art_6007213.jpg`)!
  const lPauldron = new THREE.SphereGeometry(0.19, 16, 14);
  lPauldron.scale(1.15, 0.92, 0.95);
  lPauldron.translate(lArmP[0] + 0.02, lArmP[1], lArmP[2] + 0.04);

  const rPauldron = new THREE.SphereGeometry(0.19, 16, 14);
  rPauldron.scale(1.15, 0.92, 0.95);
  rPauldron.translate(rArmP[0] - 0.02, rArmP[1], rArmP[2] + 0.04);

  // Two PBR material sets from KONAMI's `tex_04767_01J_1_def.png`:
  //   1) `AL_CobaltArmorMat`: cobalt-sapphire & indigo armored scales (keeping ivory fangs & crimson mouth!)
  //   2) `AL_EmeraldThroatMat`: vibrant emerald-green throat & ventral scales (`art_6007213.jpg`)!
  const cobaltPbr = synthesizePbrSet(
    'al_cobalt',
    path.join(dir, 'tex_04767_01J_1_def.png'),
    {
      size: 1024,
      sharpness: 0.52,
      normalStrength: 3.2,
      gradePixel: (r, g, b) => {
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        // White teeth & claws stay crisp ivory!
        if (r > 205 && g > 205 && b > 195) return [245, 242, 232];
        // Yellow eyes -> fierce amber-gold slit eye
        if (r > 200 && g > 170 && b < 90) return [255, 195, 35];
        // Convert ALL green scales, red trim & dark vest into cohesive cobalt-sapphire armored exoskeleton!
        const baseL = Math.max(0.18, Math.pow(lum, 0.92));
        return [
          Math.min(255, 22 + baseL * 72),
          Math.min(255, 50 + baseL * 116),
          Math.min(255, 122 + baseL * 132),
        ];
      },
      classifyPixel: (r, g, b) => {
        if (r > 220 && g > 220) return { metallic: 0.08, roughness: 0.30 };
        return { metallic: 0.62, roughness: 0.34 };
      },
    },
  );

  const emeraldPbr = synthesizePbrSet(
    'al_emerald',
    path.join(dir, 'tex_04767_01J_1_def.png'),
    {
      size: 1024,
      sharpness: 0.45,
      normalStrength: 2.8,
      gradePixel: (r, g, b) => {
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const baseL = Math.max(0.22, Math.pow(lum, 0.95));
        return [
          Math.min(255, 26 + baseL * 68),
          Math.min(255, 105 + baseL * 145),
          Math.min(255, 58 + baseL * 84),
        ];
      },
      classifyPixel: () => ({ metallic: 0.24, roughness: 0.44 }),
    },
  );

  return finalizeCharacterInStudio(studio, sid, {
    slug: 'armored-lizard',
    cardId: 6007213,
    name: 'ArmoredLizard',
    title: '装甲蜥蜴 Armored Lizard',
    targetHeight: 2.32,
    flipV: false,
    excludeBoneRegex: /^(Weapon01|Weapon01_End|F_Hair|B_Hair|[LR]_ShoulderArmor)/,
    defaultMaterialKey: 'AL_CobaltArmorMat',
    triangleMaterialFn: ({ bone, pos, nrm }) => {
      if (/^Tongue/.test(bone)) return 'AL_MouthMat';
      // Ventral throat & front neck (`art_6007213.jpg` bright emerald throat!)
      if (/^(Neck01|Neck02|Neck03)$/.test(bone) && nrm[1] < -0.15 && Math.abs(pos[0]) < 0.16) {
        return 'AL_EmeraldThroatMat';
      }
      return 'AL_CobaltArmorMat';
    },
    materials: {
      AL_CobaltArmorMat: { pbrSet: cobaltPbr, doubleSided: true },
      AL_EmeraldThroatMat: { pbrSet: emeraldPbr, doubleSided: true },
      AL_MouthMat: { baseColor: [0.76, 0.12, 0.18], metallic: 0.05, roughness: 0.36, doubleSided: true },
      AL_HornPlateMat: { baseColor: [0.16, 0.33, 0.74], metallic: 0.65, roughness: 0.32, doubleSided: true },
    },
    extraParts: [
      geomToExtraPart(hornGeom, 'AL_CranialHorns', 'head', 'AL_HornPlateMat'),
      geomToExtraPart(lPauldron, 'AL_LeftPauldron', 'body', 'AL_HornPlateMat'),
      geomToExtraPart(rPauldron, 'AL_RightPauldron', 'weaponArm', 'AL_HornPlateMat'),
    ],
    groups: {
      root: 'AL_Root',
      head: { name: 'AL_HeadGroup', pivotBone: 'Neck02', match: /^(Neck02|Neck03|Head01|Head01_End|[LR]_Eye01)/ },
      jaw: { name: 'AL_JawGroup', pivotBone: 'Chin01', parentToHead: true, match: /^(Chin01|Chin01_End|Tongue)/ },
      weaponArm: { name: 'AL_WeaponArmGroup', pivotBone: 'R_Arm01', match: /^R_(Arm|ForeArm|Hand|Thumb|Index|Middle|Ring|Elbow)/ },
      tail: { name: 'AL_TailGroup', pivotBone: 'Tail01', match: /^Tail/ },
    },
  });
}

async function main() {
  const studio = createStudio130Session('batch2-part1');
  const sc = await studio.call('model3d_scene', { action: 'new', title: 'Batch 2 Part 1' });
  const sid = sc.id;

  const builders = [
    ['17444133', buildKaiserSeaHorse],
    ['30113682', buildJudgeMan],
    ['6007213', buildArmoredLizard],
  ];
  const filter = process.argv[2] || null;
  for (const [key, fn] of builders) {
    if (filter && key !== filter) continue;
    const t0 = Date.now();
    const res = await fn(studio, sid);
    console.log(`[OK] ${res.slug} (${res.cardId}) -> ${res.stagedGlb} | ${(res.bytes / 1024 / 1024).toFixed(2)} MB | verts=${res.verts} tris=${res.tris} | ${Date.now() - t0}ms`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
