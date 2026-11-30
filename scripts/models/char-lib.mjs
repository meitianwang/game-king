// ============================================================
// High-Fidelity Character & Creature Anatomical Sculpt Library (v2)
//  - Continuous 1-piece smooth spline limbs (zero doll-joint pinches!)
//  - True clavicular/trapezius shoulder slope into clean neck base (zero bowling-ball humps!)
//  - Chiseled Takahashi official-art facial proportions + crisp mouth/nose/brow/lash planes
//  - Seamless heel-counter + welt-sole boots (zero floating sole gaps!)
// ============================================================
import {
  MeshPart, v3, smoothstep,
  buildLoft, buildSculptSphere, buildHairBlade, buildSculptSheet, buildCurvedPlate,
} from './mesh-kit.mjs';

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

export function groundParts(parts, targetY = 0) {
  let minY = Infinity;
  for (const p of parts) {
    for (let i = 1; i < p.pos.length; i += 3) {
      if (p.pos[i] < minY) minY = p.pos[i];
    }
  }
  if (!Number.isFinite(minY)) return parts;
  const dy = targetY - minY;
  if (Math.abs(dy) > 1e-6) {
    for (const p of parts) {
      p.transform((x, y, z) => [x, y + dy, z]);
      if (p.group && p.group.pivot) {
        p.group.pivot = [p.group.pivot[0], p.group.pivot[1] + dy, p.group.pivot[2]];
      }
    }
  }
  return parts;
}

export function rotXYZ(pt, rx = 0, ry = 0, rz = 0, piv = [0, 0, 0]) {
  let x = pt[0] - piv[0], y = pt[1] - piv[1], z = pt[2] - piv[2];
  if (rx) { const c = Math.cos(rx), s = Math.sin(rx); const ny = y * c - z * s, nz = y * s + z * c; y = ny; z = nz; }
  if (ry) { const c = Math.cos(ry), s = Math.sin(ry); const nx = x * c + z * s, nz = -x * s + z * c; x = nx; z = nz; }
  if (rz) { const c = Math.cos(rz), s = Math.sin(rz); const nx = x * c - y * s, ny = x * s + y * c; x = nx; y = ny; }
  return [x + piv[0], y + piv[1], z + piv[2]];
}

/**
 * 1. Lean Chiseled Official-Art Anime-Realistic Head + Neck + Eyes + Lips + Brows + Ears
 */
