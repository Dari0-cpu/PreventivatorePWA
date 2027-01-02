import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import logoMark from '../assets/logo-mark.png';
import { CalendarView } from '../calendar/CalendarView';
import {
  deleteCalendarEvent,
  getCalendarEvents,
  saveCalendarEvent,
  toggleCalendarEventDone,
} from '../calendar/calendarModel';
import { ClientsView } from '../clients/ClientsView';
import { buildClientDirectory, clientToCommittente } from '../clients/clientsModel';
import { DashboardView } from '../dashboard/DashboardView';
import { buildAgenda, buildDashboardData } from '../dashboard/dashboardModel';
import { formatDate, todayIso } from '../lib/format';
import { createEmptyContratto, createContrattoFromLibretto, getContrattoClientDisplay, isContrattoBlank } from '../modules/contratti/model';
import { getContrattiRepository } from '../modules/contratti/repository';
import { createDicoFromLibretto, createDicoFromQuote, createEmptyDico, isDicoBlank } from '../modules/dico/model';
import { getDicoRepository } from '../modules/dico/repository';
import {
  computeFgasDeadlineInfo,
  createEmptyFgas,
  createFgasFromIntervento,
  createFgasFromLibretto,
  createFgasFromRaee,
  getFgasLocationDisplay,
  getFgasOperatorDisplay,
  isFgasBlank,
} from '../modules/fgas/model';
import { getFgasRepository } from '../modules/fgas/repository';
import {
  createEmptyIntervento,
  createInterventoFromContratto,
  createInterventoFromLibretto,
  getInterventoLocationString,
  isInterventoBlank,
} from '../modules/interventi/model';
import { getInterventiRepository } from '../modules/interventi/repository';
import { createEmptyLibretto, isLibrettoBlank } from '../modules/libretto/model';
import { getLibrettoRepository } from '../modules/libretto/repository';
import {
  computeQuoteTotals,
  createEmptyQuote,
  createQuoteFromIntervento,
  createQuoteFromNote,
  hydrateQuote,
  isQuoteBlank,
  saveIssuer,
} from '../modules/preventivo/model';
import { getPreventiviRepository } from '../modules/preventivo/repository';
import {
  computeRaeeTotals,
  createEmptyRaee,
  createRaeeFromIntervento,
  createRaeeFromLibretto,
  getRaeeOriginLocation,
  isRaeeBlank,
} from '../modules/raee/model';
import { RaeeLedgerPrint } from '../modules/raee/print';
import { getRaeeRepository } from '../modules/raee/repository';
import { createEmptyRcee1, createRcee1FromLibretto, isRcee1Blank } from '../modules/rcee1/model';
import { getRcee1Repository } from '../modules/rcee1/repository';
import { createEmptyRcee2, createRcee2FromLibretto, isRcee2Blank } from '../modules/rcee2/model';
import { getRcee2Repository } from '../modules/rcee2/repository';
import { deleteNoteFromArchive, getSavedNotes, saveNoteToArchive } from '../notes/noteModel';
import { NotesView } from '../notes/NotesView';
import { ToolboxView } from '../toolbox/ToolboxView';
import { createEmptyVerbale, isVerbaleBlank } from '../modules/verbali/model';
import { getVerbaliRepository } from '../modules/verbali/repository';
import { useAuth } from './auth/authContext';
import { MODULES } from '../modules';
import { CommandPalette } from './CommandPalette';
import { FormServicesContext } from './forms/services';
import { NAV_ITEMS } from './navigation';
import { SidebarNav } from './SidebarNav';
import { useView } from './useView';
import { BottomNav } from './BottomNav';
import { formatClientAddress, loadClients, saveClientToDirectory } from './clients';
import { useModuleDocument } from './data/useModuleDocument';
import { SchemaPrint } from './print';
import { LoadingPlaceholder, useConfirm } from './feedback';
import SyncIndicator from './SyncIndicator';
import { buildPrintFileName, usePrint } from './print/usePrint';
import {
  FgasModule,
  RaeeModule,
  Rcee1Module,
  Rcee2Module,
  VerbaliModule,
  ContrattiModule,
  FirmaDocumentiView,
  DicoModule,
  InterventiModule,
  LibrettoModule,
  PreventivoModule,
} from './router';

/** Modulo caricato a parte: mostra il segnaposto mentre il chunk arriva. */
const withSuspense = (Component) => (props) => (
  <Suspense fallback={<LoadingPlaceholder />}>
    <Component {...props} />
  </Suspense>
);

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

