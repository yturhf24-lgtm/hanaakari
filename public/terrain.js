// 地形: 里山の村、坂のある町、川、棚田、まわりの山、道路
import * as THREE from 'three';
// 地面の網目(80m の区画を SEG 個に割る)
const GRID = { CHUNK: 80, SEG: matchMedia('(pointer: coarse)').matches ? 40 : 50, x0: -320, z0: -240 };
GRID.step = GRID.CHUNK / GRID.SEG;
GRID.nx = GRID.SEG * 8 + 1;
GRID.nz = GRID.SEG * 9 + 1;
GRID.y = new Float64Array(GRID.nx * GRID.nz).fill(NaN);
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15;
const smooth = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;

export const BOUNDS = { minX: -148, maxX: 148, minZ: -86, maxZ: 368 };
const bend = (x) => Math.max(0, Math.abs(x) - 70);
export const riverZ = (x) => -40 + Math.sin(x / 37) * 6 - bend(x) ** 2 / 90; // 両端は山の谷へ曲がっていく
export const WATER_Y = -0.75;
export const RAIL_Z = 230;
export const HILL = { x: 86, z: 166, h: 19 };

// 道路 type: 'main' 2車線 / 'street' 住宅の道 / 'dirt' 土の道
export const ROADS = [
  { type: 'dirt', pts: [[0, 72], [1, 45], [0, 12], [-1, -10], [0, -34], [0, -48], [0, -64]] },
  { type: 'dirt', pts: [[-27, 14], [-12, 11], [0, 12], [14, 13], [40, 12], [74, 16]] },
  { type: 'dirt', pts: [[1, 45], [-20, 48], [-46, 52]] },
  { type: 'street', pts: [[0, 72], [1, 92], [0, 112]] },
  // 谷を通りぬける県道。両はしは山のトンネルへ入る
  { type: 'main', pts: [[-155, 119.8], [-146, 118], [-104, 110], [-60, 114], [0, 112], [30, 112], [70, 114], [146, 122], [155, 123]] },
  { type: 'street', pts: [[0, 112], [-3, 140], [2, 170], [0, 196], [0, 209]] },
  { type: 'street', pts: [[-3, 140], [-30, 146], [-52, 138], [-84, 150], [-118, 146], [-134, 136], [-140, 117.2]] }, // 西のはしで県道に出る
  { type: 'dirt', pts: [[-52, 138], [-50, 178], [-68, 204], [-93, 206], [-118, 212]] },
  { type: 'dirt', pts: [[2, 170], [-24, 182], [-50, 178]] },
  { type: 'dirt', pts: [[-84, 150], [-92, 118], [-90, 112]] },  // 踏切を渡って学校へ
  { type: 'street', pts: [[30, 112], [33, 150], [36, 195], [36, 232], [36, 270]] },
  { type: 'street', pts: [[-116, 270], [-60, 269], [0, 270], [36, 270], [90, 269], [128, 270]] },
  // 線路の南と町の西の住宅地
  { type: 'street', pts: [[88, 270], [88, 304], [86, 344]] },
  { type: 'street', pts: [[52, 306], [88, 304], [128, 307]] },
  { type: 'street', pts: [[54, 343], [86, 344], [127.5, 342]] },
  // 住宅地をかこむ道。南は山の林道へ続く
  { type: 'street', pts: [[52, 270], [52, 306], [54, 343], [55, 356]] },
  { type: 'street', pts: [[128, 270], [128, 307], [127.5, 342], [129, 356]] },
  { type: 'dirt', pts: [[55, 356], [58, 368], [52, 384], [46, 400]] },
  { type: 'dirt', pts: [[129, 356], [138, 366], [150, 376], [166, 384]] },
  { type: 'dirt', pts: [[-116, 270], [-132, 276], [-146, 290], [-164, 296]] }, // 学校の西から山へ
  { type: 'street', pts: [[-118, 146], [-120, 180], [-118, 212]] },
  // 丘をのぼる坂道
  { type: 'street', pts: [[24, 113], [34, 128], [52, 136], [88, 134], [118, 140], [126, 156], [112, 166], [90, 152], [68, 150], [52, 164], [56, 186], [74, 194], [96, 186], [98, 172], [88, 166]] },
];
export const ROAD_WIDTH = { main: 6.4, street: 3.8, dirt: 3 };

function segment(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return { d: Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), x: a[0] + dx * t, z: a[1] + dz * t };
}
// 一番近い道路
export function nearestRoad(x, z) {
  let best = { d: 1e9, edge: 1e9, type: 'dirt', x, z };
  for (const road of ROADS) {
    for (let i = 1; i < road.pts.length; i++) {
      const s = segment(x, z, road.pts[i - 1], road.pts[i]);
      const edge = s.d - ROAD_WIDTH[road.type] / 2;
      if (edge < best.edge) best = { d: s.d, edge, type: road.type, x: s.x, z: s.z };
    }
  }
  return best;
}
export const roadDistance = (x, z) => (onCorner(x, z, 0.2) ? 1.2 : nearestRoad(x, z).edge + 1.6);

// 道の入り口(わき道が別の道に出る所)。角を丸く広げ、白線を切り、止まれの標識を立てるのに使う
export const THROATS = [];
for (const road of ROADS) {
  if (road.type === 'dirt') continue;
  for (const end of [0, 1]) {
    const P = end ? road.pts.at(-1) : road.pts[0], Q = end ? road.pts.at(-2) : road.pts[1];
    for (const other of ROADS) {
      if (other === road || other.type === 'dirt') continue;
      const near = (q) => Math.hypot(P[0] - q[0], P[1] - q[1]) < 1.5;
      if (near(other.pts[0]) || near(other.pts.at(-1))) continue;
      for (let i = 1; i < other.pts.length; i++) {
        const a = other.pts[i - 1], b = other.pts[i], s = segment(P[0], P[1], a, b);
        if (s.d > 1.5) continue;
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ds = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
        const l = Math.hypot(Q[0] - P[0], Q[1] - P[1]), dr = [(Q[0] - P[0]) / l, (Q[1] - P[1]) / l];
        let ns = [-ds[1], ds[0]];
        if (ns[0] * dr[0] + ns[1] * dr[1] < 0) ns = [-ns[0], -ns[1]];
        const wS = ROAD_WIDTH[other.type] / 2, wR = ROAD_WIDTH[road.type] / 2, r = 2.6;
        const K = [-1, 1].map((e) => {
          const d = [ds[0] * e, ds[1] * e], k = d[0] * dr[0] + d[1] * dr[1];
          let nr = [d[0] - dr[0] * k, d[1] - dr[1] * k];
          const n = Math.hypot(...nr);
          nr = [nr[0] / n, nr[1] / n];
          const t = (wR - wS * (ns[0] * nr[0] + ns[1] * nr[1])) / (d[0] * nr[0] + d[1] * nr[1]);
          return { x: s.x + ns[0] * wS + d[0] * t, z: s.z + ns[1] * wS + d[1] * t, d };
        });
        THROATS.push({ road, other, x: s.x, z: s.z, ds, dr, ns, wS, wR, r, K, mx: s.x + ns[0] * wS, mz: s.z + ns[1] * wS });
        break;
      }
    }
  }
}
export const onCorner = (x, z, margin = 0) => THROATS.some((t) => t.K.some((k) => Math.hypot(x - k.x - (k.d[0] + t.dr[0]) * 0.6, z - k.z - (k.d[1] + t.dr[1]) * 0.6) < 1.1 + margin));

