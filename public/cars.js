// 車: 横から見た形と断面から、なめらかな一枚の車体を作る。前は +x 向き
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture } from './terrain.js';

const HALF = Math.PI / 2;

// rows は輪切りの断面の列。pick(i, j) が返す素材ごとに分けて置く
// inside は内張り用で、面を裏返す
function loft(put, rows, pick, inside = false) {
  const n = rows[0].length, pos = [], uv = [];
  for (const row of rows) for (const p of row) { pos.push(...p); uv.push(0, 0); }
  const quads = [];
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) quads.push([i, j]);
  const index = (list, flip) => list.flatMap(([i, j]) => {
    const a = i * n + j, b = a + 1, c = a + n, d = c + 1;
    return flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c];
  });
  const base = new THREE.BufferGeometry();
  base.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  base.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  let flip = false;
  for (let turn = 0; turn < 2; turn++) {
    base.setIndex(index(quads, flip));
    base.computeVertexNormals();
    let sum = 0;
    const nor = base.attributes.normal;
    for (let k = 0; k < nor.count; k++) sum += nor.getZ(k) * pos[k * 3 + 2];
    if (sum > 0) break;
    flip = !flip;
  }
  if (inside) { flip = !flip; const n_ = base.attributes.normal.array; for (let k = 0; k < n_.length; k++) n_[k] *= -1; }
  const groups = new Map();
  for (const q of quads) {
    const mat = pick(...q);
    if (!mat) continue;
    if (!groups.has(mat)) groups.set(mat, []);
    groups.get(mat).push(q);
  }
  for (const [mat, list] of groups) {
    const g = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'uv']) g.setAttribute(name, base.attributes[name]);
    g.setIndex(index(list, flip));
    put(g, mat);
  }
}

// [前後の位置, 上の高さ, 幅の割合]
const SHAPES = [
  { // 小型車
    half: 0.82, belt: 0.93, shield: [1.0, 0.28], rear: [-1.42, -1.82], sides: [[0.2, -0.42], [-0.5, -1.2]], wheels: 1.22, r: 0.29, plate: 'white',
    rows: [[1.93, 0.62, 0.72], [1.91, 0.72, 0.86], [1.84, 0.8, 0.94], [1.6, 0.9, 0.99], [1.25, 0.97, 1], [1.0, 1.0, 1], [0.76, 1.17, 1], [0.5, 1.35, 1], [0.28, 1.45, 1], [0.2, 1.47, 1], [-0.1, 1.5, 1], [-0.42, 1.5, 1], [-0.5, 1.5, 1], [-0.9, 1.48, 1], [-1.2, 1.45, 1], [-1.42, 1.4, 0.99], [-1.65, 1.2, 0.98], [-1.82, 1.02, 0.95], [-1.9, 0.92, 0.9], [-1.93, 0.78, 0.8]],
  },
  { // 軽ワゴン
    half: 0.74, belt: 1.03, shield: [1.24, 0.66], rear: null, sides: [[0.58, -0.2], [-0.28, -0.98], [-1.06, -1.5]], wheels: 1.18, r: 0.28, plate: 'yellow',
    rows: [[1.69, 0.78, 0.8], [1.68, 0.88, 0.9], [1.62, 0.97, 0.97], [1.45, 1.04, 1], [1.24, 1.09, 1], [1.04, 1.32, 1], [0.84, 1.54, 1], [0.66, 1.7, 1], [0.58, 1.73, 1], [0.2, 1.77, 1], [-0.2, 1.78, 1], [-0.28, 1.78, 1], [-0.98, 1.78, 1], [-1.06, 1.78, 1], [-1.5, 1.77, 1], [-1.58, 1.76, 0.99], [-1.66, 1.7, 0.97], [-1.69, 1.6, 0.93]],
  },
  { // 軽トラックの運転席
    half: 0.73, belt: 1.05, shield: [1.5, 1.12], rear: null, sides: [[1.02, 0.46]], wheels: 1.13, r: 0.27, plate: 'yellow',
    rows: [[1.67, 0.84, 0.84], [1.66, 0.95, 0.93], [1.6, 1.04, 0.99], [1.5, 1.1, 1], [1.36, 1.38, 1], [1.23, 1.62, 1], [1.12, 1.73, 1], [1.02, 1.76, 1], [0.74, 1.78, 1], [0.46, 1.78, 1], [0.38, 1.77, 0.99], [0.34, 1.72, 0.97]],
  },
];

