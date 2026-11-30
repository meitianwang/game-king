#!/usr/bin/env node
/**
 * build_batch1_official8.mjs
 * Builds Batch 1 (8 official sculpted & rigged characters) natively through
 * Klaus 3D Studio 1.3.0 (Model3DService):
 *   1. duelist-kaiba  — Seto Kaiba (aomoti式 37K PMX + Battle City Duel Disk + Card)
 *   2. 28279543       — Curse of Dragon (Frontlines 1110219.fbx)
 *   3. 66889139       — Gaia the Dragon Champion (Cross Duel Gaia Rider 04044_01J + Curse of Dragon)
 *   4. 78193831       — Buster Blader (Frontlines 1120001.fbx)
 *   5. 99785935       — Alpha The Magnet Warrior (Frontlines 1110257.fbx)
 *   6. 39256679       — Beta The Magnet Warrior (Frontlines 1110258.fbx)
 *   7. 5053103        — Battle Ox (Frontlines 1110263.fbx)
 *   8. 17985575       — Lord of D. (Frontlines 1120046.fbx)
 */
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  REPO_ROOT,
  TEX_DIR,
  createStudio130Session,
  synthesizePbrSet,
  parsePmxFile,
  injectPmxRigIntoDoc,
  finalizeCharacterInStudio,
} from './studio130-pipeline.mjs';
import { worldMatrixOf } from '/Users/meitianwang/workspace/klaus/apps/desktop/dist/main/model3d/scene-math.js';

const FL_ROOT = '/tmp/ygo-community-models/frontlines';
const CD_ROOT = '/tmp/ygo-community-models/cross_duel/Cross Duel Models';
const KAIBA_PMX_DIR = '/tmp/ygo-community-models/kaiba_aomoti/aomoti式_海馬瀬人＆緑の海馬くん/aomoti式_海馬瀬人＆緑の海馬くん';

// Helper: small crisp 3D Yu-Gi-Oh! card mesh pinched at a world point & orientation
function buildDuelCardPart(center, eulerDeg, bucket, matKey) {
  const hw = 0.032, hh = 0.046, ht = 0.0014;
  const g = new THREE.BoxGeometry(hw * 2, ht * 2, hh * 2);
  const q = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(eulerDeg[0]),
      THREE.MathUtils.degToRad(eulerDeg[1]),
      THREE.MathUtils.degToRad(eulerDeg[2]),
      'XYZ',
    ),
  );
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...center), q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return {
    name: 'Kaiba_DuelCard',
    bucket,
    matKey,
    positions: g.attributes.position.array,
    normals: g.attributes.normal.array,
    uvs: g.attributes.uv.array,
    indices: g.index.array,
  };
}

