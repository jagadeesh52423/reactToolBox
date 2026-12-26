import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  removeDuplicateLines, removeEmptyLines, removeExtraSpaces, sortLines, toCamelCase, toConstantCase, toDotCase,
  toKebabCase, toPascalCase, toPathCase, toSnakeCase, toTitleCase,
} from './textUtils';

test('removing extra spaces keeps the lines', () => {
  assert.equal(removeExtraSpaces('line one\nline   two\n\nline three'), 'line one\nline two\n\nline three');
  assert.equal(removeExtraSpaces('  a \t b  \r\n  c  \n'), 'a b\nc');
});

test('case converters split words the same way for any input style', () => {
  for (const input of ['hello_world', 'HELLO WORLD', 'HELLO_WORLD', 'helloWorld', 'Hello-World', '  hello   world ']) {
    assert.equal(toCamelCase(input), 'helloWorld', input);
    assert.equal(toPascalCase(input), 'HelloWorld', input);
    assert.equal(toSnakeCase(input), 'hello_world', input);
    assert.equal(toKebabCase(input), 'hello-world', input);
    assert.equal(toConstantCase(input), 'HELLO_WORLD', input);
    assert.equal(toDotCase(input), 'hello.world', input);
    assert.equal(toPathCase(input), 'hello/world', input);
  }
});

test('case converters keep a list of names on its own lines', () => {
  const names = 'user_id\r\nXMLHttpRequest\n\n  _privateField\nuser2FAToken\n';
  assert.equal(toCamelCase(names), 'userId\r\nxmlHttpRequest\n\nprivateField\nuser2FaToken\n');
  assert.equal(toPascalCase(names), 'UserId\r\nXmlHttpRequest\n\nPrivateField\nUser2FaToken\n');
  assert.equal(toSnakeCase(names), 'user_id\r\nxml_http_request\n\nprivate_field\nuser2_fa_token\n');
  assert.equal(toKebabCase(names), 'user-id\r\nxml-http-request\n\nprivate-field\nuser2-fa-token\n');
  assert.equal(toConstantCase(names), 'USER_ID\r\nXML_HTTP_REQUEST\n\nPRIVATE_FIELD\nUSER2_FA_TOKEN\n');
  assert.equal(toDotCase(names), 'user.id\r\nxml.http.request\n\nprivate.field\nuser2.fa.token\n');
  assert.equal(toPathCase(names), 'user/id\r\nxml/http/request\n\nprivate/field\nuser2/fa/token\n');
});

test('case converters handle acronyms, digits, punctuation and non-ASCII letters', () => {
  assert.equal(toSnakeCase('XMLHttpRequest version2Final'), 'xml_http_request_version2_final');
  assert.equal(toSnakeCase('hello, world!'), 'hello,_world!');
  assert.equal(toCamelCase('ÉCLAIR über'), 'éclairÜber');
  assert.equal(toCamelCase("say don't"), "sayDon't");
  assert.equal(toPascalCase("'hello' world"), "'Hello'World");
  assert.equal(toConstantCase('app.config/path'), 'APP_CONFIG_PATH');
  assert.equal(toTitleCase('éclair über'), 'Éclair Über');
  assert.equal(toTitleCase('hELLO-world (test)'), 'Hello-world (Test)');
});

test('every identifier case splits at dots and slashes', () => {
  const name = 'user.firstName/last-name';
  assert.equal(toCamelCase(name), 'userFirstNameLastName');
  assert.equal(toPascalCase(name), 'UserFirstNameLastName');
  assert.equal(toSnakeCase(name), 'user_first_name_last_name');
  assert.equal(toKebabCase(name), 'user-first-name-last-name');
  assert.equal(toCamelCase('a.b\r\nc/d\n'), 'aB\r\ncD\n');
});

test('sorting ignores case and reads numbers by value', () => {
  assert.equal(sortLines('item10\nbanana\nitem2\nApple\napple'), 'apple\nApple\nbanana\nitem2\nitem10');
});

test('line tools keep the line ending and the last line break', () => {
  assert.equal(sortLines('b\r\na\r\n'), 'a\r\nb\r\n');
  assert.equal(sortLines('b\na'), 'a\nb');
  assert.equal(removeDuplicateLines('b\r\na\r\nb\r\nB\r\n'), 'b\r\na\r\nB\r\n');
  assert.equal(removeDuplicateLines('a\na'), 'a');
  assert.equal(removeEmptyLines('a\r\n\r\n \t\r\nb'), 'a\r\nb');
  assert.equal(removeEmptyLines('\na\n\n'), 'a\n');
  assert.equal(removeEmptyLines('\n\n'), '');
});
