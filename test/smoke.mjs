import WebSocket from 'ws';
import { generateItem } from '../server/ai.js';

const URL = process.env.CW_WS_URL || 'ws://127.0.0.1:3000/ws';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class C {
  constructor(name) {
    this.name = name;
    this.inbox = [];
    this.waiters = [];
    this.ws = new WebSocket(URL);
    this.ws.on('message', (d) => this.inbox.push(JSON.parse(d)));
  }
  open() {
    return new Promise((res, rej) => {
      this.ws.on('open', res);
      this.ws.on('error', rej);
    });
  }
  send(t, p = {}) {
    this.ws.send(JSON.stringify({ ...p, t }));
  }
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
  close() {
    this.ws.close();
  }
}

const results = [];
function ok(name, cond, extra = '') {
  results.push({ name, pass: !!cond, extra });
  console.log((cond ? 'PASS' : 'FAIL') + ' · ' + name + (extra ? ' · ' + extra : ''));
}

// ---- yapay zekâ kontrolü
for (const q of ['bazooka', 'ateş eden aslan', 'kara delik', 'mega buz tankı', 'lazer kılıcı', 'zzz']) {
  const s = generateItem(q);
  console.log(`AI  "${q}" → ${s.label} | ${s.cost} küp | ${s.duration}s | ${s.category}/${s.behavior} | güç ${s.power}`);
}
const bz = generateItem('bazooka');
ok('bazooka maliyeti ~85', bz.cost >= 80 && bz.cost <= 95, String(bz.cost));
const lion = generateItem('aslan ateş eden silah');
ok(
  'aslan atan silah aslan fırlatır',
  lion.behavior === 'ranged' && lion.ammoModel === 'lion' && lion.model === 'rifle',
  lion.label + ' / ammo ' + lion.ammoModel
);
const lionPet = generateItem('aslan');
ok('aslan tek başına yoldaş', lionPet.behavior === 'companion' && lionPet.model === 'lion', lionPet.label + ' / ' + lionPet.cost + ' küp');
const trex = generateItem('trex');
ok('trex yoldaş + model', trex.behavior === 'companion' && trex.model === 'trex', trex.label + ' / ' + trex.cost + ' küp');
const luffy = generateItem('luffy');
ok('luffy karakter + model', luffy.behavior === 'companion' && luffy.model === 'luffy', luffy.label + ' / ' + luffy.cost + ' küp');
ok('kılıç maliyeti düşük', generateItem('kılıç').cost <= 55, String(generateItem('kılıç').cost));

// Zemin kazma yardımcısı: hücre merkezine ışınlan, 3 katmanı da kaz.
async function mineCells(c, cells, target = 70) {
  let cubes = 0;
  for (const [i, j] of cells) {
    for (let layer = 0; layer < 3; layer++) {
      c.send('motion', { pos: [i * 5, 0, j * 5], yaw: 0, speed: 0 });
      c.send('mine', { i, j });
      const r = await c.wait((m) => m.t === 'cubes' || m.t === 'notice', 1200).catch(() => null);
      if (r?.t === 'cubes') cubes = r.cubes;
      await sleep(195);
      if (cubes >= target) return cubes;
    }
  }
  return cubes;
}

// ---- çok oyunculu akış
const a = new C('A');
await a.open();
a.send('join', { name: 'Ali', color: '#35d0ff' });
const wa = await a.wait((m) => m.t === 'welcome');
const roomA = await a.wait((m) => m.t === 'room');
ok('oda oluşturuldu', !!wa.code && roomA.players.length === 1, wa.code);

const b = new C('B');
await b.open();
b.send('join', { name: 'Veli', color: '#ff4d8d', code: wa.code });
const wb = await b.wait((m) => m.t === 'welcome');
ok('kod ile aynı odaya katıldı', wb.code === wa.code);

const roomBoth = await a.wait((m) => m.t === 'room' && m.players.length === 2);
ok('iki oyuncu odada', roomBoth.players.length === 2);

a.send('selectMap', { mapId: 'ice' });
const roomIce = await a.wait((m) => m.t === 'room' && m.mapId === 'ice');
ok('host harita seçti', roomIce.mapId === 'ice');

b.send('selectMap', { mapId: 'dune' });
await sleep(150);
const afterLeave = a.inbox.filter((m) => m.t === 'room' && m.mapId === 'dune');
ok('host olmayan harita değiştiremiyor', afterLeave.length === 0);

// --- mod kuralları (v1.6)
b.send('selectMode', { mode: 'team' });
await sleep(180);
ok('host olmayan mod değiştiremiyor', !a.inbox.some((m) => m.t === 'room' && m.mode?.id === 'team'));
a.send('selectMode', { mode: 'team' });
const roomTeam = await a.wait((m) => m.t === 'room' && m.mode?.id === 'team', 3000);
ok('host modu TAKIM yaptı', roomTeam.mode.id === 'team' && roomTeam.mode.teams === true);
a.send('selectMode', { mode: 'classic' });
await a.wait((m) => m.t === 'room' && m.mode?.id === 'classic', 3000);

