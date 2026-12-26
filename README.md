# React ToolBox 🧰

A comprehensive collection of web-based developer tools built with Next.js, React, and TypeScript. This toolbox provides essential utilities for web developers, designers, and anyone working with data formats, colors, and code.

## 🚀 Features & Tools

### 🎨 **Color Picker**
Advanced color selection and manipulation tool with multiple input methods:
- **Multiple Color Spaces**: HEX, RGB, HSL, HSV support with real-time conversion
- **Interactive Color Wheel**: Intuitive hue selection with visual feedback
- **Palettes**: Material, pastel, vintage and neon colors, and CSS named colors
- **Color Harmony**: Generate complementary, analogous, and triadic color schemes
- **Eyedropper Tool**: Sample colors directly from your screen (supported browsers)
- **Random Color Generator**: Generate random colors with one click
- **Copy Functionality**: Copy colors in any format to clipboard
- **Color History**: Save and reuse favorite colors

### 📊 **JSON Visualizer**
Interactive JSON viewer and editor with advanced features:
- **Tree View Visualization**: Collapsible/expandable JSON structure
- **Advanced Search**: Fuzzy search with filtering capabilities
- **Schema Validation**: Check the document against a local JSON Schema (Draft 7)
- **Edit Capabilities**: Modify JSON values inline
- **Search & Filter**: Hide non-matching nodes for better focus
- **Export Options**: Download modified JSON

### 🔄 **JSON Compare**
Powerful JSON comparison tool:
- **Visual Diff**: Side-by-side comparison with color-coded differences
- **Word-Level Diff**: Precise change detection
- **Tree Structure**: Navigate differences in hierarchical view
- **Export Results**: Save comparison results

### ✂️ **Text Compare**
Text comparison utility for finding differences:
- **Line-by-Line Diff**: Visual comparison of text files
- **Highlighting**: Color-coded additions, deletions, and modifications
- **Multiple Formats**: Support various text formats

### 🏷️ **HTML Formatter**
Clean and format HTML code:
- **Pretty Print**: Format HTML with proper indentation
- **Syntax Highlighting**: Colored HTML syntax display
- **Copy to Clipboard**: Easy copying of formatted code
- **Validation**: Lists unclosed and mismatched tags

### 📊 **Mermaid Editor**
Advanced diagram creation tool:
- **Live Preview**: Real-time diagram rendering
- **Code and Style steps**: Write the diagram in Code, then open Style to click a flowchart node or arrow and change it
  - Fill, border, line and text colors, border and line width, and arrow labels
  - Shift-click or **Select all** for bulk styling
  - Undo and redo
- **Normal and Gradient**: Switch diagram colors in **Standard** without moving anything
- **Background Customization**: Set custom background colors for diagrams
- **Auto-render**: Diagrams render automatically on page load
- Open the render mode menu and select **Documentation** for a light paper background, slate lines and muted orange notes.
- **Auto architecture** in Documentation arranges compatible `flowchart LR` diagrams with one service subgraph into clients, service components and dependencies. Connect clients to internal endpoints and the subgraph to external systems. Select **Native Mermaid** instead of **Auto layout** to trace arrows directly to individual endpoints.
- Try the **Order review** sample in Documentation to see swimlanes. They need two or more flat subgraphs, directed arrows and no loops, and support rectangular steps, diamonds, multiline labels and hexadecimal fill and stroke colors.
- **Export** copies or downloads the diagram as SVG at its natural size or PNG at twice that size, independent of preview zoom.
- **Sample Diagrams**: Quick start with pre-built examples
- **Load**: Open a Mermaid file or paste code

#### Documentation layouts

Select **Documentation** to automatically arrange supported Mermaid diagrams. Use one statement per line. Select **Standard** for native Mermaid layout and styling.

- Sequence diagrams support declared participants, messages (`->>` and `-->>`), notes and RGB sections. Begin a section with a note spanning the first and last participants to name it. A final full-width note after the sections becomes a footer.
- State diagrams support `stateDiagram-v2` with an initial transition and a single state branching to outcomes. State descriptions and quoted aliases can contain `<br/>`. Notes attached to the central state appear below the diagram.
- Entity diagrams use up to three columns. A single `PARENT ||--o{ CHILD` relationship with one parent PK and one child FK gets a field-level connector. Additional relationships or ambiguous keys use native Mermaid.
- Top-down flows with flat subgraphs and directed, acyclic connections automatically use swimlanes. A step styled with `stroke-width:2px` emphasizes its outgoing arrows.

