/**
 * The app's own text selection. On iPhone a real DOM selection makes the system draw its own handles, magnifier and
 * Copy/Search menu above the page, where they cover the app's menu and handles and block highlighting. So the chapter
 * never gets a real selection: the selected `Range` lives here and is painted with the CSS Custom Highlight API,
 * which the system does not treat as a selection.
 * Browsers without that API (iOS before 17.2) keep using the real selection, see `applyTextSelection`.
 */
const highlightName = "reader-selection";
const ranges = new WeakMap<Document, Range>();

type HighlightWindow = Window & {
  CSS?: { highlights?: Map<string, unknown> };
  Highlight?: new (...ranges: Range[]) => unknown;
};

function highlightApi(doc: Document) {
  const view = doc.defaultView as HighlightWindow | null;
  const highlights = view?.CSS?.highlights;
  const Highlight = view?.Highlight;
  return highlights && Highlight ? { highlights, Highlight } : undefined;
}

/** Selects `range` without a real selection. False when the browser cannot paint it, so the caller falls back. */
export function setOwnSelection(doc: Document, range: Range) {
  const api = highlightApi(doc);
  if (!api) return false;
  ranges.set(doc, range);
  api.highlights.set(highlightName, new api.Highlight(range));
  return true;
}

/** The app's selection in this chapter, when it has one with text in it. */
export function ownSelection(doc: Document) {
  const range = ranges.get(doc);
  return range && !range.collapsed ? range : undefined;
}

export function clearOwnSelection(doc: Document) {
  ranges.delete(doc);
  highlightApi(doc)?.highlights.delete(highlightName);
}

/** What is selected in the chapter: the app's selection, or else a real one (a mouse drag on desktop). */
export function selectedRange(doc: Document) {
  const own = ownSelection(doc);
  if (own) return own;
  const selection = doc.getSelection();
  return selection && !selection.isCollapsed && selection.rangeCount ? selection.getRangeAt(0) : undefined;
}

const blocks = "p, div, li, blockquote, pre, h1, h2, h3, h4, h5, h6, td, th, dt, dd, figcaption, section, article";

/**
 * The text of a range, with a line break between blocks the way a real selection reads it
 * (`Range.toString` runs "capítulo" and "Outra" together when they sit in two paragraphs).
 */
export function rangeText(range: Range) {
  const root = range.commonAncestorContainer;
  if (root.nodeType === Node.TEXT_NODE) return (root.textContent ?? "").slice(range.startOffset, range.endOffset);
  const doc = root.ownerDocument ?? (root as Document);
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let text = "";
  let block: Element | null | undefined;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!range.intersectsNode(node)) continue;
    const value = node.textContent ?? "";
    const piece = value.slice(node === range.startContainer ? range.startOffset : 0, node === range.endContainer ? range.endOffset : value.length);
    if (!piece) continue;
    const current = node.parentElement?.closest(blocks);
    if (text && block !== current) text += "\n";
    block = current;
    text += piece;
  }
  return text;
}
