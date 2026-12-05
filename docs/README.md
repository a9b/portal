# Purpose

`docs/` は、コードだけでは表現できないプロジェクトの知識を管理する場所である

このドキュメント体系の目的は、ドキュメントを増やすことではない

「現在の仕様や実装から、その背景にある事業判断まで遡れること」

そして逆方向に、

「事業判断から、現在の仕様・アーキテクチャ・実装・結果まで辿れること」

人間とAIの双方が、この双方向のトレーサビリティを利用できる状態を維持する

## 運営ポータルの入口

- ポータルの提案・実装・レビューを始める前に、必ず[ポータルの目的と設計原則](strategy/portal-purpose.md)を確認する。すべての変更の判断基準とする。

- 新しいプロダクトを追加するときは[製品追加チェックリスト](specifications/product-onboarding.md)を最初に確認する
- 現行の振る舞いは[運営状況の仕様](specifications/product-context.md)、判断の背景は[初版で得た学び](discovery/2026-12-04-portal-operations-learning.md)を参照する

# Core Principles

## 1. Human Readable

ドキュメントはAI専用のデータ構造にしない

人間がMarkdownファイルを単体で開いても、目的と内容を理解できる状態を維持する

## 2. Single Source of Truth

同じ情報を複数箇所で手動管理しない

それぞれの情報にはPrimary Sourceを一つだけ持たせる

SummaryやCurrent StateはPrimary Sourceから導出される情報として扱う

## 3. Preserve History

過去の重要な意思決定を、現在の状態に合わせて書き換えない

「当時何を決めたか」と「現在何が有効か」を区別する

## 4. Living Documents and Event Logs

ドキュメントには大きく二つの性質がある

### Living Document

現在の正しい状態を表し、状態変化に合わせて更新する

例：

- Strategy
- Specification
- Decision `current.md`
- 進行中Milestone

### Event Log

その時点で何が起きたかを履歴として残し、原則として後から意味を書き換えない

例：

- Decision Record
- Work Log

両者を混同しない

## 5. Small Storage, Large Retrieval

保存時には情報を適切な単位へ分離する

取得時には目的に応じて関連情報をまとめて取得する

> 保存単位は小さく、取得単位は大きく

## 6. Search Before Load

AIは `docs/` 全体を無条件にコンテキストへ読み込まない

現在の作業・仕様・質問を起点として関連情報を探索し、必要なPrimary Sourceだけを読む

## 7. Do Not Expand Scope Silently

作業中に別の問題を発見しても、現在のGoal達成に不要であれば勝手に修正しない

後から回収する必要がある場合はTodoとして残す

# Knowledge Model

プロジェクト知識は概念的に以下の流れを持つ

```mermaid
flowchart TD
    subgraph WHY["なぜやるのか"]
        A["Goal / Strategy
目指す状態・事業戦略"]
        B["Problem / Opportunity
解決したい問題・機会"]
        C["Evidence / Assumption / Constraint
事実・仮説・制約"]
        D["Business Decision
何を・なぜ実現するか"]
    end

    subgraph WHAT["何を作るのか"]
        E["Specification
現在どう振る舞うべきか"]
        G["Milestone
どの状態まで到達するか"]
    end

    subgraph HOW["どう作るのか"]
        F["Architecture Decision
どう実現するか"]
        H["Implementation
実際に実装する"]
    end

    subgraph LEARN["結果から何を学ぶのか"]
        I["Outcome
実行後に起きたこと"]
        J["Learning
結果から得た学び"]
        K["Next Decision / Opportunity
次の判断・新しい機会"]
    end

    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    F --> G
    G --> H
    H --> I
    I --> J
    J --> K

    K -. "次の探索へ" .-> B
```

これは厳密な階層ではない
複数のEvidenceが一つのDecisionを支える場合も、
一つのBusiness Decisionから複数のSpecificationやArchitecture Decisionが生まれる場合もある

プロジェクト知識全体は、関連する情報が接続されたKnowledge Graphとして扱う

# Knowledge Types

## Goal / Strategy

