// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDrafts } from '../../core/data/drafts';
import { createRepository } from '../../core/data/repository';
import { freshDb } from '../../core/data/testing/helpers';
import { useModuleDocument } from '../../core/data/useModuleDocument';
import InterventiModule from './InterventiModule';
import { createEmptyIntervento, interventoToRow, isInterventoBlank } from './model';
import { withNormalizedInterventi } from './repository';

afterEach(cleanup);

const PIXEL = 'data:image/png;base64,iVBORw0KGgo=';

/** Rapporto come lo salvava il vecchio modulo: firma e foto in base64. */
const legacy = () => ({
  id: 'int_old1',
  rapporto_number: '7',
  date: '2026-03-10',
  ora_arrivo: '09:00',
  ora_partenza: '11:00',
  committente: { nome: 'Rossi Mario', comune: 'Tivoli' },
  lavoro_eseguito: 'Sostituito flessibile',
  materiali: [{ id: 'ric_1', descrizione: 'Flessibile inox', quantita: '2', prezzo_unitario: '5' }],
  economico: { mostra_in_stampa: true, diritto_chiamata: '30', iva_percentuale: '10' },
  firma_cliente: PIXEL,
  photos: [{ id: 'wph_1', src: PIXEL, fase: 'Prima', caption: 'Guasto' }],
});

function App({ db, ...props }) {
  const repository = React.useMemo(
    () => withNormalizedInterventi(createRepository({ table: 'rapporti_intervento', db, supabase: null, numbering: { field: 'rapporto_number' } })),
    [db],
  );
  const drafts = React.useMemo(() => createDrafts({ db }), [db]);
  const state = useModuleDocument({
    moduleId: 'rapporti_intervento',
    repository,
    createEmpty: createEmptyIntervento,
    isBlank: isInterventoBlank,
    numberField: 'rapporto_number',
    drafts,
  });
  return <InterventiModule state={state} issuer={{}} onPrint={() => {}} {...props} />;
}

const preview = () => within(document.querySelector('.doc-frame'));

describe('InterventiModule', () => {
  it('riapre un rapporto vecchio con firma, foto e importi', async () => {
    const db = freshDb();
    await createRepository({ table: 'rapporti_intervento', db, supabase: null }).save(legacy());
    const onFgas = vi.fn();
    render(<App db={db} onCreateFgas={onFgas} />);
    await waitFor(() => expect(screen.getByRole('button', { name: /Archivio Schede \(1\)/ })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Archivio Schede/ }));
    fireEvent.click(screen.getByText('Rossi Mario'));
    await waitFor(() => expect(screen.getByLabelText('N° Scheda / Rapporto').value).toBe('7'));

    fireEvent.click(screen.getByRole('button', { name: /Scheda F-Gas/ }));
    await waitFor(() => expect(onFgas).toHaveBeenCalledTimes(1));
    expect(onFgas.mock.calls[0][0]).toMatchObject({ id: 'int_old1', rapporto_number: '7' });

    fireEvent.click(screen.getByRole('button', { name: /4\. Anteprima/ }));
    expect(preview().getByAltText('Firma Cliente').getAttribute('src')).toBe(PIXEL);
    expect(preview().getByAltText('Guasto').getAttribute('src')).toBe(PIXEL);
    expect(preview().getByText('Flessibile inox')).toBeTruthy();
    expect(preview().getByText('€ 44,00')).toBeTruthy();
  });

  it('un modello rapido compila la scheda e il numero arriva al salvataggio', async () => {
    const db = freshDb();
    render(<App db={db} />);
    fireEvent.click(screen.getByRole('button', { name: '+ Perdita idrica' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Oggetto breve intervento').value).toBe('Ricerca e riparazione perdita idrica'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Salva Scheda' }));
    await waitFor(() => expect(screen.getByLabelText('N° Scheda / Rapporto').value).toBe('1'));
  });

  it('scrive sul cloud le stesse colonne di prima', () => {
    expect(interventoToRow({ ...legacy(), same_ubicazione: true, esito: 'risolto' })).toEqual({
      rapporto_number: '7',
      intervention_date: '2026-03-10',
      client_name: 'Rossi Mario',
      location: 'Tivoli (RM)',
      outcome: 'risolto',
      total_amount: 44,
    });
  });
});