export function buildAnimeHead(opts) {
  const {
    prefix = 'Char',
    headGroup = `${prefix}_HeadGroup`,
    neckBase = [0, 1.44, 0.0],
    headCenter = [0, 1.60, 0.02],
    scale = 1.0,
    female = false,
    elfEars = false,
    expression = 'stern', // 'stern' | 'smirk' | 'smile' | 'fierce'
    skinMat,
    eyeMat,
    browMat,
    lipTintMat = null,
    tilt = [0, 0, 0],
  } = opts;

  const S = scale;
  const [hx, hy, hz] = headCenter;
  const piv = [...neckBase];
  const out = [];

  // 1a. Graceful Anatomical Neck (rises cleanly from collar into skull base)
  const neck = buildLoft({
    name: `${prefix}_Neck`,
    pts: [
      v3(neckBase[0], neckBase[1] - 0.025 * S, neckBase[2] - 0.006 * S),
      v3((neckBase[0] + hx) * 0.5, (neckBase[1] + hy - 0.045 * S) * 0.5, (neckBase[2] + hz) * 0.5 - 0.008 * S),
      v3(hx, hy - 0.032 * S, hz - 0.012 * S),
    ],
    steps: 16, radial: 24, taperCaps: false, refUp: v3(0, 0, 1),
    profile: (t, a) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      const baseFlare = Math.pow(1 - t, 2.0) * 0.010 * S;
      const rx = (female ? 0.034 : 0.041) * S + baseFlare;
      const rz = (female ? 0.036 : 0.043) * S + baseFlare * 0.85;
      const scm = Math.exp(-Math.pow((Math.abs(a - Math.PI * 0.5) - 0.60) / 0.24, 2)) * 0.0032 * S * (1 - t * 0.45);
      return [ca * (rx + scm), sa * (rz + scm)];
    },
  });
  neck.materialHint = skinMat;
  out.push(neck);

  // 1b. Chiseled Takahashi Cranium & Jawline (full cheekbones, crisp gonial angle at mouth level -> sharp V-chin)
  const rx = (female ? 0.081 : 0.086) * S;
  const ry = (female ? 0.102 : 0.106) * S;
  const rz = (female ? 0.090 : 0.095) * S;

  const skull = buildSculptSphere({
    name: `${prefix}_Face`,
    rx, ry, rz,
    cx: hx, cy: hy, cz: hz,
    segsU: 60, segsV: 48,
    frontCenterUV: true,
    deform: (x, y, z, u, v, phi, theta) => {
      const yn = y / ry; // +1 top crown, -1 chin tip
      const absTh = Math.abs(theta);
      const frontMask = smoothstep(1.38, 0.0, absTh);

      // Hold clean cheekbone & jaw angle down to mouth level, then taper crisply to anime V-chin!
      if (yn < 0.10) {
        const k = clamp01((0.10 - yn) / 1.10);
        const jawNarrow = (female ? 0.52 : 0.46) * Math.pow(k, 1.85);
        x *= Math.max(0.24, 1 - jawNarrow);
        if (z > 0) {
          const chinProj = Math.exp(-Math.pow((yn + 0.88) / 0.18, 2)) * 0.07;
          z *= (1 - 0.06 * Math.pow(k, 1.6) + chinProj);
        } else {
          z *= (1 - 0.34 * Math.pow(k, 1.2));
        }
      }

      // Supraorbital brow ridge + clean eye socket recess
      const brow = Math.exp(-Math.pow((yn - 0.13) / 0.065, 2)) * Math.exp(-Math.pow((absTh - 0.30) / 0.24, 2)) * frontMask;
      z += brow * (female ? 0.005 : 0.010) * S;

      const socket = Math.exp(-Math.pow((yn - 0.01) / 0.10, 2)) * Math.exp(-Math.pow((absTh - 0.31) / 0.17, 2)) * frontMask;
      z -= socket * 0.012 * S;

      // Crisp 3D anime-realistic nose bridge & pointed nose tip (centered at theta=0)
      const noseW = Math.exp(-Math.pow(theta / 0.085, 2)) * frontMask;
      const bridgeProfile = smoothstep(0.16, -0.20, yn) * (1 - smoothstep(-0.20, -0.29, yn));
      const tipPoint = Math.exp(-Math.pow((yn + 0.20) / 0.055, 2)) * Math.exp(-Math.pow(theta / 0.075, 2)) * frontMask;
      z += (noseW * bridgeProfile * (female ? 0.015 : 0.019) + tipPoint * 0.008) * S;

      // Clean subtle lips & mentolabial fold (no lumpy swelling!)
      const mouthW = Math.exp(-Math.pow(theta / 0.19, 2)) * frontMask;
      const my = yn + 0.48;
      const upperLip = Math.exp(-Math.pow((my - 0.024) / 0.024, 2)) * mouthW;
      const seam = Math.exp(-Math.pow(my / 0.012, 2)) * mouthW;
      const lowerLip = Math.exp(-Math.pow((my + 0.030) / 0.026, 2)) * mouthW;
      z += (upperLip * 0.0042 - seam * 0.0045 + lowerLip * 0.0038) * S;

      return [x, y, z];
    },
  });
  skull.materialHint = skinMat;
  out.push(skull);

  // 1c. Crisp 3D Mouth Expression Line (gives unmistakable anime expression in macro & mid-shot!)
  const smileTilt = expression === 'smile' ? 0.004 : (expression === 'smirk' ? 0.0035 : -0.002);
  const mouthLine = buildLoft({
    name: `${prefix}_MouthLine`,
    pts: [
      v3(hx - 0.015 * S, hy - (0.051 - (expression === 'smile' ? 0.003 : 0)) * S, hz + rz * 0.90),
      v3(hx, hy - 0.052 * S, hz + rz * 0.945),
      v3(hx + 0.015 * S, hy - (0.051 - smileTilt) * S, hz + rz * 0.90),
    ],
    steps: 10, radial: 8, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (t, a) => {
      const env = Math.sin(Math.max(0.08, Math.min(0.92, t)) * Math.PI);
      return [Math.cos(a) * 0.0016 * S * env, Math.sin(a) * 0.0014 * S * env];
    },
  });
  mouthLine.materialHint = lipTintMat ?? browMat;
  out.push(mouthLine);

  // 1d. Sharp Almond 3D Eyeballs + Crisp Upper Lash Wing + Sword Eyebrows
  const eyeX = (female ? 0.028 : 0.029) * S;
  const eyeY = hy + (female ? -0.002 : 0.002) * S;
  const eyeZ = hz + rz * 0.855;
  const eyeRx = (female ? 0.0175 : 0.0165) * S;
  const eyeRy = (female ? 0.0165 : 0.0120) * S;

  for (const side of [-1, 1]) {
    const eye = buildSculptSphere({
      name: `${prefix}_Eye_${side > 0 ? 'L' : 'R'}`,
      rx: eyeRx, ry: eyeRy, rz: 0.013 * S,
      cx: hx + side * eyeX, cy: eyeY, cz: eyeZ,
      segsU: 28, segsV: 22,
      frontCenterUV: true,
    });
    eye.transform((x, y, z) => rotXYZ([x, y, z], 0, side * 0.12, 0, [hx + side * eyeX, eyeY, eyeZ]));
    eye.materialHint = { ...eyeMat, clampUV: true };
    out.push(eye);

    const lash = buildHairBlade({
      name: `${prefix}_Eyelash_${side > 0 ? 'L' : 'R'}`,
      pts: [
        v3(hx + side * (eyeX - eyeRx * 0.88), eyeY - eyeRy * 0.12, eyeZ + 0.007 * S),
        v3(hx + side * (eyeX - eyeRx * 0.15), eyeY + eyeRy * 0.72, eyeZ + 0.012 * S),
        v3(hx + side * (eyeX + eyeRx * 0.65), eyeY + eyeRy * 0.58, eyeZ + 0.009 * S),
        v3(hx + side * (eyeX + eyeRx * 1.18), eyeY + eyeRy * (female ? 0.35 : 0.18), eyeZ + 0.002 * S),
      ],
      steps: 14, width: (female ? 0.0046 : 0.0038) * S, thickness: 0.0032 * S, flutes: 1, rootTaper: 0.35, refUp: v3(0, 1, 0),
    });
    lash.materialHint = browMat;
    out.push(lash);

    const browInY = expression === 'smile' ? 0.021 : (expression === 'fierce' ? 0.011 : 0.014);
    const browOutY = expression === 'smile' ? 0.023 : (expression === 'fierce' ? 0.029 : 0.025);
    const brow = buildHairBlade({
      name: `${prefix}_Brow_${side > 0 ? 'L' : 'R'}`,
      pts: [
        v3(hx + side * 0.011 * S, eyeY + browInY * S, eyeZ + 0.013 * S),
        v3(hx + side * 0.030 * S, eyeY + ((browInY + browOutY) * 0.55) * S, eyeZ + 0.012 * S),
        v3(hx + side * 0.052 * S, eyeY + browOutY * S, eyeZ + 0.001 * S),
      ],
      steps: 12, width: (female ? 0.0038 : 0.0055) * S, thickness: 0.0038 * S, flutes: 1, rootTaper: 0.45, refUp: v3(0, 0, 1),
    });
    brow.materialHint = browMat;
    out.push(brow);

    if (elfEars) {
      const ear = buildLoft({
        name: `${prefix}_Ear_${side > 0 ? 'L' : 'R'}`,
        pts: [
          v3(hx + side * (rx * 0.90), hy - 0.010 * S, hz - 0.005 * S),
          v3(hx + side * (rx * 1.48), hy + 0.020 * S, hz - 0.028 * S),
          v3(hx + side * (rx * 2.15), hy + 0.056 * S, hz - 0.062 * S),
        ],
        steps: 14, radial: 14, taperCaps: true, refUp: v3(0, 1, 0),
        profile: (t, a) => {
          const env = Math.pow(Math.max(0.04, 1 - t * 0.94), 0.78);
          return [Math.cos(a) * 0.016 * S * env, Math.sin(a) * 0.008 * S * env];
        },
      });
      ear.materialHint = skinMat;
      out.push(ear);
    } else {
      const ear = buildSculptSphere({
        name: `${prefix}_Ear_${side > 0 ? 'L' : 'R'}`,
        rx: 0.010 * S, ry: 0.023 * S, rz: 0.015 * S,
        cx: hx + side * (rx * 0.95), cy: hy - 0.006 * S, cz: hz - 0.008 * S,
        segsU: 14, segsV: 12,
      });
      ear.materialHint = skinMat;
      out.push(ear);
    }
  }

  for (const p of out) {
    if (tilt[0] || tilt[1] || tilt[2]) {
      p.transform((x, y, z) => rotXYZ([x, y, z], tilt[0], tilt[1], tilt[2], piv));
    }
    p.inGroup(headGroup, piv);
  }
  return out;
}

