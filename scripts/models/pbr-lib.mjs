// ============================================================
// Parametric PBR Texture Generator Library (Official Art Edition)
// Generates calibrated micro-scale BaseColor + Tangent Normal + ORM + Emissive PNGs
// Strict micro-normal derivative limits: zero corrugated/orange-peel artifacts!
// ============================================================
import fs from 'node:fs';
import path from 'node:path';
import { writePNG } from './tex-gen.mjs';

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

export function fbm(x, y, oct = 4) {
  let v = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < oct; i++) {
    v += amp * valueNoise(x * freq, y * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return v;
}

export function voronoi(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let d1 = 99, d2 = 99;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx + hash2(ix + dx, iy + dy) * 0.82 + 0.09;
      const cy = iy + dy + hash2(ix + dx + 97, iy + dy + 193) * 0.82 + 0.09;
      const d = Math.hypot(x - cx, y - cy);
      if (d < d1) { d2 = d1; d1 = d; }
      else if (d < d2) { d2 = d; }
    }
  }
  return [d1, d2 - d1];
}

export function writeNormalFromHeight(outPath, W, H, heightArr, strength = 0.48, wrap = true) {
  const rgba = Buffer.allocUnsafe(W * H * 4);
  const idx = (x, y) => {
    const xx = wrap ? ((x % W) + W) % W : Math.max(0, Math.min(W - 1, x));
    const yy = wrap ? ((y % H) + H) % H : Math.max(0, Math.min(H - 1, y));
    return yy * W + xx;
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const tl = heightArr[idx(x - 1, y - 1)], t = heightArr[idx(x, y - 1)], tr = heightArr[idx(x + 1, y - 1)];
      const l = heightArr[idx(x - 1, y)], r = heightArr[idx(x + 1, y)];
      const bl = heightArr[idx(x - 1, y + 1)], b = heightArr[idx(x, y + 1)], br = heightArr[idx(x + 1, y + 1)];
      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dX * strength, ny = dY * strength, nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      const o = (y * W + x) * 4;
      rgba[o] = clamp255((nx * 0.5 + 0.5) * 255);
      rgba[o + 1] = clamp255((ny * 0.5 + 0.5) * 255);
      rgba[o + 2] = clamp255((nz * 0.5 + 0.5) * 255);
      rgba[o + 3] = 255;
    }
  }
  return writePNG(outPath, W, H, rgba);
}

/** Build a MeshPart materialHint from a generated PBR map bundle */
export function matFromMaps(name, maps, extra = {}) {
  return {
    name,
    color: [1, 1, 1, 1],
    metallic: maps.metallic ?? 1.0,
    roughness: maps.roughness ?? 1.0,
    texturePath: maps.base,
    normalTexturePath: maps.normal,
    metallicRoughnessTexturePath: maps.orm,
    occlusionTexturePath: maps.orm,
    ...(maps.emissive ? { emissiveTexturePath: maps.emissive, emissive: extra.emissiveFactor ?? [1, 1, 1] } : {}),
    ...extra,
  };
}

