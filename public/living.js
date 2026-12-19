// 暮らしの跡: 洗濯物、自転車、玄関先、縁側、生け垣、煙突の煙
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { height } from './terrain.js';
import { leafMaps } from './leaves.js';

export function createLiving(scene, kit) {
  const { M, repeat, put, box, round, cyl, ball, at, world } = kit;
  const HALF = Math.PI / 2;
  const flat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, side: THREE.DoubleSide });
  const cloth = [0xf4f2ea, 0x6f93bd, 0xd98a7a, 0x54606e, 0xe9d38a, 0x8fae8a].map(flat);
  for (const m of cloth) m.userData.soft = true; // 布は押しのけて通れる
  const clay = flat(0xa9603c), paper = flat(0xf6f1e2);
  // 自転車のかごの金網: すき間の向こうが見える
  const wire = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    g.strokeStyle = '#fff'; g.lineWidth = 5;
    g.strokeRect(2.5, 2.5, 59, 59);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(7, 5);
    return new THREE.MeshStandardMaterial({ color: 0xb8bcbf, metalness: 0.7, roughness: 0.35, alphaMap: tex, alphaTest: 0.5, side: THREE.DoubleSide });
  })();
  // よしずの葦: 色むらのある細い茎が縦に並び、すき間と編み縄がある
  const reed = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#3a2f1e'; g.fillRect(0, 0, 256, 256); // 茎のすき間の影
    for (let x = 0; x < 256; x += 4 + Math.random() * 1.5) {
      g.fillStyle = `hsl(${36 + Math.random() * 10},${30 + Math.random() * 20}%,${46 + Math.random() * 22}%)`;
      g.fillRect(x, 0, 3.4, 256);
    }
    g.fillStyle = '#5a4a30';
    for (const y of [20, 100, 180, 245]) g.fillRect(0, y, 256, 3); // 編み縄
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide });
  })();
  const bell = new THREE.MeshStandardMaterial({ color: 0xcfe6f0, roughness: 0.05, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  const stripBlue = flat(0x5b8fd0), stripRed = flat(0xd8605a);
  const basket = () => { const b = new THREE.BoxGeometry(0.3, 0.2, 0.34); b.setIndex(Array.from(b.index.array).filter((_, i) => i < 12 || i >= 18)); b.clearGroups(); return b; };

  // 基準の高さから見た地面の高さ(坂でも浮かない・埋まらない)
  const ground = (x, z, base) => {
    const p = world(x, z);
    return height(p.x, p.z) - base;
  };

  // 葉の集まり: 暗い芯に、葉のついた小枝をさす。形は4種類だけ作り、大きさと向きを変えて並べる
  const foliage = new THREE.MeshLambertMaterial({ map: leafMaps.broad, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide });
  foliage.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', 'diffuseColor.rgb /= clamp(diffuseColor.a, 0.3, 1.0);\nvec2 texel = fwidth(vMapUv) * vec2(textureSize(map, 0));\ndiffuseColor.a *= 1.0 + max(0.0, log2(max(texel.x, texel.y))) * 0.09;\n#include <alphatest_fragment>').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= 3.4;\n#if NUM_DIR_LIGHTS > 0\nreflectedLight.directDiffuse += directionalLights[0].color * BRDF_Lambert(material.diffuseColor) * 0.6;\n#endif'); };
  foliage.customProgramCacheKey = () => 'bush';
  function bush(x, y, z, r, seed) {
    const kind = Math.abs(Math.floor(seed)) % 4;
    repeat(`core${kind}`, () => bushCore(kind), M.hedge, 90, x, y, z, r, seed * 2.4);
    repeat(`bush${kind}`, () => bushLeaves(kind), foliage, 90, x, y, z, r, seed * 2.4);
  }
  function bushCore(seed) {
    const g = new THREE.IcosahedronGeometry(0.5, 2), p = g.attributes.position, v = new THREE.Vector3(), c = new Float32Array(p.count * 3), color = new THREE.Color(0x2a3c18);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).multiplyScalar(0.66 + 0.2 * Math.abs(Math.sin(v.x * 9 + v.y * 13 + v.z * 11 + seed)));
      p.setXYZ(i, v.x, v.y * 0.85, v.z);
      color.toArray(c, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.computeVertexNormals();
    return g;
  }
  function bushLeaves(seed) {
    const list = [], X = new THREE.Vector3(1, 0, 0), turn = new THREE.Quaternion(), n = matchMedia('(pointer: coarse)').matches ? 34 : 64;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + seed * 1.7, up = 1 - ((i + 0.5) / n) * 1.6, flat = Math.sqrt(Math.max(0, 1 - up * up)), out = new THREE.Vector3(Math.cos(a) * flat, up, Math.sin(a) * flat);
      const dir = out.clone().add(new THREE.Vector3(Math.sin(i * 5.1), Math.sin(i * 3.7) * 0.7 + 0.2, Math.cos(i * 4.3)).multiplyScalar(0.8)).normalize(), size = 0.5 + (i % 5) * 0.06;
      const g = new THREE.PlaneGeometry(size, size).translate(size * 0.3, 0, 0).rotateX(i * 1.9).applyQuaternion(turn.setFromUnitVectors(X, dir)).translate(out.x * 0.42, out.y * 0.36, out.z * 0.42);
      const c = new Float32Array(12), shade = (1.15 + 0.5 * Math.max(0, up)) * (0.85 + ((i * 7) % 10) * 0.04);
      for (let k = 0; k < 4; k++) { g.attributes.normal.setXYZ(k, out.x, out.y * 0.8 + 0.35, out.z); c.set([shade, shade, shade], k * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      list.push(g);
    }
    return mergeGeometries(list);
  }

  // 風でしわの寄った布。edges(v) は上から v (0-1) の所の左右の端
  function sheet(mat, cx, top, z, tall, edges, seed, sway, from = 0, to = 1) {
    const g = new THREE.PlaneGeometry(1, 1, 14, 12), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = from + (0.5 - p.getY(i)) * (to - from), [a, b] = edges(v), x = a + (p.getX(i) + 0.5) * (b - a);
      const pinch = Math.cos(Math.min(1, Math.abs(Math.abs(x) - 0.13) / 0.13) * HALF); // 洗濯ばさみの間がたるむ
      const fold = Math.sin(x * 24 + seed * 3 + v * 2) * 0.016 + Math.sin(x * 41 + seed) * 0.007;
      p.setXYZ(i, cx + x, top - v * tall - (1 - pinch) * 0.018 * (1 - v), z + fold * (0.35 + v) + sway * v * v);
    }
    g.computeVertexNormals();
    const colors = new Float32Array(p.count * 3), far = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) { mat.color.toArray(colors, i * 3); far[i] = top - p.getY(i); }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('sway', new THREE.BufferAttribute(far, 1));
    put(g, M.cloth);
  }
  const shirt = (v) => { const w = v < 0.1 ? 0.12 + v * 0.9 : v < 0.42 ? 0.21 + (v - 0.1) * 0.5 : v < 0.45 ? 0.37 - (v - 0.42) * 5 : 0.215 + (v - 0.45) * 0.03; return [-w, w]; };

  // Tシャツ、タオル、ズボン
  function laundry(x, z, base, seed, width = 3.4) {
    const feet = [-1, 1].map((s) => ground(x + (s * width) / 2, z, base)), y = Math.max(...feet); // 竿は水平、柱は左右それぞれの地面まで
    [-1, 1].forEach((s, i) => {
      const long = y + 1.9 - feet[i];
      cyl(0.035, 0.04, long, M.metal, x + (s * width) / 2, feet[i] + long / 2, z, 0, 0, 0, 8);
      round(0.3, 0.2, 0.3, 0.04, M.concrete, x + (s * width) / 2, feet[i] + 0.04, z);
    });
    cyl(0.02, 0.02, width + 0.3, M.metal, x, y + 1.82, z, 0, 0, HALF, 6);
    let px = x - width / 2 + 0.4;
    for (let i = 0; px < x + width / 2 - 0.3; i++, px += 0.66) {
      const mat = cloth[(seed + i) % cloth.length], kind = (seed + i) % 3, sway = Math.sin(seed + i * 2) * 0.09;
      if (kind === 0) { // シャツ
        sheet(mat, px, y + 1.81, z, 0.66, shirt, seed + i, sway * 1.4);
      } else if (kind === 1) { // タオル
        const towel = () => [-0.25, 0.25], band = cloth[(seed + i + 2) % cloth.length];
        sheet(mat, px, y + 1.82, z, 0.78, towel, seed + i, sway * 1.4, 0, 0.82);
        sheet(band, px, y + 1.82, z, 0.78, towel, seed + i, sway * 1.4, 0.82, 0.9);
        sheet(mat, px, y + 1.82, z, 0.78, towel, seed + i, sway * 1.4, 0.9, 1);
      } else { // ズボン
        sheet(mat, px, y + 1.81, z, 0.86, (v) => [-0.2 - v * 0.08, 0.2 + v * 0.08], seed + i, sway * 1.4, 0, 0.27);
        for (const s of [-1, 1]) sheet(mat, px, y + 1.81, z, 0.86, (v) => [s * (0.005 + (v - 0.27) * 0.06), s * (0.222 + (v - 0.27) * 0.02)].sort((a, b) => a - b), seed + i, sway * 1.4, 0.27, 1);
      }
      for (const s of [-1, 1]) box(0.035, 0.09, 0.05, M.blue, px + s * 0.13, y + 1.82, z);
    }
  }

  function bicycle(x, z, base, turn) {
    const y = ground(x, z, base) + 0.33;
    const c = Math.cos(turn), s = Math.sin(turn);
    const tip = Math.atan2(ground(x + c * 0.52, z - s * 0.52, base) - ground(x - c * 0.52, z + s * 0.52, base), 1.04); // 前後の傾き
    if (Math.abs(tip) > 0.45) return; // 急な坂には止めない
    const spot = (d) => [x + c * d, z - s * d];
    const tube = (d1, h1, d2, h2, r, mat) => {
      const dx = d2 - d1, dy = h2 - h1;
      const g = new THREE.CylinderGeometry(r, r, Math.hypot(dx, dy), 6);
      g.rotateZ(-Math.atan2(dx, dy));
      const [px, pz] = spot((d1 + d2) / 2);
      put(g, mat, px, y + (h1 + h2) / 2, pz, 0, turn, 0);
    };
    for (const d of [-0.52, 0.52]) {
      const [px, pz] = spot(d);
      put(new THREE.TorusGeometry(0.31, 0.028, 6, 28), M.tyre, px, y, pz, 0, turn, 0);
      put(new THREE.TorusGeometry(0.275, 0.01, 4, 28), M.metal, px, y, pz, 0, turn, 0);
      for (let i = 0; i < 6; i++) tube(d - Math.cos(i * 0.52) * 0.27, -Math.sin(i * 0.52) * 0.27, d + Math.cos(i * 0.52) * 0.27, Math.sin(i * 0.52) * 0.27, 0.004, M.metal);
    }
    tube(-0.52, 0, -0.05, -0.02, 0.018, M.teal);
    tube(-0.52, 0, -0.18, 0.42, 0.016, M.teal);
    tube(-0.05, -0.02, -0.22, 0.52, 0.022, M.teal);
    tube(-0.05, -0.02, 0.38, 0.4, 0.022, M.teal);
    tube(0.52, 0, 0.32, 0.62, 0.02, M.metal);
    tube(0.32, 0.62, 0.22, 0.66, 0.018, M.black);
    for (const d of [-0.52, 0.52]) { // 泥よけと車軸
      const [px, pz] = spot(d);
      const fender = new THREE.TorusGeometry(0.345, 0.018, 6, 20, Math.PI * 0.75);
      fender.rotateZ(d < 0 ? 0.55 : 0.2);
      put(fender, M.paintSilver, px, y, pz, 0, turn, 0);
      put(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 10).rotateX(HALF), M.metal, px, y, pz, 0, turn, 0);
    }
    // チェーンケース、ペダル、荷台、スタンド、ハンドル
    tube(-0.52, 0.02, -0.05, 0.02, 0.028, M.paintSilver);
    const [cx, cz] = spot(-0.05);
    put(new THREE.TorusGeometry(0.08, 0.014, 6, 16), M.metal, cx, y - 0.02, cz, 0, turn, 0);
    tube(-0.05, -0.02, 0.03, -0.15, 0.012, M.metal);
    const [fx, fz] = spot(0.03);
    round(0.09, 0.028, 0.17, 0.01, M.black, fx, y - 0.16, fz, 0, turn, 0);
    for (const d of [-0.68, -0.56, -0.44]) {
      const [rx, rz] = spot(d);
      put(new THREE.BoxGeometry(0.022, 0.015, 0.2), M.metal, rx, y + 0.37, rz, 0, turn, 0);
    }
    tube(-0.7, 0.37, -0.28, 0.37, 0.009, M.metal);
    tube(-0.52, 0, -0.66, 0.37, 0.009, M.metal);
    tube(-0.4, -0.05, -0.52, -0.31, 0.012, M.metal);
    const [hx, hz] = spot(0.22);
    put(new THREE.CylinderGeometry(0.014, 0.014, 0.46, 8).rotateX(HALF), M.metal, hx, y + 0.66, hz, 0, turn, 0);
    for (const g of [-1, 1]) put(new THREE.CylinderGeometry(0.022, 0.022, 0.11, 10).rotateX(HALF), M.black, hx + s * g * 0.21, y + 0.66, hz + c * g * 0.21, 0, turn, 0);
    const [sx, sz] = spot(-0.23), [bx, bz] = spot(0.58);
    round(0.26, 0.06, 0.12, 0.025, M.black, sx, y + 0.55, sz, 0, turn, 0);
    put(basket(), wire, bx, y + 0.45, bz, 0, turn, 0); // 針金のかご(上はあいている)
    for (const g of [-1, 1]) { // ふちの太い針金
      put(new THREE.BoxGeometry(0.014, 0.014, 0.34).translate(g * 0.15, 0.1, 0), M.paintSilver, bx, y + 0.45, bz, 0, turn, 0);
      put(new THREE.BoxGeometry(0.3, 0.014, 0.014).translate(0, 0.1, g * 0.17), M.paintSilver, bx, y + 0.45, bz, 0, turn, 0);
    }
  }

  function pot(x, z, base, seed, size = 1) {
    const y = ground(x, z, base);
    cyl(0.17 * size, 0.12 * size, 0.26 * size, clay, x, y + 0.13 * size, z, 0, 0, 0, 20);
    cyl(0.19 * size, 0.185 * size, 0.045 * size, clay, x, y + 0.25 * size, z, 0, 0, 0, 20); // ふち
    cyl(0.165 * size, 0.165 * size, 0.012 * size, M.soil, x, y + 0.275 * size, z, 0, 0, 0, 20);
    cyl(0.16 * size, 0.17 * size, 0.025 * size, clay, x, y + 0.012, z, 0, 0, 0, 20); // 受け皿
    bush(x, y + 0.42 * size, z, 0.22 * size, seed);
    cyl(0.02 * size, 0.028 * size, 0.2 * size, M.wood, x, y + 0.34 * size, z, 0, 0, 0, 7); // 幹
    const petal = [M.white, M.red, M.yellow, M.orange][Math.abs(Math.floor(seed)) % 4];
    for (let i = 0; i < 6; i++) { // 花びら5枚の花
      const a = i * 2.4 + seed, fx = x + Math.sin(a) * 0.17 * size, fy = y + (0.5 + (i % 3) * 0.06) * size, fz = z + Math.cos(a) * 0.17 * size;
      for (let k = 0; k < 5; k++) {
        const g = new THREE.SphereGeometry(0.021 * size, 6, 4).scale(0.8, 0.22, 1.25).translate(0, 0, 0.022 * size).rotateX(-0.35).rotateY(k * 1.257).rotateX(0.9).rotateY(a).translate(fx, fy, fz);
        put(g, petal);
      }
      ball(0.009 * size, petal === M.yellow ? M.orange : M.yellow, fx, fy, fz, 6);
    }
  }

  function sandals(x, y, z, turn, mat) {
    for (const s of [-1, 1]) {
      round(0.11, 0.035, 0.27, 0.015, mat, x + s * 0.09, y, z, 0, turn, 0);
      box(0.1, 0.012, 0.03, M.black, x + s * 0.09, y + 0.025, z + 0.03, 0, turn, 0);
    }
  }

  // 郵便受け: 鉄の箱を角パイプの足に立てる。家ごとに色と形がちがう(銀・クリーム・こげ茶・古い赤)
  const coat = (color, metalness, roughness) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const boxPaint = [coat(0xb9bcbb, 0.5, 0.35), coat(0xe6dfc8, 0, 0.4), coat(0x3b3029, 0, 0.45), coat(0xa8382c, 0, 0.6)];
  const newsprint = coat(0xe8e4d8, 0, 0.9);
  function mailbox(x, z, base) {
    const y = ground(x, z, base), k = Math.abs(Math.round(x * 7 + z * 13)) % 4, paint = boxPaint[k];
    const top = y + 1.12, w = k === 3 ? 0.36 : 0.32, h = k === 3 ? 0.36 : 0.4, d = 0.24;
    // 足: 角パイプと、地面に埋めた台
    box(0.05, top - h - y, 0.05, M.metal, x, y + (top - h - y) / 2, z);
    box(0.16, 0.04, 0.16, M.concrete, x, y + 0.01, z);
    box(0.12, 0.012, 0.12, M.metal, x, top - h - 0.006, z); // 箱を受ける台
    // 箱
    round(w, h, d, 0.012, paint, x, top - h / 2, z);
    if (k === 3) box(w + 0.04, 0.03, d + 0.05, paint, x, top + 0.015, z, 0.06); // 古い型は屋根つき
    // 前: 差し入れ口のふた、取り出し扉の合わせ目、ダイヤル錠、表札
    const fz = z + d / 2;
    box(w * 0.7, 0.05, 0.016, paint, x, top - 0.06, fz + 0.008, -0.12); // 少し浮いたふた
    box(w * 0.7, 0.012, 0.004, M.black, x, top - 0.09, fz + 0.001); // ふたの下のすき間
    for (const s of [-1, 1]) box(0.004, h - 0.14, 0.003, M.black, x + s * (w / 2 - 0.02), top - h / 2 - 0.04, fz + 0.001);
    box(w - 0.04, 0.004, 0.003, M.black, x, top - h + 0.03, fz + 0.001);
    cyl(0.022, 0.022, 0.012, M.paintBlack || M.black, x + w * 0.28, top - h * 0.55, fz + 0.006, HALF, 0, 0, 14);
    cyl(0.01, 0.01, 0.016, M.metal, x + w * 0.28, top - h * 0.55, fz + 0.01, HALF, 0, 0, 8);
    box(0.12, 0.04, 0.004, M.white, x - w * 0.12, top - h * 0.55, fz + 0.003); // 名前のシール
    if ((Math.round(x * 3 + z)) % 3 === 0) box(0.18, 0.012, 0.09, newsprint, x, top - 0.05, fz + 0.03, -0.3); // 差しこまれたままの新聞
  }

  // 縁側でひと休み: 座布団、お盆、急須、湯のみ
  function teaTime(x, y, z, seed) {
    round(0.55, 0.09, 0.55, 0.04, cloth[(seed % 3) + 1], x, y + 0.05, z, 0, seed * 0.2, 0);
    box(0.5, 0.03, 0.34, M.dark, x + 0.75, y + 0.02, z);
    ball(0.09, M.teal, x + 0.66, y + 0.11, z, 10);
    cyl(0.015, 0.02, 0.12, M.teal, x + 0.77, y + 0.13, z, 0, 0, -0.9, 6);
    for (const d of [0.86, 0.95]) cyl(0.035, 0.028, 0.07, paper, x + d, y + 0.07, z + (d - 0.9) * 2, 0, 0, 0, 8);
  }

  function tools(x, z, base) {
    let y = ground(x, z, base);
    cyl(0.17, 0.13, 0.28, M.blue, x, y + 0.14, z, 0, 0, 0, 22); // バケツ
    put(new THREE.TorusGeometry(0.17, 0.012, 6, 24), M.blue, x, y + 0.28, z, HALF, 0, 0);
    put(new THREE.TorusGeometry(0.17, 0.006, 4, 20, Math.PI), M.metal, x, y + 0.27, z, -0.5, 0, 0); // 持ち手
    for (const [d, lean] of [[0.35, 0.12], [0.55, -0.08]]) {
      y = ground(x + d, z, base);
      cyl(0.022, 0.022, 1.5, M.straw, x + d, y + 0.7, z, lean, 0, 0, 6);
      box(0.3, 0.04, 0.12, M.metal, x + d, y + 1.42, z + Math.sin(lean) * 0.7);
    }
    y = ground(x - 0.55, z, base);
    box(0.5, 0.26, 0.36, M.yellow, x - 0.55, y + 0.13, z); // コンテナ
    for (const dz of [-0.175, 0.175]) box(0.52, 0.05, 0.03, M.yellow, x - 0.55, y + 0.285, z + dz);
    for (const dx of [-0.245, 0.245]) box(0.03, 0.05, 0.34, M.yellow, x - 0.55 + dx, y + 0.285, z);
    for (let i = 0; i < 4; i++) for (const dz of [-0.183, 0.183]) box(0.05, 0.14, 0.008, M.dark, x - 0.7 + i * 0.1, y + 0.13, z + dz);
    for (let i = 0; i < 6; i++) ball(0.09, i % 2 ? M.tomato : M.green, x - 0.68 + (i % 3) * 0.13, y + 0.32, z - 0.07 + Math.floor(i / 3) * 0.14, 8);
  }

  // 軒下に吊るした玉ねぎ
  function onions(x, y, z, n = 6) {
    for (let i = 0; i < n; i++) {
      cyl(0.006, 0.006, 0.35, M.straw, x + i * 0.22, y - 0.17, z, 0, 0, 0, 4);
      for (let k = 0; k < 3; k++) ball(0.065, M.orange, x + i * 0.22 + Math.sin(k * 2) * 0.04, y - 0.3 - k * 0.09, z + Math.cos(k * 2) * 0.04, 8);
    }
  }

  // 古タイヤ、ドラム缶、ブルーシート、立てかけた板
  function junk(x, z, base, seed) {
    const all = [-1.9, -0.7, 0.9, 2.1].flatMap((d) => [-0.9, 0.9].map((e) => ground(x + d, z + e, base)));
    if (Math.max(...all) - Math.min(...all) > 0.5) return; // 急な所には置かない
    let y = ground(x, z, base);
    for (let i = 0; i < 2 + (seed % 2); i++) put(new THREE.TorusGeometry(0.3, 0.12, 8, 16), M.tyre, x, y + 0.13 + i * 0.22, z, HALF, 0, 0);
    y = ground(x + 0.9, z, base) - 0.02;
    cyl(0.32, 0.32, 0.9, M.rust, x + 0.9, y + 0.45, z, 0, 0, 0, 14);
    for (const h of [0.25, 0.65]) cyl(0.335, 0.335, 0.05, M.metal, x + 0.9, y + h, z, 0, 0, 0, 14);
    y = ground(x - 1.3, z, base) - 0.05;
    round(1.3, 0.55, 0.9, 0.2, M.paintBlue, x - 1.3, y + 0.27, z, 0, seed * 0.4, 0);
    y = Math.max(ground(x + 1.8, z - 0.8, base), ground(x + 1.8, z + 0.8, base)); // 角材の上に重ねた板
    for (const s of [-1, 1]) { const g = ground(x + 1.8, z + s * 0.6, base); box(0.5, y + 0.08 - g + 0.05, 0.09, M.wood, x + 1.8, (y + 0.08 + g - 0.05) / 2, z + s * 0.6); }
    for (let i = 0; i < 6; i++) box(0.15, 0.03, 1.8, i % 3 ? M.wood : M.tin, x + 1.65 + (i % 3) * 0.16, y + 0.097 + Math.floor(i / 3) * 0.032, z + (i % 2) * 0.06, 0, ((i * 5) % 3 - 1) * 0.03, 0);
  }

  // ---- 煙突やお風呂の煙 ----
  const puffTexture = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const puffs = [];
  function smoke(x, y, z) {
    const p = world(x, z);
    const baseY = height(p.x, p.z) + y;
    for (let i = 0; i < 4; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture, transparent: true, depthWrite: false, color: 0xd9dbe0 }));
      scene.add(sprite);
      puffs.push({ sprite, x: p.x, y: baseY, z: p.z, phase: i / 4 + p.x * 0.01 });
    }
  }
  function update(t) {
    for (const p of puffs) {
      const k = (t * 0.09 + p.phase) % 1;
      p.sprite.position.set(p.x + k * k * 2.6 + Math.sin(t * 0.7 + p.phase * 9) * 0.15, p.y + k * 3.6, p.z + k * 0.7);
      p.sprite.scale.setScalar(0.35 + k * 1.5);
      p.sprite.material.opacity = 0.42 * Math.sin(Math.PI * Math.min(1, k * 1.05));
    }
  }

  // よしず: 葦を細い縄で編んだ日よけ。壁に立てかけ、すき間から光がもれる
  function yoshizu(x, y, z, width, tall) {
    const lean = 0.2;
    put(new THREE.PlaneGeometry(width, tall).translate(0, tall / 2, 0).rotateX(-lean), reed, x, y - 0.02, z);
    for (const dx of [-width / 2 + 0.05, width / 2 - 0.05]) put(new THREE.CylinderGeometry(0.018, 0.018, tall * 1.04, 6).translate(0, tall / 2, 0).rotateX(-lean), M.bamboo || M.wood, x + dx, y - 0.02, z + 0.01);
  }
  // 風鈴: ガラスの鈴と、風を受ける短冊
  function furin(x, y, z, seed) {
    put(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 4), M.black, x, y - 0.08, z);
    put(new THREE.SphereGeometry(0.055, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), bell, x, y - 0.2, z);
    put(new THREE.CylinderGeometry(0.002, 0.002, 0.16, 4), M.black, x, y - 0.3, z);
    put(new THREE.PlaneGeometry(0.06, 0.17), seed % 4 === 1 ? stripRed : stripBlue, x, y - 0.46, z);
  }
  return { junk, bush, laundry, bicycle, pot, sandals, mailbox, teaTime, tools, onions, smoke, yoshizu, furin, update };
}
