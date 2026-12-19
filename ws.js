// つなぎっぱなしの通信(WebSocket)。Node.js の標準機能だけで動きます。
const crypto = require('crypto');

const MAX_MESSAGE = 1000; // 受け取る1通の大きさの上限
// sent: 送った中身の量。writes: 送った回数(1回ごとに、暗号化と通信の包みで約90バイト余分にかかる)
const stats = { sent: 0, writes: 0 };
const WRAP = 90;
stats.real = () => stats.sent + stats.writes * WRAP; // 公開先で数えられる量の見積もり

// 送る形に包む。同じ知らせを大勢に送るときは、一度だけ包んで使い回す
function frame(data, code = typeof data === 'string' ? 1 : 2) {
  const body = Buffer.from(data), n = body.length;
  const head = n < 126 ? Buffer.from([0x80 | code, n]) : n < 65536 ? Buffer.from([0x80 | code, 126, n >> 8, n & 255]) : Buffer.alloc(10);
  if (n >= 65536) { head[0] = 0x80 | code; head[1] = 127; head.writeUInt32BE(n, 6); }
  return Buffer.concat([head, body]);
}

function accept(req, socket, head, { message, close }) {
  const key = req.headers['sec-websocket-key'];
  if (!key || req.headers['sec-websocket-version'] !== '13') return socket.destroy();
  // ほかのサイトのページからはつながせない
  const { origin, host } = req.headers;
  try { if (origin && new URL(origin).host !== host) return socket.destroy(); } catch { return socket.destroy(); }
  const proof = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.setNoDelay(true);
  socket.setTimeout(0);
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${proof}\r\n\r\n`);

  let rest = Buffer.alloc(0), open = true;
  const line = {
    seen: Date.now(),
    get backlog() { return socket.writableLength; }, // まだ届いていない量
    write(packet) {
      if (!open) return;
      if (socket.writableLength > 512 * 1024) return line.end(); // 通信が詰まったままの人は切る
      stats.sent += packet.length;
      stats.writes++;
      socket.write(packet);
    },
    end() { if (open) { open = false; socket.destroy(); close(); } },
  };
  function read(chunk) {
    line.seen = Date.now();
    rest = rest.length ? Buffer.concat([rest, chunk]) : chunk;
    while (open && rest.length >= 2) {
      const code = rest[0] & 15;
      let size = rest[1] & 127, at = 2;
      if (size === 126) { if (rest.length < 4) return; size = rest.readUInt16BE(2); at = 4; }
      // 大きすぎる物、分けて送られた物、決まりに合わない物は受け取らない
      if (size > MAX_MESSAGE || !(rest[0] & 128) || !(rest[1] & 128)) return line.end();
      if (rest.length < at + 4 + size) return;
      const mask = rest.subarray(at, at + 4), body = Buffer.from(rest.subarray(at + 4, at + 4 + size));
      for (let i = 0; i < size; i++) body[i] ^= mask[i & 3];
      rest = rest.subarray(at + 4 + size);
      if (code === 8) return line.end();
      if (code === 9) line.write(frame(body, 10));
      else if (code === 1 || code === 2) message(code === 1 ? body.toString() : body);
    }
  }
  socket.on('data', read);
  socket.on('error', line.end);
  socket.on('end', line.end);
  socket.on('close', line.end);
  if (head.length) setImmediate(read, head);
  return line;
}

module.exports = { accept, frame, stats, PING: frame('', 9) };
