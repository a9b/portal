import { useCallback, useRef, useState } from "react";
import { Layout, ProductCard } from "../components/Portal";
import { readPage } from "../lib/page-data.mjs";

export const getServerSideProps = (context) => readPage(context);
export default function Home({ view }) {
  const [localStates, setLocalStates] = useState({});
  const onLocalStatus = useCallback((id, state) => setLocalStates(states => ({...states, [id]: state})), []);
  const [refreshing, setRefreshing] = useState(false);
  const refreshingRef = useRef(false);
  async function refresh() {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setRefreshing(true);
    try {
      const response = await fetch("/api/local-dev?details=1");
      if (!response.ok) throw new Error();
      setLocalStates(await response.json());
    } catch {
      setLocalStates(Object.fromEntries(view.products.map(p => [p.id, {state: "unavailable"}])));
    } finally {
      refreshingRef.current = false;
      setRefreshing(false);
    }
  }
  return (
    <Layout title="プロダクト">
      <h1 className="visually-hidden">プロダクト</h1>
      <div className="local-actions">
        <button type="button" className="check-button" onClick={refresh} disabled={refreshing}>
          {refreshing ? "ローカル状態を確認中" : "ローカル状態を更新"}
        </button>
      </div>
      <div className="grid">
        {view.products.map((p) => (
          <ProductCard key={p.id} product={p} localState={localStates[p.id]} onLocalStatus={onLocalStatus} />
        ))}
      </div>
    </Layout>
  );
}
