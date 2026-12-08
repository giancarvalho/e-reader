import { expect, test, type CDPSession, type Frame, type Page } from "@playwright/test";
import { longBook } from "./support/epub";
import { seedLibrary } from "./support/library";
import { selectedText as chapterSelection } from "./support/selection";

// Selecting text owns the input: while a selection is open the page does not turn by gesture, and every way out of
// the selection (a tap, the close button, Escape, a page button) brings page turns back. Real touches go through the
// Chrome DevTools protocol; WebKit has no such thing, so there the hold is dispatched by hand and taps are real.

async function openChapter(page: Page) {
  const hash = await seedLibrary(page, { book: longBook });
  await page.goto(`/ler#${hash}`);
  await page.getByRole("button", { name: "Mostrar controles de leitura" }).waitFor({ state: "attached" });
  let frame: Frame | undefined;
  await expect.poll(async () => {
    frame = page.frames().find(item => item.url().startsWith("blob:"));
    return frame ? await frame.locator("p").count().catch(() => 0) : 0;
  }).toBeGreaterThan(0);
  await page.waitForTimeout(600);
  return frame!;
}

const pageNumber = (page: Page) => page.locator("foliate-view").evaluate(view => (view as unknown as { renderer: { page: number } }).renderer.page);
const selectedText = (frame: Frame) => frame.evaluate(chapterSelection);
const selectionMenu = (page: Page) => page.getByRole("dialog", { name: "Ações do trecho selecionado" }).or(page.getByLabel("Ações do trecho selecionado"));

/** A word on the visible page, in page coordinates (the chapter is laid out in columns, so most words are off screen). */
async function wordOnPage(page: Page, frame: Frame, index: number) {
  const bounds = (await (await frame.frameElement()).boundingBox())!;
  const size = page.viewportSize()!;
  const words = await frame.evaluate(({ bx, by, width, height }) => {
    const found: { x: number; y: number }[] = [];
    for (const paragraph of document.querySelectorAll("p")) {
      const node = paragraph.firstChild!;
      for (const match of node.textContent!.matchAll(/[\p{L}\p{M}]+/gu)) {
        const range = document.createRange();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        const rect = range.getBoundingClientRect();
        const left = bx + rect.left, top = by + rect.top;
        if (rect.width && left >= 24 && left + rect.width <= width && top >= 0 && top + rect.height <= height) {
          found.push({ x: left + rect.width / 2, y: top + rect.height / 2 });
        }
      }
    }
    return found;
  }, { bx: bounds.x, by: bounds.y, width: size.width, height: size.height });
  return words[index];
}


/**
 * A word on the page whose line is clear of the selection menu (which sits over the chapter), so a touch there reaches
 * the text. The check that the touch lands on the chapter keeps a "nothing happened" assertion honest.
 */
async function wordClearOfMenu(page: Page, frame: Frame) {
  const menu = (await selectionMenu(page).boundingBox())!;
  const bounds = (await (await frame.frameElement()).boundingBox())!;
  const size = page.viewportSize()!;
  const words = await frame.evaluate(({ bx, by, width, height }) => {
    const found: { x: number; y: number; top: number; bottom: number }[] = [];
    for (const paragraph of document.querySelectorAll("p")) {
      const node = paragraph.firstChild!;
      for (const match of node.textContent!.matchAll(/[\p{L}\p{M}]+/gu)) {
        const range = document.createRange();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        const rect = range.getBoundingClientRect();
        const left = bx + rect.left, top = by + rect.top;
        if (rect.width && left >= 24 && left + rect.width <= width && top >= 0 && top + rect.height <= height) {
          found.push({ x: left + rect.width / 2, y: top + rect.height / 2, top, bottom: top + rect.height });
        }
      }
    }
    return found;
  }, { bx: bounds.x, by: bounds.y, width: size.width, height: size.height });
  const clear = words.find(word => word.bottom < menu.y - 6 || word.top > menu.y + menu.height + 6);
  if (!clear) throw new Error("No line of text is clear of the selection menu");
  return { x: clear.x, y: clear.y };
}

class Finger {
  constructor(private cdp: CDPSession, private page: Page) {}
  private send(type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel", x: number, y: number) {
    return this.cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" || type === "touchCancel" ? [] : [{ x: Math.round(x), y: Math.round(y), id: 1 }] });
  }
  down(x: number, y: number) { return this.send("touchStart", x, y); }
  move(x: number, y: number) { return this.send("touchMove", x, y); }
  up(x = 0, y = 0) { return this.send("touchEnd", x, y); }
  cancel() { return this.send("touchCancel", 0, 0); }
  async tap(x: number, y: number) {
    await this.down(x, y);
    await this.page.waitForTimeout(60);
    await this.up(x, y);
  }
  async swipeLeft(y: number) {
    const width = this.page.viewportSize()!.width;
    await this.down(width * 0.85, y);
    for (let step = 1; step <= 8; step++) {
      await this.move(width * 0.85 - step * width * 0.09, y);
      await this.page.waitForTimeout(16);
    }
    await this.up(width * 0.13, y);
    await this.page.waitForTimeout(700);
  }
  /** A press that selects the word under it, then lets go. */
  async hold(point: { x: number; y: number }) {
    await this.down(point.x, point.y);
    await expect.poll(() => this.page.frames().find(item => item.url().startsWith("blob:"))!.evaluate(chapterSelection)).not.toBe("");
    await this.up(point.x, point.y);
    await expect(selectionMenu(this.page)).toBeVisible();
  }
}

