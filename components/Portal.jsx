import { portalRepository } from "../lib/catalog.mjs";
import Head from "next/head";
import RecordDialog, { saveRecord } from "./RecordDialog";
import { useCallback, useEffect, useId, useRef, useState } from "react";

const displayTime = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo", dateStyle: "medium", timeStyle: "short",
});
const overviewTime = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit",
});
const healthLabels = { up: "正常", down: "停止", degraded: "一部障害", unknown: "不明" };

export function Time({ at, short = false }) {
  return <time dateTime={at} title={at}>{(short ? overviewTime : displayTime).format(new Date(at))}{short ? "" : " JST"}</time>;
}

function NewTabLink(props) {
  return <a {...props} target="_blank" rel="noopener noreferrer" />;
}

const brandIcons = {
  Cloudflare: "cloudflare", GitHub: "github", "Google Analytics 4": "googleanalytics",
  "Waitin・menute 共通の OAuth 設定": "googlecloud", "Google Drive": "googledrive", "Search Console": "googlesearchconsole",
  Neon: "neon", Resend: "resend", Sentry: "sentry", Stripe: "stripe", Vercel: "vercel",
};

function BrandLink({ label, children, ...props }) {
  const icon = brandIcons[label];
  return <NewTabLink className={icon ? "brand-link" : undefined} {...props}>
    {icon && <img className="brand-icon" src={"/icons/brands/" + icon + ".svg"} width="17" height="17" alt="" aria-hidden="true" />}
    {children || label}
  </NewTabLink>;
}