事業またはプロダクトとして達成したい状態や方向性

## Problem / Opportunity

解決すべき問題、顧客課題、改善機会

## Evidence

観測された事実や判断を支える根拠

推測や解釈をEvidenceとして扱わない

## Assumption

正しいと考えているが、まだ確認されていない前提や仮説

Evidenceと混同しない

## Constraint

事業・技術・セキュリティ・法務・運用など、選択可能な範囲を制限する条件

## Business Decision

「何を実現するか」「なぜ実現するか」に関する重要な意思決定

## Specification

現在プロダクトやシステムがどのように振る舞うべきかを定義する現在仕様

## Architecture Decision

SpecificationやBusiness Decisionを「どのように実現するか」に関する重要な技術判断

## Milestone

複数の作業を通じて到達したい、意味のある状態

## Todo

現在の作業から切り離しても、後から回収する必要がある未処理事項

## Implementation

コード・設定・インフラ・デザインなど、実際に実現された現在状態

## Outcome

実行後に観測された結果

## Learning

OutcomeやEvidenceから得られた新しい理解

## Work Log

実際に行った作業や調査の履歴

## Reference

判断・仕様・実装のために参照する補助情報

プロジェクト自体の現在仕様ではない

# Directory Structure

`docs/` 配下は以下の構造を基本とする

```txt
docs/
├── README.md
│
├── strategy/
│   └── *.md
│
├── discovery/
│   └── *.md
│
├── specifications/
│   └── *.md
│
├── decisions/
│   ├── business/
│   │   ├── current.md
│   │   └── records/
│   │       └── BD-XXXX-*.md
│   │
│   └── architecture/
│       ├── current.md
│       └── records/
│           └── AD-XXXX-*.md
│
├── milestones/
│   ├── current/
│   │   └── M-XXXX-*.md
│   └── completed/
│       └── M-XXXX-*.md
│
├── todo/
│   └── TD-XXXX-*.md
│
├── work-log/
│   └── YYYY-MM-DD-*.md
│
└── reference/
    └── *.md
```

# Directory Responsibilities

| Path | Purpose | Type | Naming |
| --- | --- | --- | --- |
| `docs/README.md` | ドキュメント体系・運用ルール | Living | 固定 |
| `strategy/` | Goal・Strategy・重要な事業・プロダクト方針 | Living | `kebab-case.md` |
| `discovery/` | Problem・Opportunity・Evidence・Assumption・Research・Learning | Mixed | `kebab-case.md` / `YYYY-MM-DD-kebab-case.md` |
| `decisions/business/current.md` | 現在有効なBusiness DecisionのSummary | Projection | 固定 |
| `decisions/business/records/` | Business Decisionの変更不可履歴 | Event Log | `BD-XXXX-kebab-case.md` |
| `decisions/architecture/current.md` | 現在有効なArchitecture DecisionのSummary | Projection | 固定 |
| `decisions/architecture/records/` | Architecture Decisionの変更不可履歴 | Event Log | `AD-XXXX-kebab-case.md` |
| `milestones/current/` | 現在進行中のMilestone | Living | `M-XXXX-kebab-case.md` |
| `milestones/completed/` | 完了したMilestone | Historical | 元のファイル名を維持 |
| `todo/` | 後から回収する未処理事項 | Living | `TD-XXXX-kebab-case.md` |
| `work-log/` | 実際に行った作業・調査の履歴 | Event Log | `YYYY-MM-DD-kebab-case.md` |
| `specifications/` | 現在有効なプロダクト・システム仕様 | Living | `kebab-case.md` |
| `reference/` | 外部仕様・補助資料・技術メモ | Reference | `kebab-case.md` |

# Naming Rules

Markdownファイル名は原則として小文字のkebab-caseを使用する

```txt
customer-call.md
waiting-flow.md
pricing-strategy.md
```

識別子を持つKnowledgeは識別子を先頭に置く

```txt
BD-0001-no-user-registration.md
AD-0001-use-websocket.md
M-0001-customer-call.md
TD-0001-login-layout-bug.md
```

