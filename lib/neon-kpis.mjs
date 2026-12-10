import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { neon } from "@neondatabase/serverless";
import { businessKpis } from "./business-kpis.mjs";

export const kpiRole = "portal_kpi_reader";
export const kpiSources = Object.freeze({
  waitin: {project: "dawn-waterfall-90558244", branch: "br-icy-bird-a1la3ym3"},
  menute: {project: "dry-sun-97273945", branch: "br-wild-shape-a1u7gtnz"},
});
export const kpiViews = Object.freeze({
  waitin: `SELECT count(*)::text AS registered_stores,
    count(*) FILTER (WHERE EXISTS (
      SELECT 1 FROM public.subscriptions sub WHERE sub.store_id = s.id
        AND sub.plan IN ('starter', 'standard') AND sub.is_manual = false
        AND sub.stripe_subscription_id ~ '^sub_' AND sub.stripe_subscription_status = 'active'
        AND (sub.current_period_end IS NULL OR sub.current_period_end > CURRENT_TIMESTAMP)
        AND (sub.cancel_at IS NULL OR sub.cancel_at > CURRENT_TIMESTAMP)
    ))::text AS paying_stores
    FROM public.stores s WHERE s.id <> 'demo-store'`,
  menute: `SELECT count(*)::text AS registered_stores,
    count(*) FILTER (WHERE EXISTS (
      SELECT 1 FROM public.store_subscriptions sub WHERE sub.store_id = s.id
        AND sub.plan = 'starter' AND sub.status = 'active' AND sub.stripe_subscription_id ~ '^sub_'
        AND (sub.current_period_end IS NULL OR sub.current_period_end > CURRENT_TIMESTAMP)
        AND (sub.cancel_at IS NULL OR sub.cancel_at > CURRENT_TIMESTAMP)
    ))::text AS paying_stores
    FROM public.stores s WHERE s.owner_id <> 'demo-owner'`,
});

export function kpiCredentialsPath() {
  const base = process.platform === "darwin" ? join(homedir(), "Library", "Application Support")
    : process.env.XDG_DATA_HOME || join(homedir(), ".local", "share");
  return resolve(process.env.PORTAL_KPI_CREDENTIALS || join(base, "9ualia", "portal", "neon-kpis.json"));
}

export function validKpiConnection(id, entry) {
  const expected = kpiSources[id];
  if (!expected || entry?.project !== expected.project || entry?.branch !== expected.branch) return false;
  try {
    const url = new URL(entry.connectionString);
    return url.protocol === "postgresql:" && url.username === kpiRole && Boolean(url.password)
      && /^ep-[a-z0-9-]+\.[a-z0-9.-]+\.neon\.tech$/.test(url.hostname)
      && url.hostname === entry.host && url.pathname === "/" + entry.database
      && url.searchParams.get("sslmode") === "require";
  } catch { return false; }
}

export async function readKpis(id, {read = readFile, query, now = () => Date.now()} = {}) {
  if (!Object.hasOwn(kpiSources, id)) return null;
  let entry;
  try { entry = JSON.parse(await read(kpiCredentialsPath(), "utf8"))[id]; }
  catch { return {state: "notConfigured"}; }
  if (!validKpiConnection(id, entry)) return {state: "notConfigured"};
  try {
    const run = query || (async () => {
      const sql = neon(entry.connectionString);
      const [rows] = await sql.transaction([
        sql.query("SELECT registered_stores, paying_stores, CURRENT_TIMESTAMP AS observed_at FROM portal_reporting.store_kpis"),
      ], {readOnly: true, fetchOptions: {signal: AbortSignal.timeout(15000), redirect: "error"}});
      return rows;
    });
    const rows = await run();
    if (!Array.isArray(rows) || rows.length !== 1) return {state: "failed"};
    const row = rows[0];
    const counts = businessKpis(id).map(kpi => {
      const raw = row[kpi.key];
      if (typeof raw !== "string" || !/^(0|[1-9][0-9]*)$/.test(raw) || !Number.isSafeInteger(Number(raw)))
        throw new Error("invalid count");
      return Number(raw);
    });
    if (counts[1] > counts[0]) return {state: "failed"};
    const observedAt = new Date(row.observed_at).toISOString();
    if (new Date(observedAt).getTime() > now() + 1000) return {state: "failed"};
    return {state: "updated", observations: businessKpis(id).map((kpi, index) => ({
      ...kpi, kind: "metric", value: counts[index], observedAt, freshForMinutes: 1440,
      period: "取得日時時点", source: `Neon 本番店舗・課金台帳（${entry.project} / production / portal_reporting.store_kpis）`,
    }))};
  } catch { return {state: "failed"}; } // Never expose driver errors or connection strings.
}
