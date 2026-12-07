import { describe, expect, it } from "vitest";
import { en } from "./en";
import { es } from "./es";

/** Flattens a dictionary into dotted paths, tagging functions with their arity. */
function shape(node: unknown, prefix = ""): string[] {
  if (typeof node === "function") return [`${prefix}()${node.length}`];
  if (typeof node === "string") return [prefix];
  return Object.entries(node as Record<string, unknown>).flatMap(([key, value]) =>
    shape(value, prefix ? `${prefix}.${key}` : key),
  );
}

describe("dictionaries", () => {
  it("expose exactly the same keys in es and en", () => {
    expect(shape(en).sort()).toEqual(shape(es).sort());
  });

  it("take the same arguments for every parameterised string", () => {
    expect(shape(en).filter((p) => p.includes("()"))).toEqual(shape(es).filter((p) => p.includes("()")));
  });

  it("have no empty strings", () => {
    const empty = (node: unknown): boolean =>
      typeof node === "string"
        ? node.trim() === ""
        : typeof node === "object" && node !== null && Object.values(node).some(empty);
    expect(empty(es)).toBe(false);
    expect(empty(en)).toBe(false);
  });

  it("render plurals and parameters in both languages", () => {
    expect(es.common.sessions(1)).toBe("1 sesión");
    expect(es.common.sessions(2)).toBe("2 sesiones");
    expect(en.common.sessions(1)).toBe("1 session");
    expect(en.common.sessions(2)).toBe("2 sessions");
    expect(en.guest.uploadedMessage(2, 1)).toContain("2 sessions were uploaded");
    expect(es.guest.uploadedMessage(1, 0)).toContain("Se subió 1 sesión");
  });
});