// ---------------------------------------------------------------------------
// 1. Seto Kaiba (duelist-kaiba)
// ---------------------------------------------------------------------------
async function buildSetoKaiba(studio, sid) {
  const { svc, call, sessionTag } = studio;

  // Step A: Extract Battle City Duel Disk (`juedoupan`) geometry from Frontlines Kaiba FBX
  await call('model3d_scene', { id: sid, action: 'clear' });
  await call('model3d_io', {
    id: sid,
    action: 'import',
    path: path.join(FL_ROOT, 'Characters/Kaiba Noah/haimalairen.fbx'),
  });
  await call('model3d_rig', { id: sid, action: 'bake_pose', keep_rig: true });
  const flDoc = svc.store.load(sid, sessionTag);
  const ddObj = flDoc.objects.find(o => o.type === 'MESH' && /juedoupan/i.test(o.name));
  const ddMesh = flDoc.meshes[ddObj.mesh];
  const ddWm = new THREE.Matrix4().fromArray(worldMatrixOf(flDoc, ddObj.name));
  const ddNMat = new THREE.Matrix3().getNormalMatrix(ddWm);

  // Center Duel Disk around its own centroid in local space before mounting onto PMX Kaiba's left forearm!
  const ddRawPos = [];
  const ddRawNrm = [];
  const ddRawUv = [];
  let dMinX = 1e9, dMinY = 1e9, dMinZ = 1e9, dMaxX = -1e9, dMaxY = -1e9, dMaxZ = -1e9;
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < ddMesh.positions.length; i += 3) {
    v.set(ddMesh.positions[i], ddMesh.positions[i+1], ddMesh.positions[i+2]).applyMatrix4(ddWm);
    n.set(ddMesh.normals[i], ddMesh.normals[i+1], ddMesh.normals[i+2]).applyMatrix3(ddNMat).normalize();
    ddRawPos.push(v.x, v.y, v.z);
    ddRawNrm.push(n.x, n.y, n.z);
    ddRawUv.push(ddMesh.uvs[i/3*2], ddMesh.uvs[i/3*2+1]); // fbx.js already converted V to glTF top-origin!
    if (v.x < dMinX) dMinX = v.x; if (v.x > dMaxX) dMaxX = v.x;
    if (v.y < dMinY) dMinY = v.y; if (v.y > dMaxY) dMaxY = v.y;
    if (v.z < dMinZ) dMinZ = v.z; if (v.z > dMaxZ) dMaxZ = v.z;
  }
  const dCx = (dMinX + dMaxX) * 0.5, dCy = (dMinY + dMaxY) * 0.5, dCz = (dMinZ + dMaxZ) * 0.5;

  // Step B: Parse & inject high-poly `aomoti式_海馬瀬人ver.1.1.pmx` (37,410 tris) into Model3DService 1.3.0
  await call('model3d_scene', { id: sid, action: 'clear' });
  const pmx = parsePmxFile(path.join(KAIBA_PMX_DIR, '海馬瀬人ver.1.1.pmx'));

  const matKeyFn = (m, mi) => {
    // Skip MMD optional facial gloom/blush expression overlays (indices 20, 21, 22 -> hyo.png)
    if (mi >= 20 || (m.texFile && /hyo/i.test(m.texFile))) return null;
    if (mi === 5) return 'Kaiba_MouthLine';
    if (m.texFile && /eye/i.test(m.texFile)) return 'Kaiba_Eye';
    if (m.texFile && /kao/i.test(m.texFile)) return 'Kaiba_Face';
    if (m.texFile && /kami/i.test(m.texFile)) return 'Kaiba_Hair';
    if (m.texFile && /huku/i.test(m.texFile)) return 'Kaiba_Suit';
    if (m.texFile && /KC/i.test(m.texFile)) return 'Kaiba_KC';
    if (m.texFile && /kt/i.test(m.texFile)) return 'Kaiba_Coat';
    return 'Kaiba_Hardware'; // kz&brt.png (metal buckles, belts, card pendant, rivets)
  };
  injectPmxRigIntoDoc(studio, sid, pmx, matKeyFn);

  // Step C: Pose Seto Kaiba in his signature arrogant Battle City stance!
  // Doc space: +X is left arm, -X is right arm, -Y is forward (+Z in glTF), +Z is UP!
  await call('model3d_rig', {
    id: sid,
    action: 'pose',
    skin: 'PMX_Armature',
    poses: [
      // Confident torso twist & chin slightly raised looking down at opponent
      { bone: '下半身', world_axis_angle: [0, 0, 1, -10] },
      { bone: '上半身', world_axis_angle: [0, 0, 1, 8] },
      { bone: '上半身2', world_axis_angle: [1, 0, 0, -4] },
      { bone: '首', world_axis_angle: [0, 0, 1, 4] },
      { bone: '頭', world_axis_angle: [1, 0, 0, 4] },
      // Heroic shoulder-width Battle City leg stance
      { bone: '左足', world_axis_angle: [0, 1, 0, -7] },
      { bone: '左足', world_axis_angle: [1, 0, 0, 8] },
      { bone: '左ひざ', world_axis_angle: [1, 0, 0, -10] },
      { bone: '左足首', world_axis_angle: [1, 0, 0, 4] },
      { bone: '右足', world_axis_angle: [0, 1, 0, 8] },
      { bone: '右足', world_axis_angle: [1, 0, 0, -6] },
      { bone: '右ひざ', world_axis_angle: [1, 0, 0, -8] },
      { bone: '右足首', world_axis_angle: [1, 0, 0, 12] },
      // Left arm (+X -> down & forward across chest displaying Battle City Duel Disk!)
      // Note PMX bind pose is A-pose (~38 deg down from horizontal): bring down slightly & bend elbow forward (-Y)!
      { bone: '左腕', world_axis_angle: [0, 1, 0, 18] },
      { bone: '左腕', world_axis_angle: [0, 0, 1, -24] },
      { bone: '左ひじ', world_axis_angle: [0, 0, 1, -62] },
      { bone: '左ひじ', world_axis_angle: [1, 0, 0, 28] },
      { bone: '左手首', world_axis_angle: [0, 1, 0, -18] },
      // Fist clenched under Duel Disk
      { bone: '左人指１', world_axis_angle: [0, 1, 0, 55] }, { bone: '左人指２', world_axis_angle: [0, 1, 0, 65] },
      { bone: '左中指１', world_axis_angle: [0, 1, 0, 58] }, { bone: '左中指２', world_axis_angle: [0, 1, 0, 65] },
      { bone: '左薬指１', world_axis_angle: [0, 1, 0, 60] }, { bone: '左薬指２', world_axis_angle: [0, 1, 0, 65] },
      { bone: '左小指１', world_axis_angle: [0, 1, 0, 60] }, { bone: '左小指２', world_axis_angle: [0, 1, 0, 65] },
      // Right arm (-X -> raised heroically forward-right pinching his Blue-Eyes card!)
      { bone: '右腕', world_axis_angle: [0, 1, 0, 14] },
      { bone: '右腕', world_axis_angle: [0, 0, 1, 44] },
      { bone: '右ひじ', world_axis_angle: [0, 0, 1, 34] },
      { bone: '右ひじ', world_axis_angle: [1, 0, 0, 32] },
      { bone: '右手首', world_axis_angle: [0, 1, 0, 22] },
      // Index & middle straight pinching card; ring & pinky curled!
      { bone: '右薬指１', world_axis_angle: [0, 1, 0, -65] }, { bone: '右薬指２', world_axis_angle: [0, 1, 0, -70] },
      { bone: '右小指１', world_axis_angle: [0, 1, 0, -68] }, { bone: '右小指２', world_axis_angle: [0, 1, 0, -70] },
      // Dramatic wind-swept Battle City white coat flare!
      { bone: 'コート2-2', world_axis_angle: [1, 0, 0, -12] },
      { bone: 'コート3-2', world_axis_angle: [1, 0, 0, -16] },
      { bone: 'コート4-2', world_axis_angle: [1, 0, 0, -18] },
      { bone: 'コート5-2', world_axis_angle: [1, 0, 0, -16] },
      { bone: 'コート6-2', world_axis_angle: [1, 0, 0, -12] },
      { bone: 'コート1-3', world_axis_angle: [0, 1, 0, -10] },
      { bone: 'コート7-3', world_axis_angle: [0, 1, 0, 10] },
    ],
  });

  await call('model3d_rig', { id: sid, action: 'bake_pose', keep_rig: true });

  // Read posed left forearm (`左ひじ` -> `左手首`) & right index fingertip (`右人指３`) to place Duel Disk & Card!
  const posedDoc = svc.store.load(sid, sessionTag);
  const wLFore = worldMatrixOf(posedDoc, '左ひじ');
  const wLWrist = worldMatrixOf(posedDoc, '左手首');
  const wRIdx = worldMatrixOf(posedDoc, '右人指３');

  const lForePos = new THREE.Vector3(wLFore[12], wLFore[13], wLFore[14]);
  const lWristPos = new THREE.Vector3(wLWrist[12], wLWrist[13], wLWrist[14]);
  const rCardPos = new THREE.Vector3(wRIdx[12] - 0.03, wRIdx[13] - 0.04, wRIdx[14] + 0.01);

  // Align Duel Disk long blade along forearm vector & facing outward/upward!
  const ddMountPos = lForePos.clone().lerp(lWristPos, 0.68).add(new THREE.Vector3(0.035, -0.045, 0.035));
  const ddScale = 1.68; // Match PMX 1.98m scale (`haimalairen` was ~1.0m tall)
  const ddRotQ = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(THREE.MathUtils.degToRad(18), THREE.MathUtils.degToRad(-12), THREE.MathUtils.degToRad(-52), 'XYZ'),
  );
  const ddFinalPos = new Float32Array(ddRawPos.length);
  const ddFinalNrm = new Float32Array(ddRawNrm.length);
  for (let i = 0; i < ddRawPos.length; i += 3) {
    v.set((ddRawPos[i] - dCx) * ddScale, (ddRawPos[i+1] - dCy) * ddScale, (ddRawPos[i+2] - dCz) * ddScale)
      .applyQuaternion(ddRotQ)
      .add(ddMountPos);
    n.set(ddRawNrm[i], ddRawNrm[i+1], ddRawNrm[i+2]).applyQuaternion(ddRotQ).normalize();
    ddFinalPos[i] = v.x; ddFinalPos[i+1] = v.y; ddFinalPos[i+2] = v.z;
    ddFinalNrm[i] = n.x; ddFinalNrm[i+1] = n.y; ddFinalNrm[i+2] = n.z;
  }

  // Synthesize crisp PBR maps for Seto Kaiba
  const pbrFace = synthesizePbrSet('kaiba_face', path.join(KAIBA_PMX_DIR, 'kao.png'), {
    normalStrength: 0.7, baseRoughness: 0.62, baseMetallic: 0.02, sharpen: false,
  });
  const pbrEye = synthesizePbrSet('kaiba_eye', path.join(KAIBA_PMX_DIR, 'eye.png'), {
    normalStrength: 0.4, baseRoughness: 0.16, baseMetallic: 0.05, sharpen: false,
  });
  const pbrHair = synthesizePbrSet('kaiba_hair', path.join(KAIBA_PMX_DIR, 'kami.png'), {
    normalStrength: 1.8, baseRoughness: 0.44, baseMetallic: 0.08,
  });
  const pbrCoat = synthesizePbrSet('kaiba_coat', path.join(KAIBA_PMX_DIR, 'kt.png'), {
    normalStrength: 2.0, baseRoughness: 0.46, baseMetallic: 0.06,
    classifyPbr: (r, g, b) => (r > 200 && g > 200 && b > 205 ? { roughness: 0.42, metallic: 0.05 } : { roughness: 0.58, metallic: 0.12 }),
  });
  const pbrSuit = synthesizePbrSet('kaiba_suit', path.join(KAIBA_PMX_DIR, 'huku.png'), {
    normalStrength: 2.0, baseRoughness: 0.48, baseMetallic: 0.10,
  });
  const pbrKC = synthesizePbrSet('kaiba_kc', path.join(KAIBA_PMX_DIR, 'KC.png'), {
    normalStrength: 2.2, baseRoughness: 0.24, baseMetallic: 0.85,
  });
  const pbrHardware = synthesizePbrSet('kaiba_hw', path.join(KAIBA_PMX_DIR, 'kz&brt.png'), {
    normalStrength: 2.4,
    classifyPbr: (r, g, b, _u, _v, lum) =>
      lum > 0.48 ? { metallic: 0.88, roughness: 0.20 } : { metallic: 0.18, roughness: 0.42 },
  });
  const pbrDuelDisk = synthesizePbrSet(
    'kaiba_dueldisk',
    path.join(FL_ROOT, 'Characters/Kaiba Noah/juedoupan.png'),
    {
      normalStrength: 2.6,
      classifyPbr: (r, g, b) =>
        b > r + 25 ? { metallic: 0.65, roughness: 0.22 } : { metallic: 0.84, roughness: 0.24 },
      classifyEmissive: (r, g, b) => (b > 170 && g > 120 && r < 110 ? [30, 150, 255] : null),
    },
  );

  return finalizeCharacterInStudio(studio, sid, {
    slug: 'duelist-kaiba',
    cardId: 'duelist-kaiba',
    name: 'SetoKaiba',
    title: '海马濑人 Seto Kaiba (Battle City)',
    targetHeight: 2.10,
    flipV: false, // PMX already glTF UV convention!
    materials: {
      Kaiba_Face: { pbrSet: pbrFace, doubleSided: true },
      Kaiba_MouthLine: { baseColor: [0.12, 0.07, 0.07], roughness: 0.7, metallic: 0.0 },
      Kaiba_Eye: { pbrSet: pbrEye, alphaMode: 'BLEND', doubleSided: true },
      Kaiba_Hair: { pbrSet: pbrHair, doubleSided: true },
      Kaiba_Coat: { pbrSet: pbrCoat, doubleSided: true },
      Kaiba_Suit: { pbrSet: pbrSuit, doubleSided: true },
      Kaiba_KC: { pbrSet: pbrKC, doubleSided: true },
      Kaiba_Hardware: { pbrSet: pbrHardware, doubleSided: true },
      Kaiba_DuelDiskMat: { pbrSet: pbrDuelDisk, doubleSided: true, emissiveStrength: 0.7 },
      Kaiba_CardMat: { baseColor: [0.82, 0.88, 0.98], metallic: 0.55, roughness: 0.22, emissiveColor: [0.18, 0.42, 0.85], emissiveStrength: 0.35 },
    },
    groups: {
      root: 'Kaiba_Root',
      head: { name: 'Kaiba_HeadGroup', pivotBone: '首', match: /^(首|頭|両目|左目|右目|髪|前髪|横髪|後髪)/ },
      weaponArm: { name: 'Kaiba_WeaponArmGroup', pivotBone: '右腕', match: /^(右腕|右ひじ|右手首|右親指|右人指|右中指|右薬指|右小指)/ },
    },
    extraParts: [
      {
        name: 'Kaiba_BattleCityDuelDisk',
        bucket: 'body',
        matKey: 'Kaiba_DuelDiskMat',
        positions: ddFinalPos,
        normals: ddFinalNrm,
        uvs: ddRawUv,
        indices: ddMesh.indices,
      },
      buildDuelCardPart([rCardPos.x, rCardPos.y, rCardPos.z], [25, 12, -35], 'weaponArm', 'Kaiba_CardMat'),
    ],
  });
}

