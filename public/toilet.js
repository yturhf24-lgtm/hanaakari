// 公衆トイレ: 板張りとしっくいの小屋。中はタイル張りで、小便器、和式と洋式の個室、手洗い
import * as THREE from 'three';
import { height, canvasTexture } from './terrain.js';

// 場所と向き(道と建物を避けて選んである)。草が中に生えないよう vegetation.js でも使う
export const TOILETS = [[14, 214.5, 0], [16, 17.5, 0], [-30, 155, Math.PI / 2]];

export function createToilets(kit, spots, { sign, text }) {
  const { M, put, box, round, cyl, beam, plane, gable, at, world, solid } = kit;
  const HALF = Math.PI / 2;
  const tone = (hex) => { const m = new THREE.MeshStandardMaterial({ color: hex }); m.userData.tone = m.color; return m; };
  const chrome = M.metal, door = tone(0xb9c2bb), edge = tone(0x6d7672), rubber = tone(0x1c1d1f), soap = tone(0xe8d23c), pipe = tone(0x8c9091);

  // 白いタイル。band の色の帯が腰の高さに入る
  const tiles = (band, dirt) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.28, emissive: 0x34363a });
    m.map = canvasTexture(1024, (g, s) => { // 3m 四方で、タイルは 10cm
      const n = 30, d = s / n;
      g.fillStyle = '#8e8c84'; g.fillRect(0, 0, s, s);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const row = n - 1 - y, v = 226 + ((x * 37 + y * 91) % 17) - 8;
        g.fillStyle = row === 11 || row === 12 ? band : `rgb(${v},${v},${v - 6})`;
        g.fillRect(x * d + 1, y * d + 1, d - 2, d - 2);
        g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x * d + 1, y * d + 1, d - 2, 2);
      }
      for (let i = 0; i < 240; i++) { const x = (i * 197.3) % s, y = s - Math.abs(((i * 71.7) % 400) - 60); g.fillStyle = `rgba(${dirt},${0.04 + (i % 5) * 0.03})`; g.beginPath(); g.ellipse(x, y, 4 + (i % 9) * 3, 8 + (i % 7) * 6, 0, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(60,54,44,.5)'; g.lineWidth = 1; // 細いひび
      for (let i = 0; i < 5; i++) { let x = (i * 331) % s, y = (i * 517) % s; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += ((i * 7 + k * 13) % 30) - 12; y += 14; g.lineTo(x, y); } g.stroke(); }
    });
    m.userData.size = 3;
    return m;
  };
  const walls = { men: tiles('#6f9dbe', '96,84,58'), women: tiles('#d79aa2', '96,84,58') };
  const mosaic = new THREE.MeshStandardMaterial({ roughness: 0.45, emissive: 0x1c1e20 });
  mosaic.map = canvasTexture(1024, (g, s) => { // 小さな丸いモザイクタイル
    g.fillStyle = '#5d5b55'; g.fillRect(0, 0, s, s);
    const d = s / 40;
    for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) {
      const pick = (x * 13 + y * 29 + ((x * y) % 7)) % 11;
      g.fillStyle = pick < 6 ? '#a9b3b4' : pick < 9 ? '#7f95a0' : '#d3d4cc';
      g.beginPath(); g.arc((x + (y % 2 ? 0.5 : 0)) * d + d / 2, (y + 0.5) * d, d * 0.45, 0, 7); g.fill();
      if (y % 2 && x === 39) { g.beginPath(); g.arc(0, (y + 0.5) * d, d * 0.45, 0, 7); g.fill(); }
    }
    for (let i = 0; i < 70; i++) { const x = (i * 173) % s, y = (i * 389) % s, r = 30 + (i % 8) * 14, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(50,44,32,.22)'); q.addColorStop(1, 'rgba(50,44,32,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  });
  mosaic.userData.size = 1.2;
  const china = new THREE.MeshStandardMaterial({ color: 0xf1f1ec, roughness: 0.12, side: THREE.DoubleSide, emissive: 0x22231f });
  const frosted = new THREE.MeshStandardMaterial({ color: 0xb4bfbd, roughness: 0.5 });

  // 男女の印。人の形は、丸い頭と服の形で描く
  const picto = (kind) => sign(`wc-${kind}`, 0.4, 0.5, (g, w, h) => {
    const color = { men: '#1d57a6', women: '#c62f42', all: '#1f6b4c' }[kind];
    g.fillStyle = '#f3f2ea'; g.fillRect(0, 0, w, h);
    g.fillStyle = color; g.beginPath(); g.roundRect(w * 0.06, h * 0.05, w * 0.88, h * 0.7, w * 0.06); g.fill();
    g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
    const man = (x, k) => { g.beginPath(); g.arc(x, h * 0.16, h * 0.045 * k, 0, 7); g.fill(); g.beginPath(); g.roundRect(x - w * 0.1 * k, h * 0.22, w * 0.2 * k, h * 0.22, w * 0.05); g.fill(); g.lineWidth = w * 0.075 * k; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * w * 0.045 * k, h * 0.42); g.lineTo(x + s * w * 0.045 * k, h * 0.67); g.stroke(); } };
    const woman = (x, k) => { g.beginPath(); g.arc(x, h * 0.16, h * 0.045 * k, 0, 7); g.fill(); g.beginPath(); g.moveTo(x, h * 0.21); g.lineTo(x + w * 0.16 * k, h * 0.52); g.lineTo(x - w * 0.16 * k, h * 0.52); g.closePath(); g.fill(); g.lineWidth = w * 0.06 * k; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * w * 0.045 * k, h * 0.5); g.lineTo(x + s * w * 0.045 * k, h * 0.67); g.stroke(); } };
    if (kind === 'men') man(w / 2, 1.25);
    else if (kind === 'women') woman(w / 2, 1.25);
    else { // 車いす
      g.beginPath(); g.arc(w * 0.44, h * 0.15, h * 0.042, 0, 7); g.fill();
      g.lineWidth = w * 0.065; g.beginPath(); g.moveTo(w * 0.45, h * 0.23); g.lineTo(w * 0.47, h * 0.42); g.lineTo(w * 0.64, h * 0.43); g.lineTo(w * 0.72, h * 0.6); g.lineTo(w * 0.79, h * 0.58); g.stroke();
      g.beginPath(); g.moveTo(w * 0.46, h * 0.31); g.lineTo(w * 0.61, h * 0.31); g.stroke();
      g.beginPath(); g.arc(w * 0.46, h * 0.5, w * 0.2, -0.1, 3.9); g.stroke();
    }
    text(g, { men: '男 子', women: '女 子', all: '多目的' }[kind], w / 2, h * 0.87, h * 0.15, color);
    for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(110,66,34,.35)'; g.beginPath(); g.ellipse((i * 211) % w, i % 2 ? 3 : h - 4, 2 + (i % 4), 3 + (i % 6), 0, 0, 7); g.fill(); }
  });
  const paper = (key, lines, bg, ink) => sign(`wc-p-${key}`, 0.3, 0.21, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = ink; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
    lines.forEach((t, i) => text(g, t, w / 2, h * ((i + 0.75) / (lines.length + 0.5)), Math.min(h / (lines.length + 1), (w * 0.86) / t.length), ink));
  });

  for (const [x, z, turn] of TOILETS) {
    const base = height(x, z);
    at(x, z, turn);
    const wall = (lx, lz, w, d) => { const p = world(lx, lz); solid(p.x, p.z, turn, w, d); };
    // 壁などに付ける物: その場所を基準にし、ry の向きを手前(+z)にして描く
    const facing = (lx, lz, ry, draw) => { const p = world(lx, lz); at(p.x, p.z, turn + ry, base); draw(); at(x, z, turn); };

    // ---- 土台と床 ----
    box(7.6, 0.8, 4.4, M.concrete, 0, -0.36, 0);
    for (const s of [-1, 1]) {
      box(2.1, 0.02, 3.6, mosaic, s * 2.35, 0.045, -0.03);
      box(1.7, 0.06, 1, M.concrete, s * 2.35, 0.015, 2.62);
      cyl(0.065, 0.065, 0.006, chrome, s * 2.1, 0.058, 0.3, 0, 0, 0, 18);
      for (let k = -2; k <= 2; k++) box(0.09, 0.003, 0.008, rubber, s * 2.1, 0.0625, 0.3 + k * 0.018);
    }
    // ---- 壁: 腰までコンクリート、下見板、しっくい、見える柱 ----
    const panel = (px, pz, w, d) => {
      box(w, 0.5, d, M.concrete, px, 0.25, pz);
      box(w - 0.02, 1.35, d - 0.02, M.shitami, px, 1.17, pz);
      box(w - 0.03, 0.9, d - 0.03, M.plaster, px, 2.28, pz);
      box(w + 0.02, 0.07, d + 0.02, M.wood, px, 1.87, pz);
      box(w + 0.02, 0.05, d + 0.03, M.wood, px, 0.52, pz);
      wall(px, pz, w, d);
    };
    const post = (px, pz) => box(0.13, 2.4, 0.13, M.wood, px, 1.5, pz);
    panel(0, -1.95, 7.2, 0.16);
    for (const s of [-1, 1]) {
      panel(s * 3.52, 0, 0.16, 3.9);
      panel(s * 3.2, 1.87, 0.6, 0.16);
      panel(s * 1.5, 1.87, 0.6, 0.16);
      box(1.1, 0.4, 0.16, M.plaster, s * 2.35, 2.5, 1.87); // 入り口の上
      for (const e of [-1, 1]) box(0.09, 2.3, 0.2, M.wood, s * 2.35 + e * 0.56, 1.15, 1.87);
      box(1.2, 0.09, 0.2, M.wood, s * 2.35, 2.3, 1.87);
      for (const pz of [-1.95, 1.9]) post(s * 3.55, pz);
      post(s * 1.2, 1.9); post(s * 1.2, -1.97);
      box(0.1, 2.05, 1.05, M.shitami, s * 1.62, 1.07, 2.45); // 入り口のわきの目かくし
      box(0.14, 0.07, 1.1, M.wood, s * 1.62, 2.11, 2.45);
      box(0.12, 2.15, 0.12, M.wood, s * 1.62, 1.08, 2.98);
      wall(s * 1.62, 2.45, 0.12, 1.1);
      // ---- 中のタイル壁と天井 ----
      const tile = s < 0 ? walls.men : walls.women;
      box(0.02, 2.65, 3.76, tile, s * 3.43, 1.35, -0.03);
      box(0.02, 2.65, 3.76, tile, s * 1.29, 1.35, -0.03);
      box(2.14, 2.65, 0.02, tile, s * 2.36, 1.35, -1.86);
      for (const [px, w] of [[3.18, 0.5], [1.52, 0.46]]) box(w, 2.65, 0.02, tile, s * px, 1.35, 1.78);
      box(0.12, 2.7, 3.8, M.plaster, s * 1.22, 1.35, 0);
      wall(s * 1.22, 0, 0.16, 3.8);
      box(2.2, 0.04, 3.8, M.wood, s * 2.35, 2.68, 0);
      // 蛍光灯
      box(0.16, 0.07, 1.26, M.white, s * 2.35, 2.62, 0.5);
      cyl(0.016, 0.016, 1.2, M.glow, s * 2.35, 2.565, 0.5, HALF, 0, 0, 10);
      // 高い所のルーバー窓
      for (const lz of [-1.1, 0.75]) facing(s * 3.6, lz, s * HALF, () => {
        box(0.86, 0.5, 0.03, rubber, 0, 2.28, 0.005);
        for (let k = 0; k < 6; k++) box(0.78, 0.085, 0.008, frosted, 0, 2.09 + k * 0.076, 0.035, -0.6);
        for (const e of [-1, 1]) { box(0.05, 0.54, 0.09, pipe, e * 0.42, 2.28, 0.03); box(0.9, 0.045, 0.09, pipe, 0, 2.28 + e * 0.26, 0.03); }
      });
    }
    // ---- まん中の多目的トイレ: つり戸 ----
    box(2.3, 2.7, 0.1, M.plaster, 0, 1.35, 1.86);
    box(2.3, 0.5, 0.12, M.concrete, 0, 0.25, 1.87);
    wall(0, 1.86, 2.4, 0.16);
    round(1.16, 2.12, 0.05, 0.012, door, -0.16, 1.1, 1.96);
    box(2.06, 0.13, 0.12, chrome, 0.1, 2.22, 1.96);
    box(0.2, 0.9, 0.012, frosted, -0.5, 1.45, 1.984);
    cyl(0.016, 0.016, 0.55, chrome, 0.28, 1.05, 2.03, 0, 0, 0, 12);
    for (const y of [0.83, 1.27]) cyl(0.011, 0.011, 0.06, chrome, 0.28, y, 2, HALF, 0, 0, 8);
    box(1.14, 0.24, 0.006, chrome, -0.16, 0.2, 1.988); // 足もとの金物
    round(0.12, 0.17, 0.03, 0.01, M.white, 0.72, 1.12, 1.925); // 開閉ボタン
    cyl(0.032, 0.032, 0.012, M.green, 0.72, 1.12, 1.945, HALF, 0, 0, 18);
    plane(0.36, 0.45, picto('all'), 0.74, 1.62, 1.925);
    box(0.38, 0.47, 0.012, edge, 0.74, 1.62, 1.917);

    // ---- 部品 ----
    const urinal = () => { // 壁掛けの小便器。半円のおおい、受け、押しボタン
      put(new THREE.CylinderGeometry(0.165, 0.175, 0.72, 20, 1, true, HALF, Math.PI).scale(1, 1, 1.35), china, 0, 0.86, 0.26);
      for (const e of [-1, 1]) { round(0.045, 0.74, 0.27, 0.02, china, e * 0.178, 0.86, 0.14); }
      put(new THREE.SphereGeometry(0.2, 20, 8, 0, 7, HALF, HALF).scale(1, 0.75, 1.15), china, 0, 0.52, 0.2);
      put(new THREE.TorusGeometry(0.188, 0.018, 8, 24).rotateX(HALF).scale(1, 1, 1.15), china, 0, 0.52, 0.2);
      cyl(0.175, 0.175, 0.01, china, 0, 0.47, 0.2, 0, 0, 0, 20);
      cyl(0.03, 0.03, 0.006, chrome, 0, 0.478, 0.2, 0, 0, 0, 14);
      round(0.4, 0.05, 0.28, 0.02, china, 0, 1.24, 0.14);
      cyl(0.014, 0.014, 0.22, chrome, 0, 1.36, 0.08, 0, 0, 0, 10);
      cyl(0.034, 0.034, 0.07, chrome, 0, 1.46, 0.05, HALF, 0, 0, 16);
      cyl(0.022, 0.022, 0.02, chrome, 0, 1.46, 0.095, HALF, 0, 0, 14);
      beam([0, 0.38, 0.16], [0, 0.3, 0.02], 0.026, chrome, 10);
    };
    const roll = (px, py, pz) => { box(0.15, 0.015, 0.12, chrome, px, py + 0.07, pz, -0.2); cyl(0.055, 0.055, 0.105, M.white, px, py, pz, 0, 0, HALF, 20); cyl(0.02, 0.02, 0.107, M.straw, px, py, pz, 0, 0, HALF, 12); plane(0.1, 0.1, M.white, px, py - 0.07, pz + 0.054); };
    const squat = () => { // 和式: 床にうまった細長い便器と、前のきんかくし。+z が入り口
      const oval = new THREE.Shape().absellipse(0, 0, 0.15, 0.33, 0, Math.PI * 2), hole = new THREE.Path().absellipse(0, 0, 0.105, 0.28, 0, Math.PI * 2);
      oval.holes.push(hole);
      put(new THREE.ExtrudeGeometry(oval, { depth: 0.035, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 18 }).rotateX(-HALF), china, 0, 0.055, 0);
      put(new THREE.CircleGeometry(0.28, 24).scale(0.38, 1, 1).rotateX(-HALF), china, 0, 0.066, 0);
      put(new THREE.CircleGeometry(0.06, 18).scale(1, 1.3, 1).rotateX(-HALF), rubber, 0, 0.069, -0.16);
      put(new THREE.SphereGeometry(0.155, 18, 10, Math.PI, Math.PI, 0, HALF).scale(1, 1.35, 0.95), china, 0, 0.09, -0.2);
      cyl(0.013, 0.013, 0.75, chrome, 0.22, 0.45, -0.5, 0, 0, 0, 10);
      cyl(0.013, 0.013, 0.26, chrome, 0.1, 0.08, -0.46, 0, 0, HALF, 10);
      round(0.035, 0.05, 0.1, 0.01, chrome, 0.22, 0.85, -0.46);
      beam([0.22, 0.86, -0.42], [0.22, 0.83, -0.3], 0.01, chrome, 8);
      round(0.03, 0.03, 0.5, 0.01, chrome, -0.43, 0.75, -0.05);
      roll(0.36, 0.62, -0.1);
    };
    const western = () => { // 洋式: 便座、ふた、タンク、手洗い付き
      put(new THREE.LatheGeometry([[0.11, 0.05], [0.13, 0.1], [0.12, 0.2], [0.17, 0.34], [0.19, 0.4], [0.13, 0.41], [0.1, 0.33], [0.001, 0.24]].map(([r, y]) => new THREE.Vector2(r, y)), 24).scale(1, 1, 1.28), china, 0, 0, -0.1);
      put(new THREE.TorusGeometry(0.155, 0.034, 8, 26).scale(1, 1.3, 0.55), china, 0, 0.43, -0.09, HALF);
      round(0.36, 0.42, 0.04, 0.018, china, 0, 0.65, -0.38, -0.12);
      round(0.42, 0.36, 0.17, 0.03, china, 0, 0.66, -0.5);
      round(0.44, 0.035, 0.19, 0.012, china, 0, 0.855, -0.5);
      cyl(0.011, 0.011, 0.12, chrome, 0, 0.93, -0.55, 0, 0, 0, 10);
      beam([0, 0.985, -0.55], [0, 0.97, -0.46], 0.011, chrome, 8);
      round(0.055, 0.02, 0.03, 0.006, chrome, 0.17, 0.75, -0.405);
      roll(0.36, 0.68, -0.05);
    };
    // 個室の仕切りと戸。w は幅、open は戸のあき具合
    const stall = (cx, w, z0, open, fixture, full) => {
      const dz = z0 + 1.32, hinge = cx - w / 2 + 0.06, dw = w - 0.28;
      for (const e of [-1, 1]) { box(0.12, 1.95, 0.04, door, cx + e * (w / 2 - 0.04), 1.1, dz); }
      const p = [hinge + (Math.cos(open) * dw) / 2 + 0.04, dz - (Math.sin(open) * dw) / 2];
      box(dw, 1.85, 0.035, door, p[0], 1.1, p[1], 0, open, 0);
      const k = [hinge + Math.cos(open) * (dw - 0.07) + 0.04, dz - Math.sin(open) * (dw - 0.07)];
      box(0.07, 0.05, 0.06, chrome, k[0], 1.05, k[1], 0, open, 0);
      cyl(0.018, 0.018, 0.064, open ? M.blue : M.red, k[0], 1.1, k[1], HALF, 0, 0, 12); // 空きは青、使用中は赤
      for (const y of [0.35, 1.85]) cyl(0.013, 0.013, 0.08, chrome, hinge + 0.035, y, dz + 0.02, 0, 0, 0, 8);
      box(w, 0.04, 0.06, edge, cx, 2.09, dz);
      facing(cx, z0 + 0.66, 0, fixture);
      if (!open) wall(cx, dz, w, 0.08);
      else if (full) { wall(cx - w / 2 + 0.05, dz - 0.35, 0.1, 0.7); wall(cx, z0 + 0.3, w - 0.2, 0.5); }
    };
    const divider = (px, z0) => { box(0.035, 1.95, 1.32, door, px, 1.1, z0 + 0.66); for (const pz of [0.1, 1.2]) cyl(0.014, 0.014, 0.12, chrome, px, 0.1, z0 + pz); wall(px, z0 + 0.66, 0.06, 1.32); };
    const basin = () => { // 手洗い: 陶器の器、蛇口、鏡、ネットに入った石けん
      put(new THREE.LatheGeometry([[0.001, 0.02], [0.1, 0.03], [0.19, 0.1], [0.23, 0.17], [0.245, 0.17], [0.23, 0.12], [0.16, 0.02], [0.06, -0.03]].map(([r, y]) => new THREE.Vector2(r, y)), 28).scale(1, 1, 0.82), china, 0, 0.7, 0.21);
      round(0.5, 0.2, 0.07, 0.02, china, 0, 0.82, 0.035);
      cyl(0.02, 0.02, 0.005, chrome, 0, 0.728, 0.21, 0, 0, 0, 14);
      cyl(0.016, 0.018, 0.1, chrome, 0, 0.97, 0.05, 0, 0, 0, 12);
      beam([0, 1.01, 0.05], [0, 1, 0.17], 0.012, chrome, 10);
      cyl(0.012, 0.012, 0.035, chrome, 0, 0.985, 0.17, 0, 0, 0, 10);
      for (const a of [0, HALF]) box(0.075, 0.012, 0.014, chrome, 0, 1.035, 0.05, 0, a, 0);
      cyl(0.02, 0.02, 0.45, chrome, 0, 0.46, 0.17, 0, 0, 0, 10);
      put(new THREE.TorusGeometry(0.06, 0.02, 8, 14, Math.PI), chrome, 0.06, 0.28, 0.17, Math.PI);
      beam([0.12, 0.28, 0.17], [0.12, 0.35, 0.01], 0.02, chrome, 10);
      box(0.5, 0.66, 0.012, M.glass, 0, 1.52, 0.012);
      for (const e of [-1, 1]) { box(0.014, 0.68, 0.02, chrome, e * 0.25, 1.52, 0.013); box(0.5, 0.014, 0.02, chrome, 0, 1.52 + e * 0.335, 0.013); }
      cyl(0.0025, 0.0025, 0.16, M.orange, 0.07, 0.94, 0.06, 0, 0, 0, 4);
      put(new THREE.SphereGeometry(0.036, 12, 8).scale(0.85, 1.2, 0.85), soap, 0.07, 0.83, 0.08);
      plane(0.22, 0.15, paper('wash', ['手を洗いましょう', '水は大切に'], '#fffdf2', '#1c5a9a'), 0.42, 1.5, 0.014);
    };

    // ---- 男子 ----
    for (const pz of [-1.35, -0.6]) facing(-3.42, pz, HALF, urinal);
    for (const pz of [-0.98, -0.22]) { box(0.36, 0.9, 0.03, door, -3.24, 1.05, pz); }
    wall(-3.28, -0.95, 0.35, 1.6);
    plane(0.3, 0.21, paper('step', ['もう一歩', '前へお進みください'], '#fdf7d8', '#7a2a1c'), -3.415, 1.75, -0.97, 0, HALF, 0);
    divider(-2.36, -1.84);
    stall(-1.82, 1.06, -1.84, 1.25, squat, true);
    facing(-3.42, 0.85, HALF, basin);
    wall(-3.22, 0.85, 0.4, 0.5);
    // ---- 女子 ----
    divider(2.36, -1.84);
    stall(1.83, 1.05, -1.84, 0, squat);
    stall(2.89, 1.05, -1.84, 1.25, western, true);
    facing(3.42, 0.85, -HALF, basin);
    wall(3.22, 0.85, 0.4, 0.5);
    for (const s of [-1, 1]) { // そうじ道具、貼り紙
      plane(0.3, 0.21, paper('clean', ['いつもきれいに', 'ご利用いただき', 'ありがとうございます'], '#eef6ea', '#24603c'), s * 1.305, 1.55, 0.35, 0, s * HALF, 0);
      const cx = s * 1.5, cz = 1.45;
      cyl(0.13, 0.1, 0.25, M.blue, cx, 0.18, cz, 0, 0, 0, 20);
      beam([cx, 0.2, cz], [cx - s * 0.12, 1.4, cz + 0.2], 0.012, M.straw, 8);
      for (let k = 0; k < 9; k++) beam([cx, 0.36, cz], [cx + Math.cos(k * 0.7) * 0.08, 0.14, cz + Math.sin(k * 0.7) * 0.08], 0.012, M.white, 5);
    }

    // ---- 屋根、換気の煙突、雨どい ----
    gable(8.3, 5.2, 1.15, 2.78, M.tile, M.shitami, 0.18, 0.6);
    cyl(0.06, 0.06, 3.5, pipe, 0.7, 2, -2.12, 0, 0, 0, 14);
    cyl(0.1, 0.1, 0.16, pipe, 0.7, 3.8, -2.12, 0, 0, 0, 16);
    cyl(0.12, 0.05, 0.06, pipe, 0.7, 3.91, -2.12, 0, 0, 0, 16);
    for (const s of [-1, 1]) { cyl(0.035, 0.035, 2.55, pipe, s * 3.68, 1.3, 1.98, 0, 0, 0, 10); beam([s * 3.68, 2.56, 1.98], [s * 3.68, 2.72, 2.78], 0.032, pipe, 8); }
    // ---- 看板: 木の板に白い字、男女の印 ----
    round(1.9, 0.36, 0.05, 0.01, M.wood, 0, 2.5, 1.95);
    plane(1.8, 0.3, sign('wc-name', 1.8, 0.3, (g, w, h) => {
      g.fillStyle = '#4b3523'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${i % 2 ? '120,88,58' : '30,20,12'},.18)`; g.fillRect(0, (i * 37) % h, w, 1 + (i % 3)); }
      text(g, '公 衆 便 所', w * 0.42, h * 0.53, h * 0.62, '#efe8d4'); text(g, '花灯り村', w * 0.86, h * 0.55, h * 0.27, '#efe8d4');
    }, { glow: 0.03, night: 0.2, px: 1024 }), 0, 2.5, 1.977);
    for (const s of [-1, 1]) facing(s * 3.2, 1.96, 0, () => { box(0.4, 0.5, 0.014, edge, 0, 1.62, 0.006); plane(0.38, 0.475, picto(s < 0 ? 'men' : 'women'), 0, 1.62, 0.015); });
    for (const s of [-1, 1]) { round(0.14, 0.2, 0.12, 0.02, M.lamp, s * 2.35, 2.48, 2.0); box(0.17, 0.02, 0.16, rubber, s * 2.35, 2.59, 2.02); }

    // ---- 外の水飲み場: 石を張った台、丸い器、上向きの蛇口 ----
    box(0.95, 0.12, 0.95, M.concrete, 4.45, -0.01, 1.3);
    box(0.46, 0.78, 0.46, M.stone, 4.45, 0.42, 1.3);
    round(0.62, 0.11, 0.62, 0.03, M.concrete, 4.45, 0.85, 1.3);
    put(new THREE.CircleGeometry(0.2, 24).rotateX(-HALF), chrome, 4.45, 0.908, 1.3);
    put(new THREE.TorusGeometry(0.21, 0.014, 6, 26).rotateX(HALF), M.concrete, 4.45, 0.91, 1.3);
    cyl(0.013, 0.016, 0.1, chrome, 4.45, 0.95, 1.12, 0, 0, 0, 12);
    put(new THREE.SphereGeometry(0.02, 12, 8), chrome, 4.45, 1.01, 1.13);
    for (const a of [0, HALF]) box(0.07, 0.01, 0.012, chrome, 4.61, 0.95, 1.15, 0, a, 0);
    cyl(0.01, 0.01, 0.06, chrome, 4.61, 0.92, 1.15, 0, 0, 0, 8);
    cyl(0.012, 0.012, 0.1, chrome, 4.45, 0.55, 1.57, HALF, 0, 0, 8); // 横の蛇口
    cyl(0.011, 0.011, 0.06, chrome, 4.45, 0.525, 1.61, 0, 0, 0, 8);
    const tap = world(4.45, 1.3);
    kit.obstacles.push({ x: tap.x, z: tap.z, r: 0.36 });
    for (const [lx, lz, label, say] of [[-2.35, 0.2, 'トイレを使う', 'すっきり！'], [2.35, 0.2, 'トイレを使う', 'すっきり！'], [4.45, 2.1, '水を飲む', 'つめたくておいしい']]) {
      const p = world(lx, lz);
      spots.push({ x: p.x, z: p.z, r: 1.1, label, action: { say } });
    }
  }
}
