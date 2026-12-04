import { createServer } from "node:http";
import next from "next";
import { allowedRequest } from "./lib/access.mjs";

const hostname = "127.0.0.1";
const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("PORT が不正です");
const dev = process.argv.includes("--dev");
process.env.NEXT_TELEMETRY_DISABLED = "1";
const app = next({ dev, hostname, port });
await app.prepare();
const handle = app.getRequestHandler();
const server = createServer((req, res) => {
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  if (!allowedRequest(req)) {
    res.writeHead(403).end();
    return;
  }
  handle(req, res);
});
server.on("upgrade", (req, socket, head) => {
  if (dev && allowedRequest(req)) app.getUpgradeHandler()(req, socket, head);
  else socket.destroy();
});
server.listen(port, hostname, () =>
  console.log(`Portal: http://${hostname}:${port}`),
);


for (const [signal, code] of [["SIGINT", 130], ["SIGTERM", 143]]) {
  process.once(signal, () => process.exit(code));
}
