// 木: 近くは枝と葉を持つ本物の形、遠くはその木を撮影した絵(光の向きも計算する)で描く
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
let seed = 31;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const between = (a, b) => a + rand() * (b - a);

// 先が細くなる枝
function limb(from, to, r0, r1, sides) {
  const g = new THREE.CylinderGeometry(r1, r0, from.distanceTo(to), sides, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, to.clone().sub(from).normalize()));
  g.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
  return g;
}
// 根元: 根が張り出して、波打ちながら広がる
function foot(r, h = 0.7) {
  const g = new THREE.CylinderGeometry(r, r * 1.35, h, 14, 4, true), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), low = Math.max(0, 0.5 - p.getY(i) / h), a = Math.atan2(z, x), k = 1 + low ** 2 * (0.35 + 0.55 * Math.max(0, Math.sin(a * 5 + 0.7)));
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  g.computeVertexNormals();
  return g.translate(0, h / 2 - 0.2, 0);
}
// 小枝の板。root から dir の向きにのびる。shade は奥まった所の暗さ、normal は木全体の丸みに沿った向き
const side = new THREE.Vector3(), face = new THREE.Vector3(), basis = new THREE.Matrix4(), roll = new THREE.Quaternion();
function spray(root, dir, size, shade, normal, tilt, along = 0.44) {
  const g = new THREE.PlaneGeometry(size, size);
  side.crossVectors(dir, UP);
  if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
  side.normalize();
  face.crossVectors(side, dir).normalize();
  g.applyQuaternion(roll.setFromAxisAngle(X, tilt)).applyMatrix4(basis.makeBasis(dir, side.clone().negate(), face));
  g.translate(root.x + dir.x * size * along, root.y + dir.y * size * along, root.z + dir.z * size * along);
  const n = g.attributes.normal, p = g.attributes.position, c = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) {
    n.setXYZ(i, normal.x, normal.y, normal.z);
    c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = shade * (1 + THREE.MathUtils.clamp((p.getY(i) - root.y) / size, -0.5, 0.5) * 0.7); // 下側は影になる
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

// 広葉樹の樹形。kids は枝分かれの数、lean は開く角度、rise は上へ向かう強さ(マイナスは垂れる)
const SHAPES = [
  { len: 1.75, r: 0.21, kids: [6, 3, 3], lean: [[0.22, 0.75], [0.35, 0.8], [0.45, 1]], rise: [0.3, 0.12, -0.05], grow: [1.05, 0.72, 0.62], leader: 0, leaf: [0.62, 0.95] }, // けやき: ほうきを逆さにした形
  { len: 1.35, r: 0.24, kids: [5, 4, 3], lean: [[0.55, 1.1], [0.5, 1], [0.5, 1.1]], rise: [0.2, 0.06, -0.12], grow: [1.15, 0.72, 0.6], leader: 0.2, leaf: [0.62, 0.92] }, // さくら: 低く横に広がる
  { len: 2.4, r: 0.18, kids: [5, 3, 3], lean: [[0.5, 0.9], [0.4, 0.85], [0.45, 0.95]], rise: [0.2, 0.12, 0], grow: [0.78, 0.68, 0.64], leader: 0.1, leaf: [0.62, 0.98] }, // こなら: たてに長い
  { len: 1.2, r: 0.15, kids: [5, 4, 3], lean: [[0.65, 1.1], [0.6, 1], [0.6, 1.1]], rise: [0.1, -0.06, -0.06], grow: [1, 0.7, 0.58], leader: 0.25, leaf: [0.5, 0.78], flat: 0.55 }, // もみじ: 枝が段になる
  { len: 1.7, r: 0.1, kids: [3, 3, 3], lean: [[0.35, 0.7], [0.4, 0.85], [0.45, 0.95]], rise: [0.2, 0.08, -0.04], grow: [0.85, 0.7, 0.62], leader: 0.15, leaf: [0.55, 0.88], stems: 3 }, // 雑木: 株立ち
];
function broadleaf(shape, dense) {
  const S = SHAPES[shape];
  seed = 100 + shape * 977;
  const wood = [], tips = [];
  const push = (v) => new THREE.Vector3(v[0], v[1], v[2]);
  const grow = (from, dir, len, r, depth) => {
    const joints = depth < 2 ? 3 : 2, sides = [10, 7, 5, 3][depth], at = [from];
    let d = dir.clone();
    for (let i = 1; i <= joints; i++) { // くねりながらのびる
      d.add(push([between(-1, 1), between(-0.4, 0.5), between(-1, 1)]).multiplyScalar(depth ? 0.2 : 0.1)).normalize();
      at.push(at[i - 1].clone().addScaledVector(d, len / joints));
      wood.push(limb(at[i - 1], at[i], r * (1 - ((i - 1) / joints) * 0.4), r * (1 - (i / joints) * 0.4), sides));
      if (depth === 3 || (depth === 2 && i > 0)) tips.push([at[i], d.clone()]);
    }
    if (depth === 3) return;
    const kids = S.kids[depth], start = rand() * 7;
    for (let k = 0; k < kids; k++) {
      const a = start + (k / kids) * Math.PI * 2 + between(-0.35, 0.35), lean = k === 0 && S.leader ? S.leader : between(...S.lean[depth]);
      const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const next = d.clone().multiplyScalar(Math.cos(lean)).addScaledVector(out, Math.sin(lean));
      next.y += S.rise[depth];
      if (S.flat && depth) next.y *= S.flat;
      grow(at[k === 0 || depth === 0 ? joints - (k > kids / 2 ? 1 : 0) : joints - (k % 2)], next.normalize(), len * S.grow[depth] * between(0.82, 1.14), r * (depth ? 0.5 : 0.56), depth + 1);
    }
  };
  const stems = S.stems ?? 1;
  for (let k = 0; k < stems; k++) {
    const a = (k / stems) * 6.28 + 0.6, lean = stems > 1 ? between(0.14, 0.3) : 0.05;
    const base = push([stems > 1 ? Math.cos(a) * 0.13 : 0, 0, stems > 1 ? Math.sin(a) * 0.13 : 0]);
    wood.push(foot(S.r, 0.75).translate(base.x, 0, base.z));
    grow(base.setY(0.25), push([Math.cos(a) * lean, 1, Math.sin(a) * lean]).normalize(), S.len * between(0.9, 1.1), S.r, 0);
  }
  const box = new THREE.Box3().setFromPoints(tips.map((t) => t[0])), center = box.getCenter(new THREE.Vector3()), half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5).addScalar(0.35);
  const leaves = [];
  for (const [tip, along] of tips) {
    const n = dense * (0.75 + rand() * 0.5);
    for (let i = 0; i < n; i++) {
      const dir = along.clone().multiplyScalar(0.7).add(push([between(-1, 1), between(-0.75, 0.7), between(-1, 1)]));
      if (S.flat) dir.y *= 0.45;
      dir.normalize();
      const root = tip.clone().addScaledVector(dir, between(-0.12, 0.22)), out = root.clone().addScaledVector(dir, 0.35).sub(center).divide(half);
      const k = THREE.MathUtils.smoothstep(out.length(), 0.3, 1.1), low = THREE.MathUtils.smoothstep(out.y, -1.1, 0.6);
      const normal = out.clone().normalize().add(new THREE.Vector3(0, 0.45, 0)).add(push([between(-1, 1), between(-1, 1), between(-1, 1)]).multiplyScalar(0.28)).normalize();
      leaves.push(spray(root, dir, between(...S.leaf), (0.5 + 0.5 * k) * (0.68 + 0.32 * low) * between(0.82, 1.14), normal, between(-1, 1)));
    }
  }
  return [mergeGeometries(wood), mergeGeometries(leaves)];
}

