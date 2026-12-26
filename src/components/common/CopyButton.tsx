'use client';

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ClipboardCheckIcon, ClipboardIcon } from '@/components/shared/Icons';

interface CopyButtonProps {
  text: string;
  label?: string;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
}

const COPY_FEEDBACK_DURATION = 2000;

export default function CopyButton({
  text,
  label = 'Copy',
  ariaLabel,
  disabled = false,
  className = '',
}: CopyButtonProps) {
  const value = useMemo(() => ({ text }), [text]);
  const [feedback, setFeedback] = useState<{ value: typeof value; copied: boolean } | null>(null);
  const latestAttempt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const currentFeedback = feedback?.value === value ? feedback : null;
  const copied = currentFeedback?.copied;
  const copyFailed = copied === false;

  useLayoutEffect(() => () => {
    latestAttempt.current += 1;
    clearTimeout(timer.current);
  }, [value]);

  const copy = async () => {
    if (disabled || !text) return;

    const attempt = ++latestAttempt.current;
    clearTimeout(timer.current);
    setFeedback(null);

    let succeeded = false;
    try {
      await navigator.clipboard.writeText(text);
      succeeded = true;
    } catch {
      // Clipboard access can be unavailable or denied by the browser.
    }

    if (attempt !== latestAttempt.current) return;
    setFeedback({ value, copied: succeeded });
    timer.current = setTimeout(() => setFeedback(null), COPY_FEEDBACK_DURATION);
  };

  return (
    <>
      <button
        type="button"
        className={`tool-secondary ${className}`}
        aria-label={ariaLabel ?? label}
        disabled={disabled || !text}
        onClick={copy}
      >
        <span aria-hidden="true" className="shrink-0">
          {copied ? <ClipboardCheckIcon size={16} /> : <ClipboardIcon size={16} />}
        </span>
        {copied ? 'Copied' : label}
      </button>
      <span role="status" className={copyFailed ? 'text-xs text-red-700 dark:text-red-300' : 'sr-only'}>
        {copied && 'Copied'}
        {copyFailed && 'Copy failed. Select the text and copy it manually.'}
      </span>
    </>
  );
}