/** 1. Realistic Skin / Creature Hide PBR Set */
export function makeSkinSet(dir, key, opts = {}) {
  const {
    base = [235, 192, 158],
    shadow = [188, 134, 102],
    warm = [244, 168, 142],
    rough = 0.52,
    metallic = 0.02,
    normalStrength = 0.34,
    size = 384,
  } = opts;
  const pBase = path.join(dir, `${key}_base.png`);
  const pNorm = path.join(dir, `${key}_norm.png`);
  const pOrm = path.join(dir, `${key}_orm.png`);
  if (fs.existsSync(pBase) && fs.existsSync(pNorm) && fs.existsSync(pOrm)) {
    return { base: pBase, normal: pNorm, orm: pOrm, metallic: 1, roughness: 1 };
  }
  const W = size, H = size;
  const col = Buffer.allocUnsafe(W * H * 4);
  const orm = Buffer.allocUnsafe(W * H * 4);
  const hgt = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const dermis = fbm(u * 9, v * 9, 4);
      const pores = valueNoise(u * 88, v * 88);
      const blush = Math.exp(-Math.pow((v - 0.52) / 0.28, 2)) * 0.22;
      const shade = smooth(0.15, 0.85, dermis);
      let r = mix(shadow[0], base[0], 0.35 + shade * 0.65);
      let g = mix(shadow[1], base[1], 0.35 + shade * 0.65);
      let b = mix(shadow[2], base[2], 0.35 + shade * 0.65);
      r = mix(r, warm[0], blush * 0.45);
      g = mix(g, warm[1], blush * 0.35);
      b = mix(b, warm[2], blush * 0.35);
      const micro = (pores - 0.5) * 4.5;
      const o = (y * W + x) * 4;
      col[o] = clamp255(r + micro);
      col[o + 1] = clamp255(g + micro * 0.85);
      col[o + 2] = clamp255(b + micro * 0.75);
      col[o + 3] = 255;

      hgt[y * W + x] = dermis * 0.08 + pores * 0.04;
      const ao = clamp01(0.90 + dermis * 0.10 - (1 - pores) * 0.03);
      const rg = clamp01(rough + (0.5 - pores) * 0.05);
      orm[o] = clamp255(ao * 255);
      orm[o + 1] = clamp255(rg * 255);
      orm[o + 2] = clamp255(metallic * 255);
      orm[o + 3] = 255;
    }
  }
  writePNG(pBase, W, H, col);
  writeNormalFromHeight(pNorm, W, H, hgt, normalStrength, true);
  writePNG(pOrm, W, H, orm);
  return { base: pBase, normal: pNorm, orm: pOrm, metallic: 1, roughness: 1 };
}

