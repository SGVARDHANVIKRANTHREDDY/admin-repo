export type AppRoute =
  | "landing"
  | "login"
  | "signup"
  | "dashboard"
  | "projects"
  | "project-details"
  | "upload"
  | "guidance-request"
  | "explore"
  | "contact"
  | "notifications"
  | "profile"
  | "my-projects"
  | "guidance-requests"
  | "following"
  | "followers"
  | "edit-profile"
  | "change-password";

export type UserRole = "public" | "student" | "admin";

export type DepartmentCode =
  "CSM" | "CSC" | "CSD" | "CSE" | "IT" | "EEE" | "ECE" | "MECH" | "CIVIL";

export type ProjectCategory =
  | "AI/ML"
  | "IoT"
  | "Cybersecurity"
  | "Healthcare"
  | "Sustainability"
  | "EdTech"
  | "Robotics"
  | "Software"
  | "Hardware"
  | "Web";

export type ProjectStatus = "Verified" | "In-Progress" | "Unverified";

export interface TeamMember {
  id: string;
  name: string;
  rollNo: string;
  department: string;
  role: string;
  avatarUrl: string;
  isLead?: boolean;
  isFollowing?: boolean;
}

export interface Project {
  id: string;
  title: string;
  shortDesc: string;
  description?: string;
  submissionType?: string;
  problemStatement?: string;
  abstract?: string;
  department?: DepartmentCode;
  category?: string | null;
  tags: string[];
  status: ProjectStatus;
  verified: boolean;
  teamType?: "Individual" | "Team";
  teamSize?: number;
  teamMembers?: TeamMember[];
  images: readonly string[];
  githubUrl: string;
  deployedUrl: string;
  demoVideoUrl?: string;
  demoDuration?: string;
  views?: number;
  likes?: number;
  followersCount?: number;
  isBookmarked?: boolean;
  isFollowed?: boolean;
  uploadedAt: string;
  uploadedBy?: string;
  authorAvatar?: string;
  academicYear?: string;
  verifiedBy?: string;
  verificationScore?: number;
  lastUpdated?: string;
}

export type GuidanceStatus = "Pending Review" | "Replied" | "In Progress" | "Resolved" | "Draft";

export interface GuidanceRequest {
  id: string;
  ticketCode: string;
  projectTitle: string;
  category: ProjectCategory | string;
  department: DepartmentCode | string;
  studentName: string;
  rollNo: string;
  email: string;
  issueDescription: string;
  attachmentName?: string;
  status: GuidanceStatus;
  submittedAt: string;
  adminReviewer?: string;
  adminReply?: string;
  adminReplyAt?: string;
}

export type NotificationCategory = "Verification" | "Guidance" | "Discussion" | "Social" | "System";

export interface NotificationItem {
  id: string;
  category: NotificationCategory;
  title: string;
  description: string;
  timeAgo: string;
  group: "Today" | "Yesterday" | "Earlier";
  unread: boolean;
  actionLabel?: string;
  targetRoute?: AppRoute;
  targetProjectId?: string;
  targetCommentId?: string;
  avatarUrl?: string;
}

export interface PeerConnection {
  id: string;
  name: string;
  username: string;
  department: DepartmentCode;
  year: string;
  bio: string;
  projectsCount: number;
  followersCount: number;
  avatarUrl: string;
  online: boolean;
  isFollowing: boolean;
  followsYou: boolean;
  topSkill: string;
}

export interface UserProfile {
  id: string;
  name: string;
  username: string;
  rollNo: string;
  email: string;
  department: DepartmentCode;
  year: string;
  bio: string;
  githubUrl: string;
  linkedinUrl: string;
  portfolioUrl: string;
  avatarUrl: string;
  skills: string[];
  verified: boolean;
  followersCount: number;
  followingCount: number;
  verificationScore: number;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: "success" | "info" | "warning";
}

export interface DomainSpotlight {
  id: string;
  title: string;
  category: ProjectCategory;
  countLabel: string;
  description: string;
  accentBg: string;
  accentText: string;
  tags: string[];
}

export type BuildXTeamRole = "Faculty Coordinator" | "Team Lead" | "Team Member";

export interface BuildXTeamProfile {
  id: string;
  fullName: string;
  role: BuildXTeamRole;
  photoPath: string;
  designation?: string;
  academicYear?: string;
  branch: string;
  displayOrder: number;
  isPlaceholder?: boolean;
}

export type CommentModerationStatus = "active" | "reported" | "removed_by_admin";

export type CommentReportReason =
  | "Abusive language"
  | "Harassment"
  | "Spam"
  | "Inappropriate content"
  | "Irrelevant content"
  | "Other";

export interface CommentReportRecord {
  reporterStudentId: string;
  reason: CommentReportReason;
  details?: string;
  reportedAt: string;
}

export interface ProjectComment {
  id: string;
  projectId: string;
  authorStudentId: string;
  authorName: string;
  authorRollNo: string;
  authorAvatar?: string;
  parentCommentId: string | null;
  replyToCommentId?: string | null;
  replyToIdentity?: string | null;
  text: string;
  createdAt: string;
  updatedAt?: string;
  edited: boolean;
  deleted: boolean;
  moderationStatus: CommentModerationStatus;
  likedByStudentIds: string[];
  reports: CommentReportRecord[];
}

export type CommentSortOption = "top" | "newest" | "oldest";
