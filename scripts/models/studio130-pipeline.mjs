/**
 * studio130-pipeline.mjs
 * Native Klaus 3D Studio (Model3DService 1.3.0) Character Authoring, Rig Posing,
 * PBR Map Synthesis (BaseColor + Tangent Normal + ORM + Emissive), Seamless
 * Bone-Bucket Sub-Group Partitioning, and Portable GLB 2.0 Export Toolkit.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as THREE from 'three';

const require = createRequire(import.meta.url);
const { PNG } = require('/Users/meitianwang/workspace/klaus/apps/desktop/node_modules/pngjs');
const { Model3DService } = require('/Users/meitianwang/workspace/klaus/apps/desktop/dist/main/model3d/service.js');
const { worldMatrixOf } = require('/Users/meitianwang/workspace/klaus/apps/desktop/dist/main/model3d/scene-math.js');

export const REPO_ROOT = '/Users/meitianwang/workspace/gameking';
export const STAGED_DIR = path.join(REPO_ROOT, 'assets/models/staged');
export const TEX_DIR = path.join(REPO_ROOT, 'assets/models/textures_v2');

fs.mkdirSync(STAGED_DIR, { recursive: true });
fs.mkdirSync(TEX_DIR, { recursive: true });

export function createStudio130Session(sessionTag = 'studio130-build') {
  const cfgDir = `/tmp/klaus-model3d-130-${sessionTag}`;
  fs.mkdirSync(cfgDir, { recursive: true });
  const svc = new Model3DService({
    configRoot: cfgDir,
    emit: () => {},
    workspaceFor: () => REPO_ROOT,
    cwdFor: () => REPO_ROOT,
  });
  async function call(tool, args = {}) {
    if (tool === 'model3d_rig' && args.action === 'pose' && Array.isArray(args.poses)) {
      args = {
        ...args,
        poses: args.poses.map((p) => {
          const out = { ...p };
          if (!out.name && out.bone) {
            out.name = out.bone;
            delete out.bone;
          }
          for (const k of ['world_axis_angle', 'local_axis_angle']) {
            if (Array.isArray(out[k]) && out[k].length === 4) {
              out[k] = { axis: [out[k][0], out[k][1], out[k][2]], angle_deg: out[k][3] };
            }
          }
          return out;
        }),
      };
    }
    const res = await svc.execute(sessionTag, tool, args);
    if (res.isError) {
      throw new Error(`[${tool}] ${res.content?.[0]?.text || 'Unknown error'}`);
    }
    return res.structuredContent ?? JSON.parse(res.content[0].text);
  }
  return { svc, call, sessionTag };
}

// ---------------------------------------------------------------------------
// High-Fidelity 1024x1024 PBR Map Synthesis (BaseColor + Normal + ORM + Emissive)
// ---------------------------------------------------------------------------
function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
function clamp255(v) {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function sampleBilinear(png, u, v) {
  const w = png.width, h = png.height;
  const fx = clamp01(u) * (w - 1);
  const fy = clamp01(v) * (h - 1);
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
  const tx = fx - x0, ty = fy - y0;
  const out = [0, 0, 0, 0];
  const i00 = (y0 * w + x0) * 4;
  const i10 = (y0 * w + x1) * 4;
  const i01 = (y1 * w + x0) * 4;
  const i11 = (y1 * w + x1) * 4;
  for (let c = 0; c < 4; c++) {
    const a = png.data[i00 + c] * (1 - tx) + png.data[i10 + c] * tx;
    const b = png.data[i01 + c] * (1 - tx) + png.data[i11 + c] * tx;
    out[c] = a * (1 - ty) + b * ty;
  }
  return out;
}

/**
 * Generates crisp 1024x1024 BaseColor, Sobel Normal, glTF ORM (R=AO, G=Roughness, B=Metallic),
 * and optional Emissive PNG files from a source PNG/BMP + custom per-character classifier.
 */
