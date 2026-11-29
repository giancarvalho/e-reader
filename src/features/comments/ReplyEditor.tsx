"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { IconButton } from "@/design-system/components/IconButton";
import { TextArea } from "@/design-system/components/TextArea";
import { messages } from "@/lib/messages/pt-br";
import styles from "./comments.module.css";

type Props = { initial: string; save: (text: string) => Promise<boolean>; cancel: () => void };

/** Rewrites one of your own replies in place. Saving an unchanged text just closes the editor. */
export function ReplyEditor({ initial, save, cancel }: Props) {
  const { comments } = messages;
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const input = field.current;
    input?.focus({ preventScroll: true });
    input?.setSelectionRange(input.value.length, input.value.length);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = text.trim();
    if (!next || busy) return;
    if (next === initial) return cancel();
    setBusy(true);
    if (await save(next)) cancel();
    else setBusy(false);
  }

  return (
    <form className={styles.composer} onSubmit={submit}>
      <TextArea ref={field} label={comments.editField} hideLabel value={text} maxLength={4000} rows={1} required
        onChange={event => setText(event.target.value)}
        onKeyDown={event => {
          if (event.key !== "Escape") return;
          // The thread closes on Escape; inside the editor it only closes the editor.
          event.stopPropagation();
          cancel();
        }} />
      <div className={styles.editorActions}>
        <IconButton icon="send" label={comments.saveEdit} type="submit" loading={busy} disabled={!text.trim()} />
        <IconButton icon="close" label={comments.cancelEdit} onClick={cancel} disabled={busy} />
      </div>
    </form>
  );
}
