import { describe, expect, it } from "vitest";
import { clientIpFrom } from "./clientIp";

describe("clientIpFrom", () => {
  it("prefers x-vercel-forwarded-for, then x-real-ip, then x-forwarded-for, then unknown", () => {
    const all = { "x-vercel-forwarded-for": "9.9.9.9", "x-real-ip": "3.3.3.3", "x-forwarded-for": "1.1.1.1, 2.2.2.2" };
    expect(clientIpFrom(new Headers(all))).toBe("9.9.9.9");
    expect(clientIpFrom(new Headers({ "x-real-ip": "3.3.3.3", "x-forwarded-for": "1.1.1.1" }))).toBe("3.3.3.3");
    expect(clientIpFrom(new Headers({ "x-forwarded-for": "1.1.1.1, 2.2.2.2" }))).toBe("1.1.1.1");
    expect(clientIpFrom(new Headers())).toBe("unknown");
  });
});
