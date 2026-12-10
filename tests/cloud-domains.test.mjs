import assert from "node:assert/strict";
import {test} from "node:test";
import {cloudflareZones,parseRegistration,readCloudflareRegistrations} from "../lib/cloud-domains.mjs";

const record=(name,provider)=>({objectClassName:"domain",ldhName:name.toUpperCase(),
  entities:[{roles:["registrar"],vcardArray:["vcard",[["fn",{},"text",provider]]]}],
  events:[{eventAction:"expiration",eventDate:"2027-04-08T12:00:00Z"}]});

test("登録業者と公開期限をDNSゾーンとは別に扱う",()=>{
  assert.deepEqual(parseRegistration("waitin.app",record("waitin.app","CloudFlare, Inc.")),{
    registrar:"CloudFlare, Inc.",cloudflareRegistrar:true,expiresAt:"2027-04-08T12:00:00.000Z",
  });
  assert.equal(parseRegistration("waitin.app",record("waitin.app","Other Registrar")).cloudflareRegistrar,false);
  assert.throws(()=>parseRegistration("waitin.app",record("menute.app","Cloudflare, Inc.")));
});
test("台帳の固定URLだけを参照し、個別の取得失敗を区別する",async()=>{
  const out=await readCloudflareRegistrations({request:async (u,options)=>{
    const url=new URL(u);
    assert.ok(["pubapi.registry.google","rdap.verisign.com"].includes(url.host));
    assert.equal(options.redirect,"error");
    const name=url.pathname.split("/").at(-1);
    assert.ok(cloudflareZones.some(zone=>zone.name===name));
    return name==="menute.app" ? new Response(null,{status:503}) : Response.json(record(name,"Cloudflare, Inc."));
  }});
  assert.equal(out.items.length,5);
  assert.ok(out.items.some(item=>item.name==="gala-kidsschool.com"));
  assert.deepEqual(out.failed,["menute.app"]);
});
