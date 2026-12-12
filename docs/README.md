# Purpose

`docs/` は、コードだけでは表現できないプロジェクトの知識を管理する場所である

目的は、人間とAIの双方が次の両方向へ辿れる状態を維持することである

- 実装 → 技術判断 → 仕様 → 事業判断
- 事業判断 → 仕様 → 技術判断 → 実装 → 結果 → 学び

ドキュメントを増やすこと、ファイルを整理すること自体は目的ではない

## 運営ポータルの入口

- ポータルの提案・実装・レビューを始める前に、必ず[ポータルの目的と設計原則](strategy/portal-purpose.md)を確認する。すべての変更の判断基準とする
- 新しいプロダクトを追加するときは[製品追加チェックリスト](specifications/product-onboarding.md)を最初に確認する
- 現行の振る舞いは[運営状況の仕様](specifications/product-context.md)、判断の背景は[初版で得た学び](discovery/2026-12-04-portal-operations-learning.md)を参照する

# Principles

- **Human Readable**：人間がファイルを単体で開いて理解できる形で書く。AI専用のデータ構造にしない
- **Single Source of Truth**：各情報の正本（Primary Source）は一つ。`current.md` や要約は正本から導出する。AIの要約・検索結果・会話は正本ではない
- **Preserve History**：Event Logは後から意味を書き換えない。「当時何を決めたか」と「現在何が有効か」を区別する
- **Search Before Load**：`docs/` 全体を読み込まない。作業を起点に探し、必要な正本だけを読む。保存単位は小さく、取得単位は大きく
- **No Silent Scope Expansion**：現在のGoalに不要な問題は直さず、Todoに残す
- **Minimum Update**：変更が必要なものだけ更新する。項目を埋めるために存在しない情報を生成しない

# Knowledge Map

プロジェクトの知識は以下に分けて置く<br>
ここが種類・置き場所・性質の唯一の定義である

- **Strategy**：目指す方向・事業とプロダクトの方針。個別機能の仕様や実装方法は置かない → `strategy/*.md`（Living）
- **Decision Criteria**：判断に使う基準 → `strategy/decision-criteria.md`（Living）
- **Discovery**：Problem・Opportunity・Evidence・Assumption・Constraint・Research・Review・Learning → `discovery/`（Mixed）
- **Specification**：現在どう振る舞うべきか。機能・ドメイン単位で置く → `specifications/`（Living）
- **Business Decision**：何を・なぜ選んだか → `decisions/business/records/`（Event Log）
- **Architecture Decision**：どう実現すると決めたか → `decisions/architecture/records/`（Event Log）
- **Current Decisions**：現在有効なDecisionの一覧 → `decisions/{business,architecture}/current.md`（Projection）
- **Milestone**：複数の作業で到達したい意味のある状態 → `milestones/current/` → 完了後 `milestones/completed/`
- **Todo**：後から独立して回収する未処理事項 → `todo/`（Living）
- **Work Log**：実際に何をしたか → `work-log/`（Event Log）
- **Reference**：外部仕様・技術メモ・実装Tips → `reference/`（参照情報）
- **Implementation**：現在どう実現されているか → コード

区別を誤りやすいもの

- **Evidence** は観測された事実、**Assumption** は未確認の前提、**Constraint** は選択肢を制限する条件。AssumptionをEvidenceとして扱わない
- **Specification** は現在仕様の正本。Decision IDを付けず、経緯を埋め込まない。理由が必要ならDecisionへ遡る
- **Reference** は従うべき仕様ではない。実装はSpecificationと一致させる

知識は厳密な階層ではなく、関係を持つグラフとして扱う<br>
一つのEvidenceが複数のDecisionを支えることも、一つのBDから複数のSpecやADが生まれることもある

## Naming

- ファイル名は小文字のkebab-case
- IDを持つものはIDを先頭に置く：`BD-0001-no-user-registration.md`
- IDは種類ごとの連番（BD / AD / M / TD）。作成順に採番し、再利用しない
- 日付はISO形式を先頭に置く：`2026-09-10-customer-interview.md`
- `final.md` `new.md` `latest.md` `old.md` など意味の曖昧な名前を使わない。例外は `current.md` のみ
- Milestoneは完了後もIDとファイル名を変えない

# Decisions

