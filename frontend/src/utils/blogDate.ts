/** Une date absente ou invalide ne doit jamais apparaître comme une date réelle. */
export const validBlogDate = (value: string | null | undefined): string | undefined => {
  if (!value || Number.isNaN(new Date(value).getTime())) return undefined;
  return value;
};

export const formatBlogDate = (value: string | null | undefined): string => {
  const valid = validBlogDate(value);
  return valid ? new Date(valid).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Date non renseignée';
};
