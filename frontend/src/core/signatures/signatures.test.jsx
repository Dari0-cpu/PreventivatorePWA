// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import React, { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAttachments } from '../data/attachments';
import { createFakeSupabase } from '../data/testing/fakeSupabase';
import { freshDb } from '../data/testing/helpers';
import { FeedbackProvider } from '../feedback';
import { FormServicesContext } from '../forms/services';
import { SignatureBlock } from '../print';
import { runPrint } from '../print/usePrint';
import { duplicateQuote } from '../../modules/preventivo/model';
import { describeAnchor, resolveAnchor } from './anchors';
import { contentBox, knockOutBackground } from './image';
import { createSignatureLibrary, forgetSignatures, mergeLibraries } from './library';
import { boundsOf, createMarks, snapAngle } from './marks';
import { clearMarkImages } from './render';
import SignatureStudio from './SignatureStudio';
import { SignMarks } from './SignMarks';

const png = () => new Blob(['png'], { type: 'image/png' });
const page = (html) => {
  const root = document.createElement('div');
  root.innerHTML = html;
  return root;
};

afterEach(() => {
  cleanup();
  clearMarkImages();
  vi.restoreAllMocks();
});

describe('sfondo', () => {
  it('il bianco sparisce, il tratto resta, in mezzo sfuma', () => {
    const data = knockOutBackground(new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255, 200, 200, 200, 255]), 215);
    expect(data[3]).toBe(0);
    expect(data[7]).toBe(255);
    expect(data[11]).toBeGreaterThan(0);
    expect(data[11]).toBeLessThan(255);
  });

  it('ritaglia i margini vuoti; immagine vuota -> null', () => {
    const data = new Uint8ClampedArray(4 * 4 * 4);
    data[(1 * 4 + 2) * 4 + 3] = 255;
    data[(2 * 4 + 2) * 4 + 3] = 255;
    expect(contentBox(data, 4, 4)).toEqual({ left: 2, top: 1, width: 1, height: 2 });
    expect(contentBox(new Uint8ClampedArray(16), 2, 2)).toBe(null);
  });
});

describe('punto di appoggio', () => {
  const sign = (label, name) => `<div class="dico-sign-box"><div>${label}</div><div class="dico-sign-line">${name}</div></div>`;

  it('segue il riquadro anche se prima se ne aggiungono altri o cambia il nome', () => {
    const before = page(sign('Il Tecnico', 'Rossi') + sign('Il Cliente', 'Verdi'));
    const anchor = describeAnchor(before, before.children[0], 'sign');
    const after = page(sign('Il Dichiarante', 'Neri') + sign('Il Tecnico', 'Bianchi'));
    expect(resolveAnchor(after, anchor)).toBe(after.children[1]);
  });

  it('distingue righe con lo stesso testo', () => {
    const root = page('<p>Uguale</p><p>Uguale</p>');
    expect(resolveAnchor(root, describeAnchor(root, root.children[1], 'leaf'))).toBe(root.children[1]);
  });

  it('null se nel documento non c\'è più nulla di adatto', () => {
    expect(resolveAnchor(page('<p>testo</p>'), { kind: 'sign', label: 'x', nth: 0, index: 0 })).toBe(null);
  });
});

describe('elementi', () => {
  it('con timbro e firma insieme il timbro sta sotto', () => {
    const asset = (kind) => ({ kind, image: { id: kind, path: `u/firme/${kind}.png` }, ratio: 0.4 });
    const marks = createMarks([asset('firma'), asset('timbro')], { anchor: {}, x: 0, y: 10 });
    expect(marks.map((mark) => mark.kind)).toEqual(['timbro', 'firma']);
  });

  it('ingombro con rotazione e aggancio dell\'angolo', () => {
    const box = boundsOf([{ x: 0, y: 0, w: 40, ratio: 0.5, angle: 90 }]);
    expect(box.width).toBeCloseTo(20);
    expect(box.height).toBeCloseTo(40);
    expect(snapAngle(2)).toBe(0);
    expect(snapAngle(190)).toBe(-170);
  });

  it('la copia di un preventivo non nasce firmata', () => {
    expect(duplicateQuote({ id: '1', sign_marks: [{ id: 'm' }] })).not.toHaveProperty('sign_marks');
  });
});