// ---------------------------------------------------------------------------
// 2. Curse of Dragon (28279543)
// ---------------------------------------------------------------------------
async function buildCurseOfDragon(studio, sid) {
  const { call } = studio;
  await call('model3d_scene', { id: sid, action: 'clear' });
  await call('model3d_io', {
    id: sid,
    action: 'import',
    path: path.join(FL_ROOT, 'Monsters/1110219/1110219.fbx'),
  });
  await call('model3d_rig', {
    id: sid,
    action: 'pose',
    poses: [
      { bone: 'Bip001 Neck', world_axis_angle: [0, 0, 1, -8] },
      { bone: 'Bip001 Head', world_axis_angle: [1, 0, 0, -6] },
      { bone: 'Bone04', world_axis_angle: [1, 0, 0, 12] }, // roar wider!
      { bone: 'Bone06', world_axis_angle: [0, 1, 0, -8] },
      { bone: 'Bone16', world_axis_angle: [0, 1, 0, 8] },
      { bone: 'Bone37', world_axis_angle: [0, 0, 1, 10] },
      { bone: 'Bone39', world_axis_angle: [0, 0, 1, -14] },
    ],
  });
  await call('model3d_rig', { id: sid, action: 'bake_pose', keep_rig: true });

  const pbr = synthesizePbrSet(
    'curse_of_dragon',
    path.join(FL_ROOT, 'Monsters/1110219/1110219.png'),
    {
      normalStrength: 2.8,
      gradePixel: (r, g, b, a) => [Math.min(255, r * 1.06), Math.min(255, g * 1.03), b * 0.94, a],
      classifyPbr: (r, g, b) => {
        // Golden dragon skeletal plates vs crimson mouth/dark wing shadow
        if (r > 150 && g > 125 && b < 130) return { metallic: 0.78, roughness: 0.26 };
        if (r > 140 && g < 70 && b < 70) return { metallic: 0.12, roughness: 0.35 };
        return { metallic: 0.32, roughness: 0.50 };
      },
      classifyEmissive: (r, g, b) => (r > 175 && g < 65 && b < 65 ? [220, 28, 18] : null),
    },
  );

  return finalizeCharacterInStudio(studio, sid, {
    slug: 'curse-of-dragon',
    cardId: 28279543,
    name: 'CurseOfDragon',
    title: '诅咒之龙 Curse of Dragon',
    targetHeight: 2.85,
    flipV: false,
    defaultMaterialKey: 'CoD_Mat',
    materials: {
      CoD_Mat: { pbrSet: pbr, doubleSided: true, emissiveStrength: 0.9 },
    },
    groups: {
      root: 'CoD_Root',
      head: { name: 'CoD_HeadGroup', pivotBone: 'Bip001 Neck', match: /^(Bip001 Neck|Bip001 Neck1|Bip001 Head|Bone04)$/ },
      wingL: { name: 'CoD_WingLGroup', pivotBone: 'Bone06', match: /^Bone0[6-9]|^Bone1[0-5]/ },
      wingR: { name: 'CoD_WingRGroup', pivotBone: 'Bone16', match: /^Bone1[6-9]|^Bone2[0-5]/ },
      tail: { name: 'CoD_TailGroup', pivotBone: 'Bone36', match: /^Bone(3[6-9]|4[0-5])/ },
    },
  });
}

