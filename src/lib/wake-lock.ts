import { useSyncExternalStore } from "react";

/**
 * Keeps the screen on while the reader is open (Screen Wake Lock API).
 * iPhone supports it from iOS 16.4, and in an installed app from iOS 18.4; Chrome on Android from 84.
 * The browser may still refuse (battery saver) and always releases the lock when the page is hidden.
 */
const preferenceKey = "reader-keep-awake";
const listeners = new Set<() => void>();

export function wakeLockSupported() {
  return typeof navigator !== "undefined" && "wakeLock" in navigator;
}

/** On unless the person turned it off on this device. */
export function readKeepAwakePreference() {
  try {
    return localStorage.getItem(preferenceKey) !== "off";
  } catch {
    return true;
  }
}

let chosen: boolean | undefined;

export function saveKeepAwakePreference(on: boolean) {
  chosen = on;
  try {
    localStorage.setItem(preferenceKey, on ? "on" : "off");
  } catch {
    // The choice still applies until the page closes.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useKeepAwakePreference() {
  const keepAwake = useSyncExternalStore(subscribe, () => chosen ?? readKeepAwakePreference(), () => true);
  return [keepAwake, saveKeepAwakePreference] as const;
}

/** Holds the lock until the returned function runs, asking again whenever the browser took it away. */
export function keepScreenAwake() {
  if (!wakeLockSupported()) return () => undefined;
  let lock: WakeLockSentinel | undefined;
  let asking = false;
  let stopped = false;

  async function acquire() {
    if (stopped || lock || asking || document.visibilityState !== "visible") return;
    asking = true;
    try {
      const next = await navigator.wakeLock.request("screen");
      if (stopped) {
        void next.release().catch(() => undefined);
        return;
      }
      lock = next;
      next.addEventListener("release", () => { if (lock === next) lock = undefined; });
    } catch {
      // Refused (battery saver, no permission): the next tap or return to the page asks again.
    } finally {
      asking = false;
    }
  }

  const retry = () => void acquire();
  const events = ["visibilitychange", "pointerup", "focus"] as const;
  for (const type of events) document.addEventListener(type, retry);
  void acquire();
  return () => {
    stopped = true;
    for (const type of events) document.removeEventListener(type, retry);
    void lock?.release().catch(() => undefined);
    lock = undefined;
  };
}
