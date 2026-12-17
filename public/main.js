import * as THREE from 'three';
import { createTerrain, createRoads, createWater, height, riverZ, BOUNDS, ROADS, ROAD_WIDTH, PADDIES, RAIL_Z, SCHOOL_AREAS } from './terrain.js';
import { createKit } from './kit.js';
import { createTown } from './town.js';
import { createModels } from './models.js';
import { createCuller } from './perf.js';
import { createWild } from './wild.js';
import { applyPhotos } from './photo.js';
import { createEffects } from './effects.js';
import { createSky, TIMES } from './sky.js';
import { createPhysics } from './physics.js';
import { createMirrors } from './mirrors.js';
import { createVegetation, wind, keepOut } from './vegetation.js';
import { createWeeds } from './rice.js';
import { createBuildings } from './buildings.js';
import { createLife, createPerson, animatePerson, textSprite } from './life.js';
import { createControls } from './controls.js';
import { breathe, progress, within, failed } from './loading.js';
import { enableSound, toggleSound, setTime, setRiverDistance } from './sound.js';

const $ = (id) => document.getElementById(id);
addEventListener('error', (e) => { if ($('go').disabled && e.error) failed(e.error); });
addEventListener('unhandledrejection', (e) => { if ($('go').disabled) failed(e.reason); });
const light = matchMedia('(pointer: coarse)').matches; // スマホ・タブレット

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
const MAX_RATIO = Math.min(devicePixelRatio, light ? 1.75 : 2); // 余裕があるときに鮮明にする上限
const START_RATIO = Math.min(devicePixelRatio, light ? 1 : 1.5);
// ぼかし(0 なし、1 弱い、2 強い)。やわらかく見せるぶん、描く細かさを下げて軽くする
let soft = 1;
try { soft = JSON.parse(localStorage.getItem('soft') ?? soft); } catch {}
const SOFT_TOP = [MAX_RATIO, 1, 0.85], SOFT_START = [START_RATIO, light ? 0.85 : 0.8, 0.7];
let ratio = SOFT_START[soft];
renderer.setPixelRatio(ratio);
renderer.debug.checkShaderErrors = false; // 描き方の点検は画面を止めるので省く
renderer.toneMapping = THREE.AgXToneMapping; // 写真のような、白飛びしにくい色
renderer.toneMappingExposure = 1.2;
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false; // 影は1コマおきに描き直す
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, 1, 0.2, 1500);
// 高画質(PCは最初からオン)
const effects = createEffects(renderer, scene, camera);
let quality = !light; // PCは最初から最高画質。重いときは自動で切る // 重いので、✨ボタンで選んだときだけ
try { quality = JSON.parse(localStorage.getItem('quality2') ?? quality); } catch {}

function resize() {
  effects.setSoft(soft);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  // 左右の見える広さをなるべくそろえる(縦長の画面は上下に広く)
  camera.fov = THREE.MathUtils.clamp((Math.atan(Math.tan(0.66) / camera.aspect) * 360) / Math.PI, 58, 74);
  camera.updateProjectionMatrix();
  effects.resize(innerWidth, innerHeight, renderer.getPixelRatio());
}
addEventListener('resize', resize);
resize();

const obstacles = [];
await breathe(1);
const terrain = createTerrain(light);
await breathe(3);
const water = createWater();
const roads = createRoads();
scene.add(terrain, roads, water.group);
const sky = createSky(scene, renderer, light ? 1024 : 3072);
await breathe(5);
const vegetation = createVegetation(scene, obstacles, light, renderer);
await breathe(8);
const kit = createKit(scene, obstacles);
// 写真は、村を組み立てながら読み込んでおく
const photos = applyPhotos({ terrain, roads, M: kit.M, sky, bark: vegetation.bark, onSky: () => {} });
await breathe(10);
const buildings = createBuildings(scene, kit);
const town = await createTown(scene, kit);
await breathe(57);
await kit.finish();
await breathe(64);
createWeeds(scene, kit, light, wind, keepOut);
await breathe(65);
const models = createModels(scene);
const life = createLife(scene);
await breathe(66);

// 橋の上は橋板の高さ
const onBridge = (x, z) => Math.abs(x) < 2.4 && Math.abs(z - riverZ(0)) < 7.6;
const floorY = (x, z) => {
  if (onBridge(x, z)) return Math.max(0.18, height(x, z));
  for (const s of town.surfaces) {
    if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) {
      const k = (z - s.z0) / (s.z1 - s.z0), low = s.y0 || 0;
      return s.ramp ? low + (s.y - low) * (s.ramp === -1 ? 1 - k : k) : s.y;
    }
  }
  return height(x, z);
};

