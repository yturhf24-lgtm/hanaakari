// 線路の南側: 踏切と小学校
import * as THREE from 'three';
import { height, RAIL_Z, SCHOOL_AREAS, paving } from './terrain.js';
import { dingDong } from './sound.js';

import { createCrossing, CROSSING_X } from './crossing.js';
export function createSouth(scene, kit, props, living, spots) {
  const { M, box, round, cyl, ball, plane, gable, put, at, solid, obstacles } = kit;
  const HALF = Math.PI / 2;

  const crossing = createCrossing(scene, kit, props);

  // ---- 学校 ----

  function windowRow(x0, x1, y, z, face) {
    for (let x = x0; x <= x1; x += 2.5) {
      box(1.9, 1.5, 0.06, M.window, x, y, z + face * 0.02);
      box(2.04, 0.1, 0.16, M.white, x, y + 0.78, z + face * 0.04);
      box(2.04, 0.1, 0.22, M.concrete, x, y - 0.78, z + face * 0.07);
      for (const dx of [-0.95, 0, 0.95]) box(0.07, 1.5, 0.1, M.white, x + dx, y, z + face * 0.05);
    }
  }
  function clock(x, y, z) {
    plane(1.7, 1.7, props.sign('clock', 1.7, 1.7, (g, w) => {
      g.fillStyle = '#e8e2d0'; g.fillRect(0, 0, w, w);
      g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, w / 2, w * 0.42, 0, 7); g.fill();
      g.lineWidth = 14; g.strokeStyle = '#333'; g.stroke();
      for (let i = 1; i <= 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        props.text(g, String(i), w / 2 + Math.sin(a) * w * 0.33, w / 2 - Math.cos(a) * w * 0.33, 40);
      }
      g.lineWidth = 16; g.beginPath(); g.moveTo(w / 2 - 90, w / 2 - 55); g.lineTo(w / 2, w / 2); g.lineTo(w / 2 + 20, w / 2 - 170); g.stroke();
    }), x, y, z, 0, Math.PI, 0);
  }

  for (const s of SCHOOL_AREAS) {
    const half = s.w / 2, Z0 = s.z0, D = s.d, gy = height(s.x, s.z0 + 30);
    // 校庭と囲い
    at(s.x, Z0 + D / 2, 0, gy);
    box(s.w - 1, 0.05, D - 1, M.sand, 0, 0.02, 0);
    for (let x = -half; x <= half; x += 2) {
      for (const [fz, front] of [[-D / 2, true], [D / 2, false]]) {
        if (front && Math.abs(x) < 5) continue;
        const g = kit.lay(x, fz), to = x + 1 > half ? x - 2 : x + 2, rise = (kit.lay(to, fz) - g) * Math.sign(to - x); // 地面に沿わせる
        box(0.09, 1.5, 0.09, M.rust, x, g + 0.55, fz);
        for (const y of [0.55, 1.2]) box(Math.hypot(2, rise), 0.06, 0.05, M.metal, (x + to) / 2, (g + kit.lay(to, fz)) / 2 + y, fz, 0, 0, Math.atan2(rise, 2));
      }
    }
    for (let z = -D / 2; z < D / 2; z += 2) {
      for (const x of [-half, half]) {
        const g = kit.lay(x, z), rise = kit.lay(x, z + 2) - g;
        box(0.09, 1.5, 0.09, M.rust, x, g + 0.55, z);
        for (const y of [0.55, 1.2]) box(0.05, 0.06, Math.hypot(2, rise), M.metal, x, g + rise / 2 + y, z + 1, -Math.atan2(rise, 2));
      }
    }
    for (const sx of [-1, 1]) {
      solid(s.x + sx * (half + 5) / 2, Z0, 0, half - 5, 0.3);
      solid(s.x + sx * half, Z0 + D / 2, 0, 0.3, D);
      // 門柱と校名
      box(0.9, 2.6, 0.9, M.block, sx * 4.6, 0.5, -D / 2);
      box(1.05, 0.18, 1.05, M.concrete, sx * 4.6, 1.88, -D / 2);
      obstacles.push({ x: s.x + sx * 4.6, z: Z0, r: 0.7 });
    }
    plane(0.42, 1.35, props.sign(`school-${s.name}`, 0.42, 1.35, (g, w, h) => {
      g.fillStyle = '#4a3a28'; g.fillRect(0, 0, w, h);
      const chars = [...s.name];
      chars.forEach((c, i) => props.text(g, c, w / 2, 100 + (i * (h - 200)) / (chars.length - 1), Math.min(280, (h - 100) / chars.length), '#f4ead0'));
    }), -4.6, 1.05, -D / 2 - 0.46, 0, Math.PI, 0);
    spots.push({ x: s.x - 4.6, z: Z0 - 1.6, r: 2.4, label: `${s.name}の校門をながめる`, action: { say: 'チャイムが聞こえてきそう' } });

    // 校舎(3階建て)
    const bz = Z0 + 56;
    at(s.x, bz, 0, gy);
    box(38, 11, 9, M.mortar, 0, 5.5, 0);
    box(38.5, 0.6, 9.5, M.concrete, 0, 11.2, 0);
    for (const y of [3.7, 7.4]) box(38.4, 0.22, 9.4, M.concrete, 0, y, 0);
    for (const y of [2, 5.6, 9.2]) {
      windowRow(-17.5, y < 3 ? -5 : 17.5, y, -4.5, -1);
      if (y < 3) windowRow(5, 17.5, y, -4.5, -1);
      windowRow(-17.5, 17.5, y, 4.5, 1);
    }
    for (let x = -3.5; x <= 3.5; x += 1.4) box(0.1, 3, 0.14, M.metal, x, 1.5, -4.6);
    box(8.4, 0.35, 2.6, M.concrete, 0, 3.2, -5.6);
    for (const x of [-3.9, 3.9]) cyl(0.14, 0.14, 3.1, M.concrete, x, 1.55, -6.7);
    box(3.2, 2.6, 0.3, M.mortar, 0, 12.6, -4.3);
    clock(0, 12.6, -4.47);
    for (let x = -18; x <= 18; x += 7.2) cyl(0.07, 0.07, 11, M.metal, x + 1.3, 5.5, -4.62, 0, 0, 0, 8); // 雨どい
    solid(s.x, bz, 0, 38.4, 9.4);

    // 体育館
    const gx = s.x + half - 8;
    at(gx, Z0 + 33, 0, gy);
    box(11, 5.4, 16, M.mortar, 0, 2.7, 0);
    put(new THREE.CylinderGeometry(5.9, 5.9, 16.4, 22, 1, false, -HALF, Math.PI).rotateX(-HALF).scale(1, 0.42, 1), M.tin, 0, 5.4, 0);
    for (let z = -6; z <= 6; z += 3) box(0.1, 1.2, 1.8, M.litGlass, -5.55, 3.8, z);
    box(0.14, 2.8, 2.6, M.rust, -5.55, 1.4, 0);
    solid(gx, Z0 + 33, 0, 11.2, 16.2);

    // 校庭のもの
    at(s.x, Z0 + 33, 0, gy);
    cyl(0.06, 0.09, 9, M.metal, -7, 4.5, 14);
    kit.hang(1.4, 0.93, props.sign('flag-jp', 1.5, 1, () => {}), -6.23, 8.3, 14, 0, true);
      for (let i = 0; i < 4; i++) cyl(0.06, 0.06, 0.9 + i * 0.22, M.blue, -22 + i * 1.6, (0.9 + i * 0.22) / 2, -14);
      for (let i = 0; i < 3; i++) cyl(0.03, 0.03, 1.6, M.metal, -21.2 + i * 1.6, 0.9 + i * 0.22, -14, 0, 0, HALF);
      for (let x = 0; x <= 2; x++) for (let z = 0; z <= 2; z++) cyl(0.045, 0.045, 2.4, M.yellow, -22 + x * 1.1, 1.2, -4 + z * 1.1);
      for (const y of [0.8, 1.6, 2.4]) for (let i = 0; i <= 2; i++) { box(2.3, 0.07, 0.07, M.red, -20.9, y, -4 + i * 1.1); box(0.07, 0.07, 2.3, M.red, -22 + i * 1.1, y, -2.9); }
      obstacles.push({ x: s.x - 20.9, z: Z0 + 30, r: 1.6 });
      for (let i = 0; i < 6; i++) put(new THREE.TorusGeometry(0.45, 0.2, 10, 18, Math.PI), M.tyre, -8 + i * 1.5, 0, -22);
    props.pool(s.x, Z0 + 48, 12);
  }
  props.busStop(32, 262, Math.PI / 2, '学校前');
  props.vending(32, 258, Math.PI / 2, 2);

  // 電車が来る間は、警報機が鳴って赤いランプが点滅する(遮断機はない)
  let ring = 0;
  function update(dt, cycle, focus) {
    const coming = cycle > 23 && cycle < 34;
    const blink = Math.floor(cycle * 2.4) % 2;
    crossing.blink(coming, blink);
    if (coming && (ring -= dt) <= 0) {
      ring = 0.5;
      const d = Math.hypot(focus.x - CROSSING_X, focus.z - RAIL_Z);
      if (d < 26) dingDong(0.06 * (1 - d / 26) ** 2); // 踏切の近くだけで聞こえる
    }
  }  return { update };
}
