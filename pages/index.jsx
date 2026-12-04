import { useCallback, useEffect, useState } from "react";
import { Layout, ProductCard, Time } from "../components/Portal";
import { readPage } from "../lib/page-data.mjs";

export const getServerSideProps = (context) => readPage(context);
export default function Home({ view }) {
  const [localStates, setLocalStates] = useState({});
  const onLocalStatus = useCallback((id, state) => setLocalStates(states => ({...states, [id]: state})), []);
  useEffect(() => {
    let active = true;
    let running = false;
    async function refresh() {
      if (running || document.visibilityState === "hidden") return;
      running = true;
      try {
        const response = await fetch("/api/local-dev?details=1");
        if (!response.ok) throw new Error();
        const statuses = await response.json();
        if (active) setLocalStates(statuses);
      } catch {
        if (active) setLocalStates(Object.fromEntries(view.products.map(p => [p.id, {state: "unavailable"}])));
      } finally {
        running = false;
      }
    }
    void refresh();
    const timer = setInterval(refresh, 10000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [view.products]);
  return (
    <Layout title="プロダクト一覧">
      <div className="heading">
        <h1>プロダクト一覧</h1>
        <div className="timestamp">
          <span>表示時刻</span>
          <Time at={view.generatedAt} />
        </div>
      </div>
      <div className="grid">
        {view.products.map((p) => (
          <ProductCard key={p.id} product={p} localState={localStates[p.id]} onLocalStatus={onLocalStatus} />
        ))}
      </div>
    </Layout>
  );
}
