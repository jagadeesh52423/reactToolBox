import assert from 'node:assert/strict';
import test from 'node:test';
import { ExactNumber } from '../../../lib/exactJson';
import { getJsonMutationService } from '../services/JsonMutationService';
import { getJsonParserService } from '../services/JsonParserService';
import { getJsonSearchService } from '../services/JsonSearchService';
import { parseNumberInput, splitPath } from './userInput';
import { jsonPath } from '../../jsonCompare/utils/compareJson';

const parser = getJsonParserService();
const mutations = getJsonMutationService();
const ID = '9007199254740993';

test('large numbers survive edit, add, delete, format, minify and search', () => {
    const source = `{"id":${ID},"tag":"a","list":[${ID}]}`;
    const data = parser.parse(source).data!;
    const out = (result: { data: unknown }) => parser.stringify(result.data as never).replace(/\s/g, '');

    assert.equal(out(mutations.update(data, ['tag'], 'b')), source.replace('"a"', '"b"'));
    assert.equal(out(mutations.add(data, ['list'], '', 1)), source.replace(']', ',1]'));
    assert.equal(out(mutations.delete(data, ['tag'])), `{"id":${ID},"list":[${ID}]}`);
    assert.equal(parser.minify(parser.prettify(source, 4)), source);
    assert.equal(parser.getValueType((data as Record<string, ExactNumber>).id), 'number');
    assert.equal(parser.hasChildren((data as Record<string, ExactNumber>).id), false);
    assert.equal(getJsonSearchService().countMatches(data, { searchText: ID, isFilterEnabled: false,
        isFuzzyEnabled: false, isCaseSensitive: false, isRegexEnabled: false, isKeysOnly: false }), 2);
    assert.equal(mutations.add(data, ['id'], 'x', 1).success, false);
});

test('adding a key that exists is an error at every depth', () => {
    const data = { name: 'x', child: { name: 'y' } };
    for (const parent of [[], ['child']]) {
        assert.deepEqual(mutations.add(data, parent, 'name', 'z'),
            { success: false, data: null, error: 'Key "name" already exists' });
        assert.equal(mutations.add(data, parent, 'constructor', 'z').success, true);
    }
});

test('paths stay distinct for keys with dots and can be typed back', () => {
    const paths = [['a.b'], ['a', 'b'], [''], ['x[0]', 'y']];
    const texts = paths.map(path => path.reduce(jsonPath, ''));
    assert.deepEqual(texts, ['["a.b"]', 'a.b', '[""]', '["x[0]"].y']);
    assert.deepEqual(texts.map(splitPath), paths);
    assert.deepEqual(splitPath('["\\u00"].y'), ['["\\u00"]', 'y']);
});

test('typed numbers are not rounded', () => {
    assert.equal(String(parseNumberInput(ID)), ID);
    assert.equal(String(parseNumberInput('.10000000000000000001')), '0.10000000000000000001');
    for (const [input, value] of [['007', 7], ['-.5', -0.5], ['00.5', 0.5], ['1e3', 1000], ['', 0]] as const) {
        assert.equal(parseNumberInput(input), value);
    }
});
