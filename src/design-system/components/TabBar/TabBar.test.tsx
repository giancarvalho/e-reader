// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { afterEach, expect, it, vi } from "vitest";
import { TabBar } from "./TabBar";

afterEach(cleanup);

const items = [{ value: "a", label: "Definição", icon: "dictionary" }, { value: "b", label: "Michaelis", icon: "globe" }] as const;

it("marks the chosen view and reports the one tapped", async () => {
  const onChange = vi.fn();
  render(<TabBar label="Fontes" items={[...items]} value="a" onChange={onChange} />);
  expect(screen.getByRole("button", { name: "Definição" }).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("button", { name: "Michaelis" }).getAttribute("aria-pressed")).toBe("false");
  await userEvent.click(screen.getByRole("button", { name: "Michaelis" }));
  expect(onChange).toHaveBeenCalledWith("b");
});

it("has no accessibility violations", async () => {
  const { container } = render(<TabBar label="Fontes" items={[...items]} value="a" onChange={() => undefined} />);
  expect((await axe.run(container, { runOnly: ["button-name", "aria-allowed-attr"] })).violations).toEqual([]);
});
