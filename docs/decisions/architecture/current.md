# 現在有効な技術判断

- [AD-0001 ローカルの SQLite から同じ運営状況を返す](records/AD-0001-local-snapshot.md) — Next.js をループバックで起動し、手動で登録した値を画面と読み取り API が共有する。

- [AD-0002 公開トップの到達確認は手動のみ](records/AD-0002-manual-reachability.md) — 定期実行は廃止し、ボタン操作時に限り公開トップの確認結果を保存する。

- [AD-0003 製品の起動はポータル内の明示操作に限定](records/AD-0003-local-product-launch.md) — 稼働中の製品を識別し、未起動の際は起動画面に案内する。

- [AD-0004 運用の記録は詳細画面から手動入力](records/AD-0004-manual-operations-records.md) — 根拠付きのメモと指標を同じ SQLite に保存する。

- [AD-0005 ローカル状態の確認は手動操作のみ](records/AD-0005-manual-local-status.md) — 初期表示・定期・フォーカス復帰での確認を廃止し、更新ボタンと明示的なローカル操作に限定する。

- [AD-0006 Neonの集計専用ビューから店舗KPIを手動取得](records/AD-0006-neon-aggregate-kpis.md) — 管理接続を保存せず、2件の件数だけを読める専用接続を使う
