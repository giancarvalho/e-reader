// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import type { ShelfBook } from "@/lib/books/local";

const actions = vi.hoisted(() => ({
  deleteBook: vi.fn(async () => true), editShelf: vi.fn(async () => true), getBookDownload: vi.fn(async () => null),
}));
vi.mock("./actions", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

import { ShelfClient } from "./ShelfClient";

beforeAll(() => {
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const book = (id: string, title: string, is_current: boolean): ShelfBook => ({
  id, group_id: "g", title, author: null, language: null, cover_path: null, position: 0, is_current,
});
const snapshot = { userId: "u", books: [book("a".repeat(64), "Primeiro", true), book("b".repeat(64), "Segundo", false)] };

it("lets an organizer delete a book after confirming, and keeps it when they cancel", async () => {
  render(<ShelfClient snapshot={snapshot} organizer groupId="g" />);
  await userEvent.click(screen.getByRole("button", { name: "Organizar livros" }));

  await userEvent.click(screen.getAllByRole("button", { name: "Excluir livro" })[0]);
  expect(screen.getByText(/Excluir este livro para todo o grupo/)).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(actions.deleteBook).not.toHaveBeenCalled();
  expect(screen.getAllByRole("button", { name: "Excluir livro" })).toHaveLength(2);

  await userEvent.click(screen.getAllByRole("button", { name: "Excluir livro" })[0]);
  await userEvent.click(screen.getByRole("button", { name: "Excluir" }));
  await waitFor(() => expect(actions.deleteBook).toHaveBeenCalledWith("a".repeat(64)));
});

it("says so when the book could not be deleted", async () => {
  actions.deleteBook.mockResolvedValueOnce(false);
  render(<ShelfClient snapshot={snapshot} organizer groupId="g" />);
  await userEvent.click(screen.getByRole("button", { name: "Organizar livros" }));
  await userEvent.click(screen.getAllByRole("button", { name: "Excluir livro" })[0]);
  await userEvent.click(screen.getByRole("button", { name: "Excluir" }));
  expect(await screen.findByText("Não foi possível excluir o livro. Tente novamente.")).toBeTruthy();
});

it("offers no way to delete books to someone who is not an organizer", () => {
  render(<ShelfClient snapshot={snapshot} groupId="g" />);
  expect(screen.queryByRole("button", { name: "Organizar livros" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Excluir livro" })).toBeNull();
});
