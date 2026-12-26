const BASE64_TEXT_PATTERN = /^[A-Za-z0-9+/=]+$/;
const PLAIN_WORD_PATTERN = /^(?:[A-Z]?[a-z]+|[A-Z]+)$/;

export function encodeBase64Text(input: string): string {
  const binary = encodeURIComponent(input).replace(/%([0-9A-F]{2})/g, (_, hex: string) =>
    String.fromCharCode(Number.parseInt(hex, 16))
  );
  return btoa(binary);
}

export function decodeBase64Text(input: string): string {
  const bytes = Uint8Array.from(atob(input), (character) => character.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
}

export function isBase64Text(input: string): boolean {
  // Join wrapped lines; spaces within a line still mean plain text.
  const joined = input.split(/[\r\n]+/).map((line) => line.trim()).join('');
  if (!BASE64_TEXT_PATTERN.test(joined)) return false;

  try {
    const decoded = decodeBase64Text(joined);
    // Without padding, a plain word or leftover bits no encoder writes ("ab", "B2") mean text.
    return joined.length % 4 === 0
      || (!PLAIN_WORD_PATTERN.test(joined) && encodeBase64Text(decoded).startsWith(joined));
  } catch {
    return false;
  }
}
