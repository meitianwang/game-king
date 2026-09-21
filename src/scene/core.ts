// ============================================================
// 3D 基础设施：时钟驱动 / 补间动画 / Canvas 贴图工具
// ============================================================
import * as THREE from 'three';

type UpdateFn = (dt: number, t: number) => boolean | void; // 返回 false 表示移除

export class Ticker {
  private fns = new Set<UpdateFn>();
  time = 0;
  /** 全局时间缩放（命中顿帧用） */
  timeScale = 1;
  update(dt: number) {
    const sdt = dt * this.timeScale;
    this.time += sdt;
    for (const fn of [...this.fns]) {
      if (fn(sdt, this.time) === false) this.fns.delete(fn);
    }
  }
  add(fn: UpdateFn) { this.fns.add(fn); return () => this.fns.delete(fn); }
}

// ---------- 缓动 ----------
export const Ease = {
  linear: (t: number) => t,
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  inCubic: (t: number) => t * t * t,
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: (t: number) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2),
  outElastic: (t: number) => {
    const c4 = (2 * Math.PI) / 3;
    return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
  },
  outQuad: (t: number) => 1 - (1 - t) * (1 - t),
};

/** 补间：driven by ticker，返回 Promise */
export function tween(
  ticker: Ticker, duration: number,
  onUpdate: (k: number) => void,
  ease: (t: number) => number = Ease.outCubic,
): Promise<void> {
  return new Promise(resolve => {
    let elapsed = 0;
    ticker.add((dt) => {
      elapsed += dt;
      const k = Math.min(1, elapsed / duration);
      onUpdate(ease(k));
      if (k >= 1) { resolve(); return false; }
    });
  });
}

export function delay(ticker: Ticker, seconds: number): Promise<void> {
  return new Promise(resolve => {
    let elapsed = 0;
    ticker.add((dt) => {
      elapsed += dt;
      if (elapsed >= seconds) { resolve(); return false; }
    });
  });
}

// ---------- Canvas 贴图 ----------
export function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** 卡背贴图（程序化：棕底漩涡） */
export function cardBackTexture(): THREE.CanvasTexture {
  return canvasTexture(256, 372, (ctx) => {
    ctx.fillStyle = '#5b4230';
    ctx.fillRect(0, 0, 256, 372);
    ctx.strokeStyle = '#8a6a4c';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 236, 352);
    // 中央漩涡
    ctx.translate(128, 186);
    for (let ring = 0; ring < 5; ring++) {
      ctx.beginPath();
      ctx.strokeStyle = `rgba(200,165,120,${0.9 - ring * 0.15})`;
      ctx.lineWidth = 4 - ring * 0.5;
      const r0 = 14 + ring * 16;
      for (let a = 0; a <= Math.PI * 1.8; a += 0.1) {
        const r = r0 + a * 4;
        const x = Math.cos(a + ring * 1.2) * r;
        const y = Math.sin(a + ring * 1.2) * r * 0.95;
        if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.strokeStyle = '#c8a578';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, 216, 332);
  });
}

/** 场地格子贴图（发光边框） */
export function zoneTexture(color: string): THREE.CanvasTexture {
  return canvasTexture(128, 176, (ctx) => {
    ctx.clearRect(0, 0, 128, 176);
    const grad = ctx.createLinearGradient(0, 0, 0, 176);
    grad.addColorStop(0, 'rgba(255,255,255,0.06)');
    grad.addColorStop(1, 'rgba(255,255,255,0.02)');
    ctx.fillStyle = grad;
    ctx.fillRect(4, 4, 120, 168);
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.strokeRect(6, 6, 116, 164);
    // 四角
    ctx.lineWidth = 7;
    ctx.shadowBlur = 4;
    const cs = 22;
    for (const [x, y, dx, dy] of [[6, 6, 1, 1], [122, 6, -1, 1], [6, 170, 1, -1], [122, 170, -1, -1]] as const) {
      ctx.beginPath();
      ctx.moveTo(x + dx * cs, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + dy * cs);
      ctx.stroke();
    }
  });
}

/** 六芒星法阵贴图（六芒星诅咒） */
export function hexagramTexture(color = '#bb44ff'): THREE.CanvasTexture {
  return canvasTexture(256, 256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256);
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.lineWidth = 5;
    // 外圈
    ctx.beginPath();
    ctx.arc(128, 128, 116, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(128, 128, 100, 0, Math.PI * 2);
    ctx.stroke();
    // 两个叠加三角形
    ctx.lineWidth = 5;
    for (const offset of [0, Math.PI]) {
      ctx.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = offset + (i / 3) * Math.PI * 2 - Math.PI / 2;
        const x = 128 + Math.cos(a) * 104;
        const y = 128 + Math.sin(a) * 104;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }
  });
}

/** 径向光斑（粒子/光晕通用） */
export function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)'): THREE.CanvasTexture {
  return canvasTexture(64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, inner);
    g.addColorStop(0.35, inner.replace('1)', '0.55)'));
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });
}

/** 建筑窗户贴图 */
export function buildingTexture(): THREE.CanvasTexture {
  const tex = canvasTexture(64, 128, (ctx) => {
    ctx.fillStyle = '#0a0d1c';
    ctx.fillRect(0, 0, 64, 128);
    const colors = ['#ffd27a', '#9fd8ff', '#7ad0ff', '#ffb35c', '#dfe8ff'];
    for (let y = 4; y < 124; y += 8) {
      for (let x = 4; x < 60; x += 8) {
        if (Math.random() < 0.42) {
          ctx.fillStyle = colors[(Math.random() * colors.length) | 0];
          ctx.globalAlpha = 0.35 + Math.random() * 0.65;
          ctx.fillRect(x, y, 4, 5);
        }
      }
    }
    ctx.globalAlpha = 1;
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** 接地软阴影（径向渐变黑旑） */
export function blobShadow(radius: number, opacity = 0.4): THREE.Mesh {
  const tex = canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
    g.addColorStop(0, `rgba(0,0,0,${opacity})`);
    g.addColorStop(0.7, `rgba(0,0,0,${opacity * 0.5})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.03;
  m.renderOrder = -1;
  return m;
}

/** 文字 Sprite（ATK/DEF 显示等） */
export function textSprite(text: string, opts: { size?: number; color?: string; stroke?: string; font?: string } = {}): THREE.Sprite {
  const size = opts.size ?? 64;
  const canvas = document.createElement('canvas');
  const ctx0 = canvas.getContext('2d')!;
  const font = `bold ${size}px ${opts.font ?? '"Arial Black", "PingFang SC", sans-serif'}`;
  ctx0.font = font;
  const w = Math.ceil(ctx0.measureText(text).width) + 24;
  const h = size + 24;
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = opts.stroke ?? 'rgba(0,0,0,0.9)';
  ctx.lineWidth = 8;
  ctx.strokeText(text, w / 2, h / 2);
  ctx.fillStyle = opts.color ?? '#fff';
  ctx.fillText(text, w / 2, h / 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  const scale = 0.012;
  sprite.scale.set(w * scale, h * scale, 1);
  return sprite;
}
