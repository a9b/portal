import { execFile, spawn } from "node:child_process";
import { constants } from "node:fs";
import { access, realpath } from "node:fs/promises";
import { request } from "node:http";
import { connect, createServer } from "node:net";
import { homedir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { promisify } from "node:util";
import { catalog } from "./catalog.mjs";

const run = promisify(execFile);
const lsof = "/usr/sbin/lsof";
const adapter = product => product.local.mode || "next";
const processPattern = {
  next: /^c(?:node|next-server)(?: |$)/,
  gatsby: /^cnode(?: |$)/,
  wrangler: /^cworkerd(?: |$)/,
  "pokoge-preview": /^c[Pp]ython(?:[0-9.]*)(?: |$)/,
};
const previewScript = join(process.cwd(), "scripts", "pokoge-preview.py");
const states = globalThis[Symbol.for("9ualia.portal.local-launch")] ??= new Map();
const probes = globalThis[Symbol.for("9ualia.portal.local-probes")] ??= new Map();

function tcp(host, port) {
  return new Promise(resolve => {
    const socket = connect({host, port});
    const end = result => { socket.destroy(); resolve(result); };
    socket.setTimeout(350, () => end(false));
    socket.once("error", () => end(false));
    socket.once("connect", () => end(true));
  });
}

async function listenerDirectories(port, mode, family = "") {
  const {stdout} = await run(lsof, ["-a", "-nP", "-i" + family + "TCP:" + port, "-sTCP:LISTEN", "-Fpc"], {timeout: 1800});
  const rows = stdout.split("\n");
  const pids = [...new Set(rows.flatMap((row, index) => /^p\d+$/.test(row)
    ? [processPattern[mode].test(rows[index + 1]) ? row.slice(1) : null] : []))];
  if (!pids.length) return [];
  return Promise.all(pids.map(async pid => {
    if (!pid) return null;
    const out = await run(lsof, ["-a", "-p", pid, "-d", "cwd", "-Fn"], {timeout: 1800});
    const path = out.stdout.split("\n").find(row => row.startsWith("n"))?.slice(1);
    return path ? realpath(path) : null;
  }));
}

async function inspectPort(port, root, mode, dualStack) {
  const active = await Promise.all([tcp("127.0.0.1", port), dualStack ? tcp("::1", port) : false]);
  if (!active.some(Boolean)) return "idle";
  try {
    const directories = await listenerDirectories(port, mode);
    if (directories.length && directories.every(dir => dir === root)) return "ready";
    return directories.includes(root) ? "mixed" : "busy";
  } catch {
    return "busy";
  }
}

const launchPorts = product => [product.local.launchPort, ...product.local.fallbackPorts];
const localUrl = (product, port) => "http://127.0.0.1:" + port + (product.local.page || "/");

function readLocalStatus(url) {
  return new Promise(resolve => {
    const req = request(url, {method:"HEAD", agent: false, signal: AbortSignal.timeout(5000)}, res => {
      res.resume();
      resolve(res.statusCode);
    });
    req.on("error", () => resolve(null));
    req.end();
  });
}

async function checkedPage(url, entry, fresh) {
  const managed = Boolean(entry?.child);
  let cached = probes.get(url);
  if (!cached || (cached.until && (fresh || cached.until <= Date.now()))) {
    cached = {pending: readLocalStatus(url)};
    probes.set(url, cached);
    cached.pending.then(code => {
      cached.until = Date.now() + (code >= 200 && code < 400 ? 15000 : 2000);
    });
  }
  const code = await cached.pending;
  if (code >= 200 && code < 400) return {state: "ready", url, managed};
  if (code === null && managed && Date.now() - entry.started < 45000)
    return {state: "starting", managed};
  return {state: "unhealthy", managed, ...(code !== null && {httpStatus: code})};
}

function canBind(port) {
  return new Promise(resolve => {
    const listener = createServer();
    listener.once("error", () => resolve(false));
    listener.listen({port, host: "127.0.0.1", exclusive: true}, () => {
      listener.close(() => resolve(true));
    });
  });
}

function productConfig(id) {
  return typeof id === "string" ? catalog.find(p => p.id === id) : null;
}

async function productRoot(product) {
  const path = resolve(homedir(), product.local.directory.slice(2));
  try {
    const expected = join(await realpath(dirname(path)), path.split(sep).at(-1));
    const actual = await realpath(path);
    return actual === expected ? actual : null;
  } catch {
    return null;
  }
}

export async function localStatus(id, {fresh = false} = {}) {
  const product = productConfig(id);
  if (!product) return null;
  if (adapter(product) === "manual") return {state: "manual"};
  if (process.platform !== "darwin") return {state: "unsupported"};
  const root = await productRoot(product);
  if (!root) return {state: "missing"};
  const managed = states.get(id);
  if (managed?.stopping) return {state: "stopping"};
  const mode = adapter(product);
  const ports = launchPorts(product);
  const inspections = await Promise.all(ports.map(port => inspectPort(port, root, adapter(product), true)));
  const ordered = managed?.port ? [managed.port, ...ports.filter(port => port !== managed.port)] : ports;
  for (const port of ordered) {
    if (inspections[ports.indexOf(port)] === "ready" && await tcp("127.0.0.1", port))
      return checkedPage(localUrl(product, port), managed?.port === port ? managed : null, fresh);
  }
  const originalPort = Number(new URL(product.local.url).port);
  const original = await inspectPort(originalPort, root, mode, true);
  if (original === "ready") return checkedPage(product.local.url, null, fresh);
  if (original === "mixed") {
    for (const [family, address] of [["4", "127.0.0.1"], ["6", "::1"]]) {
      try {
        const directories = await listenerDirectories(originalPort, mode, family);
        if (directories.length && directories.every(dir => dir === root) && await tcp(address, originalPort)) {
          const host = family === "6" ? "[::1]" : address;
          return checkedPage("http://" + host + ":" + originalPort + (product.local.page || "/"), null, fresh);
        }
      } catch {}
    }
    return {state: "mixed"};
  }
  if ((managed?.child || managed?.pending) && !managed.failed)
    return {state: Date.now() - managed.started > 45000 ? "slow" : "starting", managed: true};
  if (inspections.every(value => value !== "idle")) return {state: "busy"};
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

async function launchNext(product, root, command, entry) {
  entry.pending = true;
  try {
    for (const port of launchPorts(product)) {
      if (entry.tried.has(port)) continue;
      entry.tried.add(port);
      if (await inspectPort(port, root, adapter(product), true) !== "idle" || !(await canBind(port))) continue;
      if (entry.stopping) return {state: "stopping"};
      probes.delete(localUrl(product, port));
      const origin = new URL(localUrl(product, port)).origin;
      const env = Object.fromEntries(["HOME", "PATH", "TMPDIR", "LANG", "LC_ALL", "USER", "LOGNAME", "SHELL"]
        .filter(key => process.env[key]).map(key => [key, process.env[key]]));
      env.PATH = dirname(process.execPath) + ":" + (env.PATH || "/usr/bin:/bin:/usr/sbin:/sbin");
      Object.assign(env, {NODE_ENV: "development", NEXT_TELEMETRY_DISABLED: "1",
        NEXTAUTH_URL: origin, AUTH_URL: origin, NEXT_PUBLIC_APP_URL: origin});
      const mode = adapter(product);
      const args = mode === "pokoge-preview" ? ["-B", command.cli, root, String(port)]
        : mode === "wrangler" ? [command.cli, "dev", "--env=", "--ip", "127.0.0.1", "--port", String(port)]
        : [command.cli, mode === "gatsby" ? "develop" : "dev",
            mode === "gatsby" ? "--host" : "--hostname", "127.0.0.1", "--port", String(port)];
      if (mode === "gatsby") env.GATSBY_TELEMETRY_DISABLED = "1";
      if (mode === "wrangler") env.WRANGLER_SEND_METRICS = "false";
      const child = spawn(command.executable, args, {
        cwd: root, env, stdio: "ignore", detached: true,
      });
      entry.child = child;
      entry.port = port;
      child.once("error", () => { entry.child = null; entry.failed = true; });
      child.once("exit", async (code) => {
        if (entry.child !== child) return;
        entry.child = null;
        if (entry.stopping) {
          if (states.get(product.id) === entry) states.delete(product.id);
          return;
        }
        // A process may reserve the inspected port after our bind check.
        // Retry only when it actually became unavailable, not on application errors.
        entry.pending = true;
        if (code && Date.now() - entry.started < 10000 && !(await canBind(port)) && !entry.stopping) {
          const next = await launchNext(product, root, command, entry);
          if (next.state === "starting") return;
        }
        entry.pending = false;
        entry.failed = true;
        if (entry.stopping && states.get(product.id) === entry) states.delete(product.id);
      });
      child.unref();
      return {state: "starting", managed: true};
    }
    return {state: "busy"};
  } finally {
    entry.pending = false;
    if (entry.stopping && !entry.child && states.get(product.id) === entry) states.delete(product.id);
  }
}

export async function startLocal(id) {
  const product = productConfig(id);
  if (!product) return null;
  const status = await localStatus(id);
  if (!["idle", "failed"].includes(status.state)) return status;
  if (states.get(id)?.pending || states.get(id)?.child) return {state: "starting", managed: true};
  const entry = {pending: true, started: Date.now(), tried: new Set()};
  states.set(id, entry);
  try {
    const root = await productRoot(product);
    if (!root) return {state: "missing"};
    const mode = adapter(product);
    let command;
    if (mode === "pokoge-preview") {
      const script = await realpath(join(root, "scripts", "playtest-server.py")).catch(() => null);
      if (script !== join(root, "scripts", "playtest-server.py")) return {state: "dependencies"};
      const executable = await access("/opt/homebrew/bin/python3", constants.X_OK)
        .then(() => "/opt/homebrew/bin/python3", () => "/usr/bin/python3");
      await access(previewScript, constants.R_OK);
      command = {executable, cli: previewScript};
    } else {
      const relative = mode === "wrangler" ? "node_modules/wrangler/bin/wrangler.js"
        : mode === "gatsby" ? "node_modules/gatsby/cli.js" : "node_modules/next/dist/bin/next";
      const cli = await realpath(join(root, relative)).catch(() => null);
      if (!cli || !cli.startsWith(root + sep)) return {state: "dependencies"};
      await access(cli, constants.R_OK);
      command = {executable: process.execPath, cli};
    }
    if (entry.stopping) return {state: "stopping"};
    return await launchNext(product, root, command, entry);
  } catch {
    entry.failed = true;
    return {state: "failed"};
  } finally {
    entry.pending = false;
    if (entry.stopping && !entry.child && states.get(id) === entry) states.delete(id);
  }
}

export async function stopLocal(id) {
  const product = productConfig(id);
  if (!product) return null;
  const state = states.get(id);
  if (state?.child || state?.pending) {
    state.stopping = true;
    if (state.port) probes.delete(localUrl(product, state.port));
    stopChild(state.child);
    return {state: "stopping"};
  }
  return localStatus(id);
}
