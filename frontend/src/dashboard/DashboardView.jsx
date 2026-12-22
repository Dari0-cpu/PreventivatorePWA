// frontend/src/dashboard/DashboardView.jsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StatusBadge } from '../core/ui/StatusBadge';
import { formatEuro } from '../core/money';
import { formatDate } from '../lib/format';
import { quoteStatus, statusDetail } from '../modules/preventivo/status';
import { formatRelativeDate } from './dashboardModel';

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
      style={{ '--ic-bg': palette.bg, '--ic-fg': palette.fg }}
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


const MAX_TASKS = 6;

const KpiCard = ({ label, value, sub, onClick }) => (
  <button type="button" className="dash-kpi-card" onClick={onClick}>
    <div className="dash-kpi-label">{label}</div>
    <div className="dash-kpi-val-row">
      <span className="dash-kpi-val">{value}</span>
    </div>
    <div className="dash-kpi-sub">{sub}</div>
  </button>
);

/** `data` da buildDashboardData, `agenda` da buildAgenda. */
export function DashboardView({ data, agenda, onOpenItem, onCreateNew, onNavigateView, onSearch }) {
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [feedFilter, setFeedFilter] = useState('all');
  const [allTasks, setAllTasks] = useState(false);
  const createMenuRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (createMenuRef.current && !createMenuRef.current.contains(e.target)) setCreateMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Feed cronologico filtrato
  const recentFeed = useMemo(() => {
    const list =
      feedFilter === 'all'
        ? data.allItems
        : feedFilter === 'normativa'
          ? data.allItems.filter((i) => i.category === 'normativa' || i.category === 'manutenzioni')
          : data.allItems.filter((i) => i.category === feedFilter);
    return list.slice(0, 10);
  }, [data.allItems, feedFilter]);

  const { kpis, resumeItem, breakdown, breakdownTotal, economicRows } = data;
  const { todayEvents, tasks } = agenda;
  const shownTasks = allTasks ? tasks : tasks.slice(0, MAX_TASKS);

  return (
    <div className="dash-root">
      {/* ==================== RICERCA + CREA NUOVO ==================== */}
      <div className="dash-top-row">
        <button type="button" className="dash-search-wrap dash-search-input" onClick={onSearch}>
          <span className="dash-search-icon" aria-hidden="true">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </span>
          Cerca cliente, indirizzo, PDR, numero documento…
        </button>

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


      {/* ==================== OGGI ==================== */}
      <div className="dash-today-grid">
        <section className="dash-card" aria-labelledby="dash-today">
          <div className="dash-card-head">
            <h3 className="dash-card-title" id="dash-today">In agenda oggi</h3>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigateView?.('calendar')}>
              Calendario
            </button>
          </div>
          {todayEvents.length === 0 ? <div className="small muted">Nessun impegno per oggi.</div> : null}
          {todayEvents.map((event) => (
            <button key={event.id} type="button" className="row-link" onClick={() => onNavigateView?.('calendar')}>
              <span className="dash-time">{event.time || 'Oggi'}</span>
              <span className="row-link-text">
                <strong>{event.title || 'Impegno'}</strong>
                <span className="small muted">{[event.client_name, event.address].filter(Boolean).join(' · ')}</span>
              </span>
            </button>
          ))}
        </section>

        <section className="dash-card" aria-labelledby="dash-tasks">
          <div className="dash-card-head">
            <h3 className="dash-card-title" id="dash-tasks">Da fare</h3>
            {tasks.length ? <span className="small muted">{tasks.length}</span> : null}
          </div>
          {tasks.length === 0 ? <div className="small muted">Niente in scadenza e nessun preventivo da sollecitare.</div> : null}
          {shownTasks.map((task) => (
            <button
              key={task.id}
              type="button"
              className="row-link"
              onClick={() => (task.item ? onOpenItem?.(task.item) : onNavigateView?.(task.view))}
            >
              <span className={`dash-dot is-${task.tone}`} aria-hidden="true" />
              <span className="row-link-text">
                <strong>{task.title}</strong>
                <span className="small muted">{task.sub}</span>
              </span>
            </button>
          ))}
          {tasks.length > MAX_TASKS ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAllTasks((v) => !v)}>
              {allTasks ? 'Mostra meno' : `Mostra tutte (${tasks.length})`}
            </button>
          ) : null}
        </section>
      </div>

      {/* ==================== RIPRENDI DA DOVE HAI LASCIATO ==================== */}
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

      {/* ==================== NUMERI ==================== */}
      <div className="dash-kpi-grid">
        <KpiCard
          label="In attesa di risposta"
          value={formatEuro(kpis.waitingTotal)}
          sub={`${kpis.waitingCount} ${kpis.waitingCount === 1 ? 'preventivo inviato' : 'preventivi inviati'}`}
          onClick={() => onNavigateView?.('archive')}
        />
        <KpiCard
          label="Accettati questo mese"
          value={formatEuro(kpis.acceptedTotal)}
          sub={`${kpis.acceptedCount} ${kpis.acceptedCount === 1 ? 'accettato' : 'accettati'} · ${kpis.monthQuotesCount} preventivi del mese`}
          onClick={() => onNavigateView?.('archive')}
        />
        <KpiCard
          label="Canoni contratti attivi"
          value={formatEuro(kpis.canoniAnnuiTotale)}
          sub={`all’anno · ${kpis.activeContrattiCount} ${kpis.activeContrattiCount === 1 ? 'contratto attivo' : 'contratti attivi'}`}
          onClick={() => onNavigateView?.('contratti')}
        />
        <KpiCard
          label="Interventi del mese"
          value={kpis.monthInterventiCount}
          sub={`${kpis.totalInterventiCount} rapporti in archivio`}
          onClick={() => onNavigateView?.('interventi')}
        />
      </div>

      {/* ==================== ATTIVITÀ RECENTI + TABELLA ECONOMICA ==================== */}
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
                    <td className="muted">
                      {row.module === 'quote' ? (
                        <StatusBadge tone={quoteStatus(row.raw).tone}>{statusDetail(row.raw)}</StatusBadge>
                      ) : (
                        row.shortType
                      )}
                    </td>
                    <td className="dash-econ-amount">
                      {row.amount > 0
                        ? `${formatEuro(row.amount)}${row.amountSuffix}`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* ==================== BARRA RIPARTIZIONE LAVORI ==================== */}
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