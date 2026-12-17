// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SyncIndicator from '../SyncIndicator';
import { FeedbackProvider, LoadingPlaceholder, useConfirm, useToast } from './index';

afterEach(() => { cleanup(); vi.useRealTimers(); });

function Harness({ onResult }) {
  const toast = useToast();
  const confirm = useConfirm();
  return (
    <>
      <button onClick={() => toast.error('Boom')}>err</button>
      <button onClick={() => toast.success('Ok')}>ok</button>
      <button onClick={async () => onResult(await confirm({ message: 'Eliminare?', confirmLabel: 'Elimina', danger: true }))}>ask</button>
    </>
  );
}
const setup = (onResult = () => {}) => render(<FeedbackProvider><Harness onResult={onResult} /></FeedbackProvider>);

describe('toast', () => {
  it('errori in role=alert, successi in role=status, e si chiudono da soli', () => {
    vi.useFakeTimers();
    setup();
    fireEvent.click(screen.getByText('err'));
    fireEvent.click(screen.getByText('ok'));
    expect(screen.getByRole('alert').textContent).toContain('Boom');
    expect(screen.getByText('Ok').closest('[role="status"]')).toBeTruthy();
    act(() => { vi.advanceTimersByTime(9000); });
    expect(screen.queryByText('Boom')).toBeNull();
  });

  it('senza provider non fa nulla e non esplode', () => {
    function Bare() { const t = useToast(); t.error('x'); return <span>fine</span>; }
    render(<Bare />);
    expect(screen.getByText('fine')).toBeTruthy();
  });
});

describe('conferma', () => {
  it('Conferma risolve true', async () => {
    const onResult = vi.fn();
    setup(onResult);
    fireEvent.click(screen.getByText('ask'));
    expect(screen.getByRole('alertdialog').textContent).toContain('Eliminare?');
    await act(async () => { fireEvent.click(screen.getByText('Elimina')); });
    expect(onResult).toHaveBeenCalledWith(true);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('Annulla, Esc e clic sullo sfondo risolvono false', async () => {
    const onResult = vi.fn();
    setup(onResult);
    for (const act1 of [
      () => fireEvent.click(screen.getByText('Annulla')),
      () => fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' }),
      () => fireEvent.click(screen.getByRole('alertdialog').parentElement),
    ]) {
      fireEvent.click(screen.getByText('ask'));
      await act(async () => { act1(); });
    }
    expect(onResult.mock.calls).toEqual([[false], [false], [false]]);
  });

  it('azione distruttiva: il focus parte su Annulla', () => {
    setup();
    fireEvent.click(screen.getByText('ask'));
    expect(document.activeElement).toBe(screen.getByText('Annulla'));
  });

  it('senza provider ripiega su window.confirm', async () => {
    const spy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    let res;
    function Bare() { const c = useConfirm(); return <button onClick={async () => { res = await c('Sicuro?'); }}>go</button>; }
    render(<Bare />);
    await act(async () => { fireEvent.click(screen.getByText('go')); });
    expect(spy).toHaveBeenCalledWith('Sicuro?');
    expect(res).toBe(true);
  });
});

describe('LoadingPlaceholder', () => {
  it('è un role=status occupato con testo per screen reader', () => {
    render(<LoadingPlaceholder />);
    const el = screen.getByRole('status');
    expect(el.getAttribute('aria-busy')).toBe('true');
    expect(el.textContent).toContain('Caricamento…');
  });
});

describe('SyncIndicator', () => {
  const cases = [
    [{ state: 'offline', pending: 0 }, 'Offline'],
    [{ state: 'syncing', pending: 0 }, 'Sincronizzo…'],
    [{ state: 'pending', pending: 3 }, '3 da sincronizzare'],
    [{ state: 'synced', pending: 0 }, 'Sincronizzato'],
  ];
  it.each(cases)('%j', (status, label) => {
    render(<SyncIndicator status={status} />);
    expect(screen.getByRole('status').textContent).toContain(label);
  });

  it('errore: pulsante riprova', () => {
    const onRetry = vi.fn();
    render(<SyncIndicator status={{ state: 'error', pending: 1 }} onRetry={onRetry} />);
    fireEvent.click(screen.getByRole('button', { name: /Errore sync/ }));
    expect(onRetry).toHaveBeenCalled();
  });
});