export const PADDIES = [];
for (let i = 0; i < 4; i++) {
  const x = 13 + i * 14, near = Math.max(-28, Math.max(riverZ(x - 6), riverZ(x), riverZ(x + 6)) + 11); // 川岸の土手を残す
  PADDIES.push({ x, z: (near - 12) / 2, w: 11.6, d: -12 - near, h: 0 }, { x, z: -1, w: 11.6, d: 16, h: 0 });
}
const TERRACE_STEP = 1.3;
for (let s = 0; s < 4; s++) {
  for (let j = 0; j < 4; j++) PADDIES.push({ x: -34 - s * 11, z: -16 + j * 12.5, w: 7.6, d: 10.4, h: (s + 1) * TERRACE_STEP });
}
export const paddyAt = (x, z, margin = 0) =>
  PADDIES.find((p) => Math.abs(x - p.x) < p.w / 2 + margin && Math.abs(z - p.z) < p.d / 2 + margin);

// 学校。z0 は校門のある側、d は奥行き
export const SCHOOL_AREAS = [
  { name: '花灯り小学校', label: '小学校', x: -92, z0: 279, w: 54, d: 68, kind: 'elementary' },
];
const schoolDistance = (x, z) => Math.min(...SCHOOL_AREAS.map((s) => Math.hypot(Math.max(0, Math.abs(x - s.x) - s.w / 2), Math.max(0, s.z0 - z, z - s.z0 - s.d))));

// 庭先や石垣が車道に出ないように、道から下げる
function setBack(x, z, gap = 6.5) {
  for (let i = 0; i < 4; i++) {
    const r = nearestRoad(x, z);
    if (r.edge >= gap || r.d < 0.1) break;
    x += ((x - r.x) / r.d) * (gap - r.edge);
    z += ((z - r.z) / r.d) * (gap - r.edge);
  }
  return [x, z];
}
// 家の敷地 [x, z, 種類]。道に近すぎる所や、となりと重なる所は使わない
export const LOTS = [];
for (const [x, z, kind] of [
  [-10, 150, 'shop'], [-10.5, 161, 'shop'], [-11, 190, 'shop'], [9.5, 147, 'shop'], [10, 158, 'shop'], [10, 184, 'shop'], [9, 195, 'shop'],
  [18, 124], [15, 137], [17, 167], [20, 205], [48, 103], [61, 99], [76, 103], [94, 103], [109, 107], [127, 109], [141, 112],
  [58, 123], [73, 124], [101, 125], [133, 130], [46, 189], [50, 207], [64, 214], [22, 216], [52, 224],
  [-49, 102], [-63, 99], [-77, 101], [-103, 100], [-118, 104], [-136, 103], [-19, 126], [-41, 127], [-69, 126], [-77, 135],
  [-107, 130], [-131, 132], [-66, 161], [-100, 163], [-116, 159], [-137, 173], [-36, 190], [-57, 193], [-84, 193], [-97, 213],
  [-60, 214], [-21, 210], [-126, 196], [-74, 163],
]) {
  const [px, pz] = setBack(x, z);
  if (pz > 219 || schoolDistance(px, pz) < 8 || nearestRoad(px, pz).edge < 5.7 || LOTS.some((l) => Math.hypot(l.x - px, l.z - pz) < 10.4)) continue;
  LOTS.push({ x: px, z: pz, kind: kind || 'house' });
}

// 道ぞいと奥の空き地にも家を足す
{
  let added = 0, n = 0;
  const free = (x, z) => x > -143 && x < 143 && ((z > 92 && z < 219) || (z > 276 && z < 358)) && !(Math.abs(x - 4) < 20 && z > 270 && z < 314) &&
    !(x > -40 && x < -6 && z < 114) && !(Math.abs(x) < 22 && z > 196) && !(x > -50 && x < -22 && z > 142 && z < 176) &&
    Math.hypot(x - HILL.x, z - HILL.z) > 33 && !(Math.abs(x - 26) < 6 && Math.abs(z - 118) < 6) &&
    schoolDistance(x, z) >= 8 && nearestRoad(x, z).edge >= 6.2 && !LOTS.some((l) => Math.hypot(l.x - x, l.z - z) < 11.4);
  for (const offset of [9.8, 21]) {
    for (const road of ROADS.slice(0, -1)) {
      for (let i = 1; i < road.pts.length; i++) {
        const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i];
        const len = Math.hypot(bx - ax, bz - az);
        for (let t = 5; t < len; t += 6) {
          for (const side of [-1, 1]) {
            const jitter = ((n++ * 37) % 11) / 5 - 1;
            const x = ax + ((bx - ax) * t - (bz - az) * side * (offset + jitter)) / len;
            const z = az + ((bz - az) * t + (bx - ax) * side * (offset + jitter)) / len;
            if (added < 64 && free(x, z)) { LOTS.push({ x, z, kind: 'house' }); added++; }
          }
        }
      }
    }
  }
}

