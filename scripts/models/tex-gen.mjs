// ============================================================
// High-Definition Physically Plausible PBR Texture Suite (v5 Official Art Edition)
// Generates BaseColor + Micro-Scale Tangent-Space Normal + ORM (R=AO, G=Roughness, B=Metallic)
// Pure Node + zlib PNG encoder — calibrated micro-derivatives (zero corrugated/orange-peel artifacts)
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

export function writePNG(outPath, width, height, rgba) {
  const stride = width * 4 + 1;
  const raw = Buffer.allocUnsafe(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0;
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 5 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, png);
  return outPath;
}

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : (v + 0.5) | 0);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const hash2 = (ix, iy) => {
  let h = (ix * 374761393 + iy * 668265263) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

function valueNoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return mix(mix(a, b, ux), mix(c, d, ux), uy);
}

function fbm(x, y, oct = 4) {
  let v = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < oct; i++) {
    v += amp * valueNoise(x * freq, y * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return v;
}

function ridgedFbm(x, y, oct = 4) {
  let v = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < oct; i++) {
    const n = 1 - Math.abs(valueNoise(x * freq, y * freq) * 2 - 1);
    v += amp * n * n;
    freq *= 2.07;
    amp *= 0.5;
  }
  return v;
}

function voronoi(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let d1 = 99, d2 = 99;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx + hash2(ix + dx, iy + dy) * 0.84 + 0.08;
      const cy = iy + dy + hash2(ix + dx + 97, iy + dy + 193) * 0.84 + 0.08;
      const d = Math.hypot(x - cx, y - cy);
      if (d < d1) { d2 = d1; d1 = d; }
      else if (d < d2) { d2 = d; }
    }
  }
  return [d1, d2 - d1];
}

function distSeg(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const wx = px - ax, wy = py - ay;
  const l2 = vx * vx + vy * vy || 1e-9;
  const t = clamp01((wx * vx + wy * vy) / l2);
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

function blendRGB(dst, r, g, b, a) {
  const k = clamp01(a);
  dst[0] = dst[0] * (1 - k) + r * k;
  dst[1] = dst[1] * (1 - k) + g * k;
  dst[2] = dst[2] * (1 - k) + b * k;
}

function writeNormalFromHeight(outPath, W, H, heightArr, strength = 1.5, wrap = true) {
  const rgba = Buffer.allocUnsafe(W * H * 4);
  const idx = (x, y) => {
    const xx = wrap ? ((x % W) + W) % W : Math.max(0, Math.min(W - 1, x));
    const yy = wrap ? ((y % H) + H) % H : Math.max(0, Math.min(H - 1, y));
    return yy * W + xx;
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const tl = heightArr[idx(x - 1, y - 1)];
      const t  = heightArr[idx(x,     y - 1)];
      const tr = heightArr[idx(x + 1, y - 1)];
      const l  = heightArr[idx(x - 1, y)];
      const r  = heightArr[idx(x + 1, y)];
      const bl = heightArr[idx(x - 1, y + 1)];
      const b  = heightArr[idx(x,     y + 1)];
      const br = heightArr[idx(x + 1, y + 1)];

      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dX * strength;
      let ny = dY * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;

      const o = (y * W + x) * 4;
      rgba[o]     = clamp255((nx * 0.5 + 0.5) * 255);
      rgba[o + 1] = clamp255((ny * 0.5 + 0.5) * 255);
      rgba[o + 2] = clamp255((nz * 0.5 + 0.5) * 255);
      rgba[o + 3] = 255;
    }
  }
  return writePNG(outPath, W, H, rgba);
}

function writeORMPNG(outPath, W, H, aoArr, roughArr, metalArr) {
  const rgba = Buffer.allocUnsafe(W * H * 4);
  const n = W * H;
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    rgba[o]     = clamp255(clamp01(aoArr[i]) * 255);
    rgba[o + 1] = clamp255(clamp01(roughArr[i]) * 255);
    rgba[o + 2] = clamp255(clamp01(metalArr[i]) * 255);
    rgba[o + 3] = 255;
  }
  return writePNG(outPath, W, H, rgba);
}

