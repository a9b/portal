const sources = {
  gcp:"https://status.cloud.google.com/incidents.json",
  aws:"https://health.aws.amazon.com/public/currentevents",
};
const clean = (value, limit = 160) => typeof value === "string" ? value.trim().slice(0, limit) : "";
const iso = time => Number.isFinite(time) ? new Date(time).toISOString() : null;

export function parseCloudFeed(id, items) {
  if (!Array.isArray(items) || !Object.hasOwn(sources, id)) throw new Error("Invalid public feed");
  const events = [];
  const keys = new Set();
  for (const row of items) {
    if (!row || typeof row !== "object") throw new Error("Invalid public feed entry");
    if (id === "gcp") {
      const started = Date.parse(row.begin);
      if (!row.id || !Number.isFinite(started)) throw new Error("Invalid GCP event");
      if (row.end && !Number.isFinite(Date.parse(row.end))) throw new Error("Invalid GCP closing date");
      if (row.end || keys.has(row.id)) continue;
      keys.add(row.id);
      events.push({title:clean(row.service_name) || "Google Cloud", region:"", startedAt:iso(started)});
    } else {
      const started = Number(row.date) * 1000;
      if (!row.arn || !row.date || !Number.isFinite(started)) throw new Error("Invalid AWS event");
      if (keys.has(row.arn)) continue;
      keys.add(row.arn);
      events.push({title:clean(row.summary) || clean(row.service_name) || "AWS", region:clean(row.region_name), startedAt:iso(started)});
    }
  }
  events.sort((a,b)=>b.startedAt.localeCompare(a.startedAt));
  return {count:events.length, events:events.slice(0,5)};
}

async function readResponse(response) {
  if (!response.ok || !response.body || !/application\/json/i.test(response.headers.get("content-type") || "")) throw new Error("Unavailable public feed");
  const reader = response.body.getReader(), chunks = [];
  let bytes = 0;
  try {
    while (true) {
      const {value,done} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 4 * 1024 * 1024) throw new Error("Large public feed");
      chunks.push(value);
    }
  } finally {
    if (bytes > 4 * 1024 * 1024) void reader.cancel().catch(()=>{});
    reader.releaseLock();
  }
  const data = Buffer.concat(chunks);
  const encoding = data[0] === 0xfe && data[1] === 0xff ? "utf-16be"
    : data[0] === 0xff && data[1] === 0xfe ? "utf-16le" : "utf-8";
  return JSON.parse(new TextDecoder(encoding, {fatal:true}).decode(data));
}

export async function readCloudHealth(id, {request=fetch, now=Date.now}={}) {
  if (!Object.hasOwn(sources,id)) return null;
  const source = sources[id];
  const response = await request(source,{redirect:"error",signal:AbortSignal.timeout(9000),cache:"no-store"});
  return {source, observedAt:new Date(now()).toISOString(), ...parseCloudFeed(id, await readResponse(response))};
}
