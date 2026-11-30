// ============================================================
// Big Shield Gardna — Official Card Art Winged Demon Shield (v5)
//  - Satin-burnished cast-bronze winged frame with crisp inner stepped bezel
//  - Deep matte obsidian recess + sleek royal-purple demon skull visor with central keel
//  - Nested silver-violet bevel + glowing crimson-magenta boomerang eye prisms (< and >)
//  - Sleek 3D domed/faceted silver-violet V-brow crest & 6 flush beveled gill plates
//  - 7 forged brass-gold domed rivets + dark-steel rear frame & leather-wrapped grips
// ============================================================
import {
  MeshPart, v3, srgb, buildCurvedPlate, buildLoft, buildSculptSphere,
} from './mesh-kit.mjs';

export function mapShield(u, v, zOff = 0) {
  const maxU = 1.08;
  const un = u / maxU;
  const vn = (v - 0.86) / 0.86;
  const zBase = 0.62 - 0.35 * un * un + 0.044 * (1 - vn * vn) - 0.052 * vn;
  const dZdU = -(0.70 * u) / (maxU * maxU);
  const dZdV = -(0.088 * vn) / 0.86 - 0.052 / 0.86;
  let nx = -dZdU, ny = -dZdV, nz = 1.0;
  const nl = Math.hypot(nx, ny, nz) || 1;
  nx /= nl; ny /= nl; nz /= nl;
  return [u + nx * zOff, v + ny * zOff, zBase + nz * zOff];
}

function makeArmorContour(rightPts, sub = 4) {
  const expanded = [];
  for (let i = 0; i < rightPts.length; i++) {
    expanded.push([rightPts[i][0], rightPts[i][1]]);
    if (rightPts[i][2] && i > 0 && i < rightPts.length - 1) {
      expanded.push([rightPts[i][0], rightPts[i][1]]);
    }
  }
  const half = [];
  for (let i = 0; i < expanded.length - 1; i++) {
    const p0 = expanded[Math.max(0, i - 1)];
    const p1 = expanded[i];
    const p2 = expanded[i + 1];
    const p3 = expanded[Math.min(expanded.length - 1, i + 2)];
    if (Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) < 1e-5) continue;
    for (let s = 0; s < sub; s++) {
      const t = s / sub;
      const t2 = t * t, t3 = t2 * t;
      const fx = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const fy = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      half.push([Math.max(0, fx), fy]);
    }
  }
  const last = expanded[expanded.length - 1];
  half.push([0, last[1]]);
  half[0][0] = 0;

  const full = [...half];
  for (let i = half.length - 2; i >= 1; i--) {
    full.push([-half[i][0], half[i][1]]);
  }
  return full;
}