// 畑、ビニールハウス、はざかけ、農小屋
export const FARMS = [];
{
  const kinds = ['house', 'field', 'rack', 'field', 'house', 'hut'];
  for (let j = 0; j < 9; j++) {
    for (let i = 0; i < 24; i++) {
      const x = -138 + i * 12 + (hash(i, j + 40) - 0.5) * 4, z = 94 + j * 14 + (hash(j, i + 90) - 0.5) * 4;
      if (FARMS.length >= 30 || hash(i * 5.3, j * 2.9) < 0.15 || z > 212) continue;
      if ((x > -46 && x < -4 && z < 114) || (Math.abs(x) < 24 && z > 190) || (x > -52 && x < -20 && z > 138 && z < 180)) continue;
      if (Math.hypot(x - HILL.x, z - HILL.z) < 52 || schoolDistance(x, z) < 8) continue;
      const clear = [-4.5, 0, 4.5].every((dx) => [-4.5, 0, 4.5].every((dz) => nearestRoad(x + dx, z + dz).edge > 1.5));
      if (!clear || LOTS.some((l) => Math.hypot(l.x - x, l.z - z) < 8.6) || FARMS.some((f) => Math.hypot(f.x - x, f.z - z) < 11)) continue;
      FARMS.push({ x, z, type: kinds[FARMS.length % kinds.length], turn: hash(i, j) < 0.5 ? 0 : Math.PI / 2 });
    }
  }
}

// 線路の南の畑
for (let j = 0; j < 5; j++) {
  for (let i = 0; i < 9; i++) {
    const x = -56 + i * 12, z = 286 + j * 15;
    if ((Math.abs(x - 4) < 17 && z < 310) || hash(i + 17, j + 5) < 0.3 || schoolDistance(x, z) < 8 || nearestRoad(x, z).edge < 6 || LOTS.some((l) => Math.hypot(l.x - x, l.z - z) < 11)) continue;
    FARMS.push({ x, z, type: ['field', 'house', 'field', 'rack', 'field', 'hut'][(i + j * 2) % 6], turn: j % 2 ? 0 : Math.PI / 2 });
  }
}
// 町の田んぼ: 道や建物を避けて並べる。坂の上では段々になる
for (let i = 0; i < 19; i++) {
  for (let j = 0; j < 7; j++) {
    const x = -134 + i * 14.4, z = 124 + j * 14.6;
    if (hash(i * 3.1, j * 7.7) < 0.24) continue; // 空き地は家や畑に
    if (Math.hypot(x - HILL.x, z - HILL.z) < 56 || z > 214) continue;
    if (x > -46 && x < -24 && z > 140 && z < 178) continue; // 公園
    const clear = [-6, 0, 6].every((dx) => [-6.3, 0, 6.3].every((dz) => nearestRoad(x + dx, z + dz).edge > 1.2));
    if (clear && !FARMS.some((f) => Math.abs(f.x - x) < 11 && Math.abs(f.z - z) < 11) && schoolDistance(x, z) > 9 && !LOTS.some((l) => Math.abs(l.x - x) < 12.5 && Math.abs(l.z - z) < 12.5)) PADDIES.push({ x, z, w: 12, d: 12.6, h: Math.round(base(x, z) * 4) / 4, town: true });
  }
}
// 線路の南の田んぼ
for (let i = 0; i < 19; i++) {
  const x = -134 + i * 14.4;
  if (Math.abs(x - 36) > 9) PADDIES.push({ x, z: 252, w: 12.4, d: 20, h: 0, town: true });
}

// 田んぼの様子: 青い稲、穂が出はじめた稲、色づいた稲、休耕田
for (const p of PADDIES) {
  const k = hash(p.x * 1.31 + 7, p.z * 0.73);
  p.kind = k < 0.56 ? 'green' : k < 0.8 ? 'heading' : k < 0.9 || !p.town ? 'gold' : 'fallow';
}

// 道をならす前の地面
function base(x, z) {
  const step = x < -28.5 ? Math.min(4, Math.floor((-28.5 - x) / 11) + 1) : 0;
  let h = step * TERRACE_STEP * smooth(z, -30, -23) * (1 - smooth(z, 28, 35));
  // 町の西側のゆるい坂、東の丘
  h += smooth(-x, 30, 135) * smooth(z, 92, 128) * (1 - smooth(z, 208, 222)) * 9;
  h += (1 - smooth(Math.hypot(x - HILL.x, z - HILL.z), 14, 66)) * HILL.h;
  // 神社の高台
  h += smooth(-z, 56, 66) * (1 - smooth(Math.abs(x), 13, 24)) * 3.2;
  // 線路は平らに
  h *= Math.max(smooth(Math.abs(z - RAIL_Z), 9, 20), smooth(Math.abs(x), 150, 164));
  // まわりの山(村は狭い谷、町は広い)
  const width = lerp(84, 152, smooth(z, 64, 100));
  const out = Math.hypot(Math.max(0, Math.abs(x) - width), Math.max(0, -84 - z), Math.max(0, z - 370));
  h += smooth(out, 0, 85) * (26 + fbm(x / 45, z / 45) * 50) + smooth(out, 0, 14) * fbm(x / 9, z / 9) * 3;
  h += smooth(Math.abs(x), 156.5, 163) * (1 - smooth(Math.abs(z - RAIL_Z), 12, 34)) * 14; // トンネルの上の山
  // 川のまわりは切り立たせず、なだらかな谷にする
  const away = Math.abs(z - riverZ(x)) / Math.hypot(1, bend(x) / 45);
  h *= lerp(1, smooth(away, 5, 52), smooth(Math.abs(x), 66, 92));
  const dr = Math.abs(z - riverZ(x)) + (fbm(x / 6, z / 6) - 0.5) * 1.6;
  if (dr < 8) h = lerp(-1.9, h, smooth(dr, 3.6, 8));
  return h;
}

