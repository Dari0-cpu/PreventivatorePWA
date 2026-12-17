// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BottomNav } from './BottomNav';

const Icon = () => <svg />;
const icons = { dashboard: Icon, archive: Icon, wrench: Icon, calendar: Icon };

afterEach(cleanup);

describe('BottomNav', () => {
  it('mostra le voci principali e marca quella attiva con aria-current', () => {
    render(<BottomNav activeView="archive" icons={icons} onSwitch={() => {}} onMore={() => {}} />);
    expect(screen.getByRole('button', { name: 'Dashboard' }).getAttribute('aria-current')).toBeNull();
    expect(screen.getByRole('button', { name: 'Preventivi' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('button', { name: 'Rapporti' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Calendario' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Altro' })).toBeTruthy();
  });

  it("chiama onSwitch con l'id della vista e onMore su Altro", () => {
    const onSwitch = vi.fn();
    const onMore = vi.fn();
    render(<BottomNav activeView="dashboard" icons={icons} onSwitch={onSwitch} onMore={onMore} />);
    fireEvent.click(screen.getByRole('button', { name: 'Rapporti' }));
    expect(onSwitch).toHaveBeenCalledWith('interventi');
    fireEvent.click(screen.getByRole('button', { name: 'Altro' }));
    expect(onMore).toHaveBeenCalledTimes(1);
  });
});
