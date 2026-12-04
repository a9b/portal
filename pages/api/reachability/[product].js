import { isLocal } from "../../../lib/access.mjs";
import { observeReachability } from "../../../lib/reachability.mjs";
import { saveReachability, snapshot } from "../../../lib/store.mjs";

export const config = { api: { bodyParser: false } };
const inFlight = new Set();

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (!isLocal(req)) return res.status(403).end();
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }
  if (req.headers.origin !== "http://" + req.headers.host) return res.status(403).end();
  const id = req.query.product;
  if (inFlight.has(id)) return res.status(409).end();
  inFlight.add(id);
  try {
    const observation = await observeReachability(id);
    if (!observation) return res.status(404).end();
    saveReachability(id, observation);
    res.status(200).json(snapshot().products.find((p) => p.id === id).health);
  } finally {
    inFlight.delete(id);
  }
}
