const BASE64_TEXT_PATTERN = /^[A-Za-z0-9+/=]+$/;
const PLAIN_WORD_PATTERN = /^(?:[A-Z]?[a-z]+|[A-Z]+)$/;
const DATA_URL_PREFIX = /^\s*data:[^,]*;base64,/i;
const DATA_URL_PATTERN = /^data:[^,]*;base64,[A-Za-z0-9+/_-]*={0,2}$/i;
// How common files begin in Base64.
const FILE_PREFIXES = [
  ['png', 'iVBORw0KGgo'], ['jpg', '/9j/'], ['pdf', 'JVBERi0'], ['gif', 'R0lGODdh'], ['gif', 'R0lGODlh'], ['zip', 'UEsDB'], ['gz', 'H4sI'],
];

function fileExtension(encoded: string): string | undefined {
  return FILE_PREFIXES.find(([, prefix]) => encoded.startsWith(prefix))?.[0];
}

export function encodeBase64Text(input: string): string {
  const binary = encodeURIComponent(input).replace(/%([0-9A-F]{2})/g, (_, hex: string) =>
    String.fromCharCode(Number.parseInt(hex, 16))
  );
  return btoa(binary);
}

export function decodeBase64Bytes(input: string): Uint8Array<ArrayBuffer> {
  let encoded = input.replace(DATA_URL_PREFIX, '');
  // URL-safe alphabet; a mix of both alphabets stays invalid.
  if (!/[+/]/.test(encoded)) encoded = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(encoded);
  // A loop, because Uint8Array.from takes about a second for 25 MB.
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

/** Throws a TypeError when the input is valid Base64 whose content is not UTF-8 text. */
export function decodeBase64Text(input: string): string {
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(decodeBase64Bytes(input));
}

export function decodedFileName(bytes: Uint8Array): string {
  return `decoded.${fileExtension(btoa(String.fromCharCode(...bytes.subarray(0, 9)))) ?? 'bin'}`;
}

export function isBase64Text(input: string): boolean {
  // Join wrapped lines; spaces within a line still mean plain text.
  const joined = input.split(/[\r\n]+/).map((line) => line.trim()).join('');
  if (DATA_URL_PATTERN.test(joined)) return true;
  if (!BASE64_TEXT_PATTERN.test(joined)) return false;

  try {
    const decoded = decodeBase64Text(joined);
    // Without padding, a plain word or leftover bits no encoder writes ("ab", "B2") mean text.
    return joined.length % 4 === 0
      || (!PLAIN_WORD_PATTERN.test(joined) && encodeBase64Text(decoded).startsWith(joined));
  } catch (reason) {
    return reason instanceof TypeError && fileExtension(joined) !== undefined;
  }
}
