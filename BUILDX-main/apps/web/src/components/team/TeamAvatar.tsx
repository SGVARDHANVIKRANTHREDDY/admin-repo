import React, { useState } from "react";
import { BuildXTeamRole } from "../../types";

interface TeamAvatarProps {
  photoPath: string;
  fullName: string;
  role: BuildXTeamRole;
  size?: "lg" | "md";
}

export const TeamAvatar: React.FC<TeamAvatarProps> = ({
  photoPath,
  fullName,
  role,
  size = "md",
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const dimensionClasses = size === "lg" ? "w-24 h-24 sm:w-[104px] sm:h-[104px]" : "w-20 h-20";

  const ringClasses =
    role === "Team Lead"
      ? "ring-4 ring-[#DBEAFE] border-2 border-[#0055F5]/30"
      : role === "Faculty Coordinator"
        ? "ring-4 ring-[#E0ECFF] border-2 border-[#1D4ED8]/25"
        : "ring-4 ring-[#EEF5FF] border border-[#CFE0FF]";

  return (
    <div
      className={`relative ${dimensionClasses} flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-[#EAF2FF] to-[#D8E8FF] ${ringClasses}`}
    >
      {!imgFailed ? (
        <img
          src={photoPath}
          alt={fullName}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <div
          className="flex h-full w-full flex-col items-center justify-end bg-gradient-to-b from-[#EDF4FF] via-[#DFECFF] to-[#CCE0FF] text-[#1D5BF5]"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 80 80"
            className="h-full w-full"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle cx="40" cy="30" r="14" fill="#93B8FA" />
            <path d="M16 74C16 58.536 26.745 48 40 48C53.255 48 64 58.536 64 74" fill="#93B8FA" />
          </svg>
        </div>
      )}
    </div>
  );
};
