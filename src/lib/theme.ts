import { effect, signal } from '@preact/signals';

export type ThemePref = 'system' | 'light' | 'dark';

const KEY = 'mr-theme';
const media = window.matchMedia('(prefers-color-scheme: dark)');

export const themePref = signal<ThemePref>((localStorage.getItem(KEY) as ThemePref | null) ?? 'system');
export const systemDark = signal(media.matches);

media.addEventListener('change', (e) => {
  systemDark.value = e.matches;
});

effect(() => {
  const pref = themePref.value;
  const dark = pref === 'dark' || (pref === 'system' && systemDark.value);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  if (pref === 'system') localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, pref);
});
