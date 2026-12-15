import { describe, expect, it } from "vitest";
import { signPayload, verifySignature } from "./hmac";

describe("inbound webhook HMAC", () => {
  const secret = "test-secret";
  const body = JSON.stringify({ hello: "world" });

  it("round-trips", async () => {
    const header = await signPayload(secret, body);
    expect(await verifySignature(secret, body, header)).toBe(true);
  });
  it("rejects tampered bodies and wrong secrets", async () => {
    const header = await signPayload(secret, body);
    expect(await verifySignature(secret, `${body} `, header)).toBe(false);
    expect(await verifySignature("other", body, header)).toBe(false);
  });
  it("rejects stale timestamps (replay protection)", async () => {
    const old = Math.floor(Date.now() / 1000) - 3600;
    const header = await signPayload(secret, body, old);
    expect(await verifySignature(secret, body, header)).toBe(false);
  });
});
