import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { splitHTML } from '../parsers/HTMLTokenizer';
import { HTMLFormattingService } from '../services/HTMLFormattingService';

const service = new HTMLFormattingService();
const format = (html: string) => service.formatHTML(html, { indentSize: 2, preserveInlineContent: true });

const BLOCKS = new Set(['html', 'head', 'body', 'div', 'p', 'pre', 'ul', 'ol', 'li', 'table', 'tbody', 'thead', 'tr',
  'td', 'th', 'h1', 'h2', 'section', 'article', 'header', 'footer', 'nav', 'hr', 'select', 'option', 'blockquote']);
const UNSEEN = /^<(!|\/?(script|style|meta|link|title)\b)|^\u0001|^ $/;

/** What a browser renders: the parsed DOM without the whitespace it ignores. */
function rendered(html: string): string[] {
  const { window } = new JSDOM(html);
  const items: string[] = [];
  const visit = (node: Node, raw: boolean) => {
    if (node.nodeType === 3) {
      const text = node.textContent!;
      items.push(raw ? `\u0001${text}` : text.replace(/[ \t\n\f\r]+/g, ' '));
    } else if (node.nodeType === 8) {
      items.push(`<!--${node.textContent}-->`);
    } else if (node.nodeType === 1) {
      const element = node as Element;
      const name = element.localName;
      items.push(`<${name} ${JSON.stringify([...element.attributes].map((a) => [a.name, a.value]))}>`);
      // <template> keeps its children apart (<meta> also has a .content, a string)
      const content = element instanceof window.HTMLTemplateElement ? element.content : element;
      content.childNodes.forEach((child) => visit(child, raw || ['pre', 'textarea', 'script', 'style'].includes(name)));
      items.push(`</${name}>`);
    }
  };
  visit(window.document.documentElement, false);
  window.close();

  // Join text that the parser split, then trim the spaces that touch a block
  const joined: string[] = [];
  for (const item of items) {
    const last = joined[joined.length - 1];
    if (last !== undefined && !/^[<\u0001]/.test(item) && !/^[<\u0001]/.test(last)) {
      joined[joined.length - 1] = (last + item).replace(/ +/g, ' ');
    } else joined.push(item);
  }
  const atBlock = (from: number, step: number) => {
    let index = from + step;
    while (joined[index] !== undefined && UNSEEN.test(joined[index])) index += step;
    const name = /^<\/?([a-z0-9]+)/.exec(joined[index] ?? '')?.[1];
    return joined[index] === undefined || BLOCKS.has(name ?? '');
  };
  return joined
    .map((item, index) => {
      if (/^[<\u0001]/.test(item)) return item;
      let text = item;
      if (atBlock(index, -1)) text = text.replace(/^ /, '');
      if (atBlock(index, 1)) text = text.replace(/ $/, '');
      return text;
    })
    .filter(Boolean);
}

const CASES = [
  '<body><span>&nbsp;<!--c--></span><article></article></body>',
  '<p><span>Hello</span> <span>World</span></p>',
  '<p><b>a</b>\n\t<i>b</i> c<em> d </em>e</p>',
  '<div><span>a</span> <span>b</span><p>c</p> <a href="#">d</a> <a href="#">e</a></div>',
  '<span>a</span><span>b</span>',
  '<div>one<div>two</div>three <my-tag>four</my-tag><my-tag>five</my-tag></div>',
  '<p>a<!-- c -->b<script>x()</script>c <video></video><output>d</output>e</p>',
  '<p><button>a</button> <button>b</button><img src="a"> <img src="b"><br> <textarea> t </textarea></p>',
  '<p>a\u00a0 \u00a0b</p><p>\u00a0</p>',
  '<div>\n<div>\n<pre>a\nb</pre>\n</div>\n</div>',
  '<div><pre>\n\n  x <b> y </b>\n</pre><pre></pre></div>',
  '<div><textarea>\n  keep\n    this  </textarea></div>',
  '<pre>\nnever closed\n  ',
  '<div><script>\n  const a = `\n    b`;\n  if (1 < 2) "</div>";\n</script><style>\n  a::after { content: "  >  "; }\n</style></div>',
  '<SCRIPT>a  =  "<p>"</SCRIPT ><p>x</p>',
  '<div title="x>y"><p>z</p></div>',
  '<div data-a=\'<p> "q" </p>\' data-b="a\n  b" data-c = ">" data-d=x"y><i>t</i></div>',
  '<!-- a > b -->',
  '<div><!-- <p>x</p> --></div><!---->',
  '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><link rel="x" href="y"><title>A  <b> T</title></head><body><!--[if IE]>  <p>old</p>  <![endif]--><h1>H</h1></body></html>',
  '<ul>\n  <li>a\n  <li>b <b>c</b>\n</ul>',
  '<div><p>one<p>two</div></span></div>',
  '<div><span>open <b>bold</div>',
  'a < b <= c <p>1 <2</p>',
  '<select><option> a </option><option>b</option></select>',
  '<table> <tr> <td>1</td> <td> 2 </td> </tr> </table>',
  '<svg><style/><g><text>a</text> <text>b</text></g></svg>',
  '<p>x</p><!-- never closed\n <p>y</p>  ',
  '<p>x</p><div title="never closed>y',
];

