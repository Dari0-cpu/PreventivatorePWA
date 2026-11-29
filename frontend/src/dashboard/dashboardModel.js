// frontend/src/dashboard/dashboardModel.js
import { formatDate, todayIso } from '../lib/format';
import { computeInterventoTotals, getInterventoLocationString } from '../interventi/interventoModel';
import {
  computeFgasDeadlineInfo,
  getFgasLocationDisplay,
  getFgasOperatorDisplay,
} from '../fgas/fgasModel';
import { TIPI_VERBALE, getVerbaleLocationString } from '../verbali/verbaliModel';

/** Converte in numero importi formattati all'italiana o all'inglese (es. "3.200,50", "€ 420"). */
export function parseAmount(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  let str = String(value ?? '').trim();
  if (!str) return 0;
  str = str.replace(/[€\s]/g, '');
  if (str.includes('.') && str.includes(',')) {
    if (str.lastIndexOf(',') > str.lastIndexOf('.')) {
      str = str.replace(/\./g, '').replace(',', '.');
    } else {
      str = str.replace(/,/g, '');
    }
  } else if (str.includes(',')) {
    str = str.replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(str)) {
    str = str.replace(/\./g, '');
  }
  str = str.replace(/[^0-9.-]/g, '');
  const n = Number.parseFloat(str);
  return Number.isFinite(n) ? n : 0;
}

/** Estrae l'importo totale di un preventivo in modo resiliente. */
export function extractQuoteTotal(q) {
  if (!q || typeof q !== 'object') return 0;
  const directCandidates = [
    q.total_gross,
    q.grand_total,
    q.total_amount,
    q.total,
    q.totals?.gross,
    q.totals?.grandTotal,
    q.totals?.total,
    q.totals?.net,
    q.subtotal,
  ];
  for (let i = 0; i < directCandidates.length; i += 1) {
    const val = parseAmount(directCandidates[i]);
    if (val > 0) return val;
  }

  // Fallback: somma le sezioni/voci se il totale non è pre-salvato
  const sections = Array.isArray(q.sections) ? q.sections : [];
  const net = sections.reduce((sum, sec) => {
    const secAmount = parseAmount(sec?.amount ?? sec?.price ?? sec?.total ?? sec?.subtotal);
    if (secAmount > 0) return sum + secAmount;
    const items = Array.isArray(sec?.items) ? sec.items : [];
    const itemsSum = items.reduce((s, it) => {
      const qty = parseAmount(it?.qty ?? it?.quantity ?? 1) || 1;
      const unit = parseAmount(it?.unit_price ?? it?.price ?? it?.amount);
      return s + qty * unit;
    }, 0);
    return sum + itemsSum;
  }, 0);

  if (net <= 0) return 0;
  const vat = parseAmount(q.vat_rate ?? q.iva ?? q.tax_rate);
  return vat > 0 ? Math.round(net * (1 + vat / 100) * 100) / 100 : net;
}

function getRespName(resp = {}, fallback = '') {
  const full = [resp?.cognome, resp?.nome].filter(Boolean).join(' ');
  return resp?.ragione_sociale || full || fallback || '';
}

function getUbLocation(ub = {}) {
  return [ub?.indirizzo, ub?.civico, ub?.comune].filter(Boolean).join(' ');
}

function isSameMonth(isoDate, referenceIso = todayIso()) {
  if (!isoDate || !referenceIso) return false;
  return String(isoDate).slice(0, 7) === String(referenceIso).slice(0, 7);
}

/** Formatta una data ISO in testo leggibile ("Modificato oggi", "Ieri", oppure data). */
export function formatRelativeDate(isoTimestamp) {
  if (!isoTimestamp) return 'Recente';
  const dayPart = String(isoTimestamp).slice(0, 10);
  const today = todayIso();
  if (dayPart === today) return 'Modificato oggi';

  const dToday = new Date(`${today}T12:00:00`);
  const dTarget = new Date(`${dayPart}T12:00:00`);
  if (!Number.isNaN(dTarget.getTime())) {
    const diff = Math.round((dToday.getTime() - dTarget.getTime()) / (1000 * 60 * 60 * 24));
    if (diff === 1) return 'Modificato ieri';
    if (diff > 1 && diff <= 6) return `Modificato ${diff} giorni fa`;
  }
  return `Modificato il ${formatDate(dayPart)}`;
}

