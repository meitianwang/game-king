// ============================================================
// Reusable smooth manifold mesh builder & GLB 2.0 writer
// Standard glTF coordinates: +X right (model's left), +Y up, +Z forward
// ============================================================
import fs from 'node:fs';
import path from 'node:path';

export class V3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  clone() { return new V3(this.x, this.y, this.z); }
  add(b) { return new V3(this.x + b.x, this.y + b.y, this.z + b.z); }
  sub(b) { return new V3(this.x - b.x, this.y - b.y, this.z - b.z); }
  mul(s) { return new V3(this.x * s, this.y * s, this.z * s); }
  dot(b) { return this.x * b.x + this.y * b.y + this.z * b.z; }
  cross(b) {
    return new V3(
      this.y * b.z - this.z * b.y,
      this.z * b.x - this.x * b.z,
      this.x * b.y - this.y * b.x,
    );
  }
  len() { return Math.hypot(this.x, this.y, this.z); }
  norm() {
    const l = this.len() || 1;
    return new V3(this.x / l, this.y / l, this.z / l);
  }
}

export const v3 = (x, y, z) => new V3(x, y, z);

/** Catmull-Rom spline evaluation on array of V3 points, t in [0,1] */
export function evalCatmull(pts, t) {
  const n = pts.length - 1;
  if (n <= 0) return pts[0].clone();
  const s = Math.max(0, Math.min(1, t)) * n;
  const i = Math.min(n - 1, Math.floor(s));
  const u = s - i;
  const p0 = pts[Math.max(0, i - 1)];
  const p1 = pts[i];
  const p2 = pts[Math.min(n, i + 1)];
  const p3 = pts[Math.min(n, i + 2)];
  const u2 = u * u, u3 = u2 * u;
  const f = (a, b, c, d) =>
    0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
  return new V3(
    f(p0.x, p1.x, p2.x, p3.x),
    f(p0.y, p1.y, p2.y, p3.y),
    f(p0.z, p1.z, p2.z, p3.z),
  );
}

/** Convert sRGB [0..1] color to glTF linear [0..1] */
export function srgb(r, g, b, a = 1) {
  const f = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return a === null ? [f(r), f(g), f(b)] : [f(r), f(g), f(b), a];
}

