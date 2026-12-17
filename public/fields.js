// 田んぼまわり: 用水路と水門、トラクター、かかし、あぜに置いた道具。ガードレールもここで作る
import * as THREE from 'three';
import { height, nearestRoad, paddyAt, smoothLine, streams, RAIL_Z } from './terrain.js';

const HALF = Math.PI / 2;

// 波形のガードレール。a から b へ、道は side の側にある
export function rail(kit, a, b, side, first = false) {
  const { M, put, cyl, box, at } = kit, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  at(a[0], a[1], Math.atan2(dx, dz));
  const rise = height(b[0], b[1]) - height(a[0], a[1]), mat = M.scuffed;
  const wave = [[-0.165, 0], [-0.13, 0.012], [-0.1, 0.05], [-0.055, 0.05], [-0.02, 0.008], [0.02, 0.008], [0.055, 0.05], [0.1, 0.05], [0.13, 0.012], [0.165, 0]];
  const positions = [], index = [];
  for (const back of [0, 1]) {
    const start = positions.length / 3;
    for (const t of [-0.02, L + 0.02]) for (const [y, o] of wave) positions.push(side * (o - back * 0.006), 0.63 + y + (rise * t) / L, t);
    const n = wave.length;
    for (let i = 0; i < n - 1; i++) {
      const q = [start + i, start + i + 1, start + n + i, start + n + i + 1], flip = (side > 0) === (back === 0);
      index.push(...(flip ? [q[0], q[1], q[2], q[1], q[3], q[2]] : [q[0], q[2], q[1], q[1], q[2], q[3]]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  put(g, mat);
  for (const t of first ? [0, L] : [L]) {
    const y = (rise * t) / L;
    cyl(0.057, 0.057, 1.25, mat, -side * 0.085, y + 0.2, t, 0, 0, 0, 12);
    cyl(0.06, 0.05, 0.03, mat, -side * 0.085, y + 0.835, t, 0, 0, 0, 12);
    box(0.05, 0.2, 0.08, M.metal, -side * 0.028, y + 0.63, t);
    for (const e of [-0.02, 0.02]) cyl(0.011, 0.011, 0.014, M.rust, side * 0.014, y + 0.63, t + e, 0, 0, HALF, 6);
  }
  box(0.03, 0.06, 0.09, M.orange, side * 0.058, 0.63 + rise / 2 - 0.0, L / 2); // 反射板
}

// 手ぬぐいの顔に「へのへのもへじ」、麦わら帽子と古い野良着のかかし
export function scarecrow(kit, props, n) {
  const { M, put, cyl, round } = kit;
  const plaid = props.sign(`nora${n % 3}`, 1, 1, (g, w) => {
    const [base, a, b] = [['#4d6688', '#2f4463', '#b9c3cf'], ['#9a4236', '#5f241e', '#d8b9a0'], ['#5d6f4a', '#39482c', '#c4c79e']][n % 3];
    g.fillStyle = base; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 8; i++) for (const v of [0, 1]) {
      g.fillStyle = a; g.globalAlpha = 0.5; v ? g.fillRect((i * w) / 8, 0, w / 22, w) : g.fillRect(0, (i * w) / 8, w, w / 22);
      g.fillStyle = b; g.globalAlpha = 0.35; v ? g.fillRect((i * w) / 8 + w / 13, 0, w / 90, w) : g.fillRect(0, (i * w) / 8 + w / 13, w, w / 90);
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${i % 2 ? '70,55,35' : '235,228,208'},.1)`; g.beginPath(); g.ellipse((i * 797) % w, (i * 577) % w, 10 + (i % 40), 8 + (i % 23), i, 0, 7); g.fill(); }
  }, { glow: 0.01, night: 0.03 });
  const face = props.sign('henoheno', 1, 0.5, (g, w, h) => {
    g.fillStyle = '#d9d0ba'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(120,96,60,.08)'; g.beginPath(); g.ellipse((i * 797) % w, (i * 331) % h, 6 + (i % 30), 12 + (i % 37), i, 0, 7); g.fill(); }
    const k = h / 12.5, x = w * 0.25, y = h * 0.56;
    for (const [c, dx, dy, s] of [['へ', -1.25, -1.7, 1.9], ['へ', 1.25, -1.7, 1.9], ['の', -1.2, -0.65, 1.5], ['の', 1.2, -0.65, 1.5], ['も', 0, 0.45, 1.9], ['へ', 0, 1.9, 2.1]]) props.text(g, c, x + dx * k, y + dy * k, s * k, '#2a241c');
    g.strokeStyle = '#2a241c'; g.lineWidth = k * 0.16; g.beginPath(); g.moveTo(x - k * 2.3, y - k * 1.4); g.quadraticCurveTo(x - k * 2.5, y + k * 3.1, x, y + k * 3.2); g.quadraticCurveTo(x + k * 2.2, y + k * 3, x + k * 2.6, y + k * 1.6); g.stroke();
  }, { glow: 0.01, night: 0.04 });
  cyl(0.032, 0.04, 2, M.wood, 0, 0.95, 0, 0, 0, 0, 7);
  cyl(0.024, 0.026, 1.5, M.wood, 0, 1.42, -0.02, 0, 0, HALF + 0.03, 7);
  // 胴: 布のたるみをつける
  const body = new THREE.CylinderGeometry(0.17, 0.27, 0.78, 18, 7, true), p = body.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), r = 1 + 0.07 * Math.sin(a * 5 + p.getY(i) * 6 + n) + 0.04 * Math.sin(a * 11 + n); p.setXYZ(i, p.getX(i) * r * 1.12, p.getY(i) + 0.03 * Math.sin(a * 3 + n), p.getZ(i) * r * 0.72); }
  body.computeVertexNormals();
  plaid.side = THREE.DoubleSide;
  put(body, plaid, 0, 1.1, 0);
  put(new THREE.SphereGeometry(0.19, 14, 6, 0, 7, 0, HALF).scale(1.1, 0.5, 0.72), plaid, 0, 1.48, 0);
  for (const s of [-1, 1]) {
    const arm = new THREE.CylinderGeometry(0.07, 0.115, 0.5, 12, 4, true).rotateZ(s * HALF), q = arm.attributes.position;
    for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) - 0.05 * Math.abs(q.getX(i) * s + 0.25) + 0.012 * Math.sin(q.getX(i) * 30 + n));
    arm.computeVertexNormals();
    put(arm, plaid, s * 0.4, 1.41, 0);
    put(new THREE.ConeGeometry(0.06, 0.26, 7).rotateZ(-s * HALF - Math.PI), M.straw, s * 0.7, 1.38, 0);
    cyl(0.075, 0.07, 0.14, M.white, s * 0.79, 1.35, 0, 0, 0, s * 0.3, 9); // 軍手
  }
  put(new THREE.ConeGeometry(0.24, 0.3, 9, 1, true).scale(1.1, 1, 0.7), M.straw, 0, 0.62, 0);
  put(new THREE.SphereGeometry(0.155, 22, 16).scale(0.95, 1.12, 0.95), face, 0, 1.7, 0.01);
  put(new THREE.TorusGeometry(0.1, 0.035, 7, 16), M.white, 0, 1.545, 0.01, HALF);
  const brim = new THREE.CylinderGeometry(0.15, 0.37, 0.05, 26, 2, true), bp = brim.attributes.position;
  for (let i = 0; i < bp.count; i++) { const a = Math.atan2(bp.getX(i), bp.getZ(i)); bp.setY(i, bp.getY(i) + 0.022 * Math.sin(a * 3 + n) * Math.hypot(bp.getX(i), bp.getZ(i)) * 3); }
  put(brim, M.hat, 0, 1.83, -0.01, -0.1);
  put(new THREE.CylinderGeometry(0.12, 0.155, 0.13, 20), M.hat, 0, 1.9, -0.015, -0.1);
  cyl(0.157, 0.158, 0.03, n % 2 ? M.red : M.dark, 0, 1.858, -0.01, -0.1, 0, 0, 20);
  round(0.02, 0.02, 0.02, 0.005, M.dark, 0, 1.12, 0.21);
}

export function createFields(kit, props, car) {
  const { M, put, box, round, cyl, ball, plane, at, solid, obstacles, lay, region } = kit;
  const clash = (x, z, r) => obstacles.some((o) => {
    const dx = x - o.x, dz = z - o.z;
    if (o.w === undefined) return Math.hypot(dx, dz) < o.r + r;
    const c = Math.cos(o.turn || 0), s = Math.sin(o.turn || 0);
    return Math.abs(dx * c - dz * s) < o.w + r && Math.abs(dx * s + dz * c) < o.d + r;
  });

  // ---- 用水路: コンクリートのU字溝に水が流れる ----
  function channel(pts) {
    const line = smoothLine(pts, 1), open = line.map(([x, z]) => nearestRoad(x, z).edge > 0.5 && !clash(x, z, 0.35) && !paddyAt(x, z, 0.3));
    const strip = (i0, i1, profile, mat) => { // profile: [横, 高さ] を結んだ面
      const mid = line[(i0 + i1) >> 1], positions = [], uvs = [], index = [], n = profile.length;
      at(mid[0], mid[1], 0);
      const base = height(mid[0], mid[1]);
      for (let i = i0; i <= i1; i++) {
        const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
        const y = Math.max(height(line[i][0], line[i][1]), height(line[i][0] + nx * 0.35, line[i][1] + nz * 0.35), height(line[i][0] - nx * 0.35, line[i][1] - nz * 0.35)) - base;
        for (const [o, h] of profile) { positions.push(line[i][0] + nx * o - mid[0], y + h, line[i][1] + nz * o - mid[1]); uvs.push(o / 1.1, i / 1.1); }
        if (i > i0) for (let j = 0; j < n - 1; j++) { const q = (i - i0) * n + j, w = q - n; index.push(w, w + 1, q, w + 1, q + 1, q); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(index);
      g.computeVertexNormals();
      put(g, mat);
    };
    for (let i = 0; i < line.length - 1;) {
      if (!open[i] || !open[i + 1]) { i++; continue; }
      let j = i;
      while (j < line.length - 1 && j - i < 8 && open[j + 1]) j++;
      for (const s of [-1, 1]) {
        const side = [[s * 0.4, -0.35], [s * 0.4, 0.14], [s * 0.4, 0.14], [s * 0.29, 0.14], [s * 0.29, 0.14], [s * 0.27, -0.06]];
        strip(i, j, s > 0 ? side.reverse() : side, M.ditch);
      }
      strip(i, j, [[-0.29, 0.05], [0.29, 0.05]], streams.water);
      i = j;
    }
    // 田んぼへ渡る板と、水門
    for (let i = 14; i < line.length - 8; i += 23) {
      if (![-2, -1, 0, 1, 2].every((k) => open[i + k])) continue;
      const a = line[i - 1], b = line[i + 1], turn = Math.atan2(b[0] - a[0], b[1] - a[1]);
      at(line[i][0], line[i][1], turn);
      if (i % 2) { const g = Math.max(lay(-0.5, 0), lay(0.5, 0)); for (const e of [-0.33, 0.33]) box(1.3, 0.08, 0.62, M.concrete, 0, g + 0.185, e); }
      else {
        const g = lay(0, 0);
        for (const s of [-1, 1]) box(0.07, 0.95, 0.07, M.rust, s * 0.31, g + 0.42, 0);
        box(0.69, 0.07, 0.08, M.rust, 0, g + 0.92, 0);
        box(0.54, 0.34, 0.02, M.scuffed, 0, g + 0.32, 0);
        cyl(0.014, 0.014, 0.75, M.metal, 0, g + 0.82, 0, 0, 0, 0, 8);
        put(new THREE.TorusGeometry(0.12, 0.013, 6, 20), M.rust, 0, g + 1.12, 0, HALF);
        for (const t of [0, 1]) box(0.22, 0.012, 0.016, M.rust, 0, g + 1.12, 0, 0, t * HALF, 0);
        obstacles.push({ x: line[i][0], z: line[i][1], r: 0.35 });
      }
    }
  }
  M.ditch = M.concrete.clone();
  Object.assign(M.ditch.userData, M.concrete.userData, { soft: true });
  M.ditch.onBeforeCompile = M.concrete.onBeforeCompile;
  M.ditch.customProgramCacheKey = M.concrete.customProgramCacheKey;
  M.ditch.side = THREE.DoubleSide;
  M.ditch.color.setScalar(1.05);
  channel([[-139, 263.2], [27.5, 263.2]]);
  channel([[44.5, 263.2], [139, 263.2]]);
  channel([[5.4, 7.2], [5.4, -27]]);

  // ---- トラクター ----
  function tractor(x, z, turn) {
    kit.onSlope(x, z, turn, 2.6, 1.3); // 前は +x
    const red = M.paintRed, dark = M.paintBlack, grey = M.paintSilver;
    const wheel = (px, pz, r, w, lugs) => {
      const s = Math.sign(pz);
      cyl(r * 0.93, r * 0.93, w, M.tyre, px, r, pz, HALF, 0, 0, 28);
      put(new THREE.TorusGeometry(r * 0.86, w * 0.3, 8, 28), M.tyre, px, r, pz);
      for (let i = 0; i < lugs; i++) for (const e of [-1, 1]) { const a = ((i + (e > 0 ? 0.5 : 0)) / lugs) * Math.PI * 2; put(new THREE.BoxGeometry(0.045, 0.06, w * 0.62).rotateY(e * 0.6).translate(0, r * 0.96, e * w * 0.24).rotateZ(a), M.tyre, px, r, pz); }
      cyl(r * 0.5, r * 0.5, 0.03, M.yellow, px, r, pz + s * w * 0.42, HALF, 0, 0, 22);
      cyl(r * 0.2, r * 0.24, 0.07, M.yellow, px, r, pz + s * w * 0.5, HALF, 0, 0, 14);
      for (let k = 0; k < 6; k++) cyl(0.014, 0.014, 0.03, M.metal, px + Math.cos(k * 1.047) * r * 0.34, r + Math.sin(k * 1.047) * r * 0.34, pz + s * (w * 0.42 + 0.02), HALF, 0, 0, 6);
    };
    for (const s of [-1, 1]) { wheel(-0.62, s * 0.56, 0.5, 0.27, 13); wheel(0.82, s * 0.48, 0.31, 0.17, 11); }
    box(1.1, 0.2, 0.26, dark, 0.45, 0.42, 0);
    round(0.62, 0.34, 0.4, 0.05, dark, -0.42, 0.55, 0);
    round(1.02, 0.42, 0.46, 0.09, red, 0.6, 0.83, 0); // ボンネット
    box(0.03, 0.3, 0.36, dark, 1.11, 0.8, 0);
    for (let k = 0; k < 6; k++) box(0.012, 0.014, 0.34, grey, 1.13, 0.69 + k * 0.045, 0);
    for (const s of [-1, 1]) {
      cyl(0.055, 0.055, 0.03, M.glow, 1.115, 0.97, s * 0.14, 0, 0, HALF, 14);
      box(0.5, 0.2, 0.006, dark, 0.62, 0.76, s * 0.232);
      for (let k = 0; k < 6; k++) box(0.05, 0.17, 0.008, red, 0.42 + k * 0.08, 0.76, s * 0.234);
      put(new THREE.TorusGeometry(0.56, 0.03, 8, 18, Math.PI * 0.86).rotateZ(0.2).scale(1, 1, 5), red, -0.62, 0.52, s * 0.55); // 泥よけ
      box(0.56, 0.03, 0.2, dark, -0.02, 0.5, s * 0.34); // ステップ
      box(0.05, 1.28, 0.06, dark, -0.98, 1.35, s * 0.44);
      cyl(0.02, 0.02, 0.5, M.metal, -0.55, 0.78, s * 0.2, 0.2 * s, 0, 0.2, 8);
    }
    cyl(0.026, 0.026, 0.62, M.rust, 0.86, 1.28, -0.12, 0, 0, 0, 10); // 煙突
    round(0.42, 0.1, 0.42, 0.04, dark, -0.56, 0.9, 0);
    round(0.09, 0.32, 0.42, 0.04, dark, -0.79, 1.06, 0, 0, 0, 0.14);
    cyl(0.022, 0.022, 0.42, dark, 0, 1.04, 0, 0, 0, 0.42, 8);
    put(new THREE.TorusGeometry(0.17, 0.014, 7, 24), dark, -0.09, 1.23, 0, HALF, 0.42, 0);
    box(0.05, 0.06, 0.94, dark, -0.98, 1.98, 0);
    round(1.18, 0.05, 1.02, 0.02, red, -0.46, 2.03, 0); // 日よけ
    for (const s of [-1, 1]) cyl(0.015, 0.015, 1.1, dark, 0.06, 1.5, s * 0.42, 0, 0, 0, 7);
    // 後ろのロータリー
    for (const s of [-1, 1]) cyl(0.022, 0.022, 0.6, M.rust, -1.15, 0.6, s * 0.26, 0, 0, HALF - 0.25, 8);
    round(0.5, 0.2, 1.26, 0.05, red, -1.48, 0.56, 0);
    cyl(0.28, 0.28, 1.2, red, -1.5, 0.42, 0, HALF, 0, 0, 18);
    for (let i = 0; i < 22; i++) box(0.035, 0.24, 0.05, M.rust, -1.5 + Math.cos(i * 2.1) * 0.2, 0.24 + Math.sin(i * 2.1) * 0.1, -0.55 + i * 0.052, 0, 0, i * 2.1);
    box(0.02, 0.3, 1.2, M.scuffed, -1.83, 0.34, 0, 0, 0, -0.4);
    for (let i = 0; i < 16; i++) ball(0.02 + (i % 4) * 0.012, M.soil, -1.4 + ((i * 37) % 20) * 0.1, 0.06 + ((i * 13) % 7) * 0.05, ((i % 2) * 2 - 1) * (0.5 + (i % 3) * 0.06), 6); // 泥
    solid(x, z, turn, 3.3, 1.5);
  }
  // 刈った草の山、苗箱、肥料の袋、給油の缶
  function supplies(x, z, turn, n) {
    at(x, z, turn);
    for (let i = 0; i < 9; i++) { const g = lay(-0.4, 0) + 0.03 + i * 0.045; box(0.6, 0.035, 0.3, i % 3 ? M.dark : M.black, -0.4 + ((i * 7) % 5) * 0.012, g, ((i * 3) % 5) * 0.012, 0, ((i * 5) % 7 - 3) * 0.02, 0); }
    for (let i = 0; i < 3; i++) {
      const bag = new THREE.BoxGeometry(0.62, 0.15, 0.4, 8, 3, 6), p = bag.attributes.position;
      for (let k = 0; k < p.count; k++) { const u = p.getX(k) / 0.31, w = p.getZ(k) / 0.2; p.setY(k, p.getY(k) * (1.15 - 0.45 * Math.max(Math.abs(u), Math.abs(w)) ** 3) + 0.01 * Math.sin(u * 9 + w * 7 + i)); }
      bag.computeVertexNormals();
      put(bag, M.paintWhite, 0.5 + (i % 2) * 0.04, lay(0.5, 0) + 0.08 + i * 0.135, 0, 0, i * 0.07 - 0.05, 0);
    }
    plane(0.42, 0.26, props.sign('hiryo', 0.42, 0.26, (g, w, h) => { g.fillStyle = '#ece9df'; g.fillRect(0, 0, w, h); g.fillStyle = '#2f7a3c'; g.fillRect(0, 0, w, h * 0.22); g.fillRect(0, h * 0.82, w, h * 0.18); props.text(g, '水稲用 化成肥料', w / 2, h * 0.42, h * 0.16, '#b3241c'); props.text(g, '20kg', w / 2, h * 0.66, h * 0.17, '#222'); }), 0.5, lay(0.5, 0) + 0.44, 0, -HALF, 0, 0.05);
    const g = lay(1.1, 0.1); round(0.24, 0.34, 0.15, 0.02, M.paintRed, 1.1, g + 0.17, 0.1); box(0.14, 0.02, 0.02, M.paintRed, 1.1, g + 0.37, 0.1); cyl(0.02, 0.02, 0.05, M.black, 1.18, g + 0.36, 0.1, 0, 0, 0, 8);
    solid(x, z, turn, 2, 0.6);
  }
  const free = (x, z, r) => !clash(x, z, r) && nearestRoad(x, z).edge > 0.9 && !paddyAt(x, z, 0.5);
  if (free(37, 9.3, 1.2)) tractor(37, 9.3, 0.06);
  if (free(31.5, 9.4, 0.8)) supplies(31.5, 9.4, 0.1, 0);
  if (free(21.5, 9.2, 1)) car(21.5, 9.2, Math.PI - 0.05, M.paintWhite, 2);
  if (free(-71, 265.7, 1.2)) tractor(-71, 265.7, Math.PI + 0.08);
  if (free(-64, 265.9, 0.8)) supplies(-64, 265.9, 0, 1);
  if (free(70, 265.8, 1)) car(70, 265.8, 0.05, M.paintWhite, 2);
}