// 杉: まっすぐな幹。枝は垂れてから先が上を向き、ところどころ枯れ枝が残る
function cedar(variant, dense) {
  seed = 700 + variant * 613;
  const H = 13 + variant * 1.5, bare = 2.8 + variant * 1.2;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const wood = [foot(0.27, 1), limb(V(0, 0.6, 0), V(0.05, H * 0.5, 0), 0.265, 0.17, 10), limb(V(0.05, H * 0.5, 0), V(0, H, 0), 0.17, 0.025, 6)];
  for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 1.4 + (i / 9) * bare; wood.push(limb(V(0, y, 0), V(Math.cos(a) * between(0.4, 0.9), y - 0.12, Math.sin(a) * between(0.4, 0.9)), 0.022, 0.006, 3)); } // 枯れ枝
  const leaves = [], count = Math.round(125 * dense);
  for (let i = 0; i < count; i++) {
    const t = i / count, y = bare + (H - bare) * t ** 0.92, a = i * 2.4 + between(-0.35, 0.35);
    const lump = 0.82 + 0.22 * Math.sin(a * 2 + y * 1.3) + between(-0.14, 0.14);
    const reach = (1.85 * (1 - t) ** 0.58 + 0.16) * (0.62 + 0.38 * Math.min(1, t / 0.16)) * lump;
    const dir = V(Math.cos(a), -0.34 + t * 0.85, Math.sin(a)).normalize(), root = V(0, y, 0);
    if (i % 2 === 0) wood.push(limb(root, root.clone().addScaledVector(dir, reach * 0.8), 0.03, 0.008, 3));
    const steps = reach > 0.95 ? 2 : 1;
    for (let k = 0; k < steps; k++) {
      const f = steps === 1 ? 0.25 : 0.22 + k * 0.4, at = root.clone().addScaledVector(dir, reach * f), size = between(0.95, 1.3) * (0.72 + 0.4 * (1 - t));
      const d = dir.clone().add(V(between(-0.35, 0.35), k ? 0.3 : -0.05, between(-0.35, 0.35))).normalize();
      const normal = dir.clone().multiplyScalar(0.85).add(V(0, 0.5, 0)).add(V(between(-1, 1), between(-1, 1), between(-1, 1)).multiplyScalar(0.4)).normalize();
      leaves.push(spray(at, d, size, (0.42 + 0.7 * f) * (0.66 + 0.34 * t) * between(0.8, 1.2), normal, between(-1.2, 1.2), 0.36));
    }
  }
  return [mergeGeometries(wood), mergeGeometries(leaves)];
}

