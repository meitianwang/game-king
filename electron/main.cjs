// Electron 主进程 —— 桌面分享包壳（非商用圆梦路线）
// 开发: npm run dev（浏览器） / 桌面端运行: npm run desktop
const { app, BrowserWindow } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const MIMES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
};

let staticServer = null;

function ensureStaticServer() {
  if (staticServer) {
    return Promise.resolve(`http://127.0.0.1:${staticServer.address().port}`);
  }
  const distRoot = path.resolve(__dirname, '..', 'dist');
  const publicCards = path.resolve(__dirname, '..', 'public', 'cards');
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const u = new URL(req.url || '/', 'http://127.0.0.1');
      let rel = decodeURIComponent(u.pathname);
      if (rel === '/') rel = '/index.html';
      let fp = path.resolve(distRoot, '.' + rel);
      if (!fp.startsWith(distRoot)) {
        res.writeHead(403);
        res.end();
        return;
      }
      if (!fs.existsSync(fp) && rel.startsWith('/cards/')) {
        const cardFp = path.resolve(publicCards, '.' + rel.slice('/cards'.length));
        if (cardFp.startsWith(publicCards) && fs.existsSync(cardFp)) fp = cardFp;
      }
      if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      res.writeHead(200, {
        'Content-Type': MIMES[path.extname(fp).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      fs.createReadStream(fp).pipe(res);
    });
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      staticServer = srv;
      resolve(`http://127.0.0.1:${srv.address().port}`);
    });
  });
}

async function createWindow() {
  const win = new BrowserWindow({
    width: 1600,
    height: 900,
    minWidth: 1280,
    minHeight: 720,
    title: '游戏王 · 决斗都市',
    backgroundColor: '#04060f',
    autoHideMenuBar: true,
    fullscreenable: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  const targetUrl = process.env.GAMEKING_DEV_URL || (await ensureStaticServer());
  await win.loadURL(targetUrl);
}

app.whenReady().then(() => {
  void createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) void createWindow();
  });
});

app.on('window-all-closed', () => {
  if (staticServer) {
    staticServer.close();
    staticServer = null;
  }
  if (process.platform !== 'darwin') app.quit();
});
