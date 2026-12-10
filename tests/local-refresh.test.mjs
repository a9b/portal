import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import { test } from "node:test";

const require = createRequire(import.meta.url);
const { transformSync } = require("next/dist/build/swc");

// Render the page with controlled hooks and transport, without contacting local products.
function page(fetch, products = [{id: "waitin", name: "Waitin", analytics: {configured: {ga4: true}}}]) {
  const slots = [];
  let cursor = 0;
  const react = {
    createElement: (type, props, ...children) => ({type, props: {...props, children}}),
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [slots[index], value => { slots[index] = typeof value === "function" ? value(slots[index]) : value; }];
    },
    useRef(initial) {
      const index = cursor++;
      return slots[index] ??= {current: initial};
    },
    useCallback: fn => fn,
    useEffect: fn => fn(),
  };
  const {code} = transformSync(readFileSync(new URL("../pages/index.jsx", import.meta.url), "utf8"), {
    filename: "index.jsx", jsc: {parser: {syntax: "ecmascript", jsx: true}, transform: {react: {runtime: "classic"}}},
    module: {type: "commonjs"},
  });
  const exports = {};
  runInNewContext(code, {exports, fetch, React: react, require: name => {
    if (name === "react") return react;
    if (name.includes("components/Portal")) return {Layout: "layout", ProductCard: "card", kpiStates: {updated: "取得済み", notConfigured: "集計専用接続が未設定", failed: "取得失敗"}, analyticsStates: {updated: "取得済み", failed: "取得失敗"}};
    if (name.includes("page-data")) return {};
    throw new Error(name);
  }});
  return () => {
    cursor = 0;
    const tree = exports.default({view: {products}});
    return {analyticsButton: tree.props.children[1].props.children[1], kpiButton: tree.props.children[1].props.children[2], log: tree.props.children[1].props.children[3], button: tree.props.children[1].props.children[0], card: tree.props.children[2].props.children[0][0]};
  };
}

test("一覧は操作前に通信せず、更新操作だけで状態を取得し連打を防ぐ", async () => {
  const calls = [];
  let respond;
  const render = page(url => { calls.push(url); return new Promise(resolve => { respond = resolve; }); });
  let ui = render();
  assert.equal(calls.length, 0);
  assert.equal(ui.card.props.localState, undefined);
  const pending = ui.button.props.onClick();
  await ui.button.props.onClick();
  ui = render();
  assert.equal(ui.button.props.disabled, true);
  assert.deepEqual(calls, ["/api/local-dev/waitin"]);
  respond({ok: true, json: async () => ({state: "ready", url: "http://127.0.0.1:3000/"})});
  await pending;
  ui = render();
  assert.equal(ui.button.props.disabled, false);
  assert.equal(ui.card.props.localState.state, "ready");
  assert.equal(calls.length, 1);
});

test("更新失敗は未起動と混同せず再操作できる", async () => {
  const render = page(async () => ({ok: false}));
  await render().button.props.onClick();
  const ui = render();
  assert.equal(ui.card.props.localState.state, "unavailable");
  assert.equal(ui.button.props.disabled, false);
});


test("一斉確認は途中結果と件数を表示し、失敗しても次の製品を確認する", async () => {
  const responses = [];
  const render = page(() => new Promise(resolve => responses.push(resolve)), [
    {id: "waitin", name: "Waitin"}, {id: "menute", name: "menute"},
  ]);
  const pending = render().button.props.onClick();
  assert.match(JSON.stringify(render().log), /Waitin.*0\/2件完了/);
  responses[0]({ok: false});
  await new Promise(resolve => setImmediate(resolve));
  assert.match(JSON.stringify(render().log), /取得失敗.*1\/2件完了/);
  assert.match(JSON.stringify(render().log), /menute.*1\/2件完了/);
  responses[1]({ok: true, json: async () => ({state: "idle"})});
  await pending;
  assert.match(JSON.stringify(render().log), /未起動.*2\/2件完了/);
  assert.equal(render().button.props.disabled, false);
});

test("分析は設定済み製品だけ取得しサマリを更新する", async () => {
  const calls = [];
  const render = page(async (url, options) => {
    calls.push([url, options.method]);
    return {ok: true, json: async () => ({analytics: {configured: {ga4: true}, results: {ga4: {state: "updated"}}}, metric: {items: [{value: 28}]}})};
  }, [{id: "waitin", name: "Waitin", analytics: {configured: {ga4: true}}}, {id: "other", analytics: {configured: {ga4: false}}}]);
  assert.equal(calls.length, 0);
  await render().analyticsButton.props.onClick();
  assert.deepEqual(calls, [["/api/analytics/waitin", "POST"]]);
  assert.equal(render().card.props.product.metric.items[0].value, 28);
  assert.match(JSON.stringify(render().log), /取得済み.*1\/1件完了/);
});


test("主要指標は対象だけ取得して前回の分析を保ち、未設定を成功扱いしない", async () => {
  const calls = [];
  const original = {id: "waitin", name: "Waitin", metric: {kpis: [{key: "registered_stores"}], items: [{value: 13}]}, analytics: {configured: {ga4: true}}};
  const render = page(async (url, options) => {
    calls.push([url, options.method]);
    return {ok: true, json: async () => ({state: "notConfigured", metric: original.metric})};
  }, [original, {id: "other", metric: {kpis: []}}]);
  await render().kpiButton.props.onClick();
  assert.deepEqual(calls, [["/api/kpis/waitin", "POST"]]);
  assert.equal(render().card.props.product.metric.items[0].value, 13);
  assert.equal(render().card.props.product.analytics.configured.ga4, true);
  assert.match(JSON.stringify(render().log), /集計専用接続が未設定.*1\/1件完了/);
});
