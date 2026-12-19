import { remoteEnricher } from './remote';
import { simulatedEnricher } from './simulated';
import type { Enricher } from './types';

/**
 * The active enricher. Set VITE_ENRICH_ENDPOINT at build time to use a real
 * service (see README, “Connecting a real tagging service”). Without it the
 * app runs fully offline with the simulated rules.
 */
const endpoint = import.meta.env.VITE_ENRICH_ENDPOINT as string | undefined;

export const enricher: Enricher = endpoint ? remoteEnricher(endpoint, simulatedEnricher) : simulatedEnricher;

export type { Enricher, Enrichment } from './types';
