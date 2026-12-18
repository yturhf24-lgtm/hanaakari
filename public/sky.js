// 空・雲・太陽と、時間帯ごとの光
import * as THREE from 'three';
import { height } from './terrain.js';

// 影は2段: 近くは細かく、その外は村全体を写した大きい影。境目はぼかしてつなぐ
const CAST = 'getShadow( directionalShadowMap[ N ], directionalLightShadows[ N ].shadowMapSize, directionalLightShadows[ N ].shadowIntensity, directionalLightShadows[ N ].shadowBias, directionalLightShadows[ N ].shadowRadius, vDirectionalShadowCoord[ N ] )';
const cast = (n) => CAST.replaceAll('N', n);
{
  const chunk = THREE.ShaderChunk.lights_fragment_begin;
  const patched = chunk.replace(/directionalLightShadow = directionalLightShadows\[ i \];\s*directLight\.color \*= [^\n]*\n/, `
		#if UNROLLED_LOOP_INDEX == 0
		if ( directLight.visible && receiveShadow ) {
			vec2 rim = abs( vDirectionalShadowCoord[ 0 ].xy / vDirectionalShadowCoord[ 0 ].w - 0.5 ) * 2.0;
			float inside = 1.0 - smoothstep( 0.8, 0.97, max( rim.x, rim.y ) );
			float shade = 1.0;
			#if NUM_DIR_LIGHT_SHADOWS > 1
			if ( inside < 1.0 ) shade = ${cast(1)};
			#endif
			if ( inside > 0.0 ) shade = mix( shade, ${cast(0)}, inside );
			directLight.color *= shade;
		}
		#endif
`);
  if (patched === chunk) console.warn('影のつなぎを入れられませんでした');
  THREE.ShaderChunk.lights_fragment_begin = patched;
}

export const TIMES = [
  { name: '朝', icon: '🌅', top: 0x6fa8dc, horizon: 0xf6dcc0, sun: [0.8, 0.28, 0.35], sunColor: 0xffd9a8, light: 2.2, hemi: 1.1, cloud: 0xfff0e4, night: 0 },
  { name: '昼', icon: '☀️', top: 0x2f7fd6, horizon: 0xbfdcf0, sun: [0.45, 0.85, 0.3], sunColor: 0xfff4e0, light: 3, hemi: 1.3, cloud: 0xffffff, night: 0 },
  { name: '夕方', icon: '🌇', top: 0x4c5f9e, horizon: 0xf5a25d, sun: [-0.85, 0.18, -0.35], sunColor: 0xffb070, light: 2.8, hemi: 1.5, cloud: 0xffc08a, night: 0 },
  { name: '夜', icon: '🌙', top: 0x07102b, horizon: 0x24365e, sun: [-0.35, 0.6, -0.6], sunColor: 0x9fb8ff, light: 0.4, hemi: 0.42, cloud: 0x2c3a5c, night: 1 },
];

