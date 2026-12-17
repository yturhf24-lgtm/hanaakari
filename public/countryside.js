// 田舎の景色: ビニールハウス、はざかけ、畑、かかし、農小屋
import * as THREE from 'three';
import { FARMS, PADDIES } from './terrain.js';
import { createVegetables } from './plants.js';
import { breathe } from './loading.js';
import { scarecrow } from './fields.js';

export async function createCountryside(kit, props) {
  const { M, put, box, cyl, ball, at, solid, obstacles, world, lay } = kit;
  const HALF = Math.PI / 2;
  const vegetable = createVegetables(kit);
  const vinyl = new THREE.MeshStandardMaterial({ color: 0xeef2f0, transparent: true, opacity: 0.6, roughness: 0.25, side: THREE.DoubleSide, depthWrite: false });

  function greenhouse() {
    const arc = new THREE.CylinderGeometry(2, 2, 8, 14, 1, true, -HALF, Math.PI).rotateX(-HALF);
    for (const s of [-1, 1]) box(0.12, 1.3, 8.1, M.concrete, s * 2.02, -0.53, 0); // すその基礎
    for (const s of [-1, 1]) box(4.1, 1.3, 0.12, M.concrete, 0, -0.53, s * 4.02);
    box(4, 1.2, 8, M.soil, 0, -0.57, 0);
    put(arc, vinyl, 0, 0.1, 0);
    for (let z = -4; z <= 4; z += 1.6) put(new THREE.TorusGeometry(2.02, 0.03, 4, 14, Math.PI), M.metal, 0, 0.1, z);
    put(new THREE.CircleGeometry(2, 14, 0, Math.PI), vinyl, 0, 0.1, -4);
    box(0.06, 0.06, 8, M.metal, 0, 2.12, 0);
    for (const x of [-1, 0, 1]) box(0.6, 0.14, 7.4, M.soil, x, 0.07, 0);
    for (let i = 0; i < 30; i++) vegetable(i % 3 ? 2 : 0, (i % 3) - 1, 0.13, -3.4 + Math.floor(i / 3) * 0.75, i, false);
  }

  // 刈った稲を干す「はざかけ」
  function rack() {
    for (const x of [-3, 0, 3]) for (const s of [-1, 1]) cyl(0.04, 0.05, 2.3, M.wood, x, 0.5, s * 0.4, -s * 0.34, 0, 0, 6);
    cyl(0.04, 0.04, 6.6, M.wood, 0, 1.5, 0, 0, 0, HALF, 6);
    for (let x = -3.1; x <= 3.1; x += 0.3) {
      for (const s of [-1, 1]) put(new THREE.ConeGeometry(0.19, 0.95, 6), M.straw, x, 1.08, s * 0.13, s * 0.16);
    }
  }

  function field() {
    kit.drape(7, 0.4, 6, M.soil, 0, 0, 0.1);
    for (let row = 0; row < 5; row++) {
      const z = -2.3 + row * 1.15;
      // うね: 丸く盛った、でこぼこの土
      const mound = new THREE.CylinderGeometry(0.36, 0.36, 6.6, 14, 44).rotateZ(HALF), mp = mound.attributes.position;
      for (let k = 0; k < mp.count; k++) {
        const r = 1 + Math.sin(mp.getX(k) * 9.1 + row) * 0.05 + Math.sin(mp.getX(k) * 23 + mp.getZ(k) * 31) * 0.05;
        mp.setXYZ(k, mp.getX(k), mp.getY(k) * 0.42 * r + lay(mp.getX(k), z), mp.getZ(k) * r);
      }
      mound.computeVertexNormals();
      put(mound, M.soil, 0, 0.08, z);
      for (let i = 0; i < 9; i++) {
        const x = -3 + i * 0.75, g = lay(x, z);
        if (row === 4) { // 支柱に育つ夏野菜
          cyl(0.015, 0.015, 1.3, M.straw, x, g + 0.75, z, 0, 0, 0, 5);
          vegetable(3, x, g + 0.16, z, i, false);
        } else vegetable([0, 1, 2, 0][row], x, g + 0.16, z, i + row, false);
      }
    }
  }

  function hut() {
    box(3.5, 1.4, 2.7, M.concrete, 0, -0.62, 0); // 坂でも浮かない土台
    box(3.4, 2.2, 2.6, M.tin, 0, 1.1, 0);
    box(3.9, 0.09, 3.2, M.tin, 0, 2.42, 0, 0.14);
    box(1.3, 1.8, 0.05, M.wood, -0.5, 0.9, 1.32);
    for (let i = 0; i < 4; i++) cyl(0.025, 0.025, 1.9, M.wood, 1 + i * 0.16, 0.9, 1.42, -0.12, 0, 0, 5);
    for (let i = 0; i < 3; i++) cyl(0.3, 0.3, 0.75, M.straw, -2.2, 0.3, -0.7 + i * 0.62, 0, 0, HALF, 10); // わら束
  }

  const build = { house: greenhouse, rack, field, hut };
  const size = { house: [4.2, 8.2], rack: [6.6, 0.8], field: null, hut: [3.6, 2.8] };
  for (const f of FARMS) {
    await breathe();
    at(f.x, f.z, f.turn);
    const [hw, hd] = { house: [2.1, 4.1], rack: [3.3, 0.5], field: [3.4, 3], hut: [1.8, 1.4] }[f.type];
    const all = [-hw, 0, hw].flatMap((a) => [-hd, 0, hd].map((b) => lay(a, b)));
    if (Math.max(...all) - Math.min(...all) > (f.type === 'field' ? 1.2 : 0.8)) continue; // 段差の上には建てない
    build[f.type]();
    if (size[f.type]) solid(f.x, f.z, f.turn, ...size[f.type]);
  }

  // 田んぼのかかし
  PADDIES.forEach((p, i) => {
    if (i % 7 !== 3 || p.kind === 'fallow') return;
    at(p.x + p.w / 2 - 1.2, p.z - p.d / 2 + 1.4, i, p.h - 0.28);
    scarecrow(kit, props, i);
  });
}
