// サーバーとの通信。位置は1人5バイトに詰めて送り合う
const TURN = Math.PI * 2;

export function createNet(hear) {
  let socket = null, tries = 0, address = '';
  const say = (type, value) => { if (socket?.readyState === 1) socket.send(JSON.stringify([type, value])); };

  function open() {
    let full = false;
    socket = new WebSocket(address);
    socket.binaryType = 'arraybuffer';
    socket.onmessage = ({ data }) => {
      if (typeof data !== 'string') return places(new DataView(data));
      const [type, value] = JSON.parse(data);
      if (type === 'welcome') { tries = 0; if (document.hidden) say('hidden', true); }
      if (type === 'full') full = true;
      hear[type]?.(value);
    };
    socket.onclose = () => {
      if (!full) hear.lost();
      // 大勢が同時につなぎ直して混まないよう、待つ時間をばらけさせる
      setTimeout(open, (full ? 8000 : Math.min(15000, 1000 * 2 ** tries++)) * (0.6 + Math.random() * 0.8));
    };
  }
  function places(view) {
    const far = view.getUint8(0) === 2;
    for (let i = 1; i < view.byteLength; i += 5) {
      const v = view.getUint8(i) * 4294967296 + view.getUint32(i + 1);
      hear.place(Math.floor(v / 2147483648), (Math.floor(v / 524288) % 4096) / 10 - 150, (Math.floor(v / 64) % 8192) / 10 - 90, ((v % 64) / 64) * TURN, far);
    }
  }
  // 画面を見ていない間は、動きを送ってもらわない(通信の節約)
  document.addEventListener('visibilitychange', () => say('hidden', document.hidden));

  let before = -1;
  return {
    join(name, color) {
      address = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?name=${encodeURIComponent(name)}&color=${color}`;
      open();
    },
    say,
    fresh() { before = -1; }, // つなぎ直したら、位置をもう一度知らせる
    move(x, z, r) {
      if (socket?.readyState !== 1) return;
      const v = (Math.round((x + 150) * 10) * 8192 + Math.round((z + 90) * 10)) * 64 + (Math.round(((((r % TURN) + TURN) % TURN) / TURN) * 64) % 64);
      if (v === before) return; // 動いたときだけ送る
      before = v;
      const view = new DataView(new ArrayBuffer(5));
      view.setUint8(0, Math.floor(v / 4294967296));
      view.setUint32(1, v % 4294967296);
      socket.send(view.buffer);
    },
  };
}