// ---- 時間帯 ----
let timeIndex = 1;
function applyTime() {
  const t = TIMES[timeIndex];
  sky.set(t);
  town.setNight(t.night ? 1 : t.name === '夕方' ? 0.5 : 0);
  life.setNight(!!t.night);
  effects.setNight(!!t.night);
  setTime(t.name);
  $('time').textContent = `${t.icon} ${t.name}`;
}
$('time').onclick = () => {
  timeIndex = (timeIndex + 1) % TIMES.length;
  $('time').blur();
  applyTime();
  paintQuality();
};

function emote(a, kind) {
  a.emote = kind;
  a.emoteTime = 0;
}
function say(a, text) {
  if (a.bubble) a.root.remove(a.bubble);
  a.bubble = textSprite(text, { size: 0.45, color: '#222', bg: 'rgba(255,255,255,.95)' });
  a.bubble.position.y = 3.05;
  a.root.add(a.bubble);
  a.bubbleTime = 6;
}
function log(text) {
  const li = document.createElement('li');
  li.textContent = text;
  $('log').append(li);
  while ($('log').children.length > 6) $('log').firstChild.remove();
  setTimeout(() => li.remove(), 15000);
}
const createAvatar = (name, hue) => {
  const a = createPerson(name, new THREE.Color().setHSL(hue, 0.55, 0.55).getHex());
  scene.add(a.root);
  return a;
};

// ---- 通信 ----
let me = null;
// 一人称では自分の体を画面に描かず、影だけを落とす
let ghost = null;
function createGhost(person) {
  const own = new Map();
  person.root.traverse((o) => {
    if (!o.isMesh) return;
    if (!own.has(o.material)) own.set(o.material, o.material.clone());
    o.material = own.get(o.material);
  });
  return (on) => {
    for (const m of own.values()) m.colorWrite = m.depthWrite = !on;
    person.root.traverse((o) => { if (o.isSprite) o.visible = !on; });
  };
}
let session = null;
const others = new Map();

function post(data) {
  if (session) return fetch('/action', { method: 'POST', body: JSON.stringify({ ...session, ...data }) }).catch(() => {});
}
function connect(name, hue) {
  const who = `name=${encodeURIComponent(name)}&color=${hue}`, hear = {};
  const on = (type, fn) => { hear[type] = fn; };
  const lost = (text) => { session = null; $('status').textContent = text; };
  const RETRY = '接続が切れました。つなぎ直しています…';
  // ふつうは、つなぎっぱなしで知らせを受け取る
  function stream() {
    const events = new EventSource(`/events?${who}`);
    let heard = false;
    for (const type in hear) events.addEventListener(type, (e) => { heard = true; hear[type](JSON.parse(e.data)); });
    events.onerror = () => {
      lost(RETRY);
      if (events.readyState === EventSource.CLOSED) setTimeout(stream, 5000); // 満員などで断られたとき
    };
    // それが届かない公開方法では、取りに行くやり方に替える
    setTimeout(() => { if (!heard) { events.close(); ask(); } }, 6000);
  }
  async function ask() {
    for (;;) {
      try {
        const r = await fetch(session ? '/action' : `/join?${who}`, session ? { method: 'POST', body: JSON.stringify({ ...session, type: 'poll' }) } : undefined);
        if (r.status === 403) { session = null; continue; }
        if (!r.ok) { lost(r.status === 503 || r.status === 429 ? '満員です。空いたら入ります' : RETRY); await pause(5000); continue; }
        for (const [type, data] of await r.json()) hear[type]?.(data);
        await pause(90);
      } catch { $('status').textContent = RETRY; await pause(2000); }
    }
  }
  const pause = (ms) => new Promise((done) => setTimeout(done, ms));
  on('welcome', (data) => {
    for (const o of others.values()) scene.remove(o.root);
    others.clear();
    session = data;
  });
  on('state', (list) => {
    for (const p of list) {
      if (p.id === session?.id) continue;
      let o = others.get(p.id);
      if (!o) {
        o = createAvatar(p.name, p.color);
        o.root.position.set(p.x, floorY(p.x, p.z), p.z);
        others.set(p.id, o);
        log(`${p.name}さんが来ました`);
      }
      o.target = p;
    }
    $('status').textContent = `村にいる人: ${list.length}人`;
  });
  on('leave', ({ id }) => {
    const o = others.get(id);
    if (o) scene.remove(o.root);
    others.delete(id);
  });
  on('chat', ({ id, name: who, text }) => {
    const a = id === session?.id ? me : others.get(id);
    if (a) say(a, text);
    log(`${who}: ${text}`);
  });
  on('emote', ({ id, emote: kind }) => {
    const a = others.get(id);
    if (a) emote(a, kind);
  });
  if (location.hostname.endsWith('.trycloudflare.com')) ask();
  else stream();
  addEventListener('pagehide', () => { if (session) navigator.sendBeacon('/action', JSON.stringify({ ...session, type: 'leave' })); });
}

