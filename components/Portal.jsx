import { portalRepository } from "../lib/catalog.mjs";
import Head from "next/head";
import { useId, useState } from "react";

const displayTime = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo", dateStyle: "medium", timeStyle: "short",
});
const healthLabels = { up: "正常", down: "停止", degraded: "一部障害", unknown: "不明" };

export function Time({ at }) {
  return <time dateTime={at} title={at}>{displayTime.format(new Date(at))} JST</time>;
}

export function Layout({ title, children }) {
  return <>
    <Head>
      <title>{title} | クオリア</title>
      <meta name="robots" content="noindex,nofollow" />
    </Head>
    <a className="skip" href="#main">本文へ移動</a>
    <header>
      <div className="bar">
        <a className="brand" href="/">9ualia</a>
        <span>運営ポータル</span>
        <span className="local">ローカル</span>
      </div>
    </header>
    <main id="main">{children}</main>
    <footer>
      <span>クオリア 運営ポータル</span>
      <a href={portalRepository} rel="noreferrer">ポータルの GitHub</a>
      <a href="/api/context">AI 用 JSON</a>
    </footer>
  </>;
}

function Help({ label, children }) {
  return <details className="help">
    <summary aria-label={label + "の補足"} title={label + "の補足"}><span aria-hidden="true">?</span></summary>
    <div className="help-text">{children}</div>
  </details>;
}

function Status({ children, tone = "neutral" }) {
  return <span className={"status " + tone}>{children}</span>;
}

export function Links({ links, repository }) {
  return <nav className="links" aria-label="主要リンク">
    {Object.entries({ production: "本番サイト", admin: "管理画面" }).map(([role, label]) =>
      links[role] ? <a key={role} href={links[role]} rel="noreferrer">{label}</a>
        : <span key={role}>{label} <small>未設定</small></span>
    )}
    <a href={repository} rel="noreferrer" aria-label="製品の GitHub">GitHub</a>
  </nav>;
}

function Panel({ title, help, children, className = "" }) {
  const headingId = useId();
  return <section className={"field with-help " + className} aria-labelledby={headingId}>
    <h3 id={headingId}>{title}</h3>
    {help && <Help label={title}>{help}</Help>}
    {children}
  </section>;
}

function Observations({ title, group, help, action }) {
  return <Panel title={title} help={help}>
    {group.items.length === 0 ? <p className="empty">未取得</p> : <ul className="readings">
      {group.items.map(o => {
        const isHealth = o.kind === "health";
        const value = o.monitor ? (o.value === "up" ? "到達" : "到達確認失敗")
          : isHealth ? healthLabels[o.value] : o.value;
        const tone = !isHealth ? "neutral" : o.value === "up" ? "positive"
          : o.value === "down" ? "warning" : "neutral";
        const label = o.monitor ? "公開トップ" : o.label;
        return <li className="reading-item with-help" key={(o.monitor ? "monitor:" : "import:") + o.key}>
          <div className="reading">
            <strong>{label}</strong>
            {isHealth ? <Status tone={tone}>{value}</Status>
              : <span className="value">{value}{o.unit && " " + o.unit}</span>}
            {o.freshness === "stale" && <Status tone="warning">古い値</Status>}
          </div>
          <Help label={label + "の出典・取得日時"}>
            <dl className="facts">
              <dt>取得日時</dt><dd><Time at={o.observedAt} /></dd>
              <dt>出典</dt><dd>{o.source}</dd>
              {o.kind === "metric" && <>
                <dt>定義</dt><dd>{o.definition || "未登録"}</dd>
                <dt>対象期間</dt><dd>{o.period || "未登録"}</dd>
              </>}
            </dl>
          </Help>
        </li>;
      })}
    </ul>}
    {action}
  </Panel>;
}

function Notes({ title, notes, help, children }) {
  return <Panel title={title} help={help}>
    {notes.length === 0 ? <p className="empty">未登録</p> : <ul className="notes">
      {notes.map((n, i) => <li className="note-item with-help" key={i}>
        <div className="note">{n.text}</div>
        <Help label={title + " " + (i + 1) + "件目の出典・取得日時"}>
          <dl className="facts">
            <dt>取得日時</dt><dd><Time at={n.observedAt} /></dd>
            <dt>出典</dt><dd>{n.source}</dd>
          </dl>
        </Help>
      </li>)}
    </ul>}
    {children}
  </Panel>;
}

