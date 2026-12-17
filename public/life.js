// 人、動物、虫、鳥
import * as THREE from 'three';
import { height, riverZ, PADDIES, WATER_Y, canvasTexture } from './terrain.js';
import { dog, cat, cow, bird, stride } from './animals.js';

const mats = new Map();
const mat = (color) => {
  if (!mats.has(color)) mats.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
  return mats.get(color);
};
// 毛並み・羽の模様
let coat = null;
const furs = new Map();
function furMat(color) {
  if (!coat) {
    coat = canvasTexture(128, (g, s) => {
      g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 2600; i++) {
        const v = 150 + Math.random() * 105;
        g.strokeStyle = `rgb(${v},${v},${v})`;
        const x = Math.random() * s, y = Math.random() * s;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.random() * 2 - 1, y + 3 + Math.random() * 6); g.stroke();
      }
    }, 3, 3);
  }
  if (!furs.has(color)) furs.set(color, new THREE.MeshStandardMaterial({ color, map: coat, bumpMap: coat, bumpScale: 2, roughness: 0.9 }));
  return furs.get(color);
}
let furry = false; // 動物を組み立てている間だけ true
function part(parent, geo, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, furry ? furMat(color) : mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}
const box = (p, w, h, d, c, x, y, z) => part(p, new THREE.BoxGeometry(w, h, d), c, x, y, z);
const ball = (p, r, c, x, y, z) => part(p, new THREE.SphereGeometry(r, 14, 10), c, x, y, z);
const capsule = (p, r, len, c, x, y, z) => part(p, new THREE.CapsuleGeometry(r, len, 4, 10), c, x, y, z);

export function textSprite(text, { size = 1, color = '#fff', bg = 'rgba(0,0,0,.45)' } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = 'bold 48px "Yu Gothic UI", "Hiragino Sans", Meiryo, sans-serif';
  g.font = font;
  c.width = Math.ceil(g.measureText(text).width) + 36;
  c.height = 72;
  g.font = font;
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = color;
  g.textBaseline = 'middle';
  g.fillText(text, 18, 38);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, fog: false }));
  s.scale.set((c.width / c.height) * size, size, 1);
  return s;
}

export function createPerson(name, shirt, { hair = 0x2a1c16, hat = true } = {}) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const limb = (x, y, len, color, end) => {
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    capsule(g, 0.11, len, color, 0, -len / 2, 0);
    ball(g, 0.11, end, 0, -len - 0.06, end === 0x4a3326 ? 0.06 : 0);
    body.add(g);
    return g;
  };
  const legs = [limb(-0.14, 0.84, 0.67, 0x35507a, 0x4a3326), limb(0.14, 0.84, 0.67, 0x35507a, 0x4a3326)];
  capsule(body, 0.24, 0.42, shirt, 0, 1.17, 0).scale.z = 0.72;
  const arms = [limb(-0.3, 1.44, 0.52, shirt, 0xeebd94), limb(0.3, 1.44, 0.52, shirt, 0xeebd94)];
  capsule(body, 0.08, 0.1, 0xeebd94, 0, 1.57, 0);
  const head = new THREE.Group(); // 頭は小さめにして、大人らしい体つきに
  head.position.set(0, 1.76, 0);
  head.scale.setScalar(0.78);
  body.add(head);
  ball(head, 0.22, 0xeebd94, 0, 0, 0).scale.y = 1.1;
  part(head, new THREE.SphereGeometry(0.236, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.03, -0.02).rotation.x = -0.25;
  for (const x of [-0.08, 0.08]) ball(head, 0.025, 0x221a1a, x, 0.01, 0.205);
  if (hat) {
    part(head, new THREE.CylinderGeometry(0.34, 0.34, 0.03, 22), 0xd9bd72, 0, 0.17, 0);
    part(head, new THREE.CylinderGeometry(0.19, 0.235, 0.17, 18), 0xd9bd72, 0, 0.26, 0);
    part(head, new THREE.CylinderGeometry(0.237, 0.237, 0.055, 18), 0x6b4a30, 0, 0.205, 0);
  }
  const label = textSprite(name, { size: 0.36 });
  label.position.y = 2.55;
  root.add(label);
  return { root, body, arms, legs, emote: null, emoteTime: 0, walk: 0, bubble: null, bubbleTime: 0 };
}

