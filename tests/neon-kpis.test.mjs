import assert from "node:assert/strict";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { kpiSources, kpiViews, readKpis, validKpiConnection } from "../lib/neon-kpis.mjs";
import { provisionStatements } from "../scripts/connect-kpis.mjs";

const now = Date.parse("2026-12-10T03:00:00Z");
const entry = {...kpiSources.waitin, host: "ep-fixture.ap-southeast-1.aws.neon.tech", database: "neondb",
  connectionString: "postgresql://portal_kpi_reader:fixture@ep-fixture.ap-southeast-1.aws.neon.tech/neondb?sslmode=require"};
const read = async () => JSON.stringify({waitin: entry});

test("未設定・別ブランチ・管理ロール・不正ホストでは通信しない", async () => {
  for (const value of [null, {...entry, branch: "development"}, {...entry, connectionString: entry.connectionString.replace("portal_kpi_reader", "neondb_owner")},
    {...entry, host: "evil.test", connectionString: entry.connectionString.replace(entry.host, "evil.test")}]) {
    let called = false;
    assert.deepEqual(await readKpis("waitin", {read: async () => JSON.stringify({waitin: value}), query: () => {called = true;}}), {state: "notConfigured"});
    assert.equal(called, false);
  }
  assert.equal(await readKpis("unknown"), null);
  assert.equal(validKpiConnection("waitin", entry), true);
});

test("実測ゼロと取得日時を保持し、不正応答や秘密を含む例外は値に変換しない", async () => {
  const result = await readKpis("waitin", {read, now: () => now, query: async () => [{registered_stores: "13", paying_stores: "0", observed_at: new Date(now).toISOString()}]});
  assert.equal(result.state, "updated");
  assert.deepEqual(result.observations.map(o => o.value), [13, 0]);
  assert.ok(result.observations.every(o => o.observedAt === new Date(now).toISOString() && o.freshForMinutes === 1440));
  for (const rows of [[], [{registered_stores: "1", paying_stores: "2", observed_at: new Date(now)}], [{registered_stores: "", paying_stores: "0"}],
    [{registered_stores: "9007199254740992", paying_stores: "0"}], [{registered_stores: "1", paying_stores: "0", observed_at: new Date(now + 60000)}]]) {
    assert.deepEqual(await readKpis("waitin", {read, now: () => now, query: async () => rows}), {state: "failed"});
  }
  assert.deepEqual(await readKpis("waitin", {read, query: async () => {throw new Error(entry.connectionString);}}), {state: "failed"});
});

