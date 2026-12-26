// SubtleCrypto.digest needs the entire input in memory.
export const maxFileMiB = 64;

export async function sha256(source: string | Blob): Promise<string> {
  if (typeof source !== 'string' && source.size > maxFileMiB * 1024 * 1024) {
    throw new Error(`Choose a file up to ${maxFileMiB} MiB.`);
  }
  if (!globalThis.crypto?.subtle) {
    throw new Error('Web Crypto is unavailable. Open this tool over HTTPS or localhost.');
  }
  const bytes = typeof source === 'string' ? new TextEncoder().encode(source) : await source.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function compareChecksum(expected: string, actual: string) {
  const text = expected.trim();
  if (!text) return '';
  // Also takes a `sha256sum` line ("hash  file") and "sha256:hash".
  const value = /^(?:sha-?256:\s*)?([a-f0-9]{64})(?:[ \t]+.*)?$/i.exec(text)?.[1];
  if (!value) return 'Enter 64 hexadecimal characters.';
  if (!actual) return '';
  return value.toLowerCase() === actual ? 'Checksums match.' : 'Checksums do not match.';
}
