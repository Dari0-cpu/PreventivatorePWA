// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SchemaForm } from '../../core/forms';
import { getPath, validateDoc } from '../../core/forms/schema';
import { SchemaPrint } from '../../core/print';
import { schedaCompletaLegacy } from './fixtures';
import {
  buildFgasPortalClipboardText,
  calcFgasTco2,
  computeFgasDeadlineInfo,
  computeLeakCheckRule,
  createEmptyFgas,
  createEmptyFgasApparecchio,
  createFgasFromIntervento,
  createFgasFromLibretto,
  createFgasFromRaee,
  fgasToRow,
  isFgasBlank,
  saveFgasCertDefaults,
} from './model';
import { withCertDefaults } from './repository';
import { fgasSchema } from './schema';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
beforeEach(() => window.localStorage.clear());

const issuer = { name: 'CRI.MA. IMPIANTI S.R.L.', vat: '17953441007' };
const at = (day) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${day}T10:00:00`));
};

describe('modello', () => {
  it('scadenza 30 giorni: in attesa, urgente, scaduta, trasmessa', () => {
    at('2026-10-05');
    expect(computeFgasDeadlineInfo('2026-10-01')).toMatchObject({ deadlineIso: '2026-10-31', reminderIso: '2026-10-21', daysLeft: 26, status: 'pending' });
    at('2026-10-28');
    expect(computeFgasDeadlineInfo('2026-10-01').status).toBe('urgent');
    at('2026-11-05');
    expect(computeFgasDeadlineInfo('2026-10-01').status).toBe('overdue');
    expect(computeFgasDeadlineInfo('2026-10-01', true).status).toBe('done');
    expect(computeFgasDeadlineInfo('').status).toBe('neutral');
  });

  it('tCO2eq e frequenza controlli perdite', () => {
    expect(calcFgasTco2('3,5', 'R410A', '2088')).toEqual({ num: 7.308, text: '7,31' });
    expect(computeLeakCheckRule(7.3, false, false).months).toBe(12);
    expect(computeLeakCheckRule(7.3, false, true).months).toBe(24);
    expect(computeLeakCheckRule(7.3, true).required).toBe(false);
    expect(computeLeakCheckRule(60).months).toBe(6);
  });

  it('una scheda nuova non ha id né numero; data di oggi e certificati predefiniti', () => {
    at('2026-10-05');
    saveFgasCertDefaults({ certificato_impresa: 'IMP-9', patentino_tecnico: 'PR-9' });
    const s = createEmptyFgas();
    expect(s.id).toBeUndefined();
    expect(s.scheda_number).toBe('');
    expect(s).toMatchObject({ data_intervento: '2026-10-05', certificato_impresa: 'IMP-9', patentino_tecnico: 'PR-9', same_luogo: true });
    expect(isFgasBlank(s)).toBe(true);
    expect(isFgasBlank(schedaCompletaLegacy())).toBe(false);
  });

  it('crea da Libretto, da Rapporto e da RAEE senza assegnare numeri', () => {
    const fromLib = createFgasFromLibretto({ id: 'l', libretto_number: '4', committente_nome: 'X Srl', macchine_frigo: [{ fluido_frigorigeno: 'R32', carica_refrigerante_kg: '1,2' }] });
    expect(fromLib).toMatchObject({ scheda_number: '', source_libretto_number: '4', same_luogo: false });
    expect(fromLib.id).toBeUndefined();
    expect(fromLib.apparecchi[0]).toMatchObject({ gwp: '675', kg_presenti: '1,2' });

    const fromInt = createFgasFromIntervento({ id: 'i', rapporto_number: '9', date: '2026-10-01', committente: { nome: 'Luca Neri' }, fgas: { fluido: 'R410A', causale: 'Prima carica' } });
    expect(fromInt).toMatchObject({ scheda_number: '', tipo_intervento: 'installazione', source_intervento_number: '9' });
    expect(fromInt.operatore).toMatchObject({ nome: 'Luca', cognome: 'Neri' });

    const fromRaee = createFgasFromRaee({ cliente: { nome: 'Bar Sole', telefono: '1' }, items: [{ fgas_presente: true, fabbricante: 'Haier', fgas_tipo: 'R410A', fgas_kg: '0,8' }] });
    expect(fromRaee.tipo_intervento).toBe('smantellamento');
    expect(fromRaee.operatore.ragione_sociale).toBe('Bar Sole');
    expect(fromRaee.id).toBeUndefined();
  });

  it('colonne della tabella, testo per il portale', () => {
    expect(fgasToRow(schedaCompletaLegacy())).toEqual({
      scheda_number: '7',
      intervention_type: 'manutenzione_riparazione',
      intervention_date: '2026-10-01',
      deadline_date: '2026-10-31',
      operator_name: 'Gelati Srl (Bruni Anna)',
      location: 'Via Tevere n° 8 00019 Tivoli (RM)',
      transmitted: false,
      portal_code: '',
    });
    expect(() => fgasToRow({})).not.toThrow();
    const text = buildFgasPortalClipboardText(schedaCompletaLegacy());
    ['SCHEDA BANCA DATI F-GAS (N° 7)', 'Gelati Srl', 'R410A (GWP 2088)', '7,31 tCO2eq', 'FORNITO DA TERZI'].forEach((t) => expect(text).toContain(t));
  });

  it('salvando, certificati e tecnico diventano i predefiniti', async () => {
    const repo = withCertDefaults({ table: 'x', save: async (d) => d });
    await repo.save({ certificato_impresa: 'IMP-3', patentino_tecnico: 'PR-3', tecnico_nome: 'T' });
    expect(createEmptyFgas()).toMatchObject({ certificato_impresa: 'IMP-3', patentino_tecnico: 'PR-3', tecnico_nome: 'T' });
  });
});

function Harness({ initial }) {
  const [doc, setDoc] = useState(initial);
  return (
    <>
      <SchemaForm schema={fgasSchema} doc={doc} onChange={setDoc} />
      <output data-testid="doc">{JSON.stringify(doc)}</output>
    </>
  );
}
const currentDoc = () => JSON.parse(screen.getByTestId('doc').textContent);
const openTab = (name) => fireEvent.click(screen.getByRole('tab', { name }));

// Campi nati col file per il portale: le schede vecchie non li hanno
const NUOVI_PORTALE = ['venduta_da_noi', 'tecnico_cf', 'operatore.profilo', 'destinazione_uso'];

describe('schema e modulo', () => {
  it('nessun campo obbligatorio; percorsi e campi di riga coincidono col formato salvato', () => {
    expect(validateDoc(fgasSchema, createEmptyFgas())).toEqual([]);
    const saved = schedaCompletaLegacy();
    const fields = fgasSchema.sections.flatMap((s) => s.fields);
    for (const field of fields) {
      if (field.type === 'computed') continue;
      const path = field.path || field.id;
      if (NUOVI_PORTALE.includes(path)) continue;
      expect(getPath(saved, path), path).not.toBeUndefined();
    }
    const repeater = fields.find((f) => f.id === 'apparecchi');
    const rowIds = repeater.fields.filter((f) => f.type !== 'computed').map((f) => f.id);
    expect(Object.keys(createEmptyFgasApparecchio()).filter((k) => k !== 'id' && !rowIds.includes(k))).toEqual([]);
  });

  it('apre la scheda senza modificarla; cambiando il gas si aggiorna il GWP', () => {
    const legacy = schedaCompletaLegacy();
    render(<Harness initial={legacy} />);
    expect(currentDoc()).toEqual(legacy);
    openTab('2. Apparecchi & Gas');
    fireEvent.change(screen.getByLabelText('Fluido F-Gas'), { target: { value: 'R32' } });
    expect(currentDoc().apparecchi[0]).toMatchObject({ fluido_frigorigeno: 'R32', gwp: '675' });
    expect(screen.getByText(/Esente|Obbligo controllo perdite/)).toBeTruthy();
  });

  it('"trasmessa" mette la data di oggi; il sito diverso mostra i suoi campi', () => {
    at('2026-10-05');
    render(<Harness initial={createEmptyFgas()} />);
    fireEvent.click(screen.getByLabelText(/già trasmessa/));
    expect(currentDoc().data_trasmissione).toBe('2026-10-05');
    fireEvent.click(screen.getByLabelText(/già trasmessa/));
    expect(currentDoc().data_trasmissione).toBe('');
    expect(screen.queryByLabelText('Indirizzo sito installazione')).toBeNull();
    fireEvent.click(screen.getByLabelText(/coincide con l’indirizzo/));
    expect(screen.getByLabelText('Indirizzo sito installazione')).toBeTruthy();
  });
});

describe('stampa', () => {
  it('stampa tutti i dati della scheda salvata', () => {
    at('2026-10-05');
    const { container } = render(<SchemaPrint schema={fgasSchema} doc={schedaCompletaLegacy()} issuer={issuer} />);
    const text = container.textContent.replace(/\s+/g, ' ');
    [
      'Scheda comunicazione Banca Dati F-Gas',
      'N° 7',
      '01/10/2026',
      '31/10/2026',
      'IMP-1',
      'PR-2',
      '142/2026',
      'Gelati Srl (Bruni Anna)',
      '01234567890',
      'Via Tevere n° 8 00019 Tivoli (RM)',
      'Sc. A · P. 1 · Int. 2',
      'BD-777',
      'Daikin',
      'R410A (GWP 2088)',
      '3,5 kg · 7,31 tCO₂eq',
      'Gas rigenerato · Fornito da terzi',
      'Rigenerazione presso centro autorizzato',
      'Perdita rilevata e riparata',
      'Valvola di servizio',
      'Obbligo controllo perdite ogni 24 mesi',
      'Sostituito spillo.',
      'Libretto N° 4',
    ].forEach((expected) => expect(text, expected).toContain(expected));
    expect(text).not.toMatch(/undefined|null|NaN/);
  });

  it('una scheda nuova si stampa senza errori', () => {
    const { container } = render(<SchemaPrint schema={fgasSchema} doc={createEmptyFgas()} issuer={{}} />);
    expect(container.textContent).not.toMatch(/undefined|null|NaN/);
    expect(container.textContent).toContain('CRI.MA. IMPIANTI S.R.L.');
  });
});