/**
 * 2. Anatomical Torso + Integrated Hip/Pelvis Base + True Clavicular/Trapezius Slope into Neck!
 *    (Eliminates top bowling-ball shoulder humps AND groin gaps completely!)
 */
export function buildAnatomicalTorso(opts) {
  const {
    name = 'Torso',
    pelvisY = 0.84,   // bottom of pelvis/crotch
    chestY = 1.44,    // base of neck / collar ring!
    shoulderWidth = 0.20,
    waistWidth = 0.122,
    hipWidth = 0.148,
    chestDepth = 0.112,
    neckRadius = 0.050,
    female = false,
    muscular = 0.5,
    leanFwd = 0.015,
    mat,
  } = opts;

  const H = chestY - pelvisY;
  const torso = buildLoft({
    name,
    pts: [
      v3(0, pelvisY, -0.006),
      v3(0, pelvisY + H * 0.18, 0.0),
      v3(0, pelvisY + H * 0.42, leanFwd * 0.40),
      v3(0, pelvisY + H * 0.72, leanFwd * 0.82), // broad chest / pectoral level
      v3(0, pelvisY + H * 0.88, leanFwd * 0.95), // clavicle / deltoid peak
      v3(0, chestY, leanFwd * 0.80),             // clean trapezius taper into neck base!
    ],
    steps: 40,
    radial: 36,
    taperCaps: false, // flat compact cap hidden inside pelvis & neck — ZERO upward dome hump!
    refUp: v3(1, 0, 0),
    profile: (t, a) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      // Smooth anatomical silhouette from crotch -> hips -> waist -> broad chest/shoulders -> neck collar!
      let rx, rz;
      if (t < 0.16) {
        const k = smoothstep(0.0, 0.16, t);
        rx = 0.065 + (hipWidth - 0.065) * k;
        rz = chestDepth * (0.58 + 0.30 * k);
      } else if (t < 0.42) {
        const k = smoothstep(0.16, 0.42, t);
        rx = hipWidth + (waistWidth - hipWidth) * k;
        rz = chestDepth * (0.88 - 0.10 * k);
      } else if (t < 0.84) {
        const k = smoothstep(0.42, 0.84, t);
        rx = waistWidth + (shoulderWidth - waistWidth) * k;
        rz = chestDepth * (0.78 + 0.24 * Math.sin(k * Math.PI * 0.75));
      } else {
        // Clavicle/trapezius shoulder slope cleanly down to neckRadius at t=1.0!
        const k = smoothstep(0.84, 1.0, t);
        rx = shoulderWidth * (1 - k) + neckRadius * k;
        rz = chestDepth * 0.92 * (1 - k) + neckRadius * 1.04 * k;
      }

      let ox = Math.sign(ca) * Math.pow(Math.abs(ca), 0.80) * rx;
      let oz = Math.sign(sa) * Math.pow(Math.abs(sa), 0.84) * rz;

      // Female bust or Male pectoral plates (strictly below t=0.82 so shoulders stay crisp!)
      if (female && sa > 0.15) {
        const bustY = Math.exp(-Math.pow((t - 0.64) / 0.12, 2));
        const bustX = Math.exp(-Math.pow((Math.abs(ca) - 0.40) / 0.26, 2));
        oz += bustY * bustX * 0.040 * sa;
      } else if (muscular > 0 && sa > 0.15) {
        const pecY = Math.exp(-Math.pow((t - 0.68) / 0.11, 2));
        const cleft = Math.exp(-Math.pow(ca / 0.12, 2));
        const pecPlate = (1 - cleft * 0.60) * Math.exp(-Math.pow((Math.abs(ca) - 0.40) / 0.34, 2));
        oz += muscular * pecY * pecPlate * 0.018 * sa;
        if (t > 0.24 && t < 0.54 && Math.abs(ca) < 0.44) {
          const abRow = 0.5 + 0.5 * Math.cos(((t - 0.24) / 0.30) * Math.PI * 6);
          const linea = 1 - Math.exp(-Math.pow(ca / 0.08, 2)) * 0.72;
          oz += muscular * abRow * linea * 0.008 * sa;
        }
      }
      if (sa < -0.45) {
        const spine = Math.exp(-Math.pow(ca / 0.14, 2)) * Math.exp(-Math.pow((t - 0.55) / 0.28, 2));
        oz += spine * 0.008;
      }
      if (sa < -0.2 && t > 0.08 && t < 0.28) {
        const glute = Math.sin(((t - 0.08) / 0.20) * Math.PI) * Math.exp(-Math.pow((Math.abs(ca) - 0.38) / 0.30, 2));
        oz -= glute * (female ? 0.022 : 0.015);
      }
      return [ox, oz];
    },
  });
  torso.materialHint = mat;
  return torso;
}

