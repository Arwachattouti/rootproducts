import React from 'react';
import { Link } from 'react-router-dom';
import { Truck, Info } from 'lucide-react';
import { formatDinars, remainingForFreeShipping } from '../utils/pricing';
import { useShippingSettings } from '../utils/shippingSettings';

/**
 * P0-6 (audit Phase 1) : les frais et le seuil de gratuité n'apparaissaient
 * nulle part avant le dernier écran du tunnel, et le panier promettait une
 * livraison « sous 24/48h » qu'aucun réglage ne permettait de tenir.
 *
 * Ce bloc est la seule source d'affichage des conditions de livraison côté
 * public. Il lit les mêmes réglages que le tunnel et la RPC `create_order`
 * (`/api/settings/shipping`), donc le chiffre affiché ici est celui qui sera
 * facturé. Aucun délai n'est affiché : il n'existe pas de réglage de délai et
 * je n'invente pas de promesse.
 */
interface ShippingNoticeProps {
  /** Sous-total après remise : sert à calculer « Plus que X DT… ». */
  amountAfterDiscount?: number;
  /** Panier : affiche aussi le tarif express quand il est proposé. */
  showExpress?: boolean;
  /** Style compact pour la fiche produit. */
  compact?: boolean;
  className?: string;
}

const ShippingNotice: React.FC<ShippingNoticeProps> = ({
  amountAfterDiscount,
  showExpress = false,
  compact = false,
  className = '',
}) => {
  const settings = useShippingSettings();
  const remaining =
    amountAfterDiscount == null
      ? null
      : remainingForFreeShipping(amountAfterDiscount, settings.freeShippingThreshold);

  const standardLine =
    settings.standardShippingCost > 0
      ? `Livraison ${formatDinars(settings.standardShippingCost)}`
      : 'Livraison offerte';

  return (
    <div
      className={`rounded-2xl border border-[#357A32]/15 bg-[#357A32]/5 ${
        compact ? 'px-4 py-3' : 'p-4 sm:p-5'
      } ${className}`}
      data-testid="shipping-notice"
    >
      <div className="flex items-start gap-3">
        <Truck className="w-4 h-4 sm:w-5 sm:h-5 text-[#357A32] shrink-0 mt-0.5" strokeWidth={1.8} />
        <div className="min-w-0 text-xs sm:text-sm text-[#3F3A32] leading-relaxed">
          <p className="font-bold text-[#4B2E05]">
            {standardLine}
            {' · '}
            <span>
              offerte dès {formatDinars(settings.freeShippingThreshold)} d’achat
            </span>
          </p>

          {showExpress && settings.expressShippingCost > 0 && (
            <p className="mt-1">
              Option express : {formatDinars(settings.expressShippingCost)} (sans seuil de gratuité).
            </p>
          )}

          {remaining != null && (
            <p className="mt-1 font-bold text-[#357A32]" role="status">
              Plus que {formatDinars(remaining)} pour la livraison gratuite.
            </p>
          )}

          {!compact && (
            <p className="mt-1 text-[#4B2E05]/80">
              <Link to="/livraison-retours" className="underline underline-offset-2 hover:text-[#357A32]">
                Conditions de livraison et de retour
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default ShippingNotice;

/**
 * Mention minimale pour une fiche produit où le montant du panier n'est pas
 * connu : tarif et seuil seulement, jamais de délai inventé.
 */
export const ShippingNoticeInline: React.FC<{ className?: string }> = ({ className = '' }) => {
  const settings = useShippingSettings();
  return (
    <p className={`flex items-start gap-2 text-xs sm:text-sm text-[#4B2E05]/85 ${className}`}>
      <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#357A32]" strokeWidth={1.8} />
      <span>
        Livraison {formatDinars(settings.standardShippingCost)} — offerte dès{' '}
        {formatDinars(settings.freeShippingThreshold)} d’achat. Paiement à la livraison.
      </span>
    </p>
  );
};