/** Smooth cubic step */
export function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export class MeshPart {
  constructor(name, materialHint = null) {
    this.name = name;
    this.materialHint = materialHint;
    this.pos = [];   // flat xyz
    this.uv = [];    // flat uv
    this.idx = [];   // flat triangles
  }

  addVert(x, y, z, u = 0, v = 0) {
    const id = this.pos.length / 3;
    this.pos.push(x, y, z);
    this.uv.push(u, v);
    return id;
  }

  addTri(a, b, c) {
    if (a === b || b === c || c === a) return;
    this.idx.push(a, b, c);
  }

  addQuad(a, b, c, d) {
    this.addTri(a, b, c);
    this.addTri(a, c, d);
  }

  /** Transform all vertices in-place */
  transform(fn) {
    for (let i = 0; i < this.pos.length; i += 3) {
      const p = fn(this.pos[i], this.pos[i + 1], this.pos[i + 2]);
      this.pos[i] = p[0]; this.pos[i + 1] = p[1]; this.pos[i + 2] = p[2];
    }
    return this;
  }

  /** Merge another MeshPart into this one */
  merge(other) {
    const base = this.pos.length / 3;
    for (let i = 0; i < other.pos.length; i++) this.pos.push(other.pos[i]);
    for (let i = 0; i < other.uv.length; i++) this.uv.push(other.uv[i]);
    for (let i = 0; i < other.idx.length; i++) this.idx.push(other.idx[i] + base);
    return this;
  }

  /** Compute translation-invariant signed volume around mesh centroid (positive = outward CCW winding) */
  signedVolume() {
    const p = this.pos;
    const n = p.length / 3;
    if (!n) return 0;
    let mx = 0, my = 0, mz = 0;
    for (let i = 0; i < p.length; i += 3) {
      mx += p[i]; my += p[i + 1]; mz += p[i + 2];
    }
    mx /= n; my /= n; mz /= n;

    let vol = 0;
    for (let i = 0; i < this.idx.length; i += 3) {
      const a = this.idx[i] * 3, b = this.idx[i + 1] * 3, c = this.idx[i + 2] * 3;
      const ax = p[a] - mx, ay = p[a + 1] - my, az = p[a + 2] - mz;
      const bx = p[b] - mx, by = p[b + 1] - my, bz = p[b + 2] - mz;
      const cx = p[c] - mx, cy = p[c + 1] - my, cz = p[c + 2] - mz;
      vol += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
    }
    return vol;
  }

  /** Flip winding of all triangles */
  flipWinding() {
    for (let i = 0; i < this.idx.length; i += 3) {
      const tmp = this.idx[i + 1];
      this.idx[i + 1] = this.idx[i + 2];
      this.idx[i + 2] = tmp;
    }
    return this;
  }

  /** Ensure outward winding for closed meshes */
  ensureOutward() {
    if (this.signedVolume() < 0) this.flipWinding();
    return this;
  }

  /** Assign a named pivot group so writeGLB emits a parent node at `pivot` and localizes vertices */
   inGroup(name, pivot = [0, 0, 0]) {
    this.group = { name, pivot };
    return this;
  }

  /** Return a mirrored clone across X=0 (+X <-> -X) with corrected UVs and outward winding */
  cloneMirrorX(newName, newMatHint = undefined) {
    const m = new MeshPart(newName, newMatHint === undefined ? this.materialHint : newMatHint);
    for (let i = 0; i < this.pos.length; i += 3) {
      m.pos.push(-this.pos[i], this.pos[i + 1], this.pos[i + 2]);
    }
    for (let i = 0; i < this.uv.length; i += 2) {
      m.uv.push(1 - this.uv[i], this.uv[i + 1]);
    }
    for (let i = 0; i < this.idx.length; i += 3) {
      m.idx.push(this.idx[i], this.idx[i + 2], this.idx[i + 1]);
    }
    m.noSeamWeld = this.noSeamWeld;
    return m.ensureOutward();
  }

  /** Split shared vertices across sharp hard-surface creases (> angleDeg) for crisp armor bevels */
  splitCreases(angleDeg = 52) {
    const cosThresh = Math.cos((angleDeg * Math.PI) / 180);
    const nTris = this.idx.length / 3;
    const p = this.pos;
    const faceN = new Float32Array(nTris * 3);
    const vertTris = Array.from({ length: p.length / 3 }, () => []);

    for (let t = 0; t < nTris; t++) {
      const ia = this.idx[t * 3], ib = this.idx[t * 3 + 1], ic = this.idx[t * 3 + 2];
      const a3 = ia * 3, b3 = ib * 3, c3 = ic * 3;
      const abx = p[b3] - p[a3], aby = p[b3 + 1] - p[a3 + 1], abz = p[b3 + 2] - p[a3 + 2];
      const acx = p[c3] - p[a3], acy = p[c3 + 1] - p[a3 + 1], acz = p[c3 + 2] - p[a3 + 2];
      let nx = aby * acz - abz * acy;
      let ny = abz * acx - abx * acz;
      let nz = abx * acy - aby * acx;
      const l = Math.hypot(nx, ny, nz) || 1;
      faceN[t * 3] = nx / l; faceN[t * 3 + 1] = ny / l; faceN[t * 3 + 2] = nz / l;
      vertTris[ia].push(t); vertTris[ib].push(t); vertTris[ic].push(t);
    }

    const newPos = [];
    const newUv = [];
    const newIdx = new Array(this.idx.length);

    for (let v = 0; v < vertTris.length; v++) {
      const tris = vertTris[v];
      if (!tris.length) continue;
      const groups = [];
      for (const t of tris) {
        const nx = faceN[t * 3], ny = faceN[t * 3 + 1], nz = faceN[t * 3 + 2];
        let placed = false;
        for (const g of groups) {
          const r = g[0];
          const dot = nx * faceN[r * 3] + ny * faceN[r * 3 + 1] + nz * faceN[r * 3 + 2];
          if (dot >= cosThresh) { g.push(t); placed = true; break; }
        }
        if (!placed) groups.push([t]);
      }
      for (const g of groups) {
        const nv = newPos.length / 3;
        newPos.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]);
        newUv.push(this.uv[v * 2], this.uv[v * 2 + 1]);
        for (const t of g) {
          for (let k = 0; k < 3; k++) {
            if (this.idx[t * 3 + k] === v) newIdx[t * 3 + k] = nv;
          }
        }
      }
    }
    this.pos = newPos;
    this.uv = newUv;
    this.idx = newIdx;
    this.noSeamWeld = true;
    return this;
  }

  /** Compute area-weighted smooth vertex normals (welding UV-seam duplicates unless hard-creased) */
  computeNormals() {
    const nVerts = this.pos.length / 3;
    const norm = new Float32Array(nVerts * 3);
    const p = this.pos;
    for (let i = 0; i < this.idx.length; i += 3) {
      const ia = this.idx[i] * 3, ib = this.idx[i + 1] * 3, ic = this.idx[i + 2] * 3;
      const abx = p[ib] - p[ia], aby = p[ib + 1] - p[ia + 1], abz = p[ib + 2] - p[ia + 2];
      const acx = p[ic] - p[ia], acy = p[ic + 1] - p[ia + 1], acz = p[ic + 2] - p[ia + 2];
      const nx = aby * acz - abz * acy;
      const ny = abz * acx - abx * acz;
      const nz = abx * acy - aby * acx;
      norm[ia] += nx; norm[ia + 1] += ny; norm[ia + 2] += nz;
      norm[ib] += nx; norm[ib + 1] += ny; norm[ib + 2] += nz;
      norm[ic] += nx; norm[ic + 1] += ny; norm[ic + 2] += nz;
    }

    if (!this.noSeamWeld) {
      const buckets = new Map();
      for (let i = 0; i < nVerts; i++) {
        const k = i * 3;
        const key = `${Math.round(p[k] * 20000)}_${Math.round(p[k + 1] * 20000)}_${Math.round(p[k + 2] * 20000)}`;
        let list = buckets.get(key);
        if (!list) { list = []; buckets.set(key, list); }
        list.push(i);
      }
      for (const list of buckets.values()) {
        if (list.length < 2) continue;
        let sx = 0, sy = 0, sz = 0;
        for (const vi of list) {
          sx += norm[vi * 3]; sy += norm[vi * 3 + 1]; sz += norm[vi * 3 + 2];
        }
        for (const vi of list) {
          norm[vi * 3] = sx; norm[vi * 3 + 1] = sy; norm[vi * 3 + 2] = sz;
        }
      }
    }

    for (let i = 0; i < nVerts; i++) {
      const k = i * 3;
      const l = Math.hypot(norm[k], norm[k + 1], norm[k + 2]);
      if (l > 1e-9) {
        norm[k] /= l; norm[k + 1] /= l; norm[k + 2] /= l;
      } else {
        norm[k] = 0; norm[k + 1] = 1; norm[k + 2] = 0;
      }
    }
    return norm;
  }

  /** Compute glTF 2.0 vertex tangents VEC4 (unit xyz + handedness w in {-1, +1}) */
  computeTangents(normals) {
    const nVerts = this.pos.length / 3;
    const tan1 = new Float32Array(nVerts * 3);
    const tan2 = new Float32Array(nVerts * 3);
    const p = this.pos;
    const uv = this.uv;

    for (let i = 0; i < this.idx.length; i += 3) {
      const i0 = this.idx[i], i1 = this.idx[i + 1], i2 = this.idx[i + 2];
      const p0x = p[i0 * 3], p0y = p[i0 * 3 + 1], p0z = p[i0 * 3 + 2];
      const dx1 = p[i1 * 3] - p0x, dy1 = p[i1 * 3 + 1] - p0y, dz1 = p[i1 * 3 + 2] - p0z;
      const dx2 = p[i2 * 3] - p0x, dy2 = p[i2 * 3 + 1] - p0y, dz2 = p[i2 * 3 + 2] - p0z;

      const u0 = uv[i0 * 2], v0 = uv[i0 * 2 + 1];
      const du1 = uv[i1 * 2] - u0, dv1 = uv[i1 * 2 + 1] - v0;
      const du2 = uv[i2 * 2] - u0, dv2 = uv[i2 * 2 + 1] - v0;

      const det = du1 * dv2 - du2 * dv1;
      if (Math.abs(det) < 1e-8) continue;
      const inv = 1.0 / det;
      const sx = (dv2 * dx1 - dv1 * dx2) * inv;
      const sy = (dv2 * dy1 - dv1 * dy2) * inv;
      const sz = (dv2 * dz1 - dv1 * dz2) * inv;
      const tx = (du1 * dx2 - du2 * dx1) * inv;
      const ty = (du1 * dy2 - du2 * dy1) * inv;
      const tz = (du1 * dz2 - du2 * dz1) * inv;

      for (const vi of [i0, i1, i2]) {
        tan1[vi * 3] += sx; tan1[vi * 3 + 1] += sy; tan1[vi * 3 + 2] += sz;
        tan2[vi * 3] += tx; tan2[vi * 3 + 1] += ty; tan2[vi * 3 + 2] += tz;
      }
    }

    const out = new Float32Array(nVerts * 4);
    for (let i = 0; i < nVerts; i++) {
      const nx = normals[i * 3], ny = normals[i * 3 + 1], nz = normals[i * 3 + 2];
      let tx = tan1[i * 3], ty = tan1[i * 3 + 1], tz = tan1[i * 3 + 2];
      // Gram-Schmidt orthogonalize T against N
      const ndott = nx * tx + ny * ty + nz * tz;
      tx -= nx * ndott; ty -= ny * ndott; tz -= nz * ndott;
      let tl = Math.hypot(tx, ty, tz);
      if (tl < 1e-6) {
        // Fallback orthogonal tangent
        if (Math.abs(nx) < 0.8) { tx = 1 - nx * nx; ty = -nx * ny; tz = -nx * nz; }
        else { tx = -ny * nx; ty = 1 - ny * ny; tz = -ny * nz; }
        tl = Math.hypot(tx, ty, tz) || 1;
      }
      tx /= tl; ty /= tl; tz /= tl;

      const cx = ny * tz - nz * ty;
      const cy = nz * tx - nx * tz;
      const cz = nx * ty - ny * tx;
      const b2x = tan2[i * 3], b2y = tan2[i * 3 + 1], b2z = tan2[i * 3 + 2];
      // glTF 2.0 spec: B = cross(N, T) * w points along -V (OpenGL +Y up normal map convention)
      const w = (cx * b2x + cy * b2y + cz * b2z) > 0 ? -1.0 : 1.0;
      out[i * 4] = tx; out[i * 4 + 1] = ty; out[i * 4 + 2] = tz; out[i * 4 + 3] = w;
    }
    return out;
  }

  bounds() {
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < this.pos.length; i += 3) {
      const x = this.pos[i], y = this.pos[i + 1], z = this.pos[i + 2];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    return { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] };
  }
}