/**
 * 3. Seamless Continuous Multi-Point Limb (Arm or Leg) — ZERO knee/elbow doll-joint seams!
 */
export function buildBentLimb(opts) {
  const {
    name = 'Limb',
    upperPts, // [root, midUpper, joint]
    lowerPts, // [joint, midLower, end]
    rRoot = 0.060,
    rMid = 0.048,
    rEnd = 0.035,
    muscular = 0.5,
    upperMat,
    lowerMat = null,
    groupName = null,
    groupPivot = null,
  } = opts;

  const toV = (q) => (q.x !== undefined ? q : v3(q[0], q[1], q[2]));

  // When upper & lower share material: loft ONE continuous 5-point anatomical spline!
  if (!lowerMat || lowerMat === upperMat) {
    const u0 = toV(upperPts[0]);
    const u1 = toV(upperPts[1]);
    const jt = toV(upperPts[upperPts.length - 1]);
    const l1 = toV(lowerPts[1]);
    const l2 = toV(lowerPts[lowerPts.length - 1]);
    const fullPts = [u0, u1, jt, l1, l2];

    const limb = buildLoft({
      name,
      pts: fullPts,
      steps: 36,
      radial: 24,
      taperCaps: true,
      refUp: v3(0, 0, 1),
      profile: (t, a) => {
        const ca = Math.cos(a), sa = Math.sin(a);
        const baseR = t < 0.5
          ? (rRoot * (1 - t * 2) + rMid * (t * 2))
          : (rMid * (1 - (t - 0.5) * 2) + rEnd * ((t - 0.5) * 2));
        // Deltoid/Quad swell + Forearm/Calf gastrocnemius swell + subtle smooth knee/elbow contour
        const upperSwell = Math.exp(-Math.pow((t - 0.22) / 0.16, 2)) * rRoot * (0.10 + 0.14 * muscular);
        const lowerSwell = Math.exp(-Math.pow((t - 0.66) / 0.14, 2)) * rMid * (0.10 + 0.14 * muscular);
        const rX = baseR + (upperSwell + lowerSwell) * 0.65;
        const rZ = baseR + (sa > 0 ? upperSwell * 1.1 : lowerSwell * 1.15);
        return [ca * rX, sa * rZ];
      },
    });
    limb.materialHint = upperMat;
    if (groupName) limb.inGroup(groupName, groupPivot ?? [u0.x, u0.y, u0.z]);
    return [limb];
  }

  // Distinct upper vs lower materials (e.g., short sleeve + bare forearm, thigh + armored greave):
  // Overlap cleanly across the joint so there is zero gap!
  const mkSeg = (segName, pts, r0, r1, isUpper, mat) => {
    const vPts = pts.map(toV);
    const p = buildLoft({
      name: segName,
      pts: vPts,
      steps: 22, radial: 24, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => {
        const ca = Math.cos(a), sa = Math.sin(a);
        const baseR = r0 * (1 - t) + r1 * t;
        const belly = Math.sin(t * Math.PI) * r0 * (0.08 + 0.12 * muscular);
        return [ca * (baseR + belly * 0.6), sa * (baseR + belly)];
      },
    });
    p.materialHint = mat;
    if (groupName) p.inGroup(groupName, groupPivot ?? [toV(upperPts[0]).x, toV(upperPts[0]).y, toV(upperPts[0]).z]);
    return p;
  };
  return [
    mkSeg(`${name}_Upper`, upperPts, rRoot, rMid, true, upperMat),
    mkSeg(`${name}_Lower`, lowerPts, rMid * 1.02, rEnd, false, lowerMat),
  ];
}

/**
 * 4. Articulated 5-Finger Hand
 */
