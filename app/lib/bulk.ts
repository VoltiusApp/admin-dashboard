// Runs one admin call per user, a few at a time, and reports which ones failed.
// The server has no bulk endpoints; this keeps the per-user audit entries intact.

export interface BulkResult {
  ok: string[];
  failed: { id: string; error: string }[];
}

export async function runBulk(
  ids: string[],
  task: (id: string) => Promise<unknown>,
  { concurrency = 4, onProgress }: { concurrency?: number; onProgress?: (done: number) => void } = {}
): Promise<BulkResult> {
  const result: BulkResult = { ok: [], failed: [] };
  let next = 0;
  let done = 0;
  async function worker() {
    while (next < ids.length) {
      const id = ids[next++];
      try {
        await task(id);
        result.ok.push(id);
      } catch (e) {
        result.failed.push({ id, error: e instanceof Error ? e.message : String(e) });
      }
      onProgress?.(++done);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, ids.length) }, worker));
  return result;
}
