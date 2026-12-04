import { portalRepository } from "../lib/catalog.mjs";
import Head from "next/head";
import { useCallback, useEffect, useId, useRef, useState } from "react";

const displayTime = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo", dateStyle: "medium", timeStyle: "short",
});
const healthLabels = { up: "正常", down: "停止", degraded: "一部障害", unknown: "不明" };

export function Time({ at }) {
  return <time dateTime={at} title={at}>{displayTime.format(new Date(at))} JST</time>;
}

function NewTabLink(props) {
  return <a {...props} target="_blank" rel="noopener noreferrer" />;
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
      <NewTabLink href={portalRepository}>ポータルの GitHub</NewTabLink>
      <NewTabLink href="/api/context">AI 用 JSON</NewTabLink>
    </footer>
  </>;
}

function Help({ label, children }) {
  const id = useId();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const shown = (hovered || focused) && !dismissed;
  useEffect(() => {
    if (!shown) return;
    function dismiss(event) {
      if (event.key === "Escape") setDismissed(true);
    }
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [shown]);
  return <span className="help"
    onPointerEnter={event => {
      if (event.pointerType !== "touch") {
        setHovered(true);
        setDismissed(false);
      }
    }}
    onPointerLeave={() => setHovered(false)}>
    <button type="button" aria-label={label + "の補足"} aria-describedby={id}
      onFocus={() => { setFocused(true); setDismissed(false); }}
      onBlur={() => setFocused(false)}
      onClick={event => { event.currentTarget.focus(); setDismissed(false); }}>
      <span aria-hidden="true">?</span>
    </button>
    <span className="help-text" id={id} role="tooltip" hidden={!shown}>{children}</span>
  </span>;
}

function Status({ children, tone = "neutral" }) {
  return <span className={"status " + tone}>{children}</span>;
}

export function Links({ links, repository }) {
  return <nav className="links" aria-label="主要リンク">
    {Object.entries({ production: "本番サイト", admin: "管理画面" }).map(([role, label]) =>
      links[role] ? <NewTabLink key={role} href={links[role]}>{label}</NewTabLink>
        : <span key={role}>{label} <small>未設定</small></span>
    )}
    <NewTabLink href={repository} aria-label="製品の GitHub">GitHub</NewTabLink>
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
        return <li className="reading-item" key={(o.monitor ? "monitor:" : "import:") + o.key}>
          <div className="reading">
            <strong>{label}</strong>
            {isHealth ? <Status tone={tone}>{value}</Status>
              : <span className="value">{value}{o.unit && " " + o.unit}</span>}
            {o.freshness === "stale" && <Status tone="warning">古い値</Status>}
          </div>
          <dl className="facts meta">
            <div><dt>取得日時</dt><dd><Time at={o.observedAt} /></dd></div>
            <div><dt>出典</dt><dd>{o.source}</dd></div>
            {o.kind === "metric" && <>
              <div><dt>対象期間</dt><dd>{o.period || "未登録"}</dd></div>
              <div><dt>定義</dt><dd>{o.definition || "未登録"}</dd></div>
            </>}
          </dl>
        </li>;
      })}
    </ul>}
    {action}
  </Panel>;
}

