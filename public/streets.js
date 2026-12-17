// 道まわりと村役場: ガードレール、カーブミラー、役場と駐車場
import * as THREE from 'three';
import { rail } from './fields.js';
import { height, ROADS, ROAD_WIDTH, LOTS, FARMS, SCHOOL_AREAS, nearestRoad } from './terrain.js';

export function createStreets(kit, props, car, windowUnit) {
  const { M, put, box, cyl, plane, at, solid, obstacles } = kit;
  const HALF = Math.PI / 2;

  const mirrors = [[3.3, 137.5, 0.5], [3.4, 108, -0.6], [40.2, 266.5, -0.8], [-55.5, 135, 0.7], [84.5, 266.5, 0.7], [27, 109, 2.4]];

  // ---- ガードレール ----
  function guardrail(road, side, from = 0, to = road.pts.length - 1) {
    const off = ROAD_WIDTH[road.type] / 2 + 0.75;
    const ok = (x, z) => Math.abs(x) < 140 && !mirrors.some(([mx, mz]) => Math.hypot(x - mx, z - mz) < 1.4) && !LOTS.some((l) => Math.hypot(x - l.x, z - l.z) < 8.5) && !FARMS.some((f) => Math.hypot(x - f.x, z - f.z) < 6)
      && !SCHOOL_AREAS.some((s) => Math.abs(x - s.x) < s.w / 2 + 2 && z > s.z0 - 3 && z < s.z0 + s.d) && nearestRoad(x, z).edge > 0.6;
    for (let i = from + 1; i <= to; i++) {
      const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i];
      const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
      for (let t = 2; t < len - 3.5; t += 1.5) {
        const x = ax + dx * t - dz * off * side, z = az + dz * t + dx * off * side;
        const nx = x + dx * 1.5, nz = z + dz * 1.5;
        if (!ok(x, z) || !ok(nx, nz)) continue;
        rail(kit, [x, z], [nx, nz], side, t === 2);
        obstacles.push({ x, z, r: 0.4 }, { x: (x + nx) / 2, z: (z + nz) / 2, r: 0.4 });
      }
    }
  }
  guardrail(ROADS.find((r) => r.pts[0][0] === -116), -1);

  // ---- カーブミラーと「注意」の札 ----
  const caution = props.sign('caution', 0.24, 0.9, (g, w, h) => {
    g.fillStyle = '#f6f4ec'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c4261c';
    g.beginPath(); g.moveTo(w / 2, h * 0.05); g.lineTo(w * 0.85, h * 0.2); g.lineTo(w * 0.15, h * 0.2); g.fill();
    props.text(g, '注', w / 2, h * 0.42, w * 0.72, '#c4261c');
    props.text(g, '意', w / 2, h * 0.72, w * 0.72, '#c4261c');
  });
  for (const [x, z, turn] of mirrors) {
    if (nearestRoad(x, z).edge < 0.7) continue;
    at(x, z, turn);
    cyl(0.05, 0.06, 2.9, M.orange, 0, 1.45, 0, 0, 0, 0, 10);
    cyl(0.47, 0.47, 0.1, M.orange, 0, 3.05, 0.07, HALF + 0.12, 0, 0, 28); // 鏡と同じ角度で下を向く
    kit.mirror(0.88, 0.88, 0, 3.043, 0.126, 0.12, 0, { round: true, fov: 72, range: 26 });
    plane(0.24, 0.9, caution, 0, 1.75, 0.065);
    obstacles.push({ x, z, r: 0.2 });
  }

  // ---- 花灯り村役場 ----
  const X = 4, Z = 293;
  at(X, Z, Math.PI, height(X, Z));
  box(15.4, 2.3, 8.4, M.concrete, 0, -0.9, 0);
  box(4.6, 1.5, 2.4, M.concrete, 0, -0.55, 5.2); // 玄関の土間
  box(15, 6.4, 8, M.mortar, 0, 3.45, 0);
  box(15.5, 0.4, 8.5, M.concrete, 0, 6.85, 0);
  box(15.2, 0.14, 0.2, M.concrete, 0, 3.55, 4.05);
  box(4.6, 6.5, 0.25, M.wood, 0, 3.5, 4.05); // 正面の板張り
  for (const x of [-5.9, -3.8, 3.8, 5.9]) for (const y of [2, 5.1]) windowUnit(x, y, 4, 0, 1.6, 1.5, x > 0 && y > 3);
  for (const s of [-1, 1]) for (const y of [2, 5.1]) windowUnit(s * 7.5, y, 0, s * HALF, 3, 1.5);
  // 自動ドア: ガラスごしに、明かりのついた窓口が見える
  plane(2.4, 2.4, props.sign('yakuba-lobby', 2.4, 2.4, (g, w, h) => {
    const fill = (c, x, y, a, b) => { g.fillStyle = c; g.fillRect(x * w, y * h, a * w, b * h); };
    fill('#8d8a7c', 0, 0, 1, 1);
    const wall = g.createLinearGradient(0, 0, 0, h); wall.addColorStop(0, '#6f6c60'); wall.addColorStop(0.6, '#b3ad97');
    g.fillStyle = wall; g.fillRect(w * 0.16, h * 0.14, w * 0.68, h * 0.5);
    const quad = (c, p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * w, y * h)); g.fill(); };
    quad('#5f5c52', [[0, 0], [1, 0], [0.84, 0.14], [0.16, 0.14]]); // 天井
    quad('#7a7564', [[0, 0], [0.16, 0.14], [0.16, 0.64], [0, 1]]); quad('#7a7564', [[1, 0], [0.84, 0.14], [0.84, 0.64], [1, 1]]);
    quad('#59584f', [[0.16, 0.64], [0.84, 0.64], [1, 1], [0, 1]]); // 床
    for (const y of [0.03, 0.09]) { quad('#f4f6ea', [[0.3 - y, y], [0.7 + y, y], [0.7 + y * 0.6, y + 0.022], [0.3 - y * 0.6, y + 0.022]]); quad('rgba(240,244,225,.16)', [[0.3, 1 - y * 2.4], [0.7, 1 - y * 2.4], [0.66, 0.94 - y * 2.4], [0.34, 0.94 - y * 2.4]]); }
    fill('#6b4a2c', 0.16, 0.47, 0.68, 0.17); fill('#a37b4e', 0.15, 0.455, 0.7, 0.025); // 窓口
    ['住民', '税金', '福祉'].forEach((s, i) => { const x = 0.28 + i * 0.22; fill('#2f7a5a', x - 0.075, 0.2, 0.15, 0.06); props.text(g, s, x * w, h * 0.231, h * 0.042, '#fff'); fill('#ddd8c6', x - 0.045, 0.39, 0.09, 0.066); fill('#35404a', x - 0.036, 0.398, 0.072, 0.046); });
    fill('#3d5f78', 0.2, 0.72, 0.24, 0.045); fill('#33506a', 0.2, 0.765, 0.24, 0.05); fill('#3d5f78', 0.56, 0.72, 0.24, 0.045); fill('#33506a', 0.56, 0.765, 0.24, 0.05); // 長いす
    g.fillStyle = '#3f6b35'; for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(w * (0.9 + Math.sin(i * 2.4) * 0.045), h * (0.5 - (i % 9) * 0.022), w * 0.022, h * 0.009, i, 0, 7); g.fill(); } fill('#e8e4da', 0.87, 0.56, 0.06, 0.08);
    const sky = g.createLinearGradient(0, 0, w, h); sky.addColorStop(0, 'rgba(170,200,225,.34)'); sky.addColorStop(0.45, 'rgba(170,200,225,.05)'); sky.addColorStop(0.55, 'rgba(200,220,235,.22)'); sky.addColorStop(1, 'rgba(120,150,130,.12)');
    g.fillStyle = sky; g.fillRect(0, 0, w, h); // ガラスの映りこみ
  }, { glow: 0.12, night: 0.85 }), 0, 1.5, 4.195);
  for (const x of [-1.22, -0.03, 0.03, 1.22]) box(0.05, 2.45, 0.08, M.paintSilver, x, 1.5, 4.22);
  for (const y of [0.33, 2.72]) box(2.5, y > 1 ? 0.16 : 0.09, 0.08, M.paintSilver, 0, y, 4.22);
  for (const s of [-1, 1]) { cyl(0.014, 0.014, 0.5, M.paintSilver, s * 0.13, 1.35, 4.29, 0, 0, 0, 8); plane(0.16, 0.16, props.sign('jidou', 0.16, 0.16, (g, w, h) => { g.fillStyle = '#f5f5f0'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8442c'; g.fillRect(0, 0, w, h * 0.3); props.text(g, '自動', w / 2, h * 0.46, h * 0.28, '#333'); props.text(g, 'ドア', w / 2, h * 0.78, h * 0.28, '#333'); }), s * 0.6, 1.62, 4.2); }
  box(1.9, 0.025, 0.9, M.black, 0, 0.215, 4.85); // 玄関マット
  plane(0.5, 0.62, props.sign('yakuba-jikan', 0.5, 0.62, (g, w, h) => { g.fillStyle = '#ece9df'; g.fillRect(0, 0, w, h); ['開庁時間', '午前 8:30', '午後 5:15', '土・日・祝日は', 'お休みです'].forEach((s, i) => props.text(g, s, w / 2, h * (0.14 + i * 0.185), h * (i ? 0.1 : 0.125), i ? '#333' : '#2f7a5a')); }), 1.72, 1.6, 4.2);
  // 掲示板と、建物のまわりの設備
  box(1.5, 1.05, 0.06, M.paintSilver, -4.85, 1.45, 6.2); box(1.7, 0.05, 0.3, M.paintSilver, -4.85, 2.03, 6.24); for (const s of [-1, 1]) cyl(0.03, 0.03, 2.2, M.paintSilver, -4.85 + s * 0.78, 0.95, 6.2, 0, 0, 0, 8); plane(1.4, 0.95, props.sign('yakuba-keiji', 1.4, 0.95, (g, w, h) => { g.fillStyle = '#4e6b4a'; g.fillRect(0, 0, w, h); [['人口 二百十二人', '#fff'], ['秋の山火事予防', '#f3d27a'], ['健診のお知らせ', '#e8f0fa'], ['熊に注意', '#f6b09a'], ['移住相談会', '#d9efd0'], ['ゴミの日', '#fff']].forEach(([s, c], i) => { const x = w * (0.18 + (i % 3) * 0.32), y = h * (0.28 + Math.floor(i / 3) * 0.46); g.fillStyle = c; g.fillRect(x - w * 0.13, y - h * 0.19, w * 0.26, h * 0.38); props.text(g, s, x, y - h * 0.08, h * 0.06, '#333'); for (let k = 0; k < 4; k++) { g.fillStyle = 'rgba(60,60,60,.4)'; g.fillRect(x - w * 0.1, y + h * (0.01 + k * 0.04), w * (0.2 - (k === 3 ? 0.08 : 0)), h * 0.012); } }); }), -4.85, 1.45, 6.235);
  for (const x of [-7.35, 7.35]) cyl(0.045, 0.045, 6.4, M.paintSilver, x, 3.45, 4.08, 0, 0, 0, 10);
  for (const x of [4.85, -4.85]) kit.outdoorUnit(x, 0.02, 4.5, 0);
  box(4.2, 0.18, 2, M.concrete, 0, 2.95, 5.1);
  for (const x of [-1.9, 1.9]) cyl(0.09, 0.09, 2.7, M.paintSilver, x, 1.55, 5.9);
  plane(4.2, 0.95, props.sign('yakuba', 4.2, 0.95, (g, w, h) => {
    g.fillStyle = '#2f7a5a'; g.fillRect(0, 0, w, h);
    props.text(g, '花灯り村役場', w / 2, h / 2 + 2, h * 0.64, '#fff');
  }), 0, 4.3, 4.2);
  // 国旗
  cyl(0.05, 0.07, 8.4, M.paintSilver, -8.6, 4.2, 5.4, 0, 0, 0, 10);
  ball_(-8.6, 8.45, 5.4);
  kit.hang(1.5, 1, props.sign('flag-jp', 1.5, 1, (g, w, h) => {
    g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#bc002d'; g.beginPath(); g.arc(w / 2, h / 2, h * 0.3, 0, 7); g.fill();
  }), -7.82, 7.75, 5.4, 0, true);
  solid(X, Z, Math.PI, 15.4, 8.4);
  // 駐車場
  at(X, 282, 0, height(X, 282));
  box(17, 0.04, 8, M.gravel, 0, 0, 0);
  for (let x = -7.5; x <= 7.5; x += 3) if (Math.abs(x) > 2) box(0.1, 0.02, 4, M.white, x, 0.035, -1.5);
  car(X - 6, 280.6, 0, M.paintWhite, 2);
  car(X + 6, 280.6, 0, M.paintSilver, 1);

  function ball_(x, y, z) { kit.ball(0.09, M.yellow, x, y, z, 10); }
}
