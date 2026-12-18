// 田舎の音(音声ファイルは使わずに作る): 鳥、せみ、かえる、虫、川、風、夕方のチャイム
let audio, master, river, cicada, breeze, crickets, hall;
let muted = false;
let timeName = '昼';
let noise;

function noiseSource(type, freq, q, out = master) {
  if (!noise) {
    noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = audio.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const gain = audio.createGain();
  gain.gain.value = 0;
  src.connect(filter).connect(gain).connect(out);
  src.start();
  return { gain: gain.gain, src, filter };
}
// ゆっくり強さを変える(音が鳴り続けても単調にならないように)
function swell(param, rate, depth) {
  const lfo = audio.createOscillator(), amount = audio.createGain();
  lfo.frequency.value = rate;
  amount.gain.value = depth;
  lfo.connect(amount).connect(param);
  lfo.start();
}
const place = (pan) => { const p = audio.createStereoPanner(); p.pan.value = pan; p.connect(master); return p; };

function tone(freq, start, length, volume, endFreq = freq, out = master, type = 'sine') {
  const t = audio.currentTime + start;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(endFreq, t + length);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + length * 0.25);
  gain.gain.linearRampToValueAtTime(0, t + length);
  osc.connect(gain).connect(out);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

// みーんみんみんみんみー
function minmin(pan, loud) {
  const { gain, src } = noiseSource('bandpass', 4300, 22, place(pan)), t = audio.currentTime + 0.05;
  let at = t;
  const pulse = (len, level) => { gain.linearRampToValueAtTime(loud * level, at + len * 0.3); gain.linearRampToValueAtTime(loud * level * 0.28, at + len); at += len; };
  gain.setValueAtTime(0, t);
  pulse(1.1, 0.8);
  for (let i = 0; i < 9; i++) pulse(0.42, 1);
  gain.linearRampToValueAtTime(loud * 0.7, at + 0.3);
  gain.linearRampToValueAtTime(0, at + 2.2);
  src.stop(at + 2.4);
}
// 夕方5時に、防災無線のスピーカーから流れる「家路」(ドヴォルザーク)のはじめの所
function chime() {
  if (!audio || muted) return;
  const C = 523.25, D = 587.33, E = 659.26, G = 783.99, beat = 0.62;
  let at = 1.2;
  for (const [f, n] of [[E, 1.5], [G, 0.5], [G, 2], [E, 1.5], [D, 0.5], [C, 2], [D, 1], [E, 1], [G, 1], [E, 1], [D, 4], [E, 1.5], [G, 0.5], [G, 2], [E, 1.5], [D, 0.5], [C, 2], [D, 1], [E, 1], [D, 1], [C, 1], [C, 4]]) {
    const t = audio.currentTime + at;
    for (const [k, v, tail] of [[1, 0.05, 2.2], [2, 0.018, 1.2], [3.01, 0.008, 0.6]]) {
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.frequency.value = f * k;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(v, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0002, t + tail);
      osc.connect(gain).connect(hall);
      osc.start(t);
      osc.stop(t + tail + 0.05);
    }
    at += n * beat;
  }
}

// 村の暮らしの音(人は出さずに、音だけ遠くから聞こえる)
function passingCar(pan, far, truck) { // 県道を通る車。近づいて遠ざかる
  const { gain, src, filter } = noiseSource('lowpass', truck ? 380 : 650, 0.8, place(pan)), t = audio.currentTime, len = 5 + Math.random() * 3;
  gain.setValueAtTime(0, t);
  gain.linearRampToValueAtTime(0.05 * far, t + len * 0.5);
  gain.linearRampToValueAtTime(0, t + len);
  filter.frequency.setValueAtTime(truck ? 300 : 520, t);
  filter.frequency.linearRampToValueAtTime(truck ? 460 : 820, t + len * 0.5);
  filter.frequency.linearRampToValueAtTime(truck ? 260 : 420, t + len);
  src.stop(t + len + 0.1);
}
function grassCutter(pan, far) { // 遠くの草刈り機。ふかしたり、ゆるめたり
  const out = place(pan), t = audio.currentTime, len = 7 + Math.random() * 6;
  const osc = audio.createOscillator(), gain = audio.createGain(), lp = audio.createBiquadFilter();
  osc.type = 'sawtooth';
  lp.type = 'lowpass'; lp.frequency.value = 900;
  osc.frequency.setValueAtTime(150, t);
  for (let at = 0.4; at < len; at += 0.8 + Math.random() * 1.4) osc.frequency.linearRampToValueAtTime(Math.random() < 0.5 ? 205 : 150, t + at);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.012 * far, t + 0.6);
  gain.gain.setValueAtTime(0.012 * far, t + len - 0.8);
  gain.gain.linearRampToValueAtTime(0, t + len);
  osc.connect(lp).connect(gain).connect(out);
  osc.start(t);
  osc.stop(t + len + 0.05);
}
function schoolBell() { // 小学校のチャイム「キーンコーンカーンコーン」
  const E = 659.26, C = 523.25, D = 587.33, G = 392;
  [E, C, D, G, G, D, E, C].forEach((f, i) => {
    const t = audio.currentTime + 0.3 + i * 0.95 + (i > 3 ? 0.5 : 0);
    for (const [k, v, tail] of [[1, 0.03, 2.4], [2.76, 0.008, 0.8]]) {
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.frequency.value = f * k;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(v, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0002, t + tail);
      osc.connect(gain).connect(hall);
      osc.start(t);
      osc.stop(t + tail + 0.05);
    }
  });
}
function dog(pan, far) { // 遠くの犬
  const out = place(pan), n = 1 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) { tone(560, i * 0.38, 0.11, 0.03 * far, 380, out, 'sawtooth'); tone(1100, i * 0.38, 0.08, 0.008 * far, 760, out); }
}
let bellAt = 0;
function windChime(pan, far) { // 軒の風鈴: チリン、と高く澄んだ音が長く残る
  const out = place(pan), f = 2600 + Math.random() * 500, n = 1 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const t = audio.currentTime + i * (0.18 + Math.random() * 0.25);
    for (const [k, v, tail] of [[1, 0.014, 1.8], [2.71, 0.006, 0.9], [5.1, 0.003, 0.4]]) {
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.frequency.value = f * k;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(v * far, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + tail);
      osc.connect(gain).connect(out);
      osc.start(t);
      osc.stop(t + tail + 0.05);
    }
  }
}