for (const source of CASES) {
  test(`formatting keeps what the browser renders: ${JSON.stringify(source).slice(0, 70)}`, () => {
    const formatted = format(source);
    assert.deepEqual(rendered(formatted), rendered(source), formatted);
    assert.equal(format(formatted), formatted);
  });
}

test('block content is indented, inline content stays on one line and raw text is not re-indented', () => {
  assert.equal(
    format('<div><ul><li><a href="#">Home</a></li></ul><h1> Title </h1><div><pre>a\nb</pre></div></div>'),
    '<div>\n  <ul>\n    <li><a href="#">Home</a></li>\n  </ul>\n  <h1>Title</h1>\n  <div>\n    <pre>a\nb</pre>\n  </div>\n</div>',
  );
});

test('the validator finds a meta description however it is written', () => {
  const missing = (html: string) => service.validateHTML(html).info.some((i) => i.message === 'Missing meta description');
  for (const meta of ['<meta name="description" content="d">', "<meta content='a>b' name='description' />",
    '<META NAME=Description CONTENT=d>']) {
    assert.equal(missing(meta), false, meta);
  }
  for (const meta of ['<meta name="keywords" content="d">', '<meta content=\'x name="description"\'>', '<meta data-name="description">', '<!-- <meta name="description"> -->']) {
    assert.equal(missing(meta), true, meta);
  }
});

test('attribute values holding > do not hide the attributes from the validator', () => {
  assert.deepEqual(service.validateHTML('<html lang="en"><a title="x>y" href="#">a</a></html>').warnings, []);
});

test('no space is added where a browser would show it', () => {
  for (const source of [
    'a<div hidden>x</div>b', 'a<div style="color:red; display: inline">x</div>b', 'a<div style="float:left">x</div>b',
    'a<dialog>x</dialog>b', 'a</div>b', '<b>a</body>b</b>', '<b>a<td>b</td>c</b>', '<b>a<col>b</b>',
    '<summary>a</summary>', 'x<table>y<tr><td>b</td></tr></table>',
  ]) assert.equal(format(source), source);
  assert.equal(format('<form>a<form>b</form>c</form>'), '<form>\n  a<form>b\n</form>\nc</form>');
  assert.equal(format('<tr><td>a</td><td>b</td></tr>'), '<tr>\n  <td>a</td>\n  <td>b</td>\n</tr>');
});

test('content that a browser shows or runs as written is not touched', () => {
  for (const source of [
    '<div style="white-space: pre-wrap">a   b\n  <i> c </i></div>', '<pre>a<pre>b</pre>  c\n  d  </pre>',
    '<pre/>  a   b\n c</pre>', '<textarea/>  a   b\n c</textarea>', '<script src=x />  let a   = 1;</script>',
    '<script><!-- write("<script>  x  </script>")  ;  y\n--></script>', '<iframe>  <div>  </iframe>',
    '<svg xml:space="preserve"><text>a   b</text></svg>', '漢\n字',
  ]) assert.equal(format(source), source);
  assert.equal(format('<svg><title/> <text>a   b</text></svg>'), '<svg><title/>\n  <text>a b</text></svg>');
});