// ============================================================
// 1. Satin-Burnished Ancient Cast Bronze (Official Card Art Shield Frame)
// ============================================================
function generateBronzeSuite(dir) {
  const W = 1024, H = 1024;
  const alb = Buffer.allocUnsafe(W * H * 4);
  const hgt = new Float32Array(W * H);
  const ao = new Float32Array(W * H);
  const rgh = new Float32Array(W * H);
  const met = new Float32Array(W * H);

  // Subtle battle slashes like the scratch cluster on left wing in `art_65240384.jpg`
  const scars = [
    [0.14, 0.53, 0.23, 0.48, 0.0022],
    [0.15, 0.55, 0.24, 0.50, 0.0018],
    [0.16, 0.57, 0.25, 0.52, 0.0018],
    [0.73, 0.75, 0.84, 0.67, 0.0024],
    [0.22, 0.79, 0.32, 0.73, 0.0020],
    [0.65, 0.35, 0.74, 0.29, 0.0020],
  ];

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = y * W + x;

      const castWave = fbm(u * 8, v * 8, 4);
      const fineGrain = (fbm(u * 46, v * 46, 3) - 0.5) * 0.010;
      const microPit = Math.pow(fbm(u * 72, v * 72, 3), 3.8) * 0.030;

      let gouge = 0;
      let brightLip = 0;
      for (const [ax, ay, bx, by, w] of scars) {
        const d = distSeg(u, v, ax, ay, bx, by);
        if (d < w * 4.0) {
          gouge = Math.max(gouge, Math.exp(-Math.pow(d / w, 2)));
          brightLip = Math.max(brightLip, Math.exp(-Math.pow((d - w * 1.5) / (w * 0.8), 2)));
        }
      }

      hgt[idx] = 0.55 + castWave * 0.05 + fineGrain - microPit - gouge * 0.14 + brightLip * 0.035;

      const rad = Math.hypot((u - 0.5) * 1.05, (v - 0.54) * 1.05);
      const vignette = 0.86 + 0.20 * (1 - clamp01(rad * 1.1));
      const col = [
        164 * vignette + (castWave - 0.5) * 22,
        118 * vignette + (castWave - 0.5) * 16,
        58  * vignette + (castWave - 0.5) * 10,
      ];
      blendRGB(col, 68, 48, 24, clamp01(microPit * 6.0 + gouge * 0.80));
      blendRGB(col, 218, 176, 98, brightLip * 0.50);

      const o = idx * 4;
      alb[o] = clamp255(col[0]);
      alb[o + 1] = clamp255(col[1]);
      alb[o + 2] = clamp255(col[2]);
      alb[o + 3] = 255;

      ao[idx] = clamp01(0.97 - microPit * 4.0 - gouge * 0.55);
      rgh[idx] = clamp01(0.43 - brightLip * 0.10 + microPit * 2.4 + gouge * 0.18 + (castWave - 0.5) * 0.08);
      met[idx] = clamp01(0.84 - microPit * 2.0 - gouge * 0.22);
    }
  }

  return {
    albedo: writePNG(path.join(dir, 'bronze_albedo.png'), W, H, alb),
    normal: writeNormalFromHeight(path.join(dir, 'bronze_normal.png'), W, H, hgt, 3.0, true),
    orm: writeORMPNG(path.join(dir, 'bronze_orm.png'), W, H, ao, rgh, met),
  };
}

// ============================================================
// 2. Smooth Satin Royal-Purple Demon Visor Armor
// ============================================================
function generatePurpleVisorSuite(dir) {
  const W = 1024, H = 1024;
  const alb = Buffer.allocUnsafe(W * H * 4);
  const hgt = new Float32Array(W * H);
  const ao = new Float32Array(W * H);
  const rgh = new Float32Array(W * H);
  const met = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = y * W + x;
      const ax = Math.abs(u - 0.5) * 2;

      const keel = Math.exp(-Math.pow(ax / 0.055, 2));
      const satin = (fbm(u * 20, v * 20, 3) - 0.5) * 0.012;
      const edgeDark = smooth(0.58, 0.98, ax);

      hgt[idx] = 0.5 + keel * 0.035 + satin;

      const shade = 0.94 - edgeDark * 0.34 - Math.abs(v - 0.52) * 0.16;
      const col = [
        88  * shade + keel * 46 + satin * 110,
        24  * shade + keel * 24 + satin * 55,
        132 * shade + keel * 52 + satin * 130,
      ];

      const o = idx * 4;
      alb[o] = clamp255(col[0]);
      alb[o + 1] = clamp255(col[1]);
      alb[o + 2] = clamp255(col[2]);
      alb[o + 3] = 255;

      ao[idx] = clamp01(0.98 - edgeDark * 0.25);
      rgh[idx] = clamp01(0.36 - keel * 0.08 + Math.abs(satin) * 1.6);
      met[idx] = clamp01(0.46 + keel * 0.12);
    }
  }

  return {
    albedo: writePNG(path.join(dir, 'purple_albedo.png'), W, H, alb),
    normal: writeNormalFromHeight(path.join(dir, 'purple_normal.png'), W, H, hgt, 1.8, false),
    orm: writeORMPNG(path.join(dir, 'purple_orm.png'), W, H, ao, rgh, met),
  };
}

