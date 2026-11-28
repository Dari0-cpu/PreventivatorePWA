// frontend/src/contratti/ContrattoPrintPreview.jsx
import React from 'react';
import { formatCurrency, formatDate } from '../lib/format';
import {
  OPERAZIONI_INCLUSE_PRESET,
  PERIODICITA_VISITE,
  QUALIFICHE_RESPONSABILE,
  TIPOLOGIE_CONTRATTO,
  parseKw,
} from './contrattoModel';
import logoUrl from '../assets/logo.png';

function BlankVal({ value, width = 70 }) {
  const clean = String(value ?? '').trim();
  if (!clean) {
    return (
      <span
        style={{
          display: 'inline-block',
          minWidth: width,
          borderBottom: '1px solid #334155',
          lineHeight: 1.1,
          margin: '0 2px',
        }}
      >
        &nbsp;
      </span>
    );
  }
  return <strong>{clean}</strong>;
}

export function ContrattoPrintPreview({ contratto, issuer }) {
  const comm = contratto.committente || {};
  const ub = contratto.ubicazione || {};
  const norm = contratto.normativa || {};
  const apparecchi = Array.isArray(contratto.apparecchi) ? contratto.apparecchi : [];
  const selectedOps = Array.isArray(contratto.operazioni_incluse)
    ? contratto.operazioni_incluse
    : [];

  const companyName = issuer?.name || 'CRI.MA. IMPIANTI S.R.L.';
  const companyVat = issuer?.vat || '17953441007';
  const companyAddr = issuer?.address || 'Via Gabrio Casati 15, 00012 Guidonia Montecelio (RM)';
  const companyPhone = issuer?.phone || '+39 348 3352372';
  const companyEmail = issuer?.email || 'info.crimaimpianti@gmail.com';

  const formatCivico = (civ) => {
    const clean = String(civ || '').trim();
    if (!clean) return '';
    if (/^(s\.?\s*n\.?\s*c\.?|s\.?\s*c\.?)$/i.test(clean)) return 's.n.c.';
    if (/^(n°|n\.|num)/i.test(clean)) return clean;
    return `n° ${clean}`;
  };

  const fullCommName = [comm.cognome, comm.nome].filter(Boolean).join(' ');
  const commDisplay =
    fullCommName && comm.ragione_sociale
      ? `${comm.ragione_sociale} (Rapp. ${fullCommName})`
      : comm.ragione_sociale || fullCommName || '';

  const commSignLabel =
    fullCommName && comm.ragione_sociale
      ? `${fullCommName} — ${comm.ragione_sociale}`
      : comm.ragione_sociale || fullCommName || 'Firma del Committente / Responsabile';

  const qualificaLabel =
    QUALIFICHE_RESPONSABILE.find((q) => q.id === comm.qualifica)?.label || 'Responsabile';

  const tipoLabel =
    TIPOLOGIE_CONTRATTO.find((t) => t.id === contratto.tipologia_contratto)?.label ||
    'Manutenzione Ordinaria Programmata';

  const periodicitaLabel =
    PERIODICITA_VISITE.find((p) => p.id === contratto.periodicita)?.label || 'Annuale';

  const subAddress = [
    ub.scala ? `Sc. ${ub.scala}` : '',
    ub.piano ? `P. ${ub.piano}` : '',
    ub.interno ? `Int. ${ub.interno}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const impiantoAddr = [
    ub.indirizzo,
    formatCivico(ub.civico),
    ub.cap,
    ub.comune,
    ub.provincia ? `(${ub.provincia})` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const commAddr = [
    comm.indirizzo,
    comm.cap,
    comm.comune,
    comm.provincia ? `(${comm.provincia})` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const canoneNum = parseKw(contratto.canone_annuo);
  const activeOps = OPERAZIONI_INCLUSE_PRESET.filter((op) => selectedOps.includes(op.id));

  const renderPageFooter = (label) => (
    <div className="dico-page-footer">
      <span>
        {companyName} · P.IVA {companyVat} · Tel. {companyPhone}
      </span>
      <span>
        Contratto Manutenzione N° {contratto.contratto_number || '—'} · <strong>{label}</strong>
      </span>
    </div>
  );

  return (
    <div className="dico-doc" id="documento-contratto">
      <style>{`
        .cnt-article {
          margin-top: 9px;
          font-size: 8.5pt;
          line-height: 1.42;
          color: #1e293b;
        }
        .cnt-article h4 {
          margin: 0 0 4px;
          font-size: 8.8pt;
          text-transform: uppercase;
          letter-spacing: 0.03em;
          color: #14532d;
          border-bottom: 1px solid #e2e8f0;
          padding-bottom: 2px;
        }
        .cnt-article p {
          margin: 0 0 5px;
          text-align: justify;
        }
        .cnt-list {
          margin: 4px 0 6px;
          padding-left: 16px;
        }
        .cnt-list li {
          margin-bottom: 2px;
        }
        .cnt-price-banner {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
          border-radius: 6px;
          padding: 8px 12px;
          margin: 6px 0;
        }
        .cnt-price-value {
          font-size: 12pt;
          font-weight: 700;
          color: #14532d;
          white-space: nowrap;
        }
        @page {
          size: A4 portrait;
          margin: 12mm 10mm;
        }
      `}</style>

      {/* ==================== PAGINA 1: PARTI, OGGETTO E APPARECCHI ==================== */}
      <section className="dico-page">
        <div className="dico-min-top">
          <div className="dico-min-brand">
            <img
              src={logoUrl}
              alt="Logo"
              className="dico-min-logo"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <div>
              <div className="dico-min-company">CONTRATTO DI MANUTENZIONE PROGRAMMATA</div>
              <div className="dico-min-sub">
                {tipoLabel} · D.P.R. 74/2013 · R.R. Lazio n. 30/2020 · D.M. 37/08
              </div>
            </div>
          </div>
          <div className="dico-min-badge">
            <div>
              Contratto N° <strong>{contratto.contratto_number || '—'}</strong>
            </div>
            <div>Data: {formatDate(contratto.date) || '____/____/________'}</div>
            {contratto.source_libretto_number ? (
              <div>Rif. Libretto N° {contratto.source_libretto_number}</div>
            ) : null}
          </div>
        </div>

        {/* PARTI CONTRAENTI */}
        <h3 className="dico-quadro-title" style={{ marginTop: 10 }}>
          Tra le seguenti Parti Contraenti
        </h3>
        <div className="dico-quadro-box">
          <div style={{ marginBottom: 8 }}>
            <div style={{ fontSize: '8pt', color: '#475569', fontWeight: 700 }}>
              IMPRESA MANUTENTRICE ABILITATA (D.M. 37/08 &amp; F-Gas)
            </div>
            <div>
              <strong>{companyName}</strong> — Sede: {companyAddr} · P.IVA / C.F.{' '}
              <strong>{companyVat}</strong> · CCIAA Roma (RM) REA 1752188 · Tel. {companyPhone} ·{' '}
              {companyEmail} (di seguito denominata <em>“Impresa”</em>).
            </div>
          </div>

          <div style={{ paddingTop: 7, borderTop: '1px solid #cbd5e1' }}>
            <div style={{ fontSize: '8pt', color: '#475569', fontWeight: 700 }}>
              COMMITTENTE / RESPONSABILE DELL’IMPIANTO ({qualificaLabel.toUpperCase()})
            </div>
            <div className="dico-quadro-grid" style={{ marginTop: 3 }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <strong>Denominazione / Nominativo:</strong>{' '}
                <BlankVal value={commDisplay} width={180} />
              </div>
              <div>
                <strong>C.F. / P.IVA:</strong>{' '}
                <BlankVal value={comm.p_iva || comm.codice_fiscale} width={100} />
              </div>
              <div>
                <strong>Telefono / Email-PEC:</strong>{' '}
                <BlankVal
                  value={[comm.telefono, comm.email].filter(Boolean).join(' · ')}
                  width={120}
                />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <strong>Indirizzo sede / residenza:</strong>{' '}
                <BlankVal value={commAddr} width={200} />
              </div>
            </div>
          </div>
        </div>

        {/* UBICAZIONE IMPIANTO */}
        <h3 className="dico-quadro-title" style={{ marginTop: 10 }}>
          Art. 1 — Oggetto e Ubicazione dell’Impianto
        </h3>
        <div className="dico-quadro-box">
          <div className="dico-quadro-grid">
            <div style={{ gridColumn: '1 / -1' }}>
              <strong>Impianto sito in:</strong> <BlankVal value={impiantoAddr} width={200} />
              {subAddress ? ` (${subAddress})` : ''}
            </div>
            <div>
              <strong>Codice Catasto Impianto (Lazio):</strong>{' '}
              <BlankVal value={contratto.codice_catasto} width={90} />
            </div>
            <div>
              <strong>Rif. Libretto Impianto:</strong>{' '}
              <BlankVal value={contratto.source_libretto_number} width={60} />
            </div>
            {ub.foglio || ub.particella || ub.subalterno ? (
              <div>
                <strong>Dati Catastali:</strong> Fg. {ub.foglio || '—'} · Part.{' '}
                {ub.particella || '—'} · Sub. {ub.subalterno || '—'}
              </div>
            ) : null}
            {ub.pod || ub.pdr ? (
              <div>
                <strong>POD / PDR:</strong>{' '}
                {[ub.pod ? `POD ${ub.pod}` : '', ub.pdr ? `PDR ${ub.pdr}` : '']
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            ) : null}
            {contratto.referente_loco || contratto.telefono_loco ? (
              <div style={{ gridColumn: '1 / -1' }}>
                <strong>Referente in loco:</strong>{' '}
                {[contratto.referente_loco, contratto.telefono_loco].filter(Boolean).join(' · ')}
                {contratto.note_accesso ? ` — Accesso: ${contratto.note_accesso}` : ''}
              </div>
            ) : null}
          </div>
        </div>

        {/* ELENCO APPARECCHI COPERTI */}
        <h3 className="dico-quadro-title" style={{ marginTop: 10 }}>
          Elenco Apparecchi e Componenti Oggetto di Manutenzione ({apparecchi.length})
        </h3>
        {apparecchi.length === 0 ? (
          <div className="dico-quadro-box" style={{ color: '#64748b' }}>
            Apparecchi come risultanti dal Libretto di Impianto allegato.
          </div>
        ) : (
          <table className="dico-mat-table">
            <thead>
              <tr>
                <th style={{ width: '8%' }}>Sigla</th>
                <th style={{ width: '23%' }}>Apparecchio / Tipologia</th>
                <th style={{ width: '13%' }}>Locale</th>
                <th style={{ width: '12%' }}>Marca</th>
                <th style={{ width: '15%' }}>Modello</th>
                <th style={{ width: '14%' }}>Matricola</th>
                <th style={{ width: '15%' }}>Potenza / Gas</th>
              </tr>
            </thead>
            <tbody>
              {apparecchi.map((app, idx) => (
                <tr key={app.id}>
                  <td>
                    <strong>{app.sigla || idx + 1}</strong>
                  </td>
                  <td>{app.categoria || '—'}</td>
                  <td>{app.ubicazione_locale || '—'}</td>
                  <td>{app.fabbricante || '—'}</td>
                  <td>{app.modello || '—'}</td>
                  <td>{app.matricola || '—'}</td>
                  <td>
                    {[app.potenza_kw, app.gas_info].filter(Boolean).join(' · ') || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* ART 2 - OPERAZIONI INCLUSE */}
        <div className="cnt-article">
          <h4>Art. 2 — Prestazioni Incluse, Periodicità e Adempimenti Normativi</h4>
          <p>
            L’Impresa si impegna ad eseguire la manutenzione programmata con cadenza{' '}
            <strong>{periodicitaLabel}</strong>
            {contratto.periodo_visite ? ` (${contratto.periodo_visite})` : ''}, nel rispetto delle
            istruzioni dei costruttori, del D.P.R. 74/2013, del Regolamento Regionale Lazio n.
            30/2020 e della normativa F-Gas vigente. Il servizio comprende le seguenti attività:
          </p>
          <ul className="cnt-list">
            {activeOps.map((op) => (
              <li key={op.id}>{op.label};</li>
            ))}
            {contratto.operazioni_extra?.trim()
              ? contratto.operazioni_extra
                  .split('\n')
                  .map((line) => line.trim())
                  .filter(Boolean)
                  .map((line, i) => <li key={`extra-${i}`}>{line}</li>)
              : null}
          </ul>

          {(norm.include_rcee_tipo2 ||
            norm.include_rcee_tipo1 ||
            norm.obbligo_controllo_perdite_5t) && (
            <p style={{ marginTop: 4 }}>
              <strong>Adempimenti di legge compresi nel piano:</strong>{' '}
              {[
                norm.include_rcee_tipo2
                  ? `Controllo di Efficienza Energetica RCEE Tipo 2 (${norm.cadenza_rcee_tipo2})`
                  : '',
                norm.include_rcee_tipo1
                  ? `Controllo di Efficienza Energetica RCEE Tipo 1 (${norm.cadenza_rcee_tipo1})`
                  : '',
                norm.obbligo_controllo_perdite_5t
                  ? 'Verifica periodica fughe F-Gas obbligatoria (carica ≥ 5 tCO₂eq)'
                  : '',
              ]
                .filter(Boolean)
                .join(' · ')}
              . Gli eventuali oneri / bollini regionali per la trasmissione al catasto impianti sono{' '}
              <strong>
                {norm.oneri_bollini === 'inclusi'
                  ? 'inclusi nel canone'
                  : 'esclusi dal canone e a carico del Committente'}
              </strong>
              .
            </p>
          )}
        </div>

        {renderPageFooter('Pag. 1/2 — Parti, Apparecchi e Piano')}
      </section>

      {/* ==================== PAGINA 2: CONDIZIONI ECONOMICHE, CLAUSOLE E FIRME ==================== */}
      <section className="dico-page dico-page-break">
        <div className="dico-sub-header">
          <div>
            <strong>CONTRATTO DI MANUTENZIONE PROGRAMMATA — CONDIZIONI E FIRME</strong>
            <div className="dico-min-sub">
              Contratto N° {contratto.contratto_number || '—'} ·{' '}
              {comm.ragione_sociale || fullCommName || 'Committente'}
            </div>
          </div>
          <strong>{companyName}</strong>
        </div>

        {/* ART 3 - ESCLUSIONI E INTERVENTI EXTRA */}
        <div className="cnt-article">
          <h4>Art. 3 — Esclusioni e Interventi su Chiamata Fuori Canone</h4>
          {contratto.esclusioni?.trim() ? (
            <ul className="cnt-list">
              {contratto.esclusioni
                .split('\n')
                .map((l) => l.trim())
                .filter(Boolean)
                .map((line, i) => (
                  <li key={`excl-${i}`}>{line}</li>
                ))}
            </ul>
          ) : (
            <p>
              Eventuali interventi straordinari e forniture di ricambi non espressamente previsti
              all’Art. 2 saranno preventivati separatamente.
            </p>
          )}
          <p>
            Per chiamate di assistenza o guasti fuori dal piano ordinario, l’Impresa garantisce
            presa in carico preferenziale entro{' '}
            <strong>{contratto.sla_ore_intervento || '48 ore lavorative'}</strong>, applicando le
            tariffe agevolate riservate agli abbonati: diritto di chiamata{' '}
            <strong>{contratto.diritto_chiamata_extra || 'da concordare'}</strong>, manodopera{' '}
            <strong>{contratto.tariffa_oraria_extra || 'da concordare'}</strong>
            {contratto.sconto_ricambi_pct
              ? ` e sconto del ${contratto.sconto_ricambi_pct}% sul listino ricambi originali`
              : ''}
            .
          </p>
        </div>

        {/* ART 4 - DURATA, RINNOVO E RECESSO */}
        <div className="cnt-article">
          <h4>Art. 4 — Durata, Decorrenza, Rinnovo e Recesso</h4>
          <p>
            Il presente contratto ha durata di{' '}
            <strong>
              {contratto.durata_anni || '1'}{' '}
              {String(contratto.durata_anni) === '1' ? 'anno' : 'anni'}
            </strong>
            , con decorrenza dal{' '}
            <strong>{formatDate(contratto.data_inizio) || '____/____/________'}</strong> e scadenza
            il <strong>{formatDate(contratto.data_scadenza) || '____/____/________'}</strong>
            {contratto.prossimo_controllo
              ? ` (prima visita programmata entro il ${formatDate(contratto.prossimo_controllo)})`
              : ''}
            .{' '}
            {contratto.rinnovo_tacito ? (
              <>
                Alla scadenza il contratto si intenderà tacitamente rinnovato di anno in anno, salvo
                disdetta scritta da comunicarsi via PEC o raccomandata A/R almeno{' '}
                <strong>{contratto.giorni_disdetta || '30'} giorni</strong> prima della scadenza.
              </>
            ) : (
              <>
                Alla scadenza il contratto cesserà automaticamente senza rinnovo tacito, salvo
                nuovo accordo scritto tra le parti.
              </>
            )}
          </p>
        </div>

        {/* ART 5 - CORRISPETTIVO */}
        <div className="cnt-article">
          <h4>Art. 5 — Corrispettivo Economico e Modalità di Pagamento</h4>
          <div className="cnt-price-banner">
            <div>
              <div style={{ fontWeight: 700, color: '#0f172a' }}>
                Canone annuo di manutenzione programmata
              </div>
              <div style={{ fontSize: '8pt', color: '#475569' }}>
                {contratto.modalita_pagamento || 'Modalità di pagamento da concordare'}
                {contratto.iban_pagamento ? ` · IBAN: ${contratto.iban_pagamento}` : ''}
              </div>
            </div>
            <div className="cnt-price-value">
              {canoneNum > 0 ? (
                <>
                  € {formatCurrency(canoneNum)}{' '}
                  <span style={{ fontSize: '8.5pt', fontWeight: 500 }}>
                    {contratto.regime_iva || '+ IVA'}
                  </span>
                </>
              ) : (
                <>
                  € <BlankVal value="" width={65} />{' '}
                  <span style={{ fontSize: '8.5pt', fontWeight: 500 }}>
                    {contratto.regime_iva || '+ IVA'}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* ART 6 - OBBLIGHI, RESPONSABILITÀ, PRIVACY E FORO */}
        <div className="cnt-article">
          <h4>Art. 6 — Obblighi del Committente, Responsabilità, Privacy e Foro Competente</h4>
          <p>
            Il Committente garantisce al personale tecnico libero e sicuro accesso agli apparecchi
            nelle date concordate, la disponibilità di energia elettrica/acqua e la custodia della
            documentazione d’impianto. L’Impresa declina ogni responsabilità per danni derivanti da
            manomissioni di terzi, mancata concessione dell’accesso o uso difforme dalle istruzioni.
            I dati personali sono trattati esclusivamente per l’esecuzione del contratto e gli
            adempimenti di legge (Catasto Impianti Regione Lazio / Banca Dati F-Gas) ai sensi del
            Reg. UE 2016/679 (GDPR). Per qualsiasi controversia sarà competente in via esclusiva il
            Foro di <strong>{contratto.foro_competente || 'Tivoli (RM)'}</strong>, salvo il foro
            inderogabile del consumatore ove applicabile.
          </p>
        </div>

        {contratto.note_particolari?.trim() ? (
          <div className="dico-quadro-box" style={{ marginTop: 8 }}>
            <strong>Note e accordi particolari:</strong>
            <div style={{ whiteSpace: 'pre-wrap', marginTop: 3 }}>{contratto.note_particolari}</div>
          </div>
        ) : null}

        {/* FIRME PRINCIPALI */}
        <div className="dico-quadro-box" style={{ marginTop: 12, breakInside: 'avoid' }}>
          <div style={{ fontSize: '8.2pt', marginBottom: 14 }}>
            Letto, confermato e sottoscritto in <strong>{ub.comune || 'Guidonia Montecelio'}</strong>,
            il <strong>{formatDate(contratto.date) || '____/____/________'}</strong>.
          </div>
          <div className="dico-signatures" style={{ marginTop: 16 }}>
            <div className="dico-sign-box">
              <div>Per l’Impresa Manutentrice</div>
              <div className="dico-sign-line">{companyName} (timbro e firma)</div>
            </div>
            <div className="dico-sign-box">
              <div>Per accettazione — Il Committente</div>
              <div className="dico-sign-line">{commSignLabel}</div>
            </div>
          </div>

          {contratto.include_clausola_1341 ? (
            <div style={{ marginTop: 14, paddingTop: 8, borderTop: '1px dashed #cbd5e1' }}>
              <p style={{ margin: '0 0 12px', fontSize: '7.6pt', color: '#475569' }}>
                Ai sensi e per gli effetti degli artt. 1341 e 1342 c.c., il Committente dichiara di
                aver letto e di approvare specificamente le clausole di cui agli artt. 3 (Esclusioni
                e interventi fuori canone), 4 (Durata, rinnovo tacito e recesso) e 6 (Limitazione di
                responsabilità e Foro competente).
              </p>
              <div className="dico-signatures" style={{ marginTop: 10 }}>
                <div />
                <div className="dico-sign-box">
                  <div>Firma specifica del Committente (artt. 1341–1342 c.c.)</div>
                  <div className="dico-sign-line">{commSignLabel}</div>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {renderPageFooter('Pag. 2/2 — Condizioni Economiche e Firme')}
      </section>
    </div>
  );
}