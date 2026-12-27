import { expect, it } from "vitest";
import { buildSynonyms } from "./build.mjs";

const entry = (word: string, synsets: string[], pos = "a") =>
  `<LexicalEntry id="x"><Lemma writtenForm="${word}" partOfSpeech="${pos}" />${synsets.map(s => `<Sense synset="${s}" />`).join("")}</LexicalEntry>`;

it("groups synonyms by sense, without European accent twins, repeats or lone words, richest first", () => {
  const xml = [
    entry("efêmero", ["a", "b", "c", "d"]), entry("efémero", ["b"]),
    entry("fugaz", ["a", "b"]), entry("fenómeno", ["b"]), entry("fenômeno", ["b"]), entry("passageiro", ["c"]),
  ].join("");
  const out = buildSynonyms(xml);
  expect(out["efêmero"]).toEqual([["adj", ["fenômeno", "fugaz"]], ["adj", ["passageiro"]]]);
  expect(out["fugaz"][0][1]).toContain("efêmero");
});

it("reads multiword lemmas and leaves out words with no synonym", () => {
  const out = buildSynonyms(entry("entidade_física", ["a"], "n") + entry("objeto", ["a"], "n") + entry("só", ["b"]));
  expect(out["entidade física"]).toEqual([["noun", ["objeto"]]]);
  expect(out["só"]).toBeUndefined();
});