// ============================================================
// 3. Official Card Art Warrior Face Skin (Rich Sun-Bronzed Amber, Zero Orange Peel!)
// ============================================================
function generateFaceSuite(dir) {
  const W = 1024, H = 1024;
  const alb = Buffer.allocUnsafe(W * H * 4);
  const hgt = new Float32Array(W * H);
  const ao = new Float32Array(W * H);
  const rgh = new Float32Array(W * H);
  const met = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    const v = y / (H - 1);
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1);
      const idx = y * W + x;
      const du = u - 0.5;
      const au = Math.abs(du);

      const [poreD] = voronoi(u * 195, v * 195);
      const microPore = clamp01(1 - poreD * 1.5) * 0.004;
      const toneVar = (fbm(u * 34, v * 34, 3) - 0.5) * 0.045;

      // Rich warm sun-bronzed warrior tone matching `art_65240384.jpg` (zero muddy soot!)
      const col = [188 + toneVar * 26, 110 + toneVar * 18, 52 + toneVar * 12];

      // Golden-amber lit planes: central forehead, straight nasal bridge, high zygoma & firm chin
      const foreheadGlow = Math.exp(-Math.pow(au / 0.095, 2) - Math.pow((v - 0.395) / 0.048, 2));
      const noseDorsum = Math.exp(-Math.pow(au / 0.011, 2) - Math.pow((v - 0.532) / 0.068, 2));
      const malarGlow = Math.exp(-Math.pow((au - 0.076) / 0.042, 2) - Math.pow((v - 0.542) / 0.042, 2));
      const chinGlow = Math.exp(-Math.pow(au / 0.038, 2) - Math.pow((v - 0.755) / 0.032, 2));
      blendRGB(col, 234, 158, 84, clamp01(foreheadGlow * 0.48 + noseDorsum * 0.62 + malarGlow * 0.36 + chinGlow * 0.32));

      // Warm burnt-sienna 3/4 facial shading along outer jaw/temple & side of nose (like `art_65240384.jpg`, NOT grey/black soot!)
      const jawRimShade = smooth(0.115, 0.210, au) * smooth(0.45, 0.72, v);
      const underChinShade = smooth(0.765, 0.860, v);
      blendRGB(col, 118, 56, 22, clamp01(jawRimShade * 0.55 + underChinShade * 0.62));

      // Dramatic card-art brow overhang & deep dark orbital socket shadow (`art_65240384.jpg`!)
      const eyeSlopeV = 0.478 - (au - 0.054) * 0.24;
      const socketShadow = Math.exp(-Math.pow((au - 0.054) / 0.046, 2) - Math.pow((v - eyeSlopeV) / 0.025, 2));
      const glabellaShadow = Math.exp(-Math.pow(au / 0.020, 2) - Math.pow((v - 0.464) / 0.022, 2));
      const browFrownLine = Math.exp(-Math.pow((au - 0.009) / 0.0035, 2) - Math.pow((v - 0.450) / 0.018, 2));
      blendRGB(col, 34, 13, 6, clamp01(socketShadow * 0.92 + glabellaShadow * 0.72 + browFrownLine * 0.65));

      // Crisp planar nose side shadow & subtle nostrils
      const nosePlane = Math.exp(-Math.pow((au - 0.021) / 0.0085, 2) - Math.pow((v - 0.540) / 0.054, 2));
      const underNose = Math.exp(-Math.pow(au / 0.024, 2) - Math.pow((v - 0.606) / 0.010, 2));
      blendRGB(col, 108, 48, 20, clamp01(nosePlane * 0.54 + underNose * 0.68));
      const nostril = Math.exp(-Math.pow((au - 0.013) / 0.0052, 2) - Math.pow((v - 0.599) / 0.0042, 2));
      blendRGB(col, 24, 10, 6, nostril * 0.92);

      // Subtle lean cheek plane definition (warm sienna, subtle & clean!)
      const leanHollow = Math.exp(-Math.pow((au - 0.112) / 0.032, 2) - Math.pow((v - 0.640) / 0.065, 2));
      blendRGB(col, 132, 66, 28, leanHollow * 0.34);

      const nasolab = distSeg(au, v, 0.026, 0.596, 0.048, 0.676);
      const nasolabShade = (1 - smooth(0.002, 0.007, nasolab)) * 0.26;
      blendRGB(col, 114, 54, 24, nasolabShade);

      // Wide, stoic, firm clenched warrior mouth (`art_65240384.jpg` — masculine width, zero pucker!)
      const mouthCurveY = 0.674 + Math.pow(au / 0.052, 2) * 0.010;
      const inMouthW = 1 - smooth(0.040, 0.055, au);
      const upperLip = inMouthW * Math.exp(-Math.pow((v - (mouthCurveY - 0.007)) / 0.006, 2));
      const lowerLip = inMouthW * (1 - smooth(0.032, 0.046, au)) * Math.exp(-Math.pow((v - (mouthCurveY + 0.009)) / 0.007, 2));
      const mouthSeam = inMouthW * (1 - smooth(0.0014, 0.0034, Math.abs(v - mouthCurveY)));
      const chinGroove = (1 - smooth(0.026, 0.044, au)) * Math.exp(-Math.pow((v - 0.706) / 0.0075, 2));

      blendRGB(col, 128, 62, 34, upperLip * 0.62);
      blendRGB(col, 182, 106, 62, lowerLip * 0.45);
      blendRGB(col, 28, 11, 7, mouthSeam * 0.92);
      blendRGB(col, 98, 46, 20, chinGroove * 0.52);

      // Feathered M-shaped widow's-peak hairline & sharp temple sideburn roots (`art_65240384.jpg`!)
      // Eliminates any harsh boundary between forehead skin and sculpted 3D hair locks!
      const widowPeak = (1 - smooth(0.0, 0.048, au)) * 0.042;
      const templeArch = smooth(0.048, 0.115, au) * 0.022;
      const sideburnDrop = smooth(0.135, 0.185, au) * 0.28;
      const hairStrandJag = (Math.sin(du * Math.PI * 68) * 0.5 + 0.5) * 0.014 + (fbm(u * 48, v * 16, 2) - 0.5) * 0.012;
      const hairlineV = 0.322 + widowPeak - templeArch + sideburnDrop + hairStrandJag;
      const hairRootMask = 1 - smooth(hairlineV - 0.018, hairlineV + 0.008, v);
      const hairCastShadow = (1 - smooth(hairlineV, hairlineV + 0.034, v)) * (1 - hairRootMask);
      blendRGB(col, 96, 44, 18, hairCastShadow * 0.48);
      blendRGB(col, 16, 12, 16, hairRootMask * 0.96);

      hgt[idx] = 0.52 - microPore - mouthSeam * 0.032 - nasolabShade * 0.012 + (upperLip + lowerLip) * 0.010 + hairRootMask * 0.018;

      const o = idx * 4;
      alb[o] = clamp255(col[0]);
      alb[o + 1] = clamp255(col[1]);
      alb[o + 2] = clamp255(col[2]);
      alb[o + 3] = 255;

      ao[idx] = clamp01(0.98 - socketShadow * 0.62 - glabellaShadow * 0.38 - nostril * 0.72 - mouthSeam * 0.60 - hairCastShadow * 0.25);
      const sheen = noseDorsum * 0.14 + foreheadGlow * 0.12 + malarGlow * 0.12 + lowerLip * 0.14;
      rgh[idx] = clamp01(0.54 - sheen + hairRootMask * 0.14);
      met[idx] = 0.0;
    }
  }

  return {
    albedo: writePNG(path.join(dir, 'face_albedo.png'), W, H, alb),
    normal: writeNormalFromHeight(path.join(dir, 'face_normal.png'), W, H, hgt, 1.35, false),
    orm: writeORMPNG(path.join(dir, 'face_orm.png'), W, H, ao, rgh, met),
  };
}

