import { describe, expect, it } from "vitest";
import { hasStudentEmailDomain, isVerifiedStudentEmail } from "./email-policy";

describe("student email policy", () => {
  it("accepts only the exact institutional domain", () => {
    expect(hasStudentEmailDomain("student@svce.edu.in")).toBe(true);
    expect(hasStudentEmailDomain("Student@SVCE.EDU.IN")).toBe(true);
    expect(hasStudentEmailDomain("student@cse.svce.edu.in")).toBe(false);
    expect(hasStudentEmailDomain("student@svce.ac.in")).toBe(false);
    expect(hasStudentEmailDomain("student@svce.edu.in.example.com")).toBe(false);
    expect(hasStudentEmailDomain(null)).toBe(false);
  });

  it("requires a Supabase-confirmed email before granting student access", () => {
    expect(isVerifiedStudentEmail("student@svce.edu.in", "2026-12-10T00:00:00Z")).toBe(true);
    expect(isVerifiedStudentEmail("student@svce.edu.in", null)).toBe(false);
    expect(isVerifiedStudentEmail("student@gmail.com", "2026-12-10T00:00:00Z")).toBe(false);
  });
});
