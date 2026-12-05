import {cloudflareZones, domainDashboard, dnsObservedAt} from "./cloud-domains.mjs";
import { clouds } from "./cloud-catalog.mjs";
import { pokogeGameList } from "./pokoge-games.mjs";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { catalog } from "./catalog.mjs";
import { kpiSummary } from "./business-kpis.mjs";
import { analyticsProfile } from "./google-analytics.mjs";
import { validateImport } from "./validate.mjs";

export function databasePath() {
  const dataDir =
    process.platform === "darwin"
      ? join(homedir(), "Library", "Application Support")
      : process.env.XDG_DATA_HOME || join(homedir(), ".local", "share");
  return resolve(
    process.env.PORTAL_DB || join(dataDir, "9ualia", "portal", "portal.sqlite"),
  );
}

function open() {
  const path = databasePath();
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path);
  try {
    db.exec(`PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS links(product TEXT, role TEXT, url TEXT, PRIMARY KEY(product,role));
      CREATE TABLE IF NOT EXISTS notes(product TEXT, kind TEXT, text TEXT, observedAt TEXT, source TEXT);
      CREATE TABLE IF NOT EXISTS observations(product TEXT, kind TEXT, key TEXT, observedAt TEXT, data TEXT, PRIMARY KEY(product,kind,key));`);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

function transaction(mode, action) {
  const db = open();
  try {
    db.exec("BEGIN " + mode);
    const result = action(db);
    db.exec("COMMIT");
    return result;
  } finally {
    db.close();
  } // SQLite rolls back an uncommitted transaction on close.
}

export function importProduct(input, now = Date.now()) {
  const patch = validateImport(input, now);
  return transaction("IMMEDIATE", (db) => {
    const id = patch.product;
    const saveLink = db.prepare("INSERT OR REPLACE INTO links VALUES(?,?,?)");
    for (const [role, url] of Object.entries(patch.links ?? {}))
      saveLink.run(id, role, url);
    if (patch.notes) {
      db.prepare("DELETE FROM notes WHERE product=?").run(id);
      const add = db.prepare("INSERT INTO notes VALUES(?,?,?,?,?)");
      for (const n of patch.notes)
        add.run(id, n.kind, n.text, n.observedAt, n.source);
    }
    for (const o of patch.observations ?? []) writeObservation(db, id, o);
  });
}

function writeObservation(db, id, o) {
  return db.prepare(`INSERT INTO observations VALUES(?,?,?,?,?)
    ON CONFLICT(product,kind,key) DO UPDATE SET observedAt=excluded.observedAt, data=excluded.data
    WHERE excluded.observedAt >= observations.observedAt`)
    .run(id, o.kind, o.key, o.observedAt, JSON.stringify(o)).changes > 0;
}

export function saveMetric(product, observation) {
  return transaction("IMMEDIATE", db => writeObservation(db, product, observation));
}

function readNotes(db, product) {
  return db.prepare(
    "SELECT kind,text,observedAt,source FROM notes WHERE product=? ORDER BY observedAt DESC, rowid DESC",
  ).all(product);
}

export function appendNote(product, input, now = Date.now()) {
  const {notes: [entry]} = validateImport({
    product, notes: [{...input, observedAt: new Date(now).toISOString()}],
  }, now);
  return transaction("IMMEDIATE", db => {
    db.prepare("INSERT INTO notes VALUES(?,?,?,?,?)")
      .run(product, entry.kind, entry.text, entry.observedAt, entry.source);
    return readNotes(db, product);
  });
}

const reachabilityHistoryLimit = 30;
const exists = (db, name) =>
  db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);