// ---------------------------------------------------------------------------
// 3. Gaia the Dragon Champion (66889139)
//    Cross Duel Gaia Rider + Twin Spiral Lances mounted astride Curse of Dragon!
// ---------------------------------------------------------------------------
async function buildGaiaDragonChampion(studio, sid) {
  const { svc, call, sessionTag } = studio;

  // Step A: Load & pose Cross Duel Gaia (`04044_01J.fbx`), extract ONLY `02` Rider + Twin Lances!
  await call('model3d_scene', { id: sid, action: 'clear' });
  await call('model3d_io', {
    id: sid,
    action: 'import',
    path: path.join(CD_ROOT, 'gaia/04044_01J.fbx'),
  });
  // Snap Gaia's parked detachable helmet (stored at X = -1.9245m in 04044_01J.fbx) directly onto his head (X = 0) before posing!
  const preDoc = svc.store.load(sid, sessionTag);
  const preMesh = preDoc.meshes[preDoc.objects.find(o => o.type === 'MESH').mesh];
  for (let i = 0; i < preMesh.positions.length / 3; i++) {
    if (preMesh.positions[i * 3] < -1.35) {
      preMesh.positions[i * 3] += 1.9245;
    }
  }
  preDoc.version += 1;
  svc.store.persist(preDoc);

  await call('model3d_rig', {
    id: sid,
    action: 'pose',
    poses: [
      // Straddle dragon back (knees bent high along Curse of Dragon's flanks!)
      { bone: 'L02_UpLeg01', world_axis_angle: [0, 1, 0, -38] },
      { bone: 'L02_UpLeg01', world_axis_angle: [1, 0, 0, -54] },
      { bone: 'L02_Leg01', world_axis_angle: [1, 0, 0, 76] },
      { bone: 'R02_UpLeg01', world_axis_angle: [0, 1, 0, 38] },
      { bone: 'R02_UpLeg01', world_axis_angle: [1, 0, 0, -54] },
      { bone: 'R02_Leg01', world_axis_angle: [1, 0, 0, 76] },
      // Heroic forward lean
      { bone: 'C02_Spine01', world_axis_angle: [1, 0, 0, 12] },
      { bone: 'C02_Head01', world_axis_angle: [1, 0, 0, -8] },
      // Left arm + Left Spiral Lance aimed razor-sharp FORWARD (-Y_doc) flanking dragon neck!
      { bone: 'L02_Arm01', world_axis_angle: [0, 1, 0, 38] },
      { bone: 'L02_Arm01', world_axis_angle: [0, 0, 1, -22] },
      { bone: 'L02_ForeArm01', world_axis_angle: [0, 0, 1, -18] },
      { bone: 'Weapone_L02', world_axis_angle: [0, 0, 1, 24] },
      { bone: 'Weapone_L02', world_axis_angle: [0, 1, 0, -34] },
      { bone: 'Weapone_L02', world_axis_angle: [1, 0, 0, -14] },
      { bone: 'L02_Index01', world_axis_angle: [0, 1, 0, 75] },
      { bone: 'L02_Middle01', world_axis_angle: [0, 1, 0, 75] },
      { bone: 'L02_Ring01', world_axis_angle: [0, 1, 0, 75] },
      { bone: 'L02_Pinky01', world_axis_angle: [0, 1, 0, 75] },
      // Right arm + Right Spiral Lance aimed symmetrically FORWARD (-Y_doc)!
      { bone: 'R02_Arm01', world_axis_angle: [0, 1, 0, -38] },
      { bone: 'R02_Arm01', world_axis_angle: [0, 0, 1, 22] },
      { bone: 'R02_ForeArm01', world_axis_angle: [0, 0, 1, 18] },
      { bone: 'Weapone_R02', world_axis_angle: [0, 0, 1, -24] },
      { bone: 'Weapone_R02', world_axis_angle: [0, 1, 0, 34] },
      { bone: 'Weapone_R02', world_axis_angle: [1, 0, 0, -14] },
      { bone: 'R02_Index01', world_axis_angle: [0, 1, 0, -75] },
      { bone: 'R02_Middle01', world_axis_angle: [0, 1, 0, -75] },
      { bone: 'R02_Ring01', world_axis_angle: [0, 1, 0, -75] },
      { bone: 'R02_Pinky01', world_axis_angle: [0, 1, 0, -75] },
    ],
  });
  await call('model3d_rig', { id: sid, action: 'bake_pose', keep_rig: true });

  // Extract posed Rider triangles (`^[CLR]02_|^Weapone_[LR]02` bones ONLY; discard `01` warhorse)
  const gDoc = svc.store.load(sid, sessionTag);
  const gObj = gDoc.objects.find(o => o.type === 'MESH');
  const gMesh = gDoc.meshes[gObj.mesh];
  const gWm = new THREE.Matrix4().fromArray(worldMatrixOf(gDoc, gObj.name));
  const gNMat = new THREE.Matrix3().getNormalMatrix(gWm);
  const gSkin = gDoc.skins[gObj.skin];
  const gJoints = gSkin.joints;
  const wHips02 = worldMatrixOf(gDoc, 'C02_Hips01');
  const hips02 = new THREE.Vector3(wHips02[12], wHips02[13], wHips02[14]);

  // Scale & seat Gaia Rider onto Curse of Dragon's dorsal saddle (`[0, -0.055, 0.635]` in CoD space)!
  const riderScale = 0.205;
  const saddleTarget = new THREE.Vector3(0.0, -0.055, 0.635);

  const vCount = gMesh.positions.length / 3;
  const isRiderVert = new Uint8Array(vCount);
  const isWeaponVert = new Uint8Array(vCount);
  const rPosAll = new Float32Array(vCount * 3);
  const rNrmAll = new Float32Array(vCount * 3);
  const v = new THREE.Vector3(), n = new THREE.Vector3();

  for (let i = 0; i < vCount; i++) {
    let bestW = -1, bestJ = '';
    for (let k = 0; k < 4; k++) {
      const w = gMesh.skinWeights[i*4 + k];
      if (w > bestW) { bestW = w; bestJ = gJoints[gMesh.skinIndices[i*4 + k]] || ''; }
    }
    if (/^(?:[CLR]02_|Weapone_[LR]02)/.test(bestJ)) {
      isRiderVert[i] = 1;
      if (/^(R02_Arm|R02_ForeArm|R02_Hand|R02_Index|R02_Middle|R02_Ring|R02_Pinky|R02_Thumb|Weapone_R02)/i.test(bestJ)) {
        isWeaponVert[i] = 1;
      }
    }
    v.set(gMesh.positions[i*3], gMesh.positions[i*3+1], gMesh.positions[i*3+2])
      .applyMatrix4(gWm)
      .sub(hips02)
      .multiplyScalar(riderScale)
      .add(saddleTarget);
    n.set(gMesh.normals[i*3], gMesh.normals[i*3+1], gMesh.normals[i*3+2]).applyMatrix3(gNMat).normalize();
    rPosAll[i*3] = v.x; rPosAll[i*3+1] = v.y; rPosAll[i*3+2] = v.z;
    rNrmAll[i*3] = n.x; rNrmAll[i*3+1] = n.y; rNrmAll[i*3+2] = n.z;
  }

  const packSub = (wantWeapon) => {
    const pos = [], nrm = [], uv = [], idx = [], map = new Map();
    for (let t = 0; t + 2 < gMesh.indices.length; t += 3) {
      const a = gMesh.indices[t], b = gMesh.indices[t+1], c = gMesh.indices[t+2];
      if (!isRiderVert[a] || !isRiderVert[b] || !isRiderVert[c]) continue;
      const isW = Boolean(isWeaponVert[a] && isWeaponVert[b] && isWeaponVert[c]);
      if (isW !== wantWeapon) continue;
      for (const vi of [a, b, c]) {
        let nvi = map.get(vi);
        if (nvi === undefined) {
          nvi = pos.length / 3;
          map.set(vi, nvi);
          pos.push(rPosAll[vi*3], rPosAll[vi*3+1], rPosAll[vi*3+2]);
          nrm.push(rNrmAll[vi*3], rNrmAll[vi*3+1], rNrmAll[vi*3+2]);
          uv.push(gMesh.uvs[vi*2], gMesh.uvs[vi*2+1]);
        }
        idx.push(nvi);
      }
    }
    return { pos, nrm, uv, idx };
  };
  const riderBody = packSub(false);
  const riderWeapon = packSub(true);

  // Step B: Load & pose Curse of Dragon (`1110219.fbx`) as the flying mount!
  await call('model3d_scene', { id: sid, action: 'clear' });
  await call('model3d_io', {
    id: sid,
    action: 'import',
    path: path.join(FL_ROOT, 'Monsters/1110219/1110219.fbx'),
  });
  await call('model3d_rig', {
    id: sid,
    action: 'pose',
    poses: [
      { bone: 'Bip001 Neck', world_axis_angle: [1, 0, 0, 8] },
      { bone: 'Bone04', world_axis_angle: [1, 0, 0, 14] },
      { bone: 'Bone06', world_axis_angle: [0, 1, 0, -10] },
      { bone: 'Bone16', world_axis_angle: [0, 1, 0, 10] },
    ],
  });
  await call('model3d_rig', { id: sid, action: 'bake_pose', keep_rig: true });

  const pbrDragon = synthesizePbrSet(
    'gdc_dragon',
    path.join(FL_ROOT, 'Monsters/1110219/1110219.png'),
    {
      normalStrength: 2.8,
      classifyPbr: (r, g, b) =>
        r > 150 && g > 125 && b < 130 ? { metallic: 0.78, roughness: 0.26 } : { metallic: 0.28, roughness: 0.50 },
      classifyEmissive: (r, g, b) => (r > 175 && g < 65 && b < 65 ? [220, 28, 18] : null),
    },
  );
  const pbrRider = synthesizePbrSet(
    'gdc_rider',
    path.join(CD_ROOT, 'gaia/tex_04044_01J_1_def.png'),
    {
      maskPngPath: path.join(CD_ROOT, 'gaia/tex_04044_01J_1_msk.png'),
      normalStrength: 2.4,
    },
  );

  return finalizeCharacterInStudio(studio, sid, {
    slug: 'gaia-dragon-champion',
    cardId: 66889139,
    name: 'GaiaDragonChampion',
    title: '龙骑士盖亚 Gaia the Dragon Champion',
    targetHeight: 3.15,
    flipV: false,
    defaultMaterialKey: 'GDC_DragonMat',
    materials: {
      GDC_DragonMat: { pbrSet: pbrDragon, doubleSided: true, emissiveStrength: 0.9 },
      GDC_RiderMat: { pbrSet: pbrRider, doubleSided: true },
    },
    groups: {
      root: 'GDC_Root',
      head: { name: 'GDC_HeadGroup', pivotBone: 'Bip001 Neck', match: /^(Bip001 Neck|Bip001 Neck1|Bip001 Head|Bone04)$/ },
      wingL: { name: 'GDC_WingLGroup', pivotBone: 'Bone06', match: /^Bone0[6-9]|^Bone1[0-5]/ },
      wingR: { name: 'GDC_WingRGroup', pivotBone: 'Bone16', match: /^Bone1[6-9]|^Bone2[0-5]/ },
      tail: { name: 'GDC_TailGroup', pivotBone: 'Bone36', match: /^Bone(3[6-9]|4[0-5])/ },
      weaponArm: { name: 'GDC_Rider_WeaponArmGroup' },
    },
    extraParts: [
      {
        name: 'GDC_GaiaRiderBody',
        bucket: 'body',
        matKey: 'GDC_RiderMat',
        positions: riderBody.pos,
        normals: riderBody.nrm,
        uvs: riderBody.uv,
        indices: riderBody.idx,
      },
      {
        name: 'GDC_GaiaRiderLanceR',
        bucket: 'weaponArm',
        matKey: 'GDC_RiderMat',
        positions: riderWeapon.pos,
        normals: riderWeapon.nrm,
        uvs: riderWeapon.uv,
        indices: riderWeapon.idx,
      },
    ],
  });
}

