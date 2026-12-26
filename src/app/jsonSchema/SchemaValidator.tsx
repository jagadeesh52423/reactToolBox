'use client';

import { useEffect, useRef, useState } from 'react';
import CodeEditor from '@/components/common/CodeEditor';
import PanelHeader from '@/components/common/PanelHeader';
import type { Validation } from './utils/validate';

const messages = {
  'schema-json': 'Schema is not valid JSON',
  'instance-json': 'Document is not valid JSON',
  schema: 'Invalid schema',
  unsupported: 'Unsupported schema features',
  instance: 'Document does not match the schema',
  valid: 'Document matches the schema',
  failure: 'Validation could not finish',
};
const example = {
  schema: JSON.stringify({
    $schema: 'http://json-schema.org/draft-07/schema#',
    type: 'object',
    properties: {
      orders: { type: 'array', items: {
        type: 'object', required: ['id', 'quantity'],
        properties: { id: { type: 'string' }, quantity: { type: 'integer', minimum: 1 } },
      } },
    },
    required: ['orders'],
  }, null, 2),
  instance: JSON.stringify({ orders: [{ id: 'A1', quantity: 0 }, { quantity: 2 }] }, null, 2),
};
const empty = { schema: '', instance: '' };

export default function SchemaValidator() {
  const [inputs, setInputs] = useState(empty);
  const [result, setResult] = useState<Validation>();
  const [busy, setBusy] = useState(false);
  const cancel = useRef<() => void>(() => {});
  useEffect(() => () => cancel.current(), []);

  function change(next: typeof inputs) {
    cancel.current();
    setBusy(false);
    setResult(undefined);
    setInputs(next);
  }

  function validate() {
    cancel.current();
    setResult(undefined);
    setBusy(true);
    const fail = (message: string) => {
      cancel.current();
      setBusy(false);
      setResult({ kind: 'failure', issues: [{ path: '', message }] });
    };
    try {
      const worker = new Worker(new URL('./validate.worker.ts', import.meta.url));
      const timeout = window.setTimeout(() => fail('Validation exceeded 5 seconds. Check for recursion or expensive patterns.'), 5000);
      cancel.current = () => {
        clearTimeout(timeout);
        worker.onmessage = worker.onerror = null;
        worker.terminate();
      };
      worker.onmessage = (event: MessageEvent<Validation>) => {
        cancel.current();
        setBusy(false);
        setResult(event.data);
      };
      worker.onerror = () => fail('Local worker failed. Check your browser settings or try a smaller schema.');
      worker.postMessage(inputs);
    } catch {
      fail('This browser could not start the local validation worker.');
    }
  }

  return (
    <section className="tool-page min-h-[var(--tool-content-height)] space-y-3 p-3 sm:p-4">
      <div className="tool-panel tool-toolbar">
        <button type="button" className="tool-primary" onClick={validate} disabled={busy || !inputs.schema.trim() || !inputs.instance.trim()}>
          {busy ? 'Validating…' : 'Validate JSON'}
        </button>
        {!inputs.schema && !inputs.instance && (
          <button type="button" className="tool-secondary" onClick={() => change(example)}>Try example</button>
        )}
        <button type="button" className="tool-secondary" onClick={() => change(empty)}>Clear</button>
        <span className="text-sm">Draft 7 · Local validation · Inputs stay in this tab</span>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer font-medium">Supported features and limits</summary>
        <div className="mt-2 max-w-3xl space-y-1">
          <p>Uses JSON Schema Draft 7 (Ajv 6). Only local JSON Pointer references such as <code>#/definitions/order</code> are supported. Remote references are never fetched.</p>
          <p>Other dialects, unknown keywords, nested $id, constraints beside $ref, contentEncoding and contentMediaType are rejected. Annotations such as default, examples and readOnly do not change or constrain the document.</p>
          <p>Supported formats include dates and times, email, hostname, IPv4, IPv6, URI references and templates, regex, JSON Pointers and UUID. Other formats are rejected.</p>
          <p>Uses JavaScript number precision. Validation stops after 5 seconds and displays up to 100 issues.</p>
        </div>
      </details>
      <div className="grid min-w-0 gap-3 lg:grid-cols-2">
        {(['schema', 'instance'] as const).map(key => {
          const label = key === 'schema' ? 'JSON Schema' : 'JSON document';
          return (
            <div className="tool-panel min-w-0 overflow-hidden" key={key}>
              <PanelHeader title={label} />
              <div className="h-[40dvh] min-h-44 resize-y overflow-hidden">
                <CodeEditor ariaLabel={label} value={inputs[key]} onChange={text => change({ ...inputs, [key]: text })}
                  placeholder={key === 'schema' ? 'Paste a Draft 7 schema' : 'Paste the JSON to validate'} />
              </div>
            </div>
          );
        })}
      </div>
      <div role="status" className="text-sm">
        {result && (
          <div className="tool-panel space-y-2 p-4">
            <h2 className={result.kind === 'valid' ? 'font-semibold text-emerald-700 dark:text-emerald-300' : 'font-semibold text-red-700 dark:text-red-300'}>
              {messages[result.kind]}
            </h2>
            {result.issues.length > 0 && (
              <ul className="divide-y divide-slate-200 dark:divide-slate-700">
                {result.issues.map(({ path, message }, index) => (
                  <li key={index} className="flex flex-wrap gap-x-3 gap-y-1 py-2 [overflow-wrap:anywhere]">
                    <code className="whitespace-pre-wrap font-semibold">{path || '(root)'}</code>
                    <span>{message}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
