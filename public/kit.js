// 建物を組み立てる道具と素材
import { breathe } from './loading.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { height, canvasTexture } from './terrain.js';

function speckle(g, s, base, colors, n, w, h) {
  g.fillStyle = base;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[i % colors.length];
    g.fillRect(Math.random() * s, Math.random() * s, w * (0.5 + Math.random()), h * (0.5 + Math.random()));
  }
}
// 1ピクセル単位の細かい粒(近づいたときのため)
function fine(g, s, amount) {
  const img = g.getImageData(0, 0, s, s), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = (Math.random() - 0.5) * amount;
    d[i] += v; d[i + 1] += v; d[i + 2] += v;
  }
  g.putImageData(img, 0, 0);
}
// 512の模様を倍の細かさで描く
const detailed = (draw, amount = 26, rx = 1, ry = 1) => canvasTexture(1024, (g, s) => {
  g.scale(2, 2);
  draw(g, s / 2);
  g.setTransform(1, 0, 0, 1, 0, 0);
  fine(g, s, amount);
}, rx, ry);
// 模様はそのまま凹凸にも使う
const textured = (map, bump = 2, extra = {}) => new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: bump, roughness: 0.92, ...extra });
const flat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });

export const NOISE = `
  float wHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float wNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(wHash(i), wHash(i + vec2(1, 0)), f.x), mix(wHash(i + vec2(0, 1)), wHash(i + vec2(1, 1)), f.x), f.y);
  }`;
// 雨だれ、泥はね、色あせ。tint の色が浮き、地面の近くほど汚れる
function weather(material, amount, tint = [0.3, 0.25, 0.19], splash = 1) {
  material.userData.lift = true;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = 'attribute float lift; varying float vLift; varying vec3 vSpot, vWallN;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = (modelMatrix * vec4(transformed, 1.0)).xyz; vLift = lift; vWallN = normal;');
    shader.fragmentShader = `varying float vLift; varying vec3 vSpot, vWallN;${NOISE}\n` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float along = abs(vWallN.x) > abs(vWallN.z) ? vSpot.z : vSpot.x;
      vec2 face = abs(vWallN.y) > 0.6 ? vSpot.xz : vec2(along, vSpot.y);
      // 大きなむらを中くらいと細かいむらでくずし、しみのふちをにじませる
      float small = wNoise(face * vec2(9.0, 7.0)), grain = wNoise(face * 43.0);
      float broad = wNoise(face * 0.5 + floor(vSpot.xz / 14.0) * 3.7) * 0.6 + wNoise(face * 1.7 + 5.0) * 0.28 + small * 0.12;
      // 雨だれ: 細い筋がゆらぎながら落ち、下へ行くほどうすくなる
      float drift = along + (wNoise(vec2(along * 2.3, vSpot.y * 1.1)) - 0.5) * 0.12;
      float streak = smoothstep(0.5, 0.9, wNoise(vec2(drift * 5.0, vSpot.y * 0.22))) * (0.35 + 0.65 * wNoise(vec2(drift * 26.0, vSpot.y * 0.5))) * smoothstep(0.1, 1.9, vLift) * step(abs(vWallN.y), 0.6);
      float dirt = clamp(streak * 0.62 + smoothstep(0.42, 0.85, broad) * 0.34, 0.0, 1.0) * (0.75 + grain * 0.5) * ${amount.toFixed(2)};
      diffuseColor.rgb *= 0.87 + 0.2 * broad + (small - 0.5) * 0.05 + (grain - 0.5) * 0.06;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(${tint.join(',')}) * 2.0, dirt);
      float wall = step(abs(vWallN.y), 0.6) * ${splash.toFixed(2)};
      float edge = 0.28 + broad * 0.55 + small * 0.18;
      float mud = smoothstep(edge, 0.0, vLift) * wall;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.125, 0.085) * (0.7 + small * 0.6), mud * (0.45 + grain * 0.35));
      diffuseColor.rgb *= 1.0 - 0.38 * wall * smoothstep(0.22, 0.0, vLift); // 地面にふれる所の暗がり
      float moss = smoothstep(0.5, 0.0, vLift + small * 0.25) * smoothstep(0.45, 0.8, broad) * wall;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.1, 0.03), moss * 0.7);`);
  };
  material.customProgramCacheKey = () => `weather${amount}${tint}${splash}`;
}
// 窓ガラス: 空が映り、その奥に部屋(壁・天井・家具・カーテン)が見える
const roomNight = { value: 0 };
function roomGlass(always) {
  const material = new THREE.MeshStandardMaterial({ color: 0x06080a, roughness: 0.04, metalness: 0, envMapIntensity: 1.5 });
  material.userData.lift = true;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.roomNight = roomNight;
    shader.vertexShader = 'attribute float lift; varying float vLift; varying vec3 vSpot, vWallN;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = (modelMatrix * vec4(transformed, 1.0)).xyz; vLift = lift; vWallN = normal;');
    shader.fragmentShader = `uniform float roomNight; varying float vLift; varying vec3 vSpot, vWallN;${NOISE}\n` + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      vec3 wn = normalize(vWallN), look = normalize(vSpot - cameraPosition);
      if (abs(wn.y) < 0.5) {
        vec3 wt = normalize(cross(vec3(0.0, 1.0, 0.0), wn));
        vec3 d = vec3(dot(look, wt), look.y, max(-dot(look, wn), 0.02));
        vec2 room = vec2(2.6, 2.55);
        vec2 spot = vec2(dot(vSpot, wt), vLift - 0.32), id = floor(spot / room), q = spot - id * room;
        float who = wHash(id + floor(dot(vSpot, wn) * 0.37) * 3.1 + floor(wn.xz * 5.0));
        vec3 far = vec3((d.x > 0.0 ? room.x - q.x : q.x) / max(abs(d.x), 1e-3), (d.y > 0.0 ? room.y - q.y : q.y) / max(abs(d.y), 1e-3), 2.7 / d.z);
        float reachT = min(far.x, min(far.y, far.z));
        vec3 hit = vec3(q, 0.0) + d * reachT;
        vec3 inside = mix(vec3(0.5, 0.43, 0.32), vec3(0.46, 0.48, 0.44), who);
        if (reachT == far.y) inside = d.y > 0.0 ? vec3(0.42, 0.34, 0.24) : vec3(0.34, 0.32, 0.17) * (0.85 + 0.15 * step(0.06, fract(hit.x / 0.9)));
        else if (reachT == far.z) { // 奥の壁: たんす、ふすま、掛け物
          float left = 0.2 + who * 0.9;
          if (hit.x > left && hit.x < left + 0.95 && hit.y < 1.5) inside = vec3(0.17, 0.095, 0.05) * (0.7 + 0.3 * step(0.05, fract(hit.y / 0.3)));
          else if (hit.x > left + 1.05 && hit.y < 1.85) inside = vec3(0.62, 0.57, 0.46) * (0.75 + 0.25 * step(0.03, fract(hit.x / 0.8)));
          else if (abs(hit.x - left - 0.45) < 0.2 && abs(hit.y - 1.95) < 0.16) inside = vec3(0.65, 0.62, 0.55);
        }
        float lampLit = ${always ? '1.0' : 'step(0.72, who)'} * roomNight;
        vec3 glowing = inside * (mix(0.2, 0.004, roomNight) * exp(-hit.z * 0.5) + lampLit * 1.25 / (0.5 + dot(hit - vec3(room.x * 0.5, 2.1, 1.3), hit - vec3(room.x * 0.5, 2.1, 1.3)) * 0.45) * vec3(1.0, 0.78, 0.5));
        // カーテン: 両わきに寄せたものと、薄いレース
        float folds = 0.72 + 0.28 * sin(spot.x * 46.0 + sin(spot.x * 13.0) * 2.0);
        float open = 0.14 + 0.3 * fract(who * 7.3);
        float drawn = step(0.5 - open * 0.5, abs(q.x / room.x - 0.5));
        vec3 cloth = mix(vec3(0.6, 0.55, 0.44), fract(who * 13.0) > 0.5 ? vec3(0.34, 0.42, 0.36) : vec3(0.56, 0.4, 0.32), fract(who * 3.7));
        float clothLight = mix(0.34, 0.006, roomNight) + lampLit * 0.5;
        glowing = mix(glowing, vec3(0.75, 0.76, 0.74) * folds * clothLight, fract(who * 5.1) > 0.45 ? 0.62 : 0.0);
        glowing = mix(glowing, cloth * folds * clothLight, drawn);
        totalEmissiveRadiance += glowing;
      }`);
  };
  material.customProgramCacheKey = () => `room${always}`;
  return material;
}

