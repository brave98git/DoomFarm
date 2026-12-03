import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, "../data");
const dbPath = path.join(dataDir, "doomfarm-sync.json");
const schemaVersionPath = path.resolve(__dirname, "../../../schema-version.json");

function loadSchemaMeta() {
  try {
    return JSON.parse(fs.readFileSync(schemaVersionPath, "utf8"));
  } catch {
    return {
      appVersion: "1.0.0",
      buildNumber: 2,
      apkFile: "DoomFarm-v1.0.0-b2.apk",
      schemaVersion: 2,
    };
  }
}

function getApkCandidates() {
  const meta = loadSchemaMeta();
  return [
    meta.apkFile ? path.resolve(__dirname, "../../../dist", meta.apkFile) : null,
    path.resolve(__dirname, "../../../dist/DoomFarm.apk"),
    path.resolve(
      __dirname,
      "../../mobile/android/app/build/outputs/apk/release/app-release.apk",
    ),
  ].filter(Boolean);
}

const port = Number(process.env.DF_SYNC_PORT || 8787);

function emptyRecords() {
  return {
    Farmers: [],
    "Farm & crops": [],
    Equipment: [],
    Bookings: [],
    Transactions: [],
    "Government schemes": [],
    Applications: [],
    Notifications: [],
  };
}

function loadDb() {
  try {
    if (fs.existsSync(dbPath)) {
      const parsed = JSON.parse(fs.readFileSync(dbPath, "utf8"));
      if (parsed && typeof parsed === "object") {
        return {
          revision: Number(parsed.revision || 0),
          updatedAt: parsed.updatedAt || new Date().toISOString(),
          users: Array.isArray(parsed.users) ? parsed.users : [],
          records: { ...emptyRecords(), ...(parsed.records || {}) },
          deletedIds:
            parsed.deletedIds && typeof parsed.deletedIds === "object"
              ? parsed.deletedIds
              : {},
          audit: Array.isArray(parsed.audit) ? parsed.audit : [],
        };
      }
    }
  } catch {
    // fallback to clean state
  }
  return {
    revision: 0,
    updatedAt: new Date().toISOString(),
    users: [],
    records: emptyRecords(),
    deletedIds: {},
    audit: [],
  };
}

function saveDb(state) {
  fs.mkdirSync(dataDir, { recursive: true });
  const tmp = dbPath + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(state));
  fs.renameSync(tmp, dbPath);
}

let db = loadDb();

