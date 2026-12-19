// 村の細かい物: 側溝、マンホール、消火栓、掲示板、火の見櫓、無人販売所、店の外まわり
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { height, nearestRoad, onCorner, THROATS, ROADS, ROAD_WIDTH, LOTS, SCHOOL_AREAS, RAIL_Z, paddyAt } from './terrain.js';
import { createGrounds } from './grounds.js';
import { createRoadSigns } from './roadsigns.js';

export function createDetails(kit, props, living, spots) {
  const { M, put, repeat, box, round, cyl, ball, plane, at, onSlope, world, lay, solid, obstacles } = kit;
  const HALF = Math.PI / 2;
  const tone = (hex) => { const m = new THREE.MeshStandardMaterial({ color: hex }); m.userData.tone = m.color; return m; };
  const bagWhite = new THREE.MeshStandardMaterial({ color: 0xeeeee6, roughness: 0.32, transparent: true, opacity: 0.9 }); // ビニールのつや
  const bagYellow = new THREE.MeshStandardMaterial({ color: 0xf1e6a2, roughness: 0.32, transparent: true, opacity: 0.88 });
  const hinoki = tone(0x8a6a48), galv = tone(0x9a9d9c), crate = tone(0xb5342a), cream = tone(0xe4dcc4), bottle = tone(0x4a2c14), eggplant = tone(0x3d2352), potato = tone(0xa98552);
  const { text, sign } = props;
  const bar = (a, b, r, mat, seg = 7) => {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r, r, p.distanceTo(q), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()));
    put(g, mat, (p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
  };
  // 色つきの形をまとめて、くり返し使う1つの形にする
  const bake = (list) => mergeGeometries(list.map(([geo, hex]) => {
    const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  }));
  const cube = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

  // ---- 置ける場所をさがす ----
  const grid = new Map(), G = 4;
  for (const o of kit.shapes) {
    const r = o.w === undefined ? o.r : Math.hypot(o.w, o.d), g = height(o.x, o.z);
    if (o.y1 < g + 0.15 || o.y0 > g + 2.4) continue;
    for (let i = Math.floor((o.x - r) / G); i <= Math.floor((o.x + r) / G); i++) for (let j = Math.floor((o.z - r) / G); j <= Math.floor((o.z + r) / G); j++) {
      const k = i * 4096 + j;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(o);
    }
  }
  const touches = (o, x, z, r) => {
    const dx = x - o.x, dz = z - o.z;
    if (o.w === undefined) return Math.hypot(dx, dz) < o.r + r;
    const c = Math.cos(o.turn || 0), s = Math.sin(o.turn || 0);
    return Math.abs(dx * c - dz * s) < o.w + r && Math.abs(dx * s + dz * c) < o.d + r;
  };
  const blocked = (x, z, r) => {
    for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G); i++) for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G); j++) {
      if ((grid.get(i * 4096 + j) || []).some((o) => touches(o, x, z, r))) return true;
    }
    return false;
  };
  const plaza = (x, z) => z > 196 && z < 221 && Math.abs(x) < 20;
  const inSchool = (x, z, m = 1) => SCHOOL_AREAS.some((s) => Math.abs(x - s.x) < s.w / 2 + m && z > s.z0 - m && z < s.z0 + s.d + m);
  const doors = LOTS.filter((l) => l.built).map((l) => ({ x: l.x + Math.sin(l.turn) * 5.4, z: l.z + Math.cos(l.turn) * 5.4 })); // 玄関の前はふさがない
  const taken = [];
  // (x, z) の近くで、道のわきの空いた所。正面を道に向ける
  function roadside(x, z, r, gap = 0.6) {
    for (let k = 0; k < 160; k++) {
      const a = k * 2.4, d = Math.sqrt(k) * 1.15, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, road = nearestRoad(px, pz);
      if (onCorner(px, pz, r + 0.3)) continue;
      if (road.edge < r + gap || road.edge > r + gap + 1.6 || Math.abs(pz - RAIL_Z) < r + 6 || paddyAt(px, pz, r + 0.3) || inSchool(px, pz) || plaza(px, pz) || blocked(px, pz, r + 0.15)) continue;
      if (obstacles.some((o) => touches(o, px, pz, r + 0.3)) || taken.some((o) => touches(o, px, pz, r + 0.4)) || doors.some((o) => Math.hypot(px - o.x, pz - o.z) < r + 2) || spots.some((o) => Math.hypot(px - o.x, pz - o.z) < r + 1.2)) continue;
      const hs = [[r, 0], [-r, 0], [0, r], [0, -r]].map(([i, j]) => height(px + i, pz + j));
      if (Math.max(...hs) - Math.min(...hs) > 0.35 * Math.max(1, r)) continue;
      taken.push({ x: px, z: pz, r });
      return { x: px, z: pz, turn: Math.atan2(road.x - px, road.z - pz) };
    }
    return null;
  }
  const set = (list, r, make, gap) => list.forEach(([x, z], i) => {
    const p = roadside(x, z, r, gap);
    if (!p) return;
    at(p.x, p.z, p.turn);
    make(p, i);
  });
  const wall = (p, w, d) => obstacles.push({ x: p.x, z: p.z, turn: p.turn, w, d });
  const talk = (z, r, label, action) => { const s = world(0, z); spots.push({ x: s.x, z: s.z, r, label, action }); };
  // 道に沿って step ごとに呼ぶ
  function along(road, from, step, end, fn) {
    for (let i = 1; i < road.pts.length; i++) {
      const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i], len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
      for (let t = from; t < len - end; t += step) fn(ax + dx * t, az + dz * t, dx, dz);
    }
  }

  // ---- 消火栓の標識とホースの箱 ----
  set([[-9, 121], [40, 107], [-60, 120], [-110, 152], [44, 133], [5, 178], [95, 265], [-40, 264], [-114, 190]], 0.75, (p) => {
    const g0 = lay(-0.5, 0), g1 = lay(0.35, 0);
    cyl(0.035, 0.035, 2.9, galv, -0.5, g0 + 1.4, 0, 0, 0, 0, 10);
    cyl(0.3, 0.3, 0.025, galv, -0.5, g0 + 2.6, 0.04, HALF, 0, 0, 28);
    put(new THREE.CircleGeometry(0.295, 30), sign('hydrant', 1, 1, (g, w) => {
      g.fillStyle = '#f5f3ec'; g.fillRect(0, 0, w, w);
      g.fillStyle = '#c3221b'; g.beginPath(); g.arc(w / 2, w / 2, w * 0.46, 0, 7); g.fill();
      ['消', '火', '栓'].forEach((c, i) => text(g, c, w / 2, w * (0.24 + i * 0.26), 124, '#fff'));
    }), -0.5, g0 + 2.6, 0.056);
    for (const e of [-0.22, 0.22]) box(0.05, 0.4, 0.2, M.black, 0.35 + e, g1 + 0.12, 0);
    round(0.68, 0.82, 0.26, 0.02, M.paintRed, 0.35, g1 + 0.72, 0);
    box(0.74, 0.04, 0.34, M.paintRed, 0.35, g1 + 1.15, 0.01, 0.08);
    box(0.006, 0.76, 0.004, M.black, 0.35, g1 + 0.72, 0.132);
    for (const e of [-0.05, 0.05]) {
      box(0.025, 0.09, 0.025, M.metal, 0.35 + e, g1 + 0.72, 0.142);
      for (const y of [0.45, 0.98]) box(0.02, 0.07, 0.015, M.metal, 0.35 + e * 6.6, g1 + y, 0.135);
    }
    plane(0.56, 0.17, sign('hose', 0.56, 0.17, (g, w, h) => { g.fillStyle = '#c0342c'; g.fillRect(0, 0, w, h); text(g, '消火ホース格納箱', w / 2, h / 2, 58, '#fff'); }), 0.35, g1 + 0.93, 0.1345);
    wall(p, 0.75, 0.2);
  });

  // ---- 村の掲示板 ----
  const notices = sign('notices', 1.7, 0.95, (g, w, h) => {
    g.fillStyle = '#3f5a44'; g.fillRect(0, 0, w, h);
    const note = (x, y, nw, nh, bg, lines, tilt = 0, ink = '#222') => {
      g.save(); g.translate(x + nw / 2, y + nh / 2); g.rotate(tilt);
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(-nw / 2 + 3, -nh / 2 + 4, nw, nh);
      g.fillStyle = bg; g.fillRect(-nw / 2, -nh / 2, nw, nh);
      lines.forEach((l, i) => text(g, l, 0, -nh / 2 + (i ? 22 + i * ((nh - 24) / lines.length) : 16), i ? 10 : 14, ink));
      g.fillStyle = '#c8241c';
      for (const s of [-1, 1]) { g.beginPath(); g.arc(s * (nw / 2 - 6), -nh / 2 + 5, 3, 0, 7); g.fill(); }
      g.restore();
    };
    note(18, 16, 104, 138, '#f7f3e6', ['村だより', '八月号', '・草刈りの日程', '・水道の点検', '・敬老会のご案内', '・図書の巡回'], -0.015);
    note(138, 20, 112, 80, '#f6df7a', ['草刈り', '第二日曜 朝七時', '鎌をご持参ください'], 0.02, '#4a2408');
    note(138, 112, 112, 62, '#cfe4ee', ['断水のお知らせ', '十日 午前中'], -0.02);
    note(264, 14, 100, 130, '#f4cfc4', ['健康相談', '公民館にて', '毎月 第三水曜', '午後一時から', '保健師が来ます'], 0.012, '#8a1c14');
    note(378, 24, 116, 72, '#fbfaf4', ['ごみの日', '月木 もえる', '第二水 びん缶'], -0.01);
    note(380, 110, 108, 80, '#dcebcf', ['ねこ さがしてます', '茶トラ 鈴つき', '名前は みかん'], 0.025);
    note(268, 160, 98, 94, '#fff', ['健康診断', '役場 二階', '受付 九時から', '朝食はぬいて'], -0.02);
    note(22, 168, 100, 84, '#f3ead0', ['囲碁の会', '毎週土曜', '公民館にて'], 0.018);
    note(146, 190, 100, 64, '#ffe8a8', ['火の用心', '消防団'], 0, '#a01c10');
  }, { glow: 0.06, night: 0.2 });
  set([[-14, 118], [-84, 115], [4, 264], [-20, 43], [94, 300], [56, 139]], 1.15, (p) => {
    const g = Math.min(lay(-1, 0), lay(1, 0));
    for (const e of [-0.98, 0.98]) { box(0.1, 2.5, 0.1, hinoki, e, g + 1.05, 0); box(0.26, 0.4, 0.26, M.concrete, e, g, 0); }
    box(1.9, 1.16, 0.07, hinoki, 0, g + 1.5, 0);
    plane(1.72, 0.96, notices, 0, g + 1.5, 0.04);
    for (const e of [-1, 1]) {
      box(0.06, 1.1, 0.06, hinoki, e * 0.9, g + 1.5, 0.05);
      box(1.86, 0.06, 0.06, hinoki, 0, g + 1.5 + e * 0.52, 0.05);
      box(2.3, 0.04, 0.42, M.tin, 0, g + 2.36, e * 0.17, e * 0.4);
    }
    box(2.34, 0.05, 0.08, M.rust, 0, g + 2.45, 0);
    plane(0.8, 0.13, sign('notice-title', 0.8, 0.13, (c, w, h) => { c.fillStyle = '#efe6cc'; c.fillRect(0, 0, w, h); text(c, '花灯り村 掲示板', w / 2, h / 2, 54, '#2b1c0e'); }), 0, g + 2.14, 0.04);
    wall(p, 1.1, 0.15);
    talk(1.1, 1.4, '掲示板を読む', { say: '茶トラの「みかん」をさがしているらしい' });
  });

  // ---- ごみ置き場(金網のかご) ----
  set([[14, 118], [-96, 144], [32, 160], [100, 310], [-70, 265], [-116, 168]], 1, (p, n) => {
    const g = Math.min(lay(-0.8, 0), lay(0.8, 0)), Y = g + 0.08;
    box(2, 0.5, 1.1, M.concrete, 0, g - 0.17, 0);
    for (const a of [-0.85, 0.85]) for (const b of [-0.42, 0.42]) box(0.04, 0.95, 0.04, galv, a, Y + 0.47, b);
    for (const y of [0.04, 0.94]) {
      for (const b of [-0.42, 0.42]) box(1.74, 0.035, 0.035, galv, 0, Y + y, b);
      for (const a of [-0.85, 0.85]) box(0.035, 0.035, 0.88, galv, a, Y + y, 0);
    }
    for (let i = 1; i < 14; i++) for (const b of [-0.42, 0.42]) box(0.007, 0.9, 0.007, galv, -0.85 + i * 0.1215, Y + 0.49, b);
    for (let i = 1; i < 8; i++) {
      for (const b of [-0.42, 0.42]) box(1.7, 0.007, 0.007, galv, 0, Y + 0.04 + i * 0.113, b);
      for (const a of [-0.85, 0.85]) { box(0.007, 0.9, 0.007, galv, a, Y + 0.49, -0.42 + i * 0.105); box(0.007, 0.007, 0.84, galv, a, Y + 0.04 + i * 0.113, 0); }
    }
    for (let i = 0; i < 12; i++) box(0.007, 0.007, 0.86, galv, -0.78 + i * 0.142, Y + 0.95, 0);
    for (let i = 0; i < 3 + (n % 3); i++) { // 村指定の半透明のごみ袋: 中身でごつごつし、下はつぶれ、口はしばって耳が2つ
      const bx = -0.55 + i * 0.3 + Math.sin(i * 7 + n) * 0.04, bz = (i % 2) * 0.28 - 0.14, tall = 0.7 + ((i * 5 + n) % 4) * 0.08, mat = i % 2 ? bagYellow : bagWhite;
      const geo = new THREE.SphereGeometry(0.2, 16, 12), q = geo.attributes.position;
      for (let k = 0; k < q.count; k++) {
        const x = q.getX(k), y = q.getY(k), z = q.getZ(k);
        const lump = 1 + 0.09 * Math.sin(x * 23 + y * 17 + i) * Math.sin(z * 19 - y * 13 + n) + 0.04 * Math.sin(x * 61 + z * 53 + y * 47); // 中の箱やびんの角、しわ
        const sit = y < -0.08 ? 1.12 : 1; // 地面にのってつぶれる
        q.setXYZ(k, x * lump * sit, Math.max(y * tall, -0.13) * lump, z * lump * sit);
      }
      geo.computeVertexNormals();
      const by = Y + 0.13;
      put(geo, mat, bx, by, bz, 0, i * 1.3, 0);
      for (const s of [-1, 1]) put(new THREE.SphereGeometry(0.035, 7, 5).scale(1.6, 0.7, 0.8), mat, bx + s * 0.04, by + 0.2 * tall + 0.03, bz, 0, i * 1.3, s * 0.5);
    }
    box(0.5, 0.34, 0.02, M.paintWhite, 0.45, Y + 0.62, 0.45);
    plane(0.48, 0.32, sign('gomi', 0.48, 0.32, (c, w, h) => {
      c.fillStyle = '#fdfdf8'; c.fillRect(0, 0, w, h); c.fillStyle = '#1f7a4a'; c.fillRect(0, 0, w, 72);
      text(c, 'ごみ収集所', w / 2, 38, 48, '#fff');
      ['もえるごみ　月・木', 'びん・かん　第2水', '朝8時までに'].forEach((t, i) => text(c, t, w / 2, 122 + i * 76, 44, i === 2 ? '#c0241c' : '#222'));
    }), 0.45, Y + 0.62, 0.462);
    wall(p, 1, 0.5);
  });

  // ---- 野菜の無人販売所 ----
  set([[-30, 118], [74, 120], [9, 52], [-60, 144], [60, 265]], 1.2, (p, n) => {
    const g = Math.min(...[-1, 1].flatMap((a) => [-0.5, 0.5].map((b) => lay(a, b))));
    for (const a of [-1, 1]) {
      for (const b of [-0.5, 0.45]) { const f = lay(a, b) - 0.1, top = g + (b < 0 ? 1.95 : 2.2); box(0.08, top - f, 0.08, hinoki, a, (top + f) / 2, b); }
      box(0.04, 0.9, 0.95, M.wood, a * 1.02, g + 1.2, 0);
    }
    box(2.5, 0.05, 1.7, M.tin, 0, g + 2.14, 0.05, -0.24);
    box(2.1, 1.2, 0.04, M.wood, 0, g + 1.35, -0.52);
    for (const [y, b, d] of [[0.62, 0.05, 0.95], [1.12, -0.28, 0.42]]) {
      for (let k = 0; k < Math.round(d / 0.15); k++) box(2.04, 0.03, 0.13, M.wood, 0, g + y, b - d / 2 + 0.08 + k * 0.15);
      box(2.04, 0.07, 0.05, hinoki, 0, g + y - 0.04, b + d / 2 - 0.03);
    }
    const tray = (x, y, z, kind) => {
      box(0.42, 0.015, 0.32, M.blue, x, y + 0.01, z);
      for (const e of [-1, 1]) { box(0.42, 0.07, 0.015, M.blue, x, y + 0.04, z + e * 0.155); box(0.015, 0.07, 0.32, M.blue, x + e * 0.205, y + 0.04, z); }
      for (let i = 0; i < 9; i++) {
        const a = x - 0.13 + (i % 3) * 0.13, b = z - 0.09 + Math.floor(i / 3) * 0.09, Y = y + 0.06;
        if (kind === 0) { ball(0.05, M.tomato, a, Y, b, 12); cyl(0.002, 0.018, 0.012, M.green, a, Y + 0.047, b, 0, i, 0, 5); } // トマト
        if (kind === 1) put(new THREE.CapsuleGeometry(0.021, 0.2, 4, 8), M.green, a, Y + (i % 2) * 0.012, b, HALF, 0, 0.1 * (i % 3)); // きゅうり
        if (kind === 2) { put(new THREE.SphereGeometry(0.05, 12, 8).scale(0.8, 1.3, 0.8), eggplant, a, Y, b, HALF - 0.3, i * 0.4, 0); cyl(0.02, 0.026, 0.025, M.green, a, Y + 0.02, b + 0.065, HALF - 0.3, 0, 0, 6); } // なす
        if (kind === 3) put(new THREE.DodecahedronGeometry(0.05, 1).scale(1.1, 0.8, 0.9), potato, a, Y, b, 0, i, 0); // じゃがいも
        if (kind === 4 && i < 3) { put(new THREE.ConeGeometry(0.032, 0.24, 10), M.orange, a, Y, z + 0.02, HALF, 0, 0); for (let k = 0; k < 4; k++) cyl(0.004, 0.004, 0.16, M.green, a + (k - 1.5) * 0.012, Y, z - 0.15, HALF, (k - 1.5) * 0.12, 0, 4); } // にんじん
      }
    };
    for (let i = 0; i < 4; i++) tray(-0.75 + i * 0.5, g + 0.64, 0.28, (i + n) % 5);
    for (let i = 0; i < 3; i++) tray(-0.6 + i * 0.6, g + 1.14, -0.28, (i + n + 2) % 5);
    for (const [k, t] of [[-0.75, '100円'], [-0.25, '150円'], [0.25, '100円'], [0.75, '120円']]) {
      box(0.2, 0.11, 0.008, M.white, k, g + 0.6, 0.545);
      plane(0.19, 0.1, sign(`yasai${t}`, 0.19, 0.1, (c, w, h) => { c.fillStyle = '#fbf6e4'; c.fillRect(0, 0, w, h); text(c, t, w / 2, h / 2, 150, '#c0281c'); }), k, g + 0.6, 0.55);
    }
    round(0.2, 0.22, 0.16, 0.012, M.paintRed, 0.86, g + 1.28, 0.1);
    box(0.08, 0.008, 0.02, M.black, 0.86, g + 1.392, 0.1);
    box(0.03, 0.54, 0.03, hinoki, 0.86, g + 0.9, 0.1);
    box(0.2, 0.02, 0.2, hinoki, 0.86, g + 1.165, 0.1);
    plane(0.16, 0.12, sign('kane', 0.16, 0.12, (c, w, h) => { c.fillStyle = '#f6f0dc'; c.fillRect(0, 0, w, h); text(c, '料金箱', w / 2, h / 2, 140); }), 0.86, g + 1.28, 0.182);
    plane(1.5, 0.3, sign('mujin', 1.5, 0.3, (c, w, h) => { c.fillStyle = '#e8d6a8'; c.fillRect(0, 0, w, h); text(c, 'とれたて野菜 無人販売', w / 2, h / 2, 44, '#2c5a22'); }), 0, g + 1.75, -0.49);
    wall(p, 1.1, 0.55);
    talk(1.2, 1.4, '野菜を買う', { item: 'トマト', say: '料金箱に100円。ちゃりん' });
  });

  // ---- 火の見櫓 ----
  let towers = 0;
  set([[18, 104], [-56, 104], [-20, 118]], 1.5, (p) => {
    if (towers++) return;
    const H = 8.4, half = (y) => 1 - (y / H) * 0.52, legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]], steel = M.rust, bell = tone(0x4c5a4e);
    for (const [a, b] of legs) { box(0.5, 0.6, 0.5, M.concrete, a, lay(a, b) - 0.15, b); bar([a, lay(a, b), b], [a * half(H), H, b * half(H)], 0.05, steel, 6); }
    for (let k = 0; k < 6; k++) {
      const y0 = 0.5 + k * 1.28, y1 = y0 + 1.28, r0 = half(y0), r1 = half(y1);
      for (let i = 0; i < 4; i++) {
        const [a, b] = legs[i], [c, d] = legs[(i + 1) % 4], rm = (r0 + r1) / 4;
        bar([a * r0, y0, b * r0], [c * r0, y0, d * r0], 0.028, steel, 5);
        if (k === 5 || (k < 2 && i === 2)) continue;
        bar([a * r0, y0, b * r0], [c * r1, y1, d * r1], 0.014, steel, 5);
        bar([c * r0, y0, d * r0], [a * r1, y1, b * r1], 0.014, steel, 5);
        put(new THREE.TorusGeometry(0.07, 0.012, 5, 12), steel, (a + c) * rm, (y0 + y1) / 2, (b + d) * rm, 0, i % 2 ? HALF : 0);
      }
    }
    for (const e of [-0.2, 0.2]) bar([e, 0.1, 1.06], [e, 7.2, 0.62], 0.02, steel, 6);
    for (let y = 0.4; y < 7.1; y += 0.32) { const z = 1.06 - ((y - 0.1) / 7.1) * 0.44; bar([-0.2, y, z], [0.2, y, z], 0.012, steel, 5); }
    cyl(0.95, 0.95, 0.06, steel, 0, 6.95, 0, 0, 0, 0, 8);
    for (const y of [7.3, 7.75]) put(new THREE.TorusGeometry(0.93, 0.02, 6, 24), steel, 0, y, 0, HALF);
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; cyl(0.012, 0.012, 0.8, steel, Math.cos(a) * 0.93, 7.36, Math.sin(a) * 0.93, 0, 0, 0, 5); }
    put(new THREE.ConeGeometry(1.15, 0.75, 8, 3), M.tin, 0, 8.72, 0);
    cyl(0.02, 0.03, 0.8, steel, 0, 9.4, 0);
    ball(0.06, steel, 0, 9.82, 0);
    cyl(0.1, 0.17, 0.34, bell, 0, 7.95, 0, 0, 0, 0, 16); // 半鐘と木づち
    put(new THREE.SphereGeometry(0.1, 14, 8, 0, 7, 0, HALF), bell, 0, 8.12, 0);
    cyl(0.008, 0.008, 0.2, M.black, 0, 8.28, 0);
    cyl(0.018, 0.018, 0.4, hinoki, 0.3, 7.75, 0.1, 0.3, 0, 0.2, 7);
    put(new THREE.CylinderGeometry(0.26, 0.08, 0.4, 14, 1, true), M.paintSilver, -0.6, 7.95, 0.75, HALF); // 放送のスピーカー
    box(1.1, 0.28, 0.03, M.paintRed, 0, 2.2, 1);
    plane(1.06, 0.24, sign('shobo', 1.06, 0.24, (c, w, h) => { c.fillStyle = '#b5281e'; c.fillRect(0, 0, w, h); text(c, '花灯り村消防団 第一分団', w / 2, h / 2, 40, '#fff'); }), 0, 2.2, 1.018);
    wall(p, 1.2, 1.2);
  });

  // ---- 飛び出し注意の看板と速度の標識 ----
  set([[-3, 150], [-86, 264], [32, 178], [-112, 146]], 0.4, () => {
    const g = lay(0, 0), s = new THREE.Shape(), skin = tone(0xf0c8a0); // 走る子どもの形の板
    box(0.5, 0.12, 0.3, M.concrete, 0, g + 0.05, 0);
    [[-0.1, 0], [0.02, 0], [0.06, 0.28], [0.2, 0.1], [0.3, 0.16], [0.17, 0.42], [0.16, 0.62], [0.33, 0.52], [0.37, 0.6], [0.18, 0.76], [-0.12, 0.76], [-0.34, 0.6], [-0.3, 0.52], [-0.13, 0.6], [-0.13, 0.4], [-0.32, 0.2], [-0.24, 0.12], [-0.06, 0.28]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    put(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false }), M.red, 0, g + 0.1, 0);
    put(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 24), skin, 0.02, g + 0.99, 0.01, HALF);
    box(0.33, 0.12, 0.026, M.yellow, 0.02, g + 1.1, 0.01);
    box(0.44, 0.03, 0.028, M.yellow, 0.06, g + 1.04, 0.01);
    for (const e of [-0.05, 0.07]) ball(0.015, M.black, 0.02 + e, g + 0.98, 0.022, 8);
    box(0.07, 0.012, 0.004, M.black, 0.03, g + 0.92, 0.022);
    plane(0.24, 0.13, sign('tobidashi', 0.24, 0.13, (c, w, h) => { c.fillStyle = '#f7f4e8'; c.fillRect(0, 0, w, h); text(c, '飛び出し', w / 2, h * 0.3, 96, '#c0241c'); text(c, '注意', w / 2, h * 0.7, 110, '#c0241c'); }), 0.02, g + 0.64, 0.024);
  });
  set([[-34, 109], [60, 109], [-120, 108], [-40, 272], [110, 124]], 0.35, (p, n) => {
    const g = lay(0, 0);
    cyl(0.032, 0.032, 2.8, galv, 0, g + 1.3, 0, 0, 0, 0, 10);
    cyl(0.31, 0.31, 0.02, galv, 0, g + 2.35, 0.04, HALF, 0, 0, 30);
    put(new THREE.CircleGeometry(0.3, 32), sign('limit40', 1, 1, (c, w) => {
      c.fillStyle = '#c3241c'; c.fillRect(0, 0, w, w);
      c.fillStyle = '#f6f6f2'; c.beginPath(); c.arc(w / 2, w / 2, w * 0.38, 0, 7); c.fill();
      text(c, '40', w / 2, w * 0.52, 250, '#1f3f8f');
    }), 0, g + 2.35, 0.053);
    for (const y of [2.2, 2.5]) box(0.1, 0.03, 0.06, galv, 0, g + y, 0.01);
    if (n % 2 === 0) {
      box(0.5, 0.16, 0.012, galv, 0, g + 1.92, 0.04);
      plane(0.48, 0.14, sign('kuiki', 0.48, 0.14, (c, w, h) => { c.fillStyle = '#f6f6f2'; c.fillRect(0, 0, w, h); text(c, 'ここから', w / 2, h / 2, 100); }), 0, g + 1.92, 0.047);
    }
    obstacles.push({ x: p.x, z: p.z, r: 0.12 });
  });

  // ---- 道路標識 ----
  createRoadSigns(kit, props, (x, z, r) => {
    if (nearestRoad(x, z).edge < r + 0.35 || onCorner(x, z, 0.35) || plaza(x, z) || inSchool(x, z, 0) || paddyAt(x, z, 0.2) || blocked(x, z, r)) return false;
    if (obstacles.some((o) => touches(o, x, z, r)) || taken.some((o) => touches(o, x, z, r + 0.5)) || doors.some((o) => Math.hypot(x - o.x, z - o.z) < 2.2)) return false;
    taken.push({ x, z, r: r + 0.2 });
    return true;
  });

  // ---- 道祖神と庚申塔 ----
  set([[-30, 142], [10, 8], [-118, 150]], 0.9, () => {
    const carve = (key, lines) => sign(key, 0.5, 0.9, (g, w, h) => {
      g.fillStyle = '#85816f'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { const v = 96 + ((i * 31) % 60); g.fillStyle = i % 9 ? `rgba(${v},${v},${v - 16},.55)` : 'rgba(96,118,60,.5)'; g.fillRect((i * 7919) % w, (i * 5171) % h, 5, 4); }
      lines.forEach((t, i) => text(g, t, w / 2, h * ((i + 0.6) / (lines.length + 0.2)), 200, '#2f2d26'));
    }, { glow: 0.01, night: 0.04 });
    [['dosojin', ['道', '祖', '神'], -0.45, 1], ['koshin', ['庚', '申', '塔'], 0.4, 0.8]].forEach(([key, lines, x, k], i) => {
      const g = lay(x, 0), geo = new THREE.SphereGeometry(0.5, 16, 12).scale(0.72 * k, 1.1 * k, 0.3), q = geo.attributes.position;
      for (let j = 0; j < q.count; j++) { const r = 0.94 + 0.08 * Math.sin(q.getX(j) * 9 + q.getY(j) * 7 + i * 3); q.setXYZ(j, q.getX(j) * r, q.getY(j) * r, q.getZ(j) * r); }
      geo.computeVertexNormals();
      box(0.9 * k, 0.4, 0.6, M.stone, x, g, 0, 0, i * 0.2, 0);
      put(geo, M.stone, x, g + 0.2 + 0.5 * k, 0);
      put(new THREE.PlaneGeometry(0.34 * k, 0.62 * k), carve(key, lines), x, g + 0.24 + 0.5 * k, 0.158);
      const c = world(x, 0);
      obstacles.push({ x: c.x, z: c.z, r: 0.42 * k });
    });
    const g = lay(0, 0.45);
    for (const x of [-0.16, 0.12]) { // お供えの花
      cyl(0.04, 0.034, 0.16, M.paintWhite, x, g + 0.07, 0.45, 0, 0, 0, 12);
      for (let k = 0; k < 3; k++) { cyl(0.004, 0.004, 0.2, M.green, x + (k - 1) * 0.02, g + 0.24, 0.45, 0, 0, (1 - k) * 0.2, 4); ball(0.026, [M.yellow, M.white, M.red][k], x + (k - 1) * 0.045, g + 0.34, 0.45, 8); }
    }
    cyl(0.035, 0.028, 0.05, M.paintWhite, -0.02, g + 0.02, 0.5, 0, 0, 0, 12);
  });

  // ---- 反射板つきのポール ----
  const disc = (r, d, y, z) => new THREE.CylinderGeometry(r, r, d, 18).rotateX(HALF).translate(0, y, z);
  const reflector = () => bake([[new THREE.CylinderGeometry(0.03, 0.03, 0.9, 10).translate(0, 0.4, 0), 0xe8e6de], [disc(0.05, 0.03, 0.78, 0.03), 0xe07a1c], [disc(0.05, 0.03, 0.78, -0.03), 0xd8d8d0], [new THREE.CylinderGeometry(0.032, 0.032, 0.08, 10).translate(0, 0.62, 0), 0xc23a2a]]);
  for (const road of ROADS.filter((r) => r.type === 'main' || r === ROADS.at(-1))) {
    const off = ROAD_WIDTH[road.type] / 2 + 0.75;
    along(road, 8, 16, 4, (cx, cz, dx, dz) => {
      for (const side of [-1, 1]) {
        const x = cx - dz * off * side, z = cz + dx * off * side;
        if (Math.abs(x) > 140 || nearestRoad(x, z).edge < 0.6 || onCorner(x, z, 0.4) || blocked(x, z, 0.3) || obstacles.some((o) => touches(o, x, z, 0.4)) || doors.some((o) => Math.hypot(x - o.x, z - o.z) < 3)) continue;
        at(x, z, Math.atan2(dx, dz));
        repeat('reflector', reflector, M.flat, 70, 0, 0, 0, 1, 0);
        obstacles.push({ x, z, r: 0.08 });
      }
    });
  }

  // ---- 側溝のふた ----
  // コンクリートの部分。3種類作り、しみの出方を変える
  const slab = (covered, k) => {
    const g = mergeGeometries([...(covered ? [cube(0.585, 0.09, 0.34, 0, 0, 0)] : []), ...[0.2, -0.2].map((z) => cube(0.6, 0.1, 0.05, 0, 0.004, z))].map((x) => x.toNonIndexed()));
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, (p.getX(i) + p.getY(i)) / 2.2 + k * 0.31, p.getZ(i) / 2.2 + k * 0.23);
    g.setAttribute('lift', new THREE.BufferAttribute(new Float32Array(p.count).fill(0.6), 1));
    return g;
  };
  const holes = () => bake([0.152, -0.152].map((z) => [cube(0.11, 0.004, 0.03, 0, 0.0455, z), 0x1c1b19]));
  // 鉄のグレーチング: 下には水と泥、たまった落ち葉が見える。格子はさびた鉄色
  const grate = () => bake([
    [cube(0.585, 0.02, 0.34, 0, -0.06, 0), 0x1a1712], // 溝の底の泥水
    ...[[-0.18, 0.05, 0x5a4326], [0.09, -0.08, 0x6b5530], [0.2, 0.1, 0x4a3a22], [-0.05, -0.02, 0x3d4a24]].map(([x, z, c]) => [cube(0.09, 0.006, 0.06, x, -0.045, z), c]), // 落ち葉
    ...Array.from({ length: 11 }, (_, i) => [cube(0.012, 0.03, 0.34, -0.275 + i * 0.055, 0.03, 0), i % 3 ? 0x5e5a54 : 0x6b5444]),
    ...[-0.16, 0, 0.16].map((z) => [cube(0.585, 0.022, 0.012, 0, 0.032, z), 0x5e5a54]),
  ]);
  for (const road of ROADS) {
    if (road.type === 'dirt') continue;
    const off = ROAD_WIDTH[road.type] / 2 + 0.25;
    for (const side of road.type === 'main' ? [-1, 1] : [1]) {
      let n = 0;
      along(road, 0.3, 0.602, 0, (cx, cz, dx, dz) => {
        const x = cx - dz * off * side, z = cz + dx * off * side;
        n++;
        if (nearestRoad(x, z).edge < 0.2 || onCorner(x, z, 0.35) || Math.abs(z - RAIL_Z) < 7 || plaza(x, z) || Math.abs(x) > 144 || blocked(x, z, 0.2)) return;
        if (Math.abs(height(x - dz * 0.4, z + dx * 0.4) - height(x + dz * 0.4, z - dx * 0.4)) > 0.3) return;
        onSlope(x, z, Math.atan2(-dz, dx), 0.6, 0.4);
        const open = n % 14 === 0, k = (n * 7) % 3, y = 0.035 + (n % 5) * 0.002;
        repeat(open ? 'grate' : 'holes', open ? grate : holes, M.flat, 24, 0, y, 0, 1, 0, { cast: false });
        repeat(open ? 'drain' : `lid${k}`, () => slab(!open, k), M.concrete, 55, 0, y, 0, 1, 0, { cast: false });
      });
    }
  }

  // ---- マンホールのふた、仕切弁 ----
  const cover = sign('manhole', 1, 1, (g, w) => {
    g.fillStyle = '#3c3a37'; g.fillRect(0, 0, w, w);
    g.translate(w / 2, w / 2);
    g.strokeStyle = '#6d6a64'; g.lineWidth = 9;
    for (const r of [0.48, 0.43, 0.2]) { g.beginPath(); g.arc(0, 0, w * r, 0, 7); g.stroke(); }
    for (let i = 0; i < 24; i++) { // 稲穂の模様
      g.save(); g.rotate((i / 24) * Math.PI * 2);
      g.fillStyle = i % 2 ? '#7a766e' : '#5d5a54';
      g.beginPath(); g.ellipse(0, -w * 0.36, 9, 25, 0.3, 0, 7); g.fill();
      g.beginPath(); g.ellipse(0, -w * 0.27, 6, 14, -0.3, 0, 7); g.fill();
      g.restore();
    }
    g.fillStyle = g.strokeStyle = '#85817a'; // まん中の花火
    g.lineCap = 'round';
    for (const [n, from, to, dot] of [[16, 0.085, 0.16, 6], [10, 0.03, 0.07, 4]]) for (let i = 0; i < n; i++) {
      const a = ((i + (n === 10 ? 0.5 : 0)) / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), far = to * (n === 16 && i % 2 ? 0.86 : 1);
      g.lineWidth = 5; g.beginPath(); g.moveTo(c * w * from, s * w * from); g.lineTo(c * w * far, s * w * far); g.stroke();
      g.beginPath(); g.arc(c * w * (far + 0.016), s * w * (far + 0.016), dot, 0, 7); g.fill();
    }
    g.beginPath(); g.arc(0, 0, w * 0.015, 0, 7); g.fill();
    g.setTransform(1, 0, 0, 1, 0, 0);
    text(g, 'おすい', w / 2, w * 0.74, 34, '#8b877f');
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${90 + (i % 60)},${60 + (i % 30)},40,.16)`; g.beginPath(); g.arc((i * 7919) % w, (i * 3571) % w, 2 + (i % 5), 0, 7); g.fill(); }
  }, { glow: 0.01, night: 0.04 });
  const valve = sign('valve', 1, 1, (g, w) => {
    g.fillStyle = '#3a4650'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#6a7882'; g.lineWidth = 22; g.beginPath(); g.arc(w / 2, w / 2, w * 0.43, 0, 7); g.stroke();
    text(g, '仕切弁', w / 2, w / 2, 130, '#8c99a2');
  }, { glow: 0.01, night: 0.04 });
  // 鋳物のふた: 模様が浮き出ていて、車にふまれた所は金属が光る
  for (const m of [cover, valve]) { m.roughness = 0.55; m.metalness = 0.55; m.color.set(0x8c8a86); m.envMapIntensity = 0.7; m.bumpMap = m.map; m.bumpScale = 3; }
  const iron = tone(0x4a4845);
  // ふたのまわりの、あとから埋め直した黒いアスファルト
  const patch = new THREE.MeshStandardMaterial({ color: 0x3d3c39, roughness: 0.95, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const road of ROADS) {
    if (road.type === 'dirt') continue;
    const main = road.type === 'main', side = main ? 1.5 : 0.35, top = main ? 0.118 : 0.098;
    along(road, 11, 38, 3, (cx, cz, dx, dz) => {
      const x = cx - dz * side, z = cz + dx * side;
      if (Math.abs(z - RAIL_Z) < 8 || plaza(x, z)) return;
      onSlope(x, z, Math.atan2(-dz, dx), 0.7, 0.7);
      put(new THREE.RingGeometry(0.34, 0.47, 30), patch, 0, top - 0.012, 0, -HALF);
      cyl(0.345, 0.345, 0.05, iron, 0, top - 0.03, 0, 0, 0, 0, 30);
      put(new THREE.CircleGeometry(0.325, 32), cover, 0, top, 0, -HALF);
      onSlope(x + dx * 1.7, z + dz * 1.7, Math.atan2(-dz, dx), 0.3, 0.3);
      put(new THREE.CircleGeometry(0.11, 20), valve, 0, top, 0, -HALF);
    });
  }

  // ---- 店の横と裏 ----
  const flyer = (key, lines, bg, ink) => sign(`side-${key}`, 0.6, 0.85, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = ink; g.lineWidth = 12; g.strokeRect(20, 20, w - 40, h - 40);
    lines.forEach((t, i) => text(g, t, w / 2, h * ((i + 0.7) / (lines.length + 0.4)), Math.min(150, (w * 0.82) / t.length), ink));
    for (let i = 0; i < 50; i++) { // さび
      g.fillStyle = `rgba(110,60,25,${0.1 + (i % 5) * 0.08})`;
      g.beginPath(); g.ellipse((i * 797) % w, i % 2 ? (i * 13) % 30 : h - ((i * 17) % 40), 4 + (i % 9), 8 + (i % 13), 0, 0, 7); g.fill();
    }
  });
  const ADS = [['beer', ['冷えた', 'ビール'], '#e8dcae', '#8c2418'], ['soy', ['丸大豆', 'しょうゆ'], '#24407a', '#f2e8cc'], ['medicine', ['かぜに', '赤玉', '丸薬'], '#b8341f', '#f6ead0'], ['seed', ['たね', '苗もの'], '#2e6a38', '#f3ecc8'], ['milk', ['毎朝の', '牛乳'], '#eef0ea', '#1f5a9a']];
  LOTS.filter((l) => l.built && l.kind === 'shop').forEach((l, n) => {
    at(l.x, l.z, l.turn);
    const free = (x, z, r) => { const p = world(x, z); return nearestRoad(p.x, p.z).edge > r; };
    for (const s of [-1, 1]) {
      const X = s * 3.81;
      // 換気フード、配管と箱、床下の通気口
      box(0.22, 0.34, 0.4, galv, X + s * 0.1, 2.35, 1.5);
      box(0.24, 0.02, 0.44, galv, X + s * 0.12, 2.53, 1.5, 0, 0, -s * 0.15);
      for (let k = 0; k < 4; k++) box(0.01, 0.025, 0.36, M.black, X + s * 0.215, 2.24 + k * 0.06, 1.5);
      cyl(0.02, 0.02, 2.75, M.white, X + s * 0.03, 1.4, 2.5);
      for (const y of [0.5, 1.4, 2.3]) box(0.03, 0.03, 0.08, galv, X + s * 0.02, y, 2.5);
      box(0.1, 0.24, 0.18, M.white, X + s * 0.05, 1.35, 2.5);
      box(0.012, 0.16, 0.11, galv, X + s * 0.105, 1.35, 2.5);
      for (const z of [-2.2, 0.5]) {
        box(0.03, 0.16, 0.34, M.dark, X + s * 0.005, 0.22, z);
        for (let k = 0; k < 6; k++) box(0.015, 0.15, 0.012, galv, X + s * 0.025, 0.22, z - 0.13 + k * 0.052);
      }
      // 色あせたホーロー看板
      box(0.012, 0.87, 0.62, galv, X + s * 0.018, 1.7, 0.85);
      plane(0.6, 0.85, flyer(...ADS[(n * 2 + (s > 0 ? 1 : 0)) % 5]), X + s * 0.026, 1.7, 0.85, 0, s * HALF, 0);
    }
    const S = n % 2 ? 1 : -1, bx = S * 4.1; // 道に出る所には置かない
    if (free(bx + S * 0.4, -2, 0.6)) {
      for (let i = 0; i < 5; i++) { // 空きびんのケース
        const z = -2.5 + (i % 3) * 0.5, y0 = lay(bx, z) + 0.14 + Math.floor(i / 3) * 0.27, c = [crate, M.yellow, M.blue][(i + n) % 3];
        for (const e of [-1, 1]) { box(0.36, 0.26, 0.018, c, bx, y0, z + e * 0.22); box(0.018, 0.26, 0.45, c, bx + e * 0.18, y0, z); }
        box(0.36, 0.015, 0.45, c, bx, y0 - 0.12, z);
        for (let k = 0; k < 12; k++) {
          if ((k + i) % 4 === 0) continue;
          const px = bx - 0.12 + (k % 3) * 0.12, pz = z - 0.16 + Math.floor(k / 3) * 0.107;
          cyl(0.03, 0.03, 0.2, bottle, px, y0 - 0.01, pz, 0, 0, 0, 8);
          if (i >= 2) cyl(0.011, 0.018, 0.09, bottle, px, y0 + 0.13, pz, 0, 0, 0, 7);
        }
      }
      const p = world(bx, -2);
      solid(p.x, p.z, l.turn, 0.4, 1.5);
    }
    if (free(-S * 4.5, -1.8, 0.6)) { // 水道とホース、ポリバケツ
      const x = -S * 4.08, y = lay(x, -2.3), y2 = lay(-S * 4.2, -1);
      box(0.12, 0.95, 0.12, galv, x, y + 0.36, -2.3);
      cyl(0.013, 0.013, 0.12, M.metal, x, y + 0.7, -2.2, HALF);
      cyl(0.012, 0.012, 0.06, M.metal, x, y + 0.67, -2.15);
      box(0.05, 0.012, 0.012, M.blue, x, y + 0.76, -2.2);
      for (let k = 0; k < 5; k++) put(new THREE.TorusGeometry(0.15 + (k % 2) * 0.014, 0.011, 6, 26), M.green, x - S * 0.03, lay(x, -1.9) + 0.03 + k * 0.021, -1.9, HALF);
      cyl(0.24, 0.19, 0.55, M.blue, -S * 4.2, y2 + 0.28, -1, 0, 0, 0, 18);
      cyl(0.255, 0.255, 0.05, M.blue, -S * 4.2, y2 + 0.57, -1, 0, 0, 0, 18);
      box(0.14, 0.03, 0.03, M.blue, -S * 4.2, y2 + 0.61, -1);
    }
  });

  createGrounds(kit, props, living, spots, { tone, bar, hinoki, galv });
}
