import { portalRepository } from "../lib/catalog.mjs";
import Head from "next/head";

const displayTime = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  dateStyle: "medium",
  timeStyle: "short",
});
const healthLabels = {
  up: "正常",
  down: "停止",
  degraded: "一部障害",
  unknown: "不明",
};

export function Time({ at }) {
  return (
    <time dateTime={at} title={at}>
      {displayTime.format(new Date(at))} JST
    </time>
  );
}

export function Layout({ title, children }) {
  return (
    <>
      <Head>
        <title>{title} | クオリア</title>
        <meta name="robots" content="noindex,nofollow" />
      </Head>
      <header>
        <div className="bar">
          <a className="brand" href="/">
            9ualia
          </a>
          <span className="divider" />
          <span>運営ポータル</span>
          <span className="local">ローカル</span>
        </div>
      </header>
      <main>{children}</main>
      <footer>
        <span>クオリア · 運営ポータル</span>
        <a href={portalRepository} rel="noreferrer">ポータルの GitHub</a>
        <a href="/api/context">AI 用 JSON ↗</a>
      </footer>
    </>
  );
}

export function Links({ links }) {
  return (
    <div className="links">
      {Object.entries({ production: "本番サイト", admin: "管理画面" }).map(
        ([role, label]) =>
          links[role] ? (
            <a key={role} href={links[role]} rel="noreferrer">
              {label} ↗
            </a>
          ) : (
            <span key={role}>
              {label} <small>未設定</small>
            </span>
          ),
      )}
    </div>
  );
}

export function Observations({ title, group }) {
  return (
    <section className="field">
      <h3>{title}</h3>
      {group.items.length === 0 ? (
        <p className="empty">未取得</p>
      ) : (
        <ul>
          {group.items.map((o) => (
            <li key={(o.monitor ? "monitor:" : "import:") + o.key}>
              <div className="reading">
                <strong>{o.label}</strong>
                <span className="value">
                  {o.monitor ? (o.value === "up" ? "到達" : "到達確認失敗") : o.kind === "health" ? healthLabels[o.value] : o.value}
                  {o.unit && " " + o.unit}
                </span>
              </div>
              {o.kind === "metric" && <p className="meta">定義 {o.definition || "未登録"} · 対象期間 {o.period || "未登録"}</p>}
              <p className="meta">
                <span className={o.freshness === "stale" ? "stale" : "fresh"}>
                  {o.freshness === "stale" ? "古い値" : "有効期間内"}
                </span>{" "}
                · 取得 <Time at={o.observedAt} /> · 出典 {o.source}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Notes({ title, notes }) {
  return (
    <section className="field">
      <h3>{title}</h3>
      {notes.length === 0 ? (
        <p className="empty">未登録</p>
      ) : (
        <ul>
          {notes.map((n, i) => (
            <li key={i}>
              <div className="note">{n.text}</div>
              <p className="meta">
                <Time at={n.observedAt} /> · 出典 {n.source}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ProductCard({ product, detail = false }) {
  const { id, name, links, health, metric, notes } = product;
  const checks = notes.filter((n) => n.kind === "check");
  return (
    <article className="card">
      {!detail && (
        <div className="cardhead">
          <div className={"mark " + id} aria-hidden="true">
            <img src={product.icon} width="40" height="40" alt="" />
          </div>
          <h2>
            <a href={"/products/" + id}>{name}</a>
          </h2>
          <a
            className="details"
            href={"/products/" + id}
            aria-label={name + "の詳細"}
          >
            詳細を見る →
          </a>
        </div>
      )}
      <div className="body">
        <Links links={links} />
        <a href={product.repository} rel="noreferrer">製品の GitHub</a>
        {detail && <div className="directory">
          {["環境","サービス","SNS","分析"].map(group => <section key={group}>
            <h3>{group}</h3>
            <ul>{product.resources.filter(r => r.group === group && r.label !== "GitHub").map(r =>
              <li key={r.label}>{r.url ? <a href={r.url} rel="noreferrer">{r.label}</a> : r.label} <small>{r.status}</small></li>)}</ul>
            {group === "分析" && <p>集計値は未取得。対象プロパティと読み取り権限の確認が必要です。</p>}
          </section>)}
          <section><h3>記入ガイド</h3>
            <p>確認事項には未決の問い、担当者、回答期限を記録します。</p>
            <p>主要指標の候補は{product.id === "waitin" ? "週次稼働店舗数（受付のあった店舗の重複なし件数）" : "週次閲覧店舗数（公開メニューが直近7日に1回以上閲覧された店舗の重複なし件数）"}。対象週の開始・終了（JST）、集計元、取得日時、有効期間を添えます。</p>
            <p>直近の状況には観測したリリース・障害と影響、確認日時、出典を記録します。</p>
            <p>判断と経緯には決定理由、見送った案、再検討する条件を残します。</p>
          </section></div>}
        <Notes title="確認事項" notes={detail ? checks : checks.slice(0, 2)} />
        {!detail && checks.length > 2 && (
          <a href={"/products/" + id}>
            確認事項をすべて見る（{checks.length}件）
          </a>
        )}
        <div className="pair">
          <Observations title="死活観測" group={health} />
          <Observations title="主要指標" group={metric} />
        </div>
        {detail && (
          <>
            <Notes
              title="直近の状況"
              notes={notes.filter((n) => n.kind === "update")}
            />
            <Notes
              title="判断と経緯"
              notes={notes.filter((n) => n.kind === "decision")}
            />
          </>
        )}
      </div>
    </article>
  );
}
