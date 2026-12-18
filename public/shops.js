// 昭和の商店。開いている店は中に入れる
import * as THREE from 'three';
import { height } from './terrain.js';

const SHOPS = [
  { name: 'たなか酒店', color: '#1f4f7a', kind: 'liquor', say: '地酒がずらり。いいにおい', item: 'サイダー' },
  { name: '理容さとう', color: '#a03028', kind: 'barber', say: 'さっぱりしていくかい？' },
  { name: '花灯り食堂', color: '#7a4a1c', kind: 'diner', say: 'ラーメンひとつ！', item: 'ラーメン' },
  { name: '鈴木商店', color: '#2f6a40', kind: 'closed', say: 'シャッターが閉まっている' },
  { name: '山本文具', color: '#54406a', kind: 'stationery', say: 'ノートを一冊ください', item: 'ノート' },
  { name: 'たばこ・塩', color: '#8a6a18', kind: 'candy', say: '駄菓子をおまけしてもらった', item: '駄菓子' },
  { name: '高橋電器', color: '#2a6a6a', kind: 'electric', say: 'テレビは夏の野球中継だ' },
];

import { placeModel } from './models.js';
import { createSigns } from './signs.js';
import { canvasTexture } from './terrain.js';

export function createShops(kit, props, living, spots, rooms, windowUnit) {
  const { M, put, box, round, cyl, ball, plane, gable, at, world, solid } = kit;
  const HALF = Math.PI / 2;
  const inner = new THREE.MeshStandardMaterial({ color: 0xd8cdb0, roughness: 0.9, emissive: 0x3a3222 });
  const floorMap = canvasTexture(256, (g, s) => {
    for (let i = 0; i < 4; i++) {
      g.fillStyle = ['#b9b3a4', '#aca695', '#b3ac9b', '#c0baab'][i];
      g.fillRect((i % 2) * (s / 2), Math.floor(i / 2) * (s / 2), s / 2, s / 2);
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(${i % 2 ? '70,58,40' : '255,250,235'},${Math.random() * 0.2})`;
      g.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 3, 1 + Math.random() * 3);
    }
    g.fillStyle = '#6e685a';
    for (const v of [0, s / 2 - 1, s - 2]) { g.fillRect(v, 0, 2, s); g.fillRect(0, v, s, 2); }
  });
  const tile = new THREE.MeshStandardMaterial({ map: floorMap, roughness: 0.55 });
  tile.userData.size = 1.2;
  const signs = createSigns(kit, props);
  const colors = () => [M.red, M.blue, M.yellow, M.teal, M.orange, M.green, M.white, M.straw];

  // ---- 商品のラベル(8×8 の一枚絵)。行ごとに種類を分ける ----
  const ROWS = [
    ['清酒 花火川', '純米 山の露', '本醸造', '大吟醸 雪', '地酒 花灯り', 'にごり酒', '芋焼酎', '梅酒'],
    ['ラムネ', 'サイダー', '緑茶', '麦茶', 'みかん', 'コーラ', 'ビール', '牛乳'],
    ['金平糖', 'キャラメル', 'ふがし', 'ラムネ菓子', '酢こんぶ', 'きなこ棒', 'ガム', '水あめ'],
    ['しょうゆ', 'みそ', 'カレー粉', 'そうめん', 'せんべい', 'さば缶', '塩', '砂糖'],
    ['学習帳', 'じゆう帳', '鉛筆 2B', '消しゴム', 'えのぐ', '色鉛筆', '便せん', 'のり'],
    ['扇風機', '炊飯器', '電球 60W', '乾電池', 'ラジオ', 'ポット', '延長コード', 'かみそり'],
    ['整髪料', 'ポマード', 'シャンプー', '化粧水', 'トニック', 'パウダー', '石けん', '染毛剤'],
    ['週刊まんが', '映画雑誌', '料理の友', '釣り日和', '野球画報', '婦人の暮し', '旅', '将棋'],
  ];
  const atlas = document.createElement('canvas');
  atlas.width = atlas.height = 2048;
  {
    const g = atlas.getContext('2d');
    g.scale(2, 2);
    const hues = [8, 205, 130, 45, 280, 340, 28, 175];
    const vertical = (str, x, y, size, color) => { [...str.replace(' ', '')].forEach((ch, k) => props.text(g, ch, x, y + k * size * 1.04, size, color)); };
    ROWS.forEach((row, r) => row.forEach((name, c) => {
      const hue = hues[(r * 3 + c) % 8], main = `hsl(${hue} 48% ${34 + (c % 3) * 6}%)`, deep = `hsl(${hue} 55% 20%)`;
      g.save();
      g.translate(c * 128, r * 128);
      g.beginPath(); g.rect(0, 0, 128, 128); g.clip();
      const dots = (n, color, size) => { g.fillStyle = color; for (let i = 0; i < n; i++) { g.beginPath(); g.arc((i * 37 + c * 11) % 128, (i * 59 + r * 7) % 128, size, 0, 7); g.fill(); } };
      const fineText = (x, y, w, rows, color) => { g.fillStyle = color; for (let k = 0; k < rows; k++) for (let i = 0; i < w; i += 3) if ((i * 5 + k * 3) % 7 > 1) g.fillRect(x + i, y + k * 4, 2.1, 1.7); };
      if (r === 0) { // 酒: 和紙に縦書き、朱印、金の縁
        g.fillStyle = '#eee4c8'; g.fillRect(0, 0, 128, 128);
        for (let i = 0; i < 90; i++) { g.strokeStyle = i % 2 ? 'rgba(160,130,80,.25)' : 'rgba(255,255,255,.6)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo((i * 47) % 128, (i * 31) % 128); g.lineTo((i * 47) % 128 + 9, (i * 31) % 128 + ((i % 5) - 2) * 3); g.stroke(); }
        g.strokeStyle = '#b08a34'; g.lineWidth = 3; g.strokeRect(5, 5, 118, 118); g.lineWidth = 1; g.strokeRect(9, 9, 110, 110);
        g.fillStyle = deep; g.beginPath(); g.arc(30, 96, 13, 0, 7); g.fill();
        vertical(name.length > 4 ? name.slice(0, 5) : name, 70, 26, name.length > 3 ? 21 : 27, '#17120e');
        g.fillStyle = '#b8281e'; g.fillRect(96, 92, 17, 17); props.text(g, '花', 104.5, 101, 13, '#f6e8d0');
        vertical('花灯り酒造', 104, 24, 10, '#4a3a24'); props.text(g, '720ml', 30, 116, 8, '#5a4a34');
      } else if (r === 7) { // 雑誌
        const sky = g.createLinearGradient(0, 0, 0, 128); sky.addColorStop(0, `hsl(${hue} 45% 62%)`); sky.addColorStop(1, '#efe2c4');
        g.fillStyle = sky; g.fillRect(0, 0, 128, 128);
        g.fillStyle = main; g.beginPath(); g.moveTo(0, 128); g.lineTo(38, 62 + (c % 3) * 8); g.lineTo(70, 96); g.lineTo(100, 58); g.lineTo(128, 92); g.lineTo(128, 128); g.fill();
        g.fillStyle = '#e6b48e'; g.beginPath(); g.arc(64, 84, 18, 0, 7); g.fill(); g.fillStyle = '#2a1c14'; g.beginPath(); g.arc(64, 76, 19, Math.PI, 0); g.fill(); g.fillStyle = deep; g.beginPath(); g.ellipse(64, 124, 34, 22, 0, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.fillRect(0, 4, 128, 32); props.text(g, name, 64, 20, Math.min(28, 120 / name.length), '#b8281e');
        props.text(g, '八月号', 24, 48, 11, '#222'); vertical('特集', 114, 48, 12, '#b8281e');
      } else {
        const grad = g.createLinearGradient(0, 0, 0, 128); grad.addColorStop(0, main); grad.addColorStop(1, deep);
        g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
        if (r === 2) dots(26, 'rgba(255,240,200,.3)', 5);
        g.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(64, 62); g.arc(64, 62, 110, i * 0.698, i * 0.698 + 0.349); g.fill(); } // 放射の模様
        g.fillStyle = '#f4ecd4'; g.beginPath(); g.ellipse(64, 60, 59, 30, 0, 0, 7); g.fill();
        g.strokeStyle = '#c89a34'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(64, 60, 55, 26, 0, 0, 7); g.stroke();
        props.text(g, name, 64, 61, Math.min(34, 100 / name.length), deep);
        props.text(g, ['', '清涼飲料', 'お子さまに', '御家庭用', '学校用品', '家庭電器', '御化粧品'][r], 64, 18, 13, '#f8e8b8');
        g.fillStyle = '#b8281e'; g.beginPath(); g.arc(18, 106, 11, 0, 7); g.fill(); props.text(g, '徳', 18, 107, 13, '#fff');
        fineText(36, 101, 46, 3, 'rgba(255,255,255,.75)');
        g.fillStyle = '#fbf7e8'; g.fillRect(88, 98, 36, 18); props.text(g, ((3 + ((r * 7 + c * 13) % 20)) * 10) + '円', 106, 108, 12, '#b8281e');
      }
      dots(30, 'rgba(90,60,20,.08)', 1.6); // 古びたしみ
      g.fillStyle = 'rgba(90,60,20,.16)'; g.fillRect(0, 123, 128, 5);
      g.restore();
    }));
  }
  const atlasMap = new THREE.CanvasTexture(atlas);
  atlasMap.colorSpace = THREE.SRGBColorSpace;
  atlasMap.anisotropy = 8;
  const label = new THREE.MeshStandardMaterial({ map: atlasMap, roughness: 0.6, emissive: 0xffffff, emissiveMap: atlasMap, emissiveIntensity: 0.16, side: THREE.DoubleSide });
  const cut = (geo, row, col) => {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, ((col & 7) + uv.getX(i)) / 8, 1 - ((row & 7) + 1 - uv.getY(i)) / 8);
    return geo;
  };
  // 箱の商品
  const pack = (w, h, d, row, col, x, y, z, ry = 0) => {
    if (d > 0.034 && d < 0.036) { // 小袋
      for (const s of [1, -1]) {
        const g = new THREE.PlaneGeometry(w, h, 5, 5), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) p.setZ(i, (1 - Math.abs(p.getX(i) / w * 2) ** 3) * (1 - Math.abs(p.getY(i) / h * 2) ** 4) * d * 0.7);
        g.computeVertexNormals();
        put(cut(g, row, col), label, x, y, z, 0, ry + (s < 0 ? Math.PI : 0), 0);
      }
      return;
    }
    put(cut(new THREE.BoxGeometry(w, h, d), row, col), label, x, y, z, 0, ry, 0);
    if (h > 0.15 && w > 0.1 && d > 0.1) box(w + 0.006, 0.018, d + 0.006, M.straw, x, y + h / 2 - 0.006, z, 0, ry, 0); // 紙のふた
  };

  // ガラスの色つきびんと缶
  const bottleGlass = [0x1f4a2a, 0x4a2a14, 0x2a3a52].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.08, metalness: 0.55, envMapIntensity: 1.8 }));
  const profile = [[0, 0], [0.052, 0], [0.056, 0.02], [0.056, 0.2], [0.046, 0.235], [0.019, 0.28], [0.018, 0.34], [0.023, 0.345], [0.023, 0.365], [0, 0.365]].map(([a, b]) => new THREE.Vector2(a, b));
  const sticker = (r, h, row, col, x, y, z, ry) => put(cut(new THREE.CylinderGeometry(r, r, h, 8, 1, true, -1.05, 2.1), row, col), label, x, y, z, 0, ry, 0);
  function bottle(x, y, z, ry, kind, row, col, size = 1) {
    put(new THREE.LatheGeometry(profile, 10).scale(size, size, size), bottleGlass[kind % 3], x, y, z);
    sticker(0.0575 * size, 0.11 * size, row, col, x, y + 0.11 * size, z, ry);
    cyl(0.025 * size, 0.025 * size, 0.022 * size, kind % 2 ? M.red : M.metal, x, y + 0.362 * size, z, 0, 0, 0, 8);
  }
  function can(x, y, z, ry, col) {
    cyl(0.038, 0.038, 0.13, M.paintSilver, x, y + 0.065, z, 0, 0, 0, 10);
    sticker(0.0392, 0.1, 1, col, x, y + 0.065, z, ry);
  }

  // 品物をのせた棚。goods には (横の位置) → [x, z] を返す関数を渡す
  function shelf(x, z, ry, len, goods, levels = 4, price = true) {
    const c = Math.cos(ry), s = Math.sin(ry);
    const spot = (along, out) => [x + c * along + s * out, z - s * along + c * out];
    const plank = (w, h, d, mat, along, y, out) => { const [px, pz] = spot(along, out); box(w, h, d, mat, px, y, pz, 0, ry, 0); };
    const tall = 0.45 * levels + 0.12;
    for (const side of [-1, 1]) plank(0.07, tall, 0.42, M.wood, (side * len) / 2, tall / 2, 0);
    plank(len, tall, 0.04, M.wood, 0, tall / 2, -0.2);
    for (let level = 0; level < levels; level++) {
      const y = 0.18 + level * 0.45;
      plank(len, 0.045, 0.42, M.wood, 0, y, 0);
      if (price) for (let a = -len / 2 + 0.25, i = 0; a < len / 2 - 0.2; a += 0.46, i++) plank(0.13, 0.055, 0.008, i % 4 === 3 ? M.yellow : M.white, a, y - 0.004, 0.215);
      goods(spot, len, y + 0.023, level, ry);
    }
  }
  const boxes = (row, w, h) => (spot, len, y, level, ry) => {
    for (let i = 0, a = -len / 2 + w / 2 + 0.08; a < len / 2 - w / 2 - 0.05; i++, a += w + 0.022) {
      if ((i * 7 + level * 3) % 13 === 0) continue; // 売れて空いた所
      const [px, pz] = spot(a, 0.07 - (i % 3) * 0.02);
      pack(w, h, 0.2, row, (i >> 1) + level * 3, px, y + h / 2, pz, ry + ((i % 5) - 2) * 0.03);
    }
  };
  const bottles = (row, size = 1) => (spot, len, y, level, ry) => {
    for (let i = 0, a = -len / 2 + 0.14; a < len / 2 - 0.1; i++, a += 0.135 * size) {
      if ((i + level * 5) % 17 === 0) continue;
      const [px, pz] = spot(a, 0.08);
      bottle(px, y, pz, ry, level + (i >> 2), row, (i >> 2) + level * 2, size);
      const [bx, bz] = spot(a + 0.03, -0.07);
      put(new THREE.LatheGeometry(profile, 7).scale(size, size, size), bottleGlass[(level + (i >> 2)) % 3], bx, y, bz);
    }
  };

  const paper = (key, w, h, bg, lines, ink = '#222') => props.sign(key, w, h, (g, cw, ch) => {
    g.fillStyle = bg; g.fillRect(0, 0, cw, ch);
    lines.forEach((line, i) => props.text(g, line, cw / 2, (ch * (i + 0.5)) / lines.length, Math.min((ch / lines.length) * 0.66, (cw * 0.9) / line.length), ink));
  });
  const calendar = () => props.sign('calendar', 0.55, 0.8, (g, w, h) => {
    g.fillStyle = '#f8f5ea'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3f86b8'; g.fillRect(0, 0, w, h * 0.42);
    g.fillStyle = '#3d7a40'; g.beginPath(); g.moveTo(0, h * 0.42); g.lineTo(w * 0.35, h * 0.17); g.lineTo(w * 0.62, h * 0.34); g.lineTo(w, h * 0.12); g.lineTo(w, h * 0.42); g.fill();
    props.text(g, '8月', w / 2, h * 0.49, h * 0.07, '#222');
    for (let d = 1; d <= 31; d++) props.text(g, String(d), (w * (((d + 4) % 7) + 0.5)) / 7, h * (0.58 + 0.078 * Math.floor((d + 4) / 7)), h * 0.04, (d + 4) % 7 === 0 ? '#c0282c' : '#222');
    props.text(g, '花灯り農協', w / 2, h * 0.975, h * 0.035, '#555');
  });
  const noren = (text) => props.sign(`noren-${text}`, 0.95, 0.62, (g, w, h) => {
    g.fillStyle = '#22385e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e9e4d4';
    for (const x of [w / 3, (w * 2) / 3]) g.fillRect(x - 4, h * 0.28, 8, h * 0.72);
    props.text(g, text, w / 2, h / 2, Math.min(h * 0.4, (w * 0.8) / text.length), '#f4efe0');
  });

  let floor = { y: 0, turn: 0 }; // いま作っている店の地面の高さと向き
  const model = (kind, x, y, z, ry = 0) => { const p = world(x, z); placeModel(kind, p.x, floor.y + y, p.z, floor.turn + ry); };

  function counter(x, z, w) {
    box(w, 0.9, 0.6, M.wood, x, 0.5, z);
    for (let px = -w / 2 + 0.2; px < w / 2; px += 0.4) box(0.03, 0.82, 0.02, M.dark, x + px, 0.5, z + 0.305);
    box(w + 0.1, 0.06, 0.68, M.dark, x, 0.98, z);
    // レジ、そろばん、新聞、黒電話
    const rx = x - w / 2 + 0.35;
    model('register', rx, 1.01, z, Math.PI);
    box(0.34, 0.025, 0.11, M.soil, x, 1.025, z + 0.16, 0, 0.15, 0);
    for (let i = 0; i < 9; i++) ball(0.014, M.dark, x - 0.12 + i * 0.03, 1.045, z + 0.16, 5);
    box(0.34, 0.012, 0.26, M.white, x + w / 2 - 0.3, 1.02, z + 0.05, 0, -0.2, 0);
    round(0.2, 0.1, 0.18, 0.04, M.paintBlack, x + w / 2 - 0.25, 1.06, z - 0.18);
    round(0.26, 0.05, 0.07, 0.025, M.paintBlack, x + w / 2 - 0.25, 1.14, z - 0.18);
    box(0.5, 0.45, 0.4, M.wood, x, 0.28, z - 0.6); // 店番のいす
    round(0.46, 0.08, 0.38, 0.035, M.red, x, 0.54, z - 0.6);
  }

  // どの店にもある物: 板の腰壁、はり、蛍光灯、時計、カレンダー、奥の住まいへの戸、段ボール
  function room(noren_) {
    for (const s of [-1, 1]) {
      box(0.04, 0.85, 5.5, M.wood, s * 3.54, 0.47, 0);
      box(0.06, 0.07, 5.5, M.dark, s * 3.53, 0.92, 0);
      for (let z = -2.6; z <= 2.7; z += 1.75) box(0.1, 2.72, 0.1, M.dark, s * 3.53, 1.38, z);
    }
    box(7.1, 0.85, 0.04, M.wood, 0, 0.47, -2.74);
    for (let z = -2; z <= 2; z += 1.33) box(7.2, 0.12, 0.14, M.wood, 0, 2.69, z);
    for (const [x, z] of [[-1.7, 0.3], [1.7, -1]]) {
      for (const dx of [-0.5, 0.5]) cyl(0.006, 0.006, 0.34, M.metal, x + dx, 2.55, z, 0, 0, 0, 5);
      box(1.3, 0.06, 0.2, M.paintWhite, x, 2.38, z);
      for (const dz of [-0.055, 0.055]) cyl(0.018, 0.018, 1.2, M.glow, x, 2.335, z + dz, 0, 0, HALF, 8);
    }
    // 奥の戸とのれん
    box(1.05, 2.05, 0.05, M.dark, 2.85, 1.03, -2.73);
    for (let x = 2.45; x <= 3.3; x += 0.21) box(0.03, 1.9, 0.02, M.wood, x, 1.02, -2.695);
    kit.hang(0.95, 0.62, noren(noren_), 2.85, 1.78, -2.64);
    cyl(0.015, 0.015, 1.1, M.wood, 2.85, 2.11, -2.66, 0, 0, HALF, 6);
    plane(0.55, 0.8, calendar(), 3.5, 1.65, 1.7, 0, -HALF, 0);
    cyl(0.22, 0.22, 0.05, M.wood, -3.51, 2.2, 1.9, 0, 0, HALF, 20);
    cyl(0.18, 0.18, 0.056, M.white, -3.51, 2.2, 1.9, 0, 0, HALF, 20);
    box(0.06, 0.13, 0.014, M.black, -3.48, 2.25, 1.9);
    box(0.06, 0.012, 0.11, M.black, -3.48, 2.2, 1.85);
    for (const [x, y, z, a] of [[-3.15, 0.22, 2.45, 0.1], [-3.12, 0.62, 2.43, -0.14], [-2.55, 0.19, 2.5, 0.3]]) {
      box(0.52, 0.38, 0.4, M.straw, x, y, z, 0, a, 0);
      box(0.53, 0.012, 0.07, M.soil, x, y + 0.192, z, 0, a, 0);
    }
  }

  const FIT = {
    liquor() {
      room('酒');
      shelf(-0.9, -2.55, 0, 4.8, bottles(0, 1.15));
      shelf(-3.33, -0.3, HALF, 3.6, bottles(0, 1.15));
      // ガラス戸の冷蔵庫に缶とびん
      box(0.55, 2, 2.2, M.paintWhite, 3.28, 1, -0.5);
      for (let level = 0; level < 4; level++) {
        box(0.34, 0.025, 2.05, M.metal, 2.93, 0.3 + level * 0.42, -0.5);
        for (let i = 0; i < 15; i++) {
          if (level < 2) bottle(2.93, 0.313 + level * 0.42, -1.42 + i * 0.132, -HALF, i >> 2, 1, i >> 2, 0.85);
          else can(2.93, 0.313 + level * 0.42, -1.42 + i * 0.132, -HALF, (i >> 2) + level);
        }
      }
      box(0.02, 1.72, 2.1, M.clear, 2.74, 1.05, -0.5);
      for (const z of [-1.55, -0.5, 0.55]) box(0.05, 1.8, 0.05, M.metal, 2.74, 1.05, z);
      plane(2.1, 0.22, paper('cold', 2.1, 0.22, '#1a5a9a', ['冷えてます　ビール・ジュース'], '#fff'), 2.99, 2.12, -0.5, 0, -HALF, 0);
      counter(1.2, -1.3, 1.9);
      // ビールケース
      for (const [x, y, z] of [[-1.7, 0, 0.3], [-1.1, 0, 0.3], [-1.4, 0.24, 0.3], [-2.3, 0, 0.3]]) {
        box(0.52, 0.04, 0.4, M.yellow, x, y + 0.06, z);
        for (const dz of [-0.19, 0.19]) box(0.52, 0.2, 0.025, M.yellow, x, y + 0.18, z + dz);
        for (const dx of [-0.25, 0.25]) box(0.025, 0.2, 0.4, M.yellow, x + dx, y + 0.18, z);
        for (let i = 0; i < 12; i++) put(new THREE.LatheGeometry(profile, 7).scale(0.95, 0.95, 0.95), bottleGlass[1], x - 0.18 + (i % 4) * 0.12, y + 0.07, z - 0.12 + Math.floor(i / 4) * 0.12);
      }
      for (const x of [2.3, 3]) { // 樽
        cyl(0.26, 0.26, 0.5, M.straw, x, 0.3, 1.7, 0, 0, 0, 18);
        for (const y of [0.14, 0.46]) cyl(0.275, 0.275, 0.05, M.soil, x, y, 1.7, 0, 0, 0, 18);
        sticker(0.268, 0.3, 0, x > 2.5 ? 4 : 0, x, 0.3, 1.7, -HALF);
      }
      plane(1.3, 0.45, paper('sake-ad', 1.3, 0.45, '#efe6cc', ['地酒 花灯り川 入荷'], '#7a1c14'), -0.9, 2.2, -2.7);
    },
    barber() {
      room('奥');
      for (const z of [-1.6, 0.6]) {
        box(0.04, 1.3, 1.2, M.glass, -3.5, 1.65, z);
        for (const dz of [-0.63, 0.63]) box(0.09, 1.42, 0.07, M.wood, -3.5, 1.65, z + dz);
        for (const y of [0.97, 2.34]) box(0.09, 0.07, 1.32, M.wood, -3.5, y, z);
        box(0.42, 0.06, 1.34, M.white, -3.32, 0.9, z);
        for (let k = 0; k < 6; k++) {
          if (k % 2) bottle(-3.3, 0.93, z - 0.5 + k * 0.19, HALF, k, 6, k, 0.6);
          else pack(0.09, 0.13, 0.09, 6, k + 1, -3.3, 1, z - 0.5 + k * 0.19, HALF);
        }
        round(0.34, 0.2, 0.55, 0.09, M.white, -3.32, 0.74, z); // 洗面台
        cyl(0.02, 0.02, 0.16, M.metal, -3.42, 0.93, z, 0, 0, -0.5, 8);
        model('barberChair', -2.35, 0.05, z, -HALF);
      }
      // 待合のいすと雑誌
      box(0.55, 0.4, 2.4, M.wood, 3.2, 0.2, -0.6);
      round(0.56, 0.12, 2.4, 0.05, M.teal, 3.2, 0.46, -0.6);
      round(0.14, 0.55, 2.4, 0.06, M.teal, 3.46, 0.82, -0.6);
      for (let k = 0; k < 8; k++) pack(0.04, 0.28, 0.22, 7, k, 3.48, 1.55, -1.7 + k * 0.245);
      box(0.2, 0.03, 2.1, M.wood, 3.45, 1.39, -0.85);
      shelf(-1.6, -2.55, 0, 2, boxes(6, 0.13, 0.22), 3);
      counter(0.8, -2, 1.5);
      plane(1.3, 0.9, paper('barber', 1.4, 0.9, '#f4efe0', ['料金表', '調髪　2000円', '顔そり　800円', '子ども　1500円']), 0.3, 1.75, -2.7);
      box(0.5, 0.5, 0.12, M.paintWhite, -0.4, 1.9, -2.68); // 湯わかし器
      cyl(0.02, 0.02, 0.5, M.metal, -0.4, 1.4, -2.7, 0, 0, 0, 8);
    },
    diner() {
      room('めし処');
      for (const [x, z] of [[-2.3, 0.6], [2.3, 0.6], [-2.3, -1]]) {
        box(1.2, 0.06, 0.8, M.wood, x, 0.76, z);
        for (const dx of [-0.52, 0.52]) for (const dz of [-0.32, 0.32]) box(0.05, 0.74, 0.05, M.metal, x + dx, 0.37, z + dz);
        for (const dz of [-0.65, 0.65]) {
          round(0.36, 0.08, 0.36, 0.035, M.red, x, 0.48, z + dz);
          for (const dx of [-0.13, 0.13]) for (const k of [-0.13, 0.13]) cyl(0.018, 0.018, 0.45, M.metal, x + dx, 0.23, z + dz + k, 0, 0, 0, 6);
        }
        // ラーメンどんぶり
        const bx = x - 0.24;
        put(new THREE.LatheGeometry([[0, 0], [0.07, 0], [0.075, 0.02], [0.15, 0.08], [0.175, 0.13], [0.162, 0.13], [0.13, 0.08], [0, 0.04]].map(([a, b]) => new THREE.Vector2(a, b)), 18), M.paintRed, bx, 0.79, z);
        cyl(0.15, 0.135, 0.02, M.orange, bx, 0.895, z, 0, 0, 0, 18);
        for (let i = 0; i < 6; i++) put(new THREE.TorusGeometry(0.035 + (i % 3) * 0.012, 0.007, 4, 10), M.yellow, bx + Math.cos(i) * 0.06, 0.908, z + Math.sin(i) * 0.06, HALF, 0, 0);
        cyl(0.05, 0.05, 0.015, M.soil, bx + 0.06, 0.915, z, 0, 0, 0, 12);
        cyl(0.028, 0.028, 0.016, M.white, bx - 0.05, 0.918, z + 0.05, 0, 0, 0, 10);
        box(0.06, 0.012, 0.09, M.green, bx - 0.02, 0.918, z - 0.07, 0, 0.5, 0);
        for (const dz of [-0.015, 0.015]) box(0.34, 0.008, 0.008, M.straw, bx, 0.93, z + 0.17 + dz);
        can(x + 0.3, 0.79, z - 0.1, 0, 2);
        bottle(x + 0.42, 0.79, z + 0.05, 0, 1, 3, 0, 0.5);
        cyl(0.04, 0.035, 0.11, M.clear, x + 0.2, 0.845, z + 0.1, 0, 0, 0, 10);
        box(0.09, 0.1, 0.09, M.wood, x + 0.34, 0.84, z + 0.16);
      }
      // 調理場とカウンター
      counter(0.3, -1.55, 3);
      box(2.4, 0.85, 0.55, M.paintSilver, 0.6, 0.43, -2.5);
      for (const [x, r] of [[-0.1, 0.22], [0.6, 0.18], [1.3, 0.2]]) {
        cyl(r, r, 0.04, M.black, x, 0.87, -2.5, 0, 0, 0, 18);
        cyl(r * 0.9, r * 0.82, 0.26, M.metal, x, 1.02, -2.5, 0, 0, 0, 18);
        cyl(r * 0.93, r * 0.93, 0.025, M.paintSilver, x, 1.165, -2.5, 0, 0, 0, 18);
        ball(0.025, M.black, x, 1.2, -2.5, 8);
      }
      box(2.6, 0.3, 0.6, M.metal, 0.6, 2.1, -2.48);
      box(0.5, 0.45, 0.4, M.metal, 0.6, 2.47, -2.55);
      for (let i = 0; i < 8; i++) cyl(0.1, 0.07, 0.05, M.white, -2.9 + (i % 2) * 0.25, 1.35 + Math.floor(i / 2) * 0.055, -2.55, 0, 0, 0, 14);
      box(0.9, 0.04, 0.3, M.wood, -2.75, 1.3, -2.58);
      // 短冊のお品書き
      ['ラーメン 550', 'カレー 600', 'かつ丼 750', '親子丼 700', 'そば 450', 'うどん 450', 'かき氷 300', 'ラムネ 120'].forEach((item, i) => {
        const [food, yen] = item.split(' ');
        plane(0.2, 0.75, props.sign(`tanzaku-${i}`, 0.2, 0.75, (g, w, h) => {
          g.fillStyle = '#f2e8c6'; g.fillRect(0, 0, w, h);
          [...food].forEach((ch, k) => props.text(g, ch, w / 2, h * 0.09 + k * h * 0.13, w * 0.68, '#1c140c'));
          props.text(g, yen, w / 2, h * 0.86, w * 0.4, '#a02418');
        }), -3.5, 1.75, -2 + i * 0.26, 0, HALF, 0);
      });
      // ブラウン管テレビと赤ちょうちん
      box(0.5, 0.06, 0.8, M.wood, 3.3, 1.9, 1.3);
      model('tv', 3.3, 1.93, 1.3, -HALF);
      for (const x of [-1.2, 1.2]) {
        put(new THREE.SphereGeometry(0.17, 12, 10).scale(1, 1.3, 1), M.paintRed, x, 2.25, -1.3);
        for (const y of [2.04, 2.47]) cyl(0.09, 0.09, 0.05, M.black, x, y, -1.3);
        cyl(0.006, 0.006, 0.3, M.black, x, 2.62, -1.3, 0, 0, 0, 4);
      }
    },
    stationery() {
      room('文具');
      shelf(-0.9, -2.55, 0, 4.8, boxes(4, 0.2, 0.27));
      shelf(-3.33, -0.3, HALF, 3.6, boxes(4, 0.11, 0.3));
      shelf(3.33, -0.6, -HALF, 2.8, boxes(4, 0.24, 0.2));
      box(2.2, 0.72, 1, M.wood, -0.9, 0.38, 0);
      for (let i = 0; i < 27; i++) {
        for (let k = 0; k < 2 + (i % 4); k++) pack(0.2, 0.018, 0.27, 4, i % 2, -1.85 + (i % 9) * 0.235, 0.755 + k * 0.02, -0.32 + Math.floor(i / 9) * 0.32, (k % 3) * 0.04);
      }
      for (let j = 0; j < 3; j++) { // 鉛筆立て
        const x = 0.55 + j * 0.3;
        cyl(0.07, 0.07, 0.13, M.paintBlue, 1.1 + j * 0.3, 1.075, -1.3, 0, 0, 0, 12);
        for (let i = 0; i < 9; i++) cyl(0.007, 0.007, 0.2, colors()[(i + j) % 8], 1.1 + j * 0.3 + Math.cos(i * 2.4) * 0.035, 1.18, -1.3 + Math.sin(i * 2.4) * 0.035, Math.sin(i * 2.4) * 0.2, 0, -Math.cos(i * 2.4) * 0.2, 6);
        ball(0.15, [M.red, M.blue, M.yellow][j], x + 1.2, 2.32, 1.9, 12); // 紙風船
        cyl(0.004, 0.004, 0.32, M.white, x + 1.2, 2.6, 1.9, 0, 0, 0, 4);
      }
      counter(1.6, -1.3, 1.7);
      // 雑誌の台
      box(0.5, 0.5, 2, M.wood, 3.25, 0.25, 1.5);
      for (let k = 0; k < 7; k++) pack(0.3, 0.02, 0.24, 7, k, 3.22, 0.52 + (k % 2) * 0.012, 0.65 + k * 0.29, 0.04);
    },
    candy() {
      room('駄菓子');
      shelf(-0.9, -2.55, 0, 4.8, boxes(2, 0.22, 0.2));
      shelf(3.33, -0.6, -HALF, 2.8, boxes(3, 0.19, 0.25));
      // 駄菓子の台、木の仕切り箱、ふた付きのびん
      for (const [y, z, row] of [[0.45, 0.55, 2], [0.68, 0, 2]]) {
        box(3.9, 0.07, 0.56, M.wood, -1.2, y, z);
        box(3.9, y, 0.05, M.wood, -1.2, y / 2, z - 0.26);
        box(3.9, 0.09, 0.03, M.wood, -1.2, y + 0.07, z + 0.27);
        for (let i = 0; i < 10; i++) {
          const x = -2.95 + i * 0.39;
          box(0.02, 0.09, 0.52, M.wood, x - 0.195, y + 0.07, z);
          if (i % 3 === 1) {
            cyl(0.13, 0.13, 0.26, M.clear, x, y + 0.17, z, 0, 0, 0, 14);
            cyl(0.138, 0.138, 0.045, M.paintRed, x, y + 0.32, z, 0, 0, 0, 14);
            for (let k = 0; k < 14; k++) ball(0.038, colors()[(i + k) % 8], x + Math.cos(k * 2.4) * 0.07, y + 0.07 + Math.floor(k / 5) * 0.055, z + Math.sin(k * 2.4) * 0.07, 6);
          } else {
            for (let k = 0; k < 8; k++) pack(0.15, 0.035, 0.11, row, i + (y > 0.5 ? 4 : 0), x + ((k % 3) - 1) * 0.025, y + 0.06 + Math.floor(k / 2) * 0.028, z - 0.11 + (k % 2) * 0.2, ((k * 5) % 7 - 3) * 0.14);
          }
        }
      }
      // つるした袋菓子とくじ
      for (let i = 0; i < 9; i++) {
        cyl(0.004, 0.004, 1.15, M.metal, -3 + i * 0.45, 2.22, 1.3, 0, 0, 0, 4);
        for (let k = 0; k < 4; k++) pack(0.16, 0.14, 0.035, 2, i + k, -3 + i * 0.45 + (k % 2) * 0.02, 2.02 - k * 0.14 + 0.1, 1.3 + (k % 2) * 0.01);
      }
      box(1.6, 0.85, 0.6, M.paintWhite, 2.3, 0.43, 1.2); // アイスの冷凍庫
      box(1.5, 0.03, 0.52, M.clear, 2.3, 0.88, 1.2);
      plane(1.3, 0.34, paper('ice', 1.3, 0.34, '#2a8ad0', ['アイスクリーム'], '#fff'), 2.3, 0.55, 1.51);
      counter(1.7, -1.3, 1.7);
      plane(0.9, 0.55, paper('candy', 1.2, 0.6, '#f6d040', ['くじ引き 1回', '30円'], '#a02418'), 2.85, 2.4, -2.68);
    },
    electric() {
      room('電器');
      const ball_ = props.sign('tv-baseball', 0.92, 0.56, (g, w, h) => {
        g.fillStyle = '#2f7a3a'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#a8764a'; g.beginPath(); g.moveTo(w / 2, h * 0.92); g.lineTo(w * 0.2, h * 0.52); g.lineTo(w / 2, h * 0.2); g.lineTo(w * 0.8, h * 0.52); g.fill();
        g.fillStyle = '#fff'; for (const [x, y] of [[0.5, 0.88], [0.73, 0.52], [0.5, 0.25], [0.27, 0.52], [0.5, 0.55]]) g.fillRect(w * x - 6, h * y - 6, 12, 12);
        g.fillStyle = '#0c1c2c'; g.fillRect(8, 8, w * 0.34, h * 0.16);
        props.text(g, '花灯り 3-2', w * 0.18, h * 0.16, h * 0.09, '#fff');
      }, { glow: 0.75 });
      for (const x of [-2.6, -1.35, -0.1]) {
        box(1.18, 0.5, 0.5, M.wood, x, 0.27, -2.45);
        for (const y of [0.18, 0.38]) box(1, 0.02, 0.02, M.dark, x, y, -2.19);
        round(1.06, 0.7, 0.3, 0.05, M.paintBlack, x, 0.9, -2.48);
        plane(0.92, 0.56, ball_, x, 0.92, -2.322);
      }
      shelf(-1.35, -2.7, 0, 3.8, () => {}, 0, false);
      box(3.8, 0.05, 0.36, M.wood, -1.35, 1.6, -2.6);
      for (let i = 0; i < 8; i++) pack(0.4, 0.32, 0.3, 5, i, -3 + i * 0.47, 1.79, -2.58);
      for (const x of [1.05, 1.9]) {
        round(0.75, 1.7, 0.62, 0.07, x > 1.5 ? M.paintSilver : M.paintWhite, x, 0.91, -2.4);
        box(0.72, 0.015, 0.02, M.metal, x, 1.15, -2.08);
        for (const y of [0.85, 1.4]) box(0.035, 0.3, 0.04, M.metal, x - 0.3, y, -2.07);
        plane(0.3, 0.14, paper('sale', 0.3, 0.14, '#f6e040', ['特価品'], '#c0201c'), x + 0.1, 1.55, -2.075);
      }
      shelf(-3.33, -0.3, HALF, 3.6, boxes(5, 0.34, 0.3), 3);
      for (const z of [-1.3, -0.3, 0.7]) { // 扇風機
        cyl(0.22, 0.24, 0.08, M.white, 3.1, 0.1, z, 0, 0, 0, 16);
        cyl(0.028, 0.028, 0.95, M.metal, 3.1, 0.57, z, 0, 0, 0, 8);
        cyl(0.08, 0.08, 0.14, M.white, 3.13, 1.15, z, 0, 0, HALF, 12);
        for (const r of [0.28, 0.18, 0.09]) put(new THREE.TorusGeometry(r, 0.006, 5, 24), M.metal, 3.0, 1.15, z, 0, HALF, 0);
        for (let k = 0; k < 8; k++) box(0.008, 0.56, 0.008, M.metal, 3.0, 1.15, z, (k * Math.PI) / 8, 0, 0);
        for (let k = 0; k < 3; k++) put(new THREE.CircleGeometry(0.1, 10).scale(0.7, 1.25, 1).translate(0, 0.12, 0).rotateZ((k * Math.PI * 2) / 3), M.clear, 3.04, 1.15, z, 0, -HALF, 0);
      }
      for (let i = 0; i < 6; i++) pack(0.36, 0.26, 0.28, 5, i + 2, 3.25, 0.14 + (i % 2) * 0.27, 1.5 + Math.floor(i / 2) * 0.34, -HALF);
      counter(0.5, -0.9, 1.8);
      box(0.7, 0.5, 0.45, M.wood, 2.1, 0.29, 1.7); // むかしのテレビ
      model('tv', 2.1, 0.54, 1.7);
    },
  };
  return function shop(x, z, turn, n) {
    const def = SHOPS[n % SHOPS.length];
    const { name, color, kind } = def;
    const open = kind !== 'closed';
    const walls = [M.plaster, M.shitami, M.mortar, M.sugi][n % 4];
    const base = height(x, z);
    at(x, z, turn);
    box(7.9, 2.4, 6.3, M.concrete, 0, -1.3, 0); // 坂でも浮かない土台
    if (open) {
      box(8, 0.12, 6.4, M.concrete, 0, -0.03, 0);
      box(7.4, 0.02, 5.8, kind === 'barber' || kind === 'stationery' ? M.floor : tile, 0, 0.04, 0);
      box(7.6, 2.8, 0.2, walls, 0, 1.4, -2.9);
      for (const s of [-1, 1]) {
        box(0.2, 2.8, 5.8, walls, s * 3.7, 1.4, 0);
        box(0.04, 2.6, 5.6, inner, s * 3.58, 1.35, 0);
        box(1, 2.8, 0.2, walls, s * 3.3, 1.4, 2.9);
        // 半分開いたガラス戸
        box(1.55, 2.2, 0.03, M.clear, s * 2.03, 1.15, 2.95);
        for (const px of [1.27, 2.03, 2.8]) box(0.08, 2.3, 0.09, M.wood, s * px, 1.15, 2.97);
        for (const y of [0.08, 0.8, 2.26]) box(1.6, 0.08, 0.09, M.wood, s * 2.03, y, 2.97);
      }
      box(7.2, 2.6, 0.04, inner, 0, 1.35, -2.78);
      box(5.6, 0.45, 0.2, walls, 0, 2.55, 2.9);
      box(7.6, 3, 6, walls, 0, 4.3, 0); // 2階
      box(7.2, 0.04, 5.6, inner, 0, 2.76, 0);
      const wall = (lx, lz, w, d) => { const p = world(lx, lz); solid(p.x, p.z, turn, w, d); };
      wall(0, -2.9, 7.6, 0.3);
      for (const s of [-1, 1]) { wall(s * 3.7, 0, 0.3, 6); wall(s * 2.53, 2.9, 2.55, 0.25); }
      floor = { y: base, turn };
      FIT[kind]();
      at(x, z, turn);
      signs.inside(kind);
      const items = { liquor: [[1.2, -1.3, 1.9, 0.7], [3.1, -0.5, 0.7, 2.2], [-1.7, 0.3, 1.8, 0.5]], barber: [[-2.35, -1.6, 0.8, 0.8], [-2.35, 0.6, 0.8, 0.8], [3.2, -0.6, 0.6, 2.4]], diner: [[0.3, -1.55, 3, 0.7], [-2.3, 0.6, 1.2, 0.8], [2.3, 0.6, 1.2, 0.8], [-2.3, -1, 1.2, 0.8]], stationery: [[-0.9, 0, 2.2, 1], [1.6, -1.3, 1.7, 0.7]], candy: [[-1.2, 0.25, 3.9, 1], [2.3, 1.2, 1.6, 0.6]], electric: [[0.5, -0.9, 1.8, 0.7], [2.1, 1.7, 0.7, 0.45], [3.1, -0.3, 0.5, 2.4]] };
      for (const [ix, iz, w, d] of items[kind]) wall(ix, iz, w, d);
      rooms.push({ x, z, turn, w: 3.7, d: 2.9 });
    } else {
      box(8, 0.3, 6.4, M.concrete, 0, 0.05, 0);
      box(7.6, 5.6, 6, walls, 0, 3, 0);
      box(5.6, 2.4, 0.08, M.shutter, 0, 1.35, 3.03);
      box(5.8, 0.3, 0.2, M.rust, 0, 2.66, 3.08);
      solid(x, z, turn, 8, 6.4);
    }
    at(x, z, turn); // 中身を置いたあとも基準は同じ
    for (const s of [-1, 1]) {
      for (const lz of [-1.4, 1.2]) windowUnit(s * 3.81, 4.5, lz, s * HALF, 1.3, 0.95);
      windowUnit(s * 3.81, 1.7, -1.5, s * HALF, 1.1, 0.8);
      windowUnit(s * 2, 4.5, -3.01, Math.PI, 1.5, 0.95);
      box(0.12, 0.16, 6.1, M.dark, s * 3.82, 2.92, 0);
      for (const e of [-1, 1]) box(0.16, 5.75, 0.16, M.dark, s * 3.79, 2.88, e * 2.99); // 角の柱
    }
    box(7.7, 0.16, 0.12, M.dark, 0, 2.92, -3.04);
    box(1, 2, 0.08, M.wood, 1.9, 1.05, -3.05);
    box(1.2, 0.08, 0.5, M.tin, 1.9, 2.2, -3.2, -0.25);
    ball(0.05, M.metal, 1.6, 1.05, -3.11);
    windowUnit(-1.6, 1.7, -3.01, Math.PI, 1.4, 0.8);
    gable(8.2, 7, 1.3, 5.8, n % 2 ? M.tin : M.mossTile, walls, 0.18, 0.35);
    // ひさしと看板
    box(8, 0.1, 1.5, n % 3 ? M.tin : M.rust, 0, 2.95, 3.6, 0.3);
    signs.outside(x, z, turn, name, kind);
    at(x, z, turn);
    for (const s of [-1, 1]) windowUnit(s * 2.1, 5, 3, 0, 1.6, 0.9, open && s < 0);
    if (kind === 'barber') {
      for (const y of [0.83, 1.8]) box(0.07, 0.05, 0.3, M.metal, 3.45, y, 3.1); // 壁の金具
      for (let k = 0; k < 9; k++) cyl(0.14, 0.14, 0.11, [M.red, M.white, M.blue][k % 3], 3.45, 0.85 + k * 0.11, 3.25, 0, 0, 0, 12);
      ball(0.16, M.white, 3.45, 1.9, 3.25);
    } else if (open) {
      for (const s of [-1, 1]) {
        // 木の台と、すき間のあるビールケースに並べたびん
        const cx = s * 2.4;
        for (const dx of [-0.3, 0.3]) box(0.06, 0.24, 0.42, M.wood, cx + dx, 0.12, 3.6);
        for (const dz of [-0.14, 0, 0.14]) box(0.78, 0.03, 0.12, M.wood, cx, 0.255, 3.6 + dz);
        box(0.62, 0.03, 0.42, M.yellow, cx, 0.285, 3.6);
        for (const dz of [-0.2, 0.2]) for (const y of [0.34, 0.45]) box(0.62, 0.045, 0.022, M.yellow, cx, y, 3.6 + dz);
        for (const dx of [-0.3, 0, 0.3]) for (const dz of [-0.2, 0.2]) box(0.03, 0.2, 0.03, M.yellow, cx + dx, 0.385, 3.6 + dz);
        for (const dx of [-0.3, 0.3]) box(0.022, 0.045, 0.4, M.yellow, cx + dx, 0.45, 3.6);
        for (let i = 0; i < 8; i++) bottle(cx - 0.21 + (i % 4) * 0.14, 0.3, 3.51 + Math.floor(i / 4) * 0.18, 0, i + s + 1, 0, (i + 2) % 8);
      }
    }
    { const g = kit.lay(-3.85, 3); cyl(0.06, 0.06, 5.8 - g, M.rust, -3.85, (5.8 + g) / 2, 3, 0, 0, 0, 8); }
    kit.outdoorUnit(3.96, Math.max(kit.lay(3.96, 0.6), kit.lay(3.96, 1.4)) + 0.02, 1, HALF);
    box(0.5, 0.6, 1, M.concrete, 4.05, Math.max(kit.lay(3.96, 0.6), kit.lay(3.96, 1.4)) - 0.28, 1);
    living.pot(3.5, 3.8, base, n);
    if (n % 3 === 0) living.bicycle(-3.6, 4.2, base, 0.2);
    // 店先ののぼり旗(風でゆれる)。開いている店は「営業中」
    if (open || n % 2 === 0) {
      at(x, z, turn);
      const flags = [['営業中', '#c8281e'], ['大売出し', '#1f5fae'], ['新米入荷', '#2c7a36'], ['冷やし中華', '#d06a12'], ['アイス', '#1f86b8'], ['朝どれ野菜', '#4a8a2a']];
      const [label, color] = open ? flags[n % 2 ? 0 : 1 + (n % 5)] : flags[1 + (n % 5)];
      props.banner(3.35, kit.lay(3.35, 4.7), 4.7, label, color);
    }
    at(x, z, turn);
    const p = world(0, open ? 0.9 : 4.4);
    spots.push({ x: p.x, z: p.z, r: 1.6, label: open ? `${name}の人に声をかける` : `${name}をのぞく`, action: { say: def.say } });
  };
}