各Knowledge Typeは独立したID空間を持つ

```txt
BD-XXXX    Business Decision
AD-XXXX    Architecture Decision
M-XXXX     Milestone
TD-XXXX    Todo
```

IDは一度割り当てたら再利用しない
番号は作成順に採番する
日付を使用する場合はISO形式とする

```txt
2026-09-10-customer-interview.md
2026-09-10-customer-call-implementation.md
```

以下のような意味や履歴が曖昧になる名前は使用しない

```txt
final.md
final-v2.md
new.md
latest.md
old.md
```

現在状態を表す正式なファイル名として `current.md` のみ例外的に使用する

# Strategy

`strategy/` は、事業・プロダクトとして目指す方向を管理する

例：

```txt
strategy/
├── product-strategy.md
├── pricing-strategy.md
└── growth-strategy.md
```

個別機能の仕様や実装方法は置かない
Strategyは現在参照する方針として更新可能なLiving Documentとする

# Discovery

`discovery/` は意思決定前後の探索・学習情報を管理する

対象には例えば以下を含む

```txt
Problem
Opportunity
Evidence
Assumption
Research
Customer Interview
Experiment
Learning
```

特に以下を混同しない

```txt
Evidence
= 観測されたもの

Assumption
= まだ確認されていない前提・仮説

Learning
= EvidenceやOutcomeから得られた理解
```

AIはAssumptionをEvidenceとして扱ってはならない

# Specifications

`specifications/` は、現在のプロダクト・システムがどう振る舞うべきかを定義する

Specificationは現在仕様のPrimary Sourceである

例えば、

```txt
specifications/
├── customer-call.md
├── waiting-flow.md
├── authentication.md
└── billing.md
```

のように機能・ドメイン単位で管理する
SpecificationにはDecision IDのようなイベントIDを付けない
常に現在の正しい仕様へ更新するLiving Documentとして扱う

## Specification vs Decision

Decisionは、「なぜこの仕様を選択したか」を表す

Specificationは、「現在どのような仕様になっているか」を表す

例えば、

```txt
BD-0012
顧客への呼び出しをリアルタイムに反映する
        ↓
specifications/customer-call.md

・呼び出された顧客へ通知する
・呼出時刻を表示する
・一定時間応答がなければ待機状態へ戻す
        ↓
AD-0008
リアルタイム同期にWebSocketを利用する
```

Specificationへ意思決定履歴を大量に埋め込まない
理由を知る必要がある場合はDecision Recordへ遡る

## Specification vs Reference

Specificationはプロジェクトが従うべき現在仕様である
Referenceは判断や実装のために参照する補助情報である

```txt
specifications/billing.md
→ 現在の課金仕様

reference/stripe-webhook.md
→ Stripeを利用するための参考情報
```

実装はSpecificationとの整合性を維持する必要がある
Referenceとの一致自体は目的ではない

# Decision Model

DecisionはBusiness DecisionとArchitecture Decisionに分ける

## Business Decision

以下の問いに答える重要な判断をBusiness Decisionとする
「何を実現するのか」
「なぜ実現するのか」

対象には以下を含み得る

- Business
- Product
- Customer Value
- UX
- Pricing
- Operation
- Security Policy
- Legal

## Architecture Decision

以下の問いに答える重要な技術判断をArchitecture Decisionとする
「どのように実現するのか」

対象には例えば以下を含む

- Application Architecture
- Data Model
- Infrastructure
- Communication
- Authentication Architecture
- External Integration
- Important Dependency / Library

# Separating Business and Architecture Decisions

BusinessとArchitectureを一つのDecisionへ混在させない

「何を・なぜ」はBusiness Decision

「どう実現するか」はArchitecture Decision

一つの判断に両方が含まれる場合は、原則として二つのDecisionへ分割し、必要に応じて相互参照する

例えば、

```txt
リアルタイムで呼び出し通知を届けるためWebSocketを採用する
```

という一つのDecisionにはしない

