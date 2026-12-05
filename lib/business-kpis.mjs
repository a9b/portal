const scope = {
  waitin: "既知のシード店舗（demo-store）を除く",
  menute: "シードのデモ所有者（demo-owner）の店舗を除く",
};

export function businessKpis(product) {
  const exclusion = scope[product];
  if (typeof exclusion !== "string") return [];
  return [
    {key:"registered_stores", label:"登録店舗数", unit:"店舗",
      definition:"本番の店舗台帳に残る店舗の総数（公開・停止状態を問わない）。" + exclusion + "。"},
    {key:"paying_stores", label:"課金店舗数", unit:"店舗",
      definition:"有効なStripe有料契約がある登録店舗数。試用・手動無料・支払遅延・解約済みは除く。"},
  ];
}

export function kpiSummary(product, metricItems) {
  return businessKpis(product).map(kpi => {
    const observation = metricItems.find(item => item.key === kpi.key && !item.sourceService);
    return {...kpi, availability: observation ? "observed" : "missing"};
  });
}
