import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { credentialsPath, scopes, tokenUrl } from "../lib/google-analytics.mjs";

async function connect(path) {
  if (!path) throw new Error("使用方法: npm run google:connect -- /path/to/client_secret.json");
  let client;
  try {
    client = JSON.parse(await readFile(path, "utf8")).installed;
    if (!client?.client_id?.endsWith(".apps.googleusercontent.com") || typeof client.client_secret !== "string") throw new Error();
  } catch { throw new Error("Google Cloud からダウンロードしたデスクトップアプリ用 OAuth JSON を指定してください"); }

  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const host = "127.0.0.1:" + server.address().port;
  const redirectUri = "http://" + host + "/";
  const authorize = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorize.search = new URLSearchParams({
    client_id: client.client_id, redirect_uri: redirectUri, response_type: "code",
    scope: Object.values(scopes).join(" "), access_type: "offline", prompt: "consent",
    state, code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();

  let timer;
  let code;
  try {
    code = await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error("認証がタイムアウトしました")), 180000);
      server.on("request", (req, res) => {
        let url;
        try { url = new URL(req.url || "/", "http://" + host); }
        catch { return res.writeHead(400).end(); }
        res.setHeader("Content-Type", "text/plain; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("Referrer-Policy", "no-referrer");
        if (req.method !== "GET" || req.headers.host !== host ||
            url.pathname !== "/" || url.searchParams.get("state") !== state) {
          return res.writeHead(400).end("このリクエストは無効です");
        }
        const received = url.searchParams.get("code");
        if (!received) {
          res.writeHead(400).end("Googleの認証は完了しませんでした");
          return reject(new Error("Googleの認証は完了しませんでした"));
        }
        res.end("ブラウザの認証操作は完了しました。保存結果はターミナルで確認してください。");
        resolve(received);
      });
      console.log("このURLを開き、対象プロパティを読めるGoogleアカウントで許可してください");
      console.log(authorize.toString());
    });
  } finally {
    clearTimeout(timer);
    server.close();
  }

  let result;
  try {
    const res = await fetch(tokenUrl, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
      body: new URLSearchParams({
        grant_type: "authorization_code", code, redirect_uri: redirectUri, code_verifier: verifier,
        client_id: client.client_id, client_secret: client.client_secret,
      }),
    });
    if (!res.ok) throw new Error();
    result = await res.json();
  } catch { throw new Error("Googleのトークン取得に失敗しました"); }
  const granted = (result.scope || "").split(/\s+/).filter(scope => Object.values(scopes).includes(scope));
  if (!result.refresh_token || !granted.length) throw new Error("読み取り権限または再取得用の認証がありません");

  const target = credentialsPath();
  await mkdir(dirname(target), {recursive: true, mode: 0o700});
  const temp = target + "." + randomBytes(8).toString("hex");
  try {
    await writeFile(temp, JSON.stringify({
      type: "authorized_user", client_id: client.client_id, client_secret: client.client_secret,
      refresh_token: result.refresh_token, scope: granted.join(" "),
    }) + "\n", {mode: 0o600, flag: "wx"});
    await rename(temp, target);
  } finally { await rm(temp, {force: true}); }
  console.log("読み取り認証を保存しました。ポータルの「分析を取得」で確認してください。");
  if (granted.length < Object.values(scopes).length) console.log("一部の読み取り権限は付与されていません。");
}

connect(process.argv[2]).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