// ---- 調べる・話す ----
let talkTimer = 0;
function talk(text) {
  $('talk').textContent = text;
  $('talk').hidden = false;
  clearTimeout(talkTimer);
  talkTimer = setTimeout(() => ($('talk').hidden = true), 4500);
}
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
const spots = [
  ...life.spots,
  ...town.spots,
  { x: 0, z: -75.5, r: 3, label: 'お参りして、おみくじを引く', action: { say: () => pickOne(['大吉！いい風が吹く一年に', '中吉。散歩をすると良いことがある', '小吉。ゆっくり歩くのが吉', '吉。友だちと話すと運が開く', '末吉。すいかの食べすぎに注意']) } },
  { x: 9, z: 27, r: 2.6, label: '井戸をのぞく', action: { say: 'ひんやりしてる〜' } },
  { x: -8.7, z: 9.6, r: 2.4, label: 'お地蔵さまに手を合わせる', action: { say: 'いいことがありますように' } },
  { x: 52, z: 18, r: 2.6, label: '時刻表を見る', action: { say: '次のバスは…あしたの朝だ' } },
  { x: 0, z: riverZ(0), r: 2.6, label: '橋から川をながめる', action: { say: () => pickOne(['魚がはねた！', '水がすきとおっている', '川の音が気持ちいい']) } },
].filter((s) => !/買う|いれる/.test(s.label)); // 飲み物や食べ物を手に入れる操作はなし
function nearby() {
  const p = me.root.position, sin = Math.sin(controls.view.yaw), cos = Math.cos(controls.view.yaw);
  let best = null, bestD = Infinity;
  for (const s of spots) {
    const dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz);
    if (s.hidden || d > s.r) continue;
    const score = d * (1.5 - (-sin * dx - cos * dz) / (d + 0.01)); // 近くて、見ている方にある物をえらぶ
    if (score < bestD) { best = s; bestD = score; }
  }
  return best;
}
let seated = null; // 座っている車
const LEAVE = { label: '車からおりる', action: { leave: true } };
function interact() {
  const a = me && (seated ? LEAVE : nearby())?.action;
  if (!a) return;
  controls.stop();
  if (a.seat) { // 車の運転席
    seated = a.seat;
    Object.assign(controls.view, { yaw: a.seat.yaw, pitch: 0.06 });
    return;
  }
  if (a.leave) { seated = null; return; }
  if (a.talk) return talk(`${a.talk.name}「${a.talk.next()}」`);
  a.run?.();
  const text = typeof a.say === 'function' ? a.say() : a.say;
  say(me, text);
  talk(text);
}
$('act').onclick = () => { $('act').blur(); interact(); };

// ---- 操作 ----
function doEmote(kind) {
  if (!me) return;
  controls.stop();
  emote(me, kind);
  if (kind === 'yahoo') say(me, 'ヤッホー！');
  post({ type: 'emote', emote: kind });
}
document.querySelectorAll('[data-emote]').forEach((b) => (b.onclick = () => { b.blur(); $('emotes').hidden = true; doEmote(b.dataset.emote); }));

function openChat() {
  controls.reset();
  $('chat').hidden = false;
  $('say').focus();
}
function closeChat() {
  $('say').blur();
  $('chat').hidden = true;
}
$('talkbtn').onclick = () => ($('chat').hidden ? openChat() : closeChat());
$('say').onkeydown = (e) => e.code === 'Escape' && closeChat();
$('chat').onsubmit = (e) => {
  e.preventDefault();
  const text = $('say').value.trim();
  if (text) post({ type: 'chat', text });
  $('say').value = '';
  closeChat();
};

