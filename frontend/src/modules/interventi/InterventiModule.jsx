import React, { useState } from 'react';
import { useToast } from '../../core/feedback';
import { SchemaForm } from '../../core/forms';
import { SchemaPrint } from '../../core/print';
import { ModuleWorkspace } from '../../core/workspace/ModuleWorkspace';
import { formatDate } from '../../lib/format';
import {
  PRESET_INTERVENTI,
  buildWhatsappSummary,
  createEmptyChecklistItem,
  createInterventoFromContratto,
  interventoSearchText,
} from './model';
import { interventoSchema } from './schema';

/** Un modello rapido compila lavoro, checklist e verifiche; il resto resta com'è. */
export function applyPreset(doc, preset) {
  return {
    ...doc,
    ambito: preset.ambito,
    tipologia: preset.tipologia,
    titolo_intervento: preset.titolo,
    lavoro_eseguito: preset.lavoro,
    checklist_operazioni: preset.checklist
      ? preset.checklist.map((label) => createEmptyChecklistItem({ label, stato: 'eseguito' }))
      : doc.checklist_operazioni,
    ...(preset.esito ? { esito: preset.esito } : {}),
    ...(preset.regime_contratto ? { regime_contratto: preset.regime_contratto } : {}),
    ...(preset.rifiuti_gestione ? { rifiuti_gestione: preset.rifiuti_gestione } : {}),
    controlli: { ...doc.controlli, ...(preset.controlli || {}) },
    fgas: { ...doc.fgas, attivo: Boolean(preset.fgasAttivo) },
  };
}

/** Dati del contratto sul rapporto aperto: identità, orari, firme e foto restano. */
export function applyContratto(doc, contratto, voceMode) {
  const generated = createInterventoFromContratto(contratto, doc.rapporto_number, voceMode);
  return {
    ...generated,
    id: doc.id,
    created_at: doc.created_at,
    date: doc.date || generated.date,
    ora_arrivo: doc.ora_arrivo || '',
    ora_partenza: doc.ora_partenza || '',
    tecnico_nome: doc.tecnico_nome || generated.tecnico_nome,
    firma_tecnico: doc.firma_tecnico || generated.firma_tecnico,
    photos: doc.photos || [],
  };
}

const contrattoLabel = (c) =>
  c.committente?.ragione_sociale || [c.committente?.nome, c.committente?.cognome].filter(Boolean).join(' ') || 'Senza nome';

/** "Carica da Contratto o Modello Rapido". */
function QuickFill({ contratti, doc, onChange, onNotice }) {
  const [contractId, setContractId] = useState('');
  const [voceMode, setVoceMode] = useState('');
  const selected = contratti.find((c) => c.id === contractId) || null;

  return (
    <section className="section-card" style={{ marginBottom: 12 }}>
      <strong>Carica da Contratto o Modello Rapido</strong>
      {contratti.length > 0 ? (
        <div className="grid-3" style={{ alignItems: 'end', marginTop: 10 }}>
          <div className="field">
            <label className="field-label" htmlFor="int-from-cnt">
              Contratto di manutenzione
            </label>
            <select
              id="int-from-cnt"
              className="select"
              value={contractId}
              onChange={(e) => {
                setContractId(e.target.value);
                setVoceMode(contratti.find((c) => c.id === e.target.value)?.voci_servizio?.[0]?.id || '');
              }}
            >
              <option value="">— Seleziona contratto —</option>
              {contratti.map((c) => (
                <option key={c.id} value={c.id}>
                  N° {c.contratto_number || '—'} · {contrattoLabel(c)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="int-from-voce">
              Tipo visita / servizio
            </label>
            <select
              id="int-from-voce"
              className="select"
              disabled={!selected}
              value={voceMode}
              onChange={(e) => setVoceMode(e.target.value)}
            >
              {selected?.voci_servizio?.length > 0 ? (
                selected.voci_servizio.map((v, idx) => (
                  <option key={v.id} value={v.id}>
                    {String.fromCharCode(65 + idx)}) {v.titolo || `Servizio ${idx + 1}`}
                  </option>
                ))
              ) : (
                <option value="">Visita ordinaria da contratto</option>
              )}
              <option value="__extra__">Intervento Extra-Contratto (su chiamata)</option>
              <option value="__mancato_accesso__">Mancato accesso (avviso + diritto chiamata)</option>
            </select>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!selected}
            onClick={() => {
              onChange(applyContratto(doc, selected, voceMode));
              onNotice(`Dati caricati da Contratto N° ${selected.contratto_number || '—'}`);
            }}
          >
            Carica dati Contratto
          </button>
        </div>
      ) : null}
      <div className="chip-row" style={{ marginTop: 10 }}>
        {PRESET_INTERVENTI.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="chip"
            onClick={() => {
              onChange(applyPreset(doc, preset));
              onNotice(`Modello "${preset.label}" applicato`);
            }}
          >
            + {preset.label}
          </button>
        ))}
      </div>
    </section>
  );
}

