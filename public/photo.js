// 実写の素材(Poly Haven, CC0)を読み込んで、描いた模様と差し替える
import * as THREE from 'three';
import { NOISE } from './kit.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const image = (name) => new THREE.ImageLoader().loadAsync(`assets/${name}_1k.jpg`);

function texture(source, color = false) {
  const t = new THREE.Texture(source);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
function canvas(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  return c;
}
async function set(id) {
  const [diff, normal, rough] = await Promise.all([image(`${id}_diff`), image(`${id}_nor_gl`), image(`${id}_rough`)]);
  return { diff, normal: texture(normal), rough: texture(rough) };
}
function apply(material, map, normal, rough, strength = 1) {
  material.map = map;
  material.bumpMap = null;
  material.normalMap = normal;
  material.normalScale.set(strength, strength);
  material.roughnessMap = rough;
  material.roughness = 1;
  material.needsUpdate = true;
}

// 真上から見た草: 暗い根元から明るい葉先へ重ねて描き、でこぼこも作る
function turf() {
  const size = 1024;
  const face = canvas(size, (g, s) => {
    g.fillStyle = '#2b2a20';
    g.fillRect(0, 0, s, s);
    g.lineCap = 'round';
    const N = 30000;
    for (let i = 0; i < N; i++) {
      const v = 44 + (i / N) * 120 + Math.random() * 46, straw = Math.random() < 0.13;
      g.strokeStyle = straw ? `rgb(${v * 1.2},${v * 1.02},${v * 0.66})` : `rgb(${v * 0.93},${v},${v * 0.7})`;
      g.lineWidth = 1 + Math.random() * 2.2;
      const x = Math.random() * s, y = Math.random() * s, a = Math.random() * 7, len = 12 + Math.random() * 30, b = a + (Math.random() - 0.5) * 1.4;
      for (const ox of x < 50 ? [0, s] : x > s - 50 ? [0, -s] : [0]) {
        for (const oy of y < 50 ? [0, s] : y > s - 50 ? [0, -s] : [0]) { // 端がつながるように
          g.beginPath();
          g.moveTo(x + ox, y + oy);
          g.quadraticCurveTo(x + ox + Math.cos(a) * len * 0.5, y + oy + Math.sin(a) * len * 0.5, x + ox + (Math.cos(a) + Math.cos(b)) * len * 0.5, y + oy + (Math.sin(a) + Math.sin(b)) * len * 0.5);
          g.stroke();
        }
      }
    }
  });
  const src = face.getContext('2d').getImageData(0, 0, size, size).data;
  let sum = 0;
  for (let i = 0; i < src.length; i += 64) sum += (src[i + 1] / 255) ** 2.2;
  const bumps = canvas(size, (g, s) => {
    const img = g.createImageData(s, s), at = (x, y) => src[(((y + s) % s) * s + ((x + s) % s)) * 4 + 1];
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const k = (y * s + x) * 4;
        img.data[k] = 128 + (at(x - 1, y) - at(x + 1, y)) * 0.6;
        img.data[k + 1] = 128 + (at(x, y + 1) - at(x, y - 1)) * 0.6;
        img.data[k + 2] = 255;
        img.data[k + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  });
  return { map: texture(face, true), normal: texture(bumps), mean: sum / (src.length / 64) };
}

// 地面: 草地は草の絵と場所ごとの色、土の所は写真の色を使う
async function ground(material) {
  const g = await set('forrest_ground_01');
  const grass = turf();
  const map = texture(g.diff, true);
  for (const t of [map, g.normal]) t.repeat.set(2, 2);
  for (const t of [map, g.normal, grass.map, grass.normal]) t.anisotropy = 4;
  material.map = map;
  material.normalMap = g.normal;
  material.normalScale.set(0.8, 0.8);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.turf = { value: grass.map };
    shader.uniforms.turfBumps = { value: grass.normal };
    shader.vertexShader = 'attribute float soil;\nvarying float vSoil;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSoil = soil;');
    shader.fragmentShader = 'varying float vSoil;\nuniform sampler2D turf, turfBumps;\n' + shader.fragmentShader
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', `
        vec2 tilted = mat2(0.8, 0.6, -0.6, 0.8) * vMapUv * 0.61; // 向きと大きさの違う2枚を混ぜ、繰り返しを隠す
        float wide = texture2D(turf, vMapUv * 0.083).g;
        float mixer = smoothstep(0.1, 0.3, wide);
        vec3 blades = mix(texture2D(turf, vMapUv).rgb, texture2D(turf, tilted).rgb, mixer) / ${grass.mean.toFixed(4)};
        float broad = clamp(wide / ${grass.mean.toFixed(4)}, 0.5, 1.6);
        vec3 grassy = vColor.rgb * clamp(blades, 0.0, 2.2) * mix(1.0, broad, 0.35);
        diffuseColor.rgb = grassy;
        if (vSoil > 0.01) diffuseColor.rgb = mix(grassy, mix(vec3(dot(texture2D(map, vMapUv).rgb, vec3(0.33))), texture2D(map, vMapUv).rgb, 0.45) * vColor.rgb * 2.7, vSoil);`)
      .replace('#include <normal_fragment_maps>', `
        vec3 mapN = texture2D(turfBumps, vMapUv).xyz;
        if (vSoil > 0.01) mapN = mix(mapN, texture2D(normalMap, vNormalMapUv).xyz, vSoil);
        mapN = mapN * 2.0 - 1.0;
        mapN.xy *= normalScale;
        normal = normalize(tbn * mapN);`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= 1.9; // 空全体からの光');
  };
  material.customProgramCacheKey = () => 'ground2';
  material.needsUpdate = true;
}

async function road(materials) {
  const a = await set('asphalt_02');
  for (const t of [a.normal, a.rough]) t.repeat.set(2, 2);
  for (const { material, lines, flat } of materials) {
    const map = texture(canvas(1024, (g, s) => {
      for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) g.drawImage(a.diff, (x * s) / 2, (y * s) / 2, s / 2, s / 2);
    }), true);
    apply(material, map, a.normal, a.rough, 1);
    // タイヤの通り道、道はしにたまった土、油のしみ、色のちがう補修あと
    const tracks = flat ? [9.5] : lines ? [0.15, 0.36, 0.64, 0.85] : [0.28, 0.72];
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec3 vRoad;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = `varying vec3 vRoad;${NOISE}\n` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float across = vMapUv.x;
        float wide = wNoise(vRoad.xz * 0.11) * 0.6 + wNoise(vRoad.xz * 0.43) * 0.4, fleck = wNoise(vRoad.xz * 6.5), grit = wNoise(vRoad.xz * 31.0);
        float rut = ${tracks.map((u) => `smoothstep(0.075, 0.0, abs(across - ${u} + (wide - 0.5) * 0.03))`).join(' + ')};
        diffuseColor.rgb *= 0.8 + wide * 0.36;
        diffuseColor.rgb *= 1.0 - rut * 0.13 * (0.6 + fleck * 0.7);
        vec2 cell = floor(vRoad.xz / vec2(9.0, 7.0)), inCell = fract(vRoad.xz / vec2(9.0, 7.0)); // 補修あと
        float luck = wHash(cell + 4.0);
        vec2 half_ = vec2(0.1, 0.07) + 0.16 * vec2(wHash(cell + 1.0), wHash(cell + 2.0)), away = abs(inCell - 0.5) - half_ + (fleck - 0.5) * 0.006;
        float patched = step(0.86, luck) * smoothstep(0.004, -0.004, max(away.x, away.y));
        diffuseColor.rgb *= 1.0 - patched * 0.24;
        diffuseColor.rgb *= 1.0 - 0.35 * step(0.86, luck) * smoothstep(0.006, 0.0, abs(max(away.x, away.y)));
        vec2 drop = fract(vRoad.xz / 3.7) - 0.5; // 油のしみ
        float oil = step(0.9, wHash(floor(vRoad.xz / 3.7) + 9.0)) * smoothstep(0.1, 0.02, length(drop) + (fleck - 0.5) * 0.07);
        diffuseColor.rgb *= 1.0 - oil * 0.4;
        float rim = min(across, 1.0 - across), dust = smoothstep(0.1, 0.0, rim + (fleck - 0.5) * 0.05 + (wide - 0.5) * 0.05);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.165, 0.11) * (0.7 + grit * 0.6), dust * 0.62);`);
    };
    material.customProgramCacheKey = () => `road${lines}${!!flat}`;
  }
}

