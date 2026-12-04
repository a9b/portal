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
  const local = {
    directory: "~/Dropbox/9ualia/" + id,
    runtime: waitin ? "Node.js 24.x + npm" : "Node.js 22以上 + npm",
    installCommand: "npm install",
    devCommand: "npm run dev",
    url: "http://localhost:3000/",
    launchPort: waitin ? 3201 : 3202,
    fallbackPorts: waitin ? [3211, 3212, 3213, 3214] : [3221, 3222, 3223, 3224],
    launchUrl: "http://127.0.0.1:" + (waitin ? 3201 : 3202) + "/",
    entryUrl: "/products/" + id + "/local",
    setupGuide: waitin ? "README.md → ローカル開発" : "docs/operations/setup.md → ローカルで動かす",
    preparation: waitin
      ? "初回は README に従って Neon の開発用ブランチと .env.local を設定します。"
      : "ローカルの DB と画像保存だけでも起動できます。デモログインは .env.local に MENUTE_DEMO_LOGIN=1 を設定します。",
  };
  const resources = [
    ["環境","GitHub",repository,"製品別"],
    ["環境","Develop（ローカル）",local.entryUrl,"起動状態を確認して開く"],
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
    repository, resources, local, icon:"/icons/"+id+".png" };
});
