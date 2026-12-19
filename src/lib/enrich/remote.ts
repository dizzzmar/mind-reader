import type { Card } from '../types';
import type { Enricher, Enrichment } from './types';

/**
 * Adapter for a real tagging service. It talks to YOUR endpoint (for example a
 * serverless function), never to a model provider directly: API keys must live
 * on that server, never in this client bundle or the repository.
 *
 * Contract: POST the card as JSON, receive `{ tags: string[], title?, summary? }`.
 */
export function remoteEnricher(endpoint: string, fallback: Enricher, timeoutMs = 6000): Enricher {
  return {
    name: 'remote',
    async enrich(card: Card): Promise<Enrichment> {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(stripBinary(card)),
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`Enricher responded ${res.status}`);
        const data = (await res.json()) as Partial<Enrichment>;
        if (!Array.isArray(data.tags)) throw new Error('Enricher returned no tags');
        return { tags: data.tags.map(String).slice(0, 8), title: data.title, summary: data.summary };
      } catch {
        // Calm degradation: the archive keeps working with local rules.
        return fallback.enrich(card);
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

/** Only text leaves the device; local blobs are referenced, not uploaded. */
function stripBinary(card: Card): Card {
  const copy = { ...card } as Record<string, unknown>;
  for (const key of ['src', 'thumbnail']) {
    if (typeof copy[key] === 'string' && (copy[key] as string).startsWith('local:')) delete copy[key];
  }
  return copy as unknown as Card;
}
