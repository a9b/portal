import { isLocal } from "../../lib/access.mjs";
import { snapshot } from "../../lib/store.mjs";

export default function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (!isLocal(req)) return res.status(403).end();
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).end();
  }
  res.status(200).json(snapshot());
}
