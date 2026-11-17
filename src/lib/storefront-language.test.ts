// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const script = readFileSync('public/storefront-language.js', 'utf8');
type LanguageAdapter = { start: () => void; current: () => string };
function adapter(): LanguageAdapter {
  window.eval(script);
  return (window as unknown as { CaptainMarineLanguage: LanguageAdapter }).CaptainMarineLanguage;
}
describe('storefront language rules', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
  });
  it('defaults to English for a new visitor', () => {
    const locale = adapter();
    locale.start();
    expect(locale.current()).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
  });
  it('restores UAE Arabic with right-to-left direction', () => {
    localStorage.setItem('captain-marine-language', 'ar-AE');
    const locale = adapter();
    locale.start();
    expect(locale.current()).toBe('ar-AE');
    expect(document.documentElement.lang).toBe('ar-AE');
    expect(document.documentElement.dir).toBe('rtl');
  });
  it('does not enable a third language from browser storage', () => {
    localStorage.setItem('captain-marine-language', 'fr');
    expect(adapter().current()).toBe('en');
  });
});