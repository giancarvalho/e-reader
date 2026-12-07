"use client";

import type { ReaderIdentity } from "@/lib/books/local";
import { useBookSync } from "@/lib/sync/use-book-sync";
import { pullReactions, pushReaction } from "./reaction-actions";

const transport = { send: pushReaction, read: pullReactions };

export function useReactions(identity: ReaderIdentity) {
  return useBookSync(identity, "e-reader-reactions", transport);
}
