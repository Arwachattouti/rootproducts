import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { errorFromException, errorFromResponse } from '../../utils/apiError';
import { writeHeaders } from '../../utils/csrf';

/**
 * Demande de retour — P1-11 (audit du 6 décembre 2026).
 *
 * L'API existait (`POST /api/returns/:orderId`, qui vérifie elle-même que la
 * commande est livrée et appartient au client) mais AUCUN écran ne
 * l'appelait : le client ne pouvait pas réclamer. Ce formulaire ne propose
 * donc que ce que le serveur accepte réellement, et affiche ses refus tels
 * quels (commande non livrée, demande déjà en cours).
 */

const REASONS: { value: string; label: string }[] = [
  { value: 'defective', label: 'Produit défectueux' },
  { value: 'wrong_item', label: 'Erreur d’article' },
  { value: 'not_as_described', label: 'Non conforme à la fiche' },
  { value: 'changed_mind', label: 'Changement d’avis' },
  { value: 'other', label: 'Autre' },
];

interface ReturnRequestFormProps {
  orderId: string;
  onDone: (message: string) => void;
}

const ReturnRequestForm: React.FC<ReturnRequestFormProps> = ({ orderId, onDone }) => {
  const [reason, setReason] = useState('defective');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (description.trim().length < 10) {
      setError('Décrivez le problème en 10 caractères minimum : c’est ce texte que l’équipe lira.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch(`/api/returns/${orderId}`, {
        method: 'POST',
        credentials: 'include',
        headers: await writeHeaders(),
        body: JSON.stringify({ reason, description: description.trim() }),
      });
      if (!response.ok) {
        const friendly = await errorFromResponse(response, 'La demande de retour n’a pas pu être enregistrée.');
        setError(friendly.message);
        return;
      }
      onDone('Votre demande de retour est enregistrée. L’équipe la traite et vous répond.');
    } catch (err) {
      setError(errorFromException(err, 'La demande de retour n’a pas pu être enregistrée.').message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-4 border-t border-gray-100 pt-4 space-y-3">
      <div>
        <label htmlFor={`return-reason-${orderId}`} className="block text-xs font-bold text-[#4B2E05] mb-1">
          Motif du retour
        </label>
        <select
          id={`return-reason-${orderId}`}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#4B2E05] bg-white"
        >
          {REASONS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`return-description-${orderId}`} className="block text-xs font-bold text-[#4B2E05] mb-1">
          Que s’est-il passé ?
        </label>
        <textarea
          id={`return-description-${orderId}`}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          required
          minLength={10}
          placeholder="Ex. : le bocal est arrivé fêlé, l’emballage était ouvert."
          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#4B2E05]"
        />
        <p className="mt-1 text-[10px] text-gray-600">
          Le montant concerné est celui de la commande, recalculé par l’équipe avant tout remboursement.
        </p>
      </div>
      {error && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-xs text-rose-800">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center gap-2 bg-[#4B2E05] text-white px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wide disabled:opacity-60"
      >
        {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
        Envoyer la demande
      </button>
    </form>
  );
};

export default ReturnRequestForm;
