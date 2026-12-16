import React from 'react';
import logoUrl from '../../assets/logo.png';
import { formatDateIt } from '../../core/forms/datetime';
import {
  CheckboxGrid,
  DocHeader,
  FieldGrid,
  NotesBlock,
  Paragraph,
  PrintDocument,
  PrintSection,
  SignatureBlock,
  resolveIssuer,
} from '../../core/print';
import {
  ESITI_CONTROLLO_PERDITE,
  TIPI_INTERVENTO_FGAS,
  calcFgasTco2,
  computeFgasDeadlineInfo,
  computeLeakCheckRule,
  getFgasLocationDisplay,
  getFgasOperatorDisplay,
} from './model';

const BLANK_DATE = '____ / ____ / ________';
const dateOrBlank = (value) => formatDateIt(value) || BLANK_DATE;

/** "3,5 kg · 7,31 tCO₂eq" ; vuoto se la quantità non c'è (resta la riga a penna). */
function quantity(a, key) {
  if (!String(a[key] ?? '').trim()) return '';
  const tco2 = calcFgasTco2(a[key], a.fluido_frigorigeno, a.gwp).text;
  return `${a[key]} kg${tco2 ? ` · ${tco2} tCO₂eq` : ''}`;
}

function Apparecchio({ a, index }) {
  const rule = computeLeakCheckRule(calcFgasTco2(a.kg_presenti, a.fluido_frigorigeno, a.gwp).num, a.ermeticamente_sigillata, a.sistema_rilevamento_perdite);
  const esito = a.esito_controllo_perdite ? ESITI_CONTROLLO_PERDITE.find((e) => e.id === a.esito_controllo_perdite)?.label || '' : '';

  return (
    <PrintSection
      keepTogether
      title={`${a.sigla || `APP ${index + 1}`} — ${a.tipologia_apparecchiatura || ''} · Cod. Univoco BD: ${a.codice_univoco_banca_dati || 'Da assegnare'}`}
    >
      <FieldGrid
        items={[
          { label: 'Fabbricante / Marca', value: a.fabbricante, width: 1 / 4 },
          { label: 'Modello', value: a.modello, width: 1 / 4 },
          { label: 'Matricola (S/N)', value: a.matricola, width: 1 / 4 },
          { label: 'Anno costruzione', value: a.anno_costruzione, width: 1 / 4 },
          { label: 'Gas fluorurato (F-Gas)', value: [a.fluido_frigorigeno, a.gwp ? `(GWP ${a.gwp})` : ''].filter(Boolean).join(' '), width: 1 / 4 },
          { label: 'Carica già presente', value: quantity(a, 'kg_presenti'), width: 1 / 4 },
          { label: 'Gas aggiunto / ricaricato', value: quantity(a, 'kg_aggiunti'), width: 1 / 4 },
          { label: 'Gas recuperato', value: quantity(a, 'kg_recuperati'), width: 1 / 4 },
          {
            label: 'Origine gas aggiunto',
            value: a.kg_aggiunti ? `${a.origine_gas_aggiunto || 'Gas vergine'}${a.fornito_da_terzi ? ' · Fornito da terzi' : ''}` : '',
            width: 1 / 2,
            hideEmpty: true,
          },
          { label: 'Destinazione gas recuperato', value: a.kg_recuperati ? a.destinazione_gas_recuperato : '', width: 1 / 2, hideEmpty: true },
          { label: 'Esito controllo perdite', value: esito, width: 1 / 2 },
          { label: 'Causa perdita', value: a.causa_perdita, width: 1 / 2, hideEmpty: true },
          { label: 'Note apparecchio', value: a.note_apparecchio, width: 1, hideEmpty: true },
        ]}
      />
      <CheckboxGrid
        columns={2}
        items={[
          { key: 'ermetica', label: 'Ermeticamente sigillata', checked: Boolean(a.ermeticamente_sigillata) },
          { key: 'leak', label: 'Sistema di rilevamento perdite presente', checked: Boolean(a.sistema_rilevamento_perdite) },
        ]}
      />
      <Paragraph small>Regime controlli perdite (Reg. UE 2024/573): {rule.label}</Paragraph>
    </PrintSection>
  );
}

