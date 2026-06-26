import { test, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

const mockCookieStore = {
  get: vi.fn(),
  set: vi.fn(),
  delete: vi.fn(),
};

vi.mock("next/headers", () => ({
  cookies: vi.fn(() => Promise.resolve(mockCookieStore)),
}));

// Imported after mocks are set up
const { createSession, getSession, deleteSession, verifySession } = await import("@/lib/auth");

beforeEach(() => {
  vi.clearAllMocks();
  mockCookieStore.get.mockReturnValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

// --- createSession ---

test("createSession sets an httpOnly cookie named auth-token", async () => {
  await createSession("user-123", "test@example.com");

  expect(mockCookieStore.set).toHaveBeenCalledOnce();
  const [name, _token, options] = mockCookieStore.set.mock.calls[0];
  expect(name).toBe("auth-token");
  expect(typeof _token).toBe("string");
  expect(_token.length).toBeGreaterThan(0);
  expect(options.httpOnly).toBe(true);
  expect(options.path).toBe("/");
  expect(options.sameSite).toBe("lax");
});

test("createSession sets cookie expiry ~7 days in the future", async () => {
  const before = new Date();
  await createSession("user-123", "test@example.com");
  const after = new Date();

  const [, , options] = mockCookieStore.set.mock.calls[0];
  const expires: Date = options.expires;
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

  expect(expires.getTime()).toBeGreaterThanOrEqual(before.getTime() + sevenDaysMs - 1000);
  expect(expires.getTime()).toBeLessThanOrEqual(after.getTime() + sevenDaysMs + 1000);
});

test("createSession issues a valid JWT containing userId and email", async () => {
  await createSession("user-abc", "hello@example.com");

  const [, token] = mockCookieStore.set.mock.calls[0];
  const parts = token.split(".");
  expect(parts).toHaveLength(3);

  const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString());
  expect(payload.userId).toBe("user-abc");
  expect(payload.email).toBe("hello@example.com");
});

// --- getSession ---

test("getSession returns null when no cookie is present", async () => {
  mockCookieStore.get.mockReturnValue(undefined);

  const session = await getSession();
  expect(session).toBeNull();
});

test("getSession returns null for a malformed token", async () => {
  mockCookieStore.get.mockReturnValue({ value: "not.a.valid.jwt" });

  const session = await getSession();
  expect(session).toBeNull();
});

test("getSession returns the session payload for a valid token", async () => {
  await createSession("user-xyz", "user@example.com");
  const [, token] = mockCookieStore.set.mock.calls[0];

  vi.clearAllMocks();
  mockCookieStore.get.mockReturnValue({ value: token });

  const session = await getSession();
  expect(session).not.toBeNull();
  expect(session?.userId).toBe("user-xyz");
  expect(session?.email).toBe("user@example.com");
});

test("getSession returns null for a token signed with a different secret", async () => {
  const { SignJWT } = await import("jose");
  const wrongSecret = new TextEncoder().encode("wrong-secret");
  const token = await new SignJWT({ userId: "u1", email: "e@e.com" })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .sign(wrongSecret);

  mockCookieStore.get.mockReturnValue({ value: token });

  const session = await getSession();
  expect(session).toBeNull();
});

test("getSession returns null for an expired token", async () => {
  const { SignJWT } = await import("jose");
  const secret = new TextEncoder().encode(process.env.JWT_SECRET || "development-secret-key");
  const token = await new SignJWT({ userId: "u1", email: "e@e.com", expiresAt: new Date() })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("0s")
    .sign(secret);

  mockCookieStore.get.mockReturnValue({ value: token });

  const session = await getSession();
  expect(session).toBeNull();
});

// --- deleteSession ---

test("deleteSession deletes the auth-token cookie", async () => {
  await deleteSession();

  expect(mockCookieStore.delete).toHaveBeenCalledOnce();
  expect(mockCookieStore.delete).toHaveBeenCalledWith("auth-token");
});

// --- verifySession ---

test("verifySession returns null when no cookie is on the request", async () => {
  const request = new NextRequest("http://localhost/api/test");

  const session = await verifySession(request);
  expect(session).toBeNull();
});

test("verifySession returns null for a malformed token on the request", async () => {
  const request = new NextRequest("http://localhost/api/test", {
    headers: { cookie: "auth-token=bad.token.value" },
  });

  const session = await verifySession(request);
  expect(session).toBeNull();
});

test("verifySession returns the session payload for a valid token on the request", async () => {
  await createSession("user-req", "req@example.com");
  const [, token] = mockCookieStore.set.mock.calls[0];

  const request = new NextRequest("http://localhost/api/test", {
    headers: { cookie: `auth-token=${token}` },
  });

  const session = await verifySession(request);
  expect(session).not.toBeNull();
  expect(session?.userId).toBe("user-req");
  expect(session?.email).toBe("req@example.com");
});

test("verifySession returns null for a token signed with a different secret", async () => {
  const { SignJWT } = await import("jose");
  const wrongSecret = new TextEncoder().encode("wrong-secret");
  const token = await new SignJWT({ userId: "u1", email: "e@e.com" })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .sign(wrongSecret);

  const request = new NextRequest("http://localhost/api/test", {
    headers: { cookie: `auth-token=${token}` },
  });

  const session = await verifySession(request);
  expect(session).toBeNull();
});