export function synthesizePbrSet(tag, srcPngPath, opts = {}) {
  const targetSize = opts.size || 1024;
  const srcBuf = fs.readFileSync(srcPngPath);
  const src = PNG.sync.read(srcBuf);
  let msk = null;
  if (opts.maskPngPath && fs.existsSync(opts.maskPngPath)) {
    msk = PNG.sync.read(fs.readFileSync(opts.maskPngPath));
  }

  const basePng = new PNG({ width: targetSize, height: targetSize });
  const nrmPng = new PNG({ width: targetSize, height: targetSize });
  const ormPng = new PNG({ width: targetSize, height: targetSize });
  const emiPng = new PNG({ width: targetSize, height: targetSize });
  let hasEmissive = false;

  // Step 1: Upscale + subtle unsharp detail & optional color grade
  const lumGrid = new Float32Array(targetSize * targetSize);
  for (let y = 0; y < targetSize; y++) {
    const v = y / (targetSize - 1);
    for (let x = 0; x < targetSize; x++) {
      const u = x / (targetSize - 1);
      let [r, g, b, a] = sampleBilinear(src, u, v);
      if (opts.gradePixel) {
        const graded = opts.gradePixel(r, g, b, a, u, 1 - v);
        r = graded[0]; g = graded[1]; b = graded[2];
        if (graded.length > 3) a = graded[3];
      }
      const idx4 = (y * targetSize + x) * 4;
      basePng.data[idx4] = clamp255(r);
      basePng.data[idx4 + 1] = clamp255(g);
      basePng.data[idx4 + 2] = clamp255(b);
      basePng.data[idx4 + 3] = opts.forceOpaque ? 255 : clamp255(a);
      lumGrid[y * targetSize + x] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    }
  }

  // Optional crisp unsharp pass when upscaling from <= 512px textures
  if (src.width <= 512 && opts.sharpen !== false) {
    const copy = Buffer.from(basePng.data);
    const amount = opts.sharpenAmount ?? 0.35;
    for (let y = 1; y < targetSize - 1; y++) {
      for (let x = 1; x < targetSize - 1; x++) {
        const i = (y * targetSize + x) * 4;
        for (let c = 0; c < 3; c++) {
          const center = copy[i + c];
          const avg = (
            copy[i - 4 + c] + copy[i + 4 + c] +
            copy[i - targetSize * 4 + c] + copy[i + targetSize * 4 + c]
          ) * 0.25;
          basePng.data[i + c] = clamp255(center + (center - avg) * amount);
        }
        lumGrid[y * targetSize + x] = (
          0.299 * basePng.data[i] +
          0.587 * basePng.data[i + 1] +
          0.114 * basePng.data[i + 2]
        ) / 255;
      }
    }
  }

  // Step 2: Sobel tangent-space Normal map + ORM + Emissive
  const nStrength = opts.normalStrength ?? 2.4;
  for (let y = 0; y < targetSize; y++) {
    const ym = Math.max(0, y - 1), yp = Math.min(targetSize - 1, y + 1);
    const v = 1 - y / (targetSize - 1);
    for (let x = 0; x < targetSize; x++) {
      const xm = Math.max(0, x - 1), xp = Math.min(targetSize - 1, x + 1);
      const u = x / (targetSize - 1);
      const tl = lumGrid[ym * targetSize + xm], tc = lumGrid[ym * targetSize + x], tr = lumGrid[ym * targetSize + xp];
      const ml = lumGrid[y * targetSize + xm],  mc = lumGrid[y * targetSize + x],  mr = lumGrid[y * targetSize + xp];
      const bl = lumGrid[yp * targetSize + xm], bc = lumGrid[yp * targetSize + x], br = lumGrid[yp * targetSize + xp];

      const dx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
      const dy = (bl + 2 * bc + br) - (tl + 2 * tc + tr);
      let nx = -dx * nStrength;
      let ny = dy * nStrength; // OpenGL +Y tangent normal
      let nz = 1.0;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen; ny /= nLen; nz /= nLen;

      const i4 = (y * targetSize + x) * 4;
      nrmPng.data[i4] = clamp255((nx * 0.5 + 0.5) * 255);
      nrmPng.data[i4 + 1] = clamp255((ny * 0.5 + 0.5) * 255);
      nrmPng.data[i4 + 2] = clamp255((nz * 0.5 + 0.5) * 255);
      nrmPng.data[i4 + 3] = 255;

      const r = basePng.data[i4], g = basePng.data[i4 + 1], b = basePng.data[i4 + 2];
      let ao = clamp01(0.48 + mc * 0.62);
      let rough = opts.baseRoughness ?? 0.52;
      let metal = opts.baseMetallic ?? 0.12;

      if (msk) {
        const [mrR, mrG, mrB] = sampleBilinear(msk, x / (targetSize - 1), y / (targetSize - 1));
        metal = clamp01((mrR / 255) * 0.85);
        rough = clamp01(0.82 - (mrG / 255) * 0.55);
        ao = clamp01(0.42 + (mrB / 255) * 0.58);
      }

      if (opts.classifyPbr) {
        const p = opts.classifyPbr(r, g, b, u, v, mc);
        if (p) {
          if (p.ao !== undefined) ao = p.ao;
          if (p.roughness !== undefined) rough = p.roughness;
          if (p.metallic !== undefined) metal = p.metallic;
        }
      }

      ormPng.data[i4] = clamp255(ao * 255);
      ormPng.data[i4 + 1] = clamp255(rough * 255);
      ormPng.data[i4 + 2] = clamp255(metal * 255);
      ormPng.data[i4 + 3] = 255;

      if (opts.classifyEmissive) {
        const em = opts.classifyEmissive(r, g, b, u, v, mc);
        if (em && (em[0] > 0 || em[1] > 0 || em[2] > 0)) {
          emiPng.data[i4] = clamp255(em[0]);
          emiPng.data[i4 + 1] = clamp255(em[1]);
          emiPng.data[i4 + 2] = clamp255(em[2]);
          emiPng.data[i4 + 3] = 255;
          hasEmissive = true;
        } else {
          emiPng.data[i4 + 3] = 255;
        }
      }
    }
  }

  const basePath = path.join(TEX_DIR, `${tag}_base.png`);
  const nrmPath = path.join(TEX_DIR, `${tag}_nrm.png`);
  const ormPath = path.join(TEX_DIR, `${tag}_orm.png`);
  fs.writeFileSync(basePath, PNG.sync.write(basePng));
  fs.writeFileSync(nrmPath, PNG.sync.write(nrmPng));
  fs.writeFileSync(ormPath, PNG.sync.write(ormPng));

  let emiPath = null;
  if (hasEmissive) {
    emiPath = path.join(TEX_DIR, `${tag}_emi.png`);
    fs.writeFileSync(emiPath, PNG.sync.write(emiPng));
  }
  return { basePath, nrmPath, ormPath, emiPath };
}

