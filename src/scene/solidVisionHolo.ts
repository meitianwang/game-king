// ============================================================
// 海马公司 Solid Vision 全息原画深度浮雕立体投影原型
//  - 基于 1:1 高清全身原画正/背面 RGBA + 连续深度场构建 3D 浮雕曲面网格
//  - 网格按 3x3 无缝扇区切分（存活时法线/UV 完全连续，破坏时沿用 Monster3D.explode 碎裂飞散）
//  - 摄像机感知正/背面切换与 Y 轴立体朝向（我方视角见披风/龙背，敌方与侧面交战运镜正面交锋）
// ============================================================
import * as THREE from 'three';
import type { AnimRefs } from './rig';

export interface SolidVisionSpec {
  frontRgba: string;
  frontDepth: string;
  backRgba: string;
  backDepth: string;
  /** 未乘 1.25 战场缩放的基础高度（米） */
  targetHeight: number;
  /** 3D 浮雕厚度（米） */
  reliefDepth: number;
  /** 正面立绘中武器/攻击朝向（+1 朝画面右，-1 朝画面左） */
  naturalFaceDir: 1 | -1;
  holoTint: number;
  floaty?: boolean;
}

export const SOLID_VISION_PROTOS: Record<number, SolidVisionSpec> = {
  // 黑魔导
  46986414: {
    frontRgba: 'holo-proto/dm_front_rgba.png',
    frontDepth: 'holo-proto/dm_front_depth.png',
    backRgba: 'holo-proto/dm_back_rgba.png',
    backDepth: 'holo-proto/dm_back_depth.png',
    targetHeight: 2.75,
    reliefDepth: 0.46,
    naturalFaceDir: 1,
    holoTint: 0xaa66ff,
  },
  // 青眼白龙
  89631139: {
    frontRgba: 'holo-proto/bewd_front_rgba.png',
    frontDepth: 'holo-proto/bewd_front_depth.png',
    backRgba: 'holo-proto/bewd_back_rgba.png',
    backDepth: 'holo-proto/bewd_back_depth.png',
    targetHeight: 3.55,
    reliefDepth: 0.62,
    naturalFaceDir: -1,
    holoTint: 0x77ddff,
  },
};

interface BuiltShell {
  textures: THREE.Texture[];
  aspect: number;
  sectors: THREE.BufferGeometry[];
  colorTex: THREE.Texture;
}

const shellCache = new Map<string, Promise<BuiltShell>>();

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function sampleGrid(img: HTMLImageElement, gw: number, gh: number): Uint8ClampedArray {
  const c = document.createElement('canvas');
  c.width = gw;
  c.height = gh;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0, gw, gh);
  return ctx.getImageData(0, 0, gw, gh).data;
}

