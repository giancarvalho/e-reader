import { useEffect, useRef } from "react";
import { logGesture } from "@/lib/gesture-log";

/**
 * Traces an external page in the diagnostics log: when it was opened, each page loaded inside it and when it was
 * left. Another site's content cannot be read, so a second load is the only sign that the person tapped their way
 * out of a bad answer. Never logs the searched text or the address.
 */
export function useFrameLog(page: string, src: string, shown: boolean) {
  const trace = useRef({ start: 0, loads: 0 });
  useEffect(() => {
    if (!shown) return;
    const current = { start: Date.now(), loads: 0 };
    trace.current = current;
    logGesture("web-frame-open", { page });
    return () => logGesture("web-frame-close", { page, loads: current.loads, ms: Date.now() - current.start });
  }, [page, src, shown]);
  return (frame: HTMLIFrameElement) => {
    logGesture("web-frame-load", {
      page, load: ++trace.current.loads, ms: Date.now() - trace.current.start,
      width: frame.clientWidth, height: frame.clientHeight, sheetOpen: frame.closest("dialog")?.open,
    });
  };
}
