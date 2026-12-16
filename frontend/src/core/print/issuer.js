/** Dati dell'impresa emittente usati in stampa quando le impostazioni non li hanno compilati. */
export const DEFAULT_ISSUER = {
  name: 'CRI.MA. IMPIANTI S.R.L.',
  vat: '17953441007',
  address: 'Via Gabrio Casati 15, 00012 Guidonia Montecelio (RM)',
  phone: '+39 348 3352372',
  email: 'info.crimaimpianti@gmail.com',
};

/** Dati emittente: quelli delle impostazioni, e per ogni voce vuota quella di serie. */
export function resolveIssuer(issuer) {
  const filled = Object.fromEntries(Object.entries(issuer || {}).filter(([, value]) => value));
  return { ...DEFAULT_ISSUER, ...filled };
}
