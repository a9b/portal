import { isLocal } from "../../../lib/access.mjs";
import { analyticsProfile, readAnalytics } from "../../../lib/google-analytics.mjs";
import { saveAnalytics, snapshot } from "../../../lib/store.mjs";

const pending = new Set();
export const config = {api: {bodyParser: false}};

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (!isLocal(req)) return res.status(403).end();
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }
  if (req.headers.origin !== "http://" + req.headers.host) return res.status(403).end();
  const id = req.query.product;
  if (!analyticsProfile(id)) return res.status(404).end();
  if (pending.has(id)) return res.status(409).end();
  pending.add(id);
  try {
    const results = await readAnalytics(id);
    saveAnalytics(id, results);
    const {analytics, metric} = snapshot().products.find(product => product.id === id);
    return res.status(200).json({analytics, metric});
  } finally {
    pending.delete(id);
  }
}
