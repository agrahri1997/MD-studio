import { useEffect, useRef, useState, type SetStateAction } from "react";
import { defaults, restoreSettings, type Settings } from "./document";
export type Doc = {
  id: string;
  name: string;
  source: string;
  settings: Settings;
  updated: number;
  isManuallyRenamed?: boolean;
};
export type Snapshot = {
  id: string;
  name: string;
  source: string;
  settings: Settings;
  savedAt: number;
  label: string;
};
export type RecordDoc = Doc & {
  revision: number;
  deleted: boolean;
  history: Snapshot[];
};
type Change = {
  doc: Doc;
  deleted: boolean;
  base: number;
  checkpoint?: string;
  prior?: Doc;
};
const DB = "md-studio-v2";
export function readPreference(key: string, fallback = "") {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}
export function writePreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Preferences must never prevent editing. */
  }
}
export function openWorkspace(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("documents", { keyPath: "id" });
      req.result.createObjectStore("meta");
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () =>
      reject(
        Error(
          "Storage upgrade is blocked by another tab. Close older MD Studio tabs and retry.",
        ),
      );
  });
}
function allRecords(db: IDBDatabase): Promise<RecordDoc[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("documents", "readonly");
    const req = tx.objectStore("documents").getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function initialize(db: IDBDatabase, seeds: Doc[]): Promise<RecordDoc[]> {
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(["documents", "meta"], "readwrite"),
      store = tx.objectStore("documents"),
      meta = tx.objectStore("meta");
    const req = meta.get("initialized");
    req.onsuccess = () => {
      if (!req.result) {
        for (const d of seeds)
          store.put({ ...d, revision: 1, deleted: false, history: [] });
        meta.put(true, "initialized");
      }
    };
    tx.oncomplete = () => resolve();
    tx.onabort = tx.onerror = () => reject(tx.error);
  });
  return allRecords(db);
}
function snapshot(record: Doc, label: string): Snapshot {
  return {
    id: crypto.randomUUID(),
    name: record.name,
    source: record.source,
    settings: structuredClone(record.settings),
    savedAt: Date.now(),
    label,
  };
}
function boundHistory(history: Snapshot[]) {
  let bytes = 0;
  return history.slice(0, 20).filter((s) => {
    bytes += (s.source.length + s.settings.customCSS.length) * 2;
    return bytes <= 16 * 1024 * 1024;
  });
}
function writeChanges(
  db: IDBDatabase,
  changes: Map<string, Change>,
): Promise<{
  records: RecordDoc[];
  conflicts: { from: string; to: RecordDoc }[];
}> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("documents", "readwrite"),
      store = tx.objectStore("documents"),
      records: RecordDoc[] = [],
      conflicts: { from: string; to: RecordDoc }[] = [];
    for (const [id, c] of changes) {
      const req = store.get(id);
      req.onsuccess = () => {
        const old = req.result as RecordDoc | undefined;
        if (old && old.revision !== c.base) {
          if (c.deleted) {
            records.push(old);
            conflicts.push({ from: id, to: old });
            return;
          }
          const copy: RecordDoc = {
            ...c.doc,
            id: crypto.randomUUID(),
            name: c.doc.name + " (conflict copy)",
            updated: Date.now(),
            revision: 1,
            deleted: false,
            history: [],
          };
          store.put(copy);
          records.push(old, copy);
          conflicts.push({ from: id, to: copy });
          return;
        }
        let history = old?.history || [];
        const changed =
          old &&
          (old.source !== c.doc.source ||
            JSON.stringify(old.settings) !== JSON.stringify(c.doc.settings) ||
            old.name !== c.doc.name);
        if (c.checkpoint)
          history = [snapshot(c.prior || c.doc, c.checkpoint), ...history];
        else if (
          changed &&
          old &&
          (!history.length || Date.now() - history[0].savedAt > 30000)
        )
          history = [snapshot(old, "Autosave"), ...history];
        const record: RecordDoc = {
          ...c.doc,
          revision: (old?.revision || 0) + 1,
          deleted: c.deleted,
          history: boundHistory(history),
        };
        store.put(record);
        records.push(record);
      };
    }
    tx.oncomplete = () => resolve({ records, conflicts });
    tx.onabort = tx.onerror = () =>
      reject(tx.error || Error("Storage transaction failed."));
  });
}
export function useWorkspace(seed: () => Doc[]) {
  const [docs, renderDocs] = useState<Doc[]>(seed),
    [ready, setReady] = useState(false),
    [status, setStatus] = useState<
      "loading" | "saved" | "saving" | "error" | "temporary"
    >("loading"),
    [error, setError] = useState(""),
    [records, setRecords] = useState<RecordDoc[]>([]),
    [conflict, setConflict] = useState<{ id: string; at: number } | null>(null);
  const current = useRef(docs),
    base = useRef(new Map<string, number>()),
    database = useRef<IDBDatabase | null>(null),
    pending = useRef(new Map<string, Change>()),
    busy = useRef(false),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    channel = useRef<BroadcastChannel | null>(null),
    mounted = useRef(true),
    localHistory = useRef<RecordDoc[]>([]);
  const syncRecords = (rows: RecordDoc[]) => {
    if (!mounted.current) return;
    setRecords(rows);
    localHistory.current = rows;
    const merged = new Map(
      rows.filter((r) => !r.deleted).map((r) => [r.id, r as Doc]),
    );
    for (const r of rows)
      if (!pending.current.has(r.id)) base.current.set(r.id, r.revision);
    for (const [id, c] of pending.current) {
      if (c.deleted) merged.delete(id);
      else merged.set(id, c.doc);
    }
    const list = [...merged.values()].sort((a, b) => b.updated - a.updated);
    if (list.length) {
      current.current = list;
      renderDocs(list);
    }
  };
  async function refresh() {
    if (!database.current || busy.current) return;
    try {
      syncRecords(await allRecords(database.current));
    } catch {
      setError(
        "Could not refresh the workspace. Your current text is still available.",
      );
    }
  }
  async function flush() {
    if (busy.current || !pending.current.size || !database.current) return;
    clearTimeout(timer.current);
    busy.current = true;
    let succeeded = false;
    setStatus("saving");
    const batch = new Map(pending.current);
    pending.current.clear();
    try {
      const result = await writeChanges(database.current, batch);
      for (const r of result.records) {
        base.current.set(r.id, r.revision);
        const next = pending.current.get(r.id);
        if (next) next.base = r.revision;
      }
      for (const c of result.conflicts) {
        const next = pending.current.get(c.from);
        if (next && c.from !== c.to.id) {
          pending.current.delete(c.from);
          pending.current.set(c.to.id, {
            ...next,
            doc: { ...next.doc, id: c.to.id, name: c.to.name },
            base: c.to.revision,
          });
        }
        if (mounted.current) setConflict({ id: c.to.id, at: Date.now() });
      }
      if (mounted.current) {
        syncRecords(await allRecords(database.current));
        setError("");
        setStatus(pending.current.size ? "saving" : "saved");
      }
      channel.current?.postMessage("changed");
      succeeded = true;
    } catch (e) {
      for (const [id, c] of batch)
        if (!pending.current.has(id)) pending.current.set(id, c);
      if (mounted.current) {
        setStatus("error");
        setError(
          "Changes are not saved on this device. Storage may be full or unavailable. Keep this tab open and download a backup.",
        );
      }
    } finally {
      busy.current = false;
      if (
        succeeded &&
        pending.current.size &&
        database.current &&
        mounted.current
      )
        timer.current = setTimeout(() => void flush(), 300);
    }
  }
  function setDocs(action: SetStateAction<Doc[]>) {
    const previous = current.current,
      next = typeof action === "function" ? action(previous) : action;
    const before = new Map(previous.map((d) => [d.id, d])),
      after = new Map(next.map((d) => [d.id, d]));
    for (const d of next)
      if (before.get(d.id) !== d) {
        const prior = pending.current.get(d.id);
        pending.current.set(d.id, {
          doc: d,
          deleted: false,
          base: prior?.base ?? base.current.get(d.id) ?? 0,
          checkpoint: prior?.checkpoint,
          prior: prior?.prior,
        });
      }
    for (const d of previous)
      if (!after.has(d.id)) {
        pending.current.set(d.id, {
          doc: { ...d, updated: Date.now() },
          deleted: true,
          base: pending.current.get(d.id)?.base ?? base.current.get(d.id) ?? 0,
          checkpoint: "Before deletion",
          prior: d,
        });
      }
    current.current = next;
    renderDocs(next);
    if (database.current) {
      setStatus("saving");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), 300);
    } else if (ready) {
      const map = new Map(localHistory.current.map((r) => [r.id, r]));
      for (const [id, c] of pending.current) {
        const old = map.get(id);
        map.set(id, {
          ...c.doc,
          revision: (old?.revision || 0) + 1,
          deleted: c.deleted,
          history: boundHistory(
            old
              ? [snapshot(old, "Temporary-session edit"), ...old.history]
              : [],
          ),
        });
      }
      localHistory.current = [...map.values()];
      setRecords(localHistory.current);
      setStatus("temporary");
    }
  }
  async function checkpoint(id: string, label = "Manual checkpoint") {
    const d = current.current.find((d) => d.id === id);
    if (!d) return;
    const entry = pending.current.get(id);
    pending.current.set(id, {
      doc: d,
      base: entry?.base ?? base.current.get(id) ?? 0,
      deleted: false,
      checkpoint: label,
    });
    if (database.current) {
      await flush();
    } else {
      const old = localHistory.current.find((r) => r.id === id) || {
        ...d,
        revision: 0,
        deleted: false,
        history: [],
      };
      const updated = {
        ...old,
        history: boundHistory([snapshot(d, label), ...old.history]),
      };
      localHistory.current = [
        ...localHistory.current.filter((r) => r.id !== id),
        updated,
      ];
      setRecords(localHistory.current);
    }
  }
  function restoreVersion(id: string, s: Snapshot) {
    const d = current.current.find((d) => d.id === id);
    if (!d) return;
    const existing = pending.current.get(id);
    pending.current.set(id, {
      doc: d,
      base: existing?.base ?? base.current.get(id) ?? 0,
      deleted: false,
      checkpoint: "Before restore",
      prior: d,
    });
    setDocs((ds) =>
      ds.map((x) =>
        x.id === id
          ? {
              ...x,
              name: !x.isManuallyRenamed && s.name ? s.name : x.name,
              source: s.source,
              settings: restoreSettings(s.settings),
              updated: Date.now(),
            }
          : x,
      ),
    );
  }
  function restoreDeleted(id: string) {
    const r = localHistory.current.find((x) => x.id === id && x.deleted);
    if (r) setDocs((ds) => [{ ...r, updated: Date.now() }, ...ds]);
  }
  async function retry() {
    try {
      if (!database.current) {
        database.current = await openWorkspace();
        const rows = await initialize(database.current, current.current);
        for (const r of rows) {
          const c = pending.current.get(r.id);
          if (
            c &&
            c.doc.source === r.source &&
            JSON.stringify(c.doc.settings) === JSON.stringify(r.settings)
          )
            c.base = r.revision;
        }
        syncRecords(rows);
      }
      setError("");
      if (pending.current.size) await flush();
      else setStatus("saved");
    } catch {
      setError(
        "Device storage is still unavailable. Download a backup before closing this tab.",
      );
      setStatus("temporary");
    }
  }
  useEffect(() => {
    mounted.current = true;
    let disposed = false;
    (async () => {
      try {
        const db = await openWorkspace();
        if (disposed) {
          db.close();
          return;
        }
        database.current = db;
        const rows = await initialize(db, current.current);
        if (!disposed) {
          syncRecords(rows);
          setStatus("saved");
        }
      } catch {
        if (!disposed) {
          setStatus("temporary");
          setError(
            "Temporary session: device storage is unavailable. Editing and downloads work, but this session will not survive closing or refreshing the tab.",
          );
          localHistory.current = current.current.map((d) => ({
            ...d,
            revision: 0,
            deleted: false,
            history: [],
          }));
          setRecords(localHistory.current);
        }
      } finally {
        if (!disposed) setReady(true);
      }
    })();
    try {
      channel.current = new BroadcastChannel("md-studio-workspace");
      channel.current.onmessage = () => void refresh();
    } catch {
      /* Focus refresh works in browsers without BroadcastChannel. */
    }
    const focus = () => void refresh(),
      hide = () => {
        if (document.visibilityState === "hidden") void flush();
      },
      leave = (e: BeforeUnloadEvent) => {
        if (pending.current.size || busy.current) {
          e.preventDefault();
          e.returnValue = "";
          void flush();
        }
      };
    window.addEventListener("focus", focus);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("beforeunload", leave);
    return () => {
      disposed = true;
      mounted.current = false;
      clearTimeout(timer.current);
      channel.current?.close();
      database.current?.close();
      window.removeEventListener("focus", focus);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("beforeunload", leave);
    };
  }, []);
  return {
    docs,
    setDocs,
    ready,
    status,
    error,
    records,
    conflict,
    checkpoint,
    restoreVersion,
    restoreDeleted,
    retry,
    flush,
  };
}
