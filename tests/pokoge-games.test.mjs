import assert from "node:assert/strict";
import {mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {test} from "node:test";
import {pokogeGameList} from "../lib/pokoge-games.mjs";

test("公式配信と開発中のゲームを区別し、新しいローカル作品を取り込む", () => {
  const root = mkdtempSync(join(tmpdir(),"portal-games-"));
  try {
    const add = (dir, data) => {
      mkdirSync(join(root,dir));
      writeFileSync(join(root,dir,"pokoge.json"),JSON.stringify(data));
    };
    add("parcel-box",{id:"parcel-box",title:"ローカル開発名",version:"2.0.0"});
    add("new-entry",{id:"new-entry",title:"開発用ゲーム",version:"0.0.1"});
    add("wrong-entry",{id:"new-entry",title:"誤ったゲーム",version:"0.0.1"});
    mkdirSync(join(root,"linked-entry"));
    symlinkSync(join(root,"new-entry","pokoge.json"),join(root,"linked-entry","pokoge.json"));
    const {items,localAvailable}=pokogeGameList(root);
    assert.equal(localAvailable,true);
    assert.equal(items.length,26);
    assert.equal(new Set(items.map(g=>g.id)).size,26);
    const parcel=items.find(g=>g.id==="parcel-box");
    assert.equal(parcel.title,"宅配ボックス番");
    assert.equal(parcel.publishedVersion,"1.0.1");
    assert.equal(parcel.localVersion,"2.0.0");
    assert.equal(items.find(g=>g.id==="new-entry").publicUrl,undefined);
    assert.equal(pokogeGameList(join(root,"missing")).localAvailable,false);
  } finally { rmSync(root,{force:true,recursive:true}); }
});
