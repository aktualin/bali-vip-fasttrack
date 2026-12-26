"use client";

// App-level searchable dropdown for every page's select fields.
//
// Form-data contract (CLAUDE.md): a real native <select name form> stays in
// the DOM (visually hidden) and holds the value, so `<form action={server
// action}>` and GET search forms serialize it exactly like the old
// ui/NativeSelect. The visible trigger + panel are client widgets only.
//
// Clipping contract: the panel is portaled to <body> and fixed-positioned
// from the trigger's rect (flips up near the viewport bottom, clamped
// horizontally), so no ancestor overflow:hidden/clip or sticky container can
// cut it off. The list scrolls internally; a search box filters options.

import * as React from "react";
import { createPortal } from "react-dom";
import { CheckIcon, ChevronDownIcon, SearchIcon } from "lucide-react";
import { cn } from "cn";

export interface SearchableSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SearchableSelectProps {
  options: SearchableSelectOption[];
  /** Native select identity for form submission. */
  name?: string;
  form?: string;
  /** Controlled mode: parent owns the value. */
  value?: string;
  onChange?: (value: string) => void;
  /** Uncontrolled mode: component owns the value, follows prop changes. */
  defaultValue?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  ariaLabel?: string;
  /** Wrapper sizing, same role as the old NativeSelect className. */
  className?: string;
  /** Extra classes for the visible trigger (e.g. h-9). */
  triggerClassName?: string;
  disabled?: boolean;
}

const PANEL_MARGIN = 8;
const MIN_PANEL_WIDTH = 224;
const MAX_PANEL_HEIGHT = 320;
const REQUIRED_GAP = 288; // prefer "below" unless less than this fits

