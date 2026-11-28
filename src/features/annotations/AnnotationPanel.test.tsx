// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { clearGestureLog, readGestureLog } from "@/lib/gesture-log";
import type { Annotation } from "@/lib/sync/annotations";
import { AnnotationPanel } from "./AnnotationPanel";

const annotation: Annotation = {
  id: "a1", group_id: "g", book_id: "b", author_id: "u", cfi: "epubcfi(/6/2)", color: "green",
  quote_text: "alto", note: null, deleted_at: null,
};

beforeEach(() => clearGestureLog());
afterEach(cleanup);

const saves = () => readGestureLog().filter(entry => entry.k === "annotation-save").map(entry => entry.d);

it("marks the highlight as deleted and records both ends of the save in the diagnostic", async () => {
  const onSave = vi.fn(async () => true);
  const cancel = vi.fn();
  render(<AnnotationPanel annotation={annotation} noteOnly={false} cancel={cancel} onSave={onSave} />);
  await userEvent.click(screen.getByRole("button", { name: "Apagar grifo" }));

  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ id: "a1", deleted_at: expect.any(String) }));
  expect(cancel).toHaveBeenCalledOnce();
  expect(saves()).toEqual([
    { stage: "start", deleted: true, noteOnly: false },
    { stage: "end", deleted: true, ok: true },
  ]);
});

it("keeps the panel open, shows the failure and records it when the save fails", async () => {
  const cancel = vi.fn();
  render(<AnnotationPanel annotation={annotation} noteOnly={false} cancel={cancel} onSave={async () => false} />);
  await userEvent.click(screen.getByRole("button", { name: "Apagar grifo" }));

  expect(cancel).not.toHaveBeenCalled();
  expect(await screen.findByText(/não foi possível/i)).toBeTruthy();
  expect(saves().at(-1)).toEqual({ stage: "end", deleted: true, ok: false });
});
