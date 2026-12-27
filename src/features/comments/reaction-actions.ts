"use server";

import type { ReaderIdentity } from "@/lib/books/local";
import { getVerifiedReaderClient } from "@/lib/supabase/server";
import type { AnnotationCursor, RemoteRow } from "@/lib/sync/annotations";
import { clientForOwnRow } from "@/lib/sync/own-row-client";
import { withProfiles } from "@/lib/sync/with-profiles";
import type { Reaction } from "./types";

export async function pushReaction(identity: ReaderIdentity, row: Reaction): Promise<RemoteRow<Reaction> | null> {
  const client = await clientForOwnRow(identity, row);
  if (!client) return null;

  const { data: parent } = await client.from(row.comment_id ? "comments" : "annotations").select("deleted_at")
    .eq("id", row.comment_id ?? row.annotation_id ?? "").eq("group_id", identity.group).eq("book_id", identity.hash).maybeSingle();
  if (!parent) return null;
  // The reply or highlight is gone, so its reactions are too: answer as removed instead of leaving the outbox stuck.
  if (parent.deleted_at) return { ...row, deleted_at: parent.deleted_at, updated_at: parent.deleted_at };

  const result = await client.from("reactions").upsert({
    id: row.id,
    // Only the target the row has, so reacting to a reply never depends on the highlight column.
    ...(row.comment_id ? { comment_id: row.comment_id } : { annotation_id: row.annotation_id }), group_id: row.group_id, book_id: row.book_id,
    author_id: row.author_id, emoji: row.emoji, deleted_at: row.deleted_at,
  }).select("*").single<RemoteRow<Reaction>>();
  if (!result.data) return null;
  return (await withProfiles(client, [result.data]))[0];
}

export async function pullReactions(identity: ReaderIdentity, cursor: AnnotationCursor | null): Promise<RemoteRow<Reaction>[] | null> {
  const client = await getVerifiedReaderClient(identity);
  if (!client) return null;
  const result = await client.rpc("list_reaction_changes", {
    target_group: identity.group, target_book: identity.hash,
    after_stamp: cursor?.timestamp ?? null, after_id: cursor?.id ?? null,
  });
  return Array.isArray(result.data) ? withProfiles(client, result.data as RemoteRow<Reaction>[]) : null;
}