/** 2. Stylized-Realistic Anime/Creature Iris Eye Set (frontCenterUV: u=0.5, v=0.5 is pupil center!) */
export function makeEyeSet(dir, key, opts = {}) {
  const {
    sclera = [246, 247, 252],
    irisOuter = [38, 62, 165],
    irisInner = [110, 188, 255],
    pupil = [12, 14, 24],
    irisRadius = 0.25,
    pupilRadius = 0.10,
    glow = false,
    size = 384,
  } = opts;
  const pBase = path.join(dir, `${key}_base.png`);
  const pNorm = path.join(dir, `${key}_norm.png`);
  const pOrm = path.join(dir, `${key}_orm.png`);
  const pEmi = glow ? path.join(dir, `${key}_emi.png`) : null;
  if (fs.existsSync(pBase) && fs.existsSync(pNorm) && fs.existsSync(pOrm) && (!pEmi || fs.existsSync(pEmi))) {
    return { base: pBase, normal: pNorm, orm: pOrm, emissive: pEmi, metallic: 1, roughness: 1 };
  }
  const W = size, H = size;
  const col = Buffer.allocUnsafe(W * H * 4);
  const orm = Buffer.allocUnsafe(W * H * 4);
  const emi = glow ? Buffer.allocUnsafe(W * H * 4) : null;
  const hgt = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const dx = (u - 0.5) * 1.35, dy = (v - 0.5);
      const d = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      let r = sclera[0], g = sclera[1], b = sclera[2];
      // Subtle upper eyelid AO shadow on sclera
      const lidShade = smooth(0.35, 0.48, 0.5 - v) * 0.22;
      r *= (1 - lidShade); g *= (1 - lidShade); b *= (1 - lidShade * 0.8);

      let eAmt = 0;
      if (d < irisRadius) {
        const t = d / irisRadius;
        const radialFibers = 0.5 + 0.5 * Math.sin(ang * 34 + valueNoise(u * 24, v * 24) * 2.5);
        const innerGlow = smooth(0.88, 0.22, t);
        const limbal = smooth(0.76, 0.98, t);
        const k = clamp01(innerGlow * 0.78 + radialFibers * 0.22);
        r = mix(irisOuter[0], irisInner[0], k) * (1 - limbal * 0.58);
        g = mix(irisOuter[1], irisInner[1], k) * (1 - limbal * 0.58);
        b = mix(irisOuter[2], irisInner[2], k) * (1 - limbal * 0.58);
        // Lower crescent bounce highlight inside iris
        if (dy > 0.02 && t > 0.35 && t < 0.82) {
          const cres = smooth(0.02, 0.12, dy) * (1 - limbal);
          r = mix(r, Math.min(255, irisInner[0] * 1.28), cres * 0.55);
          g = mix(g, Math.min(255, irisInner[1] * 1.28), cres * 0.55);
          b = mix(b, Math.min(255, irisInner[2] * 1.28), cres * 0.55);
        }
        eAmt = 0.65 * (1 - limbal * 0.5);
      }
      if (d < pupilRadius) {
        const pt = smooth(pupilRadius * 0.75, pupilRadius, d);
        r = mix(pupil[0], r, pt);
        g = mix(pupil[1], g, pt);
        b = mix(pupil[2], b, pt);
        eAmt *= pt;
      }
      // Crisp primary + secondary anime cornea catchlights!
      const hl1 = Math.hypot(dx + 0.085, dy + 0.078);
      const hl2 = Math.hypot(dx - 0.072, dy - 0.068);
      if (hl1 < 0.042) {
        const k = 1 - smooth(0.018, 0.042, hl1);
        r = mix(r, 255, k * 0.96); g = mix(g, 255, k * 0.96); b = mix(b, 255, k * 0.96);
      } else if (hl2 < 0.022) {
        const k = 1 - smooth(0.008, 0.022, hl2);
        r = mix(r, 255, k * 0.82); g = mix(g, 255, k * 0.82); b = mix(b, 255, k * 0.82);
      }

      const o = (y * W + x) * 4;
      col[o] = clamp255(r); col[o + 1] = clamp255(g); col[o + 2] = clamp255(b); col[o + 3] = 255;
      hgt[y * W + x] = d < irisRadius ? (1 - d / irisRadius) * 0.03 : 0;
      orm[o] = 250;
      orm[o + 1] = clamp255((d < irisRadius ? 0.08 : 0.18) * 255); // glossy wet cornea!
      orm[o + 2] = 0;
      orm[o + 3] = 255;
      if (emi) {
        emi[o] = clamp255(r * eAmt);
        emi[o + 1] = clamp255(g * eAmt);
        emi[o + 2] = clamp255(b * eAmt);
        emi[o + 3] = 255;
      }
    }
  }
  writePNG(pBase, W, H, col);
  writeNormalFromHeight(pNorm, W, H, hgt, 0.18, false);
  writePNG(pOrm, W, H, orm);
  if (emi && pEmi) writePNG(pEmi, W, H, emi);
  return { base: pBase, normal: pNorm, orm: pOrm, emissive: pEmi, metallic: 1, roughness: 1 };
}