```txt
BD-0012
顧客への呼び出しをリアルタイムに反映する

        ↓

AD-0008
リアルタイム同期にWebSocketを採用する
```

と分離する
これによりWebSocketをSSE等へ変更しても、Business Decision自体を維持できる

# Decision Record Creation

Decision Recordは、
「将来この判断理由を知らずに変更した場合、誤った意思決定やプロジェクトの意図の破壊につながる可能性があるか」
を基準として作成する

例えば以下は記録対象になり得る

```txt
ユーザー登録を必須にしない
無料プランでは履歴を30日まで表示する
リアルタイム同期にWebSocketを採用する
PostgreSQLをPrimary Databaseとして利用する
```

一方、局所的で容易に変更可能な実装詳細を無条件にDecision Record化しない

# Immutable Decision Log

Decision Recordはイベントソーシングに近い考え方で管理する

```txt
Immutable Decision Records
           ↓
       Projection
           ↓
       current.md
```

`records/` は「その時点で何を決めたか」を保持するEvent Logである
作成済みRecordの意味を、現在の判断へ合わせて書き換えない
判断が変わった場合は新しいDecision Recordを作成する
以前のDecisionは必要に応じて `superseded` とする

# Decision current.md

以下に一つずつCurrent Stateを持つ

```txt
decisions/business/current.md
decisions/architecture/current.md
```

`current.md` は、現在有効なDecisionを高速に確認するためのProjectionである

履歴のPrimary Sourceではない

```txt
現在何が有効か
→ current.md

なぜそうなったか
→ records/

過去どうだったか
→ records/
```

# Decision Record Format

最低限以下を持つ

```txt
---
id: BD-0012
status: accepted
---
```

または、

```txt
---
id: AD-0008
status: accepted
---
```

本文は人間可読性を優先する

```txt
# 顧客への呼び出しをリアルタイムに反映する

## 背景

なぜこの判断が必要になったか

## 決定

何を決めたか

## 理由

なぜこの選択をしたか
```

必要な場合のみ以下を追加する

```txt
Evidence
Assumption
Constraint
Alternatives
Consequences
Reconsider When
Related Decisions
Related Specifications
```

項目を埋めるためだけに存在しない情報を生成してはならない

# Milestones

MilestoneはTODO一覧ではない
「複数の作業を通じて到達したい、意味のある状態」
を管理する

## When to Create a Milestone

以下のような場合に作成する

- 中規模・大規模な機能実装
- 複数領域にまたがる変更
- 複数ステップで進める必要がある変更
- 一度の作業で完了しない可能性がある変更
- 作業中に複数のDecisionが発生すると考えられる変更
- 意味のあるCompletion Criteriaを定義できる変更

単純なバグ修正や局所変更のためにMilestoneを作成しない

# Milestone Format

最低限以下を記録する

```txt
# Customer Call

## Goal

このMilestoneで到達したい状態

## Context

なぜこのMilestoneが必要なのか

## Completion Criteria

何が成立すれば完了と判断できるか

## Increments

意味のある途中状態

## Current State

現在どこまで到達しているか

## Outcome

完了時に実際に何が起きたか

## Remaining

完了時に残った課題
```

# Increments

大きなMilestoneは意味のあるIncrementへ分割する
Incrementは技術タスク一覧ではない

避ける：

```txt
DBを作る
APIを書く
UIを書く
```

推奨：

```txt
最小構成でユーザーが機能を利用できる
外部サービスと接続した状態で利用できる
本番条件で利用できる
```

途中でも価値・検証・学習のいずれかを得られる状態を意識する

# Multiple Milestones

Milestoneは同時に複数存在してよい

```txt
milestones/current/
├── M-0010-feature-a.md
├── M-0011-feature-b.md
└── M-0012-feature-c.md
```

Milestoneは、
「AIが現在作業しているもの」
ではない
「プロジェクトとして追跡している意味のある到達目標」
である
そのため複数のCurrent Milestoneが存在してよい

# Switching Work Between Milestones

