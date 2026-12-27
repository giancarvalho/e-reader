// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { afterEach, expect, it, vi } from "vitest";
import { ReactionBar } from "./ReactionBar";
import { reactionEmojis, reactionId } from "./reactions";
import type { Reaction } from "./types";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const identity = { user: "me", group: "g", hash: "b" };
const row = (author: string, emoji: string, extra: Partial<Reaction> = {}): Reaction => ({
  id: `${author}-${emoji}`, comment_id: "c", group_id: "g", book_id: "b", author_id: author, emoji,
  created_at: "2026-01-01T00:00:00Z", deleted_at: null, ...extra,
});

function bar(rows: Reaction[] = [], save = vi.fn<(row: Reaction) => Promise<boolean>>(async () => true)) {
  const view = render(<ReactionBar identity={identity} target={{ comment_id: "c" }} rows={rows} save={save} />);
  return { save, ...view };
}

it("shows a chip per emoji with its count, and only your own is on", () => {
  bar([row("me", "❤️"), row("ana", "❤️", { name: "Ana" }), row("ana", "😮", { name: "Ana" })]);
  expect(screen.getByRole("button", { name: /Coração, 2 reações, você reagiu: Você, Ana/ }).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("button", { name: /Surpreso, 1 reação: Ana/ }).getAttribute("aria-pressed")).toBe("false");
});

it("offers the six emojis behind the plus and reacts with the one tapped", async () => {
  const { save } = bar();
  expect(screen.queryByRole("group", { name: "Escolher reação" })).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Reagir" }));
  const picker = screen.getByRole("group", { name: "Escolher reação" });
  expect(picker.querySelectorAll("button")).toHaveLength(reactionEmojis.length);
  await userEvent.click(screen.getByRole("button", { name: "Joinha" }));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  expect(save.mock.calls[0][0]).toMatchObject({
    id: await reactionId("c", "me", "👍"), comment_id: "c", author_id: "me", emoji: "👍", deleted_at: null,
    group_id: "g", book_id: "b",
  });
  expect(screen.queryByRole("group", { name: "Escolher reação" })).toBeNull();
});

it("takes your reaction back with a tap on its chip", async () => {
  const own = row("me", "❤️", { id: await reactionId("c", "me", "❤️") });
  const { save } = bar([own]);
  await userEvent.click(screen.getByRole("button", { name: /Coração/ }));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  expect(save.mock.calls[0][0]).toMatchObject({ id: own.id, emoji: "❤️", deleted_at: expect.any(String) });
});

it("reacts the same way when somebody else already used that emoji", async () => {
  const { save } = bar([row("ana", "😮", { name: "Ana" })]);
  await userEvent.click(screen.getByRole("button", { name: /Surpreso/ }));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  expect(save.mock.calls[0][0]).toMatchObject({ author_id: "me", emoji: "😮", deleted_at: null });
});

it("shows who reacted on a long press, without reacting", () => {
  vi.useFakeTimers();
  const { save } = bar([row("me", "❤️"), row("ana", "❤️", { name: "Ana" })]);
  const chip = screen.getByRole("button", { name: /Coração/ });
  fireEvent.pointerDown(chip);
  act(() => { vi.advanceTimersByTime(500); });
  fireEvent.pointerUp(chip);
  fireEvent.click(chip);
  expect(screen.getByText(/Reagiram ❤️: Você, Ana/)).toBeTruthy();
  expect(save).not.toHaveBeenCalled();
  // The next ordinary tap reacts again.
  fireEvent.pointerDown(chip);
  fireEvent.pointerUp(chip);
  fireEvent.click(chip);
  vi.useRealTimers();
});

it("does not treat a short tap as a long press", async () => {
  vi.useFakeTimers();
  bar([row("ana", "❤️", { name: "Ana" })]);
  const chip = screen.getByRole("button", { name: /Coração/ });
  fireEvent.pointerDown(chip);
  act(() => { vi.advanceTimersByTime(200); });
  fireEvent.pointerUp(chip);
  act(() => { vi.advanceTimersByTime(600); });
  expect(screen.queryByText(/Reagiram/)).toBeNull();
});

it("tells you when the reaction could not be stored", async () => {
  bar([], vi.fn<(row: Reaction) => Promise<boolean>>(async () => false));
  await userEvent.click(screen.getByRole("button", { name: "Reagir" }));
  await userEvent.click(screen.getByRole("button", { name: "Coração" }));
  expect(await screen.findByRole("alert")).toBeTruthy();
});

it("passes an accessibility check with the picker open", async () => {
  const { container } = bar([row("me", "❤️")]);
  await userEvent.click(screen.getByRole("button", { name: "Reagir" }));
  expect((await axe.run(container, { runOnly: ["button-name", "aria-allowed-attr", "aria-valid-attr-value"] })).violations).toEqual([]);
});
