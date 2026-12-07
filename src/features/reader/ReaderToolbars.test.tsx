// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReaderBottomBar } from "./ReaderToolbars";

afterEach(cleanup);

function bar(props: { pageStatus?: string; onTogglePageStatus?: () => void } = {}) {
  return render(<ReaderBottomBar controls={false} chapter="Capítulo 1" position="42%" hasToc annotationCount={0}
    onToggleControls={vi.fn()} onTogglePageStatus={props.onTogglePageStatus ?? vi.fn()} onPrevious={vi.fn()} onNext={vi.fn()}
    onOpenToc={vi.fn()} onOpenAnnotations={vi.fn()} pageStatus={props.pageStatus} />);
}

describe("ReaderBottomBar page status", () => {
  it("shows the page status on the left and the percentage on the right", () => {
    bar({ pageStatus: "7 páginas restantes" });
    expect(screen.getByRole("button", { name: /7 páginas restantes/ })).toBeTruthy();
    expect(screen.getByText("42%")).toBeTruthy();
  });

  it("swaps the status when it is tapped", async () => {
    const toggle = vi.fn();
    bar({ pageStatus: "7 páginas restantes", onTogglePageStatus: toggle });
    await userEvent.click(screen.getByRole("button", { name: /7 páginas restantes/ }));
    expect(toggle).toHaveBeenCalledTimes(1);
  });

  it("has no status button when the chapter has no pages", () => {
    bar();
    expect(screen.queryByRole("button", { name: /restantes|Página/ })).toBeNull();
  });
});