function Reachability({ product, initialHealth }) {
  const [health, setHealth] = useState(initialHealth);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");
  async function check() {
    setPending(true);
    setStatus("確認中…");
    try {
      const res = await fetch("/api/reachability/" + product, { method: "POST" });
      if (!res.ok) throw new Error("確認結果を保存できませんでした");
      setHealth(await res.json());
      setStatus("今回の確認結果を表示しました。");
    } catch {
      setStatus("確認できませんでした。再試行してください。");
    } finally {
      setPending(false);
    }
  }
  return <Observations title="死活観測" group={health}
    help={<p>ボタンを押したときだけ、公開トップへの到達を確認します。管理画面や業務機能は対象外です。</p>}
    action={<div className="check-actions">
      <button type="button" className="check-button" onClick={check} disabled={pending}>今すぐ到達確認</button>
      <span className="meta" role="status">{status}</span>
    </div>}
  />;
}

function Directory({ id, resources }) {
  return <section className="detail-band" aria-labelledby="directory-title">
    <h2 id="directory-title">関連リンク</h2>
    <div className="directory">
      {["環境", "サービス", "SNS", "分析"].map(group =>
        <Panel key={group} title={group} help={group === "分析" ? <p>
          {id === "waitin" ? "集計値は未取得。取得には読み取り権限が必要です。" : "集計値は未取得。対象プロパティと読み取り権限の確認が必要です。"}
        </p> : null}>
          <ul className="resource-list">
            {resources.filter(r => r.group === group && r.label !== "GitHub").map(r => {
              const compact = r.label.startsWith("Develop") ? "ローカル用"
                : r.status.startsWith("共通入口") ? "共通入口" : "製品別";
              const hint = r.label.startsWith("Develop") ? r.status : null;
              return <li key={r.label} className={"resource with-help" + (hint ? " has-hint" : "")}>
                <div className="resource-row">
                  {r.url ? <a href={r.url} rel="noreferrer">{r.label}</a> : <span>{r.label}</span>}
                  <span className="resource-type">{compact}</span>
                </div>
                {hint && <Help label={r.label}><p>{hint}</p></Help>}
              </li>;
            })}
          </ul>
        </Panel>
      )}
    </div>
  </section>;
}

export function ProductCard({ product, detail = false }) {
  const { id, name, links, health, metric, notes } = product;
  const checks = notes.filter(n => n.kind === "check");
  const guides = {
    check: "未決の問い、担当者、回答期限を記録します。",
    metric: id === "waitin"
      ? "候補は週次稼働店舗数。受付があった店舗を重複なしで数え、期間・出典・取得日時を添えます。"
      : "候補は週次閲覧店舗数。公開メニューが直近7日で閲覧された店舗を重複なしで数え、期間・出典・取得日時を添えます。",
    update: "リリースや障害など、実際に起きた変化を記録します。日時・影響・出典を添えます。",
    decision: "決めたこと、理由、見送った案、再検討する条件を記録します。",
  };
  const href = "/products/" + id;
  const statusPanels = <div className="pair">
    <Reachability product={id} initialHealth={health} />
    <Observations title="主要指標" group={metric} help={<p>{guides.metric}</p>} />
  </div>;
  const checkPanel = <Notes title="確認事項" notes={detail ? checks : checks.slice(0, 2)} help={<p>{guides.check}</p>}>
    {!detail && checks.length > 2 && <a className="more" href={href}>確認事項をすべて見る（{checks.length}件）</a>}
  </Notes>;
  if (detail) return <>
    <Links links={links} repository={product.repository} />
    <section className="detail-band" aria-labelledby="ops-title">
      <h2 id="ops-title">運用状況</h2>
      {statusPanels}
      {checkPanel}
    </section>
    <Directory id={id} resources={product.resources} />
    <section className="detail-band" aria-labelledby="log-title">
      <h2 id="log-title">運用の記録</h2>
      <div className="pair">
        <Notes title="直近の状況" notes={notes.filter(n => n.kind === "update")} help={<p>{guides.update}</p>} />
        <Notes title="判断と経緯" notes={notes.filter(n => n.kind === "decision")} help={<p>{guides.decision}</p>} />
      </div>
    </section>
  </>;
  return <article className="card">
    <div className="cardhead">
      <div className="product-heading">
        <img src={product.icon} width="38" height="38" alt="" />
        <h2><a href={href}>{name}</a></h2>
      </div>
      <a className="details" href={href} aria-label={name + "の詳細"}>詳細</a>
    </div>
    <Links links={links} repository={product.repository} />
    {statusPanels}
    {checkPanel}
  </article>;
}
