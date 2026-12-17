// 田んぼの稲と、道ばた・土手・休耕田の草。葉の絵を描いた板を重ねて、一面に茂らせる
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { height, groundTint, PADDIES, paddyAt, ROADS, ROAD_WIDTH, nearestRoad, onCorner, riverZ, noise, smoothLine, LOTS, FARMS, YARDS, RAIL_Z } from './terrain.js';

let seed = 5;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const between = (a, b) => a + rand() * (b - a);

function picture(w, h, draw, wrapS = THREE.ClampToEdgeWrapping) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = wrapS;
  t.anisotropy = 4;
  return t;
}
// 根元が太く先が細い、しなった葉
function blade(g, x, y, len, lean, wide, color) {
  const tx = x + lean, ty = y - len, mx = x + lean * 0.22, my = y - len * 0.62;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x - wide / 2, y);
  g.quadraticCurveTo(mx - wide * 0.55, my, tx, ty);
  g.quadraticCurveTo(mx + wide * 0.55, my, x + wide / 2, y);
  g.fill();
}

// 葉の板に共通の描き方: 風でそよぐ、ふちを黒くしない、日が葉を透ける
const GUST = `
  float gHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float gNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gHash(i), gHash(i + vec2(1, 0)), f.x), mix(gHash(i + vec2(0, 1)), gHash(i + vec2(1, 1)), f.x), f.y); }
  float gust(vec2 p, float t) { return gNoise(p * vec2(0.11, 0.07) - vec2(t * 0.55, t * 0.2)); }`;
