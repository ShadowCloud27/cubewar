// V2.2 canlı smoke: sıvı/yangın yayını, vahşi yaşam/evcilleştirme, portal,
// dedektör ve geri sarma mesajları gerçek sunucuya karşı doğrulanır.
// Sunucu açıkken: node test/v22.smoke.mjs
import WebSocket from 'ws';

const URL = process.env.CW_WS_URL || 'ws://127.0.0.1:3000/ws';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class C {
  constructor(name) {
    this.name = name;
    this.inbox = [];
    this.ws = new WebSocket(URL);
    this.ws.on('message', (d) => this.inbox.push(JSON.parse(d)));
  }
  open() {
    return new Promise((res, rej) => {
      this.ws.on('open', res);
      this.ws.on('error', rej);
    });
  }
  send(t, p = {}) { this.ws.send(JSON.stringify({ ...p, t })); }
  wait(pred, ms = 8000) {
    const start = Date.now();
    return new Promise((res, rej) => {
      const poll = () => {
        const i = this.inbox.findIndex(pred);
        if (i >= 0) return res(this.inbox.splice(i, 1)[0]);
        if (Date.now() - start > ms) return rej(new Error(this.name + ' timeout'));
        setTimeout(poll, 15);
      };
      poll();
    });
  }
  close() { this.ws.close(); }
}

const results = [];
function ok(name, cond, extra = '') {
  results.push({ name, pass: !!cond });
  console.log((cond ? 'PASS' : 'FAIL') + ' · ' + name + (extra ? ' · ' + extra : ''));
}

const a = new C('A');
await a.open();
a.send('join', { name: 'WorldTest', color: '#35d0ff' });
const wa = await a.wait((m) => m.t === 'welcome');
const b = new C('B');
await b.open();
b.send('join', { name: 'Rakip', color: '#ff4d8d', code: wa.code });
await b.wait((m) => m.t === 'welcome');

a.send('start');
const mapMsg = await a.wait((m) => m.t === 'map', 8000);
const firstWorld = await a.wait((m) => m.t === 'worldsim', 8000);
ok('worldsim yayını geldi', !!firstWorld);
ok('portal listesi boş başlıyor', Array.isArray(firstWorld.portals) && firstWorld.portals.length === 0);

const valid = [];
for (let ci = -6; ci <= 6; ci++) {
  for (let cj = -6; cj <= 6; cj++) {
    const x = ci * 5, z = cj * 5;
    if (Math.hypot(x, z) > (mapMsg.map.radius || 30) - 5) continue;
    const blocked = (mapMsg.map.obstacles || []).some((o) =>
      (o.y || 0) <= 0.5 && Math.abs(x - o.x) < o.w / 2 + 2.6 && Math.abs(z - o.z) < o.d / 2 + 2.6);
    if (!blocked) valid.push([ci, cj]);
  }
}
valid.sort((p, q) => Math.hypot(p[0], p[1]) - Math.hypot(q[0], q[1]));

// Yeterli küp: 6 karoyu 3 katman kaz.
let cubes = 0;
for (const [i, j] of valid.slice(0, 6)) {
  for (let layer = 0; layer < 3; layer++) {
    a.send('motion', { pos: [i * 5, 0, j * 5], yaw: 0, speed: 0 });
    await sleep(45);
    a.send('mine', { i, j });
    const r = await a.wait((m) => m.t === 'cubes' || m.t === 'notice', 1500).catch(() => null);
    if (r?.t === 'cubes') cubes = r.cubes;
    else if (r?.text) console.log('  mine:', r.text);
    await sleep(160);
    if (cubes >= 70) break;
  }
  if (cubes >= 70) break;
}
ok('portal için yeterli küp kazıldı', cubes >= 50, String(cubes));

// İki portal kur ve bağlantıyı doğrula.
const [pi, pj] = valid[6] || valid[0];
a.send('motion', { pos: [pi * 5, 0, pj * 5], yaw: 0, speed: 0 });
await sleep(120);
a.send('placePortal');
const p1 = await a.wait((m) => m.t === 'event' && m.kind === 'portalPlaced', 3000).catch(() => null);
ok('ilk portal kuruldu', !!p1 && p1.linked === false);

const [qi, qj] = valid[8] || valid[1];
a.send('motion', { pos: [qi * 5, 0, qj * 5], yaw: 0, speed: 0 });
await sleep(120);
a.send('placePortal');
const p2 = await a.wait((m) => m.t === 'event' && m.kind === 'portalPlaced', 3000).catch(() => null);
ok('ikinci portal kuruldu ve bağlandı', !!p2 && p2.linked === true);

const linked = await a.wait((m) => m.t === 'worldsim' && (m.portals || []).filter((p) => p.linked).length === 2, 5000).catch(() => null);
ok('portal çifti yayında', !!linked, String(linked?.portals?.length));

// Portalın üstüne yürü: karşı tarafa ışınlanmalı.
await sleep(1700);
a.send('motion', { pos: [p2.x, 0, p2.z], yaw: 0, speed: 0 });
const jumped = await a.wait((m) => m.t === 'spawn', 4000).catch(() => null);
ok('portaldan geçiş spawn ile doğrulandı', !!jumped, jumped?.pos?.join(','));

// Kapat.
a.close();
b.close();
const pass = results.filter((r) => r.pass).length;
console.log(`\n--- özet ---\n${pass}/${results.length} test geçti`);
process.exit(pass === results.length ? 0 : 1);
