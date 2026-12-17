// 学校と公園の道具
import * as THREE from 'three';
import { height, SCHOOL_AREAS } from './terrain.js';

export function createGrounds(kit, props, living, spots, { tone, bar, hinoki, galv }) {
  const { M, put, box, cyl, ball, plane, at, world, lay, solid, obstacles } = kit;
  const { text, sign } = props;
  const HALF = Math.PI / 2;
  const line = tone(0xece7d8);
  line.userData.soft = true;

  // ---- 学校 ----
  const s = SCHOOL_AREAS[0], Z0 = s.z0, gy = height(s.x, Z0 + 30);
  at(s.x, Z0, 0, gy);
  // 白線のトラック
  const lane = (a, b, w) => {
    const l = a - b, q = b - w, o = new THREE.Shape(), h = new THREE.Path();
    for (const [p, r] of [[o, b], [h, q]]) { p.moveTo(-l, -r); p.lineTo(l, -r); p.absarc(l, 0, r, -HALF, HALF); p.lineTo(-l, r); p.absarc(-l, 0, r, HALF, HALF * 3); }
    o.holes.push(h);
    return new THREE.ShapeGeometry(o, 20);
  };
  for (const k of [0, 1.1, 2.2]) put(lane(12 - k, 9 - k, 0.07), line, -3, 0.052, 33, -HALF);
  box(0.07, 0.004, 2.2, line, -3, 0.052, 25.1);
  // 朝礼台
  {
    const [x, z] = [1.5, 47.4];
    box(1.9, 0.07, 1.3, M.paintGreen, x, 1, z);
    for (const a of [-0.85, 0.85]) {
      for (const b of [-0.55, 0.55]) { cyl(0.03, 0.03, 0.98, galv, x + a, 0.5, z + b); cyl(0.016, 0.016, 0.8, galv, x + a, 1.42, z + b); }
      box(0.03, 0.03, 1.12, galv, x + a, 1.82, z);
      box(0.03, 0.03, 1.1, galv, x + a, 0.3, z);
    }
    for (let i = 0; i < 3; i++) box(0.7, 0.04, 0.24, galv, x, 0.25 * (i + 1), z + 1.24 - i * 0.22);
    for (const e of [-0.36, 0.36]) bar([x + e, 0.05, z + 1.4], [x + e, 0.96, z + 0.62], 0.025, galv);
    solid(s.x + x, Z0 + z, 0, 2, 1.4);
  }
  // サッカーゴールとボール
  for (const [z, d] of [[19.2, -1], [44.6, 1]]) {
    for (const e of [-1.5, 1.5]) {
      cyl(0.05, 0.05, 2, M.paintWhite, -3 + e, 1, z, 0, 0, 0, 12);
      bar([-3 + e, 1.98, z], [-3 + e, 0.05, z + d * 1.1], 0.025, M.paintWhite);
      bar([-3 + e, 0.05, z], [-3 + e, 0.05, z + d * 1.1], 0.025, M.paintWhite);
    }
    cyl(0.05, 0.05, 3.1, M.paintWhite, -3, 2, z, 0, 0, HALF, 12);
    cyl(0.025, 0.025, 3, M.paintWhite, -3, 0.05, z + d * 1.1, 0, 0, HALF);
    for (let k = 0; k <= 20; k++) bar([-4.5 + k * 0.15, 1.96, z], [-4.5 + k * 0.15, 0.06, z + d * 1.08], 0.0045, line, 3);
    for (let k = 1; k < 12; k++) box(3, 0.008, 0.008, line, -3, 1.96 - (k / 12) * 1.9, z + (d * 1.08 * k) / 12);
    solid(s.x - 3, Z0 + z + d * 0.55, 0, 3.1, 1.1);
  }
  ball(0.11, M.paintWhite, -1.2, 0.15, 22, 18);
  for (let i = 0; i < 9; i++) { const a = i * 2.4, u = 1 - (i / 8) * 2, r = Math.sqrt(1 - u * u); put(new THREE.CircleGeometry(0.026, 5).translate(0, 0, 0.111), M.black, -1.2, 0.15, 22, -Math.asin(u), Math.atan2(Math.cos(a) * r, Math.sin(a) * r), 0); }
  // うんてい
  for (const e of [-0.4, 0.4]) {
    cyl(0.035, 0.035, 4.4, M.blue, -21, 2.1, 37 + e, 0, 0, HALF);
    for (const a of [-2.1, 2.1]) cyl(0.04, 0.04, 2.1, M.blue, -21 + a, 1.05, 37 + e);
  }
  for (let i = 0; i < 13; i++) cyl(0.02, 0.02, 0.8, M.yellow, -23 + i * 0.335, 2.1, 37, HALF);
  for (const a of [-2.1, 2.1]) {
    for (let k = 1; k < 6; k++) cyl(0.018, 0.018, 0.8, M.yellow, -21 + a, k * 0.34, 37, HALF);
    obstacles.push({ x: s.x - 21 + a, z: Z0 + 37, r: 0.45 });
  }
  // 登り棒
  cyl(0.05, 0.05, 4.4, M.paintGreen, -21, 3.4, 41, 0, 0, HALF, 12);
  for (const a of [-2.1, 2.1]) { cyl(0.06, 0.06, 3.4, M.paintGreen, -21 + a, 1.7, 41, 0, 0, 0, 12); bar([-21 + a, 2.2, 41], [-21 + a, 0.05, 42.1], 0.035, M.paintGreen); }
  for (let i = 0; i < 8; i++) { cyl(0.02, 0.02, 3.35, M.metal, -22.7 + i * 0.486, 1.7, 41); ball(0.028, M.red, -22.7 + i * 0.486, 2.8, 41, 8); }
  solid(s.x - 21, Z0 + 41, 0, 4.4, 0.2);
  // すべり台
  {
    const x = -21, z = 47;
    for (const a of [-0.35, 0.35]) {
      bar([x + a, 0.05, z + 2.1], [x + a, 2, z + 1.2], 0.03, M.red);
      for (const b of [0.25, 1.2]) cyl(0.035, 0.035, 2, M.red, x + a, 1, z + b);
      bar([x + a, 2.75, z + 1.2], [x + a, 2.75, z + 0.25], 0.022, M.red);
      bar([x + a, 0.9, z + 2.05], [x + a, 2.75, z + 1.2], 0.02, M.red);
      cyl(0.02, 0.02, 0.75, M.red, x + a, 2.38, z + 0.25);
      box(0.05, 0.2, 3.9, M.red, x + a * 0.92, 1.2, z - 1.3, -0.48);
    }
    for (let i = 0; i < 7; i++) box(0.7, 0.03, 0.14, galv, x, 0.28 + i * 0.28, z + 2 - i * 0.13);
    box(0.72, 0.05, 0.98, galv, x, 2, z + 0.72);
    box(0.6, 0.03, 3.9, M.metal, x, 1.14, z - 1.3, -0.48);
    box(0.6, 0.03, 0.7, M.metal, x, 0.25, z - 3.3);
    solid(s.x + x, Z0 + z - 0.5, 0, 0.8, 5.4);
  }
  // 百葉箱
  at(s.x + 18, Z0 + 49, 0.4, gy);
  for (const a of [-0.26, 0.26]) for (const b of [-0.22, 0.22]) box(0.05, 1.7, 0.05, M.paintWhite, a, 0.85, b);
  box(0.56, 0.04, 0.5, M.paintWhite, 0, 1.06, 0);
  box(0.46, 0.5, 0.38, M.paintSilver, 0, 1.36, 0);
  for (let k = 0; k < 9; k++) for (const e of [-1, 1]) {
    box(0.5, 0.05, 0.012, M.paintWhite, 0, 1.12 + k * 0.058, e * 0.22, e * 0.6);
    box(0.012, 0.05, 0.42, M.paintWhite, e * 0.25, 1.12 + k * 0.058, 0, 0, 0, -e * 0.6);
  }
  for (const e of [-1, 1]) box(0.76, 0.03, 0.44, M.paintWhite, 0, 1.74, e * 0.18, e * 0.35);
  obstacles.push({ x: s.x + 18, z: Z0 + 49, r: 0.4 });
  // 薪を背負って本を読む像
  at(s.x + 8.6, Z0 + 49.4, Math.PI, gy);
  {
    const st = tone(0x6f7468), Y = 1.22;
    box(1.3, 0.3, 1.1, M.concrete, 0, 0.15, 0);
    box(0.8, 0.95, 0.66, M.stone, 0, 0.75, 0);
    plane(0.5, 0.2, sign('kinjiro', 0.5, 0.2, (g, w, h) => { g.fillStyle = '#4a4438'; g.fillRect(0, 0, w, h); text(g, '勤 勉', w / 2, h / 2, 120, '#d8c890'); }, { glow: 0.02, night: 0.08 }), 0, 0.85, 0.336);
    for (const e of [-1, 1]) {
      cyl(0.05, 0.06, 0.36, st, e * 0.075, Y + 0.18, e * 0.05, e * 0.12, 0, 0, 10);
      put(new THREE.SphereGeometry(0.07, 10, 7).scale(0.8, 0.5, 1.5), st, e * 0.075, Y + 0.03, e * 0.07 + 0.03);
      bar([e * 0.15, Y + 0.82, 0], [e * 0.17, Y + 0.6, 0.12], 0.045, st);
      bar([e * 0.17, Y + 0.6, 0.12], [e * 0.07, Y + 0.67, 0.26], 0.035, st);
      box(0.1, 0.012, 0.14, st, e * 0.05, Y + 0.7, 0.3, 0.5, 0, e * 0.25); // 本
    }
    cyl(0.11, 0.18, 0.56, st, 0, Y + 0.58, 0, 0, 0, 0, 14);
    cyl(0.04, 0.045, 0.1, st, 0, Y + 0.88, 0.01);
    ball(0.115, st, 0, Y + 0.99, 0.03, 16);
    ball(0.045, st, 0, Y + 1.11, -0.02, 10);
    for (let i = 0; i < 12; i++) cyl(0.026, 0.026, 0.56, hinoki, 0, Y + 0.5 + Math.floor(i / 3) * 0.055, -0.17 - (i % 3) * 0.055, 0, 0, HALF, 7);
    obstacles.push({ x: s.x + 8.6, z: Z0 + 49.4, r: 0.75 });
  }
  // 昇降口: 奥に下駄箱が見えるガラス戸、傘立て
  at(s.x, Z0 + 56, 0, gy);
  plane(6.9, 2.9, sign('getabako', 6.9, 2.9, (g, w, h) => {
    g.fillStyle = '#4b463c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#8d8672'; g.fillRect(0, h * 0.84, w, h * 0.16);
    g.fillStyle = '#a9a08a'; g.fillRect(0, 0, w, h * 0.2);
    for (let b = 0; b < 6; b++) {
      const x0 = 12 + b * 84;
      g.fillStyle = '#b98c56'; g.fillRect(x0, h * 0.28, 72, h * 0.58);
      for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) {
        g.fillStyle = '#2c2118'; g.fillRect(x0 + 3 + c * 11.4, h * 0.3 + r * 19, 9, 15);
        if ((b * 5 + r * 3 + c * 7) % 5 === 0) continue;
        g.fillStyle = ['#e9e9e4', '#c23a34', '#3a5fa0', '#e9e9e4'][(b + r + c) % 4];
        g.fillRect(x0 + 4 + c * 11.4, h * 0.3 + r * 19 + 9, 7, 5);
      }
    }
  }, { glow: 0.12, night: 0.1 }), 0, 1.5, -4.52, 0, Math.PI, 0);
  for (let x = -3.5; x < 3.4; x += 1.4) {
    box(1.3, 2.5, 0.02, M.clear, x + 0.7, 1.3, -4.6);
    for (const y of [0.12, 1.05, 2.55, 2.95]) box(1.36, 0.07, 0.05, M.paintSilver, x + 0.7, y, -4.6);
    box(0.03, 0.4, 0.04, M.metal, x + 1.2, 1.15, -4.66);
  }
  box(8, 0.14, 2.4, M.concrete, 0, 0.07, -5.8);
  box(2.4, 0.42, 0.05, M.paintWhite, 0, 3.2, -6.93);
  plane(2.36, 0.38, sign('shokoguchi', 2.36, 0.38, (g, w, h) => { g.fillStyle = '#f8f6ec'; g.fillRect(0, 0, w, h); text(g, '児 童 昇 降 口', w / 2, h / 2, 56, '#24548a'); }), 0, 3.2, -6.958, 0, Math.PI, 0);
  for (const a of [-4.3, 4.3]) {
    for (const y of [0.2, 0.62]) box(0.9, 0.05, 0.3, M.blue, a, y, -5.2);
    for (const e of [-0.43, 0.43]) box(0.03, 0.62, 0.3, M.blue, a + e, 0.31, -5.2);
    for (let i = 0; i < 4; i++) { cyl(0.018, 0.008, 0.66, [M.yellow, M.red, M.blue, M.yellow][i], a - 0.3 + i * 0.2, 0.48, -5.2, 0.05, 0, 0, 7); put(new THREE.TorusGeometry(0.035, 0.007, 5, 10, Math.PI), M.white, a - 0.3 + i * 0.2, 0.84, -5.2); }
  }
  // 教室の前の花壇と、朝顔の鉢
  const morning = [tone(0x5a4aa8), tone(0x8a3a7a), tone(0x3a62b0)];
  for (const x of [-12, 11.5]) {
    for (const z of [-6.1, -5.1]) box(9.6, 0.26, 0.1, M.concrete, x, 0.13, z);
    for (const e of [-4.8, 4.8]) box(0.1, 0.26, 1.1, M.concrete, x + e, 0.13, -5.6);
    box(9.5, 0.2, 0.95, M.soil, x, 0.1, -5.6);
    for (let i = 0; i < 22; i++) {
      const a = x - 4.5 + i * 0.43, b = -5.6 + ((i % 3) - 1) * 0.26;
      living.bush(a, 0.3, b, 0.17, i);
      cyl(0.006, 0.006, 0.3, M.green, a, 0.4, b, 0, 0, 0, 4);
      for (let k = 0; k < 6; k++) ball(0.028, [M.red, M.yellow, M.white, M.orange][i % 4], a + Math.cos(k * 1.047) * 0.04, 0.55, b + Math.sin(k * 1.047) * 0.04, 6);
      ball(0.024, M.yellow, a, 0.56, b, 6);
    }
    for (let i = 0; i < 10; i++) {
      const a = x - 4.3 + i * 0.95;
      cyl(0.15, 0.11, 0.24, M.blue, a, 0.14, -6.55, 0, 0, 0, 14);
      for (let k = 0; k < 3; k++) cyl(0.006, 0.006, 0.85, M.paintWhite, a + Math.cos(k * 2.1) * 0.11, 0.62, -6.55 + Math.sin(k * 2.1) * 0.11, 0, 0, 0, 4);
      for (const y of [0.5, 0.8]) put(new THREE.TorusGeometry(0.115, 0.005, 4, 14), M.paintWhite, a, y, -6.55, HALF);
      for (let k = 0; k < 4; k++) { living.bush(a, 0.34 + k * 0.17, -6.55, 0.12, i * 3 + k); if (k % 2) put(new THREE.ConeGeometry(0.045, 0.05, 10), morning[(i + k) % 3], a + 0.06, 0.4 + k * 0.17, -6.67, HALF); }
    }
    solid(s.x + x, Z0 + 56 - 5.9, 0, 9.7, 1.6);
  }
  // 屋上の給水塔と柵、室外機、窓に貼った絵
  box(2.6, 1.8, 2, M.paintWhite, 12, 12.9, 1.6);
  for (const a of [10.9, 13.1]) for (const b of [0.8, 2.4]) box(0.14, 0.6, 0.14, galv, a, 11.8, b);
  for (const b of [1.2, 1.6]) bar([13.5, 11.5, b], [13.5, 13.8, b], 0.02, galv);
  for (let y = 11.7; y < 13.8; y += 0.3) bar([13.5, y, 1.2], [13.5, y, 1.6], 0.012, galv, 5);
  for (const y of [12, 12.4]) { box(37.6, 0.05, 0.05, galv, 0, y, 4.5); for (const e of [-1, 1]) box(17, 0.05, 0.05, galv, e * 10.3, y, -4.5); }
  for (let x = -18.8; x <= 18.9; x += 2.35) for (const b of [-4.5, 4.5]) if (b > 0 || Math.abs(x) > 1.8) box(0.05, 1, 0.05, galv, x, 11.95, b);
  for (const x of [-17, -6.5, 6.4, 16.9]) kit.outdoorUnit(x, 0.02, -4.75, Math.PI);
  const art = (i) => sign(`child-art${i}`, 0.36, 0.28, (g, w, h) => {
    const col = ['#d8402c', '#2c74c0', '#3a9a44', '#e8a820', '#8a4ab0'];
    g.fillStyle = '#fbf8ee'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#9ad0f0'; g.fillRect(16, 16, w - 32, h * 0.5);
    g.fillStyle = '#7ab84c'; g.fillRect(16, h * 0.55, w - 32, h * 0.4);
    g.fillStyle = col[i % 5]; g.beginPath();
    if (i % 2) g.arc(w * 0.3, h * 0.3, 56, 0, 7); else { g.moveTo(w * 0.2, h * 0.62); g.lineTo(w * 0.42, h * 0.25); g.lineTo(w * 0.64, h * 0.62); }
    g.fill();
    g.fillStyle = col[(i + 2) % 5]; g.beginPath(); g.arc(w * 0.72, h * 0.6, 42, 0, 7); g.fill(); g.fillRect(w * 0.69, h * 0.68, 26, 80);
  });
  for (let i = 0; i < 12; i++) plane(0.36, 0.28, art(i % 5), -17.95 + Math.floor(i / 2) * 2.5 + (i % 2) * 0.45, 1.6 + (i % 3) * 0.02, -4.56, 0, Math.PI, 0.03 * ((i % 3) - 1));
  // 体育館の扉と窓まわり
  at(s.x + s.w / 2 - 8, Z0 + 33, 0, gy);
  for (const e of [-1, 1]) {
    box(0.05, 2.5, 1.22, M.paintGreen, -5.65, 1.28, e * 0.63);
    box(0.03, 0.3, 0.06, M.metal, -5.69, 1.2, e * 0.12);
    box(0.02, 0.5, 0.8, M.window, -5.68, 2.05, e * 0.63);
  }
  box(1.6, 0.12, 3.4, M.concrete, -6.3, 2.95, 0);
  box(1.2, 0.16, 3, M.concrete, -6.2, 0.06, 0);
  for (let z = -6; z <= 6; z += 3) {
    box(0.1, 0.07, 2, M.paintWhite, -5.6, 4.43, z);
    box(0.16, 0.07, 2, M.concrete, -5.6, 3.17, z);
    for (const e of [-0.92, 0, 0.92]) box(0.1, 1.2, 0.06, M.paintWhite, -5.6, 3.8, z + e);
  }
  plane(1.5, 0.34, sign('taiikukan', 1.5, 0.34, (g, w, h) => { g.fillStyle = '#e8e4d4'; g.fillRect(0, 0, w, h); text(g, '体 育 館', w / 2, h / 2, 84, '#22303c'); }), -5.6, 3.22, 0, 0, -HALF, 0);

  // ---- 公園 ----
  at(-36, 159);
  const block = (x, z, r) => { const w = world(x, z); obstacles.push({ x: w.x, z: w.z, r }); };
  { // 水飲み場
    const x = -6.6, z = -7.4, f = lay(x, z);
    box(1.3, 0.24, 1.3, M.concrete, x, f + 0.04, z);
    cyl(0.2, 0.26, 0.82, M.stone, x, f + 0.55, z, 0, 0, 0, 18);
    cyl(0.32, 0.22, 0.14, M.concrete, x, f + 0.98, z, 0, 0, 0, 22);
    cyl(0.27, 0.27, 0.01, M.black, x, f + 1.052, z, 0, 0, 0, 20);
    put(new THREE.TorusGeometry(0.3, 0.035, 8, 24), M.concrete, x, f + 1.06, z, HALF);
    cyl(0.014, 0.014, 0.12, M.metal, x, f + 1.11, z);
    ball(0.028, M.metal, x, f + 1.18, z, 12);
    cyl(0.016, 0.016, 0.14, M.metal, x, f + 0.62, z + 0.28, HALF);
    cyl(0.013, 0.013, 0.07, M.metal, x, f + 0.585, z + 0.34);
    for (const r of [0, HALF]) box(0.07, 0.014, 0.014, M.blue, x, f + 0.67, z + 0.28, 0, r, 0);
    cyl(0.1, 0.1, 0.01, galv, x, f + 0.168, z + 0.42, 0, 0, 0, 16);
    block(x, z, 0.4);
    const n = world(x, z + 1.2);
    spots.push({ x: n.x, z: n.z, r: 1.3, label: '水を飲む', action: { item: '水', say: 'つめたくておいしい' } });
  }
  { // シーソー
    const x = 5, z = -3, g = lay(x, z), tilt = 0.21;
    for (const e of [-0.2, 0.2]) for (const a of [-0.3, 0.3]) bar([x + a, g, z + e], [x, g + 0.5, z + e], 0.035, M.red);
    cyl(0.04, 0.04, 0.55, M.metal, x, g + 0.5, z, HALF);
    box(3.4, 0.07, 0.26, M.wood, x, g + 0.55, z, 0, 0, tilt);
    for (const e of [-1, 1]) {
      box(0.34, 0.04, 0.28, M.blue, x + e * 1.42, g + 0.62 + e * 0.3, z, 0, 0, tilt);
      cyl(0.018, 0.018, 0.34, M.yellow, x + e * 1.05, g + 0.8 + e * 0.23, z, HALF);
      cyl(0.016, 0.016, 0.24, M.yellow, x + e * 1.05, g + 0.69 + e * 0.23, z);
      put(new THREE.TorusGeometry(0.2, 0.08, 8, 18, Math.PI), M.tyre, x + e * 1.6, g - 0.12, z, 0, HALF);
    }
    const w = world(x, z);
    solid(w.x, w.z, 0, 3.4, 0.4);
  }
  { // 藤棚とベンチ
    const x = 5, z = 7.2, g = lay(x, z) + 0.02, wisteria = [tone(0x9a86c8), tone(0xb7a6dc)];
    for (const a of [-1.8, 1.8]) for (const b of [-1.1, 1.1]) { box(0.16, 2.7, 0.16, hinoki, x + a, g + 1.1, z + b); block(x + a, z + b, 0.14); }
    for (const b of [-1.1, 1.1]) box(4.4, 0.14, 0.1, hinoki, x, g + 2.44, z + b);
    for (let i = 0; i < 9; i++) box(0.07, 0.08, 3, hinoki, x - 2 + i * 0.5, g + 2.55, z);
    for (let i = 0; i < 27; i++) living.bush(x - 2.1 + (i % 9) * 0.52, g + 2.66 + (i % 3) * 0.05, z - 1.2 + Math.floor(i / 9) * 1.15 + (i % 2) * 0.2, 0.36, i * 1.7);
    for (let i = 0; i < 12; i++) {
      const a = x - 1.9 + (i % 6) * 0.76, b = z - 0.7 + Math.floor(i / 6) * 1.3;
      for (let k = 0; k < 7; k++) ball(0.052 - k * 0.0055, wisteria[k % 2], a + Math.sin(k * 2.2) * 0.03, g + 2.42 - k * 0.075, b + Math.cos(k * 2.2) * 0.03, 6);
    }
    for (const b of [-0.55, 0.55]) {
      for (let k = 0; k < 3; k++) box(2.2, 0.05, 0.12, M.wood, x, g + 0.44, z + b - 0.14 + k * 0.14);
      for (const a of [-0.8, 0.8]) box(0.1, 0.5, 0.38, M.concrete, x + a, g + 0.18, z + b);
      const w = world(x, z + b);
      solid(w.x, w.z, 0, 2.2, 0.4);
    }
  }
  for (let i = 0; i < 4; i++) { // 低い鉄棒
    const z = -1.5 + i * 1.5, g = lay(-7.2, z);
    cyl(0.04, 0.04, 1.4, M.blue, -7.2, g + 0.6 + i * 0.05, z);
    if (i) cyl(0.017, 0.017, 1.5, M.metal, -7.2, g + 0.9 + i * 0.13, z - 0.75, HALF);
    block(-7.2, z, 0.12);
  }
  for (const x of [-1.7, 0, 1.7]) cyl(0.035, 0.035, 0.7, M.yellow, x, 0.33, -2.9); // ブランコの前の柵
  cyl(0.03, 0.03, 3.5, M.yellow, 0, 0.66, -2.9, 0, 0, HALF);
  { const w = world(0, -2.9); solid(w.x, w.z, 0, 3.5, 0.1); }
  for (let k = 0; k < 6; k++) box(1.1, 0.05, 0.12, galv, 3, 0.35 + k * 0.32, 0.4); // すべり台の段
  { // 砂場のおもちゃと砂山
    const x = -4, y = 0.2, z = 5.5;
    cyl(0.1, 0.075, 0.16, M.red, x + 0.8, y + 0.07, z + 0.4, 0, 0, 0, 16);
    put(new THREE.TorusGeometry(0.095, 0.006, 5, 16, Math.PI), M.white, x + 0.8, y + 0.15, z + 0.4);
    box(0.07, 0.012, 0.12, M.yellow, x + 0.45, y + 0.01, z + 0.62, 0.2, 0.6, 0);
    cyl(0.011, 0.011, 0.14, M.yellow, x + 0.39, y + 0.03, z + 0.52, HALF, 0.6, 0);
    for (const [a, b, r] of [[-0.6, -0.3, 0.32], [-0.2, -0.5, 0.22], [0.2, 0.2, 0.18]]) put(new THREE.ConeGeometry(r, r * 0.7, 14), M.thatch, x + a, y + r * 0.25, z + b);
    for (let k = 0; k < 3; k++) cyl(0.07, 0.09, 0.12, M.thatch, x - 1.3 + k * 0.26, y + 0.04, z + 0.6, 0, 0, 0, 14);
  }
  { // 石で囲んだ丸い花壇
    const x = 0, z = 2.6, g = lay(x, z);
    for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8; put(new THREE.DodecahedronGeometry(0.17, 0).scale(1, 0.8, 1), M.stone, x + Math.cos(a) * 0.95, g + 0.08, z + Math.sin(a) * 0.95, 0, i, 0); }
    cyl(0.9, 0.9, 0.16, M.soil, x, g + 0.06, z, 0, 0, 0, 20);
    for (let i = 0; i < 26; i++) { const r = Math.sqrt(i / 26) * 0.75, a = i * 2.4; living.bush(x + Math.cos(a) * r, g + 0.2, z + Math.sin(a) * r, 0.13, i); ball(0.04, [M.red, M.yellow, M.white, M.orange][i % 4], x + Math.cos(a) * r, g + 0.33, z + Math.sin(a) * r, 7); }
    block(x, z, 1.05);
  }
}
