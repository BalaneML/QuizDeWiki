# QuizDeWiki

## 動かし方

Node.js 22.19 以上が必要。

```sh
npm install        # 最初の1回だけ
npm run dev        # http://localhost:8787 を開く
npm test           # テスト
npm run typecheck  # 型の検査
```

`npm run dev` は、画面を書き出してからサーバーを起動する。画面のコードを変えたら、もう一度実行する。

## 公開

`https://quiz.balaneml.com` に公開する。効果音は git に無いので、効果音を置いた環境で実行する。push しただけでは公開されない。

```sh
npm run deploy     # 画面を書き出してから、Cloudflare に公開する
```

問題が起きたら、`backend/` で `npx wrangler rollback` を実行すると前の版に戻せる。

## 効果音

音のファイルは git に入れていない。配布元から取り、次の名前で `frontend/public/sounds/` に置く。無い音は鳴らないだけで、ほかの機能は動く。

| ファイル | 鳴るとき | 元のファイル | 配布元 |
| --- | --- | --- | --- |
| `buzz.mp3` | 早押しボタンを押した（本人の端末だけ） | `chaim1.mp3` を1.5倍速にしたもの | [効果音ファクトリー](https://se-factory.net/) |
| `correct.mp3` | ○ | `クイズ正解1.mp3` | [効果音ラボ](https://soundeffect-lab.info/) |
| `wrong.mp3` | × | `クイズ不正解1.mp3` | [効果音ラボ](https://soundeffect-lab.info/) |
| `local/faaah.mp3` | おもしろボタン（出題者の端末だけ） | `faaah.mp3` | [Myinstants](https://www.myinstants.com/ja/instant/faaah-63455/) |
| `local/boom.mp3` | おもしろボタン（出題者の端末だけ） | `vine-boom.mp3` | [Myinstants](https://www.myinstants.com/ja/instant/vine-boom-sound-70972/) |

- `buzz.mp3` は `ffmpeg -i chaim1.mp3 -af atempo=1.5 -b:a 128k buzz.mp3` で作る（音の高さは変わらない）。
- `local/` の音は利用の許可を確かめられていないので、`frontend/public/.assetsignore` で公開版から除いている。`npm run dev` のときだけ鳴り、公開版にはおもしろボタンも出ない。