## Business Decision と Architecture Decision

- **Business Decision（BD）**：何を・なぜ実現するか。Product・Customer Value・UX・Pricing・Operation・Security Policy・Legalなど
- **Architecture Decision（AD）**：どう実現するか。Application Architecture・Data Model・Infrastructure・認証・外部連携・重要な依存など

両方を含む判断は分割し、相互参照する

```txt
BD-0012 顧客への呼び出しをリアルタイムに反映する
   ↓
AD-0008 リアルタイム同期にWebSocketを採用する
```

こうしておけば、WebSocketをSSEに変えてもBDは残る

## What Is a Decision

Decisionとは「複数の実行可能な選択肢から一つを採用し、他を捨て、以後の行動・仕様・投資を拘束するもの」である<br>
参考：[意思決定とは何か？](https://note.com/9ualia/n/n31a1a5cb9501)

話題が事業・UX・技術であることは、Decisionである理由にならない<br>
「何かを捨て、以後を拘束したか」で判定する

## Decision Test

以下を**すべて**満たす場合のみDecision Recordを作成する

1. 実在する別の選択肢が少なくとも一つあり、具体的に書ける（「やらない」も選択肢になり得る。藁人形の選択肢は作らない）
2. 採用によって失うもの・引き受けるトレードオフを書ける
3. 今回の変更以外の、将来の行動・仕様・設計を拘束する
4. 理由がコードや仕様からは読み取れず、知らずに変更すると意図を壊す

## Not a Decision

以下はDecision Recordにせず、右の置き場所に記録する

```txt
ユーザー指示による見た目・文言・配置・音・色・アイコンの変更 → Specification
数値の調整・バランス調整・パラメータ変更               → Specification（経緯はWork Log）
機能の追加そのもの（「〜できるようにする」）             → Specification
不具合修正・リファクタ・不要コード削除                   → Work Log / commit message
仮置きの値・未確定の方針                               → Todo / Assumption
試行錯誤中の案                                         → Work Log（収束してTestを満たしたらDecision化）
変えても他に波及しない技術選択（設定値・軽微なライブラリ・LP構成） → Code / Specification
```

ただし、その中に「何かを捨てる判断」が含まれる場合は、その部分だけをDecisionにする<br>
例：「CPU戦をランクに影響させない」はBD。「CPU戦ボタンの効果音」はSpecification

## Decision Rules

- **迷ったら作らない**：Specificationを更新し、作業報告で「Decision候補：〇〇（理由：〜）」とユーザーに提示する。大半の作業でDecisionは発生しない
- **ユーザーの指示はDecisionの理由にならない**：Testを満たしそうだが選択肢・トレードオフ・理由が不明なら、記録の前にユーザーへ確認する。「ユーザーの判断による」を理由欄に単独で書かない
- **「今は決めない」もDecisionになり得る**：待って得る情報、待つ間に失うもの、いつ・何が起きたら決めるか、をすべて書ける場合に限る。単なる仮置き・様子見はDecisionではない
- **Recordは書き換えない**：判断が変わったら新しいRecordを作り、旧Recordを `superseded` にする。新Recordには変更の契機（Learning / 新しいEvidence / Decision Criteriaの変更 / 根拠のない好み・方針の変更）を書く
- **`current.md` は一覧にすぎない**：現在有効なものは `current.md`、なぜ・過去は `records/` を見る
- **Milestone中の判断もBD/ADとして独立して記録する**：Milestone本文に閉じ込めない

## Decision Record Format

```txt
---
id: BD-0012
status: accepted        # accepted / superseded
superseded_by:          # 必要な場合のみ
---

# 顧客への呼び出しをリアルタイムに反映する

## 背景
なぜこの判断が必要になったか

## 選択肢
採用案と、捨てた案（最低一つ）

## 決定
何を決めたか

## 捨てたもの・トレードオフ
採用によって何を失い、何を引き受けたか

## 理由
どの判断基準で選んだか（可能ならDecision Criteriaを参照する）

## 決定者
誰が決めたか（例：ユーザー / ユーザーの承認のもとAIが提案）

## 拘束されること
以後、何をしない・何を守る必要があるか

## 期待する結果
この判断が正しければ何が観測されるか（BDでは必須。ADは検証可能な場合のみ）

## 見直し
いつ・何を見て正否を確かめるか（日付または条件）
観測手段がなければ「観測手段なし」と書き、Todo化を検討する
```

必要な場合のみ追加する：Evidence / Assumption / Constraint / Consequences / Related Decisions / Related Specifications

# Learning Loop

学びとは、期待と結果の差から得られ、次の判断を変える理解である<br>
次の判断を何も変えない理解はLearningではない

```txt
Decision（期待する結果）→ Outcome（観測された結果）→ Learning（差と解釈）
  → Decision Criteria / Assumption / Strategy / Decision の更新
```

## Output と Outcome

- **Output**：作ったもの・動いたこと（テスト通過・リリース・検証完了）→ MilestoneのOutput欄に書く
- **Outcome**：判断が狙った変化が実際に起きたか（利用・行動・数字・問い合わせ）→ Decision Reviewに書く

OutputをOutcomeとして書かない

## Decision Review

AIは作業開始時に、見直し日を過ぎた、またはReconsider Whenの条件が成立したDecisionを確認し、ユーザーへ提示する<br>
ユーザーに「Decision Reviewをして」と頼まれた場合も同じ手順で行う

Reviewは `discovery/YYYY-MM-DD-review-*.md` に記録し、対象Decisionから参照できるようにする

- 期待した結果
- 観測された結果（Evidence）
- 差とその解釈（Learning）
- 判断を維持するか・変えるか（変えるなら新しいDecisionを作る）

## Decision Criteria

`strategy/decision-criteria.md` に、プロジェクトで繰り返し使う判断基準を置く

```txt
方式を選ぶときは、原価よりも「失敗がどこで起きるか」と「後からの変えやすさ」を優先する
支払われていない期間に有料機能を提供しない
```

Learningが基準を変える場合は、ユーザーの承認を得て更新し、根拠のLearningへリンクする

## Learning Format

```txt
## 学び
何が分かったか

## 根拠
どのOutcome / Evidenceから分かったか

## 変えるもの（必須）
Decision Criteria / Assumption / Strategy / 既存Decision のどれを更新するか
```

変えるものがない理解は、Learningではなく `reference/` か Work Log に置く

# Milestones

Milestoneは「複数の作業を通じて到達したい、意味のある状態」である。TODO一覧ではない<br>
また、AIが今作業しているものではなく、プロジェクトとして追跡する到達目標である。複数が同時に進行してよい

**作成する**：中〜大規模の機能、複数領域にまたがる変更、一度で終わらない変更、途中で複数のDecisionが生まれそうな変更、意味のある完了条件を書ける変更<br>
**作成しない**：単純なバグ修正や局所的な変更

```txt
# Customer Call

## Goal
到達したい状態

## Context
なぜ必要か

## Completion Criteria
何が成立すれば完了か

## Increments
意味のある途中状態

## Current State
現在どこまで到達しているか

## Output
完了時に作られたもの・動いたこと（Outcomeではない）

## Learning
判断に関わる学びがある場合のみ（Learning Format）

## Remaining
完了時に残った課題
```

**Increments**は技術タスク（DBを作る・APIを書く）ではなく、価値・検証・学習のいずれかが得られる途中状態（最小構成で使える → 外部サービスとつながって使える → 本番条件で使える）で書く

**作業の切り替え**：Milestone Aの途中でBを指示されたら、AのCurrent Stateを保存し、Bを独立したMilestoneとして作る。Aを完了扱いにしたり、BをAに埋め込んだりしない

**完了時**

1. Outputを記録する
2. 判断に関わるLearningがあればLearning Formatで記録し、変えるものを更新する
3. RemainingのTodo化を検討する
4. 関連するSpecificationを現在の状態へ更新する
5. Current Decisionsとの整合を確認する
6. `milestones/completed/` へ移動する

# Todo

Todoは「現在の作業から切り離しても、後から独立して回収すべき未処理事項」である<br>
Milestone内の細かい実装タスクには使わない

作業中に別の問題を見つけたら、まず「現在のGoal達成に必要か」を判断する。必要なら今の作業に含め、不要ならTodoに残して作業を続ける

```txt
---
id: TD-0042
discovered_from: M-0012
---

# モバイル幅でログイン画面が崩れる

## Observation
375px幅でログインフォームが画面外にはみ出す

## Context
M-0012の確認中に発見した。Milestoneの達成には影響しないため別作業として残す
```

解決方法が決まっていなければ、AIが勝手に確定しない<br>
Todoを実行するときは規模を判定し、小さければそのまま実行し、中規模以上ならMilestoneへ昇格して関係を記録する

## Todoを閉じる

処理したTodoはファイルごと削除する。`todo/` には未処理のものだけを置き、statusを変えて残さない。IDは再利用しない<br>
過去のTodoはバージョン管理の履歴で追う（例：`git log --diff-filter=D -- docs/todo/`）

削除する前に、後から価値のある結果を正本へ移す

1. 処理の過程でDecision Testを満たす判断があれば、Decisionとして記録する（Todoは付箋であり、Decisionの保存場所ではない）
2. 確認した設定値や判明した制約は、それを使う側のSpecificationまたはOperationへ書く
3. 他の文書がこのTodoを参照していれば、リンクを向け直すか外す

# Work Flow

## Before Working

1. `docs/README.md` を確認する
2. 作業対象に関係するSpecificationを探す
3. 関係するCurrent Decisionsを確認し、理由が必要ならRecordまで遡る
4. 関係するCurrent Milestoneを探す（中規模以上の作業ならMilestoneを作成・更新する）
5. 見直し日を過ぎた、またはReconsider Whenが成立したDecisionがあればユーザーへ提示する
6. 必要な範囲でDiscovery / Strategy / Referenceを探す

## During Working

- Decision Testを満たす判断はBD/ADとして記録し、`current.md` を更新する。コードだけに埋め込まない
- 満たさない判断はSpecificationかWork Logで扱う
- 仕様が変わったらSpecificationを更新する
- 現在のGoalに不要な問題はTodoに残す

## After Working

結果を検証したうえで、変更が必要なものだけ更新する

- Decision Testを満たす判断があったか（ほとんどの作業ではNoが正常）
- ユーザーに確認すべきDecision候補があったか
- SpecificationとCurrent Decisionsは実装と一致しているか
- MilestoneのCurrent Stateを更新したか。Completion Criteriaを満たしたか
- Todoとして残すものはあるか。Work Logを残す必要はあるか
- Decisionの期待と照合できるOutcomeが観測されたか
- Decision Criteria・Assumption・Strategyを変える学びがあったか
- コードとドキュメントに矛盾がないか

# Retrieval

ユーザーはIDやパスを知らなくてよい。「なぜこの機能がある？」「このコードを消してよい？」「この要望はどの実装につながった？」などの自然言語を入口にする

AIは Strategy → Discovery → BD → Specification → AD → Milestone → 実装 → Outcome → Learning の関係を辿り、人間が読みやすいストーリーとして示す

- まず、現在有効な情報・直接の因果関係・質問に直接関係する情報を優先する
- 必要なときだけ探索範囲を広げる。関係を無制限に再帰的に辿らない
- AIが推測した関連と、明示的に記録された関係を同一視しない

# Never

AIは以下を行わない

- 現在のコードだけから事業上の意図を推測する
- AssumptionをEvidenceとして扱う
- DecisionとSpecification、SpecificationとReferenceを混同する
- 過去のDecision Recordの意味を書き換える
- BDとADを一つのRecordにまとめる
- Decision Testを満たさない判断（見た目・文言・数値・機能追加・実装詳細）をDecision Recordにする
- 「ユーザーの判断」「ユーザーの指示」だけを理由にしたDecision、または選択肢・捨てたもの・決定者のないDecisionを作る
- 変更の契機を書かずにDecisionをsupersedeする
- OutputをOutcomeとして書く。変えるもののないLearningを書く
- ユーザーの承認なしにDecision Criteriaを変更する
- MilestoneをTODO一覧として使う。Milestone内の細かい作業をすべてTodo化する
- 完了したTodoをstatusだけ変えて `todo/` に残す
- 現在のGoalと無関係な問題を勝手に修正する
- 同じ情報を複数の正本へ複製する
- Work LogをDecision Recordの代わりに使う
- AIが推測した関連性を、確定した因果関係として記録する
- テンプレートを埋めるために存在しない情報を生成する
- 関連するという理由だけで大量のKnowledgeを読み込む
