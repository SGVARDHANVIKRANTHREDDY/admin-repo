import { inboundEmailSchema } from "@buildx/validators";
import { describe, expect, it } from "vitest";
import { toPayload } from "./normalize";

describe("toPayload", () => {
  it("produces a payload the admin webhook accepts", () => {
    const payload = toPayload(
      {
        headers: [],
        messageId: "<abc@example.com>",
        from: { address: "Student@SVCE.ac.in", name: "A Student" },
        to: [{ address: "team@buildxsvce.me", name: "" }],
        cc: [],
        subject: " Hello ",
        text: "hi",
        attachments: [],
        references: "<r1@x> <r2@x>",
        inReplyTo: "<r2@x>",
      } as never,
      { from: "student@svce.ac.in", to: "team@buildxsvce.me" },
      {
        rawKey: "inboundRaw/2026/12/x.eml",
        attachments: [],
        receivedAt: "2026-12-04T10:00:00.000Z",
        spamScore: null,
      },
    );
    expect(inboundEmailSchema.parse(payload).from.address).toBe("student@svce.ac.in");
    expect(payload.subject).toBe("Hello");
    expect(payload.references).toEqual(["<r1@x>", "<r2@x>"]);
  });

  it("adds the envelope recipient for BCC'd mail", () => {
    const payload = toPayload(
      {
        headers: [],
        from: { address: "x@y.com", name: "" },
        to: [{ address: "someone@else.com", name: "" }],
        attachments: [],
      } as never,
      { from: "x@y.com", to: "support@buildxsvce.me" },
      { rawKey: "k", attachments: [], receivedAt: "2026-12-04T10:00:00.000Z", spamScore: null },
    );
    expect(payload.to[0]!.address).toBe("support@buildxsvce.me");
  });
});
