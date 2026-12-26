import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stripFence } from './stripFence';

const code = 'flowchart LR\n  A --> B';

test('a fence around the whole text is dropped', () => {
  assert.equal(stripFence(`\`\`\`mermaid\n${code}\n\`\`\``), code);
  assert.equal(stripFence(`\n  \`\`\` Mermaid \r\n${code}\r\n\`\`\`\n\n`), code);
  assert.equal(stripFence(`~~~\n${code}\n~~~`), code);
});

test('anything else stays as it is', () => {
  for (const text of [
    code,
    `---\ntitle: Example\n---\n${code}`,
    'flowchart LR\n  A["`**bold**`"] --> B["```"]',
    `\`\`\`mermaid\n${code}`,
    `Some text\n\`\`\`mermaid\n${code}\n\`\`\``,
    `\`\`\`mermaid\n${code}\n\`\`\`\ntext\n\`\`\`mermaid\n${code}\n\`\`\``,
    `\`\`\`js\nconst a = 1;\n\`\`\``,
  ]) assert.equal(stripFence(text), text);
});
