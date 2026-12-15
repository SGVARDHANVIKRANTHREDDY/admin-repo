import React from "react";
import { BuildXTeamProfile } from "../../types";
import { TeamAvatar } from "./TeamAvatar";

interface TeamMemberCardProps {
  profile: BuildXTeamProfile;
  isDuplicate?: boolean;
}

export const TeamMemberCard: React.FC<TeamMemberCardProps> = ({ profile, isDuplicate = false }) => {
  return (
    <article
      tabIndex={isDuplicate ? -1 : 0}
      className="flex w-[244px] shrink-0 snap-center flex-col items-center rounded-2xl border border-[#E2ECFF] bg-white px-5 py-6 text-center shadow-[0_8px_22px_rgba(15,23,42,0.045)] transition-all duration-200 hover:border-[#BFD6FF] hover:shadow-[0_14px_30px_rgba(0,85,245,0.09)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0055F5] focus-visible:ring-offset-2 sm:w-[258px]"
    >
      <TeamAvatar
        photoPath={profile.photoPath}
        fullName={profile.fullName}
        role={profile.role}
        size="md"
      />

      <h4 className="mt-3.5 line-clamp-1 text-[15px] font-bold tracking-tight text-[#0F172A]">
        {profile.fullName}
      </h4>

      <span className="mt-1.5 inline-flex items-center rounded-md border border-[#DCE8FF] bg-[#EFF5FF] px-2.5 py-0.5 text-[11px] font-bold text-[#0055F5]">
        {profile.role}
      </span>

      <div className="mt-3 w-full space-y-0.5 border-t border-[#F1F5F9] pt-2.5">
        {profile.academicYear && (
          <p className="text-xs font-semibold text-[#334155]">{profile.academicYear}</p>
        )}
        <p className="line-clamp-1 text-xs font-medium text-[#64748B]">{profile.branch}</p>
      </div>
    </article>
  );
};