// ---------------------------------------------------------------------------
// 4. Buster Blader (78193831)
// ---------------------------------------------------------------------------
async function buildBusterBlader(studio, sid) {
  const { call } = studio;
  await call('model3d_scene', { id: sid, action: 'clear' });
  await call('model3d_io', {
    id: sid,
    action: 'import',
    path: path.join(FL_ROOT, 'Monsters/1120001/1120001.fbx'),
  });
  await call('model3d_rig', {
    id: sid,
    action: 'pose',
    poses: [
      { bone: 'Bip001 Spine', world_axis_angle: [1, 0, 0, 8] },
      { bone: 'Bip001 Spine1', world_axis_angle: [0, 0, 1, -10] },
      { bone: 'Bip001 Head', world_axis_angle: [0, 0, 1, 10] },
      { bone: 'Bip001 Head', world_axis_angle: [1, 0, 0, -6] },
      { bone: 'Bip001 R UpperArm', world_axis_angle: [1, 0, 0, -14] },
      { bone: 'Bip001 R Forearm', world_axis_angle: [1, 0, 0, -12] },
    ],
  });
  await call('model3d_rig', { id: sid, action: 'bake_pose', keep_rig: true });

  const pbr = synthesizePbrSet(
    'buster_blader',
    path.join(FL_ROOT, 'Monsters/1120001/1120001.png'),
    {
      normalStrength: 2.8,
      classifyPbr: (r, g, b, _u, _v, lum) => {
        // Steel blade & gold trim vs royal indigo-violet plate armor
        if (lum > 0.65) return { metallic: 0.90, roughness: 0.16 };
        if (r > 155 && g > 120 && b < 95) return { metallic: 0.85, roughness: 0.22 };
        return { metallic: 0.72, roughness: 0.30 };
      },
      classifyEmissive: (r, g, b) => (r > 180 && g < 70 && b < 80 ? [200, 35, 45] : null),
    },
  );

  return finalizeCharacterInStudio(studio, sid, {
    slug: 'buster-blader',
    cardId: 78193831,
    name: 'BusterBlader',
    title: '破坏之剑士 Buster Blader',
    targetHeight: 2.75,
    flipV: false,
    defaultMaterialKey: 'BB_Mat',
    materials: {
      BB_Mat: { pbrSet: pbr, doubleSided: true, emissiveStrength: 0.75 },
    },
    groups: {
      root: 'BB_Root',
      head: { name: 'BB_HeadGroup', pivotBone: 'Bip001 Neck', match: /^(Bip001 Neck|Bip001 Head|Bone00[3-5])$/ },
      weaponArm: { name: 'BB_WeaponArmGroup', pivotBone: 'Bip001 R UpperArm', match: /^(Bip001 R UpperArm|Bip001 R Forearm|Bip001 R Hand|Bip001 R Finger|Dummy001)/ },
    },
  });
}

