import { isLocal } from "../../../lib/access.mjs";
import { businessKpis } from "../../../lib/business-kpis.mjs";
import { catalog } from "../../../lib/catalog.mjs";
import { createHash } from "node:crypto";
import { appendNote, saveMetric, snapshot } from "../../../lib/store.mjs";
import { validateImport } from "../../../lib/validate.mjs";

export const config = {api: {bodyParser: {sizeLimit: "16kb"}}};

function metricInput(product, data, now) {
  const fields = ["kind", "label", "value", "unit", "period", "definition", "source", "observedAt", "freshForMinutes"];
  if (Object.keys(data).some(key => !fields.includes(key)) || typeof data.label !== "string" ||
      typeof data.period !== "string" || typeof data.definition !== "string") throw new Error("invalid metric");
  const kpi = businessKpis(product).find(item => item.label === data.label.trim().normalize("NFC"));
  if (kpi && (!Number.isSafeInteger(data.value) || data.value < 0)) throw new Error("invalid store count");
  const key = kpi?.key ?? "manual-" + createHash("sha256").update(data.label.trim().normalize("NFC")).digest("hex");
  const {observations: [metric]} = validateImport({
    product, observations: [{
      ...data, ...(kpi ? {label: kpi.label, unit: kpi.unit, definition: kpi.definition} : {}),
      key, observedAt: data.observedAt ?? new Date(now).toISOString(),
    }],
  }, now);
  return metric;
}

export default function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (!isLocal(req)) return res.status(403).end();
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }
  if (req.headers.origin !== "http://" + req.headers.host) return res.status(403).end();
  if (!req.headers["content-type"]?.match(/^application\/json(?:;|$)/i)) return res.status(415).end();
  const product = req.query.product;
  if (!catalog.some(p => p.id === product)) return res.status(404).end();
  const data = req.body;
  if (!data || typeof data !== "object" || Array.isArray(data)) return res.status(400).end();
  if (data.kind === "metric") {
    let metric;
    try {
      metric = metricInput(product, data, Date.now());
    } catch {
      return res.status(400).json({message: "値・対象期間・定義・出典・取得日時を確認してください"});
    }
    if (!saveMetric(product, metric)) {
      return res.status(409).json({message: "同じ指標に新しい観測が登録されています"});
    }
    return res.status(200).json(snapshot().products.find(p => p.id === product).metric);
  }
  if (Object.keys(data).some(key => !["kind", "text", "source"].includes(key)) ||
      !["check", "update", "decision"].includes(data.kind) ||
      typeof data.text !== "string" || !data.text.trim() || data.text.length > 2000 ||
      typeof data.source !== "string" || !data.source.trim() || data.source.length > 500) {
    return res.status(400).json({message: "内容と出典を確認してください"});
  }
  return res.status(201).json(appendNote(product, data));
}
