import { describe, expect, it } from "vitest";
import { groupReactions, reactionEmojis, reactionId } from "./reactions";
import type { Reaction } from "./types";

const labels = { you: "Você", member: "Membro do grupo" };
const reaction = (author: string, emoji: string, at: string, extra: Partial<Reaction> = {}): Reaction => ({
  id: `${author}-${emoji}`, comment_id: "c", group_id: "g", book_id: "b", author_id: author, emoji,
  created_at: `2026-01-01T00:00:${at}Z`, deleted_at: null, ...extra,
});

describe("reactionId", () => {
  it("matches the id the database derives for the same reply, author and emoji", async () => {
    // Taken from `private.reaction_id` in Postgres for these three values.
    expect(await reactionId("00000000-0000-0000-0000-0000000000c1", "00000000-0000-0000-0000-0000000000a2", "❤️"))
      .toBe("0ac721c6-832d-b341-f718-d330a8338d62");
  });

  it("is stable, case-insensitive for ids and different for another emoji, author or reply", async () => {
    const base = await reactionId("c1", "a1", "👍");
    expect(await reactionId("C1", "A1", "👍")).toBe(base);
    expect(base).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(new Set([base, await reactionId("c1", "a1", "😂"), await reactionId("c1", "a2", "👍"), await reactionId("c2", "a1", "👍")]).size).toBe(4);
  });
});

describe("groupReactions", () => {
  it("counts per emoji, in the order each emoji was first used, and marks your own", () => {
    const rows = [
      reaction("ana", "😮", "03", { name: "Ana" }), reaction("me", "❤️", "01"), reaction("bia", "❤️", "02", { name: "Bia" }),
    ];
    expect(groupReactions(rows, "c", "me", labels)).toEqual([
      { emoji: "❤️", count: 2, mine: true, names: ["Você", "Bia"] },
      { emoji: "😮", count: 1, mine: false, names: ["Ana"] },
    ]);
  });

  it("ignores removed reactions and other replies, and names an unknown member", () => {
    const rows = [
      reaction("ana", "👍", "01", { deleted_at: "2026-01-02T00:00:00Z" }),
      reaction("bia", "👍", "02", { comment_id: "other" }),
      reaction("caio", "😂", "03"),
    ];
    expect(groupReactions(rows, "c", "me", labels)).toEqual([
      { emoji: "😂", count: 1, mine: false, names: ["Membro do grupo"] },
    ]);
  });

  it("keeps a chip's place when somebody earlier adds the same emoji later", () => {
    const rows = [reaction("a", "😮", "05"), reaction("b", "❤️", "06"), reaction("c", "😮", "07")];
    expect(groupReactions(rows, "c", "me", labels).map(group => group.emoji)).toEqual(["😮", "❤️"]);
  });
});

it("offers six emojis, each once", () => {
  expect(reactionEmojis).toHaveLength(6);
  expect(new Set(reactionEmojis).size).toBe(6);
});
