const services = {
  Neon: "https://console.neon.tech/",
  Vercel: "https://vercel.com/dashboard",
  Stripe: "https://dashboard.stripe.com/",
  Resend: "https://resend.com/overview",
  Sentry: "https://sentry.io/",
  Cloudflare: "https://dash.cloudflare.com/",
  "Google Cloud": "https://console.cloud.google.com/",
  "Google Drive": "https://drive.google.com/",
};
export const portalRepository = "https://github.com/a9b/portal";
export const catalog = ["waitin","menute"].map(id => {
  const waitin = id === "waitin";
  const repository = "https://github.com/9ualia/9ualia-" + id;
  const resources = [
    ["環境","GitHub",repository,"製品別"],
    ["環境","Develop（ローカル）","http://localhost:3000/","製品をポート3000で開発起動した場合のみ。ポータルがポート3000で起動中なら、先にポータルを別ポートで起動してください。固定の共有URLは未確認"],
    ["環境","Preview","https://preview." + id + ".app/","製品別"],
    ...(waitin ? [["環境","Preview 管理","https://admin.preview.waitin.app/","製品別"]] : []),
    ...Object.entries(services).map(([label, url]) => waitin && label === "Vercel"
      ? ["サービス",label,"https://vercel.com/9ualias-projects/waitin","製品別"]
      : ["サービス",label,url,"共通入口 · 個別未確認"]),
    ["SNS","Instagram",waitin ? "https://www.instagram.com/waitin.app" : "https://www.instagram.com/menute.app/","製品別"],
    ["SNS","X",waitin ? "https://x.com/waitin_app" : "https://x.com/menute_app","製品別"],
    ["分析","Search Console",waitin ? "https://search.google.com/search-console/performance/search-analytics?resource_id=sc-domain%3Awaitin.app" : "https://search.google.com/search-console",waitin ? "製品別 · 集計は未接続" : "共通入口 · 未接続"],
    ["分析","Google Analytics 4",waitin ? "https://analytics.google.com/analytics/web/#/a400017616p544147674/reports/reportinghub" : "https://analytics.google.com/",waitin ? "製品別 · 集計は未接続" : "共通入口 · プロパティ未確認・未接続"],
  ].map(([group,label,url,status])=>({group,label,url,status}));
  return { id, name:waitin?"Waitin":"menute", production:"https://"+id+".app/",
    admin:waitin?"https://admin.waitin.app/admin":"https://menute.app/admin",
    repository, resources, icon:"/icons/"+id+".png" };
});
