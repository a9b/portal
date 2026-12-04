import { catalog } from "./catalog.mjs";

function fail(path, message) {
  throw new Error(`${path}: ${message}`);
}

function object(value, fields, path) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    fail(path, "オブジェクトが必要です");
  for (const key of Object.keys(value)) {
    if (!fields.includes(key)) fail(path, `未対応の項目 ${key}`);
  }
  return value;
}

function string(value, path, limit = 500) {
  if (typeof value !== "string" || !value.trim() || value.length > limit)
    fail(path, `1〜${limit} 文字で入力してください`);
  return value.trim();
}

function choice(value, allowed, path) {
  if (!allowed.includes(value))
    fail(path, allowed.join(" / ") + " から選んでください");
  return value;
}

function timestamp(value, path, now) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)
  )
    fail(path, "UTC の ISO 8601 日時を指定してください");
  const date = new Date(value);
  const canonical = value.includes(".") ? value : value.slice(0, -1) + ".000Z";
  if (isNaN(date) || date.toISOString() !== canonical || date.getTime() > now) {
    fail(path, "実在する現在以前の日時を指定してください");
  }
  return date.toISOString();
}

function link(value, path) {
  if (value === null) return null;
  const raw = string(value, path, 2000);
  let url;
  try {
    url = new URL(raw);
  } catch {
    fail(path, "URL が不正です");
  }
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    fail(
      path,
      "認証情報・クエリ・フラグメントを含まない HTTP(S) URL が必要です",
    );
  return url.href;
}

function note(input, now) {
  object(input, ["kind", "text", "observedAt", "source"], "notes[]");
  return {
    kind: choice(input.kind, ["check", "update", "decision"], "notes.kind"),
    text: string(input.text, "notes.text", 2000),
    observedAt: timestamp(input.observedAt, "notes.observedAt", now),
    source: string(input.source, "notes.source"),
  };
}

function observation(input, now) {
  const path = "observations";
  object(
    input,
    [
      "kind",
      "key",
      "label",
      "value",
      "unit",
      "observedAt",
      "source",
      "freshForMinutes",
      "definition", "period",
    ],
    path,
  );
  const kind = choice(input.kind, ["health", "metric"], path + ".kind");
  const key = string(input.key, path + ".key", 80);
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(key))
    fail(path + ".key", "小文字英数字と - _ が使えます");
  if (
    !Number.isSafeInteger(input.freshForMinutes) ||
    input.freshForMinutes < 1 ||
    input.freshForMinutes > 525600
  )
    fail(path + ".freshForMinutes", "1〜525600 の整数が必要です");
  if (kind === "metric" && !Number.isFinite(input.value))
    fail(path + ".value", "有限の数値が必要です");
  if (kind === "health" && input.unit !== undefined)
    fail(path + ".unit", "単位は指標にのみ設定できます");
  return {
    kind,
    key,
    label: string(input.label, path + ".label", 100),
    value:
      kind === "metric"
        ? input.value
        : choice(
            input.value,
            ["up", "down", "degraded", "unknown"],
            path + ".value",
          ),
    unit:
      input.unit === undefined ? null : string(input.unit, path + ".unit", 40),
    ...(input.definition !== undefined ? {definition:string(input.definition, path+".definition")} : {}),
    ...(input.period !== undefined ? {period:string(input.period, path+".period")} : {}),
    observedAt: timestamp(input.observedAt, path + ".observedAt", now),
    source: string(input.source, path + ".source"),
    freshForMinutes: input.freshForMinutes,
  };
}

export function validateImport(input, now = Date.now()) {
  object(input, ["product", "links", "notes", "observations"], "input");
  const product = choice(
    input.product,
    catalog.map((p) => p.id),
    "product",
  );
  if (Object.keys(input).length < 2)
    fail("input", "更新項目を指定してください");
  const result = { product };
  if ("links" in input) {
    object(input.links, ["production", "admin"], "links");
    result.links = Object.fromEntries(
      Object.entries(input.links).map(([k, v]) => [k, link(v, "links." + k)]),
    );
  }
  for (const [field, parse] of [
    ["notes", note],
    ["observations", observation],
  ]) {
    if (!(field in input)) continue;
    if (!Array.isArray(input[field])) fail(field, "配列が必要です");
    result[field] = input[field].map((item) => parse(item, now));
  }
  const seen = new Set();
  for (const item of result.observations ?? []) {
    const id = item.kind + "/" + item.key;
    if (seen.has(id)) fail("observations", "同じ観測対象が重複しています");
    seen.add(id);
  }
  return result;
}