function describeIntervento(item) {
  return {
    title: `Scheda N° ${item.rapporto_number || '—'}`,
    subtitle: item.committente?.nome || 'Cliente senza nome',
    meta: [
      formatDate(item.date),
      item.source_contratto_number ? `Cnt. N° ${item.source_contratto_number}` : '',
      item.titolo_intervento || 'Intervento tecnico',
      item.firma_cliente ? 'Firmato ✓' : '',
    ]
      .filter(Boolean)
      .join(' · '),
  };
}

const LABELS = {
  archive: 'Archivio Schede',
  newDoc: '+ Nuova Scheda',
  save: 'Salva Scheda',
  print: 'Stampa / PDF',
  search: 'Cerca scheda per numero, contratto, cliente, indirizzo o lavorazione…',
  empty: 'Nessuna scheda intervento in archivio.',
  saved: (saved) => `Scheda N° ${saved.rapporto_number} salvata`,
  confirmDelete: 'Eliminare definitivamente questo Rapporto di Intervento?',
  deleteTitle: 'Elimina scheda',
  formTab: 'Compila rapporto',
  signTab: '4. Firma',
  previewTab: '5. Anteprima & Stampa',
};

/** Modulo Rapporti di Intervento: archivio, compilazione e anteprima. */
export default function InterventiModule({
  state,
  contratti = [],
  issuer,
  onPrint,
  onScheduleFollowUp,
  onCreateQuote,
  onCreateFgas,
  onCreateRaee,
  isPrinting = false,
}) {
  const toast = useToast();
  const [formTab, setFormTab] = useState(null);

  const toolbar = ({ doc, notify }) => {
    const copyWhatsapp = async () => {
      const summary = buildWhatsappSummary(doc, issuer);
      try {
        await navigator.clipboard.writeText(summary);
        notify('Riepilogo WhatsApp copiato!');
      } catch {
        toast.error('Copia non riuscita: consenti l\'accesso agli appunti del browser.');
      }
    };
    // Le schede collegate partono dal rapporto salvato, così hanno id e numero
    const saveThen = (action) => async () => {
      try {
        action(await state.save());
      } catch (err) {
        notify(`Salvataggio non riuscito: ${err?.message || 'errore'}`);
      }
    };
    const button = (label, onClick) => (
      <button type="button" className="btn btn-ghost btn-sm" onClick={onClick}>
        {label}
      </button>
    );

    return (
      <>
        {button('Copia testo WhatsApp', copyWhatsapp)}
        {onScheduleFollowUp
          ? button(doc.fgas?.attivo ? 'Alert F-Gas / Follow-up in Calendario →' : 'Follow-up in Calendario →', () =>
              onScheduleFollowUp(doc),
            )
          : null}
        {onCreateQuote ? button('Crea Preventivo →', () => onCreateQuote(doc)) : null}
        {onCreateFgas ? button('Scheda F-Gas →', saveThen(onCreateFgas)) : null}
        {onCreateRaee ? button('RAEE 1c1 →', saveThen(onCreateRaee)) : null}
      </>
    );
  };

  return (
    <ModuleWorkspace
      state={state}
      labels={LABELS}
      searchText={interventoSearchText}
      describe={describeIntervento}
      onPrint={onPrint}
      isPrinting={isPrinting}
      renderToolbar={toolbar}
      renderForm={({ doc, setDoc, notify }) => (
        <>
          {formTab === null || formTab.startsWith('1.') ? (
            <QuickFill contratti={contratti} doc={doc} onChange={setDoc} onNotice={notify} />
          ) : null}
          <SchemaForm schema={interventoSchema} doc={doc} onChange={setDoc} onTabChange={setFormTab} />
        </>
      )}
      renderPreview={({ doc }) => <SchemaPrint schema={interventoSchema} doc={doc} issuer={issuer} />}
    />
  );
}
