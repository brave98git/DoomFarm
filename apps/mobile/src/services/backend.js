import * as workspaceStorage from "./workspaceStorage";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NativeModules, Platform } from "react-native";
import { File, Paths, Directory } from "expo-file-system";
import * as Crypto from "expo-crypto";
import {
  emptyData,
  createSeedRecords,
  SEED_USER_IDS,
  dateKey,
  extractPhoneDigits,
  isValidPhone,
} from "@doomfarm/domain/data";
import { currentStatus, hasBookingConflict } from "@doomfarm/domain/finance";
import schemaMeta from "../../../../schema-version.json";

export const APP_VERSION = schemaMeta.appVersion;
export const BUILD_NUMBER = schemaMeta.buildNumber;
export const SCHEMA_VERSION = schemaMeta.schemaVersion;

const PLATFORM_KEY = schemaMeta.storageKey || "__platform_db_v2__";
const SESSION_KEY = "df-session-v2";
const USERS_BACKUP_KEY = "df-auth-users-v2";
const SAVED_LOGIN_KEY = "df-saved-login-v2";
const GUEST_PROFILE_KEY = "df-guest-profile-v2";
const BROADCAST_CHANNEL = "doomfarm-sync-v1";
const SEED_EPOCH = "2026-01-01T00:00:00.000Z";

function resolveSyncUrl() {
  try {
    if (typeof process !== "undefined" && process.env?.EXPO_PUBLIC_SYNC_URL) {
      return String(process.env.EXPO_PUBLIC_SYNC_URL).replace(/\/+$/, "");
    }
  } catch {
    // ignore
  }
  if (Platform.OS === "web") {
    try {
      if (typeof window !== "undefined" && window.location?.hostname) {
        const proto =
          window.location.protocol === "https:" ? "https:" : "http:";
        return `${proto}//${window.location.hostname}:8787`;
      }
    } catch {
      // ignore
    }
    return "http://localhost:8787";
  }
  try {
    const scriptURL = NativeModules?.SourceCode?.scriptURL || "";
    const match = String(scriptURL).match(/^https?:\/\/([^/:]+)/i);
    if (match?.[1]) {
      return `http://${match[1]}:8787`;
    }
  } catch {
    // ignore
  }
  if (Platform.OS === "android") {
    return "http://10.0.2.2:8787";
  }
  return "http://127.0.0.1:8787";
}

let syncStateInfo = {
  state: "idle",
  revision: 0,
  lastSyncedAt: undefined,
  url: resolveSyncUrl(),
  error: undefined,
};
const syncListeners = new Set();
let broadcastChannel = null;

function ensureBroadcastChannel() {
  if (broadcastChannel || typeof BroadcastChannel === "undefined") {
    return broadcastChannel;
  }
  try {
    broadcastChannel = new BroadcastChannel(BROADCAST_CHANNEL);
    broadcastChannel.onmessage = (event) => {
      if (event?.data?.type === "sync-updated") {
        emitSyncEvent("remote-update");
      }
    };
  } catch {
    broadcastChannel = null;
  }
  return broadcastChannel;
}

function postBroadcastUpdate(revision = 0) {
  const ch = ensureBroadcastChannel();
  if (!ch) return;
  try {
    ch.postMessage({ type: "sync-updated", revision });
  } catch {
    // ignore
  }
}

function emitSyncEvent(type = "status") {
  const snapshot = getSyncStatus();
  for (const listener of syncListeners) {
    try {
      listener(type, snapshot);
    } catch {
      // ignore listener errors
    }
  }
}

export function getSyncStatus() {
  return { ...syncStateInfo };
}

export function subscribeSync(listener) {
  ensureBroadcastChannel();
  syncListeners.add(listener);
  return () => {
    syncListeners.delete(listener);
  };
}

