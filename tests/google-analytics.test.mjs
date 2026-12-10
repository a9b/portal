import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { analyticsProfile, readAnalytics, reportDates, scopes, tokenUrl } from "../lib/google-analytics.mjs";
import { saveAnalytics, snapshot } from "../lib/store.mjs";

const now = Date.parse("2026-12-04T07:59:00Z");
let dir;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "portal-google-test-"));
  process.env.PORTAL_GOOGLE_CREDENTIALS = join(dir, "credentials.json");
  process.env.PORTAL_DB = join(dir, "test.sqlite");
});
afterEach(() => {
  delete process.env.PORTAL_GOOGLE_CREDENTIALS;
  delete process.env.PORTAL_DB;
  rmSync(dir, {recursive:true, force:true});
});

function credentials(scope = Object.values(scopes).join(" ")) {
  writeFileSync(process.env.PORTAL_GOOGLE_CREDENTIALS, JSON.stringify({
    type:"authorized_user", client_id:"fixture", client_secret:"fixture", refresh_token:"fixture", scope,
  }));
}

test("集計範囲は太平洋時間で10日前から4日前の7日間", () => {
  assert.deepEqual(reportDates(now), {startDate:"2026-11-23",endDate:"2026-11-29"});
  assert.deepEqual(reportDates(now + 60000), {startDate:"2026-11-24",endDate:"2026-11-30"});
});

test("認証がなければ外部に接続せず、両製品の個別プロパティは設定済み", async () => {
  let calls = 0;
  const request = () => { ++calls; throw new Error(); };
  const result = await readAnalytics("menute", {now, request});
  assert.deepEqual(result.map(r=>r.state), ["authRequired", "authRequired"]);
  assert.deepEqual(analyticsProfile("menute"), {ga4:"567287417",searchConsole:"sc-domain:menute.app"});
  assert.equal(calls, 0);
});

test("成功した製品・情報源だけを保存し、空や権限エラーをゼロにしない", async () => {
  credentials();
  const calls = [];
  const request = async (url, init) => {
    calls.push(url);
    assert.equal(init.redirect, "error");
    if (url === tokenUrl) return Response.json({access_token:"fixture",scope:Object.values(scopes).join(" ")});
    assert.equal(init.headers.Authorization, "Bearer fixture");
    const body = JSON.parse(init.body);
    if (url.includes("analyticsdata.")) {
      assert.equal(url, "https://analyticsdata.googleapis.com/v1beta/properties/544147674:runReport");
      assert.deepEqual(body.dateRanges, [reportDates(now)]);
      return Response.json({
        metadata:{timeZone:"Asia/Tokyo"}, metricHeaders:[{name:"activeUsers"},{name:"sessions"}],
        rows:[{metricValues:[{value:"0"},{value:"11"}]}],
      });
    }
    assert.equal(url, "https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Awaitin.app/searchAnalytics/query");
    assert.equal(body.dataState, "final");
    return Response.json({rows:[{clicks:3,impressions:85}]});
  };
  const results = await readAnalytics("waitin", {now, request});
  assert.deepEqual(results.map(r=>r.state), ["updated", "updated"]);
  assert.equal(calls.length, 3);
  saveAnalytics("waitin", results);
  const [waitin, menute] = snapshot(now).products;
  assert.deepEqual(waitin.metric.items.map(m=>[m.value,m.sourceService]), [[0,"ga4"],[11,"ga4"],[3,"searchConsole"],[85,"searchConsole"]]);
  assert.match(waitin.metric.items[0].period, /Asia\/Tokyo/);
  assert.equal(waitin.analytics.results.ga4.state, "updated");
  assert.equal(menute.metric.items.length, 0);

  const changed = await readAnalytics("waitin", {now: now+1000, request: async url => {
    if (url === tokenUrl) return Response.json({access_token:"fixture"});
    return url.includes("analyticsdata.") ? Response.json({rows:[]}) : new Response("",{status:403});
  }});
  assert.deepEqual(changed.map(r=>r.state), ["noData","forbidden"]);
  saveAnalytics("waitin", changed);
  const checked = snapshot(now+1000).products[0];
  assert.equal(checked.metric.items.length, 4);
  assert.equal(checked.metric.items[0].observedAt, waitin.metric.items[0].observedAt);
  assert.equal(checked.analytics.results.searchConsole.state, "forbidden");
});

test("許可されていないAPIを呼ばず、制限付きのGA4値は保存しない", async () => {
  credentials(scopes.ga4);
  const result = await readAnalytics("waitin", {now, request: async url => {
    if (url === tokenUrl) return Response.json({access_token:"fixture"});
    assert.match(url, /^https:\/\/analyticsdata\./);
    return Response.json({metadata:{subjectToThresholding:true}});
  }});
  assert.deepEqual(result.map(r=>r.state), ["limited","authRequired"]);
  assert.ok(result.every(r=>r.observations.length === 0));
});

test("Kids-SKiは移管済みGA4と実ドメインのSearch Consoleを取得し、サマリに保存する", async () => {
  assert.deepEqual(analyticsProfile("kids-ski"), {ga4: "469571763", searchConsole: "sc-domain:gala-kidsschool.com"});
  credentials();
  const calls = [];
  const request = async (url) => {
    if (url === tokenUrl) return Response.json({access_token: "fixture", scope: Object.values(scopes).join(" ")});
    calls.push(url);
    if (url.includes("analyticsdata.")) return Response.json({metricHeaders: [{name: "activeUsers"}, {name: "sessions"}], rows: [{metricValues: [{value: "760"}, {value: "800"}]}]});
    return Response.json({rows: [{clicks: 7, impressions: 100}]});
  };
  const results = await readAnalytics("kids-ski", {now, request});
  assert.deepEqual(calls.sort(), [
    "https://analyticsdata.googleapis.com/v1beta/properties/469571763:runReport",
    "https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Agala-kidsschool.com/searchAnalytics/query",
  ].sort());
  saveAnalytics("kids-ski", results);
  const product = snapshot(now).products.find(p => p.id === "kids-ski");
  assert.equal(product.analytics.configured.ga4, true);
  assert.equal(product.analytics.configured.searchConsole, true);
  assert.equal(product.metric.items.find(o => o.key === "ga4_active_users").value, 760);
  assert.equal(product.metric.items.find(o => o.key === "gsc_clicks").value, 7);
});
