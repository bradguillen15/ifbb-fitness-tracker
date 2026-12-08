import { describe, expect, it } from "vitest";
import { shouldShowIosHint } from "./IosInstallHint";

const SAFARI_IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const CHROME_IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1";
const DESKTOP_CHROME =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

describe("shouldShowIosHint", () => {
  it("shows on iOS Safari outside standalone mode", () => {
    expect(shouldShowIosHint({ userAgent: SAFARI_IPHONE, maxTouchPoints: 5 }, false)).toBe(true);
  });
  it("shows on iPadOS Safari, which reports as a Mac with touch", () => {
    const ua = SAFARI_IPHONE.replace("iPhone; CPU iPhone OS 17_0 like Mac OS X", "Macintosh; Intel Mac OS X 10_15_7");
    expect(shouldShowIosHint({ userAgent: ua, maxTouchPoints: 5 }, false)).toBe(true);
  });
  it("hides when already installed", () => {
    expect(shouldShowIosHint({ userAgent: SAFARI_IPHONE, maxTouchPoints: 5, standalone: true }, false)).toBe(false);
    expect(shouldShowIosHint({ userAgent: SAFARI_IPHONE, maxTouchPoints: 5 }, true)).toBe(false);
  });
  it("hides on other iOS browsers and on desktop", () => {
    expect(shouldShowIosHint({ userAgent: CHROME_IPHONE, maxTouchPoints: 5 }, false)).toBe(false);
    expect(shouldShowIosHint({ userAgent: DESKTOP_CHROME, maxTouchPoints: 0 }, false)).toBe(false);
  });
});