/**
 * Parallel-transport loft along a 3D spline with arbitrary cross-section callback.
 * profileFn(t, theta) => [rightRadius, upRadius] or [dx, dy] in local frame (N, B)
 * Produces a closed, smooth manifold mesh with rounded or flat caps.
 */
export function buildLoft(opts) {
  const {
    name = 'loft',
    pts,              // array of V3 along centerline
    steps = 20,       // longitudinal rings
    radial = 18,      // circumference segments
    refUp = v3(0, 0, 1),
    profile,          // (t, angle, ringIdx) => [localU, localV]
    capStart = true,
    capEnd = true,
    taperCaps = true, // smooth dome cap vs flat cap
    uvScaleU = 1,
    uvScaleV = 1,
  } = opts;

  const part = new MeshPart(name);
  const centers = [];
  const tangents = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    centers.push(evalCatmull(pts, t));
  }
  for (let i = 0; i <= steps; i++) {
    const prev = centers[Math.max(0, i - 1)];
    const next = centers[Math.min(steps, i + 1)];
    tangents.push(next.sub(prev).norm());
  }

  // Parallel transport frame (T, N, B) where N x B = T
  const Ns = [];
  const Bs = [];
  let n0 = refUp.sub(tangents[0].mul(refUp.dot(tangents[0])));
  if (n0.len() < 1e-4) {
    const alt = Math.abs(tangents[0].x) < 0.8 ? v3(1, 0, 0) : v3(0, 1, 0);
    n0 = alt.sub(tangents[0].mul(alt.dot(tangents[0])));
  }
  n0 = n0.norm();
  let b0 = tangents[0].cross(n0).norm();
  Ns.push(n0);
  Bs.push(b0);

  for (let i = 1; i <= steps; i++) {
    const tPrev = tangents[i - 1];
    const tCur = tangents[i];
    let n = Ns[i - 1].sub(tCur.mul(Ns[i - 1].dot(tCur)));
    if (n.len() < 1e-4) n = Ns[i - 1].clone();
    n = n.norm();
    const b = tCur.cross(n).norm();
    Ns.push(n);
    Bs.push(b);
  }

  const rings = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const c = centers[i];
    const N = Ns[i];
    const B = Bs[i];
    const ring = [];
    // Dedicated seam column j = radial so UVs run smoothly 0..uvScaleU without wraparound distortion!
    for (let j = 0; j <= radial; j++) {
      const a = ((j % radial) / radial) * Math.PI * 2;
      const [lu, lv] = profile(t, a, i);
      const p = c.add(N.mul(lu)).add(B.mul(lv));
      ring.push(part.addVert(p.x, p.y, p.z, (j / radial) * uvScaleU, t * uvScaleV));
    }
    rings.push(ring);
  }

  for (let i = 0; i < steps; i++) {
    const r0 = rings[i], r1 = rings[i + 1];
    for (let j = 0; j < radial; j++) {
      // Outward CCW winding: (+A) x (+T) = +R, matching both capStart (-T) and capEnd (+T)!
      part.addQuad(r0[j], r0[j + 1], r1[j + 1], r1[j]);
    }
  }

  if (capStart) {
    const c0 = centers[0];
    const T0 = tangents[0];
    const N0 = Ns[0], B0 = Bs[0];
    let prevRing = rings[0];
    if (taperCaps) {
      // Smooth 3-ring hemispherical dome cap (eliminates flat pipe-cut cylinder steps at joints!)
      let rAvg = 0;
      for (let k = 0; k < 4; k++) {
        const [lu, lv] = profile(0, (k / 4) * Math.PI * 2, 0);
        rAvg += Math.hypot(lu, lv) * 0.25;
      }
      const domeLen = rAvg * 0.68;
      for (const [scaleR, axialF] of [[0.86, 0.45], [0.62, 0.78], [0.32, 0.95]]) {
        const dc = c0.sub(T0.mul(domeLen * axialF));
        const dRing = [];
        for (let j = 0; j <= radial; j++) {
          const a = ((j % radial) / radial) * Math.PI * 2;
          const [lu, lv] = profile(0, a, 0);
          const p = dc.add(N0.mul(lu * scaleR)).add(B0.mul(lv * scaleR));
          dRing.push(part.addVert(p.x, p.y, p.z, (j / radial) * uvScaleU, 0));
        }
        for (let j = 0; j < radial; j++) {
          part.addQuad(dRing[j], dRing[j + 1], prevRing[j + 1], prevRing[j]);
        }
        prevRing = dRing;
      }
      const tip = c0.sub(T0.mul(domeLen));
      const vc = part.addVert(tip.x, tip.y, tip.z, 0.5 * uvScaleU, 0);
      for (let j = 0; j < radial; j++) part.addTri(vc, prevRing[j + 1], prevRing[j]);
    } else {
      const vc = part.addVert(c0.x, c0.y, c0.z, 0.5 * uvScaleU, 0);
      for (let j = 0; j < radial; j++) part.addTri(vc, prevRing[j + 1], prevRing[j]);
    }
  }
  if (capEnd) {
    const c1 = centers[steps];
    const T1 = tangents[steps];
    const N1 = Ns[steps], B1 = Bs[steps];
    let prevRing = rings[steps];
    if (taperCaps) {
      let rAvg = 0;
      for (let k = 0; k < 4; k++) {
        const [lu, lv] = profile(1, (k / 4) * Math.PI * 2, steps);
        rAvg += Math.hypot(lu, lv) * 0.25;
      }
      const domeLen = rAvg * 0.68;
      for (const [scaleR, axialF] of [[0.86, 0.45], [0.62, 0.78], [0.32, 0.95]]) {
        const dc = c1.add(T1.mul(domeLen * axialF));
        const dRing = [];
        for (let j = 0; j <= radial; j++) {
          const a = ((j % radial) / radial) * Math.PI * 2;
          const [lu, lv] = profile(1, a, steps);
          const p = dc.add(N1.mul(lu * scaleR)).add(B1.mul(lv * scaleR));
          dRing.push(part.addVert(p.x, p.y, p.z, (j / radial) * uvScaleU, uvScaleV));
        }
        for (let j = 0; j < radial; j++) {
          part.addQuad(prevRing[j], prevRing[j + 1], dRing[j + 1], dRing[j]);
        }
        prevRing = dRing;
      }
      const tip = c1.add(T1.mul(domeLen));
      const vc = part.addVert(tip.x, tip.y, tip.z, 0.5 * uvScaleU, uvScaleV);
      for (let j = 0; j < radial; j++) part.addTri(vc, prevRing[j], prevRing[j + 1]);
    } else {
      const vc = part.addVert(c1.x, c1.y, c1.z, 0.5 * uvScaleU, uvScaleV);
      for (let j = 0; j < radial; j++) part.addTri(vc, prevRing[j], prevRing[j + 1]);
    }
  }

  return part.ensureOutward();
}

