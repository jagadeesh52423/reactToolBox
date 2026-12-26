import { HTMLToken, TokenType } from '../models/HTMLToken';
import { HTMLTagConfig } from '../config/HTMLTagConfig';

export interface HTMLSegment {
  kind: 'text' | 'tag' | 'comment' | 'raw';
  value: string;
  isClosed?: boolean; // "<g/>" in SVG or MathML; elsewhere a browser ignores the slash
}

// '<' only opens markup before a letter, '/', '!' or '?'; otherwise it is text.
const MARKUP_START = /<(?=[a-zA-Z/!?])/g;

// A browser reads no markup inside these
const RAW_TEXT_TAGS = new Set(['script', 'style', 'textarea', 'title', 'iframe', 'noembed', 'noframes', 'xmp']);

// Browsers may drop a line break, but not a space, between two East Asian characters or next to a zero-width space
const KEEPS_LINE_BREAK = /[\u2e80-\uffef]{2}|\u200b/;

const isSpace = (char: string | undefined) => char !== undefined && ' \t\n\f\r'.includes(char);

/** Reads attributes from `from` as a browser does; `end` is the index after the closing '>', or -1 if there is none. */
export function readAttributes(html: string, from: number): { attributes: Map<string, string>; end: number } {
  const attributes = new Map<string, string>();
  let pos = from;
  const skipSpaces = () => { while (isSpace(html[pos])) pos++; };

  while (pos < html.length) {
    if (html[pos] === '>') return { attributes, end: pos + 1 };
    if (html[pos] === '/' || isSpace(html[pos])) {
      pos++;
      continue;
    }

    const nameStart = pos++;
    while (pos < html.length && !'=/>'.includes(html[pos]) && !isSpace(html[pos])) pos++;
    const name = html.slice(nameStart, pos).toLowerCase();
    let value = '';
    skipSpaces();
    if (html[pos] === '=') {
      pos++;
      skipSpaces();
      const quote = html[pos];
      const valueStart = pos;
      if (quote === '"' || quote === "'") {
        pos = html.indexOf(quote, valueStart + 1);
        if (pos === -1) break;
        value = html.slice(valueStart + 1, pos++);
      } else {
        while (pos < html.length && html[pos] !== '>' && !isSpace(html[pos])) pos++;
        value = html.slice(valueStart, pos);
      }
    }
    if (!attributes.has(name)) attributes.set(name, value);
  }
  return { attributes, end: -1 };
}

/** Matches the start of a tag at `from`, up to the end of its name. */
function matchTagStart(html: string, from: number): RegExpExecArray | null {
  const tagStart = /<\/?([a-zA-Z][^ \t\n\f\r/>]*)/y;
  tagStart.lastIndex = from;
  return tagStart.exec(html);
}

function findRawTextEnd(html: string, from: number, name: string): number {
  const marker = /<!--(?!-*>)|-->|<(\/?)([a-z]+)(?=[ \t\n\f\r/>])/gi;
  marker.lastIndex = from;
  // In a script, "<!-- <script>" makes the next "</script>" part of the script
  let inComment = false;
  let inNestedScript = false;
  for (let match = marker.exec(html); match; match = marker.exec(html)) {
    const [text, slash, tagName] = match;
    if (!tagName) {
      inComment = name === 'script' && text !== '-->';
      inNestedScript &&= inComment;
    } else if (tagName.toLowerCase() === name) {
      if (slash && !inNestedScript) return match.index;
      inNestedScript = !slash && inComment;
    }
  }
  return html.length;
}

/**
 * Splits HTML into consecutive segments that join back to the input exactly. They are yielded one at a time,
 * because a list of all of them fills the browser's memory on a large file.
 * The content of a raw text element is one 'raw' segment; an unterminated tag or comment runs to the end.
 */
export function* splitHTML(html: string): Generator<HTMLSegment> {
  const endAfter = (terminator: string, from: number) => {
    const index = html.indexOf(terminator, from);
    return index === -1 ? html.length : index + terminator.length;
  };
  let inSvgOrMath = false;
  let pos = 0;

  while (pos < html.length) {
    MARKUP_START.lastIndex = pos;
    const start = MARKUP_START.exec(html)?.index ?? html.length;
    if (start > pos) yield { kind: 'text', value: html.slice(pos, start) };
    if (start === html.length) break;

    const tagStart = matchTagStart(html, start);
    if (!tagStart) {
      const isCData = inSvgOrMath && html.startsWith('<![CDATA[', start);
      if (isCData) {
        pos = endAfter(']]>', start);
      } else if (html.startsWith('<!--', start)) {
        const terminator = /--!?>/g;
        terminator.lastIndex = start + 2;
        pos = terminator.exec(html) ? terminator.lastIndex : html.length;
      } else {
        pos = endAfter('>', start);
      }
      const value = html.slice(start, pos);
      yield { kind: isCData || /^<!DOCTYPE/i.test(value) ? 'tag' : 'comment', value };
      continue;
    }

    const name = tagStart[1].toLowerCase();
    const { end } = readAttributes(html, start + tagStart[0].length);
    pos = end === -1 ? html.length : end;
    const value = html.slice(start, pos);
    const isOpening = value[1] !== '/';
    const isClosed: boolean = isOpening && inSvgOrMath && value.endsWith('/>');
    yield { kind: 'tag', value, isClosed };

    if (name === 'svg' || name === 'math') inSvgOrMath = isOpening && !value.endsWith('/>');
    else if (name === 'foreignobject') inSvgOrMath = !isOpening || isClosed;

    if (isOpening && !isClosed && RAW_TEXT_TAGS.has(name)) {
      const rawEnd = findRawTextEnd(html, pos, name);
      if (rawEnd > pos) yield { kind: 'raw', value: html.slice(pos, rawEnd) };
      pos = rawEnd;
    }
  }
}

