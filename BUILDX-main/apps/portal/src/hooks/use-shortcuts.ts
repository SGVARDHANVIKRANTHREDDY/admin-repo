"use client";

import * as React from "react";

type Handler = (e: KeyboardEvent) => void;

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/**
 * Keyboard shortcuts with support for single keys ("?"), modifiers ("mod+k")
 * and two-key sequences ("g p"). Ignored while typing in inputs.
 */
export function useShortcuts(map: Record<string, Handler>) {
  const ref = React.useRef(map);
  React.useEffect(() => {
    ref.current = map;
  }, [map]);

  React.useEffect(() => {
    let pending: string | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && ref.current[`mod+${key}`]) {
        e.preventDefault();
        ref.current[`mod+${key}`]?.(e);
        return;
      }
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;

      if (pending) {
        const seq = `${pending} ${key}`;
        pending = null;
        clearTimeout(timer);
        if (ref.current[seq]) {
          e.preventDefault();
          ref.current[seq]?.(e);
        }
        return;
      }
      if (Object.keys(ref.current).some((k) => k.startsWith(`${key} `))) {
        pending = key;
        timer = setTimeout(() => (pending = null), 1000);
        return;
      }
      const single = ref.current[e.key] ?? ref.current[key];
      if (single) {
        e.preventDefault();
        single(e);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(timer);
    };
  }, []);
}