/**
 * Build a sculpted curved 3D plate from a 2D closed contour [(x, y), ...]
 * mapped onto a curved 3D surface: mapSurface(x, y, zOffset) => [X, Y, Z]
 * Supports bevel rings on front and back faces for sharp specular catch-lights!
 */
export function buildCurvedPlate(opts) {
  const {
    name = 'plate',
    contour,          // array of [x, y] in CCW order (2D)
    thickness = 0.06,
    bevel = 0.018,    // inset & z-bevel size
    bevelSteps = 2,
    interiorRings = 5, // concentric rings inside face for smooth 3D curvature
    centerXY = null,  // [cx, cy] center of contour
    mapSurface,       // (x, y, zOffset) => [X, Y, Z]
    uvBounds = null,  // { minX, maxX, minY, maxY }
  } = opts;

  const part = new MeshPart(name);
  const N = contour.length;
  let cx = 0, cy = 0;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of contour) {
    cx += x; cy += y;
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  cx = centerXY ? centerXY[0] : cx / N;
  cy = centerXY ? centerXY[1] : cy / N;
  const ub = uvBounds ?? { minX, maxX, minY, maxY };
  const uvOf = (x, y) => [
    (x - ub.minX) / ((ub.maxX - ub.minX) || 1),
    (y - ub.minY) / ((ub.maxY - ub.minY) || 1),
  ];

  // Compute inward unit offset direction for each contour vertex
  const inDirs = [];
  for (let i = 0; i < N; i++) {
    const prev = contour[(i - 1 + N) % N];
    const cur = contour[i];
    const next = contour[(i + 1) % N];
    const e1x = cur[0] - prev[0], e1y = cur[1] - prev[1];
    const e2x = next[0] - cur[0], e2y = next[1] - cur[1];
    const l1 = Math.hypot(e1x, e1y) || 1, l2 = Math.hypot(e2x, e2y) || 1;
    // Left normal of CCW edge points inward
    const n1x = -e1y / l1, n1y = e1x / l1;
    const n2x = -e2y / l2, n2y = e2x / l2;
    let bx = n1x + n2x, by = n1y + n2y;
    const bl = Math.hypot(bx, by);
    if (bl < 1e-4) { bx = cx - cur[0]; by = cy - cur[1]; }
    const l = Math.hypot(bx, by) || 1;
    // Clamp miter ratio to avoid spikes at sharp tips
    const dot = Math.max(0.35, (bx / l) * n1x + (by / l) * n1y);
    const scale = Math.min(2.0, 1 / dot);
    inDirs.push([(bx / l) * scale, (by / l) * scale]);
  }

  const addRing = (insetAmt, zOff, shrinkToCenter = 0) => {
    const ring = [];
    for (let i = 0; i < N; i++) {
      let x = contour[i][0] + inDirs[i][0] * insetAmt;
      let y = contour[i][1] + inDirs[i][1] * insetAmt;
      if (shrinkToCenter > 0) {
        x = x * (1 - shrinkToCenter) + cx * shrinkToCenter;
        y = y * (1 - shrinkToCenter) + cy * shrinkToCenter;
      }
      const [X, Y, Z] = mapSurface(x, y, zOff);
      const [u, v] = uvOf(x, y);
      ring.push(part.addVert(X, Y, Z, u, v));
    }
    return ring;
  };

  const halfT = thickness * 0.5;
  const b = Math.min(bevel, halfT * 0.85);

  // Build side profile rings from back inner -> back outer -> front outer -> front inner
  const loopRings = [];
  // Back interior rings (center -> outer)
  const backCenterP = mapSurface(cx, cy, -halfT);
  const backCenterV = part.addVert(backCenterP[0], backCenterP[1], backCenterP[2], ...uvOf(cx, cy));
  const backIntRings = [];
  for (let k = interiorRings - 1; k >= 1; k--) {
    const shrink = k / interiorRings;
    backIntRings.push(addRing(b, -halfT, shrink));
  }
  const backInner = addRing(b, -halfT, 0);
  loopRings.push(backInner);
  // Back bevel
  for (let s = 1; s <= bevelSteps; s++) {
    const ang = (s / bevelSteps) * (Math.PI * 0.5);
    loopRings.push(addRing(b * Math.cos(ang), -(halfT - b) - b * Math.sin(ang), 0));
  }
  // Front bevel
  for (let s = bevelSteps; s >= 0; s--) {
    const ang = (s / bevelSteps) * (Math.PI * 0.5);
    loopRings.push(addRing(b * Math.cos(ang), (halfT - b) + b * Math.sin(ang), 0));
  }
  const frontInner = loopRings[loopRings.length - 1];
  const frontIntRings = [];
  for (let k = 1; k < interiorRings; k++) {
    const shrink = k / interiorRings;
    frontIntRings.push(addRing(b, halfT, shrink));
  }
  const frontCenterP = mapSurface(cx, cy, halfT);
  const frontCenterV = part.addVert(frontCenterP[0], frontCenterP[1], frontCenterP[2], ...uvOf(cx, cy));

  const stitch = (rA, rB) => {
    for (let i = 0; i < N; i++) {
      const inx = (i + 1) % N;
      part.addQuad(rA[i], rA[inx], rB[inx], rB[i]);
    }
  };

  // Stitch back center fan -> back interior -> backInner (winding matches stitch!)
  if (backIntRings.length > 0) {
    const rFirst = backIntRings[0];
    for (let i = 0; i < N; i++) part.addTri(backCenterV, rFirst[i], rFirst[(i + 1) % N]);
    for (let k = 0; k < backIntRings.length - 1; k++) stitch(backIntRings[k + 1], backIntRings[k]);
    stitch(backInner, backIntRings[backIntRings.length - 1]);
  } else {
    for (let i = 0; i < N; i++) part.addTri(backCenterV, backInner[i], backInner[(i + 1) % N]);
  }

  // Stitch side + bevels
  for (let k = 0; k < loopRings.length - 1; k++) {
    stitch(loopRings[k + 1], loopRings[k]);
  }

  // Stitch frontInner -> front interior -> frontCenter (winding matches stitch!)
  if (frontIntRings.length > 0) {
    stitch(frontIntRings[0], frontInner);
    for (let k = 0; k < frontIntRings.length - 1; k++) stitch(frontIntRings[k + 1], frontIntRings[k]);
    const rLast = frontIntRings[frontIntRings.length - 1];
    for (let i = 0; i < N; i++) part.addTri(frontCenterV, rLast[(i + 1) % N], rLast[i]);
  } else {
    for (let i = 0; i < N; i++) part.addTri(frontCenterV, frontInner[(i + 1) % N], frontInner[i]);
  }

  return part.ensureOutward();
}