const controls = createControls({
  canvas: $('view'),
  camera,
  pick: (ray) => ray.intersectObject(terrain, true)[0]?.point,
  onKey(code) {
    if (!me) return;
    if (code === 'KeyF') return toggleFree();
    if (code === 'KeyH' && controls.view.free) return $('hud').classList.toggle('clean');
    if (controls.view.free) return;
    if (code === 'Enter') return openChat();
    if (code === 'KeyE') return interact();
    if (code === 'Space') { if (!seated) physics.jump(me.root.position); return; }
    if (code === 'Escape') $('guide').hidden = true;
      const emotes = { Digit1: 'yahoo', Digit2: 'sit', Digit3: 'wave' };
    if (emotes[code]) doEmote(emotes[code]);
  },
});
const paintQuality = () => {
  $('soft').textContent = ['ぼかし なし', 'ぼかし 弱', 'ぼかし 強'][soft];
  $('soft').classList.toggle('on', soft > 0);
  $('quality').classList.toggle('on', quality);
  $('view').style.filter = quality ? '' : `${soft ? `blur(${soft * 0.5}px) ` : ''}contrast(1.14) saturate(${TIMES[timeIndex].night ? 0.76 : 1.02})`; // 映像効果なしでも色が薄くならないように
};
paintQuality();
$('quality').onclick = () => {
  quality = !quality;
  localStorage.setItem('quality2', quality);
  paintQuality();
  $('quality').blur();
};
$('soft').onclick = () => {
  soft = (soft + 1) % 3;
  localStorage.setItem('soft', soft);
  renderer.setPixelRatio((ratio = SOFT_START[soft]));
  paintQuality();
  resize();
  $('soft').blur();
};
$('mute').onclick = () => { $('mute').textContent = toggleSound() ? '🔇' : '🔊'; $('mute').blur(); };
$('help').onclick = () => { $('guide').hidden = false; $('help').blur(); };
// 見回す速さ
try { $('speed').value = localStorage.getItem('look') ?? 100; } catch {}
$('speed').oninput = () => { controls.look($('speed').value / 100); try { localStorage.setItem('look', $('speed').value); } catch {} };
$('speed').oninput();
$('mood').onclick = () => { $('emotes').hidden = !$('emotes').hidden; $('mood').blur(); };
$('close').onclick = () => ($('guide').hidden = true);

// ---- 一人称だけ ----
controls.view.first = true;
controls.view.pitch = 0.02;

// ---- フリーカメラ ----
const flyPos = new THREE.Vector3();
let before = null;
function toggleFree() {
  if (!me) return;
  const v = controls.view;
  v.free = !v.free;
  controls.stop();
  if (v.free) {
    before = { yaw: v.yaw, pitch: v.pitch };
    flyPos.copy(camera.position);
    camera.getWorldDirection(look);
    v.yaw = Math.atan2(-look.x, -look.z);
    v.pitch = -Math.asin(look.y);
    me.root.visible = true;
    ghost(false);
  } else {
    Object.assign(gaze, before);
    Object.assign(v, before);
    me.root.visible = false;
    camera.position.copy(me.root.position).y += 6;
  }
  $('hud').classList.toggle('flying', v.free);
  $('hud').classList.remove('clean');
  $('fly').hidden = !v.free;
  $('free').classList.toggle('on', v.free);
}
$('free').onclick = () => { $('free').blur(); toggleFree(); };
$('hideui').onclick = () => {
  $('hud').classList.add('clean');
  // もう一度画面にふれると表示が戻る
  setTimeout(() => $('view').addEventListener('pointerdown', () => $('hud').classList.remove('clean'), { once: true }), 300);
};

