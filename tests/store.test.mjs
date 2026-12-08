import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { appendNote, importProduct, saveReachability, snapshot } from "../lib/store.mjs";
import { DatabaseSync } from "node:sqlite";
import { allowedRequest } from "../lib/access.mjs";

const at = "2026-05-01T00:00:00Z";
const now = Date.parse(at);
const metric = {
  kind: "metric",
  key: "count",
  label: "例",
  value: 0,
  observedAt: at,
  source: "テスト",
  freshForMinutes: 5,
};
const patch = { product: "waitin", observations: [metric] };
const get = (t = now) => snapshot(t).products[0];
let dir;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "portal-unit-"));
  process.env.PORTAL_DB = join(dir, "test.sqlite");
});
afterEach(() => {
  delete process.env.PORTAL_DB;
  rmSync(dir, { recursive: true, force: true });
});

test("初回は確認済みのリンクを表示し、観測値は未取得とする", () => {
  const view = snapshot(now);
  assert.deepEqual(
    view.products.map((p) => p.name),
    ["Waitin", "menute", "Kids-SKi", "Bowl Brawl", "Rowdeck", "クオリア公式サイト", "Pokoge"],
  );
  for (const p of view.products) {
    if (p.id === "pokoge") assert.equal(p.links.production, "/products/pokoge#games");
    else assert.ok(p.links.production.startsWith("https://"));
    assert.ok(p.links.admin.startsWith("https://"));
    assert.deepEqual(p.health, { availability: "missing", items: [], history: [] });
    assert.equal(p.metric.availability, "missing");
    assert.deepEqual(p.metric.items, []);
    assert.equal(p.notes.length, 0);
  }
});
test("再取り込みでも数値ゼロ・出典を保持し、期限到達時に古くなる", () => {
  importProduct(patch, now);
  importProduct(patch, now);
  const [item] = get().metric.items;
  assert.equal(item.value, 0);
  assert.equal(item.source, "テスト");
  assert.equal(item.freshness, "fresh");
  assert.equal(get(now + 300000).metric.items[0].freshness, "stale");
  assert.equal(get().metric.items.length, 1);
  importProduct(
    {
      product: "waitin",
      observations: [
        { ...metric, observedAt: "2026-04-30T00:00:00Z", value: 99 },
      ],
    },
    now,
  );
  assert.equal(get().metric.items[0].value, 0);
});
test("不正な値が1件でもあればリンクや確認事項も変更しない", () => {
  const links = { production: "https://example.invalid/" };
  const note = { kind: "check", text: "例", source: "テスト", observedAt: at };
  importProduct({ product: "waitin", links, notes: [note] }, now);
  for (const invalid of [
    { value: null },
    { value: "0" },
    { observedAt: "2026-02-31T00:00:00Z" },
    { observedAt: "2026-05-02T00:00:00Z" },
    { freshForMinutes: 0 },
    { source: "" },
  ]) {
    assert.throws(() =>
      importProduct(
        {
          product: "waitin",
          links: { production: null },
          notes: [],
          observations: [{ ...metric, ...invalid }],
        },
        now,
      ),
    );
  }
  for (const url of [
    "javascript:alert(1)",
    "https://user:secret@example.invalid",
    "https://example.invalid/?token=x",
  ]) {
    assert.throws(() =>
      importProduct({ product: "waitin", links: { admin: url } }, now),
    );
  }
  assert.equal(get().links.production, links.production);
  assert.equal(get().notes.length, 1);
  importProduct(
    { product: "waitin", links: { production: null }, notes: [] },
    now,
  );
  assert.equal(get().links.production, null);
  assert.equal(get().notes.length, 0);
});
test("ループバックと直接アクセスしたローカル Host の組み合わせを検証する", () => {
  const allowed = (peer, extra = {}) =>
    allowedRequest({
      socket: { remoteAddress: peer },
      headers: { host: "127.0.0.1:3000", ...extra },
    });
  assert.equal(allowed("127.0.0.1"), true);
  assert.equal(allowed("192.0.2.1"), false);
  for (const extra of [
    { host: "example.invalid" },
    { origin: "https://example.invalid" },
    { "sec-fetch-site": "cross-site" },
    { "x-forwarded-for": "127.0.0.1" },
    { forwarded: "for=127.0.0.1" },
  ])
    assert.equal(allowed("127.0.0.1", extra), false);
});