/** 3. Anisotropic Hair / Fur / Mane Strand PBR Set (V = root->tip, U = across strand) */
export function makeHairSet(dir, key, opts = {}) {
  const {
    root = [20, 14, 34],
    mid = [46, 30, 74],
    tip = [92, 54, 128],
    rough = 0.38,
    metallic = 0.06,
    normalStrength = 0.52,
    size = 384,
  } = opts;
  const pBase = path.join(dir, `${key}_base.png`);
  const pNorm = path.join(dir, `${key}_norm.png`);
  const pOrm = path.join(dir, `${key}_orm.png`);
  if (fs.existsSync(pBase) && fs.existsSync(pNorm) && fs.existsSync(pOrm)) {
    return { base: pBase, normal: pNorm, orm: pOrm, metallic: 1, roughness: 1 };
  }
  const W = size, H = size;
  const col = Buffer.allocUnsafe(W * H * 4);
  const orm = Buffer.allocUnsafe(W * H * 4);
  const hgt = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const strandFine = valueNoise(u * 140, v * 8);
      const strandClump = fbm(u * 36, v * 4, 3);
      const sheenBand = Math.exp(-Math.pow((v - 0.38 + (strandClump - 0.5) * 0.10) / 0.15, 2)) * 0.28;
      let r = v < 0.5 ? mix(root[0], mid[0], v * 2) : mix(mid[0], tip[0], (v - 0.5) * 2);
      let g = v < 0.5 ? mix(root[1], mid[1], v * 2) : mix(mid[1], tip[1], (v - 0.5) * 2);
      let b = v < 0.5 ? mix(root[2], mid[2], v * 2) : mix(mid[2], tip[2], (v - 0.5) * 2);
      const sv = 0.84 + strandClump * 0.22 + (strandFine - 0.5) * 0.14 + sheenBand;
      const o = (y * W + x) * 4;
      col[o] = clamp255(r * sv);
      col[o + 1] = clamp255(g * sv);
      col[o + 2] = clamp255(b * sv);
      col[o + 3] = 255;

      hgt[y * W + x] = strandClump * 0.12 + strandFine * 0.06;
      const ao = clamp01(0.76 + strandClump * 0.24);
      orm[o] = clamp255(ao * 255);
      orm[o + 1] = clamp255(clamp01(rough - sheenBand * 0.25 + (0.5 - strandFine) * 0.06) * 255);
      orm[o + 2] = clamp255(metallic * 255);
      orm[o + 3] = 255;
    }
  }
  writePNG(pBase, W, H, col);
  writeNormalFromHeight(pNorm, W, H, hgt, normalStrength, true);
  writePNG(pOrm, W, H, orm);
  return { base: pBase, normal: pNorm, orm: pOrm, metallic: 1, roughness: 1 };
}

/** 4. Forged / Enameled / Gilded Armor & Weapon Metal PBR Set */
export function makeMetalSet(dir, key, opts = {}) {
  const {
    base = [192, 198, 212],
    edge = [238, 242, 250],
    dark = [92, 98, 116],
    metallic = 0.88,
    rough = 0.26,
    normalStrength = 0.42,
    size = 384,
  } = opts;
  const pBase = path.join(dir, `${key}_base.png`);
  const pNorm = path.join(dir, `${key}_norm.png`);
  const pOrm = path.join(dir, `${key}_orm.png`);
  if (fs.existsSync(pBase) && fs.existsSync(pNorm) && fs.existsSync(pOrm)) {
    return { base: pBase, normal: pNorm, orm: pOrm, metallic: 1, roughness: 1 };
  }
  const W = size, H = size;
  const col = Buffer.allocUnsafe(W * H * 4);
  const orm = Buffer.allocUnsafe(W * H * 4);
  const hgt = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const brush = valueNoise(u * 96, v * 12);
      const patina = fbm(u * 10, v * 10, 4);
      const borderWear = Math.max(
        smooth(0.10, 0.01, Math.min(u, 1 - u)),
        smooth(0.10, 0.01, Math.min(v, 1 - v)),
      ) * 0.35;
      let r = mix(dark[0], base[0], 0.35 + patina * 0.65);
      let g = mix(dark[1], base[1], 0.35 + patina * 0.65);
      let b = mix(dark[2], base[2], 0.35 + patina * 0.65);
      r = mix(r, edge[0], borderWear + (brush - 0.5) * 0.14);
      g = mix(g, edge[1], borderWear + (brush - 0.5) * 0.14);
      b = mix(b, edge[2], borderWear + (brush - 0.5) * 0.14);
      const o = (y * W + x) * 4;
      col[o] = clamp255(r); col[o + 1] = clamp255(g); col[o + 2] = clamp255(b); col[o + 3] = 255;

      hgt[y * W + x] = patina * 0.08 + brush * 0.04;
      const ao = clamp01(0.84 + patina * 0.16);
      const rg = clamp01(rough + (0.5 - brush) * 0.06 - borderWear * 0.08);
      orm[o] = clamp255(ao * 255);
      orm[o + 1] = clamp255(rg * 255);
      orm[o + 2] = clamp255(metallic * 255);
      orm[o + 3] = 255;
    }
  }
  writePNG(pBase, W, H, col);
  writeNormalFromHeight(pNorm, W, H, hgt, normalStrength, true);
  writePNG(pOrm, W, H, orm);
  return { base: pBase, normal: pNorm, orm: pOrm, metallic: 1, roughness: 1 };
}

