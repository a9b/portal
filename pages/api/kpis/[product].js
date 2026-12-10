import { isLocal } from "../../../lib/access.mjs";
import { kpiSources, readKpis } from "../../../lib/neon-kpis.mjs";
import { importProduct, snapshot } from "../../../lib/store.mjs";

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
  if (!Object.hasOwn(kpiSources, id)) return res.status(404).end();
  if (pending.has(id)) return res.status(409).end();
  pending.add(id);
  try {
    const result = await readKpis(id);
    if (result.state === "updated") importProduct({product: id, observations: result.observations});
    return res.status(200).json({state: result.state, metric: snapshot().products.find(p => p.id === id).metric});
  } finally { pending.delete(id); }
}
