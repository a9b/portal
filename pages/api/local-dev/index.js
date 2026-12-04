import { isLocal } from "../../../lib/access.mjs";
import { catalog } from "../../../lib/catalog.mjs";
import { localStatus } from "../../../lib/local-launch.mjs";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (!isLocal(req)) return res.status(403).end();
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).end();
  }
  const states = {};
  const showDetails = req.query.details === "1";
  for (let i = 0; i < catalog.length; i += 4) {
    await Promise.all(catalog.slice(i, i + 4).map(async ({id}) => {
      let status;
      try { status = await localStatus(id); }
      catch { status = {state: "unavailable"}; }
      states[id] = showDetails ? status : status.state;
    }));
  }
  return res.status(200).json(states);
}