/** Build a sculpted UV-sphere / superellipsoid with optional deformation callback */
export function buildSculptSphere(opts) {
  const {
    name = 'sphere',
    rx = 0.1, ry = 0.1, rz = 0.1,
    cx = 0, cy = 0, cz = 0,
    segsU = 24, segsV = 18,
    frontCenterUV = false, // when true: u=0.5 faces +Z, seam at -Z with dedicated seam column
    deform = null, // (x, y, z, u, v, phi, theta) => [x, y, z]
  } = opts;
  const part = new MeshPart(name);
  const rings = [];

  if (frontCenterUV) {
    // Dedicated seam column (segsU + 1) with u=0.5 facing +Z, seam hidden at -Z!
    for (let iv = 0; iv <= segsV; iv++) {
      const v = iv / segsV;
      const phi = Math.max(1e-4, Math.min(Math.PI - 1e-4, v * Math.PI));
      const sp = Math.sin(phi), cp = Math.cos(phi);
      const ring = [];
      for (let iu = 0; iu <= segsU; iu++) {
        const u = iu / segsU;
        // u=0.5 => theta=0 => (+Z front); u=0 or 1 => theta=+-PI => (-Z back seam)
        const theta = (u - 0.5) * Math.PI * 2;
        let p = [rx * sp * Math.sin(theta), ry * cp, rz * sp * Math.cos(theta)];
        if (deform) p = deform(p[0], p[1], p[2], u, v, phi, theta);
        ring.push(part.addVert(cx + p[0], cy + p[1], cz + p[2], u, v));
      }
      rings.push(ring);
    }
    for (let r = 0; r < segsV; r++) {
      for (let iu = 0; iu < segsU; iu++) {
        part.addQuad(rings[r][iu], rings[r + 1][iu], rings[r + 1][iu + 1], rings[r][iu + 1]);
      }
    }
    return part.ensureOutward();
  }

  // Top pole
  let pTop = [0, ry, 0];
  if (deform) pTop = deform(pTop[0], pTop[1], pTop[2], 0.5, 0, 0, 0);
  const topV = part.addVert(cx + pTop[0], cy + pTop[1], cz + pTop[2], 0.5, 0);

  for (let iv = 1; iv < segsV; iv++) {
    const v = iv / segsV;
    const phi = v * Math.PI;
    const sp = Math.sin(phi), cp = Math.cos(phi);
    const ring = [];
    for (let iu = 0; iu < segsU; iu++) {
      const u = iu / segsU;
      const theta = u * Math.PI * 2;
      let p = [rx * sp * Math.sin(theta), ry * cp, rz * sp * Math.cos(theta)];
      if (deform) p = deform(p[0], p[1], p[2], u, v, phi, theta);
      ring.push(part.addVert(cx + p[0], cy + p[1], cz + p[2], u, v));
    }
    rings.push(ring);
  }

  let pBot = [0, -ry, 0];
  if (deform) pBot = deform(pBot[0], pBot[1], pBot[2], 0.5, 1, Math.PI, 0);
  const botV = part.addVert(cx + pBot[0], cy + pBot[1], cz + pBot[2], 0.5, 1);

  for (let iu = 0; iu < segsU; iu++) {
    const iun = (iu + 1) % segsU;
    part.addTri(topV, rings[0][iu], rings[0][iun]);
  }
  for (let r = 0; r < rings.length - 1; r++) {
    for (let iu = 0; iu < segsU; iu++) {
      const iun = (iu + 1) % segsU;
      part.addQuad(rings[r][iu], rings[r + 1][iu], rings[r + 1][iun], rings[r][iun]);
    }
  }
  const last = rings[rings.length - 1];
  for (let iu = 0; iu < segsU; iu++) {
    const iun = (iu + 1) % segsU;
    part.addTri(botV, last[iun], last[iu]);
  }

  return part.ensureOutward();
}

