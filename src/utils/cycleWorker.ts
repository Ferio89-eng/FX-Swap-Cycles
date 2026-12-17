import { CycleSearchResult, NormalizedPair } from '../types/swap';
import { findPositiveCycles } from './cycleFinder';

interface WorkerRequest {
  requestId: number;
  pairs: NormalizedPair[];
  threshold: number;
  timeLimitMs?: number;
  maxLength?: number;
  topK?: number;
  depositCurrency: string;
  conversionRates: Record<string, number>;
}

interface WorkerResponse {
  requestId: number;
  result?: CycleSearchResult;
  error?: string;
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const data = event.data;
  try {
    const result = findPositiveCycles({
      pairs: data.pairs,
      threshold: data.threshold,
      timeLimitMs: data.timeLimitMs,
      maxLength: data.maxLength,
      topK: data.topK,
      depositCurrency: data.depositCurrency,
      conversionRates: data.conversionRates,
    });
    const response: WorkerResponse = { requestId: data.requestId, result };
    self.postMessage(response);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Errore imprevisto nella ricerca cicli.';
    const response: WorkerResponse = { requestId: data.requestId, error: message };
    self.postMessage(response);
  }
};
