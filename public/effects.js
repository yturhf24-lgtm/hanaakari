// PC向けの映像処理(✨ボタン): すみの陰(アンビエントオクルージョン)、光のにじみ、輪郭のなめらか化
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// 仕上げ: 目で見たときのような、遠くと画面のふちのやわらかいぼけ。色をととのえ、四隅をわずかに落とす
const FINISH = {
  uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2(1, 1) }, vivid: { value: 1.04 }, time: { value: 0 }, grain: { value: 0.03 }, tDepth: { value: null }, nearFar: { value: new THREE.Vector2(0.2, 1500) }, soft: { value: 1 }, aspect: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 px; uniform sampler2D tDepth; uniform vec2 nearFar; uniform float vivid, time, grain, soft, aspect; varying vec2 vUv;
    float away(vec2 uv) { float z = texture2D(tDepth, uv).x * 2.0 - 1.0; return 2.0 * nearFar.x * nearFar.y / (nearFar.y + nearFar.x - z * (nearFar.y - nearFar.x)); }
    // その距離の、ぼけの大きさ(0-1)。手もとと2〜12m先には、ピントが合っている
    float blurAt(float m) { return smoothstep(10.0, 90.0, m) * 0.8 + smoothstep(0.75, 0.3, m) * 0.9; }
    float rnd(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      if (soft > 0.0) {
        vec2 rim = (vUv - 0.5) * vec2(min(aspect, 1.6), 1.0);
        float m = away(vUv), edge = smoothstep(0.32, 0.85, length(rim)) * 0.55, own = blurAt(m);
        float size = (0.22 + own + edge) * (0.0011 + 0.0016 * soft); // 画面の高さに対する大きさ
        float turn = rnd(gl_FragCoord.xy) * 1.2;
        vec3 sum = c; float weight = 1.0;
        for (int i = 0; i < 14; i++) {
          float a = float(i) * 2.39996 + turn, r = sqrt((float(i) + 0.6) / 14.0) * size;
          vec2 uv = vUv + vec2(cos(a) / aspect, sin(a)) * r;
          float d = away(uv);
          // ピントの合った手前の物の色は、うしろのぼけに混ぜない
          float w = d < m * 0.9 ? 0.12 + blurAt(d) : 1.0;
          sum += texture2D(tDiffuse, uv).rgb * w; weight += w;
        }
        c = sum / weight;
      } else {
      vec3 around = (texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb
        + texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb + texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb) * 0.25;
      c += clamp(c - around, -0.08, 0.08) * 0.4;
      }
      float lum = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(lum), c, vivid);
      // 写真の緑は、絵の具の緑より黄みがあってくすんでいる
      float leafy = clamp((c.g - max(c.r, c.b)) * 5.0, 0.0, 1.0);
      c = mix(c, vec3(lum) * vec3(1.0, 1.06, 0.74), leafy * 0.2);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.42); // 明暗をはっきりさせる
      c = mix(c * vec3(0.97, 1.0, 1.05), c * vec3(1.025, 1.0, 0.955), smoothstep(0.1, 0.8, lum)); // 影は青く、日なたは暖かく
      c = c * 0.972 + 0.014; // 黒をつぶしきらない
      // カメラの粒子。暗い所ほど目立つ
      c += (rnd(floor(vUv / px) + floor(time * 18.0) * 7.31) - 0.5) * grain * (1.25 - lum * 0.8);
      vec2 d = vUv - 0.5;
      c *= 1.0 - dot(d, d) * 0.22;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export function createEffects(renderer, scene, camera) {
  const depth = new THREE.DepthTexture(1, 1);
  const view = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: depth });
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }));
  // 景色を一度だけ描き、奥行きも残しておく
  class ScenePass extends Pass {
    constructor() {
      super();
      this.needsSwap = false;
      this.copy = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.clone(CopyShader.uniforms), vertexShader: CopyShader.vertexShader, fragmentShader: CopyShader.fragmentShader, depthTest: false, depthWrite: false });
      this.quad = new FullScreenQuad(this.copy);
    }
    setSize(w, h) { view.setSize(w, h); }
    render(r, write, read) {
      r.setRenderTarget(view);
      r.clear();
      r.render(scene, camera);
      this.copy.uniforms.tDiffuse.value = view.texture;
      r.setRenderTarget(read);
      this.quad.render(r);
    }
  }
  composer.addPass(new ScenePass());

  const ao = new GTAOPass(scene, camera, 1, 1);
  ao.setGBuffer(depth);
  ao.updateGtaoMaterial({ radius: 1.1, distanceExponent: 1.4, thickness: 0.4, scale: 1.25, samples: 6 });
  // 陰の計算は半分の大きさにして軽くする
  const setSize = ao.setSize.bind(ao);
  let half = 2;
  ao.setSize = (w, h) => setSize(Math.ceil(w / half), Math.ceil(h / half));
  ao.blendIntensity = 0.9;
  composer.addPass(ao);

  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.25, 0.5, 1.1);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const finish = new ShaderPass(FINISH);
  finish.uniforms.tDepth.value = depth;
  finish.uniforms.nearFar.value.set(camera.near, camera.far);
  composer.addPass(finish);

  return {
    resize(width, height, ratio) {
      half = ratio < 0.9 ? 1.25 : 2; // 画面が粗いときは、陰まで粗くしない
      composer.setPixelRatio(ratio);
      composer.setSize(width, height);
      finish.uniforms.px.value.set(1 / (width * ratio), 1 / (height * ratio));
      finish.uniforms.aspect.value = width / height;
    },
    setSoft(level) { finish.uniforms.soft.value = level; },
    setNight(night) {
      finish.uniforms.vivid.value = night ? 0.74 : 1.04; // 暗い所では色が見えにくい
      bloom.strength = night ? 0.34 : 0.18;
      bloom.threshold = night ? 0.85 : 1.6;
    },
    // 描き方(シェーダー)を先に用意する。効果のあるなしで中身が変わる
    warm(on) {
      const jobs = (on ? [view] : [null, view]).map((target) => { // 鏡の中は、いつも view と同じ描き方
        renderer.setRenderTarget(target);
        return renderer.compileAsync(scene, camera).catch(() => {});
      });
      renderer.setRenderTarget(null);
      return Promise.all(jobs);
    },
    render(time) { finish.uniforms.time.value = time % 60; composer.render(); },
  };
}
