import { useMemo, useState } from "react";
import { diffLines } from "diff";
import {
  Search,
  ArrowUpRight,
  History,
  Save,
  RotateCcw,
  Trash2,
  FileText,
  Check,
  Command,
} from "lucide-react";
import type { Doc, RecordDoc, Snapshot } from "./workspace";
export type StudioCommand = {
  id: string;
  label: string;
  detail: string;
  shortcut?: string;
  run: () => void;
};
export function CommandPalette({ commands }: { commands: StudioCommand[] }) {
  const [query, setQuery] = useState(""),
    [selected, setSelected] = useState(0);
  const filtered = commands
    .filter((c) =>
      `${c.label} ${c.detail}`.toLowerCase().includes(query.toLowerCase()),
    )
    .slice(0, 30);
  return (
    <div className="command-palette">
      <div className="workflow-eyebrow">
        <Command size={15} /> YOUR STUDIO, AT YOUR FINGERTIPS
      </div>
      <h2>What would you like to do?</h2>
      <div className="command-input">
        <Search size={18} />
        <input
          autoFocus
          aria-label="Search commands and documents"
          role="combobox"
          aria-expanded="true"
          aria-controls="command-results"
          aria-activedescendant={
            filtered[selected] ? "command-" + filtered[selected].id : undefined
          }
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelected(0);
          }}
          placeholder="Find a command or document…"
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setSelected((s) => Math.min(filtered.length - 1, s + 1));
            }
            if (e.key === "ArrowUp") {
              e.preventDefault();
              setSelected((s) => Math.max(0, s - 1));
            }
            if (e.key === "Enter" && filtered[selected]) {
              e.preventDefault();
              filtered[selected].run();
            }
          }}
        />
        <kbd>esc</kbd>
      </div>
      <div
        id="command-results"
        role="listbox"
        aria-label="Commands"
        className="command-results"
      >
        {filtered.map((c, i) => (
          <div
            key={c.id}
            id={"command-" + c.id}
            role="option"
            aria-selected={i === selected}
            className={i === selected ? "selected" : ""}
            onMouseEnter={() => setSelected(i)}
            onMouseDown={(e) => e.preventDefault()}
            onClick={c.run}
          >
            <span className="command-result-icon">
              {c.id.startsWith("doc-") ? (
                <FileText size={17} />
              ) : (
                <ArrowUpRight size={17} />
              )}
            </span>
            <span>
              <b>{c.label}</b>
              <small>{c.detail}</small>
            </span>
            {c.shortcut && <kbd>{c.shortcut}</kbd>}
          </div>
        ))}
        {!filtered.length && (
          <p className="command-empty">
            No matches. Try “export”, “focus”, or a document name.
          </p>
        )}
      </div>
      <div className="workflow-tip">
        ↑ ↓ to navigate <span>↵ to select</span>
      </div>
    </div>
  );
}
export function HistoryPanel({
  doc,
  record,
  onCheckpoint,
  onRestore,
}: {
  doc: Doc;
  record?: RecordDoc;
  onCheckpoint: () => Promise<void>;
  onRestore: (s: Snapshot) => void;
}) {
  const [selected, setSelected] = useState(""),
    [mode, setMode] = useState<"source" | "settings">("source"),
    [confirm, setConfirm] = useState(false),
    [saving, setSaving] = useState(false);
  const versions = record?.history || [],
    version = versions.find((v) => v.id === selected) || versions[0];
  const current =
      mode === "source" ? doc.source : JSON.stringify(doc.settings, null, 2),
    old = version
      ? mode === "source"
        ? version.source
        : JSON.stringify(version.settings, null, 2)
      : "";
  const tooLarge = current.length + old.length > 200000;
  const diff = useMemo(
    () => (version && !tooLarge ? diffLines(current, old) : []),
    [current, old, tooLarge, version?.id],
  );
  return (
    <div className="history-panel">
      <div className="workflow-eyebrow">
        <History size={15} /> A LITTLE PEACE OF MIND
      </div>
      <h2>Your words have a history.</h2>
      <p>
        Restore an earlier version without losing the current one. Up to 20
        snapshots per document, within a 16 MB history budget.
      </p>
      <button
        className="btn"
        disabled={saving}
        onClick={async () => {
          setSaving(true);
          try {
            await onCheckpoint();
          } finally {
            setSaving(false);
          }
        }}
      >
        <Save size={15} />
        {saving ? "Saving…" : "Save checkpoint"}
      </button>
      {versions.length ? (
        <div className="history-workspace">
          <div className="version-list" aria-label="Saved versions">
            {versions.map((v) => (
              <button
                key={v.id}
                className={version?.id === v.id ? "selected" : ""}
                onClick={() => {
                  setSelected(v.id);
                  setConfirm(false);
                }}
              >
                <History size={14} />
                <span>
                  <b>{v.label}</b>
                  <small>
                    {new Date(v.savedAt).toLocaleString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })}
                  </small>
                </span>
              </button>
            ))}
          </div>
          <div className="version-detail">
            <div className="history-diff-tabs">
              <button
                className={mode === "source" ? "active" : ""}
                onClick={() => setMode("source")}
              >
                Markdown
              </button>
              <button
                className={mode === "settings" ? "active" : ""}
                onClick={() => setMode("settings")}
              >
                Design settings
              </button>
            </div>
            <p className="diff-legend">
              Changes if restored: <span>+ recovered</span>{" "}
              <span>− replaced</span>
            </p>
            <div
              className="history-diff"
              tabIndex={0}
              role="region"
              aria-label="Version comparison"
            >
              {tooLarge ? (
                <>
                  <p>
                    Large snapshot — showing its first 20,000 characters.
                    Restoration uses the complete snapshot.
                  </p>
                  <pre>{old.slice(0, 20000)}</pre>
                </>
              ) : (
                diff.map((part, i) => (
                  <pre
                    key={i}
                    className={
                      part.added ? "added" : part.removed ? "removed" : ""
                    }
                  >
                    {part.value.split("\n").map((line, j) => (
                      <span key={j}>
                        {part.added ? "+ " : part.removed ? "− " : "  "}
                        {line}
                        {"\n"}
                      </span>
                    ))}
                  </pre>
                ))
              )}
            </div>
            {confirm ? (
              <div className="restore-confirm">
                <p>
                  Restore this version? A “Before restore” snapshot will keep
                  your current work.
                </p>
                <button className="btn" onClick={() => setConfirm(false)}>
                  Cancel
                </button>
                <button
                  className="btn primary"
                  onClick={() => version && onRestore(version)}
                >
                  <Check size={15} />
                  Confirm restore
                </button>
              </div>
            ) : (
              <button className="btn primary" onClick={() => setConfirm(true)}>
                <RotateCcw size={15} />
                Restore this version
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="history-empty">
          <History size={30} />
          <h3>Your next change starts the story.</h3>
          <p>
            A previous version is captured when your saved content changes.
            Automatic snapshots are spaced about 30 seconds apart; manual
            checkpoints can be made anytime.
          </p>
        </div>
      )}
      <p className="history-disclaimer">
        History is stored on this device—not in the cloud. Download a backup
        before clearing browser data.
      </p>
    </div>
  );
}
export function TrashPanel({
  records,
  onRestore,
}: {
  records: RecordDoc[];
  onRestore: (id: string) => void;
}) {
  const deleted = records.filter((r) => r.deleted);
  return (
    <div>
      <div className="workflow-eyebrow">
        <Trash2 size={15} /> ROOM FOR SECOND THOUGHTS
      </div>
      <h2>Recently deleted.</h2>
      <p>
        Recover a document, including its Markdown, design, and saved history.
      </p>
      <div className="trash-list">
        {deleted.map((d) => (
          <div key={d.id}>
            <FileText size={18} />
            <span>
              <b>{d.name}</b>
              <small>{new Date(d.updated).toLocaleString()}</small>
            </span>
            <button className="btn" onClick={() => onRestore(d.id)}>
              <RotateCcw size={14} />
              Restore
            </button>
          </div>
        ))}
      </div>
      {!deleted.length && (
        <div className="history-empty">
          <Trash2 size={28} />
          <h3>Nothing to recover.</h3>
          <p>Deleted documents will appear here.</p>
        </div>
      )}
      <p className="history-disclaimer">
        Retained on this device until browser data is cleared. Recovery is not a
        substitute for a downloaded backup.
      </p>
    </div>
  );
}
