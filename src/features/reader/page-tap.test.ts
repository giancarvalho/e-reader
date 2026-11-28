// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createPageTap } from "./page-tap";
import { applyTextSelection } from "./word-press";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function chapter() {
  const frame = document.createElement("iframe");
  document.body.append(frame);
  const doc = frame.contentDocument!;
  doc.body.innerHTML = "<p>Alpha beta gamma</p>";
  return doc;
}

function setup(selectionShown = false) {
  const options = {
    content: document.body, isCancelled: () => false, selectionShown: () => selectionShown,
    dismissSelection: vi.fn(), dismissAnnotation: () => false, toggleControls: vi.fn(), turn: vi.fn(),
  };
  const tap = createPageTap(options);
  const doc = chapter();
  doc.addEventListener("click", tap.readTap, true);
  return { options, doc };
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

const click = (doc: Document) => {
  doc.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 5 }));
  vi.runAllTimers();
};

it("ends the app's own selection on a tap, and turns nothing", () => {
  const { options, doc } = setup(true);
  select(doc, true);
  click(doc);
  expect(options.dismissSelection).toHaveBeenCalledOnce();
  expect(options.turn).not.toHaveBeenCalled();
  expect(options.toggleControls).not.toHaveBeenCalled();
});

it("keeps a mouse selection on desktop, whose drag also ends in a click", () => {
  const { options, doc } = setup(true);
  select(doc, false);
  click(doc);
  expect(options.dismissSelection).not.toHaveBeenCalled();
  expect(options.turn).not.toHaveBeenCalled();
});

it("does not touch anything when no text is selected", () => {
  const { options, doc } = setup(false);
  click(doc);
  expect(options.dismissSelection).not.toHaveBeenCalled();
});
