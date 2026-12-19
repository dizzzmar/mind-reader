import { render } from 'preact';
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/newsreader/opsz-italic.css';
import '@fontsource-variable/hanken-grotesk/wght.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/prose.css';
import './components/overlay.css';
import './lib/theme';
import { App } from './app';
import { init } from './lib/store';
import { startPwa } from './lib/pwa';
import { startSync } from './lib/sync';

render(<App />, document.getElementById('app')!);
// Shared items are saved only once the stored archive has loaded.
void init().then(startPwa).then(startSync);