export function buildHand(opts) {
  const {
    name = 'Hand',
    wrist = [0.28, 0.92, 0.12],
    side = 1,
    pose = 'grip',
    scale = 1.0,
    rot = [0, 0, 0],
    mat,
    groupName = null,
    groupPivot = null,
  } = opts;

  const S = scale;
  const hand = new MeshPart(name, mat);

  hand.merge(buildSculptSphere({
    rx: 0.019 * S, ry: 0.040 * S, rz: 0.034 * S,
    cx: 0, cy: -0.036 * S, cz: 0.003 * S,
    segsU: 18, segsV: 14,
  }));

  const fingerZ = [0.023, 0.008, -0.008, -0.022];
  const fingerLen = [0.052, 0.058, 0.054, 0.044];
  for (let f = 0; f < 4; f++) {
    const fz = fingerZ[f] * S;
    const fl = fingerLen[f] * S;
    const isStraight = pose === 'open' || (pose === 'point' && f === 0);
    const isClaw = pose === 'claw';
    const pts = isStraight
      ? [v3(0, -0.068 * S, fz), v3(-side * 0.004 * S, -0.068 * S - fl * 0.52, fz * 1.06), v3(-side * 0.008 * S, -0.068 * S - fl, fz * 1.12)]
      : isClaw
        ? [v3(0, -0.068 * S, fz), v3(-side * 0.022 * S, -0.068 * S - fl * 0.48, fz + 0.010 * S), v3(-side * 0.042 * S, -0.068 * S - fl * 0.72, fz + 0.018 * S)]
        : [v3(0.005 * side * S, -0.066 * S, fz), v3(-side * 0.022 * S, -0.088 * S, fz), v3(-side * 0.032 * S, -0.064 * S, fz)];
    hand.merge(buildLoft({
      pts, steps: 12, radial: 12, taperCaps: true, refUp: v3(0, 0, 1),
      profile: (t, a) => {
        const r = (0.0082 - 0.0024 * t) * S * (isClaw && t > 0.75 ? 0.5 : 1);
        return [Math.cos(a) * r, Math.sin(a) * r];
      },
    }));
  }

  const thumbPts = pose === 'open'
    ? [v3(-side * 0.005 * S, -0.026 * S, 0.028 * S), v3(-side * 0.016 * S, -0.052 * S, 0.048 * S), v3(-side * 0.024 * S, -0.076 * S, 0.062 * S)]
    : [v3(-side * 0.005 * S, -0.028 * S, 0.028 * S), v3(-side * 0.026 * S, -0.052 * S, 0.038 * S), v3(-side * 0.034 * S, -0.068 * S, 0.020 * S)];
  hand.merge(buildLoft({
    pts: thumbPts, steps: 10, radial: 12, taperCaps: true, refUp: v3(1, 0, 0),
    profile: (t, a) => {
      const r = (0.0098 - 0.0028 * t) * S;
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
  }));

  hand.transform((x, y, z) => {
    const r = rotXYZ([x, y, z], rot[0], rot[1], rot[2], [0, 0, 0]);
    return [r[0] + wrist[0], r[1] + wrist[1], r[2] + wrist[2]];
  });
  if (groupName) hand.inGroup(groupName, groupPivot ?? wrist);
  return hand;
}

/**
 * 5. Seamless Grounded Boot / Sabaton (solid heel counter + integrated welt outsole — ZERO heel air-gap!)
 */
export function buildHeroicBoot(opts) {
  const {
    name = 'Boot',
    anklePos = [0.14, 0.26, 0.0],
    toeDirYaw = 0.08,
    scale = 1.0,
    armored = false,
    cuffFlare = 0.014,
    mat,
  } = opts;

  const S = scale;
  const boot = new MeshPart(name, mat);

  // 5a. Thick Grounded Welt Outsole + Heel Block (flat bottom at Y=0!)
  const sole = buildLoft({
    pts: [
      v3(0, 0.020 * S, -0.082 * S),
      v3(0, 0.018 * S,  0.005 * S),
      v3(0, 0.016 * S,  0.105 * S),
      v3(0, 0.016 * S,  0.192 * S),
    ],
    steps: 24, radial: 24, taperCaps: true, refUp: v3(1, 0, 0),
    profile: (t, a) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      const waist = Math.exp(-Math.pow((t - 0.36) / 0.14, 2)) * 0.012 * S;
      const ball = Math.exp(-Math.pow((t - 0.68) / 0.22, 2)) * 0.013 * S;
      const tip = smoothstep(0.82, 1.0, t) * (armored ? 0.026 : 0.018) * S;
      const hw = 0.064 * S - waist + ball - tip;
      const arch = (sa < 0 && t > 0.24 && t < 0.50) ? Math.sin(((t - 0.24) / 0.26) * Math.PI) * 0.007 * S : 0;
      const ox = Math.sign(ca) * Math.pow(Math.abs(ca), 0.70) * hw;
      const oy = sa < 0 ? (-0.018 * S + arch) : Math.pow(sa, 0.78) * 0.022 * S;
      return [ox, oy];
    },
  });
  boot.merge(sole);

  // 5b. Solid Heel Counter seating upper shaft directly onto rear outsole (eliminates heel gap!)
  const heelCounter = buildSculptSphere({
    rx: 0.062 * S, ry: 0.068 * S, rz: 0.072 * S,
    cx: 0, cy: 0.068 * S, cz: -0.022 * S,
    segsU: 20, segsV: 16,
    deform: (x, y, z) => [x * 0.96, Math.max(-0.052 * S, y), z],
  });
  boot.merge(heelCounter);

  // 5c. Continuous Shaft -> Ankle -> Instep -> Toe Vamp seated deep into outsole!
  const shaftH = Math.max(0.16 * S, anklePos[1]);
  const upper = buildLoft({
    pts: [
      v3(0, shaftH, -0.010 * S),
      v3(0, shaftH * 0.58, -0.008 * S),
      v3(0, 0.082 * S, 0.016 * S),
      v3(0, 0.048 * S, 0.105 * S),
      v3(0, 0.032 * S, 0.184 * S),
    ],
    steps: 32, radial: 26, taperCaps: true, refUp: v3(1, 0, 0),
    profile: (t, a) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      if (t < 0.52) {
        const s = t / 0.52;
        const flare = (1 - smoothstep(0.0, 0.22, s)) * cuffFlare * S;
        const folds = armored ? 0 : Math.sin(s * Math.PI * 4) * Math.sin(s * Math.PI) * 0.005 * S;
        const ridge = (armored && sa > 0.5) ? Math.pow(sa, 4) * 0.008 * S : 0;
        return [ca * (0.064 * S - 0.006 * S * s + flare + folds), sa * (0.068 * S - 0.004 * S * s + flare + folds) + ridge];
      }
      const u = (t - 0.52) / 0.48;
      const hw = (0.062 + Math.sin(u * Math.PI * 0.8) * 0.009 - 0.018 * Math.pow(u, 2.0)) * S;
      const topH = (0.048 - 0.014 * u) * S + (armored && sa > 0.6 ? Math.pow(sa, 4) * 0.007 * S : 0);
      const botH = (0.034 - 0.012 * u) * S;
      return [Math.sign(ca) * Math.pow(Math.abs(ca), 0.72) * hw, sa >= 0 ? Math.pow(sa, 0.8) * topH : -Math.pow(-sa, 0.78) * botH];
    },
  });
  boot.merge(upper);

  boot.transform((x, y, z) => {
    const r = rotXYZ([x, y, z], 0, toeDirYaw, 0, [0, 0, 0]);
    return [r[0] + anklePos[0], Math.max(0, r[1]), r[2] + anklePos[2]];
  });
  if (armored) boot.splitCreases(55);
  return [boot];
}

