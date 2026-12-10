import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer, request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";

const dir = mkdtempSync(join(tmpdir(), "portal-smoke-"));
const listener = createServer();
listener.listen(0, "127.0.0.1");
await once(listener, "listening");
const port = listener.address().port;
await new Promise((resolve) => listener.close(resolve));
const env = {
  ...process.env,
  PORT: String(port),
  PORTAL_DB: join(dir, "test.sqlite"),
  PORTAL_GOOGLE_CREDENTIALS: join(dir, "no-google-credentials.json"),
  PORTAL_KPI_CREDENTIALS: join(dir, "no-kpi-credentials.json"),
  NEXT_TELEMETRY_DISABLED: "1",
};
const dev = process.argv.includes("--dev");
const child = spawn("npm", dev ? ["start"] : ["run", "start:production"], {
  env,
  detached: true,
  stdio: ["ignore", "pipe", "pipe"],
});
let log = "";
child.stdout.on("data", (chunk) => {
  log += chunk;
});
child.stderr.on("data", (chunk) => {
  log += chunk;
});
const closed = once(child, "exit");
const url = "http://127.0.0.1:" + port;
try {
  for (let i = 0; i < 240 && !log.includes("Portal: "); i++) {
    if (child.exitCode !== null) throw new Error(log);
    await delay(125);
  }
  assert.ok(log.includes("Portal: "), log);
  const read = async (path) => {
    const response = await fetch(url + path);
    assert.equal(response.status, 200, path + ": " + log);
    return response;
  };
  const home = await (await read("/")).text();
  assert.match(home, /href="\/cloud"/);
  assert.match(home, /local起動確認/);
  assert.match(home, /取得の進捗/);
  assert.match(home, /分析を取得/);
  assert.match(home, /主要指標を取得/);
  assert.equal((await fetch(url + "/api/kpis/waitin")).status, 405);
  assert.equal((await fetch(url + "/api/kpis/waitin", {method: "POST", headers: {origin: "https://evil.test"}})).status, 403);
  const missingKpis = await fetch(url + "/api/kpis/waitin", {method: "POST", headers: {origin: url}});
  assert.equal(missingKpis.status, 200);
  assert.equal((await missingKpis.json()).state, "notConfigured");
  assert.match(home.replace(/<!--.*?-->/g, ""), /local 未確認/);
  assert.doesNotMatch(home, /local 確認中/);
  const cloud = await (await read("/cloud")).text();
  assert.match(cloud, /Google Cloud（GCP）/);
  assert.match(cloud, /AWS コンソール/);
  assert.doesNotMatch(cloud, /menute プロジェクト|project=menute|共通の OAuth 設定/);
  assert.match(cloud, /Google Cloud（GCP）/);
  assert.match(cloud, /Cloudflare ドメイン/);
  assert.match(cloud, /gala-kidsschool\.com/);
  assert.ok((await (await read("/api/context")).json()).domains.items.some(item=>item.name==="gala-kidsschool.com"));
  assert.match(cloud, /<a href="\/"[^>]*>プロダクト<\/a>/);
  assert.match(cloud, /href="\/cloud" aria-current="page"/);
  assert.match(home, /href="\/" aria-current="page"/);
  assert.doesNotMatch(cloud, /公開障害を確認|個別の障害・請求は各コンソールで確認/);
  assert.doesNotMatch(home, /運営ポータル|プロダクト一覧|>詳細<\/a>/);
  assert.match(home, /rel="icon" href="\/icons\/portal.svg"/);
  await read("/icons/portal.svg");
  assert.equal((await fetch(url + "/api/cloud-health/gcp",{method:"POST",headers:{origin:url}})).status,404);
  assert.doesNotMatch(home, /<span class="local">ローカル<\/span>|表示時刻/);
  const rows = [...home.matchAll(/<div class="overview-actions">([\s\S]*?)<dialog/g)];
  assert.equal(rows.length, 7);
  for (const [, row] of rows) assert.match(row, /主要リンク[\s\S]*overview-local/);
  assert.match(home, /href="\/products\/waitin"/);
  assert.match(home, /href="\/products\/menute"/);
  assert.match(home, /未取得/);
  const cards = [...home.split('<script id="__NEXT_DATA__"',1)[0].matchAll(/<article class="card">([\s\S]*?)<\/article>/g)].map(m=>m[1]);
  assert.equal(cards.length,7);
  assert.ok(cards.every(card=>!/確認事項|未登録/.test(card)));
  for (const card of cards) {
    if (/href="\/products\/(waitin|menute)"/.test(card)) {
      assert.match(card,/主要指標/);
      assert.match(card,/登録店舗数/);
      assert.match(card,/課金店舗数/);
      assert.match(card,/未取得/);
    } else {
      assert.doesNotMatch(card,/主要指標/);
    }
  }

  assert.equal((home.match(/class="overview-local"/g) ?? []).length, 7);
  assert.equal((home.replace(/<!--.*?-->/g, "").match(/>local 未確認<\/button>/g) ?? []).length, 5);
  assert.doesNotMatch(home, /起動済み|>起動管理<\/button>/);
  assert.equal((await fetch(url + "/api/local-dev", {method: "POST"})).status, 405);
  const summary = await (await read("/api/local-dev")).json();
  assert.deepEqual(Object.keys(summary).sort(), ["9ualia-website", "kids-ski", "menute", "pokoge", "roblox-tamaire", "rowdeck", "waitin"]);
  assert.ok(home.includes("https://github.com/a9b/portal"));
  assert.ok(home.includes("https://waitin.app/"));
  assert.ok(home.includes("https://menute.app/admin"));
  const context = await (await read("/api/context")).json();
  for (const [id, label, mode] of [
    ["kids-ski", "Cloudflare（確認環境）", "wrangler"],
    ["roblox-tamaire", "Studio 手順", "manual"], ["rowdeck", "Android 手順", "manual"],
    ["9ualia-website", "Netlify", "gatsby"], ["pokoge", "マイゲーム", "pokoge-preview"],
  ]) {
    const html = await (await read("/products/" + id)).text();
    assert.ok(html.includes(label));
    const product = context.products.find(product => product.id === id);
    assert.equal(product.local.mode, mode);
    assert.equal(product.metric.kpis.length, 0);
    assert.equal(product.analytics.configured.ga4, id === "kids-ski");
    if (id !== "9ualia-website") {
      assert.doesNotMatch(html,/死活観測|今すぐ到達確認/);
      assert.equal(product.reachability,null);
      assert.equal((await fetch(url+"/api/reachability/"+id,{method:"POST",headers:{origin:url}})).status,404);
    } else {
      assert.match(html,/今すぐ到達確認/);
    }
    await read(product.icon);
    if (id === "kids-ski") {
      assert.equal(product.links.production, "https://gala-kidsschool.com/");
      assert.equal(product.local.directory, "~/Dropbox/9ualia/kids-ski");
      assert.match(html, /a419221820p469571763/);
      assert.match(html, /sc-domain%3Agala-kidsschool.com/);
      assert.match(html, /分析を取得/);
      assert.match(html, /https:\/\/github.com\/9ualia\/sps-kids-school/);
      assert.match(html, /Preview（Cloudflare認証）/);
      assert.match(html, /gala-kidsschool-staging.9ualia.workers.dev/);
    }
    if (mode === "manual") {
      assert.equal(summary[id], "manual");
      const manual = await fetch(url + "/api/local-dev/" + id, {method:"POST", headers:{origin:url}});
      assert.deepEqual(await manual.json(), {state:"manual"});
    }
  }
  assert.doesNotMatch(await (await read("/products/roblox-tamaire")).text(), /今すぐ到達確認/);
  const pokogePage = await (await read("/products/pokoge")).text();
  assert.match(pokogePage, /id="games"/);
  assert.match(pokogePage, /href="https:\/\/pokoge.com\/pdp\/console\?p=games"/);
  const games = context.products.find(product=>product.id==="pokoge").games;
  assert.equal(games.items.filter(game=>game.publicUrl).length, 25);
  for(const game of games.items) assert.ok(pokogePage.includes('data-game-id="'+game.id+'"'));
  assert.match(await (await read("/products/rowdeck")).text(), /Play Console にログイン/);
  assert.match(await (await read("/products/9ualia-website")).text(), /forms\?tab=notifications/);
  for (const id of ["waitin", "menute"]) {
    const page = await (await read("/products/" + id)).text();
    for (const expected of [
      "https://github.com/9ualia/9ualia-" + id,
      "https://preview." + id + ".app/",
      "https://search.google.com/search-console",
      "https://analytics.google.com/",
      "/icons/" + id + ".png",
    ]) assert.ok(page.includes(expected), expected);
    const verifiedLinks = id === "waitin" ? [
      "https://preview.waitin.app/admin",
      "https://console.neon.tech/app/projects/dawn-waterfall-90558244",
      "https://dashboard.stripe.com/acct_1TdqO7LkvYdpele4/dashboard",
      "https://resend.com/domains/48e41635-4d9d-4678-be47-431d3daa587a",
      "https://9ualia.sentry.io/settings/projects/waitin/",
    ] : [
      "https://console.neon.tech/app/projects/dry-sun-97273945",
      "https://vercel.com/9ualias-projects/menute",
      "https://dashboard.stripe.com/acct_1UfecMIvn4BBMIzV/dashboard",
      "https://9ualia.sentry.io/settings/projects/menute/",
      "/menute.app/dns/records",
      "https://console.cloud.google.com/apis/credentials?project=menute",
    ];
    for (const link of verifiedLinks) assert.ok(page.includes(link), link);
    const oauthUrl = "https://console.cloud.google.com/apis/credentials?project=menute";
    const oauth = context.products.find(product=>product.id===id).resources.filter(resource=>resource.url===oauthUrl);
    assert.deepEqual(oauth.map(({group,label})=>[group,label]),[["分析","Waitin・menute 共通の OAuth 設定"]]);
    assert.match(page,/Waitin・menute 共通の OAuth 設定<\/a><\/div>/);

    assert.doesNotMatch(page, /<span class="resource-type">(?:共通入口[^<]*|製品別)<\/span>/);
    const branded = ["cloudflare","github","googleanalytics","googlecloud","googledrive",
      "googlesearchconsole","neon","resend","sentry","stripe","vercel"];
    for (const icon of branded) {
      const path = "/icons/brands/" + icon + ".svg";
      assert.ok(page.includes(path), path);
      const res = await read(path);
      assert.match(res.headers.get("content-type"), /image\/svg\+xml/);
    }
    const socialAccounts = [
      ["Instagram", "https://www.instagram.com/" + id + ".app" + (id === "menute" ? "/" : "")],
      ["X", "https://x.com/" + id + "_app"],
    ];
    const name = id === "waitin" ? "Waitin" : "menute";
    for (const [label, account] of socialAccounts) {
      assert.ok(page.includes(
        'class="social-link" href="' + account + '" aria-label="' + name + 'の' + label + '" title="' +
        name + 'の' + label + '" target="_blank" rel="noopener noreferrer"><svg',
      ), account);
    }
    assert.doesNotMatch(page, /公式アカウント未確認/);
    assert.match(page, /<h2 id="[^"]+">ローカル開発<\/h2>/);
    assert.ok(page.includes("~/Dropbox/9ualia/" + id));
    assert.match(page, /aria-label="ローカル開発の補足"/);
    assert.match(page.replace(/<!--.*?-->/g, ""), />local 未確認<\/button>/);
    assert.doesNotMatch(page, /起動済み|>起動管理<\/button>/);
    assert.match(page, /<dialog class="launch-dialog" aria-labelledby="[^"]+">/);
    assert.doesNotMatch(page, /href="[^"]*manage=1"/);
    const stateUrl = url + "/api/local-dev/" + id;
    assert.equal((await fetch(stateUrl, {method: "POST"})).status, 403);
    assert.equal((await fetch(stateUrl, {method: "DELETE", headers: {origin: "https://outside.invalid"}})).status, 403);
    const launchPage = await fetch(url + "/products/" + id + "/local", {redirect: "manual"});
    assert.equal(launchPage.status, 307);
    const legacy = await fetch(url + "/products/" + id + "/local?manage=1", {redirect: "manual"});
    assert.equal(legacy.headers.get("location"), "/products/" + id + "?launch=1");
    const icon = await read("/icons/" + id + ".png");
    assert.match(icon.headers.get("content-type"), /image\/png/);
  }
  const waitinDirectory = await (await read("/products/waitin")).text();
  assert.match(waitinDirectory, /resource_id=sc-domain%3Awaitin.app/);
  assert.match(waitinDirectory, /a400017616p544147674/);
  assert.match(await (await read("/products/menute")).text(), /#\/a418540730p567287417\/reports\/reportinghub/);
  assert.match(waitinDirectory, /今すぐ到達確認/);
  assert.match(waitinDirectory, /<button type="button" aria-label="主要指標の補足" aria-describedby="[^"]+"/);
  assert.match(waitinDirectory, /role="tooltip" hidden=""/);
  assert.match(waitinDirectory, /<a href="https:\/\/waitin.app\/" target="_blank" rel="noopener noreferrer">/);
  assert.match(waitinDirectory, /href="\/api\/context" target="_blank"/);
  assert.match(waitinDirectory, /<a href="\/"[^>]*>プロダクト<\/a>/);
  assert.doesNotMatch(waitinDirectory, /<details/);
  assert.ok(waitinDirectory.indexOf("運用状況") < waitinDirectory.indexOf("関連リンク"));
  assert.equal((await fetch(url + "/api/reachability/waitin")).status, 405);
  assert.equal((await fetch(url + "/api/reachability/waitin", {method: "POST"})).status, 403);
  assert.equal((await fetch(url + "/api/reachability/waitin", {
    method: "POST", headers: {origin: "https://foreign.invalid"},
  })).status, 403);
  assert.equal((await fetch(url + "/api/reachability/unknown", {
    method: "POST", headers: {origin: url},
  })).status, 404);
  const analytics = url + "/api/analytics/";
  assert.equal((await fetch(analytics + "waitin")).status, 405);
  assert.equal((await fetch(analytics + "waitin", {method:"POST", headers:{origin:"https://foreign.invalid"}})).status, 403);
  assert.equal((await fetch(analytics + "unknown", {method:"POST", headers:{origin:url}})).status, 404);
  const analyticsResult = await fetch(analytics + "waitin", {method:"POST", headers:{origin:url}});
  assert.equal(analyticsResult.status, 200);
  const report = await analyticsResult.json();
  assert.equal(report.analytics.results.ga4.state, "authRequired");
  assert.equal(report.analytics.results.searchConsole.state, "authRequired");
  assert.equal(report.metric.items.length, 0);
  assert.match(await (await read("/products/waitin")).text(), /Google認証が必要/);
  const records = url + "/api/records/waitin";
  const write = (data, origin = url) => fetch(records, {
    method: "POST", headers: {origin, "content-type": "application/json"}, body: JSON.stringify(data),
  });
  assert.equal((await fetch(records)).status, 405);
  const note = {kind:"check", text:"未回答を確認", source:"定例会"};
  assert.equal((await write(note, "https://outside.invalid")).status, 403);
  assert.equal((await write({...note, source:" "})).status, 400);
  assert.equal((await write(note)).status, 201);
  assert.match(await (await read("/products/waitin")).text(), /未回答を確認/);
  const manual = {kind:"metric", label:"週次店舗数", value:0, unit:"店舗", source:"検証台帳",
    definition:"利用が1件以上の店舗数", period:"4月20日〜26日", freshForMinutes:10080};
  assert.equal((await write({...manual, value:null})).status, 400);
  assert.equal((await write({...manual, definition:" "})).status, 400);
  assert.match(home, /登録店舗数/);
  assert.match(home, /課金店舗数/);
  const kpiInput = {...manual, label:"課金店舗数", value:-1};
  assert.equal((await write(kpiInput)).status, 400);
  const writtenMetric = await write(manual);
  assert.equal(writtenMetric.status, 200);
  assert.equal((await writtenMetric.json()).items[0].value, 0);
  assert.equal((await write({...manual, value:99, observedAt:"2026-04-01T00:00:00Z"})).status, 409);
  const updatedHome = (await (await read("/")).text()).split('<script id="__NEXT_DATA__"', 1)[0];
  assert.match(updatedHome, /週次店舗数/);
  assert.match(updatedHome, /検証台帳/);
  assert.match(updatedHome, /未回答を確認/);
  assert.equal((await fetch(url+"/api/records/rowdeck",{
    method:"POST",headers:{origin:url,"content-type":"application/json"},
    body:JSON.stringify({...manual,label:"テスト端末数",unit:"台",definition:"検証に使用した端末数"})
  })).status,200);
  const afterAdding = (await (await read("/")).text()).split('<script id="__NEXT_DATA__"',1)[0];
  assert.match(afterAdding,/テスト端末数/);
  assert.doesNotMatch(updatedHome, /利用が1件以上の店舗数|4月20日〜26日/);
  const metricDetail = await (await read("/products/waitin")).text();
  assert.match(metricDetail, /利用が1件以上の店舗数/);
  assert.match(metricDetail, /4月20日〜26日/);
  const api = await read("/api/context");
  assert.match(api.headers.get("cache-control"), /no-store/);
  const fromApi = (await api.json()).products[0];
  assert.equal(fromApi.health.availability, "missing");
  assert.equal(fromApi.notes[0].text, note.text);
  assert.equal(fromApi.metric.items[0].value, 0);
  assert.deepEqual(fromApi.metric.kpis.map(k=>[k.key,k.availability]), [["registered_stores","missing"],["paying_stores","missing"]]);
  execFileSync("npm", ["run", "import", "--", "examples/waitin.sample.json"], {
    env,
    stdio: "pipe",
  });
  const details = await (await read("/products/waitin")).text();
  const view = await (await read("/api/context")).json();
  for (const product of view.products.filter(p => ["waitin", "menute"].includes(p.id))) {
    assert.equal(product.local.directory, "~/Dropbox/9ualia/" + product.id);
    assert.equal(product.local.devCommand, "npm run dev");
  }
  const item = view.products[0];
  for (const expected of [
    item.links.admin,
    item.metric.items[0].source,
    item.health.items[0].label,
    ...item.notes.map((n) => n.text),
    "古い値",
  ])
    assert.ok(details.includes(expected), expected);
  assert.equal(item.metric.items[0].value, 0);
  assert.equal(item.metric.items[0].freshness, "stale");
  assert.equal(view.products[1].health.availability, "missing");
  assert.match(await (await read("/products/menute")).text(), /未登録/);
  assert.equal((await fetch(url + "/products/unknown")).status, 404);
  assert.equal(
    (await fetch(url + "/api/context", { method: "POST" })).status,
    405,
  );
  assert.equal(
    (
      await fetch(url + "/api/context", {
        headers: { origin: "https://invalid.example" },
      })
    ).status,
    403,
  );
  const hostStatus = await new Promise((resolve, reject) => {
    const req = request(
      url + "/",
      { headers: { host: "external.invalid" } },
      (res) => {
        res.resume();
        resolve(res.statusCode);
      },
    );
    req.on("error", reject);
    req.end();
  });
  assert.equal(hostStatus, 403);
  console.log(
    "PASS " +
      (dev ? "dev" : "production") +
      " /, /products, /api/context, npm run import, 空・古い値・ゼロ・404・403・405",
  );
} finally {
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch (error) {
    if (error.code !== "ESRCH") throw error;
  }
  await closed;
  rmSync(dir, { recursive: true, force: true });
}
