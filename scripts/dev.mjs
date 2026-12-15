import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { createServer } from "node:net";

const preferredPort = 3001;
const lastPort = 3011;
const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next");
const fallbackPortFile = new URL("../.next/locker-dev-port", import.meta.url);
const args = process.argv.slice(2);
let child;
let stopping = false;

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    stopping = true;
    // On Windows, the terminal delivers Ctrl+C to Next as well.
    if (process.platform !== "win32") child?.kill(signal);
  });
}

function canListen(port) {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", (error) => {
      if (error.code === "EADDRINUSE" || error.code === "EACCES") resolve(false);
      else reject(error);
    });
    probe.listen(port, () => probe.close(() => resolve(true)));
  });
}

async function isLocker(port) {
  try {
    const response = await fetch(`http://localhost:${port}/manifest.webmanifest`, {
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok || !response.headers.get("content-type")?.includes("json")) return false;
    const manifest = await response.json();
    return manifest.name === "Locker" && manifest.icons?.some((icon) => icon.src === "/locker-icon-192.png");
  } catch {
    return false;
  }
}

function launch(port) {
  const portArgs = port === undefined ? [] : ["--port", String(port)];
  return new Promise((resolve, reject) => {
    child = spawn(process.execPath, [nextBin, "dev", "--turbopack", ...portArgs, ...args], {
      stdio: ["inherit", "inherit", "pipe"],
    });
    let recentStderr = "";
    let portConflict = false;
    child.stderr.on("data", (chunk) => {
      process.stderr.write(chunk);
      recentStderr = (recentStderr + chunk).slice(-1024);
      portConflict ||= recentStderr.includes("listen EADDRINUSE");
    });
    child.once("error", reject);
    child.once("close", (code, signal) => {
      child = undefined;
      resolve({ code: code ?? (signal === "SIGINT" ? 130 : 1), portConflict });
    });
  });
}

async function run() {
  if (process.env.PORT || args.some((arg) => /^(-p|--port)(=|$)/.test(arg) || arg === "--help" || arg === "-h")) {
    return (await launch()).code;
  }

  const rememberedPort = Number(await readFile(fallbackPortFile, "utf8").catch((error) => {
    if (error.code === "ENOENT") return "";
    throw error;
  }));
  if (Number.isInteger(rememberedPort) && rememberedPort > preferredPort && rememberedPort <= lastPort
    && await isLocker(rememberedPort)) {
    console.log(`Locker is already running at http://localhost:${rememberedPort}.`);
    return 0;
  }

  for (let port = preferredPort; port <= lastPort && !stopping; port++) {
    if (await canListen(port)) {
      if (stopping) break;
      if (port !== preferredPort) {
        await mkdir(new URL(".", fallbackPortFile), { recursive: true });
        await writeFile(fallbackPortFile, String(port));
        console.log(`Starting Locker at http://localhost:${port}.`);
      }
      const { code, portConflict } = await launch(port);
      if (!portConflict || stopping) return code;
    }
    if (await isLocker(port)) {
      console.log(`Locker is already running at http://localhost:${port}.`);
      return 0;
    }
  }

  if (stopping) return 130;
  console.error(`Ports ${preferredPort} through ${lastPort} are unavailable. Run npm run dev -- --port <port> to pick another.`);
  return 1;
}

try {
  process.exitCode = await run();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
