import { afterEach, describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("safeNext", () => {
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_ADMIN_URL;
  });
  it("allows relative paths", () => expect(safeNext("/projects?x=1")).toBe("/projects?x=1"));
  it("blocks protocol-relative and backslash tricks", () => {
    expect(safeNext("//evil.com")).toBe("/");
    expect(safeNext("/\\evil.com")).toBe("/");
    expect(safeNext("https://evil.com")).toBe("/");
  });
  it("allows the admin origin only", () => {
    process.env.NEXT_PUBLIC_ADMIN_URL = "https://admin.buildxsvce.me";
    expect(safeNext("https://admin.buildxsvce.me/approvals", "/", true)).toBe(
      "https://admin.buildxsvce.me/approvals",
    );
    expect(safeNext("https://admin.buildxsvce.me/approvals")).toBe("/");
    expect(safeNext("https://admin.buildxsvce.me.evil.com/", "/", true)).toBe("/");
  });
  it("rejects auth-loop destinations", () => {
    expect(safeNext("/login?next=%2F")).toBe("/");
    expect(safeNext("/signup")).toBe("/");
  });
});
