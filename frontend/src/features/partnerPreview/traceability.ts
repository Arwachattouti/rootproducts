/** Attributs indicatifs, à adapter selon le produit et les obligations applicables. */
export interface ProductTraceability {
  rawMaterialOrigin: string;
  lotNumber: string;
  productionDate: string;
  bestBefore: string;
  netQuantity: string;
  ingredients: string;
  allergens: string;
  storage: string;
  productionMethod: string;
  certifications: string;
}

export const emptyTraceability = (): ProductTraceability => ({
  rawMaterialOrigin: '', lotNumber: '', productionDate: '', bestBefore: '', netQuantity: '',
  ingredients: '', allergens: '', storage: '', productionMethod: '', certifications: '',
});

export const traceabilitySummary = (value: ProductTraceability): Array<[string, string]> => [
  ['Origine des matières premières', value.rawMaterialOrigin],
  ['Numéro de lot', value.lotNumber],
  ['Date de fabrication ou récolte', value.productionDate],
  ['Date limite ou DDM', value.bestBefore],
  ['Poids net ou contenance', value.netQuantity],
  ['Ingrédients', value.ingredients],
  ['Allergènes', value.allergens],
  ['Conservation', value.storage],
  ['Méthode de production', value.productionMethod],
  ['Labels ou certifications', value.certifications],
];
