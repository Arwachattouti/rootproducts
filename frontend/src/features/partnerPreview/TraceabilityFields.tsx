import type { ProductTraceability } from './traceability';

const inputClass = 'mt-2 block w-full rounded-xl border border-[#d7e0d3] bg-white px-4 py-3 text-sm text-[#293227] outline-none focus:border-[#357A32] focus:ring-2 focus:ring-[#357A32]/15';
const labelClass = 'block text-sm font-semibold text-[#344331]';

interface Props {
  value: ProductTraceability;
  onChange: (next: ProductTraceability) => void;
}

/** Champs de démonstration : aucune donnée ni pièce n'est envoyée au serveur. */
export const TraceabilityFields = ({ value, onChange }: Props) => {
  const set = (key: keyof ProductTraceability, next: string) => onChange({ ...value, [key]: next });
  return <fieldset className="mt-6 rounded-2xl border border-[#dce8d8] bg-[#f8fbf7] p-5 sm:p-6">
    <legend className="px-2 font-seasons text-xl text-[#4B2E05]">Traçabilité proposée</legend>
    <p className="text-sm leading-6 text-gray-600">Champs indicatifs à adapter selon la catégorie et les obligations applicables. Utilisez des données fictives et ne renseignez jamais d’adresse précise.</p>
    <div className="mt-5 grid gap-5 sm:grid-cols-2">
      <label className={labelClass}>Origine des matières premières<input maxLength={150} className={inputClass} value={value.rawMaterialOrigin} onChange={(event) => set('rawMaterialOrigin', event.target.value)} placeholder="Pays ou région, sans adresse" /></label>
      <label className={labelClass}>Numéro de lot<input maxLength={100} className={inputClass} value={value.lotNumber} onChange={(event) => set('lotNumber', event.target.value)} /></label>
      <label className={labelClass}>Date de fabrication ou récolte<input type="date" className={inputClass} value={value.productionDate} onChange={(event) => set('productionDate', event.target.value)} /></label>
      <label className={labelClass}>Date limite ou DDM (si applicable)<input type="date" className={inputClass} value={value.bestBefore} onChange={(event) => set('bestBefore', event.target.value)} /></label>
      <label className={labelClass}>Poids net ou contenance<input maxLength={100} className={inputClass} value={value.netQuantity} onChange={(event) => set('netQuantity', event.target.value)} placeholder="Ex. 250 g ou 250 ml" /></label>
      <label className={labelClass}>Méthode de production<input maxLength={200} className={inputClass} value={value.productionMethod} onChange={(event) => set('productionMethod', event.target.value)} placeholder="Ex. pressage à froid" /></label>
      <label className={labelClass}>Ingrédients (si applicable)<textarea maxLength={500} rows={3} className={inputClass} value={value.ingredients} onChange={(event) => set('ingredients', event.target.value)} /></label>
      <label className={labelClass}>Allergènes (si applicable)<textarea maxLength={500} rows={3} className={inputClass} value={value.allergens} onChange={(event) => set('allergens', event.target.value)} placeholder="Ex. aucun déclaré, ou liste" /></label>
      <label className={labelClass}>Conditions de conservation<input maxLength={250} className={inputClass} value={value.storage} onChange={(event) => set('storage', event.target.value)} /></label>
      <label className={labelClass}>Labels ou certifications (facultatif)<input maxLength={200} className={inputClass} value={value.certifications} onChange={(event) => set('certifications', event.target.value)} /></label>
    </div>
  </fieldset>;
};
