import assert from "node:assert/strict";
import { test } from "node:test";
import { observeReachability } from "../lib/reachability.mjs";

test("指定製品の固定トップだけを HEAD で確認し、リダイレクトは追跡しない", async () => {
  const read = async (url, options) => {
    assert.equal(url, "https://waitin.app/");
    assert.equal(options.method, "HEAD");
    assert.equal(options.redirect, "manual");
    assert.ok(options.signal instanceof AbortSignal);
    return {status: 301};
  };
  assert.equal((await observeReachability("waitin", read)).value, "up");
  assert.equal(await observeReachability("https://example.invalid/", read), null);
});

test("HTTP 失敗と通信失敗を区別して保存に渡す", async () => {
  const bad = await observeReachability("menute", async () => ({status: 503}));
  assert.equal(bad.value, "down");
  assert.match(bad.source, /HTTP 503/);
  const offline = await observeReachability("menute", async () => { throw new Error("offline"); });
  assert.equal(offline.value, "down");
  assert.match(offline.source, /通信失敗/);
});

test("外部プラットフォームに配信する対象には確認リクエストを送らない", async () => {
  for(const id of ["rowdeck","roblox-tamaire","pokoge"]) {
    assert.equal(await observeReachability(id, () => assert.fail("対象外の URL に送信しない")), null);
  }
  assert.equal((await observeReachability("9ualia-website", async url => {
    assert.equal(url,"https://about.9ualia.com/");
    return {status:200};
  })).value,"up");
});
