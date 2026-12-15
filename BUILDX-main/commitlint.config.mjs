/** Conventional Commits; scope = app or package name (e.g. feat(admin): add rubric). */
export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "scope-enum": [
      2,
      "always",
      [
        "web",
        "portal",
        "admin",
        "ui",
        "config",
        "db",
        "auth",
        "validators",
        "email",
        "notifications",
        "storage",
        "certificates",
        "analytics",
        "utils",
        "jobs",
        "inbound-worker",
        "supabase",
        "ci",
        "docs",
        "deps",
        "repo",
      ],
    ],
  },
};
