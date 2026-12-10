const services = {
  Neon: "https://console.neon.tech/",
  Vercel: "https://vercel.com/dashboard",
  Stripe: "https://dashboard.stripe.com/",
  Resend: "https://resend.com/overview",
  Sentry: "https://sentry.io/",
  Cloudflare: "https://dash.cloudflare.com/",
  "Google Drive": "https://drive.google.com/",
};
const productServices = {
  waitin: {
    Neon: "https://console.neon.tech/app/projects/dawn-waterfall-90558244",
    Vercel: "https://vercel.com/9ualias-projects/waitin",
    Stripe: "https://dashboard.stripe.com/acct_1TdqO7LkvYdpele4/dashboard",
    Resend: "https://resend.com/domains/48e41635-4d9d-4678-be47-431d3daa587a",
    Sentry: "https://9ualia.sentry.io/settings/projects/waitin/",
  },
  menute: {
    Neon: "https://console.neon.tech/app/projects/dry-sun-97273945",
    Vercel: "https://vercel.com/9ualias-projects/menute",
    Stripe: "https://dashboard.stripe.com/acct_1UfecMIvn4BBMIzV/dashboard",
    Sentry: "https://9ualia.sentry.io/settings/projects/menute/",
    Cloudflare: "https://dash.cloudflare.com/f5018c8ca03cf1b38aec95cdaeee34dc/menute.app/dns/records",
  },
};
export const portalRepository = "https://github.com/a9b/portal";
const saas = ["waitin","menute"].map(id => {
  const waitin = id === "waitin";
  const ga4Property = waitin ? "544147674" : "567287417";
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
    ["環境","Preview 管理","https://preview." + id + ".app/admin","製品別"],
    ...Object.entries(services).map(([label, url]) => {
      const exact = productServices[id]?.[label];
      return ["サービス", label, exact || url, exact ? "製品別" : "共通入口 · 個別未確認"];
    }),
    ["SNS","Instagram",waitin ? "https://www.instagram.com/waitin.app" : "https://www.instagram.com/menute.app/","製品別"],
    ["SNS","X",waitin ? "https://x.com/waitin_app" : "https://x.com/menute_app","製品別"],
    ["分析","Search Console","https://search.google.com/search-console/performance/search-analytics?resource_id=sc-domain%3A" + id + ".app","製品別"],
    ["分析","Google Analytics 4","https://analytics.google.com/analytics/web/#/" + (waitin ? "a400017616" : "a418540730") + "p" + ga4Property + "/reports/reportinghub","製品別"],
    ["分析","Waitin・menute 共通の OAuth 設定","https://console.cloud.google.com/apis/credentials?project=menute","共通設定"],
  ].map(([group,label,url,status])=>({group,label,url,status}));
  return { id, ga4Property, searchConsoleProperty: "sc-domain:" + id + ".app", name:waitin?"Waitin":"menute", production:"https://"+id+".app/",
    admin:waitin?"https://admin.waitin.app/admin":"https://menute.app/admin",
    repository, resources, local, monitor:true, icon:"/icons/"+id+".png" };
});

const resourceLinks = rows => rows.map(([group, label, url]) => ({group, label, url, status:"製品別"}));
const repo = name => "https://github.com/9ualia/" + name;
function project({id, name, source, repository = repo(source.split("/").at(-1)), local, links = [], ...metadata}) {
  const entryUrl = "/products/" + id + "/local";
  return {id, name, repository, ...metadata, local: {
    directory: "~/Dropbox/9ualia/" + source, entryUrl, ...local,
  }, resources: resourceLinks([
    ["環境", "GitHub", repository], ["環境", "Develop（ローカル）", entryUrl], ...links,
  ])};
}

