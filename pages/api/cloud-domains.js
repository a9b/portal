import {isLocal} from "../../lib/access.mjs";
import {readCloudflareRegistrations} from "../../lib/cloud-domains.mjs";
import {domainSnapshot,saveCloudRegistrations} from "../../lib/store.mjs";

export const config = {api:{bodyParser:false}};
let pending = false;
export default async function handler(req,res) {
  res.setHeader("Cache-Control","private, no-store");
  if (!isLocal(req)) return res.status(403).end();
  if (req.method !== "POST") {
    res.setHeader("Allow","POST");
    return res.status(405).end();
  }
  if (req.headers.origin !== "http://" + req.headers.host) return res.status(403).end();
  if (pending) return res.status(409).end();
  pending = true;
  try {
    const {items,failed}=await readCloudflareRegistrations();
    if (!items.length) return res.status(502).end();
    saveCloudRegistrations(items);
    return res.status(200).json({domains:domainSnapshot(),failed});
  } catch {
    return res.status(502).end();
  } finally {
    pending = false;
  }
}
