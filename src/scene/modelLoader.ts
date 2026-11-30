// ============================================================
// 3D 工作室 GLB 角色与怪兽资产加载与缓存管理
//  - 支持决斗者（武藤游戏 / 海马濑人）与全部怪兽卡预加载 + 同步缓存命中 + 异步热替换
//  - 按实例克隆材质（保证淡入/受击红闪/破坏独立），共享几何与贴图
//  - 为 PBR 金属材质提供轻量夜景城市 PMREM 环境反射，不影响现有卡通材质与建筑
// ============================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { AnimRefs } from './rig';

export interface GlbMonsterSpec {
  /** public/ 下的相对路径 */
  url: string;
  /** 归一化目标高度（米，未乘战场整体 1.25 缩放） */
  targetHeight: number;
  /** 可选动画节点名 */
  headNode?: string;
  jawNode?: string;
  shieldNode?: string;
  weaponArmNode?: string;
  wingLNode?: string;
  wingRNode?: string;
  tailNode?: string;
  floaty?: boolean;
}

export interface GlbDuelistSpec {
  url: string;
  targetHeight: number;
  headNode?: string;
  weaponArmNode?: string;
}

export const GLB_DUELISTS: Record<'yugi' | 'kaiba', GlbDuelistSpec> = {
  yugi: {
    url: 'models/duelist-yugi.glb',
    targetHeight: 2.02,
    headNode: 'Yugi_HeadGroup',
    weaponArmNode: 'Yugi_WeaponArmGroup',
  },
  kaiba: {
    url: 'models/duelist-kaiba.glb',
    targetHeight: 2.10,
    headNode: 'Kaiba_HeadGroup',
    weaponArmNode: 'Kaiba_WeaponArmGroup',
  },
};