function materials() {
  const M = {
    thatch: textured(detailed((g, s) => {
      speckle(g, s, '#8a7550', ['#a8915f', '#6d5a3c', '#c4ad78', '#594a32'], 22000, 2, 18);
      g.fillStyle = 'rgba(40,30,15,.28)';
      for (let y = 0; y < s; y += 84) g.fillRect(0, y, s, 7);
    }, 30, 4, 2), 6),
    wood: textured(detailed((g, s) => {
      speckle(g, s, '#5e432e', ['#6f5138', '#4a3424', '#7b5c40'], 3500, 2, 60);
      g.fillStyle = '#2a1d14';
      for (let x = 0; x < s; x += 64) g.fillRect(x, 0, 4, s);
    }), 3),
    plaster: textured(detailed((g, s) => speckle(g, s, '#e9e4d6', ['#ddd6c4', '#f2eee2'], 16000, 2, 2), 22), 2),
    tile: textured(canvasTexture(512, (g, s) => {
      for (let x = 0; x < s; x += 64) {
        const grad = g.createLinearGradient(x, 0, x + 64, 0);
        grad.addColorStop(0, '#272b32'); grad.addColorStop(0.5, '#7b838e'); grad.addColorStop(1, '#272b32');
        g.fillStyle = grad;
        g.fillRect(x, 0, 64, s);
      }
      for (let y = 0; y < s; y += 80) {
        g.fillStyle = 'rgba(0,0,0,.5)';
        g.fillRect(0, y, s, 7);
        g.fillStyle = 'rgba(255,255,255,.14)';
        g.fillRect(0, y + 7, s, 3);
      }
    }), 5, { metalness: 0.25, roughness: 0.5 }),
    brownTile: null,
    stone: textured(detailed((g, s) => speckle(g, s, '#8d8f8a', ['#a5a7a0', '#70736d', '#97998f', '#bbbcb4'], 14000, 4, 4), 50), 4),
    block: textured(canvasTexture(512, (g, s) => {
      speckle(g, s, '#aaa9a3', ['#bab9b2', '#989791'], 9000, 3, 3);
      g.fillStyle = '#77766f';
      for (let y = 0; y < s; y += 128) {
        g.fillRect(0, y, s, 6);
        for (let x = (y / 128) % 2 ? 0 : 128; x < s; x += 256) g.fillRect(x, y, 6, 128);
      }
    }, 2, 1), 5),
    concrete: textured(detailed((g, s) => speckle(g, s, '#b4b2ac', ['#c2c0ba', '#a19f99'], 12000, 3, 3), 34), 2),
    mortar: textured(detailed((g, s) => speckle(g, s, '#bfb8a6', ['#cbc4b2', '#aca593', '#d2ccbc', '#a39c8a'], 30000, 2, 2), 34), 4), // 吹き付けの壁
    earth: textured(detailed((g, s) => { // わらの混ざった土壁
      speckle(g, s, '#a48a62', ['#b0966c', '#94794f', '#ab9068'], 9000, 3, 3);
      for (let i = 0; i < 1500; i++) { g.save(); g.translate(Math.random() * s, Math.random() * s); g.rotate(Math.random() * 3); g.fillStyle = i % 2 ? '#c4ab7c' : '#86704c'; g.fillRect(0, 0, 5 + Math.random() * 7, 1); g.restore(); }
    }, 26), 3),
    shitami: textured(detailed((g, s) => { // 押縁でおさえた下見板
      speckle(g, s, '#56453a', ['#5f4d40', '#4a3a30', '#67564a'], 3500, 70, 2);
      const row = s / 14, col = s / 7;
      for (let y = 0; y < 14; y++) {
        const lap = g.createLinearGradient(0, y * row, 0, (y + 1) * row);
        lap.addColorStop(0, 'rgba(255,240,220,.1)'); lap.addColorStop(0.8, 'rgba(0,0,0,.05)'); lap.addColorStop(1, 'rgba(0,0,0,.62)');
        g.fillStyle = lap;
        g.fillRect(0, y * row, s, row + 0.5);
      }
      for (let x = 0; x < 7; x++) {
        g.fillStyle = '#6b594b'; g.fillRect(x * col, 0, 5, s);
        g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x * col + 5, 0, 3, s);
      }
    }, 16), 4),
    shoji: textured(canvasTexture(256, (g, s) => {
      g.fillStyle = '#f3ecd8';
      g.fillRect(0, 0, s, s);
      g.fillStyle = '#4a3424';
      for (let x = 0; x <= s; x += s / 4) g.fillRect(x - 5, 0, 10, s);
      for (let y = 0; y <= s; y += s / 5) g.fillRect(0, y - 3, s, 6);
    }), 1, { emissive: 0xffc36a, emissiveIntensity: 0 }),
    glass: flat(0x3a4448, { metalness: 0.92, roughness: 0.04, envMapIntensity: 1.5 }),
    litGlass: flat(0x4a5254, { metalness: 0.75, roughness: 0.07, emissive: 0xffd08a, emissiveIntensity: 0, envMapIntensity: 2 }),
    clear: flat(0xbfe4ee, { transparent: true, opacity: 0.22, roughness: 0.03, metalness: 0.4, depthWrite: false }),
    glow: flat(0xfff6dc, { emissive: 0xfff0cc, emissiveIntensity: 0.6 }),
    lamp: flat(0xfff2d0, { emissive: 0xffdf9a, emissiveIntensity: 0 }),
    dark: flat(0x33241a), red: flat(0xbc3b2a), straw: flat(0xc9ab62), white: flat(0xf2efe6),
    black: flat(0x25262a), soil: flat(0x6e5236), green: flat(0x3f7a30), melon: flat(0x2f6f30),
    tomato: flat(0xd8432c), blue: flat(0x3d5c8f), yellow: flat(0xf0bd2e), teal: flat(0x1f8a7d), orange: flat(0xe8792c),
    metal: flat(0xa2a4a4, { metalness: 0.5, roughness: 0.4 }),
    tyre: flat(0x17171a, { roughness: 0.95 }),
    rust: flat(0x7a4a32, { metalness: 0.35, roughness: 0.75 }),
    paintRed: flat(0xc0342c, { metalness: 0.05, roughness: 0.22 }),
    paintWhite: flat(0xeceae4, { metalness: 0.02, roughness: 0.3 }),
    paintBlue: flat(0x2b5ea8, { metalness: 0.05, roughness: 0.22 }),
    paintSilver: flat(0xa9abab, { metalness: 0.4, roughness: 0.25 }),
    paintBlack: flat(0x1a1a1c, { metalness: 0.05, roughness: 0.18 }),
    paintGreen: flat(0x5d8a6a, { metalness: 0.05, roughness: 0.25 }),
  };
  M.leaf = flat(0x5a9636, { side: THREE.DoubleSide });
  // 色だけの部品にも細かいざらつきを付ける
  const grain = canvasTexture(256, (g, s) => {
    g.fillStyle = '#f4f4f4';
    g.fillRect(0, 0, s, s);
    fine(g, s, 16);
  });
  for (const name of ['dark', 'white', 'soil', 'straw', 'red', 'blue', 'yellow', 'teal', 'orange', 'green']) {
    M[name].map = M[name].bumpMap = grain;
    M[name].bumpScale = 1.2;
    M[name].userData.size = 0.8;
  }
  // さびたトタン
  M.tin = textured(detailed((g, s) => {
    for (let x = 0; x < s; x += 32) {
      const grad = g.createLinearGradient(x, 0, x + 32, 0);
      grad.addColorStop(0, '#5f6668'); grad.addColorStop(0.5, '#a8b0b0'); grad.addColorStop(1, '#5f6668');
      g.fillStyle = grad;
      g.fillRect(x, 0, 32, s);
    }
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(${130 + (i % 3) * 20},${62 + (i % 4) * 9},30,${0.18 + (i % 5) * 0.1})`;
      g.beginPath();
      g.ellipse(Math.random() * s, Math.random() * s, 5 + Math.random() * 26, 10 + Math.random() * 60, 0, 0, 7);
      g.fill();
    }
  }, 30), 4, { metalness: 0.3, roughness: 0.6, side: THREE.DoubleSide });
  M.tin.userData.size = 2;
  // 色だけの部品は1つの素材にまとめて、描く回数を減らす
  M.flat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.66, map: grain });
  M.flat.userData.size = 0.8;
  for (const name of ['dark', 'white', 'soil', 'straw', 'red', 'blue', 'yellow', 'teal', 'orange', 'green', 'black', 'melon', 'tomato']) M[name].userData.tone = M[name].color;
  M.brownTile = M.tile.clone();
  M.gravel = M.stone.clone();
  M.shutter = flat(0x7d776c, { metalness: 0.3, roughness: 0.7 });
  M.floor = flat(0x6a4e34);
  M.gravel.userData.size = M.shutter.userData.size = M.floor.userData.size = 2.4;
  M.brownTile.color.set(0xd19a7a);
  // 模様の大きさ(m)。大きな面でも引き伸ばされないようにする
  for (const [name, size] of [['concrete', 3], ['stone', 2.5], ['block', 0.8], ['plaster', 3], ['wood', 3], ['mortar', 2.4], ['earth', 2.4], ['shitami', 3.1]]) {
    M[name].map.repeat.set(1, 1);
    M[name].userData.size = size;
  }
  M.stone.color.set(0xa39f90); // 雨風で黒ずんだ石
  M.sugi = M.wood.clone(); // 焼杉の板
  M.sugi.color.set(0x5a4e46);
  M.window = roomGlass(false);
  M.windowLit = roomGlass(true);
  M.roomNight = roomNight;
  M.mossTile = M.tile.clone();
  weather(M.mossTile, 1, [0.26, 0.36, 0.1], 0);
  for (const name of ['tile', 'brownTile']) weather(M[name], 0.75, [0.36, 0.35, 0.3], 0); // 瓦の日焼けとすす
  for (const name of ['plaster', 'mortar', 'earth']) weather(M[name], 0.9);
  for (const name of ['wood', 'sugi', 'block', 'concrete', 'shitami']) weather(M[name], 0.7);
  weather(M.tin, 0.7, [0.42, 0.24, 0.12]);
  // 麦わら帽子の編み目
  M.hat = new THREE.MeshStandardMaterial({ color: 0xd6bd84, roughness: 0.95, side: THREE.DoubleSide, map: canvasTexture(128, (g, s) => { for (let y = 0; y < s; y += 8) for (let x = 0; x < s; x += 8) { const v = 185 + ((x * 7 + y * 13) % 60); g.fillStyle = `rgb(${v},${v * 0.96},${v * 0.85})`; g.fillRect(x, y, 8, 8); g.fillStyle = 'rgba(70,50,20,.45)'; g.fillRect(x + ((y / 8) % 2 ? 0 : 6), y, 2, 8); g.fillRect(x, y + 6, 8, 2); } }, 6, 2) });
  M.hedge = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  // 公園や校庭の砂地: 小石、ふみ跡、ほうきの筋、しめった所
  M.sand = new THREE.MeshStandardMaterial({ roughness: 1, color: 0xd2bd96 });
  M.sand.map = M.sand.bumpMap = canvasTexture(1024, (g, s) => {
    g.fillStyle = '#d8d4cc'; g.fillRect(0, 0, s, s);
    const spot = (x, y, r, draw) => { for (const a of [0, s, -s]) for (const b of [0, s, -s]) if (x + a > -r && x + a < s + r && y + b > -r && y + b < s + r) draw(x + a, y + b); };
    for (let i = 0; i < 60; i++) { const r = 50 + Math.random() * 130, dark = Math.random() < 0.6; spot(Math.random() * s, Math.random() * s, r, (x, y) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, dark ? 'rgba(120,105,85,.16)' : 'rgba(255,250,238,.16)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }); }
    for (let i = 0; i < 46; i++) { const a = Math.random() * 7; spot(Math.random() * s, Math.random() * s, 20, (x, y) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(95,80,60,.17)'; g.beginPath(); g.ellipse(0, -7, 6, 10, 0, 0, 7); g.ellipse(0, 10, 5, 6, 0, 0, 7); g.fill(); g.restore(); }); }
    for (let i = 0; i < 60000; i++) { const v = 130 + Math.random() * 125; g.fillStyle = `rgba(${v},${v * 0.96},${v * 0.9},.5)`; g.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 1.6, 1 + Math.random() * 1.6); }
    for (let i = 0; i < 900; i++) { const x = Math.random() * s, y = Math.random() * s, r = 1.2 + Math.random() * 2.6; g.fillStyle = 'rgba(70,60,48,.5)'; g.beginPath(); g.arc(x + 1, y + 1.4, r, 0, 7); g.fill(); const v = 150 + Math.random() * 90; g.fillStyle = `rgb(${v},${v * 0.97},${v * 0.92})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  });
  M.sand.bumpScale = 1.5;
  M.sand.userData.size = 3.4;
  // 塗装した鉄: 写真が読み込まれると、汚れとさびが付く
  M.gas = flat(0x9aa0a0, { roughness: 0.55 });
  M.gasCap = flat(0x8d9393, { roughness: 0.55, side: THREE.DoubleSide });
  M.scuffed = flat(0xd8d5ca, { roughness: 0.5 });
  M.scuffed.userData.size = 1.3;
  M.shed = flat(0x7e8c7c, { roughness: 0.55 });
  M.shed.userData.size = 1.3;
  M.rust.userData.size = 0.9;
  // 線路の砕いた石
  M.ballast = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  M.ballast.map = M.ballast.bumpMap = canvasTexture(512, (g, s) => {
    g.fillStyle = '#2c2925'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2600; i++) {
      const x = Math.random() * s, y = Math.random() * s, r = 5 + Math.random() * 9, v = 92 + Math.random() * 88, warm = Math.random() < 0.35 ? 0.82 : 0.95, turn = Math.random() * 7, n = 5 + (i % 3);
      for (const a of [0, s, -s]) for (const b of [0, s, -s]) {
        if (x + a < -r || x + a > s + r || y + b < -r || y + b > s + r) continue;
        const shape = (k, color, o) => { g.fillStyle = color; g.beginPath(); for (let j = 0; j < n; j++) { const q = turn + (j / n) * 6.283, l = r * k * (0.75 + ((j * 7 + i) % 5) * 0.09); g.lineTo(x + a + o + Math.cos(q) * l, y + b + o + Math.sin(q) * l); } g.fill(); };
        shape(1.12, 'rgba(18,16,14,.75)', 1.5); shape(1, `rgb(${v * 0.97},${v * 0.93 * (warm + 0.05)},${v * warm * 0.9})`, 0); shape(0.5, 'rgba(255,250,240,.13)', -r * 0.2);
      }
    }
  });
  M.ballast.bumpScale = 5;
  M.ballast.userData.size = 1.5;
  M.leaf.userData.soft = true; // 草や葉は通り抜けられる
  return M;
}

