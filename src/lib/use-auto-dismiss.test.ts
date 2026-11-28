// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { isKeyboardFocus, useAutoDismiss } from "./use-auto-dismiss";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it("dismisses once the delay passes", () => {
  const dismiss = vi.fn();
  renderHook(() => useAutoDismiss(true, 3_000, dismiss));
  vi.advanceTimersByTime(2_999);
  expect(dismiss).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(dismiss).toHaveBeenCalledOnce();
});

it("does not count while inactive, and starts a full delay when it becomes active", () => {
  const dismiss = vi.fn();
  const { rerender } = renderHook(({ active }) => useAutoDismiss(active, 3_000, dismiss), { initialProps: { active: false } });
  vi.advanceTimersByTime(10_000);
  expect(dismiss).not.toHaveBeenCalled();
  rerender({ active: true });
  vi.advanceTimersByTime(2_999);
  expect(dismiss).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(dismiss).toHaveBeenCalledOnce();
});

it("starts the count again when the restart key changes", () => {
  const dismiss = vi.fn();
  const { rerender } = renderHook(({ key }) => useAutoDismiss(true, 3_000, dismiss, key), { initialProps: { key: 0 } });
  vi.advanceTimersByTime(2_000);
  rerender({ key: 1 });
  vi.advanceTimersByTime(2_000);
  expect(dismiss).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1_000);
  expect(dismiss).toHaveBeenCalledOnce();
});

it("stops counting when the panel is already gone", () => {
  const dismiss = vi.fn();
  const { unmount } = renderHook(() => useAutoDismiss(true, 3_000, dismiss));
  unmount();
  vi.advanceTimersByTime(10_000);
  expect(dismiss).not.toHaveBeenCalled();
});

it("calls the latest dismiss function without restarting the count", () => {
  const first = vi.fn();
  const second = vi.fn();
  const { rerender } = renderHook(({ dismiss }) => useAutoDismiss(true, 3_000, dismiss), { initialProps: { dismiss: first } });
  vi.advanceTimersByTime(2_000);
  rerender({ dismiss: second });
  vi.advanceTimersByTime(1_000);
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledOnce();
});

it("treats a browser without :focus-visible as no keyboard focus", () => {
  const button = document.createElement("button");
  vi.spyOn(button, "matches").mockImplementation(() => { throw new SyntaxError("unsupported selector"); });
  expect(isKeyboardFocus(button)).toBe(false);
  vi.spyOn(button, "matches").mockReturnValue(true);
  expect(isKeyboardFocus(button)).toBe(true);
});