export function SearchableSelect({
  options,
  name,
  form,
  value,
  onChange,
  defaultValue,
  placeholder = "Select…",
  searchPlaceholder = "Search…",
  ariaLabel,
  className,
  triggerClassName,
  disabled = false,
}: SearchableSelectProps) {
  const controlled = value !== undefined;
  const fallback = options.find((option) => !option.disabled)?.value ?? "";
  const [internal, setInternal] = React.useState(initialSelected());
  // React's documented "adjust state on prop change" render pass — keeps the
  // uncontrolled value following server re-renders (e.g. GET filter reloads).
  const [lastDefault, setLastDefault] = React.useState(defaultValue);
  if (!controlled && defaultValue !== lastDefault) {
    setLastDefault(defaultValue);
    setInternal(initialSelected());
  }

  function initialSelected() {
    return value ?? defaultValue ?? fallback;
  }
  const wanted = controlled ? (value ?? "") : internal;
  const selected = options.some((o) => o.value === wanted) ? wanted : fallback;
  const current = options.find((o) => o.value === selected);

  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const [panelStyle, setPanelStyle] = React.useState<React.CSSProperties>({});
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLUListElement>(null);
  const listId = React.useId();

  const visible = query
    ? options.filter((option) =>
        option.label.toLowerCase().includes(query.toLowerCase()),
      )
    : options;

  function place() {
    const trigger = buttonRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom;
    const above = rect.top;
    const width = Math.max(rect.width, MIN_PANEL_WIDTH);
    const left = Math.min(
      Math.max(rect.left, PANEL_MARGIN),
      Math.max(PANEL_MARGIN, window.innerWidth - width - PANEL_MARGIN),
    );
    const flip = below < REQUIRED_GAP && above > below;
    setPanelStyle({
      position: "fixed",
      left,
      width,
      ...(flip
        ? {
            bottom: window.innerHeight - rect.top + 4,
            maxHeight: Math.min(MAX_PANEL_HEIGHT, above - PANEL_MARGIN),
          }
        : {
            top: rect.bottom + 4,
            maxHeight: Math.min(MAX_PANEL_HEIGHT, below - PANEL_MARGIN),
          }),
    });
  }

  function openPanel() {
    if (disabled) return;
    setQuery("");
    setActive(current ? Math.max(0, visible.indexOf(current)) : 0);
    place();
    setOpen(true);
  }
  function closePanel(refocus = true) {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  }

  function commit(next: string) {
    const option = options.find((o) => o.value === next);
    if (!option || option.disabled) return;
    if (!controlled) setInternal(next);
    onChange?.(next);
    closePanel();
  }

  // While open, keep the fixed panel glued to the trigger. Listeners are
  // registered/cleaned by the effect; they only setState from events.
  React.useEffect(() => {
    if (!open) return;
    const reposition = () => place();
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    const dismiss = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        buttonRef.current?.contains(target) ||
        (target instanceof HTMLElement &&
          target.closest(`[data-panel-id="${listId}"]`))
      )
        return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => {
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
      document.removeEventListener("pointerdown", dismiss);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function moveActive(step: number) {
    if (visible.length === 0) return;
    let next = active + step;
    while (visible[next]?.disabled) next += step > 0 ? 1 : -1;
    next = (next + visible.length) % visible.length;
    if (visible[next]?.disabled) return;
    setActive(next);
  }
  function onSearchKey(event: React.KeyboardEvent) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveActive(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveActive(-1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const option = visible[active];
      if (option) commit(option.value);
    } else if (event.key === "Escape") {
      event.preventDefault();
      closePanel();
    } else if (event.key === "Tab") {
      closePanel(false);
    }
  }

  return (
    <div className={cn("relative", className)} data-slot="searchable-select">
      {/* The real form control. Hidden from view; the visible widget syncs it
          so server actions and GET forms serialize `name` unchanged. */}
      <select
        name={name}
        form={form}
        value={selected}
        onChange={(event) => commit(event.target.value)}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden="true"
        // Label activation must never park keyboard focus on the hidden
        // control (type-ahead would open an invisible OS dropdown).
        onFocus={() => buttonRef.current?.focus({ preventScroll: true })}
        className="pointer-events-none absolute size-px overflow-hidden opacity-0"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>

      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => (open ? closePanel() : openPanel())}
        onKeyDown={(event) => {
          if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            openPanel();
          }
        }}
        className={cn(
          "flex h-8 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-input bg-transparent px-2.5 py-1 text-left text-sm outline-none transition-colors select-none",
          "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
          "dark:bg-input/30",
          open && "border-ring ring-3 ring-ring/50",
          triggerClassName,
        )}
      >
        <span className="truncate">{current?.label ?? placeholder}</span>
        <ChevronDownIcon
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
      </button>

      {open &&
        createPortal(
          <div
            data-panel-id={listId}
            style={panelStyle}
            className="z-[60] flex flex-col overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10"
          >
            <div className="flex items-center gap-2 border-b px-2.5 text-muted-foreground">
              <SearchIcon className="size-3.5 shrink-0" aria-hidden />
              <input
                ref={(el) => {
                  searchRef.current = el;
                  el?.focus();
                }}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActive(0);
                }}
                onKeyDown={onSearchKey}
                placeholder={searchPlaceholder}
                aria-label={`Search ${ariaLabel ?? "options"}`}
                className="h-9 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
              />
            </div>
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              aria-label={ariaLabel}
              className="min-h-0 flex-1 overflow-y-auto p-1"
            >
              {visible.map((option, index) => (
                <li
                  key={option.value}
                  role="option"
                  aria-selected={option.value === selected}
                  aria-disabled={option.disabled || undefined}
                  ref={(el) => {
                    if (el && index === active)
                      el.scrollIntoView({ block: "nearest" });
                  }}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => !option.disabled && setActive(index)}
                  onClick={() => commit(option.value)}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm outline-none select-none",
                    index === active && "bg-accent text-accent-foreground",
                    option.value === selected && "font-medium",
                    option.disabled &&
                      "pointer-events-none opacity-50 select-auto",
                  )}
                >
                  <span className="truncate">{option.label}</span>
                  {option.value === selected && (
                    <CheckIcon className="size-4 shrink-0" aria-hidden />
                  )}
                </li>
              ))}
              {visible.length === 0 && (
                <li className="px-2.5 py-6 text-center text-xs text-muted-foreground">
                  No matches for “{query}”
                </li>
              )}
            </ul>
          </div>,
          document.body,
        )}
    </div>
  );
}
