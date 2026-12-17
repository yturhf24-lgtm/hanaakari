// 無人駅: 昭和のはじめの木造駅舎、木の改札、石積みのホーム、駅前広場、電話ボックス
// 駅舎はローカル座標で正面が +z(駅前広場の側)、改札とホームが -z の側
import * as THREE from 'three';
import { height } from './terrain.js';

export const STATION = { x: 0, z: 216, turn: Math.PI };
const PY = 0.9, FLOOR = 0.3; // ホームと待合室の床の高さ

export function createStation(kit, props, living, spots, surfaces, car) {
  const { M, put, box, round, cyl, ball, plane, gable, beam, region, at, world, solid, obstacles } = kit;
  const HALF = Math.PI / 2, { sign, text } = props;
  const tone = (hex) => { const m = new THREE.MeshStandardMaterial({ color: hex }); m.userData.tone = m.color; return m; };
  const iron = tone(0x2b2c2e), brass = tone(0xa8843c), cream = tone(0xe9e2cc), zabuton = [tone(0x7d2f35), tone(0x2f4a66), tone(0x6b6a34)];
  const here = () => at(STATION.x, STATION.z, STATION.turn, 0);
  const paper = (key, w, h, bg, lines, ink = '#222', glow) => sign(key, w, h, (g, cw, ch) => {
    g.fillStyle = bg; g.fillRect(0, 0, cw, ch);
    lines.forEach(([str, row, size, color]) => text(g, str, cw / 2, ch * row, ch * size, color || ink));
  }, glow);
  // 木の板に墨で書いた看板
  const plank = (key, w, h, str, size = 0.6) => sign(key, w, h, (g, cw, ch) => {
    const k = g.createLinearGradient(0, 0, 0, ch); k.addColorStop(0, '#c9ad7c'); k.addColorStop(1, '#b4935f');
    g.fillStyle = k; g.fillRect(0, 0, cw, ch);
    for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${i % 3 ? '92,62,30' : '235,214,170'},${0.08 + (i % 5) * 0.035})`; g.lineWidth = 1 + (i % 3); const y = ((i * 61.7) % 100) / 100 * ch; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(cw * 0.3, y + (i % 7) - 3, cw * 0.6, y - (i % 5) + 2, cw, y + (i % 4) - 2); g.stroke(); }
    g.fillStyle = '#191310'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold ${Math.min(ch * size, (cw * 0.86) / str.length)}px "Yu Mincho", "Hiragino Mincho ProN", serif`;
    g.fillText(str, cw / 2, ch * 0.53);
  }, { glow: 0.03, night: 0.2 });

  // ---- 壁を組む道具。u は壁にそった位置、o は外への出っぱり ----
  function wallFrame(X, Z, ry) {
    const c = Math.cos(ry), s = Math.sin(ry);
    const part = (w, h, d, mat, u, y, o = 0, rx = 0, rz = 0) => box(w, h, d, mat, X + c * u + s * o, y, Z - s * u + c * o, rx, ry, rz);
    const sheet = (w, h, mat, u, y, o, back = false) => plane(w, h, mat, X + c * u + s * o, y, Z - s * u + c * o, 0, ry + (back ? Math.PI : 0), 0);
    return { part, sheet };
  }
  const TOP = 3.2;
  // 外は下見板と白い壁、中は腰板としっくい
  function panel(f, u0, u1, y0, y1) {
    const w = u1 - u0, u = (u0 + u1) / 2, split = 1.28;
    if (y0 < split) {
      const t = Math.min(split, y1);
      f.part(w, t - y0, 0.07, M.shitami, u, (y0 + t) / 2, 0.035);
      f.part(w, t - y0, 0.05, M.wood, u, (y0 + t) / 2, -0.03);
      if (t === split) for (const o of [0.085, -0.07]) f.part(w, 0.06, 0.04, M.dark, u, split, o); // 見切りの木
    }
    if (y1 > split) { const b = Math.max(split, y0); f.part(w, y1 - b, 0.1, M.plaster, u, (b + y1) / 2, 0); }
  }
  const post = (f, u, w = 0.14) => f.part(w, TOP - 0.1, 0.2, M.sugi, u, (TOP + 0.1) / 2 + 0.05, 0);
  // 木枠の引き違い窓。細い桟が入る
  function window(f, u0, u1, glass = M.clear, y0 = 1.28, y1 = 2.62) {
    const w = u1 - u0, u = (u0 + u1) / 2, h = y1 - y0, mid = (y0 + y1) / 2;
    panel(f, u0, u1, FLOOR, y0); panel(f, u0, u1, y1, TOP);
    for (const y of [y0, y1]) f.part(w, 0.07, 0.2, M.dark, u, y, 0.02);
    f.part(w + 0.1, 0.05, 0.16, M.dark, u, y0 - 0.02, 0.14); // 水切り
    f.part(w, 0.035, 0.26, M.sugi, u, y1 + 0.12, 0.16, 0.35);
    [-1, 1].forEach((s, i) => {
      const cu = u + (s * w) / 4, o = i ? 0.035 : -0.02, pw = w / 2 + 0.03;
      f.part(pw - 0.06, h - 0.1, 0.012, glass, cu, mid, o);
      for (const e of [-1, 1]) { f.part(0.055, h - 0.05, 0.035, M.wood, cu + e * (pw / 2 - 0.03), mid, o); f.part(pw, 0.06, 0.035, M.wood, cu, mid + e * (h / 2 - 0.06), o); }
      for (const k of [-1, 0, 1]) f.part(pw - 0.08, 0.022, 0.026, M.wood, cu, mid + k * (h / 4), o);
      f.part(0.022, h - 0.1, 0.026, M.wood, cu, mid, o);
    });
  }

  function building() {
    here();
    // 土台: 切石の上に木の土台がのる
    box(13.3, 0.5, 6.3, M.stone, 0, -0.02, 0);
    box(13.1, 0.06, 6.1, M.concrete, 0, 0.275, 0);
    const front = wallFrame(0, 3, 0), back = wallFrame(0, -3, Math.PI), left = wallFrame(-6.5, 0, -HALF), right = wallFrame(6.5, 0, HALF);
    // 正面。入り口は u -3.7〜-1.5
    window(front, -6.43, -3.77); window(front, -1.43, 1.23); window(front, 1.37, 3.83, M.window);
    panel(front, 3.97, 4.6, FLOOR, TOP); window(front, 4.6, 6.43, M.window, 1.5);
    for (const u of [-6.5, -3.7, -1.5, 1.3, 3.9, 6.5]) post(front, u);
    // 改札の側(u の向きが反対)
    window(back, 3.77, 6.43); window(back, -1.23, 1.43); window(back, -3.83, -1.37, M.window);
    panel(back, -6.43, -4.9, FLOOR, TOP); // 事務室の裏口
    back.part(0.92, 2.1, 0.05, M.wood, -4.43, 1.38, 0.02); back.part(0.95, 0.75, 0.1, M.plaster, -4.43, 2.82, 0);
    for (const y of [0.45, 1.2, 1.9, 2.36]) back.part(0.86, 0.07, 0.07, M.dark, -4.43, y, 0.03);
    back.part(0.04, 0.12, 0.05, brass, -4.1, 1.3, 0.07);
    for (const u of [-6.5, -4.9, -3.9, -1.3, 1.5, 3.7, 6.5]) post(back, u);
    // 妻の側
    window(left, -2.5, -0.1); window(left, 0.1, 2.5); panel(left, -2.95, -2.5, FLOOR, TOP); panel(left, 2.5, 2.95, FLOOR, TOP);
    window(right, 0.3, 2.5, M.window); panel(right, -2.95, 0.3, FLOOR, TOP); panel(right, 2.5, 2.95, FLOOR, TOP);
    for (const f of [left, right]) for (const u of [-2.5, 0, 2.5]) post(f, u, 0.11);
    // 出入り口の上の欄間(すりガラス)と鴨居
    for (const [f, u] of [[front, -2.6], [back, 2.6]]) {
      f.part(2.1, 0.13, 0.2, M.sugi, u, 2.5, 0);
      f.part(2.1, 0.46, 0.02, M.shoji, u, 2.8, 0);
      for (let i = 0; i <= 6; i++) f.part(0.04, 0.5, 0.05, M.dark, u - 1.05 + i * 0.35, 2.8, 0);
      f.part(2.1, 0.14, 0.12, M.plaster, u, 3.12, 0);
    }
    // 開け放した板戸。窓の前に寄せてある
    for (const u of [-4.35, -0.85]) {
      for (const e of [-0.5, 0.5]) front.part(0.08, 2.1, 0.04, M.wood, u + e, 1.38, -0.12);
      for (const y of [0.4, 1.1, 2.38]) front.part(1, y < 1 ? 0.2 : 0.09, 0.04, M.wood, u, y, -0.12);
      front.part(0.94, 0.62, 0.02, M.wood, u, 0.78, -0.12);
      for (const e of [-0.17, 0.17]) front.part(0.025, 1.25, 0.03, M.wood, u + e, 1.75, -0.12);
      for (const y of [1.43, 1.75, 2.07]) front.part(0.94, 0.025, 0.03, M.wood, u, y, -0.12);
      front.part(0.94, 1.22, 0.008, M.clear, u, 1.75, -0.12);
    }
    // 桁と梁、天井
    for (const s of [-1, 1]) { box(14.4, 0.2, 0.16, M.sugi, 0, TOP + 0.05, s * 3); box(0.16, 0.2, 6.2, M.sugi, s * 6.5, TOP + 0.05, 0); }
    box(12.9, 0.04, 5.9, M.wood, 0, TOP + 0.02, 0);
    for (const x of [-5.2, -3.9, -2.6, -1.3, 0]) box(0.1, 0.14, 5.9, M.sugi, x, TOP - 0.06, 0);
    // 屋根: 黒い瓦の切妻。軒を深く出し、腕木でささえる
    gable(14.8, 7.6, 2.35, TOP + 0.12, M.tile, M.shitami, 0.22, 0.95);
    for (const s of [-1, 1]) for (const x of [-6.5, -5.1, -0.1, 1.3, 3.9, 6.5]) {
      beam([x, 2.45, s * 3.08], [x, 3, s * 3.95], 0.045, M.sugi, 5); // 方杖
      box(0.09, 0.11, 1.15, M.sugi, x, 3.03, s * 3.5);
    }
    for (const s of [-1, 1]) { // 妻の飾りと煙出し
      box(0.05, 0.6, 0.9, M.dark, s * 6.5, 4.5, 0);
      for (let i = -2; i <= 2; i++) box(0.09, 0.03, 0.84, M.sugi, s * 6.53, 4.5 + i * 0.11, 0, 0, 0, s * 0.6);
      box(0.1, 0.16, 5.4, M.sugi, s * 6.52, 3.75, 0);
      box(0.1, 0.9, 0.12, M.sugi, s * 6.52, 5.05, 0);
    }
    // 雨どいの縦管
    for (const [x, z] of [[6.72, 3.2], [-6.72, 3.2], [6.72, -3.2], [-6.72, -3.2]]) {
      cyl(0.04, 0.04, 3, M.rust, x, 1.5, z, 0, 0, 0, 8);
      for (const y of [0.8, 2]) box(0.12, 0.03, 0.12, iron, x, y, z);
    }

    // ---- 車寄せ ----
    for (const x of [-4.15, -1.05]) {
      box(0.34, 0.5, 0.34, M.stone, x, 0.12, 5.15);
      box(0.17, 2.75, 0.17, M.sugi, x, 1.7, 5.15);
      beam([x, 2.5, 5.15], [x + (x < -2 ? 0.62 : -0.62), 3.02, 5.15], 0.05, M.sugi, 6);
      beam([x, 2.5, 5.15], [x, 3.02, 4.5], 0.05, M.sugi, 6);
      box(0.13, 0.16, 2.4, M.sugi, x, 3.06, 4.2);
      obstacles.push({ ...world(x, 5.15), r: 0.17 });
    }
    box(3.7, 0.2, 0.17, M.sugi, -2.6, 3.08, 5.15);
    box(3.4, 0.3, 2.4, M.concrete, -2.6, 0, 4.25); // 踏み石
    const top = world(-2.6, 4.45);
    at(top.x, top.z, STATION.turn - HALF, 0);
    gable(2.7, 3.9, 1.35, 3.12, M.tile, M.plaster, 0.16, 0.62);
    for (const s of [-1, 1]) { // 大屋根へ食い込む所。天井より上だけに作る
      const g = new THREE.BoxGeometry(1.7, 0.16, 2.07), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.65, uv.getY(i) * 0.8);
      put(g, M.tile, -2.1, 3.92, s * 0.85, s * 0.606);
    }
    box(1.8, 0.16, 0.34, M.tile, -2.1, 4.6, 0);
    here();
    for (const x of [-3.3, -2.6, -1.9]) box(0.07, 0.95 - Math.abs(x + 2.6) * 0.7, 0.05, M.sugi, x, 3.62 - Math.abs(x + 2.6) * 0.35, 5.23);
    box(2.5, 0.56, 0.05, M.dark, -2.6, 2.82, 5.28);
    plane(2.4, 0.48, plank('eki-hyosatsu', 2.4, 0.48, '花灯り駅', 0.78), -2.6, 2.82, 5.31);
    cyl(0.012, 0.012, 0.4, iron, -2.6, 2.95, 4.3, 0, 0, 0, 6); // 電球とほうろうの笠
    cyl(0.05, 0.19, 0.11, M.paintGreen, -2.6, 2.72, 4.3, 0, 0, 0, 18);
    ball(0.055, M.lamp, -2.6, 2.64, 4.3, 12);
    // 建物財産標、改修の札、電気メーター、消火器の箱
    box(0.1, 0.2, 0.012, M.paintWhite, -1.5, 1.9, 3.11);
    plane(0.09, 0.185, paper('zaisan', 0.09, 0.185, '#e9e6da', [['建物財産標', 0.13, 0.11], ['鉄', 0.31, 0.12], ['駅 本屋1号', 0.55, 0.1], ['昭和3年10月', 0.8, 0.09]], '#20303c'), -1.5, 1.9, 3.118);
    round(0.3, 0.62, 0.2, 0.02, M.paintRed, -5.1, 0.61, 3.22);
    plane(0.26, 0.12, paper('shokaki', 0.26, 0.12, '#f6f2e8', [['消火器', 0.52, 0.66]], '#c0241c'), -5.1, 0.78, 3.323);
    round(0.24, 0.34, 0.13, 0.02, M.paintSilver, 4.28, 1.95, 3.12);
    cyl(0.075, 0.075, 0.05, M.glass, 4.28, 1.99, 3.2, HALF, 0, 0, 16);
    cyl(0.016, 0.016, 1, iron, 4.28, 2.6, 3.1, 0, 0, 0, 6);
    // 軒下の長いすと、外の掲示
    bench(0.1, 3.55, 0, FLOOR - 0.3, 2.1);
    box(0.54, 0.8, 0.03, M.wood, 4.25, 1.3, 3.13);
    plane(0.5, 0.76, paper('eki-poster-a', 0.6, 0.85, '#e6efe2', [['山あいの', 0.2, 0.09], ['花火', 0.42, 0.21, '#b8321e'], ['祭りと花火の里', 0.68, 0.07], ['花灯り村', 0.84, 0.08]]), 4.25, 1.3, 3.15);

    inside();
    // 歩ける床
    const w0 = (lx) => STATION.x - lx;
    surfaces.push({ x0: w0(6.6), x1: w0(-6.6), z0: 213, z1: 219.05, y: FLOOR });
    surfaces.push({ x0: w0(-0.9), x1: w0(-4.3), z0: 210.5, z1: 213, y: 0.15 });
    surfaces.push({ x0: w0(-1.4), x1: w0(-3.8), z0: 219.05, z1: 220.2, y0: FLOOR, y: PY, ramp: 1 });
    for (const lx of [-5.2, 0, 4]) { const p = world(lx, 4); props.pool(p.x, p.z, 4.5, 0.08); }
    props.pool(STATION.x + 2.6, STATION.z, 7, FLOOR + 0.03);
    props.pool(STATION.x + 2.6, 210.8, 5, 0.2);
  }

  // 背もたれのある木の長いす
  function bench(x, z, ry, y, w = 2, mat = M.wood) {
    const c = Math.cos(ry), s = Math.sin(ry);
    const on = (bw, bh, bd, m, u, by, o, rx = 0) => box(bw, bh, bd, m, x + c * u + s * o, y + by, z - s * u + c * o, rx, ry, 0);
    for (let i = 0; i < 4; i++) on(w, 0.028, 0.092, mat, 0, 0.43, -0.16 + i * 0.105);
    for (const b of [0.62, 0.76]) on(w, 0.1, 0.025, mat, 0, b, -0.235, -0.12);
    const n = w > 1.8 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const u = -w / 2 + 0.16 + (i * (w - 0.32)) / (n - 1);
      on(0.05, 0.42, 0.06, M.sugi, u, 0.21, 0.13); on(0.05, 0.86, 0.06, M.sugi, u, 0.42, -0.2, -0.07);
      on(0.05, 0.07, 0.42, M.sugi, u, 0.385, -0.02); on(0.04, 0.05, 0.3, M.sugi, u, 0.13, -0.03);
    }
  }

  // ---- 待合室 ----
  function inside() {
    // 出札の壁(待合室と事務室の仕切り)。きっぷうりばと手小荷物の窓口
    const desk = wallFrame(1.3, 0, -HALF); // 待合室の側が外。u は前(+z)へ
    const glassy = M.window;
    for (const [a, b] of [[-2.95, -2.3], [-0.75, -0.1], [1.75, 2.95]]) { desk.part(b - a, TOP - FLOOR, 0.1, M.plaster, (a + b) / 2, (TOP + FLOOR) / 2, 0); desk.part(b - a, 0.95, 0.04, M.wood, (a + b) / 2, 0.78, 0.065); }
    for (const [a, b, sill, label, key] of [[-2.3, -0.75, 1.18, 'きっぷうりば', 'uriba'], [-0.1, 1.75, 0.98, '手小荷物 取扱所', 'nimotsu']]) {
      const u = (a + b) / 2, w = b - a;
      desk.part(w, sill - FLOOR, 0.1, M.wood, u, (sill + FLOOR) / 2, 0);
      for (let k = 1; k < 5; k++) desk.part(0.03, sill - FLOOR - 0.1, 0.03, M.sugi, a + (w * k) / 5, (sill + FLOOR) / 2, 0.06);
      desk.part(w + 0.14, 0.055, 0.42, M.wood, u, sill, 0.18); // すり減ったカウンター
      for (const e of [-1, 1]) desk.part(0.06, 0.28, 0.24, M.sugi, u + e * (w / 2 - 0.1), sill - 0.17, 0.12);
      desk.part(w, 1.05, 0.02, glassy, u, sill + 0.58, 0);
      desk.part(w, TOP - sill - 1.1, 0.1, M.plaster, u, (TOP + sill + 1.1) / 2, 0);
      for (const y of [sill + 0.07, sill + 0.55, sill + 1.1]) desk.part(w, 0.055, 0.09, M.dark, u, y, 0.01);
      for (let k = 0; k <= 4; k++) desk.part(0.045, 1.08, 0.08, M.dark, a + (w * k) / 4, sill + 0.57, 0.01);
      desk.part(1.16, 0.25, 0.03, M.dark, u, sill + 1.3, 0.07);
      desk.sheet(1.1, 0.2, plank(`eki-${key}`, 1.1, 0.2, label, 0.72), u, sill + 1.3, 0.09);
      for (let k = -3; k <= 3; k++) if (key === 'uriba') desk.part(0.012, 0.42, 0.012, brass, u + k * 0.09, sill + 0.3, 0.05); // 真ちゅうの格子
    }
    desk.sheet(0.42, 0.16, paper('closed', 0.42, 0.16, '#f7f3e4', [['窓口の営業は終了しました', 0.36, 0.2], ['きっぷは車内でお求めください', 0.7, 0.17]]), -1.52, 1.95, 0.06);
    // 運賃表、時刻表、時計
    const fare = (g, w, h) => {
      g.fillStyle = '#f3efe0'; g.fillRect(0, 0, w, h);
      text(g, '普通旅客運賃表（おとな）', w / 2, h * 0.12, h * 0.1, '#1a2a50');
      g.fillStyle = '#2a7a50'; g.fillRect(w * 0.06, h * 0.6, w * 0.88, h * 0.035);
      [['かわかみ', 210], ['花灯り', 0], ['やまの', 190], ['みずうみ', 340], ['まち中央', 580]].forEach(([name, yen], i) => {
        const px = w * (0.12 + i * 0.19);
        g.fillStyle = yen ? '#fff' : '#d8382a'; g.beginPath(); g.arc(px, h * 0.617, h * 0.045, 0, 7); g.fill(); g.strokeStyle = '#2a7a50'; g.lineWidth = 4; g.stroke();
        text(g, name, px, h * 0.79, h * 0.072); text(g, yen ? `${yen}円` : '当駅', px, h * 0.42, h * 0.1, yen ? '#111' : '#d8382a');
      });
    };
    desk.part(1.56, 0.02, 0.02, M.dark, 2.35, 1, 0.07);
    props.board('rail', 0.82, 1.28, 1.215, 1.95, 2.35, -HALF, props.timetable('花灯り駅 時刻表', ['上り やまの', '下り かわかみ'], 6));
    const back = wallFrame(0, -2.93, 0), front = wallFrame(0, 2.93, Math.PI), west = wallFrame(-6.43, 0, HALF); // 内がわの壁
    plane(1.4, 0.5, sign('eki-fare', 1.4, 0.5, fare), 0.05, 2.9, -2.88);
    box(1.46, 0.56, 0.02, M.dark, 0.05, 2.9, -2.9);
    // 柱時計
    box(0.36, 0.72, 0.14, M.sugi, 1.17, 2.3, -0.42, 0, 0, 0);
    plane(0.3, 0.3, sign('eki-clock', 0.3, 0.3, (g, w) => {
      g.fillStyle = '#4a3020'; g.fillRect(0, 0, w, w); g.fillStyle = '#f4efdf'; g.beginPath(); g.arc(w / 2, w / 2, w * 0.46, 0, 7); g.fill();
      ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => text(g, n, w / 2 + Math.sin(i * 0.5236) * w * 0.36, w / 2 - Math.cos(i * 0.5236) * w * 0.36, w * 0.09));
      g.strokeStyle = '#1a1a1a'; g.lineCap = 'round'; for (const [a, l, t] of [[1.05, 0.2, 0.03], [5.9, 0.31, 0.018]]) { g.lineWidth = w * t; g.beginPath(); g.moveTo(w / 2, w / 2); g.lineTo(w / 2 + Math.sin(a) * w * l, w / 2 - Math.cos(a) * w * l); g.stroke(); }
    }), 0.985, 2.44, -0.42, 0, -HALF, 0);
    cyl(0.05, 0.05, 0.01, brass, 0.99, 2.12, -0.4, 0, 0, HALF, 16);
    // 造りつけのベンチと座布団
    const long = (x, z, ry, w, pads) => {
      const c = Math.cos(ry), s = Math.sin(ry);
      const on = (bw, bh, bd, m, u, y, o, rx = 0) => box(bw, bh, bd, m, x + c * u + s * o, y, z - s * u + c * o, rx, ry, 0);
      for (let i = 0; i < 3; i++) on(w, 0.035, 0.135, M.wood, 0, 0.72, -0.13 + i * 0.145);
      on(w, 0.16, 0.03, M.wood, 0, 1.02, -0.2);
      for (let u = -w / 2 + 0.12; u <= w / 2; u += (w - 0.24) / Math.max(2, Math.round(w / 1.2))) { on(0.06, 0.42, 0.36, M.sugi, u, 0.5, 0); }
      for (let i = 0; i < pads; i++) { const u = -w / 2 + 0.5 + i * 0.75; round(0.44, 0.06, 0.42, 0.028, zabuton[i % 3], x + c * u, 0.767, z - s * u, 0, ry + (i % 2 ? 0.1 : -0.05), 0); }
    };
    long(-6.17, 0, HALF, 5.2, 4);
    long(-5.1, 2.66, Math.PI, 1.7, 0);
    long(-5.15, -2.66, 0, 2.4, 2);
    long(-0.3, 2.66, Math.PI, 2.2, 1);
    // だるまストーブと煙突、石炭バケツ、柵
    box(0.95, 0.06, 0.95, M.concrete, -3.9, 0.33, -0.5);
    for (const a of [0.8, 2.36, 3.9, 5.5]) cyl(0.02, 0.028, 0.14, iron, -3.9 + Math.cos(a) * 0.17, 0.42, -0.5 + Math.sin(a) * 0.17, 0, 0, 0, 6);
    put(new THREE.LatheGeometry([[0.02, 0.48], [0.2, 0.49], [0.23, 0.56], [0.27, 0.68], [0.265, 0.8], [0.2, 0.92], [0.185, 1], [0.21, 1.04], [0.21, 1.07], [0.02, 1.08]].map(([r, y]) => new THREE.Vector2(r, y)), 22), iron, -3.9, 0, -0.5);
    box(0.17, 0.13, 0.04, iron, -3.9, 0.72, -0.235); cyl(0.012, 0.012, 0.08, brass, -3.84, 0.72, -0.2, HALF, 0, 0, 6);
    cyl(0.06, 0.06, 1.35, iron, -3.9, 1.74, -0.5); put(new THREE.TorusGeometry(0.12, 0.06, 8, 10, HALF), iron, -4.02, 2.41, -0.5);
    cyl(0.06, 0.06, 2.4, iron, -5.2, 2.53, -0.5, 0, 0, HALF); // 煙突は窓の上から外へ
    put(new THREE.LatheGeometry([[0.1, 0], [0.12, 0.03], [0.16, 0.13], [0.15, 0.2], [0.07, 0.23], [0.04, 0.27], [0.015, 0.28]].map(([r, y]) => new THREE.Vector2(r, y)), 18), M.paintSilver, -3.9, 1.085, -0.5); // やかん
    put(new THREE.TorusGeometry(0.1, 0.008, 6, 14, Math.PI), iron, -3.9, 1.3, -0.5);
    cyl(0.13, 0.1, 0.26, M.rust, -3.25, 0.49, -0.55, 0, 0, 0, 14);
    // 改札: 木のラッチ。上は手すりのように丸くすり減る
    for (const u of [-3.62, -1.58]) {
      box(0.16, 0.86, 0.75, M.wood, u, 0.73, -2.75);
      for (const z of [-2.42, -3.08]) box(0.2, 0.98, 0.1, M.sugi, u, 0.79, z);
      round(0.25, 0.07, 0.86, 0.03, M.wood, u, 1.22, -2.75);
      obstacles.push({ ...world(u, -2.75), turn: 0, w: 0.12, d: 0.42 });
    }
    round(0.28, 0.3, 0.2, 0.015, M.wood, -1.58, 1.4, -2.52); // きっぷ入れ
    box(0.15, 0.01, 0.025, M.black, -1.58, 1.552, -2.52);
    plane(0.24, 0.13, paper('kippuire', 0.24, 0.13, '#f7f2df', [['きっぷ入れ', 0.5, 0.42]], '#a02018'), -1.58, 1.42, -2.417);
    for (const [z, ry] of [[-2.88, 0], [-3.16, Math.PI]]) plane(0.9, 0.2, plank(ry ? 'deguchi' : 'kaisatsu', 0.9, 0.2, ry ? '出　口' : '改 札 口', 0.8), -2.6, 2.62, z, 0, ry, 0);
    // 伝言板(黒板)、ポスター、路線図
    box(1.24, 0.84, 0.03, M.sugi, -5.1, 2.95, -2.89, 0, 0, 0);
    west.part(1.5, 0.62, 0.025, M.sugi, -1.3, 2.91, 0.07);
    west.sheet(1.42, 0.54, sign('dengonban', 1.42, 0.54, (g, w, h) => {
      g.fillStyle = '#24382f'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) { g.strokeStyle = 'rgba(220,230,220,.05)'; g.lineWidth = 16; g.beginPath(); g.moveTo((i * 97) % w, 0); g.lineTo(((i * 97) % w) + 60, h); g.stroke(); }
      text(g, '伝 言 板', w * 0.13, h * 0.5, h * 0.13, '#f0e9c8');
      ['さきに帰ります　まい', 'かさ忘れてるよ！　三番の棚', '五時の汽車で行く　父'].forEach((s, i) => text(g, s, w * 0.62, h * (0.22 + i * 0.28), h * 0.13, i === 1 ? '#f3c9c4' : '#e6eee8'));
      g.strokeStyle = 'rgba(230,236,228,.6)'; g.lineWidth = 2; for (const y of [0.36, 0.64]) { g.beginPath(); g.moveTo(w * 0.26, h * y); g.lineTo(w * 0.98, h * y); g.stroke(); }
    }), -1.3, 2.91, 0.09);
    plane(1.16, 0.76, sign('eki-rosen', 1.16, 0.76, (g, w, h) => {
      g.fillStyle = '#eef2e4'; g.fillRect(0, 0, w, h); text(g, '沿線のご案内', w / 2, h * 0.12, h * 0.1, '#1f5a3a');
      g.strokeStyle = '#2a7a50'; g.lineWidth = 12; g.beginPath(); g.moveTo(w * 0.06, h * 0.7); g.bezierCurveTo(w * 0.3, h * 0.3, w * 0.5, h * 0.85, w * 0.94, h * 0.4); g.stroke();
      g.fillStyle = '#8fb87a'; for (const [x, y, r] of [[0.2, 0.36, 0.09], [0.32, 0.3, 0.12], [0.78, 0.72, 0.1]]) { g.beginPath(); g.moveTo(w * (x - r), h * (y + 0.12)); g.lineTo(w * x, h * (y - 0.08)); g.lineTo(w * (x + r), h * (y + 0.12)); g.fill(); }
      [['かわかみ', 0.12, 0.8], ['花灯り', 0.42, 0.75], ['やまの', 0.66, 0.5], ['みずうみ', 0.88, 0.3]].forEach(([n, x, y]) => text(g, n, w * x, h * y, h * 0.075));
    }), -5.1, 2.95, -2.872);
    [[['ゆずりあって', 0.28, 0.08], ['きれいな駅に', 0.52, 0.08], ['花灯り駅 美化の会', 0.82, 0.055]], [['クマ出没', 0.3, 0.13], ['注意', 0.56, 0.2], ['山菜採りの方へ', 0.84, 0.07]]].forEach((lines, i) => desk.sheet(0.36, 0.5, paper(`eki-poster${i}`, 0.36, 0.5, ['#dcecd8', '#f6d040'][i], lines), [-0.42, -2.62][i], 2.2, 0.056));
    // 駅ノートの机と本棚
    box(0.95, 0.05, 0.5, M.wood, 0.72, 1.02, 1.0);
    for (const dx of [-0.42, 0.42]) for (const dz of [-0.2, 0.2]) box(0.05, 0.72, 0.05, M.sugi, 0.72 + dx, 0.65, 1 + dz);
    box(0.24, 0.025, 0.32, zabuton[1], 0.66, 1.06, 1.02, 0, 1.3, 0);
    plane(0.16, 0.06, paper('ekinote', 0.16, 0.06, '#f7f2df', [['駅ノート', 0.52, 0.66]]), 0.655, 1.0735, 1.02, -HALF, 0, -HALF);
    cyl(0.005, 0.005, 0.15, iron, 0.9, 1.053, 0.92, HALF, 0.4, 0, 6);
    cyl(0.04, 0.035, 0.09, cream, 1.02, 1.09, 1.12, 0, 0, 0, 12);
    for (let i = 0; i < 3; i++) ball(0.03, [M.yellow, M.white, M.red][i], 1.02 + (i - 1) * 0.035, 1.2 + (i % 2) * 0.03, 1.12, 8);
    // 天井から下がる電灯
    for (const [x, z] of [[-4.6, 0.9], [-1, 0.2]]) {
      cyl(0.008, 0.008, 0.5, iron, x, 2.93, z, 0, 0, 0, 5);
      cyl(0.04, 0.2, 0.12, cream, x, 2.64, z, 0, 0, 0, 20);
      ball(0.07, M.lamp, x, 2.56, z, 14);
    }
    const p = (lx, lz) => world(lx, lz);
    spots.push({ ...p(0.2, 1), r: 1.3, label: '駅ノートを読む', action: { say: '「また夏に来ます」と書いてある' } });
    spots.push({ ...p(0.3, 2), r: 1.3, label: '時刻表を見る', action: { say: '1時間に1本…のんびりだ' } });
    spots.push({ ...p(0.3, -1.5), r: 1.2, label: 'きっぷうりばをのぞく', action: { say: '今はだれもいない。昔は駅員さんがいた' } });
    spots.push({ ...p(-3.9, 0.3), r: 1.1, label: 'ストーブにあたる', action: { say: 'やかんがしゅんしゅん鳴っている' } });
  }

  // ---- ホーム ----
  function platform() {
    const X0 = -18, X1 = 16, L = X1 - X0, C = (X0 + X1) / 2, EDGE = 228.4;
    at(0, 0, 0, 0);
    region(0, 224);
    box(L, PY - 0.08, 8, M.stone, C, (PY - 0.08) / 2, 224.2); // 石積みの土台
    for (let row = 0; row < 3; row++) for (let i = 0; i < L / 0.62; i++) { // 線路側の、切石の面
      const x = X0 + 0.31 + i * 0.62 + (row % 2) * 0.31;
      region(x, 224);
      if (x < X1 - 0.2) round(0.6, 0.255, 0.1, 0.025, M.stone, x, 0.14 + row * 0.262, EDGE - 0.21 + ((i * 7 + row * 3) % 5) * 0.006);
    }
    box(L, 0.06, 7.58, M.gravel, C, PY - 0.035, 223.99); // 踏み固めた砂利
    for (let i = 0; i < L / 1.2; i++) region(X0 + i * 1.2, 224), box(1.185, 0.13, 0.62, M.concrete, X0 + 0.6 + i * 1.2, PY - 0.06, EDGE - 0.3 - 0.01); // ふち石
    box(L, 0.004, 0.1, M.paintWhite, C, PY + 0.006, EDGE - 0.16);
    const dots = sign('tenji', 0.3, 0.3, (g, w) => { g.fillStyle = '#d7a521'; g.fillRect(0, 0, w, w); for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const x = (i + 0.5) * w / 5, y = (j + 0.5) * w / 5; g.fillStyle = 'rgba(90,60,0,.45)'; g.beginPath(); g.arc(x + 4, y + 5, w * 0.062, 0, 7); g.fill(); g.fillStyle = '#ecc04a'; g.beginPath(); g.arc(x, y, w * 0.06, 0, 7); g.fill(); } g.strokeStyle = 'rgba(60,45,10,.6)'; g.lineWidth = 5; g.strokeRect(0, 0, w, w); }, { glow: 0.02, night: 0.08 });
    for (let x = X0 + 0.15; x < X1; x += 0.3) region(x, 224), plane(0.3, 0.3, dots, x, PY + 0.008, EDGE - 0.95, -HALF, 0, 0);
    surfaces.push({ x0: X0, x1: X1, z0: 220.2, z1: EDGE, y: PY });
    region(1, 219);
    // 改札からホームへの石段
    for (let i = 0; i < 4; i++) box(2.5, 0.15 * (i + 1), 0.3, M.concrete, 2.6, 0.3 + 0.075 * (i + 1) - 0.0, 219.2 + i * 0.29);
    for (const s of [-1, 1]) { // 手すり
      const x = 2.6 + s * 1.28;
      for (const [z, y] of [[219.2, 0.3], [220.3, PY]]) cyl(0.025, 0.025, 0.9, M.rust, x, y + 0.4, z, 0, 0, 0, 8);
      beam([x, 1.15, 219.2], [x, 1.75, 220.3], 0.025, M.rust, 8);
    }
    solid(C, EDGE + 0.15, 0, L, 0.3);
    for (const x of [X0 - 0.1, X1 + 0.1]) solid(x, 224.3, 0, 0.25, 8.4);

    // 上屋: 木の柱と方杖、トタン屋根。駅舎の軒につながる
    const A = -7.5, B = 8.5, RZ = 223.3, RY = 2.75;
    for (let x = A + 0.6; x <= B; x += 3.7) {
      region(x, 224);
      box(0.26, 0.2, 0.26, M.concrete, x, PY + 0.05, RZ);
      box(0.16, RY - 0.1, 0.16, M.sugi, x, PY + RY / 2, RZ);
      box(0.13, 0.17, 4.6, M.sugi, x, PY + RY, RZ - 0.35, 0.05);
      for (const s of [-1, 1]) { beam([x, PY + 2.05, RZ], [x, PY + RY - 0.06, RZ + s * 0.85], 0.045, M.sugi, 6); beam([x, PY + 2.15, RZ], [x + s * 0.8, PY + RY + 0.02, RZ], 0.04, M.sugi, 6); }
      obstacles.push({ x, z: RZ, r: 0.16 });
    }
    for (const z of [-2.5, -1.2, 0, 1.75]) box(B - A, 0.12, 0.1, M.sugi, (A + B) / 2, PY + RY + 0.13 - z * 0.05, RZ + z);
    for (let x = A + 0.15; x <= B; x += 0.55) box(0.05, 0.06, 4.9, M.wood, x, PY + RY + 0.22, RZ - 0.4, 0.05);
    box(B - A + 0.2, 0.025, 5, M.wood, (A + B) / 2, PY + RY + 0.262, RZ - 0.4, 0.05);
    box(B - A + 0.4, 0.04, 5.2, M.tin, (A + B) / 2, PY + RY + 0.3, RZ - 0.4, 0.05);
    for (let x = A; x <= B; x += 0.9) box(0.035, 0.05, 5.2, M.rust, x, PY + RY + 0.33, RZ - 0.4, 0.05);
    box(B - A + 0.4, 0.17, 0.03, M.sugi, (A + B) / 2, PY + RY + 0.17, RZ + 2.2);
    cyl(0.05, 0.05, B - A + 0.4, M.rust, (A + B) / 2, PY + RY + 0.1, RZ + 2.27, 0, 0, HALF, 8);
    // 柱のほうろう駅名板、電灯、吊り看板
    const tate = sign('eki-tate', 0.17, 0.72, (g, w, h) => { g.fillStyle = '#1b3f8c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f3f1e8'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20); [...'花灯り'].forEach((c, i) => text(g, c, w / 2, h * (0.22 + i * 0.28), w * 0.66, '#f6f4ea')); g.fillStyle = 'rgba(120,62,28,.8)'; for (const [x, y, r] of [[14, 16, 13], [w - 12, h * 0.7, 10], [w * 0.4, h - 12, 14]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } });
    for (let x = A + 0.6, i = 0; x <= B; x += 3.7, i++) {
      region(x, 224);
      if (i % 2) plane(0.17, 0.72, tate, x, PY + 1.75, RZ + 0.084);
      const lx = x + 1.85;
      if (lx > B) continue;
      cyl(0.007, 0.007, 0.35, iron, lx, PY + RY - 0.1, RZ + 0.4, 0, 0, 0, 5);
      cyl(0.04, 0.17, 0.1, M.paintGreen, lx, PY + RY - 0.3, RZ + 0.4, 0, 0, 0, 18);
      ball(0.05, M.lamp, lx, PY + RY - 0.37, RZ + 0.4, 12);
    }
    for (const x of [-3, 2.6, 7]) props.pool(x, 223.6, 5, PY + 0.04);
    // 鳥居形の駅名標と名所案内
    const nameBoard = (x, z) => {
      region(x, z);
      for (const s of [-1, 1]) { box(0.12, 2.15, 0.12, M.wood, x + s * 1.25, PY + 1.05, z); box(0.15, 0.04, 0.15, M.dark, x + s * 1.25, PY + 2.14, z); }
      box(2.5, 1.08, 0.06, M.wood, x, PY + 1.45, z);
      for (const ry of [0, Math.PI]) plane(2.4, 0.98, sign('eki-name', 2.4, 0.98, props.stationName), x, PY + 1.45, z + (ry ? -0.034 : 0.034), 0, ry, 0);
      solid(x, z, 0, 2.6, 0.2);
    };
    nameBoard(-12.6, 222.6);
    nameBoard(12.4, 222.6);
    region(10, 224);
    box(0.09, 2, 0.09, M.wood, 10.2, PY + 1, 221.2); box(0.09, 2, 0.09, M.wood, 9, PY + 1, 221.2);
    box(1.2, 1.1, 0.04, M.wood, 9.6, PY + 1.4, 221.22);
    plane(1.12, 1.02, paper('meisho', 1.12, 1.02, '#f2ecd8', [['名 所 案 内', 0.13, 0.12, '#8a2418'], ['花灯り橋　　北へ 0.3粁', 0.36, 0.075], ['花灯り神社　北へ 0.4粁', 0.53, 0.075], ['展望台　　　東へ 0.2粁', 0.7, 0.075], ['棚田　　　　西へ 0.3粁', 0.87, 0.075]]), 9.6, PY + 1.4, 221.243);
    solid(9.6, 221.2, 0, 1.3, 0.2);
    // ベンチ、灰皿、掃除道具、鏡、花だん
    bench(5.8, 221.2, 0, PY, 2.2);
    region(-10, 224);
    bench(-5.1, 221.2, 0, PY, 2.2); bench(-15.4, 221.4, 0, PY, 1.8);
    cyl(0.12, 0.1, 0.55, M.rust, 7.4, PY + 0.28, 221.1, 0, 0, 0, 14);
    cyl(0.012, 0.012, 1.2, M.straw, -7.9, PY + 0.6, 220.75, 0.12, 0, 0, 6); put(new THREE.ConeGeometry(0.1, 0.34, 8), M.straw, -7.9, PY + 0.17, 220.82, 0.12);
    round(0.36, 0.3, 0.26, 0.02, M.paintSilver, -8.4, PY + 0.15, 220.85); // ちりとり
    for (const [x0, n] of [[-17.4, 6], [12.2, 6]]) {
      region(x0, 224);
      for (let i = 0; i < n * 2; i++) round(0.28, 0.2, 0.2, 0.07, M.stone, x0 + i * 0.28, PY + 0.07, 220.5 + (i % 2) * 0.02, 0, i, 0);
      box(n * 0.56, 0.12, 0.5, M.soil, x0 + n * 0.28 - 0.14, PY + 0.03, 220.82);
      for (let i = 0; i < n * 2; i++) { const fx = x0 + i * 0.28, petal = [M.red, M.yellow, M.white, M.orange][i % 4];
        living.bush(fx, PY + 0.19, 220.82 + (i % 2) * 0.1, 0.13, i);
        for (let f = 0; f < 3; f++) { // 花びらのある小さな花
          const a = f * 2.1 + i, cx = fx + Math.cos(a) * 0.07, cy = PY + 0.31 + (f % 2) * 0.03, cz = 220.86 + Math.sin(a) * 0.07;
          for (let k = 0; k < 5; k++) put(new THREE.CircleGeometry(0.018, 6).scale(1, 0.7, 1).translate(0.018, 0, 0).rotateZ(k * 1.257).rotateX(-0.9).rotateY(a).translate(cx, cy, cz), petal);
          ball(0.007, petal === M.yellow ? M.orange : M.yellow, cx, cy + 0.004, cz, 6);
        }
      }
    }
    // 停止位置の札とホームの鏡
    cyl(0.03, 0.03, 2, M.metal, 10.2, PY + 1, EDGE - 1.9, 0, 0, 0, 8);
    plane(0.42, 0.42, sign('stop', 0.5, 0.5, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); g.fillStyle = '#c8241c'; g.fillRect(20, 20, w - 40, w - 40); text(g, '1両', w / 2, w / 2, 210, '#fff'); }), 10.155, PY + 1.95, EDGE - 1.9, 0, -HALF, 0);
    box(0.014, 0.44, 0.44, M.metal, 10.163, PY + 1.95, EDGE - 1.9);
    obstacles.push({ x: 10.2, z: EDGE - 1.9, r: 0.08 });
    // 古いまくら木の柵。うしろ側だけ
    for (let x = X0; x <= X1 + 0.01; x += 1.05) {
      if ((x > -8 && x < 8.2)) continue;
      region(x, 224);
      box(0.15, 1.2, 0.12, M.sugi, x, PY + 0.45, 220.15);
      if (x + 1.05 <= X1 + 0.1 && !(x + 1.05 > -8 && x < 0)) for (const y of [0.45, 0.82]) box(1.05, 0.1, 0.035, M.sugi, x + 0.525, PY + y, 220.1);
    }
    // 駅舎とホームの間は、低い柵でつなぐ
    for (const [a, b] of [[-8, 1.25], [3.95, 8.2]]) { region(a, 224); box(b - a, 0.07, 0.07, M.sugi, (a + b) / 2, PY + 0.75, 220.25); box(b - a, 0.07, 0.05, M.sugi, (a + b) / 2, PY + 0.4, 220.25); for (let x = a; x <= b + 0.01; x += (b - a) / Math.round((b - a) / 1.3)) box(0.09, 0.9, 0.09, M.sugi, x, PY + 0.4, 220.25); solid((a + b) / 2, 220.25, 0, b - a, 0.14); }
    solid(-13, 220.1, 0, 10, 0.25); solid(12.1, 220.1, 0, 7.8, 0.25);
    spots.push({ x: -12.6, z: 223.6, r: 1.8, label: '駅名標を見る', action: { say: 'となりは「かわかみ」と「やまの」' } });
    spots.push({ x: 9.6, z: 222.2, r: 1.4, label: '名所案内を読む', action: { say: '棚田もすぐ近くだ' } });
  }

  // ---- 電話ボックス: アルミの枠とガラス、緑の公衆電話 ----
  function phoneBox(x, z, turn) {
    at(x, z, turn);
    const alu = M.paintSilver, W = 0.46, H = 2.28;
    box(1.06, 0.16, 1.06, M.concrete, 0, 0.04, 0);
    box(0.94, 0.03, 0.94, M.metal, 0, 0.13, 0);
    for (const a of [-W, W]) for (const b of [-W, W]) round(0.07, H, 0.07, 0.015, alu, a, 0.12 + H / 2, b);
    // 三方のガラスと横の桟
    for (const [ux, uz] of [[-1, 0], [1, 0], [0, -1]]) {
      const ry = ux ? HALF : 0;
      box(0.86, H - 0.42, 0.01, M.clear, ux * W, 1.24, uz * W, 0, ry, 0);
      box(0.86, 0.2, 0.03, alu, ux * W, 0.25, uz * W, 0, ry, 0);
      for (const y of [0.36, 0.98, 2.16]) box(0.86, 0.045, 0.04, alu, ux * W, y, uz * W, 0, ry, 0);
    }
    // 折り戸。まん中で折れて、少し内に開いている
    for (const [cx, cz, ry] of [[-0.215, 0.4, 0.28], [0.205, 0.4, -0.28]]) {
      const c = Math.cos(ry), s = Math.sin(ry), on = (w, h, d, m, u, y, o = 0) => box(w, h, d, m, cx + c * u + s * o, y, cz - s * u + c * o, 0, ry, 0);
      on(0.4, 1.96, 0.01, M.clear, 0, 1.2);
      for (const u of [-0.2, 0.2]) on(0.04, 2.04, 0.035, alu, u, 1.17);
      for (const y of [0.18, 0.98, 2.17]) on(0.4, 0.05, 0.035, alu, 0, y);
      on(0.4, 0.14, 0.02, alu, 0, 0.26);
      on(0.02, 0.36, 0.05, M.black, cx < 0 ? 0.13 : -0.13, 1.12, 0.035);
    }
    // 上の照明看板と屋根
    round(1.02, 0.24, 1.02, 0.02, alu, 0, 2.5, 0);
    round(1.08, 0.05, 1.08, 0.02, alu, 0, 2.645, 0);
    const face = sign('tel-head', 0.94, 0.18, (g, w, h) => {
      g.fillStyle = '#f7f8f4'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#12804a'; g.fillRect(0, h * 0.86, w, h * 0.14);
      const x = w * 0.12, y = h * 0.44; // 受話器の絵
      g.beginPath(); g.roundRect(x - h * 0.3, y - h * 0.3, h * 0.6, h * 0.6, h * 0.1); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = h * 0.1; g.lineCap = 'round'; g.beginPath(); g.arc(x + h * 0.05, y - h * 0.05, h * 0.19, 0.9, 3.9); g.stroke();
      text(g, '公衆電話', w * 0.48, h * 0.45, h * 0.54, '#16241c'); text(g, 'Telephone', w * 0.83, h * 0.47, h * 0.26, '#16241c');
    }, { glow: 0.25, night: 1.1 });
    for (let i = 0; i < 4; i++) plane(0.94, 0.18, face, Math.sin(i * HALF) * 0.512, 2.5, Math.cos(i * HALF) * 0.512, 0, i * HALF, 0);
    box(0.5, 0.03, 0.12, M.lamp, 0, 2.365, 0);
    // 台と電話帳
    box(0.8, 0.035, 0.36, alu, 0, 0.94, -0.26); box(0.8, 0.03, 0.3, alu, 0, 0.6, -0.28);
    for (const s of [-0.385, 0.385]) box(0.03, 0.82, 0.3, alu, s, 0.54, -0.29);
    [['タウンページ', '#f0c419', 0.075], ['ハローページ', '#dfe6ee', 0.06], ['50音別', '#cfe0c8', 0.045]].forEach(([label, bg, t], i) => {
      const px = -0.27 + i * 0.1;
      box(t, 0.27, 0.2, i ? cream : M.yellow, px, 0.755, -0.3);
      plane(t * 0.96, 0.26, sign(`book-${i}`, t, 0.26, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); [...label].forEach((c, k) => text(g, c, w / 2, h * (0.12 + (k * 0.78) / label.length), Math.min(w * 0.6, (h * 0.72) / label.length), '#222')); }), px, 0.755, -0.199);
    });
    // MC形の緑の公衆電話
    const green = tone(0x5f9e3a), deep = tone(0x3d7424), Y = 1.2, Z = -0.28;
    round(0.33, 0.47, 0.17, 0.018, green, 0.03, Y, Z);
    box(0.33, 0.1, 0.16, green, 0.03, Y + 0.2, Z + 0.015, -0.3);
    round(0.09, 0.44, 0.05, 0.012, deep, -0.105, Y - 0.005, Z + 0.08);
    round(0.05, 0.2, 0.04, 0.016, green, -0.105, Y, Z + 0.135); // 受話器
    for (const s of [-1, 1]) { cyl(0.034, 0.03, 0.045, green, -0.105, Y + s * 0.095, Z + 0.12, HALF, 0, 0, 16); cyl(0.024, 0.024, 0.004, M.black, -0.105, Y + s * 0.095, Z + 0.0955, HALF, 0, 0, 14); }
    { const pts = []; for (let i = 0; i <= 120; i++) { const t = i / 120, a = t * 62; pts.push(new THREE.Vector3(-0.105 - Math.sin(t * Math.PI) * 0.07 + Math.cos(a) * 0.01, Y - 0.12 - Math.sin(t * Math.PI) * 0.2, Z + 0.13 + Math.sin(a) * 0.01)); } put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, 0.003, 4), M.metal); }
    plane(0.215, 0.42, sign('mc3', 0.215, 0.42, (g, w, h) => {
      g.fillStyle = '#5f9e3a'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#23302a'; g.beginPath(); g.roundRect(w * 0.06, h * 0.03, w * 0.6, h * 0.1, 10); g.fill(); text(g, '硬貨またはカードを', w * 0.36, h * 0.062, h * 0.026, '#b9d98a'); text(g, 'お入れください', w * 0.36, h * 0.1, h * 0.026, '#b9d98a');
      g.fillStyle = '#c9ccca'; g.beginPath(); g.roundRect(w * 0.72, h * 0.03, w * 0.22, h * 0.1, 8); g.fill(); g.fillStyle = '#111'; g.fillRect(w * 0.81, h * 0.045, w * 0.035, h * 0.07); text(g, '100・10円', w * 0.83, h * 0.15, h * 0.024, '#fff');
      g.fillStyle = '#b9bdb9'; g.beginPath(); g.roundRect(w * 0.06, h * 0.18, w * 0.6, h * 0.42, 12); g.fill();
      for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { const x = w * (0.17 + c * 0.19), y = h * (0.235 + r * 0.103); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.roundRect(x - w * 0.074, y - h * 0.034 + 5, w * 0.148, h * 0.074, 8); g.fill(); const k = g.createLinearGradient(0, y - h * 0.036, 0, y + h * 0.036); k.addColorStop(0, '#fbfbf7'); k.addColorStop(1, '#cfd0ca'); g.fillStyle = k; g.beginPath(); g.roundRect(x - w * 0.074, y - h * 0.036, w * 0.148, h * 0.072, 8); g.fill(); text(g, '123456789*0#'[r * 3 + c], x, y + 1, h * 0.046, '#1a1a1a'); }
      g.fillStyle = '#d8dad6'; g.beginPath(); g.roundRect(w * 0.72, h * 0.2, w * 0.22, h * 0.2, 8); g.fill(); g.fillStyle = '#16181a'; g.fillRect(w * 0.75, h * 0.3, w * 0.16, h * 0.012); text(g, 'カード', w * 0.83, h * 0.245, h * 0.03); g.fillStyle = '#e0402c'; g.beginPath(); g.arc(w * 0.83, h * 0.36, h * 0.012, 0, 7); g.fill();
      g.fillStyle = '#c8281c'; g.beginPath(); g.arc(w * 0.83, h * 0.48, h * 0.034, 0, 7); g.fill(); text(g, '緊急', w * 0.83, h * 0.48, h * 0.024, '#fff'); text(g, '110 119', w * 0.83, h * 0.545, h * 0.026, '#fff');
      g.fillStyle = '#e8ebe2'; g.fillRect(w * 0.06, h * 0.64, w * 0.88, h * 0.16); text(g, '国内通話専用　10円 / 約57.5秒', w / 2, h * 0.685, h * 0.027); text(g, '100円硬貨はおつりが出ません', w / 2, h * 0.745, h * 0.027, '#a8281c');
      g.fillStyle = '#b9bdb9'; g.beginPath(); g.roundRect(w * 0.56, h * 0.85, w * 0.38, h * 0.11, 8); g.fill(); g.fillStyle = '#15171a'; g.beginPath(); g.roundRect(w * 0.6, h * 0.87, w * 0.3, h * 0.07, 6); g.fill();
      text(g, '花灯り電話', w * 0.29, h * 0.9, h * 0.03, '#e8f2dc');
    }, { glow: 0.04, night: 0.35 }), 0.06, Y - 0.01, Z + 0.0865);
    plane(0.34, 0.24, paper('tel-note', 0.34, 0.24, '#fdfbf0', [['緊急のときは無料です', 0.15, 0.12, '#c0241c'], ['警察 110', 0.36, 0.14], ['火事・救急 119', 0.56, 0.14], ['この電話の場所: 花灯り駅前', 0.82, 0.09, '#1a4a90']]), 0, 1.73, -0.448);
    for (const [px, label] of [[0.2, '使い方']]) plane(0.14, 0.2, paper('tel-how', 0.14, 0.2, '#eaf2e4', [[label, 0.14, 0.12], ['1 受話器を上げる', 0.36, 0.07], ['2 硬貨を入れる', 0.55, 0.07], ['3 番号を押す', 0.74, 0.07]]), 0.3, 1.35, -0.448, 0, 0, 0);
    // 正面をあけて、中にも入れる
    for (const [a, b, w, d] of [[-W, 0, 0.06, 0.98], [W, 0, 0.06, 0.98], [0, -0.42, 0.98, 0.3]]) { const p = world(a, b); solid(p.x, p.z, turn, w, d); }
    const p = world(0, 0.9);
    spots.push({ ...p, r: 1.3, label: '電話をかける', action: { say: 'ツー、ツー… だれにかけようかな' } });
    props.pool(x, z, 3);
  }

  // ---- 駅前広場 ----
  function plaza() {
    at(0, 208, 0, 0);
    box(38, 0.03, 10, M.gravel, 0, 0, 0);
    // 屋根つきの自転車置き場
    at(13, 208.6, 0, 0);
    box(8, 0.06, 2.6, M.tin, 0, 2.3, 0, 0.14);
    for (const z of [-1, 0, 1]) box(8, 0.06, 0.05, M.rust, 0, 2.24 - z * 0.14, z);
    for (const x of [-3.8, 0, 3.8]) for (const z of [-1, 1]) { cyl(0.04, 0.04, 2.22 - z * 0.14, M.rust, x, (2.22 - z * 0.14) / 2, z); if (z < 0) beam([x, 1.9, z], [x + (x > 3 ? -0.4 : 0.4), 2.34, z], 0.025, M.rust); }
    box(7.6, 0.05, 0.06, M.metal, 0, 0.35, -0.8);
    for (let i = 0; i < 9; i++) if (i !== 3 && i !== 6) living.bicycle(-3.3 + i * 0.8, 0.1, 0, HALF + ((i % 3) - 1) * 0.08);
    solid(13, 208.6, 0, 8, 2);
    phoneBox(-8.5, 211.6, Math.PI);
    // 村の案内図: 木の枠に瓦の小屋根
    at(-11.8, 211.8, Math.PI, 0);
    for (const x of [-1.25, 1.25]) { box(0.13, 2.4, 0.13, M.sugi, x, 1.2, -0.06); box(0.3, 0.3, 0.3, M.stone, x, 0.05, -0.06); }
    for (const s of [-1, 1]) box(3.1, 0.06, 0.42, M.tile, 0, 2.5, -0.06 + s * 0.17, s * 0.5);
    cyl(0.06, 0.06, 3.1, M.tile, 0, 2.62, -0.06, 0, 0, HALF);
    box(2.5, 1.5, 0.06, M.sugi, 0, 1.5, -0.04);
    plane(2.3, 1.4, sign('village-map', 2.3, 1.4, (g, w, h) => {
      g.fillStyle = '#dfe8c8'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#4f9ac0'; g.fillRect(0, h * 0.2, w, h * 0.04);
      g.strokeStyle = '#8a8478'; g.lineWidth = 10;
      for (const line of [[[0, 0.55], [1, 0.52]], [[0.5, 0.24], [0.52, 0.9]], [[0, 0.84], [1, 0.84]]]) { g.beginPath(); line.forEach(([x, y]) => g.lineTo(w * x, h * y)); g.stroke(); }
      text(g, '花灯り村 案内図', w / 2, h * 0.09, h * 0.1, '#24341c');
      for (const [name, x, y] of [['神社', 0.5, 0.17], ['コンビニ', 0.34, 0.47], ['公園', 0.3, 0.68], ['展望台', 0.8, 0.68], ['現在地 ●', 0.52, 0.76], ['小学校', 0.18, 0.93]]) text(g, name, w * x, h * y, h * 0.065, name.startsWith('現') ? '#c02a20' : '#222');
    }), 0, 1.5, 0);
    solid(-11.8, 211.8, 0, 2.7, 0.4);
    props.post(6.2, 212.2, Math.PI); // 丸いポスト
    // バス待合所
    at(5.2, 199.5, 0, 0);
    box(2, 0.08, 4, M.tin, 0, 2.45, 0, 0, 0, 0.1);
    box(0.12, 2.2, 3.6, M.wood, 0.85, 1.2, 0);
    for (const z of [-1.8, 1.8]) box(0.1, 2.4, 0.1, M.dark, -0.7, 1.2, z);
    box(0.5, 0.07, 3.2, M.wood, 0.45, 0.5, 0);
    for (const z of [-1.4, 0, 1.4]) box(0.4, 0.5, 0.08, M.dark, 0.45, 0.25, z);
    for (const z of [-1.8, 0, 1.8]) box(1.75, 0.09, 0.07, M.dark, 0, 2.36, z, 0, 0, 0.1);
    for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) box(0.15, 1.5, 0.03, M.wood, 0.7 - k * 0.17, 1.35, s * 1.8); box(0.75, 0.07, 0.05, M.dark, 0.45, 2.1, s * 1.8); }
    props.board('bus-inside', 0.6, 0.9, 0.77, 1.5, -1.05, -HALF, props.timetable('花灯り駅前', ['やまの', 'みずうみ'], 6));
    plane(0.5, 0.7, sign('bus-ad', 0.5, 0.7, (g, w, h) => { g.fillStyle = '#1f4a8a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f2ead2'; g.lineWidth = 16; g.strokeRect(24, 24, w - 48, h - 48); text(g, 'みやま', w / 2, h * 0.3, 130, '#f2ead2'); text(g, 'サイダー', w / 2, h * 0.55, 108, '#f2ead2'); text(g, '清涼飲料', w / 2, h * 0.8, 54, '#f4c83a'); }), 0.785, 1.55, 0.95, 0, -HALF, 0);
    zabuton.forEach((m, i) => round(0.4, 0.06, 0.4, 0.028, m, 0.45, 0.565, -1.1 + i * 1.05));
    cyl(0.09, 0.08, 0.2, M.rust, -0.45, 0.12, 1.55, 0, 0, 0, 14);
    solid(6.05, 199.5, 0, 0.3, 3.8);
    // 丸い植え込みと松
    at(-9.5, 201, 0, 0);
    for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; round(0.5, 0.46, 0.34, 0.09, M.stone, Math.cos(a) * 1.82, 0.16, Math.sin(a) * 1.82, 0, -a + HALF, 0); }
    cyl(1.75, 1.75, 0.04, M.soil, 0, 0.34, 0, 0, 0, 0, 22);
    for (let i = 0; i < 14; i++) living.bush(Math.cos(i * 0.45) * 1.35, 0.5, Math.sin(i * 0.45) * 1.35, 0.26, i);
    obstacles.push({ x: -9.5, z: 201, r: 2 });
    at(0, 208, 0, 0);
    props.banner(-4.6, height(-4.6, 197), -11, 'ようこそ花灯り村', '#1f6fae');
    props.banner(-4.6, height(-4.6, 204), -4, 'ようこそ花灯り村', '#c4452a');
    car(12.5, 201.5, HALF, M.paintWhite, 1);
  }

  building();
  platform();
  plaza();
}
