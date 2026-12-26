import { IHTMLFormatter } from './IHTMLFormatter';
import { HTMLToken, FormatOptions, TokenType } from '../models/HTMLToken';
import { HTMLTagConfig } from '../config/HTMLTagConfig';
import { readAttributes } from '../parsers/HTMLTokenizer';

// Inline styles that stop an element from being laid out as a block
const NOT_BLOCK_STYLE = /(?:^|;)\s*(?:float\s*:|position\s*:\s*(?:absolute|fixed)|display\s*:\s*(?!(?:block|flex|grid|list-item|flow-root|table)\s*(?:[;!]|$)))/i;

// Only cells and captions hold content; a browser moves anything else between these tags out of the table
const TABLE_STRUCTURE = new Set(['table', 'colgroup', 'thead', 'tbody', 'tfoot', 'tr']);

// Browsers flatten elements nested deeper than this, and indenting them would freeze the page
const MAX_DEPTH = 512;

// Characters of indentation; later lines get none, or a large and deep file would crash the tab
const MAX_INDENTATION = 20_000_000;

/**
 * Standard HTML formatter implementing the Strategy pattern
 *
 * Changes only whitespace a browser does not render: a line break is added where the source
 * already had whitespace or next to a block element, and raw text is copied as written.
 */
export class StandardHTMLFormatter implements IHTMLFormatter {
  private readonly tagConfig = HTMLTagConfig.getInstance();

  public getName(): string {
    return 'Standard Formatter';
  }

  public format(tokens: HTMLToken[], options: FormatOptions): string {
    const { closeOf, ignored } = this.matchTags(tokens);
    const openOf = new Map([...closeOf].map(([open, close]) => [close, open]));

    // Block tags whose surrounding whitespace is certainly not rendered
    const isEdge = tokens.map((token, index) => this.isBlockTag(token) && !ignored.has(index)
      && this.isLaidOutAsBlock(tokens[openOf.get(index) ?? index]));

    // Tokens that belong on their own line, and how many of them precede each index
    const ownLine = tokens.map((token) => this.isBlockTag(token) || this.isInvisible(token));
    const ownLineCount = [0];
    ownLine.forEach((isOwnLine) => ownLineCount.push(ownLineCount[ownLineCount.length - 1] + Number(isOwnLine)));
    const isExpanded = (open: number) => ownLineCount[closeOf.get(open)!] > ownLineCount[open + 1];

    const touchesBlockBefore = this.touchesBlock(tokens, isEdge);
    const touchesBlockAfter = this.touchesBlock([...tokens].reverse(), [...isEdge].reverse()).reverse();

    const indent = ' '.repeat(options.indentSize);
    let level = 0;
    let indentation = 0;
    let result = '';

    tokens.forEach((token, index) => {
      const open = openOf.get(index);
      if (open !== undefined && isExpanded(open)) level--;

      const previous = tokens[index - 1];
      // Nothing may be added next to raw text
      const isRawEdge = token.type === TokenType.RAW_TEXT || previous?.type === TokenType.RAW_TEXT;

      if (previous && !isRawEdge) {
        const keepsOneLine = (closeOf.has(index - 1) && !isExpanded(index - 1))
          || (open !== undefined && !isExpanded(open));
        const canBreak = token.spaceBefore || touchesBlockBefore[index - 1] || touchesBlockAfter[index];
        const wantsBreak = ownLine[index - 1] || ownLine[index]
          || (closeOf.has(index - 1) && isExpanded(index - 1))
          || (open !== undefined && isExpanded(open));

        if (canBreak && wantsBreak && !keepsOneLine) {
          const lineIndent = indentation < MAX_INDENTATION ? indent.repeat(level) : '';
          indentation += lineIndent.length;
          result += '\n' + lineIndent;
        } else if (token.spaceBefore && !isEdge[index] && !isEdge[index - 1]) {
          result += ' ';
        }
      }

      result += token.content;
      // Only tags with a closing tag indent, so void and unclosed ones such as <br> or <li> do not count
      if (closeOf.has(index) && isExpanded(index) && ++level > MAX_DEPTH) {
        throw new Error(`tags are nested more than ${MAX_DEPTH} levels deep`);
      }
    });

    return result;
  }

