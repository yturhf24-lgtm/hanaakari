// 1両だけのワンマン気動車。素材ごとにまとめて、描く回数を減らしている
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RAIL_Z } from './terrain.js';

export function createTrain(scene, kit, props) {
  const { M } = kit;
  const HALF = Math.PI / 2;
  const paint = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.35, ...extra });
  const cream = paint(0xe7dfc4), green = paint(0x2f6b4c), band = paint(0xd9702c), roofGray = paint(0x8a8f92, { roughness: 0.7 });
  const under = paint(0x2a2b2e, { roughness: 0.8 }), seat = paint(0x27506e, { roughness: 0.95, metalness: 0 }), floor = paint(0x8d8272, { roughness: 0.9, metalness: 0 });
  const tail = paint(0x6a100c, { emissive: 0xff2a1a, emissiveIntensity: 0.7 });

  const train = new THREE.Group();
  const parts = new Map();
  function put(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    if (!parts.has(mat)) parts.set(mat, []);
    parts.get(mat).push(g);
  }
  const box = (w, h, d, mat, x, y, z, rx, ry, rz) => put(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  const round = (w, h, d, r, mat, x, y, z) => put(new RoundedBoxGeometry(w, h, d, 2, r), mat, x, y, z);
  const cyl = (r, h, mat, x, y, z, rx, ry, rz, seg = 16) => put(new THREE.CylinderGeometry(r, r, h, seg), mat, x, y, z, rx, ry, rz);

  const L = 17.4, SIDE = 1.4;
  const doorsAt = [-6, 6];
  // 床、屋根
  box(L, 0.18, 2.8, under, 0, 1.12, 0);
  box(L - 0.2, 0.04, 2.68, floor, 0, 1.23, 0);
  put(new THREE.CylinderGeometry(1, 1, L, 24, 1, false, -HALF, Math.PI).rotateX(-HALF).rotateY(HALF).scale(1, 0.42, 1.43), roofGray, 0, 3.62, 0);
  for (const x of [-5.2, 0.4, 5]) round(2.4, 0.3, 1.5, 0.12, cream, x, 4.12, 0);
  cyl(0.14, 0.5, under, -8, 4.15, 0.6, 0, 0, 0);
  // 側面: 腰板、幕板、窓の柱
  for (const s of [-1, 1]) {
    const z = s * SIDE;
    for (const [x0, x1] of [[-8.7, -6.65], [-5.35, 5.35], [6.65, 8.7]]) {
      const w = x1 - x0, x = (x0 + x1) / 2;
      box(w, 0.9, 0.09, cream, x, 1.66, z);
      box(w, 0.34, 0.11, green, x, 1.55, z);
      box(w, 0.09, 0.115, band, x, 1.8, z);
      box(w, 0.07, 0.13, M.metal, x, 2.13, z);
    }
    box(L, 0.52, 0.09, cream, 0, 3.36, z);
    box(L, 0.05, 0.12, M.rust, 0, 1.23, z);
    for (const x of [-8.55, -6.75, -5.25, -3.5, -1.75, 0, 1.75, 3.5, 5.25, 6.75, 8.55]) box(Math.abs(x) > 8 ? 0.34 : 0.2, 1.0, 0.1, cream, x, 2.62, z);
    for (const x of [-7.7, -4.4, -2.6, -0.9, 0.9, 2.6, 4.4, 7.7]) {
      const w = Math.abs(x) > 7 ? 1.5 : 1.55;
      box(w, 0.92, 0.015, M.clear, x, 2.62, z);
      box(w, 0.04, 0.05, M.metal, x, 2.72, z);
    }
    for (const x of doorsAt) for (const dx of [-0.67, 0.67]) box(0.06, 2, 0.14, M.metal, x + dx, 2.18, z);
    // 雨とさびの筋
    for (let i = 0; i < 26; i++) box(0.025, 0.18 + (i % 4) * 0.09, 0.005, M.rust, -5.2 + i * 0.41, 1.34 + (i % 3) * 0.05, s * (SIDE + 0.057));
    // 車内の長いすと荷物棚
    for (const x of [-2.7, 2.7]) {
      box(5, 0.14, 0.5, seat, x, 1.72, s * 1.05);
      box(5, 0.55, 0.12, seat, x, 2.05, s * 1.27);
      box(5, 0.42, 0.34, under, x, 1.45, s * 1.1);
    }
    box(10, 0.04, 0.3, M.metal, 0, 3.02, s * 1.18);
    box(12, 0.04, 0.04, M.metal, 0, 2.95, s * 0.7);
  }
  for (const x of [-5.2, -1.7, 1.7, 5.2]) cyl(0.025, 1.95, M.metal, x, 2.25, 0.75, 0, 0, 0, 8);
  box(14, 0.04, 0.16, M.glow, 0, 3.56, 0);
  // 前と後ろの顔
  for (const s of [-1, 1]) {
    const x = s * 8.72;
    box(0.12, 1.1, 2.86, cream, x, 1.76, 0);
    box(0.14, 0.34, 2.9, green, x, 1.55, 0);
    box(0.15, 0.09, 2.9, band, x, 1.8, 0);
    for (const z of [-1.34, -0.45, 0.45, 1.34]) box(0.12, 1.1, z === -1.34 || z === 1.34 ? 0.18 : 0.1, cream, x, 2.82, z);
    for (const z of [-0.9, 0, 0.9]) box(0.03, 1.1, 0.8, M.glass, x, 2.82, z);
    box(0.12, 0.5, 2.86, cream, x, 3.6, 0);
    for (const z of [-0.95, 0.95]) {
      cyl(0.13, 0.08, M.metal, x + s * 0.07, 1.98, z, 0, 0, HALF);
      cyl(0.09, 0.1, s > 0 ? M.glow : tail, x + s * 0.08, 1.98, z, 0, 0, HALF);
    }
    box(0.04, 0.04, 0.7, under, x + s * 0.09, 3.08, -0.9, 0.5);
    box(0.25, 0.3, 2.5, under, x + s * 0.02, 0.98, 0); // 排障器
    box(0.5, 0.16, 0.2, under, x + s * 0.28, 1.15, 0); // 連結器
    for (const z of [-0.45, 0.45]) box(0.06, 0.9, 0.04, M.metal, x + s * 0.09, 1.95, z);
  }
  // 床下の機器と台車
  for (const [x, w] of [[-2.8, 2], [0.1, 2.6], [3, 1.6]]) round(w, 0.55, 2.1, 0.1, under, x, 0.75, 0);
  cyl(0.3, 2.2, M.rust, 1.6, 0.7, 0.8, 0, 0, HALF);
  for (const bx of [-6, 6]) {
    box(3, 0.22, 1.5, under, bx, 0.86, 0);
    for (const s of [-1, 1]) box(3.1, 0.3, 0.14, under, bx, 0.78, s * 0.95);
    for (const dx of [-0.95, 0.95]) {
      for (const s of [-1, 1]) {
        cyl(0.43, 0.13, under, bx + dx, 0.74, s * 0.66, HALF, 0, 0, 20);
        cyl(0.14, 0.2, M.rust, bx + dx, 0.74, s * 0.98, HALF);
      }
    }
  }

  // 行き先表示
  const plate = (key, text, w, h, bg, color) => props.sign(key, w, h, (g, cw, ch) => {
    g.fillStyle = bg; g.fillRect(0, 0, cw, ch);
    props.text(g, text, cw / 2, ch / 2, Math.min(ch * 0.7, (cw * 0.92) / text.length), color);
  });
  for (const s of [-1, 1]) {
    put(new THREE.PlaneGeometry(1.5, 0.34), plate('dest', 'やまの', 1.5, 0.34, '#101418', '#ffd060'), s * 8.79, 3.6, 0, 0, s * HALF, 0);
    put(new THREE.PlaneGeometry(0.62, 0.22), plate('oneman', 'ワンマン', 0.62, 0.22, '#f4f1e6', '#b02a20'), s * 8.79, 2.36, -0.9, 0, s * HALF, 0);
    put(new THREE.PlaneGeometry(1.3, 0.28), plate('side', '花灯り線　普通', 1.3, 0.28, '#f4f1e6', '#20384a'), -3.5, 3.36, s * (SIDE + 0.06), 0, s > 0 ? 0 : Math.PI, 0);
    put(new THREE.PlaneGeometry(0.9, 0.2), plate('number', 'キハ 120', 0.9, 0.2, '#e7dfc4', '#333333'), 3.5, 1.95, s * (SIDE + 0.062), 0, s > 0 ? 0 : Math.PI, 0);
  }

  for (const [mat, list] of parts) {
    const mesh = new THREE.Mesh(mergeGeometries(list), mat);
    mesh.castShadow = !mat.transparent;
    mesh.receiveShadow = true;
    train.add(mesh);
  }

  // 扉。ホーム側(-z)だけ開く
  const doors = [];
  for (const s of [-1, 1]) {
    for (const x of doorsAt) {
      for (const half of [-1, 1]) {
        const door = new THREE.Group();
        for (const [w, h, y, mat] of [[0.64, 0.95, 1.71, green], [0.1, 1.05, 2.71, cream], [0.64, 0.14, 3.02, cream], [0.44, 0.9, 2.65, M.clear]]) {
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), mat);
          mesh.position.set(w === 0.1 ? half * 0.27 : 0, y, 0);
          door.add(mesh);
        }
        door.position.set(x + half * 0.32, 0, s * (SIDE - 0.02));
        train.add(door);
        if (s < 0) doors.push({ door, home: x + half * 0.32, half });
      }
    }
  }
  train.position.set(0, 0.23, RAIL_Z);
  train.userData.keep = true;
  scene.add(train);

  let open = 0;
  // 西から来て、駅に止まって、扉を開け、東へ
  function update(dt, cycle) {
    let x;
    if (cycle < 14) x = -180 * (1 - cycle / 14) ** 2;
    else if (cycle < 26) x = 0;
    else x = 190 * ((cycle - 26) / 14) ** 2;
    train.position.x = x;
    train.visible = cycle < 40;
    open += ((cycle > 15 && cycle < 23.5 ? 1 : 0) - open) * Math.min(1, dt * 4);
    for (const d of doors) d.door.position.x = d.home + d.half * open * 0.6;
  }
  return { update, body: train };
}
