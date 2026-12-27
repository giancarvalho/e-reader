"use client";

import { useEffect, useState } from "react";
import { Button } from "@/design-system/components/Button";
import { List, ListItem } from "@/design-system/components/List";
import { Notice } from "@/design-system/components/Notice";
import { Text } from "@/design-system/components/Text";
import { findSynonyms, type SynonymGroup } from "@/lib/dictionary/synonyms";
import { messages } from "@/lib/messages/pt-br";
import styles from "./dictionary.module.css";

const shown = 3;

/** The synonyms of a Portuguese word, one group per sense. Tapping one looks it up. */
export function Synonyms({ term, select }: { term: string; select: (word: string) => void }) {
  const [found, setFound] = useState<{ term: string; groups: SynonymGroup[] | "error" }>();
  const [expanded, setExpanded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { dictionary } = messages;

  useEffect(() => {
    let active = true;
    void findSynonyms(term).then(groups => {
      if (active) setFound({ term, groups });
    }).catch(() => {
      if (active) setFound({ term, groups: "error" });
    });
    return () => { active = false; };
  }, [attempt, term]);

  // The term can change while this is on screen: the dictionary resolves "casas" to "casa" after a moment.
  const groups = found?.term === term ? found.groups : undefined;
  if (!groups) return <Notice>{dictionary.synonymsLoading}</Notice>;
  if (groups === "error") return <div>
    <Notice>{dictionary.synonymsError}</Notice>
    <Button variant="quiet" onClick={() => { setFound(undefined); setAttempt(value => value + 1); }}>{dictionary.retry}</Button>
  </div>;
  if (groups.length === 0) return <Text>{dictionary.synonymsEmpty}</Text>;

  return <>
    <List as="ol">
      {(expanded ? groups : groups.slice(0, shown)).map(([pos, words], index) => (
        <ListItem key={index} divided>
          <Text variant="label" tone="muted">
            {[index + 1, dictionary.pos[pos as keyof typeof dictionary.pos]].filter(Boolean).join(" · ")}
          </Text>
          <div className={styles.words}>
            {words.map(word => <Button key={word} variant="quiet" onClick={() => select(word)}>{word}</Button>)}
          </div>
        </ListItem>
      ))}
    </List>
    {groups.length > shown && !expanded && <div className={styles.more}>
      <Button variant="quiet" onClick={() => setExpanded(true)}>{dictionary.moreSenses}</Button>
    </div>}
    <Text variant="label" tone="muted">{dictionary.synonymsSource}</Text>
  </>;
}
