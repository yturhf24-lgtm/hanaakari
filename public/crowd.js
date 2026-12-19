// ほかの人たち。大勢いても軽いように、体の部分(胴・腕・足)ごとに全員分をまとめて描く
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPerson, animatePerson, textSprite } from './life.js';

const SHIRT = 0xffffff; // この色の所が、その人の服の色になる
const FINE = 14;        // この距離までは細かい形
const SEEN = 260;       // これより遠い人は描かない

// 遠くの人用に、角を減らした形
function coarse(geo) {
  const p = geo.parameters;
  if (geo.type === 'CapsuleGeometry') return new THREE.CapsuleGeometry(p.radius, p.length, 1, 6);
  if (geo.type === 'SphereGeometry') return new THREE.SphereGeometry(p.radius, 7, 5, p.phiStart, p.phiLength, p.thetaStart, p.thetaLength);
  return new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, 8);
}

export function createCrowd(scene, max, floorY, light) {
  const doll = createPerson('', SHIRT); // 全員で使い回す、ポーズ用の人形
  doll.root.updateMatrixWorld(true);
  const joints = [doll.body, ...doll.arms, ...doll.legs];
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float shirt;')
      .replace('#include <color_vertex>', 'vColor = color * mix(vec3(1.0), instanceColor, shirt);');
  };
  material.customProgramCacheKey = () => 'crowd';

  function bake(joint, low) {
    const back = joint.matrixWorld.clone().invert(), list = [];
    (function look(o) {
      for (const child of o.children) {
        if (joints.includes(child)) continue;
        if (child.isMesh) {
          const geo = (low ? coarse(child.geometry) : child.geometry.clone()).applyMatrix4(child.matrixWorld.clone().premultiply(back));
          const n = geo.attributes.position.count, c = child.material.color, colors = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3);
          geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
          geo.setAttribute('shirt', new THREE.BufferAttribute(new Float32Array(n).fill(c.getHex() === SHIRT ? 1 : 0), 1));
          list.push(geo);
        }
        look(child);
      }
    })(joint);
    return mergeGeometries(list);
  }
  const levels = [false, true].map((low) => ({
    count: 0,
    meshes: joints.map((joint) => {
      const m = new THREE.InstancedMesh(bake(joint, low), material, max);
      m.setColorAt(0, new THREE.Color(1, 1, 1));
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      m.castShadow = true;
      m.frustumCulled = false;
      m.count = 0;
      scene.add(m);
      return m;
    }),
  }));
  for (const j of joints) for (const child of [...j.children]) if (!joints.includes(child)) j.remove(child);

  const people = new Map(); // 番号 -> 人
  const drop = (sprite) => { sprite.removeFromParent(); sprite.material.map.dispose(); sprite.material.dispose(); };
  let order = [], count = 0;

  return {
    people,
    pace: 0.25, // 近くの人の知らせが来る間隔(秒)
    add(id, name, hue, x, z, r) {
      this.remove(id);
      const root = new THREE.Group();
      root.position.set(x, floorY(x, z), z);
      root.rotation.y = r;
      scene.add(root);
      people.set(id, { root, name, color: new THREE.Color().setHSL(hue, 0.55, 0.55), body: doll.body, arms: doll.arms, legs: doll.legs,
        from: { x, z }, to: { x, z }, time: 1, span: 1, turn: r, label: null, emote: null, emoteTime: 0, walk: 0, bubble: null, bubbleTime: 0, away: 0 });
    },
    remove(id) {
      const a = people.get(id);
      if (!a) return;
      if (a.label) drop(a.label);
      if (a.bubble) drop(a.bubble);
      a.root.removeFromParent();
      people.delete(id);
    },
    clear() { for (const id of [...people.keys()]) this.remove(id); },
    // 次の知らせが来るころにちょうど着くように、ゆっくり動かす
    place(id, x, z, r, far) {
      const a = people.get(id);
      if (!a) return;
      const p = a.root.position, jump = Math.hypot(x - p.x, z - p.z) > 40;
      a.from = jump ? { x, z } : { x: p.x, z: p.z };
      a.to = { x, z };
      a.time = 0;
      // 遠くの人の知らせは混み具合で間があく。前の知らせからの間に合わせて歩かせる
      const now = performance.now() / 1000, gap = a.heard ? now - a.heard : 2.6;
      a.heard = now;
      a.span = far ? Math.min(12, Math.max(2.6, gap)) : this.pace * 1.2;
      a.turn = r;
    },
    update(dt, eye) {
      for (const a of people.values()) {
        const p = a.root.position;
        let moving = false;
        if (a.time < a.span) {
          a.time += dt;
          const k = Math.min(1, a.time / a.span);
          p.x = a.from.x + (a.to.x - a.from.x) * k;
          p.z = a.from.z + (a.to.z - a.from.z) * k;
          p.y = floorY(p.x, p.z);
          moving = Math.hypot(a.to.x - a.from.x, a.to.z - a.from.z) > 0.05;
        }
        a.moving = moving;
        const spin = Math.atan2(Math.sin(a.turn - a.root.rotation.y), Math.cos(a.turn - a.root.rotation.y));
        a.root.rotation.y += spin * Math.min(1, dt * 10);
        a.away = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z);
      }
      if (count++ % 10 === 0 || order.length !== people.size) order = [...people.values()].sort((a, b) => a.away - b.away);
      for (const l of levels) l.count = 0;
      order.forEach((a, rank) => {
        const body = Math.hypot(a.root.position.x - eye.x, a.root.position.z - eye.z) > 0.7; // 重なった人で前が見えなくならないように
        // 名前は近くの人だけ
        const named = body && a.away < 26 && rank < (light ? 14 : 30);
        if (named && !a.label) {
          a.label = textSprite(a.name, { size: 0.36 });
          a.label.position.y = 2.55;
          a.root.add(a.label);
        }
        if (a.label) a.label.visible = named;
        const bubble = a.bubble;
        animatePerson(a, a.moving, dt);
        if (bubble && !a.bubble) drop(bubble);
        if (!body || a.away > SEEN) return;
        const level = levels[a.away < FINE && rank < 20 ? 0 : 1], i = level.count++;
        doll.root.position.copy(a.root.position);
        doll.root.rotation.y = a.root.rotation.y;
        doll.root.updateMatrixWorld(true);
        level.meshes.forEach((m, k) => { m.setMatrixAt(i, joints[k].matrixWorld); m.setColorAt(i, a.color); });
      });
      for (const { count: n, meshes } of levels) for (const m of meshes) {
        m.count = n;
        for (const b of [m.instanceMatrix, m.instanceColor]) { b.clearUpdateRanges(); b.addUpdateRange(0, n * b.itemSize); if (n) b.needsUpdate = true; }
      }
    },
  };
}
