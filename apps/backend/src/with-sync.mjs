import net from "node:net";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const syncScript = path.join(__dirname, "sync-server.mjs");
const port = Number(process.env.DF_SYNC_PORT || 8787);

function isPortOpen(p) {
  return new Promise((resolve) => {
    const s = net.createConnection({ port: p, host: "127.0.0.1" });
    s.once("connect", () => {
      s.destroy();
      resolve(true);
    });
    s.once("error", () => resolve(false));
  });
}

const args = process.argv.slice(2);
if (!args.length) {
  console.error("Usage: node with-sync.mjs <command...>");
  process.exit(1);
}

let syncProc = null;
if (!(await isPortOpen(port))) {
  syncProc = spawn(process.execPath, [syncScript], {
    stdio: "inherit",
    env: process.env,
  });
}

const child = spawn(args[0], args.slice(1), {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: process.env,
});

const cleanup = () => {
  if (syncProc && !syncProc.killed) syncProc.kill();
};

process.on("SIGINT", () => {
  cleanup();
  process.exit(130);
});
process.on("SIGTERM", () => {
  cleanup();
  process.exit(143);
});

child.on("exit", (code) => {
  cleanup();
  process.exit(code ?? 0);
});
