// 読み込み中に画面を固めないための道具。進み具合も見せる
const button = document.getElementById('go');
let last = performance.now();

export const progress = (percent) => { button.textContent = `村を作っています… ${Math.round(percent)}%`; };

// 長く続けて働いていたら、いったん画面に手をゆずる
export async function breathe(percent) {
  if (percent !== undefined) progress(percent);
  if (performance.now() - last < 40) return;
  await new Promise((done) => setTimeout(done));
  last = performance.now();
}

// 待ちすぎない。時間切れでも先へ進む
export const within = (seconds, promise) => Promise.race([promise, new Promise((done) => setTimeout(done, seconds * 1000))]);

// 途中で失敗したら、押して読み直せるようにする
export function failed(error) {
  console.error('村を作れませんでした', error);
  button.textContent = '読み込めませんでした。もう一度';
  button.disabled = false;
  button.type = 'button';
  button.onclick = () => location.reload();
}
