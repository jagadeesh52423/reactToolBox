import assert from 'node:assert/strict';
import test from 'node:test';
import { readRegexLiteral } from './regexLiteral';

test('reads only slash-delimited text with valid flags as a literal', () => {
    assert.deepEqual(readRegexLiteral('/ab+/gi'), { source: 'ab+', flags: 'gi' });
    assert.deepEqual(readRegexLiteral(String.raw`/a\/b[/\]]/`), { source: String.raw`a\/b[/\]]`, flags: '' });
    for (const text of ['ab+', '/api/users', '/api/users/', '/usr/share/g', '/[/g', '/ab/gg', '/ab/x', '//', '/', 'a/b/g']) {
        assert.equal(readRegexLiteral(text), null, text);
    }
});
