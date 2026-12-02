// Native kabuk (Android APK / Windows) için statik paket üretir.
// public/ kopyalanır, three.js /vendor/three altına eklenir ve
// sunucu adresi index.html içine gömülür:
//   1) CUBEWAR_SERVER ortam değişkeni   2) native-server.txt   3) boş (aynı köken)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'public');
const out = path.join(root, 'dist-native');
const three = path.join(root, 'node_modules/three/build/three.module.js');

function readServer() {
  const fromEnv = (process.env.CUBEWAR_SERVER || '').trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  const file = path.join(root, 'native-server.txt');
  if (fs.existsSync(file)) {
    const line = fs
      .readFileSync(file, 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith('#'));
    if (line) return line.replace(/\/+$/, '');
  }
  return '';
}

fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(src, out, { recursive: true });

if (!fs.existsSync(three)) {
  console.error('three.js bulunamadı, önce: npm ci');
  process.exit(1);
}
fs.mkdirSync(path.join(out, 'vendor/three'), { recursive: true });
fs.copyFileSync(three, path.join(out, 'vendor/three/three.module.js'));
// Native kabukta service worker'a gerek yok; eski önbellek sorun çıkarmasın.
fs.rmSync(path.join(out, 'sw.js'), { force: true });

const server = readServer();
const indexFile = path.join(out, 'index.html');
let html = fs.readFileSync(indexFile, 'utf8');
const inject = server
  ? `    <script>window.CUBEWAR_SERVER = ${JSON.stringify(server)};</script>\n`
  : '';
html = html.replace('<script type="importmap">', `${inject}    <script type="importmap">`);
fs.writeFileSync(indexFile, html);

console.log(`dist-native hazır${server ? ` · sunucu: ${server}` : ' · sunucu: (yerel/açık değil)'}`);
if (!server) {
  console.warn(
    'UYARI: native-server.txt boş. APK/Windows sürümü oynanabilir bir sunucuya bağlanmaz —\n' +
      '       iki cihazlık oyun için çevrimiçi sunucu adresini native-server.txt dosyasına yaz.'
  );
}
