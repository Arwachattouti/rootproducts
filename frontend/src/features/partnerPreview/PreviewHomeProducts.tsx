import { useOptionalPartnerDemo } from './PartnerDemoContext';
import { previewProducts } from './previewCatalog';
import { PreviewCatalogStatus } from './PreviewCatalogStatus';
import { PreviewProductCard } from './PreviewProductCard';
import { usePreviewCatalog } from './usePreviewCatalog';

/** L'accueil de l'aperçu ne prétend pas disposer d'une sélection éditoriale. */
export const PreviewHomeProducts = () => {
  const demo = useOptionalPartnerDemo();
  const source = usePreviewCatalog(true);
  const products = previewProducts(source.result?.data ?? [], demo?.products ?? []).slice(0, 8);
  return (
    <div className="space-y-5">
      <PreviewCatalogStatus
        loading={source.isLoading}
        failed={source.failed}
        hasData={Boolean(source.result)}
        incomplete={Boolean(source.result?.incomplete)}
        retry={source.retry}
      />
      {products.length > 0 && <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 sm:gap-5">
        {products.map((product) => <PreviewProductCard key={`${product.previewSource}:${product._id}`} product={product} />)}
      </div>}
      {!source.isLoading && !source.failed && products.length === 0 &&
        <p className="py-8 text-sm text-gray-600">Aucun produit public ou exemple approuvé pour le moment.</p>}
    </div>
  );
};
