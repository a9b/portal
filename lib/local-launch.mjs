import { execFile, spawn } from "node:child_process";
import { constants } from "node:fs";
import { access, realpath } from "node:fs/promises";
import { connect } from "node:net";
import { homedir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { promisify } from "node:util";
import { catalog } from "./catalog.mjs";

const run = promisify(execFile);
const lsof = "/usr/sbin/lsof";
const states = globalThis[Symbol.for("9ualia.portal.local-launch")] ??= new Map();

function tcp(host, port) {
  return new Promise(resolve => {
    const socket = connect({host, port});
    const end = result => { socket.destroy(); resolve(result); };
    socket.setTimeout(350, () => end(false));
    socket.once("error", () => end(false));
    socket.once("connect", () => end(true));
  });
}

async function listenerDirectories(port, family = "") {
  const {stdout} = await run(lsof, ["-a", "-nP", "-i" + family + "TCP:" + port, "-sTCP:LISTEN", "-Fpc"], {timeout: 1800});
  const rows = stdout.split("\n");
  const pids = [...new Set(rows.flatMap((row, index) => /^p\d+$/.test(row)
    ? [/^c(?:node|next-server)(?: |$)/.test(rows[index + 1]) ? row.slice(1) : null] : []))];
  if (!pids.length) return [];
  return Promise.all(pids.map(async pid => {
    if (!pid) return null;
    const out = await run(lsof, ["-a", "-p", pid, "-d", "cwd", "-Fn"], {timeout: 1800});
    const path = out.stdout.split("\n").find(row => row.startsWith("n"))?.slice(1);
    return path ? realpath(path) : null;
  }));
}

async function inspectPort(port, root, dualStack) {
  const active = await Promise.all([tcp("127.0.0.1", port), dualStack ? tcp("::1", port) : false]);
  if (!active.some(Boolean)) return "idle";
  try {
    const directories = await listenerDirectories(port);
    if (directories.length && directories.every(dir => dir === root)) return "ready";
    return directories.includes(root) ? "mixed" : "busy";
  } catch {
    return "busy";
  }
}

function productConfig(id) {
  return typeof id === "string" ? catalog.find(p => p.id === id) : null;
}

async function productRoot(product) {
  const path = resolve(homedir(), product.local.directory.slice(2));
  try {
    const expected = join(await realpath(dirname(path)), product.id);
    const actual = await realpath(path);
    return actual === expected ? actual : null;
  } catch {
    return null;
  }
}

export async function localStatus(id) {
  const product = productConfig(id);
  if (!product) return null;
  if (process.platform !== "darwin") return {state: "unsupported"};
  const root = await productRoot(product);
  if (!root) return {state: "missing"};
  const managed = states.get(id);
  if (managed?.stopping) return {state: "stopping"};
  const port = product.local.launchPort;
  const dedicated = await inspectPort(port, root, true);
  const loopback = dedicated === "ready" && await tcp("127.0.0.1", port);
  if (loopback) return {state: "ready", url: product.local.launchUrl, managed: Boolean(managed?.child?.pid)};
  if (dedicated !== "idle") return {state: "busy"};
  const original = await inspectPort(3000, root, true);
  if (original === "ready") return {state: "ready", url: product.local.url, managed: false};
  if (original === "mixed") {
    for (const [family, address] of [["4", "127.0.0.1"], ["6", "::1"]]) {
      try {
        const directories = await listenerDirectories(3000, family);
        if (directories.length && directories.every(dir => dir === root) && await tcp(address, 3000)) {
          const host = family === "6" ? "[::1]" : address;
          return {state: "ready", url: "http://" + host + ":3000/", managed: false};
        }
      } catch {}
    }
    return {state: "mixed"};
  }
  if (managed?.child && !managed.failed)
    return {state: Date.now() - managed.started > 45000 ? "slow" : "starting", managed: true};
  if (managed?.failed) return {state: "failed"};
  return {state: "idle"};
}

function stopChild(child) {
  if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return;
  try { process.kill(-child.pid, "SIGTERM"); } catch {}
}

const cleanupKey = Symbol.for("9ualia.portal.local-launch.cleanup");
if (!globalThis[cleanupKey]) {
  globalThis[cleanupKey] = true;
  process.on("exit", () => {
    for (const state of states.values()) stopChild(state.child);
  });
}

export async function startLocal(id) {
  const product = productConfig(id);
  if (!product) return null;
  const status = await localStatus(id);
  if (!["idle", "failed"].includes(status.state)) return status;
  if (states.get(id)?.pending) return {state: "starting"};
  const entry = { pending: true };
  states.set(id, entry);
  try {
    const root = await productRoot(product);
    if (!root) return {state: "missing"};
    const cli = await realpath(join(root, "node_modules", "next", "dist", "bin", "next")).catch(() => null);
    if (!cli || !cli.startsWith(root + sep)) return {state: "dependencies"};
    await access(cli, constants.R_OK);
    const port = product.local.launchPort;
    if (await inspectPort(port, root, true) !== "idle") return {state: "busy"};
    const origin = new URL(product.local.launchUrl).origin;
    const env = Object.fromEntries(["HOME", "PATH", "TMPDIR", "LANG", "LC_ALL", "USER", "LOGNAME", "SHELL"]
      .filter(key => process.env[key]).map(key => [key, process.env[key]]));
    env.PATH = dirname(process.execPath) + ":" + (env.PATH || "/usr/bin:/bin:/usr/sbin:/sbin");
    Object.assign(env, {NODE_ENV: "development", NEXT_TELEMETRY_DISABLED: "1",
      NEXTAUTH_URL: origin, AUTH_URL: origin, NEXT_PUBLIC_APP_URL: origin});
    const child = spawn(process.execPath, [cli, "dev", "--hostname", "127.0.0.1", "--port", String(port)], {
      cwd: root, env, stdio: "ignore", detached: true,
    });
    entry.child = child;
    entry.started = Date.now();
    child.once("error", () => { entry.child = null; entry.failed = true; });
    child.once("exit", () => {
      entry.child = null;
      entry.failed = true;
      if (entry.stopping && states.get(id) === entry) states.delete(id);
    });
    child.unref();
    return {state: "starting", managed: true};
  } catch {
    entry.failed = true;
    return {state: "failed"};
  } finally {
    entry.pending = false;
  }
}

export async function stopLocal(id) {
  if (!productConfig(id)) return null;
  const state = states.get(id);
  if (state?.child) {
    state.stopping = true;
    stopChild(state.child);
    return {state: "stopping"};
  }
  return localStatus(id);
}