/**
 * 6. Clawed Dragon / Fiend / Reptile Foot
 */
export function buildClawFoot(opts) {
  const {
    name = 'ClawFoot',
    anklePos = [0.22, 0.16, 0.06],
    yaw = 0.15,
    scale = 1.0,
    skinMat,
    clawMat,
  } = opts;
  const S = scale;
  const foot = new MeshPart(name, skinMat);
  const claws = new MeshPart(`${name}_Talons`, clawMat);

  foot.merge(buildSculptSphere({
    rx: 0.075 * S, ry: 0.048 * S, rz: 0.095 * S,
    cx: 0, cy: 0.048 * S, cz: 0.025 * S,
    segsU: 18, segsV: 14,
  }));

  const toes = [
    { ang: -0.44, len: 0.145 * S },
    { ang:  0.00, len: 0.170 * S },
    { ang:  0.44, len: 0.145 * S },
    { ang: Math.PI, len: 0.095 * S },
  ];
  for (const t of toes) {
    const sa = Math.sin(t.ang), ca = Math.cos(t.ang);
    foot.merge(buildLoft({
      pts: [
        v3(sa * 0.04 * S, 0.042 * S, 0.025 * S + ca * 0.04 * S),
        v3(sa * (0.04 * S + t.len * 0.55), 0.032 * S, 0.025 * S + ca * (0.04 * S + t.len * 0.55)),
        v3(sa * (0.04 * S + t.len), 0.020 * S, 0.025 * S + ca * (0.04 * S + t.len)),
      ],
      steps: 12, radial: 14, taperCaps: true, refUp: v3(0, 1, 0),
      profile: (u, a) => {
        const r = (0.030 - 0.010 * u) * S;
        return [Math.cos(a) * r, Math.sin(a) * r * 0.82];
      },
    }));

    const clawStart = [sa * (0.04 * S + t.len * 0.92), 0.024 * S, 0.025 * S + ca * (0.04 * S + t.len * 0.92)];
    const clawLen = 0.072 * S;
    claws.merge(buildLoft({
      pts: [
        v3(clawStart[0], clawStart[1], clawStart[2]),
        v3(clawStart[0] + sa * clawLen * 0.55, clawStart[1] + 0.006 * S, clawStart[2] + ca * clawLen * 0.55),
        v3(clawStart[0] + sa * clawLen, 0.004 * S, clawStart[2] + ca * clawLen),
      ],
      steps: 10, radial: 12, taperCaps: false, refUp: v3(0, 1, 0),
      profile: (u, a) => {
        const r = Math.max(0.002, (1 - u * 0.94)) * 0.018 * S;
        return [Math.cos(a) * r * 0.78, Math.sin(a) * r];
      },
    }));
  }

  for (const p of [foot, claws]) {
    p.transform((x, y, z) => {
      const r = rotXYZ([x, y, z], 0, yaw, 0, [0, 0, 0]);
      return [r[0] + anklePos[0], Math.max(0, r[1]), r[2] + anklePos[2]];
    });
  }
  return [foot, claws];
}

/**
 * 7. Curved Striated Horn / Tusk / Spike
 */
