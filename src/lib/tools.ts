export type ToolCategory = 'Data & JSON' | 'Text' | 'Web & Code' | 'Design & Visual' | 'Utilities';

export interface Tool {
  name: string;
  path: string;
  description: string;
  icon: string;
  category: ToolCategory;
}

export const tableTool = {
  name: 'Table Converter & Editor',
  path: '/textTable',
  description: 'Convert CSV, JSON, YAML, and plain-text tables. Edit rows and columns in a grid.',
  icon: '┼',
  category: 'Data & JSON',
} satisfies Tool;

export const tools: Tool[] = [
  {
    name: 'JSON Visualizer',
    path: '/jsonVisualizer',
    description: 'Interactive JSON viewer with search and edit capabilities',
    icon: '{ }',
    category: 'Data & JSON',
  },
  {
    name: 'JSON Compare',
    path: '/jsonCompare',
    description: 'Compare two JSON objects and see their differences',
    icon: '⇄',
    category: 'Data & JSON',
  },
  tableTool,
  {
    name: 'Text Compare',
    path: '/textCompare',
    description: 'Compare two text snippets and see their differences',
    icon: '≎',
    category: 'Text',
  },
  {
    name: 'Text Utilities',
    path: '/textUtilities',
    description: 'Text transformations, case conversion, encoding, and more',
    icon: 'Aa',
    category: 'Text',
  },
  {
    name: 'Markdown Preview',
    path: '/markdownPreview',
    description: 'Live markdown editor with rendered preview',
    icon: 'MD',
    category: 'Text',
  },
  {
    name: 'URL Inspector',
    path: '/urlInspector',
    description: 'Decode, edit and rebuild URLs and query parameters',
    icon: '%',
    category: 'Web & Code',
  },
  {
    name: 'HTML Formatter',
    path: '/htmlFormatter',
    description: 'Format and beautify HTML code with syntax highlighting',
    icon: '</>',
    category: 'Web & Code',
  },
  {
    name: 'Regex Tester',
    path: '/regexTester',
    description: 'Test and debug regular expressions with live matching',
    icon: '.*',
    category: 'Web & Code',
  },
  {
    name: 'JWT Decoder',
    path: '/jwtDecoder',
    description: 'Inspect JWT headers and payloads locally without verifying signatures',
    icon: 'JWT',
    category: 'Web & Code',
  },
  {
    name: 'Base64 Codec',
    path: '/base64',
    description: 'Encode and decode Base64 text and files',
    icon: 'B64',
    category: 'Web & Code',
  },
  {
    name: 'Color Picker',
    path: '/colorPicker',
    description: 'Advanced color selection tool with format conversion',
    icon: '#',
    category: 'Design & Visual',
  },
  {
    name: 'Mermaid Editor',
    path: '/mermaidEditor',
    description: 'Create beautiful diagrams with Mermaid syntax and download as SVG',
    icon: '↳',
    category: 'Design & Visual',
  },
  {
    name: 'Cron Parser',
    path: '/cronParser',
    description: 'Parse cron expressions and see next run times',
    icon: '◷',
    category: 'Utilities',
  },
  {
    name: 'SHA-256 Checksum',
    path: '/checksum',
    description: 'Hash text or files locally and compare checksums',
    icon: '256',
    category: 'Utilities',
  },
  {
    name: 'UUID Generator',
    path: '/uuidGenerator',
    description: 'Generate UUIDs, nanoids, and other unique IDs',
    icon: '#!',
    category: 'Utilities',
  },
  {
    name: 'Timestamp Converter',
    path: '/timestampConverter',
    description: 'Convert between Unix timestamps and date formats',
    icon: 'Ts',
    category: 'Utilities',
  },
];

export const categoryOrder: ToolCategory[] = [
  'Data & JSON',
  'Text',
  'Web & Code',
  'Design & Visual',
  'Utilities',
];

const aliases: Record<string, string> = {
  '/jsonVisualizer': 'pretty print format beautify tree validate json schema ajv draft-07 validation linter check',
  '/jsonCompare': 'diff merge',
  '/textCompare': 'diff lines words',
  [tableTool.path]: 'csv converter csvconverter text table editor texttable yml spreadsheet tsv delimiter markdown slack ascii box drawing grid',
  '/textUtilities': 'word count find replace regex regular expression sort lines remove duplicates empty lines trim camelcase pascalcase snake_case kebab-case',
  '/markdownPreview': 'markdown to html export',
  '/timestampConverter': 'epoch milliseconds microseconds nanoseconds time timezone',
  '/cronParser': 'schedule crontab quartz',
  '/urlInspector': 'uri percent encode querystring link utm',
  '/colorPicker': 'hex rgb hsl contrast gradient',
  '/jwtDecoder': 'json web token bearer claims base64url exp expiry expired expiration date',
  '/base64': 'decode file download binary data url',
  '/checksum': 'sha256sum sha 256 digest fingerprint',
  '/uuidGenerator': 'guid random',
  '/mermaidEditor': 'flowchart sequence graph',
};

export function getFavoriteToolPaths(saved: unknown): string[] {
  if (!Array.isArray(saved)) return [];

  const savedPaths = new Set(saved);
  if (savedPaths.has('/csvConverter')) savedPaths.add(tableTool.path);
  return tools.filter(tool => savedPaths.has(tool.path)).map(tool => tool.path);
}

export function searchTools(query: string, favorites: string[] = []) {
  const words = query.toLowerCase().trim().split(/\s+/);
  return tools.map(tool => {
    const title = tool.name.toLowerCase();
    const text = [title, tool.description, tool.category, aliases[tool.path]].join(' ').toLowerCase();
    const matches = words.every(word => text.includes(word));
    const score = words.filter(word => word && title.includes(word)).length * 2 + Number(favorites.includes(tool.path));
    return { tool, matches, score };
  }).filter(item => item.matches).sort((a, b) => b.score - a.score).map(item => item.tool);
}