/** Layout personalizzato dello schema `fgas`. */
export function FgasPrint({ doc: scheda, issuer: issuerProp }) {
  const issuer = resolveIssuer(issuerProp);
  const op = scheda.operatore || {};
  const apparecchi = Array.isArray(scheda.apparecchi) ? scheda.apparecchi : [];
  const deadline = computeFgasDeadlineInfo(scheda.data_intervento, scheda.trasmessa);
  const operator = getFgasOperatorDisplay(op);
  const sub = scheda.same_luogo
    ? ''
    : [
        scheda.luogo?.scala ? `Sc. ${scheda.luogo.scala}` : '',
        scheda.luogo?.piano ? `P. ${scheda.luogo.piano}` : '',
        scheda.luogo?.interno ? `Int. ${scheda.luogo.interno}` : '',
      ]
        .filter(Boolean)
        .join(' · ');
  const refs = [
    scheda.source_libretto_number ? `Libretto N° ${scheda.source_libretto_number}` : '',
    scheda.source_intervento_number ? `Rapporto N° ${scheda.source_intervento_number}` : '',
    scheda.codice_catasto ? `Catasto ${scheda.codice_catasto}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <PrintDocument
      compact
      className="pk-dense"
      id="documento-fgas"
      runningFooter={
        <>
          <span>
            {issuer.name} · P.IVA {issuer.vat} · Cert. F-Gas {scheda.certificato_impresa || '—'}
          </span>
          <span>Scheda Banca Dati F-Gas N° {scheda.scheda_number || '—'}</span>
        </>
      }
    >
      <DocHeader
        title="Scheda comunicazione Banca Dati F-Gas"
        subtitle="D.P.R. 16 novembre 2018, n. 146 · Regolamento (UE) 2024/573 · bancadati.fgas.it"
        number={scheda.scheda_number || '—'}
        date={scheda.data_intervento}
        issuer={issuer}
        logo={logoUrl}
      />

      <PrintSection title="Stato della comunicazione">
        <FieldGrid
          items={[
            { label: 'Stato portale F-Gas', value: deadline.label, width: 1 / 2 },
            { label: 'Scadenza 30 gg', value: dateOrBlank(deadline.deadlineIso), width: 1 / 4 },
            { label: 'N° Pratica / Cod. Banca Dati', value: scheda.numero_pratica_banca_dati, width: 1 / 4 },
          ]}
        />
      </PrintSection>

      <PrintSection title="1. Tipologia intervento, documento di riferimento e impresa certificata F-Gas">
        <CheckboxGrid
          columns={4}
          title="Tipo intervento"
          items={TIPI_INTERVENTO_FGAS.map((t) => ({ key: t.id, label: t.label, checked: scheda.tipo_intervento === t.id }))}
        />
        <FieldGrid
          items={[
            { label: 'Impresa certificata', value: `${issuer.name} (P.IVA ${issuer.vat})`, width: 1 / 2 },
            { label: 'N° Certificato Impresa F-Gas', value: scheda.certificato_impresa, width: 1 / 2 },
            { label: 'Tecnico certificato', value: scheda.tecnico_nome, width: 1 / 2 },
            { label: 'N° Patentino Persona F-Gas', value: scheda.patentino_tecnico, width: 1 / 2 },
            { label: `Documento fiscale (${scheda.documento_tipo || 'Fattura'}) N°`, value: scheda.documento_numero, width: 1 / 4 },
            { label: 'Data documento', value: dateOrBlank(scheda.documento_data), width: 1 / 4 },
            { label: 'Riferimenti interni', value: refs, width: 1 / 2 },
          ]}
        />
      </PrintSection>

      <PrintSection title="2. Operatore (proprietario / gestore) e sito di installazione">
        <FieldGrid
          items={[
            { label: 'Operatore / Ragione Sociale', value: operator, width: 1 },
            { label: 'Codice Fiscale / P.IVA', value: op.p_iva || op.codice_fiscale, width: 1 / 2 },
            { label: 'Recapiti (Tel. / Email-PEC)', value: [op.telefono, op.email].filter(Boolean).join(' · '), width: 1 / 2 },
            { label: 'Luogo di installazione', value: getFgasLocationDisplay(scheda), width: sub ? 2 / 3 : 1 },
            { label: 'Scala / Piano / Interno', value: sub, width: 1 / 3, hideEmpty: true },
          ]}
        />
      </PrintSection>

      <PrintSection title={`3. Apparecchiature, gas refrigerante e quantitativi (${apparecchi.length})`}>
        <Paragraph small>Le quantità non indicate si compilano a penna.</Paragraph>
      </PrintSection>
      {apparecchi.map((a, index) => (
        <Apparecchio key={a.id ?? index} a={a} index={index} />
      ))}

      {scheda.note_generali?.trim() ? (
        <PrintSection>
          <NotesBlock title="Note tecniche / Annotazioni Banca Dati" text={scheda.note_generali} />
        </PrintSection>
      ) : null}

      <PrintSection keepTogether>
        <FieldGrid
          items={[
            { label: 'Data trasmissione telematica', value: dateOrBlank(scheda.data_trasmissione), width: 1 / 3 },
            { label: 'Sede impresa', value: [issuer.address, issuer.email].filter(Boolean).join(' · '), width: 2 / 3 },
          ]}
        />
        <SignatureBlock
          items={[
            { key: 't', label: 'Il Tecnico Certificato F-Gas', name: `${scheda.tecnico_nome || issuer.name} (timbro e firma)` },
            { key: 'o', label: 'Per presa visione — L’Operatore dell’Apparecchiatura', name: operator || 'Firma leggibile dell’Operatore' },
          ]}
        />
        <Paragraph small>
          Avvertenza (D.P.R. 146/2018, art. 16): le imprese certificate devono comunicare per via telematica alla Banca Dati
          F-Gas le informazioni relative a installazione, controllo perdite, manutenzione, riparazione e smantellamento entro
          30 giorni dalla data dell’intervento. Il mancato rispetto dei termini comporta sanzioni amministrative da € 1.000 a
          € 15.000 (D.Lgs. 163/2019).
        </Paragraph>
      </PrintSection>
    </PrintDocument>
  );
}