// 地面の高さ。見えている地面は網目(三角形)なので、物を置く高さも同じ三角形の上で求める。
// なめらかな式のままだと、坂や段差で物が浮いたり埋まったりする
export function height(x, z) {
  const gx = (x - GRID.x0) / GRID.step, gz = (z - GRID.z0) / GRID.step;
  const ix = Math.floor(gx), iz = Math.floor(gz);
  if (ix < 0 || iz < 0 || ix >= GRID.nx - 1 || iz >= GRID.nz - 1) return surface(x, z);
  const fx = gx - ix, fz = gz - iz, b = node(ix, iz + 1), d = node(ix + 1, iz);
  if (fx + fz < 1) { const a = node(ix, iz); return a + fx * (d - a) + fz * (b - a); }
  const c = node(ix + 1, iz + 1);
  return c + (1 - fx) * (b - c) + (1 - fz) * (d - c);
}
function node(ix, iz) {
  const k = iz * GRID.nx + ix;
  if (GRID.y[k] !== GRID.y[k]) GRID.y[k] = surface(GRID.x0 + ix * GRID.step, GRID.z0 + iz * GRID.step);
  return GRID.y[k];
}
// 県道のトンネルの入り口。x は入り口の面、s は山のある側
export const ROAD_TUNNELS = [{ x: -154.5, z: 119.7, s: -1 }, { x: 154.5, z: 123, s: 1 }];
const tunnelHill = (x, z) => {
  let h = 0;
  for (const t of ROAD_TUNNELS) {
    const depth = t.s * (x - t.x), side = Math.abs(z - t.z);
    const hole = (1 - smooth(side, 5.4, 7.4)) * (1 - smooth(depth, 10, 12)); // トンネルの中は土を入れない(天井でふさぐ)
    // 手前は、ななめの袖の壁の外がわだけ山にする
    const e = depth >= 0 ? depth : Math.min(side - 9.8 + 0.46 * depth, 9 + depth * 1.2);
    h += smooth(e, -0.3, 5) * (1 - smooth(side, 9, 34)) * (11 + smooth(depth, 5, 30) * 14) * (1 - hole);
  }
  return h;
};
function surface(x, z) {
  const rail = Math.abs(z - RAIL_Z), tunnel = smooth(Math.abs(x), 156.5, 160);
  const hill = Math.abs(x) > 145 ? tunnelHill(x, z) : 0;
  if (rail >= 9 || tunnel >= 1) return ground(x, z) + hill;
  return ground(x, z) * lerp(smooth(rail, 4, 9), 1, tunnel) + hill; // 線路の所は平ら。トンネルから先は山
}
// 敷地の高さ: 前の道より大きく沈んだり、見上げるほど高くなったりしないようにする
function level(l) {
  if (l.level !== undefined) return l.level;
  const road = nearestRoad(l.x, l.z), way = base(road.x, road.z), give = Math.max(0, road.edge - 6.5) * 0.18;
  return (l.level = Math.min(way + 0.9 + give, Math.max(way - 0.3 - give, base(l.x, l.z))));
}
function ground(x, z) {
  const p = paddyAt(x, z, 1.2);
  if (p) {
    const inside = Math.abs(x - p.x) < p.w / 2 && Math.abs(z - p.z) < p.d / 2;
    if (inside) return p.h - 0.28;
    if (p.town) return p.h + 0.02; // 畦
  }
  let h = base(x, z);
  // 家の敷地は平らにならす
  for (const l of LOTS) {
    const dx = x - l.x, dz = z - l.z;
    if (Math.abs(dx) < 11 && Math.abs(dz) < 11) h = lerp(level(l), h, smooth(Math.hypot(dx, dz), 6, 11));
  }
  for (const f of FARMS) {
    const dx = x - f.x, dz = z - f.z;
    if (Math.abs(dx) < 9 && Math.abs(dz) < 9) h = lerp(base(f.x, f.z), h, smooth(Math.hypot(dx, dz), 4.8, 8.5));
  }
  // 校庭は平らに
  for (const s of SCHOOL_AREAS) {
    const d = Math.hypot(Math.max(0, Math.abs(x - s.x) - s.w / 2), Math.max(0, s.z0 - z, z - s.z0 - s.d));
    if (d < 9) h = lerp(base(s.x, s.z0 + 4), h, smooth(d, 0.5, 9)); // 校門の道の高さにそろえる
  }
  const road = nearestRoad(x, z);
  if (road.edge < 8 && road.type !== 'dirt' && !(Math.abs(z - riverZ(x)) < 8)) {
    h = lerp(base(road.x, road.z), h, smooth(road.edge, 1.4, 8));
  }
  for (const l of LOTS) {
    const dx = x - l.x, dz = z - l.z;
    if (Math.abs(dx) < 8.5 && Math.abs(dz) < 8.5) h = lerp(h, level(l), (1 - smooth(Math.hypot(dx, dz), 5.8, 8.5)) * smooth(road.edge, 0.3, 2));
  }
  return h;
}
// 村の農家の前の、土の庭 [x, z]
export const YARDS = [[-17, 29, 1.35], [-15, -12, 1.35], [-44, 42, 0.5], [19, 33, -0.25], [40, 34, -0.1], [-16, 62, 2.9]].map(([x, z, turn]) => [x + Math.sin(turn) * 3.2, z + Math.cos(turn) * 3.2]);

// ---- 見た目 ----
export function canvasTexture(size, draw, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function groundTexture() {
  return canvasTexture(512, (g, s) => {
    g.fillStyle = '#c9c9c9';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 14000; i++) {
      const v = 135 + Math.random() * 120;
      g.strokeStyle = `rgb(${v},${v},${v})`;
      g.lineWidth = 1 + Math.random() * 1.5;
      const x = Math.random() * s, y = Math.random() * s;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.random() * 8 - 4, y - 3 - Math.random() * 9);
      g.stroke();
    }
    for (let i = 0; i < 500; i++) {
      g.fillStyle = i % 2 ? '#8e8e8e' : '#eee';
      g.beginPath();
      g.arc(Math.random() * s, Math.random() * s, 1 + Math.random() * 2.5, 0, 7);
      g.fill();
    }
  });
}

// 草地の色。地面と草の葉で同じ色を使い、なじませる
// 夏の草地: くすんだ緑に、黄ばんだ所・濃い所・枯れ草のまじる所がむらになる(写真の草地は一色ではない)
const TONES = [0x4c7234, 0x76893f, 0x365a28, 0x9a8f5e].map((c) => new THREE.Color(c));
export function groundTint(x, z, c) {
  c.copy(TONES[0]).lerp(TONES[1], smooth(fbm(x / 7, z / 7), 0.35, 0.75));
  c.lerp(TONES[3], smooth(fbm(x / 23 + 7, z / 23), 0.62, 0.88) * 0.2); // 夏は枯れ草が少ない
  return c.lerp(TONES[2], smooth(noise(x / 2.3, z / 2.3), 0.55, 0.9) * 0.6);
}

