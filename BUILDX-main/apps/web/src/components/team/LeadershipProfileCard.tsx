import React from "react";
import { Award, GraduationCap } from "lucide-react";
import { BuildXTeamProfile } from "../../types";
import { TeamAvatar } from "./TeamAvatar";

interface LeadershipProfileCardProps {
  profile: BuildXTeamProfile;
}

export const LeadershipProfileCard: React.FC<LeadershipProfileCardProps> = ({ profile }) => {
  const isFaculty = profile.role === "Faculty Coordinator";

  return (
    <article className="relative flex h-full w-full max-w-[356px] flex-col items-center overflow-hidden rounded-3xl border border-[#DCE8FF] bg-white px-6 py-7 text-center shadow-[0_12px_32px_rgba(15,23,42,0.06)] transition-all duration-300 hover:border-[#BFD6FF] hover:shadow-[0_18px_40px_rgba(0,85,245,0.10)]">
      {/* Subtle Build-X royal-blue top accent bar */}
      <div
        className={`absolute inset-x-0 top-0 h-1.5 ${
          isFaculty
            ? "bg-gradient-to-r from-[#1E40AF] via-[#0055F5] to-[#60A5FA]"
            : "bg-gradient-to-r from-[#0055F5] via-[#2563EB] to-[#38BDF8]"
        }`}
        aria-hidden="true"
      />

      <TeamAvatar
        photoPath={profile.photoPath}
        fullName={profile.fullName}
        role={profile.role}
        size="lg"
      />

      {/* Role Badge */}
      <div className="mt-4">
        <span
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-bold tracking-wide ${
            isFaculty
              ? "border border-[#CFE0FF] bg-[#EEF4FF] text-[#1E40AF]"
              : "bg-[#0055F5] text-white shadow-sm shadow-[#0055F5]/20"
          }`}
        >
          {isFaculty ? (
            <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Award className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {profile.role}
        </span>
      </div>

      {/* Name */}
      <h3 className="mt-3 text-lg font-extrabold tracking-tight text-[#0F172A]">
        {profile.fullName}
      </h3>

      {/* Role-specific academic metadata */}
      <div className="mt-2.5 w-full space-y-1 border-t border-[#EFF4FF] pt-2.5 text-sm">
        {isFaculty ? (
          <>
            {profile.designation && (
              <p className="font-semibold text-[#334155]">{profile.designation}</p>
            )}
            <p className="text-xs font-medium text-[#64748B]">{profile.branch}</p>
          </>
        ) : (
          <>
            {profile.academicYear && (
              <p className="font-semibold text-[#334155]">{profile.academicYear}</p>
            )}
            <p className="text-xs font-medium text-[#64748B]">{profile.branch}</p>
          </>
        )}
      </div>
    </article>
  );
};