test('markup ends where a browser ends it', () => {
  const segments = (html: string) => [...splitHTML(html)].map(({ value }) => value);
  assert.deepEqual(segments('<!x a=">">'), ['<!x a=">', '">']);
  assert.deepEqual(segments('<!DOCTYPE html "a>b">'), ['<!DOCTYPE html "a>', 'b">']);
  assert.deepEqual(segments('<a ="x>b">'), ['<a ="x>', 'b">']);
  assert.deepEqual(segments('<a b="1"="x>b">'), ['<a b="1"="x>', 'b">']);
  assert.deepEqual(segments('<![CDATA[a>b]]>'), ['<![CDATA[a>', 'b]]>']);
  assert.deepEqual(segments('<svg><![CDATA[a>b]]></svg>'), ['<svg>', '<![CDATA[a>b]]>', '</svg>']);
});

test('img and input are warned about exactly when an attribute is missing', () => {
  const missing = (tag: string) => service.validateHTML(`<html lang="en">${tag}</html>`).warnings.map((w) => w.message);
  for (const tag of ['<img src="a" alt="">', '<img src=a alt>', '<IMG SRC = "a" ALT = "b" />', "<img alt='a>b' src='c'/>",
    '<input type="text">', '<input\ntype=checkbox checked>']) {
    assert.deepEqual(missing(tag), [], tag);
  }
  assert.deepEqual(missing('<img>'), ['<img> missing src attribute', '<img> missing alt attribute']);
  assert.deepEqual(missing('<img data-src="a" alt="b">'), ['<img> missing src attribute']);
  assert.deepEqual(missing('<img src="a?alt=1" title=" alt=x">'), ['<img> missing alt attribute']);
  assert.deepEqual(missing('<input name="type" placeholder="type=x">'), ['<input> missing type attribute']);
  assert.deepEqual(missing('<!-- <img> --><script>"<input>"</script>'), []);
});

test('a tag named after a built-in object property is validated like any unknown tag', () => {
  for (const tag of ['<constructor/>', '<constructor><a href="x">x</a></constructor>']) {
    const { errors, warnings } = service.validateHTML(`<html lang="en">${tag}</html>`);
    assert.deepEqual([errors, warnings], [[], []], tag);
  }
});

test('end tags that HTML lets you leave out are not errors', () => {
  for (const html of [
    '<!DOCTYPE html><html><head><title>t</title></head><body><p>one<p>two<ul><li>a<li>b</ul></body></html>',
    '<html><head><title>t</title><body><p>a',
    '<!DOCTYPE html><title>t</title></head><p>a</body></html>',
    '<table><caption>c<colgroup><col><thead><tr><th>a<tbody><tr><td><p>1<td>2<tr><td>3<tfoot><tr><td>4</table>',
    '<dl><dt>a<dd>b<dt>c<dd>d</dl><ruby>x<rp>(<rt>y<rp>)</ruby>',
    '<select><optgroup label="a"><option>1<option>2<optgroup label="b"><option>3<hr></select>',
    '<ul><li>a<ul><li>b</ul><li><p>c<div>d</div></ul><div><p>e<hr></div>',
  ]) assert.deepEqual(service.validateHTML(html).errors, [], html);
});

