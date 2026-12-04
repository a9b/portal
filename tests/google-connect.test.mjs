import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { test } from "node:test";
import { scopes } from "../lib/google-analytics.mjs";

test("デスクトップOAuthのループバックは読み取り権限とPKCEを使い、不一致のstateを拒否する", {timeout:8000}, async () => {
  const dir = mkdtempSync(join(tmpdir(), "portal-connect-test-"));
  const config = join(dir, "client.json"), output = join(dir, "oauth.json");
  writeFileSync(config, JSON.stringify({installed:{
    client_id:"fixture.apps.googleusercontent.com", client_secret:"fixture",
  }}));
  const child = spawn(process.execPath, ["scripts/connect-google.mjs", config], {
    env:{...process.env, PORTAL_GOOGLE_CREDENTIALS:output}, stdio:["ignore","pipe","pipe"],
  });
  const closed = once(child,"exit");
  const outputLines = createInterface({input:child.stdout});
  try {
    let authorize;
    for await (const line of outputLines) {
      if (line.startsWith("https://accounts.google.com/")) {
        authorize = new URL(line);
        break;
      }
    }
    assert.ok(authorize);
    const params = authorize.searchParams;
    assert.deepEqual(params.get("scope").split(" "), Object.values(scopes));
    assert.equal(params.get("code_challenge_method"), "S256");
    assert.match(params.get("code_challenge"), /^[\w-]{43}$/);
    const callback = new URL(params.get("redirect_uri"));
    assert.equal(callback.hostname, "127.0.0.1");
    callback.searchParams.set("error","access_denied");
    callback.searchParams.set("state","invalid");
    assert.equal((await fetch(callback)).status, 400);
    assert.equal(child.exitCode, null);
    callback.searchParams.set("state",params.get("state"));
    assert.equal((await fetch(callback)).status, 400);
    assert.deepEqual(await closed,[1,null]);
    assert.equal(existsSync(output), false);
  } finally {
    if (child.exitCode === null) child.kill();
    await closed;
    rmSync(dir,{recursive:true,force:true});
  }
});
