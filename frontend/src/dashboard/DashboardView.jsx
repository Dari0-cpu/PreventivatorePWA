// frontend/src/dashboard/DashboardView.jsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { formatCurrency, formatDate } from '../lib/format';
import { buildDashboardData, formatRelativeDate } from './dashboardModel';

const FEED_FILTERS = [
  { id: 'all', label: 'Tutti' },
  { id: 'preventivi', label: 'Preventivi' },
  { id: 'cantiere', label: 'Cantiere' },
  { id: 'normativa', label: 'Normativa' },
];

const CREATE_OPTIONS = [
  { id: 'interventi', label: 'Rapporto di Intervento', sub: 'Foglio cantiere + firma su schermo' },
  { id: 'editor', label: 'Nuovo Preventivo', sub: 'Offerta commerciale con PDF' },
  { id: 'libretto', label: 'Libretto Impianto', sub: 'Regione Lazio + AI targhette' },
  { id: 'fgas', label: 'Scheda Banca Dati F-Gas', sub: 'Comunicazione 30 giorni' },
  { id: 'verbali', label: 'Verbale Rapido (1 pag.)', sub: 'Tenuta Gas · I/40 · Collaudo' },
  { id: 'dico', label: 'Di.Co. D.M. 37/08', sub: 'Dichiarazione di conformità' },
  { id: 'rcee1', label: 'RCEE Tipo 1 (Caldaie)', sub: 'Gruppi termici' },
  { id: 'rcee', label: 'RCEE Tipo 2 (Clima / PdC)', sub: 'Gruppi frigo e pompe di calore' },
  { id: 'contratti', label: 'Contratto Manutenzione', sub: 'Canone annuo programmato' },
  { id: 'calendar', label: 'Appuntamento Calendario', sub: 'Agenda sopralluoghi e scadenze' },
  { id: 'raee', label: 'DDT RAEE 1c1 / RENTRI', sub: 'Ritiro vecchio apparecchio e schedario' },
];

function ModuleMiniIcon({ module }) {
  const colorMap = {
    quote: { bg: '#dcfce7', fg: '#14532d' },
    interventi: { bg: '#ccfbf1', fg: '#0f766e' },
    fgas: { bg: '#e0f2fe', fg: '#0369a1' },
    rcee1: { bg: '#ffedd5', fg: '#c2410c' },
    rcee: { bg: '#ecfdf5', fg: '#15803d' },
    libretto: { bg: '#dcfce7', fg: '#166534' },
    dico: { bg: '#f1f5f9', fg: '#334155' },
    contratti: { bg: '#fef9c3', fg: '#854d0e' },
    verbali: { bg: '#e0e7ff', fg: '#3730a3' },
    notes: { bg: '#f3f4f6', fg: '#4b5563' },
    raee: { bg: '#d1fae5', fg: '#065f46' },
  };
  const palette = colorMap[module] || { bg: '#f1f5f9', fg: '#334155' };

  return (
    <span
      className="dash-tl-icon"
      style={{ background: palette.bg, color: palette.fg }}
      aria-hidden="true"
    >
      {module === 'interventi' ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
        </svg>
      ) : module === 'fgas' ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <line x1="2" y1="12" x2="22" y2="12" />
          <line x1="12" y1="2" x2="12" y2="22" />
          <path d="M20 16l-4-4 4-4M4 8l4 4-4 4" />
        </svg>
      ) : module === 'rcee1' ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
        </svg>
      ) : module === 'verbali' || module === 'contratti' ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <path d="M9 15l2 2 4-4" />
        </svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="8" y1="13" x2="16" y2="13" />
          <line x1="8" y1="17" x2="13" y2="17" />
        </svg>
      )}
    </span>
  );
}

