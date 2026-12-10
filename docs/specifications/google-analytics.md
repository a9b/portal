# Google の分析集計

一覧または製品詳細の「分析を取得」を押したときだけ、Google Analytics Data API と Search Console API に読み取りリクエストを行う。定期実行やページを開いたときの取得はしない。アプリへの計測タグ追加や設定変更は行わない。集計は事業の主要指標とは別に一覧の分析サマリと詳細の「分析」に表示し、AI 向け `/api/context` では `metric.items[].sourceService` で区別する。

| 出典 | 取得する値 | 対象 |
| --- | --- | --- |
| GA4 | アクティブユーザー・セッション | プロパティ全体。Waitin はマーケページ、menute は公開ページとメニュー、Kids-SKi は本番サイト |
| Search Console | クリック・表示 | ドメインプロパティ単位の Google ウェブ検索。確定データのみ |

対象は米国太平洋時間の当日を起点に10日前から4日前までの7日間（両端を含む）。GA4 は同じ日付範囲をプロパティのタイムゾーンで集計する。画面には期間・定義・出典・取得日時を出す。権限エラー、通信エラー、データなし、GA4 のしきい値/サンプリングによる制限は別状態とし、成功したサービスだけを保存する。既存値は失敗時に消さず、取得時刻から24時間で「古い値」とする。空の応答をゼロに置き換えない。

GA4 は Waitin `544147674`、menute `567287417`、Kids-SKi `469571763` の数値プロパティ ID を台帳で固定する。menute の計測用測定 ID `G-4TJG78BZG9` は読み取り API に使わない。Search Console は `sc-domain:waitin.app`、`sc-domain:menute.app`、`sc-domain:gala-kidsschool.com`。製品IDからドメインを推定せず、台帳のプロパティを参照する。Kids-SKiのGA4は移管済みの既存プロパティを使い、準備用プロパティや測定IDを読み取りAPIには使わない。原本は[Kids-SKiの移管記録](../../../kids-ski/docs/work-log/2026-12-09-ga4-property-transfer.md)と[Search Console登録記録](../../../kids-ski/docs/work-log/2026-12-10-search-console-registration.md)。

## 読み取り認証

現行の認証プロジェクトは Google Cloud `menute`（`392517809221`）。ポータル専用のデスクトップ OAuth クライアントを使い、既存の製品ログイン用クライアントは変更しない。両製品の読み取りは2026-12-04に確認済み。

1. [Google Cloud コンソール](https://console.cloud.google.com/)の使用するプロジェクトで **Google Analytics Data API** と **Google Search Console API** を有効にする。OAuth 同意画面を構成し、必要なら使用するGoogleアカウントをテストユーザーに入れる。
2. OAuth クライアントの種類を **デスクトップ アプリ** にして作成し、JSON を Mac のリポジトリ外に保存する。実際の Google アカウントには対象プロパティの閲覧権限が必要。
3. ポータルのフォルダで `npm run google:connect -- /absolute/path/to/client_secret.json` を実行し、表示された URL をブラウザで開いて同意する。求める権限は `analytics.readonly` と `webmasters.readonly` のみ。ターミナルに保存完了が出たら一覧または製品詳細の「分析を取得」を押す。
4. 認証は Mac の `~/Library/Application Support/9ualia/portal/google-oauth.json` に保存する。Google に再同意を求められた場合は同じコマンドを再実行する。認証ファイルとクライアント JSON は共有・コミットしない。

参照：[デスクトップ OAuth](https://developers.google.com/identity/protocols/oauth2/native-app)・[GA4 Data API](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/runReport)・[Search Console API](https://developers.google.com/webmaster-tools/v1/searchanalytics/query)
