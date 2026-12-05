import {lstatSync, readFileSync, readdirSync, realpathSync} from "node:fs";
import {homedir} from "node:os";
import {join} from "node:path";
import {pokogeReleaseObservedAt, pokogeReleases} from "./data/pokoge-releases.mjs";

const safeId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const clean = (value, max) => typeof value === "string" && value.trim()
  ? value.trim().slice(0, max) : null;

export function pokogeGameList(directory = join(homedir(), "Dropbox", "9ualia", "pokoge", "games")) {
  const local = new Map();
  let localAvailable = false;
  try {
    const root = realpathSync(directory);
    for (const dir of readdirSync(root, {withFileTypes:true})) {
      const id = dir.name;
      if (!dir.isDirectory() || !safeId.test(id)) continue;
      try {
        const file = join(root, id, "pokoge.json");
        const stat = lstatSync(file);
        if (!stat.isFile() || stat.size > 32768 || realpathSync(file) !== file) continue;
        const manifest = JSON.parse(readFileSync(file, "utf8"));
        if (manifest.id !== id) continue;
        const title = clean(manifest.title, 120);
        if (!title) continue;
        local.set(id, {id, title, localVersion:clean(manifest.version, 40)});
      } catch {}
    }
    localAvailable = true;
  } catch {}
  const rows = pokogeReleases.map(release=>({...release, localVersion:local.get(release.id)?.localVersion ?? null}));
  for (const game of local.values()) {
    if (!rows.some(row=>row.id===game.id)) rows.push(game);
  }
  return {
    items:rows, localAvailable,
    source:{published:"Pokoge 開発者コンソール", local:"games/*/pokoge.json", publishedObservedAt:pokogeReleaseObservedAt},
  };
}
