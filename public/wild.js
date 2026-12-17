// 外部モデル(Poly Haven、CC0)の下草、岩、切り株、ベンチ、シートをかけた車を村に置く
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { height, riverZ, paddyAt, nearestRoad, LOTS, FARMS, SCHOOL_AREAS, RAIL_Z } from './terrain.js';

export function createWild(scene, obstacles, light) {
  let n = 12345;
  const rand = () => (n = (n * 16807) % 2147483647) / 2147483647;

  // 道、建物、田んぼ、畑、川、線路、ほかの物を避ける
  const blocked = (x, z, r) => obstacles.some((o) => {
    if (o.w === undefined) return Math.hypot(x - o.x, z - o.z) < o.r + r;
    const dx = x - o.x, dz = z - o.z, c = Math.cos(o.turn), s = Math.sin(o.turn);
    return Math.abs(dx * c - dz * s) < o.w + r && Math.abs(dx * s + dz * c) < o.d + r;
  });
  const free = (x, z, r, yard = 6) => nearestRoad(x, z).edge > r + 0.6 && !paddyAt(x, z, r + 0.4) && Math.abs(z - riverZ(x)) > 6.6
    && Math.abs(z - RAIL_Z) > 5 && !LOTS.some((l) => Math.hypot(l.x - x, l.z - z) < yard) && !FARMS.some((f) => Math.hypot(f.x - x, f.z - z) < yard)
    && !SCHOOL_AREAS.some((s) => Math.abs(x - s.x) < s.w / 2 + 1 && z > s.z0 - 1 && z < s.z0 + s.d + 1)
    && !blocked(x, z, r);

  // 範囲の中から空いている場所を選ぶ
  function spread(count, area, r, list) {
    for (let tries = 0, made = 0; made < count && tries < count * 30; tries++) {
      const [x, z] = area();
      if (!free(x, z, r)) continue;
      list.push([x, z, rand() * Math.PI * 2, 0.75 + rand() * 0.55]);
      made++;
    }
    return list;
  }
  // ねらった場所にいちばん近い空き地
  function near(tx, tz, r) {
    for (let d = 0; d < 14; d += 0.7) {
      for (let a = 0; a < 6.28; a += 0.5) {
        const x = tx + Math.cos(a) * d, z = tz + Math.sin(a) * d;
        if (free(x, z, r, 4)) return [x, z];
      }
    }
    return null;
  }

  const bank = () => { const x = -70 + rand() * 140, side = rand() < 0.5 ? -1 : 1; return [x, riverZ(x) + side * (6.8 + rand() * 4)]; };
  const shrine = () => [(rand() < 0.5 ? -1 : 1) * (3 + rand() * 9), -60 + rand() * 55];
  const edge = () => [(rand() < 0.5 ? -1 : 1) * (132 + rand() * 16), 96 + rand() * 130];
  const woods = () => [(rand() < 0.5 ? -1 : 1) * (60 + rand() * 20), -40 + rand() * 110];
  const street = () => [-40 + rand() * 90, 120 + rand() * 90];
  const many = light ? 0.5 : 1;

  // 草むらと低い木は、区画ごとにまとめて描く
  const ferns = [], shrubs = [];
  for (const [area, f, s] of [[bank, 50, 20], [shrine, 34, 16], [edge, 24, 18], [woods, 30, 20], [street, 16, 30]]) {
    spread(Math.round(f * many), area, 0.4, ferns);
    spread(Math.round(s * many), area, 0.4, shrubs);
  }
  // 一つずつ置く物
  const rocks = spread(12, bank, 0.7, []);
  const stumps = [], benches = [], cars = [];
  for (const [x, z] of [[-8, -22], [66, 20], [-66, 30], [136, 150]]) { const p = near(x, z, 0.8); if (p) { stumps.push([...p, rand() * 6, 1]); obstacles.push({ x: p[0], z: p[1], r: 0.55 }); } }
  for (const [x, z, turn] of [[-30, 163, Math.PI], [3.2, -8, -Math.PI / 2], [-6, 92, Math.PI / 2], [10, 287, -Math.PI / 2]]) { const p = near(x, z, 0.9); if (p) { benches.push([...p, turn, 1]); obstacles.push({ x: p[0], z: p[1], r: 0.7 }); } }
  for (const [x, z, turn] of [[-24, 40, 0.3], [-40, 210, 1.4]]) { const p = near(x, z, 2.4); if (p) { cars.push([...p, turn, 1]); obstacles.push({ x: p[0], z: p[1], turn, w: 1, d: 2.25 }); } }
  for (const [x, z] of rocks) obstacles.push({ x, z, r: 0.55 });

  const cells = [];
  const loader = new GLTFLoader();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3();

  // parts の形を places に並べる。size 倍して、底を地面に合わせる
  function place(model, places, size, range, shadow) {
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model), c = bounds.getCenter(new THREE.Vector3());
    const base = new THREE.Matrix4().makeScale(size, size, size).multiply(new THREE.Matrix4().makeTranslation(-c.x, -bounds.min.y, -c.z));
    const areas = new Map();
    for (const p of places) {
      const key = `${Math.floor(p[0] / 36)},${Math.floor(p[1] / 36)}`;
      if (!areas.has(key)) areas.set(key, []);
      areas.get(key).push(p);
    }
    model.traverse((part) => {
      if (!part.isMesh) return;
      const local = base.clone().multiply(part.matrixWorld);
      for (const list of areas.values()) {
        const mesh = new THREE.InstancedMesh(part.geometry, part.material, list.length);
        list.forEach(([x, z, turn, s], i) => {
          q.setFromAxisAngle(up, turn);
          m.compose(v.set(x, height(x, z) - 0.02, z), q, one.setScalar(s)).multiply(local);
          mesh.setMatrixAt(i, m);
        });
        mesh.receiveShadow = true;
        mesh.castShadow = shadow;
        mesh.computeBoundingSphere();
        mesh.visible = false;
        scene.add(mesh);
        cells.push({ mesh, range });
      }
    });
  }
  const load = (id, done) => loader.load(`assets/models/${id}/${id}.gltf`, ({ scene: model }) => done(model), undefined, (error) => console.warn(`モデルを読み込めません: ${id}`, error));
  // 1つのファイルに何株も入っているので、1株ずつ取り出して混ぜる
  const variants = (id, places, size, range) => load(id, (model) => {
    const kinds = [...model.children];
    kinds.forEach((kind, i) => {
      const alone = new THREE.Group();
      kind.position.set(0, 0, 0);
      alone.add(kind);
      place(alone, places.filter((_, k) => k % kinds.length === i), size, range, false);
    });
  });
  variants('fern_02', ferns, 1.1, light ? 26 : 40);
  variants('shrub_03', shrubs, 2.4, light ? 26 : 40);
  load('rock_09', (model) => place(model, rocks, 8, 45, true));
  load('tree_stump_01', (model) => place(model, stumps, 0.65, 40, true));
  load('painted_wooden_bench', (model) => place(model, benches, 1.3, 45, true));
  load('covered_car', (model) => place(model, cars, 1, 80, true));

  return {
    update(focus) {
      for (const { mesh, range } of cells) {
        const s = mesh.boundingSphere;
        mesh.visible = Math.hypot(focus.x - s.center.x, focus.z - s.center.z) - s.radius < range;
      }
    },
  };
}