/**
 * Tokenizer class for parsing HTML into tokens
 * Follows Single Responsibility Principle - only handles tokenization
 */
export class HTMLTokenizer {
  private tagConfig: HTMLTagConfig;

  constructor() {
    this.tagConfig = HTMLTagConfig.getInstance();
  }

  /**
   * Tokenizes HTML string into an array of tokens
   * @param html - The HTML string to tokenize
   * @returns Array of HTMLToken objects
   */
  public tokenize(html: string): HTMLToken[] {
    const tokens: HTMLToken[] = [];
    let spaceBefore = false;
    // Element whose content is being copied as written, and how many of its name are open
    let verbatimTag = '';
    let depth = 0;
    let verbatim = '';

    const endVerbatim = () => {
      if (verbatim) tokens.push({ type: TokenType.RAW_TEXT, content: verbatim, tagName: verbatimTag });
      verbatimTag = '';
      verbatim = '';
    };

    for (const { kind, value, isClosed } of splitHTML(html)) {
      const token: HTMLToken | null = kind === 'tag' ? this.parseTag(value) : null;

      if (verbatimTag) {
        if (token?.tagName === verbatimTag && !isClosed) depth += token.type === TokenType.TAG_CLOSE ? -1 : 1;
        if (depth > 0) {
          verbatim += value;
          continue;
        }
        endVerbatim();
      }

      if (kind === 'raw') {
        tokens.push({ type: TokenType.RAW_TEXT, content: value, tagName: tokens[tokens.length - 1].tagName });
      } else if (kind === 'text') {
        // HTML whitespace only: a non-breaking space is content.
        const text = value.replace(/[ \t\n\f\r]+/g, (space, offset: number) => {
          const around = value.charAt(offset - 1) + value.charAt(offset + space.length);
          return space.includes('\n') && KEEPS_LINE_BREAK.test(around) ? '\n' : ' ';
        });
        const content = text.replace(/^[ \n]|[ \n]$/g, '');
        if (!content) {
          spaceBefore = true;
          continue;
        }
        tokens.push({ type: TokenType.TEXT, content, spaceBefore: spaceBefore || isSpace(text[0]) });
        spaceBefore = isSpace(text[text.length - 1]);
        continue;
      } else {
        tokens.push({ ...(token ?? { type: TokenType.COMMENT, content: value }), spaceBefore });
        if (token && !isClosed && this.keepsWhitespace(token)) {
          verbatimTag = token.tagName!;
          depth = 1;
        }
      }
      spaceBefore = false;
    }
    endVerbatim();

    return tokens;
  }

  private keepsWhitespace({ type, tagName = '', content }: HTMLToken): boolean {
    if (!tagName || type === TokenType.TAG_CLOSE || this.tagConfig.isSelfClosing(tagName)) return false;
    if (tagName === 'pre' || tagName === 'listing') return true;
    const { attributes } = readAttributes(content, tagName.length + 1);
    return attributes.get('xml:space') === 'preserve'
      || /white-space(?:-collapse)?\s*:\s*(?:pre|break-spaces)/i.test(attributes.get('style') ?? '');
  }

  /**
   * Parses a tag string into a token
   */
  private parseTag(tag: string): HTMLToken {
    // DOCTYPE declaration
    if (/^<!DOCTYPE/i.test(tag)) {
      return { type: TokenType.DOCTYPE, content: tag };
    }

    const tagName = matchTagStart(tag, 0)?.[1].toLowerCase();

    // CDATA section or an unterminated tag
    if (!tagName || !tag.endsWith('>')) {
      return { type: TokenType.TEXT, content: tag };
    }

    // Closing tag
    if (tag.startsWith('</')) {
      return {
        type: TokenType.TAG_CLOSE,
        content: tag,
        tagName,
        displayType: this.tagConfig.getDisplayType(tagName),
      };
    }

    // Opening or self-closing tag
    const isSelfClosing = tag.endsWith('/>') || this.tagConfig.isSelfClosing(tagName);

    return {
      type: isSelfClosing ? TokenType.TAG_SELF_CLOSING : TokenType.TAG_OPEN,
      content: tag,
      tagName,
      displayType: this.tagConfig.getDisplayType(tagName),
      attributes: tag.slice(tagName.length + 1, tag.endsWith('/>') ? -2 : -1).trim(),
    };
  }
}
