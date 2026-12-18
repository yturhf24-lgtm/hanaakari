// 住宅: 玄関(張り出しの切妻・下屋・洋風)、縁側、そして裏の勝手口・風呂場・ガス・給湯器・配管まで
import * as THREE from 'three';
import { height } from './terrain.js';

const HALF = Math.PI / 2;
export function createHouses(kit, living, vegetable) {
  const { M, put, box, round, cyl, beam, plane, gable, hip, at, world, solid } = kit;
  const frosted = new THREE.MeshStandardMaterial({ color: 0xa9b3b0, roughness: 0.55, envMapIntensity: 0.7 });
  const tone = (hex) => { const m = new THREE.MeshStandardMaterial({ color: hex }); m.userData.tone = m.color; return m; };
  const pvc = tone(0x8c9091), copper = tone(0x8a5a3c), ivory = tone(0xd9d2bf), tea = tone(0x5b4636), crate = tone(0xc9a21f), bin = tone(0x4f7fa8), drain = tone(0x4b4d4e);
  const bodies = [M.shed, M.scuffed, M.shed];

  let sash = M.paintSilver; // サッシの色
  // 引き違いのアルミサッシ
  function windowUnit(x, y, z, ry, w = 1.6, h = 1.2, lit = false) {
    const n = [Math.sin(ry), Math.cos(ry)];
    const place = (bw, bh, bd, mat, dx, dy, out) => box(bw, bh, bd, mat, x + Math.cos(ry) * dx + n[0] * out, y + dy, z - Math.sin(ry) * dx + n[1] * out, 0, ry, 0);
    place(w, h, 0.04, lit ? M.windowLit : M.window, 0, 0, 0.02);
    for (const dy of [-h / 2, h / 2]) place(w + 0.1, 0.055, 0.12, sash, 0, dy, 0.06);
    for (const dx of [-w / 2, w / 2]) place(0.05, h, 0.12, sash, dx, 0, 0.06);
    for (const dx of [-w / 2 + 0.045, w / 2 - 0.045]) place(0.035, h - 0.05, 0.05, sash, dx, 0, 0.05);
    for (const dy of [-h / 2 + 0.045, h / 2 - 0.04]) place(w - 0.06, 0.04, 0.05, sash, 0, dy, 0.05);
    place(0.018, 0.07, 0.03, M.black, 0.04, 0, 0.1); // 鍵
    place(0.045, h, 0.05, sash, 0.02, 0, 0.07); // 引き違いの重なり
    place(w + 0.3, 0.07, 0.24, sash, 0, -h / 2 - 0.08, 0.12);
  }
  // 面格子
  function grille(x, y, z, ry, w, h) {
    const c = Math.cos(ry), s = Math.sin(ry), on = (bw, bh, bd, dx, dy, out) => box(bw, bh, bd, sash, x + c * dx + s * out, y + dy, z - s * dx + c * out, 0, ry, 0);
    const n = Math.round(w / 0.1);
    for (let i = 0; i <= n; i++) on(0.016, h, 0.016, -w / 2 + (i * w) / n, 0, 0.17);
    for (const dy of [-h / 2 + 0.06, h / 2 - 0.06]) {
      on(w + 0.06, 0.028, 0.02, 0, dy, 0.155);
      for (const dx of [-w / 2, w / 2]) on(0.03, 0.03, 0.16, dx, dy, 0.08);
    }
  }
  // 壁から片流れに下りる屋根。s は 1 なら表、-1 なら裏。zw は壁の位置、y は付け根の高さ
  function pent(x, w, zw, y, depth, drop, mat, s) {
    const a = Math.atan2(drop, depth), L = Math.hypot(depth, drop), cz = zw + (s * depth) / 2, cy = y - drop / 2, tiled = mat !== M.tin;
    const slab = new THREE.BoxGeometry(w, 0.06, L), uv = slab.attributes.uv;
    if (tiled) for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 2.6, (uv.getY(i) * L) / 2.6);
    put(slab, mat, x, cy, cz, s * a);
    const step = tiled ? 0.29 : 0.4, n = Math.max(2, Math.round((w - 0.1) / step)), r = tiled ? 0.042 : 0.022;
    for (let i = 0; i <= n; i++) {
      const px = x - (w - 0.1) / 2 + (i * (w - 0.1)) / n;
      cyl(r, r, L, mat, px, cy + 0.035, cz, s * (a + HALF), 0, 0, 6);
      if (tiled) cyl(0.055, 0.055, 0.05, mat, px, y - drop + 0.035, zw + s * depth, s * (a + HALF), 0, 0, 10);
      if (i % 2 && i < n) box(0.055, 0.075, L - 0.1, M.wood, px, cy - 0.075, cz, s * a); // 垂木
    }
    if (tiled) box(w, 0.14, 0.16, mat, x, y + 0.05, zw + s * 0.08); // 壁ぎわの、のし瓦
    for (const e of [-1, 1]) box(0.045, 0.16, L, M.dark, x + (e * w) / 2, cy - 0.02, cz, s * a);
    box(w, 0.12, 0.035, M.dark, x, y - drop - 0.055, zw + s * (depth - 0.02));
    cyl(0.045, 0.045, w + 0.04, pvc, x, y - drop - 0.06, zw + s * (depth + 0.05), 0, 0, HALF, 8); // 雨どい
    return { y: y - drop - 0.06, z: zw + s * (depth + 0.05) };
  }
  // 格子の引き違い戸と、上の欄間。(x, z) は敷居の中央、y は敷居の高さ
  function slidingDoor(x, y, z) {
    const W = 1.72, H = 1.98;
    box(W + 0.24, H + 0.5, 0.05, M.dark, x, y + (H + 0.5) / 2, z + 0.01);
    for (const e of [-1, 1]) box(0.12, H + 0.5, 0.15, M.wood, x + e * (W / 2 + 0.06), y + (H + 0.5) / 2, z + 0.06);
    box(W + 0.34, 0.11, 0.17, M.wood, x, y + H + 0.46, z + 0.07); // まぐさ
    box(W, 0.06, 0.14, M.wood, x, y + H + 0.03, z + 0.06); // 鴨居
    box(W, 0.035, 0.18, M.stone, x, y + 0.015, z + 0.08); // 敷居
    box(W, 0.32, 0.015, frosted, x, y + H + 0.23, z + 0.045);
    for (let e = -W / 2 + 0.12; e < W / 2; e += 0.123) box(0.02, 0.33, 0.025, M.wood, x + e, y + H + 0.23, z + 0.065);
    for (const s of [-1, 1]) {
      const dx = x + (s * W) / 4, dz = z + (s > 0 ? 0.1 : 0.06), w = W / 2 + 0.03;
      box(w - 0.1, H - 0.5, 0.012, frosted, dx, y + 0.45 + (H - 0.5) / 2, dz - 0.005);
      box(w - 0.1, 0.34, 0.018, M.wood, dx, y + 0.26, dz);
      for (const e of [-1, 1]) box(0.055, H - 0.04, 0.035, M.wood, dx + e * (w / 2 - 0.028), y + H / 2 + 0.01, dz);
      for (const v of [0.07, 0.45, 1.2, H - 0.05]) box(w - 0.06, v === 1.2 ? 0.026 : 0.06, 0.033, M.wood, dx, y + v, dz);
      for (let k = 1; k < 7; k++) box(0.016, H - 0.5, 0.022, M.wood, dx - w / 2 + (k * w) / 7, y + 0.45 + (H - 0.5) / 2, dz + 0.008);
      box(0.03, 0.13, 0.01, M.black, dx - s * (w / 2 - 0.03), y + 0.95, dz + 0.02); // 引き手
    }
    cyl(0.016, 0.016, 0.02, M.metal, x, y + 1, z + 0.125, HALF, 0, 0, 10); // 鍵穴
  }
  // 呼び鈴、灯り、表札
  function entryTrim(x, y, z) {
    round(0.1, 0.15, 0.035, 0.01, ivory, x, y + 1.18, z + 0.018);
    cyl(0.017, 0.017, 0.012, M.black, x, y + 1.15, z + 0.038, HALF, 0, 0, 10);
    box(0.1, 0.22, 0.022, M.wood, x, y + 1.55, z + 0.012);
    box(0.12, 0.16, 0.05, M.dark, x, y + 2.02, z + 0.025);
    cyl(0.06, 0.07, 0.17, M.lamp, x, y + 1.98, z + 0.1, 0, 0, 0, 12);
    cyl(0.085, 0.05, 0.04, M.black, x, y + 2.085, z + 0.1, 0, 0, 0, 12);
  }

  // 50kgのLPガス容器2本、調整器、ホース、転倒をふせぐ鎖、検針メーター(裏の壁ぞい)
  const bottle = () => { // 絵が高さどおりに巻きつくようにする
    const g = new THREE.LatheGeometry([[0.001, 0.03], [0.14, 0.03], [0.17, 0.06], [0.1845, 0.12], [0.1845, 0.6], [0.188, 0.605], [0.188, 0.625], [0.1845, 0.63], [0.1845, 1.02], [0.172, 1.1], [0.13, 1.17], [0.07, 1.2], [0.001, 1.21]].map(([r, y]) => new THREE.Vector2(r, y)), 28);
    for (let i = 0; i < g.attributes.uv.count; i++) g.attributes.uv.setY(i, g.attributes.position.getY(i) / 1.25);
    return g;
  };
  function gas(x, z, g) {
    box(1, 0.34, 0.5, M.concrete, x, g - 0.08, z);
    for (const s of [-1, 1]) {
      const px = x + s * 0.22, y = g + 0.09;
      put(bottle(), M.gas, px, y, z, 0, s * 0.35, 0);
      cyl(0.135, 0.135, 0.05, drain, px, y + 0.025, z, 0, 0, 0, 20);
      put(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 18, 1, true, 0.6, 4.9), M.gasCap, px, y + 1.28, z, 0, s * 0.8, 0);
      cyl(0.022, 0.026, 0.12, copper, px, y + 1.25, z, 0, 0, 0, 10);
      cyl(0.03, 0.03, 0.025, M.black, px, y + 1.33, z, 0, 0, 0, 12);
      beam([px, y + 1.28, z], [x, g + 1.62, z + 0.18], 0.009, M.black, 6);
      for (let k = 0; k < 9; k++) put(new THREE.TorusGeometry(0.014, 0.0035, 4, 8).scale(1.5, 1, 1), M.metal, px - 0.16 + k * 0.04, g + 1.09 - Math.sin((k / 8) * Math.PI) * 0.03, z - 0.192, k % 2 ? HALF : 0, 0, 0);
    }
    cyl(0.06, 0.06, 0.05, M.metal, x, g + 1.64, z + 0.18, HALF, 0, 0, 18);
    box(0.12, 0.05, 0.05, M.metal, x, g + 1.64, z + 0.18);
    round(0.24, 0.2, 0.13, 0.02, ivory, x + 0.5, g + 1.52, z + 0.17);
    box(0.12, 0.05, 0.006, M.black, x + 0.5, g + 1.55, z + 0.103);
    cyl(0.013, 0.013, 0.34, ivory, x + 0.24, g + 1.64, z + 0.2, 0, 0, HALF, 8);
    cyl(0.013, 0.013, 1.4, ivory, x + 0.56, g + 0.72, z + 0.2, 0, 0, 0, 8);
  }

  // reach は道までの距離。戻り値は、玄関前の敷石が始まる位置
  function house(x, z, turn, seed, reach = 9) {
    // 下の壁と上の壁: 焼杉、下見板、しっくい、土壁、吹き付け
    const [walls, upper] = [[M.sugi, M.plaster], [M.shitami, M.plaster], [M.plaster, M.plaster], [M.mortar, M.mortar], [M.shitami, M.earth], [M.sugi, M.plaster], [M.shitami, M.mortar], [M.sugi, M.earth], [M.earth, M.earth], [M.shitami, M.plaster]][(seed * 7) % 10];
    const shape = ['irimoya', 'gable', 'irimoya', 'hip'][seed % 4];
    const roof = [M.tile, M.mossTile, M.tile, M.brownTile, M.tile, M.tile, M.mossTile][seed % 7];
    sash = seed % 5 === 2 ? M.paintSilver : tea;
    const empty = seed % 9 === 4; // 空き家
    const two = seed % 3 === 0, h = two ? 5.4 : 3, F = 0.3;
    const entry = walls === M.mortar || seed % 5 === 2 ? 'modern' : seed % 2 && reach > 6.8 ? 'gable' : 'pent';
    const base = height(x, z);
    at(x, z, turn);
    const lie = (lx, lz) => { const p = world(lx, lz); return height(p.x, p.z) - base; }; // その場の地面の高さ

    // ---- 基礎と犬走り ----
    box(6.92, 0.7, 5.92, M.concrete, 0, -0.05, 0);
    box(7.04, 0.03, 6.04, sash, 0, F + 0.005, 0); // 水切り
    box(7.9, 0.5, 6.9, M.concrete, 0, -0.2, 0); // 犬走り
    box(7.7, 3.8, 6.7, M.block, 0, -2.3, 0); // 坂でも浮かないように深く
    for (const s of [-1, 1]) { // 床下の換気口
      for (const px of [-2.6, -0.9, 0.5]) { box(0.42, 0.14, 0.02, M.black, px, 0.165, s * 2.965); for (let i = -4; i <= 4; i++) box(0.012, 0.14, 0.012, M.rust, px + i * 0.046, 0.165, s * 2.98); }
      for (const pz of [-1.9, 1.9]) { box(0.02, 0.14, 0.42, M.black, s * 3.465, 0.165, pz); for (let i = -4; i <= 4; i++) box(0.012, 0.14, 0.012, M.rust, s * 3.48, 0.165, pz + i * 0.046); }
    }
    // ---- 壁と柱 ----
    const split = two ? 3.05 : 2.05;
    if (upper !== walls) {
      box(7, split, 6, walls, 0, split / 2 + F, 0);
      box(6.97, h - split, 5.97, upper, 0, split + (h - split) / 2 + F, 0);
      box(7.08, 0.1, 6.08, M.dark, 0, split + F, 0);
    } else {
      box(7, h, 6, walls, 0, h / 2 + F, 0);
      box(7.05, 0.8, 6.05, seed % 2 ? M.sugi : M.concrete, 0, F + 0.4, 0); // 腰板
      box(7.09, 0.035, 6.09, M.dark, 0, F + 0.81, 0);
    }
    if (walls !== M.mortar) { // 見えている柱と梁
      for (const px of [-3.48, 3.48]) {
        for (const pz of [-2.98, 0.02, 2.98]) box(0.13, h, 0.13, M.dark, px, h / 2 + F, pz);
        box(0.09, 0.13, 6, M.dark, px, h + 0.2, 0);
      }
      for (const px of [-1.75, 1.3]) box(0.12, h, 0.1, M.dark, px, h / 2 + F, -2.98);
      for (const pz of [-2.98, 2.98]) box(7, 0.13, 0.09, M.dark, 0, h + 0.2, pz);
    }
    // ---- 大屋根 ----
    if (shape !== 'gable') hip(8.6, 7.7, 2.15, h + 0.42, roof, shape === 'irimoya' ? 0.5 : 1, upper);
    else {
      gable(8, 7.2, 1.9, h + 0.3, roof, upper, 0.22, 0.52);
      cyl(0.16, 0.16, 8.1, roof, 0, h + 2.18, 0, 0, 0, HALF);
      for (const s of [-1, 1]) { // 妻の換気口
        box(0.06, 0.42, 0.56, M.dark, s * 3.5, h + 1.15, 0);
        for (let i = -2; i <= 2; i++) box(0.09, 0.03, 0.52, M.white, s * 3.5, h + 1.15 + i * 0.08, 0, 0, 0, s * 0.5);
      }
    }

    // ---- 表の下屋(縁側の上。下屋玄関なら玄関まで続く) ----
    const eaveY = two ? 3.42 : 3.22, full = entry === 'pent', px0 = -3.85, px1 = full ? 3.85 : 0.66;
    const gutter = pent((px0 + px1) / 2, px1 - px0, 3, eaveY, 1.42, 0.38, roof, 1);
    const beamY = eaveY - 0.47;
    for (const px of full ? [-3.6, 0.64, 3.5] : [-3.6, 0.5]) { // 柱は束石の上に立つ
      const g = lie(px, 4.15);
      box(0.12, beamY - g - 0.12, 0.12, M.wood, px, (beamY + g + 0.12) / 2, 4.15);
      box(0.28, 0.36, 0.28, M.stone, px, g - 0.06, 4.15);
      beam([px, beamY - 0.4, 4.15], [px, beamY, 3.8], 0.03, M.wood, 5); // 方づえ
    }
    box(px1 - px0 - 0.3, 0.14, 0.12, M.wood, (px0 + px1) / 2, beamY, 4.15); // 桁
    const spout = lie(px0 + 0.1, gutter.z);
    cyl(0.03, 0.03, gutter.y - spout, pvc, px0 + 0.1, (gutter.y + spout) / 2, gutter.z, 0, 0, 0, 8);
    cyl(0.05, 0.05, 0.1, pvc, px0 + 0.1, gutter.y - 0.04, gutter.z);
    cyl(0.07, 0.07, 0.05, drain, px0 + 0.1, spout + 0.02, gutter.z);

    // ---- 縁側と掃き出し窓 ----
    for (let i = 0; i < 6; i++) box(4.2, 0.035, 0.15, M.wood, -1.62, 0.6, 3.1 + i * 0.157); // 板を1枚ずつ
    box(4.22, 0.11, 0.05, M.wood, -1.62, 0.56, 3.98);
    for (const px of [-3.64, -2.3, -0.94, 0.4]) { const g = lie(px, 3.9); box(0.09, 0.56 - g, 0.09, M.dark, px, (0.56 + g) / 2, 3.9); box(0.22, 0.3, 0.22, M.stone, px, g - 0.08, 3.9); }
    const step = lie(-1.2, 4.35);
    put(new THREE.DodecahedronGeometry(0.42, 1).scale(1.1, 0.36, 0.62), M.stone, -1.2, step + 0.08, 4.38); // 沓脱石
    box(3.3, 2.06, 0.06, M.dark, -1.15, 1.68, 3.02);
    for (let i = 0; i < 4; i++) {
      const dx = -2.35 + i * 0.8, dz = 3.07 + (i === 1 || i === 2 ? 0.035 : 0), paper = seed % 2 ? i === 0 || i === 3 : i === 3;
      plane(0.74, 1.86, paper ? M.shoji : M.windowLit, dx, 1.7, dz, 0, 0, 0);
      for (const e of [-0.385, 0.385]) box(0.05, 1.96, 0.04, sash, dx + e, 1.7, dz + 0.008);
      for (const y of [0.76, 1.28, 2.64]) box(0.8, y < 1 ? 0.1 : 0.05, 0.04, sash, dx, y, dz + 0.008);
    }
    for (const y of [0.66, 2.7]) box(3.4, 0.06, 0.16, sash, -1.15, y, 3.07);
    box(0.6, 2.06, 0.16, upper === M.mortar ? sash : M.wood, -3.14, 1.68, 3.08); // 雨戸の戸袋
    for (let i = -3; i <= 3; i++) box(0.58, 0.018, 0.02, M.black, -3.14, 1.68 + i * 0.28, 3.165);

    // ---- 玄関 ----
    const porch = (w, z0, z1) => { // たたきと、上がり段
      const deep = Math.min(lie(1.95, z1), 0) - 0.3, g = lie(1.95, z1 + 0.2);
      box(w, F - 0.02 - deep, z1 - z0, M.concrete, 1.95, (F - 0.02 + deep) / 2, (z0 + z1) / 2);
      box(w - 0.12, 0.012, z1 - z0 - 0.1, M.stone, 1.95, F - 0.016, (z0 + z1) / 2);
      box(w - 0.4, 0.5, 0.36, M.stone, 1.95, Math.max(0.13, g + 0.1) - 0.25, z1 + 0.18);
    };
    let front; // 敷石の始まり
    if (entry === 'gable') { // 壁から張り出した、切妻の玄関
      const D = 1.15, zf = 3 + D, W = 2.3, top = 2.95, rise = two ? 0.7 : 0.44, low = Math.min(lie(0.9, zf), lie(3, zf), 0) - 0.3;
      box(W, F - low, D, M.concrete, 1.95, (F + low) / 2, 2.98 + D / 2);
      box(W, top - F, D, walls, 1.95, (top + F) / 2, 3 + D / 2);
      if (upper !== walls) box(W + 0.02, 0.4, D + 0.02, upper, 1.95, top - 0.2, 3 + D / 2);
      for (const e of [-1, 1]) {
        box(0.13, top - F, 0.13, M.wood, 1.95 + e * (W / 2 - 0.03), (top + F) / 2, zf);
        box(0.03, 0.75, 0.5, frosted, 1.95 + e * (W / 2 + 0.005), 1.75, 3 + D / 2); // わきの格子窓
        for (let k = -3; k <= 3; k++) box(0.03, 0.8, 0.018, M.wood, 1.95 + e * (W / 2 + 0.025), 1.75, 3 + D / 2 + k * 0.075);
        for (const v of [1.36, 2.14]) box(0.06, 0.05, 0.6, M.wood, 1.95 + e * (W / 2 + 0.02), v, 3 + D / 2);
      }
      slidingDoor(1.95, F, zf + 0.02);
      const mid = world(1.95, 3 + D / 2 + 0.25);
      at(mid.x, mid.z, turn + HALF, base);
      gable(D + 1.2, W + 0.15, rise, top, roof, upper, 0.1, 0.62);
      at(x, z, turn);
      porch(2.5, zf, zf + 0.95);
      for (const e of [-1, 1]) { // 軒を受ける柱
        box(0.11, top - F, 0.11, M.wood, 1.95 + e * 1.13, (top + F) / 2, zf + 0.56);
        box(0.2, 0.1, 0.2, M.stone, 1.95 + e * 1.13, F + 0.02, zf + 0.56);
        beam([1.95 + e * 1.13, top - 0.06, zf], [1.95 + e * 1.13, top - 0.06, zf + 0.56], 0.05, M.wood, 6);
      }
      box(W + 0.1, 0.13, 0.11, M.wood, 1.95, top - 0.05, zf + 0.56);
      entryTrim(3, F, zf + 0.07);
      front = zf + 1.5;
    } else if (entry === 'pent') {
      slidingDoor(1.95, F, 3);
      porch(2.5, 3, 4.3);
      entryTrim(3.2, F, 3.02);
      front = 4.85;
    } else { // 洋風のドア、袖のガラス、平らな庇
      box(1.5, 2.2, 0.07, sash, 1.95, F + 1.1, 3.02);
      box(0.9, 2.06, 0.045, M.wood, 2.18, F + 1.06, 3.065);
      for (const dx of [-0.21, 0.21]) for (const [y, hh] of [[0.55, 0.72], [1.5, 0.9]]) { box(0.32, hh, 0.012, M.dark, 2.18 + dx, F + y, 3.09); box(0.25, hh - 0.08, 0.014, M.wood, 2.18 + dx, F + y, 3.096); }
      box(0.38, 2.04, 0.018, frosted, 1.47, F + 1.06, 3.07);
      for (let y = 0.3; y < 2.1; y += 0.28) box(0.38, 0.016, 0.02, sash, 1.47, F + y, 3.085);
      round(0.045, 0.22, 0.02, 0.008, M.metal, 1.82, F + 1.02, 3.1);
      round(0.13, 0.022, 0.03, 0.01, M.metal, 1.87, F + 1.06, 3.13); // レバー
      cyl(0.01, 0.01, 0.02, M.black, 1.82, F + 0.95, 3.112, HALF, 0, 0, 8);
      box(0.3, 0.05, 0.012, M.black, 2.18, F + 0.95, 3.1); // 郵便受け口
      box(2.5, 0.13, 1.35, M.mortar, 1.95, F + 2.5, 3.67);
      box(2.56, 0.16, 0.04, sash, 1.95, F + 2.5, 4.36);
      for (const e of [-1, 1]) box(0.04, 0.16, 1.37, sash, 1.95 + e * 1.27, F + 2.5, 3.68);
      box(0.16, 2.44, 0.5, walls === M.mortar ? M.mortar : M.concrete, 3.1, F + 1.22, 4); // 袖壁
      porch(2.6, 3, 4.35);
      entryTrim(2.88, F, 3.02);
      front = 4.9;
    }
    if (!empty) { // かさ立て
      const ux = entry === 'gable' ? 1 : 0.86, uz = entry === 'gable' ? 4.42 : 3.22;
      cyl(0.11, 0.09, 0.42, M.teal, ux, F + 0.21, uz, 0, 0, 0, 16);
      for (const [dx, t, m] of [[0.02, 0.12, M.black], [-0.03, -0.1, M.red]]) { cyl(0.022, 0.012, 0.72, m, ux + dx, F + 0.42, uz, 0.08, 0, t, 7); put(new THREE.TorusGeometry(0.035, 0.008, 5, 10, Math.PI), M.wood, ux + dx - t * 0.45, F + 0.79, uz); }
    }

    // ---- 2階: 窓と、屋根に置いたアルミのベランダ ----
    if (two) {
      windowUnit(-1.8, 4.55, 3, 0, 1.8, 1.2, seed % 2 === 0);
      windowUnit(1.6, 4.55, 3, 0, 1.6, 1);
      const D = 1.15, y0 = 3.62, z1 = 3.04 + D;
      box(3.3, 0.06, D, M.paintSilver, -1.8, y0, 3.08 + D / 2);
      for (let i = 0; i < 8; i++) box(3.2, 0.012, 0.11, ivory, -1.8, y0 + 0.036, 3.2 + i * 0.135);
      for (const px of [-3.4, -1.8, -0.2]) { box(0.06, 0.55, 0.06, sash, px, y0 - 0.22, z1); box(0.06, 1.05, 0.06, sash, px, y0 + 0.5, z1); }
      for (const v of [0.14, 1.02]) { box(3.3, 0.05, 0.05, sash, -1.8, y0 + v, z1); for (const e of [-1, 1]) box(0.05, 0.05, D, sash, -1.8 + e * 1.62, y0 + v, 3.08 + D / 2); }
      for (let i = -15; i <= 15; i++) box(0.022, 0.86, 0.022, sash, -1.8 + i * 0.105, y0 + 0.58, z1);
      for (const e of [-1, 1]) for (let i = 1; i < 9; i++) box(0.022, 0.86, 0.022, sash, -1.8 + e * 1.62, y0 + 0.58, 3.08 + i * 0.12);
    }
    // ---- 横の窓と、霧よけの庇 ----
    for (const s of [-1, 1]) {
      const shade = (y, pz) => { box(0.5, 0.03, 1.8, M.tin, s * 3.7, y, pz, 0, 0, -s * 0.28); for (const e of [-0.78, 0.78]) box(0.36, 0.13, 0.04, M.dark, s * 3.66, y - 0.09, pz + e); };
      windowUnit(s * 3.5, 1.75, -0.8, s * HALF, 1.4, 1.05);
      shade(2.46, -0.8);
      if (two) { windowUnit(s * 3.5, 4.5, 0.8, s * HALF, 1.4, 1.05, seed % 5 === 1); shade(5.16, 0.8); }
    }

    // ==== 家の裏 ====
    const back = -3, bath = seed % 3 !== 1 && Math.abs(lie(2.4, -4.8) - lie(2.4, -3)) < 1.2;
    const shadeBack = (px, y, w) => { box(w, 0.03, 0.44, M.tin, px, y, back - 0.2, -0.28); for (const e of [-1, 1]) box(0.04, 0.13, 0.34, M.dark, px + e * (w / 2 - 0.15), y - 0.09, back - 0.16); };
    // 勝手口: 上半分がガラスのアルミの戸、石段、トタンの庇
    box(0.92, 2.08, 0.06, sash, -2.45, F + 1.04, back - 0.02);
    box(0.78, 1, 0.03, ivory, -2.45, F + 0.55, back - 0.055);
    box(0.7, 0.85, 0.015, frosted, -2.45, F + 1.52, back - 0.055);
    for (const v of [0.07, 1.06, 1.98]) box(0.78, 0.06, 0.04, sash, -2.45, F + v, back - 0.06);
    for (const e of [-1, 1]) box(0.05, 1.98, 0.04, sash, -2.45 + e * 0.37, F + 1.02, back - 0.06);
    cyl(0.026, 0.026, 0.05, M.metal, -2.15, F + 0.98, back - 0.1, HALF, 0, 0, 14);
    box(1.1, 0.5, 0.62, M.concrete, -2.45, -0.06, back - 0.38);
    pent(-2.45, 1.6, back, 2.82, 0.85, 0.2, M.tin, -1);
    for (const e of [-1, 1]) beam([-2.45 + e * 0.7, 2.2, back - 0.02], [-2.45 + e * 0.7, 2.58, back - 0.7], 0.018, M.dark, 6);
    round(0.12, 0.16, 0.1, 0.02, M.lamp, -1.92, 2.2, back - 0.06);
    // 台所の窓と面格子、換気扇のフードと油のあと
    windowUnit(-0.75, 1.82, back, Math.PI, 1.5, 0.85, true);
    grille(-0.75, 1.82, back, Math.PI, 1.6, 0.95);
    shadeBack(-0.75, 2.46, 1.95);
    round(0.34, 0.3, 0.2, 0.03, M.scuffed, 0.6, 2.5, back - 0.1);
    box(0.28, 0.02, 0.15, M.black, 0.6, 2.345, back - 0.11);
    for (let i = 0; i < 5; i++) box(0.035, 0.12 + (i % 3) * 0.12, 0.004, tea, 0.48 + i * 0.06, 2.27 - (i % 3) * 0.06, back - 0.004);
    gas(0.62, back - 0.28, 0.05);
    // 風呂場の張り出し
    let wet = back;
    if (bath) {
      const D = 1.45, z0 = back - D, low = Math.min(lie(1.5, z0), lie(3.4, z0), 0) - 0.3;
      box(2.1, 0.5 - low, D, M.concrete, 2.42, (0.5 + low) / 2, back - D / 2);
      box(2.06, 1.95, D - 0.02, seed % 2 ? M.mortar : M.tin, 2.42, 1.42, back - D / 2 + 0.01);
      pent(2.42, 2.4, back, 2.86, D + 0.28, 0.36, M.tin, -1);
      for (const px of [1.38, 3.46]) box(0.08, 1.96, 0.08, sash, px, 1.42, z0);
      wet = z0;
      const c = world(2.42, back - D / 2);
      solid(c.x, c.z, turn, 2.1, D);
    }
    windowUnit(2.85, 1.85, wet, Math.PI, 0.8, 0.62);
    box(0.78, 0.6, 0.01, frosted, 2.85, 1.85, wet - 0.047);
    grille(2.85, 1.85, wet, Math.PI, 0.86, 0.7);
    // 給湯器: 排気口、保温材を巻いた配管、バルブ
    const hx = 1.85;
    round(0.4, 0.58, 0.2, 0.015, M.scuffed, hx, 1.5, wet - 0.12);
    box(0.2, 0.07, 0.03, M.metal, hx, 1.7, wet - 0.225);
    box(0.17, 0.045, 0.034, M.black, hx, 1.7, wet - 0.225);
    for (let i = 0; i < 4; i++) box(0.26, 0.008, 0.01, M.black, hx, 1.36 + i * 0.024, wet - 0.222);
    box(0.13, 0.05, 0.004, M.yellow, hx - 0.08, 1.56, wet - 0.222);
    for (const [dx, r, m] of [[-0.12, 0.024, ivory], [-0.05, 0.024, ivory], [0.04, 0.013, copper], [0.11, 0.013, ivory]]) {
      cyl(r, r, 1.1, m, hx + dx, 0.66, wet - 0.1, 0, 0, 0, 8);
      if (r < 0.02) { cyl(0.02, 0.02, 0.04, M.metal, hx + dx, 1.08, wet - 0.1); box(0.06, 0.012, 0.012, M.red, hx + dx, 1.08, wet - 0.13); }
    }
    box(0.34, 0.05, 0.1, M.metal, hx, 1.2, wet - 0.08);
    // 便所の臭突: 壁ぞいに屋根の上までのびる管と、風でまわる頭
    if (seed % 2 === 0) {
      const px = 1.22, up = h + 1.5, pz = back - 0.95;
      cyl(0.05, 0.05, up, pvc, px, up / 2 + 0.1, pz, 0, 0, 0, 12);
      cyl(0.09, 0.09, 0.14, pvc, px, up + 0.17, pz, 0, 0, 0, 14);
      cyl(0.11, 0.05, 0.05, pvc, px, up + 0.27, pz, 0, 0, 0, 14);
      for (const v of [2.1, h - 0.2]) { box(0.02, 0.02, 0.92, M.metal, px, v, back - 0.47); box(0.13, 0.03, 0.13, M.metal, px, v, pz); }
    }
    if (two) {
      windowUnit(-1.9, 4.5, back, Math.PI, 1.5, 1);
      windowUnit(1.6, 4.5, back, Math.PI, 1.1, 0.8, seed % 2 === 1);
      shadeBack(-1.9, 5.16, 1.9);
      shadeBack(1.6, 5.06, 1.5);
    }
    // 立水栓と流し、巻いたホース
    const tx = -3.4, tz = back - 0.75, tg = Math.max(lie(tx, tz), 0.05);
    box(0.1, 1.25, 0.1, M.concrete, tx, tg + 0.33, tz + 0.2);
    cyl(0.014, 0.014, 0.12, M.metal, tx, tg + 0.82, tz + 0.1, HALF, 0, 0, 8);
    cyl(0.012, 0.012, 0.07, M.metal, tx, tg + 0.79, tz + 0.05);
    box(0.06, 0.012, 0.016, M.metal, tx, tg + 0.87, tz + 0.11);
    for (const [w, d, dx, dz] of [[0.56, 0.06, 0, 0.16], [0.56, 0.06, 0, -0.28], [0.06, 0.5, 0.28, -0.06], [0.06, 0.5, -0.28, -0.06]]) box(w, 0.4, d, M.concrete, tx + dx, tg, tz + dz);
    box(0.54, 0.1, 0.46, M.concrete, tx, tg - 0.02, tz - 0.06);
    cyl(0.04, 0.04, 0.01, M.black, tx, tg + 0.035, tz - 0.06);
    if (!empty) {
      for (let k = 0; k < 4; k++) put(new THREE.TorusGeometry(0.17, 0.013, 6, 22), M.teal, tx + 0.02, tg + 0.62 - k * 0.012, tz + 0.27 + k * 0.004, 0, 0, k * 0.3);
      // ゴミ箱、つっかけ、ビールケース
      for (const [px, m] of [[-1.6, bin], [-1.14, ivory]]) { cyl(0.2, 0.165, 0.5, m, px, 0.3, back - 0.28, 0, 0, 0, 20); cyl(0.212, 0.212, 0.05, m, px, 0.57, back - 0.28, 0, 0, 0, 20); box(0.12, 0.025, 0.03, m, px, 0.605, back - 0.28); }
      living.sandals(-2.5, 0.21, back - 0.45, Math.PI, seed % 2 ? M.teal : M.dark);
      if (seed % 3 !== 2) for (let k = 0; k < 2; k++) {
        const y = 0.19 + k * 0.3;
        for (const e of [-1, 1]) { box(0.44, 0.28, 0.02, crate, -0.5, y, back - 0.28 + e * 0.17); box(0.02, 0.28, 0.34, crate, -0.5 + e * 0.21, y, back - 0.28); }
        box(0.43, 0.02, 0.33, crate, -0.5, y - 0.13, back - 0.28);
        for (let i = 0; i < 12; i++) cyl(0.026, 0.03, 0.25, tea, -0.65 + (i % 4) * 0.1, y + 0.02, back - 0.39 + Math.floor(i / 4) * 0.11, 0, 0, 0, 8);
      }
    }
    // ---- 横の壁: 室外機、はしご、電力量計 ----
    kit.outdoorUnit(-3.72, 0.05, 1.6, -HALF);
    box(0.07, 1.75, 0.09, ivory, -3.54, 1.35, 2.08);
    box(0.07, 0.09, 0.2, ivory, -3.54, 2.2, 2.02);
    if (!empty && seed % 2) { // 横にかけたアルミのはしご
      const sx = 3.58, y = 0.62;
      for (const v of [0, 0.34]) box(0.03, 0.06, 2.6, M.metal, sx, y + v, 1.45);
      for (let k = 0; k < 8; k++) cyl(0.014, 0.014, 0.34, M.metal, sx, y + 0.17, 0.3 + k * 0.33, 0, 0, 0, 8);
      for (const d of [0.5, 2.4]) box(0.1, 0.03, 0.03, M.rust, sx - 0.03, y - 0.04, d);
    }
    round(0.13, 0.34, 0.22, 0.02, M.scuffed, -3.57, 1.85, 2.6);
    cyl(0.075, 0.075, 0.05, M.glass, -3.65, 1.9, 2.6, 0, 0, HALF, 18);
    cyl(0.018, 0.018, h - 1.8, tea, -3.54, 2 + (h - 1.8) / 2, 2.6, 0, 0, 0, 8);
    // 雨どい: たてどいと地面のます
    for (const [px, pz] of [[3.6, -2.75], [-3.6, -2.75], ...(two ? [[3.6, 2.75]] : [])]) {
      const g = Math.max(0.05, lie(px, pz));
      cyl(0.038, 0.038, h + 0.12, pvc, px, h / 2 + 0.1, pz, 0, 0, 0, 10);
      beam([px, h + 0.14, pz], [px * 1.17, h + 0.3, pz], 0.036, pvc, 8);
      for (const y of [0.9, h / 2 + 0.4, h - 0.4]) box(0.1, 0.025, 0.1, M.metal, px, y, pz);
      box(0.3, 0.1, 0.3, M.concrete, px * 1.02, g, pz);
      for (let i = -2; i <= 2; i++) box(0.018, 0.012, 0.22, M.black, px * 1.02 + i * 0.045, g + 0.052, pz);
    }
    // テレビとBSのアンテナ
    cyl(0.022, 0.022, 1.3, M.metal, 2, h + 2.95, 0, 0, 0, 0, 8);
    box(0.02, 0.02, 1, M.metal, 2, h + 3.5, 0);
    for (let i = -3; i <= 3; i++) box(0.5 - Math.abs(i) * 0.04, 0.012, 0.012, M.metal, 2, h + 3.51, i * 0.16);
    if (seed % 2) { put(new THREE.SphereGeometry(0.24, 20, 8, 0, 7, 0, 0.9).scale(1, 0.5, 1), M.white, -3.72, h - 0.45, 2.75, 1.1, -0.5, 0); beam([-3.5, h - 0.6, 2.75], [-3.72, h - 0.5, 2.75], 0.015, M.metal, 6); }
    solid(x, z, turn, 7.1, 6.1);

    // ---- 生け垣、灯籠 ----
    if ((seed + 1) % 3) for (let i = 0; i < 8; i++) living.bush(-5.1, lie(-5.1, -2.5 + i * 0.75) + 0.45, -2.5 + i * 0.75, 0.48 + (i % 3) * 0.07, seed + i);
    if (seed % 4 === 3 && !empty) {
      const gy = lie(-4.5, 4.9);
      for (const [r0, r1, hh, y] of [[0.24, 0.28, 0.14, 0.07], [0.1, 0.12, 0.62, 0.44], [0.26, 0.16, 0.12, 0.8]]) cyl(r0, r1, hh, M.stone, -4.5, gy + y, 4.9, 0, 0, 0, 6);
      for (const [dx, dz] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) box(0.07, 0.26, 0.07, M.stone, -4.5 + dx, gy + 0.98, 4.9 + dz);
      put(new THREE.ConeGeometry(0.38, 0.26, 6), M.stone, -4.5, gy + 1.23, 4.9);
      cyl(0.03, 0.07, 0.14, M.stone, -4.5, gy + 1.42, 4.9);
      for (const [dx, dz, r] of [[0.7, 0.2, 0.3], [-0.5, 0.5, 0.22], [1.1, -0.2, 0.18]]) put(new THREE.DodecahedronGeometry(r, 1).scale(1.3, 0.7, 1), M.stone, -4.5 + dx, lie(-4.5 + dx, 4.9 + dz) + 0.06, 4.9 + dz, 0, dx * 7, 0);
    }
    if (empty) { // 雨戸を打ち付けて、草が伸びている
      for (let i = 0; i < 4; i++) box(0.8, 2, 0.05, M.sugi, -2.35 + i * 0.8, 1.7, 3.15 + (i % 2) * 0.03);
      for (const y of [1.1, 2.2]) box(3.3, 0.14, 0.04, M.wood, -1.15, y, 3.22, 0, 0, y > 2 ? 0.02 : -0.03);
      for (let i = 0; i < 34; i++) { const bx = -4.8 + (i * 2.9) % 9.6, bz = 4.6 + (i % 5) * 0.4; living.bush(bx, lie(bx, bz) + 0.15, bz, 0.22 + (i % 4) * 0.1, i); }
      living.junk(-3.6, -5.1, base, seed);
      return front;
    }
    // ---- 暮らしの跡 ----
    if (seed % 3 !== 2) living.laundry(-2.4, 5, base, seed);
    if (seed % 2 === 0) living.bicycle(4.6, 1.2, base, HALF);
    living.sandals(-1.15, step + 0.25, 4.38, seed * 0.1, seed % 2 ? M.blue : M.red);
    living.sandals(1.8, F + 0.01, front - 1.05, 0, M.dark);
    if (seed % 3 !== 0) living.teaTime(-2.8, 0.625, 3.5, seed);
    living.pot(3.8, 3.6, base, seed);
    living.pot(3.75, 4.5, base, seed + 3, 0.75);
    living.mailbox(3.9, 5.1, base);
    if (seed % 4 === 1) living.tools(-4.6, 3.8, base);
    // 夏の家: 日よけのよしずを立てかけ、軒に風鈴をつるす
    if (seed % 3 !== 1) living.yoshizu(-4.1, lie(-4.1, 3.75), 3.75, seed % 2 ? 1.5 : 1.9, 2.1); // 縁側のはしの窓の前
    if (seed % 2 === 1) living.furin(-1.6, beamY - 0.05, 3.9, seed);
    if (seed % 4 === 2) living.onions(-3.2, beamY - 0.06, 4.05);
    if (seed % 3 === 1) living.junk(-3.6, -5.1, base, seed);
    if (seed % 4 === 0) { // 煙突の煙
      cyl(0.1, 0.1, 1.5, M.rust, -2.4, h + 1.9, -0.9, 0, 0, 0, 14);
      cyl(0.16, 0.12, 0.08, M.rust, -2.4, h + 2.75, -0.9, 0, 0, 0, 14);
      living.smoke(-2.4, h + 2.8, -0.9);
    }
    if (seed % 4 === 3 && Math.abs(lie(3.5, -3)) + Math.abs(lie(6.5, 1)) < 0.6) { // 増築した車庫: シャッターとトタン屋根
      box(3, 2, 4, M.concrete, 5.05, -0.96, -1);
      box(3, 2.4, 4, M.shitami, 5.05, 1.22, -1);
      box(3.4, 0.07, 4.5, M.tin, 5.15, 2.6, -1, 0, 0, -0.14);
      for (let pz = -3.1; pz < 1.3; pz += 0.5) cyl(0.022, 0.022, 3.4, M.tin, 5.15, 2.645, pz, 0, 0, HALF - 0.14, 6);
      box(2.6, 2.06, 0.05, M.shutter, 5.05, 1.08, 1.01);
      for (const e of [-1, 1]) box(0.1, 2.1, 0.1, M.metal, 5.05 + e * 1.32, 1.09, 1.03);
      box(2.8, 0.26, 0.2, M.scuffed, 5.05, 2.2, 1.06);
      box(0.4, 0.05, 0.03, M.black, 5.05, 0.4, 1.05);
      const c = world(5.05, -1);
      solid(c.x, c.z, turn, 3, 4);
    }
    // ---- 家庭菜園と物置 ----
    const beds = [3.8, 5.9].flatMap((a) => [5.6, 7].map((b) => lie(a, b)));
    if (reach > 8.4 && Math.max(...beds) - Math.min(...beds) < 0.7) {
      kit.drape(2.4, 0.3, 1.6, M.soil, 4.9, 6.3, 0.1);
      for (let i = 0; i < 6; i++) { const vx = 4.1 + (i % 3) * 0.8, vz = 5.9 + Math.floor(i / 3) * 0.8; vegetable((seed + (i > 2 ? 1 : 0)) % 3, vx, lie(vx, vz) + 0.09, vz, i + seed); }
    }
    if (seed % 2 && seed % 3 !== 1 && Math.abs(lie(-6, -5.2)) + Math.abs(lie(-4, -3.6)) < 0.6) { // 鉄の物置: ブロックの上にのせた、引き戸の箱
      const X = -5.1, Z = -4.8, g = Math.max(lie(X - 0.9, Z), lie(X + 0.9, Z), lie(X, Z)), body = bodies[seed % 3];
      for (const a of [-0.8, 0.8]) for (const b of [-0.55, 0.55]) box(0.39, 0.6, 0.19, M.block, X + a, g - 0.15, Z + b);
      box(1.9, 1.85, 1.4, body, X, g + 1.09, Z);
      box(2.04, 0.07, 1.6, body, X, g + 2.06, Z + 0.03, 0.05);
      box(1.96, 0.1, 0.05, tea, X, g + 1.96, Z + 0.72);
      box(1.96, 0.06, 0.05, tea, X, g + 0.2, Z + 0.72);
      for (const e of [-1, 1]) {
        const out = e > 0 ? 0.03 : 0;
        box(0.9, 1.66, 0.025, body, X + e * 0.46, g + 1.08, Z + 0.71 + out);
        for (let k = -2; k <= 2; k++) box(0.012, 1.6, 0.01, tea, X + e * 0.46 + k * 0.15, g + 1.08, Z + 0.727 + out);
      }
      box(0.03, 0.22, 0.02, M.black, X + 0.1, g + 1.05, Z + 0.757);
      const c = world(X, Z);
      solid(c.x, c.z, turn, 1.95, 1.45);
    }
    return front;
  }
  return { house, windowUnit };
}