function mergeState(incoming = {}) {
  let changed = false;

  // 1. Merge deleted tombstones
  const deletedIds = { ...db.deletedIds };
  if (incoming.deletedIds && typeof incoming.deletedIds === "object") {
    for (const [id, info] of Object.entries(incoming.deletedIds)) {
      if (!info || !info.deletedAt) continue;
      const existing = deletedIds[id];
      if (!existing || info.deletedAt > existing.deletedAt) {
        deletedIds[id] = info;
        changed = true;
      }
    }
  }

  // 2. Merge users by unique phone / id
  const userById = new Map(db.users.map((u) => [u.id, u]));
  const idByPhone = new Map(db.users.map((u) => [u.phone, u.id]));
  for (const u of incoming.users || []) {
    if (!u?.id || !u?.phone) continue;
    const prevById = userById.get(u.id);
    const conflictId = idByPhone.get(u.phone);
    const targetId = prevById ? u.id : conflictId || u.id;
    const existing = userById.get(targetId);
    if (!existing) {
      userById.set(targetId, u);
      idByPhone.set(u.phone, targetId);
      changed = true;
    } else {
      const incomingTime = u.updatedAt || u.createdAt || "";
      const existingTime = existing.updatedAt || existing.createdAt || "";
      if (incomingTime > existingTime) {
        userById.set(targetId, { ...existing, ...u, id: targetId });
        changed = true;
      }
    }
  }

  // 3. Merge records per kind respecting tombstones & versions
  const records = emptyRecords();
  for (const kind of Object.keys(records)) {
    const map = new Map();
    for (const r of db.records[kind] || []) {
      if (r?.id && !deletedIds[r.id]) map.set(r.id, r);
    }
    for (const r of incoming.records?.[kind] || []) {
      if (!r?.id) continue;
      const del = deletedIds[r.id];
      if (del) {
        const recTime = r._updatedAt || "";
        if (!recTime || del.deletedAt >= recTime) continue;
        delete deletedIds[r.id];
      }
      const cur = map.get(r.id);
      if (!cur) {
        map.set(r.id, r);
        changed = true;
      } else {
        const curVer = Number(cur._version || 1);
        const incVer = Number(r._version || 1);
        const curAt = cur._updatedAt || "";
        const incAt = r._updatedAt || "";
        if (incVer > curVer || (incVer === curVer && incAt > curAt)) {
          map.set(r.id, r);
          changed = true;
        }
      }
    }
    const list = Array.from(map.values());
    if (kind === "Notifications") {
      list.sort((a, b) =>
        String(b.timestamp || b.date || "").localeCompare(
          String(a.timestamp || a.date || ""),
        ),
      );
    }
    records[kind] = list;
  }

  // Remove any previously active records that got tombstoned
  for (const kind of Object.keys(records)) {
    const before = records[kind].length;
    records[kind] = records[kind].filter((r) => !deletedIds[r.id]);
    if (records[kind].length !== before) changed = true;
  }

  // 4. Merge audit entries
  const auditMap = new Map();
  for (const a of [...(incoming.audit || []), ...db.audit]) {
    if (!a?.created_at) continue;
    const key = `${a.created_at}|${a.actor || ""}|${a.recordId || ""}|${a.action || ""}`;
    if (!auditMap.has(key)) auditMap.set(key, a);
  }
  const audit = Array.from(auditMap.values())
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .slice(0, 300);

  if (audit.length !== db.audit.length) changed = true;

  if (changed || db.revision === 0) {
    db = {
      revision: db.revision + 1,
      updatedAt: new Date().toISOString(),
      users: Array.from(userById.values()),
      records,
      deletedIds,
      audit,
    };
    saveDb(db);
  }

  return db;
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(data));
}

const server = http.createServer((req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    res.end();
    return;
  }

  const url = (req.url || "/").split("?")[0];

  if (req.method === "GET" && url === "/health") {
    const meta = loadSchemaMeta();
    sendJson(res, 200, {
      ok: true,
      revision: db.revision,
      updatedAt: db.updatedAt,
      appVersion: meta.appVersion,
      buildNumber: meta.buildNumber,
      schemaVersion: meta.schemaVersion,
      apkFile: meta.apkFile,
    });
    return;
  }

  if (req.method === "GET" && url === "/sync/state") {
    const meta = loadSchemaMeta();
    sendJson(res, 200, { ...db, schemaVersion: meta.schemaVersion });
    return;
  }

  if (req.method === "POST" && url === "/sync/push") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 10 * 1024 * 1024) req.destroy();
    });
    req.on("end", () => {
      try {
        const payload = body ? JSON.parse(body) : {};
        const merged = mergeState(payload);
        sendJson(res, 200, merged);
      } catch (e) {
        sendJson(res, 400, { error: e?.message || "Invalid JSON" });
      }
    });
    return;
  }

  const meta = loadSchemaMeta();
  const downloadPaths = new Set([
    "/download/DoomFarm.apk",
    ...(meta.apkFile ? [`/download/${meta.apkFile}`] : []),
  ]);

  if ((req.method === "GET" || req.method === "HEAD") && downloadPaths.has(url)) {
    const apkPath = getApkCandidates().find((p) => fs.existsSync(p));
    if (!apkPath) {
      sendJson(res, 404, { error: "APK build not found" });
      return;
    }
    const stat = fs.statSync(apkPath);
    const outName = url.split("/").pop() || "DoomFarm.apk";
    res.writeHead(200, {
      "Content-Type": "application/vnd.android.package-archive",
      "Content-Disposition": `attachment; filename="${outName}"`,
      "Content-Length": String(stat.size),
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store",
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    fs.createReadStream(apkPath).pipe(res);
    return;
  }

  sendJson(res, 404, { error: "Not found" });
});

const host = process.env.DF_SYNC_HOST || "0.0.0.0";
server.listen(port, host, () => {
  console.log(`DoomFarm sync server listening on http://${host}:${port}`);
});