// 松: 曲がった幹と横にのびる枝。葉は平たい雲のようにまとまる
function pine(dense) {
  seed = 4242;
  const V = (x, y, z) => new THREE.Vector3(x, y, z), wood = [foot(0.2, 0.7)], leaves = [];
  const line = [V(0, 0.2, 0), V(0.22, 1.2, 0.06), V(0.02, 2.1, -0.16), V(-0.3, 3.0, 0.04), V(-0.12, 3.9, 0.2), V(0.1, 4.7, 0.1)];
  for (let i = 1; i < line.length; i++) wood.push(limb(line[i - 1], line[i], 0.2 - (i - 1) * 0.033, 0.2 - i * 0.033, 9));
  const cloud = (c, w) => {
    const n = Math.round(w * 42 * dense);
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, r = Math.sqrt((i + 0.5) / n) * w, root = V(c.x + Math.cos(a) * r, c.y + 0.2 * (1 - (r / w) ** 2) + between(-0.07, 0.07), c.z + Math.sin(a) * r);
      const dir = V(Math.cos(a) * (0.3 + r), between(0.5, 1.5), Math.sin(a) * (0.3 + r)).normalize();
      leaves.push(spray(root, dir, between(0.36, 0.52), (0.66 + 0.34 * (r / w)) * between(0.8, 1.15), V(Math.cos(a) * r * 0.8, 0.9, Math.sin(a) * r * 0.8).normalize(), between(-1, 1), 0.1));
    }
  };
  for (let i = 0; i < 9; i++) {
    const t = 0.3 + (i / 9) * 0.68, k = t * (line.length - 1), j = Math.min(line.length - 2, Math.floor(k)), from = line[j].clone().lerp(line[j + 1], k - j), a = i * 2.5 + 0.4, reach = (2.1 - t * 1.35) * between(0.8, 1.15);
    const mid = from.clone().add(V(Math.cos(a) * reach * 0.5, 0.12, Math.sin(a) * reach * 0.5)), end = from.clone().add(V(Math.cos(a + 0.25) * reach, between(-0.12, 0.2), Math.sin(a + 0.25) * reach));
    wood.push(limb(from, mid, 0.075, 0.052, 6), limb(mid, end, 0.052, 0.02, 5));
    cloud(end, between(0.6, 0.85)); if (reach > 1.2) cloud(mid.clone().add(V(0, 0.16, 0)), 0.5);
  }
  cloud(line.at(-1).clone().add(V(0, 0.1, 0)), 0.8);
  return [mergeGeometries(wood), mergeGeometries(leaves)];
}

