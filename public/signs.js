// 商店の看板(正面の大看板、袖看板、のれん、立て看板、ホーロー看板)と、店内のポスター
import * as THREE from 'three';

const DESIGN = {
  liquor: { board: '#3a2414', ink: '#f2dfae', sub: '清酒・ビール・味噌しょうゆ', mark: 'sake', side: '酒', cloth: '#1f3560', ad: ['清酒', '花火川'], adColor: '#a4201a', menu: '本日入荷 地酒' },
  barber: { board: '#f3efe2', ink: '#1d3f7a', sub: '調髪・顔そり・毛染め', mark: 'scissors', side: '理容', cloth: '#e8e4d8', ad: ['散髪', 'さっぱり'], adColor: '#1d4f8c', menu: '営業中' },
  diner: { board: '#8c2418', ink: '#fff3d6', sub: '中華そば・定食・丼もの', mark: 'bowl', side: 'ラーメン', cloth: '#8c2418', ad: ['中華', 'そば'], adColor: '#b02a1c', menu: '中華そば 550円' },
  stationery: { board: '#1f4a3a', ink: '#f4f0dc', sub: '学用品・事務用品', mark: 'pencil', side: '文具', cloth: '#3a2f62', ad: ['学習', 'ノート'], adColor: '#2c6e3a', menu: '新学期用品あります' },
  candy: { board: '#e8b62c', ink: '#7a1c12', sub: '駄菓子・たばこ・切手', mark: 'candy', side: 'たばこ', cloth: '#a8321e', ad: ['塩', 'たばこ'], adColor: '#1c5a96', menu: 'アイス冷えてます' },
  electric: { board: '#e9eef0', ink: '#14606a', sub: '家電の販売と修理', mark: 'bulb', side: '電器', cloth: '#1c5a66', ad: ['明るい', '電球'], adColor: '#14606a', menu: '修理うけたまわります' },
  closed: { board: '#cfc6ac', ink: '#3d5a42', sub: '米・食料品・雑貨', mark: 'candy', side: '商店', cloth: null, ad: ['お米', '配達'], adColor: '#8a5a1c', menu: null },
};

