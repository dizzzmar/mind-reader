import { useEffect, useRef } from 'preact/hooks';
import { DetailPanel } from './components/DetailPanel';
import { Focus } from './components/Focus';
import { Header } from './components/Header';
import { Reader } from './components/Reader';
import { SaveDialog } from './components/SaveDialog';
import { SelectionBar } from './components/SelectionBar';
import { Shortcuts } from './components/Shortcuts';
import { isTyping } from './lib/hooks';
import { navigate, route } from './lib/router';
import { loaded, notify, openCardId, saveFiles, saveText, selection, toast } from './lib/store';
import { dragging, focusId, readerId, saveOpen, shortcutsOpen } from './lib/ui';
import { Everything } from './views/Everything';
import { Serendipity } from './views/Serendipity';
import { SpacesView, SpaceView } from './views/Spaces';

const anyLayerOpen = () =>
  saveOpen.value || shortcutsOpen.value || Boolean(openCardId.value || readerId.value || focusId.value);

export function App() {
  const searchRef = useRef<HTMLInputElement>(null);

  useGlobalShortcuts(searchRef);
  useGlobalPasteAndDrop();

  useEffect(() => {
    document.body.classList.toggle('has-selection', selection.value.size > 0);
  }, [selection.value]);

  const r = route.value;
  const t = toast.value;

  return (
    <>
      <a class="skip-link" href="#main">
        Skip to content
      </a>
      {r.name !== 'serendipity' && <Header searchRef={searchRef} onSave={() => (saveOpen.value = true)} />}
      {!loaded.value ? (
        <main id="main" class="view" aria-busy="true" />
      ) : r.name === 'spaces' ? (
        <SpacesView />
      ) : r.name === 'space' ? (
        <SpaceView id={r.id} />
      ) : r.name === 'serendipity' ? (
        <Serendipity />
      ) : (
        <Everything />
      )}

      <SelectionBar />
      <SaveDialog />
      <DetailPanel />
      <Reader />
      <Focus />
      <Shortcuts />

      <div class="toast-region" aria-live="polite">
        {t && (
          <div class="toast" key={t.id} role="status">
            <span>{t.message}</span>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  t.action!.run();
                  toast.value = null;
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        )}
      </div>
      {dragging.value && (
        <div class="drop-overlay" aria-hidden="true">
          Drop to save
        </div>
      )}
    </>
  );
}

/** N or ⌘/Ctrl+K to save, / to search, ? for help, G then E/S to move, R for serendipity, Esc to back out. */
function useGlobalShortcuts(searchRef: { current: HTMLInputElement | null }) {
  useEffect(() => {
    let pendingG = 0;
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'k' && !focusId.value) {
        e.preventDefault();
        saveOpen.value = true;
        return;
      }
      if (mod || e.altKey || isTyping(e.target) || anyLayerOpen()) return;

      if (e.key === 'Escape' && selection.value.size) {
        selection.value = new Set();
        return;
      }
      if (route.value.name === 'serendipity') return; // it has its own keys

      const k = e.key;
      if (Date.now() - pendingG < 900) {
        pendingG = 0;
        if (k === 'e') return navigate({ name: 'everything' });
        if (k === 's') return navigate({ name: 'spaces' });
      }
      if (k === 'n' || k === 'N') {
        e.preventDefault();
        saveOpen.value = true;
      } else if (k === '/') {
        e.preventDefault();
        if (route.value.name !== 'everything') navigate({ name: 'everything' });
        searchRef.current?.focus();
      } else if (k === '?') {
        shortcutsOpen.value = true;
      } else if (k === 'g') {
        pendingG = Date.now();
      } else if (k === 'r') {
        navigate({ name: 'serendipity' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/** The smallest gesture: paste or drop anywhere on the page to save. */
function useGlobalPasteAndDrop() {
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (isTyping(e.target) || anyLayerOpen()) return;
      const files = e.clipboardData?.files;
      const text = e.clipboardData?.getData('text/plain');
      if (files?.length) {
        e.preventDefault();
        void saveFiles(files).then(() => notify('Saved'));
      } else if (text?.trim()) {
        e.preventDefault();
        void saveText(text).then(() => notify('Saved'));
      }
    };
    let depth = 0;
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e) || saveOpen.value) return;
      depth++;
      dragging.value = true;
    };
    const onLeave = () => {
      depth = Math.max(0, depth - 1);
      if (!depth) dragging.value = false;
    };
    const onOver = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e) || saveOpen.value) return;
      e.preventDefault();
      depth = 0;
      dragging.value = false;
      if (e.dataTransfer?.files.length) void saveFiles(e.dataTransfer.files);
    };
    document.addEventListener('paste', onPaste);
    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('dragover', onOver);
    window.addEventListener('drop', onDrop);
    return () => {
      document.removeEventListener('paste', onPaste);
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('drop', onDrop);
    };
  }, []);
}