async function roof(M) {
  const r = await set('roof_09');
  const tinted = (filter) => texture(canvas(1024, (g, s) => {
    g.filter = filter;
    g.drawImage(r.diff, 0, 0, s, s);
  }), true);
  M.tile.color.set(0xffffff);
  M.brownTile.color.set(0xffffff);
  apply(M.tile, tinted('grayscale(1) brightness(.62) contrast(1.15)'), r.normal, r.rough, 1.2);
  apply(M.brownTile, tinted('saturate(.7) brightness(.7)'), r.normal, r.rough, 1.2);
  M.tile.metalness = 0.3;
  M.mossTile.color.set(0xffffff);
  apply(M.mossTile, M.tile.map, r.normal, r.rough, 1.2);
}

async function planks(M) {
  const w = await set('weathered_brown_planks');
  apply(M.wood, texture(w.diff, true), w.normal, w.rough, 1);
  apply(M.sugi, M.wood.map, w.normal, w.rough, 1.3);
  M.sugi.color.set(0x7c6e66);
  M.wood.color.setScalar(1.45); // 元の板が暗いので持ち上げる
}

// 汚れた壁、さびたトタン、黒ずんだコンクリート
async function grime(M) {
  const jobs = [['rusty_corrugated_iron', [M.tin], 1.25], ['worn_plaster_wall', [M.plaster], 1.6], ['dirty_concrete', [M.concrete], 1.25]];
  for (const [id, materials, lift] of jobs) {
    const t = await set(id);
    const map = texture(id === 'rusty_corrugated_iron' ? canvas(1024, (g, s) => {
      g.filter = 'saturate(.42) brightness(.92)';
      g.drawImage(t.diff, 0, 0, s, s);
    }) : id !== 'worn_plaster_wall' ? t.diff : canvas(1024, (g, s) => {
      g.fillStyle = '#b5ad9c';
      g.fillRect(0, 0, s, s);
      g.globalAlpha = 0.17; // はがれの形が目立ちすぎないように
      g.filter = 'saturate(.6) brightness(1.2) blur(1.5px)';
      g.drawImage(t.diff, 0, 0, s, s);
    }), true);
    for (const material of materials) {
      apply(material, map, t.normal, t.rough, id === 'worn_plaster_wall' ? 0.45 : 1);
      material.color.setScalar(lift);
    }
  }
}