// 向きと色は小さな数で持ち、画面へ送ったあとの控えは捨てる(メモリの節約)
function compact(geo) {
  const small = (name, Type, k) => {
    const a = geo.attributes[name];
    if (!a) return;
    const out = new Type(a.count * 4);
    for (let i = 0; i < a.count; i++) { out[i * 4] = Math.round(a.getX(i) * k); out[i * 4 + 1] = Math.round(a.getY(i) * k); out[i * 4 + 2] = Math.round(a.getZ(i) * k); out[i * 4 + 3] = k; }
    geo.setAttribute(name, new THREE.BufferAttribute(out, 4, true));
  };
  small('normal', Int8Array, 127);
  small('color', Uint8Array, 255);
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  for (const a of [...Object.values(geo.attributes), geo.index]) a?.onUpload(function () { this.array = null; });
  return geo;
}

export function createKit(scene, obstacles) {
  const M = materials();
  const parts = new Map();
  const matrix = new THREE.Matrix4(), quat = new THREE.Quaternion(), euler = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  let origin = new THREE.Matrix4();
  let cell = '0,0', nook = '0,0'; // nook は小物用の細かい区画
  const PLOT = 45, CELL = 140; // 小物をまとめる区画 / 建物の部品をまとめる区画(広いほど描く回数が減る)

  let fine = false; // true の間に置いた部品は、近くだけで描く
  // 当たり判定用に、部品の外形(上から見た四角か円と、上下の高さ)を控える
  const shapes = [], mirrors = [], corner = new THREE.Vector3(), part = new THREE.Box3();
  function outline(geo, local) {
    geo.computeBoundingBox();
    const b = geo.boundingBox, upright = Math.abs(matrix.elements[5]) > 0.995;
    let frame = origin;
    if (upright) { part.copy(b); frame = matrix; } else part.copy(b).applyMatrix4(local); // 寝かせた部品は、基準の向きの四角で囲む
    const e = frame.elements, c = part.getCenter(corner).applyMatrix4(frame);
    const w = (part.max.x - part.min.x) / 2, d = (part.max.z - part.min.z) / 2, h = (part.max.y - part.min.y) / 2 * Math.abs(e[5]);
    if (Math.max(w, d) < 0.03) return;
    const o = { x: c.x, z: c.z, y0: c.y - h, y1: c.y + h };
    if (upright && /^(Cylinder|Cone|Sphere)/.test(geo.type) && Math.abs(w - d) < 0.01) o.r = w;
    else Object.assign(o, { turn: Math.atan2(-e[2], e[0]), w, d });
    shapes.push(o);
  }
  // ---- 看板の絵を大きな1枚(アトラス)にまとめる。看板ごとに描き分けずにすむので、ずっと軽くなる ----
  const PAGE = 2048, PAD = 4, sheets = new Map(), atlasMats = new Map(), pages = [];
  function newPage() {
    const c = document.createElement('canvas');
    c.width = c.height = PAGE;
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const page = { c, g: c.getContext('2d'), map, x: 0, y: 0, row: 0 };
    pages.push(page);
    return page;
  }
  // 絵を置く場所を決めて描く。小さい看板は、近くで見ても十分な細かさまで縮める
  function sheetOf(mat, geo) {
    if (sheets.has(mat)) return sheets.get(mat);
    const { canvas, size } = mat.userData.sheet;
    const k = Math.min(1, Math.max(64, size * 400) / Math.max(canvas.width, canvas.height));
    const w = Math.max(8, Math.round(canvas.width * k)), h = Math.max(8, Math.round(canvas.height * k));
    let page = pages.at(-1) || newPage();
    if (page.x + w + PAD * 2 > PAGE) { page.x = 0; page.y += page.row; page.row = 0; }
    if (page.y + h + PAD * 2 > PAGE) { page = newPage(); }
    const x = page.x + PAD, y = page.y + PAD, g = page.g;
    // ふちを外へのばしておく(遠くで縮めたとき、となりの絵の色がにじまない)
    g.drawImage(canvas, 0, 0, canvas.width, 1, x, y - PAD, w, PAD);
    g.drawImage(canvas, 0, canvas.height - 1, canvas.width, 1, x, y + h, w, PAD);
    g.drawImage(canvas, 0, 0, 1, canvas.height, x - PAD, y, PAD, h);
    g.drawImage(canvas, canvas.width - 1, 0, 1, canvas.height, x + w, y, PAD, h);
    g.drawImage(canvas, 0, 0, canvas.width, canvas.height, x, y, w, h);
    page.x += w + PAD * 2;
    page.row = Math.max(page.row, h + PAD * 2);
    const s = { page, u0: x / PAGE, v0: 1 - (y + h) / PAGE, du: w / PAGE, dv: h / PAGE };
    sheets.set(mat, s);
    return s;
  }
  // 光り方(昼と夜)は看板ごとに角へ持たせ、素材は1枚の絵につき1つにする
  const nightGlow = { value: 0 };
  function atlasMaterial(mat, page) {
    const { cut } = mat.userData.sheet, key = `${pages.indexOf(page)}|${cut}|${mat.side}`;
    if (!atlasMats.has(key)) {
      const m = new THREE.MeshStandardMaterial({ map: page.map, emissive: 0xffffff, emissiveMap: page.map, emissiveIntensity: 1, roughness: 0.5, alphaTest: mat.alphaTest, side: mat.side });
      m.onBeforeCompile = (shader) => {
        shader.uniforms.nightGlow = nightGlow;
        shader.vertexShader = 'attribute vec2 glow2;\nvarying float vGlow;\nuniform float nightGlow;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = mix(glow2.x, glow2.y, nightGlow);');
        shader.fragmentShader = 'varying float vGlow;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vGlow;');
      };
      m.customProgramCacheKey = () => 'atlas';
      atlasMats.set(key, m);
    }
    return atlasMats.get(key);
  }
  const setGlow = (amount) => { nightGlow.value = amount; };
  const atlasable = (mat, geo) => {
    const sheet = mat.userData.sheet, uv = geo.attributes.uv;
    // あとから色や透け方を変えた看板は、そのまま別に描く
    if (!sheet || !uv || mat.userData.breeze || mat.transparent || mat.color.getHex() !== 0xffffff || mat.emissive.getHex() !== 0xffffff || mat.envMapIntensity !== 1 || mat.metalness !== 0 ||mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile ||mat.map?.repeat.x !== 1 || mat.map?.repeat.y !== 1) return false;
    for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); if (u < -0.001 || u > 1.001 || v < -0.001 || v > 1.001) return false; }
    return true;
  };

  function put(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    quat.setFromEuler(euler.set(rx, ry, rz));
    const local = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), quat, one);
    matrix.multiplyMatrices(origin, local);
    if (!mat.userData.soft) outline(geo, local);
    let g = geo;
    if (geo.index) { // 同じ角は共有して持つ(メモリの節約)。元の形は使い回されるので、写しを動かす
      g = new THREE.BufferGeometry().setIndex(geo.index);
      for (const name in geo.attributes) g.setAttribute(name, geo.attributes[name].clone());
    }
    if (atlasable(mat, g)) {
      if (!geo.index) { g = geo.clone(); }
      const s = sheetOf(mat, g), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, s.u0 + uv.getX(i) * s.du, s.v0 + uv.getY(i) * s.dv);
      const { glow, night } = mat.userData.sheet, gl2 = new Float32Array(uv.count * 2);
      for (let i = 0; i < uv.count; i++) { gl2[i * 2] = glow; gl2[i * 2 + 1] = night; }
      g.setAttribute('glow2', new THREE.BufferAttribute(gl2, 2));
      mat = atlasMaterial(mat, s.page);
    }
    if (!g.index) g.setIndex(new THREE.BufferAttribute(Uint16Array.from({ length: g.attributes.position.count }, (_, i) => i), 1));
    g.applyMatrix4(matrix);
    const tone = mat.userData.tone;
    if (tone) {
      const colors = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) { colors[i] = tone.r; colors[i + 1] = tone.g; colors[i + 2] = tone.b; }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      mat = M.flat;
    }
    // 小物は別にまとめて、遠いときは描かない
    g.computeBoundingBox();
    const b = g.boundingBox;
    const reach = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
    const small = mat.userData.near || (reach < 0.24 ? 'tiny' : fine || reach < 0.75 ? 'small' : '');
    const size = mat.userData.size;
    if (size) {
      const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
        if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) / size, p.getZ(i) / size);
        else uv.setXY(i, (ax > az ? p.getZ(i) : p.getX(i)) / size, p.getY(i) / size);
      }
    }
    if (mat.userData.lift) { // 建物の足もとからの高さ
      const p = g.attributes.position, lift = new Float32Array(p.count), foot = origin.elements[13];
      for (let i = 0; i < p.count; i++) lift[i] = p.getY(i) - foot;
      g.setAttribute('lift', new THREE.BufferAttribute(lift, 1));
    }
    const plot = small && small !== 'mid' ? nook : cell, key = `${mat.uuid}/${plot}/${small}`;
    if (!parts.has(key)) parts.set(key, { mat, small, cell: plot, list: [] });
    parts.get(key).list.push(g);
  }
  // 小さな箱は角を少し丸めて、光が当たるようにする
  const box = (w, h, d, mat, x, y, z, rx, ry, rz) => {
    const thin = Math.min(w, h, d), wide = Math.max(w, h, d);
    const geo = thin >= 0.09 && wide < 0.75 ? new RoundedBoxGeometry(w, h, d, 1, Math.min(0.02, thin * 0.22)) : new THREE.BoxGeometry(w, h, d);
    put(geo, mat, x, y, z, rx, ry, rz);
  };
  const round = (w, h, d, r, mat, x, y, z, rx, ry, rz) => put(new RoundedBoxGeometry(w, h, d, 2, r), mat, x, y, z, rx, ry, rz);
  const cyl = (a, b, h, mat, x, y, z, rx, ry, rz, seg = Math.max(a, b) > 0.15 ? 16 : Math.max(a, b) > 0.04 ? 10 : 6) => put(new THREE.CylinderGeometry(a, b, h, seg), mat, x, y, z, rx, ry, rz);
  const ball = (r, mat, x, y, z, seg = 14) => put(new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.75))), mat, x, y, z);
  const plane = (w, h, mat, x, y, z, rx, ry, rz) => put(new THREE.PlaneGeometry(w, h), mat, x, y, z, rx, ry, rz);

  // これから置く部品の基準点と向き
  function at(x, z, turn = 0, y = height(x, z)) {
    origin = new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);
    cell = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    nook = `${Math.floor(x / PLOT)},${Math.floor(z / PLOT)}`;
  }
  // 基準点はそのままで、どの区画の物としてまとめるかだけを変える(長い物を作るとき)
  function region(x, z) {
    cell = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    nook = `${Math.floor(x / PLOT)},${Math.floor(z / PLOT)}`;
  }
  // 地面の傾きに合わせる(車など)。length は前後(x)、width は左右(z)
  function onSlope(x, z, turn, length, width) {
    const c = Math.cos(turn), s = Math.sin(turn);
    const h = (lx, lz) => height(x + c * lx + s * lz, z - s * lx + c * lz);
    const front = h(length / 2, 0), back = h(-length / 2, 0), right = h(0, width / 2), left = h(0, -width / 2);
    const X = new THREE.Vector3(c, (front - back) / length, -s).normalize();
    const Y = new THREE.Vector3(s, (right - left) / width, c).cross(X).normalize();
    const Z = new THREE.Vector3().crossVectors(X, Y);
    origin = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(x, (front + back + right + left) / 4, z);
    cell = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    nook = `${Math.floor(x / PLOT)},${Math.floor(z / PLOT)}`;
  }
  // 基準点から見た位置をワールド座標に
  function world(x, z) {
    const v = new THREE.Vector3(x, 0, z).applyMatrix4(origin);
    return { x: v.x, z: v.z };
  }
  // いまの基準点から見た、その場の地面の高さ
  const lay = (x, z) => { const p = world(x, z); return height(p.x, p.z) - origin.elements[13]; };
  // 地面の形に沿わせた薄い板(敷石や畑の土)
  function drape(w, h, d, mat, x, z, lift) {
    const geo = new THREE.BoxGeometry(w, h, d, Math.max(1, Math.ceil(w / 0.5)), 1, Math.max(1, Math.ceil(d / 0.5))), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const lx = p.getX(i) + x, lz = p.getZ(i) + z; p.setXYZ(i, lx, p.getY(i) - h / 2 + lift + lay(lx, lz), lz); }
    geo.computeVertexNormals();
    put(geo, mat);
  }
  const place = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(origin);
  function solid(x, z, turn, w, d) {
    obstacles.push({ x, z, turn, w: w / 2, d: d / 2 });
  }

  // 瓦やトタンの筋、軒先の板、垂木、雨どい、棟
  function roofDetail(w, half, rise, base, len, angle, mat, thick) {
    const L = len + 0.7, cy = base + rise / 2 - 0.1;
    const step = mat === M.tin || mat === M.rust ? 0.34 : 0.44;
    const count = Math.max(2, Math.round((w - 0.3) / step));
    for (const s of [-1, 1]) {
      const a = s * angle, cz = s * (half / 2 + 0.2);
      // t は斜面に沿った位置、o は屋根の面からの高さ
      const on = (geo, lx, t, o, m) => put(geo, m, lx, cy - t * Math.sin(a) + o * Math.cos(a), cz + t * Math.cos(a) + o * Math.sin(a), a);
      for (let i = 0; i <= count; i++) {
        const lx = -(w - 0.3) / 2 + (i * (w - 0.3)) / count;
        on(new THREE.CylinderGeometry(0.045, 0.045, L, 5, 1, true).rotateX(Math.PI / 2), lx, 0, thick / 2, mat);
        fine = true;
        on(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 8).rotateX(Math.PI / 2), lx, (s * L) / 2, thick / 2, mat); // 軒瓦の丸
        fine = false;
      }
      on(new THREE.BoxGeometry(w + 0.04, thick + 0.07, 0.07), 0, (s * L) / 2 - s * 0.04, -0.03, M.dark); // 鼻隠し
      for (const e of [-1, 1]) on(new THREE.BoxGeometry(0.09, thick + 0.12, L), (e * w) / 2, 0, -0.02, M.dark); // 破風板
      fine = true;
      for (let x = -w / 2 + 0.3; x < w / 2 - 0.2; x += 0.62) on(new THREE.BoxGeometry(0.09, 0.11, 0.6), x, (s * L) / 2 - s * 0.36, -thick / 2 - 0.05, M.wood); // 垂木
      fine = false;
      if (w > 4.5) on(new THREE.CylinderGeometry(0.065, 0.065, w, 8).rotateZ(Math.PI / 2), 0, (s * L) / 2 + s * 0.05, -thick / 2 - 0.07, M.metal); // 雨どい
    }
    const top = base + rise - 0.1 + (0.2 * rise) / half + thick / 2;
    const k = Math.min(1, 0.2 + half / 4); // 小さい屋根は棟も小さく
    box(w + 0.1, 0.16 * k, 0.34 * k, mat, 0, top, 0);
    box(w + 0.14, 0.07 * k, 0.2 * k, M.dark, 0, top + 0.11 * k, 0);
    for (const e of [-1, 1]) box(0.16 * k, 0.38 * k, 0.44 * k, mat, (e * w) / 2, top + 0.08 * k, 0); // 鬼瓦
  }

  // 切妻屋根(棟は左右方向)と妻の三角の壁
  function gable(w, d, rise, base, roofMat, wallMat, thick, inset = 0.6) {
    const half = d / 2, len = Math.hypot(half, rise), angle = Math.atan2(rise, half);
    for (const s of [-1, 1]) {
      const slab = new THREE.BoxGeometry(w, thick, len + 0.7);
      if (roofMat === M.tile || roofMat === M.brownTile || roofMat === M.mossTile) { // 瓦は大きさをそろえる
        const uv = slab.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 2.6, (uv.getY(i) * len) / 2.6);
      }
      put(slab, roofMat, 0, base + rise / 2 - 0.1, s * (half / 2 + 0.2), s * angle);
    }
    if (roofMat !== M.thatch) roofDetail(w, half, rise, base, len, angle, roofMat, thick);
    const shape = new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, rise - 0.2)]);
    for (const s of [-1, 1]) {
      const tri = new THREE.ShapeGeometry(shape);
      const uv = tri.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4);
      put(tri.clone(), wallMat, s * (w / 2 - inset - 0.04), base, 0, 0, -s * Math.PI / 2, 0); // 中から見た面
      put(tri, wallMat, s * (w / 2 - inset), base, 0, 0, s * Math.PI / 2, 0);
    }
  }

  // 風でゆれる布。形には、留めた所からの長さ(m)を sway として持たせる。flag は横からの旗
  const wind = { value: 0 };
  function breeze(material, flag = false) {
    if (material.userData.breeze) return material;
    Object.assign(material.userData, { breeze: true, soft: true, near: 'small' });
    material.side = THREE.DoubleSide;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.wind = wind;
      shader.vertexShader = 'uniform float wind;\nattribute float sway;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec2 across = normalize(normal.xz + vec2(1e-4, 0.0));
        float spot = dot(position.xz, vec2(0.31, 0.23));
        float gust = clamp(0.45 + 0.35 * sin(wind * 0.37 + spot * 0.4) + 0.25 * sin(wind * 0.91 + spot), 0.05, 1.0);
        float push = ${flag ? `min(sway, 1.4) * (0.5 + gust) * (0.13 * sin(sway * 5.0 - wind * 5.4) + 0.05 * sin(sway * 9.0 - wind * 8.7 + position.y * 3.0))`
    : `sway * (0.2 * gust + (0.05 + 0.09 * gust) * sin(wind * 1.9 + spot * 6.0 - sway * 2.2) + 0.035 * sin(wind * 5.3 + spot * 19.0 - sway * 6.0))`};
        transformed.xz += across * push;
        transformed.y += ${flag ? '-sway * sway * 0.12 * (1.0 - gust)' : '0.5 * push * push / max(sway, 0.05)'};`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(mix(normal, normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), 0.45));');
    };
    material.customProgramCacheKey = () => `breeze${flag}`;
    return material;
  }
  // 布を1枚つるす(flag なら左のはしを留める)
  function hang(w, h, material, x, y, z, ry = 0, flag = false) {
    const geo = new THREE.PlaneGeometry(w, h, flag ? 12 : 10, flag ? 6 : 8), p = geo.attributes.position, sway = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) sway[i] = flag ? p.getX(i) + w / 2 : h / 2 - p.getY(i);
    geo.setAttribute('sway', new THREE.BufferAttribute(sway, 1));
    put(geo, breeze(material, flag), x, y, z, 0, ry, 0);
  }
  M.cloth = breeze(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));

  // 2点をつなぐ丸棒
  function beam(a, b, r, mat, seg = 6) {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const g = new THREE.CylinderGeometry(r, r, from.distanceTo(to), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
    put(g, mat, (from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
  }
  // 寄棟屋根: 四方に流れる。w, d は軒先の大きさ
  // cut を 1 より小さくすると、その高さから上が切妻になる(入母屋)
  function hip(w, d, rise, base, mat, cut = 1, wallMat = M.plaster) {
    const X = w / 2, Z = d / 2, R = X - Z * cut, low = base - 0.08, top = low + rise;
    const face = (pts, along) => {
      const g = new THREE.BufferGeometry(), slope = Math.hypot(Z, rise);
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(pts.flatMap((p) => [p[along] / 2.6, (((p[1] - low) / rise) * slope) / 2.6]), 2));
      g.computeVertexNormals();
      put(g, mat);
    };
    for (const s of [-1, 1]) {
      const a = [-s * X, low, s * Z], b = [s * X, low, s * Z], c = [s * R, top, 0], e = [-s * R, top, 0];
      const my = low + rise * cut, mz = Z * (1 - cut), p = [s * R, my, s * mz], q = [-s * R, my, s * mz], r = [s * R, my, -s * mz];
      face(cut < 1 ? [a, b, p, a, p, q, q, p, c, q, c, e] : [a, b, c, a, c, e], 0);
      face(cut < 1 ? [[s * X, low, s * Z], [s * X, low, -s * Z], r, [s * X, low, s * Z], r, p] : [[s * X, low, s * Z], [s * X, low, -s * Z], [s * R, top, 0]], 2);
      if (cut < 1) { // 妻の壁、格子、破風板、懸魚
        const tri = new THREE.Shape([new THREE.Vector2(-mz, 0), new THREE.Vector2(mz, 0), new THREE.Vector2(0, top - my)]), gx = s * (R - 0.3), tilt = Math.atan2(top - my, mz), len = Math.hypot(top - my, mz);
        put(new THREE.ShapeGeometry(tri), wallMat, gx, my, 0, 0, s * Math.PI / 2, 0);
        for (let z = -mz + 0.3; z < mz - 0.2; z += 0.2) { const hgt = (top - my) * (1 - Math.abs(z) / mz) - 0.08; box(0.05, hgt, 0.05, M.dark, gx + s * 0.03, my + hgt / 2, z); }
        for (const e2 of [-1, 1]) {
          put(new THREE.BoxGeometry(0.07, 0.2, len + 0.1), M.dark, s * (R + 0.02), (my + top) / 2 - 0.05, (e2 * mz) / 2, e2 * tilt);
          beam([s * (R - 0.08), my + 0.07, e2 * mz], [s * (R - 0.08), top + 0.06, 0], 0.1, mat, 8);
        }
        box(0.06, 0.34, 0.24, M.dark, s * (R + 0.05), top - 0.28, 0);
        box(0.36, 0.1, mz * 2 + 0.2, mat, s * (R - 0.12), my + 0.04, 0);
      }
      for (let x = -X + 0.25; x < X - 0.1; x += 0.44) {
        const t = Math.abs(x) < R ? 1 : Math.min(1, (X - Math.abs(x)) / Z);
        beam([x, low + 0.03, s * Z], [x, low + rise * t + 0.03, s * Z * (1 - t)], 0.045, mat, 5);
      }
      for (let z = -Z + 0.25; z < Z - 0.1; z += 0.44) {
        const t = Math.min(cut, 1 - Math.abs(z) / Z);
        beam([s * X, low + 0.03, z], [s * (X - Z * t), low + rise * t + 0.03, z], 0.045, mat, 5);
      }
      for (const e2 of [-1, 1]) beam([s * X, low + 0.06, e2 * Z], [s * R, low + rise * cut + 0.06, e2 * Z * (1 - cut)], 0.1, mat, 8);
      box(w + 0.02, 0.16, 0.05, M.dark, 0, low - 0.07, s * (Z - 0.02));
      box(0.05, 0.16, d + 0.02, M.dark, s * (X - 0.02), low - 0.07, 0);
      cyl(0.055, 0.055, w + 0.1, M.metal, 0, low - 0.05, s * (Z + 0.05), 0, 0, Math.PI / 2, 8);
      cyl(0.055, 0.055, d + 0.1, M.metal, s * (X + 0.05), low - 0.05, 0, Math.PI / 2, 0, 0, 8);
      box(0.18, 0.36, 0.36, mat, s * R, top + 0.1, 0);
    }
    box(w - 0.08, 0.05, d - 0.08, M.wood, 0, low - 0.13, 0); // 軒裏
    box(R * 2 + 0.2, 0.2, 0.3, mat, 0, top + 0.07, 0);
    box(R * 2 + 0.24, 0.07, 0.18, M.dark, 0, top + 0.19, 0);
  }

  // エアコンの室外機。正面は ry の向き、y は底の高さ
  function outdoorUnit(x, y, z, ry = 0) {
    const c = Math.cos(ry), s = Math.sin(ry);
    const on = (geo, mat, lx, ly, lz) => put(geo.rotateY(ry), mat, x + lx * c + lz * s, y + ly, z - lx * s + lz * c);
    const cube = (w, h, d, mat, lx, ly, lz) => on(new THREE.BoxGeometry(w, h, d), mat, lx, ly, lz);
    on(new RoundedBoxGeometry(0.8, 0.58, 0.3, 2, 0.025), M.scuffed, 0, 0.39, 0);
    on(new THREE.CylinderGeometry(0.235, 0.235, 0.01, 28).rotateX(Math.PI / 2), M.black, -0.12, 0.39, 0.15);
    for (let a = 0; a < 3; a++) on(new THREE.BoxGeometry(0.4, 0.1, 0.008).rotateZ(a * 1.047), M.shutter, -0.12, 0.39, 0.157); // 羽根
    for (const r of [0.06, 0.1, 0.14, 0.18, 0.22, 0.24]) on(new THREE.TorusGeometry(r, 0.005, 4, 24), M.paintWhite, -0.12, 0.39, 0.175);
    for (let a = 0; a < 4; a++) on(new THREE.BoxGeometry(0.48, 0.01, 0.008).rotateZ(a * 0.785), M.paintWhite, -0.12, 0.39, 0.172);
    cube(0.006, 0.54, 0.004, M.black, 0.17, 0.39, 0.151);
    cube(0.12, 0.04, 0.004, M.metal, 0.28, 0.6, 0.152);
    for (let i = 0; i < 7; i++) cube(0.004, 0.012, 0.22, M.black, -0.401, 0.2 + i * 0.065, 0);
    cube(0.05, 0.16, 0.16, M.paintSilver, 0.41, 0.3, -0.02);
    on(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 8), M.straw, 0.45, 0.12, -0.04);
    for (const e of [-0.28, 0.28]) cube(0.1, 0.1, 0.36, M.concrete, e, 0.05, 0);
  }

  // 景色の映る鏡。正面は +z
  function mirror(w, h, x, y, z, rx, ry, { round = false, fov = 50, range = 9 } = {}) {
    const local = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), one);
    mirrors.push({ matrix: local.premultiply(origin), w, h, round, fov, range });
  }

  // 文字の看板
  function board(text, w, h, x, y, z, ry = 0, { bg = '#ffffff', color = '#222222' } = {}) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = Math.max(64, Math.round((512 * h) / w));
    const g = c.getContext('2d');
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = color;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const size = Math.min(c.height * 0.66, (c.width * 0.9) / text.length);
    g.font = `bold ${size}px "Yu Gothic UI", "Hiragino Sans", Meiryo, sans-serif`;
    g.fillText(text, c.width / 2, c.height / 2 + 2);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    box(w + 0.02, h + 0.02, 0.02, M.metal, x - Math.sin(ry) * 0.013, y, z - Math.cos(ry) * 0.013, 0, ry, 0);
    const m = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12, roughness: 0.6 });
    m.userData.sheet = { canvas: c, size: Math.max(w, h), glow: 0.12, night: 0.12, cut: false };
    plane(w, h, m, x, y, z, 0, ry, 0);
  }

  const details = [];
  async function finish() {
    for (const [key, { mat, small, cell: where, list }] of parts) {
      const mesh = new THREE.Mesh(compact(mergeGeometries(list)), mat);
      mesh.castShadow = !mat.transparent && !small;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      scene.add(mesh);
      if (small) {
        const [i, j] = where.split(',').map(Number);
        details.push({ mesh, x: (i + 0.5) * PLOT, z: (j + 0.5) * PLOT, part: small === 'tiny' ? 0.5 : 1 });
      }
      for (const g of list) g.dispose();
      parts.delete(key); // まとめ終わった分から手放す
      await breathe();
    }
    parts.clear();
    // 同じ形をくり返す物(生け垣など)は、形を1つだけ持って並べる
    for (const { geo, low, mat, range, cast, cells } of repeated.values()) {
      await breathe();
      for (const shape of low ? [geo, low] : [geo]) compact(shape);
      for (const [where, list] of cells) {
        const pair = (low ? [geo, low] : [geo]).map((shape) => {
          const mesh = new THREE.InstancedMesh(shape, mat, list.length);
          list.forEach((m, i) => mesh.setMatrixAt(i, m));
          mesh.computeBoundingSphere();
          mesh.userData.range = range;
          mesh.castShadow = cast;
          mesh.receiveShadow = true;
          mesh.matrixAutoUpdate = false;
          scene.add(mesh);
          return mesh;
        });
        if (low) { const [i, j] = where.split(',').map(Number); swaps.push({ pair, x: (i + 0.5) * PLOT, z: (j + 0.5) * PLOT }); }
      }
    }
    repeated.clear();
  }
  const repeated = new Map(), swaps = [];
  // cast: 影を落とすか。low: 離れたときに使う簡単な形
  function repeat(key, make, mat, range, x, y, z, scale, ry, { cast = true, low = null } = {}) {
    if (!repeated.has(key)) repeated.set(key, { geo: make(), low: low && low(), mat, range, cast, cells: new Map() });
    const { cells } = repeated.get(key), plot = low || range < 35 ? nook : cell;
    if (!cells.has(plot)) cells.set(plot, []);
    cells.get(plot).push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(scale, scale, scale)).premultiply(origin));
  }
  function update(focus, range) {
    const away = (d) => Math.hypot(Math.max(0, Math.abs(focus.x - d.x) - PLOT / 2), Math.max(0, Math.abs(focus.z - d.z) - PLOT / 2)); // 区画のふちまで
    for (const d of details) d.mesh.visible = away(d) < range * d.part;
    for (const s of swaps) { const close = away(s) < range * 0.3; s.pair[0].visible = close; s.pair[1].visible = !close; }
  }
  return { setGlow, beam, region, wind, hang, M, repeat, place, lay, drape, put, box, round, cyl, ball, plane, gable, hip, outdoorUnit, mirror, shapes, mirrors, board, at, onSlope, world, solid, finish, update, obstacles };
}