/** 5. Tailored Cloth / Velvet / Supple Calfskin Leather PBR Set */
export function makeFabricSet(dir, key, opts = {}) {
  const {
    base = [42, 48, 86],
    fold = [22, 25, 52],
    highlight = [68, 76, 124],
    rough = 0.68,
    metallic = 0.04,
    leather = false,
    normalStrength = 0.42,
    size = 384,
  } = opts;
  const pBase = path.join(dir, `${key}_base.png`);
  const pNorm = path.join(dir, `${key}_norm.png`);
  const pOrm = path.join(dir, `${key}_orm.png`);
  if (fs.existsSync(pBase) && fs.existsSync(pNorm) && fs.existsSync(pOrm)) {
    return { base: pBase, normal: pNorm, orm: pOrm, metallic: 1, roughness: 1 };
  }
  const W = size, H = size;
  const col = Buffer.allocUnsafe(W * H * 4);
  const orm = Buffer.allocUnsafe(W * H * 4);
  const hgt = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const drape = fbm(u * 6.5, v * 4.5, 4);
      let grain;
      if (leather) {
        const [, edgeDist] = voronoi(u * 42, v * 42);
        grain = smooth(0.02, 0.22, edgeDist);
      } else {
        const warp = 0.5 + 0.5 * Math.sin((u * 140 + v * 140) * Math.PI);
        const weft = 0.5 + 0.5 * Math.sin((u * 140 - v * 140) * Math.PI);
        grain = 0.5 * warp + 0.5 * weft;
      }
      let r = mix(fold[0], base[0], smooth(0.18, 0.72, drape));
      let g = mix(fold[1], base[1], smooth(0.18, 0.72, drape));
      let b = mix(fold[2], base[2], smooth(0.18, 0.72, drape));
      const crest = smooth(0.62, 0.92, drape) * 0.42;
      r = mix(r, highlight[0], crest) + (grain - 0.5) * 6;
      g = mix(g, highlight[1], crest) + (grain - 0.5) * 6;
      b = mix(b, highlight[2], crest) + (grain - 0.5) * 6;

      const o = (y * W + x) * 4;
      col[o] = clamp255(r); col[o + 1] = clamp255(g); col[o + 2] = clamp255(b); col[o + 3] = 255;
      hgt[y * W + x] = drape * 0.08 + grain * 0.045;
      const ao = clamp01(0.78 + drape * 0.22);
      orm[o] = clamp255(ao * 255);
      orm[o + 1] = clamp255(clamp01(rough + (0.5 - grain) * 0.06 - crest * 0.08) * 255);
      orm[o + 2] = clamp255(metallic * 255);
      orm[o + 3] = 255;
    }
  }
  writePNG(pBase, W, H, col);
  writeNormalFromHeight(pNorm, W, H, hgt, normalStrength, true);
  writePNG(pOrm, W, H, orm);
  return { base: pBase, normal: pNorm, orm: pOrm, metallic: 1, roughness: 1 };
}

