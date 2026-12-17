// 踏切(遮断機はなく、警報機が鳴る): 踏切板、坂の舗装、警報機、方向の矢印、非常ボタン、制御箱
import * as THREE from 'three';
import { RAIL_Z, paving } from './terrain.js';

export const CROSSING_X = 36;
export function createCrossing(scene, kit, props) {
  const { M, box, round, cyl, plane, put, beam, at, solid, obstacles } = kit;
  const HALF = Math.PI / 2, { sign, text } = props;
  const tone = (hex) => { const m = new THREE.MeshStandardMaterial({ color: hex }); m.userData.tone = m.color; return m; };
  const amber = tone(0xe0a51c), coal = tone(0x1c1c1e), galv = tone(0xb9bdbb), steel = tone(0x75685c), rubber = tone(0x2a2a2b), timber = M.sugi;
  at(CROSSING_X, RAIL_Z, 0, 0);

  // ---- 踏切板: ゴムでふちどったコンクリート板。車輪の通る溝をあける ----
  box(4.2, 0.16, 4.7, M.ballast, 0, 0.3, 0);
  const slab = (z0, z1) => {
    const d = z1 - z0, z = (z0 + z1) / 2;
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.84;
      round(0.832, 0.15, d, 0.012, M.concrete, x, 0.455, z);
      for (const e of [-1, 1]) box(0.832, 0.02, 0.03, steel, x, 0.523, z + e * (d / 2 - 0.016)); // 角の鉄
      for (const dx of [-0.3, 0.3]) for (const dz of [-1, 1]) if (d > 0.6) cyl(0.02, 0.02, 0.006, coal, x + dx, 0.5305, z + dz * (d / 2 - 0.14), 0, 0, 0, 8); // つり穴
    }
  };
  slab(-0.5, 0.5);
  for (const s of [-1, 1]) {
    slab(...(s > 0 ? [0.715, 1.52] : [-1.52, -0.715]));
    slab(...(s > 0 ? [1.535, 2.34] : [-2.34, -1.535]));
    box(4.2, 0.1, 0.05, rubber, 0, 0.47, s * 0.69);
    box(4.2, 0.07, 0.02, steel, 0, 0.49, s * 0.512); // ガードレール(護輪軌条)
  }

  // ---- 坂の舗装 ----
  const paint = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -6 });
  const white = paint(0xc9c8bf), yellowLine = paint(0xc8921e);
  const RISE = 0.47, RUN = 3.55, slope = Math.atan(RISE / RUN), LEN = Math.hypot(RISE, RUN);
  for (const s of [-1, 1]) {
    const top = new THREE.PlaneGeometry(4.16, LEN, 4, 8).rotateX(-HALF), uv = top.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.12 + uv.getX(i) * 0.76, uv.getY(i) * 0.93);
    put(top, paving.street, 0, 0.295, s * (2.35 + RUN / 2), s * slope);
    for (const e of [-1, 1]) {
      const side = new THREE.Shape([new THREE.Vector2(2.35, -0.1), new THREE.Vector2(5.95, -0.1), new THREE.Vector2(5.95, 0.07), new THREE.Vector2(2.35, 0.545)]);
      put(new THREE.ExtrudeGeometry(side, { depth: 0.12, bevelEnabled: false }).rotateY(s > 0 ? -HALF : HALF), M.concrete, e * 2.12 + s * 0.06, 0, 0);
      plane(0.07, LEN * 0.98, white, e * 1.62, 0.299, s * (2.35 + RUN / 2), -HALF + s * slope);
    }
    plane(3.3, 0.34, white, 0, 0.125, s * 6.75, -HALF); // 停止線
    const word = sign('tomare-road', 1.5, 2.6, (g, w, h) => {
      ['止', 'ま', 'れ'].forEach((c, i) => { g.save(); g.translate(w / 2, h * (0.18 + i * 0.32)); g.scale(1, 1.1); text(g, c, 0, 0, w * 0.62, '#d0cfc6'); g.restore(); });
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 800; i++) { g.fillStyle = `rgba(0,0,0,${0.2 + ((i * 37) % 60) / 100})`; g.beginPath(); g.arc((i * 791.3) % w, (i * 517.7) % h, 1 + (i % 4), 0, 7); g.fill(); }
      g.globalCompositeOperation = 'source-over';
    }, { glow: 0, night: 0, cut: true });
    word.polygonOffset = true; word.polygonOffsetFactor = -6;
    plane(1.5, 2.6, word, 0, 0.125, s * 8.5, -HALF, 0, s > 0 ? 0 : Math.PI);
  }
  for (const e of [-1, 1]) for (const [z, d] of [[0, 1], [1.53, 1.6], [-1.53, 1.6]]) plane(0.1, d, yellowLine, e * 1.92, 0.5335, z, -HALF);

  // ---- 線路に入らせない、とがった木の列と柵 ----
  const fin = new THREE.Shape([new THREE.Vector2(-0.07, 0), new THREE.Vector2(0.07, 0), new THREE.Vector2(0, 0.12)]);
  const keepOut = sign('keep-out', 0.62, 0.42, (g, w, h) => {
    g.fillStyle = '#f5f2e8'; g.fillRect(0, 0, w, h); g.fillStyle = '#c4241c'; g.fillRect(0, 0, w, h * 0.3);
    text(g, '立入禁止', w / 2, h * 0.155, h * 0.2, '#fff'); text(g, '線路に入ると', w / 2, h * 0.5, h * 0.145); text(g, '罰せられます', w / 2, h * 0.7, h * 0.145); text(g, '花灯り線 保線区', w / 2, h * 0.89, h * 0.09, '#444');
    for (let i = 0; i < 24; i++) { g.fillStyle = 'rgba(120,66,32,.4)'; g.beginPath(); g.ellipse((i * 211) % w, i % 2 ? 4 : h - 5, 2 + (i % 5), 3 + (i % 7), 0, 0, 7); g.fill(); }
  });
  for (const e of [-1, 1]) {
    for (let i = 0; i < 8; i++) for (const [z0, d] of [[-0.46, 0.92], [0.74, 1.1], [-1.84, 1.1]]) put(new THREE.ExtrudeGeometry(fin, { depth: d, bevelEnabled: false }), timber, e * (2.26 + i * 0.16), 0.37, z0);
    for (const s of [-1, 1]) { // 黄色と黒のパイプ柵。低いU字の形を2つ
      const x = e * 2.5;
      for (const z of [3.1, 4.9]) {
        for (const dz of [-0.75, 0.75]) { cyl(0.03, 0.03, 0.95, amber, x, 0.42, s * (z + dz), 0, 0, 0, 12); for (const y of [0.3, 0.66]) cyl(0.0315, 0.0315, 0.12, coal, x, y, s * (z + dz), 0, 0, 0, 12); cyl(0.06, 0.07, 0.07, M.concrete, x, 0.02, s * (z + dz)); }
        for (const y of [0.9, 0.5]) { cyl(0.03, 0.03, 1.5, amber, x, y, s * z, HALF, 0, 0, 12); for (const dz of [-0.45, 0, 0.45]) cyl(0.0315, 0.0315, 0.13, coal, x, y, s * z + dz, HALF, 0, 0, 12); }
      }
      solid(CROSSING_X + x, RAIL_Z + s * 4, 0, 0.16, 3.5);
    }
    cyl(0.025, 0.025, 1.4, galv, e * 2.9, 0.75, -e * 2.55);
    plane(0.62, 0.42, keepOut, e * 2.9, 1.28, -e * 2.518, 0, e > 0 ? Math.PI : 0, 0);
    box(0.63, 0.43, 0.012, galv, e * 2.9, 1.28, -e * 2.51);
    solid(CROSSING_X + e * 2.2, RAIL_Z, 0, 0.2, 5.4);
  }

  // ---- 警報機 ----
  const glowing = (color, off) => new THREE.MeshStandardMaterial({ color: off, emissive: color, emissiveIntensity: 0, roughness: 0.25 });
  const lamps = [glowing(0xff2412, 0x4a0f0c), glowing(0xff2412, 0x4a0f0c)], arrows = [glowing(0xff3a18, 0x2a1210), glowing(0xff3a18, 0x2a1210)];
  const buck = sign('crossbuck', 1.3, 0.2, (g, w, h) => {
    g.fillStyle = '#edb41c'; g.fillRect(0, 0, w, h); g.fillStyle = '#18181a';
    for (let x = -h * 0.6; x < w; x += h * 1.75) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h * 0.9, 0); g.lineTo(x + h * 1.75, 0); g.lineTo(x + h * 0.85, h); g.fill(); }
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(110,64,30,${0.12 + (i % 5) * 0.06})`; g.beginPath(); g.ellipse((i * 137) % w, (i * 71) % h, 1 + (i % 4), 2 + (i % 6), 0, 0, 7); g.fill(); }
  });
  const hood = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.55, side: THREE.DoubleSide });
  const arrowShape = new THREE.Shape([[-0.13, 0.028], [0.03, 0.028], [0.03, 0.075], [0.14, 0], [0.03, -0.075], [0.03, -0.028], [-0.13, -0.028]].map((p) => new THREE.Vector2(...p)));
  const board = (str, w, h, x, y, z, ry, bg = '#f4efe0', ink = '#1c1c1c') => {
    box(w + 0.01, h + 0.01, 0.014, galv, x - Math.sin(ry) * 0.011, y, z - Math.cos(ry) * 0.011, 0, ry, 0);
    plane(w, h, sign(`b-${str}`, w, h, (g, cw, ch) => { g.fillStyle = bg; g.fillRect(0, 0, cw, ch); text(g, str, cw / 2, ch * 0.53, Math.min(ch * 0.66, (cw * 0.9) / str.length), ink); }), x, y, z, 0, ry, 0);
  };
  for (const side of [-1, 1]) {
    const px = side * 2.95, pz = side * 3.35, out = side > 0 ? 0 : Math.PI; // 道の左がわ。out は来る車の方
    round(0.62, 0.36, 0.62, 0.03, M.concrete, px, 0.1, pz);
    box(0.26, 0.02, 0.26, galv, px, 0.29, pz);
    for (const a of [-0.09, 0.09]) for (const b of [-0.09, 0.09]) cyl(0.014, 0.014, 0.05, steel, px + a, 0.31, pz + b, 0, 0, 0, 6);
    for (let i = 0; i < 13; i++) cyl(0.062, 0.062, 0.3, i % 2 ? coal : amber, px, 0.45 + i * 0.3, pz, 0, 0, 0, 18);
    // いちばん上: 音を出すスピーカー。下向きのらっぱ
    cyl(0.07, 0.07, 0.06, coal, px, 4.23, pz, 0, 0, 0, 18);
    put(new THREE.LatheGeometry([[0.03, 0.2], [0.05, 0.12], [0.09, 0.05], [0.16, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 20), hood, px, 4.28, pz);
    cyl(0.055, 0.055, 0.1, coal, px, 4.5, pz, 0, 0, 0, 14);
    // ×の板。柱の前と後ろに1枚ずつ
    for (const a of [0.7, -0.7]) {
      const z = pz + side * (a > 0 ? 0.085 : 0.108);
      box(1.3, 0.2, 0.014, coal, px, 3.72, z, 0, 0, a);
      for (const f of [-1, 1]) plane(1.3, 0.2, buck, px, 3.72, z + f * 0.0078, 0, f < 0 ? Math.PI : 0, f < 0 ? -a : a);
    }
    for (const y of [3.64, 3.8]) box(0.15, 0.03, 0.16, galv, px, y, pz);
    // 警報灯: 横にのびた腕、丸い背板、ひさし。前と後ろの両方
    for (const y of [2.95]) { cyl(0.028, 0.028, 0.7, coal, px, y, pz, 0, 0, HALF, 12); cyl(0.085, 0.085, 0.12, coal, px, y, pz, 0, 0, 0, 16); }
    [-0.33, 0.33].forEach((dx, i) => {
      cyl(0.1, 0.1, 0.16, coal, px + dx, 2.95, pz, HALF, 0, 0, 20);
      for (const f of [-1, 1]) {
        cyl(0.225, 0.225, 0.014, coal, px + dx, 2.95, pz + f * 0.085, HALF, 0, 0, 32);
        put(new THREE.TorusGeometry(0.116, 0.011, 8, 28), coal, px + dx, 2.95, pz + f * 0.095);
        put(new THREE.CylinderGeometry(0.128, 0.118, 0.2, 20, 1, true, HALF * 0.85, Math.PI * 1.15).rotateX(f * HALF), hood, px + dx, 2.95, pz + f * 0.19, 0, 0, f > 0 ? 0 : 0);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.112, 20, 8, 0, Math.PI * 2, 0, HALF).scale(1, 0.32, 1).rotateX(HALF * f), lamps[i]);
        lamp.position.set(CROSSING_X + px + dx, 2.95, RAIL_Z + pz + f * 0.092);
        scene.add(lamp);
      }
    });
    // 電車の来る向きを知らせる矢印
    round(0.72, 0.28, 0.16, 0.02, coal, px, 2.42, pz + side * 0.06);
    box(0.78, 0.02, 0.26, coal, px, 2.575, pz + side * 0.1, side * 0.12);
    for (const f of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.ShapeGeometry(arrowShape), arrows[f < 0 ? 0 : 1]);
      m.position.set(CROSSING_X + px + f * 0.18, 2.42, RAIL_Z + pz + side * 0.143);
      m.rotation.set(0, side > 0 ? 0 : Math.PI, (f > 0) === (side > 0) ? 0 : Math.PI);
      scene.add(m);
    }
    board('踏切注意', 0.72, 0.2, px, 2.1, pz + side * 0.085, out, '#f2bd14');
    board('第一花灯り踏切', 0.42, 0.11, px, 1.9, pz + side * 0.085, out);
    // 非常ボタン: 黄色い箱と赤いボタン、説明の札
    round(0.17, 0.24, 0.11, 0.015, amber, px, 1.28, pz + side * 0.11);
    cyl(0.042, 0.042, 0.02, M.red, px, 1.28, pz + side * 0.172, HALF, 0, 0, 20);
    put(new THREE.TorusGeometry(0.05, 0.008, 6, 20), coal, px, 1.28, pz + side * 0.167);
    plane(0.3, 0.2, sign('hijo', 0.3, 0.2, (g, w, h) => { g.fillStyle = '#c8241c'; g.fillRect(0, 0, w, h); text(g, '非常ボタン', w / 2, h * 0.28, h * 0.25, '#fff'); text(g, '踏切内で車が動けない', w / 2, h * 0.58, h * 0.11, '#fff'); text(g, 'ときに押してください', w / 2, h * 0.78, h * 0.11, '#fff'); }), px, 1.55, pz + side * 0.079, 0, out, 0);
    box(0.31, 0.21, 0.012, galv, px, 1.55, pz + side * 0.071);
    // 制御箱: 二枚扉、取っ手、風抜き、屋根、ケーブルの管
    const bx = px + side * 1.15;
    box(1.02, 0.22, 0.62, M.concrete, bx, 0.06, pz);
    round(0.88, 1.3, 0.48, 0.015, galv, bx, 0.82, pz);
    box(0.96, 0.035, 0.58, galv, bx, 1.485, pz, side * 0.04);
    for (const f of [-1, 1]) { box(0.006, 1.2, 0.008, coal, bx, 0.82, pz + f * 0.241); box(0.024, 0.15, 0.035, steel, bx + 0.07, 0.86, pz + f * 0.255); for (let i = 0; i < 6; i++) for (const dx of [-0.22, 0.22]) box(0.26, 0.01, 0.014, coal, bx + dx, 1.2 + i * 0.028, pz + f * 0.241); for (const dx of [-0.42, 0.42]) for (const y of [0.4, 1.25]) cyl(0.012, 0.012, 0.08, steel, bx + dx, y, pz + f * 0.245, 0, 0, 0, 8); }
    board('高電圧 危険', 0.3, 0.09, bx - 0.2, 0.62, pz + side * 0.252, out, '#f2bd14', '#b01c14');
    cyl(0.025, 0.025, 0.8, steel, px + side * 0.45, 0.2, pz, 0, 0, HALF);
    beam([px + side * 0.08, 0.2, pz], [px + side * 0.08, 2.9, pz], 0.012, steel, 6); // 柱ぞいの配線管
    obstacles.push({ x: CROSSING_X + px, z: RAIL_Z + pz, r: 0.2 });
    // 昔からある「とまれみよ」の白い札
    const sx = px + side * 0.1, sz = pz + side * 2.75;
    cyl(0.035, 0.035, 2.35, galv, sx, 1.1, sz, 0, 0, 0, 12);
    plane(0.34, 1.15, sign('tomare-miyo', 0.34, 1.15, (g, w, h) => {
      g.fillStyle = '#f3f0e4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1a1a1a'; g.lineWidth = 10; g.strokeRect(12, 12, w - 24, h - 24);
      [...'とまれみよ'].forEach((c, i) => text(g, c, w / 2, h * (0.12 + i * 0.19), w * 0.6, i < 3 ? '#c4201a' : '#1a1a1a'));
      for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(122,70,34,.35)'; g.beginPath(); g.ellipse((i * 173) % w, (i * 389) % h, 1 + (i % 4), 2 + (i % 8), 0, 0, 7); g.fill(); }
    }), sx, 1.72, sz + side * 0.048, 0, out, 0);
    box(0.35, 1.16, 0.014, galv, sx, 1.72, sz + side * 0.04);
    obstacles.push({ x: CROSSING_X + sx, z: RAIL_Z + sz, r: 0.08 });
  }

  // coming: 電車が近い間 true。電車は西から東へ走る
  function blink(coming, beat) {
    lamps.forEach((m, i) => (m.emissiveIntensity = coming && beat === i ? 3 : 0));
    arrows[1].emissiveIntensity = coming ? 2.4 : 0;
  }
  return { blink };
}