import { useGetShippingSettingsQuery } from '../state/apiService';
import {
  FALLBACK_STANDARD_SHIPPING_COST,
  FALLBACK_FREE_SHIPPING_THRESHOLD,
  FALLBACK_EXPRESS_SHIPPING_COST,
  type ShippingSettings,
} from './pricing';

/**
 * Réglages de livraison tels que l'administrateur les a saisis
 * (`GET /api/settings/shipping`), avec les valeurs par défaut de la base
 * pendant le chargement. Une seule source pour le panier, la fiche produit et
 * le tunnel : les montants affichés ne peuvent pas diverger.
 */
export const useShippingSettings = (): Required<ShippingSettings> => {
  const { data } = useGetShippingSettingsQuery();
  return {
    standardShippingCost: Number(data?.standardShippingCost ?? FALLBACK_STANDARD_SHIPPING_COST),
    freeShippingThreshold: Number(data?.freeShippingThreshold ?? FALLBACK_FREE_SHIPPING_THRESHOLD),
    expressShippingCost: Number(data?.expressShippingCost ?? FALLBACK_EXPRESS_SHIPPING_COST),
  };
};
