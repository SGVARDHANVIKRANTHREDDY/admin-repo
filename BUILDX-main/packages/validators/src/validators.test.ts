import { describe, expect, it } from "vitest";
import { collegeEmail } from "./common";
import { PROJECT_TRANSITIONS } from "./enums";
import { DEFAULT_ROLE_PERMISSIONS } from "./permissions";
import { createProjectSchema, reviewProjectSchema } from "./project";

const id = "00000000-0000-4000-8000-000000000001";

describe("collegeEmail", () => {
  const schema = collegeEmail(["svce.ac.in"]);
  it("accepts and normalises college addresses", () => {
    expect(schema.parse("  Student@SVCE.ac.in ")).toBe("student@svce.ac.in");
  });
  it("rejects other domains, including look-alikes", () => {
    expect(schema.safeParse("someone@gmail.com").success).toBe(false);
    expect(schema.safeParse("x@svce.ac.in.evil.com").success).toBe(false);
  });
});

describe("project state machine", () => {
  it("only lets archived be terminal", () => {
    expect(PROJECT_TRANSITIONS.archived).toEqual([]);
    expect(PROJECT_TRANSITIONS.draft).toContain("submitted");
    expect(PROJECT_TRANSITIONS.draft).not.toContain("published");
  });
});

describe("permissions", () => {
  it("students can never review or publish", () => {
    expect(DEFAULT_ROLE_PERMISSIONS.student).not.toContain("projects:review");
    expect(DEFAULT_ROLE_PERMISSIONS.student).not.toContain("projects:publish");
  });
  it("partners cannot read unpublished projects", () => {
    expect(DEFAULT_ROLE_PERMISSIONS.partner).not.toContain("projects:read");
  });
});

describe("project schemas", () => {
  it("lower-cases and caps teammate invites", () => {
    const base = {
      title: "StudySync",
      tagline: "Plan study groups in seconds",
      departmentId: id,
      kind: "team" as const,
    };
    expect(
      createProjectSchema.parse({ ...base, inviteEmails: ["A@SVCE.AC.IN"] }).inviteEmails,
    ).toEqual(["a@svce.ac.in"]);
    expect(
      createProjectSchema.safeParse({ ...base, inviteEmails: Array(9).fill("a@svce.ac.in") })
        .success,
    ).toBe(false);
  });
  it("requires feedback or changes when requesting a revision", () => {
    const review = {
      projectId: id,
      decision: "request_revision" as const,
      scores: [{ criterionKey: "impact", score: 5 }],
    };
    expect(reviewProjectSchema.safeParse(review).success).toBe(false);
    expect(reviewProjectSchema.safeParse({ ...review, feedback: "Add a demo video" }).success).toBe(
      true,
    );
  });
});
