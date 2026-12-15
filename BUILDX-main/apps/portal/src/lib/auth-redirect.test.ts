import { describe, expect, it } from "vitest";
import { resolveRoleRedirect } from "./auth-redirect";

const adminUrl = "https://admin.buildxsvce.me";

describe("resolveRoleRedirect", () => {
  it("sends staff to the admin console by default", () => {
    expect(resolveRoleRedirect(["buildx_admin"], null, adminUrl)).toBe(`${adminUrl}/`);
  });

  it("preserves an admin deep link for staff", () => {
    expect(
      resolveRoleRedirect(["buildx_admin"], `${adminUrl}/approvals?status=pending`, adminUrl),
    ).toBe(`${adminUrl}/approvals?status=pending`);
  });

  it("recognizes the live BuildX administrator role", () => {
    expect(resolveRoleRedirect(["buildx_admin"], null, adminUrl)).toBe(`${adminUrl}/`);
  });

  it("does not grant future staff roles admin access", () => {
    expect(resolveRoleRedirect(["principal"], null, adminUrl)).toBe("/forbidden");
  });

  it("sends students to the student dashboard and rejects admin destinations", () => {
    expect(resolveRoleRedirect(["student"], null, adminUrl)).toBe("/");
    expect(resolveRoleRedirect(["student"], `${adminUrl}/approvals`, adminUrl)).toBe("/");
  });

  it("preserves a safe student deep link", () => {
    expect(resolveRoleRedirect(["student"], "/projects?status=draft", adminUrl)).toBe(
      "/projects?status=draft",
    );
  });
});
