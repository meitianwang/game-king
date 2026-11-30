// Adaptive Multi-Angle & Macro Three.js PBR GLTFLoader Visual Inspection Harness
// Usage: node scripts/models/inspect-glb.mjs <glbRel1> <outDir1> [<glbRel2> <outDir2> ...]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const root = '/Users/meitianwang/workspace/gameking';
const args = process.argv.slice(2);
const jobs = [];
if (args.length >= 2) {
  for (let i = 0; i + 1 < args.length; i += 2) {
    jobs.push({ glbRel: args[i], outDir: args[i + 1] });
  }
} else {
  jobs.push({
    glbRel: args[0] || '/public/models/65240384.glb',
    outDir: '/tmp/gardna-v6-preview',
  });
}

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
};

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;background:#0b1020;overflow:hidden}canvas{display:block}
</style>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
</head><body>
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const W = 1120, H = 840;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.28;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1b2336);

const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.background = new THREE.Color(0x16223c);
const mkPanel = (color, w, h, pos) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
  m.position.set(...pos);
  m.lookAt(0, 0, 0);
  envScene.add(m);
};
mkPanel(0xfff0d4, 14, 8, [6, 10, 12]);
mkPanel(0x7cb8ff, 16, 10, [-10, 8, -10]);
mkPanel(0xffe0b2, 10, 6, [-10, 5, 10]);
mkPanel(0x6688cc, 12, 6, [10, 4, -10]);
mkPanel(0x283654, 24, 24, [0, -8, 0]);
scene.environment = pmrem.fromScene(envScene, 0.04).texture;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(36, W / H, 0.03, 120);

scene.add(new THREE.AmbientLight(0x8094b8, 0.88));
scene.add(new THREE.HemisphereLight(0xf2f5ff, 0x2c3448, 1.18));
const key = new THREE.DirectionalLight(0xfff2de, 2.28);
key.position.set(4.5, 7.2, 6.2);
scene.add(key);
const rim = new THREE.DirectionalLight(0x88bfff, 1.65);
rim.position.set(-4.8, 5.5, -5.5);
scene.add(rim);
const fill = new THREE.DirectionalLight(0xffdfc2, 0.98);
fill.position.set(-4.2, 2.6, 4.5);
scene.add(fill);

const grid = new THREE.GridHelper(8, 16, 0x3366aa, 0x1b2b4a);
scene.add(grid);

const loader = new GLTFLoader();
let currentRoot = null;