async function buildReliefShell(
  rgbaUrl: string,
  depthUrl: string,
  targetH: number,
  reliefDepth: number,
): Promise<BuiltShell> {
  const key = `${rgbaUrl}|${targetH}|${reliefDepth}`;
  const hit = shellCache.get(key);
  if (hit) return hit;

  const job = (async () => {
    const [rgbaImg, depthImg] = await Promise.all([loadImage(rgbaUrl), loadImage(depthUrl)]);
    const aspect = rgbaImg.naturalWidth / Math.max(1, rgbaImg.naturalHeight);
    const width = targetH * aspect;

    const colorTex = new THREE.Texture(rgbaImg);
    colorTex.colorSpace = THREE.SRGBColorSpace;
    colorTex.anisotropy = 8;
    colorTex.minFilter = THREE.LinearMipmapLinearFilter;
    colorTex.magFilter = THREE.LinearFilter;
    colorTex.generateMipmaps = true;
    colorTex.needsUpdate = true;

    const cols = 90;
    const rows = 120;
    const vw = cols + 1;
    const vh = rows + 1;
    const depthPixels = sampleGrid(depthImg, vw, vh);
    const rgbaPixels = sampleGrid(rgbaImg, vw, vh);

    const posGrid = new Float32Array(vw * vh * 3);
    const uvGrid = new Float32Array(vw * vh * 2);
    const alphaGrid = new Float32Array(vw * vh);

    for (let iy = 0; iy < vh; iy++) {
      const v = 1 - iy / rows; // 0 = bottom, 1 = top
      const y = v * targetH;
      for (let ix = 0; ix < vw; ix++) {
        const u = ix / cols;
        const x = (u - 0.5) * width;
        const pIdx = (iy * vw + ix) * 4;
        const dNorm = depthPixels[pIdx] / 255;
        const aNorm = rgbaPixels[pIdx + 3] / 255;
        // 圆柱体包裹弧度 + 局部浮雕深度，侧看具备真实立体起伏
        const nx = (u - 0.5) * 2;
        const cylCurve = -0.14 * width * (nx * nx) * 0.35;
        const z = dNorm * reliefDepth + cylCurve;

        const vIdx = iy * vw + ix;
        posGrid[vIdx * 3] = x;
        posGrid[vIdx * 3 + 1] = y;
        posGrid[vIdx * 3 + 2] = z;
        uvGrid[vIdx * 2] = u;
        uvGrid[vIdx * 2 + 1] = v;
        alphaGrid[vIdx] = aNorm;
      }
    }

    // 计算整张连续曲面的平滑法线，扇区切分后边界绝无折痕
    const normGrid = new Float32Array(vw * vh * 3);
    const pL = new THREE.Vector3();
    const pR = new THREE.Vector3();
    const pD = new THREE.Vector3();
    const pU = new THREE.Vector3();
    const dx = new THREE.Vector3();
    const dy = new THREE.Vector3();
    const nrm = new THREE.Vector3();
    const readP = (ix: number, iy: number, out: THREE.Vector3) => {
      const cx = Math.max(0, Math.min(cols, ix));
      const cy = Math.max(0, Math.min(rows, iy));
      const idx = (cy * vw + cx) * 3;
      out.set(posGrid[idx], posGrid[idx + 1], posGrid[idx + 2]);
    };
    for (let iy = 0; iy < vh; iy++) {
      for (let ix = 0; ix < vw; ix++) {
        readP(ix - 1, iy, pL);
        readP(ix + 1, iy, pR);
        readP(ix, iy + 1, pD); // iy+1 is lower y
        readP(ix, iy - 1, pU); // iy-1 is higher y
        dx.subVectors(pR, pL);
        dy.subVectors(pU, pD);
        nrm.crossVectors(dx, dy).normalize();
        // 适度柔化法线，避免局部高频色块产生锐利折光噪点
        nrm.z = Math.max(0.35, nrm.z * 1.35);
        nrm.normalize();
        const idx = (iy * vw + ix) * 3;
        normGrid[idx] = nrm.x;
        normGrid[idx + 1] = nrm.y;
        normGrid[idx + 2] = nrm.z;
      }
    }

    // 切分为 3x3 扇区（剔除全透明面片），兼顾无缝整体展示与破坏碎片飞散
    const sectors: THREE.BufferGeometry[] = [];
    const secCols = 3;
    const secRows = 3;
    for (let sy = 0; sy < secRows; sy++) {
      const yStart = Math.floor((sy * rows) / secRows);
      const yEnd = Math.floor(((sy + 1) * rows) / secRows);
      for (let sx = 0; sx < secCols; sx++) {
        const xStart = Math.floor((sx * cols) / secCols);
        const xEnd = Math.floor(((sx + 1) * cols) / secCols);

        const remap = new Int32Array(vw * vh).fill(-1);
        const positions: number[] = [];
        const normals: number[] = [];
        const uvs: number[] = [];
        const indices: number[] = [];

        const getVert = (ix: number, iy: number) => {
          const gIdx = iy * vw + ix;
          if (remap[gIdx] >= 0) return remap[gIdx];
          const local = positions.length / 3;
          remap[gIdx] = local;
          positions.push(posGrid[gIdx * 3], posGrid[gIdx * 3 + 1], posGrid[gIdx * 3 + 2]);
          normals.push(normGrid[gIdx * 3], normGrid[gIdx * 3 + 1], normGrid[gIdx * 3 + 2]);
          uvs.push(uvGrid[gIdx * 2], uvGrid[gIdx * 2 + 1]);
          return local;
        };

        for (let iy = yStart; iy < yEnd; iy++) {
          for (let ix = xStart; ix < xEnd; ix++) {
            const i00 = iy * vw + ix;
            const i10 = iy * vw + (ix + 1);
            const i01 = (iy + 1) * vw + ix;
            const i11 = (iy + 1) * vw + (ix + 1);
            if (
              alphaGrid[i00] < 0.03 &&
              alphaGrid[i10] < 0.03 &&
              alphaGrid[i01] < 0.03 &&
              alphaGrid[i11] < 0.03
            ) {
              continue;
            }
            const a = getVert(ix, iy);
            const b = getVert(ix + 1, iy);
            const c = getVert(ix, iy + 1);
            const d = getVert(ix + 1, iy + 1);
            // iy increases downward, so (a=top-left, c=bottom-left, b=top-right) is CCW facing +Z
            indices.push(a, c, b, b, c, d);
          }
        }

        if (indices.length > 0) {
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
          geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
          geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
          geo.setIndex(indices);
          geo.computeBoundingSphere();
          sectors.push(geo);
        }
      }
    }

    return { textures: [colorTex], aspect, sectors, colorTex };
  })();

  shellCache.set(key, job);
  return job;
}