Milestone Aの作業中にMilestone BやCを指示された場合、新しいMilestoneを独立して作成する
作業対象を切り替える場合は、必要に応じて現在のMilestoneの `Current State` を更新する

```txt
M-0010 Feature A
        ↓ interruption
Current Stateを保存
        ↓
M-0011 Feature B
        ↓
作業
        ↓
M-0010へ復帰
```

Aを完了扱いにしたり、BをAのTodoとして埋め込んだりしない
AIの現在作業対象とMilestone Lifecycleを混同しない

# Decision During a Milestone

Milestone実行中に重要な意思決定が発生した場合、Milestone本文だけに判断を残さない
Business DecisionまたはArchitecture Decisionとして独立して記録する

```txt
M-0012 Customer Call
        │
        ├── BD-0031
        │   呼び出し後の業務仕様
        │
        └── AD-0024
            呼び出し状態の永続化
```

DecisionはMilestone完了後もプロジェクト全体へ影響する可能性があるため、Milestone配下へ閉じ込めない

# Completing a Milestone

Completion Criteriaを満たした場合、

1. Outcomeを記録する
2. Learningが存在する場合は記録する
3. Remainingが存在する場合はTodo化を検討する
4. 関連Specificationを現在状態へ更新する
5. DecisionのCurrent Stateとの整合性を確認する
6. `milestones/current/` から `milestones/completed/` へ移動する

Milestone IDとファイル名は変更しない

# Todo

Todoは、
「現在の作業コンテキストから切り離しても、後から独立して回収する必要がある未処理事項」
を記録する
Milestone内部の細かい実装タスク一覧としては使用しない

# When to Create a Todo

例えば作業中に、

- 現在のGoalとは無関係なバグを発見した
- 技術的負債を発見した
- 後から改善すべき箇所を発見した
- 後から調査すべき問題を発見した
- Milestone完了時に残課題が発生した

場合に作成する

# Scope Control

別の問題を発見した場合、最初に以下を判断する
「現在のGoal達成に必要か」

```mermaid
flowchart TD
    A["作業中"] --> B["別の問題・作業を発見"]
    B --> C{"現在のGoal達成に必要？"}

    C -- Yes --> D["現在の作業に含める"]
    C -- No --> E["Todoとして記録"]

    E --> F["現在の作業を継続"]
```

現在のGoalに不要な問題を、AIが勝手に修正してスコープを拡大してはならない

# Todo Format

Todoは軽量に保つ

```txt
---
id: TD-0042
status: open
discovered_from: M-0012
---
```

```txt
# モバイル幅でログイン画面が崩れる

## Observation

375px幅でログインフォームが画面外にはみ出す

## Context

M-0012の確認中に発見した

現在のMilestone達成には影響しないため、別作業として残す
```

発見時点でSolutionが決まっていない場合、AIが勝手に解決方法を確定しない

# Executing a Todo

Todoが後から作業対象になった場合、その時点で規模を判断する

```txt
Todo
 ↓
実行指示
 ↓
規模判定
 ├── Small
 │     ↓
 │   直接実行
 │
 └── Medium / Large
       ↓
    Milestone作成
       ↓
      実行
```

TodoからMilestoneへ昇格してよい
その場合、TodoとMilestoneの関係を追跡可能にする

# Work Log

`work-log/` は実際に行った作業や調査の履歴を記録する
各Knowledgeとの責務を混同しない

```txt
Decision
= なぜその選択をしたか

Specification
= 現在どう振る舞うべきか

Milestone
= どの状態を目指したか

Todo
= 後から回収すべきもの

Work Log
= 実際に何をしたか

Code
= 現在どう実現されているか
```

Work LogをDecision Recordの代替として使用しない

# Work Log Naming

日付を先頭に置く

```txt
YYYY-MM-DD-kebab-case.md
```

例：

```txt
2026-09-10-customer-call-implementation.md
2026-09-11-db-migration.md
```

# Reference

`reference/` は、プロジェクトの現在仕様ではないが、判断・仕様・実装のために参照する価値がある情報を管理する
例えば、

