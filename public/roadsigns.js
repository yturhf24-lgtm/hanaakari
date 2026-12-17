// 道路標識: 日本の標識の形と色にならって描く。車から見て左がわに、来る車の方を向けて立てる
import * as THREE from 'three';
import { height, nearestRoad, THROATS, RAIL_Z } from './terrain.js';

export function createRoadSigns(kit, props, free) {
  const { M, put, box, round, cyl, plane, beam, at, obstacles } = kit;
  const HALF = Math.PI / 2, { sign, text } = props;
  const galv = new THREE.MeshStandardMaterial({ color: 0xc9ccca }); galv.userData.tone = galv.color;
  const back = new THREE.MeshStandardMaterial({ color: 0x9aa0a1 }); back.userData.tone = back.color;

  // ---- 形 ----
  const path = { // 板の形。-0.5〜0.5
    diamond: (r = 0.06) => rounded([[0, 0.5], [0.5, 0], [0, -0.5], [-0.5, 0]], r),
    triangle: (r = 0.07) => rounded([[-0.5, 0.433], [0.5, 0.433], [0, -0.433]], r),
    circle: () => new THREE.Shape().absarc(0, 0, 0.5, 0, Math.PI * 2),
    house: (r = 0.04) => rounded([[0, 0.5], [0.5, 0.06], [0.5, -0.5], [-0.5, -0.5], [-0.5, 0.06]], r),
    hexagon: (r = 0.05) => rounded([[-0.25, 0.42], [0.25, 0.42], [0.5, 0], [0.25, -0.42], [-0.25, -0.42], [-0.5, 0]], r),
  };
  function rounded(pts, r) {
    const s = new THREE.Shape(), n = pts.length;
    pts.forEach((p, i) => {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
      const p0 = [p[0] + ((a[0] - p[0]) / la) * r, p[1] + ((a[1] - p[1]) / la) * r], p1 = [p[0] + ((b[0] - p[0]) / lb) * r, p[1] + ((b[1] - p[1]) / lb) * r];
      if (i) s.lineTo(...p0); else s.moveTo(...p0);
      s.quadraticCurveTo(p[0], p[1], ...p1);
    });
    return s;
  }
  function face(shape, size, key, draw, y, z = 0.06) {
    const geo = new THREE.ShapeGeometry(path[shape](), 18), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + 0.5, uv.getY(i) + 0.5);
    geo.scale(size, size, 1);
    const m = sign(`rs-${key}`, 1, 1, (g, w) => { draw(g, w); wear(g, w, w, key.length * 7 + 3); }, { glow: 0.07, night: 0.5, px: 512 });
    m.userData.near = 'small';
    put(geo, m, 0, y, z);
    put(geo.clone().rotateY(Math.PI), back, 0, y, z - 0.008); // うら
    for (const dy of [-size * 0.22, size * 0.22]) { box(0.09, 0.03, 0.05, galv, 0, y + dy, z - 0.035); }
  }
  // 日に焼けたむら、細かいさび、こすれ
  function wear(g, w, h, n) {
    const rnd = (i) => { const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < 40; i++) { const x = rnd(i) * w, y = rnd(i + 50) * h, r = 30 + rnd(i + 99) * 90, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(70,60,45,.07)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(112,66,34,${0.15 + rnd(i + 7) * 0.35})`; g.beginPath(); g.ellipse(rnd(i + 11) * w, rnd(i + 23) * h, 1 + rnd(i) * 4, 2 + rnd(i + 3) * 9, 0, 0, 7); g.fill(); }
    for (let i = 0; i < 14; i++) { const x = rnd(i + 200) * w, y = rnd(i + 230) * h; g.strokeStyle = 'rgba(40,36,30,.13)'; g.lineWidth = 1 + rnd(i) * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd(i + 5) - 0.5) * 90, y + rnd(i + 8) * 40); g.stroke(); }
  }
  const yellow = (draw) => (g, w) => { // 警戒標識: 黄色い地に黒い絵とふち
    g.fillStyle = '#f2bd14'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#17171a'; g.lineWidth = w * 0.022; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(w / 2, w * 0.055); g.lineTo(w * 0.945, w / 2); g.lineTo(w / 2, w * 0.945); g.lineTo(w * 0.055, w / 2); g.closePath(); g.stroke();
    g.fillStyle = g.strokeStyle = '#17171a'; g.lineCap = 'round';
    draw(g, w);
  };
  const ring = (g, w, color, fill) => { g.fillStyle = color; g.fillRect(0, 0, w, w); g.fillStyle = fill; g.beginPath(); g.arc(w / 2, w / 2, w * 0.385, 0, 7); g.fill(); };
  const poly = (g, w, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x * w, y * w) : g.moveTo(x * w, y * w))); g.closePath(); g.fill(); };
  const child = (g, w, x, y, k, flip = 1) => { // 歩く子ども
    g.beginPath(); g.arc(x * w, (y - 0.135 * k) * w, 0.042 * k * w, 0, 7); g.fill();
    g.lineWidth = 0.034 * k * w;
    const line = (...p) => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo((x + a * k * flip) * w, (y + b * k) * w) : g.moveTo((x + a * k * flip) * w, (y + b * k) * w))); g.stroke(); };
    g.save(); g.lineWidth = 0.062 * k * w; line([0, -0.06], [0, 0.04]); g.restore();
    line([0, -0.065], [0.075, -0.01]); line([0, -0.065], [-0.07, 0]); line([0, 0.04], [0.06, 0.15]); line([0, 0.04], [-0.065, 0.145]);
    g.fillRect((x - 0.075 * k * flip - 0.02 * k) * w, (y - 0.08 * k) * w, 0.05 * k * w, 0.09 * k * w); // ランドセル
  };

  const FACES = {
    stop: ['triangle', 0.82, (g, w) => { g.fillStyle = '#c4201a'; g.fillRect(0, 0, w, w); g.strokeStyle = '#f5f4ee'; g.lineWidth = w * 0.02; g.beginPath(); g.moveTo(w * 0.07, w * 0.1); g.lineTo(w * 0.93, w * 0.1); g.lineTo(w * 0.5, w * 0.855); g.closePath(); g.stroke(); text(g, '止まれ', w / 2, w * 0.28, w * 0.2, '#f7f6f0'); text(g, 'STOP', w / 2, w * 0.45, w * 0.115, '#f7f6f0'); }],
    rail: ['diamond', 0.78, yellow((g, w) => { // 踏切あり(電車の絵)
      g.beginPath(); g.roundRect(w * 0.27, w * 0.34, w * 0.46, w * 0.25, w * 0.04); g.fill();
      g.fillStyle = '#f2bd14'; for (const x of [0.31, 0.43, 0.55, 0.655]) g.fillRect(x * w, w * 0.385, w * 0.075, w * 0.075);
      g.fillStyle = '#17171a'; for (const x of [0.35, 0.43, 0.57, 0.65]) { g.beginPath(); g.arc(x * w, w * 0.61, w * 0.032, 0, 7); g.fill(); }
      g.fillRect(w * 0.22, w * 0.65, w * 0.56, w * 0.02); g.lineWidth = w * 0.014; g.beginPath(); g.moveTo(w * 0.42, w * 0.34); g.lineTo(w * 0.5, w * 0.28); g.lineTo(w * 0.58, w * 0.34); g.moveTo(w * 0.4, w * 0.28); g.lineTo(w * 0.6, w * 0.28); g.stroke();
    })],
    school: ['diamond', 0.78, yellow((g, w) => { child(g, w, 0.4, 0.48, 1.25); child(g, w, 0.61, 0.51, 1.05); })],
    steep: ['diamond', 0.78, yellow((g, w) => { poly(g, w, [[0.2, 0.62], [0.78, 0.62], [0.78, 0.43]]); text(g, '10%', w * 0.46, w * 0.38, w * 0.15, '#17171a'); })],
    curve: ['diamond', 0.78, yellow((g, w) => { g.lineWidth = w * 0.07; g.lineCap = 'butt'; g.beginPath(); g.moveTo(w * 0.42, w * 0.74); g.lineTo(w * 0.42, w * 0.56); g.quadraticCurveTo(w * 0.42, w * 0.45, w * 0.56, w * 0.39); g.stroke(); poly(g, w, [[0.52, 0.27], [0.74, 0.32], [0.6, 0.49]]); })],
    deer: ['diamond', 0.78, yellow((g, w) => { // 動物が飛び出すおそれあり
      poly(g, w, [[0.3, 0.5], [0.36, 0.43], [0.56, 0.42], [0.63, 0.3], [0.71, 0.33], [0.73, 0.37], [0.66, 0.39], [0.63, 0.52], [0.72, 0.6], [0.69, 0.63], [0.58, 0.56], [0.42, 0.54], [0.34, 0.7], [0.3, 0.69], [0.35, 0.55]]);
      g.lineWidth = w * 0.016; g.beginPath(); g.moveTo(w * 0.64, w * 0.31); g.lineTo(w * 0.6, w * 0.2); g.moveTo(w * 0.62, w * 0.25); g.lineTo(w * 0.57, w * 0.24); g.moveTo(w * 0.66, w * 0.31); g.lineTo(w * 0.69, w * 0.2); g.moveTo(w * 0.68, w * 0.25); g.lineTo(w * 0.73, w * 0.23); g.stroke();
    })],
    rocks: ['diamond', 0.78, yellow((g, w) => { poly(g, w, [[0.3, 0.2], [0.42, 0.34], [0.46, 0.5], [0.58, 0.6], [0.6, 0.74], [0.5, 0.82], [0.18, 0.5]]); for (const [x, y, r] of [[0.56, 0.34, 0.035], [0.64, 0.46, 0.045], [0.7, 0.58, 0.035], [0.58, 0.47, 0.024]]) poly(g, w, [[x - r, y], [x - r * 0.3, y - r], [x + r, y - r * 0.4], [x + r * 0.7, y + r * 0.8], [x - r * 0.6, y + r * 0.8]]); })],
    walk: ['house', 0.72, (g, w) => { g.fillStyle = '#15509e'; g.fillRect(0, 0, w, w); g.fillStyle = '#f6f6f2'; poly(g, w, [[0.5, 0.12], [0.88, 0.47], [0.88, 0.88], [0.12, 0.88], [0.12, 0.47]]); g.fillStyle = g.strokeStyle = '#15509e'; g.lineCap = 'round'; child(g, w, 0.53, 0.53, 1.25); for (let i = 0; i < 5; i++) g.fillRect((0.2 + i * 0.125) * w, 0.75 * w, 0.07 * w, 0.075 * w); }],
    speed30: ['circle', 0.6, (g, w) => { ring(g, w, '#c4201a', '#f6f6f2'); text(g, '30', w / 2, w * 0.52, w * 0.5, '#1d3f8f'); }],
    nopark: ['circle', 0.6, (g, w) => { ring(g, w, '#c4201a', '#1d4f9e'); g.strokeStyle = '#c4201a'; g.lineWidth = w * 0.1; g.beginPath(); g.moveTo(w * 0.22, w * 0.22); g.lineTo(w * 0.78, w * 0.78); g.stroke(); }],
    pref: ['hexagon', 0.62, (g, w) => { g.fillStyle = '#15509e'; g.fillRect(0, 0, w, w); text(g, '県道', w / 2, w * 0.28, w * 0.12, '#fff'); text(g, '127', w / 2, w * 0.49, w * 0.27, '#fff'); text(g, '花灯り', w / 2, w * 0.71, w * 0.11, '#fff'); }],
  };
  // 下につく白い補助標識
  const note = (str, y) => { const w = Math.max(0.42, str.length * 0.13), h = 0.17; box(w + 0.01, h + 0.01, 0.012, back, 0, y, 0.052); plane(w, h, sign(`rs-n-${str}`, w, h, (g, cw, ch) => { g.fillStyle = '#f4f4ee'; g.fillRect(0, 0, cw, ch); g.strokeStyle = '#222'; g.lineWidth = 4; g.strokeRect(6, 6, cw - 12, ch - 12); text(g, str, cw / 2, ch * 0.53, Math.min(ch * 0.62, (cw * 0.86) / str.length), '#1a1a1a'); wear(g, cw, ch, str.length); }, { glow: 0.05, night: 0.35 }), 0, y, 0.06); };

  // (x, z) の近くで、(hx, hz) へ進む車の左がわに立てる
  function stand(x, z, hx, hz, names, label) {
    const l = Math.hypot(hx, hz); hx /= l; hz /= l;
    for (let k = 0; k < 26; k++) {
      const s = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.8, side = k < 18 ? 1 : -1, r = nearestRoad(x + hx * s, z + hz * s);
      const off = r.d - r.edge + 0.78, px = r.x + hz * off * side, pz = r.z - hx * off * side;
      if (Math.abs(pz - RAIL_Z) < 6 || !free(px, pz, 0.2)) continue;
      at(px, pz, Math.atan2(-hx, -hz));
      cyl(0.032, 0.032, 3.3, galv, 0, 1.35, 0, 0, 0, 0, 12);
      cyl(0.036, 0.036, 0.02, M.black, 0, 3.01, 0, 0, 0, 0, 12);
      cyl(0.09, 0.11, 0.08, M.concrete, 0, 0.02, 0, 0, 0, 0, 14);
      let top = 2.95;
      for (const name of names) { const [shape, size, draw] = FACES[name]; const half = size * (shape === 'triangle' ? 0.433 : shape === 'hexagon' ? 0.42 : 0.5); face(shape, size, name, draw, top - half); top -= half * 2 + 0.05; }
      if (label) note(label, top - 0.07);
      obstacles.push({ x: px, z: pz, r: 0.08 });
      return true;
    }
    return false;
  }

  // わき道から大きい道へ出る所の「止まれ」
  for (const t of THROATS) {
    const d = t.wS + t.r + 0.9;
    if (t.other.type === 'main') {
      stand(t.x + t.dr[0] * d, t.z + t.dr[1] * d, -t.dr[0], -t.dr[1], ['stop']);
      const q = d + 2.9, x = t.x + t.dr[0] * q, z = t.z + t.dr[1] * q; // 路面の文字
      kit.onSlope(x, z, Math.atan2(t.dr[0], t.dr[1]), 1.4, 3);
      const word = sign('rs-tomare', 1.3, 3.2, (g, w, h) => {
        ['止', 'ま', 'れ'].forEach((c, i) => { g.save(); g.translate(w / 2, h * (0.17 + i * 0.33)); g.scale(1, 1.15); text(g, c, 0, 0, w * 0.72, '#d6d5cc'); g.restore(); });
        g.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${0.2 + ((i * 37) % 60) / 100})`; g.beginPath(); g.arc((i * 791.3) % w, (i * 517.7) % h, 1 + (i % 4), 0, 7); g.fill(); }
        g.globalCompositeOperation = 'source-over';
      }, { glow: 0, night: 0, cut: true });
      word.polygonOffset = true; word.polygonOffsetFactor = -6;
      plane(1.3, 3.2, word, 0, 0.115, 0, -HALF, 0, 0);
    }
  }
  // 踏切の手前
  stand(35.5, 206, 0.1, 1, ['rail'], '踏切注意');
  stand(36, 254, 0, -1, ['rail'], '踏切注意');
  // 学校、横断歩道
  stand(-60, 269, -1, 0, ['school'], '学校あり');
  stand(-108, 270, 1, 0, ['school'], '学校あり');
  stand(-84, 270, -1, 0, ['walk']); stand(-99, 270, 1, 0, ['walk']);
  stand(36, 259, 0, 1, ['walk']); stand(0.6, 194, 0, -1, ['walk']);
  stand(-11, 112, 1, 0, ['walk']); stand(-1, 112, -1, 0, ['walk']);
  stand(0.4, 180, 0, 1, ['speed30'], '通学路');
  stand(20, 270, 1, 0, ['speed30']);
  // 県道と、山あいの道
  stand(-70, 113, 1, 0, ['pref']); stand(55, 113, -1, 0, ['pref']);
  stand(-96, 111, 1, 0.1, ['deer'], '動物注意'); stand(112, 119, -1, 0, ['deer'], '動物注意');
  stand(-124, 113, -1, 0.3, ['rocks'], '落石注意'); stand(132, 121, 1, 0.1, ['rocks'], '落石注意');
  stand(27, 118, 0.6, 0.9, ['steep'], '急な上り坂'); stand(112, 139, 1, 0.1, ['curve']);
  stand(70, 135, 1, 0, ['curve']); stand(10, 113, 1, 0, ['nopark']); stand(-30, 146, -1, 0, ['speed30']);

  // ---- 青い案内標識(片持ちの柱) ----
  function guide(x, z, hx, key, rows) {
    for (let k = 0; k < 14; k++) {
      const px = x + (k % 2 ? 1 : -1) * Math.ceil(k / 2), r = nearestRoad(px, z), side = -Math.sign(hx), pz = r.z + side * (r.d - r.edge + 1.05);
      if (!free(px, pz, 0.35)) continue;
      at(px, pz, Math.atan2(-hx, 0));
      box(0.7, 0.4, 0.7, M.concrete, 0, 0.02, 0);
      cyl(0.085, 0.11, 6.2, galv, 0, 3.1, 0, 0, 0, 0, 16);
      for (const y of [4.75, 5.75]) beam([0, y, 0], [2.95, y, 0], 0.045, galv, 10); // 道の上へのびる腕
      box(2.5, 1.7, 0.04, back, 1.75, 5.25, 0.07);
      for (const u of [0.9, 2.6]) box(0.06, 1.75, 0.05, galv, u, 5.25, 0.03);
      plane(2.44, 1.64, sign(`guide-${key}`, 2.44, 1.64, (g, w, h) => {
        g.fillStyle = '#174f9c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f2f4f2'; g.lineWidth = w * 0.008; g.strokeRect(w * 0.015, w * 0.015, w * 0.97, h - w * 0.03);
        g.fillStyle = g.strokeStyle = '#f4f6f4'; g.lineWidth = w * 0.045; g.beginPath(); g.moveTo(w * 0.5, h * 0.93); g.lineTo(w * 0.5, h * 0.4); g.moveTo(w * 0.3, h * 0.66); g.lineTo(w * 0.7, h * 0.66); g.stroke();
        poly(g, w, [[0.5, 0.17], [0.55, 0.28], [0.45, 0.28]]); poly(g, w, [[0.22, 0.443], [0.31, 0.39], [0.31, 0.497]]); poly(g, w, [[0.78, 0.443], [0.69, 0.39], [0.69, 0.497]]);
        const [ahead, left, right] = rows, two = (t, x2, y, s) => { text(g, t[0], x2, y, s, '#fff'); text(g, t[1], x2, y + s * 0.95, s * 0.48, '#fff'); };
        two(ahead, w * 0.74, h * 0.13, w * 0.075); two(left, w * 0.14, h * 0.45, w * 0.068); two(right, w * 0.87, h * 0.45, w * 0.068);
        wear(g, w, h, 5);
      }, { glow: 0.08, night: 0.55, px: 1024 }), 1.75, 5.25, 0.095);
      obstacles.push({ x: px, z: pz, r: 0.35 });
      return;
    }
  }
  guide(-31, 112, 1, 'east', [['やまの', '12 km'], ['神社', 'Shrine'], ['駅', 'Sta.']]);
  guide(19, 112, -1, 'west', [['かわかみ', '9 km'], ['駅', 'Sta.'], ['神社', 'Shrine']]);

  // ---- 白い木の道しるべ ----
  for (const [x, z, hx, hz, lines] of [[-1.2, 78, 0, 1, ['左 田んぼ道', '右 花灯り神社']], [24, 121, 0.6, 1, ['展望台へ', '0.4 km']]]) {
    const r = nearestRoad(x, z), off = r.d - r.edge + 0.9, l = Math.hypot(hx, hz), px = r.x + (hz / l) * off, pz = r.z - (hx / l) * off;
    if (!free(px, pz, 0.2)) continue;
    at(px, pz, Math.atan2(-hx, -hz));
    box(0.11, 1.9, 0.11, M.paintWhite, 0, 0.75, 0);
    box(0.15, 0.03, 0.15, M.dark, 0, 1.71, 0);
    plane(0.1, 1, sign(`michi-${lines[0]}`, 0.1, 1, (g, w, h) => { g.fillStyle = '#efeee6'; g.fillRect(0, 0, w, h); [...lines.join('　')].forEach((c, i, a) => text(g, c, w / 2, h * ((i + 0.6) / (a.length + 0.2)), Math.min(w * 0.8, (h / a.length) * 0.9), '#1c1a18')); }, { glow: 0.03, night: 0.2, px: 128 }), 0, 1.15, 0.057);
    obstacles.push({ x: px, z: pz, r: 0.1 });
  }
}