/** 已用 3D 工作室建模并导出为 GLB 的全部 23 只怪兽清单（按卡 ID 索引） */
export const GLB_MONSTERS: Record<number, GlbMonsterSpec> = {
  // ---- 游戏卡组怪兽 ----
  // 黑魔导 (Dark Magician)
  46986414: {
    url: 'models/46986414.glb',
    targetHeight: 2.55,
    headNode: 'DM_HeadGroup',
    weaponArmNode: 'DM_WeaponArmGroup',
  },
  // 黑魔导女孩 (Dark Magician Girl)
  38033121: {
    url: 'models/38033121.glb',
    targetHeight: 2.35,
    headNode: 'DMG_HeadGroup',
    weaponArmNode: 'DMG_WeaponArmGroup',
    floaty: true,
  },
  // 恶魔的召唤 (Summoned Skull)
  70781052: {
    url: 'models/70781052.glb',
    targetHeight: 2.75,
    headNode: 'SS_HeadGroup',
    wingLNode: 'SS_WingLGroup',
    wingRNode: 'SS_WingRGroup',
  },
  // 精灵剑士 (Celtic Guardian)
  91152256: {
    url: 'models/91152256.glb',
    targetHeight: 2.32,
    headNode: 'CG_HeadGroup',
    weaponArmNode: 'CG_WeaponArmGroup',
  },
  // 暗黑骑士盖亚 (Gaia The Fierce Knight)
  6368038: {
    url: 'models/6368038.glb',
    targetHeight: 2.55,
    headNode: 'Gaia_HeadGroup',
    weaponArmNode: 'Gaia_WeaponArmGroup',
  },
  // 诅咒之龙 (Curse of Dragon)
  28279543: {
    url: 'models/28279543.glb',
    targetHeight: 2.85,
    headNode: 'CoD_HeadGroup',
    wingLNode: 'CoD_WingLGroup',
    wingRNode: 'CoD_WingRGroup',
    tailNode: 'CoD_TailGroup',
    floaty: true,
  },
  // 龙骑士盖亚 (Gaia the Dragon Champion)
  66889139: {
    url: 'models/66889139.glb',
    targetHeight: 3.15,
    headNode: 'GDC_HeadGroup',
    weaponArmNode: 'GDC_Rider_WeaponArmGroup',
    wingLNode: 'GDC_WingLGroup',
    wingRNode: 'GDC_WingRGroup',
    tailNode: 'GDC_TailGroup',
    floaty: true,
  },
  // 栗子球 (Kuriboh)
  40640057: {
    url: 'models/40640057.glb',
    targetHeight: 1.15,
    floaty: true,
  },
  // 破坏之剑士 (Buster Blader)
  78193831: {
    url: 'models/78193831.glb',
    targetHeight: 2.75,
    headNode: 'BB_HeadGroup',
    weaponArmNode: 'BB_WeaponArmGroup',
  },
  // 大盾守卫 (Big Shield Gardna)
  65240384: {
    url: 'models/65240384.glb',
    targetHeight: 2.38,
    headNode: 'Gardna_HeadGroup',
    shieldNode: 'Gardna_ShieldGroup',
  },
  // 混沌战士 (Black Luster Soldier)
  5405694: {
    url: 'models/5405694.glb',
    targetHeight: 2.65,
    headNode: 'BLS_HeadGroup',
    weaponArmNode: 'BLS_WeaponArmGroup',
    shieldNode: 'BLS_ShieldGroup',
  },
  // 磁石战士α (Alpha The Magnet Warrior)
  99785935: {
    url: 'models/99785935.glb',
    targetHeight: 2.25,
    headNode: 'Alpha_HeadGroup',
    weaponArmNode: 'Alpha_WeaponArmGroup',
    shieldNode: 'Alpha_ShieldGroup',
  },
  // 磁石战士β (Beta The Magnet Warrior)
  39256679: {
    url: 'models/39256679.glb',
    targetHeight: 2.28,
    headNode: 'Beta_HeadGroup',
    weaponArmNode: 'Beta_WeaponArmGroup',
  },

  // ---- 海马卡组怪兽 ----
  // 青眼白龙 (Blue-Eyes White Dragon)
  89631139: {
    url: 'models/89631139.glb',
    targetHeight: 2.25,
    headNode: 'BEWD_HeadGroup',
    jawNode: 'BEWD_JawGroup',
    wingLNode: 'BEWD_WingLGroup',
    wingRNode: 'BEWD_WingRGroup',
    tailNode: 'BEWD_TailGroup',
    floaty: true,
  },
  // 青眼究极龙 (Blue-Eyes Ultimate Dragon)
  23995346: {
    url: 'models/23995346.glb',
    targetHeight: 2.65,
    headNode: 'BEUD_HeadGroup',
    jawNode: 'BEUD_JawGroup',
    wingLNode: 'BEUD_WingLGroup',
    wingRNode: 'BEUD_WingRGroup',
    tailNode: 'BEUD_TailGroup',
    floaty: true,
  },
  // 血魔-赤色恶魔 (Vorse Raider)
  14898066: {
    url: 'models/14898066.glb',
    targetHeight: 2.48,
    headNode: 'VR_HeadGroup',
    weaponArmNode: 'VR_WeaponArmGroup',
  },
  // 神灯精灵·拉金 (La Jinn the Mystical Genie of the Lamp)
  97590747: {
    url: 'models/97590747.glb',
    targetHeight: 2.65,
    headNode: 'LJ_HeadGroup',
    weaponArmNode: 'LJ_WeaponArmGroup',
    floaty: true,
  },
  // 牛头人 (Battle Ox)
  5053103: {
    url: 'models/5053103.glb',
    targetHeight: 2.52,
    headNode: 'BO_HeadGroup',
    weaponArmNode: 'BO_WeaponArmGroup',
  },
  // 暗黑小丑萨基 (Saggi the Dark Clown)
  66602787: {
    url: 'models/66602787.glb',
    targetHeight: 2.28,
    headNode: 'Saggi_HeadGroup',
    weaponArmNode: 'Saggi_WeaponArmGroup',
  },
  // 龙之统治者 (Lord of D.)
  17985575: {
    url: 'models/17985575.glb',
    targetHeight: 2.38,
    headNode: 'LoD_HeadGroup',
    weaponArmNode: 'LoD_WeaponArmGroup',
  },
  // 凯撒海马 (Kaiser Sea Horse)
  17444133: {
    url: 'models/17444133.glb',
    targetHeight: 2.46,
    headNode: 'KSH_HeadGroup',
    weaponArmNode: 'KSH_WeaponArmGroup',
    shieldNode: 'KSH_ShieldGroup',
  },
  // 审判之人 (Judge Man)
  30113682: {
    url: 'models/30113682.glb',
    targetHeight: 2.68,
    headNode: 'JM_HeadGroup',
    weaponArmNode: 'JM_WeaponArmGroup',
  },
  // 装甲蜥蜴 (Armored Lizard)
  6007213: {
    url: 'models/6007213.glb',
    targetHeight: 2.32,
    headNode: 'AL_HeadGroup',
    jawNode: 'AL_JawGroup',
    weaponArmNode: 'AL_WeaponArmGroup',
    tailNode: 'AL_TailGroup',
  },
};

