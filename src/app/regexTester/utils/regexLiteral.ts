// As in JavaScript, a slash inside the source is escaped or in [...]; "/api/users/" is a path.
const LITERAL_PATTERN = /^\/((?:\\.|\[(?:\\.|[^\]\\])*\]|[^\\/[])+)\/([gimsu]*)$/;

/** Reads "/source/flags" as pasted from code; null when the text is not of that form. */
export function readRegexLiteral(text: string): { source: string; flags: string } | null {
    const [, source, flags] = LITERAL_PATTERN.exec(text) ?? [];
    if (source === undefined || new Set(flags).size !== flags.length) return null;
    return { source, flags };
}
