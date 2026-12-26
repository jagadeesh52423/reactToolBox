export interface Parameter {
  key: string;
  value: string;
  original?: string;
}

export function inspectUrl(input: string) {
  const raw = input.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (!/^https?:\/\//i.test(raw) || !['https:', 'http:'].includes(url.protocol)) return null;
    const hashIndex = raw.indexOf('#');
    const fragment = hashIndex < 0 ? '' : raw.slice(hashIndex);
    const beforeHash = hashIndex < 0 ? raw : raw.slice(0, hashIndex);
    const queryIndex = beforeHash.indexOf('?');
    const base = queryIndex < 0 ? beforeHash : beforeHash.slice(0, queryIndex);
    const query = queryIndex < 0 ? '' : beforeHash.slice(queryIndex + 1);
    const parameters: Parameter[] = query.split('&').filter(Boolean).map(original => {
      // Prefix a delimiter so a literal leading question mark stays in the key.
      const [key, value] = new URLSearchParams('&' + original).entries().next().value!;
      return { key, value, original };
    });
    return { url, base, fragment, parameters };
  } catch {
    return null;
  }
}

export function rebuildUrl(base: string, fragment: string, parameters: Parameter[]) {
  // Keep the original encoding and flag syntax for untouched parameters.
  const query = parameters.map(({ key, value, original }) =>
    original ?? new URLSearchParams([[key, value]]).toString()
  ).join('&');
  return base + (query ? '?' + query : '') + fragment;
}

export const isTracker = (parameter: Parameter) => /^(utm_.*|gclid|fbclid|msclkid)$/i.test(parameter.key);
