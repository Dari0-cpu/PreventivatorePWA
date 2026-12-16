import React, { useState, useRef, useEffect, useMemo } from 'react';
import html2pdf from 'html2pdf.js';
import { useQuote } from './useQuote';
import { IssuerPanel } from './IssuerPanel';
import { ClientPanel } from './ClientPanel';
import { DocumentMeta } from './DocumentMeta';
import { SectionEditor } from './SectionEditor';
import { TermsPanel } from './TermsPanel';
import { QuotePreview } from './QuotePreview';
import { TotalsBar } from './TotalsBar';
import { Panel } from '../components/Panel';
import { useAuth } from '../core/auth/authContext';
import { NotesView } from '../notes/NotesView';
import { CalendarView } from '../calendar/CalendarView';
import { DicoView } from '../dico/DicoView';
import { DicoPrintPreview } from '../dico/DicoPrintPreview';
import {
  createEmptyDico,
  createDicoFromLibretto,
  computeNextDicoNumber,
  getSavedDicos,
  saveDicoToArchive,
  deleteDicoFromArchive,
} from '../dico/dicoModel';

import {
  saveLastQuoteNumber,
  getSavedQuotes,
  saveQuoteToArchive,
  deleteQuoteFromArchive,
  exportQuoteToFile,
  fetchNextQuoteNumber,
  makeId,
  createEmptySection,
  formatClientAddress,
} from './quoteModel';
import {
  getSavedNotes,
  saveNoteToArchive,
  deleteNoteFromArchive,
  noteBodyToQuoteHtml,
} from '../notes/noteModel';
import {
  getCalendarEvents,
  saveCalendarEvent,
  toggleCalendarEventDone,
  deleteCalendarEvent,
} from '../calendar/calendarModel';
import { todayIso, formatDate, formatCurrency } from '../lib/format';
import { computeQuoteTotals } from '../lib/totals';


import { LibrettoView } from '../libretto/LibrettoView';
import { LibrettoPrintPreview } from '../libretto/LibrettoPrintPreview';
import {
  createEmptyLibretto,
  computeNextLibrettoNumber,
  getSavedLibretti,
  saveLibrettoToArchive,
  deleteLibrettoFromArchive,
} from '../libretto/librettoModel';

import { RceeView } from '../rcee/RceeView';
import { RceePrintPreview } from '../rcee/RceePrintPreview';
import {
  createEmptyRcee,
  createRceeFromLibretto,
  computeNextRceeNumber,
  getSavedRcees,
  saveRceeToArchive,
  deleteRceeFromArchive,
} from '../rcee/rceeModel';

import { ContrattoView } from '../contratti/ContrattoView';
import { ContrattoPrintPreview } from '../contratti/ContrattoPrintPreview';
import {
  createEmptyContratto,
  createContrattoFromLibretto,
  computeNextContrattoNumber,
  getSavedContratti,
  saveContrattoToArchive,
  deleteContrattoFromArchive,
} from '../contratti/contrattoModel';


import { Rcee1View } from '../rcee1/Rcee1View';
import { Rcee1PrintPreview } from '../rcee1/Rcee1PrintPreview';
import {
  createEmptyRcee1,
  createRcee1FromLibretto,
  computeNextRcee1Number,
  getSavedRcee1s,
  saveRcee1ToArchive,
  deleteRcee1FromArchive,
} from '../rcee1/rcee1Model';

import { InterventoView } from '../interventi/InterventoView';
import { InterventoPrintPreview } from '../interventi/InterventoPrintPreview';
import {
  createEmptyIntervento,
  createInterventoFromLibretto,
  createInterventoFromContratto, // <-- AGGIUNGI QUESTA RIGA
  computeNextInterventoNumber,
  getSavedInterventi,
  saveInterventoToArchive,
  deleteInterventoFromArchive,
  getInterventoLocationString,
} from '../interventi/interventoModel';


import { FgasView } from '../fgas/FgasView';
import { FgasPrintPreview } from '../fgas/FgasPrintPreview';
import {
  createEmptyFgas,
  createFgasFromLibretto,
  createFgasFromIntervento,
  computeNextFgasNumber,
  computeFgasDeadlineInfo,
  getFgasLocationDisplay,
  getFgasOperatorDisplay,
  getSavedFgasList,
  saveFgasToArchive,
  deleteFgasFromArchive,
} from '../fgas/fgasModel';

import { VerbaliView } from '../verbali/VerbaliView';
import { VerbaliPrintPreview } from '../verbali/VerbaliPrintPreview';
import {
  createEmptyVerbale,
  computeNextVerbaleNumber,
  getSavedVerbali,
  saveVerbaleToArchive,
  deleteVerbaleFromArchive,
} from '../verbali/verbaliModel';
import { ToolboxView } from '../toolbox/ToolboxView';
import { sanitizeQuoteDoc } from '../core/sanitize';

import { DashboardView } from '../dashboard/DashboardView';


import { RaeeView } from '../raee/RaeeView';
import { RaeePrintPreview } from '../raee/RaeePrintPreview';
import {
  createEmptyRaee,
  createRaeeFromLibretto,
  createRaeeFromIntervento,
  computeNextRaeeNumber,
  computeRaeeTotals,
  getRaeeOriginLocation,
  getSavedRaees,
  saveRaeeToArchive,
  deleteRaeeFromArchive,
} from '../raee/raeeModel';


/* Icone SVG minimali */
const IconFile = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <line x1="16" y1="13" x2="8" y2="13" />
    <line x1="16" y1="17" x2="8" y2="17" />
  </svg>
);

const IconRecycle = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M7 19H4.815a1.83 1.83 0 0 1-1.57-.881 1.785 1.785 0 0 1-.004-1.784L7.196 9.5" />
    <path d="M11 19h8.2a1.8 1.8 0 0 0 1.55-.89 1.78 1.78 0 0 0 0-1.78L17.5 10.5" />
    <path d="M14 4.5l-2-3-2 3" />
    <path d="M15.5 7.5L12 2 8.5 7.5" />
    <path d="M7 19l2-2-2-2" />
    <path d="M19 13l-2 2 2 2" />
  </svg>
);

const IconArchive = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="21 8 21 21 3 21 3 8" />
    <rect x="1" y="3" width="22" height="5" />
    <line x1="10" y1="12" x2="14" y2="12" />
  </svg>
);

const IconBook = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
  </svg>
);

const IconDashboard = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="14" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
  </svg>
);

const IconNotes = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
  </svg>
);

const IconCalendar = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

const IconShield = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    <polyline points="9 12 11 14 15 10" />
  </svg>
);

const IconPlus = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

const IconSave = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
    <polyline points="17 21 17 13 7 13 7 21" />
    <polyline points="7 3 7 8 15 8" />
  </svg>
);

const IconDownload = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);

const IconPrinter = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="6 9 6 2 18 2 18 9" />
    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
    <rect x="6" y="14" width="12" height="8" />
  </svg>
);

const IconSearch = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

const IconMenu = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="3" y1="6" x2="21" y2="6" />
    <line x1="3" y1="12" x2="21" y2="12" />
    <line x1="3" y1="18" x2="21" y2="18" />
  </svg>
);

const IconClipboard = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
    <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
    <path d="M9 14l2 2 4-4" />
  </svg>
);

const IconFlame = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
  </svg>
);

const IconContract = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <path d="M9 15l2 2 4-4" />
  </svg>
);

const IconWrench = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
  </svg>
);

const IconSnowflake = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="2" y1="12" x2="22" y2="12" />
    <line x1="12" y1="2" x2="12" y2="22" />
    <path d="M20 16l-4-4 4-4" />
    <path d="M4 8l4 4-4 4" />
    <path d="M16 4l-4 4-4-4" />
    <path d="M8 20l4-4 4 4" />
  </svg>
);

const IconFileCheck = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <path d="M9 15l2 2 4-4" />
  </svg>
);

const IconCalculator = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="2" width="16" height="20" rx="2" />
    <line x1="8" y1="6" x2="16" y2="6" />
    <line x1="8" y1="11" x2="8.01" y2="11" />
    <line x1="12" y1="11" x2="12.01" y2="11" />
    <line x1="16" y1="11" x2="16.01" y2="11" />
    <line x1="8" y1="15" x2="8.01" y2="15" />
    <line x1="12" y1="15" x2="12.01" y2="15" />
    <line x1="16" y1="15" x2="16.01" y2="15" />
    <line x1="8" y1="19" x2="16" y2="19" />
  </svg>
);

