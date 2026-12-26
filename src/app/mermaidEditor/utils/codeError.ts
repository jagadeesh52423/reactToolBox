// Turns Mermaid's parser errors into one plain sentence and a place in the user's code.
export const LOAD_FAILED = 'Mermaid could not be loaded. Check your connection, then reload the page. Your code is saved.';
export const MAX_CODE_LENGTH = 50_000;

export interface CodeError {
  message: string;
  /** Mermaid's own text, when `message` replaces it. */
  details?: string;
  /** Line and columns count from 1, as Monaco does. */
  place?: { line: number; from: number; to: number };
  /** Nothing is wrong with the code. A reload helps, because the browser keeps a failed script. */
  reload?: boolean;
}

interface ParserError {
  message?: string;
  mark?: { line: number };
  hash?: {
    text?: string;
    token?: string | number | null;
    expected?: string[];
    loc?: { first_line: number; last_line: number; first_column: number; last_column: number };
  };
}

/** For every line Mermaid parses, its line in the source. Mermaid removes the parts below before it counts. */
function parsedLines(source: string) {
  let text = source.replace(/\r\n?/g, '\n');
  let line = 1;
  let origin = Array.from(text.split(''), char => (char === '\n' ? line++ : line));
  for (const removed of [/^-{3}\s*\n[^]*?\n-{3}\s*\n+/, /%%\{[^]*?\}%%/g, /^\s*%%(?!\{)[^\n]+\n?/gm, /^\s+/]) {
    let kept = '';
    const keptOrigin: number[][] = [];
    let end = 0;
    for (const match of text.matchAll(new RegExp(removed, [...new Set(removed.flags + 'g')].join('')))) {
      kept += text.slice(end, match.index);
      keptOrigin.push(origin.slice(end, match.index));
      end = match.index + match[0].length;
    }
    origin = [...keptOrigin, origin.slice(end)].flat();
    text = kept + text.slice(end);
  }
  const lines: number[] = [];
  for (let start = 0; start < text.length; start = text.indexOf('\n', start) + 1 || text.length) lines.push(origin[start]);
  return lines;
}

export function describeError(error: unknown, source: string): CodeError {
  const { message = String(error), hash, mark } = (error ?? {}) as ParserError;
  if (message === LOAD_FAILED) return { message, reload: true };
  // Finding the line takes quadratic time on blank lines, and Mermaid never parsed code this long.
  if (source.length > MAX_CODE_LENGTH) return { message: `Mermaid could not draw this diagram: ${message}` };
  if (message.includes('suitable point for the given distance')) {
    return { message: 'Mermaid could not place an arrow label. Write it as A -->|Label| B, or shorten the label.', details: message };
  }
  if (message.startsWith('Edge limit exceeded')) {
    return { message: 'This diagram has more arrows than the 500 Mermaid can draw. Split it into smaller diagrams.', details: message };
  }

  const sourceLines = source.split(/\r\n?|\n/);
  const lines = parsedLines(source);
  // An error at the end of the code, or on an empty line, belongs to the last line with text before it.
  const nonBlank = (line: number) => {
    while (line > 1 && !sourceLines[line - 1]?.trim()) line--;
    return line;
  };
  const at = (parsed: number) => nonBlank(lines[parsed - 1] ?? sourceLines.length);
  const wholeLine = (line: number) => {
    const text = sourceLines[line - 1];
    return { line, from: text.length - text.trimStart().length + 1, to: Math.max(text.trimEnd().length, 1) + 1 };
  };

  if (/^No diagram type detected/.test(message)) {
    const line = lines[0] ?? 1;
    return {
      message: `Line ${line} must name a diagram type, such as flowchart TD or sequenceDiagram.`,
      details: message, place: wholeLine(line),
    };
  }
  if (mark) {
    const line = nonBlank(Math.min(mark.line + 2, sourceLines.length));
    return { message: `Line ${line}: the settings between the --- lines are not valid YAML.`, details: message, place: wholeLine(line) };
  }

  const reported = Number(/\bon line (\d+)/.exec(message)?.[1]) || hash?.loc?.first_line;
  if (!reported) return { message: `Mermaid could not draw this diagram: ${message.split('\n')[0].slice(0, 200)}` };

  const loc = hash?.loc;
  const expected = hash?.expected?.join() ?? '';
  // The parser is still inside a label, so the label's own line is the one to fix.
  const inLabel = !!loc && expected.includes('SQE') && expected.includes('DIAMOND_STOP');
  const atEnd = !!hash && (hash.token === 'EOF' || hash.token === 1);
  const line = inLabel ? at(loc.first_line) : at(reported);

  const place = wholeLine(line);
  if (loc && (inLabel || (!atEnd && loc.first_line === reported && loc.last_line === reported))) {
    const from = loc.first_column + 1;
    const to = loc.first_line === loc.last_line ? loc.last_column + 1 : place.to;
    if (from < to && to <= sourceLines[line - 1].length + 1) Object.assign(place, { from, to });
  }

  const near = hash?.text?.trim();
  let reason = near ? `Mermaid did not expect “${near.slice(0, 40)}” here.` : 'Mermaid cannot read this line.';
  if (inLabel) reason = 'a label is not closed, or has a bracket or quote inside. Put such text in double quotes.';
  else if (atEnd && expected.includes("'end'")) reason = 'the code stops before a block is closed. Add “end”.';
  else if (atEnd || hash?.token === 'NEWLINE' || hash?.token === 'NL') reason = 'this line is not finished.';
  return { message: `Line ${line}: ${reason}`, details: message, place };
}
