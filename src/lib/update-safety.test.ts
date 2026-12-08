// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { isSafeToUpdate } from "./update-safety";

afterEach(() => { document.body.innerHTML = ""; });

describe("isSafeToUpdate", () => {
  it("is safe on a plain screen", () => {
    document.body.innerHTML = "<p>texto</p>";
    expect(isSafeToUpdate()).toBe(true);
  });

  it("is not safe with an open panel", () => {
    document.body.innerHTML = "<dialog open><p>nota</p></dialog>";
    expect(isSafeToUpdate()).toBe(false);
  });

  it("is not safe while a text field has focus", () => {
    document.body.innerHTML = "<textarea></textarea>";
    document.querySelector("textarea")!.focus();
    expect(isSafeToUpdate()).toBe(false);
  });

  it("is not safe with a text selection", () => {
    document.body.innerHTML = "<p id='p'>texto selecionado</p>";
    const range = document.createRange();
    range.selectNodeContents(document.getElementById("p")!);
    document.getSelection()!.removeAllRanges();
    document.getSelection()!.addRange(range);
    expect(isSafeToUpdate()).toBe(false);
  });
});
