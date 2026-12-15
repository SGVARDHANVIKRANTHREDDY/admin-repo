import { describe, expect, it } from "vitest";
import { certificateJobSchema } from "./certificates";

describe("certificateJobSchema", () => {
  it("accepts the message shape the admin action enqueues", () => {
    const id = "00000000-0000-4000-8000-000000000001";
    expect(
      certificateJobSchema.parse({
        templateId: id,
        title: "Winner",
        recipientId: id,
        eventId: null,
        projectId: null,
        identityId: null,
        attachPdf: false,
        issuedBy: id,
      }).title,
    ).toBe("Winner");
  });
  it("rejects malformed messages", () => {
    expect(certificateJobSchema.safeParse({ title: "x" }).success).toBe(false);
  });
});
