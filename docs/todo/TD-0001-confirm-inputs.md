---
id: TD-0001
status: open
discovered_from: M-0001
---

# 本番リンクと観測項目の原本を確認する

## 残る確認
- menute は 12/4 の GA4 日次データを確認済み。Search Console は同日の速報あり・確定未反映。7日間の集計とは分け、運用時に確定データを確認する。
- 店舗KPIの手動取得機能を実装。Neon本番の集計専用ロール・ビューの初回設定と、最新値の実取得は未完了。自動承認レビューが管理接続の一時取得を拒否したため、初回設定の明示的な承認待ち。既存の管理接続をポータルに保存しない。[設定手順](../specifications/neon-kpis.md)・[実装状況](../milestones/current/M-0002-neon-kpis.md)を参照。
- Waitin の Cloudflare ゾーン直リンク、menute の Resend の利用・個別リンクは未確認。根拠がないものは共通入口のまま。
