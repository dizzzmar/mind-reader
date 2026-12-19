import { useModalDialog } from '../lib/hooks';
import { cards } from '../lib/store';
import { readerId } from '../lib/ui';
import { readingMinutes } from '../lib/util';
import { Icon } from './Icon';
import './modes.css';

/** Reading mode: the article alone, at a comfortable measure (brief §4, deseable). */
export function Reader() {
  const card = cards.value.find((c) => c.id === readerId.value);
  const link = card?.type === 'link' ? card : null;
  const close = () => (readerId.value = null);
  const ref = useModalDialog(Boolean(link), close);

  return (
    <dialog ref={ref} class="mode mode--reader" aria-labelledby="reader-title">
      {link && (
        <>
          <div class="mode__bar">
            <a class="btn btn--quiet" href={link.url} target="_blank" rel="noopener noreferrer">
              <Icon name="external" size="sm" /> {link.domain}
            </a>
            <button type="button" class="icon-btn" onClick={close} title="Close (Esc)">
              <Icon name="close" />
              <span class="visually-hidden">Close reader</span>
            </button>
          </div>
          <article class="reader">
            <header class="reader__head">
              <h1 id="reader-title" class="reader__title">
                {link.title}
              </h1>
              <p class="reader__meta">
                {link.domain}
                {link.readableText ? ` · ${readingMinutes(link.readableText)} min read` : ''}
              </p>
            </header>
            {link.readableText ? (
              <div class="reader__body">
                {link.readableText.split(/\n\n+/).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            ) : (
              <p class="reader__missing">
                The text of this page isn’t stored yet: without a server, Mind Reader can’t fetch pages from other sites.{' '}
                <a href={link.url} target="_blank" rel="noopener noreferrer">
                  Read it on {link.domain}
                </a>
                .
              </p>
            )}
          </article>
        </>
      )}
    </dialog>
  );
}
