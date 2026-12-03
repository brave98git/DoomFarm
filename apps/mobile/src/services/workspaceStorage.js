import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

let database;

function open() {
  if (!database) {
    database = new Promise((resolve, reject) => {
      const request = indexedDB.open("doomfarm-workspaces", 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore("workspaces");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    database.catch(() => {
      database = undefined;
    });
  }
  return database;
}

async function transact(mode, action) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("workspaces", mode);
    const req = action(tx.objectStore("workspaces"));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || Error("Local storage is full."));
  });
}

const supported = () =>
  Platform.OS === "web" && typeof indexedDB !== "undefined";

export async function read(key) {
  const storageKey = "df-v2:" + key;
  if (supported()) {
    try {
      const stored = await transact("readonly", (s) => s.get(key));
      if (stored !== undefined) return stored;
    } catch {
      // Fallback to AsyncStorage
    }
  }
  const raw = await AsyncStorage.getItem(storageKey);
  return raw ? JSON.parse(raw) : null;
}

export async function write(key, state) {
  const storageKey = "df-v2:" + key;
  if (supported()) {
    try {
      return await transact("readwrite", (s) => s.put(state, key));
    } catch {
      // Fallback to AsyncStorage
    }
  }
  await AsyncStorage.setItem(storageKey, JSON.stringify(state));
}

export async function remove(key) {
  const storageKey = "df-v2:" + key;
  if (supported()) {
    try {
      await transact("readwrite", (s) => s.delete(key));
    } catch {
      // Ignore fallback
    }
  }
  await AsyncStorage.removeItem(storageKey);
}
