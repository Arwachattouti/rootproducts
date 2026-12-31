/** CSV UTF-8 : guillemets échappés et neutralisation des formules courantes. */
export const safeCsvCell = (value: unknown): string => {
  let text = value == null ? '' : String(value);
  // Un tableur peut ignorer des espaces ou caractères de contrôle devant une
  // formule. Le préfixe apostrophe force le contenu à rester du texte.
  const chars = Array.from(text);
  const control = (char: string): boolean => {
    const code = char.codePointAt(0) ?? 0;
    return code < 32 || (code >= 127 && code <= 159);
  };
  let index = 0;
  while (index < chars.length && (control(chars[index]) || chars[index].trim() === '')) index++;
  if ((chars.length > 0 && control(chars[0])) || ['=', '+', '-', '@'].includes(chars[index] || '')) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
};

export const buildSafeCsv = (rows: ReadonlyArray<ReadonlyArray<unknown>>): string =>
  `\ufeff${rows.map((row) => row.map(safeCsvCell).join(',')).join('\r\n')}\r\n`;
