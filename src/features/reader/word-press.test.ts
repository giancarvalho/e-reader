// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { holdMs } from "./page-gestures";
import { appOwnsSelection, applyTextSelection, bindWordPress, pressSlopPx, selectingText } from "./word-press";
import { readerStyles } from "./reader-styles";

function chapter() {
  const doc = document.implementation.createHTMLDocument("c");
  doc.body.innerHTML = "<p>Alpha beta</p>";
  return doc;
}

describe("native touch selection", () => {
  it("marks the chapter selectable only while the app owns a selection", () => {
    vi.useFakeTimers();
    const doc = chapter();
    const control = new AbortController();
    bindWordPress(doc, control.signal, () => {});
    const text = doc.querySelector("p")!.firstChild!;
    const range = doc.createRange();
    range.setStart(text, 0);
    range.setEnd(text, 5);

    applyTextSelection(doc, range);
    expect(doc.documentElement.hasAttribute("data-reader-selectable")).toBe(true);

    doc.getSelection()?.removeAllRanges();
    doc.dispatchEvent(new Event("selectionchange"));
    expect(doc.documentElement.hasAttribute("data-reader-selectable")).toBe(true);
    vi.advanceTimersByTime(200);
    expect(doc.documentElement.hasAttribute("data-reader-selectable")).toBe(false);
    control.abort();
    vi.useRealTimers();
  });

  it("blocks browser selection on touch screens unless the app selected", () => {
    const css = readerStyles({ theme: "day", size: 18, font: "serif", ink: "#000000", background: "#ffffff" } as never);
    expect(css).toMatch(/pointer: coarse[\s\S]*html:not\(\[data-reader-selectable\]\)[\s\S]*user-select: none/);
  });

  it("paints the app's selection with a highlight instead of a real one", () => {
    const css = readerStyles({ theme: "day", size: 18, font: "serif", ink: "#000000", background: "#ffffff" } as never);
    expect(css).toContain("::highlight(reader-selection)");
  });
});

describe("long press on a touch screen", () => {
  type Box = { left: number; right: number; top: number; bottom: number };
  const word: Box = { left: 10, right: 50, top: 10, bottom: 30 };

  function touch(doc: Document, type: string, x: number, y: number) {
    const point = { identifier: 1, clientX: x, clientY: y };
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperties(event, {
      touches: { value: type === "touchend" ? [] : [point] }, changedTouches: { value: [point] },
    });
    doc.dispatchEvent(event);
  }

  function setup(onRelease: () => void = () => {}) {
    vi.useFakeTimers();
    // The page's own document: a detached one has no window, hence no Selection.
    const doc = document;
    doc.body.innerHTML = "<p>Alpha beta</p>";
    const text = doc.querySelector("p")!.firstChild!;
    // jsdom has no layout: the caret always lands inside "Alpha" and its box is `word`.
    doc.caretRangeFromPoint = () => {
      const caret = doc.createRange();
      caret.setStart(text, 2);
      return caret;
    };
    Object.defineProperty(Range.prototype, "getClientRects", { configurable: true, value: () => [word] });
    const control = new AbortController();
    bindWordPress(doc, control.signal, onRelease);
    return { doc, control };
  }

  function teardown(control: AbortController) {
    control.abort();
    document.getSelection()?.removeAllRanges();
    delete (Range.prototype as { getClientRects?: unknown }).getClientRects;
    vi.useRealTimers();
  }

  it("selects the word after the hold time", () => {
    const { doc, control } = setup();
    touch(doc, "touchstart", 30, 20);
    vi.advanceTimersByTime(holdMs - 1);
    expect(doc.getSelection()?.toString()).toBe("");
    vi.advanceTimersByTime(1);
    expect(doc.getSelection()?.toString()).toBe("Alpha");
    teardown(control);
  });

  it("selects the nearest word when the finger lands just beside it", () => {
    const { doc, control } = setup();
    touch(doc, "touchstart", 50 + pressSlopPx - 1, 20);
    vi.advanceTimersByTime(holdMs);
    expect(doc.getSelection()?.toString()).toBe("Alpha");
    teardown(control);
  });

  it("ignores a press farther than the slop from any word", () => {
    const { doc, control } = setup();
    touch(doc, "touchstart", 50 + pressSlopPx + 5, 20);
    vi.advanceTimersByTime(holdMs * 2);
    expect(doc.getSelection()?.toString()).toBe("");
    teardown(control);
  });

  it("cancels the mouse events iOS sends after a hold, so the selection survives", () => {
    const { doc, control } = setup();
    touch(doc, "touchstart", 30, 20);
    vi.advanceTimersByTime(holdMs);
    touch(doc, "touchend", 30, 20);
    for (const type of ["mousedown", "mouseup"]) {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true });
      doc.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    }
    teardown(control);
  });

  it("keeps the selection when Android cancels the touch right after the hold", () => {
    const onRelease = vi.fn();
    const { doc, control } = setup(onRelease);
    touch(doc, "touchstart", 30, 20);
    vi.advanceTimersByTime(holdMs);
    expect(doc.getSelection()?.toString()).toBe("Alpha");
    doc.dispatchEvent(new Event("touchcancel", { bubbles: true, cancelable: true }));
    expect(doc.getSelection()?.toString()).toBe("Alpha");
    expect(doc.documentElement.hasAttribute("data-reader-word-press")).toBe(false);
    expect(onRelease).toHaveBeenCalledOnce();
    teardown(control);
  });

  it("ignores a cancelled touch that never reached the hold", () => {
    const onRelease = vi.fn();
    const { doc, control } = setup(onRelease);
    touch(doc, "touchstart", 30, 20);
    vi.advanceTimersByTime(holdMs - 100);
    doc.dispatchEvent(new Event("touchcancel", { bubbles: true, cancelable: true }));
    vi.advanceTimersByTime(holdMs);
    expect(doc.getSelection()?.toString()).toBe("");
    expect(onRelease).not.toHaveBeenCalled();
    teardown(control);
  });

  it("cancels the context menu and the text drag the system starts after a hold", () => {
    const { doc, control } = setup();
    touch(doc, "touchstart", 30, 20);
    vi.advanceTimersByTime(holdMs);
    doc.dispatchEvent(new Event("touchcancel", { bubbles: true, cancelable: true }));
    for (const type of ["contextmenu", "dragstart"]) {
      const event = new Event(type, { bubbles: true, cancelable: true });
      doc.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    }
    teardown(control);
  });

  it("leaves the mouse events of an ordinary tap alone", () => {
    const { doc, control } = setup();
    touch(doc, "touchstart", 30, 20);
    vi.advanceTimersByTime(80);
    touch(doc, "touchend", 30, 20);
    const event = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    doc.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    teardown(control);
  });
});

