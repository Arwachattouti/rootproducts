import { useState, type FormEvent } from 'react';
import { AdminShell } from '../../components/AdminLayout';

type ShippingValues = { standardShippingCost: number; freeShippingThreshold: number };

/** Création volontaire ; une consultation ne doit jamais enregistrer des tarifs. */
const MissingShippingSettings = ({ onCreate, saving }: {
  onCreate: (values: ShippingValues) => Promise<void>;
  saving: boolean;
}) => {
  const [standard, setStandard] = useState('');
  const [threshold, setThreshold] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const values = [standard, threshold].map((value) => value.trim().replace(',', '.'));
    if (values.some((value) => !/^\d{1,9}(?:\.\d{1,3})?$/.test(value))) {
      setError('Saisissez les deux montants standard en DT, positifs ou nuls, avec au plus trois décimales.');
      return;
    }
    setError('');
    try {
      await onCreate({ standardShippingCost: Number(values[0]), freeShippingThreshold: Number(values[1]) });
    } catch {
      setError('Enregistrement impossible. Vérifiez la connexion et réessayez.');
    }
  };

  const inputClass = 'mt-1 w-full rounded-lg border border-gray-300 px-3 py-2';
  return <AdminShell>
    <section className="max-w-2xl space-y-4 rounded-2xl border border-amber-200 bg-white p-5 sm:p-7">
      <h1 className="text-xl font-semibold text-gray-900">Paramètres de livraison absents</h1>
      <p className="text-sm text-gray-700">Aucun tarif n’a été enregistré. Les nouvelles commandes restent indisponibles tant que les frais standard ne sont pas configurés.</p>
      <p className="text-sm text-gray-700">Saisissez les deux montants du standard. L’express restera indéterminé et indisponible au paiement tant que sa règle n’aura pas été définie. Les autres paramètres seront initialisés aux valeurs par défaut de la base et devront être vérifiés.</p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block text-sm font-medium">Livraison standard (DT)
          <input className={inputClass} inputMode="decimal" value={standard} onChange={(event) => setStandard(event.target.value)} />
        </label>
        <label className="block text-sm font-medium">Seuil de gratuité standard (DT)
          <input className={inputClass} inputMode="decimal" value={threshold} onChange={(event) => setThreshold(event.target.value)} />
        </label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button type="submit" disabled={saving} className="rounded-lg bg-gray-900 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">
          {saving ? 'Enregistrement…' : 'Enregistrer les tarifs'}
        </button>
      </form>
    </section>
  </AdminShell>;
};

export default MissingShippingSettings;
