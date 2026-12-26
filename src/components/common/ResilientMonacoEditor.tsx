'use client';

import { useEffect, useState } from 'react';
import * as React from 'react';
import Editor, { loader, type EditorProps, type Monaco, type OnMount } from '@monaco-editor/react';

const MONACO_CDN_PATH = 'https://cdn.jsdelivr.net/npm/monaco-editor@0.56.0/min/vs';

interface MonacoAmdRequire {
  config: (options: { paths: { vs: string } }) => void;
  (
    modules: string[],
    onLoad: (result: Monaco | { m: Monaco }) => void,
    onError: () => void,
  ): void;
}

let monacoInitialization: Promise<boolean> | undefined;

function loadMonaco() {
  monacoInitialization ??= new Promise<boolean>((resolve) => {
    const browser: Window & { monaco?: Monaco; require?: unknown } = window;
    const useMonaco = (monaco: Monaco) => {
      loader.config({ monaco });
      resolve(true);
    };

    if (browser.monaco?.editor) {
      useMonaco(browser.monaco);
      return;
    }

    // The package loader leaves a rejected promise unhandled if the CDN fails.
    const script = document.createElement('script');
    script.src = `${MONACO_CDN_PATH}/loader.js`;
    script.onerror = () => {
      script.remove();
      resolve(false);
    };
    script.onload = () => {
      const amdRequire = browser.require as MonacoAmdRequire | undefined;
      if (typeof amdRequire !== 'function' || typeof amdRequire.config !== 'function') {
        resolve(false);
        return;
      }

      amdRequire.config({ paths: { vs: MONACO_CDN_PATH } });
      amdRequire(
        ['vs/editor/editor.main'],
        (result) => useMonaco('m' in result ? result.m : result),
        () => resolve(false),
      );
    };
    document.body.appendChild(script);
  });

  return monacoInitialization;
}

// Tab indents, so Escape lets the next Tab leave the editor.
const leaveOnEscape: OnMount = (editor, api) => {
  editor.onKeyDown(({ keyCode }) => {
    if (keyCode === api.KeyCode.Escape) editor.updateOptions({ tabFocusMode: true });
    else if (keyCode !== api.KeyCode.Tab && keyCode !== api.KeyCode.Shift) editor.updateOptions({ tabFocusMode: false });
  });
  editor.onDidBlurEditorText(() => editor.updateOptions({ tabFocusMode: false }));
};

interface ResilientMonacoEditorProps extends Pick<EditorProps, 'beforeMount' | 'language' | 'options' | 'theme' | 'path'> {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Not called while the plain text field stands in for Monaco. */
  onEditorMount?: OnMount;
}

export default function ResilientMonacoEditor({ label, value, onChange, onEditorMount, options, ...editorProps }: ResilientMonacoEditorProps) {
  const [isMonacoLoaded, setIsMonacoLoaded] = useState(false);
  const [isMonacoMounted, setIsMonacoMounted] = useState(false);
  const [isFallbackFocused, setIsFallbackFocused] = useState(false);

  useEffect(() => {
    let active = true;
    void loadMonaco().then((loaded) => {
      if (loaded && active) setIsMonacoLoaded(true);
    });

    return () => { active = false; };
  }, []);

  // Keep the native editing session intact until the user leaves the field.
  const showMonaco = isMonacoMounted && !isFallbackFocused;

  return (
    <div className="group/editor flex h-full min-h-0 w-full min-w-0 flex-col">
      <div className="relative min-h-0 flex-1">
        {isMonacoLoaded && (
          <div className={`absolute inset-0 ${showMonaco ? '' : 'invisible'}`}>
            <Editor
              {...editorProps}
              height="100%"
              loading={null}
              value={value}
              onChange={(nextValue) => onChange(nextValue ?? '')}
              onMount={(editor, monaco) => {
                setIsMonacoMounted(true);
                leaveOnEscape(editor, monaco);
                onEditorMount?.(editor, monaco);
              }}
              options={{ ...options, ariaLabel: label }}
            />
          </div>
        )}
        {!showMonaco && (
          <textarea
            aria-label={label}
            className="absolute inset-0 h-full w-full resize-none bg-white p-3 font-mono text-sm text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 dark:bg-slate-950 dark:text-slate-100"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              // Let the textarea undo typing before the JSON tree's history handler sees it.
              if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') event.stopPropagation();
            }}
            onFocus={() => setIsFallbackFocused(true)}
            onBlur={() => setIsFallbackFocused(false)}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            style={{ tabSize: 2 }}
          />
        )}
      </div>
      {isMonacoMounted && (
        <p className="min-h-8 shrink-0 border-t border-slate-200 px-3 py-1.5 text-xs text-slate-600 max-md:hidden dark:border-slate-700 dark:text-slate-300">
          <span className={showMonaco ? 'invisible group-focus-within/editor:visible' : 'invisible'}>Press Esc, then Tab to leave the editor.</span>
        </p>
      )}
    </div>
  );
}
