// 稲・草・花・木・竹。風でゆれる。近くの木は葉の1枚1枚まで作る
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { height, groundTint, PADDIES, paddyAt, roadDistance, nearestRoad, riverZ, noise, canvasTexture, HILL, RAIL_Z, LOTS, SCHOOL_AREAS, FARMS, YARDS, ROAD_TUNNELS } from './terrain.js';
import { TOILETS } from './toilet.js';
import { createTrees } from './trees.js';
import { leafMaps, loadLeaves } from './leaves.js';
import { createRice } from './rice.js';

export const wind = { value: 0 };
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const between = (a, b) => a + rand() * (b - a);

function swaying(material, amount, softBack = true) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.wind = wind;
    shader.vertexShader = 'uniform float wind;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 root = instanceMatrix[3].xyz;
      float bend = max(position.y, 0.0) * ${amount.toFixed(3)};
      transformed.x += sin(wind * 1.7 + root.x * 0.25 + root.z * 0.18 + position.z) * bend;
      transformed.z += sin(wind * 1.3 + root.x * 0.11 - root.z * 0.3 + position.x) * bend * 0.6;`);
    // 葉の裏側だけ黒くならないようにする
    if (softBack) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  material.customProgramCacheKey = () => `sway${amount}`;
  return material;
}

function paint(geo, color, shade = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  for (let i = 0; i < pos.count; i++) {
    const k = (pos.getY(i) - min.y) / (max.y - min.y || 1);
    c.set(color).multiplyScalar(1 - shade + shade * 1.6 * k);
    c.toArray(colors, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.deleteAttribute('uv');
  return g;
}

// 細い葉を束ねた株(葉は途中で曲がる)
function tuft(blades, h, spread, width, base, tip) {
  const positions = [], colors = [], normals = [];
  const a = new THREE.Color(base), b = new THREE.Color(tip), m = a.clone().lerp(b, 0.5);
  const push = (p, c) => { positions.push(...p); colors.push(c.r, c.g, c.b); normals.push(0, 1, 0); };
  for (let i = 0; i < blades; i++) {
    const angle = (i / blades) * Math.PI * 2 + rand();
    const x = Math.cos(angle) * spread * rand(), z = Math.sin(angle) * spread * rand();
    const out = spread * between(0.8, 1.8), top = h * between(0.7, 1.15);
    const mx = x + Math.cos(angle) * out * 0.4, mz = z + Math.sin(angle) * out * 0.4;
    const wx = -Math.sin(angle) * width, wz = Math.cos(angle) * width;
    const l0 = [x - wx, 0, z - wz], r0 = [x + wx, 0, z + wz];
    const l1 = [mx - wx * 0.7, top * 0.65, mz - wz * 0.7], r1 = [mx + wx * 0.7, top * 0.65, mz + wz * 0.7];
    const end = [x + Math.cos(angle) * out * 1.3, top, z + Math.sin(angle) * out * 1.3];
    push(l0, a); push(r0, a); push(r1, m);
    push(l0, a); push(r1, m); push(l1, m);
    push(l1, m); push(r1, m); push(end, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return g;
}

function bamboo() {
  const parts = [paint(new THREE.CylinderGeometry(0.09, 0.12, 9, 8).translate(0, 4.5, 0), 0x8aac52, 0.2)];
  for (let y = 0.8; y < 8.5; y += 1.1) parts.push(paint(new THREE.CylinderGeometry(0.135, 0.135, 0.07, 8).translate(0, y, 0), 0xc0cf8a));
  for (let i = 0; i < 16; i++) {
    parts.push(paint(new THREE.ConeGeometry(0.16, 1, 3, 1, true).rotateZ(2.1).translate(Math.sin(i * 2.4) * 0.5, 5.5 + i * 0.25, Math.cos(i * 2.4) * 0.5), 0x6d9a3e, 0.3));
  }
  return mergeGeometries(parts);
}
function sunflower() {
  const parts = [
    paint(new THREE.CylinderGeometry(0.04, 0.05, 1.7, 7).translate(0, 0.85, 0), 0x4f7a2c),
    paint(new THREE.CircleGeometry(0.22, 8).scale(1, 0.7, 1).rotateX(-1).translate(0.2, 0.8, 0), 0x5d9033),
    paint(new THREE.CircleGeometry(0.2, 8).scale(1, 0.7, 1).rotateX(-1).translate(-0.2, 1.15, 0), 0x5d9033),
  ];
  for (let ring = 0; ring < 2; ring++) {
    for (let i = 0; i < 14; i++) {
      parts.push(paint(new THREE.CircleGeometry(0.11, 6).scale(0.55, 1.8, 1).translate(0, 0.26 - ring * 0.04, 0).rotateZ(((i + ring / 2) / 14) * Math.PI * 2).translate(0, 1.75, 0.03 + ring * 0.012), ring ? 0xffa91a : 0xffc61a));
    }
  }
  parts.push(paint(new THREE.SphereGeometry(0.17, 12, 8).scale(1, 1, 0.35).translate(0, 1.75, 0.06), 0x5a3818));
  return mergeGeometries(parts);
}

function scatter(scene, geo, material, places, { cast = false, tint = 0.15, scale = [0.8, 1.25], range, blend } = {}) {
  if (!places.length) return;
  const mesh = new THREE.InstancedMesh(geo, material, places.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const c = new THREE.Color();
  places.forEach(([x, y, z, turn], i) => {
    const s = between(...scale);
    q.setFromAxisAngle(up, turn ?? rand() * Math.PI * 2);
    m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s * between(0.9, 1.15), s));
    mesh.setMatrixAt(i, m);
    const v = 1 - tint + rand() * tint * 2;
    if (blend) mesh.setColorAt(i, groundTint(x, z, c).multiplyScalar(v));
    else mesh.setColorAt(i, c.setRGB(v, v, v * between(0.9, 1.05)));
  });
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  if (range) mesh.userData.range = range;
  scene.add(mesh);
  return mesh;
}
// 見えない所を省けるように区画ごとに分ける
function scatterByArea(scene, geo, material, places, options) {
  const areas = new Map();
  for (const p of places) {
    const key = `${Math.floor(p[0] / 90)},${Math.floor(p[2] / 90)}`;
    if (!areas.has(key)) areas.set(key, []);
    areas.get(key).push(p);
  }
  for (const list of areas.values()) scatter(scene, geo, material, list, options);
}

const rects = [...TOILETS.map(([x, z]) => [x - 4.2, x + 4.2, z - 4.2, z + 4.2]), [-7, 15, 275, 302], [-33, -11, 86, 111], [-18, 14, 204, 227], [-45, -27, 148, 170], [-19, 19, 197, 219], ...SCHOOL_AREAS.map((s) => [s.x - s.w / 2, s.x + s.w / 2, s.z0, s.z0 + s.d])]; // コンビニ・駅・公園
export const paved = (x, z) => rects.some(([a, b, c, d]) => x > a && x < b && z > c && z < d) || Math.abs(z - RAIL_Z) < 3 || LOTS.some((l) => Math.abs(x - l.x) < 4.3 && Math.abs(z - l.z) < 4.3) || FARMS.some((f) => Math.abs(x - f.x) < 4.6 && Math.abs(z - f.z) < 4.6);
const yard = (x, z) => noise(x / 1.7, z / 1.7) < 0.7 && (LOTS.some((l) => Math.hypot(x - l.x, z - l.z) < 6.6) || YARDS.some(([a, b]) => Math.hypot(x - a, z - b) < 7.8)); // 土の庭は草がまばら
export const keepOut = (x, z) => rects.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
const clearGround = (x, z) => !paved(x, z) && !yard(x, z) && !paddyAt(x, z, 0.3) && roadDistance(x, z) > 2.2 && Math.abs(z - riverZ(x)) > 6.5;

export function createVegetation(scene, obstacles, light, renderer) {
  const amount = light ? 0.5 : 1;
  const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
  const bark = new THREE.MeshStandardMaterial({ color: 0x6a5038, roughness: 1 });
  const leaf = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x0b1104 }); // 日陰の草が黒くならないように
  const forest = createTrees(scene, renderer, { bark, leafMaps, light });
  loadLeaves().then(forest.bake); // 実物の葉の写真(ambientCG、CC0)

  createRice(scene, light, wind);

  // 遠くまで見える草
  const grass = [];
  for (const [count, x0, x1, z0, z1] of [[2800, -78, 78, -70, 78], [3000, -145, 145, 78, 228], [1400, -148, 148, 236, 370]]) {
    let n = 0;
    while (n < count * amount) {
      const x = between(x0, x1), z = between(z0, z1);
      if (!clearGround(x, z)) continue;
      grass.push([x, height(x, z) - 0.02, z]);
      n++;
    }
  }
  scatterByArea(scene, tuft(7, 0.34, 0.14, 0.012, 0x8a8a7c, 0xfffbe6), swaying(leaf.clone(), 0.2), grass, { tint: 0.25, blend: true, range: light ? 30 : 48 });

  // 足もとの草: 自分のまわりだけ細かく生やす
  const RADIUS = light ? 9 : 15, STEP = light ? 0.5 : 0.31;
  const near = new THREE.InstancedMesh(tuft(light ? 6 : 8, 0.2, 0.13, 0.0085, 0x6c6c62, 0xfffbe6), swaying(leaf.clone(), 0.3), Math.ceil((Math.PI * RADIUS * RADIUS) / (STEP * STEP)) + 100);
  near.frustumCulled = false;
  near.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(near.instanceMatrix.count * 3), 3);
  const tint = new THREE.Color(), dry = new THREE.Color(0xa89a62);
  near.receiveShadow = true;
  scene.add(near);
  const cache = new Map();
  const center = new THREE.Vector2(1e9, 1e9);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3();
  const hash = (a, b) => { const k = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return k - Math.floor(k); };
  function cell(i, j) {
    const key = i * 100000 + j;
    let item = cache.get(key);
    if (item !== undefined) return item;
    const x = (i + hash(i, j)) * STEP, z = (j + hash(j, i)) * STEP;
    item = clearGround(x, z) && noise(x / 3, z / 3) > 0.14 ? [x, height(x, z) - 0.01, z, hash(i + 7, j) * 6.3, (0.45 + hash(i, j + 3) * 0.6) * (0.55 + noise(x / 4.3 + 9, z / 4.3) * 1.15), ...groundTint(x, z, tint).lerp(dry, hash(j, i + 5) > 0.92 ? 0.55 : 0.02).multiplyScalar(0.85 + hash(i + 2, j) * 0.55).toArray()] : null;
    if (cache.size > 40000) cache.clear();
    cache.set(key, item);
    return item;
  }
  // 動いたら草を植え直す。一度にやると止まって見えるので、数コマに分ける
  const ROOM = near.instanceMatrix.count, nextMatrix = new Float32Array(ROOM * 16), nextColor = new Float32Array(ROOM * 3);
  const span = Math.ceil(RADIUS / STEP);
  let job = null;
  function follow(focus) {
    if (!job && Math.hypot(focus.x - center.x, focus.z - center.y) >= 1.5) {
      const far = Math.hypot(focus.x - center.x, focus.z - center.y) > 12; // 遠くへ飛んだときは待たせない
      center.set(focus.x, focus.z);
      job = { n: 0, ci: Math.round(focus.x / STEP), cj: Math.round(focus.z / STEP), row: -span, all: far };
    }
    if (!job) return;
    const stop = performance.now() + 2;
    for (; job.row <= span; job.row++) {
      if (!job.all && performance.now() > stop) return;
      const i = job.ci + job.row;
      for (let j = job.cj - span; j <= job.cj + span; j++) {
        const d = Math.hypot(job.row, j - job.cj) * STEP;
        if (d > RADIUS || job.n >= ROOM) continue;
        const item = cell(i, j);
        if (!item) continue;
        const size = item[4] * Math.min(1, (RADIUS - d) / 3); // はしは小さくして急に現れないようにする
        m.compose(v.set(item[0], item[1], item[2]), q.setFromAxisAngle(up, item[3]), s.setScalar(size)).toArray(nextMatrix, job.n * 16);
        nextColor[job.n * 3] = item[5]; nextColor[job.n * 3 + 1] = item[6]; nextColor[job.n * 3 + 2] = item[7];
        job.n++;
      }
    }
    near.instanceMatrix.array.set(nextMatrix.subarray(0, job.n * 16));
    near.instanceColor.array.set(nextColor.subarray(0, job.n * 3));
    near.count = job.n;
    near.instanceMatrix.needsUpdate = near.instanceColor.needsUpdate = true;
    job = null;
  }

  // 野の花
  for (const [color, count] of [[0xfdfdf2, 700], [0xffd83d, 500], [0xe86a8a, 300]]) {
    const flowers = [];
    while (flowers.length < count * amount * 0.6) {
      const x = between(-60, 60), z = between(-30, 200);
      if (clearGround(x, z) && noise(x / 5, z / 5) > 0.55) flowers.push([x, height(x, z), z]);
    }
    const head = [paint(new THREE.CylinderGeometry(0.01, 0.01, 0.3, 4).translate(0, 0.15, 0), 0x4f7a2c)];
    for (let i = 0; i < 5; i++) head.push(paint(new THREE.CircleGeometry(0.045, 6).scale(1.5, 0.8, 1).translate(0.06, 0, 0).rotateX(-Math.PI / 2).rotateY((i / 5) * Math.PI * 2).translate(0, 0.31, 0), color));
    head.push(paint(new THREE.SphereGeometry(0.025, 6, 4).translate(0, 0.32, 0), 0xf0b020));
    scatterByArea(scene, mergeGeometries(head), swaying(leaf.clone(), 0.2), flowers, { range: 45 });
  }

  // ひまわり畑
  const suns = [];
  for (let x = 6; x < 28; x += 1.3) {
    for (let z = 52; z < 68; z += 1.5) suns.push([x + between(-0.3, 0.3), height(x, z), z + between(-0.3, 0.3), between(-0.2, 0.2)]);
  }
  scatter(scene, sunflower(), swaying(leaf.clone(), 0.04, false), suns, { cast: true });

  // 山の木: 上から見て隙間がないくらいに茂らせる
  const taken = new Set();
  const GAP = light ? 4.2 : 3;
  for (let guard = 0, made = 0; made < (light ? 6500 : 15000) && guard < 160000; guard++) {
    const x = between(-262, 262), z = between(-205, 470);
    if (Math.abs(x) < 17 && z < -45 && z > -110) continue; // 神社の境内
    const width = THREE.MathUtils.lerp(84, 152, THREE.MathUtils.smoothstep(z, 64, 100));
    const out = Math.max(Math.abs(x) - width, -84 - z, z - 370);
    if (out < -3 || Math.abs(z - riverZ(x)) < 9 || (Math.abs(z - RAIL_Z) < 7 && Math.abs(x) < 159)) continue;
    if (ROAD_TUNNELS.some((t) => Math.abs(z - t.z) < 13 && t.s * (x - t.x) < 3 && t.s * (x - t.x) > -16)) continue; // トンネルの入り口の前
    if (nearestRoad(x, z).edge < 1.8) continue; // 山へ入る林道の上
    const key = `${Math.floor(x / GAP)},${Math.floor(z / GAP)}`;
    if (taken.has(key)) continue;
    taken.add(key);
    const grove = noise(x / 34, z / 34) + (noise(x / 7, z / 7) - 0.5) * 0.25; // 杉の植林と雑木林がまだらに混ざる
    const cedar = grove > 0.5;
    const pick = rand(), kind = cedar ? (pick < 0.5 ? 4 : 5) : pick < 0.06 ? 3 : pick < 0.14 ? 6 : pick < 0.4 ? 7 : pick < 0.7 ? 2 : pick < 0.86 ? 0 : 1;
    const young = THREE.MathUtils.smoothstep(out, -3, 10); // 林のふちは低い木
    forest.plant(x, height(x, z) - 0.35, z, kind, (cedar ? between(0.85, 1.25) : between(1.05, 1.6)) * (0.62 + 0.38 * young));
    made++;
  }

  // 村と町の木
  const spots = [[-30, 40], [-6, 47], [32, 46], [58, 30], [-24, -28], [30, -30], [58, -28], [-58, 36], [66, 4], [-40, 62], [44, 62], [-11, -26], [-70, -20], [-60, 70], [50, 78], [20, 84], [-44, 82], [-44, 150], [-29, 150], [-44, 168], [-29, 168], [-13, 190], [13, 190], [HILL.x + 4, HILL.z - 3], [HILL.x - 9, HILL.z - 2]];
  let n = 0;
  while (n < 70) { // 町の空き地
    const x = between(-140, 144), z = between(84, 212);
    if (!clearGround(x, z) || nearestRoad(x, z).edge < 7 || paddyAt(x, z, 4) || LOTS.some((l) => Math.hypot(x - l.x, z - l.z) < 8.5) || FARMS.some((f) => Math.hypot(x - f.x, z - f.z) < 7)) continue;
    spots.push([x, z]);
    n++;
  }
  for (const s of SCHOOL_AREAS) { // 校門の並木
    for (let x = -s.w / 2 + 3; x <= s.w / 2 - 3; x += 7) if (Math.abs(x) >= 8) spots.push([s.x + x, s.z0 + 2.4]);
  }
  const indoors = (x, z) => TOILETS.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 6.2) || (Math.abs(x) < 14 && z > 204 && z < 230);
  for (const [x, z] of spots) {
    if (LOTS.some((l) => Math.hypot(x - l.x, z - l.z) < 7.5) || indoors(x, z)) continue; // 家や店の中に生えないように
    obstacles.push({ x, z, r: 0.55 });
    forest.plant(x, height(x, z) - 0.15, z, [0, 1, 2, 7, 3, 1, 6, 0, 2, 7][Math.floor(rand() * 10)], between(0.95, 1.4));
  }
  LOTS.forEach((l, i) => { // 家の裏の庭木
    if (l.kind === 'shop' || i % 5 > 2) return;
    const r = nearestRoad(l.x, l.z), d = Math.hypot(l.x - r.x, l.z - r.z) || 1, bx = (l.x - r.x) / d, bz = (l.z - r.z) / d;
    const x = l.x + bx * 6.3 - bz * 3.8, z = l.z + bz * 6.3 + bx * 3.8;
    if (nearestRoad(x, z).edge < 3 || indoors(x, z) || paddyAt(x, z, 1.5) || LOTS.some((o) => o !== l && Math.hypot(o.x - x, o.z - z) < 7) || FARMS.some((f) => Math.hypot(f.x - x, f.z - z) < 6.5)) return;
    obstacles.push({ x, z, r: 0.35 });
    forest.plant(x, height(x, z) - 0.1, z, [6, 3, 7, 1, 2][i % 5], between(0.5, 0.72));
  });
  for (const [x, z] of [[-18, -74], [-15, -66], [16, -72], [18, -64], [-20, -82], [20, -82], [-9, -87], [9, -87], [0, -91]]) {
    forest.plant(x, height(x, z) - 0.2, z, rand() < 0.5 ? 4 : 5, between(1.1, 1.5)); // ご神木
    obstacles.push({ x, z, r: 0.6 });
  }
  forest.plant(-9.5, height(-9.5, 201) + 0.25, 201, 6, 0.85); // 駅前の松
  // 展望台の丘は雑木林(芝生の丘に木がぽつぽつ、ではなく、里山らしく茂らせる)。てっぺんの広場と道はあける
  for (let guard = 0, made = 0; made < (light ? 80 : 120) && guard < 6000; guard++) {
    const a = rand() * Math.PI * 2, r = 13 + Math.sqrt(rand()) * 40, x = HILL.x + Math.cos(a) * r, z = HILL.z + Math.sin(a) * r;
    if (!clearGround(x, z) || nearestRoad(x, z).edge < 2.5 || LOTS.some((l) => Math.hypot(x - l.x, z - l.z) < 8) || Math.abs(z - RAIL_Z) < 8) continue;
    const key = `h${Math.floor(x / 5.5)},${Math.floor(z / 5.5)}`;
    if (taken.has(key)) continue;
    taken.add(key);
    obstacles.push({ x, z, r: 0.45 });
    forest.plant(x, height(x, z) - 0.25, z, [2, 7, 0, 2, 1, 7, 3, 4][Math.floor(rand() * 8)], between(0.85, 1.35));
    made++;
  }
  forest.finish();

  // 竹林
  const bam = [];
  while (bam.length < 380 * amount) {
    const x = between(62, 82), z = between(22, 60);
    if (roadDistance(x, z) > 3) bam.push([x, height(x, z) - 0.1, z]);
  }
  scatterByArea(scene, bamboo(), swaying(leaf.clone(), 0.02, false), bam, { cast: true });

  return {
    bark,
    update(t, focus) {
      wind.value = t;
      forest.update(t, focus);
      follow(focus);
    },
  };
}
