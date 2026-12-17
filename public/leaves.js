// 葉の絵: 1本の小枝に葉がついた形を描く(左のはしが枝の付け根)。実物の葉の写真が読み込めたら、写真の葉に替える
import { canvasTexture } from './terrain.js';

const light = matchMedia('(pointer: coarse)').matches;
const SIZE = light ? 512 : 1024;
let seed = 11;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const between = (a, b) => a + rand() * (b - a);

// 小枝の形を決めて、葉を置く場所のリストを返す
function layout(g, s, sides, gap) {
  const places = [];
  const twig = (x, y, a, len, width, step) => {
    const bend = between(-0.25, 0.25), n = Math.max(2, Math.round(len / step));
    g.strokeStyle = '#4e3f29'; g.lineWidth = width; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      x += Math.cos(a + bend * t) * (len / n); y += Math.sin(a + bend * t) * (len / n);
      g.lineTo(x, y);
      places.push([x, y, a + bend * t, i, t]);
    }
    g.stroke();
  };
  twig(s * 0.02, s * 0.5, between(-0.06, 0.06), s * 0.84, s * 0.009, s * gap);
  for (let i = 0; i < sides; i++) {
    const t = (i + 0.6) / sides, e = i % 2 ? 1 : -1, len = s * (0.4 - 0.26 * t) * between(0.8, 1.1);
    twig(s * (0.04 + t * 0.78), s * 0.5, e * between(0.55, 0.95), len, s * 0.005, s * gap);
  }
  return places;
}

const broad = () => canvasTexture(SIZE, (g, s) => {
  seed = 11;
  for (const [x, y, a, i] of layout(g, s, 16, 0.034)) {
    const len = s * between(0.07, 0.1), wide = len * between(0.28, 0.36), hue = 82 + rand() * 30, v = 20 + rand() * 24;
    g.save(); g.translate(x, y); g.rotate(a + (i % 2 ? 1 : -1) * between(0.4, 1));
    g.fillStyle = `hsl(${hue},48%,${v}%)`;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.45, -wide * 1.4, len, 0); g.quadraticCurveTo(len * 0.45, wide * 1.4, 0, 0); g.fill();
    g.restore();
  }
});
// 杉: 細かい針のような葉が、枝をつつむようにつく
const cedar = () => canvasTexture(SIZE, (g, s) => {
  seed = 23;
  g.lineCap = 'round';
  const list = layout(g, s, 26, 0.011);
  for (const pass of [0, 1]) for (const [x, y, a] of list) for (const e of [-1, 1]) {
    const len = s * between(0.02, 0.036);
    g.strokeStyle = `hsl(${84 + rand() * 26},${26 + rand() * 12}%,${(pass ? 20 : 10) + rand() * 17}%)`;
    g.lineWidth = s * 0.0062;
    const t = a + e * between(0.3, 0.85);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t) * len, y + Math.sin(t) * len); g.stroke();
  }
});
// 松: 長い針葉が、1点から放射状に広がる束
const pine = () => canvasTexture(SIZE, (g, s) => {
  seed = 37;
  g.lineCap = 'round';
  for (const [cx, cy, k] of [[0.5, 0.5, 1], [0.34, 0.4, 0.66], [0.66, 0.37, 0.66], [0.4, 0.66, 0.62], [0.64, 0.64, 0.62]]) {
    for (let i = 0; i < 74; i++) {
      const a = (i / 74) * 6.283 + between(-0.03, 0.03), len = s * 0.34 * k * between(0.72, 1);
      g.strokeStyle = `hsl(${88 + rand() * 24},${30 + rand() * 14}%,${13 + (i / 74) * 16 + rand() * 12}%)`;
      g.lineWidth = s * 0.0046;
      g.beginPath(); g.moveTo(s * cx, s * cy); g.lineTo(s * cx + Math.cos(a) * len, s * cy + Math.sin(a) * len); g.stroke();
    }
    g.fillStyle = '#6a4d30'; g.beginPath(); g.arc(s * cx, s * cy, s * 0.012, 0, 7); g.fill();
  }
});

export const leafMaps = { broad: broad(), maple: broad(), cedar: cedar(), pine: pine() };

// 写真の葉を切り抜いて、小枝に並べなおす
function photoLeaves(texture, set, cols, rows, scale) {
  texture.userData.keep = true; // 描き直すので、元の絵を手放さない
  const load = (kind) => new Promise((done, fail) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = fail;
    img.src = `assets/leaf/${set}_${kind}.jpg`;
  });
  return Promise.all([load('Color'), load('Opacity')]).then(([color, opacity]) => {
    const w = color.width / cols, h = color.height / rows, leaves = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const cell = (img) => {
        const c = document.createElement('canvas');
        c.width = 128; c.height = Math.round((128 * h) / w);
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, i * w, j * h, w, h, 0, 0, c.width, c.height);
        return { c, g, data: g.getImageData(0, 0, c.width, c.height) };
      };
      const a = cell(color), mask = cell(opacity);
      for (let k = 0; k < a.data.data.length; k += 4) a.data.data[k + 3] = mask.data.data[k];
      a.g.putImageData(a.data, 0, 0);
      leaves.push(a.c);
    }
    const card = texture.image, g = card.getContext('2d'), s = card.width;
    g.clearRect(0, 0, s, s);
    seed = 11;
    const places = layout(g, s, 13, 0.042);
    for (const pass of [0, 1]) { // 奥の葉は暗く、手前は明るく
      for (const [x, y, a, i] of places) {
        if (!pass && rand() < 0.5) continue;
        const leaf = leaves[Math.floor(rand() * leaves.length)], len = s * scale * between(0.8, 1.15), wide = (len * leaf.width) / leaf.height;
        g.save(); g.translate(x, y); g.rotate(a + ((i + pass) % 2 ? 1 : -1) * between(0.35, 1.1) + Math.PI / 2);
        g.filter = `brightness(${pass ? between(0.95, 1.6) : between(0.6, 0.9)}) saturate(.8)`;
        g.drawImage(leaf, -wide / 2, -len, wide, len);
        g.restore();
      }
    }
    texture.userData.keep = false;
    texture.needsUpdate = true;
  }).catch(() => console.warn(`葉の写真を読み込めません: ${set}`));
}
export const loadLeaves = () => Promise.all([photoLeaves(leafMaps.broad, 'LeafSet004', 3, 2, 0.082), photoLeaves(leafMaps.maple, 'LeafSet010', 2, 2, 0.088)]);
