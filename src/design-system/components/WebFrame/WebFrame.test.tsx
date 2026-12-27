// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, expect, it } from "vitest";
import { WebFrame } from "./WebFrame";

afterEach(cleanup);

it("sandboxes the page and sends it no referrer", () => {
  render(<WebFrame src="about:blank" title="Fonte externa" />);
  const frame = screen.getByTitle("Fonte externa");
  expect(frame.getAttribute("sandbox")).toBe("allow-scripts allow-same-origin allow-forms");
  expect(frame.getAttribute("referrerpolicy")).toBe("no-referrer");
  expect(frame.parentElement?.dataset.tint).toBeUndefined();
});

it("is tinted only when asked", () => {
  render(<WebFrame src="about:blank" title="Fonte externa" tint />);
  expect(screen.getByTitle("Fonte externa").parentElement?.dataset.tint).toBe("true");
});

it("has an accessible name", async () => {
  const { container } = render(<WebFrame src="about:blank" title="Fonte externa" />);
  expect((await axe.run(container, { runOnly: ["frame-title"], iframes: false })).violations).toEqual([]);
});
