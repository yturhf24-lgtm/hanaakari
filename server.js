// 花灯り村のサーバー。Node.js の標準機能だけで動きます。
const http = require('http');
const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const ws = require('./ws.js');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const MAX_PLAYERS = Math.min(1000, Number(process.env.MAX_PLAYERS) || 600);
const MAX_PER_HOME = Number(process.env.MAX_PER_HOME) || 40; // 同じ回線から入れる人数(学校やスマホ回線は、大勢が同じ住所になる)
// 遠くの人の動きを送る間隔(ミリ秒)。混むほど間をあけて、通信量を抑える(大勢で長く遊べるように)
const farGap = (n) => (thrift ? 20000 : n <= 60 ? 2500 : n <= 200 ? 5000 : 10000);
const FAR_MAX = 80;    // 遠くの人として送る人数の上限(近い順)。それより遠い人は、たまにまとめて
const NEAR = 24;       // 細かく送る、近くの人の数
const CROWD = 40;      // これより多いときは、おしゃべりは近くの人にだけ届く
const HEAR = 60;       // その届くきょり(メートル)
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.hdr': 'application/octet-stream', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream',
};
const SQUEEZE = ['.html', '.js', '.css', '.gltf', '.bin']; // 縮めて送る種類
const EMOTES = ['wave', 'sit', 'yahoo'];

const slots = new Array(1024).fill(null); // 番号 -> プレイヤー
const players = new Set();
let version = 0; // だれかが動くたびに増える

const tell = (p, type, data) => p.line.write(ws.frame(JSON.stringify([type, data])));
function broadcast(type, data, who = players) {
  const packet = ws.frame(JSON.stringify([type, data]));
  for (const p of who) p.line.write(packet);
}
let news = []; // 出入りの知らせ。大勢が一度に出入りしても重くならないよう、まとめて送る
const card = (p) => [p.slot, p.name, p.color, p.x, p.z, p.r];
const clean = (text, max) => String(text ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
const num = (v, min, max) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : 0);
// 公開先の中継を通るときは、中継が最後に書き足した住所を見る
const home = (req) => req.headers['cf-connecting-ip'] || String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() || req.socket.remoteAddress;

// 1人の位置を5バイトに詰める: 番号10、x12、z13、向き5ビット(10cm刻み)
const turn = Math.PI * 2;
function put(buf, at, p) {
  const x = Math.round((p.x + 150) * 10), z = Math.round((p.z + 90) * 10), r = Math.round((((p.r % turn) + turn) % turn) / turn * 32) % 32;
  buf.writeUIntBE(((p.slot * 4096 + x) * 8192 + z) * 32 + r, at, 5);
}
const far2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

// 動いた人の分だけを送る。近くの人は細かく、遠くの人はたまに
// 近くの人の動きを送る間隔(ミリ秒)。混んでいるときや、サーバーが追いつかないときは長くする
// 無料の通信量(月5GB)を超えると、その月はゲームが止まる。月の使用量を見積もり、超えそうなら節約する
const BUDGET = (Number(process.env.BUDGET_GB) || 4.5) * 1e9; // 余裕を残して4.5GB
const SPENT = path.join(os.tmpdir(), 'hanaakari-spent.json'); // 再起動しても月の使用量を覚えておく(消えたときは0から)
const month = () => new Date().toISOString().slice(0, 7);
let ledger = { month: month(), base: 0 }; // base: この月に、前に動いていたときまでに使った量
try { const old = JSON.parse(fs.readFileSync(SPENT, 'utf8')); if (old.month === ledger.month) ledger.base = old.total; } catch { /* はじめて */ }
const used = () => ledger.base + ws.stats.real();
let thrift = 0; // 0: ふつう 1: 節約 2: 新しい人は入れない
setInterval(() => {
  if (ledger.month !== month()) ledger = { month: month(), base: -ws.stats.real() }; // 月が変わったら0から
  try { fs.writeFileSync(SPENT, JSON.stringify({ month: ledger.month, total: used() })); } catch { /* 書けなくても動く */ }
  const share = used() / BUDGET;
  thrift = share > 0.97 ? 2 : share > 0.75 ? 1 : 0;
}, 60000);