// ---------------------------------------------------------------------------
// PMX 2.0 Reader -> Direct Model3DService 1.3.0 Skinned Document Injection
// ---------------------------------------------------------------------------
export function parsePmxFile(pmxPath) {
  const buf = fs.readFileSync(pmxPath);
  let pos = 0;
  const magic = buf.subarray(0, 4).toString('ascii');
  if (magic !== 'PMX ') throw new Error(`Not a PMX file: ${pmxPath}`);
  pos = 8;
  const globalsN = buf[pos++];
  const g = [];
  for (let i = 0; i < globalsN; i++) g.push(buf[pos++]);
  const enc = g[0] === 0 ? 'utf16le' : 'utf8';
  const addUv = g[1];
  const [vsz, tsz, msz, bsz] = [g[2], g[3], g[4], g[5]];

  const rText = () => {
    const ln = buf.readInt32LE(pos); pos += 4;
    const s = buf.subarray(pos, pos + ln).toString(enc); pos += ln;
    return s;
  };
  const rIdx = (sz, unsigned = false) => {
    let v;
    if (sz === 1) v = unsigned ? buf.readUInt8(pos) : buf.readInt8(pos);
    else if (sz === 2) v = unsigned ? buf.readUInt16LE(pos) : buf.readInt16LE(pos);
    else v = unsigned ? buf.readUInt32LE(pos) : buf.readInt32LE(pos);
    pos += sz;
    return v;
  };

  const nameJp = rText(); rText(); rText(); rText();
  const vCount = buf.readInt32LE(pos); pos += 4;
  // Convert MMD left-handed (+X left, +Y up, -Z forward) -> model3d right-handed (+X left, -Y forward, +Z up)
  const S = 0.082; // ~1.98m raw height
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const skinIndices = new Uint16Array(vCount * 4);
  const skinWeights = new Float32Array(vCount * 4);

  for (let i = 0; i < vCount; i++) {
    const px = buf.readFloatLE(pos), py = buf.readFloatLE(pos + 4), pz = buf.readFloatLE(pos + 8);
    const nx = buf.readFloatLE(pos + 12), ny = buf.readFloatLE(pos + 16), nz = buf.readFloatLE(pos + 20);
    const u = buf.readFloatLE(pos + 24), v = buf.readFloatLE(pos + 28);
    pos += 32 + 16 * addUv;
    positions[i * 3] = px * S;
    positions[i * 3 + 1] = pz * S;
    positions[i * 3 + 2] = py * S;
    normals[i * 3] = nx;
    normals[i * 3 + 1] = nz;
    normals[i * 3 + 2] = ny;
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v; // PMX already uses top-left (0,0) UV origin matching glTF TEXCOORD_0!

    const wt = buf[pos++];
    let bi = [0, 0, 0, 0], bw = [1, 0, 0, 0];
    if (wt === 0) {
      bi = [Math.max(0, rIdx(bsz)), 0, 0, 0];
    } else if (wt === 1) {
      const b0 = Math.max(0, rIdx(bsz)), b1 = Math.max(0, rIdx(bsz));
      const w0 = buf.readFloatLE(pos); pos += 4;
      bi = [b0, b1, 0, 0]; bw = [w0, 1 - w0, 0, 0];
    } else if (wt === 2 || wt === 4) {
      bi = [Math.max(0, rIdx(bsz)), Math.max(0, rIdx(bsz)), Math.max(0, rIdx(bsz)), Math.max(0, rIdx(bsz))];
      bw = [buf.readFloatLE(pos), buf.readFloatLE(pos + 4), buf.readFloatLE(pos + 8), buf.readFloatLE(pos + 12)];
      pos += 16;
    } else if (wt === 3) {
      const b0 = Math.max(0, rIdx(bsz)), b1 = Math.max(0, rIdx(bsz));
      const w0 = buf.readFloatLE(pos); pos += 4 + 36;
      bi = [b0, b1, 0, 0]; bw = [w0, 1 - w0, 0, 0];
    }
    pos += 4; // edge scale
    const wsum = bw[0] + bw[1] + bw[2] + bw[3];
    for (let k = 0; k < 4; k++) {
      skinIndices[i * 4 + k] = bi[k];
      skinWeights[i * 4 + k] = wsum > 1e-6 ? bw[k] / wsum : (k === 0 ? 1 : 0);
    }
  }

  const iCount = buf.readInt32LE(pos); pos += 4;
  const rawIndices = new Uint32Array(iCount);
  for (let i = 0; i < iCount; i++) rawIndices[i] = rIdx(vsz, vsz < 4);

  const tCount = buf.readInt32LE(pos); pos += 4;
  const texPaths = [];
  for (let i = 0; i < tCount; i++) texPaths.push(rText());

  const mCount = buf.readInt32LE(pos); pos += 4;
  const materials = [];
  let idxCursor = 0;
  for (let i = 0; i < mCount; i++) {
    const mn = rText(); rText();
    const diff = [buf.readFloatLE(pos), buf.readFloatLE(pos + 4), buf.readFloatLE(pos + 8), buf.readFloatLE(pos + 12)];
    pos += 16 + 16 + 12;
    const flag = buf[pos++];
    pos += 20;
    const tIdx = rIdx(tsz);
    rIdx(tsz); pos += 1;
    const toonShared = buf[pos++];
    if (toonShared === 0) rIdx(tsz); else pos += 1;
    rText();
    const fCnt = buf.readInt32LE(pos); pos += 4;
    materials.push({
      name: mn,
      diffuse: diff,
      texFile: tIdx >= 0 && tIdx < texPaths.length ? texPaths[tIdx] : null,
      doubleSided: Boolean(flag & 1),
      start: idxCursor,
      count: fCnt,
    });
    idxCursor += fCnt;
  }

  const bCount = buf.readInt32LE(pos); pos += 4;
  const bones = [];
  const usedNames = new Set();
  for (let i = 0; i < bCount; i++) {
    let bn = rText().trim() || `Bone_${i}`; rText();
    if (usedNames.has(bn)) bn = `${bn}_${i}`;
    usedNames.add(bn);
    const bx = buf.readFloatLE(pos) * S;
    const by = buf.readFloatLE(pos + 8) * S; // z_mmd -> y_doc
    const bz = buf.readFloatLE(pos + 4) * S; // y_mmd -> z_doc
    pos += 12;
    const pIdx = rIdx(bsz);
    pos += 4;
    const bf = buf.readUInt16LE(pos); pos += 2;
    pos += (bf & 1) ? bsz : 12;
    if (bf & 0x0300) { rIdx(bsz); pos += 4; }
    if (bf & 0x0400) pos += 12;
    if (bf & 0x0800) pos += 24;
    if (bf & 0x2000) pos += 4;
    if (bf & 0x0020) {
      rIdx(bsz); pos += 8;
      const ikN = buf.readInt32LE(pos); pos += 4;
      for (let k = 0; k < ikN; k++) {
        rIdx(bsz);
        const lim = buf[pos++];
        if (lim) pos += 24;
      }
    }
    bones.push({ name: bn, worldPos: [bx, by, bz], parentIdx: pIdx });
  }

  // Ensure outward right-handed winding matching vertex normals!
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), fn = new THREE.Vector3(), vn = new THREE.Vector3();
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), pc = new THREE.Vector3();
  for (let i = 0; i + 2 < rawIndices.length; i += 3) {
    const a = rawIndices[i], b = rawIndices[i + 1], c = rawIndices[i + 2];
    pa.set(positions[a*3], positions[a*3+1], positions[a*3+2]);
    pb.set(positions[b*3], positions[b*3+1], positions[b*3+2]);
    pc.set(positions[c*3], positions[c*3+1], positions[c*3+2]);
    e1.subVectors(pb, pa);
    e2.subVectors(pc, pa);
    fn.crossVectors(e1, e2);
    vn.set(
      normals[a*3] + normals[b*3] + normals[c*3],
      normals[a*3+1] + normals[b*3+1] + normals[c*3+1],
      normals[a*3+2] + normals[b*3+2] + normals[c*3+2],
    );
    if (fn.dot(vn) < 0) {
      rawIndices[i + 1] = c;
      rawIndices[i + 2] = b;
    }
  }

  return { nameJp, positions, normals, uvs, skinIndices, skinWeights, indices: rawIndices, materials, bones };
}

