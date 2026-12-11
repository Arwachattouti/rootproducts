import React from 'react';
import { Link } from 'react-router-dom';
/*
 * P1-21 : le PNG d'origine faisait 150 kB pour un logo affiché en 64–80 px.
 * Deux variantes WebP ont été générées depuis ce fichier
 * (`public/images/logo-{160,320}.webp`) et sont servies au navigateur ;
 * `/images/logo.png` reste le favicon déclaré dans `index.html`.
 */

interface BrandLogoProps {
  className?: string;
  showText?: boolean;
}

const BrandLogo: React.FC<BrandLogoProps> = ({ className = "h-16 sm:h-20", showText = false }) => {
  return (
    <Link to="/" className={`flex items-center gap-3 group ${className}`}>
      <div className="relative overflow-hidden h-full aspect-square transition-transform duration-500 group-hover:rotate-[360deg]">
        <img
          src="/images/logo-320.webp"
          srcSet="/images/logo-160.webp 160w, /images/logo-320.webp 320w"
          sizes="160px"
          alt="ROOT history"
          width={320}
          height={116}
          fetchPriority="high"
          decoding="async"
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
