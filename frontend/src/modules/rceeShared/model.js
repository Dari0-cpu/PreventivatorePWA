// Regole comuni ai due RCEE: responsabile, indirizzo, colonne di tabella e ricerca.
/** Nome del responsabile: la ragione sociale, altrimenti "Cognome Nome". */
export function rceeResponsabileName(rcee) {
  const r = rcee?.responsabile || {};
  return String(r.ragione_sociale || '').trim() || [r.cognome, r.nome].filter(Boolean).join(' ').trim();
}

/** Indirizzo dell'impianto in una riga ("Via Roma 1, Tivoli"). */
export function rceeLocationString(rcee) {
  const u = rcee?.ubicazione || {};
  return [u.indirizzo, u.comune].filter(Boolean).join(', ');
}

/** Colonne "denormalizzate" della tabella `rcee_tipo1` / `rcee_tipo2` (usate dal sync e dalle ricerche del server). */
export function rceeToRow(rcee) {
  const text = (v) => String(v ?? '').trim();
  return {
    rcee_number: text(rcee.rcee_number),
    codice_catasto: text(rcee.codice_catasto),
    control_date: text(rcee.data_controllo),
    client_name: rceeResponsabileName(rcee),
    location: rceeLocationString(rcee),
  };
}

/** Testo su cui cerca la ricerca dell'archivio. */
export function rceeSearchText(r) {
  return [
    r.rcee_number,
    r.codice_catasto,
    r.responsabile?.ragione_sociale,
    r.responsabile?.cognome,
    r.responsabile?.nome,
    r.ubicazione?.indirizzo,
    r.ubicazione?.comune,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

/** Nessun dato inserito dall'utente (righe = gruppi termici o frigo): non vale una bozza. */
export function isRceeBlank(r, rows) {
  const resp = r?.responsabile || {};
  const ub = r?.ubicazione || {};
  return !(
    resp.ragione_sociale ||
    resp.cognome ||
    resp.nome ||
    ub.indirizzo ||
    ub.comune ||
    r?.codice_catasto ||
    r?.source_libretto_id ||
    (Array.isArray(rows) ? rows : []).some((g) => g.fabbricante || g.modello || g.matricola)
  );
}
