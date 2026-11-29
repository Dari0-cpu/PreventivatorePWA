// frontend/src/fgas/FgasPrintPreview.jsx
import React from 'react';
import { formatDate } from '../lib/format';
import {
  ESITI_CONTROLLO_PERDITE,
  TIPI_INTERVENTO_FGAS,
  calcFgasTco2,
  computeFgasDeadlineInfo,
  computeLeakCheckRule,
  getFgasLocationDisplay,
  getFgasOperatorDisplay,
} from './fgasModel';
import logoUrl from '../assets/logo.png';

function Box({ checked }) {
  return (
    <span className={`dico-check-box ${checked ? 'is-checked' : ''}`}>
      {checked ? '✕' : ''}
    </span>
  );
}

function BlankVal({ value, unit = '', width = 62 }) {
  const clean = String(value ?? '').trim();
  if (!clean) {
    return (
      <span className="fg-val-wrap">
        <span className="fg-blank" style={{ minWidth: width }}>
          &nbsp;
        </span>
        {unit ? <span className="fg-unit">{unit}</span> : null}
      </span>
    );
  }
  return (
    <span className="fg-val-wrap">
      <strong>{clean}</strong>
      {unit ? <span className="fg-unit">{unit}</span> : null}
    </span>
  );
}

export function FgasPrintPreview({ scheda, issuer }) {
  const op = scheda.operatore || {};
  const apparecchi = Array.isArray(scheda.apparecchi) ? scheda.apparecchi : [];
  const deadline = computeFgasDeadlineInfo(scheda.data_intervento, scheda.trasmessa);

  const companyName = issuer?.name || 'CRI.MA. IMPIANTI S.R.L.';
  const companyVat = issuer?.vat || '17953441007';
  const companyAddr = issuer?.address || 'Via Gabrio Casati 15, 00012 Guidonia Montecelio (RM)';
  const companyPhone = issuer?.phone || '+39 348 3352372';
  const companyEmail = issuer?.email || 'info.crimaimpianti@gmail.com';

  const opDisplay = getFgasOperatorDisplay(op);
  const locationDisplay = getFgasLocationDisplay(scheda);
  const subLoc = !scheda.same_luogo
    ? [
        scheda.luogo?.scala ? `Sc. ${scheda.luogo.scala}` : '',
        scheda.luogo?.piano ? `P. ${scheda.luogo.piano}` : '',
        scheda.luogo?.interno ? `Int. ${scheda.luogo.interno}` : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  const renderPageFooter = (label) => (
    <div className="dico-page-footer">
      <span>
        {companyName} · P.IVA {companyVat} · Cert. F-Gas {scheda.certificato_impresa || '—'}
      </span>
      <span>
        Scheda Banca Dati F-Gas N° {scheda.scheda_number || '—'} · <strong>{label}</strong>
      </span>
    </div>
  );

  return (
    <div className="dico-doc fg-doc" id="documento-fgas">
      <style>{`
        .fg-blank {
          display: inline-block;
          border-bottom: 1px solid #334155;
          line-height: 1.1;
          vertical-align: baseline;
          margin: 0 2px;
        }
        .fg-val-wrap {
          white-space: nowrap;
        }
        .fg-unit {
          font-size: 7.8pt;
          color: #475569;
          margin-left: 2px;
        }
        .fg-status-bar {
          margin-top: 8px;
          padding: 6px 10px;
          border-radius: 5px;
          font-size: 8.2pt;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          border: 1px solid #cbd5e1;
          background: #f8fafc;
        }
        .fg-status-bar.is-done {
          background: #f0fdf4;
          border-color: #86efac;
          color: #14532d;
        }
        .fg-status-bar.is-urgent,
        .fg-status-bar.is-overdue {
          background: #fef2f2;
          border-color: #fca5a5;
          color: #991b1b;
        }
        .fg-status-bar.is-pending {
          background: #fffbeb;
          border-color: #fde68a;
          color: #92400e;
        }
        .fg-rule-note {
          margin-top: 4px;
          font-size: 7.6pt;
          color: #334155;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 4px;
          padding: 4px 7px;
        }
        .fg-doc .dico-mat-table th,
        .fg-doc .dico-mat-table td {
          padding: 4.5px 7px;
          font-size: 8.1pt;
        }
        @page {
          size: A4 portrait;
          margin: 11mm 10mm;
        }
      `}</style>

      <section className="dico-page">
        {/* TESTATA */}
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
              <div className="dico-min-company">SCHEDA COMUNICAZIONE BANCA DATI F-GAS</div>
              <div className="dico-min-sub">
                D.P.R. 16 novembre 2018, n. 146 · Regolamento (UE) 2024/573 · Portale{' '}
                <strong>bancadati.fgas.it</strong>
              </div>
            </div>
          </div>

          <div className="dico-min-badge">
            <div>
              Scheda N° <strong>{scheda.scheda_number || '—'}</strong>
            </div>
            <div>
              Data interv.:{' '}
              <strong>{formatDate(scheda.data_intervento) || '____/____/________'}</strong>
            </div>
            <div>
              Scadenza 30 gg:{' '}
              <strong>{formatDate(deadline.deadlineIso) || '____/____/________'}</strong>
            </div>
          </div>
        </div>

        {/* STATO TRASMISSIONE */}
        <div className={`fg-status-bar is-${deadline.status}`}>
          <span>
            <strong>Stato comunicazione portale F-Gas:</strong> {deadline.label}
          </span>
          <span>
            N° Pratica / Cod. Banca Dati:{' '}
            <BlankVal value={scheda.numero_pratica_banca_dati} width={90} />
          </span>
        </div>

        {/* 1. TIPO INTERVENTO, DOCUMENTO FISCALE E IMPRESA CERTIFICATA */}
        <h3 className="dico-quadro-title" style={{ marginTop: 9 }}>
          1. Tipologia Intervento, Documento di Riferimento e Impresa Certificata F-Gas
        </h3>
        <div className="dico-quadro-box">
          <div className="dico-check-row" style={{ margin: '0 0 7px' }}>
            <strong>Tipo intervento:</strong>
            {TIPI_INTERVENTO_FGAS.map((t) => (
              <span key={t.id} className="dico-check-item">
                <Box checked={scheda.tipo_intervento === t.id} /> {t.label}
              </span>
            ))}
          </div>

          <div className="dico-quadro-grid">
            <div>
              <strong>Impresa certificata:</strong> <strong>{companyName}</strong> (P.IVA{' '}
              {companyVat})
            </div>
            <div>
              <strong>N° Certificato Impresa F-Gas:</strong>{' '}
              <BlankVal value={scheda.certificato_impresa} width={95} />
            </div>
            <div>
              <strong>Tecnico certificato:</strong>{' '}
              <BlankVal value={scheda.tecnico_nome} width={110} />
            </div>
            <div>
              <strong>N° Patentino Persona F-Gas:</strong>{' '}
              <BlankVal value={scheda.patentino_tecnico} width={95} />
            </div>
            <div>
              <strong>Documento fiscale ({scheda.documento_tipo || 'Fattura'}):</strong> N°{' '}
              <BlankVal value={scheda.documento_numero} width={58} /> del{' '}
              {scheda.documento_data ? (
                <strong>{formatDate(scheda.documento_data)}</strong>
              ) : (
                <span>____/____/________</span>
              )}
            </div>
            <div>
              <strong>Riferimenti interni:</strong>{' '}
              {[
                scheda.source_libretto_number ? `Libretto N° ${scheda.source_libretto_number}` : '',
                scheda.source_intervento_number
                  ? `Rapporto N° ${scheda.source_intervento_number}`
                  : '',
                scheda.codice_catasto ? `Catasto ${scheda.codice_catasto}` : '',
              ]
                .filter(Boolean)
                .join(' · ') || '—'}
            </div>
          </div>
        </div>

        {/* 2. OPERATORE E LUOGO INSTALLAZIONE */}
        <h3 className="dico-quadro-title" style={{ marginTop: 9 }}>
          2. Dati Operatore (Proprietario / Gestore) e Sito di Installazione
        </h3>
        <div className="dico-quadro-box">
          <div className="dico-quadro-grid">
            <div style={{ gridColumn: '1 / -1' }}>
              <strong>Operatore / Ragione Sociale:</strong> <BlankVal value={opDisplay} width={200} />
            </div>
            <div>
              <strong>Codice Fiscale / P.IVA:</strong>{' '}
              <BlankVal value={op.p_iva || op.codice_fiscale} width={105} />
            </div>
            <div>
              <strong>Recapiti (Tel. / Email-PEC):</strong>{' '}
              <BlankVal value={[op.telefono, op.email].filter(Boolean).join(' · ')} width={120} />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <strong>Luogo di installazione impianto:</strong>{' '}
              <BlankVal value={locationDisplay} width={210} />
              {subLoc ? ` (${subLoc})` : ''}
            </div>
          </div>
        </div>

        {/* 3. APPARECCHIATURE E MOVIMENTAZIONE GAS */}
        <h3 className="dico-quadro-title" style={{ marginTop: 9 }}>
          3. Apparecchiature, Gas Refrigerante e Quantitativi ({apparecchi.length})
        </h3>
        <div className="stack-sm" style={{ gap: 10 }}>
          {apparecchi.map((a, idx) => {
            const tco2Pres = calcFgasTco2(a.kg_presenti, a.fluido_frigorigeno, a.gwp);
            const tco2Add = calcFgasTco2(a.kg_aggiunti, a.fluido_frigorigeno, a.gwp);
            const tco2Rec = calcFgasTco2(a.kg_recuperati, a.fluido_frigorigeno, a.gwp);
            const rule = computeLeakCheckRule(
              tco2Pres.num,
              a.ermeticamente_sigillata,
              a.sistema_rilevamento_perdite,
            );
            const esitoLabel =
              ESITI_CONTROLLO_PERDITE.find((e) => e.id === a.esito_controllo_perdite)?.label || '';

            return (
              <div key={a.id} className="lib-machine-card" style={{ breakInside: 'avoid' }}>
                <div className="lib-machine-head">
                  <strong>
                    {a.sigla || `APP ${idx + 1}`} — {a.tipologia_apparecchiatura}
                  </strong>
                  <span>
                    Cod. Univoco BD: {a.codice_univoco_banca_dati || 'Da assegnare'}
                  </span>
                </div>

                <table className="dico-mat-table">
                  <tbody>
                    <tr>
                      <th style={{ width: '23%' }}>Fabbricante / Marca</th>
                      <td style={{ width: '27%' }}>
                        <BlankVal value={a.fabbricante} width={85} />
                      </td>
                      <th style={{ width: '23%' }}>Modello</th>
                      <td style={{ width: '27%' }}>
                        <BlankVal value={a.modello} width={85} />
                      </td>
                    </tr>
                    <tr>
                      <th>Matricola (S/N)</th>
                      <td>
                        <BlankVal value={a.matricola} width={85} />
                      </td>
                      <th>Anno costruzione</th>
                      <td>
                        <BlankVal value={a.anno_costruzione} width={45} />
                      </td>
                    </tr>
                    <tr>
                      <th>Ermeticamente sigillata</th>
                      <td>
                        <span className="dico-check-item" style={{ marginRight: 10 }}>
                          <Box checked={Boolean(a.ermeticamente_sigillata)} /> Sì
                        </span>
                        <span className="dico-check-item">
                          <Box checked={!a.ermeticamente_sigillata} /> No
                        </span>
                      </td>
                      <th>Sistema rilev. perdite</th>
                      <td>
                        <span className="dico-check-item" style={{ marginRight: 10 }}>
                          <Box checked={Boolean(a.sistema_rilevamento_perdite)} /> Presente
                        </span>
                        <span className="dico-check-item">
                          <Box checked={!a.sistema_rilevamento_perdite} /> Assente
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <th>Gas fluorurato (F-Gas)</th>
                      <td>
                        <strong>{a.fluido_frigorigeno || '____'}</strong>
                        {a.gwp ? ` (GWP ${a.gwp})` : ''}
                      </td>
                      <th>Carica già presente</th>
                      <td>
                        <BlankVal value={a.kg_presenti} unit="kg" width={42} />
                        {tco2Pres.text ? ` · ${tco2Pres.text} tCO₂eq` : ''}
                      </td>
                    </tr>
                    <tr>
                      <th>Gas aggiunto / ricaricato</th>
                      <td>
                        <BlankVal value={a.kg_aggiunti} unit="kg" width={42} />
                        {tco2Add.text ? ` (${tco2Add.text} tCO₂eq)` : ''}
                        {a.kg_aggiunti ? (
                          <div style={{ fontSize: '7.4pt', color: '#475569' }}>
                            {a.origine_gas_aggiunto || 'Gas vergine'}
                            {a.fornito_da_terzi ? ' · Fornito da terzi/operatore' : ''}
                          </div>
                        ) : null}
                      </td>
                      <th>Gas recuperato</th>
                      <td>
                        <BlankVal value={a.kg_recuperati} unit="kg" width={42} />
                        {tco2Rec.text ? ` (${tco2Rec.text} tCO₂eq)` : ''}
                        {a.kg_recuperati ? (
                          <div style={{ fontSize: '7.4pt', color: '#475569' }}>
                            {a.destinazione_gas_recuperato || '—'}
                          </div>
                        ) : null}
                      </td>
                    </tr>
                    <tr>
                      <th>Esito controllo perdite</th>
                      <td colSpan={3}>
                        <BlankVal value={esitoLabel} width={150} />
                        {a.causa_perdita ? ` — Causa: ${a.causa_perdita}` : ''}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <div className="fg-rule-note">
                  <strong>Regime controlli perdite (Reg. UE 2024/573):</strong> {rule.label}
                </div>
              </div>
            );
          })}
        </div>

        {scheda.note_generali?.trim() ? (
          <div className="dico-quadro-box" style={{ marginTop: 9 }}>
            <strong>Note tecniche / Annotazioni Banca Dati:</strong>
            <div style={{ whiteSpace: 'pre-wrap', marginTop: 3 }}>{scheda.note_generali}</div>
          </div>
        ) : null}

        {/* FIRME & NOTA LEGALE */}
        <div className="dico-quadro-box" style={{ marginTop: 10, breakInside: 'avoid' }}>
          <div className="dico-quadro-grid" style={{ marginBottom: 10 }}>
            <div>
              <strong>Data trasmissione telematica:</strong>{' '}
              {scheda.data_trasmissione ? (
                <strong>{formatDate(scheda.data_trasmissione)}</strong>
              ) : (
                <span>____ / ____ / ________</span>
              )}
            </div>
            <div>
              <strong>Sede impresa:</strong> {companyAddr} · {companyEmail}
            </div>
          </div>

          <div className="dico-signatures" style={{ marginTop: 14 }}>
            <div className="dico-sign-box">
              <div>Il Tecnico Certificato F-Gas</div>
              <div className="dico-sign-line">
                {scheda.tecnico_nome || companyName} (timbro e firma)
              </div>
            </div>
            <div className="dico-sign-box">
              <div>Per presa visione — L’Operatore dell’Apparecchiatura</div>
              <div className="dico-sign-line">{opDisplay || 'Firma leggibile dell’Operatore'}</div>
            </div>
          </div>
        </div>

        <div className="dico-art8-box" style={{ marginTop: 8 }}>
          <strong>Avvertenza normativa (D.P.R. 146/2018, art. 16):</strong> Le imprese certificate
          devono comunicare per via telematica alla Banca Dati F-Gas le informazioni relative a
          installazione, controllo perdite, manutenzione, riparazione e smantellamento entro{' '}
          <strong>30 giorni</strong> dalla data dell’intervento. Il mancato rispetto dei termini
          comporta sanzioni amministrative da € 1.000 a € 15.000 (D.Lgs. 163/2019).
        </div>

        {renderPageFooter('Scheda Banca Dati F-Gas')}
      </section>
    </div>
  );
}