export function createSigns(kit, props) {
  const { M, put, box, cyl, plane, at, world, obstacles } = kit;
  const HALF = Math.PI / 2;
  const { sign, text } = props;

  // さび、色あせ、すり傷
  function age(g, w, h, seed, rust = 1) {
    let n = seed * 97 + 13;
    const rand = () => (n = (n * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = `rgba(${rand() < 0.5 ? '255,250,235' : '60,45,30'},${rand() * 0.13})`;
      g.fillRect(rand() * w, rand() * h, 1 + rand() * 3, 1 + rand() * 2);
    }
    for (let i = 0; i < 26 * rust; i++) {
      const edge = rand() < 0.5, x = edge ? rand() * w : rand() < 0.5 ? rand() * 14 : w - rand() * 14, y = edge ? (rand() < 0.5 ? rand() * 9 : h - rand() * 9) : rand() * h;
      g.fillStyle = `rgba(${110 + rand() * 40},${55 + rand() * 25},25,${0.35 + rand() * 0.5})`;
      g.beginPath(); g.ellipse(x, y, 3 + rand() * 9, 2 + rand() * 6, rand() * 3, 0, 7); g.fill();
      g.fillRect(x - 1, y, 2, 8 + rand() * 30); // たれた跡
    }
  }

  // 店ごとの絵
  function mark(g, kind, x, y, r, color) {
    g.save();
    g.translate(x, y);
    g.strokeStyle = g.fillStyle = color;
    g.lineWidth = r * 0.14;
    g.lineCap = 'round';
    g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke();
    g.beginPath();
    if (kind === 'sake') {
      g.roundRect(-r * 0.26, -r * 0.2, r * 0.52, r * 0.9, r * 0.14); g.fill();
      g.fillRect(-r * 0.1, -r * 0.7, r * 0.2, r * 0.55);
    } else if (kind === 'scissors') {
      for (const s of [-1, 1]) { g.moveTo(s * r * 0.45, -r * 0.55); g.lineTo(-s * r * 0.22, r * 0.25); }
      g.stroke();
      for (const s of [-1, 1]) { g.beginPath(); g.arc(s * r * 0.32, r * 0.45, r * 0.18, 0, 7); g.stroke(); }
    } else if (kind === 'bowl') {
      g.arc(0, 0, r * 0.62, 0, Math.PI); g.fill();
      for (const dx of [-0.28, 0, 0.28]) { g.beginPath(); g.moveTo(r * dx, -r * 0.18); g.bezierCurveTo(r * (dx + 0.16), -r * 0.34, r * (dx - 0.16), -r * 0.45, r * dx, -r * 0.62); g.stroke(); }
    } else if (kind === 'pencil') {
      g.rotate(-0.75); g.fillRect(-r * 0.6, -r * 0.17, r * 0.95, r * 0.34);
      g.beginPath(); g.moveTo(r * 0.38, -r * 0.17); g.lineTo(r * 0.7, 0); g.lineTo(r * 0.38, r * 0.17); g.fill();
    } else if (kind === 'bulb') {
      g.arc(0, -r * 0.15, r * 0.38, 0, 7); g.fill(); g.fillRect(-r * 0.18, r * 0.2, r * 0.36, r * 0.34);
    } else {
      g.arc(0, 0, r * 0.36, 0, 7); g.fill();
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * r * 0.3, 0); g.lineTo(s * r * 0.72, -r * 0.3); g.lineTo(s * r * 0.72, r * 0.3); g.fill(); }
    }
    g.restore();
  }

  const fascia = (name, kind, d) => sign(`front-${name}`, 6.4, 1.1, (g, w, h) => {
    g.fillStyle = d.board; g.fillRect(0, 0, w, h);
    g.strokeStyle = d.ink; g.lineWidth = 3; g.strokeRect(7, 7, w - 14, h - 14);
    mark(g, d.mark, 44, h / 2, 25, d.ink);
    g.fillStyle = d.ink;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold ${Math.min(h * 0.58, 370 / name.length)}px "Yu Mincho", "Hiragino Mincho ProN", serif`;
    g.fillText(name, w / 2 + 20, h * 0.42);
    text(g, d.sub, w / 2 + 20, h * 0.8, h * 0.17, d.ink);
    text(g, '電話 3', w - 14, h * 0.72, 11, d.ink, 'right');
    text(g, `${21 + name.length}番`, w - 14, h * 0.86, 11, d.ink, 'right');
    age(g, w, h, name.length + kind.length);
  });

  const sleeve = (name, d) => sign(`sleeve-${name}`, 0.55, 1.5, (g, w, h) => {
    g.fillStyle = '#f6f1e0'; g.fillRect(0, 0, w, h);
    g.fillStyle = d.adColor; g.fillRect(18, 18, w - 36, h - 36);
    const chars = [...d.side];
    const size = Math.min(w * 0.62, (h - 90) / chars.length);
    chars.forEach((c, i) => text(g, c === 'ー' ? '｜' : c, w / 2, h / 2 + (i - (chars.length - 1) / 2) * size * 1.08, size, '#fff'));
    age(g, w, h, name.length * 3);
  }, { glow: 0.2, night: 1 });

  const noren = (d) => sign(`front-noren-${d.side}`, 2.4, 0.5, (g, w, h) => {
    g.fillStyle = d.cloth; g.fillRect(0, 0, w, h);
    const ink = d.cloth === '#e8e4d8' ? '#26324a' : '#f4efe0';
    g.fillStyle = ink; g.fillRect(0, h * 0.1, w, 3);
    const chars = [...d.side];
    const word = chars.length >= 4 ? chars : ['　', ...chars, '　'].slice(0, 4);
    for (let i = 0; i < 4; i++) text(g, word[i] ?? '　', (w / 4) * (i + 0.5), h * 0.57, h * 0.5, ink);
    for (let i = 1; i < 4; i++) g.clearRect((w / 4) * i - 2, h * 0.28, 4, h); // 切れ目
  }, { cut: true });

  const enamel = (d) => sign(`enamel-${d.ad.join('')}`, 0.62, 0.9, (g, w, h) => {
    g.fillStyle = d.adColor; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f4ecd6'; g.lineWidth = 14; g.strokeRect(24, 24, w - 48, h - 48);
    d.ad.forEach((line, i) => text(g, line, w / 2, h * (0.33 + i * 0.34), Math.min(h * 0.24, (w * 0.82) / line.length), '#fbf5e2'));
    age(g, w, h, d.ad[0].length * 11 + d.ad[1].length, 2.4);
  });

  const aboard = (d) => sign(`aboard-${d.menu}`, 0.55, 0.8, (g, w, h) => {
    g.fillStyle = '#1f2c26'; g.fillRect(0, 0, w, h);
    text(g, 'いらっしゃいませ', w / 2, h * 0.13, w * 0.1, '#f7e48a');
    const [a, b] = d.menu.includes(' ') ? d.menu.split(' ') : [d.menu, ''];
    text(g, a, w / 2, h * 0.42, Math.min(h * 0.14, (w * 0.9) / a.length), '#fff');
    if (b) text(g, b, w / 2, h * 0.6, w * 0.17, '#ff9a8a');
    mark(g, d.mark, w / 2, h * 0.8, w * 0.11, '#9ad8c0');
  });

  // 紙のポスター。上の絵、大きな文字、値段
  const POSTERS = {
    liquor: [['ビール', 'よく冷えてます', '#d9a018', 'sake'], ['梅酒', '自家製 仕込み中', '#7a2a5a', 'sake']],
    barber: [['流行の髪型', 'ご相談ください', '#2a5a90', 'scissors'], ['ひげそり', '蒸しタオル', '#3a7a62', 'scissors']],
    diner: [['中華そば', '自慢の味 550円', '#b02a1c', 'bowl'], ['かき氷', 'はじめました', '#1f78b8', 'candy']],
    stationery: [['えんぴつ', '1ダース 480円', '#2c6e3a', 'pencil'], ['夏休み', '工作の材料', '#c2641c', 'pencil']],
    candy: [['ラムネ', '冷えてます', '#1f78b8', 'candy'], ['花火', 'あります', '#a8243a', 'candy']],
    electric: [['扇風機', '夏の大売出し', '#14808a', 'bulb'], ['テレビ', '月々の分割OK', '#3a4a90', 'bulb']],
  };
  const poster = ([title, note, color, icon]) => sign(`poster-${title}`, 0.55, 0.72, (g, w, h) => {
    g.fillStyle = '#f4ecd4'; g.fillRect(0, 0, w, h);
    g.fillStyle = color; g.fillRect(20, 20, w - 40, h * 0.55);
    g.fillStyle = 'rgba(255,255,255,.18)';
    for (let i = 0; i < 16; i += 2) { g.beginPath(); g.moveTo(w / 2, h * 0.3); g.arc(w / 2, h * 0.3, h * 0.25, (i * Math.PI) / 8, ((i + 1) * Math.PI) / 8); g.fill(); }
    mark(g, icon, w / 2, h * 0.3, w * 0.24, '#fdf8e8');
    text(g, title, w / 2, h * 0.7, Math.min(h * 0.17, (w * 0.88) / title.length), color);
    text(g, note, w / 2, h * 0.87, Math.min(h * 0.08, (w * 0.88) / note.length), '#2a2018');
    g.fillStyle = 'rgba(200,190,150,.8)';
    for (const x of [6, w - 66]) g.fillRect(x, 4, 60, 26); // テープ
    age(g, w, h, title.length + note.length, 0.2);
  });

  const mat = () => sign('doormat', 1.6, 0.7, (g, w, h) => {
    g.fillStyle = '#4a5a3a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2c3422'; g.lineWidth = 18; g.strokeRect(9, 9, w - 18, h - 18);
    text(g, 'いらっしゃいませ', w / 2, h / 2, h * 0.24, '#d8d0b0');
    age(g, w, h, 5, 0);
  }, { glow: 0.04, night: 0.2 });

  // 外まわり。(x, z) は店の中心
  function outside(x, z, turn, name, kind) {
    const d = DESIGN[kind];
    at(x, z, turn);
    // 大看板: 厚みと枠、上の屋根、看板を照らす明かり
    box(6.56, 1.24, 0.08, M.dark, 0, 3.95, 3.05);
    plane(6.4, 1.1, fascia(name, kind, d), 0, 3.95, 3.096);
    box(6.8, 0.06, 0.3, M.rust, 0, 4.62, 3.18, 0.25);
    for (const px of [-2, 0, 2]) {
      cyl(0.016, 0.016, 0.34, M.black, px, 4.72, 3.26, HALF, 0, 0, 6);
      cyl(0.03, 0.11, 0.1, M.black, px, 4.68, 3.44, 0.5, 0, 0, 12);
      cyl(0.05, 0.05, 0.02, M.glow, px, 4.63, 3.415, 0.5, 0, 0, 10);
    }
    // 道を歩く人から見える袖看板
    box(0.14, 1.58, 0.63, M.metal, 4.12, 3.85, 3.42);
    for (const y of [3.2, 4.5]) box(0.06, 0.05, 0.3, M.metal, 4.0, y, 3.05);
    for (const s of [-1, 1]) plane(0.55, 1.5, sleeve(name, d), 4.12 + s * 0.073, 3.85, 3.42, 0, s * HALF, 0);
    // ホーロー看板
    plane(0.62, 0.9, enamel(d), -3.3, 1.55, 3.012);
    if (kind !== 'barber') plane(0.62, 0.9, enamel(DESIGN.closed), 3.3, 1.55, 3.012);
    if (d.cloth) {
      cyl(0.018, 0.018, 2.5, M.wood, 0, 2.3, 3.06, 0, 0, HALF, 6);
      kit.hang(2.4, 0.5, noren(d), 0, 2.04, 3.08);
      plane(1.6, 0.7, mat(), 0, 0.056, 2.35, -HALF, 0, 0);
    }
    if (d.menu) {
      for (const s of [-1, 1]) {
        box(0.62, 0.9, 0.035, M.wood, -1.55, 0.5, 4.25 + s * 0.14, -s * 0.28);
        plane(0.55, 0.8, aboard(d), -1.55, 0.5, 4.25 + s * 0.163, -s * 0.28, s > 0 ? 0 : Math.PI, 0);
      }
      const p = world(-1.55, 4.25);
      obstacles.push({ x: p.x, z: p.z, r: 0.3 });
    }
  }

  // 店の中。基準は店の中心
  function inside(kind) {
    const [a, b] = POSTERS[kind];
    if (kind === 'diner') {
      plane(0.7, 0.92, poster(a), -2.15, 1.85, -2.735);
      plane(0.55, 0.72, poster(b), 3.505, 1.75, -0.6, 0, -HALF, 0);
    } else {
      const [y, w, h] = kind === 'barber' ? [2.12, 0.55, 0.72] : [2.37, 0.42, 0.55]; // 棚や天井にかからない大きさ
      plane(w, h, poster(a), -2.55, y, -2.735);
      plane(w, h, poster(b), 1.35, y, -2.735);
    }
  }

  return { outside, inside };
}
