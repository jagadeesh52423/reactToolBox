export type BatchFormat = 'lines' | 'comma' | 'json';

export function formatIdBatch(ids: readonly string[], format: BatchFormat) {
  switch (format) {
    case 'json':
      return { text: JSON.stringify(ids, null, 2), filename: 'generated-ids.json', mimeType: 'application/json' };
    case 'comma':
      return { text: ids.join(','), filename: 'generated-ids.csv', mimeType: 'text/csv' };
    case 'lines':
      return { text: ids.join('\n'), filename: 'generated-ids.txt', mimeType: 'text/plain' };
  }
}