a.send('start');
const mapA = await a.wait((m) => m.t === 'map');
const mapB = await b.wait((m) => m.t === 'map');
ok('maç başladı ve iki istemciye harita gitti', mapA.map.ground?.tile === 5 && mapA.map.ground?.layers === 3, `${mapA.map.name}, zemin ${mapA.map.ground?.tile}m × ${mapA.map.ground?.layers} kat`);
ok('düşük yerçekimi haritası', mapA.map.gravity === -16, String(mapA.map.gravity));

// zemin kazma: 5 hücre × (9+4+1) = 70 küp
const CELLS = [[2, 0], [3, 0], [4, 0], [0, 2], [0, 3], [2, -2], [3, -2], [4, -2], [2, 3], [3, 3]];
const collected = await mineCells(a, CELLS, 70);
ok('zemin küpleri kazıldı', collected >= 70, String(collected) + ' küp');

// uzaktan kazma reddi
a.send('motion', { pos: [0, 0, 0], yaw: 0, speed: 0 });
a.send('mine', { i: 20, j: 0 });
const farRes = await a.wait((m) => m.t === 'cubes' || m.t === 'notice', 900).catch(() => null);
ok('uzaktaki zemin kazılamıyor', !farRes || farRes.t !== 'cubes');

// KISMI ÜRETİM: bazooka 85, elimizde 70 → reddedilmez, elindekiyle başlar
a.send('craft', { text: 'bazooka' });
const poor = await a.wait((m) => m.t === 'craftResult' && m.spec?.input === 'bazooka');
ok(
  'küp yetmese de kısmi üretim başladı',
  poor.ok === true && poor.partial === true && poor.percent > 0 && poor.percent < 100 && poor.need > 0,
  `%${poor.percent} ödendi · ${poor.need} küp eksik · ${poor.paid}/${poor.cost}`
);

const partial = await a
  .wait((m) => m.t === 'state' && m.players.find((p) => p.id === wa.id)?.building?.waiting, 12000)
  .catch(() => null);
const pBuild = partial?.players.find((p) => p.id === wa.id)?.building;
ok('kısmi inşa durumu istemciye yayınlanıyor', !!pBuild && pBuild.percent > 0 && pBuild.need > 0, pBuild ? `%${pBuild.percent} · ${pBuild.need} küp eksik` : 'yok');

// Kalan küpü kaz → inşa kendiliğinden tamamlanır
await mineCells(a, [[-2, -3], [-3, -3], [-4, -3], [-2, -4], [-3, -4], [5, 0], [6, 0], [5, 1], [6, 1], [5, -1]], 200);
const bazBuilt = await a.wait((m) => m.t === 'event' && m.kind === 'craft' && m.id === wa.id, 15000).catch(() => null);
ok('küp gelince inşa otomatik tamamlandı', !!bazBuilt, bazBuilt?.item?.label);

// yeterli küp
await sleep(600);
a.send('craft', { text: 'kılıç' });
const crafted = await a.wait((m) => m.t === 'craftResult');
ok('kılıç üretimi başladı', crafted.ok === true && crafted.spec.behavior === 'melee', crafted.spec?.label + ' / ' + crafted.spec?.cost);

// Kılıç için küp yetmediyse kazıp tamamla (kısmi inşa akışı)
if (crafted.need > 0) {
  await mineCells(a, CELLS, 999);
}

const built = await a.wait(
  (m) => m.t === 'event' && m.kind === 'craft' && m.id === wa.id,
  15000
);
ok('üretim tamamlandı', !!built, built.item?.label);

const st = await a.wait((m) => m.t === 'state' && m.players.find((p) => p.id === wa.id)?.items.length === 2);
const meNow = st.players.find((p) => p.id === wa.id);
ok('envanterde silahlar var', meNow.items.length === 2, meNow.items.map((i) => i.label).join(' + '));

// yakın dövüş hasarı
const x = 4;
const z = 4;
a.send('motion', { pos: [x, 0, z], yaw: 0, speed: 0 });
b.send('motion', { pos: [x, 0, z + 2], yaw: 0, speed: 0 });
await sleep(300);
a.send('fire', { dir: { x: 0, y: 0, z: 1 } });
const hit = await a.wait((m) => m.t === 'event' && m.kind === 'hit', 3000).catch(() => null);
ok('kılıç hasar verdi', !!hit && hit.dmg > 0, hit ? hit.dmg + ' hasar' : 'vuruş yok');

