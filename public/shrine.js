// 神社: 参道、鳥居、手水舎、狛犬、灯籠、絵馬掛け、拝殿
import * as THREE from 'three';
import { height } from './terrain.js';

export function createShrine(kit, props, spots) {
  const { M, put, box, round, cyl, ball, plane, gable, at, lay, solid, obstacles } = kit;
  const HALF = Math.PI / 2;
  const tone = (hex) => { const m = new THREE.MeshStandardMaterial({ color: hex }); m.userData.tone = m.color; return m; };
  const gold = tone(0xb08a3a), rope = tone(0xb89f62), hinoki = tone(0x8a6a48), pale = tone(0xd9c39a), bronze = tone(0x4f6a5e), paperWhite = tone(0xf7f5ee);
  paperWhite.userData.soft = rope.userData.soft = true;
  const bar = (a, b, r, mat, seg = 8) => {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r, r, p.distanceTo(q), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()));
    put(g, mat, (p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
  };

  // しめ縄: 3本のわらをよって、まん中を太く。垂れと紙垂つき
  function shimenawa(w, r, x, y, z, hang = 4) {
    for (let k = 0; k < 3; k++) {
      const pts = [];
      for (let i = 0; i <= 90; i++) {
        const t = i / 90, a = t * w * 5.5 / Math.max(0.3, r * 4) + (k * Math.PI * 2) / 3, thick = r * (0.45 + 0.55 * Math.sin(t * Math.PI));
        pts.push(new THREE.Vector3((t - 0.5) * w, Math.cos(a) * thick * 0.55 - Math.sin(t * Math.PI) * w * 0.035, Math.sin(a) * thick * 0.55));
      }
      put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 110, r * 0.5, 6), rope, x, y, z);
    }
    for (let i = 0; i < hang; i++) {
      const hx = x + ((i + 0.5) / hang - 0.5) * w * 0.8, top = y - r - w * 0.02;
      for (let k = 0; k < 4; k++) box(0.1, 0.13, 0.004, paperWhite, hx + (k % 2 ? 0.045 : -0.02) + k * 0.012, top - 0.06 - k * 0.105, z + 0.02 + k * 0.012, 0, 0, k % 2 ? 0.32 : -0.22); // 紙垂
      if (i) for (let k = -2; k <= 2; k++) cyl(0.012, 0.02, 0.26, rope, x + (i / hang - 0.5) * w * 0.8 + k * 0.018, top - 0.1, z, 0, 0, k * 0.07, 5); // わらの房
    }
  }

  // ---- 参道: 石段、手すり、敷石 ----
  for (let i = 0; i < 12; i++) {
    const z = -55.5 - i * 0.9;
    at(0, z, 0, height(0, z - 0.3));
    for (let k = -1; k <= 1; k++) box(1.19, 0.9, 0.95, M.concrete, k * 1.2, -0.3 + ((i * 3 + k) % 4) * 0.006, 0);
    for (const s of [-1, 1]) box(0.24, 0.9, 0.92, M.stone, s * 1.95, -0.2, 0); // 耳石
  }
  for (const s of [-1, 1]) { // 竹の手すり
    const zs = [-55.6, -59, -62.3, -65.6].map((z) => [z, height(0, z)]);
    at(0, 0, 0, 0);
    zs.forEach(([z, y], i) => {
      cyl(0.04, 0.045, 1.2, M.metal, s * 2.16, y + 0.5, z, 0, 0, 0, 10);
      if (i) bar([s * 2.16, zs[i - 1][1] + 1.02, zs[i - 1][0]], [s * 2.16, y + 1.02, z], 0.028, M.metal);
    });
  }
  at(0, -70.5);
  for (let z = -4.2; z < 4.6; z += 0.66) for (const s of [-1, 0, 1]) kit.drape(s ? 0.4 : 1, 0.2, 0.64, s ? M.stone : M.concrete, s * 0.72, z, 0.05);

  // ---- 鳥居 ----
  at(0, -53.5);
  for (const s of [-1, 1]) {
    cyl(0.23, 0.29, 5, M.red, s * 2.7, 2.5, 0, 0, 0, s * 0.02, 20);
    cyl(0.31, 0.33, 0.55, M.black, s * 2.75, 0.2, 0, 0, 0, 0, 20);
    cyl(0.48, 0.55, 0.3, M.stone, s * 2.75, 0, 0, 0, 0, 0, 20);
    box(0.66, 0.1, 0.66, M.black, s * 2.65, 4.78, 0); // 台輪
    for (const e of [-1, 1]) box(0.12, 0.34, 0.1, M.black, s * 2.7 + e * 0.3, 4.16, 0, 0, 0, e * 0.06); // くさび
    obstacles.push({ x: s * 2.7, z: -53.5, r: 0.5 });
  }
  for (let i = -5; i <= 5; i++) { // 両端が反り上がる笠木
    const up = (y) => y + (Math.abs(i) / 5) ** 2.4 * 0.32, lean = Math.sign(i) * (Math.abs(i) / 5) ** 1.4 * 0.17;
    box(0.74, 0.2, 0.62, M.black, i * 0.71, up(5.42), 0, 0, 0, lean);
    box(0.72, 0.07, 0.74, M.black, i * 0.71, up(5.55), 0, 0, 0, lean);
    if (Math.abs(i) < 5) box(0.74, 0.26, 0.46, M.red, i * 0.71, up(5.18), 0, 0, 0, lean);
  }
  box(6.7, 0.3, 0.24, M.red, 0, 4.16, 0);
  box(0.16, 0.74, 0.2, M.red, 0, 4.68, 0);
  const plaque = (key, w, h) => props.sign(key, w, h, (g, cw, ch) => {
    g.fillStyle = '#1d1a17'; g.fillRect(0, 0, cw, ch);
    g.strokeStyle = '#b8923c'; g.lineWidth = 26; g.strokeRect(26, 26, cw - 52, ch - 52);
    g.fillStyle = '#d9b45a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    ['花', '灯', '神', '社'].forEach((c, i) => { g.font = `bold ${ch * 0.2}px "Yu Mincho", "Hiragino Mincho ProN", serif`; g.fillText(c, cw / 2, ch * (0.17 + i * 0.22)); });
  }, { glow: 0.05, night: 0.15 });
  box(0.56, 0.82, 0.08, gold, 0, 4.68, 0.16, -0.12);
  plane(0.5, 0.76, plaque('shrine-name', 0.5, 0.76), 0, 4.685, 0.203, -0.12);
  shimenawa(5, 0.11, 0, 3.92, 0.02, 5);

  // 社号標
  at(4.3, -52.4);
  box(1.1, 0.5, 1.1, M.stone, 0, 0.1, 0);
  box(0.74, 0.3, 0.74, M.stone, 0, 0.48, 0);
  box(0.46, 2.3, 0.42, M.concrete, 0, 1.75, 0);
  put(new THREE.ConeGeometry(0.31, 0.16, 4).rotateY(Math.PI / 4), M.concrete, 0, 2.98, 0);
  plane(0.36, 2, props.sign('shrine-pillar', 0.36, 2, (g, w, h) => {
    g.fillStyle = '#8f8b80'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 110 + (i * 37) % 70; g.fillStyle = `rgba(${v},${v - 3},${v - 12},.5)`; g.fillRect((i * 7919) % w, (i * 104729) % h, 3, 3); }
    g.fillStyle = '#24231f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold ${w * 0.74}px "Yu Mincho", serif`;
    ['村', '社', '花', '灯', '神', '社'].forEach((c, i) => g.fillText(c, w / 2, h * (0.1 + i * 0.16)));
  }, { glow: 0.02, night: 0.06 }), 0, 1.76, 0.212);

  // ---- 石灯籠(春日灯籠) ----
  const hex = (a, b, h, y, mat = M.stone, turn = 0) => cyl(a, b, h, mat, 0, y, 0, 0, turn, 0, 6);
  for (const s of [-1, 1]) for (const z of [-67.4, -73]) {
    at(s * 3.6, z);
    hex(0.5, 0.58, 0.34, 0.05); hex(0.36, 0.46, 0.14, 0.28);
    cyl(0.15, 0.18, 1, M.stone, 0, 0.82, 0, 0, 0, 0, 16);
    for (const y of [0.42, 0.84, 1.28]) cyl(0.2, 0.2, 0.07, M.stone, 0, y, 0, 0, 0, 0, 16);
    hex(0.42, 0.22, 0.2, 1.42); hex(0.43, 0.43, 0.07, 1.55);
    hex(0.2, 0.2, 0.42, 1.8, M.shoji);
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; box(0.07, 0.42, 0.07, M.stone, Math.sin(a) * 0.235, 1.8, Math.cos(a) * 0.235, 0, a, 0); }
    hex(0.27, 0.27, 0.07, 2.02);
    for (let k = 0; k < 4; k++) hex([0.42, 0.28, 0.17, 0.1][k], [0.56, 0.42, 0.28, 0.17][k], [0.07, 0.07, 0.08, 0.09][k], 2.08 + k * 0.072);
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; put(new THREE.TorusGeometry(0.06, 0.03, 6, 10, Math.PI * 1.3).rotateZ(-0.4), M.stone, Math.sin(a) * 0.54, 2.13, Math.cos(a) * 0.54, 0, a + HALF, 0); } // わらび手
    ball(0.09, M.stone, 0, 2.43, 0, 12);
    put(new THREE.ConeGeometry(0.055, 0.14, 10), M.stone, 0, 2.54, 0);
    obstacles.push({ x: s * 3.6, z, r: 0.55 });
  }

  // ---- 狛犬 ----
  function komainu(x, z, side) {
    at(x, z, -side * 1.05); // 参道の方を少し向く
    box(1, 0.9, 1.3, M.stone, 0, 0.2, 0);
    box(1.14, 0.12, 1.44, M.concrete, 0, 0.7, 0);
    box(0.8, 0.28, 1.12, M.stone, 0, 0.88, 0);
    plane(0.5, 0.24, props.sign('hounou', 0.5, 0.24, (g, w, h) => { g.fillStyle = '#7d796e'; g.fillRect(0, 0, w, h); props.text(g, '奉 献', w / 2, h / 2, h * 0.7, '#2a2824'); }, { glow: 0.02, night: 0.06 }), 0, 0.4, 0.655);
    const s = M.concrete, Y = 1.02;
    const blob = (rx, ry, rz, px, py, pz, tilt = 0) => put(new THREE.SphereGeometry(1, 16, 12).scale(rx, ry, rz), s, px, Y + py, pz, tilt);
    blob(0.23, 0.27, 0.3, 0, 0.27, -0.2); // 腰
    blob(0.21, 0.36, 0.22, 0, 0.45, 0.06, 0.35); // 胸
    for (const e of [-1, 1]) {
      blob(0.072, 0.3, 0.08, e * 0.125, 0.3, 0.23, -0.12); // 前あし
      blob(0.1, 0.15, 0.12, e * 0.14, 0.52, 0.14, 0.3);
      blob(0.1, 0.06, 0.14, e * 0.13, 0.05, 0.32);
      blob(0.12, 0.19, 0.23, e * 0.19, 0.19, -0.13); // 後ろあし
      blob(0.1, 0.06, 0.16, e * 0.23, 0.05, 0.02);
      for (let k = 0; k < 3; k++) ball(0.022, s, e * 0.13 + (k - 1) * 0.055, Y + 0.05, 0.45, 8);
      blob(0.05, 0.1, 0.05, e * 0.2, 0.98, 0.1, -0.3); // 耳
      blob(0.035, 0.035, 0.025, e * 0.085, 0.94, 0.43);
      ball(0.018, M.black, e * 0.085, Y + 0.945, 0.452, 8);
      blob(0.07, 0.025, 0.04, e * 0.085, 0.99, 0.42, 0.2); // まゆ
    }
    blob(0.21, 0.2, 0.22, 0, 0.88, 0.22); // 頭
    blob(0.14, 0.075, 0.12, 0, 0.86, 0.42); // 鼻先
    blob(0.05, 0.035, 0.03, 0, 0.9, 0.53);
    blob(0.12, 0.04, 0.1, 0, side > 0 ? 0.74 : 0.79, 0.4); // 口: 阿は開き、吽は閉じる
    if (side > 0) box(0.15, 0.05, 0.1, M.red, 0, Y + 0.785, 0.42);
    for (let i = 0; i < 26; i++) { // たてがみの渦
      const a = -0.3 + (i / 25) * (Math.PI + 0.6), row = i % 3;
      put(new THREE.TorusGeometry(0.052, 0.026, 6, 10), s, Math.cos(a) * (0.23 - row * 0.02), Y + 0.8 + Math.sin(a) * 0.2 - row * 0.13, 0.09 - row * 0.1, 0.2, Math.cos(a) * 1.2, i);
    }
    for (let i = 0; i < 5; i++) blob(0.07, 0.2 - Math.abs(i - 2) * 0.03, 0.06, (i - 2) * 0.08, 0.52 - Math.abs(i - 2) * 0.05, -0.47, -0.25); // 尾
    obstacles.push({ x, z, r: 0.85 });
  }
  komainu(2.75, -70.2, 1);
  komainu(-2.75, -70.2, -1);

  // ---- 手水舎 ----
  at(7.4, -70, -0.35);
  {
    const floor = Math.max(...[-1.4, 1.4].flatMap((a) => [-1.1, 1.1].map((b) => lay(a, b)))) + 0.06;
    box(3.4, 1.4, 2.8, M.stone, 0, floor - 0.7, 0);
    for (const a of [-1.2, 1.2]) for (const b of [-0.9, 0.9]) {
      box(0.16, 2.5, 0.16, hinoki, a, floor + 1.25, b);
      box(0.3, 0.14, 0.3, M.stone, a, floor + 0.07, b);
    }
    for (const b of [-0.9, 0.9]) { box(3, 0.16, 0.12, hinoki, 0, floor + 2.42, b); box(2.8, 0.1, 0.08, hinoki, 0, floor + 2.08, b); }
    for (const a of [-1.2, 1.2]) box(0.12, 0.16, 2.2, hinoki, a, floor + 2.5, 0);
    gable(3.6, 2.8, 0.95, floor + 2.6, M.mossTile, hinoki, 0.12, 0.35);
    // 石の水盤。くぼみに水が張ってある
    for (const b of [-0.42, 0.42]) box(1.7, 0.75, 0.16, M.stone, 0, floor + 0.38, b);
    for (const a of [-0.78, 0.78]) box(0.16, 0.75, 1, M.stone, a, floor + 0.38, 0);
    box(1.42, 0.5, 0.7, M.stone, 0, floor + 0.25, 0);
    box(1.42, 0.02, 0.7, M.glass, 0, floor + 0.67, 0);
    cyl(0.035, 0.035, 1.3, pale, 0.5, floor + 1.02, -0.3, 0, 0, HALF - 0.12, 10); // 竹のとい
    cyl(0.04, 0.04, 1.1, pale, 1.1, floor + 0.55, -0.3, 0, 0, 0, 10);
    cyl(0.008, 0.012, 0.28, M.clear, -0.15, floor + 0.8, -0.3, 0, 0, 0, 6);
    for (const b of [-0.12, 0.2]) cyl(0.018, 0.018, 1.72, pale, 0, floor + 0.78, b, 0, 0, HALF, 8); // ひしゃくを置く竹
    for (let i = 0; i < 4; i++) {
      const a = -0.55 + i * 0.3;
      cyl(0.009, 0.009, 0.5, pale, a, floor + 0.81, 0.16, HALF, 0, 0, 6);
      put(new THREE.CylinderGeometry(0.045, 0.04, 0.07, 12, 1, true), M.metal, a, floor + 0.83, -0.1);
      cyl(0.04, 0.04, 0.005, M.metal, a, floor + 0.8, -0.1, 0, 0, 0, 12);
    }
    plane(0.7, 0.5, props.sign('temizu', 0.7, 0.5, (g, w, h) => {
      g.fillStyle = '#cdb07c'; g.fillRect(0, 0, w, h);
      props.text(g, '手水のしかた', w / 2, h * 0.14, 46, '#2a1c10');
      ['一、左手を清める', '二、右手を清める', '三、口をすすぐ', '四、柄を清める'].forEach((t, i) => props.text(g, t, w * 0.1, h * (0.34 + i * 0.17), 38, '#3a2a18', 'left'));
    }, { glow: 0.04, night: 0.15 }), -0.2, floor + 1.75, -0.835);
    box(0.76, 0.56, 0.03, hinoki, -0.2, floor + 1.75, -0.855);
    for (let i = 0; i < 3; i++) box(0.22, 0.42, 0.006, paperWhite, 0.5 + i * 0.25, floor + 1.85, 0.9, 0.04 * i, 0, 0); // 手ぬぐい
    spots.push({ x: 7.4, z: -68, r: 1.9, label: '手水で手を清める', action: { say: 'ひんやりして気持ちいい' } });
  }

  // ---- 絵馬掛けとおみくじ ----
  at(-6.8, -70.4, 0.45);
  {
    const y0 = Math.min(lay(-1.4, 0), lay(1.4, 0));
    for (const a of [-1.4, 1.4]) { box(0.13, 2.7, 0.13, hinoki, a, y0 + 1.25, 0); box(0.3, 0.4, 0.3, M.stone, a, y0 + 0.05, 0); }
    for (const y of [0.75, 1.15, 1.55, 1.95]) box(2.8, 0.06, 0.06, hinoki, 0, y0 + y, 0);
    gable(3.4, 0.9, 0.35, y0 + 2.42, M.mossTile, hinoki, 0.08, 0.2);
    const wishes = ['家内安全', '合格祈願', '豊作', '健康', '花火が大きく\n開きますように', '犬が元気に\nなりますように', '友だちと\n仲良く', '大漁', '雨がふり\nますように'];
    const ema = wishes.map((t, i) => props.sign(`ema${i}`, 0.22, 0.16, (g, w, h) => {
      g.fillStyle = ['#d8b882', '#cfa970', '#e0c494'][i % 3]; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(90,55,25,.25)'; g.lineWidth = 3;
      for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(0, k * 44 + 10); g.bezierCurveTo(w * 0.3, k * 44 - 8, w * 0.6, k * 44 + 30, w, k * 44 + 6); g.stroke(); }
      g.strokeStyle = '#a02a1c'; g.lineWidth = 12; g.strokeRect(14, 14, w - 28, h - 28);
      t.split('\n').forEach((line, k, all) => props.text(g, line, w / 2, h / 2 + (k - (all.length - 1) / 2) * 84, Math.min(96, (w * 0.82) / line.length), '#231708'));
    }, { glow: 0.03, night: 0.1 }));
    for (let r = 0; r < 4; r++) for (let i = 0; i < 10; i++) {
      if ((i * 7 + r * 5) % 11 === 0) continue;
      const a = -1.2 + i * 0.265 + ((i * 3 + r) % 3) * 0.015, y = y0 + 0.62 + r * 0.4, lean = (((i * 5 + r * 3) % 7) - 3) * 0.03;
      if (r === 0) { for (let k = 0; k < 2; k++) box(0.028, 0.2, 0.012, paperWhite, a + k * 0.1, y + 0.12, 0.04, 0, 0, lean * 3 + (k - 0.5) * 0.2); ball(0.02, paperWhite, a + 0.02, y + 0.15, 0.045, 7); continue; } // 結んだおみくじ
      const z = 0.05 + (i % 2) * 0.012;
      box(0.22, 0.16, 0.01, pale, a, y, z, 0, 0, lean);
      plane(0.22, 0.16, ema[(i * 2 + r) % ema.length], a, y, z + 0.0065, 0, 0, lean);
      box(0.006, 0.09, 0.006, M.red, a, y + 0.11, z + 0.004, 0, 0, lean);
    }
    obstacles.push(...[-1, 0, 1].map((a) => { const p = kit.world(a, 0); return { x: p.x, z: p.z, r: 0.45 }; }));
    const p = kit.world(0, 1.5);
    spots.push({ x: p.x, z: p.z, r: 1.7, label: '絵馬を読む', action: { say: '「花火が大きく開きますように」' } });
  }

  // ---- 拝殿 ----
  at(0, -79);
  box(9, 2.2, 7, M.stone, 0, -0.52, 0);
  for (const s of [-1, 1]) { box(9.2, 0.12, 0.42, M.concrete, 0, 0.56, s * 3.4); box(0.42, 0.12, 7.2, M.concrete, s * 4.4, 0.56, 0); }
  for (let i = 0; i < 2; i++) box(3.4 - i * 0.2, 1 + i * 0.4, 0.5, M.stone, 0, -0.3 + i * 0.2 - 0.02, 4.05 - i * 0.42);
  // 床と縁、高欄
  const F = 1.02; // 床の高さ
  for (const a of [-3.9, -1.9, 1.9, 3.9]) for (const b of [-2.9, -0.4, 1.95]) { cyl(0.1, 0.1, 0.5, hinoki, a, 0.78, b, 0, 0, 0, 12); cyl(0.2, 0.22, 0.1, M.stone, a, 0.64, b, 0, 0, 0, 12); }
  for (let i = 0; i < 20; i++) box(0.4, 0.08, 5.3, M.wood, -3.9 + i * 0.41, F - 0.04, -0.45);
  box(8.3, 0.16, 0.1, hinoki, 0, F - 0.14, 2.1);
  const rail = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 0.85));
    for (let i = 0; i <= n; i++) { const t = i / n, px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t; box(0.09, 0.66, 0.09, M.red, px, F + 0.33, pz); }
    for (const [y, r] of [[0.64, 0.045], [0.42, 0.03], [0.14, 0.04]]) bar([x0, F + y, z0], [x1, F + y, z1], r, M.red);
    for (const [px, pz] of [[x0, z0], [x1, z1]]) { cyl(0.065, 0.065, 0.82, M.red, px, F + 0.41, pz, 0, 0, 0, 12); ball(0.07, gold, px, F + 0.88, pz, 12); put(new THREE.ConeGeometry(0.04, 0.1, 10), gold, px, F + 0.96, pz); }
  };
  for (const s of [-1, 1]) { rail(s * 1.5, 2.1, s * 4.1, 2.1); rail(s * 4.1, 2.1, s * 4.1, -2.9); }
  // 木の階段
  for (let i = 0; i < 3; i++) box(2.7, 0.07, 0.3, M.wood, 0, 0.72 + i * 0.1, 2.75 - i * 0.22);
  for (const s of [-1, 1]) box(0.09, 0.34, 0.9, hinoki, s * 1.38, 0.8, 2.5, 0.35);
  // 柱、長押、板壁
  const posts = [-3, -1.5, 1.5, 3], wallTop = F + 2.7;
  for (const a of [-3, 3]) for (const b of [-2.4, -0.4, 1.5]) cyl(0.125, 0.125, 2.8, M.red, a, F + 1.4, b, 0, 0, 0, 16);
  for (const a of [-1.5, 1.5]) for (const b of [-2.4, 1.5]) cyl(0.125, 0.125, 2.8, M.red, a, F + 1.4, b, 0, 0, 0, 16);
  for (const b of [-2.4, 1.5]) {
    for (const [y, h] of [[0.12, 0.16], [2.05, 0.14], [2.7, 0.2]]) box(6.3, h, 0.17, M.red, 0, F + y, b);
    for (const a of posts) { // 組物
      box(0.34, 0.12, 0.34, M.red, a, wallTop + 0.18, b); box(0.74, 0.11, 0.18, M.red, a, wallTop + 0.3, b); box(0.18, 0.11, 0.74, M.red, a, wallTop + 0.3, b);
      for (const e of [-0.28, 0.28]) box(0.17, 0.1, 0.17, M.red, a + e, wallTop + 0.41, b);
      for (const e of [-1, 1]) box(0.19, 0.15, 0.014, gold, a, F + 2.05, b + e * 0.09); // 釘隠し
    }
    box(6.6, 0.18, 0.2, M.red, 0, wallTop + 0.55, b);
  }
  for (const a of [-3, 3]) for (const [y, h] of [[0.12, 0.16], [2.05, 0.14], [2.7, 0.2]]) box(0.17, h, 4, M.red, a, F + y, -0.45);
  for (const s of [-1, 1]) {
    box(0.06, 2.6, 3.8, M.wood, s * 2.98, F + 1.35, -0.45);
    box(0.05, 0.5, 3.8, M.plaster, s * 3.02, F + 2.38, -0.45);
  }
  box(5.9, 2.6, 0.06, M.wood, 0, F + 1.35, -2.4);
  box(5.9, 0.5, 0.04, M.plaster, 0, F + 2.38, 1.5);
  // 奥の明かりと御簾が格子ごしに見える
  box(5.7, 0.05, 3.6, M.wood, 0, F + 0.02, -0.4);
  plane(5.8, 2, props.sign('shrine-inside', 5.8, 2, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h * 0.5, 5, w / 2, h * 0.5, w * 0.5);
    grad.addColorStop(0, '#8a5a24'); grad.addColorStop(0.4, '#3a2412'); grad.addColorStop(1, '#120b07');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c8a24a'; g.beginPath(); g.arc(w / 2, h * 0.42, 13, 0, 7); g.fill(); // 神鏡
    g.fillStyle = '#e9e2cc'; for (const s of [-1, 1]) { g.fillRect(w / 2 + s * 44 - 4, h * 0.34, 8, 46); g.fillStyle = '#2f5a2c'; g.beginPath(); g.ellipse(w / 2 + s * 70, h * 0.4, 9, 20, 0, 0, 7); g.fill(); g.fillStyle = '#e9e2cc'; }
    g.fillStyle = '#5a3a1c'; g.fillRect(w / 2 - 90, h * 0.62, 180, 9); g.fillRect(w / 2 - 120, h * 0.76, 240, 10);
    g.fillStyle = 'rgba(150,130,60,.8)'; for (let y = 0; y < h * 0.22; y += 4) g.fillRect(0, y, w, 2); // 御簾
    g.fillStyle = '#7a1f2c'; for (let x = 20; x < w; x += 60) g.fillRect(x, 0, 6, h * 0.22);
  }, { glow: 0.35, night: 0.9 }), 0, F + 1.08, 1.25);
  for (const [x0, x1] of [[-2.88, -1.62], [1.62, 2.88], [-1.38, -0.02], [0.02, 1.38]]) { // 格子戸
    const w = x1 - x0, c = (x0 + x1) / 2, door = Math.abs(c) < 1, zz = 1.5 + (door ? (c < 0 ? 0.03 : -0.03) : 0);
    for (const e of [x0 + 0.035, x1 - 0.035]) box(0.07, 1.86, 0.055, hinoki, e, F + 1.1, zz);
    for (const y of [0.22, 0.78, 2]) box(w, 0.07, 0.055, hinoki, c, F + y, zz);
    box(w - 0.1, 0.5, 0.02, M.wood, c, F + 0.5, zz);
    for (let x = x0 + 0.13; x < x1 - 0.06; x += 0.105) box(0.026, 1.2, 0.026, hinoki, x, F + 1.39, zz);
    for (let y = 0.9; y < 1.96; y += 0.105) box(w - 0.1, 0.022, 0.018, hinoki, c, F + y, zz - 0.008);
    if (door) { const hx = c < 0 ? x1 - 0.14 : x0 + 0.14; put(new THREE.TorusGeometry(0.04, 0.008, 6, 14), gold, hx, F + 0.62, zz + 0.04); cyl(0.05, 0.05, 0.01, gold, hx, F + 0.66, zz + 0.03, HALF, 0, 0, 14); }
  }
  // 屋根、千木、かつお木
  gable(8.6, 7.4, 2.8, wallTop + 0.6, M.mossTile, M.wood, 0.3);
  const ridge = wallTop + 0.6 + 2.8;
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    box(0.13, 2.1, 0.2, hinoki, s * 4.05, ridge + 0.45, e * 0.42, -e * 0.62);
    box(0.15, 0.12, 0.22, gold, s * 4.05, ridge + 1.3, -e * 0.19, -e * 0.62);
  }
  for (const a of [-2.6, -1.3, 0, 1.3, 2.6]) { cyl(0.14, 0.14, 1.1, hinoki, a, ridge + 0.36, 0, HALF, 0, 0, 12); for (const e of [-1, 1]) cyl(0.145, 0.145, 0.05, gold, a, ridge + 0.36, e * 0.56, HALF, 0, 0, 12); }
  // 向拝(お参りする所のひさし)
  for (const s of [-1, 1]) {
    box(0.22, 2.85, 0.22, M.red, s * 1.75, 2.02, 3.3);
    box(0.5, 0.2, 0.5, M.stone, s * 1.75, 0.68, 3.3);
    box(0.25, 0.12, 0.25, gold, s * 1.75, 0.86, 3.3);
    box(0.5, 0.2, 0.16, hinoki, s * 2.08, 3.08, 3.3); // 木鼻
    put(new THREE.TorusGeometry(0.09, 0.035, 8, 12), hinoki, s * 2.36, 3.1, 3.3);
    box(0.36, 0.12, 0.36, M.red, s * 1.75, 3.48, 3.3);
    bar([s * 1.75, 3.2, 3.2], [s * 1.5, 3.5, 1.6], 0.07, M.red); // 海老虹梁
  }
  box(3.5, 0.26, 0.18, M.red, 0, 3.12, 3.3);
  box(4.2, 0.16, 0.18, M.red, 0, 3.6, 3.3);
  box(0.8, 0.24, 0.12, hinoki, 0, 3.38, 3.3); // 蟇股
  ball(0.09, gold, 0, 3.39, 3.37, 12);
  box(5, 0.12, 1.7, M.mossTile, 0, 3.72, 3.75, 0.34);
  for (let a = -2.4; a <= 2.41; a += 0.4) cyl(0.045, 0.045, 1.7, M.mossTile, a, 3.79, 3.76, 0.34 + HALF, 0, 0, 6);
  for (let a = -2.3; a <= 2.31; a += 0.42) box(0.07, 0.08, 1.5, hinoki, a, 3.62, 3.7, 0.34);
  box(5.06, 0.17, 0.06, hinoki, 0, 3.44, 4.56);
  shimenawa(3.2, 0.17, 0, 3, 3.5, 4);
  // 額
  box(0.72, 1, 0.07, gold, 0, 3.35, 2.45, -0.25);
  // 鈴と、紅白の鈴緒
  for (const a of [0]) {
    ball(0.17, gold, a, 2.78, 3.02, 18);
    put(new THREE.TorusGeometry(0.172, 0.014, 8, 24), gold, a, 2.76, 3.02, HALF);
    box(0.02, 0.03, 0.2, M.black, a, 2.63, 3.02);
    for (let k = 0; k < 3; k++) {
      const pts = [];
      for (let i = 0; i <= 34; i++) { const t = i / 34, q = t * 24 + (k * Math.PI * 2) / 3; pts.push(new THREE.Vector3(a + Math.cos(q) * 0.028, 2.6 - t * 1.25, 3.04 + Math.sin(q) * 0.028)); }
      put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.026, 6), [M.red, paperWhite, gold][k]);
    }
    cyl(0.05, 0.11, 0.3, M.red, a, 1.22, 3.04, 0, 0, 0, 12);
    cyl(0.062, 0.062, 0.05, gold, a, 1.38, 3.04, 0, 0, 0, 12);
  }
  // 賽銭箱
  for (const s of [-1, 1]) {
    box(1.5, 0.66, 0.05, hinoki, 0, 1.02, 3.75 + s * 0.36, s * -0.06);
    box(0.05, 0.66, 0.72, hinoki, s * 0.73, 1.02, 3.75);
    box(0.08, 0.74, 0.08, M.dark, s * 0.74, 1, 4.11); box(0.08, 0.74, 0.08, M.dark, s * 0.74, 1, 3.39);
    box(1.6, 0.07, 0.07, M.dark, 0, 1.36, 3.75 + s * 0.37);
    for (const y of [0.74, 1.3]) for (const a of [-0.72, 0.72]) box(0.16, 0.08, 0.012, gold, a, y, 4.135);
  }
  box(1.4, 0.04, 0.66, M.black, 0, 1.1, 3.75);
  for (let i = 0; i < 9; i++) box(1.5, 0.05, 0.03, hinoki, 0, 1.35, 3.45 + i * 0.075, 0.6);
  plane(1, 0.34, props.sign('saisen', 1, 0.34, (g, w, h) => { g.fillStyle = '#7d5f40'; g.fillRect(0, 0, w, h); props.text(g, '奉　納', w / 2, h / 2, h * 0.74, '#1f140a'); }, { glow: 0.03, night: 0.15 }), 0, 1.02, 4.139, -0.06);
  box(0.5, 0.06, 0.26, M.red, 1.35, 1.1, 3.9); // おみくじの箱
  round(0.3, 0.34, 0.26, 0.02, M.red, 1.35, 0.86, 3.9);
  plane(0.28, 0.14, props.sign('omikuji', 0.28, 0.14, (g, w, h) => { g.fillStyle = '#f4ecd8'; g.fillRect(0, 0, w, h); props.text(g, 'おみくじ 百円', w / 2, h / 2, 66, '#a02018'); }), 1.35, 0.9, 4.035);
  // つり灯籠
  for (const s of [-1, 1]) {
    const a = s * 1.15;
    cyl(0.008, 0.008, 0.3, M.black, a, 3.32, 3.9, 0, 0, 0, 6);
    cyl(0.05, 0.2, 0.12, bronze, a, 3.12, 3.9, 0, 0, 0, 6);
    cyl(0.11, 0.11, 0.24, M.lamp, a, 2.94, 3.9, 0, 0, 0, 6);
    for (let i = 0; i < 6; i++) { const q = (i * Math.PI) / 3; box(0.02, 0.26, 0.02, bronze, a + Math.sin(q) * 0.125, 2.94, 3.9 + Math.cos(q) * 0.125, 0, q, 0); }
    cyl(0.14, 0.1, 0.05, bronze, a, 2.8, 3.9, 0, 0, 0, 6);
  }
  solid(0, -79.3, 0, 9, 6.6);

  // 竹ぼうきと落ち葉入れ、縁の下の物
  at(5.4, -76.6, 0.3);
  cyl(0.3, 0.24, 0.5, pale, 0, lay(0, 0) + 0.24, 0, 0, 0, 0, 14);
  cyl(0.28, 0.28, 0.06, M.leaf, 0, lay(0, 0) + 0.5, 0, 0, 0, 0, 10);
  for (const k of [0, 1]) { cyl(0.013, 0.015, 1.5, pale, -0.6 - k * 0.2, lay(-0.7, 0) + 0.85, 0.02, -0.16, 0, k * 0.1, 6); put(new THREE.ConeGeometry(0.14, 0.55, 9), hinoki, -0.6 - k * 0.2, lay(-0.7, 0) + 0.24, 0.13, -0.16); }
}
