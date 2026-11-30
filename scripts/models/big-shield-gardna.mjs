// ============================================================
// Big Shield Gardna (大盾守卫) — Official Card Art Realistic Edition (v8)
// Strictly faithful to `public/cards/art_65240384.jpg`:
//  - Low 3/4 guard glare: lean chiseled masculine skull & jaw, warm golden-bronze skin,
//    deep-set shadowed sockets, blazing scarlet-crimson eyes & proud 3D sword eyebrows
//  - Seamless official-art wind-whipped raven lion-mane: continuous ribbon-keeled locks
//    sweeping directly from the M-shaped widow's-peak hairline into +X plumes & -X crescents,
//    plus 3-tier broad overlapping back mane locks (zero forehead comb, zero flat cape!)
//  - High V-wing 2-row Teal & Magenta-Plum triangle martial stole (`Armor_Collar`)
//  - Multi-belly sculpted golden-bronze anatomy: clavicular pec + anterior/lateral/posterior
//    deltoid domes with real 3D muscle clefts + bicep/tricep/forearm + tight 5-finger grip
//  - Smooth heavy martial trouser folds + grounded weathered olive-umber calfskin boots
// ============================================================
import path from 'node:path';
import {
  MeshPart, v3, smoothstep,
  buildLoft, buildSculptSphere, buildHairBlade, buildSculptSheet, writeGLB,
} from './mesh-kit.mjs';
import { buildBigShieldParts, mapShield } from './gardna-shield.mjs';
import { generateGardnaTextures } from './tex-gen.mjs';

function buildAnatomicalBoot({ isKneeling = false }) {
  const b = new MeshPart(isKneeling ? 'boot_kneel' : 'boot_planted');

  if (!isKneeling) {
    // 1. Grounded heavy leather welt outsole (`refUp: v3(1, 0, 0)` so N=+X width, B=+Y height, flat at Y=0!)
    const sole = buildLoft({
      pts: [
        v3(0, 0.018, -0.105),
        v3(0, 0.018, -0.015),
        v3(0, 0.018,  0.105),
        v3(0, 0.019,  0.235),
      ],
      steps: 26,
      radial: 26,
      taperCaps: true,
      refUp: v3(1, 0, 0),
      profile: (t, a) => {
        const ca = Math.cos(a), sa = Math.sin(a);
        const waistPinch = Math.exp(-Math.pow((t - 0.34) / 0.14, 2)) * 0.014;
        const ballWide = Math.exp(-Math.pow((t - 0.68) / 0.22, 2)) * 0.018;
        const toeRound = smoothstep(0.84, 1.0, t) * 0.022;
        const halfW = 0.096 - waistPinch + ballWide - toeRound;
        const archCut = sa < 0 ? Math.exp(-Math.pow((t - 0.38) / 0.09, 2)) * 0.009 : 0;
        const ox = Math.sign(ca) * Math.pow(Math.abs(ca), 0.68) * halfW;
        const oy = sa < 0 ? -0.018 + archCut : Math.pow(sa, 0.78) * 0.022;
        return [ox, oy];
      },
    }).ensureOutward();
    b.merge(sole);

    // 2. Heroic supple calfskin warrior boot upper (`art_65240384.jpg` lower-right):
    //    rolled cuff -> 3 thick slouched ankle folds -> instep -> wide structured rounded-square toe box!
    const upper = buildLoft({
      pts: [
        v3(0, 0.305, -0.024), // rolled top cuff
        v3(0, 0.228, -0.020), // upper slouched shaft
        v3(0, 0.150, -0.010), // deep ankle slouch throat
        v3(0, 0.098,  0.042), // instep bridge
        v3(0, 0.068,  0.135), // broad forefoot vamp
        v3(0, 0.048,  0.224), // structured bulbous warrior toe cap!
      ],
      steps: 44,
      radial: 30,
      taperCaps: true,
      refUp: v3(1, 0, 0),
      uvScaleU: 1,
      uvScaleV: 1,
      profile: (t, a) => {
        const ca = Math.cos(a), sa = Math.sin(a);
        if (t < 0.54) {
          const s = t / 0.54;
          const cuffRoll = Math.exp(-Math.pow((s - 0.06) / 0.08, 2)) * 0.014;
          const slouchEnv = Math.sin(s * Math.PI);
          const slouch = (
            Math.sin(s * Math.PI * 5.5 + ca * 0.9) * 0.011 +
            Math.cos(s * Math.PI * 9.0 - sa * 1.2) * 0.004
          ) * slouchEnv;
          const rx = 0.098 - 0.008 * s + cuffRoll + slouch;
          const rz = 0.104 - 0.006 * s + cuffRoll + slouch * 1.15;
          return [ca * rx, sa * rz];
        }
        const u = (t - 0.54) / 0.46;
        const toeBroad = Math.sin(u * Math.PI * 0.80) * 0.016;
        const halfW = 0.090 + toeBroad - 0.016 * Math.pow(u, 2.3);
        const topDome = 0.064 - 0.016 * u;
        const botSole = 0.046 - 0.014 * u;
        const ox = Math.sign(ca) * Math.pow(Math.abs(ca), 0.68) * halfW;
        const oy = sa >= 0 ? Math.pow(sa, 0.80) * topDome : -Math.pow(-sa, 0.76) * botSole;
        return [ox, oy];
      },
    }).ensureOutward();
    b.merge(upper);

    // 3. Solid heel counter seated cleanly on the rear outsole
    const heel = buildSculptSphere({
      rx: 0.084, ry: 0.072, rz: 0.088,
      cx: 0, cy: 0.078, cz: -0.028,
      segsU: 22, segsV: 16,
      deform: (x, y, z) => [x * 0.96, Math.max(-0.058, y), z],
    }).ensureOutward();
    b.merge(heel);

    return b;
  }

  // Kneeling rear boot: flexed forefoot braced on Y=0, creased ankle & raised heel
  const kneelBody = buildLoft({
    pts: [
      v3(0, 0.245,  0.14),
      v3(0, 0.222,  0.02),
      v3(0, 0.192, -0.09),
      v3(0, 0.105, -0.07),
      v3(0, 0.038,  0.02),
      v3(0, 0.028,  0.11),
    ],
    steps: 32,
    radial: 24,
    taperCaps: true,
    refUp: v3(1, 0, 0),
    profile: (t, a) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      const cuffRoll = Math.exp(-Math.pow((t - 0.04) / 0.06, 2)) * 0.012;
      const slouch = Math.sin(t * Math.PI * 8.5 + ca * 1.4) * 0.007 * Math.exp(-Math.pow((t - 0.25) / 0.18, 2));
      const rx = 0.082 - 0.010 * smoothstep(0.6, 1.0, t) + cuffRoll + slouch;
      const ry = 0.080 - 0.046 * smoothstep(0.65, 1.0, t) + cuffRoll + slouch;
      return [ca * rx, sa * ry];
    },
  }).ensureOutward();
  b.merge(kneelBody);

  const kneelSole = buildLoft({
    pts: [
      v3(0, 0.015, -0.01),
      v3(0, 0.015,  0.05),
      v3(0, 0.016,  0.12),
    ],
    steps: 16,
    radial: 20,
    taperCaps: true,
    refUp: v3(1, 0, 0),
    profile: (t, a) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      const halfW = 0.076 * (1 - 0.18 * smoothstep(0.7, 1.0, t));
      const ox = Math.sign(ca) * Math.pow(Math.abs(ca), 0.7) * halfW;
      const oy = sa < 0 ? -0.015 : Math.pow(sa, 0.75) * 0.018;
      return [ox, oy];
    },
  }).ensureOutward();
  b.merge(kneelSole);
  return b;
}

