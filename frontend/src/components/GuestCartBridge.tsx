import { useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { useUpdateCartMutation } from '../state/apiService';
import { selectUser } from '../state/slices/userSlice';
import {
  clearGuestCart,
  hasGuestCart,
  isGuestCartBridgeSuspended,
  mergeGuestCartIntoAccount,
} from '../utils/guestCart';

/**
 * P0-3 : un visiteur peut remplir un panier avant de créer son compte.
 *
 * Tant qu'il n'est pas connecté, ses lignes sont conservées dans le navigateur
 * (`utils/guestCart`). Dès que la session apparaît — connexion, inscription ou
 * « compte en une étape » du tunnel — ce pont les envoie au panier serveur, qui
 * revérifie prix et stock, puis prévient l'utilisateur de ce qui n'a pas pu
 * être ajouté (produit retiré, stock insuffisant).
 *
 * Aucun effet si le visiteur n'a pas de panier local : rien n'est envoyé.
 */
const GuestCartBridge = () => {
  const { isAuthenticated } = useSelector(selectUser);
  const [updateCart] = useUpdateCartMutation();
  const running = useRef(false);

  useEffect(() => {
    if (!isAuthenticated || !hasGuestCart() || running.current) return;
    // Le tunnel de commande fusionne lui-même (et vide ensuite) : on ne double
    // jamais les quantités.
    if (isGuestCartBridgeSuspended()) return;
    running.current = true;
    let cancelled = false;

    mergeGuestCartIntoAccount(updateCart)
      .then(({ merged, failed }) => {
        if (cancelled) return;
        if (merged > 0) {
          toast.success(
            merged === 1
              ? 'Votre panier a été conservé sur votre compte.'
              : `Vos ${merged} articles ont été conservés sur votre compte.`,
          );
        }
        if (failed.length > 0) {
          toast.error(
            'Certains articles n’ont pas pu être ajoutés : stock épuisé ou produit retiré. Votre panier a été mis à jour.',
          );
        }
      })
      .catch(() => {
        // Le pont ne doit jamais bloquer l'utilisation du site.
        if (!cancelled) clearGuestCart();
      })
      .finally(() => {
        running.current = false;
      });

    return () => {
      cancelled = true;
    };
    // `updateCart` est stable (RTK Query) : on ne relance que sur la session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  return null;
};

export default GuestCartBridge;
