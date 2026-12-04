import { readFileSync } from "node:fs";
import { importProduct } from "../lib/store.mjs";

try {
  if (process.argv.length !== 3)
    throw new Error("使い方: npm run import -- /path/to/product.json");
  const data = JSON.parse(readFileSync(process.argv[2], "utf8"));
  importProduct(data);
  console.log(data.product + " を取り込みました。");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
