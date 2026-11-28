import { expect, it, vi } from "vitest";
import { detectDictionaryLanguage, dictionaryTerm, findDefinitions, lookupDictionary, type DictionaryShard } from "./lookup";

it("chooses the book language before attempting fallback detection", () => {
  expect(detectDictionaryLanguage("EN-us", "não que com")).toBe("en");
  expect(detectDictionaryLanguage(null, "the boy was alone with the dog")).toBe("en");
  expect(detectDictionaryLanguage(null, "ele não saiu para a rua")).toBe("pt");
});

it("preserves accents and turns any selection into one dictionary term", () => {
  expect(dictionaryTerm("«Águas»")).toBe("águas");
  expect(dictionaryTerm("pediu‑me")).toBe("pediu-me");
  expect(dictionaryTerm("  De vez\n  em   quando, ")).toBe("de vez em quando");
  expect(dictionaryTerm(" «» ")).toBeNull();
});

it("finds a multi-word entry by the whole phrase", async () => {
  const result = await findDefinitions("de vez em quando", async (prefix): Promise<DictionaryShard> => prefix === "de" ? {
    "de vez em quando": { definitions: [{ text: "Às vezes.", pos: "adv" }], lemmas: [] },
  } : {});
  expect(result.map(entry => entry.word)).toEqual(["de vez em quando"]);
});

it("reports nothing found, without reading the dictionary, for text that cannot be an entry", async () => {
  const load = vi.fn(async (): Promise<DictionaryShard> => ({}));
  expect(await findDefinitions("olá, mundo", load)).toEqual([]);
  expect(await findDefinitions("x".repeat(101), load)).toEqual([]);
  expect(await lookupDictionary("pt", "olá, mundo")).toEqual([]);
  expect(load).not.toHaveBeenCalled();
  expect(await findDefinitions("um trecho qualquer", load)).toEqual([]);
  expect(load).toHaveBeenCalledTimes(1);
});

it("follows multiple lemmas, avoids cycles and handles enclisis", async () => {
  const result = await findDefinitions("vindo-me", async (prefix): Promise<DictionaryShard> => prefix === "vi" ? {
    vindo: { definitions: [], lemmas: ["vir", "ver"] },
    vir: { definitions: [{ text: "Deslocar-se para cá.", pos: "verb" }], lemmas: ["vindo"] },
  } : {
    ver: { definitions: [{ text: "Perceber pela visão.", pos: "verb" }], lemmas: [] },
  });
  expect(result.map(entry => entry.word)).toEqual(["vir", "ver"]);
});

it("retains the offline error when a necessary shard is missing", async () => {
  await expect(findDefinitions("livro", async () => { throw new Error("offline"); })).rejects.toThrow("offline");
});
