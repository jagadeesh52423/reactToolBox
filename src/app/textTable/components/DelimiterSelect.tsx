import type { Delimiter } from '../utils/tableConversion';

const DELIMITERS: { value: Delimiter; label: string }[] = [
  { value: ',', label: 'Comma' },
  { value: '\t', label: 'Tab' },
  { value: ';', label: 'Semicolon' },
  { value: '|', label: 'Pipe' },
];

export function delimiterLabel(delimiter: Delimiter) {
  return DELIMITERS.find(({ value }) => value === delimiter)?.label ?? 'Comma';
}

type Props = {
  label: string;
  value: Delimiter | 'auto';
  onChange: (delimiter: Delimiter | 'auto') => void;
  auto?: boolean;
};

export default function DelimiterSelect({ label, value, onChange, auto }: Props) {
  return (
    <label className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-medium">
      {label}
      <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value as Delimiter | 'auto')} className="tool-field">
        {auto && <option value="auto">Auto detect</option>}
        {DELIMITERS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
  );
}
