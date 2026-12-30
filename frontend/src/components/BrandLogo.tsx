import { Link } from 'react-router-dom';

interface BrandLogoProps {
  className?: string;
}

/** Le logo fourni est horizontal : ne pas le rogner dans un cadre carré. */
const BrandLogo = ({ className = 'w-52' }: BrandLogoProps) => (
  <Link
    to="/"
    aria-label="ROOT history — Accueil"
    className={`inline-flex shrink-0 items-center ${className}`}
  >
    <img
      src="/images/logo-root-history.png"
      alt="ROOT history"
      width="1200"
      height="430"
      className="block h-auto w-full object-contain"
    />
  </Link>
);

export default BrandLogo;
