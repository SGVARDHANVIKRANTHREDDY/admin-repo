import React, { useState } from "react";
import { DESIGN_IMAGES } from "../assets/designImages";

interface BuildXLogoProps {
  variant?: "light" | "dark";
  size?: "sm" | "md";
  onClick?: () => void;
}

export const BuildXLogo: React.FC<BuildXLogoProps> = ({
  variant = "light",
  size = "md",
  onClick,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const iconSize = size === "sm" ? "w-8 h-8" : "w-9 h-9";
  const textSize = size === "sm" ? "text-lg" : "text-[22px]";
  const buildColor = variant === "dark" ? "text-white" : "text-[#0B1026]";
  const xColor = variant === "dark" ? "text-[#5A9BFF]" : "text-[#0055F5]";

  return (
    <button
      type="button"
      onClick={onClick}
      className="group inline-flex cursor-pointer items-center gap-2.5 whitespace-nowrap focus:outline-none"
      aria-label="Build-X Home"
    >
      {!imgFailed ? (
        <img
          src={DESIGN_IMAGES.brandLogo}
          alt="Build-X Emblem"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`${iconSize} shrink-0 rounded-xl object-contain transition-transform duration-200 group-hover:scale-105`}
        />
      ) : (
        <div
          className={`${iconSize} flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0055F5] to-[#0041BF] text-white shadow-sm`}
        >
          <svg
            className="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.3"
          >
            <path d="M12 2L2 7l10 5 10-5-10-5z" />
            <path d="M2 17l10 5 10-5" />
            <path d="M2 12l10 5 10-5" />
          </svg>
        </div>
      )}
      <span className={`font-display font-extrabold tracking-tight ${textSize} leading-none`}>
        <span className={buildColor}>Build-</span>
        <span className={xColor}>X</span>
      </span>
    </button>
  );
};
