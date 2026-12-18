// 町の小物: 自販機、ポスト、バス停、時刻表、駅名標、看板
import * as THREE from 'three';
import { height } from './terrain.js';
import { createVending } from './vending.js';

const FONT = '"Yu Gothic UI", "Hiragino Sans", Meiryo, sans-serif';

export function createProps(scene, kit) {
  const { M, put, box, round, cyl, ball, plane, at, world, solid, obstacles } = kit;
  const HALF = Math.PI / 2;
  const cache = new Map();
  const glowing = []; // 夜に光る面

  // 絵を描いて貼る面。同じ key なら素材を使い回す
  function sign(key, w, h, draw, { glow = 0.12, night = 0.5, cut = false, px = 512 } = {}) {
    if (!cache.has(key)) {
      const c = document.createElement('canvas');
      c.width = px;
      c.height = Math.round((px * h) / w);
      draw(c.getContext('2d'), c.width, c.height);
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      const m = new THREE.MeshStandardMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow, roughness: 0.45, alphaTest: cut ? 0.5 : 0 });
      m.userData.sheet = { canvas: c, size: Math.max(w, h), glow, night, cut };
      glowing.push({ m, glow, night });
      cache.set(key, m);
    }
    return cache.get(key);
  }
  const text = (g, str, x, y, size, color = '#222', align = 'center') => {
    g.fillStyle = color;
    g.font = `bold ${size}px ${FONT}`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillText(str, x, y);
  };

  // ---- 自動販売機 ----
  const vending = createVending(kit, sign, text);

  // ---- 郵便ポスト(丸型と角型) ----
  const postFace = () => sign('post', 0.36, 0.4, (g, w, h) => {
    g.fillStyle = '#c4241c';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#f4efe2';
    g.fillRect(40, 40, w - 80, h - 80);
    text(g, '〒 郵便', w / 2, 140, 96, '#b51f18');
    text(g, 'POST', w / 2, 260, 84, '#b51f18');
    text(g, '取集 9:00 / 15:30', w / 2, 400, 40, '#222');
  });
  function post(x, z, turn, round1 = true) {
    at(x, z, turn);
    if (round1) {
      cyl(0.3, 0.33, 0.16, M.black, 0, 0.08, 0, 0, 0, 0, 24);
      cyl(0.25, 0.27, 1.1, M.paintRed, 0, 0.7, 0, 0, 0, 0, 24);
      cyl(0.33, 0.33, 0.08, M.paintRed, 0, 1.28, 0, 0, 0, 0, 24);
      put(new THREE.SphereGeometry(0.32, 24, 10, 0, Math.PI * 2, 0, HALF).scale(1, 0.6, 1), M.paintRed, 0, 1.32, 0);
      box(0.26, 0.035, 0.03, M.black, 0, 1.12, 0.26);
      box(0.32, 0.04, 0.09, M.paintRed, 0, 1.17, 0.27, 0.3);
      for (const y of [0.22, 0.45, 1.23]) put(new THREE.TorusGeometry(y > 1 ? 0.265 : 0.272, 0.014, 8, 28), M.paintRed, 0, y, 0, HALF);
      ball(0.05, M.paintRed, 0, 1.52, 0, 12);
      cyl(0.022, 0.022, 0.03, M.metal, 0.13, 0.5, 0.245, HALF, 0, 0, 10); // 鍵穴
      plane(0.3, 0.34, postFace(), 0, 0.76, 0.272);
    } else {
      cyl(0.06, 0.08, 0.7, M.paintRed, 0, 0.35, 0);
      round(0.46, 0.66, 0.38, 0.05, M.paintRed, 0, 1.02, 0);
      box(0.3, 0.04, 0.02, M.black, 0, 1.24, 0.195);
      plane(0.34, 0.38, postFace(), 0, 0.96, 0.196);
    }
    obstacles.push({ x, z, r: 0.35 });
  }

  // ---- 時刻表 ----
  const timetable = (title, note, first) => (g, w, h) => {
    g.fillStyle = '#fbfaf5';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1f5a44';
    g.fillRect(0, 0, w, 90);
    text(g, title, w / 2, 46, 40, '#fff');
    const rows = 14, top = 150, step = (h - top - 70) / rows;
    text(g, '時', 50, 120, 28);
    text(g, note[0], 175, 120, 28);
    text(g, note[1], 385, 120, 28);
    for (let i = 0; i < rows; i++) {
      const y = top + i * step, hour = first + i;
      if (i % 2) { g.fillStyle = '#e8eee6'; g.fillRect(0, y, w, step); }
      text(g, String(hour), 50, y + step / 2, 28, '#1f5a44');
      const a = (hour * 17 + 8) % 60, b = (hour * 29 + 21) % 60;
      text(g, String(a).padStart(2, '0') + (hour === 7 ? '　48' : ''), 175, y + step / 2, 28);
      if (hour % 4 !== 2) text(g, String(b).padStart(2, '0'), 385, y + step / 2, 28);
    }
    g.fillStyle = '#999';
    g.fillRect(100, 100, 2, h - 170);
    g.fillRect(280, 100, 2, h - 170);
    text(g, '1両ワンマン運転　整理券をお取りください', w / 2, h - 35, 23);
  };
  function board(key, w, h, x, y, z, ry, draw, frame = true) {
    if (frame) {
      box(w + 0.09, h + 0.09, 0.05, M.metal, x - Math.sin(ry) * 0.035, y, z - Math.cos(ry) * 0.035, 0, ry, 0);
    }
    plane(w, h, sign(key, w, h, draw), x, y, z, 0, ry, 0);
  }

  // ---- 駅名標 ----
  const stationName = (g, w, h) => {
    g.fillStyle = '#fdfdfb';
    g.fillRect(0, 0, w, h);
    text(g, 'はなあかり', w / 2, h * 0.3, h * 0.27, '#141414');
    text(g, '花灯り　Hanaakari', w / 2, h * 0.53, h * 0.11, '#333');
    g.fillStyle = '#2c8a5a';
    g.fillRect(0, h * 0.63, w, h * 0.09);
    text(g, '← かわかみ', 20, h * 0.86, h * 0.13, '#141414', 'left');
    text(g, 'やまの →', w - 20, h * 0.86, h * 0.13, '#141414', 'right');
  };

  // ---- バス停 ----
  function busStop(x, z, turn, name) {
    at(x, z, turn);
    cyl(0.28, 0.3, 0.14, M.concrete, 0, 0.07, 0, 0, 0, 0, 20);
    cyl(0.035, 0.035, 2.3, M.metal, 0, 1.2, 0);
    for (const s of [0, Math.PI]) {
      plane(0.56, 0.56, sign('busTop', 0.56, 0.56, (g, w) => {
        g.fillStyle = '#d8702a';
        g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, 7); g.fill();
        g.fillStyle = '#fff';
        g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 34, 0, 7); g.fill();
        text(g, 'バス', w / 2, w * 0.4, 130, '#222');
        text(g, 'のりば', w / 2, w * 0.68, 70, '#222');
      }, { cut: true }), 0, 2.45, s ? -0.012 : 0.012, 0, s, 0);
    }
    board(`bus-${name}`, 0.5, 0.86, 0, 1.45, 0.05, 0, timetable(name, ['平日', '土休日'], 6));
    // ベンチ
    const { lay } = kit, lv = Math.max(lay(0.65, -0.1), lay(1.95, -0.1)); // 座面は水平、脚は地面まで
    box(1.5, 0.07, 0.4, M.wood, 1.3, lv + 0.46, -0.1);
    box(1.5, 0.3, 0.05, M.wood, 1.3, lv + 0.8, -0.32);
    for (const dx of [0.65, 1.95]) box(0.06, 0.5, 0.05, M.metal, dx, lv + 0.72, -0.29);
    for (const dx of [0.65, 1.95]) { const g = lay(dx, -0.1) - 0.04; box(0.07, lv + 0.46 - g, 0.36, M.metal, dx, (lv + 0.46 + g) / 2, -0.1); }
    obstacles.push({ x, z, r: 0.35 });
  }

  // ---- のぼり旗 ----
  function banner(x, y, z, label, color) {
    cyl(0.025, 0.025, 2.5, M.white, x - 0.29, y + 1.25, z, 0, 0, 0, 6);
    round(0.34, 0.16, 0.34, 0.04, M.concrete, x - 0.29, y + 0.08, z);
    const m = sign(`flag-${label}`, 0.5, 1.8, (g, w, h) => {
      g.fillStyle = color;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff';
      g.fillRect(30, 30, w - 60, h - 60);
      [...label].forEach((c, i) => text(g, c, w / 2, 230 + i * ((h - 420) / Math.max(1, label.length - 1)), 260, color));
    });
    cyl(0.01, 0.01, 0.56, M.white, x - 0.02, y + 2.46, z, 0, 0, Math.PI / 2, 6); // 上の横棒
    kit.hang(0.5, 1.8, m, x, y + 1.55, z, 0, true);
    for (let i = 0; i < 5; i++) box(0.05, 0.05, 0.012, M.white, x - 0.265, y + 0.8 + i * 0.4, z);
  }

  // ---- 夜の地面の明かり ----
  const pools = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffd9a0, polygonOffset: true, polygonOffsetFactor: -4 });
  {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,.75)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    pools.map = new THREE.CanvasTexture(c);
  }
  function pool(x, z, size, y = height(x, z) + 0.2) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), pools);
    m.rotation.x = -HALF;
    m.position.set(x, y, z);
    m.visible = false;
    scene.add(m);
    glowing.push({ pool: m });
  }
  const halo = new THREE.SpriteMaterial({ map: pools.map, color: 0xffe2ae, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  function lampGlow(position, size = 2.2) {
    const s = new THREE.Sprite(halo);
    s.position.copy(position);
    s.scale.setScalar(size * 0.62);
    scene.add(s);
  }

  function setNight(amount) {
    for (const item of glowing) {
      if (item.pool) item.pool.visible = amount > 0;
      else item.m.emissiveIntensity = item.glow + (item.night - item.glow) * amount;
    }
    kit.setGlow(amount);
    pools.opacity = amount * 0.55;
    halo.opacity = amount * 0.7;
    halo.visible = amount > 0; // 昼は描かない
  }

  return { sign, text, vending, post, board, timetable, stationName, busStop, banner, pool, lampGlow, setNight };
}
