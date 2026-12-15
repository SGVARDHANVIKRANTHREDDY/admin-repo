import { describe, expect, it } from "vitest";
import { sanitizeEmailHtml } from "./sanitize-email";

describe("sanitizeEmailHtml", () => {
  it("removes scripts, event handlers and javascript: links", () => {
    const out = sanitizeEmailHtml(
      `<p onclick="steal()">Hi</p><script>alert(1)</script><img src=x onerror="alert(1)"><a href="javascript:alert(1)">x</a><iframe src="https://evil"></iframe>`,
    );
    expect(out).not.toMatch(/script|onclick|onerror|javascript:|iframe/i);
    expect(out).toContain("<p");
  });
  it("forces links to open safely in a new tab", () => {
    expect(sanitizeEmailHtml(`<a href="https://buildxsvce.me">x</a>`)).toContain(
      'rel="noopener noreferrer nofollow"',
    );
  });
});