export function saveReachability(id, observation) {
  return transaction("IMMEDIATE", (db) => {
    db.exec(`CREATE TABLE IF NOT EXISTS portal_reachability
      (product TEXT PRIMARY KEY, observedAt TEXT, source TEXT, value TEXT)`);
    db.exec(`CREATE TABLE IF NOT EXISTS portal_reachability_history
      (product TEXT, observedAt TEXT, source TEXT, value TEXT, PRIMARY KEY(product,observedAt))`);
    db.prepare(`INSERT OR IGNORE INTO portal_reachability_history
      SELECT product,observedAt,source,value FROM portal_reachability WHERE product=?`).run(id);
    db.prepare(`INSERT OR REPLACE INTO portal_reachability_history VALUES(?,?,?,?)`)
      .run(id, observation.observedAt, observation.source, observation.value);
    db.prepare(`DELETE FROM portal_reachability_history WHERE product=? AND observedAt IN
      (SELECT observedAt FROM portal_reachability_history WHERE product=?
       ORDER BY observedAt DESC LIMIT -1 OFFSET ?)`).run(id, id, reachabilityHistoryLimit);
    db.prepare(`INSERT INTO portal_reachability VALUES(?,?,?,?)
      ON CONFLICT(product) DO UPDATE SET
        observedAt=excluded.observedAt, source=excluded.source, value=excluded.value
      WHERE excluded.observedAt >= portal_reachability.observedAt`)
      .run(id, observation.observedAt, observation.source, observation.value);
  });
}

export function saveAnalytics(id, results) {
  return transaction("IMMEDIATE", db => {
    db.exec(`CREATE TABLE IF NOT EXISTS portal_analytics
      (product TEXT, service TEXT, observedAt TEXT, data TEXT, PRIMARY KEY(product,service))`);
    const save = db.prepare(`INSERT INTO portal_analytics VALUES(?,?,?,?)
      ON CONFLICT(product,service) DO UPDATE SET observedAt=excluded.observedAt, data=excluded.data
      WHERE excluded.observedAt >= portal_analytics.observedAt`);
    for (const {service, observations, ...result} of results) {
      const changed = save.run(id, service, result.observedAt, JSON.stringify(result)).changes;
      if (changed) for (const observation of observations) writeObservation(db, id, observation);
    }
  });
}

function cloudView(db, now) {
  const stored = exists(db, "cloud_health") ? db.prepare("SELECT id, data FROM cloud_health").all() : [];
  const results = new Map(stored.map(row => [row.id, JSON.parse(row.data)]));
  return clouds.map(cloud => {
    const observation = results.get(cloud.id) ?? null;
    return {...cloud, observation:observation ? {...observation,
      freshness:now - Date.parse(observation.observedAt) >= 60 * 60000 ? "stale" : "fresh"} : null};
  });
}

function domainView(db) {
  const stored = exists(db,"cloud_domain_registrations")
    ? db.prepare("SELECT name,data FROM cloud_domain_registrations").all() : [];
  const byName = new Map(stored.map(row=>[row.name,JSON.parse(row.data)]));
  return {source:domainDashboard, dnsObservedAt, items:cloudflareZones.map(zone=>({
    ...zone, registration:byName.get(zone.name) ?? null,
  })).sort((a,b)=>(a.registration?.expiresAt ?? "~").localeCompare(b.registration?.expiresAt ?? "~") ||
    a.name.localeCompare(b.name))};
}

export function domainSnapshot() {
  return transaction("DEFERRED",domainView);
}

export function saveCloudRegistrations(items) {
  return transaction("IMMEDIATE",db=>{
    db.exec("CREATE TABLE IF NOT EXISTS cloud_domain_registrations(name TEXT PRIMARY KEY, observedAt TEXT NOT NULL, data TEXT NOT NULL)");
    const save=db.prepare("INSERT INTO cloud_domain_registrations VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET observedAt=excluded.observedAt,data=excluded.data WHERE excluded.observedAt >= cloud_domain_registrations.observedAt");
    for (const item of items) {
      if (!cloudflareZones.some(zone=>zone.name===item.name)) throw new Error("Unknown domain");
      save.run(item.name,item.observedAt,JSON.stringify(item));
    }
  });
}