// ---- 地図 ----
const map = $('map').getContext('2d');
const MAP = { x0: -150, z0: -90, w: 300, h: 470 };
const mapBase = document.createElement('canvas');
mapBase.width = 300;
mapBase.height = 470;
{
  const g = mapBase.getContext('2d');
  g.fillStyle = '#5f8a46';
  g.fillRect(0, 0, 300, 470);
  g.translate(-MAP.x0, -MAP.z0);
  g.fillStyle = '#9dbb6a';
  for (const p of PADDIES) g.fillRect(p.x - p.w / 2, p.z - p.d / 2, p.w, p.d);
  g.strokeStyle = '#4f9ac0';
  g.lineWidth = 11;
  g.beginPath();
  for (let x = -150; x <= 150; x += 6) g.lineTo(x, riverZ(x));
  g.stroke();
  for (const road of ROADS) {
    g.strokeStyle = road.type === 'dirt' ? '#d8c59a' : '#e9e9e6';
    g.lineWidth = ROAD_WIDTH[road.type] * 0.8;
    g.beginPath();
    for (const [x, z] of road.pts) g.lineTo(x, z);
    g.stroke();
  }
  g.strokeStyle = '#333';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-150, RAIL_Z);
  g.lineTo(150, RAIL_Z);
  g.stroke();
  g.font = 'bold 15px sans-serif';
  g.textAlign = 'center';
  g.lineWidth = 3;
  for (const [name, x, z] of [['神社', 0, -74], ['村', -18, 34], ['コンビニ', -30, 96], ['公園', -38, 160], ['無人駅', 0, 214], ['展望台', 90, 174], ['踏切', 56, 234], ['役場', 4, 297], ...SCHOOL_AREAS.map((s) => [s.label, s.x, s.z0 + 40])]) {
    g.strokeStyle = '#222';
    g.strokeText(name, x, z);
    g.fillStyle = '#fff';
    g.fillText(name, x, z);
  }
}
function drawMap() {
  map.drawImage(mapBase, 0, 0);
  const dot = (x, z, r, color, yaw) => {
    map.save();
    map.translate(x - MAP.x0, z - MAP.z0);
    map.rotate(-yaw);
    map.fillStyle = color;
    map.strokeStyle = '#fff';
    map.lineWidth = 2;
    map.beginPath();
    map.moveTo(0, r * 1.6);
    map.lineTo(r, -r);
    map.lineTo(-r, -r);
    map.closePath();
    map.fill();
    map.stroke();
    map.restore();
  };
  for (const o of others.values()) dot(o.root.position.x, o.root.position.z, 5, '#3a7bd5', o.root.rotation.y);
  dot(me.root.position.x, me.root.position.z, 8, '#e0402c', me.root.rotation.y);
}
$('map').onclick = () => $('map').classList.toggle('big');