export function buildCurvedHorn(opts) {
  const {
    name = 'Horn',
    pts,
    rBase = 0.036,
    rTip = 0.0025,
    ridges = 0,
    mat,
    groupName = null,
    groupPivot = null,
  } = opts;
  const h = buildLoft({
    name,
    pts: pts.map(q => (q.x !== undefined ? q : v3(q[0], q[1], q[2]))),
    steps: 22,
    radial: 18,
    taperCaps: false,
    refUp: v3(0, 1, 0),
    profile: (t, a) => {
      const r = rBase * Math.pow(1 - t, 1.15) + rTip * t;
      const ringBump = ridges > 0 ? (1 + 0.06 * Math.sin(t * Math.PI * ridges * 2) * (1 - t)) : 1;
      return [Math.cos(a) * r * ringBump, Math.sin(a) * r * ringBump];
    },
  });
  h.materialHint = mat;
  if (groupName) h.inGroup(groupName, groupPivot ?? [pts[0][0] ?? pts[0].x, pts[0][1] ?? pts[0].y, pts[0][2] ?? pts[0].z]);
  return h;
}

/**
 * 8. Articulated Ribbed Dragon / Bat / Demon Wing
 */
export function buildRibbedWing(opts) {
  const {
    prefix = 'Dragon',
    root = [0.16, 1.55, -0.08],
    span = 1.45,
    chord = 0.92,
    sweepBack = 0.32,
    rise = 0.55,
    boneMat,
    membraneMat,
    groupName = `${prefix}_WingLGroup`,
  } = opts;

  const [rx, ry, rz] = root;
  const elbow = v3(rx + span * 0.26, ry + rise * 0.55, rz - sweepBack * 0.25);
  const wrist = v3(rx + span * 0.54, ry + rise * 0.95, rz - sweepBack * 0.18);
  const tipOuter = v3(rx + span * 1.00, ry + rise * 0.62, rz - sweepBack * 0.65);

  const bones = new MeshPart(`${prefix}_WingBones_L`, boneMat);
  bones.merge(buildLoft({
    pts: [v3(rx, ry, rz), elbow, wrist, tipOuter],
    steps: 26, radial: 16, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (t, a) => {
      const r = (0.040 * (1 - t * 0.72) + 0.008) * (span / 1.45);
      return [Math.cos(a) * r, Math.sin(a) * r];
    },
  }));

  bones.merge(buildCurvedHorn({
    pts: [wrist, wrist.add(v3(0.05 * span, 0.12 * span, 0.08 * span)), wrist.add(v3(0.08 * span, 0.20 * span, 0.14 * span))],
    rBase: 0.022 * (span / 1.45), rTip: 0.002, mat: boneMat,
  }));

  const fingerTips = [
    tipOuter,
    v3(rx + span * 0.88, ry + rise * 0.12, rz - sweepBack * 0.85),
    v3(rx + span * 0.64, ry - chord * 0.34, rz - sweepBack * 0.92),
    v3(rx + span * 0.36, ry - chord * 0.48, rz - sweepBack * 0.76),
    v3(rx + span * 0.10, ry - chord * 0.36, rz - sweepBack * 0.32),
  ];

  for (let i = 1; i < 4; i++) {
    const ft = fingerTips[i];
    const mid = wrist.mul(0.45).add(ft.mul(0.55)).add(v3(0, 0.04 * chord, 0.04 * sweepBack));
    bones.merge(buildLoft({
      pts: [wrist, mid, ft],
      steps: 16, radial: 12, taperCaps: false, refUp: v3(0, 1, 0),
      profile: (t, a) => {
        const r = Math.max(0.003, (1 - t * 0.88)) * 0.018 * (span / 1.45);
        return [Math.cos(a) * r, Math.sin(a) * r];
      },
    }));
  }

  const membrane = buildSculptSheet({
    name: `${prefix}_WingMembrane_L`,
    segsU: 36,
    segsV: 22,
    evalPt: (u, v) => {
      let topP;
      if (u < 0.28) {
        const k = u / 0.28;
        topP = v3(rx, ry, rz).mul(1 - k).add(elbow.mul(k));
      } else if (u < 0.58) {
        const k = (u - 0.28) / 0.30;
        topP = elbow.mul(1 - k).add(wrist.mul(k));
      } else {
        const k = (u - 0.58) / 0.42;
        topP = wrist.mul(1 - k).add(tipOuter.mul(k));
      }
      const segF = (1 - u) * 4;
      const idx = Math.min(3, Math.floor(segF));
      const frac = segF - idx;
      const pA = fingerTips[idx], pB = fingerTips[idx + 1];
      const scallopArch = Math.sin(frac * Math.PI) * 0.14 * chord;
      const botP = pA.mul(1 - frac).add(pB.mul(frac)).add(v3(0, scallopArch, 0.03 * chord));
      const billow = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.08 * chord;
      return topP.mul(1 - v).add(botP.mul(v)).add(v3(0, 0, billow));
    },
    thickFn: (u, v) => {
      const th = (0.008 + 0.006 * (1 - v)) * (span / 1.45);
      return [th, th];
    },
  });
  membrane.materialHint = membraneMat;

  bones.inGroup(groupName, root);
  membrane.inGroup(groupName, root);
  return [bones, membrane];
}

/**
 * 9. Flowing Multi-Pleated Cape / Cloak
 */
