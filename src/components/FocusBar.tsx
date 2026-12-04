import { Code2, Columns2, Eye, Leaf, X } from "lucide-react";

export type FocusPaneMode = "editor" | "split" | "preview";

export function formatShortcut(
  macLabel: string,
  otherLabel: string,
  isApple: boolean,
): string {
  return isApple ? macLabel : otherLabel;
}

export function FocusBar({
  docName,
  mode,
  onModeChange,
  onExit,
  isApple,
}: {
  docName: string;
  mode: FocusPaneMode;
  onModeChange: (next: FocusPaneMode) => void;
  onExit: () => void;
  isApple: boolean;
}) {
  const toggleHint = formatShortcut("⌘⇧P", "Ctrl+Shift+P", isApple);
  return (
    <div className="focus-toolbar">
      <span className="focus-doc-meta">
        <Leaf size={15} aria-hidden="true" />
        <span className="focus-doc-name">{docName}</span>
        <small>Focus mode</small>
      </span>
      <div
        className="focus-mode-switch"
        role="group"
        aria-label="Focus mode layout"
        title={`Cycle layout (${toggleHint})`}
      >
        <button
          type="button"
          className={mode === "editor" ? "active" : ""}
          aria-pressed={mode === "editor"}
          onClick={() => onModeChange("editor")}
        >
          <Code2 size={14} aria-hidden="true" />
          <span>Write</span>
        </button>
        <button
          type="button"
          className={mode === "split" ? "active" : ""}
          aria-pressed={mode === "split"}
          onClick={() => onModeChange("split")}
        >
          <Columns2 size={14} aria-hidden="true" />
          <span>Split</span>
        </button>
        <button
          type="button"
          className={mode === "preview" ? "active" : ""}
          aria-pressed={mode === "preview"}
          onClick={() => onModeChange("preview")}
        >
          <Eye size={14} aria-hidden="true" />
          <span>Preview</span>
        </button>
        <kbd className="focus-shortcut-kbd">{toggleHint}</kbd>
      </div>
      <button type="button" className="focus-exit-btn" onClick={onExit}>
        <X size={15} aria-hidden="true" />
        <span>Exit focus</span>
        <kbd>esc</kbd>
      </button>
    </div>
  );
}
