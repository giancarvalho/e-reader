// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { afterEach, expect, it, vi } from "vitest";
import { Chip } from "./Chip";

afterEach(cleanup);

it("is a toggle button that reports whether it is on", async () => {
  const onClick = vi.fn();
  const { rerender } = render(<Chip label="Coração, 2 reações" pressed={false} onClick={onClick}>❤️ 2</Chip>);
  const chip = screen.getByRole("button", { name: "Coração, 2 reações" });
  expect(chip.getAttribute("aria-pressed")).toBe("false");
  await userEvent.click(chip);
  expect(onClick).toHaveBeenCalledOnce();
  rerender(<Chip label="Coração, 2 reações" pressed onClick={onClick}>❤️ 2</Chip>);
  expect(chip.getAttribute("aria-pressed")).toBe("true");
});

it("works from the keyboard without submitting a form", async () => {
  const onClick = vi.fn();
  const onSubmit = vi.fn();
  render(<form onSubmit={onSubmit}><Chip label="Reagir" variant="add" onClick={onClick}>+</Chip></form>);
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  expect(onClick).toHaveBeenCalledOnce();
  expect(onSubmit).not.toHaveBeenCalled();
});

it("does not react when disabled", async () => {
  const onClick = vi.fn();
  render(<Chip label="Desligado" disabled onClick={onClick}>👍</Chip>);
  await userEvent.click(screen.getByRole("button", { name: "Desligado" }));
  expect(onClick).not.toHaveBeenCalled();
});

it("passes an accessibility check in every variant", async () => {
  const { container } = render(
    <div>
      <Chip label="Coração, 2 reações" pressed>❤️ 2</Chip>
      <Chip label="Reagir" variant="add" aria-expanded={false}>+</Chip>
      <Chip label="Joinha" variant="choice" pressed={false}>👍</Chip>
    </div>,
  );
  expect((await axe.run(container, { runOnly: ["button-name", "aria-allowed-attr", "aria-valid-attr-value"] })).violations).toEqual([]);
});
