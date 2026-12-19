import { signal } from '@preact/signals';

/** Which full-screen layer is open. Only one at a time keeps focus handling simple. */
export const saveOpen = signal(false);
export const shortcutsOpen = signal(false);
export const readerId = signal<string | null>(null);
export const focusId = signal<string | null>(null);
/** Set while files are dragged over the window. */
export const dragging = signal(false);
