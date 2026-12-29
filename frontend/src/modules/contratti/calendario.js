import { makeId } from '../../core/id';
import { nowDate } from '../../core/forms/datetime';
import {
  PERIODICITA_VISITE,
  articleNumbers,
  computeVoceServizioTotals,
  getContrattoClientDisplay,
  normalizeContratto,
} from './model';

/**
 * Calendario delle visite: allegato operativo del contratto, salvato in `contratto.calendario`.
 * Nasce dalle voci di servizio, poi ogni testo e ogni data si cambia a mano.
 */

export const GIORNI = [
  { value: 1, label: 'Lunedì' },
  { value: 2, label: 'Martedì' },
  { value: 3, label: 'Mercoledì' },
  { value: 4, label: 'Giovedì' },
  { value: 5, label: 'Venerdì' },
];

/* -------------------------------- date -------------------------------- */

const toDate = (iso) => new Date(`${iso}T12:00:00`);
const addDays = (iso, days) => {
  const d = toDate(iso);
  d.setDate(d.getDate() + days);
  return nowDate(d);
};
const isIso = (iso) => /^2\d{3}-\d{2}-\d{2}$/.test(String(iso || ''));

/** Lunedì dell'Angelo (Pasqua: algoritmo di Meeus/Butcher). */
function pasquetta(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return addDays(`${year}-0${Math.floor(n / 31)}-${String((n % 31) + 1).padStart(2, '0')}`, 1);
}

// 4 ottobre: festa nazionale dal 2026 (San Francesco)
const FESTE = ['01-01', '01-06', '04-25', '05-01', '06-02', '08-15', '10-04', '11-01', '12-08', '12-25', '12-26'];
const isFesta = (iso) => FESTE.includes(iso.slice(5)) || iso === pasquetta(Number(iso.slice(0, 4)));

/** Perché in quella data non conviene programmare una visita; '' se va bene. */
export function problemaData(iso) {
  if (!isIso(iso)) return 'data mancante';
  const day = toDate(iso).getDay();
  const md = iso.slice(5);
  if (day === 0 || day === 6) return 'fine settimana';
  if (isFesta(iso)) return 'festività';
  if (md.startsWith('08')) return 'agosto';
  if (md >= '12-20' || md <= '01-06') return 'periodo natalizio';
  if ((day === 1 && isFesta(addDays(iso, 1))) || (day === 5 && isFesta(addDays(iso, -1)))) return 'ponte';
  return '';
}

/** Primo `giorno` della settimana libero da festività, ponti, agosto e Natale, a partire da `iso`. */
export function primoGiornoUtile(iso, giorno) {
  let day = addDays(iso, (giorno - toDate(iso).getDay() + 7) % 7);
  while (problemaData(day)) day = addDays(day, 7);
  return day;
}

/** "2027-01-20" -> "Mercoledì 20/01/2027". */
export function dataEstesa(iso) {
  if (!isIso(iso)) return '';
  const name = toDate(iso).toLocaleDateString('it-IT', { weekday: 'long' });
  return `${name[0].toUpperCase()}${name.slice(1)} ${iso.split('-').reverse().join('/')}`;
}

export const ordinaVisite = (visite) =>
  [...visite].sort((a, b) => (a.data || '9999').localeCompare(b.data || '9999'));

/** Cambiato anno o giorno: ogni visita va al giorno utile più vicino a dov'era. */
export function spostaVisite(doc) {
  return doc.visite.map((visita) =>
    isIso(visita.data)
      ? { ...visita, data: primoGiornoUtile(addDays(`${doc.anno}${visita.data.slice(4)}`, -3), doc.giorno) }
      : visita,
  );
}

/* -------------------------------- testi ------------------------------- */

// L'ordine conta: "straordinaria" contiene "ordinaria"
const TIPI = [
  [/straordinari/i, 'straord.'],
  [/idric|irrigaz|autoclav|pozzo/i, 'idrico/irrig.'],
  [/ordinari/i, 'ord.'],
];

/** "8 visite complessive (5 ord. + 1 straord. + 2 idrico/irrig.)" */
export function totaleVisite(visite) {
  const counts = new Map([['ord.', 0], ['straord.', 0], ['idrico/irrig.', 0], ['altro', 0]]);
  visite.forEach(({ titolo }) => {
    const tipo = TIPI.find(([pattern]) => pattern.test(titolo || ''))?.[1] || 'altro';
    counts.set(tipo, counts.get(tipo) + 1);
  });
  const parts = [...counts].filter(([, n]) => n > 0).map(([tipo, n]) => `${n} ${tipo}`);
  const total = visite.length === 1 ? '1 visita' : `${visite.length} visite complessive`;
  return parts.length > 1 ? `${total} (${parts.join(' + ')})` : total;
}

const rif = (...numbers) => {
  const list = numbers.filter(Boolean);
  if (list.length < 2) return `Art. ${list[0]}`;
  return `Artt. ${list.slice(0, -1).join(', ')} e ${list[list.length - 1]}`;
};

