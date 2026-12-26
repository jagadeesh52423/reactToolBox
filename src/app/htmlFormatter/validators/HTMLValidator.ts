import { HTMLToken, TokenType } from '../models/HTMLToken';
import { readAttributes } from '../parsers/HTMLTokenizer';

/**
 * Validation error model
 */
export interface ValidationError {
  type: 'error' | 'warning' | 'info';
  message: string;
  line?: number;
  tagName?: string;
  suggestion?: string;
}

/**
 * Validation result model
 */
export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationError[];
  info: ValidationError[];
}

const CELL_ENDED_BY = 'td th tr tbody tfoot';

// Start tags that end an element still open, after the "optional tags" rules of the HTML standard.
// Each entry lists its own name, which keeps the run of such elements on the stack short.
const ENDED_BY = new Map(Object.entries({
  p: 'address article aside blockquote details dialog div dl fieldset figcaption figure footer form '
    + 'h1 h2 h3 h4 h5 h6 header hgroup hr main menu nav ol p pre search section table ul',
  li: 'li',
  dt: 'dt dd',
  dd: 'dt dd',
  rt: 'rt rp',
  rp: 'rt rp',
  optgroup: 'optgroup hr',
  option: 'option optgroup hr',
  caption: 'caption colgroup thead tbody tfoot tr',
  colgroup: 'caption colgroup thead tbody tfoot tr',
  thead: 'thead tbody tfoot',
  tbody: 'tbody tfoot',
  tfoot: 'tbody tfoot',
  tr: 'tr tbody tfoot',
  td: CELL_ENDED_BY,
  th: CELL_ENDED_BY,
  head: 'head body',
}).map(([name, enders]) => [name, new Set(enders.split(' '))]));

// Elements whose end tag may also be left out where their parent ends (not <dt> or <thead>)
const ENDS_WITH_PARENT = new Set(
  'body caption colgroup dd head html li optgroup option p rp rt tbody td tfoot th tr'.split(' '),
);
// Parents, besides custom elements, that need the </p>
const NEEDS_END_OF_P = new Set(['a', 'audio', 'del', 'ins', 'map', 'noscript', 'video']);

// Direct children a parent may not have; what may not be in a <p> ends it instead (ENDED_BY)
const INVALID_NESTING: Record<string, string[]> = {
  a: ['a'], // No nested anchors
  button: ['a', 'button'], // No buttons inside anchors or buttons
  form: ['form'], // No nested forms
  label: ['label'], // No nested labels
};

const endsWithParent = (name: string, parent = '') =>
  ENDS_WITH_PARENT.has(name) && !(name === 'p' && (NEEDS_END_OF_P.has(parent) || parent.includes('-')));

const addTo = (counts: Map<string, number>, name: string, by: number) => counts.set(name, (counts.get(name) ?? 0) + by);

interface OpenElement {
  name: string;
  strayEndTag?: ValidationError; // an end tag nothing matched, met where this element's own could be
}

/**
 * HTML Validator class
 * Validates HTML structure, nesting, attributes, and best practices
 */
export class HTMLValidator {
  private errors: ValidationError[] = [];
  private warnings: ValidationError[] = [];
  private info: ValidationError[] = [];

  /**
   * Validates HTML tokens and returns comprehensive validation result
   */
  public validate(tokens: HTMLToken[]): ValidationResult {
    this.reset();

    // Run all validation checks
    this.validateTags(tokens);
    this.validateRequiredAttributes(tokens);
    this.validateDeprecatedTags(tokens);
    this.validateAccessibility(tokens);
    this.validateSEO(tokens);

    return {
      valid: this.errors.length === 0,
      errors: this.errors,
      warnings: this.warnings,
      info: this.info,
    };
  }

  private reset(): void {
    this.errors = [];
    this.warnings = [];
    this.info = [];
  }

  private attributesOf(token: HTMLToken): Map<string, string> {
    return readAttributes(token.content, token.tagName!.length + 1).attributes;
  }

