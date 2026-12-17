// 花灯り村のサーバー。Node.js の標準機能だけで動きます。
const http = require('http');
const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const MAX_PLAYERS = 40;
const MAX_PER_HOME = 8; // 同じ回線から入れる人数
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.hdr': 'application/octet-stream', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream',
};
const SQUEEZE = ['.html', '.js', '.css', '.gltf', '.bin']; // 縮めて送る種類
const EMOTES = ['wave', 'sit', 'yahoo'];

const players = new Map(); // id -> プレイヤー

function send(player, event, data) {
  if (player.res) return player.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  // 取りに来る人の分はためておく。位置は最新だけでよい
  if (event === 'state') player.mail = player.mail.filter((m) => m[0] !== 'state');
  player.mail.push([event, data]);
  if (player.mail.length > 200) player.mail.shift();
  player.wake?.();
}
function broadcast(event, data) {
  for (const p of players.values()) send(p, event, data);
}
const view = (p) => ({ id: p.id, name: p.name, color: p.color, x: p.x, z: p.z, r: p.r });
const clean = (text, max) => String(text ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
const num = (v, min, max) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : 0);
// 公開先の中継を通るときは、中継が最後に書き足した住所を見る
const home = (req) => req.headers['cf-connecting-ip'] || String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() || req.socket.remoteAddress;

// 位置をまとめて配信。だれも動いていないときは送らない
let told = '';
setInterval(() => {
  if (!players.size) return;
  const all = [...players.values()].map(view), now = JSON.stringify(all);
  if (now === told) return;
  told = now;
  broadcast('state', all);
}, 100);
// 静かなときも、接続が切られないように合図を送る
setInterval(() => { for (const p of players.values()) p.res?.write(':\n\n'); }, 20000);
// 取りに来なくなった人は、村を出たことにする
setInterval(() => { for (const p of players.values()) if (!p.res && !p.wake && Date.now() - p.seen > 15000) leave(p); }, 5000);
function leave(player) {
  if (players.delete(player.id)) broadcast('leave', { id: player.id });
}

function connect(req, res, url) {
  if (players.size >= MAX_PLAYERS) return res.writeHead(503).end('満員です');
  const from = home(req);
  if ([...players.values()].filter((p) => p.from === from).length >= MAX_PER_HOME) return res.writeHead(429).end('この回線からの人数がいっぱいです');
  const stream = url.pathname === '/events';
  if (stream) res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no', Connection: 'keep-alive' });
  const hue = Number(url.searchParams.get('color'));
  const player = {
    id: crypto.randomUUID(),
    token: crypto.randomUUID(),
    name: clean(url.searchParams.get('name'), 10) || '名なし',
    color: num(hue, 0, 1),
    x: 1, z: 201, r: Math.PI,
    lastChat: 0, lastEmote: 0,
    from, res: stream ? res : null, mail: [], wake: null, seen: Date.now(),
  };
  players.set(player.id, player);
  send(player, 'welcome', { id: player.id, token: player.token });
  broadcast('state', [...players.values()].map(view));
  if (stream) res.on('close', () => leave(player));
  else collect(player, res);
}

// ためた知らせを渡す。なければ少し待つ(つなぎっぱなしの通信が使えない公開方法のため)
function collect(player, res) {
  player.wake?.(); // 前の待ちは終わらせる
  player.seen = Date.now();
  const done = () => {
    clearTimeout(timer);
    if (player.wake === done) player.wake = null;
    player.seen = Date.now();
    if (res.destroyed || res.writableEnded) return;
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(player.mail.splice(0)));
  };
  const timer = setTimeout(done, 20000);
  if (player.mail.length) return done();
  player.wake = done;
  res.on('close', () => { if (player.wake === done) { clearTimeout(timer); player.wake = null; } });
}

function action(req, res) {
  let body = '';
  req.on('data', (chunk) => {
    body += chunk;
    if (body.length > 2000) req.destroy();
  });
  req.on('error', () => {});
  req.on('end', () => {
    let msg;
    try { msg = JSON.parse(body); } catch { return res.writeHead(400).end(); }
    const p = players.get(msg?.id);
    if (!p || p.token !== msg.token) return res.writeHead(403).end();
    if (msg.type === 'poll') return p.res ? res.writeHead(409).end() : collect(p, res);
    if (msg.type === 'leave') { if (!p.res) leave(p); return res.writeHead(204).end(); }
    const now = Date.now();
    if (msg.type === 'move') {
      p.x = num(msg.x, -148, 148);
      p.z = num(msg.z, -86, 368);
      p.r = num(msg.r, -10, 10);
    } else if (msg.type === 'chat' && now - p.lastChat > 800) {
      const text = clean(msg.text, 40);
      if (text) { p.lastChat = now; broadcast('chat', { id: p.id, name: p.name, text }); }
    } else if (msg.type === 'emote' && EMOTES.includes(msg.emote) && now - p.lastEmote > 500) {
      p.lastEmote = now;
      broadcast('emote', { id: p.id, emote: msg.emote });
    }
    res.writeHead(204).end();
  });
}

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
  if (req.method === 'GET' && (url.pathname === '/events' || url.pathname === '/join')) return connect(req, res, url);
  if (req.method === 'POST' && url.pathname === '/action') return action(req, res);
  serve(req, res, url.pathname);
}).listen(PORT, () => {
  console.log(`花灯り村サーバー起動: http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list) {
      if (a.family === 'IPv4' && !a.internal) console.log(`同じWi-Fiのスマホ・タブレットから: http://${a.address}:${PORT}`);
    }
  }
});
