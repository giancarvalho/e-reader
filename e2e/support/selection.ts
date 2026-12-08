/**
 * Runs inside the chapter frame. The app's selection is not a real one (the system would draw its own handles and menu
 * over it), so it is read from the highlight the reader paints; a real selection (desktop mouse drag) is read as usual.
 */
export const selectedText = () => document.getSelection()?.toString()
  || [...(CSS.highlights?.get("reader-selection") ?? [])].map(range => range.toString()).join("");

/** Runs inside the chapter frame: the text the browser itself has selected, which the system draws handles for. */
export const nativeSelectedText = () => document.getSelection()?.toString() ?? "";
