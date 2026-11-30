#!/usr/bin/env node
/**
 * b2_part2_three.mjs (v3 — 1:1 Official Card-Art Verified Masterpieces)
 * Builds the final 3 Batch-2 monsters natively through Klaus 3D Studio 1.3.0:
 *   4. 66602787 — Saggi the Dark Clown (Frontlines 1120077.fbx + red-zigzag violet wizard hat, silver tubular sleeves, crossed violet clawed hands & star-eye clown face)
 *   5. 97590747 — La Jinn the Mystical Genie of the Lamp (Cross Duel 06653_01J.fbx sculpted bare muscular torso/arms/fists + anatomical aquiline genie face, studded fez, gold torque/bicep-rings/bracers, seamless jade-celadon smoke vortex & golden lamp)
 *   6. 65240384 — Big Shield Gardna (Cross Duel 05451_01J.fbx crouching bare-armed warrior with glaring red eyes, sweeping 14-spike raven mane, teal/plum triangle collar, baggy orange pants, dark leather boots & winged demon greatshield)
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  TEX_DIR,
  createStudio130Session,
  synthesizePbrSet,
  finalizeCharacterInStudio,
} from './studio130-pipeline.mjs';
import { buildBigShieldParts } from './gardna-shield.mjs';
import { worldMatrixOf } from '/Users/meitianwang/workspace/klaus/apps/desktop/dist/main/model3d/scene-math.js';

const require = createRequire(import.meta.url);
const { PNG } = require('/Users/meitianwang/workspace/klaus/apps/desktop/node_modules/pngjs');

const FL_ROOT = '/tmp/ygo-community-models/frontlines';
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
    uv.fill(0.5);
  }
  const idx = new Uint32Array(pos.length / 3);
  for (let i = 0; i < idx.length; i++) idx[i] = i;
  return { name, bucket, matKey, positions: pos, normals: nrm, uvs: uv, indices: idx };
}

function mkTaperedCurve(pts, r0, r1, radial = 12, steps = 20, rProfileFn = null) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(steps, false);
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = curve.getPointAt(t);
    const r = rProfileFn ? rProfileFn(t) : (r0 * (1 - t) + r1 * t);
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

function writeProceduralPng(filename, paintPixelFn, size = 512) {
  const png = new PNG({ width: size, height: size });
  for (let y = 0; y < size; y++) {
    const v = y / (size - 1);
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1);
      const [r, g, b] = paintPixelFn(u, v);
      const idx = (y * size + x) * 4;
      png.data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      png.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      png.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      png.data[idx + 3] = 255;
    }
  }
  const outPath = path.join(TEX_DIR, filename);
  fs.writeFileSync(outPath, PNG.sync.write(png));
  return outPath;
}

// ============================================================================
// 4. Saggi the Dark Clown (66602787)
// ============================================================================
async function buildSaggiDarkClown(studio, sid) {
  const { svc, call, sessionTag } = studio;
  await call('model3d_scene', { id: sid, action: 'clear' });
  const dir = path.join(FL_ROOT, 'Monsters/1120077');
  await call('model3d_io', { id: sid, action: 'import', path: path.join(dir, '1120077.fbx') });

  // Crossed-forearm sinister clown conjuring pose (`art_66602787.jpg`)!
  await call('model3d_rig', {
    id: sid,
    action: 'pose',
    poses: [
      { bone: 'Bip001 Spine1', world_axis_angle: [1, 0, 0, 8] },
      // Left arm (+X) brought across chest with violet clawed hand raised under chin!
      { bone: 'Bip001 L UpperArm', world_axis_angle: [0, 1, 0, 36] },
      { bone: 'Bip001 L UpperArm', world_axis_angle: [0, 0, 1, -66] },
      { bone: 'Bip001 L Forearm', world_axis_angle: [0, 0, 1, -82] },
      { bone: 'Bip001 L Forearm', world_axis_angle: [1, 0, 0, -76] },
      { bone: 'Bip001 L Hand', world_axis_angle: [0, 0, 1, 32] },
      { bone: 'Bip001 L Finger1', world_axis_angle: [1, 0, 0, -28] },
      // Right arm (-X) crossed symmetrically in front of chest!
      { bone: 'Bip001 R UpperArm', world_axis_angle: [0, 1, 0, -36] },
      { bone: 'Bip001 R UpperArm', world_axis_angle: [0, 0, 1, 66] },
      { bone: 'Bip001 R Forearm', world_axis_angle: [0, 0, 1, 82] },
      { bone: 'Bip001 R Forearm', world_axis_angle: [1, 0, 0, -68] },
      { bone: 'Bip001 R Hand', world_axis_angle: [0, 0, 1, -32] },
      { bone: 'Bip001 R Finger1', world_axis_angle: [1, 0, 0, -28] },
      // Expressive jester leg stance
      { bone: 'Bip001 L Thigh', world_axis_angle: [0, 1, 0, -10] },
      { bone: 'Bip001 L Thigh', world_axis_angle: [1, 0, 0, -12] },
      { bone: 'Bip001 L Calf', world_axis_angle: [1, 0, 0, 18] },
      { bone: 'Bip001 R Thigh', world_axis_angle: [0, 1, 0, 10] },
      { bone: 'Bip001 R Thigh', world_axis_angle: [1, 0, 0, 8] },
      { bone: 'Bip001 R Calf', world_axis_angle: [1, 0, 0, 12] },
    ],
  });
  await call('model3d_rig', { id: sid, action: 'bake_pose', keep_rig: true });

  const doc = svc.store.load(sid, sessionTag);
  const wNeck = worldMatrixOf(doc, 'Bip001 Neck');
  const hx = wNeck[12], hy = wNeck[13] - 0.008, hz = wNeck[14] + 0.044;

  // Hand-painted Saggi Clown Face (`art_66602787.jpg`: teal half-mask shading, yellow 5-point star right eye, pink-rimmed yellow left eye, red nose & toothy grin!)
  const saggiFacePng = writeProceduralPng('saggi_face_src.png', (u, v) => {
    let r = 236, g = 242, b = 248;
    if (u > 0.54 + (v - 0.45) * 0.18 || v > 0.80) {
      r = 24; g = 118; b = 138;
    }
    {
      const dx = (u - 0.35) * 9.2, dy = (v - 0.40) * 9.2;
      const dist = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx) + Math.PI / 2;
      const starR = 0.78 + 0.44 * Math.cos(ang * 5);
      if (dist < starR) { r = 245; g = 218; b = 38; }
      else if (dist < starR + 0.12) { r = 18; g = 24; b = 42; }
    }
    if (Math.abs(u - 0.35) < 0.055 && Math.abs(v - 0.42) < 0.016) {
      r = 14; g = 14; b = 22;
    }
    {
      const dx = (u - 0.65), dy = (v - 0.39) + dx * 0.25;
      const ed = Math.hypot(dx * 8.5, dy * 19);
      if (ed < 0.28) { r = 248; g = 226; b = 42; }
      else if (ed < 0.78) { r = 236; g = 240; b = 252; }
      else if (ed < 0.98) { r = 212; g = 58; b = 118; }
    }
    const mx = u - 0.5;
    const smileTop = 0.64 - mx * 0.18 - mx * mx * 2.1;
    const smileBot = 0.77 - mx * 0.14 - mx * mx * 3.0;
    if (Math.abs(mx) < 0.23 && v >= smileTop - 0.022 && v <= smileBot + 0.022) {
      if (v < smileTop + 0.018 || v > smileBot - 0.018 || Math.abs(mx) > 0.20) {
        r = 208; g = 68; b = 128;
      } else {
        const toothPhase = Math.abs(((mx * 28) % 1 + 1) % 1 - 0.5);
        if (toothPhase < 0.38) { r = 248; g = 250; b = 255; }
        else { r = 22; g = 14; b = 28; }
      }
    }
    return [r, g, b];
  });
  const saggiFacePbr = synthesizePbrSet('saggi_face', saggiFacePng, {
    size: 512, sharpness: 0.25, normalStrength: 1.4,
    classifyPixel: () => ({ metallic: 0.05, roughness: 0.48 }),
  });

  // Official Card Art (`art_66602787.jpg`): Deep Purple Wizard/Jester Hat with RED ZIG-ZAG CROWN BAND at the base!
  const saggiHatPng = writeProceduralPng('saggi_hat_src.png', (u, v) => {
    const zig = Math.abs(((u * 9) % 1 + 1) % 1 - 0.5) * 2;
    const crownTop = 0.18 + 0.16 * zig;
    if (v < crownTop) {
      if (Math.abs(v - crownTop) < 0.018) return [18, 12, 28];
      return [205, 22, 36];
    }
    const shade = 0.65 + 0.35 * Math.sin(u * Math.PI);
    return [68 * shade, 32 * shade, 118 * shade];
  }, 256);
  const saggiHatPbr = synthesizePbrSet('saggi_hat', saggiHatPng, {
    size: 256, sharpness: 0.15, normalStrength: 1.0,
    classifyPixel: () => ({ metallic: 0.10, roughness: 0.56 }),
  });

  const headSphere = new THREE.SphereGeometry(0.052, 28, 24);
  const hp = headSphere.attributes.position;
  const huv = headSphere.attributes.uv;
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
    const dx = x * (y < 0 ? 0.44 + 0.56 * (1 + y / 0.052) : 0.92);
    const dy = -z * 0.98 + (y < -0.02 ? -0.016 * (-y / 0.052) : 0);
    const dz = y * 1.24;
    hp.setXYZ(i, hx + dx, hy + dy, hz + dz);
    if (dy < 0.015) {
      const fu = 0.5 + dx / 0.095;
      const fv = 0.5 - dz / 0.126;
      huv.setXY(i, Math.max(0.02, Math.min(0.98, fu)), Math.max(0.02, Math.min(0.98, fv)));
    } else {
      huv.setXY(i, 0.20, 0.10);
    }
  }
  headSphere.computeVertexNormals();

  const earGeoms = [headSphere];
  for (const s of [-1, 1]) {
    const ear = mkTaperedCurve([
      [hx + s * 0.042, hy + 0.002, hz + 0.002],
      [hx + s * 0.092, hy + 0.010, hz + 0.018],
      [hx + s * 0.138, hy + 0.020, hz + 0.036],
    ], 0.016, 0.002, 8, 10);
    for (let i = 0; i < ear.attributes.uv.count; i++) ear.attributes.uv.setXY(i, 0.20, 0.10);
    earGeoms.push(ear);
  }
  const saggiHeadGeom = mergeAny(earGeoms);

  // Striped purple/yellow slender jester neck (`art_66602787.jpg`)
  const stripedNeckPng = writeProceduralPng('saggi_neck_src.png', (_u, v) => {
    const band = Math.floor(v * 7) % 2;
    return band === 0 ? [152, 88, 188] : [225, 228, 128];
  }, 128);
  const stripedNeckPbr = synthesizePbrSet('saggi_neck', stripedNeckPng, {
    size: 128, sharpness: 0.1, normalStrength: 0.6,
    classifyPixel: () => ({ metallic: 0.08, roughness: 0.55 }),
  });
  const neckCyl = new THREE.CylinderGeometry(0.019, 0.022, 0.056, 14);
  neckCyl.rotateX(Math.PI / 2);
  neckCyl.translate(hx, hy + 0.004, hz - 0.048);

  const hatCone = mkTaperedCurve([
    [hx, hy - 0.002, hz + 0.042],
    [hx + 0.016, hy + 0.005, hz + 0.125],
    [hx + 0.062, hy + 0.012, hz + 0.190],
    [hx + 0.122, hy + 0.008, hz + 0.192],
    [hx + 0.156, hy - 0.005, hz + 0.132],
  ], 0.060, 0.006, 28, 28);

  // Wide S-curved wizard hat brim (`art_66602787.jpg`!)
  const hatBrim = new THREE.CylinderGeometry(0.135, 0.145, 0.010, 32, 3);
  hatBrim.rotateX(Math.PI / 2);
  const bp = hatBrim.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i);
    const r = Math.hypot(x, y);
    const curl = Math.pow(r / 0.145, 2.0) * (x < 0 ? 0.052 : 0.036);
    bp.setXYZ(i, hx + x * 1.15, hy + y * 0.95, hz + 0.042 + z + curl - x * 0.12);
  }
  hatBrim.computeVertexNormals();

  const redGeoms = [];
  const nose = new THREE.SphereGeometry(0.012, 14, 12);
  nose.translate(hx - 0.006, hy - 0.052, hz - 0.002);
  redGeoms.push(nose);

  const goldBellGeoms = [];
  for (let k = 0; k < 6; k++) {
    const ang = (k / 6) * Math.PI * 2 + Math.PI / 6;
    const dx = Math.sin(ang), dy = -Math.cos(ang);
    redGeoms.push(
      mkTaperedCurve([
        [hx + dx * 0.028, hy + dy * 0.028, hz - 0.056],
        [hx + dx * 0.082, hy + dy * 0.082, hz - 0.058],
        [hx + dx * 0.132, hy + dy * 0.132, hz - 0.068],
      ], 0.022, 0.003, 8, 8),
    );
    const bell = new THREE.SphereGeometry(0.012, 12, 10);
    bell.translate(hx + dx * 0.135, hy + dy * 0.135, hz - 0.070);
    goldBellGeoms.push(bell);
  }
  const tipBell = new THREE.SphereGeometry(0.019, 14, 12);
  tipBell.translate(hx + 0.160, hy - 0.006, hz + 0.122);
  goldBellGeoms.push(tipBell);

  for (const bName of ['Bip001 L Forearm', 'Bip001 R Forearm', 'Bip001 L Hand', 'Bip001 R Hand']) {
    const m = worldMatrixOf(doc, bName);
    const ring = new THREE.TorusGeometry(0.020, 0.005, 8, 16);
    ring.translate(m[12], m[13], m[14]);
    goldBellGeoms.push(ring);
  }

  const crimsonCollarGeom = mergeAny(redGeoms);
  const goldBellsGeom = mergeAny(goldBellGeoms);

  const suitPbr = synthesizePbrSet(
    'saggi_suit',
    path.join(dir, '1120077.png'),
    {
      size: 1024,
      sharpness: 0.42,
      normalStrength: 2.4,
      gradePixel: (r, g, b) => {
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (r > 180 && g > 175 && b < 170) {
          return [Math.min(255, 24 + lum * 58), Math.min(255, 98 + lum * 125), Math.min(255, 148 + lum * 92)];
        }
        if (g > r + 15 && g > 110) {
          return [Math.min(255, 22 + lum * 38), Math.min(255, 42 + lum * 68), Math.min(255, 118 + lum * 115)];
        }
        return [Math.min(255, r * 0.90), Math.min(255, g * 0.94), Math.min(255, b * 1.06)];
      },
      classifyPixel: () => ({ metallic: 0.10, roughness: 0.62 }),
    },
  );

  return finalizeCharacterInStudio(studio, sid, {
    slug: 'saggi-dark-clown',
    cardId: 66602787,
    name: 'SaggiDarkClown',
    title: '暗黑小丑萨基 Saggi the Dark Clown',
    targetHeight: 2.28,
    flipV: false,
    excludeBoneRegex: /^(Bip001 Head|Bone00[125689]|Bone01[0125679]|Bone01[567]\(mirrored\))$/,
    defaultMaterialKey: 'Saggi_SuitMat',
    triangleMaterialFn: ({ bone }) => {
      if (/Hand|Finger/i.test(bone)) return 'Saggi_VioletGloveMat';
      if (/Forearm/i.test(bone)) return 'Saggi_SilverSleeveMat';
      return 'Saggi_SuitMat';
    },
    materials: {
      Saggi_SuitMat: { pbrSet: suitPbr, doubleSided: true },
      Saggi_FaceMat: { pbrSet: saggiFacePbr, doubleSided: true },
      Saggi_TwoToneHatMat: { pbrSet: saggiHatPbr, doubleSided: true },
      Saggi_NeckMat: { pbrSet: stripedNeckPbr, doubleSided: true },
      Saggi_SilverSleeveMat: { baseColor: [0.68, 0.72, 0.78], metallic: 0.35, roughness: 0.38, doubleSided: true },
      Saggi_VioletGloveMat: { baseColor: [0.16, 0.06, 0.34], metallic: 0.14, roughness: 0.44, doubleSided: true },
      Saggi_CrimsonMat: { baseColor: [0.58, 0.03, 0.06], metallic: 0.10, roughness: 0.54, doubleSided: true },
      Saggi_IndigoBrimMat: { baseColor: [0.10, 0.04, 0.24], metallic: 0.14, roughness: 0.52, doubleSided: true },
      Saggi_GoldBellMat: { baseColor: [0.92, 0.72, 0.16], metallic: 0.88, roughness: 0.20, doubleSided: true },
    },
    extraParts: [
      geomToExtraPart(saggiHeadGeom, 'Saggi_ClownHead', 'head', 'Saggi_FaceMat'),
      geomToExtraPart(neckCyl, 'Saggi_StripedNeck', 'head', 'Saggi_NeckMat'),
      geomToExtraPart(hatCone, 'Saggi_WizardHat', 'head', 'Saggi_TwoToneHatMat'),
      geomToExtraPart(hatBrim, 'Saggi_WizardBrim', 'head', 'Saggi_IndigoBrimMat'),
      geomToExtraPart(crimsonCollarGeom, 'Saggi_CollarAndNose', 'head', 'Saggi_CrimsonMat'),
      geomToExtraPart(goldBellsGeom, 'Saggi_GoldBells', 'head', 'Saggi_GoldBellMat'),
    ],
    groups: {
      root: 'Saggi_Root',
      head: { name: 'Saggi_HeadGroup', pivotBone: 'Bip001 Neck', match: /^(Bip001 Neck)$/ },
      weaponArm: { name: 'Saggi_WeaponArmGroup', pivotBone: 'Bip001 R UpperArm', match: /^Bip001 [LR] (UpperArm|Forearm|Hand|Finger)/ },
    },
  });
}

// ============================================================================
// 5. La Jinn the Mystical Genie of the Lamp (97590747)
//    Body: KONAMI `06313_01J.fbx` (`Elemental HERO Sparkman`) pure sculpted bare
//          pectorals, six-pack abs, serratus, deltoids, biceps & clenched fists!
//    Face: Real KONAMI `05451_01J.fbx` sculpted 3D warrior face (`Head01`/`Chin01`)
//          with aquiline genie nose/chin sculpt + emerald genie skin + fez + mustaches!
// ============================================================================
function extractKonamiGenieFace(_studio, targetNeckPos) {
  const tmpStudio = createStudio130Session('lj-face-cg');
  const dir = path.join(CD_ROOT, 'celtic guardian');
  return (async () => {
    const sc = await tmpStudio.call('model3d_scene', { action: 'new', title: 'lj-face-cg' });
    await tmpStudio.call('model3d_io', { id: sc.id, action: 'import', path: path.join(dir, '04047_01J.fbx') });
    const doc = tmpStudio.svc.store.load(sc.id, tmpStudio.sessionTag);
    const obj = doc.objects.find(o => o.type === 'MESH');
    const mesh = doc.meshes[obj.mesh];
    const skin = doc.skins[obj.skin];
    const srcPng = PNG.sync.read(fs.readFileSync(path.join(dir, 'tex_04047_01J_1_def.png')));

    const faceRe = /^(Neck01|Head01|[LR]_Eye01|[LR]_Ear01)$/;
    const faceJointSet = new Set();
    skin.joints.forEach((j, idx) => { if (faceRe.test(j)) faceJointSet.add(idx); });

    const wHead = worldMatrixOf(doc, 'Head01');
    const hx0 = wHead[12], hy0 = wHead[13], hz0 = wHead[14];

    const pos = [], nrm = [], uv = [], idx = [];
    const remap = new Int32Array(mesh.positions.length / 3).fill(-1);
    const scaleF = 1.25;
    const [tx, ty, tz] = targetNeckPos;
    const yaw = THREE.MathUtils.degToRad(10);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);

    for (let t = 0; t + 2 < mesh.indices.length; t += 3) {
      const ia = mesh.indices[t], ib = mesh.indices[t + 1], ic = mesh.indices[t + 2];
      let ok = true;
      for (const vi of [ia, ib, ic]) {
        let wF = 0;
        for (let k = 0; k < 4; k++) {
          if (faceJointSet.has(mesh.skinIndices[vi * 4 + k])) wF += mesh.skinWeights[vi * 4 + k];
        }
        if (wF < 0.55) { ok = false; break; }
      }
      const earSet = new Set();
      skin.joints.forEach((j, idx) => { if (/^[LR]_Ear01$/.test(j)) earSet.add(idx); });
      for (const vi of [ia, ib, ic]) {
        let wEar = 0;
        for (let k = 0; k < 4; k++) {
          if (earSet.has(mesh.skinIndices[vi * 4 + k])) wEar += mesh.skinWeights[vi * 4 + k];
        }
        const zLim = wEar > 0.25 ? 0.176 : 0.122;
        if (mesh.positions[vi * 3 + 2] - hz0 > zLim) { ok = false; break; }
      }
      if (!ok) continue;

      const cu = (mesh.uvs[ia * 2] + mesh.uvs[ib * 2] + mesh.uvs[ic * 2]) / 3;
      const cv = (mesh.uvs[ia * 2 + 1] + mesh.uvs[ib * 2 + 1] + mesh.uvs[ic * 2 + 1]) / 3;
      if (cu > 0.58 || cv > 0.36) continue;
      const px = Math.min(srcPng.width - 1, Math.max(0, Math.round(cu * (srcPng.width - 1))));
      const py = Math.min(srcPng.height - 1, Math.max(0, Math.round(cv * (srcPng.height - 1))));
      const pi = (py * srcPng.width + px) * 4;
      const sr = srcPng.data[pi], sg = srcPng.data[pi + 1];
      if (sg > sr + 18) continue;
      if (cu > 0.29 && cu < 0.42 && cv > 0.145 && cv < 0.29) continue;

      for (const vi of [ia, ib, ic]) {
        if (remap[vi] === -1) {
          remap[vi] = pos.length / 3;
          let lx = (mesh.positions[vi * 3] - hx0) * scaleF * 1.05;
          let ly = (mesh.positions[vi * 3 + 1] - hy0) * scaleF;
          let lz = (mesh.positions[vi * 3 + 2] - hz0) * scaleF;
          if (lz > 0.132 && Math.abs(lx) < 0.138) {
            const tb = Math.min(1, (lz - 0.132) / 0.085);
            ly += tb * 0.052;
            lx *= 1 - tb * 0.22;
          }
          if (Math.abs(lx) < 0.030 && lz > 0.055 && lz < 0.115 && ly < -0.10) {
            ly -= 0.020 * (1 - Math.abs(lx) / 0.030);
            lz -= 0.005;
          }
          const rx = lx * cy - ly * sy;
          const ry = lx * sy + ly * cy;
          pos.push(tx + rx, ty + ry, tz + lz);

          const nx0 = mesh.normals[vi * 3], ny0 = mesh.normals[vi * 3 + 1], nz0 = mesh.normals[vi * 3 + 2];
          nrm.push(nx0 * cy - ny0 * sy, nx0 * sy + ny0 * cy, nz0);
          uv.push(mesh.uvs[vi * 2], mesh.uvs[vi * 2 + 1]);
        }
        idx.push(remap[vi]);
      }
    }

    const facePbr = synthesizePbrSet(
      'lj_konami_face',
      path.join(dir, 'tex_04047_01J_1_def.png'),
      {
        size: 1024,
        sharpness: 0.42,
        normalStrength: 1.8,
        gradePixel: (r, g, b) => {
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          if (lum < 0.18) return [6, 24, 12];
          if (r > 228 && g > 228 && b > 225) return [215, 242, 195];
          if (r > 150 && g < 55 && b < 55) return [245, 188, 28];
          const baseL = Math.max(0.26, Math.min(0.95, Math.pow(lum, 0.90)));
          return [
            Math.min(255, 14 + baseL * 36),
            Math.min(255, 68 + baseL * 142),
            Math.min(255, 32 + baseL * 68),
          ];
        },
        classifyPixel: () => ({ metallic: 0.08, roughness: 0.44 }),
      },
    );

    return {
      facePart: {
        name: 'LJ_KonamiSculptedFace',
        bucket: 'head',
        matKey: 'LJ_KonamiFaceMat',
        positions: Float32Array.from(pos),
        normals: Float32Array.from(nrm),
        uvs: Float32Array.from(uv),
        indices: Uint32Array.from(idx),
      },
      facePbr,
      yaw,
    };
  })();
}

async function buildLaJinn(studio, sid) {
  const { svc, call, sessionTag } = studio;
  await call('model3d_scene', { id: sid, action: 'clear' });
  const dir = path.join(CD_ROOT, 'sparkman');
  await call('model3d_io', { id: sid, action: 'import', path: path.join(dir, '06313_01J.fbx') });

  // CRITICAL ORDER: Curl fingers INTO TIGHT CLENCHED FISTS FIRST while still in T-pose
  // (around world +Y: +82° curls +X left fingers into palm; -82° curls -X right fingers into palm!),
  // THEN pose shoulders, elbows & spine into La Jinn's forward-leaning genie brawler stance (`art_97590747.jpg`)!
  await call('model3d_rig', {
    id: sid,
    action: 'pose',
    poses: [
      // Step 1: Clench both hands into powerful genie fists!
      { bone: 'L_Index01', world_axis_angle: [0, 1, 0, 78] },
      { bone: 'L_Index02', world_axis_angle: [0, 1, 0, 88] },
      { bone: 'L_Index03', world_axis_angle: [0, 1, 0, 75] },
      { bone: 'L_Middle01', world_axis_angle: [0, 1, 0, 78] },
      { bone: 'L_Middle02', world_axis_angle: [0, 1, 0, 88] },
      { bone: 'L_Middle03', world_axis_angle: [0, 1, 0, 75] },
      { bone: 'L_Ring01', world_axis_angle: [0, 1, 0, 78] },
      { bone: 'L_Ring02', world_axis_angle: [0, 1, 0, 88] },
      { bone: 'L_Ring03', world_axis_angle: [0, 1, 0, 75] },
      { bone: 'L_Little01', world_axis_angle: [0, 1, 0, 78] },
      { bone: 'L_Little02', world_axis_angle: [0, 1, 0, 88] },
      { bone: 'L_Little03', world_axis_angle: [0, 1, 0, 75] },
      { bone: 'L_Thumb02', world_axis_angle: [0, 0, 1, -52] },
      { bone: 'L_Thumb03', world_axis_angle: [0, 1, 0, 55] },

      { bone: 'R_Index01', world_axis_angle: [0, 1, 0, -78] },
      { bone: 'R_Index02', world_axis_angle: [0, 1, 0, -88] },
      { bone: 'R_Index03', world_axis_angle: [0, 1, 0, -75] },
      { bone: 'R_Middle01', world_axis_angle: [0, 1, 0, -78] },
      { bone: 'R_Middle02', world_axis_angle: [0, 1, 0, -88] },
      { bone: 'R_Middle03', world_axis_angle: [0, 1, 0, -75] },
      { bone: 'R_Ring01', world_axis_angle: [0, 1, 0, -78] },
      { bone: 'R_Ring02', world_axis_angle: [0, 1, 0, -88] },
      { bone: 'R_Ring03', world_axis_angle: [0, 1, 0, -75] },
      { bone: 'R_Little01', world_axis_angle: [0, 1, 0, -78] },
      { bone: 'R_Little02', world_axis_angle: [0, 1, 0, -88] },
      { bone: 'R_Little03', world_axis_angle: [0, 1, 0, -75] },
      { bone: 'R_Thumb02', world_axis_angle: [0, 0, 1, 52] },
      { bone: 'R_Thumb03', world_axis_angle: [0, 1, 0, -55] },

      // Step 2: Pose muscular arms & torso into La Jinn's brawler stance (`art_97590747.jpg`)!
      { bone: 'L_Arm01', world_axis_angle: [0, 1, 0, 32] },
      { bone: 'L_Arm01', world_axis_angle: [0, 0, 1, -28] },
      { bone: 'L_ForeArm01', world_axis_angle: [0, 0, 1, -74] },
      { bone: 'L_ForeArm01', world_axis_angle: [1, 0, 0, -24] },

      { bone: 'R_Arm01', world_axis_angle: [0, 1, 0, -36] },
      { bone: 'R_Arm01', world_axis_angle: [0, 0, 1, 46] },
      { bone: 'R_ForeArm01', world_axis_angle: [0, 0, 1, 72] },
      { bone: 'R_ForeArm01', world_axis_angle: [1, 0, 0, -34] },

      { bone: 'Spine01', world_axis_angle: [1, 0, 0, 20] },
      { bone: 'Spine02', world_axis_angle: [1, 0, 0, 12] },
      { bone: 'Spine02', world_axis_angle: [0, 0, 1, -12] },
      { bone: 'Neck01', world_axis_angle: [1, 0, 0, -22] },
    ],
  });
  await call('model3d_rig', { id: sid, action: 'bake_pose', keep_rig: true });

  // Strip Sparkman's blocky gold chest-yoke harness & wrist fins (`uv.x < 0.392`) AND beef up muscular torso +24%!
  const doc = svc.store.load(sid, sessionTag);
  const wSpine2 = worldMatrixOf(doc, 'Spine02');
  const curObj = doc.objects.find(o => o.type === 'MESH');
  const curMesh = doc.meshes[curObj.mesh];
  const muscleIdx = [];
  for (let t = 0; t + 2 < curMesh.indices.length; t += 3) {
    const a = curMesh.indices[t], b = curMesh.indices[t + 1], c = curMesh.indices[t + 2];
    if (curMesh.uvs[a * 2] < 0.392 && curMesh.uvs[b * 2] < 0.392 && curMesh.uvs[c * 2] < 0.392) continue;
    muscleIdx.push(a, b, c);
  }
  curMesh.indices = muscleIdx;
  if (curMesh.groups?.length) curMesh.groups = [{ start: 0, count: muscleIdx.length, materialIndex: 0 }];
  const beef = 1.24;
  for (let i = 0; i < curMesh.positions.length; i += 3) {
    curMesh.positions[i] = wSpine2[12] + (curMesh.positions[i] - wSpine2[12]) * beef;
    curMesh.positions[i + 1] = wSpine2[13] + (curMesh.positions[i + 1] - wSpine2[13]) * beef;
  }
  doc.version += 1;
  svc.store.persist(doc);

  const scalePt = (m) => [
    wSpine2[12] + (m[12] - wSpine2[12]) * beef,
    wSpine2[13] + (m[13] - wSpine2[13]) * beef,
    m[14],
  ];

  const pNeck = scalePt(worldMatrixOf(doc, 'Neck01'));
  const pSpine1 = scalePt(worldMatrixOf(doc, 'Spine01'));
  const pLArm = scalePt(worldMatrixOf(doc, 'L_Arm01'));
  const pRArm = scalePt(worldMatrixOf(doc, 'R_Arm01'));
  const pLFore = scalePt(worldMatrixOf(doc, 'L_ForeArm01'));
  const pRFore = scalePt(worldMatrixOf(doc, 'R_ForeArm01'));
  const pLHand = scalePt(worldMatrixOf(doc, 'L_Hand01'));
  const pRHand = scalePt(worldMatrixOf(doc, 'R_Hand01'));

  const hx = pNeck[0];
  const hy = pNeck[1] - 0.08;
  const hz = pNeck[2] + 0.13;

  // Extract REAL KONAMI sculpted 3D face mesh + emerald genie PBR map!
  const { facePart, facePbr, yaw } = await extractKonamiGenieFace(studio, [hx, hy, hz]);
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const rotYaw = (dx, dy) => [dx * cy - dy * sy, dx * sy + dy * cy];

  // Smooth bald muscular emerald cranium dome meeting full forehead seamlessly + muscular traps cap!
  const baldCranium = new THREE.SphereGeometry(0.148, 28, 22);
  baldCranium.scale(0.92, 1.09, 0.96);
  baldCranium.rotateZ(yaw);
  baldCranium.translate(hx - sy * 0.028, hy - cy * 0.030, hz + 0.116);

  const ljNeck = new THREE.CylinderGeometry(0.098, 0.138, 0.21, 18);
  ljNeck.rotateX(Math.PI / 2);
  ljNeck.translate(hx, hy + 0.035, hz - 0.10);

  const trapCap = new THREE.SphereGeometry(0.195, 20, 14);
  trapCap.scale(1.18, 0.80, 0.45);
  trapCap.translate(hx, hy + 0.05, hz - 0.215);

  const headSkinGeoms = [baldCranium, ljNeck, trapCap];
  const goldHeadGeoms = [];
  for (const s of [-1, 1]) {
    for (const dz of [0.068, 0.048]) {
      const [erx, ery] = rotYaw(s * 0.132, -0.018);
      const er = new THREE.TorusGeometry(0.018, 0.006, 8, 14);
      er.rotateY(Math.PI / 2);
      er.rotateZ(yaw);
      er.translate(hx + erx, hy + ery, hz + dz);
      goldHeadGeoms.push(er);
    }
  }
  const ljCraniumGeom = mergeAny(headSkinGeoms);

  // Two long sweeping black Fu-Manchu mustaches (`art_97590747.jpg`!) anchored right on the upper lip (`dz = +0.068`)!
  const mustacheGeoms = [];
  for (const s of [-1, 1]) {
    const pts = [
      [s * 0.015, -0.148, 0.068],
      [s * 0.052, -0.165, 0.010],
      [s * 0.068, -0.168, -0.145],
      [s * 0.054, -0.150, -0.325],
    ].map(([dx, dy, dz]) => {
      const [rx, ry] = rotYaw(dx, dy);
      return [hx + rx, hy + ry, hz + dz];
    });
    mustacheGeoms.push(mkTaperedCurve(pts, 0.012, 0.002, 8, 16));
  }
  const mustacheGeom = mergeAny(mustacheGeoms);

  // Small royal-blue domed fez cap with red band & gold studs perched atop bald cranium (`art_97590747.jpg`)!
  const fezDome = new THREE.SphereGeometry(0.088, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52);
  fezDome.rotateX(Math.PI / 2);
  fezDome.scale(0.95, 1.0, 0.62);
  fezDome.translate(hx, hy - 0.006, hz + 0.236);
  const fezRedRim = new THREE.TorusGeometry(0.084, 0.013, 10, 24);
  fezRedRim.translate(hx, hy - 0.006, hz + 0.240);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const stud = new THREE.SphereGeometry(0.010, 8, 8);
    stud.translate(hx + Math.cos(a) * 0.088, hy - 0.006 + Math.sin(a) * 0.088, hz + 0.248);
    goldHeadGeoms.push(stud);
  }
  const topStud = new THREE.SphereGeometry(0.011, 8, 8);
  topStud.translate(hx, hy - 0.006, hz + 0.290);
  goldHeadGeoms.push(topStud);

  // Heavy forged gold neck torque, upper-arm bicep rings & wide studded wrist bracers (`art_97590747.jpg`)!
  const goldBodyGeoms = [];
  const neckTorque = new THREE.TorusGeometry(0.22, 0.035, 12, 28);
  neckTorque.rotateX(THREE.MathUtils.degToRad(32));
  neckTorque.translate(hx, hy + 0.05, hz - 0.16);
  goldBodyGeoms.push(neckTorque);

  for (const [pA, pF] of [[pLArm, pLFore], [pRArm, pRFore]]) {
    const bx = pA[0] * 0.55 + pF[0] * 0.45;
    const by = pA[1] * 0.55 + pF[1] * 0.45;
    const bz = pA[2] * 0.55 + pF[2] * 0.45;
    const dirV = new THREE.Vector3(pF[0] - pA[0], pF[1] - pA[1], pF[2] - pA[2]).normalize();
    const bRing = new THREE.TorusGeometry(0.145, 0.024, 10, 22);
    bRing.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dirV));
    bRing.translate(bx, by, bz);
    goldBodyGeoms.push(bRing);
  }

  for (const [pF, pH] of [[pLFore, pLHand], [pRFore, pRHand]]) {
    const wx = pF[0] * 0.28 + pH[0] * 0.72;
    const wy = pF[1] * 0.28 + pH[1] * 0.72;
    const wz = pF[2] * 0.28 + pH[2] * 0.72;
    const dirV = new THREE.Vector3(pH[0] - pF[0], pH[1] - pF[1], pH[2] - pF[2]).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dirV);
    const cuff = new THREE.CylinderGeometry(0.118, 0.128, 0.155, 20);
    cuff.rotateX(Math.PI / 2);
    cuff.applyQuaternion(q);
    cuff.translate(wx, wy, wz);
    goldBodyGeoms.push(cuff);
    for (const off of [-0.075, 0.075]) {
      const rim = new THREE.TorusGeometry(0.124, 0.014, 8, 20);
      rim.applyQuaternion(q);
      rim.translate(wx + dirV.x * off, wy + dirV.y * off, wz + dirV.z * off);
      goldBodyGeoms.push(rim);
    }
    // Raised oval gold studs around bracer (`art_97590747.jpg`!)
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      const boss = new THREE.SphereGeometry(0.020, 8, 8);
      boss.scale(0.8, 0.6, 1.3);
      const localOff = new THREE.Vector3(Math.cos(a) * 0.124, Math.sin(a) * 0.124, 0).applyQuaternion(q);
      boss.applyQuaternion(q);
      boss.translate(wx + localOff.x, wy + localOff.y, wz + localOff.z);
      goldBodyGeoms.push(boss);
    }
  }

  // Ornate Arabian Golden Oil Lamp (`z = 0.02 .. 0.34`) + Seamless Swirling Genie Smoke Vortex!
  const lampBase = new THREE.CylinderGeometry(0.18, 0.25, 0.09, 22);
  lampBase.rotateX(Math.PI / 2);
  lampBase.translate(0.06, 0.14, 0.045);
  const lampBowl = new THREE.SphereGeometry(0.30, 24, 18);
  lampBowl.scale(1.28, 0.86, 0.52);
  lampBowl.translate(0.06, 0.14, 0.18);
  const lampSpout = mkTaperedCurve([
    [0.06, 0.02, 0.18],
    [-0.14, -0.20, 0.25],
    [-0.28, -0.36, 0.34],
  ], 0.082, 0.030, 12, 14);
  const lampHandle = new THREE.TorusGeometry(0.125, 0.022, 10, 20);
  lampHandle.rotateY(Math.PI / 2);
  lampHandle.translate(0.32, 0.28, 0.22);
  goldBodyGeoms.push(lampBase, lampBowl, lampSpout, lampHandle);

  const smokePng = writeProceduralPng('lj_smoke_src.png', (u, v) => {
    const swirl = 0.88 + 0.12 * Math.sin(u * Math.PI * 4 + v * 10);
    const t = Math.pow(v, 1.25);
    const r = (182 * (1 - t) + 22 * t) * swirl;
    const g = (232 * (1 - t) + 142 * t) * swirl;
    const b = (176 * (1 - t) + 64 * t) * swirl;
    return [r, g, b];
  }, 256);
  const smokePbr = synthesizePbrSet('lj_smoke', smokePng, {
    size: 256, sharpness: 0.15, normalStrength: 1.2,
    classifyPixel: () => ({ metallic: 0.05, roughness: 0.38 }),
  });

  // Extend top of smoke vortex UP INTO `Spine01..Spine02` (`pSpine1[2] + 0.24`) with matching waist radius so ZERO gap exists!
  const smokeGeoms = [
    mkTaperedCurve(
      [
        [-0.26, -0.34, 0.34],
        [-0.36, -0.06, 0.56],
        [-0.08, 0.22, 0.82],
        [0.20, 0.06, 1.12],
        [-0.06, -0.04, 1.38],
        [pSpine1[0], pSpine1[1] + 0.02, pSpine1[2] + 0.06],
        [wSpine2[12], wSpine2[13] + 0.03, pSpine1[2] + 0.24],
      ],
      0.036,
      0.215,
      24,
      46,
      (t) => {
        if (t > 0.86) return 0.215 * (1 - (t - 0.86) * 0.8);
        return 0.036 + Math.pow(t / 0.86, 1.25) * 0.185 + Math.sin(t * Math.PI * 5) * 0.016;
      },
    ),
    mkTaperedCurve([
      [-0.14, 0.16, 0.76],
      [-0.30, 0.28, 0.94],
      [-0.18, 0.34, 1.10],
    ], 0.052, 0.006, 10, 14),
  ];
  const smokeGeom = mergeAny(smokeGeoms);
  const ljGoldHeadGeom = mergeAny(goldHeadGeoms);
  const ljGoldBodyGeom = mergeAny(goldBodyGeoms);

  // Convert Sparkman's blue/gold muscular torso (`tex_06313_01J_1_def.png`) into 100% seamless shaded emerald genie muscle anatomy!
  const emeraldBodyPbr = synthesizePbrSet(
    'lj_emerald_body',
    path.join(dir, 'tex_06313_01J_1_def.png'),
    {
      size: 1024,
      sharpness: 0.45,
      normalStrength: 2.2,
      gradePixel: (r, g, b) => {
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        // Preserve dark hand-drawn KONAMI pectoral/ab/bicep contour lines (`lum < 0.16`)!
        if (lum < 0.15) return [8, 34, 16];
        // Both blue muscle shading (`b > r`) AND gold lightning stripes (`r > b`) map smoothly into matching emerald muscle tone!
        const shade = b > r ? (b / 255) * 0.88 + 0.14 : 0.66 + lum * 0.22;
        return [
          Math.min(255, 14 + shade * 36),
          Math.min(255, 64 + shade * 144),
          Math.min(255, 30 + shade * 68),
        ];
      },
      classifyPixel: () => ({ metallic: 0.08, roughness: 0.44 }),
    },
  );

  return finalizeCharacterInStudio(studio, sid, {
    slug: 'la-jinn',
    cardId: 97590747,
    name: 'LaJinn',
    title: '神灯精灵·拉金 La Jinn',
    targetHeight: 2.65,
    flipV: false,
    excludeBoneRegex: /^(UnderHips|[LR]_UpLeg|[LR]_Leg|[LR]_Foot|[LR]_Toe|[LR]_Knee|FC_SpineArmor|[LR]_ShoulderArmor|[LR]_Wing|Head01)/,
    defaultMaterialKey: 'LJ_EmeraldBodyMat',
    materials: {
      LJ_EmeraldBodyMat: { pbrSet: emeraldBodyPbr, doubleSided: true },
      LJ_KonamiFaceMat: { pbrSet: facePbr, doubleSided: true },
      LJ_CraniumSkinMat: { baseColor: [0.022, 0.415, 0.082], metallic: 0.08, roughness: 0.44, doubleSided: true },
      LJ_SmokeMat: { pbrSet: smokePbr, doubleSided: true },
      LJ_GoldMat: { baseColor: [0.92, 0.72, 0.16], metallic: 0.88, roughness: 0.22, doubleSided: true },
      LJ_FezBlueMat: { baseColor: [0.06, 0.16, 0.62], metallic: 0.18, roughness: 0.44, doubleSided: true },
      LJ_GemRedMat: { baseColor: [0.68, 0.04, 0.08], metallic: 0.25, roughness: 0.34, doubleSided: true },
      LJ_MustacheMat: { baseColor: [0.02, 0.02, 0.03], metallic: 0.08, roughness: 0.50, doubleSided: true },
    },
    extraParts: [
      facePart,
      geomToExtraPart(ljCraniumGeom, 'LJ_GenieCranium', 'head', 'LJ_CraniumSkinMat'),
      geomToExtraPart(mustacheGeom, 'LJ_Mustaches', 'head', 'LJ_MustacheMat'),
      geomToExtraPart(fezDome, 'LJ_FezCap', 'head', 'LJ_FezBlueMat'),
      geomToExtraPart(fezRedRim, 'LJ_FezRim', 'head', 'LJ_GemRedMat'),
      geomToExtraPart(ljGoldHeadGeom, 'LJ_HeadJewelry', 'head', 'LJ_GoldMat'),
      geomToExtraPart(ljGoldBodyGeom, 'LJ_LampAndBracers', 'body', 'LJ_GoldMat'),
      geomToExtraPart(smokeGeom, 'LJ_MysticSmokeTail', 'body', 'LJ_SmokeMat'),
    ],
    groups: {
      root: 'LJ_Root',
      head: { name: 'LJ_HeadGroup', pivotBone: 'Neck01', match: /^(Neck01)$/ },
      weaponArm: { name: 'LJ_WeaponArmGroup', pivotBone: 'R_Arm01', match: /^R_(Arm|ForeArm|Hand|Thumb|Index|Middle|Ring|Little|Elbow)/ },
    },
  });
}

// ============================================================================
// 6. Big Shield Gardna (65240384)
// ============================================================================
async function buildBigShieldGardna(studio, sid) {
  const { svc, call, sessionTag } = studio;
  await call('model3d_scene', { id: sid, action: 'clear' });
  const dir = path.join(CD_ROOT, 'flame swordsman');
  await call('model3d_io', { id: sid, action: 'import', path: path.join(dir, '05451_01J.fbx') });

  const preDoc = svc.store.load(sid, sessionTag);
  const preObj = preDoc.objects.find(o => o.type === 'MESH');
  const preMesh = preDoc.meshes[preObj.mesh];
  const preSkin = preDoc.skins[preObj.skin];
  const headJointIdx = preSkin.joints.indexOf('Head01');
  const helmetVert = new Uint8Array(preMesh.positions.length / 3);
  for (let i = 0; i < helmetVert.length; i++) {
    const x = preMesh.positions[i * 3];
    const y = preMesh.positions[i * 3 + 1];
    const z = preMesh.positions[i * 3 + 2];
    if (preMesh.skinIndices[i * 4] === headJointIdx && (z > 2.848 || y > 0.048 || (Math.abs(x) > 0.088 && z > 2.70))) {
      helmetVert[i] = 1;
    }
  }

  await call('model3d_rig', {
    id: sid,
    action: 'pose',
    poses: [
      { bone: 'Spine01', world_axis_angle: [1, 0, 0, 20] },
      { bone: 'Spine02', world_axis_angle: [1, 0, 0, 12] },
      { bone: 'Neck01', world_axis_angle: [1, 0, 0, -24] },
      { bone: 'Head01', world_axis_angle: [1, 0, 0, -14] },
      { bone: 'Head01', world_axis_angle: [0, 0, 1, -8] },
      { bone: 'L_UpLeg01', world_axis_angle: [0, 1, 0, -24] },
      { bone: 'L_UpLeg01', world_axis_angle: [1, 0, 0, -64] },
      { bone: 'L_Leg01', world_axis_angle: [1, 0, 0, 82] },
      { bone: 'L_Foot01', world_axis_angle: [1, 0, 0, -18] },
      { bone: 'R_UpLeg01', world_axis_angle: [0, 1, 0, 22] },
      { bone: 'R_UpLeg01', world_axis_angle: [1, 0, 0, -34] },
      { bone: 'R_Leg01', world_axis_angle: [1, 0, 0, 96] },
      { bone: 'L_Arm01', world_axis_angle: [0, 1, 0, 28] },
      { bone: 'L_Arm01', world_axis_angle: [0, 0, 1, -56] },
      { bone: 'L_ForeArm01', world_axis_angle: [0, 0, 1, -46] },
      { bone: 'L_ForeArm01', world_axis_angle: [1, 0, 0, -34] },
      { bone: 'R_Arm01', world_axis_angle: [0, 1, 0, -28] },
      { bone: 'R_Arm01', world_axis_angle: [0, 0, 1, 56] },
      { bone: 'R_ForeArm01', world_axis_angle: [0, 0, 1, 46] },
      { bone: 'R_ForeArm01', world_axis_angle: [1, 0, 0, -34] },
    ],
  });
  await call('model3d_rig', { id: sid, action: 'bake_pose', keep_rig: true });

  const doc = svc.store.load(sid, sessionTag);
  const curObj = doc.objects.find(o => o.type === 'MESH');
  const curMesh = doc.meshes[curObj.mesh];
  const excludeRe = /^(Weapon|Sheath|.*Mant|Fur|[LR]_Hat|[LR]_ShoulderArmor|.*Skirt)/;
  const filteredIdx = [];
  for (let t = 0; t + 2 < curMesh.indices.length; t += 3) {
    const a = curMesh.indices[t], b = curMesh.indices[t + 1], c = curMesh.indices[t + 2];
    if (helmetVert[a] || helmetVert[b] || helmetVert[c]) continue;
    filteredIdx.push(a, b, c);
  }
  // Append a compact inner cranium closure weighted to Head01 so the stripped face mask forms a manifold positive-volume head!
  const headJointIdx2 = doc.skins[curObj.skin].joints.indexOf('Head01');
  const wHead0 = worldMatrixOf(doc, 'Head01');
  const skullClose = new THREE.SphereGeometry(0.085, 10, 8);
  skullClose.translate(wHead0[12], wHead0[13] + 0.045, wHead0[14] + 0.045);
  const scNonIdx = skullClose.toNonIndexed();
  const scPos = scNonIdx.attributes.position.array;
  const scNrm = scNonIdx.attributes.normal.array;
  const baseV = curMesh.positions.length / 3;
  const newPos = Array.from(curMesh.positions);
  const newNrm = Array.from(curMesh.normals);
  const newUv = Array.from(curMesh.uvs);
  const newSi = Array.from(curMesh.skinIndices);
  const newSw = Array.from(curMesh.skinWeights);
  for (let i = 0; i < scPos.length / 3; i++) {
    newPos.push(scPos[i * 3], scPos[i * 3 + 1], scPos[i * 3 + 2]);
    newNrm.push(scNrm[i * 3], scNrm[i * 3 + 1], scNrm[i * 3 + 2]);
    newUv.push(0.18, 0.22);
    newSi.push(headJointIdx2, 0, 0, 0);
    newSw.push(1, 0, 0, 0);
    filteredIdx.push(baseV + i);
  }
  curMesh.positions = newPos;
  curMesh.normals = newNrm;
  curMesh.uvs = newUv;
  curMesh.skinIndices = newSi;
  curMesh.skinWeights = newSw;
  delete curMesh.tangents;
  curMesh.indices = filteredIdx;
  if (curMesh.groups?.length) curMesh.groups = [{ start: 0, count: filteredIdx.length, materialIndex: 0 }];
  doc.version += 1;
  svc.store.persist(doc);

  const wHead = worldMatrixOf(doc, 'Head01');
  const wNeck = worldMatrixOf(doc, 'Neck01');
  const wLHand = worldMatrixOf(doc, 'L_Hand01');
  const wRHand = worldMatrixOf(doc, 'R_Hand01');
  const wLLeg = worldMatrixOf(doc, 'L_Leg01');
  const wRLeg = worldMatrixOf(doc, 'R_Leg01');
  const wLFoot = worldMatrixOf(doc, 'L_Toe01');
  const wHips = worldMatrixOf(doc, 'UnderHips01');
  const headP = [wHead[12], wHead[13], wHead[14]];
  const neckP = [wNeck[12], wNeck[13], wNeck[14]];
  const gripMidY = (wLHand[13] + wRHand[13]) * 0.5;
  const bodyMinZ = Math.min(wLFoot[14] - 0.05, wRLeg[14] - 0.12);

  const trouserGeoms = [
    mkTaperedCurve([
      [wHips[12] + 0.16, wHips[13], wHips[14] - 0.02],
      [(wHips[12] + wLLeg[12]) * 0.5 + 0.22, (wHips[13] + wLLeg[13]) * 0.5 - 0.08, (wHips[14] + wLLeg[14]) * 0.5 - 0.06],
      [wLLeg[12] + 0.06, wLLeg[13], wLLeg[14] - 0.16],
    ], 0.28, 0.22, 16, 16),
    mkTaperedCurve([
      [wHips[12] - 0.16, wHips[13], wHips[14] - 0.02],
      [(wHips[12] + wRLeg[12]) * 0.5 - 0.22, (wHips[13] + wRLeg[13]) * 0.5 - 0.08, (wHips[14] + wRLeg[14]) * 0.5 - 0.04],
      [wRLeg[12] - 0.08, wRLeg[13] - 0.04, wRLeg[14] - 0.06],
    ], 0.28, 0.24, 16, 16),
  ];
  const trouserGeom = mergeAny(trouserGeoms);

  const hairGeoms = [];
  const hairCap = new THREE.SphereGeometry(0.158, 18, 14);
  hairCap.scale(0.96, 1.06, 0.96);
  hairCap.translate(headP[0], headP[1] + 0.068, headP[2] + 0.118);
  hairGeoms.push(hairCap);

  const spikeSpecs = [
    [[-0.08, -0.02, 0.14], [-0.04, 0.06, 0.64], [0.22, 0.16, 1.04], 0.082],
    [[-0.02, -0.03, 0.15], [0.14, 0.06, 0.68], [0.54, 0.18, 0.98], 0.084],
    [[0.05, -0.02, 0.14], [0.32, 0.08, 0.60], [0.82, 0.20, 0.82], 0.080],
    [[0.10, -0.01, 0.12], [0.46, 0.10, 0.46], [0.98, 0.22, 0.56], 0.076],
    [[0.12, 0.02, 0.08], [0.52, 0.14, 0.28], [1.04, 0.26, 0.26], 0.072],
    [[0.12, 0.05, 0.04], [0.48, 0.18, 0.10], [0.92, 0.30, 0.00], 0.068],
    [[-0.12, -0.01, 0.12], [-0.24, 0.06, 0.54], [-0.14, 0.18, 0.90], 0.074],
    [[-0.15, 0.00, 0.08], [-0.38, 0.06, 0.38], [-0.42, 0.16, 0.66], 0.068],
    [[-0.15, -0.02, 0.04], [-0.44, 0.00, 0.20], [-0.62, 0.08, 0.36], 0.062],
    [[-0.10, -0.06, 0.08], [-0.16, -0.08, -0.02], [-0.20, -0.10, -0.12], 0.038],
    [[0.10, -0.06, 0.08], [0.15, -0.08, -0.02], [0.18, -0.10, -0.12], 0.038],
    [[0.00, 0.08, 0.14], [0.26, 0.28, 0.50], [0.64, 0.48, 0.58], 0.080],
    [[-0.08, 0.08, 0.12], [0.08, 0.30, 0.46], [0.36, 0.52, 0.52], 0.076],
    [[0.08, 0.08, 0.08], [0.40, 0.30, 0.24], [0.78, 0.50, 0.20], 0.072],
  ];
  for (const [p0, p1, p2, r0] of spikeSpecs) {
    hairGeoms.push(
      mkTaperedCurve([
        [headP[0] + p0[0], headP[1] + p0[1], headP[2] + p0[2]],
        [headP[0] + p1[0], headP[1] + p1[1], headP[2] + p1[2]],
        [headP[0] + p2[0], headP[1] + p2[1], headP[2] + p2[2]],
      ], r0, 0.005, 9, 16),
    );
  }
  const ravenHairGeom = mergeAny(hairGeoms);

  const collarPng = writeProceduralPng('gardna_collar_src.png', (u, v) => {
    const tri = Math.abs(((u * 10) % 1 + 1) % 1 - 0.5) * 2;
    if (v < tri) return [52, 186, 168];
    return [148, 62, 142];
  }, 256);
  const collarPbr = synthesizePbrSet('gardna_collar', collarPng, {
    size: 256, sharpness: 0.2, normalStrength: 1.2,
    classifyPixel: () => ({ metallic: 0.08, roughness: 0.58 }),
  });

  const collarGeom = new THREE.CylinderGeometry(0.30, 0.22, 0.28, 24, 2, true, -Math.PI * 0.72, Math.PI * 1.44);
  collarGeom.rotateX(Math.PI / 2);
  collarGeom.rotateZ(Math.PI + 0.25);
  collarGeom.translate(neckP[0] - 0.04, neckP[1] + 0.02, neckP[2] + 0.05);
  collarGeom.computeVertexNormals();

  const rawShieldParts = buildBigShieldParts({});
  const shieldBaseZ = bodyMinZ + 0.02;
  const shieldScale = (headP[2] - 0.18 - shieldBaseZ) / 1.41;
  const shieldFwdY = gripMidY + 0.05;

  const shieldMatMap = {
    Mat_ShieldBronze: 'Gardna_ShieldBronzeMat',
    Mat_ShieldPurple: 'Gardna_ShieldPurpleMat',
    Mat_ShieldVioletGlow: 'Gardna_ShieldSilverVioletMat',
    Mat_ShieldSilverViolet: 'Gardna_ShieldSilverVioletMat',
    Mat_ShieldEyeCrimson: 'Gardna_ShieldCrimsonEyeMat',
    Mat_ShieldCrimsonEye: 'Gardna_ShieldCrimsonEyeMat',
    Mat_ShieldObsidian: 'Gardna_ShieldObsidianMat',
    Mat_GoldRivets: 'Gardna_GoldRivetsMat',
    Mat_ForgedSteel: 'Gardna_ForgedSteelMat',
    Mat_ShieldGripLeather: 'Gardna_BootMat',
  };

  const extraShieldParts = rawShieldParts.map((sp, idx) => {
    const vc = sp.pos.length / 3;
    const dPos = new Float32Array(vc * 3);
    for (let i = 0; i < vc; i++) {
      const tx = sp.pos[i * 3], ty = sp.pos[i * 3 + 1], tz = sp.pos[i * 3 + 2];
      dPos[i * 3] = tx * shieldScale;
      dPos[i * 3 + 1] = -tz * shieldScale + shieldFwdY;
      dPos[i * 3 + 2] = ty * shieldScale + shieldBaseZ;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(sp.uv), 2));
    g.setIndex(Array.from(sp.idx));
    g.computeVertexNormals();
    const hintName = sp.materialHint?.name || 'Mat_ShieldBronze';
    return {
      name: `Gardna_${sp.name || idx}`,
      bucket: 'shield',
      matKey: shieldMatMap[hintName] || 'Gardna_ShieldBronzeMat',
      positions: dPos,
      normals: g.attributes.normal.array,
      uvs: g.attributes.uv.array,
      indices: Uint32Array.from(sp.idx),
    };
  });

  const warriorSkinPbr = synthesizePbrSet(
    'gardna_warrior_skin',
    path.join(dir, 'tex_05451_01J_1_def.png'),
    {
      size: 1024,
      sharpness: 0.38,
      normalStrength: 1.8,
      gradePixel: (r, g, b) => {
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (r > 215 && g > 215 && b > 210) return [245, 32, 18];
        if (b > r + 35 && g > 80) return [220, 22, 12];
        if (sat < 28 && lum > 0.38 && lum < 0.86) {
          return [Math.min(255, 92 + lum * 135), Math.min(255, 52 + lum * 84), Math.min(255, 24 + lum * 46)];
        }
        return [Math.min(255, r * 1.02), Math.min(255, g * 0.84), Math.min(255, b * 0.68)];
      },
      classifyPixel: () => ({ metallic: 0.06, roughness: 0.52 }),
    },
  );

  const orangeTrousersPbr = synthesizePbrSet(
    'gardna_trousers',
    path.join(dir, 'tex_05451_01J_1_def.png'),
    {
      size: 1024,
      sharpness: 0.38,
      normalStrength: 2.2,
      gradePixel: (r, g, b) => {
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const baseL = Math.max(0.22, Math.pow(lum, 0.9));
        return [
          Math.min(255, 78 + baseL * 162),
          Math.min(255, 30 + baseL * 64),
          Math.min(255, 8 + baseL * 18),
        ];
      },
      classifyPixel: () => ({ metallic: 0.05, roughness: 0.80 }),
    },
  );

  return finalizeCharacterInStudio(studio, sid, {
    slug: 'big-shield-gardna',
    cardId: 65240384,
    name: 'BigShieldGardna',
    title: '大盾守卫 Big Shield Gardna',
    targetHeight: 2.42,
    flipV: false,
    excludeBoneRegex: excludeRe,
    defaultMaterialKey: 'Gardna_WarriorMat',
    triangleMaterialFn: ({ bone }) => {
      if (/UpLeg|UnderHips|Hips/i.test(bone)) return 'Gardna_TrousersMat';
      if (/^(L_Leg|R_Leg|L_Foot|R_Foot|L_Toe|R_Toe|L_Knee|R_Knee)/i.test(bone)) return 'Gardna_BootMat';
      return 'Gardna_WarriorMat';
    },
    materials: {
      Gardna_WarriorMat: { pbrSet: warriorSkinPbr, doubleSided: true },
      Gardna_TrousersMat: { pbrSet: orangeTrousersPbr, doubleSided: true },
      Gardna_BootMat: { baseColor: [0.075, 0.048, 0.024], metallic: 0.08, roughness: 0.76, doubleSided: true },
      Gardna_RavenHairMat: { baseColor: [0.025, 0.018, 0.032], metallic: 0.22, roughness: 0.36, doubleSided: true },
      Gardna_CollarMat: { pbrSet: collarPbr, doubleSided: true },
      Gardna_ShieldBronzeMat: { baseColor: [0.68, 0.48, 0.22], metallic: 0.84, roughness: 0.28, doubleSided: true },
      Gardna_ShieldPurpleMat: { baseColor: [0.24, 0.08, 0.42], metallic: 0.56, roughness: 0.30, doubleSided: true },
      Gardna_ShieldSilverVioletMat: { baseColor: [0.66, 0.58, 0.82], metallic: 0.78, roughness: 0.24, doubleSided: true },
      Gardna_ShieldCrimsonEyeMat: {
        baseColor: [0.95, 0.08, 0.34],
        metallic: 0.35,
        roughness: 0.16,
        emissiveColor: [0.85, 0.06, 0.28],
        emissiveStrength: 0.90,
        doubleSided: true,
      },
      Gardna_ShieldObsidianMat: { baseColor: [0.03, 0.02, 0.05], metallic: 0.36, roughness: 0.46, doubleSided: true },
      Gardna_GoldRivetsMat: { baseColor: [0.90, 0.70, 0.24], metallic: 0.88, roughness: 0.22, doubleSided: true },
      Gardna_ForgedSteelMat: { baseColor: [0.18, 0.19, 0.23], metallic: 0.78, roughness: 0.40, doubleSided: true },
    },
    extraParts: [
      geomToExtraPart(ravenHairGeom, 'Gardna_RavenMane', 'head', 'Gardna_RavenHairMat'),
      geomToExtraPart(collarGeom, 'Gardna_MartialCollar', 'body', 'Gardna_CollarMat'),
      geomToExtraPart(trouserGeom, 'Gardna_MartialTrousers', 'body', 'Gardna_TrousersMat'),
      ...extraShieldParts,
    ],
    groups: {
      root: 'Gardna_Root',
      head: { name: 'Gardna_HeadGroup', pivotBone: 'Neck01', match: /^(Neck01|Head01|Head01_End|Chin01|Chin01_End|[CLR]_\d+_Lip01)$/ },
      shield: { name: 'Gardna_ShieldGroup', customWorldPivot: [0, -0.22, 1.05] },
    },
  });
}

async function main() {
  const studio = createStudio130Session('batch2-part2-v3');
  const sc = await studio.call('model3d_scene', { action: 'new', title: 'Batch 2 Part 2 v3' });
  const sid = sc.id;

  const builders = [
    ['66602787', buildSaggiDarkClown],
    ['97590747', buildLaJinn],
    ['65240384', buildBigShieldGardna],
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