test('each real tag mistake is reported once', () => {
  const errors = (html: string) => service.validateHTML(html).errors.map((e) => e.message);
  for (const [html, message] of [
    ['<div><div><p><span>a</p></div></div>', 'Unclosed tag <span> before </p>'],
    ['<section><div><ul><li>a</ul></section>', 'Unclosed tag <div> before </section>'],
    ['<div><div>a</div>', 'Unclosed tag <div>'],
    ['<ul><li><span>a<li>b</ul>', 'Unclosed tag <span> before </ul>'],
    ['<div><b><i>x</b></i></div>', 'Unclosed tag <i> before </b>'],
    ['<div><span>x</div></span>', 'Unclosed tag <span> before </div>'],
    ['<div></span></div>', 'Unexpected closing tag </span>'],
    ['<ul><li>a</ul></li>', 'Unexpected closing tag </li>'],
    ['<p>a<div>b</div></p>', 'Unexpected closing tag </p>'],
    ['<div><h1>x</h2></div>', 'Mismatched tags: expected </h1>, found </h2>'],
    ['<h1>x</h2>', 'Mismatched tags: expected </h1>, found </h2>'],
    ['<div><ul><li>a<li>b</ol></div>', 'Mismatched tags: expected </ul>, found </ol>'],
    ['<body>a</body></body>', 'Unexpected closing tag </body>'],
    ['<a href="#"><p>x</a>', 'Unclosed tag <p> before </a>'],
    ['<dl><dt>a</dl>', 'Unclosed tag <dt> before </dl>'],
    ['<a href="#">x<a href="#">y</a></a>', 'Invalid nesting: <a> cannot be inside <a>'],
  ]) assert.deepEqual(errors(html), [message], html);
  assert.deepEqual(errors('<div><p>x</span></p>'), ['Unexpected closing tag </span>', 'Unclosed tag <div>']);
});

test('very large or deep input stays small enough to show', () => {
  const large = '<i>&</i>'.repeat(50000);
  assert.equal(service.highlightHTML(large), '&lt;i&gt;&amp;&lt;/i&gt;'.repeat(50000));
  const deep = '<div>'.repeat(500) + '<p>a</p>'.repeat(40000) + '</div>'.repeat(500);
  const formatted = format(deep);
  assert.ok(formatted.length < 22_000_000);
  assert.equal(formatted.replace(/\s+/g, ''), deep);
});

test('tags nested too deeply are refused; void, unclosed and sibling tags do not count', () => {
  const nested = (depth: number) => '<div>'.repeat(depth) + '<p>a</p>' + '</div>'.repeat(depth);
  assert.match(format(nested(511)), /<p>a<\/p>/);
  assert.match(format(nested(512)), /<p>a<\/p>/);
  assert.throws(() => format(nested(513)), /tags are nested more than 512 levels deep/);

  for (const item of ['<br>', '<p>a', '<li>a', '<hr/>', '<tr><td>a', '<div><p>a</div>', '<ul><li>a<li>b</ul>']) {
    assert.doesNotThrow(() => format(`<div>${item.repeat(5000)}</div>`), item);
  }
});

const highlightedText = (html: string) => {
  const { window } = new JSDOM(`<pre>x${service.highlightHTML(html)}</pre>`);
  const pre = window.document.querySelector('pre')!;
  const spans = [...pre.querySelectorAll('*')];
  assert.ok(spans.every((el) => el.tagName === 'SPAN' && el.attributes.length === 1 && el.className));
  return { text: pre.textContent!.slice(1), spans: spans.map((el) => el.textContent) };
};

test('opening tags with attributes are highlighted', () => {
  const { spans } = highlightedText('<div class="a" data-x=\'y>z\' n=1 hidden>x</div>');
  assert.deepEqual(spans, ['<div', 'class', '=', '"a"', 'data-x', '=', "'y>z'", 'n', '=', '1', '>', '</div', '>']);
});

test('highlighted output is escaped: it reads back as the input and creates only spans', () => {
  for (const source of [...CASES, '<img src=x onerror="alert(1)">', '"><script>alert(1)</script>', '<a "><img> = & &lt;']) {
    assert.equal(highlightedText(source).text, source);
  }
});

test('long awkward input is handled quickly', () => {
  const awkward = ['<a'.repeat(20000), `<a ${'b'.repeat(100000)}>`, `<a b${' '.repeat(100000)}>`, '<!--'.repeat(20000),
    '</x>'.repeat(20000) + '<p>'.repeat(5000), '<!--c-->'.repeat(20000), '<pre>'.repeat(5000), '< '.repeat(50000),
    '<thead><caption><head>'.repeat(5000), '<div>'.repeat(5000) + '</p>'.repeat(20000) + '</span>'.repeat(20000)];
  const started = Date.now();
  for (const source of awkward) {
    service.highlightHTML(source);
    service.validateHTML(source);
    service.formatHTML(source, { indentSize: 0, preserveInlineContent: true });
  }
  assert.ok(Date.now() - started < 5000, `${Date.now() - started} ms`);
});