const marker = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 28), new THREE.MeshBasicMaterial({ color: 0xffe27a, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
marker.rotation.x = -Math.PI / 2;
marker.visible = false;
scene.add(marker);

// ---- はじめる ----
const hueValue = () => $('color').value / 100;
const paintSwatch = () => ($('swatch').style.background = `hsl(${hueValue() * 360} 55% 55%)`);
$('color').oninput = paintSwatch;
paintSwatch();

$('start').onsubmit = (e) => {
  e.preventDefault();
  const name = $('name').value.trim() || '名なし';
  me = createAvatar(name, hueValue());
  ghost = createGhost(me);
  // 駅前から。ほかの人と重ならないように、少しずつずらす
  let sx = 1, sz = 201;
  for (let i = 0; i < 40; i++) {
    const x = (Math.random() - 0.5) * 7, z = 198 + Math.random() * 8;
    if (!physics.blocked(x, z, 0.5)) { sx = x; sz = z; break; }
  }
  me.root.position.set(sx, height(sx, sz), sz);
  me.root.rotation.y = Math.PI;
  camera.position.set(1, 6, 212);
  $('start').hidden = true;
  $('hud').hidden = false;
  document.activeElement?.blur();
  try {
    if (!localStorage.getItem('guided')) { $('guide').hidden = false; localStorage.setItem('guided', '1'); }
  } catch {}
  enableSound();
  connect(name, hueValue());
  controls.view.yaw = gaze.yaw = Math.PI; // 駅の方を向いて始まる
};

// ---- 毎フレーム ----
const R = 0.36; // 体の半径
const vel = { x: 0, z: 0 };
const gaze = { yaw: 0, pitch: 0.02, tall: 1.6, bob: 0, step: 0 };
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches; // ゆれが苦手な人の設定に合わせる
let stuck = 0;
function walk(dt) {
  const p = me.root.position, want = controls.direction(p, dt);
  // 急に動いたり止まったりせず、少し勢いがつく
  const k = 1 - Math.exp(-dt * (want ? 14 : 18));
  vel.x += ((want ? want.x : 0) - vel.x) * k;
  vel.z += ((want ? want.z : 0) - vel.z) * k;
  if (!want && Math.hypot(vel.x, vel.z) < 0.05) vel.x = vel.z = 0;
  const x0 = p.x, z0 = p.z;
  physics.move(p, vel.x * dt, vel.z * dt, R);
  // 動物やほかの人とは重ならない
  for (const a of life.walkers) bump(p, a.g.position, a.r + R);
  for (const o of others.values()) bump(p, o.root.position, 0.7);
  // 走っている電車
  const train = town.train;
  if (train.visible && Math.abs(p.x - train.position.x) < 8.75 + R && Math.abs(p.z - train.position.z) < 1.45 + R) {
    p.z = train.position.z + (p.z < train.position.z ? -1 : 1) * (1.45 + R);
  }
  if (physics.resolve(p, R) > 0.03) { p.x = x0; p.z = z0; }
  // 川の向こうと山には行けない
  const width = THREE.MathUtils.lerp(84, 152, THREE.MathUtils.smoothstep(p.z, 64, 100)) - 3;
  p.x = THREE.MathUtils.clamp(p.x, -width, width);
  p.z = Math.min(p.z, 366);
  const river = riverZ(p.x);
  if (!(Math.abs(p.x) < 2.1 && Math.abs(p.z - riverZ(0)) < 7.4)) { // 川は橋の上だけ渡れる
    if (z0 > riverZ(x0)) p.z = Math.max(p.z, river + 7);
    else { // 神社の境内
      p.z = THREE.MathUtils.clamp(p.z, -81, river - 7);
      p.x = THREE.MathUtils.clamp(p.x, -22, 22);
    }
  }
  // ぶつかった向きの勢いは消える(壁に沿ってすべる)
  const mx = (p.x - x0) / dt, mz = (p.z - z0) / dt;
  if (Math.abs(mx) < Math.abs(vel.x)) vel.x = mx;
  if (Math.abs(mz) < Math.abs(vel.z)) vel.z = mz;
  const pace = Math.hypot(mx, mz);
  stuck = want && pace < 0.5 ? stuck + dt : 0;
  if (stuck > 0.4) controls.stop();
  return pace > 0.6;
}
function bump(p, q, min) {
  const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
  if (d < min && d > 1e-4) { p.x += (dx / d) * (min - d) * 0.5; p.z += (dz / d) * (min - d) * 0.5; }
}

// 重いときは画面の細かさを自動で下げる
let frames = 0, spent = 0, last = performance.now(), frame = 0;
let playing = false, slow = 0, settled = performance.now() + 6000;
function tune() {
  const now = performance.now(), gap = now - last;
  last = now;
  if (me && !playing) { playing = true; settled = now + 6000; } // 遊び始めの準備の重さは数えない
  if (gap > 700 || document.hidden || now < settled) return; // 隠れた画面は1秒1コマに間引かれるので数えない
  spent += gap;
  if (++frames < 60 && spent < 2000) return;
  const fps = (frames * 1000) / spent;
  frames = spent = 0;
  // 重いときは、まず映像効果と遠くの描き込みから減らす
  slow = fps < 24 && ratio <= 0.65 ? slow + 1 : 0; // 読み込み直後の一時的な重さでは切らない
  if (slow >= 6 && (quality || reach > 1)) {
    quality = false;
    reach = 1;
    paintQuality();
    return;
  }
  // 画面を粗くしてもまだ重いときは、影を消し、次に描く距離を縮める
  if (fps < 22 && ratio <= 0.66) {
    const suns = scene.children.filter((o) => o.isDirectionalLight);
    if (suns[0].castShadow) for (const sun of suns) sun.castShadow = false;
    else reach = 0.6;
    quality = false;
  }
  const next = fps < 26 ? Math.max(quality || reach > 1 ? 0.6 : 0.5, ratio - (fps < 15 ? 0.3 : 0.15)) : fps > (ratio < SOFT_START[soft] ? 28.5 : 50) // 省電力で30コマに制限される端末もある
    ? Math.min(SOFT_TOP[soft], ratio + 0.1) : ratio;
  if (next === ratio) return;
  ratio = next;
  renderer.setPixelRatio(ratio);
  resize();
}

// 建物の中にいるか
const indoors = (p) => town.rooms.some((r) => {
  const ox = p.x - r.x, oz = p.z - r.z, c = Math.cos(r.turn), s = Math.sin(r.turn);
  return Math.abs(ox * c - oz * s) < r.w && Math.abs(ox * s + oz * c) < r.d;
});

// 遠くの小さい物は描かない
const cull = createCuller(scene);
const wild = createWild(scene, obstacles, light);
await breathe(68);
const physics = createPhysics({ obstacles, shapes: kit.shapes, floorY });
kit.shapes.length = 0; // 判定を作り終えたら不要
const mirrors = createMirrors(scene, renderer, kit.mirrors, light);
const showMe = () => {
  if (!me) return () => {};
  const was = me.root.visible;
  me.root.visible = !seated;
  ghost(false);
  return () => { me.root.visible = was; ghost(!controls.view.free); };
};
let reach = light ? 1 : 1.35; // PCは遠くまで描く。 // 重い端末では小さくする

// 初めて見る物で画面が止まらないよう、絵と描き方を始める前から少しずつ準備しておく
const ready = new Set(), sharing = new Map();
// 画面へ送り終わった絵は、元の絵を手放す(メモリの節約)
function release(x) {
  const image = x.source.data;
  if (x.userData.keep || !image || !ready.has(x.uuid + x.version)) return;
  if (image instanceof HTMLCanvasElement) image.width = image.height = 0;
  else if (image instanceof ImageBitmap) image.close();
  else if (!(image instanceof HTMLImageElement)) return;
  x.source.data = null;
}
// 画面の記憶が消えたときは、絵を作り直すために読み込み直す
$('view').addEventListener('webglcontextrestored', () => location.reload());
let queue = [], fresh = true;
function prepare(budget, now = false) {
  if (!queue.length) {
    if (frame % 45 !== 0 && !now) return;
    const found = new Set();
    scene.traverse((o) => { for (const m of o.material ? [o.material].flat() : []) for (const key in m) if (m[key]?.isTexture && !m[key].isRenderTargetTexture) found.add(m[key]); });
    queue = [...found].filter((x) => !ready.has(x.uuid + x.version) && (x.image?.complete ?? x.image?.width));
    sharing.clear(); // 同じ元の絵を使う物が全部送り終わったら手放す
    for (const x of queue) sharing.set(x.source, (sharing.get(x.source) || 0) + 1);
    // 写真が届くと描き方が変わるので、届き終わったころにもう一度まとめて準備する
    if (queue.length) fresh = true;
    else {
      if (fresh && !now) { fresh = false; effects.warm(quality); }
      return;
    }
  }
  const until = performance.now() + budget;
  do {
    const x = queue.pop();
    ready.add(x.uuid + x.version);
    renderer.initTexture(x);
    const rest = sharing.get(x.source) - 1;
    sharing.set(x.source, rest);
    if (!rest) release(x);
  } while (queue.length && performance.now() < until);
}

const clock = new THREE.Clock();
const eye = new THREE.Vector3(), look = new THREE.Vector3(), focus = new THREE.Vector3();
let sendTimer = 0, sentSpot = '', sending = false;
const tick = () => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  water.update(t);
  buildings.update(dt);
  life.update(t, dt, physics, me && !controls.view.free ? me.root.position : null);
  town.update(t, dt, me ? me.root.position : focus);

  if (me) {
    let moving = false;
    if (!controls.view.free) {
      if (!seated) moving = walk(dt);
      else if (controls.direction(me.root.position, dt)) { seated = null; controls.stop(); } // 歩こうとしたらおりる
    }
    if (!controls.view.free) me.root.rotation.y = controls.view.yaw + Math.PI; // 体はいつも見ている向き
    const p = me.root.position;
    physics.stand(p, dt);
    animatePerson(me, moving, dt);
    if ((sendTimer += dt) > 0.1) {
      sendTimer = 0;
      const spot = [p.x.toFixed(2), p.z.toFixed(2), me.root.rotation.y.toFixed(2), session?.id].join();
      if (spot !== sentSpot && !sending) { // 動いたときだけ、前の分が届いてから送る
        sentSpot = spot;
        sending = true;
        Promise.resolve(post({ type: 'move', x: p.x, z: p.z, r: me.root.rotation.y })).finally(() => (sending = false));
      }
    }
    for (const o of others.values()) {
      const q = o.root.position;
      const dx = o.target.x - q.x, dz = o.target.z - q.z;
      const k = Math.min(1, dt * 12);
      q.x += dx * k;
      q.z += dz * k;
      q.y = floorY(q.x, q.z);
      o.root.rotation.y = o.target.r;
      o.root.visible = Math.hypot(q.x - camera.position.x, q.z - camera.position.z) > 0.7; // 重なった人で前が見えなくならないように
      animatePerson(o, Math.hypot(dx, dz) > 0.15, dt);
    }
    const { yaw, pitch } = controls.view;
    if (controls.view.free) {
      controls.fly(flyPos, dt);
      flyPos.x = THREE.MathUtils.clamp(flyPos.x, -300, 300);
      flyPos.z = THREE.MathUtils.clamp(flyPos.z, -240, 500);
      flyPos.y = THREE.MathUtils.clamp(flyPos.y, height(flyPos.x, flyPos.z) + 0.5, 180);
      camera.position.copy(flyPos);
      camera.lookAt(look.set(flyPos.x - Math.sin(yaw) * Math.cos(pitch), flyPos.y - Math.sin(pitch), flyPos.z - Math.cos(yaw) * Math.cos(pitch)));
    } else {
      me.root.visible = !seated;
      ghost(true);
      // 目線: 高さ、歩くゆれ、首の動きをなめらかにする
      const ease = (rate) => 1 - Math.exp(-dt * rate);
      const pace = moving ? Math.hypot(vel.x, vel.z) : 0;
      gaze.tall += ((me.emote === 'sit' ? 0.95 : 1.6) - gaze.tall) * ease(7);
      gaze.bob += ((CALM ? 0 : Math.min(1, pace / 5)) - gaze.bob) * ease(8);
      gaze.step += (2.6 + pace * 1.15) * dt * (pace > 0.3 ? 1 : 0); // 走ると歩幅も広がる
      gaze.yaw += (yaw - gaze.yaw) * ease(42);
      gaze.pitch += (pitch - gaze.pitch) * ease(42);
      const sway = Math.sin(gaze.step) * 0.016 * gaze.bob, dip = Math.cos(gaze.step * 2) * 0.022 * gaze.bob, breath = CALM ? 0 : Math.sin(t * 1.5) * 0.004;
      if (seated) camera.position.copy(seated.eye);
      else camera.position.set(p.x + Math.cos(gaze.yaw) * sway, p.y + gaze.tall + dip + breath, p.z - Math.sin(gaze.yaw) * sway);
      const { yaw: gy, pitch: gp } = gaze;
      camera.lookAt(look.set(camera.position.x - Math.sin(gy) * Math.cos(gp), camera.position.y - Math.sin(gp), camera.position.z - Math.cos(gy) * Math.cos(gp)));
    }
    drawMap();
    focus.copy(p);
    if (controls.view.free) { // 飛んでいるときは、見ている先を細かく描く
      focus.set(flyPos.x - Math.sin(yaw) * 18, 0, flyPos.z - Math.cos(yaw) * 18);
      focus.y = height(focus.x, focus.z);
    }
    setRiverDistance(Math.abs(p.z - riverZ(p.x)));
    marker.visible = !!controls.target;
    const goal = controls.target;
    if (goal) marker.position.set(goal.x, floorY(goal.x, goal.z) + 0.15, goal.z);
    const near = seated ? LEAVE : nearby();
    $('act').hidden = !near || controls.view.free;
    if (near) $('act').textContent = `${near.label}${light ? '' : ' (E)'}`;
  } else {
    camera.position.set(Math.sin(t * 0.05) * 14, 15, 62);
    camera.lookAt(0, 4, -20);
    focus.set(0, 0, 20);
  }
  vegetation.update(t, focus);
  const from = controls.view.free ? camera.position : focus;
  models.update(from);
  kit.update(from, light ? 30 : 42);
  if (frame % 8 === 0) { cull(from, (light ? 0.75 : 1) * reach); wild.update(from); }
  sky.update(t, camera, focus);
  tune();
  camera.updateMatrixWorld();
  mirrors.update(camera, frame, showMe);
  prepare(me ? 4 : 25);
  renderer.shadowMap.needsUpdate = frame++ % 3 === 0;
  if (quality) effects.render(t);
  else renderer.render(scene, camera);
};

// 絵を全部そろえて画面へ送り、描き方を裏で用意してから、初めて景色を描く
progress(72);
await within(25, Promise.all([photos, models.arrived]));
applyTime();
await breathe(78);
prepare(0, true);
for (const total = queue.length; queue.length;) {
  prepare(30);
  await breathe(78 + (1 - queue.length / total) * 12);
}
progress(91);
await within(60, effects.warm(quality));
// 街灯がつく時間の描き方も、裏で用意しておく(初めて夕方にしたときに固まらないように)
town.lampsOn(true);
effects.warm(quality);
town.lampsOn(false);
fresh = false;
// 最初の数コマは重いので、待ち画面のうちに描いておく
for (let i = 0; i < 4; i++) {
  progress(96 + i);
  await new Promise((done) => setTimeout(done, 30));
  tick();
}
clock.getDelta();
last = performance.now();
settled = last + 6000;
renderer.setAnimationLoop(tick);

// 組み立てが終わるまでは、ボタンを押せないようにしておく
$('go').disabled = false;
$('go').textContent = '村へ行く';
