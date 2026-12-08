/**
 * An update reloads the page, so it only runs when nothing the person is doing would be lost:
 * no open panel (notes, definitions, table of contents), no text field with focus and no selection.
 * Reading position and preferences are saved on the spot, so a plain reader screen is safe.
 */
export function isSafeToUpdate(doc: Document = document): boolean {
  if (doc.querySelector("dialog[open]")) return false;
  const active = doc.activeElement;
  if (active instanceof HTMLElement && (active.isContentEditable || active.matches("input, textarea, select"))) return false;
  const selection = doc.getSelection();
  if (selection && !selection.isCollapsed) return false;
  return true;
}
