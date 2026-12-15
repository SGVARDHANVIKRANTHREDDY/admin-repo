import { describe, expect, it } from "vitest";
import { checkUpload, objectKey } from "./rules";

describe("upload rules", () => {
  it("accepts allowed images under the limit", () => {
    expect(checkUpload("avatar", { type: "image/png", size: 1000 }).ok).toBe(true);
  });
  it("rejects wrong MIME types and oversize files", () => {
    expect(checkUpload("avatar", { type: "image/svg+xml", size: 1000 }).ok).toBe(false);
    expect(checkUpload("avatar", { type: "image/png", size: 50 * 1024 * 1024 }).ok).toBe(false);
  });
  it("builds keys that ignore client filenames", () => {
    expect(objectKey("projectImage", "user-1", "image/png", "../../etc/passwd")).toMatch(
      /^projectImage\/user-1\/\d{4}\/\d{2}\/[0-9a-f-]+\.png$/,
    );
  });
});