/**
 * Unifica tutti gli archivi dell'app in un unico elenco normalizzato per:
 * - Ricerca Universale Spotlight
 * - Fascia "Riprendi da dove hai lasciato"
 * - Feed "Attività recenti"
 * - KPI Aziendali + Barra Ripartizione + Tabella Economica
 */
export function buildDashboardData({
  quotes = [],
  notes = [],
  events = [],
  dicos = [],
  libretti = [],
  rcees = [],
  rcee1s = [],
  contratti = [],
  interventi = [],
  fgasList = [],
  verbali = [],
  raees = [],
  getQuoteTotal,
} = {}) {
  const today = todayIso();
  const items = [];

  // 1. Preventivi
  (quotes || []).forEach((q) => {
    const num = q.quote_number || q.number || '—';
    const client = q.client?.name || q.client_name || 'Cliente';
    const city = q.client?.city || q.client?.address || '';
    const amount = typeof getQuoteTotal === 'function' ? getQuoteTotal(q) : extractQuoteTotal(q);
    items.push({
      id: `quote:${q.id || num}`,
      rawId: q.id,
      module: 'quote',
      moduleLabel: 'Preventivi',
      category: 'preventivi',
      shortType: 'Preventivo',
      title: `Preventivo N° ${num} — ${client}`,
      clientName: client,
      subtitle: [q.object_title || '', city].filter(Boolean).join(' · '),
      location: city,
      date: q.date || String(q.updated_at || q.created_at || '').slice(0, 10),
      updatedAt: q.updated_at || q.created_at || q.date || '',
      amount,
      amountSuffix: '',
      searchText: [num, client, q.object_title, q.client?.address, q.client?.city, q.client?.tax_id]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
      raw: q,
    });
  });

  // 2. Rapporti di Intervento
  (interventi || []).forEach((it) => {
    const num = it.rapporto_number || '—';
    const client = it.committente?.nome || 'Cliente';
    const loc = getInterventoLocationString(it);
    const totals = computeInterventoTotals(it);
    items.push({
      id: `interventi:${it.id}`,
      rawId: it.id,
      module: 'interventi',
      moduleLabel: 'Rapporti Intervento',
      category: 'cantiere',
      shortType: 'Intervento',
      title: `Rapporto Intervento N° ${num} — ${client}`,
      clientName: client,
      subtitle: [it.titolo_intervento || '', loc].filter(Boolean).join(' · '),
      location: it.ubicazione?.comune || it.committente?.comune || loc,
      date: it.date || String(it.updated_at || '').slice(0, 10),
      updatedAt: it.updated_at || it.created_at || it.date || '',
      amount: it.economico?.mostra_in_stampa ? totals.totaleIvato : 0,
      amountSuffix: '',
      searchText: [
        num,
        client,
        loc,
        it.titolo_intervento,
        it.codice_catasto,
        it.apparecchio?.marca,
        it.apparecchio?.modello,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
      raw: it,
    });
  });

  // 3. Libretti Impianto
  (libretti || []).forEach((lib) => {
    const num = lib.libretto_number || '—';
    const client = lib.committente_nome || getRespName(lib.responsabile, 'Impianto');
    const loc = getUbLocation(lib.ubicazione);
    items.push({
      id: `libretto:${lib.id}`,
      rawId: lib.id,
      module: 'libretto',
      moduleLabel: 'Libretti Impianto',
      category: 'normativa',
      shortType: 'Libretto',
      title: `Libretto Impianto N° ${num} — ${client}`,
      clientName: client,
      subtitle: [lib.ubicazione?.comune || loc, lib.codice_catasto ? `Catasto ${lib.codice_catasto}` : '']
        .filter(Boolean)
        .join(' · '),
      location: lib.ubicazione?.comune || loc,
      date: lib.date || String(lib.updated_at || '').slice(0, 10),
      updatedAt: lib.updated_at || lib.created_at || lib.date || '',
      amount: 0,
      amountSuffix: '',
      searchText: [
        num,
        client,
        loc,
        lib.codice_catasto,
        lib.ubicazione?.pdr,
        lib.ubicazione?.pod,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
      raw: lib,
    });
  });

  // 4. Di.Co. 37/08
  (dicos || []).forEach((d) => {
    const num = d.dico_number || '—';
    const client = d.client?.name || 'Committente';
    const loc = [d.location?.address, d.location?.city].filter(Boolean).join(', ');
    items.push({
      id: `dico:${d.id}`,
      rawId: d.id,
      module: 'dico',
      moduleLabel: 'Di.Co. 37/08',
      category: 'normativa',
      shortType: 'Di.Co.',
      title: `Di.Co. 37/08 N° ${num} — ${client}`,
      clientName: client,
      subtitle: [d.impianto_descrizione || '', loc].filter(Boolean).join(' · '),
      location: d.location?.city || loc,
      date: d.date || String(d.updated_at || '').slice(0, 10),
      updatedAt: d.updated_at || d.created_at || d.date || '',
      amount: 0,
      amountSuffix: '',
      searchText: [
        num,
        client,
        loc,
        d.impianto_descrizione,
        d.relazione_schematica?.pdr,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
      raw: d,
    });
  });

  // 5. Schede F-Gas
  (fgasList || []).forEach((fg) => {
    const num = fg.scheda_number || '—';
    const op = getFgasOperatorDisplay(fg.operatore) || 'Operatore';
    const loc = getFgasLocationDisplay(fg);
    const dl = computeFgasDeadlineInfo(fg.data_intervento, fg.trasmessa);
    items.push({
      id: `fgas:${fg.id}`,
      rawId: fg.id,
      module: 'fgas',
      moduleLabel: 'Banca Dati F-Gas',
      category: 'normativa',
      shortType: 'F-Gas',
      title: `Scheda F-Gas N° ${num} — ${op}`,
      clientName: op,
      subtitle: [dl.label, fg.luogo?.comune || fg.operatore?.comune || ''].filter(Boolean).join(' · '),
      location: fg.luogo?.comune || fg.operatore?.comune || loc,
      date: fg.data_intervento || String(fg.updated_at || '').slice(0, 10),
      updatedAt: fg.updated_at || fg.created_at || fg.data_intervento || '',
      amount: 0,
      amountSuffix: '',
      deadlineInfo: dl,
      searchText: [
        num,
        op,
        loc,
        fg.codice_catasto,
        fg.numero_pratica_banca_dati,
        ...(fg.apparecchi || []).map((a) => `${a.fabbricante} ${a.modello} ${a.matricola} ${a.fluido_frigorigeno}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
      raw: fg,
    });
  });

  // 6. RCEE Tipo 1 (Caldaie)
  (rcee1s || []).forEach((r) => {
    const num = r.rcee_number || '—';
    const client = getRespName(r.responsabile, 'Impianto');
    const loc = getUbLocation(r.ubicazione);
    items.push({
      id: `rcee1:${r.id}`,
      rawId: r.id,
      module: 'rcee1',
      moduleLabel: 'RCEE Tipo 1',
      category: 'normativa',
      shortType: 'RCEE 1',
      title: `RCEE Tipo 1 N° ${num} — ${client}`,
      clientName: client,
      subtitle: [loc, r.codice_catasto ? `Catasto ${r.codice_catasto}` : ''].filter(Boolean).join(' · '),
      location: r.ubicazione?.comune || loc,
      date: r.data_controllo || String(r.updated_at || '').slice(0, 10),
      updatedAt: r.updated_at || r.created_at || r.data_controllo || '',
      amount: 0,
      amountSuffix: '',
      searchText: [num, client, loc, r.codice_catasto, r.ubicazione?.pdr]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
      raw: r,
    });
  });

  // 7. RCEE Tipo 2 (PdC / Frigo)
  (rcees || []).forEach((r) => {
    const num = r.rcee_number || '—';
    const client = getRespName(r.responsabile, 'Impianto');
    const loc = getUbLocation(r.ubicazione);
    items.push({
      id: `rcee:${r.id}`,
      rawId: r.id,
      module: 'rcee',
      moduleLabel: 'RCEE Tipo 2',
      category: 'normativa',
      shortType: 'RCEE 2',
      title: `RCEE Tipo 2 N° ${num} — ${client}`,
      clientName: client,
      subtitle: [loc, r.codice_catasto ? `Catasto ${r.codice_catasto}` : ''].filter(Boolean).join(' · '),
      location: r.ubicazione?.comune || loc,
      date: r.data_controllo || String(r.updated_at || '').slice(0, 10),
      updatedAt: r.updated_at || r.created_at || r.data_controllo || '',
      amount: 0,
      amountSuffix: '',
      searchText: [num, client, loc, r.codice_catasto, r.ubicazione?.pod]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
      raw: r,
    });
  });

  // 8. Contratti di Manutenzione
  (contratti || []).forEach((c) => {
    const num = c.contratto_number || '—';
    const client = getRespName(c.committente, 'Committente');
    const loc = getUbLocation(c.ubicazione);
    const fee = parseAmount(c.canone_annuo);
    items.push({
      id: `contratti:${c.id}`,
      rawId: c.id,
      module: 'contratti',
      moduleLabel: 'Contratti Manutenzione',
      category: 'manutenzioni',
      shortType: 'Contratto',
      title: `Contratto N° ${num} — ${client}`,
      clientName: client,
      subtitle: [loc, c.data_scadenza ? `Scad. ${formatDate(c.data_scadenza)}` : '']
        .filter(Boolean)
        .join(' · '),
      location: c.ubicazione?.comune || loc,
      date: c.date || String(c.updated_at || '').slice(0, 10),
      updatedAt: c.updated_at || c.created_at || c.date || '',
      amount: fee,
      amountSuffix: '/a',
      searchText: [num, client, loc, c.codice_catasto]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
      raw: c,
    });
  });

  // 9. Verbali Rapidi
  (verbali || []).forEach((v) => {
    const num = v.verbale_number || '—';
    const client = v.committente?.nome || 'Committente';
    const loc = getVerbaleLocationString(v);
    const tipoShort = TIPI_VERBALE.find((t) => t.id === v.tipo)?.short || 'Verbale';
    items.push({
      id: `verbali:${v.id}`,
      rawId: v.id,
      module: 'verbali',
      moduleLabel: 'Verbali Rapidi',
      category: 'cantiere',
      shortType: tipoShort,
      title: `Verbale ${tipoShort} N° ${num} — ${client}`,
      clientName: client,
      subtitle: loc,
      location: v.ubicazione?.comune || v.committente?.comune || loc,
      date: v.date || String(v.updated_at || '').slice(0, 10),
      updatedAt: v.updated_at || v.created_at || v.date || '',
      amount: 0,
      amountSuffix: '',
      searchText: [num, tipoShort, client, loc, v.i40?.pdr, v.prova_gas?.pdr, v.i40?.codice_pratica]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
      raw: v,
    });
  });

  // 10. Pratiche RAEE & RENTRI
  (raees || []).forEach((r) => {
    const num = r.ddt_number || '—';
    const client = r.cliente?.nome || 'Cliente';
    const loc = r.luogo_ritiro?.comune || r.cliente?.comune || '';
    items.push({
      id: `raee:${r.id}`,
      rawId: r.id,
      module: 'raee',
      moduleLabel: 'RAEE & RENTRI',
      category: 'normativa',
      shortType: r.regime === 'ordinario_rentri' ? 'RENTRI' : 'RAEE 1c1',
      title: `DDT RAEE N° ${num} — ${client}`,
      clientName: client,
      subtitle: [
        r.regime === 'ordinario_rentri'
          ? `RENTRI ${r.rentri?.numero_xfir || 'xFIR'}`
          : r.stato === 'conferito'
            ? 'Conferito ✓'
            : 'In Deposito D6',
        loc,
      ]
        .filter(Boolean)
        .join(' · '),
      location: loc,
      date: r.date || String(r.updated_at || '').slice(0, 10),
      updatedAt: r.updated_at || r.created_at || r.date || '',
      amount: 0,
      amountSuffix: '',
      searchText: [
        num,
        client,
        loc,
        r.rentri?.numero_xfir,
        ...(r.items || []).map((i) => `${i.raggruppamento} ${i.codice_eer} ${i.descrizione}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
      raw: r,
    });
  });

  // 10. Note di lavoro
  (notes || []).forEach((n) => {
    const title = n.title || n.client_name || 'Nota di lavoro';
    items.push({
      id: `notes:${n.id}`,
      rawId: n.id,
      module: 'notes',
      moduleLabel: 'Note',
      category: 'cantiere',
      shortType: 'Nota',
      title: `Nota — ${title}`,
      clientName: n.client_name || title,
      subtitle: String(n.body || n.content || '').slice(0, 75),
      location: '',
      date: String(n.updated_at || n.created_at || '').slice(0, 10),
      updatedAt: n.updated_at || n.created_at || '',
      amount: 0,
      amountSuffix: '',
      searchText: [n.title, n.client_name, n.body, n.content].filter(Boolean).join(' ').toLowerCase(),
      raw: n,
    });
  });

  // Ordina tutti i documenti dal più recente modificato
  const sortedItems = [...items].sort((a, b) =>
    String(b.updatedAt || b.date || '').localeCompare(String(a.updatedAt || a.date || '')),
  );

  // --- KPI 1: Preventivi del mese (con fallback al totale archivio se il mese corrente è a 0) ---
  const quoteItems = sortedItems.filter((i) => i.module === 'quote');
  const monthQuoteItems = quoteItems.filter((i) => isSameMonth(i.date, today));
  const monthQuotesTotal = monthQuoteItems.reduce((sum, i) => sum + i.amount, 0);
  const allQuotesTotal = quoteItems.reduce((sum, i) => sum + i.amount, 0);

  // --- KPI 2: Canoni contratti attivi ---
  const activeContratti = (contratti || []).filter(
    (c) => !c.data_scadenza || String(c.data_scadenza) >= today,
  );
  const canoniAnnuiTotale = activeContratti.reduce((sum, c) => sum + parseAmount(c.canone_annuo), 0);

  // --- KPI 3: Interventi del mese ---
  const monthInterventi = (interventi || []).filter((it) => isSameMonth(it.date, today));

  // --- KPI 4: Pratiche F-Gas pendenti + urgenza più vicina ---
  const pendingFgas = (fgasList || [])
    .filter((fg) => !fg.trasmessa)
    .map((fg) => ({
      raw: fg,
      deadline: computeFgasDeadlineInfo(fg.data_intervento, false),
    }))
    .sort((a, b) => {
      const da = a.deadline.daysLeft ?? 999;
      const db = b.deadline.daysLeft ?? 999;
      return da - db;
    });

  const mostUrgentFgas = pendingFgas[0] || null;

  // --- Barra Ripartizione lavori ---
  const breakdownCounts = {
    preventivi: quoteItems.length,
    manutenzioni: (contratti || []).length + (rcees || []).length + (rcee1s || []).length,
    interventi: (interventi || []).length + (verbali || []).length,
    normativa: (libretti || []).length + (dicos || []).length + (fgasList || []).length + (raees || []).length,
  };
  const breakdownTotal =
    breakdownCounts.preventivi +
    breakdownCounts.manutenzioni +
    breakdownCounts.interventi +
    breakdownCounts.normativa;

  const pct = (n) => (breakdownTotal > 0 ? Math.round((n / breakdownTotal) * 100) : 0);
  const breakdown = [
    {
      id: 'preventivi',
      label: 'Preventivi',
      count: breakdownCounts.preventivi,
      pct: pct(breakdownCounts.preventivi),
      color: '#14532d',
    },
    {
      id: 'manutenzioni',
      label: 'Manutenzioni',
      count: breakdownCounts.manutenzioni,
      pct: pct(breakdownCounts.manutenzioni),
      color: '#2e8b57',
    },
    {
      id: 'interventi',
      label: 'Interventi',
      count: breakdownCounts.interventi,
      pct: pct(breakdownCounts.interventi),
      color: '#0d9488',
    },
    {
      id: 'normativa',
      label: 'Normativa',
      count: breakdownCounts.normativa,
      pct: pct(breakdownCounts.normativa),
      color: '#eab308',
    },
  ];

  // --- Tabella "Ultimi Preventivi & Contratti" (con anche Rapporti con importo) ---
  const economicRows = sortedItems
    .filter(
      (i) =>
        i.module === 'quote' ||
        i.module === 'contratti' ||
        (i.module === 'interventi' && i.amount > 0),
    )
    .slice(0, 6);

  // --- Appuntamenti oggi (opzionale per badge rapido) ---
  const todayEvents = (events || []).filter((e) => String(e.date || '').slice(0, 10) === today);

  return {
    allItems: sortedItems,
    resumeItem: sortedItems[0] || null,
    kpis: {
      monthQuotesTotal,
      monthQuotesCount: monthQuoteItems.length,
      allQuotesTotal,
      allQuotesCount: quoteItems.length,
      canoniAnnuiTotale,
      activeContrattiCount: activeContratti.length,
      monthInterventiCount: monthInterventi.length,
      totalInterventiCount: (interventi || []).length,
      pendingFgasCount: pendingFgas.length,
      mostUrgentFgas,
      todayEventsCount: todayEvents.length,
    },
    breakdown,
    breakdownTotal,
    economicRows,
  };
}