// mermili silah testi: B zemini kazıyıp küp toplasın
const bCubes = await mineCells(b, [[-2, 2], [-3, 2], [-4, 2], [-2, 3], [-3, 3], [-4, 3], [-2, 4], [-3, 4]], 70);
ok('B zemin kazıdı', bCubes >= 70, String(bCubes) + ' küp');

await sleep(400);
b.send('craft', { text: 'tabanca' });
const bCraft = await b.wait((m) => m.t === 'craftResult');
if (bCraft.ok) {
  const bBuilt = await b.wait((m) => m.t === 'event' && m.kind === 'craft' && m.id === wb.id, 15000).catch(() => null);
  ok('B silah üretti', !!bBuilt, bBuilt?.item?.label);
  const bState = await b.wait((m) => m.t === 'state' && m.players.find((p) => p.id === wb.id)?.items.length === 1, 4000).catch(() => null);
  const bMe = bState?.players.find((p) => p.id === wb.id);
  ok('B envanterinde silah var', !!bMe && bMe.items.length === 1, bMe?.items[0]?.label);
  b.send('motion', { pos: [x, 0, z + 2], yaw: 0, speed: 0 });
  await sleep(300);
  b.send('fire', { dir: { x: 0, y: 0.35, z: 1 } });
  const shoot = await b.wait((m) => m.t === 'event' && m.kind === 'shoot' && m.by === wb.id, 3000).catch(() => null);
  ok('mermi atıldı', !!shoot);
  const proj = await b.wait((m) => m.t === 'state' && m.projectiles.length > 0, 3000).catch(() => null);
  ok('mermi durumda görünüyor', !!proj);
  // rakibe ateş → hasar olayı (silahın kendi bekleme süresi kadar bekle)
  await sleep(Math.ceil((bCraft.spec.stats?.cooldown || 0.5) * 1000) + 150);
  b.send('fire', { dir: { x: 0, y: 0, z: -1 } });
  const bHit = await b.wait((m) => m.t === 'event' && m.kind === 'hit' && m.by === wb.id, 3000).catch(() => null);
  ok('tüfek rakibe hasar verdi', !!bHit, bHit ? bHit.dmg + ' hasar' : 'isabet yok');
} else {
  ok('B silah üretti', false, 'sebep ' + bCraft.reason);
}

// ölüm / respawn
a.send('motion', { pos: [0, 0, 0], yaw: 0, speed: 0 });
b.send('motion', { pos: [0, 0, 0], yaw: 0, speed: 0 });

// --- TAKIM modu: takım ataması ve takım skoru
const c = new C('C');
await c.open();
c.send('join', { name: 'Can', color: '#6ee7a8' });
const wc = await c.wait((m) => m.t === 'welcome');
const d = new C('D');
await d.open();
d.send('join', { name: 'Deniz', color: '#b06bff', code: wc.code });
await d.wait((m) => m.t === 'welcome');
await c.wait((m) => m.t === 'room' && m.players.length === 2, 4000);
c.send('selectMode', { mode: 'team' });
await c.wait((m) => m.t === 'room' && m.mode?.id === 'team', 3000);
c.send('start');
const teamState = await c.wait((m) => m.t === 'state' && m.players.length === 2, 6000);
ok(
  'takım modunda oyuncular A/B',
  teamState.players.every((p) => p.team === 'A' || p.team === 'B') && new Set(teamState.players.map((p) => p.team)).size === 2,
  teamState.players.map((p) => p.name + ':' + p.team).join(', ')
);
ok('takım skoru sıfırdan başlıyor', teamState.teamScore?.A === 0 && teamState.teamScore?.B === 0);
ok('takım modunda respawn açık', teamState.respawn === true);

// --- BATTLE ROYALE: daralan alan + alan dışı hasar
const e = new C('E');
await e.open();
e.send('join', { name: 'Ece', color: '#ffcf5c' });
const we = await e.wait((m) => m.t === 'welcome');
const f = new C('F');
await f.open();
f.send('join', { name: 'Furkan', color: '#ff8a3d', code: we.code });
await f.wait((m) => m.t === 'welcome');
const g = new C('G');
await g.open();
g.send('join', { name: 'Gizem', color: '#00e5a0', code: we.code });
await g.wait((m) => m.t === 'welcome');
await e.wait((m) => m.t === 'room' && m.players.length === 3, 4000);
e.send('selectMode', { mode: 'battleroyale' });
await e.wait((m) => m.t === 'room' && m.mode?.id === 'battleroyale', 3000);
e.send('start');
const brMap = await e.wait((m) => m.t === 'map', 6000);
const brState = await e.wait((m) => m.t === 'state' && !!m.zone, 6000);
ok('BR güvenli alanı oluştu', brState.zone.r > 0 && brState.zone.r < brMap.map.radius, 'r=' + brState.zone.r);
ok('BR modunda respawn kapalı', brState.respawn === false);
const lim = (brMap.map.radius || 150) - 2;
e.send('motion', { pos: [0, 0, lim], yaw: 0, speed: 0 });
const hurt = await e
  .wait((m) => m.t === 'state' && (m.players.find((p) => p.id === we.id)?.hp ?? 100) < 100, 5000)
  .catch(() => null);