/** 6. Imbricated Dragon / Reptile / Sea-Serpent Scale PBR Set */
export function makeScaleSet(dir, key, opts = {}) {
  const {
    base = [216, 228, 246],
    ridge = [245, 250, 255],
    crevice = [132, 152, 188],
    metallic = 0.42,
    rough = 0.32,
    scaleFreq = 22,
    normalStrength = 0.58,
    size = 384,
  } = opts;
  const pBase = path.join(dir, `${key}_base.png`);
  const pNorm = path.join(dir, `${key}_norm.png`);
  const pOrm = path.join(dir, `${key}_orm.png`);
  if (fs.existsSync(pBase) && fs.existsSync(pNorm) && fs.existsSync(pOrm)) {
    return { base: pBase, normal: pNorm, orm: pOrm, metallic: 1, roughness: 1 };
  }
  const W = size, H = size;
  const col = Buffer.allocUnsafe(W * H * 4);
  const orm = Buffer.allocUnsafe(W * H * 4);
  const hgt = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const row = Math.floor(v * scaleFreq);
      const su = (u * scaleFreq + (row & 1 ? 0.5 : 0)) % 1;
      const sv = (v * scaleFreq) % 1;
      const dx = (su - 0.5) * 1.85;
      const dy = (sv - 0.35) * 1.55;
      const arch = Math.hypot(dx, dy);
      const scaleMask = 1 - smooth(0.68, 0.96, arch);
      const keel = Math.exp(-Math.pow(dx / 0.22, 2)) * scaleMask * 0.35;
      const n = fbm(u * 12, v * 12, 3);

      let r = mix(crevice[0], base[0], scaleMask * 0.85 + n * 0.15);
      let g = mix(crevice[1], base[1], scaleMask * 0.85 + n * 0.15);
      let b = mix(crevice[2], base[2], scaleMask * 0.85 + n * 0.15);
      r = mix(r, ridge[0], keel);
      g = mix(g, ridge[1], keel);
      b = mix(b, ridge[2], keel);

      const o = (y * W + x) * 4;
      col[o] = clamp255(r); col[o + 1] = clamp255(g); col[o + 2] = clamp255(b); col[o + 3] = 255;
      hgt[y * W + x] = scaleMask * 0.14 + keel * 0.06;
      orm[o] = clamp255((0.68 + scaleMask * 0.32) * 255);
      orm[o + 1] = clamp255(clamp01(rough + (1 - scaleMask) * 0.18 - keel * 0.08) * 255);
      orm[o + 2] = clamp255(metallic * 255);
      orm[o + 3] = 255;
    }
  }
  writePNG(pBase, W, H, col);
  writeNormalFromHeight(pNorm, W, H, hgt, normalStrength, true);
  writePNG(pOrm, W, H, orm);
  return { base: pBase, normal: pNorm, orm: pOrm, metallic: 1, roughness: 1 };
}

/** 7. Aged Bone / Horn / Ivory / Claw Striated PBR Set */
export function makeBoneSet(dir, key, opts = {}) {
  const {
    base = [228, 220, 202],
    root = [152, 136, 114],
    tip = [246, 242, 232],
    rough = 0.44,
    normalStrength = 0.48,
    size = 384,
  } = opts;
  const pBase = path.join(dir, `${key}_base.png`);
  const pNorm = path.join(dir, `${key}_norm.png`);
  const pOrm = path.join(dir, `${key}_orm.png`);
  if (fs.existsSync(pBase) && fs.existsSync(pNorm) && fs.existsSync(pOrm)) {
    return { base: pBase, normal: pNorm, orm: pOrm, metallic: 1, roughness: 1 };
  }
  const W = size, H = size;
  const col = Buffer.allocUnsafe(W * H * 4);
  const orm = Buffer.allocUnsafe(W * H * 4);
  const hgt = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const stria = valueNoise(u * 68, v * 8);
      const rings = 0.5 + 0.5 * Math.sin(v * Math.PI * 18 + fbm(u * 6, v * 6, 2) * 1.6);
      const rootDark = 1 - smooth(0.0, 0.28, v);
      let r = mix(base[0], tip[0], smooth(0.55, 1.0, v));
      let g = mix(base[1], tip[1], smooth(0.55, 1.0, v));
      let b = mix(base[2], tip[2], smooth(0.55, 1.0, v));
      r = mix(r, root[0], rootDark * 0.72 + (1 - rings) * 0.14);
      g = mix(g, root[1], rootDark * 0.72 + (1 - rings) * 0.14);
      b = mix(b, root[2], rootDark * 0.72 + (1 - rings) * 0.14);
      const o = (y * W + x) * 4;
      col[o] = clamp255(r + (stria - 0.5) * 10);
      col[o + 1] = clamp255(g + (stria - 0.5) * 10);
      col[o + 2] = clamp255(b + (stria - 0.5) * 10);
      col[o + 3] = 255;
      hgt[y * W + x] = stria * 0.08 + rings * 0.05;
      orm[o] = clamp255((0.80 + stria * 0.18) * 255);
      orm[o + 1] = clamp255(clamp01(rough - smooth(0.6, 1.0, v) * 0.12) * 255);
      orm[o + 2] = clamp255(0.04 * 255);
      orm[o + 3] = 255;
    }
  }
  writePNG(pBase, W, H, col);
  writeNormalFromHeight(pNorm, W, H, hgt, normalStrength, true);
  writePNG(pOrm, W, H, orm);
  return { base: pBase, normal: pNorm, orm: pOrm, metallic: 1, roughness: 1 };
}