const ATLAS = 2048, CELL = 512;
const wind = { value: 0 }, center = { value: new THREE.Vector3(1e6, 0, 0) }, reach = { value: 34 };
// 近くの木と遠くの絵を、細かい点で少しずつ入れかえる
const GLOW = `#include <lights_fragment_end>
  reflectedLight.indirectDiffuse *= 1.5;
  #if NUM_DIR_LIGHTS > 0
    float through = 0.1 + 0.4 * max(0.0, -dot(normal, directionalLights[0].direction));
    reflectedLight.directDiffuse += directionalLights[0].color * BRDF_Lambert(material.diffuseColor * vec3(1.15, 1.2, 0.6)) * through;
  #endif`;
const FADE = `
  float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  varying float vFar;`;

export function createTrees(scene, renderer, { bark, leafMaps, light }) {
  reach.value = light ? 20 : 34;
  const dense = light ? 4 : 9;
  const broad = (shape, map) => ({ parts: broadleaf(shape, dense), map });
  const kinds = [ // 0 けやき、1 さくら、2 こなら、3 もみじ、4〜5 杉、6 松、7 雑木
    broad(0, leafMaps.broad), broad(1, leafMaps.broad), broad(2, leafMaps.broad), broad(3, leafMaps.maple),
    { parts: cedar(0, light ? 0.7 : 1.25), map: leafMaps.cedar }, { parts: cedar(1, light ? 0.7 : 1.25), map: leafMaps.cedar },
    { parts: pine(light ? 0.6 : 1), map: leafMaps.pine }, broad(4, leafMaps.broad),
  ];
  kinds.forEach((k, i) => {
    const b = new THREE.Box3().setFromBufferAttribute(k.parts[1].attributes.position), w = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) * 2;
    k.width = w * 1.06;
    k.height = b.max.y * 1.04;
    k.u = (i % 4) * 0.25;
    k.v = Math.floor(i / 4) * 0.5;
  });

  // ---- 遠くの絵を撮る ----
  const target = () => new THREE.WebGLRenderTarget(ATLAS, ATLAS / 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 });
  const colorAtlas = target(), normalAtlas = target();
  const shot = (body) => new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { map: { value: null }, plain: { value: new THREE.Color() }, useMap: { value: 0 } },
    vertexShader: `${'attribute vec3 color;'} varying vec2 vUv; varying vec3 vN, vC; uniform float useMap;
      void main() { vUv = uv; vN = normal; vC = useMap > 0.5 ? color : vec3(1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 plain; uniform float useMap; varying vec2 vUv; varying vec3 vN, vC;
      void main() { vec4 t = useMap > 0.5 ? texture2D(map, vUv) : vec4(plain, 1.0); if (t.a < 0.4) discard; ${body} }`,
  });
  const colorShot = shot('gl_FragColor = vec4(sqrt(t.rgb * vC), 1.0);'), normalShot = shot('gl_FragColor = vec4(normalize(vN) * 0.5 + 0.5, 1.0);');
  function bake() {
    const studio = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, 0, 0.1, 60);
    cam.position.z = 30;
    const before = renderer.getRenderTarget(), auto = renderer.autoClear, clear = renderer.getClearColor(new THREE.Color()).clone(), alpha = renderer.getClearAlpha();
    renderer.autoClear = false;
    renderer.setClearColor(0x000000, 0);
    for (const [rt, base] of [[colorAtlas, colorShot], [normalAtlas, normalShot]]) {
      rt.viewport.set(0, 0, ATLAS, ATLAS / 2);
      rt.scissorTest = false;
      renderer.setRenderTarget(rt);
      renderer.clear();
      for (const k of kinds) {
        studio.clear();
        k.parts.forEach((geo, n) => {
          const mat = base.clone();
          mat.uniforms.useMap.value = n;
          mat.uniforms.map.value = k.map;
          mat.uniforms.plain.value.set(0x574d42).multiplyScalar(0.75);
          studio.add(new THREE.Mesh(geo, mat));
        });
        Object.assign(cam, { left: -k.width / 2, right: k.width / 2, top: k.height, bottom: 0 });
        cam.updateProjectionMatrix();
        rt.viewport.set(k.u * ATLAS + 4, k.v * ATLAS / 2 + 4, CELL - 8, CELL - 8);
        renderer.setRenderTarget(rt);
        renderer.render(studio, cam);
      }
    }
    renderer.setRenderTarget(before);
    renderer.autoClear = auto;
    renderer.setClearColor(clear, alpha);
  }

  // ---- 遠くの木 ----
  const farMat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  farMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { atlas: { value: colorAtlas.texture }, normals: { value: normalAtlas.texture }, lodCenter: center, lodReach: reach });
    shader.vertexShader = `attribute vec4 cell; uniform vec3 lodCenter; varying vec2 vCell; varying vec3 vR, vU, vF; varying float vMirror, vFar;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', `
        vec3 base = instanceMatrix[3].xyz;
        float grown = length(instanceMatrix[0].xyz), tall = length(instanceMatrix[1].xyz);
        vec3 front = normalize(vec3(cameraPosition.x - base.x, 0.0, cameraPosition.z - base.z) + vec3(1e-4, 0.0, 0.0));
        vec3 right = vec3(front.z, 0.0, -front.x);
        vMirror = fract(base.x * 3.7 + base.z * 1.3) > 0.5 ? -1.0 : 1.0;
        vec3 transformed = base + right * position.x * cell.z * grown + vec3(0.0, uv.y * cell.w * tall, 0.0);
        vCell = cell.xy + vec2((uv.x - 0.5) * vMirror + 0.5, uv.y) * vec2(0.2461, 0.4922) + vec2(0.00195, 0.0039);
        vR = normalize((viewMatrix * vec4(right, 0.0)).xyz); vU = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); vF = normalize((viewMatrix * vec4(front, 0.0)).xyz);
        vFar = distance(base.xz, lodCenter.xz);`)
      .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(transformed, 1.0); gl_Position = projectionMatrix * mvPosition;')
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(transformed, 1.0);');
    shader.fragmentShader = `uniform sampler2D atlas, normals; uniform float lodReach; varying vec2 vCell; varying vec3 vR, vU, vF; varying float vMirror;\n${FADE}\n${shader.fragmentShader}`
      .replace('#include <map_fragment>', `
        if (smoothstep(lodReach - 5.0, lodReach, vFar) <= grain(gl_FragCoord.xy)) discard;
        vec4 shotColor = texture2D(atlas, vCell);
        vec2 dx = dFdx(vCell) * vec2(${ATLAS}.0, ${ATLAS / 2}.0), dy = dFdy(vCell) * vec2(${ATLAS}.0, ${ATLAS / 2}.0);
        float mip = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
        if (shotColor.a * (1.0 + mip * 0.28) < 0.5) discard;
        vec3 leafColor = shotColor.rgb / shotColor.a;
        diffuseColor.rgb = leafColor * leafColor;`)
      .replace('#include <normal_fragment_begin>', `
        vec3 local = texture2D(normals, vCell).rgb / max(shotColor.a, 0.01) * 2.0 - 1.0;
        vec3 normal = normalize(vR * local.x * vMirror + vU * local.y + vF * local.z);
        vec3 nonPerturbedNormal = normal;`)
      .replace('#include <lights_fragment_end>', GLOW);
  };

  // ---- 近くの木 ----
  const nearLeaf = new Map();
  const fadeIn = (material, key, sway) => {
    const old = material.onBeforeCompile;
    material.onBeforeCompile = (shader, r) => {
      old?.call(material, shader, r);
      Object.assign(shader.uniforms, { wind, lodCenter: center, lodReach: reach });
      shader.vertexShader = `uniform float wind; uniform vec3 lodCenter; varying float vFar;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 root = instanceMatrix[3].xyz;
        vFar = distance(root.xz, lodCenter.xz);
        ${sway ? `float bend = max(position.y - 1.5, 0.0) * 0.011;
        transformed.x += sin(wind * 1.5 + root.x * 0.25 + root.z * 0.18 + position.y * 0.5) * bend + sin(wind * 4.1 + position.x * 3.0 + position.z * 2.0) * 0.018;
        transformed.z += sin(wind * 1.2 + root.x * 0.11 - root.z * 0.3) * bend * 0.6;` : ''}`);
      shader.fragmentShader = `uniform float lodReach;\n${FADE}\n${shader.fragmentShader}`
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (smoothstep(lodReach - 5.0, lodReach, vFar) > grain(gl_FragCoord.xy)) discard;');
      // 葉の裏も表と同じ向きで光らせ、逆光では日が透ける
      if (sway) shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', `
        diffuseColor.rgb /= clamp(diffuseColor.a, 0.3, 1.0); // 縮小した絵に混ざる、透明な所の黒を取りのぞく
        vec2 texel = fwidth(vMapUv) * vec2(textureSize(map, 0));
        diffuseColor.a *= 1.0 + max(0.0, log2(max(texel.x, texel.y))) * 0.2; // 遠くでも葉がやせないように
        #include <alphatest_fragment>`).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);').replace('#include <lights_fragment_end>', GLOW);
    };
    material.customProgramCacheKey = () => key;
    return material;
  };
  fadeIn(bark, 'tree-wood', false);
  const leafMat = (map) => {
    if (!nearLeaf.has(map)) nearLeaf.set(map, fadeIn(new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide }), 'tree-leaf', true));
    return nearLeaf.get(map);
  };
  const ROOM = light ? 90 : 220;
  for (const k of kinds) {
    k.near = k.parts.map((geo, n) => {
      const mesh = new THREE.InstancedMesh(geo, n ? leafMat(k.map) : bark, ROOM);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 3), 3);
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    });
  }

  const all = [];
  const plant = (x, y, z, kind, size) => all.push({ x, y, z, kind, size, tall: size * between(0.92, 1.14), turn: rand() * 7, warm: rand(), tone: between(0.78, 1.18) });
  function finish() {
    const quad = new THREE.PlaneGeometry(1, 1), cells = new Float32Array(all.length * 4);
    const far = new THREE.InstancedMesh(quad, farMat, all.length);
    const c = new THREE.Color(), pos = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    all.forEach((t, i) => {
      const k = kinds[t.kind];
      t.matrix = new THREE.Matrix4().compose(pos.set(t.x, t.y, t.z), q.setFromAxisAngle(UP, t.turn), s.set(t.size, t.tall, t.size));
      const needle = t.kind > 3 && t.kind < 7;
      t.color = needle ? [t.tone * (0.96 + t.warm * 0.22), t.tone, t.tone * (0.94 - t.warm * 0.24)] : [t.tone * (0.74 + t.warm * 0.42), t.tone * 0.96, t.tone * (0.92 - t.warm * 0.34)];
      far.setMatrixAt(i, t.matrix);
      far.setColorAt(i, c.setRGB(...t.color));
      cells.set([k.u, k.v, k.width, k.height], i * 4);
    });
    quad.setAttribute('cell', new THREE.InstancedBufferAttribute(cells, 4));
    far.frustumCulled = false;
    far.renderOrder = 2;
    scene.add(far);
    bake();
  }
  const filled = new THREE.Vector2(1e9, 1e9);
  function update(t, focus) {
    wind.value = t;
    center.value.copy(focus);
    if (Math.hypot(focus.x - filled.x, focus.z - filled.y) < 2) return;
    filled.set(focus.x, focus.z);
    for (const k of kinds) k.n = 0;
    const c = new THREE.Color(), max = reach.value + 3;
    for (const tree of all) {
      if (Math.abs(tree.x - focus.x) > max || Math.abs(tree.z - focus.z) > max || Math.hypot(tree.x - focus.x, tree.z - focus.z) > max) continue;
      const k = kinds[tree.kind];
      if (k.n >= ROOM) continue;
      for (const mesh of k.near) { mesh.setMatrixAt(k.n, tree.matrix); mesh.setColorAt(k.n, c.setRGB(...tree.color)); }
      k.n++;
    }
    for (const k of kinds) {
      for (const mesh of k.near) {
        mesh.count = k.n;
        mesh.visible = k.n > 0;
        mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      }
    }
  }
  return { plant, finish, bake, update };
}
