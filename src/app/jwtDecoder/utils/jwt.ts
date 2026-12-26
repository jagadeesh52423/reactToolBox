import { ExactNumber, isContainer, parseExact } from '../../../lib/exactJson';
import { getRelativeTime } from '../../timestampConverter/utils/timestampUtils';
import { decodeBase64Text } from '../../base64/utils/base64Text';

function assertBase64Url(segment: string, label: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(segment) || segment.length % 4 === 1) {
    throw new Error(`${label} must use unpadded Base64URL.`);
  }
}

function decodeObject(segment: string, label: string): Record<string, unknown> {
  assertBase64Url(segment, label);
  let text: string;
  try {
    text = decodeBase64Text(segment);
  } catch {
    throw new Error(`${label} contains invalid UTF-8.`);
  }

  let value;
  try {
    value = parseExact(text);
  } catch {
    // Native parser messages may include sensitive input.
    throw new Error(`${label} contains malformed JSON.`);
  }
  if (!isContainer(value) || Array.isArray(value)) {
    throw new Error(`${label} must be a JSON object.`);
  }
  return value as Record<string, unknown>;
}

export function decodeJwt(input: string) {
  // Tokens are often copied with a header name, "Bearer", quotes or wrapped lines.
  const token = input.trim()
    .replace(/^["']?\s*(?:authorization["']?\s*:\s*)?["']?(?:bearer\s+)?["']?/i, '')
    .replace(/\s+/g, '')
    .replace(/["'],?$/, '');
  const parts = token.split('.');
  if (parts.length === 5) throw new Error('Encrypted tokens (JWE) are not supported.');
  if (parts.length !== 3 || !parts[0] || !parts[1]) {
    throw new Error('Expected three parts separated by dots, with a nonempty header and payload.');
  }
  const header = decodeObject(parts[0], 'Header');
  const payload = decodeObject(parts[1], 'Payload');
  if (parts[2]) {
    assertBase64Url(parts[2], 'Signature');
  } else if (header.alg !== 'none') {
    throw new Error('Missing signature segment. Only unsecured tokens (alg "none") may leave it empty.');
  }
  return { header, payload };
}

const TIME_CLAIMS = ['exp', 'iat', 'nbf'] as const;

const localTime = (date: Date) => date.toLocaleString(undefined, { timeZoneName: 'short' });

/** Reads the time claims. The wording never calls a token valid: nothing here is verified. */
export function describeTimeClaims(payload: Record<string, unknown>) {
  return TIME_CLAIMS.filter(claim => Object.hasOwn(payload, claim)).map(claim => {
    const value = payload[claim];
    const seconds = typeof value === 'number' || value instanceof ExactNumber ? Number(String(value)) : NaN;
    const date = new Date(seconds * 1000);
    if (Number.isNaN(date.getTime())) return { claim, text: 'not a usable date' };
    // 1e12 is the year 33658 in seconds, but 2001 in milliseconds.
    if (Math.abs(seconds) >= 1e12) {
      return { claim, text: `${localTime(new Date(seconds))} if read as milliseconds, but ${claim} counts in seconds` };
    }

    const future = date.getTime() > Date.now();
    const relative = getRelativeTime(date);
    const status = {
      exp: future ? `expires ${relative}` : `expired ${relative}`,
      iat: `issued ${relative}`,
      nbf: future ? `not valid yet, starts ${relative}` : `start time passed ${relative}`,
    }[claim];
    return { claim, text: `${localTime(date)} (${status})` };
  });
}
