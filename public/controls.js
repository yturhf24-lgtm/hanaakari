// キーボード・マウス・タッチの操作
import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
const clamp = THREE.MathUtils.clamp;

export function createControls({ canvas, camera, pick, onKey }) {
  const keys = new Set();
  const view = { yaw: 0, pitch: 0.32, dist: 11, first: false, free: false };
  let flySpeed = 16, lift = 0; // フリーカメラの速さと、▲▼ボタン
  const stick = { x: 0, y: 0 };
  const pointers = new Map();
  const ray = new THREE.Raycaster();
  let target = null; // タップした行き先
  let run = false, dash = false, lastW = 0; // 走る: ボタン、またはWを2回・スティックを大きく倒す
  let speedOfLook = 1; // 見回す速さ(あそびかたの画面で変えられる)
  const coarse = matchMedia('(pointer: coarse)').matches;
  let pinch = 0;

  const typing = (e) => e.target.tagName === 'INPUT';
  addEventListener('keydown', (e) => {
    if (e.isComposing || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (['Space', 'Enter'].includes(e.code) || e.code.startsWith('Arrow')) e.preventDefault();
    if (['KeyW', 'ArrowUp'].includes(e.code) && !e.repeat) { dash = performance.now() - lastW < 280; lastW = performance.now(); }
    keys.add(e.code);
    if (e.code === 'KeyV' && !e.repeat) {
      if (locked()) document.exitPointerLock();
      else capture();
      return;
    }
    if (!e.repeat) onKey(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  const reset = () => { keys.clear(); pointers.clear(); hideStick(); };
  addEventListener('blur', reset);
  document.addEventListener('focusin', (e) => e.target.tagName === 'INPUT' && keys.clear());

  // スティックは、使っていないときも置き場所をうすく見せておく
  function hideStick() {
    stick.x = stick.y = 0;
    stick.far = false;
    $('knob').style.translate = '';
    for (const k of ['left', 'top']) $('stick').style[k] = '';
    $('stick').classList.remove('held', 'fast');
    $('stick').hidden = !coarse;
  }
  function moveStick(p) {
    let x = (p.x - p.sx) / 52, y = (p.y - p.sy) / 52;
    const far = Math.hypot(x, y), len = Math.max(1, far);
    stick.far = far > 1.35; // 外まで倒すと走る
    if (far > 1.7) { // 指が離れたら、スティックのほうがついてくる
      p.sx = p.x - (x / far) * 88;
      p.sy = p.y - (y / far) * 88;
      $('stick').style.left = `${p.sx}px`;
      $('stick').style.top = `${p.sy}px`;
    }
    stick.x = x / len;
    stick.y = y / len;
    $('stick').classList.toggle('fast', stick.far);
    $('knob').style.translate = `${stick.x * 42}px ${stick.y * 42}px`;
  }

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    document.activeElement?.blur();
    if (locked()) { if (!view.free) onKey('KeyE'); return; }
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, time: performance.now(), mode: null, type: e.pointerType });
    if (pointers.size === 2) pinch = 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (!p.mode) {
      if (Math.hypot(p.x - p.sx, p.y - p.sy) < (p.type === 'touch' ? 8 : 4)) return;
      // 指で画面の左側をなぞると移動スティック、それ以外は視点
      const stickBusy = [...pointers.values()].some((q) => q.mode === 'stick');
      p.mode = p.type === 'touch' && p.sx < innerWidth * 0.45 && !stickBusy ? 'stick' : 'look';
      if (p.mode === 'stick') {
        $('stick').style.left = `${p.sx}px`;
        $('stick').style.top = `${p.sy}px`;
        $('stick').hidden = false;
        $('stick').classList.add('held');
        target = null;
      }
    }
    if (p.mode === 'stick') return moveStick(p);
    const looks = [...pointers.values()].filter((q) => q.mode === 'look');
    if (looks.length === 2) { // 2本指で拡大・縮小
      const d = Math.hypot(looks[0].x - looks[1].x, looks[0].y - looks[1].y);
      if (pinch) view.dist = clamp(view.dist - (d - pinch) * 0.04, 5, 24);
      pinch = d;
      return;
    }
    // 画面の小さい端末でも、同じなぞり方で同じだけ向きが変わる
    turn(dx, dy, p.type === 'touch' ? clamp(2.6 / Math.min(innerWidth, innerHeight), 0.0035, 0.007) : 0.0045);
  });
  function turn(dx, dy, rate) {
    view.yaw -= dx * rate * speedOfLook;
    view.pitch = clamp(view.pitch + dy * rate * 0.85 * speedOfLook, -1.45, 1.45);
  }
  // V: マウスを動かすだけで見回す(もう一度VかEscで戻る)
  const locked = () => document.pointerLockElement === canvas;
  // マウスを画面にあずける。raw はパソコンの加速を通さない、手の動きそのままの向き
  async function capture() {
    try { await canvas.requestPointerLock({ unadjustedMovement: true }); } catch { try { await canvas.requestPointerLock(); } catch { return false; } }
    await new Promise((done) => setTimeout(done, 30));
    return locked();
  }
  document.addEventListener('pointerlockchange', () => { $('aim').hidden = !locked(); if (!locked()) keys.clear(); });
  addEventListener('mousemove', (e) => { if (locked() && Math.abs(e.movementX) < 400) turn(e.movementX, e.movementY, 0.0024); });
  function up(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    pinch = 0;
    if (p.mode === 'stick') return hideStick();
    // 短いクリックはマウスで見回す状態に、短いタップはその場所へ歩く
    if (e.type !== 'pointerup' || p.mode || performance.now() - p.time > 350) return;
    if (p.type === 'mouse') { capture().then((ok) => ok || view.free || goTo(p)); return; }
    if (!view.free) goTo(p);
  }
  function goTo(p) {
    ray.setFromCamera(new THREE.Vector2((p.x / innerWidth) * 2 - 1, -(p.y / innerHeight) * 2 + 1), camera);
    const hit = pick(ray);
    if (hit && hit.distanceTo(camera.position) < 90) target = hit.clone();
  }
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => {
    if (view.free) flySpeed = clamp(flySpeed * (e.deltaY > 0 ? 0.85 : 1.18), 2, 80);
    else view.dist = clamp(view.dist + e.deltaY * 0.01, 5, 24);
  }, { passive: true });
  for (const [id, way] of [['up', 1], ['down', -1]]) {
    const button = $(id);
    button.addEventListener('pointerdown', (e) => { button.setPointerCapture(e.pointerId); lift = way; });
    for (const type of ['pointerup', 'pointercancel']) button.addEventListener(type, () => (lift = 0));
  }

  // フリーカメラ: 見ている向きに飛ぶ
  function fly(position, dt) {
    const down = (...codes) => codes.some((c) => keys.has(c));
    const forward = -(stick.y + (down('KeyS', 'ArrowDown') ? 1 : 0) - (down('KeyW', 'ArrowUp') ? 1 : 0));
    const side = stick.x + (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0);
    const rise = lift + (down('Space', 'KeyE') ? 1 : 0) - (down('KeyQ', 'KeyC') ? 1 : 0);
    const v = flySpeed * dt * (run || down('ShiftLeft', 'ShiftRight') ? 3 : 1);
    const flat = Math.cos(view.pitch), sin = Math.sin(view.yaw), cos = Math.cos(view.yaw);
    position.x += (-sin * flat * forward + cos * side) * v;
    position.z += (-cos * flat * forward - sin * side) * v;
    position.y += (-Math.sin(view.pitch) * forward + rise) * v;
  }

  $('run').onclick = () => {
    run = !run;
    $('run').classList.toggle('on', run);
    $('run').blur();
  };

  const tap = $('jump');
  tap.addEventListener('pointerdown', () => { navigator.vibrate?.(8); onKey('Space'); });
  tap.onclick = () => tap.blur();

  // 今の入力から、進む向きと速さを返す
  function direction(pos, dt) {
    const down = (...codes) => codes.some((c) => keys.has(c));
    if (down('KeyQ')) view.yaw += dt * 2;
    if (down('KeyR')) view.yaw -= dt * 2;
    if (!down('KeyW', 'ArrowUp')) dash = false;
    const speed = run || dash || stick.far || down('ShiftLeft', 'ShiftRight') ? 8.5 : 4.2;
    let x = stick.x + (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0);
    let z = stick.y + (down('KeyS', 'ArrowDown') ? 1 : 0) - (down('KeyW', 'ArrowUp') ? 1 : 0);
    const len = Math.hypot(x, z);
    if (len >= 0.12) {
      target = null;
      if (len > 1) { x /= len; z /= len; }
      else { x *= len ** 0.4; z *= len ** 0.4; } // 少し倒したときは、ゆっくり歩く
      const sin = Math.sin(view.yaw), cos = Math.cos(view.yaw);
      return { x: (x * cos + z * sin) * speed, z: (z * cos - x * sin) * speed };
    }
    if (!target) return null;
    const tx = target.x - pos.x, tz = target.z - pos.z;
    const d = Math.hypot(tx, tz);
    if (d < 0.25) { target = null; return null; }
    const v = Math.min(speed, d / dt);
    return { x: (tx / d) * v, z: (tz / d) * v };
  }

  hideStick();
  return { view, direction, fly, look: (n) => (speedOfLook = n), reset, get target() { return target; }, stop: () => (target = null) };
}
