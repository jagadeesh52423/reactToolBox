/** Repairs line breaks and raw control characters inside strings, and joins the lines. */
export function fixCommonJsonIssues(json: string): string {
  const lines = json.split(/\r?\n/);
  let result = '';
  let inString = false;
  let escapeNext = false;

  for (let i = 0; i < lines.length; i++) {
    for (const char of lines[i]) {
      if (escapeNext) {
        result += char;
        escapeNext = false;
        continue;
      }

      if (char === '\\') escapeNext = true;
      else if (char === '"') inString = !inString;

      // A tab is legal between tokens, but not inside a string.
      result += inString && char < ' ' ? JSON.stringify(char).slice(1, -1) : char;
    }

    if (i < lines.length - 1) {
      result += inString ? '\\n' : ' ';
    }
  }

  return result;
}
