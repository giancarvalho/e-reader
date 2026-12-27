import type { Reaction, ReactionTarget } from "./types";

/** The reply or highlight a reaction is about. */
export const targetId = (target: ReactionTarget) => target.comment_id ?? target.annotation_id;

/**
 * The emojis offered on a reply or highlight, in the order of the picker. This is the only place to edit to offer more: the
 * database accepts any short token, and reactions already stored with an emoji that leaves the list still show.
 */
export const reactionEmojis = ["❤️", "👍", "😂", "😮", "😢", "🤔"] as const;

const encoder = new TextEncoder();

/**
 * The id of the reaction of one person with one emoji to one reply or highlight, identical on every device and in the database
 * (`private.reaction_id`): the first 128 bits of SHA-256("<reply or highlight>:<author>:<emoji>"), written as a UUID.
 */
export async function reactionId(target: string, authorId: string, emoji: string) {
  const bytes = encoder.encode(`${target.toLowerCase()}:${authorId.toLowerCase()}:${emoji}`);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(hash).slice(0, 16), byte => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export type ReactionGroup = { emoji: string; count: number; mine: boolean; names: string[] };

/**
 * One group per emoji on a reply or highlight, in the order each emoji was first used so a chip never jumps when a count
 * changes. `names` lists the person themself first, then the others.
 */
export function groupReactions(rows: Reaction[], target: string, userId: string, labels: { you: string; member: string }) {
  const groups = new Map<string, { first: string; mine: boolean; others: string[] }>();
  for (const row of rows) {
    if ((row.comment_id ?? row.annotation_id) !== target || row.deleted_at) continue;
    const group = groups.get(row.emoji) ?? { first: row.created_at, mine: false, others: [] };
    if (row.created_at < group.first) group.first = row.created_at;
    if (row.author_id === userId) group.mine = true;
    else group.others.push(row.name || labels.member);
    groups.set(row.emoji, group);
  }
  return [...groups]
    .sort(([a, left], [b, right]) => left.first.localeCompare(right.first) || a.localeCompare(b))
    .map(([emoji, group]): ReactionGroup => ({
      emoji, mine: group.mine, count: group.others.length + (group.mine ? 1 : 0),
      names: [...(group.mine ? [labels.you] : []), ...group.others.sort((a, b) => a.localeCompare(b))],
    }));
}
