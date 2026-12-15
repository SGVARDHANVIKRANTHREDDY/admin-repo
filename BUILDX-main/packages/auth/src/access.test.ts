import { describe, expect, it } from "vitest";
import { type Access, can, isStaff } from "./access";

const hod: Access = {
  userId: "u1",
  email: "hod.cse@svce.ac.in",
  roles: [
    {
      role: "hod",
      department_id: "cse",
      institution_id: null,
      permissions: ["projects:approve", "projects:read"],
    },
  ],
  permissions: ["projects:approve", "projects:read"],
};
const admin: Access = {
  userId: "u2",
  email: "admin@svce.ac.in",
  roles: [
    { role: "admin", department_id: null, institution_id: null, permissions: ["projects:approve"] },
  ],
  permissions: ["projects:approve"],
};
const student: Access = {
  userId: "u3",
  email: "s@svce.ac.in",
  roles: [{ role: "student", department_id: null, institution_id: null, permissions: [] }],
  permissions: [],
};

describe("can()", () => {
  it("scopes department roles to their department", () => {
    expect(can(hod, "projects:approve", { departmentId: "cse" })).toBe(true);
    expect(can(hod, "projects:approve", { departmentId: "ece" })).toBe(false);
  });
  it("unscoped roles apply everywhere", () => {
    expect(can(admin, "projects:approve", { departmentId: "ece" })).toBe(true);
  });
  it("an unrelated unscoped role does not widen a scoped permission", () => {
    const mixed: Access = { ...hod, roles: [...hod.roles, ...student.roles] };
    expect(can(mixed, "projects:approve", { departmentId: "ece" })).toBe(false);
  });
  it("students are not staff", () => {
    expect(isStaff(student)).toBe(false);
    expect(isStaff(hod)).toBe(true);
    expect(can(null, "projects:read")).toBe(false);
  });
});