async function fetchSyncJson(path, options = {}, timeoutMs = 2200) {
  const baseUrl = resolveSyncUrl();
  syncStateInfo.url = baseUrl;
  const controller =
    typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller
    ? setTimeout(() => controller.abort(), timeoutMs)
    : null;
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      cache: "no-store",
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (!res.ok) {
      throw new Error(`Sync HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function inferNotificationCategory(n) {
  if (n?.category) return n.category;
  const text = `${n?.name || ""} ${n?.details || ""}`.toLowerCase();
  if (
    n?.scheme ||
    text.includes("scheme") ||
    text.includes("kisan") ||
    text.includes("subsidy") ||
    text.includes("application")
  ) {
    return "Schemes";
  }
  if (
    text.includes("booking") ||
    text.includes("rental") ||
    text.includes("overdue")
  ) {
    return "Rentals";
  }
  return "Records";
}

function mergePlatformStates(localState, remoteState) {
  const safeLocal = localState || {
    version: 2,
    revision: 0,
    deletedIds: {},
    users: [],
    records: emptyData(),
    audit: [],
  };
  if (!remoteState || typeof remoteState !== "object") {
    return { merged: safeLocal, changedLocally: false };
  }

  let changedLocally = false;
  const deletedIds = { ...(safeLocal.deletedIds || {}) };
  if (remoteState.deletedIds && typeof remoteState.deletedIds === "object") {
    for (const [id, info] of Object.entries(remoteState.deletedIds)) {
      if (!info?.deletedAt) continue;
      const cur = deletedIds[id];
      if (!cur || info.deletedAt > cur.deletedAt) {
        deletedIds[id] = info;
        changedLocally = true;
      }
    }
  }

  const userById = new Map((safeLocal.users || []).map((u) => [u.id, u]));
  const idByPhone = new Map((safeLocal.users || []).map((u) => [u.phone, u.id]));
  for (const u of remoteState.users || []) {
    if (!u?.id || !u?.phone) continue;
    const prevById = userById.get(u.id);
    const conflictId = idByPhone.get(u.phone);
    const targetId = prevById ? u.id : conflictId || u.id;
    const existing = userById.get(targetId);
    if (!existing) {
      userById.set(targetId, u);
      idByPhone.set(u.phone, targetId);
      changedLocally = true;
    } else {
      const incTime = u.updatedAt || u.createdAt || "";
      const curTime = existing.updatedAt || existing.createdAt || "";
      if (incTime > curTime) {
        userById.set(targetId, { ...existing, ...u, id: targetId });
        changedLocally = true;
      }
    }
  }

  const records = emptyData();
  for (const kind of Object.keys(records)) {
    const map = new Map();
    for (const r of safeLocal.records?.[kind] || []) {
      if (!r?.id) continue;
      const del = deletedIds[r.id];
      const recTime = r._updatedAt || "";
      if (del && (!recTime || del.deletedAt >= recTime)) {
        changedLocally = true;
        continue;
      }
      map.set(r.id, r);
    }
    for (const r of remoteState.records?.[kind] || []) {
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
        changedLocally = true;
      } else {
        const curVer = Number(cur._version || 1);
        const incVer = Number(r._version || 1);
        const curAt = cur._updatedAt || "";
        const incAt = r._updatedAt || "";
        if (incVer > curVer || (incVer === curVer && incAt > curAt)) {
          map.set(r.id, r);
          changedLocally = true;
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

  const auditMap = new Map();
  for (const a of [
    ...(remoteState.audit || []),
    ...(safeLocal.audit || []),
  ]) {
    if (!a?.created_at) continue;
    const key = `${a.created_at}|${a.actor || ""}|${a.recordId || ""}|${a.action || ""}`;
    if (!auditMap.has(key)) auditMap.set(key, a);
  }
  const audit = Array.from(auditMap.values())
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .slice(0, 300);

  if (audit.length !== (safeLocal.audit || []).length) {
    changedLocally = true;
  }

  const nextRevision = Math.max(
    Number(safeLocal.revision || 0),
    Number(remoteState.revision || 0),
  );
  if (nextRevision !== Number(safeLocal.revision || 0)) {
    changedLocally = true;
  }

  return {
    merged: {
      version: safeLocal.version || SCHEMA_VERSION,
      revision: nextRevision,
      deletedIds,
      users: Array.from(userById.values()),
      records,
      audit,
    },
    changedLocally,
  };
}

function nativeAuthFile(name = "doomfarm-auth.json") {
  if (Platform.OS === "web") return null;
  try {
    return new File(Paths.document, name);
  } catch {
    return null;
  }
}

async function readNativeJson(name) {
  const file = nativeAuthFile(name);
  if (!file) return null;
  try {
    if (!file.exists) return null;
    const text = await file.text();
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

async function writeNativeJson(name, value) {
  const file = nativeAuthFile(name);
  if (!file) return;
  try {
    file.create({ overwrite: true });
    file.write(JSON.stringify(value));
  } catch {
    // ignore native FS write error
  }
}

async function removeNativeFile(name) {
  const file = nativeAuthFile(name);
  if (!file) return;
  try {
    if (file.exists) file.delete();
  } catch {
    // ignore
  }
}

function encodeCred(obj) {
  try {
    const json = JSON.stringify(obj);
    return Array.from(json, (ch) =>
      ch.charCodeAt(0).toString(16).padStart(4, "0"),
    ).join("");
  } catch {
    return "";
  }
}

function decodeCred(hex) {
  try {
    if (!hex || typeof hex !== "string" || hex.length % 4 !== 0) return null;
    let out = "";
    for (let i = 0; i < hex.length; i += 4) {
      out += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16));
    }
    return JSON.parse(out);
  } catch {
    return null;
  }
}

export const uuid = () => Crypto.randomUUID();

function simpleSha256Fallback(str) {
  let h1 = 0x6a09e667;
  let h2 = 0xbb67ae85;
  let h3 = 0x3c6ef372;
  let h4 = 0xa54ff53a;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
    h3 = Math.imul(h3 ^ ch, 2246822519);
    h4 = Math.imul(h4 ^ ch, 3266489917);
  }
  return [h1, h2, h3, h4]
    .map((x) => (x >>> 0).toString(16).padStart(8, "0"))
    .join("");
}

async function hashPassword(password, salt) {
  const input = `df:${salt}:${password}`;
  try {
    return await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      input,
    );
  } catch {
    return simpleSha256Fallback(input);
  }
}

let platformLock = Promise.resolve();
function withLock(fn) {
  const next = platformLock.catch(() => {}).then(fn);
  platformLock = next;
  return next;
}

async function createInitialPlatform() {
  const seedAccounts = [
    {
      id: SEED_USER_IDS.admin,
      phone: "9900112233",
      pass: "Admin@2026",
      salt: "df-salt-admin-01",
      name: "Vikramaditya Deshmukh",
      role: "Administrator",
      language: 0,
      sms: false,
      whatsapp: false,
    },
    {
      id: SEED_USER_IDS.farmer,
      phone: "9822110011",
      pass: "Farmer@123",
      salt: "df-salt-farmer-02",
      name: "Rajesh Patil",
      role: "Farmer",
      language: 0,
      sms: true,
      whatsapp: false,
    },
    {
      id: SEED_USER_IDS.owner,
      phone: "9822110022",
      pass: "Owner@123",
      salt: "df-salt-owner-03",
      name: "Sunita Deshmukh",
      role: "Equipment owner",
      language: 0,
      sms: true,
      whatsapp: true,
    },
    {
      id: SEED_USER_IDS.operator,
      phone: "9822110033",
      pass: "Operator@123",
      salt: "df-salt-operator-04",
      name: "Amit Shinde",
      role: "Rental operator",
      language: 0,
      sms: false,
      whatsapp: true,
    },
  ];

  const users = [];
  for (const a of seedAccounts) {
    users.push({
      id: a.id,
      phone: a.phone,
      salt: a.salt,
      passwordHash: await hashPassword(a.pass, a.salt),
      name: a.name,
      role: a.role,
      language: a.language,
      sms: a.sms,
      whatsapp: a.whatsapp,
      createdAt: SEED_EPOCH,
      updatedAt: SEED_EPOCH,
    });
  }

  const rawSeeds = createSeedRecords();
  const seedRecords = emptyData();
  for (const k of Object.keys(seedRecords)) {
    seedRecords[k] = (rawSeeds[k] || []).map((item, idx) => ({
      ...item,
      _version: Number(item._version || 1),
      _updatedAt: item._updatedAt || SEED_EPOCH,
      ...(k === "Notifications"
        ? {
            category: inferNotificationCategory(item),
            timestamp:
              item.timestamp ||
              (item.date
                ? `${item.date}T09:${String(Math.max(0, 59 - idx)).padStart(2, "0")}:00.000Z`
                : SEED_EPOCH),
          }
        : {}),
    }));
  }

  return {
    version: SCHEMA_VERSION,
    revision: 0,
    deletedIds: {},
    users,
    records: seedRecords,
    audit: [
      {
        actor: SEED_USER_IDS.admin,
        actorName: "Vikramaditya Deshmukh",
        kind: "Government schemes",
        recordName: "Official schemes catalogue",
        action: "Created",
        created_at: SEED_EPOCH,
      },
    ],
  };
}

async function readUsersBackup() {
  try {
    const raw = await AsyncStorage.getItem(USERS_BACKUP_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
  } catch {
    // ignore
  }
  const nativeUsers = await readNativeJson("doomfarm-auth.json");
  if (Array.isArray(nativeUsers) && nativeUsers.length) return nativeUsers;
  return null;
}

async function writeUsersBackup(users) {
  try {
    await AsyncStorage.setItem(USERS_BACKUP_KEY, JSON.stringify(users));
  } catch {
    // ignore
  }
  await writeNativeJson("doomfarm-auth.json", users);
}

async function readPlatform() {
  let dbState = await workspaceStorage.read(PLATFORM_KEY);
  if (!dbState || !dbState.users || !dbState.records) {
    dbState = await createInitialPlatform();
    const backedUpUsers = await readUsersBackup();
    if (backedUpUsers) {
      const byPhone = new Map(dbState.users.map((u) => [u.phone, u]));
      for (const u of backedUpUsers) {
        if (u?.phone && u?.passwordHash) byPhone.set(u.phone, u);
      }
      dbState.users = Array.from(byPhone.values());
    }
    await writePlatform(dbState, { pushRemote: false });
  } else {
    if (!dbState.deletedIds || typeof dbState.deletedIds !== "object") {
      dbState.deletedIds = {};
    }
    const backedUpUsers = await readUsersBackup();
    if (backedUpUsers) {
      const existingPhones = new Set(dbState.users.map((u) => u.phone));
      let merged = false;
      for (const u of backedUpUsers) {
        if (u?.phone && u?.passwordHash && !existingPhones.has(u.phone)) {
          dbState.users.push(u);
          merged = true;
        }
      }
      if (merged) await writePlatform(dbState, { pushRemote: false });
    } else {
      await writeUsersBackup(dbState.users);
    }
  }
  return dbState;
}

async function saveLocalPlatform(dbState) {
  await workspaceStorage.write(PLATFORM_KEY, dbState);
  await writeUsersBackup(dbState.users);
}

async function writePlatform(dbState, { pushRemote = true } = {}) {
  await saveLocalPlatform(dbState);
  postBroadcastUpdate(dbState.revision || 0);
  if (!pushRemote) return dbState;

  try {
    syncStateInfo = { ...syncStateInfo, state: "syncing", error: undefined };
    emitSyncEvent("status");
    const remote = await fetchSyncJson(
      "/sync/push",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          users: dbState.users,
          records: dbState.records,
          deletedIds: dbState.deletedIds || {},
          audit: dbState.audit || [],
        }),
      },
      1400,
    );
    const { merged, changedLocally } = mergePlatformStates(dbState, remote);
    if (changedLocally) {
      await saveLocalPlatform(merged);
      Object.assign(dbState, merged);
      postBroadcastUpdate(merged.revision || 0);
    }
    syncStateInfo = {
      state: "synced",
      revision: Number(merged.revision || remote.revision || 0),
      lastSyncedAt: new Date().toISOString(),
      url: syncStateInfo.url,
      error: undefined,
    };
    emitSyncEvent("status");
  } catch (e) {
    syncStateInfo = {
      ...syncStateInfo,
      state: "offline",
      error: e?.message || "Sync server unavailable",
    };
    emitSyncEvent("status");
  }
  return dbState;
}

async function syncPlatformInternal({ pushLocal = true, force = false } = {}) {
  let dbState = await readPlatform();
  try {
    syncStateInfo = { ...syncStateInfo, state: "syncing", error: undefined };
    emitSyncEvent("status");

    if (!force && !pushLocal) {
      const health = await fetchSyncJson("/health", {}, 1400);
      const remoteRev = Number(health?.revision || 0);
      const localRev = Number(dbState.revision || 0);
      if (remoteRev > 0 && remoteRev <= localRev) {
        syncStateInfo = {
          state: "synced",
          revision: localRev,
          lastSyncedAt: new Date().toISOString(),
          url: syncStateInfo.url,
          error: undefined,
        };
        emitSyncEvent("status");
        return { dbState, changed: false, status: getSyncStatus() };
      }
    }

    const remote = pushLocal
      ? await fetchSyncJson(
          "/sync/push",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              users: dbState.users,
              records: dbState.records,
              deletedIds: dbState.deletedIds || {},
              audit: dbState.audit || [],
            }),
          },
          2000,
        )
      : await fetchSyncJson("/sync/state", {}, 2000);

    const { merged, changedLocally } = mergePlatformStates(dbState, remote);
    if (changedLocally) {
      await saveLocalPlatform(merged);
      dbState = merged;
      postBroadcastUpdate(merged.revision || 0);
    }
    syncStateInfo = {
      state: "synced",
      revision: Number(merged.revision || remote?.revision || 0),
      lastSyncedAt: new Date().toISOString(),
      url: syncStateInfo.url,
      error: undefined,
    };
    emitSyncEvent("status");
    return { dbState, changed: changedLocally, status: getSyncStatus() };
  } catch (e) {
    syncStateInfo = {
      ...syncStateInfo,
      state: "offline",
      error: e?.message || "Sync server unavailable",
    };
    emitSyncEvent("status");
    return { dbState, changed: false, status: getSyncStatus() };
  }
}

export async function syncWithServer({ pushLocal = true, force = false } = {}) {
  return withLock(() => syncPlatformInternal({ pushLocal, force }));
}

function sanitizeListing(e) {
  return {
    id: e.id,
    name: e.name,
    model: e.model,
    category: e.category,
    location: e.location,
    owner: e.owner,
    condition: e.condition,
    listed: e.listed,
    rate: e.rate,
    unit: e.unit,
    lat: e.lat,
    lng: e.lng,
    files: (e.files || []).filter((f) => f.mime?.startsWith("image/")),
    _owner: e._owner,
    _version: e._version,
    _listing: true,
  };
}

function buildWorkspaceView(dbState, uid, role) {
  const data = emptyData();
  const isAdmin = role === "Administrator";
  const isGuest = uid === "guest";
  const all = dbState.records;

  if (isAdmin) {
    for (const k of Object.keys(data)) {
      data[k] = (all[k] || []).map((r) => ({ ...r }));
    }
  } else if (isGuest) {
    const guestVisibleOwners = new Set(["guest", SEED_USER_IDS.farmer]);
    data.Farmers = (all.Farmers || []).map((r) => ({ ...r }));
    data["Farm & crops"] = (all["Farm & crops"] || []).map((r) => ({ ...r }));
    data.Transactions = (all.Transactions || []).map((r) => ({ ...r }));
    data.Bookings = (all.Bookings || []).map((r) => ({ ...r }));
    data["Government schemes"] = (all["Government schemes"] || []).map(
      (r) => ({ ...r }),
    );
    data.Applications = (all.Applications || []).filter((r) =>
      guestVisibleOwners.has(r._owner),
    );
    data.Notifications = (all.Notifications || []).filter(
      (r) => !r._owner || guestVisibleOwners.has(r._owner),
    );
    data.Equipment = (all.Equipment || []).map((e) =>
      e._owner === "guest" ? { ...e } : sanitizeListing(e),
    );
  } else {
    const ownedEquipmentIds = new Set(
      (all.Equipment || []).filter((e) => e._owner === uid).map((e) => e.id),
    );

    data.Farmers = (all.Farmers || []).filter((r) => r._owner === uid);
    data["Farm & crops"] = (all["Farm & crops"] || []).filter(
      (r) => r._owner === uid,
    );
    data.Transactions = (all.Transactions || []).filter(
      (r) => r._owner === uid,
    );
    data.Applications = (all.Applications || []).filter(
      (r) => r._owner === uid,
    );
    data.Notifications = (all.Notifications || []).filter(
      (r) => !r._owner || r._owner === uid,
    );
    data["Government schemes"] = (all["Government schemes"] || []).map(
      (r) => ({ ...r }),
    );
    data.Bookings = (all.Bookings || []).filter(
      (r) => r._owner === uid || ownedEquipmentIds.has(r.equipment),
    );

    const ownEq = (all.Equipment || []).filter((e) => e._owner === uid);
    const listedOtherEq = (all.Equipment || [])
      .filter((e) => e._owner !== uid && e.listed)
      .map(sanitizeListing);
    data.Equipment = [...ownEq, ...listedOtherEq];
  }

  data.Notifications = (data.Notifications || [])
    .map((n) => ({
      ...n,
      category: inferNotificationCategory(n),
    }))
    .sort((a, b) =>
      String(b.timestamp || b.date || "").localeCompare(
        String(a.timestamp || a.date || ""),
      ),
    );

  const listedIds = new Set(
    (all.Equipment || []).filter((e) => e.listed).map((e) => e.id),
  );
  data.reservations = (all.Bookings || [])
    .filter(
      (b) =>
        listedIds.has(b.equipment) &&
        ["Approved", "Active", "Overdue"].includes(currentStatus(b)),
    )
    .map((b) => ({
      id: b.id,
      equipment: b.equipment,
      start_date: b.start,
      end_date: b.end,
      status: b.status,
    }));

  return data;
}

export async function saveLocalCredentials(phone, password) {
  const payload = encodeCred({ phone, password });
  if (!payload) return;
  try {
    await AsyncStorage.setItem(SAVED_LOGIN_KEY, payload);
  } catch {
    // ignore
  }
  await workspaceStorage.write(SAVED_LOGIN_KEY, payload).catch(() => {});
  await writeNativeJson("doomfarm-saved-login.json", { payload });
}

export async function loadLocalCredentials() {
  try {
    const raw = await AsyncStorage.getItem(SAVED_LOGIN_KEY);
    const decoded = decodeCred(raw);
    if (decoded?.phone && decoded?.password) return decoded;
  } catch {
    // ignore
  }
  try {
    const stored = await workspaceStorage.read(SAVED_LOGIN_KEY);
    const decoded = decodeCred(stored);
    if (decoded?.phone && decoded?.password) return decoded;
  } catch {
    // ignore
  }
  const nativeData = await readNativeJson("doomfarm-saved-login.json");
  const decoded = decodeCred(nativeData?.payload);
  return decoded?.phone && decoded?.password ? decoded : null;
}

export async function clearLocalCredentials() {
  try {
    await AsyncStorage.removeItem(SAVED_LOGIN_KEY);
  } catch {
    // ignore
  }
  await workspaceStorage.remove(SAVED_LOGIN_KEY).catch(() => {});
  await removeNativeFile("doomfarm-saved-login.json");
}

export async function getSessionUser() {
  return withLock(async () => {
    let dbState = await readPlatform();
    let raw = await AsyncStorage.getItem(SESSION_KEY);
    if (!raw) {
      const wsSession = await workspaceStorage.read(SESSION_KEY).catch(() => null);
      if (wsSession) raw = JSON.stringify(wsSession);
    }
    if (!raw) return null;
    try {
      const synced = await syncPlatformInternal({ pushLocal: true, force: false });
      dbState = synced.dbState;
    } catch {
      // keep local state if offline
    }
    try {
      const { userId } = JSON.parse(raw);
      const user = dbState.users.find((u) => u.id === userId);
      if (!user) {
        await AsyncStorage.removeItem(SESSION_KEY);
        await workspaceStorage.remove(SESSION_KEY).catch(() => {});
        return null;
      }
      return toProfile(user);
    } catch {
      return null;
    }
  });
}

function toProfile(user) {
  return {
    id: user.id,
    phone: user.phone,
    name: user.name,
    role: user.role,
    language: user.language || 0,
    sms: !!user.sms,
    whatsapp: !!user.whatsapp,
    updatedAt: user.updatedAt || user.createdAt,
  };
}

export async function getGuestProfile() {
  try {
    const raw = await AsyncStorage.getItem(GUEST_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        name: parsed.name || "Farmer",
        role: "Farmer",
        language: parsed.language || 0,
        sms: !!parsed.sms,
        whatsapp: !!parsed.whatsapp,
      };
    }
  } catch {
    // ignore
  }
  return {
    name: "Farmer",
    role: "Farmer",
    language: 0,
    sms: false,
    whatsapp: false,
  };
}

export async function saveGuestProfile(profile) {
  const safe = {
    name: String(profile.name || "Farmer").trim() || "Farmer",
    role: "Farmer",
    language: Number(profile.language) || 0,
    sms: !!profile.sms,
    whatsapp: !!profile.whatsapp,
  };
  await AsyncStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify(safe));
  return safe;
}

export async function signInWithPhonePassword(rawPhone, password) {
  const digits = extractPhoneDigits(rawPhone);
  if (!isValidPhone(digits)) {
    throw Error("Enter a valid 10-digit mobile number.");
  }
  if (!password) {
    throw Error("Enter your password.");
  }

  return withLock(async () => {
    const { dbState } = await syncPlatformInternal({
      pushLocal: true,
      force: true,
    });
    const user = dbState.users.find((u) => u.phone === digits);
    if (!user) {
      throw Error("No account found for this mobile number.");
    }
    const candidate = await hashPassword(password, user.salt);
    if (candidate !== user.passwordHash) {
      throw Error("Incorrect mobile number or password.");
    }
    const sessionObj = {
      userId: user.id,
      signedInAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(sessionObj));
    await workspaceStorage.write(SESSION_KEY, sessionObj).catch(() => {});
    return toProfile(user);
  });
}

export async function registerWithPhonePassword({
  name,
  phone: rawPhone,
  password,
  role,
}) {
  const trimmedName = String(name || "").trim();
  if (!trimmedName) {
    throw Error("Enter your full name.");
  }
  const digits = extractPhoneDigits(rawPhone);
  if (!isValidPhone(digits)) {
    throw Error("Enter a valid 10-digit mobile number.");
  }
  if (!password || password.length < 6) {
    throw Error("Password must be at least 6 characters.");
  }
  const allowedRoles = ["Farmer", "Equipment owner", "Rental operator"];
  const safeRole = allowedRoles.includes(role) ? role : "Farmer";

  return withLock(async () => {
    const { dbState } = await syncPlatformInternal({
      pushLocal: true,
      force: true,
    });
    if (dbState.users.some((u) => u.phone === digits)) {
      throw Error(
        "This mobile number is already registered. Please sign in.",
      );
    }

    const now = new Date().toISOString();
    const userId = uuid();
    const salt = uuid();
    const passwordHash = await hashPassword(password, salt);
    const newUser = {
      id: userId,
      phone: digits,
      salt,
      passwordHash,
      name: trimmedName,
      role: safeRole,
      language: 0,
      sms: false,
      whatsapp: false,
      createdAt: now,
      updatedAt: now,
    };
    dbState.users.push(newUser);

    if (safeRole === "Farmer") {
      dbState.records.Farmers.unshift({
        id: uuid(),
        name: trimmedName,
        phone: digits,
        address: "",
        village: "",
        district: "",
        state: "Maharashtra",
        area: "",
        _owner: userId,
        _version: 1,
        _updatedAt: now,
      });
    }

    pushNotification(dbState, {
      title: "Welcome to DoomFarm",
      details: `Account created as ${safeRole}. Explore rental equipment and schemes.`,
      category: "Records",
      action: "Created",
      owner: userId,
      now,
    });

    dbState.audit.unshift({
      actor: userId,
      actorName: trimmedName,
      recordId: userId,
      recordName: trimmedName,
      kind: "Account",
      action: "Created",
      created_at: now,
    });

    await writePlatform(dbState);
    const sessionObj = {
      userId,
      signedInAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(sessionObj));
    await workspaceStorage.write(SESSION_KEY, sessionObj).catch(() => {});
    return toProfile(newUser);
  });
}

export async function signOutSession() {
  await AsyncStorage.removeItem(SESSION_KEY);
  await workspaceStorage.remove(SESSION_KEY).catch(() => {});
}

export async function updateUserProfile(uid, updates) {
  if (!uid || uid === "guest") {
    return saveGuestProfile(updates);
  }
  return withLock(async () => {
    const dbState = await readPlatform();
    const idx = dbState.users.findIndex((u) => u.id === uid);
    if (idx === -1) throw Error("User account not found.");
    const existing = dbState.users[idx];
    const trimmedName = String(updates.name || "").trim();
    if (!trimmedName) throw Error("Enter your name.");
    const now = new Date().toISOString();
    const updated = {
      ...existing,
      name: trimmedName,
      language: Number(updates.language) || 0,
      sms: !!updates.sms,
      whatsapp: !!updates.whatsapp,
      updatedAt: now,
    };
    dbState.users[idx] = updated;
    if (trimmedName !== existing.name) {
      pushNotification(dbState, {
        title: "Profile updated",
        details: `Account name updated to ${trimmedName}`,
        category: "Records",
        action: "Updated",
        owner: uid,
        now,
      });
    }
    await writePlatform(dbState);
    return toProfile(updated);
  });
}

export async function readWorkspace(uid, role = "Farmer") {
  return withLock(async () => {
    const dbState = await readPlatform();
    return {
      data: buildWorkspaceView(dbState, uid, role),
      queue: [],
    };
  });
}

export async function syncAndBuildWorkspace(
  uid,
  role = "Farmer",
  { pushLocal = false, force = false } = {},
) {
  return withLock(async () => {
    const { dbState, changed, status } = await syncPlatformInternal({
      pushLocal,
      force,
    });
    const matchedUser =
      uid && uid !== "guest" ? dbState.users.find((u) => u.id === uid) : null;
    const effectiveRole = matchedUser?.role || role;
    return {
      data: buildWorkspaceView(dbState, uid, effectiveRole),
      profile: matchedUser ? toProfile(matchedUser) : null,
      changed,
      status,
      audit: effectiveRole === "Administrator" ? [...(dbState.audit || [])] : [],
      users:
        effectiveRole === "Administrator" ? dbState.users.map(toProfile) : [],
    };
  });
}

const fmtRupee = (n) =>
  "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });

function pushNotification(
  dbState,
  { title, details, category, action, owner = null, recordKind, recordId, now },
) {
  const stamp = now || new Date().toISOString();
  dbState.records.Notifications = dbState.records.Notifications || [];
  dbState.records.Notifications.unshift({
    id: uuid(),
    name: title,
    details,
    category: category || "Records",
    action: action || "Updated",
    date: dateKey(),
    timestamp: stamp,
    _updatedAt: stamp,
    read: false,
    _owner: owner,
    _version: 1,
    ...(recordKind ? { recordKind } : {}),
    ...(recordId ? { recordId } : {}),
  });
  if (dbState.records.Notifications.length > 200) {
    dbState.records.Notifications = dbState.records.Notifications.slice(0, 200);
  }
}

function emitSavedRecordNotifications({
  dbState,
  uid,
  actorLabel,
  kind,
  saved,
  old,
  bookingEq,
  bookingBeforePaid,
  now,
}) {
  if (kind === "Notifications") return;

  if (kind === "Bookings") {
    const eq = bookingEq;
    const recipients = [...new Set([old?._owner || uid, eq?._owner].filter(Boolean))];
    const finalRecipients = recipients.length ? recipients : [uid];

    if (!old) {
      if (eq?._owner && eq._owner !== uid) {
        pushNotification(dbState, {
          title: "New rental request",
          details: `${actorLabel} requested ${saved.name} (${saved.start} to ${saved.end}) · ${fmtRupee(saved.total)}`,
          category: "Rentals",
          action: saved.status || "Requested",
          owner: eq._owner,
          recordKind: "Bookings",
          recordId: saved.id,
          now,
        });
        pushNotification(dbState, {
          title: "Rental request sent",
          details: `Requested ${saved.name} (${saved.start} to ${saved.end}) · ${fmtRupee(saved.total)} · Status: ${saved.status}`,
          category: "Rentals",
          action: saved.status || "Requested",
          owner: uid,
          recordKind: "Bookings",
          recordId: saved.id,
          now,
        });
      } else {
        pushNotification(dbState, {
          title: `Booking ${String(saved.status || "created").toLowerCase()}`,
          details: `${saved.name} for ${saved.customer} (${saved.start} to ${saved.end}) · ${fmtRupee(saved.total)}`,
          category: "Rentals",
          action: saved.status || "Created",
          owner: uid,
          recordKind: "Bookings",
          recordId: saved.id,
          now,
        });
      }
      if (Number(saved.paid || 0) > 0) {
        for (const targetOwner of finalRecipients) {
          pushNotification(dbState, {
            title: "Rental payment recorded",
            details: `${fmtRupee(saved.paid)} (${saved.method || "Cash"}) recorded for ${saved.name} (${saved.customer})`,
            category: "Rentals",
            action: "Payment",
            owner: targetOwner,
            recordKind: "Bookings",
            recordId: saved.id,
            now,
          });
        }
      }
      return;
    }

    const statusChanged = old.status !== saved.status;
    const paymentDelta = Number(saved.paid || 0) - Number(bookingBeforePaid || 0);
    if (statusChanged) {
      for (const targetOwner of finalRecipients) {
        pushNotification(dbState, {
          title: `Booking ${String(saved.status || "updated").toLowerCase()}`,
          details: `${saved.name} for ${saved.customer} (${saved.start} to ${saved.end})`,
          category: "Rentals",
          action: saved.status || "Updated",
          owner: targetOwner,
          recordKind: "Bookings",
          recordId: saved.id,
          now,
        });
      }
    }
    if (paymentDelta > 0) {
      for (const targetOwner of finalRecipients) {
        pushNotification(dbState, {
          title: "Rental payment recorded",
          details: `${fmtRupee(paymentDelta)} (${saved.method || "Cash"}) received for ${saved.name} · Paid ${fmtRupee(saved.paid)} of ${fmtRupee(saved.total)}`,
          category: "Rentals",
          action: "Payment",
          owner: targetOwner,
          recordKind: "Bookings",
          recordId: saved.id,
          now,
        });
      }
    }
    if (!statusChanged && paymentDelta <= 0) {
      for (const targetOwner of finalRecipients) {
        pushNotification(dbState, {
          title: "Booking updated",
          details: `${saved.name} for ${saved.customer} (${saved.start} to ${saved.end}) updated by ${actorLabel}`,
          category: "Rentals",
          action: "Updated",
          owner: targetOwner,
          recordKind: "Bookings",
          recordId: saved.id,
          now,
        });
      }
    }
    return;
  }

  if (kind === "Farmers") {
    pushNotification(dbState, {
      title: old ? "Farmer updated" : "Farmer added",
      details: `${saved.name}${saved.village ? ` (${saved.village})` : ""} ${old ? "updated" : "added"} by ${actorLabel}`,
      category: "Records",
      action: old ? "Updated" : "Created",
      owner: saved._owner || uid,
      recordKind: kind,
      recordId: saved.id,
      now,
    });
    return;
  }

  if (kind === "Farm & crops") {
    pushNotification(dbState, {
      title: old ? "Farm & crop updated" : "Farm & crop added",
      details: `${saved.name}${saved.crop ? ` · ${saved.crop}` : ""}${saved.season ? ` (${saved.season})` : ""} ${old ? "updated" : "logged"} by ${actorLabel}`,
      category: "Records",
      action: old ? "Updated" : "Created",
      owner: saved._owner || uid,
      recordKind: kind,
      recordId: saved.id,
      now,
    });
    return;
  }

  if (kind === "Equipment") {
    const listingNote =
      saved.listed && !old?.listed
        ? " · Listed on Rental marketplace"
        : !saved.listed && old?.listed
          ? " · Unlisted from Rental marketplace"
          : saved.listed
            ? " (Rental marketplace)"
            : "";
    pushNotification(dbState, {
      title: old ? "Equipment updated" : "Equipment added",
      details: `${saved.name}${saved.rate ? ` · ${fmtRupee(saved.rate)}/${saved.unit || "Day"}` : ""}${listingNote} by ${actorLabel}`,
      category: "Records",
      action: old ? "Updated" : "Created",
      owner: saved._owner || uid,
      recordKind: kind,
      recordId: saved.id,
      now,
    });
    return;
  }

  if (kind === "Transactions") {
    pushNotification(dbState, {
      title: old ? "Transaction updated" : `${saved.type || "Transaction"} recorded`,
      details: `${saved.name} · ${fmtRupee(saved.amount)} (${saved.method || "Cash"})`,
      category: "Records",
      action: old ? "Updated" : "Created",
      owner: saved._owner || uid,
      recordKind: kind,
      recordId: saved.id,
      now,
    });
    return;
  }

  if (kind === "Government schemes") {
    pushNotification(dbState, {
      title: old ? "Government scheme updated" : "New government scheme",
      details: `${saved.name}${saved.benefit ? ` · ${saved.benefit}` : ""}${saved.deadline ? ` (Deadline: ${saved.deadline})` : ""}`,
      category: "Schemes",
      action: old ? "Updated" : "Created",
      owner: null,
      recordKind: kind,
      recordId: saved.id,
      now,
    });
    return;
  }

  if (kind === "Applications") {
    pushNotification(dbState, {
      title: old
        ? "Application updated"
        : saved.bookmark
          ? "Scheme bookmarked"
          : "Application tracked",
      details: `${saved.name || saved.scheme || "Government scheme"} · Status: ${saved.status || "Saved"}`,
      category: "Schemes",
      action: old ? "Updated" : "Created",
      owner: saved._owner || uid,
      recordKind: kind,
      recordId: saved.id,
      now,
    });
  }
}

export async function saveRecord({ uid, role, actorName, kind, input }) {
  return withLock(async () => {
    const dbState = await readPlatform();
    const list = dbState.records[kind] || [];
    const old = input.id ? list.find((r) => r.id === input.id) : null;
    const isAdmin = role === "Administrator";
    const isGuest = uid === "guest";
    const version = old?._version || 0;

    if (input.id && old && (input._version || 0) !== version) {
      throw Error(
        "This record changed while it was open. Reopen it to review the latest version.",
      );
    }

    if (kind === "Government schemes" && !isAdmin) {
      throw Error("Only an administrator can modify government schemes.");
    }

    if (kind === "Equipment" && role === "Farmer") {
      throw Error("Equipment owner or rental operator access is required.");
    }

    if (old && !isAdmin && !isGuest) {
      const ownsBookingEquipment =
        kind === "Bookings" &&
        dbState.records.Equipment.some(
          (e) => e.id === old.equipment && e._owner === uid,
        );
      if (old._owner !== uid && !ownsBookingEquipment) {
        throw Error("You do not have permission to edit this record.");
      }
    }

    const clean = { ...input };
    const now = new Date().toISOString();
    const actorLabel = actorName || (isGuest ? "Guest user" : "User");
    let bookingEq = null;
    let bookingBeforePaid = 0;

    if (kind === "Government schemes") {
      if (
        !/^https:\/\/([\w-]+\.)+(gov\.in|nic\.in)\//i.test(
          clean.source || "",
        ) ||
        !clean.verified ||
        clean.verified > dateKey()
      ) {
        throw Error(
          "Enter a verified official .gov.in or .nic.in source and verification date.",
        );
      }
    }

    if (kind === "Bookings") {
      if (old && old.equipment !== clean.equipment) {
        throw Error("Equipment cannot be reassigned on an existing booking.");
      }
      const eq = dbState.records.Equipment.find(
        (e) => e.id === clean.equipment,
      );
      if (!eq) throw Error("Select valid equipment.");

      const manager = isAdmin || (isGuest ? false : eq._owner === uid);
      if (!old && (!eq.listed || eq.condition === "Under repair")) {
        throw Error("This equipment is currently unavailable for booking.");
      }

      if (!manager) {
        if (!old) {
          clean.status = "Requested";
          clean.paid = 0;
          clean.deposit = 0;
          clean.delivery = 0;
        } else if (
          ["Requested", "Approved"].includes(old.status) &&
          clean.status === "Cancelled"
        ) {
          Object.assign(clean, old, { status: "Cancelled" });
        } else if (old.status === "Requested" && clean.status === "Requested") {
          clean.paid = old.paid || 0;
          clean.deposit = old.deposit || 0;
          clean.delivery = old.delivery || 0;
        } else {
          throw Error("Only the equipment manager can update this booking.");
        }
      }

      if (
        !clean.customer?.trim() ||
        !clean.start ||
        !clean.end ||
        clean.end < clean.start ||
        !(+clean.units > 0)
      ) {
        throw Error("Check customer name, dates, and billable units.");
      }

      const workspaceView = {
        Bookings: dbState.records.Bookings,
        reservations: [],
      };
      if (
        ["Requested", "Approved", "Active", "Overdue"].includes(clean.status) &&
        hasBookingConflict(
          workspaceView,
          eq.id,
          clean.start,
          clean.end,
          old?.id || "",
        )
      ) {
        throw Error(
          "This equipment already has a confirmed booking for the selected dates.",
        );
      }

      const rate = Number(old?.rate ?? eq.rate ?? 0);
      const delivery = Number(clean.delivery || 0);
      const total = rate * Number(clean.units) + delivery;
      const paid = Number(clean.paid || 0);
      if (paid > total) {
        throw Error("Payment exceeds rental total.");
      }

      let payments = Array.isArray(old?.payments)
        ? [...old.payments]
        : +(old?.paid || 0) > 0
          ? [
              {
                date: old.paymentDate || old.start,
                method: old.method || "Cash",
                amount: +old.paid,
              },
            ]
          : [];

      const beforePaid = Number(old?.paid || 0);
      if (paid !== beforePaid) {
        clean.paymentDate = dateKey();
        payments.push({
          date: dateKey(),
          method: clean.method || "Cash",
          amount: paid - beforePaid,
        });
      }

      Object.assign(clean, {
        name: eq.name,
        rate,
        total,
        paid,
        delivery,
        deposit: Number(clean.deposit || 0),
        units: Number(clean.units),
        payments,
      });
      bookingEq = eq;
      bookingBeforePaid = beforePaid;
    }

    if (kind === "Notifications" && old) {
      clean.read = clean.read !== undefined ? Boolean(clean.read) : true;
    }

    const saved = {
      ...clean,
      id: clean.id || uuid(),
      _version: version + 1,
      _updatedAt: now,
      _owner: old?._owner !== undefined ? old._owner : uid,
    };

    dbState.records[kind] = [
      saved,
      ...list.filter((item) => item.id !== saved.id),
    ];

    emitSavedRecordNotifications({
      dbState,
      uid,
      actorLabel,
      kind,
      saved,
      old,
      bookingEq,
      bookingBeforePaid,
      now,
    });

    dbState.audit.unshift({
      actor: uid,
      actorName: actorLabel,
      recordId: saved.id,
      recordName: saved.name || kind,
      kind,
      action: old ? "Updated" : "Created",
      created_at: now,
    });
    dbState.audit = dbState.audit.slice(0, 300);

    await writePlatform(dbState);
    return {
      saved,
      data: buildWorkspaceView(dbState, uid, role),
    };
  });
}

export async function deleteRecord({ uid, role, actorName, kind, id }) {
  return withLock(async () => {
    const dbState = await readPlatform();
    const list = dbState.records[kind] || [];
    const target = list.find((r) => r.id === id);
    if (!target) throw Error("Record not found.");

    const isAdmin = role === "Administrator";
    const isGuest = uid === "guest";

    if (kind === "Government schemes" && !isAdmin) {
      throw Error("Only an administrator can delete government schemes.");
    }

    if (kind === "Equipment") {
      if (!isAdmin && target._owner !== uid) {
        throw Error("You can only delete equipment you own.");
      }
      const activeBookings = (dbState.records.Bookings || []).some(
        (b) =>
          b.equipment === id &&
          ["Approved", "Active", "Overdue"].includes(currentStatus(b)),
      );
      if (activeBookings) {
        throw Error(
          "Complete or cancel active bookings before deleting this equipment.",
        );
      }
    }

    if (kind === "Bookings" && !isAdmin && !isGuest) {
      const ownsEq = (dbState.records.Equipment || []).some(
        (e) => e.id === target.equipment && e._owner === uid,
      );
      const isCreator = target._owner === uid;
      if (!ownsEq && !(isCreator && ["Requested", "Cancelled"].includes(target.status))) {
        throw Error(
          "Only the equipment owner can delete confirmed bookings.",
        );
      }
    }

    if (
      !["Equipment", "Bookings", "Government schemes"].includes(kind) &&
      !isAdmin &&
      !isGuest &&
      target._owner &&
      target._owner !== uid
    ) {
      throw Error("You do not have permission to delete this record.");
    }

    const now = new Date().toISOString();
    const actorLabel = actorName || (isGuest ? "Guest user" : "User");
    dbState.deletedIds = dbState.deletedIds || {};
    dbState.deletedIds[id] = { kind, deletedAt: now };
    dbState.records[kind] = list.filter((r) => r.id !== id);

    if (kind === "Bookings") {
      const eq = (dbState.records.Equipment || []).find(
        (e) => e.id === target.equipment,
      );
      const recipients = [
        ...new Set([target._owner, eq?._owner].filter(Boolean)),
      ];
      for (const ownerId of recipients.length ? recipients : [uid]) {
        pushNotification(dbState, {
          title: "Booking removed",
          details: `${target.name || "Equipment"} booking for ${target.customer || "customer"} deleted by ${actorLabel}`,
          category: "Rentals",
          action: "Deleted",
          owner: ownerId,
          recordKind: kind,
          recordId: target.id,
          now,
        });
      }
    } else if (kind !== "Notifications") {
      const deleteTitles = {
        Farmers: "Farmer removed",
        "Farm & crops": "Farm & crop removed",
        Equipment: "Equipment removed",
        Transactions: "Transaction removed",
        "Government schemes": "Government scheme removed",
        Applications: "Application removed",
      };
      const category = kind === "Government schemes" || kind === "Applications"
        ? "Schemes"
        : "Records";
      pushNotification(dbState, {
        title: deleteTitles[kind] || `${kind} removed`,
        details: `${target.name || kind} deleted by ${actorLabel}`,
        category,
        action: "Deleted",
        owner: kind === "Government schemes" ? null : target._owner || uid,
        recordKind: kind,
        recordId: target.id,
        now,
      });
    }

    dbState.audit.unshift({
      actor: uid,
      actorName: actorLabel,
      recordId: target.id,
      recordName: target.name || kind,
      kind,
      action: "Deleted",
      created_at: now,
    });
    dbState.audit = dbState.audit.slice(0, 300);

    await writePlatform(dbState);
    return buildWorkspaceView(dbState, uid, role);
  });
}

export async function markAllNotificationsRead(uid, role) {
  return withLock(async () => {
    const dbState = await readPlatform();
    const isAdmin = role === "Administrator";
    const isGuest = uid === "guest";
    const guestOwners = new Set(["guest", SEED_USER_IDS.farmer]);
    const now = new Date().toISOString();

    dbState.records.Notifications = (dbState.records.Notifications || []).map(
      (n) => {
        const visible =
          isAdmin ||
          !n._owner ||
          (isGuest ? guestOwners.has(n._owner) : n._owner === uid);
        return visible && !n.read
          ? {
              ...n,
              read: true,
              _version: Number(n._version || 1) + 1,
              _updatedAt: now,
            }
          : n;
      },
    );
    await writePlatform(dbState);
    return buildWorkspaceView(dbState, uid, role);
  });
}

export async function clearReadNotifications(uid, role) {
  return withLock(async () => {
    const dbState = await readPlatform();
    const isAdmin = role === "Administrator";
    const isGuest = uid === "guest";
    const guestOwners = new Set(["guest", SEED_USER_IDS.farmer]);
    const now = new Date().toISOString();
    dbState.deletedIds = dbState.deletedIds || {};

    dbState.records.Notifications = (
      dbState.records.Notifications || []
    ).filter((n) => {
      if (!n.read) return true;
      const canClear = isAdmin
        ? true
        : isGuest
          ? guestOwners.has(n._owner)
          : n._owner === uid;
      if (canClear) {
        dbState.deletedIds[n.id] = { kind: "Notifications", deletedAt: now };
        return false;
      }
      return true;
    });
    await writePlatform(dbState);
    return buildWorkspaceView(dbState, uid, role);
  });
}

export async function getAuditLog(role) {
  if (role !== "Administrator") return [];
  return withLock(async () => {
    const dbState = await readPlatform();
    return [...(dbState.audit || [])];
  });
}

export async function listUsersForAdmin(role) {
  if (role !== "Administrator") return [];
  return withLock(async () => {
    const dbState = await readPlatform();
    return dbState.users.map(toProfile);
  });
}

export async function adminUpdateUserRole(adminRole, targetUserId, newRole) {
  if (adminRole !== "Administrator") {
    throw Error("Administrator access required.");
  }
  const allowed = ["Farmer", "Equipment owner", "Rental operator"];
  if (!allowed.includes(newRole)) {
    throw Error("Invalid operational role.");
  }
  return withLock(async () => {
    const dbState = await readPlatform();
    const idx = dbState.users.findIndex((u) => u.id === targetUserId);
    if (idx === -1) throw Error("User not found.");
    if (dbState.users[idx].role === "Administrator") {
      throw Error("Administrator role cannot be downgraded here.");
    }
    const now = new Date().toISOString();
    dbState.users[idx] = {
      ...dbState.users[idx],
      role: newRole,
      updatedAt: now,
    };
    pushNotification(dbState, {
      title: "Role updated",
      details: `${dbState.users[idx].name} role updated to ${newRole} by Administrator`,
      category: "Records",
      action: "Updated",
      owner: targetUserId,
      now,
    });
    dbState.audit.unshift({
      actor: SEED_USER_IDS.admin,
      actorName: "Administrator",
      recordId: targetUserId,
      recordName: `${dbState.users[idx].name} → ${newRole}`,
      kind: "User role",
      action: "Updated",
      created_at: now,
    });
    await writePlatform(dbState);
    return dbState.users.map(toProfile);
  });
}

export async function upload(uid, file) {
  const path =
    uid + "/" + uuid() + "-" + file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  let uri = file.uri;
  if (Platform.OS === "web" && file.file) {
    uri = await new Promise((res, rej) => {
      const reader = new FileReader();
      reader.onload = () => res(reader.result);
      reader.onerror = rej;
      reader.readAsDataURL(file.file);
    });
  } else if (Platform.OS !== "web") {
    const dir = new Directory(Paths.document, "doomfarm-" + uid);
    dir.create({ intermediates: true, idempotent: true });
    const dest = new File(dir, path.split("/")[1]);
    new File(uri).copy(dest);
    uri = dest.uri;
  }
  return {
    name: file.name,
    uri,
    mime: file.mimeType || "application/octet-stream",
  };
}

export function clearDeviceFiles(uid) {
  if (Platform.OS !== "web") {
    const dir = new Directory(Paths.document, "doomfarm-" + uid);
    if (dir.exists) dir.delete();
  }
}

export async function attachmentUrl(f) {
  if (f.uri) return f.uri;
  return "";
}
