// Canonical domains for BuildX. Runtime code reads these from env (see .env.example);
// this file is the documented source of truth for defaults.
export const site = {
  name: "BuildX",
  rootDomain: "buildxsvce.me",
  appDomain: "app.buildxsvce.me",
  adminDomain: "admin.buildxsvce.me",
  cdnDomain: "cdn.buildxsvce.me",
  mailSendDomain: "mail.buildxsvce.me",
  inboundDomain: "buildxsvce.me",
  collegeEmailDomains: ["svce.edu.in"],
  poweredBy: "Powered by GDG on Campus SVCE · Backed by CSM, SVCE",
};