window.__loadGlb = (url) => new Promise((resolve, reject) => {
  if (currentRoot) {
    scene.remove(currentRoot);
    currentRoot = null;
  }
  loader.load(url, (gltf) => {
    const rootObj = gltf.scene;
    currentRoot = rootObj;
    scene.add(rootObj);
    rootObj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rootObj);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    let headBox = null;
    let featBox = null;
    rootObj.traverse(o => {
      if (o.name && /Head/i.test(o.name) && !headBox) {
        const b = new THREE.Box3().setFromObject(o);
        if (!b.isEmpty()) headBox = b;
      }
      if (o.name && /(Weapon|Shield|Staff|Sword|Axe|Lance|Club|Trident|Disk|Wing|Puzzle)/i.test(o.name) && !featBox) {
        const b = new THREE.Box3().setFromObject(o);
        if (!b.isEmpty()) featBox = b;
      }
    });

    let meshes = 0, tris = 0, baseMaps = 0, normalMaps = 0, mrMaps = 0, aoMaps = 0, emiMaps = 0;
    rootObj.traverse(o => {
      if (o.isMesh) {
        meshes++;
        tris += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3;
        const m = o.material;
        if (m) {
          m.envMapIntensity = 1.25;
          if (m.map) baseMaps++;
          if (m.normalMap) normalMaps++;
          if (m.metalnessMap || m.roughnessMap) mrMaps++;
          if (m.aoMap) aoMaps++;
          if (m.emissiveMap) emiMaps++;
        }
      }
    });

    const span = Math.max(size.y, size.x * 0.78, size.z * 0.85, 0.45);
    const dist = span * 1.92;
    const cy = center.y;
    const cx = center.x;
    const cz = center.z;

    let headCenter = [cx, box.min.y + size.y * 0.80, cz + size.z * 0.10];
    let headSpan = Math.max(0.30, size.y * 0.28);
    if (headBox) {
      const hc = new THREE.Vector3(), hs = new THREE.Vector3();
      headBox.getCenter(hc); headBox.getSize(hs);
      headCenter = [hc.x, hc.y, hc.z];
      headSpan = Math.max(0.26, hs.y, hs.x * 0.82);
    }

    let featCenter = [cx + size.x * 0.10, box.min.y + size.y * 0.54, cz + size.z * 0.14];
    let featSpan = Math.max(0.42, size.y * 0.44);
    if (featBox) {
      const fc = new THREE.Vector3(), fs2 = new THREE.Vector3();
      featBox.getCenter(fc); featBox.getSize(fs2);
      featCenter = [fc.x, fc.y, fc.z];
      featSpan = Math.max(0.38, Math.min(span * 0.75, Math.max(fs2.y, fs2.x * 0.8)));
    }

    const shots = [
      { name: '01-front',            pos: [cx, cy + span * 0.12, cz + dist],                      target: [cx, cy, cz] },
      { name: '02-front-34',         pos: [cx + dist * 0.66, cy + span * 0.20, cz + dist * 0.78], target: [cx, cy, cz] },
      { name: '03-side-right',       pos: [cx + dist * 0.98, cy + span * 0.08, cz + dist * 0.06], target: [cx, cy, cz] },
      { name: '04-rear',             pos: [cx + 0.03, cy + span * 0.15, cz - dist],               target: [cx, cy, cz] },
      { name: '05-rear-34',          pos: [cx - dist * 0.64, cy + span * 0.22, cz - dist * 0.78], target: [cx, cy, cz] },
      { name: '06-face-macro',       pos: [headCenter[0] + headSpan * 0.22, headCenter[1] + headSpan * 0.12, headCenter[2] + headSpan * 2.05], target: headCenter },
      { name: '07-feature-macro',    pos: [featCenter[0] - featSpan * 0.58, featCenter[1] + featSpan * 0.22, featCenter[2] + featSpan * 1.88], target: featCenter },
      { name: '08-boots-grip-macro', pos: [cx + span * 0.62, box.min.y + span * 0.34, cz + span * 0.78], target: [cx, box.min.y + span * 0.18, cz + span * 0.05] },
    ];

    resolve({
      info: {
        min: box.min.toArray().map(v => +v.toFixed(3)),
        max: box.max.toArray().map(v => +v.toFixed(3)),
        size: size.toArray().map(v => +v.toFixed(3)),
        center: center.toArray().map(v => +v.toFixed(3)),
        meshes, tris, baseMaps, normalMaps, mrMaps, aoMaps, emiMaps,
      },
      shots,
    });
  }, undefined, (err) => reject(String(err)));
});

window.__setCam = (pos, target) => {
  camera.position.set(...pos);
  camera.lookAt(...target);
  renderer.render(scene, camera);
};
window.__ready = true;
</script></body></html>`;

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/' || urlPath === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }
  const filePath = path.join(root, urlPath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, { 'Content-Type': mime[path.extname(filePath)] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch({
  channel: 'chrome', headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
});
const page = await browser.newPage({ viewport: { width: 1120, height: 840 } });
page.on('pageerror', e => console.error('PAGE ERROR:', e.message));
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__ready, { timeout: 20000 });

for (const job of jobs) {
  fs.mkdirSync(job.outDir, { recursive: true });
  const glbUrl = job.glbRel.startsWith('/') ? job.glbRel : `/${job.glbRel}`;
  const { info, shots } = await page.evaluate((u) => window.__loadGlb(u), `${glbUrl}?t=${Date.now()}`);
  console.log(`GLB INFO [${job.glbRel}]:`, JSON.stringify(info));
  for (const s of shots) {
    await page.evaluate(({ pos, target }) => window.__setCam(pos, target), s);
    await page.waitForTimeout(80);
    const out = path.join(job.outDir, `${s.name}.png`);
    await page.screenshot({ path: out });
    console.log('SAVED:', out);
  }
}

await browser.close();
server.close();