function Notes({ title, notes, help, children }) {
  return <Panel title={title} help={help}>
    {notes.length === 0 ? <p className="empty">未登録</p> : <ul className="notes">
      {notes.map((n, i) => <li className="note-item" key={i}>
        <div className="note">{n.text}</div>
        <dl className="facts meta">
          <div><dt>取得日時</dt><dd><Time at={n.observedAt} /></dd></div>
          <div><dt>出典</dt><dd>{n.source}</dd></div>
        </dl>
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
    setStatus("確認中");
    try {
      const res = await fetch("/api/reachability/" + product, { method: "POST" });
      if (!res.ok) throw new Error("確認結果を保存できませんでした");
      setHealth(await res.json());
      setStatus("確認結果を更新");
    } catch {
      setStatus("確認失敗 もう一度お試しください");
    } finally {
      setPending(false);
    }
  }
  return <Observations title="死活観測" group={health}
    help="管理画面や業務機能の正常性を確認する機能ではありません。"
    action={<div className="check-actions">
      <button type="button" className="check-button" onClick={check} disabled={pending}>今すぐ到達確認</button>
      <span className="meta">手動確認・公開トップのみ</span>
      <span className="meta" role="status">{status}</span>
    </div>}
  />;
}

function SocialIcon({ label }) {
  if (label === "Instagram") return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.4" cy="6.7" r="1.15" fill="currentColor" stroke="none" />
  </svg>;
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
    <path d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.4l-5.8-7.59-6.64 7.59H.47l8.6-9.84L0 1.15h7.59l5.25 6.94 6.06-6.94Zm-1.29 19.49h2.04L6.49 3.24H4.3l13.31 17.4Z" />
  </svg>;
}

function SocialLinks({ name, resources }) {
  return <Panel title="SNS">
    <ul className="social-links">
      {resources.filter(r => r.group === "SNS" && r.url).map(r => {
        const title = name + "の" + r.label;
        return <li key={r.label}>
          <NewTabLink className="social-link" href={r.url} aria-label={title} title={title}>
            <SocialIcon label={r.label} />
          </NewTabLink>
        </li>;
      })}
    </ul>
  </Panel>;
}

const localLabels = {
  idle: "未起動", ready: "起動済み", starting: "起動中", stopping: "停止中",
  slow: "起動待ち", mixed: "起動済み・接続先競合", busy: "空きポートなし",
  dependencies: "依存関係が未準備", missing: "作業フォルダなし",
  failed: "起動失敗", unhealthy: "ページ表示エラー", unsupported: "Macで利用可能", unavailable: "状態を取得できません",
};

function LocalHelp({ local }) {
  return <Help label="ローカル開発">
    <span className="local-tooltip-line">作業フォルダ {local.directory}</span>
    <span className="local-tooltip-line">{local.runtime}</span>
    <span className="local-tooltip-line">初回 {local.installCommand}</span>
    <span className="local-tooltip-line">{local.preparation}</span>
    <span className="local-tooltip-line">手順 {local.setupGuide}</span>
    <span className="local-tooltip-line">手動起動 {local.devCommand}　停止 Ctrl+C</span>
  </Help>;
}

const workingStates = new Set(["starting", "stopping", "slow"]);
const localProblems = {
  dependencies: "製品フォルダで npm install を実行してから再試行してください。",
  missing: "指定の作業フォルダがこの Mac に見つかりません。",
  mixed: "ポート3000で複数のアプリが動作しています。ポータルを3100に移してから再試行してください。",
  busy: "候補ポートがすべて使用中です。既存のプロセスは停止しません。",
  failed: "開発サーバーが終了しました。原因を確認するにはターミナルで手動起動してください。",
  unhealthy: "ページの表示に失敗しました。開発サーバーを確認してから再試行してください。",
  slow: "起動を確認できていません。待つかポータルから起動したプロセスを停止できます。",
};

function LocalDevelopment({ id, name, local, showOnLoad, compact = false, overviewState, onStatus }) {
  const [current, setCurrent] = useState({state: "checking"});
  const [pending, setPending] = useState(false);
  const sequence = useRef(0);
  const mutation = useRef(false);
  const dialog = useRef(null);
  const closeButton = useRef(null);
  const manageButton = useRef(null);
  const trigger = useRef(null);
  const launchTab = useRef(null);
  const titleId = useId();
  const regionId = useId();
  const request = useCallback(async (method = "GET") => {
    if (mutation.current) return;
    const write = method !== "GET";
    if (write) { mutation.current = true; setPending(true); }
    const token = ++sequence.current;
    try {
      const res = await fetch("/api/local-dev/" + id, { method });
      if (!res.ok) throw new Error();
      const next = await res.json();
      if (token === sequence.current) {
        setCurrent(next);
        onStatus?.(id, next.state);
      }
    } catch {
      if (token === sequence.current) {
        setCurrent({state: "unavailable"});
        onStatus?.(id, "unavailable");
      }
    } finally {
      if (write) { mutation.current = false; setPending(false); }
    }
  }, [id, onStatus]);
  const showDialog = useCallback((target) => {
    if (dialog.current && !dialog.current.open) {
      trigger.current = target;
      dialog.current.showModal();
      closeButton.current?.focus();
    }
    void request();
  }, [request]);
  useEffect(() => {
    if (showOnLoad) showDialog(null);
    else if (!compact) void request();
    const refresh = () => { if (!compact || dialog.current?.open) void request(); };
    window.addEventListener("focus", refresh);
    return () => {
      ++sequence.current;
      window.removeEventListener("focus", refresh);
      try { launchTab.current?.close(); } catch {}
    };
  }, [request, showDialog, showOnLoad, compact]);
  useEffect(() => {
    const reserved = launchTab.current;
    if (reserved && current.state === "ready") {
      launchTab.current = null;
      try { if (!reserved.closed) reserved.location.replace(current.url); } catch {}
    } else if (reserved && !workingStates.has(current.state) && !pending && !mutation.current) {
      launchTab.current = null;
      try { reserved.close(); } catch {}
    }
    if (!workingStates.has(current.state)) return;
    const timer = setTimeout(() => void request(), 1200);
    return () => clearTimeout(timer);
  }, [current, request, pending]);
  function startAndOpen() {
    if (mutation.current) return;
    try {
      const reserved = window.open("about:blank", "_blank");
      if (reserved) {
        launchTab.current = reserved;
        reserved.opener = null;
        reserved.document.title = "ローカル起動";
        reserved.document.body.textContent = "ローカルの起動を待っています";
      }
    } catch {}
    void request("POST");
  }
  const state = current.state;
  const ready = state === "ready";
  const status = localLabels[state] || "確認中";
  const displayedState = compact ? overviewState ?? state : state;
  const displayedReady = displayedState === "ready";
  const canStart = ["idle", "failed"].includes(displayedState);
  const openDialog = event => showDialog(event.currentTarget);
  return <section className={compact ? "overview-local" : "detail-band local-development with-help"} aria-labelledby={regionId}>
    {compact ? <span id={regionId}>ローカル開発</span> : <h2 id={regionId}>ローカル開発</h2>}
    {!compact && <LocalHelp local={local} />}
    <div className="local-actions">
      <Status tone={displayedReady ? "positive" : "neutral"}>{localLabels[displayedState] || "確認中"}</Status>
      {displayedReady && <NewTabLink href={local.entryUrl}>{compact ? "開く" : "ローカルを開く"}</NewTabLink>}
      {compact && canStart &&
        <button type="button" className="check-button" aria-haspopup="dialog" onClick={openDialog}>起動</button>}
      {(!compact || !canStart) && <button type="button" className="check-button secondary-button" ref={manageButton}
        aria-haspopup="dialog" onClick={openDialog}>起動管理</button>}
      {!compact && !displayedReady &&
        <button type="button" className="check-button" aria-haspopup="dialog" onClick={openDialog}>ローカルを開く</button>}
    </div>
    <dialog className="launch-dialog" ref={dialog} aria-labelledby={titleId} onClose={() => {
      const target = trigger.current;
      if (target?.isConnected) target.focus();
      else manageButton.current?.focus();
    }}>
      <div className="dialog-heading">
        <h2 id={titleId}>{name} の起動管理</h2>
        <button type="button" className="check-button secondary-button" ref={closeButton}
          onClick={() => dialog.current?.close()}>閉じる</button>
      </div>
      <div role="status" aria-live="polite" className="dialog-status">
        <Status tone={ready ? "positive" : "neutral"}>{status}</Status>
        {localProblems[state] && <p className="meta">{localProblems[state]}</p>}
        {state === "unhealthy" && current.httpStatus && <p className="meta">HTTP {current.httpStatus}</p>}
        {state === "starting" && <p className="meta">起動の確認後に開きます</p>}
      </div>
      <div className="local-actions">
        {["idle", "failed", "dependencies"].includes(state) &&
          <button type="button" className="check-button primary-button" onClick={startAndOpen} disabled={pending}>起動して開く</button>}
        {ready && <NewTabLink href={local.entryUrl}>ローカルを開く</NewTabLink>}
        {current.managed && state !== "stopping" &&
          <button type="button" className="check-button" onClick={() => void request("DELETE")} disabled={pending}>停止</button>}
        {!workingStates.has(state) && !ready && state !== "checking" &&
          <button type="button" className="check-button secondary-button" onClick={() => void request()} disabled={pending}>状態を更新</button>}
      </div>
    </dialog>
  </section>;
}

function Directory({ id, name, resources }) {
  return <section className="detail-band" aria-labelledby="directory-title">
    <h2 id="directory-title">関連リンク</h2>
    <div className="directory">
      {["環境", "サービス", "SNS", "分析"].map(group =>
        group === "SNS" ? <SocialLinks key={group} name={name} resources={resources} /> :
        <Panel key={group} title={group}>
          <ul className="resource-list">
            {resources.filter(r => r.group === group && !["GitHub", "Develop（ローカル）"].includes(r.label)).map(r => {
              const compact = group === "分析" ? (id === "waitin" ? "製品別・集計未接続" : "共通入口・集計未接続")
                : r.status.startsWith("共通入口") ? "共通入口・個別未確認" : "製品別";
              return <li key={r.label} className="resource">
                <div className="resource-row">
                  {r.url ? <NewTabLink href={r.url}>{r.label}</NewTabLink> : <span>{r.label}</span>}
                  <span className="resource-type">{compact}</span>
                </div>
              </li>;
            })}
          </ul>
          {group === "分析" && <p className="meta">集計には読み取り権限が必要</p>}
        </Panel>
      )}
    </div>
  </section>;
}

export function ProductCard({ product, detail = false, showLaunch = false, localState, onLocalStatus }) {
  const { id, name, links, health, metric, notes } = product;
  const checks = notes.filter(n => n.kind === "check");
  const guides = {
    check: "記入例 承認担当と回答期限",
    metric: id === "waitin"
      ? "指標の例 週次稼働店舗数"
      : "指標の例 週次閲覧店舗数",
    update: "記入例 リリースや障害の影響",
    decision: "記入例 見送った案と再検討の条件",
  };
  const href = "/products/" + id;
  const statusPanels = <div className="pair">
    <Reachability product={id} initialHealth={health} />
    <Observations title="主要指標" group={metric} help={guides.metric} />
  </div>;
  const checkPanel = <Notes title="確認事項" notes={detail ? checks : checks.slice(0, 2)} help={guides.check}>
    {!detail && checks.length > 2 && <a className="more" href={href}>確認事項をすべて見る（{checks.length}件）</a>}
  </Notes>;
  if (detail) return <>
    <Links links={links} repository={product.repository} />
    <section className="detail-band" aria-labelledby="ops-title">
      <h2 id="ops-title">運用状況</h2>
      {statusPanels}
      {checkPanel}
    </section>
    <LocalDevelopment id={id} name={name} local={product.local} showOnLoad={showLaunch} />
    <Directory id={id} name={name} resources={product.resources} />
    <section className="detail-band" aria-labelledby="log-title">
      <h2 id="log-title">運用の記録</h2>
      <div className="pair">
        <Notes title="直近の状況" notes={notes.filter(n => n.kind === "update")} help={guides.update} />
        <Notes title="判断と経緯" notes={notes.filter(n => n.kind === "decision")} help={guides.decision} />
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
    <LocalDevelopment id={id} name={name} local={product.local} compact overviewState={localState} onStatus={onLocalStatus} />
    {statusPanels}
    {checkPanel}
  </article>;
}