const ThemeToggleBtn = ({ theme, onToggle }) => {
  const isDark = theme === 'dark';
  return (
    <button
      type="button"
      className={`btn btn-icon theme-toggle-btn ${isDark ? 'is-dark' : ''}`}
      onClick={onToggle}
      title={isDark ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
      aria-label={isDark ? 'Passa al tema chiaro' : 'Passa al tema scuro'}
    >
      <span className="theme-icon-stack" aria-hidden="true">
        {/* Sole */}
        <svg
          className="theme-icon theme-icon-sun"
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="5" />
          <line x1="12" y1="1" x2="12" y2="3" />
          <line x1="12" y1="21" x2="12" y2="23" />
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
          <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
          <line x1="1" y1="12" x2="3" y2="12" />
          <line x1="21" y1="12" x2="23" y2="12" />
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
          <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
        </svg>

        {/* Luna */}
        <svg
          className="theme-icon theme-icon-moon"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      </span>
    </button>
  );
};

export default function QuoteBuilder() {
  const { session, signOut } = useAuth();
  const {
    quote,
    clients,
    totals,
    savedAt,
    setField,
    setClientField,
    setIssuerField,
    applyClient,
    rememberClient,
    saveClient,
    appendText,
    addSection,
    updateSection,
    removeSection,
    moveSection,
    addLine,
    updateLine,
    duplicateLine,
    removeLine,
    startNewQuote,
  } = useQuote();

  // Di base apre sempre su Preventivo nuovo ('editor')
  const [activeView, setActiveView] = useState('dashboard');

  const [theme, setTheme] = useState(() => {
    try {
      return window.localStorage.getItem('crima_theme') || 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem('crima_theme', theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobilePreview, setMobilePreview] = useState(false);

  const [archivedQuotes, setArchivedQuotes] = useState([]);
  const [notes, setNotes] = useState([]);
  const [calendarEvents, setCalendarEvents] = useState([]);

  const [dicos, setDicos] = useState([]);
  const [activeDico, setActiveDico] = useState(() => createEmptyDico('1'));

  const [libretti, setLibretti] = useState([]);
  const [activeLibretto, setActiveLibretto] = useState(() => createEmptyLibretto('1'));

  const [rcee1s, setRcee1s] = useState([]);
  const [activeRcee1, setActiveRcee1] = useState(() => createEmptyRcee1('1'));

  const [rcees, setRcees] = useState([]);
  const [activeRcee, setActiveRcee] = useState(() => createEmptyRcee('1'));

  const [contratti, setContratti] = useState([]);
  const [activeContratto, setActiveContratto] = useState(() => createEmptyContratto('1'));

  const [interventi, setInterventi] = useState([]);
  const [activeIntervento, setActiveIntervento] = useState(() => createEmptyIntervento('1'));

  const [fgasList, setFgasList] = useState([]);
  const [activeFgas, setActiveFgas] = useState(() => createEmptyFgas('1'));

  const [verbali, setVerbali] = useState([]);
  const [activeVerbale, setActiveVerbale] = useState(() => createEmptyVerbale('1'));

  const [raees, setRaees] = useState([]);
  const [activeRaee, setActiveRaee] = useState(() => createEmptyRaee('1'));
  const [raeePrintMode, setRaeePrintMode] = useState('ddt');

  const [archiveQuery, setArchiveQuery] = useState('');
  const [saveNotice, setSaveNotice] = useState('');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [newNoteTrigger, setNewNoteTrigger] = useState(0);
  const [jumpTodayTrigger, setJumpTodayTrigger] = useState(0);
  const [calendarPrefill, setCalendarPrefill] = useState(null);

  const fileInputRef = useRef(null);

  const getPdfFileName = () => {
    const num = (quote.quote_number || '').trim();
    const client = (quote.client?.name || '').trim() || 'Cliente';
    const clean = (str) => str.replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '_');
    return num ? `Preventivo_${clean(num)}_${clean(client)}` : `Preventivo_${clean(client)}`;
  };

  useEffect(() => {
    getSavedQuotes().then(setArchivedQuotes);
    getSavedNotes().then(setNotes);
    getCalendarEvents().then(setCalendarEvents);

    getSavedDicos().then((list) => {
      setDicos(list);
      setActiveDico((prev) =>
        prev.client?.name || prev.impianto_descrizione
          ? prev
          : createEmptyDico(computeNextDicoNumber(list)),
      );
    });

    getSavedLibretti().then((list) => {
      setLibretti(list);
      setActiveLibretto((prev) =>
        prev.committente_nome || (prev.macchine_frigo?.length || 0) > 0
          ? prev
          : createEmptyLibretto(computeNextLibrettoNumber(list)),
      );
    });

    getSavedRcee1s().then((list) => {
      setRcee1s(list);
      setActiveRcee1((prev) =>
        prev.responsabile?.ragione_sociale || prev.ubicazione?.indirizzo
          ? prev
          : createEmptyRcee1(computeNextRcee1Number(list)),
      );
    });

    getSavedRcees().then((list) => {
      setRcees(list);
      setActiveRcee((prev) =>
        prev.responsabile?.ragione_sociale || prev.ubicazione?.indirizzo
          ? prev
          : createEmptyRcee(computeNextRceeNumber(list)),
      );
    });

    getSavedContratti().then((list) => {
      setContratti(list);
      setActiveContratto((prev) =>
        prev.committente?.ragione_sociale || prev.ubicazione?.indirizzo
          ? prev
          : createEmptyContratto(computeNextContrattoNumber(list)),
      );
    });

    getSavedInterventi().then((list) => {
      setInterventi(list);
      setActiveIntervento((prev) =>
        prev.committente?.nome || prev.lavoro_eseguito
          ? prev
          : createEmptyIntervento(computeNextInterventoNumber(list)),
      );
    });

    getSavedFgasList().then((list) => {
      setFgasList(list);
      setActiveFgas((prev) =>
        prev.operatore?.ragione_sociale || prev.operatore?.cognome
          ? prev
          : createEmptyFgas(computeNextFgasNumber(list)),
      );
    });

    getSavedVerbali().then((list) => {
      setVerbali(list);
      setActiveVerbale((prev) =>
        prev.committente?.nome || prev.i40?.pdr || prev.prova_gas?.pdr
          ? prev
          : createEmptyVerbale(computeNextVerbaleNumber(list)),
      );
    });

    getSavedRaees().then((list) => {
      setRaees(list);
      setActiveRaee((prev) =>
        prev.cliente?.nome || (prev.items || []).some((i) => i.descrizione)
          ? prev
          : createEmptyRaee(computeNextRaeeNumber(list)),
      );
    });

    if (!quote.quote_number) {
      fetchNextQuoteNumber().then((nextNum) => setField('quote_number', nextNum));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const todayEventsCount = useMemo(() => {
    const today = todayIso();
    return calendarEvents.filter((ev) => ev.date === today && !ev.done).length;
  }, [calendarEvents]);

  const pendingFgasCount = useMemo(
    () => fgasList.filter((item) => !item.trasmessa).length,
    [fgasList],
  );

  const openRaeeCount = useMemo(
    () =>
      raees.filter(
        (r) =>
          (r.regime !== 'ordinario_rentri' && r.stato === 'in_deposito_d6' && !r.data_conferimento_finale) ||
          (r.regime === 'ordinario_rentri' && !r.rentri?.quarta_copia_ricevuta),
      ).length,
    [raees],
  );

  const filteredArchive = useMemo(() => {
    const q = archiveQuery.trim().toLowerCase();
    if (!q) return archivedQuotes;
    return archivedQuotes.filter((item) => {
      const num = String(item.quote_number || '').toLowerCase();
      const client = String(item.client?.name || '').toLowerCase();
      const obj = String(item.object_title || '').toLowerCase();
      return num.includes(q) || client.includes(q) || obj.includes(q);
    });
  }, [archivedQuotes, archiveQuery]);

  const handleSaveQuote = async () => {
    setSaveNotice('Salvataggio…');
    const updatedList = await saveQuoteToArchive(quote, totals.total);
    setArchivedQuotes(updatedList);
    setSaveNotice('Salvato');
    window.setTimeout(() => setSaveNotice(''), 2500);
  };

  const handleDeleteFromArchive = async (quoteId) => {
    if (!window.confirm('Eliminare definitivamente questo preventivo dall’archivio?')) return;
    const updatedList = await deleteQuoteFromArchive(quoteId);
    setArchivedQuotes(updatedList);
  };

  const loadQuoteIntoEditor = (rawQuote) => {
    const savedQuote = sanitizeQuoteDoc(rawQuote);
    const fields = [
      'id',
      'quote_number',
      'date',
      'object_title',
      'doc_title',
      'intro_text',
      'payment_terms',
      'notes',
      'show_total',
      'issuer',
      'client',
      'sections',
    ];
    fields.forEach((field) => {
      if (savedQuote[field] !== undefined) {
        setField(field, savedQuote[field]);
      } else if (field === 'doc_title' || field === 'intro_text') {
        setField(field, '');
      }
    });
    setActiveView('editor');
    setSidebarOpen(false);
  };

  const handleDuplicateFromArchive = async (savedQuote) => {
    const nextNum = await fetchNextQuoteNumber();
    const duplicated = {
      ...savedQuote,
      id: makeId('quote'),
      quote_number: nextNum,
      date: todayIso(),
    };
    loadQuoteIntoEditor(duplicated);
  };

  const handleImportFile = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const parsed = sanitizeQuoteDoc(JSON.parse(String(e.target?.result || '')));
        if (parsed && Array.isArray(parsed.sections)) {
          loadQuoteIntoEditor(parsed);
          const importedTotal = computeQuoteTotals(parsed.sections).total;
          const updatedList = await saveQuoteToArchive(parsed, importedTotal);
          setArchivedQuotes(updatedList);
        } else {
          window.alert('File non valido.');
        }
      } catch {
        window.alert('Impossibile leggere il file selezionato.');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const handlePrint = () => {
    handleSaveQuote();
    setMobilePreview(false);
    const previousTitle = document.title;
    document.title = getPdfFileName();
    window.setTimeout(() => {
      window.print();
      document.title = previousTitle;
    }, 60);
  };

  const handleDownloadPdf = async () => {
    await handleSaveQuote();
    const element = document.getElementById('documento-preventivo');
    if (!element) return;

    try {
      setIsGeneratingPdf(true);
      const opt = {
        margin: [12, 12, 20, 12],
        filename: `${getPdfFileName()}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'] },
      };

      const worker = html2pdf().set(opt).from(element).toPdf();
      const pdf = await worker.get('pdf');
      const totalPages = pdf.internal.getNumberOfPages();

      const leftText = [
        quote.issuer.name || 'CRI.MA. IMPIANTI S.R.L.',
        quote.issuer.address,
        quote.issuer.vat ? `P.IVA ${quote.issuer.vat}` : '',
      ]
        .filter(Boolean)
        .join('  ·  ');

      const rightText = [quote.issuer.phone, quote.issuer.email]
        .filter(Boolean)
        .join('  ·  ');

      for (let i = 1; i <= totalPages; i += 1) {
        pdf.setPage(i);
        pdf.setDrawColor(203, 213, 225);
        pdf.setLineWidth(0.3);
        pdf.line(12, 282, 198, 282);

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(6.8);
        pdf.setTextColor(100, 116, 139);
        pdf.text(leftText, 12, 286.5, { maxWidth: 112 });
        if (rightText) {
          pdf.text(`${rightText}  |  Pag. ${i}/${totalPages}`, 198, 286.5, {
            align: 'right',
          });
        } else {
          pdf.text(`Pag. ${i}/${totalPages}`, 198, 286.5, { align: 'right' });
        }
      }

      await worker.save();
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleNewQuote = async () => {
    const hasContent = quote.client.name.trim() || quote.object_title.trim();
    if (
      hasContent &&
      !window.confirm(
        'Iniziare un nuovo preventivo? (Salva prima se non vuoi perdere la bozza attuale).',
      )
    ) {
      return;
    }
    saveLastQuoteNumber(quote.quote_number);
    startNewQuote();
    const nextNum = await fetchNextQuoteNumber();
    setField('quote_number', nextNum);
    setActiveView('editor');
    setSidebarOpen(false);
  };

  /* --- Azioni modulo Note --- */
  const handleSaveNote = async (noteData) => {
    const updatedList = await saveNoteToArchive(noteData);
    setNotes(updatedList);
    return updatedList.find((item) => item.id === noteData.id) || noteData;
  };

  const handleDeleteNote = async (noteId) => {
    const updatedList = await deleteNoteFromArchive(noteId);
    setNotes(updatedList);
  };

  /* --- Collegamento Nota -> Preventivo --- */
  const handleCreateQuoteFromNote = async (note) => {
    const hasDraftContent = quote.client.name.trim() || quote.object_title.trim();
    if (
      hasDraftContent &&
      !window.confirm(
        'Creare un nuovo preventivo da questa nota? La bozza corrente nell’editor verrà sostituita.',
      )
    ) {
      return;
    }

    const nextNum = await fetchNextQuoteNumber();
    startNewQuote();
    setField('quote_number', nextNum);
    if (note.client) {
      applyClient(note.client);
    }
    if (note.title?.trim()) {
      setField('object_title', note.title.trim());
    }
    if (note.body?.trim()) {
      const firstSection = {
        ...createEmptySection(note.title?.trim() || 'Preventivo di spesa'),
        body: noteBodyToQuoteHtml(note.body),
      };
      setField('sections', [firstSection]);
    }
    setActiveView('editor');
    setSidebarOpen(false);
  };

  /* --- Collegamento Nota -> Calendario --- */
  const handleScheduleFromNote = (note) => {
    setCalendarPrefill({
      client_name: note.client?.name || '',
      address: formatClientAddress(note.client) || '',
      phone: note.client?.phone || '',
      title: note.title?.trim() || 'Sopralluogo',
      notes: '',
    });
    setActiveView('calendar');
    setSidebarOpen(false);
  };

  /* --- Azioni modulo Calendario --- */
  const handleSaveEvent = async (eventData) => {
    const updatedList = await saveCalendarEvent(eventData);
    setCalendarEvents(updatedList);
  };

  const handleToggleEventDone = async (eventItem, done) => {
    const updatedList = await toggleCalendarEventDone(eventItem, done);
    setCalendarEvents(updatedList);
  };

  const handleDeleteEvent = async (eventId) => {
    const updatedList = await deleteCalendarEvent(eventId);
    setCalendarEvents(updatedList);
  };

  /* --- Azioni modulo DiCo 37/08 --- */
  const handleSaveDico = async (dicoData) => {
    const updatedList = await saveDicoToArchive(dicoData);
    setDicos(updatedList);
  };

  const handleDeleteDico = async (dicoId) => {
    if (!window.confirm('Eliminare definitivamente questa Dichiarazione di Conformità?')) return;
    const updatedList = await deleteDicoFromArchive(dicoId);
    setDicos(updatedList);
    if (activeDico.id === dicoId) {
      setActiveDico(updatedList[0] || createEmptyDico(computeNextDicoNumber(updatedList)));
    }
  };

  const handleNewDico = () => {
    setActiveDico(createEmptyDico(computeNextDicoNumber(dicos)));
  };

  const handleCreateDicoFromQuote = (sourceQuote) => {
    const fresh = createEmptyDico(computeNextDicoNumber(dicos));
    setActiveDico({
      ...fresh,
      client: { ...fresh.client, ...(sourceQuote.client || {}) },
      location: {
        ...fresh.location,
        address: sourceQuote.client?.address || '',
        cap: sourceQuote.client?.cap || '',
        city: sourceQuote.client?.city || '',
        province: sourceQuote.client?.province || 'RM',
      },
      impianto_descrizione: sourceQuote.object_title || '',
    });
    setActiveView('dico');
    setSidebarOpen(false);
  };

  const handleCreateDicoFromLibretto = (sourceLibretto) => {
    const nextNum = computeNextDicoNumber(dicos);
    const newDico = createDicoFromLibretto(sourceLibretto, nextNum);
    setActiveDico(newDico);
    setActiveView('dico');
    setSidebarOpen(false);
  };

  const handlePrintDico = () => {
    const previousTitle = document.title;
    const num = (activeDico.dico_number || 'bozza').trim();
    const client = (activeDico.client?.name || 'Cliente').trim().replace(/\s+/g, '_');
    document.title = `DiCo_${num}_${client}`;
    window.setTimeout(() => {
      window.print();
      document.title = previousTitle;
    }, 80);
  };

  /* --- Azioni modulo Libretto Impianto (Regione Lazio) --- */
  const handleSaveLibretto = async (libData) => {
    const updatedList = await saveLibrettoToArchive(libData);
    setLibretti(updatedList);
  };

  const handleDeleteLibretto = async (libId) => {
    if (!window.confirm('Eliminare definitivamente questo Libretto Impianto?')) return;
    const updatedList = await deleteLibrettoFromArchive(libId);
    setLibretti(updatedList);
    if (activeLibretto.id === libId) {
      setActiveLibretto(
        updatedList[0] || createEmptyLibretto(computeNextLibrettoNumber(updatedList)),
      );
    }
  };

  const handleNewLibretto = () => {
    setActiveLibretto(createEmptyLibretto(computeNextLibrettoNumber(libretti)));
  };

  const handlePrintLibretto = () => {
    const previousTitle = document.title;
    const num = (activeLibretto.libretto_number || 'bozza').trim();
    const client = (activeLibretto.committente_nome || 'Impianto').trim().replace(/\s+/g, '_');
    document.title = `Libretto_Impianto_Lazio_${num}_${client}`;
    window.setTimeout(() => {
      window.print();
      document.title = previousTitle;
    }, 80);
  };

  /* --- Azioni modulo RCEE Tipo 2 --- */
  const handleSaveRcee = async (rceeData) => {
    const updatedList = await saveRceeToArchive(rceeData);
    setRcees(updatedList);
  };

  const handleDeleteRcee = async (rceeId) => {
    if (!window.confirm('Eliminare definitivamente questo Rapporto RCEE Tipo 2?')) return;
    const updatedList = await deleteRceeFromArchive(rceeId);
    setRcees(updatedList);
    if (activeRcee.id === rceeId) {
      setActiveRcee(updatedList[0] || createEmptyRcee(computeNextRceeNumber(updatedList)));
    }
  };

  const handleNewRcee = () => {
    setActiveRcee(createEmptyRcee(computeNextRceeNumber(rcees)));
  };

  const handleCreateRceeFromLibretto = (sourceLibretto) => {
    const nextNum = computeNextRceeNumber(rcees);
    const draft = createRceeFromLibretto(sourceLibretto, nextNum);
    setActiveRcee(draft);
    setActiveView('rcee');
    setSidebarOpen(false);
  };

  const handlePrintRcee = () => {
    const previousTitle = document.title;
    const num = (activeRcee.rcee_number || 'bozza').trim();
    const client = (
      activeRcee.responsabile?.ragione_sociale ||
      activeRcee.responsabile?.cognome ||
      'Impianto'
    )
      .trim()
      .replace(/\s+/g, '_');
    document.title = `RCEE_Tipo2_${num}_${client}`;
    window.setTimeout(() => {
      window.print();
      document.title = previousTitle;
    }, 80);
  };

  /* --- Azioni modulo RCEE Tipo 1 (Caldaie / Gruppi Termici) --- */
  const handleSaveRcee1 = async (rcee1Data) => {
    const updatedList = await saveRcee1ToArchive(rcee1Data);
    setRcee1s(updatedList);
  };

  const handleDeleteRcee1 = async (rcee1Id) => {
    if (!window.confirm('Eliminare definitivamente questo Rapporto RCEE Tipo 1?')) return;
    const updatedList = await deleteRcee1FromArchive(rcee1Id);
    setRcee1s(updatedList);
    if (activeRcee1.id === rcee1Id) {
      setActiveRcee1(updatedList[0] || createEmptyRcee1(computeNextRcee1Number(updatedList)));
    }
  };

  const handleNewRcee1 = () => {
    setActiveRcee1(createEmptyRcee1(computeNextRcee1Number(rcee1s)));
  };

  const handleCreateRcee1FromLibretto = (sourceLibretto) => {
    const nextNum = computeNextRcee1Number(rcee1s);
    const draft = createRcee1FromLibretto(sourceLibretto, nextNum);
    setActiveRcee1(draft);
    setActiveView('rcee1');
    setSidebarOpen(false);
  };

  const handlePrintRcee1 = () => {
    const previousTitle = document.title;
    const num = (activeRcee1.rcee_number || 'bozza').trim();
    const client = (
      activeRcee1.responsabile?.ragione_sociale ||
      activeRcee1.responsabile?.cognome ||
      'Impianto'
    )
      .trim()
      .replace(/\s+/g, '_');
    document.title = `RCEE_Tipo1_${num}_${client}`;
    window.setTimeout(() => {
      window.print();
      document.title = previousTitle;
    }, 80);
  };

  /* --- Azioni modulo Contratti di Manutenzione --- */
  const handleSaveContratto = async (cntData) => {
    const updatedList = await saveContrattoToArchive(cntData);
    setContratti(updatedList);
  };

  const handleDeleteContratto = async (cntId) => {
    if (!window.confirm('Eliminare definitivamente questo Contratto di Manutenzione?')) return;
    const updatedList = await deleteContrattoFromArchive(cntId);
    setContratti(updatedList);
    if (activeContratto.id === cntId) {
      setActiveContratto(
        updatedList[0] || createEmptyContratto(computeNextContrattoNumber(updatedList)),
      );
    }
  };

  const handleNewContratto = () => {
    setActiveContratto(createEmptyContratto(computeNextContrattoNumber(contratti)));
  };

  const handleCreateContrattoFromLibretto = (sourceLibretto) => {
    const nextNum = computeNextContrattoNumber(contratti);
    const draft = createContrattoFromLibretto(sourceLibretto, nextNum);
    setActiveContratto(draft);
    setActiveView('contratti');
    setSidebarOpen(false);
  };

  const handleScheduleFromContratto = (cnt) => {
    const clientName =
      cnt.committente?.ragione_sociale ||
      [cnt.committente?.cognome, cnt.committente?.nome].filter(Boolean).join(' ') ||
      '';
    const addr = [cnt.ubicazione?.indirizzo, cnt.ubicazione?.civico, cnt.ubicazione?.comune]
      .filter(Boolean)
      .join(', ');
    setCalendarPrefill({
      client_name: clientName,
      address: addr,
      phone: cnt.committente?.telefono || cnt.telefono_loco || '',
      title: `Manutenzione programmata (Contratto N° ${cnt.contratto_number || '—'})`,
      notes: cnt.prossimo_controllo
        ? `Scadenza prevista: ${formatDate(cnt.prossimo_controllo)}`
        : '',
    });
    setActiveView('calendar');
    setSidebarOpen(false);
  };

  const handlePrintContratto = () => {
    const previousTitle = document.title;
    const num = (activeContratto.contratto_number || 'bozza').trim();
    const client = (
      activeContratto.committente?.ragione_sociale ||
      activeContratto.committente?.cognome ||
      'Cliente'
    )
      .trim()
      .replace(/\s+/g, '_');
    document.title = `Contratto_Manutenzione_${num}_${client}`;
    window.setTimeout(() => {
      window.print();
      document.title = previousTitle;
    }, 80);
  };

  /* --- Azioni modulo Rapporti di Intervento --- */
  const handleSaveIntervento = async (intData) => {
    const updatedList = await saveInterventoToArchive(intData);
    setInterventi(updatedList);
  };

  const handleDeleteIntervento = async (intId) => {
    if (!window.confirm('Eliminare definitivamente questo Rapporto di Intervento?')) return;
    const updatedList = await deleteInterventoFromArchive(intId);
    setInterventi(updatedList);
    if (activeIntervento.id === intId) {
      setActiveIntervento(
        updatedList[0] || createEmptyIntervento(computeNextInterventoNumber(updatedList)),
      );
    }
  };

  const handleNewIntervento = () => {
    setActiveIntervento(createEmptyIntervento(computeNextInterventoNumber(interventi)));
  };

  const handleCreateInterventoFromLibretto = (sourceLibretto) => {
    const nextNum = computeNextInterventoNumber(interventi);
    const draft = createInterventoFromLibretto(sourceLibretto, nextNum);
    setActiveIntervento(draft);
    setActiveView('interventi');
    setSidebarOpen(false);
  };

  const handleCreateInterventoFromContratto = (sourceContratto) => {
    const nextNum = computeNextInterventoNumber(interventi);
    const draft = createInterventoFromContratto(sourceContratto, nextNum);
    setActiveIntervento(draft);
    setActiveView('interventi');
    setSidebarOpen(false);
  };

  const handleScheduleFromIntervento = (item) => {
    const isFgas = Boolean(item.fgas?.attivo && !item.fgas?.trasmesso_banca_dati);
    const addr = getInterventoLocationString(item);
    setCalendarPrefill({
      client_name: item.committente?.nome || '',
      address: addr,
      phone: item.committente?.telefono || item.telefono_loco || '',
      title: isFgas
        ? `Trasmissione Banca Dati F-Gas (Rapp. N° ${item.rapporto_number || '—'})`
        : `Follow-up intervento (Rapp. N° ${item.rapporto_number || '—'})`,
      notes: isFgas
        ? `SCADENZA 30 GIORNI da ${formatDate(item.date)}: caricare su bancadati.fgas.it (${
            item.fgas.fluido || 'Gas'
          } ${item.fgas.kg_aggiunti || item.fgas.kg_recuperati || ''} kg).`
        : item.raccomandazioni || item.titolo_intervento || '',
    });
    setActiveView('calendar');
    setSidebarOpen(false);
  };

  const handleCreateQuoteFromIntervento = async (item) => {
    const hasDraftContent = quote.client.name.trim() || quote.object_title.trim();
    if (
      hasDraftContent &&
      !window.confirm(
        'Creare un nuovo preventivo da questo Rapporto di Intervento? La bozza corrente verrà sostituita.',
      )
    ) {
      return;
    }

    const nextNum = await fetchNextQuoteNumber();
    startNewQuote();
    setField('quote_number', nextNum);
    applyClient({
      name: item.committente?.nome || '',
      tax_id: item.committente?.p_iva_cf || '',
      address: item.committente?.indirizzo || '',
      cap: item.committente?.cap || '',
      city: item.committente?.comune || '',
      province: item.committente?.provincia || 'RM',
      phone: item.committente?.telefono || '',
      email: item.committente?.email || '',
    });
    setField(
      'object_title',
      item.titolo_intervento ||
        `Preventivo lavori (Rif. Rapporto Intervento N° ${item.rapporto_number || '—'})`,
    );

    const bodyLines = [
      item.difetto_segnalato ? `Riscontro sopralluogo: ${item.difetto_segnalato}` : '',
      item.raccomandazioni ? `Intervento proposto: ${item.raccomandazioni}` : '',
      ...(item.materiali || [])
        .filter((m) => m.descrizione)
        .map((m) => `- ${m.descrizione} (${m.quantita || 1} ${m.unita || 'pz'})`),
    ]
      .filter(Boolean)
      .join('\n');

    if (bodyLines) {
      const firstSection = {
        ...createEmptySection(item.titolo_intervento || 'Preventivo di spesa'),
        body: noteBodyToQuoteHtml(bodyLines),
      };
      setField('sections', [firstSection]);
    }

    setActiveView('editor');
    setSidebarOpen(false);
  };

  const handlePrintIntervento = () => {
    const previousTitle = document.title;
    const num = (activeIntervento.rapporto_number || 'bozza').trim();
    const client = (activeIntervento.committente?.nome || 'Cliente')
      .trim()
      .replace(/\s+/g, '_');
    document.title = `Rapporto_Intervento_${num}_${client}`;
    window.setTimeout(() => {
      window.print();
      document.title = previousTitle;
    }, 80);
  };

  /* --- Azioni modulo Scheda Banca Dati F-Gas --- */
  const handleSaveFgas = async (fgasData) => {
    const updatedList = await saveFgasToArchive(fgasData);
    setFgasList(updatedList);
  };

  const handleDeleteFgas = async (fgasId) => {
    if (!window.confirm('Eliminare definitivamente questa Scheda F-Gas?')) return;
    const updatedList = await deleteFgasFromArchive(fgasId);
    setFgasList(updatedList);
    if (activeFgas.id === fgasId) {
      setActiveFgas(updatedList[0] || createEmptyFgas(computeNextFgasNumber(updatedList)));
    }
  };

  const handleNewFgas = () => {
    setActiveFgas(createEmptyFgas(computeNextFgasNumber(fgasList)));
  };

  const handleCreateFgasFromLibretto = (sourceLibretto) => {
    const nextNum = computeNextFgasNumber(fgasList);
    const draft = createFgasFromLibretto(sourceLibretto, nextNum);
    setActiveFgas(draft);
    setActiveView('fgas');
    setSidebarOpen(false);
  };

  const handleCreateFgasFromIntervento = (sourceIntervento) => {
    const nextNum = computeNextFgasNumber(fgasList);
    const draft = createFgasFromIntervento(sourceIntervento, nextNum);
    setActiveFgas(draft);
    setActiveView('fgas');
    setSidebarOpen(false);
  };

  const handleScheduleFgasAlert = (scheda) => {
    const dl = computeFgasDeadlineInfo(scheda.data_intervento, scheda.trasmessa);
    const appsSummary = (scheda.apparecchi || [])
      .map((a) => `${a.fabbricante || ''} ${a.modello || ''} (${a.fluido_frigorigeno || 'Gas'})`.trim())
      .join('; ');
    setCalendarPrefill({
      date: dl.reminderIso || undefined,
      client_name: getFgasOperatorDisplay(scheda.operatore),
      address: getFgasLocationDisplay(scheda),
      phone: scheda.operatore?.telefono || '',
      title: `Invio Banca Dati F-Gas — Scheda N° ${scheda.scheda_number || '—'}`,
      notes: `SCADENZA TASSATIVA 30 GG: ${formatDate(dl.deadlineIso) || '—'} (intervento del ${
        formatDate(scheda.data_intervento) || '—'
      }). Caricare su bancadati.fgas.it: ${appsSummary}.`,
    });
    setActiveView('calendar');
    setSidebarOpen(false);
  };

  const handlePrintFgas = () => {
    const previousTitle = document.title;
    const num = (activeFgas.scheda_number || 'bozza').trim();
    const op = (getFgasOperatorDisplay(activeFgas.operatore) || 'Impianto')
      .trim()
      .replace(/\s+/g, '_');
    document.title = `Scheda_FGas_${num}_${op}`;
    window.setTimeout(() => {
      window.print();
      document.title = previousTitle;
    }, 80);
  };

  /* --- Azioni modulo Verbali Tecnici Rapidi --- */
  const handleSaveVerbale = async (vrbData) => {
    const updatedList = await saveVerbaleToArchive(vrbData);
    setVerbali(updatedList);
  };

  const handleDeleteVerbale = async (vrbId) => {
    if (!window.confirm('Eliminare definitivamente questo Verbale?')) return;
    const updatedList = await deleteVerbaleFromArchive(vrbId);
    setVerbali(updatedList);
    if (activeVerbale.id === vrbId) {
      setActiveVerbale(updatedList[0] || createEmptyVerbale(computeNextVerbaleNumber(updatedList)));
    }
  };

  const handleNewVerbale = (tipo = 'prova_gas') => {
    setActiveVerbale(createEmptyVerbale(computeNextVerbaleNumber(verbali), tipo));
  };

  const handlePrintVerbale = () => {
    const previousTitle = document.title;
    const num = (activeVerbale.verbale_number || 'bozza').trim();
    const client = (activeVerbale.committente?.nome || 'Impianto')
      .trim()
      .replace(/\s+/g, '_');
    const prefix =
      activeVerbale.tipo === 'allegato_i40'
        ? 'Allegato_I40'
        : activeVerbale.tipo === 'collaudo'
          ? 'Verbale_Collaudo'
          : 'Verbale_Prova_Gas';
    document.title = `${prefix}_${num}_${client}`;
    window.setTimeout(() => {
      window.print();
      document.title = previousTitle;
    }, 80);
  };

  /* --- Azioni modulo RAEE 1 contro 1 & RENTRI --- */
  const handleSaveRaee = async (raeeData) => {
    const updatedList = await saveRaeeToArchive(raeeData);
    setRaees(updatedList);
  };

  const handleDeleteRaee = async (raeeId) => {
    if (!window.confirm('Eliminare definitivamente questa pratica RAEE?')) return;
    const updatedList = await deleteRaeeFromArchive(raeeId);
    setRaees(updatedList);
    if (activeRaee.id === raeeId) {
      setActiveRaee(updatedList[0] || createEmptyRaee(computeNextRaeeNumber(updatedList)));
    }
  };

  const handleNewRaee = () => {
    setActiveRaee(createEmptyRaee(computeNextRaeeNumber(raees)));
  };

  const handleCreateRaeeFromLibretto = (sourceLibretto) => {
    const nextNum = computeNextRaeeNumber(raees);
    setActiveRaee(createRaeeFromLibretto(sourceLibretto, nextNum));
    setActiveView('raee');
    setSidebarOpen(false);
  };

  const handleCreateRaeeFromIntervento = (sourceIntervento) => {
    const nextNum = computeNextRaeeNumber(raees);
    setActiveRaee(createRaeeFromIntervento(sourceIntervento, nextNum));
    setActiveView('raee');
    setSidebarOpen(false);
  };

  const handleCreateFgasFromRaee = (sourceRaee) => {
    const nextNum = computeNextFgasNumber(fgasList);
    const fresh = createEmptyFgas(nextNum);
    setActiveFgas({
      ...fresh,
      tipo_intervento: 'smantellamento',
      data_intervento: sourceRaee.date || todayIso(),
      operatore: {
        ...fresh.operatore,
        ragione_sociale: sourceRaee.cliente?.nome || '',
        p_iva: sourceRaee.cliente?.p_iva_cf || '',
        indirizzo: sourceRaee.cliente?.indirizzo || '',
        cap: sourceRaee.cliente?.cap || '',
        comune: sourceRaee.cliente?.comune || '',
        provincia: sourceRaee.cliente?.provincia || 'RM',
        telefono: sourceRaee.cliente?.telefono || '',
      },
      note_generali: `Smantellamento collegato a DDT RAEE N° ${sourceRaee.ddt_number || '—'}`,
    });
    setActiveView('fgas');
    setSidebarOpen(false);
  };

  const handleScheduleRaee = (raeeItem) => {
    const totals = computeRaeeTotals(raeeItem);
    const isRentri = raeeItem.regime === 'ordinario_rentri';
    setCalendarPrefill({
      client_name: raeeItem.cliente?.nome || '',
      address: getRaeeOriginLocation(raeeItem),
      phone: raeeItem.cliente?.telefono || '',
      title: isRentri
        ? `Verifica 4ª copia RENTRI (DDT RAEE N° ${raeeItem.ddt_number || '—'})`
        : `Conferimento RAEE a CdR / Impianto (DDT N° ${raeeItem.ddt_number || '—'})`,
      notes: isRentri
        ? `Verificare chiusura xFIR ${raeeItem.rentri?.numero_xfir || '—'} sul portale RENTRI.`
        : `Avviare a conferimento ${totals.totalQty} pz (${totals.totalKg} kg) dal Deposito D6 entro scadenza trimestrale.`,
    });
    setActiveView('calendar');
    setSidebarOpen(false);
  };

  const handlePrintRaee = (mode = 'ddt') => {
    setRaeePrintMode(mode);
    const previousTitle = document.title;
    const num = (activeRaee.ddt_number || 'bozza').trim();
    const client = (activeRaee.cliente?.nome || 'Impianto').trim().replace(/\s+/g, '_');
    document.title =
      mode === 'schedario'
        ? `Schedario_RAEE_CRIMA_${todayIso()}`
        : `DDT_RAEE_${num}_${client}`;
    window.setTimeout(() => {
      window.print();
      document.title = previousTitle;
    }, 90);
  };

  /* --- Navigazione e apertura documenti dalla Dashboard --- */
  const handleOpenFromDashboard = (item) => {
    if (!item) return;
    switch (item.module) {
      case 'quote':
        loadQuoteIntoEditor(item.raw);
        break;
      case 'interventi':
        setActiveIntervento(item.raw);
        setActiveView('interventi');
        break;
      case 'libretto':
        setActiveLibretto(item.raw);
        setActiveView('libretto');
        break;
      // in handleOpenFromDashboard:
      case 'raee':
        setActiveRaee(item.raw);
        setActiveView('raee');
        break;
      case 'dico':
        setActiveDico(item.raw);
        setActiveView('dico');
        break;
      case 'fgas':
        setActiveFgas(item.raw);
        setActiveView('fgas');
        break;
      case 'rcee1':
        setActiveRcee1(item.raw);
        setActiveView('rcee1');
        break;
      case 'rcee':
        setActiveRcee(item.raw);
        setActiveView('rcee');
        break;
      case 'contratti':
        setActiveContratto(item.raw);
        setActiveView('contratti');
        break;
      case 'verbali':
        setActiveVerbale(item.raw);
        setActiveView('verbali');
        break;
      case 'notes':
        setActiveView('notes');
        break;
      default:
        setActiveView('dashboard');
    }
    setSidebarOpen(false);
  };

  const handleCreateFromDashboard = (target) => {
    switch (target) {
      case 'editor':
        if (typeof handleNewQuote === 'function') handleNewQuote();
        else if (typeof startNewQuote === 'function') startNewQuote();
        setActiveView('editor');
        break;
      case 'interventi':
        handleNewIntervento();
        setActiveView('interventi');
        break;
      case 'libretto':
        handleNewLibretto();
        setActiveView('libretto');
        break;
      case 'dico':
        handleNewDico();
        setActiveView('dico');
        break;
      case 'fgas':
        handleNewFgas();
        setActiveView('fgas');
        break;
      // in handleCreateFromDashboard:
      case 'raee':
        handleNewRaee();
        setActiveView('raee');
        break;
      case 'rcee1':
        handleNewRcee1();
        setActiveView('rcee1');
        break;
      case 'rcee':
        handleNewRcee();
        setActiveView('rcee');
        break;
      case 'contratti':
        handleNewContratto();
        setActiveView('contratti');
        break;
      case 'verbali':
        handleNewVerbale('prova_gas');
        setActiveView('verbali');
        break;
      case 'calendar':
        setActiveView('calendar');
        break;
      default:
        setActiveView(target);
    }
    setSidebarOpen(false);
  };

  const switchView = (view) => {
    setActiveView(view);
    setSidebarOpen(false);
  };

  const topbarMeta = {
    dashboard: {
      title: 'Dashboard',
      sub: `${quote.issuer.name || 'CRI.MA. IMPIANTI S.R.L.'} · Panoramica operativa ed economica`,
    },

    editor: {
      title: quote.quote_number ? `Preventivo N° ${quote.quote_number}` : 'Preventivo nuovo',
      sub: quote.client?.name?.trim() || 'Compila i campi per generare il documento',
    },
    archive: {
      title: 'Archivio preventivi',
      sub: `${archivedQuotes.length} ${archivedQuotes.length === 1 ? 'preventivo salvato' : 'preventivi salvati'}`,
    },
    notes: {
      title: 'Note di lavoro',
      sub: `${notes.length} ${notes.length === 1 ? 'nota salvata' : 'note salvate'} · Sopralluoghi e dettatura vocale`,
    },
    calendar: {
      title: 'Calendario appuntamenti',
      sub:
        todayEventsCount > 0
          ? `${todayEventsCount} ${todayEventsCount === 1 ? 'impegno' : 'impegni'} in programma oggi`
          : 'Nessun impegno pendente per oggi',
    },
    dico: {
      title: activeDico.dico_number
        ? `DiCo 37/08 N° ${activeDico.dico_number}`
        : 'Dichiarazione di Conformità',
      sub: activeDico.client?.name?.trim() || 'Allegato I, Disegno CAD, Materiali e Foto',
    },
    libretto: {
      title: activeLibretto.libretto_number
        ? `Libretto Impianto N° ${activeLibretto.libretto_number}`
        : 'Libretto Impianto (Lazio)',
      sub:
        activeLibretto.committente_nome?.trim() ||
        'Regione Lazio R.R. 30/2020 · Compilazione AI da targhette',
    },

    rcee1: {
      title: activeRcee1.rcee_number
        ? `RCEE Tipo 1 N° ${activeRcee1.rcee_number}`
        : 'Rapporto RCEE Tipo 1',
      sub:
        activeRcee1.responsabile?.ragione_sociale ||
        activeRcee1.ubicazione?.indirizzo ||
        'Allegato II (Caldaie / Gruppi Termici) · Compilabile in loco',
    },

    rcee: {
      title: activeRcee.rcee_number
        ? `RCEE Tipo 2 N° ${activeRcee.rcee_number}`
        : 'Rapporto RCEE Tipo 2',
      sub:
        activeRcee.responsabile?.ragione_sociale ||
        activeRcee.ubicazione?.indirizzo ||
        'Allegato III (Gruppi Frigo / PdC) · Compilabile in loco',
    },

    contratti: {
      title: activeContratto.contratto_number
        ? `Contratto Manutenzione N° ${activeContratto.contratto_number}`
        : 'Contratto di Manutenzione',
      sub:
        activeContratto.committente?.ragione_sociale ||
        activeContratto.ubicazione?.indirizzo ||
        'Piano di manutenzione programmata D.P.R. 74/2013 & R.R. Lazio 30/2020',
    },

    interventi: {
      title: activeIntervento.rapporto_number
        ? `Rapporto Intervento N° ${activeIntervento.rapporto_number}`
        : 'Rapporto di Intervento',
      sub:
        activeIntervento.committente?.nome?.trim() ||
        'Foglio di lavoro da cantiere con firma su schermo · R.R. Lazio 30/2020',
    },

    fgas: {
      title: activeFgas.scheda_number
        ? `Scheda F-Gas N° ${activeFgas.scheda_number}`
        : 'Scheda Banca Dati F-Gas',
      sub:
        getFgasOperatorDisplay(activeFgas.operatore) ||
        'D.P.R. 146/2018 · Trasmissione bancadati.fgas.it entro 30 gg',
    },

    verbali: {
      title: activeVerbale.verbale_number
        ? `Verbale Rapido N° ${activeVerbale.verbale_number}`
        : 'Verbali Tecnici Rapidi',
      sub:
        activeVerbale.committente?.nome?.trim() ||
        'Prova Tenuta Gas · Allegato I/40 ARERA · Collaudo e Fine Lavori',
    },

    raee: {
      title: activeRaee.ddt_number
        ? `RAEE & RENTRI — DDT N° ${activeRaee.ddt_number}`
        : 'RAEE 1 contro 1 & RENTRI',
      sub:
        activeRaee.cliente?.nome?.trim() ||
        'D.Lgs. 49/2014 (L. 166/2024) · DDT CdC RAEE D6, Schedario e xFIR RENTRI',
    },

    toolbox: {
      title: 'Toolbox da Cantiere',
      sub: 'BTU/kW · Stima Split · Vaso Espansione · Calcolatore F-Gas (Offline)',
    },
  }[activeView];

  return (
    <>
      <div className="app-shell no-print">
        {sidebarOpen ? (
          <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />
        ) : null}

        {/* MENU A SINISTRA */}
        <aside className={`app-sidebar ${sidebarOpen ? 'is-open' : ''}`} aria-label="Navigazione principale">
          <div className="sidebar-brand">
            <span className="sidebar-logo">{quote.issuer.logo_text || 'CM'}</span>
            <div style={{ minWidth: 0 }}>
              <div className="sidebar-brand-name">{quote.issuer.name || 'Preventivatore'}</div>
              <div className="sidebar-brand-sub">Gestione preventivi</div>
            </div>
          </div>

          <div className="sidebar-cta">
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={handleNewQuote}
            >
              <IconPlus />
              Nuovo preventivo
            </button>
          </div>

          <nav className="sidebar-nav">
            <div className="sidebar-section-label">Menu</div>

            <button
              type="button"
              className={`nav-item ${activeView === 'dashboard' ? 'is-active' : ''}`}
              onClick={() => switchView('dashboard')}
            >
              <IconDashboard />
              <span>Dashboard</span>
            </button>

            <button
              type="button"
              className={`nav-item ${activeView === 'editor' ? 'is-active' : ''}`}
              onClick={() => switchView('editor')}
            >
              <IconFile />
              <span>Preventivo nuovo</span>
            </button>

            <button
              type="button"
              className={`nav-item ${activeView === 'archive' ? 'is-active' : ''}`}
              onClick={() => switchView('archive')}
            >
              <IconArchive />
              <span>Archivio</span>
              <span className="nav-badge">{archivedQuotes.length}</span>
            </button>

            <button
              type="button"
              className={`nav-item ${activeView === 'notes' ? 'is-active' : ''}`}
              onClick={() => switchView('notes')}
            >
              <IconNotes />
              <span>Note</span>
              <span className="nav-badge">{notes.length}</span>
            </button>

            <button
              type="button"
              className={`nav-item ${activeView === 'calendar' ? 'is-active' : ''}`}
              onClick={() => switchView('calendar')}
            >
              <IconCalendar />
              <span>Calendario</span>
              {todayEventsCount > 0 ? (
                <span className="nav-badge nav-badge-accent">{todayEventsCount}</span>
              ) : null}
            </button>

            <button
              type="button"
              className={`nav-item ${activeView === 'fgas' ? 'is-active' : ''}`}
              onClick={() => switchView('fgas')}
            >
              <IconSnowflake />
              <span>Banca Dati F-Gas</span>
              <span className={`nav-badge ${pendingFgasCount > 0 ? 'nav-badge-accent' : ''}`}>
                {fgasList.length}
              </span>
            </button>

            <button
              type="button"
              className={`nav-item ${activeView === 'raee' ? 'is-active' : ''}`}
              onClick={() => switchView('raee')}
            >
              <IconRecycle />
              <span>RAEE &amp; RENTRI</span>
              <span className={`nav-badge ${openRaeeCount > 0 ? 'nav-badge-accent' : ''}`}>
                {raees.length}
              </span>
            </button>

            <button
              type="button"
              className={`nav-item ${activeView === 'verbali' ? 'is-active' : ''}`}
              onClick={() => switchView('verbali')}
            >
              <IconFileCheck />
              <span>Verbali Rapidi</span>
              <span className="nav-badge">{verbali.length}</span>
            </button>

            <button
              type="button"
              className={`nav-item ${activeView === 'toolbox' ? 'is-active' : ''}`}
              onClick={() => switchView('toolbox')}
            >
              <IconCalculator />
              <span>Toolbox Calcoli</span>
            </button>

            <button
              type="button"
              className={`nav-item ${activeView === 'interventi' ? 'is-active' : ''}`}
              onClick={() => switchView('interventi')}
            >
              <IconWrench />
              <span>Rapporti Interv.</span>
              <span className="nav-badge">{interventi.length}</span>
            </button>

            <button
              type="button"
              className={`nav-item ${activeView === 'dico' ? 'is-active' : ''}`}
              onClick={() => switchView('dico')}
            >
              <IconShield />
              <span>DiCo 37/08</span>
              <span className="nav-badge">{dicos.length}</span>
            </button>

            <button
              type="button"
              className={`nav-item ${activeView === 'libretto' ? 'is-active' : ''}`}
              onClick={() => switchView('libretto')}
            >
              <IconBook/>
              <span>Libretto Impianto</span>
              <span className="nav-badge">{libretti.length}</span>
            </button>

            <button
              type="button"
              className={`nav-item ${activeView === 'rcee1' ? 'is-active' : ''}`}
              onClick={() => switchView('rcee1')}
            >
              <IconFlame />
              <span>RCEE Tipo 1</span>
              <span className="nav-badge">{rcee1s.length}</span>
            </button>

            <button
              type="button"
              className={`nav-item ${activeView === 'rcee' ? 'is-active' : ''}`}
              onClick={() => switchView('rcee')}
            >
              <IconClipboard />
              <span>RCEE Tipo 2</span>
              <span className="nav-badge">{rcees.length}</span>
            </button>

            <button
              type="button"
              className={`nav-item ${activeView === 'contratti' ? 'is-active' : ''}`}
              onClick={() => switchView('contratti')}
            >
              <IconContract />
              <span>Contratti Manut.</span>
              <span className="nav-badge">{contratti.length}</span>
            </button>
          </nav>

          <div className="sidebar-footer">
            <span>{quote.issuer.vat ? `P.IVA ${quote.issuer.vat}` : 'Dati azienda configurabili'}</span>
            <span style={{ opacity: 0.8 }}>{clients.length} clienti in rubrica</span>
            {session ? (
              <button type="button" className="btn" onClick={signOut}>
                Esci
              </button>
            ) : null}
          </div>
        </aside>

        {/* AREA DI LAVORO PRINCIPALE */}
        <div className="app-main">
          <header className="app-topbar">
            <div className="topbar-left">
              <button
                type="button"
                className="btn btn-icon mobile-menu-btn"
                onClick={() => setSidebarOpen(true)}
                aria-label="Apri menu"
              >
                <IconMenu />
              </button>

              <div style={{ minWidth: 0 }}>
                <div className="topbar-title">{topbarMeta.title}</div>
                <div className="topbar-sub">{topbarMeta.sub}</div>
              </div>

              {saveNotice && activeView === 'editor' ? (
                <span className="status-pill">{saveNotice}</span>
              ) : null}
            </div>

            <div className="topbar-actions">
              {activeView === 'editor' ? (
                <>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={handleSaveQuote}>
                    <IconSave />
                    Salva
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={handleDownloadPdf}
                    disabled={isGeneratingPdf}
                  >
                    <IconDownload />
                    {isGeneratingPdf ? 'Creazione…' : 'Scarica PDF'}
                  </button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={handlePrint}>
                    <IconPrinter />
                    Stampa
                  </button>
                </>
              ) : null}

              {activeView === 'archive' ? (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json"
                    style={{ display: 'none' }}
                    onChange={handleImportFile}
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Importa .json
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => exportQuoteToFile(quote)}
                  >
                    Esporta bozza .json
                  </button>
                </>
              ) : null}

              {activeView === 'notes' ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setNewNoteTrigger((n) => n + 1)}
                >
                  <IconPlus />
                  Nuova nota
                </button>
              ) : null}

              {activeView === 'calendar' ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setJumpTodayTrigger((n) => n + 1)}
                >
                  Vai a oggi
                </button>
              ) : null}

              <ThemeToggleBtn theme={theme} onToggle={toggleTheme} />
            </div>
          </header>
          <main className="tp-container">
            {activeView === 'dashboard'
              ? React.createElement(DashboardView, {
                  quotes: archivedQuotes,
                  notes,
                  events: calendarEvents,
                  dicos,
                  libretti,
                  rcees,
                  rcee1s,
                  contratti,
                  interventi,
                  fgasList,
                  verbali,
                  raees,
                  getQuoteTotal: (q) => computeQuoteTotals(q?.sections || []).total,
                  onOpenItem: handleOpenFromDashboard,
                  onCreateNew: handleCreateFromDashboard,
                  onNavigateView: switchView,
                })
              : null}

            {activeView === 'editor' ? (
              <div className="tp-layout">
                <div className="tp-col">
                  <IssuerPanel issuer={quote.issuer} onChange={setIssuerField} />

                  <ClientPanel
                    client={quote.client}
                    clients={clients}
                    onChange={setClientField}
                    onApplyClient={applyClient}
                    onRememberClient={rememberClient}
                  />

                  <DocumentMeta quote={quote} onChange={setField} />

                  <Panel
                    step="04"
                    title="Voci del preventivo"
                    sub="Organizza le lavorazioni in una o più sezioni con relativo importo."
                  >
                    <div>
                      {quote.sections.map((section, index) => (
                        <SectionEditor
                          key={section.id}
                          section={section}
                          index={index}
                          sectionCount={quote.sections.length}
                          sectionAmount={totals.bySection[section.id]?.amount || 0}
                          onUpdateSection={(field, value) => updateSection(section.id, field, value)}
                          onRemoveSection={() => removeSection(section.id)}
                          onMoveSection={(direction) => moveSection(section.id, direction)}
                          onAddLine={() => addLine(section.id)}
                          onUpdateLine={(lineId, field, value) => updateLine(section.id, lineId, field, value)}
                          onDuplicateLine={(lineId) => duplicateLine(section.id, lineId)}
                          onRemoveLine={(lineId) => removeLine(section.id, lineId)}
                        />
                      ))}
                    </div>

                    <div className="add-section-bar">
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ flex: 1, borderStyle: 'dashed' }}
                        onClick={() => addSection('textual')}
                      >
                        + Aggiungi sezione testuale
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ flex: 1, borderStyle: 'dashed' }}
                        onClick={() => addSection('boq')}
                      >
                        + Aggiungi computo metrico / elenco prezzi
                      </button>
                    </div>
                  </Panel>

                  <TermsPanel quote={quote} onChange={setField} onAppend={appendText} />
                </div>

                {/* ANTEPRIMA LIVE SU DESKTOP LARGO */}
                <div className="tp-col">
                  <div className="preview-dock">
                    <div className="row-between" style={{ marginBottom: 8 }}>
                      <span className="eyebrow">Anteprima documento</span>
                      <span className="small muted">
                        {quote.sections.length} {quote.sections.length === 1 ? 'sezione' : 'sezioni'}
                      </span>
                    </div>
                    <div className="doc-frame">
                      <div className="doc-scroll">
                        <QuotePreview quote={quote} />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {activeView === 'archive' ? (
              <div>
                <div className="archive-toolbar">
                  <div className="archive-search">
                    <IconSearch />
                    <input
                      type="search"
                      className="input"
                      placeholder="Cerca per numero, cliente o oggetto…"
                      value={archiveQuery}
                      onChange={(e) => setArchiveQuery(e.target.value)}
                    />
                  </div>
                </div>

                <div className="archive-table-wrap">
                  {filteredArchive.length === 0 ? (
                    <div className="archive-empty">
                      {archivedQuotes.length === 0
                        ? 'Nessun preventivo in archivio. Compila un preventivo e clicca "Salva" per archiviarlo.'
                        : 'Nessun preventivo corrisponde alla ricerca.'}
                    </div>
                  ) : (
                    <>
                      <div className="archive-row archive-row-head">
                        <span>Numero</span>
                        <span>Cliente e oggetto</span>
                        <span>Data</span>
                        <span style={{ textAlign: 'right' }}>Totale</span>
                        <span style={{ textAlign: 'right' }}>Azioni</span>
                      </div>

                      {filteredArchive.map((item) => {
                        const itemTotal = computeQuoteTotals(item.sections || []).total;
                        return (
                          <div key={item.id} className="archive-row">
                            <span className="archive-num">N° {item.quote_number || '—'}</span>

                            <div style={{ minWidth: 0 }}>
                              <div className="archive-client">
                                {item.client?.name || 'Cliente senza nome'}
                              </div>
                              <div className="archive-obj">
                                {item.object_title || 'Nessun oggetto specificato'}
                              </div>
                            </div>

                            <span className="small muted">{formatDate(item.date) || '—'}</span>

                            <span className="amount" style={{ textAlign: 'right', fontWeight: 600 }}>
                              € {formatCurrency(itemTotal)}
                            </span>

                            <div className="archive-actions">
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => loadQuoteIntoEditor(item)}
                              >
                                Apri
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => handleDuplicateFromArchive(item)}
                                title="Crea una copia con nuovo numero e data di oggi"
                              >
                                Duplica
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => exportQuoteToFile(item)}
                                title="Scarica backup .json"
                              >
                                JSON
                              </button>
                              <button
                                type="button"
                                className="btn btn-icon btn-danger"
                                onClick={() => handleDeleteFromArchive(item.id)}
                                title="Elimina"
                                aria-label="Elimina preventivo"
                              >
                                ✕
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => handleCreateDicoFromQuote(item)}
                                title="Crea Dichiarazione di Conformità precompilata"
                              >
                                DiCo
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </>
                  )}
                </div>
              </div>
            ) : null}

            {activeView === 'notes' ? (
              <NotesView
                notes={notes}
                clients={clients}
                onSaveNote={handleSaveNote}
                onDeleteNote={handleDeleteNote}
                onSaveClientToDirectory={saveClient}
                onCreateQuoteFromNote={handleCreateQuoteFromNote}
                onScheduleFromNote={handleScheduleFromNote}
                newNoteTrigger={newNoteTrigger}
              />
            ) : null}

            {activeView === 'calendar' ? (
              <CalendarView
                events={calendarEvents}
                clients={clients}
                onSaveEvent={handleSaveEvent}
                onToggleDone={handleToggleEventDone}
                onDeleteEvent={handleDeleteEvent}
                prefill={calendarPrefill}
                onClearPrefill={() => setCalendarPrefill(null)}
                jumpTodayTrigger={jumpTodayTrigger}
              />
            ) : null}

            {activeView === 'dico'
              ? React.createElement(DicoView, {
                  dicos,
                  activeDico,
                  onChangeDico: setActiveDico,
                  onSelectDico: setActiveDico,
                  onNewDico: handleNewDico,
                  onSaveDico: handleSaveDico,
                  onDeleteDico: handleDeleteDico,
                  onPrintDico: handlePrintDico,
                  clients,
                  issuer: quote.issuer,
                })
              : null}

            {activeView === 'libretto'
              ? React.createElement(LibrettoView, {
                  libretti,
                  activeLibretto,
                  onChangeLibretto: setActiveLibretto,
                  onSelectLibretto: setActiveLibretto,
                  onNewLibretto: handleNewLibretto,
                  onSaveLibretto: handleSaveLibretto,
                  onDeleteLibretto: handleDeleteLibretto,
                  onPrintLibretto: handlePrintLibretto,
                  onConvertToDico: handleCreateDicoFromLibretto,
                  onCreateRcee: handleCreateRceeFromLibretto,
                  onCreateRcee1: handleCreateRcee1FromLibretto,
                  onCreateContratto: handleCreateContrattoFromLibretto,
                  onCreateIntervento: handleCreateInterventoFromLibretto,
                  onCreateFgas: handleCreateFgasFromLibretto,
                  clients,
                  issuer: quote.issuer,
                })
              : null}

            {activeView === 'interventi'
              ? React.createElement(InterventoView, {
                  interventi,
                  contratti, // <-- AGGIUNGI QUESTA RIGA (attiva il menu "Carica da Contratto")
                  activeIntervento,
                  onChangeIntervento: setActiveIntervento,
                  onSelectIntervento: setActiveIntervento,
                  onNewIntervento: handleNewIntervento,
                  onSaveIntervento: handleSaveIntervento,
                  onDeleteIntervento: handleDeleteIntervento,
                  onPrintIntervento: handlePrintIntervento,
                  onScheduleFollowUp: handleScheduleFromIntervento,
                  onCreateQuoteFromIntervento: handleCreateQuoteFromIntervento,
                  onCreateFgas: handleCreateFgasFromIntervento,
                  onCreateRaee: handleCreateRaeeFromIntervento, // <-- BONUS: attiva anche il tasto RAEE 1c1
                  clients,
                  issuer: quote.issuer,
                })
              : null}

            {activeView === 'fgas'
              ? React.createElement(FgasView, {
                  fgasList,
                  activeFgas,
                  onChangeFgas: setActiveFgas,
                  onSelectFgas: setActiveFgas,
                  onNewFgas: handleNewFgas,
                  onSaveFgas: handleSaveFgas,
                  onDeleteFgas: handleDeleteFgas,
                  onPrintFgas: handlePrintFgas,
                  onScheduleFgasAlert: handleScheduleFgasAlert,
                  clients,
                  issuer: quote.issuer,
                })
              : null}

              {activeView === 'raee'
              ? React.createElement(RaeeView, {
                  raees,
                  activeRaee,
                  onChangeRaee: setActiveRaee,
                  onSelectRaee: setActiveRaee,
                  onNewRaee: handleNewRaee,
                  onSaveRaee: handleSaveRaee,
                  onDeleteRaee: handleDeleteRaee,
                  printMode: raeePrintMode,
                  onChangePrintMode: setRaeePrintMode,
                  onPrintRaee: handlePrintRaee,
                  onScheduleRaee: handleScheduleRaee,
                  onCreateFgasFromRaee: handleCreateFgasFromRaee,
                  clients,
                  issuer: quote.issuer,
                })
              : null}

              {activeView === 'verbali'
              ? React.createElement(VerbaliView, {
                  verbali,
                  activeVerbale,
                  onChangeVerbale: setActiveVerbale,
                  onSelectVerbale: setActiveVerbale,
                  onNewVerbale: handleNewVerbale,
                  onSaveVerbale: handleSaveVerbale,
                  onDeleteVerbale: handleDeleteVerbale,
                  onPrintVerbale: handlePrintVerbale,
                  clients,
                  libretti,
                  dicos,
                  issuer: quote.issuer,
                })
              : null}

            {activeView === 'toolbox' ? React.createElement(ToolboxView) : null}


            {activeView === 'rcee1'
              ? React.createElement(Rcee1View, {
                  rcee1s,
                  activeRcee1,
                  onChangeRcee1: setActiveRcee1,
                  onSelectRcee1: setActiveRcee1,
                  onNewRcee1: handleNewRcee1,
                  onSaveRcee1: handleSaveRcee1,
                  onDeleteRcee1: handleDeleteRcee1,
                  onPrintRcee1: handlePrintRcee1,
                  clients,
                  issuer: quote.issuer,
                })
              : null}

            {activeView === 'contratti'
              ? React.createElement(ContrattoView, {
                  contratti,
                  activeContratto,
                  onChangeContratto: setActiveContratto,
                  onSelectContratto: setActiveContratto,
                  onNewContratto: handleNewContratto,
                  onSaveContratto: handleSaveContratto,
                  onDeleteContratto: handleDeleteContratto,
                  onPrintContratto: handlePrintContratto,
                  onScheduleInCalendar: handleScheduleFromContratto,
                  onCreateIntervento: handleCreateInterventoFromContratto, // <-- AGGIUNGI QUESTA RIGA
                  clients,
                  issuer: quote.issuer,
                })
              : null}

            {activeView === 'rcee'
              ? React.createElement(RceeView, {
                  rcees,
                  activeRcee,
                  onChangeRcee: setActiveRcee,
                  onSelectRcee: setActiveRcee,
                  onNewRcee: handleNewRcee,
                  onSaveRcee: handleSaveRcee,
                  onDeleteRcee: handleDeleteRcee,
                  onPrintRcee: handlePrintRcee,
                  issuer: quote.issuer,
                })
              : null}
          </main>

          {activeView === 'editor' ? (
            <TotalsBar
              totals={totals}
              savedAt={savedAt}
              onPrint={handlePrint}
              onOpenPreview={() => setMobilePreview(true)}
            />
          ) : null}
        </div>

        {/* ANTEPRIMA FULLSCREEN SU SCHERMI MEDI / MOBILE */}
        {mobilePreview ? (
          <div className="preview-mobile-open no-print">
            <div className="preview-mobile-bar">
              <span className="eyebrow">Anteprima documento</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setMobilePreview(false)}
              >
                Chiudi
              </button>
            </div>
            <div className="doc-frame">
              <QuotePreview quote={quote} />
            </div>
          </div>
        ) : null}
      </div>

      {/* AREA DEDICATA ALLA STAMPA DI SISTEMA */}
      <div className="print-area">
        {activeView === 'dico'
          ? React.createElement(DicoPrintPreview, {
              dico: activeDico,
              issuer: quote.issuer,
            })
          : activeView === 'libretto'
            ? React.createElement(LibrettoPrintPreview, {
                libretto: activeLibretto,
                issuer: quote.issuer,
              })
            : activeView === 'rcee'
              ? React.createElement(RceePrintPreview, {
                  rcee: activeRcee,
                  issuer: quote.issuer,
                })
              : activeView === 'rcee1'
                ? React.createElement(Rcee1PrintPreview, {
                    rcee1: activeRcee1,
                    issuer: quote.issuer,
                  })
                : activeView === 'contratti'
                  ? React.createElement(ContrattoPrintPreview, {
                      contratto: activeContratto,
                      issuer: quote.issuer,
                    })
                  : activeView === 'interventi'
                    ? React.createElement(InterventoPrintPreview, {
                        intervento: activeIntervento,
                        issuer: quote.issuer,
                      })
                    : activeView === 'fgas'
                      ? React.createElement(FgasPrintPreview, {
                          scheda: activeFgas,
                          issuer: quote.issuer,
                        })
                      : activeView === 'verbali'
                        ? React.createElement(VerbaliPrintPreview, {
                            verbale: activeVerbale,
                            issuer: quote.issuer,
                          })
                        : activeView === 'raee'
                          ? React.createElement(RaeePrintPreview, {
                              raee: activeRaee,
                              raees,
                              printMode: raeePrintMode,
                              issuer: quote.issuer,
                            })
                          : React.createElement(QuotePreview, { quote })}
      </div>
    </>
  );
}