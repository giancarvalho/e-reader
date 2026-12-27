"use client";

import { useRef, useState } from "react";
import { Chip } from "@/design-system/components/Chip";
import { Icon } from "@/design-system/components/Icon";
import { Notice } from "@/design-system/components/Notice";
import { Text } from "@/design-system/components/Text";
import type { ReaderIdentity } from "@/lib/books/local";
import { messages } from "@/lib/messages/pt-br";
import { groupReactions, reactionEmojis, reactionId, targetId, type ReactionGroup } from "./reactions";
import type { Reaction, ReactionTarget } from "./types";
import styles from "./comments.module.css";

type Props = {
  identity: ReaderIdentity;
  /** The reply or the highlight being reacted to. */
  target: ReactionTarget;
  rows: Reaction[];
  save: (row: Reaction) => Promise<boolean>;
};

/** How long a chip is held to see who used it. Touch screens have no hover. */
const holdMs = 500;
const { reactions: text, you, member } = messages.comments;

function describe(group: ReactionGroup) {
  const name = text.names[group.emoji] ?? group.emoji;
  const count = `${group.count} ${group.count === 1 ? text.one : text.many}`;
  return `${name}, ${count}${group.mine ? `, ${text.mine}` : ""}: ${group.names.join(", ")}`;
}

/** The reactions to one reply or highlight: a chip per emoji in use, and a "+" that opens the choice of emojis. */
export function ReactionBar({ identity, target, rows, save }: Props) {
  const [picking, setPicking] = useState(false);
  const [who, setWho] = useState<string>();
  const [failed, setFailed] = useState(false);
  const busy = useRef(new Set<string>());
  const hold = useRef<{ timer?: number; fired: boolean }>({ fired: false });
  const groups = groupReactions(rows, targetId(target), identity.user, { you, member });
  const listed = groups.find(group => group.emoji === who);

  async function toggle(emoji: string) {
    if (busy.current.has(emoji)) return;
    busy.current.add(emoji);
    setFailed(false);
    try {
      const id = await reactionId(targetId(target), identity.user, emoji);
      const existing = rows.find(row => row.id === id && !row.deleted_at);
      const stored = await save(existing
        ? { ...existing, deleted_at: new Date().toISOString() }
        : {
          id, ...target, group_id: identity.group, book_id: identity.hash,
          author_id: identity.user, emoji, created_at: new Date().toISOString(), deleted_at: null,
        });
      if (!stored) setFailed(true);
    } finally {
      busy.current.delete(emoji);
    }
  }

  function press(emoji: string) {
    hold.current.fired = false;
    window.clearTimeout(hold.current.timer);
    hold.current.timer = window.setTimeout(() => {
      hold.current.fired = true;
      setWho(current => current === emoji ? undefined : emoji);
    }, holdMs);
  }

  const release = () => window.clearTimeout(hold.current.timer);

  return (
    <div className={styles.reactionBar}>
      <div className={styles.reactions} role="group" aria-label={text.group}>
        {groups.map(group => (
          <Chip key={group.emoji} label={describe(group)} title={group.names.join(", ")} pressed={group.mine}
            onPointerDown={() => press(group.emoji)} onPointerUp={release} onPointerLeave={release} onPointerCancel={release}
            onContextMenu={event => event.preventDefault()}
            onClick={() => {
              // The press that showed the names must not also react.
              if (hold.current.fired) hold.current.fired = false;
              else void toggle(group.emoji);
            }}>
            <span aria-hidden="true">{group.emoji} {group.count}</span>
          </Chip>
        ))}
        <Chip variant="add" label={text.add} aria-expanded={picking} onClick={() => setPicking(open => !open)}>
          <Icon name="plus" />
        </Chip>
      </div>
      {picking && <div className={styles.picker} role="group" aria-label={text.pick}>
        {reactionEmojis.map(emoji => (
          <Chip key={emoji} variant="choice" label={text.names[emoji] ?? emoji}
            pressed={groups.some(group => group.emoji === emoji && group.mine)}
            onClick={() => { setPicking(false); void toggle(emoji); }}>
            <span aria-hidden="true">{emoji}</span>
          </Chip>
        ))}
      </div>}
      {listed && <Text tone="muted" variant="label">{text.who} {listed.emoji}: {listed.names.join(", ")}</Text>}
      {failed && <Notice live="alert">{text.failed}</Notice>}
    </div>
  );
}
