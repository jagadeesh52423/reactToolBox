// Only retry rejected input. Semicolons can also be valid statement separators.
export function labelFallback(source: string) {
  if (/^\s*sequenceDiagram\b/.test(source)) {
    return source.replace(/^([ \t]*[^:\n]*(?:->>?|Note\b)[^:\n]*:)(.*)$/gim,
      (_, prefix, message: string) => prefix + message.replace(/;(?=[ \t]+[^;\n]*$)/g, '#59;'));
  }
  if (/^\s*stateDiagram(?:-v2)?\b/.test(source)) {
    return source.replace(/^([ \t]*[\w-]+[ \t]*:)(.*:.*)$/gm,
      (_, prefix, description: string) => prefix + description.replaceAll(':', '#58;'));
  }
  return source;
}