export function animatePerson(a, moving, dt) {
  a.walk = moving ? a.walk + dt * 9 : 0;
  if (moving) a.emote = null;
  let swing = Math.sin(a.walk) * 0.7;
  a.body.position.y = Math.abs(Math.cos(a.walk)) * (moving ? 0.07 : 0);
  a.legs[0].rotation.x = swing;
  a.legs[1].rotation.x = -swing;
  a.arms[0].rotation.set(-swing * 0.8, 0, -0.1);
  a.arms[1].rotation.set(swing * 0.8, 0, 0.1);
  if (a.emote) {
    a.emoteTime += dt;
    if (a.emote === 'wave') a.arms[1].rotation.z = 2.6 + Math.sin(a.emoteTime * 10) * 0.4;
    if (a.emote === 'yahoo') { a.arms[0].rotation.set(-2.4, 0, 0.45); a.arms[1].rotation.set(-2.4, 0, -0.45); }
    if (a.emote === 'sit') {
      a.body.position.y = -0.66;
      a.legs[0].rotation.x = a.legs[1].rotation.x = -1.5;
      a.arms[0].rotation.x = a.arms[1].rotation.x = -0.5;
    } else if (a.emoteTime > 2.5) a.emote = null;
  }
  if (a.bubble && (a.bubbleTime -= dt) <= 0) {
    a.root.remove(a.bubble);
    a.bubble = null;
  }
}