// ============================================================
// 4. Intense Blazing Crimson-Scarlet Warrior Eyes (Official Art Glow!)
// ============================================================
function generateEyeIrisSuite(dir) {
  const W = 512, H = 512;
  const alb = Buffer.allocUnsafe(W * H * 4);
  const emi = Buffer.allocUnsafe(W * H * 4);

  for (let y = 0; y < H; y++) {
    const v = y / (H - 1);
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1);
      const dx = (u - 0.5) * 2.0;
      const dy = (v - 0.5) * 2.0;
      const r = Math.hypot(dx * 1.15, dy * 1.15);
      const ang = Math.atan2(dy, dx);

      const glowCore = Math.exp(-Math.pow(r / 0.40, 2));
      const irisMask = 1 - smooth(0.46, 0.66, r);
      const fibers = 0.75 + 0.25 * Math.sin(ang * 32 + fbm(dx * 6 + 3, dy * 6 + 3, 2) * 3.5);

      const col = [24, 6, 6]; // deep dark shadowed eye socket corner (`art_65240384.jpg`!)
      blendRGB(col, 156, 12, 12, (1 - smooth(0.50, 0.88, r)) * 0.92);
      blendRGB(col, 238, 22, 18, irisMask * fibers);
      blendRGB(col, 255, 64, 38, glowCore * 0.78);

      const o = (y * W + x) * 4;
      alb[o] = clamp255(col[0]);
      alb[o + 1] = clamp255(col[1]);
      alb[o + 2] = clamp255(col[2]);
      alb[o + 3] = 255;

      const em = clamp01((1 - smooth(0.38, 0.84, r)) * 0.96);
      emi[o]     = clamp255(245 * em + 10 * glowCore);
      emi[o + 1] = clamp255(18  * em + 34 * glowCore);
      emi[o + 2] = clamp255(14  * em + 16 * glowCore);
      emi[o + 3] = 255;
    }
  }

  return {
    albedo: writePNG(path.join(dir, 'eye_iris_albedo.png'), W, H, alb),
    emissive: writePNG(path.join(dir, 'eye_iris_emissive.png'), W, H, emi),
  };
}

