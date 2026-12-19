import { useEffect, useRef, useState } from 'preact/hooks';
import { detectText } from '../lib/detect';
import { modKey, useModalDialog } from '../lib/hooks';
import { saveFiles, saveText } from '../lib/store';
import { focusId, saveOpen } from '../lib/ui';
import { domainOf, truncate } from '../lib/util';
import { Icon, type IconName } from './Icon';

const DETECTED: Record<string, { icon: IconName; label: string }> = {
  link: { icon: 'link', label: 'Link' },
  image: { icon: 'image', label: 'Image' },
  quote: { icon: 'quote', label: 'Quote' },
  note: { icon: 'note', label: 'Note' },
};

/**
 * One field for everything (brief §5.2): paste a URL, type a note or a quote,
 * or drop an image or PDF. The type is detected as you type and shown, so the
 * person never has to choose it.
 */
export function SaveDialog() {
  const open = saveOpen.value;
  const close = () => (saveOpen.value = false);
  const ref = useModalDialog(open, close);
  const [text, setText] = useState('');
  const [over, setOver] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setText('');
      requestAnimationFrame(() => area.current?.focus());
    }
  }, [open]);

  // Grow with the content, up to a comfortable height.
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 320)}px`;
  }, [text]);

  const detected = detectText(text);
  const preview = detected
    ? detected.type === 'link' || detected.type === 'image'
      ? domainOf(detected.url)
      : detected.type === 'quote'
        ? detected.source || 'no source yet, add “— Name” on a new line'
        : truncate(detected.body.split('\n')[0].replace(/^#+\s*/, ''), 40)
    : null;

  const submit = async () => {
    if (!text.trim()) return;
    const value = text;
    close();
    await saveText(value);
  };

  const takeFiles = async (files: FileList | null | undefined) => {
    if (!files?.length) return;
    close();
    await saveFiles(files);
  };

  return (
    <dialog
      ref={ref}
      class={`sheet sheet--save${over ? ' is-over' : ''}`}
      aria-labelledby="save-title"
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        void takeFiles(e.dataTransfer?.files);
      }}
    >
      <h2 id="save-title" class="visually-hidden">
        Save to your archive
      </h2>
      <form
        class="save"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label for="save-input" class="visually-hidden">
          Paste a link, write a note or a quote
        </label>
        <textarea
          id="save-input"
          ref={area}
          class="save__input"
          rows={1}
          placeholder="Paste a link, write a note, or a quote…"
          value={text}
          onInput={(e) => setText(e.currentTarget.value)}
          onPaste={(e) => {
            const files = e.clipboardData?.files;
            if (files?.length) {
              e.preventDefault();
              void takeFiles(files);
            }
          }}
          onKeyDown={(e) => {
            const single = !text.includes('\n');
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey || (single && !e.shiftKey && detected?.type !== 'note'))) {
              e.preventDefault();
              void submit();
            }
          }}
        />
        <div class="save__foot">
          <p class="save__detected" aria-live="polite">
            {detected ? (
              <>
                <Icon name={DETECTED[detected.type].icon} size="sm" />
                <span>
                  Saves as <strong>{DETECTED[detected.type].label}</strong>
                  {preview && <span class="save__preview"> · {preview}</span>}
                </span>
              </>
            ) : (
              <span>
                Or{' '}
                <button type="button" class="link-btn" onClick={() => fileInput.current?.click()}>
                  choose an image or PDF
                </button>
                , or drop it here.
              </span>
            )}
          </p>
          <div class="save__actions">
            <button
              type="button"
              class="btn btn--quiet"
              onClick={() => {
                close();
                focusId.value = 'new';
              }}
              title="Write in focus mode"
            >
              <Icon name="pen" size="sm" />
              <span class="save__focus-label">Focus</span>
            </button>
            <button type="submit" class="btn btn--solid" disabled={!text.trim()}>
              Save <kbd aria-hidden="true">{detected?.type === 'note' ? `${modKey} ↵` : '↵'}</kbd>
            </button>
          </div>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="image/*,application/pdf,.md,.txt"
          multiple
          hidden
          onChange={(e) => {
            void takeFiles(e.currentTarget.files);
            e.currentTarget.value = '';
          }}
        />
      </form>
      {over && (
        <div class="save__drop" aria-hidden="true">
          Drop to save
        </div>
      )}
    </dialog>
  );
}