export function buildFlowingCape(opts) {
  const {
    name = 'Cape',
    neckY = 1.44,
    bottomY = 0.26,
    topHalfW = 0.20,
    botHalfW = 0.52,
    topZ = -0.09,
    botZ = -0.36,
    pleats = 5,
    billow = 0.06,
    tattered = false,
    mat,
  } = opts;

  const cape = buildSculptSheet({
    name,
    segsU: 44,
    segsV: 28,
    evalPt: (u, v) => {
      const s = (u - 0.5) * 2;
      const hw = topHalfW * (1 - v) + botHalfW * Math.pow(v, 0.85);
      const wrapZ = (1 - Math.cos(s * Math.PI * 0.46)) * (0.09 * (1 - v * 0.5));
      const pleatWave = Math.sin(u * Math.PI * pleats * 2) * (0.010 + 0.030 * v);
      const tat = tattered ? Math.abs(Math.sin(u * Math.PI * 7)) * 0.09 * smoothstep(0.75, 1.0, v) : 0;
      const y = neckY * (1 - v) + (bottomY + tat) * v + Math.pow(Math.abs(s), 2) * 0.04 * v;
      const z = topZ * (1 - v) + botZ * v + wrapZ - Math.sin(v * Math.PI * 0.85) * billow + pleatWave;
      return v3(s * hw, y, z);
    },
    thickFn: (u, v) => {
      const th = 0.009 + 0.005 * (1 - v);
      return [th, th];
    },
  });
  cape.materialHint = mat;
  return cape;
}

/**
 * 10. Iconic Battle City KaibaCorp Duel Disk
 */
export function buildDuelDisk(opts) {
  const {
    prefix = 'Duelist',
    mount = [0.28, 1.04, 0.16],
    yaw = -0.45,
    pitch = 0.18,
    roll = -0.15,
    scale = 1.0,
    bodyMat,
    trimMat,
    orbMat,
    glowMat,
    groupName = null,
  } = opts;

  const S = scale;
  const body = new MeshPart(`${prefix}_DuelDiskBody`, bodyMat);
  const trim = new MeshPart(`${prefix}_DuelDiskTrim`, trimMat);
  const orb = new MeshPart(`${prefix}_DuelDiskOrb`, orbMat);
  const glow = new MeshPart(`${prefix}_DuelDiskZones`, glowMat);

  body.merge(buildLoft({
    pts: [v3(-0.08 * S, -0.02 * S, -0.04 * S), v3(0, 0, 0), v3(0.06 * S, 0.01 * S, 0.04 * S)],
    steps: 12, radial: 16, taperCaps: true, refUp: v3(0, 1, 0),
    profile: (t, a) => [Math.cos(a) * 0.056 * S, Math.sin(a) * 0.040 * S],
  }));

  orb.merge(buildSculptSphere({
    rx: 0.050 * S, ry: 0.036 * S, rz: 0.050 * S,
    cx: -0.02 * S, cy: 0.032 * S, cz: 0.0,
    segsU: 20, segsV: 14,
  }));

  const bladeContour = [
    [-0.28 * S, -0.045 * S],
    [-0.12 * S, -0.068 * S],
    [ 0.12 * S, -0.065 * S],
    [ 0.34 * S, -0.015 * S],
    [ 0.38 * S,  0.035 * S],
    [ 0.16 * S,  0.072 * S],
    [-0.10 * S,  0.068 * S],
    [-0.31 * S,  0.022 * S],
  ];
  body.merge(buildCurvedPlate({
    contour: bladeContour,
    thickness: 0.024 * S,
    bevel: 0.006 * S,
    interiorRings: 3,
    mapSurface: (x, z, yOff) => {
      const arch = -Math.pow(x / (0.38 * S), 2) * 0.022 * S;
      return [x + 0.04 * S, 0.018 * S + yOff + arch, z + 0.065 * S];
    },
  }));

  for (let i = 0; i < 5; i++) {
    const zx = (-0.21 + i * 0.115) * S;
    const zz = (0.065 + (2 - Math.abs(i - 2)) * 0.010) * S;
    trim.merge(buildSculptSphere({
      rx: 0.044 * S, ry: 0.009 * S, rz: 0.054 * S,
      cx: zx, cy: 0.032 * S, cz: zz,
      segsU: 14, segsV: 10,
      deform: (x, y, z) => [Math.sign(x) * Math.pow(Math.abs(x / (0.044 * S)), 0.35) * 0.044 * S, y, Math.sign(z) * Math.pow(Math.abs(z / (0.054 * S)), 0.35) * 0.054 * S],
    }));
    glow.merge(buildSculptSphere({
      rx: 0.036 * S, ry: 0.007 * S, rz: 0.044 * S,
      cx: zx, cy: 0.036 * S, cz: zz,
      segsU: 12, segsV: 8,
      deform: (x, y, z) => [Math.sign(x) * Math.pow(Math.abs(x / (0.036 * S)), 0.35) * 0.036 * S, y, Math.sign(z) * Math.pow(Math.abs(z / (0.044 * S)), 0.35) * 0.044 * S],
    }));
  }

  body.splitCreases(52);
  trim.splitCreases(52);

  const parts = [body, trim, orb, glow];
  for (const p of parts) {
    p.transform((x, y, z) => {
      const r = rotXYZ([x, y, z], pitch, yaw, roll, [0, 0, 0]);
      return [r[0] + mount[0], r[1] + mount[1], r[2] + mount[2]];
    });
    if (groupName) p.inGroup(groupName, mount);
  }
  return parts;
}