export function createTerrain(light) {
  const group = new THREE.Group();
  const texture = groundTexture();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, map: texture });
  const { CHUNK, SEG } = GRID;
  const c = new THREE.Color(), other = new THREE.Color();
  // 家のまわりの、草のまばらな土の庭
  const yardAt = (x, z) => {
    let near = 99;
    for (const l of LOTS) if (Math.abs(l.x - x) < 9 && Math.abs(l.z - z) < 9) near = Math.min(near, Math.hypot(l.x - x, l.z - z));
    for (const [a, b] of YARDS) if (Math.abs(a - x) < 11 && Math.abs(b - z) < 11) near = Math.min(near, Math.hypot(a - x, b - z) - 1.6);
    return near > 9 ? 0 : (1 - smooth(near + (fbm(x / 2.2, z / 2.2) - 0.5) * 4, 5, 7.6));
  };
  const colorAt = (x, z, y, slopeY) => {
    groundTint(x, z, c);
    const width = lerp(84, 152, smooth(z, 64, 100));
    const out = Math.max(Math.abs(x) - width, -84 - z, z - 370);
    { const hd = Math.hypot(x - HILL.x, z - HILL.z); if (hd > 14 && hd < 56) c.lerp(other.set(0x3a4724), (smooth(hd, 14, 20) - smooth(hd, 50, 56)) * 0.7); } // 丘の林の下
    if (out > -8) c.lerp(other.set(0x26331a).lerp(new THREE.Color(0x3a4522), fbm(x / 18, z / 18)), smooth(out, -8, 6)); // 林の下は暗い
    if (slopeY < 0.82) c.lerp(other.set(out > 8 ? 0x3b4a32 : x < -27 && z < 36 ? 0x8a8578 : 0x55702f), smooth(0.82 - slopeY, 0, 0.25)); // 石垣は棚田だけ
  const road = nearestRoad(x, z);
    if (road.type === 'dirt' && road.edge < 0.8 && y > -0.3) {
      c.lerp(other.set(0x7c7a4e), (1 - smooth(road.d, 1.2, 2.4)) * 0.45); // 土のわだちは、上に重ねる帯で描く
    } else if (road.type !== 'dirt' && road.edge < 2) c.lerp(other.set(0x8f8b82), 1 - smooth(road.edge, 1, 2));
    const yard = yardAt(x, z);
    if (yard > 0) c.lerp(other.set(0x8d7f66), yard * 0.85);
    if (paddyAt(x, z)) c.set(0x55492f);
    else if (paddyAt(x, z, 1.2)) c.lerp(other.set(0x7d6c45), 0.45);
    if (y < -0.3 && Math.abs(z - riverZ(x)) < 9) c.set(0x8d8672).lerp(other.set(0x58564a), noise(x * 2, z * 2));
    return c;
  };

  group.userData.material = material;
  // 土がむき出しの所(写真の色を使う)
  const soilAt = (x, z, y) => {
  const road = nearestRoad(x, z);
    if (paddyAt(x, z) || (y < -0.3 && Math.abs(z - riverZ(x)) < 9)) return 0.8;
    if (road.type === 'dirt' && road.edge < 0.8) return 0;
    return road.type !== 'dirt' && road.edge < 0.3 ? 0 : yardAt(x, z) * 0.8;
  };

  for (let cx = -4; cx < 4; cx++) {
    for (let cz = -3; cz < 6; cz++) {
      const geo = new THREE.PlaneGeometry(CHUNK, CHUNK, SEG, SEG);
      geo.rotateX(-Math.PI / 2);
      geo.translate(cx * CHUNK + CHUNK / 2, 0, cz * CHUNK + CHUNK / 2);
      const pos = geo.attributes.position, uv = geo.attributes.uv, normal = geo.attributes.normal;
      const colors = new Float32Array(pos.count * 3);
      const soil = new Float32Array(pos.count);
      const e = 0.7;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i), y = height(x, z);
        pos.setY(i, y);
        uv.setXY(i, x / 5, z / 5);
        const n = new THREE.Vector3(surface(x - e, z) - surface(x + e, z), e * 2, surface(x, z - e) - surface(x, z + e)).normalize();
        normal.setXYZ(i, n.x, n.y, n.z);
        colorAt(x, z, y, n.y).toArray(colors, i * 3);
        soil[i] = soilAt(x, z, y);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.setAttribute('soil', new THREE.BufferAttribute(soil, 1));
      const mesh = new THREE.Mesh(geo, material);
      mesh.receiveShadow = true;
      mesh.renderOrder = 1; // 建物に隠れる所を描かずにすむ
      group.add(mesh);
    }
  }
  return group;
}

// 角を丸めた道の中心線。曲がり角が折れ目にならないようにする
export function smoothLine(pts, step = 1.2, extend = 0) {
  const dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]; };
  const line = [], n = pts.length, first = dir(pts[0], pts[1]), last = dir(pts[n - 2], pts[n - 1]);
  let from = [pts[0][0] - first[0] * extend, pts[0][1] - first[1] * extend];
  const straight = (to) => {
    const [dx, dz, l] = dir(from, to), k = Math.max(1, Math.ceil(l / step));
    for (let i = 0; i < k; i++) line.push([from[0] + (dx * l * i) / k, from[1] + (dz * l * i) / k]);
    from = to;
  };
  for (let i = 1; i < n - 1; i++) {
    const a = dir(pts[i - 1], pts[i]), b = dir(pts[i], pts[i + 1]), half = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1]))) / 2;
    if (half < 0.01) continue;
    const c = Math.min(0.7 / Math.sin(half), 7, a[2] * 0.42, b[2] * 0.42), p = pts[i];
    const A = [p[0] - a[0] * c, p[1] - a[1] * c], B = [p[0] + b[0] * c, p[1] + b[1] * c], k = Math.max(3, Math.ceil((c * 2) / 0.8));
    straight(A);
    for (let j = 0; j < k; j++) { const t = j / k, u = 1 - t; line.push([A[0] * u * u + p[0] * 2 * u * t + B[0] * t * t, A[1] * u * u + p[1] * 2 * u * t + B[1] * t * t]); }
    from = B;
  }
  const end = [pts[n - 1][0] + last[0] * extend, pts[n - 1][1] + last[1] * extend];
  straight(end);
  line.push(end);
  return line;
}
// 道路の帯。なめらかな中心線にそって、とぎれのない1枚で作る
function ribbon(pts, offset, width, lift, material, vScale, extend = 0) {
  const positions = [], uvs = [], index = [], line = smoothLine(pts, 1.2, extend);
  let dist = 0;
  line.forEach(([x, z], i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    if (i) dist += Math.hypot(x - a[0], z - a[1]);
    for (let j = 0; j <= 4; j++) {
      const side = offset + (j / 4 - 0.5) * width, px = x - dz * side, pz = z + dx * side;
      positions.push(px, height(px, pz) + lift, pz);
      uvs.push(j / 4, dist / vScale);
    }
    if (i) for (let j = 0; j < 4; j++) { const q = i * 5 - 5 + j, w = i * 5 + j; index.push(q, q + 1, w, q + 1, w + 1, w); }
  });
  return surfaceMesh(positions, uvs, index, material);
}
function surfaceMesh(positions, uvs, index, material) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}
// わき道の入り口。角を丸く広げて、2本の道をなじませる
function throat(t, material) {
  const positions = [], uvs = [], index = [], rows = [];
  const inner = t.K.map((k) => [k.x + k.d[0] * t.r - t.ns[0] * 0.9, k.z + k.d[1] * t.r - t.ns[1] * 0.9]);
  rows.push(inner);
  for (let i = 0; i <= 9; i++) { const s = i / 9; rows.push(t.K.map((k) => [k.x + k.d[0] * t.r * (1 - s) ** 2 + t.dr[0] * t.r * s * s, k.z + k.d[1] * t.r * (1 - s) ** 2 + t.dr[1] * t.r * s * s])); }
  rows.forEach(([a, b], i) => {
    for (let j = 0; j <= 6; j++) {
      const x = a[0] + ((b[0] - a[0]) * j) / 6, z = a[1] + ((b[1] - a[1]) * j) / 6;
      positions.push(x, height(x, z) + 0.1, z);
      uvs.push(0.44 + j * 0.02, (x * t.dr[0] + z * t.dr[1]) / 3.8);
    }
    if (i) for (let j = 0; j < 6; j++) { const q = i * 7 - 7 + j, w = i * 7 + j; index.push(q, w, q + 1, q + 1, w, w + 1); }
  });
  return surfaceMesh(positions, uvs, index, material);
}

