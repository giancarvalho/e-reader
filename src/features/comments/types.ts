import type { SyncRow } from "@/lib/sync/annotations";

export type Comment = SyncRow & {
  annotation_id: string;
  text: string;
  created_at: string;
  name?: string | null;
  avatar?: string | null;
};

/** What a reaction is about: a reply or a highlight, never both. */
export type ReactionTarget =
  | { comment_id: string; annotation_id?: null }
  | { comment_id?: null; annotation_id: string };

export type Reaction = SyncRow & {
  comment_id?: string | null;
  annotation_id?: string | null;
  emoji: string;
  created_at: string;
  name?: string | null;
  avatar?: string | null;
};
