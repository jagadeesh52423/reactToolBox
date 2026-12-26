import { IHTMLHighlighter } from './IHTMLHighlighter';
import { splitHTML } from '../parsers/HTMLTokenizer';

const COMMENT_CLASS = 'text-slate-600 dark:text-slate-400';
const DOCTYPE_CLASS = 'font-semibold text-violet-700 dark:text-violet-300';
const TAG_CLASS = 'font-semibold text-blue-700 dark:text-blue-300';
const NAME_CLASS = 'text-violet-700 dark:text-violet-300';
const EQUALS_CLASS = 'text-slate-600 dark:text-slate-300';
const VALUE_CLASS = 'text-emerald-700 dark:text-emerald-300';

// Longer output is shown without colors: the page would freeze on that many elements
const MAX_HIGHLIGHTED_LENGTH = 300_000;

// Attribute name, '=' with its value, or anything else; every character is consumed, so it stays linear.
const ATTRIBUTE_PART = /([^\s=/>"']+)(?=\s*=)|(=\s*)("[^"]*"|'[^']*'|[^\s>]+)|[^\s=/>"']+|\s+|[\s\S]/g;

/**
 * Basic HTML syntax highlighter
 * Implements Strategy pattern for highlighting
 */
export class BasicHTMLHighlighter implements IHTMLHighlighter {
  public getName(): string {
    return 'Basic HTML Highlighter';
  }

  public highlight(html: string): string {
    if (html.length > MAX_HIGHLIGHTED_LENGTH) return this.escapeHtml(html);

    return [...splitHTML(html)]
      .map(({ kind, value }) => {
        if (kind === 'comment') return this.span(COMMENT_CLASS, value);
        if (kind === 'tag') return this.highlightTag(value);
        return this.escapeHtml(value);
      })
      .join('');
  }

  /**
   * Escapes HTML special characters
   */
  private escapeHtml(html: string): string {
    return html
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  private span(className: string, text: string): string {
    return `<span class="${className}">${this.escapeHtml(text)}</span>`;
  }

  private highlightTag(tag: string): string {
    if (/^<!DOCTYPE/i.test(tag)) return this.span(DOCTYPE_CLASS, tag);

    const start = /^<\/?[a-zA-Z][^\s/>]*/.exec(tag)?.[0];
    if (!start || !tag.endsWith('>')) return this.escapeHtml(tag);

    const attributes = tag.slice(start.length, -1).replace(
      ATTRIBUTE_PART,
      (part, name?: string, equals?: string, value?: string) => {
        if (name) return this.span(NAME_CLASS, name);
        if (equals) return this.span(EQUALS_CLASS, equals) + this.span(VALUE_CLASS, value!);
        return this.escapeHtml(part);
      }
    );

    return this.span(TAG_CLASS, start) + attributes + this.span(TAG_CLASS, '>');
  }
}
