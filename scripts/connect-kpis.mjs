import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { neon } from "@neondatabase/serverless";
import { kpiCredentialsPath, kpiRole, kpiSources, kpiViews, validKpiConnection, readKpis } from "../lib/neon-kpis.mjs";

const run = promisify(execFile);
export function provisionStatements(id, password) {
  if (!Object.hasOwn(kpiSources, id) || !/^[a-f0-9]{64}$/.test(password)) throw new Error("Invalid provisioning input");
  return [
    `CREATE ROLE ${kpiRole} LOGIN PASSWORD '${password}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS`,
    `ALTER ROLE ${kpiRole} SET default_transaction_read_only = on`,
    `ALTER ROLE ${kpiRole} SET statement_timeout = '10s'`,
    `CREATE SCHEMA IF NOT EXISTS portal_reporting`,
    `REVOKE ALL ON SCHEMA portal_reporting FROM PUBLIC`,
    `CREATE OR REPLACE VIEW portal_reporting.store_kpis AS ${kpiViews[id]}`,
    `REVOKE ALL ON portal_reporting.store_kpis FROM PUBLIC`,
    `GRANT USAGE ON SCHEMA portal_reporting TO ${kpiRole}`,
    `GRANT SELECT ON portal_reporting.store_kpis TO ${kpiRole}`,
  ];
}

async function connect() {
  if (process.argv.length !== 3 || process.argv[2] !== "--provision") {
    console.error("初回設定のみ: npm run kpis:connect -- --provision（本番の集計専用ロールとビューを作成）");
    process.exitCode = 1;
    return;
  }
  const path = kpiCredentialsPath();
  let config = {};
  try { config = JSON.parse(await readFile(path, "utf8")); }
  catch (error) { if (error.code !== "ENOENT") throw new Error("認証ファイルを確認してください"); }
  for (const [id, source] of Object.entries(kpiSources)) {
    if (config[id]) {
      if (!validKpiConnection(id, config[id]) || (await readKpis(id)).state !== "updated")
        throw new Error("既存の集計接続を確認してください");
      console.log(id + "：設定済み（変更なし）");
      continue;
    }
    // Admin credentials stay in this process only; never log errors from the CLI/driver.
    const {stdout} = await run("neonctl", ["connection-string", source.branch, "--project-id", source.project,
      "--role-name", "neondb_owner"], {timeout: 30000, maxBuffer: 1024 * 1024});
    const admin = new URL(stdout.trim());
    if (admin.protocol !== "postgresql:" || admin.username !== "neondb_owner" ||
        !/^ep-[a-z0-9-]+\.[a-z0-9.-]+\.neon\.tech$/.test(admin.hostname)) throw new Error("Unexpected database");
    const sql = neon(admin.toString());
    // A role with this name must not preexist. No rotation or changes to existing roles.
    const existing = await sql`SELECT 1 FROM pg_roles WHERE rolname = ${kpiRole}`;
    if (existing.length) throw new Error("集計ロールが既に存在します。接続設定の復旧が必要です");
    const password = randomBytes(32).toString("hex");
    await sql.transaction(provisionStatements(id, password).map(statement => sql.query(statement)), {
      fetchOptions: {signal: AbortSignal.timeout(30000), redirect: "error"},
    });
    const reader = new URL(admin);
    reader.username = kpiRole;
    reader.password = password;
    reader.searchParams.set("sslmode", "require");
    config[id] = {...source, host: reader.hostname, database: reader.pathname.slice(1), connectionString: reader.toString()};
    // Verify aggregate access and that the role cannot access the underlying tables.
    const read = neon(reader.toString());
    const [permissions] = await read`SELECT
      has_table_privilege(current_user, 'public.stores', 'SELECT,INSERT,UPDATE,DELETE') AS base_access,
      has_table_privilege(current_user, ${id === "waitin" ? "public.subscriptions" : "public.store_subscriptions"}, 'SELECT,INSERT,UPDATE,DELETE') AS billing_access,
      has_schema_privilege(current_user, 'public', 'CREATE') AS schema_create,
      pg_has_role(current_user, 'neondb_owner', 'MEMBER') AS admin_member`;
    if (permissions.base_access || permissions.billing_access || permissions.schema_create || permissions.admin_member || (await readKpis(id, {read: async () => JSON.stringify(config)})).state !== "updated")
      throw new Error("集計ロールの権限検証に失敗しました");
    await mkdir(dirname(path), {recursive: true, mode: 0o700});
    const temporary = path + "." + randomBytes(8).toString("hex") + ".tmp";
    await writeFile(temporary, JSON.stringify(config), {mode: 0o600, flag: "wx"});
    await rename(temporary, path);
    console.log(id + "：集計専用接続を保存・権限検証済み");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  connect().catch(() => {
    console.error("集計接続の初回設定に失敗しました。接続設定・既存ロール・権限を確認してください（秘密情報は出力しません）");
    process.exitCode = 1;
  });
}
