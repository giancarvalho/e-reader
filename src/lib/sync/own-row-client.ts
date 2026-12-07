import type { ReaderIdentity } from "@/lib/books/local";
import { getVerifiedReaderClient } from "@/lib/supabase/server";
import type { SyncRow } from "./annotations";

/**
 * The verified client to push one of the person's own rows (a highlight, reply or reaction) of the open book, or
 * `null` when the row is not theirs, belongs to another group or book, or the session cannot be verified.
 */
export async function clientForOwnRow(identity: ReaderIdentity, row: SyncRow) {
  if (row.author_id !== identity.user || row.group_id !== identity.group || row.book_id !== identity.hash) return null;
  return getVerifiedReaderClient(identity);
}