export const catalog = [...saas,
  project({
    id:"kids-ski", name:"Kids-SKi", source:"kids-ski",
    ga4Property:"469571763", searchConsoleProperty:"sc-domain:gala-kidsschool.com",
    repository:"https://github.com/9ualia/sps-kids-school", icon:"/icons/kids-ski.webp",
    production:"https://gala-kidsschool.com/",
    admin:"https://dash.cloudflare.com/f5018c8ca03cf1b38aec95cdaeee34dc/workers/services/view/gala-kidsschool-staging/production",
    adminLabel:"Cloudflare（確認環境）", monitor:false,
    local:{mode:"wrangler", runtime:"Node.js + npm + Wrangler 4.171.1",
      installCommand:"npm ci", devCommand:"npm run dev", url:"http://localhost:8898/",
      launchPort:3205, fallbackPorts:[3251,3252,3253,3254],
      setupGuide:"docs/reference/cloudflare-deploy.md → ローカルとステージング",
      preparation:"初回は作業フォルダで npm ci を実行します。手動で起動する場合は npm run dev、終了は Ctrl+C"},
    links:[
      ["環境","Preview（Cloudflare認証）","https://gala-kidsschool-staging.9ualia.workers.dev/"],
      ["環境","デプロイ履歴","https://dash.cloudflare.com/f5018c8ca03cf1b38aec95cdaeee34dc/workers/services/view/gala-kidsschool-staging/production/builds"],
      ["サービス","STORES 予約（公開）","https://galakids-ski2019.stores.jp/reserve/galakidsski"],
      ["分析","Google Analytics 4","https://analytics.google.com/analytics/web/#/a419221820p469571763/reports/intelligenthome"],
      ["分析","Search Console","https://search.google.com/search-console/performance/search-analytics?resource_id=sc-domain%3Agala-kidsschool.com"],
    ],
  }),

  project({
    id:"roblox-tamaire", name:"Bowl Brawl", source:"roblox/roblox_tamaire",
    icon:"/icons/bowl-brawl.svg", production:"https://www.roblox.com/games/93568747351808",
    productionLabel:"本番ゲーム（非公開）", admin:"https://create.roblox.com/dashboard/creations",
    adminLabel:"Creator Dashboard", monitor:false,
    local:{mode:"manual", label:"Studio 手順", runtime:"Roblox Studio + Rojo",
      devCommand:"rojo serve match.project.json", setupGuide:"README.md → 開発の流れ",
      preparation:"Studio で Preview を開き Rojo プラグインで接続。本番の Place は開かない",
      extra:"プレイヤーデータ管理は python3 scripts/admin/admin_server.py で手動起動"},
    links:[
      ["環境","Preview（非公開）","https://www.roblox.com/games/100817047861620"],
      ["サービス","Roblox Creator Hub","https://create.roblox.com/"],
      ["サービス","Rojo","https://rojo.space/"],
    ],
  }),
  project({
    id:"rowdeck", name:"Rowdeck", source:"9ualia-rowdeck", icon:"/icons/rowdeck.png",
    production:"https://play.google.com/store/apps/details?id=com.qualia.rowdeck", productionLabel:"Google Play",
    admin:"https://accounts.google.com/ServiceLogin?service=androiddeveloper&continue=https%3A%2F%2Fplay.google.com%2Fconsole%2Fdeveloper%2F", adminLabel:"Play Console にログイン",
    monitor:false,
    local:{mode:"manual", label:"Android 手順", runtime:"Android Studio + JDK 21",
      devCommand:"./gradlew installDebug", setupGuide:"docs/reference/development.md → エミュレーターでの確認",
      preparation:"Android Studio で作業フォルダを開き エミュレーターまたは実機を選択"},
    links:[
      ["環境","内部テスト","https://play.google.com/apps/internaltest/4701724981409566356"],
      ["環境","サポートページ","https://rowdeck.9ualia.workers.dev/"],
      ["環境","プライバシーポリシー","https://rowdeck.9ualia.workers.dev/privacy/"],
      ["サービス","Notion インテグレーション","https://app.notion.com/developers/connections"],
      ["サービス","Cloudflare","https://dash.cloudflare.com/"],
    ],
  }),
  project({
    id:"9ualia-website", name:"クオリア公式サイト", source:"9ualia-website", icon:"/icons/9ualia-website.png",
    production:"https://about.9ualia.com/", admin:"https://app.netlify.com/projects/objective-ramanujan-0df154/overview",
    adminLabel:"Netlify", monitor:true,
    local:{mode:"gatsby", runtime:"Node.js 24.x + Yarn", installCommand:"yarn install",
      devCommand:"yarn start", url:"http://localhost:8000/", launchPort:3203, fallbackPorts:[3231,3232,3233,3234],
      setupGuide:"README.md → 開発テスト"},
    links:[
      ["環境","デプロイ履歴","https://app.netlify.com/projects/objective-ramanujan-0df154/deploys"],
      ["サービス","フォーム通知設定","https://app.netlify.com/projects/objective-ramanujan-0df154/forms?tab=notifications"],
      ["分析","Search Console","https://search.google.com/search-console/performance/search-analytics?resource_id=sc-domain%3Aabout.9ualia.com"],
      ["分析","Google Analytics","https://analytics.google.com/analytics/web/?authuser=2#/report-home/a174223057w241732467p225427138"],
    ],
  }),
  project({
    id:"pokoge", name:"Pokoge", source:"pokoge", icon:"/icons/pokoge.svg",
    production:"/products/pokoge#games", productionLabel:"ゲーム一覧",
    monitor:false,
    admin:"https://pokoge.com/pdp/console?p=games", adminLabel:"マイゲーム",
    local:{mode:"pokoge-preview", runtime:"Python 3", devCommand:"python3 scripts/playtest-server.py",
      url:"http://localhost:4500/games/", page:"/games/", launchPort:3204, fallbackPorts:[3241,3242,3243,3244],
      setupGuide:"README.md → ゲームごとの独立管理",
      preparation:"ローカル試遊一覧からゲームを選択"},
    links:[
      ["サービス","Pokoge 開発仕様","https://pokoge.com/pdp/docs"],
      ["サービス","Pokoge 開発者ニュース","https://pokoge.com/pdp/news"],
    ],
  }),
];