/**
 * Build an anime sculpted hair blade with crisp diamond/crested cross-section
 * (eliminates "rubber banana / tube" look — gives sharp sculpted figurine ridges!)
 */
export function buildHairBlade(opts) {
  const {
    name = 'hair_blade',
    pts,
    steps = 22,
    width = 0.09,
    thickness = 0.048,
    ridgeSharp = 0.62,
    flutes = 3,
    twist = 0,
    refUp = v3(0, 0, 1),
    rootTaper = 0.92,
  } = opts;
  return buildLoft({
    name,
    pts,
    steps,
    radial: 16,
    refUp,
    taperCaps: false,
    profile: (t, a) => {
      // Smooth full volume at root -> broad mid-blade -> razor-sharp needle tip!
      const env = t < 0.10
        ? (rootTaper + (1 - rootTaper) * (t / 0.10))
        : Math.pow(Math.max(0.008, 1 - Math.pow((t - 0.10) / 0.90, 1.32)), 0.96);
      const ca = Math.cos(a), sa = Math.sin(a);
      const sgn = (x) => (x < 0 ? -1 : 1);
      // Multi-faceted sculpted anime hair lock with sharp edges & carved longitudinal strand grooves!
      const fluteGroove = flutes > 0
        ? (1 - 0.11 * Math.sin(Math.abs(ca) * Math.PI * flutes) * smoothstep(0.06, 0.25, t) * (1 - smoothstep(0.82, 1.0, t)))
        : 1;
      let bx = sgn(ca) * Math.pow(Math.abs(ca), 0.66) * width * env;
      let by = sgn(sa) * Math.pow(Math.abs(sa), 1.05 + ridgeSharp) * thickness * env * fluteGroove;
      // Central dorsal spine ridge + concave underside curve so locks overlap like real sculpted resin
      const ridge = sa > 0 ? 0.24 * thickness * env * Math.pow(sa, 3.2) : 0.12 * thickness * env * Math.pow(1 - Math.abs(ca), 2);
      by += ridge;
      if (twist !== 0) {
        const tw = twist * t;
        const ctw = Math.cos(tw), stw = Math.sin(tw);
        return [bx * ctw - by * stw, bx * stw + by * ctw];
      }
      return [bx, by];
    },
  });
}