const vertex = `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const fragment = `
uniform vec3 top, horizon, sunColor, cloudColor, sunDir;
uniform float time, night;
varying vec3 vDir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}
void main() {
  vec3 d = normalize(vDir);
  float y = max(d.y, 0.0);
  vec3 col = mix(horizon, top, pow(y, 0.55));
  float s = max(dot(d, sunDir), 0.0);
  col += sunColor * (pow(s, 900.0) * 3.0 + pow(s, 12.0) * 0.25);
  if (night > 0.5) {
    vec2 g = d.xz / (d.y + 0.3) * 160.0;
    col += step(0.995, hash(floor(g))) * smoothstep(0.35, 0.0, length(fract(g) - 0.5)) * 1.5 * y;
  }
  vec2 uv = d.xz / (y + 0.12) * 1.4 + vec2(time * 0.006, 0.0);
  float c = smoothstep(0.5, 0.82, fbm(uv));
  float shade = fbm(uv * 1.8 + 7.0);
  col = mix(col, cloudColor * (0.75 + 0.4 * shade), c * smoothstep(0.02, 0.22, d.y) * 0.95);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createSky(scene, renderer, shadowSize) {
  const uniforms = {
    top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sunColor: { value: new THREE.Color() },
    cloudColor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, time: { value: 0 }, night: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: fragment, side: THREE.BackSide, depthWrite: false, fog: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 20), material);
  dome.frustumCulled = false;
  scene.add(dome);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x556b3a, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  const NEAR = shadowSize > 1024 ? 36 : 26, FAR = 130;
  Object.assign(sun.shadow.camera, { left: -NEAR, right: NEAR, top: NEAR, bottom: -NEAR, near: 1, far: 260 });
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 1.3;
  scene.add(hemi, sun, sun.target);
  // 遠くの影だけを作る、明るさ0の光。歩いて離れたときだけ描き直すので軽い
  const wide = shadowSize > 1024 ? new THREE.DirectionalLight(0xffffff, 0) : null;
  if (wide) {
    wide.castShadow = true;
    wide.shadow.mapSize.set(2048, 2048);
    Object.assign(wide.shadow.camera, { left: -FAR, right: FAR, top: FAR, bottom: -FAR, near: 1, far: 620 });
    wide.shadow.bias = -0.0012;
    wide.shadow.normalBias = 0.2;
    wide.shadow.autoUpdate = false;
    scene.add(wide, wide.target);
  }
  let stale = true, redrawn = 0, early = 0;
  const wideAt = new THREE.Vector3(1e6, 0, 0), ahead = new THREE.Vector3(), aim = new THREE.Vector3();
  const sideways = new THREE.Vector3(), upward = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  // 影のつぶの大きさに合わせて動かす(歩いても影のふちがちらつかない)
  const snap = (p, texel) => {
    sideways.crossVectors(UP, dir).normalize();
    upward.crossVectors(dir, sideways);
    const a = p.dot(sideways), b = p.dot(upward);
    return p.addScaledVector(sideways, Math.round(a / texel) * texel - a).addScaledVector(upward, Math.round(b / texel) * texel - b);
  };
  scene.fog = new THREE.Fog(0xffffff, 30, 950);

  // 遠くに重なる山並み。谷ひだと林のむらを描き、奥ほど青くかすませる。すそには谷のもやがたまる
  const haze = { night: { value: 0 }, lit: { value: 1 } };
  const ridges = [[430, 92, 0.2, 5.1], [520, 138, 0.36, 1.7], [620, 190, 0.52, 8.3], [690, 236, 0.66, 3.9]].map(([radius, tall, fade, n]) => {
    const positions = [], index = [], rise = [], SEG = 1800;
    const hash = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
    const wave = (a, k) => { const x = (a / (Math.PI * 2)) * k, i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i % k, k + n) * (1 - u) + hash((i + 1) % k, k + n) * u; };
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      const shape = wave(a, 9) * 0.5 + (1 - (wave(a, 23) * 2 - 1) ** 2) * 0.24 + wave(a, 61) * 0.13 + wave(a, 170) * 0.05 + wave(a, 640) * 0.018;
      // 尾根のふちは木のこずえででこぼこ(近い山ほど大きく見える)
      const crowns = (1 - (wave(a, 420) * 2 - 1) ** 2) * 0.6 + (1 - (wave(a, 1100) * 2 - 1) ** 2) * 0.4;
      positions.push(Math.cos(a) * radius, -30, Math.sin(a) * radius + 140, Math.cos(a) * radius, tall * (0.3 + shape) + crowns * 9 * (1 - fade), Math.sin(a) * radius + 140);
      rise.push(i / SEG, 0, i / SEG, 1);
      if (i < SEG) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(rise, 2));
    geo.setIndex(index);
    const tone = { value: new THREE.Color() }, air = { value: new THREE.Color() };
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: { tone, air, fade: { value: fade }, night: haze.night, seed: { value: n } }, side: THREE.DoubleSide, fog: false,
      vertexShader: 'varying vec2 vUv; varying vec3 vAt; void main() { vUv = uv; vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 tone, air; uniform float fade, night, seed; varying vec2 vUv; varying vec3 vAt;
        float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          float along = vUv.x * 2600.0 + seed * 91.0, y = vAt.y;
          float warp = n2(vec2(along * 0.012, y * 0.03)) * 60.0;
          // 尾根から落ちる谷ひだ: 片側に日が当たる
          float fold = n2(vec2((along + warp + y * 0.7) * 0.03, y * 0.006)) * 0.6 + n2(vec2((along - warp * 0.6 - y * 0.5) * 0.085, y * 0.02)) * 0.4;
          float woods = n2(vec2(along * 0.22, y * 0.34)) * 0.6 + n2(vec2(along * 0.7, y * 0.9)) * 0.4;
          float lit = (smoothstep(0.3, 0.7, fold) - 0.5) * 0.75 + (woods - 0.5) * 0.5;
          // 杉の植林(暗い緑)と雑木林(明るい黄緑)がまだらに混ざる
          float grove = smoothstep(0.42, 0.62, n2(vec2(along * 0.018, y * 0.025)) * 0.75 + n2(vec2(along * 0.09, y * 0.12)) * 0.25);
          vec3 base = mix(tone * vec3(1.18, 1.22, 0.92), tone * vec3(0.72, 0.8, 0.86), grove);
          vec3 c = base * (1.0 + lit * (1.0 - fade) * 1.25 * mix(1.0, 0.3, night));
          float mist = fade + (1.0 - fade) * 0.55 * smoothstep(0.6, 0.0, vUv.y);
          gl_FragColor = vec4(mix(c, air, mist), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    scene.add(mesh);
    return { mesh, fade, tone: tone.value, air: air.value };
  });
  // 太陽のまぶしさと、レンズに出る光の輪
  const soft = (stops) => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (const [at, color] of stops) grad.addColorStop(at, color);
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const sprite = (map, size, depthTest) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest, fog: false, blending: THREE.AdditiveBlending }));
    s.scale.setScalar(size);
    s.renderOrder = 10;
    scene.add(s);
    return s;
  };
  const glare = sprite(soft([[0, 'rgba(255,255,255,1)'], [0.05, 'rgba(255,250,225,.95)'], [0.16, 'rgba(255,220,150,.3)'], [1, 'rgba(255,200,120,0)']]), 190, true);
  const dot = soft([[0, 'rgba(255,230,190,.1)'], [0.8, 'rgba(255,220,170,.05)'], [1, 'rgba(255,255,255,0)']]);
  const flares = [[0.8, dot, 0.03], [1.25, dot, 0.05]].map(([along, map, size]) => ({ along, size, s: sprite(map, 1, false) }));
  const sunAt = new THREE.Vector3(), probe = new THREE.Vector3(), forward = new THREE.Vector3();
  let open = 0;

  // 山にかくれていないか
  const visible = (from, d) => {
    for (let r = 6; r < 260; r += 8) {
      probe.copy(from).addScaledVector(d, r);
      if (height(probe.x, probe.z) > probe.y) return 0;
    }
    return 1;
  };
  function shine(camera) {
    const night = uniforms.night.value;
    glare.visible = !night;
    glare.position.copy(camera.position).addScaledVector(dir, 600);
    glare.material.color.copy(sun.color);
    camera.getWorldDirection(forward);
    sunAt.copy(glare.position).project(camera);
    const inView = forward.dot(dir) > 0 && Math.abs(sunAt.x) < 1.1 && Math.abs(sunAt.y) < 1.1;
    open += ((inView && !night ? visible(camera.position, dir) : 0) - open) * 0.12;
    for (const f of flares) {
      f.s.visible = open > 0.02;
      if (!f.s.visible) continue;
      // 画面の中心をはさんで、太陽の反対側に並べる
      probe.set(sunAt.x * (1 - f.along), sunAt.y * (1 - f.along), 0.5).unproject(camera).sub(camera.position).normalize();
      f.s.position.copy(camera.position).addScaledVector(probe, 5);
      f.s.scale.setScalar(f.size * 5);
      f.s.material.opacity = open;
    }
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), material));
  let env;
  const dir = new THREE.Vector3();

  let photo = null, photoEnv = null, photoSun = null, last = null;
  function usePhoto(texture, sunDir) {
    photo = texture;
    // ほかの時間の空と同じ大きさで作る(大きさが違うと、切りかえのたびに描き方を作り直して固まる)
    const ball = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: { sky: { value: texture } },
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D sky; varying vec3 vDir; void main() { vec3 d = normalize(vDir); gl_FragColor = vec4(min(textureLod(sky, vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5), 0.0).rgb, vec3(200.0)), 1.0); }',
    })), around = new THREE.Scene();
    around.add(ball);
    photoEnv = pmrem.fromScene(around).texture;
    ball.geometry.dispose();
    ball.material.dispose();
    photoSun = sunDir;
    if (last) set(last);
  }

  function set(t) {
    last = t;
    stale = true;
    uniforms.top.value.set(t.top);
    uniforms.horizon.value.set(t.horizon);
    uniforms.sunColor.value.set(t.sunColor);
    uniforms.cloudColor.value.set(t.cloud);
    uniforms.sunDir.value.set(...t.sun).normalize();
    uniforms.night.value = t.night;
    dir.copy(uniforms.sunDir.value);
    sun.color.set(t.sunColor);
    sun.intensity = t.light;
    hemi.color.set(t.horizon).lerp(new THREE.Color(t.top), t.night ? 0 : 0.45).lerp(new THREE.Color(0xffffff), 0.5); // 日陰には空の青も入る
    hemi.intensity = t.hemi;
    scene.fog.color.set(t.horizon).lerp(new THREE.Color(t.top), t.name === '夕方' ? 0.45 : 0.25);
    haze.night.value = t.night;
    for (const r of ridges) {
      r.tone.set(t.night ? 0x0a1420 : 0x24402f);
      r.air.set(t.night ? 0x1a2a4a : t.name === '昼' ? 0x7fa3c4 : t.horizon);
      if (!t.night && t.name !== '昼') r.air.lerp(new THREE.Color(t.top), t.name === '夕方' ? 0.62 : 0.35);
      if (t.name === '夕方') { r.air.multiplyScalar(0.62 + r.fade * 0.3); r.tone.multiplyScalar(0.55); } // 夕方の山は、空より暗い影絵になる
    }
    // 水面に映る空を作り直す
    // 昼は実写の空と、その光を使う
    const real = photo && t.name === '昼';
    env?.dispose();
    env = real ? null : pmrem.fromScene(envScene);
    scene.environment = env?.texture;
    scene.environmentIntensity = 0.35;
    dome.visible = !real;
    scene.background = real ? photo : null;
    if (real) {
      scene.environment = photoEnv;
      scene.environmentIntensity = 0.65;
      hemi.color.set(0xbcd4ff); // 日陰は空の青、日なたはあたたかく
      hemi.intensity = 0.95;
      sun.intensity = 3.5; // 夏の強い日差し
      sun.color.set(0xffe6bf);
      scene.fog.color.set(0x86a6c0); // 遠くは青くかすむ
      dir.copy(photoSun);
    }
  }

  function update(time, camera, focus) {
    uniforms.time.value = time;
    dome.position.copy(camera.position);
    // 見ている先を中心にして、同じ細かさで遠くまで影を出す
    camera.getWorldDirection(ahead).setY(0);
    if (ahead.lengthSq() > 1e-4) ahead.normalize();
    aim.copy(focus).addScaledVector(ahead, NEAR * 0.55);
    sun.target.position.copy(snap(aim, (NEAR * 2) / shadowSize));
    sun.position.copy(aim).addScaledVector(dir, 130);
    if (wide) {
      const loading = early < 8 && time - redrawn > 4; // 木や家具が後から届くあいだ
      if (stale || loading || Math.hypot(focus.x - wideAt.x, focus.z - wideAt.z) > 30) {
        if (loading) early++;
        stale = false;
        redrawn = time;
        wideAt.copy(focus);
        aim.copy(focus).setY(0);
        wide.target.position.copy(snap(aim, (FAR * 2) / 2048));
        wide.position.copy(aim).addScaledVector(dir, 300);
        wide.shadow.needsUpdate = true;
      }
    }
    shine(camera);
  }
  return { set, update, usePhoto };
}