// ---------------------------------------------------------------------------
// 5. Alpha The Magnet Warrior (99785935)
// ---------------------------------------------------------------------------
async function buildAlphaMagnet(studio, sid) {
  const { call } = studio;
  await call('model3d_scene', { id: sid, action: 'clear' });
  await call('model3d_io', {
    id: sid,
    action: 'import',
    path: path.join(FL_ROOT, 'Monsters/1110257/1110257.fbx'),
  });
  await call('model3d_rig', {
    id: sid,
    action: 'pose',
    poses: [
      { bone: 'Bip001 Spine', world_axis_angle: [0, 0, 1, 12] },
      { bone: 'Bip001 Head', world_axis_angle: [0, 0, 1, -8] },
      { bone: 'Bip001 R UpperArm', world_axis_angle: [1, 0, 0, -22] },
      { bone: 'Bip001 L Forearm', world_axis_angle: [0, 0, 1, -14] },
    ],
  });
  await call('model3d_rig', { id: sid, action: 'bake_pose', keep_rig: true });

  const pbr = synthesizePbrSet(
    'alpha_magnet',
    path.join(FL_ROOT, 'Monsters/1110257/1110257.png'),
    {
      normalStrength: 2.6,
      classifyPbr: (r, g, b) => {
        if (r > 170 && g < 75) return { metallic: 0.55, roughness: 0.22 }; // red magnet pole
        if (b > 160 && r < 80) return { metallic: 0.55, roughness: 0.22 }; // blue magnet pole
        return { metallic: 0.84, roughness: 0.24 }; // brushed steel-sage mecha plate
      },
      classifyEmissive: (r, g, b) => (r > 190 && g > 170 && b < 80 ? [220, 200, 40] : null),
    },
  );

  return finalizeCharacterInStudio(studio, sid, {
    slug: 'alpha-magnet',
    cardId: 99785935,
    name: 'AlphaMagnet',
    title: '磁石战士α Alpha The Magnet Warrior',
    targetHeight: 2.25,
    flipV: false,
    defaultMaterialKey: 'Alpha_Mat',
    materials: {
      Alpha_Mat: { pbrSet: pbr, doubleSided: true, emissiveStrength: 0.8 },
    },
    groups: {
      root: 'Alpha_Root',
      head: { name: 'Alpha_HeadGroup', pivotBone: 'Bip001 Head', match: /^(Bip001 Neck|Bip001 Head)$/ },
      weaponArm: { name: 'Alpha_WeaponArmGroup', pivotBone: 'Bip001 R UpperArm', match: /^(Bip001 R UpperArm|Bip001 R Forearm|Bip001 R Hand|Bip001 R Finger|Bip001 Prop1)/ },
      shield: { name: 'Alpha_ShieldGroup', pivotBone: 'Bip001 L UpperArm', match: /^(Bip001 L UpperArm|Bip001 L Forearm|Bip001 L Hand|Bip001 L Finger|Bip001 Prop2)/ },
    },
  });
}