// 塗った鉄: さびの写真と、汚れたコンクリートの写真を重ねて、古びた塗装にする(ガスボンベ、給湯器、室外機、物置)
async function paintedIron(M) {
  const [rust, dirt] = await Promise.all([image('rusty_corrugated_iron_diff'), image('dirty_concrete_diff')]);
  const rnd = (i, n = 0) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
  // さびの写真を、しみの形に切りぬいて重ねる
  const corrode = (g, s, blobs, lift = 1.5) => {
    const layer = canvas(s, (q) => {
      for (const [x, y, rx, ry, a] of blobs) for (const ox of [0, s, -s]) {
        const k = q.createRadialGradient(0, 0, 0, 0, 0, 1);
        k.addColorStop(0, `rgba(0,0,0,${a})`); k.addColorStop(0.6, `rgba(0,0,0,${a * 0.75})`); k.addColorStop(1, 'rgba(0,0,0,0)');
        q.save(); q.translate(x + ox, y); q.scale(rx, ry); q.fillStyle = k; q.beginPath(); q.arc(0, 0, 1, 0, 7); q.fill(); q.restore();
      }
      q.globalCompositeOperation = 'source-in';
      q.filter = `brightness(${lift})`;
      q.drawImage(rust, 0, 0, s, s);
    });
    g.drawImage(layer, 0, 0);
  };
  const base = (g, s, color) => {
    g.fillStyle = color; g.fillRect(0, 0, s, s);
    g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.75; g.filter = 'grayscale(.5) brightness(1.75) contrast(1.15)';
    g.drawImage(dirt, 0, 0, s, s);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.filter = 'none';
  };
  const write = (g, str, x, y, size, color) => { g.fillStyle = color; g.font = `bold ${size}px \"Yu Gothic UI\", \"Hiragino Sans\", Meiryo, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, x, y); };
  const use = (material, map, rough) => { material.map = map; material.color.set(0xffffff); material.roughness = rough; material.needsUpdate = true; };
  const skin = texture(canvas(1024, (g, s) => { // ボンベ: 横がひと回り、縦が高さ1.25m
    base(g, s, '#b4b9b6');
    g.fillStyle = 'rgba(60,62,60,.35)'; g.fillRect(0, s * 0.5 - 6, s, 12); // 溶接のあと
    const blobs = [];
    for (let i = 0; i < 90; i++) blobs.push([rnd(i) * s, s * (0.94 + rnd(i, 1) * 0.06), 20 + rnd(i, 2) * 50, 10 + rnd(i, 3) * 34, 0.85]); // 底
    for (let i = 0; i < 46; i++) blobs.push([rnd(i, 4) * s, s * (0.49 + rnd(i, 5) * 0.03), 5 + rnd(i, 6) * 22, 3 + rnd(i, 7) * 7, 0.7]);
    for (let i = 0; i < 60; i++) blobs.push([rnd(i, 8) * s, rnd(i, 9) * s, 2 + rnd(i, 10) ** 3 * 22, 2 + rnd(i, 11) ** 2 * 34, 0.75]);
    for (let i = 0; i < 26; i++) blobs.push([rnd(i, 12) * s, s * (0.06 + rnd(i, 13) * 0.07), 8 + rnd(i, 14) * 30, 6 + rnd(i, 15) * 16, 0.7]); // 肩
    write(g, 'LPガス', s * 0.5, s * 0.33, 92, '#b3241c');
    write(g, '火気厳禁', s * 0.5, s * 0.42, 62, '#b3241c');
    g.fillStyle = '#f1efe4'; g.fillRect(s * 0.39, s * 0.56, s * 0.22, s * 0.13); g.strokeStyle = '#1d5a9c'; g.lineWidth = 5; g.strokeRect(s * 0.395, s * 0.565, s * 0.21, s * 0.12);
    write(g, '花灯り燃料店', s * 0.5, s * 0.592, 30, '#1d5a9c'); write(g, '充てん期限 2028-4', s * 0.5, s * 0.632, 22, '#222'); write(g, '質量 50kg', s * 0.5, s * 0.665, 22, '#222');
    for (const x of [0.1, 0.86]) { write(g, '燃', s * x, s * 0.36, 70, '#b3241c'); g.strokeStyle = '#b3241c'; g.lineWidth = 6; g.beginPath(); g.arc(s * x, s * 0.36, 54, 0, 7); g.stroke(); }
    corrode(g, s, blobs);
    for (let i = 0; i < 40; i++) { const x = rnd(i, 20) * s, y = rnd(i, 21) * s; g.strokeStyle = i % 2 ? 'rgba(235,235,228,.5)' : 'rgba(50,46,40,.4)'; g.lineWidth = 1 + rnd(i, 22) * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(i, 23) * 60 - 30, y + rnd(i, 24) * 70); g.stroke(); } // こすれ
  }), true);
  use(M.gas, skin, 0.6);
  const worn = (color, n) => texture(canvas(1024, (g, s) => {
    base(g, s, color);
    const blobs = [];
    for (let i = 0; i < 34; i++) blobs.push([rnd(i, n) * s, rnd(i, n + 1) * s, 2 + rnd(i, n + 2) ** 3 * 18, 3 + rnd(i, n + 3) ** 2 * 40, 0.7]);
    corrode(g, s, blobs);
  }), true);
  use(M.scuffed, worn('#e6e2d4', 30), 0.6);
  use(M.gasCap, M.scuffed.map, 0.6); M.gasCap.color.set(0x9ea5a3);
  use(M.shed, M.scuffed.map, 0.6); M.shed.color.set(0x8fa08c);
  // さびた鉄の部品は、写真そのもの
  use(M.rust, texture(canvas(1024, (g, s) => { g.filter = 'brightness(1.25) saturate(.55) blur(1px)'; g.drawImage(rust, 0, 0, s, s); g.filter = 'none'; g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.5; g.drawImage(dirt, 0, 0, s, s); }), true), 0.95);
  M.rust.metalness = 0.1;
}

// 線路の砂利、さびたシャッター、店の板の床、木の幹
async function details(M, bark, track) {
  const jobs = [['gravel_ground_01', M.gravel, 0.75], ['rusted_shutter', M.shutter, 1.2], ['wood_floor_worn', M.floor, 1.3], ['bark_brown_02', bark, 0.95]];
  await Promise.all(jobs.map(async ([id, material, lift]) => {
    const t = await set(id);
    apply(material, texture(t.diff, true), t.normal, t.rough, 1);
    material.color.setScalar(lift);
  }));
  const map = M.gravel.map.clone(), normal = M.gravel.normalMap.clone(); // 土の道
  apply(track, map, normal, M.gravel.roughnessMap, 1);
  track.color.set(0xd0bd98);
}

async function skyPhoto(sky) {
  const hdr = await new RGBELoader().loadAsync('assets/kloofendal_48d_partly_cloudy_puresky_2k.hdr');
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  // いちばん明るい所を太陽の向きにする
  const { data, width, height } = hdr.image;
  let best = -1, row = 0, col = 0;
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const i = (y * width + x) * 4;
      const v = THREE.DataUtils.fromHalfFloat(data[i]) + THREE.DataUtils.fromHalfFloat(data[i + 1]) + THREE.DataUtils.fromHalfFloat(data[i + 2]);
      if (v > best) { best = v; row = y; col = x; }
    }
  }
  const up = (0.5 - row / height) * Math.PI, around = (col / width - 0.5) * Math.PI * 2;
  sky.usePhoto(hdr, new THREE.Vector3(Math.cos(up) * Math.cos(around), Math.sin(up), Math.cos(up) * Math.sin(around)));
}

// 読み込めなかったものは、描いた模様のまま遊べる
export function applyPhotos({ terrain, roads, M, sky, bark, onSky }) {
  const jobs = [ground(terrain.userData.material), road(roads.userData.materials), roof(M), planks(M), grime(M), paintedIron(M), details(M, bark, roads.userData.track), skyPhoto(sky).then(onSky)];
  return Promise.allSettled(jobs).then((results) => results.forEach((r) => r.status === 'rejected' && console.error('素材を読み込めませんでした', r.reason)));
}