interface CachedTemplate {
  scene: THREE.Group;
  scaleFactor: number;
  yOffset: number;
  spec: GlbMonsterSpec;
}

const loader = new GLTFLoader();
const templateCache = new Map<string | number, CachedTemplate>();
const inflight = new Map<string | number, Promise<CachedTemplate | null>>();
let pbrEnvMap: THREE.Texture | null = null;

/** 为 GLB 的 PBR 金属/粗糙度材质生成轻量决斗都市夜景环境反射贴图 */
export function initModelEnv(renderer: THREE.WebGLRenderer): void {
  if (pbrEnvMap) return;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x16223c);

    // 城市霓虹暖/冷环境灯面，让金属与宝石呈现真实PBR高光
    const mkPanel = (color: number, w: number, h: number, pos: [number, number, number]) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
      );
      m.position.set(...pos);
      m.lookAt(0, 0, 0);
      envScene.add(m);
    };
    mkPanel(0xfff0d4, 14, 8, [6, 10, 12]);    // 前上暖主光
    mkPanel(0x7cb8ff, 16, 10, [-10, 8, -10]); // 后侧冷霓虹轮廓光
    mkPanel(0xffe0b2, 10, 6, [-10, 5, 10]);   // 左侧暖补光
    mkPanel(0x6688cc, 12, 6, [10, 4, -10]);   // 右后冷补光
    mkPanel(0x283654, 24, 24, [0, -8, 0]);    // 广场蓝灰地面反射

    const rt = pmrem.fromScene(envScene, 0.04);
    pbrEnvMap = rt.texture;
    pmrem.dispose();
  } catch (err) {
    console.warn('[modelLoader] PMREM init skipped:', err);
  }
}

export function hasGlbModel(cardId: number): boolean {
  return cardId in GLB_MONSTERS;
}

function loadTemplateByKey(key: string | number, spec: GlbMonsterSpec): Promise<CachedTemplate | null> {
  const hit = templateCache.get(key);
  if (hit) return Promise.resolve(hit);
  let p = inflight.get(key);
  if (!p) {
    p = new Promise<CachedTemplate | null>((resolve) => {
      loader.load(
        spec.url,
        (gltf) => {
          const root = gltf.scene;
          root.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(root);
          const size = new THREE.Vector3();
          box.getSize(size);
          const h = size.y > 0.01 ? size.y : 1;
          const scaleFactor = spec.targetHeight / h;
          const tpl: CachedTemplate = {
            scene: root,
            scaleFactor,
            yOffset: -box.min.y * scaleFactor,
            spec,
          };
          templateCache.set(key, tpl);
          resolve(tpl);
        },
        undefined,
        (err) => {
          console.error(`[modelLoader] Failed to load ${spec.url}:`, err);
          resolve(null);
        },
      );
    });
    inflight.set(key, p);
  }
  return p;
}

function loadTemplate(cardId: number): Promise<CachedTemplate | null> {
  const spec = GLB_MONSTERS[cardId];
  if (!spec) return Promise.resolve(null);
  return loadTemplateByKey(cardId, spec);
}

let preloadStarted = false;

/** 后台分批预加载已注册的所有 GLB 决斗者与怪兽模型（决斗者优先，怪兽限流并发避免首帧解码抖动） */
export function preloadGlbModels(): void {
  if (preloadStarted) return;
  preloadStarted = true;
  void (async () => {
    await Promise.all(
      (['yugi', 'kaiba'] as const).map((who) =>
        loadTemplateByKey(`duelist:${who}`, GLB_DUELISTS[who]),
      ),
    );
    const ids = Object.keys(GLB_MONSTERS).map(Number);
    const batchSize = 3;
    for (let i = 0; i < ids.length; i += batchSize) {
      const slice = ids.slice(i, i + batchSize);
      await Promise.all(slice.map((id) => loadTemplate(id)));
      await new Promise<void>((r) => setTimeout(r, 16));
    }
  })();
}