test("手動観測は選択した製品だけに保存し、既存メモと観測を保持する", () => {
  importProduct(patch, now);
  saveReachability("waitin", {source: "手動 HEAD · テスト", value: "up", observedAt: at});
  const view = snapshot(now);
  assert.equal(view.products[0].health.items[0].value, "up");
  assert.equal(view.products[0].metric.items[0].value, 0);
  assert.equal(view.products[1].health.availability, "missing");
});


test("製品の起動候補ポートは他製品と重複しない", () => {
  const ports = snapshot(now).products.filter(product => product.local.mode !== "manual").flatMap(product => [
    product.local.launchPort, ...product.local.fallbackPorts,
  ]);
  assert.equal(new Set(ports).size, ports.length);
  assert.ok(ports.every(port => Number.isInteger(port) && port > 1024 && port < 65536));
});

test("メモの追記は既存行と他製品を変えず、内容・出典を保持する", () => {
  const existing = {kind: "update", text: "既存", source: "記録"};
  appendNote("waitin", existing, now);
  assert.throws(() => appendNote("waitin", {...existing, source: " "}, now));
  const recent = {kind: "check", text: "担当確認\n来週まで", source: "運用会議"};
  const notes = appendNote("waitin", recent, now);
  assert.equal(notes.length, 2);
  assert.equal(notes[0].text, recent.text);
  assert.equal(notes[0].source, recent.source);
  assert.deepEqual(get().notes, notes);
  assert.equal(snapshot(now).products[1].notes.length, 0);
});

test("手動履歴は旧版の最新結果を引き継ぎ、製品別に最新30件を保持する", () => {
  const legacy = new DatabaseSync(process.env.PORTAL_DB);
  legacy.exec("CREATE TABLE portal_reachability (product TEXT PRIMARY KEY, observedAt TEXT, source TEXT, value TEXT)");
  const up = {observedAt: new Date(now).toISOString(), source:"旧記録", value:"up"};
  legacy.prepare("INSERT INTO portal_reachability VALUES (?,?,?,?)").run("waitin", up.observedAt, up.source, up.value);
  legacy.close();
  assert.deepEqual(get().health.history, [up]);
  const down = {observedAt: new Date(now + 1000).toISOString(), source:"通信失敗", value:"down"};
  saveReachability("waitin", down);
  assert.deepEqual(get(now + 1000).health.history, [down, up]);
  for (let i = 2; i <= 30; i++) saveReachability("waitin", {...up, observedAt: new Date(now + i * 1000).toISOString()});
  const view = snapshot(now + 30000);
  assert.equal(view.products[0].health.history.length, 30);
  assert.deepEqual(view.products[0].health.history.at(-1), down);
  assert.equal(view.products[0].health.history[0].observedAt, view.products[0].health.items[0].observedAt);
  assert.deepEqual(view.products[1].health.history, []);
});

test("店舗KPIの未取得と実測ゼロは区別する", () => {
  assert.equal(get().metric.kpis[1].label, "課金店舗数");
  assert.equal(get().metric.kpis[1].availability, "missing");
  importProduct({product:"waitin", observations:[{...metric, key:"paying_stores", label:"課金店舗数"}]}, now);
  assert.equal(get().metric.kpis[1].availability, "observed");
  assert.equal(get().metric.items[0].value, 0);
  assert.deepEqual(snapshot(now).products[1].metric.kpis.map(k=>k.availability), ["missing","missing"]);
});
