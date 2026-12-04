import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export interface ForgeSelectOption {
  value: string;
  label: string;
  fontFamily?: string;
}

export interface ForgeSelectProps {
  label: string;
  value: string | number;
  options: Array<string | number | ForgeSelectOption>;
  onChange: (value: string) => void;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
}

interface MenuCoords {
  top: number;
  left: number;
  minWidth: number;
  maxHeight: number;
  above: boolean;
}

function normalizeOptions(
  options: Array<string | number | ForgeSelectOption>,
): ForgeSelectOption[] {
  return options.map((opt) =>
    typeof opt === "object"
      ? opt
      : { value: String(opt), label: String(opt) },
  );
}

export function ForgeSelect({
  label,
  value,
  options,
  onChange,
  disabled = false,
  compact = false,
  className = "",
}: ForgeSelectProps) {
  const normalized = normalizeOptions(options);
  const currentValue = String(value);
  const selectedIndex = Math.max(
    0,
    normalized.findIndex((o) => o.value === currentValue),
  );
  const selectedOption =
    normalized[selectedIndex] ?? { value: currentValue, label: currentValue };

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(selectedIndex);
  const [coords, setCoords] = useState<MenuCoords | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listboxId = useId();
  const triggerId = useId();

  useEffect(() => {
    setActiveIndex(selectedIndex);
  }, [selectedIndex, open]);

  const updateCoords = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 6;
    const belowSpace = Math.max(0, window.innerHeight - rect.bottom - gap - 8);
    const aboveSpace = Math.max(0, rect.top - gap - 8);
    const estHeight = Math.min(264, normalized.length * 34 + 14);
    const above = belowSpace < estHeight && aboveSpace > belowSpace;
    const maxHeight = Math.max(
      110,
      Math.min(264, above ? aboveSpace : belowSpace),
    );
    const menuWidth = Math.max(rect.width, compact ? 76 : rect.width);
    const left = Math.max(
      8,
      Math.min(rect.left, window.innerWidth - menuWidth - 8),
    );
    const renderedHeight = Math.min(estHeight, maxHeight);
    const top = above
      ? Math.max(8, rect.top - gap - renderedHeight)
      : Math.min(window.innerHeight - renderedHeight - 8, rect.bottom + gap);

    setCoords({
      top,
      left,
      minWidth: menuWidth,
      maxHeight,
      above,
    });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updateCoords();
    const onRepos = () => updateCoords();
    window.addEventListener("resize", onRepos);
    window.addEventListener("scroll", onRepos, true);
    return () => {
      window.removeEventListener("resize", onRepos);
      window.removeEventListener("scroll", onRepos, true);
    };
  }, [open, normalized.length]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        triggerRef.current?.contains(target) ||
        listRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [open]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const activeEl = listRef.current?.children[activeIndex] as
      | HTMLElement
      | undefined;
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex]);

  function commitSelection(nextValue: string) {
    setOpen(false);
    if (nextValue !== currentValue) {
      onChange(nextValue);
    }
    triggerRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setActiveIndex((i) => (i + 1) % Math.max(1, normalized.length));
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setActiveIndex((i) =>
          i <= 0 ? Math.max(0, normalized.length - 1) : i - 1,
        );
      }
    } else if (e.key === "Home" && open) {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === "End" && open) {
      e.preventDefault();
      setActiveIndex(Math.max(0, normalized.length - 1));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else if (normalized[activeIndex]) {
        commitSelection(normalized[activeIndex].value);
      }
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === "Tab" && open) {
      setOpen(false);
    }
  }

  return (
    <div
      className={
        "forge-select" + (compact ? " forge-select-compact" : "") + (className ? " " + className : "")
      }
    >
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={
          open && activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined
        }
        data-value={currentValue}
        disabled={disabled}
        className="forge-select-trigger"
        onClick={() => !disabled && setOpen((v) => !v)}
        onKeyDown={handleKeyDown}
      >
        <span
          className="forge-select-value"
          style={
            selectedOption.fontFamily
              ? { fontFamily: selectedOption.fontFamily }
              : undefined
          }
        >
          {selectedOption.label}
        </span>
        <ChevronDown
          size={compact ? 13 : 14}
          aria-hidden="true"
          className={"forge-select-chevron" + (open ? " open" : "")}
        />
      </button>

      {open &&
        coords &&
        createPortal(
          <ul
            ref={listRef}
            id={listboxId}
            role="listbox"
            aria-label={label}
            className={
              "forge-select-popover" + (coords.above ? " above" : "")
            }
            style={{
              position: "fixed",
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              minWidth: `${coords.minWidth}px`,
              maxHeight: `${coords.maxHeight}px`,
            }}
          >
            {normalized.map((opt, idx) => {
              const isSelected = opt.value === currentValue;
              const isActive = idx === activeIndex;
              return (
                <li
                  key={opt.value}
                  id={`${listboxId}-opt-${idx}`}
                  role="option"
                  aria-selected={isSelected}
                  data-value={opt.value}
                  className={
                    "forge-select-option" +
                    (isSelected ? " selected" : "") +
                    (isActive ? " active" : "")
                  }
                  style={
                    opt.fontFamily ? { fontFamily: opt.fontFamily } : undefined
                  }
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    commitSelection(opt.value);
                  }}
                >
                  <span className="forge-select-opt-label">{opt.label}</span>
                  {isSelected && (
                    <Check
                      size={14}
                      aria-hidden="true"
                      className="forge-select-check"
                    />
                  )}
                </li>
              );
            })}
          </ul>,
          document.body,
        )}
    </div>
  );
}
