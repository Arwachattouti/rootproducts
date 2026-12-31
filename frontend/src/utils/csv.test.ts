import { describe, expect, it } from 'vitest';
import { buildSafeCsv, safeCsvCell } from './csv';

describe('export CSV', () => {
  it('échappe virgules, guillemets et retours à la ligne', () => {
    expect(safeCsvCell('Exemple, "Tunis"\nDémo')).toBe('"Exemple, ""Tunis""\nDémo"');
    expect(buildSafeCsv([['Nom', 'Ville'], ['Exemple', 'Tunis']])).toBe('\ufeff"Nom","Ville"\r\n"Exemple","Tunis"\r\n');
  });
  it('neutralise les préfixes de formules même après des espaces ou contrôles', () => {
    for (const value of ['=1+1', '+1', '-1', '@exemple', '  =1+1', '\t=1+1', '\nexemple', '\ufeff=1+1']) {
      expect(safeCsvCell(value).startsWith('"\'')).toBe(true);
    }
    expect(safeCsvCell('Exemple')).toBe('"Exemple"');
    expect(safeCsvCell(null)).toBe('""');
  });
});
