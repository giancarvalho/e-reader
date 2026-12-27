/**
 * Builds public/wordnet/pt.json, the offline synonyms of the reader, from OpenWordNet-PT as packaged by the Open
 * Multilingual Wordnet. Run by hand when the source changes, and commit the result:
 *
 *   curl -LO https://github.com/omwn/omw-data/releases/download/v1.4/omw-pt-1.4.tar.xz && tar -xJf omw-pt-1.4.tar.xz
 *   node scripts/wordnet/build.mjs omw-pt/omw-pt.xml
 */
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { normalizeWord } from "../../src/lib/dictionary/words.mjs";

const posNames = { n: "noun", v: "verb", a: "adj", s: "adj", r: "adv" };
const entities = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'" };
const decode = text => text.replace(/&(\w+);/g, (match, name) => entities[name] ?? match);
/** Brazil writes ê and ô before a nasal where Portugal writes é and ó. The source mixes both. */
const brazilian = word => word.replace(/é(?=[mn])/g, "ê").replace(/ó(?=[mn])/g, "ô");

/** Words that differ only by that accent are one word, kept in the Brazilian spelling. */
function unique(words, headword) {
  const found = new Map();
  for (const word of words) {
    const key = brazilian(word.toLowerCase());
    if (key !== brazilian(headword) && (!found.has(key) || word.toLowerCase() === key)) found.set(key, word);
  }
  // A plural next to its singular is the same suggestion twice.
  return [...found].filter(([key]) => !(key.endsWith("s") && found.has(key.slice(0, -1)))).map(([, word]) => word).sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/** Drops senses that add no word to another of the same class, then puts the richest first. */
function merge(groups) {
  const kept = [];
  for (const group of [...groups].sort((a, b) => b[1].length - a[1].length)) {
    if (!kept.some(([pos, words]) => pos === group[0] && group[1].every(word => words.includes(word)))) kept.push(group);
  }
  return kept;
}

/**
 * `{ headword: [[class, [synonym, …]], …] }`
 * @returns {Record<string, [string, string[]][]>}
 */
export function buildSynonyms(xml) {
  const senses = new Map();
  const members = new Map();
  for (const [, entry] of xml.matchAll(/<LexicalEntry\b[^>]*>(.*?)<\/LexicalEntry>/gs)) {
    const lemma = entry.match(/<Lemma writtenForm="([^"]*)" partOfSpeech="(\w)"/);
    if (!lemma) continue;
    const written = decode(lemma[1]).replace(/_/g, " ").trim();
    const headword = normalizeWord(written);
    for (const [, synset] of entry.matchAll(/synset="([^"]+)"/g)) {
      if (!senses.has(headword)) senses.set(headword, []);
      senses.get(headword).push([synset, posNames[lemma[2]] ?? ""]);
      if (!members.has(synset)) members.set(synset, []);
      members.get(synset).push(written);
    }
  }
  const out = {};
  for (const headword of [...senses.keys()].sort()) {
    const groups = merge(senses.get(headword)
      .map(([synset, pos]) => [pos, unique(members.get(synset), headword)])
      .filter(([, words]) => words.length > 0));
    if (headword && groups.length > 0) out[headword] = groups;
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const out = buildSynonyms(readFileSync(process.argv[2], "utf8"));
  writeFileSync(new URL("../../public/wordnet/pt.json", import.meta.url), JSON.stringify(out));
  console.log(`${Object.keys(out).length} headwords with synonyms`);
}
