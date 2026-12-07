// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { chapterPages, formatPageStatus, otherPageStatusMode, readPageStatusMode, savePageStatusMode } from "./page-status";

const paged = (page: number, pages: number) => ({ scrolled: false, page, pages });

describe("chapterPages", () => {
  it("ignores the padding pages around the text", () => {
    expect(chapterPages(paged(1, 12))).toEqual({ current: 1, total: 10 });
    expect(chapterPages(paged(10, 12))).toEqual({ current: 10, total: 10 });
    expect(chapterPages(paged(0, 12))).toEqual({ current: 1, total: 10 });
    expect(chapterPages(paged(11, 12))).toEqual({ current: 10, total: 10 });
  });

  it("has nothing to show without text pages", () => {
    expect(chapterPages(paged(1, 2))).toBeUndefined();
    expect(chapterPages(paged(Number.NaN, 12))).toBeUndefined();
    expect(chapterPages({ scrolled: true, page: 3, pages: 12 })).toBeUndefined();
  });
});

describe("formatPageStatus", () => {
  it("counts the pages left in the chapter", () => {
    expect(formatPageStatus("remaining", { current: 3, total: 10 })).toBe("7 páginas restantes");
    expect(formatPageStatus("remaining", { current: 9, total: 10 })).toBe("1 página restante");
    expect(formatPageStatus("remaining", { current: 10, total: 10 })).toBe("Última página do capítulo");
  });

  it("shows the page number on request", () => {
    expect(formatPageStatus("page", { current: 3, total: 10 })).toBe("Página 3 de 10");
  });
});

describe("mode preference", () => {
  beforeEach(() => localStorage.clear());

  it("defaults to pages left and remembers the choice on this device", () => {
    expect(readPageStatusMode()).toBe("remaining");
    savePageStatusMode(otherPageStatusMode("remaining"));
    expect(readPageStatusMode()).toBe("page");
  });
});
