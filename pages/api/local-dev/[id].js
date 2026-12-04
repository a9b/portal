import { isLocal } from "../../../lib/access.mjs";
import { localStatus, startLocal, stopLocal } from "../../../lib/local-launch.mjs";

export const config = { api: { bodyParser: false } };

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (!isLocal(req)) return res.status(403).end();
  if (!["GET", "POST", "DELETE"].includes(req.method)) {
    res.setHeader("Allow", "GET, POST, DELETE");
    return res.status(405).end();
  }
  if (req.method !== "GET" && req.headers.origin !== "http://" + req.headers.host)
    return res.status(403).end();
  const action = req.method === "POST" ? startLocal : req.method === "DELETE" ? stopLocal : localStatus;
  const result = await action(req.query.id);
  return result ? res.status(200).json(result) : res.status(404).end();
}