function subdividePolyLinear(pts, segsPerEdge = 4) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    for (let s = 0; s < segsPerEdge; s++) {
      const t = s / segsPerEdge;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

function buildKeelDemonMask(rightOutline, uvBounds) {
  const part = new MeshPart('Shield_PurpleCrest');
  const right = [];
  for (let i = 0; i < rightOutline.length - 1; i++) {
    const a = rightOutline[i], b = rightOutline[i + 1];
    const steps = a[2] || b[2] ? 4 : 5;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      right.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  right.push([0, rightOutline[rightOutline.length - 1][1]]);
  right[0][0] = 0;

  const M = right.length - 1;
  const colsHalf = 8;
  const yBot = right[0][1];
  const yTop = right[M][1];

  const uvOf = (u, v) => [
    (u - uvBounds.minX) / (uvBounds.maxX - uvBounds.minX),
    (v - uvBounds.minY) / (uvBounds.maxY - uvBounds.minY),
  ];

  const frontGrid = [];
  const bevelGrid = [];
  const baseGrid = [];

  for (let r = 0; r <= M; r++) {
    const fRow = [], bRow = [], sRow = [];
    const rx = right[r][0];
    const ry = right[r][1];
    const spineY = yBot + (yTop - yBot) * (r / M);

    for (let c = -colsHalf; c <= colsHalf; c++) {
      const frac = Math.abs(c) / colsHalf;
      const sgn = c < 0 ? -1 : c > 0 ? 1 : 0;
      const u = sgn * rx * frac;
      const v = spineY + (ry - spineY) * Math.pow(frac, 1.15);

      const vSpan = Math.sin(Math.min(1, Math.max(0, r / M)) * Math.PI);
      const widthFade = Math.min(1, rx / 0.12);
      const keelHeight = 0.036 * widthFade * (1 - Math.pow(frac, 0.92)) * (0.25 + 0.75 * vSpan);
      const [fx, fy, fz] = mapShield(u * 0.965, v, 0.078 + keelHeight);
      const [uvU, uvV] = uvOf(u, v);
      fRow.push(part.addVert(fx, fy, fz, uvU, uvV));

      if (Math.abs(c) === colsHalf) {
        const [bx, by, bz] = mapShield(u, v, 0.068);
        const [sx, sy, sz] = mapShield(u * 1.01, v, 0.045);
        bRow.push(part.addVert(bx, by, bz, uvU, uvV));
        sRow.push(part.addVert(sx, sy, sz, uvU, uvV));
      }
    }
    frontGrid.push(fRow);
    bevelGrid.push(bRow);
    baseGrid.push(sRow);
  }

  const W = colsHalf * 2;
  for (let r = 0; r < M; r++) {
    for (let j = 0; j < W; j++) {
      part.addQuad(frontGrid[r][j], frontGrid[r][j + 1], frontGrid[r + 1][j + 1], frontGrid[r + 1][j]);
    }
    part.addQuad(frontGrid[r][W], bevelGrid[r][1], bevelGrid[r + 1][1], frontGrid[r + 1][W]);
    part.addQuad(bevelGrid[r][1], baseGrid[r][1], baseGrid[r + 1][1], bevelGrid[r + 1][1]);
    part.addQuad(frontGrid[r + 1][0], bevelGrid[r + 1][0], bevelGrid[r][0], frontGrid[r][0]);
    part.addQuad(bevelGrid[r + 1][0], baseGrid[r + 1][0], baseGrid[r][0], bevelGrid[r][0]);
  }
  const [cx, cy, cz] = mapShield(0, 0.76, 0.045);
  const backCenter = part.addVert(cx, cy, cz, 0.5, 0.5);
  for (let r = 0; r < M; r++) {
    part.addTri(backCenter, baseGrid[r + 1][1], baseGrid[r][1]);
    part.addTri(backCenter, baseGrid[r][0], baseGrid[r + 1][0]);
  }

  return part.ensureOutward().splitCreases(32);
}

export function buildBigShieldParts(texSuites = {}) {
  const uvBox = { minX: -1.12, maxX: 1.12, minY: 0.04, maxY: 1.78 };

  // 1. Cast-Bronze Winged Shield Frame + Crisp Stepped Inner Rim (`art_65240384.jpg`)
  const outerRight = [
    [0.00, 0.05, true],
    [0.24, 0.23, false],
    [0.47, 0.48, false],
    [0.69, 0.80, false],
    [0.89, 1.18, false],
    [1.04, 1.56, false],
    [1.09, 1.75, true],
    [0.82, 1.63, false],
    [0.52, 1.50, false],
    [0.24, 1.40, false],
    [0.00, 1.35, true],
  ];
  const bronzeFrame = buildCurvedPlate({
    name: 'Shield_BronzeFrame',
    contour: makeArmorContour(outerRight, 4),
    thickness: 0.092,
    bevel: 0.022,
    bevelSteps: 2,
    interiorRings: 6,
    centerXY: [0, 0.88],
    mapSurface: mapShield,
    uvBounds: uvBox,
  });

  const bezelOuterRight = [
    [0.00, 0.18, true],
    [0.21, 0.35, false],
    [0.43, 0.59, false],
    [0.62, 0.88, false],
    [0.79, 1.21, false],
    [0.93, 1.54, true],
    [0.66, 1.42, false],
    [0.34, 1.30, false],
    [0.00, 1.24, true],
  ];
  const bezelPts = makeArmorContour(bezelOuterRight, 3);
  bezelPts.push(bezelPts[0]);
  bronzeFrame.merge(buildLoft({
    name: 'Shield_SteppedBezel',
    pts: bezelPts.map(([u, v]) => v3(...mapShield(u, v, 0.046))),
    steps: 80,
    radial: 6,
    refUp: v3(0, 0, 1),
    capStart: false,
    capEnd: false,
    profile: (t, a) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      return [Math.sign(ca) * Math.pow(Math.abs(ca), 0.55) * 0.014, Math.sign(sa) * Math.pow(Math.abs(sa), 0.55) * 0.018];
    },
  }).ensureOutward());
  bronzeFrame.splitCreases(44);

  bronzeFrame.materialHint = {
    name: 'Mat_BronzeArmor',
    color: [1.0, 1.0, 1.0, 1],
    metallic: 1.0,
    roughness: 1.0,
    texturePath: texSuites.bronze?.albedo,
    normalTexturePath: texSuites.bronze?.normal,
    metallicRoughnessTexturePath: texSuites.bronze?.orm,
    occlusionTexturePath: texSuites.bronze?.orm,
  };

  // 2. Deep Matte Obsidian Recessed Field
  const blackRight = [
    [0.00, 0.21, true],
    [0.19, 0.37, false],
    [0.40, 0.60, false],
    [0.59, 0.88, false],
    [0.75, 1.20, false],
    [0.88, 1.49, true],
    [0.62, 1.38, false],
    [0.32, 1.27, false],
    [0.00, 1.21, true],
  ];
  const blackInlay = buildCurvedPlate({
    name: 'Shield_BlackInlay',
    contour: makeArmorContour(blackRight, 4),
    thickness: 0.030,
    bevel: 0.008,
    bevelSteps: 1,
    interiorRings: 5,
    centerXY: [0, 0.86],
    mapSurface: (u, v, z) => mapShield(u, v, z + 0.044),
    uvBounds: uvBox,
  });

  // 3. Faceted Royal-Purple Demon Skull Visor (`art_65240384.jpg` & `broken_blocker.jpg`)
  const purpleRightOutline = [
    [0.00, 0.25, true],
    [0.13, 0.39, true],
    [0.21, 0.38, true],
    [0.33, 0.56, false],
    [0.40, 0.78, false],
    [0.42, 0.88, true],
    [0.33, 0.94, true],
    [0.54, 1.10, false],
    [0.74, 1.38, true],
    [0.46, 1.23, false],
    [0.22, 1.11, false],
    [0.00, 1.03, true],
  ];
  const purpleCrest = buildKeelDemonMask(
    purpleRightOutline,
    { minX: -0.76, maxX: 0.76, minY: 0.23, maxY: 1.40 },
  );
  purpleCrest.materialHint = {
    name: 'Mat_ShieldPurple',
    color: [1.0, 1.0, 1.0, 1],
    metallic: 1.0,
    roughness: 1.0,
    texturePath: texSuites.purple?.albedo,
    normalTexturePath: texSuites.purple?.normal,
    metallicRoughnessTexturePath: texSuites.purple?.orm,
    occlusionTexturePath: texSuites.purple?.orm,
  };

  const visorZ = (u, v) => {
    const ax = Math.min(1, Math.abs(u) / 0.44);
    const vSpan = Math.sin(Math.min(1, Math.max(0, (v - 0.25) / 1.10)) * Math.PI);
    return 0.078 + 0.036 * (1 - Math.pow(ax, 0.88)) * (0.28 + 0.72 * vSpan);
  };

  // 4A & 4B. Official Card Art Two-Tone Boomerang Eyes + Silver-Violet Brow Crest & 6 Beveled Gill Plates!
  // Look closely at `art_65240384.jpg`: each `<` / `>` eye has a sleek metallic silver-violet outer bevel
  // housing a deep glowing crimson-magenta core!
  const eyeCrest = new MeshPart('Shield_EyeGlow');
  eyeCrest.materialHint = {
    name: 'Mat_ShieldEyeCrimson',
    color: srgb(0.86, 0.06, 0.34, 1),
    metallic: 0.48,
    roughness: 0.16,
    emissive: srgb(0.68, 0.04, 0.24, null),
  };

  const emblem = new MeshPart('Shield_EmblemGlow');
  emblem.materialHint = {
    name: 'Mat_ShieldVioletGlow',
    color: srgb(0.78, 0.66, 0.94, 1),
    metallic: 0.78,
    roughness: 0.18,
    emissive: srgb(0.24, 0.12, 0.42, null),
  };

  for (const s of [-1, 1]) {
    const baseEye = [
      [0.34, 1.13],
      [0.64, 1.30],
      [0.45, 1.02],
      [0.44, 1.07],
      [0.54, 1.20],
      [0.37, 1.11],
    ];
    const orientPoly = (poly, scale = 1.0, cx = 0.49, cy = 1.16) => {
      const pts = poly.map(([px, py]) => [s * (cx + (px - cx) * scale), cy + (py - cy) * scale]);
      if (s < 0) pts.reverse();
      return subdividePolyLinear(pts, 3);
    };

    // Metallic silver-violet outer eye bevel (`art_65240384.jpg`!)
    emblem.merge(buildCurvedPlate({
      contour: orientPoly(baseEye, 1.10),
      thickness: 0.016,
      bevel: 0.005,
      bevelSteps: 1,
      interiorRings: 2,
      centerXY: [s * 0.50, 1.16],
      mapSurface: (u, v, z) => mapShield(u, v, visorZ(u, v) + 0.007 + z),
      uvBounds: uvBox,
    }));

    // Deep glowing crimson-magenta inner eye crystal
    eyeCrest.merge(buildCurvedPlate({
      contour: orientPoly(baseEye, 0.88),
      thickness: 0.020,
      bevel: 0.005,
      bevelSteps: 1,
      interiorRings: 2,
      centerXY: [s * 0.50, 1.16],
      mapSurface: (u, v, z) => mapShield(u, v, visorZ(u, v) + 0.013 + z),
      uvBounds: uvBox,
    }));
  }
  eyeCrest.splitCreases(38);

  // Sleek 3D domed/faceted silver-violet V-brow crescent (`art_65240384.jpg`)
  const browRight = [
    [0.00, 0.865, true],
    [0.14, 0.935, false],
    [0.29, 1.068, true],
    [0.14, 1.000, false],
    [0.00, 0.958, true],
  ];
  emblem.merge(buildCurvedPlate({
    contour: makeArmorContour(browRight, 3),
    thickness: 0.024,
    bevel: 0.008,
    bevelSteps: 2,
    interiorRings: 3,
    centerXY: [0, 0.94],
    mapSurface: (u, v, z) => {
      const peak = 0.014 * (1 - Math.min(1, Math.abs(u) / 0.29));
      return mapShield(u, v, visorZ(u, v) + 0.011 + peak + z);
    },
    uvBounds: uvBox,
  }));

  // Six flush beveled metallic-lavender gill plates (`art_65240384.jpg` — clean flush fit without clunky black boxes!)
  const gillRows = [
    { yIn: 0.75, yOut: 0.80, xIn: 0.095, xOut: 0.252, hh: 0.024 },
    { yIn: 0.62, yOut: 0.67, xIn: 0.088, xOut: 0.232, hh: 0.023 },
    { yIn: 0.49, yOut: 0.53, xIn: 0.080, xOut: 0.202, hh: 0.021 },
  ];
  for (const row of gillRows) {
    for (const s of [-1, 1]) {
      const pts = [
        [s * row.xIn, row.yIn - row.hh],
        [s * row.xOut, row.yOut - row.hh * 0.90],
        [s * (row.xOut - 0.008), row.yOut + row.hh * 0.90],
        [s * (row.xIn + 0.006), row.yIn + row.hh],
      ];
      if (s < 0) pts.reverse();
      const cx = s * (row.xIn + row.xOut) * 0.5;
      const cy = (row.yIn + row.yOut) * 0.5;

      emblem.merge(buildCurvedPlate({
        contour: subdividePolyLinear(pts, 3),
        thickness: 0.020,
        bevel: 0.006,
        bevelSteps: 2,
        interiorRings: 2,
        centerXY: [cx, cy],
        mapSurface: (u, v, z) => mapShield(u, v, visorZ(u, v) + 0.010 + z),
        uvBounds: uvBox,
      }));
    }
  }
  emblem.splitCreases(42);
  blackInlay.splitCreases(42);
  blackInlay.materialHint = {
    name: 'Mat_ShieldObsidian',
    color: srgb(0.038, 0.030, 0.055, 1),
    metallic: 0.36,
    roughness: 0.48,
  };

  // 5. Seven Forged Brass-Gold Domed Rivets
  const rivets = new MeshPart('Shield_Rivets');
  rivets.materialHint = {
    name: 'Mat_GoldRivets',
    color: srgb(0.88, 0.68, 0.24, 1),
    metallic: 0.88,
    roughness: 0.26,
  };
  const rivetPos = [
    [0.00, 1.295],
    [-0.94, 1.59],
    [0.94, 1.59],
    [-0.65, 0.83],
    [0.65, 0.83],
    [-0.27, 0.33],
    [0.27, 0.33],
  ];
  for (const [ru, rv] of rivetPos) {
    const [wx, wy, wz] = mapShield(ru, rv, 0.047);
    rivets.merge(buildSculptSphere({
      rx: 0.045, ry: 0.045, rz: 0.012,
      cx: wx, cy: wy, cz: wz,
      segsU: 18, segsV: 8,
    }));
    const [rx, ry, rz] = mapShield(ru, rv, 0.056);
    rivets.merge(buildSculptSphere({
      rx: 0.037, ry: 0.037, rz: 0.028,
      cx: rx, cy: ry, cz: rz,
      segsU: 18, segsV: 12,
    }));
  }

  // 6. Forged Dark-Iron Rear Armor Frame + Spiral Leather-Wrapped Grips
  const backBraces = new MeshPart('Shield_BackBraces');
  backBraces.materialHint = {
    name: 'Mat_ForgedSteel',
    color: srgb(0.16, 0.16, 0.20, 1),
    metallic: 0.78,
    roughness: 0.42,
  };

  const backPlateRight = [
    [0.00, 0.22, true],
    [0.20, 0.38, false],
    [0.42, 0.62, false],
    [0.60, 0.90, false],
    [0.75, 1.24, false],
    [0.85, 1.48, true],
    [0.62, 1.38, false],
    [0.32, 1.28, false],
    [0.00, 1.23, true],
  ];
  backBraces.merge(buildCurvedPlate({
    contour: makeArmorContour(backPlateRight, 3),
    thickness: 0.024,
    bevel: 0.008,
    bevelSteps: 1,
    interiorRings: 4,
    centerXY: [0, 0.86],
    mapSurface: (u, v, z) => mapShield(u, v, z - 0.048),
    uvBounds: uvBox,
  }));

  const spinePts = [0.24, 0.50, 0.78, 1.05, 1.22].map(vy => v3(...mapShield(0, vy, -0.066)));
  backBraces.merge(buildLoft({
    pts: spinePts,
    steps: 14,
    radial: 10,
    refUp: v3(1, 0, 0),
    profile: (t, a) => [Math.cos(a) * 0.048, Math.sin(a) * 0.022],
  }).ensureOutward());

  for (const [ry, span] of [[1.13, 0.58], [0.81, 0.46]]) {
    const ribPts = [];
    for (let k = -4; k <= 4; k++) ribPts.push(v3(...mapShield((k / 4) * span, ry, -0.064)));
    backBraces.merge(buildLoft({
      pts: ribPts,
      steps: 14,
      radial: 10,
      refUp: v3(0, 1, 0),
      profile: (t, a) => [Math.cos(a) * 0.028, Math.sin(a) * 0.018],
    }).ensureOutward());
  }

  const gripLeather = new MeshPart('Shield_GripLeather');
  gripLeather.materialHint = {
    name: 'Mat_ShieldGripLeather',
    color: [0.92, 0.88, 0.82, 1],
    metallic: 1.0,
    roughness: 1.0,
    texturePath: texSuites.boots?.albedo,
    normalTexturePath: texSuites.boots?.normal,
    metallicRoughnessTexturePath: texSuites.boots?.orm,
    occlusionTexturePath: texSuites.boots?.orm,
  };

  for (const s of [-1, 1]) {
    const pTop = mapShield(s * 0.32, 1.13, -0.052);
    const pMid1 = mapShield(s * 0.32, 1.06, -0.136);
    const pMid2 = mapShield(s * 0.32, 0.90, -0.136);
    const pBot = mapShield(s * 0.32, 0.82, -0.052);
    backBraces.merge(buildLoft({
      pts: [v3(...pTop), v3(...pMid1), v3(...pMid2), v3(...pBot)],
      steps: 16,
      radial: 12,
      taperCaps: true,
      refUp: v3(1, 0, 0),
      profile: (t, a) => [Math.cos(a) * 0.017, Math.sin(a) * 0.017],
    }).ensureOutward());

    gripLeather.merge(buildLoft({
      pts: [
        v3(...mapShield(s * 0.32, 1.075, -0.136)),
        v3(...mapShield(s * 0.32, 0.980, -0.138)),
        v3(...mapShield(s * 0.32, 0.885, -0.136)),
      ],
      steps: 20,
      radial: 14,
      taperCaps: true,
      refUp: v3(1, 0, 0),
      profile: (t, a) => {
        const wrapRidge = 0.003 * Math.sin(t * Math.PI * 12 + a);
        const r = 0.026 + wrapRidge;
        return [Math.cos(a) * r, Math.sin(a) * r];
      },
    }).ensureOutward());
  }
  backBraces.splitCreases(46);

  return [bronzeFrame, blackInlay, purpleCrest, eyeCrest, emblem, rivets, backBraces, gripLeather];
}
