// 軽くするためのしくみ: 遠くの小さい物は描かない。それでも重い端末は、影と描く距離を減らす
import * as THREE from 'three';

export function createCuller(scene) {
  const items = [];
  scene.updateMatrixWorld();
  scene.traverse((o) => {
    if (!(o.isMesh || o.isSprite) || (o.isSprite && o.material.fog === false) || !o.frustumCulled) return;
    for (let p = o; p; p = p.parent) if (p.userData.keep) return; // 電車はいつも描く
    let sphere;
    if (o.isSprite) sphere = new THREE.Sphere(new THREE.Vector3(), 2);
    else if (o.isInstancedMesh) { if (!o.userData.range) return; sphere = o.boundingSphere; }
    else { o.geometry.computeBoundingSphere(); sphere = o.geometry.boundingSphere; }
    let range = o.userData.range;
    if (!range) {
      const count = o.isSprite ? 2 : (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
      if (sphere.radius <= 4) range = 65;                      // 人、動物、店の小物
      else if (o.material.map && count < 80) range = 95;       // 看板や張り紙
      else return;                                              // 地面、建物、空はそのまま
    }
    const moving = o.matrixAutoUpdate || o.parent !== scene;
    items.push({ o, sphere, range, center: moving ? null : sphere.center.clone().applyMatrix4(o.matrixWorld) });
  });
  const at = new THREE.Vector3();
  return function cull(focus, scale) {
    for (const { o, sphere, range, center } of items) {
      const c = center || at.copy(sphere.center).applyMatrix4(o.matrixWorld);
      if (Math.hypot(focus.x - c.x, focus.z - c.z) - sphere.radius < range * scale) o.layers.enable(0);
      else o.layers.disable(0);
    }
  };
}