// ============================================================
// 5. Sun-Bronzed Muscular Body Skin (Smooth Satin Sheen, Zero Orange-Peel!)
// ============================================================
function generateBodySkinSuite(dir) {
  const W = 1024, H = 1024;
  const alb = Buffer.allocUnsafe(W * H * 4);
  const hgt = new Float32Array(W * H);
  const ao = new Float32Array(W * H);
  const rgh = new Float32Array(W * H);
  const met = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = y * W + x;

      const [poreD] = voronoi(u * 210, v * 210);
      const microPore = clamp01(1 - poreD * 1.5) * 0.0035;
      const mottle = (fbm(u * 20, v * 20, 3) - 0.5) * 0.055;
      const muscleFiber = Math.sin(u * Math.PI * 34 + fbm(u * 8, v * 8, 2) * 2.5) * 0.0022;

      hgt[idx] = 0.5 - microPore + muscleFiber;

      const grad = 0.86 + 0.22 * Math.sin(v * Math.PI);
      const cleftAO = 0.92 + 0.08 * Math.cos(u * Math.PI * 2);
      const o = idx * 4;
      alb[o]     = clamp255((184 + mottle * 32) * grad);
      alb[o + 1] = clamp255((104 + mottle * 22) * grad);
      alb[o + 2] = clamp255((46  + mottle * 12) * grad);
      alb[o + 3] = 255;

      ao[idx] = clamp01(0.96 * cleftAO);
      rgh[idx] = clamp01(0.45 + mottle * 0.12);
      met[idx] = 0.0;
    }
  }

  return {
    albedo: writePNG(path.join(dir, 'skin_albedo.png'), W, H, alb),
    normal: writeNormalFromHeight(path.join(dir, 'skin_normal.png'), W, H, hgt, 1.25, true),
    orm: writeORMPNG(path.join(dir, 'skin_orm.png'), W, H, ao, rgh, met),
  };
}