  /**
   * Validates that tags are matched, closed and properly nested, with one error for each mistake
   */
  private validateTags(tokens: HTMLToken[]): void {
    const stack: OpenElement[] = [];
    const open = new Map<string, number>();
    // End tags still to come for elements already reported as left open
    const reported = new Map<string, number>();
    // Their start tags may be left out as well, so one end tag without a start tag is right
    const startLeftOut = new Set(['html', 'head', 'body']);
    let paragraphEndedBy = '';

    const removeFrom = (length: number) => {
      const removed = stack.splice(length);
      removed.forEach(({ name }) => addTo(open, name, -1));
      return removed;
    };

    // Reports the elements among `removed` that needed an end tag, at `endTag` or at the end of the document
    const reportUnclosed = (removed: OpenElement[], outer?: string, endTag?: string) => {
      let found = false;
      removed.forEach(({ name, strayEndTag }, index) => {
        if (endsWithParent(name, index ? removed[index - 1].name : outer)) return;
        found = true;
        const suggestion = `Add </${name}> before ${endTag ? `</${endTag}>` : 'the end of the document'}`;
        if (strayEndTag) {
          // A mistyped end tag: one error, not a stray tag and an unclosed one
          strayEndTag.message = `Mismatched tags: expected </${name}>, found </${strayEndTag.tagName}>`;
          strayEndTag.suggestion = `Change to </${name}> or check your tag structure`;
        } else {
          this.errors.push({
            type: 'error',
            message: endTag ? `Unclosed tag <${name}> before </${endTag}>` : `Unclosed tag <${name}>`,
            tagName: name,
            suggestion,
          });
        }
      });
      if (found && endTag) {
        removed.forEach(({ name, strayEndTag }) => {
          if (!strayEndTag) addTo(reported, name, 1);
        });
      }
    };

    tokens.forEach((token) => {
      const name = token.tagName;
      if (!name) return;

      if (token.type === TokenType.TAG_OPEN || token.type === TokenType.TAG_SELF_CLOSING) {
        let end = stack.length;
        for (let index = stack.length - 1; index >= 0; index--) {
          const enders = ENDED_BY.get(stack[index].name);
          if (!enders) break;
          if (enders.has(name)) end = index;
        }
        const ended = removeFrom(end);
        if (ENDED_BY.get('p')!.has(name) && ended.some((element) => element.name === 'p')) paragraphEndedBy = name;
        if (token.type === TokenType.TAG_SELF_CLOSING) return;

        const parent = stack[stack.length - 1]?.name;
        if (parent && Object.hasOwn(INVALID_NESTING, parent) && INVALID_NESTING[parent].includes(name)) {
          this.errors.push({
            type: 'error',
            message: `Invalid nesting: <${name}> cannot be inside <${parent}>`,
            tagName: name,
            suggestion: `Move <${name}> outside of <${parent}>`,
          });
        }
        stack.push({ name });
        addTo(open, name, 1);
        startLeftOut.delete(name);
      } else if (token.type === TokenType.TAG_CLOSE) {
        if (open.get(name)) {
          let index = stack.length - 1;
          while (stack[index].name !== name) index--;
          const [closed, ...inner] = removeFrom(index);
          reportUnclosed(inner, name, name);
          // Not a mistyped end tag of a parent, if this element was still open after it
          if (closed.strayEndTag) {
            for (let i = index - 1; stack[i]?.strayEndTag === closed.strayEndTag; i--) stack[i].strayEndTag = undefined;
          }
        } else if (reported.get(name)) {
          addTo(reported, name, -1);
        } else if (!startLeftOut.delete(name)) {
          const error: ValidationError = {
            type: 'error',
            message: `Unexpected closing tag </${name}>`,
            tagName: name,
            suggestion: name === 'p' && paragraphEndedBy
              ? `<${paragraphEndedBy}> had already ended the paragraph, which cannot contain it`
              : 'Remove this closing tag or add a matching opening tag',
          };
          this.errors.push(error);
          // It may be a mistyped end tag of the innermost element, or of the first parent that needs one
          for (let i = stack.length - 1; i >= 0; i--) {
            stack[i].strayEndTag ??= error;
            if (!endsWithParent(stack[i].name, stack[i - 1]?.name)) break;
          }
        }
      }
    });

    reportUnclosed(removeFrom(0));
  }

  /**
   * Validates required attributes on specific tags
   */
  private validateRequiredAttributes(tokens: HTMLToken[]): void {
    const requiredAttrs: Record<string, { attrs: string[]; message: string }> = {
      img: {
        attrs: ['src', 'alt'],
        message: 'Images should have src and alt attributes',
      },
      a: {
        attrs: ['href'],
        message: 'Anchor tags should have href attribute',
      },
      form: {
        attrs: ['action'],
        message: 'Forms should have action attribute',
      },
      input: {
        attrs: ['type'],
        message: 'Input elements should have type attribute',
      },
      label: {
        attrs: ['for'],
        message: 'Labels should have for attribute linking to input',
      },
    };

    tokens.forEach((token) => {
      // <img> and <input> are void elements, so they arrive as TAG_SELF_CLOSING
      if ((token.type === TokenType.TAG_OPEN || token.type === TokenType.TAG_SELF_CLOSING) && token.tagName) {
        if (Object.hasOwn(requiredAttrs, token.tagName)) {
          const requirements = requiredAttrs[token.tagName];
          const attributes = this.attributesOf(token);
          requirements.attrs.forEach((attr) => {
            if (!attributes.has(attr)) {
              this.warnings.push({
                type: 'warning',
                message: `<${token.tagName}> missing ${attr} attribute`,
                tagName: token.tagName,
                suggestion: requirements.message,
              });
            }
          });
        }
      }
    });
  }