```txt
External API Specification
Vendor Documentation Notes
Technical Investigation
Integration Notes
Standards
```

など

## Reference vs Specification

```txt
Specification
= プロジェクトが現在従うべき仕様

Reference
= その判断や実装のために参照する情報
```

例えば、

```txt
specifications/billing.md
→ プロジェクトの課金仕様

reference/stripe-webhook.md
→ Stripe Webhookについての参考情報
```

# Work Flow

AIはユーザーから作業指示を受けてから完了まで、原則として以下の流れで作業する

```mermaid
flowchart TD
    A["User Request"] --> B["Understand Request"]
    B --> C["Read docs/README.md"]
    C --> D["Search Relevant Knowledge"]

    D --> E{"Medium / Large Work?"}

    E -- Yes --> F["Create / Update Milestone"]
    F --> G["Define Goal / Completion Criteria / Increments"]
    G --> H["Execute Work"]

    E -- No --> H

    H --> I{"Important Decision?"}

    I -- Business --> J["Append Business Decision"]
    I -- Architecture --> K["Append Architecture Decision"]
    I -- No --> N["Continue"]

    J --> L["Update Business current.md"]
    K --> M["Update Architecture current.md"]

    L --> N
    M --> N

    N --> O{"Specification Changed?"}

    O -- Yes --> P["Update Specification"]
    O -- No --> Q["Continue"]

    P --> Q

    Q --> R{"Unrelated Issue Found?"}

    R -- Yes --> S{"Required for Current Goal?"}
    S -- Yes --> T["Include in Current Work"]
    S -- No --> U["Create Todo"]

    R -- No --> V["Continue"]
    T --> V
    U --> V

    V --> W["Validate Result"]
    W --> X["Record Work Log if Needed"]

    X --> Y{"Milestone?"}

    Y -- No --> AC["Check Documentation Consistency"]
    Y -- Yes --> Z{"Completion Criteria Met?"}

    Z -- No --> AA["Update Milestone Current State"]
    Z -- Yes --> AB["Record Outcome / Learning and Complete Milestone"]

    AA --> AD["Finish Current Session"]
    AB --> AC

    AC --> AE["Finish"]
```

# Before Working

AIは作業開始前に、

1. `docs/README.md` を確認する
2. 作業対象に関連するSpecificationを探す
3. 関連するCurrent Decisionを確認する
4. 判断理由が必要な場合はDecision Recordまで遡る
5. 関連するCurrent Milestoneを探す
6. 必要なDiscovery / Strategy / Referenceを探索する

すべてのKnowledgeを無条件に読み込まない

# During Working

実装中に重要な判断が発生した場合、判断をコードだけへ暗黙的に埋め込まない
「何を・なぜ」の判断ならBusiness Decision
「どう実現するか」の判断ならArchitecture Decision
両方を含む場合は原則として分割する
現在仕様が変化する場合はSpecificationも更新する
現在のGoalに不要な問題を発見した場合は、勝手にスコープを広げずTodoとして残す

# After Working

作業終了時に以下を確認する

- Business Decisionが発生したか
- Architecture Decisionが発生したか
- Decision `current.md` を更新する必要があるか
- Specificationが現在の実装と一致しているか
- MilestoneのCurrent Stateを更新する必要があるか
- Completion Criteriaを満たしたか
- Todoとして残すものがあるか
- Work Logを残す必要があるか
- Outcomeを記録できるか
- Learningが発生したか
- Strategy / Discovery / Referenceへの影響があるか
- コードとドキュメントに矛盾がないか

変更が必要なものだけ更新する
形式的にすべてのドキュメントを更新してはならない

# Retrieval

ユーザーは必ずしもDecision IDやファイルパスを知っているとは限らない
例えば、

```txt
なぜこの機能が存在するのか？

この仕様になった経緯を知りたい

料金体系を変更した理由は？

このコードを消しても大丈夫？

この顧客要望がどの実装につながった？

この機能について関連情報を全部まとめて
```

といった自然言語を入口としてよい
AIは必要に応じて、