/** A chapter inside an iframe, which (unlike a detached document) has a window and so a selection. */
function framedChapter() {
  const frame = document.createElement("iframe");
  document.body.append(frame);
  const doc = frame.contentDocument!;
  doc.body.innerHTML = "<p>Alpha beta</p>";
  return doc;
}

function select(doc: Document, owned: boolean) {
  const text = doc.querySelector("p")!.firstChild!;
  const range = doc.createRange();
  range.setStart(text, 0);
  range.setEnd(text, 5);
  if (owned) applyTextSelection(doc, range);
  else {
    doc.getSelection()?.removeAllRanges();
    doc.getSelection()?.addRange(range);
  }
}

describe("selecting text owns the input", () => {
  it("is not selecting when nothing is selected, even on a chapter the app selected in before", () => {
    const doc = framedChapter();
    expect(selectingText(doc)).toBe(false);
    select(doc, true);
    doc.getSelection()?.removeAllRanges();
    expect(selectingText(doc)).toBe(false);
  });

  it("is selecting while a hold turns into a selection and while a handle is dragged", () => {
    const doc = framedChapter();
    doc.documentElement.dataset.readerWordPress = "pending";
    expect(selectingText(doc)).toBe(false);
    doc.documentElement.dataset.readerWordPress = "selecting";
    expect(selectingText(doc)).toBe(true);
    doc.documentElement.removeAttribute("data-reader-word-press");
    expect(selectingText(doc)).toBe(false);
    doc.documentElement.setAttribute("data-reader-range-adjusting", "");
    expect(selectingText(doc)).toBe(true);
    doc.documentElement.removeAttribute("data-reader-range-adjusting");
    expect(selectingText(doc)).toBe(false);
  });

  it("is selecting while the app's selection is open, and stops the moment it collapses", () => {
    const doc = framedChapter();
    select(doc, true);
    expect(appOwnsSelection(doc)).toBe(true);
    expect(selectingText(doc)).toBe(true);
    doc.getSelection()?.removeAllRanges();
    expect(selectingText(doc)).toBe(false);
  });

  it("leaves a mouse selection on desktop alone", () => {
    const doc = framedChapter();
    select(doc, false);
    expect(appOwnsSelection(doc)).toBe(false);
    expect(selectingText(doc)).toBe(false);
  });
});
