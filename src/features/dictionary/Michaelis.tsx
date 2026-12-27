"use client";

import { messages } from "@/lib/messages/pt-br";
import { ExternalPage } from "./ExternalPage";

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

export function Michaelis({ term }: { term: string }) {
  const { dictionary } = messages;
  return <ExternalPage name="michaelis" src={michaelisUrl(term)} title={dictionary.michaelis} tint offline={dictionary.michaelisOffline}
    link={{ href: michaelisUrl(term), label: dictionary.openSite }} />;
}