function cloneFromTemplate(tpl: CachedTemplate): {
  model: THREE.Group;
  anim: AnimRefs;
  height: number;
  materials: THREE.MeshStandardMaterial[];
} {
  const cloned = tpl.scene.clone(true);
  cloned.scale.setScalar(tpl.scaleFactor);
  cloned.position.y = tpl.yOffset;

  const materials: THREE.MeshStandardMaterial[] = [];

  // 克隆材质（独立控制淡入/白闪/红闪），保留共享几何与贴图
  cloned.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.userData.sharedGeo = true;
    const patchMat = (m: THREE.Material) => {
      const copy = m.clone();
      if (copy.transparent) {
        copy.userData.keepTransparent = true;
        copy.userData.baseOpacity = copy.opacity;
      }
      if (copy instanceof THREE.MeshStandardMaterial) {
        if (pbrEnvMap) {
          copy.envMap = pbrEnvMap;
          copy.envMapIntensity = 0.55;
        }
        copy.needsUpdate = true;
        materials.push(copy);
      }
      copy.userData.baseEmissiveIntensity =
        (copy as THREE.MeshStandardMaterial).emissiveIntensity ?? 1;
      return copy;
    };
    obj.material = Array.isArray(obj.material)
      ? obj.material.map(patchMat)
      : patchMat(obj.material);
  });

  const wrapper = new THREE.Group();
  wrapper.add(cloned);

  const anim: AnimRefs = {
    breathScale: 0.75,
    floaty: tpl.spec.floaty,
  };
  if (tpl.spec.headNode) {
    anim.head = cloned.getObjectByName(tpl.spec.headNode) ?? undefined;
  }
  if (tpl.spec.jawNode) {
    anim.jaw = cloned.getObjectByName(tpl.spec.jawNode) ?? undefined;
  }
  if (tpl.spec.shieldNode) {
    anim.shield = cloned.getObjectByName(tpl.spec.shieldNode) ?? undefined;
  }
  if (tpl.spec.weaponArmNode) {
    anim.weaponArm = cloned.getObjectByName(tpl.spec.weaponArmNode) ?? undefined;
  }
  if (tpl.spec.tailNode) {
    const t = cloned.getObjectByName(tpl.spec.tailNode);
    if (t) anim.tail = t as THREE.Group;
  }
  const wings: THREE.Group[] = [];
  if (tpl.spec.wingLNode) {
    const wl = cloned.getObjectByName(tpl.spec.wingLNode);
    if (wl) {
      wl.userData.flapSign = 1;
      wings.push(wl as THREE.Group);
    }
  }
  if (tpl.spec.wingRNode) {
    const wr = cloned.getObjectByName(tpl.spec.wingRNode);
    if (wr) {
      wr.userData.flapSign = -1;
      wings.push(wr as THREE.Group);
    }
  }
  if (wings.length > 0) anim.wings = wings;

  return { model: wrapper, anim, height: tpl.spec.targetHeight, materials };
}

/** 若模板已预加载完成，同步返回实例化模型 */
export function tryInstantiateGlbSync(
  cardId: number,
): { model: THREE.Group; anim: AnimRefs; height: number } | null {
  const tpl = templateCache.get(cardId);
  return tpl ? cloneFromTemplate(tpl) : null;
}

/** 异步加载并实例化 GLB 模型 */
export async function instantiateGlbAsync(
  cardId: number,
): Promise<{ model: THREE.Group; anim: AnimRefs; height: number } | null> {
  const tpl = await loadTemplate(cardId);
  return tpl ? cloneFromTemplate(tpl) : null;
}

/** 实例化决斗者 GLB（同步缓存命中） */
export function tryInstantiateDuelistSync(
  who: 'yugi' | 'kaiba',
): { model: THREE.Group; anim: AnimRefs; materials: THREE.MeshStandardMaterial[] } | null {
  const tpl = templateCache.get(`duelist:${who}`);
  return tpl ? cloneFromTemplate(tpl) : null;
}

/** 异步加载并实例化决斗者 GLB */
export async function instantiateDuelistAsync(
  who: 'yugi' | 'kaiba',
): Promise<{ model: THREE.Group; anim: AnimRefs; materials: THREE.MeshStandardMaterial[] } | null> {
  const tpl = await loadTemplateByKey(`duelist:${who}`, GLB_DUELISTS[who]);
  return tpl ? cloneFromTemplate(tpl) : null;
}
