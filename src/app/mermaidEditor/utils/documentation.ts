import { documentSchema } from './documentSchema';
import { documentSequence } from './documentSequence';
import { documentState } from './documentState';

export function renderDocumentation(source: string) {
  if (/^\s*%%\{/m.test(source)) return;
  const [header, ...statements] = source.split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('%%'));
  switch (header) {
    case 'sequenceDiagram': return documentSequence(source, statements);
    case 'stateDiagram-v2': return documentState(source, statements);
    case 'erDiagram': return documentSchema(source, statements);
  }
}
