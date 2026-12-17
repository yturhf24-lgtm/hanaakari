// 外部の小物モデル(Poly Haven、CC0)。一度だけ読み込んで使い回し、近くにいるときだけ描く
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// size は合わせたい大きさ(m)。axis はその大きさを測る向き
const KINDS = {
  barberChair: { id: 'BarberShopChair_01', axis: 'y', size: 1.25 },
  register: { id: 'CashRegister_01', axis: 'x', size: 0.42 },
  tv: { id: 'Television_01', axis: 'x', size: 0.62 },
};

const places = [];
// y は置く面の高さ(モデルの底がここに来る)
export const placeModel = (kind, x, y, z, turn) => places.push({ kind, x, y, z, turn });

export function createModels(scene) {
  const loader = new GLTFLoader(), shown = [], arrived = [];
  for (const [kind, { id, axis, size }] of Object.entries(KINDS)) {
    arrived.push(loader.loadAsync(`assets/models/${id}/${id}.gltf`).then(({ scene: model }) => {
      const box = new THREE.Box3().setFromObject(model);
      const scale = size / box.getSize(new THREE.Vector3())[axis], center = box.getCenter(new THREE.Vector3());
      model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
      model.scale.setScalar(scale);
      model.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
      for (const p of places.filter((v) => v.kind === kind)) {
        const holder = new THREE.Group();
        holder.add(model.clone());
        holder.position.set(p.x, p.y, p.z);
        holder.rotation.y = p.turn;
        holder.visible = false;
        scene.add(holder);
        shown.push(holder);
      }
    }).catch((error) => console.warn(`モデルを読み込めません: ${id}`, error)));
  }
  return {
    arrived: Promise.all(arrived),
    update(focus) {
      for (const h of shown) h.visible = Math.hypot(focus.x - h.position.x, focus.z - h.position.z) < 28;
    },
  };
}
