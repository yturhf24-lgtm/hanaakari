// 自動販売機: 奥行きのある見本の窓、30本の立体の見本、値札つきボタン、お金まわり、取り出し口、空き容器入れ
import * as THREE from 'three';

// 見本の絵は16マスの1枚にまとめる。[名前, 小さい文字, 地の色, 文字の色, 中身の色, ふたの色]
const BOTTLES = [
  ['緑茶', '国産茶葉', '#2f7a3a', '#f4f2d8', '#a9b552', '#f4f4ee'], ['麦茶', 'カフェインゼロ', '#b8741c', '#fff6de', '#8a4e1a', '#c8402a'],
  ['天然水', '山のしずく', '#e8f4fa', '#1f6cb4', '#cfe6ee', '#3a9ad8'], ['ソーダ', '強炭酸', '#1d58b8', '#ffffff', '#d4ecf2', '#1d58b8'],
  ['レモン', 'ビタミンC', '#f2d324', '#2c7a34', '#efe08a', '#f2d324'], ['ほうじ茶', '香ばしい', '#7a3c1c', '#f6dfb4', '#8c4a20', '#f4f4ee'],
  ['スポーツ', '水分補給', '#f2f6fa', '#1c4fae', '#dfe8ea', '#1c4fae'], ['ぶどう', '果汁20%', '#5a2a7c', '#ffffff', '#5c2450', '#5a2a7c'],
];
const CANS = [
  ['コーラ', 'HANABI COLA', '#b81c1e', '#ffffff'], ['サイダー', 'みやま', '#1f9a70', '#ffffff'], ['みかん', '果汁100%', '#f08a1c', '#ffffff'], ['トーニック', 'エナジー', '#15181c', '#d8e83a'],
];
const SLIM = [
  ['微糖', 'COFFEE', '#b8923e', '#23150c'], ['無糖', 'BLACK', '#15130f', '#d8b25a'], ['カフェオレ', 'ミルク', '#d9c3a0', '#5a3218'], ['コーン', 'つぶ入り', '#f0b81e', '#8a3a10'],
];