  /**
   * Maps each opening tag that has a closing tag to that tag's index; unclosed and stray tags are left out.
   * `ignored` holds the tags a browser drops or moves: stray closing tags, nested forms, table parts outside a
   * table, and the tags of a table with content outside its cells, which a browser puts before the table.
   */
  private matchTags(tokens: HTMLToken[]): { closeOf: Map<number, number>; ignored: Set<number> } {
    const closeOf = new Map<number, number>();
    const ignored = new Set<number>();
    const stack: number[] = [];
    const openCount = new Map<string, number>();
    const isOpen = (name: string) => Boolean(openCount.get(name));
    // Rows or cells pasted without their table are still formatted as such
    const first = tokens.find((token) => !this.isInvisible(token));
    const isTableFragment = this.tagConfig.isTablePart(first?.tagName ?? '');
    const tables: { tags: number[]; hasMisplaced: boolean }[] = [];

    tokens.forEach((token, index) => {
      const name = token.tagName ?? '';
      const isTableTag = name === 'table' || this.tagConfig.isTablePart(name);
      const parent = tokens[stack[stack.length - 1]]?.tagName ?? '';
      if (name === 'table' && token.type === TokenType.TAG_OPEN) tables.push({ tags: [], hasMisplaced: false });
      const table = tables[tables.length - 1];
      if (table && isTableTag) {
        table.tags.push(index);
      } else if (table && TABLE_STRUCTURE.has(parent) && name !== 'form' && token.type !== TokenType.TAG_CLOSE
        && !this.isInvisible(token)) {
        table.hasMisplaced = true;
      }

      const isOpening = token.type === TokenType.TAG_OPEN || token.type === TokenType.TAG_SELF_CLOSING;
      if (isOpening && ((name === 'form' && isOpen(name))
        || (this.tagConfig.isTablePart(name) && !isOpen('table') && !isTableFragment))) {
        ignored.add(index);
      } else if (token.type === TokenType.TAG_OPEN) {
        stack.push(index);
        openCount.set(name, (openCount.get(name) ?? 0) + 1);
      } else if (token.type === TokenType.TAG_CLOSE) {
        if (!isOpen(name)) {
          ignored.add(index);
          return;
        }
        let open: number;
        do {
          open = stack.pop()!;
          openCount.set(tokens[open].tagName!, openCount.get(tokens[open].tagName!)! - 1);
        } while (tokens[open].tagName !== name);
        closeOf.set(open, index);
        if (name === 'table' && tables.pop()?.hasMisplaced) table.tags.forEach((tag) => ignored.add(tag));
      }
    });
    tables.filter(({ hasMisplaced }) => hasMisplaced).forEach(({ tags }) => tags.forEach((tag) => ignored.add(tag)));

    return { closeOf, ignored };
  }

  /**
   * For each token: is it, or is it reachable through invisible tokens from, a block edge or the
   * document edge? Whitespace there is not rendered.
   */
  private touchesBlock(tokens: HTMLToken[], isEdge: boolean[]): boolean[] {
    let touches = true;
    return tokens.map((token, index) => {
      if (isEdge[index]) touches = true;
      else if (!this.isInvisible(token)) touches = false;
      return touches;
    });
  }

  private isBlockTag(token: HTMLToken): boolean {
    return token.type !== TokenType.RAW_TEXT && this.tagConfig.isBlockBoundary(token.tagName ?? '');
  }

  /**
   * False for a block tag that is hidden or taken out of the flow, so that the text around it may join up,
   * and for <summary>: Firefox shows a space after its marker.
   */
  private isLaidOutAsBlock({ tagName = '', content }: HTMLToken): boolean {
    const { attributes } = readAttributes(content, tagName.length + 1);
    return tagName !== 'dialog' && tagName !== 'summary' && !attributes.has('hidden') && !attributes.has('popover')
      && !NOT_BLOCK_STYLE.test(attributes.get('style') ?? '');
  }

  private isInvisible(token: HTMLToken): boolean {
    return token.type === TokenType.COMMENT || token.type === TokenType.DOCTYPE
      || this.tagConfig.isInvisible(token.tagName ?? '');
  }
}
