import { useRef, useState } from 'preact/hooks';
import { exportArchive, importArchive } from '../lib/archive-file';
import { useDismiss } from '../lib/hooks';
import { eraseEverything, loadSampleArchive, notify } from '../lib/store';
import { signIn, signOut, sync, syncConfigured, syncNow } from '../lib/sync';
import { themePref, type ThemePref } from '../lib/theme';
import { showShortcuts } from './Shortcuts';
import { Icon, type IconName } from './Icon';
import './settings.css';

const THEMES: { value: ThemePref; label: string; icon: IconName }[] = [
  { value: 'system', label: 'System', icon: 'monitor' },
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
];

export function Settings() {
  const [open, setOpen] = useState(false);
  const [confirmErase, setConfirmErase] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const close = () => {
    setOpen(false);
    setConfirmErase(false);
  };
  useDismiss(open, close, wrap);

  const run = async (label: string, task: () => Promise<unknown>) => {
    setBusy(label);
    try {
      await task();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Something went wrong. Nothing was changed.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div class="settings" ref={wrap}>
      <button
        type="button"
        class="icon-btn"
        aria-expanded={open}
        aria-controls="settings-panel"
        onClick={() => (open ? close() : setOpen(true))}
        title="Settings"
      >
        <Icon name="sliders" />
        <span class="visually-hidden">Settings</span>
      </button>
      {open && (
        <div id="settings-panel" class="settings__panel" role="group" aria-label="Settings">
          <fieldset class="settings__theme">
            <legend class="settings__label">Appearance</legend>
            <div class="segmented">
              {THEMES.map((t) => (
                <label key={t.value} class="segmented__option">
                  <input
                    type="radio"
                    name="theme"
                    value={t.value}
                    checked={themePref.value === t.value}
                    onChange={() => (themePref.value = t.value)}
                  />
                  <span>
                    <Icon name={t.icon} size="sm" />
                    {t.label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {syncConfigured && <SyncSection />}

          <div class="settings__group">
            <p class="settings__label">Your archive</p>
            <button type="button" class="menu-item" disabled={!!busy} onClick={() => run('export', exportArchive)}>
              <Icon name="download" />
              <span>
                {busy === 'export' ? 'Preparing…' : 'Export everything'}
                <small>CSV, JSON and all files, in one .zip</small>
              </span>
            </button>
            <button type="button" class="menu-item" disabled={!!busy} onClick={() => fileInput.current?.click()}>
              <Icon name="upload" />
              <span>
                {busy === 'import' ? 'Importing…' : 'Import an export'}
                <small>Restores cards, spaces and files</small>
              </span>
            </button>
            <input
              ref={fileInput}
              type="file"
              accept=".zip,application/zip"
              hidden
              onChange={(e) => {
                const file = e.currentTarget.files?.[0];
                e.currentTarget.value = '';
                if (file) run('import', async () => notify(`Imported ${await importArchive(file)} cards`));
              }}
            />
            <button type="button" class="menu-item" onClick={() => (close(), showShortcuts())}>
              <Icon name="keyboard" />
              <span>
                Keyboard shortcuts
                <small>Press ? anywhere</small>
              </span>
            </button>
          </div>

          <div class="settings__group">
            <p class="settings__label">Sample cards</p>
            <button type="button" class="menu-item" disabled={!!busy} onClick={() => run('seed', async () => (await loadSampleArchive(), notify('Sample cards restored')))}>
              <Icon name="spark" />
              <span>
                Restore the sample cards
                <small>Your own cards are kept</small>
              </span>
            </button>
            {confirmErase ? (
              <div class="settings__confirm" role="alert">
                <p>
                  {signedIn()
                    ? 'Erase every card, space and file here and on your other synced devices? Export first if you want a copy.'
                    : 'Erase every card, space and file from this browser? Export first if you want a copy.'}
                </p>
                <div>
                  <button type="button" class="btn btn--quiet" onClick={() => setConfirmErase(false)}>
                    Keep everything
                  </button>
                  <button type="button" class="btn btn--danger" onClick={() => run('erase', async () => (await eraseEverything(), close()))}>
                    Erase
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" class="menu-item menu-item--danger" onClick={() => setConfirmErase(true)}>
                <Icon name="trash" />
                <span>Erase this archive…</span>
              </button>
            )}
          </div>

          <p class="settings__privacy">
            {signedIn()
              ? 'Synced only to your own Supabase project. Nothing is shared or counted.'
              : 'Everything stays in this browser. Nothing is uploaded, shared or counted.'}
          </p>
        </div>
      )}
    </div>
  );
}

const signedIn = () => !['off', 'signed-out'].includes(sync.value.status);

function statusText(): string {
  const { status, at, message } = sync.value;
  if (status === 'syncing') return 'Syncing…';
  if (status === 'offline') return 'Offline. Changes will sync when you’re back.';
  if (status === 'error') return `Couldn’t sync: ${message ?? 'unknown error'}`;
  if (status === 'synced' && at) {
    const mins = Math.round((Date.now() - at) / 60_000);
    return mins < 1 ? 'Synced just now' : `Synced ${mins} min ago`;
  }
  return 'Synced';
}

/** Sign in to the owner's own sync service, or see how syncing is going. */
function SyncSection() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!signedIn()) {
    return (
      <form
        class="settings__group sync"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await signIn(email, password);
            setPassword('');
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Couldn’t sign in.');
          } finally {
            setBusy(false);
          }
        }}
      >
        <p class="settings__label">Sync</p>
        <p class="sync__text">Sign in to keep this archive the same on all your devices.</p>
        <input class="input" type="email" autocomplete="username" placeholder="Email" aria-label="Email" required value={email} onInput={(e) => setEmail(e.currentTarget.value)} />
        <input class="input" type="password" autocomplete="current-password" placeholder="Password" aria-label="Password" required value={password} onInput={(e) => setPassword(e.currentTarget.value)} />
        {error && (
          <p class="sync__error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" class="btn btn--solid" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    );
  }

  const { status, email: who } = sync.value;
  return (
    <div class="settings__group sync">
      <p class="settings__label">Sync</p>
      <p class={`sync__status sync__status--${status}`} role="status">
        <Icon name="cloud" size="sm" />
        <span>
          {statusText()}
          {who && <small>{who}</small>}
        </span>
      </p>
      <div class="sync__actions">
        <button type="button" class="btn btn--quiet" disabled={status === 'syncing'} onClick={() => void syncNow()}>
          Sync now
        </button>
        <button type="button" class="btn btn--quiet" onClick={() => void signOut()}>
          Sign out
        </button>
      </div>
    </div>
  );
}
