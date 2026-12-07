import { describe, expect, it } from "vitest";
import { IFBB_LINKS } from "./ifbbLinks";

describe("IFBB_LINKS", () => {
  it("uses https URLs on the official domain", () => {
    for (const link of IFBB_LINKS) {
      const url = new URL(link.href);
      expect(url.protocol).toBe("https:");
      expect(url.hostname).toBe("ifbbfitnesschallenge.com");
    }
  });

  it("has unique ids and hrefs", () => {
    expect(new Set(IFBB_LINKS.map((l) => l.id)).size).toBe(IFBB_LINKS.length);
    expect(new Set(IFBB_LINKS.map((l) => l.href)).size).toBe(IFBB_LINKS.length);
  });

  it("includes the events calendar", () => {
    expect(IFBB_LINKS.find((l) => l.id === "events")?.href).toBe(
      "https://ifbbfitnesschallenge.com/events/list/",
    );
  });
});
