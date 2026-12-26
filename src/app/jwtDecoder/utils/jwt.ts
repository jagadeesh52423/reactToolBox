import { isContainer, parseExact } from '../../../lib/exactJson';
import { decodeBase64Text } from '../../base64/utils/base64Text';

function base64(segment: string, label: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(segment) || segment.length % 4 === 1) {
    throw new Error(`${label} must use unpadded Base64URL.`);
  }
  return segment.replace(/-/g, '+').replace(/_/g, '/');
}

function decodeObject(segment: string, label: string): Record<string, unknown> {
  const encoded = base64(segment, label);
  let text: string;
  try {
    text = decodeBase64Text(encoded);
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
  const parts = input.trim().split('.');
  if (parts.length === 5) throw new Error('Encrypted tokens (JWE) are not supported.');
  if (parts.length !== 3 || !parts[0] || !parts[1]) {
    throw new Error('Expected three parts separated by dots, with a nonempty header and payload.');
  }
  const header = decodeObject(parts[0], 'Header');
  const payload = decodeObject(parts[1], 'Payload');
  if (parts[2]) {
    base64(parts[2], 'Signature');
  } else if (header.alg !== 'none') {
    throw new Error('Missing signature segment. Only unsecured tokens (alg "none") may leave it empty.');
  }
  return { header, payload };
}