// 運転席まわりの寸法: seat は座席の前後、cush は座面の高さ、dash は計器盤の奥行きの範囲
const CABS = [
  { seat: -0.2, cush: 0.44, dash: [0.42, 1.02], top: 0.86, eye: 1.2, rear: -0.98, end: -1.4 },
  { seat: 0.1, cush: 0.66, dash: [0.74, 1.24], top: 1.0, eye: 1.42, rear: -0.95, end: -1.64 },
  { seat: 0.64, cush: 0.68, dash: [1.14, 1.5], top: 1.02, eye: 1.42, end: 0.37 },
];

export function createCars({ M, put, box, round, cyl, mirror, repeat, place }) {
  // 色の薄いガラス。中が見える
  const pane = new THREE.MeshStandardMaterial({ color: 0x1c2a2c, transparent: true, opacity: 0.34, roughness: 0.04, metalness: 0.1, envMapIntensity: 1.3, depthWrite: false, side: THREE.DoubleSide });
  // 車内の絵: 計器、ラジオとエアコン、吹き出し口、シートの布、車検のシール
  const art = canvasTexture(512, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#0b0c0e'; g.fillRect(0, 0, 256, 128);
    for (const [x, r, max] of [[90, 54, 140], [196, 38, 8]]) {
      g.strokeStyle = '#dfe3e6'; g.lineWidth = 2; g.beginPath(); g.arc(x, 66, r, 2.36, 7.06); g.stroke();
      for (let i = 0; i <= 28; i++) { const a = 2.36 + (i / 28) * 4.71, k = i % 4 ? 5 : 10; g.beginPath(); g.moveTo(x + Math.cos(a) * r, 66 + Math.sin(a) * r); g.lineTo(x + Math.cos(a) * (r - k), 66 + Math.sin(a) * (r - k)); g.stroke(); }
      g.fillStyle = '#f2f4f5'; g.font = 'bold 11px Arial';
      for (let i = 0; i <= 7; i++) { const a = 2.36 + (i / 7) * 4.71; g.fillText(max > 20 ? i * 20 : i, x + Math.cos(a) * (r - 18), 66 + Math.sin(a) * (r - 18)); }
      g.strokeStyle = '#e8502a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 66); g.lineTo(x + Math.cos(2.36) * (r - 8), 66 + Math.sin(2.36) * (r - 8)); g.stroke();
      g.fillStyle = '#26282b'; g.beginPath(); g.arc(x, 66, 7, 0, 7); g.fill();
    }
    g.fillStyle = '#9fb0a0'; g.fillRect(66, 92, 48, 14); g.fillStyle = '#16201a'; g.font = 'bold 11px monospace'; g.fillText('084213', 90, 99);
    g.fillStyle = '#e8502a'; g.fillText('E', 182, 96); g.fillStyle = '#dfe3e6'; g.fillText('F', 210, 96);
    g.fillStyle = '#18191b'; g.fillRect(256, 0, 256, 128); // ラジオと、エアコンのつまみ
    g.fillStyle = '#1f3a34'; g.fillRect(300, 10, 130, 30); g.fillStyle = '#8fe0c0'; g.font = 'bold 22px monospace'; g.fillText('FM 82.5', 364, 26);
    g.fillStyle = '#3a3c40'; for (let i = 0; i < 6; i++) g.fillRect(300 + i * 22, 46, 18, 10);
    for (const x of [276, 452]) { g.fillStyle = '#44474b'; g.beginPath(); g.arc(x, 28, 13, 0, 7); g.fill(); }
    for (const x of [300, 384, 468]) { g.fillStyle = '#2c2e31'; g.beginPath(); g.arc(x, 94, 23, 0, 7); g.fill(); g.strokeStyle = '#8c9094'; g.lineWidth = 2; g.stroke(); g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(x, 94); g.lineTo(x + 8, 74); g.stroke(); g.fillStyle = '#3a78c8'; g.fillRect(x - 28, 112, 8, 4); g.fillStyle = '#d84a3a'; g.fillRect(x + 20, 112, 8, 4); }
    g.fillStyle = '#0e0f10'; g.fillRect(0, 128, 128, 128); g.fillStyle = '#3c3e41'; for (let y = 138; y < 250; y += 18) g.fillRect(6, y, 116, 8); g.fillRect(60, 132, 8, 120); // 吹き出し口
    g.fillStyle = '#fdfdfa'; g.fillRect(128, 128, 128, 128); g.strokeStyle = '#2a68b0'; g.lineWidth = 10; g.strokeRect(134, 134, 116, 116); g.fillStyle = '#1c4c8c'; g.font = 'bold 60px Arial'; g.fillText('9', 192, 206); g.font = 'bold 20px Arial'; g.fillText('8', 192, 160); // 車検のシール
    g.fillStyle = '#d4d4d4'; g.fillRect(0, 256, 256, 256); // 布の織り目
    for (let y = 256; y < 512; y += 4) for (let x = 0; x < 256; x += 4) { g.fillStyle = ((x + y) / 4) % 2 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.25)'; g.fillRect(x, y, 3, 3); }
    g.fillStyle = 'rgba(0,0,0,.2)'; for (let x = 30; x < 256; x += 48) g.fillRect(x, 256, 3, 256);
  });
  const inner = new THREE.MeshStandardMaterial({ vertexColors: true, map: art, roughness: 0.78, envMapIntensity: 0.6 });
  inner.userData.soft = true;
  const SPOT = { plain: [0.72, 0.1, 0.88, 0.3], meter: [0, 0.75, 0.5, 1], radio: [0.5, 0.75, 1, 1], vent: [0, 0.5, 0.25, 0.75], seal: [0.25, 0.5, 0.5, 0.75], cloth: [0, 0, 0.5, 0.5] };
  // 車内は車種ごとに1つだけ作り、同じ車種で使い回す
  function cabin(type) {
    const s = SHAPES[type], c = CABS[type], list = [], tint = new THREE.Color(), q = new THREE.Quaternion(), e3 = new THREE.Euler();
    const add = (geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, spot = 'plain') => {
      const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, colors = new Float32Array(n * 3), uv = g.attributes.uv, [u0, v0, u1, v1] = SPOT[spot];
      tint.set(color);
      for (let i = 0; i < n; i++) { tint.toArray(colors, i * 3); uv.setXY(i, u0 + Math.min(1, Math.max(0, uv.getX(i))) * (u1 - u0), v0 + Math.min(1, Math.max(0, uv.getY(i))) * (v1 - v0)); }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q.setFromEuler(e3.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) g.deleteAttribute(name);
      list.push(g);
    };
    const bx = (w, h, d, ...rest) => add(new THREE.BoxGeometry(w, h, d), ...rest);
    const rb = (w, h, d, r, ...rest) => add(new RoundedBoxGeometry(w, h, d, 3, r), ...rest);
    const rod = (r, l, ...rest) => add(new THREE.CylinderGeometry(r, r, l, 10), ...rest);
    const DARK = 0x242527, MID = 0x3c3e41, PALE = 0xb4afa4, CLOTH = [0x5b5f66, 0x77705f, 0x4c5a6c][type], BLACK = 0x111213, CHROME = 0xb8bcbe;
    const W = s.half * 0.93;
    // 内張り: 車体を少し小さくして裏返す
    const rows = s.rows.map((r) => section(r, s.half, s.belt).map(([x, y, z]) => [x, y > 0.5 ? y - 0.028 : y + 0.1, z * 0.955]));
    const on = (i, [a, b]) => i > 0 && s.rows[i - 1][0] <= a + 1e-6 && s.rows[i][0] >= b - 1e-6;
    const skin = { 1: DARK, 2: MID, 3: PALE };
    for (const key of [1, 2, 3]) {
      loft((g) => add(g, skin[key]), rows, (i, j) => {
        const k = Math.min(j, 17 - j), at = i + 1; // 車体は前に1列多い
        if (s.rows[i][0] > s.shield[0] + 0.02 && k !== 0) return null;
        if (k === 5 && s.sides.some((r) => on(at, r))) return null;
        if (k >= 6 && (on(at, s.shield) || (s.rear && on(at, s.rear)))) return null;
        return (k <= 1 ? 1 : k <= 4 ? 2 : 3) === key ? true : null;
      }, true);
    }
    const floor = type ? 0.44 : 0.4, mid = (c.dash[0] + c.end) / 2, long = c.dash[1] - c.end;
    bx(long + 0.1, 0.03, W * 1.96, DARK, mid + 0.25, floor, 0);
    if (type) { bx(0.03, type === 2 ? 0.75 : 0.95, W * 1.9, MID, c.end, type === 2 ? 0.8 : 0.72, 0); }
    if (type === 2) bx(0.03, 0.14, W * 1.6, PALE, c.end, 1.67, 0);
    bx(0.04, 0.42, W * 1.9, DARK, c.dash[1] + 0.02, c.top - 0.3, 0); // 足もとの奥の壁
    // 座席
    const seat = (x, z, w, lean = 0.2, rests = [0]) => {
      rb(0.5, 0.13, w, 0.05, CLOTH, x + 0.06, c.cush - 0.06, z, 0, 0, 0.06, 'cloth');
      for (const e of [-1, 1]) rb(0.46, 0.15, 0.07, 0.03, DARK, x + 0.06, c.cush - 0.05, z + e * (w / 2 - 0.03), 0, 0, 0.06);
      bx(0.42, Math.max(0.06, c.cush - 0.13 - floor), w * 0.8, BLACK, x + 0.04, (c.cush - 0.13 + floor) / 2, z);
      const sx = Math.sin(lean), cy = Math.cos(lean), up = (d, out = 0) => [x - 0.2 - sx * d + cy * out, c.cush + cy * d + sx * out];
      const tall = type ? 0.54 : 0.5;
      rb(0.13, tall, w, 0.05, CLOTH, ...up(tall / 2 - 0.02), z, 0, 0, lean, 'cloth');
      for (const e of [-1, 1]) rb(0.15, tall * 0.82, 0.07, 0.03, DARK, ...up(tall / 2 - 0.05, 0.01), z + e * (w / 2 - 0.03), 0, 0, lean);
      for (const r of rests) {
        rb(0.1, 0.16, 0.25, 0.045, CLOTH, ...up(tall + 0.08), z + r, 0, 0, lean, 'cloth');
        for (const d of [-0.05, 0.05]) rod(0.006, 0.08, CHROME, ...up(tall - 0.01), z + r + d, 0, 0, lean);
      }
    };
    const lean = type === 2 ? 0.07 : 0.2;
    for (const z of [-0.35, 0.35]) {
      seat(c.seat, z, 0.48, lean);
      // シートベルトと差し込み
      const e = Math.sign(z);
      bx(0.012, 0.62, 0.045, BLACK, c.seat - (type === 2 ? 0.2 : 0.34), s.belt + 0.12, e * (W - 0.06), e * 0.14);
      bx(0.03, 0.1, 0.03, 0xa02420, c.seat - 0.1, c.cush + 0.02, z - e * 0.27);
    }
    if (c.rear) seat(c.rear, 0, W * 1.7, 0.16, [-0.35, 0.35]);
    // 計器盤
    const [d0, d1] = c.dash, dm = (d0 + d1) / 2, dl = d1 - d0;
    rb(dl, 0.12, W * 1.94, 0.045, DARK, dm + 0.02, c.top - 0.06, 0);
    rb(dl * 0.7, 0.24, W * 1.9, 0.04, MID, dm + 0.06, c.top - 0.2, 0);
    const face = dm + 0.06 - dl * 0.35; // 乗る人に向いた面
    bx(0.012, 0.11, 0.4, DARK, face - 0.002, c.top - 0.24, -0.38); bx(0.02, 0.015, 0.1, CHROME, face - 0.008, c.top - 0.2, -0.38); // 小物入れ
    rb(0.16, 0.09, 0.36, 0.035, BLACK, d0 + 0.07, c.top + 0.03, 0.35); // 計器のひさし
    add(new THREE.PlaneGeometry(0.31, 0.135), 0xffffff, d0 - 0.012, c.top - 0.02, 0.35, 0, -HALF, 0, 'meter');
    rb(0.06, 0.28, 0.25, 0.02, DARK, face - 0.01, c.top - 0.2, -0.02);
    add(new THREE.PlaneGeometry(0.22, 0.12), 0xffffff, face - 0.042, c.top - 0.2, -0.02, 0, -HALF, 0, 'radio');
    for (const z of [-0.07, 0.04, -0.6, 0.6]) add(new THREE.PlaneGeometry(0.1, 0.07), 0xffffff, Math.abs(z) < 0.1 ? face - 0.042 : d0 + 0.016, Math.abs(z) < 0.1 ? c.top - 0.1 : c.top - 0.065, z, 0, -HALF, 0, 'vent');
    // ハンドル
    const hx = d0 - 0.13, hy = c.top + (type ? 0.0 : -0.02), hz = 0.35, tilt = type === 2 ? -0.75 : -0.42;
    const ring = (geo, color, lx, ly, lz) => { geo.translate(lz, ly, lx); geo.rotateY(HALF); geo.rotateZ(tilt); add(geo, color, hx, hy, hz); };
    ring(new THREE.TorusGeometry(0.178, 0.0135, 10, 36), BLACK, 0, 0, 0);
    for (const [w, h, x, y] of [[0.12, 0.028, 0.1, 0.0], [0.12, 0.028, -0.1, 0.0], [0.03, 0.12, 0, -0.1]]) ring(new THREE.BoxGeometry(w, h, 0.014), BLACK, 0.015, y, x);
    ring(new RoundedBoxGeometry(0.12, 0.09, 0.04, 2, 0.015), DARK, 0.005, 0, 0);
    ring(new THREE.CylinderGeometry(0.018, 0.018, 0.006, 16).rotateX(HALF), CHROME, -0.018, 0, 0);
    rod(0.03, 0.26, DARK, hx + 0.12, hy - 0.05 - (type === 2 ? 0.06 : 0), hz, 0, 0, HALF + tilt);
    for (const e of [-1, 1]) rod(0.007, 0.16, BLACK, hx + 0.07, hy + 0.01, hz + e * 0.1, HALF, 0, e * 0.1);
    for (const [k, z] of (type === 2 ? [0.2, 0.33, 0.47] : [0.28, 0.45]).entries()) { bx(0.02, 0.07, k === 0 && type !== 2 ? 0.11 : 0.06, BLACK, d1 - 0.1, floor + 0.13, z, 0, 0, 0.5); bx(0.014, 0.14, 0.014, CHROME, d1 - 0.07, floor + 0.2, z, 0, 0, 0.5); }
    // 変速レバーとサイドブレーキ
    const lx = type === 2 ? d0 - 0.1 : type ? d0 - 0.02 : c.seat + 0.38, low = type === 1 ? c.top - 0.3 : floor + (type ? 0.16 : 0.1), high = type === 1 ? 0.14 : 0.26;
    if (type !== 1) rb(type ? 0.22 : 0.62, type ? 0.16 : 0.12, 0.16, 0.03, MID, type ? lx : lx - 0.2, low - 0.04, 0);
    add(new THREE.ConeGeometry(0.045, 0.06, 12), BLACK, lx, low + 0.05, 0);
    rod(0.008, high, CHROME, lx - 0.01, low + high / 2 + 0.03, 0, 0, 0, 0.12);
    add(new THREE.SphereGeometry(0.026, 12, 10), BLACK, lx - 0.03, low + high + 0.04, 0);
    rod(0.014, 0.24, BLACK, c.seat + 0.1, c.cush - 0.03, type ? 0.07 : 0.0, 0, 0, HALF - 0.35);
    // ドアの内側: ひじ掛け、取っ手、窓のハンドル、ポケット
    for (const e of [-1, 1]) {
      const wz = e * (W * 0.985), [a, b] = s.sides[0], mx = (a + b) / 2;
      rb(Math.min(0.42, a - b), 0.05, 0.06, 0.02, DARK, mx - 0.02, s.belt - 0.2, wz - e * 0.02);
      rb(0.1, 0.03, 0.015, 0.006, CHROME, mx + 0.16, s.belt - 0.1, wz - e * 0.015);
      rod(0.022, 0.02, BLACK, mx + 0.06, s.belt - 0.33, wz - e * 0.01, HALF); bx(0.1, 0.015, 0.012, BLACK, mx + 0.02, s.belt - 0.33, wz - e * 0.025); rod(0.01, 0.03, BLACK, mx - 0.02, s.belt - 0.33, wz - e * 0.04, HALF);
      rb(Math.min(0.4, a - b), 0.11, 0.04, 0.015, MID, mx, floor + 0.14, wz - e * 0.02);
      // 日よけと取っ手
      const top = s.shield[1], roof = Math.max(...s.rows.map((r) => r[1])) - 0.05;
      rb(0.15, 0.016, 0.36, 0.007, PALE, top - 0.1, roof - (type ? 0.05 : 0.07), e * 0.33, 0, 0, type ? -0.12 : -0.05);
      rb(0.16, 0.015, 0.02, 0.007, DARK, c.seat + 0.05, roof - 0.09, e * (W * 0.83));
    }
    // ルームミラーのわく、お守り、車検のシール、室内灯
    const rx = s.shield[1] + (type ? 0.02 : 0.05), ry = Math.max(...s.rows.map((r) => r[1])) - (type ? 0.17 : 0.16);
    rb(0.022, 0.075, 0.235, 0.01, BLACK, rx + 0.012, ry, 0, 0, 0.16, 0);
    rod(0.007, 0.08, BLACK, rx + 0.03, ry + 0.055, 0, 0, 0, -0.5);
    rod(0.0015, 0.08, 0xd8c070, rx + 0.02, ry - 0.07, 0); bx(0.008, 0.055, 0.035, 0xb02a3a, rx + 0.02, ry - 0.135, 0); bx(0.01, 0.008, 0.02, 0xe8d070, rx + 0.02, ry - 0.112, 0);
    rb(0.1, 0.018, 0.14, 0.008, 0xf2efe2, c.seat + 0.15, Math.max(...s.rows.map((r) => r[1])) - 0.045, 0);
    rb(0.13, 0.07, 0.24, 0.012, [0x8ab0c8, 0xd8a0a8, 0xc8c2a8][type], dm + 0.08, c.top + 0.03, -0.38); bx(0.05, 0.03, 0.09, 0xffffff, dm + 0.08, c.top + 0.08, -0.38, 0.2); // ちり紙の箱
    return mergeGeometries(list);
  }
  let seats = null; // 最後に置いた車の、運転席の目の位置
  const section = ([x, top, wide], half, belt) => {
    const w = half * wide, cab = top > belt + 0.1, t = w * (cab ? 0.87 : 0.93);
    const side = [[0.3, 0], [0.29, w * 0.86], [0.35, w * 0.955], [0.58, w], [Math.min(0.82, top - 0.12), w * 0.99], [Math.min(belt, top - 0.07), w * 0.965],
      [cab ? Math.max(belt, top - 0.17) : top - 0.035, cab ? t + 0.02 : w * 0.91], [top - (cab ? 0.06 : 0.012), cab ? t - 0.045 : w * 0.8], [top, cab ? t * 0.7 : w * 0.5], [top + 0.012, 0]];
    return [...side.map(([y, z]) => [x, y, z]), ...side.slice(0, -1).reverse().map(([y, z]) => [x, y, -z])];
  };
  // ナンバープレート(白は普通車、黄は軽)
  const plates = [['#f4f4ee', '#1d5a35'], ['#f0c22a', '#1a1a1a']].map(([bg, ink]) => ['12-07', '38-54', '・6-21'].map((no, i) => new THREE.MeshStandardMaterial({ roughness: 0.5, map: canvasTexture(256, (g, s) => {
    g.fillStyle = bg; g.fillRect(0, 0, s, s);
    g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(6, 8, s - 12, s - 16);
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.scale(1, 2); // 板は横長なので縦に伸ばして描く
    g.font = 'bold 26px "Yu Gothic UI", sans-serif'; g.fillText(['花灯 580', '花灯 480', '花灯 50'][i], s / 2, 26);
    g.font = 'bold 24px "Yu Gothic UI", sans-serif'; g.fillText(['あ', 'す', 'ほ'][i], 24, 84);
    g.font = 'bold 66px Arial, sans-serif'; g.fillText(no, s / 2 + 16, 82, 196);
    g.restore();
  }) })));
  let count = 0;
  // 車の塗装: 色の上に透明なクリア層があり、空や木がつやつやと映る(壁のペンキとは別の材質)
  const coats = new Map();
  const carPaint = (base) => {
    if (!coats.has(base)) {
      const silver = base === M.paintSilver;
      const m = new THREE.MeshPhysicalMaterial({ color: base.color.clone(), roughness: silver ? 0.32 : 0.42, metalness: silver ? 0.55 : 0.05, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.1 });
      coats.set(base, m);
    }
    return coats.get(base);
  };
  function body(paint, type) {
    count++;
    paint = carPaint(paint);
    const s = SHAPES[type], rows = s.rows.map((r) => section(r, s.half, s.belt));
    const cap = (r) => r.map((p) => [p[0], 0.62, p[2] * 0.15]); // 前と後ろを閉じる
    const all = [cap(rows[0]), ...rows, cap(rows.at(-1))];
    const between = (i, [a, b]) => i > 0 && i < rows.length && s.rows[i - 1][0] <= a + 1e-6 && s.rows[i][0] >= b - 1e-6;
    loft(put, all, (i, j) => {
      const k = Math.min(j, 17 - j);
      if (k === 5 && s.sides.some((r) => between(i, r))) return pane;
      if (k >= 6 && (between(i, s.shield) || (s.rear && between(i, s.rear)))) return pane;
      if (k <= 1) return M.black; // 下まわり
      return paint;
    });
    repeat(`cabin${type}`, () => cabin(type), inner, 14, 0, 0, 0, 1, 0, { cast: false }); // 車内は近くだけ
    {
      const c = CABS[type], eye = place(c.seat + 0.04, c.eye, 0.35), ahead = place(c.seat + 5, c.eye, 0.35), door = place(c.seat + 0.15, 0, 1.25);
      seats = { eye, ahead, door };
      const rx = s.shield[1] + (type ? 0.02 : 0.05), ry = Math.max(...s.rows.map((r) => r[1])) - (type ? 0.17 : 0.16);
      mirror(0.215, 0.058, rx - 0.001, ry, 0, 0.06, -HALF + 0.16, { fov: 40, range: 2 }); // ルームミラー
    }
    const front = s.rows[0][0], back = type === 2 ? -1.66 : s.rows.at(-1)[0], w = s.half;
    // 車輪
    for (const wx of [s.wheels, -s.wheels]) {
      for (const e of [-1, 1]) {
        cyl(s.r + 0.055, s.r + 0.055, 0.14, M.black, wx, s.r + 0.03, e * (w - 0.066), HALF, 0, 0, 28);
        put(new THREE.TorusGeometry(s.r - 0.075, 0.075, 10, 28), M.tyre, wx, s.r, e * (w - 0.055));
        cyl(s.r - 0.1, s.r - 0.1, 0.08, M.paintSilver, wx, s.r, e * (w - 0.045), HALF, 0, 0, 24);
        cyl(s.r - 0.14, s.r - 0.14, 0.085, M.metal, wx, s.r, e * (w - 0.045), HALF, 0, 0, 24);
        for (let a = 0; a < 6; a++) cyl(0.022, 0.022, 0.092, M.black, wx + Math.cos(a * 1.047) * (s.r - 0.175), s.r + Math.sin(a * 1.047) * (s.r - 0.175), e * (w - 0.045), HALF, 0, 0, 8);
        cyl(0.04, 0.04, 0.1, M.metal, wx, s.r, e * (w - 0.045), HALF, 0, 0, 12);
      }
    }
    // 灯火、グリル、バンパー、ナンバー
    const plate = M[s.plate], tall = type ? 0.72 : 0.66;
    for (const e of [-1, 1]) {
      round(0.1, 0.17, 0.27, 0.04, M.paintSilver, front - 0.045, tall, e * w * 0.66, 0, e * 0.22, 0);
      round(0.1, 0.12, 0.19, 0.035, M.glow, front - 0.033, tall, e * w * 0.64, 0, e * 0.22, 0);
      round(0.06, 0.06, 0.1, 0.02, M.orange, front - 0.05, tall - 0.14, e * w * 0.74, 0, e * 0.3, 0);
      round(0.07, type === 2 ? 0.12 : 0.34, type === 2 ? 0.26 : 0.12, 0.025, M.red, back - 0.0, type === 2 ? 0.52 : 0.82, e * w * (type === 2 ? 0.72 : 0.86));
      box(0.065, 0.06, 0.11, M.white, back - 0.005, type === 2 ? 0.43 : 0.6, e * w * 0.84);
      // ドアミラー
      const mx = s.shield[1] + 0.08;
      const my = s.belt + 0.14, mz = e * (w + 0.135);
      round(0.15, 0.1, 0.04, 0.018, M.black, mx - 0.02, s.belt + 0.06, e * (w * 0.955)); // 窓の角の台座
      round(0.06, 0.035, 0.16, 0.015, M.black, mx, s.belt + 0.055, e * (w + 0.03), e * -0.25);
      put(new THREE.SphereGeometry(0.5, 20, 14, 0, Math.PI).rotateY(Math.PI).rotateY(-HALF).scale(0.15, 0.2, 0.25), type === 2 ? M.black : paint, mx - 0.01, my, mz); // 丸みのある背中
      round(0.05, 0.19, 0.235, 0.024, M.black, mx - 0.02, my, mz);
      if (type !== 2) round(0.012, 0.018, 0.1, 0.005, M.orange, mx + 0.062, my - 0.01, mz + e * 0.02);
      round(0.014, 0.172, 0.217, 0.006, M.paintBlack, mx - 0.056, my, mz, 0, e * 0.16, 0); // 鏡と同じ角度の台
      mirror(0.205, 0.16, mx - 0.0645, my, mz, 0, -HALF + e * 0.16, { fov: 40, range: 11 }); // 後ろの景色が映る。少し車体の方へ向ける
      // ドアの合わせ目と取っ手
      for (const [a, b] of s.sides.slice(0, 2)) {
        for (const x of [a + 0.03, b - 0.02]) box(0.009, s.belt - 0.42, 0.012, M.black, x, (s.belt + 0.4) / 2, e * (w * 0.995));
        round(0.16, 0.035, 0.03, 0.012, type ? M.black : M.metal, b + 0.16, s.belt - 0.12, e * (w * 0.985 + 0.012));
      }
      box(front - back - 1.1, 0.045, 0.015, M.black, (front + back) / 2, 0.47, e * (w + 0.002)); // 横のモール
    }
    for (const y of [tall - 0.04, tall + 0.02]) box(0.04, 0.028, w * 0.85, M.black, front - 0.005, y, 0);
    round(0.14, 0.17, w * 1.86, 0.05, type === 1 ? paint : M.black, front - 0.035, 0.42, 0);
    if (type !== 2) round(0.14, 0.17, w * 1.86, 0.05, type === 1 ? paint : M.black, back + 0.035, 0.42, 0);
    for (const [x, out] of [[front + 0.04, 1], [back - (type === 2 ? 0.02 : 0.04), -1]]) {
      box(0.014, 0.165, 0.33, plate, x, 0.47, 0);
      put(new THREE.PlaneGeometry(0.325, 0.16), plates[type ? 1 : 0][(Math.abs(Math.round(x * 100)) + count) % 3], x + out * 0.0085, 0.47, 0, 0, out * HALF, 0);
    }
    // ワイパー
    const glassY = (x) => { const i = s.rows.findIndex((r) => r[0] <= x), [a, b] = [s.rows[i - 1], s.rows[i]]; return a[1] + ((a[0] - x) / (a[0] - b[0])) * (b[1] - a[1]); };
    for (const z of [-0.34, 0.2]) { // ガラスの下のふちに寝かせる
      const x = s.shield[0] - 0.035, y = glassY(x) + 0.02;
      box(0.014, 0.012, 0.4, M.black, x, y, z, 0.04);
      box(0.06, 0.012, 0.016, M.black, x + 0.03, y - 0.012, z - 0.18, 0, 0, -0.5);
    }
    if (type === 1) { // 後ろの窓とドア
      round(0.03, 0.44, w * 1.46, 0.014, M.glass, back - 0.004, 1.33, 0, 0, 0, -0.1);
      box(0.012, 0.012, w * 1.6, M.black, back - 0.012, 0.98, 0);
      round(0.03, 0.05, 0.24, 0.012, M.black, back - 0.02, 0.9, 0);
      box(0.02, 0.02, 0.4, M.black, back - 0.035, 1.17, 0.05);
    } else if (type === 2) { // 荷台
      box(1.2, 0.13, 0.5, M.black, -0.95, 0.46, 0);
      for (const x of [-0.05, -0.75, -1.5]) box(0.06, 0.08, 1.3, M.black, x, 0.57, 0);
      box(1.98, 0.05, 1.42, paint, -0.67, 0.63, 0);
      for (let z = -0.6; z <= 0.61; z += 0.12) box(1.94, 0.014, 0.05, M.metal, -0.67, 0.66, z);
      for (const e of [-1, 1]) {
        round(1.98, 0.3, 0.035, 0.012, paint, -0.67, 0.8, e * 0.71);
        box(1.9, 0.03, 0.012, M.black, -0.67, 0.8, e * 0.732);
        for (const x of [0.28, -0.35, -1.0, -1.6]) box(0.05, 0.3, 0.02, paint, x, 0.8, e * 0.735);
        for (const x of [0.1, -1.45]) box(0.05, 0.1, 0.03, M.metal, x, 0.9, e * 0.74);
        cyl(0.018, 0.018, 0.9, M.metal, 0.3, 1.23, e * 0.6, 0, 0, 0, 8); // 鳥居
        box(0.02, 0.26, 0.26, M.black, -1.5, 0.26, e * 0.62); // 泥よけ
      }
      for (const y of [1.68, 1.4]) cyl(0.018, 0.018, 1.2, M.metal, 0.3, y, 0, HALF, 0, 0, 8);
      round(0.035, 0.3, 1.44, 0.012, paint, -1.66, 0.8, 0);
      round(0.02, 0.36, 0.9, 0.01, M.glass, 0.325, 1.42, 0);
      box(0.5, 0.2, 0.3, M.black, -0.1, 0.42, 0.5);
    }
  }
  body.seat = () => seats;
  return body;
}