function leafy(map, wind, { bend, cells = 1, key, sky = 1.35 }) {
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.wind = wind;
    shader.vertexShader = `uniform float wind;\nvarying float vGust;\n${cells > 1 ? 'attribute float cell;\n' : ''}${GUST}\n` + shader.vertexShader
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n${cells > 1 ? `vMapUv.x = (vMapUv.x + cell) / ${cells.toFixed(1)};` : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 spot = (instanceMatrix * vec4(position, 1.0)).xyz;
        vGust = gust(spot.xz, wind);
        float lean = position.y * position.y * ${bend.toFixed(3)};
        transformed.x += lean * ((vGust - 0.35) * 1.6 + 0.22 * sin(wind * 2.3 + spot.x * 1.7 + spot.z));
        transformed.z += lean * ((vGust - 0.35) * 0.7 + 0.18 * sin(wind * 1.9 + spot.z * 1.9));`);
    shader.fragmentShader = 'varying float vGust;\n' + shader.fragmentShader
      .replace('#include <alphatest_fragment>', `diffuseColor.rgb /= clamp(diffuseColor.a, 0.3, 1.0);
        vec2 texel = fwidth(vMapUv) * vec2(textureSize(map, 0));
        diffuseColor.a *= 1.0 + max(0.0, log2(max(texel.x, texel.y))) * 0.22;
        diffuseColor.rgb *= 0.92 + 0.22 * vGust;
        #include <alphatest_fragment>`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= ${sky.toFixed(2)};
        #if NUM_DIR_LIGHTS > 0
        reflectedLight.directDiffuse += directionalLights[0].color * BRDF_Lambert(material.diffuseColor) * 0.12;
        #endif`);
  };
  m.customProgramCacheKey = () => `leafy${key}`;
  return m;
}
// 立てた板。根元は暗く、先は明るい
function card(w, h, rows, shift = 0, dark = 0.42) {
  const g = new THREE.PlaneGeometry(w, h, 1, rows).translate(0, h / 2, 0), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const k = dark + (1 - dark) * Math.min(1, (p.getY(i) / h) * 1.25);
    c.fill(k, i * 3, i * 3 + 3);
    g.attributes.normal.setXYZ(i, 0, 1, 0);
    g.attributes.uv.setX(i, g.attributes.uv.getX(i) + shift);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

export function createRice(scene, light, wind) {
  // 横から見た稲。ears が多いほど穂が垂れる
  const side = (ears, hue) => picture(1024, 512, (g, w, h) => {
    const wrap = (x, draw) => { for (const o of x < 130 ? [0, w] : x > w - 130 ? [0, -w] : [0]) draw(x + o); };
    g.lineCap = 'round';
    for (let i = 0; i < 330; i++) {
      const x = rand() * w, len = h * between(0.62, 0.93), lean = between(-85, 85), wide = between(6, 11), v = 17 + (i / 330) * 19 + rand() * 9;
      const color = `hsl(${hue + between(-9, 9)},${between(44, 58)}%,${v}%)`;
      wrap(x, (q) => blade(g, q, h, len, lean, wide, color));
    }
    for (let i = 0; i < ears; i++) { // 穂
      const x = rand() * w, top = h * between(0.05, 0.22), dir = rand() < 0.5 ? -1 : 1, reach = between(34, 66), drop = between(46, 96);
      wrap(x, (q) => {
        g.strokeStyle = 'hsl(68,42%,42%)'; g.lineWidth = 2.5;
        g.beginPath(); g.moveTo(q - dir * 14, h * 0.6); g.quadraticCurveTo(q, top, q + dir * reach, top + drop); g.stroke();
        for (let k = 0; k < 20; k++) {
          const t = 0.42 + (k / 20) * 0.58, u = 1 - t, px = u * u * (q - dir * 14) + 2 * u * t * q + t * t * (q + dir * reach), py = u * u * h * 0.6 + 2 * u * t * top + t * t * (top + drop);
          g.fillStyle = `hsl(${between(46, 60)},${between(48, 62)}%,${between(44, 62)}%)`;
          g.beginPath(); g.ellipse(px + between(-5, 5), py + between(-2, 5), 3.4, 6.4, dir * 0.5, 0, 7); g.fill();
        }
      });
    }
  }, THREE.RepeatWrapping);
  // 上から見た稲。列のすじが残る
  const above = picture(512, 512, (g, s) => {
    g.fillStyle = '#34491c'; g.fillRect(0, 0, s, s);
    g.lineCap = 'round';
    for (let i = 0; i < 9000; i++) {
      const row = Math.floor(rand() * 8), x = (row + 0.5) * (s / 8) + (rand() + rand() - 1) * 27, y = rand() * s, v = 17 + (i / 9000) * 20 + rand() * 10, a = rand() * 7;
      g.strokeStyle = `hsl(${between(72, 92)},${between(42, 56)}%,${v}%)`; g.lineWidth = between(1.5, 3.2);
      for (const o of [0, s, -s]) { g.beginPath(); g.moveTo(x, y + o); g.lineTo(x + Math.cos(a) * 15, y + o + Math.sin(a) * 15); g.stroke(); }
    }
  }, THREE.RepeatWrapping);
  above.wrapT = THREE.RepeatWrapping;

  const PATCH = 1.2, H = 0.86, rows = light ? 2 : 4, parts = [];
  for (let i = 0; i < rows; i++) parts.push(card(PATCH, H, 2, i * 0.37).translate(0, 0, ((i + 0.5) / rows - 0.5) * PATCH));
  for (let i = 0; i < rows / 2; i++) parts.push(card(PATCH, H, 2, i * 0.53).rotateY(Math.PI / 2).translate(((i + 0.5) / (rows / 2) - 0.5) * PATCH, 0, 0));
  const patch = mergeGeometries(parts);
  patch.attributes.normal.array.forEach((_, i, a) => { a[i] = i % 3 === 1 ? 1 : 0; });
  const young = leafy(side(26, 88), wind, { bend: 0.3, key: 'rice' }), ripe = leafy(side(150, 78), wind, { bend: 0.34, key: 'rice' });
  const TONE = { green: [0.72, 0.98, 0.6], heading: [0.92, 1.0, 0.56], gold: [1.36, 1.02, 0.48] };

  const floors = [], m = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), c = new THREE.Color();
  for (const p of PADDIES) {
    if (p.kind === 'fallow') continue;
    const W = p.w + 0.7, D = p.d + 0.7, tone = TONE[p.kind], nx = Math.max(1, Math.round(W / PATCH)), nz = Math.max(1, Math.round(D / PATCH)), ax = W / nx, az = D / nz; // 畦ぎわまで植える
    const mesh = new THREE.InstancedMesh(patch, p.kind === 'green' ? young : ripe, nx * nz);
    let n = 0;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = p.x - W / 2 + (i + 0.5) * ax, z = p.z - D / 2 + (j + 0.5) * az, tall = 0.88 + noise(x / 4, z / 4) * 0.24;
      q.setFromAxisAngle(v.set(0, 1, 0), rand() < 0.5 ? 0 : Math.PI);
      mesh.setMatrixAt(n, m.compose(v.set(x, p.h - 0.3, z), q, s.set((ax / PATCH) * 1.04, tall, (az / PATCH) * 1.04)));
      const k = 0.86 + noise(x / 6 + 40, z / 6) * 0.26;
      mesh.setColorAt(n++, c.setRGB(tone[0] * k, tone[1] * k, tone[2] * k));
    }
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    mesh.userData.range = light ? 34 : 62;
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    const f = new THREE.PlaneGeometry(p.w - 0.25, p.d - 0.25, 5, 5).rotateX(-Math.PI / 2).translate(p.x, p.h + 0.2, p.z), fp = f.attributes.position, fc = new Float32Array(fp.count * 3);
    for (let i = 0; i < fp.count; i++) {
      const x = fp.getX(i), z = fp.getZ(i), k = (0.86 + noise(x / 6 + 40, z / 6) * 0.26) * 1.05;
      fc.set([tone[0] * k, tone[1] * k, tone[2] * k], i * 3);
      f.attributes.uv.setXY(i, x / 2.4, z / 2.4);
    }
    f.setAttribute('color', new THREE.BufferAttribute(fc, 3));
    floors.push(f);
  }
  const carpet = new THREE.MeshLambertMaterial({ map: above, vertexColors: true });
  carpet.onBeforeCompile = (shader) => {
    shader.uniforms.wind = wind;
    shader.vertexShader = 'varying vec3 vFar;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFar = position;');
    shader.fragmentShader = `uniform float wind;\nvarying vec3 vFar;\n${GUST}\n` + shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.9 + 0.26 * gust(vFar.xz, wind);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= 1.2;');
  };
  const mesh = new THREE.Mesh(mergeGeometries(floors), carpet);
  mesh.receiveShadow = true;
  scene.add(mesh);
}