/**
 * Build a thick closed sculpted parametric sheet (e.g. massive flowing spiky hair cape!)
 * evalPt(u, v) => V3 where u in [0,1] (left->right) and v in [0,1] (top->bottom)
 * thickFn(u, v) => [outThick, inThick] along surface normal
 */
export function buildSculptSheet(opts) {
  const {
    name = 'sheet',
    segsU = 40,
    segsV = 24,
    evalPt,
    thickFn = () => [0.025, 0.025],
  } = opts;
  const part = new MeshPart(name);
  const grid = [];
  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV;
    const row = [];
    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU;
      row.push(evalPt(u, v));
    }
    grid.push(row);
  }

  const front = [];
  const back = [];
  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV;
    const fRow = [], bRow = [];
    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU;
      const p = grid[iv][iu];
      const pu0 = grid[iv][Math.max(0, iu - 1)];
      const pu1 = grid[iv][Math.min(segsU, iu + 1)];
      const pv0 = grid[Math.max(0, iv - 1)][iu];
      const pv1 = grid[Math.min(segsV, iv + 1)][iu];
      const du = pu1.sub(pu0);
      const dv = pv1.sub(pv0);
      let n = du.cross(dv);
      if (n.len() < 1e-6) n = v3(0, 0, -1);
      else n = n.norm();
      const [tOut, tIn] = thickFn(u, v);
      const pf = p.add(n.mul(tOut));
      const pb = p.sub(n.mul(tIn));
      fRow.push(part.addVert(pf.x, pf.y, pf.z, u, v));
      bRow.push(part.addVert(pb.x, pb.y, pb.z, u, v));
    }
    front.push(fRow);
    back.push(bRow);
  }

  // Front and back faces
  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      part.addQuad(front[iv][iu], front[iv][iu + 1], front[iv + 1][iu + 1], front[iv + 1][iu]);
      part.addQuad(back[iv][iu], back[iv + 1][iu], back[iv + 1][iu + 1], back[iv][iu + 1]);
    }
  }
  // Stitch all 4 perimeter edges closed
  for (let iu = 0; iu < segsU; iu++) {
    // Top edge (iv = 0)
    part.addQuad(front[0][iu], back[0][iu], back[0][iu + 1], front[0][iu + 1]);
    // Bottom edge (iv = segsV)
    part.addQuad(front[segsV][iu], front[segsV][iu + 1], back[segsV][iu + 1], back[segsV][iu]);
  }
  for (let iv = 0; iv < segsV; iv++) {
    // Left edge (iu = 0)
    part.addQuad(front[iv][0], front[iv + 1][0], back[iv + 1][0], back[iv][0]);
    // Right edge (iu = segsU)
    part.addQuad(front[iv][segsU], back[iv][segsU], back[iv + 1][segsU], front[iv + 1][segsU]);
  }
  return part.ensureOutward();
}

/** Build a beveled box */
export function buildRoundedBox(opts) {
  const { name = 'box', w, h, d, cx = 0, cy = 0, cz = 0, power = 0.28, segsU = 20, segsV = 14 } = opts;
  const sgnPow = (val, e) => Math.sign(val) * Math.pow(Math.abs(val), e);
  return buildSculptSphere({
    name,
    rx: 1, ry: 1, rz: 1,
    cx, cy, cz,
    segsU, segsV,
    deform: (x, y, z) => [
      sgnPow(x, power) * (w * 0.5),
      sgnPow(y, power) * (h * 0.5),
      sgnPow(z, power) * (d * 0.5),
    ],
  });
}

/**
 * Write array of MeshPart objects to a standard glTF 2.0 binary (.glb) file.
 * Preserves exact node names, positions, normals, UVs, indices, and optional basic PBR colors.
 */
