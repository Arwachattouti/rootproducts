import React from 'react';
import { Link } from 'react-router-dom';
import logo from './logo.png';

interface BrandLogoProps {
  className?: string;
  showText?: boolean;
}

const BrandLogo: React.FC<BrandLogoProps> = ({ className = "h-16 sm:h-20", showText = false }) => {
  return (
    <Link to="/" className={`flex items-center gap-3 group ${className}`}>
      <div className="relative overflow-hidden h-full aspect-square transition-transform duration-500 group-hover:rotate-[360deg]">
        <img
          src={logo}
          alt="ROOT history Logo"
          className="h-full w-full object-cover"
        />
      </div>
      {showText && (
        <span className="font-seasons text-2xl text-[#4B2E05] tracking-widest uppercase">
          ROOT<span className="text-[#357A32]">history</span>
        </span>
      )}
    </Link>
  );
};

export default BrandLogo;
