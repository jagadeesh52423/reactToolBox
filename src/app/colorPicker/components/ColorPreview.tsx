import React from 'react';
import { ColorFormat, type RGB } from '../models/ColorModels';
import { getTextContrast } from '../utils/textContrast';

interface ColorPreviewProps {
  hex: string;
  rgb: RGB;
  onSaveToHistory: () => void;
  onRandomColor: () => void;
  onEyedropper: () => void;
  onCopyColor: (format: ColorFormat) => void;
  isEyedropperSupported: boolean;
}

export const ColorPreview: React.FC<ColorPreviewProps> = ({
  hex,
  rgb,
  onSaveToHistory,
  onRandomColor,
  onEyedropper,
  onCopyColor,
  isEyedropperSupported,
}) => {
  const contrast = getTextContrast(rgb);

  return (
    <div className="tool-panel space-y-3 p-3 sm:p-4">
      <div className="flex items-center gap-3">
        <div
          aria-hidden="true"
          className="grid size-16 shrink-0 place-items-center rounded-lg border border-slate-300 text-xl font-semibold dark:border-slate-600"
          style={{ backgroundColor: hex, color: contrast.textColor }}
        >
          Aa
        </div>
        <div>
          <h2 className="text-sm font-medium">Current color</h2>
          <code className="select-all text-xl font-semibold">{hex}</code>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {contrast.label} · {contrast.ratio.toFixed(2)}:1 contrast
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Color actions">
        <button type="button" className="tool-primary" aria-describedby="color-history-note" onClick={onSaveToHistory}>Save color</button>
        <button type="button" className="tool-secondary" onClick={onRandomColor}>Random</button>
        {isEyedropperSupported && (
          <button type="button" className="tool-secondary" onClick={onEyedropper}>Eyedropper</button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3 dark:border-slate-700" role="group" aria-label="Copy color as">
        <span className="mr-1 text-sm text-slate-600 dark:text-slate-300">Copy as</span>
        {Object.values(ColorFormat).map((format) => (
          <button
            key={format}
            type="button"
            className="tool-secondary"
            aria-label={`Copy ${format.toUpperCase()}`}
            onClick={() => onCopyColor(format)}
          >
            {format.toUpperCase()}
          </button>
        ))}
      </div>
    </div>
  );
};