async function start(page: Page, browserName: string) {
  test.skip(browserName !== "chromium" || !test.info().project.use.hasTouch, "touches are driven through the Chrome DevTools protocol on a touch device");
  const frame = await openChapter(page);
  const finger = new Finger(await page.context().newCDPSession(page), page);
  return { frame, finger };
}

test("without a selection a swipe turns the page", async ({ page, browserName }) => {
  const { frame, finger } = await start(page, browserName);
  const target = await wordOnPage(page, frame, 12);
  expect(await pageNumber(page)).toBe(1);
  await finger.swipeLeft(target.y);
  expect(await pageNumber(page)).toBe(2);
});

test("a swipe does not turn the page while a selection is open, and a tap ends the selection and gives it back", async ({ page, browserName }) => {
  const { frame, finger } = await start(page, browserName);
  const word = await wordOnPage(page, frame, 40);
  await finger.hold(word);
  const other = await wordClearOfMenu(page, frame);

  const before = await pageNumber(page);
  const chosen = await selectedText(frame);
  await finger.swipeLeft(other.y);
  expect(await pageNumber(page)).toBe(before);
  expect(await selectedText(frame)).toBe(chosen);
  await expect(selectionMenu(page)).toBeVisible();

  await finger.tap(other.x, other.y);
  await expect.poll(() => selectedText(frame)).toBe("");
  await expect(selectionMenu(page)).toHaveCount(0);
  expect(await pageNumber(page)).toBe(before);

  // Right away, with no wait: the page turns again.
  await finger.swipeLeft(other.y);
  expect(await pageNumber(page)).toBe(before + 1);
});

test("dragging while holding extends the selection and never turns the page", async ({ page, browserName }) => {
  const { frame, finger } = await start(page, browserName);
  const word = await wordOnPage(page, frame, 40);
  const width = page.viewportSize()!.width;
  await finger.down(word.x, word.y);
  await expect.poll(() => selectedText(frame)).not.toBe("");
  const before = await pageNumber(page);
  for (let step = 1; step <= 14; step++) {
    await finger.move(Math.min(width - 2, word.x + step * 24), word.y);
    await page.waitForTimeout(40);
  }
  expect((await selectedText(frame)).split(/\s+/).length).toBeGreaterThan(1);
  await page.waitForTimeout(1_200);
  expect(await pageNumber(page)).toBe(before);
  await finger.up(width - 2, word.y);
  await expect(selectionMenu(page)).toBeVisible();
  expect(await pageNumber(page)).toBe(before);
});

test("a hold on the last words of the page does not turn it by itself", async ({ page, browserName }) => {
  const { frame, finger } = await start(page, browserName);
  const bounds = (await (await frame.frameElement()).boundingBox())!;
  const size = page.viewportSize()!;
  const last = await frame.evaluate(({ bx, by, width, height }) => {
    let found: { x: number; y: number } | undefined;
    for (const paragraph of document.querySelectorAll("p")) {
      const node = paragraph.firstChild!;
      for (const match of node.textContent!.matchAll(/[\p{L}\p{M}]+/gu)) {
        const range = document.createRange();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        const rect = range.getBoundingClientRect();
        const left = bx + rect.left, top = by + rect.top;
        if (rect.width && left >= 24 && left + rect.width <= width && top >= 0 && top + rect.height <= height) {
          found = { x: left + rect.width / 2, y: top + rect.height / 2 };
        }
      }
    }
    return found!;
  }, { bx: bounds.x, by: bounds.y, width: size.width, height: size.height });
  const before = await pageNumber(page);
  await finger.hold(last);
  await page.waitForTimeout(1_800);
  expect(await pageNumber(page)).toBe(before);
  expect(await selectedText(frame)).not.toBe("");
});

test("Android cancels the touch after the hold: the selection stays, swipes stay off, a tap gives them back", async ({ page, browserName }) => {
  const { frame, finger } = await start(page, browserName);
  const word = await wordOnPage(page, frame, 40);
  await finger.down(word.x, word.y);
  await expect.poll(() => selectedText(frame)).not.toBe("");
  await finger.cancel();
  await expect(selectionMenu(page)).toBeVisible();
  const other = await wordClearOfMenu(page, frame);

  const before = await pageNumber(page);
  await finger.swipeLeft(other.y);
  expect(await pageNumber(page)).toBe(before);
  expect(await selectedText(frame)).not.toBe("");

  await finger.tap(other.x, other.y);
  await expect.poll(() => selectedText(frame)).toBe("");
  await finger.swipeLeft(other.y);
  expect(await pageNumber(page)).toBe(before + 1);
});

