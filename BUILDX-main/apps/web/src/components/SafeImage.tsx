import React, { useState } from "react";
import { Layers } from "lucide-react";

interface SafeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  fallbackLabel?: string;
  fallbackClassName?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = "",
  fallbackLabel,
  fallbackClassName = "",
  ...rest
}) => {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EBF3FF] via-[#DCE8FF] to-[#C8DBFF] text-[#0055F5] select-none ${fallbackClassName || className}`}
        role="img"
        aria-label={alt}
      >
        <Layers className="h-6 w-6 opacity-80" />
        {fallbackLabel && (
          <span className="mt-1 max-w-full truncate px-2 text-center text-[11px] font-semibold text-[#0041BF]">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
      {...rest}
    />
  );
};
