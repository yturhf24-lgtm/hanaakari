// 動物: 背骨に沿って太さを変えた、つぎ目のない体。毛の色は場所ごとに塗り分ける。前は +z 向き
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture, noise } from './terrain.js';

let coat = null;
function material() {
  if (coat) return coat;
  const map = canvasTexture(256, (g, s) => {
    g.fillStyle = '#d8d8d8';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 9000; i++) {
      const v = 165 + Math.random() * 90, x = Math.random() * s, y = Math.random() * s;
      g.strokeStyle = `rgb(${v},${v},${v})`;
      g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 3, y + 5 + Math.random() * 9); g.stroke();
    }
  });
  coat = new THREE.MeshStandardMaterial({ vertexColors: true, map, bumpMap: map, bumpScale: 1.4, roughness: 0.85 });
  return coat;
}

const shade = new THREE.Color();
function tint(geo, color) {
  const p = geo.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    shade.set(typeof color === 'function' ? color(x, y, z) : color).multiplyScalar(0.86 + noise(x * 31 + y * 17, z * 29 + y * 11) * 0.28);
    shade.toArray(c, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}
// points: [x, y, z, 横の半径, 縦の半径]。なめらかにつないだ筒にする
function tube(points, color, seg = 14, sub = 4, upright = 0) { // upright: 急な曲がりで輪が重ならないよう、輪切りを立てる
  const rings = [];
  const at = (i) => points[Math.max(0, Math.min(points.length - 1, i))];
  for (let i = 0; i < points.length - 1; i++) {
    for (let k = 0; k < sub + (i === points.length - 2 ? 1 : 0); k++) {
      const t = k / sub, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      rings.push(b.map((_, n) => {
        const v = 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t);
        return n > 2 ? Math.max(0.0005, v) : v;
      }));
    }
  }
  const pos = [], uv = [], index = [];
  const T = new THREE.Vector3(), side = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3();
  let along = 0;
  rings.forEach((r, i) => {
    const p = rings[Math.max(0, i - 1)], q = rings[Math.min(rings.length - 1, i + 1)];
    T.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize();
    if (upright) { T.z += upright; T.normalize(); }
    side.set(1, 0, 0).addScaledVector(T, -T.x).normalize();
    up.crossVectors(T, side).normalize();
    if (i) along += Math.hypot(r[0] - rings[i - 1][0], r[1] - rings[i - 1][1], r[2] - rings[i - 1][2]);
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2, c = Math.cos(a) * r[3], s = Math.sin(a) * r[4];
      pos.push(r[0] + side.x * c + up.x * s, r[1] + side.y * c + up.y * s, r[2] + side.z * c + up.z * s);
      uv.push((j / seg) * 2, along * 2.2);
      if (i < rings.length - 1 && j < seg) {
        const k = i * (seg + 1) + j;
        index.push(k, k + 1, k + seg + 1, k + 1, k + seg + 2, k + seg + 1);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  // 裏返しなら直す
  const n = g.attributes.normal, mid = Math.floor(rings.length / 2);
  let sum = 0;
  for (let j = 0; j < seg; j++) {
    const k = mid * (seg + 1) + j;
    sum += n.getX(k) * (pos[k * 3] - rings[mid][0]) + n.getY(k) * (pos[k * 3 + 1] - rings[mid][1]) + n.getZ(k) * (pos[k * 3 + 2] - rings[mid][2]);
  }
  if (sum < 0) {
    for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
    g.setIndex(index);
    g.computeVertexNormals();
  }
  // 筒の合わせ目の影を消す
  for (let i = 0; i < rings.length; i++) {
    const a = i * (seg + 1), b = a + seg, v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    g.attributes.normal.setXYZ(a, v.x, v.y, v.z);
    g.attributes.normal.setXYZ(b, v.x, v.y, v.z);
  }
  return tint(g.toNonIndexed(), color);
}
function lump(x, y, z, sx, sy, sz, color, rz = 0, rx = 0) {
  const g = new THREE.SphereGeometry(1, 12, 9).scale(sx, sy, sz).rotateX(rx).rotateZ(rz).translate(x, y, z);
  return tint(g.toNonIndexed(), color);
}
function spike(x, y, z, r, h, color, rx, rz = 0, flat = 1) {
  const g = new THREE.ConeGeometry(r, h, 10).scale(1, 1, flat).rotateX(rx).rotateZ(rz).translate(x, y, z);
  return tint(g.toNonIndexed(), color);
}
// 体と脚を作る。脚は付け根から振れるよう別にする
function assemble(group, body, legs, size) {
  const add = (parts, parent) => {
    const mesh = new THREE.Mesh(mergeGeometries(parts), material());
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const inner = new THREE.Group();
  inner.scale.setScalar(size);
  add(body, inner);
  group.userData.legs = legs.map(({ parts, pivot, phase }) => {
    for (const g of parts) g.translate(0, -pivot[0], -pivot[1]);
    const mesh = add(parts, inner);
    mesh.position.set(0, pivot[0], pivot[1]);
    mesh.userData.phase = phase;
    return mesh;
  });
  group.add(inner);
}

// 四つ足。肩の高さを 1 として作る
export function quadruped(group, { size, color, body = 1, head = 1, snout = 1, ear = [0.06, 0.16, 0.25], tail, leg = 1, neck = 1, muzzle = 1, drop = 0, deep = 1, eye, noseColor = 0x1a1414, extra }) {
  const b = body, h = head, z = snout;
  const nose = 1.02 + 0.2 * z, low = 1.125 - drop * 1.25; // 鼻先の位置と高さ
  const parts = [
    tube([[0, 0.93, -0.76, 0.03, 0.03], [0, 0.87, -0.66, 0.13 * b, 0.15 * b], [0, 0.84, -0.44, 0.18 * b, 0.21 * b], [0, 0.82, -0.12, 0.165 * b * deep, 0.19 * b * deep], [0, 0.78, 0.18, 0.185 * b, 0.225 * b], [0, 0.79, 0.38, 0.18 * b, 0.24 * b], [0, 0.9 - drop * 0.35, 0.54, 0.13 * b, 0.18 * b],
      [0, 1.04 - drop * 0.75, 0.66, 0.1 * h * neck, 0.13 * h * neck], [0, 1.16 - drop, 0.76, 0.115 * h * (neck + 1) / 2, 0.12 * h * (neck + 1) / 2], [0, 1.2 - drop, 0.87, 0.13 * h, 0.125 * h], [0, 1.18 - drop * 1.06, 0.98, 0.105 * h, 0.095 * h * (muzzle + 1) / 2], [0, low + 0.015, 1.02 + 0.07 * z, 0.068 * h * muzzle, 0.06 * h * muzzle], [0, low, nose - 0.04, 0.054 * h * muzzle, 0.048 * h * muzzle], [0, low, nose, 0.03 * h * muzzle, 0.028 * h * muzzle], [0, low, nose + 0.012, 0.001, 0.001]], color, 18, 4, 1),
    tube(tail, color, 8, 4),
    lump(0, low + 0.02, nose + 0.004, 0.026 * h * muzzle, 0.02 * h, 0.016, noseColor),
  ];
  for (const e of [-1, 1]) {
    parts.push(
      
      ...(eye ? [lump(e * 0.07 * h, 1.205 - drop, 1.036, 0.026 * h, 0.026 * h, 0.018 * h, eye), lump(e * 0.074 * h, 1.205 - drop, 1.052, 0.009 * h, 0.021 * h, 0.011 * h, 0x060606)] : [lump(e * 0.088 * h, 1.222 - drop, 0.965, 0.018 * h, 0.021 * h, 0.02 * h, 0x0e0a08), lump(e * 0.1 * h, 1.231 - drop, 0.976, 0.005 * h, 0.005 * h, 0.004, 0xffffff)]),
      spike(e * (0.085 + ear[2] * 0.05) * h, 1.3 - drop + ear[1] * 0.3 - (ear[2] > 1 ? 0.13 : 0), 0.85, ear[0] * h, ear[1] * h, color, -0.12, -e * ear[2], 0.4),
    );
  }
  if (extra) parts.push(...extra({ lump, spike, tube }));
  const l = leg, legs = [];
  for (const e of [-1, 1]) {
    legs.push({
      pivot: [0.72, 0.4], phase: e > 0 ? 0 : Math.PI,
      parts: [tube([[e * 0.09 * b, 0.8, 0.4, 0.02, 0.03], [e * 0.1 * b, 0.7, 0.4, 0.065 * l, 0.1 * l], [e * 0.1 * b, 0.5, 0.41, 0.05 * l, 0.06 * l], [e * 0.1 * b, 0.28, 0.4, 0.036 * l, 0.04 * l], [e * 0.1 * b, 0.1, 0.41, 0.034 * l, 0.036 * l], [e * 0.1 * b, 0.035, 0.45, 0.046 * l, 0.034 * l], [e * 0.1 * b, 0.026, 0.51, 0.03 * l, 0.02 * l], [e * 0.1 * b, 0.02, 0.525, 0.001, 0.001]], color, 10, 3)],
    }, {
      pivot: [0.74, -0.42], phase: e > 0 ? Math.PI : 0,
      parts: [tube([[e * 0.09 * b, 0.88, -0.44, 0.02, 0.04], [e * 0.1 * b, 0.74, -0.42, 0.085 * l, 0.15 * l], [e * 0.11 * b, 0.53, -0.37, 0.06 * l, 0.095 * l], [e * 0.11 * b, 0.33, -0.48, 0.036 * l, 0.045 * l], [e * 0.11 * b, 0.11, -0.46, 0.033 * l, 0.036 * l], [e * 0.11 * b, 0.035, -0.42, 0.046 * l, 0.034 * l], [e * 0.11 * b, 0.026, -0.36, 0.03 * l, 0.02 * l], [e * 0.11 * b, 0.02, -0.345, 0.001, 0.001]], color, 10, 3)],
    });
  }
  assemble(group, parts, legs, size);
}

export function dog(group, main, pale, size = 0.46) {
  quadruped(group, {
    size, ear: [0.07, 0.11, 0.2], body: 1.2, head: 1.2, snout: 0.75, leg: 1.3, neck: 1.25, drop: 0.06,
    color: (x, y, z) => (y < 0.2 || (z > 0.93 && y < 1.1) || (y < 0.72 && z > -0.5 && z < 0.5) || (z > 0.45 && y < 0.95) ? pale : main), // 口もと、胸、腹、足先は白っぽい
    tail: [[0, 0.9, -0.72, 0.05, 0.05], [0, 1.02, -0.84, 0.06, 0.06], [0, 1.17, -0.8, 0.07, 0.07], [0, 1.2, -0.65, 0.06, 0.06], [0, 1.12, -0.56, 0.002, 0.002]],
  });
}
export function cat(group, main, stripe, size = 0.27) {
  quadruped(group, {
    size, head: 1.45, snout: 0.35, body: 1.12, leg: 1.1, neck: 0.85, drop: 0.14, muzzle: 1.15, ear: [0.075, 0.12, 0.3], eye: 0x9aa83a,
    color: (x, y, z) => (y < 0.14 || (z > 1.0 && y < 0.985) || (z > 0.4 && y < 0.72) ? 0xf0e8dc : Math.sin(z * 26 + Math.sin(y * 9) * 1.2) > 0.35 && y > 0.5 ? stripe : main), // とら縞
    tail: [[0, 0.9, -0.72, 0.035, 0.035], [0, 0.92, -0.92, 0.04, 0.04], [0, 1.08, -1.12, 0.038, 0.038], [0, 1.34, -1.16, 0.034, 0.034], [0, 1.48, -1.08, 0.002, 0.002]],
  });
}
export function cow(group, size = 1.28) {
  const color = (x, y, z) => {
    if (z > 1.14) return 0xd9b8a8;
    if (y < 0.1) return 0x2a2422;
    return noise(z * 2.4 + 5.3, y * 2.1 + (x > 0 ? 3.7 : 0)) > 0.5 && y > 0.3 ? 0x1d1a1a : 0xe9e4da;
  };
  quadruped(group, {
    size, body: 1.5, deep: 1.12, head: 1.2, snout: 1.15, leg: 1.2, neck: 1.6, muzzle: 1.6, drop: 0.2, noseColor: 0xc9a294, ear: [0.07, 0.24, 1.75], color,
    tail: [[0, 0.98, -0.74, 0.03, 0.03], [0, 0.8, -0.82, 0.02, 0.02], [0, 0.5, -0.82, 0.018, 0.018], [0, 0.36, -0.82, 0.04, 0.04], [0, 0.22, -0.82, 0.002, 0.002]],
    extra: ({ lump, spike }) => [...[-1, 1].map((e) => lump(e * 0.042, 0.905, 1.243, 0.014, 0.011, 0.012, 0x3a2420)), lump(0, 0.5, -0.3, 0.11, 0.08, 0.13, 0xe0b0a4), spike(-0.1, 1.17, 0.84, 0.025, 0.14, 0xd8ccb0, 0, 0.5), spike(0.1, 1.17, 0.84, 0.025, 0.14, 0xd8ccb0, 0, -0.5)],
  });
}

// 鳥。legs が無ければ水に浮く
export function bird(group, kind) {
  if (kind === 'hen') {
    const body = (x, y, z) => (z < -0.17 ? 0x2c2018 : y > 0.34 && z > 0.06 ? 0xb8662c : noise(y * 60, z * 60) > 0.6 ? 0x8a4a22 : 0xa35a2a);
    const parts = [tube([[0, 0.4, -0.24, 0.01, 0.03], [0, 0.36, -0.17, 0.045, 0.07], [0, 0.28, -0.07, 0.09, 0.105], [0, 0.25, 0.04, 0.1, 0.115], [0, 0.28, 0.12, 0.078, 0.095], [0, 0.36, 0.155, 0.048, 0.055], [0, 0.43, 0.165, 0.036, 0.04], [0, 0.465, 0.18, 0.036, 0.034], [0, 0.465, 0.212, 0.016, 0.016], [0, 0.464, 0.218, 0.001, 0.001]], body, 16, 4),
      spike(0, 0.457, 0.235, 0.013, 0.05, 0xd8a03a, Math.PI / 2)];
    for (let i = 0; i < 4; i++) parts.push(lump(0, 0.502 + (i === 1 || i === 2 ? 0.01 : 0), 0.155 + i * 0.017, 0.006, 0.018, 0.012, 0xc8202a));
    for (let i = -2; i <= 2; i++) parts.push(lump(i * 0.014, 0.43 - Math.abs(i) * 0.012, -0.25, 0.008, 0.09, 0.035, 0x241a16, i * 0.16, -0.5)); // 尾羽
    for (const e of [-1, 1]) parts.push(lump(e * 0.094, 0.285, -0.02, 0.02, 0.07, 0.12, 0x8c4a20, 0, -0.15), lump(e * 0.012, 0.425, 0.208, 0.007, 0.02, 0.01, 0xc8202a), lump(e * 0.033, 0.472, 0.195, 0.006, 0.007, 0.006, 0x120c08));
    assemble(group, parts, [-1, 1].map((e) => ({
      pivot: [0.18, 0.02], phase: e > 0 ? 0 : Math.PI,
      parts: [tube([[e * 0.045, 0.2, 0.02, 0.03, 0.035], [e * 0.045, 0.14, 0.015, 0.016, 0.018], [e * 0.045, 0.08, 0, 0.008, 0.008], [e * 0.045, 0.012, 0.005, 0.008, 0.008]], (x, y) => (y > 0.13 ? 0x8a4a22 : 0xd09a3a), 8, 3),
        ...[-0.5, 0, 0.5].map((t) => tube([[e * 0.045, 0.01, 0, 0.006, 0.006], [e * 0.045 + t * 0.05, 0.007, 0.06, 0.002, 0.002]], 0xd09a3a, 5, 1))],
    })), 1.05);
    return;
  }
  if (kind === 'sparrow') {
    const c = (x, y, z) => (y > 0.135 && z > 0.02 ? 0x7a3e22 : y < 0.085 ? 0xd8cdb8 : z > 0.09 && y < 0.125 ? 0x241c18 : noise(z * 160, x * 160) > 0.5 ? 0x6a4628 : 0x94663c);
    const parts = [tube([[0, 0.115, -0.15, 0.012, 0.004], [0, 0.105, -0.075, 0.018, 0.01], [0, 0.098, -0.035, 0.042, 0.038], [0, 0.092, 0.01, 0.05, 0.048], [0, 0.11, 0.045, 0.042, 0.042], [0, 0.135, 0.062, 0.034, 0.034], [0, 0.145, 0.082, 0.026, 0.026], [0, 0.143, 0.1, 0.01, 0.01], [0, 0.142, 0.118, 0.001, 0.001]], c, 12, 4)];
    for (const e of [-1, 1]) parts.push(lump(e * 0.046, 0.1, -0.015, 0.01, 0.028, 0.055, 0x5e3d24, 0, 0.1), lump(e * 0.026, 0.142, 0.078, 0.008, 0.009, 0.01, 0xeee6d8), lump(e * 0.023, 0.15, 0.09, 0.004, 0.004, 0.004, 0x0c0808),
      tube([[e * 0.018, 0.06, 0.005, 0.004, 0.004], [e * 0.018, 0.005, 0.012, 0.003, 0.003]], 0xa87858, 5, 1));
    assemble(group, parts, [], 1.1);
    return;
  }
  // カモ
  const male = kind === 'male', baby = kind === 'baby';
  const c = (x, y, z) => {
    if (baby) return y > 0.2 || z < -0.12 ? 0x8a7030 : 0xe0c050;
    if (male) return y > 0.235 && z > 0.12 ? 0x14583a : y > 0.215 && z > 0.1 ? 0xf2eee2 : z > 0.14 ? 0x5c2f1e : z < -0.24 ? 0xe8e4da : noise(z * 90, y * 90) > 0.5 ? 0xa8a298 : 0x8c867c;
    return noise(z * 46, y * 46 + x * 20) > 0.5 ? 0x6b4a2c : 0xa5804e;
  };
  const parts = [tube([[0, 0.16, -0.36, 0.012, 0.006], [0, 0.125, -0.27, 0.07, 0.035], [0, 0.09, -0.14, 0.13, 0.09], [0, 0.08, 0.02, 0.15, 0.11], [0, 0.09, 0.14, 0.125, 0.1], [0, 0.15, 0.2, 0.07, 0.07], [0, 0.23, 0.205, 0.045, 0.05], [0, 0.3, 0.22, 0.054, 0.055], [0, 0.31, 0.265, 0.045, 0.044], [0, 0.295, 0.3, 0.026, 0.018], [0, 0.29, 0.345, 0.028, 0.009], [0, 0.289, 0.37, 0.018, 0.006], [0, 0.289, 0.375, 0.001, 0.001]],
    (x, y, z) => (z > 0.292 && y > 0.25 ? (baby ? 0x6a5030 : male ? 0xd8b428 : 0xb8742c) : c(x, y, z)), 16, 4)];
  for (const e of [-1, 1]) {
    parts.push(lump(e * 0.125, 0.125, -0.06, 0.035, 0.06, 0.17, baby ? 0xb89a40 : male ? 0x787268 : 0x5c4026, 0, 0.1), lump(e * 0.046, 0.325, 0.262, 0.007, 0.009, 0.008, 0x0c0a08));
    if (!baby) parts.push(lump(e * 0.155, 0.12, -0.13, 0.008, 0.022, 0.045, 0x2c4cae));
    if (male) parts.push(lump(0, 0.17, -0.31, 0.02, 0.03, 0.03, 0x181818));
  }
  assemble(group, parts, [], 1);
}

// 歩く動きに合わせて脚を振る
export function stride(group, phase, amount) {
  for (const leg of group.userData.legs || []) leg.rotation.x = Math.sin(phase + leg.userData.phase) * amount;
}
