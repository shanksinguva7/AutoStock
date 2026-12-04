import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Makes a fresh directory under the OS temp folder for throwaway libSQL files. */
export function makeTempDir(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

/**
 * Best-effort cleanup: on Windows libSQL can keep a closed file locked until the
 * process exits, so a failed delete is left for the OS temp folder to clear.
 */
export function removeTempDir(dir: string): void {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  } catch {
    // Leftover temp file; harmless.
  }
}
