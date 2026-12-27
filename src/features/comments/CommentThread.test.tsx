// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import type { Annotation } from "@/lib/sync/annotations";
import { CommentThread } from "./CommentThread";
import type { Comment } from "./types";

vi.mock("@/features/annotations", () => ({ getNoteAuthor: vi.fn(async () => null) }));

beforeAll(() => {
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});
afterEach(cleanup);

const noReactions = { rows: [], save: async () => true };
const identity = { user: "me", group: "g", hash: "b" };
const annotation: Annotation = {
  id: "a", group_id: "g", book_id: "b", author_id: "other", cfi: "c", color: "amber",
  quote_text: "texto", note: null, name: "Ana Lima", avatar: null, deleted_at: null,
};

function open(row: Annotation, edit?: () => void) {
  render(<CommentThread identity={identity} annotation={row} rows={[]} save={async () => true} reactions={noReactions} close={() => undefined} edit={edit} />);
}

it("says who highlighted a passage that has no note", () => {
  open(annotation);
  expect(screen.getByText("Grifado por")).toBeTruthy();
  expect(screen.getByText("Ana Lima")).toBeTruthy();
});

it("shows the author of a highlight with a note without the label", () => {
  open({ ...annotation, note: "Minha nota" });
  expect(screen.queryByText("Grifado por")).toBeNull();
  expect(screen.getByText("Ana Lima")).toBeTruthy();
});

it("always says Você for your own highlight, even when the server sent a name", () => {
  open({ ...annotation, author_id: "me", name: "Gian Carvalho" });
  expect(screen.getByText("Você")).toBeTruthy();
  expect(screen.queryByText("Gian Carvalho")).toBeNull();
});

it("opens the highlight editor with one tap on the pencil, with no menu in between", async () => {
  const edit = vi.fn();
  open({ ...annotation, author_id: "me" }, edit);
  expect(screen.queryByRole("button", { name: "Opções do grifo" })).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Editar grifo" }));
  expect(edit).toHaveBeenCalledOnce();
});

it("offers no pencil on someone else's highlight", () => {
  open(annotation);
  expect(screen.queryByRole("button", { name: "Editar grifo" })).toBeNull();
});

const reply = (id: string, author: string, text: string): Comment => ({
  id, annotation_id: "a", group_id: "g", book_id: "b", author_id: author, text,
  created_at: `2026-01-01T00:00:0${id}Z`, deleted_at: null,
});

function thread(save = vi.fn<(row: Comment) => Promise<boolean>>(async () => true), close = vi.fn()) {
  const rows = [reply("1", "me", "Primeira"), reply("2", "other", "De outra pessoa")];
  render(<CommentThread identity={identity} annotation={annotation} rows={rows} save={save} reactions={noReactions} close={close} />);
  return { save, close };
}

it("edits only your own replies", () => {
  thread();
  expect(screen.getAllByRole("button", { name: "Editar comentário" })).toHaveLength(1);
  expect(screen.getAllByRole("button", { name: "Apagar comentário" })).toHaveLength(1);
});

it("saves the edited text on the same reply, keeping its id and author", async () => {
  const { save } = thread();
  await userEvent.click(screen.getByRole("button", { name: "Editar comentário" }));
  const field = screen.getByRole("textbox", { name: "Editar resposta" });
  expect((field as HTMLTextAreaElement).value).toBe("Primeira");
  await userEvent.clear(field);
  await userEvent.type(field, "Reescrita");
  await userEvent.click(screen.getByRole("button", { name: "Salvar edição" }));
  expect(save).toHaveBeenCalledOnce();
  expect(save.mock.calls[0][0]).toMatchObject({ id: "1", author_id: "me", text: "Reescrita", deleted_at: null });
  expect(screen.queryByRole("textbox", { name: "Editar resposta" })).toBeNull();
});

it("closes the editor without saving when the text did not change", async () => {
  const { save } = thread();
  await userEvent.click(screen.getByRole("button", { name: "Editar comentário" }));
  await userEvent.click(screen.getByRole("button", { name: "Salvar edição" }));
  expect(save).not.toHaveBeenCalled();
  expect(screen.queryByRole("textbox", { name: "Editar resposta" })).toBeNull();
});

it("cancels with the button or Escape without closing the thread or saving", async () => {
  const { save, close } = thread();
  await userEvent.click(screen.getByRole("button", { name: "Editar comentário" }));
  await userEvent.type(screen.getByRole("textbox", { name: "Editar resposta" }), " mudou");
  await userEvent.click(screen.getByRole("button", { name: "Cancelar edição" }));
  expect(screen.getByText("Primeira")).toBeTruthy();

  await userEvent.click(screen.getByRole("button", { name: "Editar comentário" }));
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("textbox", { name: "Editar resposta" })).toBeNull();
  expect(close).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
});

it("keeps the editor open with an error when the edit cannot be stored", async () => {
  thread(vi.fn<(row: Comment) => Promise<boolean>>(async () => false));
  await userEvent.click(screen.getByRole("button", { name: "Editar comentário" }));
  await userEvent.type(screen.getByRole("textbox", { name: "Editar resposta" }), "!");
  await userEvent.click(screen.getByRole("button", { name: "Salvar edição" }));
  expect(screen.getByRole("textbox", { name: "Editar resposta" })).toBeTruthy();
  expect(screen.getByRole("alert")).toBeTruthy();
});

it("reacts to the highlight itself, with or without a note", async () => {
  const save = vi.fn(async () => true);
  render(<CommentThread identity={identity} annotation={annotation} rows={[]} save={async () => true}
    reactions={{ rows: [], save }} close={() => undefined} />);
  await userEvent.click(screen.getByRole("button", { name: "Reagir" }));
  await userEvent.click(screen.getByRole("button", { name: "Coração" }));
  await vi.waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({ annotation_id: "a", emoji: "❤️" })));
  expect(save).not.toHaveBeenCalledWith(expect.objectContaining({ comment_id: expect.anything() }));
});