export function noteOperative({ giorno, preavviso, articoli }) {
  const nome = GIORNI.find((g) => g.value === giorno).label.toLowerCase();
  const spostamento = articoli.mancato_accesso ? ` (Art. ${articoli.mancato_accesso})` : '';
  return [
    `Tutte le date ricadono di ${nome} lavorativo (fascia 07:30 – 17:30), evitando ponti, festività nazionali, il mese di agosto e il periodo natalizio.`,
    `L’Impresa confermerà ciascun appuntamento con congruo anticipo; il Committente può richiedere lo spostamento con almeno ${preavviso} giorni lavorativi di preavviso${spostamento}.`,
    `Ove compatibile con le esigenze della struttura, le visite possono essere rimodulate o accorpate previo accordo tra le Parti (Art. ${articoli.corrispettivi}). Al termine di ogni intervento verrà rilasciata apposita Scheda Intervento (Art. ${articoli.servizio}).`,
  ].join('\n');
}

/* ------------------------------ documento ----------------------------- */

// Mesi delle visite per numero di visite l'anno: primavera e autunno, agosto e Natale fuori
const MESI = { 1: [5], 2: [4, 10], 3: [3, 6, 10], 4: [2, 5, 9, 11], 5: [1, 3, 7, 9, 11], 6: [1, 3, 5, 7, 9, 11] };
const mesi = (n) => MESI[n] || Array.from({ length: n }, (_, i) => Math.floor((i * 12) / n) + 1);

function servizi(contratto) {
  const lettere = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const art = `Art. ${articleNumbers(contratto).servizio}`;
  if (contratto.modalita_corrispettivo === 'tabella' && contratto.voci_servizio.length) {
    return contratto.voci_servizio.map((voce, index) => ({
      titolo: voce.titolo || '',
      descrizione: inRiga(voce.operazioni_testo),
      impianti: voce.impianti_label || '',
      cadenza: voce.cadenza_label || '',
      art: `${art}.${lettere[index] || index + 1}`,
      quante: Math.min(52, Math.round(computeVoceServizioTotals(voce).visitsPerYear)),
    }));
  }
  const periodicita = PERIODICITA_VISITE.find((p) => p.id === contratto.periodicita) || PERIODICITA_VISITE[0];
  const n = contratto.apparecchi.length;
  return [
    {
      titolo: 'Manutenzione ordinaria programmata',
      descrizione: '',
      impianti: n ? `N. ${n} ${n === 1 ? 'apparecchio' : 'apparecchi'}` : '',
      cadenza: periodicita.label.split(' (')[0],
      art,
      quante: periodicita.visiteAnno,
    },
  ];
}

// "Filtri aria\nPulizia scocca" -> "Filtri aria, pulizia scocca" (le sigle restano maiuscole)
const inRiga = (testo) =>
  String(testo || '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .join(', ')
    .replace(/, (\p{Lu})(?=\p{Ll})/gu, (match) => match.toLowerCase());

/** Calendario nuovo, precompilato dal contratto. */
export function createCalendario(raw, { anno, giorno = 3 } = {}) {
  const contratto = normalizeContratto(raw);
  const year = anno || Number(String(contratto.data_inizio || contratto.date).slice(0, 4)) || new Date().getFullYear();
  const articoli = articleNumbers(contratto);
  const voci = servizi(contratto);
  const occupate = new Set();

  const visite = voci.flatMap((voce) =>
    mesi(voce.quante).map((mese, index) => {
      let data = primoGiornoUtile(`${year}-${String(mese).padStart(2, '0')}-14`, giorno);
      while (occupate.has(data)) data = primoGiornoUtile(addDays(data, 1), giorno);
      occupate.add(data);
      return {
        id: makeId('vis'),
        data,
        titolo: voce.titolo,
        descrizione: voce.descrizione,
        impianti: voce.impianti,
        riferimento: `${voce.art} (${index + 1} di ${voce.quante})\n${voce.cadenza}`.trim(),
      };
    }),
  );

  const ub = contratto.ubicazione;
  const via = [ub.indirizzo, ub.civico].filter(Boolean).join(' ');
  const citta = [ub.cap, ub.comune, ub.comune && ub.provincia ? `(${ub.provincia})` : ''].filter(Boolean).join(' ');
  const preavviso = contratto.giorni_spostamento_visita || '2';

  return {
    anno: year,
    giorno,
    preavviso,
    articoli,
    committente: getContrattoClientDisplay(contratto),
    ubicazione: [via, citta].filter(Boolean).join(', '),
    impianti: [...new Set(voci.map((voce) => voce.impianti).filter(Boolean))].join(', '),
    totale_visite: totaleVisite(visite),
    visite: ordinaVisite(visite),
    note_titolo: `Modalità operative e flessibilità (${rif(articoli.servizio, articoli.mancato_accesso, articoli.corrispettivi)} del Contratto):`,
    note: noteOperative({ giorno, preavviso, articoli }),
  };
}

/** Calendario da aprire: quello già salvato o uno nuovo, con gli estremi attuali del contratto. */
export function openCalendario(contratto) {
  const saved = contratto.calendario;
  const doc = saved ? { ...saved, visite: ordinaVisite(saved.visite) } : createCalendario(contratto);
  return {
    ...doc,
    contratto_number: contratto.contratto_number || '',
    contratto_date: contratto.date || '',
    pec: normalizeContratto(contratto).impresa_extra.pec,
  };
}
