// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UpdateNotice } from "./UpdateNotice";

type Fake = EventTarget & { controller: object; ready: Promise<unknown> };

function install(waiting: { postMessage: ReturnType<typeof vi.fn> } | null) {
  const registration = Object.assign(new EventTarget(), { waiting, installing: null, update: vi.fn(() => Promise.resolve()) });
  const workers = Object.assign(new EventTarget(), { controller: {}, ready: Promise.resolve(registration) }) as Fake;
  Object.defineProperty(navigator, "serviceWorker", { value: workers, configurable: true });
  return { registration, workers };
}

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => { Object.defineProperty(window, "location", { value: { ...window.location, reload: vi.fn() }, configurable: true }); });
afterEach(() => { cleanup(); document.body.innerHTML = ""; Reflect.deleteProperty(navigator, "serviceWorker"); setVisibility("visible"); });

describe("UpdateNotice", () => {
  it("applies a waiting update by itself when the app opens", async () => {
    const waiting = { postMessage: vi.fn() };
    install(waiting);
    await act(async () => { render(<UpdateNotice />); });
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
  });

  it("waits while a panel is open and applies when the person comes back", async () => {
    const waiting = { postMessage: vi.fn() };
    install(waiting);
    document.body.innerHTML = "<dialog open>nota</dialog>";
    await act(async () => { render(<UpdateNotice />); });
    expect(waiting.postMessage).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Atualizar agora" })).toBeTruthy();
    document.body.querySelector("dialog")!.remove();
    await act(async () => { setVisibility("hidden"); setVisibility("visible"); });
    expect(waiting.postMessage).toHaveBeenCalledTimes(1);
  });

  it("keeps the button as a manual way to update", async () => {
    const waiting = { postMessage: vi.fn() };
    install(waiting);
    document.body.innerHTML = "<dialog open>nota</dialog>";
    await act(async () => { render(<UpdateNotice />); });
    await userEvent.click(screen.getByRole("button", { name: "Atualizar agora" }));
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
  });

  it("shows nothing without a waiting update", async () => {
    install(null);
    await act(async () => { render(<UpdateNotice />); });
    expect(screen.queryByRole("button")).toBeNull();
  });
});