// ---------------------------------------------------------------------------
// 6. Beta The Magnet Warrior (39256679)
// ---------------------------------------------------------------------------
async function buildBetaMagnet(studio, sid) {
  const { call } = studio;
  await call('model3d_scene', { id: sid, action: 'clear' });
  await call('model3d_io', {
    id: sid,
    action: 'import',
    path: path.join(FL_ROOT, 'Monsters/1110258/1110258.fbx'),
  });
  await call('model3d_rig', {
    id: sid,
    action: 'pose',
    poses: [
      { bone: 'Bip001 Spine', world_axis_angle: [0, 0, 1, -10] },
      { bone: 'Bip001 Head', world_axis_angle: [0, 0, 1, 10] },
      { bone: 'Bip001 R UpperArm', world_axis_angle: [1, 0, 0, -24] },
      { bone: 'Bip001 L UpperArm', world_axis_angle: [1, 0, 0, -14] },
    ],
  });
  await call('model3d_rig', { id: sid, action: 'bake_pose', keep_rig: true });

  const pbr = synthesizePbrSet(
    'beta_magnet',
    path.join(FL_ROOT, 'Monsters/1110258/1110258.png'),
    {
      normalStrength: 2.5,
      classifyPbr: (r, g, b) => {
        if ((r > 170 && g < 75) || (b > 160 && r < 80)) return { metallic: 0.50, roughness: 0.22 };
        return { metallic: 0.85, roughness: 0.25 }; // gleaming brass & silver magnet armor
      },
    },
  );

  return finalizeCharacterInStudio(studio, sid, {
    slug: 'beta-magnet',
    cardId: 39256679,
    name: 'BetaMagnet',
    title: '磁石战士β Beta The Magnet Warrior',
    targetHeight: 2.28,
    flipV: false,
    defaultMaterialKey: 'Beta_Mat',
    materials: {
      Beta_Mat: { pbrSet: pbr, doubleSided: true },
    },
    groups: {
      root: 'Beta_Root',
      head: { name: 'Beta_HeadGroup', pivotBone: 'Bip001 Head', match: /^(Bip001 Neck|Bip001 Head)$/ },
      weaponArm: { name: 'Beta_WeaponArmGroup', pivotBone: 'Bip001 R UpperArm', match: /^(Bip001 R UpperArm|Bip001 R Forearm|Bip001 R Hand)/ },
    },
  });
}

// ---------------------------------------------------------------------------
// 7. Battle Ox (5053103)
// ---------------------------------------------------------------------------
async function buildBattleOx(studio, sid) {
  const { call } = studio;
  await call('model3d_scene', { id: sid, action: 'clear' });
  await call('model3d_io', {
    id: sid,
    action: 'import',
    path: path.join(FL_ROOT, 'Monsters/1110263/1110263.fbx'),
  });
  await call('model3d_rig', {
    id: sid,
    action: 'pose',
    poses: [
      { bone: 'Bip001 Spine', world_axis_angle: [1, 0, 0, 10] },
      { bone: 'Bip001 Head', world_axis_angle: [1, 0, 0, -8] },
      { bone: 'Bip001 R UpperArm', world_axis_angle: [1, 0, 0, -10] },
    ],
  });
  await call('model3d_rig', { id: sid, action: 'bake_pose', keep_rig: true });

  const pbr = synthesizePbrSet(
    'battle_ox',
    path.join(FL_ROOT, 'Monsters/1110263/1110263.png'),
    {
      normalStrength: 2.9,
      classifyPbr: (r, g, b, _u, _v, lum) => {
        // Steel axe blade
        if (lum > 0.68 && Math.abs(r - b) < 35) return { metallic: 0.90, roughness: 0.18 };
        // Gold armor trim & horns
        if (r > 175 && g > 135 && b < 90) return { metallic: 0.84, roughness: 0.24 };
        // Crimson enameled plate armor
        if (r > 140 && g < 60 && b < 65) return { metallic: 0.62, roughness: 0.28 };
        // Dark brown muscular minotaur hide
        return { metallic: 0.05, roughness: 0.68 };
      },
    },
  );

  return finalizeCharacterInStudio(studio, sid, {
    slug: 'battle-ox',
    cardId: 5053103,
    name: 'BattleOx',
    title: '牛头人 Battle Ox',
    targetHeight: 2.52,
    flipV: false,
    defaultMaterialKey: 'BO_Mat',
    materials: {
      BO_Mat: { pbrSet: pbr, doubleSided: true },
    },
    groups: {
      root: 'BO_Root',
      head: { name: 'BO_HeadGroup', pivotBone: 'Bip001 Neck', match: /^(Bip001 Neck|Bip001 Head)$/ },
      weaponArm: { name: 'BO_WeaponArmGroup', pivotBone: 'Bip001 L UpperArm', match: /^(Bip001 L UpperArm|Bip001 L Forearm|Bip001 L Hand|Bip001 L Finger|Bip001 Prop1)/ },
    },
  });
}

