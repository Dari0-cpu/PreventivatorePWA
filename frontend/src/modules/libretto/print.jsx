import React from 'react';
import { formatDate } from '../../lib/format';
import {
  QUALIFICHE_RESPONSABILE,
  TIPOLOGIE_INTERVENTO_LIBRETTO,
  computeLibrettoTotals,
  computeTco2Eq,
} from './model';
import logoUrl from '../../assets/logo.png';

function renderCheckBox(checked) {
  return (
    <span className={`dico-check-box ${checked ? 'is-checked' : ''}`}>
      {checked ? '✕' : ''}
    </span>
  );
}

/** Layout di stampa del libretto (`schema.print.layout`). */
export function LibrettoPrint({ doc: libretto, issuer }) {
  const ub = libretto.ubicazione || {};
  const srv = libretto.servizi || {};
  const resp = libretto.responsabile || {};
  const opts = libretto.cover_options || {
    include_cover: true,
    include_scheda_567: true,
    include_scheda_11_12: true,
  };
  const totals = computeLibrettoTotals(libretto);

  const companyName = issuer?.name || 'CRI.MA. IMPIANTI S.R.L.';
  const companyVat = issuer?.vat || '17953441007';
  const companyAddr = issuer?.address || 'Via Gabrio Casati 15, 00012 Guidonia (RM)';
  const companyPhone = issuer?.phone || '+39 348 3352372';
  const companyEmail = issuer?.email || 'info.crimaimpianti@gmail.com';

const formatCivico = (civ) => {
    const clean = String(civ || '').trim();
    if (!clean) return '';
    if (/^(s\.?\s*n\.?\s*c\.?|s\.?\s*c\.?)$/i.test(clean)) return 's.n.c.';
    if (/^(n°|n\.|num)/i.test(clean)) return clean;
    return `n° ${clean}`;
  };

  const formattedCivico = formatCivico(ub.civico);

  const fullAddress = [
    ub.indirizzo,
    formattedCivico,
    ub.cap,
    ub.comune,
    ub.provincia ? `(${ub.provincia})` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const subAddressParts = [
    ub.scala ? `Sc. ${ub.scala}` : '',
    ub.piano ? `P. ${ub.piano}` : '',
    ub.interno ? `Int. ${ub.interno}` : '',
  ].filter(Boolean);

  const fullResponsabile = [resp.cognome, resp.nome].filter(Boolean).join(' ');
  const responsabileDisplay = fullResponsabile || resp.ragione_sociale || '—';
  const responsabileSignLabel =
    fullResponsabile && resp.ragione_sociale
      ? `${fullResponsabile} — ${resp.ragione_sociale}`
      : fullResponsabile || resp.ragione_sociale || 'Firma del Responsabile';
  const qualificaLabel =
    QUALIFICHE_RESPONSABILE.find((q) => q.id === resp.qualifica)?.label || 'Responsabile';

  const renderPageFooter = (scheda) => (
    <div className="dico-page-footer">
      <span>
        {companyName} · P.IVA {companyVat} · Tel. {companyPhone}
      </span>
      <span>
        Libretto Impianto R.R. Lazio 30/2020 · <strong>{scheda}</strong>
      </span>
    </div>
  );

  const escapeCss = (str) =>
    String(str || '')
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"');

  const printDate = escapeCss(
    formatDate(libretto.date) || new Date().toLocaleDateString('it-IT'),
  );
  const printTitle = escapeCss(
    `Libretto Impianto N° ${libretto.libretto_number || '—'}${
      libretto.committente_nome ? ` — ${libretto.committente_nome}` : ''
    }`,
  );

  return (
    <div className="dico-doc lib-doc" id="documento-libretto">
      <style>{`
        @page {
          size: A4 portrait;
          margin: 12mm 10mm;

          @top-left {
            content: "${printDate}";
            font-family: system-ui, -apple-system, sans-serif;
            font-size: 8pt;
            color: #475569;
            vertical-align: bottom;
            padding-bottom: 3mm;
          }

          @top-center {
            content: "${printTitle}";
            font-family: system-ui, -apple-system, sans-serif;
            font-size: 8pt;
            color: #475569;
            vertical-align: bottom;
            padding-bottom: 3mm;
          }

          @bottom-right {
            content: counter(page) "/" counter(pages);
            font-family: system-ui, -apple-system, sans-serif;
            font-size: 8pt;
            color: #475569;
            vertical-align: top;
            padding-top: 3mm;
          }
        }
        ${
          opts.include_cover
            ? `
        @page :first {
          margin: 0;
          @top-left { content: none; }
          @top-center { content: none; }
          @bottom-right { content: none; }
        }
        @media print {
          .lib-cover-page {
            box-sizing: border-box;
            padding: 12mm 10mm !important;
          }
        }
        `
            : ''
        }
      `}</style>
      {/* ==================== COPERTINA BRANDIZZATA CRI.MA. ==================== */}
      {opts.include_cover ? (
        <section className="dico-page lib-cover-page">
          <div className="lib-cover-ribbon">
            <span>REGIONE LAZIO · REGOLAMENTO REGIONALE N. 30/2020</span>
            <span>N° {libretto.libretto_number || '—'}</span>
          </div>

          <div className="lib-cover-hero">
            <img
              src={logoUrl}
              alt="Logo CRI.MA. Impianti"
              className="lib-cover-logo"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <div className="lib-cover-eyebrow">
              ALLEGATO 1 — D.M. 10 FEBBRAIO 2014 &amp; D.P.R. 74/2013
            </div>
            <h1 className="lib-cover-main-title">
              LIBRETTO DI IMPIANTO
              <br />
              PER LA CLIMATIZZAZIONE
            </h1>
            <div className="lib-cover-divider" />
            <div className="lib-cover-credit">
              <span>{opts.cover_tagline || 'Fornito, redatto e certificato a cura di'}</span>
              <strong>{companyName}</strong>
            </div>
          </div>

          <div className="lib-cover-summary-card">
            <div className="lib-cover-summary-title">DATI IDENTIFICATIVI DELL’IMPIANTO</div>
            <div className="lib-cover-summary-grid">
              <div>
                <span className="lib-k">Codice Catasto Impianto</span>
                <span className="lib-v">{libretto.codice_catasto || 'Da assegnare'}</span>
              </div>
              <div>
                <span className="lib-k">Data compilazione</span>
                <span className="lib-v">{formatDate(libretto.date) || '—'}</span>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <span className="lib-k">Ubicazione impianto</span>
                <span className="lib-v">
                  {fullAddress || '—'}
                  {subAddressParts.length > 0 ? ` (${subAddressParts.join(', ')})` : ''}
                </span>
              </div>
              <div>
                <span className="lib-k">Committente / Utente</span>
                <span className="lib-v">{libretto.committente_nome || responsabileDisplay}</span>
              </div>
              <div>
                <span className="lib-k">Responsabile dell’impianto ({qualificaLabel})</span>
                <span className="lib-v">
                  {fullResponsabile && resp.ragione_sociale
  ? `${fullResponsabile} — ${resp.ragione_sociale}`
  : responsabileDisplay}
                </span>
              </div>
              <div>
                <span className="lib-k">Potenza frigorifera complessiva</span>
                <span className="lib-v">
                  {totals.totFrigoKw > 0
                    ? `${totals.totFrigoKw.toFixed(2).replace('.', ',')} kW`
                    : '—'}
                </span>
              </div>
              <div>
                <span className="lib-k">Potenza termica complessiva</span>
                <span className="lib-v">
                  {totals.totRiscKw > 0
                    ? `${totals.totRiscKw.toFixed(2).replace('.', ',')} kW`
                    : '—'}
                </span>
              </div>
            </div>
          </div>

          {opts.cover_note ? <div className="lib-cover-note">{opts.cover_note}</div> : null}

          <div className="lib-cover-footer-card">
            <div>
              <strong>{companyName}</strong>
              <div>{companyAddr}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div>P.IVA / C.F. {companyVat}</div>
              <div>
                {companyPhone} · {companyEmail}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* ==================== SCHEDA 1: SCHEDA IDENTIFICATIVA ==================== */}
      <section className={`dico-page ${opts.include_cover ? 'dico-page-break' : ''}`}>
        <div className="dico-sub-header">
          <div>
            <strong>1. SCHEDA IDENTIFICATIVA DELL’IMPIANTO</strong>
            <div className="dico-min-sub">
              Regione Lazio — Allegato 1 al Regolamento Regionale 23 dicembre 2020, n. 30
            </div>
          </div>
          <div style={{ textAlign: 'right', fontSize: '8pt' }}>
            <div>
              Cod. Catasto: <strong>{libretto.codice_catasto || '____________'}</strong>
            </div>
            <div>Data: {formatDate(libretto.date) || '—'}</div>
          </div>
        </div>

        {/* 1.1 UBICAZIONE E DATI CATASTALI */}
        <h3 className="dico-quadro-title">1.1 Ubicazione, Destinazione e Dati Catastali</h3>
        <div className="dico-quadro-box">
          <div className="dico-quadro-grid">
            <div>
              <strong>Indirizzo:</strong> {ub.indirizzo || '—'}{' '}
              {formattedCivico}
            </div>
            <div>
              <strong>Comune / Prov. / CAP:</strong>{' '}
              {[ub.comune, ub.provincia ? `(${ub.provincia})` : '', ub.cap]
                .filter(Boolean)
                .join(' ') || '—'}
            </div>
            <div>
              <strong>Scala / Piano / Interno:</strong>{' '}
              {subAddressParts.join(' · ') || '—'}
            </div>
            <div>
              <strong>Dati Catastali (Lazio):</strong> Foglio <strong>{ub.foglio || '—'}</strong> ·
              Part. <strong>{ub.particella || '—'}</strong> · Sub.{' '}
              <strong>{ub.subalterno || '—'}</strong>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <strong>Destinazione d’uso edificio:</strong> {ub.destinazione_uso || '—'}
            </div>
            <div>
              <strong>Volume lordo climatizzato:</strong>{' '}
              {ub.volume_lordo_m3 ? `${ub.volume_lordo_m3} m³` : '—'}
            </div>
            <div>
              <strong>POD (Elettrico) / PDR (Gas):</strong>{' '}
              {[ub.pod ? `POD ${ub.pod}` : '', ub.pdr ? `PDR ${ub.pdr}` : '']
                .filter(Boolean)
                .join(' · ') || '—'}
            </div>
          </div>
        </div>

        {/* 1.2 TIPOLOGIA INTERVENTO */}
        <h3 className="dico-quadro-title">1.2 Tipologia dell’intervento</h3>
        <div className="dico-quadro-box">
          <div className="dico-check-row" style={{ margin: 0 }}>
            {TIPOLOGIE_INTERVENTO_LIBRETTO.map((t) => (
              <span key={t.id} className="dico-check-item">
                {renderCheckBox(libretto.tipologia_intervento === t.id)}
                {t.label}
              </span>
            ))}
          </div>
        </div>

        {/* 1.3 - 1.5 SERVIZI E POTENZE */}
        <h3 className="dico-quadro-title">
          1.3 – 1.5 Servizi soddisfatti e Riepilogo Potenze Nominali
        </h3>
        <div className="dico-quadro-box">
          <div className="dico-check-row" style={{ marginTop: 0 }}>
            <span className="dico-check-item">
              {renderCheckBox(Boolean(srv.climatizzazione_estiva))} Climatizzazione estiva
            </span>
            <span className="dico-check-item">
              {renderCheckBox(Boolean(srv.climatizzazione_invernale))} Climatizzazione invernale
            </span>
            <span className="dico-check-item">
              {renderCheckBox(Boolean(srv.produzione_acs))} Produzione acqua calda sanitaria (ACS)
            </span>
          </div>

          <div
            className="dico-quadro-grid"
            style={{ marginTop: 8, paddingTop: 6, borderTop: '1px solid #cbd5e1' }}
          >
            <div>
              <strong>N° Gruppi Frigo / Pompe di Calore (Sez. 4.4):</strong> {totals.countFrigo}
            </div>
            <div>
              <strong>N° Unità Interne / Terminali (Sez. 7):</strong> {totals.countUnitaInterne}
            </div>
            <div>
              <strong>Potenza frigorifera utile complessiva:</strong>{' '}
              {totals.totFrigoKw > 0
                ? `${totals.totFrigoKw.toFixed(2).replace('.', ',')} kW`
                : '—'}
            </div>
            <div>
              <strong>Potenza termica utile complessiva:</strong>{' '}
              {totals.totRiscKw > 0
                ? `${totals.totRiscKw.toFixed(2).replace('.', ',')} kW`
                : '—'}
            </div>
            <div>
              <strong>Carica refrigerante totale:</strong>{' '}
              {totals.totGasKg > 0 ? `${totals.totGasKg.toFixed(3).replace('.', ',')} kg` : '—'}
            </div>
            <div>
              <strong>Fornitore di energia:</strong> {ub.fornitore_energia || '—'}
            </div>
          </div>
        </div>

        {/* 1.6 RESPONSABILE DELL'IMPIANTO */}
        <h3 className="dico-quadro-title">1.6 Responsabile dell’Impianto</h3>
        <div className="dico-quadro-box">
          <div className="dico-check-row" style={{ marginTop: 0, marginBottom: 8 }}>
            {QUALIFICHE_RESPONSABILE.map((q) => (
              <span key={q.id} className="dico-check-item">
                {renderCheckBox(resp.qualifica === q.id)}
                {q.label}
              </span>
            ))}
          </div>

          <div className="dico-quadro-grid">
            <div>
              <strong>Cognome e Nome:</strong> {fullResponsabile || '—'}
            </div>
            <div>
              <strong>Codice Fiscale:</strong> {resp.codice_fiscale || '—'}
            </div>
            <div>
              <strong>Ragione Sociale:</strong> {resp.ragione_sociale || '—'}
            </div>
            <div>
              <strong>Partita IVA:</strong> {resp.p_iva || '—'}
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <strong>Indirizzo:</strong>{' '}
              {[resp.indirizzo, resp.cap, resp.comune, resp.provincia ? `(${resp.provincia})` : '']
                .filter(Boolean)
                .join(' ') || '—'}
            </div>
            <div>
              <strong>Telefono:</strong> {resp.telefono || '—'}
            </div>
            <div>
              <strong>Email / PEC:</strong> {resp.email || '—'}
            </div>
          </div>
        </div>

        <div className="dico-signatures" style={{ marginTop: 18 }}>
          <div>
            <div>Data di compilazione</div>
            <strong>{formatDate(libretto.date) || '____/____/________'}</strong>
          </div>
          <div className="dico-sign-box">
            <div>L’Installatore / Compilatore</div>
            <div className="dico-sign-line">{companyName} (timbro e firma)</div>
          </div>
          <div className="dico-sign-box">
            <div>Il Responsabile dell’Impianto</div>
            <div className="dico-sign-line">{responsabileSignLabel}</div>
          </div>
        </div>

        {renderPageFooter('Scheda 1 — Identificativa')}
      </section>

      {/* ==================== SCHEDA 4.4: MACCHINE FRIGORIFERE / POMPE DI CALORE ==================== */}
      <section className="dico-page dico-page-break">
        <div className="dico-sub-header">
          <div>
            <strong>4. GENERATORI — SEZ. 4.4 MACCHINE FRIGORIFERE / POMPE DI CALORE</strong>
            <div className="dico-min-sub">
              Dati estratti dalle targhette tecniche degli apparecchi installati
            </div>
          </div>
          <strong>Totale unità: {(libretto.macchine_frigo || []).length}</strong>
        </div>

        {(libretto.macchine_frigo || []).length === 0 ? (
          <div className="dico-quadro-box" style={{ textAlign: 'center', color: '#64748b' }}>
            Nessuna macchina frigorifera / pompa di calore inserita. Carica le foto delle targhette
            nello Step 2 o aggiungi una macchina manualmente.
          </div>
        ) : (
          <div className="stack-sm" style={{ gap: 12 }}>
            {libretto.macchine_frigo.map((m, idx) => {
              const tco2 = computeTco2Eq(
                m.carica_refrigerante_kg,
                m.fluido_frigorigeno,
                m.gwp,
              );
              const hasAssFrigo = Boolean(String(m.potenza_assorbita_frigo_kw || '').trim());
              const hasAssRisc = Boolean(String(m.potenza_assorbita_risc_kw || '').trim());
              const assorbita =
                hasAssFrigo || hasAssRisc
                  ? `${hasAssFrigo ? `${m.potenza_assorbita_frigo_kw} kW` : '—'} / ${
                      hasAssRisc ? `${m.potenza_assorbita_risc_kw} kW` : '—'
                    }`
                  : '—';

              return (
                <div key={m.id} className="lib-machine-card">
                  <div className="lib-machine-head">
                    <strong>Gruppo Frigo / Pompa di Calore {m.sigla || `GF ${idx + 1}`}</strong>
                    <span>
                      Installazione: {formatDate(m.data_installazione) || '—'} · Anno fabbr.:{' '}
                      {m.anno_fabbricazione || '—'}
                    </span>
                  </div>
                  <table className="dico-mat-table">
                    <tbody>
                      <tr>
                        <th style={{ width: '22%' }}>Fabbricante</th>
                        <td style={{ width: '28%' }}>
                          <strong>{m.fabbricante || '—'}</strong>
                        </td>
                        <th style={{ width: '22%' }}>Modello</th>
                        <td style={{ width: '28%' }}>
                          <strong>{m.modello || '—'}</strong>
                        </td>
                      </tr>
                      <tr>
                        <th>Matricola (S/N)</th>
                        <td>{m.matricola || '—'}</td>
                        <th>Alimentazione</th>
                        <td>{m.alimentazione || '—'}</td>
                      </tr>
                      <tr>
                        <th>Tipologia ciclo</th>
                        <td colSpan={3}>
                          {m.tipologia_ciclo || 'Compressione di vapore a motore elettrico'}
                        </td>
                      </tr>
                      <tr>
                        <th>Sorgente lato esterno</th>
                        <td>{m.sorgente_esterna || 'Aria'}</td>
                        <th>Fluido lato utenze</th>
                        <td>{m.fluido_utenze || 'Aria'}</td>
                      </tr>
                      <tr>
                        <th>Potenza frigorifera nom.</th>
                        <td>
                          {m.potenza_frigorifera_kw ? `${m.potenza_frigorifera_kw} kW` : '—'}
                        </td>
                        <th>Potenza termica nom.</th>
                        <td>{m.potenza_termica_kw ? `${m.potenza_termica_kw} kW` : '—'}</td>
                      </tr>
                      <tr>
                        <th>Pot. assorbita (Raffr. / Risc.)</th>
                        <td>{assorbita || '—'}</td>
                        <th>N° circuiti frigoriferi</th>
                        <td>{m.num_circuiti || '1'}</td>
                      </tr>
                      <tr>
                        <th>Fluido frigorigeno (F-Gas)</th>
                        <td>
                          <strong>{m.fluido_frigorigeno || '—'}</strong>
                          {m.gwp ? ` (GWP ${m.gwp})` : ''}
                        </td>
                        <th>Carica / Ton. CO₂ eq.</th>
                        <td>
                          {m.carica_refrigerante_kg ? `${m.carica_refrigerante_kg} kg` : '—'}
                          {tco2 ? ` · ${tco2} tCO₂eq` : ''}
                        </td>
                      </tr>
                      {m.note ? (
                        <tr>
                          <th>Note tecniche</th>
                          <td colSpan={3}>{m.note}</td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
        )}

        {/* SEZ. 4.1 CALDAIE EVENTUALI */}
        {(libretto.caldaie || []).length > 0 ? (
          <div style={{ marginTop: 14 }}>
            <h3 className="dico-quadro-title">4.1 Gruppi Termici / Caldaie presenti</h3>
            <table className="dico-mat-table">
              <thead>
                <tr>
                  <th>Sigla</th>
                  <th>Fabbricante</th>
                  <th>Modello</th>
                  <th>Matricola</th>
                  <th>Anno</th>
                  <th>Combustibile</th>
                  <th>Potenza utile (kW)</th>
                </tr>
              </thead>
              <tbody>
                {libretto.caldaie.map((c, idx) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.sigla || `GT ${idx + 1}`}</strong>
                    </td>
                    <td>{c.fabbricante || '—'}</td>
                    <td>{c.modello || '—'}</td>
                    <td>{c.matricola || '—'}</td>
                    <td>{c.anno_fabbricazione || '—'}</td>
                    <td>{c.combustibile || '—'}</td>
                    <td>{c.potenza_termica_utile_kw || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {renderPageFooter('Scheda 4.4 — Macchine Frigorifere / PdC')}
      </section>

      {/* ==================== SCHEDE 5, 6, 7: SOTTOSISTEMI & UNITÀ INTERNE ==================== */}
      {opts.include_scheda_567 ? (
        <section className="dico-page dico-page-break">
          <div className="dico-sub-header">
            <div>
              <strong>SCHEDE 2, 5, 6 e 7 — SOTTOSISTEMI E TERMINALI DI EMISSIONE</strong>
              <div className="dico-min-sub">
                Trattamento fluido, Regolazione, Distribuzione ed Unità Interne / Split
              </div>
            </div>
            <strong>Libretto N° {libretto.libretto_number || '—'}</strong>
          </div>

          <div className="dico-quadro-box">
            <div className="stack-sm" style={{ gap: 7 }}>
              <div>
                <strong>Scheda 2 — Trattamento acqua / fluido:</strong>{' '}
                {libretto.sottosistemi?.trattamento_acqua || '—'}
              </div>
              <div>
                <strong>Scheda 5 — Sistemi di regolazione e contabilizzazione:</strong>{' '}
                {libretto.sottosistemi?.regolazione || '—'}
              </div>
              <div>
                <strong>Scheda 6 — Sistemi di distribuzione:</strong>{' '}
                {libretto.sottosistemi?.distribuzione || '—'}
              </div>
              <div>
                <strong>Scheda 7 — Sistemi di emissione:</strong>{' '}
                {libretto.sottosistemi?.emissione || '—'}
              </div>
            </div>
          </div>

          <h3 className="dico-quadro-title" style={{ marginTop: 14 }}>
            Elenco Unità Interne / Split / Terminali installati (Rif. Scheda 7)
          </h3>

          {(libretto.unita_interne || []).length === 0 ? (
            <div className="dico-quadro-box" style={{ color: '#64748b' }}>
              Nessuna unità interna separata registrata.
            </div>
          ) : (
            <table className="dico-mat-table">
              <thead>
                <tr>
                  <th style={{ width: '8%' }}>Sigla</th>
                  <th style={{ width: '16%' }}>Locale</th>
                  <th style={{ width: '16%' }}>Tipologia</th>
                  <th style={{ width: '16%' }}>Fabbricante</th>
                  <th style={{ width: '18%' }}>Modello</th>
                  <th style={{ width: '14%' }}>Matricola</th>
                  <th style={{ width: '12%' }}>Pot. F/C (kW)</th>
                </tr>
              </thead>
              <tbody>
                {libretto.unita_interne.map((u, idx) => (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.sigla || `UI ${idx + 1}`}</strong>
                    </td>
                    <td>{u.locale || '—'}</td>
                    <td>{u.tipologia || '—'}</td>
                    <td>{u.fabbricante || '—'}</td>
                    <td>{u.modello || '—'}</td>
                    <td>{u.matricola || '—'}</td>
                    <td>
                      {[u.potenza_frigo_kw, u.potenza_termica_kw].filter(Boolean).join(' / ') ||
                        '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {libretto.note_generali?.trim() ? (
            <div className="dico-quadro-box" style={{ marginTop: 14 }}>
              <strong>Note tecniche aggiuntive:</strong>
              <div style={{ whiteSpace: 'pre-wrap', marginTop: 4 }}>{libretto.note_generali}</div>
            </div>
          ) : null}

          {renderPageFooter('Schede 5–7 — Sottosistemi e Unità Interne')}
        </section>
      ) : null}

      {/* ==================== SCHEDA 8: SISTEMI DI ACCUMULO ==================== */}
      {opts.include_scheda_8 || (libretto.accumuli || []).length > 0 ? (
        <section className="dico-page dico-page-break">
          <div className="dico-sub-header">
            <div>
              <strong>8. SISTEMI DI ACCUMULO — SEZ. 8.1 ACCUMULI</strong>
              <div className="dico-min-sub">
                Bollitori acqua calda sanitaria (ACS) e serbatoi inerziali / puffer
              </div>
            </div>
            <strong>Totale accumuli: {(libretto.accumuli || []).length}</strong>
          </div>

          {(libretto.accumuli || []).length === 0 ? (
            <div className="dico-quadro-box" style={{ color: '#64748b' }}>
              Nessun accumulo separato installato (eventuale accumulo incorporato nel generatore censito in Scheda 4.4).
            </div>
          ) : (
            <table className="dico-mat-table">
              <thead>
                <tr>
                  <th style={{ width: '8%' }}>Sigla</th>
                  <th style={{ width: '14%' }}>Fabbricante</th>
                  <th style={{ width: '16%' }}>Modello</th>
                  <th style={{ width: '14%' }}>Matricola</th>
                  <th style={{ width: '10%' }}>Capacità</th>
                  <th style={{ width: '18%' }}>Utilizzo</th>
                  <th style={{ width: '10%' }}>Coibent.</th>
                  <th style={{ width: '10%' }}>Installaz.</th>
                </tr>
              </thead>
              <tbody>
                {libretto.accumuli.map((ac, idx) => (
                  <tr key={ac.id}>
                    <td>
                      <strong>{ac.sigla || `AC ${idx + 1}`}</strong>
                    </td>
                    <td>{ac.fabbricante || '—'}</td>
                    <td>{ac.modello || '—'}</td>
                    <td>{ac.matricola || '—'}</td>
                    <td>{ac.capacita_litri ? `${ac.capacita_litri} L` : '—'}</td>
                    <td>{ac.utilizzo || '—'}</td>
                    <td>{ac.coibentazione || 'Presente'}</td>
                    <td>{formatDate(ac.data_installazione) || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {renderPageFooter('Scheda 8 — Sistemi di Accumulo')}
        </section>
      ) : null}

      {/* ==================== SCHEDE 11.2 & 12: VERIFICHE E MANUTENZIONE ==================== */}
      {opts.include_scheda_11_12 ? (
        <section className="dico-page dico-page-break">
          <div className="dico-sub-header">
            <div>
              <strong>SCHEDE 11.2 e 12 — CONTROLLI EFFICIENZA ENERGETICA E MANUTENZIONI</strong>
              <div className="dico-min-sub">
                Registro verifiche periodiche, assenza perdite refrigerante (F-Gas) e manutenzione
              </div>
            </div>
            <strong>R.R. Lazio 30/2020</strong>
          </div>

          <table className="dico-mat-table">
            <thead>
              <tr>
                <th style={{ width: '12%' }}>Data</th>
                <th style={{ width: '24%' }}>Intervento / Verifica</th>
                <th style={{ width: '22%' }}>Controlli eseguiti</th>
                <th style={{ width: '22%' }}>Esito / Note</th>
                <th style={{ width: '20%' }}>Tecnico e Firma</th>
              </tr>
            </thead>
            <tbody>
              {(libretto.controlli || []).map((c) => (
                <tr key={c.id}>
                  <td>{formatDate(c.data) || '—'}</td>
                  <td>{c.tipo_intervento || '—'}</td>
                  <td>
                    <div>
                      {renderCheckBox(Boolean(c.assenza_perdite_fgas))} Assenza perdite refrigerante
                    </div>
                    <div style={{ marginTop: 2 }}>
                      {renderCheckBox(Boolean(c.pulizia_filtri))} Pulizia filtri / scambiatori
                    </div>
                    <div style={{ marginTop: 2 }}>
                      {renderCheckBox(Boolean(c.verifica_scarico_condensa))} Verifica scarico
                      condensa
                    </div>
                  </td>
                  <td>
                    <strong>{c.esito || '—'}</strong>
                    {c.note ? <div style={{ marginTop: 3 }}>{c.note}</div> : null}
                  </td>
                  <td data-sign-box>
                    <div>{c.tecnico || '—'}</div>
                    <div
                      style={{
                        marginTop: 18,
                        borderTop: '1px dashed #94a3b8',
                        fontSize: '7pt',
                        color: '#64748b',
                      }}
                    >
                      Timbro e firma
                    </div>
                  </td>
                </tr>
              ))}
              {[1, 2, 3].map((row) => (
                <tr key={`empty-${row}`} style={{ height: 48 }}>
                  <td>&nbsp;</td>
                  <td>&nbsp;</td>
                  <td>&nbsp;</td>
                  <td>&nbsp;</td>
                  <td>&nbsp;</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="dico-art8-box" style={{ marginTop: 14 }}>
            <strong>Nota normativa (Regolamento Regionale Lazio n. 30/2020):</strong> Il Libretto
            di impianto è obbligatorio per tutti gli impianti di climatizzazione invernale e/o
            estiva indipendentemente dalla potenza. Per macchine frigorifere e pompe di calore con
            potenza utile nominale superiore a 12 kW è inoltre previsto il controllo periodico di
            efficienza energetica (Rapporto di Tipo 2) secondo le cadenze regionali vigenti.
          </div>

          {renderPageFooter('Schede 11.2 / 12 — Registro Controlli')}
        </section>
      ) : null}
    </div>
  );
}