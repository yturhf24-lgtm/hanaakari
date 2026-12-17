// コンビニの商品: 袋菓子、ペットボトル、カップ麺、牛乳、箱菓子、おにぎり、弁当、雑誌、パン、アイス
// 包装の絵は1枚にまとめて描き、同じ商品は形を使い回して並べる
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const CHIPS = [['うすしお', '#e2b21c', '#c03a1e'], ['のり塩', '#2f8a4a', '#f2d23a'], ['コンソメ', '#c8421e', '#ffe08a'], ['えびせん', '#e0574a', '#fff1d6'], ['柿の種', '#8e2a1c', '#f0b23c'], ['ポップコーン', '#2a62b4', '#ffe27a'], ['チーズ味', '#f0a21a', '#7a2a14'], ['わさび', '#86b04a', '#1f4a24']];
const CUPS = [['しょうゆ', '#b8281e', '#f4e6c8'], ['シーフード', '#2a72b0', '#f4f4ee'], ['カレー', '#c07a14', '#4a1e0c'], ['きつねうどん', '#d8482a', '#fff0d0']];
const DRINKS = [['緑茶', '#2f7a3a', '#eef4dc'], ['ほうじ茶', '#8a4a22', '#f6e8d0'], ['麦茶', '#a8681c', '#fff2d2'], ['天然水', '#3a8ed0', '#f2faff'], ['サイダー', '#2aa0a8', '#f4ffff'], ['コーラ', '#b81e22', '#ffffff'], ['オレンジ', '#ee8a1a', '#fff6dc'], ['スポーツ', '#2456b0', '#f4f8ff']];
const LIQUID = [2, 3, 3, 4, 4, 5, 6, 4]; // 中身の色
const BOXES = [['花灯り牛乳', '#3a78c0', '#ffffff'], ['低脂肪乳', '#4aa06a', '#ffffff'], ['コーヒー牛乳', '#8a5a34', '#f6e6cc'], ['板チョコ', '#4a2418', '#e8c060'], ['ビスケット', '#d89a3a', '#fff2d8'], ['カレールウ', '#a83a1a', '#ffe6a8'], ['ティッシュ', '#9ac0dc', '#ffffff'], ['洗剤', '#2a8ac0', '#f6ffe0']];
const RICE = [['鮭', '#e8785a'], ['梅', '#c0304a'], ['ツナマヨ', '#3a7ac0'], ['昆布', '#4a6a3a']];
const BENTO = ['幕の内弁当', 'のり弁当', 'からあげ弁当', '焼きそば'];
const BOOKS = [['週刊花灯り', '#c8282a'], ['山の旅', '#2f7a5a'], ['きょうの食卓', '#e08a2a'], ['釣り日和', '#2a6aa0'], ['まんが日和', '#e8c82a'], ['家庭の園芸', '#6a9a3a'], ['鉄道の友', '#34485e'], ['くらしの手帖', '#b86a7a']];
const BREAD = [['あんぱん', '#b4682a'], ['メロンパン', '#e0c04a'], ['食パン', '#d8a868'], ['焼きそばパン', '#a85a24']];
const ICES = [['ソーダ', '#3aa0d8'], ['あずき', '#7a2a3a'], ['バニラ', '#f0dca0'], ['抹茶', '#6a9a3a']];

