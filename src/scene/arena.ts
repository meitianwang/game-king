// ============================================================
// 战斗城市 · 夜景决斗竞技场（街头对峙布局，无棋盘格）
//  天空星空 / 城市天际线 / 探照灯 / 广场地面；怪兽直接站在地面上
// ============================================================
import * as THREE from 'three';
import { buildingTexture, canvasTexture, glowTexture } from './core';

export interface Arena {
  group: THREE.Group;
  zonePos(player: 0 | 1, kind: 'monster' | 'spellTrap', index: number): THREE.Vector3;
  deckPos(player: 0 | 1): THREE.Vector3;
  gravePos(player: 0 | 1): THREE.Vector3;
  /** 决斗者站位（直击目标/镜头看点） */
  playerPos(player: 0 | 1): THREE.Vector3;
  /** 决斗者脚下地面位置 */
  duelistPos(player: 0 | 1): THREE.Vector3;
  update(t: number): void;
}

export function buildArena(scene: THREE.Scene): Arena {
  const group = new THREE.Group();
  scene.add(group);

  // ---------- 氛围 ----------
  scene.background = new THREE.Color(0x04060f);
  scene.fog = new THREE.Fog(0x04060f, 60, 160);

  const ambient = new THREE.AmbientLight(0x445588, 1.5);
  scene.add(ambient);
  // 半球光：让卡通材质的 3D 怪兽有明暗层次
  scene.add(new THREE.HemisphereLight(0x99aaee, 0x223048, 1.6));
  const moon = new THREE.DirectionalLight(0x8899ff, 1.5);
  moon.position.set(-30, 50, -20);
  scene.add(moon);
  const fieldLight = new THREE.PointLight(0x66aaff, 95, 70, 1.7);
  fieldLight.position.set(0, 16, 0);
  scene.add(fieldLight);

  // ---------- 星空 ----------
  {
    const starGeo = new THREE.BufferGeometry();
    const n = 700;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = 120 + Math.random() * 60;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.45;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi) + 5;
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: 0xccddff, size: 0.5, sizeAttenuation: true, transparent: true, opacity: 0.85, fog: false,
    }));
    group.add(stars);
  }

  // 月亮
  {
    const moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture('rgba(230,238,255,1)'), color: 0xdde8ff, transparent: true, fog: false,
    }));
    moonSprite.position.set(-55, 60, -80);
    moonSprite.scale.set(18, 18, 1);
    group.add(moonSprite);
  }

  // ---------- 城市天际线 ----------
  {
    const bTex = buildingTexture();
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x11162c, emissive: 0xffffff, emissiveMap: bTex, emissiveIntensity: 0.9,
      roughness: 0.9, metalness: 0.1, map: bTex,
    });
    const count = 180;
    const inst = new THREE.InstancedMesh(geo, mat, count);
    const dummy = new THREE.Object3D();
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < 2000) {
      tries++;
      const angle = Math.random() * Math.PI * 2;
      const radius = 45 + Math.random() * 70;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const h = 6 + Math.random() * 34 * (1 - (radius - 45) / 140);
      const w = 3 + Math.random() * 5;
      const d = 3 + Math.random() * 5;
      dummy.position.set(x, h / 2 - 1, z);
      dummy.scale.set(w, h, d);
      dummy.rotation.y = Math.random() * Math.PI;
      dummy.updateMatrix();
      inst.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);

    // 楼顶航空灯
    const dotGeo = new THREE.BufferGeometry();
    const dots: number[] = [];
    for (let i = 0; i < 40; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 48 + Math.random() * 60;
      dots.push(Math.cos(angle) * radius, 12 + Math.random() * 26, Math.sin(angle) * radius);
    }
    dotGeo.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3));
    const dotMat = new THREE.PointsMaterial({ color: 0xff4455, size: 0.7, transparent: true, opacity: 0.9 });
    group.add(new THREE.Points(dotGeo, dotMat));
  }

  // ---------- 探照灯光柱 ----------
  const beams: THREE.Mesh[] = [];
  {
    const beamMat = () => new THREE.MeshBasicMaterial({
      color: 0x5588ff, transparent: true, opacity: 0.10,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    for (const [x, z, tilt] of [[-38, -30, 0.3], [40, -24, -0.25], [-30, 38, 0.2], [34, 30, -0.3]] as const) {
      const geo = new THREE.CylinderGeometry(0.6, 3.2, 70, 12, 1, true);
      const beam = new THREE.Mesh(geo, beamMat());
      beam.position.set(x, 34, z);
      beam.rotation.z = tilt;
      group.add(beam);
      beams.push(beam);
    }
  }

  // ---------- 地面：城市广场 ----------
  {
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(140, 48),
      new THREE.MeshStandardMaterial({ color: 0x070a18, roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.04;
    group.add(ground);

    // 广场铺装：暗色氥青地面 + 稀疏网格接缝 + 中央淡光环（非棋盘，只是街面质感）
    const surfTex = canvasTexture(1024, 1024, (ctx) => {
      ctx.fillStyle = '#161d36';
      ctx.fillRect(0, 0, 1024, 1024);
      // 铺装接缝
      ctx.strokeStyle = 'rgba(140,170,240,0.10)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= 16; i++) {
        ctx.beginPath(); ctx.moveTo(i * 64, 0); ctx.lineTo(i * 64, 1024); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * 64); ctx.lineTo(1024, i * 64); ctx.stroke();
      }
      // 中央双光环（决斗场地标记）
      ctx.strokeStyle = 'rgba(90,180,255,0.4)';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(512, 512, 430, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(512, 512, 300, 0, Math.PI * 2); ctx.stroke();
      // 中线
      ctx.strokeStyle = 'rgba(90,180,255,0.2)';
      ctx.setLineDash([26, 20]);
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(60, 512); ctx.lineTo(964, 512); ctx.stroke();
    });
    const plaza = new THREE.Mesh(
      new THREE.CircleGeometry(34, 64),
      new THREE.MeshStandardMaterial({ map: surfTex, roughness: 0.8, metalness: 0.2 }),
    );
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.y = 0.0;
    group.add(plaza);

    // 外环淡光（很大，只是氛围）
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(34, 0.12, 8, 128),
      new THREE.MeshBasicMaterial({ color: 0x2277cc, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, fog: false }),
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.05;
    group.add(rim);
    beams.push(rim as unknown as THREE.Mesh);
  }

  // ---------- 站位坐标（无可见格子） ----------
  // 怪兽一排：双方隔空对峙；魔陷盖卡立在决斗者身前
  const MONSTER_X = (i: number) => (i - 2) * 4.4;
  const ST_X = (i: number) => (i - 2) * 2.7;
  const ROWS = {
    monster: { 0: 7.0, 1: -7.0 },
    spellTrap: { 0: 11.8, 1: -11.8 },
  } as const;

  // 卡组/墓地位置（决斗者两侧，供抽卡/苏生动画取景）
  const marks: Record<string, THREE.Vector3> = {
    deck0: new THREE.Vector3(4.6, 1.0, 14.2),
    grave0: new THREE.Vector3(-4.6, 0.15, 14.2),
    deck1: new THREE.Vector3(-4.6, 1.0, -14.2),
    grave1: new THREE.Vector3(4.6, 0.15, -14.2),
  };

  const api: Arena = {
    group,
    zonePos(player, kind, index) {
      const x = kind === 'monster'
        ? (player === 0 ? MONSTER_X(index) : -MONSTER_X(index))
        : (player === 0 ? ST_X(index) : -ST_X(index));
      return new THREE.Vector3(x, 0.02, ROWS[kind][player]);
    },
    deckPos: (player) => marks[`deck${player}`].clone(),
    gravePos: (player) => marks[`grave${player}`].clone(),
    playerPos: (player) => new THREE.Vector3(0, 1.6, player === 0 ? 14.2 : -14.2),
    duelistPos: (player) => new THREE.Vector3(0, 0, player === 0 ? 14.2 : -14.2),
    update(t) {
      // 探照灯缓慢摆动 + 外环呼吸
      beams.forEach((b, i) => {
        if (i < 4) b.rotation.z = Math.sin(t * 0.25 + i * 1.7) * 0.35;
      });
      const rim = beams[4];
      if (rim) {
        const m = rim.material as THREE.MeshBasicMaterial;
        m.opacity = 0.35 + Math.sin(t * 2.2) * 0.15;
      }
    },
  };
  return api;
}
