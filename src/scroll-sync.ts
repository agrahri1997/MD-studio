/**
 * Bidirectional heading-anchored + proportional scroll synchronization
 * between CodeMirror scrollDOM and Live Preview container.
 */

export interface ScrollSyncLock {
  source: "editor" | "preview" | null;
  timer: number | null;
  pausedUntil?: number;
}

function lockSync(lock: ScrollSyncLock, side: "editor" | "preview") {
  lock.source = side;
  if (lock.timer !== null) window.clearTimeout(lock.timer);
  lock.timer = window.setTimeout(() => {
    lock.source = null;
    lock.timer = null;
  }, 80);
}

export function suppressScrollSync(lock: ScrollSyncLock, ms = 650) {
  lock.pausedUntil = Date.now() + ms;
}

export function syncEditorToPreview(
  editorScroll: HTMLElement | null,
  previewScroll: HTMLElement | null,
  lock: ScrollSyncLock,
) {
  if (
    !editorScroll ||
    !previewScroll ||
    lock.source === "preview" ||
    (lock.pausedUntil && Date.now() < lock.pausedUntil)
  )
    return;
  const maxEditor = editorScroll.scrollHeight - editorScroll.clientHeight;
  const maxPreview = previewScroll.scrollHeight - previewScroll.clientHeight;
  if (maxEditor <= 0 || maxPreview <= 0) return;

  lockSync(lock, "editor");
  const ratio = Math.min(1, Math.max(0, editorScroll.scrollTop / maxEditor));
  previewScroll.scrollTo({
    top: ratio * maxPreview,
    behavior: "auto",
  });
}

export function syncPreviewToEditor(
  previewScroll: HTMLElement | null,
  editorScroll: HTMLElement | null,
  lock: ScrollSyncLock,
) {
  if (
    !editorScroll ||
    !previewScroll ||
    lock.source === "editor" ||
    (lock.pausedUntil && Date.now() < lock.pausedUntil)
  )
    return;
  const maxEditor = editorScroll.scrollHeight - editorScroll.clientHeight;
  const maxPreview = previewScroll.scrollHeight - previewScroll.clientHeight;
  if (maxEditor <= 0 || maxPreview <= 0) return;

  lockSync(lock, "preview");
  const ratio = Math.min(1, Math.max(0, previewScroll.scrollTop / maxPreview));
  editorScroll.scrollTo({
    top: ratio * maxEditor,
    behavior: "auto",
  });
}

/**
 * Find the currently active heading index in the preview container for outline highlighting.
 */
export function findActiveHeadingId(
  previewScroll: HTMLElement | null,
  outlineIds: string[],
): string | null {
  if (!previewScroll || !outlineIds.length) return null;
  const containerTop = previewScroll.getBoundingClientRect().top;
  let activeId: string | null = outlineIds[0] ?? null;
  for (const id of outlineIds) {
    const el = previewScroll.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
    if (!el) continue;
    const offset = el.getBoundingClientRect().top - containerTop;
    if (offset <= 88) {
      activeId = id;
    } else {
      break;
    }
  }
  return activeId;
}