export function injectPmxRigIntoDoc(studio, sid, pmx, matMapFn) {
  const { svc, sessionTag } = studio;
  const doc = svc.store.load(sid, sessionTag);
  doc.skins ??= {};

  const ibms = [];
  for (let i = 0; i < pmx.bones.length; i++) {
    const b = pmx.bones[i];
    const p = b.parentIdx >= 0 ? pmx.bones[b.parentIdx] : null;
    const lx = b.worldPos[0] - (p ? p.worldPos[0] : 0);
    const ly = b.worldPos[1] - (p ? p.worldPos[1] : 0);
    const lz = b.worldPos[2] - (p ? p.worldPos[2] : 0);
    doc.objects.push({
      name: b.name,
      type: 'EMPTY',
      ...(p ? { parent: p.name } : {}),
      transform: {
        location: { x: lx, y: ly, z: lz },
        rotationEuler: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
      },
      modifiers: [],
      visible: true,
    });
    ibms.push(
      1, 0, 0, 0,
      0, 1, 0, 0,
      0, 0, 1, 0,
      -b.worldPos[0], -b.worldPos[1], -b.worldPos[2], 1,
    );
  }

  const skinName = 'PMX_Armature';
  doc.skins[skinName] = {
    name: skinName,
    skeleton: pmx.bones[0].name,
    joints: pmx.bones.map(b => b.name),
    inverseBindMatrices: ibms,
  };

  const matKeys = [];
  const matIdxByKey = new Map();
  const groups = [];
  for (let mi = 0; mi < pmx.materials.length; mi++) {
    const m = pmx.materials[mi];
    const mk = matMapFn(m, mi);
    if (!mk) continue; // excluded overlay material
    let slot = matIdxByKey.get(mk);
    if (slot === undefined) {
      slot = matKeys.length;
      matIdxByKey.set(mk, slot);
      matKeys.push(mk);
      if (!doc.materials[mk]) {
        doc.materials[mk] = {
          name: mk,
          baseColor: [1, 1, 1],
          metallic: 0.2,
          roughness: 0.5,
          alpha: 1,
          emissiveColor: [0, 0, 0],
          emissiveStrength: 0,
          doubleSided: true,
        };
      }
    }
    groups.push({ start: m.start, count: m.count, materialIndex: slot });
  }

  const meshName = 'PMX_BodyMesh';
  doc.meshes[meshName] = {
    name: meshName,
    positions: Array.from(pmx.positions),
    normals: Array.from(pmx.normals),
    uvs: Array.from(pmx.uvs),
    skinIndices: Array.from(pmx.skinIndices),
    skinWeights: Array.from(pmx.skinWeights),
    indices: Array.from(pmx.indices),
    materials: matKeys,
    groups,
  };
  doc.objects.push({
    name: meshName,
    type: 'MESH',
    mesh: meshName,
    skin: skinName,
    transform: {
      location: { x: 0, y: 0, z: 0 },
      rotationEuler: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
    },
    modifiers: [],
    visible: true,
  });
  doc.version += 1;
  svc.store.persist(doc);
}