const COLS = 12; // 1段に並ぶ見本の数
export function createVending(kit, sign, text) {
  const { M, put, box, round, cyl, plane, at, solid } = kit;
  const HALF = Math.PI / 2;
  const toned = (color) => { const m = new THREE.MeshStandardMaterial({ color }); m.userData.tone = m.color; return m; };
  const rubber = toned(0x17181a), steel = toned(0x8e9192), dark = toned(0x26282b), plate = toned(0xd9dad6);

  // ---- 見本の絵 ----
  const shadeEdges = (g, s) => { // 丸い筒に見えるよう、正面に光の筋
    for (const [x, w, a] of [[150, 26, 0.34], [186, 10, 0.2], [352, 12, 0.14]]) {
      const k = g.createLinearGradient(x, 0, x + w, 0);
      k.addColorStop(0, 'rgba(255,255,255,0)'); k.addColorStop(0.5, `rgba(255,255,255,${a})`); k.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = k; g.fillRect(x, 0, w, s);
    }
  };
  const stack = (g, str, x, y, size, step, color) => [...str].forEach((c, i) => text(g, c, x, y + i * step, size, color));
  const tiny = (g, x, y, w, rows, color) => {
    g.fillStyle = color;
    for (let r = 0; r < rows; r++) for (let i = 0; i < w; i += 8) if ((i * 13 + r * 7) % 11 > 2) g.fillRect(x + i, y + r * 11, 6, 4);
  };
  const atlas = () => sign('drink-atlas', 1, 1, (g) => {
    const S = 512;
    const cell = (n, draw) => {
      g.save(); g.translate((n % 4) * S, Math.floor(n / 4) * S); g.beginPath(); g.rect(0, 0, S, S); g.clip(); draw(); g.restore();
    };
    BOTTLES.forEach(([name, sub, ground, ink, drink, cap], n) => cell(n, () => {
      g.fillStyle = drink; g.fillRect(0, 0, S, S);
      for (let i = 0; i < S; i += 32) { g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(i, 330, 5, 182); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(i + 9, 330, 6, 182); } // 下半分のみぞ
      for (const y of [352, 392, 432]) { g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, y, S, 5); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(0, y + 6, S, 4); }
      g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, 56, S, 26); // 首の空気
      g.fillStyle = cap; g.fillRect(0, 0, S, 50);
      g.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < S; i += 14) g.fillRect(i, 0, 4, 42);
      g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, 48, S, 4);
      // ラベル
      const top = 160, tall = 180, wash = g.createLinearGradient(0, top, 0, top + tall);
      const light = new THREE.Color(ground).offsetHSL(0, 0, 0.07).getStyle();
      wash.addColorStop(0, light); wash.addColorStop(1, ground);
      g.fillStyle = wash; g.fillRect(0, top, S, tall);
      g.fillStyle = ink; g.fillRect(0, top + 5, S, 5); g.fillRect(0, top + tall - 12, S, 5);
      g.globalAlpha = 0.2; g.beginPath(); g.ellipse(256, top + 150, 130, 62, -0.2, 0, 7); g.fill(); g.globalAlpha = 1;
      const size = Math.min(68, 172 / name.length);
      text(g, name, 256, top + 78, size, ink);
      text(g, sub, 256, top + 30, 18, ink);
      text(g, '花灯り飲料', 256, top + 142, 20, ink);
      tiny(g, 26, top + 30, 80, 10, ink); tiny(g, 410, top + 30, 80, 10, ink);
      shadeEdges(g, S);
    }));
    const metal = (y, h) => { const k = g.createLinearGradient(0, y, 0, y + h); k.addColorStop(0, '#e2e4e4'); k.addColorStop(0.5, '#8d9192'); k.addColorStop(1, '#d4d6d6'); g.fillStyle = k; g.fillRect(0, y, 512, h); };
    [...CANS, ...SLIM].forEach(([name, sub, ground, ink], i) => cell(8 + i, () => {
      g.fillStyle = ground; g.fillRect(0, 0, S, S);
      const slim = i >= CANS.length;
      g.fillStyle = ink;
      g.globalAlpha = 0.16;
      if (slim) { g.beginPath(); g.ellipse(256, 400, 120, 90, 0, 0, 7); g.fill(); g.fillRect(0, 96, S, 8); }
      else for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(140 + ((k * 83) % 230), 400 - ((k * 57) % 290), 10 + (k % 4) * 9, 0, 7); g.fill(); }
      g.globalAlpha = 1;
      g.save(); g.translate(256, 262); if (!slim) g.rotate(-0.1);
      if (slim) stack(g, name, 0, -70, Math.min(92, 300 / name.length), Math.min(92, 290 / name.length), ink);
      else text(g, name, 0, 0, Math.min(64, 196 / name.length), ink);
      g.restore();
      text(g, sub, 256, slim ? 124 : 130, slim ? 30 : 22, ink);
      text(g, '花灯り飲料', 256, 440, 24, ink);
      tiny(g, 20, 130, 90, 24, ink); tiny(g, 406, 130, 90, 24, ink);
      metal(0, 46); metal(S - 30, 30);
      shadeEdges(g, S);
    }));
  }, { glow: 0.1, night: 0.5, px: 2048 });

  // 輪郭(半径、高さ、絵の上での高さ)を回して作る。正面が絵の中央
  function turned(n, profile, x, y, z, yaw) {
    const geo = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 14).rotateY(Math.PI + yaw);
    const uv = geo.attributes.uv, rows = profile.length;
    for (let i = 0; i < uv.count; i++) {
      const u = 0.004 + uv.getX(i) * 0.992, v = profile[i % rows][2];
      uv.setXY(i, ((n % 4) + u) / 4, 1 - (Math.floor(n / 4) + 1 - (0.004 + v * 0.992)) / 4);
    }
    const m = atlas();
    m.userData.soft = true;
    m.userData.near = 'small'; // 小さくても、離れた所から見えるように
    put(geo, m, x, y, z);
  }
  const BOTTLE = [[0.004, 0, 0], [0.028, 0, 0], [0.032, 0.006, 0.03], [0.032, 0.066, 0.33], [0.0328, 0.068, 0.34], [0.0328, 0.14, 0.685], [0.032, 0.142, 0.69], [0.029, 0.158, 0.77], [0.015, 0.18, 0.87], [0.0125, 0.184, 0.895], [0.0145, 0.185, 0.905], [0.0145, 0.201, 0.995], [0.001, 0.202, 1]];
  const can = (r, h) => [[0.004, 0.004, 0], [r * 0.82, 0, 0.01], [r, 0.007, 0.055], [r, h - 0.011, 0.91], [r * 0.83, h - 0.002, 0.955], [r * 0.83, h, 0.97], [r * 0.77, h, 0.98], [r * 0.76, h - 0.004, 0.985], [0.001, h - 0.004, 0.99]];
  const CAN = can(0.0328, 0.122), THIN = can(0.0262, 0.105);

  // ---- 印刷された面 ----
  const buttons = (seed, row) => sign(`vend-keys-${seed}-${row}`, 1, 0.062, (g, w, h) => {
    g.fillStyle = '#d4d6d4'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < COLS; i++) {
      const hot = isHot(seed, row, i), sold = (i * 7 + row * 5 + seed * 3) % 29 === 11, x = (i + 0.5) * (w / COLS);
      const price = row === 0 ? [160, 160, 130, 160, 170, 160, 160, 150, 160, 130, 160, 180][i] : row === 1 ? 130 + (i % 3) * 10 : 120 + (i % 2) * 10;
      g.fillStyle = hot ? '#d23a2c' : '#1f68b6'; g.beginPath(); g.roundRect(x - w * 0.038, 4, w * 0.076, h * 0.36, 5); g.fill();
      text(g, hot ? 'あったか〜い' : 'つめた〜い', x, h * 0.25, h * 0.18, '#fff');
      g.fillStyle = '#f8f8f4'; g.fillRect(x - w * 0.038, h * 0.46, w * 0.076, h * 0.48);
      text(g, sold ? '売切' : String(price), x - 4, h * 0.71, h * 0.44, sold ? '#c02a20' : '#1b1b1b');
      if (!sold) text(g, '円', x + w * 0.031, h * 0.76, h * 0.22, '#1b1b1b');
    }
  }, { glow: 0.22, night: 0.75, px: 2048 });
  const isHot = (seed, row, i) => row === 2 && seed !== 1 && i >= 5;

  const header = (seed, color) => sign(`vend-top-${seed}`, 1.06, 0.15, (g, w, h) => {
    const k = g.createLinearGradient(0, 0, w, 0); k.addColorStop(0, color); k.addColorStop(1, new THREE.Color(color).offsetHSL(0, 0, 0.09).getStyle());
    g.fillStyle = k; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(w * 0.62, h); g.quadraticCurveTo(w * 0.78, 0, w, h * 0.2); g.lineTo(w, h); g.fill();
    g.fillStyle = '#f4e27a'; g.beginPath(); g.arc(h * 0.75, h * 0.56, h * 0.2, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 5; for (const r of [0.28, 0.36]) { g.beginPath(); g.arc(h * 0.75, h * 0.56, h * r, 3.7, 5.7); g.stroke(); }
    text(g, '花灯り飲料', w * 0.4, h * 0.5, h * 0.48, '#fff');
    text(g, 'HANABI BEVERAGE', w * 0.82, h * 0.42, h * 0.17, '#fff');
    text(g, 'いつもの道に、ひと休み。', w * 0.82, h * 0.68, h * 0.15, '#fff');
  }, { glow: 0.28, night: 0.6, px: 1024 });

  const scuff = (g, w, h, n) => { // 下のほうの泥はねと、すり傷
    const k = g.createLinearGradient(0, h * 0.72, 0, h); k.addColorStop(0, 'rgba(70,58,40,0)'); k.addColorStop(1, 'rgba(70,58,40,.62)');
    const old = g.createLinearGradient(0, 0, w, h); old.addColorStop(0, 'rgba(255,250,235,.12)'); old.addColorStop(0.5, 'rgba(60,54,44,.05)'); old.addColorStop(1, 'rgba(60,54,44,.16)'); g.fillStyle = old; g.fillRect(0, 0, w, h); // 日焼け
    for (let i = 0; i < n; i++) { const x = (i * 151.7) % w, len = h * (0.05 + (i % 7) * 0.03); g.fillStyle = 'rgba(52,44,32,.1)'; g.fillRect(x, 0, 1 + (i % 4), len); } // 上からの雨だれ
    for (let i = 0; i < n / 3; i++) { const x = i % 2 ? (i * 37) % 30 : w - ((i * 37) % 30), y = h * (0.6 + ((i * 17) % 40) / 100); g.fillStyle = 'rgba(112,62,28,.55)'; g.beginPath(); g.ellipse(x, y, 2 + (i % 5), 4 + (i % 9), 0, 0, 7); g.fill(); } // さび
    g.fillStyle = k; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) { const x = (i * 197.3) % w, y = h * 0.35 + ((i * 331.7) % (h * 0.62)), a = (i * 1.7) % 3; g.strokeStyle = i % 3 ? 'rgba(235,235,230,.22)' : 'rgba(40,34,28,.28)'; g.lineWidth = 1 + (i % 2); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * (12 + (i % 5) * 9), y + Math.sin(a) * 14); g.stroke(); }
    for (let i = 0; i < n * 3; i++) { g.fillStyle = 'rgba(78,62,42,.3)'; g.beginPath(); g.arc((i * 73.1) % w, h - ((i * 41.9) % (h * 0.24)), 1 + (i % 4), 0, 7); g.fill(); }
  };
  const lower = (seed, color) => sign(`vend-door-${seed}`, 1.06, 0.6, (g, w, h) => {
    const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, color); k.addColorStop(1, new THREE.Color(color).offsetHSL(0, 0, -0.07).getStyle());
    g.fillStyle = k; g.fillRect(0, 0, w, h);
    const label = (x, y, lw, lh, bg, lines) => { g.fillStyle = bg; g.beginPath(); g.roundRect(x, y, lw, lh, 6); g.fill(); lines.forEach(([str, size, ink, dy]) => text(g, str, x + lw / 2, y + lh * dy, size, ink)); };
    label(34, 34, 236, 92, '#f7f6ee', [['空き容器は', 30, '#1c6a3a', 0.32], ['リサイクルボックスへ', 22, '#1c6a3a', 0.7]]);
    label(34, 138, 236, 60, '#f0cd2c', [['防犯カメラ作動中', 26, '#1d1d1d', 0.52]]);
    label(34, 210, 236, 92, '#fdfdfa', [['この自販機の住所', 19, '#1a4a90', 0.22], ['花灯り村 本町 1-3', 25, '#111', 0.54], ['管理番号 H-0127', 18, '#444', 0.83]]);
    label(290, 34, 112, 112, '#2f9a58', [['省エネ', 30, '#fff', 0.38], ['ヒートポンプ', 15, '#fff', 0.7]]);
    label(290, 158, 260, 62, '#ffffff', [['新500円硬貨 使えます', 21, '#c02a20', 0.5]]);
    for (const [i, d] of ['1000', '500', '100', '50', '10'].entries()) { g.fillStyle = i ? '#c9cbc9' : '#b9cfb4'; g.beginPath(); if (i) g.arc(330 + i * 46, 262, 19, 0, 7); else g.roundRect(292, 244, 62, 36, 3); g.fill(); text(g, d, i ? 330 + i * 46 : 323, 263, 16, '#222'); }
    scuff(g, w, h, 46);
  }, { glow: 0.02, night: 0.1, px: 1024 });

  const side = (seed, color) => sign(`vend-flank-${seed}`, 0.56, 1.78, (g, w, h) => {
    const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, new THREE.Color(color).offsetHSL(0, 0, 0.06).getStyle()); k.addColorStop(1, color);
    g.fillStyle = k; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.13)'; g.beginPath(); g.moveTo(0, h * 0.52); g.bezierCurveTo(w * 0.4, h * 0.4, w * 0.6, h * 0.66, w, h * 0.5); g.lineTo(w, h * 0.78); g.bezierCurveTo(w * 0.6, h * 0.9, w * 0.4, h * 0.66, 0, h * 0.8); g.fill();
    g.fillStyle = '#f4e27a'; g.beginPath(); g.arc(w / 2, h * 0.17, w * 0.1, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 9; for (const r of [0.16, 0.22]) { g.beginPath(); g.arc(w / 2, h * 0.17, w * r, 3.7, 5.7); g.stroke(); }
    stack(g, '花灯り飲料', w / 2, h * 0.29, w * 0.2, w * 0.215, '#fff');
    text(g, 'HANABI BEVERAGE', w / 2, h * 0.7, w * 0.07, '#fff');
    scuff(g, w, h, 60);
    g.fillStyle = 'rgba(0,0,0,.22)'; for (let i = 0; i < 12; i++) g.fillRect(w * 0.18, h * 0.86 + i * 13, w * 0.64, 5); // 通風口
  }, { glow: 0.01, night: 0.06, px: 640 });

  const till = () => sign('vend-till', 0.25, 0.5, (g, w, h) => {
    const k = g.createLinearGradient(0, 0, w, h); k.addColorStop(0, '#c9cbca'); k.addColorStop(0.5, '#a9acac'); k.addColorStop(1, '#bcbebe');
    g.fillStyle = k; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(255,255,255,${((y * 37) % 10) / 90})`; g.fillRect(0, y, w, 1); } // ヘアライン
    g.fillStyle = '#0c0d0e'; g.beginPath(); g.roundRect(w * 0.1, h * 0.045, w * 0.8, h * 0.13, 10); g.fill(); // 金額
    text(g, '0', w * 0.78, h * 0.115, h * 0.1, '#ff5a30');
    text(g, '投入金額', w * 0.32, h * 0.11, h * 0.034, '#d8d8d0');
    text(g, '硬貨', w * 0.27, h * 0.215, h * 0.032); text(g, '紙幣 1000円', w * 0.62, h * 0.405, h * 0.03);
    text(g, '返却', w * 0.8, h * 0.215, h * 0.032);
    g.fillStyle = '#3ac24a'; for (const x of [0.4, 0.5, 0.6, 0.7, 0.8]) { g.beginPath(); g.moveTo(w * x, h * 0.505); g.lineTo(w * x + 12, h * 0.525); g.lineTo(w * x - 12, h * 0.525); g.fill(); }
    g.fillStyle = '#15181b'; g.beginPath(); g.roundRect(w * 0.12, h * 0.56, w * 0.76, h * 0.23, 16); g.fill(); // 電子マネー
    g.strokeStyle = '#3aa0ff'; g.lineWidth = 8; g.beginPath(); g.arc(w / 2, h * 0.665, h * 0.06, 0, 7); g.stroke();
    text(g, 'タッチ', w / 2, h * 0.667, h * 0.034, '#dff0ff'); text(g, '電子マネー', w / 2, h * 0.765, h * 0.026, '#dff0ff');
    text(g, 'おつり', w / 2, h * 0.83, h * 0.032);
  }, { glow: 0.12, night: 0.4, px: 768 });

  const bin = () => sign('vend-bin', 0.34, 0.4, (g, w, h) => {
    g.fillStyle = '#2462a8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f6f6f0'; g.beginPath(); g.roundRect(24, 40, w - 48, h - 80, 20); g.fill();
    text(g, 'あきかん', w / 2, h * 0.28, 74, '#2462a8'); text(g, 'ペットボトル', w / 2, h * 0.47, 60, '#2462a8');
    text(g, '専用', w / 2, h * 0.64, 60, '#c02a20'); text(g, '家庭ごみは入れないでください', w / 2, h * 0.81, 30, '#333');
    scuff(g, w, h, 26);
  }, { glow: 0.02, night: 0.08 });

  // 内側から光る白い背板。上と下の蛍光灯のまわりが明るい
  const back = () => sign('vend-back', 1, 0.98, (g, w, h) => {
    g.fillStyle = '#e4e9ea'; g.fillRect(0, 0, w, h);
    for (const y of [0, 0.32, 0.63]) { const k = g.createLinearGradient(0, h * y, 0, h * (y + 0.31)); k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(1, 'rgba(150,166,172,.55)'); g.fillStyle = k; g.fillRect(0, h * y, w, h * 0.31); }
    for (let i = 0; i < COLS; i++) { // 見本のうしろの影
      const k = g.createLinearGradient(w * ((i + 0.1) / COLS), 0, w * ((i + 0.95) / COLS), 0); k.addColorStop(0, 'rgba(40,52,58,0)'); k.addColorStop(0.55, 'rgba(40,52,58,.34)'); k.addColorStop(1, 'rgba(40,52,58,0)'); g.fillStyle = k; g.fillRect(w * ((i + 0.1) / COLS), 0, (w * 0.85) / COLS, h);
    }
  }, { glow: 0.16, night: 0.66 });

  const pane = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    for (const [x, w, a] of [[40, 70, 0.17], [130, 22, 0.12], [210, 90, 0.08]]) { const k = g.createLinearGradient(x, 0, x + w, w * 0.4); k.addColorStop(0, 'rgba(235,245,255,0)'); k.addColorStop(0.5, `rgba(235,245,255,${a})`); k.addColorStop(1, 'rgba(235,245,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 256, 256); }
    const dust = g.createLinearGradient(0, 190, 0, 256); dust.addColorStop(0, 'rgba(150,140,115,0)'); dust.addColorStop(1, 'rgba(150,140,115,.2)'); g.fillStyle = dust; g.fillRect(0, 0, 256, 256);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.05 });
    m.userData.soft = true;
    return m;
  })();
  const galv = toned(0x9ea3a3);
  // 裏: 亜鉛めっきの板、放熱の格子、配線、銘板
  function rear() {
    box(1.12, 1.78, 0.012, galv, 0, 1.07, -0.386);
    for (const px of [-0.52, 0, 0.52]) box(0.03, 1.76, 0.012, steel, px, 1.07, -0.395);
    for (const y of [0.24, 0.9, 1.9]) box(1.1, 0.025, 0.012, steel, 0, y, -0.395);
    for (let i = 0; i < 14; i++) { box(0.44, 0.013, 0.02, rubber, 0.26, 0.32 + i * 0.036, -0.396); if (i < 7) box(0.44, 0.013, 0.02, rubber, -0.26, 1.5 + i * 0.036, -0.396); }
    plane(0.3, 0.2, sign('vend-plate', 0.3, 0.2, (g, w, h) => { g.fillStyle = '#c9ccca'; g.fillRect(0, 0, w, h); ['自動販売機 HB-36型', '定格電圧 100V 50/60Hz', '年間消費電力量 480kWh', '製造 2011年', '花灯り電機株式会社'].forEach((t, i) => text(g, t, w * 0.08, h * (0.16 + i * 0.17), h * 0.1, '#222', 'left')); }, { glow: 0.02, night: 0.05 }), -0.26, 1.18, -0.3935, 0, Math.PI, 0);
    box(0.16, 0.2, 0.06, plate, -0.44, 0.42, -0.42);
    for (const [px, y] of [[-0.5, 1.95], [0.5, 1.95]]) box(0.07, 0.05, 0.3, steel, px, y + 0.03, -0.3); // 倒れどめの金具
  }
  return function vending(x, z, turn, variant = 0) {
    const v = variant % 3;
    const [paint, color] = [[M.paintRed, '#b3251e'], [M.paintWhite, '#2f86a8'], [M.paintBlue, '#1d4f98']][v];
    at(x, z, turn);
    // 土台、足、うしろの配線
    box(1.34, 0.1, 0.96, M.concrete, 0, 0.05, 0);
    for (const dx of [-0.48, 0.48]) for (const dz of [-0.3, 0.26]) { cyl(0.018, 0.018, 0.08, steel, dx, 0.13, dz, 0, 0, 0, 8); cyl(0.045, 0.05, 0.02, rubber, dx, 0.11, dz, 0, 0, 0, 14); }
    box(1.06, 0.06, 0.02, rubber, 0, 0.14, 0.3);
    cyl(0.011, 0.011, 1.1, rubber, 0.5, 0.65, -0.385, 0, 0, 0, 6);
    // 本体と、前に重なる扉(左に蝶番、右にすきま)
    round(1.16, 1.82, 0.6, 0.02, paint, 0, 1.07, -0.08);
    box(1.14, 1.8, 0.012, rubber, 0, 1.07, 0.226);
    for (const s of [-1, 1]) round(0.055, 1.82, 0.165, 0.014, paint, s * 0.5525, 1.07, 0.314);
    round(1.06, 0.2, 0.165, 0.014, paint, 0, 1.88, 0.314);
    round(1.06, 0.64, 0.165, 0.014, paint, 0, 0.48, 0.314);
    for (const y of [0.4, 1.74]) box(0.02, 0.11, 0.06, steel, -0.586, y, 0.25);
    plane(1.06, 0.15, header(v, color), 0, 1.885, 0.3975);
    for (const s of [-1, 1]) plane(0.56, 1.78, side(v, color), s * 0.581, 1.07, -0.085, 0, s * HALF, 0);
    round(0.03, 0.2, 0.02, 0.006, steel, 0.553, 1.16, 0.402); // 鍵と取っ手
    cyl(0.013, 0.013, 0.014, rubber, 0.553, 1.2, 0.412, HALF, 0, 0, 12);
    rear();
    // 見本の窓
    plane(1.05, 0.98, back(), 0, 1.29, 0.2335);
    for (const s of [-1, 1]) box(0.012, 0.98, 0.15, plate, s * 0.519, 1.29, 0.31);
    box(1.04, 0.018, 0.03, M.glow, 0, 1.768, 0.36);
    for (let row = 0; row < 3; row++) {
      const base = 1.5 - row * 0.302;
      box(1.03, 0.008, 0.13, plate, 0, base - 0.004, 0.305);
      if (row) box(1.03, 0.01, 0.014, M.glow, 0, base + 0.222, 0.365); // 棚の下の明かり
      for (let i = 0; i < COLS; i++) {
        const px = -0.4675 + i * 0.085, yaw = (((i * 37 + row * 13 + v * 7) % 9) - 4) * 0.012;
        if (row === 0) turned([0, 0, 2, 5, 7, 1, 6, 3, 4, 2, 6, 5][(i + v * 3) % COLS], BOTTLE, px, base, 0.31, yaw);
        else if (row === 1) { const k = (i + v * 2) % COLS; if (k < 4) turned([4, 3, 6, 1][k], BOTTLE, px, base, 0.31, yaw); else turned(8 + ((k + v) % 4), CAN, px, base, 0.31, yaw); }
        else if (i < 5) turned(8 + ((i + v * 2) % 4), CAN, px, base, 0.31, yaw);
        else turned(12 + ((i + v) % 4), THIN, px, base, 0.31, yaw);
        // 押しボタン: ふちと、光る面
        box(0.072, 0.02, 0.012, rubber, px, base - 0.067, 0.392);
        box(0.062, 0.013, 0.012, isHot(v, row, i) ? M.red : M.blue, px, base - 0.067, 0.396);
      }
      box(1.04, 0.088, 0.02, plate, 0, base - 0.052, 0.378);
      plane(1.02, 0.056, buttons(v, row), 0, base - 0.032, 0.3888);
    }
    plane(1.05, 0.97, pane, 0, 1.29, 0.4); // 1枚の透明な板。空が斜めに映る
    for (const y of [0.803, 1.776]) box(1.05, 0.012, 0.03, steel, 0, y, 0.388);
    // 下の扉: 貼り紙、お金まわり
    plane(1.06, 0.6, lower(v, color), 0, 0.49, 0.3975);
    round(0.27, 0.54, 0.03, 0.01, steel, 0.37, 0.505, 0.402);
    plane(0.25, 0.5, till(), 0.37, 0.515, 0.4178);
    cyl(0.03, 0.03, 0.012, steel, 0.315, 0.625, 0.422, HALF, 0, 0, 20); // 硬貨の口
    box(0.006, 0.034, 0.006, rubber, 0.315, 0.625, 0.429);
    cyl(0.017, 0.02, 0.026, rubber, 0.445, 0.625, 0.428, HALF, 0, 0, 16); // 返却レバー
    round(0.012, 0.048, 0.012, 0.004, steel, 0.445, 0.62, 0.444);
    round(0.15, 0.05, 0.03, 0.01, dark, 0.385, 0.535, 0.424, 0.35); // お札の口
    box(0.1, 0.006, 0.01, rubber, 0.385, 0.54, 0.441);
    round(0.14, 0.066, 0.022, 0.01, dark, 0.37, 0.3, 0.421); // おつり
    box(0.112, 0.042, 0.004, M.clear, 0.37, 0.3, 0.434, -0.12);
    // 取り出し口: へこみ、はね上げのふた
    round(0.64, 0.2, 0.04, 0.02, dark, -0.13, 0.3, 0.404);
    box(0.57, 0.135, 0.006, rubber, -0.13, 0.3, 0.4255);
    box(0.56, 0.12, 0.008, M.clear, -0.13, 0.305, 0.434, -0.16);
    box(0.56, 0.014, 0.024, steel, -0.13, 0.244, 0.44);
    plane(0.2, 0.026, sign('vend-out', 0.2, 0.026, (g, w, h) => { g.fillStyle = '#26282b'; g.fillRect(0, 0, w, h); text(g, '▼ 取り出し口 ▼', w / 2, h / 2, h * 0.7, '#f2f2ea'); }, { glow: 0.1, night: 0.3 }), -0.13, 0.383, 0.4262);
    // 空き容器入れ: ななめの前面に丸い口が2つ
    round(0.4, 0.84, 0.4, 0.03, M.paintSilver, 0.88, 0.43, 0.04);
    round(0.425, 0.09, 0.43, 0.03, M.paintBlue, 0.88, 0.885, 0.04);
    plane(0.34, 0.4, bin(), 0.88, 0.36, 0.2425);
    for (const dx of [-0.095, 0.095]) {
      put(new THREE.TorusGeometry(0.064, 0.013, 8, 22), rubber, 0.88 + dx, 0.71, 0.243);
      cyl(0.06, 0.06, 0.006, rubber, 0.88 + dx, 0.71, 0.241, HALF, 0, 0, 20);
      for (let k = 0; k < 6; k++) box(0.052, 0.002, 0.002, dark, 0.88 + dx + Math.cos(k * 1.047) * 0.03, 0.71 + Math.sin(k * 1.047) * 0.03, 0.2455, 0, 0, k * 1.047); // ゴムの切れ目
    }
    for (const [dx, dz, c] of [[0.3, 0.2, M.red], [0.36, 0.05, M.metal]]) { cyl(0.031, 0.031, 0.118, c, 0.88 + dx, 0.033, dz, HALF, 0, dx * 4, 12); } // 置いていかれた缶
    solid(x, z, turn, 1.3, 0.9);
  };
}
