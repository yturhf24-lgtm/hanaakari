// 道まわりと村役場: ガードレール、カーブミラー、役場と駐車場
import * as THREE from 'three';
import { rail } from './fields.js';
import { height, ROADS, ROAD_WIDTH, LOTS, FARMS, SCHOOL_AREAS, nearestRoad, ROAD_TUNNELS } from './terrain.js';

export function createStreets(kit, props, car, windowUnit, living) {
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

  // ---- 県道のトンネルの入り口: コンクリートの坑門、中の照明、名前の板 ----
  const lining = new THREE.MeshStandardMaterial({ color: 0x77756e, roughness: 0.95, side: THREE.DoubleSide });
  const sodium = new THREE.MeshStandardMaterial({ color: 0xffc078, emissive: 0xffa040, emissiveIntensity: 1.6 });
  const deep = new THREE.MeshBasicMaterial({ color: 0x050504 });
  const floor = new THREE.MeshStandardMaterial({ color: 0x3b3b39, roughness: 0.9 });
  const R = 4.7, SPRING = 3.4, DEPTH = 10.5;
  const arch = (r) => { const s = new THREE.Shape(); s.moveTo(-r, -0.2); s.lineTo(-r, SPRING); s.absarc(0, SPRING, r, Math.PI, 0, true); s.lineTo(r, -0.2); s.lineTo(-r, -0.2); return s; };
  const tunnelPlate = props.sign('tunnel-name', 2.6, 0.5, (g, w, h) => {
    g.fillStyle = '#ecebe4'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2a2a2a'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
    props.text(g, '花 灯 り ト ン ネ ル', w / 2, h * 0.42, h * 0.42, '#1d1d1d');
    props.text(g, 'HANAAKARI TUNNEL', w / 2, h * 0.8, h * 0.16, '#333');
  }, { glow: 0.06, night: 0.2 });
  for (const t of ROAD_TUNNELS) {
    at(t.x, t.z, -t.s * HALF, height(t.x - t.s * 1.5, t.z));
    // 坑門の壁(アーチの穴あき)
    const face = new THREE.Shape();
    face.moveTo(-9, -0.6); face.lineTo(9, -0.6); face.lineTo(9, 10.4); face.lineTo(-9, 10.4); face.lineTo(-9, -0.6);
    face.holes.push(arch(R));
    put(new THREE.ExtrudeGeometry(face, { depth: 1.6, bevelEnabled: false, curveSegments: 20 }), M.concrete, 0, 0, -1.6);
    box(18.6, 0.5, 2, M.concrete, 0, 10.6, -0.7); // 上の笠石
    for (const s of [-1, 1]) { // 両わきの袖の壁: 山の斜面にそって、手前へ低くなる
      const wing = new THREE.Shape(), L = 7.6, a = 0.42;
      wing.moveTo(0, -0.6); wing.lineTo(L, -0.6); wing.lineTo(L, 0.7); wing.lineTo(0, 10.6); wing.lineTo(0, -0.6);
      const geo = new THREE.ExtrudeGeometry(wing, { depth: 0.7, bevelEnabled: false }).translate(0, 0, -0.35).rotateY(Math.atan2(-Math.cos(a), s * Math.sin(a)));
      put(geo, M.concrete, s * 9.15, 0, -0.3);
    }
    // 中: 内張りのコンクリート、黄色い照明、奥は暗い
    put(new THREE.CylinderGeometry(R, R, DEPTH, 28, 1, true, Math.PI / 2, Math.PI), lining, 0, SPRING, -1.6 - DEPTH / 2, HALF, 0, 0);
    for (const s of [-1, 1]) box(0.3, SPRING + 0.2, DEPTH, lining, s * (R + 0.15), SPRING / 2 - 0.1, -1.6 - DEPTH / 2);
    box(R * 2, 0.12, DEPTH + 1.6, floor, 0, -0.02, -DEPTH / 2 - 0.8);
    for (const s of [-1, 1]) box(0.7, 0.22, DEPTH + 1.6, M.concrete, s * (R - 0.35), 0.1, -DEPTH / 2 - 0.8); // 監査路
    for (let z = -2.6; z > -1.6 - DEPTH; z -= 2.2) for (const s of [-1, 1]) box(0.16, 0.12, 1.2, sodium, s * 3.6, SPRING + 2.5, z, 0, 0, s * 0.75);
    put(new THREE.ShapeGeometry(arch(R + 0.2), 20), deep, 0, 0, -1.6 - DEPTH + 0.3);
    box(R * 2 + 1, 2.6, DEPTH, M.concrete, 0, SPRING + R + 1.3, -1.6 - DEPTH / 2); // 土をかぶせる天井
    plane(2.6, 0.5, tunnelPlate, 0, SPRING + R + 1.05, 0.02);
    obstacles.push({ x: t.x + t.s * 2, z: t.z, w: 1.5, d: 9.5, turn: 0 });
  }

  // ---- カーブミラーと「注意」の札 ----
  const caution = props.sign('caution', 0.24, 0.9, (g, w, h) => {
    g.fillStyle = '#f6f4ec'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c4261c';
    g.beginPath(); g.moveTo(w / 2, h * 0.05); g.lineTo(w * 0.85, h * 0.2); g.lineTo(w * 0.15, h * 0.2); g.fill();
    props.text(g, '注', w / 2, h * 0.42, w * 0.72, '#c4261c');
    props.text(g, '意', w / 2, h * 0.72, w * 0.72, '#c4261c');
  });
  // 管理者の札: 鏡の下の白い小さな板
  const keeper = props.sign('mirror-keeper', 0.34, 0.12, (g, w, h) => {
    g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, w, h);
    props.text(g, '管理者 花灯り村', w / 2, h * 0.38, h * 0.3, '#2a2a2a');
    props.text(g, 'No.' + 'カ-12', w / 2, h * 0.74, h * 0.24, '#555');
  }, { glow: 0.03, night: 0.15, px: 256 });
  // 鏡の背中: 浅いおわん形で、補強のすじが十字に入る(本物はFRPの成形品)
  const shell = new THREE.SphereGeometry(1.1, 32, 6, 0, Math.PI * 2, 0, 0.45).rotateX(-HALF).translate(0, 0, 1.1 * Math.cos(0.45)); // ふちが鏡の位置、背中が少しうしろにふくらむ
  const hood = new THREE.CylinderGeometry(0.5, 0.5, 0.16, 28, 1, true, -1.15, 2.3).rotateX(HALF).rotateZ(Math.PI); // 上半分だけの日よけ
  for (const [x, z, turn] of mirrors) {
    if (nearestRoad(x, z).edge < 0.7) continue;
    at(x, z, turn);
    cyl(0.038, 0.038, 3.0, M.orange, 0, 1.5, 0, 0, 0, 0, 12);
    cyl(0.042, 0.042, 0.04, M.orange, 0, 3.0, 0, 0, 0, 0, 12); // 柱の帽子
    cyl(0.044, 0.044, 0.35, M.dark, 0, 0.17, 0, 0, 0, 0, 12); // 根元の泥はね
    // 柱から鏡へ渡す金具: 柱をはさむバンドとボルト
    for (const y of [2.82, 3.0]) { cyl(0.05, 0.05, 0.05, M.metal, 0, y, 0, 0, 0, 0, 12); box(0.05, 0.035, 0.12, M.metal, 0, y, 0.07); cyl(0.011, 0.011, 0.11, M.metal, 0, y, 0.07, 0, 0, HALF, 6); }
    box(0.09, 0.3, 0.02, M.orange, 0, 2.95, 0.035, 0.12);
    // 鏡の本体: 背中、ふち、日よけ。鏡と同じ角度で少し下を向く
    const tilt = 0.12, cy = 3.05, cz = 0.16;
    put(shell.clone(), M.orange, 0, cy, cz, tilt);
    put(new THREE.TorusGeometry(0.455, 0.028, 8, 40), M.orange, 0, cy, cz + 0.012, tilt);
    put(hood.clone(), M.orange, 0, cy + 0.015, cz + 0.06, tilt);
    kit.mirror(0.86, 0.86, 0, cy - 0.002, cz + 0.02, tilt, 0, { round: true, fov: 72, range: 26 });
    plane(0.34, 0.12, keeper, 0, cy - 0.56, 0.06);
    plane(0.24, 0.9, caution, 0, 1.75, 0.045);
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

  // ---- 駅前の交番 ----
  koban(-17.5, 199.5, HALF);
  function koban(KX, KZ, turn) {
    const red = new THREE.MeshStandardMaterial({ color: 0xd8261c, emissive: 0xff2a14, emissiveIntensity: 1.1, roughness: 0.3 });
    const tile = new THREE.MeshStandardMaterial({ color: 0xd9d2c2, roughness: 0.8 });
    tile.userData.size = 0.9;
    at(KX, KZ, turn, height(KX, KZ));
    box(6.6, 0.5, 5.6, M.concrete, 0, 0.05, 0); // 土台
    box(6.2, 3.3, 5.2, tile, 0, 1.95, 0);
    box(6.6, 0.35, 5.6, M.concrete, 0, 3.75, 0); // 平らな屋根と立ち上がり
    for (const s of [-1, 1]) box(0.12, 0.35, 5.6, M.concrete, s * 3.24, 4.1, 0);
    box(6.6, 0.35, 0.12, M.concrete, 0, 4.1, -2.74);
    box(6.6, 0.35, 0.12, M.concrete, 0, 4.1, 2.74);
    box(6.9, 0.14, 1.6, M.paintSilver, 0, 3.05, 3.2, -0.08); // 入り口のひさし
    for (const s of [-1, 1]) cyl(0.05, 0.05, 2.7, M.paintSilver, s * 3.2, 1.6, 3.9);
    box(6.6, 0.12, 1.6, M.concrete, 0, 0.3, 3.3); // 入り口の土間
    box(8.4, 0.1, 3, M.concrete, -0.4, 0.04, 4.4); // 前のコンクリート(広場へつながる)
    // 正面: ガラス戸と、中の机と地図が見える窓
    const inside = props.sign('koban-inside', 2.2, 2.1, (g, w, h) => {
      const fill = (c, x, y, a, b) => { g.fillStyle = c; g.fillRect(x * w, y * h, a * w, b * h); };
      fill('#cfcabb', 0, 0, 1, 1); fill('#b9b3a2', 0, 0.62, 1, 0.38);
      fill('#f2efe4', 0.08, 0.06, 0.5, 0.06); for (let i = 0; i < 2; i++) { g.fillStyle = 'rgba(250,252,240,.9)'; g.fillRect(w * (0.2 + i * 0.35), h * 0.02, w * 0.25, h * 0.025); }
      fill('#7e8e6c', 0.56, 0.16, 0.36, 0.3); g.strokeStyle = '#ddd'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(w * (0.57 + i * 0.06), h * 0.17); g.lineTo(w * (0.6 + i * 0.05), h * 0.45); g.stroke(); } props.text(g, '管内図', w * 0.74, h * 0.2, h * 0.03, '#222');
      fill('#5f5a4c', 0.1, 0.52, 0.6, 0.06); fill('#8a7f68', 0.12, 0.58, 0.56, 0.2); // 受付の机
      fill('#23394f', 0.3, 0.4, 0.08, 0.12); fill('#2b2f36', 0.66, 0.6, 0.12, 0.18); // 電話といす
      fill('#e6e1d2', 0.14, 0.22, 0.3, 0.2); props.text(g, '巡回中の際は', w * 0.29, h * 0.27, h * 0.03, '#222'); props.text(g, '電話でご連絡を', w * 0.29, h * 0.33, h * 0.03, '#222');
      const glass = g.createLinearGradient(0, 0, w, h); glass.addColorStop(0, 'rgba(190,210,225,.35)'); glass.addColorStop(0.5, 'rgba(190,210,225,.05)'); glass.addColorStop(1, 'rgba(160,180,190,.2)');
      g.fillStyle = glass; g.fillRect(0, 0, w, h);
    }, { glow: 0.14, night: 0.9 });
    plane(2.2, 2.1, inside, -0.9, 1.45, 2.61);
    for (const x of [-2.02, -0.9, 0.22]) box(0.06, 2.2, 0.08, M.paintSilver, x, 1.45, 2.64);
    for (const y of [0.37, 2.53]) box(2.3, 0.08, 0.08, M.paintSilver, -0.9, y, 2.64);
    windowUnit(1.9, 1.7, 2.6, 0, 1.6, 1.2, true);
    for (const s of [-1, 1]) windowUnit(s * 3.1, 1.9, 0.4, s * HALF, 1.6, 1.1);
    // 赤い灯りと「交番」の板
    cyl(0.03, 0.03, 0.45, M.paintSilver, -0.9, 3.35, 3.0, HALF, 0, 0, 8);
    kit.ball(0.17, red, -0.9, 3.45, 3.25, 16);
    cyl(0.18, 0.18, 0.06, M.paintSilver, -0.9, 3.3, 3.25, 0, 0, 0, 16);
    const plate = props.sign('koban-plate', 2.2, 0.5, (g, w, h) => {
      g.fillStyle = '#f4f3ee'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1c3c8c'; g.fillRect(0, h * 0.82, w, h * 0.18);
      props.text(g, '花灯り駅前交番', w / 2, h * 0.4, h * 0.42, '#1c2c5c');
      props.text(g, 'POLICE BOX', w / 2, h * 0.91, h * 0.13, '#fff');
    }, { glow: 0.2, night: 0.9 });
    plane(2.2, 0.5, plate, 1.4, 3.32, 2.82);
    // 外の掲示板: 交通事故の数と、防犯のお知らせ
    const count = props.sign('koban-count', 0.7, 0.9, (g, w, h) => {
      g.fillStyle = '#f6f5ef'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1c3c8c'; g.fillRect(0, 0, w, h * 0.18);
      props.text(g, '交通事故発生状況', w / 2, h * 0.09, h * 0.07, '#fff');
      [['昨日', '0'], ['今年', '3'], ['死者', '0']].forEach(([a, b], i) => { props.text(g, a, w * 0.3, h * (0.33 + i * 0.22), h * 0.08, '#222'); g.fillStyle = '#222'; g.fillRect(w * 0.52, h * (0.25 + i * 0.22), w * 0.3, h * 0.16); props.text(g, b, w * 0.67, h * (0.335 + i * 0.22), h * 0.12, '#ffe27a'); });
    }, { glow: 0.05, night: 0.3 });
    const notice = props.sign('koban-notice', 1.1, 0.8, (g, w, h) => {
      g.fillStyle = '#e9e4d4'; g.fillRect(0, 0, w, h);
      [['自転車に カギかけを', '#fff3a8'], ['特殊詐欺に注意！', '#ffd2c6'], ['ちかんに注意', '#d6ecff'], ['落とし物は交番へ', '#ffffff']].forEach(([s, c], i) => {
        const x = w * (0.04 + (i % 2) * 0.48), y = h * (0.05 + Math.floor(i / 2) * 0.48);
        g.fillStyle = c; g.fillRect(x, y, w * 0.44, h * 0.42); props.text(g, s, x + w * 0.22, y + h * 0.12, h * 0.065, '#2a2a2a');
        g.fillStyle = 'rgba(60,60,60,.35)'; for (let k = 0; k < 4; k++) g.fillRect(x + w * 0.04, y + h * (0.22 + k * 0.045), w * 0.36, h * 0.014);
      });
    }, { glow: 0.04, night: 0.2 });
    box(1.25, 0.95, 0.05, M.paintSilver, 1.9, 1.35, 3.62); plane(1.1, 0.8, notice, 1.9, 1.35, 3.65);
    for (const s of [-1, 1]) cyl(0.03, 0.03, 1.9, M.paintSilver, 1.9 + s * 0.6, 0.95, 3.6, 0, 0, 0, 8);
    box(0.78, 1, 0.06, M.paintSilver, -2.75, 1.3, 2.64); plane(0.7, 0.9, count, -2.75, 1.3, 2.68);
    // 白い自転車と、パトロール用の小さい車
    if (living) { at(KX, KZ, turn, height(KX, KZ)); living.bicycle(2.7, 3.9, 0.3, 0.1); living.bicycle(3.3, 4.2, 0.3, 0.25); }
    solid(KX, KZ, turn, 6.6, 5.6);
  }

  function ball_(x, y, z) { kit.ball(0.09, M.yellow, x, y, z, 10); }
}
