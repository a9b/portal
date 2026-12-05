import assert from "node:assert/strict";
import {test} from "node:test";
import {readCloudHealth,parseCloudFeed} from "../lib/cloud-health.mjs";

test("GCP は未終了の公開インシデントだけを数える",()=>{
  const active={id:"a",begin:"2026-12-01T10:00:00Z",end:"",service_name:"Cloud Run"};
  assert.deepEqual(parseCloudFeed("gcp",[active,active,{...active,id:"b",end:"2026-12-01T10:01:00Z"}]),{
    count:1,events:[{title:"Cloud Run",region:"",startedAt:"2026-12-01T10:00:00.000Z"}],
  });
  assert.deepEqual(parseCloudFeed("gcp",[]),{count:0,events:[]});
  assert.throws(()=>parseCloudFeed("gcp",[{service_name:"not an incident"}]));
});
test("AWS の公式公開フィードだけを読んで UTF-16BE を解釈する",async()=>{
  const payload=Buffer.from("\uFEFF"+JSON.stringify([{arn:"a",date:"1796119200",summary:"Region Availability",region_name:"UAE"}]),"utf16le").swap16();
  const result=await readCloudHealth("aws",{now:()=>1796120000000,request:async(url,options)=>{
    assert.equal(url,"https://health.aws.amazon.com/public/currentevents");
    assert.equal(options.redirect,"error");
    return new Response(payload,{headers:{"content-type":"application/json;charset=utf-16"}});
  }});
  assert.equal(result.count,1);
  assert.equal(result.events[0].region,"UAE");
  assert.equal(await readCloudHealth("not-a-provider",{request:()=>assert.fail("Requests must be allowlisted")}),null);
  await assert.rejects(readCloudHealth("aws",{request:()=>new Response("<html>login</html>")}));
});
