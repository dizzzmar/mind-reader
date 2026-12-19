import { useEffect, useRef, useState } from 'preact/hooks';
import { modKey, useModalDialog } from '../lib/hooks';
import { cards, openCardId, reprocess, saveNote, updateCard } from '../lib/store';
import { focusId } from '../lib/ui';
import { Icon } from './Icon';
import './modes.css';

/** Insert text through the editing pipeline so the browser's undo keeps working. */
function replaceSelection(el: HTMLTextAreaElement, text: string, selectFrom?: number, selectTo?: number) {
  const start = el.selectionStart;
  el.focus();
  if (!document.execCommand('insertText', false, text)) {
    el.setRangeText(text, el.selectionStart, el.selectionEnd, 'end');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  if (selectFrom !== undefined) el.setSelectionRange(start + selectFrom, start + (selectTo ?? selectFrom));
}

function wrap(el: HTMLTextAreaElement, marker: string) {
  const sel = el.value.slice(el.selectionStart, el.selectionEnd);
  if (sel) replaceSelection(el, `${marker}${sel}${marker}`, marker.length, marker.length + sel.length);
  else replaceSelection(el, `${marker}${marker}`, marker.length);
}

/** Markdown shortcuts: bold, italic, links, and lists that continue on Enter. */
function onEditorKey(e: KeyboardEvent) {
  const el = e.currentTarget as HTMLTextAreaElement;
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'b') {
    e.preventDefault();
    wrap(el, '**');
  } else if (mod && e.key.toLowerCase() === 'i') {
    e.preventDefault();
    wrap(el, '_');
  } else if (mod && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    e.stopPropagation();
    const sel = el.value.slice(el.selectionStart, el.selectionEnd) || 'link';
    replaceSelection(el, `[${sel}](https://)`, sel.length + 3, sel.length + 11);
  } else if (e.key === 'Enter' && !e.shiftKey && !mod) {
    const before = el.value.slice(0, el.selectionStart);
    const line = before.slice(before.lastIndexOf('\n') + 1);
    const m = line.match(/^(\s*)([-*]|\d+[.)]|>)\s(.*)$/);
    if (!m) return;
    e.preventDefault();
    if (!m[3].trim()) {
      // An empty item ends the list.
      el.setSelectionRange(el.selectionStart - line.length, el.selectionStart);
      replaceSelection(el, '');
      return;
    }
    const marker = /^\d/.test(m[2]) ? `${parseInt(m[2], 10) + 1}${m[2].slice(-1)}` : m[2];
    replaceSelection(el, `\n${m[1]}${marker} `);
  }
}

/** Focus mode: writing on an almost empty screen. Chrome fades while you type. */
export function Focus() {
  const id = focusId.value;
  const existing = id && id !== 'new' ? cards.value.find((c) => c.id === id && c.type === 'note') : null;
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const [saved, setSaved] = useState(true);
  const area = useRef<HTMLTextAreaElement>(null);
  const original = useRef('');
  const timer = useRef(0);

  const finish = () => {
    clearTimeout(timer.current);
    const value = area.current?.value ?? text;
    if (existing?.type === 'note') {
      if (value.trim() && value !== original.current) {
        updateCard(existing.id, { body: value });
        reprocess(existing.id);
      }
    } else if (id === 'new') {
      const newId = saveNote(value);
      if (newId) openCardId.value = null;
    }
    focusId.value = null;
  };
  const ref = useModalDialog(Boolean(id), finish);

  useEffect(() => {
    if (!id) return;
    const body = existing?.type === 'note' ? existing.body : '';
    original.current = body;
    setText(body);
    setSaved(true);
    requestAnimationFrame(() => {
      const el = area.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(body.length, body.length);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const onInput = (value: string) => {
    setText(value);
    setTyping(true);
    setSaved(false);
    clearTimeout(timer.current);
    // Existing notes save as you write; new ones are created when you leave.
    timer.current = window.setTimeout(() => {
      if (existing?.type === 'note' && value.trim()) updateCard(existing.id, { body: value });
      setSaved(true);
    }, 500);
  };

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <dialog
      ref={ref}
      class={`mode mode--focus${typing ? ' is-typing' : ''}`}
      aria-label="Focus mode"
      onMouseMove={() => typing && setTyping(false)}
    >
      {id && (
        <>
          <div class="mode__bar">
            <p class="focus__status" aria-live="polite">
              {existing ? (saved ? 'Saved' : 'Saving…') : words ? 'Saves when you leave' : 'New note'}
            </p>
            <button type="button" class="btn" onClick={finish}>
              <Icon name="check" size="sm" /> Done
            </button>
          </div>
          <div class="focus">
            <label for="focus-input" class="visually-hidden">
              Note text, Markdown allowed
            </label>
            <textarea
              id="focus-input"
              ref={area}
              class="focus__input"
              value={text}
              placeholder="Start writing…"
              onInput={(e) => onInput(e.currentTarget.value)}
              onKeyDown={onEditorKey}
              spellcheck
            />
          </div>
          <p class="focus__hint">
            <kbd>#</kbd> heading · <kbd>-</kbd> list · <kbd>{modKey}</kbd>
            <kbd>B</kbd> bold · <kbd>{modKey}</kbd>
            <kbd>I</kbd> italic · <kbd>{modKey}</kbd>
            <kbd>K</kbd> link · <kbd>Esc</kbd> done
          </p>
        </>
      )}
    </dialog>
  );
}
