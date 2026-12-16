// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DataBoundary } from './DataBoundary';

afterEach(cleanup);

describe('DataBoundary', () => {
  it('mostra l\'app solo quando l\'archivio locale è pronto', async () => {
    let finish;
    const init = vi.fn(() => new Promise((resolve) => { finish = resolve; }));
    render(<DataBoundary init={init}><p>App</p></DataBoundary>);
    expect(screen.getByText('Preparazione dati…')).toBeTruthy();
    expect(screen.queryByText('App')).toBeNull();
    finish();
    await screen.findByText('App');
    expect(init).toHaveBeenCalledTimes(1);
  });

  it('se l\'archivio non si apre mostra l\'errore e permette di riprovare', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const init = vi.fn().mockRejectedValueOnce(new Error('QuotaExceeded')).mockResolvedValueOnce(undefined);
    render(<DataBoundary init={init}><p>App</p></DataBoundary>);
    await screen.findByText('Archivio locale non disponibile');
    expect(screen.getByRole('alert').textContent).toContain('QuotaExceeded');
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    await waitFor(() => expect(screen.getByText('App')).toBeTruthy());
    expect(init).toHaveBeenCalledTimes(2);
  });
});
