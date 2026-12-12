import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import { test } from "node:test";

const require = createRequire(import.meta.url);
const { transformSync } = require("next/dist/build/swc");

// Render the page with controlled hooks and transport, without contacting local products.
function page(fetch) {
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
    if (name.includes("components/Portal")) return {Layout: "layout", ProductCard: "card"};
    if (name.includes("page-data")) return {};
    throw new Error(name);
  }});
  return () => {
    cursor = 0;
    const tree = exports.default({view: {products: [{id: "waitin"}]}});
    return {button: tree.props.children[1].props.children[0], card: tree.props.children[2].props.children[0][0]};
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
  assert.deepEqual(calls, ["/api/local-dev?details=1"]);
  respond({ok: true, json: async () => ({waitin: {state: "ready", url: "http://127.0.0.1:3000/"}})});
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
