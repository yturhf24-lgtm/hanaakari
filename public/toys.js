// けると転がる物: ボールと空き缶。重さ、はね返り、坂を転がる、壁ではね返る
import * as THREE from 'three';

// サッカーボールの模様: 正二十面体の12の頂点のまわりを黒くぬる
function ballTexture() {
  const W = 256, H = 128, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d'), img = g.createImageData(W, H);
  const t = (1 + Math.sqrt(5)) / 2;
  const tips = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((v) => new THREE.Vector3(...v).normalize());
  const d = new THREE.Vector3();
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const lon = (x / W) * Math.PI * 2, lat = (y / H) * Math.PI;
      d.set(-Math.cos(lon) * Math.sin(lat), Math.cos(lat), Math.sin(lon) * Math.sin(lat));
      let best = -1, second = -1;
      for (const v of tips) { const k = d.dot(v); if (k > best) { second = best; best = k; } else if (k > second) second = k; }
      const spot = best > 0.94, seam = !spot && best - second < 0.012;
      const v = spot ? 30 : seam ? 120 : 236 + ((x * 7 + y * 13) % 9);
      img.data.set([v, v, spot ? 34 : v - 4, 255], (y * W + x) * 4);
    }
  }
  g.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
function canTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#2f6fb3'; g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#f2f4f6'; g.fillRect(0, 22, 128, 20);
  g.fillStyle = '#2f6fb3'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.fillText('サイダー', 64, 37);
  g.fillStyle = '#c9ced2'; g.fillRect(0, 0, 128, 4); g.fillRect(0, 60, 128, 4);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function createToys(scene, physics, floorY, bounds) {
  const toys = [];
  const ballMat = new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.55 });
  const canMat = new THREE.MeshStandardMaterial({ map: canTexture(), metalness: 0.7, roughness: 0.35 });
  const ballGeo = new THREE.SphereGeometry(0.11, 20, 14);
  const canGeo = new THREE.CylinderGeometry(0.033, 0.033, 0.122, 14);
  canGeo.rotateZ(Math.PI / 2); // 寝かせた向きを基準にする(転がる軸が x)

  function add(kind, x, z) {
    const ball = kind === 'ball';
    const mesh = new THREE.Mesh(ball ? ballGeo : canGeo, ball ? ballMat : canMat);
    mesh.castShadow = true;
    const r = ball ? 0.11 : 0.033;
    const toy = { kind, r, mesh, pos: new THREE.Vector3(x, floorY(x, z) + (ball ? r : 0.061), z), vel: new THREE.Vector3(), home: new THREE.Vector3(x, 0, z), wait: 0, standing: !ball, cool: 0, bounce: ball ? 0.62 : 0.25, drag: ball ? 0.45 : 2.2 };
    if (!ball) mesh.rotation.set(0, 0, Math.PI / 2); // はじめは立っている
    mesh.position.copy(toy.pos);
    scene.add(mesh);
    toys.push(toy);
  }

  const n = new THREE.Vector3(), axis = new THREE.Vector3(), spin = new THREE.Quaternion();
  function step(t, dt) {
    const { pos, vel, r } = t;
    vel.y -= 9.8 * dt;
    pos.addScaledVector(vel, dt);
    const floor = floorY(pos.x, pos.z), bottom = floor + r;
    let ground = false;
    if (pos.y <= bottom) {
      pos.y = bottom;
      if (vel.y < -0.6) vel.y = -vel.y * t.bounce; // はねる
      else vel.y = 0;
      ground = true;
    }
    if (ground) {
      // 坂を転がり落ちる力と、転がるときの抵抗
      const e = 0.3, gx = (floorY(pos.x + e, pos.z) - floorY(pos.x - e, pos.z)) / (2 * e), gz = (floorY(pos.x, pos.z + e) - floorY(pos.x, pos.z - e)) / (2 * e);
      if (Math.abs(gx) < 1.5 && Math.abs(gz) < 1.5) { vel.x -= gx * 9.8 * 0.7 * dt; vel.z -= gz * 9.8 * 0.7 * dt; }
      const k = Math.exp(-t.drag * dt);
      vel.x *= k; vel.z *= k;
      if (Math.hypot(vel.x, vel.z) < 0.03 && Math.hypot(gx, gz) < 0.04) vel.x = vel.z = 0;
    }
    // 壁や物に当たったら、はね返る
    for (const o of physics.around(pos.x, pos.z)) {
      if (o.y1 !== undefined && (o.y1 < pos.y - r || o.y0 > pos.y + r)) continue; // 上をこえる・下をくぐる
      const hit = physics.touch(o, pos.x, pos.z, r);
      if (hit.depth <= 0) continue;
      pos.x += hit.x * hit.depth; pos.z += hit.z * hit.depth;
      n.set(hit.x, 0, hit.z);
      const vn = vel.dot(n);
      if (vn < 0) vel.addScaledVector(n, -(1 + t.bounce * 0.8) * vn);
    }
    // 村の外へは出ない
    const width = bounds(pos.z);
    if (Math.abs(pos.x) > width) { pos.x = Math.sign(pos.x) * width; vel.x *= -0.5; }
    if (pos.z > 366) { pos.z = 366; vel.z *= -0.5; }
    // 転がった距離だけ回す
    const speed = Math.hypot(vel.x, vel.z);
    if (speed > 1e-3 && (ground || t.kind === 'ball')) {
      axis.set(vel.z, 0, -vel.x).normalize();
      spin.setFromAxisAngle(axis, (speed * dt) / r);
      if (t.kind === 'ball') t.mesh.quaternion.premultiply(spin);
      else if (!t.standing) { // 缶は自分の軸のまわりにだけ転がる
        t.mesh.rotation.x += (speed * dt) / r;
        if (speed > 0.3) t.mesh.rotation.y = Math.atan2(vel.x, vel.z);
      }
    }
  }

  function update(dt) {
    for (const t of toys) {
      t.cool = Math.max(0, t.cool - dt);
      // 川に落ちた・遠くへ行った物は、しばらくして元の場所に戻る
      if (t.pos.y < -1.2 || Math.hypot(t.pos.x - t.home.x, t.pos.z - t.home.z) > 70) {
        if ((t.wait += dt) > 6) { t.pos.set(t.home.x, floorY(t.home.x, t.home.z) + t.r + 0.4, t.home.z); t.vel.set(0, 0, 0); t.wait = 0; }
      } else t.wait = 0;
      if (t.standing || (t.vel.lengthSq() < 1e-6 && t.pos.y - floorY(t.pos.x, t.pos.z) - t.r < 0.002)) continue; // 止まっている物は計算しない
      const steps = Math.min(4, Math.ceil(t.vel.length() * dt / (t.r * 0.8)) || 1);
      for (let i = 0; i < steps; i++) step(t, dt / steps);
      t.mesh.position.copy(t.pos);
    }
    // 物どうしもぶつかる
    for (let i = 0; i < toys.length; i++) for (let j = i + 1; j < toys.length; j++) {
      const a = toys[i], b = toys[j], d = a.pos.distanceTo(b.pos), min = a.r + b.r;
      if (d >= min || d < 1e-5) continue;
      n.subVectors(b.pos, a.pos).divideScalar(d);
      const push = (min - d) / 2;
      a.pos.addScaledVector(n, -push); b.pos.addScaledVector(n, push);
      const rel = a.vel.dot(n) - b.vel.dot(n);
      if (rel > 0) { const ma = a.r ** 3, mb = b.r ** 3, j2 = (1.6 * rel) / (1 / ma + 1 / mb); a.vel.addScaledVector(n, -j2 / ma); b.vel.addScaledVector(n, j2 / mb); }
    }
  }

  // 足が当たったらける。走っているほど強く、少し浮く
  const away = new THREE.Vector3();
  function kick(p, vel, R) {
    for (const t of toys) {
      away.set(t.pos.x - p.x, 0, t.pos.z - p.z);
      const d = away.length(), min = R + t.r;
      if (d > min + 0.05 || t.pos.y - p.y > 0.7 || t.pos.y < p.y - 0.3) continue;
      away.divideScalar(d || 1);
      t.pos.x = p.x + away.x * (min + 0.02); t.pos.z = p.z + away.z * (min + 0.02);
      if (t.cool > 0) continue;
      const run = Math.hypot(vel.x, vel.z), toward = Math.max(0, away.x * vel.x + away.z * vel.z) / Math.max(run, 1e-3);
      const power = Math.max(1.2, run * (t.kind === 'ball' ? 1.6 : 1.1)) * (0.4 + 0.6 * toward);
      t.vel.x = away.x * power + vel.x * 0.3; t.vel.z = away.z * power + vel.z * 0.3;
      t.vel.y = Math.min(4.5, run * (t.kind === 'ball' ? 0.45 : 0.25));
      t.cool = 0.25;
      if (t.standing) { t.standing = false; t.mesh.rotation.order = 'YXZ'; t.mesh.rotation.set(0, Math.atan2(away.x, away.z), 0); t.pos.y = floorY(t.pos.x, t.pos.z) + t.r + 0.03; } // 缶はたおれる
    }
  }

  return { add, update, kick, toys };
}
