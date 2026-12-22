import { describe, expect, it } from 'vitest';
import { mailtoUrl, normalizePhone, telUrl, whatsappUrl } from './share';

describe('contatti', () => {
  it.each([
    ['348 3352372', '393483352372'],
    ['+39 348 3352372', '393483352372'],
    ['0039 348 3352372', '393483352372'],
    ['393483352372', '393483352372'],
    ['393 1234567', '393931234567'],
    ['06 1234567', '39061234567'],
    ['+41 79 123 45 67', '41791234567'],
    ['', ''],
    ['12', ''],
    ['n.d.', ''],
  ])('normalizza %s', (input, expected) => expect(normalizePhone(input)).toBe(expected));

  it('compone i link', () => {
    expect(whatsappUrl('', 'a b&c')).toBe('https://wa.me/?text=a%20b%26c');
    expect(telUrl('')).toBe('');
    expect(mailtoUrl('a@b.it', 'N° 1', 'x\ny')).toBe('mailto:a@b.it?subject=N%C2%B0%201&body=x%0D%0Ay');
    expect(mailtoUrl('a@b.it?bcc=x@y.z')).toBe('mailto:a@b.it%3Fbcc%3Dx@y.z');
  });
});
