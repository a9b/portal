import assert from "node:assert/strict";
import { test } from "node:test";
import { catalog } from "../lib/catalog.mjs";
import { localStatus } from "../lib/local-launch.mjs";
import { observeReachability } from "../lib/reachability.mjs";

test("Kids-SKiは本番と認証付き確認環境を区別し、正しいリポジトリを案内する", () => {
  const product = catalog.find(p => p.id === "kids-ski");
  assert.equal(product.name, "Kids-SKi");
  assert.equal(product.production, "https://gala-kidsschool.com/");
  assert.equal(product.repository, "https://github.com/9ualia/sps-kids-school");
  assert.equal(product.resources.find(r => r.label === "GitHub").url, product.repository);
  assert.equal(product.resources.find(r => r.label === "Preview（Cloudflare認証）").url,
    "https://gala-kidsschool-staging.9ualia.workers.dev/");
  assert.match(product.admin, /gala-kidsschool-staging/);
});

test("Wranglerは手動手順を返し、状態確認や本番監視の通信を追加しない", async () => {
  const product = catalog.find(p => p.id === "kids-ski");
  assert.equal(product.local.directory, "~/Dropbox/9ualia/Kids-SKi");
  assert.equal(product.local.devCommand, "npm run dev");
  assert.equal(product.local.url, "http://localhost:8898/");
  assert.deepEqual(await localStatus(product.id), {state: "manual"});
  assert.equal(await observeReachability(product.id, () => { throw new Error("通信しない"); }), null);
});
