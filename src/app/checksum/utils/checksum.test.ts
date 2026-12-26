import assert from 'node:assert/strict';
import test from 'node:test';
import { compareChecksum, maxFileMiB, sha256 } from './checksum';

const abc = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';

test('SHA-256 matches standard empty and abc vectors', async () => {
  assert.equal(await sha256(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(await sha256('abc'), abc);
});

test('UTF-8 hashing preserves leading whitespace and trailing newline', async () => {
  assert.equal(await sha256(' café\n'), 'd1c5bdb4aca8791b95615bb07123d3ec9d1486913d4ec7ccf4f525905090c94f');
});

test('file hashing uses raw bytes including invalid UTF-8', async () => {
  const file = new Blob([Uint8Array.of(0, 255, 128)]);
  assert.equal(await sha256(file), 'f742b965f156c10374bc23aea96e3a8aff8facd6fc079defeaa30219ad86f211');
});

test('oversized files are rejected before reading', async () => {
  const file = new Blob();
  Object.defineProperty(file, 'size', { value: maxFileMiB * 1024 * 1024 + 1 });
  await assert.rejects(sha256(file), /up to/);
});

test('comparison accepts mixed case and surrounding whitespace and detects mismatches', () => {
  assert.equal(compareChecksum(' ' + abc.toUpperCase() + '\n', abc), 'Checksums match.');
  assert.equal(compareChecksum('0'.repeat(64), abc), 'Checksums do not match.');
});

test('comparison flags malformed hex and waits for both values', () => {
  assert.match(compareChecksum('abc', abc), /64 hexadecimal/);
  assert.match(compareChecksum('g'.repeat(64), abc), /64 hexadecimal/);
  assert.equal(compareChecksum(' ', abc), '');
  assert.equal(compareChecksum(abc, ''), '');
});

test('comparison takes the hash out of a sha256sum line or a sha256: prefix', () => {
  for (const line of [`${abc}  file.iso`, `${abc} *file.iso`, `sha256:${abc}`]) {
    assert.equal(compareChecksum(line, abc), 'Checksums match.', line);
  }
  assert.match(compareChecksum(`${abc}00`, abc), /64 hexadecimal/);
});
