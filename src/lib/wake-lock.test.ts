// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { keepScreenAwake, readKeepAwakePreference, saveKeepAwakePreference, wakeLockSupported } from "./wake-lock";

class Sentinel extends EventTarget {
  released = false;
  release = vi.fn(async () => { this.released = true; this.dispatchEvent(new Event("release")); });
}

function installWakeLock(request: () => Promise<Sentinel>) {
  const spy = vi.fn(request);
  Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: spy } });
  return spy;
}

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

beforeEach(() => localStorage.clear());
afterEach(() => {
  Reflect.deleteProperty(navigator, "wakeLock");
  vi.restoreAllMocks();
});

it("keeps the screen on by default and remembers turning it off on this device", () => {
  expect(readKeepAwakePreference()).toBe(true);
  saveKeepAwakePreference(false);
  expect(readKeepAwakePreference()).toBe(false);
  saveKeepAwakePreference(true);
  expect(readKeepAwakePreference()).toBe(true);
});

it("reports whether the browser has the Wake Lock API and does nothing without it", () => {
  expect(wakeLockSupported()).toBe(false);
  expect(() => keepScreenAwake()()).not.toThrow();
  installWakeLock(async () => new Sentinel());
  expect(wakeLockSupported()).toBe(true);
});

it("asks for a screen lock, and releases it when the reader closes", async () => {
  const sentinel = new Sentinel();
  const request = installWakeLock(async () => sentinel);
  const stop = keepScreenAwake();
  await flush();
  expect(request).toHaveBeenCalledWith("screen");
  stop();
  expect(sentinel.release).toHaveBeenCalledOnce();
});

it("asks again after the browser takes the lock away and the page comes back", async () => {
  const first = new Sentinel();
  const second = new Sentinel();
  const request = installWakeLock(async () => (request.mock.calls.length === 1 ? first : second));
  const stop = keepScreenAwake();
  await flush();
  await first.release(); // the browser releases it when the page is hidden
  document.dispatchEvent(new Event("visibilitychange"));
  await flush();
  expect(request).toHaveBeenCalledTimes(2);
  stop();
  expect(second.release).toHaveBeenCalledOnce();
});

it("retries on the next tap after a refused request, and holds only one lock at a time", async () => {
  const sentinel = new Sentinel();
  const request = installWakeLock(async () => {
    if (request.mock.calls.length === 1) throw new DOMException("battery saver", "NotAllowedError");
    return sentinel;
  });
  const stop = keepScreenAwake();
  await flush();
  document.dispatchEvent(new Event("pointerup"));
  await flush();
  document.dispatchEvent(new Event("pointerup"));
  await flush();
  expect(request).toHaveBeenCalledTimes(2);
  stop();
});

it("does not keep a lock that arrives after the reader already closed", async () => {
  const sentinel = new Sentinel();
  installWakeLock(async () => sentinel);
  keepScreenAwake()();
  await flush();
  expect(sentinel.release).toHaveBeenCalledOnce();
});
