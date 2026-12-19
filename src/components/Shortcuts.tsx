import { useModalDialog, modKey } from '../lib/hooks';
import { shortcutsOpen } from '../lib/ui';
import { Icon } from './Icon';

export const showShortcuts = () => (shortcutsOpen.value = true);

const ROWS: [string[], string][] = [
  [['N'], 'Save something'],
  [[modKey, 'K'], 'Save something, from anywhere'],
  [['/'], 'Search'],
  [['Esc'], 'Close a panel or clear the search'],
  [[modKey, 'V'], 'Paste anywhere to save it at once'],
  [['X'], 'Select the focused card'],
  [['Shift', 'Click'], 'Select several cards'],
  [['G', 'S'], 'Go to Spaces'],
  [['G', 'E'], 'Go to Everything'],
  [['R'], 'Serendipity'],
  [['?'], 'This list'],
];

export function Shortcuts() {
  const ref = useModalDialog(shortcutsOpen.value, () => (shortcutsOpen.value = false));
  return (
    <dialog ref={ref} class="sheet sheet--small" aria-labelledby="shortcuts-title">
      <div class="sheet__head">
        <h2 id="shortcuts-title" class="sheet__title">
          Keyboard shortcuts
        </h2>
        <button type="button" class="icon-btn" onClick={() => (shortcutsOpen.value = false)}>
          <Icon name="close" />
          <span class="visually-hidden">Close</span>
        </button>
      </div>
      <dl class="shortcuts">
        {ROWS.map(([keys, label]) => (
          <div key={label} class="shortcuts__row">
            <dt>
              {keys.map((k) => (
                <kbd key={k}>{k}</kbd>
              ))}
            </dt>
            <dd>{label}</dd>
          </div>
        ))}
      </dl>
      <p class="sheet__note">In Serendipity: K to keep, D to let go. In focus mode: {modKey}+B, {modKey}+I and {modKey}+K for links.</p>
    </dialog>
  );
}
