import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

export const scopes = Object.freeze({
  ga4: "https://www.googleapis.com/auth/analytics.readonly",
  searchConsole: "https://www.googleapis.com/auth/webmasters.readonly",
});
export const tokenUrl = "https://oauth2.googleapis.com/token";

export function credentialsPath() {
  const data = process.platform === "darwin" ? join(homedir(), "Library", "Application Support")
    : process.env.XDG_DATA_HOME || join(homedir(), ".local", "share");
  return resolve(process.env.PORTAL_GOOGLE_CREDENTIALS || join(data, "9ualia", "portal", "google-oauth.json"));
}

export function analyticsProfile(id) {
  if (!["waitin", "menute"].includes(id)) return null;
  const ga4 = id === "waitin" ? "544147674" : process.env.PORTAL_MENUTE_GA4_PROPERTY;
  return {ga4: /^\d{5,20}$/.test(ga4 ?? "") ? ga4 : null, searchConsole: "sc-domain:" + id + ".app"};
}

export function reportDates(now) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date(now));
  const get = type => Number(parts.find(part => part.type === type).value);
  const today = Date.UTC(get("year"), get("month") - 1, get("day"));
  const back = days => new Date(today - days * 86400000).toISOString().slice(0, 10);
  return {startDate: back(10), endDate: back(4)};
}

async function googleToken(request) {
  let credentials;
  try {
    credentials = JSON.parse(await readFile(credentialsPath(), "utf8"));
    if (credentials.type !== "authorized_user" ||
        !["client_id", "client_secret", "refresh_token"].every(key =>
          typeof credentials[key] === "string" && credentials[key])) return {state: "authRequired"};
  } catch { return {state: "authRequired"}; }
  try {
    const res = await request(tokenUrl, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
      body: new URLSearchParams({
        grant_type: "refresh_token", client_id: credentials.client_id,
        client_secret: credentials.client_secret, refresh_token: credentials.refresh_token,
      }),
    });
    const body = await res.json();
    if (!res.ok) return {state: res.status === 400 || res.status === 401 ? "authRequired" : "failed"};
    if (typeof body.access_token !== "string" || !body.access_token) return {state: "failed"};
    const granted = body.scope || credentials.scope;
    if (typeof granted !== "string") return {state: "authRequired"};
    return {token: body.access_token, granted: new Set(granted.split(/\s+/))};
  } catch { return {state: "failed"}; }
}

const freshForMinutes = 1440;
const definitions = {
  ga4ActiveUsers: ["ga4_active_users", "GA4 アクティブユーザー", "人", "期間内のアクティブユーザー数（GA4 プロパティ全体）"],
  ga4Sessions: ["ga4_sessions", "GA4 セッション", "件", "期間内に開始されたセッション数（GA4 プロパティ全体）"],
  searchClicks: ["gsc_clicks", "Google 検索クリック", "件", "Google ウェブ検索の自然検索結果からのクリック数"],
  searchImpressions: ["gsc_impressions", "Google 検索表示", "回", "Google ウェブ検索結果での表示回数"],
};

function count(value) {
  if (typeof value === "string" && /^\d+$/.test(value)) value = Number(value);
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("invalid count");
  return value;
}

export async function readAnalytics(id, {request = fetch, now = Date.now()} = {}) {
  const profile = analyticsProfile(id);
  if (!profile) return null;
  const dates = reportDates(now);
  const auth = await googleToken(request);
  return Promise.all(Object.keys(scopes).map(async service => {
    const result = state => ({
      service, state, ...dates, observedAt: new Date(now).toISOString(), observations: [],
    });
    if (!profile[service]) return result("notConfigured");
    if (auth.state) return result(auth.state);
    if (!auth.granted.has(scopes[service])) return result("authRequired");

    const ga4 = service === "ga4";
    const names = ["activeUsers", "sessions"];
    const url = ga4 ? `https://analyticsdata.googleapis.com/v1beta/properties/${profile.ga4}:runReport`
      : `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(profile.searchConsole)}/searchAnalytics/query`;
    const payload = ga4 ? {dateRanges: [dates], metrics: names.map(name => ({name})), limit: "1"}
      : {...dates, type: "web", dataState: "final", aggregationType: "byProperty", rowLimit: 1};
    try {
      const res = await request(url, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
        headers: {Authorization: "Bearer " + auth.token, "Content-Type": "application/json"},
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        return result(res.status === 401 ? "authRequired" : res.status === 403 ? "forbidden" : "failed");
      }
      const report = await res.json();
      if (ga4 && (report.metadata?.subjectToThresholding || report.metadata?.samplingMetadatas?.length)) {
        return result("limited");
      }
      if (report.rows !== undefined && !Array.isArray(report.rows)) return result("failed");
      const row = report.rows?.[0];
      if (!row) return result("noData");
      if (ga4 && !names.every((name, i) => report.metricHeaders?.[i]?.name === name)) return result("failed");
      const labels = ga4 ? [definitions.ga4ActiveUsers, definitions.ga4Sessions]
        : [definitions.searchClicks, definitions.searchImpressions];
      const timezone = ga4 ? report.metadata?.timeZone || "プロパティのタイムゾーン" : "米国太平洋時間";
      const period = dates.startDate + "〜" + dates.endDate + "（" + timezone + "）";
      const source = ga4 ? "GA4 Data API · " + profile.ga4 : "Search Console API · " + profile.searchConsole;

      const out = result("updated");
      out.observations = labels.map(([key, label, unit, definition], i) => ({
        kind: "metric", key, label, unit, definition, period, source, freshForMinutes, sourceService: service,
        value: count(ga4 ? row.metricValues?.[i]?.value : row[i === 0 ? "clicks" : "impressions"]),
        observedAt: out.observedAt,
      }));
      return out;
    } catch { return result("failed"); }
  }));
}