function asphalt(lines) {
  return canvasTexture(512, (g, s) => {
    g.fillStyle = '#6a6b69';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 22000; i++) {
      const v = 70 + Math.random() * 80;
      g.fillStyle = `rgb(${v},${v},${v - 3})`;
      g.fillRect(Math.random() * s, Math.random() * s, 2, 2);
    }
    for (let i = 0; i < 5; i++) { // 補修あと
      g.fillStyle = 'rgba(40,42,44,.09)';
      g.fillRect(Math.random() * s, Math.random() * s, 40 + Math.random() * 130, 20 + Math.random() * 70);
    }
    g.strokeStyle = 'rgba(30,30,30,.3)';
    g.lineWidth = 1;
    for (let i = 0; i < 7; i++) { // ひび
      let x = Math.random() * s, y = Math.random() * s;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 7; k++) { x += Math.random() * 26 - 13; y += Math.random() * 30; g.lineTo(x, y); }
      g.stroke();
    }
    if (lines) { // かすれた白線
      g.fillStyle = 'rgba(232,232,222,.8)';
      g.fillRect(22, 0, 5, s);
      g.fillRect(s - 27, 0, 5, s);
      for (let i = 0; i < 700; i++) {
        g.fillStyle = '#6a6b69';
        g.fillRect(Math.random() < 0.5 ? 22 + Math.random() * 5 : s - 27 + Math.random() * 5, Math.random() * s, 3, 3);
      }
    }
  });
}

