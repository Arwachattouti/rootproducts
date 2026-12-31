interface Props {
  loading: boolean;
  failed: boolean;
  hasData: boolean;
  incomplete: boolean;
  retry: () => void;
}

/** Un défaut de lecture n'est jamais présenté comme un catalogue réellement vide. */
export const PreviewCatalogStatus = ({ loading, failed, hasData, incomplete, retry }: Props) => (
  <div className="space-y-3 text-left">
    <p className="rounded-xl border border-[#d8e6d3] bg-[#f4f9f1] p-4 text-sm leading-6 text-[#315f32]">
      Produits publics en lecture seule ; prix et stocks sont indicatifs. Les exemples approuvés sont fictifs et restent dans cet onglet. Aucune commande n’est possible ici.
    </p>
    {loading && <p role="status" className="text-sm text-gray-600">Chargement des produits publics…</p>}
    {failed && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <p>Impossible de charger les produits publics. {hasData ? 'Les dernières données reçues restent affichées.' : 'Les exemples approuvés restent visibles.'}</p>
      <button type="button" onClick={retry} className="mt-2 min-h-10 font-semibold underline underline-offset-2">Réessayer</button>
    </div>}
    {incomplete && <p role="status" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-950">La liste publique peut être incomplète : certaines fiches sont illisibles ou la limite de lecture a été atteinte.</p>}
  </div>
);
