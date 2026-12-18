// 車のサイドミラーとカーブミラー。近くの鏡だけ、後ろの景色を実際に描いて映す
import * as THREE from 'three';

export function createMirrors(scene, renderer, list, light) {
  const idle = new THREE.MeshStandardMaterial({ color: 0x8f9a9f, metalness: 1, roughness: 0.14, envMapIntensity: 1 });
  const size = light ? 192 : 384;
  // 同時に映すのは、PCは3枚、スマホは2枚(1コマに描くのは1枚だけ)
  const slots = Array.from({ length: light ? 2 : 3 }, () => {
    const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType });
    return { target, material: new THREE.MeshBasicMaterial({ map: target.texture, color: 0xe4ebee, fog: false }), mirror: null, ready: false };
  });
  const camera = new THREE.PerspectiveCamera(50, 1, 0.12, light ? 50 : 90);

  // 角の丸い板か円。画像は左右を反対にして、ふちほど縮める(凸面鏡)
  const outline = (w, h, round) => {
    if (round) return new THREE.CircleGeometry(w / 2, 36);
    const s = new THREE.Shape(), r = Math.min(w, h) * 0.28, x = w / 2, y = h / 2;
    s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
    s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
    return new THREE.ShapeGeometry(s, 6);
  };
  const mirrors = list.map(({ matrix, w, h, round, fov, range }) => {
    const geo = outline(w, h, round), p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 - p.getX(i) / w, 0.5 + p.getY(i) / h);
    const mesh = new THREE.Mesh(geo, idle);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(matrix);
    mesh.userData.keep = true;
    scene.add(mesh);
    const e = matrix.elements;
    return { mesh, fov, range, w, h, far: w / 2 / Math.tan((fov * Math.PI) / 360), across: new THREE.Vector3(e[0], e[1], e[2]).normalize(), up: new THREE.Vector3(e[4], e[5], e[6]).normalize(), at: new THREE.Vector3(e[12], e[13], e[14]), normal: new THREE.Vector3(e[8], e[9], e[10]).normalize() };
  });

  const toEye = new THREE.Vector3(), way = new THREE.Vector3(), front = new THREE.Vector3(), goal = new THREE.Vector3();
  // 見えている近い鏡ほど小さい値
  function rank(m, eye) {
    toEye.copy(eye.position).sub(m.at);
    const d = toEye.length();
    if (d > m.range || toEye.dot(m.normal) < d * 0.08) return Infinity;
    if (front.dot(toEye) > -d * 0.35 && d > 0.6) return Infinity; // 画面の外
    return d / m.range;
  }
  let turn = 0;
  function update(eye, frame, show) {
    if (frame % 6 === 0) for (const m of mirrors) m.mesh.visible = m.at.distanceTo(eye.position) < m.range * 7;
    eye.getWorldDirection(front);
    const best = mirrors.map((m) => [rank(m, eye), m]).filter(([r]) => r < Infinity).sort((a, b) => a[0] - b[0]).slice(0, slots.length).map(([, m]) => m);
    // 同じ鏡は同じ画像を使い続ける
    for (const s of slots) if (s.mirror && !best.includes(s.mirror)) { s.mirror.mesh.material = idle; s.mirror = null; s.ready = false; }
    for (const m of best) {
      if (slots.some((s) => s.mirror === m)) continue;
      const free = slots.find((s) => !s.mirror);
      if (free) free.mirror = m;
    }
    const waiting = slots.filter((s) => s.mirror);
    if (!waiting.length) return;
    const close = waiting.find((s) => s.mirror === best[0] && s.mirror.at.distanceTo(eye.position) < s.mirror.range * 0.3);
    // 鏡の中を描くのは数コマに1回だけ(景色をもう一度描くのと同じ重さなので)。目の前の鏡を優先する
    if (frame % (light ? 5 : 3) !== 1) return;
    const slot = waiting.find((s) => !s.ready) || (close && Math.floor(frame / 3) % 3 ? close : waiting[turn++ % waiting.length]);
    if (!slot) return;
    const m = slot.mirror;
    // 鏡の裏に映った目の位置から、鏡のわくを窓にしてのぞく。凸面鏡なので目は近めに置き、広く映す
    way.copy(eye.position).sub(m.at);
    way.multiplyScalar(Math.min(1, m.far / way.length()));
    const ex = way.dot(m.across) * (m.range < 20 ? 0.5 : 1), ey = way.dot(m.up), ez = Math.max(0.02, way.dot(m.normal));
    camera.position.copy(m.at).addScaledVector(m.across, ex).addScaledVector(m.up, ey).addScaledVector(m.normal, -ez);
    camera.up.copy(m.up);
    camera.lookAt(goal.copy(camera.position).add(m.normal));
    camera.updateMatrixWorld();
    const near = ez + 0.012, k = near / ez;
    camera.projectionMatrix.makePerspective((-m.w / 2 + ex) * k, (m.w / 2 + ex) * k, (m.h / 2 - ey) * k, (-m.h / 2 - ey) * k, near, camera.far, renderer.coordinateSystem);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const shadows = renderer.shadowMap.needsUpdate, before = renderer.getRenderTarget();
    renderer.shadowMap.needsUpdate = false;
    m.mesh.visible = false;
    const restore = show(); // 自分の姿も映す
    renderer.setRenderTarget(slot.target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(before);
    restore();
    m.mesh.visible = true;
    renderer.shadowMap.needsUpdate = shadows;
    m.mesh.material = slot.material;
    slot.ready = true;
  }
  return { update, mirrors, slots };
}
