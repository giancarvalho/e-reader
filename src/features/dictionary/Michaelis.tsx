"use client";

import { Link } from "@/design-system/components/Link";
import { Notice } from "@/design-system/components/Notice";
import { Text } from "@/design-system/components/Text";
import { WebFrame } from "@/design-system/components/WebFrame";
import { messages } from "@/lib/messages/pt-br";
import { useOnline } from "@/lib/online";

/**
 * The headword to ask Michaelis for: the base form our dictionary resolved an inflected word to ("casas" → "casa").
 * The first part of a compound that was not found ("guarda" for "guarda-chuva") is another word, not a base form.
 */
export function baseForm(term: string, matches: { word: string }[]) {
  const found = matches[0]?.word;
  return !found || (term.includes("-") && found === term.split("-")[0]) ? term : found;
}

export function michaelisUrl(term: string) {
  return `https://michaelis.uol.com.br/moderno-portugues/busca/portugues-brasileiro/${encodeURIComponent(term)}/`;
}

/** The Michaelis page for the term. Nothing is sent to them until this is on screen. */
export function Michaelis({ term }: { term: string }) {
  const online = useOnline();
  const { dictionary } = messages;
  if (!online) return <Notice>{dictionary.michaelisOffline}</Notice>;
  return <>
    <WebFrame key={term} src={michaelisUrl(term)} title={dictionary.michaelis} tint />
    <Text variant="label" tone="muted">
      <Link tone="muted" href={michaelisUrl(term)} target="_blank" rel="noreferrer">{dictionary.openSite}</Link>
    </Text>
  </>;
}
