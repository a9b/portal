import { isLocal } from "../../../lib/access.mjs";
import { readCloudHealth } from "../../../lib/cloud-health.mjs";
import { cloudSnapshot, saveCloudHealth } from "../../../lib/store.mjs";

export const config = {api:{bodyParser:false}};
const pending = new Set();
export default async function handler(req,res) {
  res.setHeader("Cache-Control","private, no-store");
  if (!isLocal(req)) return res.status(403).end();
  if (req.method !== "POST") {
    res.setHeader("Allow","POST");
    return res.status(405).end();
  }
  if (req.headers.origin !== "http://" + req.headers.host) return res.status(403).end();
  const {id} = req.query;
  if (!["gcp","aws"].includes(id)) return res.status(404).end();
  if (pending.has(id)) return res.status(409).end();
  pending.add(id);
  try {
    saveCloudHealth(id,await readCloudHealth(id));
    return res.status(200).json(cloudSnapshot().find(cloud=>cloud.id===id));
  } catch {
    return res.status(502).end();
  } finally {
    pending.delete(id);
  }
}