export function createLife(scene) {
  const spots = [];
  const walkers = [];
  const animal = (x, z, roam, speed, build) => {
    const g = new THREE.Group();
    g.position.set(x, height(x, z), z);
    furry = true;
    build(g);
    furry = false;
    scene.add(g);
    const size = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
    const a = { g, x, z, roam, speed, p: walkers.length * 1.7, r: Math.min(0.6, Math.max(size.x, size.z) * 0.4) };
    walkers.push(a);
    return a;
  };
  const oval = (g, r, c, x, y, z, sx, sy, sz, rx = 0) => {
    const m = ball(g, r, c, x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.x = rx;
    return m;
  };
  const chicken = (g) => bird(g, 'hen');
  for (const [x, z] of [[10, 33], [12, 35], [8, 36]]) animal(x, z, 1.8, 0.5, chicken);

  animal(-40, 58, 4, 0.15, (g) => cow(g));
  const pet = animal(5, 20, 3, 0.45, (g) => dog(g, 0xb0713a, 0xeadcc4));
  animal(-22, 36, 2, 0.25, (g) => cat(g, 0x6b645c, 0x37322e)); // 猫
  spots.push({ get x() { return pet.g.position.x; }, get z() { return pet.g.position.z; }, r: 2.5, label: '犬をなでる', action: { say: 'わんっ！しっぽをふっている' } });

  const sparrow = (g) => bird(g, 'sparrow');
  for (const [x, z] of [[2.5, 203], [3.4, 204.2], [1.8, 204.8], [-4, 193], [-3.2, 194], [6, 150], [-6, 118], [-5.2, 119], [12, 30], [-20, 100], [-19, 101], [30, 210]]) animal(x, z, 0.9, 0.9, sparrow);
  animal(-7, 186, 1.5, 0.25, (g) => cat(g, 0xc98d4c, 0xa05f28)); // 商店街の猫
  animal(7, 140, 2, 0.4, (g) => dog(g, 0x8a7a68, 0xe8e0d0, 0.42));
  for (const [x, z] of [[-30, 205], [-31.5, 207], [-28.5, 206]]) animal(x, z, 1.6, 0.5, chicken);

  // カモ(親子で川を泳ぎ、田んぼにもいる)
  const ducks = [];
  function duck(kind, size) {
    const g = new THREE.Group();
    bird(g, kind);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.36, 24).rotateX(-Math.PI / 2), ripple);
    ring.position.y = 0.02;
    g.add(ring);
    g.scale.setScalar(size);
    scene.add(g);
    return g;
  }
  const ripple = new THREE.MeshBasicMaterial({ color: 0xdcecec, transparent: true, opacity: 0.22, depthWrite: false });
  const river = (x0, side, roam) => (t) => {
    const x = x0 + Math.sin(t * 0.07 + x0) * roam;
    return [x, WATER_Y, riverZ(x) + side + Math.sin(t * 0.21 + x0) * 0.7];
  };
  // 親子: 子は少し遅れて同じ道を泳ぐ
  for (const [x0, side, roam] of [[9, 1, 6], [-35, -1.2, 9]]) {
    const path = river(x0, side, roam);
    ducks.push({ g: duck('female', 1.35), path, lag: 0 });
    for (let i = 1; i <= 4; i++) ducks.push({ g: duck('baby', 0.65), path, lag: i * 1.1 });
  }
  for (const [i, [x0, side]] of [[-12, -2], [-10.5, -0.8], [22, 1.8], [23.4, 0.6], [48, -1.5], [-62, 1.2], [-60.6, 2.4], [5.5, -2.5]].entries()) {
    ducks.push({ g: duck(i % 2 ? 'female' : 'male', 1.4), path: river(x0, side, 3 + (i % 3) * 1.5), lag: 0 });
  }
  PADDIES.slice(0, 6).forEach((p, i) => {
    ducks.push({
      g: duck(i % 2 ? 'female' : 'male', 1.3),
      path: (t) => [p.x + Math.sin(t * 0.09 + i * 2) * p.w * 0.32, p.h - 0.11, p.z + Math.sin(t * 0.13 + i) * p.d * 0.3],
      lag: 0,
    });
  });
  function swim(t) {
    for (const d of ducks) {
      const [x, y, z] = d.path(t - d.lag);
      const [nx, , nz] = d.path(t - d.lag + 0.3);
      d.g.position.set(x, y - 0.01 + Math.sin(t * 2.2 + x) * 0.012, z);
      d.g.rotation.y = Math.atan2(nx - x, nz - z);
    }
  }

  // ちょうちょ(花のまわりをひらひら飛ぶ)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0); wingShape.bezierCurveTo(0.03, 0.09, 0.13, 0.1, 0.11, 0.02); wingShape.bezierCurveTo(0.14, -0.02, 0.08, -0.09, 0, -0.02);
  const wingGeo = new THREE.ShapeGeometry(wingShape, 6).rotateX(-Math.PI / 2);
  const wingColors = [0xffe24a, 0xf8f4e8, 0xf08a2a, 0x7ac4f0].map((color) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
  const butterflies = [[3, 200], [-4, 196], [6, 165], [-7, 150], [2, 123], [-9, 111], [5, 40], [-6, 28], [14, 60], [-24, 190]].map(([x, z], i) => {
    const g = new THREE.Group();
    const wings = [1, -1].map((side) => {
      const m = new THREE.Mesh(wingGeo, wingColors[i % 4]);
      m.scale.x = side;
      g.add(m);
      return m;
    });
    scene.add(g);
    return { g, wings, x, z, y: height(x, z), p: i * 1.9 };
  });
  function flutter(t) {
    for (const b of butterflies) {
      const a = t * 0.5 + b.p;
      b.g.position.set(b.x + Math.sin(a) * 1.6, b.y + 0.7 + Math.sin(t * 2.3 + b.p) * 0.25, b.z + Math.sin(a * 1.7) * 1.3);
      b.g.rotation.y = a * 1.3;
      const flap = Math.sin(t * 17 + b.p) * 1.1;
      b.wings[0].rotation.z = flap;
      b.wings[1].rotation.z = -flap;
    }
  }

  // トンボ(昼)・ホタル(夜)・鳥
  const wing = new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  const bugs = [];
  for (let i = 0; i < 14; i++) {
    const home = PADDIES[i % 8];
    const g = new THREE.Group();
    capsule(g, 0.035, 0.4, i % 3 ? 0xd2452c : 0x3d7ac0, 0, 0, 0).rotation.x = Math.PI / 2;
    for (const z of [0.05, -0.08]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.09), wing);
      m.rotation.x = -Math.PI / 2;
      m.position.z = z;
      g.add(m);
    }
    scene.add(g);
    const bug = { g, home, p: i * 2.3, gone: 0 };
    bugs.push(bug);
    spots.push({
      get x() { return g.position.x; }, get z() { return g.position.z; }, r: 2, label: 'トンボをつかまえる',
      get hidden() { return !g.visible; },
      action: { item: 'トンボ', say: 'つかまえた！', run: () => (bug.gone = 30) },
    });
  }
  const flyPos = new Float32Array(260 * 3);
  const flyBase = Array.from({ length: 260 }, (_, i) => {
    const x = -70 + Math.random() * 140;
    const z = i < 180 ? riverZ(x) + (Math.random() - 0.5) * 16 : -20 + Math.random() * 70;
    return [x, height(x, z) + 0.4 + Math.random() * 2, z, Math.random() * 7];
  });
  const flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3));
  const glow = document.createElement('canvas');
  glow.width = glow.height = 64;
  const gg = glow.getContext('2d');
  const grad = gg.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, '#fff');
  grad.addColorStop(0.3, 'rgba(255,255,255,.8)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  gg.fillStyle = grad;
  gg.fillRect(0, 0, 64, 64);
  const flies = new THREE.Points(flyGeo, new THREE.PointsMaterial({ color: 0xd8ff6a, size: 0.42, map: new THREE.CanvasTexture(glow), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  flies.frustumCulled = false;
  scene.add(flies);
  const birds = [];
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group();
    const wings = [-1, 1].map((s) => {
      const pivot = new THREE.Group();
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.04, 0.3), mat(0x2c2c32));
      m.position.x = s * 0.5;
      pivot.add(m);
      g.add(pivot);
      return pivot;
    });
    scene.add(g);
    birds.push({ g, wings, p: i * 0.35 });
  }

  let night = false;
  function update(t, dt, physics, player) {
    flutter(t);
    swim(t);
    for (const a of walkers) {
      const k = t * a.speed + a.p, at = a.g.position;
      // 行きたい所へ、自分の速さで歩く。物は避け、人が来たらよける
      let gx = a.x + Math.sin(k) * a.roam - at.x, gz = a.z + Math.sin(k * 0.7) * a.roam * 0.6 - at.z;
      const far = Math.hypot(gx, gz), pace = Math.min(far, a.roam * a.speed * 1.4 * dt);
      if (far > 1e-5) { gx *= pace / far; gz *= pace / far; }
      const next = { x: at.x, z: at.z };
      if (player) {
        const dx = at.x - player.x, dz = at.z - player.z, d = Math.hypot(dx, dz), room = a.r + 0.45;
        if (d < room && d > 1e-4) { const shove = Math.min(room - d, dt * 5); gx += (dx / d) * shove; gz += (dz / d) * shove; }
      }
      if (physics) physics.move(next, gx, gz, a.r); else { next.x += gx; next.z += gz; }
      const { x, z } = next, step = Math.hypot(x - at.x, z - at.z);
      a.gait = (a.gait || 0) + step * 7;
      stride(a.g, a.gait, Math.min(0.45, (step / Math.max(dt, 0.008)) * 0.7)); // 進んだ分だけ脚を振る
      if (step > dt * 0.05) { // 急に向きを変えず、なめらかに回る
        const turn = Math.atan2(x - at.x, z - at.z) - a.g.rotation.y;
        a.g.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 7);
      }
      at.set(x, physics ? physics.floorY(x, z) : height(x, z), z);
    }
    for (const b of bugs) {
      b.gone = Math.max(0, b.gone - dt);
      b.g.visible = !night && !b.gone;
      const k = t * 0.5 + b.p;
      const x = b.home.x + Math.sin(k * 1.3) * 4, z = b.home.z + Math.cos(k) * 6;
      b.g.rotation.y = Math.atan2(x - b.g.position.x, z - b.g.position.z);
      b.g.position.set(x, b.home.h + 1.3 + Math.sin(k * 3) * 0.4, z);
    }
    if (night) {
      flyBase.forEach(([x, y, z, p], i) => {
        flyPos.set([x + Math.sin(t * 0.6 + p) * 1.5, y + Math.sin(t * 1.3 + p) * 0.5, z + Math.cos(t * 0.5 + p) * 1.5], i * 3);
      });
      flyGeo.attributes.position.needsUpdate = true;
      flies.material.opacity = 0.65 + Math.sin(t * 2.2) * 0.35;
    }
    flies.visible = night;
    for (const b of birds) {
      const k = t * 0.09 + b.p * 0.25;
      b.g.visible = !night;
      b.g.position.set(Math.cos(k) * 65, 38 + Math.sin(k * 2 + b.p) * 3 + b.p, Math.sin(k) * 50);
      b.g.rotation.y = -k;
      const flap = Math.sin(t * 6 + b.p * 4) * 0.5;
      b.wings[0].rotation.z = -flap;
      b.wings[1].rotation.z = flap;
    }
  }
  return { spots, walkers, update, setNight: (on) => (night = on) };
}
