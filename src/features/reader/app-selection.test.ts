// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { applyTextSelection, appOwnsSelection, selectingText } from "./word-press";
import { clearOwnSelection, ownSelection, rangeText, selectedRange } from "./app-selection";

type Registry = Map<string, unknown>;
const globals = window as unknown as { CSS?: { highlights?: Registry }; Highlight?: unknown };

function withHighlights() {
  const highlights: Registry = new Map();
  globals.CSS = { highlights };
  globals.Highlight = class { ranges: Range[]; constructor(...ranges: Range[]) { this.ranges = ranges; } };
  return highlights;
}

function wordRange() {
  document.body.innerHTML = "<p>Alpha beta</p>";
  const text = document.querySelector("p")!.firstChild!;
  const range = document.createRange();
  range.setStart(text, 0);
  range.setEnd(text, 5);
  return range;
}

afterEach(() => {
  clearOwnSelection(document);
  document.documentElement.removeAttribute("data-reader-selectable");
  document.getSelection()?.removeAllRanges();
  delete globals.CSS;
  delete globals.Highlight;
});

describe("the app's own selection", () => {
  it("paints the range and leaves the browser without any selection", () => {
    const highlights = withHighlights();
    applyTextSelection(document, wordRange());
    expect(highlights.has("reader-selection")).toBe(true);
    expect(document.getSelection()?.rangeCount).toBe(0);
    expect(selectedRange(document)?.toString()).toBe("Alpha");
    expect(appOwnsSelection(document)).toBe(true);
    expect(selectingText(document)).toBe(true);
    expect(document.documentElement.hasAttribute("data-reader-selectable")).toBe(false);
  });

  it("replaces the range when a handle moves it and forgets it when cleared", () => {
    const highlights = withHighlights();
    const range = wordRange();
    applyTextSelection(document, range);
    range.setEnd(range.endContainer, 10);
    applyTextSelection(document, range);
    expect(ownSelection(document)?.toString()).toBe("Alpha beta");
    clearOwnSelection(document);
    expect(highlights.has("reader-selection")).toBe(false);
    expect(selectedRange(document)).toBeUndefined();
    expect(selectingText(document)).toBe(false);
  });

  it("uses the real selection where the browser cannot paint a highlight", () => {
    applyTextSelection(document, wordRange());
    expect(document.getSelection()?.toString()).toBe("Alpha");
    expect(ownSelection(document)).toBeUndefined();
    expect(selectedRange(document)?.toString()).toBe("Alpha");
  });

  it("still reads a real selection, such as a mouse drag on desktop", () => {
    withHighlights();
    const range = wordRange();
    document.getSelection()?.addRange(range);
    expect(selectedRange(document)?.toString()).toBe("Alpha");
    expect(appOwnsSelection(document)).toBe(false);
  });
});

describe("rangeText", () => {
  it("breaks the line between paragraphs and keeps the rest of the text as it is", () => {
    document.body.innerHTML = "<p>Um capítulo</p><p>Outra parte</p>";
    const [first, second] = Array.from(document.querySelectorAll("p"), item => item.firstChild!);
    const range = document.createRange();
    range.setStart(first, 3);
    range.setEnd(second, 5);
    expect(rangeText(range)).toBe("capítulo\nOutra");
  });

  it("reads a range inside one text node", () => {
    expect(rangeText(wordRange())).toBe("Alpha");
  });
});
