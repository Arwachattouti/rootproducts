import React from 'react';
import { Link } from 'react-router-dom';
import logoMark from './roothistory-mark.png';

interface BrandLogoProps {
  className?: string;
  showText?: boolean;
}

const BrandLogo: React.FC<BrandLogoProps> = ({ className = "h-16 sm:h-20", showText = false }) => {
  return (
    <Link to="/" aria-label="RootHistory — accueil" className={`flex min-w-0 items-center gap-2 ${className}`}>
      <img
        src={logoMark}
        alt=""
        aria-hidden="true"
        className="h-full max-h-20 w-auto max-w-[min(24vw,5rem)] object-contain object-left"
      />
      {showText && (
        <span className="whitespace-nowrap font-seasons text-sm font-semibold tracking-wide text-[#4B2E05] sm:text-base">
          RootHistory
        </span>
      )}
    </Link>
  );
};

export default BrandLogo;
