import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, writeFileSync, rmSync, copyFileSync } from "node:fs";
import { createConnection, createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

if (process.platform !== "darwin") {
  console.log("SKIP: local launch requires macOS");
  process.exit(0);
}

const listener = createServer();
listener.listen(0, "127.0.0.1");
await once(listener, "listening");
const port = listener.address().port;
await new Promise(resolve => listener.close(resolve));
const dir = mkdtempSync(join(tmpdir(), "portal-launch-smoke-"));
const blocker = createServer();
blocker.listen({port: 3202, host: "127.0.0.1", exclusive: true});
try {
  await once(blocker, "listening");
} catch (error) {
  if (error.code !== "EADDRINUSE") throw error;
  // The local product can already occupy the preferred port. Do not stop it.
}
async function preferredStillOccupied() {
  const connection = createConnection({port: 3202, host: "127.0.0.1"});
  try { await once(connection, "connect"); }
  finally { connection.destroy(); }
}
const fixture = join(dir, "Dropbox", "9ualia", "menute", "node_modules", "next", "dist", "bin", "next");
mkdirSync(dirname(fixture), {recursive: true});
writeFileSync(fixture, `
  const { createServer } = require("node:http");
  const host = process.argv[process.argv.indexOf("--hostname") + 1];
  const port = +process.argv[process.argv.indexOf("--port") + 1];
  createServer((_req, res) => {
    if (!require("node:fs").existsSync(require("node:path").join(process.cwd(), "healthy"))) {
      res.statusCode = 500;
    }
    res.end("local launch fixture " + process.env.AUTH_URL);
  }).listen(port, host);
`);
const wrangler = join(dir, "Dropbox", "9ualia", "kids-ski", "node_modules", "wrangler", "bin", "wrangler.js");
mkdirSync(dirname(wrangler), {recursive: true});
const workerd = join(dir, "workerd");
copyFileSync(process.execPath, workerd);
writeFileSync(wrangler, `
  const assert = require("node:assert/strict");
  assert.deepEqual(process.argv.slice(2, 6), ["dev", "--env=", "--ip", "127.0.0.1"]);
  assert.equal(process.env.WRANGLER_SEND_METRICS, "false");
  require("node:child_process").spawn(${JSON.stringify(workerd)}, ["-e",
    'require("node:http").createServer((_req, res) => res.end("Wrangler fixture")).listen(' +
    process.argv[process.argv.indexOf("--port") + 1] + ', "127.0.0.1")'], {stdio:"ignore"});
`);
const child = spawn(process.execPath, ["server.mjs"], {
  env: {...process.env, HOME: dir, PORTAL_DB: join(dir, "portal.sqlite"), PORT: String(port)},
  stdio: ["ignore", "pipe", "pipe"],
});
const closed = once(child, "exit");
let log = "";
child.stdout.on("data", chunk => { log += chunk; });
child.stderr.on("data", chunk => { log += chunk; });
const origin = "http://127.0.0.1:" + port;
const api = method => fetch(origin + "/api/local-dev/menute", {method, headers: {origin}}).then(res => {
  assert.equal(res.status, 200);
  return res.json();
});
async function until(check, predicate) {
  for (let i = 0; i < 100; i++) {
    const value = await check();
    if (predicate(value)) return value;
    await delay(100);
  }
  assert.fail("Timed out: " + log);
}
try {
  await until(() => log, value => value.includes("Portal: "));
  assert.equal((await api("GET")).state, "idle", "Occupied preferred port must not block other candidates");
  const summary = () => fetch(origin + "/api/local-dev").then(res => res.json());
  assert.equal((await summary()).menute, "idle");
  const entry = origin + "/products/menute/local";
  const idle = await fetch(entry, {redirect: "manual"});
  assert.equal(idle.status, 307);
  assert.equal(idle.headers.get("location"), "/products/menute?launch=1");
  const detail = await fetch(origin + idle.headers.get("location"));
  assert.equal(detail.status, 200);
  assert.match(await detail.text(), /<dialog class="launch-dialog"/);
  assert.equal((await api("POST")).state, "starting");
  const broken = await until(() => api("GET"), value => value.state === "unhealthy");
  assert.deepEqual(broken, {state: "unhealthy", managed: true, httpStatus: 500});
  const brokenEntry = await fetch(entry, {redirect: "manual"});
  assert.equal(brokenEntry.headers.get("location"), "/products/menute?launch=1");
  assert.equal((await summary()).menute, "unhealthy");
  writeFileSync(join(dir, "Dropbox", "9ualia", "menute", "healthy"), "");
  const ready = await until(() => api("GET"), value => value.state === "ready");
  assert.deepEqual(ready, {state: "ready", url: "http://127.0.0.1:3221/", managed: true});
  assert.equal(await (await fetch(ready.url)).text(), "local launch fixture http://127.0.0.1:3221");
  assert.equal((await summary()).menute, "ready");
  const overview = await fetch(origin + "/api/local-dev?details=1").then(res => res.json());
  assert.deepEqual(overview.menute, ready, "Overview must receive the verified fallback port");
  await preferredStillOccupied();
  const next = await fetch(entry, {redirect: "manual"});
  assert.equal(next.status, 307);
  assert.equal(next.headers.get("location"), ready.url);
  assert.equal((await api("DELETE")).state, "stopping");
  await until(() => api("GET"), value => value.state === "idle");
  assert.equal((await summary()).menute, "idle");
  await preferredStillOccupied();
  const wranglerApi = method => fetch(origin + "/api/local-dev/kids-ski", {method, headers:{origin}}).then(res => res.json());
  assert.equal((await wranglerApi("GET")).state, "idle");
  assert.equal((await wranglerApi("POST")).state, "starting");
  const wranglerReady = await until(() => wranglerApi("GET"), value => value.state === "ready");
  assert.equal(wranglerReady.managed, true);
  assert.equal(await (await fetch(wranglerReady.url)).text(), "Wrangler fixture");
  assert.equal((await wranglerApi("DELETE")).state, "stopping");
  await until(() => wranglerApi("GET"), value => value.state === "idle");
  console.log("PASS macOS launcher: HTTP 500 stays in portal, recovery, fallback, top status, redirect, stop");
} finally {
  child.kill("SIGTERM");
  await closed;
  if (blocker.listening) await new Promise(resolve => blocker.close(resolve));
  rmSync(dir, {recursive: true, force: true});
}