ok('alan dışında hasar alınıyor', !!hurt, hurt ? 'hp ' + hurt.players.find((p) => p.id === we.id).hp : 'hasar yok');

// alan dışında ölüm → çantadaki küpler yere dökülür ve toplanabilir
const brCubes = await mineCells(e, [[1, 0], [2, 0], [3, 0], [1, 1], [2, 1]], 25);
ok('BR modunda kazma çalışıyor', brCubes >= 20, String(brCubes) + ' küp');
e.send('motion', { pos: [0, 0, lim], yaw: 0, speed: 0 });
const deathEv = await e.wait((m) => m.t === 'event' && m.kind === 'death' && m.id === we.id, 20000).catch(() => null);
ok('alan dışında ölüm gerçekleşti', !!deathEv);
const drop = await e.wait((m) => m.t === 'cubeDrop', 4000).catch(() => null);
const dropTotal = drop ? drop.cubes.reduce((s, c) => s + c.amount, 0) : 0;
ok('ölünce küpler yere dökülüyor', !!drop && dropTotal > 0, drop ? dropTotal + ' küp · ' + drop.cubes.length + ' parça' : 'dökülmedi');
const dropCube = drop?.cubes?.[0];
if (dropCube) {
  f.send('motion', { pos: [dropCube.x, 0, dropCube.z], yaw: 0, speed: 0 });
  await sleep(260);
  f.send('collect', { id: dropCube.id });
  const got = await f.wait((m) => m.t === 'cubes' && m.amount > 0, 3000).catch(() => null);
  ok('düşen küp toplanabiliyor', !!got, got ? '+' + got.amount + ' küp' : 'toplanamadı');
}
g.close();
c.close();
d.close();
e.close();
f.close();

// ================= v2 savaş derinliği (Faz 1) =================
// A oyuncusunun envanteri: bazooka + kılıç.
const v2State = await a.wait((m) => m.t === 'state' && m.players.find((p) => p.id === wa.id)?.items.length >= 1, 5000).catch(() => null);
const v2Me = v2State?.players.find((p) => p.id === wa.id);
ok('v2: istemciye element alanı geldi', !!v2Me && !!v2Me.element, v2Me ? v2Me.element : 'yok');

// --- güvenlik: zararlı üretim reddedilir, sohbet maskelenir
await sleep(400);
a.send('craft', { text: 'gerçek bomba yapımı' });
const unsafe = await a.wait((m) => m.t === 'craftResult' && m.reason === 'unsafe', 3000).catch(() => null);
ok('v2: zararlı istek reddedildi', !!unsafe && !!unsafe.message, unsafe?.message);
a.send('say', { text: 'salak mısın' });
const masked = await a.wait((m) => m.t === 'event' && m.kind === 'announce' && m.text.includes('*'), 3000).catch(() => null);
ok('v2: sohbet filtresi çalıştı', !!masked, masked?.text);

// --- PWA dosyaları sunuluyor
const pwa = await Promise.all([
  fetch('http://127.0.0.1:3000/manifest.json').then((r) => ({ s: r.status, j: r.headers.get('content-type') })).catch(() => null),
  fetch('http://127.0.0.1:3000/sw.js').then((r) => r.status).catch(() => null)
]);
ok('v2: manifest ve service worker yayında', pwa[0]?.s === 200 && pwa[1] === 200, `manifest ${pwa[0]?.s} · sw ${pwa[1]}`);

// --- özellik anahtarları: host kapatınca diğer istemciler de görür
const beforeNonHost = b.inbox.length;
b.send('setFeature', { key: 'director', on: false });
await sleep(200);
ok('v2: host olmayan özellik değiştiremiyor', !b.inbox.slice(beforeNonHost).some((m) => m.t === 'room'));
a.send('setFeature', { key: 'director', on: false });
const featRoom = await b.wait((m) => m.t === 'room' && m.features?.director === false, 3000).catch(() => null);
ok('v2: host yapay zeka yönetmeni kapattı', !!featRoom);
a.send('setFeature', { key: 'director', on: true });
await sleep(150);

console.log('\n--- özet ---');
const fails = results.filter((r) => !r.pass);
console.log(`${results.length - fails.length}/${results.length} test geçti`);
if (fails.length) console.log('BAŞARISIZ:', fails.map((f) => f.name).join(', '));
a.close();
b.close();
await sleep(200);
process.exit(fails.length ? 1 : 0);
