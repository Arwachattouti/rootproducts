import { Link } from 'react-router-dom';
import { isIsolatedPreview } from './sandbox';

/** Les liens de démonstration n'existent jamais sur le site de production. */
export const PreviewNotice = () => {
  if (!isIsolatedPreview()) return null;
  return (
    <aside aria-label="Aperçu isolé" className="border-b border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <p><strong>Aperçu de travail.</strong> Catalogue public en lecture seule ; candidatures et exemples fictifs. Ne saisissez pas de données personnelles.</p>
        <nav aria-label="Explorer la simulation" className="flex flex-wrap gap-x-4 gap-y-1 font-semibold underline underline-offset-2">
          <Link to="/partenaires">Partenariat</Link>
          <Link to="/apercu/candidatures">Candidatures · admin</Link>
          <Link to="/producteur">Espace producteur</Link>
        </nav>
      </div>
    </aside>
  );
};
