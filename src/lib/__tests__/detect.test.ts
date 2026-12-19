import { describe, expect, it } from 'vitest';
import { detectText } from '../detect';

describe('detectText', () => {
  it('recognises links with or without a scheme', () => {
    expect(detectText('https://en.wikipedia.org/wiki/Kintsugi')).toEqual({ type: 'link', url: 'https://en.wikipedia.org/wiki/Kintsugi' });
    expect(detectText('example.com/path')).toEqual({ type: 'link', url: 'https://example.com/path' });
  });
  it('treats image URLs as images', () => {
    expect(detectText('https://site.example/a/photo.JPG')?.type).toBe('image');
  });
  it('recognises quotes in quotation marks, with attribution', () => {
    expect(detectText('“Less, but better.” — Dieter Rams')).toEqual({ type: 'quote', text: 'Less, but better.', source: 'Dieter Rams' });
    expect(detectText('"Stay hungry."')).toEqual({ type: 'quote', text: 'Stay hungry.', source: '' });
  });
  it('recognises unquoted text with an attribution line', () => {
    expect(detectText('Adopt the pace of nature.\n— Emerson')).toEqual({ type: 'quote', text: 'Adopt the pace of nature.', source: 'Emerson' });
  });
  it('falls back to a note', () => {
    expect(detectText('Buy basil and mint')?.type).toBe('note');
    expect(detectText('# List\n- one\n- two')?.type).toBe('note');
    expect(detectText('   ')).toBeNull();
  });
});
