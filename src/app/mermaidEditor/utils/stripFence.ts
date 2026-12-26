/** Drops a Markdown code fence that surrounds the whole text, as chat tools and README files give it. */
export function stripFence(text: string): string {
  const [, fence, code] = /^\s*(`{3,}|~{3,})[ \t]*(?:mermaid)?[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*\1\s*$/i.exec(text) ?? [];
  // A fence line inside means several blocks, not one around everything.
  return code === undefined || code.split('\n').some(line => line.trimStart().startsWith(fence)) ? text : code;
}