let pace = 250, late = 0, due = 0;
let near = 24; // 細かく送る近くの人の数(混むと減らす)
function choosePace() {
  const n = players.size;
  const base = thrift ? 1200 : n <= 60 ? 250 : n <= 150 ? 400 : n <= 300 ? 700 : 1000;
  near = thrift ? 10 : n <= 200 ? NEAR : 14;
  const next = late > 250 ? Math.min(2000, base * 2) : late > 80 ? base * 1.5 : base;
  if (next === pace) return;
  pace = next;
  broadcast('pace', pace);
}
setInterval(choosePace, 3000);
let beat = 0;
const room = Buffer.alloc(1 + 1024 * 5);
const room2 = Buffer.alloc(1 + 1024 * 5);
// 動いた人を詰める。近くの人と遠くの人は別の包みにするが、同じ回にまとめて1回で送る(送る回数が減るほど安い)
function gather(p, list, buf, kind) {
  let n = 1;
  for (const q of list) {
    if (q === p || q.fresh || p.sent[q.slot] === q.version || slots[q.slot] !== q) continue;
    p.sent[q.slot] = q.version;
    put(buf, n, q);
    n += 5;
  }
  if (n === 1) return null;
  buf[0] = kind;
  return ws.frame(buf.subarray(0, n));
}
(function tick() {
  const now = Date.now(), farEvery = Math.max(1, Math.round(farGap(players.size) / pace));
  if (due) late += (Math.max(0, now - due) - late) * 0.1;
  due = now + pace;
  setTimeout(tick, pace);
  beat++;
  if (news.length) {
    broadcast('news', news);
    news = [];
    for (const p of players) p.fresh = false;
  }
  for (const p of players) {
    if (p.hidden || p.line.backlog > 16384) continue; // 画面を見ていない人、通信が遅い人には、あとでまとめて
    if ((beat + p.slot) % 5 === 0 || !p.near) {
      const order = [...players].filter((q) => q !== p).map((q) => [far2(p, q), q]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
      p.near = order.slice(0, near);
      p.mid = order.slice(near, near + FAR_MAX);
    }
    const a = gather(p, p.near, room, 1);
    let b = null;
    if ((beat + p.slot) % farEvery === 0) {
      p.farBeat = (p.farBeat || 0) + 1;
      // 近めの遠い人は毎回、もっと遠い人は4回に1回だけ
      b = gather(p, p.farBeat % 4 === 0 || players.size <= near + FAR_MAX ? players : p.mid, room2, 2);
    }
    if (a && b) p.line.write(Buffer.concat([a, b]));
    else if (a || b) p.line.write(a || b);
  }
})();
// 静かなときも合図を送り、返事のない人は村を出たことにする
setInterval(() => {
  const now = Date.now();
  for (const p of [...players]) now - p.line.seen > 75000 ? p.line.end() : p.line.write(ws.PING);
}, 25000);

function connect(req, socket, head, url) {
  const from = home(req);
  let player = null;
  const line = ws.accept(req, socket, head, {
    message: (data) => player && hear(player, data),
    close() {
      if (!player) return;
      players.delete(player);
      slots[player.slot] = null;
      news.push(['leave', player.slot]);
    },
  });
  if (!line) return;
  let same = 0;
  for (const p of players) if (p.from === from) same++;
  if (players.size >= MAX_PLAYERS || same >= MAX_PER_HOME || thrift === 2) { // 通信量が今月の上限ぎりぎりのときも、新しい人は待ってもらう
    line.write(ws.frame(JSON.stringify(['full', null])));
    return setTimeout(() => line.end(), 1000);
  }
  player = {
    line, from, slot: slots.indexOf(null),
    name: clean(url.searchParams.get('name'), 10) || '名なし',
    color: Math.round(num(Number(url.searchParams.get('color')), 0, 1) * 100) / 100,
    x: 1, z: 201, r: Math.PI, version: ++version,
    sent: new Uint32Array(1024), near: null, hidden: false, fresh: true,
    lastChat: 0, lastEmote: 0, quota: 0, quotaAt: 0,
  };
  news.push(['join', card(player)]);
  players.add(player);
  slots[player.slot] = player;
  for (const q of players) player.sent[q.slot] = q.version;
  tell(player, 'welcome', { id: player.slot, edition, pace, people: [...players].map(card) });
}

const round = (v) => Math.round(v * 10) / 10;
function hear(p, data) {
  const now = Date.now();
  if (now - p.quotaAt > 1000) { p.quotaAt = now; p.quota = 0; }
  if (++p.quota > 40) return p.line.end(); // 送りすぎ
  if (typeof data !== 'string') { // 位置
    if (data.length !== 5) return;
    const v = data.readUIntBE(0, 5);
    const x = round(num((Math.floor(v / 524288) % 4096) / 10 - 150, -148, 148)), z = round(num((Math.floor(v / 64) % 8192) / 10 - 90, -86, 368)), r = (v % 64) / 64 * turn;
    if (x !== p.x || z !== p.z || r !== p.r) Object.assign(p, { x, z, r, version: ++version });
    return;
  }
  let msg;
  try { msg = JSON.parse(data); } catch { return; }
  if (!Array.isArray(msg)) return;
  const [type, value] = msg;
  const around = () => (players.size <= CROWD ? players : [...players].filter((q) => far2(p, q) < HEAR * HEAR));
  if (type === 'hidden') p.hidden = !!value;
  else if (type === 'chat' && now - p.lastChat > 800) {
    const text = clean(value, 40);
    if (text) { p.lastChat = now; broadcast('chat', { id: p.slot, name: p.name, text }, around()); }
  } else if (type === 'emote' && EMOTES.includes(value) && now - p.lastEmote > 500) {
    p.lastEmote = now;
    broadcast('emote', { id: p.slot, emote: value }, around());
  }
}

// ゲームの版。新しくしたとき、開いたままの人に読み直しをすすめるのに使う
const edition = (() => {
  const sum = crypto.createHash('sha1');
  for (const f of fs.readdirSync(PUBLIC).filter((f) => /\.(js|css|html)$/.test(f)).sort()) sum.update(f).update(fs.readFileSync(path.join(PUBLIC, f)));
  return sum.digest('hex').slice(0, 10);
})();

// 一度縮めたファイルは覚えておく
const packed = new Map();
function pack(file, stamp, data) {
  const old = packed.get(file);
  if (old?.stamp === stamp) return old.data;
  const small = zlib.gzipSync(data);
  packed.set(file, { stamp, data: small });
  return small;
}

// 公開先の通信量を節約する: 画像などの重い物は GitHub Pages に置いてあればそちらから配る。なければ自分で配る
const [owner, repo] = (process.env.RENDER_GIT_REPO_SLUG || '').split('/');
const PAGES = process.env.ASSET_BASE || (repo ? `https://${owner.toLowerCase()}.github.io/${repo}/public/` : '');
let away = false;
async function lookForPages() {
  try { away = (await fetch(PAGES + 'assets/kloofendal_48d_partly_cloudy_puresky_2k.hdr', { method: 'HEAD', signal: AbortSignal.timeout(8000) })).ok; } catch { away = false; }
  console.log(away ? `画像は ${PAGES} から配ります` : '画像はこのサーバーから配ります');
}
if (PAGES) { lookForPages(); setInterval(lookForPages, 10 * 60 * 1000); }

function serve(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
  const name = pathname === '/' ? 'index.html' : pathname.slice(1);
  const file = path.join(PUBLIC, path.normalize(name));
  if (!file.startsWith(PUBLIC + path.sep)) return res.writeHead(403).end();
  fs.stat(file, (missing, info) => {
    if (missing || !info.isFile()) return res.writeHead(404).end('Not found');
    if (away && name.startsWith('assets/')) return res.writeHead(302, { Location: PAGES + name, 'Cache-Control': 'public, max-age=3600', 'Access-Control-Allow-Origin': '*' }).end();
    const ext = path.extname(file), stamp = `"${info.size.toString(36)}-${Math.floor(info.mtimeMs).toString(36)}"`;
    const headers = {
      'Content-Type': TYPES[ext] || 'application/octet-stream',
      'Cache-Control': name.startsWith('assets/') ? 'public, max-age=86400' : 'no-cache',
      ETag: stamp, Vary: 'Accept-Encoding',
    };
    if (String(req.headers['if-none-match'] || '').replace('W/', '') === stamp) return res.writeHead(304, headers).end(); // 変わっていなければ送らない
    fs.readFile(file, (err, data) => {
      if (err) return res.writeHead(404).end('Not found');
      if (SQUEEZE.includes(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
        data = pack(file, stamp, data);
        headers['Content-Encoding'] = 'gzip';
      }
      ws.stats.sent += data.length + 300; ws.stats.writes++; // ファイルを配った量も月の量に入れる
      res.writeHead(200, { ...headers, 'Content-Length': data.length });
      res.end(req.method === 'HEAD' ? undefined : data);
    });
  });
}

http.createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.on('error', () => {});
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch { return res.writeHead(400).end(); } // おかしな住所が来ても落ちない
  if (url.pathname === '/stats') return res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({ people: players.size, pace, late: Math.round(late), sentMB: Math.round(ws.stats.sent / 1e5) / 10, realMB: Math.round(ws.stats.real() / 1e5) / 10, monthGB: Math.round(used() / 1e7) / 100, thrift, hours: Math.round(process.uptime() / 360) / 10 }));
  serve(req, res, url.pathname);
}).on('upgrade', (req, socket, head) => {
  socket.on('error', () => {});
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch { return socket.destroy(); }
  if (url.pathname !== '/ws') return socket.destroy();
  connect(req, socket, head, url);
}).listen(PORT, () => {
  console.log(`花灯り村サーバー起動: http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list) {
      if (a.family === 'IPv4' && !a.internal) console.log(`同じWi-Fiのスマホ・タブレットから: http://${a.address}:${PORT}`);
    }
  }
});
