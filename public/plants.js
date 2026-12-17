// 畑の野菜
import * as THREE from 'three';

export function createVegetables({ M, put, cyl, ball }) {
  const HALF = Math.PI / 2;
  // キャベツ、ねぎ、大根: 葉を1枚ずつ重ねる
  const leafGreen = [0x6f8f4a, 0x86a258, 0x587a3a].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, side: THREE.DoubleSide }));
  for (const m of leafGreen) m.userData.soft = true;
  return function vegetable(kind, x, y, z, n, fine = true) {
    if (kind === 1) {
      for (let i = 0; i < 7; i++) cyl(0.004, 0.02, 0.5 + (i % 3) * 0.08, leafGreen[i % 3], x + Math.sin(i * 2.1) * 0.1, y + 0.24, z + Math.cos(i * 2.1) * 0.1, Math.cos(i * 2.1) * 0.25, 0, -Math.sin(i * 2.1) * 0.25, 5);
      return;
    }
    if (kind === 3) { // 支柱に育つトマト
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4 + n, h = 0.15 + i * 0.085;
        put(new THREE.SphereGeometry(0.15, 4, 3, 0, Math.PI, 0.4, 2).scale(0.7, 1, 0.25).rotateX(1.2).rotateY(-a + HALF).translate(x + Math.cos(a) * 0.12, y + h, z + Math.sin(a) * 0.12), leafGreen[i % 3]);
        if (i % 4 === 1) ball(0.045, M.tomato, x + Math.cos(a) * 0.14, y + h - 0.05, z + Math.sin(a) * 0.14, 8);
      }
      return;
    }
    const rings = kind ? [[9, 0.3, 0.75, 0.2]] : [[6, 0.21, 1.15, 0.2], [5, 0.15, 0.65, 0.17], [4, 0.09, 0.25, 0.13]];
    if (!kind) put(new THREE.SphereGeometry(0.13, 12, 9).scale(1, 0.85, 1), leafGreen[1], x, y + 0.13, z);
    else cyl(0.05, 0.05, 0.1, M.white, x, y + 0.02, z, 0, 0, 0, 10);
        for (const [count, out, lean, size] of rings) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + n + out * 9;
        const g = new THREE.SphereGeometry(size, fine ? 8 : 4, fine ? 5 : 3, 0, Math.PI, 0.5, 1.9).scale(kind ? 0.32 : 0.8, kind ? 1.25 : 0.95, 0.3);
        g.rotateX(lean).rotateY(-a + HALF).translate(x + Math.cos(a) * out * 0.75, y + (kind ? 0.2 : 0.12), z + Math.sin(a) * out * 0.75);
        put(g, leafGreen[(i + n) % 3]);
      }
    }
  }
}
