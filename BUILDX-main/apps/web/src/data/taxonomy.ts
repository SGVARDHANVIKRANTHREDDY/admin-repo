import { DepartmentCode, ProjectCategory } from "../types";

export const DEPARTMENTS: {
  code: DepartmentCode;
  label: string;
  fullName: string;
}[] = [
  { code: "CSM", label: "CSM (AI & ML)", fullName: "Computer Science & AI/ML" },
  { code: "CSC", label: "CSC (Cybersecurity)", fullName: "Cybersecurity" },
  { code: "CSD", label: "CSD (Data Science)", fullName: "Data Science" },
  { code: "CSE", label: "CSE", fullName: "Computer Science & Engineering" },
  { code: "IT", label: "IT", fullName: "Information Technology" },
  { code: "EEE", label: "EEE", fullName: "Electrical & Electronics" },
  { code: "ECE", label: "ECE", fullName: "Electronics & Communication" },
  { code: "MECH", label: "MECH", fullName: "Mechanical Engineering" },
  { code: "CIVIL", label: "CIVIL", fullName: "Civil Engineering" },
];

export const CATEGORIES: ProjectCategory[] = [
  "AI/ML",
  "IoT",
  "Cybersecurity",
  "Healthcare",
  "Sustainability",
  "EdTech",
  "Robotics",
  "Software",
  "Hardware",
  "Web",
];
