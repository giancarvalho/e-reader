import "fake-indexeddb/auto";
import { createHash, randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { pruneLocalBooks, readLocalBook, saveLocalBook, type ShelfBook } from "./local";

async function stored(user: string, group: string, text: string) {
  const bytes = new Blob([text]);
  const id = createHash("sha256").update(Buffer.from(await bytes.arrayBuffer())).digest("hex");
  const book: ShelfBook = { id, group_id: group, title: text, author: null, language: null, cover_path: null, position: 0, is_current: false };
  await saveLocalBook(user, book, bytes, null);
  return book;
}

it("frees the copies of books that left this group's shelf, and only those", async () => {
  const user = randomUUID();
  const group = randomUUID();
  const kept = await stored(user, group, "kept");
  const deleted = await stored(user, group, "deleted");
  const otherGroup = await stored(user, randomUUID(), "other group");
  const otherUserId = randomUUID();
  const otherUser = await stored(otherUserId, group, "other user");

  await pruneLocalBooks({ userId: user, books: [kept] }, group);

  expect(await readLocalBook(user, kept)).toBeDefined();
  expect(await readLocalBook(user, deleted)).toBeUndefined();
  expect(await readLocalBook(user, otherGroup)).toBeDefined();
  expect(await readLocalBook(otherUserId, otherUser)).toBeDefined();

});
