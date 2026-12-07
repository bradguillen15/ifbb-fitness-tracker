import { describe, expect, it } from "vitest";
import { HOME_IMAGES } from "./homeImages";

describe("HOME_IMAGES", () => {
  it("uses https URLs on the Unsplash image host only", () => {
    for (const image of HOME_IMAGES) {
      const url = new URL(image.src);
      expect(url.protocol).toBe("https:");
      expect(url.hostname).toBe("images.unsplash.com");
      expect(url.searchParams.get("w")).not.toBeNull();
    }
  });

  it("credits an author on unsplash.com for every image", () => {
    for (const image of HOME_IMAGES) {
      expect(image.author.trim()).not.toBe("");
      const url = new URL(image.authorUrl);
      expect(url.protocol).toBe("https:");
      expect(url.hostname).toBe("unsplash.com");
    }
  });

  it("has unique ids, urls and alt keys", () => {
    for (const key of ["id", "src", "altKey"] as const) {
      expect(new Set(HOME_IMAGES.map((i) => i[key])).size).toBe(HOME_IMAGES.length);
    }
  });
});
