const root = "https://dash.cloudflare.com/f5018c8ca03cf1b38aec95cdaeee34dc";
export const domainDashboard = {
  dns:root + "/domains/overview",
  registrations:root + "/domains/registrations",
};
export const dnsObservedAt = "2026-12-05T09:14:00.000Z";
export const cloudflareZones = ["96over.com", "9ualia.com", "9ualia.net", "gala-kidsschool.com", "menute.app", "waitin.app"]
  .map(name=>({name,dnsStatus:"active",dnsUrl:root + "/" + name + "/dns/records"}));
const registries = {
  "com":"https://rdap.verisign.com/com/v1/domain/",
  "net":"https://rdap.verisign.com/net/v1/domain/",
  "app":"https://pubapi.registry.google/rdap/domain/",
};

export function parseRegistration(name, record) {
  if (record?.objectClassName !== "domain" || record.ldhName?.toLowerCase() !== name)
    throw new Error("RDAP domain mismatch");
  const registrar = record.entities?.find(entity=>entity.roles?.includes("registrar"));
  const registrarName = registrar?.vcardArray?.[1]?.find(entry=>entry[0]==="fn")?.[3];
  if (typeof registrarName !== "string" || !registrarName.trim()) throw new Error("RDAP registrar missing");
  const expires = Date.parse(record.events?.find(event=>event.eventAction==="expiration")?.eventDate);
  return {registrar:registrarName.trim().slice(0,120), cloudflareRegistrar:/^cloudflare,? inc\.?$/i.test(registrarName.trim()),
    expiresAt:Number.isFinite(expires) ? new Date(expires).toISOString() : null};
}

export async function readCloudflareRegistrations({request=fetch,now=Date.now}={}) {
  const results = await Promise.allSettled(cloudflareZones.map(async ({name})=>{
    const source=registries[name.split(".").at(-1)] + name;
    const response=await request(source,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(7000)});
    if (!response.ok) throw new Error("RDAP unavailable");
    const data=await response.json();
    return {name,source,observedAt:new Date(now()).toISOString(),...parseRegistration(name,data)};
  }));
  return {items:results.filter(r=>r.status==="fulfilled").map(r=>r.value),
    failed:results.flatMap((r,i)=>r.status==="rejected" ? [cloudflareZones[i].name] : [])};
}