// ---- 道ばたの草 ----
export function createWeeds(scene, kit, light, wind, keepOut) {
  const S = light ? 256 : 512;
  const atlas = picture(S * 4, S, (g) => {
    const cellOf = (i, draw) => { g.save(); g.beginPath(); g.rect(i * S, 0, S, S); g.clip(); g.translate(i * S, 0); g.scale(S / 512, S / 512); draw(); g.restore(); };
    const grass = (n, lo, hi, spread, hue, l0) => {
      for (let i = 0; i < n; i++) {
        const k = i / n, x = 256 + (rand() + rand() - 1) * spread, len = 512 * between(lo, hi) * (1 - Math.abs(x - 256) / 512);
        blade(g, x, 512, len, (x - 256) * between(0.2, 0.9) + between(-50, 50), between(6, 12), rand() < 0.07 ? `hsl(${between(44, 54)},40%,${between(44, 58)}%)` : `hsl(${hue + between(-10, 10)},${between(40, 54)}%,${l0 + k * 17 + rand() * 9}%)`);
      }
    };
    const leaf = (x, y, a, len, wide, color) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = color; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.4, -wide, len, 0); g.quadraticCurveTo(len * 0.4, wide, 0, 0); g.fill(); g.restore(); };
    const stem = (x, top, lean, size, hue) => { // 葉のついた茎
      g.strokeStyle = `hsl(${hue},34%,30%)`; g.lineWidth = 4;
      g.beginPath(); g.moveTo(x, 512); g.quadraticCurveTo(x + lean * 0.3, (512 + top) / 2, x + lean, top); g.stroke();
      for (let k = 0; k < 13; k++) {
        const t = 0.1 + (k / 13) * 0.9, u = 1 - t, px = u * u * x + 2 * u * t * (x + lean * 0.3) + t * t * (x + lean), py = u * u * 512 + u * t * (512 + top) + t * t * top, e = k % 2 ? 1 : -1;
        leaf(px, py, e > 0 ? between(-0.7, 0.1) : Math.PI - between(-0.7, 0.1), size * (1.2 - t * 0.7), size * 0.26 * (1.2 - t * 0.6), `hsl(${hue + between(-8, 10)},${between(36, 50)}%,${between(21, 39)}%)`);
      }
    };
    cellOf(0, () => grass(130, 0.5, 0.95, 170, 92, 14)); // 細長い草
    cellOf(1, () => { // よもぎなど、広い葉
      grass(60, 0.3, 0.6, 200, 94, 14);
      for (let i = 0; i < 11; i++) stem(between(90, 420), between(40, 250), between(-60, 60), between(58, 92), i % 3 ? 98 : 84);
    });
    cellOf(2, () => { // ひめじょおん
      grass(80, 0.35, 0.68, 190, 86, 20);
      for (let i = 0; i < 7; i++) {
        const x = between(110, 400), top = between(50, 190), lean = between(-50, 50);
        stem(x, top, lean, 46, 90);
        for (let k = 0; k < 4; k++) {
          const fx = x + lean + between(-44, 44), fy = top + between(-24, 34);
          g.strokeStyle = 'hsl(90,32%,32%)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x + lean * 0.9, top + 46); g.lineTo(fx, fy); g.stroke();
          g.fillStyle = '#d6d3c6'; g.beginPath(); for (let a = 0; a < 15; a++) g.ellipse(fx + Math.cos(a * 0.42) * 6.5, fy + Math.sin(a * 0.42) * 4.6, 4.2, 1.6, a * 0.42, 0, 7); g.fill();
          g.fillStyle = '#e2b62c'; g.beginPath(); g.ellipse(fx, fy, 4, 3.1, 0, 0, 7); g.fill();
        }
      }
    });
    cellOf(3, () => { // すすき
      grass(130, 0.36, 0.72, 130, 84, 17);
      for (let i = 0; i < 6; i++) {
        const x = 256 + between(-60, 60), lean = between(-120, 120), top = between(60, 170);
        g.strokeStyle = 'hsl(64,34%,44%)'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(x, 500); g.quadraticCurveTo(x + lean * 0.2, 240, x + lean, top); g.stroke();
        for (let k = 0; k < 46; k++) { // 穂は細い筋が片側へ垂れる
          const t = k / 46, px = x + lean * (1 - t * 0.13), py = top + t * 96, len = 14 + 44 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12));
          g.strokeStyle = `hsl(${between(32, 44)},${between(24, 36)}%,${between(46, 66)}%)`; g.lineWidth = 1.8;
          g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + Math.sign(lean) * len * 0.45, py - 3, px + Math.sign(lean) * len * 0.62, py + len * 0.7); g.stroke();
        }      }
    });
  });
  const base = mergeGeometries([0, 1, 2].map((i) => card(1, 1, 2, 0, 0.34).rotateY((i * Math.PI) / 3)));
  base.attributes.normal.array.forEach((_, i, a) => { a[i] = i % 3 === 1 ? 1 : 0; });
  const material = leafy(atlas, wind, { bend: 0.3, cells: 4, key: 'weed' });

  // 物のある所をよける
  const G = 4, grid = new Map(), add = (o) => {
    const r = o.w === undefined ? o.r : Math.hypot(o.w, o.d);
    for (let i = Math.floor((o.x - r) / G); i <= Math.floor((o.x + r) / G); i++) for (let j = Math.floor((o.z - r) / G); j <= Math.floor((o.z + r) / G); j++) { const k = i * 4096 + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(o); }
  };
  for (const o of kit.obstacles) add(o);
  for (const o of kit.shapes) { const g = height(o.x, o.z); if (o.y1 > g - 0.2 && o.y0 < g + 1.1) add(o); }
  const hit = (x, z, r) => (grid.get(Math.floor(x / G) * 4096 + Math.floor(z / G)) || []).some((o) => {
    const dx = x - o.x, dz = z - o.z;
    if (o.w === undefined) return Math.hypot(dx, dz) < o.r + r;
    const c = Math.cos(o.turn || 0), s = Math.sin(o.turn || 0);
    return Math.abs(dx * c - dz * s) < o.w + r && Math.abs(dx * s + dz * c) < o.d + r;
  });

  const cells = new Map(), many = light ? 0.45 : 1;
  let total = 0;
  // kinds は選ぶ草の番号。size は高さ(m)
  function grow(x, z, size, kinds, road = 0.5, yard = 5.4) {
    if (rand() > many || Math.abs(x) > 158 || z < -100 || z > 374) return;
    const r = nearestRoad(x, z);
    if (r.edge < (r.type === 'dirt' ? Math.min(road, 0.05) : road) || onCorner(x, z, 0.3) || keepOut(x, z)) return;
    const p = paddyAt(x, z);
    if ((p && p.kind !== 'fallow') || Math.abs(z - riverZ(x)) < 5.2 || Math.abs(z - RAIL_Z) < 3.4) return;
    if (YARDS.some(([a, b]) => Math.hypot(a - x, b - z) < 7.4) || LOTS.some((l) => Math.abs(l.x - x) < yard && Math.abs(l.z - z) < yard && Math.hypot(l.x - x, l.z - z) < yard) || FARMS.some((f) => Math.abs(x - f.x) < 4.4 && Math.abs(z - f.z) < 4.4) || hit(x, z, size * 0.22)) return;
    put(x, z, size, kinds);
  }
  function put(x, z, size, kinds) {
    const key = `${Math.floor(x / 34)},${Math.floor(z / 34)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push([x, z, size, kinds[Math.floor(rand() * kinds.length)]]);
    total++;
  }
  // 道の両わき: むらをつけて、刈り残しのように
  for (const road of ROADS) {
    const line = smoothLine(road.pts, 0.42), w = ROAD_WIDTH[road.type] / 2, dirt = road.type === 'dirt';
    line.forEach(([x, z], i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
      for (const s of [-1, 1]) {
        const off = w + (dirt ? 0.12 : 0.62) + rand() ** 1.6 * 1.7, px = x + nx * off * s, pz = z + nz * off * s, lush = noise(px / 5 + 3, pz / 5);
        if (lush > 0.3) grow(px, pz, between(0.2, 0.42) + lush * 0.4 * (off - w), [0, 0, 1, 0, 1, 0, 1, 2]);
      }
      if (dirt && rand() < 0.7 * many) { const o = between(-0.3, 0.3); if (!hit(x, z, 0.2)) put(x + nx * o, z + nz * o, between(0.09, 0.2), [0, 0, 1]); } // わだちの間
    });
  }
  // 畦
  for (const p of PADDIES) for (const [len, along] of [[p.w, 1], [p.d, 0]]) for (const e of [-1, 1]) for (let t = -len / 2; t < len / 2; t += 0.46) {
    const off = between(0.12, p.town ? 0.95 : 0.6), x = p.x + (along ? t : e * (p.w / 2 + off)), z = p.z + (along ? e * (p.d / 2 + off) : t);
    grow(x, z, between(0.14, 0.36), rand() < 0.02 ? [2] : [0, 0, 1]);
  }
  // 休耕田は背の高い草だらけ
  for (const p of PADDIES) if (p.kind === 'fallow') for (let x = p.x - p.w / 2; x < p.x + p.w / 2; x += 0.62) for (let z = p.z - p.d / 2; z < p.z + p.d / 2; z += 0.62) grow(x + between(-0.25, 0.25), z + between(-0.25, 0.25), 0.5 + noise(x / 3, z / 3) * 1, noise(x / 4 + 9, z / 4) > 0.5 ? [0, 0, 2, 1] : [0, 3, 3, 0]);
  // 山ぎわ、川岸、線路ぎわ
  for (let z = -78; z < 368; z += 0.5) {
    const width = THREE.MathUtils.lerp(84, 152, THREE.MathUtils.smoothstep(z, 64, 100));
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const off = between(-5, 1.5); grow(s * (width + off), z + rand(), between(0.5, 0.8) + (off + 5) * 0.09, [0, 0, 1, 3, 2]); }
  }
  for (let x = -140; x < 140; x += 0.4) {
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) grow(x + rand() * 0.4, riverZ(x) + s * between(5.4, 9.5), between(0.45, 1.25), [0, 0, 1, 0, 1, 3]);
    for (const s of [-1, 1]) grow(x, RAIL_Z + s * between(3.5, 7.5), between(0.25, 0.75), [0, 0, 0, 1, 0, 1, 2, 3]);
  }
  // 空き地と斜面のやぶ
  for (let i = 0; i < 26000; i++) {
    const x = between(-146, 146), z = between(-30, 366), thick = noise(x / 8 + 20, z / 8), steep = Math.abs(height(x + 0.8, z) - height(x - 0.8, z)) + Math.abs(height(x, z + 0.8) - height(x, z - 0.8));
    if (thick < 0.6 && steep < 0.55) continue;
    grow(x, z, between(0.28, 0.5) + Math.max(0, thick - 0.55) * 1.1, thick > 0.78 ? [0, 3, 1] : [0, 0, 1, 0, 1, 0, 2], 0.9, 7);
  }

  const m = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), c = new THREE.Color();
  for (const list of cells.values()) {
    const geo = new THREE.BufferGeometry().setIndex(base.index), kind = new Float32Array(list.length);
    for (const name in base.attributes) geo.setAttribute(name, base.attributes[name]);
    const mesh = new THREE.InstancedMesh(geo, material, list.length);
    list.forEach(([x, z, size, k], i) => {
      kind[i] = k;
      const wide = size * between(0.85, 1.35);
      mesh.setMatrixAt(i, m.compose(v.set(x, height(x, z) - 0.04, z), q.setFromAxisAngle(up, rand() * 6.3), s.set(wide, size, wide)));
      const tone = between(0.88, 1.16), dry = noise(x / 11, z / 11 + 5) * 0.28;
      mesh.setColorAt(i, c.setRGB(tone * (0.96 + dry), tone, tone * 0.92));
    });
    geo.setAttribute('cell', new THREE.InstancedBufferAttribute(kind, 1));
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    mesh.userData.range = light ? 20 : 36;
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
  }
  return total;
}
