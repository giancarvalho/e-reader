import { useEffect, useEffectEvent } from "react";

/**
 * Runs `dismiss` once `delayMs` pass with nothing happening, for a panel that should leave by itself.
 * It only counts while `active`, so a panel that is being used (focused, covered by a sheet) stays.
 * A change of `restartKey` starts the count again, which is how a tap on the panel keeps it open.
 */
export function useAutoDismiss(active: boolean, delayMs: number, dismiss: () => void, restartKey?: unknown) {
  const leave = useEffectEvent(dismiss);
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(leave, delayMs);
    return () => window.clearTimeout(timer);
  }, [active, delayMs, restartKey]);
}

/** Whether the keyboard (or a screen reader) is on this control. A tap also focuses a button, but that must not hold a panel open. */
export function isKeyboardFocus(target: Element) {
  try {
    return target.matches(":focus-visible");
  } catch {
    return false;
  }
}
