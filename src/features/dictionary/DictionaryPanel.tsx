"use client";

import { useEffect, useState } from "react";
import { Button } from "@/design-system/components/Button";
import { Heading } from "@/design-system/components/Heading";
import { Link } from "@/design-system/components/Link";
import { List, ListItem } from "@/design-system/components/List";
import { Notice } from "@/design-system/components/Notice";
import { Sheet } from "@/design-system/components/Sheet";
import { TabBar } from "@/design-system/components/TabBar";
import { Text } from "@/design-system/components/Text";
import { lookupDictionary, searchable, type DictionaryLanguage } from "@/lib/dictionary/lookup";
import { isOnline } from "@/lib/online";
import { messages } from "@/lib/messages/pt-br";
import { Images } from "./Images";
import { baseForm, Michaelis } from "./Michaelis";
import { Synonyms } from "./Synonyms";
import styles from "./dictionary.module.css";

type Result = Awaited<ReturnType<typeof lookupDictionary>>;
/** A long selection is looked up whole, but the title only needs its start. */
const titleMax = 60;
export type DictionaryTab = "definition" | "michaelis" | "synonyms" | "images";
type Props = { word: string; language: DictionaryLanguage; initialTab?: DictionaryTab; close: () => void };

export function DictionaryPanel({ word: selected, language, initialTab = "definition", close }: Props) {
  // A tapped synonym replaces the selected text as what is being looked up.
  const [word, setWord] = useState(selected);
  const [expanded, setExpanded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<Result | "offline" | "error">();
  const { dictionary } = messages;
  const [tab, setTab] = useState<DictionaryTab>(initialTab);
  // Michaelis and the synonyms are Portuguese, and only take what could be a headword.
  const portuguese = language === "pt" && searchable(word);

  useEffect(() => {
    let active = true;
    void lookupDictionary(language, word).then(result => {
      if (active) setState(result);
    }).catch(() => {
      if (active) setState(isOnline() ? "error" : "offline");
    });
    return () => { active = false; };
  }, [attempt, language, word]);

  const isError = state === "offline" || state === "error";
  const origin = language === "pt" ? "https://pt.wiktionary.org/wiki/" : "https://en.wiktionary.org/wiki/";

  const results = Array.isArray(state) ? state : [];
  const displayed = expanded ? results : results.slice(0, 1);
  const canExpand = results.length > 1 || (results[0]?.definitions.length ?? 0) > 2;

  return (
    <Sheet variant="compact" title={word.length > titleMax ? `${word.slice(0, titleMax - 1)}…` : word} closeLabel={dictionary.close} onClose={close}
      footer={<TabBar label={dictionary.sources} value={tab} onChange={setTab} items={[
        { value: "definition", label: dictionary.definition, icon: "dictionary" },
        ...(portuguese ? [
          { value: "michaelis", label: dictionary.michaelis, icon: "globe" },
          { value: "synonyms", label: dictionary.synonyms, icon: "synonyms" },
        ] as const : []),
        { value: "images", label: dictionary.images, icon: "image" },
      ]} />}>
      <div className={styles.lookup}>
        {tab === "michaelis" && <Michaelis term={baseForm(word, results)} />}
        {tab === "synonyms" && <Synonyms term={baseForm(word, results)} select={synonym => {
          setWord(synonym);
          setState(undefined);
          setExpanded(false);
          setTab("definition");
        }} />}
        {tab === "images" && <Images term={word} />}
        {tab === "definition" && <>
        <Text variant="label" tone="muted">{dictionary.languages[language]}</Text>
        {isError && <div>
          <Notice>{dictionary[state]}</Notice>
          <Link href="/dicionarios">{dictionary.offlineTitle}</Link>
          <Button variant="quiet" onClick={() => { setState(undefined); setAttempt(value => value + 1); }}>
            {dictionary.retry}
          </Button>
        </div>}
        {Array.isArray(state) && state.length === 0 && <Text>{dictionary.empty}</Text>}
        {portuguese && (isError || (Array.isArray(state) && state.length === 0)) && <div className={styles.more}>
          <Button variant="quiet" onClick={() => setTab("michaelis")}>{dictionary.michaelisSearch}</Button>
        </div>}
        {displayed.map(entry => (
          <section className={styles.panel} key={entry.word}>
            {entry.word !== word && <Heading as="h3">{entry.word}</Heading>}
            <List as="ol">
              {(expanded ? entry.definitions : entry.definitions.slice(0, 2)).map(({ text, pos }, index) => (
                <ListItem key={index} divided>
                  {Object.hasOwn(dictionary.pos, pos) && (
                    <Text variant="label" tone="muted">{dictionary.pos[pos as keyof typeof dictionary.pos]}</Text>
                  )}
                  <Text variant="reading"><span lang={language}>{text}</span></Text>
                </ListItem>
              ))}
            </List>
            <Text variant="label" tone="muted">
              <Link tone="muted" href={origin + encodeURIComponent(entry.word)} target="_blank" rel="noreferrer">{dictionary.wiktionary}</Link>
            </Text>
          </section>
        ))}
        {canExpand && !expanded && <div className={styles.more}>
          <Button variant="quiet" onClick={() => setExpanded(true)}>{dictionary.more}</Button>
        </div>}
        </>}
      </div>
    </Sheet>
  );
}
