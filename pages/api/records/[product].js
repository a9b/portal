import { allowedRequest } from "../../../lib/access.mjs";
import { catalog } from "../../../lib/catalog.mjs";
import { appendNote } from "../../../lib/store.mjs";

export const config = {api: {bodyParser: {sizeLimit: "16kb"}}};

export default function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (!allowedRequest(req)) return res.status(403).end();
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }
  if (req.headers.origin !== "http://" + req.headers.host) return res.status(403).end();
  if (!req.headers["content-type"]?.match(/^application\/json(?:;|$)/i)) return res.status(415).end();
  const product = req.query.product;
  if (!catalog.some(p => p.id === product)) return res.status(404).end();
  const data = req.body;
  if (!data || typeof data !== "object" || Array.isArray(data) ||
      Object.keys(data).some(key => !["kind", "text", "source"].includes(key)) ||
      !["check", "update", "decision"].includes(data.kind) ||
      typeof data.text !== "string" || !data.text.trim() || data.text.length > 2000 ||
      typeof data.source !== "string" || !data.source.trim() || data.source.length > 500) {
    return res.status(400).json({message: "内容と出典を確認してください"});
  }
  return res.status(201).json(appendNote(product, data));
}
