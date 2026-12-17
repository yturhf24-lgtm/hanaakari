// 町: 住宅、コンビニ、駅と電車、車、街灯、公園、展望台
import * as THREE from 'three';
import { createLiving } from './living.js';
import { createHouses } from './house.js';
import { createProps } from './props.js';
import { createSouth } from './south.js';
import { createStation } from './station.js';
import { createGoods } from './goods.js';
import { breathe } from './loading.js';
import { createShops } from './shops.js';
import { createPoles } from './poles.js';
import { createCountryside } from './countryside.js';
import { createStreets } from './streets.js';
import { createFields, rail } from './fields.js';
import { createTrain } from './train.js';
import { createToilets } from './toilet.js';
import { createShrine } from './shrine.js';
import { createDetails } from './details.js';
import { createCars } from './cars.js';
import { createVegetables } from './plants.js';
import { height, nearestRoad, canvasTexture, ROADS, ROAD_WIDTH, RAIL_Z, HILL, paddyAt, LOTS } from './terrain.js';

export async function createTown(scene, kit) {
  const { M, put, box, round, cyl, ball, plane, gable, hip, board, at, world, solid, obstacles } = kit;
  const carBody = createCars(kit);
  const vegetable = createVegetables(kit);
  const spots = [];
  const surfaces = []; // 地面より高い足場 (駅のホームなど)
  const lamps = [];
  const HALF = Math.PI / 2;
  const living = createLiving(scene, kit);
  const props = createProps(scene, kit);

  const { house, windowUnit } = createHouses(kit, living, vegetable);
  // 道との境目: 砂利の通路、ブロック塀、表札
  function frontage(x, z, turn, seed, reach, start) {
    at(x, z, turn);
    const base = height(x, z);
    const ground = (px, pz) => { const p = world(px, pz); return height(p.x, p.z) - base; };
    for (let d = start + 0.3; d < reach - 0.2; d += 0.7) {
      const here = world(1.9, d);
      if (Math.abs(here.x) < 19.5 && here.z > 198 && here.z < 220) break; // 駅前広場には敷石をのばさない
      for (let i = 0; i < 3; i++) kit.drape(0.63, 0.16, 0.65, i % 2 ? M.concrete : M.stone, 1.25 + i * 0.66, d, 0.045);
    }
    const wz = Math.min(6.7, reach - 0.6);
    if (seed % 3 === 0) { // 生け垣
      for (let i = 0; i < 8; i++) { const px = -5.1 + i * 0.72; living.bush(px, ground(px, wz) + 0.5, wz, 0.56 + (i % 2) * 0.05, seed + i); }
      return;
    }
    if (seed % 3 === 2) { // 瓦をのせた焼杉の板塀
      for (let px = -5; px <= 5.2; px += 1) {
        if (px > 0.3 && px < 3.5) continue;
        const y = ground(px, wz);
        box(1, 1.3, 0.2, M.stone, px, y - 0.4, wz);
        box(1, 1.3, 0.05, M.sugi, px, y + 0.85, wz);
        box(0.1, 1.45, 0.1, M.dark, px - 0.5, y + 0.85, wz);
        for (const e of [-1, 1]) box(1.02, 0.05, 0.26, M.tile, px, y + 1.58, wz + e * 0.11, e * 0.45);
        cyl(0.055, 0.055, 1.02, M.tile, px, y + 1.66, wz, 0, 0, HALF, 8);
        const c = world(px, wz);
        solid(c.x, c.z, turn, 1, 0.3);
      }
      return;
    }
    for (let px = -5; px <= 5.2; px += 1) {
      if (px > 0.3 && px < 3.5) continue;
      const y = ground(px, wz);
      box(1, 2.2, 0.16, M.block, px, y - 0.2, wz); // 坂でも下にすき間ができない深さ
      box(1.02, 0.09, 0.24, M.concrete, px, y + 0.94, wz);
      const c = world(px, wz);
      solid(c.x, c.z, turn, 1, 0.3);
    }
    for (const px of [0.55, 3.25]) box(0.34, 1.35, 0.34, M.concrete, px, ground(px, wz) + 0.6, wz);
    const name = ['佐藤', '鈴木', '高橋', '田中', '山本', '小林'][seed % 6];
    plane(0.22, 0.36, props.sign(`name-${name}`, 0.22, 0.36, (g, w, h) => {
      g.fillStyle = '#efe9da'; g.fillRect(0, 0, w, h);
      props.text(g, name[0], w / 2, h * 0.3, 280);
      props.text(g, name[1], w / 2, h * 0.72, 280);
    }), 0.55, ground(0.55, wz) + 0.92, wz + 0.175, 0, 0, 0);
  }

  // ---- 車 ----
  // 車を置く場所に、ほかの物がないか
  const clearFor = (x, z, turn) => {
    const c = Math.cos(turn), s = Math.sin(turn);
    for (let i = -4; i <= 4; i++) {
      for (let j = -2; j <= 2; j++) {
        const px = x + c * i * 0.56 + s * j * 0.55, pz = z - s * i * 0.56 + c * j * 0.55;
        const hit = obstacles.some((o) => {
          if (o.w === undefined) return Math.hypot(px - o.x, pz - o.z) < o.r + 0.2;
          const dx = px - o.x, dz = pz - o.z, oc = Math.cos(o.turn), os = Math.sin(o.turn);
          return Math.abs(dx * oc - dz * os) < o.w + 0.15 && Math.abs(dx * os + dz * oc) < o.d + 0.15;
        });
        if (hit || nearestRoad(px, pz).edge < 0.2 || Math.abs(height(px, pz) - height(x, z)) > 0.5) return false;
      }
    }
    return true;
  };
  const driveways = []; // 家の車は、建物がそろってから置く
  function car(x, z, turn, paint, type = 0) {
    kit.onSlope(x, z, turn, 2.6, 1.6);
    carBody(paint, type);
    const { eye, ahead, door } = carBody.seat();
    spots.push({ x: door.x, z: door.z, r: 1.5, label: '運転席に座る', action: { seat: { eye, yaw: Math.atan2(eye.x - ahead.x, eye.z - ahead.z) } } });
    solid(x, z, turn, type ? 3.5 : 3.95, 1.75);
  }

  // ---- 街灯・電柱・自販機 ----
  function lamp(x, z, turn) {
    at(x, z, turn);
    cyl(0.09, 0.14, 5.5, M.metal, 0, 2.25, 0);
    box(0.1, 0.1, 1.2, M.metal, 0, 4.95, 0.55);
    round(0.34, 0.18, 0.6, 0.07, M.metal, 0, 4.9, 1.15);
    box(0.24, 0.04, 0.44, M.lamp, 0, 4.79, 1.15);
    const head = world(0, 1.15);
    lamps.push(new THREE.Vector3(head.x, height(x, z) + 4.5, head.z));
    props.lampGlow(new THREE.Vector3(head.x, height(x, z) + 4.75, head.z));
    props.pool(head.x, head.z, 9);
    obstacles.push({ x, z, r: 0.25 });
  }
  function vending(x, z, turn, variant = 0) {
    props.vending(x, z, turn, variant);
    at(x, z, turn);
    const front = world(0, 1.2);
    spots.push({ x: front.x, z: front.z, r: 1.6, label: '自販機で飲み物を買う', action: { item: 'ラムネ', say: 'ごくごく…ぷはー！' } });
    props.pool(front.x, front.z, 3.6);
  }
  // ---- コンビニ「花灯りマート」 ----
  const doors = [];
  const bright = new THREE.MeshStandardMaterial({ color: 0xf1efe6, roughness: 0.85, emissive: 0x55534c });
  function konbini(cx, cz) {
    const y = height(cx, cz) + 0.14;
    at(cx, cz, 0, y);
    box(17, 0.2, 12, M.concrete, 0, -0.1, 0);
    M.fried ??= new THREE.MeshStandardMaterial({ color: 0xa8622a, roughness: 0.6 });
    const shine = new THREE.MeshStandardMaterial({ color: 0xdedcd4, roughness: 0.22, envMapIntensity: 0.6 }); // みがいた床
    box(16.6, 0.04, 11.6, shine, 0, 0.02, 0);
    // 明るい天井と内壁
    box(16.6, 0.02, 11.6, bright, 0, 3.092, 0);
    box(16.5, 3.08, 0.02, bright, 0, 1.56, -5.69);
    for (const s of [-1, 1]) box(0.02, 3.08, 11.4, bright, s * 8.14, 1.56, 0);
    // 壁
    box(16.8, 3.8, 0.3, M.plaster, 0, 1.9, -5.85);
    solid(cx, cz - 5.85, 0, 16.8, 0.4);
    for (const s of [-1, 1]) {
      box(0.3, 3.8, 11.8, M.plaster, s * 8.3, 1.9, 0);
      solid(cx + s * 8.3, cz, 0, 0.4, 11.8);
      // 正面のガラス
      box(6.7, 2.7, 0.06, M.clear, s * 4.85, 1.65, 5.85);
      box(6.8, 0.35, 0.3, M.metal, s * 4.85, 0.17, 5.85);
      for (let i = 0; i <= 3; i++) box(0.09, 3, 0.16, M.metal, s * (1.5 + i * 2.23), 1.5, 5.85);
      solid(cx + s * 4.9, cz + 5.85, 0, 6.8, 0.4);
    }
    box(17.2, 0.9, 12.2, M.white, 0, 3.55, 0);
    // 正面を横に通る、光る看板の帯
    const fascia = props.sign('fascia', 17.2, 0.9, (g, w, h) => {
      g.fillStyle = '#fdfdfa'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#e8792c'; g.fillRect(0, 2, w, 4);
      g.fillStyle = '#1f8a7d'; g.fillRect(0, h - 9, w, 7);
      props.text(g, '花灯りマート', w / 2, h / 2 - 1, 17, '#14685e');
    }, { glow: 0.3, night: 0.5 });
    plane(17.2, 0.9, fascia, 0, 3.55, 6.13, 0, 0, 0);
    for (const s of [-1, 1]) plane(12.2, 0.9, fascia, s * 8.62, 3.55, 0, 0, s * HALF, 0);
    // ガラスに貼ったポスター
    [['おでん', '#c4302a'], ['新米おにぎり', '#2c6e3a'], ['ATM', '#2056a0'], ['宅配便', '#8a5a20']].forEach(([label, color], i) => {
      plane(0.9, 1.2, props.sign(`ad-${label}`, 0.9, 1.2, (g, w, h) => {
        g.fillStyle = color; g.fillRect(0, 0, w, h);
        g.fillStyle = '#fff'; g.fillRect(24, 180, w - 48, h - 320);
        props.text(g, label, w / 2, 100, Math.min(110, 460 / label.length), '#fff');
        props.text(g, i === 2 ? '24時間' : '好評発売中', w / 2, h / 2 + 40, 76, color);
        props.text(g, '花灯りマート', w / 2, h - 70, 50, '#fff');
      }), [-6.95, -4.8, 4.8, 6.95][i], 1.9, 5.9, 0, 0, 0);
    });
    // 雑誌の棚
    const goods = createGoods(kit, matchMedia('(pointer: coarse)').matches || innerWidth < 768 || navigator.deviceMemory < 8 ? 2048 : 4096);
    goods.row('book', -5.1, 0.72, 5.3, Math.PI, 4.8, { facing: 2, depth: 2, gap: 0.02, rail: 0 });
    goods.row('book', -5.1, 0.3, 5.06, Math.PI, 4.8, { start: 3, facing: 2, depth: 1, gap: 0.02, rail: 0 });
    box(5, 0.7, 0.4, M.metal, -5.1, 0.35, 5.3);
    // ゴミ箱
    ['もえる', 'ペット', 'かん・びん'].forEach((label, i) => {
      box(0.5, 0.12, 0.4, M.black, 2.6 + i * 0.66, -0.04, 6.35); // 台
      round(0.6, 1, 0.5, 0.05, M.paintSilver, 2.6 + i * 0.66, 0.5, 6.35);
      plane(0.42, 0.3, props.sign(`bin-${label}`, 0.42, 0.3, (g, w, h) => {
        g.fillStyle = '#1f8a7d'; g.fillRect(0, 0, w, h);
        props.text(g, label, w / 2, h / 2, Math.min(150, 470 / label.length), '#fff');
      }), 2.6 + i * 0.66, 0.6, 6.61, 0, 0, 0);
      box(0.26, 0.1, 0.02, M.black, 2.6 + i * 0.66, 0.85, 6.61);
    });
    solid(cx + 3.3, cz + 6.35, 0, 2, 0.6);
    for (const [px, label, color] of [[-8, 'おにぎり', '#c4302a'], [-7, 'お弁当', '#2c6e3a'], [7.6, 'ソフト', '#2056a0']]) props.banner(px, -0.08, 7.1, label, color);
    // 横の壁: 配管、電気の箱、メーター、点検口、雨どい、足もとの汚れ止め、積んだカゴ
    for (const s of [-1, 1]) {
      const X = s * 8.46;
      box(0.03, 0.42, 11.8, M.concrete, X, 0.2, 0);
      for (const z of [-5.6, 5.6]) { cyl(0.05, 0.05, 3.1, M.paintSilver, X + s * 0.05, 1.55, z, 0, 0, 0, 10); for (const y of [0.6, 2.4]) box(0.05, 0.04, 0.14, M.metal, X + s * 0.04, y, z); }
      for (const [z, w, h] of [[-3.6, 0.7, 1], [-2.6, 0.45, 0.6]]) { box(0.2, h, w, M.paintSilver, X + s * 0.1, 1.5, z); box(0.01, h - 0.08, w - 0.08, M.paintWhite, X + s * 0.202, 1.5, z); box(0.02, 0.1, 0.03, M.black, X + s * 0.21, 1.5, z + w * 0.32); }
      for (let k = 0; k < 3; k++) cyl(0.018, 0.018, 1.9, M.metal, X + s * 0.03, 2.35, -3.75 + k * 0.1, 0, 0, 0, 7);
      for (const z of [-0.8, 3.2]) { box(0.06, 0.4, 0.5, M.paintSilver, X + s * 0.02, 2.55, z); for (let k = 0; k < 6; k++) box(0.05, 0.012, 0.44, M.metal, X + s * 0.05, 2.4 + k * 0.06, z, 0, 0, s * 0.5); }
      for (let k = 0; k < 4; k++) { for (const e of [-1, 1]) { box(0.5, 0.2, 0.02, M.teal, X + s * 0.36, 0.12 + k * 0.21, 1.2 + e * 0.32); box(0.02, 0.2, 0.64, M.teal, X + s * 0.36 + e * 0.25, 0.12 + k * 0.21, 1.2); } box(0.5, 0.015, 0.64, M.teal, X + s * 0.36, 0.03 + k * 0.21, 1.2); }
    }
    // 裏の室外機
    for (const px of [-5, -3.6, -2.2]) {
      for (const dy of [0.02, 0.72]) kit.outdoorUnit(px, dy, -6.3, Math.PI);
    }
    props.pool(cx, cz + 8, 14, height(cx, cz + 8) + 0.1);
    props.pool(cx, cz + 1, 13, y + 0.08);
    for (let i = -6; i <= 6; i += 4) for (const dz of [-3, 1.5]) box(2.2, 0.05, 0.35, M.glow, i, 3.08, dz);
    for (let fx = -7.8; fx <= 7.8; fx += 1.2) box(0.006, 0.004, 11.4, M.concrete, fx, 0.041, 0);
    for (let fz = -5.4; fz <= 5.4; fz += 1.2) box(16.4, 0.004, 0.006, M.concrete, 0, 0.041, fz);
    [-4.4, -1.4, 1.6].forEach((sx, n) => { // 両側から取れる棚
      box(0.94, 0.12, 4.6, M.paintWhite, sx, 0.08, -1.4);
      box(0.05, 1.62, 4.6, M.paintWhite, sx, 0.86, -1.4);
      for (const z of [-3.7, 0.9]) for (const dx of [-0.02, 0.02]) box(0.06, 1.66, 0.05, M.metal, sx + dx, 0.88, z);
      [0.15, 0.53, 0.91, 1.29].forEach((y, level) => {
        if (level) box(0.86 - level * 0.06, 0.025, 4.58, M.paintWhite, sx, y - 0.014, -1.4);
        for (const side of [-1, 1]) {
          const edge = 0.43 - level * 0.03 + (level ? 0 : 0.03);
          box(0.012, 0.042, 4.58, M.white, sx + side * edge, y - 0.032, -1.4);
          const kind = [['chips', 'chips', 'pack', 'pack'], ['pack', 'cup', 'cup', 'pack'], ['bread', 'bread', 'cup', 'pack']][n][level];
          goods.row(kind, sx + side * (edge - (kind === 'cup' ? 0.07 : 0.06)), y, -1.4, side * HALF, 4.4, { start: level * 3 + (side > 0 ? 2 : 0) + n, facing: kind === 'cup' ? 4 : 3, rail: kind === 'cup' ? 0.078 : 0.068 });
        }
      });
      solid(cx + sx, cz - 1.4, 0, 1, 4.6);
    });
    // 奥の冷蔵ケース: 明るい箱の中に飲み物が並び、ガラス戸ごしに見える
    box(12, 2.4, 0.06, bright, -2, 1.25, -5.62);
    for (const y of [0.16, 2.4]) box(12, y < 1 ? 0.28 : 0.2, 0.72, M.paintSilver, -2, y, -5.28);
    for (const x of [-8, 4]) box(0.06, 2.4, 0.72, M.paintSilver, x, 1.25, -5.28);
    for (let i = 0; i < 9; i++) {
      const x = -7.33 + i * 1.333;
      box(1.26, 1.94, 0.02, M.clear, x, 1.31, -4.9);
      for (const dx of [-0.645, 0.645]) box(0.04, 2, 0.05, M.paintBlack, x + dx, 1.31, -4.9);
      for (const y of [0.33, 2.29]) box(1.3, 0.04, 0.05, M.paintBlack, x, y, -4.9);
      cyl(0.011, 0.011, 0.5, M.metal, x + 0.56, 1.3, -4.84, 0, 0, 0, 8);
      box(0.025, 1.9, 0.03, M.glow, x + 0.63, 1.31, -4.97);
    }
    [0.34, 0.72, 1.1, 1.48, 1.86].forEach((y, level) => {
      box(11.9, 0.012, 0.5, M.metal, -2, y - 0.008, -5.3);
      box(11.9, 0.034, 0.01, M.white, -2, y - 0.03, -5.045);
      if (level === 4) goods.row('milk', -2, y, -5.1, 0, 11.6, { start: 0, facing: 9, depth: 1, gap: 0.015, rail: 0.06 });
      else goods.row('pet', -2, y, -5.1, 0, 11.7, { start: level * 3, facing: 6, depth: 2, gap: 0.006, rail: 0.062 });
    });
    solid(cx - 2, cz - 5.2, 0, 12, 0.9);
    // レジ
    round(1, 1.05, 4.2, 0.03, M.paintWhite, 6, 0.55, -0.4);
    box(0.02, 0.16, 4.16, M.paintGreen, 5.495, 0.92, -0.4);
    box(0.03, 0.1, 4.16, M.dark, 5.5, 0.09, -0.4);
    for (let k = 1; k < 4; k++) box(0.008, 0.72, 0.008, M.metal, 5.498, 0.48, -2.5 + k * 1.05);
    box(1.1, 0.06, 4.3, M.white, 6, 1.1, -0.4);
    for (const z of [0.75, -1]) { // レジ2台: 画面、キー、引き出し、読み取り機、カード端末
      box(0.42, 0.1, 0.42, M.paintBlack, 6.1, 1.18, z);
      box(0.05, 0.16, 0.05, M.paintBlack, 6.1, 1.3, z);
      round(0.04, 0.26, 0.36, 0.012, M.paintBlack, 6.1, 1.46, z, 0, 0, -0.18);
      plane(0.32, 0.22, M.glow, 6.124, 1.466, z, 0, HALF, 0);
      round(0.03, 0.15, 0.22, 0.01, M.paintBlack, 5.92, 1.4, z + 0.04, 0, 0, 0.2);
      round(0.15, 0.05, 0.1, 0.015, M.paintBlack, 5.64, 1.16, z + 0.32, 0, 0, 0.2);
      for (let k = 0; k < 9; k++) box(0.016, 0.006, 0.018, M.white, 5.62 + (k % 3) * 0.024, 1.187 + (k % 3) * 0.005, z + 0.295 + Math.floor(k / 3) * 0.025, 0, 0, 0.2);
      box(0.2, 0.015, 0.26, M.teal, 5.66, 1.14, z - 0.05); // つり銭の皿
    }
    box(0.42, 0.04, 0.62, M.paintSilver, 6, 1.15, -1.95); // おでんのなべ
    for (const dz of [-0.14, 0.14]) box(0.36, 0.1, 0.25, M.soil, 6, 1.19, -1.95 + dz);
    for (let k = 0; k < 12; k++) (k % 3 ? (k % 3 === 1 ? cyl(0.035, 0.035, 0.04, M.straw, 5.88 + (k % 4) * 0.08, 1.26, -2.15 + Math.floor(k / 4) * 0.19, 0, 0, 0, 12) : box(0.07, 0.03, 0.07, M.soil, 5.88 + (k % 4) * 0.08, 1.26, -2.15 + Math.floor(k / 4) * 0.19, 0, k, 0)) : ball(0.032, M.white, 5.88 + (k % 4) * 0.08, 1.255, -2.15 + Math.floor(k / 4) * 0.19, 10));
    solid(cx + 6, cz - 0.4, 0, 1.1, 4.3);
    // レジまわり: たばこ棚、コーヒー機、揚げ物ケース
    box(0.25, 1.7, 3.6, M.white, 8.05, 1.75, -0.4);
    for (let r = 0; r < 5; r++) for (let k = 0; k < 20; k++) box(0.08, 0.2, 0.13, [M.red, M.blue, M.white, M.black, M.teal, M.yellow][(r * 3 + k) % 6], 7.89, 1.1 + r * 0.3, -2.05 + k * 0.175);
    round(0.5, 0.65, 0.45, 0.05, M.black, 6, 1.47, 1.45);
    plane(0.3, 0.18, M.glow, 5.74, 1.6, 1.45, 0, -HALF, 0);
    box(0.6, 0.5, 0.9, M.clear, 6, 1.38, -0.4);
    for (const y of [1.16, 1.36, 1.6]) box(0.56, 0.012, 0.86, M.metal, 6, y, -0.4);
    for (const dx of [-0.29, 0.29]) for (const dz of [-0.44, 0.44]) box(0.02, 0.48, 0.02, M.metal, 6 + dx, 1.37, -0.4 + dz);
    box(0.5, 0.012, 0.02, M.glow, 6, 1.588, -0.4);
    for (let i = 0; i < 40; i++) { // からあげとコロッケ
      const up = i >= 22, n = up ? i - 22 : i, px = 5.8 + (n % (up ? 3 : 4)) * (up ? 0.16 : 0.12), pz = -0.76 + Math.floor(n / (up ? 3 : 4)) * (up ? 0.13 : 0.14);
      if (up) round(0.11, 0.028, 0.08, 0.013, M.fried, px, 1.382, pz, 0, n * 0.7, 0);
      else put(new THREE.IcosahedronGeometry(0.036, 1).scale(1.2, 0.8, 1), M.fried, px, 1.192, pz, 0, n * 1.7, 0);
    }
    // おにぎりと弁当の冷蔵棚
    box(3.3, 2.1, 0.45, M.white, 6.2, 1.05, -5.45);
    box(3.1, 0.04, 0.05, M.glow, 6.2, 2.06, -4.95);
    for (const x of [4.56, 7.84]) box(0.04, 2.1, 0.66, M.paintWhite, x, 1.05, -5.1);
    box(3.3, 0.06, 0.66, M.paintWhite, 6.2, 2.1, -5.1);
    ['bento', 'bento', 'onigiri', 'onigiri', 'bread'].forEach((kind, r) => {
      const y = 0.34 + r * 0.34, front = -4.78 - r * 0.03;
      box(3.24, 0.02, 0.46, M.paintWhite, 6.2, y - 0.012, front - 0.22);
      box(3.24, 0.044, 0.01, M.white, 6.2, y - 0.03, front + 0.012);
      goods.row(kind, 6.2, y, front - (kind === 'bento' ? 0.1 : 0.06), 0, 3.15, { start: r, facing: kind === 'onigiri' ? 4 : 2, rail: kind === 'bento' ? 0.12 : 0.08, depth: 2 });
    });
    solid(cx + 6.2, cz - 5.3, 0, 3.4, 0.7);
    // アイスのケース
    round(2.4, 0.85, 1, 0.08, M.paintWhite, 4, 0.45, 3.1);
    box(2.2, 0.04, 0.85, M.clear, 4, 0.9, 3.1);
    for (let i = 0; i < 48; i++) goods.item('ice', Math.floor((i % 12) / 3) + Math.floor(i / 24), 3.03 + (i % 12) * 0.177, 0.872 + (i % 2) * 0.006, 2.84 + Math.floor(i / 12) * 0.16, ((i * 5) % 7 - 3) * 0.06);
    solid(cx + 4, cz + 3.1, 0, 2.5, 1.1);
    // ATM、コピー機、お手洗い
    round(0.7, 1.5, 0.75, 0.06, M.paintSilver, -7.7, 0.76, -3.6);
    plane(0.45, 0.35, M.glow, -7.33, 1.15, -3.6, 0, HALF, 0);
    round(0.8, 1.05, 1.1, 0.06, M.paintWhite, -7.65, 0.54, -2);
    box(0.7, 0.1, 1, M.black, -7.65, 1.12, -2);
    box(0.08, 2.3, 1.1, M.wood, -8.14, 1.15, 0.6);
    ball(0.06, M.metal, -8.06, 1.1, 1);
    solid(cx - 7.7, cz - 2.7, 0, 0.9, 3);
    // 買い物かご、入り口マット
    for (let i = 0; i < 6; i++) box(0.55, 0.09, 0.4, M.red, 2.5, 0.14 + i * 0.11, 4.9);
    box(2.6, 0.02, 1.4, M.dark, 0, 0.06, 4.9);
    // 棚の値札と、天井の案内板
    for (const sx of [-4.4, -1.4, 1.6]) for (const level of [0.3, 0.8, 1.3]) ;
    for (const [label, px, pz] of [['お菓子', -4.4, 0.8], ['日用品', -1.4, 0.8], ['食品', 1.6, 0.8], ['飲料', -3, -4.4], ['おにぎり・弁当', 6.2, -4.4], ['レジ', 6, 1.6]]) {
      for (const dx of [-0.55, 0.55]) box(0.025, 0.2, 0.025, M.metal, px + dx, 3.0, pz);
      for (const ry of [0, Math.PI]) plane(1.3, 0.34, props.sign(`aisle-${label}`, 1.3, 0.34, (g, w, h) => {
        g.fillStyle = '#1f8a7d'; g.fillRect(0, 0, w, h);
        props.text(g, label, w / 2, h / 2, Math.min(h * 0.6, (w * 0.9) / label.length), '#fff');
      }), px, 2.75, pz + (ry ? -0.01 : 0.01), 0, ry, 0);
    }
    spots.push(
      { x: cx + 5.1, z: cz + 1.4, r: 1.4, label: 'コーヒーをいれる', action: { item: 'コーヒー', say: 'いい香り' } },
      { x: cx + 4, z: cz + 2, r: 1.3, label: 'アイスを買う', action: { item: 'アイス', say: 'つめたい！' } },
    );
    // 自動ドア
    for (const s of [-1, 1]) {
      const door = new THREE.Group();
      const pane = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.8, 0.05), M.clear);
      door.add(pane);
      for (const [w, h, px, py] of [[1.5, 0.08, 0, 1.4], [1.5, 0.08, 0, -1.4], [0.06, 2.8, -0.73, 0], [0.06, 2.8, 0.73, 0]]) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), M.metal);
        frame.position.set(px, py, 0);
        door.add(frame);
      }
      door.position.set(cx + s * 0.75, y + 1.45, cz + 5.95);
      scene.add(door);
      doors.push({ door, s, x: cx, z: cz + 5.9, open: 0 });
    }
    surfaces.push({ x0: cx - 8.3, x1: cx + 8.3, z0: cz - 6, z1: cz + 6.2, y });
    spots.push(
      { x: cx - 2.9, z: cz, r: 1.6, label: 'おにぎりを買う', action: { item: 'おにぎり', say: 'しゃけにしよう' } },
      { x: cx + 0.1, z: cz, r: 1.6, label: 'お菓子を買う', action: { item: 'お菓子', say: 'どれにしようかな' } },
      { x: cx - 4, z: cz - 3.9, r: 1.8, label: '冷たいお茶を買う', action: { item: 'お茶', say: 'ひんやり！' } },
    );
    // 駐車場
    at(cx, cz + 10.5);
    box(17, 0.06, 8.6, M.concrete, 0, 0.03, 0);
    for (let i = -7.5; i <= 7.5; i += 3) box(0.1, 0.02, 4.6, M.white, i, 0.08, -0.4);
    for (let i = -6; i <= 6; i += 3) box(1.6, 0.12, 0.22, M.concrete, i, 0.12, -2.4); // 車止め
    // 高い看板
    cyl(0.18, 0.22, 6, M.metal, 10.2, 3, 3);
    const tall = props.sign('tall', 2.4, 2.4, (g, w, h) => {
      g.fillStyle = '#1f8a7d'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fdfdfa'; g.fillRect(30, 30, w - 60, h - 60);
      g.fillStyle = '#c8e04a';
      g.beginPath(); g.arc(w / 2, 170, 80, 0, 7); g.fill();
      props.text(g, '花灯り', w / 2, 320, 110, '#14685e');
      props.text(g, 'マート', w / 2, 420, 90, '#e8792c');
    }, { glow: 0.3, night: 0.42 });
    box(2.5, 2.5, 0.3, M.paintWhite, 10.2, 7.2, 3);
    for (const s of [0, Math.PI]) plane(2.4, 2.4, tall, 10.2, 7.2, 3 + (s ? -0.16 : 0.16), 0, s, 0);
    obstacles.push({ x: cx + 10.2, z: cz + 13.5, r: 0.35 });
  }
  await breathe(12);
  konbini(-22, 94);
  await breathe(15);
  car(-28, 103.5, HALF, M.paintWhite, 2);
  car(-19, 103.5, -HALF, M.paintSilver, 1);
  vending(-12.4, 100.4, 0, 0);
  vending(-31.6, 100.4, 0, 2);
  props.post(-10.8, 100.6, 0, false);
  vending(6.2, 207, -HALF, 1);
  vending(6.2, 208.6, -HALF, 0);
  props.post(5, 204.6, -HALF, true);
  props.busStop(4.6, 195, -HALF, '花灯り駅前');
  props.busStop(52, 18, 0.4, '花灯り村');
  props.busStop(-48, 118.6, Math.PI, '西花灯り');
  props.post(-3.6, 48.4, HALF, true);
  vending(30, 108, 0, 1);
  props.post(-74, 116.4, Math.PI, false);

  // ---- 昭和の商店 ----
  const rooms = [{ x: -22, z: 94, turn: 0, w: 8.3, d: 5.8 }, { x: 2.6, z: 216, turn: 0, w: 3.9, d: 2.95 }]; // コンビニ、駅の待合室
  const shop = createShops(kit, props, living, spots, rooms, windowUnit);
  // ---- 家と商店を敷地に建てる ----
  let seed = 1, shops = 0;
  for (const [n, lot] of LOTS.entries()) {
    await breathe(16 + (n / LOTS.length) * 24);
    const around = [-4, 0, 4].flatMap((dx) => [-4, 0, 4].map((dz) => height(lot.x + dx, lot.z + dz)));
    if (Math.max(...around) - Math.min(...around) > 0.9) continue;
    const road = nearestRoad(lot.x, lot.z);
    const turn = Math.atan2(road.x - lot.x, road.z - lot.z) + Math.sin(lot.x * 1.7 + lot.z) * 0.09; // 玄関を道に向ける
    if (lot.kind === 'shop') {
      Object.assign(lot, { built: true, turn, top: 5.6 });
      shop(lot.x, lot.z, turn, shops++);
      continue;
    }
    Object.assign(lot, { built: true, turn, top: seed % 3 === 0 ? 5.4 : 3 }); // 引き込み線の取り付け先
    const start = house(lot.x, lot.z, turn, seed++, road.edge);
    frontage(lot.x, lot.z, turn, seed, road.edge, start);
    if (seed % 3 === 0) {
      at(lot.x, lot.z, turn);
      const c = world(-5.8, 1.5);
      if (nearestRoad(c.x, c.z).edge > 2.4) driveways.push([c.x, c.z, turn + HALF, [M.paintWhite, M.paintSilver, M.paintGreen, M.rust][seed % 4], seed % 2 ? 2 : 1]);
    }
  }
  
  for (const [x, z, turn, paint, type] of driveways) if (clearFor(x, z, turn)) car(x, z, turn, paint, type);
  car(-80, 142, 1.2, M.paintWhite, 2);

  // ---- 街灯(田舎なので少しだけ) ----
  for (const [x, z] of [[-97, 107], [-48, 109], [8, 108], [62, 118], [118, 122]]) lamp(x, z, 0);
  for (const [x, z] of [[3, 156], [3.5, 206]]) lamp(x, z, -HALF);
  // ---- 電柱と電線 ----
  await breathe(41);
  const poles = createPoles(scene, kit, props);
  await breathe(42);
  await createCountryside(kit, props);
  await breathe(45);
  createStreets(kit, props, car, windowUnit);
  createFields(kit, props, car);
  await breathe(47);
  createToilets(kit, spots, props);

  // ---- 坂道のガードレール ----
  const hill = ROADS.at(-1).pts;
  for (let i = 1; i < hill.length; i++) {
    const [ax, az] = hill[i - 1], [bx, bz] = hill[i];
    const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
    for (const side of [-1, 1]) {
      for (let t = 1.5; t < len - 1; t += 2) {
        const x = ax + dx * t - dz * side * 3.1, z = az + dz * t + dx * side * 3.1;
        // 低くなっている側だけ
        if (height(x - dz * side * 2.5, z + dx * side * 2.5) > height(x, z) - 0.7 || nearestRoad(x, z).edge < 0.4) continue;
        rail(kit, [x - dx, z - dz], [x + dx, z + dz], side, t === 1.5);
        obstacles.push({ x, z, r: 0.5 });
      }
    }
  }

  // ---- 展望台 ----
  at(HILL.x - 2, HILL.z + 3);
  box(8, 0.3, 6, M.wood, 0, 0.1, 0);
  for (let i = -4; i <= 4; i += 1.6) {
    box(0.14, 1.1, 0.14, M.dark, i, 0.75, 3);
  }
  box(8, 0.12, 0.16, M.wood, 0, 1.3, 3);
  solid(HILL.x - 2, HILL.z + 6, 0, 8, 0.3);
  for (const px of [-1.8, 1.8]) {
    box(1.8, 0.12, 0.5, M.wood, px, 0.75, 0.6);
    box(1.8, 0.5, 0.1, M.wood, px, 1.15, 0.3);
    for (const s of [-0.7, 0.7]) box(0.08, 0.65, 0.08, M.metal, px + s, 0.95, 0.36);
    for (const s of [-0.7, 0.7]) box(0.12, 0.55, 0.45, M.metal, px + s, 0.45, 0.6);
    obstacles.push({ x: HILL.x - 2 + px, z: HILL.z + 3.6, r: 0.8 });
  }
  for (const px of [-4, -2]) box(0.1, 2.1, 0.1, M.wood, px, 1.05, -2.86);
  board('花灯り展望台', 2.6, 0.6, -3, 1.9, -2.8, 0, { bg: '#5e432e', color: '#f6e7c0' });
  spots.push({ x: HILL.x - 2, z: HILL.z + 4.6, r: 3, label: '町をながめる', action: { say: '村も駅もぜんぶ見える！' } });

  // ---- 公園 ----
  at(-36, 159);
  box(16, 0.04, 20, M.sand, 0, 0.04, 0);
  for (const s of [-1.6, 1.6]) for (const t of [-1, 1]) cyl(0.09, 0.09, 3.2, M.red, s, 1.5, t * 0.6 - 5, -t * 0.22);
  cyl(0.09, 0.09, 3.6, M.red, 0, 3.02, -5, 0, 0, HALF);
  for (const s of [-0.7, 0.7]) {
    for (const t of [-0.25, 0.25]) cyl(0.02, 0.02, 2.2, M.metal, s + t, 1.85, -5);
    box(0.65, 0.08, 0.3, M.wood, s, 0.75, -5);
  }
  obstacles.push({ x: -36, z: 154, r: 2 });
  box(1.2, 0.12, 4.4, M.metal, 3, 1.1, 3.4, 0.46);
  for (const s of [-0.62, 0.62]) box(0.08, 0.35, 4.4, M.yellow, 3 + s, 1.25, 3.4, 0.46);
  box(1.3, 0.15, 1.2, M.blue, 3, 2.1, 0.9);
  for (const s of [-0.55, 0.55]) for (const t of [0.4, 1.4]) cyl(0.07, 0.07, 2.1, M.blue, 3 + s, 1.05, t);
  obstacles.push({ x: -33, z: 162, r: 1.6 });
  box(5, 0.3, 0.3, M.wood, -4, 0.2, 4);
  box(5, 0.3, 0.3, M.wood, -4, 0.2, 7);
  box(0.3, 0.3, 3.3, M.wood, -6.5, 0.2, 5.5);
  box(0.3, 0.3, 3.3, M.wood, -1.5, 0.2, 5.5);
  box(4.8, 0.15, 2.8, M.thatch, -4, 0.12, 5.5);
  board('花灯り公園', 2, 0.55, 6, 1.4, -9.6, 0, { bg: '#3f7a30', color: '#ffffff' });
  for (const e of [-0.8, 0.8]) box(0.11, 1.9, 0.11, M.wood, 6 + e, 0.85, -9.68);
  box(2.3, 0.07, 0.26, M.tile, 6, 1.83, -9.65);
  spots.push({ x: -36, z: 155.8, r: 2, label: 'ブランコに乗る', action: { say: 'ゆらゆら〜' } });

  createStation(kit, props, living, spots, surfaces, car);

  // 砂利を盛った上の、さびた線路
  const ballast = new THREE.Shape([new THREE.Vector2(-2.1, 0), new THREE.Vector2(2.1, 0), new THREE.Vector2(1.45, 0.26), new THREE.Vector2(-1.45, 0.26)]);
  for (let x = -156; x <= 156; x += 0.75) {
    at(x, RAIL_Z, 0, 0);
    if (x % 6 === 0) put(new THREE.ExtrudeGeometry(ballast, { depth: 6, bevelEnabled: false }).rotateY(HALF), M.ballast, -3, 0, 0);
    box(0.24, 0.12, 2.3, M.wood, 0, 0.3, 0);
    for (const s of [-0.62, 0.62]) {
      box(0.77, 0.04, 0.14, M.rust, 0, 0.38, s);
      box(0.77, 0.11, 0.035, M.rust, 0, 0.45, s);
      box(0.77, 0.05, 0.07, M.metal, 0, 0.52, s);
    }
  }
  // 踏切は線路の高さまで上がる
  surfaces.push({ x0: 34, x1: 38, z0: RAIL_Z - 5.9, z1: RAIL_Z - 2.4, y: 0.53, ramp: 1 });
  surfaces.push({ x0: 34, x1: 38, z0: RAIL_Z - 2.4, z1: RAIL_Z + 2.4, y: 0.53 });
  surfaces.push({ x0: 34, x1: 38, z0: RAIL_Z + 2.4, z1: RAIL_Z + 5.9, y: 0.53, ramp: -1 });
  for (const s of [-1, 1]) { // トンネルの入り口
    at(s * 156, RAIL_Z, 0, 0);
    for (const t of [-3, 3]) box(1.6, 5.6, 1.6, M.stone, 0, 2.8, t);
    box(1.6, 1.6, 7.6, M.stone, 0, 6, 0);
    plane(4.4, 5.2, new THREE.MeshBasicMaterial({ color: 0x050505 }), s * 0.6, 2.6, 0, 0, -s * HALF, 0);
  }
  for (const rz of [RAIL_Z - 2.4, RAIL_Z + 2.8]) { // 踏切の所は空ける
    solid(-63, rz, 0, 194, 0.3);
    solid(99, rz, 0, 122, 0.3);
  }
  await breathe(49);
  createShrine(kit, props, spots);
  await breathe(51);
  createDetails(kit, props, living, spots);
  await breathe(53);
  // ---- 電車 ----
  const train = createTrain(scene, kit, props);
  // 夜に使う街灯の明かり
  const lights = Array.from({ length: 4 }, () => {
    const l = new THREE.PointLight(0xffd9a0, 0, 18, 1.4);
    scene.add(l);
    return l;
  });

  await breathe(54);
  const south = createSouth(scene, kit, props, living, spots);
  let night = 0;
  spots.push({ x: -15.9, z: 93.6, r: 2.4, label: 'セルフレジで買う', action: { item: 'おにぎり', say: 'ピッ。まいどありがとうございます' } });

  function update(t, dt, focus) {
    living.update(t);
    poles.update(t);
    kit.wind.value = t;
    // 電車: 西から来て、駅に止まって、東へ
    const cycle = (t + 8) % 46;
    train.update(dt, cycle);
    south.update(dt, cycle, focus);
    for (const d of doors) {
      const near = Math.hypot(focus.x - d.x, focus.z - d.z) < 3.6 ? 1 : 0;
      d.open += (near - d.open) * Math.min(1, dt * 6);
      d.door.position.x = d.x + d.s * (0.75 + d.open * 1.35);
    }
    if (night) {
      const sorted = [...lamps].sort((a, b) => a.distanceToSquared(focus) - b.distanceToSquared(focus));
      lights.forEach((l, i) => l.position.copy(sorted[i]));
    }
  }
  function setNight(amount) {
    night = amount;
    for (const l of lights) { l.intensity = amount * 40; l.visible = amount > 0; } // 昼は計算しない
    M.lamp.emissiveIntensity = amount * 2.5;
    M.litGlass.emissiveIntensity = amount * 0.9;
    M.roomNight.value = amount;
    M.shoji.emissiveIntensity = amount * 1.3;
    props.setNight(amount);
  }

  const lampsOn = (on) => { for (const l of lights) l.visible = on; };
  return { spots, surfaces, rooms, update, setNight, lampsOn, train: train.body };
}
