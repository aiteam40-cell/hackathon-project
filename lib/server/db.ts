import "server-only";
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR } from "./paths";
import { buildSeed, type Db } from "./seed";
import { bus } from "./bus";

const FILE = path.join(DATA_DIR, "demo-db.json");
const g = globalThis as unknown as { __resqDb?: Db; __resqTimer?: ReturnType<typeof setTimeout> };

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
  persist();
  bus.emit("change", { version: db.version, kind, ...meta });
}

export function resetDb() {
  g.__resqDb = buildSeed();
  commit("reset");
}