function makeSolidVisionMaterial(colorTex: THREE.Texture, holoTint: number): THREE.MeshStandardMaterial {
  const tint = new THREE.Color(holoTint);
  const mat = new THREE.MeshStandardMaterial({
    map: colorTex,
    emissiveMap: colorTex,
    color: new THREE.Color(0x8892a6),
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.36,
    roughness: 0.46,
    metalness: 0.12,
    alphaTest: 0.38,
    alphaToCoverage: true,
    side: THREE.DoubleSide,
  });
  mat.userData.baseEmissiveIntensity = 0.36;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHoloTint = { value: tint };
    shader.fragmentShader = `uniform vec3 uHoloTint;\n` + shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      // Solid Vision 全息边缘微辉光（保持原画纯净笔触，仅在掠射轮廓叠加淡光）
      float viewDot = abs(dot(normalize(vNormal), normalize(vViewPosition)));
      float rim = pow(clamp(1.0 - viewDot, 0.0, 1.0), 3.2);
      gl_FragColor.rgb += uHoloTint * rim * 0.22;
      #include <dithering_fragment>
      `,
    );
  };
  return mat;
}

export function isSolidVisionProtoEnabled(): boolean {
  return typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('proto') === 'holo';
}

export function hasSolidVisionProto(cardId: number): boolean {
  return isSolidVisionProtoEnabled() && Boolean(SOLID_VISION_PROTOS[cardId]);
}

export async function instantiateSolidVisionAsync(
  cardId: number,
  scale = 1.25,
): Promise<{ model: THREE.Group; anim: AnimRefs; height: number } | null> {
  const spec = SOLID_VISION_PROTOS[cardId];
  if (!spec) return null;

  const [front, back] = await Promise.all([
    buildReliefShell(spec.frontRgba, spec.frontDepth, spec.targetHeight, spec.reliefDepth),
    buildReliefShell(spec.backRgba, spec.backDepth, spec.targetHeight, spec.reliefDepth),
  ]);

  const root = new THREE.Group();
  const holoPivot = new THREE.Group();
  root.add(holoPivot);

  const frontGroup = new THREE.Group();
  const backGroup = new THREE.Group();
  const frontMat = makeSolidVisionMaterial(front.colorTex, spec.holoTint);
  const backMat = makeSolidVisionMaterial(back.colorTex, spec.holoTint);

  for (const geo of front.sectors) {
    const m = new THREE.Mesh(geo, frontMat);
    m.userData.sharedGeo = true;
    frontGroup.add(m);
  }
  for (const geo of back.sectors) {
    const m = new THREE.Mesh(geo, backMat);
    m.userData.sharedGeo = true;
    backGroup.add(m);
  }
  backGroup.visible = false;
  holoPivot.add(frontGroup, backGroup);

  // 脚下 Solid Vision 投影光锥
  const coneGeo = new THREE.CylinderGeometry(spec.targetHeight * 0.34, spec.targetHeight * 0.26, 0.42, 32, 1, true);
  const coneMat = new THREE.MeshBasicMaterial({
    color: spec.holoTint,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  coneMat.userData.keepTransparent = true;
  coneMat.userData.baseOpacity = 0.14;
  const projectorCone = new THREE.Mesh(coneGeo, coneMat);
  projectorCone.userData.noExplode = true;
  projectorCone.position.y = 0.21;
  root.add(projectorCone);

  // 渲染前朝向调度探针：根据当前摄像机方位自动选择正/背面 3D 浮雕并面向镜头展开立体透视
  const probeGeo = new THREE.PlaneGeometry(0.001, 0.001);
  const probeMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const probe = new THREE.Mesh(probeGeo, probeMat);
  probe.userData.noExplode = true;
  probe.frustumCulled = false;
  probe.renderOrder = -1000;

  const worldPos = new THREE.Vector3();
  const worldQuat = new THREE.Quaternion();
  const forward = new THREE.Vector3();
  const toCam = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const desiredDir = new THREE.Vector3();
  let showingBack = false;

  probe.onBeforeRender = (_renderer, _scene, camera) => {
    root.getWorldPosition(worldPos);
    root.getWorldQuaternion(worldQuat);
    // 模型局部 +Z 即怪兽面朝对手的方向
    forward.set(0, 0, 1).applyQuaternion(worldQuat);
    forward.y = 0;
    if (forward.lengthSq() < 1e-6) forward.set(0, 0, 1);
    else forward.normalize();

    toCam.subVectors(camera.position, worldPos);
    toCam.y = 0;
    if (toCam.lengthSq() < 1e-6) toCam.copy(forward);
    else toCam.normalize();

    const cosFV = forward.dot(toCam);
    // 迟滞切换，防止运镜跨越临界角时正反面闪跳
    if (showingBack) {
      if (cosFV > -0.14) showingBack = false;
    } else if (cosFV < -0.32) {
      showingBack = true;
    }
    const showBack = showingBack;
    frontGroup.visible = !showBack;
    backGroup.visible = showBack;

    // 计算期望的水平法线朝向（向摄像机旋开，保留适度 3D 斜角让浮雕受光更有体积）
    if (showBack) {
      desiredDir.copy(toCam).multiplyScalar(0.86).addScaledVector(forward, -0.14).normalize();
    } else if (cosFV > 0.55) {
      desiredDir.copy(forward).multiplyScalar(0.45).addScaledVector(toCam, 0.55).normalize();
    } else {
      // 侧面战斗运镜：正对摄像机略偏对手，彻底杜绝纸片侧边视角
      desiredDir.copy(toCam).multiplyScalar(0.9).addScaledVector(forward, 0.1).normalize();
    }

    // 将世界方向转回 root 局部旋转角
    const worldYaw = Math.atan2(desiredDir.x, desiredDir.z);
    const parentYaw = Math.atan2(forward.x, forward.z);
    holoPivot.rotation.y = worldYaw - parentYaw;

    // 侧面交战运镜时，确保正面立绘的武器/咆哮方向始终朝向场上的对手
    if (!showBack && cosFV < 0.55) {
      camRight.set(toCam.z, 0, -toCam.x).normalize();
      const opponentOnRight = forward.dot(camRight) > 0;
      const wantFlip = (spec.naturalFaceDir > 0) !== opponentOnRight;
      frontGroup.scale.x = wantFlip ? -1 : 1;
    } else {
      frontGroup.scale.x = 1;
    }

    holoPivot.updateMatrixWorld(true);
  };
  root.add(probe);

  // 攻击前倾蓄力/挥击节点
  const lungeNode = new THREE.Group();
  holoPivot.removeFromParent();
  lungeNode.add(holoPivot);
  root.add(lungeNode);
  root.scale.setScalar(scale);

  const anim: AnimRefs = {
    breathScale: 1.15,
    floaty: spec.floaty,
    holoLunge: lungeNode,
  };
  return { model: root, anim, height: spec.targetHeight * scale };
}