// ---------------------------------------------------------------------------
// 8. Lord of D. (17985575)
//    Posed with BOTH clawed hands thrust forward toward +Z matching art_17985575.jpg!
// ---------------------------------------------------------------------------
async function buildLordOfD(studio, sid) {
  const { call } = studio;
  await call('model3d_scene', { id: sid, action: 'clear' });
  await call('model3d_io', {
    id: sid,
    action: 'import',
    path: path.join(FL_ROOT, 'Monsters/1120046/1120046.fbx'),
  });
  await call('model3d_rig', {
    id: sid,
    action: 'pose',
    poses: [
      // Slight menacing forward lean & head bowed under horned dragon-skull helm
      { bone: 'Bip001 Spine', world_axis_angle: [1, 0, 0, 12] },
      { bone: 'Bip001 Spine1', world_axis_angle: [1, 0, 0, 8] },
      { bone: 'Bip001 Head', world_axis_angle: [1, 0, 0, -10] },
      // Wider battle stance
      { bone: 'Bip001 L Thigh', world_axis_angle: [0, 1, 0, -10] },
      { bone: 'Bip001 L Thigh', world_axis_angle: [1, 0, 0, -10] },
      { bone: 'Bip001 L Calf', world_axis_angle: [1, 0, 0, 12] },
      { bone: 'Bip001 R Thigh', world_axis_angle: [0, 1, 0, 10] },
      { bone: 'Bip001 R Thigh', world_axis_angle: [1, 0, 0, 6] },
      { bone: 'Bip001 R Calf', world_axis_angle: [1, 0, 0, 10] },
      // Iconic art_17985575.jpg pose: BOTH clawed hands raised & thrust forward toward viewer (-Y_doc)!
      { bone: 'Bip001 L UpperArm', world_axis_angle: [1, 0, 0, -68] },
      { bone: 'Bip001 L UpperArm', world_axis_angle: [0, 0, 1, -12] },
      { bone: 'Bip001 L Forearm', world_axis_angle: [1, 0, 0, -18] },
      { bone: 'Bip001 L Hand', world_axis_angle: [1, 0, 0, 16] },
      { bone: 'Bip001 R UpperArm', world_axis_angle: [1, 0, 0, -68] },
      { bone: 'Bip001 R UpperArm', world_axis_angle: [0, 0, 1, 12] },
      { bone: 'Bip001 R Forearm', world_axis_angle: [1, 0, 0, -18] },
      { bone: 'Bip001 R Hand', world_axis_angle: [1, 0, 0, 16] },
      // Flare winged dragon-claw cape outward & back!
      { bone: 'Bone008', world_axis_angle: [0, 1, 0, -14] },
      { bone: 'Bone014', world_axis_angle: [0, 1, 0, 14] },
      { bone: 'Bone003', world_axis_angle: [1, 0, 0, -16] },
    ],
  });
  await call('model3d_rig', { id: sid, action: 'bake_pose', keep_rig: true });

  const pbr = synthesizePbrSet(
    'lord_of_d',
    path.join(FL_ROOT, 'Monsters/1120046/1120046.png'),
    {
      normalStrength: 2.7,
      classifyPbr: (r, g, b, _u, _v, lum) => {
        // Ivory dragon-skull & ribcage bone armor
        if (lum > 0.55 && r > g && g > b * 0.85) return { metallic: 0.14, roughness: 0.38 };
        // Midnight-indigo dragon-wing cape
        if (b > r + 15) return { metallic: 0.12, roughness: 0.66 };
        // Skin & leather
        return { metallic: 0.06, roughness: 0.58 };
      },
    },
  );

  return finalizeCharacterInStudio(studio, sid, {
    slug: 'lord-of-d',
    cardId: 17985575,
    name: 'LordOfD',
    title: '龙之统治者 Lord of D.',
    targetHeight: 2.38,
    flipV: false,
    defaultMaterialKey: 'LoD_Mat',
    materials: {
      LoD_Mat: { pbrSet: pbr, doubleSided: true },
    },
    groups: {
      root: 'LoD_Root',
      head: { name: 'LoD_HeadGroup', pivotBone: 'Bip001 Neck', match: /^(Bip001 Neck|Bip001 Head)$/ },
      weaponArm: { name: 'LoD_WeaponArmGroup', pivotBone: 'Bip001 R UpperArm', match: /^(Bip001 [LR] UpperArm|Bip001 [LR] Forearm|Bip001 [LR] Hand|Bip001 [LR] Finger)/ },
    },
  });
}

async function main() {
  const studio = createStudio130Session('batch1-official8');
  const sc = await studio.call('model3d_scene', { action: 'new', title: 'Batch 1 Official 8' });
  const sid = sc.id;

  const builders = [
    ['duelist-kaiba', buildSetoKaiba],
    ['28279543', buildCurseOfDragon],
    ['66889139', buildGaiaDragonChampion],
    ['78193831', buildBusterBlader],
    ['99785935', buildAlphaMagnet],
    ['39256679', buildBetaMagnet],
    ['5053103', buildBattleOx],
    ['17985575', buildLordOfD],
  ];

  const filter = process.argv[2] || null;
  for (const [key, fn] of builders) {
    if (filter && key !== filter) continue;
    const t0 = Date.now();
    const res = await fn(studio, sid);
    console.log(
      `[OK] ${res.slug} (${res.cardId}) -> ${res.stagedGlb} | ${(res.bytes / 1024 / 1024).toFixed(2)} MB | verts=${res.verts} tris=${res.tris} | ${Date.now() - t0}ms`,
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
