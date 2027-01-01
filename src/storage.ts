import { promisifyRequest } from "idb-keyval";
import { initial, stateSchema, type State } from "./model";

const store = "keyval",
  key = "oe-v1";
export type Session = {
  stored: State;
  db?: IDBDatabase;
  problem?: "read" | "invalid";
};

async function read(): Promise<Session> {
  // Keep idb-keyval's database, including unrelated stores and keys.
  function open(version?: number) {
    const req = indexedDB.open("keyval-store", version);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(store))
        req.result.createObjectStore(store);
    };
    return promisifyRequest(req);
  }
  let db = await open();
  try {
    if (!db.objectStoreNames.contains(store)) {
      db.close();
      db = await open(db.version + 1);
    }
    db.onversionchange = () => db.close();
    const tx = db.transaction(store, "readonly");
    const table = tx.objectStore(store);
    if (table.keyPath !== null) throw Error("Unsupported key path");
    const request = table.get(key);
    await promisifyRequest(tx);
    const raw = request.result;
    if (raw === undefined) return { db, stored: initial };
    // Fill missing v1 fields only. Never downgrade a different schema.
    const candidate = raw?.version === 1 ? { presets: {}, ...raw } : raw;
    const result = stateSchema.strict().safeParse(candidate);
    if (result.success) return { db, stored: result.data };
    db.close();
    return { stored: initial, problem: "invalid" };
  } catch (error) {
    db.close();
    throw error;
  }
}

export async function restore(): Promise<Session> {
  let expired = false;
  let timer: number | undefined;
  try {
    return await Promise.race([
      read().then((session) => {
        if (expired) session.db?.close();
        return session;
      }),
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => {
          expired = true;
          reject(new Error("IndexedDB timeout"));
        }, 5000);
      }),
    ]);
  } catch (error) {
    console.warn(
      "IndexedDB read failed",
      error instanceof Error ? error.name : "unknown",
    );
    return { stored: initial, problem: "read" };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function persist(db: IDBDatabase, state: State) {
  const tx = db.transaction(store, "readwrite");
  tx.objectStore(store).put(state, key);
  await promisifyRequest(tx);
}