Optional comments go on separate lines. Message numbers start at 1 and exclude notes. Repeat a comment to add another note or highlight.

| Comment | Effect |
| --- | --- |
| `%% @highlight API` | Emphasize participant API or the transition into state API |
| `%% @accent 2,5` | Color sequence messages 2 and 5 orange |
| `%% @blue 3,6` | Color sequence messages 3 and 6 blue |
| `%% @dashed CANCELLED` | Dash the outcome and its incoming transition |
| `%% @schema sales` | Prefix ER table titles with sales |
| `%% @table orders Unique (customer_id, date)` | Append an annotation to the orders table |
| `%% @footer Retries stop after three attempts.` | Add a footer to a supported sequence, state, ER or swimlane layout |

Comments only affect the supported custom layouts. Mermaid handles other diagrams directly. Table annotations are displayed as written and do not change the schema.

### 📝 **Text Utilities**
Collection of text transformation tools:
- **Case Conversion**: Transform text between different cases
- **Text Processing**: Various text manipulation utilities
- **Line Tools**: Sort lines, remove duplicate lines and remove empty lines
- **Find & Replace**: Takes text literally; turn on **Regular expression** (off by default) to use patterns

### 🔤 **Text Case Converter**
Convert text between different case formats:
- **Multiple Cases**: camelCase, PascalCase, snake_case, kebab-case, and more
- **Bulk Processing**: Convert large amounts of text at once

### SHA-256 Checksum
Hash UTF-8 text or raw file bytes locally using Web Crypto. Paste a hexadecimal checksum to compare. Files are limited to 64 MiB because the browser reads the entire file into memory. Requires HTTPS or localhost.

### 🔐 **Base64 Codec**
Encode and decode Base64 text and files:
- **Text Mode**: Encode/decode arbitrary text to/from Base64
- **File Mode**: Drag-and-drop file encoding
- **Copy & Download**: One-click copy or download results
- **Binary Content**: Download decoded content that is not text as a file

### ⏰ **Cron Parser**
Parse and debug cron expressions:
- **Expression Breakdown**: Human-readable explanation of each field
- **Next Runs Preview**: See upcoming scheduled execution times
- **Validation**: Instant feedback on invalid expressions

### ┼ **Table Converter & Editor**

Convert CSV, JSON, YAML, and plain-text tables in one workspace.

- Detect the source format automatically or select it explicitly. CSV supports comma, tab, semicolon, and pipe delimiters.
- Convert directly or edit rows and columns in a grid. Plain-text input supports box-drawing, ASCII, and Markdown tables.
- Copy or download output as CSV, JSON, YAML, box-drawing, ASCII, Markdown, or Slack text. Reuse compatible output as the source for another conversion.
- Open `/textTable`. Existing `/csvConverter` links redirect to the merged tool.

### 📝 **Markdown Preview**
Live Markdown editor with instant preview:
- **Split Pane**: Side-by-side editing and rendered output
- **GitHub-Flavored Markdown**: Tables, task lists
- **Private**: Pictures, video and audio from other websites are not loaded in the preview
- **Export**: Download rendered HTML

### 🔗 **URL Inspector**
Take a URL apart and rebuild it. The URL is never opened or saved:
- **Query Parameters**: Edit decoded keys and values, add or remove parameters; the URL updates as you type
- **Tracking Tags**: Remove `utm_*`, `gclid`, `fbclid` and `msclkid` with one click
- **Components**: Protocol, hostname, port, path and fragment

### 🔍 **Regex Tester**
Test and debug regular expressions:
- **Live Matching**: Highlight matches in real-time as you type
- **Capture Groups**: Inspect named and numbered capture groups
- **Flag Controls**: Toggle global, case-insensitive, multiline flags

### 🪪 **JWT Decoder**
Read a token's header and payload locally, without verifying its signature:
- **Dates**: `exp`, `iat` and `nbf` as local time, and whether the token has expired or is not valid yet

### 🕐 **Timestamp Converter**
Convert between Unix timestamps and human-readable dates:
- **Bidirectional**: Unix epoch to date and date to epoch
- **Multiple Formats**: Seconds, milliseconds, microseconds, nanoseconds, ISO 8601
- **Timezone Support**: View conversions in different timezones

### 🆔 **UUID Generator**
Generate unique identifiers in bulk:
- **Multiple Formats**: UUID v4, nanoid, MongoDB ObjectId-style
- **Bulk Generation**: Generate many IDs at once
- **Copy to Clipboard**: One-click copy for each generated ID

