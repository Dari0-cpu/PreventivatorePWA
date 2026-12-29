// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDrafts } from '../../core/data/drafts';
import { createRepository } from '../../core/data/repository';
import { freshDb } from '../../core/data/testing/helpers';
import { useModuleDocument } from '../../core/data/useModuleDocument';
import { ContrattiModule } from './ContrattiModule';
import { FeedbackProvider } from '../../core/feedback';
import { contrattoLegacy } from './fixtures';
import { createEmptyContratto, isContrattoBlank } from './model';
import { withNormalizedContratti } from './repository';

afterEach(cleanup);

function App({ db, onSchedule = () => {}, onIntervento = () => {}, ...calendario }) {
  const repository = React.useMemo(
    () => withNormalizedContratti(createRepository({ table: 'contratti_manutenzione', db, supabase: null, numbering: { field: 'contratto_number' } })),
    [db],
  );
  const drafts = React.useMemo(() => createDrafts({ db }), [db]);
  const state = useModuleDocument({ moduleId: 'contratti_manutenzione', repository, createEmpty: createEmptyContratto, isBlank: isContrattoBlank, numberField: 'contratto_number', drafts });
  return <ContrattiModule state={state} issuer={{}} onPrint={() => {}} onSchedule={onSchedule} onCreateIntervento={onIntervento} {...calendario} />;
}

describe('ContrattiModule', () => {
  it('riapre un contratto vecchio, lo collega a calendario e intervento', async () => {
    const db = freshDb();
    const repo = createRepository({ table: 'contratti_manutenzione', db, supabase: null });
    await repo.save(contrattoLegacy());
    const onSchedule = vi.fn();
    const onIntervento = vi.fn();
    render(<App db={db} onSchedule={onSchedule} onIntervento={onIntervento} />);
    await waitFor(() => expect(screen.getByRole('button', { name: /Archivio Contratti \(1\)/ })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Archivio Contratti/ }));
    fireEvent.click(screen.getByText('Condominio Aurora'));
    await waitFor(() => expect(screen.getByLabelText('N° Contratto').value).toBe('12'));
    fireEvent.click(screen.getByRole('button', { name: /Programma in Calendario/ }));
    expect(onSchedule.mock.calls[0][0].contratto_number).toBe('12');
    fireEvent.click(screen.getByRole('button', { name: /Nuova Scheda Intervento/ }));
    await waitFor(() => expect(onIntervento).toHaveBeenCalledTimes(1));
    const [saved] = await repo.list();
    expect(saved).toMatchObject({ id: 'cnt_mf1_old1', titolo_copertina: 'CONTRATTO CONDOMINIO AURORA' });
    fireEvent.click(screen.getByRole('button', { name: /4\. Anteprima/ }));
    expect(within(document.querySelector('.doc-frame')).getAllByText(/CONTRATTO CONDOMINIO AURORA/).length).toBeGreaterThan(0);
  });

  it('calendario visite: si apre dall’archivio, si modifica, uscendo resta salvato nel contratto', async () => {
    const db = freshDb();
    const repo = createRepository({ table: 'contratti_manutenzione', db, supabase: null });
    await repo.save(contrattoLegacy());
    const onPreviewCalendario = vi.fn();
    render(
      <FeedbackProvider>
        <App db={db} onPreviewCalendario={onPreviewCalendario} onPrintCalendario={() => {}} />
      </FeedbackProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: /Archivio Contratti \(1\)/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Calendario PDF' }));
    expect(onPreviewCalendario.mock.lastCall[0]).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Committente'), { target: { value: 'Condominio Nuovo' } });
    fireEvent.click(screen.getByRole('button', { name: /← Contratto N° 12/ }));
    expect(onPreviewCalendario.mock.lastCall[0]).toBe(null); // la stampa torna al contratto
    await waitFor(async () => expect((await repo.get('cnt_mf1_old1')).calendario?.committente).toBe('Condominio Nuovo'));
    expect((await repo.get('cnt_mf1_old1')).titolo_copertina).toBe('CONTRATTO CONDOMINIO AURORA');
  });
});