  /**
   * Checks for deprecated HTML tags
   */
  private validateDeprecatedTags(tokens: HTMLToken[]): void {
    const deprecatedTags: Record<string, string> = {
      center: 'Use CSS text-align: center instead',
      font: 'Use CSS for styling text',
      big: 'Use CSS font-size instead',
      strike: 'Use <del> or CSS text-decoration instead',
      tt: 'Use <code> or CSS font-family instead',
      acronym: 'Use <abbr> instead',
      applet: 'Use <object> or <embed> instead',
      basefont: 'Use CSS for font settings',
      dir: 'Use <ul> instead',
      frame: 'Use <iframe> or CSS layout instead',
      frameset: 'Use modern layout techniques',
      noframes: 'Not needed in modern HTML',
      s: 'Use <del> or CSS instead',
      u: 'Use CSS text-decoration instead',
    };

    tokens.forEach((token) => {
      if (
        (token.type === TokenType.TAG_OPEN || token.type === TokenType.TAG_CLOSE) &&
        token.tagName &&
        Object.hasOwn(deprecatedTags, token.tagName)
      ) {
        this.warnings.push({
          type: 'warning',
          message: `Deprecated tag <${token.tagName}> found`,
          tagName: token.tagName,
          suggestion: deprecatedTags[token.tagName],
        });
      }
    });
  }

  /**
   * Validates accessibility best practices
   */
  private validateAccessibility(tokens: HTMLToken[]): void {
    let hasHtmlLang = false;
    const headingSequence: number[] = [];

    tokens.forEach((token) => {
      if (token.type === TokenType.TAG_OPEN && token.tagName) {
        // Check for lang attribute on html tag
        if (token.tagName === 'html' && token.attributes?.includes('lang')) {
          hasHtmlLang = true;
        }

        // Check heading hierarchy
        if (token.tagName.match(/^h[1-6]$/)) {
          const level = parseInt(token.tagName[1]);
          headingSequence.push(level);
        }

        // Check for buttons without accessible text
        if (token.tagName === 'button') {
          // This is a simplified check - ideally would look at content
          if (!token.attributes?.includes('aria-label')) {
            this.info.push({
              type: 'info',
              message: 'Consider adding aria-label to buttons without text',
              tagName: token.tagName,
              suggestion: 'Add descriptive aria-label for screen readers',
            });
          }
        }
      }
    });

    if (!hasHtmlLang) {
      this.warnings.push({
        type: 'warning',
        message: 'Missing lang attribute on <html> tag',
        suggestion: 'Add lang="en" (or appropriate language) for accessibility',
      });
    }

    // Check heading hierarchy
    for (let i = 1; i < headingSequence.length; i++) {
      if (headingSequence[i] > headingSequence[i - 1] + 1) {
        this.warnings.push({
          type: 'warning',
          message: `Heading hierarchy skipped from h${headingSequence[i - 1]} to h${headingSequence[i]}`,
          suggestion: 'Maintain sequential heading levels for accessibility',
        });
        break; // Only report once
      }
    }
  }

  /**
   * Validates SEO best practices
   */
  private validateSEO(tokens: HTMLToken[]): void {
    let hasTitle = false;
    let hasMetaDescription = false;
    let hasH1 = false;
    let h1Count = 0;

    tokens.forEach((token) => {
      // <meta> is a void element, so it never arrives as TAG_OPEN
      if (
        token.type === TokenType.TAG_SELF_CLOSING &&
        token.tagName === 'meta' &&
        this.attributesOf(token).get('name')?.trim().toLowerCase() === 'description'
      ) {
        hasMetaDescription = true;
      }

      if (token.type === TokenType.TAG_OPEN && token.tagName) {
        if (token.tagName === 'title') {
          hasTitle = true;
        }

        if (token.tagName === 'h1') {
          hasH1 = true;
          h1Count++;
        }
      }
    });

    if (!hasTitle) {
      this.info.push({
        type: 'info',
        message: 'Missing <title> tag in document',
        suggestion: 'Add a descriptive title for SEO',
      });
    }

    if (!hasMetaDescription) {
      this.info.push({
        type: 'info',
        message: 'Missing meta description',
        suggestion: 'Add <meta name="description" content="..."> for SEO',
      });
    }

    if (!hasH1) {
      this.info.push({
        type: 'info',
        message: 'Missing <h1> tag in document',
        suggestion: 'Add an h1 tag for better SEO',
      });
    } else if (h1Count > 1) {
      this.warnings.push({
        type: 'warning',
        message: `Multiple <h1> tags found (${h1Count})`,
        suggestion: 'Use only one h1 per page for best SEO practices',
      });
    }
  }
}