// ============================================================
// 6. Velvety Raven-Black Multi-Strand Hair (Warm Espresso-Plum Sheen, Zero Plastic Hose!)
// ============================================================
function generateHairSuite(dir) {
  const W = 1024, H = 1024;
  const alb = Buffer.allocUnsafe(W * H * 4);
  const hgt = new Float32Array(W * H);
  const ao = new Float32Array(W * H);
  const rgh = new Float32Array(W * H);
  const met = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = y * W + x;

      const lockClump = fbm(u * 36, v * 5, 3);
      const fineStrand = valueNoise(u * 260, v * 12);
      const microStrand = Math.sin(u * Math.PI * 220 + lockClump * 6.0) * 0.5 + 0.5;

      hgt[idx] = 0.45 + lockClump * 0.042 + fineStrand * 0.015 + microStrand * 0.007;

      // Sleek jet-black hair with warm plum-espresso ridge sheen (`art_65240384.jpg`!)
      const ridgeCrest = Math.max(
        Math.exp(-Math.pow((u - 0.25) / 0.09, 2)),
        Math.exp(-Math.pow((u - 0.75) / 0.09, 2)),
      );
      const sheenBand = Math.exp(-Math.pow((v - 0.42 - (lockClump - 0.5) * 0.10) / 0.22, 2)) * (0.45 + 0.55 * ridgeCrest);
      const rootTipAO = smooth(0.0, 0.12, v) * (1 - 0.42 * smooth(0.82, 1.0, v));

      const baseLum = (9 + lockClump * 11 + fineStrand * 7) * (0.60 + 0.40 * rootTipAO);
      const sheen = sheenBand * (18 + fineStrand * 20) * rootTipAO;

      const o = idx * 4;
      alb[o]     = clamp255(baseLum * 1.10 + sheen * 1.38);
      alb[o + 1] = clamp255(baseLum * 0.90 + sheen * 0.86);
      alb[o + 2] = clamp255(baseLum * 1.06 + sheen * 1.22);
      alb[o + 3] = 255;

      ao[idx] = clamp01(0.74 + lockClump * 0.24);
      rgh[idx] = clamp01(0.62 - sheenBand * 0.14 - fineStrand * 0.04);
      met[idx] = 0.0;
    }
  }

  return {
    albedo: writePNG(path.join(dir, 'hair_albedo.png'), W, H, alb),
    normal: writeNormalFromHeight(path.join(dir, 'hair_normal.png'), W, H, hgt, 1.5, true),
    orm: writeORMPNG(path.join(dir, 'hair_orm.png'), W, H, ao, rgh, met),
  };
}

// ============================================================
// 7. Heavy Indigo-Violet Martial Twill Gi & Geometric Triangle Collar
// ============================================================
function generateTunicSuite(dir) {
  const W = 1024, H = 1024;
  const alb = Buffer.allocUnsafe(W * H * 4);
  const hgt = new Float32Array(W * H);
  const ao = new Float32Array(W * H);
  const rgh = new Float32Array(W * H);
  const met = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = y * W + x;

      const twill = Math.sin((x + y) * 1.1) * 0.004;
      const wrinkle = (ridgedFbm(u * 8, v * 12, 3) - 0.5) * 0.04;

      hgt[idx] = 0.5 + twill + wrinkle;

      const shade = 0.88 + 0.14 * Math.sin(v * Math.PI) + wrinkle * 2.2;
      const o = idx * 4;
      alb[o]     = clamp255(60 * shade);
      alb[o + 1] = clamp255(44 * shade);
      alb[o + 2] = clamp255(96 * shade);
      alb[o + 3] = 255;

      ao[idx] = clamp01(0.95 + wrinkle * 2.0);
      rgh[idx] = 0.84;
      met[idx] = 0.0;
    }
  }

  return {
    albedo: writePNG(path.join(dir, 'tunic_albedo.png'), W, H, alb),
    normal: writeNormalFromHeight(path.join(dir, 'tunic_normal.png'), W, H, hgt, 2.0, true),
    orm: writeORMPNG(path.join(dir, 'tunic_orm.png'), W, H, ao, rgh, met),
  };
}

