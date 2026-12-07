import type { JWT } from "next-auth/jwt";
import { describe, expect, it, vi } from "vitest";
import { createAuthCallbacks, USER_RECHECK_MS, type AuthCallbackDeps } from "./callbacks";

const NOW = 1_700_000_000_000;

function setup(overrides: Partial<AuthCallbackDeps> = {}) {
  const deps: AuthCallbackDeps = {
    upsertGoogleUser: vi.fn(async () => ({ id: "db-user", role: "competitor" as const, authVersion: 3 })),
    findUserById: vi.fn(async () => ({ role: "competitor" as const, authVersion: 1 })),
    now: () => NOW,
    ...overrides,
  };
  return { deps, callbacks: createAuthCallbacks(deps) };
}

describe("signIn", () => {
  it("lets credentials sign-ins through without touching Google", async () => {
    const { callbacks, deps } = setup();
    expect(await callbacks.signIn({ account: { provider: "credentials" }, profile: undefined })).toBe(true);
    expect(deps.upsertGoogleUser).not.toHaveBeenCalled();
  });

  it("rejects a Google sign-in without a verified email", async () => {
    const { callbacks } = setup({ upsertGoogleUser: async () => null });
    expect(await callbacks.signIn({ account: { provider: "google" }, profile: { email: "a@b.c" } })).toBe(false);
  });

  it("accepts a verified Google sign-in", async () => {
    const { callbacks } = setup();
    expect(await callbacks.signIn({ account: { provider: "google" }, profile: { email: "a@b.c" } })).toBe(true);
  });
});

describe("jwt at sign-in", () => {
  it("stores the id, role and authVersion of a credentials user", async () => {
    const { callbacks } = setup();
    const token = await callbacks.jwt({
      token: {} as JWT,
      user: { id: "u1", role: "admin", authVersion: 4 },
      account: { provider: "credentials" },
    });
    expect(token).toMatchObject({ sub: "u1", role: "admin", authVersion: 4, checkedAt: NOW });
  });

  it("defaults a missing authVersion to 0", async () => {
    const { callbacks } = setup();
    const token = await callbacks.jwt({ token: {} as JWT, user: { id: "u1", role: "competitor" } });
    expect(token).toMatchObject({ sub: "u1", authVersion: 0 });
  });

  it("points a Google token at the database row, not the Google subject", async () => {
    const { callbacks } = setup({
      upsertGoogleUser: async () => ({ id: "db-admin", role: "admin", authVersion: 7 }),
    });
    const token = await callbacks.jwt({
      token: { sub: "google-subject" } as JWT,
      user: { id: "google-subject" },
      account: { provider: "google" },
      profile: { email: "a@b.c", email_verified: true },
    });
    expect(token).toMatchObject({ sub: "db-admin", role: "admin", authVersion: 7, checkedAt: NOW });
  });

  it("throws when Google sign-in has no verified email", async () => {
    const { callbacks } = setup({ upsertGoogleUser: async () => null });
    await expect(
      callbacks.jwt({ token: {} as JWT, account: { provider: "google" }, profile: {} }),
    ).rejects.toThrow("verified email");
  });
});

describe("jwt recheck", () => {
  const base = (checkedAt?: number): JWT => ({ sub: "u1", role: "competitor", authVersion: 1, checkedAt });

  it("does not hit the database inside the recheck window", async () => {
    const { callbacks, deps } = setup();
    const token = await callbacks.jwt({ token: base(NOW - USER_RECHECK_MS + 1000) });
    expect(token).toMatchObject({ sub: "u1" });
    expect(deps.findUserById).not.toHaveBeenCalled();
  });

  it("refreshes the role and the timestamp once the window passed (admin propagated)", async () => {
    const { callbacks } = setup({ findUserById: async () => ({ role: "admin", authVersion: 1 }) });
    const token = await callbacks.jwt({ token: base(NOW - USER_RECHECK_MS - 1) });
    expect(token).toMatchObject({ role: "admin", checkedAt: NOW });
  });

  it("rechecks a token that has no timestamp yet", async () => {
    const { callbacks, deps } = setup();
    await callbacks.jwt({ token: base(undefined) });
    expect(deps.findUserById).toHaveBeenCalledWith("u1");
  });

  it("ends the session when the user was deleted", async () => {
    const { callbacks } = setup({ findUserById: async () => null });
    expect(await callbacks.jwt({ token: base(NOW - USER_RECHECK_MS - 1) })).toBeNull();
  });

  it("ends the session when the authVersion is stale", async () => {
    const { callbacks } = setup({ findUserById: async () => ({ role: "competitor", authVersion: 2 }) });
    expect(await callbacks.jwt({ token: base(NOW - USER_RECHECK_MS - 1) })).toBeNull();
  });

  it("treats a token minted before authVersion existed as version 0", async () => {
    const { callbacks } = setup({ findUserById: async () => ({ role: "competitor", authVersion: 0 }) });
    const legacy: JWT = { sub: "u1", role: "competitor", checkedAt: NOW - USER_RECHECK_MS - 1 };
    expect(await callbacks.jwt({ token: legacy })).not.toBeNull();
  });

  it("ends the session when the token has no subject", async () => {
    const { callbacks } = setup();
    expect(await callbacks.jwt({ token: { checkedAt: 0 } as JWT })).toBeNull();
  });
});

describe("session", () => {
  const shell = () => ({ user: { id: "", role: "competitor" as "competitor" | "admin" } });

  it("copies the id and an admin role from the token", () => {
    const { callbacks } = setup();
    const session = callbacks.session({ session: shell(), token: { sub: "u1", role: "admin" } as JWT });
    expect(session.user).toEqual({ id: "u1", role: "admin" });
  });

  it("falls back to competitor for a missing or unknown role", () => {
    const { callbacks } = setup();
    expect(callbacks.session({ session: shell(), token: { sub: "u1" } as JWT }).user.role).toBe("competitor");
    expect(
      callbacks.session({ session: shell(), token: { sub: "u1", role: "root" as never } as JWT }).user.role,
    ).toBe("competitor");
  });
});