describe('libreria dell\'account', () => {
  const device = (supabase) => {
    const db = freshDb();
    const attachments = createAttachments({ db, supabase });
    return { db, attachments, library: createSignatureLibrary({ db, supabase, attachments }) };
  };

  it('caricata su un dispositivo, si trova sull\'altro; eliminata, sparisce da entrambi', async () => {
    const supabase = createFakeSupabase({ userId: 'crima' });
    const pc = device(supabase);
    const phone = device(supabase);
    const item = await pc.library.add({ kind: 'timbro', name: 'Timbro', blob: png(), ratio: 0.3 });
    expect(item.image.path).toMatch(/^crima\/firme\/.+\.png$/);
    expect((await pc.library.sync()).synced).toBe(true);

    const seen = await phone.library.sync();
    expect(seen.items.map((i) => i.name)).toEqual(['Timbro']);
    expect(await phone.attachments.getBlob(seen.items[0].image)).toBeTruthy();

    await phone.library.remove(item.id);
    await phone.library.sync();
    expect((await pc.library.sync()).items).toEqual([]);
    // i documenti già timbrati trovano ancora l'immagine
    expect(await pc.attachments.getBlob(item.image)).toBeTruthy();
  });

  it('offline resta sul dispositivo e non sovrascrive l\'elenco online', async () => {
    const supabase = createFakeSupabase({ userId: 'crima' });
    const pc = device(supabase);
    const phone = device(supabase);
    await pc.library.add({ kind: 'timbro', name: 'A', blob: png(), ratio: 1 });
    await pc.library.sync();

    supabase.__state.offline = true;
    await phone.library.add({ kind: 'firma', name: 'B', blob: png(), ratio: 1 });
    expect(await phone.library.sync()).toMatchObject({ synced: false, items: [{ name: 'B' }] });
    supabase.__state.offline = false;
    expect((await phone.library.sync()).items.map((i) => i.name).sort()).toEqual(['A', 'B']);
  });

  it('un altro account sullo stesso dispositivo non vede né apre nulla', async () => {
    const db = freshDb();
    const mine = createFakeSupabase({ userId: 'crima' });
    const attachments = createAttachments({ db, supabase: mine });
    const item = await createSignatureLibrary({ db, supabase: mine, attachments }).add({ kind: 'firma', name: 'F', blob: png(), ratio: 1 });

    const other = createFakeSupabase({ userId: 'altro' });
    const theirs = createAttachments({ db, supabase: other });
    expect(await createSignatureLibrary({ db, supabase: other, attachments: theirs }).list()).toEqual([]);
    expect(await theirs.getBlob(item.image)).toBe(null);
    expect(await attachments.getBlob(item.image)).toBeTruthy();
  });

  it('all\'uscita si cancella dal dispositivo solo ciò che è già al sicuro online', async () => {
    const { db, library } = device(createFakeSupabase({ userId: 'crima' }));
    await library.add({ kind: 'firma', name: 'F', blob: png(), ratio: 1 });
    await forgetSignatures(db);
    expect(await db.table('attachments').count()).toBe(1); // non ancora caricata

    await library.sync();
    await forgetSignatures(db);
    expect(await db.table('attachments').count()).toBe(0);
    expect(await library.list()).toEqual([]);
    expect((await library.sync()).items).toHaveLength(1);
  });

  it('unione: un eliminato non ritorna', () => {
    const merged = mergeLibraries({ items: [{ id: 'a', created_at: '1' }], removed: [] }, { items: [], removed: ['a'] });
    expect(merged).toEqual({ items: [], removed: ['a'] });
  });
});

describe('scheda Firma', () => {
  const image = { id: 'img-1', path: 'u/firme/img-1.png', caption: '' };
  const stamp = { id: 'a1', kind: 'timbro', name: 'Timbro', image, ratio: 0.3 };
  const library = { list: async () => [stamp], sync: async () => ({ items: [stamp], synced: true }) };
  const attachments = { getBlob: async () => null, getObjectUrl: async () => null };
  const preview = ({ doc }) => (
    <SignMarks doc={doc}>
      <div>
        <SignatureBlock items={[{ key: 'i', label: 'Per l’impresa' }]} />
      </div>
    </SignMarks>
  );
  let current;

  function Harness() {
    const [doc, setDoc] = useState({ id: 'd1' });
    current = doc;
    return (
      <FormServicesContext.Provider value={{ getAttachments: () => attachments }}>
        <FeedbackProvider>
          <SignatureStudio doc={doc} setDoc={setDoc} renderPreview={preview} library={library} />
        </FeedbackProvider>
      </FormServicesContext.Provider>
    );
  }

  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, right: 200, bottom: 80, width: 200, height: 80,
    });
  });

  it('scegli, clicca, annulla', async () => {
    render(<Harness />);
    const sheet = screen.getByRole('application');
    const pick = await screen.findByRole('button', { name: 'Timbro' });

    fireEvent.click(sheet, { clientX: 100, clientY: 40 });
    expect(current.sign_marks).toBeUndefined(); // senza aver scelto nulla non timbra

    fireEvent.click(pick);
    fireEvent.click(sheet, { clientX: 100, clientY: 40 });
    expect(current.sign_marks).toHaveLength(1);
    expect(current.sign_marks[0]).toMatchObject({ kind: 'timbro', image, anchor: { kind: 'sign', label: 'Per l’impresa' } });
    expect(sheet.querySelector('.pk-signature .sm-node.is-selected')).toBeTruthy();

    fireEvent.keyDown(sheet, { key: 'Delete' });
    expect(current.sign_marks).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));
    expect(current.sign_marks).toHaveLength(1);

    fireEvent.click(sheet, { clientX: 100, clientY: 40 });
    expect(current.sign_marks).toHaveLength(1); // un clic, un timbro
  });

  it('se l\'immagine non si trova, non si stampa un documento senza firma', async () => {
    const doc = { sign_marks: createMarks([stamp], { anchor: { kind: 'sign', label: 'Per l’impresa', nth: 0, index: 0 }, x: 0, y: 5 }) };
    const { container } = render(
      <FormServicesContext.Provider value={{ getAttachments: () => attachments }}>
        <div className="print-area">{preview({ doc })}</div>
      </FormServicesContext.Provider>,
    );
    await waitFor(() => expect(container.querySelector('.sm-node').dataset.state).toBe('missing'));
    const printFn = vi.fn();
    let result;
    await act(async () => {
      result = await runPrint({ fileName: 'x', printFn });
    });
    expect(result.ok).toBe(false);
    expect(printFn).not.toHaveBeenCalled();
  });
});
