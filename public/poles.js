// 電柱と電線: 腕金、がいし、変圧器、足場ボルト、巻き看板、支線、引き込み線
import * as THREE from 'three';
import { height, nearestRoad, onCorner, ROADS, ROAD_WIDTH, RAIL_Z, LOTS, SCHOOL_AREAS } from './terrain.js';

const HALF = Math.PI / 2;
export function createPoles(scene, kit, props) {
  const { M, put, box, round, cyl, beam, at, world, obstacles } = kit;
  const wind = { value: 0 };
  const tone = (hex) => { const m = new THREE.MeshStandardMaterial({ color: hex }); m.userData.tone = m.color; return m; };
  const galv = tone(0x9fa3a3), coal = tone(0x1d1e20), china = tone(0xe9e7df), tank = tone(0x8f9698);
  const positions = [], ahead = [], shape = [], index = [];

  // たるんだ電線。本物の太さを持つ帯で、いつも見る人の方を向く。r は太さの半分
  function wire(a, b, droop, r = 0.008) {
    const steps = Math.max(4, Math.min(12, Math.ceil(Math.hypot(a[0] - b[0], a[2] - b[2]) / 2.6)));
    const point = (t) => { const s = 4 * t * (1 - t); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - s * droop, a[2] + (b[2] - a[2]) * t]; };
    for (let k = 0; k <= steps; k++) {
      const p = point(k / steps), q = point((k + 0.5) / steps), o = point((k - 0.5) / steps);
      for (const e of [-1, 1]) { positions.push(...p); ahead.push(q[0] - o[0], q[1] - o[1], q[2] - o[2]); shape.push(e, r, Math.sin((k / steps) * Math.PI)); }
      if (k) { const n = positions.length / 3 - 4; index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
    }
  }

  const ads = ['花灯り医院 右へ', 'たなか酒店', '民宿 やまの', '学生服の山本', '花灯り歯科', 'JA花灯り'];
  const adMaterial = ads.map((text, i) => props.sign(`pole-ad-${i}`, 1.1, 1.2, (g, w, h) => {
    g.fillStyle = ['#f4f0e0', '#1f5a8a', '#2c6e3a'][i % 3];
    g.fillRect(0, 0, w, h);
    const chars = [...text.replace(/ /g, '')];
    // 柱の道側と反対側の2か所に、縦書きで入れる
    for (const x of [w * 0.25, w * 0.75]) {
      chars.forEach((c, k) => props.text(g, c, x, (h * (k + 0.8)) / (chars.length + 0.6), Math.min(h / (chars.length + 1), w * 0.2), i % 3 ? '#fff' : '#b02a20'));
    }
  }));

  const free = (x, z) => Math.abs(z - RAIL_Z) > 5 && Math.hypot(x - 29.6, z - 142) > 3 && Math.hypot(x - 36, z - RAIL_Z) > 9 && nearestRoad(x, z).edge > 0.3 && !onCorner(x, z, 0.5) && !(Math.abs(x) < 19 && z > 196 && z < 220) && !(x > -36 && x < -8 && z > 84 && z < 108)
    && !LOTS.some((l) => Math.hypot(x - l.x, z - l.z) < 4.8)
    && !SCHOOL_AREAS.some((s) => Math.abs(x - s.x) < s.w / 2 && z > s.z0 && z < s.z0 + s.d)
    && !(Math.abs(x) < 4 && z > -52 && z < 0);

  let count = 0;
  const planted = [];
  const guard = props.sign('pole-guard', 1.1, 1, (g, w, h) => { // ぶつかり防止の黄色と黒の帯
    g.fillStyle = '#e2ac1e'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1b1c';
    for (let x = -w; x < w * 2; x += w / 4) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + w / 8, h); g.lineTo(x + w / 8 + w / 4, 0); g.lineTo(x + w / 4, 0); g.fill(); }
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(90,74,52,${0.1 + (i % 5) * 0.05})`; g.fillRect((i * 97) % w, (i * 151) % h, 3 + (i % 9), 2 + (i % 14)); }
  });
  const plates = [0, 1, 2, 3].map((k) => props.sign(`pole-no-${k}`, 0.13, 0.34, (g, w, h) => {
    g.fillStyle = '#f1efe6'; g.fillRect(0, 0, w, h); g.fillStyle = '#1c5a9a'; g.fillRect(0, 0, w, h * 0.2);
    props.text(g, '花灯り線', w / 2, h * 0.11, w * 0.2, '#fff'); props.text(g, ['西', '東', '本', '南'][k], w / 2, h * 0.38, w * 0.46); props.text(g, String(12 + k * 7), w / 2, h * 0.66, w * 0.5); props.text(g, '2009', w / 2, h * 0.9, w * 0.2, '#555');
  }, { glow: 0.04, night: 0.2, px: 128 }));
  // ピンがいし: 白い磁器のひだ
  const insulator = (x, y, z, k = 1) => { cyl(0.012, 0.012, 0.1 * k, galv, x, y, z, 0, 0, 0, 6); for (const [r, dy] of [[0.062, 0.06], [0.05, 0.1], [0.034, 0.14]]) cyl(r * 0.72 * k, r * k, 0.04 * k, china, x, y + dy * k, z, 0, 0, 0, 12); };

  // コンクリート柱の肌: 雨だれのすじ、根元の泥と苔、型わくの継ぎ目、刻印。柱を一周する絵として巻く
  const skin = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 1024;
    const g = c.getContext('2d');
    const rnd = (i) => { const v = Math.sin(i * 91.7 + 3.1) * 43758.5; return v - Math.floor(v); };
    g.fillStyle = '#b9b7b0'; g.fillRect(0, 0, 256, 1024);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${rnd(i) > 0.5 ? '255,255,250' : '60,58,52'},${0.03 + rnd(i + 1) * 0.05})`; g.fillRect(rnd(i + 2) * 256, rnd(i + 3) * 1024, 2 + rnd(i + 4) * 18, 2 + rnd(i + 5) * 30); }
    for (let i = 0; i < 70; i++) { // 上から流れた雨だれ
      const x = rnd(i + 9) * 256, y0 = rnd(i + 10) * 300, len = 150 + rnd(i + 11) * 600;
      const q = g.createLinearGradient(0, y0, 0, y0 + len); q.addColorStop(0, 'rgba(50,48,42,.16)'); q.addColorStop(1, 'rgba(50,48,42,0)');
      g.fillStyle = q; g.fillRect(x, y0, 1.5 + rnd(i + 12) * 5, len);
    }
    const dirt = g.createLinearGradient(0, 1024, 0, 840); // 根元の泥はねと苔
    dirt.addColorStop(0, 'rgba(70,64,48,.75)'); dirt.addColorStop(0.35, 'rgba(78,84,52,.35)'); dirt.addColorStop(1, 'rgba(78,74,60,0)');
    g.fillStyle = dirt; g.fillRect(0, 840, 256, 184);
    for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(60,70,40,${0.1 + rnd(i + 30) * 0.25})`; g.beginPath(); g.arc(rnd(i + 31) * 256, 1024 - rnd(i + 32) * rnd(i + 33) * 160, 1 + rnd(i + 34) * 4, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(70,68,62,.35)'; g.fillRect(126, 0, 2, 1024); // 型わくの継ぎ目
    g.fillStyle = 'rgba(40,40,40,.55)'; g.font = 'bold 14px monospace'; g.textAlign = 'center'; // 刻印(地上1.5mあたり)
    ['NC', '12-35', '2009', '◇'].forEach((t, i) => g.fillText(t, 64, 870 - i * 17));
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
  })();
  const TOP = 10.8;
  function pole(x, z, turn) {
    const n = count++;
    at(x, z, turn);
    const base = height(x, z);
    cyl(0.1, 0.18, TOP + 0.8, skin, 0, TOP / 2 - 0.4, 0, 0, 0, 0, 14); // 根元は土の中まで
    cyl(0.07, 0.105, 0.05, galv, 0, TOP + 0.02, 0, 0, 0, 0, 14);
    const band = (y) => { cyl(0.135, 0.14, 0.05, galv, 0, y, 0, 0, 0, 0, 14); box(0.05, 0.06, 0.34, galv, 0, y, 0); };
    // 高圧の腕金と、ななめの支え
    box(1.8, 0.075, 0.075, galv, 0, TOP - 0.35, 0.14);
    for (const s of [-1, 1]) beam([s * 0.62, TOP - 0.37, 0.15], [s * 0.1, TOP - 0.86, 0.11], 0.016, galv, 6);
    band(TOP - 0.35); band(TOP - 0.86);
    for (const dx of [-0.78, 0.26, 0.78]) insulator(dx, TOP - 0.3, 0.14);
    // 低圧のたて並びのがいし
    const LOW = TOP - 2.05;
    box(0.045, 0.62, 0.06, galv, 0.19, LOW - 0.18, 0);
    for (let k = 0; k < 3; k++) { cyl(0.036, 0.036, 0.075, china, 0.25, LOW - k * 0.19, 0, 0, 0, 0, 12); cyl(0.044, 0.044, 0.02, china, 0.25, LOW - k * 0.19, 0, 0, 0, 0, 12); }
    band(LOW + 0.1); band(LOW - 0.46);
    // 電話と光ファイバーの線の金具
    for (const y of [6.5, 6.05]) { band(y); box(0.14, 0.05, 0.05, galv, -0.19, y, 0); }
    // 足場ボルト。下のほうは、子どもが登れないように付けない
    for (let i = 0; i < 20; i++) { const s = i % 2 ? 1 : -1, y = 2.5 + i * 0.4; if (y < TOP - 1) cyl(0.009, 0.009, 0.19, galv, s * 0.2, y, 0, 0, 0, HALF, 6); }
    // 番号札、接地線のカバー
    plane_(plates[n % 4], 0.12, 0.32, 1.95);
    cyl(0.013, 0.013, 2.3, M.paintSilver, -0.1, 1.15, -0.155, 0.011, 0, 0.011, 6);
    if (n % 3 === 1) { // 柱上変圧器: ひだのある胴、がいし、高圧カットアウト、引き下げ線
      const ty = TOP - 2.0, tx = -0.48;
      cyl(0.255, 0.255, 0.74, tank, tx, ty, 0, 0, 0, 0, 24);
      put(new THREE.SphereGeometry(0.255, 20, 6, 0, 7, 0, HALF).scale(1, 0.3, 1), tank, tx, ty + 0.37, 0);
      cyl(0.275, 0.275, 0.03, tank, tx, ty + 0.34, 0, 0, 0, 0, 24); cyl(0.265, 0.265, 0.025, tank, tx, ty - 0.35, 0, 0, 0, 0, 24);
      for (let k = 0; k < 9; k++) { const a = 1.9 + k * 0.32; box(0.07, 0.5, 0.012, tank, tx + Math.cos(a) * 0.28, ty - 0.02, Math.sin(a) * 0.28, 0, -a, 0); }
      box(0.3, 0.06, 0.12, galv, -0.2, ty + 0.2, 0); box(0.3, 0.06, 0.12, galv, -0.2, ty - 0.22, 0);
      for (const dz of [-0.12, 0.12]) { insulator(tx, ty + 0.42, dz, 1.1); beam([tx, ty + 0.58, dz], [dz < 0 ? -0.5 : -0.2, TOP - 0.5, 0.14], 0.008, coal, 5); }
      for (const dx of [-0.5, -0.2]) { cyl(0.045, 0.045, 0.2, china, dx, TOP - 0.5, 0.2, 0.25, 0, 0, 14); cyl(0.02, 0.02, 0.26, galv, dx, TOP - 0.5, 0.2, 0.25, 0, 0, 8); }
      for (const dz of [-0.1, 0, 0.1]) beam([tx + 0.2, ty - 0.1, dz], [0.22, LOW - 0.1, dz * 0.3], 0.011, coal, 5);
      box(0.2, 0.1, 0.004, M.yellow, tx, ty - 0.12, 0.258);
    }
    if (n % 2 === 0) put(new THREE.CylinderGeometry(0.168, 0.178, 1.25, 18, 1, true), adMaterial[(n / 2) % ads.length], 0, 3.05, 0);
    if (n % 3 === 0) put(new THREE.CylinderGeometry(0.187, 0.193, 0.95, 18, 1, true), guard, 0, 0.62, 0);
    if (n % 4 === 3) { // 柱に付けた防犯灯
      beam([0, 5.1, 0.12], [0.75, 5.35, 0.12], 0.02, galv, 8);
      round(0.5, 0.07, 0.15, 0.025, M.paintSilver, 0.92, 5.36, 0.12, 0, 0, 0.16);
      box(0.4, 0.015, 0.1, M.lamp, 0.92, 5.318, 0.12, 0, 0, 0.16);
      const spot = world(0.95, 0.12);
      if (Math.abs(x) < 130) { props.lampGlow(new THREE.Vector3(spot.x, base + 5.25, spot.z), 1.5); props.pool(spot.x, spot.z, 8); }
    }
    if (n % 4 === 2) { // 支線(道と反対側へ)
      const reach = 1.9, top = 7.6, g = kit.lay(-reach, 0), length = Math.hypot(reach, top - g), lean = Math.atan2(reach, top - g);
      cyl(0.009, 0.009, length, galv, -reach / 2, (top + g) / 2, 0, 0, 0, -lean, 5);
      cyl(0.04, 0.04, 1.9, M.yellow, -(reach - reach * 0.12), g + (top - g) * 0.12, 0, 0, 0, -lean, 10);
      const p = world(-reach, 0);
      obstacles.push({ x: p.x, z: p.z, r: 0.2 });
    }
    obstacles.push({ x, z, r: 0.22 });
    const point = (dx, y, dz = 0) => { const p = world(dx, dz); return [p.x, base + y, p.z]; };
    const item = { x, z, links: [], base, high: [-0.78, 0.26, 0.78].map((dx) => point(dx, TOP - 0.14, 0.14)), low: [0, 1, 2].map((k) => point(0.28, LOW - k * 0.19)), tele: [point(-0.25, 6.47), point(-0.25, 6.02)], service: point(0.28, LOW - 0.3) };
    planted.push(item);
    return item;
  }
  function plane_(mat, w, h, y) { kit.plane(w, h, mat, 0, y, 0.171); }

  // 2本の電柱のあいだに電線を張る
  const key = (a, b) => [planted.indexOf(a), planted.indexOf(b)].sort((m, n) => m - n).join();
  const linked = new Set();
  function link(a, b) {
    if (!a || !b || a === b || linked.has(key(a, b))) return;
    linked.add(key(a, b));
    a.links.push(b);
    b.links.push(a);
    const span = Math.hypot(a.x - b.x, a.z - b.z) / 24, droop = Math.min(1.5, span * span);
    // 腕金の左右がねじれないように、近い側どうしをつなぐ
    const d = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]);
    const cross = d(a.high[0], b.high[0]) + d(a.high[2], b.high[2]) > d(a.high[0], b.high[2]) + d(a.high[2], b.high[0]);
    const order = cross ? [2, 1, 0] : [0, 1, 2];
    a.high.forEach((p, k) => wire(p, b.high[order[k]], 0.42 * droop, 0.0075));
    a.low.forEach((p, k) => wire(p, b.low[k], 0.5 * droop, 0.009));
    a.tele.forEach((p, k) => { // 支えの鋼線と、その下に巻きつけた太い線
      wire(p, b.tele[k], 0.55 * droop, 0.005);
      wire([p[0], p[1] - 0.045, p[2]], [b.tele[k][0], b.tele[k][1] - 0.045, b.tele[k][2]], 0.57 * droop, k ? 0.011 : 0.017);
    });
    if ((linked.size * 5) % 7 < 3) { // 線のつなぎ目の黒い箱
      const p = a.tele[0], q = b.tele[0], l = d(p, q), t = Math.min(0.2, 1.1 / l), turn = Math.atan2(-(q[2] - p[2]), q[0] - p[0]), cx = p[0] + (q[0] - p[0]) * t, cz = p[2] + (q[2] - p[2]) * t, y = p[1] + (q[1] - p[1]) * t - 4 * t * (1 - t) * 0.55 * droop - 0.11, tilt = Math.atan2(q[1] - p[1] - 4 * 0.55 * droop * (1 - 2 * t), l);
      at(cx, cz, turn, 0);
      cyl(0.075, 0.075, 0.46, coal, 0, y, 0, 0, 0, HALF + tilt, 14);
      for (const e of [-0.24, 0.24]) cyl(0.045, 0.06, 0.07, coal, e, y + e * Math.tan(tilt), 0, 0, 0, HALF + tilt, 12);
    }
  }
  const open = (a, b) => !LOTS.some((l) => { // 家の真上は通さない
    const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((l.x - a.x) * dx + (l.z - a.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(l.x - a.x - dx * t, l.z - a.z - dz * t) < 4.6;
  });

  // 町の道にそって、片側に立てていく。立てられない所は反対側か少し先にずらす
  for (const road of ROADS.slice(0, -1)) {
    if (road.type === 'dirt') continue;
    let last = null, left = 6;
    for (let i = 1; i < road.pts.length; i++) {
      const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i];
      const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
      while (left < len) {
        const off = ROAD_WIDTH[road.type] / 2 + 0.9;
        let next = null;
        for (const side of [1, -1]) {
          const x = ax + dx * left - dz * off * side, z = az + dz * left + dx * off * side;
          const beside = planted.find((p) => Math.hypot(p.x - x, p.z - z) < 11); // 交差点ではほかの道の電柱につなぐ
          if (beside) { next = beside; break; }
          if (Math.abs(x) > 146 || !free(x, z)) continue;
          next = pole(x, z, Math.atan2(dx, dz));
          break;
        }
        if (next) {
          if (last && Math.hypot(last.x - next.x, last.z - next.z) < 50) link(last, next);
          last = next;
          left += 24;
        } else left += 4;
      }
      left -= len;
    }
  }
  // 行き止まりの電柱は、近くの電柱までつなぐ
  const angle = (p, q, r) => { const a = [q.x - p.x, q.z - p.z], b = [r.x - p.x, r.z - p.z]; return (a[0] * b[0] + a[1] * b[1]) / (Math.hypot(...a) * Math.hypot(...b)); };
  for (const p of planted) {
    if (p.links.length > 1) continue;
    const to = planted.filter((q) => q !== p && !p.links.includes(q) && Math.hypot(q.x - p.x, q.z - p.z) < 46 && p.links.every((l) => angle(p, l, q) < 0.5) && open(p, q))
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    link(p, to);
  }
  for (const p of [...planted]) {
    if (p.links.length !== 1) continue;
    const from = p.links[0], l = Math.hypot(p.x - from.x, p.z - from.z), dx = (p.x - from.x) / l, dz = (p.z - from.z) / l;
    if (Math.abs(p.x) > 122 && dx * Math.sign(p.x) > 0.5) { // 村の外へ続く線は、山の向こうまで立てる
      let last = p;
      for (let k = 1; k <= 5; k++) {
        const next = pole(p.x + dx * 24 * k, p.z + dz * 24 * k, Math.atan2(dx, dz));
        link(last, next);
        last = next;
      }
      continue;
    }
    // 終わりの電柱: 線と反対の向きに支線で引っぱる
    at(p.x, p.z, Math.atan2(-dx, -dz) + Math.PI);
    const reach = 2.4, top = 8.8, g = kit.lay(0, reach), lean = Math.atan2(reach, top - g), base = world(0, reach);
    if (nearestRoad(base.x, base.z).edge > 0.3) {
      cyl(0.012, 0.012, Math.hypot(reach, top - g), M.metal, 0, (top + g) / 2, reach / 2, -lean, 0, 0, 5);
      cyl(0.05, 0.05, 1.8, M.yellow, 0, g + (top - g) * 0.11, reach * 0.89, -lean, 0, 0, 8);
      obstacles.push({ x: base.x, z: base.z, r: 0.2 });
    }
    for (const dx of [-0.78, 0.26, 0.78]) for (let k = 0; k < 3; k++) cyl(0.05, 0.05, 0.05, china, dx, TOP - 0.2, -0.06 - k * 0.07, HALF, 0, 0, 12); // 引き留めのがいし
  }
  // 家への引き込み線: 妻の壁に付けた金具で受ける
  for (const lot of LOTS) {
    if (!lot.built) continue;
    let best = null, near = 24;
    for (const p of planted) {
      const d = Math.hypot(p.x - lot.x, p.z - lot.z);
      if (d < near) { near = d; best = p; }
    }
    if (!best) continue;
    at(lot.x, lot.z, lot.turn);
    const c = Math.cos(lot.turn), s = Math.sin(lot.turn), side = (best.x - lot.x) * c - (best.z - lot.z) * s > 0 ? 1 : -1;
    const x = side * (lot.kind === 'shop' ? 4.35 : 4.22), y = lot.top + 0.55, end = world(x, 0);
    box(0.95, 0.05, 0.05, M.metal, x - side * 0.45, y - 0.06, 0);
    cyl(0.035, 0.045, 0.12, M.white, x, y, 0, 0, 0, 0, 8);
    cyl(0.018, 0.018, y - 1.7, M.paintSilver, x - side * (lot.kind === 'shop' ? 0.5 : 0.68), (y + 1.7) / 2, 0.12, 0, 0, 0, 6); // 壁ぞいの管
    box(0.14, 0.34, 0.24, M.paintSilver, x - side * (lot.kind === 'shop' ? 0.47 : 0.66), 1.65, 0.12); // 電気のメーター
    for (const k of [0, 1]) wire([best.service[0], best.service[1] - k * 0.04, best.service[2]], [end.x, height(lot.x, lot.z) + y + 0.06 - k * 0.04, end.z], 0.32 + k * 0.05, 0.006);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('ahead', new THREE.Float32BufferAttribute(ahead, 3));
  geo.setAttribute('shape', new THREE.Float32BufferAttribute(shape, 3));
  geo.setIndex(index);
  const material = new THREE.MeshBasicMaterial({ color: 0x1b1c20, side: THREE.DoubleSide, transparent: true, depthWrite: false });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.wind = wind;
    shader.vertexShader = 'uniform float wind;\nattribute vec3 ahead, shape;\nvarying float vThin;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.x += sin(wind * 1.4 + position.z * 0.13) * shape.z * 0.06;
      transformed.z += sin(wind * 1.1 + position.x * 0.17) * shape.z * 0.06;
      vec3 toEye = cameraPosition - transformed;
      float least = length(toEye) * 0.00085, wide = max(shape.y, least); // 遠くでは細くしすぎず、そのぶんうすくする
      vThin = clamp(shape.y / wide, 0.3, 1.0);
      transformed += normalize(cross(ahead, toEye)) * shape.x * wide;`);
    shader.fragmentShader = 'varying float vThin;\n' + shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vThin;');
  };
  const lines = new THREE.Mesh(geo, material);
  lines.frustumCulled = false;
  scene.add(lines);
  return { update: (t) => (wind.value = t) };
}