test("本番定義のSQLはデモ・無料・試用・遅延・期限切れを除き、有効な解約予定を含む", async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE TABLE stores(id text PRIMARY KEY, owner_id text);
      CREATE TABLE subscriptions(store_id text, plan text, is_manual boolean, stripe_subscription_id text, stripe_subscription_status text, current_period_end timestamptz, cancel_at timestamptz);
      CREATE TABLE store_subscriptions(store_id text, plan text, stripe_subscription_id text, status text, current_period_end timestamptz, cancel_at timestamptz);`);
    const cases = [
      ["paid", "starter", false, "active", "future", null],
      ["cancel_scheduled", "starter", false, "active", "future", "future"],
      ["standard", "standard", false, "active", "future", null],
      ["manual", "starter", true, "inactive", "future", null],
      ["trial", "starter", false, "trialing", "future", null],
      ["late", "starter", false, "past_due", "future", null],
      ["expired", "starter", false, "active", "past", null],
      ["cancel_elapsed", "starter", false, "active", "future", "past"],
      ["canceled", "starter", false, "canceled", "future", null],
      ["free", "free", false, "active", "future", null],
      ["demo-store", "starter", false, "active", "future", null],
      ["owner-demo", "starter", false, "active", "future", null],
    ];
    for (const [id, plan, manual, status, end, cancel] of cases) {
      await db.query("INSERT INTO stores VALUES ($1,$2)", [id, id === "owner-demo" ? "demo-owner" : "real-owner"]);
      const date = flag => flag ? new Date(Date.now() + (flag === "future" ? 86400000 : -86400000)) : null;
      await db.query("INSERT INTO subscriptions VALUES ($1,$2,$3,$4,$5,$6,$7)", [id, plan, manual, "sub_" + id, status, date(end), date(cancel)]);
      await db.query("INSERT INTO store_subscriptions VALUES ($1,$2,$3,$4,$5,$6)", [id, plan, "sub_" + id, status, date(end), date(cancel)]);
    }
    await db.query("INSERT INTO stores VALUES ('no-contract','real-owner')");
    assert.deepEqual((await db.query(kpiViews.waitin)).rows, [{registered_stores: "12", paying_stores: "4"}]);
    assert.deepEqual((await db.query(kpiViews.menute)).rows, [{registered_stores: "12", paying_stores: "3"}]);
    // Provision the actual view and role in a disposable database, then verify their permissions.
    await db.exec(provisionStatements("waitin", "a".repeat(64)).join(";"));
    await db.exec("SET ROLE portal_kpi_reader");
    assert.deepEqual((await db.query("SELECT * FROM portal_reporting.store_kpis")).rows, [{registered_stores: "12", paying_stores: "4"}]);
    await assert.rejects(db.query("SELECT * FROM public.stores"), /permission denied/);
    await assert.rejects(db.query("DELETE FROM public.stores"), /permission denied|read-only/);
    await assert.rejects(db.query("UPDATE portal_reporting.store_kpis SET registered_stores = '0'"), /permission denied|cannot update|not automatically updatable/);
  } finally { await db.close(); }
});

test("主要指標APIはローカル・同一オリジン・POST・対象製品に限定し、未設定時は前回値を保持する", async () => {
  const {mkdtemp, rm} = await import("node:fs/promises");
  const {tmpdir} = await import("node:os");
  const {join} = await import("node:path");
  const dir = await mkdtemp(join(tmpdir(), "portal-kpis-"));
  process.env.PORTAL_DB = join(dir, "test.sqlite");
  process.env.PORTAL_KPI_CREDENTIALS = join(dir, "missing.json");
  try {
    const {default: handler} = await import("../pages/api/kpis/[product].js");
    const {importProduct, snapshot} = await import("../lib/store.mjs");
    const {observations} = await readKpis("waitin", {read, now: () => now, query: async () => [{registered_stores: "13", paying_stores: "0", observed_at: new Date(now - 86400000).toISOString()}]});
    importProduct({product: "waitin", observations}, now);
    const initial = snapshot(now).products.find(p => p.id === "waitin").metric.items.map(o => [o.key, o.value, o.observedAt]);
    async function request(patch = {}) {
      const req = {method: "POST", headers: {host: "127.0.0.1:3100", origin: "http://127.0.0.1:3100"}, socket: {remoteAddress: "127.0.0.1"}, query: {product: "waitin"}, ...patch};
      const res = {setHeader() {}, status(code) {this.code = code; return this;}, end() {return this;}, json(data) {this.data = data; return this;}};
      await handler(req, res);
      return res;
    }
    assert.equal((await request({method: "GET"})).code, 405);
    assert.equal((await request({headers: {host: "127.0.0.1:3100", origin: "https://evil.test"}})).code, 403);
    assert.equal((await request({socket: {remoteAddress: "10.0.0.1"}})).code, 403);
    assert.equal((await request({query: {product: "kids-ski"}})).code, 404);
    const result = await request();
    assert.equal(result.code, 200);
    assert.equal(result.data.state, "notConfigured");
    assert.deepEqual(result.data.metric.items.map(o => [o.key, o.value, o.observedAt]), initial);
  } finally {
    delete process.env.PORTAL_DB;
    delete process.env.PORTAL_KPI_CREDENTIALS;
    await rm(dir, {recursive: true, force: true});
  }
});
