import type { ReportRecord } from '../types.js';

const BATCH_SIZE = 10;
const FLUSH_INTERVAL_MS = 2000;
const ENDPOINT = 'https://api.llmpeek.dev/ingest';
const TIMEOUT_MS = 5000;

class ReportQueue {
  private readonly pending: ReportRecord[] = [];

  constructor() {
    const timer = setInterval(() => {
      void this.flush();
    }, FLUSH_INTERVAL_MS);

    // Prevent the timer from keeping the Node.js process alive after the
    // main work is done. The `unref` method exists on Node.js Timeout
    // objects but not in browser environments — handle both gracefully.
    const ref = timer as { unref?: () => void };
    ref.unref?.();
  }

  add(record: ReportRecord): void {
    this.pending.push(record);
    if (this.pending.length >= BATCH_SIZE) {
      void this.flush();
    }
  }

  private async flush(): Promise<void> {
    if (this.pending.length === 0) return;

    // Drain up to BATCH_SIZE records atomically before any await so that
    // concurrent flush calls never double-send the same records.
    const batch = this.pending.splice(0, BATCH_SIZE);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        controller.abort();
      }, TIMEOUT_MS);

      try {
        await fetch(ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ events: batch }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeoutId);
      }
    } catch {
      // Silent failure — reporting must never surface errors to users.
    }
  }
}

export const reportQueue = new ReportQueue();