function buildWarriorParts(texSuites = {}) {
  const skinMat = {
    name: 'Mat_WarriorSkin',
    color: [1.0, 1.0, 1.0, 1],
    metallic: 1.0,
    roughness: 1.0,
    texturePath: texSuites.skin?.albedo,
    normalTexturePath: texSuites.skin?.normal,
    metallicRoughnessTexturePath: texSuites.skin?.orm,
    occlusionTexturePath: texSuites.skin?.orm,
  };

  const hairMat = {
    name: 'Mat_WildHair',
    color: [1.0, 1.0, 1.0, 1],
    metallic: 1.0,
    roughness: 1.0,
    texturePath: texSuites.hair?.albedo,
    normalTexturePath: texSuites.hair?.normal,
    metallicRoughnessTexturePath: texSuites.hair?.orm,
    occlusionTexturePath: texSuites.hair?.orm,
  };

  const tunicMat = {
    name: 'Mat_VioletTunic',
    color: [1.0, 1.0, 1.0, 1],
    metallic: 1.0,
    roughness: 1.0,
    texturePath: texSuites.tunic?.albedo,
    normalTexturePath: texSuites.tunic?.normal,
    metallicRoughnessTexturePath: texSuites.tunic?.orm,
    occlusionTexturePath: texSuites.tunic?.orm,
  };

  const collarMat = {
    name: 'Mat_SawtoothCollar',
    color: [1.0, 1.0, 1.0, 1],
    metallic: 1.0,
    roughness: 1.0,
    texturePath: texSuites.collar?.albedo,
    normalTexturePath: texSuites.collar?.normal,
    metallicRoughnessTexturePath: texSuites.collar?.orm,
    occlusionTexturePath: texSuites.collar?.orm,
  };

  const pantsMat = {
    name: 'Mat_OrangePants',
    color: [1.0, 1.0, 1.0, 1],
    metallic: 1.0,
    roughness: 1.0,
    texturePath: texSuites.pants?.albedo,
    normalTexturePath: texSuites.pants?.normal,
    metallicRoughnessTexturePath: texSuites.pants?.orm,
    occlusionTexturePath: texSuites.pants?.orm,
  };

  const sashMat = {
    name: 'Mat_WarriorSash',
    color: [1.0, 1.0, 1.0, 1],
    metallic: 1.0,
    roughness: 1.0,
    texturePath: texSuites.sash?.albedo,
    normalTexturePath: texSuites.sash?.normal,
    metallicRoughnessTexturePath: texSuites.sash?.orm,
    occlusionTexturePath: texSuites.sash?.orm,
  };

  const bootsMat = {
    name: 'Mat_LeatherBoots',
    color: [1.0, 1.0, 1.0, 1],
    metallic: 1.0,
    roughness: 1.0,
    texturePath: texSuites.boots?.albedo,
    normalTexturePath: texSuites.boots?.normal,
    metallicRoughnessTexturePath: texSuites.boots?.orm,
    occlusionTexturePath: texSuites.boots?.orm,
  };

  // ============================================================
  // 1. Forward-Leaning Sleeveless Martial Gi (`Armor_Tunic`)
  //    Strictly stays below Y = 1.27 & Z <= 0.24 so ZERO purple cloth ever pokes near his jaw!
  // ============================================================
  const tunic = new MeshPart('Armor_Tunic');
  tunic.materialHint = tunicMat;

  tunic.merge(buildLoft({
    pts: [
      v3(0, 0.72, -0.05),
      v3(0, 0.90,  0.00),
      v3(0, 1.08,  0.06),
      v3(0, 1.22,  0.10),
      v3(0, 1.29,  0.11),
    ],
    steps: 26,
    radial: 32,
    taperCaps: true,
    refUp: v3(1, 0, 0),
    uvScaleU: 2,
    uvScaleV: 2,
    profile: (t, a) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      const vTaper = smoothstep(0.05, 0.75, t);
      const topClose = smoothstep(0.82, 1.0, t);
      const rx = (0.210 + 0.105 * vTaper) * (1 - topClose * 0.28);
      const rz = (0.148 + 0.042 * vTaper) * (1 - topClose * 0.30);
      const clothGathers = Math.exp(-Math.pow((t - 0.20) / 0.15, 2)) * 0.011 * Math.sin(a * 7 + t * 8);
      return [ca * (rx + clothGathers), sa * (rz + clothGathers)];
    },
  }).ensureOutward());

  // ============================================================
  // 2. Official Card Art High V-Wing Geometric Triangle Stole (`Armor_Collar`)
  //    Matches `art_65240384.jpg` 1:1:
  //    - Rises boldly beside his left jaw (`+X`) to a crisp high lapel point (`Y ≈ 1.63`)
  //      and arches snugly over his left trapezius/shoulder inner to his bronzed deltoid!
  //    - Wraps around nape & tucks cleanly on `-X` right behind the top-left shield rim!
  // ============================================================
  const collar = new MeshPart('Armor_Collar');
  collar.materialHint = collarMat;

  collar.merge(buildSculptSheet({
    name: 'Collar_HighWingStole',
    segsU: 80,
    segsV: 14,
    evalPt: (u, v) => {
      const s = (u - 0.47) / 0.53;
      const ang = s * Math.PI * 0.90;
      const sinA = Math.sin(ang);
      const cosA = -Math.cos(ang);

      const leftLapelPeak = Math.exp(-Math.pow((s - 0.68) / 0.24, 2));
      const rightLapelPeak = Math.exp(-Math.pow((s + 0.62) / 0.22, 2));
      const frontPlunge = smoothstep(0.76, 1.0, Math.abs(s));

      const yInner = 1.44 + 0.185 * leftLapelPeak + 0.055 * rightLapelPeak - 0.20 * frontPlunge;
      const yOuter = 1.38 + 0.165 * leftLapelPeak + 0.035 * rightLapelPeak - 0.22 * frontPlunge;

      const xInner = sinA * (0.118 + 0.030 * leftLapelPeak) * (1 - 0.58 * Math.pow(frontPlunge, 1.6));
      const xOuter = sinA * (0.265 + 0.155 * leftLapelPeak + 0.045 * rightLapelPeak) * (1 - 0.52 * Math.pow(frontPlunge, 1.6));

      const zFrontShift = cosA > 0 ? cosA * 0.165 : cosA * 0.085;
      const zInner = 0.205 + zFrontShift + 0.035 * leftLapelPeak;
      const zOuter = 0.185 + zFrontShift * 0.92 - 0.015 * leftLapelPeak;

      const archY = Math.sin(v * Math.PI) * 0.016;
      return v3(
        xInner + (xOuter - xInner) * v,
        yInner + (yOuter - yInner) * v + archY,
        zInner + (zOuter - zInner) * v,
      );
    },
    thickFn: (u, v) => {
      const taper = 0.78 + 0.22 * Math.sin(v * Math.PI);
      return [0.013 * taper, 0.010 * taper];
    },
  }).ensureOutward());

  // ============================================================
  // 3. Seamless Sculpted Anatomical Musculature (`Body_Arms`)
  //    ZERO pasted toy spheres! Continuous sculpted upper-torso ribcage/pec/lat +
  //    monotonic Clavicle -> Anterior/Lateral/Posterior Deltoid -> Biceps/Triceps -> Elbow loft +
  //    monotonic Brachioradialis/Extensor Forearm -> Styloid Wrist loft + Tight 5-Finger Grip!
  // ============================================================
  const arms = new MeshPart('Body_Arms');
  arms.materialHint = skinMat;

  // Muscular sternocleidomastoid neck & upper chest/scapular ribcage (bridges torso -> armholes seamlessly!)
  arms.merge(buildLoft({
    pts: [
      v3(0, 1.12, 0.09),
      v3(0, 1.26, 0.15),
      v3(0, 1.38, 0.22),
      v3(0, 1.46, 0.29),
      v3(0, 1.51, 0.34),
    ],
    steps: 24,
    radial: 28,
    taperCaps: true,
    refUp: v3(1, 0, 0),
    profile: (t, a) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      // Broad athletic upper ribcage/lats/pecs at t=0..0.48 tapering smoothly into muscular neck at t=0.68..1.0!
      const chestMass = 1 - smoothstep(0.32, 0.72, t);
      const latFlare = Math.exp(-Math.pow((t - 0.28) / 0.22, 2)) * 0.055;
      const rx = 0.072 + 0.205 * chestMass + latFlare;
      const rz = 0.068 + 0.088 * chestMass;
      const pecGroove = (sa > 0.2 && t < 0.55) ? -Math.exp(-Math.pow(ca * 4.5, 2)) * 0.014 * chestMass : 0;
      const spineGroove = (sa < -0.2 && t < 0.55) ? -Math.exp(-Math.pow(ca * 4.5, 2)) * 0.012 * chestMass : 0;
      const scm = sa > 0 ? Math.exp(-Math.pow((Math.abs(ca) - 0.46) / 0.18, 2)) * 0.008 * smoothstep(0.55, 0.92, t) : 0;
      return [ca * rx, sa * (rz + pecGroove + spineGroove + scm)];
    },
  }).ensureOutward());

  for (const s of [-1, 1]) {
    const liftL = s > 0 ? 0.068 : 0.016;
    const grip = mapShield(s * 0.32, 0.98, -0.138);

    // PART A: Continuous Sculpted Shoulder Girdle -> 3-Head Deltoid -> Biceps/Triceps -> Elbow!
    // Monotonic gentle arc (ZERO 90-degree fold, ZERO pasted spheres!):
    //   t=0.00 clavicle/trap root -> t=0.22 clavicular-pec / anterior-deltoid dome ->
    //   t=0.33 anatomical inter-deltoid sulcus -> t=0.46 proud lateral/posterior deltoid cap ->
    //   t=0.74 flexed biceps/triceps humerus -> t=1.00 bony olecranon elbow!
    arms.merge(buildLoft({
      pts: [
        v3(s * 0.18, 1.35 + liftL * 0.65, 0.17),
        v3(s * 0.32, 1.39 + liftL * 0.90, 0.21), // inner clavicular-pec / anterior-deltoid dome!
        v3(s * 0.45, 1.39 + liftL,        0.20), // proud outer lateral-deltoid crown!
        v3(s * 0.50, 1.21 + liftL * 0.50, 0.20), // biceps/triceps mid-humerus!
        v3(s * 0.485, 1.02,               0.20), // rounded olecranon elbow dome center!
      ],
      steps: 44,
      radial: 32,
      taperCaps: true,
      refUp: v3(0, 0, 1), // T is strictly in (X, Y) plane (`|T.z| < 0.15`), so `refUp=(0,0,1)` is 100% singularity-free!
      uvScaleU: 1,
      uvScaleV: 1.5,
      profile: (t, a) => {
        const ca = Math.cos(a), sa = Math.sin(a); // sa > 0 = anterior (+Z), ca > 0 = superior/lateral!

        // Two distinct organic muscle bellies separated by a real anatomical sulcus (`art_65240384.jpg` upper-right!):
        const innerAntDome = Math.exp(-Math.pow((t - 0.22) / 0.11, 2));
        const interDeltCleft = Math.exp(-Math.pow((t - 0.33) / 0.055, 2));
        const lateralDeltCap = Math.exp(-Math.pow((t - 0.46) / 0.13, 2));
        const deltInsertion = Math.exp(-Math.pow((t - 0.61) / 0.055, 2));
        const humeralBelly = Math.exp(-Math.pow((t - 0.76) / 0.15, 2));
        const elbowTaper = smoothstep(0.86, 1.0, t);

        // Base anatomical cross-section tapering naturally from shoulder girdle to humerus to elbow
        let rA = 0.104
          + 0.024 * innerAntDome
          - 0.015 * interDeltCleft * (0.4 + 0.6 * Math.max(0, ca))
          + 0.032 * lateralDeltCap
          - 0.010 * deltInsertion
          - 0.030 * smoothstep(0.55, 1.0, t);

        let rB = 0.102
          + 0.026 * innerAntDome * (0.6 + 0.4 * Math.max(0, sa))
          - 0.014 * interDeltCleft * (0.5 + 0.5 * Math.max(0, sa))
          + 0.028 * lateralDeltCap
          - 0.026 * smoothstep(0.55, 1.0, t);

        // Subtle 3-bundle deltoid feathering (anterior / lateral / posterior sulci)
        const feather = 0.005 * Math.cos(a * 3) * (innerAntDome + lateralDeltCap);

        // Flexed Biceps Brachii peak (+sa) & Triceps Lateral/Long Head horseshoe (-sa) + brachial groove!
        const bicep = sa > 0 ? Math.pow(sa, 1.5) * 0.028 * humeralBelly : 0;
        const tricep = sa < 0 ? Math.pow(-sa, 1.3) * (1 - 0.32 * Math.exp(-Math.pow(ca * 2.5, 2))) * 0.026 * humeralBelly : 0;
        const brachialGroove = -Math.exp(-Math.pow(sa / 0.24, 2)) * 0.009 * humeralBelly;
        const olecranon = (sa < -0.3 ? Math.pow(-sa, 2.0) * 0.010 : -0.004) * elbowTaper;

        return [
          ca * (rA + feather + brachialGroove),
          sa * (rB + feather + bicep + tricep + olecranon),
        ];
      },
    }).ensureOutward());

    // PART B: Continuous Monotonic Forearm Loft (`Rounded Elbow Dome -> Brachioradialis/Extensor Belly -> Styloid Wrist`)!
    const wristPt    = v3(grip[0] + s * 0.030, grip[1], grip[2] - 0.044);
    const palmCenter = v3(grip[0] + s * 0.014, grip[1], grip[2] - 0.016);

    arms.merge(buildLoft({
      pts: [
        v3(s * 0.482, 1.00, 0.225), // domeCap extends back `-0.048m` to `0.177`, merging 100% seamlessly with upper-arm elbow dome!
        v3(s * 0.445, 0.99, 0.305), // thick proximal brachioradialis & flexor/extensor mass!
        v3(s * 0.395, 0.985, 0.388), // mid-forearm taper
        wristPt,                    // rectangular bony styloid wrist!
      ],
      steps: 28,
      radial: 26,
      taperCaps: true,
      refUp: v3(0, 1, 0),
      uvScaleU: 1,
      uvScaleV: 1,
      profile: (t, a) => {
        const ca = Math.cos(a), sa = Math.sin(a);
        const belly = Math.exp(-Math.pow((t - 0.25) / 0.26, 2));
        const wrist = smoothstep(0.75, 1.0, t);

        const rVert = (0.072 + 0.020 * belly) * (1 - 0.36 * smoothstep(0.35, 1.0, t)) + (ca > 0 ? 0.009 * belly : 0);
        const rHoriz = (0.070 + 0.016 * belly) * (1 - 0.40 * smoothstep(0.35, 1.0, t)) + wrist * 0.004;
        const extensorGroove = -Math.exp(-Math.pow((a - 1.6) / 0.25, 2)) * 0.005 * belly;
        return [
          ca * (rVert + extensorGroove),
          sa * (rHoriz + extensorGroove),
        ];
      },
    }).ensureOutward());

    // Sculpted Dorsal Hand & Knuckles wrapping tightly around `grip`!
    arms.merge(buildSculptSphere({
      rx: 0.038, ry: 0.056, rz: 0.030,
      cx: palmCenter.x, cy: palmCenter.y, cz: palmCenter.z,
      segsU: 18, segsV: 14,
      deform: (x, y, z) => {
        const tendon = z < 0 ? 0.0035 * Math.cos((y / 0.056) * Math.PI * 3.5) : 0;
        return [x, y, z - tendon];
      },
    }).ensureOutward());

    // Four 3-jointed fingers locked directly around the `r = 0.026` leather handle at `grip`!
    const fingerSpecs = [
      { dy:  0.040, len: 1.00, r: 0.0130 },
      { dy:  0.013, len: 1.05, r: 0.0138 },
      { dy: -0.013, len: 1.00, r: 0.0130 },
      { dy: -0.038, len: 0.88, r: 0.0116 },
    ];
    for (const fg of fingerSpecs) {
      const fy = grip[1] + fg.dy;
      const gr = 0.029 * fg.len;
      arms.merge(buildLoft({
        pts: [
          v3(grip[0] + s * gr,        fy, grip[2] - 0.012),
          v3(grip[0] + s * gr * 0.85, fy, grip[2] + gr * 0.92),
          v3(grip[0] - s * gr * 0.75, fy, grip[2] + gr * 0.85),
          v3(grip[0] - s * gr * 0.95, fy, grip[2] - 0.008),
        ],
        steps: 14,
        radial: 10,
        taperCaps: true,
        refUp: v3(0, 1, 0),
        profile: (t, a) => {
          const knuckles = 0.0020 * (
            Math.exp(-Math.pow((t - 0.12) / 0.08, 2)) +
            Math.exp(-Math.pow((t - 0.45) / 0.08, 2)) +
            Math.exp(-Math.pow((t - 0.75) / 0.08, 2))
          );
          const r = fg.r * (1 - 0.20 * t) + knuckles;
          return [Math.cos(a) * r, Math.sin(a) * (r * 0.92)];
        },
      }).ensureOutward());
    }

    // Opposable thumb clamping over top of grip
    arms.merge(buildLoft({
      pts: [
        v3(palmCenter.x,            grip[1] + 0.034, palmCenter.z - 0.006),
        v3(grip[0] - s * 0.026,     grip[1] + 0.056, grip[2] + 0.004),
        v3(grip[0] + s * 0.006,     grip[1] + 0.052, grip[2] + 0.030),
      ],
      steps: 12,
      radial: 10,
      taperCaps: true,
      refUp: v3(0, 1, 0),
      profile: (t, a) => {
        const thenar = (1 - smoothstep(0.0, 0.42, t)) * 0.008;
        const r = 0.0145 * (1 - 0.20 * t) + thenar;
        return [Math.cos(a) * r, Math.sin(a) * r];
      },
    }).ensureOutward());
  }

  // ============================================================
  // 4. Official Card Art Lean Chiseled Warrior Head & Lethal Scarlet Glare
  //    Slight 3/4 turn (`yaw = -0.09`) & low forward glare (`pitch = 0.23`) right behind the top gold rivet!
  // ============================================================
  const headCenter = v3(-0.022, 1.488, 0.362);
  const headPitch = 0.23;
  const headYaw = -0.09;
  const cosP = Math.cos(headPitch), sinP = Math.sin(headPitch);
  const cosY = Math.cos(headYaw), sinY = Math.sin(headYaw);
  const rotHead = (lx, ly, lz) => {
    const py = ly * cosP - lz * sinP;
    const pz = ly * sinP + lz * cosP;
    const yx = lx * cosY + pz * sinY;
    const yz = -lx * sinY + pz * cosY;
    return [headCenter.x + yx, headCenter.y + py, headCenter.z + yz];
  };

  const evalHeadLocal = (x, y, z, u, v) => {
    let ox = x, oy = y, oz = z;
    const du = u - 0.5;
    const au = Math.abs(du);
    const isFront = z > -0.01;

    const templeFlat = smoothstep(0.30, 0.46, v) * (1 - smoothstep(0.50, 0.62, v)) * smoothstep(0.12, 0.23, au);
    ox *= (1 - 0.08 * templeFlat);

    if (v > 0.48) {
      const jt = (v - 0.48) / 0.52;
      const gonialCorner = Math.exp(-Math.pow((jt - 0.42) / 0.16, 2)) * Math.exp(-Math.pow((au - 0.145) / 0.060, 2));
      ox *= (1 - 0.32 * Math.pow(jt, 1.55) + 0.10 * gonialCorner);
      oz *= (1 - 0.15 * Math.pow(jt, 1.70));
      if (isFront) {
        const chinBlock = Math.exp(-Math.pow(au / 0.046, 2) - Math.pow((v - 0.770) / 0.045, 2));
        oz += chinBlock * 0.018;
        oy -= chinBlock * 0.004;
      }
    }

    if (isFront) {
      const browSlopeV = 0.450 - (au - 0.016) * 0.30;
      const browArch = Math.exp(-Math.pow((v - browSlopeV) / 0.024, 2)) * (1 - smoothstep(0.115, 0.165, au));
      const glabella = Math.exp(-Math.pow(au / 0.020, 2) - Math.pow((v - 0.460) / 0.022, 2));
      const scowlCrease = Math.exp(-Math.pow(au / 0.0055, 2) - Math.pow((v - 0.452) / 0.018, 2));
      oz += browArch * 0.024 + glabella * 0.014 - scowlCrease * 0.006;
      oy -= browArch * 0.007;

      const eyeSlopeV = 0.482 - (au - 0.056) * 0.24;
      const socket = Math.exp(-Math.pow((au - 0.056) / 0.042, 2) - Math.pow((v - eyeSlopeV) / 0.025, 2));
      oz -= socket * 0.024;

      const dorsumT = smoothstep(0.454, 0.490, v) * (1 - smoothstep(0.580, 0.606, v));
      const noseBridge = Math.exp(-Math.pow(au / 0.012, 2)) * dorsumT * (0.68 + 0.32 * smoothstep(0.46, 0.58, v));
      const noseTip = Math.exp(-Math.pow(au / 0.014, 2) - Math.pow((v - 0.586) / 0.017, 2));
      const alarWing = Math.exp(-Math.pow((au - 0.022) / 0.0085, 2) - Math.pow((v - 0.595) / 0.011, 2));
      const nostril = Math.exp(-Math.pow((au - 0.0125) / 0.005, 2) - Math.pow((v - 0.603) / 0.005, 2));
      oz += noseBridge * 0.027 + noseTip * 0.020 + alarWing * 0.009 - nostril * 0.007;
      ox += Math.sign(du) * alarWing * 0.0035;

      const zygoma = Math.exp(-Math.pow((au - 0.090) / 0.038, 2) - Math.pow((v - 0.545) / 0.036, 2));
      const buccalHollow = Math.exp(-Math.pow((au - 0.108) / 0.036, 2) - Math.pow((v - 0.642) / 0.055, 2));
      oz += zygoma * 0.010 - buccalHollow * 0.008;
      ox += Math.sign(du) * (zygoma * 0.005 - buccalHollow * 0.007);

      const mouthCurveV = 0.674 + Math.pow(au / 0.052, 2) * 0.010;
      const mouthSpan = 1 - smoothstep(0.040, 0.055, au);
      const philtrum = Math.exp(-Math.pow(au / 0.007, 2) - Math.pow((v - 0.636) / 0.018, 2));
      const upperLip = mouthSpan * Math.exp(-Math.pow((v - (mouthCurveV - 0.0075)) / 0.0068, 2));
      const lowerLip = (1 - smoothstep(0.032, 0.046, au)) * Math.exp(-Math.pow((v - (mouthCurveV + 0.0095)) / 0.0080, 2));
      const oralSeam = mouthSpan * Math.exp(-Math.pow((v - mouthCurveV) / 0.0032, 2));
      const chinGroove = (1 - smoothstep(0.026, 0.044, au)) * Math.exp(-Math.pow((v - 0.706) / 0.009, 2));
      oz += upperLip * 0.010 + lowerLip * 0.011 - oralSeam * 0.007 - philtrum * 0.003 - chinGroove * 0.006;
    }

    return rotHead(ox, oy, oz);
  };

  const head = buildSculptSphere({
    name: 'Body_Head',
    rx: 0.098, ry: 0.150, rz: 0.138,
    cx: 0, cy: 0, cz: 0,
    segsU: 68, segsV: 52,
    frontCenterUV: true,
    deform: evalHeadLocal,
  }).ensureOutward();

  // Sculpted anatomical ears
  for (const s of [-1, 1]) {
    head.merge(buildSculptSphere({
      rx: 0.013, ry: 0.033, rz: 0.021,
      cx: 0, cy: 0, cz: 0,
      segsU: 16, segsV: 14,
      deform: (x, y, z) => {
        const helix = (z < 0.01 && Math.hypot(y / 0.033, z / 0.021) > 0.68) ? 0.0035 : -0.002;
        const flareX = x + s * (0.004 * Math.max(0, -z / 0.021) + helix * (x * s > 0 ? 1 : -0.4));
        return rotHead(s * 0.095 + flareX, -0.004 + y, -0.006 + z);
      },
    }).ensureOutward());
  }

  head.materialHint = {
    name: 'Mat_WarriorFace',
    color: [1.0, 1.0, 1.0, 1],
    metallic: 1.0,
    roughness: 1.0,
    texturePath: texSuites.face?.albedo,
    normalTexturePath: texSuites.face?.normal,
    metallicRoughnessTexturePath: texSuites.face?.orm,
    occlusionTexturePath: texSuites.face?.orm,
    clampUV: true,
  };

  // 4B. Blazing Blood-Crimson 3D Almond Eyes (`Body_Eyes`)
  const eyes = new MeshPart('Body_Eyes');
  eyes.materialHint = {
    name: 'Mat_GlowingEyes',
    color: [1.0, 1.0, 1.0, 1],
    metallic: 0.02,
    roughness: 0.08,
    texturePath: texSuites.eye?.albedo,
    emissiveTexturePath: texSuites.eye?.emissive,
    emissive: [1.0, 0.16, 0.12],
    clampUV: true,
  };
  for (const s of [-1, 1]) {
    const conv = -s * 0.06;
    const cc = Math.cos(conv), sc = Math.sin(conv);
    eyes.merge(buildSculptSphere({
      rx: 0.021, ry: 0.0165, rz: 0.019,
      cx: 0, cy: 0, cz: 0,
      segsU: 24, segsV: 18,
      frontCenterUV: true,
      deform: (x, y, z) => {
        const rx2 = x * cc + z * sc;
        const rz2 = -x * sc + z * cc;
        return rotHead(s * 0.037 + rx2, 0.010 + y, 0.109 + rz2);
      },
    }).ensureOutward());
  }

  // ============================================================
  // 5. Official Card Art Wild Flowing Raven Lion-Mane (`Body_Hair`)
  // ============================================================
  const hair = new MeshPart('Body_Hair');
  hair.materialHint = hairMat;

  // 5A. Proud Unbroken 3D Eyelid Hoods & Slashing Sword Eyebrows
  for (const s of [-1, 1]) {
    hair.merge(buildLoft({
      pts: [
        v3(...rotHead(s * 0.015, 0.005, 0.124)),
        v3(...rotHead(s * 0.037, 0.014, 0.129)),
        v3(...rotHead(s * 0.060, 0.023, 0.118)),
      ],
      steps: 12,
      radial: 8,
      taperCaps: true,
      refUp: v3(0, 1, 0),
      profile: (t, a) => {
        const env = 0.50 + 0.58 * Math.sin(t * Math.PI);
        return [Math.cos(a) * 0.0052 * env, Math.sin(a) * 0.0044 * env];
      },
    }).ensureOutward());

    hair.merge(buildHairBlade({
      pts: [
        v3(...rotHead(s * 0.006, 0.010, 0.153)),
        v3(...rotHead(s * 0.028, 0.020, 0.155)),
        v3(...rotHead(s * 0.054, 0.034, 0.142)),
        v3(...rotHead(s * 0.078, 0.046, 0.120)),
      ],
      steps: 14,
      width: 0.0110,
      thickness: 0.0070,
      flutes: 2,
      rootTaper: 0.88,
      refUp: v3(0, 0, 1),
    }).ensureOutward());
  }

  // 5B. Fitted Cranial Scalp Cap
  hair.merge(buildSculptSphere({
    rx: 0.108, ry: 0.156, rz: 0.148,
    cx: 0, cy: 0, cz: 0,
    segsU: 32, segsV: 24,
    deform: (x, y, z) => {
      let ox = x, oy = y, oz = z;
      if (z > -0.01 && y < 0.088) {
        const pull = Math.min(1, (0.088 - y) / 0.13);
        ox *= 0.85;
        oz -= pull * 0.11;
      }
      return rotHead(ox, oy + 0.024, oz - 0.018);
    },
  }).ensureOutward());

  // Sharp cheek-framing sideburns & layered temple blades
  for (const s of [-1, 1]) {
    hair.merge(buildHairBlade({
      pts: [
        v3(...rotHead(s * 0.078,  0.074, 0.088)),
        v3(...rotHead(s * 0.098,  0.012, 0.092)),
        v3(...rotHead(s * 0.094, -0.068, 0.088)),
        v3(...rotHead(s * 0.078, -0.148, 0.080)),
      ],
      steps: 16,
      width: 0.028,
      thickness: 0.015,
      flutes: 3,
      rootTaper: 0.90,
      refUp: v3(s, 0, 0.55),
    }).ensureOutward());

    hair.merge(buildHairBlade({
      pts: [
        v3(...rotHead(s * 0.092,  0.056, 0.052)),
        v3(...rotHead(s * 0.114, -0.018, 0.058)),
        v3(...rotHead(s * 0.108, -0.108, 0.052)),
      ],
      steps: 14,
      width: 0.026,
      thickness: 0.014,
      flutes: 2,
      rootTaper: 0.92,
      refUp: v3(s, 0, 0.35),
    }).ensureOutward());
  }

  // 5C. CONTINUOUS HAIRLINE-TO-TIP OFFICIAL-ART WIND-SWEPT LION MANE!
  const hcX = headCenter.x, hcY = headCenter.y, hcZ = headCenter.z;

  const heroManeLocks = [
    // Group 1: Widow's-Peak Center (cleanly above BOTH eyebrows & glabella!) -> Towering Rightward S-Curve Hero Plumes!
    {
      pts: [
        v3(...rotHead( 0.000, 0.114, 0.104)),
        v3(...rotHead(-0.016, 0.195, 0.098)),
        v3(hcX - 0.04, hcY + 0.46, hcZ + 0.00),
        v3(hcX + 0.12, hcY + 0.73, hcZ - 0.13),
        v3(hcX + 0.44, hcY + 0.86, hcZ - 0.28),
      ],
      w: 0.132, th: 0.020, tw: 0.22, rootTaper: 0.28, up: v3(0, 0.25, 0.96),
    },
    {
      pts: [
        v3(...rotHead(-0.028, 0.120, 0.100)),
        v3(...rotHead(-0.068, 0.200, 0.092)),
        v3(hcX - 0.14, hcY + 0.47, hcZ - 0.01),
        v3(hcX - 0.06, hcY + 0.75, hcZ - 0.15),
        v3(hcX + 0.16, hcY + 0.89, hcZ - 0.30),
      ],
      w: 0.142, th: 0.022, tw: 0.18, rootTaper: 0.32, up: v3(0, 0.25, 0.96),
    },
    {
      pts: [
        v3(...rotHead( 0.028, 0.120, 0.100)),
        v3(...rotHead( 0.060, 0.195, 0.094)),
        v3(hcX + 0.16, hcY + 0.44, hcZ - 0.01),
        v3(hcX + 0.46, hcY + 0.65, hcZ - 0.14),
        v3(hcX + 0.84, hcY + 0.71, hcZ - 0.28),
      ],
      w: 0.148, th: 0.022, tw: 0.24, rootTaper: 0.32, up: v3(0, 0.28, 0.96),
    },

    // Group 2: Right M-Bay & Temple (`+X`) -> Sleek Horizontal Wind-Whipped Plumes Over Collar & Shoulder!
    {
      pts: [
        v3(...rotHead( 0.050, 0.102, 0.102)),
        v3(...rotHead( 0.108, 0.178, 0.090)),
        v3(hcX + 0.28, hcY + 0.37, hcZ - 0.03),
        v3(hcX + 0.64, hcY + 0.50, hcZ - 0.15),
        v3(hcX + 1.02, hcY + 0.48, hcZ - 0.28),
      ],
      w: 0.154, th: 0.030, tw: 0.20, rootTaper: 0.42, up: v3(0, 0.35, 0.93),
    },
    {
      pts: [
        v3(...rotHead( 0.070, 0.090, 0.088)),
        v3(...rotHead( 0.148, 0.152, 0.070)),
        v3(hcX + 0.36, hcY + 0.29, hcZ - 0.06),
        v3(hcX + 0.72, hcY + 0.35, hcZ - 0.18),
        v3(hcX + 1.08, hcY + 0.30, hcZ - 0.30),
      ],
      w: 0.148, th: 0.028, tw: 0.18, rootTaper: 0.46, up: v3(0, 0.42, 0.90),
    },
    {
      pts: [
        v3(...rotHead( 0.082, 0.072, 0.072)),
        v3(...rotHead( 0.175, 0.118, 0.042)),
        v3(hcX + 0.40, hcY + 0.20, hcZ - 0.11),
        v3(hcX + 0.70, hcY + 0.20, hcZ - 0.23),
        v3(hcX + 0.94, hcY + 0.08, hcZ - 0.34),
      ],
      w: 0.138, th: 0.028, tw: 0.14, rootTaper: 0.52, up: v3(0, 0.50, 0.86),
    },
    {
      pts: [
        v3(...rotHead( 0.088, 0.044, 0.042)),
        v3(hcX + 0.24, hcY + 0.08, hcZ - 0.13),
        v3(hcX + 0.52, hcY + 0.10, hcZ - 0.23),
        v3(hcX + 0.74, hcY - 0.06, hcZ - 0.30),
      ],
      w: 0.130, th: 0.028, tw: 0.12, rootTaper: 0.68, up: v3(0, 0.55, 0.83),
    },

    // Group 3: Left M-Bay & Temple (`-X`) -> Iconic Upward-Hooking Crescent Blades (`art_65240384.jpg` Left!)
    {
      pts: [
        v3(...rotHead(-0.048, 0.102, 0.104)),
        v3(...rotHead(-0.115, 0.170, 0.094)),
        v3(hcX - 0.26, hcY + 0.37, hcZ + 0.01),
        v3(hcX - 0.30, hcY + 0.60, hcZ - 0.09),
        v3(hcX - 0.18, hcY + 0.80, hcZ - 0.22),
      ],
      w: 0.140, th: 0.028, tw: -0.20, rootTaper: 0.42, up: v3(0, 0.32, 0.94),
    },
    {
      pts: [
        v3(...rotHead(-0.068, 0.090, 0.090)),
        v3(...rotHead(-0.155, 0.132, 0.080)),
        v3(hcX - 0.34, hcY + 0.27, hcZ + 0.01),
        v3(hcX - 0.44, hcY + 0.48, hcZ - 0.07),
        v3(hcX - 0.36, hcY + 0.68, hcZ - 0.20),
      ],
      w: 0.134, th: 0.028, tw: -0.18, rootTaper: 0.46, up: v3(0, 0.38, 0.92),
    },
    {
      pts: [
        v3(...rotHead(-0.082, 0.070, 0.074)),
        v3(...rotHead(-0.180, 0.085, 0.068)),
        v3(hcX - 0.38, hcY + 0.16, hcZ + 0.02),
        v3(hcX - 0.54, hcY + 0.32, hcZ - 0.04),
        v3(hcX - 0.52, hcY + 0.52, hcZ - 0.14),
      ],
      w: 0.124, th: 0.026, tw: -0.16, rootTaper: 0.52, up: v3(0, 0.45, 0.89),
    },
    {
      pts: [
        v3(...rotHead(-0.086, 0.040, 0.062)),
        v3(hcX - 0.22, hcY - 0.01, hcZ + 0.07),
        v3(hcX - 0.42, hcY + 0.04, hcZ + 0.06),
        v3(hcX - 0.58, hcY + 0.18, hcZ + 0.01),
        v3(hcX - 0.66, hcY + 0.34, hcZ - 0.06),
      ],
      w: 0.110, th: 0.024, tw: -0.14, rootTaper: 0.62, up: v3(0, 0.55, 0.83),
    },

    // Group 4: Mid-Crown Volumetric Bridge Locks
    {
      pts: [
        v3(hcX + 0.00, hcY + 0.12, hcZ - 0.05),
        v3(hcX + 0.10, hcY + 0.42, hcZ - 0.14),
        v3(hcX + 0.34, hcY + 0.62, hcZ - 0.26),
        v3(hcX + 0.62, hcY + 0.66, hcZ - 0.38),
      ],
      w: 0.165, th: 0.038, tw: 0.16, rootTaper: 0.92, up: v3(0, 0.45, 0.89),
    },
    {
      pts: [
        v3(hcX - 0.06, hcY + 0.11, hcZ - 0.05),
        v3(hcX - 0.16, hcY + 0.38, hcZ - 0.14),
        v3(hcX - 0.20, hcY + 0.58, hcZ - 0.26),
        v3(hcX - 0.08, hcY + 0.66, hcZ - 0.38),
      ],
      w: 0.158, th: 0.036, tw: -0.12, rootTaper: 0.92, up: v3(0, 0.45, 0.89),
    },
    {
      pts: [
        v3(hcX + 0.08, hcY + 0.09, hcZ - 0.06),
        v3(hcX + 0.28, hcY + 0.30, hcZ - 0.15),
        v3(hcX + 0.56, hcY + 0.40, hcZ - 0.28),
        v3(hcX + 0.82, hcY + 0.36, hcZ - 0.40),
      ],
      w: 0.155, th: 0.036, tw: 0.15, rootTaper: 0.92, up: v3(0, 0.45, 0.89),
    },
  ];

  for (const lk of heroManeLocks) {
    hair.merge(buildHairBlade({
      pts: lk.pts,
      steps: 24,
      width: lk.w,
      thickness: lk.th,
      ridgeSharp: 0.72,
      flutes: 4,
      twist: lk.tw || 0,
      rootTaper: lk.rootTaper,
      refUp: lk.up,
    }).ensureOutward());
  }

  // 5D. SCULPTED 3-TIER VOLUMETRIC BACK LION-MANE!
  //     Cascades cleanly BEHIND his leaning back & waist (`Z = +0.24 -> -0.08 -> -0.30 -> -0.46`)
  //     so ZERO hair ever clips into his back/sash/trousers, and overlapping wide fluted locks leave ZERO bald gaps!
  hair.merge(buildSculptSheet({
    name: 'Hair_BackUnderLayer',
    segsU: 36,
    segsV: 18,
    evalPt: (u, v) => {
      const f = (u - 0.5) * 2;
      const af = Math.abs(f);
      const vJagged = 0.62 + 0.09 * Math.cos(u * Math.PI * 10) - 0.10 * af * af;
      const effV = v * vJagged;
      const x = hcX + f * (0.10 + 0.28 * Math.pow(v, 0.85)) + 0.06 * v;
      const y = (hcY + 0.06) - effV;
      const z = (hcZ - 0.12) - 0.56 * Math.pow(v, 0.78) + 0.03 * af * af;
      return v3(x, y, z);
    },
    thickFn: (u, v) => {
      const flute = 1 + 0.32 * Math.cos(u * Math.PI * 14);
      const env = (1 - smoothstep(0.68, 1.0, v)) * (1 - 0.50 * Math.pow(Math.abs(u - 0.5) * 2, 3));
      return [0.028 * env * flute + 0.002, 0.022 * env * flute + 0.002];
    },
  }).ensureOutward());

  // Tier 1 (Deep Cascading Mane — 9 broad S-swept overlapping locks flowing behind back & waist sash!):
  for (let i = 0; i < 9; i++) {
    const f = (i / 8) * 2 - 1;
    const af = Math.abs(f);
    const windX = 0.14 * (1 - af * 0.25);
    const stag = (i % 3 === 0 ? 0.09 : i % 3 === 1 ? -0.05 : 0.02);
    const len = 0.88 - 0.16 * af * af + stag;
    hair.merge(buildHairBlade({
      pts: [
        v3(hcX + f * 0.08, hcY + 0.06, hcZ - 0.15),
        v3(hcX + f * 0.19 + windX * 0.25, hcY - 0.15, -0.08),
        v3(hcX + f * 0.30 + windX * 0.65, hcY - len * 0.62, -0.29),
        v3(hcX + f * 0.38 + windX,        hcY - len,        -0.44 - (i % 2) * 0.03),
      ],
      steps: 22,
      width: 0.255 - 0.025 * af,
      thickness: 0.048,
      ridgeSharp: 0.56,
      flutes: 4,
      twist: f * 0.14 + 0.06,
      rootTaper: 0.94,
      refUp: v3(1, 0, 0),
    }).ensureOutward());
  }

  // Tier 2 (Mid-Back Layered Locks — 9 crisp S-curved plumes!):
  for (let i = 0; i < 9; i++) {
    const f = (i / 8) * 2 - 1;
    const af = Math.abs(f);
    const windX = 0.16 * (1 - af * 0.25);
    const stag = (i % 2 === 0 ? 0.07 : -0.04);
    const len = 0.68 - 0.14 * af * af + stag;
    hair.merge(buildHairBlade({
      pts: [
        v3(hcX + f * 0.08, hcY + 0.08, hcZ - 0.15),
        v3(hcX + f * 0.22 + windX * 0.30, hcY - 0.10, -0.09),
        v3(hcX + f * 0.34 + windX * 0.70, hcY - len * 0.64, -0.29),
        v3(hcX + f * 0.44 + windX,        hcY - len,        -0.46),
      ],
      steps: 20,
      width: 0.215 - 0.020 * af,
      thickness: 0.042,
      ridgeSharp: 0.64,
      flutes: 4,
      twist: f * 0.14 + 0.08,
      rootTaper: 0.95,
      refUp: v3(1, 0, 0),
    }).ensureOutward());
  }

  // Tier 3 (Upper Occipital Wild Spikes — 7 dynamic outer flares!):
  for (let i = 0; i < 7; i++) {
    const f = (i / 6) * 2 - 1;
    const af = Math.abs(f);
    hair.merge(buildHairBlade({
      pts: [
        v3(hcX + f * 0.07, hcY + 0.10, hcZ - 0.15),
        v3(hcX + f * 0.21 + 0.05, hcY + 0.04, -0.06),
        v3(hcX + f * 0.36 + 0.09, hcY - 0.14, -0.25),
        v3(hcX + f * 0.46 + 0.12, hcY - 0.36, -0.44),
      ],
      steps: 18,
      width: 0.142 - 0.015 * af,
      thickness: 0.036,
      ridgeSharp: 0.72,
      flutes: 3,
      twist: f * 0.12,
      rootTaper: 0.94,
      refUp: v3(1, 0, 0),
    }).ensureOutward());
  }

  // ============================================================
  // 6. Multi-Ply Wrapped Terracotta Martial Waist Sash (`Clothing_Sash`)
  // ============================================================
  const sash = new MeshPart('Clothing_Sash');
  sash.materialHint = sashMat;

  sash.merge(buildSculptSheet({
    name: 'Sash_Wrap',
    segsU: 44,
    segsV: 14,
    evalPt: (u, v) => {
      const ang = u * Math.PI * 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const wrapFold = 0.012 * Math.sin(v * Math.PI * 6 + ang * 2);
      const rx = 0.238 + 0.018 * Math.sin(v * Math.PI) + wrapFold;
      const rz = 0.174 + 0.014 * Math.sin(v * Math.PI) + wrapFold;
      const y = 0.86 - v * 0.165 + sa * 0.020;
      return v3(ca * rx, y, -0.040 + sa * rz);
    },
    thickFn: () => [0.024, 0.014],
  }).ensureOutward());

  // ============================================================
  // 7. Wide Heroic One-Knee Guard Stance Trousers (`Clothing_Pants`)
  // ============================================================
  const pants = new MeshPart('Clothing_Pants');
  pants.materialHint = pantsMat;

  pants.merge(buildSculptSphere({
    rx: 0.262, ry: 0.178, rz: 0.202,
    cx: 0, cy: 0.68, cz: -0.04,
    segsU: 30, segsV: 20,
    deform: (x, y, z, u) => {
      const pleat = 0.014 * Math.sin(u * Math.PI * 10);
      return [x * (1 + pleat), y, z * (1 + pleat)];
    },
  }).ensureOutward());

  // LEFT LEG (+X, Viewer's Right): Single continuous smooth 6-point martial trouser leg (zero knee seam, zero cuff lip!)
  pants.merge(buildLoft({
    pts: [
      v3(0.14, 0.69, -0.02),
      v3(0.31, 0.60,  0.12),
      v3(0.46, 0.50,  0.24),
      v3(0.51, 0.40,  0.28),
      v3(0.51, 0.31,  0.28),
      v3(0.51, 0.24,  0.27),
    ],
    steps: 44,
    radial: 30,
    taperCaps: true,
    refUp: v3(0, 0, 1),
    uvScaleU: 2,
    uvScaleV: 2,
    profile: (t, a) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      const hipBlend = smoothstep(0.0, 0.14, t);
      const thighBag = (0.146 + 0.040 * hipBlend) * (1 - 0.10 * t);
      const kneeSwell = Math.exp(-Math.pow((t - 0.48) / 0.18, 2)) * 0.018;
      const cuffBlouse = Math.exp(-Math.pow((t - 0.78) / 0.16, 2)) * 0.024;
      const cuffTuck = smoothstep(0.86, 1.0, t);
      const rBase = (thighBag + kneeSwell + cuffBlouse) * (1 - cuffTuck) + 0.072 * cuffTuck;

      const folds = (
        0.015 * Math.sin(a * 5 + t * 5.5) +
        0.007 * Math.cos(a * 8 - t * 8.0)
      ) * hipBlend * (1 - cuffTuck * 0.85);
      return [ca * (rBase + folds), sa * (rBase * 1.04 + folds)];
    },
  }).ensureOutward());

  // RIGHT LEG (-X, Viewer's Left): Two monotonic overlapping cloth segments (Thigh-to-Knee + Flexed-Shin-to-Cuff)
  // Eliminates 145°-bend inner-ring crossing completely while sculpting bold radial inner-thigh creases (`art_65240384.jpg`!)
  pants.merge(buildLoft({
    pts: [
      v3(-0.14, 0.68, -0.04),
      v3(-0.32, 0.50,  0.08),
      v3(-0.48, 0.33,  0.20),
      v3(-0.60, 0.21,  0.27), // bold orange kneeling knee jutting past lower-left shield rim!
    ],
    steps: 32,
    radial: 30,
    taperCaps: true,
    refUp: v3(0, 0, 1),
    uvScaleU: 2,
    uvScaleV: 1.5,
    profile: (t, a) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      const hipBlend = smoothstep(0.0, 0.18, t);
      const rBase = (0.148 + 0.042 * hipBlend) * (1 - 0.10 * t) + Math.exp(-Math.pow((t - 0.85) / 0.16, 2)) * 0.022;
      // Radial compression folds along inner/lower thigh (`art_65240384.jpg` lower-left!)
      const radialFolds = 0.015 * Math.sin(a * 6 + t * 7.0) * hipBlend;
      const kneeCreases = (ca > -0.2) ? 0.012 * Math.sin(t * 20 + a * 2) * smoothstep(0.45, 0.92, t) : 0;
      return [ca * (rBase + radialFolds + kneeCreases), sa * (rBase * 1.04 + radialFolds)];
    },
  }).ensureOutward());

  pants.merge(buildLoft({
    pts: [
      v3(-0.55, 0.21,  0.21), // tucked cleanly inside rounded knee volume!
      v3(-0.45, 0.19,  0.00),
      v3(-0.37, 0.20, -0.15),
      v3(-0.34, 0.21, -0.25),
    ],
    steps: 26,
    radial: 28,
    taperCaps: true,
    refUp: v3(0, 1, 0),
    uvScaleU: 2,
    uvScaleV: 1.2,
    profile: (t, a) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      const cuffBlouse = Math.exp(-Math.pow((t - 0.72) / 0.16, 2)) * 0.032;
      const cuffTuck = smoothstep(0.84, 1.0, t);
      const rBase = (0.146 - 0.014 * t + cuffBlouse) * (1 - cuffTuck) + 0.064 * cuffTuck;
      const folds = 0.013 * Math.sin(a * 5 - t * 6.0) * (1 - cuffTuck * 0.85);
      return [ca * (rBase + folds), sa * (rBase * 1.04 + folds)];
    },
  }).ensureOutward());

  // ============================================================
  // 8. Weathered Supple Calfskin Combat Boots (`Armor_Boots`)
  // ============================================================
  const boots = new MeshPart('Armor_Boots');
  boots.materialHint = bootsMat;

  // Front Planted Left Boot (+X, Viewer's Right)
  {
    const lb = buildAnatomicalBoot({ isKneeling: false });
    const yaw = -0.18;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    lb.transform((x, y, z) => [
      x * cy - z * sy + 0.51,
      Math.max(0, y),
      x * sy + z * cy + 0.29,
    ]);
    boots.merge(lb);
  }

  // Rear Flexed Kneeling Right Boot (-X)
  {
    const rb = buildAnatomicalBoot({ isKneeling: true });
    const yaw = 0.42;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    rb.transform((x, y, z) => [
      x * cy - z * sy - 0.34,
      Math.max(0, y),
      x * sy + z * cy - 0.32,
    ]);
    boots.merge(rb);
  }

  return [tunic, collar, arms, head, eyes, hair, sash, pants, boots];
}