export const paving = {}; // 舗装の素材(踏切の坂でも使う)
export function createRoads() {
  const group = new THREE.Group();
  const make = (map) => new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide });
  const main = make(asphalt(false)), street = make(asphalt(false)), mouth = make(main.map);
  paving.street = street;
  group.userData.materials = [{ material: main, lines: true }, { material: street, lines: false }, { material: mouth, lines: false, flat: true }];
  // 路肩: 舗装のへりに寄った砂利と土。外がわは草にまぎれる
  const shoulder = new THREE.MeshStandardMaterial({ color: 0x8d8371, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, side: THREE.DoubleSide });
  shoulder.defines = { USE_UV: '' };
  shoulder.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 vRoad;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = `varying vec3 vRoad;
      float sHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float sNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sHash(i), sHash(i + vec2(1, 0)), f.x), mix(sHash(i + vec2(0, 1)), sHash(i + vec2(1, 1)), f.x), f.y); }
      ` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float out_ = abs(vUv.x - 0.5) * 2.0, ragged = sNoise(vRoad.xz * 1.3) * 0.5 + sNoise(vRoad.xz * 7.0) * 0.3 + sNoise(vRoad.xz * 33.0) * 0.2;
      if (out_ > 0.83 + (ragged - 0.4) * 0.45) discard;
      vec2 spun = mat2(0.8, 0.6, -0.6, 0.8) * vRoad.xz;
      float pebble = sNoise(spun * 23.0) * 0.55 + sNoise(vRoad.xz * 41.0) * 0.45;
      diffuseColor.rgb *= 0.5 + 0.3 * sNoise(spun * 2.0) + 0.62 * pebble;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.13, 0.045), smoothstep(0.5, 0.75, sNoise(spun * 3.1)) * 0.55 * smoothstep(0.6, 0.9, out_)); // ところどころ草`);
  };
  // 土の道: 2本のわだちと、まん中に残った草
  const track = (group.userData.track = new THREE.MeshStandardMaterial({ color: 0x9a8a6c, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide }));
  track.defines = { USE_UV: '' };
  track.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 vRoad;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = `varying vec3 vRoad;
      float tHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float tNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(tHash(i), tHash(i + vec2(1, 0)), f.x), mix(tHash(i + vec2(0, 1)), tHash(i + vec2(1, 1)), f.x), f.y); }
      ` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 spun = mat2(0.8, 0.6, -0.6, 0.8) * vRoad.xz;
      float wide = tNoise(vRoad.xz * 0.45), mid = tNoise(spun * 2.6), small = tNoise(vRoad.xz * 11.0), grit = tNoise(spun * 47.0);
      float m = abs(vUv.x - 0.5) * 3.7 + (wide - 0.5) * 0.3;       // 道のまん中からの距離(m)
      float rut = exp(-pow((m - 0.74) / 0.4, 2.0));                  // わだち
      float bare = rut * 1.25 + mid * 0.34 + small * 0.2 + (grit - 0.5) * 0.12;
      if (bare < 0.66) discard;
      float worn = smoothstep(0.66, 1.15, bare);
      diffuseColor.rgb *= mix(0.62, 1.12, worn) * (0.8 + 0.3 * wide) * (0.82 + 0.36 * grit);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.105, 0.125, 0.045), (1.0 - smoothstep(0.66, 0.84, bare)) * 0.6); // 草がかぶさるふち
      diffuseColor.rgb *= 1.0 - 0.34 * smoothstep(0.62, 0.8, tNoise(vRoad.xz * 0.8 + 7.0)) * rut; // しめった所`);
  };
  ROADS.forEach((road, i) => {
    if (road.type === 'dirt') { group.add(ribbon(road.pts, 0, 3.7, 0.03 + (i % 5) * 0.005, track, 2.4)); return; }
    const w = ROAD_WIDTH[road.type];
    const lift = road.type === 'main' ? 0.09 : 0.05 + (i % 5) * 0.006;
    group.add(ribbon(road.pts, 0, w, lift, road.type === 'main' ? main : street, w, road.type === 'main' ? 1 : w / 2));
    group.add(ribbon(road.pts, 0, w + 1.5, 0.026, shoulder, w));
  });
  for (const t of THROATS) group.add(throat(t, mouth));
  // 白線: 道の両わきの線、横断歩道、止まれの線
  const paint = new THREE.MeshStandardMaterial({ color: 0xd9d8d0, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -5, side: THREE.DoubleSide });
  // 車にふまれて、はげたり黒ずんだりした白線
  paint.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 vRoad;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = `varying vec3 vRoad;
      float pHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float pNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(pHash(i), pHash(i + vec2(1, 0)), f.x), mix(pHash(i + vec2(0, 1)), pHash(i + vec2(1, 1)), f.x), f.y); }
      ` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float worn = pNoise(vRoad.xz * 0.9) * 0.45 + pNoise(vRoad.xz * 5.0) * 0.25 + pNoise(vRoad.xz * 27.0) * 0.3;
      if (worn > 0.63) discard;
      diffuseColor.rgb *= 0.66 + 0.3 * pNoise(vRoad.xz * 2.3) - 0.22 * smoothstep(0.5, 0.63, worn);`);
  };
  for (const road of ROADS) {
    if (road.type === 'dirt') continue;
    const wide = road.type === 'main';
    for (const side of [-1, 1]) group.add(edgeLine(road, side * (ROAD_WIDTH[road.type] / 2 - (wide ? 0.42 : 0.28)), paint, wide ? 0.055 : 0.035));
    if (wide) group.add(edgeLine(road, 0, paint, 0.06, 5)); // センターライン
  }
  // 止まれの線: 大きい道に出る所
  for (const t of THROATS) {
    if (t.other.type !== 'main') continue;
    const d = t.wS + t.r + 0.5, x = t.x + t.dr[0] * d, z = t.z + t.dr[1] * d;
    group.add(ribbon([[x - t.dr[1] * 1.45, z + t.dr[0] * 1.45], [x + t.dr[1] * 1.45, z - t.dr[0] * 1.45]], 0, 0.3, 0.12, paint, 1));
  }
  const mark = (x, z, dx, dz, length, offset, width) => group.add(ribbon([[x - (dx * length) / 2, z - (dz * length) / 2], [x + (dx * length) / 2, z + (dz * length) / 2]], offset, width, 0.12, paint, 1));
  // 横断歩道: 本物と同じ、幅45cmの白い帯を45cmあけて並べる。長さは道の大きさで3mか2.5m
  for (const [x, z, dx, dz, w] of [[-6, 112, 1, 0, 6], [36, 112.5, 1, 0, 6], [0.3, 189, 0, 1, 3.4], [36, 263, 0, 1, 3.4], [-92, 270, 1, 0, 3.4]]) {
    const n = Math.floor((w - 0.2) / 0.9) + 1, start = -((n - 1) * 0.9) / 2;
    for (let i = 0; i < n; i++) mark(x, z, dx, dz, w > 4 ? 3 : 2.5, start + i * 0.9, 0.45);
  }
  // 道に書かれた文字と記号(止まれ・30・ひし形)。縦に長くのばして書くのは本物と同じ
  const lettering = (draw, cw, ch) => {
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.strokeStyle = '#fff';
    draw(g, cw, ch);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const m = paint.clone();
    m.onBeforeCompile = paint.onBeforeCompile;
    m.map = tex; m.alphaTest = 0.5; m.transparent = false;
    m.customProgramCacheKey = () => 'roadText';
    return { m, list: [] };
  };
  const stretched = (g, word, w, h) => { g.save(); g.scale(1, h / w * 0.95); g.font = `bold ${w / word.length * 0.92}px "Hiragino Sans","Yu Gothic","Meiryo",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(word, w / 2, (h / 2) / (h / w * 0.95)); g.restore(); };
  const stopText = lettering((g, w, h) => stretched(g, '止まれ', w, h), 512, 512);
  const speed = lettering((g, w, h) => { stretched(g, '40', w, h); }, 256, 512);
  const diamond = lettering((g, w, h) => { g.lineWidth = w * 0.09; g.beginPath(); g.moveTo(w / 2, h * 0.04); g.lineTo(w * 0.95, h / 2); g.lineTo(w / 2, h * 0.96); g.lineTo(w * 0.05, h / 2); g.closePath(); g.stroke(); }, 256, 512);
  // fx,fz = 読む人(運転する人)の進む向き
  const write = (kind, x, z, fx, fz, width, length) => {
    const geo = new THREE.PlaneGeometry(width, length, 4, 6).rotateX(-Math.PI / 2).rotateY(Math.atan2(-fx, -fz)).translate(x, 0, z);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)) + 0.112);
    kind.list.push(geo);
  };
  for (const t of THROATS) { // 大きい道へ出る手前の「止まれ」
    if (t.other.type !== 'main') continue;
    const d = t.wS + t.r + 3.2;
    write(stopText, t.x + t.dr[0] * d, t.z + t.dr[1] * d, -t.dr[0], -t.dr[1], 1.8, 3.2);
  }
  const pref = ROADS.find((r) => r.type === 'main');
  const along = (x) => { // 県道の上で x の所の位置と向き
    for (let i = 1; i < pref.pts.length; i++) {
      const [ax, az] = pref.pts[i - 1], [bx, bz] = pref.pts[i];
      if (x < ax || x > bx) continue;
      const k = (x - ax) / (bx - ax), l = Math.hypot(bx - ax, bz - az);
      return { z: az + (bz - az) * k, tx: (bx - ax) / l, tz: (bz - az) / l };
    }
  };
  const lane = ROAD_WIDTH.main / 4;
  for (const [x, dir, kind, len] of [[-120, 1, speed, 4.2], [120, -1, speed, 4.2], [-38, 1, diamond, 3.6], [-30, 1, diamond, 3.6], [68, -1, diamond, 3.6], [60, -1, diamond, 3.6]]) {
    const f = along(x);
    if (!f) continue;
    const fx = f.tx * dir, fz = f.tz * dir; // 左側通行: 進む向きの左の車線
    write(kind, x + fz * lane, f.z - fx * lane, fx, fz, kind === speed ? 1.5 : 1.3, len);
  }
  for (const k of [stopText, speed, diamond]) {
    if (!k.list.length) continue;
    const mesh = new THREE.Mesh(mergeGeometries(k.list), k.m);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
// 道にそった白線。ほかの道の上と、わき道の入り口では切る。dash は点線の1本の長さ
function edgeLine(road, offset, material, half, dash = 0) {
  const line = smoothLine(road.pts, 0.9), n = line.length;
  const at = line.map(([x, z], i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
    return [x + nx * offset, z + nz * offset, nx * half, nz * half];
  });
  const cut = (x, z) => THROATS.some((t) => Math.hypot(x - t.mx, z - t.mz) < t.wR + t.r * 0.8) || ROADS.some((o) => o !== road && o.type !== 'dirt' && o.pts.some((q, i) => i && segment(x, z, o.pts[i - 1], q).d < ROAD_WIDTH[o.type] / 2 + 0.35));
  const positions = [];
  let dist = 0;
  for (let i = 1; i < n; i++) {
    const [x0, z0, ax, az] = at[i - 1], [x1, z1, bx, bz] = at[i];
    dist += Math.hypot(x1 - x0, z1 - z0);
    if ((dash && dist % (dash * 2) > dash) || cut((x0 + x1) / 2, (z0 + z1) / 2)) continue;
    const corner = (x, z) => [x, height(x, z) + 0.105, z];
    const l0 = corner(x0 - ax, z0 - az), r0 = corner(x0 + ax, z0 + az), l1 = corner(x1 - bx, z1 - bz), r1 = corner(x1 + bx, z1 + bz);
    positions.push(...l0, ...r0, ...l1, ...r0, ...r1, ...l1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(positions.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}
export const streams = {}; // 用水路の水
function rippleNormals() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  // つなぎ目が出ないように、端で繰り返すでこぼこを大小3つ重ねる
  const layer = (cells, seed) => {
    const at = (i, j) => { const v = Math.sin(((i + cells) % cells) * 127.1 + ((j + cells) % cells) * 311.7 + seed) * 43758.5453; return v - Math.floor(v); };
    return (x, y) => {
      const fx = (x / size) * cells, fy = (y / size) * cells, i = Math.floor(fx), j = Math.floor(fy);
      const u = (fx - i) ** 2 * (3 - 2 * (fx - i)), v = (fy - j) ** 2 * (3 - 2 * (fy - j));
      return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
    };
  };
  const big = layer(6, 1), mid = layer(13, 2), small = layer(31, 3);
  const wave = (x, y) => big(x, y) + mid(x, y) * 0.5 + small(x, y) * 0.22;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = wave(x - 2, y) - wave(x + 2, y), ny = wave(x, y - 2) - wave(x, y + 2);
      img.data.set([128 + nx * 420, 128 + ny * 420, 255, 255], (y * size + x) * 4);
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

export function createWater() {
  const group = new THREE.Group();
  const normals = rippleNormals();
  const paddyNormals = normals.clone();
  // 山の川: 浅い所は底の石が透けて見え、深い所は緑がかる。ななめに見ると空が映る。瀬には白い波が流れる
  const flowTime = { value: 0 };
  const river = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, transparent: true, depthWrite: false, normalMap: normals, normalScale: new THREE.Vector2(0.28, 0.28), envMapIntensity: 0.5 }); // 川面には空より、岸の林の暗さが映る
  river.onBeforeCompile = (shader) => {
    shader.uniforms.flowTime = flowTime;
    shader.vertexShader = 'attribute float across; varying float vAcross; varying vec3 vRiver;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAcross = across; vRiver = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = `uniform float flowTime; varying float vAcross; varying vec3 vRiver;
      float rHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float rNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rHash(i), rHash(i + vec2(1, 0)), f.x), mix(rHash(i + vec2(0, 1)), rHash(i + vec2(1, 1)), f.x), f.y); }
      ` + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float deep = 1.0 - smoothstep(0.12, 0.46, abs(vAcross - 0.5));
        deep *= 0.8 + 0.2 * rNoise(vRiver.xz * 0.15);
        diffuseColor.rgb = mix(vec3(0.2, 0.22, 0.16), vec3(0.04, 0.13, 0.12), deep);
        float riffle = rNoise(vec2(vRiver.x * 0.9 + flowTime * 1.6, vRiver.z * 3.2)) * 0.6 + rNoise(vec2(vRiver.x * 3.1 + flowTime * 2.4, vRiver.z * 7.0)) * 0.4;
        float foam = smoothstep(0.74, 0.9, riffle) * smoothstep(0.55, 0.75, rNoise(vec2(vRiver.x * 0.08, vRiver.z * 0.3))) * (1.0 - deep * 0.6);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.93, 0.92), foam * 0.8);
        diffuseColor.a = mix(0.12, 0.78, deep) + foam * 0.5;`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        float fres = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 4.0);
        gl_FragColor.a = clamp(gl_FragColor.a + fres * 0.35, 0.0, 1.0);`);
  };
  river.customProgramCacheKey = () => 'river2';
  const paddy = new THREE.MeshStandardMaterial({ color: 0x3a3f2e, roughness: 0.08, metalness: 0.25, transparent: true, opacity: 0.88, envMapIntensity: 0.8, normalMap: paddyNormals, normalScale: new THREE.Vector2(0.05, 0.05) });

  const flow = normals.clone();
  streams.water = new THREE.MeshStandardMaterial({ color: 0x3c5148, roughness: 0.1, metalness: 0.5, normalMap: flow, normalScale: new THREE.Vector2(0.3, 0.3) });
  streams.water.userData.soft = true;

  const geo = new THREE.PlaneGeometry(400, 13, 200, 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) + riverZ(pos.getX(i)));
  const uv = geo.attributes.uv;
  geo.setAttribute('across', new THREE.Float32BufferAttribute(Array.from({ length: uv.count }, (_, i) => uv.getY(i)), 1));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 44, uv.getY(i) * 1.45);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, river);
  mesh.position.y = WATER_Y;
  group.add(mesh);

  // 田んぼの水は1つにまとめて描く
  const sheets = PADDIES.filter((p) => p.kind !== 'fallow').map((p) => new THREE.PlaneGeometry(p.w, p.d).rotateX(-Math.PI / 2).translate(p.x, p.h - 0.11, p.z));
  group.add(new THREE.Mesh(mergeGeometries(sheets), paddy));
  return {
    group,
    update(t) {
      normals.offset.set(t * 0.07, t * 0.02);
      flowTime.value = t;
      paddyNormals.offset.set(t * 0.015, t * 0.01);
      flow.offset.set(t * 0.02, -t * 0.22);
    },
  };
}