export function DashboardView({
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
  onOpenItem,
  onCreateNew,
  onNavigateView,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [feedFilter, setFeedFilter] = useState('all');

  const createMenuRef = useRef(null);
  const searchWrapRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (createMenuRef.current && !createMenuRef.current.contains(e.target)) {
        setCreateMenuOpen(false);
      }
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const data = useMemo(
    () =>
      buildDashboardData({
        quotes,
        notes,
        events,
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
    [
      quotes,
      notes,
      events,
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
    ],
  );

  // Ricerca Universale Spotlight raggruppata per modulo
  const spotlightGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    const matches = data.allItems.filter((item) =>
      tokens.every((tk) => item.searchText.includes(tk)),
    );

    const groupsMap = new Map();
    matches.slice(0, 24).forEach((item) => {
      if (!groupsMap.has(item.moduleLabel)) {
        groupsMap.set(item.moduleLabel, []);
      }
      groupsMap.get(item.moduleLabel).push(item);
    });

    return Array.from(groupsMap.entries()).map(([label, list]) => ({ label, list }));
  }, [data.allItems, searchQuery]);

  // Feed cronologico filtrato
  const recentFeed = useMemo(() => {
    const list =
      feedFilter === 'all'
        ? data.allItems
        : feedFilter === 'normativa'
          ? data.allItems.filter(
              (i) => i.category === 'normativa' || i.category === 'manutenzioni',
            )
          : data.allItems.filter((i) => i.category === feedFilter);
    return list.slice(0, 10);
  }, [data.allItems, feedFilter]);

  const { kpis, resumeItem, breakdown, breakdownTotal, economicRows } = data;

  const urgentPill = useMemo(() => {
    if (kpis.pendingFgasCount === 0) {
      return { text: 'Tutto trasmesso ✓', cls: 'is-ok' };
    }
    const dl = kpis.mostUrgentFgas?.deadline;
    if (!dl || dl.daysLeft === null) return { text: 'Da trasmettere', cls: 'is-warn' };
    if (dl.daysLeft < 0) return { text: `Scaduta da ${Math.abs(dl.daysLeft)} gg`, cls: 'is-danger' };
    if (dl.daysLeft === 0) return { text: 'Scade oggi!', cls: 'is-danger' };
    return {
      text: `Scade tra ${dl.daysLeft} gg`,
      cls: dl.daysLeft <= 7 ? 'is-danger' : 'is-warn',
    };
  }, [kpis.pendingFgasCount, kpis.mostUrgentFgas]);

  const handleSelectResult = (item) => {
    setSearchFocused(false);
    setSearchQuery('');
    onOpenItem?.(item);
  };

  return (
    <div className="dash-root">
      <style>{`
        .dash-root {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }
        /* --- 1. TOP SPOTLIGHT BAR --- */
        .dash-top-row {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .dash-search-wrap {
          position: relative;
          flex: 1;
          min-width: 0;
        }
        .dash-search-icon {
          position: absolute;
          left: 13px;
          top: 50%;
          transform: translateY(-50%);
          color: #64748b;
          pointer-events: none;
          display: flex;
        }
        .dash-search-input {
          width: 100%;
          height: 44px;
          padding: 0 38px 0 40px;
          border-radius: 10px;
          border: 1px solid var(--border, #e2e8f0);
          background: #ffffff;
          font-size: 14px;
          color: #0f172a;
          outline: none;
          transition: border-color 0.15s, box-shadow 0.15s;
        }
        .dash-search-input:focus {
          border-color: #166534;
          box-shadow: 0 0 0 3px rgba(22, 101, 52, 0.12);
        }
        .dash-search-clear {
          position: absolute;
          right: 10px;
          top: 50%;
          transform: translateY(-50%);
          border: none;
          background: #f1f5f9;
          color: #475569;
          width: 22px;
          height: 22px;
          border-radius: 99px;
          cursor: pointer;
          font-size: 12px;
        }
        .dash-spotlight-panel {
          position: absolute;
          top: calc(100% + 6px);
          left: 0;
          right: 0;
          z-index: 40;
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 12px;
          box-shadow: 0 14px 36px rgba(15, 23, 42, 0.14);
          max-height: 420px;
          overflow-y: auto;
          padding: 8px;
        }
        .dash-spot-group-title {
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #64748b;
          padding: 8px 10px 4px;
        }
        .dash-spot-item {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          text-align: left;
          padding: 8px 10px;
          border: none;
          background: transparent;
          border-radius: 8px;
          cursor: pointer;
          color: #0f172a;
        }
        .dash-spot-item:hover {
          background: #f0fdf4;
        }
        .dash-spot-item-left {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }
        .dash-spot-title {
          font-weight: 600;
          font-size: 13.5px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .dash-spot-sub {
          font-size: 12px;
          color: #64748b;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        /* --- CREA NUOVO MENU --- */
        .dash-create-wrap {
          position: relative;
          flex-shrink: 0;
        }
        .dash-create-btn {
          height: 44px;
          padding: 0 16px;
          border-radius: 10px;
          font-weight: 600;
          white-space: nowrap;
        }
        .dash-create-menu {
          position: absolute;
          top: calc(100% + 6px);
          right: 0;
          width: 270px;
          z-index: 45;
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 12px;
          box-shadow: 0 14px 36px rgba(15, 23, 42, 0.14);
          padding: 6px;
          max-height: 70vh;
          overflow-y: auto;
        }
        .dash-create-option {
          width: 100%;
          text-align: left;
          border: none;
          background: transparent;
          padding: 8px 10px;
          border-radius: 8px;
          cursor: pointer;
          display: flex;
          flex-direction: column;
          gap: 1px;
        }
        .dash-create-option:hover {
          background: #f0fdf4;
        }
        .dash-create-option strong {
          font-size: 13px;
          color: #0f172a;
        }
        .dash-create-option span {
          font-size: 11.5px;
          color: #64748b;
        }

        /* --- 2. RESUME BANNER --- */
        .dash-resume-card {
          background: #ffffff;
          border: 1px solid var(--border, #e2e8f0);
          border-left: 4px solid #16a34a;
          border-radius: 12px;
          padding: 14px 18px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
        }
        .dash-resume-eyebrow {
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #475569;
        }
        .dash-resume-title {
          font-size: 17px;
          font-weight: 700;
          color: #0f172a;
          margin: 2px 0;
        }
        .dash-resume-sub {
          font-size: 13px;
          color: #64748b;
        }

        /* --- 3. KPI GRID --- */
        .dash-kpi-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
        }
        .dash-kpi-card {
          background: #ffffff;
          border: 1px solid var(--border, #e2e8f0);
          border-radius: 12px;
          padding: 14px 16px;
          text-align: left;
          cursor: pointer;
          transition: border-color 0.15s, transform 0.12s;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 8px;
        }
        .dash-kpi-card:hover {
          border-color: #86efac;
          transform: translateY(-1px);
        }
        .dash-kpi-label {
          font-size: 12.5px;
          font-weight: 500;
          color: #475569;
        }
        .dash-kpi-val-row {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }
        .dash-kpi-val {
          font-size: 24px;
          font-weight: 700;
          color: #0f172a;
          line-height: 1.15;
          letter-spacing: -0.02em;
        }
        .dash-kpi-sub {
          font-size: 11.5px;
          color: #64748b;
        }
        .dash-pill {
          font-size: 11.5px;
          font-weight: 600;
          padding: 3px 8px;
          border-radius: 99px;
          white-space: nowrap;
        }
        .dash-pill.is-warn {
          background: #fef3c7;
          color: #92400e;
        }
        .dash-pill.is-danger {
          background: #fee2e2;
          color: #991b1b;
        }
        .dash-pill.is-ok {
          background: #dcfce7;
          color: #166534;
        }

        /* --- 4. SEGMENTED BAR --- */
        .dash-card {
          background: #ffffff;
          border: 1px solid var(--border, #e2e8f0);
          border-radius: 12px;
          padding: 16px 18px;
        }
        .dash-card-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-wrap: wrap;
          margin-bottom: 12px;
        }
        .dash-card-title {
          font-size: 15px;
          font-weight: 700;
          color: #0f172a;
          margin: 0;
        }
        .dash-seg-bar {
          display: flex;
          gap: 3px;
          height: 11px;
          border-radius: 99px;
          overflow: hidden;
          background: #f1f5f9;
        }
        .dash-seg-part {
          height: 100%;
          border-radius: 99px;
          transition: width 0.25s ease;
        }
        .dash-seg-legend {
          display: flex;
          flex-wrap: wrap;
          gap: 14px;
          margin-top: 10px;
          font-size: 12.5px;
          color: #334155;
        }
        .dash-seg-item {
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        .dash-seg-dot {
          width: 9px;
          height: 9px;
          border-radius: 3px;
          flex-shrink: 0;
        }

        /* --- 5. BOTTOM 2-COLUMN GRID --- */
        .dash-bottom-grid {
          display: grid;
          grid-template-columns: 1.35fr 1fr;
          gap: 14px;
          align-items: start;
        }
        .dash-tl-list {
          display: flex;
          flex-direction: column;
        }
        .dash-tl-row {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          width: 100%;
          text-align: left;
          background: transparent;
          border: none;
          padding: 9px 8px;
          border-radius: 8px;
          cursor: pointer;
          color: #0f172a;
        }
        .dash-tl-row:hover {
          background: #f8fafc;
        }
        .dash-tl-left {
          display: flex;
          align-items: center;
          gap: 11px;
          min-width: 0;
        }
        .dash-tl-icon {
          position: relative;
          z-index: 1;
          width: 30px;
          height: 30px;
          border-radius: 8px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .dash-tl-row:not(:last-child)::before {
          content: '';
          position: absolute;
          left: 22px;
          top: 39px;
          bottom: -9px;
          width: 1.5px;
          background: #e2e8f0;
        }
        .dash-tl-text {
          min-width: 0;
        }
        .dash-tl-title {
          font-size: 13.5px;
          font-weight: 600;
          color: #0f172a;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .dash-tl-sub {
          font-size: 12px;
          color: #64748b;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .dash-tl-date {
          font-size: 11.5px;
          color: #64748b;
          white-space: nowrap;
          flex-shrink: 0;
        }

        /* --- ECONOMIC TABLE --- */
        .dash-econ-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
        }
        .dash-econ-table th {
          text-align: left;
          font-size: 11.5px;
          font-weight: 600;
          color: #64748b;
          padding: 0 6px 8px;
          border-bottom: 1px solid #e2e8f0;
        }
        .dash-econ-table td {
          padding: 9px 6px;
          border-bottom: 1px solid #f1f5f9;
          color: #0f172a;
          vertical-align: middle;
        }
        .dash-econ-table tbody tr {
          cursor: pointer;
          transition: background 0.12s;
        }
        .dash-econ-table tbody tr:hover {
          background: #f8fafc;
        }
        .dash-econ-table tbody tr:last-child td {
          border-bottom: none;
        }
        .dash-econ-client {
          font-weight: 600;
          max-width: 150px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .dash-econ-amount {
          text-align: right;
          font-weight: 700;
          white-space: nowrap;
          font-variant-numeric: tabular-nums;
        }

        @media (max-width: 1040px) {
          .dash-kpi-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .dash-bottom-grid {
            grid-template-columns: 1fr;
          }
        }
        @media (max-width: 600px) {
          .dash-top-row {
            flex-direction: column;
            align-items: stretch;
          }
          .dash-create-btn {
            width: 100%;
          }
          .dash-create-menu {
            left: 0;
            right: 0;
            width: auto;
          }
          .dash-resume-card {
            flex-direction: column;
            align-items: flex-start;
          }
          .dash-kpi-grid {
            grid-template-columns: 1fr;
          }
        }

        /* --- PULSANTE FLOTTANTE TOOLBOX --- */
        .dash-fab-toolbox {
          position: fixed;
          right: 24px;
          bottom: 24px;
          z-index: 35;
          height: 54px;
          min-width: 54px;
          padding: 0 15px;
          border-radius: 999px;
          border: 1px solid rgba(255, 255, 255, 0.18);
          background: #14532d;
          color: #ffffff;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0;
          cursor: pointer;
          box-shadow: 0 10px 26px rgba(20, 83, 45, 0.34);
          transition: transform 0.18s ease, box-shadow 0.18s ease, background 0.18s ease, gap 0.2s ease, padding 0.2s ease;
        }
        .dash-fab-toolbox:hover {
          background: #166534;
          transform: translateY(-3px);
          box-shadow: 0 14px 32px rgba(20, 83, 45, 0.42);
          gap: 9px;
          padding: 0 18px;
        }
        .dash-fab-toolbox:active {
          transform: translateY(-1px) scale(0.97);
        }
        .dash-fab-label {
          max-width: 0;
          overflow: hidden;
          white-space: nowrap;
          font-size: 13.5px;
          font-weight: 600;
          opacity: 0;
          transition: max-width 0.22s ease, opacity 0.18s ease;
        }
        .dash-fab-toolbox:hover .dash-fab-label,
        .dash-fab-toolbox:focus-visible .dash-fab-label {
          max-width: 140px;
          opacity: 1;
        }
        @media (max-width: 600px) {
          .dash-fab-toolbox {
            right: 16px;
            bottom: 18px;
            height: 52px;
            min-width: 52px;
            padding: 0 14px;
          }
        }
      `}</style>

      {/* ==================== 1. BARRA SPOTLIGHT + CREA NUOVO ==================== */}
      <div className="dash-top-row">
        <div className="dash-search-wrap" ref={searchWrapRef}>
          <span className="dash-search-icon" aria-hidden="true">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </span>
          <input
            type="search"
            className="dash-search-input"
            placeholder="Cerca cliente, indirizzo, PDR, numero documento…"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchFocused(true);
            }}
          />
          {searchQuery ? (
            <button
              type="button"
              className="dash-search-clear"
              onClick={() => setSearchQuery('')}
              aria-label="Svuota ricerca"
            >
              ✕
            </button>
          ) : null}

          {searchFocused && searchQuery.trim() ? (
            <div className="dash-spotlight-panel" role="listbox">
              {spotlightGroups.length === 0 ? (
                <div className="small muted" style={{ padding: '12px 10px' }}>
                  Nessun documento trovato per «{searchQuery.trim()}».
                </div>
              ) : (
                spotlightGroups.map((group) => (
                  <div key={group.label}>
                    <div className="dash-spot-group-title">
                      {group.label} ({group.list.length})
                    </div>
                    {group.list.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className="dash-spot-item"
                        onClick={() => handleSelectResult(item)}
                      >
                        <div className="dash-spot-item-left">
                          <ModuleMiniIcon module={item.module} />
                          <div style={{ minWidth: 0 }}>
                            <div className="dash-spot-title">{item.title}</div>
                            {item.subtitle ? (
                              <div className="dash-spot-sub">{item.subtitle}</div>
                            ) : null}
                          </div>
                        </div>
                        <span className="dash-tl-date">
                          {item.date ? formatDate(item.date) : ''}
                        </span>
                      </button>
                    ))}
                  </div>
                ))
              )}
            </div>
          ) : null}
        </div>

        <div className="dash-create-wrap" ref={createMenuRef}>
          <button
            type="button"
            className="btn btn-primary dash-create-btn"
            onClick={() => setCreateMenuOpen((v) => !v)}
          >
            + Crea nuovo
          </button>

          {createMenuOpen ? (
            <div className="dash-create-menu" role="menu">
              {CREATE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className="dash-create-option"
                  onClick={() => {
                    setCreateMenuOpen(false);
                    onCreateNew?.(opt.id);
                  }}
                >
                  <strong>{opt.label}</strong>
                  <span>{opt.sub}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {/* ==================== 2. RIPRENDI DA DOVE HAI LASCIATO ==================== */}
      {resumeItem ? (
        <div className="dash-resume-card">
          <div style={{ minWidth: 0 }}>
            <div className="dash-resume-eyebrow">Riprendi da dove hai lasciato</div>
            <div className="dash-resume-title">{resumeItem.title}</div>
            <div className="dash-resume-sub">
              {formatRelativeDate(resumeItem.updatedAt)}
              {resumeItem.location ? ` · ${resumeItem.location}` : ''}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ padding: '8px 18px', flexShrink: 0 }}
            onClick={() => onOpenItem?.(resumeItem)}
          >
            Apri
          </button>
        </div>
      ) : null}

      {/* ==================== 3. 4 KPI AZIENDALI ==================== */}
      <div className="dash-kpi-grid">
        <button
          type="button"
          className="dash-kpi-card"
          onClick={() => onNavigateView?.('archive')}
        >
          <div className="dash-kpi-label">
            {kpis.monthQuotesCount > 0 ? 'Preventivi del mese' : 'Totale preventivi archivio'}
          </div>
          <div className="dash-kpi-val-row">
            <span className="dash-kpi-val">
              €{' '}
              {formatCurrency(
                kpis.monthQuotesCount > 0 ? kpis.monthQuotesTotal : kpis.allQuotesTotal,
              )}
            </span>
          </div>
          <div className="dash-kpi-sub">
            {kpis.monthQuotesCount > 0
              ? `${kpis.monthQuotesCount} nel mese · ${kpis.allQuotesCount} totali`
              : `${kpis.allQuotesCount} preventivi salvati`}
          </div>
        </button>

        <button
          type="button"
          className="dash-kpi-card"
          onClick={() => onNavigateView?.('contratti')}
        >
          <div className="dash-kpi-label">Canoni contratti attivi</div>
          <div className="dash-kpi-val-row">
            <span className="dash-kpi-val">
              € {formatCurrency(kpis.canoniAnnuiTotale)}
              <span style={{ fontSize: 14, fontWeight: 600 }}>/anno</span>
            </span>
          </div>
          <div className="dash-kpi-sub">
            {kpis.activeContrattiCount}{' '}
            {kpis.activeContrattiCount === 1 ? 'contratto attivo' : 'contratti attivi'}
          </div>
        </button>

        <button
          type="button"
          className="dash-kpi-card"
          onClick={() => onNavigateView?.('interventi')}
        >
          <div className="dash-kpi-label">Interventi (mese)</div>
          <div className="dash-kpi-val-row">
            <span className="dash-kpi-val">{kpis.monthInterventiCount}</span>
            {kpis.todayEventsCount > 0 ? (
              <span className="dash-pill is-ok">{kpis.todayEventsCount} oggi in agenda</span>
            ) : null}
          </div>
          <div className="dash-kpi-sub">{kpis.totalInterventiCount} rapporti in archivio</div>
        </button>

        <button
          type="button"
          className="dash-kpi-card"
          onClick={() => onNavigateView?.('fgas')}
        >
          <div className="dash-kpi-label">Pratiche F-Gas pendenti</div>
          <div className="dash-kpi-val-row">
            <span className="dash-kpi-val">{kpis.pendingFgasCount}</span>
            <span className={`dash-pill ${urgentPill.cls}`}>{urgentPill.text}</span>
          </div>
          <div className="dash-kpi-sub">Obbligo invio bancadati.fgas.it (30 gg)</div>
        </button>
      </div>

      {/* ==================== 4. BARRA RIPARTIZIONE LAVORI ==================== */}
      <div className="dash-card">
        <div className="dash-card-head" style={{ marginBottom: 10 }}>
          <h3 className="dash-card-title">Ripartizione lavori</h3>
          <span className="small muted">{breakdownTotal} documenti totali in archivio</span>
        </div>

        <div className="dash-seg-bar" role="img" aria-label="Ripartizione documenti per categoria">
          {breakdown
            .filter((seg) => seg.count > 0)
            .map((seg) => (
              <div
                key={seg.id}
                className="dash-seg-part"
                style={{
                  width: `${Math.max(4, (seg.count / Math.max(1, breakdownTotal)) * 100)}%`,
                  background: seg.color,
                }}
                title={`${seg.label}: ${seg.count} (${seg.pct}%)`}
              />
            ))}
        </div>

        <div className="dash-seg-legend">
          {breakdown.map((seg) => (
            <span key={seg.id} className="dash-seg-item">
              <span className="dash-seg-dot" style={{ background: seg.color }} />
              <span>
                {seg.label} <strong>{seg.pct}%</strong>{' '}
                <span className="muted">({seg.count})</span>
              </span>
            </span>
          ))}
        </div>
      </div>

      {/* ==================== 5. ATTIVITÀ RECENTI + TABELLA ECONOMICA ==================== */}
      <div className="dash-bottom-grid">
        {/* COLONNA SINISTRA: FEED CRONOLOGICO UNIFICATO */}
        <div className="dash-card">
          <div className="dash-card-head">
            <h3 className="dash-card-title">Attività recenti</h3>
            <div className="chip-row" style={{ gap: 5 }}>
              {FEED_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`chip ${feedFilter === f.id ? 'is-chip-selected' : ''}`}
                  onClick={() => setFeedFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {recentFeed.length === 0 ? (
            <div className="small muted" style={{ padding: '12px 4px' }}>
              Nessun documento in questa categoria. Usa <strong>+ Crea nuovo</strong> in alto per
              iniziare.
            </div>
          ) : (
            <div className="dash-tl-list">
              {recentFeed.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="dash-tl-row"
                  onClick={() => onOpenItem?.(item)}
                >
                  <div className="dash-tl-left">
                    <ModuleMiniIcon module={item.module} />
                    <div className="dash-tl-text">
                      <div className="dash-tl-title">{item.title}</div>
                      {item.subtitle ? <div className="dash-tl-sub">{item.subtitle}</div> : null}
                    </div>
                  </div>
                  <span className="dash-tl-date">
                    {item.date ? formatDate(item.date) : ''}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* COLONNA DESTRA: ULTIMI PREVENTIVI & CONTRATTI */}
        <div className="dash-card">
          <div className="dash-card-head">
            <h3 className="dash-card-title">Ultimi Preventivi &amp; Contratti</h3>
          </div>

          {economicRows.length === 0 ? (
            <div className="small muted" style={{ padding: '12px 4px' }}>
              Nessun preventivo o contratto registrato al momento.
            </div>
          ) : (
            <table className="dash-econ-table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Tipo</th>
                  <th style={{ textAlign: 'right' }}>Importo</th>
                </tr>
              </thead>
              <tbody>
                {economicRows.map((row) => (
                  <tr key={row.id} onClick={() => onOpenItem?.(row)}>
                    <td className="dash-econ-client" title={row.clientName}>
                      {row.clientName || '—'}
                    </td>
                    <td className="muted">{row.shortType}</td>
                    <td className="dash-econ-amount">
                      {row.amount > 0
                        ? `€ ${formatCurrency(row.amount)}${row.amountSuffix}`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* ==================== PULSANTE FLOTTANTE TOOLBOX CALCOLI ==================== */}
      <button
        type="button"
        className="dash-fab-toolbox no-print"
        onClick={() => onNavigateView?.('toolbox')}
        title="Apri Toolbox Calcoli da Cantiere"
        aria-label="Apri Toolbox Calcoli"
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          style={{ flexShrink: 0 }}
        >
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
        <span className="dash-fab-label">Toolbox Calcoli</span>
      </button>
    </div>
  );
}