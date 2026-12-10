import { useCallback, useRef, useState } from "react";
import { Layout, ProductCard, analyticsStates, kpiStates } from "../components/Portal";
import { readPage } from "../lib/page-data.mjs";

export const getServerSideProps = (context) => readPage(context);
export default function Home({ view }) {
  const [localStates, setLocalStates] = useState({});
  const onLocalStatus = useCallback((id, state) => setLocalStates(states => ({...states, [id]: state})), []);
  const [products, setProducts] = useState(view.products);
  const [logs, setLogs] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const refreshingRef = useRef(false);
  async function refresh(kind = "local") {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setRefreshing(true);
    setLogs([]);
    const targets = kind === "local" ? products : products.filter(p => kind === "kpis" ? p.metric.kpis.length > 0 : Object.values(p.analytics.configured).some(Boolean));
    for (const [index, product] of targets.entries()) {
      const label = product.name + (kind === "local" ? (product.local?.mode === "manual" ? "：手動起動の対象を確認" : "：フォルダ・プロセス・ポート・応答を確認") : kind === "kpis" ? "：本番の登録店舗数・課金店舗数を取得" : "：GA4・Search Consoleを取得");
      setLogs(rows => [...rows, label + "中（" + index + "/" + targets.length + "件完了）"]);
      let resultLabel;
      try {
        const response = await fetch(kind === "local" ? "/api/local-dev/" + product.id : (kind === "kpis" ? "/api/kpis/" : "/api/analytics/") + product.id,
          kind === "local" ? undefined : {method: "POST"});
        if (!response.ok) throw new Error();
        const result = await response.json();
        if (kind === "local") {
          setLocalStates(states => ({...states, [product.id]: result}));
          resultLabel = ({ready: "起動確認済み " + (result.url || ""), idle: "未起動", manual: "手動起動の対象", missing: "作業フォルダなし", busy: "ポート使用中", mixed: "ポートが競合", starting: "起動中", stopping: "停止中", slow: "起動に時間がかかっています", failed: "起動失敗", unhealthy: "ページ応答異常", unsupported: "未対応の環境", unavailable: "確認失敗"})[result.state] || "確認失敗";
        } else if (kind === "kpis") {
          setProducts(rows => rows.map(p => p.id === product.id ? {...p, metric: result.metric} : p));
          resultLabel = kpiStates[result.state] || "取得失敗";
        } else {
          setProducts(rows => rows.map(p => p.id === product.id ? {...p, ...result} : p));
          resultLabel = Object.entries(result.analytics.results).map(([service, value]) => (service === "ga4" ? "GA4" : "Search Console") + "：" + (analyticsStates[value.state] || "未取得")).join(" / ");
        }
      } catch {
        resultLabel = "取得失敗";
        if (kind === "local") setLocalStates(states => ({...states, [product.id]: {state: "unavailable"}}));
      }
      setLogs(rows => [...rows.slice(0, -1), product.name + "：" + resultLabel + "（" + (index + 1) + "/" + targets.length + "件完了）"]);
    }
    setRefreshing(false);
    refreshingRef.current = false;
  }
  return (
    <Layout title="プロダクト">
      <h1 className="visually-hidden">プロダクト</h1>
      <div className="local-actions">
        <button type="button" className="check-button" onClick={() => refresh("local")} disabled={refreshing}>
          local起動確認
        </button>
        <button type="button" className="check-button" onClick={() => refresh("analytics")} disabled={refreshing}>分析を取得</button>
        <button type="button" className="check-button" onClick={() => refresh("kpis")} disabled={refreshing}>主要指標を取得</button>
        <div className="refresh-progress" role="log" aria-live="polite" aria-label="取得の進捗">{logs.map((line, i) => <p className="meta" key={i}>{line}</p>)}</div>
      </div>
      <div className="grid">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} localState={localStates[p.id]} onLocalStatus={onLocalStatus} />
        ))}
      </div>
    </Layout>
  );
}
