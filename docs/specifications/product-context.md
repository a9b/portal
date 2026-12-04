# プロダクトの運営状況

一覧に対象プロダクト、リンク、先頭2件の確認事項、死活観測と主要指標を表示する。各詳細ページでは確認事項の全件、直近の状況、判断と経緯も読める。メモは取得日時の降順。初期状態は製品名、アイコン、確認済みリンクを表示する。SQLite の手動リンク設定を優先する。空欄のリンクは「未設定」、確認事項・メモは「未登録」、観測は「未取得」と表示する。

## 画面の表示優先度

一覧では製品名、主要リンク、死活観測、主要指標、確認事項を確認できる。詳細では運用状況を先に置き、関連リンクと運用の記録を後にまとめる。操作に必要な状態と値は常時表示する。記入例、リンクの条件、出典・取得時刻の詳細は、対応する「？」からキーボードやタップで開ける。狭い画面では1列に切り替え、メモの改行を保持する。

## 手動取り込み

1ファイルが1プロダクトに対する1回の更新になる。UTF-8 の JSON を CLI に指定する。全項目の検証が通った場合のみトランザクションを確定する。書式は[架空の入力例](../../examples/waitin.sample.json)を参照。

| 項目 | 取り込み時の意味 |
| --- | --- |
| `product` | 必須。台帳の `waitin` または `menute` |
| `links` | `production` と `admin` から変更するキーを指定。URL を登録、`null` で解除。HTTP(S) で、ユーザー名、パスワード、クエリ、フラグメントを含まないこと |
| `notes` | このプロダクトのメモをまとめて置換する。`[]` で消去。各メモは `kind`（`check` 確認事項、`update` 直近の状況、`decision` 判断と経緯）、`text`、`observedAt`、`source` を持つ |
| `observations` | `kind` と `key` の組ごとに直近の値を更新。古い日付を後から取り込んでも現在値を巻き戻さない。同じ日時の再取り込みは訂正として置換する |

`product` に加えて更新対象を1項目以上指定する。省略した項目と他プロダクトの値は維持する。`observedAt` は実際の取得時刻を UTC（`YYYY-MM-DDTHH:mm:ssZ` またはミリ秒3桁付き）で指定し、未来の日付を拒否する。`source` は確認した根拠の記述または原本への参照。画面では JST、JSON では UTC で時刻を示す。

観測には `kind`、固定キー `key`、人間向け名称 `label`、実測値 `value`、`observedAt`、`source`、鮮度の有効時間 `freshForMinutes`（1〜525600分）が必須。死活観測 `health` は `up / down / degraded / unknown`、指標 `metric` は有限の数値と任意の単位 `unit` を扱う。一つのサイトの死活から、別機能の稼働は推定しない。観測ごとの有効時間を過ぎると値と根拠を残し「古い値」と表示する。画面の再読み込みと API の各取得時に再判定する。

## AI 向け読み取り

`GET /api/context` は両プロダクトの同一スナップショットを返す。ルートに `schemaVersion`、表示時の `generatedAt`、`products` がある。`generatedAt` と各値の取得日時を区別する。各プロダクトには `id / name / links / notes / health / metric` を含む。観測グループは `availability: missing` と空配列、または `availability: observed` と個々の観測を持つ。各観測の `freshness` は `fresh` または `stale`、`expiresAt` は期限。未知の値をゼロや正常として補完しない。メモがない場合も「確認事項が存在しない」と判断しない。

提供範囲と判断理由は[技術判断 AD-0001](../decisions/architecture/records/AD-0001-local-snapshot.md)を参照。

## 公開トップの到達確認
「今すぐ到達確認」を押したときだけ、台帳に固定した対象製品の本番トップへ HEAD を1回送り、リダイレクトを追跡せず 2xx・3xx を到達として記録する。HTTP エラーや端末のネットワーク障害も到達確認失敗となる。業務機能の正常性や障害原因は判定しない。同一オリジンの POST のみ受け付け、対象 URL を入力やインポートで変更できない。SQLite の専用テーブル portal_reachability に製品別の最新結果を保存し、30分で古い値とする。画面と API は同じ観測結果を読む。サービスや SNS の共通入口は個別アカウントの存在を示さない。

指標の手動取り込みでは definition（定義）と period（対象期間）を任意の文字列で指定できる。旧データに項目がない場合は未登録と表示する。
リンク・アイコンの根拠は各製品の Git origin、public/favicon-48x48.png、Waitin の docs/operations/domain-setup.md・deployment.md・preview-access.md・Vercel 運用資料、menute の docs/operations/setup.md・stripe.md・deployment.md。SNS 入力例は公式アカウントに採用していない。
