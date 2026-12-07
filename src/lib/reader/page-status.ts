import { messages } from "@/lib/messages/pt-br";

/** The footer's left status: pages left in the chapter (the default) or "page X of Y". */
export type PageStatusMode = "remaining" | "page";

/** Where the reader is inside the current chapter. `total` counts only text pages. */
export type ChapterPages = { current: number; total: number };

const preferenceKey = "reader-page-status";

export function readPageStatusMode(): PageStatusMode {
  try {
    return localStorage.getItem(preferenceKey) === "page" ? "page" : "remaining";
  } catch {
    return "remaining";
  }
}

export function savePageStatusMode(mode: PageStatusMode) {
  try {
    localStorage.setItem(preferenceKey, mode);
  } catch {
    // The choice still applies until the page closes.
  }
}

/** The paginator's page numbers (page 0 and the last one are padding around the text) as a position in the chapter. */
export function chapterPages({ scrolled, page, pages }: { scrolled: boolean; page: number; pages: number }): ChapterPages | undefined {
  const total = pages - 2;
  if (scrolled || !Number.isFinite(page) || !Number.isFinite(total) || total < 1) return undefined;
  return { current: Math.min(Math.max(Math.round(page), 1), total), total };
}

export function formatPageStatus(mode: PageStatusMode, { current, total }: ChapterPages) {
  const { pageStatus } = messages.reader;
  if (mode === "page") return `${pageStatus.page} ${current} ${pageStatus.of} ${total}`;
  const left = total - current;
  if (left === 0) return pageStatus.lastPage;
  return left === 1 ? pageStatus.oneLeft : `${left} ${pageStatus.manyLeft}`;
}

export function otherPageStatusMode(mode: PageStatusMode): PageStatusMode {
  return mode === "remaining" ? "page" : "remaining";
}