function generateCollarSuite(dir) {
  const W = 1024, H = 512;
  const alb = Buffer.allocUnsafe(W * H * 4);
  const hgt = new Float32Array(W * H);
  const ao = new Float32Array(W * H);
  const rgh = new Float32Array(W * H);
  const met = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    const v = y / (H - 1);
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1);
      const idx = y * W + x;

      // 2-row bold interlocking Teal & Magenta-Plum triangles matching `art_65240384.jpg` 1:1!
      const tiles = 16;
      const row = v < 0.5 ? 0 : 1;
      const lv = row === 0 ? v * 2 : (v - 0.5) * 2;
      const phase = ((u * tiles) + (row * 0.5)) % 1;
      const triWave = 1 - Math.abs(phase * 2 - 1);
      const dSeam = lv - (0.06 + 0.88 * triWave);
      const isPlum = smooth(-0.025, 0.025, dSeam);

      const weave = Math.sin((x * 0.7 + y * 0.7)) * 0.004;
      const teal = [64, 198, 174];
      const plum = [146, 62, 156];
      const col = [
        mix(teal[0], plum[0], isPlum),
        mix(teal[1], plum[1], isPlum),
        mix(teal[2], plum[2], isPlum),
      ];

      const edgeDist = Math.min(v, 1 - v);
      const midSeam = Math.abs(v - 0.5);
      const piping = Math.max(1 - smooth(0.035, 0.062, edgeDist), (1 - smooth(0.010, 0.026, midSeam)) * 0.80);
      const seamLine = 1 - smooth(0.015, 0.038, Math.abs(dSeam));
      blendRGB(col, 24, 16, 40, Math.max(piping * 0.92, seamLine * 0.84));

      hgt[idx] = 0.52 + weave + piping * 0.035 - seamLine * 0.030;

      const o = idx * 4;
      alb[o] = clamp255(col[0]);
      alb[o + 1] = clamp255(col[1]);
      alb[o + 2] = clamp255(col[2]);
      alb[o + 3] = 255;

      ao[idx] = clamp01(0.96 - seamLine * 0.38);
      rgh[idx] = 0.72;
      met[idx] = 0.0;
    }
  }

  return {
    albedo: writePNG(path.join(dir, 'collar_albedo.png'), W, H, alb),
    normal: writeNormalFromHeight(path.join(dir, 'collar_normal.png'), W, H, hgt, 2.0, true),
    orm: writeORMPNG(path.join(dir, 'collar_orm.png'), W, H, ao, rgh, met),
  };
}

// ============================================================
// 8. Heavy Matte Burnt-Orange Martial Cotton Trousers & Sash
// ============================================================
function generatePantsSuite(dir) {
  const W = 1024, H = 1024;
  const alb = Buffer.allocUnsafe(W * H * 4);
  const hgt = new Float32Array(W * H);
  const ao = new Float32Array(W * H);
  const rgh = new Float32Array(W * H);
  const met = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = y * W + x;

      const fineTwill = Math.sin((x + y * 1.4) * 1.2) * 0.003;
      const softCrease = (ridgedFbm(u * 7, v * 11, 4) - 0.5) * 0.045;

      hgt[idx] = 0.5 + fineTwill + softCrease;

      const shade = 0.92 + softCrease * 2.4 - 0.08 * smooth(0.84, 1.0, v);
      const o = idx * 4;
      alb[o]     = clamp255(208 * shade);
      alb[o + 1] = clamp255(82  * shade);
      alb[o + 2] = clamp255(30  * shade);
      alb[o + 3] = 255;

      ao[idx] = clamp01(0.95 + softCrease * 2.2);
      rgh[idx] = 0.86;
      met[idx] = 0.0;
    }
  }

  return {
    albedo: writePNG(path.join(dir, 'pants_albedo.png'), W, H, alb),
    normal: writeNormalFromHeight(path.join(dir, 'pants_normal.png'), W, H, hgt, 2.0, true),
    orm: writeORMPNG(path.join(dir, 'pants_orm.png'), W, H, ao, rgh, met),
  };
}

