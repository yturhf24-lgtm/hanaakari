// 当たり判定と体の動き。置いた部品の形から自動で判定を作る
const CELL = 4;
const STEP = 0.36; // これより低い段はまたげる
const HEAD = 1.45; // これより高い所にある物は、くぐれる

export function createPhysics({ obstacles, shapes, floorY }) {
  const grid = new Map();
  const reach = (o) => (o.w === undefined ? o.r : Math.hypot(o.w, o.d));
  const add = (o) => {
    const r = reach(o) + 0.8; // 体の大きさのぶん広めに登録する
    for (let i = Math.floor((o.x - r) / CELL); i <= Math.floor((o.x + r) / CELL); i++) {
      for (let j = Math.floor((o.z - r) / CELL); j <= Math.floor((o.z + r) / CELL); j++) {
        const key = i * 4096 + j;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(o);
      }
    }
  };
  const around = (x, z) => grid.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) || [];
  const inside = (o, x, z) => {
    if (o.off) return false;
    const dx = x - o.x, dz = z - o.z;
    if (o.w === undefined) return Math.hypot(dx, dz) <= o.r + 0.01;
    const c = Math.cos(o.turn), s = Math.sin(o.turn);
    return Math.abs(dx * c - dz * s) <= o.w + 0.01 && Math.abs(dx * s + dz * c) <= o.d + 0.01;
  };

  for (const o of obstacles) add(o);
  // 大きい物から入れて、すでにある判定にすっぽり入る物は省く
  let count = 0;
  const area = (o) => (o.w === undefined ? o.r * o.r * 3 : o.w * o.d * 4);
  for (const o of [...shapes].sort((a, b) => area(b) - area(a))) {
    const c = Math.cos(o.turn || 0), s = Math.sin(o.turn || 0), w = o.w ?? o.r * 0.7, d = o.d ?? o.r * 0.7;
    const corners = [[w, d], [w, -d], [-w, d], [-w, -d]].map(([x, z]) => [o.x + x * c + z * s, o.z - x * s + z * c]);
    // 足場の端にかかる板(踏切の渡り板など)は、高い方の床から測る
    const middle = floorY(o.x, o.z), floor = Math.min(middle + 0.7, Math.max(middle, ...corners.map(([x, z]) => floorY(x, z))));
    if (o.y1 - floor < STEP || o.y0 - middle > HEAD) continue;
    if (around(o.x, o.z).some((q) => corners.every(([x, z]) => inside(q, x, z)))) continue;
    add(o);
    count++;
  }

  // めり込みの深さと押し出す向き。形に沿って角は丸く回り込む
  const out = { x: 0, z: 0, depth: 0 };
  function touch(o, x, z, r) {
    out.depth = 0;
    if (o.off) return out;
    const dx = x - o.x, dz = z - o.z;
    if (o.w === undefined) {
      const d = Math.hypot(dx, dz), depth = o.r + r - d;
      if (depth > 0) { out.depth = depth; out.x = d > 1e-5 ? dx / d : 1; out.z = d > 1e-5 ? dz / d : 0; }
      return out;
    }
    if (Math.abs(dx) + Math.abs(dz) > (o.w + o.d + r) * 1.5) return out;
    const c = Math.cos(o.turn), s = Math.sin(o.turn);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    const ex = lx - Math.max(-o.w, Math.min(o.w, lx)), ez = lz - Math.max(-o.d, Math.min(o.d, lz));
    const far = Math.hypot(ex, ez);
    let nx, nz, depth;
    if (far > 1e-5) {
      if (far >= r) return out;
      nx = ex / far; nz = ez / far; depth = r - far;
    } else if (o.w - Math.abs(lx) < o.d - Math.abs(lz)) { // 中に入ってしまったら、近い面へ出す
      nx = Math.sign(lx) || 1; nz = 0; depth = o.w - Math.abs(lx) + r;
    } else {
      nx = 0; nz = Math.sign(lz) || 1; depth = o.d - Math.abs(lz) + r;
    }
    out.depth = depth;
    out.x = nx * c + nz * s;
    out.z = -nx * s + nz * c;
    return out;
  }
  // p を物の外へ出す。戻り値は残っためり込み
  function resolve(p, r) {
    let deepest = 0;
    for (let pass = 0; pass < 5; pass++) {
      deepest = 0;
      for (const o of around(p.x, p.z)) {
        const hit = touch(o, p.x, p.z, r);
        if (hit.depth <= 1e-4) continue;
        p.x += hit.x * hit.depth;
        p.z += hit.z * hit.depth;
        deepest = Math.max(deepest, hit.depth);
      }
      if (deepest < 1e-3) return 0;
    }
    return deepest;
  }
  // 細かく分けて進む。はさまって抜けられないときは、その一歩を取り消す
  function move(p, dx, dz, r) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12));
    for (let i = 0; i < steps; i++) {
      const x = p.x, z = p.z;
      p.x += dx / steps;
      p.z += dz / steps;
      if (resolve(p, r) > 0.03) { p.x = x; p.z = z; break; }
    }
  }
  // 高さ: 段は登り、足場がなくなったら落ちる
  // 戻り値: 着地した瞬間の落ちる速さ(m/秒)。着地していなければ 0
  const body = { vy: 0, air: false, grounded: 0 };
  function stand(p, dt) {
    const floor = floorY(p.x, p.z), gap = p.y - floor;
    let landed = 0;
    if (gap > 0.45 || body.vy !== 0) {
      body.air = true;
      body.vy = Math.max(-30, body.vy - 9.8 * dt); // 空気のぶん、落ちる速さには上限がある
      p.y += body.vy * dt;
      if (p.y <= floor && body.vy <= 0) { landed = -body.vy; p.y = floor; body.vy = 0; body.air = false; }
    } else {
      // 下り坂や段を下りるときは、足が地面から離れずについていく
      p.y += (floor - p.y) * Math.min(1, dt * (floor < p.y ? 20 : 14));
      body.air = false;
    }
    body.grounded = body.air ? 0 : body.grounded + dt;
    return landed;
  }
  // 小さくとぶ。地面に足がついているとき(と、足が離れた直後の一瞬)だけ
  const jump = (p) => { if (body.vy === 0 && p.y - floorY(p.x, p.z) < 0.12) { body.vy = 3.6; body.air = true; return true; } return false; };
  // 足もとの坂: 進む向きにどれだけ上るか(高さ/距離)
  const slope = (p, dx, dz) => {
    const l = Math.hypot(dx, dz);
    if (l < 1e-4) return 0;
    const a = floorY(p.x, p.z), b = floorY(p.x + (dx / l) * 0.6, p.z + (dz / l) * 0.6);
    return (b - a) / 0.6;
  };
  const blocked = (x, z, r) => around(x, z).find((o) => touch(o, x, z, r).depth > 0.02);
  return { resolve, move, stand, jump, floorY, blocked, count, body, slope, around, touch };
}
