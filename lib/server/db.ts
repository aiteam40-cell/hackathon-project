import "server-only";
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR, useBlobs } from "./paths";
import { buildSeed, type Db } from "./seed";
import { bus } from "./bus";

const FILE = path.join(DATA_DIR, "demo-db.json");
const g = globalThis as unknown as { __resqDb?: Db; __resqTimer?: ReturnType<typeof setTimeout>; __resqEtag?: string; __resqDirty?: boolean; __resqBlobWarned?: boolean };

function load(): Db {
  try {
    if (fs.existsSync(FILE)) {
      const parsed = JSON.parse(fs.readFileSync(FILE, "utf8")) as Db;
      if (parsed.incidents?.length) return parsed;
    }
  } catch (e) {
    console.warn("[resq] could not read persisted demo DB, reseeding:", (e as Error).message);
  }
  return buildSeed();
}

/** Upgrades a persisted demo DB from an older version in place (new collections, responder ↔ unit link). */
function migrate(db: Db): Db {
  db.messages ??= [];
  db.areaEvents ??= [];
  const r = db.users.find((u) => u.id === "u-responder");
  if (r && !r.resourceId) r.resourceId = "AMB-01";
  return db;
}

export function getDb(): Db {
  return (g.__resqDb ??= migrate(load()));
}

function persist() {
  clearTimeout(g.__resqTimer);
  g.__resqTimer = setTimeout(() => {
    try {
      fs.mkdirSync(path.dirname(FILE), { recursive: true });
      fs.writeFileSync(FILE, JSON.stringify(getDb()));
    } catch (e) {
      console.warn("[resq] persist skipped (read-only filesystem?):", (e as Error).message);
    }
  }, 250);
}

/** Persist immediately-in-memory, flush to disk shortly after, and notify realtime subscribers. */
export function commit(kind: string, meta: { incidentId?: string; priority?: string } = {}) {
  const db = getDb();
  db.version += 1;
  g.__resqDirty = true;
  persist();
  bus.emit("change", { version: db.version, kind, ...meta });
}

export function resetDb() {
  g.__resqDb = buildSeed();
  commit("reset");
}

/* ── Shared persistence on Netlify (Blobs). Serverless instances each have their own memory and temp disk, so without
   this a report filed on one instance could be invisible to a dispatcher served by another. ───────────────────── */
const KEY = "db";
async function blobStore() {
  const { getStore } = await import("@netlify/blobs");
  return getStore({ name: "resq", consistency: "strong" });
}
function blobWarn(e: unknown) {
  if (!g.__resqBlobWarned) console.warn("[resq] Netlify Blobs unavailable, using per-instance storage:", (e as Error).message);
  g.__resqBlobWarned = true;
}

/** Pull the latest shared state if another instance changed it. Cheap when nothing changed (metadata only). */
export async function hydrate() {
  if (!useBlobs) return;
  try {
    const s = await blobStore();
    const meta = await s.getMetadata(KEY);
    if (!meta) { g.__resqDirty = true; await flush(); return; } // first run: publish the seed
    if (meta.etag && meta.etag === g.__resqEtag) return;
    const data = (await s.get(KEY, { type: "json" })) as Db | null;
    if (data?.incidents?.length) { g.__resqDb = migrate(data); g.__resqEtag = meta.etag; g.__resqDirty = false; }
  } catch (e) { blobWarn(e); }
}

/** Write local changes to the shared store. Awaited at the end of every API request so nothing is lost on freeze. */
export async function flush() {
  if (!useBlobs || !g.__resqDirty) return;
  try {
    const s = await blobStore();
    g.__resqDirty = false;
    const r = await s.setJSON(KEY, getDb());
    if (r?.etag) g.__resqEtag = r.etag;
  } catch (e) { g.__resqDirty = true; blobWarn(e); }
}

/** Binary uploads (photos, voice notes): Blobs on Netlify, local disk elsewhere. */
export async function putUpload(name: string, buf: Buffer) {
  if (useBlobs) {
    try { const { getStore } = await import("@netlify/blobs"); await getStore({ name: "resq-uploads", consistency: "strong" }).set(name, new Uint8Array(buf).buffer as ArrayBuffer); return; } catch (e) { blobWarn(e); }
  }
  const dir = path.join(DATA_DIR, "uploads"); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, name), buf);
}
export async function getUpload(name: string): Promise<Buffer | null> {
  if (useBlobs) {
    try { const { getStore } = await import("@netlify/blobs"); const ab = await getStore({ name: "resq-uploads", consistency: "strong" }).get(name, { type: "arrayBuffer" }); if (ab) return Buffer.from(ab); } catch (e) { blobWarn(e); }
  }
  const file = path.join(DATA_DIR, "uploads", name);
  return fs.existsSync(file) ? fs.readFileSync(file) : null;
}