## 🛠️ Technology Stack

- **Framework**: [Next.js 16](https://nextjs.org/) with App Router
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **UI Library**: [React 19](https://reactjs.org/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **Diagrams**: [Mermaid](https://mermaid.js.org/)
- **Code Highlighting**: Custom syntax highlighter
- **Deployment**: [Vercel](https://vercel.com/) ready

## 🚀 Getting Started

### Prerequisites
- Node.js 20.9+
- npm, yarn, pnpm, or bun

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/jagadeesh52423/reactToolBox.git
   cd reactToolBox
   ```

2. **Install dependencies**
   ```bash
   npm install
   # or
   yarn install
   # or
   pnpm install
   # or
   bun install
   ```

3. **Run the development server**
   ```bash
   npm run dev
   # or
   yarn dev
   # or
   pnpm dev
   # or
   bun dev
   ```

4. **Open in browser**
   Navigate to [http://localhost:3012](http://localhost:3012) to see the application.

### Optional settings

Set these in `.env.local` or in your host's settings:

- `NEXT_PUBLIC_SITE_URL`: the public address of the site, used for the sitemap and canonical links.
- `NEXT_PUBLIC_GA_ID`: a Google Analytics (GA4) measurement ID. Without it, no analytics code and no cookie banner are shown. Turn off "Enhanced measurement" in the property's web data stream first. Otherwise moves between tools count twice, and Google also receives the addresses of links that visitors click.

## 📁 Project Structure

```
src/
├── app/                          # Next.js App Router pages
│   ├── base64/                  # Base64 Codec
│   ├── checksum/                # SHA-256 Checksum
│   ├── colorPicker/             # Color Picker
│   ├── cronParser/              # Cron Parser
│   ├── csvConverter/            # Legacy redirect and conversion utilities
│   ├── htmlFormatter/           # HTML Formatter
│   ├── jsonCompare/             # JSON Compare
│   ├── jsonSchema/              # Legacy redirect and schema validation
│   ├── jsonVisualizer/          # JSON Visualizer
│   ├── jwtDecoder/              # JWT Decoder
│   ├── markdownPreview/         # Markdown Preview
│   ├── mermaidEditor/           # Mermaid Diagram Editor
│   ├── regexTester/             # Regex Tester
│   ├── svgEditor/               # Legacy redirect to the Mermaid Editor
│   ├── textCompare/             # Text Compare
│   ├── textTable/               # Table Converter & Editor
│   ├── textUtilities/           # Text Utilities
│   ├── timestampConverter/      # Timestamp Converter
│   ├── urlInspector/            # URL Inspector
│   ├── uuidGenerator/           # UUID Generator
│   └── globals.css              # Global styles
├── components/                  # Shared React components
│   └── ToolsNavigation.tsx      # Main navigation component
├── hooks/                       # Shared React hooks
└── lib/                         # Tool list, analytics and shared logic
```

## 🎯 Recent Enhancements

### v2.0.0 - Major Feature Updates
- **Mermaid Editor**: Complete overhaul with advanced styling controls and background customization
- **Color Picker**: Major upgrade with HSV support, color wheel, harmony tools, and eyedropper
- **JSON Visualizer**: Added fuzzy search and advanced filtering capabilities
- **UI/UX**: Improved layouts, grid/list toggles, and better user experience across all tools

### Key Improvements
- **Auto-render**: Mermaid diagrams now render automatically on page load
- **Multi-select**: Bulk styling operations in Mermaid Editor with Shift-click selection
- **Enhanced Search**: Fuzzy search and filtering in JSON Visualizer
- **Better Export**: SVG exports now preserve custom styling and background colors
- **Responsive Design**: Improved mobile and tablet experience

## 🔧 Development

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm test` - Run utility regression tests
- `npm run typecheck` - Check TypeScript types
- `npm run lint` - Run ESLint

### Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is open source and available under the [MIT License](LICENSE).

## 🤝 Acknowledgments

- Built with [Claude Code](https://claude.com/claude-code) - AI-powered development assistant
- Powered by Next.js and the React ecosystem
- UI components styled with Tailwind CSS
- Diagrams rendered with Mermaid.js

## 📞 Support

If you encounter any issues or have suggestions for new features, please [open an issue](https://github.com/jagadeesh52423/reactToolBox/issues) on GitHub.

---

**Made with ❤️ for developers by developers**