```txt
Goal / Strategy
↓
Problem / Opportunity
↓
Evidence / Assumption
↓
Business Decision
↓
Specification
↓
Architecture Decision
↓
Milestone
↓
Implementation
↓
Outcome
↓
Learning
```

を辿り、人間が理解しやすいストーリーとして提示する
Knowledge Graphそのものを利用者へそのまま提示する必要はない

# Retrieval Boundaries

関連情報を無制限に再帰取得してはならない
まず、

- 現在有効な情報
- 直接的な因果関係
- 質問・作業に直接関係する情報

を優先する
判断に追加情報が必要な場合のみ探索範囲を広げる
AIが意味的に関連すると推測した情報と、明示的に記録された関係を同一視しない

# Source of Truth

各情報のPrimary Sourceは以下とする

```txt
Goal / Strategy
→ strategy/

Discovery
→ discovery/

Current Specification
→ specifications/

Business Decision History
→ decisions/business/records/

Current Business Decisions
→ decisions/business/current.md

Architecture Decision History
→ decisions/architecture/records/

Current Architecture Decisions
→ decisions/architecture/current.md

Active Milestones
→ milestones/current/

Completed Milestones
→ milestones/completed/

Outstanding Todo
→ todo/

Execution History
→ work-log/

Reference Information
→ reference/

Current Implementation
→ Code
```

AIによるSummary、検索結果、会話内容はPrimary Sourceとして扱わない

# Never

AIは以下を行わない

- 現在のコードだけから事業上の意図を推測する
- AssumptionをEvidenceとして扱う
- SpecificationとReferenceを混同する
- DecisionとSpecificationを混同する
- 過去のDecision Recordの意味を書き換える
- Business DecisionとArchitecture Decisionを一つに無理にまとめる
- 単純な実装詳細を大量にDecision Record化する
- Milestoneを単なるTODO一覧として使用する
- Milestone内の細かい実装作業をすべて独立Todo化する
- 現在のGoalと無関係な問題を勝手に修正する
- 同じ情報を複数のPrimary Sourceへ複製する
- AIが推測した関連性を確定した因果関係として記録する
- テンプレートを埋めるために存在しない情報を生成する
- 関連するという理由だけで大量のKnowledgeをコンテキストへ読み込む

# Final Model

このドキュメント体系における主要な責務は以下である

```txt
Strategy
「どこを目指すか」
        ↓
Discovery
「何が問題で、何が分かったか」
        ↓
Business Decision
「何を、なぜ選んだか」
        ↓
Specification
「現在どう振る舞うべきか」
        ↓
Architecture Decision
「どう実現すると決めたか」
        ↓
Milestone
「どの状態まで実現するか」
        ↓
Implementation
「現在どう実現されているか」
        ↓
Outcome
「何が起きたか」
        ↓
Learning
「そこから何が分かったか」
```

補助的な情報は、

```txt
Todo
「後から回収すべきもの」

Work Log
「実際に何をしたか」

Reference
「判断・仕様・実装のために参照するもの」
```

として扱う

# Final Principle

このドキュメント体系は、ファイルを整理すること自体を目的としない

プロジェクトについて、

- なぜ必要だったのか
- 何を決めたのか
- 現在どのような仕様なのか
- どう実現すると決めたのか
- どの状態を目指して開発したのか
- 現在どう実装されているのか
- その結果何が起きたのか
- そこから何を学んだのか

を、人間とAIの双方が必要な粒度で辿れる状態を維持するために存在する

コード: 現在どう実現されているか

Specification: 現在どう振る舞うべきか

Decision Record: なぜその状態を選んだか

Milestone: どの状態を目指して進んだか

Todo: 後から回収すべきもの

Work Log: 実際に何をしたか

Discovery: 何を知り、何を仮定し、何を学んだか

Reference: 判断や実装のために参照する情報

これらを分断せず、

**事業判断 → 仕様 → 技術判断 → 実装**

と、

**実装 → 技術判断 → 仕様 → 事業判断**

の双方へ辿れるプロジェクト知識基盤を維持する
