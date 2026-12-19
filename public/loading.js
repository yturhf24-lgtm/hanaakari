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
  // 原因が分かるように、エラーの中身を小さく出す(写真を撮って送ってもらえるように)
  if (!document.getElementById('why')) {
    const why = document.createElement('div');
    why.id = 'why';
    const where = String(error?.stack || '').split('\n').find((l) => /\.js/.test(l)) || '';
    why.textContent = `${error?.name || 'Error'}: ${error?.message || error}  ${where.replace(/^.*\//, '').replace(/[()]/g, '').trim()}  [${navigator.userAgent.match(/(iPad|iPhone|Mac|Android|Windows)[^;)]*/)?.[0] || ''}]`;
    // 3D(WebGL)が使えないとき: iPhone・iPad のロックダウンモードでよく起きる。直し方を出す
    if (/WebGL/i.test(String(error?.message || error))) {
      button.textContent = 'この端末では3Dが使えません';
      const apple = /iPad|iPhone|Macintosh/.test(navigator.userAgent);
      why.textContent = apple
        ? 'ロックダウンモードがオンだと、3Dの絵(WebGL)が使えません。Safariのアドレスの左の「ぁあ」→「Webサイトの設定」で、このサイトだけロックダウンモードをオフにすると遊べます。'
        : 'ブラウザで3Dの絵(WebGL)がオフになっています。ブラウザの設定で「ハードウェアアクセラレーション」をオンにするか、別のブラウザで開いてください。';
      why.style.fontSize = '14px';
      button.onclick = () => location.reload();
    }
    why.style.cssText = 'margin-top:10px;font-size:12px;line-height:1.4;color:#ffd7cf;word-break:break-all;max-width:90vw;user-select:text;-webkit-user-select:text';
    button.insertAdjacentElement('afterend', why);
  }
}