export function cloudSnapshot(now = Date.now()) {
  return transaction("DEFERRED", db => cloudView(db, now));
}

export function saveCloudHealth(id, observation) {
  if (!clouds.some(cloud => cloud.id === id)) throw new Error("Unknown cloud");
  return transaction("IMMEDIATE", db => {
    db.exec("CREATE TABLE IF NOT EXISTS cloud_health(id TEXT PRIMARY KEY, observedAt TEXT NOT NULL, data TEXT NOT NULL)");
    db.prepare("INSERT INTO cloud_health VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET observedAt=excluded.observedAt,data=excluded.data WHERE excluded.observedAt >= cloud_health.observedAt")
      .run(id, observation.observedAt, JSON.stringify(observation));
  });
}

export function snapshot(now = Date.now()) {
  return transaction("DEFERRED", (db) => {
    const hasLatest = exists(db, "portal_reachability");
    const hasHistory = exists(db, "portal_reachability_history");
    const hasAnalytics = exists(db, "portal_analytics");
    const products = catalog.map(({ id, name, production, admin, repository, resources, local, icon, productionLabel, adminLabel, monitor, healthLabel, healthTarget }) => {
      const links = { production, admin };
      for (const row of db
        .prepare("SELECT role,url FROM links WHERE product=?")
        .all(id))
        links[row.role] = row.url;
      const notes = readNotes(db, id);
      const rows = db
        .prepare(
          "SELECT data FROM observations WHERE product=? ORDER BY kind,key",
        )
        .all(id);
      const reach = hasLatest &&
        db.prepare("SELECT observedAt,source,value FROM portal_reachability WHERE product=?").get(id);
      if (reach) rows.push({data: JSON.stringify({...reach, kind:"health", key:"portal_http", label:healthLabel ? healthLabel + "の HTTP 到達確認のみ" : "公開トップへの HTTP 到達確認のみ", freshForMinutes:30, monitor:true})});
      const history = hasHistory ? db.prepare(`SELECT observedAt,source,value FROM portal_reachability_history
        WHERE product=? ORDER BY observedAt DESC LIMIT ?`).all(id, reachabilityHistoryLimit) : [];
      if (reach && !history.length) history.push(reach);
      const observations = rows.map((row) => {
        const o = JSON.parse(row.data);
        const expires = Date.parse(o.observedAt) + o.freshForMinutes * 60000;
        return {
          ...o,
          expiresAt: new Date(expires).toISOString(),
          freshness: now >= expires ? "stale" : "fresh",
        };
      });
      const groups = {};
      for (const kind of ["health", "metric"]) {
        const items = observations.filter((o) => o.kind === kind);
        groups[kind] = {
          availability: items.length ? "observed" : "missing",
          items,
        };
      }
      groups.health.history = history.map(row => ({...row}));
      groups.metric.kpis = kpiSummary(id, groups.metric.items);
      const profile = analyticsProfile(id);
      const results = hasAnalytics ? db.prepare("SELECT service,data FROM portal_analytics WHERE product=?").all(id) : [];
      const analytics = {
        configured: {ga4: !!profile?.ga4, searchConsole: !!profile?.searchConsole},
        results: Object.fromEntries(results.map(({service, data}) => [service, JSON.parse(data)])),
      };
      return { id, name, links, repository, resources, local, icon, notes, analytics,
        ...(id === "pokoge" && {games: pokogeGameList()}),
        linkLabels: {production: productionLabel || "本番サイト", admin: adminLabel || "管理画面"},
        reachability: monitor === false ? null : {label: healthLabel || null, url: healthTarget || production}, ...groups };
    });
    return {
      schemaVersion: 1,
      generatedAt: new Date(now).toISOString(),
      clouds: cloudView(db, now),
      domains: domainView(db),
      products,
    };
  });
}