/** 8. Glowing Gem / Energy Core PBR Set */
export function makeCrystalSet(dir, key, opts = {}) {
  const {
    base = [68, 224, 152],
    core = [195, 255, 228],
    rim = [18, 92, 64],
    size = 256,
  } = opts;
  const pBase = path.join(dir, `${key}_base.png`);
  const pNorm = path.join(dir, `${key}_norm.png`);
  const pOrm = path.join(dir, `${key}_orm.png`);
  const pEmi = path.join(dir, `${key}_emi.png`);
  if (fs.existsSync(pBase) && fs.existsSync(pEmi)) {
    return { base: pBase, normal: pNorm, orm: pOrm, emissive: pEmi, metallic: 1, roughness: 1 };
  }
  const W = size, H = size;
  const col = Buffer.allocUnsafe(W * H * 4);
  const orm = Buffer.allocUnsafe(W * H * 4);
  const emi = Buffer.allocUnsafe(W * H * 4);
  const hgt = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const d = Math.hypot(u - 0.5, v - 0.5) * 1.414;
      const cGlow = 1 - smooth(0.05, 0.78, d);
      const facets = fbm(u * 8, v * 8, 3);
      const r = mix(rim[0], mix(base[0], core[0], cGlow), 0.35 + cGlow * 0.65);
      const g = mix(rim[1], mix(base[1], core[1], cGlow), 0.35 + cGlow * 0.65);
      const b = mix(rim[2], mix(base[2], core[2], cGlow), 0.35 + cGlow * 0.65);
      const o = (y * W + x) * 4;
      col[o] = clamp255(r); col[o + 1] = clamp255(g); col[o + 2] = clamp255(b); col[o + 3] = 255;
      emi[o] = clamp255(r * (0.45 + cGlow * 0.55));
      emi[o + 1] = clamp255(g * (0.45 + cGlow * 0.55));
      emi[o + 2] = clamp255(b * (0.45 + cGlow * 0.55));
      emi[o + 3] = 255;
      hgt[y * W + x] = facets * 0.05;
      orm[o] = 255; orm[o + 1] = clamp255(0.12 * 255); orm[o + 2] = clamp255(0.18 * 255); orm[o + 3] = 255;
    }
  }
  writePNG(pBase, W, H, col);
  writeNormalFromHeight(pNorm, W, H, hgt, 0.25, true);
  writePNG(pOrm, W, H, orm);
  writePNG(pEmi, W, H, emi);
  return { base: pBase, normal: pNorm, orm: pOrm, emissive: pEmi, metallic: 1, roughness: 1 };
}
