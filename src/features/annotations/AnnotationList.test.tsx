// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { Annotation } from "@/lib/sync/annotations";
import { AnnotationList } from "./AnnotationList";

afterEach(cleanup);

const row = (id: string, author: string): Annotation => ({
  id, group_id: "g", book_id: "b", author_id: author, cfi: `c${id}`, color: "amber",
  quote_text: `trecho ${id}`, note: null, deleted_at: null,
});

function list(onEdit = vi.fn()) {
  render(<AnnotationList rows={[row("1", "me"), row("2", "other")]} userId="me" chapters={{}} onGo={() => undefined}
    onEdit={onEdit} commentCounts={new Map()} onThread={() => undefined} />);
  return onEdit;
}

it("opens the editor of your own highlight with one tap on the pencil", async () => {
  const onEdit = list();
  await userEvent.click(screen.getByRole("button", { name: "Editar grifo" }));
  expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: "1" }));
});

it("shows a pencil only on your own highlights", () => {
  list();
  expect(screen.getAllByRole("button", { name: "Editar grifo" })).toHaveLength(1);
});
