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

## 効果音

音のファイルは git に入れていない。配布元から取り、次の名前で `frontend/public/sounds/` に置く。無い音は鳴らないだけで、ほかの機能は動く。

| ファイル | 鳴るとき | 元のファイル | 配布元 |
| --- | --- | --- | --- |
| `buzz.mp3` | 早押しボタンを押した（本人の端末だけ） | `Quiz-Button02-1(Multi).mp3` | [OtoLogic](https://otologic.jp/) |
| `correct.mp3` | ○ | `クイズ正解1.mp3` | [効果音ラボ](https://soundeffect-lab.info/) |
| `wrong.mp3` | × | `Quiz-Buzzer02-5(Multi).mp3` | [OtoLogic](https://otologic.jp/) |
