// CubeWar Windows kabuğu: dist-native klasörünü yerel HTTP üzerinden sunar,
// böylece ES modülleri ve import map tarayıcıdaki gibi çalışır.
const { app, BrowserWindow, shell } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.glb': 'model/gltf-binary'
};

function webRoot() {
  const packed = path.join(process.resourcesPath || '', 'dist-native');
  if (fs.existsSync(packed)) return packed;
  return path.join(app.getAppPath(), 'dist-native');
}

function serverUrl() {
  const fromEnv = (process.env.CUBEWAR_SERVER || '').trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  const candidates = [
    path.join(path.dirname(process.execPath), 'native-server.txt'),
    path.join(app.getAppPath(), 'native-server.txt')
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const line = fs
      .readFileSync(file, 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith('#'));
    if (line) return line.replace(/\/+$/, '');
  }
  return '';
}

function startServer(root, server) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const url = decodeURIComponent((req.url || '/').split('?')[0]);
      let file = path.join(root, url === '/' ? 'index.html' : url);
      if (!file.startsWith(root)) {
        res.writeHead(403).end();
        return;
      }
      const serveIndex = !fs.existsSync(file) || fs.statSync(file).isDirectory();
      if (serveIndex) file = path.join(root, 'index.html');
      fs.readFile(file, (err, data) => {
        if (err) {
          res.writeHead(404).end('bulunamadı');
          return;
        }
        let body = data;
        if (serveIndex && server) {
          // Sunucu adresini sayfaya göm (net.js window.CUBEWAR_SERVER okur).
          body = Buffer.from(
            data
              .toString('utf8')
              .replace(
                '<script type="importmap">',
                `<script>window.CUBEWAR_SERVER = ${JSON.stringify(server)};</script>\n    <script type="importmap">`
              )
          );
        }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
        res.end(body);
      });
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv.address().port));
  });
}

app.whenReady().then(async () => {
  const root = webRoot();
  if (!fs.existsSync(root)) {
    console.error('dist-native yok. Önce: npm run prepare:native');
    app.quit();
    return;
  }
  const server = serverUrl();
  const port = await startServer(root, server);
  const win = new BrowserWindow({
    width: 1280,
    height: 760,
    minWidth: 900,
    minHeight: 560,
    backgroundColor: '#060a16',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
  win.loadURL(`http://127.0.0.1:${port}/index.html`);
});

app.on('window-all-closed', () => app.quit());
