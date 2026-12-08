// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/books/local", () => ({
  readLocalShelf: () => new Promise(() => undefined),
  readLocalBook: vi.fn(), readReaderState: vi.fn(), rememberOpenedBook: vi.fn(),
  saveReaderPreferences: vi.fn(), saveReadingPosition: vi.fn(), applyReaderSync: vi.fn(),
}));
vi.mock("./ReadingWorkspace", () => ({ ReadingWorkspace: () => null }));

import { ReaderPage } from "./ReaderPage";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("ReaderPage while the book opens", () => {
  it("says it is opening instead of showing only the link", () => {
    render(<ReaderPage />);
    expect(screen.getByText("Abrindo o livro…")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull();
  });

  it("offers a way out when it takes too long", () => {
    render(<ReaderPage />);
    act(() => { vi.advanceTimersByTime(8_100); });
    expect(screen.getByText(/demorando/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeTruthy();
  });
});
