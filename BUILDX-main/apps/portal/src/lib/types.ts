export type ProjectStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "revision_required"
  | "approved"
  | "published"
  | "featured"
  | "rejected";

export type ProjectKind = "solo" | "team";

export type DepartmentOption = {
  id: string;
  code: string;
  name: string;
};

export type TagOption = {
  slug: string;
  name: string;
  kind: "category" | "domain" | "award";
};

export type TechOption = {
  slug: string;
  name: string;
};

export type StudentProfile = {
  id: string;
  fullName: string;
  handle: string;
  email: string;
  rollNumber: string;
  departmentCode: string;
  graduationYear: number;
  bio: string;
  avatarUrl: string | null;
  githubUrl: string;
  linkedinUrl: string;
  portfolioUrl: string;
  visibility: "public" | "campus" | "private";
  openToCollab: boolean;
  skills: string[];
};

export type ProjectMemberItem = {
  id: string;
  name: string;
  rollNumber: string | null;
  handle: string | null;
  avatarUrl: string | null;
  departmentCode: string | null;
  role: "lead" | "member";
  roleLabel: string;
};

export type ProjectReviewFeedback = {
  id: string;
  decision: "approve" | "request_revision" | "reject";
  feedback: string;
  requiredChanges: string[];
  totalScore: number | null;
  createdAt: string;
};

export type ProjectHistoryItem = {
  id: string;
  toStatus: ProjectStatus;
  note: string | null;
  createdAt: string;
};

export type ProjectInviteItem = {
  id: string;
  teamId: string;
  teamName: string;
  projectId: string | null;
  projectTitle: string | null;
  email: string;
  inviteeName: string | null;
  roleLabel: string | null;
  invitedByName: string;
  status: "pending" | "accepted" | "declined" | "expired";
  expiresAt: string;
};

export type StudentProject = {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  problem: string;
  solution: string;
  impact: string;
  kind: ProjectKind;
  status: ProjectStatus;
  ownerId: string;
  departmentCode: string;
  academicYearLabel: string;
  repoUrl: string | null;
  demoUrl: string | null;
  videoUrl: string | null;
  coverUrl: string | null;
  images: { url: string; alt: string | null }[];
  links: { id: string; label: string; url: string }[];
  tags: { name: string; slug: string; kind: string }[];
  techs: string[];
  members: ProjectMemberItem[];
  upvoteCount: number;
  upvotedByMe: boolean;
  readinessScore: number | null;
  verifiedBy: string | null;
  submittedAt: string | null;
  publishedAt: string | null;
  featuredAt: string | null;
  createdAt: string;
  updatedAt: string;
  history: ProjectHistoryItem[];
  latestReview: ProjectReviewFeedback | null;
};

export type StudentComment = {
  id: string;
  projectId: string;
  parentId: string | null;
  body: string;
  createdAt: string;
  author: {
    id: string;
    name: string;
    rollNumber: string | null;
    handle: string | null;
    avatarUrl: string | null;
    departmentCode: string | null;
  };
  likeCount: number;
  likedByMe: boolean;
  replies: StudentComment[];
};

export type NetworkPeer = {
  id: string;
  fullName: string;
  rollNumber: string;
  handle: string;
  avatarUrl: string | null;
  bio: string;
  departmentCode: string;
  departmentName: string;
  graduationYear: number;
  skills: string[];
  openToCollab: boolean;
  isFollowing: boolean;
  followsYou: boolean;
};

export type StudentTeam = {
  id: string;
  name: string;
  slug: string;
  description: string;
  departmentCode: string | null;
  myRole: "lead" | "member";
  members: {
    id: string;
    name: string;
    rollNumber: string;
    role: "lead" | "member";
    roleLabel: string;
  }[];
};

export type GuidanceReply = {
  id: string;
  authorName: string;
  authorRole: "Mentor" | "Admin" | "Student";
  body: string;
  createdAt: string;
};

export type GuidanceRequest = {
  id: string;
  number: number;
  subject: string;
  departmentCode: string;
  projectId: string | null;
  projectTitle: string | null;
  abstract: string;
  contactPhone: string | null;
  repoUrl: string | null;
  status: "open" | "pending" | "resolved" | "closed";
  createdAt: string;
  updatedAt: string;
  messages: GuidanceReply[];
};

export type CampusEvent = {
  id: string;
  slug: string;
  title: string;
  type: "hackathon" | "workshop" | "demo_day" | "seminar";
  summary: string;
  startsAt: string;
  endsAt: string;
  venue: string | null;
  isOnline: boolean;
  capacity: number;
  registeredCount: number;
  registrationUrl: string | null;
  myRegistration: {
    status: "registered" | "waitlisted" | "cancelled";
    ticketCode: string;
  } | null;
};

export type StudentCertificate = {
  id: string;
  code: string;
  title: string;
  recipientName: string;
  status: "valid" | "revoked";
  issuedAt: string;
  eventTitle: string | null;
  projectTitle: string | null;
  hash: string;
};

export type PortalNotification = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  href: string | null;
  readAt: string | null;
  createdAt: string;
};

export type NotificationPreferenceItem = {
  eventType: string;
  label: string;
  description: string;
  inApp: boolean;
  email: boolean;
  digest: boolean;
};

export type FaqItem = {
  id: string;
  question: string;
  answer: string;
};

export type SupportSubmission = {
  id: string;
  number: number;
  name: string;
  email: string;
  role: string;
  message: string;
  createdAt: string;
};
