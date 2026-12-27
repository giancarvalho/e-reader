import { normalizeWord } from "./words.mjs";

/** One sense of a word: its class and the other words that share it. */
export type SynonymGroup = [pos: string, words: string[]];
type Synonyms = Record<string, SynonymGroup[]>;

let file: Promise<Synonyms> | undefined;

/** The whole Portuguese file, precached with the app and read once. */
function load() {
  return file ??= fetch("/wordnet/pt.json").then(response => {
    if (!response.ok) throw new Error(`Synonyms unavailable: ${response.status}`);
    return response.json() as Promise<Synonyms>;
  }).catch(error => {
    file = undefined;
    throw error;
  });
}

export async function findSynonyms(term: string) {
  const synonyms = await load();
  const key = normalizeWord(term);
  return Object.hasOwn(synonyms, key) ? synonyms[key] : [];
}
