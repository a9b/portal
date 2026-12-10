# クオリア 運営ポータル

Waitin と menute の確認事項・運営メモ・死活観測・主要指標を、手元のブラウザと AI から参照する。

## 起動

Mac または Linux、Node.js 24.x、npm を使用する。プロジェクトのルートで実行する。

```sh
npm ci  # 初回または依存関係を変更したときのみ
npm start
```

ブラウザで <http://127.0.0.1:3100/> を開く。作業を終えたら Ctrl-C で終了する。`npm start` と `npm run dev` は同じ開発モード。画面・スタイルの変更は保存すると開いているブラウザに反映される。API の変更は次のリクエストに反映される。起動処理 `server.mjs` や環境変数を変更した場合は再起動する。

ビルド済みの動作を確認するときだけ `npm run build` のあとに `npm run start:production` を使う。ポートは `PORT` で指定できる。通常の起動コマンドはループバックに固定している。ポート転送・トンネル・リバースプロキシや共有ホストでは使用しない。

初回は製品別の公開リンクとアイコンを表示する。登録した値はローカル SQLite に保存される。Mac の標準保存先は `~/Library/Application Support/9ualia/portal/portal.sqlite`。Dropbox 配下に DB を作らずにソースを管理できる。Linux では `$XDG_DATA_HOME/9ualia/portal/portal.sqlite`（未設定時は `~/.local/share` 配下）。`PORTAL_DB` で保存先を明示する場合、起動と取り込みに同じ**絶対パス**を渡す。

## 登録と参照

日々の確認事項・運用メモと主要指標は製品詳細から記録できる。公開トップの到達履歴も詳細から参照する。Google の集計は [読み取り認証を設定](docs/specifications/google-analytics.md) してから詳細の「分析を取得」を押す。

一括登録する URL・出典・値はローカル JSON に記入し、`npm run import -- /absolute/path/to/product.json` で登録する。ファイル形式と更新対象は[現在仕様](docs/specifications/product-context.md)を参照。リンク登録や観測の表示を試す場合は、架空データ用の一時 DB を使う。

```sh
export PORTAL_DB="$(mktemp -d)/sample.sqlite"
npm run import -- examples/waitin.sample.json
npm start
```

上のシェルでは一時 DB の指定が続く。終了後に `unset PORTAL_DB` で通常の保存先に戻す。個人の入力 JSON はリポジトリ外で管理する。トークン、パスワード、個人情報は入力しない。

同じ端末の AI クライアントは `GET http://127.0.0.1:3100/api/context` を参照できる。例として `curl --noproxy '*' http://127.0.0.1:3100/api/context` で表示する。

## 店舗KPIの取得

トップと製品詳細の「主要指標を取得」で、Neon本番の店舗数・課金店舗数を取得する。初回だけ集計専用接続の設定が必要。[設定方法と権限](docs/specifications/neon-kpis.md)を確認し、承認された初回設定として `npm run kpis:connect -- --provision` を実行する。

## 開発者検証

```sh
npm test
npm run build
node tests/entry.smoke.mjs
node tests/entry.smoke.mjs --dev
node tests/local-launch.smoke.mjs
```

スモークテストはテスト専用 DB とループバックの一時ポートで通常の起動コマンドを実行し、終了時に片付ける。[文書体系](docs/README.md) · [技術判断](docs/decisions/architecture/current.md) · [受け入れと引き継ぎ](docs/milestones/current/M-0001-private-portal.md)

## 公開トップの到達確認
ポータルの既定ポートは3100。製品側の開発サーバーで使用する3000とは分ける。

一覧または製品詳細の「今すぐ到達確認」で、対象製品の公開トップへ一度だけ接続する。定期実行はしない。最新結果は「死活観測」と `GET /api/context` に表示される。以前の定期タスク `app.9ualia.portal.reachability` は停止済み。