test("the close button ends the selection and swipes work again", async ({ page, browserName }) => {
  const { frame, finger } = await start(page, browserName);
  const word = await wordOnPage(page, frame, 40);
  const other = await wordOnPage(page, frame, 10);
  await finger.hold(word);
  await selectionMenu(page).getByRole("button", { name: "Cancelar" }).click();
  await expect(selectionMenu(page)).toHaveCount(0);
  expect(await selectedText(frame)).toBe("");
  await finger.swipeLeft(other.y);
  expect(await pageNumber(page)).toBe(2);
});

test("Escape ends the selection and swipes work again", async ({ page, browserName }) => {
  const { frame, finger } = await start(page, browserName);
  const word = await wordOnPage(page, frame, 40);
  const other = await wordOnPage(page, frame, 10);
  await finger.hold(word);
  await page.keyboard.press("Escape");
  await expect(selectionMenu(page)).toHaveCount(0);
  await finger.swipeLeft(other.y);
  expect(await pageNumber(page)).toBe(2);
});

test("a tap in a turning zone with a selection open ends it without turning, and the next tap turns", async ({ page, browserName }) => {
  const { frame, finger } = await start(page, browserName);
  const word = await wordOnPage(page, frame, 40);
  const width = page.viewportSize()!.width;
  const y = word.y + 90;
  await finger.hold(word);
  const before = await pageNumber(page);
  await finger.tap(width * 0.9, y);
  await expect.poll(() => selectedText(frame)).toBe("");
  expect(await pageNumber(page)).toBe(before);
  await finger.tap(width * 0.9, y);
  await expect.poll(() => pageNumber(page)).toBe(before + 1);
});

test("the page buttons still turn the page when the controls are open", async ({ page, browserName }) => {
  const { frame, finger } = await start(page, browserName);
  const word = await wordOnPage(page, frame, 40);
  await page.getByRole("button", { name: "Mostrar controles de leitura" }).click();
  await finger.hold(word);
  await page.getByRole("button", { name: "Próxima página" }).click();
  await expect.poll(() => pageNumber(page)).toBe(2);
  await expect.poll(() => selectedText(frame)).toBe("");
});

// WebKit (the iPhone engine): the hold is dispatched by hand, the taps are real touches.
test("on the iPhone engine a tap ends an open selection without turning the page", async ({ page, browserName }) => {
  test.skip(browserName !== "webkit", "tested in WebKit, the iPhone engine");
  const frame = await openChapter(page);
  await frame.evaluate(() => {
    const send = (type: string, x: number, y: number) => {
      const target = document.elementFromPoint(x, y) ?? document.body;
      const touch = { identifier: 1, target, clientX: x, clientY: y, screenX: x, screenY: y };
      const event = new Event(type, { bubbles: true, cancelable: true, composed: true });
      const list = type === "touchend" ? [] : [touch];
      Object.defineProperties(event, { touches: { value: list }, targetTouches: { value: list }, changedTouches: { value: [touch] } });
      target.dispatchEvent(event);
    };
    const pointer = (type: string, x: number, y: number) => (document.elementFromPoint(x, y) ?? document.body).dispatchEvent(
      new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: "touch", isPrimary: true, clientX: x, clientY: y }));
    Object.assign(window, {
      fingerDown: (x: number, y: number) => { pointer("pointerdown", x, y); send("touchstart", x, y); },
      fingerUp: (x: number, y: number) => { pointer("pointerup", x, y); send("touchend", x, y); },
    });
  });
  const bounds = (await (await frame.frameElement()).boundingBox())!;
  const word = await frame.evaluate(() => {
    const text = document.querySelector("p")!.firstChild!;
    const match = [...text.textContent!.matchAll(/[\p{L}\p{M}]+/gu)][5];
    const range = document.createRange();
    range.setStart(text, match.index);
    range.setEnd(text, match.index + match[0].length);
    const rect = range.getBoundingClientRect();
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  });
  await frame.evaluate(({ x, y }) => (window as never as { fingerDown: (x: number, y: number) => void }).fingerDown(x, y), word);
  await page.waitForTimeout(700);
  await frame.evaluate(({ x, y }) => (window as never as { fingerUp: (x: number, y: number) => void }).fingerUp(x, y), word);
  await expect(selectionMenu(page)).toBeVisible();

  const before = await pageNumber(page);
  const width = page.viewportSize()!.width;
  await page.touchscreen.tap(width * 0.9, bounds.y + word.y + 90);
  await expect.poll(() => selectedText(frame)).toBe("");
  expect(await pageNumber(page)).toBe(before);
  await page.touchscreen.tap(width * 0.9, bounds.y + word.y + 90);
  await expect.poll(() => pageNumber(page)).toBe(before + 1);
});