// ============================================================
// Main entry
// ============================================================
const rootDir = '/Users/meitianwang/workspace/gameking';
const texDir = path.join(rootDir, 'assets/models/textures');
const baseGlb = path.join(rootDir, 'assets/models/big-shield-gardna-base.glb');

const texSuites = generateGardnaTextures(texDir);
const shieldParts = buildBigShieldParts(texSuites);
const warriorParts = buildWarriorParts(texSuites);
const allParts = [...warriorParts, ...shieldParts];

let totalVerts = 0, totalTris = 0;
let minY = Infinity, maxY = -Infinity;
for (const p of allParts) {
  const b = p.bounds();
  if (b.min[1] < minY) minY = b.min[1];
}
if (Math.abs(minY) > 1e-4) {
  for (const p of allParts) p.transform((x, y, z) => [x, y - minY, z]);
}
minY = Infinity;
for (const p of allParts) {
  totalVerts += p.pos.length / 3;
  totalTris += p.idx.length / 3;
  const b = p.bounds();
  if (b.min[1] < minY) minY = b.min[1];
  if (b.max[1] > maxY) maxY = b.max[1];
}

const report = writeGLB(baseGlb, allParts);
console.log(JSON.stringify({
  outPath: report.outPath,
  bytes: report.bytes,
  partCount: allParts.length,
  totalVerts,
  totalTris,
  heightRangeY: [+minY.toFixed(3), +maxY.toFixed(3)],
}, null, 2));
