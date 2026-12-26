'use client';
import React from 'react';
import MonacoJsonEditor from '@/components/common/MonacoJsonEditor';

interface JsonEditorProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

const JsonEditor: React.FC<JsonEditorProps> = ({
  label,
  value,
  onChange,
  className = ''
}) => {
  return (
    <div className={`flex min-h-0 flex-col border border-gray-200/50 dark:border-slate-700/50 rounded-lg bg-white dark:bg-slate-900 overflow-hidden ${className}`}>
      <MonacoJsonEditor label={label} value={value} onChange={onChange} />
    </div>
  );
};

export default JsonEditor;
