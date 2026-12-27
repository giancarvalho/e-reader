// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { lookupDictionary } from "@/lib/dictionary/lookup";
import { DictionaryPanel } from "./DictionaryPanel";
import { baseForm } from "./Michaelis";
import { clearGestureLog, readGestureLog } from "@/lib/gesture-log";
import { findSynonyms } from "@/lib/dictionary/synonyms";

vi.mock("@/lib/dictionary/lookup", async original => ({
  ...await original<typeof import("@/lib/dictionary/lookup")>(),
  lookupDictionary: vi.fn(),
}));

vi.mock("@/lib/dictionary/synonyms", () => ({ findSynonyms: vi.fn() }));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});
beforeEach(() => {
  vi.mocked(lookupDictionary).mockResolvedValue([{ word: "casa", definitions: [{ text: "Moradia.", pos: "noun" }] }]);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("opens on the definition and loads Michaelis only when asked, with the base form", async () => {
  render(<DictionaryPanel word="casas" language="pt" close={() => undefined} />);
  await screen.findByText("Moradia.");
  expect(screen.queryByTitle("Michaelis")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Michaelis" }));
  expect(screen.getByTitle("Michaelis").getAttribute("src")).toContain("/portugues-brasileiro/casa/");
  expect(screen.queryByText("Moradia.")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Definição" }));
  expect(screen.getByText("Moradia.")).toBeTruthy();
});

it("offers Michaelis when nothing is found", async () => {
  vi.mocked(lookupDictionary).mockResolvedValue([]);
  render(<DictionaryPanel word="zzz" language="pt" close={() => undefined} />);
  await userEvent.click(await screen.findByRole("button", { name: "Procurar no Michaelis" }));
  expect(screen.getByTitle("Michaelis").getAttribute("src")).toContain("/zzz/");
});

it.each([["chapter", "en"], ["um, dois", "pt"]] as const)("has no Michaelis for %s (%s)", async (word, language) => {
  vi.mocked(lookupDictionary).mockResolvedValue([]);
  render(<DictionaryPanel word={word} language={language} close={() => undefined} />);
  await screen.findByText("Nenhuma definição encontrada.");
  expect(screen.queryByRole("button", { name: "Michaelis" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Procurar no Michaelis" })).toBeNull();
});

it("says it needs a connection instead of loading the page offline", async () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  render(<DictionaryPanel word="casa" language="pt" close={() => undefined} />);
  await userEvent.click(screen.getByRole("button", { name: "Michaelis" }));
  expect(screen.getByText("A consulta ao Michaelis precisa de internet.")).toBeTruthy();
  expect(screen.queryByTitle("Michaelis")).toBeNull();
});

it("shows the synonyms of the base form by sense and looks up the one tapped", async () => {
  vi.mocked(findSynonyms).mockResolvedValue([["noun", ["lar"]], ["noun", ["firma"]], ["noun", ["classe"]], ["noun", ["abrigo"]]]);
  render(<DictionaryPanel word="casas" language="pt" close={() => undefined} />);
  await screen.findByText("Moradia.");
  await userEvent.click(screen.getByRole("button", { name: "Sinônimos" }));
  expect(findSynonyms).toHaveBeenLastCalledWith("casa");
  expect(await screen.findByText("1 · Substantivo")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "abrigo" })).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Ver mais sentidos" }));
  expect(screen.getByRole("button", { name: "abrigo" })).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "lar" }));
  expect(await screen.findByRole("heading", { name: "lar" })).toBeTruthy();
  expect(lookupDictionary).toHaveBeenLastCalledWith("pt", "lar");
});

it("says when there is no synonym, and offers to retry a failed load", async () => {
  vi.mocked(findSynonyms).mockRejectedValueOnce(new Error("offline")).mockResolvedValue([]);
  render(<DictionaryPanel word="casa" language="pt" close={() => undefined} />);
  await userEvent.click(screen.getByRole("button", { name: "Sinônimos" }));
  await userEvent.click(await screen.findByRole("button", { name: "Tentar novamente" }));
  expect(await screen.findByText("Nenhum sinônimo encontrado.")).toBeTruthy();
});

it("opens on the images when asked from the selection, filtered, with a way out to Google", () => {
  render(<DictionaryPanel word="casa grande" language="en" initialTab="images" close={() => undefined} />);
  const src = screen.getByTitle("Imagens").getAttribute("src");
  expect(src).toContain("https://www.bing.com/images/search?q=casa+grande&adlt=strict");
  expect(screen.getByRole("link", { name: "Abrir no Google" }).getAttribute("href")).toContain("udm=2&q=casa+grande");
});

it("sends nothing to the image search until its tab is opened, and not offline", async () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  render(<DictionaryPanel word="casa" language="pt" close={() => undefined} />);
  expect(screen.queryByTitle("Imagens")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Imagens" }));
  expect(screen.getByText("A busca de imagens precisa de internet.")).toBeTruthy();
  expect(screen.queryByTitle("Imagens")).toBeNull();
});

it("traces each page loaded in the image frame, without the searched text", async () => {
  clearGestureLog();
  render(<DictionaryPanel word="casa" language="pt" initialTab="images" close={() => undefined} />);
  const frame = screen.getByTitle("Imagens");
  fireEvent.load(frame);
  fireEvent.load(frame);
  await userEvent.click(screen.getByRole("button", { name: "Definição" }));
  const log = readGestureLog().filter(entry => entry.k.startsWith("web-frame"));
  expect(log.map(entry => [entry.k, entry.d?.load ?? entry.d?.loads])).toEqual([
    ["web-frame-open", undefined], ["web-frame-load", 1], ["web-frame-load", 2], ["web-frame-close", 2],
  ]);
  expect(JSON.stringify(log)).not.toContain("casa");
});

it("asks Bing again for the pictures with the subtle reload button", async () => {
  clearGestureLog();
  render(<DictionaryPanel word="casa" language="pt" initialTab="images" close={() => undefined} />);
  const first = screen.getByTitle("Imagens");
  await userEvent.click(screen.getByRole("button", { name: "Recarregar imagens" }));
  const second = screen.getByTitle("Imagens");
  expect(second).not.toBe(first);
  expect(second.getAttribute("src")).toContain("form=HDRSC2");
  expect(readGestureLog().some(entry => entry.k === "web-frame-reload")).toBe(true);
});

it("does not take the first part of a missing compound as its base form", () => {
  expect(baseForm("guarda-chuva", [{ word: "guarda" }])).toBe("guarda-chuva");
  expect(baseForm("casas", [{ word: "casa" }])).toBe("casa");
  expect(baseForm("casas", [])).toBe("casas");
});