const IconUsers = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const IconSearch = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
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

const IconSignature = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 16c3-9 6-11 7-9s-3 9-1 9 3-5 5-5 0 5 2 5 2-1 4-2" />
    <line x1="3" y1="21" x2="21" y2="21" />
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

const LazyFirma = withSuspense(FirmaDocumentiView);
const LazyFgas = withSuspense(FgasModule);
const LazyRaee = withSuspense(RaeeModule);
const LazyRcee1 = withSuspense(Rcee1Module);
const LazyRcee2 = withSuspense(Rcee2Module);
const LazyVerbali = withSuspense(VerbaliModule);

const NAV_ICONS = {
  dashboard: IconDashboard,
  calendar: IconCalendar,
  notes: IconNotes,
  file: IconFile,
  archive: IconArchive,
  contract: IconContract,
  wrench: IconWrench,
  fileCheck: IconFileCheck,
  calculator: IconCalculator,
  book: IconBook,
  flame: IconFlame,
  clipboard: IconClipboard,
  shield: IconShield,
  snowflake: IconSnowflake,
  recycle: IconRecycle,
  users: IconUsers,
  signature: IconSignature,
};

const isView = (id) => NAV_ITEMS.some((item) => item.id === id);
const getQuoteTotal = (q) => computeQuoteTotals(q?.sections || []).total;

