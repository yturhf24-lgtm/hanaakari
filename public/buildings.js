// 里山の建物: 合掌造り、農家、蔵、神社、橋、畑など
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { height, riverZ } from './terrain.js';
import { createLiving } from './living.js';

export function createBuildings(scene, kit) {
  const { M, put, box, cyl, ball, plane, gable, at, solid, obstacles } = kit;

  const living = createLiving(scene, kit);

  function farmhouse(x, z, turn, roof = M.tile) {
    at(x, z, turn);
    box(9, 0.35, 6.4, M.stone, 0, 0.17, 0);
    box(8.4, 1.1, 5.8, M.wood, 0, 0.9, 0);
    box(8.4, 1.8, 5.8, M.plaster, 0, 2.35, 0);
    for (const px of [-4.2, -1.4, 1.4, 4.2]) for (const s of [-1, 1]) box(0.2, 2.9, 0.2, M.dark, px, 1.8, s * 2.9);
    gable(10.4, 8.2, 2.5, 3.25, roof, M.plaster, 0.28);
    cyl(0.24, 0.24, 10.6, roof, 0, 5.75, 0, 0, 0, Math.PI / 2);
    for (const wx of [-2.8, 0, 2.8]) {
      plane(1.9, 1.9, M.shoji, wx, 1.55, 2.93);
      box(2.1, 0.12, 0.25, M.dark, wx, 2.56, 2.98);
    }
    box(9, 0.16, 1.2, M.wood, 0, 0.55, 3.5);
    box(8.9, 2.4, 7, M.stone, 0, -1.18, 0); // 坂でも浮かない土台
    for (const px of [-3, 1]) { const g = kit.lay(px, 5.6); cyl(0.06, 0.06, 2.05 - g, M.wood, px, (1.95 + g) / 2, 5.6); }
    cyl(0.03, 0.03, 4.2, M.metal, -1, 1.95, 5.6, 0, 0, Math.PI / 2);
    M.sheet ??= new THREE.MeshStandardMaterial({ color: 0xe6e3d8, roughness: 0.95 });
    M.quilt ??= new THREE.MeshStandardMaterial({ color: 0x8fa3b8, roughness: 0.95 });
    kit.hang(1.25, 1.2, M.sheet, -2.1, 1.35, 5.63);
    kit.hang(0.85, 0.8, M.quilt, -0.85, 1.55, 5.63);
    // 横と裏の窓、勝手口、梁
    const lattice = (px, py, pz, ry, w, h) => {
      const c = Math.cos(ry), s = Math.sin(ry);
      const on = (bw, bh, bd, mat, dx, dy, out) => box(bw, bh, bd, mat, px + c * dx + s * out, py + dy, pz - s * dx + c * out, 0, ry, 0);
      on(w, h, 0.04, M.window, 0, 0, 0.02);
      for (const e of [-1, 1]) { on(w + 0.16, 0.1, 0.14, M.dark, 0, (e * h) / 2, 0.06); on(0.1, h, 0.14, M.dark, (e * w) / 2, 0, 0.06); }
      for (let dx = -w / 2 + 0.17; dx < w / 2 - 0.1; dx += 0.17) on(0.035, h, 0.05, M.wood, dx, 0, 0.11);
      on(w + 0.4, 0.07, 0.4, M.tin, 0, h / 2 + 0.2, 0.18); // 小さなひさし
    };
    for (const s of [-1, 1]) {
      lattice(s * 4.2, 2.2, -0.9, (s * Math.PI) / 2, 1.5, 0.9);
      lattice(s * 4.2, 2.2, 1.5, (s * Math.PI) / 2, 1, 0.9);
      lattice(s * 2.6, 2.2, -2.9, Math.PI, 1.4, 0.9);
      box(0.16, 0.18, 5.8, M.dark, s * 4.22, 1.46, 0);
      box(8.5, 0.18, 0.16, M.dark, 0, 1.46, s * 2.92);
      for (let z = -2.6; z <= 2.7; z += 0.45) box(0.03, 1.05, 0.04, M.dark, s * 4.21, 0.9, z); // 板張りの目地
    }
    for (let px = -3.9; px <= 3.9; px += 0.45) box(0.04, 1.05, 0.03, M.dark, px, 0.9, -2.91);
    box(1.1, 2, 0.08, M.wood, 0.1, 1.35, -2.95);
    box(1.26, 0.1, 0.12, M.dark, 0.1, 2.4, -2.96);
    for (const px of [-0.52, 0.72]) box(0.1, 2.05, 0.12, M.dark, px, 1.37, -2.96);
    ball(0.05, M.metal, 0.45, 1.35, -3.02);
    box(1.4, 0.24, 0.7, M.stone, 0.1, 0.12, -3.4);
    box(0.7, 1.9, 0.3, M.wood, 4.0, 1.6, 3.05); // 雨戸の戸袋
    const base = height(x, z);
    living.laundry(2.4, 5.4, base, 3, 2.6);
    living.teaTime(1.7, 0.64, 3.6, 2);
    living.sandals(0, 0.04, 4.4, 0, M.dark);
    living.bicycle(-5.1, 1, base, Math.PI / 2);
    living.pot(3.9, 4.2, base, 1);
    living.pot(-4, 4.3, base, 4, 0.8);
    living.tools(4.9, 2, base);
    living.mailbox(4.6, 5.2, base);
    living.smoke(-2.8, 6, 0);
    // 古びた様子
    living.junk(-5.6, -2.4, base, Math.abs(Math.round(x + z)));
    box(1.7, 1.5, 0.05, M.tin, 3.2, 1.5, 2.96);
    for (let i = 0; i < 14; i++) living.bush(-4 + (i * 2.63) % 8, 0.12, -3.6 - (i % 3) * 0.3, 0.26 + (i % 3) * 0.09, i);

    solid(x, z, turn, 9.2, 7.4);
  }

  // なまこ壁: 黒い平瓦を斜めに張り、目地を白いしっくいで盛り上げた格子(一枚の絵にして軽く)
  const namako = (() => {
    const c = document.createElement('canvas'), S = 512;
    c.width = c.height = S;
    const g = c.getContext('2d');
    g.fillStyle = '#26282a'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 260; i++) { // 瓦の色むらと汚れ
      g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.05})`;
      g.fillRect(Math.random() * S, Math.random() * S, 20 + Math.random() * 60, 20 + Math.random() * 60);
    }
    g.save(); g.translate(S / 2, S / 2); g.rotate(Math.PI / 4);
    const step = S / 4 / Math.SQRT2; // 1枚に横4つのひし形(つなぎ目が合う間かく)
    for (let k = -12; k <= 12; k++) {
      for (const [w, col] of [[17, '#7d7a72'], [12, '#d9d4c6'], [4, '#f2efe6']]) { // 盛り上がった目地: 影・白・光
        g.fillStyle = col;
        g.fillRect(k * step - w / 2 + (w === 17 ? 3 : 0), -S, w, S * 2);
        g.fillRect(-S, k * step - w / 2 + (w === 17 ? 3 : 0), S * 2, w);
      }
    }
    g.restore();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 1.1);
    tex.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 });
  })();
  function kura(x, z, turn) {
    at(x, z, turn);
    box(5, 2.4, 4.4, M.stone, 0, -1.18, 0); // 坂でも浮かない土台
    box(5.04, 1.3, 4.44, namako, 0, 0.65, 0);
    box(5.16, 0.07, 4.56, M.tile, 0, 1.33, 0); // 水切り瓦
    box(4.9, 2.8, 4.3, M.plaster, 0, 2.6, 0);
    gable(6, 5.6, 1.6, 4, M.tile, M.plaster, 0.25);
    box(1.2, 1.9, 0.1, M.dark, 0, 1, 2.22);
    // 入り口: 木の格子戸(鞘戸)と、左右に開いた厚いしっくいの扉
    for (let k = -2; k <= 2; k++) box(0.05, 1.85, 0.05, M.wood, k * 0.24, 1, 2.29);
    for (const y of [0.35, 1.0, 1.7]) box(1.16, 0.05, 0.05, M.wood, 0, y, 2.3);
    for (const s of [-1, 1]) {
      box(0.62, 1.96, 0.24, M.plaster, s * 1.12, 1.03, 2.44);
      box(0.5, 1.84, 0.1, M.plaster, s * 1.12, 1.03, 2.6); // 段になった扉のふち
    }
    box(1, 0.8, 0.14, M.black, 0, 3, 2.18);
    // なまこ壁は横と裏にも。扉の枠、開いた窓の扉、石段
    box(1.5, 0.18, 0.2, M.white, 0, 2.06, 2.22);
    for (const s of [-1, 1]) {
      box(0.16, 2, 0.2, M.white, s * 0.68, 1.02, 2.22);
      box(0.5, 0.86, 0.14, M.white, s * 0.8, 3, 2.3, 0, s * 0.7, 0);
      box(0.06, 0.8, 0.04, M.metal, s * 0.17, 3, 2.27);
    }
    box(0.05, 0.24, 0.05, M.metal, 0.3, 1.05, 2.3);
    box(1.8, 0.2, 0.6, M.stone, 0, 0.1, 2.6);    solid(x, z, turn, 5.2, 4.6);
  }

  function firewood(x, z, turn) {
    at(x, z, turn);
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 9 - (row % 2); i++) {
        const px = i * 0.36 + (row % 2) * 0.18 - 1.5, py = 0.18 + row * 0.3;
        cyl(0.17, 0.17, 1.1, M.wood, px, py, 0, Math.PI / 2, 0, 0, 9);
        cyl(0.13, 0.13, 1.12, M.straw, px, py, 0, Math.PI / 2, 0, 0, 9);
      }
    }
    solid(x, z, turn, 3.4, 1.2);
  }

  farmhouse(-17, 29, 1.35, M.tin);
  farmhouse(-15, -12, 1.35, M.mossTile);
  farmhouse(-44, 42, 0.5);
  farmhouse(19, 33, -0.25, M.mossTile);
  farmhouse(40, 34, -0.1, M.tin);
  farmhouse(-16, 62, 2.9);
  kura(-26.8, 27, 0.35);
  kura(29, 30, -0.3);
  firewood(-9, 32, 1.9);
  firewood(13, 28, 1.4);

  // 木の橋
  at(0, riverZ(0), 0, 0);
  for (let i = -7.2; i <= 7.2; i += 0.5) box(4.6, 0.25, 0.46, M.wood, 0, 0.05, i);
  for (const s of [-1, 1]) {
    for (let i = -7; i <= 7; i += 2.33) {
      box(0.22, 1.2, 0.22, M.dark, s * 2.25, 0.65, i);
      ball(0.16, M.metal, s * 2.25, 1.38, i);
    }
    box(0.16, 0.16, 14.8, M.dark, s * 2.25, 1.2, 0);
    box(0.1, 0.1, 14.8, M.dark, s * 2.25, 0.75, 0);
    box(0.3, 0.34, 15, M.dark, s * 1.5, -0.24, 0); // 桁
    for (const p of [-2.7, 2.7]) {
      cyl(0.19, 0.22, 2.2, M.dark, s * 1.75, -1.5, p);
      box(0.12, 0.12, 5.4, M.dark, s * 1.75, -0.62, 0);
    }
    // 両岸の石積みの橋台と、岸へ広がる袖の石垣、取り付きの坂
    box(5.2, 2.9, 2, M.stone, 0, -1.53, s * 7.1);
    for (const e of [-1, 1]) {
      box(0.55, 2.5, 2.6, M.stone, e * 3, -1.2, s * 7.3, 0, e * s * 0.6);
      cyl(0.3, 0.34, 1.5, M.stone, e * 2.35, 0.55, s * 7.75, 0, 0, 0, 12); // 親柱
      put(new THREE.SphereGeometry(0.3, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1), M.stone, e * 2.35, 1.3, s * 7.75);
    }
    box(4.4, 0.3, 1.7, M.stone, 0, -0.065, s * 8.2, s * 0.125);
  }
  for (const p of [-2.7, 2.7]) box(4.3, 0.26, 0.28, M.dark, 0, -0.44, p); // 橋脚の上の横木

  // お地蔵さま
  for (let i = 0; i < 3; i++) {
    const x = -10 + i * 1.3;
    at(x, 8.6);
    box(1, 0.25, 0.8, M.stone, 0, 0.12, 0);
    cyl(0.25, 0.36, 0.8, M.stone, 0, 0.65, 0);
    ball(0.27, M.stone, 0, 1.28, 0);
    put(new THREE.ConeGeometry(0.3, 0.4, 14), M.red, 0, 0.92, 0.12, 0.25);
    for (const ex of [-0.09, 0.09]) box(0.08, 0.015, 0.02, M.black, ex, 1.3, 0.265);
    obstacles.push({ x, z: 8.6, r: 0.45 });
  }

  // 井戸
  at(9, 27);
  cyl(1, 1.1, 0.9, M.stone, 0, 0.45, 0, 0, 0, 0, 20);
  cyl(0.8, 0.8, 0.05, M.glass, 0, 0.92, 0, 0, 0, 0, 20);
  for (const s of [-1, 1]) box(0.16, 2.4, 0.16, M.dark, s * 1.05, 1.2, 0);
  gable(2.8, 2, 0.7, 2.4, M.tile, M.wood, 0.14);
  cyl(0.02, 0.02, 1.2, M.straw, 0, 1.7, 0);
  cyl(0.2, 0.16, 0.3, M.wood, 0, 1.15, 0);
  obstacles.push({ x: 9, z: 27, r: 1.3 });

  // 畑
  for (let r = 0; r < 4; r++) {
    const z = 20 + r * 2.4;
    at(64, z);
    kit.drape(12, 0.4, 1.2, M.soil, 0, 0, 0.2);
    for (let i = -5; i <= 5; i += 1.6) {
      const g = kit.lay(i, 0);
      if (r < 2) {
        ball(0.42, M.melon, i, g + 0.56, 0, 18);
        cyl(0.02, 0.03, 0.14, M.straw, i, g + 1.01, 0);
        for (let k = 0; k < 5; k++) plane(0.4, 0.3, M.green, i + Math.sin(k * 1.9) * 0.6, g + 0.3 + k * 0.01, Math.cos(k * 1.9) * 0.45, -1.3, k, 0);
      } else {
        cyl(0.04, 0.04, 1.6, M.wood, i, g + 0.9, 0);
        for (let k = 0; k < 14; k++) plane(0.28, 0.2, M.green, i + Math.sin(k * 2.4) * 0.28, g + 0.45 + k * 0.08, Math.cos(k * 2.4) * 0.28, -0.7, k * 2.4, 0);
        for (let k = 0; k < 4; k++) ball(0.09, M.tomato, i + Math.sin(k * 2.1) * 0.32, g + 0.65 + k * 0.22, Math.cos(k * 2.1) * 0.32);
      }
    }
  }

  // 畑のわきの道具
  at(56.5, 24);
  living.tools(0, 0, height(56.5, 24));
  living.bicycle(-1.4, -2, height(56.5, 24), 0.4);

  // 川べりの石
  const riverStone = M.stone.clone();
  riverStone.color.set(0x6f7264);
  riverStone.userData = { ...M.stone.userData };
  for (let i = 0; i < 260; i++) {
    const x = -150 + i * 1.16;
    if (Math.abs(x) < 4) continue;
    const z = riverZ(x) + (i % 2 ? 4.9 : -4.9) + Math.sin(i * 5) * 1.1;
    kit.onSlope(x, z, i, 0.8, 0.8);
    // でこぼこで平たい、苔色の川石
    const rock = new THREE.DodecahedronGeometry(0.28 + (i % 5) * 0.14, 1), at_ = rock.attributes.position, v = new THREE.Vector3();
    for (let k = 0; k < at_.count; k++) {
      v.fromBufferAttribute(at_, k);
      v.multiplyScalar(0.7 + 0.6 * Math.abs(Math.sin(v.x * 23 + v.y * 37 + v.z * 19 + i)));
      at_.setXYZ(k, v.x * 1.25, v.y * 0.55, v.z);
    }
    rock.computeVertexNormals();
    put(rock, riverStone, 0, 0.04, 0, 0, i * 2, 0); // 3分の1ほど土に入る
  }

  // 木のさく
  for (let x = 6; x <= 28; x += 2) {
    at(x, 50.8);
    const rise = kit.lay(2, 0);
    cyl(0.08, 0.08, 1.3, M.wood, 0, 0.35, 0);
    for (const y of [0.75, 0.45]) box(Math.hypot(2, rise), 0.08, 0.06, M.wood, 1, y + rise / 2, 0, 0, 0, Math.atan2(rise, 2));
    obstacles.push({ x, z: 50.8, r: 0.3 });
  }

  // 水車小屋と水車
  const wx = -24, wz = riverZ(wx) + 7.6, flow = -Math.atan((riverZ(wx + 1) - riverZ(wx - 1)) / 2);
  at(wx, wz, flow, 0);
  box(4.7, 2.3, 3.7, M.stone, 0, -1.02, 0); // 川岸の石の土台
  box(4.4, 2.8, 3.4, M.wood, 0, 1.5, 0);
  for (const s of [-1, 1]) for (const e of [-1, 1]) box(0.18, 2.85, 0.18, M.dark, s * 2.2, 1.5, e * 1.7);
  box(1, 1.95, 0.08, M.dark, -0.9, 1.1, 1.73); // 戸
  for (let i = -0.36; i <= 0.4; i += 0.18) box(0.15, 1.8, 0.05, M.wood, -0.9 + i, 1.1, 1.77);
  box(1.1, 0.8, 0.06, M.dark, 1, 1.75, 1.72); // 格子窓
  for (let i = -0.45; i <= 0.5; i += 0.15) box(0.05, 0.8, 0.06, M.wood, 1 + i, 1.75, 1.76);
  gable(5.6, 4.6, 1.8, 2.9, M.thatch, M.wood, 0.4);
  solid(wx, wz, flow, 4.8, 3.8);
  const WHEEL = -2.95; // 小屋の川側の壁から出た軸に付く
  for (const s of [-1, 1]) box(0.2, 3.2, 0.2, M.dark, s * 0.55, -0.35, WHEEL - 0.85, 0, 0, s * 0.3); // 軸の受け
  box(0.5, 0.2, 0.3, M.dark, 0, 1.02, WHEEL - 0.85);
  const wheel = new THREE.Group(), dark = [], wood = [];
  const part = (list, geo, x, y, z, rz = 0) => list.push(geo.rotateZ(rz).translate(x, y, z).toNonIndexed());
  part(dark, new THREE.CylinderGeometry(0.13, 0.13, 2.4, 12).rotateX(Math.PI / 2), 0, 0, 0.1);
  part(wood, new THREE.CylinderGeometry(0.3, 0.3, 1, 14).rotateX(Math.PI / 2), 0, 0, 0);
  for (const s of [-1, 1]) {
    for (const r of [1.72, 2.12]) part(dark, new THREE.TorusGeometry(r, 0.06, 6, 40), 0, 0, s * 0.44);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      part(dark, new THREE.BoxGeometry(0.11, 1.9, 0.08), -Math.sin(a) * 1.1, Math.cos(a) * 1.1, s * 0.44, a);
    }
  }
  for (let i = 0; i < 20; i++) { // 水を受ける羽根板
    const a = (i / 20) * Math.PI * 2;
    part(wood, new THREE.BoxGeometry(0.05, 0.66, 0.86), -Math.sin(a) * 2.02, Math.cos(a) * 2.02, 0, a);
  }
  for (const [list, mat] of [[dark, M.dark], [wood, M.wood]]) {
    const mesh = new THREE.Mesh(mergeGeometries(list), mat === M.dark ? new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 0.8 }) : mat);
    mesh.castShadow = mesh.receiveShadow = true;
    wheel.add(mesh);
  }
  const stand = new THREE.Group();
  stand.position.set(wx + Math.sin(flow) * WHEEL, 1.15, wz + Math.cos(flow) * WHEEL);
  stand.rotation.y = flow;
  stand.add(wheel);
  scene.add(stand);

  let time = 0;
  return { update(dt) { wheel.rotation.z -= dt * 0.6; /* 下の羽根が流れの向きへ動く */ living.update((time += dt)); } };
}
