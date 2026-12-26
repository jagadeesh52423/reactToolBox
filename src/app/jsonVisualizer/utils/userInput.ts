import { ExactNumber, parseExact } from '../../../lib/exactJson';

/** Segments of a typed path such as `["a.b"].c`, the form jsonPath() writes. */
export function splitPath(input: string): string[] {
    return (input.match(/\["(?:[^"\\]|\\.)*"\]|[^.[\]]+/g) ?? []).map(part => {
        if (!part.startsWith('[')) return part;
        try {
            return JSON.parse(part.slice(1, -1));
        } catch {
            return part; // A half-typed escape such as ["\u00"]
        }
    });
}

/** A number typed in a form. A number input also allows `007` and `.5`, which JSON does not. */
export function parseNumberInput(input: string): number | ExactNumber {
    const text = input.trim().replace(/^(-?)0+(?=\d)/, '$1').replace(/^(-?)\./, '$10.');
    try {
        const value = parseExact(text);
        if (typeof value === 'number' || value instanceof ExactNumber) return value;
    } catch {}
    return Number(input) || 0;
}