// ---------------------------------------------------------------------------
// Bake + Seamless Sub-Group Partition + Ground/TargetHeight Normalization
// ---------------------------------------------------------------------------
/**
 * Evaluates all mesh pieces (after `model3d_rig pose` + `bake_pose keep_rig=true`
 * plus any extra static meshes), partitions triangles cleanly by dominant bone
 * regex into named EMPTY animation pivot groups (`HeadGroup`, `WeaponArmGroup`, etc.),
 * normalizes height (`targetHeight`), centers X/Y and grounds `minZ = 0` (`minY = 0` in GLB),
 * writes clean meshes & PBR materials into `Model3DService` 1.3.0, and exports GLB!
 */
export async function finalizeCharacterInStudio(studio, sid, spec) {
  const { svc, call, sessionTag } = studio;
  const doc = svc.store.load(sid, sessionTag);

  // 1. Collect world-space joint pivot coordinates BEFORE clearing rig objects
  const jointWorldHeads = new Map();
  for (const obj of doc.objects) {
    if (obj.type === 'EMPTY') {
      const wm = worldMatrixOf(doc, obj.name);
      jointWorldHeads.set(obj.name, new THREE.Vector3(wm[12], wm[13], wm[14]));
    }
  }

  // Prepare bone-bucket matchers (ordered specific -> general)
  const bucketOrder = ['jaw', 'wingL', 'wingR', 'tail', 'weaponArm', 'shield', 'head'];
  const bucketMatchers = [];
  for (const key of bucketOrder) {
    if (spec.groups?.[key]?.match) {
      bucketMatchers.push([key, spec.groups[key].match]);
    }
  }

  // 2. Collect all triangles across all MESH objects in world doc space (+Z up, -Y forward)
  // Grouped by (bucket, materialKey)
  const partsMap = new Map(); // `${bucket}||${matKey}` -> { bucket, matKey, pos:[], nrm:[], uv:[], idx:[], vMap:Map }
  const vTmp = new THREE.Vector3(), nTmp = new THREE.Vector3();
  const nMat = new THREE.Matrix3();

  for (const obj of doc.objects) {
    if (obj.type !== 'MESH' || !obj.mesh || obj.visible === false) continue;
    if (spec.excludeObjectRegex && spec.excludeObjectRegex.test(obj.name)) continue;
    const mesh = doc.meshes[obj.mesh];
    if (!mesh?.positions?.length || !mesh?.indices?.length) continue;

    const wm = new THREE.Matrix4().fromArray(worldMatrixOf(doc, obj.name));
    nMat.getNormalMatrix(wm);
    const vCount = mesh.positions.length / 3;
    const wPos = new Float32Array(vCount * 3);
    const wNrm = new Float32Array(vCount * 3);
    const vBucket = new Array(vCount).fill('body');
    const vBestBone = new Array(vCount).fill('');
    const vExcluded = new Uint8Array(vCount);

    const skin = obj.skin ? doc.skins?.[obj.skin] : null;
    const joints = skin?.joints || [];
    const sIdx = mesh.skinIndices;
    const sWgt = mesh.skinWeights;

    for (let i = 0; i < vCount; i++) {
      vTmp.set(mesh.positions[i*3], mesh.positions[i*3+1], mesh.positions[i*3+2]).applyMatrix4(wm);
      wPos[i*3] = vTmp.x; wPos[i*3+1] = vTmp.y; wPos[i*3+2] = vTmp.z;

      if (mesh.normals?.length === mesh.positions.length) {
        nTmp.set(mesh.normals[i*3], mesh.normals[i*3+1], mesh.normals[i*3+2]).applyMatrix3(nMat).normalize();
      } else {
        nTmp.set(0, -1, 0);
      }
      wNrm[i*3] = nTmp.x; wNrm[i*3+1] = nTmp.y; wNrm[i*3+2] = nTmp.z;

      // Optional forced bucket on entire extra prop object
      if (obj.userDataBucket) {
        vBucket[i] = obj.userDataBucket;
      } else if (joints.length && sIdx && sWgt) {
        let bestW = -1, bestJ = '';
        for (let k = 0; k < 4; k++) {
          const w = sWgt[i*4 + k];
          if (w > bestW) {
            bestW = w;
            bestJ = joints[sIdx[i*4 + k]] || '';
          }
        }
        vBestBone[i] = bestJ;
        if (spec.excludeBoneRegex && spec.excludeBoneRegex.test(bestJ)) {
          vExcluded[i] = 1;
          continue;
        }
        for (const [bKey, rx] of bucketMatchers) {
          if (rx.test(bestJ)) {
            vBucket[i] = bKey;
            break;
          }
        }
      }

      if (spec.excludeVertexFn && spec.excludeVertexFn(wPos[i*3], wPos[i*3+1], wPos[i*3+2], mesh.uvs?.[i*2] ?? 0, mesh.uvs?.[i*2+1] ?? 0, obj.name)) {
        vExcluded[i] = 1;
      }
    }

    const groups = mesh.groups?.length
      ? mesh.groups
      : [{ start: 0, count: mesh.indices.length, materialIndex: 0 }];

    const vMapByPart = new Map();
    for (const grp of groups) {
      const rawMatKey = mesh.materials?.[grp.materialIndex ?? 0] || '';
      if (spec.excludeMaterialRegex && spec.excludeMaterialRegex.test(rawMatKey)) continue;
      const matKey =
        (spec.mapMaterialFn && spec.mapMaterialFn(rawMatKey, obj.name)) ||
        (spec.materials && spec.materials[rawMatKey] ? rawMatKey : spec.defaultMaterialKey) ||
        rawMatKey ||
        'MainMat';
      if (spec.excludeMaterialRegex && spec.excludeMaterialRegex.test(matKey)) continue;
      const end = Math.min(mesh.indices.length, grp.start + grp.count);
      for (let t = grp.start; t + 2 < end; t += 3) {
        const a = mesh.indices[t], b = mesh.indices[t + 1], c = mesh.indices[t + 2];
        if (vExcluded[a] || vExcluded[b] || vExcluded[c]) continue;
        const ba = vBucket[a], bb = vBucket[b], bc = vBucket[c];
        const bucket = (ba !== 'body' && ba === bb && bb === bc) ? ba : 'body';
        let useMatKey = matKey;
        if (spec.triangleMaterialFn) {
          const cx3 = (wPos[a*3] + wPos[b*3] + wPos[c*3]) / 3;
          const cy3 = (wPos[a*3+1] + wPos[b*3+1] + wPos[c*3+1]) / 3;
          const cz3 = (wPos[a*3+2] + wPos[b*3+2] + wPos[c*3+2]) / 3;
          const nx3 = (wNrm[a*3] + wNrm[b*3] + wNrm[c*3]) / 3;
          const ny3 = (wNrm[a*3+1] + wNrm[b*3+1] + wNrm[c*3+1]) / 3;
          const nz3 = (wNrm[a*3+2] + wNrm[b*3+2] + wNrm[c*3+2]) / 3;
          const cu = mesh.uvs ? (mesh.uvs[a*2] + mesh.uvs[b*2] + mesh.uvs[c*2]) / 3 : 0;
          const cv = mesh.uvs ? (mesh.uvs[a*2+1] + mesh.uvs[b*2+1] + mesh.uvs[c*2+1]) / 3 : 0;
          useMatKey = spec.triangleMaterialFn({
            bone: vBestBone[a] || vBestBone[b] || vBestBone[c],
            bones: [vBestBone[a], vBestBone[b], vBestBone[c]],
            pos: [cx3, cy3, cz3],
            nrm: [nx3, ny3, nz3],
            uv: [cu, cv],
            rawMatKey,
          });
          if (!useMatKey) continue;
        }
        const pKey = `${bucket}||${useMatKey}`;
        let part = partsMap.get(pKey);
        if (!part) {
          part = { bucket, matKey: useMatKey, pos: [], nrm: [], uv: [], idx: [] };
          partsMap.set(pKey, part);
        }
        let vMap = vMapByPart.get(pKey);
        if (!vMap) {
          vMap = new Map();
          vMapByPart.set(pKey, vMap);
        }
        for (const vi of [a, b, c]) {
          let nvi = vMap.get(vi);
          if (nvi === undefined) {
            nvi = part.pos.length / 3;
            vMap.set(vi, nvi);
            part.pos.push(wPos[vi*3], wPos[vi*3+1], wPos[vi*3+2]);
            part.nrm.push(wNrm[vi*3], wNrm[vi*3+1], wNrm[vi*3+2]);
            const u = mesh.uvs ? mesh.uvs[vi*2] : 0;
            const v = mesh.uvs ? (spec.flipV ? 1 - mesh.uvs[vi*2+1] : mesh.uvs[vi*2+1]) : 0;
            part.uv.push(u, v);
          }
          part.idx.push(nvi);
        }
      }
    }
  }

  // Also inject any procedural/sculpted custom equipment parts (shield, crown, smoke tail, trident, etc.)
  for (const extra of spec.extraParts || []) {
    const bucket = extra.bucket || 'body';
    const matKey = extra.matKey;
    const pKey = `${bucket}||${matKey}||${extra.name || Math.random()}`;
    partsMap.set(pKey, {
      bucket,
      matKey,
      customName: extra.name,
      pos: Array.from(extra.positions),
      nrm: Array.from(extra.normals),
      uv: Array.from(extra.uvs),
      idx: Array.from(extra.indices),
    });
  }

  // 3. Global bounding box in doc space (+Z up) -> normalize height to spec.targetHeight, center X/Y, ground minZ = 0!
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const part of partsMap.values()) {
    for (let i = 0; i < part.pos.length; i += 3) {
      const x = part.pos[i], y = part.pos[i+1], z = part.pos[i+2];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
  }
  const rawH = Math.max(maxZ - minZ, 1e-4);
  const scale = (spec.targetHeight || 2.35) / rawH;
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const yawRad = ((spec.yawDegrees || 0) * Math.PI) / 180;
  const cosY = Math.cos(yawRad), sinY = Math.sin(yawRad);

  const transformPoint = (x, y, z) => {
    const dx = (x - cx) * scale;
    const dy = (y - cy) * scale;
    const dz = (z - minZ) * scale;
    return [
      dx * cosY - dy * sinY,
      dx * sinY + dy * cosY,
      dz,
    ];
  };
  const transformDir = (nx, ny, nz) => {
    const rx = nx * cosY - ny * sinY;
    const ry = nx * sinY + ny * cosY;
    const len = Math.hypot(rx, ry, nz) || 1;
    return [rx / len, ry / len, nz / len];
  };

  for (const part of partsMap.values()) {
    for (let i = 0; i < part.pos.length; i += 3) {
      const [px, py, pz] = transformPoint(part.pos[i], part.pos[i+1], part.pos[i+2]);
      part.pos[i] = px; part.pos[i+1] = py; part.pos[i+2] = pz;
      const [nx, ny, nz] = transformDir(part.nrm[i], part.nrm[i+1], part.nrm[i+2]);
      part.nrm[i] = nx; part.nrm[i+1] = ny; part.nrm[i+2] = nz;
    }
  }

  // Re-ground exact minZ = 0 after any yaw/extra parts
  let finalMinZ = Infinity;
  for (const part of partsMap.values()) {
    for (let i = 2; i < part.pos.length; i += 3) {
      if (part.pos[i] < finalMinZ) finalMinZ = part.pos[i];
    }
  }
  if (Number.isFinite(finalMinZ) && Math.abs(finalMinZ) > 1e-6) {
    for (const part of partsMap.values()) {
      for (let i = 2; i < part.pos.length; i += 3) part.pos[i] -= finalMinZ;
    }
  }

  // 4. Rebuild a crystal-clean Model3DService 1.3.0 scene with Root + AnimGroups + PBR Materials + Meshes!
  await call('model3d_scene', { id: sid, action: 'new', title: spec.title || spec.name });

  // Import textures & create PBR materials via native 1.3.0 tools
  for (const [matKey, mCfg] of Object.entries(spec.materials)) {
    let baseTexName, nrmTexName, ormTexName, emiTexName;
    if (mCfg.pbrSet) {
      baseTexName = `${matKey}_BaseTex`;
      nrmTexName = `${matKey}_NrmTex`;
      ormTexName = `${matKey}_OrmTex`;
      await call('model3d_texture', { id: sid, action: 'import', name: baseTexName, path: mCfg.pbrSet.basePath, replace: true });
      await call('model3d_texture', { id: sid, action: 'import', name: nrmTexName, path: mCfg.pbrSet.nrmPath, replace: true });
      await call('model3d_texture', { id: sid, action: 'import', name: ormTexName, path: mCfg.pbrSet.ormPath, replace: true });
      if (mCfg.pbrSet.emiPath) {
        emiTexName = `${matKey}_EmiTex`;
        await call('model3d_texture', { id: sid, action: 'import', name: emiTexName, path: mCfg.pbrSet.emiPath, replace: true });
      }
    }
    await call('model3d_material', {
      id: sid,
      name: matKey,
      base_color: mCfg.baseColor ?? [1, 1, 1],
      metallic: mCfg.pbrSet ? (mCfg.metallicFactor ?? 1.0) : (mCfg.metallic ?? 0.2),
      roughness: mCfg.pbrSet ? (mCfg.roughnessFactor ?? 1.0) : (mCfg.roughness ?? 0.5),
      double_sided: mCfg.doubleSided ?? true,
      alpha: mCfg.alpha ?? 1.0,
      alpha_mode: mCfg.alphaMode ?? 'OPAQUE',
      ...(mCfg.alphaCutoff !== undefined ? { alpha_cutoff: mCfg.alphaCutoff } : {}),
      ...(baseTexName ? { base_color_texture: baseTexName } : {}),
      ...(nrmTexName ? { normal_texture: nrmTexName } : {}),
      ...(ormTexName ? { metallic_roughness_texture: ormTexName, occlusion_texture: ormTexName } : {}),
      ...(emiTexName
        ? { emissive_texture: emiTexName, emission_color: mCfg.emissiveColor ?? [1, 1, 1], emission_strength: mCfg.emissiveStrength ?? 0.85 }
        : mCfg.emissiveColor
          ? { emission_color: mCfg.emissiveColor, emission_strength: mCfg.emissiveStrength ?? 0.8 }
          : {}),
    });
  }

  // Create hierarchy: Root -> Body + AnimGroups
  const rootName = spec.groups?.root || `${spec.name}_Root`;
  const bodyGroupName = `${rootName}_Body`;
  await call('model3d_add', { id: sid, kind: 'empty', name: rootName, location: [0, 0, 0] });
  await call('model3d_add', { id: sid, kind: 'empty', name: bodyGroupName, location: [0, 0, 0] });
  await call('model3d_transform', { id: sid, name: bodyGroupName, parent: rootName });

  const groupPivots = { body: { name: bodyGroupName, worldPivot: [0, 0, 0] } };
  for (const key of ['head', 'jaw', 'wingL', 'wingR', 'tail', 'weaponArm', 'shield']) {
    const gSpec = spec.groups?.[key];
    if (!gSpec) continue;
    let wp = [0, 0, spec.targetHeight * 0.65];
    if (gSpec.customWorldPivot) {
      wp = gSpec.customWorldPivot;
    } else if (gSpec.pivotBone && jointWorldHeads.has(gSpec.pivotBone)) {
      const jw = jointWorldHeads.get(gSpec.pivotBone);
      wp = transformPoint(jw.x, jw.y, jw.z);
      wp[2] -= Number.isFinite(finalMinZ) ? finalMinZ : 0;
    } else {
      // Fallback: centroid of vertices in this bucket
      let sx = 0, sy = 0, sz = 0, cnt = 0;
      for (const p of partsMap.values()) {
        if (p.bucket !== key) continue;
        for (let i = 0; i < p.pos.length; i += 3) {
          sx += p.pos[i]; sy += p.pos[i+1]; sz += p.pos[i+2]; cnt++;
        }
      }
      if (cnt > 0) wp = [sx / cnt, sy / cnt, sz / cnt];
    }

    const parentGroup = (gSpec.parentToHead && groupPivots.head) ? groupPivots.head : { name: rootName, worldPivot: [0, 0, 0] };
    const localLoc = [
      wp[0] - parentGroup.worldPivot[0],
      wp[1] - parentGroup.worldPivot[1],
      wp[2] - parentGroup.worldPivot[2],
    ];
    await call('model3d_add', { id: sid, kind: 'empty', name: gSpec.name, location: localLoc });
    await call('model3d_transform', { id: sid, name: gSpec.name, parent: parentGroup.name, location: localLoc });
    groupPivots[key] = { name: gSpec.name, worldPivot: wp };
  }

  // Populate clean meshes directly into the Model3DService 1.3.0 document
  const cleanDoc = svc.store.load(sid, sessionTag);
  let partIdx = 0;
  let totalTris = 0;
  let totalVerts = 0;
  for (const part of partsMap.values()) {
    if (!part.idx.length) continue;
    const targetGrp = groupPivots[part.bucket] || groupPivots.body;
    const [px, py, pz] = targetGrp.worldPivot;
    const localPos = new Array(part.pos.length);
    for (let i = 0; i < part.pos.length; i += 3) {
      localPos[i] = Number((part.pos[i] - px).toFixed(6));
      localPos[i+1] = Number((part.pos[i+1] - py).toFixed(6));
      localPos[i+2] = Number((part.pos[i+2] - pz).toFixed(6));
    }
    const meshName = part.customName || `${spec.name}_${part.bucket}_${partIdx++}`;
    cleanDoc.meshes[meshName] = {
      name: meshName,
      positions: localPos,
      normals: part.nrm.map(n => Number(n.toFixed(5))),
      uvs: part.uv.map(u => Number(u.toFixed(5))),
      indices: part.idx,
      materials: [part.matKey],
    };
    cleanDoc.objects.push({
      name: meshName,
      type: 'MESH',
      mesh: meshName,
      parent: targetGrp.name,
      transform: {
        location: { x: 0, y: 0, z: 0 },
        rotationEuler: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
      },
      modifiers: [],
      visible: true,
    });
    totalVerts += localPos.length / 3;
    totalTris += part.idx.length / 3;
  }
  cleanDoc.version += 1;
  svc.store.persist(cleanDoc);

  // Optional 1.3.0 native sculpt polish pass on named mesh objects
  for (const scStroke of spec.sculptStrokes || []) {
    await call('model3d_sculpt', { id: sid, ...scStroke });
  }

  // Export portable self-contained GLB via native Model3DService 1.3.0 exporter!
  const stagedGlb = path.join(STAGED_DIR, `${spec.slug}.glb`);
  const expRes = await call('model3d_io', { id: sid, action: 'export', path: stagedGlb, format: 'GLB' });
  return {
    slug: spec.slug,
    cardId: spec.cardId,
    stagedGlb,
    bytes: expRes.bytes,
    verts: totalVerts,
    tris: totalTris,
  };
}