export function createGoods({ repeat }, size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.scale(size / 2048, size / 2048); // 1ますは 256
  const font = (px, serif) => `900 ${px}px ${serif ? '"Yu Mincho", "Hiragino Mincho ProN", serif' : '"Yu Gothic UI", "Hiragino Sans", Meiryo, sans-serif'}`;
  const text = (str, x, y, px, color, { edge, serif, max = 232 } = {}) => {
    g.font = font(px, serif);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (edge) { g.lineJoin = 'round'; g.lineWidth = px * 0.22; g.strokeStyle = edge; g.strokeText(str, x, y, max); }
    g.fillStyle = color;
    g.fillText(str, x, y, max);
  };
  const shade = (color, k) => { const t = new THREE.Color(color); t.offsetHSL(0, 0, k); return `#${t.getHexString()}`; };
  const cell = (row, col, draw) => {
    g.save();
    g.translate(col * 256, row * 256);
    g.beginPath(); g.rect(0, 0, 256, 256); g.clip();
    draw();
    g.restore();
  };
  const back = (color, light = 0.1, dark = -0.1) => {
    const k = g.createLinearGradient(0, 0, 0, 256);
    k.addColorStop(0, shade(color, light)); k.addColorStop(0.5, color); k.addColorStop(1, shade(color, dark));
    g.fillStyle = k;
    g.fillRect(0, 0, 256, 256);
  };
  const barcode = (x, y, w = 40, h = 22) => {
    g.fillStyle = '#fff'; g.fillRect(x, y, w, h);
    g.fillStyle = '#111';
    for (let i = 3; i < w - 4; i += 2 + ((i * 7) % 3)) g.fillRect(x + i, y + 2, 1 + ((i * 5) % 2), h - 7);
  };
  const small = (x, y, w, rows, color) => { // 細かい説明の文字に見える線
    g.fillStyle = color;
    for (let r = 0; r < rows; r++) for (let i = 0; i < w; i += 5) if ((i * 13 + r * 7) % 11 > 2) g.fillRect(x + i, y + r * 6, 3.4, 2.6);
  };
  const blob = (x, y, rx, ry, color, a = 0) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); };

  // 0: 袋菓子
  CHIPS.forEach(([name, color, ink], i) => cell(0, i, () => {
    back(color, 0.08, -0.08);
    g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(0, 120); g.quadraticCurveTo(128, 70, 256, 130); g.lineTo(256, 256); g.lineTo(0, 256); g.fill();
    for (let k = 0; k < 9; k++) { // 中身の絵
      const x = 50 + ((k * 67) % 160), y = 168 + ((k * 31) % 50), r = 23 + (k % 3) * 4;
      blob(x + 2, y + 4, r, r * 0.68, 'rgba(0,0,0,.22)', k);
      blob(x, y, r, r * 0.68, ['#f2cf74', '#e9bd58', '#f7dc93'][k % 3], k);
      for (let d = 0; d < 5; d++) blob(x - 10 + d * 5, y - 5 + ((d * 7) % 10), 1.3, 1, 'rgba(120,70,20,.5)');
    }
    text(name, 128, 84, Math.min(58, 220 / name.length), '#fff', { edge: ink === '#ffffff' ? '#333' : shade(color, -0.22) });
    text('花灯り製菓', 128, 36, 18, ink);
    text('POTATO SNACK', 128, 121, 13, ink);
    g.fillStyle = ink; g.fillRect(8, 12, 34, 16); text('新', 25, 20, 13, color);
    small(12, 232, 60, 2, 'rgba(255,255,255,.7)');
    barcode(206, 224);
    for (const y of [0, 248]) for (let x = 0; x < 256; x += 5) { g.fillStyle = x % 10 ? 'rgba(255,255,255,.3)' : 'rgba(0,0,0,.2)'; g.fillRect(x, y, 5, 8); } // とじ目
  }));
  // 1: カップ麺の胴とふた
  CUPS.forEach(([name, color, ink], i) => {
    cell(1, i, () => {
      g.fillStyle = '#f3efe4'; g.fillRect(0, 0, 256, 256);
      for (const x of [0, 128]) { // ぐるりと2面
        g.fillStyle = color; g.fillRect(x + 4, 40, 120, 176);
        g.fillStyle = shade(color, -0.12); g.fillRect(x + 4, 40, 120, 14);
        [...(name.length > 4 ? [name.slice(0, 3), name.slice(3)] : [name])].forEach((part, k) => text(part, x + 64, 102 + k * 40, Math.min(40, 108 / part.length), '#fff', { max: 112, edge: shade(color, -0.2) }));
        text('ラーメン'.slice(i === 3 ? 4 : 0), x + 64, 150, 24, ink, { max: 100 });
        blob(x + 64, 190, 40, 16, '#e8c070'); blob(x + 50, 187, 13, 8, '#a05a30'); blob(x + 82, 188, 9, 7, '#fff'); blob(x + 82, 188, 4, 3, '#f0a020'); blob(x + 66, 196, 8, 3, '#3c8a3a');
      }
      for (const y of [8, 22, 228, 242]) { g.fillStyle = color; g.fillRect(0, y, 256, 4); }
    });
    cell(1, i + 4, () => {
      back('#f6f2e8', 0.02, -0.03);
      blob(128, 128, 122, 122, color); blob(128, 128, 104, 104, '#f8f4ea');
      text(name, 128, 92, Math.min(46, 180 / name.length), color, { max: 176 });
      text('熱湯3分', 128, 142, 28, '#222');
      small(76, 172, 104, 4, '#666');
      g.fillStyle = '#d8d4c8'; g.fillRect(116, 232, 24, 24);
    });
  });
  // 2: ペットボトルのラベル
  DRINKS.forEach(([name, color, ink], i) => cell(2, i, () => {
    back(color, 0.06, -0.06);
    for (const x of [0, 128]) {
      g.fillStyle = i === 3 || i === 7 ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.14)';
      g.beginPath(); g.moveTo(x, 190); g.lineTo(x + 40, 128); g.lineTo(x + 66, 160); g.lineTo(x + 92, 116); g.lineTo(x + 128, 190); g.fill();
      const chars = [...name];
      const tall = chars.length <= 3;
      if (tall) chars.forEach((ch, k) => text(ch, x + 64, 62 + k * 58 - (chars.length - 2) * 16, 54, ink, { serif: i < 3, edge: shade(color, -0.2), max: 60 }));
      else text(name, x + 64, 92, 118 / name.length * 1.05, ink, { edge: shade(color, -0.2), max: 118 });
      text(i === 3 ? '花灯り山系' : '花灯り飲料', x + 64, 218, 15, ink, { max: 100 });
    }
    small(112, 70, 18, 20, 'rgba(255,255,255,.6)');
    barcode(224, 180, 30, 60);
    g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(0, 0, 256, 5); g.fillRect(0, 251, 256, 5);
  }));
  // 3: 牛乳と箱
  BOXES.forEach(([name, color, ink], i) => cell(3, i, () => {
    if (i < 3) {
      g.fillStyle = '#f8f7f2'; g.fillRect(0, 0, 256, 256);
      g.fillStyle = color; g.fillRect(0, 0, 256, 74); g.beginPath(); g.moveTo(0, 176); g.quadraticCurveTo(80, 140, 150, 178); g.quadraticCurveTo(210, 206, 256, 168); g.lineTo(256, 256); g.lineTo(0, 256); g.fill();
      text(name, 128, 112, 224 / name.length, color, {});
      blob(128, 206, 34, 22, '#fff'); blob(112, 200, 10, 8, '#222'); blob(142, 210, 12, 8, '#222'); // 牛
      text('1000ml', 128, 38, 28, ink);
    } else {
      back(color, 0.08, -0.08);
      g.fillStyle = ink; g.fillRect(0, 44, 256, 70);
      text(name, 128, 80, Math.min(56, 226 / name.length), shade(color, -0.1));
      if (i === 6) for (let k = 0; k < 7; k++) blob(40 + k * 30, 180 + (k % 2) * 16, 17, 17, 'rgba(255,255,255,.55)');
      else if (i === 5) { blob(128, 184, 82, 40, '#f4f0e6'); blob(150, 188, 52, 28, '#8a4a14'); for (let k = 0; k < 6; k++) blob(118 + k * 13, 180 + (k % 3) * 8, 7, 6, ['#d8742a', '#e8cc7a', '#7a3a1a'][k % 3]); blob(90, 180, 30, 20, '#fff'); }
      else for (let k = 0; k < 6; k++) { g.save(); g.translate(58 + (k % 3) * 68, 162 + Math.floor(k / 3) * 46); g.rotate(k - 1); g.fillStyle = i === 3 ? '#5a2c1a' : '#e2ad58'; g.fillRect(-24, -15, 48, 30); g.strokeStyle = 'rgba(0,0,0,.28)'; g.strokeRect(-19, -10, 38, 20); g.restore(); }
      text('内容量 120g', 60, 24, 15, ink, { max: 100 });
    }
    barcode(206, 226, 42, 24);
    small(10, 232, 70, 2, i < 3 ? '#fff' : ink);
  }));
  // 4: おにぎりと弁当
  RICE.forEach(([name, color], i) => cell(4, i, () => {
    g.fillStyle = '#f7f6f0'; g.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 420; k++) blob((k * 37) % 256, (k * 53) % 256, 4, 2.2, k % 3 ? '#fffefa' : '#e3e0d4', k);
    g.fillStyle = '#15201a'; g.beginPath(); g.moveTo(10, 256); g.lineTo(70, 108); g.lineTo(186, 108); g.lineTo(246, 256); g.fill();
    for (let k = 0; k < 200; k++) { g.fillStyle = 'rgba(90,130,90,.2)'; g.fillRect(60 + ((k * 29) % 136), 112 + ((k * 17) % 140), 3, 1); }
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(124, 0, 8, 256); // 開け口の帯
    g.fillStyle = '#fff'; g.fillRect(78, 128, 100, 92);
    g.fillStyle = color; g.fillRect(78, 128, 100, 22);
    text('手巻', 128, 139, 16, '#fff'); text(name, 128, 178, Math.min(44, 94 / name.length), '#222', { max: 94 }); small(84, 204, 88, 2, '#666');
  }));
  BENTO.forEach((name, i) => cell(4, i + 4, () => {
    g.fillStyle = '#16130f'; g.fillRect(0, 0, 256, 256);
    const rice = (x, y, w, h) => { g.fillStyle = '#f4f1e6'; g.fillRect(x, y, w, h); for (let k = 0; k < (w * h) / 45; k++) blob(x + ((k * 31) % w), y + ((k * 47) % h), 3.6, 2, k % 3 ? '#fffdf6' : '#dedac8', k); };
    const lump = (x, y, r, color) => { blob(x + 2, y + 4, r, r * 0.8, 'rgba(0,0,0,.4)'); blob(x, y, r, r * 0.8, color, x); blob(x - r * 0.3, y - r * 0.3, r * 0.45, r * 0.28, 'rgba(255,230,180,.35)'); };
    if (i === 3) { for (let k = 0; k < 130; k++) { g.strokeStyle = ['#9a5a24', '#b8742e', '#84481a'][k % 3]; g.lineWidth = 5; g.beginPath(); const x = (k * 43) % 230 + 10, y = (k * 29) % 220 + 14; g.arc(x, y, 18 + (k % 4) * 6, k, k + 2.2); g.stroke(); } for (let k = 0; k < 26; k++) blob(40 + ((k * 61) % 180), 40 + ((k * 37) % 170), 6, 3, ['#c8302a', '#4a8a34', '#e8d8a0'][k % 3], k); }
    else {
      rice(12, 12, 112, 232);
      if (i === 1) { g.fillStyle = '#14201a'; g.fillRect(18, 20, 100, 216); } else { blob(68, 128, 13, 13, '#c0283a'); for (let k = 0; k < 40; k++) blob(22 + ((k * 23) % 92), 22 + ((k * 41) % 210), 1.6, 1, '#222'); }
      for (let k = 0; k < (i === 2 ? 7 : 3); k++) lump(160 + (k % 2) * 48, 44 + Math.floor(k / 2) * 46, 27, ['#a8602a', '#98521f', '#b87034'][k % 3]);
      if (i !== 2) { g.fillStyle = '#e8c23a'; g.fillRect(140, 128, 46, 28); g.fillRect(140, 160, 46, 24); blob(216, 156, 22, 30, '#d8603a'); for (let k = 0; k < 4; k++) blob(204, 136 + k * 13, 14, 2, '#f0a080'); }
      for (let k = 0; k < 22; k++) blob(142 + ((k * 19) % 96), 204 + ((k * 11) % 36), 12, 5, ['#4f9a3a', '#7ab84a', '#3a7a2c'][k % 3], k);
    }
    g.fillStyle = 'rgba(255,255,255,.1)'; g.beginPath(); g.moveTo(30, 0); g.lineTo(96, 0); g.lineTo(20, 256); g.lineTo(0, 256); g.lineTo(0, 120); g.fill(); // ふたの映り込み
    g.fillStyle = '#fdf8e8'; g.fillRect(60, 198, 136, 46); g.fillStyle = '#b8281e'; g.fillRect(60, 198, 136, 7);
    text(name, 128, 220, 20, '#222', { max: 128 }); text(`${[598, 450, 530, 480][i]}円`, 100, 236, 12, '#b8281e'); barcode(152, 229, 38, 13);
  }));
  // 5: 雑誌
  BOOKS.forEach(([name, color], i) => cell(5, i, () => {
    back(i % 2 ? '#e8e2d4' : color, 0.06, -0.12);
    const sky = g.createLinearGradient(0, 70, 0, 256); sky.addColorStop(0, '#a8cce0'); sky.addColorStop(1, '#f0e2c0');
    g.fillStyle = sky; g.fillRect(14, 70, 228, 172);
    if (i % 4 === 0) { blob(128, 172, 44, 52, '#e8b894'); blob(128, 140, 48, 34, '#2a1c16'); blob(128, 262, 88, 48, color); blob(112, 172, 4, 5, '#222'); blob(144, 172, 4, 5, '#222'); blob(128, 196, 11, 4, '#b84a3a'); }
    else if (i % 4 === 1) { for (const [x, h, k] of [[60, 90, '#5a8a6a'], [140, 120, '#3f7052'], [210, 84, '#6a9a78']]) { g.fillStyle = k; g.beginPath(); g.moveTo(x - 80, 242); g.lineTo(x, 242 - h); g.lineTo(x + 80, 242); g.fill(); } blob(200, 104, 14, 14, '#fff6d0'); }
    else if (i % 4 === 2) { blob(128, 176, 78, 46, '#fdfaf0'); blob(128, 176, 58, 33, '#c05a2a'); for (let k = 0; k < 9; k++) blob(92 + k * 9, 166 + ((k * 7) % 22), 9, 6, ['#e8b040', '#4a8a3a', '#f4ead0'][k % 3], k); }
    else { g.fillStyle = '#3a78a0'; g.fillRect(14, 168, 228, 74); blob(128, 150, 56, 22, '#7a92a0'); g.fillStyle = '#7a92a0'; g.beginPath(); g.moveTo(176, 150); g.lineTo(212, 128); g.lineTo(212, 172); g.fill(); blob(90, 146, 4, 4, '#111'); }
    text(name, 128, 40, Math.min(56, 232 / name.length), i % 2 ? color : '#fff', { edge: i % 2 ? '#fff' : shade(color, -0.2) });
    for (let k = 0; k < 4; k++) text(['特集 夏の里山', '保存版', '八月号', '付録つき'][k], k % 2 ? 196 : 62, 92 + k * 38, k ? 18 : 20, ['#c8202a', '#1a3a6a', '#222', '#c8202a'][k], { edge: '#fff', max: 104 });
    barcode(200, 216, 40, 24);
  }));
  // 6: パンとアイス
  BREAD.forEach(([name, color], i) => cell(6, i, () => {
    back('#f2ead8', 0.03, -0.05);
    blob(130, 158, 88, 62, 'rgba(0,0,0,.2)'); blob(128, 150, 88, 60, color); blob(112, 130, 56, 28, 'rgba(255,240,200,.4)');
    if (i === 1) { g.strokeStyle = 'rgba(160,120,30,.7)'; g.lineWidth = 4; for (let k = -3; k < 6; k++) { g.beginPath(); g.moveTo(40 + k * 28, 205); g.lineTo(90 + k * 28, 95); g.stroke(); g.beginPath(); g.moveTo(90 + k * 28, 205); g.lineTo(40 + k * 28, 95); g.stroke(); } }
    if (i === 3) for (let k = 0; k < 30; k++) blob(66 + ((k * 31) % 124), 140 + ((k * 13) % 20), 12, 3, ['#8a4a1a', '#c08038', '#c8302a'][k % 3], k);
    if (i === 0) for (let k = 0; k < 40; k++) blob(108 + ((k * 17) % 40), 122 + ((k * 11) % 20), 1.8, 1.2, '#2a1c10');
    g.fillStyle = ['#a02a20', '#3a8a4a', '#2a5aa0', '#c8641c'][i]; g.fillRect(0, 18, 256, 52);
    text(name, 128, 45, Math.min(42, 220 / name.length), '#fff');
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(190, 70); g.lineTo(222, 70); g.lineTo(176, 250); g.lineTo(158, 250); g.fill();
    barcode(12, 224);
  }));
  ICES.forEach(([name, color], i) => cell(6, i + 4, () => {
    back(color, 0.14, -0.06);
    for (let k = 0; k < 26; k++) blob((k * 71) % 256, (k * 43) % 256, 3 + (k % 4), 3 + (k % 4), 'rgba(255,255,255,.5)');
    g.fillStyle = shade(color, 0.1); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.roundRect(150, 80, 60, 120, 24); g.fill(); g.stroke(); g.fillStyle = '#e0bc84'; g.fillRect(172, 200, 16, 44);
    text(name, 84, 130, Math.min(52, 150 / name.length), '#fff', { edge: shade(color, -0.25), max: 150 }); text('アイス', 80, 180, 28, '#fff', { edge: shade(color, -0.25) });
  }));
  // 7: 無地(中身の色はたてに光の筋を入れる)と値札
  ['#f4f3ee', '#1b1b1d', '#8c9a3c', '#8a4c1c', '#cfe4ee', '#24100c', '#ec8c1e'].forEach((color, i) => cell(7, i, () => {
    g.fillStyle = color; g.fillRect(0, 0, 256, 256);
    if (i < 2) return;
    for (let k = 0; k < 8; k++) { const x = k * 32, s = g.createLinearGradient(x, 0, x + 32, 0); s.addColorStop(0, 'rgba(0,0,0,.28)'); s.addColorStop(0.35, 'rgba(255,255,255,.3)'); s.addColorStop(0.6, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = s; g.fillRect(x, 0, 32, 256); }
  }));
  cell(7, 7, () => {
    for (let k = 0; k < 4; k++) {
      const y = k * 64;
      g.fillStyle = k === 3 ? '#f6d832' : '#fbfaf4'; g.fillRect(0, y, 256, 64);
      g.strokeStyle = '#b8b4a8'; g.strokeRect(0, y, 256, 64);
      text(['128', '158', '98', '108'][k], 178, y + 36, 50, k === 3 ? '#c0201c' : '#1c1c1c'); text('円', 236, y + 44, 20, '#333');
      small(8, y + 10, 100, 3, '#555'); barcode(8, y + 34, 70, 24);
    }
  });

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const film = new THREE.MeshStandardMaterial({ map, roughness: 0.34, envMapIntensity: 1.1, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.12, side: THREE.DoubleSide });

  // 絵のますへ合わせる / 無地のますの色で塗る
  const face = (geo, row, col, u0 = 0, u1 = 1, v0 = 0, v1 = 1) => {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (col + 0.004 + (u0 + uv.getX(i) * (u1 - u0)) * 0.992) / 8, 1 - (row + 0.996 - (v0 + uv.getY(i) * (v1 - v0)) * 0.992) / 8);
    return geo;
  };
  const plain = (geo, col) => face(geo, 7, col, 0.1, 0.9, 0.4, 0.6);
  const join = (...list) => mergeGeometries(list.map((x) => { const n = x.index ? x.toNonIndexed() : x; n.deleteAttribute('lift'); return n; }));
  // 中がふくらみ、両はしが平らにとじた袋
  const pouch = (w, h, fat, row, col, seed) => {
    const side = (s) => {
      const geo = new THREE.PlaneGeometry(w, h, 8, 10), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const a = Math.abs(p.getX(i) / w) * 2, b = Math.abs(p.getY(i) / h) * 2;
        const puff = Math.max(0, 1 - a ** 3) ** 0.6 * Math.max(0, 1 - (b / 0.93) ** 4) ** 0.6;
        p.setZ(i, s * fat * puff * (0.9 + 0.2 * Math.sin(p.getX(i) * 61 + seed) * Math.sin(p.getY(i) * 47 + seed * 2)));
        p.setX(i, p.getX(i) * (1 - 0.05 * puff));
      }
      if (s < 0) { const id = geo.index.array; for (let i = 0; i < id.length; i += 3) { const t = id[i]; id[i] = id[i + 1]; id[i + 1] = t; } }
      geo.computeVertexNormals();
      return face(geo, row, col);
    };
    return join(side(1), side(-1)).translate(0, h / 2, 0);
  };
  const box = (w, h, d, row, col) => face(new THREE.BoxGeometry(w, h, d), row, col).translate(0, h / 2, 0);

  // 商品の形。高さの基準は底、正面は +z
  const MAKE = {
    chips: (i) => pouch(0.19, 0.26, 0.042, 0, i, i),
    bread: (i) => pouch(0.16, 0.14, 0.04, 6, i, i + 3),
    ice: (i) => pouch(0.16, 0.1, 0.014, 6, i + 4, i).rotateX(-Math.PI / 2 + 0.06),
    cup: (i) => join(face(new THREE.CylinderGeometry(0.049, 0.037, 0.104, 20, 1, true), 1, i).translate(0, 0.054, 0), plain(new THREE.CylinderGeometry(0.0515, 0.0515, 0.006, 20, 1, true), 0).translate(0, 0.105, 0), face(new THREE.CircleGeometry(0.051, 20).rotateX(-Math.PI / 2), 1, i + 4).translate(0, 0.108, 0)),
    pet: (i) => {
      const line = [[0.024, 0], [0.032, 0.006], [0.0335, 0.03], [0.031, 0.036], [0.0335, 0.044], [0.0335, 0.066], [0.0325, 0.07], [0.0325, 0.142], [0.0335, 0.146], [0.029, 0.168], [0.0135, 0.192], [0.0125, 0.198]].map(([a, b]) => new THREE.Vector2(a, b));
      return join(plain(new THREE.LatheGeometry(line, 14), LIQUID[i]), face(new THREE.CylinderGeometry(0.0332, 0.0332, 0.07, 18, 1, true, -Math.PI * 0.5), 2, i).translate(0, 0.106, 0), plain(new THREE.CylinderGeometry(0.0145, 0.0145, 0.017, 12), i === 5 ? 1 : 0).translate(0, 0.206, 0));
    },
    milk: (i) => {
      const roof = new THREE.BufferGeometry(), a = 0.036, y = 0.17, t = 0.2;
      const v = [[-a, y, a], [a, y, a], [a, t, 0], [-a, y, a], [a, t, 0], [-a, t, 0], [a, y, -a], [-a, y, -a], [-a, t, 0], [a, y, -a], [-a, t, 0], [a, t, 0], [a, y, a], [a, y, -a], [a, t, 0], [-a, y, -a], [-a, y, a], [-a, t, 0]];
      roof.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3));
      roof.setAttribute('uv', new THREE.Float32BufferAttribute(v.flatMap((p) => [p[0] / a / 2 + 0.5, (p[1] - y) / 0.03]), 2));
      roof.computeVertexNormals();
      return join(box(0.072, 0.17, 0.072, 3, i), face(roof, 3, i, 0, 1, 0.75, 1), face(new THREE.BoxGeometry(0.072, 0.022, 0.004), 3, i, 0, 1, 0.8, 1).translate(0, 0.21, 0));
    },
    pack: (i) => box(...(i === 0 ? [0.09, 0.17, 0.014] : i === 3 ? [0.23, 0.07, 0.115] : i === 4 ? [0.15, 0.2, 0.08] : [0.14, 0.19, 0.045]), 3, i + 3),
    onigiri: (i) => {
      const s = new THREE.Shape(), w = 0.05, h = 0.088;
      s.moveTo(-w + 0.012, 0); s.lineTo(w - 0.012, 0); s.quadraticCurveTo(w + 0.004, 0.002, w - 0.005, 0.016); s.lineTo(0.012, h - 0.008); s.quadraticCurveTo(0, h + 0.004, -0.012, h - 0.008); s.lineTo(-w + 0.005, 0.016); s.quadraticCurveTo(-w - 0.004, 0.002, -w + 0.012, 0);
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.026, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 4 }), p = geo.attributes.position, uv = geo.attributes.uv;
      for (let k = 0; k < p.count; k++) uv.setXY(k, Math.min(1, Math.max(0, p.getX(k) / 0.11 + 0.5)), Math.min(1, Math.max(0, (p.getY(k) + 0.005) / 0.1)));
      return face(geo.toNonIndexed(), 4, i).translate(0, 0.005, -0.013);
    },
    bento: (i) => join(plain(new THREE.BoxGeometry(0.235, 0.034, 0.17), 1).translate(0, 0.017, 0), face(new THREE.PlaneGeometry(0.225, 0.16).rotateX(-Math.PI / 2), 4, i + 4).translate(0, 0.036, 0)).rotateX(0.32).translate(0, 0.03, 0),
    book: (i) => join(face(new THREE.PlaneGeometry(0.2, 0.275), 5, i).translate(0, 0, 0.005), plain(new THREE.BoxGeometry(0.198, 0.273, 0.009), 0), face(new THREE.PlaneGeometry(0.2, 0.275).rotateY(Math.PI), 5, (i + 3) % 8).translate(0, 0, -0.005)).translate(0, 0.14, 0).rotateX(-0.25),
    tag: (i) => face(new THREE.PlaneGeometry(0.07, 0.026), 7, 7, 0, 1, (3 - i) / 4, (4 - i) / 4),
  };
  const COUNT = { chips: 8, bread: 4, ice: 4, cup: 4, pet: 8, milk: 3, pack: 5, onigiri: 4, bento: 4, book: 8, tag: 4 };
  const WIDTH = { chips: 0.2, bread: 0.17, ice: 0.17, cup: 0.107, pet: 0.074, milk: 0.08, pack: 0.17, onigiri: 0.112, bento: 0.25, book: 0.21 };
  const item = (kind, i, x, y, z, ry = 0) => { const k = i % COUNT[kind]; repeat(`${kind}${k}`, () => MAKE[kind](k), film, 20, x, y, z, 1, ry, { cast: false }); };

  // 棚の1段: 同じ商品を数個ずつ並べ、手前と奥の2列にして値札を付ける
  function row(kind, x, y, z, ry, len, { start = 0, facing = 3, depth = 2, gap = 0, rail = 0.06 } = {}) {
    const c = Math.cos(ry), s = Math.sin(ry), w = WIDTH[kind] + gap;
    for (let a = -len / 2 + w / 2, n = 0; a <= len / 2 - w / 2 + 1e-6; a += w, n++) {
      const kindOf = start + Math.floor(n / facing);
      for (let d = 0; d < depth; d++) {
        if (d === 0 && (n * 7 + start * 5) % 19 === 4) continue; // 売れた所
        const out = -d * (kind === 'pet' ? 0.075 : kind === 'cup' ? 0.11 : 0.1);
        item(kind, kindOf, x + c * a + s * out, y, z - s * a + c * out, ry + (((n * 13 + d * 5) % 7) - 3) * (kind === 'pet' || kind === 'cup' ? 0.12 : 0.02));
      }
      if (n % facing === Math.floor(facing / 2) && rail) item('tag', kindOf, x + c * a + s * rail, y - 0.032, z - s * a + c * rail, ry);
    }
  }
  return { item, row };
}