export default function AppShell() {
  const confirm = useConfirm();
  const { session, signOut } = useAuth();
  const quoteState = useModuleDocument({
    moduleId: 'quotes',
    repository: getPreventiviRepository(),
    createEmpty: createEmptyQuote,
    isBlank: isQuoteBlank,
    hydrate: hydrateQuote,
    numberField: 'quote_number',
  });
  const quote = quoteState.doc;
  const quotes = quoteState.docs;
  // L'anagrafica dell'azienda è quella del preventivo aperto, e resta salvata sul dispositivo
  const issuer = quote.issuer;
  useEffect(() => {
    saveIssuer(issuer);
  }, [issuer]);

  const [savedClients, setSavedClients] = useState(loadClients);
  const saveClient = (client) => setSavedClients(saveClientToDirectory(client));
  const [selectedClient, setSelectedClient] = useState(null);

  // Apre sulla dashboard, o sulla schermata indicata nell'indirizzo (scorciatoie dell'app installata)
  const [activeView, setActiveView] = useView('dashboard', isView);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const closePalette = useCallback(() => setPaletteOpen(false), []);
  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const [theme, setTheme] = useState(() => {
    try {
      return window.localStorage.getItem('crima_theme') || 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#1b1b1b' : '#14532d');
    try {
      window.localStorage.setItem('crima_theme', theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [notes, setNotes] = useState([]);
  const [calendarEvents, setCalendarEvents] = useState([]);

  const dicoState = useModuleDocument({
    moduleId: 'dico_documents',
    repository: getDicoRepository(),
    createEmpty: createEmptyDico,
    isBlank: isDicoBlank,
    numberField: 'dico_number',
  });
  const dicos = dicoState.docs;
  const activeDico = dicoState.doc;

  const librettoState = useModuleDocument({
    moduleId: 'libretti_impianto',
    repository: getLibrettoRepository(),
    createEmpty: createEmptyLibretto,
    isBlank: isLibrettoBlank,
    numberField: 'libretto_number',
  });
  const libretti = librettoState.docs;
  const activeLibretto = librettoState.doc;

  // RCEE Tipo 1: archivio, bozza automatica e salvataggio dal nucleo dati (IndexedDB + sync)
  const rcee1State = useModuleDocument({
    moduleId: 'rcee_tipo1',
    repository: getRcee1Repository(),
    createEmpty: createEmptyRcee1,
    isBlank: isRcee1Blank,
    numberField: 'rcee_number',
  });
  const rcee1s = rcee1State.docs;
  const activeRcee1 = rcee1State.doc;

  const rcee2State = useModuleDocument({
    moduleId: 'rcee_tipo2',
    repository: getRcee2Repository(),
    createEmpty: createEmptyRcee2,
    isBlank: isRcee2Blank,
    numberField: 'rcee_number',
  });
  const rcees = rcee2State.docs;
  const activeRcee = rcee2State.doc;

  const contrattiState = useModuleDocument({
    moduleId: 'contratti_manutenzione',
    repository: getContrattiRepository(),
    createEmpty: createEmptyContratto,
    isBlank: isContrattoBlank,
    numberField: 'contratto_number',
  });
  const contratti = contrattiState.docs;
  const activeContratto = contrattiState.doc;

  const interventiState = useModuleDocument({
    moduleId: 'rapporti_intervento',
    repository: getInterventiRepository(),
    createEmpty: createEmptyIntervento,
    isBlank: isInterventoBlank,
    numberField: 'rapporto_number',
  });
  const interventi = interventiState.docs;
  const activeIntervento = interventiState.doc;

  const fgasState = useModuleDocument({
    moduleId: 'schede_fgas',
    repository: getFgasRepository(),
    createEmpty: createEmptyFgas,
    isBlank: isFgasBlank,
    numberField: 'scheda_number',
  });
  const fgasList = fgasState.docs;
  const activeFgas = fgasState.doc;

  // Verbali: archivio, bozza automatica e salvataggio dal nucleo dati (IndexedDB + sync)
  const verbaliState = useModuleDocument({
    moduleId: 'verbali_tecnici',
    repository: getVerbaliRepository(),
    createEmpty: createEmptyVerbale,
    isBlank: isVerbaleBlank,
    numberField: 'verbale_number',
  });
  const verbali = verbaliState.docs;
  const activeVerbale = verbaliState.doc;

  const raeeState = useModuleDocument({
    moduleId: 'pratiche_raee',
    repository: getRaeeRepository(),
    createEmpty: createEmptyRaee,
    isBlank: isRaeeBlank,
    numberField: 'ddt_number',
  });
  const raees = raeeState.docs;
  const activeRaee = raeeState.doc;
  const [raeePrintMode, setRaeePrintMode] = useState('ddt');
  const [calendarioPrint, setCalendarioPrint] = useState(null); // calendario aperto dentro Contratti
  const [signSession, setSignSession] = useState(null); // PDF aperto in Firma Documenti

  const { print: runPrintFlow, isPrinting, error: printError, clearError: clearPrintError } = usePrint();
  const [newNoteTrigger, setNewNoteTrigger] = useState(0);
  const [jumpTodayTrigger, setJumpTodayTrigger] = useState(0);
  const [calendarPrefill, setCalendarPrefill] = useState(null);

  // Errore di salvataggio durante la stampa: resta visibile per qualche secondo
  useEffect(() => {
    if (!printError) return undefined;
    const timer = window.setTimeout(clearPrintError, 4000);
    return () => window.clearTimeout(timer);
  }, [printError, clearPrintError]);

  useEffect(() => {
    getSavedNotes().then(setNotes);
    getCalendarEvents().then(setCalendarEvents);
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

  /* --- Elenco unico di documenti e clienti (dashboard, ricerca, rubrica) --- */
  const dashboardData = useMemo(
    () =>
      buildDashboardData({
        quotes,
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
        getQuoteTotal,
      }),
    [quotes, notes, calendarEvents, dicos, libretti, rcees, rcee1s, contratti, interventi, fgasList, verbali, raees],
  );
  const directory = useMemo(
    () => buildClientDirectory(dashboardData.allItems, savedClients),
    [dashboardData.allItems, savedClients],
  );
  const clients = useMemo(() => directory.map((entry) => entry.client), [directory]);
  const formServices = useMemo(() => ({ loadClients: () => clients, quotes }), [clients, quotes]);

  // Prima di sostituire il documento aperto di un modulo: conferma se ci sono modifiche non salvate
  const canReplace = async (state, nextId) =>
    !state.dirty ||
    state.doc.id === nextId ||
    confirm({
      message: 'C’è un documento con modifiche non salvate. Continuare? Le modifiche andranno perse.',
      confirmLabel: 'Continua',
      danger: true,
    });

  /* --- Azioni modulo Preventivo --- */
  // Prima di sostituire il documento aperto: conferma se ci sono modifiche non salvate
  const canReplaceQuote = async (question) =>
    !quoteState.dirty || isQuoteBlank(quote) || confirm({ message: question, confirmLabel: 'Continua', danger: true });

  const openQuoteDraft = (draft) => {
    quoteState.create();
    quoteState.setDoc(draft);
    setActiveView('editor');
    setSidebarOpen(false);
  };

  const handleNewQuote = async () => {
    if (!(await canReplaceQuote('Iniziare un nuovo preventivo? Le modifiche non salvate andranno perse.'))) return;
    quoteState.create();
    setActiveView('editor');
    setSidebarOpen(false);
  };

  const handlePrintQuote = () => {
    let printed = quote;
    return runPrintFlow({
      save: async () => {
        printed = await quoteState.save();
      },
      fileName: () =>
        buildPrintFileName('Preventivo', printed.quote_number, (printed.client?.name || '').trim() || 'Cliente'),
    });
  };

  const handleScheduleFromQuote = (item) => {
    setCalendarPrefill({
      client_name: item.client?.name || '',
      address: formatClientAddress(item.client) || '',
      phone: item.client?.phone || '',
      title: 'Inizio lavori',
      notes: [item.quote_number ? `Preventivo N° ${item.quote_number}` : '', item.object_title].filter(Boolean).join(' · '),
    });
    setActiveView('calendar');
    setSidebarOpen(false);
  };

  /* --- Azioni dalla scheda cliente --- */
  const handleNewQuoteForClient = async (client) => {
    if (!(await canReplaceQuote('Iniziare un nuovo preventivo? Le modifiche non salvate andranno perse.'))) return;
    const base = createEmptyQuote();
    openQuoteDraft({ ...base, client: { ...base.client, ...client } });
  };

  const handleNewInterventoForClient = async (client) => {
    if (!(await canReplace(interventiState))) return;
    const base = createEmptyIntervento();
    openInterventoDraft({ ...base, committente: { ...base.committente, ...clientToCommittente(client) } });
  };

  const handleScheduleForClient = (client) => {
    setCalendarPrefill({
      client_name: client.name,
      address: formatClientAddress(client) || '',
      phone: client.phone || '',
      title: 'Sopralluogo',
      notes: '',
    });
    setActiveView('calendar');
  };

  const openClient = (key) => {
    setSelectedClient(key);
    switchView('clienti');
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
    if (!(await canReplaceQuote('Creare un nuovo preventivo da questa nota? Le modifiche non salvate andranno perse.'))) return;
    openQuoteDraft(createQuoteFromNote(note));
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
  const openDicoDraft = (draft) => {
    dicoState.create();
    dicoState.setDoc(draft);
    setActiveView('dico');
    setSidebarOpen(false);
  };

  const handleCreateDicoFromQuote = (sourceQuote) => openDicoDraft(createDicoFromQuote(sourceQuote));

  const handleCreateDicoFromLibretto = (sourceLibretto) =>
    openDicoDraft(createDicoFromLibretto(sourceLibretto));

  const handlePrintDico = () => {
    let printed = activeDico;
    return runPrintFlow({
      save: async () => {
        printed = await dicoState.save();
      },
      fileName: () =>
        buildPrintFileName('DiCo', printed.dico_number, (printed.client?.name || '').trim() || 'Cliente'),
    });
  };

  /* --- Azioni modulo Libretto Impianto (Regione Lazio) --- */
  const handlePrintLibretto = () => {
    let printed = activeLibretto;
    return runPrintFlow({
      save: async () => {
        printed = await librettoState.save();
      },
      fileName: () =>
        buildPrintFileName(
          'Libretto_Impianto_Lazio',
          printed.libretto_number,
          (printed.committente_nome || '').trim() || 'Impianto',
        ),
    });
  };

  /* --- Azioni modulo RCEE Tipo 2 --- */
  const handleNewRcee = () => rcee2State.create();

  // Dal Libretto: documento nuovo precompilato (resta una bozza finché non si salva)
  const handleCreateRceeFromLibretto = (sourceLibretto) => {
    rcee2State.create();
    rcee2State.setDoc(createRcee2FromLibretto(sourceLibretto));
    setActiveView('rcee');
    setSidebarOpen(false);
  };

  const handlePrintRcee = () => {
    let printed = activeRcee;
    return runPrintFlow({
      save: async () => {
        printed = await rcee2State.save();
      },
      fileName: () =>
        buildPrintFileName(
          'RCEE_Tipo2',
          printed.rcee_number || 'bozza',
          (printed.responsabile?.ragione_sociale || printed.responsabile?.cognome || '').trim() || 'Impianto',
        ),
    });
  };

  /* --- Azioni modulo RCEE Tipo 1 (Caldaie / Gruppi Termici) --- */
  const handleNewRcee1 = () => rcee1State.create();

  // Dal Libretto: documento nuovo precompilato (resta una bozza finché non si salva)
  const handleCreateRcee1FromLibretto = (sourceLibretto) => {
    rcee1State.create();
    rcee1State.setDoc(createRcee1FromLibretto(sourceLibretto));
    setActiveView('rcee1');
    setSidebarOpen(false);
  };

  const handlePrintRcee1 = () => {
    // Il nome del file si compone col rapporto APPENA SALVATO: solo al salvataggio riceve il numero.
    let printed = activeRcee1;
    return runPrintFlow({
      save: async () => {
        printed = await rcee1State.save();
      },
      fileName: () =>
        buildPrintFileName(
          'RCEE_Tipo1',
          printed.rcee_number || 'bozza',
          (printed.responsabile?.ragione_sociale || printed.responsabile?.cognome || '').trim() || 'Impianto',
        ),
    });
  };

  /* --- Azioni modulo Contratti di Manutenzione --- */
  const openContrattoDraft = (draft) => {
    contrattiState.create();
    contrattiState.setDoc(draft);
    setActiveView('contratti');
    setSidebarOpen(false);
  };

  const handleCreateContrattoFromLibretto = (sourceLibretto) =>
    openContrattoDraft(createContrattoFromLibretto(sourceLibretto));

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
    let printed = activeContratto;
    return runPrintFlow({
      save: async () => {
        printed = await contrattiState.save();
      },
      fileName: () =>
        buildPrintFileName(
          'Contratto_Manutenzione',
          printed.contratto_number,
          getContrattoClientDisplay(printed) || 'Cliente',
        ),
    });
  };

  const handlePrintCalendario = (calendario, save) =>
    runPrintFlow({
      save,
      fileName: buildPrintFileName('Calendario_Manutenzione', String(calendario.anno), calendario.committente || 'Cliente'),
    });

  /* --- Azioni modulo Rapporti di Intervento --- */
  const openInterventoDraft = (draft) => {
    interventiState.create();
    interventiState.setDoc(draft);
    setActiveView('interventi');
    setSidebarOpen(false);
  };

  const handleCreateInterventoFromLibretto = (sourceLibretto) =>
    openInterventoDraft(createInterventoFromLibretto(sourceLibretto));

  const handleCreateInterventoFromContratto = (sourceContratto) =>
    openInterventoDraft(createInterventoFromContratto(sourceContratto));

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
    if (!(await canReplaceQuote('Creare un nuovo preventivo da questo Rapporto? Le modifiche non salvate andranno perse.'))) {
      return;
    }
    openQuoteDraft(createQuoteFromIntervento(item));
  };

  const handlePrintIntervento = () => {
    let printed = activeIntervento;
    return runPrintFlow({
      save: async () => {
        printed = await interventiState.save();
      },
      fileName: () =>
        buildPrintFileName(
          'Rapporto_Intervento',
          printed.rapporto_number,
          (printed.committente?.nome || '').trim() || 'Cliente',
        ),
    });
  };

  /* --- Azioni modulo Scheda Banca Dati F-Gas --- */
  // Documento precompilato: resta una bozza finché non si salva
  const openFgasDraft = (draft) => {
    fgasState.create();
    fgasState.setDoc(draft);
    setActiveView('fgas');
    setSidebarOpen(false);
  };

  const handleCreateFgasFromLibretto = (sourceLibretto) => openFgasDraft(createFgasFromLibretto(sourceLibretto));
  const handleCreateFgasFromIntervento = (sourceIntervento) => openFgasDraft(createFgasFromIntervento(sourceIntervento));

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
    let printed = activeFgas;
    return runPrintFlow({
      save: async () => {
        printed = await fgasState.save();
      },
      fileName: () =>
        buildPrintFileName(
          'Scheda_FGas',
          printed.scheda_number || 'bozza',
          getFgasOperatorDisplay(printed.operatore) || 'Impianto',
        ),
    });
  };

  /* --- Azioni modulo Verbali Tecnici Rapidi (salvataggio e archivio: useModuleDocument) --- */
  const handleNewVerbale = (tipo = 'prova_gas') => verbaliState.create(tipo);

  const handlePrintVerbale = () => {
    // Il nome del file si compone col verbale APPENA SALVATO: solo al salvataggio riceve il numero.
    let printed = activeVerbale;
    return runPrintFlow({
      save: async () => {
        printed = await verbaliState.save();
      },
      fileName: () => {
        const prefix =
          printed.tipo === 'allegato_i40'
            ? 'Allegato_I40'
            : printed.tipo === 'collaudo'
              ? 'Verbale_Collaudo'
              : 'Verbale_Prova_Gas';
        return buildPrintFileName(
          prefix,
          printed.verbale_number || 'bozza',
          (printed.committente?.nome || '').trim() || 'Impianto',
        );
      },
    });
  };

  /* --- Azioni modulo RAEE 1 contro 1 & RENTRI --- */
  // Documento precompilato: resta una bozza finché non si salva
  const openRaeeDraft = (draft) => {
    raeeState.create();
    raeeState.setDoc(draft);
    setActiveView('raee');
    setSidebarOpen(false);
  };

  const handleCreateRaeeFromLibretto = (sourceLibretto) => openRaeeDraft(createRaeeFromLibretto(sourceLibretto));
  const handleCreateRaeeFromIntervento = (sourceIntervento) => openRaeeDraft(createRaeeFromIntervento(sourceIntervento));

  const handleCreateFgasFromRaee = (sourceRaee) => openFgasDraft(createFgasFromRaee(sourceRaee));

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
    let printed = activeRaee;
    return runPrintFlow({
      save: async () => {
        printed = await raeeState.save();
      },
      prepare: () => setRaeePrintMode(mode),
      fileName: () =>
        mode === 'schedario'
          ? buildPrintFileName('Schedario_RAEE_CRIMA', todayIso())
          : buildPrintFileName('DDT_RAEE', printed.ddt_number || 'bozza', (printed.cliente?.nome || '').trim() || 'Impianto'),
    });
  };

  /* --- Navigazione e apertura documenti dalla Dashboard --- */
  // Archivio di ogni schermata documento, per aprire e creare dalla dashboard e dalla ricerca
  const documentStates = {
    editor: quoteState,
    interventi: interventiState,
    libretto: librettoState,
    raee: raeeState,
    dico: dicoState,
    fgas: fgasState,
    rcee1: rcee1State,
    rcee: rcee2State,
    contratti: contrattiState,
    verbali: verbaliState,
  };

  const handleOpenFromDashboard = async (item) => {
    if (!item) return;
    const view = item.module === 'quote' ? 'editor' : item.module;
    const state = documentStates[view];
    if (state) {
      if (!(await canReplace(state, item.raw.id))) return;
      // Già aperto: si torna a quello, senza ricaricarlo sopra le modifiche in corso
      if (state.doc.id !== item.raw.id || !state.dirty) state.select(item.raw);
    }
    switchView(state || view === 'notes' ? view : 'dashboard');
  };

  const handleCreateFromDashboard = async (target) => {
    // Il preventivo chiede conferma da sé
    if (target !== 'editor' && documentStates[target] && !(await canReplace(documentStates[target]))) return;
    switch (target) {
      case 'editor':
        handleNewQuote();
        break;
      case 'interventi':
        interventiState.create();
        setActiveView('interventi');
        break;
      case 'libretto':
        librettoState.create();
        setActiveView('libretto');
        break;
      case 'dico':
        dicoState.create();
        setActiveView('dico');
        break;
      case 'fgas':
        fgasState.create();
        setActiveView('fgas');
        break;
      // in handleCreateFromDashboard:
      case 'raee':
        raeeState.create();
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
        contrattiState.create();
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

  const moduleDocs = {
    editor: quote,
    dico: activeDico,
    libretto: activeLibretto,
    rcee1: activeRcee1,
    rcee: activeRcee,
    contratti: activeContratto,
    interventi: activeIntervento,
    fgas: activeFgas,
    verbali: activeVerbale,
    raee: activeRaee,
  };
  const moduleEntry = MODULES[activeView];
  const topbarMeta = moduleEntry
    ? { title: moduleEntry.title(moduleDocs[activeView]), sub: moduleEntry.sub(moduleDocs[activeView]) }
    : {
    dashboard: {
      title: 'Dashboard',
      sub: `${issuer.name || 'CRI.MA. IMPIANTI S.R.L.'} · Panoramica operativa ed economica`,
    },
    archive: {
      title: 'Archivio preventivi',
      sub: `${quotes.length} ${quotes.length === 1 ? 'preventivo salvato' : 'preventivi salvati'}`,
    },
    clienti: {
      title: 'Clienti',
      sub: `${clients.length} ${clients.length === 1 ? 'cliente' : 'clienti'} · Dai documenti e dalla rubrica`,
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
    firma: {
      title: 'Firma Documenti',
      sub: 'Timbro, firma e data su qualsiasi PDF',
    },
    toolbox: {
      title: 'Toolbox da Cantiere',
      sub: 'BTU/kW · Stima Split · Vaso Espansione · Calcolatore F-Gas (Offline)',
    },
      }[activeView];

  const navCounts = {
    today: todayEventsCount,
    notes: notes.length,
    quotes: quotes.length,
    clienti: clients.length,
    contratti: contratti.length,
    interventi: interventi.length,
    verbali: verbali.length,
    libretti: libretti.length,
    rcee1: rcee1s.length,
    rcee: rcees.length,
    dico: dicos.length,
    fgas: fgasList.length,
    raee: raees.length,
    pendingFgas: pendingFgasCount,
    openRaee: openRaeeCount,
  };

  // Si stampa solo il documento della schermata aperta
  const renderPrint = () => {
    if (activeView === 'raee' && raeePrintMode === 'schedario') {
      return <RaeeLedgerPrint doc={activeRaee} docs={raees} issuer={issuer} />;
    }
    if (activeView === 'contratti' && calendarioPrint) return calendarioPrint;
    const key = activeView === 'archive' ? 'editor' : activeView; // l'archivio stampa il preventivo aperto
    const entry = MODULES[key];
    if (!entry) return null;
    const doc = moduleDocs[key];
    if (entry.PrintComponent) return <entry.PrintComponent doc={doc} issuer={issuer} />;
    return <SchemaPrint schema={entry.printSchema} doc={doc} issuer={issuer} />;
  };

  const createCommands = [
    ['editor', 'Nuovo preventivo'],
    ['interventi', 'Nuovo rapporto di intervento'],
    ['dico', 'Nuova DiCo'],
    ['libretto', 'Nuovo libretto impianto'],
  ].map(([id, label]) => ({ id: `new:${id}`, group: 'Crea', label, run: () => handleCreateFromDashboard(id) }));
  const viewCommands = NAV_ITEMS.map((item) => ({
    id: `view:${item.id}`,
    group: 'Vai a',
    label: item.label,
    run: () => switchView(item.id),
  }));

  return (
    <FormServicesContext.Provider value={formServices}>
      <div className="app-shell no-print">
        {sidebarOpen ? (
          <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />
        ) : null}

        {/* MENU A SINISTRA */}
        <aside className={`app-sidebar ${sidebarOpen ? 'is-open' : ''}`} aria-label="Navigazione principale">
          <div className="sidebar-brand">
            <span className="sidebar-logo"><img src={logoMark} alt="" /></span>
            <div style={{ minWidth: 0 }}>
              <div className="sidebar-brand-name">{issuer.name || 'Preventivatore'}</div>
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

          <SidebarNav activeView={activeView} icons={NAV_ICONS} counts={navCounts} onSwitch={switchView} />

          <div className="sidebar-footer">
            <span>{issuer.vat ? `P.IVA ${issuer.vat}` : 'Dati azienda configurabili'}</span>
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

              {printError ? (
                <span className="status-pill">{printError}</span>
              ) : null}
            </div>

            <div className="topbar-actions">
              <button
                type="button"
                className="btn btn-ghost btn-sm palette-trigger"
                onClick={() => setPaletteOpen(true)}
                aria-label="Cerca ovunque"
                title="Cerca ovunque (Ctrl+K)"
              >
                <IconSearch />
                <span className="palette-trigger-text">Cerca</span>
                <kbd>Ctrl K</kbd>
              </button>
              <SyncIndicator />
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
                  data: dashboardData,
                  agenda: buildAgenda({ quotes, events: calendarEvents, contratti, fgasList }),
                  onOpenItem: handleOpenFromDashboard,
                  onCreateNew: handleCreateFromDashboard,
                  onNavigateView: switchView,
                  onSearch: () => setPaletteOpen(true),
                })
              : null}

            {activeView === 'editor' || activeView === 'archive' ? (
              <Suspense fallback={<LoadingPlaceholder />}>
                <PreventivoModule
                  key={activeView}
                  state={quoteState}
                  onPrint={handlePrintQuote}
                  onNew={handleNewQuote}
                  onCreateDico={handleCreateDicoFromQuote}
                  onSchedule={handleScheduleFromQuote}
                  onRememberClient={saveClient}
                  isPrinting={isPrinting}
                  defaultShowArchive={activeView === 'archive'}
                />
              </Suspense>
            ) : null}

            {activeView === 'clienti' ? (
              <ClientsView
                directory={directory}
                events={calendarEvents}
                selectedKey={selectedClient}
                onSelect={setSelectedClient}
                onOpenItem={handleOpenFromDashboard}
                onNewQuote={handleNewQuoteForClient}
                onNewIntervento={handleNewInterventoForClient}
                onSchedule={handleScheduleForClient}
              />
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
              ? <Suspense fallback={<LoadingPlaceholder />}>
                <DicoModule state={dicoState} issuer={issuer} onPrint={handlePrintDico} isPrinting={isPrinting} />
              </Suspense>
              : null}

            {activeView === 'libretto'
              ? <Suspense fallback={<LoadingPlaceholder />}>
                <LibrettoModule
                  state={librettoState}
                  issuer={issuer}
                  onPrint={handlePrintLibretto}
                  onConvertToDico={handleCreateDicoFromLibretto}
                  onCreateRcee={handleCreateRceeFromLibretto}
                  onCreateRcee1={handleCreateRcee1FromLibretto}
                  onCreateContratto={handleCreateContrattoFromLibretto}
                  onCreateIntervento={handleCreateInterventoFromLibretto}
                  onCreateFgas={handleCreateFgasFromLibretto}
                  onCreateRaee={handleCreateRaeeFromLibretto}
                  isPrinting={isPrinting}
                />
              </Suspense>
              : null}

            {activeView === 'interventi'
              ? <Suspense fallback={<LoadingPlaceholder />}>
                <InterventiModule
                  state={interventiState}
                  contratti={contratti}
                  issuer={issuer}
                  onPrint={handlePrintIntervento}
                  onScheduleFollowUp={handleScheduleFromIntervento}
                  onCreateQuote={handleCreateQuoteFromIntervento}
                  onCreateFgas={handleCreateFgasFromIntervento}
                  onCreateRaee={handleCreateRaeeFromIntervento}
                  isPrinting={isPrinting}
                />
              </Suspense>
              : null}

            {activeView === 'fgas'
              ? React.createElement(LazyFgas, {
                  state: fgasState,
                  libretti,
                  issuer,
                  onPrint: handlePrintFgas,
                  onSchedule: handleScheduleFgasAlert,
                  isPrinting,
                })
              : null}

            {activeView === 'raee'
              ? React.createElement(LazyRaee, {
                  state: raeeState,
                  issuer,
                  printMode: raeePrintMode,
                  onChangePrintMode: setRaeePrintMode,
                  onPrint: handlePrintRaee,
                  onSchedule: handleScheduleRaee,
                  onCreateFgas: handleCreateFgasFromRaee,
                  isPrinting,
                })
              : null}

              {activeView === 'verbali'
              ? React.createElement(LazyVerbali, {
                  state: verbaliState,
                  libretti,
                  dicos,
                  issuer,
                  onPrint: handlePrintVerbale,
                  isPrinting,
                })
              : null}

            {activeView === 'toolbox' ? React.createElement(ToolboxView) : null}

            {activeView === 'firma'
              ? React.createElement(LazyFirma, { session: signSession, setSession: setSignSession })
              : null}


            {activeView === 'rcee1'
              ? React.createElement(LazyRcee1, {
                  state: rcee1State,
                  issuer,
                  onPrint: handlePrintRcee1,
                  isPrinting,
                })
              : null}

            {activeView === 'contratti'
              ? <Suspense fallback={<LoadingPlaceholder />}>
                {React.createElement(ContrattiModule, {
                  state: contrattiState,
                  issuer,
                  onPrint: handlePrintContratto,
                  onPreviewCalendario: setCalendarioPrint,
                  onPrintCalendario: handlePrintCalendario,
                  onSchedule: handleScheduleFromContratto,
                  onCreateIntervento: handleCreateInterventoFromContratto,
                  isPrinting,
                })}
              </Suspense>
              : null}

            {activeView === 'rcee'
              ? React.createElement(LazyRcee2, {
                  state: rcee2State,
                  issuer,
                  onPrint: handlePrintRcee,
                  isPrinting,
                })
              : null}
          </main>

        </div>

        <BottomNav
          activeView={activeView}
          icons={NAV_ICONS}
          onSwitch={switchView}
          onMore={() => setSidebarOpen((open) => !open)}
          moreOpen={sidebarOpen}
        />
      </div>

      {paletteOpen ? (
        <CommandPalette
          commands={[...createCommands, ...viewCommands]}
          documents={dashboardData.allItems}
          clients={directory}
          onOpenDocument={handleOpenFromDashboard}
          onOpenClient={openClient}
          onClose={closePalette}
        />
      ) : null}

      {/* AREA DEDICATA ALLA STAMPA DI SISTEMA */}
      <div className="print-area">
        <Suspense fallback={null}>{renderPrint()}</Suspense>
      </div>
    </FormServicesContext.Provider>
  );
}