function generateSashSuite(dir) {
  const W = 512, H = 512;
  const alb = Buffer.allocUnsafe(W * H * 4);
  const hgt = new Float32Array(W * H);
  const ao = new Float32Array(W * H);
  const rgh = new Float32Array(W * H);
  const met = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = y * W + x;

      const pleat = Math.sin(v * Math.PI * 10 + fbm(u * 6, v * 6, 2) * 1.4);
      hgt[idx] = 0.5 + pleat * 0.035;

      const shade = 0.86 + pleat * 0.14;
      const o = idx * 4;
      alb[o]     = clamp255(168 * shade);
      alb[o + 1] = clamp255(58  * shade);
      alb[o + 2] = clamp255(26  * shade);
      alb[o + 3] = 255;

      ao[idx] = clamp01(0.90 + pleat * 0.12);
      rgh[idx] = 0.84;
      met[idx] = 0.0;
    }
  }

  return {
    albedo: writePNG(path.join(dir, 'sash_albedo.png'), W, H, alb),
    normal: writeNormalFromHeight(path.join(dir, 'sash_normal.png'), W, H, hgt, 2.0, true),
    orm: writeORMPNG(path.join(dir, 'sash_orm.png'), W, H, ao, rgh, met),
  };
}

// ============================================================
// 9. Supple Weathered Olive-Umber Calfskin Combat Boots (Official Art Lower-Right Boot!)
// ============================================================
function generateBootsSuite(dir) {
  const W = 1024, H = 1024;
  const alb = Buffer.allocUnsafe(W * H * 4);
  const hgt = new Float32Array(W * H);
  const ao = new Float32Array(W * H);
  const rgh = new Float32Array(W * H);
  const met = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const idx = y * W + x;

      const [, edgeD] = voronoi(u * 180, v * 180);
      const microGrain = smooth(0.02, 0.20, edgeD) * 0.007;
      const crease = (ridgedFbm(u * 10, v * 16, 4) - 0.5) * 0.030;
      const wear = fbm(u * 7, v * 7, 3);

      const seamDist = Math.min(Math.abs(u - 0.25), Math.abs(u - 0.75));
      const seamGroove = 1 - smooth(0.003, 0.008, seamDist);

      // Supple warm olive-umber calfskin leather + subtle toe scuff striations (`art_65240384.jpg` lower-right boot!)
      const toeScuff = smooth(0.65, 0.96, v) * (Math.sin(u * Math.PI * 52 + fbm(u * 12, v * 12, 2) * 2.0) * 0.5 + 0.5) * 0.016;
      hgt[idx] = 0.50 + microGrain + crease - toeScuff - seamGroove * 0.035;

      const burnish = 0.84 + wear * 0.28 + crease * 1.8 - toeScuff * 3.5;
      const col = [
        134 * burnish,
        98  * burnish,
        54  * burnish,
      ];
      blendRGB(col, 48, 34, 18, seamGroove * 0.68);

      const o = idx * 4;
      alb[o] = clamp255(col[0]);
      alb[o + 1] = clamp255(col[1]);
      alb[o + 2] = clamp255(col[2]);
      alb[o + 3] = 255;

      ao[idx] = clamp01(0.94 + crease * 1.5 - seamGroove * 0.35);
      rgh[idx] = clamp01(0.58 - wear * 0.16);
      met[idx] = 0.02;
    }
  }

  return {
    albedo: writePNG(path.join(dir, 'boots_albedo.png'), W, H, alb),
    normal: writeNormalFromHeight(path.join(dir, 'boots_normal.png'), W, H, hgt, 1.7, true),
    orm: writeORMPNG(path.join(dir, 'boots_orm.png'), W, H, ao, rgh, met),
  };
}

export function generateGardnaTextures(dir) {
  fs.mkdirSync(dir, { recursive: true });
  return {
    bronze: generateBronzeSuite(dir),
    purple: generatePurpleVisorSuite(dir),
    face: generateFaceSuite(dir),
    eye: generateEyeIrisSuite(dir),
    skin: generateBodySkinSuite(dir),
    hair: generateHairSuite(dir),
    tunic: generateTunicSuite(dir),
    collar: generateCollarSuite(dir),
    pants: generatePantsSuite(dir),
    sash: generateSashSuite(dir),
    boots: generateBootsSuite(dir),
  };
}
