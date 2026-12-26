# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

QuizDeWiki は Wikipedia を使ったクイズのゲーム。今あるのは、出題者が口頭で問題を読み、回答者がスマホで早押しする機能だけ。問題文のデータは持たない。
コメント、テスト名、画面の文言、文書は日本語で書く。

## 役割

あなたは、この小さなゲームを少人数で育てる開発者として働く。

- 動く最小の変更を選ぶ。頼まれていない機能、抽象化、依存の追加はしない。
- 早押しの判定の正しさは、見た目や書きやすさより優先する。
- 仕様が2通りに読め、どちらかで作るものが変わるときは、作る前に聞く。

## コマンド

Node.js 22.19 以上。すべてリポジトリの直下で実行する（npm workspaces: `frontend`, `backend`）。

```sh
npm install
npm run dev        # 画面を frontend/out/ に書き出してから、wrangler dev を http://localhost:8787 で起動
npm test           # backend のテスト（Vitest）。frontend にテストは無い
npm run typecheck  # 両方の型の検査

npm test -w backend -- src/room.test.ts         # 1ファイルだけ
npm test -w backend -- -t "後から入った人"      # 名前で絞る（-w backend を省くと -t が渡らず失敗する）
```

- `npm run dev` は画面の変更を監視しない。`frontend/` を変えたら実行し直す。
- `backend/wrangler.jsonc` を変えたら `npm run typecheck` を実行する。git に入れない `backend/worker-configuration.d.ts`（`Env` の型）がここで作り直される。
- 公開は `npm run deploy`。公開版から除く音は `frontend/public/.assetsignore` に書く。`npm run dev` はこれを `out/` から消すので、`dev` のあとに書き出し直さず `wrangler deploy` を直接実行しない。
- リンターは無い。

## 構成

1つの Cloudflare Worker が画面と通信の両方を受け持つ。`/api/*` だけが `backend/src/index.ts` に届き、それ以外は Next.js が静的に書き出した `frontend/out/` のファイルを返す。静的書き出し（`output: "export"`）なので、Next.js のサーバー側の機能は使えない。部屋の番号を動的ルートではなく `/room?id=xxxxxx` で渡しているのもこのため。

機能は2つ。`lobby` は名簿・Host・出題者・段階（`waiting` → `assigning` ⇄ `playing`）、`quiz` は解答権・判定・得点・設定を受け持つ。

通信の流れ：

1. 部屋を作る人は `POST /api/rooms/<id>`（本文は部屋の名前）で部屋を作る。最初に入った人が Host になる。
2. `frontend/lib/socket.ts` が `/api/rooms/<id>/ws?playerId=&name=` に WebSocket でつなぐ。切れたら1秒おきにつなぎ直す。
3. `index.ts` がパスを検査し、部屋の番号を名前にした Durable Object `Room`（`backend/src/room.ts`）へ渡す。1部屋に1つなので、同時に押されても1つずつ順に処理される。
4. `Room` は役割と段階を確かめてから、届いたメッセージを `features/lobby/lobby.ts` か `features/quiz/quiz.ts` の純粋関数に渡し、状態が変わったときだけ保存して全員に送る。
5. 画面（`frontend/app/room/useRoom.ts`）は届いた状態をそのまま表示する。差分ではなく状態の全体が届くので、途中参加やつなぎ直しに特別な処理は要らない。
6. 部屋が無いか終了したときは `closed` が届き、画面はつなぎ直しをやめる。

崩してはいけない前提：

- 規則の関数は、何も変わらないときに**同じオブジェクト**を返す。`Room` は `===` で比べて保存と通知を省くので、コピーを返すと余計な通知が飛ぶ。
- `Room` は `await` の前に `this.state` を書き換える。判定と書き換えの間に、別の人の「押した」が入り込む余地を作らないため。
- `Room` は休止（WebSocket Hibernation）でメモリを失う。残す状態は `ctx.storage` に、接続ごとの情報は `serializeAttachment` に置き、フィールドだけに持たない。
- 「押した」と判定のメッセージには、画面に出ている番号 `turn` を付ける。`turn` は判定・取り消し・やり直し・再開のたびに必ず増えるので、遅れて届いた「押した」や二重の判定は番号の違いで捨てられる。表示用の問題番号 `round` は、×では変わらず、取り消すと戻るので、この用途に使えない。
- つながっている人（`connectedIds`）は保存せず、`ctx.getWebSockets()` から毎回作る。

部屋の番号（英小文字と数字の6字）と名前（20字まで）の検査は frontend と backend の両方にあるので、変えるときはそろえる。

## 規則

`docs/file_rule.md` の要点。`docs/` は git に入っていないので、手元に無いことがある。

- 機能ごとにフォルダを分け、名前を `frontend/features/`、`backend/src/features/`、`shared/` でそろえる。
- ある機能から別の機能の中身を直接使わない。つなぐのは `backend/src/room.ts` と `frontend/app/` だけ。
- 解答権や得点など、勝敗に関わる判定は backend だけで行う。
- `backend/src/features/` の規則のファイルに通信や保存の処理を書かない。`shared/` には型だけを置く。
- テストは対象のファイルの隣に置く。
- いつか使うかもしれないファイルは作らない。`lib/` に移すのは、2つ以上の機能で使うものだけ。

機能を足す順序（例：`question`）：`shared/question.ts` に型 → `backend/src/features/question/` に規則とテスト → `frontend/features/question/` に表示 → `room.ts` に振り分け、`frontend/app/room/page.tsx` に表示を足す。

技術は Cloudflare の無料枠に収まるものだけを使い、必要になってから足す（`docs/texh_stack.md`）。

## 品質の求め方

アプリの性能や品質は、最初から求めすぎない。頼まれていない最適化や作り込みはせず、QA（テスト、動作確認、性能の測定など）はその時々の必要に応じて行う。

## 注意

`.gitignore` は Python のひな形が元なので、`lib/`、`build/`、`dist/`、`var/` などが無視される。例外は `frontend/lib/` だけ。`backend/src/lib/` などを作るときは、同じように `!` の行を足す。