function tick() {
  if (muted || document.hidden) return;
  const r = Math.random(), pan = Math.random() * 1.6 - 0.8, far = 0.4 + Math.random() * 0.6;
  // 昼間の暮らしの音
  if (timeName !== '夜') {
    const q = Math.random();
    if (q < 0.035) passingCar(pan, far, Math.random() < 0.3);
    else if (q < 0.045 && timeName !== '夕方') grassCutter(pan, far * 0.8);
    else if (q < 0.06) dog(pan, far * 0.7);
    else if (q < 0.12) windChime(pan, far);
    if (timeName === '昼' && audio.currentTime - bellAt > 240 && Math.random() < 0.01) { bellAt = audio.currentTime; schoolBell(); }
  }
  if (timeName === '朝') {
    if (r < 0.5) { const out = place(pan); for (let i = 0; i < 2 + r * 6; i++) tone(3300 + Math.random() * 900, i * 0.16, 0.08, 0.018 * far, 4300, out); } // すずめ
    else if (r > 0.9) { const out = place(pan); tone(1180, 0, 0.95, 0.03 * far, 1200, out); tone(2500, 1.0, 0.1, 0.035 * far, 3100, out); tone(3300, 1.12, 0.12, 0.035 * far, 2500, out); tone(2100, 1.26, 0.2, 0.03 * far, 1700, out); } // うぐいす
  }
  if (timeName === '昼') {
    if (r < 0.09) minmin(pan, 0.11 * far);
    else if (r > 0.955) { const out = place(pan); tone(2900, 0, 0.75, 0.022 * far, 2500, out); for (let i = 0; i < 7; i++) tone(2750 - i * 90, 0.8 + i * 0.12, 0.11, 0.02 * far, 2350 - i * 80, out); } // とんび
    else if (r > 0.8) { const out = place(pan); for (let i = 0; i < 3; i++) tone(3500, i * 0.17, 0.08, 0.011 * far, 4400, out); }
  }
  if (timeName === '夕方') {
    if (r < 0.34) { const out = place(pan); let at = 0; for (let i = 0; i < 17; i++) { tone(4350 - i * 38, at, 0.085, 0.017 * far * Math.sin((Math.PI * (i + 1)) / 18), 4080 - i * 38, out); at += 0.135 - i * 0.003; } } // ひぐらし
    else if (r > 0.93) { const out = place(pan); for (let i = 0; i < 3; i++) tone(680, i * 0.52, 0.34, 0.02 * far, 560, out, 'sawtooth'); } // からす
  }
  if (timeName === '夜') {
    if (r < 0.6) { const out = place(pan), f = 4100 + Math.random() * 400; for (let i = 0; i < 9; i++) tone(f, i * 0.075, 0.06, 0.009 * far, f, out); } // 鈴虫
    if (r > 0.25) { const out = place(-pan), f = 420 + Math.random() * 380; for (let i = 0; i < 5; i++) tone(f, i * 0.13, 0.09, 0.02 * far, f * 0.8, out, 'triangle'); } // かえる
    if (r > 0.98) { const out = place(pan); tone(430, 0, 0.3, 0.03 * far, 410, out); tone(430, 0.5, 0.18, 0.025 * far, 420, out); tone(430, 0.72, 0.5, 0.03 * far, 390, out); } // ふくろう
  }
}

export function enableSound() {
  if (!audio) {
    audio = new AudioContext();
    master = audio.createGain();
    master.connect(audio.destination);
    // 山に返るこだま
    hall = audio.createBiquadFilter();
    hall.type = 'bandpass'; hall.frequency.value = 1100; hall.Q.value = 0.5;
    const echo = audio.createDelay(2), back = audio.createGain();
    echo.delayTime.value = 0.62; back.gain.value = 0.42;
    hall.connect(master);
    hall.connect(echo).connect(back).connect(echo);
    back.connect(master);
    river = noiseSource('lowpass', 900, 0.5).gain;
    cicada = noiseSource('bandpass', 5200, 14).gain;
    const wind = noiseSource('lowpass', 420, 0.4);
    breeze = wind.gain;
    breeze.value = 0.014;
    swell(breeze, 0.07, 0.009);
    swell(wind.filter.frequency, 0.11, 160);
    crickets = noiseSource('bandpass', 6800, 26).gain;
    setInterval(tick, 1100);
    setTime(timeName, true);
  }
  audio.resume();
}
export function setTime(name, quiet = false) {
  const was = timeName;
  timeName = name;
  if (!cicada) return;
  cicada.value = name === '昼' ? 0.035 : name === '朝' ? 0.012 : 0;
  crickets.value = name === '夜' ? 0.05 : name === '夕方' ? 0.015 : 0;
  if (!quiet && name === '夕方' && was !== name) chime();
}
export function setRiverDistance(d) {
  if (river) river.value = Math.max(0, 1 - d / 22) * 0.14;
}
// 踏切の音
export function dingDong(volume) {
  if (!audio || muted) return;
  tone(760, 0, 0.22, volume);
  tone(1010, 0, 0.18, volume * 0.6);
}
export function toggleSound() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 1;
  return muted;
}
