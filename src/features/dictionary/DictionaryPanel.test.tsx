// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { lookupDictionary } from "@/lib/dictionary/lookup";
import { DictionaryPanel } from "./DictionaryPanel";
import { baseForm } from "./Michaelis";

vi.mock("@/lib/dictionary/lookup", async original => ({
  ...await original<typeof import("@/lib/dictionary/lookup")>(),
  lookupDictionary: vi.fn(),
}));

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

it("does not take the first part of a missing compound as its base form", () => {
  expect(baseForm("guarda-chuva", [{ word: "guarda" }])).toBe("guarda-chuva");
  expect(baseForm("casas", [{ word: "casa" }])).toBe("casa");
  expect(baseForm("casas", [])).toBe("casas");
});