export function writeGLB(outPath, parts) {
  const chunks = [];
  let byteOffset = 0;
  const bufferViews = [];
  const accessors = [];
  const meshes = [];
  const nodes = [];
  const materials = [];
  const images = [];
  const textures = [];
  const samplers = [
    { magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }, // 0: REPEAT
    { magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }, // 1: CLAMP_TO_EDGE
  ];
  const matMap = new Map();
  const texMap = new Map();

  const align4 = (n) => (n + 3) & ~3;

  const pushBuffer = (buf, target) => {
    const pad = align4(buf.length) - buf.length;
    const viewIndex = bufferViews.length;
    bufferViews.push({
      buffer: 0,
      byteOffset,
      byteLength: buf.length,
      ...(target ? { target } : {}),
    });
    chunks.push(buf);
    if (pad > 0) chunks.push(Buffer.alloc(pad));
    byteOffset += buf.length + pad;
    return viewIndex;
  };

  const pushTypedArray = (arr, target) =>
    pushBuffer(Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), target);

  const ensureTexture = (texPath, clamp = false) => {
    const key = `${texPath}|${clamp ? 1 : 0}`;
    if (texMap.has(key)) return texMap.get(key);
    const pngBuf = fs.readFileSync(texPath);
    const imgView = pushBuffer(pngBuf, undefined);
    const imgIdx = images.length;
    images.push({ bufferView: imgView, mimeType: 'image/png', name: path.basename(texPath, '.png') });
    const texIdx = textures.length;
    textures.push({ sampler: clamp ? 1 : 0, source: imgIdx, name: path.basename(texPath, '.png') });
    texMap.set(key, texIdx);
    return texIdx;
  };

  const rootNodeIndices = [];
  const groupNodeMap = new Map();

  for (const part of parts) {
    const piv = part.group ? part.group.pivot : [0, 0, 0];
    const positions = new Float32Array(part.pos.length);
    for (let i = 0; i < part.pos.length; i += 3) {
      positions[i] = part.pos[i] - piv[0];
      positions[i + 1] = part.pos[i + 1] - piv[1];
      positions[i + 2] = part.pos[i + 2] - piv[2];
    }
    const normals = part.computeNormals();
    const tangents = part.computeTangents(normals);
    const uvs = new Float32Array(part.uv);
    const indices = new Uint32Array(part.idx);

    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i], y = positions[i + 1], z = positions[i + 2];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    const min = [minX, minY, minZ], max = [maxX, maxY, maxZ];

    const posView = pushTypedArray(positions, 34962);
    const normView = pushTypedArray(normals, 34962);
    const tanView = pushTypedArray(tangents, 34962);
    const uvView = pushTypedArray(uvs, 34962);
    const idxView = pushTypedArray(indices, 34963);

    const posAcc = accessors.length;
    accessors.push({
      bufferView: posView, componentType: 5126, count: positions.length / 3,
      type: 'VEC3', min, max,
    });
    const normAcc = accessors.length;
    accessors.push({
      bufferView: normView, componentType: 5126, count: normals.length / 3,
      type: 'VEC3',
    });
    const tanAcc = accessors.length;
    accessors.push({
      bufferView: tanView, componentType: 5126, count: tangents.length / 4,
      type: 'VEC4',
    });
    const uvAcc = accessors.length;
    accessors.push({
      bufferView: uvView, componentType: 5126, count: uvs.length / 2,
      type: 'VEC2',
    });
    const idxAcc = accessors.length;
    accessors.push({
      bufferView: idxView, componentType: 5125, count: indices.length,
      type: 'SCALAR',
    });

    let matIdx;
    if (part.materialHint) {
      const key = part.materialHint.name;
      if (!matMap.has(key)) {
        matIdx = materials.length;
        matMap.set(key, matIdx);
        const clamp = !!part.materialHint.clampUV;
        const pbr = {
          baseColorFactor: part.materialHint.color ?? [1, 1, 1, 1],
          metallicFactor: part.materialHint.metallic ?? 0.1,
          roughnessFactor: part.materialHint.roughness ?? 0.6,
        };
        if (part.materialHint.texturePath) {
          pbr.baseColorTexture = { index: ensureTexture(part.materialHint.texturePath, clamp) };
        }
        if (part.materialHint.metallicRoughnessTexturePath) {
          pbr.metallicRoughnessTexture = { index: ensureTexture(part.materialHint.metallicRoughnessTexturePath, clamp) };
        }
        const matDef = {
          name: key,
          pbrMetallicRoughness: pbr,
        };
        if (part.materialHint.normalTexturePath) {
          matDef.normalTexture = { index: ensureTexture(part.materialHint.normalTexturePath, clamp) };
        }
        if (part.materialHint.occlusionTexturePath) {
          matDef.occlusionTexture = { index: ensureTexture(part.materialHint.occlusionTexturePath, clamp) };
        }
        if (part.materialHint.emissive) {
          matDef.emissiveFactor = part.materialHint.emissive.map(v => Math.max(0, Math.min(1, v)));
        }
        if (part.materialHint.emissiveTexturePath) {
          matDef.emissiveTexture = { index: ensureTexture(part.materialHint.emissiveTexturePath, clamp) };
          if (!matDef.emissiveFactor) matDef.emissiveFactor = [1, 1, 1];
        }
        if (part.materialHint.doubleSided) matDef.doubleSided = true;
        materials.push(matDef);
      } else {
        matIdx = matMap.get(key);
      }
    }

    const meshIdx = meshes.length;
    meshes.push({
      name: part.name,
      primitives: [{
        attributes: { POSITION: posAcc, NORMAL: normAcc, TANGENT: tanAcc, TEXCOORD_0: uvAcc },
        indices: idxAcc,
        ...(matIdx !== undefined ? { material: matIdx } : {}),
      }],
    });
    const nodeIdx = nodes.length;
    nodes.push({ name: part.name, mesh: meshIdx });
    if (part.group) {
      let gEntry = groupNodeMap.get(part.group.name);
      if (!gEntry) {
        const gIdx = nodes.length;
        const gNode = {
          name: part.group.name,
          translation: [piv[0], piv[1], piv[2]],
          children: [],
        };
        nodes.push(gNode);
        rootNodeIndices.push(gIdx);
        gEntry = gNode;
        groupNodeMap.set(part.group.name, gEntry);
      }
      gEntry.children.push(nodeIdx);
    } else {
      rootNodeIndices.push(nodeIdx);
    }
  }

  const binBuf = Buffer.concat(chunks);
  const gltf = {
    asset: { version: '2.0', generator: 'gameking-mesh-kit' },
    scene: 0,
    scenes: [{ name: 'Scene', nodes: rootNodeIndices }],
    nodes,
    meshes,
    ...(materials.length ? { materials } : {}),
    ...(textures.length ? { samplers, images, textures } : {}),
    buffers: [{ byteLength: binBuf.length }],
    bufferViews,
    accessors,
  };

  let jsonBuf = Buffer.from(JSON.stringify(gltf), 'utf8');
  const jsonPad = align4(jsonBuf.length) - jsonBuf.length;
  if (jsonPad > 0) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);

  const totalLen = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // 'glTF'
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);

  const jsonHdr = Buffer.alloc(8);
  jsonHdr.writeUInt32LE(jsonBuf.length, 0);
  jsonHdr.writeUInt32LE(0x4e4f534a, 4); // 'JSON'

  const binHdr = Buffer.alloc(8);
  binHdr.writeUInt32LE(binBuf.length, 0);
  binHdr.writeUInt32LE(0x004e4942, 4); // 'BIN\0'

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, Buffer.concat([header, jsonHdr, jsonBuf, binHdr, binBuf]));
  return {
    outPath,
    bytes: totalLen,
    parts: parts.map(p => ({
      name: p.name,
      verts: p.pos.length / 3,
      tris: p.idx.length / 3,
      bounds: p.bounds(),
    })),
  };
}