export function Layout({ title, children, section = "products", productDetail = false }) {
  return <>
    <Head>
      <title>{title + " | クオリア"}</title>
      <link rel="icon" href="/icons/portal.svg" type="image/svg+xml" />
      <meta name="robots" content="noindex,nofollow" />
    </Head>
    <a className="skip" href="#main">本文へ移動</a>
    <header>
      <div className="bar">
        <a className="portal-brand" href="/" aria-label="プロダクトに戻る">
          <img src="/icons/portal.svg" width="34" height="34" alt="" />
        </a>
        <nav className="primary-nav" aria-label="ポータル">
          <a href="/" aria-current={section === "products" ? (productDetail ? "location" : "page") : undefined}>プロダクト</a>
          <a href="/cloud" aria-current={section === "cloud" ? "page" : undefined}>クラウド</a>
        </nav>
      </div>
    </header>
    <main id="main">{children}</main>
    <footer>
      <BrandLink label="GitHub" href={portalRepository}>ポータルの GitHub</BrandLink>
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

export function Links({ links, repository, labels }) {
  return <nav className="links" aria-label="主要リンク">
    {Object.entries(labels).map(([role, label]) =>
      links[role] ? (links[role].startsWith("/")
        ? <a key={role} href={links[role]}>{label}</a>
        : <NewTabLink key={role} href={links[role]}>{label}</NewTabLink>)
        : <span key={role}>{label} <small>未設定</small></span>
    )}
    <BrandLink label="GitHub" href={repository} aria-label="製品の GitHub" />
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

function Observations({ title, group, help, action, detail = false, compact = false }) {
  const pinned = (group.kpis || []).map(kpi =>
    group.items.find(item => item.key === kpi.key) ?? {...kpi, missing: true});
  const readings = [...pinned, ...group.items.filter(item => !pinned.some(kpi => kpi.key === item.key))];
  return <Panel title={title} help={help}>
    {readings.length === 0 ? <p className="empty">未取得</p> : <ObservationItems items={readings} detail={detail} compact={compact} />}
    {action}
  </Panel>;
}

function ObservationSource({ entry }) {
  const source = entry.monitor
    ? (entry.source.match(/HTTP [0-9]{3}$/)?.[0] ?? "通信失敗")
    : entry.source.replace(/^(?:Waitin|menute) 本番店舗・課金台帳（[^）]+）$/, "本番店舗・課金台帳");
  return <div className="reading-source meta" aria-label="取得日時と出典">
    <Time at={entry.observedAt} short />
    <span>{source}</span>
  </div>;
}

function ObservationItems({ items, detail = false, compact = false }) {
  const first = items[0];
  const shared = compact && items.length > 1 && !first.missing && items.every(item =>
    item.kind === "metric" && item.observedAt === first.observedAt && item.source === first.source);
  return <>
  <ul className="readings">

      {items.map(o => {
        if (o.missing) return <li className="reading-item" key={o.key}>
          <div className="reading"><strong>{o.label}</strong><span className="empty">未取得</span></div>
          {detail && <dl className="facts meta"><div><dt>定義</dt><dd>{o.definition}</dd></div></dl>}
        </li>;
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
          {compact ? (!shared && <ObservationSource entry={o} />) : <dl className="facts meta">
            <div><dt>取得日時</dt><dd><Time at={o.observedAt} /></dd></div>
            <div><dt>出典</dt><dd>{o.source}</dd></div>
            {o.kind === "metric" && <>
              <div><dt>対象期間</dt><dd>{o.period || "未登録"}</dd></div>
              <div><dt>定義</dt><dd>{o.definition || "未登録"}</dd></div>
            </>}
          </dl>}
        </li>;
      })}
  </ul>
  {shared && <ObservationSource entry={first} />}
  </>;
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

function NoteEntry({ product, kind, title, onSaved }) {
  return <RecordDialog title={title + "を追加"} buttonLabel={title + "を追加"}
    onSave={async values => onSaved(await saveRecord(product, {kind, ...values}))}>
    <label>内容<textarea name="text" rows={4} maxLength={2000} required data-first /></label>
    <label>出典<input name="source" maxLength={500} required placeholder="例 運用会議 12/4" /></label>
  </RecordDialog>;
}

function MetricEntry({ product, kpis, onSaved }) {
  const suggestions = useId();
  const [labelInput, setLabelInput] = useState("");
  const fixed = kpis.some(kpi => kpi.label === labelInput.trim());
  return <RecordDialog title="主要指標を記録" buttonLabel="指標を記録" onOpen={() => setLabelInput("")} onSave={async form => {
    const { label, value, unit, period, definition, source, observedAt, freshness } = form;
    onSaved(await saveRecord(product, {
      kind: "metric", label, value: value.trim() ? Number(value) : null,
      period, definition, source, freshForMinutes: Number(freshness),
      ...(unit.trim() ? {unit} : {}),
      ...(observedAt ? {observedAt: new Date(observedAt).toISOString()} : {}),
    }));
  }}>
    <label>指標名<input name="label" list={suggestions} maxLength={100} required data-first onChange={event => setLabelInput(event.target.value)} /></label>
    <datalist id={suggestions}>{kpis.map(kpi => <option key={kpi.key} value={kpi.label} />)}</datalist>
    <div className="record-pair">
      <label>値<input name="value" type="number" step="any" required /></label>
      <label>単位（任意）<input name="unit" maxLength={40} /></label>
    </div>
    <label>対象期間<input name="period" maxLength={500} required placeholder="例 12月5日 15:53時点" /></label>
    <label>定義<input name="definition" maxLength={500} required={!fixed} placeholder={fixed ? "登録済みの定義を使用" : undefined} /></label>
    <label>出典<input name="source" maxLength={500} required /></label>
    <div className="record-pair">
      <label>取得日時（空欄は現在）<input name="observedAt" type="datetime-local" /></label>
      <label>鮮度の目安<select name="freshness" defaultValue="10080">
        <option value="1440">1日</option><option value="10080">7日</option><option value="43200">30日</option>
      </select></label>
    </div>
  </RecordDialog>;
}

function ReachabilityHistory({ entries }) {
  const dialog = useRef(null);
  const trigger = useRef(null);
  const titleId = useId();
  return <>
    <button type="button" className="check-button secondary-button" aria-haspopup="dialog"
      ref={trigger} onClick={() => dialog.current.showModal()}>履歴</button>
    <dialog className="launch-dialog" ref={dialog} aria-labelledby={titleId}
      onClose={() => trigger.current?.focus()}>
      <div className="dialog-heading">
        <h2 id={titleId}>到達確認の履歴</h2>
        <button type="button" className="check-button secondary-button"
          onClick={() => dialog.current.close()}>閉じる</button>
      </div>
      <ul className="readings history-list">
        {entries.map(item => <li key={item.observedAt}>
          <div className="reading">
            <Time at={item.observedAt} />
            <Status tone={item.value === "up" ? "positive" : "warning"}>
              {item.value === "up" ? "到達" : "到達確認失敗"}
            </Status>
          </div>
          <p className="meta">{item.source}</p>
        </li>)}
      </ul>
    </dialog>
  </>;
}

function Reachability({ product, initialHealth, detail, targetLabel }) {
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
  return <Observations title="死活観測" group={health} compact={!detail}
    help={targetLabel ? targetLabel + "のみ" : detail ? "管理画面や業務機能の正常性を確認する機能ではありません。" : "対象は公開トップのみ"}
    action={<div className="check-actions">
      <button type="button" className="check-button" onClick={check} disabled={pending}>{targetLabel ? targetLabel + "を確認" : detail ? "今すぐ到達確認" : "公開トップを確認"}</button>
      {detail && health.history?.length > 0 && <ReachabilityHistory entries={health.history} />}
      {detail && <span className="meta">手動確認・{targetLabel || "公開トップ"}のみ</span>}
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
  if (!resources.some(r => r.group === "SNS" && r.url)) return null;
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
  unchecked: "未確認", starting: "起動中", stopping: "停止中",
  slow: "起動待ち", mixed: "接続先が競合", busy: "空きポートなし",
  dependencies: "依存関係が未準備", missing: "作業フォルダなし",
  failed: "起動失敗", unhealthy: "ページ表示エラー", unsupported: "Macで利用可能", unavailable: "状態を取得できません",
};

function LocalHelp({ local }) {
  return <Help label="ローカル開発">
    <span className="local-tooltip-line">作業フォルダ {local.directory}</span>
    <span className="local-tooltip-line">{local.runtime}</span>
    {local.installCommand && <span className="local-tooltip-line">初回 {local.installCommand}</span>}
    {local.preparation && <span className="local-tooltip-line">{local.preparation}</span>}
    <span className="local-tooltip-line">手順 {local.setupGuide}</span>
    <span className="local-tooltip-line">手動起動 {local.devCommand}　停止 Ctrl+C</span>
  </Help>;
}

const workingStates = new Set(["starting", "stopping", "slow"]);
const localProblems = {
  dependencies: "製品フォルダで依存関係を準備してから再試行してください。",
  missing: "指定の作業フォルダがこの Mac に見つかりません。",
  mixed: "同じポートで複数のアプリが動作しています。",
  busy: "候補ポートがすべて使用中です。既存のプロセスは停止しません。",
  failed: "開発サーバーが終了しました。原因を確認するにはターミナルで手動起動してください。",
  unhealthy: "ページの表示に失敗しました。開発サーバーを確認してから再試行してください。",
  slow: "起動を待っています",
};

function ManualDevelopment({name, local, compact, showOnLoad}) {
  const dialog = useRef(null);
  const button = useRef(null);
  const titleId = useId();
  useEffect(() => {
    if (showOnLoad && !dialog.current?.open) dialog.current?.showModal();
  }, [showOnLoad]);
  return <section className={compact ? "overview-local" : "detail-band local-development with-help"} aria-label={name + "のローカル開発"}>
    {!compact && <><h2>ローカル開発</h2><LocalHelp local={local} /></>}
    <div className="local-actions">
      <button className="check-button" type="button" ref={button} aria-haspopup="dialog"
        onClick={() => dialog.current.showModal()}>{local.label}</button>
    </div>
    <dialog className="launch-dialog" ref={dialog} aria-labelledby={titleId} onClose={() => button.current?.focus()}>
      <div className="dialog-heading">
        <h2 id={titleId}>{local.label}</h2>
        <button type="button" className="check-button secondary-button" onClick={() => dialog.current.close()}>閉じる</button>
      </div>
      <p>{local.preparation}</p>
      <p><code>{local.directory}</code></p>
      <p><code>{local.devCommand}</code></p>
      <p className="meta">{local.setupGuide}</p>
      {local.extra && <p className="meta">{local.extra}</p>}
    </dialog>
  </section>;
}

function LocalDevelopment(props) {
  return props.local.mode === "manual" ? <ManualDevelopment {...props} /> : <WebDevelopment {...props} />;
}

function WebDevelopment({ id, name, local, showOnLoad, compact = false, overviewState, onStatus }) {
  const [current, setCurrent] = useState({state: "unchecked"});
  const [pending, setPending] = useState(false);
  const sequence = useRef(0);
  const mutation = useRef(false);
  const dialog = useRef(null);
  const closeButton = useRef(null);
  const primaryControl = useRef(null);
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
        onStatus?.(id, next);
      }
    } catch {
      if (token === sequence.current) {
        setCurrent({state: "unavailable"});
        onStatus?.(id, {state: "unavailable"});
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
    return () => {
      ++sequence.current;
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
  const display = compact ? overviewState ?? current : current;
  const portLabel = ({url}) => url ? "localhost:" + new URL(url).port + " 開く" : "local 開く";
  const openDialog = event => showDialog(event.currentTarget);
  const dialogMessage = state === "unhealthy" && current.httpStatus
    ? "ページ表示エラー（HTTP " + current.httpStatus + "）"
    : localProblems[state] ?? (ready || state === "idle" ? "" : localLabels[state] || "確認中");
  return <section className={compact ? "overview-local" : "detail-band local-development with-help"}
    aria-label={compact ? name + "のローカル開発" : undefined} aria-labelledby={compact ? undefined : regionId} id={!compact && id === "pokoge" ? "pokoge-local" : undefined}>
    {!compact && <><h2 id={regionId}>ローカル開発</h2><LocalHelp local={local} /></>}
    <div className="local-actions">
      {display.state === "ready"
        ? <NewTabLink ref={primaryControl} href={local.entryUrl}>{portLabel(display)}</NewTabLink>
        : display.state === "checking"
          ? <span role="status">local 確認中</span>
          : <button type="button" className="check-button" ref={primaryControl}
              aria-haspopup="dialog" onClick={openDialog}>local {display.state === "idle" ? "起動" : localLabels[display.state]}</button>}
      {!compact && <button type="button" className="check-button secondary-button"
        onClick={() => void request()} disabled={pending}>ローカル状態を更新</button>}
      {!compact && display.state === "ready" && display.managed &&
        <button type="button" className="check-button secondary-button" aria-haspopup="dialog"
          onClick={openDialog}>停止</button>}
    </div>
    <dialog className="launch-dialog" ref={dialog} aria-labelledby={titleId} onClose={() => {
      const target = trigger.current;
      if (target?.isConnected) target.focus();
      else primaryControl.current?.focus();
    }}>
      <div className="dialog-heading">
        <h2 id={titleId}>{name} のローカル</h2>
        <button type="button" className="check-button secondary-button" ref={closeButton}
          onClick={() => dialog.current?.close()}>閉じる</button>
      </div>
      {dialogMessage && <p role="status" className="dialog-status meta">{dialogMessage}</p>}
      <div className="local-actions">
        {["idle", "failed"].includes(state) &&
          <button type="button" className="check-button primary-button" onClick={startAndOpen} disabled={pending}>
            {state === "idle" ? "起動して開く" : "再試行"}
          </button>}
        {ready && <NewTabLink href={local.entryUrl}>{portLabel(current)}</NewTabLink>}
        {current.managed && state !== "stopping" &&
          <button type="button" className="check-button secondary-button" onClick={() => void request("DELETE")}
            disabled={pending}>停止</button>}
        {!workingStates.has(state) && !["idle", "failed", "ready", "checking"].includes(state) &&
          <button type="button" className="check-button secondary-button" onClick={() => void request()} disabled={pending}>再確認</button>}
      </div>
    </dialog>
  </section>;
}

export const kpiStates = {updated: "取得済み", notConfigured: "集計専用接続が未設定", failed: "取得失敗（前回値を維持）"};

function KpiRefresh({id, onSaved}) {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function update() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setMessage("本番の登録店舗数・課金店舗数を取得中（0/1件完了）");
    try {
      const response = await fetch("/api/kpis/" + id, {method: "POST"});
      if (!response.ok) throw new Error();
      const result = await response.json();
      onSaved(result.metric);
      setMessage((kpiStates[result.state] || "取得失敗") + "（1/1件完了）");
    } catch { setMessage("取得失敗（前回値を維持）"); }
    finally { pending.current = false; setBusy(false); }
  }
  return <div className="check-actions">
    <button type="button" className="check-button" disabled={busy} onClick={update}>主要指標を取得</button>
    <span className="meta" role="status">{message}</span>
  </div>;
}

export const analyticsStates = {
  updated: "取得済み", notConfigured: "プロパティ未設定", authRequired: "Google認証が必要",
  forbidden: "読み取り権限・API設定を確認", failed: "取得失敗", noData: "対象期間のデータなし",
  limited: "Google側でデータが制限されています",
};

function AnalyticsLinks({ id, resources, initial, observations, onMetrics }) {
  const [analytics, setAnalytics] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function update() {
    setBusy(true);
    setMessage("取得中");
    try {
      const res = await fetch("/api/analytics/" + id, {method: "POST"});
      if (!res.ok) throw new Error();
      const result = await res.json();
      setAnalytics(result.analytics);
      onMetrics(result.metric);
      setMessage("");
    } catch { setMessage("取得失敗"); }
    finally { setBusy(false); }
  }
  if (!resources.length) return null;
  const connected = Object.values(analytics.configured).some(Boolean);
  return <Panel title="分析" help={connected ? "公開サイトの集計です。店舗の稼働指標とは別に扱います。" : undefined}>
    <ul className="resource-list">
      {resources.map(r => {
        const service = r.label === "Google Analytics 4" ? "ga4"
          : r.label === "Search Console" ? "searchConsole" : null;
        const label = service && connected ? (!analytics.configured[service] ? analyticsStates.notConfigured
          : analyticsStates[analytics.results[service]?.state] ?? "未取得") : null;
        return <li key={r.label} className="resource">
          <div className="resource-row">
            <BrandLink href={r.url} label={r.label} />
            {label && <span className="resource-type">{label}</span>}
          </div>
        </li>;
      })}
    </ul>
    {observations.length > 0 && <ObservationItems items={observations} />}
    {connected && <div className="check-actions">
      <button type="button" className="check-button" onClick={update} disabled={busy}>分析を取得</button>
      <span className="meta" role="status">{message}</span>
    </div>}
  </Panel>;
}

function Directory({ id, name, resources, analytics, observations, onMetrics }) {
  return <section className="detail-band" aria-labelledby="directory-title">
    <h2 id="directory-title">関連リンク</h2>
    <div className="directory">
      {["環境", "サービス", "SNS", "分析"].map(group =>
        group === "SNS" ? <SocialLinks key={group} name={name} resources={resources} /> :
        group === "分析" ? <AnalyticsLinks key={group} id={id} initial={analytics}
          resources={resources.filter(r => r.group === group)} observations={observations} onMetrics={onMetrics} /> :
        <Panel key={group} title={group}>
          <ul className="resource-list">
            {resources.filter(r => r.group === group && !["GitHub", "Develop（ローカル）"].includes(r.label)).map(r => {
              return <li key={r.label} className="resource">
                <div className="resource-row">
                  {r.url ? <BrandLink href={r.url} label={r.label} /> : <span>{r.label}</span>}
                </div>
              </li>;
            })}
          </ul>
        </Panel>
      )}
    </div>
  </section>;
}

function GameDirectory({ games }) {
  const published = games.items.filter(game => game.publicUrl).length;
  return <section className="detail-band" id="games" aria-labelledby="games-title">
    <div className="game-list-heading"><h2 id="games-title">ゲーム一覧 <small>{games.items.length}本</small></h2>
      {games.localAvailable && <a href="#pokoge-local">ローカル試遊</a>}</div>
    <p className="meta">配信中 {published}本 {games.localAvailable
      ? "・公開未確認 " + (games.items.length - published) + "本"
      : "・ローカル台帳を取得できません"}</p>
    <p className="meta">配信確認 <Time at={games.source.publishedObservedAt} short /> · {games.source.published}</p>
    <ul className="game-list">
      {games.items.map(game => <li key={game.id} className="game-row" data-game-id={game.id}>
        <div className="game-name">
          <strong>{game.title}</strong>
          <span className="meta">{game.publishedVersion ? "公開版 " + game.publishedVersion : "公開未確認"}</span>
        </div>
        <div className="game-links">
          {game.publicUrl && <NewTabLink href={game.publicUrl} aria-label={game.title + "の公開ページ"}>公開ページ</NewTabLink>}
          {game.adminUrl && <NewTabLink href={game.adminUrl} aria-label={game.title + "の管理画面"}>管理画面</NewTabLink>}
          {!game.publicUrl && game.localVersion && <a href="#pokoge-local">ローカル試遊</a>}
        </div>
      </li>)}
    </ul>
  </section>;
}

export function ProductCard({ product, detail = false, showLaunch = false, localState, onLocalStatus }) {
  const { id, name, links, health } = product;
  const [editedMetric, setEditedMetric] = useState(null);
  const metric = editedMetric ?? product.metric;
  const analyticsMetrics = metric.items.filter(item => item.sourceService);
  const operationsMetrics = metric.items.filter(item => !item.sourceService);
  const [editedNotes, setEditedNotes] = useState(null);
  const notes = editedNotes ?? product.notes;
  const noteEntry = (kind, title) => detail
    ? <NoteEntry product={id} kind={kind} title={title} onSaved={setEditedNotes} />
    : null;
  const checks = notes.filter(n => n.kind === "check");
  const guides = {
    check: "記入例 承認担当と回答期限",
    metric: metric.kpis.length ? "集計時点の店舗数" : "対象期間と出典を記録",
    update: "記入例 リリースや障害の影響",
    decision: "記入例 見送った案と再検討の条件",
  };
  const href = "/products/" + id;
  const showMetrics = detail || metric.kpis.length > 0 || operationsMetrics.length > 0;
  const statusPanels = (showMetrics || product.reachability) && <div className={showMetrics && product.reachability ? "pair" : "single-status"}>
    {product.reachability && <Reachability product={id} initialHealth={health} detail={detail} targetLabel={product.reachability.label} />}
    {showMetrics && <Observations title="主要指標" group={{items: operationsMetrics, kpis: metric.kpis}} help={guides.metric} detail={detail} compact={!detail}
      action={detail ? <>{metric.kpis.length > 0 && <KpiRefresh id={id} onSaved={setEditedMetric} />}<MetricEntry product={id} kpis={metric.kpis || []} onSaved={setEditedMetric} /></> : undefined} />}
  </div>;
  const checkPanel = (detail || checks.length > 0) && <Notes title="確認事項" notes={detail ? checks : checks.slice(0, 2)} help={guides.check}>
    {noteEntry("check", "確認事項")}
    {!detail && checks.length > 2 && <a className="more" href={href}>確認事項をすべて見る（{checks.length}件）</a>}
  </Notes>;
  if (detail) return <>
    <Links links={links} repository={product.repository} labels={product.linkLabels} />
    {product.games && <GameDirectory games={product.games} />}
    <section className="detail-band" aria-labelledby="ops-title">
      <h2 id="ops-title">運用状況</h2>
      {statusPanels}
      {checkPanel}
    </section>
    <LocalDevelopment id={id} name={name} local={product.local} showOnLoad={showLaunch} />
    <Directory id={id} name={name} resources={product.resources} analytics={product.analytics} observations={analyticsMetrics} onMetrics={setEditedMetric} />
    <section className="detail-band" aria-labelledby="log-title">
      <h2 id="log-title">運用の記録</h2>
      <div className="pair">
        <Notes title="直近の状況" notes={notes.filter(n => n.kind === "update")} help={guides.update}>{noteEntry("update", "直近の状況")}</Notes>
        <Notes title="判断と経緯" notes={notes.filter(n => n.kind === "decision")} help={guides.decision}>{noteEntry("decision", "判断と経緯")}</Notes>
      </div>
    </section>
  </>;
  return <article className="card">
    <div className="cardhead">
      <div className="product-heading">
        <img src={product.icon} width="38" height="38" alt="" />
        <h2><a href={href}>{name}</a></h2>
      </div>
    </div>
    <div className="overview-actions">
      <Links links={links} repository={product.repository} labels={product.linkLabels} />
      <LocalDevelopment id={id} name={name} local={product.local} compact overviewState={localState} onStatus={onLocalStatus} />
    </div>
    {statusPanels}
    {Object.values(product.analytics.configured).some(Boolean) && <Panel title="分析">
      {["ga4", "searchConsole"].filter(service => product.analytics.configured[service]).map(service => {
        const items = analyticsMetrics.filter(item => item.sourceService === service);
        const periods = [...new Set(items.map(item => item.period).filter(Boolean))];
        const result = product.analytics.results[service];
        return <div key={service}>
          <p className="meta">{service === "ga4" ? "GA4" : "Search Console"}：{analyticsStates[result?.state] ?? "未取得"}</p>
          {periods.map(period => <p className="meta" key={period}>{period}</p>)}
          {items.length > 0 && <ObservationItems items={items} compact />}
        </div>;
      })}
    </Panel>}
    {checkPanel}
  </article>;
}
